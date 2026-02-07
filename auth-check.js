// auth-check.js - نظام الحماية والتوثيق Aegis Alpha
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";
import { getFirestore, doc, onSnapshot } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

// إعدادات المشروع بناءً على بياناتك
const firebaseConfig = {
    apiKey: "AIzaSyBDMFcCvthKNkHUrEbgYY1Uc80KTPpS01M",
    authDomain: "oraa-slayer-anime.firebaseapp.com",
    projectId: "oraa-slayer-anime",
    appId: "1:426607460785:web:c8d9844253c9111ad3bd90"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

export function initAegisAuth() {
    onAuthStateChanged(auth, (user) => {
        const profileBar = document.getElementById('aegis-profile-bar');
        if (!profileBar) return;

        if (user) {
            // مراقبة بيانات المستخدم لحظياً
            onSnapshot(doc(db, "users", user.uid), (snap) => {
                if (snap.exists()) {
                    renderProfileBar(profileBar, snap.data());
                }
            });
        } else {
            // حالة الزائر
            profileBar.innerHTML = `<a href="login.html" class="aegis-login-btn">تسجيل الدخول</a>`;
        }
    });
}

function renderProfileBar(container, data) {
    // التحقق من الرتبة والتوثيق من حقولك: role, isVerified
    const isAdmin = data.role === "Admin" || data.role === "Admin Root" || data.role === "SUPER_ADMIN";
    const isVerified = data.isVerified === true; 
    
    // أيقونة التوثيق والتاج
    const verifiedIcon = isVerified ? '<i class="fas fa-check-circle aegis-verified-icon" title="موثق"></i>' : '';
    const adminIcon = isAdmin ? '<i class="fas fa-crown aegis-admin-icon" title="إدارة"></i>' : '';
    
    container.innerHTML = `
        <div class="aegis-user-card">
            <div class="aegis-avatar-container">
                <img src="${data.avatar || 'https://i.ibb.co/YRShYmn/avatar.png'}" class="aegis-user-img">
                ${isAdmin ? '<span class="aegis-status-dot gold"></span>' : '<span class="aegis-status-dot online"></span>'}
            </div>
            <div class="aegis-user-details">
                <div class="aegis-name-row">
                    <span class="aegis-user-name">${data.name || 'Slayer'}</span>
                    ${verifiedIcon}
                    ${adminIcon}
                </div>
                <span class="aegis-user-meta">${data.role || 'Member'} • LVL ${data.level || 1}</span>
            </div>
        </div>
    `;
}

initAegisAuth();
