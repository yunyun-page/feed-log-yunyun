import { useEffect, useRef } from 'react';

interface EscapeEntry {
  id: symbol;
}

const overlayStack: EscapeEntry[] = [];

/** 활성 동안 Escape 키를 감지해 onEscape를 호출한다 (모달 닫기 공용). */
export function useEscape(active: boolean, onEscape: () => void): void {
  const idRef = useRef<symbol | null>(null);
  if (!idRef.current) idRef.current = Symbol('escape');
  const onEscapeRef = useRef(onEscape);
  onEscapeRef.current = onEscape;

  useEffect(() => {
    if (!active) return;
    const entry: EscapeEntry = { id: idRef.current as symbol };
    overlayStack.push(entry);

    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.repeat || e.defaultPrevented) return;
      const top = overlayStack[overlayStack.length - 1];
      if (top?.id === entry.id) {
        onEscapeRef.current();
      }
    };

    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      const idx = overlayStack.findIndex((item) => item.id === entry.id);
      if (idx > -1) overlayStack.splice(idx, 1);
    };
  }, [active]);
}
