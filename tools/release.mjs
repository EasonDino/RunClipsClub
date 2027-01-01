// 發布：跑測試 → 編版本號、寫入更新時間 → 提交 → 推上 main。用法：npm run release -- "這次改了什麼"
// 版本號 0.年(兩碼).月.序號，序號為當月第幾次推上，每月從 1 開始；日期時間一律用台北時間。
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const STAMP = /<p id="version">.*?<\/p>/;

export function nextVersion(previous, now) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Taipei', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now).map((x) => [x.type, x.value]));
  const month = `0.${p.year.slice(2)}.${+p.month}.`, n = previous.startsWith(month) ? +previous.slice(month.length) : 0;
  return { version: month + (n + 1), iso: `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}+08:00`, text: `${p.year}/${p.month}/${p.day} ${p.hour}:${p.minute}` };
}

export const stamp = (html, now) => {
  const old = html.match(STAMP)?.[0].match(/版本 ([\d.]+)/)?.[1];
  if (!old) throw new Error('index.html 找不到版本標示');
  const v = nextVersion(old, now);
  return { ...v, html: html.replace(STAMP, `<p id="version">版本 ${v.version}<span>更新 <time datetime="${v.iso}">${v.text}</time></span></p>`) };
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const cwd = fileURLToPath(new URL('..', import.meta.url)), page = cwd + 'index.html';
  const git = (...a) => execFileSync('git', a, { cwd, encoding: 'utf8' }).trim();
  const message = process.argv[2];
  if (!message) throw new Error('請寫這次改了什麼：npm run release -- "說明"');
  if (git('branch', '--show-current') !== 'main') throw new Error('請先切到 main 分支');
  execFileSync('npm', ['test'], { cwd, stdio: 'inherit' });
  const before = readFileSync(page, 'utf8'), v = stamp(before, new Date());
  writeFileSync(page, v.html);
  let committed = false;
  try {
    git('add', '-A'); git('commit', '-m', `${message}\n\n版本 ${v.version}`); committed = true;
    git('push', 'origin', 'main');
  } catch (e) { // 沒推成功就還原，版本號不跳號
    if (committed) git('reset', '--soft', 'HEAD~1');
    writeFileSync(page, before); throw e;
  }
  console.log(`已推上 ${v.version}（${v.text}）`);
}
