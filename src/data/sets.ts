// 献立セット（よく使う組み合わせ）。画面仕様 2章「献立セットから追加」と工程4の献立セットで使う。

import type { SlotCode } from '../lib/types';

export interface DishSet { code: string; name: string; items: { slot: SlotCode; dish: string }[] }

export const SAMPLE_SETS: DishSet[] = [
  { code: '001', name: '和食の昼食（魚）', items: [{ slot: 3, dish: '00001' }, { slot: 3, dish: '00140' }, { slot: 3, dish: '00200' }, { slot: 3, dish: '00232' }] },
  { code: '002', name: 'カレーの日', items: [{ slot: 3, dish: '00012' }, { slot: 3, dish: '00119' }, { slot: 3, dish: '00250' }] },
  { code: '003', name: '十時と三時（牛乳とおやつ）', items: [{ slot: 1, dish: '00263' }, { slot: 5, dish: '00261' }, { slot: 5, dish: '00300' }] },
  { code: '004', name: 'うどんの昼食', items: [{ slot: 3, dish: '00040' }, { slot: 3, dish: '00205' }, { slot: 3, dish: '00251' }] },
];
