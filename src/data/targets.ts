// 4月の目標（設計書 データと計算 3-5。現行の画面の値）。5月も同じ値で始める。職員と検食は目標なし。

import type { TargetCell, TargetSet } from '../lib/types';

const r = (min?: number, max?: number): TargetCell => ({ min, max });
const f = (fixed: number): TargetCell => ({ fixed });

const UNDER: TargetCell[] = [r(454, 500), r(11.6, 23.2), r(10.3, 15.5), r(57.9, 81.0), r(425), r(213), f(2.0), r(188, 300), r(0.2), r(0.28), r(18), r(3.3), r(undefined, 1.4)];
const OVER: TargetCell[] = [r(562, 620), r(14.4, 28.7), r(12.8, 19.1), r(71.7, 100.4), r(473), r(259), f(2.3), r(225, 315), r(0.23), r(0.36), r(18), r(4.1), r(undefined, 1.6)];
const NONE: TargetCell[] = [];

export const APRIL_TARGET: TargetSet = [UNDER, OVER, NONE, NONE];

/** 月（YYYY-MM）→ 目標 */
export const SAMPLE_TARGETS: Record<string, TargetSet> = {
  '2026-03': APRIL_TARGET,
  '2026-04': APRIL_TARGET,
  '2026-05': APRIL_TARGET,
};
