package net.tdobson.evilalarm.alarm

/** The single pending alarm (one-shot, as on the N900). */
internal data class ScheduledAlarm(
  /** Wall-clock time in epoch milliseconds. */
  val triggerAt: Long,
  /** 'alarm' or 'snooze'. */
  val kind: String,
) {
  fun toJs(): Map<String, Any> = mapOf("triggerAt" to triggerAt.toDouble(), "kind" to kind)
}
