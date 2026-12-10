package net.tdobson.alarmscallywag.alarm

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import java.util.TimeZone

/**
 * AlarmManager forgets everything on reboot (and alarms can be dropped when the app is updated),
 * so the stored alarm is put back here. It runs at LOCKED_BOOT_COMPLETED, before the phone is
 * first unlocked (the store is in device-protected storage), and again at BOOT_COMPLETED. Also
 * runs when the time zone changes (an alarm keeps its wall-clock time), when the clock is set, and
 * when Android 12 grants exact alarms (an inexact alarm becomes an exact one).
 *
 * Rings that need to happen now are scheduled a second ahead instead of being started here:
 * Android 15 does not let a BOOT_COMPLETED receiver start a media playback foreground service,
 * while an alarm firing through setAlarmClock may.
 */
class BootReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val action = intent.action ?: return
    if (action !in HANDLED_ACTIONS) {
      return
    }
    val store = AlarmStore(context)
    val now = System.currentTimeMillis()
    if (resumeInterruptedRing(context, store, now)) {
      return
    }
    if (action == Intent.ACTION_TIMEZONE_CHANGED) {
      moveToNewZone(store, intent, now)
    }
    rearmScheduled(context, store, now)
  }

  /**
   * A real ring that never got stopped (the phone was switched off while it rang) starts again,
   * unless it was snoozed: then the snooze, put back by [rearmScheduled], rings when it is due.
   * One that had already given up stays quiet: it is kept, so opening the app resumes it (silent,
   * see [RingService]) and shows Stop, but not armed, which would ring it afresh.
   */
  private fun resumeInterruptedRing(context: Context, store: AlarmStore, now: Long): Boolean {
    if (RingState.current != null) {
      return false
    }
    val ring = store.activeRing() ?: return false
    val snoozed = store.snoozePending(now)
    val tooOld = now - ring.startedAt > AlarmContract.MAX_RESUME_AGE_MS
    if (ring.isPastTimeout(now) && !snoozed && !tooOld) {
      return false
    }
    store.clearActiveRing()
    if (tooOld || snoozed) {
      return false
    }
    AlarmScheduler(context).ringSoon(store, ring.request.kind, now)
    return true
  }

  /** The alarm time was picked on the wall clock: keep it there in the new zone. */
  private fun moveToNewZone(store: AlarmStore, intent: Intent, now: Long) {
    val alarm = store.scheduled() ?: return
    val zone =
      intent.getStringExtra(EXTRA_TIME_ZONE)?.let { TimeZone.getTimeZone(it) } ?: TimeZone.getDefault()
    val oldZone = store.scheduledZone() ?: zone
    store.saveScheduled(alarm.movedToZone(oldZone, zone, now), zone)
  }

  private fun rearmScheduled(context: Context, store: AlarmStore, now: Long) {
    val alarm = store.scheduled() ?: return
    val lateBy = now - alarm.triggerAt
    when {
      lateBy <= 0 -> AlarmScheduler(context).schedule(alarm)
      lateBy < AlarmContract.MISSED_GRACE_MS -> AlarmScheduler(context).ringSoon(store, alarm.kind, now)
      else -> store.clearScheduled()
    }
  }

  private companion object {
    /** Intent.EXTRA_TIMEZONE (named in API 30, sent long before). */
    const val EXTRA_TIME_ZONE = "time-zone"

    /** AlarmManager.ACTION_SCHEDULE_EXACT_ALARM_PERMISSION_STATE_CHANGED (API 31). */
    const val ACTION_EXACT_ALARM_GRANTED = "android.app.action.SCHEDULE_EXACT_ALARM_PERMISSION_STATE_CHANGED"

    val HANDLED_ACTIONS =
      setOf(
        Intent.ACTION_LOCKED_BOOT_COMPLETED,
        Intent.ACTION_BOOT_COMPLETED,
        Intent.ACTION_MY_PACKAGE_REPLACED,
        Intent.ACTION_TIME_CHANGED,
        Intent.ACTION_TIMEZONE_CHANGED,
        ACTION_EXACT_ALARM_GRANTED,
      )
  }
}
