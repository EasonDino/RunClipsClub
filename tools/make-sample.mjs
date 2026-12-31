// 產生範例 TCX：日月潭環湖，座標為手繪描點、配速為模擬，不是真實跑步紀錄。
import { writeFileSync } from 'node:fs';
const px = [[480,348],[505,352],[520,345],[530,320],[543,295],[540,262],[560,250],[598,250],[625,245],[640,262],[655,255],[672,243],[690,255],[695,280],[715,295],[735,303],[765,312],[800,312],[820,325],[835,345],[845,370],[875,368],[905,375],[920,395],[932,430],[925,450],[895,455],[860,455],[848,475],[825,495],[790,510],[780,520],[815,525],[818,550],[795,575],[770,595],[765,610],[730,620],[728,650],[700,665],[685,645],[665,625],[650,590],[632,555],[620,560],[625,600],[605,645],[580,635],[560,605],[545,600],[570,640],[580,670],[570,680],[545,655],[518,672],[530,700],[555,710],[560,750],[565,780],[550,820],[535,828],[505,818],[480,795],[470,808],[440,805],[425,820],[400,795],[370,785],[340,765],[320,745],[345,715],[310,702],[270,685],[285,668],[320,655],[328,640],[325,610],[320,570],[325,530],[335,490],[335,468],[315,455],[305,430],[305,405],[320,395],[365,385],[362,360],[345,325],[350,315],[385,328],[430,312],[465,325],[480,346]];
const pts = px.map(([x, y]) => [120.88 + ((x - 24) / 992) * 0.07, 23.89 - (y / 992) * 0.07]);
const cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3);
const line = [];
for (let i = 0; i < pts.length - 1; i++) for (let t = 0; t < 1; t += 0.05) {
  const p = [-1, 0, 1, 2].map((k) => pts[Math.min(pts.length - 1, Math.max(0, i + k))]);
  line.push([0, 1].map((c) => cr(p[0][c], p[1][c], p[2][c], p[3][c], t)));
}
const m = (a, b) => Math.hypot((a[0] - b[0]) * 101800, (a[1] - b[1]) * 110750);
const cum = [0]; for (let i = 1; i < line.length; i++) cum.push(cum[i - 1] + m(line[i - 1], line[i]));
const total = cum[cum.length - 1];
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const plan = [342, 335, 331, 338, 329, 326, 334, 341, 330, 322, 325, 333, 339, 328, 319, 324, 331, 336, 327, 318, 312, 305, 300, 298, 295, 300, 300, 300, 300, 300];
let d = 0, t = Date.parse('2026-12-06T22:30:00Z') / 1000, j = 0;
const rows = [];
const emit = () => {
  while (j < line.length - 2 && cum[j + 1] < d) j++;
  const u = (d - cum[j]) / (cum[j + 1] - cum[j]);
  const [lon, lat] = [0, 1].map((c) => line[j][c] + (line[j + 1][c] - line[j][c]) * u + (rnd() - 0.5) * 2e-5);
  rows.push(`<Trackpoint><Time>${new Date(t * 1000).toISOString()}</Time><Position><LatitudeDegrees>${lat.toFixed(6)}</LatitudeDegrees><LongitudeDegrees>${lon.toFixed(6)}</LongitudeDegrees></Position><AltitudeMeters>${(760 + 14 * Math.sin(d / 900)).toFixed(1)}</AltitudeMeters><DistanceMeters>${d.toFixed(1)}</DistanceMeters></Trackpoint>`);
};
let rested = false;
while (d < total) {
  emit();
  if (!rested && d > 11300) { rested = true; for (let k = 0; k < 24; k++) { t += 4; emit(); } }
  t += 4; d += 4 * (1000 / plan[Math.floor(d / 1000)]) * (0.97 + rnd() * 0.06);
}
d = total; emit();
writeFileSync(new URL('../samples/sun-moon-lake.tcx', import.meta.url), `<?xml version="1.0" encoding="UTF-8"?>\n<TrainingCenterDatabase xmlns="http://www.garmin.com/xmlschemas/TrainingCenterDatabase/v2"><Activities><Activity Sport="Running"><Id>2026-12-06T22:30:00Z</Id><Lap StartTime="2026-12-06T22:30:00Z"><Track>\n${rows.join('\n')}\n</Track></Lap><Notes>範例資料：描點路線與模擬配速</Notes></Activity></Activities></TrainingCenterDatabase>\n`);
console.log((total / 1000).toFixed(2), 'km', rows.length, 'points');
