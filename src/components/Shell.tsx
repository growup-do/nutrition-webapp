// 画面の枠：ヘッダー（50px）、左メニュー（60px）、本文、フッター（設計書 4-3）。
//   会計の FormScreen.tsx の枠の部分を手本にした。画面の中身は pages/ の各画面に分け、ここには混ぜない。
//   画面の中のリンクで移ったときの「← ○○へ戻る」（BackNav）の戻り先もここで持つ。

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { AppBrand, MenuDrawer, SideNav, useSideNav } from './SideNav';
import { SettingsMenu } from './SettingsMenu';
import { FaqButton } from './HeaderExtras';
import { NoticeBell } from './NoticeBell';
import { UserMenu } from './UserMenu';
import { Footer } from './Footer';
import { BackButton, BackNavContext } from './BackNav';
import { BRAND } from '../brand';
import { C, SIZE } from '../tokens';

interface Props {
  page: string;
  onNavigate: (label: string) => void;
  children: (pageNav: (label: string) => void) => ReactNode;
}

export function Shell({ page, onNavigate, children }: Props) {
  const nav = useSideNav();
  const [drawer, setDrawer] = useState(false);
  const headerRef = useRef<HTMLDivElement>(null);
  const [top, setTop] = useState<number>(SIZE.headerH);
  useLayoutEffect(() => {
    const measure = () => {
      const o = headerRef.current?.offsetHeight ?? 0;
      if (!o) return;
      setTop((p) => (p === o ? p : o));
      document.documentElement.style.setProperty('--app-top-h', o + 'px');
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);

  // 画面の中のボタン・リンクから別の画面へ移ったときの戻り先。メニューから開いたときは消す
  const [backStack, setBackStack] = useState<string[]>([]);
  const pendingFrom = useRef<string | null>(null);
  const backing = useRef(false);
  const prevPage = useRef(page);
  const [claimed, setClaimed] = useState(0);
  useEffect(() => {
    const h = () => { pendingFrom.current = page; backing.current = false; };
    window.addEventListener('proto-navigate', h);
    return () => window.removeEventListener('proto-navigate', h);
  });
  useEffect(() => {
    const old = prevPage.current;
    if (old === page) return;
    prevPage.current = page;
    const from = pendingFrom.current;
    pendingFrom.current = null;
    if (backing.current) { backing.current = false; setBackStack((st) => st.slice(0, -1)); return; }
    setBackStack((st) => (from === old ? (st[st.length - 1] === page ? st.slice(0, -1) : [...st, old]) : []));
  }, [page]);
  const pageNav = useCallback((label: string) => { pendingFrom.current = page; backing.current = false; onNavigate(label); }, [page, onNavigate]);
  const menuNav = (label: string) => { pendingFrom.current = null; backing.current = false; onNavigate(label); };
  const backFrom = backStack.length ? backStack[backStack.length - 1] : null;
  const goBack = useCallback(() => { if (!backFrom) return; pendingFrom.current = null; backing.current = true; onNavigate(backFrom); }, [backFrom, onNavigate]);
  const claim = useCallback((on: boolean) => setClaimed((n) => n + (on ? 1 : -1)), []);
  const backValue = useMemo(() => ({ from: backFrom, back: goBack, claim }), [backFrom, goBack, claim]);

  return (
    <BackNavContext.Provider value={backValue}>
      <div data-page-bg style={{ minHeight: 'calc(100vh / var(--app-zoom, 1))', display: 'flex', flexDirection: 'column', background: C.page }}>
        <div ref={headerRef} data-app-top style={{ position: 'sticky', top: 0, zIndex: 102 }}>
          <header style={{ background: C.surface, borderBottom: '1px solid ' + C.line, height: SIZE.headerH, boxSizing: 'border-box', display: 'flex', alignItems: 'center', gap: 12, padding: '0 16px' }}>
            <AppBrand accent={C.accent} onSelect={menuNav} onMenu={nav.hidden ? () => setDrawer((o) => !o) : undefined} menuOpen={drawer} />
            <span aria-hidden style={{ width: 1, height: 26, background: C.line, flex: 'none' }} />
            <span data-facility style={{ fontSize: 14, color: C.textSub, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', minWidth: 0 }}>{BRAND.facility}</span>
            {backFrom && claimed <= 0 && <BackButton from={backFrom} onBack={goBack} accent={C.accent} />}
            <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 12, flex: 'none' }}>
              <SettingsMenu accent={C.accent} active={page} onNavigate={pageNav} />
              <FaqButton accent={C.accent} />
              <NoticeBell accent={C.accent} />
              <UserMenu accent={C.accent} soft={C.accentSoft} onNavigate={pageNav} />
            </div>
          </header>
        </div>
        <div style={{ flex: 1, display: 'flex', alignItems: 'stretch' }}>
          {!nav.hidden && <SideNav accent={C.accent} active={page} onSelect={menuNav} top={top} />}
          <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
            {children(pageNav)}
            <Footer />
          </div>
        </div>
        {nav.hidden && <MenuDrawer open={drawer} onClose={() => setDrawer(false)} accent={C.accent} active={page} onSelect={menuNav} />}
      </div>
    </BackNavContext.Provider>
  );
}
