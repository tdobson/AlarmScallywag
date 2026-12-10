package net.tdobson.alarmscallywag.alarm

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.os.Build

/**
 * Takes audio focus while ringing so music and podcasts pause (keepvolume.sh stopped the media
 * player for the same reason). Focus loss is ignored on purpose: the alarm keeps ringing.
 */
internal class AlarmAudioFocus(context: Context) {
  private val audioManager = context.getSystemService(Context.AUDIO_SERVICE) as AudioManager
  private val listener = AudioManager.OnAudioFocusChangeListener { }
  private var request: AudioFocusRequest? = null
  private var held = false

  fun acquire() {
    if (held) {
      return
    }
    held = true
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      val focusRequest = buildRequest()
      request = focusRequest
      audioManager.requestAudioFocus(focusRequest)
    } else {
      @Suppress("DEPRECATION")
      audioManager.requestAudioFocus(listener, AudioManager.STREAM_ALARM, AudioManager.AUDIOFOCUS_GAIN_TRANSIENT)
    }
  }

  fun release() {
    if (!held) {
      return
    }
    held = false
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      request?.let { audioManager.abandonAudioFocusRequest(it) }
      request = null
    } else {
      @Suppress("DEPRECATION")
      audioManager.abandonAudioFocus(listener)
    }
  }

  private fun buildRequest(): AudioFocusRequest {
    val attributes =
      AudioAttributes
        .Builder()
        .setUsage(AudioAttributes.USAGE_ALARM)
        .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
        .build()
    return AudioFocusRequest
      .Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT)
      .setAudioAttributes(attributes)
      .setOnAudioFocusChangeListener(listener)
      .build()
  }
}
