/**
 * @fileoverview Which sound the alarm plays: the bundled AlarmScallywag sound, or the phone's alarm
 * tone (Android).
 */
import { RadioButton } from 'react-native-paper';
import { RadioRow } from '@/components/ui/RadioRow';
import type { AlarmSoundId } from '@/types/alarm.types';

export interface SoundChoiceProps {
  value: AlarmSoundId;
  /** The phone's alarm tone only exists on Android. */
  systemAvailable: boolean;
  onChange: (sound: AlarmSoundId) => void;
}

const SOUNDS: readonly { id: AlarmSoundId; label: string }[] = [
  { id: 'scallywag', label: 'AlarmScallywag sound' },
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
          <RadioRow
            key={sound.id}
            value={sound.id}
            title={disabled ? `${sound.label} (Android only)` : sound.label}
            checked={sound.id === value}
            onPress={() => onChange(sound.id)}
            disabled={disabled}
            testID={`sound-${sound.id}`}
          />
        );
      })}
    </RadioButton.Group>
  );
}
