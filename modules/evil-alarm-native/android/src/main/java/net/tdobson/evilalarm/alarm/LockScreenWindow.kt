package net.tdobson.evilalarm.alarm

import android.app.Activity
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
   * was opened from the alarm notification while any ring is still going.
   */
  fun wanted(intent: Intent?): Boolean =
    RingState.isRealRing() || (RingState.current != null && AppLaunch.isAlarmLaunch(intent))

  /** Applies [wanted] to the activity. */
  fun update(activity: Activity, intent: Intent? = activity.intent) = set(activity, wanted(intent))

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
