// 運鏡：全景旋轉到北朝上 → 放大到起點 → 跟著跑者到終點 → 拉遠回全景
export const MAX_SECONDS = 15;
const INTRO = 2.4, IN = 1.1, OUT = 1.4, HOLD = 1.1, FIXED = INTRO + IN + OUT + HOLD;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), smooth = (t) => { const x = clamp(t); return x * x * x * (x * (x * 6 - 15) + 10); };
const TURN = -1.15; // 開場時偏離正北的角度（弧度）

/** 影片秒數：運鏡固定 6 秒 + 每公里 1 秒（至少 3 秒），最長 15 秒 */
export const videoSeconds = (m) => Math.min(FIXED + Math.max(3, m / 1000), MAX_SECONDS);
export const followSeconds = (m) => videoSeconds(m) - FIXED;

/** 第 sec 秒的鏡頭。km 已跑里程、az 方位（0 = 北朝上）、zoom 0 全景–1 跟拍 */
export function shotAt(sec, m) {
  const T = videoSeconds(m), from = INTRO + IN, to = T - OUT - HOLD, km = (s) => clamp((s - from) / (to - from)) * m / 1000;
  return { sec, km: km(sec), kmOf: km, az: TURN * (1 - smooth((sec - .1) / (INTRO - .3))), grow: clamp(sec), zoom: smooth((sec - INTRO) / IN) * (1 - smooth((sec - to - .15) / (OUT - .15))) };
}
