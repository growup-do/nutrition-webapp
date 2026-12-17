// 画面遷移図（?page=flow）：Figma のアートボードのようなキャンバスで、プロトタイプの全画面と遷移を俯瞰する。
//   ・ドラッグで移動、ホイール（またはボタン）で拡大縮小、「全体」で収める
//   ・画面は分類ごとのフレームにまとめ、ページ／モーダル／ダイアログ／外部サイトを見た目で区別
//   ・矢印は主な遷移（操作名つき）。アートボードにマウスを乗せると関係する矢印だけ強調
//   ・アートボードをクリックすると、その画面をプロトタイプで開く（ダイアログは親画面を開く）
//   会計プロトタイプの FlowMapPage.tsx の描画をそのまま使い、NODES と EDGES を栄養計算の画面で書き直した。
//   【運用ルール】画面・モーダル・ダイアログを追加／削除／改名したら、必ず下の NODES（id・label・kind・group・open）と EDGES を同じコミットで更新する。

import { useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { COPYRIGHT, backToApp, goStatic } from './Footer';
import { displayName } from '../menu';
import { HelpTip } from './ui';

import { C, GROUP_COLORS } from '../tokens';
type Kind = 'page' | 'modal' | 'dialog' | 'panel' | 'external';
interface Node { id: string; label: string; kind: Kind; group: string; /** クリックで開く画面キー（?open=） */ open?: string; url?: string; note?: string }
interface Edge { from: string; to: string; label?: string; weak?: boolean }
interface Group { key: string; title: string; note?: string; color: string }

const GROUPS: Group[] = [
  { key: 'start', title: '起動・終了', note: 'ログイン → 設定した初期画面', color: C.textSub },
  { key: 'home', title: 'ホーム', note: '月のカレンダー、選んだ日の献立、充足率、機能から探す', color: C.accent },
  { key: 'menu', title: '献立', note: '日報、カレンダー日報、カレンダー、ダウンロード献立', color: GROUP_COLORS.menu.ink },
  { key: 'common', title: '共通の子画面', note: '献立と食品の検索は全画面で同じ部品', color: GROUP_COLORS.menu.ink },
  { key: 'sum', title: '集計', color: GROUP_COLORS.sum.ink },
  { key: 'print', title: '印刷', note: '代表15種の設定とプレビュー。残りは名前で検索', color: GROUP_COLORS.print.ink },
  { key: 'order', title: '発注・在庫', color: GROUP_COLORS.order.ink },
  { key: 'master', title: 'マスター', color: GROUP_COLORS.master.ink },
  { key: 'target', title: '目標・アレルギー', color: GROUP_COLORS.target.ink },
  { key: 'baby', title: '離乳食', note: '本体のカレンダー・集計・献立マスターの部品を使う', color: GROUP_COLORS.baby.ink },
  { key: 'suku', title: 'すくすく', note: '園児の生年月日と測定値を扱うため、使える機能を分ける', color: GROUP_COLORS.suku.ink },
  { key: 'settings', title: '各種設定', note: 'ヘッダーの歯車から開く', color: GROUP_COLORS.settings.ink },
  { key: 'user', title: 'ユーザー・共通', color: GROUP_COLORS.settings.ink },
];

const N = (id: string, label: string, kind: Kind, group: string, extra: Partial<Node> = {}): Node => ({ id, label, kind, group, ...extra });
const NODES: Node[] = [
  // 起動・終了
  N('login', 'ログイン', 'page', 'start', { open: 'ログイン', note: '栄養士／調理 担当者／園長。使える機能はアカウントごと' }),
  N('pwreset', 'パスワード再設定', 'dialog', 'start', { open: 'ログイン', note: 'メール → コード → 新パスワード' }),
  // ホーム
  N('home', 'ホーム', 'page', 'home', { open: 'ホーム', note: '月のカレンダー、選んだ日の献立、充足率、機能から探す' }),
  N('favmenu', 'お気に入りメニュー', 'panel', 'home', { open: 'ホーム', note: '左メニューのホームのすぐ下' }),
  N('favedit', 'お気に入りメニューの設定', 'modal', 'home', { open: 'ホーム' }),
  // 献立
  N('daily', '日報', 'page', 'menu', { open: '日報', note: '予定と実施、献立と食数、食品と分量、栄養価、グラフ' }),
  N('cal-daily', 'カレンダー日報', 'page', 'menu', { open: 'カレンダー日報', note: '月の予定を表で作る' }),
  N('calendar', 'カレンダー', 'page', 'menu', { open: 'カレンダー', note: '月〜日の7列。コピー、貼り付け、入れ替え、削除' }),
  N('download', 'ダウンロード献立', 'page', 'menu', { open: 'ダウンロード献立' }),
  N('d-weather', '天気と気温', 'dialog', 'menu', { open: '日報' }),
  N('d-review', '献立検討表', 'modal', 'menu', { open: '日報' }),
  N('d-price', '献立の金額', 'modal', 'menu', { open: '日報' }),
  N('d-count', '食数をまとめて変更', 'modal', 'menu', { open: '日報' }),
  N('d-save', '献立を保存', 'modal', 'menu', { open: '日報', note: 'この日だけ名前を変える／マスターを上書き／新しい献立' }),
  N('d-steps', '調理指示', 'modal', 'menu', { open: '日報' }),
  N('d-set', '献立セットから追加', 'modal', 'menu', { open: '日報' }),
  N('d-convert', '分量をまとめて変換', 'modal', 'menu', { open: '日報', note: '比率か倍率。前後の値を並べて見せる' }),
  N('d-confirm', '実施を保存する確認', 'dialog', 'menu', { open: '日報', note: '初めて実施を保存するときだけ' }),
  N('d-discard', '実施を破棄する確認', 'dialog', 'menu', { open: '日報' }),
  N('d-ratio', '比率', 'modal', 'menu', { open: '日報', note: '食品の表の見出しの比率から' }),
  N('cd-cell', '選択中のセルの操作', 'panel', 'menu', { open: 'カレンダー日報', note: '入れ替える、食数・分量を直す、削除、マスターを読み込む' }),
  N('cd-relayout', '料理分類を振り直す', 'modal', 'menu', { open: 'カレンダー日報' }),
  N('cd-settings', 'カレンダー日報の設定', 'panel', 'menu', { open: 'カレンダー日報', note: '料理分類、選別、表示する栄養素' }),
  N('cd-alert', '代替献立の小窓', 'dialog', 'menu', { open: 'カレンダー日報', note: '注意の列の印から' }),
  N('c-paste', '貼り付けの確認', 'dialog', 'menu', { open: 'カレンダー', note: '上書きする日の一覧' }),
  N('c-more', 'その日の献立（ほか○件）', 'dialog', 'menu', { open: 'カレンダー' }),
  N('c-filter', '絞り込み', 'panel', 'menu', { open: 'カレンダー' }),
  N('c-replace', '食品を探す・置き換える', 'modal', 'menu', { open: 'カレンダー' }),
  N('c-count', '食数の変更', 'modal', 'menu', { open: 'カレンダー' }),
  N('c-cycle', 'サイクルコピー', 'modal', 'menu', { open: 'カレンダー' }),
  N('c-delete', '日報の一括削除', 'dialog', 'menu', { open: 'カレンダー', note: '月・年度。年月を入れてから' }),
  N('c-ctx', '右クリックのメニュー', 'panel', 'menu', { open: 'カレンダー', note: '選択中の操作と同じ項目' }),
  // 共通の子画面
  N('dish-search', '献立の検索', 'modal', 'common', { open: '日報', note: '1080×660。複数選んで足せる' }),
  N('food-search', '食品の検索', 'modal', 'common', { open: '日報' }),
  N('food-replace', '食品の置き換え', 'modal', 'common', { open: 'カレンダー' }),
  N('date-pick', '日付と期間', 'dialog', 'common', { open: '日報', note: '状態の印と祝日を出す' }),
  // 集計・印刷
  N('sum-list', '集計一覧', 'page', 'sum', { open: '集計一覧' }),
  N('print-center', '帳票の印刷', 'page', 'print', { open: '帳票の印刷', note: '代表15種＋名前で検索できる一覧' }),
  // 発注・在庫
  N('order', '発注', 'page', 'order', { open: '発注' }),
  N('stock', '在庫', 'page', 'order', { open: '在庫' }),
  // マスター
  N('m-dish', '献立マスター', 'page', 'master', { open: '献立マスター' }),
  N('m-food', '食品マスター', 'page', 'master', { open: '食品マスター' }),
  N('m-set', '献立セット', 'page', 'master', { open: '献立セット' }),
  N('m-misc', '各種マスター', 'page', 'master', { open: '各種マスター' }),
  // 目標・アレルギー
  N('t-nutri', '栄養価目標', 'page', 'target', { open: '栄養価目標' }),
  N('t-group', '食品群目標', 'page', 'target', { open: '食品群目標' }),
  N('t-weight', '荷重平均成分値', 'page', 'target', { open: '荷重平均成分値' }),
  N('t-allergy', 'アレルギー', 'page', 'target', { open: 'アレルギー' }),
  // 離乳食
  N('b-daily', '離乳食日報', 'page', 'baby', { open: '離乳食日報' }),
  N('b-cal', '離乳食カレンダー', 'page', 'baby', { open: '離乳食カレンダー' }),
  N('b-sum', '離乳食集計', 'page', 'baby', { open: '離乳食集計' }),
  N('b-dish', '離乳食献立マスター', 'page', 'baby', { open: '離乳食献立マスター' }),
  // すくすく
  N('s-target', '目標量算定', 'page', 'suku', { open: '目標量算定' }),
  N('s-child', '園児情報', 'page', 'suku', { open: '園児情報' }),
  N('s-measure', '測定値', 'page', 'suku', { open: '測定値' }),
  N('s-setting', 'すくすく設定', 'page', 'suku', { open: 'すくすく設定' }),
  // 各種設定
  N('settings-menu', '各種設定メニュー', 'panel', 'settings', { open: 'ホーム', note: 'ヘッダーの歯車' }),
  N('g-basic', '基本設定', 'page', 'settings', { open: '基本設定' }),
  N('g-calc', '計算方式', 'page', 'settings', { open: '計算方式', note: '日報と集計一覧からはモーダルで開く' }),
  N('g-sumdiv', '集計区分・除外日', 'page', 'settings', { open: '集計区分' }),
  N('g-user', 'ユーザー管理', 'page', 'settings', { open: 'ユーザー管理' }),
  N('g-port', 'データの受け渡し', 'page', 'settings', { open: 'データの受け渡し' }),
  N('g-backup', 'バックアップと復元', 'page', 'settings', { open: 'バックアップ' }),
  N('g-home', 'ホームの表示', 'modal', 'settings', { open: 'ホーム', note: 'ログインしたあとに開く画面' }),
  N('g-menu', 'メニューの表示', 'modal', 'settings', { open: 'ホーム', note: 'アイコンだけ／表示しない' }),
  // ユーザー・共通
  N('faq', 'よくある質問', 'panel', 'user', { open: 'ホーム' }),
  N('notice', 'お知らせ', 'panel', 'user', { open: 'ホーム' }),
  N('usermenu', 'ユーザーメニュー', 'panel', 'user', { open: 'ホーム' }),
  N('unsaved', '保存されていない変更の確認', 'dialog', 'user', { open: '日報' }),
  N('features', '機能一覧', 'page', 'user', { url: '?page=features' }),
  N('flow', '画面遷移図', 'page', 'user', { url: '?page=flow' }),
  N('issues', '確認事項・やりとり', 'page', 'user', { url: '?page=issues', note: 'クライアントとのやりとりをスレッドで記録' }),
  N('terms', '利用規約', 'page', 'user', { url: '?page=terms' }),
  N('privacy', '個人情報保護方針（外部）', 'external', 'user', { url: 'https://www.child.co.jp/privacy.html' }),
];

const E = (from: string, to: string, label?: string, weak = false): Edge => ({ from, to, label, weak });
const EDGES: Edge[] = [
  // 起動
  E('login', 'pwreset', 'パスワードを忘れた'), E('login', 'home', 'ログイン（初期画面）'), E('login', 'daily', '初期画面が日報', true),
  E('usermenu', 'login', 'ログアウト'),
  // ホーム
  E('home', 'daily', '日報を開く／日報を作る'), E('home', 'favmenu', '星で登録', true), E('favmenu', 'favedit', 'お気に入りメニューを編集'),
  E('home', 'cal-daily', '機能から探す', true), E('home', 'calendar', '機能から探す', true),
  // 日報
  E('daily', 'd-weather', '天気と気温'), E('daily', 'date-pick', '📅'), E('daily', 'dish-search', '＋献立'), E('daily', 'food-search', '＋食品'),
  E('daily', 'd-count', '食数をまとめて変更'), E('daily', 'd-convert', '分量をまとめて変換'), E('daily', 'd-set', 'セットから'), E('daily', 'd-save', '名前を変える・マスターに保存'),
  E('daily', 'd-steps', '調理指示'), E('daily', 'd-review', '献立検討表'), E('daily', 'd-price', '献立の金額'), E('daily', 'd-confirm', '実施を保存'), E('daily', 'd-discard', '実施を破棄して予定を直す'), E('daily', 'd-ratio', '比率'),
  E('daily', 'g-calc', '計算方式', true), E('daily', 'g-sumdiv', '集計区分', true), E('daily', 't-nutri', '目標を直す', true), E('daily', 'print-center', '印刷▾', true),
  E('daily', 'unsaved', '未保存のまま移る', true),
  // カレンダー日報
  E('cal-daily', 'calendar', '表｜カレンダー'), E('calendar', 'cal-daily', '表｜カレンダー'), E('cal-daily', 'cd-cell', 'セルを選ぶ'), E('cd-cell', 'dish-search', '入れ替える'),
  E('cal-daily', 'dish-search', '空のセルの＋'), E('cal-daily', 'cd-settings', '設定▾'), E('cd-settings', 'cd-relayout', '料理分類を振り直す'), E('cal-daily', 'daily', '確定した日の日報へ／食数・分量を直す', true), E('cal-daily', 'cd-alert', '注意の印'),
  // カレンダー
  E('calendar', 'daily', '日報を開く'), E('calendar', 'c-paste', '貼り付け'), E('calendar', 'c-more', 'ほか○件'), E('calendar', 'c-filter', '絞り込み'),
  E('calendar', 'c-replace', '食品を探す・置き換える'), E('c-replace', 'food-replace', '置き換え'), E('calendar', 'c-count', '食数'), E('calendar', 'c-cycle', 'サイクルコピー'), E('calendar', 'c-delete', '日報の一括削除'), E('calendar', 'c-ctx', '右クリック'), E('c-replace', 'food-search', '置き換え先'),
  // マスター・目標
  E('m-dish', 'food-search', '＋食品', true), E('m-dish', 'food-replace', '食品の置き換え', true), E('download', 'daily', '取り込んだ日を開く', true),
  E('b-daily', 'daily', '本体の日報からコピー', true),
  // 各種設定
  E('settings-menu', 'g-basic', ''), E('settings-menu', 'g-calc', ''), E('settings-menu', 'g-sumdiv', ''), E('settings-menu', 'g-user', ''),
  E('settings-menu', 'g-port', ''), E('settings-menu', 'g-backup', ''), E('settings-menu', 'g-home', ''), E('settings-menu', 'g-menu', ''),
  E('usermenu', 'g-basic', '基本設定', true), E('usermenu', 'g-user', 'ユーザー管理', true),
  // 確認用
  E('features', 'flow', '画面遷移図', true), E('flow', 'features', '機能一覧', true), E('features', 'issues', '確認事項', true),
];

/* ---------------- レイアウト ---------------- */
const NW = 176, NH = 92;      // ページのアートボード
const DW = 176, DH = 60;      // ダイアログ・モーダル
const GAP_X = 18, GAP_Y = 30, PAD = 22, HEAD = 40;
const COLS = 4;               // フレーム内の列数
const FRAME_COLS: string[][] = [ // キャンバス上のフレーム配置（列ごと）
  ['start', 'home', 'user'],
  ['menu', 'common'],
  ['sum', 'print', 'order'],
  ['master', 'target'],
  ['baby', 'suku', 'settings'],
];
interface Placed { node: Node; x: number; y: number; w: number; h: number }
interface Frame { group: Group; x: number; y: number; w: number; h: number }
function layout(): { placed: Placed[]; frames: Frame[]; width: number; height: number } {
  const placed: Placed[] = []; const frames: Frame[] = [];
  const frameW = PAD * 2 + COLS * NW + (COLS - 1) * GAP_X;
  let colX = 40;
  let maxH = 0;
  FRAME_COLS.forEach((keys) => {
    let y = 40;
    keys.forEach((gk) => {
      const g = GROUPS.find((x) => x.key === gk)!;
      const nodes = NODES.filter((n) => n.group === gk);
      // ページを先に、ダイアログ類を後に並べる
      const ordered = [...nodes.filter((n) => n.kind === 'page' || n.kind === 'panel'), ...nodes.filter((n) => n.kind !== 'page' && n.kind !== 'panel')];
      let cx = 0, cy = HEAD + PAD, rowH = 0;
      ordered.forEach((n) => {
        const w = n.kind === 'page' ? NW : DW; const h = n.kind === 'page' ? NH : n.kind === 'panel' ? NH : DH;
        if (cx + w > COLS * NW + (COLS - 1) * GAP_X + 1) { cx = 0; cy += rowH + GAP_Y; rowH = 0; }
        placed.push({ node: n, x: colX + PAD + cx, y: y + cy, w, h });
        cx += w + GAP_X; rowH = Math.max(rowH, h);
      });
      const fh = cy + rowH + PAD;
      frames.push({ group: g, x: colX, y, w: frameW, h: fh });
      y += fh + 48;
    });
    maxH = Math.max(maxH, y);
    colX += frameW + 70;
  });
  return { placed, frames, width: colX + 40, height: maxH + 40 };
}

const KIND_LABEL: Record<Kind, string> = { page: 'ページ', modal: 'モーダル', dialog: 'ダイアログ', panel: 'パネル', external: '外部サイト' };
const KIND_STYLE: Record<Kind, CSSProperties> = {
  page: { background: '#fff', border: '1px solid #c9d3dc' },
  modal: { background: '#f3f6fa', border: '1px dashed #8fa3b8' },
  dialog: { background: '#fbfcfd', border: '1px dashed #b3bcc5' },
  panel: { background: C.accentSoft, border: '1px solid ' + C.accentLine },
  external: { background: '#fff7e6', border: '1px dashed #d8b36a' },
};

/* ---------------- 本体 ---------------- */
export function FlowMapPage() {
  const { placed, frames, width, height } = useMemo(layout, []);
  const byId = useMemo(() => Object.fromEntries(placed.map((p) => [p.node.id, p])), [placed]);
  const wrapRef = useRef<HTMLDivElement>(null);
  const [view, setView] = useState({ x: 0, y: 0, k: 0.6 });
  const [hover, setHover] = useState<string | null>(null);
  const [showWeak, setShowWeak] = useState(true);
  const [kinds, setKinds] = useState<Record<Kind, boolean>>({ page: true, modal: true, dialog: true, panel: true, external: true });
  const drag = useRef<{ x: number; y: number; vx: number; vy: number } | null>(null);

  const fit = () => {
    const el = wrapRef.current; if (!el) return;
    const k = Math.min(el.clientWidth / width, el.clientHeight / height, 1.2);
    setView({ k, x: (el.clientWidth - width * k) / 2, y: (el.clientHeight - height * k) / 2 });
  };
  useEffect(() => { fit(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const zoomAt = (factor: number, cx?: number, cy?: number) => {
    const el = wrapRef.current; if (!el) return;
    const px = cx ?? el.clientWidth / 2, py = cy ?? el.clientHeight / 2;
    setView((v) => { const k = Math.min(2.5, Math.max(0.2, v.k * factor)); return { k, x: px - (px - v.x) * (k / v.k), y: py - (py - v.y) * (k / v.k) }; });
  };
  useEffect(() => {
    const el = wrapRef.current; if (!el) return;
    const onWheel = (e: WheelEvent) => { e.preventDefault(); const r = el.getBoundingClientRect(); zoomAt(e.deltaY < 0 ? 1.1 : 0.9, e.clientX - r.left, e.clientY - r.top); };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === '+' || e.key === '=') zoomAt(1.2); else if (e.key === '-') zoomAt(0.8); else if (e.key === '0') fit(); };
    window.addEventListener('keydown', onKey); return () => window.removeEventListener('keydown', onKey);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const openNode = (n: Node) => {
    if (n.url) { window.open(n.url, n.kind === 'external' ? '_blank' : '_self', 'noopener'); return; }
    if (n.open) window.open(`${window.location.pathname}?open=${encodeURIComponent(n.open)}`, '_blank', 'noopener');
  };
  const edges = EDGES.filter((e) => (showWeak || !e.weak) && byId[e.from] && byId[e.to] && kinds[byId[e.from].node.kind] && kinds[byId[e.to].node.kind]);
  const related = (id: string) => edges.filter((e) => e.from === id || e.to === id);
  const hot = hover ? new Set(related(hover).flatMap((e) => [e.from, e.to])) : null;

  const path = (e: Edge) => {
    const a = byId[e.from], b = byId[e.to];
    const ax = a.x + a.w, ay = a.y + a.h / 2, bx = b.x, by = b.y + b.h / 2;
    const leftward = bx < ax - 10;
    const sx = leftward ? a.x : ax, tx = leftward ? b.x + b.w : bx;
    const dx = Math.max(40, Math.abs(tx - sx) / 2) * (leftward ? -1 : 1);
    return { d: `M${sx},${ay} C${sx + dx},${ay} ${tx - dx},${by} ${tx},${by}`, mx: (sx + tx) / 2, my: (ay + by) / 2 - 6 };
  };
  const btn: CSSProperties = { padding: '6px 10px', border: '1px solid #cfd8e0', borderRadius: 8, background: '#fff', fontSize: 14, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer', color: '#3d4a56' };
  const counts = { page: NODES.filter((n) => n.kind === 'page').length, other: NODES.filter((n) => n.kind !== 'page').length };

  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column', background: '#e9edf1', fontFamily: "'Noto Sans JP', sans-serif", color: '#22303c' }}>
      {/* ツールバー */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 14px', background: '#fff', borderBottom: '1px solid #dde4ea', flexWrap: 'wrap' }}>
        <div style={{ fontFamily: "'Zen Kaku Gothic New', sans-serif", fontWeight: 700, fontSize: 16 }}>画面遷移図</div>
        <span style={{ fontSize: 12, color: '#7a8794' }}>栄養計算システム　ページ {counts.page}／ダイアログ等 {counts.other}</span>
        <HelpTip text={['ドラッグで移動します', 'ホイールで拡大・縮小します', 'クリックで画面を開きます']} />
        <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          {(Object.keys(KIND_LABEL) as Kind[]).map((k) => (
            <label key={k} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 12, color: '#48565f', padding: '3px 8px', borderRadius: 8, ...KIND_STYLE[k], cursor: 'pointer' }}>
              <input type="checkbox" checked={kinds[k]} onChange={(e) => setKinds({ ...kinds, [k]: e.target.checked })} />{KIND_LABEL[k]}
            </label>
          ))}
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 12, color: '#48565f' }}><input type="checkbox" checked={showWeak} onChange={(e) => setShowWeak(e.target.checked)} />細い矢印（補助的な遷移）も表示</label>
          <span style={{ width: 1, height: 20, background: '#e2e8ee' }} />
          <button type="button" onClick={() => zoomAt(0.8)} style={btn}>－</button>
          <span style={{ fontSize: 14, width: 44, textAlign: 'center', fontVariantNumeric: 'tabular-nums' }}>{Math.round(view.k * 100)}%</span>
          <button type="button" onClick={() => zoomAt(1.25)} style={btn}>＋</button>
          <button type="button" onClick={fit} style={btn}>全体</button>
          <button type="button" onClick={() => setView({ x: 20, y: 20, k: 1 })} style={btn}>100%</button>
          <span style={{ width: 1, height: 20, background: '#e2e8ee' }} />
          <button type="button" onClick={() => goStatic('features')} style={btn}>機能一覧</button>
          <button type="button" onClick={backToApp} style={{ ...btn, background: C.accent, color: '#fff', border: 'none' }}>システムへ戻る</button>
        </div>
      </div>

      {/* キャンバス */}
      <div
        ref={wrapRef}
        onMouseDown={(e) => { if ((e.target as HTMLElement).closest('[data-node]')) return; drag.current = { x: e.clientX, y: e.clientY, vx: view.x, vy: view.y }; }}
        onMouseMove={(e) => { if (!drag.current) return; setView((v) => ({ ...v, x: drag.current!.vx + e.clientX - drag.current!.x, y: drag.current!.vy + e.clientY - drag.current!.y })); }}
        onMouseUp={() => { drag.current = null; }}
        onMouseLeave={() => { drag.current = null; }}
        style={{ flex: 1, position: 'relative', overflow: 'hidden', cursor: drag.current ? 'grabbing' : 'grab', backgroundImage: 'radial-gradient(#cfd6dd 1px, transparent 1px)', backgroundSize: `${24 * view.k}px ${24 * view.k}px`, backgroundPosition: `${view.x}px ${view.y}px` }}
      >
        <div style={{ position: 'absolute', left: 0, top: 0, width, height, transform: `translate(${view.x}px, ${view.y}px) scale(${view.k})`, transformOrigin: '0 0' }}>
          {/* フレーム（分類） */}
          {frames.map((f) => (
            <div key={f.group.key} style={{ position: 'absolute', left: f.x, top: f.y, width: f.w, height: f.h, border: `1.5px solid ${f.group.color}33`, background: '#f7f9fb', borderRadius: 14 }}>
              <div style={{ position: 'absolute', left: 14, top: -14, display: 'flex', alignItems: 'baseline', gap: 8, padding: '3px 10px', background: f.group.color, color: '#fff', borderRadius: 8, fontSize: 14, fontWeight: 800, whiteSpace: 'nowrap' }}>
                {f.group.title}{f.group.note && <span style={{ fontSize: 12, fontWeight: 500, opacity: 0.9 }}>{f.group.note}</span>}
              </div>
            </div>
          ))}
          {/* 矢印 */}
          <svg width={width} height={height} style={{ position: 'absolute', left: 0, top: 0, pointerEvents: 'none', overflow: 'visible' }}>
            <defs>
              <marker id="fm-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#5b6773" /></marker>
              <marker id="fm-arrow-hot" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill={C.accent} /></marker>
            </defs>
            {edges.map((e, i) => {
              const p = path(e);
              const isHot = !!hover && (e.from === hover || e.to === hover);
              const dim = !!hover && !isHot;
              return (
                <g key={i} opacity={dim ? 0.12 : 1}>
                  <path d={p.d} fill="none" stroke={isHot ? C.accent : e.weak ? '#9aa5b1' : '#5b6773'} strokeWidth={isHot ? 2.4 : e.weak ? 1.1 : 1.8} strokeDasharray={e.weak ? '5 4' : undefined} markerEnd={`url(#${isHot ? 'fm-arrow-hot' : 'fm-arrow'})`} />
                  {e.label && (isHot || !hover) && (!e.weak || isHot || view.k > 0.8) && (
                    <g>
                      <rect x={p.mx - e.label.length * 5.6 - 5} y={p.my - 9} width={e.label.length * 11.2 + 10} height={17} rx={4} fill="#fff" stroke={isHot ? C.accent : '#dde4ea'} />
                      <text x={p.mx} y={p.my + 3.5} textAnchor="middle" fontSize={12} fill={isHot ? C.accent : '#5b6773'} fontWeight={isHot ? 700 : 500}>{e.label}</text>
                    </g>
                  )}
                </g>
              );
            })}
          </svg>
          {/* アートボード */}
          {placed.filter((p) => kinds[p.node.kind]).map((p) => {
            const n = p.node;
            const dim = !!hot && !hot.has(n.id) && hover !== n.id;
            const isPage = n.kind === 'page' || n.kind === 'panel';
            return (
              <div key={n.id} data-node={n.id} onMouseEnter={() => setHover(n.id)} onMouseLeave={() => setHover(null)} onClick={() => openNode(n)} title={(n.note ? n.note + '　' : '') + (n.open ? `クリックで「${displayName(n.open)}」を開く` : n.url ? 'クリックで開く' : '')}
                style={{ position: 'absolute', left: p.x, top: p.y, width: p.w, height: p.h, cursor: n.open || n.url ? 'pointer' : 'default', opacity: dim ? 0.3 : 1, transition: 'opacity .12s' }}>
                {/* Figma のアートボード名のように枠の上に名前 */}
                <div style={{ position: 'absolute', left: 0, top: -17, fontSize: 12, fontWeight: 700, color: hover === n.id ? C.accent : '#5b6773', whiteSpace: 'nowrap', maxWidth: p.w + 60, overflow: 'hidden', textOverflow: 'ellipsis' }}>{n.label}</div>
                <div style={{ width: '100%', height: '100%', boxSizing: 'border-box', borderRadius: 6, boxShadow: hover === n.id ? ('0 0 0 2px ' + C.accent + ', 0 8px 20px rgba(30,50,70,.18)') : '0 2px 6px rgba(30,50,70,.08)', overflow: 'hidden', ...KIND_STYLE[n.kind] }}>
                  {isPage ? (
                    <>
                      <div style={{ height: 10, background: '#dfe6ec', borderBottom: '1px solid #cfd8e0' }} />
                      <div style={{ display: 'flex', gap: 3, padding: '4px 6px' }}>{[0, 1, 2, 3].map((i) => <span key={i} style={{ width: 22, height: 4, borderRadius: 2, background: i === 0 ? C.accent : '#cfd8e0' }} />)}</div>
                      <div style={{ margin: '2px 6px', height: 36, borderRadius: 3, background: '#f1f4f6', border: '1px solid #e2e8ee', padding: 4, display: 'grid', gap: 3 }}>{[0, 1, 2].map((i) => <span key={i} style={{ height: 4, borderRadius: 2, background: '#dfe6ec', width: `${90 - i * 20}%` }} />)}</div>
                      <div style={{ position: 'absolute', right: 6, bottom: 5, fontSize: 12, color: '#9aa5b1' }}>{KIND_LABEL[n.kind]}</div>
                    </>
                  ) : (
                    <>
                      <div style={{ padding: '6px 8px', fontSize: 12, fontWeight: 700, color: '#48565f', lineHeight: 1.3, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{n.note ?? n.label}</div>
                      <div style={{ position: 'absolute', right: 6, bottom: 4, fontSize: 12, color: '#9aa5b1' }}>{KIND_LABEL[n.kind]}</div>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
        {/* 凡例 */}
        <div style={{ position: 'absolute', left: 14, bottom: 14, background: '#fff', border: '1px solid #dde4ea', borderRadius: 10, padding: '8px 12px', fontSize: 12, color: '#5b6773', display: 'grid', gap: 4, boxShadow: '0 6px 18px rgba(30,50,70,.1)' }}>
          <div><span style={{ display: 'inline-block', width: 26, height: 0, borderTop: '2px solid #5b6773', verticalAlign: 'middle', marginRight: 6 }} />主な遷移（操作名つき）</div>
          <div><span style={{ display: 'inline-block', width: 26, height: 0, borderTop: '1.5px dashed #9aa5b1', verticalAlign: 'middle', marginRight: 6 }} />補助的な遷移（ダイアログを開くなど）</div>
          <div style={{ color: '#9aa5b1' }}>アートボードにマウスを乗せると関係する矢印だけ強調。キー：＋／－で拡大縮小、0 で全体</div>
        </div>
      </div>
      <div style={{ padding: '4px 14px', fontSize: 12, color: '#8290a0', background: '#fff', borderTop: '1px solid #eef2f5' }}>{COPYRIGHT}</div>
    </div>
  );
}
