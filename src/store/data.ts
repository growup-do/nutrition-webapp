// 日報・マスター・目標・計算の設定（ブラウザに保存）。保存キーは 'nut:data-v1:種類'（設計書 データと計算 1章「保存」）。
//   型を変えたら v1 の番号を上げ、古いデータは捨ててサンプルに戻す。
//   画面は useData() で読み、保存は saveDay などで書く（画面の編集中の内容は画面の状態として持つ）。

import { useSyncExternalStore } from 'react';
import { lsJson, lsRemove, lsSetJson } from '../lib/storageKey';
import type { Day, Dish, Food, TargetSet } from '../lib/types';
import type { CalcOptions, QtyMode, RoundMode } from '../lib/calc';
import { foodMap } from '../lib/calc';
import { DEFAULT_RATIO } from '../lib/nutrients';
import { SAMPLE_FOODS } from '../data/foods';
import { SAMPLE_DISHES } from '../data/dishes';
import { buildSampleDays } from '../data/days';
import { SAMPLE_TARGETS } from '../data/targets';
import { SAMPLE_SETS, type DishSet } from '../data/sets';

const V = 'data-v1:';
const KEYS = ['days', 'dishes', 'foods', 'orders', 'stock', 'baby', 'suku', 'settings', 'targets', 'sets'] as const;

export interface CalcSettings {
  /** 比率（未満児・以上児・職員・検食） */
  ratio: [number, number, number, number];
  /** 比率での自動入力 */
  ratioOn: boolean;
  /** 食数を変えたときの分量 */
  qtyMode: QtyMode;
  /** 端数の処理 */
  rounding: RoundMode;
  /** 合計の計算 */
  sum: 'detail' | 'display';
  /** 計算方式 */
  method: 'normal' | 'weighted';
  /** 集計区分で外した組み合わせ（`${時間区分}-${喫食者}`） */
  excluded: string[];
  /** 除外日（集計から外す日）。日曜・祝日は自動 */
  offDays: string[];
  /** 日報の表示：可食量か使用量か */
  qtyView: 'edible' | 'usage';
  /** カレンダー日報・カレンダーに出す栄養素（NUTRIENTS の番号） */
  calNutrients: number[];
  /** カレンダー日報で、献立を登録したあとに進む向き */
  calNext: 'down' | 'right';
}

export const DEFAULT_SETTINGS: CalcSettings = {
  ratio: [...DEFAULT_RATIO],
  ratioOn: true,
  qtyMode: 'perPerson',
  rounding: 'round',
  sum: 'detail',
  method: 'normal',
  excluded: [],
  offDays: [],
  qtyView: 'edible',
  calNutrients: [0, 1, 2, 12],
  calNext: 'down',
};

export interface DataState {
  days: Record<string, Day>;
  dishes: Dish[];
  foods: Food[];
  targets: Record<string, TargetSet>;
  settings: CalcSettings;
  sets: DishSet[];
}

function load(): DataState {
  const dishes = lsJson<Dish[] | null>(V + 'dishes', null) ?? SAMPLE_DISHES;
  return {
    dishes,
    foods: lsJson<Food[] | null>(V + 'foods', null) ?? SAMPLE_FOODS,
    days: lsJson<Record<string, Day> | null>(V + 'days', null) ?? buildSampleDays(SAMPLE_DISHES),
    targets: lsJson<Record<string, TargetSet> | null>(V + 'targets', null) ?? SAMPLE_TARGETS,
    sets: lsJson<DishSet[] | null>(V + 'sets', null) ?? SAMPLE_SETS,
    settings: { ...DEFAULT_SETTINGS, ...lsJson<Partial<CalcSettings>>(V + 'settings', {}) },
  };
}

let state: DataState = load();
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export const getData = () => state;
export function useData(): DataState {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => state, () => state);
}

function put<K extends keyof DataState>(key: K, value: DataState[K]) {
  state = { ...state, [key]: value };
  lsSetJson(V + key, value);
  emit();
}

/** 1日分を保存する。null で削除 */
export function saveDay(date: string, day: Day | null) {
  const days = { ...state.days };
  if (day && (day.plan || day.actual)) days[date] = day;
  else delete days[date];
  put('days', days);
}
/** 複数の日をまとめて書く（カレンダーの貼り付け・入れ替え・削除。null で削除） */
export function saveDays(patch: Record<string, Day | null>) {
  const days = { ...state.days };
  for (const [d, v] of Object.entries(patch)) {
    if (v && (v.plan || v.actual)) days[d] = { ...v, date: d };
    else delete days[d];
  }
  put('days', days);
}
export const saveDishes = (dishes: Dish[]) => put('dishes', dishes);
export const saveFoods = (foods: Food[]) => put('foods', foods);
export const saveSets = (sets: DishSet[]) => put('sets', sets);
export const saveTargets = (targets: Record<string, TargetSet>) => put('targets', targets);
export const saveSettings = (patch: Partial<CalcSettings>) => put('settings', { ...state.settings, ...patch });

/** サンプルに戻す（確認用のバーの「サンプルデータを最初に戻す」からも呼ばれる） */
export function resetData() {
  for (const k of KEYS) lsRemove(V + k);
  state = load();
  emit();
}

/* ── 計算に渡すもの ───────────────────────── */

let cacheFoods: Food[] | null = null;
let cacheMap = foodMap([]);
export function foodsMap(foods: Food[]) {
  if (foods !== cacheFoods) { cacheFoods = foods; cacheMap = foodMap(foods); }
  return cacheMap;
}
export function calcOptions(s: CalcSettings): CalcOptions {
  return { rounding: s.rounding, sum: s.sum, excluded: new Set(s.excluded) };
}
/** その月の目標（なければ直近の前の月） */
export function targetOf(targets: Record<string, TargetSet>, yyyymm: string): TargetSet | undefined {
  if (targets[yyyymm]) return targets[yyyymm];
  const keys = Object.keys(targets).filter((k) => k <= yyyymm).sort();
  return keys.length ? targets[keys[keys.length - 1]] : undefined;
}
export const isDownloadDish = (code: string) => code >= '90000';
