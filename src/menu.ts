// 左メニューの分類、画面キー、表示名、旧名の読み替え（設計書 4-1、4-2）。
//   画面キーは一度決めたら変えない。名前を変えるときは DISPLAY_NAME の表示名だけを変える。
//   確認メモの画面キーは 'nut:' ＋ 画面キー（設計書 3-2）。

export interface MenuGroup {
  key: string;
  label: string;
  /** アイコン種別（Menu.tsx で描く） */
  icon: 'menu' | 'sum' | 'print' | 'order' | 'master' | 'target' | 'baby' | 'suku';
  items: string[];
}

export const MENU_GROUPS: MenuGroup[] = [
  { key: 'menu', label: '献立', icon: 'menu', items: ['日報', 'カレンダー日報', 'カレンダー', 'ダウンロード献立'] },
  { key: 'sum', label: '集計', icon: 'sum', items: ['集計一覧'] },
  { key: 'print', label: '印刷', icon: 'print', items: ['帳票の印刷'] },
  { key: 'order', label: '発注・在庫', icon: 'order', items: ['発注', '在庫'] },
  { key: 'master', label: 'マスター', icon: 'master', items: ['献立マスター', '食品マスター', '献立セット', '各種マスター'] },
  { key: 'target', label: '目標・アレルギー', icon: 'target', items: ['栄養価目標', '食品群目標', '荷重平均成分値', 'アレルギー'] },
  { key: 'baby', label: '離乳食', icon: 'baby', items: ['離乳食日報', '離乳食カレンダー', '離乳食集計', '離乳食献立マスター'] },
  { key: 'suku', label: 'すくすく', icon: 'suku', items: ['目標量算定', '園児情報', '測定値', 'すくすく設定'] },
];

export const groupOf = (label: string) => MENU_GROUPS.find((g) => g.items.includes(label));

/** ヘッダーの歯車（各種設定）の項目 */
export interface SettingsGroup { key: string; label: string; items: string[] }
export const SETTINGS_GROUPS: SettingsGroup[] = [
  { key: 's-basic', label: '設定', items: ['基本設定', '計算方式', '集計区分'] },
  { key: 's-admin', label: '管理', items: ['ユーザー管理', 'データの受け渡し', 'バックアップ'] },
];
export const SETTINGS_MENU = SETTINGS_GROUPS.flatMap((g) => g.items);
/** 各種設定のメニューにだけある、画面ではない項目（モーダルで開く） */
export const SETTINGS_MODALS = ['ホームの表示', 'メニューの表示'];

/** 32画面のキー（確認用のページは別） */
export const SCREENS: string[] = ['ログイン', 'ホーム', ...MENU_GROUPS.flatMap((g) => g.items), ...SETTINGS_MENU];

export const DEFAULT_MENU = 'ホーム';

/** 画面キー → 表示名（キーと違う名前で出すものだけ） */
const DISPLAY_NAME: Record<string, string> = {
  集計区分: '集計区分・除外日',
  バックアップ: 'バックアップと復元',
};
export const displayName = (key: string) => DISPLAY_NAME[key] ?? key;
export const settingsMenuName = displayName;

/** 旧名で来たときの読み替え（?open=、保存済みの画面、お気に入り、確認メモ） */
export const RETIRED: Record<string, string> = {
  トップ: 'ホーム', 集計: '集計一覧', 印刷: '帳票の印刷', 基本マスター: '基本設定', データポート: 'データの受け渡し',
  ピックアップ: 'バックアップ', 栄養価目標設定: '栄養価目標', 食品群目標設定: '食品群目標', 在庫管理: '在庫',
  機能から探す: 'ホーム',
};
export const alive = (p: string) => RETIRED[p] ?? p;

/** 中身を作った画面（機能一覧の「作成済み」と、準備中の表示の切り替えに使う） */
export const IMPLEMENTED: string[] = ['ログイン', 'ホーム', '日報', 'カレンダー日報', 'カレンダー'];

/** 確認メモの画面キー */
export const MEMO_PREFIX = 'nut:';
export const memoKey = (page: string) => MEMO_PREFIX + page;
export const pageOfMemoKey = (key: string) => (key.startsWith(MEMO_PREFIX) ? key.slice(MEMO_PREFIX.length) : null);

/** ヘッダーのお知らせ */
export const HOME_NOTICES: { date: string; tag: 'システム' | '法改正' | '保守' | 'お知らせ'; title: string; body: string }[] = [
  { date: '2026-04-20', tag: 'お知らせ', title: '5月のダウンロード献立を公開しました', body: '［ダウンロード献立］から、5月分の献立を日報に取り込めます。' },
  { date: '2026-04-01', tag: '法改正', title: '日本食品標準成分表（八訂）増補2023年に対応しました', body: '食品マスターの成分値を、増補2023年の値に更新しました。' },
  { date: '2026-03-25', tag: '保守', title: '3月28日（土）22時から2時間、メンテナンスを行います', body: 'この間はログインできません。' },
];

/** よくある質問（ヘッダーの ? から開く） */
export const HOME_FAQ: { q: string; a: string }[] = [
  { q: '予定と実施の違いは？', a: '予定は前もって立てる献立です。実施は実際に出した内容です。実施を保存すると、その日の予定は直せなくなります。' },
  { q: 'ほかの喫食者の分量が自動で入るのはなぜ？', a: '基本設定の比率で、未満児の分量からほかの喫食者の分量を出しています。日報の［比率］を切ると止まります。' },
  { q: '献立マスターを直したのに日報が変わらない', a: '日報の献立はマスターの写しです。日報の献立名から［マスターを読み込む］を選ぶと、今のマスターの内容に入れ替わります。' },
  { q: '印刷の様式を探すには？', a: '［帳票の印刷］の検索欄に、帳票の名前や自治体名を入れて探せます。' },
];
