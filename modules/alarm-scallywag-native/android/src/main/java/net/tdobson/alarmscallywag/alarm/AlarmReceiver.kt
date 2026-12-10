package net.tdobson.alarmscallywag.alarm

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/**
 * AlarmManager fires this when the alarm or snooze is due. It forgets the (one-shot) pending
 * alarm and starts ringing with the defaults stored by configure().
 */
class AlarmReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    if (intent.action != AlarmContract.ACTION_FIRE) {
      return
    }
    val store = AlarmStore(context)
    val kind =
      intent.getStringExtra(AlarmContract.EXTRA_KIND)
        ?: store.scheduled()?.kind
        ?: AlarmContract.KIND_ALARM
    store.clearScheduled()
    RingService.start(context, RingRequest.fromDefaults(kind, store.defaults()), notifyJs = true)
  }
}
