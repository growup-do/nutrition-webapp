// 小さなメニュー（印刷▾、…）。入力のないメニューなので Esc と外側のクリックで閉じる。

import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { C } from '../../tokens';

export interface DropItem { label: string; onClick: () => void; danger?: boolean; disabled?: boolean; sep?: boolean }

export function Dropdown({ label, items, align = 'right', ariaLabel, buttonStyle, ...rest }: { label: ReactNode; items: DropItem[]; align?: 'left' | 'right'; ariaLabel?: string; buttonStyle?: CSSProperties; [k: `data-${string}`]: unknown }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('mousedown', down); window.addEventListener('keydown', key);
    return () => { window.removeEventListener('mousedown', down); window.removeEventListener('keydown', key); };
  }, [open]);
  return (
    <span ref={ref} style={{ position: 'relative', display: 'inline-flex', flex: 'none' }}>
      <button type="button" {...rest} aria-label={ariaLabel} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="tool-btn"
        style={{ height: 30, padding: '0 10px', borderRadius: 7, border: '1px solid ' + C.inputLine, background: C.surface, cursor: 'pointer', fontFamily: 'inherit', fontSize: 13, fontWeight: 700, color: C.text, display: 'inline-flex', alignItems: 'center', gap: 4, ...buttonStyle }}>
        {label}
      </button>
      {open && (
        <div role="menu" style={{ position: 'absolute', top: 34, [align]: 0, zIndex: 130, background: C.surface, border: '1px solid ' + C.line, borderRadius: 8, boxShadow: '0 8px 24px rgba(20,30,40,.16)', padding: '4px 0', minWidth: 200 }}>
          {items.map((it, i) => (
            <div key={i}>
              {it.sep && <div style={{ height: 1, background: C.lineSoft, margin: '4px 0' }} />}
              <button type="button" role="menuitem" disabled={it.disabled} onClick={() => { setOpen(false); it.onClick(); }} className="tool-btn"
                style={{ display: 'block', width: '100%', textAlign: 'left', border: 'none', background: 'transparent', padding: '7px 14px', fontSize: 13, fontFamily: 'inherit', cursor: it.disabled ? 'default' : 'pointer', color: it.danger ? C.danger : C.text, opacity: it.disabled ? 0.4 : 1, whiteSpace: 'nowrap' }}>
                {it.label}
              </button>
            </div>
          ))}
        </div>
      )}
    </span>
  );
}
