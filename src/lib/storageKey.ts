// ブラウザの保存領域のキー（設計書 3-2）。
//   公開すると会計と同じ growup-do.github.io の下に並び、保存領域を共有する。
//   栄養計算のキーはすべて 'nut:' を頭に付け、ここの関数を通して読み書きする（直接 localStorage を呼ばない）。

export const PREFIX = 'nut:';
export const storageKey = (name: string) => PREFIX + name;

type Area = 'local' | 'session';
const area = (a: Area): Storage | null => {
  try { return a === 'local' ? window.localStorage : window.sessionStorage; } catch { return null; }
};

function get(a: Area, name: string): string | null {
  try { return area(a)?.getItem(storageKey(name)) ?? null; } catch { return null; }
}
function set(a: Area, name: string, value: string): boolean {
  try { area(a)?.setItem(storageKey(name), value); return true; } catch { return false; }
}
function remove(a: Area, name: string) {
  try { area(a)?.removeItem(storageKey(name)); } catch { /* 保存できない環境は無視 */ }
}

/** ブラウザに残す（タブを閉じても残る） */
export const lsGet = (name: string) => get('local', name);
export const lsSet = (name: string, value: string) => set('local', name, value);
export const lsRemove = (name: string) => remove('local', name);
/** タブを閉じるまで残す */
export const ssGet = (name: string) => get('session', name);
export const ssSet = (name: string, value: string) => set('session', name, value);
export const ssRemove = (name: string) => remove('session', name);

/** JSON で読む。読めなければ fallback */
export function lsJson<T>(name: string, fallback: T): T {
  const raw = lsGet(name);
  if (!raw) return fallback;
  try { return JSON.parse(raw) as T; } catch { return fallback; }
}
/** JSON で書く。保存領域があふれたら false */
export const lsSetJson = (name: string, value: unknown) => lsSet(name, JSON.stringify(value));

/** 栄養計算のキーをすべて消す（サンプルデータを最初の状態に戻す）。会計のキーには触れない */
export function clearAll(keep: (name: string) => boolean = () => false) {
  for (const a of ['local', 'session'] as Area[]) {
    const s = area(a);
    if (!s) continue;
    const keys: string[] = [];
    for (let i = 0; i < s.length; i++) { const k = s.key(i); if (k && k.startsWith(PREFIX)) keys.push(k); }
    keys.filter((k) => !keep(k.slice(PREFIX.length))).forEach((k) => s.removeItem(k));
  }
}
