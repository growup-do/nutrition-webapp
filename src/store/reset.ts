// サンプルデータを最初の状態に戻す（確認用のバーから）。
//   栄養計算のデータ（'nut:data-v1:…'）と画面の設定を消す。ログインの状態、確認用の表示、確認メモの作成者名は残す。
//   会計のキー（'proto-…' 'memo-…'）には触れない（storageKey.ts の clearAll は 'nut:' のキーだけを見る）。

import { clearAll } from '../lib/storageKey';

const KEEP = ['logged-in', 'review-mode', 'proto-dock-hidden', 'sidenav-hidden', 'page'];
export function resetSampleData() {
  clearAll((name) => KEEP.includes(name) || name.startsWith('memo-'));
}
