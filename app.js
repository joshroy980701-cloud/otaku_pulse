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

    this.bindEvents();
    this.monitorVSync();
  }

  bindEvents() {
    this.viewport.addEventListener("scroll", () => {
      this.topBtn.classList.toggle("hidden", this.viewport.scrollTop < 320);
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
        this.currentHz = snapRates.reduce((prev, curr) =>
          Math.abs(curr - rawHz) < Math.abs(prev - rawHz) ? curr : prev
        );
        this.hzBadge.textContent = `${this.currentHz} Hz`;
        this.frameCount = 0;
        this.lastFpsCheck = now;
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
}

/**
 * 2. 預設 RSS 情報來源清單
 */
const DEFAULT_SOURCES = [
  { id: "gnn-acg", category: "anime", name: "巴哈姆特 GNN 動漫", url: "https://gnn.gamer.com.tw/rss.xml" },
  { id: "ann-news", category: "anime", name: "Anime News Network", url: "https://www.animenewsnetwork.com/all/rss.xml" },
  { id: "tw-cosplay", category: "cosplay", name: "台灣 Cosplay 場次速報", url: "https://news.google.com/rss/search?q=台灣+Cosplay+場次+OR+CWT+OR+開拓動漫祭&hl=zh-TW&gl=TW&ceid=TW:zh-Hant" },
  { id: "natalie-music", category: "jpop", name: "音楽ナタリー (J-POP)", url: "https://natalie.mu/music/feed/news" },
  { id: "jpop-tw", category: "jpop", name: "J-POP 演唱會與新曲情報", url: "https://news.google.com/rss/search?q=日本歌手+演唱會+OR+新曲+OR+J-POP&hl=zh-TW&gl=TW&ceid=TW:zh-Hant" }
];

/**
 * 3. 雙軌同步 RSS 聚合器（秒開快取 + 自動背景即時抓取）
 */
class NewsPlatformApp {
  constructor() {
    this.sources = this.loadSources();
    this.articles = [];
    this.activeCategory = "all";
    this.searchQuery = "";
    this.isFetching = false;

    this.newsListEl = document.getElementById("news-list");
    this.statusBannerEl = document.getElementById("status-banner");
    this.modalEl = document.getElementById("rss-modal");

    this.scroller = new NativeRefreshRateController(
      document.getElementById("scroll-viewport"),
      document.getElementById("hz-badge"),
      document.getElementById("btn-top")
    );

    this.bindUI();
    this.initData();
  }

  loadSources() {
    const saved = localStorage.getItem("custom_rss_sources_v1");
    return saved ? JSON.parse(saved) : [...DEFAULT_SOURCES];
  }

  saveSources() {
    localStorage.setItem("custom_rss_sources_v1", JSON.stringify(this.sources));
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

  bindUI() {
    document.getElementById("category-tabs").addEventListener("click", (e) => {
      if (!e.target.classList.contains("tab")) return;
      document.querySelectorAll(".tab").forEach((t) => t.classList.remove("active"));
      e.target.classList.add("active");
      this.activeCategory = e.target.dataset.category;
      this.scroller.scrollToTop();
      this.render();
    });

    document.getElementById("search-input").addEventListener("input", (e) => {
      this.searchQuery = e.target.value.trim().toLowerCase();
      this.render();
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
    // 步驟 1：先讀取手機本地快取或 GitHub feeds.json 實現秒開（不留白）
    const localCached = this.loadLocalArticles();
    if (localCached.length > 0) {
      this.articles = localCached;
      this.render();
    }

    try {
      const res = await fetch(`./data/feeds.json?t=${Date.now()}`, { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.items) && data.items.length > 0) {
          this.articles = this.mergeArticles(this.articles, data.items);
          this.render();
        }
      }
    } catch (_) {}

    // 步驟 2：不停止於快取，緊接著自動在背景向外部 RSS 抓取最新即時情報
    await this.fetchLiveRSS(this.articles.length > 0);
  }

  async fetchLiveRSS(isBackground = false) {
    if (this.isFetching) return;
    this.isFetching = true;

    this.statusBannerEl.textContent = isBackground
      ? `已顯示 ${this.articles.length} 則快取，正在背景同步最新即時情報...`
      : "正在連線各 RSS 來源抓取最新即時消息...";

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
      this.articles = this.mergeArticles(this.articles, liveItems);
      this.saveLocalArticles(this.articles);
      const timeNow = new Date().toLocaleTimeString("zh-TW", { hour: "2-digit", minute: "2-digit" });
      this.statusBannerEl.textContent = `即時同步完成（${timeNow} 更新，共 ${this.articles.length} 則情報）`;
      this.render();
    } else if (this.articles.length > 0) {
      this.statusBannerEl.textContent = `已載入快取情報（共 ${this.articles.length} 則，部分來源暫時限流）`;
    } else {
      this.statusBannerEl.textContent = "目前網路無法連線至 RSS 來源，顯示離線範例";
      this.articles = this.getFallbackItems();
      this.render();
    }
  }

  // 三重備援抓取單一 RSS 來源，確保手機端直接抓也能高成功率取得資料
  async fetchSingleSource(source) {
    // 路線 A：透過 rss2json（速度最快、自動轉標準 JSON）
    try {
      const r2jUrl = `https://api.rss2json.com/v1/api.json?rss_url=${encodeURIComponent(source.url)}`;
      const res = await fetch(r2jUrl);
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

    // 路線 B & C：原始 XML 雙節點備援轉發
    const xmlProxies = [
      (u) => `https://api.allorigins.win/raw?url=${encodeURIComponent(u)}`,
      (u) => `https://corsproxy.io/?${encodeURIComponent(u)}`
    ];

    for (const buildProxy of xmlProxies) {
      try {
        const res = await fetch(buildProxy(source.url));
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

  // 合併舊快取與新即時消息，依據標題去重並保留最新時間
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

  render() {
    const filtered = this.articles.filter((item) => {
      const matchCat = this.activeCategory === "all" || item.category === this.activeCategory;
      const matchQuery = !this.searchQuery ||
        item.title.toLowerCase().includes(this.searchQuery) ||
        item.summary.toLowerCase().includes(this.searchQuery) ||
        item.tags.some((t) => t.toLowerCase().includes(this.searchQuery));
      return matchCat && matchQuery;
    });

    const catLabelMap = {
      anime: { text: "日本動漫", cls: "badge-anime" },
      cosplay: { text: "台灣 Cosplay", cls: "badge-cosplay" },
      jpop: { text: "J-POP 藝人", cls: "badge-jpop" }
    };

    this.newsListEl.innerHTML = filtered.map((item) => {
      const cat = catLabelMap[item.category] || catLabelMap.anime;
      const timeText = new Date(item.pubDate).toLocaleDateString("zh-TW", {
        month: "short", day: "numeric", hour: "2-digit", minute: "2-digit"
      });
      const tagsHtml = (item.tags || [])
        .map((tag) => `<span class="info-pill">${tag}</span>`)
        .join("");

      return `
        <a class="news-card" href="${item.link}" target="_blank" rel="noopener noreferrer">
          <div class="card-meta">
            <span class="badge ${cat.cls}">${cat.text} · ${item.sourceName}</span>
            <span class="card-time">${timeText}</span>
          </div>
          <h2 class="card-title">${item.title}</h2>
          ${item.summary ? `<p class="card-summary">${item.summary}</p>` : ""}
          ${tagsHtml ? `<div class="card-tags">${tagsHtml}</div>` : ""}
        </a>
      `;
    }).join("");
  }

  renderSourceList() {
    const listEl = document.getElementById("rss-source-list");
    listEl.innerHTML = this.sources.map((src, idx) => `
      <li class="rss-source-item">
        <span>[${src.category.toUpperCase()}] ${src.name}</span>
        <button class="icon-btn" onclick="app.removeSource(${idx})">刪除</button>
      </li>
    `).join("");
  }

  removeSource(index) {
    this.sources.splice(index, 1);
    this.saveSources();
    this.renderSourceList();
    this.fetchLiveRSS(false);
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
