// ================= HỆ THỐNG CÀI ĐẶT (SETTINGS) =================
const DEFAULT_CONTROLS = {
    moveUp:    { label: 'Di chuyển Lên',    type: 'key',   code: 'KeyW' },
    moveDown:  { label: 'Di chuyển Xuống',  type: 'key',   code: 'KeyS' },
    moveLeft:  { label: 'Di chuyển Trái',   type: 'key',   code: 'KeyA' },
    moveRight: { label: 'Di chuyển Phải',   type: 'key',   code: 'KeyD' },
    lookUp:    { label: 'Nhìn Lên',         type: 'mouse_move', dir: 'up' },
    lookDown:  { label: 'Nhìn Xuống',       type: 'mouse_move', dir: 'down' },
    lookLeft:  { label: 'Nhìn Trái',        type: 'mouse_move', dir: 'left' },
    lookRight: { label: 'Nhìn Phải',        type: 'mouse_move', dir: 'right' },
    shoot:     { label: 'Bắn đạn',          type: 'mouse', button: 0 },
    special:   { label: 'Kĩ năng đặc biệt', type: 'mouse', button: 2 },
    reload:    { label: 'Thay đạn',         type: 'key',   code: 'KeyR' },
    dash:      { label: 'Lướt (Dash)',      type: 'key',   code: 'Space' },
    pause:     { label: 'Tạm dừng game',    type: 'key',   code: 'KeyP' }
};

let gameSettings = {
    controls: JSON.parse(JSON.stringify(DEFAULT_CONTROLS)),
    volume: 50
};

let activeCodes = {};
let activeMouseButtons = {};
let activeGamepadButtons = {};
let prevGamepadButtons = {};
let gamepadIgnoreFirstFrame = false;
let listeningActionKey = null;
let ignoreNextMouseDown = false;

// Tải dữ liệu cài đặt từ localStorage
function loadGameSettings() {
    try {
        const saved = JSON.parse(localStorage.getItem('orc_killer_settings'));
        if (saved) {
            if (saved.controls) {
                for (let k in DEFAULT_CONTROLS) {
                    if (saved.controls[k]) gameSettings.controls[k] = saved.controls[k];
                }
            }
            if (typeof saved.volume === 'number') {
                gameSettings.volume = Math.max(0, Math.min(100, saved.volume));
            }
        }
    } catch (e) {}
}

function saveGameSettings() {
    localStorage.setItem('orc_killer_settings', JSON.stringify(gameSettings));
}

// Kiểm tra xem có nút nào bị bỏ trống không để hiện tam giác đỏ cảnh báo
function hasUnassignedControls() {
    return Object.values(gameSettings.controls).some(c => !c || c.type === 'none');
}

function updateControlWarnings() {
    const hasEmpty = hasUnassignedControls();
    const menuWarn = document.getElementById('settingsMenuWarning');
    const tabWarn = document.getElementById('controlTabWarning');
    
    if (menuWarn) menuWarn.classList.toggle('hidden', !hasEmpty);
    if (tabWarn) tabWarn.classList.toggle('hidden', !hasEmpty);
}

// Hàm xóa nút bị trùng ở các cơ chế khác trước khi gán cho cơ chế mới
function resolveDuplicateBinding(targetActionKey, newType, newValue, newDir = null) {
    Object.keys(gameSettings.controls).forEach(key => {
        if (key !== targetActionKey) {
            const existing = gameSettings.controls[key];
            if (existing && existing.type === newType) {
                if ((newType === 'key' && existing.code === newValue) ||
                    (newType === 'mouse' && existing.button === newValue) ||
                    (newType === 'gamepad' && existing.button === newValue) ||
                    (newType === 'gp_axis' && existing.axis === newValue && existing.dir === newDir)) {
                    gameSettings.controls[key] = {
                        label: existing.label,
                        type: 'none'
                    };
                }
            }
        }
    });
}

// Tự động phân loại tay cầm: PS4 / PS5 / XBOX / NOBRAND
function detectGamepadBrand(idString) {
    const id = (idString || '').toLowerCase();
    if (id.includes('dualsense') || id.includes('0ce6')) return 'PS5';
    if (id.includes('dualshock') || id.includes('05c4') || id.includes('09cc') || id.includes('sony') || id.includes('playstation')) return 'PS4';
    if (id.includes('xbox') || id.includes('xinput') || id.includes('045e')) return 'XBOX';
    return 'NOBRAND';
}

// Chuyển index nút tay cầm thành ký hiệu tương ứng của từng hãng
function formatGamepadButtonName(btnIndex, brand) {
    const maps = {
        PS4: ['✕', '○', '□', '△', 'L1', 'R1', 'L2', 'R2', 'Share', 'Options', 'L3', 'R3', 'D-Up', 'D-Down', 'D-Left', 'D-Right', 'PS'],
        PS5: ['✕', '○', '□', '△', 'L1', 'R1', 'L2', 'R2', 'Create', 'Options', 'L3', 'R3', 'D-Up', 'D-Down', 'D-Left', 'D-Right', 'PS', 'Touchpad'],
        XBOX: ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'LS', 'RS', 'D-Up', 'D-Down', 'D-Left', 'D-Right', 'Xbox'],
        NOBRAND: ['Btn 1', 'Btn 2', 'Btn 3', 'Btn 4', 'L1', 'R1', 'L2', 'R2', 'Select', 'Start', 'L3', 'R3', 'D-Up', 'D-Down', 'D-Left', 'D-Right']
    };
    const list = maps[brand] || maps.NOBRAND;
    const label = list[btnIndex] !== undefined ? list[btnIndex] : `Btn ${btnIndex}`;
    return `[${brand}] ${label}`;
}

function formatBindingLabel(bind) {
    if (!bind || bind.type === 'none') return 'Trống';
    if (bind.type === 'mouse_move') {
        const dirText = { up: '↑', down: '↓', left: '←', right: '→' };
        return `Chuột ${dirText[bind.dir] || ''}`;
    }
    if (bind.type === 'gp_axis') {
        const stickName = (bind.axis === 0 || bind.axis === 1) ? 'L-Stick' : 'R-Stick';
        const dirArrow = bind.dir > 0 ? (bind.axis % 2 === 0 ? '→' : '↓') : (bind.axis % 2 === 0 ? '←' : '↑');
        return `[${bind.brand || 'GP'}] ${stickName} ${dirArrow}`;
    }
    if (bind.type === 'gamepad') {
        return formatGamepadButtonName(bind.button, bind.brand || 'NOBRAND');
    }
    if (bind.type === 'mouse') {
        if (bind.button === 0) return 'LMouse';
        if (bind.button === 1) return 'MMouse';
        if (bind.button === 2) return 'RMouse';
        return `Chuột ${bind.button}`;
    }
    const code = bind.code;
    if (code.startsWith('Key')) return code.replace('Key', '');
    if (code.startsWith('Digit')) return code.replace('Digit', '');
    if (code === 'Space') return 'Space';
    if (code === 'ShiftLeft') return 'ShiftL';
    if (code === 'ShiftRight') return 'ShiftR';
    if (code === 'ControlLeft') return 'CtrlL';
    if (code === 'ControlRight') return 'CtrlR';
    if (code === 'AltLeft') return 'AltL';
    if (code === 'AltRight') return 'AltR';
    if (code === 'ArrowUp') return '↑';
    if (code === 'ArrowDown') return '↓';
    if (code === 'ArrowLeft') return '←';
    if (code === 'ArrowRight') return '→';
    return code;
}

// Trả về cường độ từ 0 -> 1 của cơ chế (hỗ trợ cả phím cứng và độ nghiêng cần Analog)
function getActionStrength(actionName) {
    const bind = gameSettings.controls[actionName];
    if (!bind) return 0;
    if (bind.type === 'key') return activeCodes[bind.code] ? 1 : 0;
    if (bind.type === 'mouse') return activeMouseButtons[bind.button] ? 1 : 0;
    if (bind.type === 'gamepad') return activeGamepadButtons[bind.button] ? 1 : 0;
    if (bind.type === 'gp_axis') {
        const gamepads = navigator.getGamepads ? navigator.getGamepads() : [];
        for (let gp of gamepads) {
            if (gp && gp.connected) {
                const val = gp.axes[bind.axis] || 0;
                if (bind.dir > 0 && val > 0.2) return val;
                if (bind.dir < 0 && val < -0.2) return Math.abs(val);
            }
        }
    }
    return 0;
}

function isActionActive(actionName) {
    return getActionStrength(actionName) > 0;
}

// Hàm trả về vector Di chuyển và vector Nhìn theo đúng nút đã gán
function getCustomControlVectors() {
    const moveX = getActionStrength('moveRight') - getActionStrength('moveLeft');
    const moveY = getActionStrength('moveDown') - getActionStrength('moveUp');

    const lookX = getActionStrength('lookRight') - getActionStrength('lookLeft');
    const lookY = getActionStrength('lookDown') - getActionStrength('lookUp');

    const usesMouseLook = ['lookUp', 'lookDown', 'lookLeft', 'lookRight'].some(
        k => gameSettings.controls[k] && gameSettings.controls[k].type === 'mouse_move'
    );

    return { moveX, moveY, lookX, lookY, usesMouseLook };
}

function triggerInstantAction(actionName) {
    if (actionName === 'reload' && gameState === 'PLAYING' && player) player.reload();
    if (actionName === 'special' && gameState === 'PLAYING' && player) player.useSpecialSkill();
    if (actionName === 'pause') {
        if (gameState === 'PLAYING') {
            gameState = 'PAUSED';
            canvas.classList.remove('gameplay-cursor');
            pauseMenu.classList.remove('hidden');
        } else if (gameState === 'PAUSED') {
            closePanelAnimated(pauseMenu, () => {
                gameState = 'PLAYING';
                lastTime = performance.now();
                requestAnimationFrame(gameLoop);
            });
        }
    }
}

function syncControlsToTutorialAndHud() {
    const pauseLbl = document.getElementById('hudPauseKeyLabel');
    if (pauseLbl) pauseLbl.innerText = formatBindingLabel(gameSettings.controls.pause);

    const grid = document.getElementById('instructionGridDynamic');
    if (!grid) return;
    const c = gameSettings.controls;

    grid.innerHTML = `
        <!-- 4 hàng Di chuyển -->
        <div class="htp-item"><span class="htp-key">${formatBindingLabel(c.moveUp)}</span><span class="htp-action">Di chuyển Lên</span></div>
        <div class="htp-item"><span class="htp-key">${formatBindingLabel(c.lookUp)}</span><span class="htp-action">Hướng nhìn Lên</span></div>
        
        <div class="htp-item"><span class="htp-key">${formatBindingLabel(c.moveDown)}</span><span class="htp-action">Di chuyển Xuống</span></div>
        <div class="htp-item"><span class="htp-key">${formatBindingLabel(c.lookDown)}</span><span class="htp-action">Hướng nhìn Xuống</span></div>
        
        <div class="htp-item"><span class="htp-key">${formatBindingLabel(c.moveLeft)}</span><span class="htp-action">Di chuyển Trái</span></div>
        <div class="htp-item"><span class="htp-key">${formatBindingLabel(c.lookLeft)}</span><span class="htp-action">Hướng nhìn Trái</span></div>
        
        <div class="htp-item"><span class="htp-key">${formatBindingLabel(c.moveRight)}</span><span class="htp-action">Di chuyển Phải</span></div>
        <div class="htp-item"><span class="htp-key">${formatBindingLabel(c.lookRight)}</span><span class="htp-action">Hướng nhìn Phải</span></div>

        <!-- Các hành động khác -->
        <div class="htp-item"><span class="htp-key">${formatBindingLabel(c.shoot)}</span><span class="htp-action">Bắn đạn</span></div>
        <div class="htp-item"><span class="htp-key">${formatBindingLabel(c.reload)}</span><span class="htp-action">Thay đạn</span></div>
        
        <div class="htp-item"><span class="htp-key">${formatBindingLabel(c.special)}</span><span class="htp-action">Sử dụng kĩ năng đặc biệt</span></div>
        <div class="htp-item"><span class="htp-key">${formatBindingLabel(c.dash)}</span><span class="htp-action">Dash theo hướng di chuyển</span></div>
        
        <div class="htp-item" style="grid-column: span 2;"><span class="htp-key">${formatBindingLabel(c.pause)}</span><span class="htp-action">Tạm dừng trò chơi</span></div>
    `;
}

function initSettingsSystem() {
    const controlListContainer = document.getElementById('controlListContainer');
    const keybindListenModal = document.getElementById('keybindListenModal');
    const keybindTargetActionText = document.getElementById('keybindTargetActionText');
    const settingsModal = document.getElementById('settingsModal');
    const audioVolumeSlider = document.getElementById('audioVolumeSlider');
    const audioVolumeValue = document.getElementById('audioVolumeValue');
    const menuBgMusic = document.getElementById('menuBgMusic');
    const reEnableTutorialCheckbox = document.getElementById('reEnableTutorialCheckbox');
    const tutorialSettingBox = document.getElementById('tutorialSettingBox');
    const tutorialStatusHint = document.getElementById('tutorialStatusHint');

    function renderControlSettings() {
        if (!controlListContainer) return;
        controlListContainer.innerHTML = '';

        // Chia thành 3 nhóm rõ ràng
        const controlGroups = [
            {
                title: 'Di chuyển',
                icon: 'fa-arrows-up-down-left-right',
                keys: ['moveUp', 'moveDown', 'moveLeft', 'moveRight']
            },
            {
                title: 'Phần nhìn',
                icon: 'fa-eye',
                keys: ['lookUp', 'lookDown', 'lookLeft', 'lookRight']
            },
            {
                title: 'Phần hành động',
                icon: 'fa-bolt',
                keys: ['shoot', 'special', 'reload', 'dash', 'pause']
            }
        ];

        controlGroups.forEach(group => {
            // 1. Tạo thanh tiêu đề nhóm
            const header = document.createElement('div');
            header.className = 'control-group-header';
            header.innerHTML = `<i class="fa-solid ${group.icon}"></i> ${group.title}`;
            controlListContainer.appendChild(header);

            // 2. Render các nút thuộc nhóm đó
            group.keys.forEach(actionKey => {
                const item = gameSettings.controls[actionKey];
                if (!item) return;

                const isUnassigned = item.type === 'none';
                const btnContent = isUnassigned 
                    ? `<i class="fa-solid fa-triangle-exclamation warning-triangle"></i> Trống` 
                    : formatBindingLabel(item);

                const row = document.createElement('div');
                row.className = 'control-row';
                row.innerHTML = `
                    <span class="control-label">${item.label}</span>
                    <button class="keybind-btn ${isUnassigned ? 'unassigned' : ''}" data-action="${actionKey}">${btnContent}</button>
                `;
                row.querySelector('.keybind-btn').onmousedown = (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    ignoreNextMouseDown = true;
                    listeningActionKey = actionKey;
                    keybindTargetActionText.innerText = `Cơ chế: ${item.label}`;
                    keybindListenModal.classList.remove('hidden');
                };
                controlListContainer.appendChild(row);
            });
        });

        updateControlWarnings();
    }

    function applyAudioVolume(vol) {
        gameSettings.volume = vol;
        if (audioVolumeSlider) {
            audioVolumeSlider.value = vol;
            audioVolumeSlider.style.background = `linear-gradient(to right, #38bdf8 ${vol}%, #334155 ${vol}%)`;
        }
        if (audioVolumeValue) audioVolumeValue.innerText = `${vol}%`;
        if (menuBgMusic) menuBgMusic.volume = vol / 100;
    }

    function syncTutorialSettingUI() {
        const isPermanentlyHidden = localStorage.getItem('orc_killer_hide_instruction') === 'true';
        if (isPermanentlyHidden) {
            reEnableTutorialCheckbox.disabled = false;
            reEnableTutorialCheckbox.checked = false;
            tutorialSettingBox.classList.remove('disabled-setting');
            tutorialStatusHint.innerHTML = 'Bạn đã tắt vĩnh viễn hướng dẫn. <b>Tích vào ô bên phải</b> để mở lại khi Start Game.';
            tutorialStatusHint.style.color = '#38bdf8';
        } else {
            reEnableTutorialCheckbox.disabled = true;
            reEnableTutorialCheckbox.checked = true;
            tutorialSettingBox.classList.add('disabled-setting');
            tutorialStatusHint.innerHTML = 'Bảng hướng dẫn hiện đang bật mặc định (Nút này chỉ khả dụng sau khi bạn đã tắt vĩnh viễn hướng dẫn).';
            tutorialStatusHint.style.color = '#94a3b8';
        }
    }

    // Gán sự kiện nút
    document.getElementById('resetControlsBtn').onclick = () => {
        gameSettings.controls = JSON.parse(JSON.stringify(DEFAULT_CONTROLS));
        saveGameSettings();
        renderControlSettings();
        syncControlsToTutorialAndHud();
    };

    document.getElementById('openSettingsBtn').onclick = () => {
        renderControlSettings();
        syncTutorialSettingUI();
        settingsModal.classList.remove('hidden');
    };

    document.getElementById('closeSettingsBtn').onclick = () => {
        closePanelAnimated(settingsModal);
    };

    document.querySelectorAll('.settings-tab-btn').forEach(btn => {
        btn.onclick = () => {
            document.querySelectorAll('.settings-tab-btn').forEach(b => b.classList.remove('active'));
            document.querySelectorAll('.settings-section').forEach(sec => sec.classList.add('hidden'));
            btn.classList.add('active');
            document.getElementById(btn.dataset.tab).classList.remove('hidden');
        };
    });

    if (audioVolumeSlider) {
        audioVolumeSlider.oninput = (e) => {
            const val = parseInt(e.target.value, 10);
            applyAudioVolume(val);
            saveGameSettings();
        };
    }

    reEnableTutorialCheckbox.onchange = () => {
        if (reEnableTutorialCheckbox.checked) {
            localStorage.removeItem('orc_killer_hide_instruction');
            syncTutorialSettingUI();
        }
    };

    // Chặn menu chuột phải
    window.addEventListener('contextmenu', (e) => {
        if (listeningActionKey || gameState === 'PLAYING') e.preventDefault();
    });

    // Lắng nghe bàn phím
    window.addEventListener('keydown', (e) => {
        if (listeningActionKey) {
            e.preventDefault();
            if (e.code === 'Escape') {
                listeningActionKey = null;
                keybindListenModal.classList.add('hidden');
                return;
            }
            resolveDuplicateBinding(listeningActionKey, 'key', e.code);
            gameSettings.controls[listeningActionKey] = {
                label: gameSettings.controls[listeningActionKey].label,
                type: 'key',
                code: e.code
            };
            saveGameSettings();
            renderControlSettings();
            syncControlsToTutorialAndHud();
            listeningActionKey = null;
            keybindListenModal.classList.add('hidden');
            return;
        }

        if (document.activeElement && (document.activeElement.tagName === 'INPUT' || document.activeElement.tagName === 'TEXTAREA')) return;

        if (!activeCodes[e.code]) {
            activeCodes[e.code] = true;
            keys[e.key] = true;

            Object.keys(gameSettings.controls).forEach(act => {
                const b = gameSettings.controls[act];
                if (b.type === 'key' && b.code === e.code) {
                    if (act === 'shoot' && gameState === 'PLAYING') isLeftMouseDown = true;
                    else triggerInstantAction(act);
                }
            });
        }
    });

    window.addEventListener('keyup', (e) => {
        if (document.activeElement && (document.activeElement.tagName === 'INPUT' || document.activeElement.tagName === 'TEXTAREA')) return;
        activeCodes[e.code] = false;
        keys[e.key] = false;

        const shootBind = gameSettings.controls.shoot;
        if (shootBind && shootBind.type === 'key' && shootBind.code === e.code) {
            isLeftMouseDown = false;
        }
    });

    // Lắng nghe chuột
    window.addEventListener('mousedown', (e) => {
        if (ignoreNextMouseDown) {
            ignoreNextMouseDown = false;
            return;
        }

        if (listeningActionKey) {
            if (e.button === 0 || e.button === 1 || e.button === 2) {
                e.preventDefault();
                e.stopPropagation();
                resolveDuplicateBinding(listeningActionKey, 'mouse', e.button);
                gameSettings.controls[listeningActionKey] = {
                    label: gameSettings.controls[listeningActionKey].label,
                    type: 'mouse',
                    button: e.button
                };
                saveGameSettings();
                renderControlSettings();
                syncControlsToTutorialAndHud();
                listeningActionKey = null;
                keybindListenModal.classList.add('hidden');
            }
            return;
        }

        if (gameState !== 'PLAYING') return;
        activeMouseButtons[e.button] = true;

        Object.keys(gameSettings.controls).forEach(act => {
            const b = gameSettings.controls[act];
            if (b && b.type === 'mouse' && b.button === e.button) {
                if (act === 'shoot') isLeftMouseDown = true;
                else triggerInstantAction(act);
            }
        });
    }, true);

    window.addEventListener('mouseup', (e) => {
        activeMouseButtons[e.button] = false;
        const shootBind = gameSettings.controls.shoot;
        if (shootBind && shootBind.type === 'mouse' && shootBind.button === e.button) {
            isLeftMouseDown = false;
        }
    });

    let mouseBindStartX = 0, mouseBindStartY = 0;
    window.addEventListener('mousemove', (e) => {
        if (!listeningActionKey) {
            mouseBindStartX = e.clientX;
            mouseBindStartY = e.clientY;
            return;
        }
        // Chỉ cho phép gán lướt chuột cho 4 cơ chế Nhìn
        if (['lookUp', 'lookDown', 'lookLeft', 'lookRight'].includes(listeningActionKey)) {
            const dx = e.clientX - mouseBindStartX;
            const dy = e.clientY - mouseBindStartY;
            if (Math.hypot(dx, dy) > 45) {
                const dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
                gameSettings.controls[listeningActionKey] = {
                    label: gameSettings.controls[listeningActionKey].label,
                    type: 'mouse_move',
                    dir: dir
                };
                saveGameSettings();
                renderControlSettings();
                syncControlsToTutorialAndHud();
                listeningActionKey = null;
                keybindListenModal.classList.add('hidden');
            }
        }
    });

    // Vòng lặp quét tín hiệu tay cầm PS4 / PS5 / Xbox / No Brand liên tục
    function pollGamepadLoop() {
        const gamepads = navigator.getGamepads ? navigator.getGamepads() : [];
        let activeGp = null;
        for (let gp of gamepads) {
            if (gp && gp.connected) {
                activeGp = gp;
                break;
            }
        }

        if (activeGp) {
            const brand = detectGamepadBrand(activeGp.id);

            // 0. Cho phép gạt cần Analog Trái/Phải để gán nút khi đang mở bảng chờ
            if (listeningActionKey) {
                for (let ax = 0; ax < Math.min(4, activeGp.axes.length); ax++) {
                    const val = activeGp.axes[ax];
                    if (Math.abs(val) > 0.65) {
                        const dir = val > 0 ? 1 : -1;
                        resolveDuplicateBinding(listeningActionKey, 'gp_axis', ax, dir);
                        gameSettings.controls[listeningActionKey] = {
                            label: gameSettings.controls[listeningActionKey].label,
                            type: 'gp_axis',
                            axis: ax,
                            dir: dir,
                            brand: brand
                        };
                        saveGameSettings();
                        renderControlSettings();
                        syncControlsToTutorialAndHud();
                        listeningActionKey = null;
                        keybindListenModal.classList.add('hidden');
                        return requestAnimationFrame(pollGamepadLoop);
                    }
                }
            }

            for (let i = 0; i < activeGp.buttons.length; i++) {
                const btn = activeGp.buttons[i];
                // Hỗ trợ cả nút bấm thường lẫn cò bấm analog (L2/R2/LT/RT)
                const isPressed = btn.pressed || btn.value > 0.5;
                const wasPressed = !!prevGamepadButtons[i];

                // 1. Nếu đang mở bảng chờ gán nút -> Gán nút tay cầm vừa bấm
                if (listeningActionKey && isPressed && !wasPressed) {
                    resolveDuplicateBinding(listeningActionKey, 'gamepad', i);
                    gameSettings.controls[listeningActionKey] = {
                        label: gameSettings.controls[listeningActionKey].label,
                        type: 'gamepad',
                        button: i,
                        brand: brand
                    };
                    saveGameSettings();
                    renderControlSettings();
                    syncControlsToTutorialAndHud();
                    listeningActionKey = null;
                    keybindListenModal.classList.add('hidden');
                    prevGamepadButtons[i] = true;
                    break;
                }

                // 2. Xử lý điều khiển trong lúc chơi game
                if (!listeningActionKey) {
                    activeGamepadButtons[i] = isPressed;

                    if (isPressed && !wasPressed) {
                        Object.keys(gameSettings.controls).forEach(act => {
                            const b = gameSettings.controls[act];
                            if (b && b.type === 'gamepad' && b.button === i) {
                                if (act === 'shoot' && gameState === 'PLAYING') isLeftMouseDown = true;
                                else triggerInstantAction(act);
                            }
                        });
                    } else if (!isPressed && wasPressed) {
                        const shootBind = gameSettings.controls.shoot;
                        if (shootBind && shootBind.type === 'gamepad' && shootBind.button === i) {
                            isLeftMouseDown = false;
                        }
                    }
                }

                prevGamepadButtons[i] = isPressed;
            }
        }

        requestAnimationFrame(pollGamepadLoop);
    }

    // Khởi tạo giá trị ban đầu
    loadGameSettings();
    applyAudioVolume(gameSettings.volume);
    syncControlsToTutorialAndHud();
    updateControlWarnings();
    requestAnimationFrame(pollGamepadLoop);
}

// Tự động khởi chạy khi DOM tải xong
window.addEventListener('DOMContentLoaded', initSettingsSystem);