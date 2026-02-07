// main.js - الإصدار المحسّن والمهيكل (مع إضافة مميزات جديدة)
// =================================================================

// 1. استيراد مكتبات Firebase (الإصدار المتوافق مع المشروع)
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import { getAnalytics, logEvent } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-analytics.js";
import { 
    getAuth, onAuthStateChanged, signOut,
    GoogleAuthProvider, signInWithPopup 
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";
import { 
    getFirestore, doc, getDoc, setDoc, updateDoc, 
    onSnapshot, collection, arrayUnion, arrayRemove,
    serverTimestamp, query, orderBy, limit 
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";
import { 
    getStorage, ref, uploadBytes, getDownloadURL 
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-storage.js";

// ------------------------------------------------------------------
// 2. إعدادات Firebase (بيانات مشروع Oraa Slayer)
// ------------------------------------------------------------------
const firebaseConfig = {
    apiKey: "AIzaSyBDMFcCvthKNkHUrEbgYY1Uc80KTPpS01M",
    authDomain: "oraa-slayer-anime.firebaseapp.com",
    projectId: "oraa-slayer-anime",
    storageBucket: "oraa-slayer-anime.firebasestorage.app",
    messagingSenderId: "426607460785",
    appId: "1:426607460785:web:c8d9844253c9111ad3bd90",
    measurementId: "G-VNHP64HXD5"
};

// تهيئة التطبيق مع معالجة الأخطاء المتقدمة
let app, analytics, auth, db, storage;
try {
    app = initializeApp(firebaseConfig);
    analytics = getAnalytics(app);
    auth = getAuth(app);
    db = getFirestore(app);
    storage = getStorage(app);
    console.log('✅ Firebase initialized successfully for Oraa Slayer');
    
    // تسجيل حدث بدء التطبيق
    if (analytics) {
        logEvent(analytics, 'app_started');
    }
} catch (error) {
    console.error('❌ Firebase initialization error:', error);
    // عرض رسالة للمستخدم
    showNotification('تعذر الاتصال بالسحابة. بعض الميزات قد لا تعمل.', 'error', 5000);
}

// تصدير المتغيرات لتكون متاحة للملفات الأخرى
window.firebaseApp = app;
window.firebaseAuth = auth;
window.firebaseDb = db;
window.firebaseStorage = storage;

// ------------------------------------------------------------------
// 3. طبقة البيانات المتقدمة (Advanced DataLayer)
// ------------------------------------------------------------------
class AdvancedDataLayer {
    constructor(auth, firestore, storage) {
        this.auth = auth;
        this.firestore = firestore;
        this.storage = storage;
        this.userDocRef = null;
        this.listeners = new Map();
        this.cache = new Map();
        this.offlineQueue = [];
        this.isOnline = navigator.onLine;
        
        // مراقبة حالة الاتصال
        window.addEventListener('online', () => this.handleOnline());
        window.addEventListener('offline', () => this.handleOffline());
        
        this.init();
    }
    
    async init() {
        // الاستماع لتغييرات حالة المصادقة
        this.authListener = onAuthStateChanged(this.auth, async (user) => {
            await this.handleAuthChange(user);
        });
    }
    
    async handleAuthChange(user) {
        this.userDocRef = user ? doc(this.firestore, "users", user.uid) : null;
        
        if (user) {
            try {
                // إنشاء وثيقة المستخدم إذا لم تكن موجودة
                await this.ensureUserDocument(user);
                
                // تشغيل المزامنات المختلفة
                await Promise.allSettled([
                    this.syncUserSettings(),
                    this.setupFavoritesListener(),
                    this.setupProgressListener(),
                    this.setupNotificationsListener()
                ]);
                
                console.log('👤 User data synced successfully');
                this.trackEvent('user_login', { method: 'firebase' });
                
            } catch (error) {
                console.error('❌ Error syncing user data:', error);
                this.showToast('حدث خطأ في مزامنة البيانات', 'error');
            }
        } else {
            this.cleanupAllListeners();
            this.clearUserCache();
            updateFavoritesCount(0);
        }
        
        // تحديث واجهة المستخدم
        updateUIForUser(user);
    }
    
    async ensureUserDocument(user) {
        if (!this.userDocRef) return;
        
        const userDoc = await getDoc(this.userDocRef);
        if (!userDoc.exists()) {
            await setDoc(this.userDocRef, {
                uid: user.uid,
                name: user.displayName || 'مستخدم جديد',
                email: user.email,
                photoURL: user.photoURL || 'https://i.ibb.co/YRShYmn/avatar.png',
                role: 'user',
                isVerified: false,
                createdAt: serverTimestamp(),
                lastLogin: serverTimestamp(),
                settings: {
                    premiumDarkToggle: false,
                    smartStreamToggle: true,
                    autoQualityToggle: true,
                    episodeNotificationsToggle: true,
                    dataSaverToggle: false,
                    language: 'ar',
                    autoplay: true
                },
                stats: {
                    totalWatchTime: 0,
                    animeWatched: 0,
                    episodesWatched: 0
                },
                preferences: {
                    genres: [],
                    favoriteStudios: [],
                    excludedGenres: []
                },
                achievements: [],
                frames: ['default'],
                currentFrame: 'default',
                balance: 0,
                xp: 0,
                level: 1
            });
            
            this.trackEvent('user_created');
        } else {
            // تحديث آخر دخول
            await updateDoc(this.userDocRef, {
                lastLogin: serverTimestamp()
            });
        }
    }
    
    // مزامنة إعدادات المستخدم
    async syncUserSettings() {
        if (!this.userDocRef) return;
        
        try {
            const docSnap = await getDoc(this.userDocRef);
            if (docSnap.exists()) {
                const data = docSnap.data();
                const settings = data.settings || {};
                
                // تطبيق الإعدادات على الواجهة
                Object.entries(settings).forEach(([key, value]) => {
                    this.applySetting(key, value);
                });
                
                // حفظ في الكاش
                this.cache.set('user_settings', settings);
                this.cache.set('user_profile', data);
                
                // تحديث الإحصائيات في الواجهة
                this.updateUserStats(data);
            }
        } catch (error) {
            console.warn("⚠️ Settings sync failed, using cache:", error);
            this.useCachedSettings();
        }
    }
    
    applySetting(key, value) {
        localStorage.setItem(key, value.toString());
        
        // تطبيقات خاصة لكل إعداد
        switch(key) {
            case 'premiumDarkToggle':
                document.body.classList.toggle('premium-dark-mode', value === 'true');
                break;
            case 'language':
                document.documentElement.lang = value;
                break;
            case 'autoplay':
                // يمكن تطبيقه على الفيديوهات
                break;
        }
        
        // تحديث أزرار التبديل
        const toggle = document.getElementById(key);
        if (toggle) {
            toggle.checked = value === 'true';
        }
    }
    
    async saveSetting(key, value) {
        const valueStr = value.toString();
        
        // تحديث فوري محلياً
        this.applySetting(key, valueStr);
        
        if (this.userDocRef) {
            try {
                await updateDoc(this.userDocRef, {
                    [`settings.${key}`]: valueStr,
                    lastUpdated: serverTimestamp()
                });
                
                this.showToast('تم حفظ الإعدادات', 'success');
                this.trackEvent('setting_changed', { setting: key, value: valueStr });
                
            } catch (error) {
                console.error("Failed to save setting:", error);
                
                // إضافة للطابور في حالة عدم الاتصال
                if (!this.isOnline) {
                    this.offlineQueue.push({
                        type: 'update',
                        ref: this.userDocRef,
                        data: { [`settings.${key}`]: valueStr }
                    });
                    this.showToast('تم الحفظ محلياً (أنت غير متصل)', 'info');
                }
            }
        }
    }
    
    // نظام المفضلة المتقدم
    setupFavoritesListener() {
        if (!this.userDocRef) return;
        
        const unsubscribe = onSnapshot(this.userDocRef, (docSnap) => {
            if (docSnap.exists()) {
                const data = docSnap.data();
                const favorites = data.favorites || [];
                
                // تحديث العدادات
                updateFavoritesCount(favorites.length);
                
                // حفظ في التخزين المحلي والكاش
                localStorage.setItem('user_favorites', JSON.stringify(favorites));
                this.cache.set('user_favorites', favorites);
                
                // تحديث الواجهة
                this.updateFavoritesUI(favorites);
                
                // تحديث سجل النشاط
                this.updateActivityLog('favorites_updated', { count: favorites.length });
            }
        }, (error) => {
            console.error("Favorites listener error:", error);
        });
        
        this.listeners.set('favorites', unsubscribe);
    }
    
    updateFavoritesUI(favorites) {
        // استخدام MutationObserver للتأكد من وجود البطاقات
        const observer = new MutationObserver(() => {
            document.querySelectorAll('.anime-card').forEach(card => {
                const animeId = card.dataset.animeId;
                if (animeId) {
                    const isFavorite = favorites.some(fav => fav.id == animeId);
                    card.classList.toggle('favorited', isFavorite);
                    
                    const heartIcon = card.querySelector('.heart-btn i, .favorite-btn i');
                    if (heartIcon) {
                        heartIcon.className = isFavorite ? 
                            'fas fa-heart text-red-500' : 
                            'far fa-heart text-gray-400';
                    }
                }
            });
        });
        
        observer.observe(document.body, { 
            childList: true, 
            subtree: true 
        });
    }
    
    async toggleFavorite(animeData) {
        if (!this.userDocRef) {
            this.showLoginPrompt();
            return null;
        }
        
        try {
            const animeRef = {
                id: animeData.id,
                title: animeData.title?.romaji || animeData.title || 'Unknown',
                image: animeData.coverImage?.large || animeData.image || '',
                type: animeData.type || 'ANIME',
                addedAt: serverTimestamp()
            };
            
            const userDoc = await getDoc(this.userDocRef);
            const currentFavorites = userDoc.exists() ? 
                (userDoc.data().favorites || []) : [];
            
            const isFavorite = currentFavorites.some(fav => fav.id === animeData.id);
            
            if (isFavorite) {
                await updateDoc(this.userDocRef, {
                    favorites: arrayRemove(animeRef)
                });
                
                this.showToast('تم الحذف من المفضلة', 'info');
                this.trackEvent('favorite_removed', { animeId: animeData.id });
                return false;
                
            } else {
                await updateDoc(this.userDocRef, {
                    favorites: arrayUnion(animeRef)
                });
                
                this.showToast('تمت الإضافة للمفضلة', 'success');
                this.trackEvent('favorite_added', { animeId: animeData.id });
                return true;
            }
            
        } catch (error) {
            console.error("Favorite toggle error:", error);
            
            if (error.code === 'permission-denied') {
                this.showToast('ليس لديك صلاحية لتعديل المفضلة', 'error');
            } else {
                this.showToast('حدث خطأ، حاول مرة أخرى', 'error');
            }
            
            return null;
        }
    }
    
    // نظام الإشعارات
    setupNotificationsListener() {
        if (!this.userDocRef) return;
        
        const notificationsRef = collection(this.firestore, 
            `notifications/${this.userDocRef.id}/userNotifications`);
        
        const q = query(notificationsRef, 
            orderBy('createdAt', 'desc'), 
            limit(20));
        
        const unsubscribe = onSnapshot(q, (snapshot) => {
            const notifications = [];
            snapshot.forEach(doc => {
                notifications.push({ id: doc.id, ...doc.data() });
            });
            
            this.cache.set('notifications', notifications);
            this.updateNotificationBadge(notifications.filter(n => !n.read).length);
            
            // إظهار الإشعارات الجديدة
            snapshot.docChanges().forEach(change => {
                if (change.type === 'added' && change.doc.data().showPopup) {
                    this.showNotificationPopup(change.doc.data());
                }
            });
        });
        
        this.listeners.set('notifications', unsubscribe);
    }
    
    // نظام التقدم والإحصائيات
    setupProgressListener() {
        if (!this.userDocRef) return;
        
        const progressRef = doc(this.firestore, "user_progress", this.userDocRef.id);
        
        const unsubscribe = onSnapshot(progressRef, (docSnap) => {
            if (docSnap.exists()) {
                const progress = docSnap.data();
                this.cache.set('user_progress', progress);
                this.updateProgressUI(progress);
            }
        });
        
        this.listeners.set('progress', unsubscribe);
    }
    
    updateProgressUI(progress) {
        // تحديث شريط التقدم في الواجهة
        const progressBar = document.getElementById('levelProgress');
        const levelText = document.getElementById('userLevel');
        const xpText = document.getElementById('userXP');
        
        if (progressBar && progress.currentXP && progress.xpToNextLevel) {
            const percentage = (progress.currentXP / progress.xpToNextLevel) * 100;
            progressBar.style.width = `${Math.min(percentage, 100)}%`;
        }
        
        if (levelText && progress.level) {
            levelText.textContent = progress.level;
        }
        
        if (xpText && progress.currentXP) {
            xpText.textContent = progress.currentXP.toLocaleString();
        }
    }
    
    // نظام التحكم في الصور والأفاتارات
    async uploadAvatar(file) {
        if (!this.userDocRef || !file) return null;
        
        try {
            const storageRef = ref(this.storage, `avatars/${this.userDocRef.id}/${Date.now()}_${file.name}`);
            const snapshot = await uploadBytes(storageRef, file);
            const downloadURL = await getDownloadURL(snapshot.ref);
            
            // تحديث صورة المستخدم
            await updateDoc(this.userDocRef, {
                photoURL: downloadURL,
                lastUpdated: serverTimestamp()
            });
            
            // تحديث auth profile
            await this.auth.currentUser.updateProfile({
                photoURL: downloadURL
            });
            
            this.showToast('تم تحديث الصورة بنجاح', 'success');
            this.trackEvent('avatar_updated');
            
            return downloadURL;
            
        } catch (error) {
            console.error("Avatar upload error:", error);
            this.showToast('فشل تحميل الصورة', 'error');
            return null;
        }
    }
    
    // نظام المزامنة في حالة عدم الاتصال
    handleOnline() {
        this.isOnline = true;
        this.showToast('تم استعادة الاتصال', 'success', 3000);
        
        // معالجة الطابور
        this.processOfflineQueue();
    }
    
    handleOffline() {
        this.isOnline = false;
        this.showToast('أنت غير متصل بالإنترنت', 'warning', 5000);
    }
    
    async processOfflineQueue() {
        while (this.offlineQueue.length > 0) {
            const operation = this.offlineQueue.shift();
            try {
                await updateDoc(operation.ref, operation.data);
                console.log('Offline operation synced:', operation);
            } catch (error) {
                console.error('Failed to sync offline operation:', error);
                this.offlineQueue.unshift(operation);
                break;
            }
        }
    }
    
    // أدوات مساعدة
    showLoginPrompt() {
        const modal = document.getElementById('loginModal');
        if (modal) {
            modal.classList.remove('hidden');
            this.showToast('يجب تسجيل الدخول لاستخدام هذه الميزة', 'warning');
        } else {
            window.location.href = '/auth.html';
        }
    }
    
    showToast(message, type = 'info', duration = 3000) {
        // استخدام نظام الإشعارات الموجود أو إنشاء واحد
        if (window.aniListManager?.showToast) {
            window.aniListManager.showToast(message, type, duration);
        } else {
            this.createToast(message, type, duration);
        }
    }
    
    createToast(message, type, duration) {
        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;
        toast.innerHTML = `
            <div class="toast-content">
                <i class="toast-icon ${this.getToastIcon(type)}"></i>
                <span>${message}</span>
            </div>
            <button class="toast-close">&times;</button>
        `;
        
        document.body.appendChild(toast);
        
        setTimeout(() => toast.classList.add('show'), 10);
        
        // إغلاق التوست
        const closeBtn = toast.querySelector('.toast-close');
        closeBtn.addEventListener('click', () => this.removeToast(toast));
        
        setTimeout(() => this.removeToast(toast), duration);
    }
    
    getToastIcon(type) {
        const icons = {
            success: 'fas fa-check-circle',
            error: 'fas fa-exclamation-circle',
            warning: 'fas fa-exclamation-triangle',
            info: 'fas fa-info-circle'
        };
        return icons[type] || icons.info;
    }
    
    removeToast(toast) {
        toast.classList.remove('show');
        setTimeout(() => toast.remove(), 300);
    }
    
    showNotificationPopup(notification) {
        if (Notification.permission === 'granted') {
            new Notification(notification.title || 'إشعار جديد', {
                body: notification.message,
                icon: notification.image || 'https://i.ibb.co/L5h92d1/user-avatar.png'
            });
        }
    }
    
    trackEvent(eventName, params = {}) {
        if (analytics) {
            logEvent(analytics, eventName, params);
        }
    }
    
    updateActivityLog(action, details = {}) {
        if (!this.userDocRef) return;
        
        const activity = {
            action,
            details,
            timestamp: serverTimestamp(),
            userAgent: navigator.userAgent,
            platform: navigator.platform
        };
        
        // إضافة للسجل المحلي أولاً
        const activities = JSON.parse(localStorage.getItem('user_activities') || '[]');
        activities.unshift({ ...activity, timestamp: new Date().toISOString() });
        localStorage.setItem('user_activities', JSON.stringify(activities.slice(0, 50)));
        
        // ثم رفع للسحابة إذا كان متصلاً
        if (this.isOnline) {
            updateDoc(this.userDocRef, {
                recentActivity: arrayUnion(activity)
            }).catch(console.error);
        }
    }
    
    cleanupAllListeners() {
        this.listeners.forEach(unsubscribe => unsubscribe());
        this.listeners.clear();
    }
    
    clearUserCache() {
        ['user_settings', 'user_profile', 'user_favorites', 'notifications'].forEach(key => {
            this.cache.delete(key);
        });
        
        localStorage.removeItem('user_favorites');
        localStorage.removeItem('user_activities');
    }
    
    useCachedSettings() {
        const cachedSettings = localStorage.getItem('premiumDarkToggle');
        if (cachedSettings !== null) {
            document.body.classList.toggle('premium-dark-mode', cachedSettings === 'true');
        }
    }
    
    updateUserStats(data) {
        // تحديث الإحصائيات في الواجهة إذا كانت موجودة
        const statsElements = {
            totalWatchTime: document.getElementById('totalWatchTime'),
            animeWatched: document.getElementById('animeWatched'),
            episodesWatched: document.getElementById('episodesWatched')
        };
        
        Object.entries(statsElements).forEach(([key, element]) => {
            if (element && data.stats?.[key]) {
                element.textContent = this.formatStat(data.stats[key], key);
            }
        });
    }
    
    formatStat(value, type) {
        switch(type) {
            case 'totalWatchTime':
                const hours = Math.floor(value / 60);
                return `${hours} ساعة`;
            default:
                return value.toLocaleString();
        }
    }
    
    updateNotificationBadge(count) {
        const badge = document.getElementById('notificationBadge');
        if (badge) {
            badge.textContent = count > 99 ? '99+' : count;
            badge.classList.toggle('hidden', count === 0);
        }
    }
}

// إنشاء نسخة من الـ DataLayer المتقدم
const advancedDataLayer = new AdvancedDataLayer(auth, db, storage);
window.oraaDataLayer = advancedDataLayer;

// ------------------------------------------------------------------
// 4. دوال مساعدة محسنة (Enhanced Helpers)
// ------------------------------------------------------------------

function updateFavoritesCount(count) {
    const elements = [
        document.getElementById('favoritesCount'),
        document.getElementById('favoritesCountMobile'),
        document.querySelector('.favorites-count')
    ];
    
    elements.forEach(el => {
        if (el) {
            el.textContent = count;
            el.classList.add('pulse-animation');
            setTimeout(() => el.classList.remove('pulse-animation'), 600);
        }
    });
}

function updateUIForUser(user) {
    const elements = {
        name: ['profileName', 'headerName', 'userNameDisplay'],
        email: ['userEmail', 'userEmailDisplay'],
        avatar: ['headerProfile', 'profileAvatar', 'sidebarAvatar']
    };
    
    if (user) {
        // تحديث جميع العناصر المتعلقة بالاسم
        elements.name.forEach(id => {
            const el = document.getElementById(id);
            if (el) el.textContent = user.displayName || 'مستخدم';
        });
        
        // تحديث البريد الإلكتروني
        elements.email.forEach(id => {
            const el = document.getElementById(id);
            if (el) el.textContent = user.email;
        });
        
        // تحديث الصور
        elements.avatar.forEach(id => {
            const el = document.getElementById(id);
            if (el) el.src = user.photoURL || 'https://i.ibb.co/L5h92d1/user-avatar.png';
        });
        
        // التحكم في عرض أزرار الدخول/الخروج
        document.querySelectorAll('.login-btn').forEach(btn => btn.style.display = 'none');
        document.querySelectorAll('.logout-btn').forEach(btn => btn.style.display = 'block');
        document.querySelectorAll('.user-only').forEach(el => el.style.display = 'block');
        
    } else {
        // حالة الزائر
        elements.name.forEach(id => {
            const el = document.getElementById(id);
            if (el) el.textContent = 'زائر';
        });
        
        elements.email.forEach(id => {
            const el = document.getElementById(id);
            if (el) el.textContent = 'سجل الدخول للوصول الكامل';
        });
        
        elements.avatar.forEach(id => {
            const el = document.getElementById(id);
            if (el) el.src = 'https://i.ibb.co/YRShYmn/avatar.png';
        });
        
        document.querySelectorAll('.login-btn').forEach(btn => btn.style.display = 'block');
        document.querySelectorAll('.logout-btn').forEach(btn => btn.style.display = 'none');
        document.querySelectorAll('.user-only').forEach(el => el.style.display = 'none');
    }
}

function debounce(func, wait, immediate = false) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            timeout = null;
            if (!immediate) func.apply(this, args);
        };
        
        const callNow = immediate && !timeout;
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
        
        if (callNow) func.apply(this, args);
    };
}

function throttle(func, limit) {
    let inThrottle;
    return function(...args) {
        if (!inThrottle) {
            func.apply(this, args);
            inThrottle = true;
            setTimeout(() => inThrottle = false, limit);
        }
    };
}

// ------------------------------------------------------------------
// 5. تهيئة الصفحة والأحداث (Initialization)
// ------------------------------------------------------------------

document.addEventListener('DOMContentLoaded', () => {
    console.log('🚀 Main.js loaded with advanced features');
    
    // تسجيل حدث تحميل الصفحة
    if (advancedDataLayer) {
        advancedDataLayer.trackEvent('page_view', {
            page_title: document.title,
            page_location: window.location.href
        });
    }
    
    // إعداد أنظمة الواجهة
    setupSearchSystem();
    setupSettingsPanel();
    setupUserInterface();
    setupEventListeners();
    setupPerformanceMonitoring();
});

function setupSearchSystem() {
    const searchInput = document.getElementById('search');
    if (!searchInput) return;
    
    const performSearch = debounce((query) => {
        if (!query.trim()) {
            // عرض آخر الأنميات أو التوصيات
            return;
        }
        
        // تسجيل بحث
        if (advancedDataLayer) {
            advancedDataLayer.trackEvent('search', { query });
        }
        
        // البحث عبر نظام الأنمي
        if (window.aniListManager?.searchAnime) {
            window.aniListManager.searchAnime(query);
        }
    }, 500);
    
    searchInput.addEventListener('input', (e) => {
        const query = e.target.value.trim();
        performSearch(query);
    });
    
    // بحث بالضغط على Enter
    searchInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            performSearch(searchInput.value.trim());
        }
    });
}

function setupSettingsPanel() {
    const settings = {
        premiumDarkToggle: () => {
            document.body.classList.toggle('premium-dark-mode');
            localStorage.setItem('darkMode', document.body.classList.contains('premium-dark-mode'));
        },
        // يمكن إضافة المزيد من الإعدادات هنا
    };
    
    // ربط الأزرار مع دوالها
    Object.keys(settings).forEach(id => {
        const toggle = document.getElementById(id);
        if (toggle) {
            toggle.addEventListener('change', (e) => {
                if (advancedDataLayer) {
                    advancedDataLayer.saveSetting(id, e.target.checked);
                } else {
                    settings[id]();
                }
            });
        }
    });
}

function setupUserInterface() {
    // القائمة المنسدلة للمستخدم
    setupDropdown('userInfo', 'userMenu');
    setupDropdown('notificationBell', 'notificationMenu');
    setupDropdown('settingsButton', 'settingsMenu');
    
    // أزرار الشريط الجانبي
    const sidebarToggle = document.getElementById('sidebarToggle');
    const sidebarClose = document.getElementById('sidebarClose');
    const sidebarOverlay = document.getElementById('sidebarOverlay');
    
    if (sidebarToggle) {
        sidebarToggle.addEventListener('click', toggleSidebar);
    }
    
    if (sidebarClose) {
        sidebarClose.addEventListener('click', toggleSidebar);
    }
    
    if (sidebarOverlay) {
        sidebarOverlay.addEventListener('click', toggleSidebar);
    }
    
    // زر رفع الصورة
    const avatarUpload = document.getElementById('avatarUpload');
    if (avatarUpload) {
        avatarUpload.addEventListener('change', async (e) => {
            if (e.target.files[0] && advancedDataLayer) {
                await advancedDataLayer.uploadAvatar(e.target.files[0]);
            }
        });
    }
}

function setupDropdown(triggerId, menuId) {
    const trigger = document.getElementById(triggerId);
    const menu = document.getElementById(menuId);
    
    if (trigger && menu) {
        trigger.addEventListener('click', (e) => {
            e.stopPropagation();
            menu.classList.toggle('show');
            
            // إغلاق باقي القوائم
            document.querySelectorAll('.dropdown-menu.show').forEach(otherMenu => {
                if (otherMenu !== menu) {
                    otherMenu.classList.remove('show');
                }
            });
        });
    }
    
    // إغلاق القوائم عند النقر خارجها
    document.addEventListener('click', () => {
        if (menu) menu.classList.remove('show');
    });
}

function toggleSidebar() {
    const sidebar = document.getElementById('mainSidebar');
    const overlay = document.getElementById('sidebarOverlay');
    
    if (sidebar) {
        sidebar.classList.toggle('active');
        document.body.classList.toggle('sidebar-open');
        
        if (overlay) {
            overlay.classList.toggle('active');
        }
    }
}

function setupEventListeners() {
    // تسجيل الخروج
    const logoutButtons = document.querySelectorAll('.logout-btn');
    logoutButtons.forEach(btn => {
        btn.addEventListener('click', async (e) => {
            e.preventDefault();
            
            try {
                await signOut(auth);
                window.location.href = '/';
            } catch (error) {
                console.error('Logout error:', error);
                alert('حدث خطأ أثناء تسجيل الخروج');
            }
        });
    });
    
    // تحميل الصفحة التالية عند الوصول للأسفل
    window.addEventListener('scroll', throttle(() => {
        const scrollPosition = window.scrollY + window.innerHeight;
        const pageHeight = document.documentElement.scrollHeight;
        
        if (scrollPosition >= pageHeight - 100) {
            loadMoreContent();
        }
    }, 1000));
}

function setupPerformanceMonitoring() {
    // مراقبة أداء التطبيق
    if ('performance' in window) {
        const perfObserver = new PerformanceObserver((list) => {
            for (const entry of list.getEntries()) {
                if (entry.duration > 1000) {
                    console.warn(`⚠️ Slow operation detected: ${entry.name} took ${entry.duration}ms`);
                }
            }
        });
        
        perfObserver.observe({ entryTypes: ['measure', 'longtask'] });
    }
}

function loadMoreContent() {
    if (window.aniListManager?.loadMoreAnime && !window.isLoadingMore) {
        window.isLoadingMore = true;
        window.aniListManager.loadMoreAnime().finally(() => {
            window.isLoadingMore = false;
        });
    }
}

// ------------------------------------------------------------------
// 6. أنماط CSS الديناميكية
// ------------------------------------------------------------------
const dynamicStyles = `
    .pulse-animation {
        animation: pulse 0.6s ease-in-out;
    }
    
    @keyframes pulse {
        0% { transform: scale(1); }
        50% { transform: scale(1.1); }
        100% { transform: scale(1); }
    }
    
    .premium-dark-mode {
        background: #0f172a;
        color: #e2e8f0;
    }
    
    .premium-dark-mode .card {
        background: #1e293b;
        border-color: #334155;
    }
    
    .sidebar-open {
        overflow: hidden;
    }
    
    .toast {
        position: fixed;
        bottom: 20px;
        right: 20px;
        background: white;
        padding: 1rem 1.5rem;
        border-radius: 8px;
        box-shadow: 0 4px 12px rgba(0,0,0,0.15);
        display: flex;
        align-items: center;
        justify-content: space-between;
        min-width: 300px;
        max-width: 400px;
        transform: translateY(100px);
        opacity: 0;
        transition: all 0.3s ease;
        z-index: 9999;
    }
    
    .toast.show {
        transform: translateY(0);
        opacity: 1;
    }
    
    .toast-success { border-right: 4px solid #10b981; }
    .toast-error { border-right: 4px solid #ef4444; }
    .toast-warning { border-right: 4px solid #f59e0b; }
    .toast-info { border-right: 4px solid #3b82f6; }
    
    .toast-icon {
        margin-left: 10px;
        font-size: 1.2rem;
    }
    
    .toast-success .toast-icon { color: #10b981; }
    .toast-error .toast-icon { color: #ef4444; }
    .toast-warning .toast-icon { color: #f59e0b; }
    .toast-info .toast-icon { color: #3b82f6; }
    
    .toast-close {
        background: none;
        border: none;
        font-size: 1.5rem;
        cursor: pointer;
        color: #6b7280;
        margin-right: -5px;
    }
`;

// إضافة الأنماط الديناميكية للصفحة
const styleSheet = document.createElement('style');
styleSheet.textContent = dynamicStyles;
document.head.appendChild(styleSheet);

// ------------------------------------------------------------------
// 7. تصدير الدوال المهمة
// ------------------------------------------------------------------
window.updateUIForUser = updateUIForUser;
window.toggleSidebar = toggleSidebar;
window.debounce = debounce;
window.throttle = throttle;

console.log('🎉 Advanced Main.js setup completed!');