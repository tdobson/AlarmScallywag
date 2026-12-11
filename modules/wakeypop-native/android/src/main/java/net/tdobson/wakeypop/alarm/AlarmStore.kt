package net.tdobson.wakeypop.alarm

import android.content.Context
import android.content.SharedPreferences
import android.util.Log
import androidx.core.content.edit
import androidx.core.os.UserManagerCompat
import java.util.TimeZone

/**
 * SharedPreferences for the native side: the ring defaults, the alarm schedule, the single ring
 * (the snooze), the ring in progress (so a ring interrupted by a crash or a reboot can start
 * again) and the alarm volume to restore afterwards.
 *
 * They live in device-protected storage, which can be read after a reboot before the phone is
 * first unlocked, so the alarm can be put back and ring then (see [BootReceiver]).
 */
internal class AlarmStore(context: Context) {
  private val prefs: SharedPreferences = open(context.applicationContext)

  init {
    moveOldScheduled()
  }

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

  /** The alarm schedule (sorted by time), as last saved. */
  fun schedule(): List<ScheduleEntry> = ScheduleEntry.listFromJson(prefs.getString(KEY_SCHEDULE, null))

  /** Keeps the time zone the schedule was worked out in (see [saveScheduleZone]). */
  fun saveSchedule(entries: List<ScheduleEntry>) =
    prefs.edit { putString(KEY_SCHEDULE, ScheduleEntry.listToJson(entries.sortedBy { it.triggerAt })) }

  /** [zone]: the time zone the schedule's times were picked in (see [ScheduleEntry.movedToZone]). */
  fun saveScheduleZone(zone: TimeZone = TimeZone.getDefault()) = prefs.edit { putString(KEY_SCHEDULE_ZONE, zone.id) }

  /** The time zone of the schedule, or null if none was stored. */
  fun scheduleZone(): TimeZone? = prefs.getString(KEY_SCHEDULE_ZONE, null)?.let { TimeZone.getTimeZone(it) }

  fun saveSingle(ring: SingleRing) =
    prefs.edit {
      putLong(KEY_SINGLE_TRIGGER_AT, ring.triggerAt)
      putString(KEY_SINGLE_KIND, ring.kind)
      putString(KEY_SINGLE_ALARM_ID, ring.alarmId)
      putString(KEY_SINGLE_MODULE, ring.module)
      putString(KEY_SINGLE_LABEL, ring.label)
    }

  /** The snooze, or a ring armed a second ahead, if there is one. */
  fun single(): SingleRing? {
    if (!prefs.contains(KEY_SINGLE_TRIGGER_AT)) {
      return null
    }
    return SingleRing(
      triggerAt = prefs.getLong(KEY_SINGLE_TRIGGER_AT, 0L),
      kind = prefs.getString(KEY_SINGLE_KIND, null) ?: AlarmContract.KIND_ALARM,
      alarmId = prefs.getString(KEY_SINGLE_ALARM_ID, null) ?: "",
      module = prefs.getString(KEY_SINGLE_MODULE, null) ?: "",
      label = prefs.getString(KEY_SINGLE_LABEL, null) ?: "",
    )
  }

  /** Whether a snooze is still to come: the ring in progress is snoozed until then. */
  fun snoozePending(now: Long): Boolean {
    val ring = single() ?: return false
    return ring.kind == AlarmContract.KIND_SNOOZE && ring.triggerAt > now
  }

  fun clearSingle() =
    prefs.edit {
      remove(KEY_SINGLE_TRIGGER_AT)
      remove(KEY_SINGLE_KIND)
      remove(KEY_SINGLE_ALARM_ID)
      remove(KEY_SINGLE_MODULE)
      remove(KEY_SINGLE_LABEL)
    }

  /**
   * Earlier versions kept one pending ring (the one-shot alarm or the snooze). A snooze moves to
   * the single slot, an alarm into the schedule (its alarm not known), where the next arming puts
   * them back.
   */
  private fun moveOldScheduled() {
    if (!prefs.contains(OLD_KEY_TRIGGER_AT)) {
      return
    }
    val triggerAt = prefs.getLong(OLD_KEY_TRIGGER_AT, 0L)
    val kind = prefs.getString(OLD_KEY_KIND, null) ?: AlarmContract.KIND_ALARM
    if (kind == AlarmContract.KIND_SNOOZE) {
      saveSingle(SingleRing(triggerAt, kind))
    } else {
      saveSchedule(schedule() + ScheduleEntry("", triggerAt, "", repeating = false))
    }
    prefs.edit {
      remove(OLD_KEY_TRIGGER_AT)
      remove(OLD_KEY_KIND)
      remove(OLD_KEY_ZONE)
    }
  }

  fun saveActiveRing(ring: ActiveRing) =
    prefs.edit {
      putLong(KEY_RING_STARTED_AT, ring.startedAt)
      putString(KEY_RING_KIND, ring.request.kind)
      putString(KEY_RING_ALARM_ID, ring.request.alarmId)
      putString(KEY_RING_MODULE, ring.request.module)
      putString(KEY_RING_LABEL, ring.request.label)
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
        alarmId = prefs.getString(KEY_RING_ALARM_ID, null) ?: "",
        module = prefs.getString(KEY_RING_MODULE, null) ?: "",
        label = prefs.getString(KEY_RING_LABEL, null) ?: "",
      )
    return ActiveRing(request, prefs.getLong(KEY_RING_STARTED_AT, 0L))
  }

  fun clearActiveRing() =
    prefs.edit {
      remove(KEY_RING_STARTED_AT)
      remove(KEY_RING_KIND)
      remove(KEY_RING_ALARM_ID)
      remove(KEY_RING_MODULE)
      remove(KEY_RING_LABEL)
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
    const val PREFS_NAME = "alarm_store"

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
    const val KEY_SCHEDULE = "schedule.entries"
    const val KEY_SCHEDULE_ZONE = "schedule.zone"
    const val KEY_SINGLE_TRIGGER_AT = "single.triggerAt"
    const val KEY_SINGLE_KIND = "single.kind"
    const val KEY_SINGLE_ALARM_ID = "single.alarmId"
    const val KEY_SINGLE_MODULE = "single.module"
    const val KEY_SINGLE_LABEL = "single.label"
    const val OLD_KEY_TRIGGER_AT = "scheduled.triggerAt"
    const val OLD_KEY_KIND = "scheduled.kind"
    const val OLD_KEY_ZONE = "scheduled.zone"
    const val KEY_RING_STARTED_AT = "ring.startedAt"
    const val KEY_RING_KIND = "ring.kind"
    const val KEY_RING_ALARM_ID = "ring.alarmId"
    const val KEY_RING_MODULE = "ring.module"
    const val KEY_RING_LABEL = "ring.label"
    const val KEY_RING_VOLUME = "ring.volume"
    const val KEY_RING_VIBRATE = "ring.vibrate"
    const val KEY_RING_SOUND = "ring.sound"
    const val KEY_RING_TIMEOUT = "ring.timeoutMs"
    const val KEY_SAVED_STREAM_VOLUME = "ring.savedStreamVolume"
  }
}
