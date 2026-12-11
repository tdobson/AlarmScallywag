/**
 * @fileoverview The alarm types as Material radio rows, each with its description; the chosen one
 * is checked.
 */
import { RadioListItem } from '@/components/ui';
import { MODULES } from '@/core/alarm/settings';
import type { AlarmModuleId } from '@/types/alarm.types';

export interface ModuleChoiceProps {
  value: AlarmModuleId;
  onChange: (module: AlarmModuleId) => void;
}

export function ModuleChoice({ value, onChange }: ModuleChoiceProps) {
  return (
    <>
      {MODULES.map((module) => (
        <RadioListItem
          key={module.id}
          title={module.name}
          description={module.description}
          checked={module.id === value}
          onPress={() => onChange(module.id)}
          testID={`module-${module.id}`}
        />
      ))}
    </>
  );
}
