package net.tdobson.wakeypop.alarm

import org.json.JSONArray
import org.json.JSONException
import org.json.JSONObject
import java.util.Calendar
import java.util.TimeZone

/** One ring of the alarm schedule that JS hands over with scheduleAlarms(). */
internal data class ScheduleEntry(
  /** The app's id of the alarm, handed back to JS with the ring. */
  val alarmId: String,
  /** Wall-clock time in epoch milliseconds. */
  val triggerAt: Long,
  /** The alarm's type ('normal', 'blubbels' or 'movement'), handed back with the ring too. */
  val module: String,
  /** A ring of a repeating alarm (one with repeat days). */
  val repeating: Boolean,
  /** The alarm's label for the notification, '' for none. */
  val label: String = "",
) {
  fun toJson(): JSONObject =
    JSONObject()
      .put(KEY_ALARM_ID, alarmId)
      .put(KEY_TRIGGER_AT, triggerAt)
      .put(KEY_MODULE, module)
      .put(KEY_REPEATING, repeating)
      .put(KEY_LABEL, label)

  /**
   * The same ring after the time zone changed from [oldZone] to [zone], or null if that puts it in
   * the past. A repeating alarm's ring keeps its date and wall-clock time; a one-shot alarm's moves
   * to the next time the clock shows its hour and minute (what JS nextTriggerAt picks). A ring that
   * is already due stays where it is.
   */
  fun movedToZone(oldZone: TimeZone, zone: TimeZone, now: Long): ScheduleEntry? {
    if (triggerAt <= now) {
      return this
    }
    val old = Calendar.getInstance(oldZone).apply { timeInMillis = triggerAt }
    val next = Calendar.getInstance(zone)
    if (repeating) {
      next.clear()
      next.set(
        old.get(Calendar.YEAR),
        old.get(Calendar.MONTH),
        old.get(Calendar.DAY_OF_MONTH),
        old.get(Calendar.HOUR_OF_DAY),
        old.get(Calendar.MINUTE),
        0,
      )
    } else {
      next.timeInMillis = now
      next.set(Calendar.HOUR_OF_DAY, old.get(Calendar.HOUR_OF_DAY))
      next.set(Calendar.MINUTE, old.get(Calendar.MINUTE))
      next.set(Calendar.SECOND, 0)
      next.set(Calendar.MILLISECOND, 0)
      if (next.timeInMillis <= now) {
        next.add(Calendar.DAY_OF_MONTH, 1)
      }
    }
    return if (next.timeInMillis > now) copy(triggerAt = next.timeInMillis) else null
  }

  companion object {
    private const val KEY_ALARM_ID = "alarmId"
    private const val KEY_TRIGGER_AT = "triggerAt"
    private const val KEY_MODULE = "module"
    private const val KEY_REPEATING = "repeating"
    private const val KEY_LABEL = "label"

    fun listToJson(entries: List<ScheduleEntry>): String =
      JSONArray().apply { entries.forEach { put(it.toJson()) } }.toString()

    /** The entries stored by [listToJson]; anything unreadable is left out. */
    fun listFromJson(text: String?): List<ScheduleEntry> {
      if (text.isNullOrEmpty()) {
        return emptyList()
      }
      return try {
        val array = JSONArray(text)
        (0 until array.length()).mapNotNull { index -> array.optJSONObject(index)?.let(::fromJson) }
      } catch (e: JSONException) {
        emptyList()
      }
    }

    private fun fromJson(json: JSONObject): ScheduleEntry? {
      if (!json.has(KEY_TRIGGER_AT)) {
        return null
      }
      return ScheduleEntry(
        alarmId = json.optString(KEY_ALARM_ID, ""),
        triggerAt = json.optLong(KEY_TRIGGER_AT),
        module = json.optString(KEY_MODULE, ""),
        repeating = json.optBoolean(KEY_REPEATING, false),
        label = json.optString(KEY_LABEL, ""),
      )
    }
  }
}
