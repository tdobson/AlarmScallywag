package net.tdobson.alarmscallywag.alarm

import android.content.Context
import expo.modules.core.interfaces.Package
import expo.modules.core.interfaces.ReactActivityLifecycleListener

/**
 * Found by Expo autolinking because the file name ends in Package.kt and it imports
 * expo.modules.core.interfaces.Package; it registers [AlarmActivityListener] on the main activity.
 */
class AlarmScallywagPackage : Package {
  override fun createReactActivityLifecycleListeners(activityContext: Context): List<ReactActivityLifecycleListener> =
    listOf(AlarmActivityListener())
}
