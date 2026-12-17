// 栄養計算の画面で共通に使う小さな部品：状態の印、型Aの本文、喫食者の切替、区分の切替、数値の文字。

import type { CSSProperties, ReactNode } from 'react';
import type { DayState } from '../../lib/types';
import { DAY_STATE_LABEL } from '../../lib/calc';
import { EATERS, SLOTS } from '../../lib/nutrients';
import { C, FONT } from '../../tokens';

/** 状態の印（設計書 5-2）。予定＝青の枠、実施＝赤の塗り、実施のみ＝赤の枠 */
export function StateMark({ state, small = false, style }: { state: DayState; small?: boolean; style?: CSSProperties }) {
  if (state === 'none') return null;
  const s: CSSProperties = {
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center', boxSizing: 'border-box', flex: 'none',
    height: small ? 18 : 22, padding: small ? '0 5px' : '0 8px', borderRadius: 5, fontSize: 12, fontWeight: 700, lineHeight: 1, whiteSpace: 'nowrap',
  };
  if (state === 'plan') Object.assign(s, { border: '1.5px solid ' + C.plan, color: C.plan, background: C.surface });
  if (state === 'actual') Object.assign(s, { border: '1.5px solid ' + C.actual, color: C.white, background: C.actual });
  if (state === 'actualOnly') Object.assign(s, { border: '1.5px solid ' + C.actual, color: C.actual, background: C.surface });
  return <span data-state={state} style={{ ...s, ...style }}>{DAY_STATE_LABEL[state]}</span>;
}

/** 型A の本文。高さを画面に固定し、表の中だけをスクロールさせる（設計書 4-3） */
export function PageA({ children, style, ...rest }: { children: ReactNode; style?: CSSProperties; [k: `data-${string}`]: unknown }) {
  return (
    <main className="page-a" {...rest} style={{ height: 'calc(100vh / var(--app-zoom, 1) - var(--app-top-h, 50px))', minHeight: 0, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', padding: '8px 12px 10px', gap: 8, minWidth: 0, ...style }}>
      {children}
    </main>
  );
}

/** 白い面の枠 */
export const panel: CSSProperties = { background: C.surface, border: '1px solid ' + C.line, borderRadius: 10, minWidth: 0, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' };

/** 区切りのボタン群（予定｜実施、可食量｜使用量 など） */
export function Seg<T extends string | number>({ items, value, onChange, color = C.accent, size = 'md', disabled, title }: { items: { value: T; label: ReactNode; title?: string }[]; value: T; onChange: (v: T) => void; color?: string; size?: 'sm' | 'md'; disabled?: boolean; title?: string }) {
  const h = size === 'sm' ? 26 : 30;
  return (
    <span role="group" title={title} style={{ display: 'inline-flex', border: '1px solid ' + C.inputLine, borderRadius: 7, overflow: 'hidden', flex: 'none', background: C.surface }}>
      {items.map((it, i) => {
        const on = it.value === value;
        return (
          <button key={String(it.value)} type="button" aria-pressed={on} title={it.title} disabled={disabled} onClick={() => onChange(it.value)}
            style={{ height: h, padding: size === 'sm' ? '0 9px' : '0 12px', border: 'none', borderLeft: i ? '1px solid ' + C.inputLine : 'none', background: on ? color : 'transparent', color: on ? C.white : C.text, fontSize: size === 'sm' ? 12 : 13, fontWeight: 700, cursor: disabled ? 'default' : 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap' }}>
            {it.label}
          </button>
        );
      })}
    </span>
  );
}

/** 喫食者の切替 */
export function EaterSeg({ value, onChange, size = 'sm' }: { value: number; onChange: (v: number) => void; size?: 'sm' | 'md' }) {
  return <Seg size={size} items={EATERS.map((n, i) => ({ value: i, label: n }))} value={value} onChange={onChange} />;
}

/** 時間区分の切替（0＝全区分） */
export function SlotSeg({ value, onChange, size = 'sm' }: { value: number; onChange: (v: number) => void; size?: 'sm' | 'md' }) {
  return <Seg size={size} items={[{ value: 0, label: '全区分' }, ...SLOTS.map((s) => ({ value: s.code as number, label: s.name }))]} value={value} onChange={onChange} />;
}

/** 小さな文字ボタン（道具の行） */
export function ToolBtn({ children, onClick, title, disabled, danger, primary, style, ...rest }: { children: ReactNode; onClick: () => void; title?: string; disabled?: boolean; danger?: boolean; primary?: boolean; style?: CSSProperties; [k: `data-${string}`]: unknown }) {
  const color = danger ? C.danger : primary ? C.white : C.text;
  return (
    <button type="button" {...rest} onClick={onClick} title={title} disabled={disabled}
      className={primary ? undefined : 'tool-btn'}
      style={{ height: 28, padding: '0 10px', borderRadius: 7, border: '1px solid ' + (primary ? C.accent : C.inputLine), background: primary ? C.accent : C.surface, color, fontSize: 13, fontWeight: 700, cursor: disabled ? 'default' : 'pointer', opacity: disabled ? 0.45 : 1, fontFamily: 'inherit', whiteSpace: 'nowrap', display: 'inline-flex', alignItems: 'center', gap: 4, flex: 'none', ...style }}>
      {children}
    </button>
  );
}

/** 面の見出し */
export function PanelHead({ title, children, style }: { title: ReactNode; children?: ReactNode; style?: CSSProperties }) {
  return (
    <div style={{ height: 34, flex: 'none', display: 'flex', alignItems: 'center', gap: 6, padding: '0 10px', borderBottom: '1px solid ' + C.lineSoft, background: C.surfaceSub, ...style }}>
      <span style={{ fontFamily: FONT.head, fontWeight: 700, fontSize: 14, marginRight: 4, whiteSpace: 'nowrap' }}>{title}</span>
      {children}
    </div>
  );
}

/** 表のセルの共通の形 */
export const th: CSSProperties = { position: 'sticky', top: 0, zIndex: 2, background: C.surfaceSub, borderBottom: '1px solid ' + C.line, fontSize: 12, fontWeight: 700, color: C.textSub, padding: '0 6px', height: 28, whiteSpace: 'nowrap', textAlign: 'left' };
export const td: CSSProperties = { borderBottom: '1px solid ' + C.lineSoft, fontSize: 13, padding: '0 6px', height: 27, whiteSpace: 'nowrap' };
export const numCell: CSSProperties = { ...td, textAlign: 'right', fontVariantNumeric: 'tabular-nums' };
