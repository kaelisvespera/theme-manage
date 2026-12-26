import { T as __xT, R as __xR } from "./textTable.js?v=2.9.1";
export function initAutoTheme(options) {
    const { AUTO_THEME_KEY, THEME_DAY_NIGHT_PAIRS_KEY, hasNativeLock = () => false, managerPanel, originalSelect, allParsedThemes: initialThemes, getAllParsedThemes, themeItemMap, getThemeForTarget, applyThemeDirect, applyBackgroundDirectly, themeBackgroundBindings, escapeHtml } = options;
    function getParsedThemes() {
        if (typeof getAllParsedThemes === 'function') {
            const list = getAllParsedThemes();
            if (Array.isArray(list) && list.length > 0)
                return list;
        }
        if (typeof options.getAllParsedThemes === 'function') {
            const list = options.getAllParsedThemes();
            if (Array.isArray(list) && list.length > 0)
                return list;
        }
        if (Array.isArray(options.allParsedThemes) && options.allParsedThemes.length > 0) {
            return options.allParsedThemes;
        }
        if (Array.isArray(initialThemes) && initialThemes.length > 0) {
            return initialThemes;
        }
        if (originalSelect && originalSelect.options && originalSelect.options.length > 0) {
            return Array.from(originalSelect.options)
                .filter(opt => opt && opt.value)
                .map(opt => ({
                value: opt.value,
                display: (opt.textContent || opt.value).trim()
            }));
        }
        return [];
    }
    let currentAutoThemeState = options.initialState || null;
    let autoThemeCheckInterval = null;
    let currentTargetThemeForPair = null;
    let autoThemeSettings = options.initialSettings || {
        enabled: false,
        enableManualToggle: false,
        mode: 'system',
        dayStart: '06:00',
        nightStart: '18:00',
        dayTarget: '',
        nightTarget: ''
    };
    let themeDayNightPairs = loadThemeDayNightPairs();
    const pairIndex = new Map();
    function indexPairs() {
        pairIndex.clear();
        for (const pair of themeDayNightPairs) {
            for (const name of [pair.dayTheme, pair.nightTheme]) {
                if (name && !pairIndex.has(name))
                    pairIndex.set(name, pair);
            }
        }
    }
    indexPairs();
    function loadThemeDayNightPairs() {
        try {
            const raw = JSON.parse(localStorage.getItem(THEME_DAY_NIGHT_PAIRS_KEY));
            if (Array.isArray(raw)) {
                return raw.filter(p => p && (p.dayTheme || p.nightTheme));
            }
            if (raw && typeof raw === 'object') {
                const list = [];
                const processed = new Set();
                Object.keys(raw).forEach(k => {
                    const targetNight = raw[k]?.nightTarget;
                    const targetDay = raw[k]?.dayTarget;
                    if (targetNight && !processed.has(`${k}-${targetNight}`)) {
                        list.push({ dayTheme: k, nightTheme: targetNight });
                        processed.add(`${k}-${targetNight}`);
                        processed.add(`${targetNight}-${k}`);
                    }
                    if (targetDay && !processed.has(`${targetDay}-${k}`)) {
                        list.push({ dayTheme: targetDay, nightTheme: k });
                        processed.add(`${targetDay}-${k}`);
                        processed.add(`${k}-${targetDay}`);
                    }
                });
                localStorage.setItem(THEME_DAY_NIGHT_PAIRS_KEY, JSON.stringify(list));
                return list;
            }
        }
        catch (e) { }
        return [];
    }
    function saveThemeDayNightPairs(pairs) {
        localStorage.setItem(THEME_DAY_NIGHT_PAIRS_KEY, JSON.stringify(pairs));
        const previous = new Map(pairIndex);
        themeDayNightPairs = pairs;
        indexPairs();
        for (const name of previous.keys()) {
            if (!pairIndex.has(name))
                updateThemeItemDayNightState(name);
        }
    }
    function getPairForTheme(themeName) {
        return pairIndex.get(themeName) || null;
    }
    function executeManualThemeToggle() {
        const currentTheme = originalSelect.value;
        const pair = getPairForTheme(currentTheme);
        let target = null;
        let nextState = 'night';
        if (pair && (pair.dayTheme || pair.nightTheme)) {
            if (currentTheme === pair.dayTheme) {
                nextState = 'night';
                target = pair.nightTheme || pair.dayTheme;
            }
            else if (currentTheme === pair.nightTheme) {
                nextState = 'day';
                target = pair.dayTheme || pair.nightTheme;
            }
            else {
                nextState = (currentAutoThemeState === 'day') ? 'night' : 'day';
                target = nextState === 'night' ? (pair.nightTheme || pair.dayTheme) : (pair.dayTheme || pair.nightTheme);
            }
        }
        else {
            const globalDayTheme = typeof getThemeForTarget === 'function' ? getThemeForTarget(autoThemeSettings.dayTarget) : autoThemeSettings.dayTarget;
            const globalNightTheme = typeof getThemeForTarget === 'function' ? getThemeForTarget(autoThemeSettings.nightTarget) : autoThemeSettings.nightTarget;
            if (currentTheme === globalDayTheme) {
                nextState = 'night';
                target = autoThemeSettings.nightTarget;
            }
            else if (currentTheme === globalNightTheme) {
                nextState = 'day';
                target = autoThemeSettings.dayTarget;
            }
            else {
                nextState = (currentAutoThemeState === 'day') ? 'night' : 'day';
                target = nextState === 'day' ? autoThemeSettings.dayTarget : autoThemeSettings.nightTarget;
            }
        }
        if (!target) {
            toastr.warning(__xT("xBJWuWt-Sx3szS8ZFfcr9XpfekjBHcfa6nq3ORtlHG4XmT82"), __xT("b25tpBILSB1"));
            return;
        }
        const themeToApply = typeof getThemeForTarget === 'function' ? getThemeForTarget(target) : target;
        if (!themeToApply) {
            toastr.warning(`${__xT("WEtVBlIhp3cjKjqzHAaeKy0t")}${target}`, __xT("b25tpBILSB1"));
            return;
        }
        if (originalSelect.value !== themeToApply) {
            if (applyThemeDirect(themeToApply) === false)
                return;
            toastr.success(`${__xT("O2OVKChMiztGzCx2")}${nextState === 'day' ? __xT("0lOjip") : __xT("uYGjip")}${__xT("PP23kJFWFK5wlNvcN74QgW")}${escapeHtml(themeToApply)}</b>`, __xT("b25tpBILSB1"), { escapeHtml: false });
        }
        else {
            toastr.info(`${__xT("c8zOE7-v4utuLb")}${nextState === 'day' ? __xT("0lOjip") : __xT("uYGjip")}${__xT("PP23kJFWFK5wlNvcN74QgW")}${escapeHtml(themeToApply)}</b>`, __xT("b25tpBILSB1"), { escapeHtml: false });
        }
        currentAutoThemeState = nextState;
    }
    function getSystemThemeMode() {
        if (document.documentElement.classList.contains('dark') || document.body.classList.contains('dark')) {
            return 'night';
        }
        if (document.documentElement.classList.contains('light') || document.body.classList.contains('light')) {
            return 'day';
        }
        if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
            return 'night';
        }
        return 'day';
    }
    function performAutoThemeSwitch(newState) {
        if (hasNativeLock()) {
            currentAutoThemeState = null;
            return;
        }
        if (currentAutoThemeState === newState)
            return;
        let target = null;
        const currentTheme = originalSelect.value;
        const pair = getPairForTheme(currentTheme);
        if (pair) {
            if (newState === 'night') {
                target = pair.nightTheme || pair.dayTheme;
            }
            else if (newState === 'day') {
                target = pair.dayTheme || pair.nightTheme;
            }
        }
        if (!target) {
            target = newState === 'day' ? autoThemeSettings.dayTarget : autoThemeSettings.nightTarget;
        }
        const themeToApply = typeof getThemeForTarget === 'function' ? getThemeForTarget(target) : target;
        if (themeToApply) {
            const themeChanged = originalSelect.value !== themeToApply;
            if (themeChanged) {
                if (applyThemeDirect(themeToApply) === false)
                    return;
                toastr.info(`${__xT("QLEVKChMiztGzCx2")}${newState === 'day' ? __xT("0lOjip") : __xT("uYGjip")}${__xT("PP23kJFWFK5wlNvcN74QgW")}${escapeHtml(themeToApply)}</b>`, __xT("m68vgZhDqgN"), { escapeHtml: false });
            }
        }
        currentAutoThemeState = newState;
    }
    function checkAutoTheme() {
        if (!autoThemeSettings.enabled)
            return;
        let newState = null;
        if (autoThemeSettings.mode === 'system') {
            newState = getSystemThemeMode();
        }
        else if (autoThemeSettings.mode === 'time') {
            const now = new Date();
            const currentTime = now.getHours() * 60 + now.getMinutes();
            const [dayH, dayM] = (autoThemeSettings.dayStart || '06:00').split(':').map(Number);
            const [nightH, nightM] = (autoThemeSettings.nightStart || '18:00').split(':').map(Number);
            const dayTime = dayH * 60 + dayM;
            const nightTime = nightH * 60 + nightM;
            if (dayTime < nightTime) {
                newState = (currentTime >= dayTime && currentTime < nightTime) ? 'day' : 'night';
            }
            else {
                newState = (currentTime >= nightTime && currentTime < dayTime) ? 'night' : 'day';
            }
        }
        if (newState)
            performAutoThemeSwitch(newState);
    }
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', e => {
        if (!document.hidden && autoThemeSettings.enabled && autoThemeSettings.mode === 'system') {
            currentAutoThemeState = null;
            performAutoThemeSwitch(e.matches ? 'night' : 'day');
        }
    });
    window.addEventListener('focus', () => {
        if (autoThemeSettings.enabled) {
            checkAutoTheme();
        }
    });
    document.addEventListener('visibilitychange', applyAutoThemeLoop);
    window.addEventListener('pagehide', () => clearInterval(autoThemeCheckInterval));
    window.addEventListener('pageshow', event => { if (event.persisted)
        applyAutoThemeLoop(); });
    function applyAutoThemeLoop() {
        if (autoThemeCheckInterval)
            clearInterval(autoThemeCheckInterval);
        if (document.hidden)
            return;
        if (autoThemeSettings.enabled) {
            checkAutoTheme();
            if (autoThemeSettings.mode === 'time')
                autoThemeCheckInterval = setInterval(checkAutoTheme, 60000);
        }
    }
    function updateManualToggleBtnVisibility() {
        const btn = managerPanel ? managerPanel.querySelector('#tm-quick-manual-toggle-btn') : null;
        if (btn) {
            btn.style.display = autoThemeSettings.enableManualToggle ? 'inline-flex' : 'none';
        }
    }
    function updateThemeItemDayNightState(themeName) {
        if (!themeItemMap)
            return;
        const item = themeItemMap.get(themeName);
        if (!item)
            return;
        const linkDaynightBtn = item.querySelector('.link-daynight-btn') || (item.children[1] && item.children[1].children[2]);
        if (!linkDaynightBtn)
            return;
        const pair = getPairForTheme(themeName);
        if (pair) {
            linkDaynightBtn.classList.add('daynight-linked');
            const otherTheme = pair.dayTheme === themeName ? pair.nightTheme : pair.dayTheme;
            linkDaynightBtn.title = `${pair.name || __xT("Ut4e6GqlXgp")}${__xT("R6CpuXKc")}${otherTheme || __xT("Xxfb97sr")}`;
        }
        else {
            linkDaynightBtn.classList.remove('daynight-linked');
            linkDaynightBtn.title = __xT("JYGZwffGurqunkG1");
        }
    }
    const daynightModal = managerPanel ? managerPanel.querySelector('#tm-daynight-pair-modal') : null;
    const closeTmDaynightBtn = daynightModal ? daynightModal.querySelector('#close-tm-daynight-modal') : null;
    const saveTmDaynightBtn = daynightModal ? daynightModal.querySelector('#save-tm-daynight-btn') : null;
    const clearTmDaynightBtn = daynightModal ? daynightModal.querySelector('#clear-tm-daynight-btn') : null;
    if (daynightModal && daynightModal.parentElement !== document.body) {
        daynightModal.style.display = 'none';
        document.body.appendChild(daynightModal);
    }
    function openDayNightPairModal(themeName) {
        currentTargetThemeForPair = themeName;
        if (!daynightModal)
            return;
        const titleSpan = daynightModal.querySelector('#tm-daynight-current-name');
        const nightSelect = daynightModal.querySelector('#tm-daynight-night-select');
        const daySelect = daynightModal.querySelector('#tm-daynight-day-select');
        if (titleSpan)
            titleSpan.textContent = themeName;
        if (window.jQuery?.fn?.select2) {
            try {
                $(nightSelect).select2('destroy');
            }
            catch (e) { }
            try {
                $(daySelect).select2('destroy');
            }
            catch (e) { }
        }
        let optionsHtml = __xT("nCXeEkb8drekjFyW7qeIYq0PrUxAo5z9tqEE1C1duW4-jUXrmXxIoV6qAR5AyRUeGxSG4eGuS4tP0QT_qTt8MdUGrigcHb");
        const themesList = getParsedThemes();
        if (Array.isArray(themesList)) {
            themesList.forEach(t => {
                const val = t.value || t.name;
                const disp = t.display || t.name || t.value;
                if (val) {
                    optionsHtml += `<option value="${escapeHtml(val)}">${escapeHtml(disp)}</option>`;
                }
            });
        }
        if (nightSelect)
            nightSelect.innerHTML = optionsHtml;
        if (daySelect)
            daySelect.innerHTML = optionsHtml;
        const existingPair = getPairForTheme(themeName);
        daynightModal.querySelector('#tm-pair-name').value = existingPair?.name || '';
        let targetDay = '';
        let targetNight = '';
        if (existingPair) {
            targetDay = existingPair.dayTheme || '';
            targetNight = existingPair.nightTheme || '';
        }
        else {
            const isNightName = __xR("CVw_w7JwB6OLjMuSZN-PNW81C5mqM5UJgtEnaa6tuJR6noIrUYnYMs8Kl7Vk-p", "i").test(themeName);
            if (isNightName) {
                targetNight = themeName;
                targetDay = '';
            }
            else {
                targetDay = themeName;
                targetNight = '';
            }
        }
        if (daySelect)
            daySelect.value = targetDay;
        if (nightSelect)
            nightSelect.value = targetNight;
        daynightModal.style.display = 'flex';
        if (window.jQuery?.fn?.select2) {
            $([nightSelect, daySelect]).select2({
                dropdownParent: $(daynightModal).find('.tm-modal-content'),
                width: '100%'
            });
            if (targetDay)
                $(daySelect).val(targetDay).trigger('change.select2');
            if (targetNight)
                $(nightSelect).val(targetNight).trigger('change.select2');
        }
    }
    if (closeTmDaynightBtn) {
        closeTmDaynightBtn.addEventListener('click', () => {
            if (daynightModal)
                daynightModal.style.display = 'none';
        });
    }
    if (saveTmDaynightBtn) {
        saveTmDaynightBtn.addEventListener('click', () => {
            if (!currentTargetThemeForPair || !daynightModal)
                return;
            const nightSelect = daynightModal.querySelector('#tm-daynight-night-select');
            const daySelect = daynightModal.querySelector('#tm-daynight-day-select');
            const nightVal = (window.jQuery ? $(nightSelect).val() : nightSelect?.value) || nightSelect?.value || '';
            const dayVal = (window.jQuery ? $(daySelect).val() : daySelect?.value) || daySelect?.value || '';
            if (!dayVal && !nightVal) {
                toastr.warning(__xT("XOP1SoYCgYPoCu6n_I1PGN47QMlJmySyTUQgdP05D9qnT8CeH11"));
                return;
            }
            const finalDay = dayVal || currentTargetThemeForPair;
            const finalNight = nightVal || currentTargetThemeForPair;
            if (finalDay === finalNight) {
                toastr.warning(__xT("B9498faY9yCXgUHrIVxiI48OUjjwtptDpk8qfFm5AaBKRK24WXyY9vxGdhh3D1IOGy38Ykqo"));
                return;
            }
            themeDayNightPairs = themeDayNightPairs.filter(p => {
                if (!p)
                    return false;
                if (p.dayTheme === currentTargetThemeForPair || p.nightTheme === currentTargetThemeForPair)
                    return false;
                if (finalDay && (p.dayTheme === finalDay || p.nightTheme === finalDay))
                    return false;
                if (finalNight && (p.dayTheme === finalNight || p.nightTheme === finalNight))
                    return false;
                return true;
            });
            themeDayNightPairs.push({
                name: daynightModal.querySelector('#tm-pair-name').value.trim().slice(0, 48),
                dayTheme: finalDay,
                nightTheme: finalNight
            });
            saveThemeDayNightPairs(themeDayNightPairs);
            if (finalDay)
                updateThemeItemDayNightState(finalDay);
            if (finalNight)
                updateThemeItemDayNightState(finalNight);
            updateThemeItemDayNightState(currentTargetThemeForPair);
            toastr.success(`${__xT("G1cAcLIB1fSq7HDIM_Wk34qVIRliV6Vjb8JQx5F8aF5Bnp")}${finalDay}${__xT("IaeiS3O2jZr_JZWvh0p")}${finalNight}`);
            daynightModal.style.display = 'none';
        });
    }
    if (clearTmDaynightBtn) {
        clearTmDaynightBtn.addEventListener('click', () => {
            if (!currentTargetThemeForPair || !daynightModal)
                return;
            const pair = getPairForTheme(currentTargetThemeForPair);
            if (pair) {
                themeDayNightPairs = themeDayNightPairs.filter(p => p !== pair);
                saveThemeDayNightPairs(themeDayNightPairs);
                if (pair.dayTheme)
                    updateThemeItemDayNightState(pair.dayTheme);
                if (pair.nightTheme)
                    updateThemeItemDayNightState(pair.nightTheme);
                toastr.info(__xT("5wI9IMb9V_ZASPLkGx1kOSNh9Of_-G34kzwbBa"));
            }
            else {
                toastr.info(__xT("v6opV2-p5CBGa5SLbYxHHI0tvp1iKBNN"));
            }
            daynightModal.style.display = 'none';
        });
    }
    const autoThemeBtn = managerPanel ? managerPanel.querySelector('#auto-theme-settings-btn') : null;
    const autoThemeModal = managerPanel ? managerPanel.querySelector('#auto-theme-modal') : null;
    const closeAutoThemeModalBtn = autoThemeModal ? autoThemeModal.querySelector('#close-auto-theme-modal') : null;
    const saveAutoThemeBtn = autoThemeModal ? autoThemeModal.querySelector('#save-auto-theme-btn') : null;
    if (autoThemeModal && autoThemeModal.parentElement !== document.body) {
        autoThemeModal.style.display = 'none';
        document.body.appendChild(autoThemeModal);
    }
    function populateAutoThemePairsList() {
        if (!autoThemeModal)
            return;
        const pairsContainer = autoThemeModal.querySelector('#tm-pairs-list-container');
        if (!pairsContainer)
            return;
        if (!Array.isArray(themeDayNightPairs) || themeDayNightPairs.length === 0) {
            pairsContainer.innerHTML = __xT("yXpJ2uAzbAmuBd_Wxd5y-JQJrddcGaYhoczzTlArKtQwQdIpqQyEjCpwMLTERiuidvw-OxezsyPmIxBWqdGVcYmHGceYhierWHvLSTgyvSbkzIr8ZaEh2882zZ7UVokBZgZKqOPGhsPiO8I3JjM5rt_VCUxlH6UZ-SN39c_4oYKlwpnAWXFaQEcMy5782ohstjL3FZuv4pAL9PW49LpulSGCIPQVJmPOCXsJHU0kPmDLTzZXaQjpJYmBuUeUHGMjDf5_nLZtPbh3jxlTvo62SkA6K786OrgnanqHe-QvzvSueW1nmUqMyPaleqw8eujZRWRBHSLLCtpU5QHIPE-nj3g4VRwD0cAeDbQELXMK_K6GarYPiaChzd7WzsOZRZheZxFRE8EM-Uk3yVv_5eoXTCFPYPOUOsI6XeS8lb");
            return;
        }
        let html = '<div style="display:flex; flex-direction:column; gap:6px;">';
        themeDayNightPairs.forEach((pair, index) => {
            html += `<div style="display:flex; align-items:center; justify-content:space-between; background:rgba(0,0,0,0.15); padding:6px 10px; border-radius:4px;">
                <div style="font-size:12px;">
                    ${pair.name ? `<strong>${escapeHtml(pair.name)}</strong><br>` : ''}
                    <span style="color:#fadb14;"><i class="fa-solid fa-sun"></i> ${escapeHtml(pair.dayTheme || __xT("Xxfb97sr"))}${__xT("q2CuipCyslyx1lONOMKf8ubmlb73OKKlUU94lHhSkAkt9mlcoffdGaDCp2Ye0gA-aIOumf4u-_UupQptqxLCrUL1_4ShAfw59vL1YDpGHVaSu8cyW0_w-gZVWoaRwBMdF5RCdEZX9G0jhgMq0F6H1m2n6n97PwVOamyKYAAXzGbLyo92vT91fW34wyB600wGLRtX0dY60rYQl-gCRHTwUL0f44tUX-yUYWq5WMa-NQ13EIkkh9pcv7e9hgEKmFnShAz95wbOV42CjTd1HjIXf5s1w8XnzIjrnuqXS_IxJd9qrvZebd1clUma6AmP2f6exWZ-M3YyMH2-ltFRTixTC_CV9X2Ch_Do38aXEY14DVSgS35CQgxjO-GloDDskzqKeSDdHe69GxfNfLVTaCWUR8wRF3XYyqWr4whzBsK0JFhJAp")}${escapeHtml(pair.nightTheme || __xT("Xxfb97sr"))}</span>
                </div>
                <button type="button" class="tm-use-pair menu_button" data-index="${index}${__xT("4cZ4kfmPFPYUTZMZciAG5PNvymyYLYWFFS2lig0_wEOpCpC6utWb0GwuW45zavt0BuXlIKF45zxfGH-OyeqcKvqy9dpzTayF2u-dqrOyafmR_U5ryqtVptWedyjySkm11RtNF8No1cqq6xaM5oSwJwSwndKNlBqgacy6wsDNq68jTj8jgaNQFNVhEauPaIFl56WhAGDO2DfZcUBAqeX9nVQQvViatg2l2XbELvhvwoXp2yuIK1zBIoQD1VCDITLF22LGNHujRiZ00Hy47QnllBkBNBUfnnqzDvP1tJNUdXW")}${index}" style="padding:1px 6px; font-size:11px; margin:0; width:auto;"><i class="fa-solid fa-xmark"></i></button>
            </div>`;
        });
        html += '</div>';
        pairsContainer.innerHTML = html;
        pairsContainer.querySelectorAll('.tm-use-pair').forEach(btn => btn.addEventListener('click', () => {
            const pair = themeDayNightPairs[Number(btn.dataset.index)];
            const day = autoThemeModal.querySelector('#auto-theme-day-target');
            const night = autoThemeModal.querySelector('#auto-theme-night-target');
            if (![day, night].every((select, i) => Array.from(select.options).some(o => o.value === (i ? pair.nightTheme : pair.dayTheme)))) {
                return toastr.warning(__xT("_RHvYcXBXvQ77tZo2qlv2xE8kXxu5g5j2CImZWEzJxddhp"));
            }
            day.value = pair.dayTheme;
            night.value = pair.nightTheme;
            if (window.jQuery?.fn?.select2)
                $([day, night]).trigger('change.select2');
            toastr.info(__xT("5wo1l7SiVrkwgfXQHQJ3JzSyssJ8NEOaL3qbBa"));
        }));
        pairsContainer.querySelectorAll('.tm-remove-pair-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const idx = parseInt(e.currentTarget.dataset.index);
                if (!isNaN(idx) && themeDayNightPairs[idx]) {
                    const removed = themeDayNightPairs.splice(idx, 1)[0];
                    saveThemeDayNightPairs(themeDayNightPairs);
                    if (removed?.dayTheme)
                        updateThemeItemDayNightState(removed.dayTheme);
                    if (removed?.nightTheme)
                        updateThemeItemDayNightState(removed.nightTheme);
                    populateAutoThemePairsList();
                }
            });
        });
    }
    function populateAutoThemeDropdowns() {
        if (!autoThemeModal)
            return;
        const dayTarget = autoThemeModal.querySelector('#auto-theme-day-target');
        const nightTarget = autoThemeModal.querySelector('#auto-theme-night-target');
        if (!dayTarget || !nightTarget)
            return;
        if (window.jQuery?.fn?.select2) {
            try {
                $(dayTarget).select2('destroy');
            }
            catch (e) { }
            try {
                $(nightTarget).select2('destroy');
            }
            catch (e) { }
        }
        let optionsHtml = __xT("xSzVsp0J9gukLIaQ1jM5MjFrv6kzlhyAD7hh2q-NusuHEUpyj5iGEqm-zFYK23LlhmoF4V8_zpap849bIhu");
        const themesList = getParsedThemes();
        if (Array.isArray(themesList)) {
            themesList.forEach(t => {
                const val = t.value || t.name;
                const disp = t.display || t.name || t.value;
                if (val) {
                    optionsHtml += `<option value="${escapeHtml(val)}">${escapeHtml(disp)}</option>`;
                }
            });
        }
        dayTarget.innerHTML = optionsHtml;
        nightTarget.innerHTML = optionsHtml;
        dayTarget.value = autoThemeSettings.dayTarget;
        nightTarget.value = autoThemeSettings.nightTarget;
        populateAutoThemePairsList();
        if (window.jQuery?.fn?.select2) {
            $([dayTarget, nightTarget]).select2({
                dropdownParent: $(autoThemeModal).find('.tm-modal-content'),
                width: '100%'
            });
            if (autoThemeSettings.dayTarget)
                $(dayTarget).val(autoThemeSettings.dayTarget).trigger('change.select2');
            if (autoThemeSettings.nightTarget)
                $(nightTarget).val(autoThemeSettings.nightTarget).trigger('change.select2');
        }
    }
    if (autoThemeBtn && autoThemeModal) {
        autoThemeBtn.addEventListener('click', () => {
            const enableChk = autoThemeModal.querySelector('#auto-theme-enable');
            const manualChk = autoThemeModal.querySelector('#auto-theme-enable-manual');
            const modeRadio = autoThemeModal.querySelector(`input[name="auto-theme-mode"][value="${autoThemeSettings.mode}"]`);
            const dayStartInput = autoThemeModal.querySelector('#auto-theme-day-start');
            const nightStartInput = autoThemeModal.querySelector('#auto-theme-night-start');
            const timeSettings = autoThemeModal.querySelector('#auto-theme-time-settings');
            if (enableChk)
                enableChk.checked = autoThemeSettings.enabled;
            if (manualChk)
                manualChk.checked = !!autoThemeSettings.enableManualToggle;
            if (modeRadio)
                modeRadio.checked = true;
            if (dayStartInput)
                dayStartInput.value = autoThemeSettings.dayStart;
            if (nightStartInput)
                nightStartInput.value = autoThemeSettings.nightStart;
            if (timeSettings)
                timeSettings.style.display = autoThemeSettings.mode === 'time' ? 'block' : 'none';
            populateAutoThemeDropdowns();
            autoThemeModal.style.display = 'flex';
        });
        autoThemeModal.querySelectorAll('input[name="auto-theme-mode"]').forEach(radio => {
            radio.addEventListener('change', (e) => {
                const timeSettings = autoThemeModal.querySelector('#auto-theme-time-settings');
                if (timeSettings)
                    timeSettings.style.display = e.target.value === 'time' ? 'block' : 'none';
            });
        });
    }
    if (closeAutoThemeModalBtn) {
        closeAutoThemeModalBtn.addEventListener('click', () => {
            if (autoThemeModal)
                autoThemeModal.style.display = 'none';
        });
    }
    if (saveAutoThemeBtn && autoThemeModal) {
        saveAutoThemeBtn.addEventListener('click', () => {
            const enableChk = autoThemeModal.querySelector('#auto-theme-enable');
            const manualChk = autoThemeModal.querySelector('#auto-theme-enable-manual');
            const modeRadio = autoThemeModal.querySelector('input[name="auto-theme-mode"]:checked');
            const dayStartInput = autoThemeModal.querySelector('#auto-theme-day-start');
            const nightStartInput = autoThemeModal.querySelector('#auto-theme-night-start');
            const dayTargetSelect = autoThemeModal.querySelector('#auto-theme-day-target');
            const nightTargetSelect = autoThemeModal.querySelector('#auto-theme-night-target');
            const dayVal = (window.jQuery ? $(dayTargetSelect).val() : dayTargetSelect?.value) || dayTargetSelect?.value || '';
            const nightVal = (window.jQuery ? $(nightTargetSelect).val() : nightTargetSelect?.value) || nightTargetSelect?.value || '';
            autoThemeSettings.enabled = enableChk ? enableChk.checked : false;
            autoThemeSettings.enableManualToggle = manualChk ? manualChk.checked : false;
            autoThemeSettings.mode = modeRadio ? modeRadio.value : 'system';
            autoThemeSettings.dayStart = dayStartInput ? dayStartInput.value || '06:00' : '06:00';
            autoThemeSettings.nightStart = nightStartInput ? nightStartInput.value || '18:00' : '18:00';
            autoThemeSettings.dayTarget = dayVal;
            autoThemeSettings.nightTarget = nightVal;
            localStorage.setItem(AUTO_THEME_KEY, JSON.stringify(autoThemeSettings));
            updateManualToggleBtnVisibility();
            toastr.success(__xT("pg5n1FkOldcWTSaSw5hImJ4xqizvyXVV"));
            autoThemeModal.style.display = 'none';
            currentAutoThemeState = null;
            applyAutoThemeLoop();
        });
    }
    function remapThemes(mapping) {
        const replace = name => mapping.has(name) ? mapping.get(name) || '' : name;
        const next = { ...autoThemeSettings };
        for (const key of ['dayTarget', 'nightTarget'])
            next[key] = replace(next[key]);
        if (next.dayTarget !== autoThemeSettings.dayTarget || next.nightTarget !== autoThemeSettings.nightTarget) {
            autoThemeSettings = next;
            localStorage.setItem(AUTO_THEME_KEY, JSON.stringify(next));
        }
        if (themeDayNightPairs.some(p => mapping.has(p.dayTheme) || mapping.has(p.nightTheme))) {
            const retained = name => !mapping.has(name) || mapping.get(name);
            themeDayNightPairs = themeDayNightPairs.filter(p => retained(p.dayTheme) && retained(p.nightTheme))
                .map(p => ({ ...p, dayTheme: replace(p.dayTheme), nightTheme: replace(p.nightTheme) }));
            saveThemeDayNightPairs(themeDayNightPairs);
        }
    }
    updateManualToggleBtnVisibility();
    return {
        getAutoThemeSettings: () => autoThemeSettings,
        getThemeDayNightPairs: () => themeDayNightPairs,
        loadThemeDayNightPairs,
        saveThemeDayNightPairs,
        getPairForTheme,
        executeManualThemeToggle,
        applyAutoThemeLoop,
        updateManualToggleBtnVisibility,
        updateThemeItemDayNightState,
        openDayNightPairModal,
        remapThemes
    };
}
