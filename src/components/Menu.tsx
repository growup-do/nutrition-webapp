// 左メニュー（8分類＋ホーム）。会計プロトタイプの Menu.tsx をもとにした
//   展開（full）… 大メニューをアコーディオンで開閉し、開いている分類の項目を縦に並べる（当初のスプレッドシート型サイドバーと同じ）
//   折りたたみ（compact）… アイコンだけの細い列。マウスオーバーで、その分類の項目を右側にフライアウト表示。
//                           分類を押すと開いたまま固定する（確認メモ #144）
// 1600×768 の画面で使う人が多いため、上部のメニューバーをやめて左側に置き、縦のスペースを本文に使う（11/10）。

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { MENU_GROUPS, displayName, groupOf, type MenuGroup } from '../menu';
import { useSession, type Session } from '../store/session';
import { Chevron } from './ui';
import { GROUP_COLORS } from '../tokens';
import { ACCESS_DENIED, canOpen, type Access } from '../store/access';

import { C } from '../tokens';
/**
 * 分類メニューの開閉（確認メモ #144）。
 * マウスを載せると開く。分類を押すと開いたまま固定し、マウスを外しても閉じない。
 * 固定中は、もう一度同じ分類を押す・メニューの外側を押す・Esc・項目を選ぶ、のいずれかで閉じる。
 */
export function useMenuOpen() {
  const [open, setOpen] = useState<string | null>(null);
  const [pinned, setPinned] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const root = useRef<HTMLDivElement>(null);
  const close = () => { window.clearTimeout(timer.current); setOpen(null); setPinned(false); };
  const enter = (k: string) => { window.clearTimeout(timer.current); setOpen(k); };
  const leave = () => { window.clearTimeout(timer.current); if (!pinned) timer.current = window.setTimeout(() => setOpen(null), 160); };
  const click = (k: string) => { window.clearTimeout(timer.current); if (pinned && open === k) { close(); return; } setOpen(k); setPinned(true); };
  useEffect(() => () => window.clearTimeout(timer.current), []);
  useEffect(() => {
    if (!pinned) return;
    const down = (e: MouseEvent) => { if (!root.current?.contains(e.target as Node)) { setOpen(null); setPinned(false); } };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(null); setPinned(false); } };
    document.addEventListener('mousedown', down);
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('mousedown', down); document.removeEventListener('keydown', key); };
  }, [pinned]);
  return { open, pinned, enter, leave, click, close, root };
}

/** メニュー項目の状態：使える機能にない項目は開けない */
function itemState(label: string, s: Session): { disabled?: string; tag?: string } {
  if (!canOpen(label, s.access)) return { disabled: ACCESS_DENIED };
  return {};
}

/**
 * メニューに出す分類。アカウントで使えない機能は出さない（グレーアウトにもしない）。
 */
export function visibleGroups(a: Access): MenuGroup[] {
  return MENU_GROUPS.map((g) => ({ ...g, items: g.items.filter((l) => canOpen(l, a)) })).filter((g) => g.items.length > 0);
}

interface Props {
  accent: string;
  active: string;
  onSelect: (label: string) => void;
  /** 折りたたみ（アイコンだけ） */
  compact?: boolean;
  /** ホームのすぐ下に置くもの（お気に入りメニュー） */
  afterHome?: ReactNode;
}

export function SideMenu({ accent, active, onSelect, compact, afterHome }: Props) {
  return compact ? <CompactMenu accent={accent} active={active} onSelect={onSelect} afterHome={afterHome} /> : <FullMenu accent={accent} active={active} onSelect={onSelect} afterHome={afterHome} />;
}

/* ---------------- 展開：アコーディオン ---------------- */
function FullMenu({ accent, active, onSelect, afterHome }: Omit<Props, 'compact'>) {
  const session = useSession();
  const activeGroup = groupOf(active)?.key;
  const [opened, setOpened] = useState<Set<string>>(() => new Set(activeGroup ? [activeGroup] : []));
  // 別の階層の項目が選ばれたら（メモからの遷移など）その階層を開く
  useEffect(() => {
    if (activeGroup) setOpened((s) => (s.has(activeGroup) ? s : new Set([...s, activeGroup])));
  }, [activeGroup]);
  const toggle = (k: string) => setOpened((s) => { const n = new Set(s); n.has(k) ? n.delete(k) : n.add(k); return n; });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
      <HomeButton active={active === 'ホーム'} accent={accent} onClick={() => onSelect('ホーム')} />
      {afterHome}
      {visibleGroups(session.access).map((g) => {
        const on = activeGroup === g.key;
        const isOpen = opened.has(g.key);
        const color = on ? accent : '#3d4a56';
        return (
          <div key={g.key} style={{ borderRadius: 8 }}>
            <button
              type="button"
              className="menu-item-v"
              data-group={g.key}
              onClick={() => toggle(g.key)}
              aria-expanded={isOpen}
              style={{ display: 'flex', alignItems: 'center', gap: 9, width: '100%', textAlign: 'left', padding: '8px 10px', fontSize: 14, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer', background: 'transparent', border: 'none', borderRadius: 8, color, whiteSpace: 'nowrap' }}
            >
              <GroupIcon g={g} on={on} size={16} />
              <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis' }}>{g.label}</span>
              <Chevron open={isOpen} color="#9aa5b1" />
            </button>
            {isOpen && (
              <div style={{ padding: '0 2px 6px 2px' }}>
                {g.items.map((label) => (
                  <SubItem key={label} label={label} state={itemState(label, session)} active={label === active} accent={accent} indent onClick={() => onSelect(label)} />
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

/* ---------------- 折りたたみ：アイコン＋フライアウト ---------------- */
function CompactMenu({ accent, active, onSelect, afterHome }: Omit<Props, 'compact'>) {
  const session = useSession();
  const { open, pinned, enter, leave, click, close, root } = useMenuOpen();
  const activeGroup = groupOf(active)?.key;

  return (
    <div ref={root} style={{ display: 'flex', flexDirection: 'column', gap: 2, alignItems: 'stretch' }}>
      <HomeButton active={active === 'ホーム'} accent={accent} onClick={() => onSelect('ホーム')} compact />
      {afterHome}
      {visibleGroups(session.access).map((g) => {
        const on = activeGroup === g.key;
        const isOpen = open === g.key;
        const color = on ? accent : '#3d4a56';
        return (
          <div key={g.key} style={{ position: 'relative' }} onMouseEnter={() => enter(g.key)} onMouseLeave={leave}>
            <button
              type="button"
              className="menu-item-v"
              data-group={g.key}
              onClick={() => click(g.key)}
              aria-expanded={isOpen}
              aria-label={g.label}
              title={isOpen && pinned ? `${g.label}（もう一度押すと閉じます）` : `${g.label}（押すと開いたままにします）`}
              style={{ ...iconBtn, background: isOpen ? (pinned ? '#e3eaf1' : '#f4f6f8') : on ? '#eef2f6' : 'transparent', color }}
            >
              <GroupIcon g={g} on={on} size={18} />
              <RailLabel text={g.label} color={color} />
            </button>
            {isOpen && (
              <Flyout title={g.label}>
                {g.items.map((label) => (
                  <SubItem key={label} label={label} state={itemState(label, session)} active={label === active} accent={accent} onClick={() => { onSelect(label); close(); }} />
                ))}
              </Flyout>
            )}
          </div>
        );
      })}
    </div>
  );
}

/** 折りたたみ時のアイコンボタン（44×44） */
export const iconBtn: CSSProperties = { display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 3, width: 56, minHeight: 44, margin: '0 auto 5px', padding: '6px 2px 5px', border: 'none', borderRadius: 10, cursor: 'pointer', fontFamily: 'inherit', background: 'transparent' };

/** 折りたたみ時のアイコンの下に出す分類名（確認メモ #481）。「・」の後ろで折り返す */
export function RailLabel({ text, color }: { text: string; color: string }) {
  const parts = text.split('・');
  return (
    <span aria-hidden data-rail-label style={{ fontSize: 10.5, fontWeight: 700, lineHeight: 1.2, color, textAlign: 'center', wordBreak: 'keep-all', letterSpacing: '-.02em' }}>
      {parts.map((p, i) => <span key={i}>{p}{i < parts.length - 1 ? '・' : ''}{i < parts.length - 1 && <wbr />}</span>)}
    </span>
  );
}

/** 折りたたみ時に右へ出すメニュー（分類名の見出し＋項目） */
export function Flyout({ title, children }: { title: string; children: ReactNode }) {
  // 下のほうの分類は、項目が画面の下にはみ出さないように、はみ出す分だけ上へずらす
  const ref = useRef<HTMLDivElement>(null);
  const [up, setUp] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const zoom = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--app-zoom')) || 1;
    setUp(Math.max(0, Math.ceil((el.getBoundingClientRect().bottom + 8 - window.innerHeight) / zoom)));
  }, []);
  return (
    <div ref={ref} role="menu" data-flyout style={{ position: 'absolute', top: -up, left: 'calc(100% + 8px)', minWidth: 230, background: '#fff', border: '1px solid #dde4ea', borderRadius: 10, boxShadow: '0 12px 32px rgba(24,42,62,.16)', padding: 6, zIndex: 130 }}>
      <div style={{ padding: '5px 12px 6px', fontSize: 12, fontWeight: 800, color: '#8290a0', letterSpacing: '.03em', whiteSpace: 'nowrap' }}>{title}</div>
      {children}
    </div>
  );
}

/* ---------------- 部品 ---------------- */
function HomeButton({ active, accent, onClick, compact }: { active: boolean; accent: string; onClick: () => void; compact?: boolean }) {
  const color = active ? accent : '#3d4a56';
  const icon = <svg width={compact ? 20 : 17} height={compact ? 20 : 17} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" style={{ flex: 'none' }}><path d="M3 11l9-8 9 8" /><path d="M5 10v10h5v-6h4v6h5V10" /></svg>;
  if (compact) {
    return <button type="button" className="menu-item-v" data-menu="ホーム" onClick={onClick} aria-label="ホーム" title="ホーム" style={{ ...iconBtn, background: active ? '#eef2f6' : 'transparent' }}>{icon}<RailLabel text="ホーム" color={color} /></button>;
  }
  return (
    <button type="button" className="menu-item-v" data-menu="ホーム" onClick={onClick} style={{ display: 'flex', alignItems: 'center', gap: 9, width: '100%', textAlign: 'left', padding: '8px 10px', marginBottom: 2, fontSize: 14, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer', background: active ? '#eef2f6' : 'transparent', border: 'none', borderRadius: 8, color, whiteSpace: 'nowrap' }}>
      {icon}
      ホーム
    </button>
  );
}

export function SubItem({ label, active, accent, indent, onClick, state = {} }: { label: string; active: boolean; accent: string; indent?: boolean; onClick: () => void; state?: { disabled?: string; tag?: string } }) {
  const off = !!state.disabled;
  const style: CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    width: '100%',
    textAlign: 'left',
    padding: indent ? '7px 10px 7px 34px' : '8px 14px',
    fontSize: 14,
    fontFamily: 'inherit',
    cursor: off ? 'not-allowed' : 'pointer',
    background: active ? '#eef2f6' : 'transparent',
    border: 'none',
    borderRadius: 7,
    borderLeft: indent ? '3px solid ' + (active ? accent : 'transparent') : 'none',
    color: off ? '#b3bcc5' : active ? accent : '#3d4a56',
    fontWeight: active ? 700 : 500,
    whiteSpace: 'nowrap',
  };
  return (
    <button type="button" className="menu-sub" data-menu={label} onClick={off ? undefined : onClick} aria-disabled={off} title={state.disabled} style={style}>
      <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis' }}>{displayName(label)}</span>
      {off && <span style={{ fontSize: 12, fontWeight: 700, padding: '1px 6px', borderRadius: 8, background: '#f1f4f6', color: '#9aa5b1', flex: 'none' }}>利用不可</span>}
      {state.tag && <span style={{ fontSize: 12, fontWeight: 700, padding: '1px 6px', borderRadius: 8, background: '#fff7e6', color: '#b7791f', flex: 'none' }}>{state.tag}</span>}
    </button>
  );
}

/** 大メニューのアイコン（線画） */
/** 分類のアイコンを、ホームと同じ機能ごとの色（既存システムの上部のボタンの色）の角丸の塗りで囲む（枠の線はなし） */
export function GroupIcon({ g, on, size }: { g: MenuGroup; on: boolean; size: number }) {
  const c = GROUP_COLORS[g.key];
  if (!c) return <Icon kind={g.icon} color={on ? C.accent : '#3d4a56'} size={size - 2} />;
  return (
    <span data-group-icon={g.key} style={{ flex: 'none', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: size + 10, height: size + 10, borderRadius: 8, background: c.bg }}>
      <Icon kind={g.icon} color={c.ink} size={size} />
    </span>
  );
}

function Icon({ kind, color, size = 17 }: { kind: MenuGroup['icon']; color: string; size?: number }): ReactNode {
  const p = { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: color, strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, style: { flex: 'none' } };
  switch (kind) {
    case 'menu':
      // 献立：皿とスプーン
      return <svg {...p}><circle cx="11" cy="13" r="7" /><circle cx="11" cy="13" r="3.5" /><path d="M20 4v16M20 4c-1.5 1-2 2.5-2 4.5S19 11 20 11" /></svg>;
    case 'sum':
      return <svg {...p}><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M3 10h18M9 4v16" /></svg>;
    case 'print':
      return <svg {...p}><path d="M6 9V3h12v6" /><rect x="3" y="9" width="18" height="8" rx="2" /><path d="M6 14h12v7H6z" /></svg>;
    case 'order':
      // 発注・在庫：かご
      return <svg {...p}><path d="M3 9h18l-2 11H5z" /><path d="M8 9l3-6M16 9l-3-6" /><path d="M9 13v4M15 13v4" /></svg>;
    case 'master':
      return <svg {...p}><path d="M4 5a2 2 0 0 1 2-2h12v18H6a2 2 0 0 1-2-2z" /><path d="M8 7h6M8 11h6" /></svg>;
    case 'target':
      return <svg {...p}><circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="4" /><path d="M12 12l7-7" /></svg>;
    case 'baby':
      // 離乳食：哺乳びん
      return <svg {...p}><path d="M9 3h6M10 3v3M14 3v3" /><path d="M8 9a2 2 0 0 1 2-3h4a2 2 0 0 1 2 3v10a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2z" /><path d="M8 13h8" /></svg>;
    case 'suku':
      // すくすく：ふた葉
      return <svg {...p}><path d="M12 21v-9" /><path d="M12 12c0-4-3-6-7-6 0 4 3 6 7 6z" /><path d="M12 10c0-4 3-6 7-6 0 4-3 6-7 6z" /></svg>;
  }
}
