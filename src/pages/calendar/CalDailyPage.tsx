// カレンダー日報（型A。画面仕様 3章）。予定だけを作る画面。
//   行＝日、列＝時間区分と料理分類。31日の月がページを動かさずに見える（行19px、文字12px）。
//   セルを選ぶと、操作行の右側が選択中の操作に入れ替わる。保存は［保存］でまとめて行う。

import { useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import type { Day, DayDish, DayReport, Dish, Quad, SlotCode } from '../../lib/types';
import { addMonths, dayOf, daysOfMonth, fmtMd, fmtYm, HOLIDAYS, isOffDay, weekday, weekName, ym } from '../../lib/today';
import { dayState, dayTotal, diff, fmt, shownReport } from '../../lib/calc';
import { EATERS, NUTRIENTS, SLOTS, slotName } from '../../lib/nutrients';
import { baseCounts, monthAverage } from '../../lib/month';
import { calcOptions, foodsMap, getData, saveDays, saveSettings, targetOf, useData } from '../../store/data';
import { isViewOnly, setSession, useSession } from '../../store/session';
import { canEditPage } from '../../store/access';
import { useUnsaved, UNSAVED_BG } from '../../store/unsaved';
import { askConfirm } from '../../components/ConfirmDialog';
import { TitleBack } from '../../components/BackNav';
import { Modal } from '../../components/Modal';
import { btn, HelpTip } from '../../components/ui';
import { copyDish } from '../../data/days';
import { EaterSeg, PageA, Seg, SlotSeg, StateMark, ToolBtn } from '../../components/nut/parts';
import { MonthPop } from '../../components/nut/DatePop';
import { Dropdown } from '../../components/nut/Dropdown';
import { DishSearch } from '../../components/nut/DishSearch';
import { UndoToast, useUndoToast } from '../../components/nut/UndoToast';
import { ExcludeModal } from '../daily/SubModals';
import { cloneReport } from '../daily/DailyPage';
import { C, FONT } from '../../tokens';

interface Col { slot: SlotCode; course: string; label: string }
export const CAL_COLS: Col[] = [
  { slot: 1, course: '飲み物', label: '飲み物' },
  { slot: 3, course: '主食', label: '主食' }, { slot: 3, course: '主菜', label: '主菜' }, { slot: 3, course: '副菜', label: '副菜' }, { slot: 3, course: '汁物', label: '汁物' }, { slot: 3, course: '果物', label: '果物' },
  { slot: 5, course: '飲み物', label: '飲み物' }, { slot: 5, course: 'おやつ', label: '午後おやつ' },
];

let idSeq = 0;
const newId = () => `c${Date.now().toString(36)}${(++idSeq).toString(36)}`;
const ROW_H = 19;

/** そのセルの献立（代替献立は出さない） */
const cellDishes = (r: DayReport | undefined, c: Col) => (r ? r.dishes.filter((d) => !d.substituteFor && d.slot === c.slot && d.course === c.course) : []);
/** 新しく足す献立の食数：同じ区分の献立、なければ昼食、なければ基本の食数 */
function countFor(r: DayReport | undefined, slot: number, date: string): Quad {
  const same = r?.dishes.find((d) => d.slot === slot && !d.substituteFor);
  if (same) return [...same.count] as Quad;
  const lunch = r?.dishes.find((d) => d.slot === 3 && !d.substituteFor);
  if (lunch) return [...lunch.count] as Quad;
  const b = baseCounts(date);
  return slot === 1 ? [b[0], 0, 0, b[3]] : b;
}

export function CalDailyPage({ onNavigate }: { onNavigate: (label: string) => void }) {
  const ses = useSession();
  const data = useData();
  const fm = foodsMap(data.foods);
  const opt = calcOptions(data.settings);
  const month = ses.month;
  const eater = ses.eater;
  const dates = daysOfMonth(month);
  const [edits, setEdits] = useState<Record<string, DayReport | null>>({});
  const dirty = Object.keys(edits).length > 0;
  useUnsaved('nut:カレンダー日報', 'カレンダー日報', dirty);
  const canEdit = canEditPage('カレンダー日報', ses.access) && !isViewOnly(ses);
  const [slotFilter, setSlotFilter] = useState(0);
  const cols = CAL_COLS.filter((c) => !slotFilter || c.slot === slotFilter);
  const [sel, setSel] = useState<{ date: string; col: number } | null>(null);
  const [modal, setModal] = useState<null | 'search' | 'nutrients' | 'exclude' | 'reassign'>(null);
  const [alert, setAlert] = useState<{ date: string; x: number; y: number } | null>(null);
  const [lockPop, setLockPop] = useState<{ date: string; x: number; y: number } | null>(null);
  const undo = useUndoToast();
  const gridRef = useRef<HTMLDivElement>(null);
  const [notice, setNotice] = useState('');
  const flash = (m: string) => { setNotice(m); window.setTimeout(() => setNotice(''), 2400); };

  useEffect(() => { setSel(null); }, [month, slotFilter]);

  const dayOfDate = (d: string): Day | undefined => {
    const base = data.days[d];
    if (!(d in edits)) return base;
    const plan = edits[d] ?? undefined;
    return { date: d, plan, actual: base?.actual, fixed: base?.fixed ?? false };
  };
  const locked = (d: string) => { const s = dayState(data.days[d]); return s === 'actual' || s === 'actualOnly'; };
  const reportOf = (d: string) => shownReport(dayOfDate(d));

  const setPlan = (d: string, fn: (r: DayReport) => DayReport) => {
    const cur = dayOfDate(d)?.plan ?? { dishes: [] };
    const next = fn(cloneReport(cur));
    const orig = data.days[d]?.plan;
    setEdits((e) => {
      const n = { ...e };
      const empty = !next.dishes.length && !next.comment && !next.photo;
      const nv = empty ? null : next;
      if (JSON.stringify(nv ?? undefined) === JSON.stringify(orig)) delete n[d];
      else n[d] = nv;
      return n;
    });
  };

  const save = async () => {
    if (!dirty) return;
    const patch: Record<string, Day | null> = {};
    for (const [d, r] of Object.entries(edits)) {
      const base = data.days[d];
      if (!r && !base?.actual) patch[d] = null;
      else patch[d] = { date: d, plan: r ?? undefined, actual: base?.actual, fixed: base?.fixed ?? false };
    }
    saveDays(patch);
    setEdits({});
    undo.hide();
    flash('保存しました');
  };
  const revert = () => { setEdits({}); undo.hide(); };
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); void save(); } };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  });

  const goMonth = async (m: string) => {
    if (m === month) return;
    if (dirty && !(await askConfirm({ title: '保存していない変更があります', message: '変更を破棄して移りますか。', okLabel: '破棄して移る', cancelLabel: '戻る', danger: true }))) return;
    setEdits({}); setSession({ month: m });
  };
  const openDaily = async (d: string) => {
    if (dirty && !(await askConfirm({ title: '保存していない変更があります', message: '変更を破棄して日報へ移りますか。', okLabel: '破棄して移る', cancelLabel: '戻る', danger: true }))) return;
    setEdits({}); setSession({ day: d, month: ym(d) }); onNavigate('日報');
  };

  /* ── 選んだセルの操作 ───────────── */
  const selCol = sel ? cols[sel.col] : null;
  const selDishes = sel && selCol ? cellDishes(reportOf(sel.date), selCol) : [];
  const editable = (d: string) => canEdit && !locked(d);
  const move = (dr: number, dc: number) => {
    if (!sel) return;
    const i = dates.indexOf(sel.date);
    const ni = Math.max(0, Math.min(dates.length - 1, i + dr));
    const nc = Math.max(0, Math.min(cols.length - 1, sel.col + dc));
    setSel({ date: dates[ni], col: nc });
  };
  const advance = () => (data.settings.calNext === 'down' ? move(1, 0) : move(0, 1));
  const pick = (ms: Dish[]) => {
    const m = ms[0];
    if (!sel || !selCol || !m) return;
    const { date } = sel;
    const replaced = selDishes[0];
    setPlan(date, (r) => {
      if (replaced) {
        return { ...r, dishes: r.dishes.map((d) => (d.id === replaced.id ? { ...copyDish(m, d.slot, d.count), id: d.id, course: selCol.course } : d)) };
      }
      const nd: DayDish = { ...copyDish(m, selCol.slot, countFor(r, selCol.slot, date)), id: newId(), course: selCol.course };
      const at = r.dishes.findIndex((d) => d.slot > selCol.slot);
      const list = [...r.dishes];
      list.splice(at < 0 ? list.length : at, 0, nd);
      return { ...r, dishes: list };
    });
    setModal(null);
    advance();
    window.setTimeout(() => gridRef.current?.focus(), 30);
  };
  const removeSel = () => {
    if (!sel || !selDishes.length || !editable(sel.date)) return;
    const before = edits;
    const ids = new Set(selDishes.map((d) => d.id));
    setPlan(sel.date, (r) => ({ ...r, dishes: r.dishes.filter((d) => !ids.has(d.id) && !(d.substituteFor && ids.has(d.substituteFor))) }));
    undo.show(`${fmtMd(sel.date)}の${selDishes[0].name}を削除しました`, () => setEdits(before));
  };
  const reloadSel = () => {
    if (!sel || !selDishes.length) return;
    const before = edits;
    setPlan(sel.date, (r) => ({ ...r, dishes: r.dishes.map((d) => {
      if (!selDishes.some((x) => x.id === d.id)) return d;
      const m = data.dishes.find((x) => x.code === d.code);
      return m ? { ...d, name: m.name, items: m.items.map((it) => ({ ...it, edible: [...it.edible] as Quad })), steps: [...m.steps] } : d;
    }) }));
    undo.show('マスターを読み込みました', () => setEdits(before));
  };
  const onGridKey = (e: React.KeyboardEvent) => {
    if (!sel || modal) return;
    if ((e.nativeEvent as KeyboardEvent).isComposing || e.keyCode === 229) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); move(1, 0); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1, 0); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); move(0, 1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); move(0, -1); }
    else if (e.key === 'Enter') { e.preventDefault(); if (editable(sel.date)) setModal('search'); else if (locked(sel.date)) void openDaily(sel.date); }
    else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); removeSel(); }
    else if (e.key === 'Escape') setSel(null);
  };
  useEffect(() => {
    if (!sel) return;
    gridRef.current?.querySelector(`[data-cal-row="${sel.date}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [sel]);

  /* ── 栄養素の列 ───────────── */
  const nks = data.settings.calNutrients;
  const tgt = targetOf(data.targets, month)?.[eater];
  const avg = useMemo(() => {
    // 編集中の内容で月平均を出す
    const days: Record<string, Day> = {};
    for (const d of dates) { const v = dayOfDate(d); if (v) days[d] = v; }
    return monthAverage(days, month, eater, fm, opt, data.settings.offDays);
  }, [edits, data.days, month, eater, fm, opt, data.settings.offDays]); // eslint-disable-line react-hooks/exhaustive-deps

  /* ── 見た目 ───────────── */
  const cellBase: CSSProperties = { height: ROW_H, boxSizing: 'border-box', padding: '0 4px', borderBottom: '1px solid ' + C.lineSoft, borderRight: '1px solid ' + C.lineSoft, fontSize: 12, lineHeight: `${ROW_H - 1}px`, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' };
  const head: CSSProperties = { position: 'sticky', zIndex: 3, background: C.surfaceSub, fontSize: 12, fontWeight: 700, color: C.textSub, height: 20, boxSizing: 'border-box', padding: '0 4px', borderBottom: '1px solid ' + C.line, borderRight: '1px solid ' + C.lineSoft, whiteSpace: 'nowrap', textAlign: 'center' };
  const leftW = [26, 30, 24, 52, 30];
  const leftX = leftW.map((_, i) => leftW.slice(0, i).reduce((a, b) => a + b, 0));
  const stick = (i: number): CSSProperties => ({ position: 'sticky', left: leftX[i], zIndex: 2 });
  const slotSpans = SLOTS.map((s) => ({ s, n: cols.filter((c) => c.slot === s.code).length })).filter((x) => x.n);
  const iconBtn: CSSProperties = { height: 30, minWidth: 30, padding: '0 6px', border: '1px solid ' + C.inputLine, borderRadius: 7, background: C.surface, cursor: 'pointer', fontFamily: 'inherit', fontSize: 13, color: C.text, flex: 'none' };

  return (
    <PageA data-caldaily style={{ background: dirty ? UNSAVED_BG : undefined, padding: '5px 12px', gap: 4 }}>
      <div data-op-row style={{ height: 44, flex: 'none', display: 'flex', alignItems: 'center', gap: 6, background: C.surface, border: '1px solid ' + C.line, borderRadius: 10, padding: '0 10px', minWidth: 0 }}>
        <h1 style={{ margin: 0, fontFamily: FONT.head, fontSize: 17, fontWeight: 700, whiteSpace: 'nowrap', display: 'flex', alignItems: 'center' }}>カレンダー日報<TitleBack accent={C.accent} /></h1>
        <span style={{ width: 1, height: 22, background: C.line }} />
        <button type="button" aria-label="前の月" onClick={() => goMonth(addMonths(month, -1))} style={iconBtn}>◀</button>
        <MonthPop value={month} onPick={goMonth}><b data-month style={{ fontSize: 15 }}>{fmtYm(month)}</b></MonthPop>
        <button type="button" aria-label="次の月" onClick={() => goMonth(addMonths(month, 1))} style={iconBtn}>▶</button>
        <SlotSeg value={slotFilter} onChange={setSlotFilter} />
        <EaterSeg value={eater} onChange={(v) => setSession({ eater: v })} />
        <span style={{ flex: 1 }} />
        {sel && selCol ? (
          <div data-sel-bar style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
            <span style={{ fontSize: 13, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 360 }}>
              <b>{fmtMd(sel.date)}</b> {slotName(selCol.slot)}・{selCol.label}：{selDishes.map((d) => d.name).join('、') || '（なし）'}
            </span>
            {editable(sel.date) ? (
              <>
                <ToolBtn onClick={() => setModal('search')}>{selDishes.length ? '入れ替える' : '献立を選ぶ'}</ToolBtn>
                <ToolBtn disabled={!selDishes.length} onClick={() => void openDaily(sel.date)}>食数・分量を直す</ToolBtn>
                <ToolBtn danger disabled={!selDishes.length} onClick={removeSel}>削除</ToolBtn>
                <ToolBtn disabled={!selDishes.length} onClick={reloadSel}>マスターを読み込む</ToolBtn>
              </>
            ) : <ToolBtn onClick={() => void openDaily(sel.date)}>日報を開く</ToolBtn>}
            <ToolBtn onClick={() => setSel(null)}>選択を解除</ToolBtn>
          </div>
        ) : (
          <>
            <span className="wide-only" style={{ fontSize: 12, color: C.textSub, whiteSpace: 'nowrap' }}>登録したら</span>
            <Seg size="sm" title="献立を登録したあとに進む向き" value={data.settings.calNext} onChange={(v) => saveSettings({ calNext: v })} items={[{ value: 'down', label: '下へ' }, { value: 'right', label: '右へ' }]} />
            <Seg size="sm" value="表" onChange={(v) => { if (v === 'カレンダー') onNavigate('カレンダー'); }} items={[{ value: '表', label: '表' }, { value: 'カレンダー', label: 'カレンダー' }]} />
            <Dropdown label="印刷" items={[{ label: '献立表', onClick: () => onNavigate('帳票の印刷') }, { label: '予定献立表（月）', onClick: () => onNavigate('帳票の印刷') }]} />
            <Dropdown label="設定 ▾" items={[
              { label: '表示する栄養素', onClick: () => setModal('nutrients') },
              { label: '集計区分', onClick: () => setModal('exclude') },
              { label: '除外日', onClick: () => onNavigate('集計区分') },
              { label: '料理分類', onClick: () => onNavigate('各種マスター') },
              { label: '献立選別の割り当て', onClick: () => onNavigate('各種マスター') },
              { label: '料理分類を振り直す', onClick: () => setModal('reassign'), disabled: !canEdit, sep: true },
            ]} />
          </>
        )}
        {dirty && <span data-unsaved style={{ fontSize: 12, fontWeight: 700, color: C.warn, background: C.warnSoft, border: '1px solid ' + C.warnLine, borderRadius: 5, padding: '2px 8px', whiteSpace: 'nowrap' }}>未保存</span>}
        {notice && <span role="status" style={{ fontSize: 13, color: C.ok, fontWeight: 700, whiteSpace: 'nowrap' }}>{notice}</span>}
        <ToolBtn data-revert onClick={revert} disabled={!dirty} style={{ height: 30 }}>取り消す</ToolBtn>
        <ToolBtn data-save primary onClick={() => void save()} disabled={!dirty} style={{ height: 30, padding: '0 16px' }}>保存</ToolBtn>
      </div>

      <div ref={gridRef} tabIndex={0} onKeyDown={onGridKey} data-cal-grid className="fill-y"
        style={{ flex: 1, minHeight: 0, overflow: 'auto', background: C.surface, border: '1px solid ' + C.line, borderRadius: 10, outline: 'none' }}>
        <table style={{ borderCollapse: 'separate', borderSpacing: 0, width: '100%', tableLayout: 'fixed' }}>
          <colgroup>
            {leftW.map((w, i) => <col key={i} style={{ width: w }} />)}
            {cols.map((_, i) => <col key={i} />)}
            {nks.map((k) => <col key={'n' + k} style={{ width: 62 }} />)}
          </colgroup>
          <thead>
            <tr>
              <th style={{ ...head, ...stick(0), top: 0, zIndex: 4 }} rowSpan={2} title="月平均から外す">除外</th>
              <th style={{ ...head, ...stick(1), top: 0, zIndex: 4 }} rowSpan={2}>日</th>
              <th style={{ ...head, ...stick(2), top: 0, zIndex: 4 }} rowSpan={2}>曜</th>
              <th style={{ ...head, ...stick(3), top: 0, zIndex: 4 }} rowSpan={2}>状態</th>
              <th style={{ ...head, ...stick(4), top: 0, zIndex: 4 }} rowSpan={2} title="アレルギー">注意</th>
              {slotSpans.map(({ s, n }) => <th key={s.code} colSpan={n} style={{ ...head, top: 0 }}>{s.name}{s.code === 3 && <HelpTip text="代替献立は表に出ません。日報で確かめられます。" size={13} style={{ marginLeft: 4, verticalAlign: -2 }} />}</th>)}
              <th colSpan={nks.length} style={{ ...head, top: 0 }}>{EATERS[eater]}の1日計</th>
            </tr>
            <tr>
              {cols.map((c, i) => <th key={i} style={{ ...head, top: 20 }}>{c.label}</th>)}
              {nks.map((k) => <th key={k} style={{ ...head, top: 20, fontSize: 11 }} title={NUTRIENTS[k].name}>{NUTRIENTS[k].short.replace('たんぱく質', 'たんぱく')}</th>)}
            </tr>
          </thead>
          <tbody>
            {dates.map((d) => {
              const r = reportOf(d);
              const st = dayState(dayOfDate(d));
              const lk = locked(d);
              const off = isOffDay(d);
              const wd = weekday(d);
              const bg = lk || off ? C.surfaceMute : undefined;
              const subs = r?.dishes.filter((x) => x.substituteFor) ?? [];
              const total = r && r.dishes.length ? dayTotal(r.dishes, eater, fm, opt) : null;
              const ex = data.settings.offDays.includes(d);
              return (
                <tr key={d} data-cal-row={d} data-state={st}>
                  <td style={{ ...cellBase, ...stick(0), background: bg ?? C.surface, textAlign: 'center', padding: 0 }}>
                    <input type="checkbox" aria-label={`${fmtMd(d)}を月平均から外す`} checked={ex} disabled={!canEdit} onChange={() => saveSettings({ offDays: ex ? data.settings.offDays.filter((x) => x !== d) : [...data.settings.offDays, d] })} style={{ margin: 0, width: 12, height: 12 }} />
                  </td>
                  <td style={{ ...cellBase, ...stick(1), background: bg ?? C.surface, textAlign: 'right', fontWeight: 700, color: off ? C.holiday : wd === 6 ? C.saturday : C.text }} title={HOLIDAYS[d]}>{dayOf(d)}</td>
                  <td style={{ ...cellBase, ...stick(2), background: bg ?? C.surface, textAlign: 'center', color: off ? C.holiday : wd === 6 ? C.saturday : C.text }}>{weekName(d)}</td>
                  <td style={{ ...cellBase, ...stick(3), background: bg ?? C.surface, textAlign: 'center', padding: 0 }}>
                    {lk && <span aria-label="確定" title="実施で確定した日" style={{ fontSize: 10, marginRight: 1 }}>🔒</span>}<StateMark state={st} small style={{ height: 15, fontSize: 10, padding: '0 3px' }} />
                  </td>
                  <td style={{ ...cellBase, ...stick(4), background: bg ?? C.surface, textAlign: 'center', padding: 0 }}>
                    {subs.length > 0 && <button type="button" data-alert={d} aria-label="アレルギーの代替献立" onClick={(e) => { const b = e.currentTarget.getBoundingClientRect(); setAlert({ date: d, x: b.left, y: b.bottom }); }}
                      style={{ border: 'none', background: C.allergySoft, color: C.allergy, fontWeight: 700, fontSize: 10, borderRadius: 3, padding: '0 4px', cursor: 'pointer', lineHeight: '15px' }}>ア</button>}
                  </td>
                  {cols.map((c, ci) => {
                    const ds = cellDishes(r, c);
                    const on = sel?.date === d && sel.col === ci;
                    return (
                      <td key={ci} data-cell={`${d}:${c.slot}:${c.course}`} aria-selected={on} title={ds.map((x) => x.name).join('、')}
                        onClick={(e) => {
                          setSel({ date: d, col: ci });
                          gridRef.current?.focus();
                          if (lk) { const b = e.currentTarget.getBoundingClientRect(); setLockPop({ date: d, x: b.left, y: b.bottom }); }
                        }}
                        onDoubleClick={() => { if (editable(d)) setModal('search'); }}
                        className={lk ? undefined : 'cell-btn'}
                        style={{ ...cellBase, cursor: 'pointer', background: on ? C.select : bg, outline: on ? '2px solid ' + C.accent : undefined, outlineOffset: -2, color: lk ? C.textSub : C.text }}>
                        {ds.length ? <>{ds[0].name}{ds.length > 1 && <span style={{ color: C.textSub }}>＋{ds.length - 1}</span>}</>
                          : on && editable(d) ? <button type="button" aria-label="献立を選ぶ" onClick={(e) => { e.stopPropagation(); setModal('search'); }} style={{ border: 'none', background: 'none', color: C.accent, fontWeight: 700, cursor: 'pointer', padding: 0, fontSize: 13, lineHeight: '16px' }}>＋</button> : ''}
                      </td>
                    );
                  })}
                  {nks.map((k) => {
                    if (!total) return <td key={k} style={{ ...cellBase, background: bg }} />;
                    const n = NUTRIENTS[k];
                    const r2 = diff(total[k], tgt?.[k], n.digits, data.settings.rounding);
                    const color = r2.kind === 'short' ? C.short : r2.kind === 'over' ? C.over : C.text;
                    return (
                      <td key={k} data-nut={k} style={{ ...cellBase, background: r2.kind === 'short' ? C.shortSoft : r2.kind === 'over' ? C.overSoft : bg, textAlign: 'right', fontVariantNumeric: 'tabular-nums', color, fontWeight: r2.kind === 'short' || r2.kind === 'over' ? 700 : 400 }}>
                        {fmt(total[k], n.digits, data.settings.rounding)}{r2.kind === 'short' ? '−' : r2.kind === 'over' ? '＋' : ''}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div data-month-avg style={{ height: 24, flex: 'none', display: 'grid', gridTemplateColumns: `1fr ${nks.map(() => '62px').join(' ')}`, alignItems: 'center', background: C.accentSoft, border: '1px solid ' + C.accentLine, borderRadius: 6, fontSize: 12, fontWeight: 700, color: C.accentDark, paddingRight: 1 }}>
        <span style={{ paddingLeft: 10 }}>月平均（{avg.n}日）</span>
        {nks.map((k) => <span key={k} style={{ textAlign: 'right', padding: '0 4px', fontVariantNumeric: 'tabular-nums' }}>{avg.avg ? fmt(avg.avg[k], NUTRIENTS[k].digits) : ''}</span>)}
      </div>

      <UndoToast msg={undo.msg} onDone={undo.hide} />

      {alert && (() => {
        const r = reportOf(alert.date);
        const subs = r?.dishes.filter((x) => x.substituteFor) ?? [];
        return (
          <Popover x={alert.x} y={alert.y} onClose={() => setAlert(null)}>
            <div style={{ fontWeight: 700, marginBottom: 4 }}>{fmtMd(alert.date)}の代替献立</div>
            {subs.map((s) => {
              const o = r?.dishes.find((x) => x.id === s.substituteFor);
              return <div key={s.id} style={{ fontSize: 13 }}>{o?.name ?? ''} → <b style={{ color: C.substitute }}>{s.name}</b>（{EATERS.map((e, i) => (s.count[i] > 0 ? `${e} ${s.count[i]}人` : '')).filter(Boolean).join('・')}）</div>;
            })}
          </Popover>
        );
      })()}
      {lockPop && (
        <Popover x={lockPop.x} y={lockPop.y} onClose={() => setLockPop(null)}>
          <div style={{ fontSize: 13, marginBottom: 6 }}>{fmtMd(lockPop.date)}は実施で確定した日です。</div>
          <button type="button" data-lock-open onClick={() => { setLockPop(null); void openDaily(lockPop.date); }} style={btn(C.accent, true, true)}>日報を開く</button>
        </Popover>
      )}

      <DishSearch open={modal === 'search'} single onClose={() => { setModal(null); gridRef.current?.focus(); }} baseDate={sel?.date ?? month + '-01'} initialCourse={selCol?.course}
        title={sel && selCol ? `${fmtMd(sel.date)} ${slotName(selCol.slot)}・${selCol.label}` : '献立を選ぶ'} onPick={pick} />
      <NutrientPick open={modal === 'nutrients'} value={nks} onClose={() => setModal(null)} onOk={(v) => { saveSettings({ calNutrients: v }); setModal(null); }} />
      <ExcludeModal open={modal === 'exclude'} onClose={() => setModal(null)} excluded={data.settings.excluded} onOk={(ex) => { saveSettings({ excluded: ex }); setModal(null); }} />
      <ReassignModal open={modal === 'reassign'} onClose={() => setModal(null)} month={month}
        count={(slots, emptyOnly) => countReassign(dates, slots, emptyOnly, reportOf, locked)}
        onOk={(slots, emptyOnly) => {
          const master = new Map(getData().dishes.map((d) => [d.code, d]));
          for (const d of dates) {
            if (locked(d)) continue;
            const r = dayOfDate(d)?.plan;
            if (!r) continue;
            if (!r.dishes.some((x) => needs(x, slots, emptyOnly, master))) continue;
            setPlan(d, (rr) => ({ ...rr, dishes: rr.dishes.map((x) => (needs(x, slots, emptyOnly, master) ? { ...x, course: master.get(x.code)!.tags[0] } : x)) }));
          }
          setModal(null);
          flash('料理分類を振り直しました');
        }} />
    </PageA>
  );
}

function needs(x: DayDish, slots: number[], emptyOnly: boolean, master: Map<string, Dish>) {
  if (!slots.includes(x.slot) || x.substituteFor) return false;
  if (emptyOnly && x.course) return false;
  const m = master.get(x.code);
  return !!m && !!m.tags[0] && m.tags[0] !== x.course;
}
function countReassign(dates: string[], slots: number[], emptyOnly: boolean, reportOf: (d: string) => DayReport | undefined, locked: (d: string) => boolean) {
  const master = new Map(getData().dishes.map((d) => [d.code, d]));
  let n = 0;
  for (const d of dates) { if (locked(d)) continue; n += reportOf(d)?.dishes.filter((x) => needs(x, slots, emptyOnly, master)).length ?? 0; }
  return n;
}

/** 小さな表示だけの窓（Esc と外側のクリックで閉じる） */
export function Popover({ x, y, onClose, children }: { x: number; y: number; onClose: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const down = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) onClose(); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    const t = window.setTimeout(() => window.addEventListener('mousedown', down), 0);
    window.addEventListener('keydown', key);
    return () => { window.clearTimeout(t); window.removeEventListener('mousedown', down); window.removeEventListener('keydown', key); };
  }, [onClose]);
  const left = Math.min(x, window.innerWidth - 340);
  return (
    <div ref={ref} role="dialog" style={{ position: 'fixed', left, top: y + 4, zIndex: 160, background: C.surface, border: '1px solid ' + C.line, borderRadius: 10, boxShadow: '0 10px 30px rgba(20,30,40,.18)', padding: 12, maxWidth: 320 }}>
      {children}
    </div>
  );
}

function NutrientPick({ open, value, onClose, onOk }: { open: boolean; value: number[]; onClose: () => void; onOk: (v: number[]) => void }) {
  const [v, setV] = useState<number[]>(value);
  useEffect(() => { if (open) setV(value); }, [open, value]);
  return (
    <Modal open={open} onClose={onClose} width={460} title="表示する栄養素">
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
        {NUTRIENTS.map((n, k) => (
          <label key={n.key} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 14 }}>
            <input type="checkbox" checked={v.includes(k)} onChange={() => setV((x) => (x.includes(k) ? x.filter((y) => y !== k) : [...x, k].sort((a, b) => a - b)))} />{n.name}
          </label>
        ))}
      </div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}>
        <button type="button" onClick={onClose} style={btn(C.textSub)}>キャンセル</button>
        <button type="button" disabled={!v.length || v.length > 6} onClick={() => onOk(v)} style={{ ...btn(C.accent, true), opacity: !v.length || v.length > 6 ? 0.5 : 1 }}>決定</button>
      </div>
      {v.length > 6 && <div style={{ color: C.danger, fontSize: 12, marginTop: 6, textAlign: 'right' }}>6つまで選べます</div>}
    </Modal>
  );
}

function ReassignModal({ open, onClose, month, count, onOk }: { open: boolean; onClose: () => void; month: string; count: (slots: number[], emptyOnly: boolean) => number; onOk: (slots: number[], emptyOnly: boolean) => void }) {
  const [slots, setSlots] = useState<number[]>([1, 3, 5]);
  const [emptyOnly, setEmptyOnly] = useState(true);
  useEffect(() => { if (open) { setSlots([1, 3, 5]); setEmptyOnly(true); } }, [open]);
  const n = open ? count(slots, emptyOnly) : 0;
  return (
    <Modal open={open} onClose={onClose} width={540} title={`料理分類を振り直す（${fmtYm(month)}）`}>
      <p style={{ fontSize: 14, lineHeight: 1.7, margin: '0 0 12px' }}>
        日報の献立の料理分類を、献立マスターの料理分類に合わせます。料理分類が空のために表の列に入らない献立があるときや、マスターの料理分類を直したあとに使います。実施で確定した日は変えません。
      </p>
      <div style={{ fontSize: 13, fontWeight: 700, color: C.textSub, marginBottom: 6 }}>時間区分</div>
      <div style={{ display: 'flex', gap: 12, marginBottom: 12 }}>
        {SLOTS.map((s) => <label key={s.code} style={{ display: 'flex', gap: 4, alignItems: 'center' }}><input type="checkbox" checked={slots.includes(s.code)} onChange={() => setSlots((x) => (x.includes(s.code) ? x.filter((y) => y !== s.code) : [...x, s.code]))} />{s.name}</label>)}
      </div>
      <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 14 }}><input type="checkbox" checked={emptyOnly} onChange={(e) => setEmptyOnly(e.target.checked)} />料理分類が空の献立だけ</label>
      <div style={{ marginTop: 14, fontSize: 14 }}>変わる献立：<b data-reassign-count>{n}件</b></div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}>
        <button type="button" onClick={onClose} style={btn(C.textSub)}>キャンセル</button>
        <button type="button" disabled={!n} onClick={() => onOk(slots, emptyOnly)} style={{ ...btn(C.accent, true), opacity: n ? 1 : 0.5 }}>{n}件を振り直す</button>
      </div>
    </Modal>
  );
}

