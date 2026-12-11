/**
 * @fileoverview The editor's draft: started from the alarm (or as a new alarm) when the editor
 * opens, shared through AlarmDraftProvider while it is open, and dropped when it closes.
 */
import { useEffect, useState } from 'react';
import { useAppState } from '@/state/AppStateProvider';
import { useAlarmDraft } from './AlarmDraftProvider';
import { type DraftFields, type EditorDraft, startDraft } from './editor-draft';

export interface EditorDraftHandle {
  draft: EditorDraft;
  update: (patch: Partial<DraftFields>) => void;
}

export function useEditorDraft(alarmId: string | undefined): EditorDraftHandle {
  const { data } = useAppState();
  const store = useAlarmDraft();
  const [initial] = useState(() =>
    startDraft(data.alarms, alarmId, data.settings.defaultModule, new Date()),
  );
  const { begin, end } = store;
  useEffect(() => {
    begin(initial);
    return end;
  }, [begin, end, initial]);
  const shared = store.draft;
  const draft = shared !== null && shared.alarmId === initial.alarmId ? shared : initial;
  return { draft, update: store.update };
}
