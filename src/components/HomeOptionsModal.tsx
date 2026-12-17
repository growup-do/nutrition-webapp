// ホームの表示（各種設定）。ログインしたあとに最初に開く画面を選ぶ（現行の「起動画面」の設定）。
//   選んだ時点で保存する。閉じるのは「閉じる」か × だけ。

import { Modal } from './Modal';
import { START_SCREENS, setSession, useSession } from '../store/session';
import { btn } from './ui';
import { C } from '../tokens';

export function HomeOptionsModal({ open, onClose, accent }: { open: boolean; onClose: () => void; accent: string }) {
  const s = useSession();
  return (
    <Modal open={open} onClose={onClose} width={520} title="ホームの表示">
      <div data-home-options style={{ padding: '14px 22px 18px', display: 'grid', gap: 12 }}>
        <div style={{ fontSize: 14, fontWeight: 700 }}>ログインしたあとに開く画面</div>
        <div role="radiogroup" aria-label="ログインしたあとに開く画面" style={{ display: 'grid', gap: 6 }}>
          {START_SCREENS.map((k) => {
            const on = s.startScreen === k;
            return (
              <label key={k} role="radio" aria-checked={on} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 12px', border: '1px solid ' + (on ? accent : C.line), borderRadius: 8, background: on ? C.accentSoft : C.surface, cursor: 'pointer', fontSize: 14, color: on ? C.accentDark : C.text, fontWeight: on ? 700 : 500 }}>
                <input type="radio" name="start-screen" checked={on} onChange={() => setSession({ startScreen: k })} style={{ accentColor: accent }} />
                {k}
              </label>
            );
          })}
        </div>
        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button type="button" onClick={onClose} style={btn(accent, true)}>閉じる</button>
        </div>
      </div>
    </Modal>
  );
}
