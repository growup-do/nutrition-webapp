// 色・角丸・文字の大きさ（設計書 5-1）。画面のファイルに色を直接書かず、ここから引く。
//   鈴木さんがデザインを決めたら、この1ファイルを差し替える。
//   値は白地との明暗差を計算して選んだ（本文の文字はすべて 4.5 以上）。

export const C = {
  /** アクセント（塗り、枠、白地の文字） */
  accent: '#b0592a',
  /** アクセントの濃い色（薄い地の上の文字、ホバー） */
  accentDark: '#8c4218',
  /** アクセントの薄い地（上の文字は必ず accentDark） */
  accentSoft: '#fbf1ea',
  accentLine: '#ecc9b2',

  /** 予定 */
  plan: '#1f6fb2', planSoft: '#e8f1fa',
  /** 実施 */
  actual: '#b8343f', actualSoft: '#fdecee',
  /** アレルギー献立 */
  allergy: '#b3246b', allergySoft: '#fdeaf3',
  /** 代替献立 */
  substitute: '#1d5fa8', substituteSoft: '#e7f0fb',
  /** 不足（数値の前に「−」） */
  short: '#a8480a', shortSoft: '#fff1e2',
  /** 超過（数値の前に「＋」） */
  over: '#7a3fa0', overSoft: '#f4ebfa',
  /** 範囲内 */
  ok: '#2f7a3a', okSoft: '#e9f5ea',
  /** 離乳食の帯 */
  baby: '#5d7412', babySoft: '#f2f6dd',
  /** すくすくの帯 */
  suku: '#2f7a3a', sukuSoft: '#e9f5ea',

  /** 文字 */
  text: '#22303c',
  textSub: '#5b6773',
  textMute: '#7a8794',
  textOff: '#9aa5b1',
  textIcon: '#3d4a56',
  /** 面 */
  page: '#e8ecf0',
  surface: '#ffffff',
  surfaceSub: '#f6f8fa',
  surfaceMute: '#f1f4f6',
  hover: '#eef2f6',
  /** 入力できないセルの地 */
  readonly: '#f3f5f7',
  /** 枠線 */
  line: '#dde4ea',
  lineSoft: '#eef2f5',
  inputLine: '#cfd8e0',

  /** 危険（削除など戻せない操作） */
  danger: '#c0392b', dangerSoft: '#fdecea',
  /** 注意 */
  warn: '#8a5a00', warnSoft: '#fff7e6', warnLine: '#f3d9b0',
  /** 選択中の行 */
  select: '#fff7cc', selectLine: '#f3e3a0',
  /** 日曜・祝日 */
  holiday: '#b8343f', saturday: '#1f6fb2',

  /** 確認用のバー・確認メモ（製品の部品と見分ける） */
  proto: '#d97706', protoSoft: '#fff7e6', protoBand: '#fffbe8', protoBandLine: '#d9b44a', protoInk: '#6b5310',
  /** システムからの確認メモ */
  sys: '#2563c9', sysSoft: '#e8f0fb',
  white: '#ffffff',
} as const;

/** 左メニューの分類ごとの色（地／文字）。設計書 4-1 */
export const GROUP_COLORS: Record<string, { bg: string; ink: string }> = {
  menu: { bg: '#ffdcb8', ink: '#8c4218' },
  sum: { bg: '#cfe6f5', ink: '#1d5fa8' },
  print: { bg: '#dbcbba', ink: '#7a4416' },
  order: { bg: '#f5e79a', ink: '#6b5300' },
  master: { bg: '#e0d9f7', ink: '#4f49a8' },
  target: { bg: '#f8d3df', ink: '#9c2f58' },
  baby: { bg: '#e3edb4', ink: '#55690f' },
  suku: { bg: '#cdebcf', ink: '#2b6e35' },
  settings: { bg: '#e3e8ec', ink: '#4d5b68' },
};

/** グラフの色（PFC・充足率） */
export const CHART = {
  target: '#22303c',
  fill: 'rgba(176, 89, 42, .28)',
  stroke: '#b0592a',
  grid: '#dde4ea',
  ring100: '#5b6773',
};

/** 寸法 */
export const SIZE = {
  radius: 8,
  radiusLg: 12,
  rowH: 28,
  font: 14,
  fontTable: 13,
  fontMin: 12,
  headerH: 50,
  sideNav: 60,
};

export const FONT = {
  head: "'Zen Kaku Gothic New', sans-serif",
  body: "'Noto Sans JP', sans-serif",
};
