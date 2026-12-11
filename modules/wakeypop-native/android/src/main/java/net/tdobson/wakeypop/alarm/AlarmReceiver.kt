package net.tdobson.wakeypop.alarm

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.util.Log

/**
 * AlarmManager fires this when a ring of the schedule or the single ring (the snooze) is due. What
 * is due comes off the store, the next ring is armed, and the ring starts with the defaults stored
 * by configure(), telling JS which alarm it is.
 */
class AlarmReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    if (intent.action != AlarmContract.ACTION_FIRE) {
      return
    }
    val request = AlarmScheduler(context).takeDue(AlarmStore(context))
    if (request == null) {
      Log.w(AlarmContract.TAG, "An alarm fired with nothing due")
      return
    }
    RingService.start(context, request, notifyJs = true)
  }
}
