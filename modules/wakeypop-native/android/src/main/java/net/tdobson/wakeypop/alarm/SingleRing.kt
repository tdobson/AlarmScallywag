package net.tdobson.wakeypop.alarm

/**
 * A ring armed on its own, outside the alarm schedule: the snooze of the ring in progress, or a
 * ring armed a second ahead because it could not start where it was asked for (see
 * [AlarmScheduler.ringSoon]). Only one at a time.
 */
internal data class SingleRing(
  /** Wall-clock time in epoch milliseconds. */
  val triggerAt: Long,
  /** 'alarm' or 'snooze'. */
  val kind: String,
  /** The alarm it belongs to, '' when not known. */
  val alarmId: String = "",
  /** That alarm's type, '' when not known. */
  val module: String = "",
  /** That alarm's label, '' for none or when not known. */
  val label: String = "",
)
