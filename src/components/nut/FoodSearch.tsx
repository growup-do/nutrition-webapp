// 食品の検索（画面仕様 12-2）。献立の検索と同じ配置。左は食品群、右は100gあたりの栄養価、廃棄率、3色、メモ。

import { useEffect, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { Modal } from '../Modal';
import { btn } from '../ui';
import type { Food } from '../../lib/types';
import { NUTRIENTS } from '../../lib/nutrients';
import { useData } from '../../store/data';
import { C } from '../../tokens';

export function FoodSearch({ open, onClose, onPick, single = false, title }: { open: boolean; onClose: () => void; onPick: (foods: Food[]) => void; single?: boolean; title?: string }) {
  const { foods } = useData();
  const [q, setQ] = useState('');
  const [group, setGroup] = useState('');
  const [cursor, setCursor] = useState(0);
  const [picked, setPicked] = useState<string[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const groups = useMemo(() => [...new Set(foods.map((f) => f.group))].sort(), [foods]);

  useEffect(() => {
    if (!open) return;
    setQ(''); setGroup(''); setPicked([]); setCursor(0);
    window.setTimeout(() => inputRef.current?.focus(), 30);
  }, [open]);

  const list = useMemo(() => {
    const kw = q.trim();
    return foods.filter((f) => !f.hidden && (!group || f.group === group) && (!kw || f.name.includes(kw) || f.kana.includes(kw) || f.code.startsWith(kw) || (f.alias ?? '').includes(kw)));
  }, [foods, q, group]);
  useEffect(() => setCursor(0), [q, group]);
  useEffect(() => { listRef.current?.querySelector<HTMLElement>(`[data-i="${cursor}"]`)?.scrollIntoView({ block: 'nearest' }); }, [cursor]);

  const cur = list[cursor];
  const toggle = (code: string) => (single ? setPicked([code]) : setPicked((p) => (p.includes(code) ? p.filter((c) => c !== code) : [...p, code])));
  const commit = (codes = picked) => { const fs = codes.map((c) => foods.find((f) => f.code === c)!).filter(Boolean); if (fs.length) onPick(fs); };
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.nativeEvent.isComposing || e.keyCode === 229) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); setCursor((c) => Math.min(list.length - 1, c + 1)); }
    if (e.key === 'ArrowUp') { e.preventDefault(); setCursor((c) => Math.max(0, c - 1)); }
    if (e.key === 'Enter' && cur) { e.preventDefault(); if (single || !picked.length) commit([cur.code]); else commit(); }
  };
  const colorOf = (c: string) => (c === '赤' ? '#c0392b' : c === '黄' ? '#a07800' : c === '緑' ? '#2f7a3a' : C.textSub);

  return (
    <Modal open={open} onClose={onClose} width={1080} title={title ?? (single ? '食品を選ぶ' : '食品を追加')}>
      <div data-food-search style={{ display: 'grid', gridTemplateColumns: '200px 1fr 300px', gap: 12, height: 520 }}>
        <div style={{ overflow: 'auto' }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: C.textSub, marginBottom: 4 }}>食品群</div>
          {['', ...groups].map((g) => (
            <label key={g || 'all'} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, padding: '3px 0', cursor: 'pointer' }}>
              <input type="radio" name="food-group" checked={group === g} onChange={() => setGroup(g)} />{g || 'すべて'}
            </label>
          ))}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', minHeight: 0, border: '1px solid ' + C.line, borderRadius: 8 }}>
          <div style={{ padding: 8, borderBottom: '1px solid ' + C.lineSoft }}>
            <input ref={inputRef} data-food-q value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={onKey} placeholder="名前・フリガナ・食品番号" style={{ width: '100%', boxSizing: 'border-box', height: 32, padding: '0 10px', border: '1px solid ' + C.inputLine, borderRadius: 6, fontFamily: 'inherit', fontSize: 14 }} />
          </div>
          <div ref={listRef} style={{ flex: 1, overflow: 'auto' }}>
            {list.length === 0 && <div style={{ padding: 24, textAlign: 'center', color: C.textSub, fontSize: 13 }}>当てはまる食品がありません</div>}
            {list.map((f, i) => (
              <div key={f.code} data-i={i} data-code={f.code} onClick={() => { setCursor(i); toggle(f.code); }} onDoubleClick={() => commit([f.code])}
                style={{ display: 'grid', gridTemplateColumns: '22px 52px 1fr 60px', alignItems: 'center', gap: 6, padding: '0 10px', height: 32, borderBottom: '1px solid ' + C.lineSoft, background: i === cursor ? C.select : picked.includes(f.code) ? C.accentSoft : undefined, cursor: 'pointer', fontSize: 13 }}>
                <input type={single ? 'radio' : 'checkbox'} readOnly checked={picked.includes(f.code)} tabIndex={-1} />
                <span style={{ color: C.textSub, fontVariantNumeric: 'tabular-nums' }}>{f.code}</span>
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{f.name}</span>
                <span style={{ fontSize: 12, color: C.textSub, textAlign: 'right' }}>廃棄 {f.waste}%</span>
              </div>
            ))}
          </div>
        </div>
        <div style={{ overflow: 'auto', border: '1px solid ' + C.line, borderRadius: 8, padding: 10 }}>
          {cur ? (
            <>
              <div style={{ fontWeight: 700, fontSize: 15 }}>{cur.name}</div>
              <div style={{ fontSize: 12, color: C.textSub, marginBottom: 8 }}>
                {cur.code}　{cur.group}　廃棄率 {cur.waste}%{cur.color3 && <>　<b style={{ color: colorOf(cur.color3) }}>{cur.color3}</b></>}
              </div>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
                <tbody>
                  {NUTRIENTS.map((n, k) => (
                    <tr key={n.key}><td style={{ padding: '2px 0', color: C.textSub }}>{n.name}</td><td style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{cur.per100[k]}</td><td style={{ paddingLeft: 4, color: C.textSub }}>{n.unit}</td></tr>
                  ))}
                </tbody>
              </table>
              <div style={{ fontSize: 12, color: C.textSub, marginTop: 6 }}>可食部100gあたり</div>
              {cur.memo && <div style={{ fontSize: 12, marginTop: 8 }}>{cur.memo}</div>}
            </>
          ) : <div style={{ color: C.textSub, fontSize: 13 }}>食品を選ぶと内容が出ます</div>}
        </div>
      </div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
        <button type="button" onClick={onClose} style={btn(C.textSub)}>キャンセル</button>
        <button type="button" data-food-commit disabled={!picked.length} onClick={() => commit()} style={{ ...btn(C.accent, true), opacity: picked.length ? 1 : 0.5 }}>{single ? '選ぶ' : `${picked.length}件を追加する`}</button>
      </div>
    </Modal>
  );
}
