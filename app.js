const DEFAULT_SOURCES = [
  { id: "gnn-acg", category: "anime", name: "巴哈姆特 GNN", url: "https://gnn.gamer.com.tw/rss.xml" },
  { id: "ann-news", category: "anime", name: "Anime News Network", url: "https://www.animenewsnetwork.com/all/rss.xml" },
  { id: "tw-cosplay", category: "anime", name: "台灣 Cosplay 場次", url: "https://news.google.com/rss/search?q=台灣+Cosplay+場次+OR+CWT+OR+開拓動漫祭&hl=zh-TW&gl=TW&ceid=TW:zh-Hant" },
  { id: "natalie-music", category: "jpop", name: "音楽ナタリー", url: "https://natalie.mu/music/feed/news" },
  { id: "jpop-tw", category: "jpop", name: "J-POP 演唱會情報", url: "https://news.google.com/rss/search?q=日本歌手+演唱會+OR+新曲+OR+J-POP&hl=zh-TW&gl=TW&ceid=TW:zh-Hant" }
];
const DEFAULT_SETTINGS = { appTitle: "ACG × J-POP", toolTitle: "宅宅倒數", defaultCat: "all", fontIdx: 1, autoOffline: true, updatedAt: 0 };
const RULES = {
  anime: {
    pos: /動畫|漫畫|輕小說|新番|劇場版|聲優|PV|視覺圖|改編|連載|首播|放送|主題曲|片頭曲|片尾曲|模型|公仔|黏土人|景品|同人|木棉花|羚邦|曼迪|角川|東立|尖端|青文|長鴻|集英社|講談社|小學館|MAPPA|ufotable|京阿尼|A-1|CloverWorks|WIT|BONES|MADHOUSE|Anime|Manga|VTuber|hololive|彩虹社|Cosplay|Coser|角色扮演|出角|棚拍|CWT|FF\d+|PF\d+|GJ\d+|Fancy Frontier|開拓動漫祭|漫博|動漫節|花博爭艷館|台大體育館|駁二/i,
    neg: /英雄聯盟|特戰英豪|APEX|Steam\s?特賣|PS5\s?Pro|Xbox|顯示卡|主機板|電競賽事|職業聯賽|手遊改版|虛寶序號|政治|選舉|股市|房價|詐騙|車禍/i
  },
  jpop: {
    pos: /J-?POP|日本歌手|日本樂團|日文歌|演唱會|巡演|LIVE|TOUR|巨蛋|Zepp|小巨蛋|武道館|紅白|新曲|單曲|專輯|MV|配信|主題曲|片頭曲|片尾曲|聲優歌手|YOASOBI|Ado|米津玄師|King Gnu|Official髭男dism|藤井風|あいみょん|Mrs\. GREEN APPLE|Vaundy|Creepy Nuts|LiSA|Aimer|milet|幾田りら|宇多田光|椎名林檎|RADWIMPS|ONE OK ROCK|Perfume|乃木坂|櫻坂|日向坂|Snow Man|SixTONES|初音|ボカロ|アーティスト|ライブ|新曲|アルバム|シングル/i,
    neg: /韓團|K-?POP|歐美巡演|Taylor Swift|Coldplay/i
  }
};
const CAT_LABELS = { anime: "動漫", jpop: "J-POP", google: "線上" };
const CD_CAT_LABELS = { anime: "動漫展會", jpop: "J-POP 公演" };
const FONT_SCALES = [{ label: "緊湊", size: "0.9rem" }, { label: "標準", size: "0.96rem" }, { label: "大字", size: "1.06rem" }];
const PAGE_SIZE = 20;
const normalizeCat = (c) => (c === "cosplay" ? "anime" : c);

const svg = (d, f = "none") => `<svg viewBox="0 0 24 24" fill="${f}" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const ICO = {
  mark: svg('<path d="M19 21l-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>'),
  marked: svg('<path d="M19 21l-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>', "currentColor"),
  book: svg('<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>'),
  sync: svg('<path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/><path d="M16 16h5v5"/>'),
  ext: svg('<path d="M7 17L17 7"/><path d="M7 7h10v10"/>'),
  trash: svg('<path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>'),
  cal: svg('<rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>'),
  pin: svg('<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>')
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
    this.sources = this.dedupeSources(store.get("custom_rss_sources_v1", [...DEFAULT_SOURCES]));
    this.sourceMeta = store.get("rss_source_meta_v1", { updatedAt: 0, deletedIds: [] });
    const rawSettings = { ...DEFAULT_SETTINGS, fontIdx: store.get("reader_font_idx_v1", 1), ...store.get("app_settings_v1", {}) };
    rawSettings.defaultCat = normalizeCat(rawSettings.defaultCat);
    if (rawSettings.toolTitle === "工具箱") rawSettings.toolTitle = "宅宅倒數";
    this.settings = rawSettings;

    this.articles = [];
    this.saved = this.dedupeSaved(store.get("saved_offline_articles_v1", []));
    store.set("saved_offline_articles_v1", this.saved);
    this.savedMap = new Map(this.saved.map((x) => [x.id, x]));
    this.onlineCache = new Map();
    this.parser = new DOMParser();

    this.cat = ["all", "anime", "jpop", "tool", "saved"].includes(this.settings.defaultCat) ? this.settings.defaultCat : "all";
    this.savedSub = "news";
    this.editingSourceIdx = -1;
    this.userSwitchedTab = this.fetching = this.searchingOnline = this.forceOnline = false;
    this.query = this.lastHash = "";
    this.user = this.syncTimer = this.toolSyncTimer = null;
    this.searchSeq = 0;
    this.batchState = { items: [], cursor: 0, isFav: false };

    this.mountUI();
    this.mountToolBridge();
    this.applySettings(true);
    this.initViewport();
    this.bindEvents();
    this.initIconTools();
    this.initCloud();
    this.initData();
    setInterval(() => this.tickSavedCountdowns(), 1000);
  }

  dedupeSources(list) {
    const seen = new Set();
    const out = [];
    for (const s of list || []) {
      if (!s?.url) continue;
      const key = s.url.trim().replace(/^http:\/\//i, "https://").replace(/\/+$/, "").toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ ...s, category: normalizeCat(s.category) });
    }
    return out;
  }

  dedupeSaved(list) {
    const out = [];
    const seenKeys = new Map();
    for (const raw of list || []) {
      if (!raw?.title) continue;
      const title = this.cleanArticleTitle(raw.title);
      const it = { ...raw, title, category: normalizeCat(raw.category) };
      const uKey = this.canonicalUrl(it.link);
      const tKey = this.normTitleKey(title);
      const sKey = this.normSourceName(it.sourceName);
      const composite = `${sKey}|${uKey || tKey}`;

      if (seenKeys.has(composite)) {
        const idx = seenKeys.get(composite);
        const prev = out[idx];
        const prevFull = prev.offlineParagraphs?.length || 0;
        const currFull = it.offlineParagraphs?.length || 0;
        if (currFull > prevFull || (currFull === prevFull && (it.savedAt || 0) > (prev.savedAt || 0))) {
          out[idx] = { ...prev, ...it, offlineParagraphs: currFull ? it.offlineParagraphs : prev.offlineParagraphs };
        }
        continue;
      }

      let dupIdx = -1;
      if (tKey.length >= 6) {
        for (let i = 0; i < out.length; i++) {
          const other = out[i];
          const sameSrc = sKey && this.normSourceName(other.sourceName) === sKey;
          const sim = this.titleSimilarity(tKey, this.normTitleKey(other.title));
          if ((sameSrc && sim >= 0.55) || sim >= 0.78) {
            dupIdx = i;
            break;
          }
        }
      }

      if (dupIdx !== -1) {
        const prev = out[dupIdx];
        const prevFull = prev.offlineParagraphs?.length || 0;
        const currFull = it.offlineParagraphs?.length || 0;
        if (currFull > prevFull) {
          out[dupIdx] = { ...prev, ...it };
        }
        continue;
      }

      seenKeys.set(composite, out.length);
      out.push(it);
    }
    return out.sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0));
  }

  getSavedCountdowns() {
    const raw = store.get("otaku_v4", {});
    const list = Array.isArray(raw?.saved) ? raw.saved : [];
    return list
      .filter((x) => x?.id && x?.targetIso)
      .map((x) => ({ ...x, category: normalizeCat(x.category) }))
      .sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0));
  }

  openSavedCountdownEditor(id) {
    const ev = this.getSavedCountdowns().find((x) => x.id === id);
    if (!ev || !this.cdModal) return;
    const nativeTz = ev.localTimezone || (String(ev.targetIso).includes("+09:00") ? "Asia/Tokyo" : "Asia/Taipei");
    const dtVal = new Intl.DateTimeFormat("sv-SE", {
      timeZone: nativeTz,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false
    }).format(new Date(ev.targetIso)).replace(" ", "T");

    $("cd-edit-id").value = ev.id;
    $("cd-edit-title").value = ev.title || "";
    $("cd-edit-cat").value = normalizeCat(ev.category);
    $("cd-edit-stage").value = ev.stageLabel || "開演 / 入場";
    $("cd-edit-dt").value = dtVal;
    $("cd-edit-tz").value = nativeTz === "Asia/Tokyo" ? "+09:00|Asia/Tokyo|東京" : "+08:00|Asia/Taipei|台北";
    $("cd-edit-venue").value = ev.venue || "";
    $("cd-edit-url").value = ev.sourceUrl || "";
    this.cdModal.showModal();
  }

  saveEditedSavedCountdown(e) {
    e.preventDefault();
    const id = $("cd-edit-id").value.trim();
    const dt = $("cd-edit-dt").value.trim();
    if (!id || !dt) return;

    const [off, localTimezone, defaultCity] = $("cd-edit-tz").value.split("|");
    const raw = store.get("otaku_v4", { custom: [], hidden: [], saved: [], csv: "" });
    raw.custom = Array.isArray(raw.custom) ? raw.custom : [];
    raw.saved = Array.isArray(raw.saved) ? raw.saved : [];
    raw.hidden = (Array.isArray(raw.hidden) ? raw.hidden : []).filter((x) => x !== id);

    const sIdx = raw.saved.findIndex((x) => x.id === id);
    const prev = sIdx !== -1 ? raw.saved[sIdx] : {};
    const updated = {
      ...prev,
      id,
      title: $("cd-edit-title").value.trim(),
      category: normalizeCat($("cd-edit-cat").value),
      stageLabel: $("cd-edit-stage").value.trim() || "開演 / 入場",
      targetIso: `${dt}:00${off}`,
      localTimezone,
      venue: $("cd-edit-venue").value.trim(),
      city: prev.city && prev.localTimezone === localTimezone ? prev.city : defaultCity,
      sourceUrl: $("cd-edit-url").value.trim(),
      isCustom: true
    };

    if (sIdx !== -1) raw.saved[sIdx] = updated;
    const cIdx = raw.custom.findIndex((x) => x.id === id);
    if (cIdx !== -1) raw.custom[cIdx] = updated;
    else raw.custom.push(updated);

    store.set("otaku_v4", raw);
    store.set("otaku_tool_meta_v1", { updatedAt: Date.now() });
    this.updateSavedTab();
    window.IntegratedTool?.pushLocalChange?.();
    window.IntegratedTool?.notifyFrameStorageChanged?.();
    this.cdModal.close();
    this.setStatus("已更新倒數資訊");
    if (this.cat === "saved") this.render(true);
  }

  removeSavedCountdown(id) {
    const raw = store.get("otaku_v4", { custom: [], hidden: [], saved: [], csv: "" });
    raw.saved = (Array.isArray(raw.saved) ? raw.saved : []).filter((x) => x.id !== id);
    store.set("otaku_v4", raw);
    store.set("otaku_tool_meta_v1", { updatedAt: Date.now() });
    this.updateSavedTab();
    window.IntegratedTool?.pushLocalChange?.();
    window.IntegratedTool?.notifyFrameStorageChanged?.();
    this.setStatus("已移除倒數收藏");
    if (this.cat === "saved") this.render(true);
  }

  downloadCountdownIcs(id) {
    const ev = this.getSavedCountdowns().find((x) => x.id === id);
    if (!ev) return;
    const s = new Date(ev.targetIso);
    const u = (d) => d.toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob(
        [
          [
            "BEGIN:VCALENDAR",
            "VERSION:2.0",
            "BEGIN:VEVENT",
            `UID:${ev.id}`,
            `DTSTAMP:${u(new Date())}`,
            `DTSTART:${u(s)}`,
            `DTEND:${u(new Date(+s + 72e5))}`,
            `SUMMARY:${ev.title}`,
            `LOCATION:${ev.venue || ev.city || ""}`,
            "END:VEVENT",
            "END:VCALENDAR"
          ].join("\r\n")
        ],
        { type: "text/calendar" }
      )
    );
    a.download = `${ev.id}.ics`;
    a.click();
  }

  isRelevant(src, title, summary) {
    const cat = normalizeCat(src.category);
    const r = RULES[cat];
    if (!r) return true;
    if (src.id === "ann-news" || src.id === "natalie-music") return !r.neg.test(title);
    return !(r.neg.test(title) && !r.pos.test(title)) && r.pos.test(`${title} ${summary}`);
  }

  syncHeaderHeight() {
    const hdr = document.querySelector("header, .app-header, #app-header");
    if (!hdr) return;
    const h = hdr.offsetHeight;
    document.documentElement.style.setProperty("--header-h", `${h}px`);
    const frame = $("tool-viewport")?.querySelector("iframe");
    if (frame) {
      try { frame.contentWindow?.postMessage({ type: "SET_TOP_OFFSET", height: h }, "*"); } catch {}
    }
  }

  mountUI() {
    document
      .querySelectorAll('#category-tabs [data-category="cosplay"], #set-default-cat option[value="cosplay"], #rss-category option[value="cosplay"]')
      .forEach((el) => el.remove());

    const hdr = document.querySelector("header, .app-header, #app-header");
    const sb = $("search-bar-wrap");
    if (hdr) {
      if (sb && !hdr.contains(sb) && !$("scroll-viewport")?.contains(sb)) {
        hdr.appendChild(sb);
      }
      this.syncHeaderHeight();
      if ("ResizeObserver" in window) new ResizeObserver(() => this.syncHeaderHeight()).observe(hdr);
    }

    const tv = $("tool-viewport");
    if (tv && "MutationObserver" in window) {
      new MutationObserver(() => {
        const f = tv.querySelector("iframe");
        if (f && !f.dataset.offsetBound) {
          f.dataset.offsetBound = "1";
          f.addEventListener("load", () => this.syncHeaderHeight());
          this.syncHeaderHeight();
        }
      }).observe(tv, { childList: true, subtree: true });
    }

    if (!document.getElementById("saved-subtabs-style")) {
      const style = document.createElement("style");
      style.id = "saved-subtabs-style";
      style.textContent = `
        .saved-subtabs {
          display: flex;
          gap: 8px;
          margin-bottom: 10px;
          padding: 4px;
          border-radius: 14px;
          background: rgba(255, 255, 255, 0.04);
          border: 1px solid rgba(255, 255, 255, 0.07);
        }
        .saved-subtab {
          flex: 1 1 0%;
          padding: 7px 12px;
          border-radius: 10px;
          border: 0;
          background: transparent;
          color: #94a3b8;
          font-size: 0.84rem;
          font-weight: 600;
          cursor: pointer;
          transition: 0.15s;
        }
        .saved-subtab.active {
          background: #38bdf8;
          color: #080a0f;
        }
        .saved-cd-grid {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 6px;
          margin: 10px 0 4px;
          text-align: center;
        }
        .saved-cd-cell {
          border-radius: 10px;
          padding: 7px 4px;
          background: rgba(8, 10, 15, 0.72);
          border: 1px solid rgba(255, 255, 255, 0.07);
        }
        .saved-cd-num {
          font-variant-numeric: tabular-nums;
          font-size: 1rem;
          font-weight: 800;
          color: #38bdf8;
          line-height: 1.2;
        }
        .saved-cd-unit {
          font-size: 0.68rem;
          color: #94a3b8;
          margin-top: 2px;
        }
        .saved-cd-ended {
          margin: 10px 0 4px;
          padding: 8px;
          border-radius: 10px;
          text-align: center;
          font-size: 0.8rem;
          color: #6ee7b7;
          background: rgba(16, 185, 129, 0.12);
        }
      `;
      document.head.appendChild(style);
    }

    this.authBtn = Object.assign(document.createElement("button"), { id: "btn-google-auth", className: "auth-pill-btn", textContent: "Google 登入", onclick: () => this.toggleAuth() });
    $("header-actions")?.insertBefore(this.authBtn, $("header-actions").firstChild);

    const savedTab = Object.assign(document.createElement("button"), { className: "tab" });
    savedTab.dataset.category = "saved";
    $("category-tabs")?.appendChild(savedTab);
    this.updateSavedTab();

    const sc = FONT_SCALES[this.settings.fontIdx] || FONT_SCALES[1];
    this.reader = Object.assign(document.createElement("dialog"), {
      id: "offline-reader-modal",
      innerHTML: `<div class="reader-shell"><div class="reader-header"><span class="pill-btn is-saved" id="reader-tag">${ICO.marked}<span>離線收藏</span></span><div class="reader-head-tools"><button type="button" class="pill-btn" id="btn-reader-font">字級 · ${sc.label}</button><button class="icon-btn" id="btn-close-reader">✕</button></div><div class="reader-progress" id="reader-progress"></div></div><div class="reader-body" id="reader-body" style="--reader-size:${sc.size}"></div><div class="reader-footer"><button class="pill-btn is-danger" id="btn-reader-remove">${ICO.trash}<span>移除收藏</span></button><div style="display:flex;gap:8px"><button class="pill-btn is-sync" id="btn-reader-redownload">${ICO.sync}<span>重新抓取</span></button><a class="pill-btn is-read" id="btn-reader-origin" target="_blank" rel="noopener"><span>原文</span>${ICO.ext}</a></div></div></div>`
    });
    document.body.appendChild(this.reader);
    $("btn-close-reader").onclick = () => this.reader.close();
    this.reader.onclick = (e) => { if (e.target === this.reader) this.reader.close(); };

    this.cdModal = Object.assign(document.createElement("dialog"), {
      id: "cd-edit-modal",
      innerHTML: `<div class="modal-shell"><div class="modal-header"><h3 style="margin:0;font-size:0.95rem;font-weight:700">編輯倒數資訊</h3><button type="button" class="icon-btn" id="btn-close-cd-edit">✕</button></div><form class="cd-edit-body" id="cd-edit-form"><input type="hidden" id="cd-edit-id" /><input type="text" id="cd-edit-title" class="cd-edit-input" placeholder="活動名稱 *" required /><div class="cd-edit-grid"><select id="cd-edit-cat" class="cd-edit-input"><option value="anime">動漫展會</option><option value="jpop">J-POP 公演</option></select><input type="text" id="cd-edit-stage" class="cd-edit-input" placeholder="階段標籤（如：首日開演）" /></div><div class="cd-edit-grid"><input type="datetime-local" id="cd-edit-dt" class="cd-edit-input" required /><select id="cd-edit-tz" class="cd-edit-input"><option value="+08:00|Asia/Taipei|台北">台灣 (UTC+8)</option><option value="+09:00|Asia/Tokyo|東京">日本 (UTC+9)</option></select></div><input type="text" id="cd-edit-venue" class="cd-edit-input" placeholder="場館 / 地點" /><input type="url" id="cd-edit-url" class="cd-edit-input" placeholder="官方連結（選填）" /><div class="cd-edit-footer"><button type="button" class="pill-btn" id="btn-cancel-cd-edit">取消</button><button type="submit" class="pill-btn is-saved">儲存變更</button></div></form></div>`
    });
    document.body.appendChild(this.cdModal);
    $("btn-close-cd-edit").onclick = () => this.cdModal.close();
    $("btn-cancel-cd-edit").onclick = () => this.cdModal.close();
    this.cdModal.onclick = (e) => { if (e.target === this.cdModal) this.cdModal.close(); };
    $("cd-edit-form").onsubmit = (e) => this.saveEditedSavedCountdown(e);

    const bodyEl = $("reader-body"), barEl = $("reader-progress");
    let progRaf = false;
    bodyEl.addEventListener("scroll", () => {
      if (progRaf) return;
      progRaf = true;
      requestAnimationFrame(() => { progRaf = false; const max = bodyEl.scrollHeight - bodyEl.clientHeight; barEl.style.transform = `scaleX(${max > 0 ? Math.min(1, bodyEl.scrollTop / max) : 0})`; });
    }, { passive: true });
    $("btn-reader-font").onclick = () => this.updateSetting("fontIdx", (Number(this.settings.fontIdx || 0) + 1) % FONT_SCALES.length);
  }

  mountToolBridge() {
    window.AppBridge = {
      esc,
      store,
      getUser: () => this.user,
      notify: (m, s = false) => this.setStatus(m, s),
      onToolSavedChange: () => {
        this.updateSavedTab();
        if (this.cat === "saved") this.render(true);
      },
      syncToolCloud: (data) => {
        clearTimeout(this.toolSyncTimer);
        if (!this.user || !window.cloudSync?.syncToolData) return;
        this.toolSyncTimer = setTimeout(() => window.cloudSync.syncToolData(data).catch(() => {}), 500);
      }
    };
    window.IntegratedTool?.mount($("tool-viewport"), window.AppBridge);
    this.syncHeaderHeight();
  }

  syncViewMode() {
    const isTool = this.cat === "tool";
    $("scroll-viewport")?.classList.toggle("hidden", isTool);
    $("search-bar-wrap")?.classList.toggle("hidden", isTool);
    $("tool-viewport")?.classList.toggle("hidden", !isTool);
    this.syncHeaderHeight();
    if (isTool) { $("btn-top")?.classList.add("hidden"); window.IntegratedTool?.render(); }
  }

  applySettings(syncTab = false) {
    const title = (this.settings.appTitle || DEFAULT_SETTINGS.appTitle).trim() || DEFAULT_SETTINGS.appTitle;
    const toolTitle = (this.settings.toolTitle || DEFAULT_SETTINGS.toolTitle).trim() || DEFAULT_SETTINGS.toolTitle;
    const defaultCat = normalizeCat(this.settings.defaultCat || "all");
    if ($("app-brand-title")) $("app-brand-title").textContent = title;
    if ($("tab-tool")) $("tab-tool").textContent = toolTitle;
    document.title = `${title} 速報`;

    const idx = Math.min(FONT_SCALES.length - 1, Math.max(0, Number(this.settings.fontIdx ?? 1)));
    const sc = FONT_SCALES[idx];
    if ($("reader-body")) $("reader-body").style.setProperty("--reader-size", sc.size);
    if ($("btn-reader-font")) $("btn-reader-font").textContent = `字級 · ${sc.label}`;
    if ($("set-app-title") && document.activeElement !== $("set-app-title")) $("set-app-title").value = title;
    if ($("set-tool-title") && document.activeElement !== $("set-tool-title")) $("set-tool-title").value = toolTitle;
    if ($("set-default-cat")) $("set-default-cat").value = defaultCat;
    if ($("set-font-idx")) $("set-font-idx").value = String(idx);
    if ($("set-auto-offline")) $("set-auto-offline").checked = this.settings.autoOffline !== false;

    if (syncTab && !this.userSwitchedTab && defaultCat) {
      this.cat = defaultCat;
      document.querySelectorAll(".tab").forEach((t) => t.classList.toggle("active", t.dataset.category === this.cat));
    }
    this.syncViewMode();
    if (this.cat === "saved") this.render(true);
  }

  updateSetting(k, v) {
    const val = k === "defaultCat" ? normalizeCat(v) : v;
    this.settings = { ...this.settings, [k]: val, updatedAt: Date.now() };
    store.set("app_settings_v1", this.settings);
    store.set("reader_font_idx_v1", this.settings.fontIdx);
    this.applySettings(k === "defaultCat");
    if (k === "defaultCat") this.onQueryOrTabChange();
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

    this.io = new IntersectionObserver((e) => { if (e[0]?.isIntersecting) this.appendNextBatch(); }, { root: vp, rootMargin: "320px" });
    let sRaf = false;
    vp.addEventListener("scroll", () => {
      if (sRaf || this.cat === "tool") return;
      sRaf = true;
      requestAnimationFrame(() => { sRaf = false; const show = vp.scrollTop >= 320; if (show !== topShown) topBtn.classList.toggle("hidden", !(topShown = show)); });
    }, { passive: true });
    topBtn.onclick = () => vp.scrollTo({ top: 0, behavior: "smooth" });

    const ptr = Object.assign(document.createElement("div"), { className: "ptr-indicator", innerHTML: `<span class="ptr-spinner">↓</span><span class="ptr-text">下拉更新精選情報</span>` });
    vp.insertBefore(ptr, content);
    const [spinEl, txtEl] = ptr.children;
    let startY = 0, dist = 0, pulling = false, refreshing = false, vibed = false, raf = false;
    const reset = (sm = true) => {
      content.classList.toggle("is-snapping", sm); ptr.classList.toggle("is-snapping", sm); dist = 0;
      content.style.transform = "translate3d(0,0,0)"; ptr.style.transform = "translate3d(0,-48px,0)"; ptr.style.opacity = "0"; ptr.classList.remove("ready");
    };
    vp.addEventListener("touchstart", (e) => { if (!refreshing && vp.scrollTop <= 0) { startY = e.touches[0].clientY; dist = 0; pulling = true; vibed = false; content.classList.remove("is-snapping"); ptr.classList.remove("is-snapping"); } }, { passive: true });
    vp.addEventListener("touchmove", (e) => {
      if (!pulling || refreshing) return;
      if (vp.scrollTop > 0) { pulling = false; return reset(false); }
      const dy = e.touches[0].clientY - startY;
      if (dy <= 0) return dist > 0 && reset(false);
      dist = Math.min(110, dy * 0.48);
      if (!raf) {
        raf = true;
        requestAnimationFrame(() => {
          raf = false; if (!pulling || refreshing) return;
          content.style.transform = `translate3d(0,${dist}px,0)`; ptr.style.transform = `translate3d(0,${dist - 48}px,0)`; ptr.style.opacity = `${Math.min(1, dist / 68)}`;
          const ready = dist >= 68; ptr.classList.toggle("ready", ready); txtEl.textContent = ready ? "放開立即同步" : "下拉更新精選情報";
          if (ready && !vibed && navigator.vibrate) { navigator.vibrate(12); vibed = true; }
          if (!ready) vibed = false;
        });
      }
    }, { passive: true });
    vp.addEventListener("touchend", async () => {
      if (!pulling || refreshing) return;
      pulling = false; if (dist < 68) return reset(true);
      refreshing = true; content.classList.add("is-snapping"); ptr.classList.add("is-snapping", "refreshing"); ptr.classList.remove("ready");
      content.style.transform = "translate3d(0,52px,0)"; ptr.style.transform = "translate3d(0,4px,0)"; ptr.style.opacity = "1"; spinEl.textContent = "↻"; txtEl.textContent = "正在同步情報...";
      await Promise.all([this.refreshAll(), new Promise((r) => setTimeout(r, 400))]);
      txtEl.textContent = "同步完成";
      setTimeout(() => { ptr.classList.remove("refreshing"); spinEl.textContent = "↓"; reset(true); refreshing = false; }, 220);
    }, { passive: true });
  }

  bindEvents() {
    let timer;
    const searchEl = $("search-input"), clearBtn = $("btn-clear-search");
    $("btn-global-reload")?.addEventListener("click", () => this.reloadEntirePage());
    $("category-tabs").onclick = (e) => {
      if (!e.target.classList.contains("tab")) return;
      this.userSwitchedTab = true;
      document.querySelectorAll(".tab").forEach((t) => t.classList.remove("active"));
      e.target.classList.add("active");
      this.cat = normalizeCat(e.target.dataset.category);
      this.syncViewMode();
      if (this.cat !== "tool") { $("scroll-viewport").scrollTo({ top: 0, behavior: "smooth" }); this.onQueryOrTabChange(); }
    };
    searchEl.oninput = (e) => { clearTimeout(timer); const val = e.target.value.trim(); clearBtn?.classList.toggle("hidden", !val); timer = setTimeout(() => { this.query = val; this.onQueryOrTabChange(); }, 180); };
    clearBtn.onclick = () => { searchEl.value = this.query = ""; clearBtn.classList.add("hidden"); this.onQueryOrTabChange(); searchEl.focus(); };
    searchEl.onkeydown = (e) => { if (e.key === "Enter" && this.query && this.cat !== "saved") { e.preventDefault(); this.triggerOnlineSearch(); } };
    $("status-banner").onclick = (e) => { if (e.target.closest("#btn-inline-refresh")) this.refreshAll(); };

    $("news-list").onclick = (e) => {
      const subBtn = e.target.closest("[data-saved-sub]");
      if (subBtn) {
        this.savedSub = subBtn.dataset.savedSub;
        this.render(true);
        return;
      }
      if (e.target.closest("#btn-sync-cd-now")) {
        if (this.user) this.syncCloud();
        else this.toggleAuth();
        return;
      }
      if (e.target.closest("#btn-force-google")) return this.triggerOnlineSearch();
      if (e.target.closest("#btn-batch-redownload")) return this.redownloadAll();
      const btn = e.target.closest("[data-act]");
      if (btn) {
        e.preventDefault();
        const { act, id } = btn.dataset;
        if (act === "save") this.toggleFavorite(id);
        if (act === "read") this.openReader(id);
        if (act === "redl") this.redownloadOne(id);
        if (act === "edit-cd") this.openSavedCountdownEditor(id);
        if (act === "unsave-cd") this.removeSavedCountdown(id);
        if (act === "ics-cd") this.downloadCountdownIcs(id);
        return;
      }
      const link = e.target.closest(".card-title-link");
      if (link && (this.cat === "saved" || !navigator.onLine)) { const id = link.closest(".news-card")?.dataset.id; if (id && this.savedMap.has(id)) { e.preventDefault(); this.openReader(id); } }
    };

    $("btn-rss-settings").onclick = () => {
      this.editingSourceIdx = -1;
      this.applySettings(false);
      this.renderSources();
      this.updateModalSyncUI();
      $("rss-modal").showModal();
    };
    $("btn-close-modal").onclick = () => { this.editingSourceIdx = -1; $("rss-modal").close(); };
    $("rss-modal").onclick = (e) => { if (e.target === $("rss-modal")) { this.editingSourceIdx = -1; $("rss-modal").close(); } };
    $("btn-modal-sync-now").onclick = () => (this.user ? this.syncCloud() : this.toggleAuth());
    $("set-app-title").oninput = (e) => this.updateSetting("appTitle", e.target.value);
    $("set-tool-title").oninput = (e) => this.updateSetting("toolTitle", e.target.value);
    $("set-default-cat").onchange = (e) => this.updateSetting("defaultCat", e.target.value);
    $("set-font-idx").onchange = (e) => this.updateSetting("fontIdx", Number(e.target.value));
    $("set-auto-offline").onchange = (e) => this.updateSetting("autoOffline", e.target.checked);

    $("rss-source-list").onclick = (e) => {
      const editBtn = e.target.closest("[data-edit]");
      if (editBtn) {
        this.editingSourceIdx = Number(editBtn.dataset.edit);
        this.renderSources();
        return;
      }
      const cancelBtn = e.target.closest("[data-cancel-edit]");
      if (cancelBtn) {
        this.editingSourceIdx = -1;
        this.renderSources();
        return;
      }
      const saveBtn = e.target.closest("[data-save-edit]");
      if (saveBtn) {
        this.saveEditedSource(Number(saveBtn.dataset.saveEdit), saveBtn.closest(".rss-source-item"));
        return;
      }
      const d = e.target.closest("[data-del]");
      if (d) this.removeSource(Number(d.dataset.del));
    };

    $("btn-reset-sources").onclick = () => {
      if (!confirm("確定恢復為預設 5 個訂閱來源？")) return;
      this.editingSourceIdx = -1;
      this.sources = [...DEFAULT_SOURCES]; this.sourceMeta = { updatedAt: Date.now(), deletedIds: [] };
      this.saveSources(); this.renderSources(); this.fetchLiveRSS(false);
    };
    $("add-rss-form").onsubmit = (e) => {
      e.preventDefault();
      const url = $("rss-url").value.trim();
      const normU = url.replace(/^http:\/\//i, "https://").replace(/\/+$/, "").toLowerCase();
      if (this.sources.some((s) => s.url.trim().replace(/^http:\/\//i, "https://").replace(/\/+$/, "").toLowerCase() === normU)) return alert("此 RSS 網址已存在");
      this.editingSourceIdx = -1;
      this.sources.push({ id: `custom-${Date.now()}`, category: normalizeCat($("rss-category").value), name: $("rss-name").value.trim(), url });
      this.sourceMeta.updatedAt = Date.now(); this.saveSources(); this.renderSources(); e.target.reset(); this.fetchLiveRSS(false);
    };

    window.addEventListener("storage", (e) => {
      if (e.key === "otaku_v4") {
        this.updateSavedTab();
        if (this.cat === "saved") this.render(true);
      }
      if (e.key === "custom_rss_sources_v1" && e.newValue) {
        this.editingSourceIdx = -1;
        this.sources = this.dedupeSources(store.get("custom_rss_sources_v1", [...DEFAULT_SOURCES]));
        this.sourceMeta = store.get("rss_source_meta_v1", { updatedAt: 0, deletedIds: [] });
        this.articles = this.filterValid(this.articles);
        if ($("rss-modal")?.open) this.renderSources();
        this.fetchLiveRSS(true);
      }
    });
  }

  saveEditedSource(idx, rowEl) {
    const old = this.sources[idx];
    if (!old || !rowEl) return;
    const category = normalizeCat(rowEl.querySelector(".rss-edit-cat")?.value || old.category);
    const name = (rowEl.querySelector(".rss-edit-name")?.value || "").trim();
    const url = (rowEl.querySelector(".rss-edit-url")?.value || "").trim();

    if (!name) return alert("請輸入來源名稱");
    if (!url) return alert("請輸入 RSS 網址");
    try { new URL(url); } catch { return alert("請輸入正確的完整網址（含 http:// 或 https://）"); }

    const normU = url.replace(/^http:\/\//i, "https://").replace(/\/+$/, "").toLowerCase();
    const isDup = this.sources.some((s, i) => i !== idx && s.url.trim().replace(/^http:\/\//i, "https://").replace(/\/+$/, "").toLowerCase() === normU);
    if (isDup) return alert("此 RSS 網址已存在於其他來源");

    const urlChanged = old.url.trim() !== url;
    const catChanged = normalizeCat(old.category) !== category;

    this.sources[idx] = { ...old, category, name, url };
    this.sourceMeta.updatedAt = Date.now();
    this.editingSourceIdx = -1;
    this.saveSources();

    if (urlChanged || catChanged) {
      this.articles = this.articles.filter((it) => !(it.id?.startsWith(`${old.id}-`) || it.sourceName === old.name));
      store.set("cached_articles_v2", this.articles);
      this.renderSources();
      this.render(true);
      this.fetchLiveRSS(false);
    } else {
      this.articles = this.articles.map((it) => (it.id?.startsWith(`${old.id}-`) || it.sourceName === old.name ? { ...it, sourceName: name } : it));
      store.set("cached_articles_v2", this.articles);
      this.renderSources();
      this.render(true);
    }
    this.setStatus(`已更新「${name}」`);
  }

  async reloadEntirePage() {
    $("btn-global-reload")?.classList.add("is-spinning");
    this.setStatus("正在清除舊快取並重新載入...", true);
    try {
      if ("caches" in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
      if ("serviceWorker" in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.update().catch(() => {})));
      }
    } catch {}
    const u = new URL(window.location.href);
    u.searchParams.set("_v", Date.now());
    window.location.replace(u.toString());
  }

  initIconTools() {
    const savePng = (c) => c.toBlob((b) => { if (!b) return; Object.assign(document.createElement("a"), { href: URL.createObjectURL(b), download: "icon.png" }).click(); $("rss-modal")?.close(); this.setStatus("已匯出 512×512 PNG"); }, "image/png");
    $("icon-resizer-input").onchange = (e) => {
      const f = e.target.files?.[0]; if (!f) return;
      const img = Object.assign(new Image(), { onload: () => { const c = Object.assign(document.createElement("canvas"), { width: 512, height: 512 }), s = Math.min(img.width, img.height); c.getContext("2d").drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, 512, 512); savePng(c); }, src: URL.createObjectURL(f) });
    };
    $("btn-gen-default-icon").onclick = () => {
      const c = Object.assign(document.createElement("canvas"), { width: 512, height: 512 }), ctx = c.getContext("2d");
      ctx.fillStyle = "#080a0f"; ctx.fillRect(0, 0, 512, 512);
      const g = ctx.createLinearGradient(0, 0, 512, 512); g.addColorStop(0, "#38bdf8"); g.addColorStop(1, "#f472b6");
      ctx.strokeStyle = g; ctx.lineWidth = 28; ctx.beginPath(); ctx.arc(256, 256, 148, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(256, 256, 56, 0, Math.PI * 2); ctx.fill(); savePng(c);
    };
  }

  updateModalSyncUI(note = "") {
    const bar = $("modal-sync-status")?.parentElement; if (!bar) return;
    bar.classList.toggle("is-online", Boolean(this.user));
    $("modal-sync-status").textContent = note || (this.user ? `☁️ 已連線：${this.user.email}` : "本機模式（登入 Google 可跨裝置同步）");
    $("btn-modal-sync-now").textContent = this.user ? "↻ 立即同步" : "Google 登入";
  }

  async initCloud() {
    try { await import("./firebase-sync.js"); } catch { return; }
    window.cloudSync?.init(async (user) => {
      this.user = user;
      if (user) {
        const name = (user.displayName || user.email || "已登入").split(" ")[0], photo = user.photoURL || user.providerData?.[0]?.photoURL || "";
        this.authBtn.classList.add("is-logged-in");
        this.authBtn.innerHTML = `${photo ? `<img class="auth-avatar" src="${esc(photo)}" referrerpolicy="no-referrer" alt="" onerror="this.style.display='none';this.nextElementSibling.style.display='inline-flex'">` : ""}<span class="auth-avatar auth-avatar-fallback"${photo ? ' style="display:none"' : ""}>${esc(name[0].toUpperCase())}</span><span>${esc(name)}</span>`;
        this.updateModalSyncUI(); await this.syncCloud();
      } else {
        this.authBtn.classList.remove("is-logged-in"); this.authBtn.textContent = "Google 登入"; this.updateModalSyncUI();
        window.IntegratedTool?.onCloudSync(null, null);
        this.cat === "tool" ? window.IntegratedTool?.render() : this.render(true);
      }
    });
  }

  async toggleAuth() {
    if (!window.cloudSync?.isConfigured) return alert("請先在 firebase-sync.js 填入設定碼");
    if (this.user) { if (confirm(`確定登出 ${this.user.email || "Google 帳號"} 嗎？`)) { await window.cloudSync.logout(); this.setStatus("已登出"); } return; }
    try { this.setStatus("正在開啟 Google 登入...", true); await window.cloudSync.login(); } catch (e) { this.setStatus(`登入失敗：${e?.message || "請重試"}`); }
  }

  queueConfigSync() {
    clearTimeout(this.syncTimer);
    if (!this.user || !window.cloudSync) return;
    this.updateModalSyncUI("☁️ 正在儲存至雲端...");
    this.syncTimer = setTimeout(() => this.pushConfigToCloud(), 500);
  }

  async pushConfigToCloud() {
    if (!this.user || !window.cloudSync) return;
    try {
      const payload = { sources: this.sources, sourceMeta: this.sourceMeta, settings: this.settings };
      if (window.cloudSync.syncUserConfig) await window.cloudSync.syncUserConfig(payload);
      else await window.cloudSync.syncSources?.(this.sources);
      this.updateModalSyncUI(`☁️ 已同步（${new Date().toLocaleTimeString("zh-TW", { hour: "2-digit", minute: "2-digit" })}）`);
    } catch (e) { this.updateModalSyncUI(`同步失敗：${e?.message || "請檢查權限"}`); }
  }

  async syncCloud() {
    if (!this.user || !window.cloudSync) return;
    this.setStatus("正在同步雲端資料...", true); this.updateModalSyncUI("☁️ 正在與雲端比對...");
    try {
      const map = new Map((await window.cloudSync.fetchAllFavorites()).map((it) => [it.id, { ...it, category: normalizeCat(it.category), offlineStatus: it.offlineParagraphs?.length ? "ready" : "cloud-only" }]));
      const toUpload = [];
      this.saved.forEach((loc) => {
        const cld = map.get(loc.id), locHas = loc.offlineParagraphs?.length > 0;
        if (!cld) { map.set(loc.id, loc); toUpload.push(loc); }
        else {
          const merged = { ...cld, ...loc, category: normalizeCat(loc.category || cld.category), offlineParagraphs: locHas ? loc.offlineParagraphs : (cld.offlineParagraphs || []), offlineStatus: (locHas || cld.offlineParagraphs?.length) ? "ready" : "cloud-only" };
          map.set(loc.id, merged); if (locHas && !cld.offlineParagraphs?.length) toUpload.push(merged);
        }
      });
      this.saved = this.dedupeSaved([...map.values()]);
      this.saveFavs();
      if (toUpload.length) await Promise.allSettled(toUpload.map((x) => window.cloudSync.syncFavoriteItem(x)));

      const cfg = window.cloudSync.fetchUserConfig ? await window.cloudSync.fetchUserConfig() : { sources: await window.cloudSync.fetchSources?.() };
      let needPush = false;
      if (cfg?.settings && (cfg.settings.updatedAt || 0) > (this.settings.updatedAt || 0)) {
        this.settings = { ...DEFAULT_SETTINGS, ...cfg.settings, defaultCat: normalizeCat(cfg.settings.defaultCat) };
        store.set("app_settings_v1", this.settings); store.set("reader_font_idx_v1", this.settings.fontIdx); this.applySettings(true);
      } else if (this.settings.updatedAt > (cfg?.settings?.updatedAt || 0)) needPush = true;

      if (cfg?.sources?.length) {
        const cldMeta = cfg.sourceMeta || { updatedAt: 1, deletedIds: [] }, deleted = new Set([...(this.sourceMeta.deletedIds || []), ...(cldMeta.deletedIds || [])]), prevUrls = this.sources.map((s) => s.url).join("|");
        if ((cldMeta.updatedAt || 0) >= (this.sourceMeta.updatedAt || 0)) {
          const extras = this.sources.filter((s) => s.id?.startsWith("custom-") && !deleted.has(s.id) && !cfg.sources.some((c) => c.url === s.url));
          this.sources = this.dedupeSources([...cfg.sources, ...extras].filter((s) => !deleted.has(s.id)));
          this.sourceMeta = { updatedAt: cldMeta.updatedAt, deletedIds: [...deleted].slice(-60) };
          if (extras.length || cfg.sources.some((c) => c.category === "cosplay")) needPush = true;
        } else {
          this.sources = this.dedupeSources(this.sources.filter((s) => !deleted.has(s.id)));
          this.sourceMeta.deletedIds = [...deleted].slice(-60); needPush = true;
        }
        store.set("custom_rss_sources_v1", this.sources); store.set("rss_source_meta_v1", this.sourceMeta);
        if ($("rss-modal")?.open) this.renderSources();
        if (this.sources.map((s) => s.url).join("|") !== prevUrls) { this.articles = this.filterValid(this.articles); this.fetchLiveRSS(true); }
      } else if (this.sources.length) needPush = true;

      if (needPush) await this.pushConfigToCloud();

      if (window.cloudSync.fetchToolData && window.IntegratedTool) {
        const cloudTool = await window.cloudSync.fetchToolData();
        if (window.IntegratedTool.onCloudSync(this.user, cloudTool)) {
          await window.cloudSync.syncToolData(window.IntegratedTool.state);
        }
      }

      this.updateSavedTab();
      const cdCount = this.getSavedCountdowns().length;
      if (this.cat !== "tool") this.render(true);
      this.updateModalSyncUI(`☁️ 雲端已同步（共用來源 ${this.sources.length} 個）`);
      this.setStatus(`雲端已同步 · 新聞收藏 ${this.saved.length} 則 · 倒數收藏 ${cdCount} 場`);
    } catch (e) { this.setStatus(`同步錯誤：${e?.message || "請檢查權限"}`); this.updateModalSyncUI("同步失敗"); }
  }

  fetchTimeout(url, ms = 8500, sig = null) {
    const ac = new AbortController(), t = setTimeout(() => ac.abort(), ms);
    if (sig) sig.addEventListener("abort", () => ac.abort(), { once: true });
    return fetch(url, { signal: ac.signal, cache: "no-store" }).finally(() => clearTimeout(t));
  }

  raceText(url, ms = 8500, sig = null) {
    const enc = encodeURIComponent(url), g = new AbortController(), ok = (r) => { if (!r.ok) throw 0; return r.text(); };
    if (sig) sig.addEventListener("abort", () => g.abort(), { once: true });
    return Promise.any([
      this.fetchTimeout(`https://api.allorigins.win/get?url=${enc}`, ms, g.signal).then((r) => r.json()).then((d) => { if (!d?.contents) throw 0; return d.contents; }),
      this.fetchTimeout(`https://api.codetabs.com/v1/proxy?quest=${enc}`, ms, g.signal).then(ok),
      this.fetchTimeout(`https://corsproxy.io/?url=${enc}`, ms, g.signal).then(ok)
    ]).finally(() => g.abort());
  }

  filterValid(list) {
    const sm = new Map(this.sources.map((s) => [s.id, s])), nm = new Map(this.sources.map((s) => [s.name, s]));
    return (list || [])
      .filter((it) => { const pid = [...sm.keys()].find((id) => it.id?.startsWith(`${id}-`)); const s = (pid && sm.get(pid)) || nm.get(it.sourceName); return s && this.isRelevant(s, it.title || "", it.summary || ""); })
      .map((it) => ({ ...it, category: normalizeCat(it.category) }));
  }

  async initData() {
    this.articles = this.merge([], this.filterValid(store.get("cached_articles_v2", [])));
    store.set("cached_articles_v2", this.articles.slice(0, 120));
    if (this.cat !== "tool") this.articles.length ? this.render(true) : this.renderSkeleton(4);
    try {
      const r = await this.fetchTimeout(`./data/feeds.json?t=${Date.now()}`, 4500);
      if (r.ok) {
        this.articles = this.merge(this.articles, this.filterValid((await r.json()).items));
        store.set("cached_articles_v2", this.articles.slice(0, 120));
        window.IntegratedTool?.triggerSync?.(false);
        if (this.cat !== "tool") this.render();
      }
    } catch {}
    const bg = this.articles.length > 0;
    bg && "requestIdleCallback" in window ? requestIdleCallback(() => this.fetchLiveRSS(true), { timeout: 1500 }) : await this.fetchLiveRSS(bg);
  }

  refreshAll() {
    if (this.cat === "tool") return window.IntegratedTool?.reload?.();
    if (this.cat === "saved") return this.user ? this.syncCloud() : this.render(true);
    return this.query && (!this.getFiltered().length || this.forceOnline) ? this.triggerOnlineSearch() : this.fetchLiveRSS(false);
  }

  async fetchLiveRSS(bg = false) {
    this.articles = this.merge([], this.filterValid(this.articles));
    if (!this.sources.length) { store.set("cached_articles_v2", []); this.setStatus("尚未訂閱來源，請點右上角 ⚙️ 新增"); return this.cat !== "tool" && this.render(true); }
    if (this.fetching) return;
    this.fetching = true; this.setStatus(bg ? "背景過濾並同步中..." : "正在抓取主體情報...", true);
    let dropped = 0;
    const res = await Promise.allSettled(this.sources.map((s) => this.fetchFeed(s, null, true)));
    const incoming = res.flatMap((r) => (r.status === "fulfilled" ? ((dropped += r.value.dropped), r.value.items) : []));
    this.fetching = false;
    if (incoming.length) {
      this.articles = this.merge(this.articles, this.filterValid(incoming)); store.set("cached_articles_v2", this.articles.slice(0, 120));
      window.IntegratedTool?.triggerSync?.(false);
      this.setStatus(`${dropped > 0 ? `已過濾 ${dropped} 則非主體` : "已同步最新精選"} · 共 ${this.articles.length} 則`);
      if (this.cat !== "tool") this.render();
    } else {
      this.setStatus(this.articles.length ? `已顯示快取精選（${this.articles.length} 則）` : "離線模式");
      if (this.cat !== "tool") this.render(true);
    }
  }

  unwrapLink(raw) { try { const u = new URL(raw); if (u.hostname.includes("bing.com") && u.searchParams.get("url")) return u.searchParams.get("url"); } catch {} return raw; }

  async fetchFeed(src, customUrl = null, filter = false) {
    const url = customUrl || src.url, fg = new AbortController();
    const finish = (items) => (!filter ? items : { items: items.filter((it) => this.isRelevant(src, it.title, it.summary)), dropped: items.length - items.filter((it) => this.isRelevant(src, it.title, it.summary)).length });
    const xmlTask = this.raceText(url, 8500, fg.signal).then((xml) => {
      const nodes = [...this.parser.parseFromString(xml, "text/xml").querySelectorAll("item, entry")].slice(0, 22);
      if (!nodes.length) throw 0;
      return finish(nodes.map((n) => {
        const pub = n.getElementsByTagName("News:Source")[0]?.textContent || n.querySelector("source")?.textContent;
        return this.normalizeItem(pub ? { ...src, name: pub.trim() } : src, n.querySelector("title")?.textContent, this.unwrapLink((n.querySelector("link")?.textContent || n.querySelector("link")?.getAttribute("href") || "#").trim()), n.querySelector("description, summary, content")?.textContent, n.querySelector("pubDate, updated, published")?.textContent);
      }));
    });
    const jsonTask = this.fetchTimeout(`https://api.rss2json.com/v1/api.json?rss_url=${encodeURIComponent(url)}`, 8000, fg.signal).then((r) => r.json()).then((d) => {
      if (d.status !== "ok" || !d.items?.length) throw 0;
      return finish(d.items.slice(0, 22).map((it) => this.normalizeItem(src, it.title, this.unwrapLink(it.link), it.description || it.content, it.pubDate?.replace(" ", "T") + "Z")));
    });
    try { return await Promise.any([xmlTask, jsonTask]); } catch { return filter ? { items: [], dropped: 0 } : []; } finally { fg.abort(); }
  }

  decodeEntities(str) {
    const s = String(str || "");
    if (!s.includes("&")) return s;
    const ta = this._entityEl || (this._entityEl = document.createElement("textarea"));
    ta.innerHTML = s;
    return ta.value;
  }

  cleanArticleTitle(rawTitle) {
    let s = this.decodeEntities(rawTitle || "無標題").normalize("NFKC").replace(/\s+/g, " ").trim();
    for (let i = 0; i < 2; i++) {
      const next = s.replace(/\s+(?:[-–—｜|])\s+[^-–—｜|]{1,24}$/, "").trim();
      if (next.length >= 8 && next !== s) s = next;
      else break;
    }
    return s;
  }

  canonicalUrl(rawUrl) {
    if (!rawUrl || rawUrl === "#") return "";
    try {
      const u = new URL(rawUrl);
      if (u.hostname.includes("news.google.com")) return "";
      ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "fbclid", "gclid", "ref", "from", "oc"].forEach((p) => u.searchParams.delete(p));
      u.hash = "";
      return `${u.hostname.replace(/^www\./, "")}${u.pathname.replace(/\/+$/, "")}${u.search}`.toLowerCase();
    } catch {
      return "";
    }
  }

  normSourceName(name) {
    return this.decodeEntities(name || "")
      .normalize("NFKC")
      .replace(/[\s\-–—｜|]/g, "")
      .toLowerCase();
  }

  normTitleKey(title) {
    return this.cleanArticleTitle(title)
      .replace(/^(?:【[^】]{1,12}】|\[[^\]]{1,12}\]|〔[^〕]{1,12}〕|《(?:情報|新聞|快訊|公告|專訪|開箱|試玩|活動|展覽|演唱會|特報|速報)》\s*)+/g, "")
      .replace(/(?:\.\.\.|…)+$/g, "")
      .replace(/[\s「」『』《》〈〉()（）【】\[\]・･:：,，.。!！?？\-–—｜|"'‘’“”/\\~～]/g, "")
      .toLowerCase();
  }

  titleSimilarity(a, b) {
    if (!a || !b) return 0;
    if (a === b) return 1;
    if (a.length >= 8 && b.length >= 8 && (a.includes(b) || b.includes(a))) return 0.92;
    if (a.length < 4 || b.length < 4) return 0;
    const bigrams = (s) => {
      const map = new Map();
      for (let i = 0; i < s.length - 1; i++) {
        const bg = s.slice(i, i + 2);
        map.set(bg, (map.get(bg) || 0) + 1);
      }
      return map;
    };
    const mapA = bigrams(a), mapB = bigrams(b);
    let overlap = 0;
    mapA.forEach((cnt, bg) => {
      if (mapB.has(bg)) overlap += Math.min(cnt, mapB.get(bg));
    });
    return (2 * overlap) / (a.length - 1 + (b.length - 1));
  }

  pickBetterArticle(existing, candidate) {
    const score = (it) => {
      let s = 0;
      if (it.link && !it.link.includes("news.google.com")) s += 3;
      if (it.summary && it.summary.length > 20) s += 2;
      if (!String(it.id || "").startsWith("tw-cosplay") && !String(it.id || "").startsWith("jpop-tw")) s += 2;
      return s;
    };
    const sOld = score(existing), sNew = score(candidate);
    if (sNew > sOld) return { ...candidate, category: normalizeCat(candidate.category) };
    if (sNew === sOld && (candidate.pubDate || 0) > (existing.pubDate || 0)) return { ...candidate, category: normalizeCat(candidate.category) };
    return existing;
  }

  normalizeItem(src, rawTitle, rawLink, rawDesc, rawDate) {
    const cat = normalizeCat(src.category);
    let rawDecoded = this.decodeEntities(rawTitle || "無標題").normalize("NFKC").replace(/\s+/g, " ").trim();
    let sourceName = this.decodeEntities(src.name || "").trim();
    if (src.url?.includes("news.google.com") || src.id?.includes("google")) {
      const idx = rawDecoded.lastIndexOf(" - ");
      if (idx > 0 && idx > rawDecoded.length - 26) {
        if (!sourceName || sourceName === "台灣 Cosplay 場次" || sourceName === "J-POP 演唱會情報") {
          sourceName = rawDecoded.slice(idx + 3).trim();
        }
        rawDecoded = rawDecoded.slice(0, idx).trim();
      }
    }
    const title = this.cleanArticleTitle(rawDecoded);
    const link = (rawLink || "#").trim();
    const summary = this.decodeEntities(rawDesc || "").replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim().slice(0, 120);
    const pubDate = rawDate && !Number.isNaN(new Date(rawDate).getTime()) ? new Date(rawDate).getTime() : Date.now();
    const stableKey = this.canonicalUrl(link) || this.normTitleKey(title) || title;
    return { id: `${src.id}-${stableKey}`, category: cat, sourceName, title, link, summary, pubDate, tags: this.extractTags(cat, `${title} ${summary}`) };
  }

  merge(a, b) {
    const accepted = [];
    const urlMap = new Map();
    const keyMap = new Map();
    const all = [...a, ...b].sort((x, y) => (y.pubDate || 0) - (x.pubDate || 0));

    for (const raw of all) {
      if (!raw?.title) continue;
      const title = this.cleanArticleTitle(raw.title);
      const it = { ...raw, title, category: normalizeCat(raw.category) };
      const uKey = this.canonicalUrl(it.link);
      const tKey = this.normTitleKey(title);
      const sKey = this.normSourceName(it.sourceName);

      if (uKey && urlMap.has(uKey)) {
        const idx = urlMap.get(uKey);
        accepted[idx] = this.pickBetterArticle(accepted[idx], { ...it, _tKey: tKey, _sKey: sKey });
        continue;
      }

      if (tKey && keyMap.has(tKey)) {
        const idx = keyMap.get(tKey);
        accepted[idx] = this.pickBetterArticle(accepted[idx], { ...it, _tKey: tKey, _sKey: sKey });
        continue;
      }

      let dupIdx = -1;
      if (tKey.length >= 6) {
        for (let i = 0; i < accepted.length; i++) {
          const other = accepted[i];
          const sameSource = Boolean(sKey && other._sKey && sKey === other._sKey);
          if (!sameSource && Math.abs((it.pubDate || 0) - (other.pubDate || 0)) > 4 * 864e5) continue;
          if (sameSource && tKey.length >= 10 && other._tKey.length >= 10 && (tKey.startsWith(other._tKey.slice(0, 10)) || other._tKey.startsWith(tKey.slice(0, 10)))) {
            dupIdx = i;
            break;
          }
          if (this.titleSimilarity(tKey, other._tKey) >= (sameSource ? 0.55 : 0.68)) {
            dupIdx = i;
            break;
          }
        }
      }

      if (dupIdx !== -1) {
        accepted[dupIdx] = this.pickBetterArticle(accepted[dupIdx], { ...it, _tKey: tKey, _sKey: sKey });
        continue;
      }

      const newIdx = accepted.length;
      accepted.push({ ...it, _tKey: tKey, _sKey: sKey });
      if (uKey) urlMap.set(uKey, newIdx);
      if (tKey) keyMap.set(tKey, newIdx);
    }

    return accepted
      .map(({ _tKey, _sKey, ...rest }) => rest)
      .sort((x, y) => (y.pubDate || 0) - (x.pubDate || 0));
  }

  extractTags(cat, text) {
    const c = normalizeCat(cat);
    if (c === "anime") {
      return [
        /第二季|第2期|續篇|續作|劇場版|動畫化/.test(text) && "續作 / 動畫化",
        /新番|PV|視覺圖|聲優|放送/.test(text) && "新番情報",
        /Cosplay|Coser|角色扮演|出角|棚拍/i.test(text) && "Cosplay",
        text.match(/(CWT-?\d*|FF\d+|PF\d+|GJ\d+|Fancy Frontier)/i)?.[0].toUpperCase(),
        text.match(/(花博爭艷館|台大體育館|南港展覽館|世貿一館|高雄駁二|台中文化創意產業園區|松山文創園區|華山1914)/)?.[0],
        text.match(/(NT\$\s?\d+|免費入場|單日票\s?\d+元?|\d{3}\s?元)/i)?.[0]
      ].filter(Boolean);
    }
    if (c === "jpop") return [/演唱會|巡演|LIVE|TOUR|巨蛋|Zepp|小巨蛋/i.test(text) && "演唱會 / 巡演", /新曲|單曲|專輯|MV|配信|發行/.test(text) && "新曲情報"].filter(Boolean);
    return [];
  }

  getFiltered() {
    const q = this.query.toLowerCase(), pool = this.cat === "saved" ? this.saved : this.articles;
    return pool.filter((it) => (this.cat === "all" || this.cat === "saved" || normalizeCat(it.category) === this.cat) && (!q || `${it.title} ${it.summary} ${(it.tags || []).join(" ")}`.toLowerCase().includes(q)));
  }

  getFilteredSavedCountdowns() {
    const q = this.query.toLowerCase();
    return this.getSavedCountdowns().filter((ev) => !q || `${ev.title} ${ev.venue || ""} ${ev.city || ""} ${ev.stageLabel || ""}`.toLowerCase().includes(q));
  }

  triggerOnlineSearch() { this.forceOnline = true; this.onlineCache.delete(this.query.toLowerCase()); this.searchingOnline = true; this.searchGoogleOnline(this.query); }

  onQueryOrTabChange() {
    if (this.cat === "tool") return;
    this.forceOnline = false;
    const matches = this.getFiltered();
    if (this.cat === "saved") { this.searchingOnline = false; this.setStatus(this.user ? `已連結雲端同步（${this.user.email}）` : "本機收藏（登入 Google 可跨裝置同步）"); return this.render(true); }
    if (!this.query || matches.length || this.onlineCache.has(this.query.toLowerCase())) {
      this.searchingOnline = false; this.searchSeq++; if (!this.query) this.setStatus(`精選主體情報 · 共 ${matches.length} 則`); return this.render(true);
    }
    this.searchingOnline = true; this.render(true); this.searchGoogleOnline(this.query);
  }

  async searchGoogleOnline(q) {
    const seq = ++this.searchSeq; this.setStatus(`正在線上搜尋「${q}」...`, true); this.renderSkeleton(3);
    const [g, b] = await Promise.allSettled([
      this.fetchFeed({ id: "google-live", category: "google", name: "Google 新聞" }, `https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=zh-TW&gl=TW&ceid=TW:zh-Hant`),
      this.fetchFeed({ id: "bing-live", category: "google", name: "Bing 新聞" }, `https://www.bing.com/news/search?q=${encodeURIComponent(q)}&format=rss&mkt=zh-TW`)
    ]);
    if (seq !== this.searchSeq) return;
    const raw = [...(g.status === "fulfilled" ? g.value : []), ...(b.status === "fulfilled" ? b.value : [])];
    const cleaned = this.merge([], raw.map((it) => {
      const idx = it.title.lastIndexOf(" - "), hasPub = idx > 0 && idx > it.title.length - 28, title = hasPub ? it.title.slice(0, idx).trim() : it.title, sourceName = hasPub ? it.title.slice(idx + 3).trim() : it.sourceName, txt = `${title} ${it.summary}`;
      const type = /Cosplay|CWT|FF\d+|PF\d+|場次|動畫|新番|漫畫|劇場版|第二季/i.test(txt) ? "anime" : /演唱會|新曲|單曲|J-POP|巡演/i.test(txt) ? "jpop" : "google";
      return { ...it, title, sourceName, tags: this.extractTags(type, txt) };
    }));
    this.onlineCache.set(q.toLowerCase(), cleaned); this.searchingOnline = false;
    this.setStatus(cleaned.length ? `線上搜尋結果：「${q}」` : `查無「${q}」相關報導`); this.render(true);
  }

  saveFavs() { this.saved = this.dedupeSaved(this.saved); this.savedMap = new Map(this.saved.map((x) => [x.id, x])); store.set("saved_offline_articles_v1", this.saved); this.updateSavedTab(); }
  updateSavedTab() {
    const t = document.querySelector('[data-category="saved"]');
    if (t) t.textContent = `已收藏 (${this.saved.length + this.getSavedCountdowns().length})`;
  }
  findArticle(id) { return this.savedMap.get(id) || this.articles.find((x) => x.id === id) || [...this.onlineCache.values()].flat().find((x) => x.id === id); }
  patchCard(id) { if (this.cat === "saved") return this.render(true); const el = $("news-list")?.querySelector(`.news-card[data-id="${cssEsc(id)}"]`), item = this.findArticle(id); if (el && item) el.outerHTML = this.cardHTML(item, false); }

  async toggleFavorite(id) {
    const idx = this.saved.findIndex((x) => x.id === id);
    if (idx !== -1) { this.saved.splice(idx, 1); this.saveFavs(); this.patchCard(id); this.setStatus("已移除收藏"); window.cloudSync?.removeFavoriteItem(id).catch(() => {}); return; }
    const target = this.findArticle(id); if (!target) return;
    const autoDl = this.settings.autoOffline !== false, entry = { ...target, category: normalizeCat(target.category), savedAt: Date.now(), offlineStatus: autoDl ? "fetching" : "summary-only", offlineParagraphs: [] };
    this.saved.unshift(entry); this.saveFavs(); this.patchCard(id);
    if (autoDl) { this.setStatus("已收藏，正在下載離線全文...", true); await this.downloadArticle(entry); }
    else { if (this.user) window.cloudSync?.syncFavoriteItem(entry).catch(() => {}); this.setStatus("已加入收藏"); }
  }

  async downloadArticle(item, refreshReader = false) {
    const paras = await this.fetchFullText(item.link), cur = this.savedMap.get(item.id); if (!cur) return;
    Object.assign(cur, { offlineParagraphs: paras, offlineStatus: paras.length ? "ready" : "summary-only", savedAt: Date.now() });
    this.saveFavs(); this.patchCard(item.id);
    if (this.user) window.cloudSync?.syncFavoriteItem(cur).catch(() => {});
    this.setStatus(paras.length ? `已離線保存全文（${paras.length} 段）` : "已保存摘要並同步");
    if (refreshReader && this.reader.open) this.openReader(item.id);
  }

  async redownloadOne(id, refreshReader = false) { const item = this.savedMap.get(id); if (!item || !navigator.onLine) return this.setStatus("請先連線網路"); item.offlineStatus = "fetching"; this.patchCard(id); await this.downloadArticle(item, refreshReader); }
  async redownloadAll() {
    if (!navigator.onLine) return this.setStatus("目前為離線狀態");
    const q = [...this.saved]; this.setStatus(`正在批次更新（${q.length} 則）...`, true);
    const w = async () => { while (q.length) await this.redownloadOne(q.shift().id); };
    await Promise.all([w(), w(), w()]); this.setStatus("全部收藏離線內容已更新");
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
    const it = this.findArticle(id); if (!it) return;
    const paras = it.offlineParagraphs || [], mins = Math.max(1, Math.round((paras.length ? paras.join("") : it.summary || "").length / 380));
    const dateStr = new Date(it.savedAt || it.pubDate).toLocaleString("zh-TW", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
    $("reader-tag").innerHTML = `${ICO.marked}<span>${paras.length ? `離線全文 · ${paras.length} 段` : "離線摘要"}</span>`;
    $("reader-progress").style.transform = "scaleX(0)";
    const bodyHtml = paras.length ? paras.map((p) => (p.length < 34 && !/[。！？.!?」』）)]$/.test(p) ? `<h3>${esc(p)}</h3>` : `<p>${esc(p)}</p>`)).join("") : `<p>${esc(it.summary)}</p><div class="reader-notice">目前僅有摘要，可點下方「重新抓取」下載完整離線內文。</div>`;
    $("reader-body").innerHTML = `<div class="reader-kicker"><strong>${esc(it.sourceName)}</strong><span>·</span><span>${dateStr}</span><span>·</span><span>約 ${mins} 分鐘閱讀</span></div><h2 class="reader-title">${esc(it.title)}</h2>${it.tags?.length ? `<div class="card-tags">${it.tags.map((t) => `<span class="info-pill">${esc(t)}</span>`).join("")}</div>` : ""}<div class="reader-divider"></div><div class="reader-content">${bodyHtml}</div>`;
    $("btn-reader-origin").href = it.link || "#";
    $("btn-reader-remove").onclick = () => { this.toggleFavorite(it.id); this.reader.close(); };
    $("btn-reader-redownload").onclick = () => this.redownloadOne(it.id, true);
    this.reader.showModal(); $("reader-body").scrollTop = 0;
  }

  setStatus(text, syncing = false) {
    $("status-banner").classList.toggle("is-syncing", syncing);
    $("status-banner").innerHTML = `<span class="status-left"><span class="status-dot"></span><span>${esc(text)}</span></span><button type="button" class="status-sync-btn" id="btn-inline-refresh">↻ 刷新</button>`;
  }

  renderSkeleton(n) { this.io?.disconnect(); $("news-list").innerHTML = Array.from({ length: n }, () => `<div class="skeleton-card"><div class="skeleton-line w-35"></div><div class="skeleton-line w-90"></div><div class="skeleton-line w-70"></div></div>`).join(""); }

  cardHTML(it, isFav = false) {
    const rawCat = normalizeCat(it.category);
    const cls = ["anime", "jpop", "google"].includes(rawCat) ? rawCat : "anime";
    const saved = this.savedMap.get(it.id), fetching = saved?.offlineStatus === "fetching";
    const time = new Date(it.pubDate).toLocaleDateString("zh-TW", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
    const saveInner = fetching ? `<span class="btn-spin"></span><span>保存中</span>` : saved ? `${ICO.marked}<span>已收藏</span>` : `${ICO.mark}<span>收藏</span>`;
    return `<article class="news-card card-${cls} ${saved ? "is-saved" : ""}" data-id="${esc(it.id)}"><div class="card-meta"><span class="source-tag"><span class="cat-pill">${CAT_LABELS[cls]}</span><span class="source-name">${esc(it.sourceName)}</span></span><span class="card-time">${time}</span></div><a class="card-title-link" href="${esc(it.link)}" target="_blank" rel="noopener"><h2 class="card-title">${esc(it.title)}</h2></a>${it.summary ? `<p class="card-summary">${esc(it.summary)}</p>` : ""}${it.tags?.length ? `<div class="card-tags">${it.tags.map((t) => `<span class="info-pill">${esc(t)}</span>`).join("")}</div>` : ""}<div class="card-footer"><div class="card-actions-left"><button class="pill-btn ${fetching ? "is-fetching" : saved ? "is-saved" : ""}" data-act="save" data-id="${esc(it.id)}">${saveInner}</button>${saved ? `<button class="pill-btn is-read" data-act="read" data-id="${esc(it.id)}">${ICO.book}<span>離線閱讀</span></button>` : ""}${saved && isFav ? `<button class="pill-btn is-sync" data-act="redl" data-id="${esc(it.id)}">${ICO.sync}<span>重新抓取</span></button>` : ""}</div><a class="pill-btn is-origin" href="${esc(it.link)}" target="_blank" rel="noopener"><span>原文</span>${ICO.ext}</a></div></article>`;
  }

  savedCountdownCardHTML(ev) {
    const rawCat = normalizeCat(ev.category);
    const cls = ["anime", "jpop"].includes(rawCat) ? rawCat : "anime";
    const z = ev.localTimezone || (String(ev.targetIso).includes("+09:00") ? "Asia/Tokyo" : "Asia/Taipei");
    const p = new Intl.DateTimeFormat("zh-TW", {
      timeZone: z,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false
    }).formatToParts(new Date(ev.targetIso)).reduce((a, x) => ((a[x.type] = x.value), a), {});
    const timeLabel = `${p.year}/${p.month}/${p.day} ${p.hour}:${p.minute}（${z === "Asia/Tokyo" ? "日本 +9" : "台灣 +8"}）`;
    const place = ev.venue ? `${ev.venue}${ev.city ? `（${ev.city}）` : ""}` : `${ev.city || "台灣"}（詳見官方情報）`;
    const url = ev.sourceUrl || `https://www.google.com/search?q=${encodeURIComponent(ev.title)}`;
    const map = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(ev.venue ? `${ev.venue} ${ev.city || ""}` : `${ev.title} ${ev.city || ""}`)}`;

    return `<article class="news-card card-${cls} is-saved" data-cd-id="${esc(ev.id)}">
      <div class="card-meta">
        <span class="source-tag"><span class="cat-pill">${CD_CAT_LABELS[cls]}</span><span class="source-name">${esc(ev.stageLabel || "倒數場次")}</span></span>
        <span class="card-time">${esc(timeLabel)}</span>
      </div>
      <a class="card-title-link" href="${esc(url)}" target="_blank" rel="noopener"><h2 class="card-title">${esc(ev.title)}</h2></a>
      <p class="card-summary">地點：${esc(place)}</p>
      <div class="saved-cd-box" data-iso="${esc(ev.targetIso)}"></div>
      <div class="card-footer">
        <div class="card-actions-left">
          <button class="pill-btn is-saved" data-act="unsave-cd" data-id="${esc(ev.id)}">${ICO.marked}<span>已收藏</span></button>
          <button class="pill-btn" data-act="edit-cd" data-id="${esc(ev.id)}">編輯</button>
          <a class="pill-btn is-read" href="${esc(map)}" target="_blank" rel="noopener">${ICO.pin}<span>地圖</span></a>
          <button class="pill-btn is-sync" data-act="ics-cd" data-id="${esc(ev.id)}">${ICO.cal}<span>行事曆</span></button>
        </div>
        <a class="pill-btn is-origin" href="${esc(url)}" target="_blank" rel="noopener"><span>原文</span>${ICO.ext}</a>
      </div>
    </article>`;
  }

  tickSavedCountdowns() {
    if (this.cat !== "saved" || this.savedSub !== "countdown") return;
    const now = Date.now();
    document.querySelectorAll("#news-list .saved-cd-box[data-iso]").forEach((box) => {
      const d = new Date(box.dataset.iso) - now;
      if (d <= 0) {
        box.innerHTML = `<div class="saved-cd-ended">活動已開始或結束</div>`;
        return;
      }
      const v = [Math.floor(d / 864e5), Math.floor((d % 864e5) / 36e5), Math.floor((d % 36e5) / 6e4), Math.floor((d % 6e4) / 1e3)];
      box.innerHTML = `<div class="saved-cd-grid">${v
        .map((n, i) => `<div class="saved-cd-cell"><div class="saved-cd-num">${String(n).padStart(2, "0")}</div><div class="saved-cd-unit">${"天時分秒"[i]}</div></div>`)
        .join("")}</div>`;
    });
  }

  mountBatch(items, { prefix = "", suffix = "", isFav = false } = {}) {
    this.io?.disconnect(); const first = items.slice(0, PAGE_SIZE); this.batchState = { items, cursor: first.length, isFav };
    $("news-list").innerHTML = `${prefix}${first.map((it) => this.cardHTML(it, isFav)).join("")}${this.batchState.cursor < items.length ? '<div class="scroll-sentinel" id="scroll-sentinel"></div>' : ""}${suffix}`;
    const s = $("scroll-sentinel"); if (s) this.io?.observe(s);
  }

  appendNextBatch() {
    const { items, cursor, isFav } = this.batchState, s = $("scroll-sentinel");
    if (!s || cursor >= items.length) return this.io?.disconnect();
    const next = items.slice(cursor, cursor + PAGE_SIZE); this.batchState.cursor += next.length;
    s.insertAdjacentHTML("beforebegin", next.map((it) => this.cardHTML(it, isFav)).join(""));
    if (this.batchState.cursor >= items.length) { this.io?.disconnect(); s.remove(); }
  }

  render(force = false) {
    if (this.cat === "tool") return;
    const list = this.getFiltered();
    if (this.cat === "saved") {
      this.io?.disconnect();
      const cdList = this.getFilteredSavedCountdowns();
      const toolTitle = (this.settings.toolTitle || DEFAULT_SETTINGS.toolTitle).trim() || DEFAULT_SETTINGS.toolTitle;
      const subTabs = `<div class="saved-subtabs" role="tablist">
        <button type="button" class="saved-subtab ${this.savedSub === "news" ? "active" : ""}" data-saved-sub="news">新聞 (${list.length})</button>
        <button type="button" class="saved-subtab ${this.savedSub === "countdown" ? "active" : ""}" data-saved-sub="countdown">${esc(toolTitle)} (${cdList.length})</button>
      </div>`;

      if (this.savedSub === "countdown") {
        const toolbar = `<div class="favorites-toolbar"><span>${this.user ? "☁️ 已與同一 Google 帳號同步" : "登入 Google 可跨裝置同步倒數收藏"}</span><button class="pill-btn is-saved" id="btn-sync-cd-now">${ICO.sync}<span>${this.user ? "立即同步" : "Google 登入"}</span></button></div>`;
        if (!cdList.length) {
          $("news-list").innerHTML = `${subTabs}${toolbar}<div class="empty-card"><div>尚無收藏倒數場次，前往「${esc(toolTitle)}」點擊卡片上的「收藏」即可離線保存</div></div>`;
          return;
        }
        $("news-list").innerHTML = `${subTabs}${toolbar}${cdList.map((ev) => this.savedCountdownCardHTML(ev)).join("")}`;
        this.tickSavedCountdowns();
        return;
      }

      const newsToolbar = `<div class="favorites-toolbar"><span>${this.user ? "☁️ 已連結 Google 雲端同步" : "登入 Google 可跨裝置同步收藏"}</span><button class="pill-btn is-saved" id="btn-batch-redownload">${ICO.sync}<span>全部更新</span></button></div>`;
      if (!list.length) {
        $("news-list").innerHTML = `${subTabs}${newsToolbar}<div class="empty-card"><div>尚無收藏新聞，點擊卡片左下角「收藏」即可離線保存</div></div>`;
        return;
      }
      return this.mountBatch(list, { prefix: `${subTabs}${newsToolbar}`, isFav: true });
    }
    if (this.query && (!list.length || this.forceOnline)) {
      if (this.searchingOnline) return this.renderSkeleton(3);
      const online = this.onlineCache.get(this.query.toLowerCase()) || [], webUrl = `https://www.google.com/search?q=${encodeURIComponent(this.query)}`;
      if (!online.length) { this.io?.disconnect(); $("news-list").innerHTML = `<div class="empty-card"><div>查無「${esc(this.query)}」的直接報導</div><a class="google-web-btn" href="${webUrl}" target="_blank" rel="noopener">直接用 Google 網頁搜尋「${esc(this.query)}」↗</a></div>`; return; }
      return this.mountBatch(online, { prefix: `<div class="google-search-notice"><span>線上新聞頻道搜尋結果（${online.length} 則）</span></div>`, suffix: `<a class="google-web-btn" href="${webUrl}" target="_blank" rel="noopener">前往 Google 查看更多「${esc(this.query)}」↗</a>` });
    }
    const sig = `${this.cat}|${this.query}|${this.forceOnline}|${list.length}|${this.saved.length}|${list[0]?.id || ""}`;
    if (!force && sig === this.lastHash) return;
    this.lastHash = sig;
    if (!list.length) { this.io?.disconnect(); $("news-list").innerHTML = `<div class="empty-card"><div>此分類暫無符合主體的情報，可下拉刷新或點擊右上角 ⚙️ 新增來源</div></div>`; return; }
    this.mountBatch(list, { prefix: this.query ? `<div class="google-search-notice"><span>本機符合 ${list.length} 則</span><button class="pill-btn is-sync" id="btn-force-google">${ICO.sync}<span>改用線上新聞搜尋</span></button></div>` : "" });
  }

  saveSources() { this.sources = this.dedupeSources(this.sources); store.set("custom_rss_sources_v1", this.sources); store.set("rss_source_meta_v1", this.sourceMeta); this.queueConfigSync(); window.IntegratedTool?.triggerSync?.(true); }

  renderSources() {
    if (!this.sources.length) {
      $("rss-source-list").innerHTML = `<li class="rss-source-item" style="color:var(--muted)">目前無訂閱來源</li>`;
      return;
    }
    $("rss-source-list").innerHTML = this.sources
      .map((s, i) => {
        const cat = normalizeCat(s.category);
        if (this.editingSourceIdx === i) {
          return `<li class="rss-source-item is-editing">
            <div class="rss-edit-row">
              <select class="rss-edit-input rss-edit-cat" aria-label="分類">
                <option value="anime" ${cat === "anime" ? "selected" : ""}>動漫</option>
                <option value="jpop" ${cat === "jpop" ? "selected" : ""}>J-POP</option>
              </select>
              <input type="text" class="rss-edit-input rss-edit-name" value="${esc(s.name)}" placeholder="來源名稱" />
            </div>
            <input type="url" class="rss-edit-input rss-edit-url" value="${esc(s.url)}" placeholder="https://..." />
            <div class="rss-edit-actions">
              <button type="button" class="pill-btn" data-cancel-edit="${i}">取消</button>
              <button type="button" class="pill-btn is-sync" data-save-edit="${i}">儲存</button>
            </div>
          </li>`;
        }
        return `<li class="rss-source-item">
          <div class="rss-source-info">
            <span class="rss-source-title">[${esc(cat.toUpperCase())}] ${esc(s.name)}</span>
            <span class="rss-source-url">${esc(s.url)}</span>
          </div>
          <div class="rss-source-actions">
            <button type="button" class="pill-btn is-read" data-edit="${i}">編輯</button>
            <button type="button" class="pill-btn is-danger" data-del="${i}">刪除</button>
          </div>
        </li>`;
      })
      .join("");
  }

  removeSource(i) {
    const rm = this.sources.splice(i, 1)[0]; if (!rm) return;
    this.editingSourceIdx = -1;
    const deleted = new Set(this.sourceMeta.deletedIds || []); if (rm.id) deleted.add(rm.id);
    this.sourceMeta = { updatedAt: Date.now(), deletedIds: [...deleted].slice(-60) }; this.saveSources();
    this.articles = this.articles.filter((it) => !(it.id?.startsWith(`${rm.id}-`) || it.sourceName === rm.name));
    store.set("cached_articles_v2", this.articles); this.renderSources(); this.render(true); this.setStatus(`已移除「${rm.name}」`);
  }
}

window.app = new NewsApp();
