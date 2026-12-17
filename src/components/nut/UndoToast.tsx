// ［元に戻す］付きのトースト（設計書 5-3：行の削除は確認を出さず、トーストに［元に戻す］を付ける）。

import { useCallback, useRef, useState } from 'react';
import { C } from '../../tokens';

export interface UndoMsg { text: string; undo?: () => void }

export function useUndoToast(ms = 6000) {
  const [msg, setMsg] = useState<UndoMsg | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const show = useCallback((text: string, undo?: () => void) => {
    setMsg({ text, undo });
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setMsg(null), ms);
  }, [ms]);
  const hide = useCallback(() => { window.clearTimeout(timer.current); setMsg(null); }, []);
  return { msg, show, hide };
}

export function UndoToast({ msg, onDone }: { msg: UndoMsg | null; onDone: () => void }) {
  if (!msg) return null;
  return (
    <div role="status" data-undo-toast style={{ position: 'fixed', left: '50%', bottom: 28, transform: 'translateX(-50%)', zIndex: 270, background: C.text, color: C.white, padding: '8px 10px 8px 16px', borderRadius: 10, fontSize: 14, display: 'flex', alignItems: 'center', gap: 12, boxShadow: '0 8px 24px rgba(0,0,0,.25)' }}>
      <span>{msg.text}</span>
      {msg.undo && (
        <button type="button" data-undo onClick={() => { msg.undo!(); onDone(); }} style={{ height: 28, padding: '0 12px', borderRadius: 7, border: '1px solid rgba(255,255,255,.5)', background: 'transparent', color: C.white, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>元に戻す</button>
      )}
    </div>
  );
}
