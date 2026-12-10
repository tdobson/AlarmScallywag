package net.tdobson.evilalarm.alarm

/**
 * Process-wide view of the ring in progress. The ring service writes it; the JS module and the
 * activity listener read it. Lives as long as the process, which the foreground service keeps
 * alive while ringing.
 */
internal object RingState {
  @Volatile
  var current: ActiveRing? = null
    private set

  /** Sound and vibration of the current ring. Only touched on the main thread. */
  @Volatile
  var output: RingOutput? = null

  @Volatile
  private var ringListener: ((ActiveRing) -> Unit)? = null

  fun begin(ring: ActiveRing) {
    current = ring
  }

  fun end() {
    current = null
  }

  /** A ring that should take over the lock screen (anything but a test alarm). */
  fun isRealRing(): Boolean = current?.request?.test == false

  fun setRingListener(listener: ((ActiveRing) -> Unit)?) {
    ringListener = listener
  }

  fun notifyRing(ring: ActiveRing) {
    ringListener?.invoke(ring)
  }
}
