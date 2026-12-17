// 中身をまだ作っていない画面。見出しと「準備中です。」だけを出す（工程0）。

import { displayName } from '../menu';
import { TitleBack } from './BackNav';
import { C, FONT } from '../tokens';

export function Placeholder({ page }: { page: string }) {
  return (
    <main data-placeholder={page} style={{ flex: 1, minWidth: 0, padding: '16px 28px 20px', display: 'flex', justifyContent: 'center' }}>
      <div style={{ width: '100%', maxWidth: 1240, background: C.surface, border: '1px solid ' + C.line, borderRadius: 14, minHeight: 320 }}>
        <div style={{ padding: '14px 24px 12px', borderBottom: '1px solid ' + C.lineSoft }}>
          <h1 style={{ margin: 0, fontFamily: FONT.head, fontWeight: 700, fontSize: 21 }}>{displayName(page)}<TitleBack accent={C.accent} /></h1>
        </div>
        <div style={{ padding: '60px 24px', textAlign: 'center', color: C.textSub, fontSize: 15 }}>準備中です。</div>
      </div>
    </main>
  );
}
