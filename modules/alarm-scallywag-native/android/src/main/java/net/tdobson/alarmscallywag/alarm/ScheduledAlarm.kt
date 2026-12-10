package net.tdobson.alarmscallywag.alarm

import java.util.Calendar
import java.util.TimeZone

/** The single pending alarm (one-shot, as on the N900). */
internal data class ScheduledAlarm(
  /** Wall-clock time in epoch milliseconds. */
  val triggerAt: Long,
  /** 'alarm' or 'snooze'. */
  val kind: String,
) {
  fun toJs(): Map<String, Any> = mapOf("triggerAt" to triggerAt.toDouble(), "kind" to kind)

  /**
   * The same alarm after the time zone changed from [oldZone] to [zone]: the next time the clock
   * shows the hour and minute this alarm showed in [oldZone] (what JS nextTriggerAt picks too). A
   * snooze is a span of time and stays where it is, and so does an alarm that is already due.
   */
  fun movedToZone(oldZone: TimeZone, zone: TimeZone, now: Long): ScheduledAlarm {
    if (kind != AlarmContract.KIND_ALARM || triggerAt <= now) {
      return this
    }
    val old = Calendar.getInstance(oldZone).apply { timeInMillis = triggerAt }
    val next =
      Calendar.getInstance(zone).apply {
        timeInMillis = now
        set(Calendar.HOUR_OF_DAY, old.get(Calendar.HOUR_OF_DAY))
        set(Calendar.MINUTE, old.get(Calendar.MINUTE))
        set(Calendar.SECOND, 0)
        set(Calendar.MILLISECOND, 0)
      }
    if (next.timeInMillis <= now) {
      next.add(Calendar.DAY_OF_MONTH, 1)
    }
    return copy(triggerAt = next.timeInMillis)
  }
}
