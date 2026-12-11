package net.tdobson.wakeypop.alarm

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Context
import android.media.AudioAttributes
import android.media.AudioManager
import android.net.Uri
import android.os.Build
import android.util.Log
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat

/**
 * The ongoing notification of the ring service. For a real alarm it carries a full-screen intent:
 * with the screen off or locked Android opens the app straight away (over the lock screen), and
 * with the phone in use it shows as a heads-up notification. Test alarms get no full-screen intent.
 *
 * [fallback]: the notification is all there is (see [RingFallback]), so it makes the noise itself
 * on its own channel: the alarm sound on the alarm stream, over and over, and vibration.
 *
 * [gaveUp]: the ring is past its timeout and silent (see [RingService]). It says so, does not pop
 * up again and has no full-screen intent; tapping it still opens the alarm screen with Stop.
 *
 * [label]: the label of the alarm that rings, its title; without one the title is the app's name.
 */
internal object RingNotification {
  fun build(
    context: Context,
    test: Boolean,
    label: String = "",
    fallback: Boolean = false,
    gaveUp: Boolean = false,
  ): Notification {
    ensureChannels(context)
    val app = appName(context)
    val channel = if (fallback) AlarmContract.FALLBACK_CHANNEL_ID else AlarmContract.CHANNEL_ID
    val builder =
      NotificationCompat
        .Builder(context, channel)
        .setSmallIcon(R.drawable.alarm_notification)
        .setContentTitle(label.ifBlank { app })
        .setContentText(contentText(app, test, gaveUp))
        .setOnlyAlertOnce(gaveUp)
        .setCategory(NotificationCompat.CATEGORY_ALARM)
        .setPriority(NotificationCompat.PRIORITY_MAX)
        .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
        .setOngoing(true)
        .setAutoCancel(false)
        // No sound or vibration here (the channel has none either): the service does both. Not
        // setSilent(), which would also stop the heads-up. The fallback is the exception, below.
        // Android 12+ may hold back a foreground service notification for 10 s; not for an alarm.
        .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE)
    AppLaunch.pendingIntent(context, AlarmContract.REQUEST_CONTENT, alarmLaunch = !test)?.let {
      builder.setContentIntent(it)
    }
    if (!test && !gaveUp) {
      AppLaunch.pendingIntent(context, AlarmContract.REQUEST_FULL_SCREEN, alarmLaunch = true)?.let {
        builder.setFullScreenIntent(it, true)
      }
    }
    if (!fallback) {
      return builder.build()
    }
    // Before Android 8 there are no channels: the sound and vibration go on the notification.
    builder.setSound(alarmSound(context), AudioManager.STREAM_ALARM).setVibrate(FALLBACK_VIBRATION)
    return builder.build().apply { flags = flags or Notification.FLAG_INSISTENT }
  }

  /**
   * Replaces the ring service's notification with the given-up one. Without the notification
   * permission Android drops it (the ring service keeps running either way).
   */
  fun showGaveUp(context: Context, test: Boolean, label: String) {
    try {
      NotificationManagerCompat
        .from(context)
        .notify(AlarmContract.NOTIFICATION_ID, build(context, test, label, gaveUp = true))
    } catch (e: SecurityException) {
      Log.w(AlarmContract.TAG, "Could not update the alarm notification", e)
    }
  }

  /** The launcher's name for the app (name in app.json), so a rename needs no change here. */
  private fun appName(context: Context): String =
    context.applicationInfo.loadLabel(context.packageManager).toString()

  private fun contentText(app: String, test: Boolean, gaveUp: Boolean): String =
    when {
      gaveUp -> "The alarm gave up. Open $app to turn it off."
      test -> "Test alarm ringing. Open $app to stop it."
      else -> "Wake up! Open $app to turn the alarm off."
    }

  /** Creates the notification channels if they are not there yet. */
  fun ensureChannels(context: Context) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
      return
    }
    val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    if (manager.getNotificationChannel(AlarmContract.CHANNEL_ID) == null) {
      manager.createNotificationChannel(ringingChannel())
    }
    if (manager.getNotificationChannel(AlarmContract.FALLBACK_CHANNEL_ID) == null) {
      manager.createNotificationChannel(fallbackChannel(context))
    }
  }

  private fun ringingChannel(): NotificationChannel =
    NotificationChannel(AlarmContract.CHANNEL_ID, CHANNEL_NAME, NotificationManager.IMPORTANCE_HIGH).apply {
      description = CHANNEL_DESCRIPTION
      setSound(null, null)
      enableVibration(false)
      lockscreenVisibility = Notification.VISIBILITY_PUBLIC
    }

  private fun fallbackChannel(context: Context): NotificationChannel =
    NotificationChannel(
      AlarmContract.FALLBACK_CHANNEL_ID,
      FALLBACK_CHANNEL_NAME,
      NotificationManager.IMPORTANCE_HIGH,
    ).apply {
      description = FALLBACK_CHANNEL_DESCRIPTION
      setSound(alarmSound(context), ALARM_AUDIO)
      enableVibration(true)
      vibrationPattern = FALLBACK_VIBRATION
      lockscreenVisibility = Notification.VISIBILITY_PUBLIC
    }

  /** The bundled sound (a raw resource, readable before the first unlock too). */
  private fun alarmSound(context: Context): Uri =
    Uri.parse("android.resource://${context.packageName}/${R.raw.classic_alarm}")

  private val ALARM_AUDIO: AudioAttributes =
    AudioAttributes
      .Builder()
      .setUsage(AudioAttributes.USAGE_ALARM)
      .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
      .build()

  /** backend.cpp's pattern: 900 ms on, 1000 ms off (a notification repeats it with its sound). */
  private val FALLBACK_VIBRATION =
    longArrayOf(
      0L,
      AlarmContract.VIBRATOR_ON_MS,
      AlarmContract.VIBRATOR_OFF_MS,
      AlarmContract.VIBRATOR_ON_MS,
    )

  private const val CHANNEL_NAME = "Ringing alarm"
  private const val CHANNEL_DESCRIPTION = "Shown while the alarm rings. Opens the alarm screen."
  private const val FALLBACK_CHANNEL_NAME = "Alarm (backup)"
  private const val FALLBACK_CHANNEL_DESCRIPTION =
    "Rings when Android did not let the alarm start normally. Opens the alarm screen."
}
