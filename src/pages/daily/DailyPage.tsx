// 日報（型A。画面仕様 2章）。最も重要な画面。
//   上：操作行と区分行。中：献立と食数（680px）、食品と分量（828px）。下：栄養価（980px）、グラフ｜コメントと写真（528px）。
//   編集中の内容は画面の状態（draft）に持ち、［保存］で書く。［編集を取り消す］で保存した内容に戻す。

import { useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import type { Day, DayDish, DayReport, Dish, Quad, SlotCode } from '../../lib/types';
import { addDays, fmtLong, TODAY, ym } from '../../lib/today';
import { dayState, dayTotal, dishNutri, onCountChange, sumNutri } from '../../lib/calc';
import { COURSES, SLOTS, slotName } from '../../lib/nutrients';
import { calcOptions, foodsMap, getData, isDownloadDish, saveDay, saveDishes, saveSettings, saveTargets, targetOf, useData } from '../../store/data';
import { isViewOnly, setSession, useSession } from '../../store/session';
import { canEditPage } from '../../store/access';
import { useUnsaved, UNSAVED_BG } from '../../store/unsaved';
import { askConfirm } from '../../components/ConfirmDialog';
import { TitleBack } from '../../components/BackNav';
import { Toggle } from '../../components/ui';
import { copyDish } from '../../data/days';
import { PageA, panel, PanelHead, Seg, StateMark, ToolBtn, EaterSeg, SlotSeg } from '../../components/nut/parts';
import { DatePop } from '../../components/nut/DatePop';
import { Dropdown } from '../../components/nut/Dropdown';
import { DishSearch } from '../../components/nut/DishSearch';
import { FoodSearch } from '../../components/nut/FoodSearch';
import { NutriTable } from '../../components/nut/NutriTable';
import { PfcChart, RadarChart } from '../../components/nut/Charts';
import { UndoToast, useUndoToast } from '../../components/nut/UndoToast';
import { DishTable, type DishMenuAction } from './DishTable';
import { FoodTable } from './FoodTable';
import { CalcModal, ConvertModal, CountBulkModal, ExcludeModal, PriceModal, RatioModal, SaveDishModal, SetAddModal, StepsModal, StudyModal, TargetModal, WeatherModal, type SaveDishMode } from './SubModals';
import { C, FONT } from '../../tokens';

type Mode = 'plan' | 'actual';

const EMPTY: DayReport = { dishes: [] };
let idSeq = 0;
const newId = () => `n${Date.now().toString(36)}${(++idSeq).toString(36)}`;

export const cloneReport = (r: DayReport): DayReport => ({
  ...r,
  dishes: r.dishes.map((d) => ({ ...d, count: [...d.count] as Quad, items: d.items.map((it) => ({ ...it, edible: [...it.edible] as Quad })), steps: [...d.steps] })),
});
const isEmptyReport = (r: DayReport) => !r.dishes.length && !r.comment && !r.photo && !r.weather && r.temp === undefined;
const same = (a: DayReport, b: DayReport) => JSON.stringify(a) === JSON.stringify(b);

/** 開いたときの［予定｜実施］：実施で確定した日と実施のみの日は実施、それ以外は予定 */
export const initialMode = (d: Day | undefined): Mode => { const s = dayState(d); return s === 'actual' || s === 'actualOnly' ? 'actual' : 'plan'; };
/** その表示で編集のもとにする日報 */
function baseOf(d: Day | undefined, mode: Mode): DayReport {
  if (mode === 'plan') return d?.plan ? cloneReport(d.plan) : EMPTY;
  return d?.actual ? cloneReport(d.actual) : d?.plan ? cloneReport(d.plan) : EMPTY;
}
/** 区分の順に並べる（区分の中は今の順のまま） */
const slotOrder = (dishes: DayDish[]) => [...dishes].sort((a, b) => a.slot - b.slot);
/** 足すときの位置：同じ区分の中で、料理分類の順。分類のない献立はその下 */
function insertDish(list: DayDish[], d: DayDish): DayDish[] {
  const ci = (x: DayDish) => (x.course ? COURSES.indexOf(x.course) : 99);
  const out = [...list];
  let at = out.length;
  for (let i = 0; i < out.length; i++) {
    const x = out[i];
    if (x.slot > d.slot || (x.slot === d.slot && ci(x) > ci(d))) { at = i; break; }
  }
  out.splice(at, 0, d);
  return out;
}

export function DailyPage({ onNavigate }: { onNavigate: (label: string) => void }) {
  const ses = useSession();
  const data = useData();
  const date = ses.day;
  const day = data.days[date];
  const state = dayState(day);
  const fm = foodsMap(data.foods);
  const opt = calcOptions(data.settings);
  const [mode, setMode] = useState<Mode>(() => initialMode(day));
  const base = useMemo(() => baseOf(day, mode), [day, mode]);
  const [draft, setDraft] = useState<DayReport>(base);
  useEffect(() => { setDraft(base); }, [base]);
  const dirty = !same(draft, base);
  useUnsaved('nut:日報', '日報', dirty);

  const canEdit = canEditPage('日報', ses.access) && !isViewOnly(ses);
  const lockedPlan = mode === 'plan' && !!day?.fixed;
  const readOnly = !canEdit || lockedPlan;

  const [slotFilter, setSlotFilter] = useState(0);
  const dishes = useMemo(() => slotOrder(draft.dishes), [draft.dishes]);
  const [selDish, setSelDish] = useState<string | null>(null);
  const [selFood, setSelFood] = useState<string | null>(null);
  useEffect(() => {
    if (!selDish || !dishes.some((d) => d.id === selDish)) setSelDish(dishes.find((d) => !slotFilter || d.slot === slotFilter)?.id ?? null);
  }, [dishes, selDish, slotFilter]);
  const cur = dishes.find((d) => d.id === selDish) ?? null;

  const undo = useUndoToast();
  const [notice, setNotice] = useState('');
  const noticeTimer = useRef<number | undefined>(undefined);
  const flash = (m: string) => { setNotice(m); window.clearTimeout(noticeTimer.current); noticeTimer.current = window.setTimeout(() => setNotice(''), 2400); };

  // 開くモーダル
  const [modal, setModal] = useState<null | 'dish' | 'replace' | 'food' | 'weather' | 'count' | 'save' | 'steps' | 'convert' | 'study' | 'price' | 'set' | 'ratio' | 'calc' | 'exclude' | 'target'>(null);
  const [target, setTarget] = useState<string | null>(null);
  const close = () => { setModal(null); setTarget(null); };
  const [addSlot, setAddSlot] = useState<SlotCode>(3);
  const [tab, setTab] = useState<'graph' | 'comment'>('graph');
  const compact = ses.dailyCompact;

  /* ── 移動 ───────────── */
  const confirmLeave = async () => {
    if (!dirty) return true;
    return askConfirm({ title: '保存していない変更があります', message: '変更を破棄して移りますか。', okLabel: '破棄して移る', cancelLabel: '戻る', danger: true });
  };
  const goDate = async (d: string) => {
    if (d === date) return;
    if (!(await confirmLeave())) return;
    setSession({ day: d });
    setMode(initialMode(getData().days[d]));
    setSlotFilter(0); setSelDish(null); setSelFood(null); undo.hide();
  };
  const switchMode = async (m: Mode) => {
    if (m === mode) return;
    if (!(await confirmLeave())) return;
    setMode(m); setSelFood(null); undo.hide();
  };

  /* ── 編集 ───────────── */
  const edit = (fn: (r: DayReport) => DayReport) => setDraft((r) => fn(r));
  const patchDish = (id: string, fn: (d: DayDish) => DayDish) => edit((r) => ({ ...r, dishes: r.dishes.map((d) => (d.id === id ? fn(d) : d)) }));
  const removeWithUndo = (text: string, fn: (r: DayReport) => DayReport) => {
    const before = draft;
    setDraft(fn(draft));
    undo.show(text, () => setDraft(before));
  };
  const setCount = (d: DayDish, count: Quad): DayDish => ({ ...d, count, items: d.items.map((it) => ({ ...it, edible: onCountChange(it.edible, d.count, count, data.settings.qtyMode) })) });
  const defaultCount = (slot: number): Quad => {
    const same = dishes.find((d) => d.slot === slot && !d.substituteFor);
    if (same) return [...same.count] as Quad;
    const lunch = dishes.find((d) => d.slot === 3 && !d.substituteFor);
    return lunch ? ([...lunch.count] as Quad) : [0, 0, 0, 0];
  };
  const addDishes = (ms: Dish[], slot: SlotCode) => {
    let list = draft.dishes;
    let last: string | null = null;
    for (const m of ms) {
      const dd = { ...copyDish(m, slot, defaultCount(slot)), id: newId() };
      list = insertDish(slotOrder(list), dd);
      last = dd.id;
    }
    setDraft({ ...draft, dishes: list });
    if (last) setSelDish(last);
  };
  const emptySlot = () => (SLOTS.find((s) => !dishes.some((d) => d.slot === s.code))?.code ?? (slotFilter || 3)) as SlotCode;

  const onDishMenu = (a: DishMenuAction) => {
    const d = draft.dishes.find((x) => x.id === a.id);
    if (!d) return;
    setTarget(a.id);
    if (a.kind === 'replace') setModal('replace');
    if (a.kind === 'rename') setModal('save');
    if (a.kind === 'steps') setModal('steps');
    if (a.kind === 'reload') {
      const m = data.dishes.find((x) => x.code === d.code);
      if (!m) { flash('マスターにない献立です'); return; }
      const before = draft;
      patchDish(d.id, (x) => ({ ...x, name: m.name, items: m.items.map((it) => ({ ...it, edible: [...it.edible] as Quad })), steps: [...m.steps] }));
      undo.show(`${m.name}をマスターから読み込みました`, () => setDraft(before));
    }
    if (a.kind === 'delete') removeWithUndo(`${d.name}を削除しました`, (r) => ({ ...r, dishes: r.dishes.filter((x) => x.id !== d.id && x.substituteFor !== d.id) }));
  };

  /* ── 保存 ───────────── */
  const canSave = !readOnly && (dirty || (mode === 'actual' && state === 'plan'));
  const save = async () => {
    if (!canSave) return;
    const rep = isEmptyReport(draft) ? undefined : draft;
    if (mode === 'plan') {
      // 実施のみの日に予定を入れたら、実施で確定した日にする
      saveDay(date, { date, plan: rep, actual: day?.actual, fixed: !!day?.actual && !!rep });
    } else {
      if (day?.plan && !day.fixed) {
        const ok = await askConfirm({ title: '実施を保存', message: '実施を保存すると、予定は直せなくなります。', okLabel: '実施を保存する', cancelLabel: '戻る' });
        if (!ok) return;
      }
      saveDay(date, { date, plan: day?.plan, actual: rep, fixed: !!day?.plan && !!rep });
    }
    undo.hide();
    flash('保存しました');
  };
  const revert = () => { setDraft(base); undo.hide(); };
  const discardActual = async () => {
    const ok = await askConfirm({ title: '実施を破棄', message: '実施の内容を破棄して、予定を直せるようにします。破棄した実施は戻せません。', okLabel: '実施を破棄する', cancelLabel: '戻る', danger: true });
    if (!ok || !day) return;
    saveDay(date, { date, plan: day.plan, fixed: false });
    setMode('plan');
  };
  const deleteDay = async () => {
    const ok = await askConfirm({ title: 'この日報を削除', message: `${fmtLong(date)}の日報（予定と実施）を削除します。削除した日報は戻せません。`, okLabel: '削除する', cancelLabel: '戻る', danger: true });
    if (!ok) return;
    saveDay(date, null);
    setMode('plan');
    flash('削除しました');
  };

  // Ctrl+S で保存
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); void save(); } };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  });

  /* ── 栄養価 ───────────── */
  const eater = ses.eater;
  const tgtSet = targetOf(data.targets, ym(date));
  const tgt = tgtSet?.[eater];
  const total = dayTotal(dishes, eater, fm, opt);
  const curSlot = (slotFilter || cur?.slot) as SlotCode | undefined;
  const nutriRows = [
    { key: 'dish', label: '献立計', sub: cur?.name ?? '', value: cur ? dishNutri(cur, eater, fm, opt) : null },
    { key: 'slot', label: '区分計', sub: curSlot ? slotName(curSlot) : '', value: curSlot ? sumNutri(dishes, eater, fm, opt, curSlot) : null },
    { key: 'day', label: '1日計', value: total },
  ];

  /* ── 表示 ───────────── */
  const shownDishes = dishes.filter((d) => !slotFilter || d.slot === slotFilter);
  const foodCount = shownDishes.reduce((n, d) => n + d.items.length, 0);
  const lineColor = mode === 'actual' ? C.actual : C.plan;
  // 状態の印は、表示中の［予定｜実施］ではなく、その日の状態を出す（保存するまでは変えない）
  const stateNow = state === 'none' ? null : state;
  const photoRef = useRef<HTMLInputElement>(null);
  const masterOf = (code: string) => data.dishes.find((d) => d.code === code);
  const nextCode = () => {
    const max = data.dishes.filter((d) => !isDownloadDish(d.code)).reduce((m, d) => Math.max(m, Number(d.code)), 0);
    return String(Math.min(89999, max + 1)).padStart(5, '0');
  };
  const targetDish = draft.dishes.find((d) => d.id === target) ?? null;

  const iconBtn: CSSProperties = { height: 30, minWidth: 30, padding: '0 6px', border: '1px solid ' + C.inputLine, borderRadius: 7, background: C.surface, cursor: 'pointer', fontFamily: 'inherit', fontSize: 13, color: C.text, flex: 'none' };

  return (
    <PageA data-daily style={{ background: dirty ? UNSAVED_BG : undefined }}>
      {/* 操作行 */}
      <div data-op-row style={{ height: 44, flex: 'none', display: 'flex', alignItems: 'center', gap: 8, background: C.surface, border: '1px solid ' + C.line, borderBottom: '2px solid ' + lineColor, borderRadius: 10, padding: '0 10px', minWidth: 0 }}>
        <h1 style={{ margin: 0, fontFamily: FONT.head, fontSize: 17, fontWeight: 700, whiteSpace: 'nowrap', display: 'flex', alignItems: 'center' }}>日報<TitleBack accent={C.accent} /></h1>
        <span style={{ width: 1, height: 22, background: C.line }} />
        <button type="button" aria-label="前の日" onClick={() => goDate(addDays(date, -1))} style={iconBtn}>◀</button>
        <b data-date style={{ fontSize: 15, whiteSpace: 'nowrap', minWidth: 150, textAlign: 'center' }}>{fmtLong(date)}</b>
        <button type="button" aria-label="次の日" onClick={() => goDate(addDays(date, 1))} style={iconBtn}>▶</button>
        <button type="button" onClick={() => goDate(TODAY)} style={{ ...iconBtn, fontWeight: 700 }}>今日</button>
        <DatePop value={date} onPick={goDate} />
        <button type="button" data-weather onClick={() => setModal('weather')} disabled={readOnly} className="tool-btn" style={{ ...iconBtn, padding: '0 10px' }} title="天気と気温">
          {draft.weather || draft.temp !== undefined ? `${draft.weather ?? ''} ${draft.temp !== undefined ? draft.temp + '℃' : ''}` : '天気'}
        </button>
        <Seg size="md" color={lineColor} value={mode} onChange={(m) => void switchMode(m)} items={[{ value: 'plan', label: '予定' }, { value: 'actual', label: '実施' }]} />
        {stateNow && <StateMark state={stateNow} />}
        <span style={{ flex: 1 }} />
        {dirty && <span data-unsaved style={{ fontSize: 12, fontWeight: 700, color: C.warn, background: C.warnSoft, border: '1px solid ' + C.warnLine, borderRadius: 5, padding: '2px 8px', whiteSpace: 'nowrap' }}>未保存</span>}
        {notice && <span role="status" style={{ fontSize: 13, color: C.ok, fontWeight: 700, whiteSpace: 'nowrap' }}>{notice}</span>}
        <ToolBtn data-revert onClick={revert} disabled={!dirty} style={{ height: 30 }}>編集を取り消す</ToolBtn>
        <ToolBtn data-save primary onClick={() => void save()} disabled={!canSave} style={{ height: 30, padding: '0 16px' }}>保存</ToolBtn>
        <Dropdown label="印刷 ▾" items={[
          { label: '日報アラカルト', onClick: () => onNavigate('帳票の印刷') },
          { label: '写真付きカラー日報', onClick: () => onNavigate('帳票の印刷') },
          { label: '調理指示書', onClick: () => onNavigate('帳票の印刷') },
        ]} />
        <Dropdown label="…" ariaLabel="その他" items={[
          { label: '献立検討表', onClick: () => setModal('study') },
          { label: '献立の金額', onClick: () => setModal('price') },
          { label: 'この区分を削除', disabled: readOnly || !curSlot, onClick: () => curSlot && removeWithUndo(`${slotName(curSlot)}の献立を削除しました`, (r) => ({ ...r, dishes: r.dishes.filter((d) => d.slot !== curSlot) })), sep: true, danger: true },
          { label: 'この日報を削除', disabled: !canEdit || state === 'none', onClick: () => void deleteDay(), danger: true },
        ]} />
      </div>

      {/* 区分行 */}
      <div data-slot-row style={{ height: 34, flex: 'none', display: 'flex', alignItems: 'center', gap: 10, padding: '0 4px', minWidth: 0 }}>
        <SlotSeg value={slotFilter} onChange={setSlotFilter} />
        <span style={{ fontSize: 13, color: C.textSub, whiteSpace: 'nowrap' }}>献立 {shownDishes.length}・食品 {foodCount}</span>
        <span style={{ flex: 1 }} />
        {day?.fixed && <span title="実施で確定した日" aria-label="実施で確定" style={{ fontSize: 13, color: C.actual, whiteSpace: 'nowrap' }}>🔒 確定</span>}
        <label style={{ fontSize: 13, display: 'inline-flex', alignItems: 'center', gap: 6, whiteSpace: 'nowrap' }} title="食数を変えたときの分量">
          <select value={data.settings.qtyMode} onChange={(e) => saveSettings({ qtyMode: e.target.value as 'perPerson' | 'total' })} style={{ height: 28, fontFamily: 'inherit', fontSize: 13, border: '1px solid ' + C.inputLine, borderRadius: 6 }}>
            <option value="perPerson">1人あたりを維持</option>
            <option value="total">総量を維持</option>
          </select>
        </label>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, whiteSpace: 'nowrap' }}>比率 <Toggle on={data.settings.ratioOn} onChange={(v) => saveSettings({ ratioOn: v })} /></span>
        <Seg size="sm" value={data.settings.qtyView} onChange={(v) => saveSettings({ qtyView: v })} items={[{ value: 'edible', label: '可食量' }, { value: 'usage', label: '使用量' }]} />
      </div>

      {lockedPlan && (
        <div data-locked-band role="note" style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 12, padding: '6px 12px', background: C.actualSoft, border: '1px solid ' + C.actual, borderRadius: 8, fontSize: 13 }}>
          <span>実施で確定した日です。予定を直すには、実施の内容を破棄します。</span>
          {canEdit && <ToolBtn danger onClick={() => void discardActual()}>実施を破棄して予定を直す</ToolBtn>}
        </div>
      )}

      {/* 上の表 */}
      <div className="fill-y" style={{ flex: 1, minHeight: 0, display: 'grid', gridTemplateColumns: '680fr 828fr', gap: 8 }}>
        <section style={panel} aria-label="献立と食数">
          <PanelHead title="献立と食数">
            <ToolBtn data-add-dish disabled={readOnly} onClick={() => { setAddSlot(emptySlot()); setModal('dish'); }}>＋献立</ToolBtn>
            <ToolBtn disabled={readOnly} onClick={() => setModal('set')}>セットから</ToolBtn>
            <ToolBtn disabled={readOnly || !dishes.length} onClick={() => setModal('count')}>食数をまとめて変更</ToolBtn>
            <span style={{ flex: 1 }} />
            <Dropdown label="…" ariaLabel="献立のその他" items={[
              { label: '新しい献立を登録', disabled: readOnly || !cur, onClick: () => { if (cur) { setTarget(cur.id); setModal('save'); } } },
              { label: 'マスターを読み込む', disabled: readOnly || !cur, onClick: () => cur && onDishMenu({ kind: 'reload', id: cur.id }) },
              { label: '選んだ行を削除', disabled: readOnly || !cur, danger: true, onClick: () => cur && onDishMenu({ kind: 'delete', id: cur.id }) },
            ]} buttonStyle={{ height: 28 }} />
          </PanelHead>
          <div data-dish-scroll style={{ flex: 1, minHeight: 0, overflow: 'auto' }}>
            <DishTable dishes={dishes} selected={selDish} onSelect={setSelDish} readOnly={readOnly} slotFilter={slotFilter}
              onChange={(id, p, countEater) => patchDish(id, (d) => (countEater !== undefined && p.count ? setCount(d, p.count) : { ...d, ...p }))}
              onBulkCount={(e, v) => edit((r) => ({ ...r, dishes: r.dishes.map((d) => ((slotFilter && d.slot !== slotFilter) || d.substituteFor ? d : setCount(d, d.count.map((c, k) => (k === e ? v : c)) as Quad))) }))}
              onMove={(id, dir) => edit((r) => {
                const list = slotOrder(r.dishes);
                const i = list.findIndex((d) => d.id === id);
                const j = i + dir;
                if (j < 0 || j >= list.length || list[j].slot !== list[i].slot) return r;
                [list[i], list[j]] = [list[j], list[i]];
                return { ...r, dishes: list };
              })}
              onMenu={onDishMenu} />
          </div>
        </section>
        <section style={panel} aria-label="食品と分量">
          <PanelHead title="食品と分量">
            <ToolBtn data-add-food disabled={readOnly || !cur} onClick={() => setModal('food')}>＋食品</ToolBtn>
            <ToolBtn disabled={readOnly || !cur || !cur.items.length} onClick={() => { if (cur) { setTarget(cur.id); setModal('convert'); } }}>分量をまとめて変換</ToolBtn>
            {cur && <span style={{ fontSize: 12, color: C.textSub, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{cur.name}</span>}
          </PanelHead>
          <div data-food-scroll style={{ flex: 1, minHeight: 0, overflow: 'auto' }}>
            <FoodTable dishes={dishes} foods={fm} selectedDish={selDish} selectedFood={selFood} onSelectFood={(k) => { setSelFood(k); setSelDish(k.split(':')[0]); }} onSelectDish={setSelDish}
              readOnly={readOnly} view={data.settings.qtyView} ratio={data.settings.ratio} ratioOn={data.settings.ratioOn} slotFilter={slotFilter}
              onRatioClick={() => setModal('ratio')}
              onEdible={(id, idx, edible) => patchDish(id, (d) => ({ ...d, items: d.items.map((it, i) => (i === idx ? { ...it, edible } : it)) }))}
              onDelete={(id, idx) => {
                const d = draft.dishes.find((x) => x.id === id);
                const name = fm.get(d?.items[idx]?.food ?? '')?.name ?? '食品';
                removeWithUndo(`${name}を削除しました`, (r) => ({ ...r, dishes: r.dishes.map((x) => (x.id === id ? { ...x, items: x.items.filter((_, i) => i !== idx) } : x)) }));
              }} />
          </div>
        </section>
      </div>

      {/* 下段 */}
      {compact ? (
        <section data-nutri-compact style={{ ...panel, flex: 'none' }} aria-label="栄養価">
          <div style={{ display: 'flex', alignItems: 'stretch' }}>
            <div style={{ flex: 1, minWidth: 0 }}><NutriTable rows={nutriRows} total={total} target={tgt} rounding={data.settings.rounding} compact /></div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4, padding: 6, borderLeft: '1px solid ' + C.lineSoft, justifyContent: 'center' }}>
              <EaterSeg value={eater} onChange={(v) => setSession({ eater: v })} />
              <ToolBtn data-compact-toggle onClick={() => setSession({ dailyCompact: false })}>栄養価を開く</ToolBtn>
            </div>
          </div>
        </section>
      ) : (
        <div data-bottom style={{ height: 214, flex: 'none', display: 'grid', gridTemplateColumns: '980fr 528fr', gap: 8 }}>
          <section style={panel} aria-label="栄養価">
            <PanelHead title="栄養価">
              <EaterSeg value={eater} onChange={(v) => setSession({ eater: v })} />
              <span style={{ flex: 1 }} />
              <ToolBtn disabled={!canEdit} onClick={() => setModal('target')}>目標を直す</ToolBtn>
              <ToolBtn disabled={!canEdit} onClick={() => setModal('calc')}>計算方式</ToolBtn>
              <ToolBtn disabled={!canEdit} onClick={() => setModal('exclude')}>集計区分</ToolBtn>
              <ToolBtn data-compact-toggle onClick={() => setSession({ dailyCompact: true })}>栄養価を閉じる</ToolBtn>
            </PanelHead>
            <div style={{ flex: 1, minHeight: 0, overflow: 'auto' }}>
              <NutriTable rows={nutriRows} total={total} target={tgt} rounding={data.settings.rounding} />
            </div>
          </section>
          <section style={panel} aria-label="グラフとコメント">
            <div role="tablist" style={{ height: 34, flex: 'none', display: 'flex', alignItems: 'stretch', borderBottom: '1px solid ' + C.lineSoft, background: C.surfaceSub }}>
              {(['graph', 'comment'] as const).map((t) => {
                const on = tab === t;
                const dot = t === 'comment' && (draft.comment || draft.photo);
                return (
                  <button key={t} type="button" role="tab" aria-selected={on} onClick={() => setTab(t)}
                    style={{ border: 'none', borderBottom: on ? '2px solid ' + C.accent : '2px solid transparent', background: on ? C.surface : 'transparent', color: on ? C.accentDark : C.textSub, padding: '0 14px', fontWeight: 700, fontSize: 13, cursor: 'pointer', fontFamily: 'inherit', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    {t === 'graph' ? 'グラフ' : 'コメントと写真'}{dot && <span aria-label="入力あり" style={{ width: 7, height: 7, borderRadius: 4, background: C.accent }} />}
                  </button>
                );
              })}
            </div>
            {tab === 'graph' ? (
              <div data-graphs style={{ flex: 1, minHeight: 0, display: 'flex', alignItems: 'center', justifyContent: 'space-around', padding: '0 6px', overflow: 'hidden' }}>
                <PfcChart value={total} target={tgt} size={156} />
                <RadarChart value={total} target={tgt} size={172} />
              </div>
            ) : (
              <div style={{ flex: 1, minHeight: 0, display: 'grid', gridTemplateColumns: '1fr 180px', gap: 8, padding: 8 }}>
                <textarea data-comment value={draft.comment ?? ''} disabled={readOnly} onChange={(e) => edit((r) => ({ ...r, comment: e.target.value || undefined }))} placeholder="この日のコメント"
                  style={{ resize: 'none', border: '1px solid ' + C.inputLine, borderRadius: 8, padding: 8, fontFamily: 'inherit', fontSize: 13, minHeight: 0 }} />
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, minHeight: 0 }}>
                  <div style={{ flex: 1, minHeight: 0, border: '1px dashed ' + C.inputLine, borderRadius: 8, overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center', background: C.surfaceSub }}>
                    {draft.photo ? <img src={draft.photo} alt="給食の写真" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <span style={{ fontSize: 12, color: C.textSub }}>写真なし</span>}
                  </div>
                  <div style={{ display: 'flex', gap: 4 }}>
                    <ToolBtn disabled={readOnly} onClick={() => photoRef.current?.click()}>{draft.photo ? '入れ替え' : '追加'}</ToolBtn>
                    {draft.photo && <ToolBtn danger disabled={readOnly} onClick={() => removeWithUndo('写真を削除しました', (r) => ({ ...r, photo: undefined }))}>削除</ToolBtn>}
                  </div>
                  <input ref={photoRef} type="file" accept="image/*" hidden onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const rd = new FileReader();
                    rd.onload = () => edit((r) => ({ ...r, photo: String(rd.result) }));
                    rd.readAsDataURL(f);
                    e.target.value = '';
                  }} />
                </div>
              </div>
            )}
          </section>
        </div>
      )}

      <UndoToast msg={undo.msg} onDone={undo.hide} />

      {/* モーダル */}
      <DishSearch open={modal === 'dish'} onClose={close} baseDate={date}
        title="献立を追加" head={<>追加先 <SlotSeg value={addSlot} onChange={(v) => setAddSlot((v || 3) as SlotCode)} /></>}
        onPick={(ms) => { addDishes(ms, addSlot); close(); }} />
      <DishSearch open={modal === 'replace'} single onClose={close} baseDate={date} title="別の献立に入れ替える" initialCourse={targetDish?.course}
        onPick={([m]) => {
          if (targetDish && m) {
            const before = draft;
            patchDish(targetDish.id, (d) => ({ ...copyDish(m, d.slot, d.count), id: d.id, substituteFor: d.substituteFor, inTotal: d.inTotal }));
            undo.show(`${targetDish.name}を${m.name}に入れ替えました`, () => setDraft(before));
          }
          close();
        }} />
      <FoodSearch open={modal === 'food'} onClose={close} onPick={(fs) => {
        if (cur) patchDish(cur.id, (d) => ({ ...d, items: [...d.items, ...fs.filter((f) => !d.items.some((it) => it.food === f.code)).map((f) => ({ food: f.code, edible: [0, 0, 0, 0] as Quad }))] }));
        close();
      }} />
      <WeatherModal open={modal === 'weather'} value={{ weather: draft.weather, temp: draft.temp }} onClose={close} onOk={(w, t) => { edit((r) => ({ ...r, weather: w, temp: t })); close(); }} />
      <CountBulkModal open={modal === 'count'} onClose={close} dishes={dishes} onOk={(slots, counts) => {
        edit((r) => ({ ...r, dishes: r.dishes.map((d) => (!slots.includes(d.slot) || d.substituteFor ? d : setCount(d, d.count.map((c, e) => counts[e] ?? c) as Quad))) }));
        close();
      }} />
      <SaveDishModal open={modal === 'save'} onClose={close} dish={targetDish} master={targetDish ? masterOf(targetDish.code) : undefined} foods={fm}
        nextCode={nextCode()} canOverwrite={!!targetDish && !isDownloadDish(targetDish.code) && !!masterOf(targetDish.code)}
        onOk={(m: SaveDishMode, name) => {
          if (!targetDish) return;
          if (m === 'rename') patchDish(targetDish.id, (d) => ({ ...d, name }));
          if (m === 'overwrite') {
            saveDishes(data.dishes.map((x) => (x.code === targetDish.code ? { ...x, name, items: targetDish.items.map((it) => ({ ...it, edible: [...it.edible] as Quad })), steps: [...targetDish.steps] } : x)));
            patchDish(targetDish.id, (d) => ({ ...d, name }));
            flash('献立マスターを上書きしました');
          }
          if (m === 'new') {
            const code = nextCode();
            const src = masterOf(targetDish.code);
            const nd: Dish = { code, name, kana: '', tags: [targetDish.course ?? src?.tags[0] ?? '', src?.tags[1] ?? '', src?.tags[2] ?? ''], items: targetDish.items.map((it) => ({ ...it, edible: [...it.edible] as Quad })), steps: [...targetDish.steps] };
            saveDishes([...data.dishes, nd]);
            patchDish(targetDish.id, (d) => ({ ...d, code, name }));
            flash(`${code} として登録しました`);
          }
          close();
        }} />
      <StepsModal open={modal === 'steps'} onClose={close} dish={targetDish} foods={fm} readOnly={readOnly}
        onOk={(prep, steps) => { if (targetDish) patchDish(targetDish.id, (d) => ({ ...d, steps, items: d.items.map((it, i) => ({ ...it, prep: prep[i] || undefined })) })); close(); }} />
      <ConvertModal open={modal === 'convert'} onClose={close} dish={targetDish} foods={fm} ratio={data.settings.ratio}
        onOk={(eds) => { if (targetDish) patchDish(targetDish.id, (d) => ({ ...d, items: d.items.map((it, i) => ({ ...it, edible: eds[i] ?? it.edible })) })); close(); }} />
      <StudyModal open={modal === 'study'} onClose={close} report={draft} foods={fm} eater={eater} />
      <PriceModal open={modal === 'price'} onClose={close} report={draft} foods={fm} readOnly={readOnly} onOk={(prices) => { edit((r) => ({ ...r, prices })); close(); }} />
      <SetAddModal open={modal === 'set'} onClose={close} sets={data.sets} dishes={data.dishes} onOk={(items) => {
        let list = draft.dishes;
        for (const { slot, dish } of items) list = insertDish(slotOrder(list), { ...copyDish(dish, slot, defaultCount(slot)), id: newId() });
        setDraft({ ...draft, dishes: list });
        close();
      }} />
      <RatioModal open={modal === 'ratio'} onClose={close} ratio={data.settings.ratio} onOk={(r) => { saveSettings({ ratio: r }); close(); }} />
      <CalcModal open={modal === 'calc'} onClose={close} settings={data.settings} onOk={(p) => { saveSettings(p); close(); }} />
      <ExcludeModal open={modal === 'exclude'} onClose={close} excluded={data.settings.excluded} onOk={(ex) => { saveSettings({ excluded: ex }); close(); }} />
      <TargetModal open={modal === 'target'} onClose={close} month={ym(date)} target={tgtSet} eater={eater} onOk={(t) => { saveTargets({ ...data.targets, [ym(date)]: t }); close(); }} />
    </PageA>
  );
}
