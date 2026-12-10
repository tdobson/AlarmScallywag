package net.tdobson.evilalarm.alarm

import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import android.util.Log
import androidx.core.app.ServiceCompat
import androidx.core.content.ContextCompat

/**
 * The foreground service that rings. It owns the sound, the vibrator, the volume boost, a partial
 * wake lock and the ongoing alarm notification.
 *
 * It does not stop when the app is swiped away (stopWithTask is false and onTaskRemoved does
 * nothing), and it is sticky: if Android kills it, it comes back and resumes the stored ring. Only
 * [stop] (stopRinging() from JS) ends a ring.
 */
class RingService : Service() {
  private var output: RingOutput? = null
  private var wakeLock: PowerManager.WakeLock? = null

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    val fresh = intent?.let { RingRequest.fromIntent(it) }
    val current = RingState.current
    // A new ring, or (a resume, or a restart by Android) the ring we already have or stored.
    val ring = fresh?.let { ActiveRing(it, System.currentTimeMillis()) } ?: current ?: resumableRing()
    // A service started with startForegroundService() must call startForeground() within a few
    // seconds, even if it is about to stop, or Android crashes the app.
    if (!goForeground(ring?.request?.test ?: true) || ring == null) {
      stopSelf()
      return START_NOT_STICKY
    }
    val begun = ring !== current
    if (begun) {
      beginRing(ring)
    }
    if (shouldNotifyJs(intent, fresh != null, begun)) {
      RingState.notifyRing(ring)
    }
    return START_STICKY
  }

  /**
   * Scheduled alarms tell JS (test rings from JS do not). A resumed ring tells JS too, as the app
   * may not know about it; it keeps its original startedAt, so JS can recognise one it already has.
   */
  private fun shouldNotifyJs(intent: Intent?, fresh: Boolean, begun: Boolean): Boolean =
    if (fresh) intent?.getBooleanExtra(AlarmContract.EXTRA_NOTIFY_JS, false) == true else begun

  override fun onDestroy() {
    output?.release()
    output = null
    RingState.output = null
    RingState.end()
    wakeLock?.takeIf { it.isHeld }?.release()
    wakeLock = null
    super.onDestroy()
  }

  private fun beginRing(ring: ActiveRing) {
    RingState.begin(ring)
    if (!ring.request.test) {
      AlarmStore(this).saveActiveRing(ring)
    }
    acquireWakeLock()
    val ringOutput = output ?: RingOutput(this).also { output = it }
    RingState.output = ringOutput
    ringOutput.start(ring.request)
  }

  private fun resumableRing(): ActiveRing? {
    val store = AlarmStore(this)
    val ring = store.activeRing() ?: return null
    if (System.currentTimeMillis() - ring.startedAt > AlarmContract.MAX_RESUME_AGE_MS) {
      store.clearActiveRing()
      return null
    }
    return ring
  }

  private fun goForeground(test: Boolean): Boolean =
    try {
      ServiceCompat.startForeground(
        this,
        AlarmContract.NOTIFICATION_ID,
        RingNotification.build(this, test),
        ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK,
      )
      true
    } catch (e: IllegalStateException) {
      // ForegroundServiceStartNotAllowedException: started from the background without an exemption.
      Log.e(AlarmContract.TAG, "Could not start ringing in the foreground", e)
      false
    }

  private fun acquireWakeLock() {
    if (wakeLock?.isHeld == true) {
      return
    }
    val power = getSystemService(Context.POWER_SERVICE) as PowerManager
    wakeLock =
      power.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, WAKE_LOCK_TAG).apply {
        setReferenceCounted(false)
        acquire(AlarmContract.WAKE_LOCK_TIMEOUT_MS)
      }
  }

  companion object {
    private const val WAKE_LOCK_TAG = "EvilAlarm:ring"
    private const val ACTION_RESUME = "net.tdobson.evilalarm.alarm.RESUME"
    private val mainHandler = Handler(Looper.getMainLooper())

    /** Starts (or restarts) ringing. [notifyJs]: tell JS with onRing (scheduled alarms only). */
    internal fun start(context: Context, request: RingRequest, notifyJs: Boolean) {
      val intent =
        request
          .writeTo(Intent(context, RingService::class.java).setAction(AlarmContract.ACTION_RING))
          .putExtra(AlarmContract.EXTRA_NOTIFY_JS, notifyJs)
      try {
        ContextCompat.startForegroundService(context, intent)
      } catch (e: IllegalStateException) {
        Log.e(AlarmContract.TAG, "Could not start the ring service", e)
        if (!request.test) {
          RingFallback.post(context, ActiveRing(request, System.currentTimeMillis()))
        }
      }
    }

    /** Starts a real ring again that never got stopped, if there is one. Call from the foreground. */
    internal fun resumeIfInterrupted(context: Context) {
      if (RingState.current != null || AlarmStore(context).activeRing() == null) {
        return
      }
      val intent = Intent(context, RingService::class.java).setAction(ACTION_RESUME)
      try {
        ContextCompat.startForegroundService(context, intent)
      } catch (e: IllegalStateException) {
        Log.e(AlarmContract.TAG, "Could not resume the ring", e)
      }
    }

    internal fun update(playing: Boolean, volume: Double, vibrate: Boolean) {
      mainHandler.post { RingState.output?.update(playing, volume, vibrate) }
    }

    /** Ends the ring for good. */
    internal fun stop(context: Context) {
      AlarmStore(context).clearActiveRing()
      RingState.end()
      RingFallback.cancel(context)
      context.stopService(Intent(context, RingService::class.java))
    }
  }
}
