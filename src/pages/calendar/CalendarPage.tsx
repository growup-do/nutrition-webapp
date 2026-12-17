// カレンダー（型A。画面仕様 4章）。月〜日の7列×5〜6週。
//   日の選択：クリック、Ctrl（⌘）、Shift。選ぶと操作行の右側が選択中の操作に入れ替わる。右クリックでも同じ項目を出す。
//   コピー、貼り付け、入れ替え、削除はすぐに保存し、トーストに［元に戻す］を出す。

import { useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import type { Day, DayReport, Food, Quad } from '../../lib/types';
import { addDays, addMonths, dayOf, daysOfMonth, fmtMd, fmtYm, HOLIDAYS, isOffDay, weekday, ym } from '../../lib/today';
import { dayState, diff, diffLabel, fmt, onCountChange, shownReport } from '../../lib/calc';
import { EATERS, NUTRIENTS, SLOTS } from '../../lib/nutrients';
import { dayNutri, visibleDishes, weeksOf } from '../../lib/month';
import { calcOptions, foodsMap, getData, saveDays, targetOf, useData } from '../../store/data';
import { isViewOnly, setSession, useSession } from '../../store/session';
import { canEditPage } from '../../store/access';
import { askConfirm } from '../../components/ConfirmDialog';
import { TitleBack } from '../../components/BackNav';
import { Modal } from '../../components/Modal';
import { btn, HelpTip, input, numInput } from '../../components/ui';
import { EaterSeg, PageA, Seg, StateMark, ToolBtn } from '../../components/nut/parts';
import { Legend, MonthPop } from '../../components/nut/DatePop';
import { Dropdown } from '../../components/nut/Dropdown';
import { FoodSearch } from '../../components/nut/FoodSearch';
import { UndoToast, useUndoToast } from '../../components/nut/UndoToast';
import { Popover } from './CalDailyPage';
import { cloneReport } from '../daily/DailyPage';
import { C, FONT } from '../../tokens';

const WEEK = ['月', '火', '水', '木', '金', '土', '日'];
let idSeq = 0;
const newId = () => `k${Date.now().toString(36)}${(++idSeq).toString(36)}`;
/** 写すときは献立の id を付け直す（代替献立のつながりも付け直す） */
function copyReport(r: DayReport): DayReport {
  const c = cloneReport(r);
  const map = new Map(c.dishes.map((d) => [d.id, newId()]));
  c.dishes = c.dishes.map((d) => ({ ...d, id: map.get(d.id)!, substituteFor: d.substituteFor ? map.get(d.substituteFor) : undefined }));
  return c;
}

/** コピーした日（画面を移っても残す） */
let clipboard: { from: string; report: DayReport }[] = [];

export function CalendarPage({ onNavigate }: { onNavigate: (label: string) => void }) {
  const ses = useSession();
  const data = useData();
  const fm = foodsMap(data.foods);
  const opt = calcOptions(data.settings);
  const month = ses.month;
  const eater = ses.eater;
  const canEdit = canEditPage('カレンダー', ses.access) && !isViewOnly(ses);
  const [view, setView] = useState<'menu' | 'nutri'>('menu');
  const [slots, setSlots] = useState<number[]>([1, 3, 5]);
  const [q, setQ] = useState('');
  const [sel, setSel] = useState<string[]>([]);
  const anchor = useRef<string | null>(null);
  const [clip, setClip] = useState(clipboard.length);
  const [ctx, setCtx] = useState<{ x: number; y: number } | null>(null);
  const [more, setMore] = useState<{ date: string; x: number; y: number } | null>(null);
  const [modal, setModal] = useState<null | 'count' | 'cycle' | 'replace' | 'bulkDelete'>(null);
  const [filterOpen, setFilterOpen] = useState(false);
  const [filter, setFilter] = useState({ tag: '', twice: false });
  const undo = useUndoToast();
  const [notice, setNotice] = useState('');
  const flash = (m: string) => { setNotice(m); window.setTimeout(() => setNotice(''), 2800); };
  const weeks = weeksOf(month);
  const dates = daysOfMonth(month);

  useEffect(() => { setSel([]); }, [month]);

  // 2回以上使った献立（この月）
  const useCount = useMemo(() => {
    const m = new Map<string, number>();
    for (const d of dates) for (const x of visibleDishes(shownReport(data.days[d]))) m.set(x.code, (m.get(x.code) ?? 0) + 1);
    return m;
  }, [data.days, month]); // eslint-disable-line react-hooks/exhaustive-deps
  const filtering = !!(q.trim() || filter.tag.trim() || filter.twice);
  const hit = (name: string, code: string, tags: string[] | undefined) => {
    if (q.trim() && !name.includes(q.trim())) return false;
    if (filter.tag.trim() && !(tags ?? []).some((t) => t.includes(filter.tag.trim()))) return false;
    if (filter.twice && (useCount.get(code) ?? 0) < 2) return false;
    return true;
  };
  const tagsOf = useMemo(() => new Map(data.dishes.map((d) => [d.code, d.tags as string[]])), [data.dishes]);

  /* ── 選択 ───────────── */
  const clickDay = (d: string, e: React.MouseEvent) => {
    if (e.shiftKey && anchor.current) {
      const [a, b] = [anchor.current, d].sort();
      const range: string[] = [];
      for (let x = a; x <= b; x = addDays(x, 1)) range.push(x);
      setSel(range);
    } else if (e.ctrlKey || e.metaKey) {
      setSel((s) => (s.includes(d) ? s.filter((x) => x !== d) : [...s, d].sort()));
      anchor.current = d;
    } else {
      setSel([d]);
      anchor.current = d;
    }
  };

  /* ── 操作 ───────────── */
  const isFixed = (d: string) => !!data.days[d]?.fixed || dayState(data.days[d]) === 'actualOnly';
  const withUndo = (text: string, patch: Record<string, Day | null>) => {
    const before: Record<string, Day | null> = {};
    for (const d of Object.keys(patch)) before[d] = getData().days[d] ?? null;
    saveDays(patch);
    undo.show(text, () => saveDays(before));
  };
  const copy = () => {
    const src = sel.filter((d) => shownReport(data.days[d])?.dishes.length);
    if (!src.length) { flash('コピーする日報がありません'); return; }
    clipboard = src.map((d) => ({ from: d, report: cloneReport(shownReport(data.days[d])!) }));
    setClip(clipboard.length);
    flash(`${src.length}日分をコピーしました`);
  };
  const paste = async () => {
    if (!sel.length || !clipboard.length) return;
    const start = sel[0];
    const targets = clipboard.map((_, i) => addDays(start, i));
    const fixed = targets.filter(isFixed);
    const over = targets.filter((d) => !isFixed(d) && data.days[d]);
    if (over.length) {
      const ok = await askConfirm({ title: '日報を上書きします', message: <>次の日の日報を上書きします。<br />{over.map(fmtMd).join('、')}{fixed.length ? <><br />実施で確定した日（{fixed.map(fmtMd).join('、')}）には貼り付けません。</> : null}</>, okLabel: '上書きして貼り付ける', cancelLabel: '戻る' });
      if (!ok) return;
    }
    const patch: Record<string, Day | null> = {};
    clipboard.forEach((c, i) => { const d = targets[i]; if (!isFixed(d)) patch[d] = { date: d, plan: copyReport(c.report), fixed: false }; });
    if (!Object.keys(patch).length) { flash('実施で確定した日には貼り付けられません'); return; }
    withUndo(`${Object.keys(patch).length}日分を貼り付けました`, patch);
    setSel(Object.keys(patch));
  };
  const swap = () => {
    if (sel.length !== 2 || sel.some(isFixed)) return;
    const [a, b] = sel;
    const da = data.days[a], db = data.days[b];
    withUndo(`${fmtMd(a)}と${fmtMd(b)}を入れ替えました`, { [a]: db ? { ...db, date: a } : null, [b]: da ? { ...da, date: b } : null });
  };
  const remove = () => {
    const ds = sel.filter((d) => data.days[d]);
    if (!ds.length) return;
    withUndo(`${ds.length}日分の日報を削除しました`, Object.fromEntries(ds.map((d) => [d, null])));
  };
  const openDaily = (d: string) => { setSession({ day: d, month: ym(d) }); onNavigate('日報'); };

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const t = e.target;
      if ((t instanceof Element && t.closest('input, textarea, select, [data-modal-root]')) || document.querySelector('[data-modal-root]') || !sel.length) return;
      if ((e.ctrlKey || e.metaKey) && e.key === 'c') { e.preventDefault(); copy(); }
      else if ((e.ctrlKey || e.metaKey) && e.key === 'v' && canEdit) { e.preventDefault(); void paste(); }
      else if ((e.key === 'Delete' || e.key === 'Backspace') && canEdit) { e.preventDefault(); remove(); }
      else if (e.key === 'Escape') setSel([]);
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  });

  const selItems = [
    { label: '日報を開く', onClick: () => openDaily(sel[0]), disabled: sel.length !== 1 },
    { label: 'コピー', onClick: copy },
    { label: `貼り付け${clip ? `（${clip}日分）` : ''}`, onClick: () => void paste(), disabled: !canEdit || !clip },
    { label: '入れ替え', onClick: swap, disabled: !canEdit || sel.length !== 2 || sel.some(isFixed) },
    { label: '食数', onClick: () => setModal('count'), disabled: !canEdit },
    { label: '削除', onClick: remove, disabled: !canEdit || !sel.some((d) => data.days[d]), danger: true },
    { label: '選択を解除', onClick: () => setSel([]) },
  ];

  /* ── 見た目 ───────────── */
  const tgt = targetOf(data.targets, month)?.[eater];
  const nks = data.settings.calNutrients;
  const iconBtn: CSSProperties = { height: 30, minWidth: 30, padding: '0 6px', border: '1px solid ' + C.inputLine, borderRadius: 7, background: C.surface, cursor: 'pointer', fontFamily: 'inherit', fontSize: 13, color: C.text, flex: 'none' };
  const maxLines = weeks.length >= 6 ? 4 : 5;

  return (
    <PageA data-calendar>
      <div data-op-row style={{ height: 44, flex: 'none', display: 'flex', alignItems: 'center', gap: 8, background: C.surface, border: '1px solid ' + C.line, borderRadius: 10, padding: '0 10px', minWidth: 0 }}>
        <h1 style={{ margin: 0, fontFamily: FONT.head, fontSize: 17, fontWeight: 700, whiteSpace: 'nowrap', display: 'flex', alignItems: 'center' }}>カレンダー<TitleBack accent={C.accent} /></h1>
        <span style={{ width: 1, height: 22, background: C.line }} />
        <button type="button" aria-label="前の月" onClick={() => setSession({ month: addMonths(month, -1) })} style={iconBtn}>◀</button>
        <MonthPop value={month} onPick={(m) => setSession({ month: m })}><b data-month style={{ fontSize: 15 }}>{fmtYm(month)}</b></MonthPop>
        <button type="button" aria-label="次の月" onClick={() => setSession({ month: addMonths(month, 1) })} style={iconBtn}>▶</button>
        <Seg size="sm" value={view} onChange={setView} items={[{ value: 'menu', label: '献立' }, { value: 'nutri', label: '栄養価' }]} />
        <span className={sel.length ? 'wide-only' : undefined} style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
        {view === 'menu' ? SLOTS.map((s) => (
          <label key={s.code} style={{ display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: 13, whiteSpace: 'nowrap' }}>
            <input type="checkbox" checked={slots.includes(s.code)} onChange={() => setSlots((x) => (x.includes(s.code) ? x.filter((y) => y !== s.code) : [...x, s.code]))} />{s.name}
          </label>
        )) : <EaterSeg value={eater} onChange={(v) => setSession({ eater: v })} />}
        <input data-dish-find value={q} onChange={(e) => setQ(e.target.value)} placeholder="献立を探す" aria-label="献立を探す" style={{ ...input, padding: '4px 8px', height: 30, width: 150, fontSize: 13 }} />
        </span>
        <span style={{ flex: 1 }} />
        {notice && <span role="status" style={{ fontSize: 13, color: C.ok, fontWeight: 700, whiteSpace: 'nowrap' }}>{notice}</span>}
        {sel.length ? (
          <div data-sel-bar style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <b style={{ fontSize: 13, whiteSpace: 'nowrap' }}>{sel.length}日を選択中</b>
            {selItems.map((it) => <ToolBtn key={it.label} danger={it.danger} disabled={it.disabled} onClick={it.onClick}>{it.label}</ToolBtn>)}
          </div>
        ) : (
          <>
            <Seg size="sm" value="カレンダー" onChange={(v) => { if (v === '表') onNavigate('カレンダー日報'); }} items={[{ value: '表', label: '表' }, { value: 'カレンダー', label: 'カレンダー' }]} />
            <ToolBtn data-filter onClick={() => setFilterOpen((o) => !o)} style={filtering ? { borderColor: C.accent, color: C.accentDark } : undefined}>絞り込み{filtering ? '中' : ''}</ToolBtn>
            <ToolBtn disabled={!canEdit} onClick={() => setModal('count')}>食数</ToolBtn>
            <ToolBtn disabled={!canEdit} onClick={() => setModal('cycle')}>サイクルコピー</ToolBtn>
            <Dropdown label="…" ariaLabel="その他" items={[
              { label: '食品を探す・置き換える', onClick: () => setModal('replace') },
              { label: '日報の一括削除', onClick: () => setModal('bulkDelete'), disabled: !canEdit, danger: true, sep: true },
            ]} />
          </>
        )}
      </div>

      <div className="fill-y" style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', background: C.surface, border: '1px solid ' + C.line, borderRadius: 10, overflow: 'hidden', position: 'relative' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', height: 24, flex: 'none', borderBottom: '1px solid ' + C.line, background: C.surfaceSub, alignItems: 'center' }}>
          {WEEK.map((w, i) => <div key={w} style={{ textAlign: 'center', fontSize: 12, fontWeight: 700, color: i === 6 ? C.holiday : i === 5 ? C.saturday : C.textSub }}>{w}</div>)}
        </div>
        <div data-cal-weeks style={{ flex: 1, minHeight: 0, display: 'grid', gridTemplateRows: `repeat(${weeks.length}, 1fr)` }}>
          {weeks.map((w, wi) => (
            <div key={wi} style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', minHeight: 0, borderBottom: wi < weeks.length - 1 ? '1px solid ' + C.lineSoft : 'none' }}>
              {w.map((d, di) => {
                if (!d) return <div key={di} style={{ background: C.surfaceSub, borderRight: di < 6 ? '1px solid ' + C.lineSoft : 'none' }} />;
                const day = data.days[d];
                const r = shownReport(day);
                const st = dayState(day);
                const on = sel.includes(d);
                const off = isOffDay(d);
                const ds = visibleDishes(r).filter((x) => slots.includes(x.slot));
                const shown = ds.slice(0, maxLines);
                const rest = ds.length - shown.length;
                const v = view === 'nutri' ? dayNutri(day, eater, fm, opt) : null;
                return (
                  <div key={d} data-cal-day={d} data-state={st} aria-selected={on} role="gridcell" tabIndex={-1}
                    onClick={(e) => clickDay(d, e)} onDoubleClick={() => openDaily(d)}
                    onContextMenu={(e) => { e.preventDefault(); if (!sel.includes(d)) { setSel([d]); anchor.current = d; } setCtx({ x: e.clientX, y: e.clientY }); }}
                    style={{ minHeight: 0, overflow: 'hidden', padding: '3px 6px', borderRight: di < 6 ? '1px solid ' + C.lineSoft : 'none', background: on ? C.select : off ? C.surfaceMute : C.surface, outline: on ? '2px solid ' + C.accent : undefined, outlineOffset: -2, cursor: 'pointer', userSelect: 'none', display: 'flex', flexDirection: 'column', gap: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4, height: 18, flex: 'none' }}>
                      <span style={{ fontSize: 13, fontWeight: 700, color: off ? C.holiday : weekday(d) === 6 ? C.saturday : C.text }}>{dayOf(d)}</span>
                      {HOLIDAYS[d] && <span style={{ fontSize: 10, color: C.holiday, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{HOLIDAYS[d]}</span>}
                      <span style={{ flex: 1 }} />
                      {st !== 'none' && <StateMark state={st} small style={{ height: 16, fontSize: 10.5, padding: '0 4px' }} />}
                    </div>
                    {view === 'menu' ? (
                      <>
                        {shown.map((x) => {
                          const h = !filtering || hit(x.name, x.code, tagsOf.get(x.code));
                          return (
                            <div key={x.id} style={{ fontSize: 12, lineHeight: '16px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', opacity: h ? 1 : 0.28, fontWeight: filtering && h ? 700 : 400, color: filtering && h ? C.accentDark : C.text }}>
                              <span style={{ color: C.textSub, fontSize: 10, marginRight: 3 }}>{x.slot === 1 ? '十' : x.slot === 5 ? '三' : '昼'}</span>{x.name}
                            </div>
                          );
                        })}
                        {rest > 0 && <button type="button" data-more onClick={(e) => { e.stopPropagation(); const b = e.currentTarget.getBoundingClientRect(); setMore({ date: d, x: b.left, y: b.bottom }); }}
                          style={{ alignSelf: 'flex-start', border: 'none', background: 'none', padding: 0, fontSize: 11.5, color: C.accentDark, cursor: 'pointer', fontFamily: 'inherit' }}>ほか{rest}件</button>}
                      </>
                    ) : v ? (
                      <div style={{ display: 'grid', gridTemplateColumns: 'auto 1fr auto', columnGap: 4, fontSize: 11.5, lineHeight: '16px' }}>
                        {nks.map((k) => {
                          const n = NUTRIENTS[k];
                          const r2 = diff(v[k], tgt?.[k], n.digits, data.settings.rounding);
                          return [
                            <span key={k + 'a'} style={{ color: C.textSub, whiteSpace: 'nowrap', overflow: 'hidden' }}>{n.short.replace('たんぱく質', 'たんぱく')}</span>,
                            <span key={k + 'b'} style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{fmt(v[k], n.digits, data.settings.rounding)}</span>,
                            <span key={k + 'c'} style={{ textAlign: 'right', minWidth: 30, fontWeight: 700, color: r2.kind === 'short' ? C.short : r2.kind === 'over' ? C.over : C.ok }}>{diffLabel(r2, n.digits)}</span>,
                          ];
                        })}
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
        {filterOpen && (
          <aside data-filter-panel style={{ position: 'absolute', top: 0, right: 0, bottom: 0, width: 280, background: C.surface, borderLeft: '1px solid ' + C.line, boxShadow: '-8px 0 20px rgba(20,30,40,.10)', padding: 14, zIndex: 5, display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center' }}><b style={{ fontSize: 15 }}>絞り込み</b><span style={{ flex: 1 }} /><button type="button" aria-label="閉じる" onClick={() => setFilterOpen(false)} style={{ border: 'none', background: 'none', fontSize: 18, cursor: 'pointer', color: C.textSub }}>×</button></div>
            <label style={{ fontSize: 13 }}>選別<input value={filter.tag} onChange={(e) => setFilter({ ...filter, tag: e.target.value })} placeholder="例：豚肉、春" style={{ ...input, padding: '6px 8px', marginTop: 4 }} /></label>
            <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 14 }}><input type="checkbox" checked={filter.twice} onChange={(e) => setFilter({ ...filter, twice: e.target.checked })} />この月に2回以上使った献立だけ</label>
            <button type="button" onClick={() => { setFilter({ tag: '', twice: false }); setQ(''); }} disabled={!filtering} style={{ ...btn(C.accent, false, true), alignSelf: 'flex-start', opacity: filtering ? 1 : 0.5 }}>絞り込みを解除</button>
          </aside>
        )}
      </div>
      <Legend style={{ flex: 'none', height: 16 }} extra={<HelpTip text={['クリックで1日、Ctrl（⌘）を押しながらで1日ずつ足して、Shiftを押しながらで続けて選べます。', '右クリック、Ctrl（⌘）＋C／V、Deleteでも操作できます。', 'ダブルクリックで日報を開きます。']} size={14} style={{ marginLeft: 'auto' }} />} />

      <UndoToast msg={undo.msg} onDone={undo.hide} />
      {ctx && (
        <Popover x={ctx.x} y={ctx.y} onClose={() => setCtx(null)}>
          <div role="menu" data-ctx-menu style={{ margin: -8, minWidth: 180 }}>
            {selItems.map((it) => (
              <button key={it.label} type="button" role="menuitem" disabled={it.disabled} onClick={() => { setCtx(null); it.onClick(); }} className="tool-btn"
                style={{ display: 'block', width: '100%', textAlign: 'left', border: 'none', background: 'transparent', padding: '7px 12px', fontSize: 13, fontFamily: 'inherit', cursor: it.disabled ? 'default' : 'pointer', color: it.danger ? C.danger : C.text, opacity: it.disabled ? 0.4 : 1 }}>{it.label}</button>
            ))}
          </div>
        </Popover>
      )}
      {more && (
        <Popover x={more.x} y={more.y} onClose={() => setMore(null)}>
          <div style={{ fontWeight: 700, marginBottom: 6 }}>{fmtMd(more.date)}の献立</div>
          {SLOTS.map((s) => {
            const ds = visibleDishes(shownReport(data.days[more.date])).filter((x) => x.slot === s.code);
            return ds.length ? <div key={s.code} style={{ fontSize: 13, marginBottom: 4 }}><b style={{ color: C.textSub, fontSize: 12 }}>{s.name}</b> {ds.map((x) => x.name).join('、')}</div> : null;
          })}
        </Popover>
      )}

      <CountModal open={modal === 'count'} onClose={() => setModal(null)} month={month} only={sel.length ? sel : null}
        onOk={(patch) => { withUndo('食数を変更しました', patch); setModal(null); }} />
      <CycleModal open={modal === 'cycle'} onClose={() => setModal(null)} month={month}
        onOk={(patch, n) => { withUndo(`${n}日分をサイクルコピーしました`, patch); setModal(null); }} />
      <ReplaceFoodModal open={modal === 'replace'} onClose={() => setModal(null)} month={month} canEdit={canEdit}
        onOk={(patch, n) => { withUndo(`${n}件の食品を置き換えました`, patch); setModal(null); }} />
      <BulkDeleteModal open={modal === 'bulkDelete'} onClose={() => setModal(null)} month={month}
        onOk={(patch) => { saveDays(patch); setModal(null); flash(`${Object.keys(patch).length}日分の日報を削除しました`); }} />
    </PageA>
  );
}

/* ── 食数の変更（月の表） ───────────────────────── */
const tableTh: CSSProperties = { fontSize: 12, color: C.textSub, fontWeight: 700, padding: '4px 4px', borderBottom: '1px solid ' + C.line, background: C.surfaceSub, position: 'sticky', top: 0, zIndex: 1, whiteSpace: 'nowrap' };
const tableTd: CSSProperties = { fontSize: 13, padding: '2px 4px', borderBottom: '1px solid ' + C.lineSoft, whiteSpace: 'nowrap' };
const cellInput: CSSProperties = { ...numInput, padding: '2px 4px', height: 24, width: 46, fontSize: 13 };
/** 日の食数：昼食の最初の献立（なければ最初の献立） */
const countsOf = (r: DayReport | undefined): Quad | null => { const v = visibleDishes(r); const d = v.find((x) => x.slot === 3) ?? v[0]; return d ? d.count : null; };

function CountModal({ open, onClose, month, only, onOk }: { open: boolean; onClose: () => void; month: string; only: string[] | null; onOk: (patch: Record<string, Day | null>) => void }) {
  const { days, settings } = useData();
  const list = daysOfMonth(month).filter((d) => days[d] && (!only || only.includes(d)));
  const [vals, setVals] = useState<Record<string, string[]>>({});
  const [bulk, setBulk] = useState(['', '', '', '', '', '', '', '']);
  const [keepZero, setKeepZero] = useState(true);
  useEffect(() => {
    if (!open) return;
    const v: Record<string, string[]> = {};
    for (const d of list) {
      const p = countsOf(days[d]?.plan), a = countsOf(days[d]?.actual);
      v[d] = [...(p ?? [0, 0, 0, 0]).map(String), ...(a ? a.map(String) : ['', '', '', ''])];
    }
    setVals(v); setBulk(['', '', '', '', '', '', '', '']); setKeepZero(true);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const applyBulk = (i: number, s: string) => {
    setBulk((b) => b.map((x, k) => (k === i ? s : x)));
    if (s.trim() === '') return;
    setVals((v) => Object.fromEntries(Object.entries(v).map(([d, arr]) => [d, arr.map((x, k) => (k === i && (i < 4 || days[d]?.actual) ? s : x))])));
  };
  const build = () => {
    const patch: Record<string, Day | null> = {};
    const fix = (r: DayReport | undefined, nv: number[]): DayReport | undefined => {
      if (!r) return r;
      return { ...r, dishes: r.dishes.map((dd) => {
        if (dd.substituteFor) return dd;
        const count = dd.count.map((c, e) => (keepZero && c === 0 ? 0 : Number.isFinite(nv[e]) ? Math.max(0, Math.round(nv[e])) : c)) as Quad;
        return { ...dd, count, items: dd.items.map((it) => ({ ...it, edible: onCountChange(it.edible, dd.count, count, settings.qtyMode) })) };
      }) };
    };
    for (const d of list) {
      const arr = vals[d]; const day = days[d];
      if (!arr || !day) continue;
      const p = arr.slice(0, 4).map(Number), a = arr.slice(4).map((x) => (x === '' ? NaN : Number(x)));
      const np = fix(day.plan, p), na = fix(day.actual, a);
      if (JSON.stringify(np) !== JSON.stringify(day.plan) || JSON.stringify(na) !== JSON.stringify(day.actual)) patch[d] = { ...day, plan: np, actual: na };
    }
    return patch;
  };
  return (
    <Modal open={open} onClose={onClose} width={900} title={`食数の変更（${fmtYm(month)}${only ? `・${list.length}日` : ''}）`}>
      <div style={{ maxHeight: 430, overflow: 'auto', border: '1px solid ' + C.line, borderRadius: 8 }}>
        <table style={{ borderCollapse: 'collapse', width: '100%' }}>
          <thead>
            <tr><th style={tableTh} />{['予定', '実施'].map((x) => <th key={x} colSpan={4} style={{ ...tableTh, textAlign: 'center', color: x === '予定' ? C.plan : C.actual }}>{x}</th>)}</tr>
            <tr><th style={{ ...tableTh, top: 26 }}>日</th>{[0, 1].flatMap((g) => EATERS.map((e) => <th key={g + e} style={{ ...tableTh, top: 26, textAlign: 'right' }}>{e}</th>))}</tr>
            <tr>
              <th style={{ ...tableTh, top: 52, fontWeight: 400 }}>まとめて</th>
              {bulk.map((b, i) => <th key={i} style={{ ...tableTh, top: 52, textAlign: 'right' }}><input value={b} inputMode="numeric" aria-label={`${i < 4 ? '予定' : '実施'} ${EATERS[i % 4]}をまとめて`} onChange={(e) => applyBulk(i, e.target.value)} style={cellInput} /></th>)}
            </tr>
          </thead>
          <tbody>
            {list.map((d) => (
              <tr key={d}>
                <td style={tableTd}>{fmtMd(d)}</td>
                {(vals[d] ?? []).map((v, i) => (
                  <td key={i} style={{ ...tableTd, textAlign: 'right' }}>
                    {i >= 4 && !days[d]?.actual ? <span style={{ color: C.textSub }}>－</span> :
                      <input value={v} inputMode="numeric" aria-label={`${fmtMd(d)} ${i < 4 ? '予定' : '実施'} ${EATERS[i % 4]}`} disabled={i < 4 && !!days[d]?.fixed}
                        onChange={(e) => setVals((x) => ({ ...x, [d]: x[d].map((y, k) => (k === i ? e.target.value : y)) }))} style={cellInput} />}
                  </td>
                ))}
              </tr>
            ))}
            {!list.length && <tr><td colSpan={9} style={{ ...tableTd, textAlign: 'center', color: C.textSub, padding: 20 }}>日報がありません</td></tr>}
          </tbody>
        </table>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 14 }}>
        <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 14, marginRight: 'auto' }}><input type="checkbox" checked={keepZero} onChange={(e) => setKeepZero(e.target.checked)} />0人は変えない</label>
        <button type="button" onClick={onClose} style={btn(C.textSub)}>キャンセル</button>
        <button type="button" data-ok onClick={() => onOk(build())} style={btn(C.accent, true)}>変更する</button>
      </div>
    </Modal>
  );
}

/* ── サイクルコピー ───────────────────────── */
type CycleHow = 'each' | 'plan' | 'actualToBoth';
function CycleModal({ open, onClose, month, onOk }: { open: boolean; onClose: () => void; month: string; onOk: (patch: Record<string, Day | null>, n: number) => void }) {
  const { days } = useData();
  const prev = addMonths(month, -1);
  const [from, setFrom] = useState(prev + '-01');
  const [to, setTo] = useState(prev + '-14');
  const [dest, setDest] = useState(month + '-01');
  const [how, setHow] = useState<CycleHow>('plan');
  const [recalc, setRecalc] = useState(false);
  useEffect(() => { if (open) { setFrom(prev + '-01'); setTo(prev + '-14'); setDest(month + '-01'); setHow('plan'); setRecalc(false); } }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const pairs = useMemo(() => {
    const out: { src: string; dst: string }[] = [];
    if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to) || !/^\d{4}-\d{2}-\d{2}$/.test(dest) || to < from) return out;
    let i = 0;
    for (let d = from; d <= to && i < 62; d = addDays(d, 1), i++) out.push({ src: d, dst: addDays(dest, i) });
    return out;
  }, [from, to, dest]);
  const build = () => {
    const patch: Record<string, Day | null> = {};
    let n = 0;
    for (const { src, dst } of pairs) {
      const s = days[src];
      if (!s || isOffDay(dst) || days[dst]?.fixed) continue;
      const pick = (r: DayReport | undefined) => {
        if (!r) return undefined;
        const c = copyReport(r);
        if (recalc) {
          const base = weekday(dst) === 6 ? [12, 20, 10, 1] : [25, 55, 22, 1];
          c.dishes = c.dishes.map((d) => (d.substituteFor ? d : { ...d, count: d.count.map((x, e) => (x === 0 ? 0 : base[e])) as Quad }));
        }
        return c;
      };
      let nd: Day;
      if (how === 'each') nd = { date: dst, plan: pick(s.plan), actual: pick(s.actual), fixed: false };
      else if (how === 'plan') nd = { date: dst, plan: pick(s.plan ?? s.actual), fixed: false };
      else nd = { date: dst, plan: pick(s.actual ?? s.plan), actual: pick(s.actual ?? s.plan), fixed: false };
      if (!nd.plan && !nd.actual) continue;
      patch[dst] = nd; n++;
    }
    return { patch, n };
  };
  const dateIn: CSSProperties = { ...input, padding: '5px 8px', width: 150 };
  return (
    <Modal open={open} onClose={onClose} width={760} title="サイクルコピー">
      <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', fontSize: 14 }}>
        コピー元 <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} style={dateIn} aria-label="コピー元の最初の日" />〜<input type="date" value={to} onChange={(e) => setTo(e.target.value)} style={dateIn} aria-label="コピー元の最後の日" />
        コピー先 <input type="date" value={dest} onChange={(e) => setDest(e.target.value)} style={dateIn} aria-label="コピー先の最初の日" />から
      </div>
      <div style={{ display: 'flex', gap: 14, margin: '12px 0', fontSize: 14, flexWrap: 'wrap' }}>
        {([['each', '予定と実施をそれぞれ写す'], ['plan', '予定だけを写す'], ['actualToBoth', '実施を予定と実施に写す']] as [CycleHow, string][]).map(([v, l]) => (
          <label key={v} style={{ display: 'flex', gap: 4, alignItems: 'center' }}><input type="radio" checked={how === v} onChange={() => setHow(v)} />{l}</label>
        ))}
        <label style={{ display: 'flex', gap: 4, alignItems: 'center' }}><input type="checkbox" checked={recalc} onChange={(e) => setRecalc(e.target.checked)} />基本設定の人数で計算し直す</label>
      </div>
      <div style={{ maxHeight: 300, overflow: 'auto', border: '1px solid ' + C.line, borderRadius: 8 }}>
        <table style={{ borderCollapse: 'collapse', width: '100%' }}>
          <thead><tr><th style={tableTh}>コピー元</th><th style={tableTh}>献立</th><th style={tableTh}>コピー先</th><th style={tableTh}>コピー先の今</th></tr></thead>
          <tbody>
            {pairs.map(({ src, dst }) => {
              const s = days[src];
              const skip = !s ? '写す日報なし' : isOffDay(dst) ? 'お休みの日' : days[dst]?.fixed ? '実施で確定' : '';
              return (
                <tr key={src} style={{ opacity: skip ? 0.5 : 1 }}>
                  <td style={tableTd}>{fmtMd(src)}（{['日', '月', '火', '水', '木', '金', '土'][weekday(src)]}）</td>
                  <td style={{ ...tableTd, maxWidth: 220, overflow: 'hidden', textOverflow: 'ellipsis' }}>{visibleDishes(shownReport(s)).filter((x) => x.slot === 3).map((x) => x.name).join('・')}</td>
                  <td style={tableTd}>{fmtMd(dst)}（{['日', '月', '火', '水', '木', '金', '土'][weekday(dst)]}）</td>
                  <td style={{ ...tableTd, color: skip ? C.textSub : days[dst] ? C.warn : C.textSub }}>{skip ? `${skip}のため写さない` : days[dst] ? '上書き' : '新しく作る'}</td>
                </tr>
              );
            })}
            {!pairs.length && <tr><td colSpan={4} style={{ ...tableTd, textAlign: 'center', color: C.textSub, padding: 20 }}>期間を入れてください</td></tr>}
          </tbody>
        </table>
      </div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
        <button type="button" onClick={onClose} style={btn(C.textSub)}>キャンセル</button>
        <button type="button" data-ok disabled={!pairs.length} onClick={() => { const { patch, n } = build(); onOk(patch, n); }} style={{ ...btn(C.accent, true), opacity: pairs.length ? 1 : 0.5 }}>コピーする</button>
      </div>
    </Modal>
  );
}

/* ── 食品を探す・置き換える ───────────────────────── */
function ReplaceFoodModal({ open, onClose, month, canEdit, onOk }: { open: boolean; onClose: () => void; month: string; canEdit: boolean; onOk: (patch: Record<string, Day | null>, n: number) => void }) {
  const { days, foods } = useData();
  const fm = foodsMap(foods);
  const [food, setFood] = useState<string | null>(null);
  const [to, setTo] = useState<Food | null>(null);
  const [checked, setChecked] = useState<string[]>([]);
  const [search, setSearch] = useState(false);
  useEffect(() => { if (open) { setFood(null); setTo(null); setChecked([]); } }, [open]);
  const used = useMemo(() => {
    const m = new Map<string, { date: string; dish: string; dishId: string; fixed: boolean }[]>();
    for (const d of daysOfMonth(month)) {
      const day = days[d];
      const r = shownReport(day);
      if (!r) continue;
      for (const dd of r.dishes) for (const it of dd.items) {
        const l = m.get(it.food) ?? [];
        if (!l.some((x) => x.dishId === dd.id)) l.push({ date: d, dish: dd.name, dishId: dd.id, fixed: !!day?.fixed || !day?.plan });
        m.set(it.food, l);
      }
    }
    return [...m.entries()].sort((a, b) => b[1].length - a[1].length);
  }, [days, month]);
  const rows = food ? used.find(([f]) => f === food)?.[1] ?? [] : [];
  useEffect(() => { setChecked(rows.filter((r) => !r.fixed).map((r) => r.date + ':' + r.dishId)); }, [food]); // eslint-disable-line react-hooks/exhaustive-deps
  const build = () => {
    const patch: Record<string, Day | null> = {};
    let n = 0;
    for (const key of checked) {
      const [date, id] = key.split(':');
      const day = (patch[date] as Day | undefined) ?? days[date];
      if (!day?.plan || day.fixed) continue;
      const plan = cloneReport(day.plan);
      plan.dishes = plan.dishes.map((dd) => (dd.id === id ? { ...dd, items: dd.items.map((it) => (it.food === food ? { ...it, food: to!.code } : it)) } : dd));
      patch[date] = { ...day, plan };
      n++;
    }
    return { patch, n };
  };
  return (
    <Modal open={open} onClose={onClose} width={960} title={`食品を探す・置き換える（${fmtYm(month)}）`}>
      <div style={{ display: 'grid', gridTemplateColumns: '300px 1fr', gap: 12, height: 420 }}>
        <div style={{ border: '1px solid ' + C.line, borderRadius: 8, overflow: 'auto' }}>
          {used.map(([f, l]) => (
            <button key={f} type="button" onClick={() => setFood(f)} style={{ display: 'flex', width: '100%', textAlign: 'left', padding: '6px 10px', border: 'none', borderBottom: '1px solid ' + C.lineSoft, background: food === f ? C.accentSoft : C.surface, cursor: 'pointer', fontFamily: 'inherit', fontSize: 13, gap: 6 }}>
              <span style={{ color: C.textSub }}>{f}</span><span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{fm.get(f)?.name ?? f}</span><span style={{ color: C.textSub }}>{l.length}回</span>
            </button>
          ))}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', minHeight: 0 }}>
          {food ? (
            <>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8, fontSize: 14 }}>
                <b>{fm.get(food)?.name}</b> を
                <button type="button" onClick={() => setSearch(true)} disabled={!canEdit} style={btn(C.accent, false, true)}>{to ? to.name : '置き換え先を選ぶ'}</button>
                に置き換える
              </div>
              <div style={{ flex: 1, overflow: 'auto', border: '1px solid ' + C.line, borderRadius: 8 }}>
                <table style={{ borderCollapse: 'collapse', width: '100%' }}>
                  <thead><tr><th style={tableTh} /><th style={tableTh}>使用日</th><th style={tableTh}>献立</th><th style={tableTh} /></tr></thead>
                  <tbody>
                    {rows.map((r) => {
                      const k = r.date + ':' + r.dishId;
                      return (
                        <tr key={k} style={{ opacity: r.fixed ? 0.5 : 1 }}>
                          <td style={tableTd}><input type="checkbox" disabled={r.fixed || !canEdit} checked={checked.includes(k)} onChange={() => setChecked((c) => (c.includes(k) ? c.filter((x) => x !== k) : [...c, k]))} /></td>
                          <td style={tableTd}>{fmtMd(r.date)}</td><td style={tableTd}>{r.dish}</td>
                          <td style={{ ...tableTd, color: C.textSub }}>{r.fixed ? '実施で確定した日のため対象外' : ''}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          ) : <div style={{ color: C.textSub, fontSize: 14, padding: 20 }}>左の一覧から食品を選んでください</div>}
        </div>
      </div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
        <button type="button" onClick={onClose} style={btn(C.textSub)}>キャンセル</button>
        <button type="button" data-ok disabled={!canEdit || !food || !to || !checked.length} onClick={() => { const { patch, n } = build(); onOk(patch, n); }} style={{ ...btn(C.accent, true), opacity: canEdit && food && to && checked.length ? 1 : 0.5 }}>{checked.length}件を置き換える</button>
      </div>
      <FoodSearch open={search} single onClose={() => setSearch(false)} title="置き換え先の食品" onPick={([f]) => { setTo(f); setSearch(false); }} />
    </Modal>
  );
}

/* ── 日報の一括削除（月・年度） ───────────────────────── */
function BulkDeleteModal({ open, onClose, month, onOk }: { open: boolean; onClose: () => void; month: string; onOk: (patch: Record<string, Day | null>) => void }) {
  const { days } = useData();
  const [scope, setScope] = useState<'month' | 'year'>('month');
  const [typed, setTyped] = useState('');
  useEffect(() => { if (open) { setScope('month'); setTyped(''); } }, [open]);
  const y = Number(month.slice(0, 4)), m = Number(month.slice(5, 7));
  const fy = m >= 4 ? y : y - 1;
  const inScope = (d: string) => (scope === 'month' ? ym(d) === month : d >= `${fy}-04-01` && d <= `${fy + 1}-03-31`);
  const targets = Object.keys(days).filter(inScope);
  const expect = scope === 'month' ? `${y}年${m}月` : `${fy}年度`;
  return (
    <Modal open={open} onClose={onClose} width={500} title="日報の一括削除">
      <div style={{ display: 'flex', gap: 14, marginBottom: 12, fontSize: 14 }}>
        <label style={{ display: 'flex', gap: 4, alignItems: 'center' }}><input type="radio" checked={scope === 'month'} onChange={() => setScope('month')} />{y}年{m}月</label>
        <label style={{ display: 'flex', gap: 4, alignItems: 'center' }}><input type="radio" checked={scope === 'year'} onChange={() => setScope('year')} />{fy}年度</label>
      </div>
      <p style={{ fontSize: 14, margin: '0 0 10px' }}>日報 <b data-bulk-count>{targets.length}日分</b>（予定と実施）を削除します。削除した日報は戻せません。</p>
      <label style={{ fontSize: 13 }}>確かめるため「{expect}」と入れてください<input value={typed} onChange={(e) => setTyped(e.target.value)} style={{ ...input, marginTop: 4 }} /></label>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
        <button type="button" onClick={onClose} style={btn(C.textSub)}>キャンセル</button>
        <button type="button" disabled={typed.trim() !== expect || !targets.length} onClick={() => onOk(Object.fromEntries(targets.map((d) => [d, null])))} style={{ ...btn(C.danger, true), opacity: typed.trim() === expect && targets.length ? 1 : 0.5 }}>削除する</button>
      </div>
    </Modal>
  );
}
