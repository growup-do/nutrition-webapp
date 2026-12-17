// 13栄養素と喫食者（設計書 データと計算 1章）。

export interface NutrientDef { key: string; name: string; short: string; unit: string; digits: number }

export const NUTRIENTS: NutrientDef[] = [
  { key: 'energy', name: 'エネルギー', short: 'エネルギー', unit: 'kcal', digits: 0 },
  { key: 'protein', name: 'たんぱく質', short: 'たんぱく質', unit: 'g', digits: 1 },
  { key: 'fat', name: '脂質', short: '脂質', unit: 'g', digits: 1 },
  { key: 'carb', name: '炭水化物', short: '炭水化物', unit: 'g', digits: 1 },
  { key: 'k', name: 'カリウム', short: 'カリウム', unit: 'mg', digits: 0 },
  { key: 'ca', name: 'カルシウム', short: 'カルシウム', unit: 'mg', digits: 0 },
  { key: 'fe', name: '鉄', short: '鉄', unit: 'mg', digits: 1 },
  { key: 'rae', name: 'レチノール活性当量', short: 'レチノール', unit: 'µg', digits: 0 },
  { key: 'b1', name: 'ビタミンB1', short: 'ビタミンB1', unit: 'mg', digits: 2 },
  { key: 'b2', name: 'ビタミンB2', short: 'ビタミンB2', unit: 'mg', digits: 2 },
  { key: 'c', name: 'ビタミンC', short: 'ビタミンC', unit: 'mg', digits: 0 },
  { key: 'fiber', name: '食物繊維総量', short: '食物繊維', unit: 'g', digits: 1 },
  { key: 'salt', name: '食塩相当量', short: '食塩', unit: 'g', digits: 1 },
];
export const N_COUNT = NUTRIENTS.length;
export const IDX = { energy: 0, protein: 1, fat: 2, carb: 3, k: 4, ca: 5, fe: 6, rae: 7, b1: 8, b2: 9, c: 10, fiber: 11, salt: 12 } as const;

export const EATERS = ['未満児', '以上児', '職員', '検食'] as const;
/** 比率の初期値（基本設定で直せる） */
export const DEFAULT_RATIO: [number, number, number, number] = [0.8, 1.0, 1.5, 1.0];

export const SLOTS: { code: 1 | 3 | 5; name: string }[] = [
  { code: 1, name: '十時' },
  { code: 3, name: '昼食' },
  { code: 5, name: '三時' },
];
export const slotName = (c: number) => SLOTS.find((s) => s.code === c)?.name ?? `区分${c}`;

/** 料理分類（区分ごとの候補。並びの順でもある） */
export const COURSES = ['主食', '主菜', '副菜', '汁物', '果物', '飲み物', 'おやつ'];
