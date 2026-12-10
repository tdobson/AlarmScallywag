package net.tdobson.alarmscallywag.alarm

import android.content.Intent

/** Everything the ring service needs to start ringing. Travels to the service as intent extras. */
internal data class RingRequest(
  /** 'alarm' or 'snooze'. Test rings use 'alarm'. */
  val kind: String,
  /** Absolute volume 0..1. */
  val volume: Double,
  val vibrate: Boolean,
  val sound: String,
  /** Test alarm: no lock-screen takeover, not resumed after the app is killed. */
  val test: Boolean,
  /** The ring gives up this long after it starts, in ms (see [ActiveRing.giveUpAt]). 0: never. */
  val timeoutMs: Long = 0L,
) {
  fun writeTo(intent: Intent): Intent =
    intent
      .putExtra(AlarmContract.EXTRA_KIND, kind)
      .putExtra(AlarmContract.EXTRA_VOLUME, volume)
      .putExtra(AlarmContract.EXTRA_VIBRATE, vibrate)
      .putExtra(AlarmContract.EXTRA_SOUND, sound)
      .putExtra(AlarmContract.EXTRA_TEST, test)
      .putExtra(AlarmContract.EXTRA_TIMEOUT, timeoutMs)

  companion object {
    fun fromDefaults(kind: String, defaults: RingDefaults) =
      RingRequest(
        kind,
        defaults.volume,
        defaults.vibrate,
        defaults.sound,
        test = false,
        timeoutMs = defaults.timeoutMs,
      )

    /** Reads a request written by [writeTo], or null when the intent is not a ring request. */
    fun fromIntent(intent: Intent): RingRequest? {
      if (intent.action != AlarmContract.ACTION_RING) {
        return null
      }
      val defaults = RingDefaults()
      return RingRequest(
        kind = intent.getStringExtra(AlarmContract.EXTRA_KIND) ?: AlarmContract.KIND_ALARM,
        volume = intent.getDoubleExtra(AlarmContract.EXTRA_VOLUME, defaults.volume),
        vibrate = intent.getBooleanExtra(AlarmContract.EXTRA_VIBRATE, defaults.vibrate),
        sound = intent.getStringExtra(AlarmContract.EXTRA_SOUND) ?: defaults.sound,
        test = intent.getBooleanExtra(AlarmContract.EXTRA_TEST, false),
        timeoutMs = intent.getLongExtra(AlarmContract.EXTRA_TIMEOUT, defaults.timeoutMs),
      )
    }
  }
}
