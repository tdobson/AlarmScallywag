package net.tdobson.alarmscallywag.alarm

/** Names and numbers shared by the module, the receivers and the ring service. */
internal object AlarmContract {
  const val TAG = "AlarmScallywag"

  const val KIND_ALARM = "alarm"
  const val KIND_SNOOZE = "snooze"
  const val SOUND_SCALLYWAG = "scallywag"
  const val SOUND_SYSTEM = "system"

  /** Name of the JS event sent when a scheduled alarm or snooze starts ringing. */
  const val EVENT_RING = "onRing"

  const val ACTION_FIRE = "net.tdobson.alarmscallywag.alarm.FIRE"
  const val ACTION_RING = "net.tdobson.alarmscallywag.alarm.RING"
  const val EXTRA_KIND = "net.tdobson.alarmscallywag.alarm.KIND"
  const val EXTRA_VOLUME = "net.tdobson.alarmscallywag.alarm.VOLUME"
  const val EXTRA_VIBRATE = "net.tdobson.alarmscallywag.alarm.VIBRATE"
  const val EXTRA_SOUND = "net.tdobson.alarmscallywag.alarm.SOUND"
  const val EXTRA_TEST = "net.tdobson.alarmscallywag.alarm.TEST"
  const val EXTRA_TIMEOUT = "net.tdobson.alarmscallywag.alarm.TIMEOUT"
  const val EXTRA_NOTIFY_JS = "net.tdobson.alarmscallywag.alarm.NOTIFY_JS"

  /** Marks an app launch that came from a ringing alarm (the full-screen intent). */
  const val EXTRA_ALARM_LAUNCH = "net.tdobson.alarmscallywag.ALARM_LAUNCH"

  const val REQUEST_FIRE = 4101
  const val REQUEST_SHOW = 4102
  const val REQUEST_FULL_SCREEN = 4103
  const val REQUEST_CONTENT = 4104

  const val CHANNEL_ID = "alarm_scallywag_ringing"

  /** The channel of the alarm notification posted without the ring service (it has a sound). */
  const val FALLBACK_CHANNEL_ID = "alarm_scallywag_fallback"
  const val NOTIFICATION_ID = 4242

  /** A scheduled alarm that was missed (phone off) by less than this rings straight after boot. */
  const val MISSED_GRACE_MS = 15 * 60 * 1000L

  /** An unfinished ring older than this is forgotten instead of being resumed. */
  const val MAX_RESUME_AGE_MS = 12 * 60 * 60 * 1000L

  /** Longest a single ring may hold the CPU awake (the longest alarm timeout is 600 minutes). */
  const val WAKE_LOCK_TIMEOUT_MS = 11 * 60 * 60 * 1000L

  /** keepvolume.sh reset the volume every 5 seconds; so do we. */
  const val KEEP_VOLUME_INTERVAL_MS = 5_000L

  /** Vibrator pattern from backend.cpp (PatternIncomingCall): 900 ms on, 1000 ms off. */
  const val VIBRATOR_ON_MS = 900L
  const val VIBRATOR_OFF_MS = 1000L
}
