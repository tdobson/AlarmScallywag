/**
 * @fileoverview The list of alarm types with their descriptions; the chosen one has its radio
 * button set.
 */
import { List, RadioButton } from 'react-native-paper';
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
        <List.Item
          key={module.id}
          title={module.name}
          description={module.description}
          descriptionNumberOfLines={4}
          onPress={() => onChange(module.id)}
          accessibilityRole="radio"
          accessibilityState={{ checked: module.id === value }}
          left={() => (
            <RadioButton.Android value={module.id} testID={`module-${module.id}-radio`} />
          )}
          testID={`module-${module.id}`}
        />
      ))}
    </RadioButton.Group>
  );
}
