package net.tdobson.alarmscallywag.alarm

import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.util.Log

/**
 * Opens the system settings page where the user can grant what the alarm needs. Pages that do not
 * exist on this Android version fall back to the app's own settings page.
 */
internal object SettingsPages {
  const val EXACT_ALARM = "exactAlarm"
  const val FULL_SCREEN_INTENT = "fullScreenIntent"
  const val NOTIFICATIONS = "notifications"
  const val APP = "app"

  fun open(context: Context, page: String) {
    val intent = intentFor(context, page) ?: appDetails(context)
    if (!start(context, intent)) {
      start(context, appDetails(context))
    }
  }

  private fun intentFor(context: Context, page: String): Intent? =
    when (page) {
      EXACT_ALARM -> exactAlarm(context)
      FULL_SCREEN_INTENT -> fullScreenIntent(context)
      NOTIFICATIONS -> notifications(context)
      else -> null
    }

  private fun exactAlarm(context: Context): Intent? {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) {
      return null
    }
    return Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, packageUri(context))
  }

  private fun fullScreenIntent(context: Context): Intent? {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
      return notifications(context)
    }
    return Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, packageUri(context))
  }

  private fun notifications(context: Context): Intent? {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
      return null
    }
    return Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
      .putExtra(Settings.EXTRA_APP_PACKAGE, context.packageName)
  }

  private fun appDetails(context: Context): Intent =
    Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, packageUri(context))

  private fun packageUri(context: Context): Uri = Uri.parse("package:${context.packageName}")

  private fun start(context: Context, intent: Intent): Boolean =
    try {
      context.startActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
      true
    } catch (e: ActivityNotFoundException) {
      Log.w(AlarmContract.TAG, "No settings page for ${intent.action}", e)
      false
    }
}
