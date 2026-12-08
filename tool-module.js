const OTAKU_COUNTDOWN_URL = "https://joshroy980701-cloud.github.io/otaku-countdown/?embed=1";
const MAIN_APP_KEYS = new Set([
  "custom_rss_sources_v1",
  "rss_source_meta_v1",
  "app_settings_v1",
  "reader_font_idx_v1",
  "saved_offline_articles_v1",
  "cached_articles_v2",
  "otaku_tool_meta_v1"
]);

const isToolKey = (k) => Boolean(k) && !MAIN_APP_KEYS.has(k) && !k.startsWith("firebase:");

function mergeOtakuV4(localRaw, cloudRaw, cloudWins) {
  try {
    const loc = JSON.parse(localRaw || "{}");
    const cld = JSON.parse(cloudRaw || "{}");
    const map = new Map();
    const order = cloudWins ? [...(cld.saved || []), ...(loc.saved || [])] : [...(loc.saved || []), ...(cld.saved || [])];
    order.forEach((it) => {
      if (!it?.id || !it?.targetIso) return;
      const prev = map.get(it.id);
      if (!prev || (it.savedAt || 0) >= (prev.savedAt || 0)) map.set(it.id, it);
    });
    const base = cloudWins ? cld : loc;
    return JSON.stringify({
      custom: Array.isArray(base.custom) ? base.custom : [],
      hidden: Array.isArray(base.hidden) ? base.hidden : [],
      saved: [...map.values()].sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0)),
      csv: typeof base.csv === "string" ? base.csv : ""
    });
  } catch {
    return cloudWins ? cloudRaw : localRaw;
  }
}

window.IntegratedTool = {
  isEmbed: true,
  container: null,
  bridge: null,
  frame: null,
  lastSyncAt: 0,
  state: { storage: {}, updatedAt: 0 },

  updateSubServiceWorker() {
    try {
      navigator.serviceWorker?.getRegistrations?.().then((regs) => {
        regs.forEach((r) => {
          if (r.scope.includes("otaku-countdown")) r.update().catch(() => {});
        });
      });
    } catch {}
  },

  mount(container, bridge) {
    this.container = container;
    this.bridge = bridge;
    container.classList.add("is-embed");
    this.injectHostStyle();
    this.updateSubServiceWorker();
    this.state = this.buildPayload();

    window.addEventListener("message", (e) => {
      if (e.data?.type === "OTAKU_SAVED_UPDATED") {
        this.bridge?.onToolSavedChange?.();
      }
    });

    if (!container.classList.contains("hidden")) {
      this.render();
    }
  },

  injectHostStyle() {
    if (document.getElementById("tool-viewport-fix")) return;
    const style = document.createElement("style");
    style.id = "tool-viewport-fix";
    style.textContent = `
      #tool-viewport:not(.hidden) {
        flex: 1 1 auto !important;
        min-height: 0 !important;
        height: 100% !important;
        width: 100% !important;
        overflow: hidden !important;
        display: flex !important;
        flex-direction: column !important;
      }
      .tool-embed-frame {
        flex: 1 1 auto !important;
        min-height: 0 !important;
        width: 100% !important;
        height: 100% !important;
        border: 0 !important;
        display: block !important;
      }
    `;
    document.head.appendChild(style);
  },

  getMeta() {
    return this.bridge?.store?.get("otaku_tool_meta_v1", { updatedAt: 0 }) || { updatedAt: 0 };
  },

  setMeta(updatedAt) {
    this.bridge?.store?.set("otaku_tool_meta_v1", { updatedAt });
  },

  readCountdownStorage() {
    const storage = {};
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (isToolKey(k)) storage[k] = localStorage.getItem(k);
      }
    } catch {}
    return storage;
  },

  buildPayload(forceTs = null) {
    const storage = this.readCountdownStorage();
    const meta = this.getMeta();
    const updatedAt = forceTs ?? (meta.updatedAt || (Object.keys(storage).length ? 1 : 0));
    return { storage, updatedAt };
  },

  pushLocalChange() {
    const ts = Date.now();
    this.setMeta(ts);
    this.state = this.buildPayload(ts);
    this.bridge?.syncToolCloud(this.state);
    this.bridge?.onToolSavedChange?.();
  },

  notifyFrameStorageChanged() {
    try {
      this.frame?.contentWindow?.postMessage({ type: "RELOAD_STORAGE" }, "*");
    } catch {}
  },

  triggerSync(force = false) {
    this.lastSyncAt = Date.now();
    try {
      const win = this.frame?.contentWindow;
      if (!win) return false;
      if (typeof win.syncCountdown === "function") {
        win.syncCountdown(force);
        return true;
      }
      win.postMessage({ type: "SYNC_COUNTDOWN", force }, "*");
    } catch {}
    return false;
  },

  onCloudSync(user, cloudData) {
    if (!user) return false;
    const local = this.buildPayload();
    const cloudStorage = { ...(cloudData?.storage || {}) };
    const cloudTs = Number(cloudData?.updatedAt || 0);
    const hasCloud = Object.keys(cloudStorage).length > 0 && cloudTs > 0;
    const hasLocal = Object.keys(local.storage).length > 0;

    if (hasCloud) {
      const cloudWins = cloudTs > local.updatedAt;
      if (cloudStorage.otaku_v4 || local.storage.otaku_v4) {
        cloudStorage.otaku_v4 = mergeOtakuV4(local.storage.otaku_v4, cloudStorage.otaku_v4, cloudWins);
      }
      try {
        if (cloudWins) {
          const toRemove = [];
          for (let i = 0; i < localStorage.length; i++) {
            const k = localStorage.key(i);
            if (isToolKey(k) && !(k in cloudStorage)) toRemove.push(k);
          }
          toRemove.forEach((k) => localStorage.removeItem(k));
        }
        Object.entries(cloudStorage).forEach(([k, v]) => {
          if (isToolKey(k) && typeof v === "string") localStorage.setItem(k, v);
        });
      } catch {}

      const finalTs = Math.max(cloudTs, local.updatedAt, Date.now());
      this.setMeta(finalTs);
      this.state = this.buildPayload(finalTs);
      this.bridge?.onToolSavedChange?.();
      if (this.frame) this.notifyFrameStorageChanged();
      return true;
    }

    if (hasLocal && local.updatedAt >= cloudTs) {
      this.state = local;
      return true;
    }
    return false;
  },

  hookFrameStorage() {
    try {
      const win = this.frame?.contentWindow;
      if (!win || win.__otakuStorageHooked) return;
      win.__otakuStorageHooked = true;
      const proto = win.Storage.prototype;
      const origSet = proto.setItem;
      const origRemove = proto.removeItem;
      const self = this;

      proto.setItem = function (k, v) {
        const prev = this.getItem(k);
        origSet.apply(this, arguments);
        if (isToolKey(k) && prev !== String(v)) self.pushLocalChange();
      };

      proto.removeItem = function (k) {
        const existed = this.getItem(k) !== null;
        origRemove.apply(this, arguments);
        if (isToolKey(k) && existed) self.pushLocalChange();
      };
    } catch {}
  },

  injectEmbedStyle() {
    try {
      this.injectHostStyle();
      const doc = this.frame?.contentDocument;
      if (!doc?.head || !doc?.documentElement) return;
      doc.documentElement.classList.add("is-embed");

      if (!doc.getElementById("embed-clean-style")) {
        const style = doc.createElement("style");
        style.id = "embed-clean-style";
        style.textContent = `
          html.is-embed #brandIcon,
          html.is-embed #brandTitle,
          html.is-embed #gBtn,
          html.is-embed [data-embed-hide="true"] {
            display: none !important;
          }
        `;
        doc.head.appendChild(style);
      }

      if (!doc.getElementById("brandTitle")) {
        const h1 = [...doc.querySelectorAll("h1")].find((el) => el.textContent.includes("倒數"));
        if (h1) {
          h1.setAttribute("data-embed-hide", "true");
          h1.parentElement?.previousElementSibling?.setAttribute("data-embed-hide", "true");
        }
        const gBtn = [...doc.querySelectorAll("button")].find(
          (b) => b.id !== "reloadBtn" && b.id !== "feedBtn" && b.id !== "addBtn" &&
                 (b.textContent.includes("Google") || b.querySelector("img"))
        );
        gBtn?.setAttribute("data-embed-hide", "true");
      }
    } catch {}
  },

  reload() {
    if (!this.container) return;
    this.updateSubServiceWorker();
    this.lastSyncAt = Date.now();
    if (!this.frame) return this.render();
    const bustUrl = `${OTAKU_COUNTDOWN_URL}&_t=${Date.now()}`;
    return new Promise((resolve) => {
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        this.hookFrameStorage();
        this.injectEmbedStyle();
        resolve();
      };
      this.frame.addEventListener("load", finish, { once: true });
      setTimeout(finish, 4000);
      this.frame.src = bustUrl;
    });
  },

  render() {
    if (!this.container) return;
    if (this.frame) {
      const handled = this.triggerSync(true);
      if (!handled && Date.now() - this.lastSyncAt > 15000) {
        this.reload();
      }
      return;
    }
    this.lastSyncAt = Date.now();
    this.frame = Object.assign(document.createElement("iframe"), {
      className: "tool-embed-frame",
      src: `${OTAKU_COUNTDOWN_URL}&_t=${Date.now()}`,
      title: "宅宅倒數",
      loading: "eager",
      allow: "clipboard-write"
    });
    this.frame.addEventListener("load", () => {
      this.hookFrameStorage();
      this.injectEmbedStyle();
      this.triggerSync(false);
    });
    this.container.replaceChildren(this.frame);
  }
};
