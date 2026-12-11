/**
 * @fileoverview The alarm type page, after the original's "Alarm type" settings tab
 * (legacy/maemo/src/settings.cpp and modules/alarm_*_settings.cpp): pick Normal, the bubble game
 * (Blubbels, or new, Plop) or Movement, then that type's own settings, then the timeout every type
 * shares. Opened from the alarm editor, the choice is the type of the alarm being edited (it is
 * stored with the alarm's Save); opened from Settings, it is the default type, which new alarms
 * start with and Test alarm plays. Each type's settings are shared by every alarm of that type
 * and are stored at once.
 *
 * Ported from EvilAlarm's src/settings.cpp and src/modules/alarm_*_settings.cpp by Christian
 * Pulvermacher, GPL-2.0-or-later.
 * SPDX-License-Identifier: GPL-2.0-or-later
 */
import { useIsFocused } from '@react-navigation/native';
import { useLayoutEffect } from 'react';
import { StyleSheet } from 'react-native';
import { Divider, List, Text } from 'react-native-paper';
import { ScreenScroll, StepperRow, SwitchRow } from '@/components/ui';
import { SETTING_RANGES } from '@/constants/defaults';
import { GAME_IDS, GAMES } from '@/core/alarm/settings';
import { SCREEN_TITLES } from '@/navigation/navigation-theme';
import { useRootNavigation } from '@/navigation/use-root-navigation';
import { useAppState } from '@/state/AppStateProvider';
import type { AlarmModuleId, AlarmSettings, GameId } from '@/types/alarm.types';
import { useAlarmDraft } from './alarm-editor/AlarmDraftProvider';
import { ModuleChoice } from './alarm-type/ModuleChoice';
import { MotionReadout } from './alarm-type/MotionReadout';
import { useMotionReading } from './alarm-type/use-motion-reading';

interface SectionProps {
  settings: AlarmSettings;
  update: (patch: Partial<AlarmSettings>) => void;
}

interface ModuleSettingsProps extends SectionProps {
  module: AlarmModuleId;
}

/** The games on, after switching `id` on or off. The last one cannot be switched off. */
export function toggledGames(games: readonly GameId[], id: GameId, on: boolean): GameId[] | null {
  const next = GAME_IDS.filter((game) => (game === id ? on : games.includes(game)));
  return next.length > 0 ? next : null;
}

function GameChoice({ settings, update }: SectionProps) {
  const toggle = (id: GameId, on: boolean) => {
    const games = toggledGames(settings.games, id, on);
    if (games !== null) update({ games });
  };
  return (
    <List.Section title="Games">
      <Text variant="bodyMedium" style={styles.note}>
        Each time the alarm rings it picks one of these at random. One always stays on.
      </Text>
      {GAMES.map((game) => (
        <SwitchRow
          key={game.id}
          title={game.name}
          description={game.description}
          value={settings.games.includes(game.id)}
          onValueChange={(on) => toggle(game.id, on)}
          testID={`game-${game.id}`}
        />
      ))}
    </List.Section>
  );
}

function BlubbelsSettings({ settings, update }: SectionProps) {
  return (
    <>
      <GameChoice settings={settings} update={update} />
      <List.Section title="Bubble game">
        <StepperRow
          title="Score needed to turn off alarm"
          value={settings.blubbelsThreshold}
          range={SETTING_RANGES.blubbelsThreshold}
          onChange={(blubbelsThreshold) => update({ blubbelsThreshold })}
          unit="points"
          testID="blubbels-threshold"
        />
        <StepperRow
          title="Restart alarm if not played for"
          description="Every move pauses the alarm. Stop playing this long and it is back at full volume."
          value={settings.inactivityTimeoutSec}
          range={SETTING_RANGES.inactivityTimeoutSec}
          onChange={(inactivityTimeoutSec) => update({ inactivityTimeoutSec })}
          unit="s"
          testID="inactivity-timeout"
        />
      </List.Section>
    </>
  );
}

function MovementSettings({ settings, update }: SectionProps) {
  const focused = useIsFocused();
  const reading = useMotionReading(focused);
  return (
    <List.Section title="Movement">
      <StepperRow
        title="Required intensity of movement"
        description="Accelerometer threshold in milli-g. Lower means a smaller movement counts."
        value={settings.movementThreshold}
        range={SETTING_RANGES.movementThreshold}
        onChange={(movementThreshold) => update({ movementThreshold })}
        testID="movement-threshold"
      />
      <MotionReadout reading={reading} threshold={settings.movementThreshold} />
      <StepperRow
        title="Restart alarm if the phone is still for"
        description="Moving the phone quietens the alarm. Keep it still this long and it is back."
        value={settings.inactivityTimeoutSec}
        range={SETTING_RANGES.inactivityTimeoutSec}
        onChange={(inactivityTimeoutSec) => update({ inactivityTimeoutSec })}
        unit="s"
        testID="inactivity-timeout"
      />
      <SwitchRow
        title="Stop alarm when charger is plugged in"
        value={settings.turnOffViaCharger}
        onValueChange={(turnOffViaCharger) => update({ turnOffViaCharger })}
        testID="charger-stops"
      />
    </List.Section>
  );
}

function NormalSettings() {
  return (
    <List.Section title="Normal">
      <Text variant="bodyMedium" style={styles.note}>
        Nothing to set up: the Stop button turns it off.
      </Text>
    </List.Section>
  );
}

function ModuleSettings({ module, ...props }: ModuleSettingsProps) {
  switch (module) {
    case 'blubbels':
      return <BlubbelsSettings {...props} />;
    case 'movement':
      return <MovementSettings {...props} />;
    default:
      return <NormalSettings />;
  }
}

/** The line under the choice: whose type it is, and that the settings below are shared. */
function choiceNote(forAlarm: boolean): string {
  return forAlarm
    ? "This alarm's type. The settings below are shared by every alarm of the same type."
    : 'New alarms start with this type, and Test alarm plays it.';
}

export default function AlarmTypeScreen() {
  const navigation = useRootNavigation();
  const { data, actions } = useAppState();
  const { draft, update: updateDraft } = useAlarmDraft();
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
    <ScreenScroll testID="alarm-type-screen">
      <List.Section>
        <ModuleChoice value={module} onChange={choose} />
        <Text variant="bodyMedium" style={[styles.note, styles.choiceNote]} testID="type-note">
          {choiceNote(forAlarm)}
        </Text>
      </List.Section>
      <Divider />
      <ModuleSettings module={module} settings={settings} update={update} />
      <Divider />
      <List.Section title="Every alarm type">
        <StepperRow
          title="Completely shut down alarm after"
          description={
            module === 'normal'
              ? 'If it is still ringing by then, the alarm goes quiet.'
              : 'If it is still ringing by then, the alarm goes quiet and shows a Stop button.'
          }
          value={settings.alarmTimeoutMin}
          range={SETTING_RANGES.alarmTimeoutMin}
          onChange={(alarmTimeoutMin) => update({ alarmTimeoutMin })}
          unit="min"
          testID="alarm-timeout"
        />
      </List.Section>
    </ScreenScroll>
  );
}

const styles = StyleSheet.create({
  note: { paddingHorizontal: 16, opacity: 0.8 },
  choiceNote: { paddingTop: 8 },
});
