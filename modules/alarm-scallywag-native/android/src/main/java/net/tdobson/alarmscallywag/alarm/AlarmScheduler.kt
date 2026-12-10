package net.tdobson.alarmscallywag.alarm

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import android.util.Log

/**
 * Puts the single pending alarm into AlarmManager.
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

  fun schedule(alarm: ScheduledAlarm) {
    val operation = firePendingIntent(alarm.kind)
    if (canScheduleExact() && (setAlarmClock(alarm.triggerAt, operation) || setExact(alarm.triggerAt, operation))) {
      return
    }
    Log.w(AlarmContract.TAG, "Exact alarms not allowed, scheduling an inexact alarm")
    alarmManager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, alarm.triggerAt, operation)
  }

  /**
   * Arms a ring a second from now (and stores it, so a reboot keeps it). Used where we may not
   * start the ring service ourselves: an alarm firing through setAlarmClock may.
   */
  fun ringSoon(store: AlarmStore, kind: String, now: Long = System.currentTimeMillis()) {
    val alarm = ScheduledAlarm(now + RING_SOON_DELAY_MS, kind)
    store.saveScheduled(alarm)
    schedule(alarm)
  }

  fun cancel() {
    // PendingIntent equality ignores extras, so this matches whatever kind was scheduled.
    val operation = firePendingIntent(AlarmContract.KIND_ALARM)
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

  private fun firePendingIntent(kind: String): PendingIntent {
    val fire =
      Intent(context, AlarmReceiver::class.java)
        .setAction(AlarmContract.ACTION_FIRE)
        .putExtra(AlarmContract.EXTRA_KIND, kind)
    return PendingIntent.getBroadcast(
      context,
      AlarmContract.REQUEST_FIRE,
      fire,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )
  }

  private companion object {
    const val RING_SOON_DELAY_MS = 1_000L
  }
}
