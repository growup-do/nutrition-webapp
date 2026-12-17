// 月の画面（ホーム、カレンダー日報、カレンダー）で共通に使う計算。

import type { Day, DayDish, DayReport, Nutri, Quad } from './types';
import type { CalcOptions, FoodMap } from './calc';
import { dayTotal, shownReport, sufficiency, zero, addTo } from './calc';
import { daysOfMonth, isOffDay, weekday } from './today';
import { NUTRIENTS } from './nutrients';
import type { TargetCell } from './types';
import { SATURDAY, WEEKDAY } from '../data/days';

/** 月曜はじまりの週の一覧（前後の月の日は null） */
export function weeksOf(yyyymm: string): (string | null)[][] {
  const list = daysOfMonth(yyyymm);
  const lead = (weekday(list[0]) + 6) % 7;
  const cells: (string | null)[] = [...Array(lead).fill(null), ...list];
  while (cells.length % 7) cells.push(null);
  const out: (string | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) out.push(cells.slice(i, i + 7));
  return out;
}

/** 表に出す献立（代替献立は出さない） */
export const visibleDishes = (r: DayReport | undefined): DayDish[] => (r ? r.dishes.filter((d) => !d.substituteFor) : []);

/** その日の代表の献立（昼食の主菜、なければ昼食の最初） */
export function mainDish(r: DayReport | undefined): DayDish | undefined {
  const v = visibleDishes(r);
  return v.find((d) => d.slot === 3 && d.course === '主菜') ?? v.find((d) => d.slot === 3) ?? v[0];
}

/** その日の1日計（表に出す日報で） */
export function dayNutri(d: Day | undefined, e: number, foods: FoodMap, opt: CalcOptions): Nutri | null {
  const r = shownReport(d);
  if (!r || !r.dishes.length) return null;
  return dayTotal(r.dishes, e, foods, opt);
}

/** 月平均（日報のある日のうち、除外日と、日曜・祝日を除いた日） */
export function monthAverage(days: Record<string, Day>, yyyymm: string, e: number, foods: FoodMap, opt: CalcOptions, offDays: string[]): { avg: Nutri | null; n: number } {
  const t = zero();
  let n = 0;
  for (const d of daysOfMonth(yyyymm)) {
    if (offDays.includes(d) || isOffDay(d)) continue;
    const v = dayNutri(days[d], e, foods, opt);
    if (!v) continue;
    addTo(t, v); n++;
  }
  return { avg: n ? t.map((x) => x / n) : null, n };
}

/** 充足率の低い順に、足りない栄養素を最大 n 個 */
export function lowest(value: Nutri, target: TargetCell[] | undefined, n = 3): { k: number; rate: number }[] {
  return NUTRIENTS.map((_, k) => ({ k, rate: sufficiency(value[k], target?.[k]) }))
    .filter((x): x is { k: number; rate: number } => x.rate !== null && x.rate < 100)
    .sort((a, b) => a.rate - b.rate)
    .slice(0, n);
}

/** その日の基本の食数（土曜は少ない） */
export const baseCounts = (date: string): Quad => [...(weekday(date) === 6 ? SATURDAY : WEEKDAY)] as Quad;

/** 写真があるか */
export const hasPhoto = (d: Day | undefined) => !!shownReport(d)?.photo;
