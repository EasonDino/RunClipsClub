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
export const FONTS = {
  2: { name: '窄體', css: '700 1px "Barlow Condensed"', k: 1 },
  6: { name: '模板', css: '400 1px "Saira Stencil One"', k: .84 },
  7: { name: '筆刷', css: '400 1px "Caveat Brush"', k: 1 },
};
export const fontCss = (id, px) => FONTS[id].css.replace('1px', `${px}px`) + ',sans-serif';

export async function loadFonts() {
  await Promise.allSettled([...Object.values(FONTS).map((f) => document.fonts.load(f.css.replace('1px', '60px'), '0123456789.:km')), document.fonts.load('700 40px "RCC Sans"', '總里程')]);
}
