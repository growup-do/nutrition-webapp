// PFCの三角と充足率のレーダー（画面仕様 2-5、データと計算 2-4）。SVG で描く。

import { useState } from 'react';
import type { Nutri, TargetCell } from '../../lib/types';
import { pfc, sufficiency, targetPfc, SUFFICIENCY_CAP } from '../../lib/calc';
import { NUTRIENTS } from '../../lib/nutrients';
import { C, CHART } from '../../tokens';

const tri = (cx: number, cy: number, r: number) => [0, 1, 2].map((i) => {
  const a = -Math.PI / 2 + (i * 2 * Math.PI) / 3;
  return [cx + r * Math.cos(a), cy + r * Math.sin(a)] as const;
});

/** PFC：頂点が P・F・C の三角に、比率（%）を半径で描く。目標は黒い線、献立はアクセント色の塗り */
export function PfcChart({ value, target, size = 170 }: { value: Nutri; target?: TargetCell[]; size?: number }) {
  const v = pfc(value);
  const t = target ? targetPfc(target) : null;
  const cx = size / 2, cy = size / 2 + 6, R = size / 2 - 22;
  const MAX = 70;
  const pts = (p: { p: number; f: number; c: number }) => {
    const r = [p.p, p.f, p.c].map((x) => (Math.max(0, Math.min(MAX, x)) / MAX) * R);
    return tri(cx, cy, 1).map(([x, y], i) => [cx + (x - cx) * r[i], cy + (y - cy) * r[i]] as const);
  };
  const outer = tri(cx, cy, R);
  const label = ['P', 'F', 'C'];
  return (
    <div data-pfc style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
      <svg width={size} height={size} role="img" aria-label="PFCバランス">
        {[0.33, 0.66, 1].map((k) => <polygon key={k} points={tri(cx, cy, R * k).map((p) => p.join(',')).join(' ')} fill="none" stroke={CHART.grid} />)}
        {outer.map(([x, y], i) => <line key={i} x1={cx} y1={cy} x2={x} y2={y} stroke={CHART.grid} />)}
        {t && <polygon points={pts(t).map((p) => p.join(',')).join(' ')} fill="none" stroke={CHART.target} strokeWidth={1.6} />}
        {v && <polygon points={pts(v).map((p) => p.join(',')).join(' ')} fill={CHART.fill} stroke={CHART.stroke} strokeWidth={1.6} />}
        {outer.map(([x, y], i) => <text key={i} x={x + (i === 0 ? 0 : i === 1 ? 10 : -10)} y={y + (i === 0 ? -6 : 14)} fontSize={12} fontWeight={700} textAnchor="middle" fill={C.textSub}>{label[i]}</text>)}
      </svg>
      <div style={{ fontSize: 12, lineHeight: 1.7, fontVariantNumeric: 'tabular-nums', minWidth: 96 }}>
        {v ? (
          <>
            <div><b style={{ color: C.accentDark }}>P</b> {v.p.toFixed(1)}%{t && <span style={{ color: C.textSub }}>（{t.p.toFixed(0)}）</span>}</div>
            <div><b style={{ color: C.accentDark }}>F</b> {v.f.toFixed(1)}%{t && <span style={{ color: C.textSub }}>（{t.f.toFixed(0)}）</span>}</div>
            <div><b style={{ color: C.accentDark }}>C</b> {v.c.toFixed(1)}%{t && <span style={{ color: C.textSub }}>（{t.c.toFixed(0)}）</span>}</div>
            {t && <div style={{ color: C.textSub }}>（ ）は目標</div>}
          </>
        ) : <span style={{ color: C.textSub }}>献立がありません</span>}
      </div>
    </div>
  );
}

/** 充足率のレーダー。100%の輪を太く、外側は200%で頭打ち。目標のない栄養素は軸の名前を灰色にし、点を打たない */
export function RadarChart({ value, target, size = 196 }: { value: Nutri; target?: TargetCell[]; size?: number }) {
  const [hover, setHover] = useState<number | null>(null);
  const n = NUTRIENTS.length;
  const cx = size / 2 + 18, cy = size / 2, R = size / 2 - 24;
  const ang = (k: number) => -Math.PI / 2 + (k * 2 * Math.PI) / n;
  const at = (k: number, pct: number) => [cx + Math.cos(ang(k)) * (pct / SUFFICIENCY_CAP) * R, cy + Math.sin(ang(k)) * (pct / SUFFICIENCY_CAP) * R] as const;
  const empty = !(value[0] > 0);
  const rates = NUTRIENTS.map((_, k) => sufficiency(value[k], target?.[k]));
  const pts = rates.map((r, k) => (r === null ? null : at(k, r)));
  const poly = pts.filter(Boolean).map((p) => p!.join(',')).join(' ');
  return (
    <div data-radar style={{ position: 'relative' }}>
      <svg width={size + 36} height={size} role="img" aria-label="充足率">
        {[50, 100, 150, 200].map((p) => (
          <polygon key={p} points={NUTRIENTS.map((_, k) => at(k, p).join(',')).join(' ')} fill="none" stroke={p === 100 ? CHART.ring100 : CHART.grid} strokeWidth={p === 100 ? 1.8 : 1} />
        ))}
        {NUTRIENTS.map((nu, k) => {
          const [x, y] = at(k, 222);
          const off = rates[k] === null;
          return (
            <g key={nu.key}>
              <line x1={cx} y1={cy} x2={at(k, 200)[0]} y2={at(k, 200)[1]} stroke={CHART.grid} />
              <text x={x} y={y + 4} fontSize={10.5} textAnchor="middle" fill={off ? '#b3bcc5' : C.textSub} fontWeight={hover === k ? 700 : 400}>{nu.short.replace('ビタミン', 'V')}</text>
            </g>
          );
        })}
        {!empty && poly && <polygon points={poly} fill={CHART.fill} stroke={CHART.stroke} strokeWidth={1.5} />}
        {!empty && pts.map((p, k) => p && (
          <circle key={k} cx={p[0]} cy={p[1]} r={hover === k ? 5 : 3.2} fill={CHART.stroke} onMouseEnter={() => setHover(k)} onMouseLeave={() => setHover(null)} style={{ cursor: 'default' }} />
        ))}
        {empty && <text x={cx} y={cy + 4} textAnchor="middle" fontSize={13} fill={C.textSub}>献立がありません</text>}
      </svg>
      {hover !== null && rates[hover] !== null && (
        <div role="tooltip" style={{ position: 'absolute', left: 4, bottom: 0, background: C.text, color: C.white, fontSize: 12, padding: '3px 8px', borderRadius: 6, pointerEvents: 'none' }}>
          {NUTRIENTS[hover].name} {rates[hover]!.toFixed(0)}%{rates[hover]! >= SUFFICIENCY_CAP ? '以上' : ''}
        </div>
      )}
    </div>
  );
}
