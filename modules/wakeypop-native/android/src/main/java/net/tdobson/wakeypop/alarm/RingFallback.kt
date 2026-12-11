package net.tdobson.wakeypop.alarm

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import android.util.Log
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat

/**
 * Plan B when Android will not let the alarm start its foreground service from the background
 * (for example an inexact alarm on Android 12+). The ring is stored and the alarm notification is
 * posted on its own, with the alarm sound playing over and over; its full-screen intent opens the
 * app over the lock screen (see [LockScreenWindow.wanted]), and as soon as the app is in front the
 * stored ring starts for real (see [RingService.resumeIfInterrupted]).
 */
internal object RingFallback {
  fun post(context: Context, ring: ActiveRing) {
    AlarmStore(context).saveActiveRing(ring)
    if (!canNotify(context)) {
      Log.w(AlarmContract.TAG, "No notification permission: the alarm cannot show itself")
      return
    }
    try {
      val notification = RingNotification.build(context, test = false, label = ring.request.label, fallback = true)
      NotificationManagerCompat.from(context).notify(AlarmContract.NOTIFICATION_ID, notification)
    } catch (e: SecurityException) {
      Log.w(AlarmContract.TAG, "Could not post the alarm notification", e)
    }
  }

  fun cancel(context: Context) {
    NotificationManagerCompat.from(context).cancel(AlarmContract.NOTIFICATION_ID)
  }

  private fun canNotify(context: Context): Boolean {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      val granted =
        ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) ==
          PackageManager.PERMISSION_GRANTED
      if (!granted) {
        return false
      }
    }
    return NotificationManagerCompat.from(context).areNotificationsEnabled()
  }
}
