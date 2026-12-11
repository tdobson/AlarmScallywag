/**
 * @fileoverview The settings of the chosen alarm type on the Alarm type page, after the
 * original's alarm_*_settings.cpp: the bubble game's score and pause and which games it plays,
 * Movement's threshold (with the live accelerometer value), pause and charger switch, and nothing
 * for Normal. They apply to every alarm, so each section says so.
 *
 * Ported from EvilAlarm's src/modules/alarm_*_settings.cpp by Christian Pulvermacher,
 * GPL-2.0-or-later.
 * SPDX-License-Identifier: GPL-2.0-or-later
 */
import { useIsFocused } from '@react-navigation/native';
import { List } from 'react-native-paper';
import { NumberListItem, SectionNote, SwitchListItem } from '@/components/ui';
import { toggledGames } from '@/core/alarm/games';
import { GAMES } from '@/core/alarm/settings';
import type { AlarmModuleId, AlarmSettings, GameId } from '@/types/alarm.types';
import {
  BLUBBELS_THRESHOLD,
  GAME_INACTIVITY,
  MOVEMENT_THRESHOLD,
  STILL_TIMEOUT,
} from '../number-settings';
import { MotionReadout } from './MotionReadout';
import { useMotionReading } from './use-motion-reading';

export interface TypeSettingsProps {
  module: AlarmModuleId;
  settings: AlarmSettings;
  update: (patch: Partial<AlarmSettings>) => void;
  /** Says something in the page's snackbar. */
  onNotice: (message: string) => void;
}

type SectionProps = Omit<TypeSettingsProps, 'module'>;

/** The icons of the Play menu on Home. */
const GAME_ICONS: Record<GameId, string> = {
  blubbels: 'gamepad-variant-outline',
  plop: 'arrow-down-bold-circle-outline',
};

export const LAST_GAME_NOTICE = 'One game always stays on.';

const SHARED = 'These apply to every alarm.';

function GameChoice({ settings, update, onNotice }: SectionProps) {
  const toggle = (id: GameId, on: boolean) => {
    const games = toggledGames(settings.games, id, on);
    if (games === null) {
      onNotice(LAST_GAME_NOTICE);
      return;
    }
    update({ games });
  };
  return (
    <List.Section title="Games">
      <SectionNote text="Each time the alarm rings it picks one of these at random." />
      {GAMES.map((game) => (
        <SwitchListItem
          key={game.id}
          title={game.name}
          description={game.description}
          icon={GAME_ICONS[game.id]}
          value={settings.games.includes(game.id)}
          onValueChange={(on) => toggle(game.id, on)}
          testID={`game-${game.id}`}
        />
      ))}
    </List.Section>
  );
}

function BlubbelsSettings(props: SectionProps) {
  const { settings, update } = props;
  return (
    <>
      <List.Section title="Bubble game settings">
        <SectionNote text={SHARED} testID="shared-note" />
        <NumberListItem
          setting={BLUBBELS_THRESHOLD}
          value={settings.blubbelsThreshold}
          onChange={(blubbelsThreshold) => update({ blubbelsThreshold })}
          testID="blubbels-threshold"
        />
        <NumberListItem
          setting={GAME_INACTIVITY}
          value={settings.inactivityTimeoutSec}
          onChange={(inactivityTimeoutSec) => update({ inactivityTimeoutSec })}
          testID="inactivity-timeout"
        />
      </List.Section>
      <GameChoice {...props} />
    </>
  );
}

function MovementSettings({ settings, update }: SectionProps) {
  const focused = useIsFocused();
  const reading = useMotionReading(focused);
  const threshold = settings.movementThreshold;
  return (
    <List.Section title="Movement settings">
      <SectionNote text={SHARED} testID="shared-note" />
      <NumberListItem
        setting={MOVEMENT_THRESHOLD}
        value={threshold}
        onChange={(movementThreshold) => update({ movementThreshold })}
        dialogExtra={
          <MotionReadout
            reading={reading}
            threshold={threshold}
            compact
            testID="motion-readout-dialog"
          />
        }
        testID="movement-threshold"
      />
      <MotionReadout reading={reading} threshold={threshold} />
      <NumberListItem
        setting={STILL_TIMEOUT}
        value={settings.inactivityTimeoutSec}
        onChange={(inactivityTimeoutSec) => update({ inactivityTimeoutSec })}
        testID="inactivity-timeout"
      />
      <SwitchListItem
        title="Stop alarm when charger is plugged in"
        icon="power-plug-outline"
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
      <SectionNote text="Nothing to set up: the Stop button turns it off." />
    </List.Section>
  );
}

export function TypeSettings({ module, ...props }: TypeSettingsProps) {
  switch (module) {
    case 'blubbels':
      return <BlubbelsSettings {...props} />;
    case 'movement':
      return <MovementSettings {...props} />;
    default:
      return <NormalSettings />;
  }
}
