// @ts-check

import { CERAMIC_SWATCHES, STORE_PRESETS, getSwatch } from '../data/presets.mjs';
import { calculateOrder, formatReceiptText, formatYen } from '../domain/calculator.mjs';
import { getActivePresetId, getActiveStoreConfig } from '../state/store.mjs';
import { createPlateMedallionSvg, createPlateStackSvg } from './plateIcon.mjs';

/**
 * @typedef {import('../state/store.mjs').AppState} AppState
 * @typedef {import('../data/presets.mjs').StoreConfig} StoreConfig
 */

/**
 * Escape untrusted text before inserting into HTML strings.
 * @param {unknown} value
 * @returns {string}
 */
export function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/**
 * Build the HTML for contextual sub-controls (Toriton region, 2014 legacy toggles, custom edit).
 * @param {AppState} state
 * @param {StoreConfig} store
 * @returns {string}
 */
function renderSubcontrolsHtml(state, store) {
  if (state.activeTab === 'toriton') {
    return `
      <div class="subcontrols">
        <div class="pill-group" role="group" aria-label="トリトン店舗エリア">
          <button type="button" class="pill-btn" data-action="set-toriton-area" data-area="hokkaido" aria-pressed="${state.toritonArea === 'hokkaido'}">北海道エリア</button>
          <button type="button" class="pill-btn" data-action="set-toriton-area" data-area="tokyo" aria-pressed="${state.toritonArea === 'tokyo'}">東京エリア</button>
        </div>
        <button type="button" class="text-action-btn" data-action="clone-active-to-custom">
          <span>カスタムへ複製して編集</span>
        </button>
      </div>
    `;
  }

  if (state.activeTab === 'legacy2014') {
    const dayToggle =
      state.legacyStore === 'hama'
        ? `
          <div class="pill-group" role="group" aria-label="曜日設定">
            <button type="button" class="pill-btn" data-action="set-legacy-day" data-day="weekday" aria-pressed="${state.legacyHamaDayType === 'weekday'}">平日 ¥90</button>
            <button type="button" class="pill-btn" data-action="set-legacy-day" data-day="holiday" aria-pressed="${state.legacyHamaDayType === 'holiday'}">休日 ¥100</button>
          </div>
        `
        : '';

    return `
      <div class="subcontrols">
        <div class="pill-group" role="group" aria-label="2014年当時の店舗">
          <button type="button" class="pill-btn" data-action="set-legacy-store" data-store="hama" aria-pressed="${state.legacyStore === 'hama'}">はま寿司</button>
          <button type="button" class="pill-btn" data-action="set-legacy-store" data-store="toriton" aria-pressed="${state.legacyStore === 'toriton'}">トリトン</button>
        </div>
        ${dayToggle}
        <button type="button" class="text-action-btn" data-action="open-legacy-code" id="btn-open-legacy-code">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>
          <span>原典Cコードを見る</span>
        </button>
      </div>
    `;
  }

  if (state.activeTab === 'custom') {
    return `
      <div class="subcontrols">
        <button type="button" class="text-action-btn" data-action="open-custom-editor" id="btn-open-custom-editor">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
          <span>店舗・皿価格を編集</span>
        </button>
        <div class="pill-group" role="group" aria-label="プリセットから複製">
          <button type="button" class="pill-btn" data-action="clone-preset" data-preset="hama-2026">はま寿司複製</button>
          <button type="button" class="pill-btn" data-action="clone-preset" data-preset="toriton-hokkaido-2026">トリトン複製</button>
        </div>
      </div>
    `;
  }

  return `
    <div class="subcontrols">
      <button type="button" class="text-action-btn" data-action="clone-active-to-custom">
        <span>この価格帯をカスタムへ複製</span>
      </button>
    </div>
  `;
}

/**
 * Render the plate counter cards list.
 * @param {AppState} state
 * @param {StoreConfig} store
 * @param {import('../domain/calculator.mjs').OrderSummary} summary
 * @returns {string}
 */
function renderPlateListHtml(state, store, summary) {
  const isLegacyHama = store.taxMode === 'legacy-hama-2014';

  const cards = store.plates
    .map((plate, index) => {
      const line = summary.plateLines[index];
      const swatch = getSwatch(plate.swatchId);
      const count = line.count;
      const isActive = count > 0;
      const exTaxDisplay =
        store.taxMode === 'included' && typeof plate.exTaxPrice === 'number'
          ? `税抜 ${formatYen(plate.exTaxPrice)}`
          : store.taxMode === 'excluded' || isLegacyHama
            ? `税抜`
            : '';

      const subtotalBadge = isActive
        ? `<span class="plate-subtotal tabular-nums">小計 ${formatYen(line.lineTotal)}</span>`
        : '';

      return `
        <article class="plate-card ${isActive ? 'is-active' : ''}" data-plate-id="${escapeHtml(plate.id)}">
          <div class="plate-icon-wrap">
            ${createPlateMedallionSvg(swatch, Boolean(plate.isPremium))}
          </div>
          <div class="plate-info">
            <span class="plate-price tabular-nums">${formatYen(line.unitPrice)}</span>
            ${exTaxDisplay ? `<span class="plate-price-sub tabular-nums">${escapeHtml(exTaxDisplay)}</span>` : ''}
            <span class="plate-label">${escapeHtml(line.label)}</span>
          </div>
          <div class="plate-meta">
            ${subtotalBadge}
            ${plate.examples ? `<span class="plate-examples">${escapeHtml(plate.examples)}</span>` : ''}
          </div>
          <div class="plate-stepper" aria-label="${escapeHtml(line.label)}の皿数操作">
            <button
              type="button"
              class="step-btn"
              data-action="plate-dec"
              data-plate-id="${escapeHtml(plate.id)}"
              aria-label="${escapeHtml(line.label)}を1皿減らす"
              ${count === 0 ? 'disabled' : ''}
            >−</button>
            <input
              type="number"
              class="plate-count-input tabular-nums"
              inputmode="numeric"
              min="0"
              max="999"
              value="${count}"
              data-action="plate-input"
              data-plate-id="${escapeHtml(plate.id)}"
              aria-label="${escapeHtml(line.label)}の皿数"
            />
            <button
              type="button"
              class="step-btn is-plus"
              data-action="plate-inc"
              data-plate-id="${escapeHtml(plate.id)}"
              aria-label="${escapeHtml(line.label)}を1皿増やす"
            >＋</button>
          </div>
        </article>
      `;
    })
    .join('');

  const formulaCard =
    store.taxMode === 'legacy-hama-2014' && summary.formulaNote
      ? `<div class="legacy-formula-card">計算式: ${escapeHtml(summary.formulaNote)}</div>`
      : '';

  return cards + formulaCard;
}

/**
 * Render the collapsible side items / custom entry section.
 * @param {StoreConfig} store
 * @param {import('../domain/calculator.mjs').OrderSummary} summary
 * @param {boolean} wasOpen
 * @returns {string}
 */
function renderSideSectionHtml(store, summary, wasOpen) {
  const presetChips =
    store.sidePresets.length > 0
      ? `
        <div class="side-preset-grid">
          ${store.sidePresets
            .map(
              (item) => `
                <button
                  type="button"
                  class="side-chip"
                  data-action="side-preset-add"
                  data-side-id="${escapeHtml(item.id)}"
                  data-side-name="${escapeHtml(item.name)}"
                  data-side-price="${item.price}"
                >
                  <span class="side-chip-name">＋ ${escapeHtml(item.name)}</span>
                  <span class="side-chip-price tabular-nums">${formatYen(item.price)}</span>
                </button>
              `,
            )
            .join('')}
        </div>
      `
      : '';

  const orderRows =
    summary.sideLines.length > 0
      ? `
        <ul class="side-order-list" aria-label="追加済みのサイド・その他">
          ${summary.sideLines
            .map(
              (item) => `
                <li class="side-order-row">
                  <div class="side-order-info">
                    <div class="side-order-name">${escapeHtml(item.name)}</div>
                    <div class="side-order-price tabular-nums">${formatYen(item.price)} × ${item.count}点 = ${formatYen(item.price * item.count)}</div>
                  </div>
                  <div class="mini-stepper">
                    <button type="button" class="mini-btn" data-action="side-dec" data-side-id="${escapeHtml(item.id)}" aria-label="${escapeHtml(item.name)}を1つ減らす">−</button>
                    <span class="tabular-nums" style="min-width:1.4em;text-align:center;font-weight:700;">${item.count}</span>
                    <button type="button" class="mini-btn" data-action="side-inc" data-side-id="${escapeHtml(item.id)}" aria-label="${escapeHtml(item.name)}を1つ増やす">＋</button>
                  </div>
                </li>
              `,
            )
            .join('')}
        </ul>
      `
      : '';

  const badgeText =
    summary.totalSideCount > 0
      ? `${summary.totalSideCount}点 / ${formatYen(summary.sideTotal)}`
      : '追加・自由入力';

  return `
    <details class="side-section" id="side-details" ${wasOpen || summary.totalSideCount > 0 ? 'open' : ''}>
      <summary class="side-summary">
        <span>サイド・その他</span>
        <span class="side-summary-meta">
          <span class="tabular-nums">${escapeHtml(badgeText)}</span>
          <svg class="chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>
        </span>
      </summary>
      <div class="side-body">
        ${presetChips}
        <form class="side-custom-form" id="side-custom-form" novalidate>
          <div class="field">
            <label for="side-name-input">品名（自由入力）</label>
            <input id="side-name-input" class="input" type="text" maxlength="40" placeholder="例: デザート・ビール" required />
          </div>
          <div class="field">
            <label for="side-price-input">単価（円）</label>
            <input id="side-price-input" class="input tabular-nums" type="number" inputmode="numeric" min="1" max="99999" placeholder="320" required />
          </div>
          <button type="submit" class="btn-secondary side-custom-submit">＋ 追加</button>
        </form>
        ${orderRows}
      </div>
    </details>
  `;
}

/**
 * Render the roasted hinoki counter summary card (desktop sticky rail).
 * @param {AppState} state
 * @param {import('../domain/calculator.mjs').OrderSummary} summary
 * @param {boolean} canUndo
 * @returns {string}
 */
function renderCounterSummaryHtml(state, summary, canUndo) {
  const budget = summary.budget;
  const presetBudgets = [2000, 3000, 5000];

  const budgetBarHtml = budget
    ? `
      <div class="budget-track" role="progressbar" aria-valuemin="0" aria-valuemax="${budget.budgetYen}" aria-valuenow="${summary.grandTotal}" aria-label="予算の消化状況">
        <div class="budget-fill ${budget.status === 'over' ? 'is-over' : budget.status === 'warning' ? 'is-warning' : ''}" style="width: ${Math.min(100, Math.round(budget.ratio * 100))}%;"></div>
      </div>
      <div class="budget-caption tabular-nums ${budget.status === 'over' ? 'is-over' : ''}">
        ${
          budget.remaining >= 0
            ? `あと ${formatYen(budget.remaining)}${budget.remainingCheapestPlates > 0 ? `（最安皿 約${budget.remainingCheapestPlates}皿分）` : ''}`
            : `予算を ${formatYen(Math.abs(budget.remaining))} オーバーしています`
        }
      </div>
    `
    : `<div class="budget-caption">予算を設定すると残額ゲージを表示します</div>`;

  const splitDetail =
    summary.split.splitCount > 1
      ? summary.split.remainder === 0
        ? `<div class="split-result tabular-nums">1人あたり ${formatYen(summary.split.perPersonFloor)}</div>`
        : `<div class="split-result tabular-nums">1人 ${formatYen(summary.split.perPersonFloor)}〜${formatYen(summary.split.perPersonCeil)} <span class="split-rem">（端数 ${formatYen(summary.split.remainder)}）</span></div>`
      : '';

  const store = getActiveStoreConfig(state);
  const taxBadge = `${store.taxRatePercent}%`;

  return `
    <div class="counter-card">
      <div class="counter-head">
        <span class="counter-title">お会計カウンター</span>
        <span class="counter-count-pill tabular-nums">
          計 ${summary.totalPlates}皿${summary.totalSideCount > 0 ? ` ＋${summary.totalSideCount}点` : ''}
        </span>
      </div>

      <div class="stack-stage" aria-live="polite">
        ${createPlateStackSvg(summary.plateLines)}
      </div>

      <div class="hero-total-block">
        <span class="hero-label">お会計合計（税込）</span>
        <div class="hero-total tabular-nums" id="desktop-grand-total">${formatYen(summary.grandTotal)}</div>
        <div class="tax-breakdown tabular-nums">
          <span>税抜 ${formatYen(summary.subtotalExTax)}</span>
          <span>消費税(${taxBadge}) ${formatYen(summary.taxAmount)}</span>
          ${summary.totalPlates > 0 ? `<span>平均 ${formatYen(summary.averagePerPlate)}/皿</span>` : ''}
        </div>
      </div>

      <div class="counter-tool">
        <div class="counter-tool-row">
          <span class="counter-tool-label">目標予算</span>
          <div class="budget-presets">
            ${presetBudgets
              .map(
                (yen) =>
                  `<button type="button" class="dark-chip tabular-nums" data-action="set-budget-preset" data-budget="${yen}" aria-pressed="${state.budgetYen === yen}">${yen.toLocaleString('ja-JP')}</button>`,
              )
              .join('')}
            <button type="button" class="dark-chip" data-action="set-budget-preset" data-budget="0" aria-pressed="${state.budgetYen === null}">なし</button>
          </div>
        </div>
        <div class="budget-input-wrap">
          <label for="budget-input" class="visually-hidden">予算（円）</label>
          <input id="budget-input" class="dark-input tabular-nums" type="number" inputmode="numeric" min="0" max="999999" step="100" value="${state.budgetYen ?? ''}" placeholder="金額入力" data-action="budget-input" />
          <span style="font-size:0.76rem;color:var(--text-counter-muted);">円</span>
        </div>
        ${budgetBarHtml}
      </div>

      <div class="counter-tool">
        <div class="counter-tool-row">
          <span class="counter-tool-label">割り勘</span>
          <div class="split-stepper">
            <button type="button" class="dark-step-btn" data-action="split-dec" aria-label="割り勘人数を1人減らす" ${state.splitCount <= 1 ? 'disabled' : ''}>−</button>
            <span class="tabular-nums" style="min-width:2.8em;text-align:center;font-weight:700;">${state.splitCount}人</span>
            <button type="button" class="dark-step-btn" data-action="split-inc" aria-label="割り勘人数を1人増やす" ${state.splitCount >= 20 ? 'disabled' : ''}>＋</button>
          </div>
        </div>
        ${splitDetail}
      </div>

      <button type="button" class="btn-primary" data-action="open-receipt" id="btn-desktop-receipt">
        伝票を見る・コピー
      </button>

      <div class="counter-secondary-row">
        <button type="button" class="btn-ghost-dark" data-action="undo" id="btn-desktop-undo" ${canUndo ? '' : 'disabled'}>
          1つ戻す
        </button>
        <button type="button" class="btn-ghost-dark" data-action="open-reset" id="btn-desktop-reset" ${summary.totalPlates === 0 && summary.totalSideCount === 0 ? 'disabled' : ''}>
          リセット
        </button>
      </div>
    </div>
  `;
}

/**
 * Render the entire interactive UI shell inside the page.
 * @param {AppState} state
 * @param {boolean} canUndo
 */
export function renderApp(state, canUndo) {
  const store = getActiveStoreConfig(state);
  const presetId = getActivePresetId(state);
  const activeOrder = state.ordersByPresetId[presetId] ?? { plateCounts: {}, sideItems: [] };
  const summary = calculateOrder(store, activeOrder.plateCounts, activeOrder.sideItems, {
    dayType: state.legacyHamaDayType,
    splitCount: state.splitCount,
    budgetYen: state.budgetYen,
  });

  // Sync theme attribute on documentElement
  document.documentElement.dataset.theme = state.theme;
  const themeBtn = document.getElementById('btn-theme-toggle');
  if (themeBtn) {
    themeBtn.setAttribute('aria-label', state.theme === 'dark' ? '昼モード（ライト）へ切り替え' : '夜モード（ダーク）へ切り替え');
    themeBtn.innerHTML =
      state.theme === 'dark'
        ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg><span class="icon-btn-label">昼モード</span>`
        : `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg><span class="icon-btn-label">夜モード</span>`;
  }

  // Sync tab selection states
  const tabs = document.querySelectorAll('.store-tab');
  for (const tab of tabs) {
    const isSelected = tab.getAttribute('data-tab') === state.activeTab;
    tab.setAttribute('aria-selected', String(isSelected));
    tab.setAttribute('tabindex', isSelected ? '0' : '-1');
  }

  // Preserve open state of side-details disclosure
  const prevDetails = document.getElementById('side-details');
  const sideWasOpen = prevDetails instanceof HTMLDetailsElement ? prevDetails.open : false;

  const mainPane = document.getElementById('main-pane');
  if (mainPane) {
    const taxBadgeLabel =
      store.taxMode === 'included'
        ? `税込${store.taxRatePercent}%`
        : store.taxMode === 'excluded'
          ? `税抜 → ${store.taxRatePercent}%課税`
          : '2014年原典・税8%';

    mainPane.innerHTML = `
      <section class="store-banner" aria-label="選択中の店舗設定">
        <div class="store-banner-head">
          <h2 class="store-name">${escapeHtml(store.name)}</h2>
          <span class="store-tax-badge">${escapeHtml(taxBadgeLabel)}</span>
        </div>
        <p class="store-subtitle">${escapeHtml(store.subtitle)}</p>
        ${renderSubcontrolsHtml(state, store)}
        <p class="store-note">${escapeHtml(store.note)}</p>
      </section>

      <section class="plate-section" aria-label="お皿の枚数カウンター">
        <div class="plate-section-head">
          <span class="section-label">お皿を選ぶ</span>
          <span class="section-hint tabular-nums">${store.plates.length}価格帯 / 計 ${summary.totalPlates}皿</span>
        </div>
        <div class="plate-list">
          ${renderPlateListHtml(state, store, summary)}
        </div>
      </section>

      ${renderSideSectionHtml(store, summary, sideWasOpen)}
    `;
  }

  // Desktop counter rail
  const summaryRail = document.getElementById('summary-rail');
  if (summaryRail) {
    summaryRail.innerHTML = renderCounterSummaryHtml(state, summary, canUndo);
  }

  // Mobile sticky dock
  const mobileDockMeta = document.getElementById('mobile-dock-meta');
  const mobileDockTotal = document.getElementById('mobile-dock-total');
  const mobileUndoBtn = document.getElementById('btn-mobile-undo');
  if (mobileDockMeta) {
    const splitTag =
      summary.split.splitCount > 1 ? ` ・ 1人 ${formatYen(summary.split.perPersonCeil)}` : '';
    mobileDockMeta.textContent = `計 ${summary.totalPlates}皿${summary.totalSideCount > 0 ? `＋${summary.totalSideCount}点` : ''}${splitTag}`;
  }
  if (mobileDockTotal) {
    mobileDockTotal.textContent = formatYen(summary.grandTotal);
  }
  if (mobileUndoBtn instanceof HTMLButtonElement) {
    mobileUndoBtn.disabled = !canUndo;
  }

  // Keep receipt dialog fresh if open
  const receiptDialog = document.getElementById('receipt-dialog');
  if (receiptDialog instanceof HTMLDialogElement && receiptDialog.open) {
    updateReceiptDialogContent(state, store, summary, canUndo);
  }

  return { store, summary };
}

/**
 * Update dynamic content inside the Receipt & Summary dialog (also holds mobile tools).
 * @param {AppState} state
 * @param {StoreConfig} store
 * @param {import('../domain/calculator.mjs').OrderSummary} summary
 * @param {boolean} canUndo
 */
export function updateReceiptDialogContent(state, store, summary, canUndo) {
  const receiptPaper = document.getElementById('receipt-paper');
  if (receiptPaper) {
    receiptPaper.textContent = formatReceiptText(store, summary);
  }

  const dialogStack = document.getElementById('receipt-stack-preview');
  if (dialogStack) {
    dialogStack.innerHTML = createPlateStackSvg(summary.plateLines);
  }

  const dialogBudgetInput = document.getElementById('dialog-budget-input');
  if (dialogBudgetInput instanceof HTMLInputElement && document.activeElement !== dialogBudgetInput) {
    dialogBudgetInput.value = state.budgetYen ? String(state.budgetYen) : '';
  }

  const dialogSplitLabel = document.getElementById('dialog-split-label');
  if (dialogSplitLabel) {
    dialogSplitLabel.textContent = `${state.splitCount}人`;
  }

  const dialogSplitDec = document.getElementById('dialog-split-dec');
  if (dialogSplitDec instanceof HTMLButtonElement) {
    dialogSplitDec.disabled = state.splitCount <= 1;
  }

  const dialogSplitInc = document.getElementById('dialog-split-inc');
  if (dialogSplitInc instanceof HTMLButtonElement) {
    dialogSplitInc.disabled = state.splitCount >= 20;
  }

  const dialogResetBtn = document.getElementById('btn-dialog-reset');
  if (dialogResetBtn instanceof HTMLButtonElement) {
    dialogResetBtn.disabled = summary.totalPlates === 0 && summary.totalSideCount === 0;
  }

  const dialogUndoBtn = document.getElementById('btn-dialog-undo');
  if (dialogUndoBtn instanceof HTMLButtonElement) {
    dialogUndoBtn.disabled = !canUndo;
  }
}

/**
 * Render editable plate rows inside the Custom Store Editor dialog.
 * @param {StoreConfig} draft
 */
export function renderCustomEditorRows(draft) {
  const container = document.getElementById('custom-editor-plates');
  if (!container) return;

  container.innerHTML = draft.plates
    .map(
      (plate, idx) => `
        <div class="editor-plate-row" data-editor-idx="${idx}">
          <div class="field">
            <label for="ed-label-${idx}">皿の名前</label>
            <input id="ed-label-${idx}" class="input" type="text" maxlength="24" data-ed-field="label" value="${escapeHtml(plate.label)}" required />
          </div>
          <div class="field">
            <label for="ed-price-${idx}">価格（円）</label>
            <input id="ed-price-${idx}" class="input tabular-nums" type="number" inputmode="numeric" min="1" max="99999" data-ed-field="price" value="${plate.price}" required />
          </div>
          <div class="field">
            <label for="ed-color-${idx}">釉薬カラー</label>
            <select id="ed-color-${idx}" class="input" data-ed-field="swatchId">
              ${CERAMIC_SWATCHES.map(
                (swatch) =>
                  `<option value="${swatch.id}" ${swatch.id === plate.swatchId ? 'selected' : ''}>${escapeHtml(swatch.name)}</option>`,
              ).join('')}
            </select>
          </div>
          <button
            type="button"
            class="mini-btn"
            style="height:40px;width:40px;"
            data-action="editor-remove-plate"
            data-editor-idx="${idx}"
            aria-label="${escapeHtml(plate.label)}を削除"
            ${draft.plates.length <= 1 ? 'disabled' : ''}
          >✕</button>
        </div>
      `,
    )
    .join('');

  const addBtn = document.getElementById('btn-editor-add-plate');
  if (addBtn instanceof HTMLButtonElement) {
    addBtn.disabled = draft.plates.length >= 12;
  }
}

export { STORE_PRESETS };
