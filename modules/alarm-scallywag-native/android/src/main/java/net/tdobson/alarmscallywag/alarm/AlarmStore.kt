package net.tdobson.alarmscallywag.alarm

import android.content.Context
import android.content.SharedPreferences
import android.util.Log
import androidx.core.content.edit
import androidx.core.os.UserManagerCompat
import java.util.TimeZone

/**
 * SharedPreferences for the native side: the ring defaults, the pending alarm, the ring in
 * progress (so a ring interrupted by a crash or a reboot can start again) and the alarm volume to
 * restore afterwards.
 *
 * They live in device-protected storage, which can be read after a reboot before the phone is
 * first unlocked, so the alarm can be put back and ring then (see [BootReceiver]).
 */
internal class AlarmStore(context: Context) {
  private val prefs: SharedPreferences = open(context.applicationContext)

  fun saveDefaults(defaults: RingDefaults) =
    prefs.edit {
      putFloat(KEY_VOLUME, defaults.volume.toFloat())
      putBoolean(KEY_VIBRATE, defaults.vibrate)
      putString(KEY_SOUND, defaults.sound)
      putLong(KEY_TIMEOUT, defaults.timeoutMs)
    }

  fun defaults(): RingDefaults {
    val fallback = RingDefaults()
    return RingDefaults(
      volume = prefs.getFloat(KEY_VOLUME, fallback.volume.toFloat()).toDouble(),
      vibrate = prefs.getBoolean(KEY_VIBRATE, fallback.vibrate),
      sound = prefs.getString(KEY_SOUND, null) ?: fallback.sound,
      timeoutMs = prefs.getLong(KEY_TIMEOUT, fallback.timeoutMs),
    )
  }

  /** [zone]: the time zone the alarm time was picked in (see [ScheduledAlarm.movedToZone]). */
  fun saveScheduled(alarm: ScheduledAlarm, zone: TimeZone = TimeZone.getDefault()) =
    prefs.edit {
      putLong(KEY_TRIGGER_AT, alarm.triggerAt)
      putString(KEY_KIND, alarm.kind)
      putString(KEY_ZONE, zone.id)
    }

  fun scheduled(): ScheduledAlarm? {
    if (!prefs.contains(KEY_TRIGGER_AT)) {
      return null
    }
    val kind = prefs.getString(KEY_KIND, null) ?: AlarmContract.KIND_ALARM
    return ScheduledAlarm(prefs.getLong(KEY_TRIGGER_AT, 0L), kind)
  }

  /** The time zone of the pending alarm, or null if it was saved before zones were stored. */
  fun scheduledZone(): TimeZone? = prefs.getString(KEY_ZONE, null)?.let { TimeZone.getTimeZone(it) }

  /** Whether a snooze is still to come: the ring in progress is snoozed until then. */
  fun snoozePending(now: Long): Boolean {
    val alarm = scheduled() ?: return false
    return alarm.kind == AlarmContract.KIND_SNOOZE && alarm.triggerAt > now
  }

  fun clearScheduled() =
    prefs.edit {
      remove(KEY_TRIGGER_AT)
      remove(KEY_KIND)
      remove(KEY_ZONE)
    }

  fun saveActiveRing(ring: ActiveRing) =
    prefs.edit {
      putLong(KEY_RING_STARTED_AT, ring.startedAt)
      putString(KEY_RING_KIND, ring.request.kind)
      putFloat(KEY_RING_VOLUME, ring.request.volume.toFloat())
      putBoolean(KEY_RING_VIBRATE, ring.request.vibrate)
      putString(KEY_RING_SOUND, ring.request.sound)
      putLong(KEY_RING_TIMEOUT, ring.request.timeoutMs)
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
        timeoutMs = prefs.getLong(KEY_RING_TIMEOUT, defaults.timeoutMs),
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
      remove(KEY_RING_TIMEOUT)
    }

  /** The alarm stream volume from before we turned it up, or null if we have not touched it. */
  fun savedStreamVolume(): Int? =
    if (prefs.contains(KEY_SAVED_STREAM_VOLUME)) prefs.getInt(KEY_SAVED_STREAM_VOLUME, 0) else null

  fun saveStreamVolume(volume: Int) = prefs.edit { putInt(KEY_SAVED_STREAM_VOLUME, volume) }

  fun clearStreamVolume() = prefs.edit { remove(KEY_SAVED_STREAM_VOLUME) }

  private companion object {
    const val PREFS_NAME = "net.tdobson.alarmscallywag.alarm"

    /** Whether this process has moved (or tried to move) the old credential-storage file over. */
    @Volatile
    var moved = false

    /**
     * Earlier versions kept the file in the normal (credential-encrypted) storage; it is moved to
     * device-protected storage the first time we run with the phone unlocked.
     */
    fun open(context: Context): SharedPreferences {
      val device = context.createDeviceProtectedStorageContext()
      if (!moved && UserManagerCompat.isUserUnlocked(context)) {
        moved = true
        if (!device.moveSharedPreferencesFrom(context, PREFS_NAME)) {
          Log.w(AlarmContract.TAG, "Could not move the alarm store to device storage")
        }
      }
      return device.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
    }

    const val KEY_VOLUME = "defaults.volume"
    const val KEY_VIBRATE = "defaults.vibrate"
    const val KEY_SOUND = "defaults.sound"
    const val KEY_TIMEOUT = "defaults.timeoutMs"
    const val KEY_TRIGGER_AT = "scheduled.triggerAt"
    const val KEY_KIND = "scheduled.kind"
    const val KEY_ZONE = "scheduled.zone"
    const val KEY_RING_STARTED_AT = "ring.startedAt"
    const val KEY_RING_KIND = "ring.kind"
    const val KEY_RING_VOLUME = "ring.volume"
    const val KEY_RING_VIBRATE = "ring.vibrate"
    const val KEY_RING_SOUND = "ring.sound"
    const val KEY_RING_TIMEOUT = "ring.timeoutMs"
    const val KEY_SAVED_STREAM_VOLUME = "ring.savedStreamVolume"
  }
}
