package net.tdobson.evilalarm.alarm

/** A ring in progress. */
internal data class ActiveRing(
  val request: RingRequest,
  /** Epoch milliseconds. */
  val startedAt: Long,
) {
  fun toStateJs(): Map<String, Any> =
    mapOf(
      "ringing" to true,
      "startedAt" to startedAt.toDouble(),
      "kind" to request.kind,
      "test" to request.test,
    )

  fun toEventJs(): Map<String, Any> = mapOf("kind" to request.kind, "startedAt" to startedAt.toDouble())

  companion object {
    val NOT_RINGING_JS: Map<String, Any?> =
      mapOf("ringing" to false, "startedAt" to null, "kind" to null, "test" to false)
  }
}
