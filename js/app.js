import { readActivityFile, mergeActivity, sameActivity, TrackError } from './parse.js';
import { analyze, fmtKm, fmtPace, fmtTime } from './stats.js';
import { videoSeconds, followSeconds, shotAt, MAX_SECONDS } from './camera.js';
import { buildRoute } from './route.js';
import { MODELS, PALETTES, theme, FONTS, loadFonts } from './themes.js';
import { THUMBS } from './model-thumbs.js';
import { PANELS } from './panels.js';
import { loadKit } from './kit.js';
import { loadDem, loadVector, clearTileCache } from './tiles.js';
import { blockArea, cityData } from './citydata.js';
import { City } from './scene.js';
import { Hud, layout, drawFrame, renderCard, renderThumb } from './hud.js';
import { pickSize, encode } from './encode.js';

const $ = (s) => document.querySelector(s), $$ = (s) => document.querySelectorAll(s);
const mobile = matchMedia('(pointer: coarse)').matches;
const state = { files: [], act: null, model: 'paper', palette: '', font: 6, panel: 'bib', picked: {}, busy: null, out: {}, video: 'pace', image: 'cover' };

/* ---------- 檔案 ---------- */
const say = (msg, kind = '') => { const n = $('#notice'); n.textContent = msg; n.className = `notice ${kind}`; n.hidden = !msg; };

async function addFiles(list) {
  const kept = [...state.files], added = []; let error = '';
  for (const f of list) {
    try { for (const a of await readActivityFile(new Uint8Array(await f.arrayBuffer()))) added.push({ ...a, file: f.name }); }
    catch (e) { if (!(e instanceof TrackError)) console.error(e); error = `${f.name}：${e instanceof TrackError ? e.message : '檔案讀取失敗，請重新匯出後再試。'}`; }
  }
  if (added.length) {
    // 新檔案屬於另一次活動時，直接換成新的；同格式只留最新一個
    const ref = added.find((a) => a.points.filter((p) => p.t).length > 1);
    const ok = (o) => { const t = (a) => a.points.filter((p) => p.t); return !ref || (t(o).length > 1 && sameActivity(t(o), t(ref))); };
    state.files = [...kept.filter((o) => ok(o) && !added.some((a) => a.kind === o.kind)), ...added];
    refresh();
  }
  if (error) say(error, 'error');
}
function drawFiles() {
  $('#files').replaceChildren(...state.files.map((f, i) => {
    const li = document.createElement('li'), k = document.createElement('b'), n = document.createElement('span'), b = document.createElement('button');
    k.textContent = f.kind.toUpperCase(); n.textContent = f.file; b.type = 'button'; b.textContent = '移除'; b.setAttribute('aria-label', `移除 ${f.file}`);
    b.onclick = () => { state.files.splice(i, 1); refresh(); }; li.append(k, n, b); return li;
  }));
  $('#drop b').textContent = state.files.length ? '換一個檔案' : '選擇跑步檔案';
}
$('#file').addEventListener('change', async (e) => { const l = [...e.target.files]; e.target.value = ''; if (l.length) { if ($('#title').value === SAMPLE) $('#title').value = ''; await addFiles(l); } });
const drop = $('#drop');
drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('over'); });
drop.addEventListener('dragleave', () => drop.classList.remove('over'));
drop.addEventListener('drop', (e) => { e.preventDefault(); drop.classList.remove('over'); addFiles([...e.dataTransfer.files]); });
const SAMPLE = '信義大安範例';
const sampleText = async () => document.getElementById('sample-tcx')?.textContent ?? (await fetch('samples/xinyi-loop.tcx')).text();
$('#sample').addEventListener('click', async () => { $('#title').value = SAMPLE; state.files = []; await addFiles([new File([await sampleText()], 'xinyi-loop.tcx')]); });

const radio = (n) => document.querySelector(`[name=${n}]:checked`).value;
function refresh() {
  say(''); state.act = null; $('#summary').hidden = true; $('#go').disabled = true; drawFiles();
  if (state.files.length) try {
    const act = mergeActivity(state.files), st = analyze(act.points, radio('basis'));
    if (st.total < 200) throw new TrackError('這趟紀錄不到 200 公尺，太短了，無法產生影片。');
    state.act = { ...act, stats: st };
    if (act.name && !$('#title').value) $('#title').value = act.name;
    $('#s-km').textContent = fmtKm(st.total); $('#s-time').textContent = fmtTime(st.time); $('#s-pace').textContent = fmtPace(st.avgPace);
    $('#s-tl').textContent = radio('basis') === 'elapsed' ? '總時間' : '移動時間';
    const sec = videoSeconds(st.total); $('#s-len').textContent = `影片長度 ${sec.toFixed(1)} 秒${sec >= MAX_SECONDS ? `，軌跡以每秒 ${(st.total / 1000 / followSeconds(st.total)).toFixed(1)} 公里加速播放` : ''}`;
    $('#summary').hidden = false; $('#go').disabled = !!state.busy;
    if (act.warnings.length) say(act.warnings.join(' '), 'warn');
  } catch (e) {
    if (!(e instanceof TrackError)) console.error(e);
    say(e instanceof TrackError ? e.message : '檔案內容無法解析，請重新匯出後再試。', 'error');
  }
  thumbs();
}
$$('[name=basis]').forEach((r) => r.addEventListener('change', refresh));

/* ---------- 外觀 ---------- */
const look = (panel = state.panel) => ({ model: theme(state.model, state.palette), font: +state.font, panel: PANELS.find((p) => p.id === panel), wide: radio('scale') === 'wide' });
$('#models').innerHTML = Object.values(MODELS).map((m) => `<label class="opt"><input type="radio" name="model" value="${m.id}"><img src="${THUMBS[m.id]}" width="240" height="160" alt=""><span>${m.name}</span></label>`).join('');
const chip = (id, name, cols) => `<label class="opt"><input type="radio" name="palette" value="${id}"><i class="chip" aria-hidden="true">${cols.map((c) => `<b style="background:${c}"></b>`).join('')}</i><span>${name}</span></label>`;
$('#palettes').innerHTML = chip('', '模型預設', ['#e9e9e4', '#c9a77c', '#a6cfdc', '#ffc4c9', '#8f9f82']) + Object.values(PALETTES).map((p) => chip(p.id, p.name, [p.bg[1], p.b[2], p.roofs[0], p.num, p.track])).join('');
$('#fonts').innerHTML = Object.entries(FONTS).map(([k, f]) => `<label class="opt"><input type="radio" name="font" value="${k}"><i style='font:${f.css.replace('1px', '34px/44px')}'>5:27</i><span>${f.name}</span></label>`).join('');
$('#panels').innerHTML = PANELS.map((p) => `<label class="opt"><input type="radio" name="panel" value="${p.id}"><canvas width="392" height="176" aria-hidden="true"></canvas><span>${p.name}</span></label>`).join('');
function syncLook() { for (const k of ['model', 'palette', 'font', 'panel']) { const r = document.querySelector(`[name=${k}][value="${state[k]}"]`); if (r) r.checked = true; } $('#p-note').textContent = look().panel.note; }
$('#models').addEventListener('change', (e) => { state.model = e.target.value; const m = MODELS[state.model]; if (!state.picked.font) state.font = m.font; if (!state.picked.panel) state.panel = m.panel; syncLook(); thumbs(); });
$('#palettes').addEventListener('change', (e) => { state.palette = e.target.value; thumbs(); });
$('#fonts').addEventListener('change', (e) => { state.font = +e.target.value; state.picked.font = true; thumbs(); });
$('#panels').addEventListener('change', (e) => { state.panel = e.target.value; state.picked.panel = true; syncLook(); });
$$('[name=scale]').forEach((r) => r.addEventListener('change', () => thumbs()));
let demo, ready = loadFonts();
async function thumbs() { // 縮圖直接用使用者自己的數據畫；還沒上傳時用範例
  await ready;
  let a = state.act; if (!a) { demo ??= (async () => { const act = mergeActivity(await readActivityFile(new TextEncoder().encode(await sampleText()))); return { ...act, stats: analyze(act.points) }; })(); a = await demo; }
  const route = buildRoute(a.points, a.stats, { privacy: $('#privacy').checked }); if (route.error) return;
  $$('#panels canvas').forEach((c, i) => renderThumb(c, { look: look(PANELS[i].id), stats: a.stats, route, basis: radio('basis') }));
}
$('#privacy').addEventListener('change', () => thumbs());
$('#exag').addEventListener('input', (e) => { $('#exag-v').textContent = `${(+e.target.value).toFixed(1)} 倍`; });

/* ---------- 產生 ---------- */
const progress = (label, p) => { $('#p-label').textContent = label; $('#p-num').textContent = `${Math.round(p * 100)}%`; $('#p-bar').style.transform = `scaleX(${p})`; };
const keep = (key, blob, name) => { if (state.out[key]) URL.revokeObjectURL(state.out[key].url); state.out[key] = { blob, name, url: URL.createObjectURL(blob) }; };
const toPng = (c) => new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('PNG'))), 'image/png'));
const pause = (ms = 20) => new Promise((r) => setTimeout(r, ms));

async function generate() {
  const ctl = new AbortController(), { signal } = ctl;
  state.busy = ctl; document.body.classList.add('busy'); $('#go').disabled = true; $('#progress').hidden = false; say('');
  for (const k of Object.keys(state.out)) URL.revokeObjectURL(state.out[k].url); state.out = {};
  let lock, city;
  const act = state.act, st = act.stats, tall = radio('ratio') === '9:16', title = $('#title').value.trim(), want = +$('#quality').value;
  const d = new Date(st.start * 1000), date = `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
  const base = `runclips-${date.replaceAll('.', '')}-${fmtKm(st.total)}km-${state.model}${state.palette && `-${state.palette}`}-${state.panel}`;
  document.documentElement.style.setProperty('--ratio', tall ? '9 / 16' : '16 / 9'); $('#results').dataset.tall = tall;
  try {
    progress('準備中', 0); show();
    if (matchMedia('(max-width: 899px)').matches) $('#progress').scrollIntoView({ behavior: 'smooth', block: 'center' });
    lock = await navigator.wakeLock?.request('screen').catch(() => null);
    const route = buildRoute(act.points, st, { privacy: $('#privacy').checked });
    if (route.error) throw new TrackError(route.error);
    await ready;
    const args = { look: look(), stats: st, route, title, date, basis: radio('basis') };
    // 配速圖不需要地圖，先給
    keep('card', await toPng(renderCard(args, false)), `${base}-pace.png`); keep('cut', await toPng(renderCard(args, true)), `${base}-pace-transparent.png`); show();

    const size = await pickSize(tall, want);
    if (!size) throw new TrackError('這個瀏覽器無法輸出 MP4。請改用最新版 Chrome、Edge，或 iOS 16.4 以上的 Safari。配速圖仍可下載。');
    const area = blockArea(route); let plan = 0, got = 0;
    const opt = { signal, plan: (n) => { plan += n; }, tick: () => progress('下載地圖', 0.15 * ++got / plan) };
    const [dem, vec] = await Promise.all([loadDem(area, 150, opt), loadVector(area, opt).catch((e) => { signal.throwIfAborted(); console.warn(e); return null; })]);
    if (!vec || vec.failed === vec.tiles.length) throw new TrackError('地圖下載失敗，請確認網路後再按一次「開始產生」。配速圖仍可下載。');
    const notes = [];
    if (vec.failed) notes.push('有部分地圖沒有下載成功，城市可能缺一塊，重新產生一次通常可以補齊。');
    if (dem.failed === dem.tiles.length) notes.push('地形資料下載失敗，這次以平地呈現。');

    const kit = args.look.model.kit; let kits = null;
    if (kit) { const [a, b] = await Promise.all([loadKit(kit), loadKit('marks')]).catch((e) => { console.error(e); throw new TrackError('建築模型下載失敗，請確認網路後再按一次「開始產生」，或改選其他城市模型。'); }); kits = { city: a, marks: b }; }
    progress('蓋城市', 0.16); await pause(40);
    const data = cityData({ area, vec, route, landmarks: $('#marks').checked }); await pause();
    city = new City({ model: args.look.model, city: data, route, area, dem, vec, exaggeration: +$('#exag').value, mobile, kits }); await pause();
    city.build();
    if (data.sparse && city.houses.length > 50) notes.push('這一帶的公開地圖很少標示建築，樓房是依市區範圍估計的。');

    const canvas = document.createElement('canvas'); canvas.width = size.w; canvas.height = size.h;
    const g = canvas.getContext('2d', { alpha: false }), secs = videoSeconds(st.total);
    const hud = new Hud({ ...args, title: title || date });
    for (const [j, [key, withPanel, label]] of [['pace', true, '軌跡＋配速影片'], ['track', false, '純軌跡影片']].entries()) {
      const L = { ...layout(size.w, size.h, withPanel), names: $('#names').checked }; city.setView(L);
      const paint = (t, last) => drawFrame(g, L, city, hud, shotAt(last ? secs : t, st.total));
      if (withPanel) { paint(secs, true); keep('cover', await toPng(canvas), `${base}-cover.png`); show(); }
      keep(key, await encode({ canvas, seconds: secs, signal, paint, onProgress: (p) => progress(`輸出${label}（${j + 1}/2）`, 0.2 + 0.4 * (j + p)) }), `${base}-${key}-${tall ? '9x16' : '16x9'}.mp4`);
      show();
    }
    if (size.short < want) notes.push('這台裝置不支援 1080p 編碼，已改用 720p 輸出。');
    if (notes.length) say(notes.join(' '), 'warn');
  } catch (e) {
    if (signal.aborted) say('已取消。');
    else { if (!(e instanceof TrackError)) console.error(e); say(e instanceof TrackError ? e.message : `影片產生失敗（${e.message}）。可以改選 720p 再試一次。`, 'error'); }
  } finally {
    city?.dispose(); lock?.release?.().catch(() => {}); if (mobile) clearTileCache();
    state.busy = null; document.body.classList.remove('busy'); $('#go').disabled = !state.act; $('#progress').hidden = true; show();
  }
}
$('#go').addEventListener('click', generate);
$('#cancel').addEventListener('click', () => state.busy?.abort());
window.addEventListener('beforeunload', (e) => { if (state.busy) e.preventDefault(); });

/* ---------- 結果 ---------- */
function show() {
  const v = state.out[state.video], i = state.out[state.image], video = $('#video'), img = $('#image');
  if (v) { if (state.out.cover) video.poster = state.video === 'pace' ? state.out.cover.url : ''; if (video.src !== v.url) video.src = v.url; } else if (video.getAttribute('src')) { video.removeAttribute('src'); video.load(); }
  video.hidden = !v; $('#v-empty').hidden = !!v;
  $('#v-empty').textContent = state.busy ? '影片輸出中，請保持這個頁面開啟' : '選好檔案並按「開始產生」，影片會出現在這裡';
  img.hidden = !i; $('#i-empty').hidden = !!i; if (i) img.src = i.url;
  $('#i-frame').classList.toggle('check', state.image === 'cut');
  for (const [k, o] of [['v', v], ['i', i]]) {
    const a = $(`#${k}-dl`), s = $(`#${k}-share`);
    a.classList.toggle('off', !o); if (o) { a.href = o.url; a.download = o.name; a.removeAttribute('aria-disabled'); } else { a.removeAttribute('href'); a.setAttribute('aria-disabled', 'true'); }
    a.querySelector('small').textContent = o ? `${(o.blob.size / 1048576).toFixed(1)} MB` : '';
    const file = o && new File([o.blob], o.name, { type: o.blob.type });
    s.hidden = !(o && mobile && navigator.canShare?.({ files: [file] })); s.onclick = () => navigator.share({ files: [file] }).catch(() => {});
  }
}
for (const [group, key] of [['v-tab', 'video'], ['i-tab', 'image']]) $$(`[name=${group}]`).forEach((r) => r.addEventListener('change', () => { state[key] = r.value; show(); }));
syncLook(); show(); thumbs().catch(() => {});
