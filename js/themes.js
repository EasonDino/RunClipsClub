// 三種城市模型、三種數字字型。編號沿用選稿時的編號
const ZH = '"RCC Sans","PingFang TC","Microsoft JhengHei","Noto Sans TC",sans-serif';
export const ZHF = ZH;
export const ZH_FALLBACK = '"PingFang TC","Microsoft JhengHei","Noto Sans TC",sans-serif';

export const MODELS = {
  paper: { id: 'paper', no: 3, name: '白模', panel: 'bib', font: 6,
    bg: ['#f3f3f0', '#e4e4df', '#d2d2cb'], num: '#1d1e20', ink: '#1d1e20', sub: '#6c6d6c',
    ground: '#eeeeea', road: '#d5d5cf', lane: '#eeeeea', park: '#dfe2da', field: '#e3e0d8', water: '#cfd6d8', plaza: '#f4f4f1', slab: '#c9a77c', rim: '#e9e9e4', soil: '#d9d8d1',
    b: ['#fbfbf9', '#f4f4f1', '#ffffff', '#efefeb'], roof: '#ffffff', tree: ['#dfe3d8', '#d3d9ca'],
    sun: ['#fff6e6', 3.1, [-11, 13, 6]], amb: ['#ffffff', '#cfcfc8', 1.35], track: '#ff3b1f',
    mark: { wall: '#f3e6d2', wall2: '#dcb98d', roof: '#a87848', trim: '#8a5f36', stone: '#cdb798', dark: '#5d4128', accent: '#bd8a54', gold: '#d9a860', blue: '#9a7048', green: '#c9cfae' } },
  sketch: { id: 'sketch', no: 7, name: '手繪', panel: 'marker', font: 7, mode: 3, windows: '#8a7566', grain: 1,
    bg: ['#f8f0dc', '#f3e7cb', '#ecdcb8'], num: '#c8382a', ink: '#3a2c25', sub: '#7c6858',
    ground: '#f4e8cc', road: '#fffaf0', lane: '#e6d6b4', park: '#c4d49a', field: '#eed3a2', water: '#a6cfdc', plaza: '#f9f1de', slab: '#d9bd8c', rim: '#a8814f', soil: '#d8bf90',
    b: ['#fbeed2', '#f3d9b4', '#f6c9a8', '#dfe3cf', '#f9e3b8', '#e9cdbd'], roof: '#fff6e2', tree: ['#8fae62', '#a8c077'],
    sun: ['#fff3d8', 2.0, [-11, 12, 6]], amb: ['#ffffff', '#f0dcb8', 1.8], track: '#d23c2a', edge: ['#4a372c', .85],
    mark: { wall: '#fffaf0', wall2: '#e9b48a', roof: '#4f7f86', trim: '#35606a', stone: '#d8cbb0', dark: '#4a372c', accent: '#d2492f', gold: '#e8b23c', blue: '#3f6fa8', green: '#9cc36a' } },
  clay: { id: 'clay', no: 9, name: '黏土', panel: 'tape', font: 7, mode: 2,
    bg: ['#ffdfe4', '#ffe9dc', '#dff0ea'], num: '#ff6f7d', ink: '#5a4560', sub: '#94809a',
    ground: '#fdeee2', road: '#d9cdea', lane: '#ffffff', park: '#b5e0bd', field: '#ffd9a8', water: '#a5d8f3', plaza: '#fff6ee', slab: '#f6b5bd', rim: '#ffffff', soil: '#f3d3c4',
    b: ['#ffc4c9', '#ffe0b0', '#bfe3d4', '#c9d3f7', '#f3cdee', '#fff3e4', '#ffd0b4'], roof: null, tree: ['#7fcaa0', '#98d8ac'],
    sun: ['#fff2e0', 2.3, [-10, 14, 7]], amb: ['#ffffff', '#ffd9d0', 1.7], track: '#6a4df4',
    mark: { wall: '#ffffff', wall2: '#ffe3b8', roof: '#ff8795', trim: '#f26778', stone: '#e6dcf2', dark: '#8d6f99', accent: '#ff9d5c', gold: '#ffcf5a', blue: '#7fa8f5', green: '#8fd8a0' } },
};
/* 後十種模型只定義造型與材質，顏色由色系決定；palette 是預設搭配 */
Object.assign(MODELS, Object.fromEntries([
  ['wood', '木塊', 'oat', { form: 'wood', skin: 'wood', lot: 1.35, tree3: 'ball', panel: 'bib', font: 6 }],
  ['layer', '層板', 'terra', { form: 'layer', lot: 1.3, tree3: 'cone', panel: 'ruler', font: 2 }],
  ['fold', '摺紙', 'rose', { form: 'fold', skin: 'paper', lot: 1.35, tree3: 'cone', panel: 'towers', font: 2 }],
  ['round', '圓柱', 'lilac', { form: 'round', lot: 1.4, tree3: 'ball', panel: 'pill', font: 2 }],
  ['hex', '六角', 'mist', { form: 'hex', panel: 'blocks', font: 2 }],
  ['town', '斜頂小鎮', 'morandi', { form: 'town', lot: 1.3, tree3: 'cone', panel: 'receipt', font: 7, win: true }],
  ['glass', '壓克力', 'night', { form: 'glass', skin: 'glass', lot: 1.2, tree3: 'ball', panel: 'lanes', font: 2, rimLight: true }],
  ['voxel', '像素塊', 'sage', { form: 'voxel', skin: 'voxel', tree3: 'cube', panel: 'blocks', font: 6 }],
  ['slab', '清水模', 'graphite', { form: 'slab', skin: 'concrete', lot: 1.45, panel: 'bib', font: 6 }],
  ['etch', '版畫', 'mocha', { form: 'etch', skin: 'etch', lot: 1.25, panel: 'receipt', font: 7, lines: true }],
].map(([id, name, palette, o], i) => [id, { id, no: i + 11, name, palette, ...o }])));

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export const blend = (a, b, k) => { const p = hex(a), q = hex(b); return '#' + p.map((v, i) => Math.round(v + (q[i] - v) * k).toString(16).padStart(2, '0')).join(''); };

/** 十種低彩度色系。b = 樓房、roofs = 屋頂與點綴、track = 唯一較跳的顏色 */
export const PALETTES = Object.fromEntries([
  ['oat', '燕麥', { bg: ['#f1ebe0', '#e8dfd0', '#dccfba'], num: '#87705a', ink: '#453a2f', sub: '#7d6f61', ground: '#ece4d6', road: '#d8ccb8', park: '#c5c6a6', field: '#dccba6', water: '#b4c1c0', slab: '#b39d84', rim: '#f5efe4', b: ['#f5f0e5', '#e5d8c5', '#d6c4aa', '#eee5d4', '#cab79b'], roofs: ['#b18c73', '#a07d67', '#bb9c83'], tree: ['#a2a67f', '#b3b58f'], track: '#b5543a' }],
  ['mist', '霧藍', { bg: ['#e6ebee', '#d6dfe5', '#c2cfd8'], num: '#4f6b80', ink: '#2c3c49', sub: '#62747f', ground: '#e2e8eb', road: '#c6d1d8', park: '#b7c7bd', field: '#d5d3c6', water: '#9db8c8', slab: '#8299a9', rim: '#f1f5f7', b: ['#f2f5f6', '#d3dee5', '#b5c6d2', '#e3e9ec', '#9fb3c1'], roofs: ['#6f8a9d', '#86a0b1', '#5f788b'], tree: ['#8ea699', '#a1b6aa'], track: '#c8674a' }],
  ['sage', '鼠尾草', { bg: ['#e9ece2', '#dae0d1', '#c6d0bc'], num: '#5f7558', ink: '#333f31', sub: '#667360', ground: '#e6eadd', road: '#ced6c5', park: '#aebf9f', field: '#d9d3b4', water: '#a9c2c0', slab: '#8f9f82', rim: '#f3f5ee', b: ['#f3f4ec', '#d6decb', '#bccab0', '#e6e3d3', '#a3b596'], roofs: ['#7d9074', '#94a58a', '#a58f72'], tree: ['#809873', '#93a985'], track: '#c05f3c' }],
  ['rose', '乾燥玫瑰', { bg: ['#f2e6e4', '#e8d5d2', '#d9bfbc'], num: '#906366', ink: '#4a3337', sub: '#836569', ground: '#efe3e0', road: '#dccbc8', park: '#c3c6ad', field: '#e3cfb2', water: '#b6c3c9', slab: '#ae8f8d', rim: '#f8f0ee', b: ['#f5eceb', '#e4d0cc', '#d1b1ae', '#eee0d9', '#c09b9a'], roofs: ['#a07573', '#b48e8b', '#886568'], tree: ['#a3a88a', '#b4b89c'], track: '#4c5b8a' }],
  ['lilac', '藕紫', { bg: ['#ebe7ee', '#dcd6e2', '#c9c0d2'], num: '#6e6382', ink: '#3a3348', sub: '#71687f', ground: '#e8e4ec', road: '#d2cbda', park: '#bbc4b4', field: '#dcd0c4', water: '#adb9cd', slab: '#938ba3', rim: '#f5f2f7', b: ['#f4f1f6', '#dcd5e3', '#c2b8ce', '#e8e0e2', '#aa9eb9'], roofs: ['#7e7394', '#9489a7', '#a0858f'], tree: ['#97a48f', '#a9b5a1'], track: '#c2683a' }],
  ['terra', '陶土', { bg: ['#efe2d6', '#e2cdbb', '#cfae97'], num: '#895949', ink: '#45302a', sub: '#7f6154', ground: '#ebddd0', road: '#d9c5b4', park: '#b6b794', field: '#dfc196', water: '#a8bab8', slab: '#9a7767', rim: '#f5ebe1', b: ['#f2e9df', '#dec8b6', '#caa891', '#e8d9ca', '#b58c76'], roofs: ['#936555', '#a77967', '#7d564b'], tree: ['#959a72', '#a7ab84'], track: '#2f6f73' }],
  ['morandi', '莫蘭迪', { bg: ['#ece8e1', '#dcd8d0', '#c6c4bd'], num: '#6c7a78', ink: '#3b3d3c', sub: '#6e6e69', ground: '#e7e3da', road: '#cfcbc2', park: '#b3bba1', field: '#d9c9a9', water: '#a5b6bd', slab: '#a09588', rim: '#f4f1eb', b: ['#d9b8ac', '#b4c0b0', '#a9b8c4', '#e3d3b5', '#c4b4c6', '#ece5da', '#c7a795'], roofs: ['#a98577', '#8798a2', '#93a087'], tree: ['#8f9c80', '#a2ae92'], track: '#b04a3c' }],
  ['mocha', '可可', { dark: true, bg: ['#6b5a50', '#574941', '#43372f'], num: '#e8ddcf', ink: '#f3e9dc', sub: '#c9b8a6', ground: '#7b6a5d', road: '#5f5147', park: '#7f8263', field: '#94805f', water: '#6b8086', slab: '#37302b', rim: '#8d7a6b', b: ['#d7c7b5', '#b5a08d', '#c6b4a0', '#9a8674', '#e4d8c9'], roofs: ['#7f6152', '#6c5347', '#957764'], tree: ['#6f7353', '#828663'], track: '#f0a060' }],
  ['graphite', '石墨', { dark: true, bg: ['#3a3d40', '#2d3033', '#212326'], num: '#e6e4df', ink: '#f0efec', sub: '#a5a8aa', ground: '#4a4e51', road: '#34373a', park: '#58625a', field: '#65615a', water: '#3f525d', slab: '#1b1d1f', rim: '#5a5e61', b: ['#a9adaf', '#8a8f92', '#c4c6c6', '#747a7d', '#98948c'], roofs: ['#5e6669', '#6e5f56', '#4d565b'], tree: ['#566259', '#66736a'], track: '#f08a5a' }],
  ['night', '夜霧', { dark: true, bg: ['#2c3a4c', '#3a4a5e', '#54637a'], num: '#d9e2ea', ink: '#eef3f7', sub: '#b4c2cf', ground: '#43536a', road: '#2f3d50', park: '#4a635f', field: '#5f6470', water: '#2c4a63', slab: '#1d2836', rim: '#5a6b82', b: ['#8fa1b5', '#a9b8c8', '#75889f', '#c2ccd6', '#64778f'], roofs: ['#5b6c86', '#7b6f86', '#4a5f78'], tree: ['#4e6b66', '#5f7c76'], track: '#f2b56b' }],
].map(([id, name, c]) => [id, { id, name, ...c }]));

/* 風格強烈的五種模型有自己的專屬配色（own），一樣可以改套低彩度色系 */
Object.assign(MODELS, Object.fromEntries([
  ['retro', '點陣像素', { kit: 'retro', glow: 0.2, px: 216, lot: 1.8, tree3: 'cube', panel: 'blocks', font: 6 }, { bg: ['#cfe3e6', '#a9cdd6', '#86b3c4'], num: '#2f4a68', ink: '#22304a', sub: '#40566e', ground: '#d9d8b4', road: '#8d93a3', park: '#8fbf7a', field: '#e0c489', water: '#5fa3c9', slab: '#6b4f4a', rim: '#a9c46c', b: ['#fff3d6', '#f0b795', '#dfeaee', '#f6d88a', '#d3aec4', '#aecbe0'], roofs: ['#dd7462', '#6a9cc0', '#86ad7b', '#a87c9c'], tree: ['#4f8f5a', '#6fae5f'], track: '#d8382f', timber: '#5a4044', stone: '#b9bcc0', gold: '#f2c14e', windows: '#6d84a3', lit: ['#ffe79a'], neon: ['#f2c14e', '#e2574c', '#4fb0ae'] }],
  ['magic', '魔幻世界', { kit: 'magic', glow: 0.5, lot: 1.8, tree3: 'ball', panel: 'pill', font: 7, bloom: .5 }, { dark: true, bg: ['#37315f', '#50427a', '#775b92'], num: '#f6e3c0', ink: '#fbf3ff', sub: '#d9cbe8', ground: '#5f7f78', road: '#8d86b0', park: '#4f8a78', field: '#8f86a8', water: '#4a86b8', slab: '#2f2850', rim: '#7aa88c', b: ['#e9d9d0', '#cdb9d6', '#b8c7dc', '#e0c9ae', '#c7a9b8'], roofs: ['#7a4f9a', '#3f7f8f', '#a8507a', '#4a5aa0', '#c27a4a'], tree: ['#58a088', '#c084b8'], track: '#ffd25a', timber: '#6a4a70', red: '#d8557a', stone: '#8f88a8', band: '#8a5a9e', windows: '#4a3a5e', lit: ['#ffc860'], neon: ['#7ae8e0', '#f08ae0', '#a890ff'] }],
  ['cyber', '賽博龐克', { kit: 'cyber', glow: 0.95, lot: 1.8, tree3: 'cone', panel: 'lanes', font: 2, bloom: .95 }, { dark: true, bg: ['#0c0b1d', '#1b1236', '#43195a'], num: '#39e6ec', ink: '#eef7ff', sub: '#b7b3d9', ground: '#15152b', road: '#0c0c1a', park: '#14332f', field: '#221c3a', water: '#123a58', slab: '#08070f', rim: '#3a2a6a', b: ['#2b2d4f', '#353458', '#23304d', '#3d2f57', '#2a2744'], roofs: ['#3a3560', '#28405f', '#4a2f5a'], tree: ['#1d5a54', '#23506a'], track: '#ffe24a', timber: '#1d1c38', stone: '#3b3e64', red: '#e0457a', wall2: '#5a4a86', gold: '#ffb648', band: '#a3246f', windows: '#0d1024', lit: ['#ff4fae', '#ffb648', '#3fdcec'], neon: ['#2fe6ee', '#ff3fa4', '#9a5cff', '#ffae3a'], line2: ['#4a6cff', .42], mark: { wall: '#6a6fa6', wall2: '#8a6fb0', roof: '#a04a9a', trim: '#6a3a86', stone: '#4a4f80', dark: '#1a1836', accent: '#e0559a', gold: '#ffc25a', blue: '#3fa8d8', green: '#1d5a54' } }],
  ['japan', '日式古建築', { kit: 'japan', glow: 0.35, lot: 1.8, tree3: 'ball', panel: 'marker', font: 7 }, { bg: ['#f4ece2', '#ecdcd2', '#dcc3bb'], num: '#7a3b33', ink: '#3a2b29', sub: '#705a54', ground: '#e6dcc6', road: '#d2c6ae', park: '#a9b58a', field: '#d9c79a', water: '#9bb8bd', slab: '#6b4a3c', rim: '#c9b48f', b: ['#f5f0e4', '#ebe2cf', '#dccbab', '#cbb08c', '#f1eadb'], roofs: ['#6a7882', '#7a868e', '#5c6872', '#846c60'], tree: ['#8a9d6c', '#e6b3bc'], track: '#c23a28', windows: '#5a3f33', lit: ['#f3d9a0'], red: '#c8452f', wall2: '#cbb07c', mark: { wall: '#f5efe2', wall2: '#dcb98a', roof: '#4a5a66', trim: '#3a4650', stone: '#b9ad98', dark: '#4a332a', accent: '#c8452f', gold: '#d2a64a', blue: '#5f7f96', green: '#9fb07e' } }],
  ['gothic', '哥德式', { kit: 'gothic', glow: 0.3, lot: 1.8, tree3: 'cone', panel: 'receipt', font: 2, bloom: .25 }, { bg: ['#d3d5db', '#b6bac6', '#8f95a8'], num: '#3a3f57', ink: '#23263a', sub: '#454a60', ground: '#c4c3bf', road: '#a5a6aa', park: '#8f9c86', field: '#b9ae98', water: '#7f95a8', slab: '#3d4052', rim: '#8d8f9a', b: ['#e0dbd0', '#cbc6bd', '#b7b4b0', '#d5ccba', '#a5a5a9'], roofs: ['#4f5874', '#454e66', '#5d627a', '#5a4a5c'], tree: ['#5f7262', '#71826f'], track: '#a8283a', windows: '#2c3044', lit: ['#f0b050'], mark: { wall: '#ece6da', wall2: '#cdb894', roof: '#55607f', trim: '#3f4861', stone: '#b5b1a8', dark: '#2c3044', accent: '#9a3a46', gold: '#dca648', blue: '#5f7898', green: '#8f9c86' } }],
].map(([id, name, o, own], i) => [id, { id, no: i + 21, name, own, ...o }])));

/** 模型 + 色系 → 場景與面板用的完整配色。palette 為空時用模型的預設配色 */
export function theme(modelId, paletteId) {
  const m = MODELS[modelId], p = PALETTES[paletteId] || PALETTES[m.palette] || m.own;
  if (!p) return m; // 前三種模型的原色
  const d = p.dark, deep = d ? p.slab : p.ink, line = d ? blend(p.slab, '#000000', .3) : blend(p.ink, p.num, .25), sun = m.sun?.[2] || [-11, 13, 6];
  const bars = ['#b98a86', '#c9ab78', '#8fa68c', '#8aa0b5', '#a596b4', '#c79f86'].map((c) => blend(c, p.num, .12));
  return { ...m, ...p, id: m.id, name: m.name, no: m.no, palette: p.id, bloom: m.bloom && (p === m.own ? m.bloom : m.bloom * .3), sub: d ? p.sub : blend(p.sub, p.ink, .3),
    lane: d ? blend(p.road, '#ffffff', .25) : p.rim, plaza: blend(p.ground, '#ffffff', d ? .15 : .4), soil: blend(p.ground, p.slab, .3), roof: m.roof === null ? null : blend(p.b[0], p.b[1], d ? .8 : .45),
    sun: [d ? '#fff1de' : '#fff6ea', d ? 3.3 : 2.7, sun], amb: ['#ffffff', d ? blend(p.ground, '#ffffff', .25) : p.ground, d ? 2.1 : 1.7],
    kitC: m.own && { wall2: p.wall2 || blend(p.b[1], p.b[2], .5), timber: p.timber || blend(p.ink, p.roofs[0], .25), glass: p.windows || blend(p.ink, p.bg[2], .2), lit: p.lit?.[0] || (d ? blend(p.track, '#ffffff', .35) : '#f3d9a0'), glowA: p.track, glowB: p.num, stone: p.stone || blend(p.b[2], p.slab, .25), red: p.red || p.track, gold: p.gold || '#c9a45c', green: p.tree[0], white: blend(p.b[0], '#ffffff', .6), paper: blend(p.b[0], p.b[1], .5) },
    line, edge: m.edge ? [line, m.edge[1]] : p.line2 || m.lines ? p.line2 || [line, m.lines === true ? .8 : m.lines] : m.rimLight ? [blend(p.b[0], '#ffffff', .6), .55] : undefined, windows: p.windows || (m.windows || m.win || m.own ? (d ? p.bg[2] : blend(p.b[4], p.ink, .45)) : undefined),
    lit: m.own && (p.lit || [d ? blend(p.track, '#ffffff', .25) : blend('#e8c27a', p.b[0], .3), blend(p.num, '#ffffff', .2), blend(p.b[2], '#ffffff', .2)]), neon: p.neon || [p.track, blend(p.num, '#ffffff', d ? 0 : .25), blend(p.roofs[1], '#ffffff', .25)],
    set: bars, set2: bars.map((c) => blend(c, '#3a3636', .3)), body: d ? p.b[0] : p.roofs[1], band: p.band || (d ? blend(p.track, '#6b3a1c', .55) : p.track), // band：白字底色
    mark: p.mark || { wall: blend(p.b[0], '#ffffff', .5), wall2: blend(p.b[1], '#c9a45c', .3), roof: d ? blend(p.roofs[0], p.b[0], .4) : blend(p.roofs[0], '#ffffff', .1), trim: blend(p.roofs[0], '#000000', .2), stone: p.b[1], dark: deep, accent: d ? blend(p.track, p.b[0], .2) : blend(p.track, p.roofs[0], .35), gold: '#c9a45c', blue: blend(d ? '#8ba7c2' : '#6b8bab', p.roofs[1], .3), green: p.park } };
}

export const FONTS = {
  2: { name: '窄體', css: '700 1px "Barlow Condensed"', k: 1 },
  6: { name: '模板', css: '400 1px "Saira Stencil One"', k: .84 },
  7: { name: '筆刷', css: '400 1px "Caveat Brush"', k: 1 },
};
export const fontCss = (id, px) => FONTS[id].css.replace('1px', `${px}px`) + ',sans-serif';

export async function loadFonts() {
  await Promise.allSettled([...Object.values(FONTS).map((f) => document.fonts.load(f.css.replace('1px', '60px'), '0123456789.:km')), document.fonts.load('700 40px "RCC Sans"', '總里程')]);
}
