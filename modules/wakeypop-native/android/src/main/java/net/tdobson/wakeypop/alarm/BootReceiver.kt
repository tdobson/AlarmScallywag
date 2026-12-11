package net.tdobson.wakeypop.alarm

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import java.util.TimeZone

/**
 * AlarmManager forgets everything on reboot (and alarms can be dropped when the app is updated),
 * so the stored schedule and single ring are put back here. It runs at LOCKED_BOOT_COMPLETED,
 * before the phone is first unlocked (the store is in device-protected storage), and again at
 * BOOT_COMPLETED. Also runs when the time zone changes (an alarm keeps its wall-clock time), when
 * the clock is set, and when Android 12 grants exact alarms (an inexact alarm becomes an exact
 * one).
 *
 * Rings that need to happen now are armed a second ahead instead of being started here: Android 15
 * does not let a BOOT_COMPLETED receiver start a media playback foreground service, while an alarm
 * firing through setAlarmClock may.
 */
class BootReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val action = intent.action ?: return
    if (action !in HANDLED_ACTIONS) {
      return
    }
    val store = AlarmStore(context)
    val now = System.currentTimeMillis()
    if (action == Intent.ACTION_TIMEZONE_CHANGED) {
      moveToNewZone(store, intent, now)
    }
    val scheduler = AlarmScheduler(context)
    if (!resumeInterruptedRing(scheduler, store, now)) {
      rearmSingle(scheduler, store, now)
    }
    rearmSchedule(scheduler, store, now)
  }

  /**
   * A real ring that never got stopped (the phone was switched off while it rang) starts again,
   * unless it was snoozed: then the snooze, put back by [rearmSingle], rings when it is due.
   * One that had already given up stays quiet: it is kept, so opening the app resumes it (silent,
   * see [RingService]) and shows Stop, but not armed, which would ring it afresh.
   */
  private fun resumeInterruptedRing(scheduler: AlarmScheduler, store: AlarmStore, now: Long): Boolean {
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
    scheduler.ringSoon(store, ring.request, now)
    return true
  }

  /** The alarm times were picked on the wall clock: keep them there in the new zone. */
  private fun moveToNewZone(store: AlarmStore, intent: Intent, now: Long) {
    val zone =
      intent.getStringExtra(EXTRA_TIME_ZONE)?.let { TimeZone.getTimeZone(it) } ?: TimeZone.getDefault()
    val oldZone = store.scheduleZone() ?: zone
    store.saveSchedule(store.schedule().mapNotNull { it.movedToZone(oldZone, zone, now) })
    store.saveScheduleZone(zone)
  }

  /** Rings missed by less than MISSED_GRACE_MS ring now; older ones are dropped. */
  private fun rearmSchedule(scheduler: AlarmScheduler, store: AlarmStore, now: Long) {
    val entries = store.schedule()
    val kept = entries.filter { now - it.triggerAt < AlarmContract.MISSED_GRACE_MS }
    if (kept.size != entries.size) {
      store.saveSchedule(kept)
    }
    scheduler.armSchedule(store, now)
  }

  private fun rearmSingle(scheduler: AlarmScheduler, store: AlarmStore, now: Long) {
    val ring = store.single() ?: return
    if (now - ring.triggerAt < AlarmContract.MISSED_GRACE_MS) {
      scheduler.armSingle(store, now)
    } else {
      scheduler.cancelSingle(store)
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
