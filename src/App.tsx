// 栄養計算システム Web版プロトタイプ
//   会計プロトタイプの App.tsx を手本にした。BOOT（?open=）、RETIRED（旧名の読み替え）、navigateTo（確認メモから画面へ）、
//   BackNavContext（戻るボタン）の仕組みは同じ。確認メモの画面キーは 'nut:' ＋ 画面キー（設計書 3-2）。

import { useEffect, useLayoutEffect, useState } from 'react';
import { MemoLayer } from './memo/MemoLayer';
import { getSession, setSession, useSession } from './store/session';
import { DEFAULT_MENU, SCREENS, alive, displayName, memoKey, pageOfMemoKey } from './menu';
import { LoginPage } from './components/LoginPage';
import { isReviewMode, setReviewMode, REVIEW_ACCOUNT_DISABLED } from './store/review';
import { FeatureListPage } from './components/FeatureListPage';
import { LegalPage } from './components/LegalPage';
import { FlowMapPage } from './components/FlowMapPage';
import { IssueBoardPage } from './components/IssueBoardPage';
import { clearUnsaved, unsavedLabel } from './store/unsaved';
import { ConfirmHost } from './components/ConfirmDialog';
import { ACCESS_DENIED, FULL_ACCESS, canOpen, firstAllowed } from './store/access';
import { Modal } from './components/Modal';
import { btn } from './components/ui';
import { Shell } from './components/Shell';
import { ProtoBand } from './components/ProtoBand';
import { renderPage } from './pages';
import { ssGet, ssRemove, ssSet } from './lib/storageKey';
import { BRAND } from './brand';
import { C } from './tokens';

/** ?open=画面キー：読み込み時に1回だけ解釈し、URLは元に戻す */
const BOOT = (() => {
  const p = new URLSearchParams(window.location.search);
  const open = p.get('open');
  if (!open) return null;
  try { window.history.replaceState(null, '', window.location.pathname); } catch { /* ignore */ }
  return { open };
})();

const FEATURES_KEY = 'static:features';
const labelOf = (key: string) => {
  if (key === 'login' || key === memoKey('ログイン')) return 'ログイン';
  if (key === FEATURES_KEY) return '機能一覧';
  const p = pageOfMemoKey(key);
  return p ? displayName(p) : key;
};

export default function App() {
  const params = new URLSearchParams(window.location.search);
  const staticPage = params.get('page');
  const review = isReviewMode();
  const boot = BOOT;
  const bootPage = boot && boot.open !== 'ログイン' ? alive(boot.open) : null;
  const [loggedIn, setLoggedIn] = useState<boolean>(() => {
    if (boot?.open === 'ログイン') { ssRemove('logged-in'); return false; }
    if (REVIEW_ACCOUNT_DISABLED && review) { ssRemove('logged-in'); return false; }
    return ssGet('logged-in') === '1';
  });
  const access = useSession().access;
  useEffect(() => { document.title = BRAND.name + '｜Web版'; }, []);

  const [page, setPageRaw] = useState<string>(() => alive(bootPage ?? ssGet('page') ?? DEFAULT_MENU));
  const setPage = (raw: string) => { const p = alive(raw); setPageRaw(p); ssSet('page', p); };

  const login = (kind: 'standard' | 'review' = 'standard', id = 'me') => {
    setReviewMode(kind === 'review');
    setSession((cur) => ({ accountId: id, access: cur.memberAccess[id] ?? FULL_ACCESS }));
    ssSet('logged-in', '1');
    setLoggedIn(true);
    if (bootPage || staticPage) return;
    setPage(getSession().startScreen ?? DEFAULT_MENU);
  };
  const logout = () => { ssRemove('logged-in'); setLoggedIn(false); };

  // 保存されていない変更があるまま、ほかの画面へ移ろうとしたときの確認
  const [leave, setLeave] = useState<null | { label: string; go: () => void }>(null);
  const guard = (go: () => void) => { const label = unsavedLabel(); if (label) setLeave({ label, go }); else go(); };
  const [denied, setDenied] = useState<string | null>(null);

  const known = SCREENS.includes(page) ? page : DEFAULT_MENU;
  const shown = canOpen(known, access) ? known : firstAllowed();
  useLayoutEffect(() => { window.scrollTo(0, 0); }, [shown]);
  const screenKey = memoKey(shown);

  const selectMenu = (label: string) => {
    if (label === 'ログアウト') { guard(logout); return; }
    const p = alive(label);
    if (!canOpen(p, access)) { setDenied(p); return; }
    if (p !== shown) guard(() => setPage(p));
  };
  // 画面の中の部品からの移動（goScreen）
  useEffect(() => {
    const h = (e: Event) => { const key = (e as CustomEvent<string>).detail; if (key) selectMenu(key); };
    window.addEventListener('proto-navigate', h);
    return () => window.removeEventListener('proto-navigate', h);
  });

  /** 確認メモの一覧から、その画面へ移る */
  const navigateTo = (key: string) => {
    if (key === FEATURES_KEY) { window.location.href = '?page=features'; return; }
    const p = pageOfMemoKey(key);
    if (!p) return;
    if (p === 'ログイン') { guard(() => { clearUnsaved(); window.location.href = '?open=ログイン'; }); return; }
    if (!canOpen(alive(p), access)) { setDenied(alive(p)); return; }
    if (alive(p) === shown) return;
    guard(() => setPage(p));
  };

  if (!loggedIn) {
    // ログイン画面には確認メモを置かない（確認用アカウントの人がログイン前に見てしまうため）
    return <LoginPage onLogin={login} />;
  }
  if (staticPage === 'features') {
    return (
      <>
        <FeatureListPage />
        <ConfirmHost />
        {!review && <MemoLayer screenKey={FEATURES_KEY} screenLabel={labelOf} onNavigate={(key) => { if (key === FEATURES_KEY) return; const pg = pageOfMemoKey(key); window.location.href = `?open=${encodeURIComponent(pg ?? '')}`; }} />}
      </>
    );
  }
  if (staticPage === 'terms') return <LegalPage />;
  if (staticPage === 'flow') return <FlowMapPage />;
  if (staticPage === 'issues' && !review) return <IssueBoardPage />;

  return (
    <>
      <Shell page={shown} onNavigate={selectMenu}>{(nav) => renderPage(shown, nav)}</Shell>
      <ProtoBand review={review} guard={guard} />
      <ConfirmHost />
      {!review && <MemoLayer screenKey={screenKey} screenLabel={labelOf} onNavigate={navigateTo} docked />}

      <Modal open={!!leave} onClose={() => setLeave(null)} title="保存されていない変更があります" width={520}>
        <div data-unsaved-confirm style={{ padding: '18px 22px 20px' }}>
          <div style={{ fontSize: 15, lineHeight: 1.9, color: C.text }}>
            <b>{leave?.label}</b> の変更が保存されていません。<br />
            このまま移動すると、変更した内容は失われます。
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 18 }}>
            <button type="button" style={btn(C.accent, true)} onClick={() => setLeave(null)}>この画面に戻る</button>
            <button type="button" style={btn(C.danger)} onClick={() => { const go = leave?.go; setLeave(null); clearUnsaved(); go?.(); }}>保存せずに移動する</button>
          </div>
        </div>
      </Modal>

      <Modal open={!!denied} onClose={() => setDenied(null)} title="この機能は利用できません" width={480}>
        <div data-access-denied style={{ padding: '18px 22px 20px' }}>
          <div style={{ fontSize: 15, lineHeight: 1.9, color: C.text }}>「{denied ? displayName(denied) : ''}」は、{ACCESS_DENIED}。</div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 18 }}>
            <button type="button" style={btn(C.textSub, true)} onClick={() => setDenied(null)}>閉じる</button>
          </div>
        </div>
      </Modal>
    </>
  );
}
