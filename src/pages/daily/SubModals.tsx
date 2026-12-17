// 日報の子画面（画面仕様 2章「子画面」と、操作行・栄養価の小さな窓）。
//   どれも入力のあるモーダルなので、Esc と外側のクリックでは閉じない。

import { useEffect, useMemo, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { Modal } from '../../components/Modal';
import { btn, input, numInput } from '../../components/ui';
import type { DayDish, DayReport, Dish, Quad, SlotCode, TargetCell, TargetSet } from '../../lib/types';
import type { CalcSettings } from '../../store/data';
import type { FoodMap } from '../../lib/calc';
import { convertByFactor, convertByRatio, dishNutri, fmt, FACTOR_MAX, FACTOR_MIN, roundTo, totalUsage, usage } from '../../lib/calc';
import { EATERS, NUTRIENTS, SLOTS, slotName } from '../../lib/nutrients';
import type { DishSet } from '../../data/sets';
import { C } from '../../tokens';

const row: CSSProperties = { display: 'flex', alignItems: 'center', gap: 10 };
const small: CSSProperties = { ...input, padding: '6px 8px', height: 32 };
const smallNum: CSSProperties = { ...numInput, padding: '6px 8px', height: 32 };
const tableTh: CSSProperties = { textAlign: 'left', fontSize: 12, color: C.textSub, fontWeight: 700, padding: '6px 8px', borderBottom: '1px solid ' + C.line, background: C.surfaceSub, position: 'sticky', top: 0 };
const tableTd: CSSProperties = { fontSize: 13, padding: '5px 8px', borderBottom: '1px solid ' + C.lineSoft };

function Foot({ onCancel, onOk, okLabel, disabled, danger, extra }: { onCancel: () => void; onOk?: () => void; okLabel?: string; disabled?: boolean; danger?: boolean; extra?: ReactNode }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16, alignItems: 'center' }}>
      {extra && <div style={{ marginRight: 'auto' }}>{extra}</div>}
      <button type="button" onClick={onCancel} style={btn(C.textSub)}>{onOk ? 'キャンセル' : '閉じる'}</button>
      {onOk && <button type="button" data-ok onClick={onOk} disabled={disabled} style={{ ...btn(danger ? C.danger : C.accent, true), opacity: disabled ? 0.5 : 1 }}>{okLabel}</button>}
    </div>
  );
}

const num = (s: string) => { const v = Number(s.replace(/[０-９．]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))); return Number.isFinite(v) ? v : NaN; };

/* ── 天気と気温 ───────────────────────── */
export const WEATHERS = ['はれ', 'くもり', 'あめ', 'ゆき', 'はれのちくもり', 'くもりのちあめ'];
export function WeatherModal({ open, value, onClose, onOk }: { open: boolean; value: { weather?: string; temp?: number }; onClose: () => void; onOk: (w: string | undefined, t: number | undefined) => void }) {
  const [w, setW] = useState('');
  const [t, setT] = useState('');
  useEffect(() => { if (open) { setW(value.weather ?? ''); setT(value.temp === undefined ? '' : String(value.temp)); } }, [open, value.weather, value.temp]);
  return (
    <Modal open={open} onClose={onClose} width={380} title="天気と気温">
      <div style={{ display: 'grid', gap: 12 }}>
        <label style={row}><span style={{ width: 48, fontSize: 13 }}>天気</span>
          <select value={w} onChange={(e) => setW(e.target.value)} style={small}><option value="">－</option>{WEATHERS.map((x) => <option key={x}>{x}</option>)}</select>
        </label>
        <label style={row}><span style={{ width: 48, fontSize: 13 }}>気温</span>
          <input value={t} onChange={(e) => setT(e.target.value)} inputMode="decimal" style={{ ...smallNum, width: 90 }} /><span>℃</span>
        </label>
      </div>
      <Foot onCancel={onClose} okLabel="決定" onOk={() => onOk(w || undefined, t.trim() === '' || Number.isNaN(num(t)) ? undefined : num(t))} />
    </Modal>
  );
}

/* ── 食数をまとめて変更 ───────────────────────── */
export function CountBulkModal({ open, onClose, onOk, dishes }: { open: boolean; onClose: () => void; onOk: (slots: number[], counts: (number | null)[]) => void; dishes: DayDish[] }) {
  const used = [...new Set(dishes.map((d) => d.slot))].sort();
  const [slots, setSlots] = useState<number[]>([]);
  const [vals, setVals] = useState(['', '', '', '']);
  useEffect(() => { if (open) { setSlots(used); setVals(['', '', '', '']); } }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const counts = vals.map((v) => (v.trim() === '' || Number.isNaN(num(v)) ? null : Math.max(0, Math.round(num(v)))));
  return (
    <Modal open={open} onClose={onClose} width={520} title="食数をまとめて変更">
      <div style={{ fontSize: 13, fontWeight: 700, color: C.textSub, marginBottom: 6 }}>時間区分</div>
      <div style={{ ...row, marginBottom: 14 }}>
        {used.map((s) => (
          <label key={s} style={{ ...row, gap: 4, fontSize: 14 }}>
            <input type="checkbox" checked={slots.includes(s)} onChange={() => setSlots((x) => (x.includes(s) ? x.filter((y) => y !== s) : [...x, s]))} />{slotName(s)}
          </label>
        ))}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10 }}>
        {EATERS.map((e, i) => (
          <label key={e} style={{ fontSize: 13 }}>{e}
            <input value={vals[i]} inputMode="numeric" placeholder="変えない" onChange={(ev) => setVals((v) => v.map((x, k) => (k === i ? ev.target.value : x)))} style={{ ...smallNum, marginTop: 4 }} />
          </label>
        ))}
      </div>
      <Foot onCancel={onClose} okLabel="変更する" disabled={!slots.length || counts.every((c) => c === null)} onOk={() => onOk(slots, counts)} />
    </Modal>
  );
}

/* ── 献立を保存（3択） ───────────────────────── */
export type SaveDishMode = 'rename' | 'overwrite' | 'new';
export function SaveDishModal({ open, onClose, dish, master, foods, onOk, nextCode, canOverwrite }: {
  open: boolean; onClose: () => void; dish: DayDish | null; master: Dish | undefined; foods: FoodMap; nextCode: string; canOverwrite: boolean;
  onOk: (mode: SaveDishMode, name: string) => void;
}) {
  const [mode, setMode] = useState<SaveDishMode>('rename');
  const [name, setName] = useState('');
  useEffect(() => { if (open && dish) { setMode('rename'); setName(dish.name); } }, [open, dish]);
  if (!dish) return null;
  const opt = (v: SaveDishMode, label: string, sub: string, disabled = false) => (
    <label style={{ display: 'flex', gap: 8, padding: '8px 10px', border: '1px solid ' + (mode === v ? C.accent : C.line), borderRadius: 8, background: mode === v ? C.accentSoft : C.surface, cursor: disabled ? 'default' : 'pointer', opacity: disabled ? 0.5 : 1 }}>
      <input type="radio" name="save-dish" checked={mode === v} disabled={disabled} onChange={() => setMode(v)} />
      <span><b style={{ fontSize: 14 }}>{label}</b><br /><span style={{ fontSize: 12, color: C.textSub }}>{sub}</span></span>
    </label>
  );
  return (
    <Modal open={open} onClose={onClose} width={860} title="献立を保存">
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
        <div style={{ display: 'grid', gap: 8, alignContent: 'start' }}>
          <label style={{ fontSize: 13 }}>献立名<input data-dish-name-input value={name} onChange={(e) => setName(e.target.value)} style={{ ...small, marginTop: 4 }} /></label>
          {opt('rename', 'この日だけ名前を変える', 'マスターは変えません')}
          {opt('overwrite', '献立マスターを上書きする', `${dish.code} を今の材料と分量で書き換えます`, !canOverwrite)}
          {opt('new', '新しい献立として保存する', `${nextCode} として登録します`)}
        </div>
        <div>
          <div style={{ fontSize: 13, fontWeight: 700, color: C.textSub, marginBottom: 4 }}>今のマスターの内容{master ? `（${master.code} ${master.name}）` : ''}</div>
          <div style={{ maxHeight: 300, overflow: 'auto', border: '1px solid ' + C.line, borderRadius: 8 }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead><tr><th style={tableTh}>食品</th>{EATERS.map((e) => <th key={e} style={{ ...tableTh, textAlign: 'right' }}>{e}</th>)}</tr></thead>
              <tbody>
                {(master?.items ?? []).map((it, i) => {
                  const now = dish.items.find((x) => x.food === it.food);
                  return (
                    <tr key={i}>
                      <td style={tableTd}>{foods.get(it.food)?.name ?? it.food}</td>
                      {it.edible.map((v, e) => <td key={e} style={{ ...tableTd, textAlign: 'right', color: now && now.edible[e] !== v ? C.short : undefined, fontWeight: now && now.edible[e] !== v ? 700 : 400 }}>{v}</td>)}
                    </tr>
                  );
                })}
                {!master && <tr><td colSpan={5} style={{ ...tableTd, color: C.textSub }}>マスターにない献立です</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      </div>
      <Foot onCancel={onClose} okLabel="保存する" disabled={!name.trim()} onOk={() => onOk(mode, name.trim())} />
    </Modal>
  );
}

/* ── 調理指示 ───────────────────────── */
export function StepsModal({ open, onClose, dish, foods, readOnly, onOk }: { open: boolean; onClose: () => void; dish: DayDish | null; foods: FoodMap; readOnly: boolean; onOk: (prep: string[], steps: string[]) => void }) {
  const [prep, setPrep] = useState<string[]>([]);
  const [steps, setSteps] = useState<string[]>([]);
  useEffect(() => { if (open && dish) { setPrep(dish.items.map((it) => it.prep ?? '')); setSteps(dish.steps.length ? [...dish.steps] : ['']); } }, [open, dish]);
  if (!dish) return null;
  return (
    <Modal open={open} onClose={onClose} width={860} title={`調理指示　${dish.name}`}>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, maxHeight: 440, overflow: 'auto' }}>
        <div>
          <div style={{ fontSize: 13, fontWeight: 700, color: C.textSub, marginBottom: 6 }}>食品ごとの下処理</div>
          {dish.items.map((it, i) => (
            <label key={i} style={{ ...row, marginBottom: 6 }}>
              <span style={{ width: 150, fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{foods.get(it.food)?.name ?? it.food}</span>
              <input value={prep[i] ?? ''} disabled={readOnly} onChange={(e) => setPrep((p) => p.map((x, k) => (k === i ? e.target.value : x)))} placeholder="例：いちょう切り" style={small} />
            </label>
          ))}
        </div>
        <div>
          <div style={{ fontSize: 13, fontWeight: 700, color: C.textSub, marginBottom: 6 }}>手順</div>
          {steps.map((s, i) => (
            <div key={i} style={{ ...row, marginBottom: 6, alignItems: 'flex-start' }}>
              <b style={{ width: 20, textAlign: 'right', paddingTop: 7 }}>{i + 1}</b>
              <textarea value={s} rows={2} disabled={readOnly} onChange={(e) => setSteps((x) => x.map((y, k) => (k === i ? e.target.value : y)))} style={{ ...input, padding: '6px 8px', resize: 'vertical' }} />
              {!readOnly && <button type="button" aria-label="この手順を削除" onClick={() => setSteps((x) => x.filter((_, k) => k !== i))} style={{ border: 'none', background: 'none', cursor: 'pointer', color: C.textSub, paddingTop: 7 }}>×</button>}
            </div>
          ))}
          {!readOnly && <button type="button" onClick={() => setSteps((x) => [...x, ''])} style={btn(C.accent, false, true)}>＋手順</button>}
        </div>
      </div>
      <Foot onCancel={onClose} okLabel="決定" onOk={readOnly ? undefined : () => onOk(prep, steps.map((s) => s.trim()).filter(Boolean))} />
    </Modal>
  );
}

/* ── 分量をまとめて変換 ───────────────────────── */
export function ConvertModal({ open, onClose, dish, foods, ratio, onOk }: { open: boolean; onClose: () => void; dish: DayDish | null; foods: FoodMap; ratio: readonly number[]; onOk: (edibles: Quad[]) => void }) {
  const [how, setHow] = useState<'ratio' | 'factor'>('ratio');
  const [factor, setFactor] = useState('1.00');
  const [eaters, setEaters] = useState([true, true, true, true]);
  useEffect(() => { if (open) { setHow('ratio'); setFactor('1.00'); setEaters([true, true, true, true]); } }, [open]);
  const f = num(factor);
  const factorOk = Number.isFinite(f) && f >= FACTOR_MIN && f <= FACTOR_MAX;
  const after = useMemo(() => (dish ? dish.items.map((it) => (how === 'ratio' ? convertByRatio(it.edible, it.edible[0], ratio) : factorOk ? convertByFactor(it.edible, eaters, f) : it.edible)) : []), [dish, how, ratio, f, factorOk, eaters]);
  if (!dish) return null;
  return (
    <Modal open={open} onClose={onClose} width={900} title={`分量をまとめて変換　${dish.name}`}>
      <div style={{ ...row, marginBottom: 12, flexWrap: 'wrap' }}>
        <label style={{ ...row, gap: 4 }}><input type="radio" checked={how === 'ratio'} onChange={() => setHow('ratio')} />比率（未満児をもとに {ratio.map((r) => r.toFixed(2)).join('・')}）</label>
        <label style={{ ...row, gap: 4 }}><input type="radio" checked={how === 'factor'} onChange={() => setHow('factor')} />倍率</label>
        {how === 'factor' && (
          <>
            <input value={factor} onChange={(e) => setFactor(e.target.value)} inputMode="decimal" aria-label="倍率" style={{ ...smallNum, width: 90 }} />
            {EATERS.map((e, i) => <label key={e} style={{ ...row, gap: 3, fontSize: 13 }}><input type="checkbox" checked={eaters[i]} onChange={() => setEaters((x) => x.map((y, k) => (k === i ? !y : y)))} />{e}</label>)}
            {!factorOk && <span style={{ color: C.danger, fontSize: 12 }}>{FACTOR_MIN}〜{FACTOR_MAX} で入れてください</span>}
          </>
        )}
      </div>
      <div style={{ maxHeight: 360, overflow: 'auto', border: '1px solid ' + C.line, borderRadius: 8 }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead><tr><th style={tableTh}>食品</th>{EATERS.map((e) => <th key={e} style={{ ...tableTh, textAlign: 'right' }}>{e}（前→後）</th>)}</tr></thead>
          <tbody>
            {dish.items.map((it, i) => (
              <tr key={i}>
                <td style={tableTd}>{foods.get(it.food)?.name ?? it.food}</td>
                {it.edible.map((v, e) => {
                  const a = after[i]?.[e] ?? v;
                  return <td key={e} style={{ ...tableTd, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{v} → <b style={{ color: a !== v ? C.accentDark : undefined }}>{a}</b></td>;
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Foot onCancel={onClose} okLabel="変換する" disabled={how === 'factor' && !factorOk} onOk={() => onOk(after)} />
    </Modal>
  );
}

/* ── 献立検討表 ───────────────────────── */
export function StudyModal({ open, onClose, report, foods, eater: eater0 }: { open: boolean; onClose: () => void; report: DayReport; foods: FoodMap; eater: number }) {
  const [eater, setEater] = useState(eater0);
  const [main, setMain] = useState(false);
  useEffect(() => { if (open) setEater(eater0); }, [open, eater0]);
  const ks = main ? [0, 1, 2, 3, 12] : NUTRIENTS.map((_, k) => k);
  const groups = useMemo(() => {
    const m = new Map<string, { qty: number; n: number[] }>();
    for (const d of report.dishes) {
      if (!d.inTotal || d.substituteFor || d.count[eater] === 0) continue;
      for (const it of d.items) {
        const f = foods.get(it.food);
        const g = f?.group ?? '不明';
        const cur = m.get(g) ?? { qty: 0, n: NUTRIENTS.map(() => 0) };
        cur.qty += it.edible[eater];
        const n = dishNutri({ items: [it], count: d.count }, eater, foods);
        n.forEach((v, k) => (cur.n[k] += v));
        m.set(g, cur);
      }
    }
    return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [report, foods, eater]);
  const total = groups.reduce((t, [, g]) => { g.n.forEach((v, k) => (t[k] += v)); t.qty += g.qty; return t; }, Object.assign(NUTRIENTS.map(() => 0), { qty: 0 }) as number[] & { qty: number });
  return (
    <Modal open={open} onClose={onClose} width={1080} title="献立検討表" dismissible>
      <div style={{ ...row, marginBottom: 10 }}>
        {EATERS.map((e, i) => <button key={e} type="button" aria-pressed={eater === i} onClick={() => setEater(i)} style={{ ...btn(eater === i ? C.accent : C.textSub, eater === i, true) }}>{e}</button>)}
        <label style={{ ...row, gap: 4, marginLeft: 'auto', fontSize: 13 }}><input type="checkbox" checked={main} onChange={(e) => setMain(e.target.checked)} />主要な栄養素だけ</label>
      </div>
      <div style={{ maxHeight: 440, overflow: 'auto', border: '1px solid ' + C.line, borderRadius: 8 }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead><tr><th style={tableTh}>食品群</th><th style={{ ...tableTh, textAlign: 'right' }}>摂取量 g</th><th style={{ ...tableTh, textAlign: 'right' }}>目標量 g</th>{ks.map((k) => <th key={k} style={{ ...tableTh, textAlign: 'right' }}>{NUTRIENTS[k].short}</th>)}</tr></thead>
          <tbody>
            {groups.map(([g, v]) => (
              <tr key={g}>
                <td style={tableTd}>{g}</td>
                <td style={{ ...tableTd, textAlign: 'right' }}>{fmt(v.qty, 1)}</td>
                <td style={{ ...tableTd, textAlign: 'right', color: C.textSub }}>－</td>
                {ks.map((k) => <td key={k} style={{ ...tableTd, textAlign: 'right' }}>{fmt(v.n[k], NUTRIENTS[k].digits)}</td>)}
              </tr>
            ))}
            <tr style={{ fontWeight: 700, background: C.accentSoft }}>
              <td style={tableTd}>合計</td><td style={{ ...tableTd, textAlign: 'right' }}>{fmt(total.qty, 1)}</td><td style={tableTd} />
              {ks.map((k) => <td key={k} style={{ ...tableTd, textAlign: 'right' }}>{fmt(total[k], NUTRIENTS[k].digits)}</td>)}
            </tr>
          </tbody>
        </table>
      </div>
      <Foot onCancel={onClose} />
    </Modal>
  );
}

/* ── 献立の金額 ───────────────────────── */
export function PriceModal({ open, onClose, report, foods, readOnly, onOk }: { open: boolean; onClose: () => void; report: DayReport; foods: FoodMap; readOnly: boolean; onOk: (prices: Record<string, number>) => void }) {
  const [prices, setPrices] = useState<Record<string, string>>({});
  useEffect(() => { if (open) setPrices(Object.fromEntries(Object.entries(report.prices ?? {}).map(([k, v]) => [k, String(v)]))); }, [open, report.prices]);
  const lines = report.dishes.flatMap((d) => d.items.map((it) => ({ d, it, f: foods.get(it.food) })));
  let sum = 0;
  const loadMaster = () => setPrices((p) => { const n = { ...p }; for (const { it, f } of lines) if (f?.price100 !== undefined) n[it.food] = String(f.price100); return n; });
  return (
    <Modal open={open} onClose={onClose} width={900} title="献立の金額">
      <div style={{ maxHeight: 420, overflow: 'auto', border: '1px solid ' + C.line, borderRadius: 8 }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead><tr><th style={tableTh}>献立</th><th style={tableTh}>食品</th><th style={{ ...tableTh, textAlign: 'right' }}>総使用量 g</th><th style={{ ...tableTh, textAlign: 'right' }}>100g単価 円</th><th style={{ ...tableTh, textAlign: 'right' }}>金額 円</th></tr></thead>
          <tbody>
            {lines.map(({ d, it, f }, i) => {
              const use = totalUsage(it.edible, d.count, f?.waste ?? 0);
              const p = prices[it.food];
              const pv = p === undefined || p.trim() === '' ? undefined : num(p);
              const amount = pv === undefined || Number.isNaN(pv) ? undefined : (use * pv) / 100;
              if (amount !== undefined) sum += amount;
              return (
                <tr key={i}>
                  <td style={tableTd}>{d.name}</td><td style={tableTd}>{f?.name ?? it.food}</td>
                  <td style={{ ...tableTd, textAlign: 'right' }}>{fmt(use, 1)}</td>
                  <td style={{ ...tableTd, textAlign: 'right', width: 110 }}>
                    <input value={p ?? ''} disabled={readOnly} placeholder="未設定" inputMode="decimal" onChange={(e) => setPrices((x) => ({ ...x, [it.food]: e.target.value }))} style={{ ...smallNum, height: 28, width: 90 }} />
                  </td>
                  <td style={{ ...tableTd, textAlign: 'right', color: amount === undefined ? C.textSub : undefined }}>{amount === undefined ? '未設定' : Math.round(amount).toLocaleString('ja-JP')}</td>
                </tr>
              );
            })}
            <tr style={{ fontWeight: 700, background: C.accentSoft }}><td style={tableTd} colSpan={4}>合計</td><td style={{ ...tableTd, textAlign: 'right' }}>{Math.round(sum).toLocaleString('ja-JP')}</td></tr>
          </tbody>
        </table>
      </div>
      <Foot onCancel={onClose} okLabel="決定" onOk={readOnly ? undefined : () => onOk(Object.fromEntries(Object.entries(prices).filter(([, v]) => v.trim() !== '' && !Number.isNaN(num(v))).map(([k, v]) => [k, num(v)])))}
        extra={!readOnly && <button type="button" onClick={loadMaster} style={btn(C.accent, false, true)}>食品マスターの単価を読み込む</button>} />
    </Modal>
  );
}

/* ── 献立セットから追加 ───────────────────────── */
export function SetAddModal({ open, onClose, sets, dishes, onOk }: { open: boolean; onClose: () => void; sets: DishSet[]; dishes: Dish[]; onOk: (items: { slot: SlotCode; dish: Dish }[]) => void }) {
  const [cur, setCur] = useState(0);
  const [slots, setSlots] = useState<number[]>([]);
  const set = sets[cur];
  useEffect(() => { if (open) setCur(0); }, [open]);
  useEffect(() => { if (set) setSlots([...new Set(set.items.map((i) => i.slot))]); }, [set]);
  const byCode = new Map(dishes.map((d) => [d.code, d]));
  return (
    <Modal open={open} onClose={onClose} width={820} title="献立セットから追加">
      <div style={{ display: 'grid', gridTemplateColumns: '260px 1fr', gap: 12, height: 360 }}>
        <div style={{ border: '1px solid ' + C.line, borderRadius: 8, overflow: 'auto' }}>
          {sets.map((s, i) => (
            <button key={s.code} type="button" onClick={() => setCur(i)} style={{ display: 'block', width: '100%', textAlign: 'left', padding: '8px 10px', border: 'none', borderBottom: '1px solid ' + C.lineSoft, background: i === cur ? C.accentSoft : C.surface, color: i === cur ? C.accentDark : C.text, fontWeight: i === cur ? 700 : 400, cursor: 'pointer', fontFamily: 'inherit', fontSize: 13 }}>
              <span style={{ color: C.textSub, marginRight: 6 }}>{s.code}</span>{s.name}
            </button>
          ))}
        </div>
        <div style={{ border: '1px solid ' + C.line, borderRadius: 8, overflow: 'auto', padding: 10 }}>
          {set && SLOTS.filter((s) => set.items.some((i) => i.slot === s.code)).map((s) => (
            <div key={s.code} style={{ marginBottom: 10 }}>
              <label style={{ ...row, gap: 4, fontWeight: 700, fontSize: 13 }}>
                <input type="checkbox" checked={slots.includes(s.code)} onChange={() => setSlots((x) => (x.includes(s.code) ? x.filter((y) => y !== s.code) : [...x, s.code]))} />{s.name}に足す
              </label>
              <ul style={{ margin: '4px 0 0 22px', padding: 0, fontSize: 13 }}>
                {set.items.filter((i) => i.slot === s.code).map((i, k) => <li key={k}>{byCode.get(i.dish)?.name ?? i.dish}</li>)}
              </ul>
            </div>
          ))}
        </div>
      </div>
      <Foot onCancel={onClose} okLabel="追加する" disabled={!slots.length} onOk={() => onOk(set.items.filter((i) => slots.includes(i.slot)).map((i) => ({ slot: i.slot, dish: byCode.get(i.dish)! })).filter((x) => x.dish))} />
    </Modal>
  );
}

/* ── 比率 ───────────────────────── */
export function RatioModal({ open, onClose, ratio, onOk }: { open: boolean; onClose: () => void; ratio: readonly number[]; onOk: (r: [number, number, number, number]) => void }) {
  const [vals, setVals] = useState<string[]>([]);
  useEffect(() => { if (open) setVals(ratio.map((r) => r.toFixed(2))); }, [open, ratio]);
  const ns = vals.map(num);
  const ok = ns.length === 4 && ns.every((v) => Number.isFinite(v) && v > 0 && v <= 9.99);
  return (
    <Modal open={open} onClose={onClose} width={480} title="比率">
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10 }}>
        {EATERS.map((e, i) => (
          <label key={e} style={{ fontSize: 13 }}>{e}
            <input value={vals[i] ?? ''} inputMode="decimal" onChange={(ev) => setVals((v) => v.map((x, k) => (k === i ? ev.target.value : x)))} style={{ ...smallNum, marginTop: 4 }} />
          </label>
        ))}
      </div>
      <Foot onCancel={onClose} okLabel="決定" disabled={!ok} onOk={() => onOk(ns.map((v) => roundTo(v, 2)) as [number, number, number, number])} />
    </Modal>
  );
}

/* ── 計算方式 ───────────────────────── */
export function CalcModal({ open, onClose, settings, onOk }: { open: boolean; onClose: () => void; settings: CalcSettings; onOk: (p: Partial<CalcSettings>) => void }) {
  const [s, setS] = useState(settings);
  useEffect(() => { if (open) setS(settings); }, [open, settings]);
  const radio = <K extends 'rounding' | 'sum' | 'method'>(k: K, items: [CalcSettings[K], string][]) => (
    <div style={{ ...row, flexWrap: 'wrap' }}>{items.map(([v, l]) => <label key={String(v)} style={{ ...row, gap: 4, fontSize: 14 }}><input type="radio" checked={s[k] === v} onChange={() => setS({ ...s, [k]: v })} />{l}</label>)}</div>
  );
  const head: CSSProperties = { fontSize: 13, fontWeight: 700, color: C.textSub, margin: '12px 0 6px' };
  return (
    <Modal open={open} onClose={onClose} width={520} title="計算方式">
      <div style={{ ...head, marginTop: 0 }}>計算方式</div>{radio('method', [['normal', '通常（食品ごとの成分値）'], ['weighted', '荷重平均成分値']])}
      <div style={head}>端数の処理</div>{radio('rounding', [['round', '四捨五入'], ['floor', '切り捨て'], ['ceil', '切り上げ']])}
      <div style={head}>合計の計算</div>{radio('sum', [['detail', '詳細値で足してから丸める'], ['display', '丸めた値を足す']])}
      <Foot onCancel={onClose} okLabel="決定" onOk={() => onOk({ method: s.method, rounding: s.rounding, sum: s.sum })} />
    </Modal>
  );
}

/* ── 集計区分 ───────────────────────── */
export function ExcludeModal({ open, onClose, excluded, onOk }: { open: boolean; onClose: () => void; excluded: string[]; onOk: (ex: string[]) => void }) {
  const [ex, setEx] = useState<string[]>([]);
  useEffect(() => { if (open) setEx(excluded); }, [open, excluded]);
  return (
    <Modal open={open} onClose={onClose} width={520} title="集計区分">
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead><tr><th style={tableTh} />{EATERS.map((e) => <th key={e} style={{ ...tableTh, textAlign: 'center' }}>{e}</th>)}</tr></thead>
        <tbody>
          {SLOTS.map((s) => (
            <tr key={s.code}>
              <td style={tableTd}>{s.name}</td>
              {EATERS.map((e, i) => {
                const k = `${s.code}-${i}`;
                return <td key={e} style={{ ...tableTd, textAlign: 'center' }}><input type="checkbox" aria-label={`${s.name} ${e}を集計する`} checked={!ex.includes(k)} onChange={() => setEx((x) => (x.includes(k) ? x.filter((y) => y !== k) : [...x, k]))} /></td>;
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <Foot onCancel={onClose} okLabel="決定" onOk={() => onOk(ex)} />
    </Modal>
  );
}

/* ── 目標を直す（その月の、選んだ喫食者の目標） ───────────────────────── */
export function TargetModal({ open, onClose, month, target, eater, onOk }: { open: boolean; onClose: () => void; month: string; target: TargetSet | undefined; eater: number; onOk: (t: TargetSet) => void }) {
  const [rows, setRows] = useState<{ min: string; max: string; fixed: string }[]>([]);
  useEffect(() => {
    if (!open) return;
    const cur = target?.[eater] ?? [];
    setRows(NUTRIENTS.map((_, k) => { const c = cur[k] ?? {}; return { min: c.min?.toString() ?? '', max: c.max?.toString() ?? '', fixed: c.fixed?.toString() ?? '' }; }));
  }, [open, target, eater]);
  const toCell = (r: { min: string; max: string; fixed: string }): TargetCell => {
    const c: TargetCell = {};
    if (r.fixed.trim() !== '' && !Number.isNaN(num(r.fixed))) c.fixed = num(r.fixed);
    if (r.min.trim() !== '' && !Number.isNaN(num(r.min))) c.min = num(r.min);
    if (r.max.trim() !== '' && !Number.isNaN(num(r.max))) c.max = num(r.max);
    return c;
  };
  const set = (k: number, f: 'min' | 'max' | 'fixed', v: string) => setRows((x) => x.map((r, i) => (i === k ? { ...r, [f]: v } : r)));
  return (
    <Modal open={open} onClose={onClose} width={620} title={`目標を直す　${month.replace('-', '年')}月・${EATERS[eater]}`}>
      <div style={{ maxHeight: 440, overflow: 'auto', border: '1px solid ' + C.line, borderRadius: 8 }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead><tr><th style={tableTh}>栄養素</th><th style={{ ...tableTh, textAlign: 'right' }}>固定値</th><th style={{ ...tableTh, textAlign: 'right' }}>下限</th><th style={{ ...tableTh, textAlign: 'right' }}>上限</th></tr></thead>
          <tbody>
            {NUTRIENTS.map((n, k) => (
              <tr key={n.key}>
                <td style={tableTd}>{n.name}<span style={{ color: C.textSub, fontSize: 12, marginLeft: 4 }}>{n.unit}</span></td>
                {(['fixed', 'min', 'max'] as const).map((f) => (
                  <td key={f} style={{ ...tableTd, width: 110 }}><input value={rows[k]?.[f] ?? ''} inputMode="decimal" aria-label={`${n.name} ${f === 'fixed' ? '固定値' : f === 'min' ? '下限' : '上限'}`} onChange={(e) => set(k, f, e.target.value)} style={{ ...smallNum, height: 28 }} /></td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Foot onCancel={onClose} okLabel="決定" onOk={() => {
        const base: TargetSet = target ? (target.map((e) => [...e]) as TargetSet) : [[], [], [], []];
        base[eater] = rows.map(toCell);
        onOk(base);
      }} />
    </Modal>
  );
}

/** 使用量（1人あたり）。表示用 */
export const usagePer = (edible: number, waste: number) => roundTo(usage(edible, waste), 2);
