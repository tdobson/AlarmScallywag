package net.tdobson.alarmscallywag.alarm

import android.content.Context
import android.media.AudioAttributes
import android.media.MediaPlayer
import android.media.RingtoneManager
import android.util.Log

/**
 * Loops the alarm sound through MediaPlayer on the alarm stream (USAGE_ALARM), so it plays even
 * when media is muted and follows the alarm volume. Main thread only.
 *
 * [onError] runs (on the main thread) when the playing sound fails later on, for example when the
 * media server restarts: MediaPlayer then stops for good, looping or not.
 */
internal class AlarmPlayer(
  private val context: Context,
  private val onError: () -> Unit,
) {
  private var player: MediaPlayer? = null

  /** Starts the sound from the top. Returns false if no sound could be played at all. */
  fun start(sound: String, volume: Double): Boolean {
    release()
    val created = create(sound) ?: return false
    player = created
    setVolume(volume)
    return try {
      created.start()
      true
    } catch (e: IllegalStateException) {
      Log.w(AlarmContract.TAG, "Alarm sound would not start", e)
      release()
      false
    }
  }

  fun pause() = whenPrepared { if (it.isPlaying) it.pause() }

  fun resume() = whenPrepared { if (!it.isPlaying) it.start() }

  fun setVolume(volume: Double) =
    whenPrepared {
      val level = volume.coerceIn(0.0, 1.0).toFloat()
      it.setVolume(level, level)
    }

  fun release() {
    player?.release()
    player = null
  }

  private fun whenPrepared(action: (MediaPlayer) -> Unit) {
    val current = player ?: return
    try {
      action(current)
    } catch (e: IllegalStateException) {
      Log.w(AlarmContract.TAG, "Alarm sound in a bad state", e)
    }
  }

  /** The phone's alarm tone when asked for and available, else the bundled AlarmScallywag sound. */
  private fun create(sound: String): MediaPlayer? {
    if (sound == AlarmContract.SOUND_SYSTEM) {
      val uri = RingtoneManager.getActualDefaultRingtoneUri(context, RingtoneManager.TYPE_ALARM)
      val system = uri?.let { prepare { setDataSource(context, it) } }
      if (system != null) {
        return system
      }
    }
    return prepare {
      context.resources.openRawResourceFd(R.raw.alarm_scallywag).use { setDataSource(it) }
    }
  }

  private fun prepare(setSource: MediaPlayer.() -> Unit): MediaPlayer? {
    val created = MediaPlayer()
    return try {
      created.setAudioAttributes(ALARM_ATTRIBUTES)
      created.setSource()
      created.isLooping = true
      created.prepare()
      created.setOnErrorListener { failed, what, extra ->
        Log.w(AlarmContract.TAG, "Alarm sound failed ($what, $extra)")
        if (failed === player) {
          onError()
        }
        // Handled: no completion callback.
        true
      }
      created
    } catch (e: Exception) {
      // IOException, SecurityException (a tone we may not read), IllegalStateException and
      // IllegalArgumentException all mean the same here: try the next sound.
      Log.w(AlarmContract.TAG, "Could not prepare the alarm sound", e)
      created.release()
      null
    }
  }

  private companion object {
    val ALARM_ATTRIBUTES: AudioAttributes =
      AudioAttributes
        .Builder()
        .setUsage(AudioAttributes.USAGE_ALARM)
        .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
        .build()
  }
}
