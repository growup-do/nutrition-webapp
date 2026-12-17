// ヘッダー右側の追加の部品
//   FaqButton：よくある質問（以前はホームの下の枠。スクロールしないと気づかれないため、ヘッダーのアイコンから開く。確認メモ #585）
//   入力内容を持たない吹き出しなので、Esc と外側のクリックで閉じる。

import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { HOME_FAQ } from '../menu';
import { SUPPORT_URL } from './SettingsMenu';

/** 吹き出しの開閉（外側のクリックと Esc で閉じる） */
function usePopover() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', down);
    window.addEventListener('keydown', key);
    return () => { document.removeEventListener('mousedown', down); window.removeEventListener('keydown', key); };
  }, [open]);
  return { open, setOpen, ref };
}

const panelStyle = (width: number) => ({ position: 'absolute' as const, top: 'calc(100% + 8px)', right: 0, width, maxWidth: 'calc(100vw - 24px)', background: '#fff', border: '1px solid #dde4ea', borderRadius: 12, boxShadow: '0 12px 32px rgba(24,40,56,.16)', zIndex: 140, overflow: 'hidden' });

/* ---------- よくある質問（FAQ） ---------- */
export function FaqButton({ accent }: { accent: string }) {
  const { open, setOpen, ref } = usePopover();
  const [cur, setCur] = useState<number | null>(null);
  const icon: ReactNode = (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <circle cx="12" cy="12" r="9" /><path d="M9.6 9.3a2.5 2.5 0 0 1 4.8.9c0 1.7-2.4 2.2-2.4 3.6" /><path d="M12 17.2h.01" />
    </svg>
  );
  return (
    <div ref={ref} style={{ position: 'relative', flex: 'none' }}>
      <button type="button" data-faq-open aria-expanded={open} aria-label="よくある質問" title="よくある質問" onClick={() => { setOpen((o) => !o); setCur(null); }} style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 32, height: 32, borderRadius: '50%', background: open ? accent : '#f4f6f8', color: open ? '#fff' : '#3d4a56', border: '1px solid ' + (open ? accent : '#dde4ea'), cursor: 'pointer', padding: 0 }}>{icon}</button>
      {open && (
        <div role="dialog" aria-label="よくある質問" data-faq-panel style={panelStyle(480)}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 14px 10px', borderBottom: '1px solid #eef2f5' }}>
            <span style={{ fontSize: 16, fontWeight: 800 }}>よくある質問</span>
            <button type="button" onClick={() => window.open(SUPPORT_URL, '_blank', 'noopener')} title="サポートサイトを別タブで開きます" style={{ marginLeft: 'auto', fontSize: 13, color: accent, fontWeight: 700, background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'inherit' }}>すべて見る（サポートサイト） ›</button>
          </div>
          <div style={{ maxHeight: 'min(60vh, 460px)', overflow: 'auto' }}>
            {HOME_FAQ.map((f, i) => {
              const on = cur === i;
              return (
                <div key={i} data-faq-item style={{ borderBottom: '1px solid #f1f4f6' }}>
                  <button type="button" onClick={() => setCur(on ? null : i)} aria-expanded={on} style={{ display: 'flex', alignItems: 'center', gap: 10, width: '100%', textAlign: 'left', padding: '11px 14px', border: 'none', background: on ? '#f8fafc' : 'transparent', fontSize: 14, fontWeight: 600, color: '#22303c', fontFamily: 'inherit', cursor: 'pointer' }}>
                    <span aria-hidden style={{ width: 22, height: 22, borderRadius: '50%', background: accent, color: '#fff', fontSize: 12, fontWeight: 800, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flex: 'none' }}>Q</span>
                    <span style={{ flex: 1 }}>{f.q}</span>
                    <span aria-hidden style={{ color: '#9aa5b1', transform: on ? 'rotate(180deg)' : 'none', transition: 'transform .15s' }}>▾</span>
                  </button>
                  {on && <div style={{ padding: '0 14px 12px 46px', fontSize: 14, color: '#48565f', lineHeight: 1.8 }}>{f.a}</div>}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
