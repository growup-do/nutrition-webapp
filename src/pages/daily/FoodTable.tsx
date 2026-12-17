// 日報の「食品と分量」の表（画面仕様 2-3）。
//   献立名を見出し行にして、その下に食品を並べる。［可食量｜使用量］は表全体で切り替える。
//   比率がONのとき、未満児に入れるとほかの3つが自動で入り、アクセント色で1.5秒示す。

import { Fragment, useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import type { DayDish, Quad } from '../../lib/types';
import type { FoodMap } from '../../lib/calc';
import { autoFill, edibleFromUsage, fmt, isIntegerInput, roundTo, totalEdible, totalUsage, usage } from '../../lib/calc';
import { EATERS } from '../../lib/nutrients';
import { QtyInput } from './QtyInput';
import { C } from '../../tokens';

const th: CSSProperties = { position: 'sticky', top: 0, zIndex: 2, background: C.surfaceSub, fontSize: 12, fontWeight: 700, color: C.textSub, padding: '0 4px', height: 26, whiteSpace: 'nowrap', textAlign: 'left' };
const th2: CSSProperties = { ...th, top: 26, height: 30, borderBottom: '1px solid ' + C.line, fontWeight: 400 };
const td: CSSProperties = { borderBottom: '1px solid ' + C.lineSoft, fontSize: 13, padding: '0 4px', height: 27, whiteSpace: 'nowrap' };

export function FoodTable({ dishes, foods, selectedDish, selectedFood, onSelectFood, onSelectDish, readOnly, view, ratio, ratioOn, onEdible, onDelete, onRatioClick, slotFilter }: {
  dishes: DayDish[]; foods: FoodMap; selectedDish: string | null; selectedFood: string | null;
  onSelectFood: (key: string) => void; onSelectDish: (id: string) => void; readOnly: boolean; view: 'edible' | 'usage';
  ratio: readonly number[]; ratioOn: boolean;
  onEdible: (dishId: string, idx: number, edible: Quad) => void;
  onDelete: (dishId: string, idx: number) => void;
  onRatioClick: () => void;
  slotFilter: number;
}) {
  const [flash, setFlash] = useState<Set<string>>(new Set());
  const timer = useRef<number | undefined>(undefined);
  const scrollRef = useRef<HTMLDivElement>(null);

  // 献立を選ぶと、その見出しの位置へ送る
  useEffect(() => {
    if (!selectedDish) return;
    const root = scrollRef.current?.closest('[data-food-scroll]') as HTMLElement | null;
    const row = scrollRef.current?.querySelector<HTMLElement>(`[data-food-dish="${selectedDish}"]`);
    if (root && row) {
      const head = 56;
      const top = row.offsetTop - head;
      if (top < root.scrollTop || top > root.scrollTop + root.clientHeight - 80) root.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
    }
  }, [selectedDish]);

  const commit = (d: DayDish, idx: number, e: number, v: number, raw: string) => {
    const it = d.items[idx];
    const f = foods.get(it.food);
    const waste = f?.waste ?? 0;
    const edibleV = view === 'usage' ? roundTo(edibleFromUsage(v, waste), 2) : v;
    let next = [...it.edible] as Quad;
    const keys: string[] = [];
    if (ratioOn && e === 0) {
      const integer = view === 'edible' && isIntegerInput(raw);
      next = autoFill(edibleV, 0, ratio, integer);
      // 食数が0の喫食者はもとの値のまま
      for (let k = 1; k < 4; k++) {
        if (d.count[k] === 0) next[k] = it.edible[k];
        else if (next[k] !== it.edible[k]) keys.push(`${d.id}:${idx}:${k}`);
      }
      next[0] = edibleV;
    } else next[e] = edibleV;
    onEdible(d.id, idx, next);
    if (keys.length) {
      setFlash(new Set(keys));
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setFlash(new Set()), 1600);
    }
  };

  const rows = dishes.filter((d) => !slotFilter || d.slot === slotFilter);
  let r = 0;
  return (
    <div ref={scrollRef} data-grid-root>
      <table data-food-table style={{ borderCollapse: 'separate', borderSpacing: 0, width: '100%', tableLayout: 'fixed' }}>
        <colgroup>
          <col style={{ width: 54 }} /><col /><col style={{ width: 26 }} />
          {EATERS.map((e) => <col key={e} style={{ width: 62 }} />)}
          <col style={{ width: 56 }} /><col style={{ width: 92 }} /><col style={{ width: 28 }} />
        </colgroup>
        <thead>
          <tr>
            <th style={th}>コード</th><th style={th}>食品名</th><th style={{ ...th, textAlign: 'center' }} title="アレルギー">⚠</th>
            {EATERS.map((e) => <th key={e} style={{ ...th, textAlign: 'right' }}>{e}</th>)}
            <th style={{ ...th, textAlign: 'right' }}>廃棄率</th>
            <th style={{ ...th, textAlign: 'right' }}>{view === 'edible' ? '総可食量' : '総使用量'}</th><th style={th} />
          </tr>
          <tr>
            <th style={th2} colSpan={3}>
              <span style={{ fontSize: 12 }}>{view === 'edible' ? '1人あたりの可食量（g）' : '1人あたりの使用量（g）'}</span>
            </th>
            {ratio.map((v, i) => (
              <th key={i} style={{ ...th2, textAlign: 'right' }}>
                <button type="button" data-ratio={i} onClick={onRatioClick} title="比率を直す" className="cell-btn"
                  style={{ border: 'none', background: 'transparent', cursor: 'pointer', fontFamily: 'inherit', fontSize: 12, color: ratioOn ? C.accentDark : C.textSub, padding: '2px 4px', borderRadius: 4, fontVariantNumeric: 'tabular-nums' }}>
                  ×{v.toFixed(2)}
                </button>
              </th>
            ))}
            <th style={th2} colSpan={3} />
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 && <tr><td colSpan={10} style={{ ...td, height: 60, textAlign: 'center', color: C.textSub }}>献立がありません</td></tr>}
          {rows.map((d) => (
            renderGroup(d)
          ))}
        </tbody>
      </table>
    </div>
  );

  function renderGroup(d: DayDish) {
    const on = d.id === selectedDish;
    return (
      <Fragment key={d.id}>
        <tr data-food-dish={d.id} onClick={() => onSelectDish(d.id)} style={{ cursor: 'pointer' }}>
          <td colSpan={10} style={{ ...td, height: 26, background: on ? C.accentSoft : C.surfaceMute, fontWeight: 700, fontSize: 12, color: on ? C.accentDark : C.textSub }}>
            {d.name}<span style={{ fontWeight: 400, marginLeft: 8 }}>食数 {d.count.join('・')}</span>
          </td>
        </tr>
        {d.items.length === 0 && <tr><td colSpan={10} style={{ ...td, color: C.textSub, fontSize: 12 }}>食品がありません</td></tr>}
        {d.items.map((it, idx) => {
          const f = foods.get(it.food);
          const waste = f?.waste ?? 0;
          const key = `${d.id}:${idx}`;
          const sel = key === selectedFood;
          const rr = r++;
          const shown = (v: number) => (view === 'edible' ? v : roundTo(usage(v, waste), 2));
          const total = view === 'edible' ? totalEdible(it.edible, d.count) : totalUsage(it.edible, d.count, waste);
          return (
            <tr key={key} data-food-row={it.food} onClick={() => onSelectFood(key)} style={{ cursor: 'pointer' }}>
              <td style={{ ...td, color: C.textSub, fontVariantNumeric: 'tabular-nums', background: sel ? C.select : undefined }}>{it.food}</td>
              <td style={{ ...td, overflow: 'hidden', textOverflow: 'ellipsis', background: sel ? C.select : undefined }} title={f?.name}>{f?.name ?? '（マスターにない食品）'}</td>
              <td style={{ ...td, background: sel ? C.select : undefined }} />
              {it.edible.map((v, e) => {
                const zeroCount = d.count[e] === 0;
                const val = shown(v);
                return (
                  <td key={e} style={{ ...td, padding: '0 2px', background: sel ? C.select : undefined }} onClick={(ev) => ev.stopPropagation()}>
                    <QtyInput value={val} display={fmtQty(val)} grid="food" r={rr} c={e} disabled={readOnly}
                      className={(flash.has(`${key}:${e}`) ? 'autofilled' : '') + (zeroCount || v === 0 ? ' qty-zero' : '')}
                      ariaLabel={`${f?.name ?? it.food} ${EATERS[e]}`}
                      onCommit={(nv, raw) => commit(d, idx, e, nv, raw)} />
                  </td>
                );
              })}
              <td style={{ ...td, textAlign: 'right', color: C.textSub, background: sel ? C.select : undefined }}>{waste}%</td>
              <td data-total style={{ ...td, textAlign: 'right', fontVariantNumeric: 'tabular-nums', background: sel ? C.select : undefined }}>{fmt(total, 2)}</td>
              <td style={{ ...td, padding: 0, textAlign: 'center', background: sel ? C.select : undefined }} onClick={(ev) => ev.stopPropagation()}>
                {!readOnly && <button type="button" aria-label={`${f?.name ?? it.food}を削除`} title="削除" onClick={() => onDelete(d.id, idx)} style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: '#9aa5b1', fontSize: 14 }}>×</button>}
              </td>
            </tr>
          );
        })}
      </Fragment>
    );
  }
}

/** 分量の表示：小数は2桁まで、末尾の0は出さない */
export function fmtQty(v: number) {
  const r = roundTo(v, 2);
  return String(r);
}
