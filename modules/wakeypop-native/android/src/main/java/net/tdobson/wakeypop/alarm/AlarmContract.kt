package net.tdobson.wakeypop.alarm

/** Names and numbers shared by the module, the receivers and the ring service. */
internal object AlarmContract {
  /** Log tag, and the start of the wake lock tag. */
  const val TAG = "Wakeypop"

  /** Start of every intent action and extra name: the Kotlin package of this module. */
  const val NAME_PREFIX = "net.tdobson.wakeypop.alarm"

  const val KIND_ALARM = "alarm"
  const val KIND_SNOOZE = "snooze"

  /** The bundled sound. Any id other than [SOUND_SYSTEM] plays it, so older ids still work. */
  const val SOUND_CLASSIC = "classic"
  const val SOUND_SYSTEM = "system"

  /** Name of the JS event sent when a scheduled alarm or snooze starts ringing. */
  const val EVENT_RING = "onRing"

  const val ACTION_FIRE = "$NAME_PREFIX.FIRE"
  const val ACTION_RING = "$NAME_PREFIX.RING"
  const val EXTRA_KIND = "$NAME_PREFIX.KIND"
  const val EXTRA_VOLUME = "$NAME_PREFIX.VOLUME"
  const val EXTRA_VIBRATE = "$NAME_PREFIX.VIBRATE"
  const val EXTRA_SOUND = "$NAME_PREFIX.SOUND"
  const val EXTRA_TEST = "$NAME_PREFIX.TEST"
  const val EXTRA_TIMEOUT = "$NAME_PREFIX.TIMEOUT"
  const val EXTRA_NOTIFY_JS = "$NAME_PREFIX.NOTIFY_JS"
  const val EXTRA_ALARM_ID = "$NAME_PREFIX.ALARM_ID"
  const val EXTRA_MODULE = "$NAME_PREFIX.MODULE"
  const val EXTRA_LABEL = "$NAME_PREFIX.LABEL"

  /** Marks an app launch that came from a ringing alarm (the full-screen intent). */
  const val EXTRA_ALARM_LAUNCH = "$NAME_PREFIX.ALARM_LAUNCH"

  /** The earliest ring of the alarm schedule. */
  const val REQUEST_FIRE = 4101
  const val REQUEST_SHOW = 4102
  const val REQUEST_FULL_SCREEN = 4103
  const val REQUEST_CONTENT = 4104

  /** The single ring: the snooze, or a ring armed a second ahead. */
  const val REQUEST_SINGLE = 4105

  const val CHANNEL_ID = "alarm_ringing"

  /** The channel of the alarm notification posted without the ring service (it has a sound). */
  const val FALLBACK_CHANNEL_ID = "alarm_fallback"
  const val NOTIFICATION_ID = 4242

  /**
   * A scheduled alarm that was missed (phone off) by less than this rings straight after boot. A
   * ring of the schedule that is due by less than this but has not fired yet is kept when JS hands
   * over a new schedule.
   */
  const val MISSED_GRACE_MS = 15 * 60 * 1000L

  /** An unfinished ring older than this is forgotten instead of being resumed. */
  const val MAX_RESUME_AGE_MS = 12 * 60 * 60 * 1000L

  /** Longest a single ring may hold the CPU awake (the longest alarm timeout is 600 minutes). */
  const val WAKE_LOCK_TIMEOUT_MS = 11 * 60 * 60 * 1000L

  /** A ring counts as due when AlarmManager fires this early (it should not fire early at all). */
  const val DUE_SLACK_MS = 2_000L

  /** keepvolume.sh reset the volume every 5 seconds; so do we. */
  const val KEEP_VOLUME_INTERVAL_MS = 5_000L

  /** Vibrator pattern from backend.cpp (PatternIncomingCall): 900 ms on, 1000 ms off. */
  const val VIBRATOR_ON_MS = 900L
  const val VIBRATOR_OFF_MS = 1000L
}
