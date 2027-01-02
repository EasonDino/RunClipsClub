# RunClipsClub

上傳 Garmin 的 FIT、TCX 或 GPX，在瀏覽器裡產生 3D 方塊城市軌跡影片（MP4，15 秒內）與每公里配速圖（PNG）。
純靜態網頁，沒有後端。跑步檔案只在使用者的裝置上處理。

## 執行

```bash
npm start        # http://localhost:8080
npm test         # 檔案解析、分段、影片長度、隱私的單元測試
npm run single   # 打包成 dist/runclipsclub.html，雙擊即可試用
```

不需要編譯步驟。部署到 GitHub Pages：Settings → Pages → Deploy from a branch → `main` / `(root)`。

### 發布與版本號

`npm run release -- "這次改了什麼"` 會跑測試、編版本號、寫入更新時間、提交並推上 `main`。

版本號為 `0.年.月.序號`，例如 `0.27.1.3` 是 2027 年 1 月第 3 次推上，序號每月從 1 開始。時間為推上當下的台北時間。請用這個指令推上，直接 `git push` 不會更新版本號。

## 規格

| 項目 | 內容 |
|---|---|
| 輸入 | FIT、TCX、GPX，或 Garmin「匯出原始檔」的 ZIP。同一次活動可放多個檔，優先順序 FIT > TCX > GPX |
| 運鏡 | 全景旋轉到北朝上 → 放大到起點 → 跟拍到終點 → 拉遠回全景（`js/camera.js`） |
| 影片長度 | 運鏡 6 秒 + 每公里 1 秒（至少 3 秒），最長 15 秒。超過 9 公里時軌跡加速播放 |
| 輸出 | 軌跡＋配速影片、純軌跡影片、封面圖、配速圖、去背配速圖 |
| 比例 | 9:16（IG、Shorts）、16:9（YouTube）；30 fps、H.264 |
| 城市模型 | 18 種，可搭配 10 種低彩度色系 |
| 數字字型 | 窄體、模板、筆刷 |
| 配速面板 | 跑道、號碼布、立體樓塊、收據、刻度尺、麥克筆、膠囊、方塊格、紙膠帶、分段上色 |
| 長條長度 | 等比例：該公里速度 ÷ 最快完整公里速度。放大差異：最慢 35%、最快 100% |
| 隱私 | 隱藏起終點至少 200 公尺內的軌跡，中途再次經過也會隱藏 |

### 城市怎麼來的

方塊以路線為中心，大小隨路線調整。道路、水域、綠地與 65 公尺以上的高樓取自 OpenStreetMap 的真實位置。
一般樓房依當地的建築密度與高度重新排成放大版的街屋，**不是逐棟還原**；建築資料不足的地區依市區範圍估計。
樓高與地形起伏都刻意誇張。

### 城市模型與色系

18 種模型：白模、手繪、黏土，以及木塊、層板、摺紙、圓柱、六角、斜頂小鎮、壓克力、像素塊、清水模、版畫、點陣像素、魔幻世界、賽博龐克、日式古建築、哥德式。
10 種低彩度色系：燕麥、霧藍、鼠尾草、乾燥玫瑰、藕紫、陶土、莫蘭迪、可可、石墨、夜霧。模型決定造型與材質，色系決定顏色，兩者可以任意搭配（`theme(模型, 色系)`）。最後五種模型另有專屬配色（`own`），是「模型預設」時使用的顏色。
要加色系時在 `js/themes.js` 的 `PALETTES` 加一筆；要加造型時在 `js/forms.js` 的 `HOUSE` 與 `TOWER` 各加一個函式，或在 `tools/kits/` 新增一組 Blender 模型。選單縮圖存在 `js/model-thumbs.js`。

### Blender 建築組

點陣像素、魔幻世界、賽博龐克、日式古建築、哥德式五種模型，以及它們使用的 13 種著名地標，是用 Blender 逐棟建模的原創模型，原始檔是 `tools/kits/*.py`。

```
pip install bpy                      # Blender 的 Python 版
python3 tools/kits/build.py          # 全部重建
python3 tools/kits/build.py japan    # 只重建一組
```

頂點只記錄部位（牆、屋頂、木料、窗…）與烘焙好的陰影，顏色在瀏覽器裡代入，所以每組都能換色系。輸出在 `js/kits/`，選到該風格時才下載。

### 著名地標

`js/landmarks.js` 從 OSM 的景點名稱與類別判斷類型（城堡、寶塔、寺廟、神社、教堂、清真寺、城門、觀景塔、紀念堂、宮殿與博物館、體育場、巨蛋、摩天輪），
以程式組出該類型的通用造型，放在真實位置，最多 8 個。知名度以地點名稱的翻譯語言數估計。造型是示意，不是逐棟還原。
地標優先：與地標重疊、或在影片任何鏡頭角度會擋到地標的樓房都不顯示（200 公尺以上的超高樓除外）。

## 程式結構

| 檔案 | 用途 |
|---|---|
| `js/fit.js` | FIT 與 ZIP 解析 |
| `js/parse.js` | TCX / GPX 解析、格式判斷、多檔合併 |
| `js/stats.js` | 距離、移動時間、每公里分段 |
| `js/camera.js` | 運鏡與影片長度 |
| `js/route.js` | 投影、隱私遮蔽、重新取樣 |
| `js/tiles.js` | 圖資來源與下載 |
| `js/terrain.js` | 高程格網 |
| `js/citydata.js` | 圖資 → 方塊城市（道路、街屋、高樓、樹） |
| `js/kit.js`、`js/kits/` | Blender 建築組的載入、換色與擺放 |
| `js/forms.js` | 各種城市模型的造型與材質 |
| `js/landmarks.js` | 著名地點判斷與立體模型 |
| `js/scene.js` | 3D 場景與鏡頭 |
| `js/themes.js` | 模型清單、色系與字型 |
| `js/panels.js` | 十種配速面板。新增面板時用 `c.cells` 畫列，公里數多時會自動分欄 |
| `js/hud.js` | 影片與圖片排版 |
| `js/encode.js` | MP4 輸出 |
| `js/app.js` | 介面流程 |

`vendor/libs.js` 由 `npm run vendor` 產生；字型由 `tools/make-fonts.py` 產生。
`samples/` 的範例是描點路線加上模擬配速，不是真實紀錄。

## 圖資授權

輸出的影片與封面圖已印上來源標示，請勿移除。

- 道路、水域、建築：OpenFreeMap © OpenMapTiles，Data from OpenStreetMap
- 高程：[Terrain Tiles](https://github.com/tilezen/joerd/blob/master/docs/attribution.md)（Mapzen / AWS Open Data）

第三方程式與字型授權見 `vendor/NOTICES.md`。

## 瀏覽器

需要 WebGL 2 與 WebCodecs：Chrome / Edge 94+、Safari 16.4+。讀 ZIP 需要 Chrome 103+ 或 Safari 16.4+。不支援 1080p 編碼的裝置會自動改用 720p。
