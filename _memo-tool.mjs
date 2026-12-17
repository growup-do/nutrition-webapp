// 確認メモ（Firestore protoMemos）の一覧表示／追加ツール。demo ディレクトリで実行する。
//   会計プロトタイプの _memo-tool.mjs をもとにした。設計書 3-2 のとおり、栄養計算のメモ（type: 'nutrition-memo'）だけを扱う。
//   保存先のコレクションは会計と同じなので、すべての処理を type で絞った問い合わせから始め、画面キーも 'nut:' で始まるものだけを触る。
//   追加（add）は鈴木さんの許可があってから行う。
import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs, doc, setDoc, query, where } from 'firebase/firestore';
import { readFileSync } from 'node:fs';
const app = initializeApp({ apiKey: 'AIzaSyDyRUn0xQ7G-gEcD9V6sEn9DL5uAPnMxRk', authDomain: 'kosu-tracker.firebaseapp.com', projectId: 'kosu-tracker' });
const db = getFirestore(app);
const MEMO_TYPE = 'nutrition-memo';
const PREFIX = 'nut:';
const cmd = process.argv[2];
/** 栄養計算のメモだけを読む（会計のメモには触れない） */
const mine = async () => (await getDocs(query(collection(db, 'protoMemos'), where('type', '==', MEMO_TYPE)))).docs.filter((d) => String(d.data().screen ?? '').startsWith(PREFIX) || d.data().screen === 'static:features');
const checkScreen = (s) => { if (!String(s).startsWith(PREFIX)) throw new Error(`画面キーは '${PREFIX}' で始めてください: ${s}`); };

if (cmd === 'list') {
  const rows = (await mine()).map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => a.createdAt - b.createdAt);
  for (const m of rows) console.log(`${m.id} [${m.status}] ${m.screen} (${m.x},${m.y}) ${m.author}: ${String(m.text).slice(0, 70).replace(/\n/g, ' ')}${m.reply ? ' / 返信あり' : ''}`);
  console.log('total', rows.length);
} else if (cmd === 'revise') {
  // システムからの確認メモを見直す：delete=画面キーで削除、update=画面キーごとに本文を差し替え
  const { updateDoc, deleteDoc } = await import('firebase/firestore');
  const spec = JSON.parse(readFileSync(process.argv[3], 'utf8'));
  let del = 0, upd = 0;
  for (const d of await mine()) {
    const m = d.data();
    if (m.author !== 'システムからの確認') continue;
    if (spec.delete.includes(m.screen)) { await deleteDoc(doc(db, 'protoMemos', d.id)); del++; continue; }
    if (spec.update[m.screen]) { await updateDoc(doc(db, 'protoMemos', d.id), { text: spec.update[m.screen] }); upd++; }
  }
  console.log('deleted', del, 'updated', upd);
} else if (cmd === 'ops') {
  // システムからの確認メモ：resolve=画面キーごとに回答を付けて解決済みに、delete=削除
  const { updateDoc, deleteDoc } = await import('firebase/firestore');
  const spec = JSON.parse(readFileSync(process.argv[3], 'utf8'));
  let del = 0, res = 0;
  for (const d of await mine()) {
    const m = d.data();
    if (m.author !== 'システムからの確認' || m.status === 'resolved') continue;
    if (spec.delete.includes(m.screen)) { await deleteDoc(doc(db, 'protoMemos', d.id)); del++; continue; }
    if (spec.resolve[m.screen]) { await updateDoc(doc(db, 'protoMemos', d.id), { reply: spec.resolve[m.screen], status: 'resolved', resolvedAt: Date.now() }); res++; }
  }
  console.log('deleted', del, 'resolved', res);
} else if (cmd === 'move') {
  // メモの位置（と画面）を更新：[{id, screen?, x, y}]。栄養計算のメモの id だけを受け付ける
  const { updateDoc } = await import('firebase/firestore');
  const items = JSON.parse(readFileSync(process.argv[3], 'utf8'));
  const ids = new Set((await mine()).map((d) => d.id));
  for (const m of items) {
    if (!ids.has(m.id)) { console.log('skip（栄養計算のメモではない）', m.id); continue; }
    const patch = { x: m.x, y: m.y };
    if (m.screen) { checkScreen(m.screen); patch.screen = m.screen; }
    await updateDoc(doc(db, 'protoMemos', m.id), patch);
    console.log('moved', m.id, m.screen ?? '', m.x, m.y);
  }
} else if (cmd === 'add') {
  const items = JSON.parse(readFileSync(process.argv[3], 'utf8'));
  for (const m of items) {
    checkScreen(m.screen);
    const id = 'm-' + Math.random().toString(36).slice(2) + Date.now().toString(36);
    await setDoc(doc(db, 'protoMemos', id), { type: MEMO_TYPE, screen: m.screen, x: m.x, y: m.y, text: m.text, author: m.author ?? 'システムからの確認', reply: '', status: 'open', createdAt: Date.now(), resolvedAt: null });
    console.log('added', m.screen, m.text.slice(0, 40));
  }
}
process.exit(0);
