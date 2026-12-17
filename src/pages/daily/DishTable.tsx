// 日報の「献立と食数」の表（画面仕様 2-2）。
//   列：集計、時間区分、料理分類、コード、献立名、印、食数4区分、調理指示。主食は献立名の前に小さく「主」。
//   食数の見出しの下に、全行へ入れる欄を置く。0の食数は薄い灰色。行を選ぶと右の食品表がその献立へ送られる。

import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import type { DayDish, Quad, SlotCode } from '../../lib/types';
import { COURSES, EATERS, SLOTS, slotName } from '../../lib/nutrients';
import { QtyInput } from './QtyInput';
import { C } from '../../tokens';

const th: CSSProperties = { position: 'sticky', top: 0, zIndex: 2, background: C.surfaceSub, fontSize: 12, fontWeight: 700, color: C.textSub, padding: '0 4px', height: 26, whiteSpace: 'nowrap', textAlign: 'left' };
const th2: CSSProperties = { ...th, top: 26, height: 30, borderBottom: '1px solid ' + C.line };
const td: CSSProperties = { borderBottom: '1px solid ' + C.lineSoft, fontSize: 13, padding: '0 4px', height: 27, whiteSpace: 'nowrap' };

export interface DishMenuAction { kind: 'replace' | 'rename' | 'steps' | 'reload' | 'delete'; id: string }

export function DishTable({ dishes, selected, onSelect, readOnly, onChange, onBulkCount, onMove, onMenu, slotFilter }: {
  dishes: DayDish[]; selected: string | null; onSelect: (id: string) => void; readOnly: boolean;
  onChange: (id: string, patch: Partial<DayDish>, countEater?: number) => void;
  onBulkCount: (eater: number, v: number) => void;
  onMove: (id: string, dir: -1 | 1) => void;
  onMenu: (a: DishMenuAction) => void;
  slotFilter: number;
}) {
  const [menu, setMenu] = useState<{ id: string; x: number; y: number } | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!menu) return;
    const down = (e: MouseEvent) => { if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenu(null); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenu(null); };
    window.addEventListener('mousedown', down); window.addEventListener('keydown', key);
    return () => { window.removeEventListener('mousedown', down); window.removeEventListener('keydown', key); };
  }, [menu]);

  const rows = dishes.filter((d) => !slotFilter || d.slot === slotFilter);
  const subIds = new Set(dishes.filter((d) => d.substituteFor).map((d) => d.substituteFor!));

  return (
    <div data-grid-root style={{ position: 'relative' }}>
      <table data-dish-table style={{ borderCollapse: 'separate', borderSpacing: 0, width: '100%', tableLayout: 'fixed' }}>
        <colgroup>
          <col style={{ width: 30 }} /><col style={{ width: 56 }} /><col style={{ width: 72 }} /><col style={{ width: 48 }} /><col />
          <col style={{ width: 34 }} />{EATERS.map((e) => <col key={e} style={{ width: 44 }} />)}<col style={{ width: 28 }} /><col style={{ width: 46 }} />
        </colgroup>
        <thead>
          <tr>
            <th style={{ ...th, textAlign: 'center' }} title="集計に含める">集計</th>
            <th style={th}>区分</th><th style={th}>料理分類</th><th style={th}>コード</th><th style={th}>献立名</th>
            <th style={{ ...th, textAlign: 'center' }} title="アレルギー・代替">印</th>
            {EATERS.map((e) => <th key={e} style={{ ...th, textAlign: 'right' }}>{e}</th>)}
            <th style={{ ...th, textAlign: 'center' }} title="調理指示">指示</th><th style={th} />
          </tr>
          <tr>
            <th style={th2} colSpan={6}><span style={{ fontWeight: 400, fontSize: 12 }}>食数を全行へ</span></th>
            {EATERS.map((e, i) => (
              <th key={e} style={{ ...th2, padding: '0 2px' }}>
                <QtyInput value={NaN} display="" grid="dish-bulk" r={0} c={i} disabled={readOnly} ariaLabel={`${e}の食数を全行へ`} onCommit={(v) => onBulkCount(i, Math.round(v))} />
              </th>
            ))}
            <th style={th2} colSpan={2} />
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 && (
            <tr><td colSpan={12} style={{ ...td, height: 60, textAlign: 'center', color: C.textSub }}>献立がありません</td></tr>
          )}
          {rows.map((d, ri) => {
            const on = d.id === selected;
            const staple = d.course === '主食';
            return (
              <tr key={d.id} data-dish-row={d.code} aria-selected={on} onClick={() => onSelect(d.id)} style={{ cursor: 'pointer' }}>
                <td style={{ ...td, textAlign: 'center', background: on ? C.select : undefined }} onClick={(e) => e.stopPropagation()}>
                  <button type="button" role="checkbox" aria-checked={d.inTotal} aria-label="集計に含める" disabled={readOnly} onClick={() => onChange(d.id, { inTotal: !d.inTotal })}
                    style={{ width: 18, height: 18, borderRadius: 9, border: '1.5px solid ' + (d.inTotal ? C.accent : C.inputLine), background: d.inTotal ? C.accent : C.surface, color: C.white, fontSize: 11, lineHeight: '15px', padding: 0, cursor: readOnly ? 'default' : 'pointer' }}>{d.inTotal ? '✓' : ''}</button>
                </td>
                <td style={{ ...td, background: on ? C.select : undefined }} onClick={(e) => e.stopPropagation()}>
                  <select value={d.slot} disabled={readOnly} aria-label="時間区分" onChange={(e) => onChange(d.id, { slot: Number(e.target.value) as SlotCode })} style={{ width: '100%', height: 24, fontSize: 12, fontFamily: 'inherit', border: '1px solid transparent', background: 'transparent' }}>
                    {SLOTS.map((s) => <option key={s.code} value={s.code}>{s.name}</option>)}
                    {!SLOTS.some((s) => s.code === d.slot) && <option value={d.slot}>{slotName(d.slot)}</option>}
                  </select>
                </td>
                <td style={{ ...td, background: on ? C.select : undefined }} onClick={(e) => e.stopPropagation()}>
                  <select value={d.course ?? ''} disabled={readOnly} aria-label="料理分類" onChange={(e) => onChange(d.id, { course: e.target.value || undefined })} style={{ width: '100%', height: 24, fontSize: 12, fontFamily: 'inherit', border: '1px solid transparent', background: 'transparent' }}>
                    <option value="">－</option>
                    {COURSES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </td>
                <td style={{ ...td, color: C.textSub, fontVariantNumeric: 'tabular-nums', background: on ? C.select : undefined }}>{d.code}</td>
                <td style={{ ...td, overflow: 'hidden', textOverflow: 'ellipsis', background: on ? C.select : undefined }}>
                  <button type="button" data-dish-name className="cell-btn" onClick={(e) => { e.stopPropagation(); onSelect(d.id); const r = (e.currentTarget as HTMLElement).getBoundingClientRect(); setMenu({ id: d.id, x: r.left, y: r.bottom }); }}
                    style={{ border: 'none', background: 'transparent', padding: '2px 4px', borderRadius: 4, cursor: 'pointer', fontFamily: 'inherit', fontSize: 13, color: d.substituteFor ? C.substitute : C.text, maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', textAlign: 'left', fontWeight: on ? 700 : 400 }}>
                    {staple && <span style={{ fontSize: 10, color: C.accentDark, border: '1px solid ' + C.accentLine, borderRadius: 3, padding: '0 2px', marginRight: 4, verticalAlign: 1 }}>主</span>}
                    {d.name}
                  </button>
                </td>
                <td style={{ ...td, textAlign: 'center', background: on ? C.select : undefined }}>
                  {d.substituteFor && <span title="代替献立（1人あたりの1日計には足さない）" style={{ fontSize: 11, fontWeight: 700, color: C.substitute, background: C.substituteSoft, borderRadius: 3, padding: '1px 3px' }}>代替</span>}
                  {subIds.has(d.id) && <span title="アレルギーの代替献立あり" style={{ fontSize: 11, fontWeight: 700, color: C.allergy, background: C.allergySoft, borderRadius: 3, padding: '1px 3px' }}>ア</span>}
                </td>
                {d.count.map((c, e) => (
                  <td key={e} style={{ ...td, padding: '0 2px', background: on ? C.select : undefined }} onClick={(ev) => ev.stopPropagation()}>
                    <QtyInput value={c} display={String(c)} grid="dish-count" r={ri} c={e} disabled={readOnly} className={c === 0 ? 'qty-zero' : undefined} ariaLabel={`${d.name} ${EATERS[e]}の食数`}
                      onCommit={(v) => { const count = [...d.count] as Quad; count[e] = Math.max(0, Math.round(v)); onChange(d.id, { count }, e); }} />
                  </td>
                ))}
                <td style={{ ...td, textAlign: 'center', background: on ? C.select : undefined }} onClick={(e) => e.stopPropagation()}>
                  <button type="button" aria-label="調理指示" title={d.steps.length ? `調理指示 ${d.steps.length}件` : '調理指示'} onClick={() => onMenu({ kind: 'steps', id: d.id })}
                    style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: d.steps.length ? C.accent : '#b3bcc5', fontSize: 14, padding: 0 }}>✎</button>
                </td>
                <td style={{ ...td, background: on ? C.select : undefined, padding: 0 }} onClick={(e) => e.stopPropagation()}>
                  {!readOnly && (
                    <span style={{ display: 'inline-flex' }}>
                      <button type="button" aria-label="上へ" title="上へ" onClick={() => onMove(d.id, -1)} style={arrow}>↑</button>
                      <button type="button" aria-label="下へ" title="下へ" onClick={() => onMove(d.id, 1)} style={arrow}>↓</button>
                    </span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {menu && (() => {
        const d = dishes.find((x) => x.id === menu.id);
        if (!d) return null;
        const item = (kind: DishMenuAction['kind'], label: string, danger = false) => (
          <button key={kind} type="button" role="menuitem" disabled={readOnly && kind !== 'steps'} onClick={() => { setMenu(null); onMenu({ kind, id: d.id }); }}
            className="tool-btn" style={{ display: 'block', width: '100%', textAlign: 'left', border: 'none', background: 'transparent', padding: '7px 12px', fontSize: 13, fontFamily: 'inherit', cursor: 'pointer', color: danger ? C.danger : C.text, opacity: readOnly && kind !== 'steps' ? 0.4 : 1 }}>{label}</button>
        );
        return (
          <div ref={menuRef} role="menu" data-dish-menu style={{ position: 'fixed', left: menu.x, top: menu.y + 2, zIndex: 150, background: C.surface, border: '1px solid ' + C.line, borderRadius: 8, boxShadow: '0 8px 24px rgba(20,30,40,.16)', padding: '4px 0', minWidth: 230 }}>
            {item('replace', '別の献立に入れ替える')}
            {item('rename', '名前を変える・マスターに保存する')}
            {item('steps', '調理指示')}
            {item('reload', 'マスターを読み込む')}
            {item('delete', '削除', true)}
          </div>
        );
      })()}
    </div>
  );
}

const arrow: CSSProperties = { width: 20, height: 22, border: 'none', background: 'transparent', cursor: 'pointer', color: C.textSub, fontSize: 13, padding: 0 };
