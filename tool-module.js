const OTAKU_COUNTDOWN_URL = "https://joshroy980701-cloud.github.io/otaku-countdown/";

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

  render() {
    if (!this.container || this.frame) return;
    this.frame = Object.assign(document.createElement("iframe"), {
      className: "tool-embed-frame",
      src: OTAKU_COUNTDOWN_URL,
      title: "宅宅倒數",
      loading: "eager",
      allow: "clipboard-write"
    });
    this.container.replaceChildren(this.frame);
  }
};
