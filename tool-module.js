const OTAKU_COUNTDOWN_URL = "./otaku-countdown/";

window.IntegratedTool = {
  isEmbed: true,
  container: null,
  bridge: null,
  frame: null,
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
      if (!doc) return;
      if (!doc.getElementById("embed-hide-header")) {
        const style = doc.createElement("style");
        style.id = "embed-hide-header";
        style.textContent = `
          header, [data-embed-hide="true"] { display: none !important; }
        `;
        doc.head.appendChild(style);
      }
      if (!doc.querySelector("header")) {
        const titleEl = [...doc.querySelectorAll("h1, h2, span, div")].find(
          (el) => el.children.length === 0 && el.textContent.includes("ACG & J-POP 倒數")
        );
        const topBar = titleEl?.closest("div[class*='justify-between']") || titleEl?.parentElement?.parentElement;
        if (topBar) topBar.setAttribute("data-embed-hide", "true");
      }
    } catch {}
  },

  reload() {
    if (!this.container) return;
    if (!this.frame) return this.render();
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
      this.injectEmbedStyle();
      setTimeout(() => this.injectEmbedStyle(), 350);
      setTimeout(() => this.injectEmbedStyle(), 1000);
    });
    this.container.replaceChildren(this.frame);
  }
};
