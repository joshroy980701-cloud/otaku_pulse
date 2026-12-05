import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { getFirestore, doc, setDoc, getDoc, deleteDoc, collection, getDocs } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyADmsiPXV8K2pTch5_mO5VUFzYTu_210NM",
  authDomain: "otaku-pulse.firebaseapp.com",
  projectId: "otaku-pulse",
  storageBucket: "otaku-pulse.firebasestorage.app",
  messagingSenderId: "444762943616",
  appId: "1:444762943616:web:0e8e795c7f8e2edf553665",
  measurementId: "G-TWE8V2DN2Y"
};

const isConfigured = Boolean(firebaseConfig.apiKey && !firebaseConfig.apiKey.startsWith("YOUR_"));
let auth = null, db = null, currentUser = null;

if (isConfigured) {
  const app = initializeApp(firebaseConfig);
  auth = getAuth(app);
  db = getFirestore(app);
}

const safeDocId = (raw) => encodeURIComponent(String(raw)).replace(/\./g, "%2E").slice(0, 450);

window.cloudSync = {
  isConfigured,

  init(onChange) {
    if (!auth) return onChange?.(null);
    onAuthStateChanged(auth, (u) => { currentUser = u; onChange?.(u); });
  },

  login() {
    if (!auth) return Promise.reject(new Error("Firebase 尚未設定"));
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });
    return signInWithPopup(auth, provider);
  },

  logout() {
    return auth ? signOut(auth) : Promise.resolve();
  },

  async fetchAllFavorites() {
    if (!db || !currentUser) return [];
    const snap = await getDocs(collection(db, "users", currentUser.uid, "favorites"));
    return snap.docs.map((d) => d.data());
  },

  async syncFavoriteItem(item) {
    if (!db || !currentUser || !item?.id) return;
    await setDoc(doc(db, "users", currentUser.uid, "favorites", safeDocId(item.id)), item, { merge: true });
  },

  async removeFavoriteItem(id) {
    if (!db || !currentUser || !id) return;
    await deleteDoc(doc(db, "users", currentUser.uid, "favorites", safeDocId(id)));
  },

  async fetchUserConfig() {
    if (!db || !currentUser) return null;
    const snap = await getDoc(doc(db, "users", currentUser.uid, "meta", "config"));
    return snap.exists() ? snap.data() : null;
  },

  async syncUserConfig(payload) {
    if (!db || !currentUser) return;
    await setDoc(doc(db, "users", currentUser.uid, "meta", "config"), payload, { merge: true });
  },

  /* 宅宅倒數工具資料同步（共用同一個 Firebase 帳號） */
  async fetchToolData() {
    if (!db || !currentUser) return null;
    const snap = await getDoc(doc(db, "users", currentUser.uid, "meta", "tool"));
    return snap.exists() ? snap.data() : null;
  },

  async syncToolData(payload) {
    if (!db || !currentUser || !payload) return;
    await setDoc(doc(db, "users", currentUser.uid, "meta", "tool"), payload);
  },

  async fetchSources() {
    const cfg = await this.fetchUserConfig();
    return cfg?.sources || [];
  },

  async syncSources(sources) {
    await this.syncUserConfig({ sources, sourceMeta: { updatedAt: Date.now() } });
  }
};
