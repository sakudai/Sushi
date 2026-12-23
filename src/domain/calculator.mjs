// @ts-check

/**
 * @typedef {import('../data/presets.mjs').StoreConfig} StoreConfig
 * @typedef {import('../data/presets.mjs').PlateTier} PlateTier
 */

/**
 * @typedef {Object} SideOrderItem
 * @property {string} id
 * @property {string} name
 * @property {number} price
 * @property {number} count
 */

/**
 * @typedef {Object} PlateLineSummary
 * @property {string} id
 * @property {string} label
 * @property {number} unitPrice
 * @property {number} count
 * @property {number} lineTotal
 * @property {string} swatchId
 * @property {boolean} isPremium
 */

/**
 * @typedef {Object} SplitSummary
 * @property {number} splitCount
 * @property {number} perPersonFloor
 * @property {number} perPersonCeil
 * @property {number} remainder
 */

/**
 * @typedef {Object} BudgetSummary
 * @property {number} budgetYen
 * @property {number} remaining
 * @property {number} ratio
 * @property {'ok' | 'warning' | 'over'} status
 * @property {number} remainingCheapestPlates
 */

/**
 * @typedef {Object} OrderSummary
 * @property {number} totalPlates
 * @property {number} totalSideCount
 * @property {PlateLineSummary[]} plateLines
 * @property {SideOrderItem[]} sideLines
 * @property {number} sideTotal
 * @property {number} subtotalExTax
 * @property {number} taxAmount
 * @property {number} grandTotal
 * @property {number} averagePerPlate
 * @property {SplitSummary} split
 * @property {BudgetSummary | null} budget
 * @property {string | null} formulaNote
 */

/**
 * @typedef {Object} CalculateOptions
 * @property {'weekday' | 'holiday'=} dayType
 * @property {number=} splitCount
 * @property {number | null=} budgetYen
 */

const yenFormatter = new Intl.NumberFormat('ja-JP');

/**
 * Format an integer yen value with JPY symbol and grouping commas.
 * @param {number} amount
 * @returns {string}
 */
export function formatYen(amount) {
  const safe = Number.isFinite(amount) ? Math.trunc(amount) : 0;
  if (safe < 0) {
    return `-¥${yenFormatter.format(Math.abs(safe))}`;
  }
  return `¥${yenFormatter.format(safe)}`;
}

/**
 * Clamp a non-negative integer count.
 * @param {unknown} value
 * @returns {number}
 */
export function toNonNegativeInt(value) {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) return 0;
  return Math.floor(num);
}

/**
 * Clamp split count to a practical 1..20 range.
 * @param {unknown} value
 * @returns {number}
 */
export function clampSplitCount(value) {
  const num = Math.floor(Number(value));
  if (!Number.isFinite(num) || num < 1) return 1;
  return Math.min(20, num);
}

/**
 * Compute integer tax-included breakdown without floating-point drift.
 * @param {number} grossTotal
 * @param {number} taxRatePercent
 * @returns {{ subtotalExTax: number, taxAmount: number }}
 */
export function splitTaxIncluded(grossTotal, taxRatePercent) {
  const rate = Math.max(0, Math.floor(taxRatePercent));
  if (rate === 0 || grossTotal <= 0) {
    return { subtotalExTax: Math.max(0, grossTotal), taxAmount: 0 };
  }
  const taxAmount = Math.floor((grossTotal * rate) / (100 + rate));
  return {
    subtotalExTax: grossTotal - taxAmount,
    taxAmount,
  };
}

/**
 * Pure calculation engine for sushi plate counts, sides, tax, bill splitting, and budget.
 * @param {StoreConfig} store
 * @param {Record<string, number>} plateCounts
 * @param {SideOrderItem[]} sideItems
 * @param {CalculateOptions=} options
 * @returns {OrderSummary}
 */
export function calculateOrder(store, plateCounts, sideItems = [], options = {}) {
  const dayType = options.dayType === 'holiday' ? 'holiday' : 'weekday';
  const splitCount = clampSplitCount(options.splitCount ?? 1);
  const rawBudget = options.budgetYen;
  const budgetYen =
    typeof rawBudget === 'number' && Number.isFinite(rawBudget) && rawBudget > 0
      ? Math.floor(rawBudget)
      : null;

  const isLegacyHama = store.taxMode === 'legacy-hama-2014';

  /** @type {PlateLineSummary[]} */
  const plateLines = store.plates.map((plate) => {
    const count = toNonNegativeInt(plateCounts?.[plate.id]);
    const unitPrice =
      isLegacyHama && dayType === 'holiday'
        ? (plate.holidayPrice ?? 100)
        : Math.max(0, Math.floor(plate.price));
    return {
      id: plate.id,
      label: isLegacyHama
        ? dayType === 'holiday'
          ? '一皿（休日・税抜）'
          : '一皿（平日・税抜）'
        : plate.label,
      unitPrice,
      count,
      lineTotal: count * unitPrice,
      swatchId: plate.swatchId,
      isPremium: Boolean(plate.isPremium),
    };
  });

  const sideLines = (sideItems ?? [])
    .map((item) => ({
      id: String(item.id),
      name: String(item.name),
      price: Math.max(0, Math.floor(Number(item.price) || 0)),
      count: toNonNegativeInt(item.count),
    }))
    .filter((item) => item.count > 0 && item.price >= 0);

  const totalPlates = plateLines.reduce((sum, line) => sum + line.count, 0);
  const totalSideCount = sideLines.reduce((sum, item) => sum + item.count, 0);
  const plateRawTotal = plateLines.reduce((sum, line) => sum + line.lineTotal, 0);
  const sideTotal = sideLines.reduce((sum, item) => sum + item.price * item.count, 0);

  let subtotalExTax = 0;
  let taxAmount = 0;
  let grandTotal = 0;
  /** @type {string | null} */
  let formulaNote = null;

  const taxRate = Math.max(0, Number(store.taxRatePercent) || 0);

  if (store.taxMode === 'legacy-hama-2014') {
    const unitExTax = dayType === 'holiday' ? 100 : 90;
    // Exact IEEE-754 parity with `legacy/はまとん計算機.c`:
    //   total = b * normal * 1.08;  (assigned to int => truncation toward zero)
    const plateTotalWithTax = Math.trunc(totalPlates * unitExTax * 1.08);
    const sideSplit = splitTaxIncluded(sideTotal, taxRate);
    grandTotal = plateTotalWithTax + sideTotal;
    subtotalExTax = totalPlates * unitExTax + sideSplit.subtotalExTax;
    taxAmount = grandTotal - subtotalExTax;
    formulaNote = `${totalPlates}皿 × ¥${unitExTax} × 1.08 = ¥${yenFormatter.format(plateTotalWithTax)}（小数点以下切り捨て）`;
  } else if (store.taxMode === 'excluded') {
    subtotalExTax = plateRawTotal + sideTotal;
    taxAmount = Math.floor((subtotalExTax * Math.floor(taxRate)) / 100);
    grandTotal = subtotalExTax + taxAmount;
    formulaNote = `税抜小計 ${formatYen(subtotalExTax)} + 消費税${taxRate}%（端数切り捨て）`;
  } else {
    grandTotal = plateRawTotal + sideTotal;
    const split = splitTaxIncluded(grandTotal, taxRate);
    subtotalExTax = split.subtotalExTax;
    taxAmount = split.taxAmount;
  }

  const averagePerPlate = totalPlates > 0 ? Math.round(grandTotal / totalPlates) : 0;

  const perPersonFloor = Math.floor(grandTotal / splitCount);
  const perPersonCeil = Math.ceil(grandTotal / splitCount);
  const remainder = grandTotal - perPersonFloor * splitCount;

  /** @type {BudgetSummary | null} */
  let budget = null;
  if (budgetYen !== null) {
    const remaining = budgetYen - grandTotal;
    const ratio = grandTotal / budgetYen;
    /** @type {'ok' | 'warning' | 'over'} */
    const status = ratio > 1 ? 'over' : ratio >= 0.85 ? 'warning' : 'ok';

    const cheapestEffectivePlate = store.plates.reduce((min, plate) => {
      const rawUnit =
        isLegacyHama && dayType === 'holiday' ? (plate.holidayPrice ?? 100) : plate.price;
      const effective =
        store.taxMode === 'excluded'
          ? Math.ceil((rawUnit * (100 + taxRate)) / 100)
          : store.taxMode === 'legacy-hama-2014'
            ? Math.ceil(rawUnit * 1.08)
            : rawUnit;
      return effective > 0 && effective < min ? effective : min;
    }, Number.POSITIVE_INFINITY);

    const remainingCheapestPlates =
      remaining >= 0 && Number.isFinite(cheapestEffectivePlate) && cheapestEffectivePlate > 0
        ? Math.floor(remaining / cheapestEffectivePlate)
        : 0;

    budget = {
      budgetYen,
      remaining,
      ratio,
      status,
      remainingCheapestPlates,
    };
  }

  return {
    totalPlates,
    totalSideCount,
    plateLines,
    sideLines,
    sideTotal,
    subtotalExTax,
    taxAmount,
    grandTotal,
    averagePerPlate,
    split: {
      splitCount,
      perPersonFloor,
      perPersonCeil,
      remainder,
    },
    budget,
    formulaNote,
  };
}

/**
 * Format a clean copy-friendly Japanese receipt summary text.
 * @param {StoreConfig} store
 * @param {OrderSummary} summary
 * @param {Date=} date
 * @returns {string}
 */
export function formatReceiptText(store, summary, date = new Date()) {
  const dateLabel = new Intl.DateTimeFormat('ja-JP', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);

  const lines = [
    `【はまとん計算機 お会計伝票】`,
    `店舗: ${store.name}`,
    `日時: ${dateLabel}`,
    `------------------------`,
  ];

  const activePlates = summary.plateLines.filter((line) => line.count > 0);
  if (activePlates.length === 0 && summary.sideLines.length === 0) {
    lines.push('（まだお皿が記録されていません）');
  } else {
    for (const line of activePlates) {
      const unitSuffix = store.taxMode === 'included' ? '' : '（税抜）';
      lines.push(
        `${line.label} ${formatYen(line.unitPrice)}${unitSuffix} × ${line.count}皿 = ${formatYen(line.lineTotal)}`,
      );
    }
    if (summary.sideLines.length > 0) {
      lines.push('--- サイド・その他 ---');
      for (const side of summary.sideLines) {
        lines.push(
          `${side.name} ${formatYen(side.price)} × ${side.count}点 = ${formatYen(side.price * side.count)}`,
        );
      }
    }
  }

  lines.push(`------------------------`);
  lines.push(
    `合計皿数: ${summary.totalPlates}皿` +
      (summary.totalSideCount > 0 ? `（＋サイド${summary.totalSideCount}点）` : ''),
  );
  lines.push(`税抜小計: ${formatYen(summary.subtotalExTax)}`);
  lines.push(`消費税（${store.taxRatePercent}%）: ${formatYen(summary.taxAmount)}`);
  lines.push(`お会計（税込）: ${formatYen(summary.grandTotal)}`);

  if (summary.totalPlates > 0) {
    lines.push(`1皿あたり平均: ${formatYen(summary.averagePerPlate)}`);
  }

  if (summary.split.splitCount > 1) {
    if (summary.split.remainder === 0) {
      lines.push(
        `割り勘（${summary.split.splitCount}人）: 1人 ${formatYen(summary.split.perPersonFloor)}`,
      );
    } else {
      lines.push(
        `割り勘（${summary.split.splitCount}人）: 1人 ${formatYen(summary.split.perPersonFloor)}〜${formatYen(summary.split.perPersonCeil)}（端数 ${formatYen(summary.split.remainder)}）`,
      );
    }
  }

  if (summary.formulaNote) {
    lines.push(`計算メモ: ${summary.formulaNote}`);
  }

  return lines.join('\n');
}
