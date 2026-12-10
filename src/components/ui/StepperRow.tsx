/**
 * @fileoverview A numeric setting: SettingRow with a NumberStepper.
 */
import { NumberStepper } from './NumberStepper';
import type { StepperRange } from './number-input';
import { SettingRow } from './SettingRow';

export interface StepperRowProps {
  title: string;
  description?: string;
  value: number;
  range: StepperRange;
  onChange: (value: number) => void;
  unit?: string;
  testID: string;
}

export function StepperRow({
  title,
  description,
  value,
  range,
  onChange,
  unit,
  testID,
}: StepperRowProps) {
  return (
    <SettingRow title={title} description={description} testID={`${testID}-row`}>
      <NumberStepper
        value={value}
        range={range}
        onChange={onChange}
        unit={unit}
        accessibilityLabel={title}
        testID={testID}
      />
    </SettingRow>
  );
}
