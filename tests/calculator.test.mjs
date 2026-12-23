import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { STORE_PRESETS, createDefaultCustomStore } from '../src/data/presets.mjs';
import {
  calculateOrder,
  formatReceiptText,
  formatYen,
  splitTaxIncluded,
} from '../src/domain/calculator.mjs';

describe('formatYen', () => {
  it('formats zero, positive, and negative yen with grouping commas', () => {
    assert.equal(formatYen(0), '¥0');
    assert.equal(formatYen(110), '¥110');
    assert.equal(formatYen(12345), '¥12,345');
    assert.equal(formatYen(-450), '-¥450');
  });
});

describe('splitTaxIncluded', () => {
  it('avoids floating-point drift for tax-included 10% prices', () => {
    assert.deepEqual(splitTaxIncluded(110, 10), { subtotalExTax: 100, taxAmount: 10 });
    assert.deepEqual(splitTaxIncluded(143, 10), { subtotalExTax: 130, taxAmount: 13 });
    assert.deepEqual(splitTaxIncluded(319, 10), { subtotalExTax: 290, taxAmount: 29 });
    assert.deepEqual(splitTaxIncluded(1100, 10), { subtotalExTax: 1000, taxAmount: 100 });
    assert.deepEqual(splitTaxIncluded(0, 10), { subtotalExTax: 0, taxAmount: 0 });
  });
});

describe('calculateOrder — Hama-Sushi 2026', () => {
  const store = STORE_PRESETS['hama-2026'];

  it('computes totals, exact tax breakdown, and average per plate', () => {
    const summary = calculateOrder(
      store,
      {
        'hama-110': 4, // 440
        'hama-132': 2, // 264
        'hama-176': 3, // 528
        'hama-231': 1, // 231
        'hama-319': 1, // 319
      },
      [{ id: 's1', name: 'あおさみそ汁', price: 143, count: 1 }],
    );

    assert.equal(summary.totalPlates, 11);
    assert.equal(summary.totalSideCount, 1);
    assert.equal(summary.sideTotal, 143);
    assert.equal(summary.grandTotal, 1925);
    assert.equal(summary.subtotalExTax, 1750);
    assert.equal(summary.taxAmount, 175);
    assert.equal(summary.averagePerPlate, Math.round(1925 / 11));
  });
});

describe('calculateOrder — Toriton 2026', () => {
  it('supports all 8 official Hokkaido tiers', () => {
    const store = STORE_PRESETS['toriton-hokkaido-2026'];
    assert.equal(store.plates.length, 8);
    const summary = calculateOrder(store, {
      'tori-hk-143': 1,
      'tori-hk-198': 1,
      'tori-hk-253': 1,
      'tori-hk-297': 1,
      'tori-hk-352': 1,
      'tori-hk-396': 1,
      'tori-hk-484': 1,
      'tori-hk-594': 1,
    });
    assert.equal(summary.totalPlates, 8);
    assert.equal(summary.grandTotal, 2717);
    assert.equal(summary.subtotalExTax, 2470);
    assert.equal(summary.taxAmount, 247);
  });

  it('supports all 10 official Tokyo tiers', () => {
    const store = STORE_PRESETS['toriton-tokyo-2026'];
    assert.equal(store.plates.length, 10);
    const summary = calculateOrder(store, {
      'tori-tk-143': 1,
      'tori-tk-198': 1,
      'tori-tk-286': 1,
      'tori-tk-341': 1,
      'tori-tk-396': 1,
      'tori-tk-451': 1,
      'tori-tk-495': 1,
      'tori-tk-594': 1,
      'tori-tk-693': 1,
      'tori-tk-1089': 1,
    });
    assert.equal(summary.totalPlates, 10);
    assert.equal(summary.grandTotal, 4686);
    assert.equal(summary.subtotalExTax, 4260);
    assert.equal(summary.taxAmount, 426);
  });
});

describe('calculateOrder — 2014 Legacy C Parity', () => {
  const hama2014 = STORE_PRESETS['legacy-hama-2014'];
  const toriton2014 = STORE_PRESETS['legacy-toriton-2014'];

  it('matches legacy/はまとん計算機.c Hama-Sushi weekday (90 * 1.08 truncated)', () => {
    const counts = [0, 1, 3, 7, 10, 15];
    for (const b of counts) {
      const expected = Math.trunc(b * 90 * 1.08);
      const summary = calculateOrder(
        hama2014,
        { 'legacy-hama-plate': b },
        [],
        { dayType: 'weekday' },
      );
      assert.equal(summary.grandTotal, expected, `weekday ${b} plates`);
    }
  });

  it('matches legacy/はまとん計算機.c Hama-Sushi holiday (100 * 1.08 truncated)', () => {
    const counts = [0, 1, 5, 11, 12];
    for (const b of counts) {
      const expected = Math.trunc(b * 100 * 1.08);
      const summary = calculateOrder(
        hama2014,
        { 'legacy-hama-plate': b },
        [],
        { dayType: 'holiday' },
      );
      assert.equal(summary.grandTotal, expected, `holiday ${b} plates`);
    }
  });

  it('matches legacy/はまとん計算機.c Toriton 6 tiers (130/140/194/246/339/442)', () => {
    const summary = calculateOrder(toriton2014, {
      'legacy-tori-m1': 2,
      'legacy-tori-m2': 1,
      'legacy-tori-m3': 3,
      'legacy-tori-m4': 1,
      'legacy-tori-m5': 2,
      'legacy-tori-m6': 1,
    });
    const expected = 2 * 130 + 1 * 140 + 3 * 194 + 1 * 246 + 2 * 339 + 1 * 442;
    assert.equal(summary.grandTotal, expected);
    assert.equal(summary.grandTotal, 2348);
  });
});

describe('calculateOrder — custom tax-excluded, split bill, budget, and receipt text', () => {
  it('computes tax-excluded 10% and 8% correctly', () => {
    const store10 = {
      ...createDefaultCustomStore(),
      taxMode: /** @type {const} */ ('excluded'),
      taxRatePercent: 10,
      plates: [{ id: 'p1', label: '皿A', price: 105, swatchId: 'hakuji' }],
    };
    const s10 = calculateOrder(store10, { p1: 3 }, []);
    assert.equal(s10.subtotalExTax, 315);
    assert.equal(s10.taxAmount, 31);
    assert.equal(s10.grandTotal, 346);

    const store8 = { ...store10, taxRatePercent: 8 };
    const s8 = calculateOrder(store8, { p1: 3 }, []);
    assert.equal(s8.subtotalExTax, 315);
    assert.equal(s8.taxAmount, 25);
    assert.equal(s8.grandTotal, 340);
  });

  it('handles even and uneven bill splits and budget statuses', () => {
    const store = STORE_PRESETS['hama-2026'];

    const ok = calculateOrder(store, { 'hama-110': 5 }, [], { splitCount: 2, budgetYen: 2000 });
    assert.equal(ok.split.perPersonFloor, 275);
    assert.equal(ok.split.perPersonCeil, 275);
    assert.equal(ok.split.remainder, 0);
    assert.equal(ok.budget?.status, 'ok');
    assert.equal(ok.budget?.remaining, 1450);
    assert.equal(ok.budget?.remainingCheapestPlates, 13);

    const warning = calculateOrder(store, { 'hama-319': 6 }, [], { splitCount: 4, budgetYen: 2000 });
    assert.equal(warning.grandTotal, 1914);
    assert.equal(warning.budget?.status, 'warning');
    assert.equal(warning.split.perPersonFloor, 478);
    assert.equal(warning.split.perPersonCeil, 479);
    assert.equal(warning.split.remainder, 2);

    const over = calculateOrder(store, { 'hama-319': 7 }, [], { budgetYen: 2000 });
    assert.equal(over.grandTotal, 2233);
    assert.equal(over.budget?.status, 'over');
    assert.equal(over.budget?.remaining, -233);
    assert.equal(over.budget?.remainingCheapestPlates, 0);

    const receipt = formatReceiptText(store, warning, new Date('2026-12-23T12:00:00+09:00'));
    assert.match(receipt, /はまとん計算機 お会計伝票/);
    assert.match(receipt, /金皿 ¥319 × 6皿 = ¥1,914/);
    assert.match(receipt, /割り勘（4人）/);
  });
});
