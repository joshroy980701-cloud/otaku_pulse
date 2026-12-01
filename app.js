/**
 * 1. 手機當前螢幕更新率 (60Hz / 90Hz / 120Hz+) 同步滑動引擎
 * 透過 requestAnimationFrame 對齊硬體 VSync，並使用時間差無關阻尼確保不同更新率下手感一致
 */
class RefreshRateScrollEngine {
  constructor(viewportEl, contentEl, hzBadgeEl, topBtnEl) {
    this.viewport = viewportEl;
    this.content = contentEl;
    this.hzBadge = hzBadgeEl;
    this.topBtn = topBtnEl;

    this.currentHz = 60;
    this.frameCount = 0;
    this.lastFpsCheck = performance.now();
    this.lastFrameTime = performance.now();

    // 慣性與目標位置狀態
    this.targetScrollTop = 0;
    this.currentScrollTop = 0;
    this.velocity = 0;
    this.isTouching = false;
    this.isProgrammaticScroll = false;
    this.lastTouchY = 0;
    this.lastTouchTime = 0;

    this.bindEvents();
    this.startLoop();
  }

  bindEvents() {
    // 觸控開始：立即接管並停止殘餘慣性
    this.viewport.addEventListener("touchstart", (e) => {
      this.isTouching = true;
      this.isProgrammaticScroll = false;
      this.velocity = 0;
      this.currentScrollTop = this.viewport.scrollTop;
      this.targetScrollTop = this.currentScrollTop;
      this.lastTouchY = e.touches[0].clientY;
      this.lastTouchTime = performance.now();
    }, { passive: true });

    // 觸控滑動：記錄瞬時手勢速度（px/s）
    this.viewport.addEventListener("touchmove", (e) => {
      const now = performance.now();
      const y = e.touches[0].clientY;
      const dt = (now - this.lastTouchTime) / 1000;
      if (dt > 0) {
        const instantVel = (this.lastTouchY - y) / dt;
        // 低通濾波平滑化手勢速度
        this.velocity = this.velocity * 0.4 + instantVel * 0.6;
      }
      this.lastTouchY = y;
      this.lastTouchTime = now;
      this.currentScrollTop = this.viewport.scrollTop;
    }, { passive: true });

    // 觸控結束：將慣性交給螢幕更新率迴圈接續滑動
    this.viewport.addEventListener("touchend", () => {
      this.isTouching = false;
      this.currentScrollTop = this.viewport.scrollTop;
    }, { passive: true });

    // 桌面滾輪同步支持
    this.viewport.addEventListener("wheel", (e) => {
      e.preventDefault();
      this.isProgrammaticScroll = true;
      const maxScroll = this.viewport.scrollHeight - this.viewport.clientHeight;
      this.targetScrollTop = Math.max(0, Math.min(maxScroll, this.targetScrollTop + e.deltaY));
    }, { passive: false });

    // 原生捲動同步（確保手動拖曳滾動條時狀態一致）
    this.viewport.addEventListener("scroll", () => {
      if (this.isTouching) {
        this.currentScrollTop = this.viewport.scrollTop;
        this.targetScrollTop = this.currentScrollTop;
      }
      this.topBtn.classList.toggle("hidden", this.viewport.scrollTop < 320);
    }, { passive: true });
  }

  scrollToTop() {
    this.isTouching = false;
    this.velocity = 0;
    this.currentScrollTop = this.viewport.scrollTop;
    this.targetScrollTop = 0;
    this.isProgrammaticScroll = true;
  }

  startLoop() {
    const tick = (now) => {
      const dt = Math.min((now - this.lastFrameTime) / 1000, 0.05);
      this.lastFrameTime = now;

      // 1. 即時計算手機螢幕當前更新率 (Hz)
      this.frameCount++;
      if (now - this.lastFpsCheck >= 500) {
        const rawHz = Math.round((this.frameCount * 1000) / (now - this.lastFpsCheck));
        // 吸附至常見螢幕更新率檔位 (60 / 90 / 120 / 144)
        const snapRates = [60, 90, 120, 144];
        this.currentHz = snapRates.reduce((prev, curr) =>
          Math.abs(curr - rawHz) < Math.abs(prev - rawHz) ? curr : prev
        );
        this.hzBadge.textContent = `${this.currentHz} Hz`;
        this.frameCount = 0;
        this.lastFpsCheck = now;
      }

      // 2. 螢幕更新率同步慣性滑動（時間差無關指數衰減）
      const maxScroll = Math.max(0, this.viewport.scrollHeight - this.viewport.clientHeight);

      if (!this.isTouching && Math.abs(this.velocity) > 15) {
        this.currentScrollTop += this.velocity * dt;
        // 摩擦係數隨時間指數衰減，在 60Hz 與 120Hz 下滑行距離完全相同
        this.velocity *= Math.exp(-4.2 * dt);

        if (this.currentScrollTop <= 0 || this.currentScrollTop >= maxScroll) {
          this.currentScrollTop = Math.max(0, Math.min(maxScroll, this.currentScrollTop));
          this.velocity = 0;
        }
        this.viewport.scrollTop = this.currentScrollTop;
      } else if (this.isProgrammaticScroll) {
        // 程式化平滑捲動（如滾輪或回到頂部）
        const lerpFactor = 1 - Math.exp(-14 * dt);
        this.currentScrollTop += (this.targetScrollTop - this.currentScrollTop) * lerpFactor;
        this.viewport.scrollTop = this.currentScrollTop;

        if (Math.abs(this.targetScrollTop - this.currentScrollTop) < 0.5) {
          this.viewport.scrollTop = this.targetScrollTop;
          this.isProgrammaticScroll = false;
        }
      }

      requestAnimationFrame(tick);
    };

    requestAnimationFrame(tick);
  }
}

/**
 * 2. RSS 聚合與情報結構化解析器
 */
const DEFAULT_SOURCES = [
  { id: "gnn-acg", category: "anime", name: "巴哈姆特 GNN 動漫", url: "https://gnn.gamer.com.tw/rss.xml" },
  { id: "ann-news", category: "anime", name: "Anime News Network", url: "https://www.animenewsnetwork.com/all/rss.xml" },
  { id: "tw-cosplay", category: "cosplay", name: "台灣 Cosplay 場次速報", url: "https://news.google.com/rss/search?q=台灣+Cosplay+場次+OR+CWT+OR+開拓動漫祭&hl=zh-TW&gl=TW&ceid=TW:zh-Hant" },
  { id: "natalie-music", category: "jpop", name: "音楽ナタリー (J-POP)", url: "https://natalie.mu/music/feed/news" },
  { id: "jpop-tw", category: "jpop", name: "J-POP 演唱會與新曲情報", url: "https://news.google.com/rss/search?q=日本歌手+演唱會+OR+新曲+OR+J-POP&hl=zh-TW&gl=TW&ceid=TW:zh-Hant" }
];

class NewsPlatformApp {
  constructor() {
    this.sources = this.loadSources();
    this.articles = [];
    this.activeCategory = "all";
    this.searchQuery = "";

    this.newsListEl = document.getElementById("news-list");
    this.statusBannerEl = document.getElementById("status-banner");
    this.modalEl = document.getElementById("rss-modal");

    this.scroller = new RefreshRateScrollEngine(
      document.getElementById("scroll-viewport"),
      document.getElementById("scroll-content"),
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

  bindUI() {
    // 分類切換
    document.getElementById("category-tabs").addEventListener("click", (e) => {
      if (!e.target.classList.contains("tab")) return;
      document.querySelectorAll(".tab").forEach((t) => t.classList.remove("active"));
      e.target.classList.add("active");
      this.activeCategory = e.target.dataset.category;
      this.scroller.scrollToTop();
      this.render();
    });

    // 即時搜尋
    document.getElementById("search-input").addEventListener("input", (e) => {
      this.searchQuery = e.target.value.trim().toLowerCase();
      this.render();
    });

    // 回到頂部
    document.getElementById("btn-top").addEventListener("click", () => {
      this.scroller.scrollToTop();
    });

    // 手動重整 RSS
    document.getElementById("btn-refresh").addEventListener("click", () => {
      this.fetchLiveRSS();
    });

    // RSS 來源管理視窗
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
      this.fetchLiveRSS();
    });
  }

  async initData() {
    // 1. 優先讀取 GitHub Actions 預先生成的 data/feeds.json（零 CORS 延遲）
    try {
      const res = await fetch("./data/feeds.json", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.items) && data.items.length > 0) {
          this.articles = data.items;
          this.statusBannerEl.textContent = `已載入快取情報（更新時間：${new Date(data.updated_at).toLocaleString("zh-TW")}）`;
          this.render();
          return;
        }
      }
    } catch (_) {
      // 若尚未執行過 GitHub Actions，則自動切換為前端即時 RSS 抓取
    }

    await this.fetchLiveRSS();
  }

  async fetchLiveRSS() {
    this.statusBannerEl.textContent = "正在從 RSS 來源即時聚合最新消息...";
    const allItems = [];

    const tasks = this.sources.map(async (source) => {
      try {
        // 透過公開 CORS Proxy 轉發 XML
        const proxyUrl = `https://api.allorigins.win/get?url=${encodeURIComponent(source.url)}`;
        const response = await fetch(proxyUrl);
        const payload = await response.json();
        const xmlDoc = new DOMParser().parseFromString(payload.contents, "text/xml");

        const entries = [...xmlDoc.querySelectorAll("item, entry")].slice(0, 12);
        entries.forEach((node) => {
          const title = node.querySelector("title")?.textContent?.trim() || "無標題";
          const link = node.querySelector("link")?.textContent?.trim() ||
                       node.querySelector("link")?.getAttribute("href") || "#";
          const rawDesc = node.querySelector("description, summary, content")?.textContent || "";
          const pubDateStr = node.querySelector("pubDate, updated, published")?.textContent || new Date().toISOString();

          const cleanSummary = rawDesc.replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();
          const parsedTags = this.extractMetadata(source.category, `${title} ${cleanSummary}`);

          allItems.push({
            id: `${source.id}-${link}`,
            category: source.category,
            sourceName: source.name,
            title,
            link,
            summary: cleanSummary.slice(0, 120),
            pubDate: new Date(pubDateStr).getTime() || Date.now(),
            tags: parsedTags
          });
        });
      } catch (err) {
        console.warn(`RSS 來源讀取失敗 (${source.name}):`, err);
      }
    });

    await Promise.allSettled(tasks);

    if (allItems.length > 0) {
      this.articles = allItems.sort((a, b) => b.pubDate - a.pubDate);
      this.statusBannerEl.textContent = `即時同步完成，共 ${this.articles.length} 則情報`;
    } else {
      this.statusBannerEl.textContent = "目前為離線展示模式（請執行 GitHub Actions 排程更新）";
      this.articles = this.getFallbackItems();
    }

    this.render();
  }

  // 自動萃取動漫續作、台灣 Cosplay 地點/票價、J-POP 演唱會/新曲標籤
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
    this.fetchLiveRSS();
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
