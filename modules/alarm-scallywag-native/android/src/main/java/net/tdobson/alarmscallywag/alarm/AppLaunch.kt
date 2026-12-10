package net.tdobson.alarmscallywag.alarm

import android.app.PendingIntent
import android.content.Context
import android.content.Intent

/**
 * Intents that open the app. The module does not know the app's activity class, so it asks the
 * package manager for the launcher intent.
 */
internal object AppLaunch {
  fun intent(context: Context, alarmLaunch: Boolean): Intent? {
    val launch = context.packageManager.getLaunchIntentForPackage(context.packageName) ?: return null
    // NEW_TASK is required when starting from a notification or the system; SINGLE_TOP delivers
    // the intent to the running activity (onNewIntent) instead of stacking a second one.
    launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
    if (alarmLaunch) {
      launch.putExtra(AlarmContract.EXTRA_ALARM_LAUNCH, true)
    }
    return launch
  }

  fun pendingIntent(context: Context, requestCode: Int, alarmLaunch: Boolean): PendingIntent? {
    val launch = intent(context, alarmLaunch) ?: return null
    return PendingIntent.getActivity(
      context,
      requestCode,
      launch,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )
  }

  fun isAlarmLaunch(intent: Intent?): Boolean =
    intent?.getBooleanExtra(AlarmContract.EXTRA_ALARM_LAUNCH, false) == true
}
