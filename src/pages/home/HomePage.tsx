// ホーム（型B）。画面仕様 1章。今日やることと今月の抜けが分かるようにする。
//   上段：月のカレンダー（620）、選んだ日の献立（420）、充足率（420）。下段：機能から探す。

import { useState } from 'react';
import type { CSSProperties } from 'react';
import { FunctionFinder } from '../../components/FunctionFinder';
import { Modal } from '../../components/Modal';
import { btn } from '../../components/ui';
import { addMonths, dayOf, fmtShort, fmtYm, HOLIDAYS, isOffDay, weekday, ym } from '../../lib/today';
import { dayState, shownReport } from '../../lib/calc';
import { EATERS, NUTRIENTS, SLOTS } from '../../lib/nutrients';
import { dayNutri, hasPhoto, lowest, mainDish, monthAverage, visibleDishes, weeksOf } from '../../lib/month';
import { calcOptions, foodsMap, targetOf, useData } from '../../store/data';
import { setSession, useSession } from '../../store/session';
import { EaterSeg, panel, PanelHead, Seg, StateMark } from '../../components/nut/parts';
import { Legend, MonthPop, StateDot } from '../../components/nut/DatePop';
import { RadarChart } from '../../components/nut/Charts';
import { C } from '../../tokens';

const WEEK = ['月', '火', '水', '木', '金', '土', '日'];

export function HomePage({ onNavigate }: { onNavigate: (label: string) => void }) {
  const ses = useSession();
  const data = useData();
  const fm = foodsMap(data.foods);
  const opt = calcOptions(data.settings);
  const month = ses.month;
  const sel = ses.day;
  const eater = ses.eater;
  const day = data.days[sel];
  const rep = shownReport(day);
  const [range, setRange] = useState<'month' | 'day'>('month');
  const [photo, setPhoto] = useState(false);
  const openDaily = (d: string) => { setSession({ day: d, month: ym(d) }); onNavigate('日報'); };

  const tgt = targetOf(data.targets, month)?.[eater];
  const avg = monthAverage(data.days, month, eater, fm, opt, data.settings.offDays);
  const dayV = dayNutri(day, eater, fm, opt);
  const value = range === 'month' ? avg.avg : dayV;
  const dayTgt = targetOf(data.targets, ym(sel))?.[eater];
  const shownTgt = range === 'month' ? tgt : dayTgt;
  const low = value ? lowest(value, shownTgt) : [];

  const navBtn: CSSProperties = { height: 28, minWidth: 28, border: '1px solid ' + C.inputLine, borderRadius: 6, background: C.surface, cursor: 'pointer', fontFamily: 'inherit' };

  return (
    <main data-home style={{ flex: 1, minWidth: 0, padding: '14px 20px 20px', display: 'grid', gap: 14, alignContent: 'start' }}>
      <div style={{ display: 'grid', gridTemplateColumns: '620fr 420fr 420fr', gap: 12, maxWidth: 1500, width: '100%', margin: '0 auto' }}>
        {/* 月のカレンダー */}
        <section style={panel} aria-label="月のカレンダー" data-home-cal>
          <PanelHead title="">
            <button type="button" aria-label="前の月" onClick={() => setSession({ month: addMonths(month, -1) })} style={navBtn}>◀</button>
            <MonthPop value={month} onPick={(m) => setSession({ month: m })}><b style={{ fontSize: 16 }}>{fmtYm(month)}</b></MonthPop>
            <button type="button" aria-label="次の月" onClick={() => setSession({ month: addMonths(month, 1) })} style={navBtn}>▶</button>
            <span style={{ flex: 1 }} />
            <EaterSeg value={eater} onChange={(v) => setSession({ eater: v })} />
          </PanelHead>
          <div style={{ padding: '6px 8px 4px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 3 }}>
              {WEEK.map((w, i) => <div key={w} style={{ textAlign: 'center', fontSize: 12, fontWeight: 700, color: i === 6 ? C.holiday : i === 5 ? C.saturday : C.textSub }}>{w}</div>)}
              {weeksOf(month).flat().map((d, i) => {
                if (!d) return <div key={'b' + i} />;
                const st = dayState(data.days[d]);
                const on = d === sel;
                const off = isOffDay(d);
                const md = mainDish(shownReport(data.days[d]));
                return (
                  <div key={d} role="button" tabIndex={0} data-home-day={d} aria-pressed={on} title={HOLIDAYS[d]}
                    onClick={() => setSession({ day: d })} onDoubleClick={() => openDaily(d)}
                    onKeyDown={(e) => { if (e.key === 'Enter') setSession({ day: d }); }}
                    style={{ height: 64, boxSizing: 'border-box', border: on ? '2px solid ' + C.accent : '1px solid ' + C.lineSoft, borderRadius: 6, padding: '3px 5px', background: off ? C.surfaceMute : C.surface, cursor: 'pointer', display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0, overflow: 'hidden' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 3 }}>
                      <span style={{ fontSize: 13, fontWeight: 700, color: off ? C.holiday : weekday(d) === 6 ? C.saturday : C.text }}>{dayOf(d)}</span>
                      <StateDot state={st} />
                      {hasPhoto(data.days[d]) && <span aria-label="写真あり" title="写真あり" style={{ fontSize: 11 }}>📷</span>}
                      {on && st !== 'none' && <button type="button" data-open-day onClick={(e) => { e.stopPropagation(); openDaily(d); }} style={{ marginLeft: 'auto', border: 'none', background: C.accent, color: C.white, borderRadius: 4, fontSize: 11, padding: '1px 5px', cursor: 'pointer', fontFamily: 'inherit' }}>開く</button>}
                    </div>
                    <div style={{ fontSize: 11.5, color: C.textSub, lineHeight: 1.3, overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>{md?.name ?? ''}</div>
                  </div>
                );
              })}
            </div>
            <Legend style={{ margin: '8px 2px 2px' }} extra={<span>📷 写真あり</span>} />
          </div>
        </section>

        {/* 選んだ日の献立 */}
        <section style={panel} aria-label="選んだ日の献立" data-home-dayinfo>
          <PanelHead title={`${fmtShort(sel)}の献立`}>
            <StateMark state={dayState(day)} small />
            {rep?.weather && <span style={{ fontSize: 12, color: C.textSub, whiteSpace: 'nowrap' }}>{rep.weather}{rep.temp !== undefined ? ` ${rep.temp}℃` : ''}</span>}
          </PanelHead>
          <div style={{ flex: 1, padding: '8px 12px', overflow: 'auto', minHeight: 300 }}>
            {rep && visibleDishes(rep).length ? SLOTS.map((s) => {
              const ds = visibleDishes(rep).filter((d) => d.slot === s.code);
              if (!ds.length) return null;
              return (
                <div key={s.code} style={{ display: 'grid', gridTemplateColumns: '44px 1fr', gap: 6, padding: '6px 0', borderBottom: '1px solid ' + C.lineSoft }}>
                  <span style={{ fontSize: 12, fontWeight: 700, color: C.textSub, paddingTop: 1 }}>{s.name}</span>
                  <div style={{ display: 'grid', gap: 2 }}>
                    {ds.map((d) => <div key={d.id} style={{ fontSize: 14 }}>{d.name}</div>)}
                  </div>
                </div>
              );
            }) : <div style={{ color: C.textSub, fontSize: 14, padding: '24px 0', textAlign: 'center' }}>{isOffDay(sel) ? 'お休みの日です' : '日報がありません'}</div>}
            {rep?.comment && <div style={{ fontSize: 13, color: C.textSub, marginTop: 10, lineHeight: 1.6 }}>{rep.comment}</div>}
          </div>
          <div style={{ display: 'flex', gap: 8, padding: 10, borderTop: '1px solid ' + C.lineSoft }}>
            {day ? <button type="button" data-open-daily onClick={() => openDaily(sel)} style={btn(C.accent, true, true)}>日報を開く</button>
              : !isOffDay(sel) && <button type="button" data-create-daily onClick={() => openDaily(sel)} style={btn(C.accent, true, true)}>日報を作る</button>}
            {rep?.photo && <button type="button" onClick={() => setPhoto(true)} style={btn(C.accent, false, true)}>写真</button>}
          </div>
        </section>

        {/* 充足率 */}
        <section style={panel} aria-label="充足率" data-home-suff>
          <PanelHead title="充足率">
            <Seg size="sm" value={range} onChange={setRange} items={[{ value: 'month', label: '月' }, { value: 'day', label: '日' }]} />
            <span style={{ fontSize: 12, color: C.textSub, whiteSpace: 'nowrap' }}>{EATERS[eater]}・{range === 'month' ? `${fmtYm(month)}の平均（${avg.n}日）` : fmtShort(sel)}</span>
          </PanelHead>
          <div style={{ display: 'flex', justifyContent: 'center', padding: '6px 0' }}>
            <RadarChart value={value ?? NUTRIENTS.map(() => 0)} target={shownTgt} size={250} />
          </div>
          <div style={{ padding: '0 14px 12px' }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: C.textSub, marginBottom: 4 }}>足りない栄養素</div>
            {value ? (low.length ? low.map(({ k, rate }) => (
              <div key={k} data-low style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, padding: '3px 0', borderBottom: '1px solid ' + C.lineSoft }}>
                <span>{NUTRIENTS[k].name}</span><b style={{ color: C.short }}>{rate.toFixed(0)}%</b>
              </div>
            )) : <div style={{ fontSize: 14, color: C.ok }}>すべて目標に届いています</div>) : <div style={{ fontSize: 13, color: C.textSub }}>日報がありません</div>}
          </div>
        </section>
      </div>
      <div style={{ maxWidth: 1500, width: '100%', margin: '0 auto' }}>
        <FunctionFinder accent={C.accent} onNavigate={onNavigate} />
      </div>
      <Modal open={photo} onClose={() => setPhoto(false)} width={640} title={`${fmtShort(sel)}の写真`} dismissible>
        {rep?.photo && <img src={rep.photo} alt="給食の写真" style={{ width: '100%', borderRadius: 8 }} />}
      </Modal>
    </main>
  );
}
