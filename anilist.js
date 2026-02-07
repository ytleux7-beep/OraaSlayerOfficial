/**
 * ⚛️ AEGIS ALPHA ENGINE v40.0 - "The User-Love Edition"
 * 🚀 Build: 2026-Stable | Features: Smart Search, Skeleton UI, Haptics
 * 🧠 Logic: Optimized for performance and user retention
 * 🛠️ UPDATED: Fixed ID Encoding & Image Resolution
 */

const AEGIS_CONFIG = {
    API: 'https://graphql.anilist.co',
    PAGE_SIZE: 20,
    THEME: {
        ACCENT: '#6366f1', // Indigo Neon
        BG: '#050505',     // Deep OLED Black
        CARD: '#121212',
        SKELETON_BASE: '#1a1a1a',
        SKELETON_HIGHLIGHT: '#2a2a2a'
    },
    STORAGE_PREFIX: 'AEGIS_V40_',
    CACHE_TIME: 1000 * 60 * 60, // ساعة واحدة
};

class AegisEngine {
    constructor() {
        this.state = {
            page: 1,
            loading: false,
            hasNext: true,
            searchQuery: null
        };
        
        // نظام التخزين المؤقت
        this.cacheSystem = {
            save: (key, data) => {
                try {
                    localStorage.setItem(AEGIS_CONFIG.STORAGE_PREFIX + key, JSON.stringify({ 
                        t: Date.now(), 
                        d: data 
                    }));
                } catch (e) { localStorage.clear(); }
            },
            load: (key) => {
                const raw = localStorage.getItem(AEGIS_CONFIG.STORAGE_PREFIX + key);
                if (!raw) return null;
                const packet = JSON.parse(raw);
                return (Date.now() - packet.t < AEGIS_CONFIG.CACHE_TIME) ? packet.d : null;
            }
        };

        this.init();
    }

    async init() {
        this.injectQuantumUI();
        this.setupInteractions();
        // تحميل أولي للبيانات
        await this.fetchData();
    }

    // ==========================================
    // 🎨 1. التصميم (Quantum UI & Animation)
    // ==========================================
    injectQuantumUI() {
        if (document.getElementById('aegis-styles')) return;
        const css = `
            :root { 
                --accent: ${AEGIS_CONFIG.THEME.ACCENT};
                --bg: ${AEGIS_CONFIG.THEME.BG};
                --card-bg: ${AEGIS_CONFIG.THEME.CARD};
            }

            body { 
                background-color: var(--bg); 
                color: #fff; 
                margin: 0; 
                font-family: 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
                padding-bottom: 80px;
                overflow-x: hidden;
            }

            /* Custom Scrollbar */
            ::-webkit-scrollbar { width: 8px; }
            ::-webkit-scrollbar-track { background: var(--bg); }
            ::-webkit-scrollbar-thumb { background: #333; border-radius: 4px; }
            ::-webkit-scrollbar-thumb:hover { background: var(--accent); }

            .anime-grid {
                display: grid;
                grid-template-columns: repeat(2, 1fr);
                gap: 16px;
                padding: 20px 16px;
                max-width: 1400px;
                margin: 0 auto;
            }
            @media(min-width: 768px) {
                .anime-grid { grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 24px; }
            }

            /* Card Design */
            .aegis-card {
                position: relative;
                border-radius: 12px;
                overflow: hidden;
                background: var(--card-bg);
                aspect-ratio: 2/3;
                cursor: pointer;
                transition: transform 0.2s cubic-bezier(0.25, 0.46, 0.45, 0.94), box-shadow 0.2s;
                opacity: 0;
                transform: translateY(20px);
                box-shadow: 0 4px 6px rgba(0,0,0,0.3);
            }
            .aegis-card.visible { opacity: 1; transform: translateY(0); }
            .aegis-card:hover { 
                transform: translateY(-5px) scale(1.02); 
                box-shadow: 0 10px 20px rgba(99, 102, 241, 0.2);
                z-index: 2;
            }
            .aegis-card:active { transform: scale(0.98); }

            .card-image {
                width: 100%; height: 100%;
                object-fit: cover;
                transition: opacity 0.6s cubic-bezier(0.4, 0, 0.2, 1);
                opacity: 0;
                background: #1a1a1a;
            }
            .card-image.loaded { opacity: 1; }

            .card-info {
                position: absolute;
                inset: 0;
                background: linear-gradient(to top, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.4) 50%, transparent 100%);
                display: flex;
                flex-direction: column;
                justify-content: flex-end;
                padding: 12px;
            }

            .card-title {
                font-size: 0.95rem;
                font-weight: 700;
                color: white;
                margin: 0 0 4px 0;
                display: -webkit-box;
                -webkit-line-clamp: 2;
                -webkit-box-orient: vertical;
                overflow: hidden;
                text-shadow: 0 2px 4px rgba(0,0,0,0.8);
            }

            .meta-row {
                display: flex;
                justify-content: space-between;
                font-size: 0.75rem;
                color: #ddd;
                font-weight: 500;
            }

            /* Live Indicators */
            .live-badge {
                position: absolute;
                top: 8px; left: 8px;
                background: rgba(0,0,0,0.7);
                backdrop-filter: blur(4px);
                border: 1px solid rgba(255,255,255,0.1);
                color: #4ade80;
                padding: 4px 8px;
                border-radius: 6px;
                font-size: 0.7rem;
                font-weight: 800;
                display: flex;
                align-items: center;
                gap: 6px;
                z-index: 5;
            }
            .live-dot {
                width: 6px; height: 6px;
                background: #4ade80;
                border-radius: 50%;
                box-shadow: 0 0 8px #4ade80;
                animation: pulse 2s infinite;
            }

            @keyframes pulse { 0% { opacity: 1; transform: scale(1); } 50% { opacity: 0.5; transform: scale(1.2); } 100% { opacity: 1; transform: scale(1); } }

            /* Skeleton Loading Animation */
            .skeleton-card {
                background: var(--card-bg);
                border-radius: 12px;
                aspect-ratio: 2/3;
                position: relative;
                overflow: hidden;
            }
            .skeleton-card::after {
                content: "";
                position: absolute;
                top: 0; right: 0; bottom: 0; left: 0;
                transform: translateX(-100%);
                background-image: linear-gradient(
                    90deg,
                    rgba(255, 255, 255, 0) 0,
                    rgba(255, 255, 255, 0.05) 20%,
                    rgba(255, 255, 255, 0.1) 60%,
                    rgba(255, 255, 255, 0)
                );
                animation: shimmer 2s infinite;
            }
            @keyframes shimmer { 100% { transform: translateX(100%); } }
            
            .no-results {
                grid-column: 1 / -1;
                text-align: center;
                padding: 40px;
                color: #666;
                font-size: 1.2rem;
            }
        `;
        const style = document.createElement('style');
        style.id = 'aegis-styles';
        style.textContent = css;
        document.head.appendChild(style);
    }

    // ==========================================
    // 📡 2. الخوارزمية (Fetching Logic)
    // ==========================================
    async fetchData() {
        if (this.state.loading || !this.state.hasNext) return;
        this.state.loading = true;

        const grid = document.getElementById('animeGrid');
        
        if (this.state.page === 1) {
            this.renderSkeleton();
        }

        const cacheKey = `V40_P${this.state.page}_S${this.state.searchQuery || 'ALL'}`;
        const cached = this.cacheSystem.load(cacheKey);

        if (cached) {
            if (this.state.page === 1) grid.innerHTML = '';
            this.render(cached);
            this.state.page++;
            this.state.loading = false;
            return;
        }

        const query = `
            query ($p: Int, $s: String) {
                Page(page: $p, perPage: ${AEGIS_CONFIG.PAGE_SIZE}) {
                    pageInfo { hasNextPage }
                    media(
                        search: $s, 
                        type: ANIME, 
                        sort: [TRENDING_DESC, POPULARITY_DESC], 
                        isAdult: false
                    ) {
                        id
                        title { userPreferred }
                        coverImage { extraLarge }
                        averageScore
                        status
                        episodes
                        format
                        nextAiringEpisode { episode timeUntilAiring }
                    }
                }
            }
        `;

        try {
            const res = await fetch(AEGIS_CONFIG.API, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ query, variables: { p: this.state.page, s: this.state.searchQuery } })
            });

            const { data } = await res.json();
            
            if (!data || !data.Page || !data.Page.media) throw new Error("No Data");

            if (this.state.page === 1) grid.innerHTML = ''; 
            
            const list = data.Page.media;
            
            if (list.length === 0 && this.state.page === 1) {
                grid.innerHTML = '<div class="no-results">No anime found... try another search!</div>';
            } else {
                this.cacheSystem.save(cacheKey, list);
                this.render(list);
            }
            
            this.state.hasNext = data.Page.pageInfo.hasNextPage;
            this.state.page++;

        } catch (e) { 
            console.error("Aegis Error:", e);
            if (this.state.page === 1) grid.innerHTML = '<div class="no-results">Connection Error. Please retry.</div>';
        } finally { 
            this.state.loading = false; 
            const skeletons = document.querySelectorAll('.skeleton-card');
            skeletons.forEach(s => s.remove());
        }
    }

    // ==========================================
    // 💀 3. نظام الهيكل العظمي (Skeleton UI)
    // ==========================================
    renderSkeleton() {
        const grid = document.getElementById('animeGrid');
        if (!grid) return;
        let html = '';
        for(let i=0; i<10; i++) {
            html += `<div class="skeleton-card"></div>`;
        }
        grid.innerHTML = html;
    }

    // ==========================================
    // 🖥️ 4. العرض (Rendering)
    // ==========================================
    render(list) {
        const grid = document.getElementById('animeGrid');
        if (!grid) return;

        const fragment = document.createDocumentFragment();

        list.forEach((anime, index) => {
            const card = document.createElement('div');
            card.className = 'aegis-card';
            card.style.transitionDelay = `${(index % 10) * 50}ms`;

            let nextEpInfo = '';
            let isAiring = anime.status === 'RELEASING';
            
            if (anime.nextAiringEpisode) {
                const seconds = anime.nextAiringEpisode.timeUntilAiring;
                const days = Math.floor(seconds / (3600 * 24));
                const hours = Math.floor((seconds % (3600 * 24)) / 3600);
                nextEpInfo = days === 0 ? `EP ${anime.nextAiringEpisode.episode} in ${hours}h` : `EP ${anime.nextAiringEpisode.episode} in ${days}d`;
            } else if (isAiring) {
                nextEpInfo = 'AIRING';
            }

            // تم هنا تعديل دقة الصورة لـ extraLarge وتغيير الصورة البديلة (Placeholder)
            card.innerHTML = `
                <img src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=" 
                     data-src="${anime.coverImage.extraLarge}" 
                     class="card-image" alt="${anime.title.userPreferred}">
                
                ${nextEpInfo ? `
                <div class="live-badge">
                    <div class="live-dot"></div> ${nextEpInfo}
                </div>` : ''}

                <div class="card-info">
                    <h3 class="card-title">${anime.title.userPreferred}</h3>
                    <div class="meta-row">
                        <span>★ ${(anime.averageScore/10).toFixed(1) || '0.0'}</span>
                        <span>${anime.format || 'TV'} • ${anime.episodes || '?'} Eps</span>
                    </div>
                </div>
            `;

            // إصلاح التفاعل والنقل الموحد
            card.addEventListener('click', () => {
                if (navigator.vibrate) navigator.vibrate(15);
                card.style.transform = "scale(0.96)";
                
                setTimeout(() => {
                    // تحويل المعرف إلى Base64 ليتوافق مع نظام صفحة anime.html
                    const encodedId = btoa(anime.id.toString());
                    window.location.href = `anime.html?id=${encodedId}`;
                }, 150);
            });

            fragment.appendChild(card);
            this.lazyLoad(card);
        });

        grid.appendChild(fragment);
        
        requestAnimationFrame(() => {
             grid.querySelectorAll('.aegis-card:not(.visible)').forEach(c => c.classList.add('visible'));
        });
    }

    lazyLoad(card) {
        const img = card.querySelector('img');
        const observer = new IntersectionObserver((entries, obs) => {
            entries.forEach(e => {
                if (e.isIntersecting) {
                    img.src = img.dataset.src;
                    img.onload = () => img.classList.add('loaded');
                    obs.disconnect();
                }
            });
        }, { rootMargin: "300px" }); 
        observer.observe(card);
    }

    // ==========================================
    // 🧠 5. الذكاء الاصطناعي (Smart Suggestions)
    // ==========================================
    async fetchSuggestions(query) {
        // إفراغ المقترحات إذا كان النص قصيراً
        const box = document.getElementById('suggestionsBox');
        if (!query || query.length < 1) {
            if (box) { 
                box.innerHTML = ''; 
                box.classList.remove('active'); 
            }
            return;
        }

        const gql = `
        query ($s: String) {
            Page(page: 1, perPage: 6) {
                media(search: $s, type: ANIME, sort: SEARCH_MATCH, isAdult: false) {
                    id
                    title { userPreferred }
                    coverImage { medium }
                    seasonYear
                    format
                    averageScore
                }
            }
        }`;

        try {
            const res = await fetch(AEGIS_CONFIG.API, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ query: gql, variables: { s: query } })
            });

            const { data } = await res.json();
            const list = data?.Page?.media || [];
            this.renderSuggestions(list);
        } catch (e) { 
            console.warn("Suggestion fetch error", e); 
        }
    }

    renderSuggestions(list) {
        const box = document.getElementById('suggestionsBox');
        if (!box) return;

        if (list.length === 0) {
            box.classList.remove('active');
            return;
        }

        box.innerHTML = list.map(anime => `
            <div class="suggestion-item" onclick="window.location.href='anime.html?id=${btoa(anime.id)}'">
                <img src="${anime.coverImage.medium}" class="suggestion-img" alt="${anime.title.userPreferred}">
                <div class="suggestion-info">
                    <div class="suggestion-title">${anime.title.userPreferred}</div>
                    <div class="suggestion-meta">
                        ${anime.seasonYear ? `<span class="suggestion-year">${anime.seasonYear}</span>` : ''}
                        <span>${anime.format || 'TV'}</span>
                        <span>★ ${(anime.averageScore / 10).toFixed(1)}</span>
                    </div>
                </div>
            </div>
        `).join('');
        
        box.classList.add('active');
    }

    // ==========================================
    // 🎮 6. التفاعلات (Interactions)
    // ==========================================
    setupInteractions() {
        window.addEventListener('scroll', () => {
            if (this.state.loading) return;
            if ((window.innerHeight + window.scrollY) >= document.body.offsetHeight - 800) {
                this.fetchData();
            }
        });
        
        const searchInput = document.getElementById('searchInput');
        const suggestionsBox = document.getElementById('suggestionsBox');

        if(searchInput) {
            let searchTimeout;
            let suggestTimeout;

            searchInput.addEventListener('input', (e) => {
                const val = e.target.value.trim();
                
                // 1. اقتراحات فورية (Fast)
                clearTimeout(suggestTimeout);
                suggestTimeout = setTimeout(() => this.fetchSuggestions(val), 250);

                // 2. بحث كامل في الشبكة (Slower)
                clearTimeout(searchTimeout);
                searchTimeout = setTimeout(() => {
                    this.state.searchQuery = val === '' ? null : val;
                    this.state.page = 1;
                    this.state.hasNext = true;
                    document.getElementById('animeGrid').innerHTML = '';
                    this.fetchData();
                    
                    // إخفاء المقترحات عند بدء البحث الكامل
                    if (suggestionsBox) suggestionsBox.classList.remove('active');
                }, 800);
            });

            // إغلاق المقترحات عند النقر خارجها
            document.addEventListener('click', (e) => {
                if (suggestionsBox && !searchInput.contains(e.target) && !suggestionsBox.contains(e.target)) {
                    suggestionsBox.classList.remove('active');
                }
            });

            // إعادة الفتح عند التركيز
            searchInput.addEventListener('focus', () => {
                if (suggestionsBox && suggestionsBox.innerHTML.trim() !== '') {
                    suggestionsBox.classList.add('active');
                }
            });
        }
    }
}

// تشغيل المحرك عند جاهزية الصفحة
document.addEventListener('DOMContentLoaded', () => new AegisEngine());