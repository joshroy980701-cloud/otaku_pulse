const DEFAULT_SOURCES = [
  { id: "gnn-acg", category: "anime", name: "巴哈姆特 GNN 動漫", url: "https://gnn.gamer.com.tw/rss.xml" },
  { id: "ann-news", category: "anime", name: "Anime News Network", url: "https://www.animenewsnetwork.com/all/rss.xml" },
  { id: "tw-cosplay", category: "cosplay", name: "台灣 Cosplay 場次速報", url: "https://news.google.com/rss/search?q=台灣+Cosplay+場次+OR+CWT+OR+開拓動漫祭&hl=zh-TW&gl=TW&ceid=TW:zh-Hant" },
  { id: "natalie-music", category: "jpop", name: "音楽ナタリー (J-POP)", url: "https://natalie.mu/music/feed/news" },
  { id: "jpop-tw", category: "jpop", name: "J-POP 演唱會與新曲情報", url: "https://news.google.com/rss/search?q=日本歌手+演唱會+OR+新曲+OR+J-POP&hl=zh-TW&gl=TW&ceid=TW:zh-Hant" }
];

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const store = {
  get: (k, fb) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : fb; } catch { return fb; } },
  set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
};

class NewsApp {
  constructor() {
    this.sources = store.get("custom_rss_sources_v1", [...DEFAULT_SOURCES]);
    this.smartFilter = store.get("smart_theme_filter_v1", true);
    this.articles = [];
    this.filteredOutCount = 0;
    this.saved = store.get("saved_offline_articles_v1", []);
    this.onlineCache = new Map();
    this.cat = "all";
    this.query = "";
    this.user = null;
    this.fetching = false;
    this.searchingOnline = false;
    this.forceOnline = false;
    this.searchSeq = 0;
    this.lastHash = "";

    this.mountDynamicUI();
    this.initViewport();
    this.bindEvents();
    this.initIconTools();
    this.initCloud();
    this.initData();
  }

  /* 1. 主題相關性過濾引擎（排除純遊戲、3C、電競、非 J-POP 雜訊） */
  isRelevant(cat, title, summary, sourceName = "") {
    if (!this.smartFilter || cat === "google" || cat === "saved") return true;
    const text = `${title} ${summary}`;

    if (/顯示卡|主機板|處理器評測|筆電開箱|股市|台股|房價|政治人物|選舉/.test(text) && !/動畫|漫畫|動漫|Cosplay|演唱會|新曲/.test(text)) {
      return false;
    }

    if (cat === "anime") {
      if (/Anime News Network/i.test(sourceName)) return true;
      const hasAnime = /動畫|新番|漫畫|輕小說|聲優|劇場版|PV|視覺圖|連載|單行本|周邊|模型|公仔|一番賞|Vtuber|hololive|にじさんじ|彩虹社|二次元|同人|Jump|講談社|角川|集英社|MAPPA|ufotable|京阿尼|Anime|Manga|Seiyuu/i.test(text);
      const isPureGame = /英雄聯盟|LOL|特戰英豪|傳說對決|APEX|Steam\s?新品|PS5\s?獨佔|Xbox|Switch\s?2|實況主|電競賽事|攻略/i.test(text);
      return hasAnime && !isPureGame;
    }

    if (cat === "cosplay") {
      const hasCos = /Cosplay|Coser|角色扮演|CWT|FF\d+|PF\d+|GJ\d+|Fancy Frontier|開拓動漫祭|漫博|漫畫博覽會|國際動漫節|動漫展|同人誌/i.test(text);
      const hasTwEvent = /台灣|台北|台中|高雄|台南|桃園|新北|花博|台大|南港|世貿|駁二|松菸|華山|CWT|FF\d+|PF\d+|GJ\d+|漫博|動漫節|場次|出角/i.test(text);
      return hasCos && hasTwEvent;
    }

    if (cat === "jpop") {
      const isNonJpop = /韓團|韓國女團|韓國男團|K-POP|KPOP|BTS|BLACKPINK|TWICE|NewJeans|aespa|IVE|Taylor Swift|泰勒絲/i.test(text) && !/J-POP|日本|日團|日語|合作/.test(text);
      if (isNonJpop) return false;
      return /J-POP|JPOP|日本歌手|日團|樂團|聲優|演唱會|巡演|LIVE|TOUR|巨蛋|武道館|Zepp|小巨蛋|新曲|單曲|專輯|MV|配信|紅白|Oricon|Billboard Japan|YOASOBI|米津玄師|Ado|King Gnu|Official髭男dism|Mrs\. GREEN APPLE|LiSA|Aimer|藤井風|あいみょん|宇多田光|ONE OK ROCK|RADWIMPS|Vaundy|Creepy Nuts|ずっと真夜中でいいのに|ヨルシカ|乃木坂|櫻坂|日向坂|Snow Man|SixTONES|STARTO|ナタリー|主題曲|片頭曲|片尾曲|OP|ED/i.test(text);
    }

    return true;
  }

  /* 2. 動態掛載 Google 登入鈕、收藏分頁與極簡離線閱讀器 */
  mountDynamicUI() {
    const authBtn = document.createElement("button");
    authBtn.id = "btn-google-auth";
    authBtn.className = "auth-pill-btn";
    authBtn.textContent = "Google 登入";
    authBtn.onclick = () => this.toggleAuth();
    $("header-actions")?.insertBefore(authBtn, $("btn-refresh"));
    this.authBtn = authBtn;

    const savedTab = document.createElement("button");
    savedTab.className = "tab";
    savedTab.dataset.category = "saved";
    $("category-tabs")?.appendChild(savedTab);
    this.updateSavedTab();

    const dlg = document.createElement("dialog");
    dlg.id = "offline-reader-modal";
    dlg.innerHTML = `
      <div class="reader-shell">
        <div class="reader-header">
          <span class="chip-btn is-saved" id="reader-tag">離線收藏</span>
          <button class="icon-btn" id="btn-close-reader">✕</button>
        </div>
        <div class="reader-body" id="reader-body"></div>
        <div class="reader-footer">
          <button class="chip-btn is-danger" id="btn-reader-remove">移除收藏</button>
          <div style="display:flex;gap:6px">
            <button class="chip-btn is-green" id="btn-reader-redownload">重新下載</button>
            <a class="chip-btn is-blue" id="btn-reader-origin" target="_blank" rel="noopener">開啟原文 ↗</a>
          </div>
        </div>
      </div>`;
    document.body.appendChild(dlg);
    this.reader = dlg;
    $("btn-close-reader").onclick = () => dlg.close();
    dlg.onclick = (e) => { if (e.target === dlg) dlg.close(); };
  }

  /* 3. 120Hz VSync 偵測 + 原生平滑滾動 + 下拉重新整理 */
  initViewport() {
    const vp = $("scroll-viewport"), content = $("scroll-content"), topBtn = $("btn-top"), badge = $("hz-badge");
    let frames = 0, lastT = performance.now(), curHz = 60, topShown = false;

    const tick = (now) => {
      frames++;
      if (now - lastT >= 500) {
        const raw = Math.round((frames * 1000) / (now - lastT));
        const hz = [60, 90, 120, 144].reduce((a, b) => Math.abs(b - raw) < Math.abs(a - raw) ? b : a);
        if (hz !== curHz) badge.textContent = `${(curHz = hz)}Hz`;
        frames = 0; lastT = now;
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);

    vp.addEventListener("scroll", () => {
      const show = vp.scrollTop >= 320;
      if (show !== topShown) topBtn.classList.toggle("hidden", !(topShown = show));
    }, { passive: true });
    topBtn.onclick = () => vp.scrollTo({ top: 0, behavior: "smooth" });

    const ptr = document.createElement("div");
    ptr.className = "ptr-indicator";
    ptr.innerHTML = `<span class="ptr-spinner">↓</span><span class="ptr-text">下拉更新情報</span>`;
    vp.insertBefore(ptr, content);
    const spinEl = ptr.querySelector(".ptr-spinner"), txtEl = ptr.querySelector(".ptr-text");

    let startY = 0, dist = 0, pulling = false, refreshing = false, vibed = false, raf = false;
    const snapReset = (smooth = true) => {
      content.classList.toggle("is-snapping", smooth);
      ptr.classList.toggle("is-snapping", smooth);
      dist = 0;
      content.style.transform = "translate3d(0,0,0)";
      ptr.style.transform = "translate3d(0,-46px,0)";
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
      if (vp.scrollTop > 0) { pulling = false; return snapReset(false); }
      const dy = e.touches[0].clientY - startY;
      if (dy <= 0) return dist > 0 && snapReset(false);
      dist = Math.min(108, dy * 0.48);
      if (!raf) {
        raf = true;
        requestAnimationFrame(() => {
          raf = false;
          if (!pulling || refreshing) return;
          content.style.transform = `translate3d(0,${dist}px,0)`;
          ptr.style.transform = `translate3d(0,${dist - 46}px,0)`;
          ptr.style.opacity = `${Math.min(1, dist / 66)}`;
          const ready = dist >= 66;
          ptr.classList.toggle("ready", ready);
          txtEl.textContent = ready ? "放開立即同步" : "下拉更新情報";
          if (ready && !vibed && navigator.vibrate) { navigator.vibrate(12); vibed = true; }
          if (!ready) vibed = false;
        });
      }
    }, { passive: true });

    vp.addEventListener("touchend", async () => {
      if (!pulling || refreshing) return;
      pulling = false;
      if (dist < 66) return snapReset(true);
      refreshing = true;
      content.classList.add("is-snapping"); ptr.classList.add("is-snapping", "refreshing"); ptr.classList.remove("ready");
      content.style.transform = "translate3d(0,50px,0)"; ptr.style.transform = "translate3d(0,4px,0)"; ptr.style.opacity = "1";
      spinEl.textContent = "↻"; txtEl.textContent = "正在同步最新情報...";
      await Promise.all([this.refreshAll(), new Promise((r) => setTimeout(r, 400))]);
      txtEl.textContent = "同步完成";
      setTimeout(() => { ptr.classList.remove("refreshing"); spinEl.textContent = "↓"; snapReset(true); refreshing = false; }, 220);
    }, { passive: true });
  }

  /* 4. 事件綁定 */
  bindEvents() {
    let timer;
    const searchInput = $("search-input");
    const clearBtn = $("btn-clear-search");

    $("category-tabs").onclick = (e) => {
      if (!e.target.classList.contains("tab")) return;
      document.querySelectorAll(".tab").forEach((t) => t.classList.remove("active"));
      e.target.classList.add("active");
      this.cat = e.target.dataset.category;
      $("scroll-viewport").scrollTo({ top: 0, behavior: "smooth" });
      this.onQueryOrTabChange();
    };

    searchInput.oninput = (e) => {
      clearTimeout(timer);
      const val = e.target.value.trim();
      clearBtn?.classList.toggle("hidden", !val);
      timer = setTimeout(() => { this.query = val; this.onQueryOrTabChange(); }, 180);
    };

    clearBtn.onclick = () => {
      searchInput.value = "";
      clearBtn.classList.add("hidden");
      this.query = "";
      this.onQueryOrTabChange();
      searchInput.focus();
    };

    searchInput.onkeydown = (e) => {
      if (e.key === "Enter" && this.query && this.cat !== "saved") {
        e.preventDefault();
        this.forceOnline = true;
        this.onlineCache.delete(this.query.toLowerCase());
        this.searchingOnline = true;
        this.searchGoogleOnline(this.query);
      }
    };

    $("news-list").onclick = (e) => {
      if (e.target.closest("#btn-force-google")) {
        this.forceOnline = true;
        this.onlineCache.delete(this.query.toLowerCase());
        this.searchingOnline = true;
        return this.searchGoogleOnline(this.query);
      }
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
        if (id && this.saved.some((x) => x.id === id)) { e.preventDefault(); this.openReader(id); }
      }
    };

    $("btn-refresh").onclick = () => this.refreshAll();
    $("btn-rss-settings").onclick = () => {
      $("toggle-smart-filter").checked = this.smartFilter;
      this.renderSources();
      $("rss-modal").showModal();
    };
    $("btn-close-modal").onclick = () => $("rss-modal").close();

    $("toggle-smart-filter").onchange = (e) => {
      this.smartFilter = e.target.checked;
      store.set("smart_theme_filter_v1", this.smartFilter);
      this.fetchLiveRSS(false);
    };

    $("add-rss-form").onsubmit = (e) => {
      e.preventDefault();
      this.sources.push({ id: `custom-${Date.now()}`, category: $("rss-category").value, name: $("rss-name").value.trim(), url: $("rss-url").value.trim() });
      this.saveSources();
      this.renderSources();
      e.target.reset();
      this.fetchLiveRSS(false);
    };
  }

  /* 4.5 內建標準 512x512 PNG 圖示匯出工具 */
  initIconTools() {
    const fileInput = $("icon-resizer-input");
    const genBtn = $("btn-gen-default-icon");
    const downloadPng = (canvas) => {
      canvas.toBlob((blob) => {
        if (!blob) return;
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = "icon.png";
        a.click();
        $("rss-modal")?.close();
        this.setStatus("已匯出標準 512×512 PNG，請上傳至 GitHub 覆蓋 icon.png");
      }, "image/png");
    };

    if (fileInput) {
      fileInput.onchange = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const img = new Image();
        img.onload = () => {
          const canvas = Object.assign(document.createElement("canvas"), { width: 512, height: 512 });
          const s = Math.min(img.width, img.height);
          canvas.getContext("2d").drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, 512, 512);
          downloadPng(canvas);
        };
        img.src = URL.createObjectURL(file);
      };
    }

    if (genBtn) {
      genBtn.onclick = () => {
        const canvas = Object.assign(document.createElement("canvas"), { width: 512, height: 512 });
        const ctx = canvas.getContext("2d");
        ctx.fillStyle = "#0b0e16";
        ctx.fillRect(0, 0, 512, 512);
        const g = ctx.createLinearGradient(0, 0, 512, 512);
        g.addColorStop(0, "#38bdf8");
        g.addColorStop(1, "#f472b6");
        ctx.strokeStyle = g;
        ctx.lineWidth = 28;
        ctx.beginPath();
        ctx.arc(256, 256, 148, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(256, 256, 56, 0, Math.PI * 2);
        ctx.fill();
        downloadPng(canvas);
      };
    }
  }

  /* 5. Google 帳號頭像顯示與雲端雙向同步 */
  async initCloud() {
    try { await import("./firebase-sync.js"); } catch { return; }
    window.cloudSync?.init(async (user) => {
      this.user = user;
      if (user) {
        const name = (user.displayName || user.email || "已登入").split(" ")[0];
        const initial = esc(name.charAt(0).toUpperCase());
        const photo = user.photoURL || user.providerData?.[0]?.photoURL || "";
        const avatarHtml = photo
          ? `<img class="auth-avatar" src="${esc(photo)}" referrerpolicy="no-referrer" alt="" onerror="this.style.display='none';this.nextElementSibling.style.display='inline-flex'">`
          : "";
        const fallbackStyle = photo ? ' style="display:none"' : "";
        const fallbackHtml = `<span class="auth-avatar auth-avatar-fallback"${fallbackStyle}>${initial}</span>`;

        this.authBtn.classList.add("is-logged-in");
        this.authBtn.innerHTML = `${avatarHtml}${fallbackHtml}<span>${esc(name)}</span>`;
        await this.syncCloud();
      } else {
        this.authBtn.classList.remove("is-logged-in");
        this.authBtn.textContent = "Google 登入";
        this.render(true);
      }
    });
  }

  async toggleAuth() {
    if (!window.cloudSync?.isConfigured) return alert("請先在 firebase-sync.js 填入 Firebase 設定碼");
    if (this.user) {
      if (confirm(`確定要登出 ${this.user.email || "Google 帳號"} 嗎？`)) {
        await window.cloudSync.logout();
        this.setStatus("已登出 Google 帳號");
      }
      return;
    }
    try {
      this.setStatus("正在開啟 Google 登入...", true);
      await window.cloudSync.login();
    } catch (err) {
      this.setStatus(`登入失敗：${err?.message || "請重試"}`);
    }
  }

  async syncCloud() {
    if (!this.user || !window.cloudSync) return;
    this.setStatus("正在同步雲端收藏...", true);
    try {
      const cloudFavs = await window.cloudSync.fetchAllFavorites();
      const map = new Map(cloudFavs.map((it) => [it.id, { ...it, offlineStatus: it.offlineParagraphs?.length ? "ready" : "cloud-only" }]));
      const toUpload = [];

      this.saved.forEach((loc) => {
        const cld = map.get(loc.id);
        const locHas = loc.offlineParagraphs?.length > 0;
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

      const cloudSrc = await window.cloudSync.fetchSources();
      if (cloudSrc?.length) {
        const sMap = new Map([...cloudSrc, ...this.sources].map((s) => [s.url, s]));
        this.sources = [...sMap.values()];
        store.set("custom_rss_sources_v1", this.sources);
      } else if (this.sources.length) {
        await window.cloudSync.syncSources(this.sources);
      }
      this.render(true);
      this.setStatus(`雲端已同步（收藏 ${this.saved.length} 筆）`, false, this.cat === "saved" ? this.saved.length : this.articles.length);
    } catch (e) {
      this.setStatus(`雲端同步錯誤：${e?.message || "請檢查資料庫規則"}`);
    }
  }

  /* 6. 資料載入、多通道並發 RSS 解析與雙引擎線上搜尋 */
  async fetchTimeout(url, ms = 9000) {
    const ac = new AbortController();
    const t = setTimeout(() => ac.abort(), ms);
    try { return await fetch(url, { signal: ac.signal, cache: "no-store" }); } finally { clearTimeout(t); }
  }

  filterValid(list) {
    const ids = this.sources.map((s) => s.id), names = new Set(this.sources.map((s) => s.name));
    let skipped = 0;
    const valid = (list || []).filter((it) => {
      const owned = names.has(it.sourceName) || ids.some((id) => it.id?.startsWith(`${id}-`));
      if (!owned) return false;
      const ok = this.isRelevant(it.category, it.title, it.summary, it.sourceName);
      if (!ok) skipped++;
      return ok;
    });
    this.filteredOutCount = skipped;
    return valid;
  }

  async initData() {
    this.articles = this.filterValid(store.get("cached_articles_v2", []));
    this.articles.length ? this.render(true) : this.renderSkeleton(4);
    try {
      const r = await this.fetchTimeout(`./data/feeds.json?t=${Date.now()}`, 4500);
      if (r.ok) {
        const d = await r.json();
        this.articles = this.merge(this.articles, this.filterValid(d.items));
        store.set("cached_articles_v2", this.articles.slice(0, 120));
        this.render();
      }
    } catch {}
    await this.fetchLiveRSS(this.articles.length > 0);
  }

  refreshAll() {
    if (this.cat === "saved") return this.user ? this.syncCloud() : this.render(true);
    if (this.query && (!this.getFiltered().length || this.forceOnline)) {
      this.onlineCache.delete(this.query.toLowerCase());
      this.searchingOnline = true;
      return this.searchGoogleOnline(this.query);
    }
    return this.fetchLiveRSS(false);
  }

  async fetchLiveRSS(bg = false) {
    this.articles = this.filterValid(this.articles);
    if (!this.sources.length) {
      store.set("cached_articles_v2", []);
      this.setStatus("尚未訂閱 RSS 來源，請點右上角設定新增", false, 0);
      return this.render(true);
    }
    if (this.fetching) return;
    this.fetching = true;
    this.setStatus(bg ? "背景同步最新情報中..." : "正在抓取並篩選主題情報...", true, this.articles.length);

    const res = await Promise.allSettled(this.sources.map((s) => this.fetchFeed(s)));
    const incoming = res.flatMap((r) => (r.status === "fulfilled" ? r.value : []));
    this.fetching = false;

    if (incoming.length) {
      this.articles = this.filterValid(this.merge(this.articles, incoming));
      store.set("cached_articles_v2", this.articles.slice(0, 120));
      const t = new Date().toLocaleTimeString("zh-TW", { hour: "2-digit", minute: "2-digit" });
      const filterHint = this.smartFilter && this.filteredOutCount > 0 ? ` · 已過濾 ${this.filteredOutCount} 則非主題` : "";
      this.setStatus(`${t} 更新${filterHint}`, false, this.articles.length);
      this.render(true);
    } else {
      this.setStatus(this.articles.length ? "已顯示快取情報" : "離線模式（可查看收藏）", false, this.articles.length);
      this.render(true);
    }
  }

  unwrapLink(raw) {
    try {
      const u = new URL(raw);
      if (u.hostname.includes("bing.com") && u.searchParams.get("url")) return u.searchParams.get("url");
    } catch {}
    return raw;
  }

  async fetchFeed(src, customUrl = null) {
    const url = customUrl || src.url;
    const parseXml = (xmlText) => {
      const doc = new DOMParser().parseFromString(xmlText, "text/xml");
      const nodes = [...doc.querySelectorAll("item, entry")].slice(0, 20);
      if (!nodes.length) throw new Error("empty");
      return nodes.map((n) => {
        const rawLink = n.querySelector("link")?.textContent || n.querySelector("link")?.getAttribute("href") || "#";
        const pubTag = n.getElementsByTagName("News:Source")[0]?.textContent || n.querySelector("source")?.textContent;
        const itemSrc = pubTag ? { ...src, name: pubTag.trim() } : src;
        return this.normalizeItem(
          itemSrc,
          n.querySelector("title")?.textContent,
          this.unwrapLink(rawLink.trim()),
          n.querySelector("description, summary, content")?.textContent,
          n.querySelector("pubDate, updated, published")?.textContent
        );
      });
    };

    const tasks = [
      this.fetchTimeout(`https://api.allorigins.win/get?url=${encodeURIComponent(url)}`, 9500)
        .then((r) => r.json())
        .then((d) => { if (!d?.contents) throw new Error("no-contents"); return parseXml(d.contents); }),
      this.fetchTimeout(`https://api.codetabs.com/v1/proxy?quest=${encodeURIComponent(url)}`, 9500)
        .then((r) => { if (!r.ok) throw new Error("bad-status"); return r.text(); })
        .then(parseXml),
      this.fetchTimeout(`https://corsproxy.io/?url=${encodeURIComponent(url)}`, 9000)
        .then((r) => { if (!r.ok) throw new Error("corsproxy-fail"); return r.text(); })
        .then(parseXml),
      this.fetchTimeout(`https://api.rss2json.com/v1/api.json?rss_url=${encodeURIComponent(url)}`, 8500)
        .then((r) => r.json())
        .then((d) => {
          if (d.status !== "ok" || !d.items?.length) throw new Error("rss2json-fail");
          return d.items.slice(0, 20).map((it) => this.normalizeItem(
            src,
            it.title,
            this.unwrapLink(it.link),
            it.description || it.content,
            it.pubDate?.replace(" ", "T") + "Z"
          ));
        })
    ];

    try {
      const items = await Promise.any(tasks);
      return items.filter((it) => this.isRelevant(it.category, it.title, it.summary, it.sourceName));
    } catch {
      return [];
    }
  }

  normalizeItem(src, rawTitle, rawLink, rawDesc, rawDate) {
    const title = (rawTitle || "無標題").trim();
    const link = (rawLink || "#").trim();
    const summary = (rawDesc || "").replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim().slice(0, 120);
    const pubDate = rawDate && !Number.isNaN(new Date(rawDate).getTime()) ? new Date(rawDate).getTime() : Date.now();
    return { id: `${src.id}-${link || title}`, category: src.category, sourceName: src.name, title, link, summary, pubDate, tags: this.extractTags(src.category, `${title} ${summary}`) };
  }

  merge(a, b) {
    const map = new Map();
    [...a, ...b].forEach((it) => {
      const k = it.title.replace(/\s+/g, "").toLowerCase();
      if (!map.has(k) || it.pubDate >= map.get(k).pubDate) map.set(k, it);
    });
    return [...map.values()].sort((x, y) => y.pubDate - x.pubDate);
  }

  extractTags(cat, text) {
    if (cat === "cosplay") {
      const ev = text.match(/(CWT-?\d*|FF\d+|PF\d+|GJ\d+|Fancy Frontier)/i);
      const vn = text.match(/(花博爭艷館|台大體育館|南港展覽館|世貿一館|高雄駁二|台中文化創意產業園區|松山文創園區|華山1914)/);
      const pr = text.match(/(NT\$\s?\d+|免費入場|單日票\s?\d+元?|\d{3}\s?元)/i);
      return [ev && ev[0].toUpperCase(), vn && vn[0], pr && pr[0]].filter(Boolean);
    }
    if (cat === "anime") return [/第二季|第2期|續篇|續作|劇場版|動畫化/.test(text) && "續作 / 動畫化", /新番|PV|視覺圖|聲優|放送/.test(text) && "新番情報"].filter(Boolean);
    if (cat === "jpop") return [/演唱會|巡演|LIVE|TOUR|巨蛋|Zepp|小巨蛋/i.test(text) && "演唱會 / 巡演", /新曲|單曲|專輯|MV|配信|發行/.test(text) && "新曲發行"].filter(Boolean);
    return [];
  }

  /* 7. 搜尋與雙引擎線上備援（Google 新聞 + Bing 新聞） */
  getFiltered() {
    const q = this.query.toLowerCase();
    const pool = this.cat === "saved" ? this.saved : this.articles;
    return pool.filter((it) =>
      (this.cat === "all" || this.cat === "saved" || it.category === this.cat) &&
      (!q || it.title.toLowerCase().includes(q) || it.summary.toLowerCase().includes(q) || (it.tags || []).some((t) => t.toLowerCase().includes(q)))
    );
  }

  onQueryOrTabChange() {
    this.forceOnline = false;
    const matches = this.getFiltered();
    if (this.cat === "saved") {
      this.searchingOnline = false;
      this.setStatus(this.user ? `已同步 Google（${this.user.email}）` : "本機離線收藏", false, matches.length);
      return this.render(true);
    }
    if (!this.query || matches.length) {
      this.searchingOnline = false;
      this.searchSeq++;
      const t = new Date().toLocaleTimeString("zh-TW", { hour: "2-digit", minute: "2-digit" });
      this.setStatus(this.query ? `篩選結果：「${this.query}」` : `${t} 已同步精選情報`, false, matches.length);
      return this.render(true);
    }
    if (this.onlineCache.has(this.query.toLowerCase())) {
      this.searchingOnline = false;
      return this.render(true);
    }
    this.searchingOnline = true;
    this.render(true);
    this.searchGoogleOnline(this.query);
  }

  async searchGoogleOnline(q) {
    const seq = ++this.searchSeq;
    this.setStatus(`正在線上搜尋「${q}」...`, true);
    this.renderSkeleton(3);

    const gUrl = `https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=zh-TW&gl=TW&ceid=TW:zh-Hant`;
    const bUrl = `https://www.bing.com/news/search?q=${encodeURIComponent(q)}&format=rss&mkt=zh-TW`;

    const [gRes, bRes] = await Promise.allSettled([
      this.fetchFeed({ id: "google-live", category: "google", name: "Google 新聞" }, gUrl),
      this.fetchFeed({ id: "bing-live", category: "google", name: "Bing 新聞" }, bUrl)
    ]);
    if (seq !== this.searchSeq) return;

    const raw = [
      ...(gRes.status === "fulfilled" ? gRes.value : []),
      ...(bRes.status === "fulfilled" ? bRes.value : [])
    ];

    const cleaned = this.merge([], raw.map((it) => {
      const idx = it.title.lastIndexOf(" - ");
      const publisher = idx > 0 && idx > it.title.length - 28 ? it.title.slice(idx + 3).trim() : it.sourceName;
      const title = idx > 0 && idx > it.title.length - 28 ? it.title.slice(0, idx).trim() : it.title;
      const txt = `${title} ${it.summary}`;
      const type = /Cosplay|CWT|FF\d+|PF\d+|場次/i.test(txt) ? "cosplay" : /動畫|新番|漫畫|劇場版|第二季/.test(txt) ? "anime" : /演唱會|新曲|單曲|J-POP|巡演/i.test(txt) ? "jpop" : "google";
      return { ...it, title, sourceName: publisher, tags: this.extractTags(type, txt) };
    }));

    this.onlineCache.set(q.toLowerCase(), cleaned);
    this.searchingOnline = false;
    this.setStatus(cleaned.length ? `線上搜尋：「${q}」` : `無「${q}」直接報導`, false, cleaned.length);
    this.render(true);
  }
  /* 8. 收藏、離線正文擷取與閱讀器 */
  saveFavs() { store.set("saved_offline_articles_v1", this.saved); this.updateSavedTab(); }
  updateSavedTab() { const t = document.querySelector('[data-category="saved"]'); if (t) t.textContent = `收藏 (${this.saved.length})`; }
  findArticle(id) {
    return this.saved.find((x) => x.id === id) || this.articles.find((x) => x.id === id) || [...this.onlineCache.values()].flat().find((x) => x.id === id);
  }

  async toggleFavorite(id) {
    const idx = this.saved.findIndex((x) => x.id === id);
    if (idx !== -1) {
      this.saved.splice(idx, 1);
      this.saveFavs();
      this.render(true);
      this.setStatus("已移除收藏");
      window.cloudSync?.removeFavoriteItem(id).catch(() => {});
      return;
    }
    const target = this.findArticle(id);
    if (!target) return;
    const entry = { ...target, savedAt: Date.now(), offlineStatus: "fetching", offlineParagraphs: [] };
    this.saved.unshift(entry);
    this.saveFavs();
    this.render(true);
    this.setStatus("已加入收藏，正在保存離線全文...", true);

    const paras = await this.fetchFullText(target.link);
    const cur = this.saved.find((x) => x.id === id);
    if (!cur) return;
    cur.offlineParagraphs = paras;
    cur.offlineStatus = paras.length ? "ready" : "summary-only";
    this.saveFavs();
    this.render(true);
    if (this.user) window.cloudSync?.syncFavoriteItem(cur).catch(() => {});
    this.setStatus(paras.length ? `已離線保存全文（${paras.length} 段）` : "已加入收藏並同步");
  }

  async redownloadOne(id, refreshReader = false) {
    const item = this.saved.find((x) => x.id === id);
    if (!item || !navigator.onLine) return this.setStatus("請先連線網路再重新下載");
    item.offlineStatus = "fetching";
    this.render(true);
    const paras = await this.fetchFullText(item.link);
    item.offlineParagraphs = paras;
    item.offlineStatus = paras.length ? "ready" : "summary-only";
    item.savedAt = Date.now();
    this.saveFavs();
    this.render(true);
    if (this.user) window.cloudSync?.syncFavoriteItem(item).catch(() => {});
    this.setStatus(paras.length ? `重新下載完成（${paras.length} 段）` : "已更新摘要內容");
    if (refreshReader && this.reader.open) this.openReader(id);
  }

  async redownloadAll() {
    if (!navigator.onLine) return this.setStatus("目前為離線狀態");
    this.setStatus(`正在全部重新下載（${this.saved.length} 筆）...`, true);
    for (const it of [...this.saved]) await this.redownloadOne(it.id);
    this.setStatus("全部收藏離線內容重新下載完成", false, this.saved.length);
  }

  async fetchFullText(url) {
    if (!url || url === "#" || !navigator.onLine) return [];
    for (const proxy of [`https://api.allorigins.win/raw?url=${encodeURIComponent(url)}`, `https://api.codetabs.com/v1/proxy?quest=${encodeURIComponent(url)}`]) {
      try {
        const r = await this.fetchTimeout(proxy);
        if (!r.ok) continue;
        const doc = new DOMParser().parseFromString(await r.text(), "text/html");
        doc.querySelectorAll("script,style,nav,header,footer,aside,iframe").forEach((e) => e.remove());
        const root = doc.querySelector("article, main, .article-content, .news-content, .entry-content") || doc.body;
        const paras = [...new Set([...root.querySelectorAll("p, h2, h3")].map((n) => n.textContent.replace(/\s+/g, " ").trim()).filter((t) => t.length >= 16 && t.length <= 800))];
        if (paras.length >= 2) return paras.slice(0, 35);
      } catch {}
    }
    return [];
  }

  openReader(id) {
    const it = this.findArticle(id);
    if (!it) return;
    const paras = it.offlineParagraphs || [];
    $("reader-tag").textContent = paras.length ? `離線全文 · ${paras.length} 段` : "離線摘要";
    $("reader-body").innerHTML = `
      <div class="card-meta"><span class="source-pill"><span class="cat-dot ${it.category}"></span><span>${esc(it.sourceName)}</span></span><span class="card-time">${new Date(it.savedAt || it.pubDate).toLocaleString("zh-TW", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}</span></div>
      <h2 class="reader-title">${esc(it.title)}</h2>
      ${it.tags?.length ? `<div class="card-tags">${it.tags.map((t) => `<span class="info-pill">${esc(t)}</span>`).join("")}</div>` : ""}
      <div class="reader-content">${paras.length ? paras.map((p) => `<p>${esc(p)}</p>`).join("") : `<p>${esc(it.summary)}</p><div class="reader-notice">若從其他裝置同步此篇收藏，可點下方「重新下載」抓取完整內文。</div>`}</div>
    `;
    $("btn-reader-origin").href = it.link || "#";
    $("btn-reader-remove").onclick = () => { this.toggleFavorite(it.id); this.reader.close(); };
    $("btn-reader-redownload").onclick = () => this.redownloadOne(it.id, true);
    this.reader.showModal();
  }

  /* 9. 畫面渲染與 RSS 來源管理 */
  setStatus(text, syncing = false, count = null) {
    $("status-banner").classList.toggle("is-syncing", syncing);
    $("status-banner").innerHTML = `<span class="status-left"><span class="status-dot"></span><span>${esc(text)}</span></span>${typeof count === "number" ? `<span class="status-count">${count} 則</span>` : ""}`;
  }

  renderSkeleton(n) {
    $("news-list").innerHTML = Array.from({ length: n }, () => `<div class="skeleton-card"><div class="skeleton-line w-35"></div><div class="skeleton-line w-90"></div><div class="skeleton-line w-70"></div></div>`).join("");
  }

  cardHTML(it, isFavTab = false) {
    const map = { anime: ["日本動漫", "anime"], cosplay: ["台灣 Cosplay", "cosplay"], jpop: ["J-POP", "jpop"], google: ["線上搜尋", "google"] };
    const [label, cls] = map[it.category] || map.anime;
    const saved = this.saved.find((x) => x.id === it.id);
    const fetching = saved?.offlineStatus === "fetching";
    const time = new Date(it.pubDate).toLocaleDateString("zh-TW", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });

    return `
      <article class="news-card ${saved ? "is-saved" : ""}" data-id="${esc(it.id)}">
        <div class="card-meta">
          <span class="source-pill">
            <span class="cat-dot ${cls}"></span>
            <span class="source-text">${label} · ${esc(it.sourceName)}</span>
          </span>
          <span class="card-time">${time}</span>
        </div>
        <a class="card-title-link" href="${esc(it.link)}" target="_blank" rel="noopener"><h2 class="card-title">${esc(it.title)}</h2></a>
        ${it.summary ? `<p class="card-summary">${esc(it.summary)}</p>` : ""}
        <div class="card-footer">
          <div class="card-tags">${(it.tags || []).map((t) => `<span class="info-pill">${esc(t)}</span>`).join("")}</div>
          <div class="card-actions">
            <button class="chip-btn ${fetching ? "is-blue" : saved ? "is-saved" : ""}" data-act="save" data-id="${esc(it.id)}">${fetching ? "保存中" : saved ? "★ 已收藏" : "☆ 收藏"}</button>
            ${saved ? `<button class="chip-btn is-blue" data-act="read" data-id="${esc(it.id)}">閱讀</button>` : ""}
            ${saved && isFavTab ? `<button class="chip-btn is-green" data-act="redl" data-id="${esc(it.id)}">重載</button>` : ""}
            <a class="btn-open-origin" href="${esc(it.link)}" target="_blank" rel="noopener" title="開啟原文">↗</a>
          </div>
        </div>
      </article>`;
  }

  render(force = false) {
    const list = this.getFiltered();
    if (this.cat === "saved") {
      $("news-list").innerHTML = list.length
        ? `<div class="favorites-toolbar"><span>${this.user ? "已連結 Google 雲端同步" : "登入 Google 可跨裝置同步"}</span><button class="chip-btn is-saved" id="btn-batch-redownload">全部重新下載</button></div>${list.map((it) => this.cardHTML(it, true)).join("")}`
        : `<div class="empty-card"><div>尚無收藏文章，點擊卡片「☆ 收藏」即可離線保存並同步</div></div>`;
      return;
    }

    if (this.query && (!list.length || this.forceOnline)) {
      if (this.searchingOnline) return this.renderSkeleton(3);
      const online = this.onlineCache.get(this.query.toLowerCase()) || [];
      const webUrl = `https://www.google.com/search?q=${encodeURIComponent(this.query)}`;
      $("news-list").innerHTML = online.length
        ? `<div class="google-search-notice"><span>已從線上新聞頻道擷取最新報導</span></div>${online.map((it) => this.cardHTML(it)).join("")}<a class="google-web-btn" href="${webUrl}" target="_blank" rel="noopener">前往 Google 查看更多「${esc(this.query)}」↗</a>`
        : `<div class="empty-card"><div>找不到「${esc(this.query)}」的直接報導</div><a class="google-web-btn" href="${webUrl}" target="_blank" rel="noopener">直接用 Google 網頁搜尋「${esc(this.query)}」↗</a></div>`;
      return;
    }

    const sig = `${this.cat}|${this.query}|${this.forceOnline}|${this.smartFilter}|${list.length}|${this.saved.length}|${list[0]?.id || ""}`;
    if (!force && sig === this.lastHash) return;
    this.lastHash = sig;

    const onlineBar = this.query
      ? `<div class="google-search-notice"><span>本機符合 ${list.length} 則情報</span><button class="chip-btn is-green" id="btn-force-google">改用線上搜尋</button></div>`
      : "";
    $("news-list").innerHTML = list.length
      ? `${onlineBar}${list.map((it) => this.cardHTML(it)).join("")}`
      : `<div class="empty-card"><div>此分類暫無符合主題的情報，可點擊右上角設定新增來源</div></div>`;
  }

  saveSources() {
    store.set("custom_rss_sources_v1", this.sources);
    if (this.user) window.cloudSync?.syncSources(this.sources).catch(() => {});
  }

  renderSources() {
    $("rss-source-list").innerHTML = this.sources.map((s, i) => `
      <li class="rss-source-item">
        <span>[${esc(s.category.toUpperCase())}] ${esc(s.name)}</span>
        <button class="chip-btn is-danger" onclick="app.removeSource(${i})">刪除</button>
      </li>`).join("");
  }

  removeSource(i) {
    const rm = this.sources.splice(i, 1)[0];
    if (!rm) return;
    this.saveSources();
    this.articles = this.articles.filter((it) => !(it.id?.startsWith(`${rm.id}-`) || it.sourceName === rm.name));
    store.set("cached_articles_v2", this.articles);
    this.renderSources();
    this.render(true);
    this.setStatus(`已移除「${rm.name}」`, false, this.articles.length);
  }
}

window.app = new NewsApp();