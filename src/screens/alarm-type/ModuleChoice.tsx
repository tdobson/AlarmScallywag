/**
 * @fileoverview The list of alarm types with their descriptions; the chosen one has its radio
 * button set.
 */
import { RadioButton } from 'react-native-paper';
import { RadioRow } from '@/components/ui/RadioRow';
import { MODULES } from '@/core/alarm/settings';
import type { AlarmModuleId } from '@/types/alarm.types';

export interface ModuleChoiceProps {
  value: AlarmModuleId;
  onChange: (module: AlarmModuleId) => void;
}

function pick(id: string, onChange: (module: AlarmModuleId) => void): void {
  const chosen = MODULES.find((module) => module.id === id);
  if (chosen !== undefined) {
    onChange(chosen.id);
  }
}

export function ModuleChoice({ value, onChange }: ModuleChoiceProps) {
  return (
    <RadioButton.Group value={value} onValueChange={(id) => pick(id, onChange)}>
      {MODULES.map((module) => (
        <RadioRow
          key={module.id}
          value={module.id}
          title={module.name}
          description={module.description}
          checked={module.id === value}
          onPress={() => onChange(module.id)}
          testID={`module-${module.id}`}
        />
      ))}
    </RadioButton.Group>
  );
}
