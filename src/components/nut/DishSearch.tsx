// 献立の検索（画面仕様 12-1。モーダル 1080×660）。全画面で同じ部品を使う。
//   左：絞り込み（料理分類・選別、コードの範囲、含まれる食品）。中：一覧（検索、並び）。右：内容（材料、4区分の栄養価）。
//   複数選べる。入れ替えのときは1件だけ。↑↓で選び、Enterで決める（変換確定の Enter は除く）。

import { useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, KeyboardEvent, ReactNode } from 'react';
import { Modal } from '../Modal';
import { btn } from '../ui';
import type { Dish } from '../../lib/types';
import { addDays, fmtMd } from '../../lib/today';
import { dishNutri, fmt } from '../../lib/calc';
import { COURSES, EATERS, NUTRIENTS } from '../../lib/nutrients';
import { foodsMap, isDownloadDish, useData } from '../../store/data';
import { C } from '../../tokens';

type Sort = 'order' | 'use3' | 'use1' | 'energy';

/** 献立の使用回数と前に使った日（基準の日より前） */
export function useDishUsage(baseDate: string) {
  const { days } = useData();
  return useMemo(() => {
    const m = new Map<string, { n3: number; n1: number; last?: string; dates: string[] }>();
    const from3 = addDays(baseDate, -92), from1 = addDays(baseDate, -31);
    for (const [date, d] of Object.entries(days)) {
      const r = d.fixed || !d.plan ? d.actual ?? d.plan : d.plan;
      if (!r) continue;
      for (const dd of r.dishes) {
        const u = m.get(dd.code) ?? { n3: 0, n1: 0, dates: [] };
        if (date >= from3 && date <= baseDate) u.n3++;
        if (date >= from1 && date <= baseDate) u.n1++;
        if (date < baseDate && (!u.last || date > u.last)) u.last = date;
        u.dates.push(date);
        m.set(dd.code, u);
      }
    }
    return m;
  }, [days, baseDate]);
}

export function DishSearch({ open, onClose, onPick, baseDate, single = false, initialCourse, title, head }: {
  open: boolean; onClose: () => void; onPick: (dishes: Dish[]) => void; baseDate: string; single?: boolean; initialCourse?: string; title?: string; head?: ReactNode;
}) {
  const { dishes, foods } = useData();
  const fm = foodsMap(foods);
  const usage = useDishUsage(baseDate);
  const [q, setQ] = useState('');
  const [course, setCourse] = useState<string>('');
  const [range, setRange] = useState<'all' | 'user' | 'download'>('all');
  const [food, setFood] = useState('');
  const [sort, setSort] = useState<Sort>('order');
  const [cursor, setCursor] = useState(0);
  const [picked, setPicked] = useState<string[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    setQ(''); setPicked([]); setCursor(0); setFood(''); setRange('all'); setSort('order');
    setCourse(initialCourse ?? '');
    window.setTimeout(() => inputRef.current?.focus(), 30);
  }, [open, initialCourse]);

  const list = useMemo(() => {
    const kw = q.trim().toLowerCase();
    let l = dishes.filter((d) => !d.hidden);
    if (course) l = l.filter((d) => d.tags[0] === course);
    if (range === 'user') l = l.filter((d) => !isDownloadDish(d.code));
    if (range === 'download') l = l.filter((d) => isDownloadDish(d.code));
    if (food.trim()) {
      const fk = food.trim();
      l = l.filter((d) => d.items.some((it) => { const f = fm.get(it.food); return f && (f.name.includes(fk) || f.kana.includes(fk) || f.code.startsWith(fk)); }));
    }
    if (kw) l = l.filter((d) => d.name.toLowerCase().includes(kw) || d.kana.includes(kw) || d.code.startsWith(kw));
    const en = (d: Dish) => dishNutri({ items: d.items, count: [1, 1, 1, 1] }, 0, fm)[0];
    if (sort === 'use3') l = [...l].sort((a, b) => (usage.get(b.code)?.n3 ?? 0) - (usage.get(a.code)?.n3 ?? 0));
    if (sort === 'use1') l = [...l].sort((a, b) => (usage.get(b.code)?.n1 ?? 0) - (usage.get(a.code)?.n1 ?? 0));
    if (sort === 'energy') l = [...l].sort((a, b) => en(b) - en(a));
    return l;
  }, [dishes, q, course, range, food, sort, usage, fm]);

  useEffect(() => { setCursor(0); }, [q, course, range, food, sort]);
  useEffect(() => {
    const el = listRef.current?.querySelector<HTMLElement>(`[data-i="${cursor}"]`);
    el?.scrollIntoView({ block: 'nearest' });
  }, [cursor]);

  const cur = list[cursor];
  const toggle = (code: string) => {
    if (single) { setPicked([code]); return; }
    setPicked((p) => (p.includes(code) ? p.filter((c) => c !== code) : [...p, code]));
  };
  const commit = (codes = picked) => {
    const ds = codes.map((c) => dishes.find((d) => d.code === c)!).filter(Boolean);
    if (!ds.length) return;
    onPick(ds);
  };
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.nativeEvent.isComposing || e.keyCode === 229) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); setCursor((c) => Math.min(list.length - 1, c + 1)); }
    if (e.key === 'ArrowUp') { e.preventDefault(); setCursor((c) => Math.max(0, c - 1)); }
    if (e.key === 'Enter' && cur) {
      e.preventDefault();
      if (single || picked.length === 0) commit([cur.code]);
      else commit();
    }
    if (e.key === ' ' && e.shiftKey && cur) { e.preventDefault(); toggle(cur.code); }
  };

  const recent = (code: string) => {
    const last = usage.get(code)?.last;
    if (!last) return null;
    return last >= addDays(baseDate, -7) ? last : null;
  };

  const label: CSSProperties = { fontSize: 12, fontWeight: 700, color: C.textSub, margin: '10px 0 4px' };
  return (
    <Modal open={open} onClose={onClose} width={1080} title={title ?? (single ? '献立を選ぶ' : '献立を追加')}>
      {head && <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10, fontSize: 13 }}>{head}</div>}
      <div data-dish-search style={{ display: 'grid', gridTemplateColumns: '200px 1fr 330px', gap: 12, height: 520 }}>
        <div style={{ overflow: 'auto', paddingRight: 4 }}>
          <div style={{ ...label, marginTop: 0 }}>料理分類</div>
          {['', ...COURSES].map((c) => (
            <label key={c || 'all'} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, padding: '3px 0', cursor: 'pointer' }}>
              <input type="radio" name="dish-course" checked={course === c} onChange={() => setCourse(c)} />{c || 'すべて'}
            </label>
          ))}
          <div style={label}>コードの範囲</div>
          <select value={range} onChange={(e) => setRange(e.target.value as typeof range)} style={{ width: '100%', height: 30, fontFamily: 'inherit', fontSize: 13 }}>
            <option value="all">すべて</option>
            <option value="user">00001〜89999（園の献立）</option>
            <option value="download">90000〜（ダウンロード献立）</option>
          </select>
          <div style={label}>含まれる食品</div>
          <input value={food} onChange={(e) => setFood(e.target.value)} placeholder="例：にんじん" style={{ width: '100%', boxSizing: 'border-box', height: 30, padding: '0 8px', border: '1px solid ' + C.inputLine, borderRadius: 6, fontFamily: 'inherit', fontSize: 13 }} />
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', minHeight: 0, border: '1px solid ' + C.line, borderRadius: 8 }}>
          <div style={{ display: 'flex', gap: 8, padding: 8, borderBottom: '1px solid ' + C.lineSoft }}>
            <input ref={inputRef} data-dish-q value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={onKey} placeholder="名前・フリガナ・コード" style={{ flex: 1, height: 32, padding: '0 10px', border: '1px solid ' + C.inputLine, borderRadius: 6, fontFamily: 'inherit', fontSize: 14 }} />
            <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} style={{ height: 32, fontFamily: 'inherit', fontSize: 13 }}>
              <option value="order">登録順</option>
              <option value="use3">よく使う順（3か月）</option>
              <option value="use1">よく使う順（1か月）</option>
              <option value="energy">エネルギーの多い順</option>
            </select>
          </div>
          <div ref={listRef} style={{ flex: 1, overflow: 'auto' }}>
            {list.length === 0 && <div style={{ padding: 24, textAlign: 'center', color: C.textSub, fontSize: 13 }}>当てはまる献立がありません</div>}
            {list.map((d, i) => {
              const on = picked.includes(d.code);
              const r = recent(d.code);
              return (
                <div key={d.code} data-i={i} data-code={d.code} onClick={() => { setCursor(i); toggle(d.code); }} onDoubleClick={() => commit([d.code])}
                  style={{ display: 'grid', gridTemplateColumns: '22px 52px 1fr auto', alignItems: 'center', gap: 6, padding: '0 10px', height: 34, borderBottom: '1px solid ' + C.lineSoft, background: i === cursor ? C.select : on ? C.accentSoft : undefined, cursor: 'pointer', fontSize: 13 }}>
                  <input type={single ? 'radio' : 'checkbox'} readOnly checked={on} tabIndex={-1} />
                  <span style={{ color: C.textSub, fontVariantNumeric: 'tabular-nums' }}>{d.code}</span>
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {d.name}<span style={{ color: C.textSub, fontSize: 12, marginLeft: 6 }}>{d.tags.filter(Boolean).join('・')}</span>
                  </span>
                  <span style={{ fontSize: 12, color: C.textSub, whiteSpace: 'nowrap' }}>
                    {r && <span style={{ color: C.warn, background: C.warnSoft, borderRadius: 4, padding: '1px 5px', marginRight: 6 }}>{fmtMd(r)}に使用</span>}
                    {usage.get(d.code)?.n3 ?? 0}回
                  </span>
                </div>
              );
            })}
          </div>
        </div>
        <div style={{ overflow: 'auto', border: '1px solid ' + C.line, borderRadius: 8, padding: 10 }}>
          {cur ? (
            <>
              <div style={{ fontWeight: 700, fontSize: 15 }}>{cur.name}</div>
              <div style={{ fontSize: 12, color: C.textSub, marginBottom: 8 }}>{cur.code}{isDownloadDish(cur.code) ? '　ダウンロード献立' : ''}</div>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
                <thead><tr><th style={{ textAlign: 'left', color: C.textSub, fontWeight: 700 }}>材料</th>{EATERS.map((e) => <th key={e} style={{ textAlign: 'right', color: C.textSub, fontWeight: 700 }}>{e}</th>)}</tr></thead>
                <tbody>
                  {cur.items.map((it, i) => (
                    <tr key={i}><td style={{ padding: '2px 0', maxWidth: 120, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{fm.get(it.food)?.name ?? it.food}</td>{it.edible.map((v, e) => <td key={e} style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{v}</td>)}</tr>
                  ))}
                </tbody>
              </table>
              <div style={{ fontSize: 12, fontWeight: 700, color: C.textSub, margin: '10px 0 4px' }}>栄養価（1人あたり）</div>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
                <thead><tr><th />{EATERS.map((e) => <th key={e} style={{ textAlign: 'right', color: C.textSub }}>{e}</th>)}</tr></thead>
                <tbody>
                  {[0, 1, 2, 12].map((k) => (
                    <tr key={k}><td style={{ padding: '2px 0' }}>{NUTRIENTS[k].short}</td>{[0, 1, 2, 3].map((e) => <td key={e} style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{fmt(dishNutri({ items: cur.items, count: [1, 1, 1, 1] }, e, fm)[k], NUTRIENTS[k].digits)}</td>)}</tr>
                  ))}
                </tbody>
              </table>
            </>
          ) : <div style={{ color: C.textSub, fontSize: 13 }}>献立を選ぶと内容が出ます</div>}
        </div>
      </div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
        <button type="button" onClick={onClose} style={btn(C.textSub)}>キャンセル</button>
        <button type="button" data-dish-commit disabled={!picked.length} onClick={() => commit()} style={{ ...btn(C.accent, true), opacity: picked.length ? 1 : 0.5 }}>
          {single ? '入れ替える' : `${picked.length}件を追加する`}
        </button>
      </div>
    </Modal>
  );
}
