// ログインできるアカウント（プロトタイプのテスト用。本番にはない仕組み）。設計書 5-4。
//   me（栄養士）：すべての機能。確認メモが見える。
//   chori（調理 担当者）／encho（園長）：使える機能が限られる（store/access.ts）。
//   kakunin（確認用）：確認メモなどプロトタイプ確認用の表示を出さない。初めは止めておく。
//   パスワードは会計のプロトタイプと別の値。画面や報告には書かない。

import { ACCOUNTS } from './access';
import { lsGet, lsRemove, lsSet } from '../lib/storageKey';

export const STANDARD_ACCOUNT = { email: 'eiyou@example.jp', password: 'Kondate-4817' };
export const REVIEW_ACCOUNT = { email: 'kakunin@example.jp', password: 'Mikata-2593' };
/** 確認用アカウントを止めているあいだは true。再開するときは false にする */
export const REVIEW_ACCOUNT_DISABLED = true;
export const MEMBER_PASSWORDS: Record<string, string> = {
  chori: 'Hocho-6204',
  encho: 'Sakura-3751',
};

export interface LoginHit { kind: 'standard' | 'review'; id: string }

export function matchAccount(email: string, password: string): LoginHit | null {
  const e = email.trim().toLowerCase();
  if (e === STANDARD_ACCOUNT.email && password === STANDARD_ACCOUNT.password) return { kind: 'standard', id: 'me' };
  if (!REVIEW_ACCOUNT_DISABLED && e === REVIEW_ACCOUNT.email && password === REVIEW_ACCOUNT.password) return { kind: 'review', id: 'me' };
  const member = ACCOUNTS.find((a) => a.id !== 'me' && a.email === e);
  if (member && MEMBER_PASSWORDS[member.id] === password) return { kind: 'standard', id: member.id };
  return null;
}
export const isDisabledAccount = (email: string) => REVIEW_ACCOUNT_DISABLED && email.trim().toLowerCase() === REVIEW_ACCOUNT.email;

const KEY = 'review-mode';
export const isReviewMode = () => lsGet(KEY) === '1';
export const setReviewMode = (on: boolean) => { if (on) lsSet(KEY, '1'); else lsRemove(KEY); };
