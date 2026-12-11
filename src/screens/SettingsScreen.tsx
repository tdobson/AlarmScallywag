/**
 * @fileoverview Settings, after the original's Basic and Advanced tabs
 * (legacy/maemo/src/settings.cpp): the default alarm type (new, as each alarm has its own type),
 * snooze, sound, volume and vibration, clearing the alarm history, and the permissions the
 * platform needs for alarms to ring.
 *
 * Ported from EvilAlarm's src/settings.cpp by Christian Pulvermacher, GPL-2.0-or-later.
 * SPDX-License-Identifier: GPL-2.0-or-later
 */
import { useState } from 'react';
import { Button, Divider, List } from 'react-native-paper';
import { alarmTypeName } from '@/components/alarm-list';
import { ScreenScroll, SettingRow, StepperRow, SwitchRow } from '@/components/ui';
import { SETTING_RANGES } from '@/constants/defaults';
import { useRootNavigation } from '@/navigation/use-root-navigation';
import { useAppState } from '@/state/AppStateProvider';
import { permissionRows } from './permissions';
import { ClearHistoryDialog } from './settings/ClearHistoryDialog';
import { PermissionSection } from './settings/PermissionSection';
import { SoundChoice } from './settings/SoundChoice';
import { useCapabilitiesRefresh } from './use-capabilities-refresh';
import { usePermissionFix } from './use-permission-fix';

/** Paper buttons wrap their label in their own Text. */
const LABELS = { clear: 'Clear' } as const;

function ClearHistoryRow({ onClear }: { onClear: () => void }) {
  const [asking, setAsking] = useState(false);
  return (
    <>
      <SettingRow
        title="Clear alarm history"
        description="Forgets how often you used each alarm time. Favourites stay."
      >
        <Button mode="outlined" onPress={() => setAsking(true)} testID="clear-history">
          {LABELS.clear}
        </Button>
      </SettingRow>
      <ClearHistoryDialog
        visible={asking}
        onCancel={() => setAsking(false)}
        onConfirm={() => {
          setAsking(false);
          onClear();
        }}
      />
    </>
  );
}

export default function SettingsScreen() {
  const navigation = useRootNavigation();
  const { data, actions, capabilities, platform } = useAppState();
  const fix = usePermissionFix();
  useCapabilitiesRefresh();
  const { settings } = data;
  const update = actions.updateSettings;

  return (
    <ScreenScroll testID="settings-screen">
      <List.Section title="Alarms">
        <SettingRow
          title="Default alarm type"
          description={`${alarmTypeName(settings.defaultModule)}. New alarms start with it, and Test alarm plays it.`}
          onPress={() => navigation.navigate('AlarmType')}
          testID="default-alarm-type"
        />
      </List.Section>
      <Divider />
      <List.Section title="Snooze">
        <StepperRow
          title="Snooze time"
          value={settings.snoozeTimeMin}
          range={SETTING_RANGES.snoozeTimeMin}
          onChange={(snoozeTimeMin) => update({ snoozeTimeMin })}
          unit="min"
          testID="snooze-time"
        />
        <StepperRow
          title="Max. number of snoozes"
          description="0 turns snooze off."
          value={settings.numSnoozeMax}
          range={SETTING_RANGES.numSnoozeMax}
          onChange={(numSnoozeMax) => update({ numSnoozeMax })}
          testID="snooze-max"
        />
      </List.Section>
      <Divider />
      <List.Section title="Sound">
        <SoundChoice
          value={settings.sound}
          systemAvailable={platform.kind === 'android'}
          onChange={(sound) => update({ sound })}
        />
        <StepperRow
          title="Alarm volume"
          value={settings.maxVolumePct}
          range={SETTING_RANGES.maxVolumePct}
          onChange={(maxVolumePct) => update({ maxVolumePct })}
          unit="%"
          testID="volume"
        />
        <SwitchRow
          title="Enable vibration"
          value={settings.useVibration}
          onValueChange={(useVibration) => update({ useVibration })}
          testID="vibration"
        />
      </List.Section>
      <Divider />
      <List.Section title="History">
        <ClearHistoryRow onClear={actions.clearHistory} />
      </List.Section>
      <PermissionSection rows={permissionRows(capabilities, platform.kind)} onFix={fix} />
    </ScreenScroll>
  );
}
