# 悠閒人生 · Cozy Papercraft Life 🌸🏝️🌻

3D 療癒系紙藝休閒模擬網頁遊戲：種田、釣魚、伐木、養動物、煮飯、出貨賺錢，仲有現實天氣同步同雲端漂流瓶。全部免費，唔使註冊，進度存喺玩家自己部裝置。

## 2026-12-30 更新

- ♟️ **公園石枱捉棋小場景 v1.3.1**：東南空地加石地台、石枱連象棋棋盤格線同紅黑棋子殘局、四張石櫈、茶杯茶壺、木牌、盆栽；沉實死啞面紙藝（石灰／泥啡／墨綠／磚紅），基本幾何，純場景裝飾，唔影響玩法／存檔。

## 2026-12-29 更新

- 🏔️ **紙藝 3D 最靚版 v1.3.0（唔壓縮）**：1024 高清貼圖獨立資產檔（build 時由 `scripts/generate-assets.mjs` 生成放 `public/assets/textures/`，部署後係獨立檔案）（草地、木板、紙紋、瓦楞泥層、水紋、屋瓦、石板，合共約 1.8MB，唔塞單檔、唔為慳 size 降質），音效分檔（同上生成）放 `public/assets/audio/`（風／雨／雀鳴 WAV loop，載入失敗自動退回程序音）。細節層 `src/detail.js`：三層遠景剪紙山脊＋兩側遠山、420 叢 instanced 草叢、160 朵野花、石板路、河岸蘆葦風吹搖擺、屋簷木條＋窗台花箱、日頭浮塵光點、夜空星點；ACES 色調映射＋軟影半徑。紙藝沉實啞面、唔可愛唔粉彩；冇 planar reflection／體積霧／大透明 overlay／重 Bloom。畫質開關保留：標準模式用返程序 256 紋理＋細節減半，舊機唔順切標準。唔改玩法／存檔。

- ✨ **高清升級 v1.2**：程序生成 512 高解析度紙紋／木紋（橋板、碼頭、出貨箱、圍欄）／草地草葉紋理（Canvas 生成，唔使下載圖片、唔壓縮）、2048 柔和影＋低強度背光勾邊、霧推遠少少、天空漸變加細；風箏會輕輕搖。冇加反射／Bloom 強化／體積霧等高風險特效。設定頁有**畫質開關**（高清／標準 256 紋理，切換自動 reload、進度保留），舊機唔順可以切返標準。
- 🍃 **環境音效**：WebAudio 程序生成風聲、日頭雀鳴、夜晚蟲鳴、落雨雨聲，跟遊戲時間／天氣切換；撳「開始」先播，設定頁可獨立開關，唔使音檔。
- 🪁 **天台放風箏小場景**：小島西南角加咗紙板天台平台連木柱、樓梯、三邊矮圍欄、天線、冷氣機、晾衫竹連衫褲、線轆、工具箱，紅黃菱形風箏連尾巴升喺平台上空；泥啡／墨綠／磚紅／灰藍死啞面紙藝，純場景裝飾，唔影響玩法／存檔。

## 2026-12-28 更新

- 📺 **客廳電視小場景**：小屋東邊空地加咗紙地氈、電視櫃連電視（紙藝山景畫面＋字幕「阿媽，電視有聲啦」）、機頂盒、墨綠梳化連咕𠱸、茶几連遙控同茶杯、落地燈（夜晚跟窗一齊著）、盆栽同書架；墨綠／磚紅／泥啡／灰藍死啞面紙藝，純場景裝飾，唔影響玩法／存檔。

## 2026-12-27 更新

- 🚪 **屋企門口小場景**：門前石板路、地氈、鞋櫃連三對鞋、傘桶、盆栽、包裹、門鐘掣＋「按鐘」木牌、門前燈（夜晚跟窗一齊著）；紙藝死啞面材質，純場景裝飾，唔影響玩法／存檔。

## v1.1 新功能（2026-12-06）

- 🎨 **畫面大升級**：pmndrs postprocessing（EffectComposer + 低強度 Bloom + Vignette）、漸變天空（日頭／黃昏金光／夜晚）+ 太陽／月亮紙碟、路燈夜光
- 🌿 **小島密咗**：多 3 棵樹、灌木、石頭、更多花叢同花圃、第二條石路、河邊蘆葦同荷葉、風車（葉片識轉）、稻草人、雀仔盤旋、雲影
- 🐾 **角色精緻咗**：主角加圍裙、頸巾、背囊；動物加細節（牛尾會搖）兼會喺牧場慢慢散步
- 🌸 **四季粒子**：three.quarks — 春花瓣／夏花粉／秋落葉／冬雪花飄落；收成、釣魚、煮餸、升級、任務完成有粒子爆發
- 📋 **每日任務**（每日按日期抽 3 個，有金幣獎勵）+ **主線任務**（8 步，有獎勵）+ **成就**（14 個）+ **玩家等級**（見習島民 → 悠閒大師）
- 💬 **村民 NPC**：阿梅、阿強、小花 — 傾偈、送禮加親密度、每日幫手任務
- 🎵 **背景音樂**：Web Audio 程序化五聲音階旋律（設定入面可以開關），音效豐富咗
- 🕹️ 虛擬搖桿左右方向已修正（v1.0.1）

## 玩法

- 🌱 **種田**：蘿蔔、草莓、南瓜、向日葵 — 播種、淋水、收成（落雨會自動淋田）
- 🎣 **釣魚**：河邊拉竿時機小遊戲 + 6 種魚圖鑑（包括傳說龍魚）
- 🪵 **伐木**：斬樹攞木材，兩日後再生
- 🐾 **動物**：小雞（雞蛋）、綿羊（羊毛）、乳牛（牛奶）— 餵食、收產
- 🍳 **烹飪**：蘿蔔湯、向日葵花束、南瓜派、草莓蛋糕（要升級小屋解鎖）
- 📦 **出貨賺錢**：將收成放上出貨箱換金幣，升級小屋、工具、牧場
- 🌦️ **現實天氣同步**：開咗之後跟住香港真實天氣 — 現實落雨遊戲落雨兼自動淋田；現實夜晚小屋著燈、有螢火蟲
- 🍾 **雲端漂流瓶**：每日河邊沖上一個漂流瓶，入面係其他玩家嘅治癒短句（有時有稀有種子禮物）；你都可以寫紙條掟入河
- 💌 **明信片存檔**：拍一張帶郵戳嘅明信片，存檔編碼成通行碼 / 分享連結，喺另一部裝置繼續玩
- 🍂 **四季主題**：春櫻、夏綠、秋楓、冬雪 — 自動跟日期換季，亦可以手動揀

## 技術

- Vite + Vanilla JS + Three.js（程序化紙藝：Canvas 高解析度紙紋／木紋／草地紋理、瓦楞紙板剖面、PCFSoftShadowMap 柔和影，唔用外部 .glb 模型；畫質可切換高清／標準）
- GSAP 做動畫 easing（行路彈跳、季節換色、UI 彈出）
- Tailwind CSS v4
- Vercel Serverless Functions：`/api/weather`（Open-Meteo 免費，唔使 Key）、`/api/bottles`（Vercel KV，有就用，冇就本地模式）
- 手機優先：虛擬搖桿 + 互動掣，390px 零橫向溢出

## 專案結構

```text
cozy-papercraft-life/
├── index.html                 # 遊戲頁面（HUD、工具欄、彈窗、搖桿）
├── package.json
├── vite.config.js
├── vercel.json                # SPA rewrite + API 快取策略
├── .env.example               # 全部環境變數都係選填
├── .github/workflows/ci.yml   # push/PR 自動 build 檢查
├── api/
│   ├── weather.js             # GET /api/weather（Open-Meteo，失敗回傳模擬天氣）
│   └── bottles.js             # GET/POST /api/bottles（Vercel KV 或本地備援）
├── public/
└── src/
    ├── main.js                # 入口：輸入、UI、彈窗、主循環
    ├── scene.js               # Three.js 紙藝小島世界
    ├── game.js                # 遊戲邏輯（農田、釣魚、動物、烹飪、漂流瓶、明信片）
    ├── state.js               # GameState 單例 + localStorage 存檔
    ├── constants.js           # 全部數值（作物、魚、食譜、升級、季節）
    ├── eventbus.js            # EventBus
    ├── paper.js               # Canvas 紙紋理 + 紙板工具
    ├── doorstep.js            # 屋企門口小場景
    ├── livingroom.js          # 客廳電視小場景
    ├── rooftop.js             # 天台放風箏小場景
    ├── ambience.js            # 環境音（WebAudio 程序生成）
    ├── quality.js             # 畫質設定（高清／標準）
    ├── particles.js           # three.quarks 粒子
    └── style.css              # Tailwind + 自訂樣式
```

## 本地開發

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # 輸出到 dist/
```

## GitHub 推送 + Vercel 一鍵部署

```bash
# 1. GitHub 建一個新 repo（例如 cozy-papercraft-life），然後：
git init
git add .
git commit -m "悠閒人生 v1.0"
git branch -M main
git remote add origin https://github.com/<你嘅用戶名>/cozy-papercraft-life.git
git push -u origin main

# 2. Vercel：vercel.com → Add New → Project → Import 呢個 repo → Deploy
#    唔使設定任何環境變數，部署完即刻玩得。
#    想漂流瓶跨玩家共享：Vercel Dashboard → Storage → 建立 KV，
#    再喺 Project → Settings → Environment Variables 加入
#    KV_REST_API_URL 同 KV_REST_API_TOKEN（Dashboard 會自動注入）。
#    每個 PR 都會自動有一個 Preview 部署連結。
```

## 免費說明

- 天氣用 Open-Meteo，免費、唔使 API Key；斷網會用本地模擬天氣。
- 漂流瓶冇接 KV 都玩得（伺服器記憶體 + 內置訊息），只係重啟會 reset。
- 遊戲本身完全免費，冇任何收費項目。
