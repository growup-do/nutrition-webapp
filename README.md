# 栄養計算システム　Web版プロトタイプ

社会福祉法人向け「栄養計算システム24」のWeb化プロトタイプ。設計書は `../設計/` の5本。

## 起動

```bash
npm install
npm run dev      # http://localhost:5182
npm test         # 計算の検算（Vitest）
npm run build    # 型チェックと本番用ビルド
```

ルートの `.claude/launch.json` に `nutrition (vite dev)`（ポート5182）がある。

## コピー元

- 会計基準システムのプロトタイプ（`会計基準システム/demo`）から共通機能をコピーした
- コピー日：2026-12-16
- コピー元のコミット：`2ab33e412cfb77f6dab4639a6edc595d9ded5da1`（src に未コミットの変更なし、型エラーなしを確認）
- 参照用に元のファイルの一部を `_orig/` に置いている（ビルドには入らない）

## 会計と混ざらないための分け方（設計書3-2）

| 種類 | 会計 | 栄養計算 |
|---|---|---|
| 保存キー | 接頭辞なし | `nut:` 接頭辞（`src/lib/storageKey.ts` 経由でだけ読み書き） |
| 確認メモ | 種別なし | `type: 'nutrition-memo'` |
| 確認事項 | 種別なし | `type: 'nutrition-issue'` |
| 画面キー | 画面名 | `nut:画面名` |

確認メモと確認事項は Firestore の `protoMemos` コレクションを共用し、`where('type', '==', …)` で絞って読む。

## 構成

- `src/tokens.ts` … 色・寸法・文字の大きさ（ここ1か所で決める）
- `src/menu.ts` … メニュー、画面一覧、画面キー
- `src/data/` … サンプルデータ（食品、献立、日報、目標）
- `src/lib/` … 計算、日付、保存キー
- `src/store/` … セッション、権限、日報などの保存
- `src/pages/` … 画面
- `src/components/` … 共通部品（確認用のバー、確認メモ、左メニュー など）
- `_memo-tool.mjs` … 確認メモの読み書き用スクリプト（栄養計算の種別だけを扱う）
