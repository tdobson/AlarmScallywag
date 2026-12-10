package net.tdobson.alarmscallywag.alarm

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.os.Build
import android.view.WindowManager

/**
 * Lets the app's activity show over the lock screen and switch the screen on while an alarm rings,
 * like the fullscreen alarm window on the N900. The game can be played without unlocking; once the
 * ring is stopped the lock screen is back in charge.
 */
internal object LockScreenWindow {
  /**
   * Whether the activity should take over the lock screen: while a real alarm rings, or when it
   * was opened from the alarm notification while any ring is still going. That includes a stored
   * ring that has no service yet ([RingFallback]): the activity has to be in front to start it.
   */
  fun wanted(context: Context, intent: Intent?): Boolean {
    if (RingState.isRealRing()) {
      return true
    }
    if (!AppLaunch.isAlarmLaunch(intent)) {
      return false
    }
    return RingState.current != null || AlarmStore(context).activeRing() != null
  }

  /** Applies [wanted] to the activity. */
  fun update(activity: Activity, intent: Intent? = activity.intent) =
    set(activity, wanted(activity, intent))

  fun set(activity: Activity, show: Boolean) {
    activity.runOnUiThread { apply(activity, show) }
  }

  private fun apply(activity: Activity, show: Boolean) {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
      activity.setShowWhenLocked(show)
      activity.setTurnScreenOn(show)
      return
    }
    @Suppress("DEPRECATION")
    val flags = WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON
    if (show) {
      activity.window.addFlags(flags)
    } else {
      activity.window.clearFlags(flags)
    }
  }
}
