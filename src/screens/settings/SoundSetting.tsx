/**
 * @fileoverview Which sound the alarm plays, the bundled classic alarm or the phone's alarm tone
 * (Android only): a list row with the sound chosen, which opens a Material dialog of radio rows.
 * Picking one stores it and closes the dialog.
 */
import { useState } from 'react';
import { StyleSheet } from 'react-native';
import { Button, Dialog, Portal } from 'react-native-paper';
import { ListItem, listIcon, RadioListItem, useDialogStyle, useEscapeOnWeb } from '@/components/ui';
import type { AlarmSoundId } from '@/types/alarm.types';

export interface SoundSettingProps {
  value: AlarmSoundId;
  /** The phone's alarm tone only exists on Android. */
  systemAvailable: boolean;
  onChange: (sound: AlarmSoundId) => void;
}

export const SOUNDS: readonly { id: AlarmSoundId; label: string }[] = [
  { id: 'classic', label: 'Classic alarm' },
  { id: 'system', label: "Phone's alarm tone" },
];

/** Paper wraps these in its own Text. */
const LABELS = { title: 'Alarm sound', cancel: 'Cancel' } as const;

const soundIcon = listIcon('music-note-outline');

function soundLabel(id: AlarmSoundId): string {
  return SOUNDS.find((sound) => sound.id === id)?.label ?? id;
}

export function SoundSetting({ value, systemAvailable, onChange }: SoundSettingProps) {
  const [open, setOpen] = useState(false);
  const dialogStyle = useDialogStyle();
  useEscapeOnWeb(open, () => setOpen(false));
  const pick = (sound: AlarmSoundId) => {
    setOpen(false);
    if (sound !== value) {
      onChange(sound);
    }
  };
  return (
    <>
      <ListItem
        title={LABELS.title}
        description={soundLabel(value)}
        left={soundIcon}
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityHint="Opens a dialog to change it"
        testID="sound"
      />
      <Portal>
        <Dialog
          visible={open}
          onDismiss={() => setOpen(false)}
          style={dialogStyle}
          testID="sound-dialog"
        >
          <Dialog.Title>{LABELS.title}</Dialog.Title>
          <Dialog.Content style={styles.choices}>
            {SOUNDS.map((sound) => {
              const disabled = sound.id === 'system' && !systemAvailable;
              return (
                <RadioListItem
                  key={sound.id}
                  title={sound.label}
                  description={disabled ? 'Only on Android' : undefined}
                  checked={sound.id === value}
                  onPress={() => pick(sound.id)}
                  disabled={disabled}
                  testID={`sound-${sound.id}`}
                />
              );
            })}
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setOpen(false)} testID="sound-cancel">
              {LABELS.cancel}
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </>
  );
}

const styles = StyleSheet.create({
  // The rows bring their own padding.
  choices: { paddingHorizontal: 8 },
});
