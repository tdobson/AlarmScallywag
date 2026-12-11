/**
 * @fileoverview Settings, after the original's Basic and Advanced tabs
 * (legacy/maemo/src/settings.cpp), as a Material list: the default alarm type (new, as each alarm
 * has its own type), snooze, sound, volume and vibration, clearing the alarm history, and the
 * permissions the platform needs for alarms to ring. Numbers open a dialog, the sound a dialog of
 * choices, and vibration is a switch on its row.
 *
 * Ported from EvilAlarm's src/settings.cpp by Christian Pulvermacher, GPL-2.0-or-later.
 * SPDX-License-Identifier: GPL-2.0-or-later
 */
import { useState } from 'react';
import { Divider, List } from 'react-native-paper';
import { alarmTypeName } from '@/components/alarm-list';
import {
  chevronIcon,
  ListItem,
  listIcon,
  NumberListItem,
  ScreenScroll,
  SwitchListItem,
} from '@/components/ui';
import { useRootNavigation } from '@/navigation/use-root-navigation';
import { useAppState } from '@/state/AppStateProvider';
import { SNOOZE_COUNT, SNOOZE_TIME, VOLUME } from './number-settings';
import { permissionRows } from './permissions';
import { ClearHistoryDialog } from './settings/ClearHistoryDialog';
import { PermissionSection } from './settings/PermissionSection';
import { SoundSetting } from './settings/SoundSetting';
import { useCapabilitiesRefresh } from './use-capabilities-refresh';
import { usePermissionFix } from './use-permission-fix';

const typeIcon = listIcon('puzzle-outline');
const historyIcon = listIcon('history');

function ClearHistoryRow({ onClear }: { onClear: () => void }) {
  const [asking, setAsking] = useState(false);
  return (
    <>
      <ListItem
        title="Clear alarm history"
        description="Forgets how often you used each alarm time. Favourites stay."
        left={historyIcon}
        onPress={() => setAsking(true)}
        accessibilityRole="button"
        testID="clear-history"
      />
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
        <ListItem
          title="Default alarm type"
          description={alarmTypeName(settings.defaultModule)}
          left={typeIcon}
          right={chevronIcon}
          onPress={() => navigation.navigate('AlarmType')}
          accessibilityRole="button"
          testID="default-alarm-type"
        />
      </List.Section>
      <Divider />
      <List.Section title="Snooze">
        <NumberListItem
          setting={SNOOZE_TIME}
          value={settings.snoozeTimeMin}
          onChange={(snoozeTimeMin) => update({ snoozeTimeMin })}
          testID="snooze-time"
        />
        <NumberListItem
          setting={SNOOZE_COUNT}
          value={settings.numSnoozeMax}
          onChange={(numSnoozeMax) => update({ numSnoozeMax })}
          testID="snooze-max"
        />
      </List.Section>
      <Divider />
      <List.Section title="Sound">
        <SoundSetting
          value={settings.sound}
          systemAvailable={platform.kind === 'android'}
          onChange={(sound) => update({ sound })}
        />
        <NumberListItem
          setting={VOLUME}
          value={settings.maxVolumePct}
          onChange={(maxVolumePct) => update({ maxVolumePct })}
          testID="volume"
        />
        <SwitchListItem
          title="Vibration"
          description="Vibrates while the alarm rings."
          icon="vibrate"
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
