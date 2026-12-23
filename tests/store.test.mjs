import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { STORAGE_KEY, createAppStore, getActivePresetId } from '../src/state/store.mjs';

function createMemoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem(key) {
      return map.has(key) ? map.get(key) : null;
    },
    setItem(key, value) {
      map.set(key, String(value));
    },
    dump() {
      return Object.fromEntries(map.entries());
    },
  };
}

describe('createAppStore', () => {
  it('increments/decrements safely without going negative and supports undo', () => {
    const storage = createMemoryStorage();
    const store = createAppStore({ storage, preferredTheme: 'light' });

    assert.equal(store.canUndo(), false);
    store.adjustPlateCount('hama-110', -1);
    assert.equal(store.getActiveOrder().plateCounts['hama-110'], undefined);
    assert.equal(store.canUndo(), false);

    store.adjustPlateCount('hama-110', 1);
    store.adjustPlateCount('hama-110', 2);
    assert.equal(store.getActiveOrder().plateCounts['hama-110'], 3);
    assert.equal(store.canUndo(), true);

    assert.equal(store.undo(), true);
    assert.equal(store.getActiveOrder().plateCounts['hama-110'], 1);

    assert.equal(store.undo(), true);
    assert.equal(store.getActiveOrder().plateCounts['hama-110'], undefined);
    assert.equal(store.undo(), false);
  });

  it('isolates order counts across stores and regions', () => {
    const storage = createMemoryStorage();
    const store = createAppStore({ storage });

    store.adjustPlateCount('hama-110', 2);
    assert.equal(getActivePresetId(store.getState()), 'hama-2026');

    store.setActiveTab('toriton');
    assert.equal(getActivePresetId(store.getState()), 'toriton-hokkaido-2026');
    assert.deepEqual(store.getActiveOrder().plateCounts, {});
    store.adjustPlateCount('tori-hk-297', 4);

    store.setToritonArea('tokyo');
    assert.equal(getActivePresetId(store.getState()), 'toriton-tokyo-2026');
    assert.deepEqual(store.getActiveOrder().plateCounts, {});

    store.setActiveTab('hama');
    assert.equal(store.getActiveOrder().plateCounts['hama-110'], 2);

    store.setActiveTab('toriton');
    store.setToritonArea('hokkaido');
    assert.equal(store.getActiveOrder().plateCounts['tori-hk-297'], 4);
  });

  it('handles side items, reset with undo, and custom store cloning/editing', () => {
    const storage = createMemoryStorage();
    const store = createAppStore({ storage });

    assert.equal(store.addSideItem({ name: 'あおさみそ汁', price: 143 }), true);
    assert.equal(store.addSideItem({ name: 'あおさみそ汁', price: 143 }), true);
    assert.equal(store.getActiveOrder().sideItems[0].count, 2);

    const sideId = store.getActiveOrder().sideItems[0].id;
    store.adjustSideItemCount(sideId, -1);
    assert.equal(store.getActiveOrder().sideItems[0].count, 1);

    assert.equal(store.resetActiveOrder(), true);
    assert.equal(store.getActiveOrder().sideItems.length, 0);
    assert.equal(store.undo(), true);
    assert.equal(store.getActiveOrder().sideItems.length, 1);

    assert.equal(store.clonePresetIntoCustom('legacy-toriton-2014'), true);
    assert.equal(store.getState().activeTab, 'custom');
    assert.equal(store.getState().customStore.plates.length, 6);
    assert.equal(store.getState().customStore.taxRatePercent, 8);

    store.updateCustomStore({
      ...store.getState().customStore,
      name: 'テスト寿司',
      taxMode: 'excluded',
      taxRatePercent: 10,
      plates: [{ id: 't1', label: '金皿', price: 500, swatchId: 'kin' }],
    });
    assert.equal(store.getState().customStore.name, 'テスト寿司');
    assert.equal(store.getState().customStore.taxMode, 'excluded');
    assert.equal(store.getState().customStore.plates.length, 1);
  });

  it('persists to storage and recovers cleanly from corrupted JSON', () => {
    const storage = createMemoryStorage();
    const s1 = createAppStore({ storage });
    s1.setActiveTab('legacy2014');
    s1.setLegacyStore('hama');
    s1.setLegacyHamaDayType('holiday');
    s1.adjustPlateCount('legacy-hama-plate', 5);
    s1.setBudgetYen(3000);
    s1.setSplitCount(3);
    s1.toggleTheme();

    const s2 = createAppStore({ storage });
    assert.equal(s2.getState().activeTab, 'legacy2014');
    assert.equal(s2.getState().legacyHamaDayType, 'holiday');
    assert.equal(s2.getActiveOrder().plateCounts['legacy-hama-plate'], 5);
    assert.equal(s2.getState().budgetYen, 3000);
    assert.equal(s2.getState().splitCount, 3);
    assert.equal(s2.getState().theme, 'dark');

    const corrupt = createMemoryStorage({ [STORAGE_KEY]: '{not valid json' });
    const s3 = createAppStore({ storage: corrupt, preferredTheme: 'light' });
    assert.equal(s3.getState().activeTab, 'hama');
    assert.equal(s3.getState().theme, 'light');
    assert.deepEqual(s3.getState().ordersByPresetId, {});
  });
});
