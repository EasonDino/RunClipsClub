# RunClipsClub

上傳 Garmin 的 TCX 或 GPX，在瀏覽器裡產生 3D 軌跡影片（MP4）與每公里配速圖（PNG）。
純靜態網頁，沒有後端。跑步檔案只在使用者的裝置上處理。

## 執行

```bash
npm start        # http://localhost:8080
npm test         # 解析、分段、隱私的單元測試
npm run single   # 打包成 dist/runclipsclub.html，雙擊即可試用
```

不需要編譯步驟。部署到 GitHub Pages：Settings → Pages → Deploy from a branch → `main` / `(root)`。

## 規格

| 項目 | 內容 |
|---|---|
| 影片長度 | 進場 1 秒 + 每公里 1 秒 + 退場 1 秒，30 fps，H.264 |
| 輸出 | 軌跡＋配速影片、純軌跡影片、配速圖、去背配速圖 |
| 比例 | 9:16（IG、Shorts）、16:9（YouTube） |
| 鏡頭 | 45 度俯角；全景 → 跟隨 → 全景 |
| 地形 | 預設誇張 3 倍。離路線很遠的高山會柔性壓縮，避免擋住鏡頭 |
| 長條長度 | 該公里速度 ÷ 最快完整公里速度。不足 1 公里的尾段不列入最快 |
| 移動時間 | 速度低於 0.6 m/s 視為停下；可切換為總時間 |
| 隱私 | 隱藏起終點至少 200 公尺內的軌跡，中途再次經過也會隱藏 |

## 程式結構

| 檔案 | 用途 |
|---|---|
| `js/parse.js` | TCX / GPX 解析與合併 |
| `js/stats.js` | 距離、移動時間、每公里分段 |
| `js/route.js` | 投影、隱私遮蔽、重新取樣 |
| `js/tiles.js` | 圖資來源與下載 |
| `js/terrain.js` | 高程格網、地表貼圖、建築輪廓 |
| `js/themes.js`、`js/shaders.js` | 四種風格 |
| `js/scene.js` | 3D 場景與鏡頭 |
| `js/card.js` | 配速圖與影片疊圖 |
| `js/encode.js` | MP4 輸出 |
| `js/app.js` | 介面流程 |

`vendor/libs.js` 由 `npm run vendor` 產生；字型由 `tools/make-fonts.py` 產生。
`samples/` 的範例是描點路線加上模擬配速，不是真實紀錄。

## 圖資授權

輸出的影片已印上來源標示，請勿移除。

- 衛星影像：EOxCloudless 2016（圖層 `s2cloudless_3857`），CC BY 4.0。**2018 年以後的圖層是非商用授權，不要直接換年份。**
- 道路、水域、建築：OpenFreeMap © OpenMapTiles，Data from OpenStreetMap
- 高程：[Terrain Tiles](https://github.com/tilezen/joerd/blob/master/docs/attribution.md)（Mapzen / AWS Open Data）

第三方程式與字型授權見 `vendor/NOTICES.md`。

## 瀏覽器

需要 WebGL 2 與 WebCodecs：Chrome / Edge 94+、Safari 16.4+。不支援 1080p 編碼的裝置會自動改用 720p。
