// 機能から探す（ホームの下段）。会計プロトタイプの FunctionFinder.tsx の検索と星（お気に入り）の仕組みを使い、
//   一覧は分類ごとの列（画面仕様 1章）にした。検索欄に入れると、その場で一覧を絞る。
//   Enter で、最初に当たった画面を開く（変換確定の Enter は無視する）。

import { useMemo, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { MENU_GROUPS, SETTINGS_GROUPS, displayName } from '../menu';
import { setSession, useSession } from '../store/session';
import { canOpen } from '../store/access';
import { GroupIcon } from './Menu';
import { C, GROUP_COLORS } from '../tokens';
import { Icon } from './ui';

/** 別名でも探せるようにする（現行の名前、帳票の名前など） */
const ALIASES: Record<string, string[]> = {
  日報: ['予定日報', '実施日報', '献立', '分量', '食数', '栄養価'],
  カレンダー日報: ['月の献立', '献立表', '再配置'],
  カレンダー: ['コピー', '貼り付け', '入れ替え', 'サイクルコピー', '食数変更'],
  ダウンロード献立: ['配信', '取り込み'],
  集計一覧: ['集計', '平均', '月平均', '給与栄養量'],
  帳票の印刷: ['印刷', '帳票', '献立表', '様式'],
  発注: ['注文', '仕入先'],
  在庫: ['在庫管理', '払出', '繰越'],
  食品マスター: ['食品', '成分', '成分表', '単価', '廃棄率'],
  献立マスター: ['献立', 'レシピ', '作り方'],
  栄養価目標: ['目標', '給与目標', '栄養価目標設定'],
  食品群目標: ['食品群目標設定'],
  荷重平均成分値: ['荷重平均'],
  アレルギー: ['アレルゲン', '28品目', '代替'],
  目標量算定: ['食事摂取基準', 'エネルギー必要量'],
  測定値: ['身長', '体重', 'カウプ', '肥満度'],
  基本設定: ['基本マスター', '施設', '喫食者', '比率'],
  データの受け渡し: ['データポート', '書き出し', '読み込み'],
  バックアップ: ['ピックアップ', '復元'],
  計算方式: ['端数', '荷重平均', '四捨五入'],
  集計区分: ['除外日', '集計区分・除外日'],
};

const isImeEnter = (e: KeyboardEvent) => e.nativeEvent.isComposing || (e.nativeEvent as unknown as { keyCode: number }).keyCode === 229;

export function matchesFunction(key: string, q: string) {
  const s = q.trim();
  if (!s) return true;
  return key.includes(s) || displayName(key).includes(s) || (ALIASES[key] ?? []).some((a) => a.includes(s));
}

export function FunctionFinder({ accent, onNavigate }: { accent: string; onNavigate: (label: string) => void }) {
  const s = useSession();
  const [q, setQ] = useState('');
  const groups = useMemo(() => [
    ...MENU_GROUPS.map((g) => ({ key: g.key, label: g.label, group: g as (typeof MENU_GROUPS)[number] | null, items: g.items })),
    ...SETTINGS_GROUPS.map((g) => ({ key: 'settings', label: '各種設定 › ' + g.label, group: null, items: g.items })),
  ].map((g) => ({ ...g, items: g.items.filter((l) => canOpen(l, s.access) && matchesFunction(l, q)) })).filter((g) => g.items.length > 0), [q, s.access]);
  const first = q.trim() ? groups[0]?.items[0] : undefined;
  const toggleFav = (l: string) => setSession({ favorites: s.favorites.includes(l) ? s.favorites.filter((x) => x !== l) : [...s.favorites, l] });
  return (
    <section data-function-finder data-memo-anchor="機能から探す" style={{ background: C.surface, border: '1px solid ' + C.line, borderRadius: 12, overflow: 'hidden' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '10px 16px', borderBottom: '1px solid ' + C.lineSoft }}>
        <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>機能から探す</h2>
        <label style={{ display: 'flex', alignItems: 'center', gap: 6, width: 340, padding: '0 10px', height: 34, border: '1px solid ' + C.inputLine, borderRadius: 8, background: C.surface, color: C.textSub }}>
          <Icon name="search" size={16} />
          <input data-function-search value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !isImeEnter(e) && first) onNavigate(first); }}
            placeholder="画面の名前で探す（例：発注、食品）" aria-label="機能を探す" style={{ flex: 1, border: 'none', outline: 'none', fontSize: 14, fontFamily: 'inherit', background: 'transparent', color: C.text }} />
          {q && <button type="button" onClick={() => setQ('')} aria-label="検索語を消す" style={{ border: 'none', background: 'transparent', color: C.textMute, cursor: 'pointer', fontSize: 16 }}>×</button>}
        </label>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(176px, 1fr))', gap: 0 }}>
        {groups.length === 0 && <div style={{ gridColumn: '1 / -1', padding: 24, textAlign: 'center', color: C.textMute, fontSize: 14 }}>該当する機能がありません。</div>}
        {groups.map((g) => {
          const col = GROUP_COLORS[g.key];
          return (
            <div key={g.label} data-function-group={g.label} style={{ padding: '10px 12px 12px', borderRight: '1px solid ' + C.lineSoft, borderBottom: '1px solid ' + C.lineSoft }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                {g.group ? <GroupIcon g={g.group} on={false} size={16} /> : <span style={{ display: 'inline-flex', width: 26, height: 26, borderRadius: 8, background: col.bg, color: col.ink, alignItems: 'center', justifyContent: 'center' }}><Icon name="gear" size={16} /></span>}
                <span style={{ fontSize: 13, fontWeight: 800, color: col.ink }}>{g.label}</span>
              </div>
              {g.items.map((l) => {
                const on = s.favorites.includes(l);
                const hit = first === l;
                return (
                  <div key={l} data-fn-row style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                    <button type="button" data-menu={'機能:' + l} onClick={() => onNavigate(l)} title={hit ? 'Enter でこの画面を開きます' : undefined}
                      style={{ flex: 1, minWidth: 0, textAlign: 'left', padding: '5px 6px', border: 'none', borderRadius: 6, background: hit ? C.accentSoft : 'transparent', color: hit ? C.accentDark : C.text, fontSize: 14, fontWeight: hit ? 700 : 500, fontFamily: 'inherit', cursor: 'pointer', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}
                      className="fn-link">
                      {displayName(l)}
                    </button>
                    <button type="button" data-fav-star data-on={on || undefined} onClick={() => toggleFav(l)} aria-pressed={on} aria-label={(on ? 'お気に入りから外す：' : 'お気に入りに追加：') + displayName(l)} title={on ? 'お気に入りから外します' : 'お気に入りに追加します'}
                      style={{ flex: 'none', width: 24, height: 24, border: 'none', background: 'transparent', cursor: 'pointer', color: on ? accent : C.inputLine, fontSize: 15, lineHeight: 1 }}>
                      {on ? '★' : '☆'}
                    </button>
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
    </section>
  );
}
