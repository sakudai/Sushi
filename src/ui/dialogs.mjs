// @ts-check

import { CERAMIC_SWATCHES, ORIGINAL_C_SOURCE_UTF8 } from '../data/presets.mjs';
import { calculateOrder, formatReceiptText } from '../domain/calculator.mjs';
import { getActivePresetId, getActiveStoreConfig } from '../state/store.mjs';
import { renderCustomEditorRows, updateReceiptDialogContent } from './renderApp.mjs';

/**
 * Enable backdrop click light-dismiss for a native <dialog>.
 * @param {HTMLDialogElement} dialog
 */
export function enableLightDismiss(dialog) {
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) {
      dialog.close();
    }
  });
}

/**
 * Show a transient accessible toast message.
 * @param {string} message
 */
let toastTimer = 0;
export function showToast(message) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = message;
  el.classList.add('is-visible');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    el.classList.remove('is-visible');
  }, 2200);
}

/**
 * Copy text safely with clipboard API and hidden-textarea fallback.
 * @param {string} text
 * @returns {Promise<boolean>}
 */
async function copyText(text) {
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fallback below
  }

  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}

/**
 * Wire all native <dialog> modals cleanly.
 * @param {ReturnType<import('../state/store.mjs').createAppStore>} store
 */
export function setupDialogs(store) {
  const receiptDialog = /** @type {HTMLDialogElement | null} */ (document.getElementById('receipt-dialog'));
  const customDialog = /** @type {HTMLDialogElement | null} */ (document.getElementById('custom-dialog'));
  const resetDialog = /** @type {HTMLDialogElement | null} */ (document.getElementById('reset-dialog'));
  const legacyDialog = /** @type {HTMLDialogElement | null} */ (document.getElementById('legacy-code-dialog'));

  for (const dlg of [receiptDialog, customDialog, resetDialog, legacyDialog]) {
    if (dlg) enableLightDismiss(dlg);
  }

  // Close buttons inside any dialog
  document.addEventListener('click', (event) => {
    const target = event.target instanceof Element ? event.target.closest('[data-dialog-close]') : null;
    if (!target) return;
    const dlg = target.closest('dialog');
    if (dlg instanceof HTMLDialogElement) dlg.close();
  });

  // Populate original 2014 C source code
  const legacyCodeEl = document.getElementById('legacy-c-source');
  if (legacyCodeEl) {
    legacyCodeEl.textContent = ORIGINAL_C_SOURCE_UTF8;
  }

  // Receipt Copy Button
  const copyReceiptBtn = document.getElementById('btn-copy-receipt');
  copyReceiptBtn?.addEventListener('click', async () => {
    const state = store.getState();
    const activeStore = getActiveStoreConfig(state);
    const presetId = getActivePresetId(state);
    const order = state.ordersByPresetId[presetId] ?? { plateCounts: {}, sideItems: [] };
    const summary = calculateOrder(activeStore, order.plateCounts, order.sideItems, {
      dayType: state.legacyHamaDayType,
      splitCount: state.splitCount,
      budgetYen: state.budgetYen,
    });
    const text = formatReceiptText(activeStore, summary);
    const ok = await copyText(text);
    showToast(ok ? 'お会計伝票をコピーしました' : 'コピーできませんでした');
  });

  // Reset Confirmation
  const confirmResetBtn = document.getElementById('btn-confirm-reset');
  confirmResetBtn?.addEventListener('click', () => {
    const didReset = store.resetActiveOrder();
    resetDialog?.close();
    if (receiptDialog?.open) receiptDialog.close();
    if (didReset) {
      showToast('お皿のカウントをリセットしました');
    }
  });

  // Custom Store Editor state
  /** @type {import('../data/presets.mjs').StoreConfig | null} */
  let editorDraft = null;

  function syncDraftFromDom() {
    if (!editorDraft) return;
    const nameInput = /** @type {HTMLInputElement | null} */ (document.getElementById('ed-store-name'));
    const taxModeSel = /** @type {HTMLSelectElement | null} */ (document.getElementById('ed-tax-mode'));
    const taxRateInput = /** @type {HTMLInputElement | null} */ (document.getElementById('ed-tax-rate'));

    if (nameInput) editorDraft.name = nameInput.value;
    if (taxModeSel) {
      editorDraft.taxMode = taxModeSel.value === 'excluded' ? 'excluded' : 'included';
    }
    if (taxRateInput) {
      const rate = Number(taxRateInput.value);
      editorDraft.taxRatePercent = Number.isFinite(rate) ? Math.max(0, Math.min(30, Math.floor(rate))) : 10;
    }

    const rows = document.querySelectorAll('#custom-editor-plates .editor-plate-row');
    for (const row of rows) {
      const idx = Number(row.getAttribute('data-editor-idx'));
      if (!Number.isInteger(idx) || !editorDraft.plates[idx]) continue;
      const labelEl = /** @type {HTMLInputElement | null} */ (row.querySelector('[data-ed-field="label"]'));
      const priceEl = /** @type {HTMLInputElement | null} */ (row.querySelector('[data-ed-field="price"]'));
      const colorEl = /** @type {HTMLSelectElement | null} */ (row.querySelector('[data-ed-field="swatchId"]'));
      if (labelEl) editorDraft.plates[idx].label = labelEl.value;
      if (priceEl) editorDraft.plates[idx].price = Math.floor(Number(priceEl.value) || 0);
      if (colorEl) editorDraft.plates[idx].swatchId = colorEl.value;
    }
  }

  function openCustomEditor() {
    editorDraft = JSON.parse(JSON.stringify(store.getState().customStore));
    if (!editorDraft) return;
    const nameInput = /** @type {HTMLInputElement | null} */ (document.getElementById('ed-store-name'));
    const taxModeSel = /** @type {HTMLSelectElement | null} */ (document.getElementById('ed-tax-mode'));
    const taxRateInput = /** @type {HTMLInputElement | null} */ (document.getElementById('ed-tax-rate'));
    if (nameInput) nameInput.value = editorDraft.name;
    if (taxModeSel) taxModeSel.value = editorDraft.taxMode === 'excluded' ? 'excluded' : 'included';
    if (taxRateInput) taxRateInput.value = String(editorDraft.taxRatePercent);
    renderCustomEditorRows(editorDraft);
    customDialog?.showModal();
  }

  const addPlateBtn = document.getElementById('btn-editor-add-plate');
  addPlateBtn?.addEventListener('click', () => {
    if (!editorDraft || editorDraft.plates.length >= 12) return;
    syncDraftFromDom();
    const nextSwatch = CERAMIC_SWATCHES[editorDraft.plates.length % CERAMIC_SWATCHES.length];
    editorDraft.plates.push({
      id: `custom-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      label: `${nextSwatch.name}皿`,
      price: 200,
      swatchId: nextSwatch.id,
      examples: '',
      isPremium: nextSwatch.id === 'kuro' || nextSwatch.id === 'kin',
    });
    renderCustomEditorRows(editorDraft);
  });

  customDialog?.addEventListener('click', (event) => {
    const removeBtn =
      event.target instanceof Element
        ? event.target.closest('[data-action="editor-remove-plate"]')
        : null;
    if (!removeBtn || !editorDraft || editorDraft.plates.length <= 1) return;
    syncDraftFromDom();
    const idx = Number(removeBtn.getAttribute('data-editor-idx'));
    if (Number.isInteger(idx) && idx >= 0 && idx < editorDraft.plates.length) {
      editorDraft.plates.splice(idx, 1);
      renderCustomEditorRows(editorDraft);
    }
  });

  const customForm = /** @type {HTMLFormElement | null} */ (document.getElementById('custom-store-form'));
  customForm?.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!editorDraft) return;
    if (!customForm.reportValidity()) return;
    syncDraftFromDom();
    store.updateCustomStore(editorDraft);
    store.setActiveTab('custom');
    customDialog?.close();
    showToast('カスタム設定を保存しました');
  });

  return {
    openReceipt() {
      const state = store.getState();
      const activeStore = getActiveStoreConfig(state);
      const presetId = getActivePresetId(state);
      const order = state.ordersByPresetId[presetId] ?? { plateCounts: {}, sideItems: [] };
      const summary = calculateOrder(activeStore, order.plateCounts, order.sideItems, {
        dayType: state.legacyHamaDayType,
        splitCount: state.splitCount,
        budgetYen: state.budgetYen,
      });
      updateReceiptDialogContent(state, activeStore, summary, store.canUndo());
      receiptDialog?.showModal();
    },
    openCustomEditor,
    openResetConfirm() {
      resetDialog?.showModal();
    },
    openLegacyCode() {
      legacyDialog?.showModal();
    },
  };
}
