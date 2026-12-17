// 機能一覧（このプロトタイプで作った画面と機能の洗い出し）。?page=features で開く。
//   画面や子画面を足す、消す、改名するときは、ここと FlowMapPage.tsx の NODES・EDGES を同じ作業で直す（設計書 3-3）。

import { MENU_GROUPS, SETTINGS_MENU, displayName } from './menu';

export type FeatureStatus = '作成済' | '叩き台' | '未作成';
/** 小画面：その画面から開くモーダル・ダイアログ・パネルなど（count＝枚数） */
export interface SubScreen { name: string; count: number }
/** 画面へのリンク：page＝画面キー（?open=）、url＝確認用のページ */
export interface ScreenLink { page?: string; url?: string }
export interface FeatureScreen { name: string; status: FeatureStatus; summary: string; features: string[]; subs?: SubScreen[]; link?: ScreenLink }
/** kind: 省略＝画面の分類（画面数に数える）／'feature'＝画面ではない共通機能／'todo'＝横断の未実装・確認事項 */
export interface FeatureGroup { key: string; title: string; note?: string; kind?: 'feature' | 'todo'; screens: FeatureScreen[] }

/** 中身を作った画面の説明 */
const DONE: Record<string, Omit<FeatureScreen, 'name' | 'status' | 'link'>> = {
  ホーム: {
    summary: 'ログインしたあとの画面。月のカレンダー、選んだ日の献立、充足率、機能から探す。',
    features: ['日のマスに状態の印（予定／実施／実施のみ）、写真の印、主菜の名前', '日付を押すと右の献立と充足率が切り替わる。［日報を開く］、日報のない平日は［日報を作る］', '年月の見出しから月の一覧。日報のある月を塗りで示す', '充足率は月と日を切り替え、足りない栄養素を3つまで文字で出す', '機能から探す：画面の名前と別名で検索、星でお気に入り'],
  },
  日報: {
    summary: '1日の献立、食数、分量、栄養価、過不足、グラフ。予定と実施を切り替えて保存する。',
    features: ['予定と実施の8通りの動き（画面仕様 2-1）。実施で保存すると予定が確定する', '献立と食数：集計のチェック、時間区分、料理分類、食数4区分、全行へ入れる欄', '食品と分量：可食量と使用量の切替、比率での自動入力（自動で入った値を1.5秒示す）', '栄養価：献立計、区分計、1日計、目標、過不足（文字、記号、色）', 'PFCと充足率のグラフ、コメントと写真', '下段を閉じて表を広げる', '未保存の印、［保存］［編集を取り消す］、ほかの画面へ移るときの確認', '献立と食品の行の削除は、トーストの［元に戻す］で戻せる', '献立名のメニュー：入れ替える、名前を変える・マスターに保存、調理指示、マスターを読み込む、削除'],
    subs: [{ name: '天気と気温', count: 1 }, { name: '献立の検索', count: 1 }, { name: '食品の検索', count: 1 }, { name: '食数をまとめて変更', count: 1 }, { name: '分量をまとめて変換', count: 1 }, { name: '献立セットから追加', count: 1 }, { name: '献立を保存（3択）', count: 1 }, { name: '調理指示', count: 1 }, { name: '献立検討表', count: 1 }, { name: '献立の金額', count: 1 }, { name: '比率', count: 1 }, { name: '目標を直す・計算方式・集計区分', count: 3 }, { name: '実施の保存・破棄、日報の削除の確認', count: 3 }],
  },
  カレンダー日報: {
    summary: '月の予定を、日×料理分類の表で作る。',
    features: ['31日の月がページを動かさずに見える', 'セルを選ぶと操作行の右側が選択中の操作に替わる', '空のセルの＋で、料理分類で絞った献立の検索', '矢印キーで移動、Enterで検索、Deleteで削除。登録したら次へ進む向き（下／右）', '右に選んだ喫食者の1日計（初期はエネルギー、たんぱく質、脂質、食塩相当量）と月平均', '実施で確定した日は鍵と灰色。押すと日報へのリンク', '注意の列：代替献立のある日に印。押すと対象の献立', '除外のチェックで月平均から外す', '［保存］でまとめて書き込む'],
    subs: [{ name: '献立の検索', count: 1 }, { name: '表示する栄養素', count: 1 }, { name: '集計区分', count: 1 }, { name: '料理分類を振り直す', count: 1 }, { name: '代替献立・確定した日の小窓', count: 2 }],
  },
  カレンダー: {
    summary: '月〜日の7列で月の献立を見て、日ごとにコピー、貼り付け、入れ替え、削除する。',
    features: ['日のマスに状態の印と献立名。入りきらない分は「ほか○件」', '献立と栄養価の表示の切替、時間区分の絞り込み', '日の選択：クリック、Ctrl（⌘）、Shift。右クリックでも同じ操作', 'コピーと貼り付け（上書きする日の確認）、ちょうど2日の入れ替え、削除', '貼り付け、入れ替え、削除のあとに［元に戻す］', '献立を探す・絞り込み（選別、2回以上使った献立）で当たった献立を強調', '食数の変更（日×予定・実施の4区分）、サイクルコピー（日ごとの対応表を見てから）、食品を探す・置き換える、月と年度の一括削除'],
    subs: [{ name: '貼り付けの確認', count: 1 }, { name: 'その日の献立', count: 1 }, { name: '右クリックのメニュー', count: 1 }, { name: '絞り込み', count: 1 }, { name: '食数の変更', count: 1 }, { name: 'サイクルコピー', count: 1 }, { name: '食品を探す・置き換える', count: 1 }, { name: '日報の一括削除', count: 1 }],
  },
};

const screen = (page: string): FeatureScreen => {
  const d = DONE[page];
  return d ? { name: displayName(page), status: '作成済', link: { page }, ...d } : { name: displayName(page), status: '未作成', summary: '', features: [], link: { page } };
};

export const FEATURE_GROUPS: FeatureGroup[] = [
  {
    key: 'common', title: '共通の機能（画面ではなく全画面共通）', kind: 'feature',
    screens: [
      { name: '画面の枠', status: '作成済', summary: '1600×768 に合わせた枠：ヘッダー50px、左メニュー60px、本文。', features: ['型A（一画面に収める）と型B（縦に流す）', '高さ700px未満か幅1280px未満では、型Aも縦に流す'] },
      { name: '左メニュー', status: '作成済', summary: 'アイコンだけの列か、≡から開く形の2種類。分類にマウスを載せると項目が出る。', features: ['ホーム、お気に入り、8分類'], subs: [{ name: 'お気に入りメニューの設定', count: 1 }, { name: 'メニューの表示', count: 1 }] },
      { name: 'ヘッダー', status: '作成済', summary: 'ロゴとシステム名、施設名、各種設定、よくある質問、お知らせ、ユーザーメニュー。', features: [], subs: [{ name: '各種設定メニュー', count: 1 }, { name: 'ホームの表示', count: 1 }] },
      { name: 'ログイン', status: '作成済', summary: 'メールアドレスとパスワード。パスワード再設定の流れ。', features: ['アカウントごとに使える機能を分ける（main／order／suku／admin）'], link: { page: 'ログイン' }, subs: [{ name: 'パスワード再設定', count: 1 }] },
      { name: '共通の振る舞い', status: '作成済', summary: '全画面に共通する入力と表示の決まり。', features: ['モーダルと入力画面は Esc と背景のクリックで閉じない', '変換確定の Enter で送信や検索をしない', '画面の中のリンクで移ったら「← ○○へ戻る」', '保存されていない変更があるまま移るときの確認'], subs: [{ name: '保存されていない変更の確認', count: 1 }, { name: '利用できない機能の案内', count: 1 }] },
      { name: 'フッター', status: '作成済', summary: 'コピーライト、利用規約、個人情報保護方針。', features: [], link: { url: '?page=terms' } },
    ],
  },
  { key: 'home', title: 'ホーム', screens: [screen('ホーム')] },
  ...MENU_GROUPS.map((g) => ({ key: g.key, title: g.label, screens: g.items.map(screen) })),
  { key: 'settings', title: '各種設定', screens: SETTINGS_MENU.map(screen) },
  {
    key: 'todo', title: '未実装・要確認（横断）', kind: 'todo',
    screens: [
      { name: '作らないもの', status: '未作成', summary: 'プロトタイプでは作らない機能。', features: ['サーバー、本物のログイン、複数人での同時編集', '本物のファイル出力と読込（操作の流れと完了表示まで作る）', 'パピーナ連携', 'スマホ表示'] },
    ],
  },
];
