// Gaokao Choice Query Application Logic

// DOM Elements
const scoreInput = document.getElementById('score-input');
const rankInput = document.getElementById('rank-input');
const rankInputGroup = document.getElementById('rank-input-group');
const scoreInputGroup = document.getElementById('score-input-group');
const modeRankBtn = document.getElementById('mode-rank');
const modeScoreBtn = document.getElementById('mode-score');
const conversionInfo = document.getElementById('conversion-info');

const rangeSlider = document.getElementById('range-slider');
const rangeValueDisplay = document.getElementById('range-value-display');
const scoreIntervalDisplay = document.getElementById('score-interval-display');
const keywordSearch = document.getElementById('keyword-search');
const sortSelect = document.getElementById('sort-select');
const resultsListContainer = document.getElementById('results-list-container');
const loadMoreBtn = document.getElementById('load-more-btn');
const loadMoreContainer = document.getElementById('load-more-container');
const displayCountEl = document.getElementById('display-count');

// Stats Counters
const statCountAll = document.getElementById('stat-count-all');
const statCountChong = document.getElementById('stat-count-chong');
const statCountWen = document.getElementById('stat-count-wen');
const statCountBao = document.getElementById('stat-count-bao');

// Filter Containers & Tabs
const categoryFiltersContainer = document.getElementById('category-filters-container');
const strategyTabs = document.getElementById('strategy-tabs');

// Application State
let state = {
    queryMode: 'RANK', // 'RANK' or 'SCORE'
    score: 580,
    rank: 25000,
    equivalentScore: 580, // Mapped score used for queries
    interval: 20,
    category: 'ALL',
    strategy: 'ALL',
    keyword: '',
    sortBy: 'score-desc',
    currentPage: 1,
    itemsPerPage: 15 // Number of colleges to display per page
};

// Cached results to avoid re-calculating on simple page loads
let filteredResults = [];
let groupedResults = []; // Grouped by college for display

// Translation helper functions using GAOKAO_SEGMENTS
function getScoreFromRank(rank) {
    if (!rank || rank < 1) return 150;
    for (let i = 0; i < GAOKAO_SEGMENTS.length; i++) {
        const [score, cumulativeRank] = GAOKAO_SEGMENTS[i];
        if (cumulativeRank >= rank) {
            return score;
        }
    }
    if (GAOKAO_SEGMENTS.length > 0) {
        return GAOKAO_SEGMENTS[GAOKAO_SEGMENTS.length - 1][0];
    }
    return 150;
}

function getRankFromScore(score) {
    if (!score || score < 150) return 700000;
    if (score > 750) score = 750;
    for (let i = 0; i < GAOKAO_SEGMENTS.length; i++) {
        const [s, cumulativeRank] = GAOKAO_SEGMENTS[i];
        if (s === score) {
            return cumulativeRank;
        }
    }
    let closestRank = 700000;
    let minDiff = Infinity;
    for (let i = 0; i < GAOKAO_SEGMENTS.length; i++) {
        const [s, cumulativeRank] = GAOKAO_SEGMENTS[i];
        const diff = Math.abs(s - score);
        if (diff < minDiff) {
            minDiff = diff;
            closestRank = cumulativeRank;
        }
    }
    return closestRank;
}

function updateEquivalentScore() {
    if (state.queryMode === 'RANK') {
        state.equivalentScore = getScoreFromRank(state.rank);
        conversionInfo.innerHTML = `2026年位次 <strong style="color: #ffffff;">${state.rank.toLocaleString()}</strong> 位 折合2025年等效分: <strong style="color: var(--color-wen); font-size: 14px;">${state.equivalentScore} 分</strong>`;
    } else {
        state.equivalentScore = state.score;
        const eqRank = getRankFromScore(state.score);
        conversionInfo.innerHTML = `2026年成绩 <strong style="color: #ffffff;">${state.score}</strong> 分 折合2025年等效位次: <strong style="color: var(--color-wen); font-size: 14px;">${eqRank.toLocaleString()} 位</strong>`;
    }
}

// Initialize Application
function init() {
    setupEventListeners();
    readURLParams();
    updateEquivalentScore();
    triggerFilterUpdate();
}

// Setup all event listeners
function setupEventListeners() {
    // Mode Buttons
    modeRankBtn.addEventListener('click', () => {
        state.queryMode = 'RANK';
        modeRankBtn.classList.add('active');
        modeScoreBtn.classList.remove('active');
        rankInputGroup.style.display = 'block';
        scoreInputGroup.style.display = 'none';
        state.currentPage = 1;
        updateEquivalentScore();
        updateURLParams();
        triggerFilterUpdate();
    });

    modeScoreBtn.addEventListener('click', () => {
        state.queryMode = 'SCORE';
        modeRankBtn.classList.remove('active');
        modeScoreBtn.classList.add('active');
        rankInputGroup.style.display = 'none';
        scoreInputGroup.style.display = 'block';
        state.currentPage = 1;
        updateEquivalentScore();
        updateURLParams();
        triggerFilterUpdate();
    });

    // Score Input
    scoreInput.addEventListener('input', (e) => {
        let value = parseInt(e.target.value);
        if (isNaN(value)) return;
        if (value < 150) value = 150;
        if (value > 750) value = 750;
        state.score = value;
        state.currentPage = 1;
        updateEquivalentScore();
        updateURLParams();
        triggerFilterUpdate();
    });

    scoreInput.addEventListener('blur', (e) => {
        let value = parseInt(e.target.value);
        if (isNaN(value) || value < 150) value = 150;
        if (value > 750) value = 750;
        e.target.value = value;
        state.score = value;
        state.currentPage = 1;
        updateEquivalentScore();
        updateURLParams();
        triggerFilterUpdate();
    });

    // Rank Input
    rankInput.addEventListener('input', (e) => {
        let value = parseInt(e.target.value);
        if (isNaN(value)) return;
        if (value < 1) value = 1;
        if (value > 700000) value = 700000;
        state.rank = value;
        state.currentPage = 1;
        updateEquivalentScore();
        updateURLParams();
        triggerFilterUpdate();
    });

    rankInput.addEventListener('blur', (e) => {
        let value = parseInt(e.target.value);
        if (isNaN(value) || value < 1) value = 1;
        if (value > 700000) value = 700000;
        e.target.value = value;
        state.rank = value;
        state.currentPage = 1;
        updateEquivalentScore();
        updateURLParams();
        triggerFilterUpdate();
    });

    // Range Slider
    rangeSlider.addEventListener('input', (e) => {
        const value = parseInt(e.target.value);
        state.interval = value;
        state.currentPage = 1;
        rangeValueDisplay.textContent = `±${value} 分`;
        updateURLParams();
        triggerFilterUpdate();
    });

    // Category Buttons
    categoryFiltersContainer.addEventListener('click', (e) => {
        const btn = e.target.closest('.cat-btn');
        if (!btn) return;
        
        categoryFiltersContainer.querySelectorAll('.cat-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        
        state.category = btn.getAttribute('data-cat');
        state.currentPage = 1;
        updateURLParams();
        triggerFilterUpdate();
    });

    // Keyword Search (with debounce)
    let searchDebounceTimeout;
    keywordSearch.addEventListener('input', (e) => {
        clearTimeout(searchDebounceTimeout);
        searchDebounceTimeout = setTimeout(() => {
            state.keyword = e.target.value.trim().toLowerCase();
            state.currentPage = 1;
            triggerFilterUpdate();
        }, 250);
    });

    // Sort Dropdown
    sortSelect.addEventListener('change', (e) => {
        state.sortBy = e.target.value;
        state.currentPage = 1;
        triggerFilterUpdate();
    });

    // Strategy Tabs (Chong/Wen/Bao/All)
    strategyTabs.addEventListener('click', (e) => {
        const tab = e.target.closest('.tab-btn');
        if (!tab) return;
        
        strategyTabs.querySelectorAll('.tab-btn').forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        
        state.strategy = tab.getAttribute('data-strategy');
        state.currentPage = 1;
        renderResults();
    });

    // Load More Button
    loadMoreBtn.addEventListener('click', () => {
        state.currentPage++;
        renderResults(true); // Append results
    });
}

// Read URL parameters for sharing / state persistence
function readURLParams() {
    const params = new URLSearchParams(window.location.search);
    if (params.has('mode')) {
        const m = params.get('mode');
        if (m === 'RANK' || m === 'SCORE') {
            state.queryMode = m;
        }
    }
    if (params.has('score')) {
        const s = parseInt(params.get('score'));
        if (s >= 150 && s <= 750) {
            state.score = s;
            scoreInput.value = s;
        }
    }
    if (params.has('rank')) {
        const r = parseInt(params.get('rank'));
        if (r >= 1 && r <= 700000) {
            state.rank = r;
            rankInput.value = r;
        }
    }
    if (params.has('interval')) {
        const i = parseInt(params.get('interval'));
        if (i >= 5 && i <= 50) {
            state.interval = i;
            rangeSlider.value = i;
            rangeValueDisplay.textContent = `±${i} 分`;
        }
    }
    if (params.has('cat')) {
        const c = params.get('cat');
        if (GAOKAO_CATEGORIES[c] || c === 'ALL') {
            state.category = c;
            categoryFiltersContainer.querySelectorAll('.cat-btn').forEach(b => {
                if (b.getAttribute('data-cat') === c) {
                    b.classList.add('active');
                } else {
                    b.classList.remove('active');
                }
            });
        }
    }

    // Toggle DOM panels
    if (state.queryMode === 'RANK') {
        rankInputGroup.style.display = 'block';
        scoreInputGroup.style.display = 'none';
        modeRankBtn.classList.add('active');
        modeScoreBtn.classList.remove('active');
    } else {
        rankInputGroup.style.display = 'none';
        scoreInputGroup.style.display = 'block';
        modeRankBtn.classList.remove('active');
        modeScoreBtn.classList.add('active');
    }
}

// Update URL params for sharing
function updateURLParams() {
    const params = new URLSearchParams();
    params.set('mode', state.queryMode);
    if (state.queryMode === 'RANK') {
        params.set('rank', state.rank);
    } else {
        params.set('score', state.score);
    }
    params.set('interval', state.interval);
    if (state.category !== 'ALL') {
        params.set('cat', state.category);
    }
    const newUrl = `${window.location.pathname}?${params.toString()}`;
    window.history.replaceState({}, '', newUrl);
}

// Process and Filter Data
function triggerFilterUpdate() {
    const U = state.equivalentScore;
    const D = state.interval;
    const minS = U - D;
    const maxS = U + D;
    
    // Update interval displays
    scoreIntervalDisplay.textContent = `${minS} - ${maxS} 分`;
    
    // Define the strategy ranges based on dynamic delta
    const stableDelta = Math.max(3, Math.round(D * 0.25));
    
    // Filter raw data list
    let list = [];
    
    // Temporary variables for counts
    let countAll = 0;
    let countChong = 0;
    let countWen = 0;
    let countBao = 0;
    
    // Keyword parsing (support multiple space-separated keywords)
    const keywords = state.keyword ? state.keyword.split(/\s+/).filter(k => k.length > 0) : [];
    
    // Loop through colleges and majors
    for (const college of GAOKAO_DATA) {
        // Quick filter on college level keywords if we want, but check together
        const collegeMatchesKeywords = keywords.length === 0 || keywords.every(kw => 
            college.n.toLowerCase().includes(kw) || college.c.toLowerCase().includes(kw)
        );
        
        let matchedMajors = [];
        
        for (const major of college.m) {
            // 1. Score range filter
            if (!major.s || major.s < minS || major.s > maxS) {
                continue;
            }
            
            // 2. Category filter
            if (state.category !== 'ALL' && !major.g.includes(state.category)) {
                continue;
            }
            
            // 3. Keyword filter
            if (keywords.length > 0) {
                // Check if all keywords are matched by college name/code or major name/code
                const combinedText = `${college.n} ${college.c} ${major.n} ${major.c}`.toLowerCase();
                const matchesKeywords = keywords.every(kw => combinedText.includes(kw));
                if (!matchesKeywords) {
                    continue;
                }
            }
            
            // Determine strategy type (Chong/Wen/Bao)
            let strategyType = 'BAO';
            if (major.s > U) {
                strategyType = 'CHONG';
            } else if (major.s >= U - stableDelta) {
                strategyType = 'WEN';
            }
            
            // Count stats before filtering strategy tabs
            countAll++;
            if (strategyType === 'CHONG') countChong++;
            else if (strategyType === 'WEN') countWen++;
            else if (strategyType === 'BAO') countBao++;
            
            // Attach temporary college metadata for sorting and filtering
            matchedMajors.push({
                ...major,
                strategyType: strategyType,
                collegeName: college.n,
                collegeCode: college.c
            });
        }
        
        if (matchedMajors.length > 0) {
            list = list.concat(matchedMajors);
        }
    }
    
    // Update stats counters in UI
    statCountAll.textContent = countAll;
    statCountChong.textContent = countChong;
    statCountWen.textContent = countWen;
    statCountBao.textContent = countBao;
    
    // Save to global filtered list
    filteredResults = list;
    
    // Perform Sort
    sortResults();
    
    // Group and Render
    renderResults();
}

// Sort the filtered results list
function sortResults() {
    if (state.sortBy === 'score-desc') {
        // Sort by score descending (high to low), then rank ascending (better rank first)
        filteredResults.sort((a, b) => b.s - a.s || a.r - b.r);
    } else if (state.sortBy === 'rank-asc') {
        // Sort by rank ascending (better rank first)
        filteredResults.sort((a, b) => a.r - b.r);
    } else if (state.sortBy === 'plan-desc') {
        // Sort by plan count descending
        filteredResults.sort((a, b) => b.p - a.p || b.s - a.s);
    }
}

// Group results by college and render them
function renderResults(append = false) {
    if (!append) {
        resultsListContainer.innerHTML = '';
    }
    
    // Filter based on strategy tab selection
    let displayList = filteredResults;
    if (state.strategy !== 'ALL') {
        displayList = filteredResults.filter(item => item.strategyType === state.strategy);
    }
    
    // Update Display Count Header
    displayCountEl.textContent = `共找到 ${displayList.length} 个选择`;
    
    if (displayList.length === 0) {
        resultsListContainer.innerHTML = `
            <div class="empty-state glass-panel">
                <div class="empty-icon">📂</div>
                <div class="empty-title">未找到匹配的录取志愿</div>
                <div class="empty-desc">请尝试调整您的分数、放宽查询区间，或清空筛选大类与检索关键字。</div>
            </div>
        `;
        loadMoreContainer.style.display = 'none';
        return;
    }
    
    // Group display list by college code
    const grouped = [];
    const collegeMap = new Map();
    
    for (const item of displayList) {
        if (!collegeMap.has(item.collegeCode)) {
            const groupObj = {
                collegeCode: item.collegeCode,
                collegeName: item.collegeName,
                majors: []
            };
            grouped.push(groupObj);
            collegeMap.set(item.collegeCode, groupObj);
        }
        collegeMap.get(item.collegeCode).majors.push(item);
    }
    
    // Implement Paginated rendering of colleges
    const totalColleges = grouped.length;
    const startIndex = append ? (state.currentPage - 1) * state.itemsPerPage : 0;
    const endIndex = Math.min(startIndex + state.itemsPerPage, totalColleges);
    
    const pageColleges = grouped.slice(startIndex, endIndex);
    
    // Render the colleges and their majors
    const fragment = document.createDocumentFragment();
    
    for (const col of pageColleges) {
        const colBlock = document.createElement('div');
        colBlock.className = 'college-block';
        
        // Count chong/wen/bao majors in this college block to show as a badge
        const cCount = col.majors.filter(m => m.strategyType === 'CHONG').length;
        const wCount = col.majors.filter(m => m.strategyType === 'WEN').length;
        const bCount = col.majors.filter(m => m.strategyType === 'BAO').length;
        
        let badgesHtml = '';
        if (cCount > 0) badgesHtml += `<span class="badge" style="background: var(--bg-chong); color: var(--color-chong); border: 1px solid var(--border-chong); margin-left: 4px;">冲:${cCount}</span>`;
        if (wCount > 0) badgesHtml += `<span class="badge" style="background: var(--bg-wen); color: var(--color-wen); border: 1px solid var(--border-wen); margin-left: 4px;">稳:${wCount}</span>`;
        if (bCount > 0) badgesHtml += `<span class="badge" style="background: var(--bg-bao); color: var(--color-bao); border: 1px solid var(--border-bao); margin-left: 4px;">保:${bCount}</span>`;
        
        // Header card
        const headerCard = document.createElement('div');
        headerCard.className = 'college-header-card';
        headerCard.innerHTML = `
            <div class="college-name-section">
                <span class="college-code">${col.collegeCode}</span>
                <span class="college-name">${col.collegeName}</span>
                <span style="font-size: 13px; color: var(--text-secondary); margin-left: 10px;">(${col.majors.length} 个计划)</span>
            </div>
            <div class="college-meta">
                ${badgesHtml}
            </div>
        `;
        colBlock.appendChild(headerCard);
        
        // Majors container
        const majorsList = document.createElement('div');
        majorsList.className = 'college-majors-list';
        
        for (const major of col.majors) {
            const row = document.createElement('div');
            row.className = 'major-row';
            
            // Map category abbreviations to badges
            const catBadges = major.g.map(c => {
                const name = GAOKAO_CATEGORIES[c] || '其他';
                return `<span class="badge cat">${name}</span>`;
            }).join(' ');
            
            // Strategy tag label
            let strategyTag = '';
            if (major.strategyType === 'CHONG') {
                strategyTag = '<span class="type-tag chong">冲</span>';
            } else if (major.strategyType === 'WEN') {
                strategyTag = '<span class="type-tag wen">稳</span>';
            } else {
                strategyTag = '<span class="type-tag bao">保</span>';
            }
            
            row.innerHTML = `
                <div class="major-code">${major.c}</div>
                <div class="major-name-container">
                    <div class="major-name">${major.n}</div>
                    <div class="major-categories">${catBadges}</div>
                </div>
                <div class="major-plan">${major.p} 人</div>
                <div class="major-rank">${major.r.toLocaleString()} 位</div>
                <div class="major-score">${major.s} 分</div>
                ${strategyTag}
            `;
            majorsList.appendChild(row);
        }
        
        colBlock.appendChild(majorsList);
        fragment.appendChild(colBlock);
    }
    
    resultsListContainer.appendChild(fragment);
    
    // Handle pagination button visibility
    if (endIndex < totalColleges) {
        loadMoreContainer.style.display = 'flex';
    } else {
        loadMoreContainer.style.display = 'none';
    }
}

// Start application after page load
window.addEventListener('DOMContentLoaded', () => {
    // Wait briefly to make sure data.js is loaded
    if (typeof GAOKAO_DATA !== 'undefined') {
        init();
    } else {
        resultsListContainer.innerHTML = `
            <div class="empty-state glass-panel">
                <div class="empty-icon" style="color: var(--color-chong);">⚠️</div>
                <div class="empty-title">数据文件加载失败</div>
                <div class="empty-desc">未能在当前目录下找到 data.js 数据文件。请确认是否成功运行 preprocess.py。</div>
            </div>
        `;
    }
});
