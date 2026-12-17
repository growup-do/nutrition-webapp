// データの型（設計書 データと計算 1章）。

/** 喫食者4区分。順番は 未満児・以上児・職員・検食 で固定 */
export type Quad = [number, number, number, number];
/** 13栄養素。順番は NUTRIENTS で固定 */
export type Nutri = number[];
/** 喫食時間区分。1 十時、3 昼食、5 三時 */
export type SlotCode = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;

export interface OrderSetting { name: string; baseQty: number; unit: string; supplier: string; basePrice?: number; stock: boolean }

export interface Food {
  /** 成分表の食品番号5桁 */
  code: string;
  name: string; kana: string; alias?: string;
  /** 食品群（2桁＋名前） */
  group: string;
  color3: '赤' | '黄' | '緑' | ''; group4: 1 | 2 | 3 | 4 | 0; group6: 1 | 2 | 3 | 4 | 5 | 6 | 0;
  kind: '穀類' | '動物性' | '';
  staple?: string;
  /** 廃棄率（%） */
  waste: number;
  /** 可食部100gあたり */
  per100: Nutri;
  /** 100g単価（円） */
  price100?: number;
  hidden?: boolean; memo?: string;
  order?: OrderSetting;
}

/** 献立の中の食品。分量は可食量で持つ */
export interface Ingredient { food: string; edible: Quad; prep?: string; staple?: string }

export interface Dish {
  /** '00001'〜'89999' 利用者、'90000'〜'99999' ダウンロード献立（編集できない） */
  code: string;
  name: string; kana: string;
  /** 選別1〜3 */
  tags: [string, string, string];
  items: Ingredient[]; steps: string[]; photo?: string; hidden?: boolean;
}

/** 日報の中の献立。マスターの写しを持つ */
export interface DayDish {
  id: string; slot: SlotCode;
  /** 料理分類 */
  course?: string;
  code: string; name: string;
  /** 食数 */
  count: Quad;
  /** 集計に含める */
  inTotal: boolean;
  items: Ingredient[]; steps: string[];
  /** 代替献立のとき、元の献立の id */
  substituteFor?: string;
}

export interface DayReport { dishes: DayDish[]; weather?: string; temp?: number; comment?: string; photo?: string; prices?: Record<string, number> }

/** fixed＝実施で保存して予定が確定した */
export interface Day { date: string; plan?: DayReport; actual?: DayReport; fixed: boolean }

/** 日報の状態（保存しない。Day から求める） */
export type DayState = 'none' | 'plan' | 'actual' | 'actualOnly';

/** 目標：固定値と範囲（下限・上限の片方だけでもよい） */
export interface TargetCell { fixed?: number; min?: number; max?: number }
/** 喫食者ごと × 13栄養素 */
export type TargetSet = [TargetCell[], TargetCell[], TargetCell[], TargetCell[]];
