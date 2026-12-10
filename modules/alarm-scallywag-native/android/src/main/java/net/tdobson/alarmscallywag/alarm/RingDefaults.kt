package net.tdobson.alarmscallywag.alarm

/**
 * How a scheduled alarm should ring, set from JS with configure(). Stored natively because the
 * JS app is usually not running when the alarm goes off.
 */
internal data class RingDefaults(
  /** Absolute volume 0..1. */
  val volume: Double = 0.8,
  val vibrate: Boolean = false,
  /** 'scallywag' (the bundled sound) or 'system' (the phone's default alarm tone). */
  val sound: String = AlarmContract.SOUND_SCALLYWAG,
  /** The ring gives up this long after it starts (alarm_timeout), in ms. 0: never. */
  val timeoutMs: Long = 0L,
)
