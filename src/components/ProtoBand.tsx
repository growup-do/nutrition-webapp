// 確認用のバー。会計の RoleSwitchBar（会計 App.tsx）と同じく、画面の右下に固定する。
//   出すもの：権限の表示確認（入力できる／見るだけ）、確認用のページ（機能一覧、画面遷移図、確認事項・やりとり）、
//   サンプルデータを最初の状態に戻す、隠す。確認メモのツールバー（MemoLayer）はこのバーのすぐ上に出る。
//   隠しているあいだは、右下にマウスを載せたときだけ［確認用の表示］を出す。製品のメニューやフッターには置かない仕掛け。

import { useLayoutEffect, useRef, type CSSProperties } from 'react';
import { setProtoDockHidden, useProtoDockHidden } from '../store/protoDock';
import { setSession, useSession } from '../store/session';
import { clearUnsaved } from '../store/unsaved';
import { askConfirm } from './ConfirmDialog';
import { resetSampleData } from '../store/reset';
import { IconButton } from './ui';
import { C } from '../tokens';

export function ProtoBand({ review, guard }: { review: boolean; guard: (go: () => void) => void }) {
  const s = useSession();
  const hidden = useProtoDockHidden();
  const barRef = useRef<HTMLDivElement>(null);
  // バーの高さから、確認メモのツールバーを置く高さ（--proto-bar-top）と、画面の下に固定する部品が避ける高さ（--proto-dock-space）を知らせる
  useLayoutEffect(() => {
    const r = document.documentElement.style;
    const el = barRef.current;
    if (hidden || !el) { r.setProperty('--proto-dock-space', '0px'); r.removeProperty('--proto-bar-top'); return () => { r.removeProperty('--proto-dock-space'); }; }
    const zoom = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--app-zoom')) || 1;
    const set = () => {
      const top = 18 + el.getBoundingClientRect().height / zoom + 8;
      r.setProperty('--proto-bar-top', `${Math.round(top)}px`);
      r.setProperty('--proto-dock-space', `${Math.round(top + (review ? 0 : 52))}px`);
    };
    set();
    const ro = new ResizeObserver(set);
    ro.observe(el);
    return () => { ro.disconnect(); r.removeProperty('--proto-dock-space'); r.removeProperty('--proto-bar-top'); };
  }, [hidden, review]);

  if (hidden) {
    return (
      <div className="proto-dock-zone" data-proto-dock-zone>
        <button type="button" className="proto-dock-reveal" data-proto-dock-show onClick={() => setProtoDockHidden(false)}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></svg>
          確認用の表示
        </button>
      </div>
    );
  }
  const ROLES = [
    { key: '入力できる', hint: '日報やマスターを入力・訂正・削除できる', accent: C.accent },
    { key: '見るだけ', hint: '閲覧だけ（入力・訂正・削除のボタンは使えない）', accent: C.warn },
  ] as const;
  const reset = async () => {
    const ok = await askConfirm({ title: 'サンプルデータを最初の状態に戻す', message: '日報、マスター、設定などの変更をすべて消して、最初のサンプルデータに戻します。確認メモと確認事項は消えません。', okLabel: '最初の状態に戻す', danger: true });
    if (!ok) return;
    clearUnsaved();
    resetSampleData();
    window.location.reload();
  };
  return (
    <div ref={barRef} data-proto-dock title="プロトタイプ用：利用者権限の表示確認" style={{ position: 'fixed', right: 18, bottom: 'calc(18px + var(--bottom-panel-space, 0px))', zIndex: 200, display: 'flex', alignItems: 'center', gap: 2, padding: 4, width: 'max-content', maxWidth: 'calc(100vw - 24px)', whiteSpace: 'nowrap', background: '#fff', border: '1px solid #dde4ea', borderRadius: 12, boxShadow: '0 6px 22px rgba(30,50,70,.16)' }}>
      <span style={caption}>権限の表示確認</span>
      {ROLES.map((r) => {
        const on = s.role === r.key;
        return (
          <button key={r.key} type="button" data-role={r.key} aria-pressed={on} onClick={() => setSession({ role: r.key })} title={r.hint} style={{ padding: '7px 12px', border: 'none', borderRadius: 9, cursor: 'pointer', fontFamily: 'inherit', fontSize: 14, fontWeight: 700, background: on ? r.accent : 'transparent', color: on ? '#fff' : '#5b6773', transition: 'background .12s, color .12s' }}>{r.key}</button>
        );
      })}
      <span style={divider} />
      <span style={caption}>プロトタイプ確認用</span>
      {([['features', '機能一覧'], ['flow', '画面遷移図'], ['issues', '確認事項・やりとり']] as const).filter(([key]) => !review || key !== 'issues').map(([key, label]) => (
        <button key={key} type="button" className="btn-outline" data-proto-link={key} onClick={() => guard(() => { clearUnsaved(); window.location.href = '?page=' + key; })} title="プロトタイプ確認用のページ（製品の機能ではありません）" style={linkBtn}>{label}</button>
      ))}
      <span style={{ ...divider, margin: '4px 2px 4px 6px' }} />
      <IconButton icon="undo" label="サンプルデータを最初の状態に戻す" above size={32} data-proto-reset onClick={reset} />
      <IconButton icon="eyeOff" label={review ? '確認用の表示を隠す' : '確認用の表示とメモを隠す'} above size={32} data-proto-dock-hide onClick={() => setProtoDockHidden(true)} />
    </div>
  );
}

const caption: CSSProperties = { fontSize: 12, fontWeight: 700, color: '#8290a0', letterSpacing: '.03em', padding: '0 4px 0 6px' };
const divider: CSSProperties = { width: 1, alignSelf: 'stretch', background: '#e2e8ee', margin: '4px 6px' };
const linkBtn: CSSProperties = { padding: '7px 8px', border: 'none', borderRadius: 7, cursor: 'pointer', fontFamily: 'inherit', background: 'transparent', color: '#3d4a56', fontSize: 14, fontWeight: 700, whiteSpace: 'nowrap' };
