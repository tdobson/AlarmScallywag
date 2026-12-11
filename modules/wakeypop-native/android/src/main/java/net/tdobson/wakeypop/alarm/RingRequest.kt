package net.tdobson.wakeypop.alarm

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
  /** The alarm that rings (the app's id), '' for a test or when not known. */
  val alarmId: String = "",
  /** That alarm's type, '' when not known. */
  val module: String = "",
  /** That alarm's label, shown in the notification; '' for none. */
  val label: String = "",
) {
  fun writeTo(intent: Intent): Intent =
    intent
      .putExtra(AlarmContract.EXTRA_KIND, kind)
      .putExtra(AlarmContract.EXTRA_VOLUME, volume)
      .putExtra(AlarmContract.EXTRA_VIBRATE, vibrate)
      .putExtra(AlarmContract.EXTRA_SOUND, sound)
      .putExtra(AlarmContract.EXTRA_TEST, test)
      .putExtra(AlarmContract.EXTRA_TIMEOUT, timeoutMs)
      .putExtra(AlarmContract.EXTRA_ALARM_ID, alarmId)
      .putExtra(AlarmContract.EXTRA_MODULE, module)
      .putExtra(AlarmContract.EXTRA_LABEL, label)

  companion object {
    /** A scheduled ring of [kind] for alarm [alarmId] (of type [module]), rung with [defaults]. */
    fun fromDefaults(
      kind: String,
      alarmId: String,
      module: String,
      defaults: RingDefaults,
      label: String = "",
    ) = RingRequest(
        kind,
        defaults.volume,
        defaults.vibrate,
        defaults.sound,
        test = false,
        timeoutMs = defaults.timeoutMs,
        alarmId = alarmId,
        module = module,
        label = label,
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
        alarmId = intent.getStringExtra(AlarmContract.EXTRA_ALARM_ID) ?: "",
        module = intent.getStringExtra(AlarmContract.EXTRA_MODULE) ?: "",
        label = intent.getStringExtra(AlarmContract.EXTRA_LABEL) ?: "",
      )
    }
  }
}
