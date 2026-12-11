/**
 * @fileoverview The alarm the editor is working on, shared with the screens it opens: Alarm type
 * sets the draft's type and Previous times its time, and the editor's Save stores it all at once
 * (Cancel and Back drop it). The editor starts a draft when it opens and ends it when it closes,
 * so a draft exists exactly while the editor is in the stack. Without one, Alarm type sets the
 * default type and Previous times adds a new alarm.
 */
import { createContext, type ReactNode, useCallback, useContext, useMemo, useState } from 'react';
import type { DraftFields, EditorDraft } from './editor-draft';

export interface AlarmDraftStore {
  /** The editor's alarm, or null while the editor is closed. */
  draft: EditorDraft | null;
  begin(draft: EditorDraft): void;
  update(patch: Partial<DraftFields>): void;
  end(): void;
}

const AlarmDraftContext = createContext<AlarmDraftStore | null>(null);

export interface AlarmDraftProviderProps {
  children: ReactNode;
  /** For tests: a draft that is already open. */
  initialDraft?: EditorDraft | null;
}

export function AlarmDraftProvider({ children, initialDraft = null }: AlarmDraftProviderProps) {
  const [draft, setDraft] = useState<EditorDraft | null>(initialDraft);
  const begin = useCallback((next: EditorDraft) => setDraft(next), []);
  const update = useCallback(
    (patch: Partial<DraftFields>) =>
      setDraft((current) => (current === null ? null : { ...current, ...patch })),
    [],
  );
  const end = useCallback(() => setDraft(null), []);
  const value = useMemo(() => ({ draft, begin, update, end }), [draft, begin, update, end]);
  return <AlarmDraftContext.Provider value={value}>{children}</AlarmDraftContext.Provider>;
}

export function useAlarmDraft(): AlarmDraftStore {
  const value = useContext(AlarmDraftContext);
  if (value === null) {
    throw new Error('useAlarmDraft must be used inside <AlarmDraftProvider>');
  }
  return value;
}
