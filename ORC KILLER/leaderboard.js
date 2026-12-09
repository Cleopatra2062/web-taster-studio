/* ==========================================
   HỆ THỐNG QUẢN LÝ BẢNG XẾP HẠNG TOP 10
   - Hoạt động mượt mà trên máy (localStorage)
   - Sẵn sàng kết nối Firebase khi bạn dán URL mới vào LEADERBOARD_FIREBASE_URL
   ========================================== */

const LEADERBOARD_FIREBASE_URL = ""; // Để trống khi chưa có URL Firebase mới
const LOCAL_STORAGE_LB_KEY = "orc_killer_leaderboard_v2";

let currentPlayerName = "Chiến Binh";
let leaderboardData = [];
let currentSortMode = 'TIME'; // 'TIME' hoặc 'KILLS'
let currentMapFilter = 'ALL';
let currentHeroFilter = 'ALL';
let isSavingScore = false;

const HERO_DISPLAY_MAP = {
    'GUNNER': '<span style="color:#fde047;" title="Xạ Thủ Vàng">🎯 Xạ Thủ</span>',
    'MAGE': '<span style="color:#c084fc;" title="Pháp Sư Tím">🔮 Pháp Sư</span>',
    'KNIGHT': '<span style="color:#60a5fa;" title="Hiệp Sĩ Kiếm">⚔️ Hiệp Sĩ</span>'
};

const MAP_DISPLAY_MAP = {
    'FOREST': '<span style="color:#4ade80;">🌲 Rừng rậm</span>',
    'DESERT': '<span style="color:#fbbf24;">🏜️ Sa mạc</span>',
    'HELL': '<span style="color:#f87171;">🔥 Địa ngục</span>',
    'CRYSTAL_RIFT': '<span style="color:#d8b4fe;">💎 Tinh thể</span>',
    'CYBER_TUNDRA': '<span style="color:#38bdf8;">🌐 Cyber</span>',
    'SNOW_TUNDRA': '<span style="color:#e2e8f0;">❄️ Tuyết</span>'
};

function formatSurvivalTime(seconds) {
    let mins = Math.floor(seconds / 60).toString().padStart(2, '0');
    let secs = Math.floor(seconds % 60).toString().padStart(2, '0');
    return `${mins}:${secs}`;
}

function escapeLbHtml(unsafe) {
    return (unsafe || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
}

// Xóa sạch bộ nhớ đệm của hệ thống cũ (Review + Leaderboard v1)
function clearLegacyLeaderboardCache() {
    localStorage.removeItem('orc_killer_leaderboard');
    localStorage.removeItem('orc_killer_reviews');
    localStorage.removeItem('orc_killer_device_id');
}

// Cập nhật tên người hạng 1 (theo số quái diệt) lên nút Bảng Xếp Hạng
function updateTop1KillerBadge() {
    const badge = document.getElementById('top1KillerBadge');
    if (!badge) return;

    if (leaderboardData.length === 0) {
        badge.innerHTML = '👑 Chưa có';
        badge.title = 'Chưa có kỷ lục nào';
        return;
    }

    let topKiller = [...leaderboardData].sort((a, b) => {
        if (b.kills !== a.kills) return b.kills - a.kills;
        return b.time - a.time;
    })[0];

    badge.innerHTML = `👑 ${escapeLbHtml(topKiller.name)}`;
    badge.title = `Top 1 Diệt Quái: ${topKiller.name} (${topKiller.kills} quái)`;
}

// Tải dữ liệu BXH (Ưu tiên Firebase nếu có URL, mặc định dùng localStorage)
async function loadLeaderboard() {
    if (LEADERBOARD_FIREBASE_URL && LEADERBOARD_FIREBASE_URL.trim() !== "") {
        const tbody = document.getElementById('leaderboardBody');
        if (tbody) {
            tbody.innerHTML = `<tr><td colspan="6" style="text-align: center; color: #38bdf8; padding: 16px;"><i class="fa-solid fa-spinner fa-spin"></i> Đang tải dữ liệu...</td></tr>`;
        }
        try {
            const res = await fetch(`${LEADERBOARD_FIREBASE_URL}/leaderboard.json`);
            if (res.ok) {
                const data = await res.json();
                if (data && typeof data === 'object') {
                    leaderboardData = Object.entries(data).map(([key, val]) => ({
                        ...val,
                        firebaseKey: key
                    }));
                    localStorage.setItem(LOCAL_STORAGE_LB_KEY, JSON.stringify(leaderboardData));
                } else {
                    leaderboardData = [];
                    localStorage.removeItem(LOCAL_STORAGE_LB_KEY);
                }
                renderLeaderboard();
                return;
            }
        } catch (err) {
            console.warn("Không kết nối được Firebase, dùng dữ liệu cục bộ:", err);
        }
    }

    // Đọc từ localStorage
    const saved = localStorage.getItem(LOCAL_STORAGE_LB_KEY);
    if (saved) {
        try {
            leaderboardData = JSON.parse(saved);
        } catch (e) {
            leaderboardData = [];
        }
    } else {
        leaderboardData = [];
    }
    renderLeaderboard();
}

// Tìm bản ghi trùng tên trên BXH (không phân biệt hoa thường)
function findExistingPlayerByName(name) {
    const cleanName = (name || "").trim().toLowerCase();
    return leaderboardData.find(entry => (entry.name || "").trim().toLowerCase() === cleanName);
}

// Lưu hoặc cập nhật kỷ lục mới
async function addScoreToLeaderboard(name, timeSurvived, kills, heroClass, mapType) {
    if (isSavingScore) return;
    isSavingScore = true;

    const finalName = (name || "Chiến Binh").trim();
    const newTime = Math.floor(timeSurvived);
    const newKills = kills || 0;

    await loadLeaderboard();

    const existingIndex = leaderboardData.findIndex(
        entry => (entry.name || "").trim().toLowerCase() === finalName.toLowerCase()
    );

    const hasFirebase = LEADERBOARD_FIREBASE_URL && LEADERBOARD_FIREBASE_URL.trim() !== "";

    if (existingIndex !== -1) {
        const oldEntry = leaderboardData[existingIndex];
        const isNewRecordBetter = (newKills > oldEntry.kills) || (newKills === oldEntry.kills && newTime > oldEntry.time);

        if (!isNewRecordBetter) {
            isSavingScore = false;
            return;
        }

        const updatedEntry = {
            name: oldEntry.name,
            time: newTime,
            kills: newKills,
            hero: heroClass || "GUNNER",
            map: mapType || "FOREST",
            timestamp: Date.now()
        };

        leaderboardData[existingIndex] = { ...updatedEntry, firebaseKey: oldEntry.firebaseKey };
        localStorage.setItem(LOCAL_STORAGE_LB_KEY, JSON.stringify(leaderboardData));
        renderLeaderboard();

        if (hasFirebase && oldEntry.firebaseKey) {
            try {
                await fetch(`${LEADERBOARD_FIREBASE_URL}/leaderboard/${oldEntry.firebaseKey}.json`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(updatedEntry)
                });
                await loadLeaderboard();
            } catch (err) {
                console.error("Lỗi cập nhật Firebase:", err);
            }
        }
        isSavingScore = false;
    } else {
        const newEntry = {
            name: finalName,
            time: newTime,
            kills: newKills,
            hero: heroClass || "GUNNER",
            map: mapType || "FOREST",
            timestamp: Date.now()
        };

        leaderboardData.push(newEntry);
        localStorage.setItem(LOCAL_STORAGE_LB_KEY, JSON.stringify(leaderboardData));
        renderLeaderboard();

        if (hasFirebase) {
            try {
                await fetch(`${LEADERBOARD_FIREBASE_URL}/leaderboard.json`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(newEntry)
                });
                await loadLeaderboard();
            } catch (err) {
                console.error("Lỗi lưu mới lên Firebase:", err);
            }
        }
        isSavingScore = false;
    }
}

// Hiển thị danh sách Top 10 lên bảng
function renderLeaderboard() {
    updateTop1KillerBadge();

    const tbody = document.getElementById('leaderboardBody');
    if (!tbody) return;

    tbody.innerHTML = '';

    let filteredData = leaderboardData.filter(entry => {
        let matchMap = (currentMapFilter === 'ALL') || (entry.map === currentMapFilter);
        let matchHero = (currentHeroFilter === 'ALL') || (entry.hero === currentHeroFilter);
        return matchMap && matchHero;
    });

    if (filteredData.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6" style="text-align: center; color: #64748b; padding: 20px;">Chưa có dữ liệu kỷ lục nào. Hãy là người đầu tiên ghi danh!</td></tr>`;
        return;
    }

    let sorted = [...filteredData].sort((a, b) => {
        if (currentSortMode === 'TIME') {
            if (b.time !== a.time) return b.time - a.time;
            return b.kills - a.kills;
        } else {
            if (b.kills !== a.kills) return b.kills - a.kills;
            return b.time - a.time;
        }
    });

    let top10 = sorted.slice(0, 10);

    top10.forEach((entry, index) => {
        const tr = document.createElement('tr');
        let rankClass = '';
        let rankDisplay = index + 1;

        if (index === 0) { rankClass = 'rank-1'; rankDisplay = '🥇'; }
        else if (index === 1) { rankClass = 'rank-2'; rankDisplay = '🥈'; }
        else if (index === 2) { rankClass = 'rank-3'; rankDisplay = '🥉'; }

        const heroBadge = HERO_DISPLAY_MAP[entry.hero] || '<span style="color:#94a3b8;">-</span>';
        const mapBadge = MAP_DISPLAY_MAP[entry.map] || '<span style="color:#94a3b8;">-</span>';

        tr.innerHTML = `
            <td class="rank-col ${rankClass}">${rankDisplay}</td>
            <td style="font-weight: bold; color: #f8fafc; max-width: 110px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" title="${escapeLbHtml(entry.name)}">
                ${escapeLbHtml(entry.name)}
            </td>
            <td style="text-align: center; white-space: nowrap;">${heroBadge}</td>
            <td style="text-align: center; white-space: nowrap;">${mapBadge}</td>
            <td style="text-align: center; color: #67e8f9; font-weight: bold;">${formatSurvivalTime(entry.time)}</td>
            <td style="text-align: right; color: #fbbf24; font-weight: bold;">${entry.kills}</td>
        `;
        tbody.appendChild(tr);
    });
}

// Khởi tạo các nút điều khiển Bảng Xếp Hạng
function initLeaderboardSystem() {
    clearLegacyLeaderboardCache();

    const sortByTimeBtn = document.getElementById('sortByTimeBtn');
    const sortByKillsBtn = document.getElementById('sortByKillsBtn');
    const filterMapSelect = document.getElementById('filterMapSelect');
    const filterHeroSelect = document.getElementById('filterHeroSelect');
    const openLeaderboardBtn = document.getElementById('openLeaderboardBtn');
    const closeLeaderboardBtn = document.getElementById('closeLeaderboardBtn');
    const refreshLeaderboardBtn = document.getElementById('refreshLeaderboardBtn');
    const leaderboardModal = document.getElementById('leaderboardModal');

    if (sortByTimeBtn && sortByKillsBtn) {
        sortByTimeBtn.onclick = () => {
            currentSortMode = 'TIME';
            sortByTimeBtn.classList.add('active');
            sortByKillsBtn.classList.remove('active');
            renderLeaderboard();
        };

        sortByKillsBtn.onclick = () => {
            currentSortMode = 'KILLS';
            sortByKillsBtn.classList.add('active');
            sortByTimeBtn.classList.remove('active');
            renderLeaderboard();
        };
    }

    if (filterMapSelect) {
        filterMapSelect.onchange = (e) => {
            currentMapFilter = e.target.value;
            renderLeaderboard();
        };
    }

    if (filterHeroSelect) {
        filterHeroSelect.onchange = (e) => {
            currentHeroFilter = e.target.value;
            renderLeaderboard();
        };
    }

    if (openLeaderboardBtn && leaderboardModal) {
        openLeaderboardBtn.onclick = () => {
            leaderboardModal.classList.remove('hidden');
            loadLeaderboard();
        };
    }

    if (refreshLeaderboardBtn) {
        refreshLeaderboardBtn.onclick = () => {
            loadLeaderboard();
        };
    }

    if (closeLeaderboardBtn && leaderboardModal) {
        closeLeaderboardBtn.onclick = () => {
            closePanelAnimated(leaderboardModal);
        };
    }

    if (leaderboardModal) {
        leaderboardModal.addEventListener('click', (e) => {
            if (e.target === leaderboardModal) {
                closePanelAnimated(leaderboardModal);
            }
        });
    }

    loadLeaderboard();
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initLeaderboardSystem);
} else {
    initLeaderboardSystem();
}