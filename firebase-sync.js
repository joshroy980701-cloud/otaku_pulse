import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {
  getFirestore,
  doc,
  setDoc,
  getDoc,
  deleteDoc,
  collection,
  getDocs
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

// ▼▼▼ 請將這裡替換為你在 Firebase 專案設定複製的 firebaseConfig ▼▼▼
const firebaseConfig = {
  apiKey: "AIzaSyADmsiPXV8K2pTch5_mO5VUFzYTu_210NM",
  authDomain: "otaku-pulse.firebaseapp.com",
  projectId: "otaku-pulse",
  storageBucket: "otaku-pulse.firebasestorage.app",
  messagingSenderId: "444762943616",
  appId: "1:444762943616:web:0e8e795c7f8e2edf553665",
  measurementId: "G-TWE8V2DN2Y"
};
// ▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲

class GoogleCloudSyncService {
  constructor() {
    this.isConfigured = Boolean(
      firebaseConfig.apiKey && !firebaseConfig.apiKey.includes("請填入")
    );
    this.user = null;
    this.auth = null;
    this.db = null;
    this.provider = null;
    this.onAuthChangeCallback = null;

    if (this.isConfigured) {
      const fbApp = initializeApp(firebaseConfig);
      this.auth = getAuth(fbApp);
      this.db = getFirestore(fbApp);
      this.provider = new GoogleAuthProvider();
      this.provider.setCustomParameters({ prompt: "select_account" });
    }
  }

  init(onAuthChange) {
    this.onAuthChangeCallback = onAuthChange;
    if (!this.isConfigured) return;

    // 處理手機瀏覽器重新導向登入的回傳結果
    getRedirectResult(this.auth).catch((err) => {
      console.warn("Google Redirect Login:", err?.message);
    });

    onAuthStateChanged(this.auth, (user) => {
      this.user = user || null;
      if (this.onAuthChangeCallback) {
        this.onAuthChangeCallback(this.user);
      }
    });
  }

  async login() {
    if (!this.isConfigured) {
      throw new Error("尚未在 firebase-sync.js 填入 Firebase 設定碼");
    }
    try {
      await signInWithPopup(this.auth, this.provider);
    } catch (err) {
      // 若手機 PWA / 內嵌瀏覽器阻擋彈窗，自動改用整頁跳轉登入
      if (
        err?.code === "auth/popup-blocked" ||
        err?.code === "auth/operation-not-supported-in-this-environment"
      ) {
        await signInWithRedirect(this.auth, this.provider);
      } else {
        throw err;
      }
    }
  }

  async logout() {
    if (!this.auth) return;
    await signOut(this.auth);
  }

  // 將文章 ID 轉為 Firestore 安全的文件鍵名
  toSafeDocId(rawId) {
    const encoded = btoa(unescape(encodeURIComponent(String(rawId))))
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "");
    return encoded.slice(0, 120);
  }

  // 上傳或更新單筆「我的最愛」至 Google 雲端
  async syncFavoriteItem(item) {
    if (!this.user || !this.db || !item?.id) return;
    const docId = this.toSafeDocId(item.id);
    const ref = doc(this.db, "users", this.user.uid, "favorites", docId);

    // 限制單筆雲端段落大小，避免超過 Firestore 1MB 限制
    const compactParagraphs = Array.isArray(item.offlineParagraphs)
      ? item.offlineParagraphs.slice(0, 25).map((p) => String(p).slice(0, 600))
      : [];

    await setDoc(ref, {
      id: item.id,
      category: item.category || "anime",
      sourceName: item.sourceName || "RSS 情報",
      title: item.title || "無標題",
      link: item.link || "#",
      summary: item.summary || "",
      pubDate: item.pubDate || Date.now(),
      tags: Array.isArray(item.tags) ? item.tags : [],
      savedAt: item.savedAt || Date.now(),
      offlineParagraphs: compactParagraphs,
      updatedAt: Date.now()
    }, { merge: true });
  }

  // 從 Google 雲端移除單筆「我的最愛」
  async removeFavoriteItem(articleId) {
    if (!this.user || !this.db || !articleId) return;
    const docId = this.toSafeDocId(articleId);
    const ref = doc(this.db, "users", this.user.uid, "favorites", docId);
    await deleteDoc(ref);
  }

  // 從 Google 雲端讀取所有「我的最愛」
  async fetchAllFavorites() {
    if (!this.user || !this.db) return [];
    const colRef = collection(this.db, "users", this.user.uid, "favorites");
    const snap = await getDocs(colRef);
    const list = [];
    snap.forEach((d) => {
      const data = d.data();
      if (data && data.id) {
        list.push(data);
      }
    });
    return list.sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0));
  }

  // 同步自訂 RSS 訂閱來源清單
  async syncSources(sources) {
    if (!this.user || !this.db || !Array.isArray(sources)) return;
    const ref = doc(this.db, "users", this.user.uid, "settings", "rssSources");
    await setDoc(ref, {
      sources,
      updatedAt: Date.now()
    });
  }

  async fetchSources() {
    if (!this.user || !this.db) return null;
    const ref = doc(this.db, "users", this.user.uid, "settings", "rssSources");
    const snap = await getDoc(ref);
    if (!snap.exists()) return null;
    const data = snap.data();
    return Array.isArray(data?.sources) ? data.sources : null;
  }
}

window.cloudSync = new GoogleCloudSyncService();
