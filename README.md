# Otaku Pulse｜ACG 即時情報與活動倒數

整合 **日本動漫、J-POP 演唱會、台灣 Cosplay 場次、聲優／Vtuber 動態** 的純前端即時情報閱讀器與活動倒數工具，專為手機與桌面瀏覽體驗設計，可直接透過 GitHub Pages 部署並安裝為 PWA 桌面應用程式。

🔗 **線上預覽**：[https://joshroy980701-cloud.github.io/otaku_pulse/](https://joshroy980701-cloud.github.io/otaku_pulse/)

---

## ✨ 核心功能

### 1. 📰 ACG 即時新聞情報（`index.html`）
* **多來源 RSS 聚合**：內建巴哈姆特 GNN 動漫、コミックナタリー、音楽ナタリー，以及台灣 Cosplay 場次、J-POP 演唱會與聲優／Vtuber 追蹤來源，並支援自訂 RSS 網址或關鍵字訂閱。
* **多維度篩選與站內搜尋**：支援依分類、月份、訂閱來源篩選，並可透過關鍵字即時抓取 Google 新聞報導且一鍵存為長期訂閱。
* **純淨閱讀器與收藏**：提供可調整字級的全文閱讀視窗、一鍵複製內文與本機／雲端永久收藏。
* **一鍵轉存倒數**：點擊任一新聞卡片的「⏳ 倒數」，系統會自動解析內文中的活動或售票時間並加入倒數清單。

### 2. ⏳ ACG 活動與搶票倒數（`otaku-countdown/index.html`）
* **即時精準倒數**：以 `DAYS / HRS / MIN / SEC` 即時顯示距離活動開演、新番開播、同人場次（如 CWT、FF）或演唱會搶票的剩餘時間。
* **RSS 智慧日程擷取**：自動從共享的 RSS 訂閱中辨識未來活動與售票日期，支援 **JST 日本時間自動換算為台灣時間（UTC+8）**，並自動擷取場館地點。
* **自訂與置頂管理**：支援手動新增、編輯、置頂重要活動倒數，與新聞主頁共用同一份訂閱來源清單。

### 3. 🎨 介面設計與儲存架構
* **深海藍玻璃擬態 UI**：搭配流光骨架載入動畫（Shimmer Skeleton）與 **jf-openhuninn（粉圓體）** 字型。
* **多節點 CORS 備援機制**：純前端內建多組公開 CORS Proxy 逾時輪替與 `rss2json` 自動轉換備援，無需額外架設後端伺服器。
* **離線快取與可選雲端同步**：預設使用 `localStorage` 秒開瀏覽；填入 Firebase 設定後即可啟用 Google 帳號登入與 Firestore 跨裝置同步。

---

## 📁 專案結構

```text
otaku_pulse/
├── index.html                  # 新聞情報主頁
├── jf-openhuninn-2.1.ttf       # justfont 粉圓體字型檔
├── manifest.json               # PWA 應用程式設定檔
├── sw.js                       # Service Worker 離線快取腳本
├── README.md                   # 專案說明文件
└── otaku-countdown/
    └── index.html              # ACG 活動與搶票倒數頁面