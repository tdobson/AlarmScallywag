package net.tdobson.evilalarm.alarm

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Context
import android.os.Build
import androidx.core.app.NotificationCompat

/**
 * The ongoing notification of the ring service. For a real alarm it carries a full-screen intent:
 * with the screen off or locked Android opens the app straight away (over the lock screen), and
 * with the phone in use it shows as a heads-up notification. Test alarms get no full-screen intent.
 */
internal object RingNotification {
  fun build(context: Context, test: Boolean): Notification {
    ensureChannel(context)
    val builder =
      NotificationCompat
        .Builder(context, AlarmContract.CHANNEL_ID)
        .setSmallIcon(R.drawable.evil_alarm_notification)
        .setContentTitle(TITLE)
        .setContentText(if (test) TEXT_TEST else TEXT_ALARM)
        .setCategory(NotificationCompat.CATEGORY_ALARM)
        .setPriority(NotificationCompat.PRIORITY_MAX)
        .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
        .setOngoing(true)
        .setAutoCancel(false)
        // No sound or vibration here (the channel has none either): the service does both. Not
        // setSilent(), which would also stop the heads-up.
        // Android 12+ may hold back a foreground service notification for 10 s; not for an alarm.
        .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE)
    AppLaunch.pendingIntent(context, AlarmContract.REQUEST_CONTENT, alarmLaunch = !test)?.let {
      builder.setContentIntent(it)
    }
    if (!test) {
      AppLaunch.pendingIntent(context, AlarmContract.REQUEST_FULL_SCREEN, alarmLaunch = true)?.let {
        builder.setFullScreenIntent(it, true)
      }
    }
    return builder.build()
  }

  private fun ensureChannel(context: Context) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
      return
    }
    val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    if (manager.getNotificationChannel(AlarmContract.CHANNEL_ID) != null) {
      return
    }
    val channel =
      NotificationChannel(AlarmContract.CHANNEL_ID, CHANNEL_NAME, NotificationManager.IMPORTANCE_HIGH).apply {
        description = CHANNEL_DESCRIPTION
        setSound(null, null)
        enableVibration(false)
        lockscreenVisibility = Notification.VISIBILITY_PUBLIC
      }
    manager.createNotificationChannel(channel)
  }

  private const val TITLE = "EvilAlarm"
  private const val TEXT_ALARM = "Wake up! Open EvilAlarm to turn the alarm off."
  private const val TEXT_TEST = "Test alarm ringing. Open EvilAlarm to stop it."
  private const val CHANNEL_NAME = "Ringing alarm"
  private const val CHANNEL_DESCRIPTION = "Shown while the alarm rings. Opens the alarm screen."
}
