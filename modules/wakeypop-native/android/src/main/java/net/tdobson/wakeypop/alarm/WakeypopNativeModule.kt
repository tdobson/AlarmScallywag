package net.tdobson.wakeypop.alarm

import android.Manifest
import android.content.Context
import android.os.Build
import android.util.Log
import expo.modules.interfaces.permissions.Permissions
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.lang.ref.WeakReference

/**
 * The JS face of the native alarm, named 'WakeypopNative' and used by
 * src/services/alarm-platform.android.ts. Times are epoch milliseconds as JS numbers (doubles).
 * The real work happens in [AlarmScheduler], [RingService] and friends, which also run while the
 * JS app is not.
 */
class WakeypopNativeModule : Module() {
  private val context: Context
    get() = appContext.reactContext?.applicationContext ?: throw Exceptions.ReactContextLost()

  override fun definition() =
    ModuleDefinition {
      Name("WakeypopNative")

      Events(AlarmContract.EVENT_RING)

      OnCreate { listenForRings() }

      OnDestroy { RingState.setRingListener(null) }

      OnActivityEntersForeground { appContext.currentActivity?.let { LockScreenWindow.update(it) } }

      OnNewIntent { intent -> appContext.currentActivity?.let { LockScreenWindow.update(it, intent) } }

      Function("configure") { volume: Double, vibrate: Boolean, sound: String, timeoutMs: Double ->
        AlarmStore(context).saveDefaults(RingDefaults(volume, vibrate, sound, timeoutMs.toLong()))
        // So the user can see (and change) the alarm channels before the first ring.
        RingNotification.ensureChannels(context)
      }

      Function("scheduleAlarms") { rings: List<ScheduledRingRecord> ->
        AlarmScheduler(context).replaceSchedule(AlarmStore(context), rings.map { it.toEntry() })
      }

      Function("scheduleSnooze") { triggerAtMs: Double, alarmId: String, module: String ->
        // The snooze of the ring in progress keeps its label for the notification.
        val label = RingState.current?.request?.takeIf { it.alarmId == alarmId }?.label ?: ""
        val ring = SingleRing(triggerAtMs.toLong(), AlarmContract.KIND_SNOOZE, alarmId, module, label)
        AlarmScheduler(context).scheduleSingle(AlarmStore(context), ring)
      }

      Function("cancelSnooze") { AlarmScheduler(context).cancelSingle(AlarmStore(context)) }

      Function("startRinging") {
          volume: Double,
          vibrate: Boolean,
          sound: String,
          test: Boolean,
          timeoutMs: Double,
          alarmId: String,
          module: String,
        ->
        val request =
          RingRequest(AlarmContract.KIND_ALARM, volume, vibrate, sound, test, timeoutMs.toLong(), alarmId, module)
        RingService.start(context, request, notifyJs = false)
      }

      Function("updateRinging") { playing: Boolean, volume: Double, vibrate: Boolean ->
        RingService.update(playing, volume, vibrate)
      }

      Function("stopRinging") {
        RingService.stop(context)
        appContext.currentActivity?.let { LockScreenWindow.set(it, false) }
      }

      Function("getRingingState") { RingState.current?.toStateJs() ?: ActiveRing.NOT_RINGING_JS }

      Function("getCapabilities") { AlarmCapabilities.read(context) }

      AsyncFunction("requestNotificationPermission") { promise: Promise ->
        requestNotificationPermission(promise)
      }

      Function("openSettings") { page: String -> SettingsPages.open(context, page) }
    }

  /** The ring service calls back here when a scheduled alarm starts ringing. */
  private fun listenForRings() {
    val module = WeakReference(this)
    RingState.setRingListener { ring -> module.get()?.emitRing(ring) }
  }

  private fun emitRing(ring: ActiveRing) {
    // The app may be in front already, so no onResume or onNewIntent will come to take over the
    // lock screen when the user switches the screen off: do it now.
    appContext.currentActivity?.let { LockScreenWindow.update(it) }
    try {
      sendEvent(AlarmContract.EVENT_RING, ring.toEventJs())
    } catch (e: IllegalArgumentException) {
      // The JS runtime is gone; it reads getRingingState() when it starts again.
      Log.w(AlarmContract.TAG, "Could not send onRing", e)
    }
  }

  /**
   * Android 13+ asks with the Expo permissions helper and resolves its usual response
   * ({ status, granted, canAskAgain, expires }). Older versions have no runtime permission, so
   * the same shape is made from whether notifications are switched on.
   */
  private fun requestNotificationPermission(promise: Promise) {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      Permissions.askForPermissionsWithPermissionsManager(
        appContext.permissions,
        promise,
        Manifest.permission.POST_NOTIFICATIONS,
      )
      return
    }
    val enabled = AlarmCapabilities.notificationsEnabled(context)
    promise.resolve(
      mapOf(
        "status" to if (enabled) "granted" else "denied",
        "granted" to enabled,
        "canAskAgain" to false,
        "expires" to "never",
      ),
    )
  }
}
