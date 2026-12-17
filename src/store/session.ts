// 画面をまたいで使う設定と、ログイン中のアカウント（ブラウザに保存）。
//   会計の store/session.ts と同じ形（useSyncExternalStore と localStorage）。保存キーは 'nut:session-v1'。

import { useSyncExternalStore } from 'react';
import { lsJson, lsRemove, lsSetJson } from '../lib/storageKey';
import { DEFAULT_MEMBER_ACCESS, FULL_ACCESS, type Access } from './access';

export type StartScreen = 'ホーム' | '日報' | 'カレンダー日報' | 'カレンダー';
export const START_SCREENS: StartScreen[] = ['ホーム', '日報', 'カレンダー日報', 'カレンダー'];

export interface Session {
  favorites: string[];
  /** 確認用のバーの権限の切替。見るだけのときは入力と保存ができない */
  role: '入力できる' | '見るだけ';
  startScreen: StartScreen;
  access: Access;
  memberAccess: Record<string, Access>;
  accountId: string;
  /** 日報で見ている日。カレンダーやホームから移るときに渡す */
  day: string;
  /** カレンダー日報・カレンダーで見ている月（'YYYY-MM'） */
  month: string;
  /** 喫食者（0 未満児 1 以上児 2 職員 3 検食）。カレンダー2種とホームで引き継ぐ */
  eater: number;
  /** 時間区分の絞り込み（空＝全区分） */
  slots: number[];
  /** 日報の下段（栄養価）を閉じているか */
  dailyCompact: boolean;
}

const KEY = 'session-v1';
const DEFAULT: Session = {
  favorites: ['日報', 'カレンダー', '献立マスター', '発注'],
  role: '入力できる',
  startScreen: 'ホーム',
  access: FULL_ACCESS,
  memberAccess: DEFAULT_MEMBER_ACCESS,
  accountId: 'me',
  day: '2026-04-24',
  month: '2026-04',
  eater: 0,
  slots: [],
  dailyCompact: false,
};

let state: Session = { ...DEFAULT, ...lsJson<Partial<Session>>(KEY, {}) };
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function getSession() { return state; }
export function setSession(patch: Partial<Session> | ((s: Session) => Partial<Session>)) {
  const p = typeof patch === 'function' ? patch(state) : patch;
  state = { ...state, ...p };
  lsSetJson(KEY, state);
  emit();
}
export function resetSession() { state = DEFAULT; lsRemove(KEY); emit(); }
export function useSession(): Session {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => state, () => state);
}
/** 見るだけ（確認用のバーの切替） */
export const isViewOnly = (s: Session) => s.role !== '入力できる';
