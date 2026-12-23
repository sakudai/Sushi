// @ts-check

/**
 * @typedef {import('../data/presets.mjs').CeramicSwatch} CeramicSwatch
 * @typedef {import('../domain/calculator.mjs').PlateLineSummary} PlateLineSummary
 */

import { getSwatch } from '../data/presets.mjs';

/**
 * Create a top-view ceramic sushi plate SVG medallion.
 * @param {CeramicSwatch} swatch
 * @param {boolean=} isPremium
 * @returns {string}
 */
export function createPlateMedallionSvg(swatch, isPremium = false) {
  const accentRing = isPremium
    ? `<circle cx="32" cy="32" r="26.5" fill="none" stroke="${swatch.rimAccent}" stroke-width="1.2" stroke-dasharray="3 2.5" opacity="0.9"/>`
    : `<circle cx="32" cy="32" r="21" fill="none" stroke="${swatch.rimAccent}" stroke-width="0.9" opacity="0.55"/>`;

  return `
<svg class="plate-svg" viewBox="0 0 64 64" width="52" height="52" aria-hidden="true">
  <circle cx="32" cy="33.5" r="29" fill="rgba(26, 18, 12, 0.12)"/>
  <circle cx="32" cy="31.5" r="29" fill="${swatch.rim}" stroke="${swatch.rimAccent}" stroke-width="1.6"/>
  <path d="M 11 26 A 22 22 0 0 1 43 10" fill="none" stroke="rgba(255,255,255,0.42)" stroke-width="2.2" stroke-linecap="round"/>
  <circle cx="32" cy="31.5" r="19.5" fill="${swatch.body}" stroke="rgba(34,28,24,0.08)" stroke-width="1"/>
  <circle cx="32" cy="31.5" r="14.5" fill="none" stroke="rgba(34,28,24,0.06)" stroke-width="0.8"/>
  ${accentRing}
  <ellipse cx="26" cy="25" rx="6" ry="2.2" transform="rotate(-24 26 25)" fill="rgba(255,255,255,0.55)"/>
</svg>`.trim();
}

/**
 * Create a live side-view stacked ceramic plate tower ("積み皿タワー") SVG.
 * Groups plates into neat columns of up to 10 plates each, matching actual glaze colors.
 * @param {PlateLineSummary[]} plateLines
 * @returns {string}
 */
export function createPlateStackSvg(plateLines) {
  /** @type {Array<{ swatch: CeramicSwatch, isPremium: boolean }>} */
  const expanded = [];
  for (const line of plateLines) {
    const swatch = getSwatch(line.swatchId);
    for (let i = 0; i < line.count; i += 1) {
      expanded.push({ swatch, isPremium: line.isPremium });
    }
  }

  if (expanded.length === 0) {
    return `<div class="stack-empty">お皿の「＋」を押すと<br>ここに陶器のお皿が積み上がります</div>`;
  }

  const MAX_VISIBLE = 50;
  const visible = expanded.slice(0, MAX_VISIBLE);
  const overflowCount = expanded.length - visible.length;

  const perColumn = 10;
  const columnCount = Math.ceil(visible.length / perColumn);
  const plateW = 48;
  const gapX = 10;
  const sidePad = 14;
  const stepY = 7.2;
  const maxRows = Math.min(perColumn, visible.length);

  const width = Math.max(160, sidePad * 2 + columnCount * plateW + (columnCount - 1) * gapX);
  const baseY = 14 + maxRows * stepY + 12;
  const height = baseY + 10;

  /** @type {string[]} */
  const parts = [];

  // Subtle roasted counter shelf line
  parts.push(
    `<rect x="6" y="${baseY}" width="${width - 12}" height="3" rx="1.5" fill="rgba(223,190,116,0.34)"/>`,
  );

  // Center columns nicely inside viewBox
  const contentWidth = columnCount * plateW + (columnCount - 1) * gapX;
  const startX = (width - contentWidth) / 2;

  for (let i = 0; i < visible.length; i += 1) {
    const col = Math.floor(i / perColumn);
    const row = i % perColumn;
    const x = startX + col * (plateW + gapX);
    const y = baseY - 6 - row * stepY;
    const { swatch, isPremium } = visible[i];

    parts.push(`
      <g class="stack-plate-item">
        <path d="M ${x + 4} ${y + 3} L ${x + plateW - 4} ${y + 3} L ${x + plateW - 1} ${y} L ${x + 1} ${y} Z" fill="${swatch.body}" opacity="0.88"/>
        <ellipse cx="${x + plateW / 2}" cy="${y}" rx="${plateW / 2}" ry="4.1" fill="${swatch.rim}" stroke="${swatch.rimAccent}" stroke-width="${isPremium ? '1.3' : '0.9'}"/>
        <ellipse cx="${x + plateW / 2}" cy="${y - 0.6}" rx="${plateW / 2 - 7}" ry="1.9" fill="${swatch.body}" opacity="0.72"/>
        <path d="M ${x + 7} ${y - 0.2} Q ${x + plateW / 2} ${y - 3.6} ${x + plateW - 14} ${y - 1.2}" fill="none" stroke="rgba(255,255,255,0.4)" stroke-width="0.9" stroke-linecap="round"/>
      </g>
    `);
  }

  // Column count badges (every full stack of 10 or top column)
  for (let col = 0; col < columnCount; col += 1) {
    const colPlates = Math.min(perColumn, visible.length - col * perColumn);
    const cx = startX + col * (plateW + gapX) + plateW / 2;
    const cy = baseY - 6 - colPlates * stepY - 4;
    parts.push(
      `<text x="${cx}" y="${Math.max(10, cy)}" text-anchor="middle" fill="#cabca8" font-size="9.5" font-weight="600" font-family="ui-monospace, monospace">${colPlates}</text>`,
    );
  }

  const overflowHtml =
    overflowCount > 0
      ? `<div style="font-size:0.72rem;color:#dfbe74;margin-top:2px;" class="tabular-nums">＋ 他 ${overflowCount} 皿</div>`
      : '';

  return `
    <svg class="stack-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="積み上がったお皿 ${expanded.length} 皿">
      ${parts.join('')}
    </svg>
    ${overflowHtml}
  `.trim();
}
