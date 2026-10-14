import { useSyncExternalStore } from 'react';

let pendingUid: string | null = null;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot() {
  return pendingUid;
}

export function requestMemberEntry(uid: string) {
  pendingUid = uid;
  listeners.forEach((listener) => listener());
}

export function finishMemberEntry(uid: string) {
  if (pendingUid !== uid) return;
  pendingUid = null;
  listeners.forEach((listener) => listener());
}

export function useMemberEntry() {
  return useSyncExternalStore(subscribe, getSnapshot, () => null);
}
