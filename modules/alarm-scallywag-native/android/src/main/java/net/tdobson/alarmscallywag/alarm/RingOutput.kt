package net.tdobson.alarmscallywag.alarm

import android.content.Context

/**
 * Sound, vibration and volume of a ring, following backend.cpp: play() starts the sound and the
 * vibrator, pause() stops both, and the volume is the ring's volume on a maxed-out alarm stream.
 * If no sound can be played at all, it vibrates instead (backend.cpp did the same on audio
 * errors). A sound that fails mid-ring is started again once with the bundled sound, and after
 * that it vibrates instead too. Main thread only.
 *
 * Ported from EvilAlarm's src/backend.cpp, Copyright (C) 2010 Christian Pulvermacher,
 * GPL-2.0-or-later.
 * SPDX-License-Identifier: GPL-2.0-or-later
 */
internal class RingOutput(context: Context) {
  private val player = AlarmPlayer(context) { onSoundError() }
  private val vibrator = AlarmVibrator(context)
  private val booster = AlarmVolumeBooster(context)
  private val focus = AlarmAudioFocus(context)
  private var soundWorks = true
  private var soundRestarted = false
  private var playing = false
  private var volume = 1.0
  private var vibrate = false
  private var wantsVibration = false

  /** Starts (or restarts) ringing at the requested volume. */
  fun start(request: RingRequest) {
    booster.start()
    focus.acquire()
    soundWorks = player.start(request.sound, request.volume)
    soundRestarted = false
    playing = true
    volume = request.volume
    vibrate = request.vibrate
    wantsVibration = vibrate || !soundWorks
    vibrator.stop()
    applyVibration()
  }

  /** Pause or resume, change the volume, switch vibration on or off. */
  fun update(playing: Boolean, volume: Double, vibrate: Boolean) {
    player.setVolume(volume)
    this.volume = volume
    if (playing != this.playing) {
      if (playing) player.resume() else player.pause()
      this.playing = playing
    }
    this.vibrate = vibrate
    wantsVibration = vibrate || !soundWorks
    applyVibration()
  }

  /** Pauses sound and vibration, keeping the volume and the vibration setting. */
  fun pause() = update(false, volume, vibrate)

  /**
   * The ring gave up: silent for good, so hand back the audio focus and the user's alarm volume
   * instead of holding them until someone opens the app. A new ring calls start() again.
   */
  fun giveUp() {
    pause()
    focus.release()
    booster.stop()
  }

  fun release() {
    player.release()
    vibrator.stop()
    focus.release()
    booster.stop()
    playing = false
  }

  private fun onSoundError() {
    player.release()
    soundWorks = !soundRestarted && player.start(AlarmContract.SOUND_SCALLYWAG, volume)
    soundRestarted = true
    if (soundWorks && !playing) {
      player.pause()
    }
    wantsVibration = vibrate || !soundWorks
    applyVibration()
  }

  /** Starts the pattern from the top when it should be on and is not (JS relies on that). */
  private fun applyVibration() {
    val shouldVibrate = playing && wantsVibration
    if (shouldVibrate && !vibrator.active) {
      vibrator.start()
    } else if (!shouldVibrate) {
      vibrator.stop()
    }
  }
}
