// 検算表（設計書 データと計算 4章）。ここが通るまで画面づくりに進まない。
import { describe, expect, it } from 'vitest';
import {
  autoFill, bmr, dayState, dayTotal, diff, diffLabel, dishNutri, eer, fmt, foodMap, kaup, onCountChange, orderCount, pfc,
  purchaseQty, roundHalfEven, roundTo, sufficiency, targetLabel, totalUsage, usage,
} from './calc';
import { NUTRIENTS } from './nutrients';
import type { DayDish, Nutri, Quad } from './types';
import { SAMPLE_FOODS } from '../data/foods';
import { SAMPLE_DISHES } from '../data/dishes';
import { buildSampleDays } from '../data/days';
import { APRIL_TARGET } from '../data/targets';

const foods = foodMap(SAMPLE_FOODS);
const days = buildSampleDays(SAMPLE_DISHES);
const d424 = days['2026-04-24'].plan!.dishes;
const byCode = (code: string) => d424.find((d) => d.code === code)!;

/**
 * 成分表の版の違いで、最後の桁1つより大きくずれると分かっているもの。
 * 豚の生姜炒めの「にんじん 根 皮なし 生（06214）」は、八訂増補2023のページの値（カリウム300、レチノール活性当量630）で計算すると
 * カリウム160・レチノール43→39 になる。カリウム270・レチノール690 なら検算表と一致するため、現行のシステムは
 * この食品だけ別の版の値を使っていると考えられる。値は記憶で書かず、確かめた八訂増補2023のまま使う（確認事項に記載）。
 * ここに書いた値（八訂増補2023での表示値）と一致することを確かめる。
 */
const EDITION_DIFF: Record<string, Record<number, number>> = {
  '豚の生姜炒め 未満児': { 4: 160, 7: 39 },
};

/** 表示の桁で比べ、最後の桁1つまで許す。合わなかったものを集めて最後に出す */
const lastDigitMisses: string[] = [];
function expectRow(label: string, got: Nutri, want: number[]) {
  got.forEach((v, k) => {
    const dg = NUTRIENTS[k].digits;
    const g = roundTo(v, dg);
    const known = EDITION_DIFF[label]?.[k];
    if (known !== undefined) {
      lastDigitMisses.push(`${label} ${NUTRIENTS[k].name}：${fmt(v, dg)}（検算表 ${want[k].toFixed(dg)}。版の違い）`);
      expect(g, `${label} ${NUTRIENTS[k].name}`).toBe(known);
      return;
    }
    const unit = 10 ** -dg;
    const off = Math.round(Math.abs(g - want[k]) / unit);
    if (off === 1) lastDigitMisses.push(`${label} ${NUTRIENTS[k].name}：${fmt(v, dg)}（検算表 ${want[k].toFixed(dg)}）`);
    expect(off, `${label} ${NUTRIENTS[k].name} ${fmt(v, dg)} ≠ ${want[k]}`).toBeLessThanOrEqual(1);
  });
}

describe('4-1 必ず一致させるもの（4月24日）', () => {
  it('牛乳（10時） 未満児', () => {
    expectRow('牛乳（10時）', dishNutri(byCode('00263'), 0, foods), [37, 2.0, 2.3, 2.9, 90, 66, 0.0, 23, 0.02, 0.09, 1, 0.0, 0.1]);
  });
  it('ポテトサンド 小計 未満児', () => {
    expectRow('ポテトサンド 未満児', dishNutri(byCode('00034'), 0, foods), [133, 3.5, 5.4, 20.4, 167, 13, 0.3, 32, 0.05, 0.03, 9, 4.0, 0.5]);
  });
  it('豚の生姜炒め 小計 未満児', () => {
    expectRow('豚の生姜炒め 未満児', dishNutri(byCode('00188'), 0, foods), [77, 7.6, 4.7, 1.4, 158, 5, 0.3, 43, 0.33, 0.08, 1, 0.3, 0.2]);
  });
  it('ご飯（00001）未満児40g（献立マスター）', () => {
    const rice = SAMPLE_DISHES.find((d) => d.code === '00001')!;
    expect(rice.items[0].edible[0]).toBe(40);
    expectRow('ご飯 未満児40g', dishNutri({ items: rice.items, count: [25, 55, 22, 1] }, 0, foods), [137, 2.4, 0.4, 31.0, 36, 2, 0.3, 0, 0.03, 0.01, 0, 0.2, 0.0]);
  });
  it('ポテトサンド 以上児', () => {
    expectRow('ポテトサンド 以上児', dishNutri(byCode('00034'), 1, foods), [164, 4.4, 6.5, 25.5, 207, 16, 0.4, 40, 0.07, 0.04, 11, 5.0, 0.6]);
  });
  it('使用量の表示（じゃがいも、にんじん）', () => {
    const sand = byCode('00034');
    const show = (food: string) => {
      const it = sand.items.find((x) => x.food === food)!;
      const w = foods.get(food)!.waste;
      return it.edible.slice(0, 3).map((v) => fmt(usage(v, w), 2));
    };
    expect(show('02017')).toEqual(['31.11', '38.89', '57.78']);
    expect(show('06212')).toEqual(['4.12', '5.15', '8.25']);
  });
  it('最後の桁が違った食品と栄養素の一覧（報告用）', () => {
    // 表示だけ。違いがなければ空
    console.log(lastDigitMisses.length ? '検算表と違ったもの:\n' + lastDigitMisses.join('\n') : '最後の桁の違いはなし');
    expect(true).toBe(true);
  });
});

describe('3-3 4月24日の総使用量（27件）', () => {
  const TABLE: [string, string, number][] = [
    ['00263', '13003', 1575.00],
    ['00034', '01026', 4320.00], ['00034', '14020', 226.00], ['00034', '02017', 4187.78], ['00034', '06212', 568.04],
    ['00034', '06065', 562.24], ['00034', '17042', 405.00], ['00034', '13025', 226.00],
    ['00188', '11130', 4916.00], ['00188', '06103', 27.50], ['00188', '06153', 1159.57], ['00188', '06214', 846.67],
    ['00188', '14006', 125.00], ['00188', '17138', 124.00], ['00188', '03003', 78.00], ['00188', '17007', 181.00],
    ['00119', '06061', 2564.71], ['00119', '06212', 785.57], ['00119', '06065', 672.45], ['00119', '06180', 556.00],
    ['00235', '06038', 1892.94], ['00235', '06086', 1270.59], ['00235', '11183', 303.00],
    ['00260', '16055', 10800.00],
    ['00265', '05018', 21.80], ['00265', '06084', 484.44], ['00265', '06212', 449.48],
  ];
  it('27件すべて一致', () => {
    expect(TABLE.length).toBe(27);
    for (const [dish, food, want] of TABLE) {
      const d = byCode(dish);
      const it = d.items.find((x) => x.food === food)!;
      expect(it, `${dish} ${food}`).toBeTruthy();
      const got = totalUsage(it.edible, d.count, foods.get(food)!.waste);
      expect(fmt(got, 2), `${dish} ${food}`).toBe(want.toFixed(2));
    }
  });
});

describe('2-5 発注数', () => {
  const cases: [string, string, number, number, string][] = [
    ['00034', '01026', 4320, 12, '袋'],
    ['00034', '06212', 569, 7, '本'],
    ['00119', '06212', 786, 9, '本'],
    ['00263', '13003', 1575, 2, '本'],
  ];
  it('購入量と発注数', () => {
    for (const [dish, food, a, n, unit] of cases) {
      const d = byCode(dish);
      const it = d.items.find((x) => x.food === food)!;
      const f = foods.get(food)!;
      const A = purchaseQty(totalUsage(it.edible, d.count, f.waste));
      expect(A, `${dish} ${food} 購入量`).toBe(a);
      expect(orderCount(A, f.order!.baseQty), `${dish} ${food} 発注数`).toBe(n);
      expect(f.order!.unit).toBe(unit);
    }
  });
  it('小数の誤差で1つ多くならない', () => {
    expect(purchaseQty(4320.0000000001)).toBe(4320);
    expect(orderCount(0.1 + 0.2, 0.3)).toBe(1);
  });
});

describe('分量の自動入力', () => {
  it('未満児に入れた値から、以上児と職員', () => {
    const cases: [number, number, number][] = [[60, 75, 112], [28, 35, 52], [36, 45, 68], [12, 15, 22]];
    for (const [v, over, staff] of cases) {
      const q = autoFill(v, 0);
      expect([q[1], q[2]], `${v}`).toEqual([over, staff]);
      expect(q[3]).toBe(over);
    }
  });
  it('ちょうど半分は偶数側', () => {
    expect(roundHalfEven(7.5)).toBe(8);
    expect(roundHalfEven(22.5)).toBe(22);
    expect(roundHalfEven(52.5)).toBe(52);
  });
  it('小数の入力は小数第2位まで', () => {
    expect(autoFill(3.2, 0)).toEqual([3.2, 4, 6, 4]);
    expect(autoFill(0.16, 0)).toEqual([0.16, 0.2, 0.3, 0.2]);
    expect(autoFill(2.5, 0)).toEqual([2.5, 3.13, 4.69, 3.13]);
  });
  it('以上児から入れたとき', () => {
    expect(autoFill(75, 1)).toEqual([60, 75, 112, 75]);
  });
});

describe('分量計算設定（食数を変えたとき）', () => {
  it('1人あたりを維持', () => {
    expect(onCountChange([60, 75, 112, 75], [25, 55, 22, 1], [20, 55, 22, 1], 'perPerson')).toEqual([60, 75, 112, 75]);
  });
  it('総量を維持', () => {
    const before: Quad = [25, 55, 22, 1];
    const after: Quad = [50, 110, 44, 2];
    expect(onCountChange([60, 75, 112, 75], before, after, 'total')).toEqual([30, 37.5, 56, 37.5]);
  });
  it('食数がすべて0なら変えない', () => {
    expect(onCountChange([60, 75, 112, 75], [25, 55, 22, 1], [0, 0, 0, 0], 'total')).toEqual([60, 75, 112, 75]);
  });
});

describe('4-2 近ければよいもの（±3%）', () => {
  const want: Record<number, number[]> = {
    0: [388, 15.9, 15.4, 51.3],
    1: [438, 17.5, 15.8, 61.4],
  };
  for (const e of [0, 1]) {
    it(`${e === 0 ? '未満児' : '以上児'} 1日計のエネルギー・たんぱく質・脂質・炭水化物`, () => {
      const t = dayTotal(d424, e, foods);
      for (let k = 0; k < 4; k++) {
        const r = t[k] / want[e][k];
        expect(Math.abs(r - 1), `${NUTRIENTS[k].name} ${t[k].toFixed(2)} / ${want[e][k]}`).toBeLessThanOrEqual(0.03);
      }
    });
  }
  it('以上児は十時の牛乳（食数0）を足さない', () => {
    const milk = byCode('00263');
    expect(milk.count[1]).toBe(0);
    expect(dishNutri(milk, 1, foods)[0]).toBe(0);
  });
});

describe('過不足（現行の1日計の値で）', () => {
  const run = (e: number, values: number[]) =>
    values.map((v, k) => diffLabel(diff(v, APRIL_TARGET[e][k], NUTRIENTS[k].digits), NUTRIENTS[k].digits));
  it('未満児', () => {
    expect(run(0, [388, 15.9, 15.4, 51.3, 610, 118, 1.3, 187, 0.47, 0.24, 25, 5.7, 1.4]))
      .toEqual(['−66', '○', '○', '−6.6', '○', '−95', '−0.7', '−1', '○', '−0.04', '○', '○', '○']);
  });
  it('以上児', () => {
    expect(run(1, [438, 17.5, 15.8, 61.4, 649, 65, 1.6, 198, 0.56, 0.19, 30, 7.0, 1.7]))
      .toEqual(['−124', '○', '○', '−10.3', '○', '−194', '−0.7', '−27', '○', '−0.17', '○', '○', '＋0.1']);
  });
  it('目標なしは空欄、固定値で差が0なら○', () => {
    expect(diffLabel(diff(500, undefined, 0), 0)).toBe('');
    expect(diffLabel(diff(2.04, { fixed: 2.0 }, 1), 1)).toBe('○');
    expect(diffLabel(diff(2.36, { fixed: 2.3 }, 1), 1)).toBe('＋0.1');
  });
  it('目標の文字', () => {
    expect(targetLabel(APRIL_TARGET[0][0], 0)).toBe('454〜500');
    expect(targetLabel(APRIL_TARGET[0][4], 0)).toBe('425〜');
    expect(targetLabel(APRIL_TARGET[0][12], 1)).toBe('〜1.4');
    expect(targetLabel(APRIL_TARGET[0][6], 1)).toBe('2.0');
  });
});

describe('PFCと充足率', () => {
  it('PFC', () => {
    const n = [400, 15, 12, 60, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    const r = pfc(n)!;
    expect(r.p).toBeCloseTo(15, 6);
    expect(r.f).toBeCloseTo(27, 6);
    expect(r.c).toBeCloseTo(58, 6);
    expect(pfc(new Array(13).fill(0))).toBeNull();
  });
  it('充足率は範囲の中央値、200%で頭打ち、目標なしは null', () => {
    expect(sufficiency(477, { min: 454, max: 500 })).toBeCloseTo(100, 6);
    expect(sufficiency(2000, { min: 454, max: 500 })).toBe(200);
    expect(sufficiency(1.4, { max: 1.4 })).toBeCloseTo(100, 6);
    expect(sufficiency(10, undefined)).toBeNull();
  });
});

describe('すくすく（マニュアル補足5章の例）', () => {
  it('推定エネルギー必要量 1047×1.45＋10＝1528', () => {
    expect(eer(1047, 1.45, 10)).toBe(1528);
  });
  it('カウプ指数 18.25÷1.105²＝14.9', () => {
    expect(kaup(18.25, 110.5)).toBe(14.9);
  });
  it('5歳男児 18.05kg：基礎代謝量1101、1101×1.45＋10＝1606', () => {
    expect(bmr(61.0, 18.05)).toBe(1101);
    expect(eer(1101, 1.45, 10)).toBe(1606);
  });
});

describe('サンプルデータ', () => {
  const dishCodes = new Set(SAMPLE_DISHES.map((d) => d.code));
  it('日報の献立コードと食品コードがマスターにある', () => {
    for (const [date, day] of Object.entries(days)) {
      for (const r of [day.plan, day.actual]) {
        if (!r) continue;
        for (const d of r.dishes as DayDish[]) {
          expect(dishCodes.has(d.code), `${date} 献立 ${d.code}`).toBe(true);
          for (const it of d.items) expect(foods.has(it.food), `${date} ${d.name} 食品 ${it.food}`).toBe(true);
        }
      }
    }
  });
  it('献立マスターの食品コードが食品マスターにある', () => {
    for (const d of SAMPLE_DISHES) for (const it of d.items) expect(foods.has(it.food), `${d.code} ${it.food}`).toBe(true);
  });
  it('献立コードの決まった値', () => {
    const want: Record<string, string> = { '00001': 'ご飯', '00002': '麦ご飯', '00034': 'ポテトサンド', '00119': 'コールスローサラダ', '00188': '豚の生姜炒め', '00235': 'かぶと小松菜のコンソメスープ', '00260': '麦茶', '00263': '牛乳（10時）', '00265': 'きんぴらおにぎり' };
    for (const [c, n] of Object.entries(want)) expect(SAMPLE_DISHES.find((d) => d.code === c)?.name).toBe(n);
  });
  it('ダウンロード献立は 90001 から10件', () => {
    expect(SAMPLE_DISHES.filter((d) => d.code >= '90000').map((d) => d.code)).toEqual(['90001', '90002', '90003', '90004', '90005', '90006', '90007', '90008', '90009', '90010']);
  });
  it('食品は80〜110件、食品番号は重複しない', () => {
    expect(SAMPLE_FOODS.length).toBeGreaterThanOrEqual(80);
    expect(SAMPLE_FOODS.length).toBeLessThanOrEqual(110);
    expect(new Set(SAMPLE_FOODS.map((f) => f.code)).size).toBe(SAMPLE_FOODS.length);
  });
  it('状態：5月7日は実施、4月24日は予定、日曜と4月29日は日報なし（4月5日を除く）', () => {
    expect(dayState(days['2026-05-07'])).toBe('actual');
    expect(dayState(days['2026-04-24'])).toBe('plan');
    expect(dayState(days['2026-04-29'])).toBe('none');
    expect(dayState(days['2026-04-12'])).toBe('none');
    expect(dayState(days['2026-04-05'])).toBe('plan');
  });
  it('4月8日の代替献立「とんかつ（卵・乳なし）」は1日計に足さない', () => {
    const r = days['2026-04-08'].plan!.dishes;
    const sub = r.find((d) => d.code === '00131')!;
    const orig = r.find((d) => d.code === '00130')!;
    expect(sub.substituteFor).toBe(orig.id);
    expect(orig.count).toEqual([24, 54, 22, 1]);
    const withSub = dayTotal(r, 0, foods)[0];
    const without = dayTotal(r.filter((d) => d !== sub), 0, foods)[0];
    expect(withSub).toBe(without);
  });
  it('4月の1日計（未満児のエネルギー）は目標の70〜110%', () => {
    const lo = 454 * 0.7, hi = 500 * 1.1;
    for (const [date, day] of Object.entries(days)) {
      if (date.slice(0, 7) !== '2026-04' || date === '2026-04-05') continue;
      const en = dayTotal(day.plan!.dishes, 0, foods)[0];
      expect(en, `${date} ${en.toFixed(0)}kcal`).toBeGreaterThanOrEqual(lo);
      expect(en, `${date} ${en.toFixed(0)}kcal`).toBeLessThanOrEqual(hi);
    }
  });
});
