/**
 * @fileoverview A numeric setting as Material lays it out: a list row with the setting's name and
 * its value ("10 minutes"), which opens a NumberDialog to change it.
 */
import { type ReactNode, useState } from 'react';
import type { NumberRange } from '@/constants/defaults';
import { ListItem } from './ListItem';
import { listIcon } from './list-icon';
import { NumberDialog } from './NumberDialog';

/** What a numeric setting is called, what it does, its range and how its value reads. */
export interface NumberSetting {
  title: string;
  /** What the setting does, in its dialog. */
  help?: string;
  /** The field's label in the dialog, the unit: "Minutes". */
  fieldLabel: string;
  range: NumberRange;
  /** The value as the row shows it: "10 minutes", "80%". */
  format: (value: number) => string;
  /** A Material Community Icons name for the start of the row. */
  icon?: string;
}

export interface NumberListItemProps {
  setting: NumberSetting;
  value: number;
  onChange: (value: number) => void;
  /** More for the dialog to show above its field, such as the live motion value. */
  dialogExtra?: ReactNode;
  /** The row's; the dialog's is `<testID>-dialog`, and its field `<testID>-dialog-input`. */
  testID: string;
}

export function NumberListItem({
  setting,
  value,
  onChange,
  dialogExtra,
  testID,
}: NumberListItemProps) {
  const [open, setOpen] = useState(false);
  const { title, help, fieldLabel, range, format, icon } = setting;
  return (
    <>
      <ListItem
        title={title}
        description={format(value)}
        left={icon === undefined ? undefined : listIcon(icon)}
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityHint="Opens a dialog to change it"
        testID={testID}
      />
      <NumberDialog
        visible={open}
        title={title}
        help={help}
        fieldLabel={fieldLabel}
        value={value}
        range={range}
        onCancel={() => setOpen(false)}
        onSave={(next) => {
          setOpen(false);
          if (next !== value) {
            onChange(next);
          }
        }}
        testID={`${testID}-dialog`}
      >
        {dialogExtra}
      </NumberDialog>
    </>
  );
}
