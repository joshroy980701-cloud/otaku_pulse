const OTAKU_COUNTDOWN_URL = "./otaku-countdown/";

window.IntegratedTool = {
  isEmbed: true,
  container: null,
  bridge: null,
  frame: null,
  observer: null,
  state: { items: [], updatedAt: 0 },

  mount(container, bridge) {
    this.container = container;
    this.bridge = bridge;
    container.classList.add("is-embed");
    this.render();
  },

  onCloudSync() {
    return false;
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
        while (bar && bar !== doc.body && !bar.contains(keepBtn)) {
          bar = bar.parentElement;
        }
        if (!bar || bar === doc.body) return;

        bar.setAttribute("data-embed-bar", "true");
        if (bar.parentElement?.tagName === "HEADER") {
          bar.parentElement.setAttribute("data-embed-wrap", "true");
        }

        const isKeptNode = (node) =>
          (rssBtn && (node === rssBtn || node.contains(rssBtn))) ||
          (addBtn && (node === addBtn || node.contains(addBtn)));

        [...bar.children].forEach((child) => {
          if (!isKeptNode(child)) {
            child.setAttribute("data-embed-hide", "true");
          } else {
            [...child.children].forEach((sub) => {
              if (!isKeptNode(sub)) {
                sub.setAttribute("data-embed-hide", "true");
              }
            });
          }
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
    if (!this.frame) return this.render();
    this.observer?.disconnect();
    this.observer = null;
    const bustUrl = `${OTAKU_COUNTDOWN_URL}&_t=${Date.now()}`;
    return new Promise((resolve) => {
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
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
      this.injectEmbedStyle();
      setTimeout(() => this.injectEmbedStyle(), 350);
      setTimeout(() => this.injectEmbedStyle(), 1000);
    });
    this.container.replaceChildren(this.frame);
  }
};
