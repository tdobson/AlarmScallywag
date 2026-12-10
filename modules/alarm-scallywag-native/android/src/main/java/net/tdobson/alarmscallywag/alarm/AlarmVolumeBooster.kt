package net.tdobson.alarmscallywag.alarm

import android.content.Context
import android.media.AudioManager
import android.os.Handler
import android.os.Looper
import android.util.Log

/**
 * The keepvolume.sh idea: while the alarm rings, the alarm stream is turned all the way up, and put
 * back up every few seconds in case someone presses volume down. The ring's own volume setting is
 * applied on top by the player. Afterwards the original stream volume is restored.
 *
 * The original volume is kept in [AlarmStore] too, so it is still restored if the app was killed
 * mid-ring. Main thread only.
 *
 * Ported from EvilAlarm's keepvolume.sh by Christian Pulvermacher, GPL-2.0-or-later.
 * SPDX-License-Identifier: GPL-2.0-or-later
 */
internal class AlarmVolumeBooster(context: Context) {
  private val audioManager = context.getSystemService(Context.AUDIO_SERVICE) as AudioManager
  private val store = AlarmStore(context)
  private val handler = Handler(Looper.getMainLooper())
  private val keepUp =
    object : Runnable {
      override fun run() {
        setStreamVolume(audioManager.getStreamMaxVolume(AudioManager.STREAM_ALARM))
        handler.postDelayed(this, AlarmContract.KEEP_VOLUME_INTERVAL_MS)
      }
    }

  fun start() {
    if (store.savedStreamVolume() == null) {
      store.saveStreamVolume(audioManager.getStreamVolume(AudioManager.STREAM_ALARM))
    }
    handler.removeCallbacks(keepUp)
    keepUp.run()
  }

  fun stop() {
    handler.removeCallbacks(keepUp)
    val original = store.savedStreamVolume() ?: return
    setStreamVolume(original)
    store.clearStreamVolume()
  }

  private fun setStreamVolume(volume: Int) {
    try {
      audioManager.setStreamVolume(AudioManager.STREAM_ALARM, volume, 0)
    } catch (e: SecurityException) {
      // Some devices refuse volume changes in Do Not Disturb. The alarm still plays at the
      // user's volume.
      Log.w(AlarmContract.TAG, "Could not change the alarm volume", e)
    }
  }
}
