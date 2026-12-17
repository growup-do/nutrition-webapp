// 日付と月を選ぶ小さな窓（画面仕様 12-4）。状態の印と祝日を出す。入力欄のない窓なので Esc と外側のクリックで閉じる。

import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { addMonths, daysOfMonth, dayOf, fmtYm, HOLIDAYS, weekday, ym } from '../../lib/today';
import { dayState } from '../../lib/calc';
import { useData } from '../../store/data';
import { C } from '../../tokens';

const WEEK = ['日', '月', '火', '水', '木', '金', '土'];

function usePopover() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('mousedown', down);
    window.addEventListener('keydown', key);
    return () => { window.removeEventListener('mousedown', down); window.removeEventListener('keydown', key); };
  }, [open]);
  return { open, setOpen, ref };
}

const iconBtn = { height: 30, minWidth: 30, padding: '0 6px', border: '1px solid ' + C.inputLine, borderRadius: 7, background: C.surface, cursor: 'pointer', fontFamily: 'inherit', fontSize: 13, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 4, color: C.text } as const;

export function CalIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
      <rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" />
    </svg>
  );
}

/** 1日を選ぶ。📅 のボタンと、状態の印付きの月のカレンダー */
export function DatePop({ value, onPick, label = '日付を選ぶ' }: { value: string; onPick: (iso: string) => void; label?: string }) {
  const { open, setOpen, ref } = usePopover();
  const [month, setMonth] = useState(ym(value));
  const { days } = useData();
  useEffect(() => { if (open) setMonth(ym(value)); }, [open, value]);
  const list = daysOfMonth(month);
  const lead = weekday(list[0]);
  return (
    <span ref={ref} style={{ position: 'relative', display: 'inline-flex' }}>
      <button type="button" aria-label={label} title={label} onClick={() => setOpen((o) => !o)} style={iconBtn} data-date-pop><CalIcon /></button>
      {open && (
        <div role="dialog" aria-label={label} style={{ position: 'absolute', top: 36, left: 0, zIndex: 120, background: C.surface, border: '1px solid ' + C.line, borderRadius: 10, boxShadow: '0 10px 30px rgba(20,30,40,.18)', padding: 10, width: 300 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
            <button type="button" aria-label="前の月" onClick={() => setMonth(addMonths(month, -1))} style={iconBtn}>◀</button>
            <b style={{ fontSize: 14 }}>{fmtYm(month)}</b>
            <button type="button" aria-label="次の月" onClick={() => setMonth(addMonths(month, 1))} style={iconBtn}>▶</button>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 2 }}>
            {WEEK.map((w, i) => <div key={w} style={{ textAlign: 'center', fontSize: 11, color: i === 0 ? C.holiday : i === 6 ? C.saturday : C.textSub }}>{w}</div>)}
            {Array.from({ length: lead }).map((_, i) => <div key={'b' + i} />)}
            {list.map((d) => {
              const st = dayState(days[d]);
              const wd = weekday(d);
              const off = wd === 0 || !!HOLIDAYS[d];
              const sel = d === value;
              return (
                <button key={d} type="button" data-day={d} title={HOLIDAYS[d]} onClick={() => { onPick(d); setOpen(false); }}
                  style={{ height: 36, border: sel ? '2px solid ' + C.accent : '1px solid ' + C.lineSoft, borderRadius: 6, background: off ? C.surfaceMute : C.surface, cursor: 'pointer', fontFamily: 'inherit', padding: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 1 }}>
                  <span style={{ fontSize: 12, fontWeight: sel ? 700 : 400, color: off ? C.holiday : wd === 6 ? C.saturday : C.text }}>{dayOf(d)}</span>
                  <StateDot state={st} />
                </button>
              );
            })}
          </div>
          <Legend style={{ marginTop: 8 }} />
        </div>
      )}
    </span>
  );
}

/** 状態の小さな印（カレンダーのマスに入れる）。色だけにせず、文字の頭を添える */
export function StateDot({ state }: { state: ReturnType<typeof dayState> }) {
  if (state === 'none') return <span style={{ height: 12 }} />;
  const s = state === 'plan' ? { border: '1.5px solid ' + C.plan, color: C.plan, background: C.surface }
    : state === 'actual' ? { border: '1.5px solid ' + C.actual, color: C.white, background: C.actual }
      : { border: '1.5px solid ' + C.actual, color: C.actual, background: C.surface };
  return <span aria-label={state === 'plan' ? '予定' : state === 'actual' ? '実施' : '実施のみ'} style={{ ...s, fontSize: 9, lineHeight: '10px', height: 12, padding: '0 3px', borderRadius: 3, fontWeight: 700, boxSizing: 'border-box' }}>{state === 'plan' ? '予' : state === 'actual' ? '実' : '実のみ'}</span>;
}

export function Legend({ style, extra }: { style?: React.CSSProperties; extra?: ReactNode }) {
  return (
    <div style={{ display: 'flex', gap: 10, alignItems: 'center', fontSize: 12, color: C.textSub, flexWrap: 'wrap', ...style }}>
      <span style={{ display: 'inline-flex', gap: 4, alignItems: 'center' }}><StateDot state="plan" />予定</span>
      <span style={{ display: 'inline-flex', gap: 4, alignItems: 'center' }}><StateDot state="actual" />実施</span>
      <span style={{ display: 'inline-flex', gap: 4, alignItems: 'center' }}><StateDot state="actualOnly" />実施のみ</span>
      {extra}
    </div>
  );
}

/** 月の見出し（押すと年の月の一覧。日報のある月を塗りで示す） */
export function MonthPop({ value, onPick, children }: { value: string; onPick: (yyyymm: string) => void; children: ReactNode }) {
  const { open, setOpen, ref } = usePopover();
  const { days } = useData();
  const year = Number(value.slice(0, 4));
  const [y, setY] = useState(year);
  useEffect(() => { if (open) setY(year); }, [open, year]);
  const has = new Set(Object.keys(days).map((d) => d.slice(0, 7)));
  return (
    <span ref={ref} style={{ position: 'relative', display: 'inline-flex' }}>
      <button type="button" data-month-pop onClick={() => setOpen((o) => !o)} style={{ border: 'none', background: 'none', cursor: 'pointer', fontFamily: 'inherit', padding: '0 4px', color: C.text, whiteSpace: 'nowrap' }}>{children}</button>
      {open && (
        <div role="dialog" aria-label="月を選ぶ" style={{ position: 'absolute', top: 34, left: 0, zIndex: 120, background: C.surface, border: '1px solid ' + C.line, borderRadius: 10, boxShadow: '0 10px 30px rgba(20,30,40,.18)', padding: 10, width: 252 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
            <button type="button" aria-label="前の年" onClick={() => setY(y - 1)} style={iconBtn}>◀</button>
            <b>{y}年</b>
            <button type="button" aria-label="次の年" onClick={() => setY(y + 1)} style={iconBtn}>▶</button>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 4 }}>
            {Array.from({ length: 12 }).map((_, i) => {
              const m = `${y}-${String(i + 1).padStart(2, '0')}`;
              const on = m === value;
              return (
                <button key={m} type="button" onClick={() => { onPick(m); setOpen(false); }}
                  style={{ height: 32, borderRadius: 6, border: on ? '2px solid ' + C.accent : '1px solid ' + C.line, background: has.has(m) ? C.accentSoft : C.surface, color: has.has(m) ? C.accentDark : C.text, fontWeight: has.has(m) ? 700 : 400, cursor: 'pointer', fontFamily: 'inherit' }}>{i + 1}月</button>
              );
            })}
          </div>
          <div style={{ fontSize: 12, color: C.textSub, marginTop: 6 }}>塗りの月は日報があります</div>
        </div>
      )}
    </span>
  );
}
