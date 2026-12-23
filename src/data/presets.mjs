// @ts-check

/**
 * @typedef {Object} CeramicSwatch
 * @property {string} id
 * @property {string} name
 * @property {string} rim
 * @property {string} rimAccent
 * @property {string} body
 * @property {string} textOnRim
 */

/**
 * @typedef {Object} PlateTier
 * @property {string} id
 * @property {string} label
 * @property {number} price
 * @property {number=} exTaxPrice
 * @property {number=} holidayPrice
 * @property {string} swatchId
 * @property {string=} examples
 * @property {boolean=} isPremium
 */

/**
 * @typedef {Object} SideItemPreset
 * @property {string} id
 * @property {string} name
 * @property {number} price
 */

/**
 * @typedef {'included' | 'excluded' | 'legacy-hama-2014'} TaxMode
 */

/**
 * @typedef {Object} StoreConfig
 * @property {string} id
 * @property {string} name
 * @property {string} shortName
 * @property {string} subtitle
 * @property {TaxMode} taxMode
 * @property {number} taxRatePercent
 * @property {string} note
 * @property {PlateTier[]} plates
 * @property {SideItemPreset[]} sidePresets
 */

/** @type {readonly CeramicSwatch[]} */
export const CERAMIC_SWATCHES = Object.freeze([
  {
    id: 'hakuji',
    name: '白磁',
    rim: '#EAE3D5',
    rimAccent: '#6E8498',
    body: '#FAF7F1',
    textOnRim: '#323A42',
  },
  {
    id: 'asagi',
    name: '浅葱',
    rim: '#7EA8A4',
    rimAccent: '#496F6C',
    body: '#F5F7F5',
    textOnRim: '#1E3130',
  },
  {
    id: 'yamabuki',
    name: '山吹',
    rim: '#D49B38',
    rimAccent: '#996B18',
    body: '#FAF5EC',
    textOnRim: '#3A280A',
  },
  {
    id: 'matcha',
    name: '抹茶',
    rim: '#6E8B5B',
    rimAccent: '#435B35',
    body: '#F6F7F2',
    textOnRim: '#FFFFFF',
  },
  {
    id: 'ai',
    name: '藍',
    rim: '#385778',
    rimAccent: '#1F354D',
    body: '#F3F5F8',
    textOnRim: '#FFFFFF',
  },
  {
    id: 'shu',
    name: '朱赤',
    rim: '#C84630',
    rimAccent: '#8C2A1A',
    body: '#FBF4F1',
    textOnRim: '#FFFFFF',
  },
  {
    id: 'enji',
    name: '臙脂',
    rim: '#8F2D3B',
    rimAccent: '#5D1924',
    body: '#FAF2F3',
    textOnRim: '#FFFFFF',
  },
  {
    id: 'shikon',
    name: '紫紺',
    rim: '#4E3E68',
    rimAccent: '#302446',
    body: '#F5F3F8',
    textOnRim: '#FFFFFF',
  },
  {
    id: 'kuro',
    name: '黒漆',
    rim: '#282422',
    rimAccent: '#C8A862',
    body: '#F4F1EC',
    textOnRim: '#F5EFE4',
  },
  {
    id: 'kin',
    name: '金彩',
    rim: '#C9A44C',
    rimAccent: '#7D5E18',
    body: '#FAF6EB',
    textOnRim: '#312408',
  },
]);

/** @type {Readonly<Record<string, CeramicSwatch>>} */
export const SWATCH_BY_ID = Object.freeze(
  Object.fromEntries(CERAMIC_SWATCHES.map((swatch) => [swatch.id, swatch])),
);

/**
 * Retrieve a swatch safely with fallback to ivory porcelain.
 * @param {string} swatchId
 * @returns {CeramicSwatch}
 */
export function getSwatch(swatchId) {
  return SWATCH_BY_ID[swatchId] ?? CERAMIC_SWATCHES[0];
}

/** @type {Readonly<Record<string, StoreConfig>>} */
export const STORE_PRESETS = Object.freeze({
  'hama-2026': {
    id: 'hama-2026',
    name: 'はま寿司（2026・税込10%）',
    shortName: 'はま寿司',
    subtitle: '標準店舗メニュー参考（税込10%）',
    taxMode: 'included',
    taxRatePercent: 10,
    note: '※ 都市型店舗や一部店舗・フェア商品では価格が異なる場合があります。皿の色は計算しやすいよう価格帯別に配色しています。',
    plates: [
      {
        id: 'hama-110',
        label: '白皿',
        price: 110,
        exTaxPrice: 100,
        swatchId: 'hakuji',
        examples: 'サーモン・えび・玉子・まぐろたたき軍艦',
      },
      {
        id: 'hama-132',
        label: '藍皿',
        price: 132,
        exTaxPrice: 120,
        swatchId: 'ai',
        examples: 'まぐろ・特製漬けまぐろ・生えび・煮あなご',
      },
      {
        id: 'hama-176',
        label: '朱皿',
        price: 176,
        exTaxPrice: 160,
        swatchId: 'shu',
        examples: '厳選中とろ・活〆ぶり・ほたて・三種盛り',
      },
      {
        id: 'hama-231',
        label: '黒皿',
        price: 231,
        exTaxPrice: 210,
        swatchId: 'kuro',
        examples: 'サーモン三種・数の子・とろいくら',
        isPremium: true,
      },
      {
        id: 'hama-319',
        label: '金皿',
        price: 319,
        exTaxPrice: 290,
        swatchId: 'kin',
        examples: '至福の一貫（いくら・生本ずわいがに・とろ三種）',
        isPremium: true,
      },
    ],
    sidePresets: [
      { id: 'hama-side-aosa', name: 'あおさみそ汁', price: 143 },
      { id: 'hama-side-chawanmushi', name: '特製茶碗蒸し', price: 209 },
      { id: 'hama-side-asari', name: 'あさりみそ汁', price: 242 },
      { id: 'hama-side-udon', name: 'かけうどん', price: 242 },
      { id: 'hama-side-potato', name: 'カリカリポテト', price: 297 },
      { id: 'hama-side-ramen', name: '濃厚味噌ラーメン', price: 429 },
    ],
  },

  'toriton-hokkaido-2026': {
    id: 'toriton-hokkaido-2026',
    name: 'トリトン 北海道エリア（2026・税込10%）',
    shortName: 'トリトン（北海道）',
    subtitle: '公式グランドメニュー参考（税込10%）',
    taxMode: 'included',
    taxRatePercent: 10,
    note: '※ 北海道エリア公式メニューの価格帯（税込10%）。実際の店舗の皿色と異なる場合はカスタムへ複製して調整できます。',
    plates: [
      {
        id: 'tori-hk-143',
        label: '白皿',
        price: 143,
        exTaxPrice: 130,
        swatchId: 'hakuji',
        examples: '玉子・いなり・納豆巻・マヨコーン',
      },
      {
        id: 'tori-hk-198',
        label: '浅葱皿',
        price: 198,
        exTaxPrice: 180,
        swatchId: 'asagi',
        examples: 'トビッ子・えびマヨ・いももち',
      },
      {
        id: 'tori-hk-253',
        label: '山吹皿',
        price: 253,
        exTaxPrice: 230,
        swatchId: 'yamabuki',
        examples: 'サーモン・甘えび・鉄火巻',
      },
      {
        id: 'tori-hk-297',
        label: '抹茶皿',
        price: 297,
        exTaxPrice: 270,
        swatchId: 'matcha',
        examples: '天然まぐろ・〆さば・ほたて（一貫）・茶碗蒸し',
      },
      {
        id: 'tori-hk-352',
        label: '藍皿',
        price: 352,
        exTaxPrice: 320,
        swatchId: 'ai',
        examples: '真いか・えんがわ・活〆真だい・煮穴子',
      },
      {
        id: 'tori-hk-396',
        label: '臙脂皿',
        price: 396,
        exTaxPrice: 360,
        swatchId: 'enji',
        examples: '生サーモン・天然数の子・炙りえんがわ',
      },
      {
        id: 'tori-hk-484',
        label: '黒皿',
        price: 484,
        exTaxPrice: 440,
        swatchId: 'kuro',
        examples: 'ボイルほっき・ニクソンロール・とろたく巻',
        isPremium: true,
      },
      {
        id: 'tori-hk-594',
        label: '金皿',
        price: 594,
        exTaxPrice: 540,
        swatchId: 'kin',
        examples: '炙り焼き天然大穴子・生ビール中',
        isPremium: true,
      },
    ],
    sidePresets: [
      { id: 'tori-hk-side-imomochi', name: 'いももち', price: 198 },
      { id: 'tori-hk-side-chawan', name: '茶碗蒸し', price: 297 },
      { id: 'tori-hk-side-karaage', name: '鶏から揚げ', price: 352 },
      { id: 'tori-hk-side-geso', name: 'げそあげ', price: 484 },
      { id: 'tori-hk-side-beer', name: '生ビール中', price: 594 },
    ],
  },

  'toriton-tokyo-2026': {
    id: 'toriton-tokyo-2026',
    name: 'トリトン 東京エリア（2026・税込10%）',
    shortName: 'トリトン（東京）',
    subtitle: '公式グランドメニュー参考（税込10%）',
    taxMode: 'included',
    taxRatePercent: 10,
    note: '※ 東京エリア公式メニューの価格帯（税込10%・時価商品を除く）。',
    plates: [
      {
        id: 'tori-tk-143',
        label: '白皿',
        price: 143,
        exTaxPrice: 130,
        swatchId: 'hakuji',
        examples: 'たまご・ハンバーグ・いなり・納豆巻',
      },
      {
        id: 'tori-tk-198',
        label: '浅葱皿',
        price: 198,
        exTaxPrice: 180,
        swatchId: 'asagi',
        examples: 'トビッ子・えびマヨ・さばじそ巻',
      },
      {
        id: 'tori-tk-286',
        label: '山吹皿',
        price: 286,
        exTaxPrice: 260,
        swatchId: 'yamabuki',
        examples: '蒸しえび・まぐろたたき・鉄火巻',
      },
      {
        id: 'tori-tk-341',
        label: '抹茶皿',
        price: 341,
        exTaxPrice: 310,
        swatchId: 'matcha',
        examples: '天然まぐろ・サーモン・〆さば・生ほっき',
      },
      {
        id: 'tori-tk-396',
        label: '藍皿',
        price: 396,
        exTaxPrice: 360,
        swatchId: 'ai',
        examples: '本ずわいがに・えんがわ・生ほたて・かにみそ',
      },
      {
        id: 'tori-tk-451',
        label: '臙脂皿',
        price: 451,
        exTaxPrice: 410,
        swatchId: 'enji',
        examples: '天然煮穴子・活〆真だい・生サーモン・活あわび',
      },
      {
        id: 'tori-tk-495',
        label: '紫紺皿',
        price: 495,
        exTaxPrice: 450,
        swatchId: 'shikon',
        examples: '平目昆布〆・ニクソンロール・とろたく巻',
      },
      {
        id: 'tori-tk-594',
        label: '黒皿',
        price: 594,
        exTaxPrice: 540,
        swatchId: 'kuro',
        examples: '冷酒（国士無双）・ジョッキビール・ハイボール',
        isPremium: true,
      },
      {
        id: 'tori-tk-693',
        label: '金皿',
        price: 693,
        exTaxPrice: 630,
        swatchId: 'kin',
        examples: '炙り焼き天然大穴子（一貫）・瓶ビール',
        isPremium: true,
      },
      {
        id: 'tori-tk-1089',
        label: '特選皿',
        price: 1089,
        exTaxPrice: 990,
        swatchId: 'enji',
        examples: '冷酒（千歳鶴 300ml）など特選',
        isPremium: true,
      },
    ],
    sidePresets: [
      { id: 'tori-tk-side-imomochi', name: 'イモモチ', price: 198 },
      { id: 'tori-tk-side-chawan', name: '自家製茶碗蒸し', price: 341 },
      { id: 'tori-tk-side-geso', name: 'イカげそ揚げ', price: 495 },
      { id: 'tori-tk-side-beer', name: 'ジョッキビール', price: 594 },
    ],
  },

  'legacy-hama-2014': {
    id: 'legacy-hama-2014',
    name: '2014 はま寿司（原典C再現・税8%）',
    shortName: '2014 はま寿司',
    subtitle: '2014年5月作成 はまとん計算機.c 再現モード',
    taxMode: 'legacy-hama-2014',
    taxRatePercent: 8,
    note: '※ 原典Cコードの式 (int)(皿数 * 単価 * 1.08) をそのまま再現しています（平日90円 / 休日100円・税8%切り捨て）。',
    plates: [
      {
        id: 'legacy-hama-plate',
        label: '一皿（平日90円 / 休日100円・税抜）',
        price: 90,
        exTaxPrice: 90,
        holidayPrice: 100,
        swatchId: 'hakuji',
        examples: '2014年当時の通常皿（合計に1.08を掛けて切り捨て）',
      },
    ],
    sidePresets: [],
  },

  'legacy-toriton-2014': {
    id: 'legacy-toriton-2014',
    name: '2014 トリトン（原典C再現・税込8%）',
    shortName: '2014 トリトン',
    subtitle: '2014年5月作成 はまとん計算機.c の6価格帯',
    taxMode: 'included',
    taxRatePercent: 8,
    note: '※ 原典Cコードに定義された6種の税込価格（m1〜m6: 130 / 140 / 194 / 246 / 339 / 442円）をそのまま再現しています。',
    plates: [
      {
        id: 'legacy-tori-m1',
        label: 'm1皿（2014年）',
        price: 130,
        swatchId: 'hakuji',
        examples: '原典: int m1 = 130;',
      },
      {
        id: 'legacy-tori-m2',
        label: 'm2皿（2014年）',
        price: 140,
        swatchId: 'asagi',
        examples: '原典: int m2 = 140;',
      },
      {
        id: 'legacy-tori-m3',
        label: 'm3皿（2014年）',
        price: 194,
        swatchId: 'yamabuki',
        examples: '原典: int m3 = 194;',
      },
      {
        id: 'legacy-tori-m4',
        label: 'm4皿（2014年）',
        price: 246,
        swatchId: 'matcha',
        examples: '原典: int m4 = 246;',
      },
      {
        id: 'legacy-tori-m5',
        label: 'm5皿（2014年）',
        price: 339,
        swatchId: 'enji',
        examples: '原典: int m5 = 339;',
      },
      {
        id: 'legacy-tori-m6',
        label: 'm6皿（2014年）',
        price: 442,
        swatchId: 'kuro',
        examples: '原典: int m6 = 442;',
        isPremium: true,
      },
    ],
    sidePresets: [],
  },
});

/**
 * Default editable custom store configuration.
 * @returns {StoreConfig}
 */
export function createDefaultCustomStore() {
  return {
    id: 'custom',
    name: 'マイ回転寿司（カスタム）',
    shortName: 'カスタム',
    subtitle: 'お好みの店舗・皿価格に自由に編集できます',
    taxMode: 'included',
    taxRatePercent: 10,
    note: '※ 編集内容はブラウザの localStorage に自動保存されます。',
    plates: [
      { id: 'custom-1', label: '白皿', price: 120, swatchId: 'hakuji', examples: '定番ネタ' },
      { id: 'custom-2', label: '浅葱皿', price: 180, swatchId: 'asagi', examples: '中堅ネタ' },
      { id: 'custom-3', label: '山吹皿', price: 240, swatchId: 'yamabuki', examples: 'おすすめ' },
      { id: 'custom-4', label: '臙脂皿', price: 320, swatchId: 'enji', examples: '上ネタ' },
      { id: 'custom-5', label: '黒皿', price: 450, swatchId: 'kuro', examples: '特選・一貫', isPremium: true },
    ],
    sidePresets: [
      { id: 'custom-side-1', name: 'みそ汁', price: 160 },
      { id: 'custom-side-2', name: '茶碗蒸し', price: 250 },
    ],
  };
}

/**
 * Deep clone a store preset into an editable custom store configuration.
 * @param {StoreConfig} preset
 * @returns {StoreConfig}
 */
export function clonePresetToCustom(preset) {
  const isLegacyHama = preset.taxMode === 'legacy-hama-2014';
  return {
    id: 'custom',
    name: `${preset.shortName}（カスタム複製）`,
    shortName: 'カスタム',
    subtitle: `${preset.name} をベースに編集`,
    taxMode: isLegacyHama ? 'excluded' : preset.taxMode,
    taxRatePercent: preset.taxRatePercent,
    note: '※ プリセットから複製した設定です。自由に皿・価格を編集できます。',
    plates: preset.plates.map((plate, index) => ({
      id: `custom-${index + 1}-${Date.now().toString(36)}`,
      label: isLegacyHama ? '通常皿（平日基準）' : plate.label,
      price: plate.price,
      swatchId: plate.swatchId,
      examples: plate.examples ?? '',
      isPremium: Boolean(plate.isPremium),
    })),
    sidePresets: preset.sidePresets.map((item, index) => ({
      id: `custom-side-${index + 1}-${Date.now().toString(36)}`,
      name: item.name,
      price: item.price,
    })),
  };
}

/**
 * Faithful UTF-8 transcription of the original May 2014 C program (`legacy/はまとん計算機.c`).
 */
export const ORIGINAL_C_SOURCE_UTF8 = `/*はま寿司＆トリトン用*/
#include<stdio.h>
main(void)
{
\tint s;
\twhile(1){
\tprintf("はま寿司なら1を、トリトンなら0を入力してください：");
\tscanf("%d",&s);
\t
\t\tif(s==1){/*はま寿司の場合*/
\t\tint holiday,normal,a,b,total;
\t\tdouble tax;
\t\tholiday=100;
\t\tnormal=90;
\t\ttax=1.08;
\t\t\twhile(1){
\t\tprintf("平日なら1を、休日なら0を入力してください：");
\t\tscanf("%d",&a);
\t\t\t\tif(a==0 || a==1){
\t\t\t\tprintf("皿数を入力してください：");
\t\t\t\tscanf("%d",&b);

\t\t\t\tif(a==1){total=b*normal*tax;}else{total=b*holiday*tax;}
\t\t\t\t\tbreak;
\t\t\t\t}
\t

\telse{printf("無効な数値です\\n");}
\t\t}
\tprintf("合計金額は%d円です",total);
\tbreak;
\t}
\t
\telse if(s==0){/*トリトンの場合*/
\t\tint m1,m2,m3,m4,m5,m6,a,b,c,d,e,f,g;
\tm1=130;\tm2=140;\tm3=194;
\tm4=246;\tm5=339;\tm6=442;
\tprintf("%d円の皿数を入力してください：",m1);
\tscanf("%d",&a);
\tprintf("%d円の皿数を入力してください：",m2);
\tscanf("%d",&b);
\tprintf("%d円の皿数を入力してください：",m3);
\tscanf("%d",&c);
\tprintf("%d円の皿数を入力してください：",m4);
\tscanf("%d",&d);
\tprintf("%d円の皿数を入力してください：",m5);
\tscanf("%d",&e);
\tprintf("%d円の皿数を入力してください：",m6);
\tscanf("%d",&f);

\tg=a*m1+b*m2+c*m3+d*m4+e*m5+f*m6;
\tprintf("合計金額は%d円です：",g);
\tbreak;
\t}
\telse{
\t\t/*有効な数値かチェック*/
\t\tprintf("無効な数値です\\n");
\t\t}
\t}
\treturn 0;
}`;
