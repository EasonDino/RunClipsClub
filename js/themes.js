// 四種風格的顏色、字體與裝飾設定；影片與配速圖共用同一份
const ZH = '"PingFang TC","Microsoft JhengHei","Noto Sans TC",sans-serif';

export const THEMES = {
  real: {
    id: 'real', name: '寫實', shader: 0, sat: true, buildings: false,
    bg: ['#1b2b33', '#0b1317'],
    track: '#ff5a1f', casing: '#ffffff', ghost: '#ffb394', future: '#ffffff', glow: 0,
    num: '"Barlow Condensed"', zh: `"RCC Sans",${ZH}`, numWeight: 700, zhWeight: 700,
    text: '#ffffff', sub: '#b9c7cc', bar: '#8fb8c4', best: '#ff5a1f', trough: 'rgba(255,255,255,.13)',
    panel: 'rgba(11,19,23,.72)', halo: 'rgba(0,0,0,.65)', marker: '#ffffff',
  },
  hand: {
    id: 'hand', name: '手繪', shader: 1, sat: false, buildings: true,
    bg: ['#f6eed9', '#eadfc2'],
    track: '#d23c2a', casing: '#fff8e6', ghost: '#dc8a79', future: '#6d5647', glow: 0,
    num: '"Caveat Brush"', zh: `"RCC Kai","LXGW WenKai TC",${ZH}`, numWeight: 400, zhWeight: 700,
    text: '#3a2c25', sub: '#79665a', bar: '#6f9f98', best: '#d23c2a', trough: 'rgba(58,44,37,.10)',
    panel: 'rgba(250,243,224,.90)', halo: 'rgba(255,250,235,.95)', marker: '#d23c2a',
  },
  cyber: {
    id: 'cyber', name: '賽博龐克', shader: 2, sat: false, buildings: true,
    bg: ['#1c0b3a', '#05020d'],
    track: '#fcee0a', casing: '#2a0638', ghost: '#8f8a1c', future: '#b04bff', glow: 1, glowColor: '#ff9d00',
    num: '"Chakra Petch"', zh: `"RCC Sans",${ZH}`, numWeight: 700, zhWeight: 700,
    text: '#eafcff', sub: '#8fa9d9', bar: '#12c9e0', best: '#fcee0a', trough: 'rgba(120,80,255,.20)',
    panel: 'rgba(8,3,24,.80)', halo: 'rgba(6,0,24,.85)', marker: '#ffffff', edge: '#ff2e88',
  },
  waste: {
    id: 'waste', name: '廢土', shader: 3, sat: false, buildings: true,
    bg: ['#c08a52', '#4b2f1e'],
    track: '#ffc21a', casing: '#1b120c', ghost: '#8d6a2a', future: '#2c1d13', glow: 0,
    num: '"Saira Stencil One"', zh: `"RCC Sans",${ZH}`, numWeight: 400, zhWeight: 700,
    text: '#f1e4c6', sub: '#bfa582', bar: '#a9502b', best: '#ffc21a', trough: 'rgba(241,228,198,.10)',
    panel: 'rgba(28,19,13,.84)', halo: 'rgba(20,12,7,.85)', marker: '#ffc21a',
  },
};

export async function loadFonts(theme) {
  const zh = '總里程時間移動經過平均配速公里最快起終點範例日月潭環湖';
  await Promise.allSettled([
    document.fonts.load(`${theme.numWeight} 40px ${theme.num}`, '0123456789:.kmKM/'),
    document.fonts.load(`${theme.zhWeight} 40px ${theme.zh.split(',')[0]}`, zh),
  ]);
}
