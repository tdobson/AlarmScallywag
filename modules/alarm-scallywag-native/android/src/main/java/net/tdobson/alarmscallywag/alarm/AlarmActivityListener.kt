package net.tdobson.alarmscallywag.alarm

import android.app.Activity
import android.os.Bundle
import expo.modules.core.interfaces.ReactActivityLifecycleListener

/**
 * Hooks into the app's main activity (no MainActivity changes needed). When it is created or comes
 * back to the front during a ring, it shows over the lock screen and turns the screen on. Being in
 * front is also the moment to restart a ring that was interrupted (a crash, or Android refusing to
 * start the ring service from the background).
 */
internal class AlarmActivityListener : ReactActivityLifecycleListener {
  override fun onCreate(activity: Activity, savedInstanceState: Bundle?) {
    LockScreenWindow.update(activity)
  }

  override fun onResume(activity: Activity) {
    RingService.resumeIfInterrupted(activity.applicationContext)
    LockScreenWindow.update(activity)
  }
}
