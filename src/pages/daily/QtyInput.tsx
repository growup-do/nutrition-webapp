// 表の数値の入力欄（設計書 5-3）。クリックで編集に入り全選択。Enter で下、Tab で右、↑↓で上下へ移る。
//   値は確定（Enter・Tab・フォーカスが外れる）したときに渡す。変換確定の Enter は無視する。
//   data-grid と data-r／data-c で、同じ表の中の移動先を探す。

import { useEffect, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';

function move(el: HTMLInputElement, dr: number, dc: number) {
  const grid = el.dataset.grid;
  const r = Number(el.dataset.r), c = Number(el.dataset.c);
  const root = el.closest('[data-grid-root]') ?? document;
  const all = [...root.querySelectorAll<HTMLInputElement>(`input[data-grid="${grid}"]:not(:disabled)`)];
  let target: HTMLInputElement | undefined;
  if (dr !== 0) {
    const same = all.filter((x) => Number(x.dataset.c) === c).sort((a, b) => Number(a.dataset.r) - Number(b.dataset.r));
    target = dr > 0 ? same.find((x) => Number(x.dataset.r) > r) : [...same].reverse().find((x) => Number(x.dataset.r) < r);
  } else {
    const row = all.filter((x) => Number(x.dataset.r) === r).sort((a, b) => Number(a.dataset.c) - Number(b.dataset.c));
    target = dc > 0 ? row.find((x) => Number(x.dataset.c) > c) : [...row].reverse().find((x) => Number(x.dataset.c) < c);
  }
  if (target) { target.focus(); target.select(); return true; }
  return false;
}

export function QtyInput({ value, display, onCommit, grid, r, c, disabled, className, title, ariaLabel }: {
  value: number; display: string; onCommit: (v: number, raw: string) => void; grid: string; r: number; c: number; disabled?: boolean; className?: string; title?: string; ariaLabel?: string;
}) {
  const [text, setText] = useState(display);
  const [editing, setEditing] = useState(false);
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { if (!editing) setText(display); }, [display, editing]);

  const commit = () => {
    setEditing(false);
    const raw = text.trim().replace(/[０-９．]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0));
    if (raw === display || raw === '') { setText(display); return; }
    const v = Number(raw);
    if (!Number.isFinite(v) || v < 0) { setText(display); return; }
    if (v === value && raw === String(value)) return;
    onCommit(v, raw);
  };
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.nativeEvent.isComposing || e.keyCode === 229) return;
    const el = e.currentTarget;
    if (e.key === 'Enter') { e.preventDefault(); commit(); if (!move(el, e.shiftKey ? -1 : 1, 0)) el.blur(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); commit(); move(el, 1, 0); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); commit(); move(el, -1, 0); }
    else if (e.key === 'Tab') { commit(); if (move(el, 0, e.shiftKey ? -1 : 1)) e.preventDefault(); }
    else if (e.key === 'Escape') { setText(display); setEditing(false); el.blur(); }
  };
  return (
    <input ref={ref} type="text" inputMode="decimal" className={'qty-input' + (className ? ' ' + className : '')} value={text} disabled={disabled} title={title} aria-label={ariaLabel}
      data-grid={grid} data-r={r} data-c={c}
      onFocus={(e) => { setEditing(true); e.currentTarget.select(); }}
      onChange={(e) => setText(e.target.value)} onBlur={commit} onKeyDown={onKey} />
  );
}
