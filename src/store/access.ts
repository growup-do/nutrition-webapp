// アカウントごとの使える機能（設計書 5-4）。
//   単位：main（献立・集計・マスター・目標・離乳食、基本の設定）／order（発注・在庫）／suku（すくすく）／admin（ユーザー管理、バックアップ、データの受け渡し）。
//   ホームと帳票の印刷は全員が開ける。
//   それぞれ 'edit'（入力できる）／'view'（見るだけ）／'none'（開けない）。
//   すくすくを分けるのは、園児の生年月日と身体測定の値を扱うため。

import { MENU_GROUPS } from '../menu';

export type AccessKey = 'main' | 'order' | 'suku' | 'admin';
export type Level = 'edit' | 'view' | 'none';
export type Access = Record<AccessKey, Level>;

export const ACCESS_ITEMS: { key: AccessKey; label: string; note: string }[] = [
  { key: 'main', label: '献立・集計・マスター', note: '日報、カレンダー、集計、マスター、目標・アレルギー、離乳食、基本設定' },
  { key: 'order', label: '発注・在庫', note: '発注、在庫' },
  { key: 'suku', label: 'すくすく', note: '目標量算定、園児情報、測定値' },
  { key: 'admin', label: '管理', note: 'ユーザー管理、データの受け渡し、バックアップ' },
];

export const FULL_ACCESS: Access = { main: 'edit', order: 'edit', suku: 'edit', admin: 'edit' };
export const VIEW_ALL: Access = { main: 'view', order: 'view', suku: 'view', admin: 'view' };

const groupItems = (k: string) => MENU_GROUPS.find((g) => g.key === k)?.items ?? [];
const PAGE_KEY: Record<string, AccessKey> = {
  ...Object.fromEntries(groupItems('order').map((p) => [p, 'order' as const])),
  ...Object.fromEntries(groupItems('suku').map((p) => [p, 'suku' as const])),
  ユーザー管理: 'admin', データの受け渡し: 'admin', バックアップ: 'admin',
};
/** 全員が開ける画面 */
const ALWAYS = ['ホーム', '帳票の印刷', 'ログイン'];

export const accessKeyOf = (page: string): AccessKey | null => (ALWAYS.includes(page) ? null : PAGE_KEY[page] ?? 'main');

/** その画面を、このアカウントで開けるか */
export function canOpen(page: string, a: Access): boolean {
  const k = accessKeyOf(page);
  return k === null || a[k] !== 'none';
}
/** その画面で入力できるか（アカウントの設定。確認用のバーの「見るだけ」は session.role で別に見る） */
export function canEditPage(page: string, a: Access): boolean {
  const k = accessKeyOf(page);
  if (k === null) return a.main === 'edit';
  return a[k] === 'edit';
}

export function firstAllowed(): string { return 'ホーム'; }

export function accessLabel(a: Access): string {
  if (ACCESS_ITEMS.every((i) => a[i.key] === 'edit')) return 'すべての機能';
  if (ACCESS_ITEMS.every((i) => a[i.key] === 'view')) return 'すべての画面を見るだけ';
  return ACCESS_ITEMS.filter((i) => a[i.key] !== 'none').map((i) => i.label + (a[i.key] === 'view' ? '（見るだけ）' : '')).join('・') || 'なし';
}

export const ACCESS_DENIED = 'このアカウントでは利用できません（利用できる機能は管理者が設定します）';

/** アカウントの一覧。パスワードは store/review.ts */
export const ACCOUNTS: { id: string; name: string; kana: string; email: string; dept: string; role: '管理者' | '担当者' }[] = [
  { id: 'me', name: '栄養士', kana: 'エイヨウシ', email: 'eiyou@example.jp', dept: '給食室', role: '管理者' },
  { id: 'chori', name: '調理 担当者', kana: 'チョウリ タントウシャ', email: 'chori@example.jp', dept: '給食室', role: '担当者' },
  { id: 'encho', name: '園長', kana: 'エンチョウ', email: 'encho@example.jp', dept: '園長室', role: '担当者' },
];
export const accountOf = (id: string) => ACCOUNTS.find((a) => a.id === id) ?? ACCOUNTS[0];

export const DEFAULT_MEMBER_ACCESS: Record<string, Access> = {
  me: FULL_ACCESS,
  chori: { main: 'view', order: 'edit', suku: 'none', admin: 'none' },
  encho: VIEW_ALL,
};
