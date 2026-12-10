package net.tdobson.alarmscallywag.alarm

import android.content.Context
import android.media.AudioAttributes
import android.os.Build
import android.os.VibrationAttributes
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager

/**
 * The 900 ms on / 1000 ms off vibration from backend.cpp, repeated until cancelled. Marked as an
 * alarm vibration so it still works when the phone is on silent.
 *
 * Ported from EvilAlarm's src/backend.cpp, Copyright (C) 2010 Christian Pulvermacher,
 * GPL-2.0-or-later.
 * SPDX-License-Identifier: GPL-2.0-or-later
 */
internal class AlarmVibrator(context: Context) {
  private val vibrator: Vibrator? = findVibrator(context)
  var active = false
    private set

  /** Starts the pattern from the beginning (the first 900 ms buzz comes at once). */
  fun start() {
    val target = vibrator ?: return
    if (!target.hasVibrator()) {
      return
    }
    target.cancel()
    active = true
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      target.vibrate(effect(), VibrationAttributes.createForUsage(VibrationAttributes.USAGE_ALARM))
    } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      @Suppress("DEPRECATION")
      target.vibrate(effect(), legacyAttributes())
    } else {
      @Suppress("DEPRECATION")
      target.vibrate(PATTERN, REPEAT_FROM_START, legacyAttributes())
    }
  }

  fun stop() {
    if (!active) {
      return
    }
    active = false
    vibrator?.cancel()
  }

  private fun effect(): VibrationEffect = VibrationEffect.createWaveform(PATTERN, REPEAT_FROM_START)

  private fun legacyAttributes(): AudioAttributes =
    AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).build()

  private companion object {
    /** Off, on, off: starting with 0 ms of silence so the first buzz is immediate. */
    val PATTERN = longArrayOf(0L, AlarmContract.VIBRATOR_ON_MS, AlarmContract.VIBRATOR_OFF_MS)
    const val REPEAT_FROM_START = 0

    fun findVibrator(context: Context): Vibrator? =
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
        (context.getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as? VibratorManager)?.defaultVibrator
      } else {
        @Suppress("DEPRECATION")
        context.getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator
      }
  }
}
