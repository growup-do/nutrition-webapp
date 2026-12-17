// 栄養価の表（画面仕様 2-4）。行：献立計、区分計、1日計、目標、過不足。列：13栄養素。

import type { CSSProperties, ReactNode } from 'react';
import type { Nutri, TargetCell } from '../../lib/types';
import type { RoundMode } from '../../lib/calc';
import { diff, diffLabel, fmt, targetLabel } from '../../lib/calc';
import { NUTRIENTS } from '../../lib/nutrients';
import { C } from '../../tokens';

export interface NutriRow { key: string; label: ReactNode; sub?: ReactNode; value: Nutri | null }

const cellBase: CSSProperties = { padding: '0 6px', height: 27, borderBottom: '1px solid ' + C.lineSoft, textAlign: 'right', fontVariantNumeric: 'tabular-nums', fontSize: 13, whiteSpace: 'nowrap' };
const headBase: CSSProperties = { ...cellBase, position: 'sticky', top: 0, background: C.surfaceSub, color: C.textSub, fontSize: 12, fontWeight: 700, height: 36, lineHeight: 1.15, borderBottom: '1px solid ' + C.line, zIndex: 1, whiteSpace: 'normal' };

export function NutriTable({ rows, total, target, rounding = 'round', compact = false }: { rows: NutriRow[]; total: Nutri; target?: TargetCell[]; rounding?: RoundMode; compact?: boolean }) {
  const shown = compact ? rows.filter((r) => r.key === 'day') : rows;
  // 閉じたとき（1日計と過不足だけ）は、行を低くして上の表に高さを回す
  const cell = compact ? { ...cellBase, height: 23 } : cellBase;
  const head = compact ? { ...headBase, height: 22 } : headBase;
  return (
    <table data-nutri style={{ borderCollapse: 'separate', borderSpacing: 0, width: '100%', tableLayout: 'fixed' }}>
      <colgroup><col style={{ width: 132 }} />{NUTRIENTS.map((n) => <col key={n.key} />)}</colgroup>
      <thead>
        <tr>
          <th style={{ ...head, textAlign: 'left' }} />
          {NUTRIENTS.map((n) => (
            <th key={n.key} style={head} title={n.name}>
              <div>{n.short}</div>{!compact && <div style={{ fontWeight: 400, fontSize: 11 }}>{n.unit}</div>}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {shown.map((r) => (
          <tr key={r.key} data-row={r.key}>
            <th style={{ ...cell, textAlign: 'left', fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', background: r.key === 'day' ? C.accentSoft : undefined, color: r.key === 'day' ? C.accentDark : C.text }} title={typeof r.sub === 'string' ? r.sub : undefined}>
              {r.label}{r.sub && <span style={{ fontWeight: 400, color: C.textSub, fontSize: 12, marginLeft: 4 }}>{r.sub}</span>}
            </th>
            {NUTRIENTS.map((n, k) => (
              <td key={n.key} style={{ ...cell, fontWeight: r.key === 'day' ? 700 : 400, background: r.key === 'day' ? C.accentSoft : undefined }}>
                {r.value ? fmt(r.value[k], n.digits, rounding) : ''}
              </td>
            ))}
          </tr>
        ))}
        {!compact && (
          <tr data-row="target">
            <th style={{ ...cell, textAlign: 'left', fontWeight: 700 }}>目標</th>
            {NUTRIENTS.map((n, k) => <td key={n.key} style={{ ...cell, color: C.textSub, fontSize: 12 }}>{targetLabel(target?.[k], n.digits)}</td>)}
          </tr>
        )}
        <tr data-row="diff">
          <th style={{ ...cell, textAlign: 'left', fontWeight: 700 }}>過不足</th>
          {NUTRIENTS.map((n, k) => {
            const r = diff(total[k], target?.[k], n.digits, rounding);
            const s = diffLabel(r, n.digits);
            const st: CSSProperties = r.kind === 'short' ? { color: C.short, background: C.shortSoft, fontWeight: 700 } : r.kind === 'over' ? { color: C.over, background: C.overSoft, fontWeight: 700 } : r.kind === 'ok' ? { color: C.ok } : {};
            return <td key={n.key} data-diff={r.kind} style={{ ...cell, ...st }}>{s}</td>;
          })}
        </tr>
      </tbody>
    </table>
  );
}
