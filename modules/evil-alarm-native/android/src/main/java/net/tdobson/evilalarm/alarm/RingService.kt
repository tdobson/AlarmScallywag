package net.tdobson.evilalarm.alarm

import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import android.os.SystemClock
import android.util.Log
import androidx.core.app.ServiceCompat
import androidx.core.content.ContextCompat

/**
 * The foreground service that rings. It owns the sound, the vibrator, the volume boost, a partial
 * wake lock and the ongoing alarm notification.
 *
 * It does not stop when the app is swiped away (stopWithTask is false and onTaskRemoved does
 * nothing), and it is sticky: if Android kills it, it comes back and resumes the stored ring (or,
 * when Android will not let the restart into the foreground, arms it to ring a second later). Only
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
    if (!goForeground(ring?.request?.test ?: true)) {
      ring?.let { couldNotRing(it, fresh != null) }
      stopSelf()
      return START_NOT_STICKY
    }
    if (ring == null) {
      stopSelf()
      return START_NOT_STICKY
    }
    val scheduled =
      fresh != null && intent?.getBooleanExtra(AlarmContract.EXTRA_NOTIFY_JS, false) == true
    val begun = ring !== current
    if (begun) {
      // A scheduled alarm is news to JS, so an update JS sent earlier is not meant for it.
      beginRing(ring, applyPendingUpdate = !scheduled)
    }
    if (shouldNotifyJs(scheduled, fresh != null, begun)) {
      RingState.notifyRing(ring)
    }
    return START_STICKY
  }

  /**
   * Scheduled alarms tell JS (test rings from JS do not). A resumed ring tells JS too, as the app
   * may not know about it; it keeps its original startedAt, so JS can recognise one it already has.
   */
  private fun shouldNotifyJs(scheduled: Boolean, fresh: Boolean, begun: Boolean): Boolean =
    if (fresh) scheduled else begun

  /**
   * Android would not let the ring into the foreground (from the background there must be an
   * exemption, and a restart by Android after the process died has none). A real ring must not
   * just go quiet: a new one is armed through setAlarmClock, whose firing may start the service,
   * and the stored ring stays in case even that fails. A new ring falls back to the alarm
   * notification instead, so a refused alarm cannot re-arm itself every second.
   */
  private fun couldNotRing(ring: ActiveRing, fresh: Boolean) {
    if (ring.request.test) {
      return
    }
    if (fresh) {
      RingFallback.post(this, ring)
      return
    }
    AlarmScheduler(this).ringSoon(AlarmStore(this), ring.request.kind)
  }

  override fun onDestroy() {
    output?.release()
    output = null
    RingState.output = null
    RingState.end()
    wakeLock?.takeIf { it.isHeld }?.release()
    wakeLock = null
    super.onDestroy()
  }

  private fun beginRing(ring: ActiveRing, applyPendingUpdate: Boolean) {
    RingState.begin(ring)
    if (!ring.request.test) {
      AlarmStore(this).saveActiveRing(ring)
    }
    acquireWakeLock()
    val ringOutput = output ?: RingOutput(this).also { output = it }
    RingState.output = ringOutput
    ringOutput.start(ring.request)
    val pending = RingState.takePendingUpdate()
    if (applyPendingUpdate && pending != null) {
      ringOutput.update(pending.playing, pending.volume, pending.vibrate)
    }
  }

  /** The stored ring to start again, unless it is too old or snoozed (the snooze alarm rings it). */
  private fun resumableRing(): ActiveRing? {
    val store = AlarmStore(this)
    val ring = store.activeRing() ?: return null
    val now = System.currentTimeMillis()
    if (now - ring.startedAt > AlarmContract.MAX_RESUME_AGE_MS) {
      store.clearActiveRing()
      return null
    }
    return if (store.snoozePending(now)) null else ring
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
      val store = AlarmStore(context)
      val snoozed = store.snoozePending(System.currentTimeMillis())
      if (RingState.current != null || store.activeRing() == null || snoozed) {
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
      val update = OutputUpdate(playing, volume, vibrate, SystemClock.elapsedRealtime())
      mainHandler.post { RingState.update(update) }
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
