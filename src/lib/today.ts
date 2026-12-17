// 基準の日付（設計書 5-5）。サンプルの「今日」は 2026年4月24日（金）に固定する。
//   実際の日付を使うのは、確認メモの日時と機能一覧の「時点」だけ。

export const TODAY = '2026-04-24';

const WEEK = ['日', '月', '火', '水', '木', '金', '土'];

/** 'YYYY-MM-DD' → Date（時差でずれないよう、その日の正午にする） */
export const toDate = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d, 12); };
export const toIso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const addDays = (iso: string, n: number) => { const d = toDate(iso); d.setDate(d.getDate() + n); return toIso(d); };
export const weekday = (iso: string) => toDate(iso).getDay();
export const weekName = (iso: string) => WEEK[weekday(iso)];
export const WEEK_NAMES = WEEK;
export const ym = (iso: string) => iso.slice(0, 7);
export const dayOf = (iso: string) => Number(iso.slice(8, 10));
export const monthOf = (iso: string) => Number(iso.slice(5, 7));
export const yearOf = (iso: string) => Number(iso.slice(0, 4));
/** その月の日（'YYYY-MM' → 'YYYY-MM-DD' の一覧） */
export function daysOfMonth(yyyymm: string): string[] {
  const [y, m] = yyyymm.split('-').map(Number);
  const n = new Date(y, m, 0).getDate();
  return Array.from({ length: n }, (_, i) => `${yyyymm}-${String(i + 1).padStart(2, '0')}`);
}
export const addMonths = (yyyymm: string, n: number) => {
  const [y, m] = yyyymm.split('-').map(Number);
  const d = new Date(y, m - 1 + n, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};
/** 2026年4月24日（金） */
export const fmtLong = (iso: string) => `${yearOf(iso)}年${monthOf(iso)}月${dayOf(iso)}日（${weekName(iso)}）`;
/** 4月24日（金） */
export const fmtShort = (iso: string) => `${monthOf(iso)}月${dayOf(iso)}日（${weekName(iso)}）`;
/** 4月24日 */
export const fmtMd = (iso: string) => `${monthOf(iso)}月${dayOf(iso)}日`;
/** 2026年4月 */
export const fmtYm = (yyyymm: string) => `${Number(yyyymm.slice(0, 4))}年${Number(yyyymm.slice(5, 7))}月`;

/** 祝日（サンプルの期間 2026年3月〜5月） */
export const HOLIDAYS: Record<string, string> = {
  '2026-03-20': '春分の日',
  '2026-04-29': '昭和の日',
  '2026-05-03': '憲法記念日',
  '2026-05-04': 'みどりの日',
  '2026-05-05': 'こどもの日',
  '2026-05-06': '振替休日',
};
export const isHoliday = (iso: string) => !!HOLIDAYS[iso];
/** 日曜か祝日 */
export const isOffDay = (iso: string) => weekday(iso) === 0 || isHoliday(iso);
