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
 * 透過 rAF 合併高採樣率觸控事件，確保下拉動畫零掉幀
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
 * 4. 雙軌同步 RSS 聚合器（防抖篩選 + 骨架屏 + 逾時保護 + 來源連動清理）
 */
class NewsPlatformApp {
  constructor() {
    this.sources = this.loadSources();
    this.articles = [];
    this.activeCategory = "all";
    this.searchQuery = "";
    this.isFetching = false;
    this.searchTimer = null;
    this.lastRenderHash = "";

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

    this.bindUI();
    this.initData();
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

  renderSkeletons() {
    this.newsListEl.innerHTML = Array.from({ length: 4 }).map(() => `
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
      this.render(true);
    });

    // 搜尋輸入防抖 150ms，避免高速打字時頻繁重建 DOM 造成卡頓
    document.getElementById("search-input").addEventListener("input", (e) => {
      clearTimeout(this.searchTimer);
      const val = e.target.value.trim().toLowerCase();
      this.searchTimer = setTimeout(() => {
        this.searchQuery = val;
        this.render(true);
      }, 150);
    });

    document.getElementById("btn-top").addEventListener("click", () => {
      this.scroller.scrollToTop();
    });

    document.getElementById("btn-refresh").addEventListener("click", () => {
      this.fetchLiveRSS(false);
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

  async initData() {
    if (this.sources.length === 0) {
      this.articles = [];
      this.saveLocalArticles([]);
      this.setStatus("尚未訂閱任何 RSS 來源，請點擊右上角 ⚙️ 新增", false, 0);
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
    } else {
      this.setStatus("目前無法連線至 RSS 來源，顯示離線範例", false, 3);
      this.articles = this.getFallbackItems();
      this.render(true);
    }
  }

  async fetchSingleSource(source) {
    try {
      const r2jUrl = `https://api.rss2json.com/v1/api.json?rss_url=${encodeURIComponent(source.url)}`;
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
        const res = await this.fetchWithTimeout(buildProxy(source.url), 7500);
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

  render(force = false) {
    const filtered = this.articles.filter((item) => {
      const matchCat = this.activeCategory === "all" || item.category === this.activeCategory;
      const matchQuery = !this.searchQuery ||
        item.title.toLowerCase().includes(this.searchQuery) ||
        item.summary.toLowerCase().includes(this.searchQuery) ||
        item.tags.some((t) => t.toLowerCase().includes(this.searchQuery));
      return matchCat && matchQuery;
    });

    // 若資料內容與篩選條件完全一致，略過重複 DOM 寫入防止畫面閃動
    const signature = `${this.activeCategory}|${this.searchQuery}|${filtered.length}|${filtered[0]?.id || ""}|${filtered[filtered.length - 1]?.id || ""}`;
    if (!force && signature === this.lastRenderHash) return;
    this.lastRenderHash = signature;

    if (filtered.length === 0) {
      this.newsListEl.innerHTML = `
        <div class="empty-card">
          目前此分類沒有可顯示的情報<br/>可點擊右上角 ⚙️ 管理或新增 RSS 訂閱來源
        </div>
      `;
      return;
    }

    const catLabelMap = {
      anime: { text: "日本動漫", badgeCls: "badge-anime", cardCls: "card-anime" },
      cosplay: { text: "台灣 Cosplay", badgeCls: "badge-cosplay", cardCls: "card-cosplay" },
      jpop: { text: "J-POP 藝人", badgeCls: "badge-jpop", cardCls: "card-jpop" }
    };

    this.newsListEl.innerHTML = filtered.map((item) => {
      const cat = catLabelMap[item.category] || catLabelMap.anime;
      const timeText = new Date(item.pubDate).toLocaleDateString("zh-TW", {
        month: "short", day: "numeric", hour: "2-digit", minute: "2-digit"
      });
      const tagsHtml = (item.tags || [])
        .map((tag) => `<span class="info-pill">${this.escapeHtml(tag)}</span>`)
        .join("");

      return `
        <a class="news-card ${cat.cardCls}" href="${this.escapeHtml(item.link)}" target="_blank" rel="noopener noreferrer">
          <div class="card-meta">
            <span class="badge ${cat.badgeCls}">${cat.text} · ${this.escapeHtml(item.sourceName)}</span>
            <span class="card-time">${timeText}</span>
          </div>
          <h2 class="card-title">${this.escapeHtml(item.title)}</h2>
          ${item.summary ? `<p class="card-summary">${this.escapeHtml(item.summary)}</p>` : ""}
          ${tagsHtml ? `<div class="card-tags">${tagsHtml}</div>` : ""}
        </a>
      `;
    }).join("");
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
        category: "anime",
        sourceName: "動漫速報範例",
        title: "《葬送的芙莉蓮》第二季製作決定！官方公開最新前導視覺圖",
        link: "https://gnn.gamer.com.tw/",
        summary: "官方正式宣布電視動畫第二季進入製作階段，預計將於明年公開更多聲優與播映檔期。",
        pubDate: Date.now(),
        tags: ["🔥 續作 / 動畫化公告", "📺 新番情報"]
      },
      {
        category: "cosplay",
        sourceName: "台灣場次速報範例",
        title: "開拓動漫祭 FF 場次資訊公開：花博爭艷館舉辦，一般入場門票 NT$250",
        link: "https://www.f-2.com.tw/",
        summary: "本次活動將於台北花博爭艷館登場，包含 Cosplay 攝影區規範與場刊門票資訊。",
        pubDate: Date.now() - 3600000,
        tags: ["🎭 FF", "📍 花博爭艷館", "🎫 NT$250"]
      },
      {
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