package net.tdobson.wakeypop.alarm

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
 *
 * It also gives up, as alarm_blubbels.cpp, alarm_normal.cpp and alarm_movement.cpp do once
 * alarm_timeout minutes have passed: the JS session does the same on its tick, but JS timers do
 * not run while the app is in the background. A watchdog counted from the ring's startedAt then
 * pauses the sound and vibration and changes the notification. The ring and the service stay, so
 * the app can still show "gave up" and Stop (or close a Movement alarm) when it is opened, and
 * nothing from JS can make that ring play again. Test rings do not give up here (see
 * [ActiveRing.giveUpAt]).
 */
class RingService : Service() {
  private var output: RingOutput? = null
  private var wakeLock: PowerManager.WakeLock? = null
  private val watchdogHandler = Handler(Looper.getMainLooper())
  private val watchdog = Runnable { onWatchdog() }

  /** The ring the watchdog is armed for. */
  private var watchedRing: ActiveRing? = null

  /** When the watchdog is due, in SystemClock.elapsedRealtime() (not changed by clock changes). */
  private var watchdogDueAt = 0L

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    val fresh = intent?.let { RingRequest.fromIntent(it) }
    val current = RingState.current
    // A new ring, or (a resume, or a restart by Android) the ring we already have or stored.
    val ring = fresh?.let { ActiveRing(it, System.currentTimeMillis()) } ?: current ?: resumableRing()
    // A ring restarted after its timeout stays quiet, so its notification says so from the start.
    val now = System.currentTimeMillis()
    val gaveUp = if (ring === current) RingState.gaveUp else ring?.isPastTimeout(now) == true
    // A service started with startForegroundService() must call startForeground() within a few
    // seconds, even if it is about to stop, or Android crashes the app.
    if (!goForeground(ring?.request?.test ?: true, ring?.request?.label ?: "", gaveUp)) {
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
    // A ring past its timeout stays stored but is not armed again: it would ring afresh.
    if (ring.request.test || ring.isPastTimeout(System.currentTimeMillis())) {
      return
    }
    if (fresh) {
      RingFallback.post(this, ring)
      return
    }
    AlarmScheduler(this).ringSoon(AlarmStore(this), ring.request)
  }

  override fun onDestroy() {
    cancelWatchdog()
    output?.release()
    output = null
    RingState.output = null
    RingState.end()
    releaseWakeLock()
    super.onDestroy()
  }

  private fun beginRing(ring: ActiveRing, applyPendingUpdate: Boolean) {
    cancelWatchdog()
    RingState.begin(ring)
    if (!ring.request.test) {
      AlarmStore(this).saveActiveRing(ring)
    }
    acquireWakeLock()
    val ringOutput = output ?: RingOutput(this).also { output = it }
    RingState.output = ringOutput
    if (ring.isPastTimeout(System.currentTimeMillis())) {
      // Restarted (by Android, or from the app) after it had already given up: no sound at all.
      RingState.takePendingUpdate()
      giveUp(ring)
      return
    }
    ringOutput.start(ring.request)
    val pending = RingState.takePendingUpdate()
    if (applyPendingUpdate && pending != null) {
      ringOutput.update(pending.playing, pending.volume, pending.vibrate)
    }
    ring.giveUpAt?.let { armWatchdog(ring, it) }
  }

  /** Arms the give-up watchdog of [ring] for [at] (epoch ms), replacing any armed before. */
  private fun armWatchdog(ring: ActiveRing, at: Long) {
    cancelWatchdog()
    val delay = (at - System.currentTimeMillis()).coerceAtLeast(0L)
    watchedRing = ring
    watchdogDueAt = SystemClock.elapsedRealtime() + delay
    // The partial wake lock keeps the CPU (and so the Handler's uptime clock) running meanwhile.
    watchdogHandler.postDelayed(watchdog, delay)
  }

  private fun cancelWatchdog() {
    watchdogHandler.removeCallbacks(watchdog)
    watchedRing = null
  }

  /**
   * The timeout of the watched ring is up: it gives up, unless it is no longer the ring in
   * progress, or it is snoozed (the snooze rings a new ring, with a watchdog of its own; should
   * the snooze never come, this one looks again a timeout after the snooze was due). A snooze
   * that is due but has not fired yet (an inexact alarm can be late) still counts: JS restarts
   * the session at the due time and plays this ring meanwhile, timing out from then.
   */
  private fun onWatchdog() {
    val ring = watchedRing ?: return
    watchedRing = null
    if (RingState.current !== ring || RingState.gaveUp) {
      return
    }
    val early = watchdogDueAt - SystemClock.elapsedRealtime()
    if (early > 0L) {
      watchedRing = ring
      watchdogHandler.postDelayed(watchdog, early)
      return
    }
    val now = System.currentTimeMillis()
    val snoozeTimeoutAt =
      AlarmStore(this)
        .single()
        ?.takeIf { it.kind == AlarmContract.KIND_SNOOZE }
        ?.let { it.triggerAt + ring.request.timeoutMs }
    if (snoozeTimeoutAt != null && snoozeTimeoutAt > now) {
      armWatchdog(ring, snoozeTimeoutAt)
      return
    }
    giveUp(ring)
  }

  /**
   * Pauses sound and vibration for good (for this ring) and says so in the notification. Nothing
   * is left to time, so the CPU may sleep again.
   */
  private fun giveUp(ring: ActiveRing) {
    Log.i(AlarmContract.TAG, "The alarm gave up after its timeout")
    cancelWatchdog()
    RingState.giveUp()
    output?.giveUp()
    RingNotification.showGaveUp(this, ring.request.test, ring.request.label)
    releaseWakeLock()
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

  private fun goForeground(test: Boolean, label: String, gaveUp: Boolean): Boolean =
    try {
      ServiceCompat.startForeground(
        this,
        AlarmContract.NOTIFICATION_ID,
        RingNotification.build(this, test, label, gaveUp = gaveUp),
        ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK,
      )
      true
    } catch (e: IllegalStateException) {
      // ForegroundServiceStartNotAllowedException: started from the background without an exemption.
      Log.e(AlarmContract.TAG, "Could not start ringing in the foreground", e)
      false
    }

  private fun releaseWakeLock() {
    wakeLock?.takeIf { it.isHeld }?.release()
    wakeLock = null
  }

  private fun acquireWakeLock() {
    val held = wakeLock?.takeIf { it.isHeld }
    if (held != null) {
      // A new ring (a snooze) in the same service: its watchdog needs the CPU for a full
      // timeout from now, so the cap starts again (a non-counted lock just resets its timer).
      held.acquire(AlarmContract.WAKE_LOCK_TIMEOUT_MS)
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
    private const val WAKE_LOCK_TAG = "${AlarmContract.TAG}:ring"
    private const val ACTION_RESUME = "${AlarmContract.NAME_PREFIX}.RESUME"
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
