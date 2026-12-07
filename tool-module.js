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

window.IntegratedTool = {
  isEmbed: true,
  container: null,
  bridge: null,
  frame: null,
  observer: null,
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
    this.updateSubServiceWorker();
    this.state = this.buildPayload();
    this.render();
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
  },

  onCloudSync(user, cloudData) {
    if (!user) return false;
    const local = this.buildPayload();
    const cloudStorage = cloudData?.storage || {};
    const cloudTs = Number(cloudData?.updatedAt || 0);
    const hasCloud = Object.keys(cloudStorage).length > 0 && cloudTs > 0;
    const hasLocal = Object.keys(local.storage).length > 0;

    if (hasCloud && cloudTs > local.updatedAt) {
      try {
        const toRemove = [];
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (isToolKey(k) && !(k in cloudStorage)) toRemove.push(k);
        }
        toRemove.forEach((k) => localStorage.removeItem(k));
        Object.entries(cloudStorage).forEach(([k, v]) => {
          if (isToolKey(k) && typeof v === "string") localStorage.setItem(k, v);
        });
      } catch {}
      this.setMeta(cloudTs);
      this.state = { storage: cloudStorage, updatedAt: cloudTs };
      if (this.frame) this.reload();
      return false;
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
      const doc = this.frame?.contentDocument;
      if (!doc?.head || !doc?.body) return;

      if (!doc.getElementById("embed-hide-header")) {
        const style = doc.createElement("style");
        style.id = "embed-hide-header";
        style.textContent = `
          [data-embed-hide="true"] { display: none !important; }
          [data-embed-bar="true"] {
            justify-content: flex-end !important;
            padding-top: 8px !important;
            padding-bottom: 4px !important;
          }
          header[data-embed-wrap="true"] {
            padding-top: 6px !important;
            padding-bottom: 4px !important;
            border-bottom: none !important;
          }
        `;
        doc.head.appendChild(style);
      }

      const applyHide = () => {
        const buttons = [...doc.querySelectorAll("button")];
        const rssBtn = buttons.find((b) => b.textContent.trim() === "RSS");
        const addBtn = buttons.find((b) => b.textContent.includes("新增"));
        const keepBtn = rssBtn || addBtn;
        if (!keepBtn) return;

        const titleEl = [...doc.querySelectorAll("h1, h2, span, div")].find(
          (el) => el.children.length === 0 && el.textContent.includes("ACG & J-POP 倒數")
        );

        let bar = titleEl?.parentElement || keepBtn.parentElement;
        while (bar && bar !== doc.body && !bar.contains(keepBtn)) bar = bar.parentElement;
        if (!bar || bar === doc.body) return;

        bar.setAttribute("data-embed-bar", "true");
        if (bar.parentElement?.tagName === "HEADER") bar.parentElement.setAttribute("data-embed-wrap", "true");

        const isKeptNode = (node) =>
          (rssBtn && (node === rssBtn || node.contains(rssBtn))) ||
          (addBtn && (node === addBtn || node.contains(addBtn)));

        [...bar.children].forEach((child) => {
          if (!isKeptNode(child)) child.setAttribute("data-embed-hide", "true");
          else [...child.children].forEach((sub) => { if (!isKeptNode(sub)) sub.setAttribute("data-embed-hide", "true"); });
        });
      };

      applyHide();
      if (!this.observer) {
        this.observer = new MutationObserver(() => applyHide());
        this.observer.observe(doc.body, { childList: true, subtree: true });
      }
    } catch {}
  },

  reload() {
    if (!this.container) return;
    this.updateSubServiceWorker();
    if (!this.frame) return this.render();
    this.observer?.disconnect();
    this.observer = null;
    const bustUrl = `${OTAKU_COUNTDOWN_URL}&_t=${Date.now()}`;
    return new Promise((resolve) => {
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        this.hookFrameStorage();
        this.injectEmbedStyle();
        setTimeout(() => this.injectEmbedStyle(), 350);
        setTimeout(() => this.injectEmbedStyle(), 1000);
        resolve();
      };
      this.frame.addEventListener("load", finish, { once: true });
      setTimeout(finish, 4000);
      this.frame.src = bustUrl;
    });
  },

  render() {
    if (!this.container || this.frame) return;
    this.frame = Object.assign(document.createElement("iframe"), {
      className: "tool-embed-frame",
      src: OTAKU_COUNTDOWN_URL,
      title: "宅宅倒數",
      loading: "eager",
      allow: "clipboard-write"
    });
    this.frame.addEventListener("load", () => {
      this.observer?.disconnect();
      this.observer = null;
      this.hookFrameStorage();
      this.injectEmbedStyle();
      setTimeout(() => this.injectEmbedStyle(), 350);
      setTimeout(() => this.injectEmbedStyle(), 1000);
    });
    this.container.replaceChildren(this.frame);
  }
};
