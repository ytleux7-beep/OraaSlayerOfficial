import { doc, updateDoc, increment, getDoc, arrayUnion, writeBatch, runTransaction } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

// --- 🎧 نظام الصوت الذكي v6 ---
class AudioManager {
    constructor() {
        this.basePath = '../sounds/';
        this.tracks = {
            intro: 'intro_hype.mp3',
            epicWin: 'victory_fahhh.mp3',
            normalWin: 'fail_goodbye.mp3'
        };
        this.currentAudio = null;
    }
    
    async play(key) {
        this.stop();
        this.currentAudio = new Audio(this.basePath + this.tracks[key]);
        this.currentAudio.volume = 0.6;
        try { await this.currentAudio.play(); } catch (e) { console.warn("Audio blocked"); }
    }
    
    stop() {
        if (this.currentAudio) {
            this.currentAudio.pause();
            this.currentAudio.currentTime = 0;
        }
    }
}

// --- 🎬 محرك الفيديو السينمائي المطور ---
class VideoManager {
    constructor() {
        this.videoPath = 'intro.mp4';
    }
    
    playCinematic() {
        return new Promise((resolve) => {
            const overlay = document.createElement('div');
            overlay.style.cssText = `
                position:fixed; inset:0; z-index:1000000; background:#000;
                display:flex; align-items:center; justify-content:center;
                opacity:0; transition:opacity 0.8s ease;
            `;
            
            const video = document.createElement('video');
            video.src = this.videoPath;
            video.style.cssText = `width:100%; height:100%; object-fit:cover;`;
            video.playsInline = true;
            
            overlay.appendChild(video);
            document.body.appendChild(overlay);
            
            setTimeout(() => overlay.style.opacity = '1', 50);
            
            const startVideo = async () => {
                try { await video.play(); } catch (err) {
                    video.muted = true;
                    await video.play();
                }
            };
            
            startVideo();
            
            const finish = () => {
                overlay.style.opacity = '0';
                setTimeout(() => { overlay.remove(); resolve(); }, 800);
            };
            
            video.onended = finish;
            video.onerror = finish;
            
            setTimeout(() => {
                const skipBtn = document.createElement('div');
                skipBtn.innerText = "تخطي العرض >>";
                skipBtn.style.cssText = `
                    position:fixed; bottom:30px; left:30px; color:#fff;
                    background:rgba(0,0,0,0.6); padding:8px 15px; border-radius:20px;
                    cursor:pointer; font-size:12px; z-index:1000001; border:1px solid rgba(255,255,255,0.2);
                `;
                skipBtn.onclick = finish;
                overlay.appendChild(skipBtn);
            }, 4000);
        });
    }
}

const audioControl = new AudioManager();
const videoControl = new VideoManager();

// --- 💰 نظام الحسابات الذكي والخفي ---
class SmartCoinSystem {
    constructor() {
        this.pendingChanges = [];
    }
    
    // حساب العملات بطريقة آمنة
    calculateFinalBalance(currentCoins, cost, prizes) {
        let gained = 0;
        prizes.forEach(p => {
            if (p.type === 'coins') gained += (p.amount || 0);
        });
        
        const final = currentCoins - cost + gained;
        return { gained, final, net: gained - cost };
    }
    
    // التحقق من صحة العمليات
    validateTransaction(current, cost, final) {
        if (current < cost) return { valid: false, error: 'نقص في العملات' };
        if (final < 0) return { valid: false, error: 'خطأ في الحسابات' };
        if (final > current + 10000) return { valid: false, error: 'تلاعب مكتشف' };
        return { valid: true };
    }
}

const coinSystem = new SmartCoinSystem();

// --- 🎰 المحرك الرئيسي v6 (ذكي وآمن) ---
export async function initEventSpin(db, userData, mode = 'single') {
    const cost = mode === 'multi' ? 100 : 10;
    const spinsCount = mode === 'multi' ? 10 : 1;
    
    try {
        const userRef = doc(db, "users", userData.uid);
        
        // ✅ معاملة آمنة باستخدام Transaction
        const spinResult = await runTransaction(db, async (transaction) => {
            const userSnap = await transaction.get(userRef);
            
            if (!userSnap.exists()) throw new Error("المستخدم غير موجود");
            
            const data = userSnap.data();
            const currentCoins = data.coins || 0;
            const currentPity = data.pityCounter || 0;
            
            // فحص العملات
            if (currentCoins < cost) {
                return { success: false, error: 'نقص في العملات', currentCoins };
            }
            
            // جلب الجوائز (داخل المعاملة للأمان)
            const response = await fetch('spin.json?v=' + Date.now());
            const eventData = await response.json();
            
            // حساب النتائج
            let prizesWon = [];
            let newPity = currentPity;
            let hasEpicOrBetter = false;
            let wonBigCoins = false;
            
            for (let i = 0; i < spinsCount; i++) {
                newPity++;
                let forceSSR = (newPity >= 80);
                const prize = determinePrize(eventData, forceSSR, (mode === 'multi' && i === 9));
                
                if (prize.type === 'coins' && prize.amount >= 500) wonBigCoins = true;
                if (['legendary', 'epic'].includes(prize.rarity)) {
                    hasEpicOrBetter = true;
                    if (prize.rarity === 'legendary') newPity = 0;
                }
                prizesWon.push(prize);
            }
            
            // حساب العملات النهائية
            const { gained, final, net } = coinSystem.calculateFinalBalance(currentCoins, cost, prizesWon);
            
            // التحقق من الصحة
            const validation = coinSystem.validateTransaction(currentCoins, cost, final);
            if (!validation.valid) {
                return { success: false, error: validation.error };
            }
            
            // تحديثات المعاملة
            const updates = {
                coins: final,
                pityCounter: newPity,
                lastSpinAt: new Date().toISOString(),
                spinHistory: arrayUnion({
                    time: new Date().toISOString(),
                    mode: mode,
                    spent: cost,
                    gained: gained,
                    net: net
                })
            };
            
            // إضافة الجوائز للمستخدم
            prizesWon.forEach(p => {
                if (p.type === 'frame') {
                    if (!updates.myFrames) updates.myFrames = [];
                    updates.myFrames = arrayUnion(p.file);
                }
                else if (p.type === 'banner') {
                    if (!updates.myBanners) updates.myBanners = [];
                    updates.myBanners = arrayUnion(p.file);
                }
                else if (p.type === 'avatar') {
                    if (!updates.myAvatars) updates.myAvatars = [];
                    updates.myAvatars = arrayUnion(p.file);
                }
            });
            
            transaction.update(userRef, updates);
            
            return {
                success: true,
                prizesWon,
                hasEpicOrBetter,
                wonBigCoins,
                stats: { spent: cost, gained, final, net },
                newPity
            };
        });
        
        if (!spinResult.success) {
            return Swal.fire({
                icon: 'error',
                title: 'عفواً!',
                text: spinResult.error,
                background: '#0f0f25',
                color: '#fff'
            });
        }
        
        // العرض السينمائي
        audioControl.play('intro');
        triggerHypeFlash('#fff');
        await showRitualAnimation(mode);
        Swal.close();
        
        if (spinResult.hasEpicOrBetter || spinResult.wonBigCoins) {
            audioControl.stop();
            await videoControl.playCinematic();
            audioControl.play('epicWin');
        } else {
            audioControl.play('normalWin');
        }
        
        // عرض النتائج
        setTimeout(() => {
            if (mode === 'multi') {
                showMultiResultsUI(spinResult.prizesWon, spinResult.stats);
            } else {
                revealSingleUI(spinResult.prizesWon[0], spinResult.stats);
            }
        }, spinResult.hasEpicOrBetter || spinResult.wonBigCoins ? 500 : 0);
        
    } catch (e) {
        console.error("Spin Error:", e);
        Swal.fire('خطأ', 'فشل الاستدعاء، حاول مجدداً', 'error');
    }
}

// --- ⚙️ الدوال المساعدة ---

function determinePrize(eventData, forceSSR, isLastMulti) {
    if (forceSSR) return eventData.items.find(p => p.rarity === 'legendary');
    
    const rand = Math.random() * 100;
    let r = 'common';
    
    if (rand <= 2) r = 'legendary';
    else if (rand <= 10) r = 'epic';
    else if (rand <= 30) r = 'rare';
    
    if (isLastMulti && r === 'common') r = 'rare';
    
    const pool = eventData.items.filter(p => p.rarity === r);
    return pool[Math.floor(Math.random() * pool.length)] || eventData.items[0];
}

async function showRitualAnimation(mode) {
    return Swal.fire({
        title: mode === 'multi' ? 'جاري استدعاء 10 عوالم...' : 'فتح بوابة الأبعاد...',
        showConfirmButton: false,
        timer: 3000,
        background: '#0f0f25',
        color: '#fff',
        backdrop: 'rgba(0,0,0,0.9)',
        didOpen: () => {
            Swal.showLoading();
        }
    });
}

function triggerHypeFlash(color) {
    const f = document.createElement('div');
    f.style.cssText = `position:fixed; inset:0; z-index:1000002; background:${color}; opacity:0.8; pointer-events:none;`;
    document.body.appendChild(f);
    setTimeout(() => {
        f.style.transition = 'opacity 1s';
        f.style.opacity = '0';
        setTimeout(() => f.remove(), 1000);
    }, 100);
}

function getAssetPath(type, file) {
    const paths = {
        frame: '../frame_data/',
        banner: '../banner_data/',
        avatar: '../anime_img/',
        coins: '../coins/'
    };
    return (paths[type] || '../img/') + file;
}

// --- 🎨 دوال عرض النتائج المحسّنة ---

function showMultiResultsUI(prizes, stats) {
    const net = stats.net;
    const isProfit = net >= 0;
    
    let html = `
        <div style="background:linear-gradient(135deg, rgba(26,26,46,0.9), rgba(15,15,37,0.9)); border-radius:20px; padding:20px; margin-bottom:15px; border:1px solid ${isProfit ? '#4ade80' : '#f87171'};">
            <div style="display:flex; justify-content:space-around; text-align:center; font-family:'Changa';">
                <div>
                    <div style="color:#f87171; font-size:0.8rem;">صرفت</div>
                    <div style="color:#fff; font-size:1.2rem; font-weight:900;">-${stats.spent} 🪙</div>
                </div>
                <div>
                    <div style="color:#4ade80; font-size:0.8rem;">ربحت</div>
                    <div style="color:#fff; font-size:1.2rem; font-weight:900;">+${stats.gained} 🪙</div>
                </div>
                <div>
                    <div style="color:${isProfit ? '#4ade80' : '#f87171'}; font-size:0.8rem;">الصافي</div>
                    <div style="color:${isProfit ? '#4ade80' : '#f87171'}; font-size:1.4rem; font-weight:900;">${net > 0 ? '+' : ''}${net} 🪙</div>
                </div>
            </div>
            <div style="text-align:center; margin-top:10px; padding-top:10px; border-top:1px solid rgba(255,255,255,0.1);">
                <span style="color:#FFD700; font-size:1.1rem; font-weight:900;">الرصيد: ${stats.final} 🪙</span>
            </div>
        </div>
        <div style="display:grid; grid-template-columns:repeat(2,1fr); gap:12px; padding:10px; max-height:50vh; overflow-y:auto;">
    `;
    
    prizes.forEach((p, index) => {
        const rarityColor = p.rarity === 'legendary' ? '#fbbf24' : 
                           (p.rarity === 'epic' ? '#c084fc' : 
                           (p.rarity === 'rare' ? '#60a5fa' : '#9ca3af'));
        
        const glowColor = p.rarity === 'legendary' ? 'rgba(251, 191, 36, 0.5)' :
                         (p.rarity === 'epic' ? 'rgba(192, 132, 252, 0.4)' :
                         (p.rarity === 'rare' ? 'rgba(96, 165, 250, 0.3)' : 'transparent'));
        
        const imgPath = getAssetPath(p.type, p.file);
        
        html += `
            <div style="
                border:2px solid ${rarityColor}; 
                border-radius:16px; 
                background: linear-gradient(145deg, rgba(255,255,255,0.08), rgba(255,255,255,0.02));
                padding:12px; 
                text-align:center;
                box-shadow: 0 4px 15px ${glowColor};
                animation: popIn 0.4s ease ${index * 0.08}s both;
                position:relative;
                overflow:hidden;
            ">
                ${p.rarity === 'legendary' ? '<div style="position:absolute; top:0; left:0; right:0; height:2px; background:linear-gradient(90deg, transparent, #fbbf24, transparent); animation: shine 2s infinite;"></div>' : ''}
                
                <img src="${imgPath}" 
                    style="width:60px; height:60px; object-fit:contain; filter:drop-shadow(0 4px 8px rgba(0,0,0,0.5));"
                    onerror="this.src='../img/placeholder.png'">
                
                <div style="font-size:11px; color:${rarityColor}; margin-top:8px; font-weight:bold; font-family:'Changa';">
                    ${p.name}
                </div>
                
                ${p.type === 'coins' ? `<div style="font-size:13px; color:#FFD700; font-weight:900;">+${p.amount} 🪙</div>` : ''}
            </div>`;
    });
    
    html += `</div>
        <style>
            @keyframes popIn {
                0% { opacity:0; transform:scale(0.5) rotate(-5deg); }
                70% { transform:scale(1.05) rotate(2deg); }
                100% { opacity:1; transform:scale(1) rotate(0); }
            }
            @keyframes shine {
                0%, 100% { opacity:0; }
                50% { opacity:1; }
            }
        </style>`;
    
    Swal.fire({
        title: `<span style="font-family:Changa; font-size:1.6rem; color:${isProfit ? '#4ade80' : '#fff'};">${isProfit ? '💰 ربح صافي!' : '🎲 نتائج الاستدعاء'}</span>`,
        html: html,
        background: '#0f0f25',
        color: '#fff',
        width: '95%',
        confirmButtonText: 'حفظ في المخزن',
        confirmButtonColor: isProfit ? '#4ade80' : '#8B7BFF',
        showClass: { popup: 'animate__animated animate__fadeInUp' }
    });
}

function revealSingleUI(p, stats) {
    const rarityColor = p.rarity === 'legendary' ? '#fbbf24' : 
                       (p.rarity === 'epic' ? '#c084fc' : 
                       (p.rarity === 'rare' ? '#60a5fa' : '#9ca3af'));
    
    const imgPath = getAssetPath(p.type, p.file);
    const isBigWin = p.type === 'coins' && p.amount >= 500;
    const isProfit = stats.net > 0;
    
    Swal.fire({
        title: `<span style="font-family:Changa; color:${rarityColor}; text-shadow:0 0 20px ${rarityColor};">${p.name}</span>`,
        html: `
            <div style="position:relative; padding:10px;">
                ${isBigWin ? '<div style="position:absolute; top:-30px; left:50%; transform:translateX(-50%); font-size:50px; animation:bounce 0.8s infinite;">💰</div>' : ''}
                
                <div style="position:relative; display:inline-block;">
                    <img src="${imgPath}" 
                        style="width:140px; height:140px; object-fit:contain; 
                        filter:drop-shadow(0 0 40px ${rarityColor}); 
                        border-radius:20px;
                        animation: ${isBigWin ? 'pulse 1s infinite' : 'glow 2s infinite'};"
                        onerror="this.src='../img/placeholder.png'">
                    ${p.rarity === 'legendary' ? '<div style="position:absolute; inset:-10px; border:2px solid #fbbf24; border-radius:25px; animation:rotate 3s linear infinite;"></div>' : ''}
                </div>
                
                <div style="
                    margin-top:15px; 
                    padding:8px 25px; 
                    background:linear-gradient(135deg, ${rarityColor}, ${rarityColor}80); 
                    color:#000; 
                    border-radius:30px; 
                    font-weight:900;
                    display:inline-block;
                    font-family:'Changa';
                    font-size:1rem;
                    box-shadow: 0 0 30px ${rarityColor};
                ">
                    ${p.rarity.toUpperCase()}
                </div>
                
                ${p.type === 'coins' ? `
                    <div style="margin-top:15px; font-size:2.5rem; color:#FFD700; font-weight:900; text-shadow:0 0 30px #FFD700; animation:glowGold 1s infinite alternate;">
                        +${p.amount} 🪙
                    </div>
                ` : ''}
                
                ${stats ? `
                    <div style="margin-top:15px; padding:10px 20px; background:rgba(0,0,0,0.5); border-radius:15px; display:inline-block;">
                        <div style="font-size:0.8rem; color:#aaa;">الرصيد بعد السحبة</div>
                        <div style="font-size:1.3rem; color:#FFD700; font-weight:900;">${stats.final} 🪙</div>
                    </div>
                ` : ''}
            </div>
            <style>
                @keyframes bounce {
                    0%, 100% { transform:translateX(-50%) translateY(0) scale(1); }
                    50% { transform:translateX(-50%) translateY(-15px) scale(1.1); }
                }
                @keyframes pulse {
                    0%, 100% { transform:scale(1); }
                    50% { transform:scale(1.08); }
                }
                @keyframes glow {
                    0%, 100% { filter:drop-shadow(0 0 20px ${rarityColor}); }
                    50% { filter:drop-shadow(0 0 50px ${rarityColor}); }
                }
                @keyframes glowGold {
                    from { text-shadow:0 0 20px #FFD700; }
                    to { text-shadow:0 0 40px #FFD700, 0 0 60px #FFA500; }
                }
                @keyframes rotate {
                    from { transform:rotate(0deg); }
                    to { transform:rotate(360deg); }
                }
            </style>
        `,
        background: 'linear-gradient(180deg, #1a1a2e 0%, #0f0f25 50%, #0a0a1a 100%)',
        color: '#fff',
        confirmButtonText: isBigWin ? '💎 يا سلام!' : (isProfit ? '🎉 مبروك!' : 'مبروك!'),
        confirmButtonColor: rarityColor,
        backdrop: 'rgba(0,0,0,0.95)'
    });
}
