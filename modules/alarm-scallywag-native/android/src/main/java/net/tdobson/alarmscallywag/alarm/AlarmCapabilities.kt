package net.tdobson.alarmscallywag.alarm

import android.app.NotificationManager
import android.content.Context
import android.os.Build
import androidx.core.app.NotificationManagerCompat

/** What the platform lets the alarm do right now (PlatformCapabilities in JS). */
internal object AlarmCapabilities {
  fun read(context: Context): Map<String, Boolean> =
    mapOf(
      "backgroundAlarms" to true,
      "exactAlarms" to AlarmScheduler(context).canScheduleExact(),
      "fullScreenIntent" to canUseFullScreenIntent(context),
      "notifications" to notificationsEnabled(context),
    )

  fun notificationsEnabled(context: Context): Boolean =
    NotificationManagerCompat.from(context).areNotificationsEnabled()

  /** Android 14+ lets the user (and Play policy) switch full-screen intents off per app. */
  private fun canUseFullScreenIntent(context: Context): Boolean {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
      return true
    }
    val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    return manager.canUseFullScreenIntent()
  }
}
