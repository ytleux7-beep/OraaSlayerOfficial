// ==========================
// 🔥 Firebase Core SDK
// ==========================
import { initializeApp } from "https://www.gstatic.com/firebasejs/12.4.0/firebase-app.js";
import { getAnalytics, logEvent } from "https://www.gstatic.com/firebasejs/12.4.0/firebase-analytics.js";

// ==========================
// 👑 Firebase Authentication SDK
// ==========================
import {
  getAuth,
  onAuthStateChanged,
  signOut,
  signInWithPopup,
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile
} from "https://www.gstatic.com/firebasejs/12.4.0/firebase-auth.js";

// ==========================
// 📦 Firebase Firestore SDK
// ==========================
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  addDoc,
  getDocs,
  query,
  where,
  orderBy,
  limit,
  arrayUnion,
  arrayRemove,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/12.4.0/firebase-firestore.js";


// ==========================
// ⚙️ إعدادات التطبيق (Config)
// ==========================
const firebaseConfig = {
  apiKey: "AIzaSyBDMFcCvthKNkHUrEbgYY1Uc80KTPpS01M",
  authDomain: "oraa-slayer-anime.firebaseapp.com",
  projectId: "oraa-slayer-anime",
  storageBucket: "oraa-slayer-anime.firebasestorage.app",
  messagingSenderId: "426607460785",
  appId: "1:426607460785:web:c8d9844253c9111ad3bd90",
  measurementId: "G-VNHP64HXD5"
};

// ==========================
// 🚀 تهيئة التطبيق (Initialization)
// ==========================
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const analytics = getAnalytics(app);

// ==========================
// 🚀 تصدير الكائنات (Exports)
// ==========================
// تصديرها للاستخدام في ملفات HTML الأخرى
window.firebaseApp = app;
window.firebaseAuth = auth;
window.firebaseDB = db;
window.firebaseAnalytics = analytics;

// تسجيل حدث بدء التطبيق (للمتابعة)
logEvent(analytics, 'app_start', {
  version: '5.6_oraa_combined',
  platform: 'web'
});

console.log("✅ Firebase Modules Loaded Successfully!");
console.log("👑 Auth:", auth);
console.log("📦 DB:", db);