package net.tdobson.alarmscallywag.alarm

import android.os.SystemClock

/** An updateRinging() call from JS. [at]: SystemClock.elapsedRealtime() when it came. */
internal data class OutputUpdate(
  val playing: Boolean,
  val volume: Double,
  val vibrate: Boolean,
  val at: Long,
)

/**
 * Process-wide view of the ring in progress. The ring service writes it; the JS module and the
 * activity listener read it. Lives as long as the process, which the foreground service keeps
 * alive while ringing.
 */
internal object RingState {
  @Volatile
  var current: ActiveRing? = null
    private set

  /**
   * The current ring has given up (the ring service's watchdog, after its timeout): it stays
   * quiet until it ends, whatever JS sends. A new ring starts out not given up. Set on the main
   * thread.
   */
  @Volatile
  var gaveUp: Boolean = false
    private set

  /** Sound and vibration of the current ring. Only touched on the main thread. */
  @Volatile
  var output: RingOutput? = null

  /**
   * The latest update that came while no output was there yet: JS calls updateRinging() straight
   * after startRinging(), before the service has started. Main thread only.
   */
  private var pendingUpdate: OutputUpdate? = null

  @Volatile
  private var ringListener: ((ActiveRing) -> Unit)? = null

  fun begin(ring: ActiveRing) {
    current = ring
    gaveUp = false
  }

  fun end() {
    current = null
    gaveUp = false
  }

  /** The current ring gave up. Main thread. */
  fun giveUp() {
    gaveUp = true
  }

  /**
   * Applies [update] to the output, or keeps it for the ring that is about to start. A ring that
   * has given up takes the volume and vibration setting but does not play again. Main thread.
   */
  fun update(update: OutputUpdate) {
    val ringOutput = output
    if (ringOutput == null) {
      pendingUpdate = update
      return
    }
    pendingUpdate = null
    ringOutput.update(update.playing && !gaveUp, update.volume, update.vibrate)
  }

  /** The update kept by [update], if it is recent enough to belong to the ring now starting. */
  fun takePendingUpdate(): OutputUpdate? {
    val update = pendingUpdate
    pendingUpdate = null
    return update?.takeIf { SystemClock.elapsedRealtime() - it.at <= PENDING_UPDATE_MAX_AGE_MS }
  }

  /** A ring that should take over the lock screen (anything but a test alarm). */
  fun isRealRing(): Boolean = current?.request?.test == false

  fun setRingListener(listener: ((ActiveRing) -> Unit)?) {
    ringListener = listener
  }

  fun notifyRing(ring: ActiveRing) {
    ringListener?.invoke(ring)
  }

  private const val PENDING_UPDATE_MAX_AGE_MS = 5_000L
}
