package net.tdobson.evilalarm.alarm

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/**
 * AlarmManager forgets everything on reboot (and alarms can be dropped when the app is updated),
 * so the stored alarm is put back here. Also runs when the clock or the time zone changes.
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
    rearmScheduled(context, store, now)
  }

  /** A real ring that never got stopped (the phone was switched off while it rang) starts again. */
  private fun resumeInterruptedRing(context: Context, store: AlarmStore, now: Long): Boolean {
    if (RingState.current != null) {
      return false
    }
    val ring = store.activeRing() ?: return false
    store.clearActiveRing()
    if (now - ring.startedAt > AlarmContract.MAX_RESUME_AGE_MS) {
      return false
    }
    ringSoon(context, store, ring.request.kind, now)
    return true
  }

  private fun rearmScheduled(context: Context, store: AlarmStore, now: Long) {
    val alarm = store.scheduled() ?: return
    val lateBy = now - alarm.triggerAt
    when {
      lateBy <= 0 -> AlarmScheduler(context).schedule(alarm)
      lateBy < AlarmContract.MISSED_GRACE_MS -> ringSoon(context, store, alarm.kind, now)
      else -> store.clearScheduled()
    }
  }

  private fun ringSoon(context: Context, store: AlarmStore, kind: String, now: Long) {
    val alarm = ScheduledAlarm(now + RING_SOON_DELAY_MS, kind)
    store.saveScheduled(alarm)
    AlarmScheduler(context).schedule(alarm)
  }

  private companion object {
    const val RING_SOON_DELAY_MS = 1_000L
    val HANDLED_ACTIONS =
      setOf(
        Intent.ACTION_BOOT_COMPLETED,
        Intent.ACTION_MY_PACKAGE_REPLACED,
        Intent.ACTION_TIME_CHANGED,
        Intent.ACTION_TIMEZONE_CHANGED,
      )
  }
}
