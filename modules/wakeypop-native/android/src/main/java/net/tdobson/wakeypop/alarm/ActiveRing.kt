package net.tdobson.wakeypop.alarm

/** A ring in progress. */
internal data class ActiveRing(
  val request: RingRequest,
  /** Epoch milliseconds. */
  val startedAt: Long,
) {
  /**
   * When the ring gives up (epoch ms), or null if it never does: no timeout was given, or it is a
   * test (a test snooze starts the JS session again without a new native ring, so a deadline
   * counted from here would cut the restarted test short).
   */
  val giveUpAt: Long?
    get() = if (request.test || request.timeoutMs <= 0L) null else startedAt + request.timeoutMs

  /** Whether the ring is past its timeout at [now] (epoch ms). */
  fun isPastTimeout(now: Long): Boolean = giveUpAt?.let { now >= it } ?: false

  fun toStateJs(): Map<String, Any?> =
    mapOf(
      "ringing" to true,
      "startedAt" to startedAt.toDouble(),
      "kind" to request.kind,
      "test" to request.test,
      "alarmId" to request.alarmId.ifEmpty { null },
      "module" to request.module.ifEmpty { null },
    )

  fun toEventJs(): Map<String, Any?> =
    mapOf(
      "kind" to request.kind,
      "startedAt" to startedAt.toDouble(),
      "alarmId" to request.alarmId.ifEmpty { null },
      "module" to request.module.ifEmpty { null },
    )

  companion object {
    val NOT_RINGING_JS: Map<String, Any?> =
      mapOf(
        "ringing" to false,
        "startedAt" to null,
        "kind" to null,
        "test" to false,
        "alarmId" to null,
        "module" to null,
      )
  }
}
