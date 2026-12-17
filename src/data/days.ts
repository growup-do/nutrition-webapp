// 日報のサンプル（設計書 データと計算 3-1・3-2）。2026年3月30日〜5月9日。
//   献立マスターの写しで作る。5月7日だけ実施で確定し、写真を付ける。4月22日・23日は調理指示を付ける。
//   日曜と4月29日（昭和の日）は除外日。4月5日（日）だけは現行のデモに合わせて日報がある。

import type { Day, DayDish, DayReport, Dish, Quad, SlotCode } from '../lib/types';
import { addDays, weekday } from '../lib/today';
import { MEAL_PHOTO } from './photo';

export const SAMPLE_FROM = '2026-03-30';
export const SAMPLE_TO = '2026-05-09';

export const WEEKDAY: Quad = [25, 55, 22, 1];
export const SATURDAY: Quad = [12, 20, 10, 1];
const MILK10 = '00263';

/** 1日の献立：[時間区分, 献立コード] */
type Menu = [SlotCode, string][];
const L = (...codes: string[]): Menu => codes.map((c) => [3, c]);
const P = (...codes: string[]): Menu => codes.map((c) => [5, c]);

const A = [...L('00002', '00100', '00200', '00230', '00250'), ...P('00261', '00300')];
const B = [...L('00010', '00201', '00231'), ...P('00261', '00301')];
const C = [...L('00001', '00110', '00202', '00232', '00250'), ...P('00261', '00302')];
const D = [...L('00001', '00120', '00200', '00233'), ...P('00261', '00303')];
const F = [...L('00035', '00203', '00234', '00251'), ...P('00261', '00304')];
const G = [...L('00040', '00204', '00251'), ...P('00261', '00305')];
const H = [...L('00001', '00130', '00205', '00236'), ...P('00261', '00306')];
const I = [...L('00001', '00140', '00206', '00234', '00252'), ...P('00261', '00300')];
const J = [...L('00034', '00188', '00119', '00235'), ...P('00260', '00265')];
const K = [...L('00001', '00150', '00207', '00237'), ...P('00262', '00307')];
const M13 = [...L('00001', '00160', '00208', '00238'), ...P('00261', '00308')];
const M14 = [...L('00001', '00170', '00209', '00234'), ...P('00261', '00309')];

export const SCHEDULE: Record<string, Menu> = {
  '2026-03-30': L('00001', '00180', '00210', '00232'),
  '2026-03-31': L('00001', '00120', '00211', '00233'),
  '2026-04-01': A, '2026-04-15': A,
  '2026-04-02': B, '2026-04-16': B, '2026-04-30': B,
  '2026-04-03': C, '2026-04-17': C,
  '2026-04-04': D, '2026-04-18': D,
  '2026-04-05': L('00011'),
  '2026-04-06': F, '2026-04-20': F,
  '2026-04-07': G, '2026-04-21': G,
  '2026-04-08': H, '2026-04-22': H,
  '2026-04-09': I, '2026-04-23': I,
  '2026-04-10': J, '2026-04-24': J,
  '2026-04-11': K, '2026-04-25': K,
  '2026-04-13': M13, '2026-04-27': M13,
  '2026-04-14': M14, '2026-04-28': M14,
  '2026-05-01': L('00001', '00190', '00212', '00239'),
  '2026-05-02': L('00036', '00195', '00201', '00240'),
  '2026-05-07': L('00012', '00213', '00241', '00250'),
  '2026-05-08': [...L('00041', '00197'), ...P('00261', '00266')],
  '2026-05-09': L('00001', '00196', '00214', '00242'),
};

/** 代替献立：日付 → [元の献立コード, 代替献立コード, 代替の食数] */
const SUBSTITUTES: Record<string, [string, string, Quad]> = {
  '2026-04-08': ['00130', '00131', [1, 1, 0, 0]],
  '2026-04-18': ['00120', '00121', [1, 0, 0, 0]],
};

/** 調理指示（4月22日・23日） */
const STEPS: Record<string, string[]> = {
  '00130': ['豚ロースは筋を切り、1切れ35gにそろえる。', 'チーズを挟み、小麦粉・卵・パン粉の順に衣をつける。', '170℃の油で4分揚げ、中心温度75℃1分以上を確かめる。', '未満児は1cm幅に切ってから盛る。'],
  '00205': ['キャベツは1cm角、きゅうりは薄いいちょう切りにする。', '沸騰した湯でキャベツを1分ゆで、水気をよく絞る。', 'ゆかりと塩で和え、提供の直前まで冷蔵する。'],
  '00236': ['大根と人参はいちょう切り、ねぎは小口切りにする。', 'だしで大根と人参を柔らかくなるまで煮る。', 'みそを溶き入れ、ねぎを加えて火を止める。'],
  '00140': ['さわらは1切れ35gにそろえ、塩をふって10分置く。', '水気をふき、220℃のオーブンで12分焼く。', '骨を確かめてから盛る。未満児はほぐして出す。'],
  '00206': ['きゅうりは薄い輪切りにし、塩もみして水気を絞る。', 'わかめは水で戻し、食べやすく切る。', '酢・砂糖・塩を合わせ、提供の直前に和える。'],
  '00234': ['じゃがいもは1.5cm角、いんげんは1cm幅に切る。', 'だしでじゃがいもと玉ねぎを煮て、いんげんを加える。', 'みそを溶き入れる。'],
};

const WEATHER: Record<string, [string, number]> = {
  '2026-03-30': ['はれ', 16], '2026-03-31': ['くもり', 14], '2026-04-01': ['はれ', 17], '2026-04-02': ['はれ', 18],
  '2026-04-03': ['あめ', 13], '2026-04-04': ['くもり', 15], '2026-04-06': ['はれ', 19], '2026-04-07': ['はれ', 20],
  '2026-04-08': ['くもり', 17], '2026-04-09': ['あめ', 14], '2026-04-10': ['はれ', 19], '2026-04-11': ['はれ', 21],
  '2026-04-13': ['くもり', 18], '2026-04-14': ['はれ', 20], '2026-04-15': ['はれ', 21], '2026-04-16': ['あめ', 15],
  '2026-04-17': ['くもり', 17], '2026-04-18': ['はれ', 22], '2026-04-20': ['はれ', 21], '2026-04-21': ['くもり', 19],
  '2026-04-22': ['あめ', 16], '2026-04-23': ['くもり', 18], '2026-04-24': ['はれ', 18], '2026-05-07': ['はれ', 23],
};

let seq = 0;
const newId = () => `s${(++seq).toString(36)}`;

export function copyDish(m: Dish, slot: SlotCode, count: Quad): DayDish {
  return {
    id: newId(), slot, course: m.tags[0] || undefined, code: m.code, name: m.name,
    count: [...count] as Quad, inTotal: true,
    items: m.items.map((it) => ({ ...it, edible: [...it.edible] as Quad })),
    steps: [...m.steps],
  };
}

function report(date: string, menu: Menu, dishes: Map<string, Dish>): DayReport {
  const sat = weekday(date) === 6;
  const base = sat ? SATURDAY : WEEKDAY;
  const out: DayDish[] = [];
  const sunday = weekday(date) === 0;
  if (!sunday) {
    const milk = dishes.get(MILK10)!;
    out.push(copyDish(milk, 1, [base[0], 0, 0, 1]));
  }
  for (const [slot, code] of menu) {
    const m = dishes.get(code);
    if (!m) continue;
    const dd = copyDish(m, slot, base);
    if (STEPS[code] && (date === '2026-04-22' || date === '2026-04-23')) dd.steps = [...STEPS[code]];
    out.push(dd);
  }
  const sub = SUBSTITUTES[date];
  if (sub) {
    const orig = out.find((d) => d.code === sub[0]);
    const m = dishes.get(sub[1]);
    if (orig && m) {
      orig.count = orig.count.map((c, e) => c - sub[2][e]) as Quad;
      const s = copyDish(m, orig.slot, sub[2]);
      s.substituteFor = orig.id;
      out.splice(out.indexOf(orig) + 1, 0, s);
    }
  }
  const r: DayReport = { dishes: out };
  const w = WEATHER[date];
  if (w) { r.weather = w[0]; r.temp = w[1]; }
  return r;
}

const cloneReport = (r: DayReport): DayReport => ({
  ...r,
  dishes: r.dishes.map((d) => ({ ...d, count: [...d.count] as Quad, items: d.items.map((it) => ({ ...it, edible: [...it.edible] as Quad })), steps: [...d.steps] })),
});

/** サンプルの日報を作る（日付 → Day） */
export function buildSampleDays(master: Dish[]): Record<string, Day> {
  seq = 0;
  const dishes = new Map(master.map((d) => [d.code, d]));
  const days: Record<string, Day> = {};
  for (let d = SAMPLE_FROM; d <= SAMPLE_TO; d = addDays(d, 1)) {
    const menu = SCHEDULE[d];
    if (!menu) continue;
    const plan = report(d, menu, dishes);
    days[d] = { date: d, plan, fixed: false };
  }
  // 5月7日：実施で確定。欠席1名で未満児の食数を変え、写真とコメントを付ける
  const d57 = days['2026-05-07'];
  if (d57?.plan) {
    const actual = cloneReport(d57.plan);
    for (const dd of actual.dishes) if (dd.count[0] > 0) dd.count[0] -= 1;
    actual.comment = 'カレーはおかわりが多く、ほぼ完食でした。未満児1名欠席。';
    actual.photo = MEAL_PHOTO;
    days['2026-05-07'] = { ...d57, actual, fixed: true };
  }
  const c424 = days['2026-04-24'];
  if (c424?.plan) c424.plan.comment = 'ポテトサンドは手でつかみやすい大きさに切る。';
  return days;
}
