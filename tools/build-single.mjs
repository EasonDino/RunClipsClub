// 打包成單一 HTML：雙擊即可在電腦瀏覽器試用。輸出 dist/runclipsclub.html
import { build } from 'esbuild';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const root = new URL('../', import.meta.url).pathname;
const js = (await build({ entryPoints: [root + 'js/app.js'], bundle: true, minify: true, format: 'esm', write: false })).outputFiles[0].text;
const css = (await build({ entryPoints: [root + 'css/app.css'], bundle: true, minify: true, loader: { '.woff2': 'dataurl' }, write: false })).outputFiles[0].text;
const html = readFileSync(root + 'index.html', 'utf8')
  .replace('<link rel="stylesheet" href="css/app.css">', () => `<style>${css}</style>`)
  .replace('<script type="module" src="js/app.js"></script>', () => `<script type="text/plain" id="sample-tcx">${readFileSync(root + 'samples/sun-moon-lake.tcx', 'utf8')}</script>\n<script type="module">${js.replaceAll('</script', '<\\/script')}</script>`);
mkdirSync(root + 'dist', { recursive: true });
writeFileSync(root + 'dist/runclipsclub.html', html);
console.log((html.length / 1048576).toFixed(2), 'MB');
