// 計算（設計書 データと計算 2章）。画面から切り離した純粋な関数だけを置く。

import type { Day, DayDish, DayState, Food, Ingredient, Nutri, Quad, SlotCode, TargetCell } from './types';
import { DEFAULT_RATIO, N_COUNT, NUTRIENTS, IDX } from './nutrients';

/* ── 端数 ───────────────────────── */

export type RoundMode = 'round' | 'floor' | 'ceil';

/** 浮動小数の誤差（0.1+0.2 など）を消すために、小数第9位で一度そろえる */
const clean = (x: number) => Math.round(x * 1e9) / 1e9;

/** 指定の桁に丸める。round は四捨五入（0.5 は絶対値の大きい側） */
export function roundTo(x: number, digits: number, mode: RoundMode = 'round'): number {
  const p = 10 ** digits;
  const v = clean(x * p);
  const r = mode === 'floor' ? Math.floor(v) : mode === 'ceil' ? Math.ceil(v) : Math.sign(v) * Math.round(Math.abs(v));
  return r / p;
}

/** 偶数丸め（ちょうど半分は偶数側） */
export function roundHalfEven(x: number, digits = 0): number {
  const p = 10 ** digits;
  const v = clean(x * p);
  const f = Math.floor(v);
  const diff = clean(v - f);
  if (diff > 0.5) return (f + 1) / p;
  if (diff < 0.5) return f / p;
  return (f % 2 === 0 ? f : f + 1) / p;
}

/** 表示の文字列。digits 桁に丸めて固定小数で書く */
export function fmt(x: number, digits: number, mode: RoundMode = 'round'): string {
  const v = roundTo(x, digits, mode);
  return (Object.is(v, -0) ? 0 : v).toFixed(digits);
}

/* ── 2-1. 分量 ───────────────────────── */

/** 使用量 ＝ 可食量 ÷（1 − 廃棄率/100） */
export const usage = (edible: number, waste: number) => (waste >= 100 ? 0 : edible / (1 - waste / 100));
/** 使用量 → 可食量 */
export const edibleFromUsage = (use: number, waste: number) => use * (1 - waste / 100);

/** 総可食量 ＝ Σ（1人あたり可食量 × 食数） */
export const totalEdible = (edible: Quad, count: Quad) => edible.reduce((s, v, e) => s + v * count[e], 0);
/** 総使用量 ＝ 総可食量 ÷（1 − 廃棄率/100） */
export const totalUsage = (edible: Quad, count: Quad, waste: number) => usage(totalEdible(edible, count), waste);

/** 入力された文字列が整数かどうか（"60" は整数、"60.0" と "7.5" は小数） */
export const isIntegerInput = (raw: string | number) => (typeof raw === 'number' ? Number.isInteger(raw) : /^\s*-?\d+\s*$/.test(raw));

/**
 * 比率での自動入力。from の喫食者に v を入れたとき、ほかの喫食者 ＝ v ÷ from の比率 × その比率。
 * 入力が整数なら結果も整数（ちょうど半分は偶数側）。小数があれば小数第2位まで。
 */
export function autoFill(v: number, from: number, ratio: readonly number[] = DEFAULT_RATIO, integer = Number.isInteger(v)): Quad {
  const out = [0, 0, 0, 0] as Quad;
  for (let e = 0; e < 4; e++) {
    if (e === from) { out[e] = v; continue; }
    const x = (v / ratio[from]) * ratio[e];
    out[e] = integer ? roundHalfEven(x, 0) : roundTo(x, 2);
  }
  return out;
}

/** 分量計算設定：食数を変えたときの1人あたり */
export type QtyMode = 'perPerson' | 'total';
export function onCountChange(edible: Quad, before: Quad, after: Quad, mode: QtyMode): Quad {
  if (mode === 'perPerson') return [...edible] as Quad;
  if (after.every((c) => c === 0)) return [...edible] as Quad;
  const totalBefore = totalEdible(edible, before);
  const totalAfter = totalEdible(edible, after);
  if (totalAfter === 0) return [...edible] as Quad;
  const k = totalBefore / totalAfter;
  return edible.map((v) => roundTo(v * k, 2)) as Quad;
}

/** 分量の一括変換。比率：基準の喫食者 ÷ 基準の比率 × 各比率。倍率：選んだ喫食者 × 倍率 */
export function convertByRatio(edible: Quad, base: number, ratio: readonly number[] = DEFAULT_RATIO): Quad {
  return edible.map((_, e) => (e === base ? edible[e] : roundTo((edible[base] / ratio[base]) * ratio[e], 2))) as Quad;
}
export function convertByFactor(edible: Quad, eaters: boolean[], factor: number): Quad {
  return edible.map((v, e) => (eaters[e] ? roundTo(v * factor, 2) : v)) as Quad;
}
export const FACTOR_MIN = 0.01;
export const FACTOR_MAX = 999.99;

/* ── 2-2. 栄養価 ───────────────────────── */

export const zero = (): Nutri => new Array(N_COUNT).fill(0);
export const addTo = (a: Nutri, b: Nutri) => { for (let k = 0; k < N_COUNT; k++) a[k] += b[k]; return a; };

/** 食品の栄養価 ＝ 可食量 × 100gあたり ÷ 100 */
export const foodNutri = (edible: number, per100: Nutri): Nutri => per100.map((v) => (edible * v) / 100);

export type FoodMap = Map<string, Food>;
export const foodMap = (foods: Food[]): FoodMap => new Map(foods.map((f) => [f.code, f]));

export interface CalcOptions {
  rounding?: RoundMode;
  /** detail：合計も詳細値で計算（最後に丸める）。display：食品ごとに丸めてから足す */
  sum?: 'detail' | 'display';
  /** 荷重平均のとき、食品群の荷重平均成分値（食品群の2桁 → 100gあたり） */
  weighted?: Map<string, Nutri>;
  /** 集計区分で外した組み合わせ（`${時間区分}-${喫食者}`） */
  excluded?: Set<string>;
}

function per100Of(food: Food | undefined, opt: CalcOptions): Nutri {
  if (!food) return zero();
  if (opt.weighted) {
    const w = opt.weighted.get(food.code.slice(0, 2));
    if (w) return w;
  }
  return food.per100;
}

/** 1つの食品の栄養価（喫食者 e、1人あたり） */
export function ingredientNutri(it: Ingredient, e: number, foods: FoodMap, opt: CalcOptions = {}): Nutri {
  const v = foodNutri(it.edible[e], per100Of(foods.get(it.food), opt));
  if (opt.sum === 'display') return v.map((x, k) => roundTo(x, NUTRIENTS[k].digits, opt.rounding));
  return v;
}

/** 献立計（喫食者 e、1人あたり）。食数が0の喫食者は0 */
export function dishNutri(d: Pick<DayDish, 'items' | 'count'>, e: number, foods: FoodMap, opt: CalcOptions = {}): Nutri {
  const t = zero();
  if (d.count[e] === 0) return t;
  for (const it of d.items) addTo(t, ingredientNutri(it, e, foods, opt));
  return t;
}

/** その献立を1日計・区分計に足すか */
export function counts(d: DayDish, e: number, opt: CalcOptions = {}): boolean {
  if (!d.inTotal) return false;
  if (d.substituteFor) return false; // 代替献立は1人あたりの1日計に足さない
  if (d.count[e] === 0) return false;
  if (opt.excluded?.has(`${d.slot}-${e}`)) return false;
  return true;
}

/** 区分計（slot を省くと1日計） */
export function sumNutri(dishes: DayDish[], e: number, foods: FoodMap, opt: CalcOptions = {}, slot?: SlotCode): Nutri {
  const t = zero();
  for (const d of dishes) {
    if (slot !== undefined && d.slot !== slot) continue;
    if (!counts(d, e, opt)) continue;
    addTo(t, dishNutri(d, e, foods, opt));
  }
  return t;
}
export const dayTotal = (dishes: DayDish[], e: number, foods: FoodMap, opt: CalcOptions = {}) => sumNutri(dishes, e, foods, opt);

/** 表示の桁に丸めた13栄養素 */
export const roundNutri = (n: Nutri, mode: RoundMode = 'round') => n.map((v, k) => roundTo(v, NUTRIENTS[k].digits, mode));

/* ── 2-3. 目標と過不足 ───────────────────────── */

export type DiffKind = 'none' | 'ok' | 'short' | 'over';
export interface DiffResult { kind: DiffKind; delta: number }

/** 過不足。差は表示の桁に丸めた値どうしで計算する */
export function diff(value: number, t: TargetCell | undefined, digits: number, mode: RoundMode = 'round'): DiffResult {
  if (!t) return { kind: 'none', delta: 0 };
  const v = roundTo(value, digits, mode);
  const hasMin = t.min !== undefined && t.min !== null;
  const hasMax = t.max !== undefined && t.max !== null;
  if (hasMin || hasMax) {
    if (hasMin && v < t.min!) return { kind: 'short', delta: roundTo(v - t.min!, digits) };
    if (hasMax && v > t.max!) return { kind: 'over', delta: roundTo(v - t.max!, digits) };
    return { kind: 'ok', delta: 0 };
  }
  if (t.fixed !== undefined && t.fixed !== null) {
    const d = roundTo(v - t.fixed, digits);
    if (d === 0) return { kind: 'ok', delta: 0 };
    return { kind: d < 0 ? 'short' : 'over', delta: d };
  }
  return { kind: 'none', delta: 0 };
}

/** 過不足の表示：−66、＋0.1、○、空欄 */
export function diffLabel(r: DiffResult, digits: number): string {
  if (r.kind === 'none') return '';
  if (r.kind === 'ok') return '○';
  const s = Math.abs(r.delta).toFixed(digits);
  return (r.kind === 'short' ? '−' : '＋') + s;
}

/** 目標のセルの文字：「454〜500」「425〜」「〜1.4」「2.0」 */
export function targetLabel(t: TargetCell | undefined, digits: number): string {
  if (!t) return '';
  const f = (x: number) => x.toFixed(digits);
  const hasMin = t.min !== undefined && t.min !== null;
  const hasMax = t.max !== undefined && t.max !== null;
  if (hasMin || hasMax) return `${hasMin ? f(t.min!) : ''}〜${hasMax ? f(t.max!) : ''}`;
  if (t.fixed !== undefined && t.fixed !== null) return f(t.fixed);
  return '';
}

/** 充足率の基準：範囲なら中央値、片方だけならその値、固定値ならその値 */
export function targetBase(t: TargetCell | undefined): number | null {
  if (!t) return null;
  const hasMin = t.min !== undefined && t.min !== null;
  const hasMax = t.max !== undefined && t.max !== null;
  if (hasMin && hasMax) return (t.min! + t.max!) / 2;
  if (hasMin) return t.min!;
  if (hasMax) return t.max!;
  if (t.fixed !== undefined && t.fixed !== null) return t.fixed;
  return null;
}

/* ── 2-4. PFCと充足率 ───────────────────────── */

export interface Pfc { p: number; f: number; c: number }
export function pfc(n: Nutri): Pfc | null {
  const en = n[IDX.energy];
  if (!(en > 0)) return null;
  const p = ((n[IDX.protein] * 4) / en) * 100;
  const f = ((n[IDX.fat] * 9) / en) * 100;
  return { p, f, c: 100 - (p + f) };
}
/** 目標のPFC（エネルギー・たんぱく質・脂質の中央値から） */
export function targetPfc(t: TargetCell[]): Pfc | null {
  const en = targetBase(t[IDX.energy]);
  const p = targetBase(t[IDX.protein]);
  const f = targetBase(t[IDX.fat]);
  if (!en || p === null || f === null) return null;
  const n = zero(); n[IDX.energy] = en; n[IDX.protein] = p; n[IDX.fat] = f;
  return pfc(n);
}

export const SUFFICIENCY_CAP = 200;
/** 充足率（%）。目標がなければ null。200% で頭打ち */
export function sufficiency(value: number, t: TargetCell | undefined): number | null {
  const b = targetBase(t);
  if (b === null || b === 0) return null;
  return Math.min(SUFFICIENCY_CAP, (value / b) * 100);
}

/* ── 2-5. 発注 ───────────────────────── */

/** 切り上げの前に小数第6位で丸める */
const ceil6 = (x: number) => Math.ceil(Math.round(x * 1e6) / 1e6);
/** 購入量（A）＝ 総使用量を1g単位に切り上げ */
export const purchaseQty = (totalUse: number) => ceil6(totalUse);
/** 発注数 ＝ A ÷ 発注基準量（B）を切り上げ */
export const orderCount = (a: number, b: number) => (b > 0 ? ceil6(a / b) : 0);

/* ── 2-6. 在庫 ───────────────────────── */

export const stockRemain = (carry: number, received: number, used: number) => carry + received - used;
export const stockNext = (remain: number, adjust: number) => remain + adjust;
export const stockAdjustFromNext = (remain: number, next: number) => next - remain;
export const stockIsShort = (remain: number) => remain <= -1;

/* ── 2-7. 離乳食 ───────────────────────── */

export const BABY_STAGES = ['完了期', '後期', '中期', '前期', '準備期', '乳汁期'] as const;
export const babyFromMain = (edible: number, factor = 1.0) => roundTo(edible * factor, 2);
export const babyCopyRight = (edible: number, factor = 0.8) => roundTo(edible * factor, 2);

/* ── 2-8. すくすく ───────────────────────── */

/** カウプ指数 ＝ 体重kg ÷ 身長m²（小数第1位） */
export const kaup = (weightKg: number, heightCm: number) => roundTo(weightKg / (heightCm / 100) ** 2, 1);
/** 基礎代謝量 ＝ 基礎代謝基準値 × 体重（整数に四捨五入） */
export const bmr = (base: number, weightKg: number) => roundTo(base * weightKg, 0);
/** 推定エネルギー必要量 ＝ 基礎代謝量 × 身体活動レベル ＋ エネルギー蓄積量（整数に四捨五入） */
export const eer = (bmrValue: number, pal: number, storage: number) => roundTo(bmrValue * pal + storage, 0);

/* ── 日報の状態 ───────────────────────── */

export function dayState(d: Day | undefined): DayState {
  if (!d || (!d.plan && !d.actual)) return 'none';
  if (!d.plan && d.actual) return 'actualOnly';
  if (d.fixed) return 'actual';
  return 'plan';
}
export const DAY_STATE_LABEL: Record<DayState, string> = { none: '', plan: '予定', actual: '実施', actualOnly: '実施のみ' };
/** 表に出す日報（確定・実施のみは実施、それ以外は予定） */
export function shownReport(d: Day | undefined) {
  if (!d) return undefined;
  if (d.fixed || !d.plan) return d.actual ?? d.plan;
  return d.plan;
}
