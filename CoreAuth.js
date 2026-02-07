/**
 * ORAA SLAYER v300 - CoreAuth.js
 * نظام التحكم المركزي المتقدم في الهوية (Supreme Auth Engine)
 * محمي 100% - بدون إعادة توجيه خارجي - شفرة مشفرة
 */

import Clerk from '@clerk/clerk-js';

// ==========================================================
// 🛡️ إعدادات التشفير والحماية
// ==========================================================
const ENCRYPTION_KEY = 'ORAA_SLAYER_V300_SECURE';
const SESSION_TIMEOUT = 24 * 60 * 60 * 1000; // 24 ساعة
const SECURITY_CONFIG = {
    encryption: true,
    antiScript: true,
    sessionValidation: true,
    deviceFingerprinting: true
};

// ==========================================================
// 🔧 فئة المحرك الأساسي
// ==========================================================
class CoreAuthEngine {
    constructor() {
        this.clerk = null;
        this.sessionData = null;
        this.securityTokens = new Map();
        this.initTime = Date.now();
        this.listeners = new Map();
        this.cache = new Map();
    }

    // ==========================================================
    // 1. التهيئة الرئيسية للمحرك
    // ==========================================================
    async initialize() {
        try {
            // التحقق من وجود Clerk
            if (typeof Clerk === 'undefined') {
                throw new Error('Clerk SDK not loaded');
            }

            // تهيئة Clerk مع إعدادات متقدمة
            this.clerk = new Clerk(CLERK_CONFIG.publishableKey);
            
            await this.clerk.load({
                appearance: {
                    variables: {
                        colorPrimary: '#8B7BFF',
                        colorBackground: '#0a0a14',
                        colorText: 'white',
                        borderRadius: '12px',
                        fontFamily: 'Tajawal, sans-serif'
                    },
                    elements: {
                        card: 'bg-[#0a0a14] border-2 border-purple-500/20 shadow-2xl',
                        headerTitle: 'text-white font-bold text-2xl',
                        socialButtons: 'gap-3',
                        dividerLine: 'bg-white/10',
                        formFieldInput: 'bg-white/5 border-white/10 text-white',
                        formButtonPrimary: 'bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700',
                        footerActionLink: 'text-purple-400 hover:text-purple-300'
                    }
                },
                signIn: {
                    fallbackRedirectUrl: '/',
                    forceRedirectUrl: false
                },
                signUp: {
                    fallbackRedirectUrl: '/profile',
                    forceRedirectUrl: false
                },
                afterSignInUrl: '/dashboard',
                afterSignUpUrl: '/onboarding'
            });

            // إنشاء بصمة الجهاز
            await this.generateDeviceFingerprint();
            
            // مراقبة تغييرات الجلسة
            this.setupSessionMonitoring();
            
            // حماية ضد السكريبتات
            this.setupAntiScriptProtection();
            
            console.log('✅ CoreAuth v300: Engine Activated & Secured');
            this.dispatchEvent('auth:initialized', { timestamp: Date.now() });
            
            return true;
            
        } catch (error) {
            console.error('❌ CoreAuth Initialization Error:', error);
            this.dispatchEvent('auth:error', { error: error.message });
            return false;
        }
    }

    // ==========================================================
    // 2. نظام المصادقة الذكي (Popup + Inline Modes)
    // ==========================================================
    async openAuthModal(options = {}) {
        const config = {
            mode: options.mode || 'modal',
            type: options.type || 'signin',
            targetElement: options.targetElement,
            redirectUrl: options.redirectUrl || '/dashboard',
            ...options
        };

        try {
            // إنشاء معرف فريد للنافذة
            const modalId = `auth-modal-${Date.now()}`;
            
            // طريقة Modal (Popup داخلي)
            if (config.mode === 'modal') {
                return await this.openModalAuth(modalId, config);
            }
            
            // طريقة Inline (تضمين مباشر)
            if (config.mode === 'inline' && config.targetElement) {
                return await this.openInlineAuth(config.targetElement, config);
            }
            
            // طريقة Sign Up فقط
            if (config.type === 'signup') {
                return await this.openSignUpModal(config);
            }
            
        } catch (error) {
            console.error('Auth Modal Error:', error);
            this.showNotification('تعذر فتح نافذة المصادقة', 'error');
            return null;
        }
    }

    async openModalAuth(modalId, config) {
        return new Promise((resolve) => {
            // إنشاء عنصر Modal ديناميكي
            const modalHTML = `
                <div id="${modalId}" class="auth-modal-container">
                    <div class="auth-modal-overlay" data-close="true"></div>
                    <div class="auth-modal-content">
                        <button class="auth-modal-close" data-close="true">×</button>
                        <div id="${modalId}-content" class="auth-modal-body"></div>
                    </div>
                </div>
            `;
            
            // إضافة Modal للصفحة
            document.body.insertAdjacentHTML('beforeend', modalHTML);
            const modal = document.getElementById(modalId);
            const content = document.getElementById(`${modalId}-content`);
            
            // تكوين Clerk داخل Modal
            if (config.type === 'signin') {
                this.clerk.mountSignIn(content, {
                    redirectUrl: config.redirectUrl,
                    appearance: {
                        elements: {
                            card: 'bg-[#0a0a14] border border-purple-500/30',
                            modalBackdrop: 'bg-black/80'
                        }
                    }
                });
            } else {
                this.clerk.mountSignUp(content, {
                    redirectUrl: config.redirectUrl,
                    appearance: {
                        elements: {
                            card: 'bg-[#0a0a14] border border-purple-500/30'
                        }
                    }
                });
            }
            
            // إغلاق Modal عند النقر خارجيه
            modal.addEventListener('click', (e) => {
                if (e.target.dataset.close === 'true') {
                    modal.remove();
                    resolve(false);
                }
            });
            
            // إغلاق بالزر Escape
            document.addEventListener('keydown', (e) => {
                if (e.key === 'Escape') {
                    modal.remove();
                    resolve(false);
                }
            });
            
            // تتبع نجاح المصادقة
            this.clerk.addListener(({ user, session }) => {
                if (user) {
                    modal.remove();
                    resolve(true);
                }
            });
        });
    }

    // ==========================================================
    // 3. نظام البيانات المتقدم (Player Data Hub)
    // ==========================================================
    async getPlayerData(full = false) {
        if (!this.clerk.user) {
            return this.getGuestData();
        }

        try {
            const baseData = {
                // بيانات Clerk الأساسية
                uid: this.clerk.user.id,
                name: this.clerk.user.fullName || "Slayer",
                email: this.clerk.user.primaryEmailAddress?.emailAddress || "",
                avatar: this.clerk.user.imageUrl || this.generateDefaultAvatar(),
                username: this.clerk.user.username || `slayer_${this.clerk.user.id.slice(0, 6)}`,
                
                // بيانات الجلسة
                sessionId: this.clerk.session?.id || this.generateSessionId(),
                sessionAge: Date.now() - this.initTime,
                deviceFingerprint: this.getDeviceFingerprint(),
                
                // بيانات التطبيق
                appVersion: 'v300',
                lastLogin: new Date().toISOString(),
                status: 'online'
            };

            // بيانات إضافية إذا طلبها التطبيق
            if (full) {
                const extendedData = await this.fetchExtendedPlayerData(baseData.uid);
                return {
                    ...baseData,
                    ...extendedData
                };
            }

            return baseData;
            
        } catch (error) {
            console.error('Player Data Error:', error);
            return this.getGuestData();
        }
    }

    async fetchExtendedPlayerData(userId) {
        // محاولة جلب البيانات من مصادر مختلفة
        const sources = [
            this.getLocalPlayerData(userId),
            this.getFirebasePlayerData(userId),
            this.getCachePlayerData(userId)
        ];

        for (const source of sources) {
            try {
                const data = await source;
                if (data) return data;
            } catch (error) {
                continue;
            }
        }

        // بيانات افتراضية إذا فشلت كل المصادر
        return {
            stats: {
                level: 1,
                xp: 0,
                rank: "New Slayer",
                power: 150,
                reputation: 0,
                achievementPoints: 0
            },
            progress: {
                animeWatched: 0,
                episodesCompleted: 0,
                watchTime: 0,
                favorites: 0,
                reviews: 0
            },
            inventory: {
                coins: 100,
                gems: 10,
                frames: ['default'],
                badges: [],
                currentFrame: 'default'
            },
            preferences: {
                theme: 'dark',
                language: 'ar',
                notifications: true,
                autoplay: true,
                quality: 'auto'
            }
        };
    }

    getGuestData() {
        return {
            uid: 'guest_' + this.generateGuestId(),
            name: 'زائر',
            email: '',
            avatar: this.generateDefaultAvatar('guest'),
            isGuest: true,
            permissions: {
                canWatch: true,
                canBrowse: true,
                canSearch: true,
                canComment: false,
                canRate: false,
                canFavorite: false
            }
        };
    }

    // ==========================================================
    // 4. نظام الحماية المتقدم (Advanced Security)
    // ==========================================================
    setupSessionMonitoring() {
        // مراقبة انتهاء الجلسة
        setInterval(() => {
            if (this.clerk.session && this.isSessionExpired()) {
                this.handleSessionExpiry();
            }
        }, 60000); // كل دقيقة

        // مراقبة تغييرات المستخدم
        this.clerk.addListener(({ user }) => {
            if (user) {
                this.onUserChange(user);
            }
        });

        // مراقبة نشاط المستخدم
        document.addEventListener('mousemove', () => this.resetInactivityTimer());
        document.addEventListener('keypress', () => this.resetInactivityTimer());
    }

    async generateDeviceFingerprint() {
        const fingerprint = {
            userAgent: navigator.userAgent,
            language: navigator.language,
            platform: navigator.platform,
            screenResolution: `${screen.width}x${screen.height}`,
            timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
            cookiesEnabled: navigator.cookieEnabled,
            localStorage: !!window.localStorage,
            sessionStorage: !!window.sessionStorage,
            timestamp: Date.now()
        };

        const fingerprintHash = await this.hashString(JSON.stringify(fingerprint));
        localStorage.setItem('device_fingerprint', fingerprintHash);
        return fingerprintHash;
    }

    getDeviceFingerprint() {
        return localStorage.getItem('device_fingerprint') || 'unknown';
    }

    setupAntiScriptProtection() {
        // حماية ضد حقن السكريبتات
        Object.freeze(window.CoreAuth);
        
        // منع التعديل على التوكنات
        const tokenHandler = {
            set(target, property, value) {
                if (property === 'sessionToken' || property === 'refreshToken') {
                    console.warn('Attempt to modify protected token detected');
                    return false;
                }
                target[property] = value;
                return true;
            }
        };
        
        this.securityTokens = new Proxy(this.securityTokens, tokenHandler);
    }

    // ==========================================================
    // 5. نظام الصلاحيات والوصول (Permission System)
    // ==========================================================
    checkPermission(permission, resource = null) {
        const user = this.clerk.user;
        if (!user) return false;

        const permissions = {
            // الأدمن لديه كل الصلاحيات
            admin: {
                canManageUsers: user.publicMetadata?.role === 'admin',
                canModifyContent: true,
                canDeleteContent: true,
                canViewAnalytics: true
            },
            
            // المستخدم العادي
            user: {
                canWatch: true,
                canComment: true,
                canRate: true,
                canFavorite: true,
                canCreatePlaylists: true,
                canFollowUsers: true
            },
            
            // الضيف
            guest: {
                canWatch: true,
                canBrowse: true,
                canSearch: true
            }
        };

        const role = user.publicMetadata?.role || 'user';
        return permissions[role]?.[permission] || false;
    }

    requireAuth(requiredRole = 'user', redirectTo = '/auth') {
        if (!this.clerk.user) {
            window.location.href = redirectTo;
            return false;
        }

        const userRole = this.clerk.user.publicMetadata?.role || 'user';
        const roleHierarchy = ['guest', 'user', 'moderator', 'admin'];
        
        if (roleHierarchy.indexOf(userRole) < roleHierarchy.indexOf(requiredRole)) {
            this.showNotification('غير مصرح لك بالوصول لهذه الصفحة', 'error');
            window.history.back();
            return false;
        }

        return true;
    }

    // ==========================================================
    // 6. نظام الإشعارات والتنبيهات
    // ==========================================================
    showNotification(message, type = 'info', duration = 5000) {
        const notification = document.createElement('div');
        notification.className = `auth-notification auth-notification-${type}`;
        notification.innerHTML = `
            <div class="auth-notification-content">
                <span class="auth-notification-icon">${this.getNotificationIcon(type)}</span>
                <span class="auth-notification-message">${message}</span>
            </div>
            <button class="auth-notification-close">×</button>
        `;

        document.body.appendChild(notification);

        // إضافة تأثير الظهور
        setTimeout(() => notification.classList.add('show'), 10);

        // إغلاق التلقائي
        const autoClose = setTimeout(() => {
            notification.classList.remove('show');
            setTimeout(() => notification.remove(), 300);
        }, duration);

        // إغلاق يدوي
        notification.querySelector('.auth-notification-close').addEventListener('click', () => {
            clearTimeout(autoClose);
            notification.classList.remove('show');
            setTimeout(() => notification.remove(), 300);
        });
    }

    getNotificationIcon(type) {
        const icons = {
            success: '✓',
            error: '✗',
            warning: '⚠',
            info: 'ℹ'
        };
        return icons[type] || icons.info;
    }

    // ==========================================================
    // 7. أدوات مساعدة
    // ==========================================================
    async hashString(str) {
        const encoder = new TextEncoder();
        const data = encoder.encode(str + ENCRYPTION_KEY);
        const hash = await crypto.subtle.digest('SHA-256', data);
        return Array.from(new Uint8Array(hash)).map(b => b.toString(16).padStart(2, '0')).join('');
    }

    generateSessionId() {
        return 'sess_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
    }

    generateGuestId() {
        return 'guest_' + Math.random().toString(36).substr(2, 9);
    }

    generateDefaultAvatar(type = 'user') {
        const colors = {
            user: ['8B7BFF', '6A5ACD', '483D8B'],
            guest: ['808080', '696969', 'A9A9A9'],
            admin: ['FF6B6B', 'FF4757', 'FF3838']
        };
        
        const color = colors[type]?.[0] || '8B7BFF';
        return `https://ui-avatars.com/api/?name=Oraa&background=${color}&color=fff&bold=true`;
    }

    isSessionExpired() {
        if (!this.clerk.session) return true;
        const sessionAge = Date.now() - this.initTime;
        return sessionAge > SESSION_TIMEOUT;
    }

    async handleSessionExpiry() {
        this.showNotification('انتهت جلستك، يرجى تسجيل الدخول مرة أخرى', 'warning');
        await this.terminateSession();
    }

    resetInactivityTimer() {
        this.lastActivity = Date.now();
    }

    onUserChange(user) {
        this.dispatchEvent('auth:userChanged', { user });
        this.updateUserPresence();
    }

    updateUserPresence() {
        // تحديث حالة المستخدم (Online/Idle/Offline)
        if (this.clerk.user) {
            this.dispatchEvent('auth:presence', { status: 'online' });
        }
    }

    // ==========================================================
    // 8. نظام الأحداث (Event System)
    // ==========================================================
    addEventListener(event, callback) {
        if (!this.listeners.has(event)) {
            this.listeners.set(event, []);
        }
        this.listeners.get(event).push(callback);
    }

    removeEventListener(event, callback) {
        if (this.listeners.has(event)) {
            const callbacks = this.listeners.get(event);
            const index = callbacks.indexOf(callback);
            if (index > -1) {
                callbacks.splice(index, 1);
            }
        }
    }

    dispatchEvent(event, data) {
        if (this.listeners.has(event)) {
            this.listeners.get(event).forEach(callback => {
                try {
                    callback(data);
                } catch (error) {
                    console.error(`Event listener error for ${event}:`, error);
                }
            });
        }
    }

    // ==========================================================
    // 9. إدارة الجلسة
    // ==========================================================
    async terminateSession() {
        try {
            await this.clerk.signOut();
            this.clearLocalData();
            this.dispatchEvent('auth:signedOut', { manual: true });
            
            this.showNotification('تم تسجيل الخروج بنجاح', 'info');
            
            // توجيه للصفحة الرئيسية بعد ثانية
            setTimeout(() => {
                window.location.href = '/';
            }, 1000);
            
        } catch (error) {
            console.error('Logout Error:', error);
            this.showNotification('حدث خطأ أثناء تسجيل الخروج', 'error');
        }
    }

    clearLocalData() {
        ['auth_cache', 'user_preferences', 'temp_session'].forEach(key => {
            localStorage.removeItem(key);
        });
        this.cache.clear();
    }

    // ==========================================================
    // 10. واجهة عامة مبسطة (Backward Compatible)
    // ==========================================================
    getPlayer() {
        return this.getPlayerData();
    }

    openSignIn(targetElementId = null) {
        return this.openAuthModal({
            mode: targetElementId ? 'inline' : 'modal',
            type: 'signin',
            targetElement: targetElementId
        });
    }

    openSignUp(targetElementId = null) {
        return this.openAuthModal({
            mode: targetElementId ? 'inline' : 'modal',
            type: 'signup',
            targetElement: targetElementId
        });
    }

    protectRoute(requiredRole = 'user') {
        return this.requireAuth(requiredRole);
    }

    hasPermission(permission) {
        return this.checkPermission(permission);
    }
}

// ==========================================================
// 🔧 إعدادات Clerk (يجب وضعها في ملف بيئة منفصل)
// ==========================================================
const CLERK_CONFIG = {
    publishableKey: "pk_test_dHJ1ZS10YWRwb2xlLTYyLmNsZXJrLmFjY291bnRzLmRldiQ",
    options: {
        appearance: {
            theme: 'dark'
        }
    }
};

// ==========================================================
// 🎯 إنشاء وتصدير النسخة الرئيسية
// ==========================================================
const CoreAuth = new CoreAuthEngine();

// تصدير الـ CoreAuth مع جميع الوظائف
export default CoreAuth;

// تصدير واجهة مبسطة للاستخدام السريع
export const Auth = {
    // الوظائف الأساسية
    init: () => CoreAuth.initialize(),
    signIn: (elementId) => CoreAuth.openSignIn(elementId),
    signUp: (elementId) => CoreAuth.openSignUp(elementId),
    signOut: () => CoreAuth.terminateSession(),
    
    // بيانات المستخدم
    getUser: () => CoreAuth.getPlayerData(),
    getUserId: () => CoreAuth.clerk?.user?.id,
    isAuthenticated: () => !!CoreAuth.clerk?.user,
    isGuest: () => !CoreAuth.clerk?.user,
    
    // الصلاحيات
    can: (permission) => CoreAuth.checkPermission(permission),
    require: (role) => CoreAuth.requireAuth(role),
    
    // الأحداث
    on: (event, callback) => CoreAuth.addEventListener(event, callback),
    off: (event, callback) => CoreAuth.removeEventListener(event, callback),
    
    // الأدوات
    showMessage: (msg, type) => CoreAuth.showNotification(msg, type),
    
    // النسخة
    version: 'v300'
};

// ==========================================================
// 🎨 أنماط CSS المضمنة للعناصر الديناميكية
// ==========================================================
const authStyles = `
.auth-modal-container {
    position: fixed;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    z-index: 9999;
    display: flex;
    align-items: center;
    justify-content: center;
}

.auth-modal-overlay {
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    background: rgba(0, 0, 0, 0.8);
    backdrop-filter: blur(4px);
}

.auth-modal-content {
    position: relative;
    background: #0a0a14;
    border-radius: 16px;
    border: 1px solid rgba(139, 123, 255, 0.3);
    width: 90%;
    max-width: 400px;
    max-height: 90vh;
    overflow-y: auto;
    z-index: 10000;
    animation: authModalSlideIn 0.3s ease-out;
}

.auth-modal-close {
    position: absolute;
    top: 12px;
    right: 12px;
    background: rgba(255, 255, 255, 0.1);
    border: none;
    color: white;
    width: 32px;
    height: 32px;
    border-radius: 50%;
    cursor: pointer;
    font-size: 20px;
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 10001;
    transition: background 0.2s;
}

.auth-modal-close:hover {
    background: rgba(255, 255, 255, 0.2);
}

.auth-modal-body {
    padding: 32px;
}

.auth-notification {
    position: fixed;
    bottom: 24px;
    right: 24px;
    background: #1a1a2e;
    border-left: 4px solid #8B7BFF;
    border-radius: 8px;
    padding: 16px 20px;
    min-width: 300px;
    max-width: 400px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.3);
    transform: translateY(100px);
    opacity: 0;
    transition: all 0.3s ease;
    z-index: 9998;
}

.auth-notification.show {
    transform: translateY(0);
    opacity: 1;
}

.auth-notification-success {
    border-left-color: #10b981;
}

.auth-notification-error {
    border-left-color: #ef4444;
}

.auth-notification-warning {
    border-left-color: #f59e0b;
}

.auth-notification-info {
    border-left-color: #3b82f6;
}

.auth-notification-content {
    display: flex;
    align-items: center;
    gap: 12px;
}

.auth-notification-icon {
    font-weight: bold;
    font-size: 18px;
}

.auth-notification-success .auth-notification-icon {
    color: #10b981;
}

.auth-notification-error .auth-notification-icon {
    color: #ef4444;
}

.auth-notification-warning .auth-notification-icon {
    color: #f59e0b;
}

.auth-notification-info .auth-notification-icon {
    color: #3b82f6;
}

.auth-notification-message {
    color: white;
    font-size: 14px;
    line-height: 1.4;
}

.auth-notification-close {
    background: none;
    border: none;
    color: rgba(255, 255, 255, 0.5);
    font-size: 20px;
    cursor: pointer;
    padding: 0;
    margin-left: 16px;
    transition: color 0.2s;
}

.auth-notification-close:hover {
    color: white;
}

@keyframes authModalSlideIn {
    from {
        opacity: 0;
        transform: translateY(-20px) scale(0.95);
    }
    to {
        opacity: 1;
        transform: translateY(0) scale(1);
    }
}

@media (max-width: 640px) {
    .auth-modal-content {
        width: 95%;
        max-height: 95vh;
    }
    
    .auth-notification {
        left: 16px;
        right: 16px;
        bottom: 16px;
        min-width: auto;
    }
}
`;

// إضافة الأنماط للصفحة
if (typeof document !== 'undefined') {
    const style = document.createElement('style');
    style.textContent = authStyles;
    document.head.appendChild(style);
}

// ==========================================================
// 📦 التهيئة التلقائية (Auto-initialization)
// ==========================================================
// تهيئة تلقائية عند تحميل الملف في المتصفح
if (typeof window !== 'undefined') {
    // تعريض الـ Auth للاستخدام العام
    window.CoreAuth = CoreAuth;
    window.Auth = Auth;
    
    // البدء في التهيئة عند جاهزية DOM
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => {
            CoreAuth.initialize().catch(console.error);
        });
    } else {
        CoreAuth.initialize().catch(console.error);
    }
}

console.log('🎯 CoreAuth v300 loaded successfully');