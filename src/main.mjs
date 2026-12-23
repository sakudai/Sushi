// @ts-check

import { createAppStore, getActivePresetId } from './state/store.mjs';
import { renderApp } from './ui/renderApp.mjs';
import { setupDialogs, showToast } from './ui/dialogs.mjs';

/**
 * Run a DOM state change with View Transition API when supported and motion is allowed.
 * @param {() => void} updateFn
 */
function withViewTransition(updateFn) {
  const prefersReduced =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  if (!prefersReduced && typeof document.startViewTransition === 'function') {
    document.startViewTransition(updateFn);
    return;
  }
  updateFn();
}

const store = createAppStore();
const dialogs = setupDialogs(store);

// Initial render and subscribe
renderApp(store.getState(), store.canUndo());
store.subscribe((nextState) => {
  renderApp(nextState, store.canUndo());
});

// Header actions
document.getElementById('btn-theme-toggle')?.addEventListener('click', () => {
  store.toggleTheme();
});

document.getElementById('btn-header-settings')?.addEventListener('click', () => {
  dialogs.openCustomEditor();
});

// Store tabs (click + ArrowLeft/ArrowRight keyboard navigation)
const tablist = document.querySelector('[role="tablist"]');
tablist?.addEventListener('click', (event) => {
  const btn = event.target instanceof Element ? event.target.closest('.store-tab') : null;
  if (!btn) return;
  const tab = btn.getAttribute('data-tab');
  if (tab === 'hama' || tab === 'toriton' || tab === 'legacy2014' || tab === 'custom') {
    withViewTransition(() => store.setActiveTab(tab));
  }
});

tablist?.addEventListener('keydown', (event) => {
  if (!(event instanceof KeyboardEvent)) return;
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
  const tabs = Array.from(tablist.querySelectorAll('.store-tab'));
  const currentIdx = tabs.indexOf(/** @type {Element} */ (document.activeElement));
  if (currentIdx === -1) return;
  event.preventDefault();
  const nextIdx =
    event.key === 'ArrowRight'
      ? (currentIdx + 1) % tabs.length
      : (currentIdx - 1 + tabs.length) % tabs.length;
  const nextTab = tabs[nextIdx];
  if (nextTab instanceof HTMLElement) {
    nextTab.focus();
    const tabId = nextTab.getAttribute('data-tab');
    if (tabId === 'hama' || tabId === 'toriton' || tabId === 'legacy2014' || tabId === 'custom') {
      withViewTransition(() => store.setActiveTab(tabId));
    }
  }
});

// Delegated click handler across workspace, summary rail, mobile dock, and receipt dialog tools
document.addEventListener('click', (event) => {
  const el = event.target instanceof Element ? event.target.closest('[data-action]') : null;
  if (!el) return;
  const action = el.getAttribute('data-action');

  switch (action) {
    case 'plate-inc': {
      const id = el.getAttribute('data-plate-id');
      if (id) store.adjustPlateCount(id, 1);
      break;
    }
    case 'plate-dec': {
      const id = el.getAttribute('data-plate-id');
      if (id) store.adjustPlateCount(id, -1);
      break;
    }
    case 'side-preset-add': {
      const id = el.getAttribute('data-side-id') ?? undefined;
      const name = el.getAttribute('data-side-name') ?? '';
      const price = Number(el.getAttribute('data-side-price'));
      if (store.addSideItem({ id, name, price })) {
        showToast(`${name} を追加しました`);
      }
      break;
    }
    case 'side-inc': {
      const id = el.getAttribute('data-side-id');
      if (id) store.adjustSideItemCount(id, 1);
      break;
    }
    case 'side-dec': {
      const id = el.getAttribute('data-side-id');
      if (id) store.adjustSideItemCount(id, -1);
      break;
    }
    case 'set-toriton-area': {
      const area = el.getAttribute('data-area') === 'tokyo' ? 'tokyo' : 'hokkaido';
      withViewTransition(() => store.setToritonArea(area));
      break;
    }
    case 'set-legacy-store': {
      const target = el.getAttribute('data-store') === 'toriton' ? 'toriton' : 'hama';
      withViewTransition(() => store.setLegacyStore(target));
      break;
    }
    case 'set-legacy-day': {
      const day = el.getAttribute('data-day') === 'holiday' ? 'holiday' : 'weekday';
      store.setLegacyHamaDayType(day);
      break;
    }
    case 'set-budget-preset': {
      const budget = Number(el.getAttribute('data-budget'));
      store.setBudgetYen(budget > 0 ? budget : null);
      break;
    }
    case 'split-inc': {
      store.setSplitCount(store.getState().splitCount + 1);
      break;
    }
    case 'split-dec': {
      store.setSplitCount(store.getState().splitCount - 1);
      break;
    }
    case 'undo': {
      if (store.undo()) {
        showToast('1つ前の状態に戻しました');
      }
      break;
    }
    case 'open-reset': {
      dialogs.openResetConfirm();
      break;
    }
    case 'open-receipt': {
      dialogs.openReceipt();
      break;
    }
    case 'open-legacy-code': {
      dialogs.openLegacyCode();
      break;
    }
    case 'open-custom-editor': {
      dialogs.openCustomEditor();
      break;
    }
    case 'clone-active-to-custom': {
      const presetId = getActivePresetId(store.getState());
      if (store.clonePresetIntoCustom(presetId)) {
        showToast('カスタムへ複製しました');
        dialogs.openCustomEditor();
      }
      break;
    }
    case 'clone-preset': {
      const presetId = el.getAttribute('data-preset') ?? '';
      if (store.clonePresetIntoCustom(presetId)) {
        showToast('プリセットをカスタムへ複製しました');
      }
      break;
    }
    default:
      break;
  }
});

// Delegated change handler for numeric inputs (plate count & budget)
document.addEventListener('change', (event) => {
  const target = event.target;
  if (!(target instanceof HTMLInputElement)) return;
  const action = target.getAttribute('data-action');

  if (action === 'plate-input') {
    const id = target.getAttribute('data-plate-id');
    if (id) {
      store.setPlateCount(id, Number(target.value));
    }
  } else if (action === 'budget-input') {
    const raw = target.value.trim();
    if (!raw) {
      store.setBudgetYen(null);
    } else {
      store.setBudgetYen(Number(raw));
    }
  }
});

// Delegated submit handler for custom side item form inside #main-pane
document.addEventListener('submit', (event) => {
  const form = event.target;
  if (!(form instanceof HTMLFormElement) || form.id !== 'side-custom-form') return;
  event.preventDefault();
  if (!form.reportValidity()) return;

  const nameInput = /** @type {HTMLInputElement | null} */ (document.getElementById('side-name-input'));
  const priceInput = /** @type {HTMLInputElement | null} */ (document.getElementById('side-price-input'));
  if (!nameInput || !priceInput) return;

  const name = nameInput.value.trim();
  const price = Number(priceInput.value);
  if (store.addSideItem({ name, price })) {
    showToast(`${name} を追加しました`);
    // Clear inputs on the re-rendered form
    const nextName = /** @type {HTMLInputElement | null} */ (document.getElementById('side-name-input'));
    const nextPrice = /** @type {HTMLInputElement | null} */ (document.getElementById('side-price-input'));
    if (nextName) nextName.value = '';
    if (nextPrice) nextPrice.value = '';
  }
});

// Ctrl/Cmd + Z undo shortcut (when not focused inside text/number inputs)
document.addEventListener('keydown', (event) => {
  if (!(event.ctrlKey || event.metaKey) || event.shiftKey || event.key.toLowerCase() !== 'z') {
    return;
  }
  const active = document.activeElement;
  if (active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement || active instanceof HTMLSelectElement) {
    return;
  }
  if (store.canUndo()) {
    event.preventDefault();
    if (store.undo()) {
      showToast('1つ前の状態に戻しました');
    }
  }
});
