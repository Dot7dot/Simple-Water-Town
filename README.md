# 簡單喝水小鎮 Simple Water Town

[喝水小鎮 Water Town](https://github.com/Dot7dot/Water-Town) 的極簡版：柔和的灰色立體風格（參考 [uiverse.io · shah1345/spicy-liger-32](https://uiverse.io/shah1345/spicy-liger-32)）、從上往下俯瞰的 2D 格子地、線條植物圖示。每喝一次水，就會下起藍色的線條雨灌溉植物。
A minimal, soft-grey take on Water Town: a top-down 2D grid of line-art plants where every drink brings a little blue rain.

可以直接用手機瀏覽器打開，也能「加入主畫面」當作 App 使用（PWA，離線也能用，資料存在手機裡）。

- **網址**（開啟 GitHub Pages 後）：`https://dot7dot.github.io/Simple-Water-Town/`
- **iPhone（Safari）**：分享 → 加入主畫面
- **Android（Chrome）**：選單 → 安裝應用程式

> 第一次部署：到 repo 的 **Settings → Pages → Source** 選 **GitHub Actions**，之後每次推到 `main` 都會自動部署（`.github/workflows/pages.yml`）。

本機測試：`npm start`，開啟 `http://localhost:8080`；網址加上 `?debug` 會在設定裡出現「時間快轉一天」。測試規則：`npm test`。

## 和喝水小鎮的差別

| | 喝水小鎮 | 簡單喝水小鎮 |
|---|---|---|
| 畫面 | 3D 彩色漂浮小島 | 極簡灰色立體風格、2D 俯瞰格子（水是淡藍色格子） |
| 下雨 | 3D 水滴 | 藍色線條與小圓圈 |
| 植物 | 3D 模型 | 線條圖示（`assets/plants/`），還沒有圖示的植物先顯示 **X** |
| 建築、種子、水源幣、商店、背包 | 有 | 沒有 |
| 爬藤（長在牆上的植物） | 有 | 沒有（沒有建築就沒有牆） |

其餘玩法都和喝水小鎮相同：水壺與喝水 / 喝飲料、灌溉與新芽、自然環境邏輯（仙人掌不長在水邊、水生植物只長在水裡…）、三天沒喝水會枯萎與紅色驚嘆號、完美日讓植物長大開花結果、土地從 2×3 擴建到最大 5×5（不再更大），5×5 時開放下一個領地（熱帶雨林，再來是海底）、雙指縮放和拖曳查看地圖（也有 ＋ / − / 完整地圖按鈕）、喝水日記與評分、植物圖鑑、太久沒喝水時圖示變黃、拍照、繁中 / 英文。

每株新植物一開始會先是土地上的**小突起**，下一次喝水灌溉到它，才會長成植物。第一次長出某種植物時，會跳出一張可以**點一下翻面**的植物卡（參考 [uiverse.io · Praashoo7/black-lizard-62](https://uiverse.io/Praashoo7/black-lizard-62) 的翻卡動畫）：正面是植物，背面是介紹；圖鑑裡點植物也會看到同樣的卡片。

**枯萎與腐質**：連續三天沒喝水，植物會先**枯萎**；24 小時內喝水還救得回來，沒救回來就會死去變成**腐質**。腐質會一直佔著那一格，點一下就能清除（旁邊會有小小的「點我清除」提示）。

**喝水上限（水中毒）**：健康的腎臟每小時大約只能排出 0.8～1 公升水，短時間喝太多會稀釋血液中的鈉，造成低血鈉症（水中毒），嚴重案例多在幾小時內喝下約 6 公升以上。所以：
- 每日上限 **6,000 ml**（水和飲料都算），剩下 1,000 ml 時城市畫面和喝水選單會出現紅色警告；
- 超過上限後，每多喝 100 ml 就有一株陸地植物的根泡爛、變成腐質（水生植物不受影響）；
- 一小時內超過 **1,000 ml** 也會紅字提醒放慢速度。
這些只是遊戲裡的提醒，不是醫療建議。

原本需要建築才會出現的植物（鬱金香、向日葵、荷花、王蓮…）在這個版本不需要建築，只要環境和喝水量合適就會長出來。

## 植物圖示

圖示從三張線條圖示表裁切而來，對照表在 `js/data.js` 的 `PLANT_ICONS`。目前還沒有圖示、顯示為 X 的植物：

鳶尾花、蘋果樹、大橡樹、赫蕉、玉米、可可樹、神木木棉、巨型管蟲、腦珊瑚、海葵、管狀海綿、硨磲貝、桌形珊瑚

所有圖示的線條粗細都統一成同一個寬度：`tools/normalize_icons.py` 會從原始圖示表（`assets/icon-sources/`）裁出每個圖示，找出線條的中心線，再用同一支圓頭筆重新描一次（花心圓點、實心小葉片這類實心部分會保留）。

```
pip install scikit-image pillow numpy
python3 tools/normalize_icons.py            # 重新產生 assets/plants/*.png
python3 tools/normalize_icons.py --width 8  # 調整線條粗細（128×128 時的像素，預設 7.5）
```

要補新圖示時，把它加進圖示表（或新的圖示表），在工具的 `ICONS` 加上對應，再把植物 id 加進 `js/data.js` 的 `PLANT_ICONS` 和 `sw.js` 的離線清單即可。

## 和喝水小鎮放在同一個網域

兩個 App 都在 `dot7dot.github.io` 底下，所以這個版本使用自己的存檔名稱（`simplewatertown.v1`）和自己的離線快取名稱（`swt-…`），不會覆蓋喝水小鎮的存檔，也不會刪掉對方的快取。

## 專案結構

```
index.html            App 外殼與載入畫面
css/app.css           極簡灰色立體風格（凸起 = 柔和雙陰影、按下 = 內陰影、滑過時青綠色填滿）
js/main.js            啟動（先顯示載入畫面）
js/app.js             UI 控制器（喝水、移動植物、日記、圖鑑、設定、拍照、領地切換）
js/board.js           2D 俯瞰格子地（Canvas）：地形、植物圖示、藍色雨、驚嘆號、截圖
js/game.js            遊戲規則（與喝水小鎮相同，可在 Node 測試）
js/data.js            植物 / 水壺 / 小知識資料（沒有建築）
js/realmdata.js       熱帶雨林與海底的地形與植物
assets/plants/        植物線條圖示（統一線寬）
assets/icon-sources/  原始圖示表
tools/                統一圖示線寬的工具
tests/game.test.mjs   規則測試
```
