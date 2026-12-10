package net.tdobson.evilalarm.alarm

import android.content.Context
import android.content.SharedPreferences
import androidx.core.content.edit

/**
 * SharedPreferences for the native side: the ring defaults, the pending alarm, the ring in
 * progress (so a ring interrupted by a crash or a reboot can start again) and the alarm volume to
 * restore afterwards.
 */
internal class AlarmStore(context: Context) {
  private val prefs: SharedPreferences =
    context.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

  fun saveDefaults(defaults: RingDefaults) =
    prefs.edit {
      putFloat(KEY_VOLUME, defaults.volume.toFloat())
      putBoolean(KEY_VIBRATE, defaults.vibrate)
      putString(KEY_SOUND, defaults.sound)
    }

  fun defaults(): RingDefaults {
    val fallback = RingDefaults()
    return RingDefaults(
      volume = prefs.getFloat(KEY_VOLUME, fallback.volume.toFloat()).toDouble(),
      vibrate = prefs.getBoolean(KEY_VIBRATE, fallback.vibrate),
      sound = prefs.getString(KEY_SOUND, null) ?: fallback.sound,
    )
  }

  fun saveScheduled(alarm: ScheduledAlarm) =
    prefs.edit {
      putLong(KEY_TRIGGER_AT, alarm.triggerAt)
      putString(KEY_KIND, alarm.kind)
    }

  fun scheduled(): ScheduledAlarm? {
    if (!prefs.contains(KEY_TRIGGER_AT)) {
      return null
    }
    val kind = prefs.getString(KEY_KIND, null) ?: AlarmContract.KIND_ALARM
    return ScheduledAlarm(prefs.getLong(KEY_TRIGGER_AT, 0L), kind)
  }

  fun clearScheduled() =
    prefs.edit {
      remove(KEY_TRIGGER_AT)
      remove(KEY_KIND)
    }

  fun saveActiveRing(ring: ActiveRing) =
    prefs.edit {
      putLong(KEY_RING_STARTED_AT, ring.startedAt)
      putString(KEY_RING_KIND, ring.request.kind)
      putFloat(KEY_RING_VOLUME, ring.request.volume.toFloat())
      putBoolean(KEY_RING_VIBRATE, ring.request.vibrate)
      putString(KEY_RING_SOUND, ring.request.sound)
    }

  /** The unfinished real (non-test) ring, if the last one never got stopped. */
  fun activeRing(): ActiveRing? {
    if (!prefs.contains(KEY_RING_STARTED_AT)) {
      return null
    }
    val defaults = RingDefaults()
    val request =
      RingRequest(
        kind = prefs.getString(KEY_RING_KIND, null) ?: AlarmContract.KIND_ALARM,
        volume = prefs.getFloat(KEY_RING_VOLUME, defaults.volume.toFloat()).toDouble(),
        vibrate = prefs.getBoolean(KEY_RING_VIBRATE, defaults.vibrate),
        sound = prefs.getString(KEY_RING_SOUND, null) ?: defaults.sound,
        test = false,
      )
    return ActiveRing(request, prefs.getLong(KEY_RING_STARTED_AT, 0L))
  }

  fun clearActiveRing() =
    prefs.edit {
      remove(KEY_RING_STARTED_AT)
      remove(KEY_RING_KIND)
      remove(KEY_RING_VOLUME)
      remove(KEY_RING_VIBRATE)
      remove(KEY_RING_SOUND)
    }

  /** The alarm stream volume from before we turned it up, or null if we have not touched it. */
  fun savedStreamVolume(): Int? =
    if (prefs.contains(KEY_SAVED_STREAM_VOLUME)) prefs.getInt(KEY_SAVED_STREAM_VOLUME, 0) else null

  fun saveStreamVolume(volume: Int) = prefs.edit { putInt(KEY_SAVED_STREAM_VOLUME, volume) }

  fun clearStreamVolume() = prefs.edit { remove(KEY_SAVED_STREAM_VOLUME) }

  private companion object {
    const val PREFS_NAME = "net.tdobson.evilalarm.alarm"
    const val KEY_VOLUME = "defaults.volume"
    const val KEY_VIBRATE = "defaults.vibrate"
    const val KEY_SOUND = "defaults.sound"
    const val KEY_TRIGGER_AT = "scheduled.triggerAt"
    const val KEY_KIND = "scheduled.kind"
    const val KEY_RING_STARTED_AT = "ring.startedAt"
    const val KEY_RING_KIND = "ring.kind"
    const val KEY_RING_VOLUME = "ring.volume"
    const val KEY_RING_VIBRATE = "ring.vibrate"
    const val KEY_RING_SOUND = "ring.sound"
    const val KEY_SAVED_STREAM_VOLUME = "ring.savedStreamVolume"
  }
}
