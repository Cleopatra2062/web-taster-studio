/* ==========================================
   HỆ THỐNG QUẢN LÝ ĐÁNH GIÁ GAME ĐỒNG BỘ ONLINE
   (Giới hạn 1 lần/máy + Sửa & Xóa đánh giá)
   ========================================== */

const REVIEW_FIREBASE_URL = "https://orc-killer-default-rtdb.asia-southeast1.firebasedatabase.app";

let currentReviewRating = 0;
let gameReviews = [];
let isEditingMyReview = false;

// Tạo hoặc lấy ID định danh duy nhất cho máy hiện tại
function getDeviceId() {
    let deviceId = localStorage.getItem('orc_killer_device_id');
    if (!deviceId) {
        deviceId = 'dev_' + Date.now() + '_' + Math.random().toString(36).substring(2, 10);
        localStorage.setItem('orc_killer_device_id', deviceId);
    }
    return deviceId;
}

const MY_DEVICE_ID = getDeviceId();

// Danh sách con vật & hành động để tạo tên ẩn danh
const anonAnimals = ['Mèo', 'Chó', 'Thỏ', 'Gấu', 'Sư tử', 'Hổ', 'Cáo', 'Đại bàng', 'Cánh cụt', 'Khỉ', 'Rồng', 'Rùa', 'Sói', 
                     'Hươu', 'Vịt', 'Hải cẩu', 'Sóc', 'Cú mèo', 'Cá heo', 'Bò', 'Trâu', 'Lợn', 'Dê', 'Cừu', 'Ngựa', 'Voi', 
                     'Tê giác', 'Hà mã', 'Lạc đà', 'Linh cẩu', 'Linh dương', 'Ngựa vằn', 'Chuột', 'Chuột túi', 'Tê tê', 
                     'Trăn', 'Rắn', 'Tắc kè', 'Thằn lằn', 'Nhím', 'Chồn', 'Dơi', 'Chuột chũi', 'Đười ươi', 'Vượn', 
                     'Tinh tinh', 'Bò tót', 'Lợn rừng', 'Hải mã', 'Bò biển', 'Nai', 'Gà', 'Ngan', 'Ngỗng', 'Bồ câu', 
                     'Chim sẻ', 'Chim sâu', 'Chim én', 'Chim yến', 'Hạc', 'Cò', 'Vạc', 'Trĩ', 'Công', 'Vẹt', 'Chim gõ kiến', 
                     'Chim bói cá', 'Họa mi', 'Chim vành khuyên', 'Chim sáo', 'Quạ', 'Diều hâu', 'Chim cắt', 'Kền kền', 
                     'Hải âu', 'Đà điểu', 'Hồng hạc', 'Thiên nga', 'Cá ngừ', 'Cá hồi', 'Cá mập', 'Cá voi', 'Cá đuối', 'Cá trắm', 
                     'Cá chép', 'Cá lóc', 'Cá trê', 'Cá rô', 'Cá ngựa', 'Tôm', 'Cua', 'Ghẹ', 'Mực', 'Bạch tuộc', 'Sứa', 'Sò', 
                     'Nghêu', 'Hàu', 'Trai', 'Ốc', 'Bào ngư', 'Hải sâm', 'Cá nhám', 'Cá kiếm', 'Cá nóc', 'Ếch', 'Nhái', 'Cóc', 
                     'Ương', 'Cá sấu', 'Kỳ nhông', 'Kỳ đà', 'Ba ba', 'Kiến', 'Ong', 'Muỗi', 'Ruồi', 'Bướm', 'Nhện', 'Bọ cạp', 
                     'Gián', 'Dế', 'Châu chấu', 'Cào cào', 'Bọ ngựa', 'Bọ rùa', 'Ve sầu', 'Chuồn chuồn', 'Rết'];

const anonActions = ['Tập Gym', 'Lái Xe', 'Uống Trà Sữa', 'Trượt Tuyết', 'Lướt Sóng', 'Bắn Súng', 'Đọc Sách', 'Nhảy Dù', 'Ăn Chuối', 
                     'Bay Cùng Gió', 'Ngủ Mơ', 'Đi Phượt', 'Chạy Siêu Tốc', 'Múa Lân', 'Lặn Biển', 'Chơi Đàn', 'Leo Núi', 'Đá Bóng', 
                     'Bơi Lội', 'Tập Yoga', 'Chạy Bộ', 'Đạp Xe', 'Đánh Cầu Lông', 'Chơi Tennis', 'Đánh Bóng Rổ', 'Chơi Bida', 'Tập Võ', 
                     'Trượt Ván', 'Bắn Cung', 'Đua Xe', 'Chèo Thuyền', 'Tập Pilates', 'Nhảy Dây', 'Chơi Bóng Chuyền', 'Đánh Golf', 
                     'Vẽ Tranh', 'Chụp Ảnh', 'Hát Karaoke', 'Chơi Game', 'Khiêu Vũ', 'Xem Phim', 'Nghe Nhạc', 'Viết Lách', 'Nặn Tượng', 
                     'Múa Cổ Điển', 'Dựng Phim', 'Thu Âm', 'Đan Len', 'Gấp Giấy', 'Làm Đồ Handmade', 'Đi Cắm Trại', 'Nấu Ăn', 'Uống Cà Phê', 
                     'Ăn Kem', 'Rửa Bát', 'Lau Nhà', 'Tưới Cây', 'Uống Trà', 'Ăn Phở', 'Nướng Bánh', 'Pha Cà Phê', 'Dọn Phòng', 'Giặt Đồ', 
                     'Ủi Quần Áo', 'Gội Đầu', 'Tắm Rửa', 'Đi Siêu Thị', 'Uống Nước Ép', 'Chăm Thú Cún', 'Đi Du Lịch', 'Ngắm Bình Minh', 
                     'Ngắm Hoàng Hôn', 'Săn Mây', 'Thả Diều', 'Đi Dạo', 'Câu Cá', 'Cưỡi Ngựa', 'Bay Khinh Khí Cầu', 'Khám Phá Hang Động', 
                     'Đốt Lửa Trại', 'Nhặt Vỏ Ốc', 'Thuyết Trình', 'Lập Trình', 'Học Tiếng Anh', 'Trò Chuyện', 'Ngồi Thiền', 'Giao Lưu', 
                     'Đi Shopping', 'Viết Nhật Ký', 'Búng Tay', 'Vỗ Tay', 'Mỉm Cười', 'Hắt Hơi', 'Ngáp Lớn', 'Chớp Mắt', 'Nắm Tay', 'Cười To', 
                     'Khóc Thút Thít', 'Vẫy Tay', 'Gật Đầu', 'Lắc Đầu', 'Chơi Trốn Tìm', 'Bắn Bi', 'Oẳn Tù Tì', 'Nhảy Bao Bố', 'Kéo Co', 
                     'Bắt Bướm', 'Hái Hoa', 'Tắm Nắng', 'Nhai Kẹo Cao Su', 'Xem Thiên Văn', 'Tâm Sự', 'Chăm Cây Cảnh', 'Thử Đồ', 'Xem Kịch', 
                     'Chơi Cờ Vua', 'Chơi Cờ Tướng', 'Đi Mua Sắm', 'Uống Nước Dừa', 'Ăn Bánh Mì', 'Soạn Vali', 'Nằm Thư Giãn'];

let openReviewBtn, reviewMenu, closeReviewBtn, starIcons,
    reviewTextInput, submitReviewBtn, cancelEditReviewBtn,
    reviewGridContainer, avgStarDisplay, reviewAuthorInput, 
    reviewAnonCheckbox, reviewFormBox, alreadyReviewedNotice, reviewFormTitle;

function getRandomAnonName() {
    let animal = anonAnimals[Math.floor(Math.random() * anonAnimals.length)];
    let action = anonActions[Math.floor(Math.random() * anonActions.length)];
    return `${animal} ${action}`;
}

function escapeReviewHtml(unsafe) {
    return (unsafe || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
}

function updateStarUI(rating) {
    if (!starIcons) return;
    starIcons.forEach(star => {
        let val = parseInt(star.getAttribute('data-val'));
        if (val <= rating) {
            star.classList.add('active');
        } else {
            star.classList.remove('active');
        }
    });
}

// Tìm bài đánh giá của thiết bị hiện tại
function getMyReview() {
    return gameReviews.find(rev => rev.deviceId === MY_DEVICE_ID) || null;
}

// Cập nhật trạng thái ẩn/hiện Form dựa trên việc máy đã đánh giá hay chưa
function syncFormState() {
    if (!reviewFormBox || !alreadyReviewedNotice) return;
    const myRev = getMyReview();

    if (myRev && !isEditingMyReview) {
        // Đã đánh giá và không ở chế độ sửa -> Ẩn form, hiện thông báo
        reviewFormBox.classList.add('hidden');
        alreadyReviewedNotice.classList.remove('hidden');
    } else if (myRev && isEditingMyReview) {
        // Đang ở chế độ sửa đánh giá
        alreadyReviewedNotice.classList.add('hidden');
        reviewFormBox.classList.remove('hidden');
        reviewFormTitle.innerHTML = `<span style="color:#facc15;"><i class="fa-solid fa-pen-to-square"></i> ĐANG CHỈNH SỬA ĐÁNH GIÁ CỦA BẠN</span>`;
        submitReviewBtn.innerText = "CẬP NHẬT";
        cancelEditReviewBtn.classList.remove('hidden');
    } else {
        // Chưa đánh giá -> Hiện form bình thường
        alreadyReviewedNotice.classList.add('hidden');
        reviewFormBox.classList.remove('hidden');
        reviewFormTitle.innerText = "Gameplay: Hãy cho điểm (1 đến 10 sao)";
        submitReviewBtn.innerText = "GỬI ĐÁNH GIÁ";
        cancelEditReviewBtn.classList.add('hidden');
    }
}

function resetFormInputs() {
    currentReviewRating = 0;
    updateStarUI(0);
    reviewTextInput.value = '';
    reviewAuthorInput.value = '';
    reviewAnonCheckbox.checked = false;
    reviewAuthorInput.disabled = false;
    reviewAuthorInput.style.opacity = '1';
}

// Tải toàn bộ đánh giá công khai từ Firebase
async function loadReviews() {
    if (REVIEW_FIREBASE_URL) {
        try {
            const response = await fetch(`${REVIEW_FIREBASE_URL}/reviews.json`);
            const data = await response.json();
            if (data) {
                // Lưu kèm key của Firebase để phục vụ Sửa/Xóa
                gameReviews = Object.entries(data).map(([key, val]) => ({
                    ...val,
                    firebaseKey: key
                }));
                gameReviews.sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));
                localStorage.setItem('orc_killer_reviews', JSON.stringify(gameReviews));
                syncFormState();
                renderReviewData();
                return;
            } else {
                gameReviews = [];
                localStorage.setItem('orc_killer_reviews', JSON.stringify([]));
                syncFormState();
                renderReviewData();
                return;
            }
        } catch (err) {
            console.warn("Không thể tải đánh giá từ server, dùng dữ liệu cục bộ:", err);
        }
    }

    let saved = localStorage.getItem('orc_killer_reviews');
    if (saved) {
        try {
            gameReviews = JSON.parse(saved);
        } catch (e) {
            gameReviews = [];
        }
    } else {
        gameReviews = [];
    }
    syncFormState();
    renderReviewData();
}

function renderReviewData() {
    if (!avgStarDisplay || !reviewGridContainer) return;

    if (gameReviews.length === 0) {
        avgStarDisplay.innerText = "0.0";
    } else {
        let totalStars = gameReviews.reduce((sum, rev) => sum + (Number(rev.stars) || 0), 0);
        let average = totalStars / gameReviews.length;
        avgStarDisplay.innerText = average.toFixed(1);
    }

    reviewGridContainer.innerHTML = '';

    if (gameReviews.length === 0) {
        reviewGridContainer.innerHTML = `<div style="grid-column: span 4; text-align: center; color: #64748b; padding: 20px;">Chưa có đánh giá nào. Hãy là người đầu tiên đánh giá game!</div>`;
        return;
    }

    // Đưa đánh giá của bản thân lên đầu, các đánh giá khác xếp mới nhất lên trước
    let myRev = getMyReview();
    let otherRevs = gameReviews.filter(r => r.deviceId !== MY_DEVICE_ID).reverse();
    let displayReviews = myRev ? [myRev, ...otherRevs] : otherRevs;

    displayReviews.forEach(rev => {
        let isMine = (rev.deviceId === MY_DEVICE_ID);
        let card = document.createElement('div');
        card.className = isMine ? 'review-card my-review' : 'review-card';

        let starsHTML = '';
        for (let i = 1; i <= 10; i++) {
            let color = i <= rev.stars ? '#facc15' : '#475569';
            starsHTML += `<i class="fa-solid fa-star" style="color: ${color}"></i>`;
        }

        let authorHTML = escapeReviewHtml(rev.author || "Người chơi ẩn danh");
        let badgeHTML = isMine ? `<span style="background:#0284c7; color:white; font-size:10px; padding:1px 5px; border-radius:4px; margin-left:4px;">Bạn</span>` : '';
        let textHTML = (!rev.text || rev.text.trim() === '') 
            ? '<i style="color: #64748b;">(Không có mô tả)</i>' 
            : escapeReviewHtml(rev.text);

        let actionsHTML = '';
        if (isMine) {
            actionsHTML = `
                <div class="review-actions">
                    <button class="btn-rev-edit" onclick="startEditMyReview()"><i class="fa-solid fa-pen"></i> Sửa</button>
                    <button class="btn-rev-del" onclick="deleteMyReview()"><i class="fa-solid fa-trash"></i> Xóa</button>
                </div>
            `;
        }

        card.innerHTML = `
            <div style="color: #38bdf8; font-weight: bold; font-size: 13px; margin-bottom: 4px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" title="${authorHTML}">
                <i class="fa-solid fa-user-ninja" style="font-size: 11px; margin-right: 4px; color: #a78bfa;"></i>${authorHTML}${badgeHTML}
            </div>
            <div class="review-card-stars">${starsHTML}</div>
            <div class="review-card-text">${textHTML}</div>
            ${actionsHTML}
        `;
        reviewGridContainer.appendChild(card);
    });
}

// Hàm kích hoạt chế độ sửa đánh giá
window.startEditMyReview = function() {
    const myRev = getMyReview();
    if (!myRev) return;

    isEditingMyReview = true;
    syncFormState();

    // Điền lại dữ liệu cũ vào form
    currentReviewRating = Number(myRev.stars) || 0;
    updateStarUI(currentReviewRating);
    reviewAuthorInput.value = myRev.author || '';
    reviewAuthorInput.disabled = false;
    reviewAuthorInput.style.opacity = '1';
    reviewAnonCheckbox.checked = false;
    reviewTextInput.value = myRev.text || '';
};

// Hàm xóa đánh giá của bản thân
window.deleteMyReview = async function() {
    const myRev = getMyReview();
    if (!myRev) return;

    const isConfirmed = await showGameConfirm(
        "Bạn có chắc chắn muốn xóa đánh giá của mình không?<br><span style='font-size:13px; color:#94a3b8;'>(Sau khi xóa bạn có thể gửi đánh giá mới)</span>", 
        "XÓA ĐÁNH GIÁ", 
        true
    );
    if (!isConfirmed) {
        return;
    }

    // Xóa trên Firebase
    if (REVIEW_FIREBASE_URL && myRev.firebaseKey) {
        try {
            await fetch(`${REVIEW_FIREBASE_URL}/reviews/${myRev.firebaseKey}.json`, {
                method: 'DELETE'
            });
        } catch (err) {
            console.error("Lỗi khi xóa đánh giá trên server:", err);
        }
    }

    // Xóa cục bộ và cập nhật lại UI
    gameReviews = gameReviews.filter(r => r.deviceId !== MY_DEVICE_ID);
    localStorage.setItem('orc_killer_reviews', JSON.stringify(gameReviews));
    isEditingMyReview = false;
    resetFormInputs();
    syncFormState();
    renderReviewData();
};

function initReviewSystem() {
    openReviewBtn = document.getElementById('openReviewBtn');
    reviewMenu = document.getElementById('reviewMenu');
    closeReviewBtn = document.getElementById('closeReviewBtn');
    starIcons = document.querySelectorAll('#starRatingContainer i');
    reviewTextInput = document.getElementById('reviewTextInput');
    submitReviewBtn = document.getElementById('submitReviewBtn');
    cancelEditReviewBtn = document.getElementById('cancelEditReviewBtn');
    reviewGridContainer = document.getElementById('reviewGridContainer');
    avgStarDisplay = document.getElementById('avgStarDisplay');
    reviewAuthorInput = document.getElementById('reviewAuthorInput');
    reviewAnonCheckbox = document.getElementById('reviewAnonCheckbox');
    reviewFormBox = document.getElementById('reviewFormBox');
    alreadyReviewedNotice = document.getElementById('alreadyReviewedNotice');
    reviewFormTitle = document.getElementById('reviewFormTitle');

    if (!openReviewBtn) return;

    loadReviews();

    reviewAnonCheckbox.onchange = () => {
        if (reviewAnonCheckbox.checked) {
            reviewAuthorInput.value = getRandomAnonName();
            reviewAuthorInput.disabled = true;
            reviewAuthorInput.style.opacity = '0.6';
        } else {
            reviewAuthorInput.value = '';
            reviewAuthorInput.disabled = false;
            reviewAuthorInput.style.opacity = '1';
        }
    };

    openReviewBtn.onclick = () => {
        isEditingMyReview = false;
        resetFormInputs();
        reviewMenu.classList.remove('hidden');
        loadReviews();
    };

    closeReviewBtn.onclick = () => {
        closePanelAnimated(reviewMenu);
        isEditingMyReview = false;
        resetFormInputs();
    };

    if (cancelEditReviewBtn) {
        cancelEditReviewBtn.onclick = () => {
            isEditingMyReview = false;
            resetFormInputs();
            syncFormState();
        };
    }

    starIcons.forEach(star => {
        star.style.cursor = 'pointer';
        let val = parseInt(star.getAttribute('data-val'));
        star.onmouseover = () => { updateStarUI(val); };
        star.onmouseout = () => { updateStarUI(currentReviewRating); };
        star.onclick = () => { 
            currentReviewRating = val; 
            updateStarUI(currentReviewRating);
        };
    });

    submitReviewBtn.onclick = async () => {
        if (currentReviewRating === 0) {
            await showGameAlert("Vui lòng chọn số sao (từ 1 đến 10) trước khi gửi đánh giá!", "CHƯA CHỌN SAO", true);
            return;
        }

        const existingReview = getMyReview();

        // Chặn gửi mới nếu đã đánh giá mà không phải đang ở chế độ Sửa
        if (existingReview && !isEditingMyReview) {
            await showGameAlert("Thiết bị của bạn đã đánh giá rồi! Vui lòng bấm <b>Sửa</b> hoặc <b>Xóa</b> đánh giá cũ.", "ĐÃ ĐÁNH GIÁ");
            syncFormState();
            return;
        }

        let authorName = reviewAuthorInput.value.trim();
        if (!authorName) {
            authorName = getRandomAnonName();
        }

        let text = reviewTextInput.value.trim();

        submitReviewBtn.disabled = true;
        submitReviewBtn.innerText = isEditingMyReview ? "ĐANG CẬP NHẬT..." : "ĐANG GỬI...";

        if (isEditingMyReview && existingReview) {
            // CẬP NHẬT ĐÁNH GIÁ CŨ
            let updatedData = {
                author: authorName,
                stars: currentReviewRating,
                text: text,
                timestamp: Date.now()
            };

            if (REVIEW_FIREBASE_URL && existingReview.firebaseKey) {
                try {
                    await fetch(`${REVIEW_FIREBASE_URL}/reviews/${existingReview.firebaseKey}.json`, {
                        method: 'PATCH',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(updatedData)
                    });
                } catch (err) {
                    console.error("Lỗi cập nhật đánh giá:", err);
                }
            }

            Object.assign(existingReview, updatedData);
            isEditingMyReview = false;
        } else {
            // TẠO ĐÁNH GIÁ MỚI
            let newReview = {
                deviceId: MY_DEVICE_ID,
                author: authorName,
                stars: currentReviewRating,
                text: text,
                timestamp: Date.now()
            };

            if (REVIEW_FIREBASE_URL) {
                try {
                    const res = await fetch(`${REVIEW_FIREBASE_URL}/reviews.json`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(newReview)
                    });
                    const resData = await res.json();
                    if (resData && resData.name) {
                        newReview.firebaseKey = resData.name;
                    }
                } catch (err) {
                    console.error("Lỗi gửi đánh giá lên server:", err);
                    await showGameAlert("Không thể đồng bộ lên server lúc này, đánh giá đã được lưu tạm trên máy bạn.", "LỖI KẾT NỐI", true);
                }
            }
            gameReviews.push(newReview);
        }

        localStorage.setItem('orc_killer_reviews', JSON.stringify(gameReviews));
        await loadReviews();

        submitReviewBtn.disabled = false;
        resetFormInputs();
        syncFormState();
        renderReviewData();
    };
}

document.addEventListener('DOMContentLoaded', initReviewSystem);