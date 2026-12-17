// 各種設定メニュー（ヘッダーの歯車 → パネル）。設計書 4-1。
//   設定：基本設定、計算方式、集計区分・除外日、ホームの表示、メニューの表示
//   管理：ユーザー管理、データの受け渡し、バックアップと復元
//   入力内容を持たないパネルなので、Esc と外側のクリックで閉じる。

/** サポートサイトのURL（仮。正式なURLはクライアントに確認） */
export const SUPPORT_URL = 'https://www.child.co.jp/';

import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { SETTINGS_GROUPS, SETTINGS_MENU, settingsMenuName, type SettingsGroup } from '../menu';
import { useSession } from '../store/session';
import { canOpen } from '../store/access';
import { HomeOptionsModal } from './HomeOptionsModal';
import { MenuDisplayModal } from './MenuDisplayModal';
import { C } from '../tokens';

interface Props {
  accent: string;
  active: string;
  onNavigate: (label: string) => void;
}

export function SettingsMenu({ accent, active, onNavigate }: Props) {
  const [open, setOpen] = useState(false);
  const [homeOpt, setHomeOpt] = useState(false);
  const [menuDisp, setMenuDisp] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const session = useSession();
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); window.removeEventListener('keydown', onKey); };
  }, [open]);
  const isActive = SETTINGS_MENU.includes(active);
  const itemStyle = (on: boolean): CSSProperties => ({ display: 'flex', alignItems: 'center', gap: 6, width: '100%', textAlign: 'left', padding: '7px 10px', border: 'none', background: on ? C.hover : 'transparent', borderRadius: 7, fontSize: 14, fontFamily: 'inherit', color: on ? accent : C.text, fontWeight: on ? 700 : 500, cursor: 'pointer', whiteSpace: 'nowrap' });
  const item = (label: string) => (
    <button key={label} type="button" className="menu-sub" data-menu={label} onClick={() => { setOpen(false); onNavigate(label); }} style={itemStyle(active === label)}>
      <span style={{ flex: 1 }}>{settingsMenuName(label)}</span>
    </button>
  );
  const modalItem = (label: string, fn: () => void) => (
    <button key={label} type="button" className="menu-sub" data-menu={label} onClick={() => { setOpen(false); fn(); }} style={itemStyle(false)}>
      <span style={{ flex: 1 }}>{label}</span>
    </button>
  );
  const group = (g: SettingsGroup, extra?: React.ReactNode) => {
    const items = g.items.filter((l) => canOpen(l, session.access));
    if (!items.length && !extra) return null;
    return (
      <section key={g.key} style={{ border: '1px solid ' + C.line, borderRadius: 10, overflow: 'hidden', background: C.surface }}>
        <div style={{ padding: '7px 12px', background: C.hover, borderBottom: '1px solid ' + C.line, fontSize: 12, fontWeight: 800, color: C.text, letterSpacing: '.04em' }}>{g.label}</div>
        <div style={{ padding: 6 }}>{items.map(item)}{extra}</div>
      </section>
    );
  };

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button type="button" data-menu="設定メニュー" onClick={() => setOpen((o) => !o)} aria-expanded={open} title="各種設定" aria-label="各種設定"
        style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 32, height: 32, padding: 0, borderRadius: 16, background: open || isActive ? accent : C.surfaceMute, color: open || isActive ? C.white : C.textSub, border: '1px solid ' + (open || isActive ? accent : C.line), cursor: 'pointer' }}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
        </svg>
      </button>
      {open && (
        <div role="menu" data-settings-menu style={{ position: 'absolute', top: 'calc(100% + 8px)', right: 0, width: 520, maxWidth: 'calc(100vw - 24px)', background: C.surface, border: '1px solid ' + C.line, borderRadius: 12, boxShadow: '0 12px 32px rgba(24,42,62,.18)', padding: 10, zIndex: 130 }}>
          <div style={{ padding: '4px 10px 8px', fontSize: 14, fontWeight: 800 }}>各種設定</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, alignItems: 'start' }}>
            {group(SETTINGS_GROUPS[0], <>{modalItem('ホームの表示', () => setHomeOpt(true))}{modalItem('メニューの表示', () => setMenuDisp(true))}</>)}
            {group(SETTINGS_GROUPS[1])}
          </div>
        </div>
      )}
      <HomeOptionsModal open={homeOpt} onClose={() => setHomeOpt(false)} accent={accent} />
      <MenuDisplayModal open={menuDisp} onClose={() => setMenuDisp(false)} accent={accent} />
    </div>
  );
}
