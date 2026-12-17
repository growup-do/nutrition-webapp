// 確認用の帯（設計書 4-4）。画面上部の中央に固定する（上から8px）。破線の枠と薄い黄色の地で、製品の部品と見分ける。
//   出すもの：［＋ メモを置く］［確認メモ（件数）］（MemoLayer が帯の中に差し込む）［確認用 ▾］
//   ［確認用 ▾］の中：機能一覧、画面遷移図、確認事項・やりとり、権限の切替（入力できる／見るだけ）、サンプルデータを最初の状態に戻す、隠す
//   会計の RoleSwitchBar（App.tsx）をもとにした。製品のメニューやフッターには置かない仕掛け。

import { useEffect, useRef, useState } from 'react';
import { setProtoDockHidden, useProtoDockHidden } from '../store/protoDock';
import { setSession, useSession } from '../store/session';
import { clearUnsaved } from '../store/unsaved';
import { BAND_SLOT_ID } from '../memo/MemoLayer';
import { askConfirm } from './ConfirmDialog';
import { resetSampleData } from '../store/reset';
import { Chevron } from './ui';
import { C } from '../tokens';

export function ProtoBand({ review, guard }: { review: boolean; guard: (go: () => void) => void }) {
  const s = useSession();
  const hidden = useProtoDockHidden();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', down);
    window.addEventListener('keydown', key);
    return () => { document.removeEventListener('mousedown', down); window.removeEventListener('keydown', key); };
  }, [open]);

  if (hidden) {
    return (
      <div className="proto-dock-zone" data-proto-dock-zone>
        <button type="button" className="proto-dock-reveal" data-proto-dock-show onClick={() => setProtoDockHidden(false)}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></svg>
          確認用の表示
        </button>
      </div>
    );
  }
  const link = (key: string, label: string) => (
    <button key={key} type="button" role="menuitem" data-proto-link={key} onClick={() => { setOpen(false); guard(() => { clearUnsaved(); window.location.href = '?page=' + key; }); }} style={itemStyle}>{label}</button>
  );
  const reset = async () => {
    setOpen(false);
    const ok = await askConfirm({ title: 'サンプルデータを最初の状態に戻す', message: '日報、マスター、設定などの変更をすべて消して、最初のサンプルデータに戻します。確認メモと確認事項は消えません。', okLabel: '最初の状態に戻す', danger: true });
    if (!ok) return;
    clearUnsaved();
    resetSampleData();
    window.location.reload();
  };
  return (
    <div ref={ref} data-proto-band data-proto-dock style={{ position: 'fixed', top: 8, left: '50%', transform: 'translateX(-50%)', zIndex: 300, display: 'flex', alignItems: 'center', gap: 4, padding: 3, height: 36, boxSizing: 'border-box', background: C.protoBand, border: '1px dashed ' + C.protoBandLine, borderRadius: 10, whiteSpace: 'nowrap' }}>
      {!review && <span id={BAND_SLOT_ID} style={{ display: 'flex' }} />}
      <button type="button" data-proto-menu aria-expanded={open} aria-haspopup="menu" onClick={() => setOpen((o) => !o)} title="確認用" style={{ display: 'inline-flex', alignItems: 'center', gap: 5, height: 28, padding: '0 10px', border: '1px solid ' + C.protoBandLine, borderRadius: 8, background: open ? C.protoInk : C.white, color: open ? C.white : C.protoInk, fontSize: 13, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' }}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M9 11l3 3L22 4" /><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" /></svg>
        <span className="band-label">確認用</span>
        {s.role === '見るだけ' && <span style={{ fontSize: 11, padding: '0 5px', borderRadius: 6, background: C.warnSoft, color: C.warn }}>見るだけ</span>}
        <Chevron open={open} color="currentColor" />
      </button>
      {open && (
        <div role="menu" data-proto-menu-panel style={{ position: 'absolute', top: 'calc(100% + 6px)', right: 0, width: 280, background: C.white, border: '1px solid ' + C.line, borderRadius: 10, boxShadow: '0 12px 32px rgba(24,42,62,.18)', padding: 6 }}>
          <div style={headStyle}>確認用のページ</div>
          {link('features', '機能一覧')}
          {link('flow', '画面遷移図')}
          {!review && link('issues', '確認事項・やりとり')}
          <div style={headStyle}>権限の切替</div>
          <div role="radiogroup" aria-label="権限の切替" style={{ display: 'flex', gap: 4, padding: '2px 8px 6px' }}>
            {(['入力できる', '見るだけ'] as const).map((r) => {
              const on = s.role === r;
              return <button key={r} type="button" role="radio" aria-checked={on} data-role={r} onClick={() => setSession({ role: r })} style={{ flex: 1, padding: '6px 8px', border: '1px solid ' + (on ? C.accent : C.inputLine), borderRadius: 7, background: on ? C.accent : C.white, color: on ? C.white : C.textSub, fontSize: 13, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' }}>{r}</button>;
            })}
          </div>
          <div style={{ borderTop: '1px solid ' + C.lineSoft, margin: '4px 0' }} />
          <button type="button" role="menuitem" data-proto-reset onClick={reset} style={{ ...itemStyle, color: C.danger }}>サンプルデータを最初の状態に戻す</button>
          <button type="button" role="menuitem" data-proto-dock-hide onClick={() => { setOpen(false); setProtoDockHidden(true); }} style={itemStyle}>{review ? '確認用の表示を隠す' : '確認用の表示とメモを隠す'}</button>
        </div>
      )}
    </div>
  );
}

const itemStyle: React.CSSProperties = { display: 'block', width: '100%', textAlign: 'left', padding: '8px 10px', border: 'none', borderRadius: 7, background: 'transparent', fontSize: 14, fontFamily: 'inherit', color: C.text, cursor: 'pointer' };
const headStyle: React.CSSProperties = { padding: '6px 10px 2px', fontSize: 12, fontWeight: 800, color: C.textMute };
