/**
 * 1. 手機當前螢幕更新率 (60Hz / 90Hz / 120Hz / 144Hz) 偵測與原生平滑捲動控制
 */
class NativeRefreshRateController {
  constructor(viewportEl, hzBadgeEl, topBtnEl) {
    this.viewport = viewportEl;
    this.hzBadge = hzBadgeEl;
    this.topBtn = topBtnEl;

    this.currentHz = 60;
    this.frameCount = 0;
    this.lastFpsCheck = performance.now();
    this.topBtnVisible = false;

    this.bindEvents();
    this.monitorVSync();
  }

  bindEvents() {
    this.viewport.addEventListener("scroll", () => {
      const shouldShow = this.viewport.scrollTop >= 320;
      if (shouldShow !== this.topBtnVisible) {
        this.topBtnVisible = shouldShow;
        this.topBtn.classList.toggle("hidden", !shouldShow);
      }
    }, { passive: true });
  }

  scrollToTop() {
    this.viewport.scrollTo({
      top: 0,
      behavior: "smooth"
    });
  }

  monitorVSync() {
    const tick = (now) => {
      this.frameCount++;
      if (now - this.lastFpsCheck >= 500) {
        const rawHz = Math.round((this.frameCount * 1000) / (now - this.lastFpsCheck));
        const snapRates = [60, 90, 120, 144];
        const snapped = snapRates.reduce((prev, curr) =>
          Math.abs(curr - rawHz) < Math.abs(prev - rawHz) ? curr : prev
        );
        if (snapped !== this.currentHz) {
          this.currentHz = snapped;
          this.hzBadge.textContent = `${this.currentHz} Hz`;
        }
        this.frameCount = 0;
        this.lastFpsCheck = now;
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
}

/**
 * 2. 120Hz VSync 同步「下拉重新整理 (Pull-to-Refresh)」手勢控制器
 */
class PullToRefreshController {
  constructor(viewportEl, contentEl, onRefresh) {
    this.viewport = viewportEl;
    this.content = contentEl;
    this.onRefresh = onRefresh;

    this.threshold = 68;
    this.maxPull = 112;
    this.startY = 0;
    this.pullDistance = 0;
    this.isPulling = false;
    this.isRefreshing = false;
    this.hasVibrated = false;
    this.rafPending = false;

    this.createIndicator();
    this.bindTouchEvents();
  }

  createIndicator() {
    this.indicator = document.createElement("div");
    this.indicator.className = "ptr-indicator";
    this.indicator.innerHTML = `
      <span class="ptr-spinner">↓</span>
      <span class="ptr-text">下拉更新最新情報</span>
    `;
    this.spinnerEl = this.indicator.querySelector(".ptr-spinner");
    this.textEl = this.indicator.querySelector(".ptr-text");
    this.viewport.insertBefore(this.indicator, this.content);
  }

  bindTouchEvents() {
    this.viewport.addEventListener("touchstart", (e) => {
      if (this.isRefreshing || this.viewport.scrollTop > 0) return;
      this.startY = e.touches[0].clientY;
      this.pullDistance = 0;
      this.isPulling = true;
      this.hasVibrated = false;
      this.content.classList.remove("is-snapping");
      this.indicator.classList.remove("is-snapping");
    }, { passive: true });

    this.viewport.addEventListener("touchmove", (e) => {
      if (!this.isPulling || this.isRefreshing) return;

      if (this.viewport.scrollTop > 0) {
        this.isPulling = false;
        this.resetPosition(false);
        return;
      }

      const rawDelta = e.touches[0].clientY - this.startY;
      if (rawDelta <= 0) {
        if (this.pullDistance > 0) this.resetPosition(false);
        return;
      }

      this.pullDistance = Math.min(this.maxPull, rawDelta * 0.48);

      if (!this.rafPending) {
        this.rafPending = true;
        requestAnimationFrame(() => {
          this.rafPending = false;
          if (!this.isPulling || this.isRefreshing) return;
          this.applyPullVisuals();
        });
      }
    }, { passive: true });

    this.viewport.addEventListener("touchend", async () => {
      if (!this.isPulling || this.isRefreshing) return;
      this.isPulling = false;

      if (this.pullDistance >= this.threshold) {
        await this.triggerRefresh();
      } else {
        this.resetPosition(true);
      }
    }, { passive: true });
  }

  applyPullVisuals() {
    const progress = Math.min(1, this.pullDistance / this.threshold);
    this.content.style.transform = `translate3d(0, ${this.pullDistance}px, 0)`;
    this.indicator.style.transform = `translate3d(0, ${this.pullDistance - 48}px, 0)`;
    this.indicator.style.opacity = `${progress}`;

    if (this.pullDistance >= this.threshold) {
      this.indicator.classList.add("ready");
      this.textEl.textContent = "放開立即同步 RSS";
      if (!this.hasVibrated && navigator.vibrate) {
        navigator.vibrate(12);
        this.hasVibrated = true;
      }
    } else {
      this.indicator.classList.remove("ready");
      this.textEl.textContent = "下拉更新最新情報";
      this.hasVibrated = false;
    }
  }

  async triggerRefresh() {
    this.isRefreshing = true;
    this.content.classList.add("is-snapping");
    this.indicator.classList.add("is-snapping", "refreshing");
    this.indicator.classList.remove("ready");

    this.content.style.transform = "translate3d(0, 52px, 0)";
    this.indicator.style.transform = "translate3d(0, 4px, 0)";
    this.indicator.style.opacity = "1";
    this.spinnerEl.textContent = "↻";
    this.textEl.textContent = "正在同步並清理舊來源...";

    const minDelay = new Promise((resolve) => setTimeout(resolve, 420));
    try {
      await Promise.all([this.onRefresh(), minDelay]);
    } finally {
      this.textEl.textContent = "同步完成";
      setTimeout(() => {
        this.indicator.classList.remove("refreshing");
        this.spinnerEl.textContent = "↓";
        this.resetPosition(true);
        this.isRefreshing = false;
      }, 220);
    }
  }

  resetPosition(smooth = true) {
    if (smooth) {
      this.content.classList.add("is-snapping");
      this.indicator.classList.add("is-snapping");
    }
    this.pullDistance = 0;
    this.content.style.transform = "translate3d(0, 0, 0)";
    this.indicator.style.transform = "translate3d(0, -48px, 0)";
    this.indicator.style.opacity = "0";
    this.indicator.classList.remove("ready");
  }
}

/**
 * 3. 預設 RSS 情報來源清單
 */
const DEFAULT_SOURCES = [
  { id: "gnn-acg", category: "anime", name: "巴哈姆特 GNN 動漫", url: "https://gnn.gamer.com.tw/rss.xml" },
  { id: "ann-news", category: "anime", name: "Anime News Network", url: "https://www.animenewsnetwork.com/all/rss.xml" },
  { id: "tw-cosplay", category: "cosplay", name: "台灣 Cosplay 場次速報", url: "https://news.google.com/rss/search?q=台灣+Cosplay+場次+OR+CWT+OR+開拓動漫祭&hl=zh-TW&gl=TW&ceid=TW:zh-Hant" },
  { id: "natalie-music", category: "jpop", name: "音楽ナタリー (J-POP)", url: "https://natalie.mu/music/feed/news" },
  { id: "jpop-tw", category: "jpop", name: "J-POP 演唱會與新曲情報", url: "https://news.google.com/rss/search?q=日本歌手+演唱會+OR+新曲+OR+J-POP&hl=zh-TW&gl=TW&ceid=TW:zh-Hant" }
];

/**
 * 4. 雙軌同步 RSS 聚合器（Google 帳號登入 + 我的最愛雲端雙向同步 + 離線重新下載）
 */
class NewsPlatformApp {
  constructor() {
    this.sources = this.loadSources();
    this.articles = [];
    this.savedArticles = this.loadSavedArticles();
    this.activeCategory = "all";
    this.searchQuery = "";
    this.isFetching = false;
    this.searchTimer = null;
    this.onlineSearchTimer = null;
    this.lastRenderHash = "";

    this.onlineSearchCache = new Map();
    this.isSearchingOnline = false;
    this.onlineSearchSeq = 0;

    this.currentUser = null;

    this.newsListEl = document.getElementById("news-list");
    this.statusBannerEl = document.getElementById("status-banner");
    this.modalEl = document.getElementById("rss-modal");

    const viewportEl = document.getElementById("scroll-viewport");
    const contentEl = document.getElementById("scroll-content");

    this.scroller = new NativeRefreshRateController(
      viewportEl,
      document.getElementById("hz-badge"),
      document.getElementById("btn-top")
    );

    this.ptr = new PullToRefreshController(
      viewportEl,
      contentEl,
      () => this.fetchLiveRSS(false)
    );

    this.ensureAuthButton();
    this.ensureSavedTab();
    this.createReaderModal();
    this.bindUI();
    this.initCloudSync();
    this.initData();
  }

  // 在頂部導覽列自動建立 Google 登入按鈕
  ensureAuthButton() {
    const actionsEl = document.querySelector(".header-actions");
    if (!actionsEl || document.getElementById("btn-google-auth")) return;

    const btn = document.createElement("button");
    btn.type = "button";
    btn.id = "btn-google-auth";
    btn.className = "auth-pill-btn";
    btn.textContent = "Google 登入";
    btn.addEventListener("click", () => this.handleAuthButtonClick());

    const refreshBtn = document.getElementById("btn-refresh");
    actionsEl.insertBefore(btn, refreshBtn || actionsEl.firstChild);
    this.authBtnEl = btn;
  }

  updateAuthButtonUI(user) {
    if (!this.authBtnEl) return;
    if (user) {
      const displayName = (user.displayName || user.email || "已登入").split(" ")[0];
      const avatarHtml = user.photoURL
        ? `<img class="auth-avatar" src="${this.escapeHtml(user.photoURL)}" alt="" />`
        : "🟢";
      this.authBtnEl.classList.add("is-logged-in");
      this.authBtnEl.innerHTML = `${avatarHtml}<span>${this.escapeHtml(displayName)}</span>`;
      this.authBtnEl.title = `已登入：${user.email || displayName}（點擊登出）`;
    } else {
      this.authBtnEl.classList.remove("is-logged-in");
      this.authBtnEl.textContent = "Google 登入";
      this.authBtnEl.title = "登入 Google 帳號同步我的最愛與訂閱";
    }
  }

  async handleAuthButtonClick() {
    if (!window.cloudSync || !window.cloudSync.isConfigured) {
      alert("請先在 GitHub 新增 firebase-sync.js 並填入你的 Firebase 設定碼，即可啟用 Google 帳號同步。");
      return;
    }

    if (this.currentUser) {
      const confirmLogout = confirm(
        `目前已登入 Google 帳號（${this.currentUser.email || this.currentUser.displayName}）。\n確定要登出嗎？（本機已下載的離線內容仍會保留）`
      );
      if (!confirmLogout) return;
      await window.cloudSync.logout();
      this.setStatus("已登出 Google 帳號", false);
      return;
    }

    try {
      this.setStatus("正在開啟 Google 帳號登入視窗...", true);
      await window.cloudSync.login();
    } catch (err) {
      this.setStatus(`Google 登入未完成：${err?.message || "請稍後再試"}`, false);
    }
  }

  async initCloudSync() {
    try {
      await import("./firebase-sync.js");
    } catch (_) {
      return;
    }

    if (!window.cloudSync) return;

    window.cloudSync.init(async (user) => {
      this.currentUser = user;
      this.updateAuthButtonUI(user);

      if (user) {
        await this.syncWithGoogleCloud();
      } else {
        this.render(true);
      }
    });
  }

  // 登入後雙向合併：本地我的最愛 ↔ Google 雲端 + 訂閱來源
  async syncWithGoogleCloud() {
    if (!this.currentUser || !window.cloudSync) return;
    this.setStatus("正在與 Google 帳號同步我的最愛與訂閱來源...", true);

    try {
      // 1. 合併「我的最愛」
      const cloudFavorites = await window.cloudSync.fetchAllFavorites();
      const mergedMap = new Map();

      // 先放入雲端資料
      cloudFavorites.forEach((item) => {
        const hasText = Array.isArray(item.offlineParagraphs) && item.offlineParagraphs.length > 0;
        mergedMap.set(item.id, {
          ...item,
          offlineStatus: hasText ? "ready" : "cloud-only",
          cloudSynced: true
        });
      });

      // 再合併本機已存在的最愛（保留本機已抓好的完整離線段落，並把未上傳的補傳至雲端）
      const toUpload = [];
      this.savedArticles.forEach((localItem) => {
        const cloudItem = mergedMap.get(localItem.id);
        if (!cloudItem) {
          const updated = { ...localItem, cloudSynced: true };
          mergedMap.set(localItem.id, updated);
          toUpload.push(updated);
        } else {
          const localHasText = Array.isArray(localItem.offlineParagraphs) && localItem.offlineParagraphs.length > 0;
          const mergedItem = {
            ...cloudItem,
            ...localItem,
            offlineParagraphs: localHasText ? localItem.offlineParagraphs : (cloudItem.offlineParagraphs || []),
            offlineStatus: (localHasText || (cloudItem.offlineParagraphs || []).length > 0) ? "ready" : "cloud-only",
            cloudSynced: true
          };
          mergedMap.set(localItem.id, mergedItem);
          if (localHasText && (!cloudItem.offlineParagraphs || cloudItem.offlineParagraphs.length === 0)) {
            toUpload.push(mergedItem);
          }
        }
      });

      this.savedArticles = Array.from(mergedMap.values()).sort(
        (a, b) => (b.savedAt || 0) - (a.savedAt || 0)
      );
      this.persistSavedArticles();

      if (toUpload.length > 0) {
        await Promise.allSettled(toUpload.map((it) => window.cloudSync.syncFavoriteItem(it)));
      }

      // 2. 合併自訂 RSS 訂閱來源
      const cloudSources = await window.cloudSync.fetchSources();
      if (Array.isArray(cloudSources) && cloudSources.length > 0) {
        const srcMap = new Map();
        [...cloudSources, ...this.sources].forEach((s) => {
          if (s && s.url) srcMap.set(s.url, s);
        });
        this.sources = Array.from(srcMap.values());
        this.saveSources();
      } else if (this.sources.length > 0) {
        await window.cloudSync.syncSources(this.sources);
      }

      this.render(true);
      this.setStatus(
        `Google 帳號同步完成（我的最愛共 ${this.savedArticles.length} 筆）`,
        false,
        this.activeCategory === "saved" ? this.savedArticles.length : this.articles.length
      );
    } catch (err) {
      this.setStatus(`雲端同步發生錯誤：${err?.message || "請檢查 Firestore 權限"}`, false);
    }
  }

  loadSources() {
    try {
      const saved = localStorage.getItem("custom_rss_sources_v1");
      return saved ? JSON.parse(saved) : [...DEFAULT_SOURCES];
    } catch (_) {
      return [...DEFAULT_SOURCES];
    }
  }

  saveSources() {
    try {
      localStorage.setItem("custom_rss_sources_v1", JSON.stringify(this.sources));
    } catch (_) {}
    if (this.currentUser && window.cloudSync) {
      window.cloudSync.syncSources(this.sources).catch(() => {});
    }
  }

  loadLocalArticles() {
    try {
      const cached = localStorage.getItem("cached_articles_v2");
      return cached ? JSON.parse(cached) : [];
    } catch (_) {
      return [];
    }
  }

  saveLocalArticles(items) {
    try {
      localStorage.setItem("cached_articles_v2", JSON.stringify(items.slice(0, 120)));
    } catch (_) {}
  }

  loadSavedArticles() {
    try {
      const saved = localStorage.getItem("saved_offline_articles_v1");
      return saved ? JSON.parse(saved) : [];
    } catch (_) {
      return [];
    }
  }

  persistSavedArticles() {
    try {
      localStorage.setItem("saved_offline_articles_v1", JSON.stringify(this.savedArticles));
    } catch (_) {
      this.setStatus("本機離線儲存空間已滿，請先移除部分舊收藏", false, this.savedArticles.length);
    }
    this.updateSavedTabCount();
  }

  ensureSavedTab() {
    const tabsEl = document.getElementById("category-tabs");
    if (!tabsEl) return;
    let savedTab = tabsEl.querySelector('[data-category="saved"]');
    if (!savedTab) {
      savedTab = document.createElement("button");
      savedTab.className = "tab";
      savedTab.dataset.category = "saved";
      tabsEl.appendChild(savedTab);
    }
    this.updateSavedTabCount();
  }

  updateSavedTabCount() {
    const savedTab = document.querySelector('#category-tabs [data-category="saved"]');
    if (savedTab) {
      savedTab.textContent = `⭐ 我的最愛 (${this.savedArticles.length})`;
    }
  }

  createReaderModal() {
    if (document.getElementById("offline-reader-modal")) return;
    const dialog = document.createElement("dialog");
    dialog.id = "offline-reader-modal";
    dialog.className = "reader-modal";
    dialog.innerHTML = `
      <div class="reader-shell">
        <div class="reader-header">
          <span class="reader-tag" id="reader-status-tag">⭐ 已存為離線最愛</span>
          <button class="icon-btn" id="btn-close-reader" aria-label="關閉">✕</button>
        </div>
        <div class="reader-body" id="reader-body"></div>
        <div class="reader-footer">
          <button class="btn-danger-soft" id="btn-reader-remove">🗑️ 移除最愛</button>
          <div class="reader-footer-right">
            <button type="button" class="btn-redownload-offline" id="btn-reader-redownload">🔄 重新下載</button>
            <a class="btn-read-offline" id="btn-reader-origin" href="#" target="_blank" rel="noopener noreferrer">原文 ↗</a>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(dialog);
    this.readerModalEl = dialog;

    dialog.querySelector("#btn-close-reader").addEventListener("click", () => {
      dialog.close();
    });

    dialog.addEventListener("click", (e) => {
      if (e.target === dialog) dialog.close();
    });
  }

  isArticleSaved(articleId) {
    return this.savedArticles.some((item) => item.id === articleId);
  }

  getSavedArticle(articleId) {
    return this.savedArticles.find((item) => item.id === articleId) || null;
  }

  findArticleById(articleId) {
    const fromSaved = this.getSavedArticle(articleId);
    if (fromSaved) return fromSaved;

    const fromFeed = this.articles.find((item) => item.id === articleId);
    if (fromFeed) return fromFeed;

    for (const list of this.onlineSearchCache.values()) {
      const found = list.find((item) => item.id === articleId);
      if (found) return found;
    }
    return null;
  }

  // 加入 / 移除「我的最愛（離線保存）」並同步至 Google 帳號
  async toggleSaveArticle(articleId) {
    const existingIdx = this.savedArticles.findIndex((item) => item.id === articleId);

    if (existingIdx !== -1) {
      const removed = this.savedArticles[existingIdx];
      this.savedArticles.splice(existingIdx, 1);
      this.persistSavedArticles();
      this.render(true);
      this.setStatus(`已從我的最愛移除「${removed.title.slice(0, 14)}...」`, false);

      if (this.currentUser && window.cloudSync) {
        window.cloudSync.removeFavoriteItem(articleId).catch(() => {});
      }
      return;
    }

    const target = this.findArticleById(articleId);
    if (!target) return;

    const offlineEntry = {
      ...target,
      savedAt: Date.now(),
      offlineStatus: "fetching",
      offlineParagraphs: [],
      cloudSynced: Boolean(this.currentUser)
    };

    this.savedArticles.unshift(offlineEntry);
    this.persistSavedArticles();
    this.render(true);
    this.setStatus("已加入我的最愛，正在擷取離線內文並同步...", true);

    const paragraphs = await this.fetchArticleFullText(target.link);
    const currentItem = this.getSavedArticle(articleId);
    if (!currentItem) return;

    currentItem.offlineParagraphs = paragraphs;
    currentItem.offlineStatus = paragraphs.length > 0 ? "ready" : "summary-only";
    this.persistSavedArticles();
    this.render(true);

    if (this.currentUser && window.cloudSync) {
      try {
        await window.cloudSync.syncFavoriteItem(currentItem);
        currentItem.cloudSynced = true;
        this.persistSavedArticles();
        this.setStatus(
          paragraphs.length > 0
            ? `已保存離線全文並同步至 Google 帳號（共 ${paragraphs.length} 段）`
            : "已保存至我的最愛並同步至 Google 帳號",
          false
        );
      } catch (_) {
        this.setStatus("已存為本機離線內容（雲端同步將在連網後重試）", false);
      }
    } else {
      this.setStatus(
        paragraphs.length > 0
          ? `已離線保存完整內文（共 ${paragraphs.length} 段，登入 Google 可跨裝置同步）`
          : "已加入本機我的最愛（登入 Google 可跨裝置同步）",
        false
      );
    }
  }

  // 針對指定最愛文章重新下載離線內容（適用於換裝置登入後重新抓取）
  async redownloadOfflineArticle(articleId, reopenReader = false) {
    const item = this.getSavedArticle(articleId);
    if (!item) return;

    if (!navigator.onLine) {
      this.setStatus("目前為離線狀態，請連線網路後再重新下載內文", false);
      return;
    }

    item.offlineStatus = "fetching";
    this.render(true);
    this.setStatus(`正在重新下載「${item.title.slice(0, 14)}...」離線內容...`, true);

    const paragraphs = await this.fetchArticleFullText(item.link);
    const latest = this.getSavedArticle(articleId);
    if (!latest) return;

    latest.offlineParagraphs = paragraphs;
    latest.offlineStatus = paragraphs.length > 0 ? "ready" : "summary-only";
    latest.savedAt = Date.now();
    this.persistSavedArticles();
    this.render(true);

    if (this.currentUser && window.cloudSync) {
      window.cloudSync.syncFavoriteItem(latest).catch(() => {});
    }

    this.setStatus(
      paragraphs.length > 0
        ? `重新下載完成！已儲存 ${paragraphs.length} 段完整內文供離線閱讀`
        : "已完成更新（原網站僅提供摘要內容）",
      false
    );

    if (reopenReader && this.readerModalEl?.open) {
      this.openOfflineReader(articleId);
    }
  }
   // 一鍵批量重新下載所有「我的最愛」離線內容
  async redownloadAllFavorites() {
    if (this.savedArticles.length === 0) return;
    if (!navigator.onLine) {
      this.setStatus("目前為離線狀態，無法重新下載", false);
      return;
    }

    this.setStatus(`正在批量重新下載 ${this.savedArticles.length} 筆最愛的離線內容...`, true);
    for (const item of [...this.savedArticles]) {
      await this.redownloadOfflineArticle(item.id, false);
    }
    this.setStatus(`全部 ${this.savedArticles.length} 筆最愛離線內容已重新下載完成`, false, this.savedArticles.length);
  }

  async fetchArticleFullText(url) {
    if (!url || url === "#" || !navigator.onLine) return [];

    const proxies = [
      (u) => `https://api.allorigins.win/raw?url=${encodeURIComponent(u)}`,
      (u) => `https://corsproxy.io/?${encodeURIComponent(u)}`
    ];

    for (const buildProxy of proxies) {
      try {
        const res = await this.fetchWithTimeout(buildProxy(url), 7500);
        if (!res.ok) continue;
        const html = await res.text();
        if (!html || html.length < 300) continue;

        const doc = new DOMParser().parseFromString(html, "text/html");
        doc.querySelectorAll("script, style, nav, header, footer, aside, iframe, noscript, form").forEach((el) => el.remove());

        const root = doc.querySelector("article, [role='main'], main, .article-content, .news-content, .entry-content") || doc.body;
        if (!root) continue;

        const seen = new Set();
        const paragraphs = [];
        root.querySelectorAll("p, h2, h3").forEach((node) => {
          const text = node.textContent.replace(/\s+/g, " ").trim();
          if (text.length >= 16 && text.length <= 800 && !seen.has(text)) {
            seen.add(text);
            paragraphs.push(text);
          }
        });

        if (paragraphs.length >= 2) {
          return paragraphs.slice(0, 35);
        }
      } catch (_) {}
    }

    return [];
  }

  openOfflineReader(articleId) {
    const item = this.findArticleById(articleId);
    if (!item || !this.readerModalEl) return;

    const bodyEl = this.readerModalEl.querySelector("#reader-body");
    const statusTagEl = this.readerModalEl.querySelector("#reader-status-tag");
    const originBtnEl = this.readerModalEl.querySelector("#btn-reader-origin");
    const removeBtnEl = this.readerModalEl.querySelector("#btn-reader-remove");
    const redownloadBtnEl = this.readerModalEl.querySelector("#btn-reader-redownload");

    const savedAtText = item.savedAt
      ? new Date(item.savedAt).toLocaleString("zh-TW", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })
      : "即時檢視";

    const tagsHtml = (item.tags || [])
      .map((tag) => `<span class="info-pill">${this.escapeHtml(tag)}</span>`)
      .join("");

    const paragraphs = Array.isArray(item.offlineParagraphs) ? item.offlineParagraphs : [];
    const contentHtml = paragraphs.length > 0
      ? paragraphs.map((p) => `<p>${this.escapeHtml(p)}</p>`).join("")
      : `
        <p>${this.escapeHtml(item.summary || "此文章無額外摘要內容。")}</p>
        <div class="reader-notice">
          💡 若你是從其他裝置透過 Google 帳號同步此篇最愛，可點擊下方「🔄 重新下載」將完整內文抓取到本機離線空間。
        </div>
      `;

    statusTagEl.textContent = paragraphs.length > 0
      ? `⭐ 已存為離線最愛（${paragraphs.length} 段全文）`
      : "⭐ 已存為離線最愛（摘要模式）";

    bodyEl.innerHTML = `
      <div class="reader-meta">
        <span>來源：${this.escapeHtml(item.sourceName || "RSS 情報")}</span>
        <span>·</span>
        <span>保存時間：${savedAtText}</span>
      </div>
      <h2 class="reader-title">${this.escapeHtml(item.title)}</h2>
      ${tagsHtml ? `<div class="card-tags">${tagsHtml}</div>` : ""}
      <div class="reader-content">${contentHtml}</div>
    `;

    originBtnEl.href = item.link || "#";
    removeBtnEl.onclick = () => {
      this.toggleSaveArticle(item.id);
      this.readerModalEl.close();
    };
    redownloadBtnEl.onclick = () => {
      this.redownloadOfflineArticle(item.id, true);
    };

    this.readerModalEl.showModal();
  }

  filterByActiveSources(items) {
    if (!Array.isArray(items) || this.sources.length === 0) return [];
    const activeIds = this.sources.map((s) => s.id);
    const activeNames = new Set(this.sources.map((s) => s.name));
    return items.filter(
      (item) =>
        activeNames.has(item.sourceName) ||
        activeIds.some((id) => item.id?.startsWith(`${id}-`))
    );
  }

  setStatus(text, isSyncing = false, count = null) {
    this.statusBannerEl.classList.toggle("is-syncing", isSyncing);
    const countHtml = typeof count === "number" ? `<span class="status-count">${count} 則</span>` : "";
    this.statusBannerEl.innerHTML = `
      <span class="status-left">
        <span class="status-dot"></span>
        <span>${this.escapeHtml(text)}</span>
      </span>
      ${countHtml}
    `;
  }

  renderSkeletons(count = 4) {
    this.newsListEl.innerHTML = Array.from({ length: count }).map(() => `
      <div class="skeleton-card">
        <div class="skeleton-line w-35"></div>
        <div class="skeleton-line w-90"></div>
        <div class="skeleton-line w-70"></div>
      </div>
    `).join("");
  }

  bindUI() {
    document.getElementById("category-tabs").addEventListener("click", (e) => {
      if (!e.target.classList.contains("tab")) return;
      document.querySelectorAll(".tab").forEach((t) => t.classList.remove("active"));
      e.target.classList.add("active");
      this.activeCategory = e.target.dataset.category;
      this.scroller.scrollToTop();
      this.handleSearchOrRender();
    });

    document.getElementById("search-input").addEventListener("input", (e) => {
      clearTimeout(this.searchTimer);
      clearTimeout(this.onlineSearchTimer);
      const val = e.target.value.trim();

      this.searchTimer = setTimeout(() => {
        this.searchQuery = val;
        this.handleSearchOrRender();
      }, 150);
    });
// 卡片內「加入最愛」「離線閱讀」「重新下載」「全部重新下載」事件委派
    this.newsListEl.addEventListener("click", (e) => {
      const batchBtn = e.target.closest("#btn-batch-redownload");
      if (batchBtn) {
        e.preventDefault();
        this.redownloadAllFavorites();
        return;
      }

      const saveBtn = e.target.closest(".btn-save-offline");
      if (saveBtn) {
        e.preventDefault();
        e.stopPropagation();
        this.toggleSaveArticle(saveBtn.dataset.id);
        return;
      }

      const readBtn = e.target.closest(".btn-read-offline");
      if (readBtn) {
        e.preventDefault();
        e.stopPropagation();
        this.openOfflineReader(readBtn.dataset.id);
        return;
      }

      const redownloadBtn = e.target.closest(".btn-redownload-offline");
      if (redownloadBtn) {
        e.preventDefault();
        e.stopPropagation();
        this.redownloadOfflineArticle(redownloadBtn.dataset.id, false);
        return;
      }

      const titleLink = e.target.closest(".card-title-link");
      if (titleLink && (this.activeCategory === "saved" || !navigator.onLine)) {
        const card = titleLink.closest(".news-card");
        if (card && this.isArticleSaved(card.dataset.id)) {
          e.preventDefault();
          this.openOfflineReader(card.dataset.id);
        }
      }
    });

    document.getElementById("btn-top").addEventListener("click", () => {
      this.scroller.scrollToTop();
    });

    document.getElementById("btn-refresh").addEventListener("click", () => {
      if (this.activeCategory === "saved" && this.currentUser) {
        this.syncWithGoogleCloud();
      } else if (this.searchQuery && this.getLocalFiltered().length === 0) {
        this.onlineSearchCache.delete(this.searchQuery.toLowerCase());
        this.triggerGoogleOnlineSearch(this.searchQuery);
      } else {
        this.fetchLiveRSS(false);
      }
    });

    document.getElementById("btn-rss-settings").addEventListener("click", () => {
      this.renderSourceList();
      this.modalEl.showModal();
    });

    document.getElementById("btn-close-modal").addEventListener("click", () => {
      this.modalEl.close();
    });

    document.getElementById("add-rss-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const category = document.getElementById("rss-category").value;
      const name = document.getElementById("rss-name").value.trim();
      const url = document.getElementById("rss-url").value.trim();

      this.sources.push({ id: `custom-${Date.now()}`, category, name, url });
      this.saveSources();
      this.renderSourceList();
      e.target.reset();
      this.fetchLiveRSS(false);
    });
  }

  getLocalFiltered() {
    const q = this.searchQuery.toLowerCase();
    const pool = this.activeCategory === "saved" ? this.savedArticles : this.articles;

    return pool.filter((item) => {
      const matchCat = this.activeCategory === "all" ||
                       this.activeCategory === "saved" ||
                       item.category === this.activeCategory;
      const matchQuery = !q ||
        item.title.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q) ||
        (item.tags || []).some((t) => t.toLowerCase().includes(q)) ||
        (item.offlineParagraphs || []).some((p) => p.toLowerCase().includes(q));
      return matchCat && matchQuery;
    });
  }

  handleSearchOrRender() {
    const localMatches = this.getLocalFiltered();

    if (this.activeCategory === "saved") {
      this.isSearchingOnline = false;
      const syncHint = this.currentUser
        ? `已與 Google 帳號同步（${this.currentUser.email || "已登入"}）`
        : "未登入 Google（僅存於本機，登入可跨裝置同步）";
      this.setStatus(syncHint, false, localMatches.length);
      this.render(true);
      return;
    }

    if (!this.searchQuery || localMatches.length > 0) {
      this.isSearchingOnline = false;
      this.onlineSearchSeq++;
      this.render(true);
      return;
    }

    const cacheKey = this.searchQuery.toLowerCase();
    if (this.onlineSearchCache.has(cacheKey)) {
      this.isSearchingOnline = false;
      this.render(true);
      return;
    }

    this.isSearchingOnline = true;
    this.render(true);

    clearTimeout(this.onlineSearchTimer);
    const querySnapshot = this.searchQuery;
    this.onlineSearchTimer = setTimeout(() => {
      this.triggerGoogleOnlineSearch(querySnapshot);
    }, 320);
  }

  async triggerGoogleOnlineSearch(query) {
    if (!query) return;
    const seq = ++this.onlineSearchSeq;
    const cacheKey = query.toLowerCase();

    this.isSearchingOnline = true;
    this.setStatus(`app 內無結果，正在透過 Google 線上搜尋「${query}」...`, true);
    this.renderSkeletons(3);

    const googleRssUrl = `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=zh-TW&gl=TW&ceid=TW:zh-Hant`;
    const virtualSource = {
      id: "google-live-search",
      category: "google",
      name: "Google 線上搜尋"
    };

    const rawItems = await this.fetchSingleSource(virtualSource, googleRssUrl);
    if (seq !== this.onlineSearchSeq) return;

    const cleanedItems = rawItems.map((item) => {
      let cleanTitle = item.title;
      let publisher = "Google 線上搜尋";
      const dashIdx = cleanTitle.lastIndexOf(" - ");
      if (dashIdx > 0 && dashIdx > cleanTitle.length - 28) {
        publisher = cleanTitle.slice(dashIdx + 3).trim();
        cleanTitle = cleanTitle.slice(0, dashIdx).trim();
      }

      const combinedText = `${cleanTitle} ${item.summary}`;
      let detectedType = "google";
      if (/Cosplay|CWT|FF\d+|PF\d+|場次|同人/i.test(combinedText)) detectedType = "cosplay";
      else if (/動畫|新番|漫畫|劇場版|聲優|第二季/i.test(combinedText)) detectedType = "anime";
      else if (/演唱會|新曲|單曲|專輯|J-POP|巡演/i.test(combinedText)) detectedType = "jpop";

      return {
        ...item,
        title: cleanTitle,
        sourceName: publisher,
        isGoogleResult: true,
        tags: this.extractMetadata(detectedType, combinedText)
      };
    });

    this.onlineSearchCache.set(cacheKey, cleanedItems);
    this.isSearchingOnline = false;

    if (cleanedItems.length > 0) {
      this.setStatus(`Google 線上搜尋結果：「${query}」`, false, cleanedItems.length);
    } else {
      this.setStatus(`Google 線上新聞無「${query}」直接報導`, false, 0);
    }

    this.render(true);
  }

  async initData() {
    if (this.sources.length === 0) {
      this.articles = [];
      this.saveLocalArticles([]);
      this.setStatus("尚未訂閱任何 RSS 來源，可切換至「我的最愛」或新增來源", false, 0);
      this.render(true);
      return;
    }

    const localCached = this.filterByActiveSources(this.loadLocalArticles());
    if (localCached.length > 0) {
      this.articles = localCached;
      this.saveLocalArticles(this.articles);
      this.render(true);
    } else {
      this.renderSkeletons();
    }

    try {
      const res = await this.fetchWithTimeout(`./data/feeds.json?t=${Date.now()}`, 5000);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.items) && data.items.length > 0) {
          const validServerItems = this.filterByActiveSources(data.items);
          this.articles = this.mergeArticles(this.articles, validServerItems);
          this.saveLocalArticles(this.articles);
          this.render();
        }
      }
    } catch (_) {}

    await this.fetchLiveRSS(this.articles.length > 0);
  }

  async fetchWithTimeout(url, timeoutMs = 8000) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await fetch(url, { signal: controller.signal, cache: "no-store" });
    } finally {
      clearTimeout(timer);
    }
  }

  async fetchLiveRSS(isBackground = false) {
    if (this.activeCategory === "saved") {
      if (this.currentUser) {
        await this.syncWithGoogleCloud();
      } else {
        this.setStatus("我的最愛（登入 Google 帳號可跨裝置同步）", false, this.savedArticles.length);
        this.render(true);
      }
      return;
    }

    const prevCount = this.articles.length;
    this.articles = this.filterByActiveSources(this.articles);
    if (this.articles.length !== prevCount) {
      this.saveLocalArticles(this.articles);
      this.render(true);
    }

    if (this.sources.length === 0) {
      this.articles = [];
      this.saveLocalArticles([]);
      this.setStatus("尚未訂閱任何 RSS 來源，請點擊右上角 ⚙️ 新增", false, 0);
      this.render(true);
      return;
    }

    if (this.isFetching) return;
    this.isFetching = true;

    this.setStatus(
      isBackground ? "正在背景同步最新即時情報..." : "正在連線各 RSS 來源抓取最新消息...",
      true,
      this.articles.length
    );

    const results = await Promise.allSettled(
      this.sources.map((src) => this.fetchSingleSource(src))
    );

    const liveItems = [];
    results.forEach((res) => {
      if (res.status === "fulfilled" && Array.isArray(res.value)) {
        liveItems.push(...res.value);
      }
    });

    this.isFetching = false;

    if (liveItems.length > 0) {
      this.articles = this.filterByActiveSources(this.mergeArticles(this.articles, liveItems));
      this.saveLocalArticles(this.articles);
      const timeNow = new Date().toLocaleTimeString("zh-TW", { hour: "2-digit", minute: "2-digit" });
      this.setStatus(`即時同步完成 · ${timeNow} 更新`, false, this.articles.length);
      this.render();
    } else if (this.articles.length > 0) {
      this.articles = this.filterByActiveSources(this.articles);
      this.saveLocalArticles(this.articles);
      this.render();
      this.setStatus("已顯示快取情報（部分來源暫時限流）", false, this.articles.length);
    } else if (this.savedArticles.length > 0) {
      this.setStatus("目前為離線狀態，可點擊「⭐ 我的最愛」閱讀已存文章", false, this.savedArticles.length);
      this.render(true);
    } else {
      this.setStatus("目前無法連線至 RSS 來源，顯示離線範例", false, 3);
      this.articles = this.getFallbackItems();
      this.render(true);
    }
  }

  async fetchSingleSource(source, overrideUrl = null) {
    const targetUrl = overrideUrl || source.url;

    try {
      const r2jUrl = `https://api.rss2json.com/v1/api.json?rss_url=${encodeURIComponent(targetUrl)}`;
      const res = await this.fetchWithTimeout(r2jUrl, 7500);
      if (res.ok) {
        const data = await res.json();
        if (data.status === "ok" && Array.isArray(data.items) && data.items.length > 0) {
          return data.items.slice(0, 15).map((item) => {
            const title = (item.title || "無標題").trim();
            const cleanSummary = (item.description || item.content || "")
              .replace(/<[^>]*>/g, "")
              .replace(/\s+/g, " ")
              .trim();
            const pubTime = item.pubDate
              ? new Date(item.pubDate.replace(" ", "T") + "Z").getTime()
              : Date.now();

            return {
              id: `${source.id}-${item.link || title}`,
              category: source.category,
              sourceName: source.name,
              title,
              link: item.link || "#",
              summary: cleanSummary.slice(0, 120),
              pubDate: Number.isNaN(pubTime) ? Date.now() : pubTime,
              tags: this.extractMetadata(source.category, `${title} ${cleanSummary}`)
            };
          });
        }
      }
    } catch (_) {}

    const xmlProxies = [
      (u) => `https://api.allorigins.win/raw?url=${encodeURIComponent(u)}`,
      (u) => `https://corsproxy.io/?${encodeURIComponent(u)}`
    ];

    for (const buildProxy of xmlProxies) {
      try {
        const res = await this.fetchWithTimeout(buildProxy(targetUrl), 7500);
        if (!res.ok) continue;
        const xmlText = await res.text();
        const xmlDoc = new DOMParser().parseFromString(xmlText, "text/xml");
        const entries = [...xmlDoc.querySelectorAll("item, entry")].slice(0, 15);
        if (entries.length === 0) continue;

        return entries.map((node) => {
          const title = node.querySelector("title")?.textContent?.trim() || "無標題";
          const link = node.querySelector("link")?.textContent?.trim() ||
                       node.querySelector("link")?.getAttribute("href") || "#";
          const rawDesc = node.querySelector("description, summary, content")?.textContent || "";
          const pubDateStr = node.querySelector("pubDate, updated, published")?.textContent || "";
          const cleanSummary = rawDesc.replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();
          const parsedTime = pubDateStr ? new Date(pubDateStr).getTime() : Date.now();

          return {
            id: `${source.id}-${link}`,
            category: source.category,
            sourceName: source.name,
            title,
            link,
            summary: cleanSummary.slice(0, 120),
            pubDate: Number.isNaN(parsedTime) ? Date.now() : parsedTime,
            tags: this.extractMetadata(source.category, `${title} ${cleanSummary}`)
          };
        });
      } catch (_) {}
    }

    return [];
  }

  mergeArticles(existingList, incomingList) {
    const map = new Map();
    [...existingList, ...incomingList].forEach((item) => {
      const key = item.title.replace(/\s+/g, "").toLowerCase();
      const prev = map.get(key);
      if (!prev || item.pubDate >= prev.pubDate) {
        map.set(key, item);
      }
    });
    return Array.from(map.values()).sort((a, b) => b.pubDate - a.pubDate);
  }

  extractMetadata(category, text) {
    const tags = [];

    if (category === "cosplay") {
      const venueMatch = text.match(/(花博爭艷館|台大體育館|南港展覽館|世貿一館|高雄駁二|台中文化創意產業園區|松山文創園區|華山1914)/);
      const priceMatch = text.match(/(NT\$\s?\d+|免費入場|單日票\s?\d+元?|\d{3}\s?元)/i);
      const eventMatch = text.match(/(CWT-?\d*|FF\d+|PF\d+|GJ\d+|Fancy Frontier)/i);

      if (eventMatch) tags.push(`🎭 ${eventMatch[0].toUpperCase()}`);
      tags.push(`📍 ${venueMatch ? venueMatch[0] : "台灣場次（詳見內文）"}`);
      tags.push(`🎫 ${priceMatch ? priceMatch[0] : "票價依官方公告"}`);
    } else if (category === "anime") {
      if (/第二季|第2期|續篇|續作|劇場版|動畫化/.test(text)) tags.push("🔥 續作 / 動畫化公告");
      if (/新番|PV|視覺圖|聲優|放送/.test(text)) tags.push("📺 新番情報");
    } else if (category === "jpop") {
      if (/演唱會|巡演|LIVE|TOUR|巨蛋|Zepp|小巨蛋/i.test(text)) tags.push("🎤 演唱會 / 巡演");
      if (/新曲|單曲|專輯|MV|配信|發行/.test(text)) tags.push("🎵 新曲發送");
    }

    return tags;
  }

  escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  renderCardHtml(item, isFavoriteView = false) {
    const catLabelMap = {
      anime: { text: "日本動漫", badgeCls: "badge-anime", cardCls: "card-anime" },
      cosplay: { text: "台灣 Cosplay", badgeCls: "badge-cosplay", cardCls: "card-cosplay" },
      jpop: { text: "J-POP 藝人", badgeCls: "badge-jpop", cardCls: "card-jpop" },
      google: { text: "🌐 Google 線上", badgeCls: "badge-google", cardCls: "card-google" }
    };

    const cat = catLabelMap[item.category] || catLabelMap.anime;
    const timeText = new Date(item.pubDate).toLocaleDateString("zh-TW", {
      month: "short", day: "numeric", hour: "2-digit", minute: "2-digit"
    });
    const tagsHtml = (item.tags || [])
      .map((tag) => `<span class="info-pill">${this.escapeHtml(tag)}</span>`)
      .join("");

    const savedItem = this.getSavedArticle(item.id);
    const isSaved = Boolean(savedItem);
    const isFetchingText = savedItem?.offlineStatus === "fetching";

    const saveBtnClass = isFetchingText
      ? "btn-save-offline is-fetching"
      : isSaved
        ? "btn-save-offline is-saved"
        : "btn-save-offline";

    const saveBtnLabel = isFetchingText
      ? "⏳ 下載內文中..."
      : isSaved
        ? "⭐ 已在最愛"
        : "☆ 加入最愛";

    const readBtnHtml = isSaved
      ? `<button type="button" class="btn-read-offline" data-id="${this.escapeHtml(item.id)}">📖 離線閱讀</button>`
      : "";

    const redownloadBtnHtml = (isSaved && isFavoriteView)
      ? `<button type="button" class="btn-redownload-offline ${isFetchingText ? "is-fetching" : ""}" data-id="${this.escapeHtml(item.id)}">🔄 重新下載</button>`
      : "";

    return `
      <div class="news-card ${cat.cardCls} ${isSaved ? "is-saved" : ""}" data-id="${this.escapeHtml(item.id)}">
        <div class="card-meta">
          <span class="badge ${cat.badgeCls}">${cat.text} · ${this.escapeHtml(item.sourceName)}</span>
          <span class="card-time">${timeText}</span>
        </div>
        <a class="card-title-link" href="${this.escapeHtml(item.link)}" target="_blank" rel="noopener noreferrer">
          <h2 class="card-title">${this.escapeHtml(item.title)}</h2>
        </a>
        ${item.summary ? `<p class="card-summary">${this.escapeHtml(item.summary)}</p>` : ""}
        ${tagsHtml ? `<div class="card-tags">${tagsHtml}</div>` : ""}
        <div class="card-footer">
          <div class="card-actions-left">
            <button type="button" class="${saveBtnClass}" data-id="${this.escapeHtml(item.id)}">${saveBtnLabel}</button>
            ${readBtnHtml}
            ${redownloadBtnHtml}
          </div>
          <a class="btn-open-origin" href="${this.escapeHtml(item.link)}" target="_blank" rel="noopener noreferrer">原文 ↗</a>
        </div>
      </div>
    `;
  }

  render(force = false) {
    const localFiltered = this.getLocalFiltered();
    // 情況 A：在「⭐ 我的最愛」分頁
    if (this.activeCategory === "saved") {
      if (localFiltered.length === 0) {
        this.newsListEl.innerHTML = `
          <div class="empty-card">
            <div>${this.searchQuery ? `我的最愛中找不到「${this.escapeHtml(this.searchQuery)}」` : "目前我的最愛還沒有任何文章"}</div>
            <div>點擊情報卡片下方的「☆ 加入最愛」即可離線保存並同步至 Google 帳號</div>
          </div>
        `;
        return;
      }

      const toolbarHtml = `
        <div class="favorites-toolbar">
          <span>${this.currentUser ? "☁️ 已連結 Google 雲端同步" : "📱 登入 Google 可跨裝置同步"}</span>
          <button type="button" class="btn-batch-download" id="btn-batch-redownload">📥 全部重新下載離線內容</button>
        </div>
      `;
      const cardsHtml = localFiltered.map((item) => this.renderCardHtml(item, true)).join("");
      this.newsListEl.innerHTML = `${toolbarHtml}${cardsHtml}`;
      return;
    }

    // 情況 B：有搜尋字且本地無符合結果 -> 改顯示 Google 線上搜尋結果
    if (this.searchQuery && localFiltered.length === 0) {
      const googleWebUrl = `https://www.google.com/search?q=${encodeURIComponent(this.searchQuery)}`;

      if (this.isSearchingOnline) {
        this.lastRenderHash = `online-loading|${this.searchQuery}`;
        this.renderSkeletons(3);
        return;
      }

      const onlineItems = this.onlineSearchCache.get(this.searchQuery.toLowerCase()) || [];
      const onlineSig = `online|${this.searchQuery}|${onlineItems.length}|${this.savedArticles.length}`;
      if (!force && onlineSig === this.lastRenderHash) return;
      this.lastRenderHash = onlineSig;

      if (onlineItems.length > 0) {
        const noticeHtml = `
          <div class="google-search-notice">
            <span>應用程式內無符合結果，已為您從 Google 線上擷取相關情報</span>
          </div>
        `;
        const cardsHtml = onlineItems.map((item) => this.renderCardHtml(item, false)).join("");
        const moreBtnHtml = `
          <a class="google-web-btn" href="${googleWebUrl}" target="_blank" rel="noopener noreferrer">
            前往 Google 網頁查看更多「${this.escapeHtml(this.searchQuery)}」結果 ↗
          </a>
        `;
        this.newsListEl.innerHTML = `${noticeHtml}${cardsHtml}${moreBtnHtml}`;
      } else {
        this.newsListEl.innerHTML = `
          <div class="empty-card">
            <div>應用程式內與線上新聞均找不到「${this.escapeHtml(this.searchQuery)}」的直接報導</div>
            <a class="google-web-btn" href="${googleWebUrl}" target="_blank" rel="noopener noreferrer">
              直接使用 Google 網頁搜尋「${this.escapeHtml(this.searchQuery)}」↗
            </a>
          </div>
        `;
      }
      return;
    }

    // 情況 C：顯示應用程式內訂閱情報
    const signature = `${this.activeCategory}|${this.searchQuery}|${localFiltered.length}|${this.savedArticles.length}|${localFiltered[0]?.id || ""}`;
    if (!force && signature === this.lastRenderHash) return;
    this.lastRenderHash = signature;

    if (localFiltered.length === 0) {
      this.newsListEl.innerHTML = `
        <div class="empty-card">
          <div>目前此分類沒有可顯示的情報<br/>可點擊右上角 ⚙️ 管理或新增 RSS 訂閱來源</div>
        </div>
      `;
      return;
    }

    this.newsListEl.innerHTML = localFiltered.map((item) => this.renderCardHtml(item, false)).join("");
  }

  renderSourceList() {
    const listEl = document.getElementById("rss-source-list");
    listEl.innerHTML = this.sources.map((src, idx) => `
      <li class="rss-source-item">
        <span>[${this.escapeHtml(src.category.toUpperCase())}] ${this.escapeHtml(src.name)}</span>
        <button class="icon-btn" onclick="app.removeSource(${idx})">刪除</button>
      </li>
    `).join("");
  }

  removeSource(index) {
    const removed = this.sources[index];
    if (!removed) return;

    this.sources.splice(index, 1);
    this.saveSources();

    this.articles = this.articles.filter(
      (item) => !(item.id?.startsWith(`${removed.id}-`) || item.sourceName === removed.name)
    );
    this.saveLocalArticles(this.articles);

    this.renderSourceList();
    this.render(true);
    if (this.sources.length > 0) {
      this.setStatus(`已移除「${removed.name}」及相關條目`, false, this.articles.length);
    } else {
      this.setStatus("尚未訂閱任何 RSS 來源，請點擊右上角 ⚙️ 新增", false, 0);
    }
  }

  getFallbackItems() {
    return [
      {
        id: "fallback-anime-1",
        category: "anime",
        sourceName: "動漫速報範例",
        title: "《葬送的芙莉蓮》第二季製作決定！官方公開最新前導視覺圖",
        link: "https://gnn.gamer.com.tw/",
        summary: "官方正式宣布電視動畫第二季進入製作階段，預計將於明年公開更多聲優與播映檔期。",
        pubDate: Date.now(),
        tags: ["🔥 續作 / 動畫化公告", "📺 新番情報"]
      },
      {
        id: "fallback-cosplay-1",
        category: "cosplay",
        sourceName: "台灣場次速報範例",
        title: "開拓動漫祭 FF 場次資訊公開：花博爭艷館舉辦，一般入場門票 NT$250",
        link: "https://www.f-2.com.tw/",
        summary: "本次活動將於台北花博爭艷館登場，包含 Cosplay 攝影區規範與場刊門票資訊。",
        pubDate: Date.now() - 3600000,
        tags: ["🎭 FF", "📍 花博爭艷館", "🎫 NT$250"]
      },
      {
        id: "fallback-jpop-1",
        category: "jpop",
        sourceName: "J-POP 情報範例",
        title: "YOASOBI 亞洲巡迴演唱會台北站時間地點公布，同步釋出數位新曲 MV",
        link: "https://natalie.mu/music",
        summary: "日本雙人組合 YOASOBI 宣布舉辦全新巡迴演唱會，並於各大串流平台同步上架最新單曲。",
        pubDate: Date.now() - 7200000,
        tags: ["🎤 演唱會 / 巡演", "🎵 新曲發送"]
      }
    ];
  }
}

const app = new NewsPlatformApp();
