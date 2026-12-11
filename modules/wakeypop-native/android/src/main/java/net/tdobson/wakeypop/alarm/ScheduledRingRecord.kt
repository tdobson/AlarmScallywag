package net.tdobson.wakeypop.alarm

import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record

/** A ring of the schedule as JS sends it to scheduleAlarms() (NativeScheduledRing). */
class ScheduledRingRecord : Record {
  @Field
  val alarmId: String = ""

  /** Epoch milliseconds (a JS number). */
  @Field
  val triggerAt: Double = 0.0

  @Field
  val module: String = ""

  @Field
  val repeating: Boolean = false

  /** The alarm's label, '' for none. */
  @Field
  val label: String = ""

  internal fun toEntry() = ScheduleEntry(alarmId, triggerAt.toLong(), module, repeating, label)
}
