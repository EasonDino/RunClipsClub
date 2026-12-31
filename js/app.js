import { parseTcx, parseGpx, mergeActivity, TrackError } from './parse.js';
import { analyze, fmtKm, fmtPace, fmtTime, videoSeconds } from './stats.js';
import { buildRoute } from './route.js';
import { THEMES, loadFonts } from './themes.js';
import { loadDem, loadSat, loadVector, clearTileCache } from './tiles.js';
import { planArea, RouteScene } from './scene.js';
import { videoLayout, drawOverlay, drawCredits, renderCard } from './card.js';
import { pickSize, encode } from './encode.js';

const $ = (s) => document.querySelector(s);
const mobile = matchMedia('(pointer: coarse)').matches;
const state = { tcx: null, gpx: null, act: null, style: 'real', busy: null, out: {}, video: 'pace', image: 'card' };

/* ---------- 風格選擇 ---------- */
$('#styles').innerHTML = Object.values(THEMES).map((t) => `
  <label class="style"><input type="radio" name="style" value="${t.id}" ${t.id === state.style ? 'checked' : ''}>
    <svg viewBox="0 0 120 76" aria-hidden="true" preserveAspectRatio="xMidYMid slice"><rect width="120" height="76" fill="${{ real: '#2f4a3a', hand: '#efe4c8', cyber: '#10062a', waste: '#a9764a' }[t.id]}"/>
      <g fill="none" stroke="${{ real: '#4b6b55', hand: '#a98f78', cyber: '#12c9e0', waste: '#7a5030' }[t.id]}" stroke-width="1.3" opacity=".8"><path d="M-4 60Q22 34 46 48T96 36T126 44"/><path d="M-4 48Q24 20 50 34T98 22T126 30"/><path d="M-4 36Q28 6 54 20T100 8T126 16"/></g>
      <path d="M14 60C30 38 38 62 56 46S74 16 104 20" fill="none" stroke="${t.casing}" stroke-width="7" stroke-linecap="round"/><path d="M14 60C30 38 38 62 56 46S74 16 104 20" fill="none" stroke="${t.track}" stroke-width="4" stroke-linecap="round"/></svg>
    <span>${t.name}</span></label>`).join('');
$('#styles').addEventListener('change', (e) => { state.style = e.target.value; });

/* ---------- 檔案 ---------- */
const say = (msg, kind = '') => { const n = $('#notice'); n.textContent = msg; n.className = `notice ${kind}`; n.hidden = !msg; };

async function setFile(kind, file, text) {
  const box = $(`#drop-${kind}`);
  try {
    const src = text ?? await file.text();
    const real = /<TrainingCenterDatabase/i.test(src) ? 'tcx' : /<gpx[\s>]/i.test(src) ? 'gpx' : null;
    if (!real) throw new TrackError('這不是 TCX 或 GPX 檔。請從 Garmin Connect 的活動頁選「匯出為 TCX」或「匯出為 GPX」。');
    if (real !== kind) return setFile(real, file, src); // 放錯格子時自動歸位
    state[kind] = (kind === 'tcx' ? parseTcx : parseGpx)(src);
    box.classList.add('filled'); box.querySelector('b').textContent = file.name;
    refresh();
  } catch (e) { say(e instanceof TrackError ? e.message : '檔案讀取失敗，請重新選擇。', 'error'); }
}
function clearFile(kind) {
  state[kind] = null;
  const box = $(`#drop-${kind}`); box.classList.remove('filled'); box.querySelector('b').textContent = `選擇 ${kind.toUpperCase()} 檔`;
  $(`#file-${kind}`).value = '';
  refresh();
}
for (const kind of ['tcx', 'gpx']) {
  const box = $(`#drop-${kind}`), input = $(`#file-${kind}`);
  input.addEventListener('change', () => input.files[0] && setFile(kind, input.files[0]));
  box.querySelector('button').addEventListener('click', () => clearFile(kind));
  box.addEventListener('dragover', (e) => { e.preventDefault(); box.classList.add('over'); });
  box.addEventListener('dragleave', () => box.classList.remove('over'));
  box.addEventListener('drop', (e) => { e.preventDefault(); box.classList.remove('over'); for (const f of e.dataTransfer.files) setFile(kind, f); });
}
$('#sample').addEventListener('click', async () => {
  const inline = document.getElementById('sample-tcx');
  const src = inline ? inline.textContent : await (await fetch('samples/sun-moon-lake.tcx')).text();
  clearFile('gpx'); $('#title').value = '範例：日月潭環湖';
  await setFile('tcx', { name: 'sun-moon-lake.tcx' }, src);
});

const basis = () => document.querySelector('[name=basis]:checked').value;
function refresh() {
  say(''); state.act = null; $('#summary').hidden = true; $('#go').disabled = true;
  if (!state.tcx && !state.gpx) return;
  try {
    const act = mergeActivity(state.tcx, state.gpx), st = analyze(act.points, basis());
    if (st.total < 200) throw new TrackError('這趟紀錄不到 200 公尺，太短了，無法產生影片。');
    state.act = { ...act, stats: st };
    if (act.name && !$('#title').value) $('#title').value = act.name;
    $('#s-km').textContent = fmtKm(st.total); $('#s-time').textContent = fmtTime(st.time); $('#s-pace').textContent = fmtPace(st.avgPace);
    $('#s-tl').textContent = basis() === 'elapsed' ? '總時間' : '移動時間';
    $('#s-len').textContent = `影片長度 ${videoSeconds(st.total).toFixed(1)} 秒（${fmtKm(st.total)} 公里 + 進出場 2 秒）`;
    $('#summary').hidden = false; $('#go').disabled = !!state.busy;
    if (act.warnings.length) say(act.warnings.join(' '), 'warn');
  } catch (e) {
    if (!(e instanceof TrackError)) console.error(e);
    say(e instanceof TrackError ? e.message : '檔案內容無法解析，請重新匯出後再試。', 'error');
  }
}
document.querySelectorAll('[name=basis]').forEach((r) => r.addEventListener('change', refresh));
$('#exag').addEventListener('input', (e) => { $('#exag-v').textContent = `${(+e.target.value).toFixed(1)} 倍`; });

/* ---------- 產生 ---------- */
const progress = (label, p) => { $('#p-label').textContent = label; $('#p-num').textContent = `${Math.round(p * 100)}%`; $('#p-bar').style.transform = `scaleX(${p})`; };
const keep = (key, blob, name) => { if (state.out[key]) URL.revokeObjectURL(state.out[key].url); state.out[key] = { blob, name, url: URL.createObjectURL(blob) }; };
const toPng = (c) => new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('PNG'))), 'image/png'));

async function generate() {
  const ctl = new AbortController(), { signal } = ctl;
  state.busy = ctl;
  document.body.classList.add('busy'); $('#go').disabled = true; $('#progress').hidden = false; say('');
  for (const k of Object.keys(state.out)) URL.revokeObjectURL(state.out[k].url);
  state.out = {};
  let lock, scene;
  const act = state.act, theme = THEMES[state.style], st = act.stats, b = basis();
  const tall = document.querySelector('[name=ratio]:checked').value === '9:16';
  const title = $('#title').value.trim();
  const d = new Date(st.start * 1000), date = `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
  const base = `runclips-${date.replaceAll('.', '')}-${fmtKm(st.total)}km-${theme.id}`;
  document.documentElement.style.setProperty('--ratio', tall ? '9 / 16' : '16 / 9'); $('#results').dataset.tall = tall;
  try {
    progress('準備中', 0); show();
    if (matchMedia('(max-width: 899px)').matches) $('#progress').scrollIntoView({ behavior: 'smooth', block: 'center' });
    lock = await navigator.wakeLock?.request('screen').catch(() => null);
    const route = buildRoute(act.points, st, { privacy: $('#privacy').checked });
    if (route.error) throw new TrackError(route.error);
    await loadFonts(theme);

    // 圖片不需要地圖，先給
    const cardArg = { theme, stats: st, route, title, date, basis: b, tall };
    keep('card', await toPng(renderCard({ ...cardArg, transparent: false })), `${base}-pace.png`);
    keep('cut', await toPng(renderCard({ ...cardArg, transparent: true })), `${base}-pace-transparent.png`);
    show();

    const size = await pickSize(tall, +$('#quality').value);
    if (!size) throw new TrackError('這個瀏覽器無法輸出 MP4。請改用最新版 Chrome、Edge，或 iOS 16.4 以上的 Safari。配速圖片仍可下載。');

    const area = planArea(route);
    let plan = 0, got = 0;
    const opt = { signal, plan: (n) => { plan += n; }, tick: () => progress('下載地圖', 0.15 * ++got / plan) };
    const [dem, sat, vec] = await Promise.all([
      loadDem(area, mobile ? 300 : 440, opt),
      theme.sat ? loadSat(area, opt) : null,
      theme.sat ? null : loadVector(area, opt).catch((e) => { signal.throwIfAborted(); console.warn(e); return { tiles: [], failed: 1, z: 14 }; }),
    ]);
    const base2 = sat || vec;
    if (dem.failed === dem.tiles.length || (sat && sat.failed === sat.tiles.length)) throw new TrackError('地圖下載失敗，請確認網路後再按一次「開始產生」。配速圖片仍可下載。');
    if (dem.failed || base2.failed) say('有部分地圖沒有下載成功，畫面可能有缺塊。重新產生一次通常可以補齊。', 'warn');

    progress('建立 3D 地形', 0.16); await new Promise((r) => setTimeout(r, 30));
    scene = new RouteScene({ route, area, dem, vec, theme, exaggeration: +$('#exag').value, mobile });
    scene.build({ sat, vec });

    const canvas = document.createElement('canvas'); canvas.width = size.w; canvas.height = size.h;
    const ctx = canvas.getContext('2d', { alpha: false }), secs = videoSeconds(st.total);
    const jobs = [['pace', true, '軌跡＋配速影片'], ['track', false, '純軌跡影片']];
    for (const [j, [key, withPace, label]] of jobs.entries()) {
      const layout = videoLayout(size.w, size.h, withPace, st.splits.length);
      scene.setView({ w: size.w, h: size.h, rect: layout.rect });
      const blob = await encode({
        canvas, seconds: secs, signal,
        paint: (t, last) => {
          const km = last ? st.total / 1000 : Math.min(st.total / 1000, Math.max(0, t - 1));
          scene.draw(ctx, t);
          if (withPace) drawOverlay(ctx, theme, st, { layout, title: title || date, basis: b, km });
          drawCredits(ctx, theme, size.w, size.h);
        },
        onProgress: (p) => progress(`輸出${label}（${j + 1}/2）`, 0.18 + 0.41 * (j + p)),
      });
      keep(key, blob, `${base}-${key}-${tall ? '9x16' : '16x9'}.mp4`);
      if (j === 0) state.video = 'pace';
      show();
    }
    if (size.short < +$('#quality').value) say('這台裝置不支援 1080p 編碼，已改用 720p 輸出。', 'warn');
  } catch (e) {
    if (signal.aborted) say('已取消。');
    else {
      if (!(e instanceof TrackError)) console.error(e);
      say(e instanceof TrackError ? e.message : `影片產生失敗（${e.message}）。可以改選 720p 再試一次。`, 'error');
    }
  } finally {
    scene?.dispose(); lock?.release?.().catch(() => {}); if (mobile) clearTileCache();
    state.busy = null; document.body.classList.remove('busy'); $('#go').disabled = !state.act; $('#progress').hidden = true; show();
  }
}
$('#go').addEventListener('click', generate);
$('#cancel').addEventListener('click', () => state.busy?.abort());
window.addEventListener('beforeunload', (e) => { if (state.busy) e.preventDefault(); });

/* ---------- 結果 ---------- */
function show() {
  const v = state.out[state.video], i = state.out[state.image], video = $('#video'), img = $('#image');
  if (v) { if (video.src !== v.url) video.src = v.url; } else if (video.getAttribute('src')) { video.removeAttribute('src'); video.load(); }
  video.hidden = !v; $('#v-empty').hidden = !!v;
  $('#v-empty').textContent = state.busy ? '影片輸出中，請保持這個頁面開啟' : '選好檔案並按「開始產生」，影片會出現在這裡';
  img.hidden = !i; $('#i-empty').hidden = !!i; if (i) img.src = i.url;
  $('#i-frame').classList.toggle('check', state.image === 'cut');
  for (const [k, o] of [['v', v], ['i', i]]) {
    const a = $(`#${k}-dl`), s = $(`#${k}-share`);
    a.classList.toggle('off', !o); if (o) { a.href = o.url; a.download = o.name; a.removeAttribute('aria-disabled'); } else { a.removeAttribute('href'); a.setAttribute('aria-disabled', 'true'); }
    a.querySelector('small').textContent = o ? `${(o.blob.size / 1048576).toFixed(1)} MB` : '';
    const file = o && new File([o.blob], o.name, { type: o.blob.type });
    s.hidden = !(o && mobile && navigator.canShare?.({ files: [file] }));
    s.onclick = () => navigator.share({ files: [file] }).catch(() => {});
  }
}
for (const [group, key] of [['v-tab', 'video'], ['i-tab', 'image']]) {
  document.querySelectorAll(`[name=${group}]`).forEach((r) => r.addEventListener('change', () => { state[key] = r.value; show(); }));
}
show();
