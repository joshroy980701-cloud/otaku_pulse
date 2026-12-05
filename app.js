const DEFAULT_SOURCES = [
  { id: "gnn-acg", category: "anime", name: "巴哈姆特 GNN", url: "https://gnn.gamer.com.tw/rss.xml" },
  { id: "ann-news", category: "anime", name: "Anime News Network", url: "https://www.animenewsnetwork.com/all/rss.xml" },
  { id: "tw-cosplay", category: "cosplay", name: "台灣 Cosplay 場次", url: "https://news.google.com/rss/search?q=台灣+Cosplay+場次+OR+CWT+OR+開拓動漫祭&hl=zh-TW&gl=TW&ceid=TW:zh-Hant" },
  { id: "natalie-music", category: "jpop", name: "音楽ナタリー", url: "https://natalie.mu/music/feed/news" },
  { id: "jpop-tw", category: "jpop", name: "J-POP 演唱會情報", url: "https://news.google.com/rss/search?q=日本歌手+演唱會+OR+新曲+OR+J-POP&hl=zh-TW&gl=TW&ceid=TW:zh-Hant" }
];

const DEFAULT_SETTINGS = {
  appTitle: "ACG × J-POP",
  toolTitle: "宅宅倒數",
  defaultCat: "all",
  fontIdx: 1,
  autoOffline: true,
  updatedAt: 0
};

const RULES = {
  anime: {
    pos: /動畫|漫畫|輕小說|新番|劇場版|聲優|PV|視覺圖|改編|連載|首播|放送|主題曲|片頭曲|片尾曲|模型|公仔|黏土人|景品|同人|木棉花|羚邦|曼迪|角川|東立|尖端|青文|長鴻|集英社|講談社|小學館|MAPPA|ufotable|京阿尼|A-1|CloverWorks|WIT|BONES|MADHOUSE|Anime|Manga|VTuber|hololive|彩虹社/i,
    neg: /英雄聯盟|特戰英豪|APEX|Steam\s?特賣|PS5\s?Pro|Xbox|顯示卡|主機板|電競賽事|職業聯賽|手遊改版|虛寶序號/i
  },
  cosplay: {
    pos: /Cosplay|Coser|角色扮演|出角|棚拍|同人|CWT|FF\d+|PF\d+|GJ\d+|Fancy Frontier|開拓動漫祭|漫博|動漫節|花博爭艷館|台大體育館|駁二/i,
    neg: /政治|選舉|股市|房價|詐騙|車禍/i
  },
  jpop: {
    pos: /J-?POP|日本歌手|日本樂團|日文歌|演唱會|巡演|LIVE|TOUR|巨蛋|Zepp|小巨蛋|武道館|紅白|新曲|單曲|專輯|MV|配信|主題曲|片頭曲|片尾曲|聲優歌手|YOASOBI|Ado|米津玄師|King Gnu|Official髭男dism|藤井風|あいみょん|Mrs\. GREEN APPLE|Vaundy|Creepy Nuts|LiSA|Aimer|milet|幾田りら|宇多田光|椎名林檎|RADWIMPS|ONE OK ROCK|Perfume|乃木坂|櫻坂|日向坂|Snow Man|SixTONES|初音|ボカロ|アーティスト|ライブ|新曲|アルバム|シングル/i,
    neg: /韓團|K-?POP|歐美巡演|Taylor Swift|Coldplay/i
  }
};

const CAT_LABELS = { anime: "動漫", cosplay: "Cosplay", jpop: "J-POP", google: "線上" };
const FONT_SCALES = [
  { label: "緊湊", size: "0.9rem" },
  { label: "標準", size: "0.96rem" },
  { label: "大字", size: "1.06rem" }
];
const PAGE_SIZE = 20;

const svg = (d, fill = "none") => `<svg viewBox="0 0 24 24" fill="${fill}" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const ICO = {
  mark: svg('<path d="M19 21l-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>'),
  marked: svg('<path d="M19 21l-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>', "currentColor"),
  book: svg('<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>'),
  sync: svg('<path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/><path d="M16 16h5v5"/>'),
  ext: svg('<path d="M7 17L17 7"/><path d="M7 7h10v10"/>'),
  trash: svg('<path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>')
};

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const cssEsc = (s) => (window.CSS?.escape ? CSS.escape(s) : String(s).replace(/"/g, '\\"'));
const store = {
  get: (k, fb) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : fb; } catch { return fb; } },
  set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
};

class NewsApp {
  constructor() {
    this.sources = store.get("custom_rss_sources_v1", [...DEFAULT_SOURCES]);
    this.sourceMeta = store.get("rss_source_meta_v1", { updatedAt: 0, deletedIds: [] });
    this.settings = { ...DEFAULT_SETTINGS, fontIdx: store.get("reader_font_idx_v1", 1), ...store.get("app_settings_v1", {}) };
    if (this.settings.toolTitle === "工具箱") this.settings.toolTitle = "宅宅倒數";

    this.articles = [];
    this.saved = store.get("saved_offline_articles_v1", []);
    this.savedMap = new Map(this.saved.map((x) => [x.id, x]));
    this.onlineCache = new Map();
    this.parser = new DOMParser();

    this.cat = ["all", "anime", "cosplay", "jpop", "tool", "saved"].includes(this.settings.defaultCat) ? this.settings.defaultCat : "all";
    this.userSwitchedTab = false;
    this.query = "";
    this.user = null;
    this.fetching = this.searchingOnline = this.forceOnline = false;
    this.searchSeq = 0;
    this.lastHash = "";
    this.syncTimer = null;
    this.toolSyncTimer = null;
    this.batchState = { items: [], cursor: 0, isFav: false };

    this.mountUI();
    this.mountToolBridge();
    this.applySettings(true);
    this.initViewport();
    this.bindEvents();
    this.initIconTools();
    this.initCloud();
    this.initData();
  }

  isRelevant(src, title, summary) {
    const r = RULES[src.category];
    if (!r) return true;
    if (src.id === "ann-news" || src.id === "natalie-music") return !r.neg.test(title);
    return !(r.neg.test(title) && !r.pos.test(title)) && r.pos.test(`${title} ${summary}`);
  }

  mountUI() {
    this.authBtn = Object.assign(document.createElement("button"), {
      id: "btn-google-auth", className: "auth-pill-btn", textContent: "Google 登入", onclick: () => this.toggleAuth()
    });
    const actions = $("header-actions");
    if (actions) actions.insertBefore(this.authBtn, actions.firstChild);

    const savedTab = Object.assign(document.createElement("button"), { className: "tab" });
    savedTab.dataset.category = "saved";
    $("category-tabs")?.appendChild(savedTab);
    this.updateSavedTab();

    const curScale = FONT_SCALES[this.settings.fontIdx] || FONT_SCALES[1];
    this.reader = Object.assign(document.createElement("dialog"), {
      id: "offline-reader-modal",
      innerHTML: `
        <div class="reader-shell">
          <div class="reader-header">
            <span class="pill-btn is-saved" id="reader-tag">${ICO.marked}<span>離線收藏</span></span>
            <div class="reader-head-tools">
              <button type="button" class="pill-btn" id="btn-reader-font">字級 · ${curScale.label}</button>
              <button class="icon-btn" id="btn-close-reader">✕</button>
            </div>
            <div class="reader-progress" id="reader-progress"></div>
          </div>
          <div class="reader-body" id="reader-body" style="--reader-size:${curScale.size}"></div>
          <div class="reader-footer">
            <button class="pill-btn is-danger" id="btn-reader-remove">${ICO.trash}<span>移除收藏</span></button>
            <div style="display:flex;gap:8px"><button class="pill-btn is-sync" id="btn-reader-redownload">${ICO.sync}<span>重新抓取</span></button><a class="pill-btn is-read" id="btn-reader-origin" target="_blank" rel="noopener"><span>原文</span>${ICO.ext}</a></div>
          </div>
        </div>`
    });
    document.body.appendChild(this.reader);

    $("btn-close-reader").onclick = () => this.reader.close();
    this.reader.onclick = (e) => { if (e.target === this.reader) this.reader.close(); };

    const bodyEl = $("reader-body"), barEl = $("reader-progress");
    let progRaf = false;
    bodyEl.addEventListener("scroll", () => {
      if (progRaf) return;
      progRaf = true;
      requestAnimationFrame(() => {
        progRaf = false;
        const max = bodyEl.scrollHeight - bodyEl.clientHeight;
        barEl.style.transform = `scaleX(${max > 0 ? Math.min(1, bodyEl.scrollTop / max) : 0})`;
      });
    }, { passive: true });

    $("btn-reader-font").onclick = () => {
      const nextIdx = (Number(this.settings.fontIdx || 0) + 1) % FONT_SCALES.length;
      this.updateSetting("fontIdx", nextIdx);
    };
  }

  mountToolBridge() {
    const bridge = {
      esc,
      store,
      getUser: () => this.user,
      notify: (msg, syncing = false) => this.setStatus(msg, syncing),
      syncToolCloud: (data) => {
        clearTimeout(this.toolSyncTimer);
        if (!this.user || !window.cloudSync?.syncToolData) return;
        this.toolSyncTimer = setTimeout(() => {
          window.cloudSync.syncToolData(data).catch(() => {});
        }, 500);
      }
    };
    window.AppBridge = bridge;
    window.IntegratedTool?.mount($("tool-viewport"), bridge);
  }

  syncViewMode() {
    const isTool = this.cat === "tool";
    $("scroll-viewport")?.classList.toggle("hidden", isTool);
    $("search-bar-wrap")?.classList.toggle("hidden", isTool);
    $("tool-viewport")?.classList.toggle("hidden", !isTool);
    if (isTool) {
      $("btn-top")?.classList.add("hidden");
      window.IntegratedTool?.render();
    }
  }

  applySettings(syncActiveTab = false) {
    const title = (this.settings.appTitle || DEFAULT_SETTINGS.appTitle).trim() || DEFAULT_SETTINGS.appTitle;
    const toolTitle = (this.settings.toolTitle || DEFAULT_SETTINGS.toolTitle).trim() || DEFAULT_SETTINGS.toolTitle;
    if ($("app-brand-title")) $("app-brand-title").textContent = title;
    if ($("tab-tool")) $("tab-tool").textContent = toolTitle;
    document.title = `${title} 速報`;

    const idx = Math.min(FONT_SCALES.length - 1, Math.max(0, Number(this.settings.fontIdx ?? 1)));
    const scale = FONT_SCALES[idx];
    if ($("reader-body")) $("reader-body").style.setProperty("--reader-size", scale.size);
    if ($("btn-reader-font")) $("btn-reader-font").textContent = `字級 · ${scale.label}`;

    if ($("set-app-title") && document.activeElement !== $("set-app-title")) $("set-app-title").value = title;
    if ($("set-tool-title") && document.activeElement !== $("set-tool-title")) $("set-tool-title").value = toolTitle;
    if ($("set-default-cat")) $("set-default-cat").value = this.settings.defaultCat || "all";
    if ($("set-font-idx")) $("set-font-idx").value = String(idx);
    if ($("set-auto-offline")) $("set-auto-offline").checked = this.settings.autoOffline !== false;

    if (syncActiveTab && !this.userSwitchedTab && this.settings.defaultCat) {
      this.cat = this.settings.defaultCat;
      document.querySelectorAll(".tab").forEach((t) => t.classList.toggle("active", t.dataset.category === this.cat));
    }
    this.syncViewMode();
  }

  updateSetting(key, val) {
    this.settings = { ...this.settings, [key]: val, updatedAt: Date.now() };
    store.set("app_settings_v1", this.settings);
    store.set("reader_font_idx_v1", this.settings.fontIdx);
    this.applySettings(key === "defaultCat");
    if (key === "defaultCat") this.onQueryOrTabChange();
    this.queueConfigSync();
  }

  initViewport() {
    const vp = $("scroll-viewport"), content = $("scroll-content"), topBtn = $("btn-top"), badge = $("hz-badge");
    let curHz = 60, topShown = false;

    const sampleHz = () => {
      let frames = 0, start = performance.now(), active = true;
      setTimeout(() => { active = false; }, 1400);
      const tick = (now) => {
        frames++;
        if (now - start >= 450) {
          const raw = Math.round((frames * 1000) / (now - start));
          const hz = [60, 90, 120, 144].reduce((a, b) => Math.abs(b - raw) < Math.abs(a - raw) ? b : a);
          if (hz !== curHz) badge.textContent = `${(curHz = hz)} Hz`;
          frames = 0; start = now;
        }
        if (active) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    };
    sampleHz();
    document.addEventListener("visibilitychange", () => { if (!document.hidden) sampleHz(); });

    this.io = new IntersectionObserver((entries) => {
      if (entries[0]?.isIntersecting) this.appendNextBatch();
    }, { root: vp, rootMargin: "320px" });

    let scrollRaf = false;
    vp.addEventListener("scroll", () => {
      if (scrollRaf || this.cat === "tool") return;
      scrollRaf = true;
      requestAnimationFrame(() => {
        scrollRaf = false;
        const show = vp.scrollTop >= 320;
        if (show !== topShown) topBtn.classList.toggle("hidden", !(topShown = show));
      });
    }, { passive: true });
    topBtn.onclick = () => vp.scrollTo({ top: 0, behavior: "smooth" });

    const ptr = Object.assign(document.createElement("div"), { className: "ptr-indicator", innerHTML: `<span class="ptr-spinner">↓</span><span class="ptr-text">下拉更新精選情報</span>` });
    vp.insertBefore(ptr, content);
    const [spinEl, txtEl] = ptr.children;

    let startY = 0, dist = 0, pulling = false, refreshing = false, vibed = false, raf = false;
    const reset = (smooth = true) => {
      content.classList.toggle("is-snapping", smooth);
      ptr.classList.toggle("is-snapping", smooth);
      dist = 0;
      content.style.transform = "translate3d(0,0,0)";
      ptr.style.transform = "translate3d(0,-48px,0)";
      ptr.style.opacity = "0";
      ptr.classList.remove("ready");
    };

    vp.addEventListener("touchstart", (e) => {
      if (refreshing || vp.scrollTop > 0) return;
      startY = e.touches[0].clientY; dist = 0; pulling = true; vibed = false;
      content.classList.remove("is-snapping"); ptr.classList.remove("is-snapping");
    }, { passive: true });

    vp.addEventListener("touchmove", (e) => {
      if (!pulling || refreshing) return;
      if (vp.scrollTop > 0) { pulling = false; return reset(false); }
      const dy = e.touches[0].clientY - startY;
      if (dy <= 0) return dist > 0 && reset(false);
      dist = Math.min(110, dy * 0.48);
      if (!raf) {
        raf = true;
        requestAnimationFrame(() => {
          raf = false;
          if (!pulling || refreshing) return;
          content.style.transform = `translate3d(0,${dist}px,0)`;
          ptr.style.transform = `translate3d(0,${dist - 48}px,0)`;
          ptr.style.opacity = `${Math.min(1, dist / 68)}`;
          const ready = dist >= 68;
          ptr.classList.toggle("ready", ready);
          txtEl.textContent = ready ? "放開立即同步" : "下拉更新精選情報";
          if (ready && !vibed && navigator.vibrate) { navigator.vibrate(12); vibed = true; }
          if (!ready) vibed = false;
        });
      }
    }, { passive: true });

    vp.addEventListener("touchend", async () => {
      if (!pulling || refreshing) return;
      pulling = false;
      if (dist < 68) return reset(true);
      refreshing = true;
      content.classList.add("is-snapping"); ptr.classList.add("is-snapping", "refreshing"); ptr.classList.remove("ready");
      content.style.transform = "translate3d(0,52px,0)"; ptr.style.transform = "translate3d(0,4px,0)"; ptr.style.opacity = "1";
      spinEl.textContent = "↻"; txtEl.textContent = "正在過濾並同步情報...";
      await Promise.all([this.refreshAll(), new Promise((r) => setTimeout(r, 400))]);
      txtEl.textContent = "同步完成";
      setTimeout(() => { ptr.classList.remove("refreshing"); spinEl.textContent = "↓"; reset(true); refreshing = false; }, 220);
    }, { passive: true });
  }

  bindEvents() {
    let timer;
    const searchEl = $("search-input"), clearBtn = $("btn-clear-search");

    $("btn-global-reload")?.addEventListener("click", () => this.reloadAllApps());

    $("category-tabs").onclick = (e) => {
      if (!e.target.classList.contains("tab")) return;
      this.userSwitchedTab = true;
      document.querySelectorAll(".tab").forEach((t) => t.classList.remove("active"));
      e.target.classList.add("active");
      this.cat = e.target.dataset.category;
      this.syncViewMode();
      if (this.cat !== "tool") {
        $("scroll-viewport").scrollTo({ top: 0, behavior: "smooth" });
        this.onQueryOrTabChange();
      }
    };

    searchEl.oninput = (e) => {
      clearTimeout(timer);
      const val = e.target.value.trim();
      clearBtn?.classList.toggle("hidden", !val);
      timer = setTimeout(() => { this.query = val; this.onQueryOrTabChange(); }, 180);
    };

    clearBtn.onclick = () => { searchEl.value = this.query = ""; clearBtn.classList.add("hidden"); this.onQueryOrTabChange(); searchEl.focus(); };
    searchEl.onkeydown = (e) => { if (e.key === "Enter" && this.query && this.cat !== "saved") { e.preventDefault(); this.triggerOnlineSearch(); } };
    $("status-banner").onclick = (e) => { if (e.target.closest("#btn-inline-refresh")) this.reloadAllApps(); };

    $("news-list").onclick = (e) => {
      if (e.target.closest("#btn-force-google")) return this.triggerOnlineSearch();
      if (e.target.closest("#btn-batch-redownload")) return this.redownloadAll();
      const btn = e.target.closest("[data-act]");
      if (btn) {
        e.preventDefault();
        const { act, id } = btn.dataset;
        if (act === "save") this.toggleFavorite(id);
        if (act === "read") this.openReader(id);
        if (act === "redl") this.redownloadOne(id);
        return;
      }
      const link = e.target.closest(".card-title-link");
      if (link && (this.cat === "saved" || !navigator.onLine)) {
        const id = link.closest(".news-card")?.dataset.id;
        if (id && this.savedMap.has(id)) { e.preventDefault(); this.openReader(id); }
      }
    };

    $("btn-rss-settings").onclick = () => {
      this.applySettings(false);
      this.renderSources();
      this.updateModalSyncUI();
      $("rss-modal").showModal();
    };
    $("btn-close-modal").onclick = () => $("rss-modal").close();
    $("rss-modal").onclick = (e) => { if (e.target === $("rss-modal")) $("rss-modal").close(); };
    $("btn-modal-sync-now").onclick = () => (this.user ? this.syncCloud() : this.toggleAuth());

    $("set-app-title").oninput = (e) => this.updateSetting("appTitle", e.target.value);
    $("set-tool-title").oninput = (e) => this.updateSetting("toolTitle", e.target.value);
    $("set-default-cat").onchange = (e) => this.updateSetting("defaultCat", e.target.value);
    $("set-font-idx").onchange = (e) => this.updateSetting("fontIdx", Number(e.target.value));
    $("set-auto-offline").onchange = (e) => this.updateSetting("autoOffline", e.target.checked);

    $("rss-source-list").onclick = (e) => {
      const del = e.target.closest("[data-del]");
      if (del) this.removeSource(Number(del.dataset.del));
    };
    $("btn-reset-sources").onclick = () => {
      if (!confirm("確定要恢復為預設的 5 個訂閱來源嗎？（這也會同步至雲端）")) return;
      this.sources = [...DEFAULT_SOURCES];
      this.sourceMeta = { updatedAt: Date.now(), deletedIds: [] };
      this.saveSources();
      this.renderSources();
      this.fetchLiveRSS(false);
    };
    $("add-rss-form").onsubmit = (e) => {
      e.preventDefault();
      const url = $("rss-url").value.trim();
      if (this.sources.some((s) => s.url === url)) return alert("此 RSS 網址已存在於訂閱清單中");
      this.sources.push({ id: `custom-${Date.now()}`, category: $("rss-category").value, name: $("rss-name").value.trim(), url });
      this.sourceMeta.updatedAt = Date.now();
      this.saveSources(); this.renderSources(); e.target.reset(); this.fetchLiveRSS(false);
    };
  }

  /* 同時重新載入主情報 App 與嵌入的宅宅倒數工具 */
  async reloadAllApps() {
    const btn = $("btn-global-reload");
    if (btn?.classList.contains("is-spinning")) return;
    btn?.classList.add("is-spinning");
    this.setStatus("正在同時重新載入情報與宅宅倒數...", true);

    const tasks = [
      window.IntegratedTool?.reload?.(),
      this.fetchTimeout(`./data/feeds.json?t=${Date.now()}`, 4500)
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d?.items) {
            this.articles = this.merge(this.articles, this.filterValid(d.items));
            store.set("cached_articles_v2", this.articles.slice(0, 120));
          }
        })
        .catch(() => {}),
      this.query && (!this.getFiltered().length || this.forceOnline)
        ? this.searchGoogleOnline(this.query)
        : this.fetchLiveRSS(false)
    ];

    if (this.user) tasks.push(this.syncCloud());

    try {
      await Promise.allSettled(tasks);
      if (this.cat !== "tool") this.render(true);
      this.setStatus(`雙系統已重新載入 · 共 ${this.articles.length} 則情報`);
    } finally {
      btn?.classList.remove("is-spinning");
    }
  }

  initIconTools() {
    const savePng = (canvas) => canvas.toBlob((b) => {
      if (!b) return;
      Object.assign(document.createElement("a"), { href: URL.createObjectURL(b), download: "icon.png" }).click();
      $("rss-modal")?.close();
      this.setStatus("已匯出 512×512 PNG，請上傳至 GitHub 覆蓋");
    }, "image/png");

    $("icon-resizer-input").onchange = (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const img = Object.assign(new Image(), {
        onload: () => {
          const c = Object.assign(document.createElement("canvas"), { width: 512, height: 512 }), s = Math.min(img.width, img.height);
          c.getContext("2d").drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, 512, 512);
          savePng(c);
        },
        src: URL.createObjectURL(file)
      });
    };

    $("btn-gen-default-icon").onclick = () => {
      const c = Object.assign(document.createElement("canvas"), { width: 512, height: 512 }), ctx = c.getContext("2d");
      ctx.fillStyle = "#080a0f"; ctx.fillRect(0, 0, 512, 512);
      const g = ctx.createLinearGradient(0, 0, 512, 512); g.addColorStop(0, "#38bdf8"); g.addColorStop(1, "#f472b6");
      ctx.strokeStyle = g; ctx.lineWidth = 28; ctx.beginPath(); ctx.arc(256, 256, 148, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(256, 256, 56, 0, Math.PI * 2); ctx.fill();
      savePng(c);
    };
  }

  updateModalSyncUI(note = "") {
    const bar = $("modal-sync-status")?.parentElement;
    if (!bar) return;
    bar.classList.toggle("is-online", Boolean(this.user));
    $("modal-sync-status").textContent = note || (this.user ? `☁️ 已連線：${this.user.email}` : "本機模式（登入 Google 可跨裝置同步）");
    $("btn-modal-sync-now").textContent = this.user ? "↻ 立即同步" : "Google 登入";
  }

  async initCloud() {
    try { await import("./firebase-sync.js"); } catch { return; }
    window.cloudSync?.init(async (user) => {
      this.user = user;
      if (user) {
        const name = (user.displayName || user.email || "已登入").split(" ")[0];
        const photo = user.photoURL || user.providerData?.[0]?.photoURL || "";
        this.authBtn.classList.add("is-logged-in");
        this.authBtn.innerHTML = `${photo ? `<img class="auth-avatar" src="${esc(photo)}" referrerpolicy="no-referrer" alt="" onerror="this.style.display='none';this.nextElementSibling.style.display='inline-flex'">` : ""}<span class="auth-avatar auth-avatar-fallback"${photo ? ' style="display:none"' : ""}>${esc(name[0].toUpperCase())}</span><span>${esc(name)}</span>`;
        this.updateModalSyncUI();
        await this.syncCloud();
      } else {
        this.authBtn.classList.remove("is-logged-in");
        this.authBtn.textContent = "Google 登入";
        this.updateModalSyncUI();
        window.IntegratedTool?.onCloudSync(null, null);
        if (this.cat === "tool") window.IntegratedTool?.render();
        else this.render(true);
      }
    });
  }

  async toggleAuth() {
    if (!window.cloudSync?.isConfigured) return alert("請先在 firebase-sync.js 填入 Firebase 設定碼");
    if (this.user) {
      if (confirm(`確定要登出 ${this.user.email || "Google 帳號"} 嗎？`)) { await window.cloudSync.logout(); this.setStatus("已登出 Google 帳號"); }
      return;
    }
    try { this.setStatus("正在開啟 Google 登入...", true); await window.cloudSync.login(); }
    catch (e) { this.setStatus(`登入失敗：${e?.message || "請重試"}`); }
  }

  queueConfigSync() {
    clearTimeout(this.syncTimer);
    if (!this.user || !window.cloudSync) return;
    this.updateModalSyncUI("☁️ 正在儲存設定與來源至雲端...");
    this.syncTimer = setTimeout(() => this.pushConfigToCloud(), 500);
  }

  async pushConfigToCloud() {
    if (!this.user || !window.cloudSync) return;
    const payload = { sources: this.sources, sourceMeta: this.sourceMeta, settings: this.settings };
    try {
      if (window.cloudSync.syncUserConfig) await window.cloudSync.syncUserConfig(payload);
      else if (window.cloudSync.syncSources) await window.cloudSync.syncSources(this.sources);
      this.updateModalSyncUI(`☁️ 已同步（${new Date().toLocaleTimeString("zh-TW", { hour: "2-digit", minute: "2-digit" })}）`);
    } catch (e) {
      this.updateModalSyncUI(`同步失敗：${e?.message || "請檢查權限"}`);
    }
  }

  async syncCloud() {
    if (!this.user || !window.cloudSync) return;
    this.setStatus("正在同步雲端收藏、來源與設定...", true);
    this.updateModalSyncUI("☁️ 正在與雲端比對並同步...");
    try {
      const cloudFavs = await window.cloudSync.fetchAllFavorites();
      const map = new Map(cloudFavs.map((it) => [it.id, { ...it, offlineStatus: it.offlineParagraphs?.length ? "ready" : "cloud-only" }]));
      const toUpload = [];

      this.saved.forEach((loc) => {
        const cld = map.get(loc.id), locHas = loc.offlineParagraphs?.length > 0;
        if (!cld) { map.set(loc.id, loc); toUpload.push(loc); }
        else {
          const merged = { ...cld, ...loc, offlineParagraphs: locHas ? loc.offlineParagraphs : (cld.offlineParagraphs || []), offlineStatus: (locHas || cld.offlineParagraphs?.length) ? "ready" : "cloud-only" };
          map.set(loc.id, merged);
          if (locHas && !cld.offlineParagraphs?.length) toUpload.push(merged);
        }
      });

      this.saved = [...map.values()].sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0));
      this.saveFavs();
      if (toUpload.length) await Promise.allSettled(toUpload.map((x) => window.cloudSync.syncFavoriteItem(x)));

      const cfg = window.cloudSync.fetchUserConfig
        ? await window.cloudSync.fetchUserConfig()
        : { sources: await window.cloudSync.fetchSources?.() };

      let needPushCfg = false;

      if (cfg?.settings && (cfg.settings.updatedAt || 0) > (this.settings.updatedAt || 0)) {
        this.settings = { ...DEFAULT_SETTINGS, ...cfg.settings };
        store.set("app_settings_v1", this.settings);
        store.set("reader_font_idx_v1", this.settings.fontIdx);
        this.applySettings(true);
      } else if (this.settings.updatedAt > (cfg?.settings?.updatedAt || 0)) {
        needPushCfg = true;
      }

      if (cfg?.sources?.length) {
        const cldMeta = cfg.sourceMeta || { updatedAt: 1, deletedIds: [] };
        const deleted = new Set([...(this.sourceMeta.deletedIds || []), ...(cldMeta.deletedIds || [])]);
        const prevUrls = this.sources.map((s) => s.url).join("|");

        if ((cldMeta.updatedAt || 0) >= (this.sourceMeta.updatedAt || 0)) {
          const localExtras = this.sources.filter((s) => s.id?.startsWith("custom-") && !deleted.has(s.id) && !cfg.sources.some((c) => c.url === s.url));
          this.sources = [...cfg.sources, ...localExtras].filter((s) => !deleted.has(s.id));
          this.sourceMeta = { updatedAt: cldMeta.updatedAt, deletedIds: [...deleted].slice(-60) };
          if (localExtras.length) needPushCfg = true;
        } else {
          this.sources = this.sources.filter((s) => !deleted.has(s.id));
          this.sourceMeta.deletedIds = [...deleted].slice(-60);
          needPushCfg = true;
        }

        store.set("custom_rss_sources_v1", this.sources);
        store.set("rss_source_meta_v1", this.sourceMeta);
        if ($("rss-modal")?.open) this.renderSources();

        if (this.sources.map((s) => s.url).join("|") !== prevUrls) {
          this.articles = this.filterValid(this.articles);
          this.fetchLiveRSS(true);
        }
      } else if (this.sources.length) {
        needPushCfg = true;
      }

      if (needPushCfg) await this.pushConfigToCloud();

      if (window.cloudSync.fetchToolData && window.IntegratedTool && !window.IntegratedTool.isEmbed) {
        const cloudTool = await window.cloudSync.fetchToolData();
        const shouldPushTool = window.IntegratedTool.onCloudSync(this.user, cloudTool);
        if (shouldPushTool) await window.cloudSync.syncToolData(window.IntegratedTool.state);
        if (this.cat === "tool") window.IntegratedTool.render();
      }

      if (this.cat !== "tool") this.render(true);
      this.updateModalSyncUI(`☁️ 雲端已同步（來源 ${this.sources.length} 個）`);
      this.setStatus(`雲端已同步 · 收藏 ${this.saved.length} 則 · 來源 ${this.sources.length} 個`);
    } catch (e) {
      this.setStatus(`同步錯誤：${e?.message || "請檢查資料庫規則"}`);
      this.updateModalSyncUI(`同步錯誤：${e?.message || "請檢查網路或權限"}`);
    }
  }

  fetchTimeout(url, ms = 8500, parentSig = null) {
    const ac = new AbortController(), t = setTimeout(() => ac.abort(), ms);
    if (parentSig) parentSig.addEventListener("abort", () => ac.abort(), { once: true });
    return fetch(url, { signal: ac.signal, cache: "no-store" }).finally(() => clearTimeout(t));
  }

  raceText(url, ms = 8500, parentSig = null) {
    const enc = encodeURIComponent(url), group = new AbortController();
    if (parentSig) parentSig.addEventListener("abort", () => group.abort(), { once: true });
    const ok = (r) => { if (!r.ok) throw 0; return r.text(); };
    return Promise.any([
      this.fetchTimeout(`https://api.allorigins.win/get?url=${enc}`, ms, group.signal).then((r) => r.json()).then((d) => { if (!d?.contents) throw 0; return d.contents; }),
      this.fetchTimeout(`https://api.codetabs.com/v1/proxy?quest=${enc}`, ms, group.signal).then(ok),
      this.fetchTimeout(`https://corsproxy.io/?url=${enc}`, ms, group.signal).then(ok)
    ]).finally(() => group.abort());
  }

  filterValid(list) {
    const srcMap = new Map(this.sources.map((s) => [s.id, s])), nameMap = new Map(this.sources.map((s) => [s.name, s]));
    return (list || []).filter((it) => {
      const pid = [...srcMap.keys()].find((id) => it.id?.startsWith(`${id}-`));
      const src = (pid && srcMap.get(pid)) || nameMap.get(it.sourceName);
      return src && this.isRelevant(src, it.title || "", it.summary || "");
    });
  }

  async initData() {
    this.articles = this.filterValid(store.get("cached_articles_v2", []));
    if (this.cat !== "tool") {
      this.articles.length ? this.render(true) : this.renderSkeleton(4);
    }
    try {
      const r = await this.fetchTimeout(`./data/feeds.json?t=${Date.now()}`, 4500);
      if (r.ok) {
        this.articles = this.merge(this.articles, this.filterValid((await r.json()).items));
        store.set("cached_articles_v2", this.articles.slice(0, 120));
        if (this.cat !== "tool") this.render();
      }
    } catch {}
    const bg = this.articles.length > 0;
    if (bg && "requestIdleCallback" in window) requestIdleCallback(() => this.fetchLiveRSS(true), { timeout: 1500 });
    else await this.fetchLiveRSS(bg);
  }

  refreshAll() {
    if (this.cat === "tool") return this.reloadAllApps();
    if (this.cat === "saved") return this.user ? this.syncCloud() : this.render(true);
    if (this.query && (!this.getFiltered().length || this.forceOnline)) return this.triggerOnlineSearch();
    return this.fetchLiveRSS(false);
  }

  async fetchLiveRSS(bg = false) {
    this.articles = this.filterValid(this.articles);
    if (!this.sources.length) { store.set("cached_articles_v2", []); this.setStatus("尚未訂閱來源，請點右上角 ⚙️ 新增"); return this.cat !== "tool" && this.render(true); }
    if (this.fetching) return;
    this.fetching = true;
    this.setStatus(bg ? "背景過濾並同步中..." : "正在抓取並過濾主體情報...", true);

    let dropped = 0;
    const res = await Promise.allSettled(this.sources.map((s) => this.fetchFeed(s, null, true)));
    const incoming = res.flatMap((r) => { if (r.status !== "fulfilled") return []; dropped += r.value.dropped; return r.value.items; });
    this.fetching = false;

    if (incoming.length) {
      this.articles = this.filterValid(this.merge(this.articles, incoming));
      store.set("cached_articles_v2", this.articles.slice(0, 120));
      this.setStatus(`${dropped > 0 ? `已過濾 ${dropped} 則非主體` : "已同步最新精選"} · 共 ${this.articles.length} 則`);
      if (this.cat !== "tool") this.render();
    } else {
      this.setStatus(this.articles.length ? `已顯示快取精選（${this.articles.length} 則）` : "離線模式（可檢視已收藏內容）");
      if (this.cat !== "tool") this.render(true);
    }
  }

  unwrapLink(raw) {
    try { const u = new URL(raw); if (u.hostname.includes("bing.com") && u.searchParams.get("url")) return u.searchParams.get("url"); } catch {}
    return raw;
  }

  async fetchFeed(src, customUrl = null, filter = false) {
    const url = customUrl || src.url, feedGroup = new AbortController();
    const finish = (items) => {
      if (!filter) return items;
      const kept = items.filter((it) => this.isRelevant(src, it.title, it.summary));
      return { items: kept, dropped: items.length - kept.length };
    };

    const xmlTask = this.raceText(url, 8500, feedGroup.signal).then((xml) => {
      const nodes = [...this.parser.parseFromString(xml, "text/xml").querySelectorAll("item, entry")].slice(0, 22);
      if (!nodes.length) throw 0;
      return finish(nodes.map((n) => {
        const pub = n.getElementsByTagName("News:Source")[0]?.textContent || n.querySelector("source")?.textContent;
        return this.normalizeItem(
          pub ? { ...src, name: pub.trim() } : src,
          n.querySelector("title")?.textContent,
          this.unwrapLink((n.querySelector("link")?.textContent || n.querySelector("link")?.getAttribute("href") || "#").trim()),
          n.querySelector("description, summary, content")?.textContent,
          n.querySelector("pubDate, updated, published")?.textContent
        );
      }));
    });

    const jsonTask = this.fetchTimeout(`https://api.rss2json.com/v1/api.json?rss_url=${encodeURIComponent(url)}`, 8000, feedGroup.signal)
      .then((r) => r.json())
      .then((d) => {
        if (d.status !== "ok" || !d.items?.length) throw 0;
        return finish(d.items.slice(0, 22).map((it) => this.normalizeItem(src, it.title, this.unwrapLink(it.link), it.description || it.content, it.pubDate?.replace(" ", "T") + "Z")));
      });

    try { return await Promise.any([xmlTask, jsonTask]); }
    catch { return filter ? { items: [], dropped: 0 } : []; }
    finally { feedGroup.abort(); }
  }

  normalizeItem(src, rawTitle, rawLink, rawDesc, rawDate) {
    const title = (rawTitle || "無標題").trim(), link = (rawLink || "#").trim();
    const summary = (rawDesc || "").replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim().slice(0, 120);
    const pubDate = rawDate && !Number.isNaN(new Date(rawDate).getTime()) ? new Date(rawDate).getTime() : Date.now();
    return { id: `${src.id}-${link || title}`, category: src.category, sourceName: src.name, title, link, summary, pubDate, tags: this.extractTags(src.category, `${title} ${summary}`) };
  }

  merge(a, b) {
    const map = new Map();
    [...a, ...b].forEach((it) => { const k = it.title.replace(/\s+/g, "").toLowerCase(); if (!map.has(k) || it.pubDate >= map.get(k).pubDate) map.set(k, it); });
    return [...map.values()].sort((x, y) => y.pubDate - x.pubDate);
  }

  extractTags(cat, text) {
    if (cat === "cosplay") {
      const ev = text.match(/(CWT-?\d*|FF\d+|PF\d+|GJ\d+|Fancy Frontier)/i);
      const vn = text.match(/(花博爭艷館|台大體育館|南港展覽館|世貿一館|高雄駁二|台中文化創意產業園區|松山文創園區|華山1914)/);
      const pr = text.match(/(NT\$\s?\d+|免費入場|單日票\s?\d+元?|\d{3}\s?元)/i);
      return [ev?.[0].toUpperCase(), vn?.[0], pr?.[0]].filter(Boolean);
    }
    if (cat === "anime") return [/第二季|第2期|續篇|續作|劇場版|動畫化/.test(text) && "續作 / 動畫化", /新番|PV|視覺圖|聲優|放送/.test(text) && "新番情報"].filter(Boolean);
    if (cat === "jpop") return [/演唱會|巡演|LIVE|TOUR|巨蛋|Zepp|小巨蛋/i.test(text) && "演唱會 / 巡演", /新曲|單曲|專輯|MV|配信|發行/.test(text) && "新曲情報"].filter(Boolean);
    return [];
  }

  getFiltered() {
    const q = this.query.toLowerCase(), pool = this.cat === "saved" ? this.saved : this.articles;
    return pool.filter((it) => (this.cat === "all" || this.cat === "saved" || it.category === this.cat) && (!q || `${it.title} ${it.summary} ${(it.tags || []).join(" ")}`.toLowerCase().includes(q)));
  }

  triggerOnlineSearch() {
    this.forceOnline = true;
    this.onlineCache.delete(this.query.toLowerCase());
    this.searchingOnline = true;
    this.searchGoogleOnline(this.query);
  }

  onQueryOrTabChange() {
    if (this.cat === "tool") return;
    this.forceOnline = false;
    const matches = this.getFiltered();
    if (this.cat === "saved") {
      this.searchingOnline = false;
      this.setStatus(this.user ? `已連結雲端同步（${this.user.email}）` : "本機收藏（登入 Google 可跨裝置同步）");
      return this.render(true);
    }
    if (!this.query || matches.length || this.onlineCache.has(this.query.toLowerCase())) {
      this.searchingOnline = false; this.searchSeq++;
      if (!this.query) this.setStatus(`精選主體情報 · 共 ${matches.length} 則`);
      return this.render(true);
    }
    this.searchingOnline = true; this.render(true); this.searchGoogleOnline(this.query);
  }

  async searchGoogleOnline(q) {
    const seq = ++this.searchSeq;
    this.setStatus(`正在線上搜尋「${q}」相關報導...`, true);
    this.renderSkeleton(3);

    const [gRes, bRes] = await Promise.allSettled([
      this.fetchFeed({ id: "google-live", category: "google", name: "Google 新聞" }, `https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=zh-TW&gl=TW&ceid=TW:zh-Hant`),
      this.fetchFeed({ id: "bing-live", category: "google", name: "Bing 新聞" }, `https://www.bing.com/news/search?q=${encodeURIComponent(q)}&format=rss&mkt=zh-TW`)
    ]);
    if (seq !== this.searchSeq) return;

    const raw = [...(gRes.status === "fulfilled" ? gRes.value : []), ...(bRes.status === "fulfilled" ? bRes.value : [])];
    const cleaned = this.merge([], raw.map((it) => {
      const idx = it.title.lastIndexOf(" - "), hasPub = idx > 0 && idx > it.title.length - 28;
      const title = hasPub ? it.title.slice(0, idx).trim() : it.title, sourceName = hasPub ? it.title.slice(idx + 3).trim() : it.sourceName;
      const txt = `${title} ${it.summary}`;
      const type = /Cosplay|CWT|FF\d+|PF\d+|場次/i.test(txt) ? "cosplay" : /動畫|新番|漫畫|劇場版|第二季/.test(txt) ? "anime" : /演唱會|新曲|單曲|J-POP|巡演/i.test(txt) ? "jpop" : "google";
      return { ...it, title, sourceName, tags: this.extractTags(type, txt) };
    }));

    this.onlineCache.set(q.toLowerCase(), cleaned);
    this.searchingOnline = false;
    this.setStatus(cleaned.length ? `線上搜尋結果：「${q}」` : `查無「${q}」相關報導`);
    this.render(true);
  }

  saveFavs() {
    this.savedMap = new Map(this.saved.map((x) => [x.id, x]));
    store.set("saved_offline_articles_v1", this.saved);
    this.updateSavedTab();
  }
  updateSavedTab() { const t = document.querySelector('[data-category="saved"]'); if (t) t.textContent = `已收藏 (${this.saved.length})`; }
  findArticle(id) { return this.savedMap.get(id) || this.articles.find((x) => x.id === id) || [...this.onlineCache.values()].flat().find((x) => x.id === id); }

  patchCard(id) {
    if (this.cat === "saved") return this.render(true);
    const el = $("news-list")?.querySelector(`.news-card[data-id="${cssEsc(id)}"]`);
    const item = this.findArticle(id);
    if (el && item) el.outerHTML = this.cardHTML(item, false);
  }

  async toggleFavorite(id) {
    const idx = this.saved.findIndex((x) => x.id === id);
    if (idx !== -1) {
      this.saved.splice(idx, 1); this.saveFavs(); this.patchCard(id); this.setStatus("已移除收藏");
      window.cloudSync?.removeFavoriteItem(id).catch(() => {});
      return;
    }
    const target = this.findArticle(id);
    if (!target) return;

    const autoDl = this.settings.autoOffline !== false;
    const entry = { ...target, savedAt: Date.now(), offlineStatus: autoDl ? "fetching" : "summary-only", offlineParagraphs: [] };
    this.saved.unshift(entry); this.saveFavs(); this.patchCard(id);

    if (autoDl) {
      this.setStatus("已加入收藏，正在離線保存內文...", true);
      await this.downloadArticle(entry);
    } else {
      if (this.user) window.cloudSync?.syncFavoriteItem(entry).catch(() => {});
      this.setStatus("已加入收藏（僅保存摘要）");
    }
  }

  async downloadArticle(item, refreshReader = false) {
    const paras = await this.fetchFullText(item.link);
    const cur = this.savedMap.get(item.id);
    if (!cur) return;
    Object.assign(cur, { offlineParagraphs: paras, offlineStatus: paras.length ? "ready" : "summary-only", savedAt: Date.now() });
    this.saveFavs(); this.patchCard(item.id);
    if (this.user) window.cloudSync?.syncFavoriteItem(cur).catch(() => {});
    this.setStatus(paras.length ? `已離線保存全文（${paras.length} 段）` : "已保存摘要並同步");
    if (refreshReader && this.reader.open) this.openReader(item.id);
  }

  async redownloadOne(id, refreshReader = false) {
    const item = this.savedMap.get(id);
    if (!item || !navigator.onLine) return this.setStatus("請先連線網路再重新抓取");
    item.offlineStatus = "fetching"; this.patchCard(id);
    await this.downloadArticle(item, refreshReader);
  }

  async redownloadAll() {
    if (!navigator.onLine) return this.setStatus("目前為離線狀態");
    const queue = [...this.saved];
    this.setStatus(`正在批次更新離線內容（${queue.length} 則）...`, true);
    const worker = async () => { while (queue.length) await this.redownloadOne(queue.shift().id); };
    await Promise.all([worker(), worker(), worker()]);
    this.setStatus("全部收藏離線內容已更新");
  }

  async fetchFullText(url) {
    if (!url || url === "#" || !navigator.onLine) return [];
    try {
      const doc = this.parser.parseFromString(await this.raceText(url, 8000), "text/html");
      doc.querySelectorAll("script,style,nav,header,footer,aside,iframe").forEach((e) => e.remove());
      const root = doc.querySelector("article, main, .article-content, .news-content, .entry-content") || doc.body;
      const paras = [...new Set([...root.querySelectorAll("p, h2, h3")].map((n) => n.textContent.replace(/\s+/g, " ").trim()).filter((t) => t.length >= 16 && t.length <= 800))];
      return paras.length >= 2 ? paras.slice(0, 35) : [];
    } catch { return []; }
  }

  openReader(id) {
    const it = this.findArticle(id);
    if (!it) return;
    const paras = it.offlineParagraphs || [];
    const chars = (paras.length ? paras.join("") : it.summary || "").length;
    const mins = Math.max(1, Math.round(chars / 380));
    const dateStr = new Date(it.savedAt || it.pubDate).toLocaleString("zh-TW", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });

    $("reader-tag").innerHTML = `${ICO.marked}<span>${paras.length ? `離線全文 · ${paras.length} 段` : "離線摘要"}</span>`;
    $("reader-progress").style.transform = "scaleX(0)";

    const bodyHtml = paras.length
      ? paras.map((p) => (p.length < 34 && !/[。！？.!?」』）)]$/.test(p) ? `<h3>${esc(p)}</h3>` : `<p>${esc(p)}</p>`)).join("")
      : `<p>${esc(it.summary)}</p><div class="reader-notice">目前僅有摘要（或從其他裝置同步），可點下方「重新抓取」下載完整離線內文。</div>`;

    $("reader-body").innerHTML = `
      <div class="reader-kicker"><strong>${esc(it.sourceName)}</strong><span>·</span><span>${dateStr}</span><span>·</span><span>約 ${mins} 分鐘閱讀</span></div>
      <h2 class="reader-title">${esc(it.title)}</h2>
      ${it.tags?.length ? `<div class="card-tags">${it.tags.map((t) => `<span class="info-pill">${esc(t)}</span>`).join("")}</div>` : ""}
      <div class="reader-divider"></div>
      <div class="reader-content">${bodyHtml}</div>`;

    $("btn-reader-origin").href = it.link || "#";
    $("btn-reader-remove").onclick = () => { this.toggleFavorite(it.id); this.reader.close(); };
    $("btn-reader-redownload").onclick = () => this.redownloadOne(it.id, true);
    this.reader.showModal();
    $("reader-body").scrollTop = 0;
  }

  setStatus(text, syncing = false) {
    $("status-banner").classList.toggle("is-syncing", syncing);
    $("status-banner").innerHTML = `<span class="status-left"><span class="status-dot"></span><span>${esc(text)}</span></span><button type="button" class="status-sync-btn" id="btn-inline-refresh">↻ 刷新</button>`;
  }

  renderSkeleton(n) {
    this.io?.disconnect();
    $("news-list").innerHTML = Array.from({ length: n }, () => `<div class="skeleton-card"><div class="skeleton-line w-35"></div><div class="skeleton-line w-90"></div><div class="skeleton-line w-70"></div></div>`).join("");
  }

  cardHTML(it, isFav = false) {
    const cls = ["anime", "cosplay", "jpop", "google"].includes(it.category) ? it.category : "anime";
    const saved = this.savedMap.get(it.id), fetching = saved?.offlineStatus === "fetching";
    const time = new Date(it.pubDate).toLocaleDateString("zh-TW", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
    const saveInner = fetching ? `<span class="btn-spin"></span><span>保存中</span>` : saved ? `${ICO.marked}<span>已收藏</span>` : `${ICO.mark}<span>收藏</span>`;

    return `
      <article class="news-card card-${cls} ${saved ? "is-saved" : ""}" data-id="${esc(it.id)}">
        <div class="card-meta">
          <span class="source-tag"><span class="cat-pill">${CAT_LABELS[cls]}</span><span class="source-name">${esc(it.sourceName)}</span></span>
          <span class="card-time">${time}</span>
        </div>
        <a class="card-title-link" href="${esc(it.link)}" target="_blank" rel="noopener"><h2 class="card-title">${esc(it.title)}</h2></a>
        ${it.summary ? `<p class="card-summary">${esc(it.summary)}</p>` : ""}
        ${it.tags?.length ? `<div class="card-tags">${it.tags.map((t) => `<span class="info-pill">${esc(t)}</span>`).join("")}</div>` : ""}
        <div class="card-footer">
          <div class="card-actions-left">
            <button class="pill-btn ${fetching ? "is-fetching" : saved ? "is-saved" : ""}" data-act="save" data-id="${esc(it.id)}">${saveInner}</button>
            ${saved ? `<button class="pill-btn is-read" data-act="read" data-id="${esc(it.id)}">${ICO.book}<span>離線閱讀</span></button>` : ""}
            ${saved && isFav ? `<button class="pill-btn is-sync" data-act="redl" data-id="${esc(it.id)}">${ICO.sync}<span>重新抓取</span></button>` : ""}
          </div>
          <a class="pill-btn is-origin" href="${esc(it.link)}" target="_blank" rel="noopener"><span>原文</span>${ICO.ext}</a>
        </div>
      </article>`;
  }

  mountBatch(items, { prefix = "", suffix = "", isFav = false } = {}) {
    this.io?.disconnect();
    const first = items.slice(0, PAGE_SIZE);
    this.batchState = { items, cursor: first.length, isFav };
    const hasMore = this.batchState.cursor < items.length;
    $("news-list").innerHTML = `${prefix}${first.map((it) => this.cardHTML(it, isFav)).join("")}${hasMore ? '<div class="scroll-sentinel" id="scroll-sentinel"></div>' : ""}${suffix}`;
    const sentinel = $("scroll-sentinel");
    if (sentinel) this.io?.observe(sentinel);
  }

  appendNextBatch() {
    const { items, cursor, isFav } = this.batchState;
    const sentinel = $("scroll-sentinel");
    if (!sentinel || cursor >= items.length) return this.io?.disconnect();
    const next = items.slice(cursor, cursor + PAGE_SIZE);
    this.batchState.cursor += next.length;
    sentinel.insertAdjacentHTML("beforebegin", next.map((it) => this.cardHTML(it, isFav)).join(""));
    if (this.batchState.cursor >= items.length) {
      this.io?.disconnect();
      sentinel.remove();
    }
  }

  render(force = false) {
    if (this.cat === "tool") return;
    const list = this.getFiltered();
    if (this.cat === "saved") {
      this.io?.disconnect();
      if (!list.length) {
        $("news-list").innerHTML = `<div class="empty-card"><div>尚無收藏文章，點擊卡片左下角「收藏」即可離線保存</div></div>`;
        return;
      }
      this.mountBatch(list, {
        prefix: `<div class="favorites-toolbar"><span>${this.user ? "☁️ 已連結 Google 雲端同步" : "登入 Google 可跨裝置同步收藏"}</span><button class="pill-btn is-saved" id="btn-batch-redownload">${ICO.sync}<span>全部更新</span></button></div>`,
        isFav: true
      });
      return;
    }

    if (this.query && (!list.length || this.forceOnline)) {
      if (this.searchingOnline) return this.renderSkeleton(3);
      const online = this.onlineCache.get(this.query.toLowerCase()) || [], webUrl = `https://www.google.com/search?q=${encodeURIComponent(this.query)}`;
      if (!online.length) {
        this.io?.disconnect();
        $("news-list").innerHTML = `<div class="empty-card"><div>查無「${esc(this.query)}」的直接報導</div><a class="google-web-btn" href="${webUrl}" target="_blank" rel="noopener">直接用 Google 網頁搜尋「${esc(this.query)}」↗</a></div>`;
        return;
      }
      this.mountBatch(online, {
        prefix: `<div class="google-search-notice"><span>線上新聞頻道搜尋結果（${online.length} 則）</span></div>`,
        suffix: `<a class="google-web-btn" href="${webUrl}" target="_blank" rel="noopener">前往 Google 查看更多「${esc(this.query)}」↗</a>`
      });
      return;
    }

    const sig = `${this.cat}|${this.query}|${this.forceOnline}|${list.length}|${this.saved.length}|${list[0]?.id || ""}`;
    if (!force && sig === this.lastHash) return;
    this.lastHash = sig;

    if (!list.length) {
      this.io?.disconnect();
      $("news-list").innerHTML = `<div class="empty-card"><div>此分類暫無符合主體的情報，可下拉刷新或點擊右上角 ⚙️ 新增來源</div></div>`;
      return;
    }

    const bar = this.query ? `<div class="google-search-notice"><span>本機符合 ${list.length} 則</span><button class="pill-btn is-sync" id="btn-force-google">${ICO.sync}<span>改用線上新聞搜尋</span></button></div>` : "";
    this.mountBatch(list, { prefix: bar });
  }

  saveSources() {
    store.set("custom_rss_sources_v1", this.sources);
    store.set("rss_source_meta_v1", this.sourceMeta);
    this.queueConfigSync();
  }

  renderSources() {
    $("rss-source-list").innerHTML = this.sources.length
      ? this.sources.map((s, i) => `<li class="rss-source-item"><span>[${esc(s.category.toUpperCase())}] ${esc(s.name)}</span><button class="pill-btn is-danger" data-del="${i}">刪除</button></li>`).join("")
      : `<li class="rss-source-item" style="color:var(--muted)">目前無訂閱來源，可從上方新增或點「恢復預設」</li>`;
  }

  removeSource(i) {
    const rm = this.sources.splice(i, 1)[0];
    if (!rm) return;
    const deleted = new Set(this.sourceMeta.deletedIds || []);
    if (rm.id) deleted.add(rm.id);
    this.sourceMeta = { updatedAt: Date.now(), deletedIds: [...deleted].slice(-60) };
    this.saveSources();
    this.articles = this.articles.filter((it) => !(it.id?.startsWith(`${rm.id}-`) || it.sourceName === rm.name));
    store.set("cached_articles_v2", this.articles);
    this.renderSources(); this.render(true); this.setStatus(`已移除「${rm.name}」`);
  }
}

window.app = new NewsApp();
