// @ts-check

import {
  CERAMIC_SWATCHES,
  STORE_PRESETS,
  clonePresetToCustom,
  createDefaultCustomStore,
} from '../data/presets.mjs';
import { clampSplitCount, toNonNegativeInt } from '../domain/calculator.mjs';

/**
 * @typedef {import('../data/presets.mjs').StoreConfig} StoreConfig
 * @typedef {import('../domain/calculator.mjs').SideOrderItem} SideOrderItem
 */

/**
 * @typedef {'hama' | 'toriton' | 'legacy2014' | 'custom'} MainTab
 */

/**
 * @typedef {Object} PresetOrderData
 * @property {Record<string, number>} plateCounts
 * @property {SideOrderItem[]} sideItems
 */

/**
 * @typedef {Object} AppState
 * @property {MainTab} activeTab
 * @property {'hokkaido' | 'tokyo'} toritonArea
 * @property {'hama' | 'toriton'} legacyStore
 * @property {'weekday' | 'holiday'} legacyHamaDayType
 * @property {'light' | 'dark'} theme
 * @property {number} splitCount
 * @property {number | null} budgetYen
 * @property {Record<string, PresetOrderData>} ordersByPresetId
 * @property {StoreConfig} customStore
 */

/**
 * @typedef {Object} StorageLike
 * @property {(key: string) => string | null} getItem
 * @property {(key: string, value: string) => void} setItem
 */

export const STORAGE_KEY = 'hamaton-calc-state-v1';
const MAX_UNDO_STEPS = 30;
const VALID_TABS = new Set(['hama', 'toriton', 'legacy2014', 'custom']);
const VALID_SWATCH_IDS = new Set(CERAMIC_SWATCHES.map((s) => s.id));
const VALID_TAX_MODES = new Set(['included', 'excluded']);

/**
 * Deep clone plain JSON-compatible data.
 * @template T
 * @param {T} value
 * @returns {T}
 */
function cloneData(value) {
  return JSON.parse(JSON.stringify(value));
}

/**
 * Create a clean default app state.
 * @param {'light' | 'dark'=} preferredTheme
 * @returns {AppState}
 */
export function createDefaultState(preferredTheme = 'light') {
  return {
    activeTab: 'hama',
    toritonArea: 'hokkaido',
    legacyStore: 'hama',
    legacyHamaDayType: 'weekday',
    theme: preferredTheme === 'dark' ? 'dark' : 'light',
    splitCount: 1,
    budgetYen: null,
    ordersByPresetId: {},
    customStore: createDefaultCustomStore(),
  };
}

/**
 * Resolve the currently active preset ID from navigation state.
 * @param {AppState} state
 * @returns {string}
 */
export function getActivePresetId(state) {
  switch (state.activeTab) {
    case 'hama':
      return 'hama-2026';
    case 'toriton':
      return state.toritonArea === 'tokyo' ? 'toriton-tokyo-2026' : 'toriton-hokkaido-2026';
    case 'legacy2014':
      return state.legacyStore === 'toriton' ? 'legacy-toriton-2014' : 'legacy-hama-2014';
    case 'custom':
      return 'custom';
    default:
      return 'hama-2026';
  }
}

/**
 * Resolve the currently active StoreConfig object.
 * @param {AppState} state
 * @returns {StoreConfig}
 */
export function getActiveStoreConfig(state) {
  const presetId = getActivePresetId(state);
  if (presetId === 'custom') return state.customStore;
  return STORE_PRESETS[presetId] ?? STORE_PRESETS['hama-2026'];
}

/**
 * Sanitize an arbitrary object into a valid custom StoreConfig.
 * @param {unknown} raw
 * @returns {StoreConfig}
 */
function sanitizeCustomStore(raw) {
  const fallback = createDefaultCustomStore();
  if (!raw || typeof raw !== 'object') return fallback;

  const obj = /** @type {Record<string, unknown>} */ (raw);
  const name =
    typeof obj.name === 'string' && obj.name.trim().length > 0
      ? obj.name.trim().slice(0, 40)
      : fallback.name;
  const taxMode = VALID_TAX_MODES.has(String(obj.taxMode))
    ? /** @type {'included' | 'excluded'} */ (obj.taxMode)
    : 'included';
  const rawRate = Number(obj.taxRatePercent);
  const taxRatePercent =
    Number.isFinite(rawRate) && rawRate >= 0 && rawRate <= 30 ? Math.floor(rawRate) : 10;

  const rawPlates = Array.isArray(obj.plates) ? obj.plates : [];
  const plates = rawPlates
    .slice(0, 12)
    .map((item, idx) => {
      if (!item || typeof item !== 'object') return null;
      const p = /** @type {Record<string, unknown>} */ (item);
      const price = Math.floor(Number(p.price));
      if (!Number.isFinite(price) || price <= 0 || price > 99999) return null;
      const swatchId = VALID_SWATCH_IDS.has(String(p.swatchId))
        ? String(p.swatchId)
        : CERAMIC_SWATCHES[idx % CERAMIC_SWATCHES.length].id;
      const label =
        typeof p.label === 'string' && p.label.trim().length > 0
          ? p.label.trim().slice(0, 24)
          : `${price}円皿`;
      return {
        id:
          typeof p.id === 'string' && p.id.trim().length > 0
            ? p.id.trim().slice(0, 48)
            : `custom-${idx + 1}`,
        label,
        price,
        swatchId,
        examples: typeof p.examples === 'string' ? p.examples.trim().slice(0, 60) : '',
        isPremium: swatchId === 'kuro' || swatchId === 'kin' || Boolean(p.isPremium),
      };
    })
    .filter((plate) => plate !== null);

  if (plates.length === 0) return fallback;

  const rawSidePresets = Array.isArray(obj.sidePresets) ? obj.sidePresets : fallback.sidePresets;
  const sidePresets = rawSidePresets
    .slice(0, 12)
    .map((item, idx) => {
      if (!item || typeof item !== 'object') return null;
      const s = /** @type {Record<string, unknown>} */ (item);
      const price = Math.floor(Number(s.price));
      if (!Number.isFinite(price) || price <= 0 || price > 99999) return null;
      const sName =
        typeof s.name === 'string' && s.name.trim().length > 0
          ? s.name.trim().slice(0, 30)
          : '';
      if (!sName) return null;
      return {
        id: typeof s.id === 'string' && s.id ? s.id.slice(0, 48) : `custom-side-${idx + 1}`,
        name: sName,
        price,
      };
    })
    .filter((side) => side !== null);

  return {
    id: 'custom',
    name,
    shortName: 'カスタム',
    subtitle: `自由設定（${taxMode === 'included' ? '税込' : '税抜'}・税率${taxRatePercent}%）`,
    taxMode,
    taxRatePercent,
    note: '※ 編集内容はブラウザの localStorage に自動保存されます。',
    plates,
    sidePresets,
  };
}

/**
 * Sanitize orders map loaded from storage.
 * @param {unknown} raw
 * @returns {Record<string, PresetOrderData>}
 */
function sanitizeOrders(raw) {
  if (!raw || typeof raw !== 'object') return {};
  /** @type {Record<string, PresetOrderData>} */
  const result = {};

  for (const [presetId, entry] of Object.entries(/** @type {Record<string, unknown>} */ (raw))) {
    if (!entry || typeof entry !== 'object') continue;
    const obj = /** @type {Record<string, unknown>} */ (entry);
    /** @type {Record<string, number>} */
    const plateCounts = {};
    if (obj.plateCounts && typeof obj.plateCounts === 'object') {
      for (const [plateId, count] of Object.entries(
        /** @type {Record<string, unknown>} */ (obj.plateCounts),
      )) {
        const clean = toNonNegativeInt(count);
        if (clean > 0) plateCounts[plateId] = Math.min(999, clean);
      }
    }

    /** @type {SideOrderItem[]} */
    const sideItems = [];
    if (Array.isArray(obj.sideItems)) {
      for (const rawItem of obj.sideItems.slice(0, 40)) {
        if (!rawItem || typeof rawItem !== 'object') continue;
        const item = /** @type {Record<string, unknown>} */ (rawItem);
        const name = typeof item.name === 'string' ? item.name.trim().slice(0, 40) : '';
        const price = Math.floor(Number(item.price));
        const count = toNonNegativeInt(item.count);
        if (name && Number.isFinite(price) && price > 0 && price <= 99999 && count > 0) {
          sideItems.push({
            id: typeof item.id === 'string' && item.id ? item.id.slice(0, 64) : `side-${sideItems.length}`,
            name,
            price,
            count: Math.min(99, count),
          });
        }
      }
    }

    result[presetId] = { plateCounts, sideItems };
  }

  return result;
}

/**
 * Safely hydrate AppState from storage, falling back cleanly on corrupt or missing JSON.
 * @param {StorageLike | null | undefined} storage
 * @param {'light' | 'dark'=} preferredTheme
 * @returns {AppState}
 */
export function loadState(storage, preferredTheme = 'light') {
  const defaults = createDefaultState(preferredTheme);
  if (!storage) return defaults;

  try {
    const rawText = storage.getItem(STORAGE_KEY);
    if (!rawText) return defaults;
    const parsed = JSON.parse(rawText);
    if (!parsed || typeof parsed !== 'object') return defaults;

    const rawBudget = parsed.budgetYen;
    const budgetYen =
      typeof rawBudget === 'number' && Number.isFinite(rawBudget) && rawBudget > 0
        ? Math.min(999999, Math.floor(rawBudget))
        : null;

    return {
      activeTab: VALID_TABS.has(parsed.activeTab) ? parsed.activeTab : defaults.activeTab,
      toritonArea: parsed.toritonArea === 'tokyo' ? 'tokyo' : 'hokkaido',
      legacyStore: parsed.legacyStore === 'toriton' ? 'toriton' : 'hama',
      legacyHamaDayType: parsed.legacyHamaDayType === 'holiday' ? 'holiday' : 'weekday',
      theme: parsed.theme === 'dark' || parsed.theme === 'light' ? parsed.theme : defaults.theme,
      splitCount: clampSplitCount(parsed.splitCount),
      budgetYen,
      ordersByPresetId: sanitizeOrders(parsed.ordersByPresetId),
      customStore: sanitizeCustomStore(parsed.customStore),
    };
  } catch {
    return defaults;
  }
}

/**
 * Get the default browser localStorage safely (returns null in Node/restricted contexts).
 * @returns {StorageLike | null}
 */
function getDefaultStorage() {
  try {
    if (typeof globalThis !== 'undefined' && globalThis.localStorage) {
      return globalThis.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * Detect preferred color scheme safely.
 * @returns {'light' | 'dark'}
 */
function getPreferredTheme() {
  try {
    if (typeof globalThis !== 'undefined' && typeof globalThis.matchMedia === 'function') {
      return globalThis.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
  } catch {
    // ignore
  }
  return 'light';
}

/**
 * Create a reactive app state store with undo history and safe storage persistence.
 * @param {{ storage?: StorageLike | null, preferredTheme?: 'light' | 'dark' }=} options
 */
export function createAppStore(options = {}) {
  const storage = options.storage === undefined ? getDefaultStorage() : options.storage;
  const preferredTheme = options.preferredTheme ?? getPreferredTheme();

  /** @type {AppState} */
  let state = loadState(storage, preferredTheme);

  /** @type {Array<Record<string, PresetOrderData>>} */
  let undoStack = [];

  /** @type {Set<(nextState: AppState) => void>} */
  const listeners = new Set();

  function persist() {
    if (!storage) return;
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota or storage errors cleanly
    }
  }

  function emit() {
    persist();
    for (const listener of listeners) {
      listener(state);
    }
  }

  function pushUndoSnapshot() {
    undoStack.push(cloneData(state.ordersByPresetId));
    if (undoStack.length > MAX_UNDO_STEPS) {
      undoStack.shift();
    }
  }

  /**
   * Ensure an order bucket exists for a preset ID.
   * @param {string} presetId
   * @returns {PresetOrderData}
   */
  function ensureOrderBucket(presetId) {
    if (!state.ordersByPresetId[presetId]) {
      state.ordersByPresetId[presetId] = { plateCounts: {}, sideItems: [] };
    }
    return state.ordersByPresetId[presetId];
  }

  return {
    /** @returns {AppState} */
    getState() {
      return state;
    },

    /** @returns {PresetOrderData} */
    getActiveOrder() {
      const presetId = getActivePresetId(state);
      return state.ordersByPresetId[presetId] ?? { plateCounts: {}, sideItems: [] };
    },

    /** @returns {boolean} */
    canUndo() {
      return undoStack.length > 0;
    },

    /**
     * Subscribe to state updates. Returns unsubscribe function.
     * @param {(nextState: AppState) => void} listener
     */
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },

    /** @param {MainTab} tab */
    setActiveTab(tab) {
      if (!VALID_TABS.has(tab) || state.activeTab === tab) return;
      state.activeTab = tab;
      emit();
    },

    /** @param {'hokkaido' | 'tokyo'} area */
    setToritonArea(area) {
      const next = area === 'tokyo' ? 'tokyo' : 'hokkaido';
      if (state.toritonArea === next) return;
      state.toritonArea = next;
      emit();
    },

    /** @param {'hama' | 'toriton'} legacyStore */
    setLegacyStore(legacyStore) {
      const next = legacyStore === 'toriton' ? 'toriton' : 'hama';
      if (state.legacyStore === next) return;
      state.legacyStore = next;
      emit();
    },

    /** @param {'weekday' | 'holiday'} dayType */
    setLegacyHamaDayType(dayType) {
      const next = dayType === 'holiday' ? 'holiday' : 'weekday';
      if (state.legacyHamaDayType === next) return;
      state.legacyHamaDayType = next;
      emit();
    },

    toggleTheme() {
      state.theme = state.theme === 'dark' ? 'light' : 'dark';
      emit();
    },

    /** @param {number} count */
    setSplitCount(count) {
      const next = clampSplitCount(count);
      if (state.splitCount === next) return;
      state.splitCount = next;
      emit();
    },

    /** @param {number | null} yen */
    setBudgetYen(yen) {
      if (yen === null || yen === undefined || Number(yen) <= 0 || !Number.isFinite(Number(yen))) {
        if (state.budgetYen === null) return;
        state.budgetYen = null;
        emit();
        return;
      }
      const next = Math.min(999999, Math.floor(Number(yen)));
      if (state.budgetYen === next) return;
      state.budgetYen = next;
      emit();
    },

    /**
     * Adjust a plate count by a delta (+1, -1, etc.).
     * @param {string} plateId
     * @param {number} delta
     */
    adjustPlateCount(plateId, delta) {
      const presetId = getActivePresetId(state);
      const current = state.ordersByPresetId[presetId]?.plateCounts?.[plateId] ?? 0;
      const next = Math.max(0, Math.min(999, current + Math.trunc(delta)));
      if (next === current) return;

      pushUndoSnapshot();
      const bucket = ensureOrderBucket(presetId);
      if (next === 0) {
        delete bucket.plateCounts[plateId];
      } else {
        bucket.plateCounts[plateId] = next;
      }
      emit();
    },

    /**
     * Set a plate count directly.
     * @param {string} plateId
     * @param {number} value
     */
    setPlateCount(plateId, value) {
      const presetId = getActivePresetId(state);
      const current = state.ordersByPresetId[presetId]?.plateCounts?.[plateId] ?? 0;
      const next = Math.max(0, Math.min(999, toNonNegativeInt(value)));
      if (next === current) return;

      pushUndoSnapshot();
      const bucket = ensureOrderBucket(presetId);
      if (next === 0) {
        delete bucket.plateCounts[plateId];
      } else {
        bucket.plateCounts[plateId] = next;
      }
      emit();
    },

    /**
     * Add or increment a side / custom item on the active store.
     * @param {{ id?: string, name: string, price: number }} item
     */
    addSideItem(item) {
      const cleanName = String(item.name ?? '').trim().slice(0, 40);
      const cleanPrice = Math.floor(Number(item.price));
      if (!cleanName || !Number.isFinite(cleanPrice) || cleanPrice <= 0 || cleanPrice > 99999) {
        return false;
      }

      pushUndoSnapshot();
      const presetId = getActivePresetId(state);
      const bucket = ensureOrderBucket(presetId);

      const existing = item.id
        ? bucket.sideItems.find((s) => s.id === item.id)
        : bucket.sideItems.find((s) => s.name === cleanName && s.price === cleanPrice);

      if (existing) {
        existing.count = Math.min(99, existing.count + 1);
      } else {
        const id =
          item.id?.slice(0, 64) ||
          `custom-item-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
        bucket.sideItems.push({
          id,
          name: cleanName,
          price: cleanPrice,
          count: 1,
        });
      }
      emit();
      return true;
    },

    /**
     * Adjust count of an existing side item (removes when reaching 0).
     * @param {string} sideItemId
     * @param {number} delta
     */
    adjustSideItemCount(sideItemId, delta) {
      const presetId = getActivePresetId(state);
      const bucket = state.ordersByPresetId[presetId];
      if (!bucket) return;

      const idx = bucket.sideItems.findIndex((s) => s.id === sideItemId);
      if (idx === -1) return;

      const current = bucket.sideItems[idx].count;
      const next = Math.max(0, Math.min(99, current + Math.trunc(delta)));
      if (next === current) return;

      pushUndoSnapshot();
      if (next === 0) {
        bucket.sideItems.splice(idx, 1);
      } else {
        bucket.sideItems[idx].count = next;
      }
      emit();
    },

    /**
     * Clear counts for the active store only.
     */
    resetActiveOrder() {
      const presetId = getActivePresetId(state);
      const bucket = state.ordersByPresetId[presetId];
      const hasPlates = bucket && Object.keys(bucket.plateCounts).length > 0;
      const hasSides = bucket && bucket.sideItems.length > 0;
      if (!hasPlates && !hasSides) return false;

      pushUndoSnapshot();
      state.ordersByPresetId[presetId] = { plateCounts: {}, sideItems: [] };
      emit();
      return true;
    },

    /**
     * Revert the most recent count mutation across stores.
     * @returns {boolean}
     */
    undo() {
      const prev = undoStack.pop();
      if (!prev) return false;
      state.ordersByPresetId = prev;
      emit();
      return true;
    },

    /**
     * Save edited custom store configuration and keep matching plate counts safely.
     * @param {StoreConfig} nextStore
     */
    updateCustomStore(nextStore) {
      const sanitized = sanitizeCustomStore(nextStore);
      state.customStore = sanitized;
      const validIds = new Set(sanitized.plates.map((p) => p.id));
      const customBucket = state.ordersByPresetId.custom;
      if (customBucket) {
        for (const key of Object.keys(customBucket.plateCounts)) {
          if (!validIds.has(key)) {
            delete customBucket.plateCounts[key];
          }
        }
      }
      emit();
    },

    /**
     * Clone a built-in store preset into customStore and switch to the custom tab.
     * @param {string} presetId
     */
    clonePresetIntoCustom(presetId) {
      const preset = STORE_PRESETS[presetId];
      if (!preset) return false;
      state.customStore = clonePresetToCustom(preset);
      state.ordersByPresetId.custom = { plateCounts: {}, sideItems: [] };
      state.activeTab = 'custom';
      emit();
      return true;
    },
  };
}
