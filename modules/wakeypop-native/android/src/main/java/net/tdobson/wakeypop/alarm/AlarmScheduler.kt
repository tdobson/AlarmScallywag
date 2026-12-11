package net.tdobson.wakeypop.alarm

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import android.util.Log

/**
 * Puts the alarms into AlarmManager. Two are armed at most: the earliest ring of the alarm
 * schedule (JS hands over every ring of every alarm that is on, a week ahead), and the single ring
 * (the snooze, or a ring armed a second ahead). When either fires, [takeDue] takes what is due off
 * and arms the next.
 *
 * setAlarmClock is the right call for an alarm clock: it is exact, it fires in Doze, it shows the
 * alarm icon in the status bar and it lets the alarm start a foreground service from the
 * background. It needs the exact alarm permission (USE_EXACT_ALARM on Android 13+, which alarm
 * clock apps get automatically; SCHEDULE_EXACT_ALARM on 12). Without it we fall back to an
 * inexact alarm that still fires in Doze, but may be late.
 */
internal class AlarmScheduler(private val context: Context) {
  private val alarmManager: AlarmManager =
    context.getSystemService(Context.ALARM_SERVICE) as AlarmManager

  fun canScheduleExact(): Boolean =
    Build.VERSION.SDK_INT < Build.VERSION_CODES.S || alarmManager.canScheduleExactAlarms()

  /**
   * Replaces the schedule with the rings JS sent (worked out in the current time zone) and arms
   * the earliest. Rings not in the future are dropped. A stored ring that is due but has not fired
   * yet (AlarmManager is about to deliver it, or an inexact alarm is late) is kept, so handing over
   * a new schedule at that moment cannot swallow it.
   */
  fun replaceSchedule(store: AlarmStore, entries: List<ScheduleEntry>, now: Long = System.currentTimeMillis()) {
    val dueNotFired =
      store.schedule().filter { it.triggerAt <= now && now - it.triggerAt < AlarmContract.MISSED_GRACE_MS }
    store.saveSchedule(dueNotFired + entries.filter { it.triggerAt > now })
    store.saveScheduleZone()
    armSchedule(store, now)
  }

  /** Arms the earliest ring of the stored schedule (one that is already due a second from now). */
  fun armSchedule(store: AlarmStore, now: Long = System.currentTimeMillis()) {
    val first = store.schedule().minByOrNull { it.triggerAt }
    if (first == null) {
      cancel(AlarmContract.REQUEST_FIRE)
      return
    }
    arm(AlarmContract.REQUEST_FIRE, soonest(first.triggerAt, now))
  }

  /** Stores and arms the single ring (replacing any before it). */
  fun scheduleSingle(store: AlarmStore, ring: SingleRing) {
    store.saveSingle(ring)
    arm(AlarmContract.REQUEST_SINGLE, ring.triggerAt)
  }

  /** Arms the stored single ring again (one that is already due a second from now). */
  fun armSingle(store: AlarmStore, now: Long = System.currentTimeMillis()) {
    val ring = store.single() ?: return
    arm(AlarmContract.REQUEST_SINGLE, soonest(ring.triggerAt, now))
  }

  fun cancelSingle(store: AlarmStore) {
    cancel(AlarmContract.REQUEST_SINGLE)
    store.clearSingle()
  }

  /**
   * Arms [request]'s ring a second from now as the single ring (stored, so a reboot keeps it).
   * Used where we may not start the ring service ourselves: an alarm firing through setAlarmClock
   * may.
   */
  fun ringSoon(store: AlarmStore, request: RingRequest, now: Long = System.currentTimeMillis()) {
    val ring = SingleRing(now + RING_SOON_DELAY_MS, request.kind, request.alarmId, request.module, request.label)
    scheduleSingle(store, ring)
  }

  /**
   * An alarm fired: takes every ring that is due off the schedule and the single slot, arms what is
   * left, and returns the ring to start. Only one rings: the latest due ring of the schedule (the
   * later alarm wins), else the single ring. null when nothing is due.
   */
  fun takeDue(store: AlarmStore, now: Long = System.currentTimeMillis()): RingRequest? {
    val dueBy = now + AlarmContract.DUE_SLACK_MS
    val (due, later) = store.schedule().partition { it.triggerAt <= dueBy }
    val single = store.single()?.takeIf { it.triggerAt <= dueBy }
    if (due.isNotEmpty()) {
      store.saveSchedule(later)
      armSchedule(store, now)
    }
    if (single != null) {
      cancelSingle(store)
    }
    val defaults = store.defaults()
    val entry = due.maxByOrNull { it.triggerAt }
    return when {
      entry != null ->
        RingRequest.fromDefaults(AlarmContract.KIND_ALARM, entry.alarmId, entry.module, defaults, entry.label)
      single != null -> RingRequest.fromDefaults(single.kind, single.alarmId, single.module, defaults, single.label)
      else -> null
    }
  }

  private fun soonest(triggerAt: Long, now: Long): Long = if (triggerAt <= now) now + RING_SOON_DELAY_MS else triggerAt

  private fun arm(requestCode: Int, triggerAt: Long) {
    val operation = firePendingIntent(requestCode)
    if (canScheduleExact() && (setAlarmClock(triggerAt, operation) || setExact(triggerAt, operation))) {
      return
    }
    Log.w(AlarmContract.TAG, "Exact alarms not allowed, scheduling an inexact alarm")
    alarmManager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAt, operation)
  }

  private fun cancel(requestCode: Int) {
    val operation = firePendingIntent(requestCode)
    alarmManager.cancel(operation)
    operation.cancel()
  }

  private fun setAlarmClock(triggerAt: Long, operation: PendingIntent): Boolean =
    try {
      val show = AppLaunch.pendingIntent(context, AlarmContract.REQUEST_SHOW, alarmLaunch = false)
      alarmManager.setAlarmClock(AlarmManager.AlarmClockInfo(triggerAt, show), operation)
      true
    } catch (e: SecurityException) {
      Log.w(AlarmContract.TAG, "setAlarmClock refused", e)
      false
    }

  private fun setExact(triggerAt: Long, operation: PendingIntent): Boolean =
    try {
      alarmManager.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAt, operation)
      true
    } catch (e: SecurityException) {
      Log.w(AlarmContract.TAG, "setExactAndAllowWhileIdle refused", e)
      false
    }

  /**
   * The intent AlarmManager sends when [requestCode]'s alarm is due. It carries nothing: the
   * receiver looks at what is due in the store. (Earlier versions' alarm, with the same request
   * code and action, is replaced by the first arming.)
   */
  private fun firePendingIntent(requestCode: Int): PendingIntent {
    val fire = Intent(context, AlarmReceiver::class.java).setAction(AlarmContract.ACTION_FIRE)
    return PendingIntent.getBroadcast(
      context,
      requestCode,
      fire,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )
  }

  private companion object {
    const val RING_SOON_DELAY_MS = 1_000L
  }
}
