// auth.js
import { auth, db } from './firebase-init.js';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  updateProfile,
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";
import { 
  doc, 
  setDoc, 
  getDoc, 
  updateDoc, // تم إضافة updateDoc لتحسين تحديثات Firestore
  serverTimestamp 
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

class AuthManager {
  constructor() {
    this.currentUser = null;       // كائن المستخدم من Firebase Auth
    this.userProfile = null;       // بيانات المستخدم من Firestore
    this.authChangeListeners = []; // مصفوفة لتخزين دوال الاستماع لتغير حالة المصادقة
    this.initAuthListener();
  }
  
  // ----------------------------------------------------
  // #1: إدارة حالة المصادقة (Auth State Management)
  // ----------------------------------------------------
  initAuthListener() {
    onAuthStateChanged(auth, async (user) => {
      if (user) {
        this.currentUser = user;
        // جلب وتحديث بيانات المستخدم من Firestore
        this.userProfile = await this.fetchUserProfile(user.uid);
        await this.updateUserData(user); // تحديث وقت آخر تسجيل دخول والتحقق
        this.notifyAuthChange(user);     // إعلام المستمعين
      } else {
        this.currentUser = null;
        this.userProfile = null;
        this.notifyAuthChange(null);     // إعلام المستمعين
      }
    });
  }

  // دالة لجلب بيانات المستخدم من Firestore
  async fetchUserProfile(uid) {
    try {
      const userRef = doc(db, "users", uid);
      const userDoc = await getDoc(userRef);
      return userDoc.exists() ? userDoc.data() : null;
    } catch (error) {
      console.error("Error fetching user profile:", error);
      return null;
    }
  }
  
  // دالة لتحديث بيانات المستخدم الأساسية في Firestore (آخر تسجيل دخول وحالة التحقق)
  async updateUserData(user) {
    try {
      const userRef = doc(db, "users", user.uid);
      
      // نستخدم updateDoc بدلاً من setDoc/merge إذا كنا متأكدين من وجود المستند
      // ونضيف تحديث حالة التحقق عبر البريد الإلكتروني
      await updateDoc(userRef, {
        lastLogin: serverTimestamp(),
        verified: user.emailVerified, // تحديث حالة التحقق من Firebase Auth
        // لا داعي لتحديث email و displayName هنا في كل مرة
      });
      
      // تحديث نسخة الملف الشخصي في الذاكرة
      if (this.userProfile) {
        this.userProfile.lastLogin = serverTimestamp();
        this.userProfile.verified = user.emailVerified;
      }
      
    } catch (error) {
      // قد يفشل هذا إذا لم يتم إنشاء مستند Firestore بعد التسجيل، لكن يجب أن يكون موجوداً.
      console.warn("Could not update user data (may not exist yet):", error.message);
    }
  }

  // ----------------------------------------------------
  // #2: عمليات المصادقة الأساسية (Core Auth Operations)
  // ----------------------------------------------------

  async register(email, password, username) {
    try {
      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      const user = userCredential.user;
      
      // 1. تحديث البروفايل بالاسم
      await updateProfile(user, { displayName: username });
      
      // 2. إرسال بريد التحقق
      await sendEmailVerification(user);
      
      // 3. حفظ بيانات المستخدم الأولية في Firestore
      await setDoc(doc(db, "users", user.uid), {
        username: username,
        email: email,
        createdAt: serverTimestamp(),
        lastLogin: serverTimestamp(),
        verified: user.emailVerified, // استخدام الحالة الحالية (ستكون false عادةً)
        profileComplete: false
      });
      
      // نجاح العملية
      return { success: true, user: user };
    } catch (error) {
      // #3: تحسين معالجة الأخطاء - رمي الخطأ ليتم التعامل معه في الواجهة
      throw error; 
    }
  }
  
  async login(email, password) {
    try {
      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      const user = userCredential.user;
      
      // ملاحظة: updateUserData و fetchUserProfile سيتم تنفيذهما في initAuthListener تلقائيًا
      
      return { success: true, user: user };
    } catch (error) {
      // #3: تحسين معالجة الأخطاء - رمي الخطأ ليتم التعامل معه في الواجهة
      throw error;
    }
  }
  
  async resetPassword(email) {
    try {
      await sendPasswordResetEmail(auth, email);
      return { success: true, message: "Password reset email sent." };
    } catch (error) {
      // #3: تحسين معالجة الأخطاء - رمي الخطأ ليتم التعامل معه في الواجهة
      throw error;
    }
  }
  
  async logout() {
    try {
      await signOut(auth);
      return { success: true };
    } catch (error) {
      // #3: تحسين معالجة الأخطاء - رمي الخطأ ليتم التعامل معه في الواجهة
      throw error;
    }
  }
  
  // ----------------------------------------------------
  // #4: واجهات الاستعلام عن الحالة (State Query Interfaces)
  // ----------------------------------------------------
  
  getCurrentUser() {
    return this.currentUser;
  }
  
  getUserProfile() {
    return this.userProfile;
  }
  
  isUserVerified() {
    // الاعتماد على Firebase Auth لأنه المصدر الأكثر حداثة
    return this.currentUser ? this.currentUser.emailVerified : false;
  }
  
  // ----------------------------------------------------
  // #5: فصل الاهتمامات (Decoupling) - نظام الإشعارات
  // ----------------------------------------------------

  // دالة لتسجيل مستمعين لتغير حالة المصادقة
  onAuthChange(callback) {
    this.authChangeListeners.push(callback);
    
    // تنفيذ الكولباك فوراً بالحالة الحالية لضمان مزامنة الواجهة
    callback(this.currentUser);
    
    // إرجاع دالة لإزالة المستمع (للتنظيف)
    return () => {
      this.authChangeListeners = this.authChangeListeners.filter(listener => listener !== callback);
    };
  }
  
  // إعلام جميع المستمعين بتغير الحالة
  notifyAuthChange(user) {
    // يمكن هنا دمج بيانات Auth و Profile قبل الإرسال للمستمعين
    const fullUserData = user ? { ...user, profile: this.userProfile } : null;
    this.authChangeListeners.forEach(callback => callback(fullUserData));
  }
}

// إنشاء instance واحدة من AuthManager
const authManager = new AuthManager();
export default authManager;

// ----------------------------------------------------
// مثال على كيفية استخدام الدالة onAuthChange في ملف آخر:
/*
import authManager from './auth.js';

// يتم استدعاء هذه الدالة عندما تتغير حالة تسجيل الدخول
const cleanup = authManager.onAuthChange((user) => {
  const loginLink = document.getElementById('login-link');
  const logoutBtn = document.getElementById('logout-btn');
  const greeting = document.getElementById('greeting');
  
  if (user) {
    // #6: معالجة إعادة التوجيه هنا بدلاً من AuthManager
    if (window.location.pathname.includes('login.html') || window.location.pathname.includes('register.html')) {
        window.location.href = 'index.html';
    }
    
    console.log("المستخدم مسجل الدخول:", user.email, "هل تم التحقق؟", user.isUserVerified());
    
    if (loginLink) loginLink.style.display = 'none';
    if (logoutBtn) logoutBtn.style.display = 'block';
    if (greeting) greeting.textContent = `مرحباً بك، ${user.profile.username || user.displayName}`;
    
  } else {
    // المستخدم سجل الخروج
    if (window.location.pathname !== '/login.html' && window.location.pathname !== '/register.html') {
        window.location.href = 'login.html';
    }
    
    if (loginLink) loginLink.style.display = 'block';
    if (logoutBtn) logoutBtn.style.display = 'none';
    if (greeting) greeting.textContent = 'الرجاء تسجيل الدخول';
  }
});

// عند إلغاء تحميل المكون (إذا كان تطبيق SPA)، يتم استدعاء دالة التنظيف:
// cleanup(); 
*/
