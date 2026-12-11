/**
 * @fileoverview The alarm type page, after the original's "Alarm type" settings tab
 * (legacy/maemo/src/settings.cpp and modules/alarm_*_settings.cpp), as a Material list: pick
 * Normal, the bubble game (Blubbels, or new, Plop) or Movement, then that type's own settings,
 * then the timeout every type shares. Opened from the alarm editor, the choice is the type of the
 * alarm being edited (it is stored with the alarm's Save); opened from Settings, it is the default
 * type, which new alarms start with and Test alarm plays. Each type's settings are shared by every
 * alarm and are stored at once.
 *
 * Ported from EvilAlarm's src/settings.cpp and src/modules/alarm_*_settings.cpp by Christian
 * Pulvermacher, GPL-2.0-or-later.
 * SPDX-License-Identifier: GPL-2.0-or-later
 */
import { useLayoutEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Divider, List, Snackbar } from 'react-native-paper';
import { NumberListItem, ScreenScroll, SectionNote, useSnackbarStyle } from '@/components/ui';
import { SCREEN_TITLES } from '@/navigation/navigation-theme';
import { useRootNavigation } from '@/navigation/use-root-navigation';
import { useAppState } from '@/state/AppStateProvider';
import type { AlarmModuleId } from '@/types/alarm.types';
import { useAlarmDraft } from './alarm-editor/AlarmDraftProvider';
import { ModuleChoice } from './alarm-type/ModuleChoice';
import { TypeSettings } from './alarm-type/TypeSettings';
import { alarmTimeout } from './number-settings';

export default function AlarmTypeScreen() {
  const navigation = useRootNavigation();
  const { data, actions } = useAppState();
  const { draft, update: updateDraft } = useAlarmDraft();
  const [notice, setNotice] = useState<string | null>(null);
  const snackbarStyle = useSnackbarStyle();
  const { settings } = data;
  const update = actions.updateSettings;
  const forAlarm = draft !== null;
  const module = draft?.module ?? settings.defaultModule;
  const choose = (next: AlarmModuleId) =>
    forAlarm ? updateDraft({ module: next }) : update({ defaultModule: next });
  useLayoutEffect(() => {
    navigation.setOptions({
      title: forAlarm ? SCREEN_TITLES.AlarmType : SCREEN_TITLES.DefaultAlarmType,
    });
  }, [navigation, forAlarm]);
  return (
    <View style={styles.root}>
      <ScreenScroll testID="alarm-type-screen">
        <List.Section>
          <ModuleChoice value={module} onChange={choose} />
          {forAlarm ? null : (
            <SectionNote
              text="New alarms start with this type, and Test alarm plays it."
              testID="type-note"
            />
          )}
        </List.Section>
        <Divider />
        <TypeSettings module={module} settings={settings} update={update} onNotice={setNotice} />
        <Divider />
        <List.Section title="Every alarm type">
          <NumberListItem
            setting={alarmTimeout(module)}
            value={settings.alarmTimeoutMin}
            onChange={(alarmTimeoutMin) => update({ alarmTimeoutMin })}
            testID="alarm-timeout"
          />
        </List.Section>
      </ScreenScroll>
      <Snackbar
        visible={notice !== null}
        onDismiss={() => setNotice(null)}
        duration={3000}
        style={snackbarStyle}
        testID="alarm-type-snackbar"
      >
        {notice ?? ''}
      </Snackbar>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
