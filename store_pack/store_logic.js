/**
 * 🛒 AEGIS CRYSTAL SHOP - ULTIMATE EDITION v3.0
 * كود متكامل: إدارة المستخدم، المتجر، المؤثرات، والعمليات الحسابية
 */

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import {
    getFirestore, collection, onSnapshot, doc, updateDoc,
    getDoc, addDoc, query, where, orderBy, increment, arrayUnion, serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";

// 1. إعدادات Firebase
const firebaseConfig = {
    apiKey: "AIzaSyBDMFcCvthKNkHUrEbgYY1Uc80KTPpS01M",
    authDomain: "oraa-slayer-anime.firebaseapp.com",
    projectId: "oraa-slayer-anime",
    storageBucket: "oraa-slayer-anime.firebasestorage.app",
    appId: "1:426607460785:web:c8d9844253c9111ad3bd90"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);

// 🌟 إدارة حالة المتجر (State Management)
const StoreState = {
    user: null,
    userData: null,
    items: [],
    currentCategory: 'all',
    searchQuery: '',
    audioEnabled: true,
    wishlist: JSON.parse(localStorage.getItem('wishlist') || '[]')
};

// 🎵 محرك الصوت (Audio Engine) لزيادة التفاعل
class AudioEngine {
    constructor() {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    }
    play(type) {
        if (!StoreState.audioEnabled) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.connect(gain);
        gain.connect(this.ctx.destination);

        if (type === 'success') { osc.frequency.setValueAtTime(880, this.ctx.currentTime); gain.gain.setTargetAtTime(0.1, this.ctx.currentTime, 0.1); }
        else if (type === 'error') { osc.frequency.setValueAtTime(220, this.ctx.currentTime); gain.gain.setTargetAtTime(0.1, this.ctx.currentTime, 0.1); }
        else { osc.frequency.setValueAtTime(440, this.ctx.currentTime); gain.gain.setTargetAtTime(0.05, this.ctx.currentTime, 0.05); }

        osc.start();
        osc.stop(this.ctx.currentTime + 0.1);
    }
}
const audio = new AudioEngine();

// ✨ نظام التنبيهات (Toast System)
const Toast = {
    show(msg, type = 'info') {
        Swal.fire({
            title: msg,
            icon: type,
            toast: true,
            position: 'top-start',
            showConfirmButton: false,
            timer: 3000,
            background: '#1a1c23',
            color: '#fff'
        });
    }
};

// 🛠️ وظائف المساعدة لربط البيانات
const getPathInfo = (item) => {
    let folder = "../frame_data/";
    let field = "myFrames";
    if (item.type === "banner") { folder = "../banner_data/"; field = "myBanners"; }
    if (item.type === "avatar") { folder = "../anime_img/"; field = "myAvatars"; }

    const fileName = item.file ? item.file.split('/').pop() : '';
    return { fullPath: `${folder}${fileName}`, dbField: field };
};

// 🛒 نظام الشراء المطور
window.handlePurchase = async function (itemId) {
    const item = StoreState.items.find(i => i.id === itemId);
    const { fullPath, dbField } = getPathInfo(item);

    // التحقق من الملكية
    const isOwned = (StoreState.userData[dbField] || []).includes(fullPath);
    if (isOwned) return Toast.show('أنت تملك هذا العنصر بالفعل!', 'warning');

    const result = await Swal.fire({
        title: 'تأكيد الشراء',
        text: `هل تريد شراء ${item.name} مقابل ${item.price} عملة؟`,
        icon: 'question',
        showCancelButton: true,
        confirmButtonText: 'شراء الآن',
        cancelButtonText: 'إلغاء',
        background: '#1a1c23',
        color: '#fff',
        confirmButtonColor: '#3b82f6'
    });

    if (result.isConfirmed) {
        if (StoreState.userData.coins < item.price) {
            audio.play('error');
            return Toast.show('رصيدك غير كافٍ!', 'error');
        }

        try {
            const userRef = doc(db, "users", StoreState.user.uid);
            await updateDoc(userRef, {
                coins: increment(-item.price),
                [dbField]: arrayUnion(fullPath)
            });

            audio.play('success');
            Toast.show('تمت عملية الشراء بنجاح!', 'success');

            // تسجيل العملية في السجلات
            await addDoc(collection(db, "logs_purchases"), {
                uid: StoreState.user.uid,
                itemName: item.name,
                price: item.price,
                date: serverTimestamp()
            });

        } catch (err) {
            console.error(err);
            Toast.show('فشل في معالجة العملية', 'error');
        }
    }
};

// 🎨 رندر العناصر (UI Rendering)
window.renderStore = () => {
    const grid = document.getElementById('shopGrid');
    if (!grid) return;
    grid.innerHTML = "";

    const filtered = StoreState.items.filter(item => {
        const matchesCat = StoreState.currentCategory === 'all' || item.type === StoreState.currentCategory;
        const matchesSearch = item.name.toLowerCase().includes(StoreState.searchQuery.toLowerCase());
        return matchesCat && matchesSearch;
    });

    filtered.forEach(item => {
        const { fullPath, dbField } = getPathInfo(item);
        const isOwned = (StoreState.userData?.[dbField] || []).includes(fullPath);

        const card = document.createElement('div');
        card.className = `item-card ${item.rarity || 'common'}`;
        card.innerHTML = `
            <div class="rarity-tag">${item.rarity || 'أساسي'}</div>
            <div class="image-container">
                ${item.type === 'frame' ? `
                    <div class="frame-preview">
                        <img src="avts.jpg" class="avatar-bg">
                        <img src="${fullPath}" class="frame-overlay">
                    </div>
                ` : `<img src="${fullPath}" class="item-img">`}
            </div>
            <div class="item-info">
                <h3>${item.name}</h3>
                <div class="price-tag ${isOwned ? 'owned' : ''}">
                    ${isOwned ? 'مملوك' : `${item.price} <i class="fas fa-coins"></i>`}
                </div>
                <button class="buy-btn" ${isOwned ? 'disabled' : ''} onclick="handlePurchase('${item.id}')">
                    ${isOwned ? '<i class="fas fa-check"></i>' : '<i class="fas fa-shopping-cart"></i> شراء'}
                </button>
            </div>
        `;
        grid.appendChild(card);
    });
};

// 🔍 التحكم في الفئات
window.setCategory = (cat, btn) => {
    StoreState.currentCategory = cat;
    document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
    if (btn) btn.classList.add('active');
    audio.play('click');
    renderStore();
};

// 🔐 إدارة جلسة المستخدم وتحميل البيانات
onAuthStateChanged(auth, (user) => {
    if (user) {
        StoreState.user = user;
        // الاستماع لبيانات المستخدم (الرصيد والممتلكات)
        onSnapshot(doc(db, "users", user.uid), (snap) => {
            if (snap.exists()) {
                StoreState.userData = snap.data();
                const balanceEl = document.getElementById('userBalance');
                if (balanceEl) balanceEl.innerText = (StoreState.userData.coins || 0).toLocaleString();
                renderStore();
            }
        });

        // الاستماع لمنتجات المتجر
        const q = query(collection(db, "store_items"), orderBy("createdAt", "desc"));
        onSnapshot(q, (snap) => {
            StoreState.items = snap.docs.map(d => ({ id: d.id, ...d.data() }));
            renderStore();

            // إخفاء الـ Loader
            const loader = document.getElementById('loader');
            if (loader) {
                loader.style.opacity = '0';
                setTimeout(() => loader.remove(), 500);
            }
        });
    } else {
        window.location.href = "/login.html";
    }
});

// 🎇 إضافة التنسيقات الضرورية ديناميكياً
const injectStyles = () => {
    const style = document.createElement('style');
    style.textContent = `
        .item-card { position: relative; background: #252836; border-radius: 15px; padding: 15px; transition: 0.3s; border: 1px solid #333; }
        .item-card:hover { transform: translateY(-5px); border-color: #3b82f6; }
        .rarity-tag { position: absolute; top: 10px; left: 10px; font-size: 0.7rem; padding: 2px 8px; border-radius: 5px; background: #3b82f6; color: #fff; z-index: 2; }
        .image-container { height: 150px; display: flex; align-items: center; justify-content: center; margin-bottom: 10px; position: relative; }
        .frame-preview { position: relative; width: 100px; height: 100px; }
        .avatar-bg { width: 80%; height: 80%; border-radius: 50%; position: absolute; top: 10%; left: 10%; object-fit: cover; }
        .frame-overlay { width: 100%; height: 100%; position: absolute; z-index: 1; pointer-events: none; }
        .item-img { max-width: 90%; max-height: 90%; object-fit: contain; }
        .item-info h3 { font-size: 1rem; margin-bottom: 10px; color: #fff; }
        .price-tag { color: #fbbf24; font-weight: bold; margin-bottom: 10px; }
        .price-tag.owned { color: #10b981; }
        .buy-btn { width: 100%; background: #3b82f6; border: none; padding: 8px; border-radius: 8px; color: #fff; cursor: pointer; transition: 0.3s; }
        .buy-btn:disabled { background: #374151; cursor: not-allowed; }
        .buy-btn:hover:not(:disabled) { background: #2563eb; }
    `;
    document.head.appendChild(style);
};
injectStyles();
