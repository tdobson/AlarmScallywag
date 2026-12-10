/**
 * @fileoverview Which sound the alarm plays: EvilAlarm's own, or the phone's alarm tone (Android).
 */
import { StyleSheet } from 'react-native';
import { RadioButton } from 'react-native-paper';
import type { AlarmSoundId } from '@/types/alarm.types';

export interface SoundChoiceProps {
  value: AlarmSoundId;
  /** The phone's alarm tone only exists on Android. */
  systemAvailable: boolean;
  onChange: (sound: AlarmSoundId) => void;
}

const SOUNDS: readonly { id: AlarmSoundId; label: string }[] = [
  { id: 'evil', label: 'EvilAlarm sound' },
  { id: 'system', label: "Phone's alarm tone" },
];

export function SoundChoice({ value, systemAvailable, onChange }: SoundChoiceProps) {
  return (
    <RadioButton.Group
      value={value}
      onValueChange={(id) => {
        const sound = SOUNDS.find((item) => item.id === id);
        if (sound !== undefined) {
          onChange(sound.id);
        }
      }}
    >
      {SOUNDS.map((sound) => {
        const disabled = sound.id === 'system' && !systemAvailable;
        return (
          <RadioButton.Item
            key={sound.id}
            value={sound.id}
            label={disabled ? `${sound.label} (Android only)` : sound.label}
            disabled={disabled}
            mode="android"
            position="leading"
            labelStyle={styles.label}
            testID={`sound-${sound.id}`}
          />
        );
      })}
    </RadioButton.Group>
  );
}

const styles = StyleSheet.create({
  label: { textAlign: 'left' },
});
