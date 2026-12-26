import { T as __xT, R as __xR } from "./modules/textTable.js?v=2.9.2";
(function () {
    'use strict';
    const EXTENSION_VERSION = '2.9.2';
    const log = (...args) => {
        console.log(...args);
        try {
            const text = args.map(a => typeof a === 'object' ? JSON.stringify(a) : String(a)).join(' ');
            const logs = window.__TM_TRACE_LOGS__;
            logs.push('[' + new Date().toLocaleTimeString() + '] ' + text);
            if (logs.length > 100)
                logs.shift();
        }
        catch { }
    };
    window.__TM_TRACE_LOGS__ = [];
    try {
        const records = JSON.parse(sessionStorage.getItem('TM_TRACE_LOGS'));
        if (Array.isArray(records))
            window.__TM_TRACE_LOGS__ = records.slice(-100);
    }
    catch { }
    log('[TM-TRACE] Theme Manager v' + EXTENSION_VERSION + __xT("R6gNzZTU"));
    let earlyAutoState = null;
    let autoThemeApplied = false;
    async function limitConcurrency(concurrency, items, taskFn) {
        const list = Array.from(items);
        const results = new Array(list.length);
        let next = 0;
        async function worker() {
            while (next < list.length) {
                const i = next++;
                try {
                    results[i] = { status: 'fulfilled', value: await taskFn(list[i], i) };
                }
                catch (reason) {
                    results[i] = { status: 'rejected', reason };
                }
            }
        }
        await Promise.all(Array.from({ length: Math.min(list.length, Math.max(1, concurrency)) }, worker));
        return results;
    }
    let _bgModulePromise = null;
    function getBgModule() {
        if (!_bgModulePromise) {
            _bgModulePromise = import("/scripts/backgrounds.js").catch(() => {
                return import("../../../backgrounds.js");
            }).catch(err => {
                console.warn(__xT("Og_FNsUGGEZtwOpW_5y8uHKkfqxxMWOgtSW45Qb2PMgPU1n5Vb-_Z_FUN5UtVDLTahTJhtIMCYgikYLAYhZotwxngHoChwTE6qq4KohT"), err);
                return null;
            });
        }
        return _bgModulePromise;
    }
    function readLocal(key, fallback) {
        try {
            const value = JSON.parse(localStorage.getItem(key));
            if (value && typeof value === 'object' && Array.isArray(value) === Array.isArray(fallback))
                return value;
        }
        catch { }
        return fallback;
    }
    function hasNativeLock() {
        const ctx = window.SillyTavern?.getContext?.();
        const bindings = (ctx?.powerUserSettings || ctx?.power_user || window.power_user)?.theme_bindings;
        if (!bindings)
            return false;
        const entity = ctx.groupId ? bindings.groups?.[ctx.groupId] : bindings.characters?.[ctx.characters?.[ctx.characterId]?.avatar];
        return Boolean(entity || (ctx.getCurrentChatId?.() && ctx.chatMetadata?.theme));
    }
    let bgTimer, bgGeneration = 0;
    window.addEventListener('pagehide', cancelBackground);
    function cancelBackground() {
        clearTimeout(bgTimer);
        bgGeneration++;
    }
    function scheduleBackground(theme, delay) {
        cancelBackground();
        const ctx = SillyTavern.getContext();
        const chat = ctx.getCurrentChatId?.();
        const filename = readLocal('themeManager_backgroundBindings', {})[theme];
        if (!filename || ctx.chatMetadata?.custom_background)
            return;
        bgTimer = setTimeout(() => {
            if (SillyTavern.getContext().getCurrentChatId?.() !== chat || document.querySelector('#themes')?.value !== theme)
                return;
            if (readLocal('themeManager_backgroundBindings', {})[theme] === filename)
                void applyBackgroundDirectly(filename);
        }, delay);
    }
    async function applyBackgroundDirectly(bgFile) {
        cancelBackground();
        if (!bgFile || typeof bgFile !== 'string')
            return;
        const ticket = bgGeneration;
        const ctx = SillyTavern.getContext();
        const chat = ctx.getCurrentChatId?.();
        const theme = document.querySelector('#themes')?.value;
        if (ctx.chatMetadata?.custom_background || ctx.chat_metadata?.custom_background)
            return;
        const mod = await getBgModule();
        const current = SillyTavern.getContext();
        if (ticket !== bgGeneration || current.getCurrentChatId?.() !== chat || current.chatMetadata?.custom_background ||
            current.chat_metadata?.custom_background || document.querySelector('#themes')?.value !== theme)
            return;
        try {
            if (typeof mod?.applyGlobalBackground === 'function') {
                await mod.applyGlobalBackground(bgFile);
            }
            else {
                const selector = '.bg_example[bgfile="' + CSS.escape(bgFile) + '"]';
                document.querySelector('#bg_menu_content ' + selector)?.click();
            }
        }
        catch (error) {
            console.warn(__xT("lj2WAZCkrdKHF0WtH9uUynvZ2K6DGEtotkyZ8TpdCoUo8bYm7KyYqvekVeugGNvlf9GNCxxAmOu"), error);
        }
    }
    function applyEarlyAutoTheme(originalSelect, settings) {
        if (!settings?.enabled || hasNativeLock())
            return;
        let newState = null;
        if (settings.mode === 'system') {
            if (window.matchMedia) {
                if (window.matchMedia('(prefers-color-scheme: dark)').matches)
                    newState = 'night';
                else if (window.matchMedia('(prefers-color-scheme: light)').matches)
                    newState = 'day';
            }
            if (!newState) {
                newState = document.documentElement.classList.contains('light') ? 'day' : 'night';
            }
        }
        else if (settings.mode === 'time') {
            const now = new Date();
            const currentTime = now.getHours() * 60 + now.getMinutes();
            const [dayH, dayM] = settings.dayStart.split(':').map(Number);
            const [nightH, nightM] = settings.nightStart.split(':').map(Number);
            const dayTime = dayH * 60 + dayM;
            const nightTime = nightH * 60 + nightM;
            if (dayTime < nightTime) {
                newState = (currentTime >= dayTime && currentTime < nightTime) ? 'day' : 'night';
            }
            else {
                newState = (currentTime >= nightTime && currentTime < dayTime) ? 'night' : 'day';
            }
        }
        if (!newState)
            return;
        let target = null;
        const currentThemeVal = originalSelect.value;
        try {
            const rawPairs = JSON.parse(localStorage.getItem('themeManager_themeDayNightPairs'));
            let pair = null;
            if (Array.isArray(rawPairs)) {
                pair = rawPairs.find(p => p && (p.dayTheme === currentThemeVal || p.nightTheme === currentThemeVal));
            }
            if (pair) {
                if (newState === 'night')
                    target = pair.nightTheme || pair.dayTheme;
                else if (newState === 'day')
                    target = pair.dayTheme || pair.nightTheme;
            }
        }
        catch (e) { }
        if (!target) {
            target = newState === 'day' ? settings.dayTarget : settings.nightTarget;
        }
        if (typeof target !== 'string' || !target)
            return;
        const themeToApply = Array.from(originalSelect.options).some(o => o.value === target) ? target : null;
        if (themeToApply) {
            const themeChanged = originalSelect.value !== themeToApply;
            if (themeChanged) {
                log(`${__xT("Kjg6Ebe4N6h7AcL5FdrqvrqmEel4QXMQ_f3fblo5FkTIxLURY5kH1Xpz8yTaSiBKwZEmQoLIQOrm1a")}${themeToApply}`);
                originalSelect.value = themeToApply;
                originalSelect.dispatchEvent(new Event('change', { bubbles: true }));
            }
            earlyAutoState = newState;
            scheduleBackground(themeToApply, 500);
        }
    }
    let bootAttempts = 0;
    async function bootThemeManager() {
        if (document.querySelector('#theme-manager-panel'))
            return;
        const originalSelect = document.querySelector('select#themes');
        const updateButton = document.getElementById('ui-preset-update-button');
        const saveAsButton = document.getElementById('ui-preset-save-button');
        const ready = originalSelect && window.SillyTavern?.getContext;
        if (ready && !autoThemeApplied && originalSelect.options.length) {
            autoThemeApplied = true;
            try {
                applyEarlyAutoTheme(originalSelect, JSON.parse(localStorage.getItem('themeManager_autoTheme')));
            }
            catch (e) {
                console.error(__xT("Kjg6Ebe4N6h7AcL5FdrqvrqmEel4QXMQ_f3fblo5Fkz284RThE8oLARdImstb13p8P00aSTLYw6F1a"), e);
            }
        }
        if (ready && updateButton && saveAsButton) {
            try {
                const { getRequestHeaders, showLoader, hideLoader, callGenericPopup: hostPopup, eventSource, eventTypes } = SillyTavern.getContext();
                let useNativeContextThemeSync = false;
                const FAVORITES_KEY = 'themeManager_favorites';
                const COLLAPSE_KEY = 'themeManager_collapsed';
                const THEME_TAGS_KEY = 'themeManager_themeTags';
                const THEME_BACKGROUND_BINDINGS_KEY = 'themeManager_backgroundBindings';
                const CHARACTER_THEME_BINDINGS_KEY = 'themeManager_characterThemeBindings';
                const THEME_DAY_NIGHT_PAIRS_KEY = 'themeManager_themeDayNightPairs';
                const BATCH_EDIT_COLLAPSED_KEY = 'themeManager_batchEditCollapsed';
                const ACTIVE_TAGS_KEY = 'themeManager_activeTagsFilters';
                const AUTO_THEME_KEY = 'themeManager_autoTheme';
                const LIST_MODE_KEY = 'themeManager_listMode';
                const PAGE_SIZE_KEY = 'themeManager_pageSize';
                const SORT_SELECT_KEY = 'themeManager_sortSelect';
                const TAG_FILTER_MODE_KEY = 'themeManager_tagFilterMode';
                const ENABLE_SUBTAGS_KEY = 'themeManager_enableSubtags';
                const USAGE_COUNT_KEY = 'themeManager_usageCount';
                const SHOW_USAGE_COUNT_KEY = 'themeManager_showUsageCount';
                const ENABLE_AVATAR_HELPER_KEY = 'themeManager_enableAvatarHelper';
                const ENABLE_COLOR_TRANSFER_KEY = 'themeManager_enableColorTransfer';
                const ENABLE_DAYNIGHT_BINDING_KEY = 'themeManager_enableDayNightBinding';
                const ENABLE_REPLACE_AVATAR_BTN_KEY = 'themeManager_enableReplaceAvatarBtn';
                const TWO_LINE_LAYOUT_KEY = 'themeManager_twoLineLayout';
                const HIDE_TAG_PILLS_KEY = 'themeManager_hideTagPills';
                const TAG_PILL_MODE_KEY = 'themeManager_tagPillMode';
                let autoThemeSettings = readLocal(AUTO_THEME_KEY, {
                    enabled: false,
                    enableManualToggle: false,
                    mode: 'system',
                    dayStart: '06:00',
                    nightStart: '18:00',
                    dayTarget: '',
                    nightTarget: ''
                });
                let isTwoLineLayout = localStorage.getItem(TWO_LINE_LAYOUT_KEY) === 'true';
                let hideTagPills = localStorage.getItem(HIDE_TAG_PILLS_KEY) === 'true';
                let tagPillDisplayMode = localStorage.getItem(TAG_PILL_MODE_KEY) || (hideTagPills ? 'none' : 'all');
                function closePopup(popup) {
                    if (!popup)
                        return;
                    if (typeof popup.complete === 'function') {
                        popup.complete(1);
                    }
                    else if (typeof popup.close === 'function') {
                        popup.close();
                    }
                    else if (popup.dlg) {
                        const closeBtn = popup.dlg.querySelector('.popup-button-ok, .popup-button-cancel, .popup-close');
                        if (closeBtn)
                            closeBtn.click();
                    }
                }
                let enableDayNightBinding = localStorage.getItem(ENABLE_DAYNIGHT_BINDING_KEY) !== 'false';
                let executeManualThemeToggle = () => { };
                let updateThemeItemDayNightState = () => { };
                let openDayNightPairModal = () => { };
                let applyAutoThemeLoop = () => { };
                let updateManualToggleBtnVisibility = () => { };
                let loadThemeDayNightPairs = () => [];
                let saveThemeDayNightPairs = () => { };
                let getPairForTheme = () => null;
                let themeDayNightPairs = [];
                let removeReplaceImageButtons = () => { };
                let registerReplaceImageButtons = () => { };
                const THEME_MTIMES_KEY = 'theme_manager_theme_mtimes';
                function getThemeMtimes() {
                    try {
                        return JSON.parse(localStorage.getItem(THEME_MTIMES_KEY)) || {};
                    }
                    catch (e) {
                        return {};
                    }
                }
                function saveThemeMtimes(mtimesMap) {
                    try {
                        localStorage.setItem(THEME_MTIMES_KEY, JSON.stringify(mtimesMap));
                    }
                    catch (e) { }
                }
                function recordThemeMtime(themeName, timestamp = Date.now()) {
                    if (!themeName)
                        return;
                    const mtimes = getThemeMtimes();
                    mtimes[themeName] = timestamp;
                    saveThemeMtimes(mtimes);
                }
                const baseDir = import.meta.url.substring(0, import.meta.url.lastIndexOf('/') + 1);
                const [themeCoreModule, { mutateThemes, planImport }, { withDismiss, watchPanel }] = await Promise.all([
                    import(`${baseDir}modules/theme-core.js?v=${EXTENSION_VERSION}`),
                    import(`${baseDir}modules/theme-safety.js?v=${EXTENSION_VERSION}`),
                    import(`${baseDir}modules/theme-tools.js?v=${EXTENSION_VERSION}`),
                ]);
                const callGenericPopup = withDismiss(hostPopup);
                useNativeContextThemeSync = await themeCoreModule.hasNativeContextThemeSync();
                const repairNativeThemeBindings = useNativeContextThemeSync
                    ? themeCoreModule.initNativeThemeBindingRepair({
                        originalSelect,
                        getContext: () => SillyTavern.getContext(),
                        readThemes: async () => {
                            const headers = new Headers(getRequestHeaders());
                            headers.set('Content-Type', 'application/json');
                            const response = await fetch('/api/settings/get', {
                                method: 'POST', headers, body: '{}', signal: AbortSignal.timeout(4000),
                            });
                            return response.ok ? (await response.json()).themes : null;
                        },
                    })
                    : null;
                if (repairNativeThemeBindings && typeof eventSource?.makeFirst === 'function') {
                    for (const type of [eventTypes.APP_READY, eventTypes.CHAT_CHANGED]) {
                        if (type)
                            eventSource.makeFirst(type, () => repairNativeThemeBindings());
                    }
                }
                void repairNativeThemeBindings?.(true);
                const { getSolidRgbFromCssVar, getAdaptivePopoverBg, DEFAULT_THEME_PROPS, normalizeThemeObject } = themeCoreModule;
                function isSubtagsEnabled() {
                    return localStorage.getItem(ENABLE_SUBTAGS_KEY) === 'true';
                }
                let listMode = localStorage.getItem(LIST_MODE_KEY) || 'scroll';
                let pageSize = parseInt(localStorage.getItem(PAGE_SIZE_KEY)) || 50;
                let sortBy = localStorage.getItem(SORT_SELECT_KEY) || 'name-asc';
                let tagFilterMode = localStorage.getItem(TAG_FILTER_MODE_KEY) || 'or';
                let usageCount = {};
                try {
                    const parsedUsage = JSON.parse(localStorage.getItem(USAGE_COUNT_KEY));
                    if (parsedUsage && typeof parsedUsage === 'object' && !Array.isArray(parsedUsage)) {
                        usageCount = parsedUsage;
                    }
                }
                catch (e) {
                    console.error('[Theme Manager] Failed to parse usageCount:', e);
                }
                let showUsageCount = localStorage.getItem(SHOW_USAGE_COUNT_KEY) === 'true';
                let enableAvatarHelper = localStorage.getItem(ENABLE_AVATAR_HELPER_KEY) !== 'false';
                let enableColorTransfer = localStorage.getItem(ENABLE_COLOR_TRANSFER_KEY) === 'true';
                let enableReplaceAvatarBtn = localStorage.getItem(ENABLE_REPLACE_AVATAR_BTN_KEY) !== 'false';
                let currentPage = 1;
                let allParsedThemes = [];
                let allParsedThemesMap = new Map();
                let refreshNeeded = false;
                let isBindingMode = false;
                let themeNameToBind = null;
                let _bindingTimeout = null;
                let _bindingStartTime = 0;
                const themeBackgroundBindings = readLocal(THEME_BACKGROUND_BINDINGS_KEY, {});
                let activeTagsData = [];
                try {
                    const parsedActiveTags = JSON.parse(localStorage.getItem(ACTIVE_TAGS_KEY));
                    if (Array.isArray(parsedActiveTags)) {
                        activeTagsData = parsedActiveTags;
                    }
                    else if (parsedActiveTags && typeof parsedActiveTags === 'object') {
                        activeTagsData = Object.keys(parsedActiveTags).filter(k => parsedActiveTags[k]);
                    }
                    else if (typeof parsedActiveTags === 'string') {
                        activeTagsData = [parsedActiveTags];
                    }
                }
                catch (e) {
                    console.error('[Theme Manager] Failed to parse activeTagFilters:', e);
                }
                let activeTagFilters = new Set(activeTagsData);
                let editingThemeForTags = null;
                let _suspendObserver = false;
                let allThemeObjects = [];
                const themeCore = themeCoreModule.initThemeCore({
                    getRequestHeaders,
                    originalSelect,
                    recordThemeMtime,
                    allParsedThemesMap,
                    getThemeBackgroundBindings: () => themeBackgroundBindings,
                    applyBackgroundDirectly,
                    updateActiveState: () => updateActiveState(),
                    onObserverSuspendChange: (val) => { _suspendObserver = val; },
                    getAllThemeObjects: () => allThemeObjects,
                    onFilesChanged: () => showRefreshNotification()
                });
                const { getPowerUser, allThemeObjectsMap, stKnownThemes, findThemeObject, saveTheme, deleteTheme, apiRequest, getAllThemesFromAPI, getCachedThemes, invalidateThemesCache, exclusive, writeTheme, deduplicateSelectOptions, syncStKnownThemes, applyThemeDirect, getValidInstalledThemeNames, invalidateValidThemeNamesCache, captureCurrentThemeSnapshot, isSwitchingTheme } = themeCore;
                const { createTagManager } = await import(`${baseDir}modules/tag-manager.js?v=${EXTENSION_VERSION}`);
                const tagManager = createTagManager({
                    getValidInstalledThemeNames,
                    getAllParsedThemes: () => allParsedThemes
                });
                const { loadThemeTags, saveThemeTags, invalidateTagsCache, buildThemeTagIndex, invalidateThemeTagIndex, getTagsForTheme, refreshAllParsedThemesTags, sanitizeTagsWithValidThemes, sanitizeSubtagThemeAssociations, reorderTags } = tagManager;
                let applyKeywordMappings = () => false;
                let openAutoGroupWizard = () => { };
                let openAutoGroupBatchMatrix = () => { };
                let runAutoGroupReviewStep = () => { };
                let extractCandidateThemeGroups = () => [];
                async function confirmAction(message, okText = __xT("LBCdrkDL30P")) {
                    if (typeof callGenericPopup === 'function') {
                        try {
                            const res = await callGenericPopup(`${__xT("du84eslfCHxp8zX-AmCrDGhEwZo7J7UU0yEYOC5ryKtGUYiF5STn-Net6oybL9JwTYFgIzFdwd1ismrV0XU2tX2OQIwEW_7zkYvOeQ6DxQBnhGPIayQDIUwnmGIT0UR2ZxA8ZYYk6JQc-v1qRY8daLT_CWAoehyUKm4r9kphnJRRiCGWGQcschXEMEU-fCSGhqAOXEQ3a2iLCZ-DmygrBDP9dt85DcYyfmVk69xkRrz4nz4Aa0OVMTfjAcR_gjas36MIOGDDmUu3Rtx0QgS2QMETukayYX67DPvpfMMiNvYchuqy3RTvzyu6BURkeZZHP1U4hzgQgBTEpn4FXTEIPJz2dpvDsSgRXHlCbh2yByJShwa_NFX6RxMcFwHiG543XhBvpgli-NvJds8PchH5UY3EySp2I-avL4xRV1P3S4Bo3R93plmh1vekzmmJpCF8iQMSFs0ViwnfCoO3CEWrG51tDz8iBIk7YLA8LJ70ysjMjjYWHq-TRmChprWwqQPV_6ZQAU7rWivl2n7GW6n-tzQmxSCN4TEq0dBqB7jj10XPni9Uaxydj8qdow5prxGVdwBV-jvYaaw3bpGr5R4wNlBYzgHF8atokXFi5UZF0C1Nc8jGCyYSbihJdiJSJHTt3QlrqGgaSSlsJITFiDXWcHErAriveSmG5f9C--w_zpsKcKJhWCb5CzR77GlTolF04fpWA7BdqeymgC8-jhfB30dEaFsoedERdgURJlq6hGJN6NB_yv8q5NxELC5jMt6G8reG1pmUvSmRs06hA40pEFb6_NVZQdRRX6jiApdqOr5Sh4zVq_EvDwHRpX2aSXtaHcPeaWEfjHOUZn46NvIbFyxz97a3GmXYg0JPfIG91yctLh-eY9JG1ClMwDu_bcJxi0obqP51Uf52uEBLPweHhZTUPFyIjH1lJQCKi7cRv6-qo-0xaPDEbRxUQhEbfkALc9rhtArKGftZ-gxH0zKtjBDxA1db_18G5lJ4y9PMYX2t-U00CRhKKa")}${escapeHtml(message)}</p>
                                </div>
                            `, 2, null, {
                                okButton: okText,
                                cancelButton: __xT("g6NIXp"),
                                wide: false,
                                onOpen: (popup) => {
                                    const dlg = popup.dlg;
                                    if (dlg) {
                                        dlg.style.width = '90%';
                                        dlg.style.maxWidth = '380px';
                                    }
                                }
                            });
                            return res === 1 || res === true || (res && res.result === 1);
                        }
                        catch (e) {
                            console.warn(__xT("BZeNgC07JsIYfmFW_2PSFP76LFf4YL4q2zJFulx9qJ1fMlTvU0_wi-fSoguYYhylU3GaE95yl7ERk_-V73Mh_4E1zKBi0aHO33lvXlA8Tp9lZpj0kdUvE9SBpeQ2sEwpRn9"), e);
                        }
                    }
                    return confirm(message);
                }
                async function promptAction(message, defaultValue = '') {
                    if (typeof callGenericPopup === 'function') {
                        try {
                            const inputId = 'tm-prompt-input-' + Date.now();
                            let currentInputValue = defaultValue;
                            const res = await callGenericPopup(`
                                <div style="text-align:left; padding:5px;">
                                    <h3 style="margin:0 0 10px 0; color:var(--SmartThemeQuoteColor, #4a90e2); text-align:center;"><i class="fa-solid fa-pen" style="margin-right:6px;"></i>${escapeHtml(message)}</h3>
                                    <input type="text" id="${inputId}" class="text_pole wide100p" value="${escapeHtml(defaultValue)}${__xT("yvwi5mRue7hTsYHj2iRuL8FxgkOednREjr5fqNVuGN8YPEL8sitCImutWiVpnELQ4-ENPXgQCspb5qkwdvhMNoMv4edBSZ3yBYhVDeGvAdVg1nGUENdxcZU7lLnM10k_vXcvW-cHuUVr5PHMLpBQjJW3cIKd9-9TcRcKbfiU3-yLGMTanrj120mS-bOc9AwXHyroh_L8H11S5hYgtqYjfEkrwAtVpsWAWhkYqsjFAKQGVcDZnIY2zKPzp_9RBfJTvd_tPsN-YzWNpa0VDTtdte6uqfOEqLKAU7Ez_hZ15QrXDiJp21qyNuPzJbCpwDRuZ8S5clCIr3iSyYhAGgGU-cypeH_-YAGAXKXqRjdxg4fFZXoj")}`, 2, null, {
                                okButton: __xT("au_Z9W"),
                                cancelButton: __xT("g6NIXp"),
                                wide: false,
                                onOpen: (popup) => {
                                    const dlg = popup.dlg;
                                    if (dlg) {
                                        dlg.style.width = '90%';
                                        dlg.style.maxWidth = '380px';
                                        const input = dlg.querySelector(`#${inputId}`);
                                        if (input) {
                                            const syncValue = () => {
                                                if (input)
                                                    currentInputValue = input.value;
                                            };
                                            input.addEventListener('input', syncValue);
                                            input.addEventListener('change', syncValue);
                                            input.addEventListener('blur', syncValue);
                                            input.addEventListener('keydown', (e) => {
                                                if (e.key === 'Enter') {
                                                    syncValue();
                                                    const okBtn = dlg.querySelector('.popup_ok, .popup-button-ok');
                                                    if (okBtn)
                                                        okBtn.click();
                                                }
                                            });
                                            const okButton = dlg.querySelector('.popup_ok, .popup-button-ok');
                                            if (okButton) {
                                                okButton.addEventListener('pointerdown', syncValue);
                                                okButton.addEventListener('click', syncValue);
                                            }
                                            setTimeout(() => { if (input.isConnected) {
                                                input.focus();
                                                input.select();
                                            } }, 100);
                                        }
                                    }
                                }
                            });
                            if (res === 1 || res === true || (res && res.result === 1)) {
                                return currentInputValue;
                            }
                            return null;
                        }
                        catch (e) {
                            console.warn(__xT("zRH_--svyGdJDvgpuZn9D1LeIPDO60WiJnEmBfZ1bJlxeMAMRx3CC7Qab5fKJmcB7Qf_stPpqVuUv2D3_zAKqnpFxyBROrcpMeyXIy3HIP1c9r-fbKm24SGTU_F5K8GL"), e);
                        }
                    }
                    return prompt(message, defaultValue);
                }
                function escapeHtml(str) {
                    const div = document.createElement('div');
                    div.appendChild(document.createTextNode(str));
                    return div.innerHTML.replaceAll('"', '&quot;').replaceAll("'", '&#39;');
                }
                const _themeCollator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
                function sortThemes(themes, sortBy) {
                    const sorted = [...themes];
                    if (sortBy === 'name-asc') {
                        sorted.sort((a, b) => _themeCollator.compare(a.display, b.display));
                    }
                    else if (sortBy === 'name-desc') {
                        sorted.sort((a, b) => _themeCollator.compare(b.display, a.display));
                    }
                    else if (sortBy === 'favorite-first') {
                        sorted.sort((a, b) => {
                            const aFav = favoritesSet.has(a.value);
                            const bFav = favoritesSet.has(b.value);
                            if (aFav && !bFav)
                                return -1;
                            if (!aFav && bFav)
                                return 1;
                            return _themeCollator.compare(a.display, b.display);
                        });
                    }
                    else if (sortBy === 'time-desc') {
                        sorted.sort((a, b) => {
                            const diff = (b.mtime || 0) - (a.mtime || 0);
                            if (diff !== 0)
                                return diff;
                            return _themeCollator.compare(a.display, b.display);
                        });
                    }
                    else if (sortBy === 'time-asc') {
                        sorted.sort((a, b) => {
                            const diff = (a.mtime || 0) - (b.mtime || 0);
                            if (diff !== 0)
                                return diff;
                            return _themeCollator.compare(a.display, b.display);
                        });
                    }
                    else if (sortBy === 'usage-desc') {
                        sorted.sort((a, b) => {
                            const diff = (usageCount[b.value] || 0) - (usageCount[a.value] || 0);
                            if (diff !== 0)
                                return diff;
                            return _themeCollator.compare(a.display, b.display);
                        });
                    }
                    else if (sortBy === 'usage-asc') {
                        sorted.sort((a, b) => {
                            const diff = (usageCount[a.value] || 0) - (usageCount[b.value] || 0);
                            if (diff !== 0)
                                return diff;
                            return _themeCollator.compare(a.display, b.display);
                        });
                    }
                    return sorted;
                }
                function findOptionByValue(selectEl, value) {
                    return Array.from(selectEl.options).find(opt => opt.value === value) || null;
                }
                let _buildThemeUITimer = null;
                function debouncedBuildThemeUI(delay = 200) {
                    clearTimeout(_buildThemeUITimer);
                    _buildThemeUITimer = setTimeout(() => buildThemeUI(), delay);
                }
                function subscribe(eventName, callback) {
                    const handler = e => callback(structuredClone(e.detail));
                    document.addEventListener(eventName, handler);
                    return () => document.removeEventListener(eventName, handler);
                }
                window.themeManager = {
                    getTags: () => structuredClone(loadThemeTags()),
                    getThemeTags: themeName => [...getTagsForTheme(themeName)],
                    onTagsChanged: callback => subscribe('themeManager:tagsChanged', callback),
                    applyBoundThemeForCharacter: (avatarName) => applyBoundThemeForCharacter(avatarName),
                    getCurrentTheme: () => originalSelect?.value || _activeThemeItem?.dataset?.value || (typeof getPowerUser === 'function' ? getPowerUser()?.theme : null) || '',
                    getCurrentThemeObject: () => {
                        const cur = originalSelect?.value || _activeThemeItem?.dataset?.value || (typeof getPowerUser === 'function' ? getPowerUser()?.theme : null) || '';
                        return cur ? structuredClone(allThemeObjectsMap.get(cur)) : null;
                    },
                    getAllThemes: () => structuredClone(Array.from(allThemeObjectsMap.values())),
                    onThemeChanged: callback => subscribe('themeManager:themeChanged', callback)
                };
                const originalContainer = originalSelect.parentElement;
                if (!originalContainer)
                    return;
                originalSelect.style.display = 'none';
                const managerPanel = document.createElement('div');
                const { toolbar, createBrowser, guardList } = await import(`${baseDir}modules/theme-browser.js?v=${EXTENSION_VERSION}`);
                managerPanel.id = 'theme-manager-panel';
                managerPanel.innerHTML = `${__xT("H0WicncaWdE-CD9-RaNkgA5WKPLJYGNGTKY95hoKj_Xr02P0DJf6XxtE_ZWd5toECTR3GqZPhJDR-3dghstUQ5lba7eijrdyk8KSp5KdlMFAvWfD0d6mytWeCX1n2WRFQi_NCzZNv8eznTMvSlTP2gJYocu1cFA073OuzvPTvUCkOI8pNe7G_A1JMrFScF-GBV5PQSwfMbZNycwqEUOYLBWwFgoZTZ_PwFEo7Gs23LXvwCRREMBMlgKGPH0CndxuEDtVXXxyRYikhkIE1HJH2IZkywITrXBsR07gffAApg-0ieu-foPk6AmfFe5R_bs-L3AlsvNn0mrGyo4lJhcs5hiJCkRILnXOSMuXAm7fjCYqZWIQ4ot1Z1SvHNeMZZOTSdIUhssYc0lvfPEs3Z5S_9r7kOksTH4Kop4_2sPOO1eFefd5rjolI-ZOJq5a-Axc-6Xn6yGWWGQMyMR5TPRjz9pUqRdxps-jXZ3Fk3v4xoKIBDzdh_Lu84IbHwgzulfC4AUBwEy2PO656G7NlwZzwQOtRTbA9OSsghAbZS5RuRBl4WSWJ86RAiOgastLa0zclDB-yMhF6U1IaTFjfl502XNcN8WeZCUEBY6j-Pk6dqFnxbPi0pM8adW44D57DZn6NoNoqrDsgD-RLcmO2s-lxKTFwCYHOyDGEYZ-36A7l00Pk6hpbS4cbaMtyyrLWk7V7XR7-d-EYDnzdF8eIEe5CPlUTtubYP4hTUN8hHgjPFV6_SnZMA0e7wk9209lskkyyC0t-OeJaaVqlf5vGj-FXjkQcVwFBaArJWyW-7F4A36Cz7KtQVeuNTNKdeQTvjBusKDr5Xp65Jz6oPaUouL9bQau7wV3mx71zt0_UpF4mRRWIOhBJJX9naIBV176k0cQK4zxm7c4vsHARmeY_ehiPbseFY_oepmsCOTgzaXwnzfiDSpPsb2ocgxMUrJOQgrlvouGmx59_5p1POSZzgvyUDCbQj30RhmDknE1z_QWlmhI_0ZrLN9RvWygbIRSpoRcVWjxVj8D8zYzB6542LThkC7UHYTgeYIK17QyHJ0sLexLhv6-pm_31l2MEQLPaW3zxUN43zc3iujf7kDsts0hGKPcGkInMIYlguwb3owTdiNiOpWcrvBKLO7cLAdgFg-BXhnHBlQczjkB3ZMKMzhJ8GNovLIK2UPjyOS5LN8CiXj6_24ImyZHLm9NlJV-0rRuweMQzlrkxQSJWIfxDL2EZvuhvxjyIqYpK5nl-PxtGcbegmbOVodhjDfx_6EU7SH-KA1rXso8ir1fPR2S8v9B6FCC8SZqJJXxfK6F9UB8kgYmrHZfi_Di8aq-xyHIiqOIe89uOF_YwcPXqGmQC0V2-5kTjn4TF9ysCtwxDtOp-LVtEexds2pj3-EidimDgFAC0_tNvfF3GDequ0NM9Tx8_NiWfKmWVCnFmqHZHruOkn7T1IHoh2wsz61eTZqOZySpE4up_r5z5JVEYtFnwVshFfgbYRrM7848iAX2HHW78ihW9fX6EnUvXRB3Gc31eehEno8Cv0hF3qsMtWdarscKBe1wPa-s894sN5c8NLnttEle_cikgDP7OQjbBxN-0yHcVSmUrR5qHZL34IP87i7o56QTOAKVAWeI6qqpx6zL3IWF7l_bXbCVCN-eZO2J1W9xIj4uQcFcrP1pgp_L94ui1m2hcn6Jix0-wq9ifFpL5aUYO4-CQS_UwiU5DSW0B0gc9pNqErd4hS1fbx7foShHGEsUQBLW54YyHbchRHs2JxbpE_2L3WFtMMXDotY5hIC06QwCybhJNdfyrcS8sNvpP_bydl3QEl181RmDZp7UrBiF0NVcx-tRy-irDDdL2SXwU_iZZfEcebOk_YLLAQPIizEwhOx6J9AhIgcP8LPIr_gKDMCCMhqHyzITMxJGwfuUyQY4GQh46JJjvhsvYNrQXwUnKLf91auGJTgKOjgypVkhozqRjyfzJW4_R7B2rHYHKPSGfIxxKiQOZkCnfgLyONYAG8FPEMJFojzhTyRisrHCkhqY2zdaRCHr8EkwuARuCab4NUsp22HIDHC6gg9fuisl5sce-77MHwb5urORUyKwAFH_zBsEjt2fxjy1ReYGorB5fsoliLypMe8Suj3JjxUQQswo09VGg9DPpaJ_m45MPcW3t-4MwiZENYQ2EtZ8NeMvawMpvTAGD93acFSRnufEM6ADKaY3ai39B5MxKqa939JWiL-pFmG3TgP4tu7uvgf01G2ueThHYiC3fy2aftLi3CezVR_POXD0w3YfqLMp-GcZ-tXtLWUOIjW9Jb9wLyNHtKsu9kEWfE4JJG1ow8rAuMPOruzhPeTeHpXYxi1-SsmWNDgVrtZZl47qj4sOFObgpwAwvv_706hNfuHj1AbC_Cz8b0ksdbPp8_P2DnMc4C1pkHl2OCG-5e5wiCACJ1yxZTOh4tpRUr8cRrSkKNfCRxU3QUZoMOv_ZgG6Pk6tVLrarYQ4TMQXuUuvFKQ9_3T-KhF5GHmbqKaVd7N5ZA5BugTnLLA0uEnr496EW8PTo9YptRX33WQ9WpbONBQO348LrnYN9cpM49pql2a5KtmiCJAF5KZS9WDvmFet303StX98rYFmkz_if71oGy9funEIDyj4C-R8F02QzCRcjm7l-M5jQSS9gHcJk7aJsJSmgqqxwwk_JlBzEJA-7lL5vOFFS6KeV1-C0C_cpakH69sf1yncdqi2f6qiicfyage3NcD9ijNh_n5JD-UNeZoCzGieBKxQFfssCA_F0GQ9BXOSA4HLcix-bfcFhLcWjncCkZ9f4js5bzwRviWEefYPuP0PRef_PKVTRlj03yAGlXfqjSKOqTz96Y7Sj1qSkin1SwaBf5wvzZDUfErBHY4yfQgSzKqdoi5WRD5eBkaX6pyBhSzo_Aq63P6dk9NdRGhNHbj9j6xYcL2coSZsO1VChqhzAAn83Rc8Vp6u57YsdVZN9Dr_nyFosU8fBrlf1R-jxs9mOfzRySYiS34pq-C0NWTInFo1O2Ze8Kfuk_G6bZxPpyKorG6YAIgYkTuFzm70XtW2NOK7U2ukOify_7-Eo-AKZ-soIKuEqNezDo54AD6npqF26qhKt6bA70Yx8B4_TO1X-FiL__Id_HQv_geK9Ka4_WEi9K-IQhlCM8wOa275bUtB1BvoOcDfBjjxTSImrJT1QK15mC2Y1z0xnmH4Roa6fmLAtEkQTA99i1BDHKwsdiVxuh78ulstVqylR5Rj6lOtsA0gq5PUkB1rP3Lkw_Co-ck0zNNkNwX4_OHw-rsL4-ryo7ZTSN21H0uqCzwbaoa1bBKGAO8sPtM7agScoSfb0TkadYtj2PEHJsFiYZNm1fO8XorUwBVuz4D3IHHVhYdM")}${toolbar}${__xT("J65Qtyz8GJN45ROOErlI5HJzJjnfW-TZRHT30re8C8t4r-UZ_5AysJoA8Wd-XZBI2qOwMxQYCsne5wwmHeA9O3xvZprosBzFViKOBAnc4rD4Rkumvuk4zJh5FzW6JeKEmq82Evnk-q8hmzrqz2tn-8jllJhvfhWh6yVb_LQdz_PiJarsgzBtPWjUsgGVJZdKBUKFbxGpLJFIlnSUNJlJVnTFBPXIm338LKh9DOBaOq_sH728rrhAdb2Ee2XepcVe9p4oKHD2gjioUrwU1bjurU0vZyhgZr8rrbsJV9Ik72vahmAawUDjgGFR9SQQQBrwV9gixberITCv3A7lAbnOPM8fo9zNtElrqeMCLP2R_QPS5NzOa28_komXfKRmAPDXuayq5NQp9ye03lQ1kPMiwsUtOT60sN7rLMIzB3TaIZ1BftL4nIpy3pcMhwU-kz5J9KSVew6siTfcRJaSJ3fegPdbAf2paAh8tinbi5vsB6g0v6bnX5fKShv5bd9TFNJnhdxhFpEKtnro9P8XwqggJdJFDkCPX_a1zNbzqQmTGue3cj815depv9KYAKeCtrDV0vuRSsPiX_cQLINni-x1g2TpceWdpOFo3YrgQct6f83ptZkAjYdvZLnkV6ezY9q0aKqnP-rn7mFtKh7NmYbjZJAE0_3pLx9KWRMj-3cQUiSfz1lJh8DkHKWM27p_eKGw6YPrIiCV3XInhm_nyu1FlhhhvUD_iyxXZC9UtmBo9n0Gf034fGcg_IzDoAtjleUBvjQ4mhIl2zWxGyOKIkhwI1xQNPicl5uIW6KrCwHeuCvEKajHF2S0HdLZiy9_x7Y7PrKi0YKeE7TPXCkuMWcqUx1oNHT3uGh8aB1IMrd3_Zp5Z-FvtHUdZYIuanyhZiOGjfweXiMQ2Tb-Vf87xMLeZk7fKYlEpXOC6nXVSOXlZbTSaxWLrxa67gGilSEgWfAxYjJT2m3vJ2lYwSRl8r7_f8fkUoIHnT6UeL6GNO7Qvv2xx-eijO7yIK0iTKT_V-ul6QJY83M7DEucWdfSiBg2J6Kir1BhtdfeF1vTx_PLfZGFT3EBrymSVYK7mQwhW_jVGy0-ksuctUzS9YemKhsI3pAqhhC26cU-stBAxNlwrt3OYKNJzwRP1UAzCb-y7kFcP2eMGe4-0KSxD0jWwgN4o0UWjKkyg0JS5lhwZJypXYZQYZsBBosPTqBOd5LEicUgM0c8JY1L6NEwFXKIm_CYpkMgyu-bW8nzKQqAgr2A3Si9kf7LhhiAXa3nAOFClts56G0swHA6IAEGAM7NWPTzrh0m1oejZehPK79ccTSxSfPANAUcYK0NMJOBzDxELUsEreSSfAChZkrsoI2wWnkzQJzfspGUnfzIl_b4Q4YAufdYbHLrKtqgKAeHfadbgxhQ73ZneA7S2ATy0_Arhhl8a5vIYSMrGdPGJs-BhqVD1-Q5bxIgAIn-aaURbnCyCagSudHXiQ3jbwrnvcfPyGupNmPlsSxmFoVUlBRwCVZsBG_j0_DxzhM0Jj4m_2syh0whWg9FSxeZXI_0sEzmYNagwhGlU1j3hu9HyWGtVfL2DvyYyB4Qhb1kQYTnMp36lT-_0DF8eJv4-HepFBr8puDvyri3YbqGom4ES81PwphHig-1xXAddQdJriUa-gkfF-SVwzyXV4828Kn2YvQMCUq4Edf4Uw3M82KvTeUsd1WUeC1g2VMoklaS5y9B-usPOMPi02r1B0eToVc0FV4qY7j141mujABlR-S_ogsI-OYxsq7qp23i-qXXa4qSca9EqX2pp_GgpXHAu1wDOi8SaiqSAs5W1R827T2PULrs_FHMT9fKY2Yax66pgSFYbc_rOIl21OCVNDe44Mw7akvhD5ZL_Q60HzZJQ4lg8y3oSKrHCSTESdUSQJhTxlfX8j9zyrCn-c1z1CHf9Tln7_-1KVoXMhzFD8UKRHWFd01EqSM363NAlyfkmtGlsIk4HI3M4e263t8YeKdXxq0v_89Mx0fNodZ3LPlIklmtn6n3IUy6mthbwdlR2nx1mvUC28ciKr41oY9EFZcqi4fNqDVIdc2a0T7VjO7ZRz0rgHRg-kFsxVnDFX7S6lVQeW9LqPG-hWh-HxsjLfCquVCWuhGMCLNbPmbhH2YuFV13rOcx1IuD-81knOZlIOT8Vd_Z-vx1SntHZLVgeLCbrJQ0jXHQ7bRTqjkipS5a-EJfOhU-lb2Dly5KYhOpQzd3dGF5kKTo1G3plEAtcC-j2p0z-Zvg8n-X-d-Eu7IyKhh6Zp97ZsdBNM9DDbiwkEMR4gAJG7e-0fljAYVWXtrvTBVnLwDiYFurLuWWoAPZOAq12jPRpAxUZSsAAxW8Nwks65GMWgDp3UbP6asvVXKKaYkaAYip1dAZ7tbTRuXruSCGuooE2Y2AlWykGp174EMaaGc6jE5AZAuEcdKrdRCgG4lhFtZFAE_jON9OiDdLaowQD8ouRt72mv7r63wuvlBY7vaGQCf6C5EBDtwbBb_0ez9wFqzNAg56QfCdypenPwI09g79gikisYGt8TgHiDmMvmNLozxSOY24LN0D461WGdFm_S41M44madY2V7Cc4dghsiS3xutaFC4veR8vbJE_Gm0JSt_rTVB-pcSeQIitjB4JiU9JIquMTq66CcfAfmEiSzJpo8yxV4mk9HBFv2Z0Zgv_fy77AVLGP4GAMYfmuYqpmtNKybfI-2ZBnvFxHia3lZWESVzKN1CNkWNTNM7rFGI3UXHptzZjmiwlDrbThlKCB-z_6BuEtLXM8kkdJYLYdw9BbqNfI_N-zcbvc6cA2clEpteTc9hLUQWnH7FxtZFcIzmuD6DFDGS8RKBYdVF9lPJqTx4b2f5Vxm7WfTtOCtQXM0DnXJ6Msq9LRrGNMo6lkQ0F7DVGnCmWKoUbVY3uwHs06BQPH8e5k4OrsF5rREK5VXlnNnyr_0iaitF4APZJayX2yM3Il4Z8GJ_VIh9rNwH_tsr1dJZMOShhCBcOomN1jAXFNm-6tKJIlgcctcniUloH9gsyBidA0gM59PGZXc86SuBgOfnWMpYni2--NBtL2XvKODdhMkhuQNhvrKHtmV0Fy-8BhYrNWQ6ZIChAfaU1CuOKrtRnCPgLhbpqx0P-6zw3i71DALPFQVHiNgjcABDtVSRLtJ8909Wcx0g0W0L_ccK8bH3C2oINScTyOrk7nD55LyvrOOQrrQ7w-HkV_RJnyz5qxOkt99jnT9pZwoUsmSfAmQR87VLfMJE8WrZPgduuRN3vN5FlmKdUlY_l_aKqDRQyGyxDEs1saD03bPqELZIgxedjvx_fgM63SwbAjMlMFhoJd6S1W5txmXCMKxqFDKu2SqJ0ZZT3BJAl9CBhoK2C6XGbeFxM8udkEEWtQZCTdiaKFIUJ9puvxeztUna6wTbz7vzZzr0WtzDXgHZkacsTJpYVIUpyhgep3Lesa6oIThLHlngBPh7yFGaU1ryv2_wwOJYRLjB93snFWoI8PdMaQGkr1jyMsj77_Y80k0RM7NiyMH2uOSfngxScJ--tY7IiAAzxsGnp0yW8sErmAu49CkmgnEsZdZ0v_XzjKRKTq0tslZVtn0jrX07L-CRwCnQW58LFoHZDcrfAgeevLt3MyoSPpRhi6HcXEk74zW1nR6uW92PI5eudBA-g6YIywZfiMi49FDtmTFRnGMzYYxNdhPGjUXd_C6Bpi3GB-szMarxohPHNP7-rqLVT14c12bXOx-X9fs1dkQTHZgM8dZ-VvnvyWO-Tio7osQC6h9LGzKoaxd4I0EUxqDdaMovprJcE5ksSC2GlUDLbRRT_I2XF3ZJJLzxm3u0ky2mTFBkNQQ7XOen4w-tjjWRdlLhtu0iCQALVhF6gLEvc8r3kY5R7bRQ7TPalecab2Rr4cEyCH3PpUY9vO7yiEUahrTyTGD1SbgusOBv8Yw1D5HLh3r_5pAlxTt7xFIeG6kK2ePlhv4Pe1_2zW1n0RyvDQOMpnvYD7aXl3S0Nhmb06ZF7A1fy1QVuHBl9fBUZBZWxKvmDpBdevhZrKsDjOHzRX5ug0qZ12oWEHa7NJ7RGrF_JAKKUNjGU-9NTM7W26t8siVZve0VL8nAQJ2oXrz6pfGW5c67z80RLpR64H5ggKvCbhXDCnrYt-vxL_BJWKuliZdbn8Ld53VxlEkHudChvz6pg08mSyWS5dRZVbcoU2YlEyjKSQMDPr3TMEtzR9G9NhiIv9SwDyICbY1kBmt6_bvsL9AzgGtThB8kOWWothkP9Wuc2782I-Afh-xyL5xd4l1C-xZQBkLQU2DmnftCJktR1OQOnxKx6TmkKIjDGSgVVcqcsZ1Dp0WkDP0RsOPbd8Vpu0Yo5-yPFqzL7TTmvzZX8ilX875mttHGn4P3_AWG6PpYdrMmci6NZOnUHF0QRnGs6LhJ-Gi5qq7hE1RjRHY6hDd9q4Fyc4qONEXiDkg3-sW7PHWuzyA98iPE0Ebopd_egeMTYM61IY_Kf320cx61QrNu-oPomBIZ2oKJb_j_WpHgjfMn5e3L6ED73ccGHCHu_2XJWQUolP0GKGhvGhYoRiSMU6tNsmySft5tMpcfOmpINvVKw94OV44MAXvPPkFsdiSQGf8WFqVFUTewAV3FRakxKawTqoaE4p8gTmThe_kozffykOlORVb0u2Kvvu1B3WHobdM2ozB-mF8scUR8pJnS5GjSBeIM1MgQWq5K3AR22ltjZzpBsUHUxPA7R_lAf4g5FnkmhCsQTum0sqz1uDAYLjlqKYNlWykXu5koQW7heTtl2LKC891UzEHfItA1bIaDFF-60ol2Ll6alC5YSl2KatB7t3QGZ10UtCg_wauruOgWLCMCt5XO7XaFShKQfOyxv_I0oO2QE0agGcmteGrxFflW0E4QNZY7Jc-IZHmdt8BICba-_hUuwxXfy8aSSzXZPUiHkagr5ROkzDlC6-w6YQid7bcEFISUkkPOJ2vpUQPn5bLM6_rDTa7NMyM5u_1muMoD11oSoxJ9y4Ejqkvhz2AVE0FPUM3ZhK6fyFAXpHNI4M-7t29KxLmjFxRqW6HBFTjD7q1TUvzZ1guDkNjWf9ljZW3Eb7u2H-CgxBoCPTUN4_C9Uqb2jJMVtEaP_IqeTOKwXx7dU8pkbqhjPaC7MFH03Wk8KmduvonFwJm27SNFEQ3YFl-t7qhbxkk6YsydC1tncwB3k-It_RgF_1IPTS8-yFF11HVSToMGOhwUQMjbqAjTYZnP-k692TPlBq35ydyN74W7BzmdEb0XzmQyjKYdrbSfxxgK3ukdBIt1uVjkv2h701gEq_uNKEmQ-tFwwF0-46mjX3ieW86liu4uD85F1xi4ae04fJ-KIZpXpRxWXiE2_PrvpsIQfjD-wT3jTzOE61yozt1YX9p0bveeLVMM9SdN4hRuC9taEe0z4-3DNZoaiw9_103XnK2ZA2qKdv2oqXo_LfMFjIX80fF5davL033ew-zd4e0CnC3jvsvsojErTDq5bofcuv9d02botVzy7gjOQnchaIObG_AhzB3yW2p2iq9OnkWkKHn5I8OVmraOWhbp0FxBVWO1rSaArMQv2Cl7o6Fg-EEaNYAFFZQOf3-PMX0j42fIu1HK7JDSlM9XpJvFssnGFqWv3d3iGgut78MKdXmWzZw9OMMLL96HgjexkKOjaGYReEncPW9RiLjq8fnVg4l4a_vNj0jg5w7Zwc9ulve42OX_Ll2ujbFTzzvER3gMCdye9qKFcJm8R4wJ3abXxAm3lUlqR-eLwh18PdJ5Do094lNcSWzZIDcTdP7hleMD6MrrSwtNhlm4673SQ556QP8mqc5q56WXDYU-65_3kJQhRkLrJJqT_jgIBEPPiygrD3tZK1DGAxOekiGC0f0_7YvhifzL6_hxVDL22puS9qpG4uazPLFmVbQ-KqzD0VoR15pfEkEf7AM7G-MPwBnMtizjYCW1_XR_Tr6lXQYKmNQYN7D4QkRNAOIWAzta61COHqJw11b0ZHVNfxcLGf_2C-Dre1ba7EZ_uyl9aVxw1cBbqYb1aOh5Gzby--MtNTUt0_r617OZHgc-kub0sfur144DmtrXuG3NCxT6rtaG8KZXpRu8zdVpumWtTrxZdwebCBLU15zbWGuqOqbxqAtKWyPUsKSDF0co5CEFQQr9h1GCq8blFvv7F1IU_OFITu8FkTYBEsoXRSlqLLT7Ce1aqqAB1kShdMSHVFFgO4-lBI7OLHvLJCmU7q1tjlhyKHES8z5tJd0M47Xg9SuLsr1q0OECHrXFFQ1UWGEz8guOnXFG9xREabMTn82YV_EpRnhHXBkWNaOs_U7lH7wBMLnCHvbhVkOEi1aQzgLgnU_iZCvMJZvNB9olwAtW2eI3cb-qI1gzGYi9txscIe5bckapChJQaAU_0WYA2QAdn7L1IpBge-hYQJK93KLDe6-I_Ie8qlx4lqVphMNZFH03f666UwyT-Vz8Caa15M4Z5SFZJvbiObQoroyPNImzClnVtT7F8Ygsic0qo51yHIwOPYGT4TvxBhQuxDny0athYDU27Ka9chnwWWHtHTDnbXgdtVhayXaWaawFzzIDA7FH_faN_LvuuvMDWCApYEQN6U9_reWhdN3TQ0laGZgjFZm9oi56b3HB06EZz1hkIvxXOnEpDAEzQNXIdBv9TWAmoSiqxeie9WlMsOTqEfN4CFqJXyVcFX6mNn2xa86zkxfsUpuGKUeVUniVLwpg1CfCrXeU1dZBEVyQlyAXA9J1I9YEZwVM8AL0-_ENRBG__BAyLSK5WYu_YtMrGhqq6N99DOQRehzJTnAB2T7l398VVQ-O0OIbcWQMnv8whuyDN92Ih4H8PT-EH9rSbchtMUBCjbiHLnyv6DuCVxiHucABUBzUyparPAB2xoPGF__Up0PB8V7Tf_U6I-jjCWifn6eR5ouadV2DVW9ygMQjdCGA_fm-ZQqKblPOx5EHI6idqjL-S6zwoz60x4zGBSTC06vobbBii-fVNT8T5vjh4R6IYt2b7WVdNn-fCZ2Yry4yJuEQ6ooRjyPZCpoBVzI-f41Cd9dyGcXmH-SKwJAVKgZS2hXAgYtiD-6RTOMKTLgfMEi-mEk9F8nP_nSyV2RRPBfPodcDKh7simpbNrqpeQE6yLF_cgefuNB4CvDy_kMW-bAYQQnJnrvyq3-97QrJubJB7go_hEO5IqkfIhYFYtYFNW4ydMGA__bVo5dkxG6eVq6RBFKbAA_pDfbk0ORJ-Z52-wmnmHL10Hh9mgxm6FFtx3wubyrAXfTdBA1LEUqNVOsim_rNa5WfQQhYDroTIz4mVJ8u9iL_ny2ctWkfl7dCVxXCmNaBP848NGFmMxJa3j3djUj9B2WwRobUtDKOvCVxf75Qeeo10NVBQUiIlMyA4q3cooqCqE01FvPt7dQ2uVni66arA4qWc86_iRJu3HT8u62Gsdxqfk7BUNcuzNVcHMCsRFEN7krubE6dluLVy1lDJfbzhtAlixXxVf89ddrkGWBW4PYS1hXiUhoO3uNN2RCvj8H2kf20sK6yLLs_R2B-1iLERP25nUT93BsH9JDzPoh3UpxXUws1BWfc_y48OIA3eYBsWQj1m_pxjXCzbJC3FNmgfMjLLdOtQKb0HilnVwe0PR5g2e9F_YMwf6fqUnPb_ksRxbwgHs2wBITuhuaU1ZzezSjaErAgdmwvxjvrlUxZ9f5RtASzChsg-CWynwYr_zMkDlFIZWmX9FFl0BjxyRnzVcjE_UqegKOpQJUby2r3i-ThbK2vEQpZw01XKOlW2WgI3NW_FDykVqqKAQ4o_9CM35nTtbqO5bcs41WyP2B8jf8flVLWMewYHxe0_mo1egmNU5nbIvpUjER4HOrMlxNIldfP1zdwEUn5rt_UGv7uiskmorLCW2ZXoq3dqbkpfoI5jm3rgsoXlPgM7y8UHrpiKb2Qxw_eyo1QrwoFLHmsMlhKGvf3_uH6phX3VytDrt-g56yLiMjVimSfWYb3h0G0bFLHRFqgvulVicLXckux3HfvVJ2vTXaFr23bMa8ToGZeq5DHXAgmTdto5o5dlhSA6nEU8ncx1nT1GU8N4JMjMkfptrOZkCTU4N0rWmEUZwqcfV9g5aFpZQDJTH2NS-tIH_YQwAWqoKNb-wyparIhUMzyhBLJw3qhHC6579dCDry0oAdP18YckkC-Kp1i88XrQfgxND13jkYEnN6SsQ-WDfw6gtidBOmKeV-N-MdQGIEshoDtKH7pY1WLNiagrGidEtiATa4uIqt1efQH6MykD8pX3jCJpXP3JikOy6btxj0HuMGYv1zdwCOr-a4oLRAlIQwsQGsTZ5a34syAxnzbDEZbFJgrye9mDMSw_mdDC8_4_W7RIXWa9tsIgAMOMQ5PEkDjAI6pFiOLqW5e4bjQ_7lFqPmMMYUI6IZEIxHBSUIUMsEwD5sxUjgyphpXwK2nQx5X10472g29Wv0cVkxG7Ka-S9VmBcffWxk3bsb90QFavh_a4q5L2GU8TX9e2J76BtA9bhH82RsoHGMT2hLrMqPGLQlDWcRWTa0nS-K22LStxozQmr17PzCa6Id8Eb4_MqumNy2xGV5S1ZPVnwdOza7Ot6R-JufhOZR7KrHQ0sCp5rQAvFDppaJcXRjAQvsVpMOkc9K6xf-fRyFHsH63Cq6_3ZFnncqkGuo3689K4YP9TBJfUalxx8c6TVV6kLyjes-0kioCqPlmv7ArggBPGocrXKC-1diPUFiErEUJtAd3_D8PvMpF_HpD1C2spMo_TSPX0z8luhh1ZAxiODy50yFocREkTv1RJzXN-dLGaKL2f3MlhXwm_f5tVKHcFS_8C2b1iR8BKh6EO7azwbzbYpNzKPXTdAJ9WWZfrX-MDFeFom4KR6tXiytWK6FTh6f9N_wNCXjBwjMuZVQLouTMqfGuFigBdxpeBFosXaK6Y0aS-Xr7jDVrXz_wp4VhIUjjba1hLLkdtpRukCCLJJpHSWXjEUtinzlqkoAAlC4Bx-F4Zi9DqIjqhAeQdugZuoIlrUWSXj2SrYgE7KeDm2AwqNII9ma9cdYVK02xNCUAtRzT1HF4Xw17yTKLwcOhUYcenmLlOLj2hIZG-_tISF8Es9l86FYuBCl-5sp5mUeC9cpfMMgCpU5P4Lh7dl2KdmNv0BwkavYHz6vjKv0xAmCcrRhpCTXvsZqb-zZmdGfWmm0HtB7_Z6ZeSwOE-vre3ffGo1kqQAmD83w5J1GVoX4kOlAZ3KoxREgilnxkgHYpFk-vwDdzDbiJUDCftpFLw-Rc_HTJbAFfLXtCJhe3zgp0xiNJo5NcR8YRB1NZw2RDTutazS7_b-EnHlO_c_Xcc0iqDo-qly7yNeu-acUx87n2mJtFg9etWSt8-psDLkjkAcBDJdiSfbOdyqB_I27SawI0ClFG5pKM7XJuGRqYfUA5Dea_Q0pl8BItTo2GTXTsyMIzvl6wuyJntLJC67D4wo_s8zGDNQ4UFBwz1QSC6QEzhke4M4_pgQEPaViwZg9GGnv2zaeSLPhTfGILabsYWt07rJKLqXr9FcHH7P3k8OguikrsUE69zMfewqTvYSXhTjZga91b0CcOzC_GiwpB_wftk_dYaU8doE_Pi9YsAC_4hVqC11X_LvydZ2Q_zH9Ga3TPG44sNOnjuDlRZ587aB8tOrAjAt5zOEAg5r4kYym1HlmblaoPo-NjpfiNkSAYStJkpQThzDx3fprhWu8KjUtJZBp6EMw6kqGzJp90glH-ZzfW6vuUmXJwFIYGCdA1qMawt_zCHsE9nIHvS4IjPR9gLVaTCh817zcaRLrbbQkWN66RnfisKJpunq1UcUVbYBYdTWJfr6bCt40aluCZT2QxmKo6VyXbaAU2w1jrsLv2ed561wB9j--4_wAcd9e6vXrsRvOIzt9Kpfj7IAiWbK5s1NUq89eqJ-IA8zVaqf5Fc3H4C0qukHTONN40KK2uhFPECJN6LcR3rVno7j1HjxyPu1HFpSQa3XlV5c8npM9GP0QPZKo2jIaqwNAQRw9st6ffRfML6Tiid2_zIEJ0yWjDGp1pGZJ3HmPLswda6FOfhLmn4g5GX-wczHu-7kpZhOFOnk7c7dksL-RVYTY-Ffkld4sB6YKmptGNXOaemlNE5WsL-XMq6jlHbQT9jQ8OyrAHhe5gBgMHJxTh4aUMOG0Z_jcRt5HjXZoxsJhr7o4CujVt9M6vjACoojoSWp1JWxjAzL9OykLMWIJh0oyU8G__ECqEqmS9N2KJ6UDuJavxxyVpwvShs4qn4wDADrNbXbr84kEGJdj36TA5pSHxCcar4rvh9KBR3UKaNF-hb7xUAvpnmmjrLsJf4zt-nBjimTUKUIanNYc7ASduZcQcvj-oYzTND7i9Wbuda7cfyb_2991u1VaTC4BWcBN3wZfVINZj6cER1h8llCWruIrWbdYULMYqeRK_TqEqpjF5Lr-NuNCYWlpM2C9sXT1VSMLZimJ15qJuQlRvlE6YnYGULY9SF8AnZkHgdNiymufDUWSnyKMUrrYogCqkzpnudGPc8X1q7qeav-tYbKC48C--4_Pp0e51TW6L9mfYAe8jSqimk2RCT4G_CCCLMhIocK87NRwpiSIQkRl968anN_GaBvf-ssgaM97qsY5dHL3TUK1S_TGtDRRvhqHwO-fPkADWm4RxGJ6sNz0QDZRDw_OhNWQE5qZa1okztxEMGMis3nK-EB4nFWOtwIYmW3EYmfVuf1_hWBbyFgyQtIkiSfLZmujxIrKULFJ7HtBbMsKFWdn-SYl8Rnid1EAD-6Ygtklnb_e6XEaIT08NB9rvzWxLG0JX2DJohzRtmbvr7Vc9scGXT5m4_vjOpiQacn7KxneDrfuLnHiMrvqZpyrp_MEmLavKOpg4icDHzFiRK2Og94e4fWPHa_74F1qZR502V1n2Wbx-gXkpsR-QyA8B1rzZ1IsSzcNaCOFzyCEeMLFS_q7Ylng_52LsDNjqs0f6Pysxe7wnWALrsSffzv3WWIPOP6KWjvAg9n_x0XspuGKN30doBykJFxeNH6CQ3bz7-Eix2WKHAivCL2qAdHW-RxzK2Hg2SG4s5x4h0B0CQhJvfMbAmUiW_D2wToTWFtIHBnmBdee__TzFyUoFe7V42muCkLw6cJKeL3pS0E-0PxBMwlSyxsZKfoKtUSyJcFKQnVbv-8etVtHKwM4Y4tcYi4iRka57Wxka-Ps6xDouN2re8ZiCIfMZW2fw02Or_65Lw76TIBWnuRDW8T1boIMk20Aln7G_r9AqsO9BSZx1oiXqxaNjbZMwZArvOUN1KJXlHX1N_CMwI29krcq9c8wQM4HTC21YilGjIu9ohbi3kiwG5qhIXucquhw4hldBHqUQdNSCtXfJ1ErBAWtUrlNK_-tTiLO2O4YLxp7wvcr1V6Gd0JbbPqyUCyrhMGH4L8c92VBdQWCmv56WXfNMNjuVqluohwLXFzQGKWQ6mocPWTIR1QljRK5q5NGWW-j4S747ifUi3ZfS_3DNXbiznNvHaDDu3J3DU5vGbx1Y3WaUR5PTwCTSWjhsEAAKO0bW2bQNu_YlY2x7aD5dmYj3aK0X3FSRxzbJkORhVNFmUq1Cq8GAZa7kPSezaNoahfFypvffPIaM5WdyhvowOSdzIi8EvSNPo4RL3suUQt3LbTcEIEi-do5GY1s2K_C1MWpEiRnNMTvnHDWIXQgl7tLjOSoaw9r7LrJ9prX18rg87fAuC4_crRmS-lLI1upEeYNvaUMAwzCn_78UcR5OM1NOVmWPq-WC5-MhbHJQH9FVSzsoixefayW1QQ-dEEqNcz7nZcfy0DuFj0kuzJKQpyu9ffbZdkkzW1d5cS-Yw-a3kONvz1eXcyXUIKzDyamHBwxGBlAgBgJSzQcr4n8Okd86GirTqbgcTOR4PSDeVKYerhVmch5dSEeP7QdwSRzwcX0_fggbBGD1O44jHB7V1E7jBMF3SCYeX4JB42x3qk83uiEn0wXVfyOCN_aZqVvx675i3rxETDb989XQ3lDCnMf9ypVVTde1Fn7sFHoNHR2m8QD7xLBiMxXIItcqVvAqLsesNLoUArlYyoPKpICPRBMgxO9co3poNHIwbHk_pkKaA79MxvexlAQvmpgjN-XLw3lyJonr5MOH7Px30RMv8S9-1F4z8QHkM3qIEFKzwEY7S2ws-duqbRCPuR4fnXnn_hpoSeCb7V7mIgeWUeoBbJBLYshQSHI5z-bLYYClYY09u8w2C3y8F3CBs4iSp58Wzs_WiGJFPg4S5T3vEMmLsVUI7G-gIy92Iab3X863PrdTZP5XiIgKXStXQraX4mNU7vkh_D7wt3BJVAHx0MTprR8a2uBCtmB9gXV8qubos9emJ6PvvqBXEs7wfP1DGwveapkIHyCxI7acckrOj87eHv1_inZoy1oRqQC0Cj9muZtXgUAvgC0lIv2UlWys0Jr0QKwSmhMMyclBVcD4gL3BRe4mjtUhgx4c7s8wighNRjFoXIjO0WoeQTtnaQMmmMlId-plTNJ3MqyMbNdeMPSlGtVJHb9mO4DZX5jGXR5StLcE9ZHBiSDAFlD2LxiSTegLXw9FkRXW2VoA2etb213v4JexBFGeHfNs2HX_XrG8gzXY3MkxZPENexZ40XKnr3gWsGlWnthy_hvkxr9lw0W5AV2l4s2jtUNL1204XEk-DkA0cy8T6UQX0emoxpqIiFotuqMgusfzRI3Dp9hfZsOKBU8W_tWcf8EhkUT7cERKuq6b1SY6z9MsLpHcAWfhNEjzRXridsjcHnuq51HeityftPwNntWLvZ5Eo6vjHz6S7hLBFvOYbLG-7LtoGsQdMYl9yRoJIK_yUXqg-CPtGsJhDXzwrmmGClctVQFzxmdyEFtkgekvFGoJ62c7Bsp8TtEsPph_2C1L5HRmWOOayIKf_YucoS69ApyOaHulLWCl4JRc9bh-HZSsJRs0LV27a-zbs9wzKJS9nofqVh6UTy_e6zWkYdPpZ_xN522ya9JW_zdF17cbTE5mBvFmz8SMtiRsfbkAoMKNf3l_Jazuw_-iJ4LpzQr0bo5VICZf5gcBks5rFRIUYf3G0rT7iqoRbW6NyW_RvR6lh7IxqPPbDRZjn-S1vnN6yj-7UyXLXdPtMg869z1k7uHe8Tf1-nJrjL6wSF_lxZ4bW8GX85ob2Dn0Q6SAAWVhi7VoWJgaPqF-KKQOabq26u2y_g16rzgADlZ9F6FpwKhGBVUt8CBODETYKbJOxXU1pT4yYPktNyMVlYqY1q8jptT595Ya3y-KRomIq4gtQfl8h0s4grMp_M1DYBmRSM-X0ohJ7PE5YmTOXwG-GKb4yOFg3-SkRIntHJALaqAA0dMY4EcDlyLlVzxfKUQTLQxPcBDWZSxL0pNiqAJ1hED-4N53mnhyHYaL2wVa1U4biPzMHPokhPxK8B0XzOp7hIeeLhEz_lePGjamTQ-mNYsD5mvJ7p7O-GNFdmAnnJgsTZblM8uVxmOCDvbFY4epzj92xyKFcNGBkV-Ycef_QFtewAo0axhvtgo7iSJauMMWxqyinp4hFqvYvu6vX4GELz44g72-_zI5Te6gNyVE19_w6FNodLHxhKCgtAhfVC1PrjzdDzqBRb318Dd_QQbLRvdJS0ZgOT9B1BR1R976HpWQBAy4Yi8GC4DaaXpVgeue4Js0gBsKCgiVG-UXvzJebFAZfLuB7e1qceINpjiNLVZZedIe34YCJqiXXZuqZAiHGseBT3jPdec4Aejo7TtL7YXsY0W4FaQW_B7mMQl7eRgIJxTB3Cg4GmTwfLgDIigkZlG_sHBuMCuGsc7iG3ZY4UKw_QpiA-S9W1Ll-SDWExL5uB3n_EyBoG2bPCVDJweLr14MPfVczA9wvhv4dUbiNMDcROmxA_09bfo6YU3K4rijUd7339d2XV0RVlF-xKvkeq6QWyaP519Gu1taZJKr7ypMPzkW_aiAc4XVDjeHbVUJ18tna27lHvuLAb0-qjfEzTRgE9yfW8Mo2L5bJlv9r-8pRCpBuQVqBePDHybMqQ7iKdnq5KHsuSKr3urNa6Ql6GN7wsCU0tBU0Cff_TCdIKGq_OtlY_W-x--hHY3rEVKI0DmZtc5NsgsI1F3exfjmw432j3qoiVazwYMW5TcQ5YsJTsP031-03nfsMzFzNVOApKA6JnkWysTCB5hJezCUME2yUOoXTHQsF2WAw-v-6-KvylCXZUPRszR5LAtkLs4hfXb07FslXaY6NNafjpJdTEe2JNM678T-vO3SNSQUrDNh5VaePvh4esAwGohrrcGUIZUlK-tm5UsoA-eDG9MJ5jqB1KyXoHlihM8BjcSmBizIVws1oJ7DQGbgyga0utFFGRwuqn5P63qP64os2FcqMc5fu4qq0O2G8VVk5C81RZ9TpIjXSdJ4NkLE_NRDFcehTtEjKFpx0UXX6J5d9sK2ksvHpM9uz7I5b74gzsIH_2CpUei5GghMUm493zGKaQIa69LURyOtV_Uw8wf_yVGcrDT508-cKuP9r4_1Sg_2tthL-BEP1h5iIAs2q7s2CsCbnkHQJM7Sm7sK2GE4sjPprQFiu8Ze2JigovknWmm9cBId3GRsDEoFvqTeoCeAEAieNGwjn8b1h1L_sBP1xTl6SwUE6FoWUZ7bgnlxdYUxKUzkqN-LeeWV9LRthDrN93H-ePyyjuKdGv_ErVyW15wjCkktLXiHzQNV5YfSmeZmzX0uLyUouplgfobUDU33EWS6SWcl6ka5p67Dhc8MdMW7J0rQFwXv4Wg1BqclSchHNOOgqe-ugF4ZtyxbMyTPWZz9JRiasRNAAWKLRMhAO1cpi4Zwk5S_w7M21ineupZYi2ItGkb8fnwpzbBqLk0COy8I1ATVNdGzdm8sHCKYlznqjFD4kFX-v6E0CkYA6fzLhavWujxzNPzrJrf-4cClkTMaQieY5zAO3YdaViX2Bok8lxBghoVnI1MOHkQ7n-VRvd3vbZy1IjGT19dHt5SAEDWykUpEaHL1NNUBzv3SlMksHfU1OG-7xbEQNfLCklM_5Kn_BC1Jwj5aRBcm5B3Xa4B2W39q43OfxU8aO-0w260rY91bCNt_ktnEiPSIwIgrNKFzoHcBt127HJFhYhPba5zgegvN-dHOKTTd-qYN60IxkWOywSDXeMEMdE6yhpuoHomDfd5irUJoAPabL-r9HnKZ-XUWFA8GWkYfECy5TtE1m6v2DozuUxpEn8wrgFzbvLwS7bRvOZ9gzcBxOWzfgq7WPZhT7pA9yoCa6cDwUtBEGrZhUmLdJSFn4o2M-XxKFK6ExvnejgecYKofacXHkyTk4Zl6kT5h0sPaRND4I1yeG9K4jWl3V1si1-bckBC_eKoSnHUPOobcSXPYkp4Dhlf-nb3WVt5HBOoDWUVBrIw1ZxKXGIAwbad2z9PL1PA-zSJ2kWApXRcon8wd2R1V_uUY2LtZAaTbuSxfX0Vm6hjuTg3Y6RHYJtl9uB60jmAWh4apeE3L4rbS3n0WVc9Set3tVfao_RHVXqjva6SDJAfiMGGRFdJqWn8NSnzJDVUW0ssfIMrpjnVw_-z2w0-FARdq9w2mVd4UNWWOKDUmFB4G2HgonlbvIBhQ8cNb4GqSP6U8k90ECR5dU3K_96m7NRBkdEp_opKunQT2LChFpB7Z1Ph2SJ9XstNtsnTHSsAed-HjmYBnQ5toOrdde4yDeu1V8XQas0nKmk7mQZ7AgrTEvU_VC3Mynx_LKPOyDpfIrEiRhk4lrn6RHcsFO9WJkQQBYTs0s8uUN0McglekDPcL2F_Ge4wmCqEyRWcBUbyYRSBT06-TrFROkDkJ5wsvCoZonlMYuRv1ypuHWWtgm5Ujd7k52zMcTNNue-PJd0m811L48jENrNUSf9lFKB35N6ErRkAH3GalS21JFeFqEmczkiAw_dkk7OitLmklLK8AsbRE37BL5x7IIL6xSGw8x5i9rRK6jplaZ6HO2-oi5th7a5DXNHGM8FVHQiVy1_SAyiaaGllPv1LCo8OGpy96OsvMKF42GPvMv2E9-lhuk2Nr8JD7SfRHziuSvImxLJ-IGBoMObg-W2NokHMKCVpOCtr8_VGacEPywXGK6PzpUUXbyQfOPQezLhgMchvAX0dzwX7zgAIeIJYeFdtO-Ut-OE-YesPu35k8r3KPQa9aOYFJT_4WQoJsCT6X-xDA7Ve-kK17RpyPV1Wbb3MpUICCQMFCCbuaHCy4LelFi3UZB3_q7sl5ye240el1V9BiVASj4OjX1g3CegFg84Sb2JfzLmGVeJDIm2qTAfKUVYBX-64q-LKz2ou8B72IjjauW6sgTRXAXQPzmufJ_UCJ0CzhDWq0gFBbiyAwodBqULraeI5ROfpXUu32ewHqs2zi2UcRIjG2nnjwrUcg9w8qEAwkqXOLLfCxINdCZbuNfCBILUHy8ZO-m64mAVtQjwSlz9tsgIeVdH-DTWlGwCi60Xchjxy5vcnM3rnbnNqsIj2A00u1RrO3sTCu2CJo_-LmLMeljLMXhCn-rV9vXGYHmJ50Z75Tg2Q6HtG6NBstlN8Kww82X02wCwi3ISQybxVpiNs5AYh7C-tDXDF_0b1bYRgnkRgLfunIh14bD8dVj4wGSiDR4RvJnabA1pIzBz61jMjuHjJf0wCZLmLjhLjxAJdxKghfVgX3OKC36Bteo0thwif4rLhymRL4XKwS31kdnn9NC81169z-COcBm-QzbKMqAKFYJyRKdBfvAD72q8pip_jaMIV_ipbPqRMfcZjzreZmlNtDyFqJ9cHhp3LBf5a9FJXzDwXGaynIICty1pOm1oKQhzQ5iV7ch5oBriameDj72WqMpLe7MJG_0xlGMnmGquaajQHp2VcT0KsuZcJAPY-EWBEWcWrWyWCvLb3EH0IowFDMt9dTFzPg6CJ6moQS0maCl3NSm7MHMDUpaU_OeqKZYja3h_YrtLOrHkgsiwsCqmklNpe4HEcEbD_QAoNWN8C8THnllZoRurai7mnKTopuZ87SMpUIgeLcX8gH_iYMAmvAh224SSy-Ix3oPKJ0NQ-cnsm8pFJWBlCjIDsGBCOQ4fkbhXOxqE4NTglfPZ89AYoGwX_0WkBBm0EiSZV15ZWIEZvAU4pb0dRbORmVl-o2tVwufrd7zQVoT7M-OQeFtyL8d_iUwaiWZjm0U90NV4bs0jQ3ERGsxWQh61RUfQqhyyBM4DJcAEAiCHkUICbmy6V92dCopDb2s4AxfuRbFrv9B8S28F1TbUEASR5X9tgsR4BaML1jtKvXMC4_V-DFUyGFW1AeeX0aFgXkyCydvhsDqTUaPZdFp26QieuUkfkEovAIiDgZE4EWj4OqDNOwnYR9ZAuW7R020vC8SAzkxTMKjFpi47LI9jCKvdGLKfzJvNYS84i0mNR2BQcggovIMdUVml104ijku55H8P8k34-_d66NZlKwR6ePjf0sTx3DLv8TcxKQ0zTdWNccnAYFWQ3I207bXEvvNRMxKfD1G9ebYr2ZOrc32IrHI9Hzlcsp6DaRjCKkAT4dZJuTut0hfrUotXhKF6tXGuAJz5B_pvZI-oenvFfkxeohgpK8mF-6_CyWFwwpNnImRKt81Nj8zy6MOdGGIuH4cIafofDOGyBNsD5lyf6Py4lyYxysBovsBv9e_vb4D-WO1aBXuK4vpMc0Zy1GLELUyxtRuy8RDFjoKGIcC9ylO9DfP8p66iDQ3nkOg8na_fzW7JrCoTisFW9P5RkoddquNkpCOKw3_g7U0Qp1lGSPIUOtrz0ogBTtzJpijH1Tg5EDtSUZWX-SPB4UBD6Z59bSd1sc4j05eX0f8FfyjGsmK2cxzdo5ZxDJHf10bA-TUhru7I14QAnJGw6s4RHO27reSUxREyXcVp-4tMhenrzYiEhHu-zpKq6-QC_8fWkL8qOlTBwX0FKwgQ7i7P_ngJ8PrWyYU__RcxL6p70YpkTtDW82G3rjz3JFg9SAXPgqcP4PHg1dRaihflRbkEMZglnD-FIZ3wdJbRnpPvTznZwOcLvaYwSxGpp3WJiTRzPGK0vPkbAXyeNN0CxvDgqfkU_SbkX8DbLde-_cqcO4RvVI66QO4EsmdYPNalMobilUBwM9W9cRkppLKHubed97eAxZG9JhDNHuBF6ummlY66ohtuLlzNBrjgYfo01k7lbZj1q4o8yNQJMIbYD63Pgx45JoxfFM4WYxwSKaPl_aNA1U5_jWdKajf5JRMSSLo-yVDrJiNKQoZJ6Am7tGIKndxDepZ41qYK1da9ZjI2V0pWi6lQewNQlagh_HdLuzcAsH9rT-s3ER--W8bVI8DhdoDsp2s85c7ITobsvI5grk2f0pg0megN_vRF9PzdiKMwpuIuakxTHiOo1bqt7YU3bauaKKkeFXim63czqS425aPTJBtV1ihGn3Qqkpns7cTE-KiGJ_U72eYSOBuqPPibI21JPYXuLUxcRSmQb2PN5AePTgwmBhqN76OVE4rr_B4UEMWG8Gk2XgaUX2Zo0zBHC2VQGCFihPmgUSeCznaBCHoY3Hg8qZWvMF3krB_yGdPgGvrIPWIuKBG3zUBO_4nR9k2Qk1gtGRUGh0h_DGor7NPa6cZlAqnM7n8J5siP3vd6SJrB3nnZIDTlGLS6HMNzix79sk_sVi6wC9JxEyzqtMklLiSCyDe2-k-3xV_iG2Elh9AYpS15PlhcmpV0Ig5scEjsR-L8-sdRyUGH-9KqppJvJTVs79uY7W9RHwcBSfoBKhzL12Yz6zQn7TfOJMMbMlqXtUud2Hy4E3RSwY7x8xuVrN5fxV8DPg7omGyJJH9BiFJhwuDagL0-bbrq2R_mxxbx1Zaw_Zjlye9bDxMPhHggVCCOWu6uybutZ8hXvSzWTfU7uKdiIMac7Pms1-uA4ywhgNi8tkpVx3VMvpom607SpUG5Ikf2Mke_m7GkdwaPMwCidf9jaayFbKBzjIYYXG_xvHvXAr18Bl2xJWe0Tc-nT1mlfZZMjzlxaw4yc_rTZ2zQCb_ck906InPGksGWh1ZHYq0V9Kls9CcEvHTFZHJBB3F4u68nzepq9ZpMQLc_4vEyusdVCULF4F1idonLeCHlrLPN2FVLmZWLinPqIpM7RBYSZCV33MHsmEUG5_ujqNepxZIkAt9HR9za5h0vp9MW-jyYVF6f5sJpiYvx8PmbBpQ0GXLedebM6jInV5Bi01sAmgb4lI1b9sIB3XFWiA5PyL6NdrlL4swf40n2rpUNYn1Hr0sOJBJn9hj_nM_FqfgkfABm6jSTKSTRUMoQWW7g6ZG9Tms3-Q0Nnx5s-yOiqaVKXAf3zpv4XEU_fg1XGRkCFQ0oI4IfwSc5cel-AyTKmxb0ztj7Gbhrj0bCifFMlqsZQ8_cncFPTzgMv5jZ7Mt6f34VJLjs5dfqzw-6mhgZKxsf_TyswTw5qQF92l7B9q_J_D2EVLFxZIft6AcavUD_eEPKU8YI-zmM1rQ7qxRYkdLrL-oZ6oMZnOm-4YYHkdpIE8iS88GtPxGIRVPacQbXEyvvgbzU2rb8FbQgxLBrnnKyJnG4T1mTGKYGmrGlRGK4gCCwKvMRe1Fp7B8FOx0Wu3BmNkinlxqWVTuKjNgx13IV9a5a2DHxuTiH7XDQaYesXZtIq4IlQ--ReeAf5cbw0JuqDaNUQnaprs0E8AdeIP4bJzsro7w9uMNv6mj0uTDuU6dxNT6F5BQCpqrMKRxfH-DJTes27GDFsFrp-C4fXmtxxsFK6WUqa6SjsujyelwR_kzVIHY0RPRKZJiXANfsGKM2BwaIhI61hHNQ_W8KVqrr1f0yw2Uc2ZqSOR6URovV3oOWGsTyBaIOweVg8CYrfcHQOKzQRckwAgWpts7__5Wipg2nUYFnSsoQDMhuLQIM7tCJ76M34FKyh7qCy9LIQU-a-OC1DdozYbeHX9dI1qTl2z2cEa69KDrWMit044uhId6_W4uAkZ21LbMuErWTqgj1zrR4OEnJ9uq_FiOKb_Wu03Q6Q283MqGzzb1RSyex0ApW0LffLRfETBWSrlFWG5kxP9fLPMfEVKdBgIQCSbfG8QXE554lFRWQIxM_VOjZS8MMhfq389Y9IfGBsQLoHxuxTf3STYkdiyDCuVH0oAdsH1qEN-FDrvu__Fh3jreTP18zy31gBoYVwS0HgjQQYCkRgzQniL-Mf8GqalV4uJGeSQzon5XqXhhqgAsXT7_AQktpXaaOw3ExNQwLElxXt03iUD_GD_w662s0xufsVx5sjtXoGnytNI3uwDBDILELGqOO5BhUmlNGy37zWleI0FpZ7lcR8LVzhjWUTyz45uxSY60xsrlgyVN4FyWzit2UgFPuzL3Jp7kwm7mjnyEy5oIZtLKFWEQaauA2kk6RCK--Ky8VQsr9CkNjVnZVX_6YXC3v0zDcRMma_dU0HlXr1duxaHMuUYkPr3t1NFKmwvXzoYSa0qXFTwb6NtBoBsroAf9J7ABjNgAD_g2jbu-vmCuUQl9UPkB_qHOR-vJj9Q4iEkwV3uFUggq_I3n4GNgJPf2Gyk-SXUHnX80JdcfCgCeRdLaBjs12S_p1hY_OrnxNG09HmCHqsfWRrHEmgaUNxYQXIsIdZvxL-ltfOr6nP39I2vT5xRnymABEixrFwifs_V8OCTNZ-qJ1DWKGtjphrTwDl_mK7T1LUxck6XMpkvJmAu0B2_9oYiA-GhPLC5q8lBxQSRs9aoh3KjfaR4U4ZW-4Bz6QHA1gtxn4fPgDYLxyJTjldykEeYaGMUj1B_UTUT0fS7U2-UIyamTxawJYI_0ODj1RulO9S67ifjVn6dDjsgQS3gb_YyeEZk5kiMGXJ61uoN7Z2gMNns8JUBHglPXJHY8Zc1sAc9bDoti1g5sOhhtXv94wjlAKMDt4yO30tZXBu4tMY2uVApTpHO77FQFXJrB9cjZOdAVDUrrJGCZnPVsw_z6LhsdMSXLTpwR-C5wB3s03ehyN5QtRucBsVKeDG-yNez-CN_V7v2d1uC4rGj_jlZdry7oZqPRgbYiVKz9UQQypUR___Rs8-HV6ZEqRHi0S6KnsOKUWP9Y81oqAHEluuCIboJpQwnZKgA8N6gQsL9Llr74UZIGXBvpSZILrwETX67YyF5p0rBUvRdh-fWmxLK_8w2xY4No0MT6G-g_292wl-aQrLYJ7wG4sRq-AYmLPtkPKVkAJFORYUDvNWcbKdny6fXAtEDWE7BbEXqqD3LuGeaZlduEGLQU9QCSXjez0uXkiEwCxcPU0mJYlf55us5wk_gInkRbL935s-a9SsivRhCEesREU4iJPz5-4brJh5sw2Ts-xHS0iAqUmphpouU4_k_MlzW0ql4XudUZR-sVj8gL86LFN9-QVcJtY7uatnD0MecmoYeMyswYd6r3KdYjBJQQmu6PdkpFtqHVp7HD4sikGMOZPi2QIbDOIj1tFYi5S6OidZ0JwQAuHcpARRTSdLaCLs_9jbNAjzD4OoVjpgwmfC5OvhsNLeiu6pIhzlh7-9Hpij9zLfUxp4f9SD40eouQHdcZRLeL-NFmx5p9CVRII8M5ao8bloggheSny-4f7bxxawaA1SUUV6TNSvEbevw4AMlVVqXlnsc3imOd3Wg2Nm_Ah4Um-OFDtczsh-QA588Un1J490Vnu5ihmoz_M_YbjHcwEe3aUTy5JkiZIatGICbJ_2nVmNDB3ypiMhLYYmU1Dz53R5mfixj2RDUY8JrBo2Md451_dCpJzev9bRlsQvnklFWG1qb6fsnEOn2pSF6vA6JQURtZQWbTz5ybfyua59EU0VFDsUuljelUUwMVkk352GxeWCOzD3Hkpx3FgDd6GMniEu3z-u5TkbJdagsuQ4p3RNNdoLQuUTP4ATusHmxu21t-T8NzC5rR_iXd2jg0i7QPtZCIJ6jDLdH_UtDXfzfAgg7ePntOaGDqA2UD0VtYM0Bv0p8pUxG60ExQqHvLlK2VbBcTa2UUzjZhQqfrU7SUs1AVd7aJOQ1QZI-wjJEzJYh9_mifCox_GG8WzB4V2Vf_3czvPgSuRMvI48O8xrwZIEHXQCNDttEh-02ITit-NaL4MVx5yB1ysIqcc0f1PiUTV9itb6wpXXuHi7jKMNgcnpmNL_7vC5aSDJ_XDZrRM8tQ7qW7YlmdCRoihHch8qfMODXzmeB2H4Eg9ksuQgJJ_RqeLFmgvcZhyRWay8iPExIT0B8OO3lPMahR0pSIur7cGfWUcTt2XNl_7UhxlUtu-2mWQvawwfZwaR1TAtlH2g7W5yOyj95DQzBF0gWRA1oyYlBYDzH_ZffHvliMgYV2wNZOwXd_ZU0RhP2j6dkkvjYY-4SiN4UQV6L5DtEJOjyxh0ujh5y7ooi7Hzc1XXbbKkZnQpHeFa9Wl3IPabjdCjQpPTTZGk3uwkdQ_T1RztseKy-SzCrTIoEiRXE7-W5Q6KToBsFYlbNPkQbBrQQsTSeJnySDkM8VdhytFYAShqD2ATZcR7nsf5_2TiLh8vc4Bbk0F273KiVo8Ux0SF9ttxzwG6otlT8P7vQdzjyRv_kVdFRy7XFoEoZESCdF0bPYQ7pFjTygOywD1InRBJ_sK5_0YLlyJNtMa83HvhJ0dn85dVJXSVXhIOBpnSVRGd1HZN1om51IbWzFUYlm2bH9ivoBLrCMbZRgN4nPTQPSS1tD1rK6sfqzQlVjI6nQEH-KyWsHt_T4xY80qQHex9TPOPIvTAQTKdJKN8ehP1FssJAzQhKEzhX3N6Alv3oyiLMPzm5cmWrq49Zia5pVnhGSSFl4yhS2-j6Z8lK5zzxdG9cmVhZBxfrp2h8MeuyEite-vMiJqDdJwZvxYvcZGaPXZnZy2OODO5nUVmPuYhttH0W0UhokMj1NuLAiXik1FqizNkGaytJgeN158fotIkBFgqJtwr86LVJbWXxYDzSGJ7f-brIwa0Miut1gqBnMVEaLf25F4GEucGGRFC8XSvycXp97j7GKUIxlwFzl2KfJXpoWhI8p5U1EWTKToLPOkhwmBmQ2E4p4xD6im9-kvmeyn4VWGzXj_C06BfjDoboWucYGLlzHpFCZPxa85t6ULL1uz1dbc-kchnI153IG2cNgDMVpKeUDy9ehMXpa71f7WbvfdK9mdOPTdHU6Fxx03FA93bRDPjKPunD3clyGZi4JQNlFZNUGfLDzt_TxS8uaRIu0TgE-QKrwYqQs0MIF8Vmq27z3XK_R1Gj_chyudRzAe9fNwMHXKlDolCqDl4K02AT6WfO2IuF72BZ_KrHUWMuUf7F1ndUmFtVjQeg6Ayym3O17qFCFzjUSBKc6FdBNtfIS4R85S07qsVDqTlplPhz57_2D1k1L_08bhWuGk9f_QPLZa1FkRFvpg9BQaU_AfYYQCh5WIjWJKK5ItqHl8RsinGRcUcbhe6rkc9XdjjNl208O72j2SslLBZk-vXtCRe2H9wDVz55U8KMfWs_J0mlXCld0WfVD4RMF7DGFYQjTSWc2MlOO0S_BaGcop58hPzkSNfcwNCD5lpPJEXQ6-UJadSNpZPKbe4-ZDCJ82BcADLzzukqVIQB0MOT3MrcP6XWUSWUTNOB7iHGiZDXB0KxY_x0VsmnLZwElwOMp4EBY2AFq08nu1Q_Y4JRkkNPjQO4OvuSYhDyPIW_gJx05CGjbhwk8RD1P3uzChcWsjrCv0gosdO2WbyG_GyNzoRD-fmK_McKyHqWLsDpi_zPZ1YTeTLAPGd5mwezvLWQK7AB147sDtvEtk1GFaBbIcGREJWTJb6q5zTWhQtwgmZv9OZJZHsftKvJEexDk-pvsGB3yde-DdOkvrhuSS6LqZD4BkA3W5u3FfhNoIEhR5upV18uAqxNyFuG5k3LILsdRuTKZAe_a-izu1ilFhuzj6ddr2XYUDADchmpWhB6EfNFEMn33hZOHitp536aeoi8eQDuKshOgTYMAMTHpTFueCWtDUwcRf2P3MSB2JhMmSFwAh3DgA8IF9LY_4G-BdsS9tIudlS9zEG7viRrzCvBrlXz6JpZyVWRQ4VBk53gJXUA1wRw16s9NLh-Urxqs6VhOnOzfKK-uTpUQI0ZAyMwRv1ggqwtVcutEbb0ly_zUxpJtNZTWeGirgMvlgHJKEERogQrIYGzOWZTGffFE9gYKMKoHdvMQNhBz27dpc0TqpOJ6ETkAZTQS8GcAnTPKJNgCNCdWhaUOw6XQbGhIdN2MOx_p2-621SrXKxu2PUqJ6s8ks22LmK-s1ZWG4BsnkKwiNSJtc7Fl_rgKOkBMeAU8mTMHgBusaxv2h72-NzM0yOSna5WxGtifqsh4ZbQicdbHjJ2fJi7aKAUzKK6QCdgIFaWvrMdIcYBMNhzX9gQOa4INzh8XwAFhAbWOk20OQ9eKb-LVYm5_PuwmcoLjU077woPouBTuJc8KT-UfhZuPZzFtiQaNmx35mFGl7TmK3A6l_FlbFtGccf0AsW8Vd-ytJvDvu-ebEqfn5mg5XNz_ABJrMA5US51DB-dzkX2SzBn1Ks97HGg6qBJJzqDhQoaRDtbjuaUywjmvJAj92H9mGhcxNSAPweOpSO76mLi4YODsKtC8Kdxkvxl4KZH_d9ZGkW9u1ugyt_stGR_RwxxTnttd6RaIyhAH3HS4A8wyoPItek5qwBL7aMm9uWyPLPJ18is8dvZyJIUciFQdqrqgfgcGYjQl2idBDZEW0ncJg_1jH34LloeJ0mhex8_OQb9pTYmOAOemssFVwEOEmYj6Tb1bJGQGnjMuoJ0X3ZLnPopKh6NLnAUNUVGoyDXDGlQzUgBS7hkvuXJYGgCcXCmo-IQpxjaFXeoKXPCKOiIh3oaaqzUsnFz4v-bj3GpoV0Lo0fJAsxIPFGSsEZliEQOcyYHfzDjCkRgkagXCXHlAlfEeYJyJ0EVHcKPL1zgvxBDm1xKAIPaeGr3lGUIMi5T4R1F_psPbEvGuT5qSsSCXbbpv18rNyMPi4oJPFkImdG85ldU2ML-DH_wEcNl53eKtGu0XrfzdXZ5dM7GAs0YBQ_cyZkXdrNJAv96oOCpUH5IFv3A1Z4U_5cMW45jPRTC-x1L3g5QtewplWtRQwXMWZhrluTXFcAnte_OcziVB_DlM9v9dUBQ1JuZDlCMJLBGuKIYnVtxnucGafSq8xuQNcGtskmoAeSw--GAFXSxhL3EO_7WZbpmepfk-hLZ-XPOn3zSkvwqGhLeMDTpQ5mOjc3cloiqUcDbYX8JnCB_n8XYO_pwmZCL8matvNVXVcCd5moC8CBzQxmJyROEO4JsdhrtK4cGOXS6IazVVkqd8tAcw7jpN9qMBwHMtl6_BcicZ3NIsNkvhAsZzFWJVdpFEDd08Tmdt_kEQWcGSWkfFpNyfIPsySpgDyGjq3csrfH3ot-9a_Gu392co4m-3yRXiu6_17mWwORKQ9P1L3sC8zBrliXRN2hSNBIQ5MzEsHFRBce_1teHNoPGD_wGK1MlLRoR6g7DgH9vNZzLUx7FDiWFIEP7oTiN5bwzXSKxNg2uIjIVJ88EowPwvfWgO9oXceIs2SX0A3EhbudIX4LzjRLKlMVFvre3_HIgnVeqUcedxZq5tgwJA6G31k8lOemLFFldYIfbj9a1xzltbQSGAPTnX4GjOemkhzCqSAjQi0IhLi_v3Br0Rmq9mBA5SrHroYJclGhzk7Pu-W4bUSgsmv6ygJi6q1ZAHxfqepbUhPZHB_T-XpmjPR0GGUBQld_nYrjBVqmk0f0WLuHG7_P3Kt6Z1MrDSltld3EYsM-k3W__DhpGu27hC5sNSHJZnRjQ66kZC_OulODrv44qqfhJ9PPVr0QWVmnvWHtqJcIrV52eZtmWxKWhbYenbG4AMsIn15iDixMezHMoybNryoUJ6D2vEd_d4xiG_w4Mj5hg-q_3vbAUavr5exL8n0zKCC9JQGzlqKxe0smFL1P6UiFiaXJq64w5UiiOYRGg_4U00M1xoTCS5G7wWNQdl-SEJYtuDspJfrdN5yxQuyZDdbObuJHyOstkGk257enZoxjzOn18PsyMRHsq6_ubZs2--sFcS7m_ieD8irweKdXsW4BL85JlfnAYimFMc5Lf-mYP5_AsePgKjFitcDrMUgNEX_Dr7kbzYjTf_pn_0HdTIRswQraVA_EmJH_CRk2tFjkX0TThvq2uC6tggLMHJUL56HFKAc8OMRZySlz3xtwSKGs_kkMAuPTIfzqbAAZoc2KHn6Iy3-ypxUv6H3c0oU2SQOwM_57P_g4JcKh7OsujfgtBRv1iciQxSrHu0zIzmZlGeJcUFmW5FDp3vhbYSbDEvBNL_Hm8yTDaodZcdg3lVXMJIHDwMkJADf4_geroTDYLPJfs7cUTEGFgCZZ88W7PL02YlqGvDUrOSstHoOO-iFUiPHLCn84B4KJZSAI0PkbreYWWeBkV0Dizqf4XEUPDto97sT5LWl1wBxb5L98TtPcKggdQGdLJCT14MYQYclOfCV7f9bAWZwx2KE275gvOUluY0pCsmGUFMujx78NAQ6uleRMWJGpXVSUUN7cLz8Avx3DWl3Gw10PD_7tn5ceewLoZnROcbUGbCx9RUaf1yT_lD_98HBeKrF2QsG9ElwDMkfFawfS1iZi-JpAdJ1_MdTav_Y88fuosFRl6wyBejOCsOmGqNVYIMYktk0Sd-6eaXHd7NQlgdcpNEBn7MELjQaCT4YP-1nVXfJKletVBIVZCecTxE051x_p-TVyXqhYqXDFiFcG7DiTAnU6HbF5GX9PwRcAvzCDRiHErgtTldHtiCANUf4pXpAQS9sgh0iJGYEiRZG4IZA4Vzg2zFzJSN4awOJ4xArSAZtqr3fi0BS9Z8zIhWcqBLwxgtufMwKhB4_5mt5xy9Lu-0FYpriSjQcgGb1ACzclCJi_KvpGDnsbrOlckQJoA7ZTa7Lzd_dKV1yK0hAAMsYg-REt31EioM45jKGsMFzNMLP3CfT3Ug6WSYJXyyN-BN73xZooomJYeTg_jzrlQfk9cpfDKwyKnAyEsW8F5q48QoUk4uNoybhr6I46ysADSSx4QoL_L-ZMF4To8QoyGiGEw1BXhtlquEERVplBUMkFtHz-Rq_5-ur_f13woDiLAf4eb7fgb7mEosBf6q_r1RVMtmCj11KPsZtmwNjUs6CRKDaHv4k3F-0BQKDN6rpNnbSYdc6yzmz5saz3IsHGLiTB45dgPKtiCvvv7Zua_yEAQOWUWvfd3p5eBSU2mzw5RLrn6jBcrKjdulyI3QgSOwbR4tm2RqDstuXe9hObIsW8e3jpsZoQ2QyLdgv1cUqgqI1_qk1nh9MUMdDL8w7usj1mvzlGFdKKhcfZDjeVEYqi_EtAeRXXuw4zD9EnZxmmM3vHaaXBw9t4BApnr6uLGJXciWcHxy-mf1fjTzSc9DUtxU02Pec1eD-ZtG-9jcsRx96-QeAURoA6IaybEi_Xu63rST5tieQbEM-fnMjqaVemcPZ8xMQK9TxpcjcJAthIfxq1jBSXgW7_VsVCnhqS49xZWXPNd-zp4l2EGVTePWcX4yHiVluBoKigaNhYOIrtZvj6oUbv7JkoDMG2yKEnxhMJHzKVU6j8cIww7YaMu_rWjeFHOhDWxkIBHLj1lNr2fXuD7Kr2uMQm98k2pOJFMpE1_DjEOsDdrGCSQtpmyCn-B77o0kVFxVKEkpmCII-UVX1Xvyi7O16rgOuEvqEI_3fuMS9UwuO-WIn1vQKlLYbrwu10Vx3pmnQomKLoDgwNcKo94s9OawvWTaK1TWdj5Lq3HU6g2nbsuQJV-9c6ixl-sSWDOOrkLLvAbS84tVbI0tM8veCPIL-HLwVfykCquFOsGOsH7w8TlDQGVq390tMB4GRtvAvkSqQPY0_4u_n_qZSkA09HAaKfcJa3YIWoJbE-txOgtGDdR9BNWrF4lGoJtuZQ5BaelaKZY31hVq060bhDmQiT1OfqkuV7ni2xbgAVPgCrD5Kx1arbUQeFjWHQe2IzizQoRaoQoYLUOVksPrC_cSkPKLT_HDGAyVqYMXrr-NTK0TT2g6Kmf95agi_PXSCOHkBJAccVHtikr6pq17VxeVR-ZekZjH64hz9oKq3giCrL8eIslV1v5Da8nvg9NS0u_1Xyf-13puE25T0M4dgpnA-nXxbeXuVKbx8tHSJ1yULixRGoHcseGsLWmC7ehhmRbMUQfpDpA8KVSWYZ7u87-bHYkX_g47u9gVDr40K5uZQPOYM7HQ4bNDR5OUy7Gn84erwBT5zKB650ymsU11J4Z0fhPxwIbeTrbEYjQ4v3zvgGVM1LVu54HJBT8V44lXz4dR56UYjn21lP-doKMc8qzdEkZqap5n7WBWtOcKEWKXwLMykYxM7PGHc3Qvqk2_Fd1ERP0IFcU3w9owK8durbIEKpPbZ0NsUMTDBbXz8Qq5LM8K6OwvxgYn7sa8n7PQo5xJW81R5Z3LLnPzU_B_FVHeyFd7LFMZuQ_ulIO8MReyO1Co_g_dycUke9GWMgb82GxsD70wWf4oNI7quJkxjzcSwQra-C2DqyWgidJWYV6HtaZbBtviSO64N5zySw9tbOBd3xxIErTpqRaVtFJNk9zVC7pbV3OdRqI_K_ALbu2bmvsC7uT_q4iPbmvSm5DpfkgzVHLr9Cdm3cKNv4w7Wx-vje7wza8fEx5KSutVGqbEt9LcYbnPYe71e9w3DedLN7fpbHRPLUlaaMSCMnLLVVMpJ5eP_JrQi41csZsVMRxshCyxyejVnW701cCSM6xzgBQCGLl4uy-je5pxzSrKZIVKrJ-MFEcQ4HrL88flB3zWo18sohhzgje8KcjJTKl_Gm8wEvtvMpRbQbkquej9rfPAfYgVCEJURymSb08Wyk7K3XHuGUxh4B7l2BLBWucrSMd1RlcmOmLBiTd9Wirx4CzqrUKKginu0cXCwDQkgNPN-XWIceLTT3CiTPHlN5XaWmXvDsw3YZHCizGDl-pj90sNOnedI8WDIkILHFnddfk3zZ0goqJ8wRb35IcEdkW0K_pjry1vG7cqPYXW_uZn7opLFPC4G26SEsP6karsWR9gtulSwApGnnoppIRVFzIw5ZkrVKAvNdSzZRLsdN98QNekf35Wbif3h0mExpA0gN-w6i8xrAnxCOjk-Fknr9UWuS5j_qGe37CI8gaDgS3CCUv7wAI0h98oFChpsFOzesBMimsUHootg6GekMC8fLrEc_ZMyTnV5eufH-AbVy_GWX202qMfJO76Zok1A1F7rqr7hof2-GoxSsqh0LCWVdg2cLdhmhrerrQ7LJvUuttJasUMrIEBjem9AnzCkswvyQtwJTplz3m94gzm4B1UFQpd93eGhQAt0xpwlCS3c0PgMAgo0MVL6n9kP4TqlY2nR37VoK3Y79cXJNETYg6s8amYZ0CTx09VQltjZiwh24oT61esQvERzuQRCHwBbOKDu3WffvjQyo7oKC_0HohU8QqM79OVNeTFI36LnR5In0oeHPmcA0rFw4HQLpmjN1aPSmztHf0qj8XtK22EuKCdZMVqBWR9b_J5B1eiQ6yrRcKivc6Xll9fugxkLywGipf2__CZy5JQqNcf_uQUz3BidzoRK0kjObzTFX-QZoB6RkTvUvBIDAlcxqQYLw4rp9uEupdSX62oT9BgLIMsyDa9aJU8PNLkSWVg2qLFJxEFg_7rq16xA_vTv6c3SxFLXoqHocrefS_o6x-YMMWtsVB965W0P3etsGHq9-bsveCEtghzwZ4C6d0_cDs4IKmt0rGzPsQWhpgiOTTxzouby91ZHS6P8PE88ZIGHx-hkMUcT4PwBw9paOborgkr2WNhjy9-nhOLAxaCNEgU_A3dwstEo_Lc_G4oq1UKECv1fxPu7Nw3lEljzHcoI8b9RpmFrpGSfvIgYAvMQCo_z7N9AeuAr8kJEDS2XnDXJbL5GTNXep_UFJugdJ9pGDtwKMzWYBO1dnWC_fxLaXjh3VZl8_d6G4q48ux779njEuIZ3lo8637nfsep2cOSyCp1VTZBNxyCx2AwjoozbZ0k0svl-el0jXqIdPrdnskXf0hYqwzfX3l_4fcHCzQabpiP8ftJtxiE9aj7rnPBoA-Teguz_GcluiwHryfgB5cvqkJp0iJbWvxtB2JR49QDcpGRwq2H5i4xeCC81UgcGDBtpUFi1EvMyxS5NC1dzv1HgrruO33XqWDPDxre3uZjoJ_lZk4d-Geg-oDYtGN2H9Ug-ucj-A6CqybUB-rUbGmGLg910_JxG_EmUT17yk_VAJQtIzpiN77A0bv4m-H5RtfU1G5tF6fta1BMDegD24lXgVowkYRoNAhyZLOBoq5EdgPq0GCKhf834SaoZLeR8J2UZPf04gipcN-mjJIq4Wd_0rsiHSvHaz1F1RtuUtHsnQwuJplH6tHChd-2PQuGSinjxw0sQPCW8eP0b1htnrMDvKjEae8Dp4A8ACqQ_aph0_0NROqTDtdPZaP2drMaDYw6A2N2L_joQ_S7g5AQlt6EmIO20tJlaqi1_JoPqAFyUgWfF0wVhsD92h-7dxHmkJ3TuelaimSzFBr3Dw9-Kik2hbBjxxkIB2h4VEpFzdIfclO9iUjFtpcWNkQnydVAmy8840Y3KzWrZh0bPJl-rTShyKWTZB9od8hiWLnvu09iJf1X1q5LHvkuLphf0Baiqp3p0DS6yNt6TERVbu9kwiSQ6kZbRyTKYu5rEZHxqy5202ZLhlStJ9zqhvuOFWIM-dYAJvIf_6821AMbndXteChM8lWsyPptxI6LFQ7HQR75KOljpcAWlVzcFmi6JTMbAJ3TO2g7zvF4jVrMQ0n7gQFZdf6MhWqea9EDoTjZb9_zG1H60MNBCq12WbPExUT8Q_hl56Wgw7ZiXATwObpxF7hQ9hTOdhX9PW4s0gofeIBVQo8TYjsWfQN4TivaFqs3a8eJ4n1TENQfVeEoPGNr07MBzrokkzKLelDuLqDeUFKssK6tyY3YMRrfFi32zbCEp6ODwrdnfmgjZB7nECZ2CXNJDi7ioHXue1jL5URGn--7VWkwTJp80o3oE2cUN9O4SFsMBGUURMABfEZBud4eqivxkfSFndxATNdATomcQVxyaQbm65LPzdpSibRtbh8ZaCuy3cZck7em0QPPjM_73FVb-SuvSPLiwwV6AC-nPHYLEESIu4pqHzIttNqns5Vyy3G_aR9Bf8D-NfdKatvgJFDWyE6HvKtSLD6jPEjTPN1LJBvuiW38koC6sUx93j-qMhkLXBXD7BNrPCaqEiopv_2q2WFKN0jZspdv5k3-F5-mSKxxxfwDY-rW7-bfaLIovZJltnqOv5d2GHZ-n88-cbbv4h64RXyLPGgFojw_yg6vFl8sRE_B97IJDOxBmklCDzrhVnAQsqPNyqt1VS6Xwe_RfRo57luR2SEfBSw0c8ccklMSenThyPFvIuyQAHwhoiQu6OOXvWs47t8zF_6qtNrwukhw-xX-NjwYgfsY7h_eVaBpl5yQPh6h8TqkPgEngHmCY9QiJ4ndaaqsx8M1H16zSmmh93psM2tBJKmoWd7MuSbJa0JzqP3s42c2ZbSnILZ5Wqe1ftB8-w5pr1r5HyWVhqjZ647ATa7zbm2OZ9-oEy7z7EiDAcV8zZIE18zTB4rKKJdyCADMGJBAPh5sPdJdLHD1c4xkYgSMVq42_WFOLknufSm4NXpIh6IKjcIqvWFELbiQaey7ZFLMWCr3QhIQrM0uRDOdmSQynE-Ynj2vOpaXS3gt8eBHeQ7OarNFmFOzv1J6eHAB7mj18CVrYWT3Fvxa8bg-Kq21-nJGSY7PeRjEatM2z3jGJG22GdkB4sWsPOaUa_NGj1oEduj6AAldMFNUWgLWipmBFRcuAdJkkZoKPQH8UPOBGavCbjXXBEZsZjbT9UExp8HCskmJxUA7oOOedup8_N58hGfHgOammg79BdneMTGYisIgV3Bm5Byclv-p4pxlQxWtN3f5Mi9bAV2KeeJnUdSUxnLYBU4VpAe36VtBaLD5QUC1l5NPcOmKnfGZFsgDaNbcQL0zm_kAeGbTBgwuo35JRN7FvyIg8yfRJtwAFE0z-4Hxf1yyxwW21avbcX1zn3cu3mMvZ_nw4u8EkLAVEwqzJFeGgjyVZkUepd1Do5ZyWPSaSWq5SCoV1NahE_eP8ES4DZqaNHhKeYyMU6e1vnNckH1fytWSptweoGj33Bfq7GMuwtPHU6yRHFiVbjLzu0jW4Vjo4SzXvYo6_dFxioydgagvpEW0XwFAkF6krZA1nVhpLm0PRfciFYu0W5ZgQF_tQfQSGMo2EVYif6AldhpLXq-zx-BpeYDgaXEQaIohGLaaTNbHJUmYGEaxa67XTN8oLiZ--S2QEX6RWPQauy7aFU1mBjCa4pO4k-JX6bCwkk69hjaCSqoJjPmh5OUQs7LVRZTBiVywGlhc_n-5foDRisqLykWWhAhBLSkbfkvbYl-OAtQZh3V_J6Dq58V-fxUwGUyFsO2243EbGYV01wlLfjPvsgoZttY0Pcj5A8oaZAaCVqLKV2HgBALmDJTQ29eovJMy8UOq8NxcR6l7h3eJX9lzQLsDSSyemv2oS9EI0gfyZvAdUxnXpkpggCG1CrY2gpmlsvLe5UULTwuY0dPKEAWUddE40Yi031c4SYekR6M2YFepwPoIen7vqrH4BBtfM3fb-o1oUwLlN8uUOzdw9vcMkNclrTDgq1ALGK3_akT6MnAyd7lFoz5t1r5MqmKkIM_YdBcfR5LvFKcGbqJamPj_FVabm9Bp5ramTTWpuPPV91NHd58mXQMB-obprjIod_P3fdFs1X9OomPW0FgY5dimyf0AHcvQBZQXj4GgKXhHksVNtIUH9wX0Q92x-tuaHpo3lLbXA7d9FBL7WU0x21ghlUnWPDws0TrXHEEpny-sRJ7uJyG5NfVcW9wzZ0tVj8aVc7gCL9ttgjGA2I1-KfncYWB1cm8_MrNpVNDZGE3DPjWcUXgTwKvDMWvURaqjplXoBAUwkFzu7BfaB9djRm2NGEaePNb_3kYKTMavAxv-X44aorOVZYeyOTC28z7p5quBEsEd1pxOpFYkfjBncSTa93SW5HlFfREXgxqe9mLyJZwdNsOvdA6VXX0jEOFM9SlYcBdSYAMdGkjojbfaf1b8osQKqq48fUW3o0tnnGYO6YT2D1BwZjuriyvC5FUk9Ln3mWTHLusT7-pvgwdW6kdnV_ra81owTJY1W44SQytuXk_TeFZT5g5gscwRF7N6Ig-7P6mATia1XNMT-s1paEfDrjSyHsS9-lfySoYZ2v3Qe6G_x8WotDQqBW49Vzgc29UNrsjqBtv8JZbMFewIfJlrQR6gINJqNNwM4b6jQ7jCIVbVioI-L7s1K3HfOFG9-AgyhbWEScmdLmx2xMDIqwVOGMTMNGhg1vMrAgYTvFY77dyPpDRA1Xzh-2Hw6mu_mz9r-rtV4HqEy8aOJ9Jj8S4IHTserksn76udQKG07DpIjo_4ZkDUzknJqsEIAunc-MAr4p7jZaSJvPm8NL7FdYk_D0qqB7MDepq70xgF1xbCu1FYTCo0f-zX1sx5Qefx1o1h05AjggJ4YuqmzXDcyawPet34W20c-X6pMFiSg_iV5BhS4Q-O30ePFEnv2Irvn-goX80wPOAow4L97jEKtApf5SoL3YZhVm19bbVhIK0z6rvQthgY2TLiYmL_-ywZvoIjtcCcPuClRslnB9izgkC2wK0JI5twIsbBCCiBiVj_W2pxv7xqMtopU6T5PqckF3f_kiUY-_k-GtuszDp44lq-ngztKhMcFd21GYB5ZePu5zxUvs58b3mnsJyPEIppCimOnO-YsV_4aCsHuhYthQKm56z6a3hvA6Hl24wLusLJgdvPNNOpUOtHRs3Obe64oQD35V2B02ochhKYEO7SeQBkRbMfmoIbbbqOqr8FLpjUSVep6B_1TkwK9edqj22Sutaxp0BetcdRX4go6tgy8yPHqnaiJ3-JD_krtZbMIDEJQdGhKfdwY1oXCqliWmG9S5TlF1FGEiVmro_dUt3uaPKiYCyhr9hdGD3RNzBaSSoPdvxxK2z9v8MACv7GvXWZBf8AqncQlK_6rgoFrvY29gvNYe3gyWEYuFvh4_lzTRvLuPjbnykT04Rw2cEowokJwdN2Y2cRDeynG8O601p4O2UgTU-QUAaHbRg5hJVS9PrVQv08Xh-PFu7ANO7Tmbfp5aaysGM8FYvd4S-WSo89REWhjrki8ZRULpimA_eLYRpy0TO7FcQ1BamO20vGiGYioRD51DwmLOc6CRHggVQkQkVFnMBOLRJ87cmocnvNuC2Vk9dWhJiQROOzwL0t0LjL1sNqNATP1s99NJvwDLGl0lDw5Uh8wn-XTUNWMRYQN916sTtx6AI2YgODCN_Rl9MEVOSl2eF8p45P0kZ0u00a21KwlvZimLk_jbWwcYn0Jj4iMyGW3JNyNP1qihqMRwCao1IvBY6K3n6w-NMVly8kaJAD90OTXSf5X-_R3_Qm_E2Uwu7P84-DGpxDtl9F_ps6nVM8L80iE6neuToAjiYKgcxj0CQfZ72HmLTkbbs5jffu7TECiVsFr167cX7-FLlUzRxyqW7kUPSKTURZLjbgIuqJBUaxjOwGXPankWeqknMNmwdauwK1Cj5rF1zNgnxR3GOv9BhA11SvRAJ4OpJsPOQEHKZmXvw4GkaiDCDcV-yCjnynIk9jJLX6JS_UNRlQdnDE41cg-kc-BH5I5osqIyTjeyasJe4QTpPN61mAmq1ZBO5Dw75GSqIXA9KXxv8KsELPrtGkQA7tiqSThp8bvSd1w1mN_KaFuEi5435PuZF-zw5HOsDQJ07hMMfFDiTl5XX3KIUel8b79mYDCbCzsTT2HnxKKt9FkgRH9a29LR0ZZzwEVrPGFSA5czhY4WqjSox6WEGBTFGUfKzquGS3xWSPc4XnXkwRBN08SMuSiVpQjAjXMoClYExuNDhzl1yEpFcLcDIaB6GD1uzcHXdDQq-IC1sQz6vYdnETpvfoA6M5NzqeqcqvPTLTde91suqnoQn_4fACdxWyUNmkFXpCq1IR2gSim715LIlVzACYXtWyfyEFScfj11A9Q3Dsxoc23-Ik4SNLvTHB3pBzNa3UOX1_5DAqFo-RmEVdQQHj0YqQlyzZ8VX-2RJLN-x684kIghUnanuiKblOqSnl1m_N7xX-3hcLEeGsXVs7zHs4Zy5wzVgc7oq9WLUbNIDLh4mquTCy6WJLmX0YUnxez-40dXbvKv8IdsQveycTnT3Zl5bmHWgGgqtfvsYIU1bdlkVJb7TGR_d1ui4DMAA3PGRzIYHYkhNwmtXNV4ksOTqQfi4V8ILcXwNMBKh7tfChFMulknFsKttskea7o6ip058Var83_vv5svgbjeROlRNpL7fPAFPOMdowGwyxS_UKK0hlwUIgNM9A8KgsxcjCdSRux4TjdyrBw1NAiFF83ndPfG-UjrXiVcd8n5spLYHiuYv_kg3oZrKn54PMVpbr7Z5uPRFrC1ffEbRntVN1rtanyrJRDfVh0T3KDcEcp3z_nm9lYbeW95y_pBwYieNwZ1xg16mnxL6fUE5K0nGQr3UmiQC5ohBIm0B0_68xgFDE9VfbQIVSKDhvne9XxppOPMCNSmXkP7mVe7dODdHnWBcX1HombXl6PVhnSxObhfPzC9zRO-Zma92Wv__B7EYDTaHsPmd1lPjjYjpExwt2dZzjjDxFXYpQH84MqiXvuJ9VaMHUmGp-AlCGa_fuYVfC87NOs_r3l80zLYlihnbvhlP_t8mgCQehUY3n4nB-K2dju8JqQgUF5RsYciUZ-zaIsXe8fqzAqaHvfYOw7lX3reu3GOntZcwOoRQwtoO_9Zr4XnG8KIcWyFVouNV9NPuulv8NKEiKyQc6if2p1d4HZU2IzZAlB55xV4wJ6zxBgIcyeLD33MxS5JIxEvZhZ5Y4Pj8XW2KxWvjCgf6HD7GBhalW44DLBOMeVpnn_YAbbgNftOxDzg_VokPuXuwj4QoWhDuL4TwgyZY-ygQqEXmfHntx5UsXJKeceP82OBxfFlKStNU-DgfoYFZ5KeJf8BTSShlwudR4lXgCtSvlvrLolEawILZ3Be7ZZYBP9OcOUfl0wjDkOI-IKZlgyjBij3oSSHyyFuujT3P-Tv6SyCO9xUTBjAirNS9yBBXFYd9onA5ibW4q_-oYUP_tpG2jrpXj_4NmRDoUVsCv3UiUirctaW7oZ3muJyYsQaqATM4pg3ApKbeiDQwgYG3ShRigxAP8annZEeNOq8ivYj-iqLj7ZmHXNapDErJId2jdq-CahS9rPHD5KWmZmLgbjxsY-JeUH6bfFMoWbT2bBeOTnc5rv0IoEdLyBGG1tUAy5e4iRuXnL8SZYkaOeu8H1YvgiBjNBtyHAvgyCiJxKpWuJy587H7xXRwobRZZQlqt_nqMEmUyBKlpLxYO_PP_gt7sZm8j6oeiM7hSoirX9hS9dYWupvh_aeEqCoojUn14DhqVqNzSNU0JHhB3s98625VxolzFEq-K-XtAC16mBwH53V2PBiDiqlEDDB5lVDEx6jm40tMkm7hD1K99h82Xf_f6wQi8jJenv4tZBnc4uAwKGDZNGzs0eQKMNzNq1SPuFulX8FCNX5vMdisHt6Mvmg_UXSDkDyFrVXKwDa3dzMzx4ayP1EKYadX_gW7zsU90Ukz0Y9NMkORomPAMLdUX8w3ZbbjLl_cbo7q25HgoeZ2lW0Vl3FvPTziTyZ-DJr_fYY6XwyuBvzNSq1c3NoexB0J8wrBQgzOKoU3dI51tKkgV-DvZ6GxxyqjtuKV-hAaFXUExrHrnoZpGa8njJjYfhuC5Z_PwfGwYqlQ_T4jTyS0HkPU37tYKZ_spaDkFf1x4A2JCjyycejYN9XHYv353y440CdJFAAr-5i1hq8fS8qa09NWAjqqBIIssjHIpR8FFmVFxPe4y8F-2YFKvneMFIXnn_lkE05JolRh9lbRR5oYfOhYv3S1c2NmCnWC_nSerRe24NtkW9CCVbZecT7cceEFC2huouU-BwyqCFJ8m_NgI0Fpje_cRmz58i5srrgeltWSOIP4rVxa5_AtP1TiyZpBufZ86QZrNDgn_LuTk0PDGDC_Vnw0H6oxXn39fBH9-Du06hX8yhtcOFZZWhjeBQKdsb7bS2ksVXtfcIGe6ImxkwS5RWKXmp59ohdgHvoxH3MzcGQWzKW73FOqVqx_zl5P9Qg0SWLcJ9-W8flBTqnvwOunmROZfyeYeE7-SveztrjgBZB6EQ6GyJWdPSwWVNRqfP2M2c_RLaJBDI56bic-EOmd4bIpKw9FrNwpIipzy_re-S8K1yDwxjtJpeHc8E05SRJOcFD_n26wyspMbtX0wTX0F2f9vojQrMx_8g9GcK5HWrU7PD0lT7d1odc8g20CjSGoHXa2JmGE0GobUrSNL9-ejWyKRKAmxUnyvRsJ7gR8mGG0AKCX3Wx25EC5TsvBYSFSruDGHY8qyr_zGWzVQ9Zd29sKHjsgbjX0RME6y44dGHfRbTZX55zdrYOy1Mdn5luzfv0CnP_QIi6mqANTyhAOpFWhGMWlOYrdlDs-egIG3MadkBxLUY8ODWtLEewrIs4nal1hgIDzsLZvnDZ68j93fi-Qj94RztW6TquJTr2g7kgShcrDmHqrCqGyUCbCD5nmrjgEooQwfoMeEtMUBfGOvrUUFmqqMbBecL54yrfGHnlm2u58H7W-KZFVM2O8T8ee5Hi05heBqInYOG0fZz7x95xhNXH52kzIQNKvrX5VqQEeTubszrWjPh0zM156Zql2-YC7iMFmjkPHLecY-b8sqjNRN7iCNTA-WEx3BBsZRV-S_y0Gw0oje1XWYFlLbsuK0g3zF0KnOiF4rYf4-AbWVd0OyelnyFexylyiU8v67khNiYQUNmzule6iN-RbedRUG0kxOM8Pn9JOUwkk_HOTPaaGzuaR58hvT5Emp9o5561PfDYZdOOf4Eg4RYnHTGFLwzybsv0hTRXT-L7zTpH--9Sr2usO4Ue2_xbEZfBvMdH4-TX-8htPPNMsIwSuXZ3BCtUqYFURHOzXatfCtp_1OTA_GwOXxPLQeTJKMcnWK9I-FKtee1P3VYwLA48ZqWR7FKMXv_kRQdqtWFkzgBOk_UCiln1-zoYciPoqwdFAsCh5jc9fJ4p3nb0bQbmgm23f7QB4gu4a_vHTSPlBCOiMPYWEPWwP2aKOfEsSYFretEpWdvVu")}`;
                originalContainer.prepend(managerPanel);
                const nativeButtonsContainer = managerPanel.querySelector('#native-buttons-container');
                let cleanUpdateButton = updateButton;
                let cleanSaveAsButton = saveAsButton;
                try {
                    const clonedUpdate = updateButton.cloneNode(true);
                    const clonedSaveAs = saveAsButton.cloneNode(true);
                    if (updateButton.parentNode)
                        updateButton.parentNode.replaceChild(clonedUpdate, updateButton);
                    if (saveAsButton.parentNode)
                        saveAsButton.parentNode.replaceChild(clonedSaveAs, saveAsButton);
                    cleanUpdateButton = clonedUpdate;
                    cleanSaveAsButton = clonedSaveAs;
                }
                catch (e) {
                    console.warn(__xT("ylYpemANI-jKg1TKtKOplsNbVWg3n5MAk9FxmXpwrx9xIKO6jxVon0z3eNeRZjI7YudRFIcmBQ8Ho28wd6KBKa"), e);
                }
                nativeButtonsContainer.appendChild(cleanUpdateButton);
                nativeButtonsContainer.appendChild(cleanSaveAsButton);
                async function flushActiveInputState() {
                    if (document.activeElement && typeof document.activeElement.blur === 'function') {
                        document.activeElement.blur();
                    }
                    await new Promise(r => setTimeout(r, 120));
                }
                let _isSavingTheme = false;
                const executeThemeUpdate = async (e) => {
                    if (e) {
                        e.preventDefault();
                        e.stopPropagation();
                    }
                    if (_isSavingTheme)
                        return;
                    _isSavingTheme = true;
                    try {
                        await flushActiveInputState();
                        const pu = typeof getPowerUser === 'function' ? getPowerUser() : null;
                        const currentThemeName = pu?.theme || originalSelect?.value || _activeThemeItem?.dataset?.value || '';
                        if (!currentThemeName) {
                            toastr.warning(__xT("oQvrd0oZtjoPK7ZHqKKOo2oAnIZ1VAYSSV5HPp"));
                            return;
                        }
                        showLoader();
                        try {
                            log(`${__xT("py46zjWb_22r_3sDkrqkaaB59psHgSVRuEZMt824n7DtvzAmpi0QDhuYGnWONHbk2sFijS5RUUgS9fnp")}${currentThemeName}"`);
                            const snapshot = captureCurrentThemeSnapshot(currentThemeName);
                            const ok = await saveTheme(snapshot);
                            if (!ok)
                                throw new Error(__xT("S10DTlL33sOpQMsVu5Y0Bb"));
                            if (browser.gallery || browser.filtered)
                                filterThemeList();
                            toastr.success(__xT("t2pj6w1wgQZFNRMthOdZECPRD5EBHxz99_b3PWtmNv9iPh82"));
                        }
                        catch (err) {
                            console.error(__xT("GeztsOsJaYu-LIyQ2De6M_Hrpgk9lAbAD7AZ2qiNDfE6E3xyXehr9BLP-6XT1Ounu0aFivzrZzGF0FrlPhu"), err);
                            toastr.error(`${__xT("l6DlDBL33svxAIZt674SgW")}${err.message || err}`);
                        }
                        finally {
                            hideLoader();
                        }
                    }
                    finally {
                        _isSavingTheme = false;
                    }
                };
                const bindRobustActionButton = (btn, actionExecutor) => {
                    let lastExecutedTime = 0;
                    let touchStartX = 0;
                    let touchStartY = 0;
                    let touchMoved = false;
                    btn.addEventListener('pointerdown', (e) => {
                        if (e.pointerType === 'touch') {
                            touchStartX = e.clientX;
                            touchStartY = e.clientY;
                            touchMoved = false;
                            if (document.activeElement && (document.activeElement.tagName === 'INPUT' || document.activeElement.tagName === 'TEXTAREA')) {
                                document.activeElement.blur();
                            }
                        }
                    });
                    btn.addEventListener('touchmove', (e) => {
                        if (!e.touches || !e.touches[0])
                            return;
                        const dx = Math.abs(e.touches[0].clientX - touchStartX);
                        const dy = Math.abs(e.touches[0].clientY - touchStartY);
                        if (dx > 10 || dy > 10) {
                            touchMoved = true;
                        }
                    }, { passive: true });
                    const triggerSafe = (e) => {
                        if (touchMoved)
                            return;
                        const now = Date.now();
                        if (now - lastExecutedTime < 600) {
                            if (e) {
                                e.preventDefault();
                                e.stopPropagation();
                            }
                            return;
                        }
                        lastExecutedTime = now;
                        if (navigator.vibrate) {
                            try {
                                navigator.vibrate(25);
                            }
                            catch (err) { }
                        }
                        actionExecutor(e);
                    };
                    btn.addEventListener('touchend', (e) => {
                        if (touchMoved)
                            return;
                        triggerSafe(e);
                    }, { passive: false });
                    btn.addEventListener('click', (e) => {
                        triggerSafe(e);
                    });
                };
                bindRobustActionButton(cleanUpdateButton, executeThemeUpdate);
                let _isSavingAsTheme = false;
                const executeThemeSaveAs = async (e) => {
                    if (e) {
                        e.preventDefault();
                        e.stopPropagation();
                    }
                    if (_isSavingAsTheme)
                        return;
                    _isSavingAsTheme = true;
                    try {
                        await flushActiveInputState();
                        const pu = typeof getPowerUser === 'function' ? getPowerUser() : null;
                        const baseName = pu?.theme || originalSelect?.value || _activeThemeItem?.dataset?.value || __xT("oPhukMzw");
                        const suggestedName = `${baseName}${__xT("lL88zdRu4CxqLb")}`;
                        const inputName = await promptAction(__xT("Y9gp2a2TbLJjne0v8nitKDZ2Pu1pgW"), suggestedName);
                        if (!inputName || !inputName.trim())
                            return;
                        const finalNewName = inputName.trim();
                        if (allParsedThemesMap.has(finalNewName)) {
                            toastr.warning(`${__xT("QrmRhRoL")}${finalNewName}${__xT("wqnCkA5PR1GV3ct8IdK2M2T8e517KsLL")}`);
                            return;
                        }
                        showLoader();
                        try {
                            log(`${__xT("001_OCILPEG6X9J5CFda7lwsAO2ZuIL5T4jKB8YxcIkGXJS6zuE1LNyp7IG7ZOzLtOGlyX4_")}${finalNewName}"`);
                            const snapshot = captureCurrentThemeSnapshot(finalNewName);
                            await saveTheme(snapshot, { create: true });
                            await buildThemeUI(allThemeObjects);
                            toastr.success(__xT("GryydtzCGYXBpxijJF7ziQPzVD32vWRaf4edWYPzCjb"));
                        }
                        catch (err) {
                            console.error(__xT("py46zjWb_22r_3sDkrqkaaB59psHgSVRuEZMt5K4dMDlztHinZQAuycbevKGNH1-s5YijS5RGMT0SUMp"), err);
                            toastr.error(`${__xT("M6QHNXc3jZvhejX6XrmeKy0t")}${err.message || err}`);
                        }
                        finally {
                            hideLoader();
                        }
                    }
                    finally {
                        _isSavingAsTheme = false;
                    }
                };
                bindRobustActionButton(cleanSaveAsButton, executeThemeSaveAs);
                const header = managerPanel.querySelector('#theme-manager-header');
                const content = managerPanel.querySelector('#theme-manager-content');
                const toggleIcon = managerPanel.querySelector('#theme-manager-toggle-icon');
                const batchEditBtn = managerPanel.querySelector('#batch-edit-btn');
                const batchActionsBar = managerPanel.querySelector('#batch-actions-bar');
                const contentWrapper = managerPanel.querySelector('.theme-content');
                if (contentWrapper) {
                    contentWrapper.classList.toggle('two-line-layout', isTwoLineLayout);
                    contentWrapper.classList.toggle('hide-tag-pills', hideTagPills);
                }
                const searchBox = managerPanel.querySelector('#theme-search-box');
                const batchImportBtn = managerPanel.querySelector('#batch-import-btn');
                const manageTagsBtn = managerPanel.querySelector('#manage-tags-btn');
                const resetAllSystemBtn = managerPanel.querySelector('#tm-reset-all-system-btn');
                const listModeSelect = managerPanel.querySelector('#tm-list-mode-select');
                const pageSizeSelect = managerPanel.querySelector('#tm-page-size-select');
                const sortSelect = managerPanel.querySelector('#tm-sort-select');
                const paginationBars = managerPanel.querySelectorAll('.tm-pagination-bar');
                const firstPageBtns = managerPanel.querySelectorAll('.tm-first-page-btn');
                const prevPageBtns = managerPanel.querySelectorAll('.tm-prev-page-btn');
                const nextPageBtns = managerPanel.querySelectorAll('.tm-next-page-btn');
                const lastPageBtns = managerPanel.querySelectorAll('.tm-last-page-btn');
                const pageInputs = managerPanel.querySelectorAll('.tm-page-input');
                const totalPagesTexts = managerPanel.querySelectorAll('.tm-total-pages-text');
                const toggleMoreActionsBtn = managerPanel.querySelector('#toggle-more-actions-btn');
                const moreActionsContainer = managerPanel.querySelector('#more-actions-container');
                const refreshNotice = managerPanel.querySelector('#theme-manager-refresh-notice');
                const refreshBtn = managerPanel.querySelector('#theme-manager-refresh-page-btn');
                refreshBtn.addEventListener('click', () => location.reload());
                function showRefreshNotification() {
                    if (!refreshNeeded) {
                        refreshNeeded = true;
                        refreshNotice.style.display = 'block';
                    }
                }
                const fileInput = document.createElement('input');
                fileInput.type = 'file';
                fileInput.multiple = true;
                fileInput.accept = '.json, .zip, application/zip, application/x-zip-compressed';
                fileInput.style.display = 'none';
                document.body.appendChild(fileInput);
                const settingsFileInput = document.createElement('input');
                settingsFileInput.type = 'file';
                settingsFileInput.accept = '.json';
                settingsFileInput.style.display = 'none';
                document.body.appendChild(settingsFileInput);
                let favorites = readLocal(FAVORITES_KEY, []);
                let favoritesSet = new Set(favorites);
                function updateFavorites(newFavorites) {
                    localStorage.setItem(FAVORITES_KEY, JSON.stringify(newFavorites));
                    favorites = newFavorites;
                    favoritesSet = new Set(favorites);
                }
                let isBatchEditMode = false;
                let selectedForBatch = new Set();
                let lastClickedThemeName = null;
                let touchTimer = null;
                let preventNextClick = false;
                let touchStartX = 0;
                let touchStartY = 0;
                const _isTouchDevice = window.matchMedia('(hover: none)').matches;
                const browser = createBrowser({
                    panel: managerPanel, catalog: allThemeObjectsMap, bindings: themeBackgroundBindings,
                    active: () => originalSelect.value || getPowerUser()?.theme || '',
                    rerender(reset) {
                        if (reset)
                            currentPage = 1;
                        buildThemeListLazy(reset ? 0 : undefined);
                    },
                    locate: locateTheme, favorite: toggleFavorite, beginBinding, removeBinding, getBgModule,
                    isFavorite: name => favoritesSet.has(name)
                });
                guardList(contentWrapper, () => isBatchEditMode);
                const perPage = () => browser.gallery ? browser.size : pageSize;
                let peek = null;
                function dismissPeek() {
                    if (!peek)
                        return;
                    const { row, scroll } = peek;
                    peek = null;
                    themeItemMap.delete(row.dataset.value);
                    row.parentElement.remove();
                    contentWrapper.classList.remove('tm-peeking');
                    managerPanel.querySelector('#tm-return').hidden = true;
                    contentWrapper.scrollTop = scroll;
                    if (listEnd.isConnected)
                        listObserver.observe(listEnd);
                }
                function locateTheme(name) {
                    dismissPeek();
                    const current = themeItemMap.get(name);
                    if (!name || current) {
                        updateActiveState();
                        browser.redraw();
                        (current || contentWrapper).scrollIntoView({ block: 'nearest' });
                        current?.querySelector('.theme-item-name-text')?.focus({ preventScroll: true });
                        return;
                    }
                    const theme = allParsedThemesMap.get(name);
                    if (!theme)
                        return toastr.info(__xT("oQvrdU2uPZAxK-Q-t4GU6TdKmOHwDiYPOqObBa"));
                    const row = createThemeItem(theme, new Map(loadThemeTags().map(t => [t.id, t])));
                    const list = document.createElement('ul');
                    list.className = 'tm-peek' + (browser.gallery ? ' tm-cards' : '');
                    list.append(row);
                    peek = { row, scroll: contentWrapper.scrollTop };
                    listObserver.unobserve(listEnd);
                    themeItemMap.set(name, row);
                    contentWrapper.classList.add('tm-peeking');
                    contentWrapper.prepend(list);
                    managerPanel.querySelector('#tm-return').hidden = false;
                    updateActiveState();
                    browser.redraw();
                    row.scrollIntoView({ block: 'nearest' });
                    row.querySelector('.theme-item-name-text').focus({ preventScroll: true });
                }
                function toggleFavorite(name) {
                    try {
                        updateFavorites(favoritesSet.has(name) ? favorites.filter(f => f !== name) : [...favorites, name]);
                    }
                    catch {
                        return toastr.error(__xT("srQy4HoZzy3lgIKUXVxrHxC9YpMMVvTpW9wbBa"));
                    }
                    const icon = themeItemMap.get(name)?.querySelector('.favorite-btn i');
                    if (icon)
                        icon.className = favoritesSet.has(name) ? 'fa-solid fa-star' : 'fa-regular fa-star';
                    browser.update();
                    if (activeTagFilters.has('__FAVORITES__') || sortBy === 'favorite-first')
                        filterThemeList();
                }
                function beginBinding(themeName) {
                    if (document.querySelector('#Backgrounds.bg-selection-mode, #bg_tabs.tm-bg-batch-mode')) {
                        return toastr.info(__xT("HiIsT64xq_ggObDGfe9_krr1"));
                    }
                    toastr.info(__xT("oR7XSGtjvAIzIQi8yO-bJxvf99gEn54OcvbmPZgt6VR9nozrcY8jsxExAI-_Vp"));
                    isBindingMode = true;
                    themeNameToBind = themeName;
                    _bindingStartTime = Date.now();
                    if (_bindingTimeout)
                        clearTimeout(_bindingTimeout);
                    _bindingTimeout = setTimeout(() => {
                        if (isBindingMode) {
                            isBindingMode = false;
                            themeNameToBind = null;
                            log(__xT("lj2WAZCkrdKHF0WtH9uUynvZ2K6DGEtotkyZ8TpdCoUo8bYmpxclGJo7VlEnO0dXuI4lC8NKcsa"));
                        }
                    }, 60000);
                    setTimeout(() => {
                        const bgDrawer = document.querySelector('#Backgrounds');
                        const toggleButton = document.querySelector('#backgrounds-drawer-toggle') || document.querySelector('#logo_block .drawer-toggle');
                        if (toggleButton && (!bgDrawer || bgDrawer.classList.contains('closedDrawer'))) {
                            toggleButton.click();
                        }
                    }, 50);
                }
                function removeBinding(name) {
                    const next = { ...themeBackgroundBindings };
                    delete next[name];
                    localStorage.setItem(THEME_BACKGROUND_BINDINGS_KEY, JSON.stringify(next));
                    delete themeBackgroundBindings[name];
                    const btn = themeItemMap.get(name)?.querySelector('.link-bg-btn');
                    if (btn) {
                        btn.classList.remove('linked');
                        btn.querySelector('i').className = 'fa-solid fa-link';
                        btn.title = __xT("Q8cNwjWFTuRsma");
                    }
                    browser.update();
                    if (browser.gallery || browser.filtered || searchBox.value)
                        filterThemeList();
                }
                let stopWatchingPanel, collapseFrame, expandTimer;
                function setCollapsed(isCollapsed, animate = false) {
                    if (collapseFrame)
                        cancelAnimationFrame(collapseFrame);
                    if (expandTimer)
                        clearTimeout(expandTimer);
                    stopWatchingPanel?.();
                    stopWatchingPanel = isCollapsed ? null : watchPanel(managerPanel, () => setCollapsed(true));
                    content.inert = isCollapsed;
                    browser.collapse(isCollapsed);
                    if (_isTouchDevice)
                        animate = false;
                    if (isCollapsed) {
                        if (animate) {
                            content.style.maxHeight = content.scrollHeight + 'px';
                            collapseFrame = requestAnimationFrame(() => {
                                content.style.maxHeight = '0px';
                                content.style.paddingTop = '0px';
                                content.style.paddingBottom = '0px';
                            });
                        }
                        else {
                            content.style.maxHeight = '0px';
                            content.style.paddingTop = '0px';
                            content.style.paddingBottom = '0px';
                        }
                        toggleIcon.classList.add('collapsed');
                        localStorage.setItem(COLLAPSE_KEY, 'true');
                    }
                    else {
                        content.style.paddingTop = '';
                        content.style.paddingBottom = '';
                        if (animate) {
                            content.style.maxHeight = content.scrollHeight + 'px';
                            expandTimer = setTimeout(() => { content.style.maxHeight = ''; }, 300);
                        }
                        else {
                            content.style.maxHeight = '';
                        }
                        toggleIcon.classList.remove('collapsed');
                        localStorage.setItem(COLLAPSE_KEY, 'false');
                    }
                }
                function isThemeListIdentical() {
                    const options = allThemeObjects;
                    if (allParsedThemes.length !== options.length) {
                        return false;
                    }
                    for (let i = 0; i < allParsedThemes.length; i++) {
                        if (allParsedThemes[i].value !== options[i].name) {
                            return false;
                        }
                    }
                    return true;
                }
                async function buildThemeUI(fresh, mapKeywords = true) {
                    deduplicateSelectOptions(originalSelect);
                    const scrollTop = contentWrapper.scrollTop;
                    log(`[TM-TRACE] [BUILD-THEME-UI-START] select.value="${originalSelect?.value}", pu.theme="${typeof getPowerUser === 'function' ? getPowerUser()?.theme : 'N/A'}", lastActive="${localStorage.getItem('themeManager_lastActiveTheme')}"`);
                    if (!contentWrapper.querySelector('.theme-list')) {
                        contentWrapper.innerHTML = __xT("JBP0-8Ih8IqI0k42RHbiKy4t");
                    }
                    try {
                        const catalog = await getCachedThemes(fresh);
                        if (!catalog)
                            return;
                        allThemeObjects = catalog;
                        syncStKnownThemes();
                        allThemeObjectsMap.clear();
                        allThemeObjects.forEach(t => {
                            const name = t.name || t.value;
                            if (name)
                                allThemeObjectsMap.set(name, t);
                        });
                        const serverThemeNames = new Set(allThemeObjectsMap.keys());
                        if (originalSelect && originalSelect.options) {
                            const pu = typeof getPowerUser === 'function' ? getPowerUser() : null;
                            const lastActive = localStorage.getItem('themeManager_lastActiveTheme');
                            const activeVal = (!useNativeContextThemeSync && lastActive && serverThemeNames.has(lastActive)) ? lastActive : (pu?.theme || originalSelect.value || '');
                            if (activeVal && serverThemeNames.has(activeVal) && originalSelect.value !== activeVal) {
                                const prevSuspend = _suspendObserver;
                                _suspendObserver = true;
                                try {
                                    originalSelect.value = activeVal;
                                }
                                finally {
                                    _suspendObserver = prevSuspend;
                                }
                            }
                        }
                        if (!browser.gallery && !browser.filtered && !fresh && allParsedThemes.length > 0 && isThemeListIdentical() && themeItemMap.size > 0 && contentWrapper.querySelector('.theme-list')) {
                            updateActiveState();
                            return;
                        }
                        dismissPeek();
                        contentWrapper.innerHTML = '';
                        const cachedTags = loadThemeTags();
                        buildThemeTagIndex(cachedTags);
                        const storedMtimes = getThemeMtimes();
                        let mtimesChanged = false;
                        const fallbackBaseTime = Date.now() - (allThemeObjects.length * 1000);
                        allParsedThemes = allThemeObjects.map((t, idx) => {
                            const themeName = t.name || t.value;
                            if (!themeName)
                                return null;
                            let mtime = t.mtime || storedMtimes[themeName];
                            if (!mtime) {
                                mtime = fallbackBaseTime + (idx * 1000);
                                storedMtimes[themeName] = mtime;
                                mtimesChanged = true;
                            }
                            return { value: themeName, display: themeName, tags: [], mtime: mtime };
                        }).filter(Boolean);
                        if (mtimesChanged) {
                            saveThemeMtimes(storedMtimes);
                        }
                        allParsedThemesMap.clear();
                        allParsedThemes.forEach(t => allParsedThemesMap.set(t.value, t));
                        if (mapKeywords)
                            applyKeywordMappings(undefined, true);
                        const updatedTags = loadThemeTags();
                        buildThemeTagIndex(updatedTags);
                        allParsedThemes.forEach(t => {
                            t.tags = getTagsForTheme(t.value, updatedTags);
                        });
                        renderTagsUI(updatedTags);
                        buildThemeListLazy(scrollTop);
                    }
                    catch (err) {
                        if (fresh)
                            throw err;
                        if (!contentWrapper.querySelector('.theme-list'))
                            contentWrapper.textContent = __xT("cwtM6jsbE8Cu1u7yVvNwHleibO5H-YtJC6b");
                        console.error(err);
                    }
                }
                async function hardResyncThemes(showToast = true) {
                    showLoader();
                    try {
                        await exclusive(async () => {
                            const catalog = await getAllThemesFromAPI();
                            if (!catalog.length)
                                throw new Error(__xT("n-j7K3shitG4Ar280Mdla3CY2wFqm1dVIwvGXduAQFb"));
                            const names = new Set(catalog.map(t => t.name));
                            if (names.size !== catalog.length)
                                throw new Error(__xT("8KJfCf27Bj2xgQlNtx53JzSySvFm9wFpAJYmHb"));
                            if (names.size !== stKnownThemes.size || catalog.some(t => !stKnownThemes.has(t.name)))
                                showRefreshNotification();
                            await buildThemeUI(catalog);
                            if (showToast)
                                toastr.success(__xT("3kQWraEaJKa") + names.size + __xT("hKreKDyhR_y4GX1_1aItEb_vuLKcPVzM6nmgOBdSZ5VggT82"));
                        });
                    }
                    catch (err) {
                        toastr.error(__xT("jEKJYFwtfeDI0k42kqQxt4Oi") + err.message);
                    }
                    finally {
                        hideLoader();
                    }
                }
                let themeItemMap = new Map();
                let _themeItemTemplate = null;
                let _activeThemeItem = null;
                let filteredThemes = [];
                let renderedCount = 0;
                const CHUNK_SIZE = 35;
                function renderNextChunk() {
                    if (renderedCount >= filteredThemes.length)
                        return;
                    const cachedTags = loadThemeTags();
                    const tagsMap = new Map(cachedTags.map(t => [t.id, t]));
                    const list = contentWrapper.querySelector('.theme-list');
                    if (!list)
                        return;
                    const fragment = document.createDocumentFragment();
                    const nextIndex = Math.min(renderedCount + CHUNK_SIZE, filteredThemes.length);
                    for (let i = renderedCount; i < nextIndex; i++) {
                        const theme = filteredThemes[i];
                        const item = createThemeItem(theme, tagsMap);
                        themeItemMap.set(theme.value, item);
                        if (theme.value === originalSelect.value) {
                            item.classList.add('active');
                            _activeThemeItem = item;
                        }
                        fragment.appendChild(item);
                    }
                    list.appendChild(fragment);
                    renderedCount = nextIndex;
                }
                function isTagPillVisible(tagObj, themeTagIds, tagMode, tagsById) {
                    if (tagMode === 'none')
                        return false;
                    const isSub = !!(tagObj.parentId && tagsById.has(tagObj.parentId));
                    if (tagMode === 'l1')
                        return !isSub;
                    if (tagMode === 'l2' || tagMode === 'sub')
                        return isSub;
                    if (tagMode === 'leaf') {
                        return !themeTagIds.some(otherId => {
                            if (otherId === tagObj.id)
                                return false;
                            const otherTag = tagsById.get(otherId);
                            return otherTag && otherTag.parentId === tagObj.id;
                        });
                    }
                    return true;
                }
                const listEnd = document.createElement('div');
                listEnd.style.height = '1px';
                listEnd.setAttribute('aria-hidden', 'true');
                const listObserver = new IntersectionObserver(entries => {
                    if (peek || browser.gallery || !entries.some(entry => entry.isIntersecting) || listMode !== 'scroll'
                        || !listEnd.isConnected || renderedCount >= filteredThemes.length)
                        return;
                    listObserver.unobserve(listEnd);
                    renderNextChunk();
                    if (renderedCount < filteredThemes.length)
                        listObserver.observe(listEnd);
                }, { rootMargin: '0px 0px 150px' });
                function getThemeItemTemplate() {
                    if (_themeItemTemplate)
                        return _themeItemTemplate;
                    const tpl = document.createElement('li');
                    tpl.className = 'theme-item';
                    tpl.innerHTML = __xT("6VkQhtpgy8K9k2afrEBzhYSpyedNB9FwBLqXRiM2qivD8p_ehL99y-MjpfrmOLpq8fMoSdvOVhql8vKuH-NyfnSoVNCGQnXoNTHj1l9jWwo4QS1SpaXjtctljxzQion2pRBNckbXC3iOeTNXemBVVmEIIo5PqjigyRtGA1DPMP4DgnTivoyzcjDW-5ZsdwrQJmI4FlRPRBunjQBgt-JAuXR07GZNBS3mI2WVjyWR6bZsppFnQIE8Ngfre21ivGpBdaOyUL740VjAkfRdzqYo2FP1foD94H4-9wKTD9Scd78LSXZbReu944HNP3lVPxbBcDZtcFc1lgvxpGDHGft04bOwHlMYigme46sqcfeZLh5uGhkgkwElJ5tVl7tFyR2GpoodxosIig8rukOfP17eTG7fj0Upw0nnizSNA1Q-5zmEKtF1gfMKZP5lDBDngpIei91UT92zmYOZQuxnOFK5C-OixW-hCpe39-hTtWG0LyN2OO84zdyqX1idvaCiUFdcDqWN_vyTOnF4aMOaFq-KLOyQgrG0qdkRgvzn7ZKjAbOQXXxdwIG8Kcm0qD3ds1Lkma69CLeG2NemzCJmVnyhCW33kjecUnvJwRTg5S9LEnn_3bxs05EKzw2KSwrfHGu2hrEgnu-1FaS1e2SfeMM_3zs8tJ7_NS9MxgulaFM0X2VyHxphe544QMkHducOFAEvDeoKG1Qtx0Auf83O9cgPbX3qMaX4GN8OIlr5ShNul3RQWD8swo-mMMq6RIJzRvhMAQFrcnQOKR6NUkh5WjaCrYrQkE_cWYkf1-3pR63-b6zwlrHuNjr_K3iQK5Ga76AyuyJuNvRK7-F6FtvraNTUcElPkk2Bw3wg9WkhNQDm6fQDR57BZVN93Z9i-4WyxPvIpdIWlyqXBMsA9tguoj-odMv-6LHOrZcoCTF7OqW7v5KFj6K7-r-h0iVgsI7E3th8q3euOtuxdYhT1TwAtoowFbJ3dg7Roju9G3dn3COnHPkTwaV40BCB7FCzWHTDs6-HhygzPNSexksuUamN5cPcm7W-ozJZkYFudiMNw6fqifEJNmeeR0CNyqed-v0HO9MnppmiTdWTHVMgSz3aCUh-60HhO5aGF3p7nj3s_FfJF8O6YyvXnQngo_6qnVnKD-AzgFQvxHldpR8IB6kV-kgNWj3uXddCxd1js9Ko2AxEnk9hwD5epAuAdcPWVAQUuJ7iqctLxCYev2Aj9_TYpV5aC5UOw8DUokUkE5F0xbDovJz50vP4K-SBiPbPqt5fsrLnjoR_bTZ5Jv1Oh3QL3V4W1Wb0oXZhbLRo7-6lQgTi3RJU4HZCcVf8rYRRA4P1BCBcN59BhuVrEj5Nlm5bva8f1tEuivRj1KV_b_zM1LSxNB6T0FQWQNJVEDd_cB8OZGAfIiFd5LQzZWRT59rz-UHih7u6WPDvffOWBnGRXbzy8EqgBxuOQPu_63CuC2jvoZIT7tK769-RwbKGYrqbU_-GB1HWxZrGCtoxTmNMjndUJHz_eP2tIRNqK34EcOWQFM4j7KzfqvRinVb1BcmomyluGChWy9v8KM1cyCMvYVKP0IaeYPuiQ4sG5E8HuMTVoUQbDkj_JvNTZySP3RRZ--ulxQsWsHTpHsbcsU64DAr9JADpuI8PVJM59syHc1k5tUOFqiwbdBs4ldAlCUTy5BH8txQJZXaQj5u_PJbXh0KFDtOkMygho850eYZkYxQ8-Ii4sC3pKY9y3Add3nYO8UoMaHS6eIjqHDJEWF1ixtP9-hx4f_I3oqNwdowTQ4iZ0wHeBtkUiyT1xdwZUg-KWSwVu8blyH8bcqli8PY3hc9RFGuZlk24k_OJFgbV-9c-pE-ev40dXjd34p8OilqC1iOM3GeOB_YEPctcGSKKU-DzOKruT4xYz2vJ3JhfDgih8Qn2i347OoMCl3EAdWMCx1D3o46GcjNcSL1NIf9m_Jn5RwgvSAniRxtOzR981VrKEE7qb86vF2svtyrcA1dvU-fIFU_hsp1tRIKn8E5UaMODluqqIS419_3aSjPU5ue7-mrjira4VyOH8O2aV-kVZToJ-rEVonDEvpJugcp5CqF2QeNqt8PWTXt6spSYkJrq0MobvT0aCMKFDsCOCFvkb2JRhaZrbaEpQrQTROWBcHd4dkFwyCQGN1Y4IIlG2GvWJJSBfNcCF5mzAIlfEilE_-zMMGIVytARz5SJ0T0FR5_BhiqbHAvc0Y59X02Ka2P-qaSJL4Od4HR4Ommj_VgFfOkXIg4t98gIpn8o7Uxewhyn0NnxgFt_NFlkphgWL6li5rsTs2ys417baFQbRdwzVTNvn7wcB5uQzzm4DC7o-y1dfDhQucr9UHS5tW3V1pzX9tz1_TTCmHgRoagKcAzOcZpO9HQVaEmOV6jkT4LM9cucbipIRdX4GhXF4RE4OYbrrY1I27iWYpXwItMZb2pY1pzCHbrNv3K9uaBwNFxbq-VuufCX2kh_XbFbrVjEO3ZoETpe2bJXSnIFaGbuIQP714TzaHGsMDlNyR9hDoz_fqT3RdG91tBkZ15hf2kyu1xs20Q2ZhJdtlgHwzA4o5W50CU6wuD9LygoUsB4OwbNefLaJCINEFovdyjcbigdnP9rYELUF3bqFjpxBPka69oGMrwnkgAorDzYDYSEAEWBRltGjLFTsucmFXL3KSEqWRuNP-SyQ6J7YFY_1AxvzuMmWN8dY-3y0wekAf51YTMGZxf0Aqp32E8W5dtIQz7RNsf4WhNw_pilChI8hBLjNCXKhYJXp7aQ4rJS7iFhwZkcGNlvF4bdGC4qRB96m2msTakoa8tIGZ0CF04dd_wKIGZiM7ZnBOpl172lwCgK6nelij_-INB6DxFh6owxxkhJkMAqDhLXZuoMewwiS8wOqrdJ0nt5FwcGPyjIJJfR7HbIieDgeJI85ic_6zk7CBa0rnkfvVTO5F2AR161CR_xZGudocq3TogtbpRJ9uYJ5-OyXl9BH_cN5w8LThH-YzTkV3Lt9BRKpPdJiP8NT7SCqf1_HbQxAp71M1mRKVUhzqLjSYF1CdDieVmIsS0oTibEIpoyxsGaU95jS0VDnpM0MbZdZ49nmTdlm7wRy7dy");
                    _themeItemTemplate = tpl;
                    return tpl;
                }
                function createThemeItem(theme, tagsMap) {
                    const item = getThemeItemTemplate().cloneNode(true);
                    item.dataset.value = theme.value;
                    const nameDiv = item.children[0];
                    const nameSpan = nameDiv.children[0];
                    const usageSpan = nameDiv.children[1];
                    const buttonsDiv = item.children[1];
                    const setTagBtn = buttonsDiv.children[0];
                    const linkBgBtn = buttonsDiv.children[1];
                    const linkDaynightBtn = buttonsDiv.children[2];
                    const favoriteBtn = buttonsDiv.children[3];
                    const colorTransferBtn = buttonsDiv.children[4];
                    const renameBtn = buttonsDiv.children[5];
                    const deleteBtn = buttonsDiv.children[6];
                    if (colorTransferBtn) {
                        colorTransferBtn.style.display = enableColorTransfer ? 'inline-flex' : 'none';
                    }
                    nameSpan.textContent = theme.display;
                    nameSpan.title = theme.display;
                    if (showUsageCount && usageCount[theme.value]) {
                        usageSpan.textContent = usageCount[theme.value];
                        usageSpan.style.display = '';
                    }
                    else {
                        usageSpan.style.display = 'none';
                    }
                    if (theme.tags && theme.tags.length > 0 && tagPillDisplayMode !== 'none') {
                        const tagsDiv = document.createElement('div');
                        tagsDiv.className = 'theme-item-tags';
                        theme.tags.forEach(tagId => {
                            const tagObj = tagsMap.get(tagId);
                            if (tagObj && isTagPillVisible(tagObj, theme.tags, tagPillDisplayMode, tagsMap)) {
                                const pill = document.createElement('span');
                                pill.className = 'theme-item-tag-pill';
                                pill.textContent = tagObj.name;
                                tagsDiv.appendChild(pill);
                            }
                        });
                        if (tagsDiv.children.length > 0) {
                            item.insertBefore(tagsDiv, buttonsDiv);
                        }
                    }
                    const isFavorited = favoritesSet.has(theme.value);
                    if (isFavorited) {
                        favoriteBtn.children[0].className = 'fa-solid fa-star';
                    }
                    const isBound = !!themeBackgroundBindings[theme.value];
                    if (isBound) {
                        linkBgBtn.classList.add('linked');
                        linkBgBtn.children[0].className = 'fa-solid fa-link';
                        linkBgBtn.title = __xT("VCP1izqQYzrgObDGtf04Ky0t") + themeBackgroundBindings[theme.value];
                    }
                    if (linkDaynightBtn) {
                        linkDaynightBtn.style.display = enableDayNightBinding ? 'inline-flex' : 'none';
                    }
                    const pair = getPairForTheme(theme.value);
                    if (pair) {
                        linkDaynightBtn.classList.add('daynight-linked');
                        const otherTheme = pair.dayTheme === theme.value ? pair.nightTheme : pair.dayTheme;
                        linkDaynightBtn.title = `${pair.name || __xT("Ut4e6GqlXgp")}${__xT("R6CpuXKc")}${otherTheme || __xT("Xxfb97sr")}`;
                    }
                    else {
                        linkDaynightBtn.classList.remove('daynight-linked');
                        linkDaynightBtn.title = __xT("JYGZwffGurqunkG1");
                    }
                    if (isBatchEditMode && selectedForBatch.has(theme.value)) {
                        item.classList.add('selected-for-batch');
                    }
                    if (browser.gallery)
                        browser.decorate(item, theme.value);
                    return item;
                }
                function compileSearchFilter(rawSearch) {
                    if (!rawSearch || typeof rawSearch !== 'string')
                        return null;
                    const raw = rawSearch.trim();
                    if (!raw)
                        return null;
                    const andParts = (raw.includes('+') || /\bAND\b/i.test(raw) || raw.includes('&&'))
                        ? raw.split(/\+|\bAND\b|&&/i).map(s => s.trim()).filter(Boolean)
                        : [raw];
                    const compiledGroups = andParts.map(part => {
                        const tokens = part.split(__xR("897W8-8EDhBTI_moN1XeoLbfisVAuGAB45R8XlxtLcwhOSI0k4PTLCn2st_", "i")).map(s => s.trim()).filter(Boolean);
                        const positiveTerms = [];
                        const negativeTerms = [];
                        for (let i = 0; i < tokens.length; i++) {
                            const token = tokens[i];
                            if (token.startsWith('-') && token.length > 1) {
                                negativeTerms.push(token.slice(1).toLowerCase());
                            }
                            else if (token.startsWith('!') && token.length > 1) {
                                negativeTerms.push(token.slice(1).toLowerCase());
                            }
                            else if (token.toLowerCase().startsWith('not ') && token.length > 4) {
                                negativeTerms.push(token.slice(4).trim().toLowerCase());
                            }
                            else {
                                positiveTerms.push(token.toLowerCase());
                            }
                        }
                        return { positiveTerms, negativeTerms };
                    });
                    return function testTargetText(targetTextLC) {
                        for (let g = 0; g < compiledGroups.length; g++) {
                            const { positiveTerms, negativeTerms } = compiledGroups[g];
                            for (let i = 0; i < negativeTerms.length; i++) {
                                if (targetTextLC.includes(negativeTerms[i]))
                                    return false;
                            }
                            if (positiveTerms.length > 0) {
                                let anyMatched = false;
                                for (let i = 0; i < positiveTerms.length; i++) {
                                    if (targetTextLC.includes(positiveTerms[i])) {
                                        anyMatched = true;
                                        break;
                                    }
                                }
                                if (!anyMatched)
                                    return false;
                            }
                        }
                        return true;
                    };
                }
                function compileTagFilterContext(tags) {
                    if (!activeTagFilters || activeTagFilters.size === 0)
                        return null;
                    const tagMap = new Map(tags.map(t => [t.id, t]));
                    const children = isSubtagsEnabled() ? indexTagChildren(tags) : null;
                    const isAnd = tagFilterMode === 'and';
                    const checkers = [];
                    for (const tagId of activeTagFilters) {
                        if (tagId === '__FAVORITES__') {
                            checkers.push(theme => favoritesSet.has(theme.value));
                        }
                        else if (tagId === '__UNCATEGORIZED__') {
                            checkers.push((theme, themeTags) => !themeTags || themeTags.length === 0);
                        }
                        else if (typeof tagId === 'string' && tagId.startsWith('__SUB_UNCATEGORIZED__:')) {
                            const l1Id = tagId.split(':')[1];
                            const l1Tag = tagMap.get(l1Id);
                            const l1ThemesSet = new Set(l1Tag && l1Tag.themes ? l1Tag.themes : []);
                            const childTagIdsSet = new Set(tags.filter(t => t.parentId === l1Id).map(t => t.id));
                            checkers.push((theme, themeTags) => {
                                const belongsToL1 = (themeTags && themeTags.includes(l1Id)) || l1ThemesSet.has(theme.value);
                                const hasChildTag = themeTags && themeTags.some(tId => childTagIdsSet.has(tId));
                                return belongsToL1 && !hasChildTag;
                            });
                        }
                        else {
                            const allIdsSet = new Set(children ? getAllDescendantTagIds(tagId, tags, children) : [tagId]);
                            checkers.push((theme, themeTags) => {
                                if (!themeTags || themeTags.length === 0)
                                    return false;
                                for (let i = 0; i < themeTags.length; i++) {
                                    if (allIdsSet.has(themeTags[i]))
                                        return true;
                                }
                                return false;
                            });
                        }
                    }
                    return function testTheme(theme, themeTags) {
                        if (isAnd) {
                            for (let i = 0; i < checkers.length; i++) {
                                if (!checkers[i](theme, themeTags))
                                    return false;
                            }
                            return true;
                        }
                        else {
                            for (let i = 0; i < checkers.length; i++) {
                                if (checkers[i](theme, themeTags))
                                    return true;
                            }
                            return false;
                        }
                    };
                }
                function buildThemeListLazy(scrollTop) {
                    dismissPeek();
                    const size = perPage();
                    const paged = browser.gallery || listMode === 'page';
                    const colorMatch = browser.matcher();
                    const savedScroll = scrollTop !== undefined ? scrollTop : contentWrapper.scrollTop;
                    themeItemMap.clear();
                    _activeThemeItem = null;
                    listObserver.unobserve(listEnd);
                    listEnd.remove();
                    const oldList = contentWrapper.querySelector('.theme-list');
                    if (oldList)
                        oldList.remove();
                    const list = document.createElement('ul');
                    list.className = browser.gallery ? 'theme-list tm-cards' : 'theme-list';
                    contentWrapper.appendChild(list);
                    const rawSearch = searchBox ? searchBox.value : '';
                    const cachedTags = loadThemeTags();
                    const tagsMap = new Map(cachedTags.map(t => [t.id, t]));
                    const tagFilterFn = compileTagFilterContext(cachedTags);
                    const searchFilterFn = compileSearchFilter(rawSearch);
                    const matched = allParsedThemes.filter(theme => {
                        const themeTags = (theme && theme.tags && theme.tags.length > 0)
                            ? theme.tags
                            : getTagsForTheme(theme.value, cachedTags);
                        if (tagFilterFn && !tagFilterFn(theme, themeTags))
                            return false;
                        if (colorMatch && !colorMatch(theme.value))
                            return false;
                        if (searchFilterFn) {
                            let targetText = theme.value + ' ' + (themeBackgroundBindings[theme.value] || '');
                            if (themeTags && themeTags.length > 0) {
                                for (let i = 0; i < themeTags.length; i++) {
                                    const tagObj = tagsMap.get(themeTags[i]);
                                    if (tagObj && tagObj.name)
                                        targetText += ' ' + tagObj.name;
                                }
                            }
                            if (!searchFilterFn(targetText.toLowerCase()))
                                return false;
                        }
                        return true;
                    });
                    filteredThemes = sortThemes(matched, sortBy);
                    paginationBars.forEach(bar => {
                        bar.style.display = paged && filteredThemes.length ? 'flex' : 'none';
                    });
                    if (paged) {
                        const totalPages = Math.ceil(filteredThemes.length / size) || 1;
                        if (currentPage > totalPages)
                            currentPage = totalPages;
                        if (currentPage < 1)
                            currentPage = 1;
                        totalPagesTexts.forEach(el => el.textContent = String(totalPages));
                        pageInputs.forEach(el => {
                            el.value = String(currentPage);
                            el.max = String(totalPages);
                        });
                        firstPageBtns.forEach(btn => btn.disabled = currentPage <= 1);
                        prevPageBtns.forEach(btn => btn.disabled = currentPage <= 1);
                        nextPageBtns.forEach(btn => btn.disabled = currentPage >= totalPages);
                        lastPageBtns.forEach(btn => btn.disabled = currentPage >= totalPages);
                        const startIndex = (currentPage - 1) * size;
                        const endIndex = Math.min(startIndex + size, filteredThemes.length);
                        const pageThemes = filteredThemes.slice(startIndex, endIndex);
                        const fragment = document.createDocumentFragment();
                        pageThemes.forEach(theme => {
                            const item = createThemeItem(theme, tagsMap);
                            themeItemMap.set(theme.value, item);
                            if (theme.value === originalSelect.value) {
                                item.classList.add('active');
                                _activeThemeItem = item;
                            }
                            fragment.appendChild(item);
                        });
                        list.appendChild(fragment);
                        contentWrapper.scrollTop = savedScroll;
                        updateActiveState();
                    }
                    else {
                        renderedCount = 0;
                        renderNextChunk();
                        contentWrapper.scrollTop = savedScroll;
                        updateActiveState();
                        if (renderedCount < filteredThemes.length) {
                            contentWrapper.appendChild(listEnd);
                            listObserver.observe(listEnd);
                        }
                    }
                    if (!filteredThemes.length) {
                        const empty = document.createElement('li');
                        empty.className = 'tm-empty';
                        empty.textContent = __xT("vlbB-vdegxDqny4AtfqpyEuXd7UoP-KSQIB8YkRLEhMzOFnLdzD4qb");
                        list.append(empty);
                    }
                    browser.redraw();
                }
                function indexTagChildren(tags) {
                    const children = new Map();
                    for (const tag of tags) {
                        if (tag.parentId == null || tag.parentId === '')
                            continue;
                        if (!children.has(tag.parentId))
                            children.set(tag.parentId, []);
                        children.get(tag.parentId).push(tag);
                    }
                    return children;
                }
                function getAllDescendantTagIds(tagId, tags, children) {
                    if (!children && !isSubtagsEnabled())
                        return [tagId];
                    children ??= indexTagChildren(tags);
                    const result = new Set([tagId]);
                    for (const id of result) {
                        for (const child of children.get(id) || [])
                            result.add(child.id);
                    }
                    return [...result];
                }
                function filterThemeList(scrollTop) {
                    buildThemeListLazy(scrollTop);
                }
                function clearTagSelection() {
                    activeTagFilters.clear();
                    activeTagAncestryPath = [];
                    handleTagFilterChange();
                }
                function handleTagFilterChange() {
                    const selection = JSON.stringify([...activeTagFilters]);
                    if (localStorage.getItem(ACTIVE_TAGS_KEY) !== selection) {
                        localStorage.setItem(ACTIVE_TAGS_KEY, selection);
                    }
                    renderTagsUI();
                    currentPage = 1;
                    filterThemeList(0);
                }
                function softRefreshUI(changedThemeNames = null) {
                    const cachedTags = loadThemeTags();
                    buildThemeTagIndex(cachedTags);
                    if (Array.isArray(changedThemeNames) && changedThemeNames.length === 0) {
                        renderTagsUI(cachedTags);
                        return;
                    }
                    if (changedThemeNames) {
                        changedThemeNames.forEach(name => {
                            const theme = allParsedThemesMap.get(name);
                            if (theme)
                                theme.tags = getTagsForTheme(name, cachedTags);
                        });
                    }
                    else {
                        allParsedThemes.forEach(theme => {
                            theme.tags = getTagsForTheme(theme.value, cachedTags);
                        });
                    }
                    renderTagsUI(cachedTags);
                    filterThemeList();
                }
                const ACTIVE_TAG_PATH_KEY = 'theme_manager_active_tag_path';
                let activeTagAncestryPath = readLocal(ACTIVE_TAG_PATH_KEY, []);
                let renderAllAncestorSubtagRows = false;
                function syncActiveAncestryPath(byId, enabled) {
                    const path = [];
                    if (enabled && activeTagFilters.size) {
                        for (const id of activeTagAncestryPath) {
                            const tag = byId.get(id);
                            if (!tag || (path.length && tag.parentId !== path.at(-1)))
                                break;
                            path.push(id);
                        }
                        if (!path.length) {
                            for (const value of activeTagFilters) {
                                const prefix = '__SUB_UNCATEGORIZED__:';
                                let id = typeof value === 'string' && value.startsWith(prefix) ? value.slice(prefix.length) : value;
                                const seen = new Set();
                                while (byId.has(id) && !seen.has(id)) {
                                    seen.add(id);
                                    path.push(id);
                                    id = byId.get(id).parentId;
                                }
                                if (path.length) {
                                    path.reverse();
                                    break;
                                }
                            }
                        }
                    }
                    activeTagAncestryPath = path;
                    const saved = localStorage.getItem(ACTIVE_TAG_PATH_KEY);
                    const next = JSON.stringify(path);
                    if (saved !== next && (saved != null || path.length))
                        localStorage.setItem(ACTIVE_TAG_PATH_KEY, next);
                }
                let currentChipDrag = null;
                let lastChipDragEndTime = 0;
                function attachTagChipDragEvents(chip, tag, isSubtag, parentId) {
                    chip.setAttribute('draggable', 'true');
                    chip.classList.add('tm-draggable-tag');
                    chip.title = `${tag.name}${__xT("S2Ko6r2L9t72aRprGzD0ggzlMRP")}`;
                    chip.addEventListener('dragstart', (e) => {
                        currentChipDrag = {
                            tagId: tag.id,
                            isSubtag: !!isSubtag,
                            parentId: parentId || null
                        };
                        chip.classList.add('tm-tag-dragging');
                        e.dataTransfer.effectAllowed = 'move';
                        e.dataTransfer.setData('text/plain', tag.id);
                    });
                    chip.addEventListener('dragover', (e) => {
                        if (!currentChipDrag)
                            return;
                        if (currentChipDrag.tagId === tag.id)
                            return;
                        if (currentChipDrag.isSubtag !== !!isSubtag)
                            return;
                        if (currentChipDrag.parentId !== (parentId || null))
                            return;
                        e.preventDefault();
                        e.dataTransfer.dropEffect = 'move';
                        const rect = chip.getBoundingClientRect();
                        const isLeft = e.clientX < rect.left + rect.width / 2;
                        if (isLeft) {
                            chip.classList.add('tm-drag-over-left');
                            chip.classList.remove('tm-drag-over-right');
                        }
                        else {
                            chip.classList.add('tm-drag-over-right');
                            chip.classList.remove('tm-drag-over-left');
                        }
                    });
                    chip.addEventListener('dragleave', () => {
                        chip.classList.remove('tm-drag-over-left', 'tm-drag-over-right');
                    });
                    chip.addEventListener('drop', (e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        const isLeft = chip.classList.contains('tm-drag-over-left') || (e.clientX < chip.getBoundingClientRect().left + chip.getBoundingClientRect().width / 2);
                        chip.classList.remove('tm-drag-over-left', 'tm-drag-over-right');
                        if (currentChipDrag && currentChipDrag.tagId !== tag.id) {
                            const currentTags = loadThemeTags();
                            const position = isLeft ? 'before' : 'after';
                            const updatedTags = reorderTags(currentTags, currentChipDrag.tagId, tag.id, position);
                            saveThemeTags(updatedTags);
                            renderTagsUI(updatedTags);
                            toastr.success(__xT("ljb915ahU7Cg12OWOey"));
                        }
                    });
                    chip.addEventListener('dragend', () => {
                        managerPanel.querySelectorAll('.tm-drag-over-left, .tm-drag-over-right, .tm-tag-dragging').forEach(el => {
                            el.classList.remove('tm-drag-over-left', 'tm-drag-over-right', 'tm-tag-dragging');
                        });
                        currentChipDrag = null;
                        lastChipDragEndTime = Date.now();
                    });
                    let touchTimer = null;
                    let touchStartX = 0;
                    let touchStartY = 0;
                    let isTouchDragging = false;
                    let touchGhost = null;
                    let currentTouchOverTagId = null;
                    let currentTouchDropPos = null;
                    chip.addEventListener('touchstart', (e) => {
                        if (e.touches.length !== 1)
                            return;
                        const touch = e.touches[0];
                        touchStartX = touch.clientX;
                        touchStartY = touch.clientY;
                        isTouchDragging = false;
                        clearTimeout(touchTimer);
                        touchTimer = setTimeout(() => {
                            isTouchDragging = true;
                            if (typeof navigator !== 'undefined' && navigator.vibrate) {
                                navigator.vibrate(25);
                            }
                            chip.classList.add('tm-tag-dragging');
                            const rect = chip.getBoundingClientRect();
                            touchGhost = chip.cloneNode(true);
                            touchGhost.classList.add('tm-touch-drag-ghost');
                            touchGhost.style.left = rect.left + 'px';
                            touchGhost.style.top = (rect.top - 8) + 'px';
                            document.body.appendChild(touchGhost);
                        }, 220);
                    }, { passive: true });
                    chip.addEventListener('touchmove', (e) => {
                        if (!isTouchDragging) {
                            if (touchTimer) {
                                const touch = e.touches[0];
                                const dist = Math.hypot(touch.clientX - touchStartX, touch.clientY - touchStartY);
                                if (dist > 8) {
                                    clearTimeout(touchTimer);
                                    touchTimer = null;
                                }
                            }
                            return;
                        }
                        if (e.cancelable)
                            e.preventDefault();
                        const touch = e.touches[0];
                        if (touchGhost) {
                            touchGhost.style.left = (touch.clientX - touchGhost.offsetWidth / 2) + 'px';
                            touchGhost.style.top = (touch.clientY - touchGhost.offsetHeight / 2 - 12) + 'px';
                            touchGhost.style.visibility = 'hidden';
                            const hit = document.elementFromPoint(touch.clientX, touch.clientY);
                            touchGhost.style.visibility = 'visible';
                            const targetChip = hit ? hit.closest('.theme-tag-chip.tm-draggable-tag') : null;
                            managerPanel.querySelectorAll('.tm-drag-over-left, .tm-drag-over-right').forEach(el => {
                                el.classList.remove('tm-drag-over-left', 'tm-drag-over-right');
                            });
                            if (targetChip && targetChip.dataset.tagId !== tag.id) {
                                const isTargetSub = targetChip.classList.contains('level2');
                                const targetParentId = targetChip.closest('.theme-subtags-row')?.dataset?.parentId || null;
                                if (isTargetSub === !!isSubtag && targetParentId === (parentId || null)) {
                                    const targetRect = targetChip.getBoundingClientRect();
                                    const isLeft = touch.clientX < targetRect.left + targetRect.width / 2;
                                    if (isLeft) {
                                        targetChip.classList.add('tm-drag-over-left');
                                        currentTouchDropPos = 'before';
                                    }
                                    else {
                                        targetChip.classList.add('tm-drag-over-right');
                                        currentTouchDropPos = 'after';
                                    }
                                    currentTouchOverTagId = targetChip.dataset.tagId;
                                }
                                else {
                                    currentTouchOverTagId = null;
                                    currentTouchDropPos = null;
                                }
                            }
                            else {
                                currentTouchOverTagId = null;
                                currentTouchDropPos = null;
                            }
                        }
                    }, { passive: false });
                    const handleTouchEnd = () => {
                        clearTimeout(touchTimer);
                        touchTimer = null;
                        if (isTouchDragging) {
                            lastChipDragEndTime = Date.now();
                            if (touchGhost && touchGhost.parentNode) {
                                touchGhost.parentNode.removeChild(touchGhost);
                                touchGhost = null;
                            }
                            chip.classList.remove('tm-tag-dragging');
                            managerPanel.querySelectorAll('.tm-drag-over-left, .tm-drag-over-right').forEach(el => {
                                el.classList.remove('tm-drag-over-left', 'tm-drag-over-right');
                            });
                            if (currentTouchOverTagId && currentTouchOverTagId !== tag.id && currentTouchDropPos) {
                                if (typeof navigator !== 'undefined' && navigator.vibrate) {
                                    navigator.vibrate([15, 20, 15]);
                                }
                                const currentTags = loadThemeTags();
                                const updatedTags = reorderTags(currentTags, tag.id, currentTouchOverTagId, currentTouchDropPos);
                                saveThemeTags(updatedTags);
                                renderTagsUI(updatedTags);
                                toastr.success(__xT("ljb915ahU7Cg12OWOey"));
                            }
                            isTouchDragging = false;
                            currentTouchOverTagId = null;
                            currentTouchDropPos = null;
                        }
                    };
                    chip.addEventListener('touchend', handleTouchEnd);
                    chip.addEventListener('touchcancel', handleTouchEnd);
                }
                function toggleTagSelection(id, ancestors) {
                    const single = tagFilterMode === 'or';
                    if (activeTagFilters.delete(id)) {
                        if (activeTagAncestryPath[ancestors.length] === id)
                            activeTagAncestryPath = ancestors;
                        if (single && ancestors.length)
                            activeTagFilters.add(ancestors.at(-1));
                    }
                    else {
                        if (single)
                            activeTagFilters.clear();
                        activeTagFilters.add(id);
                        activeTagAncestryPath = [...ancestors, id];
                    }
                    handleTagFilterChange();
                }
                function createTagControl() {
                    const chip = document.createElement('div');
                    chip.tabIndex = 0;
                    chip.setAttribute('role', 'button');
                    return chip;
                }
                managerPanel.addEventListener('keydown', event => {
                    if (event.key !== 'Enter' && event.key !== ' ')
                        return;
                    const chip = event.target.closest('.theme-tag-chip, .tm-filter-mode-btn');
                    if (!chip)
                        return;
                    event.preventDefault();
                    if (event.repeat)
                        return;
                    const rowId = chip.parentElement.dataset.parentId;
                    const focusKey = chip.dataset.tagId || chip.dataset.special;
                    chip.click();
                    const replacement = Array.from(managerPanel.querySelectorAll('.theme-tag-chip, .tm-filter-mode-btn'))
                        .find(node => (node.dataset.tagId || node.dataset.special) === focusKey &&
                        node.parentElement.dataset.parentId === rowId);
                    (replacement || managerPanel.querySelector('[data-special="all"]'))?.focus({ preventScroll: true });
                });
                function renderTagsUI(cachedTags) {
                    const container = managerPanel.querySelector('#theme-tags-container');
                    if (!container)
                        return;
                    container.innerHTML = '';
                    const oldSubtags = managerPanel.querySelectorAll('.theme-subtags-row, .tm-breadcrumb-bar');
                    oldSubtags.forEach(el => el.remove());
                    const subtagsEnabled = isSubtagsEnabled();
                    const tags = cachedTags || loadThemeTags();
                    const byId = new Map(tags.map(tag => [tag.id, tag]));
                    const children = subtagsEnabled ? indexTagChildren(tags) : null;
                    syncActiveAncestryPath(byId, subtagsEnabled);
                    const modeBtn = createTagControl();
                    modeBtn.setAttribute('aria-label', __xT("5gZsuNwyXfa"));
                    modeBtn.className = `tm-filter-mode-btn${tagFilterMode === 'and' ? ' active' : ''}`;
                    modeBtn.setAttribute('aria-pressed', String(modeBtn.classList.contains('active')));
                    modeBtn.title = tagFilterMode === 'and'
                        ? __xT("lILZzw--0heyj19WqZqElY2-hjOP19YAg5zGmp30WnMd5cAhJ22P369c6PWBdN5mCMKfznOuR4tj0tT_-kC2LCTf5hg7lp") : __xT("vKPeujy6KXZiwq9WQ3jWxMrjraDOwTWDj5Nr_nzGvvYFUkT1pXspfmAlpe4JmUYZ8ENKgK19dyU1u4QAJrZ3tdpntfPAwVdFp3P94yZZ");
                    modeBtn.innerHTML = tagFilterMode === 'and'
                        ? '<i class="fa-solid fa-layer-group"></i>'
                        : '<i class="fa-solid fa-circle-nodes"></i>';
                    modeBtn.addEventListener('click', () => {
                        tagFilterMode = tagFilterMode === 'or' ? 'and' : 'or';
                        localStorage.setItem(TAG_FILTER_MODE_KEY, tagFilterMode);
                        if (tagFilterMode === 'or') {
                            const last = activeTagAncestryPath.at(-1);
                            const activeTagToKeep = activeTagFilters.has(last) ? last : activeTagFilters.values().next().value;
                            activeTagAncestryPath = [];
                            activeTagFilters.clear();
                            if (activeTagToKeep != null)
                                activeTagFilters.add(activeTagToKeep);
                            toastr.info(__xT("ObWGsgOy8NFmGCKBmjbLAYR1Q-l9HdiVPqU15cOG17R9fh7355r5u-fuSCIquiPuIW9"));
                        }
                        else {
                            toastr.info(__xT("0yIWyx3PnW-QfU4kpPiO39YPswO07chOaz9_es21rlKDMrI4LqlM1mBli3qRPmL8882hPa"));
                        }
                        handleTagFilterChange();
                    });
                    container.appendChild(modeBtn);
                    const allChip = createTagControl();
                    allChip.className = `theme-tag-chip ${activeTagFilters.size === 0 && activeTagAncestryPath.length === 0 ? 'active' : ''}`;
                    allChip.setAttribute('aria-pressed', String(allChip.classList.contains('active')));
                    allChip.dataset.special = 'all';
                    allChip.innerHTML = __xT("LYLQsa");
                    allChip.addEventListener('click', clearTagSelection);
                    container.appendChild(allChip);
                    const favChip = createTagControl();
                    favChip.className = `theme-tag-chip ${activeTagFilters.has('__FAVORITES__') ? 'active' : ''}`;
                    favChip.setAttribute('aria-pressed', String(favChip.classList.contains('active')));
                    favChip.dataset.special = 'favorites';
                    favChip.innerHTML = __xT("MEO6Vp");
                    favChip.addEventListener('click', () => {
                        activeTagAncestryPath = [];
                        if (activeTagFilters.has('__FAVORITES__')) {
                            activeTagFilters.delete('__FAVORITES__');
                        }
                        else {
                            if (tagFilterMode === 'or')
                                activeTagFilters.clear();
                            activeTagFilters.add('__FAVORITES__');
                        }
                        handleTagFilterChange();
                    });
                    container.appendChild(favChip);
                    const uncatChip = createTagControl();
                    uncatChip.className = `theme-tag-chip ${activeTagFilters.has('__UNCATEGORIZED__') ? 'active' : ''}`;
                    uncatChip.setAttribute('aria-pressed', String(uncatChip.classList.contains('active')));
                    uncatChip.dataset.special = 'uncategorized';
                    uncatChip.innerHTML = __xT("XxfGNP7B");
                    uncatChip.addEventListener('click', () => {
                        activeTagAncestryPath = [];
                        if (activeTagFilters.has('__UNCATEGORIZED__')) {
                            activeTagFilters.delete('__UNCATEGORIZED__');
                        }
                        else {
                            if (tagFilterMode === 'or')
                                activeTagFilters.clear();
                            activeTagFilters.add('__UNCATEGORIZED__');
                        }
                        handleTagFilterChange();
                    });
                    container.appendChild(uncatChip);
                    const appendClear = row => {
                        if (!activeTagFilters.size)
                            return;
                        const clear = document.createElement('button');
                        clear.className = 'tm-clear-tags';
                        clear.type = 'button';
                        clear.textContent = __xT("4lRZib");
                        clear.setAttribute('aria-label', __xT("sR0-4ChC9N6zJF6k"));
                        clear.addEventListener('click', clearTagSelection);
                        row.appendChild(clear);
                    };
                    if (!tags.length)
                        appendClear(container);
                    if (tags.length > 0) {
                        const rootTags = subtagsEnabled
                            ? tags.filter(t => !byId.has(t.parentId))
                            : tags;
                        rootTags.forEach(tag => {
                            const chip = createTagControl();
                            const descendantIds = subtagsEnabled ? getAllDescendantTagIds(tag.id, tags, children) : [tag.id];
                            const isDirectActive = activeTagFilters.has(tag.id);
                            const isPathActive = tagFilterMode === 'or' && activeTagAncestryPath[0] === tag.id;
                            chip.className = `theme-tag-chip level1 ${isDirectActive || isPathActive ? 'active' : ''}`;
                            chip.setAttribute('aria-pressed', String(chip.classList.contains('active')));
                            chip.dataset.tagId = tag.id;
                            let count = tag.themes ? tag.themes.length : 0;
                            if (subtagsEnabled) {
                                const allThemeNames = new Set();
                                descendantIds.forEach(dId => {
                                    const dTag = byId.get(dId);
                                    if (dTag && dTag.themes) {
                                        dTag.themes.forEach(th => allThemeNames.add(th));
                                    }
                                });
                                count = allThemeNames.size;
                            }
                            chip.innerHTML = `${escapeHtml(tag.name)} <span style="opacity:0.6;font-size:10px;margin-left:3px;">(${count})</span>`;
                            attachTagChipDragEvents(chip, tag, false, null);
                            chip.addEventListener('click', () => {
                                if (Date.now() - lastChipDragEndTime < 200)
                                    return;
                                toggleTagSelection(tag.id, []);
                            });
                            container.appendChild(chip);
                        });
                        if (!activeTagAncestryPath.length)
                            appendClear(container);
                        if (subtagsEnabled && activeTagAncestryPath.length > 0) {
                            let lastRowRef = container;
                            const breadcrumbBar = document.createElement('div');
                            breadcrumbBar.className = 'tm-breadcrumb-bar';
                            const rootCrumb = document.createElement('span');
                            rootCrumb.className = 'tm-breadcrumb-item';
                            rootCrumb.innerHTML = __xT("j7hbhAdoL4RXtRo5Rs2oa48qUcL6wKdEfrbtV_oZE7R648XfErc6euSeGEPGwHqIkXWoGJSkS98MavZrXM9iLo-idiJzyGwroYC_12vU6RY1sFluf43NX9W0U-TcTYucp0NJnZVlDhwlfAPPLTn0aufk-ODasyyMB1N");
                            rootCrumb.addEventListener('click', clearTagSelection);
                            breadcrumbBar.appendChild(rootCrumb);
                            activeTagAncestryPath.forEach((pathTagId, idx) => {
                                const pathTag = byId.get(pathTagId);
                                if (!pathTag)
                                    return;
                                const sep = document.createElement('span');
                                sep.className = 'tm-breadcrumb-separator';
                                sep.innerHTML = `<i class="fa-solid fa-angle-right"></i>`;
                                breadcrumbBar.appendChild(sep);
                                const item = document.createElement('span');
                                const isLast = idx === activeTagAncestryPath.length - 1;
                                item.className = `tm-breadcrumb-item${isLast ? ' active' : ''}`;
                                const descIds = getAllDescendantTagIds(pathTag.id, tags, children);
                                const allThemeNames = new Set();
                                descIds.forEach(dId => {
                                    const dTag = byId.get(dId);
                                    if (dTag && dTag.themes)
                                        dTag.themes.forEach(th => allThemeNames.add(th));
                                });
                                item.innerHTML = `${escapeHtml(pathTag.name)} <small style="opacity:0.6;">(${allThemeNames.size})</small>`;
                                item.addEventListener('click', () => {
                                    if (isLast && activeTagFilters.has(pathTag.id)) {
                                        toggleTagSelection(pathTag.id, activeTagAncestryPath.slice(0, idx));
                                        return;
                                    }
                                    activeTagAncestryPath = activeTagAncestryPath.slice(0, idx + 1);
                                    if (tagFilterMode === 'or') {
                                        activeTagFilters.clear();
                                        activeTagFilters.add(pathTag.id);
                                    }
                                    handleTagFilterChange();
                                });
                                breadcrumbBar.appendChild(item);
                            });
                            if (activeTagAncestryPath.length > 1) {
                                const toggleFoldBtn = document.createElement('span');
                                toggleFoldBtn.className = 'tm-breadcrumb-item tm-toggle-fold';
                                toggleFoldBtn.style.opacity = '0.6';
                                toggleFoldBtn.style.marginLeft = 'auto';
                                toggleFoldBtn.style.fontSize = '11px';
                                toggleFoldBtn.style.padding = '0 4px';
                                toggleFoldBtn.title = renderAllAncestorSubtagRows ? __xT("mlGECMChW4WO9NuxT13kO6GKb7f5HAwYqJxFuoalQUWEOyPd") : __xT("hTo5zpUW9te4aymnThgFywg5gTa");
                                toggleFoldBtn.innerHTML = `<i class="fa-solid ${renderAllAncestorSubtagRows ? 'fa-chevron-up' : 'fa-chevron-down'}"></i>`;
                                toggleFoldBtn.addEventListener('click', (e) => {
                                    e.stopPropagation();
                                    renderAllAncestorSubtagRows = !renderAllAncestorSubtagRows;
                                    renderTagsUI();
                                });
                                breadcrumbBar.appendChild(toggleFoldBtn);
                            }
                            appendClear(breadcrumbBar);
                            container.parentNode.insertBefore(breadcrumbBar, lastRowRef.nextSibling);
                            lastRowRef = breadcrumbBar;
                            const lastDepth = activeTagAncestryPath.length - 1;
                            const visibleDepth = children.has(activeTagAncestryPath[lastDepth]) ? lastDepth : lastDepth - 1;
                            const displayDepthIndices = renderAllAncestorSubtagRows
                                ? activeTagAncestryPath.map((_, idx) => idx)
                                : visibleDepth < 0 ? [] : [visibleDepth];
                            displayDepthIndices.forEach(depthIdx => {
                                const parentTagId = activeTagAncestryPath[depthIdx];
                                const parentTag = byId.get(parentTagId);
                                if (!parentTag)
                                    return;
                                const childTags = children.get(parentTagId) || [];
                                const childTagIds = childTags.map(t => t.id);
                                if (childTags.length === 0)
                                    return;
                                const subRow = document.createElement('div');
                                subRow.className = `theme-tags-row theme-subtags-row level-${depthIdx + 2}`;
                                subRow.dataset.parentId = parentTagId;
                                const labelSpan = document.createElement('span');
                                labelSpan.className = 'tm-subtag-label';
                                labelSpan.innerHTML = `<i class="fa-solid fa-angle-right"></i> ${escapeHtml(parentTag.name)}:`;
                                subRow.appendChild(labelSpan);
                                const currentDepthSelectedId = activeTagAncestryPath[depthIdx + 1];
                                childTags.forEach(childTag => {
                                    const subChip = createTagControl();
                                    const isSubDirectActive = activeTagFilters.has(childTag.id);
                                    const isSubInPath = currentDepthSelectedId === childTag.id;
                                    const cDescIds = getAllDescendantTagIds(childTag.id, tags, children);
                                    const cThemeNames = new Set();
                                    cDescIds.forEach(dId => {
                                        const dTag = byId.get(dId);
                                        if (dTag && dTag.themes)
                                            dTag.themes.forEach(th => cThemeNames.add(th));
                                    });
                                    subChip.className = `theme-tag-chip level2 ${isSubDirectActive || (tagFilterMode === 'or' && isSubInPath) ? 'active' : ''}`;
                                    subChip.setAttribute('aria-pressed', String(subChip.classList.contains('active')));
                                    subChip.dataset.tagId = childTag.id;
                                    subChip.innerHTML = `${escapeHtml(childTag.name)} <span style="opacity:0.6;font-size:10px;margin-left:3px;">(${cThemeNames.size})</span>`;
                                    attachTagChipDragEvents(subChip, childTag, true, parentTagId);
                                    subChip.addEventListener('click', (e) => {
                                        e.stopPropagation();
                                        if (Date.now() - lastChipDragEndTime < 200)
                                            return;
                                        toggleTagSelection(childTag.id, activeTagAncestryPath.slice(0, depthIdx + 1));
                                    });
                                    subRow.appendChild(subChip);
                                });
                                const lThemes = parentTag.themes || [];
                                const subUncatCount = lThemes.filter(themeName => {
                                    const themeTags = getTagsForTheme(themeName, tags);
                                    return !themeTags.some(tId => childTagIds.includes(tId));
                                }).length;
                                if (subUncatCount > 0 || childTags.length > 0) {
                                    const subUncatKey = `__SUB_UNCATEGORIZED__:${parentTagId}`;
                                    const isSubUncatActive = activeTagFilters.has(subUncatKey);
                                    const subUncatChip = createTagControl();
                                    subUncatChip.className = `theme-tag-chip level2 sub-uncategorized ${isSubUncatActive ? 'active' : ''}`;
                                    subUncatChip.setAttribute('aria-pressed', String(subUncatChip.classList.contains('active')));
                                    subUncatChip.dataset.special = 'sub-uncategorized';
                                    subUncatChip.innerHTML = `${__xT("CGfwQm-ByqSs_niRp77Ncp_hfWQm64eAIqqqCBdi4Img6Aq4LeVBX1Juaj3ym-aBFE1KpMGn1EJ0rJkpzvU2Xig4JzemEmFb-MSHeU6H8KmfIQE6JfxQoZQVVkOSv8i7529SBYIsmT_KQAVV0Xe0d9jJ4yXsTsNPQDrK5xmY")}${subUncatCount})</span>`;
                                    subUncatChip.addEventListener('click', (e) => {
                                        e.stopPropagation();
                                        if (tagFilterMode === 'or') {
                                            if (isSubUncatActive) {
                                                activeTagAncestryPath = activeTagAncestryPath.slice(0, depthIdx + 1);
                                                activeTagFilters.clear();
                                                activeTagFilters.add(parentTagId);
                                            }
                                            else {
                                                activeTagAncestryPath = activeTagAncestryPath.slice(0, depthIdx + 1);
                                                activeTagFilters.clear();
                                                activeTagFilters.add(subUncatKey);
                                            }
                                        }
                                        else {
                                            if (isSubUncatActive) {
                                                activeTagFilters.delete(subUncatKey);
                                            }
                                            else {
                                                activeTagFilters.add(subUncatKey);
                                            }
                                        }
                                        handleTagFilterChange();
                                    });
                                    subRow.appendChild(subUncatChip);
                                }
                                container.parentNode.insertBefore(subRow, lastRowRef.nextSibling);
                                lastRowRef = subRow;
                            });
                        }
                    }
                }
                function updateActiveState() {
                    const pu = typeof getPowerUser === 'function' ? getPowerUser() : null;
                    const currentValue = originalSelect?.value || pu?.theme || '';
                    browser.update();
                    const currentItem = themeItemMap.get(currentValue) || null;
                    if (_activeThemeItem === currentItem && currentItem && currentItem.classList.contains('active')) {
                        return;
                    }
                    if (_activeThemeItem) {
                        _activeThemeItem.classList.remove('active');
                    }
                    _activeThemeItem = currentItem;
                    if (_activeThemeItem) {
                        _activeThemeItem.classList.add('active');
                    }
                }
                async function importThemes(themes, onCommitted, mapKeywords = true) {
                    return exclusive(async () => {
                        const catalog = await getAllThemesFromAPI();
                        if (!catalog.length && stKnownThemes.size)
                            throw new Error(__xT("OGC-kMojNdwcTw-DDmy-EY786fa3lKzv"));
                        const { accepted, skipped, overwrites } = planImport(themes, catalog);
                        if (skipped.length)
                            toastr.warning(__xT("3kQxKG4uJKa") + skipped.length + __xT("S2KIBNmiDRo7-CNlITIJdzlXu1P"));
                        if (!accepted.length)
                            throw new Error(__xT("VzohV42L_R3xVoCIHIz8KZIXh3x"));
                        if (overwrites.length && !await confirmAction(__xT("oktBrbEjJKa") + overwrites.length + __xT("S2KIB9v7DRoKaKKpNi5Z0yDO2CP") +
                            overwrites.slice(0, 5).join(__xT("Py7Era")) + __xT("HvmDUnCQKq6JBNllZEC"), __xT("LBCdrD64T1P")))
                            return null;
                        const results = await limitConcurrency(4, accepted, ({ mtime, ...data }) => writeTheme(data));
                        const saved = accepted.filter((t, i) => results[i].status === 'fulfilled' && results[i].value === true);
                        if (!saved.length)
                            throw new Error(__xT("Md4gfpE9liVvTDlg3ZrvdzIE-GJqgeXzYGcNLUqtQhF8Ka"));
                        const mtimes = getThemeMtimes();
                        const now = Date.now();
                        const merged = new Map(catalog.map(t => [t.name, t]));
                        for (const item of saved) {
                            mtimes[item.name] = now;
                            merged.set(item.name, { ...item, mtime: now });
                            allThemeObjectsMap.set(item.name, item);
                        }
                        saveThemeMtimes(mtimes);
                        invalidateThemesCache();
                        showRefreshNotification();
                        onCommitted?.(saved);
                        await buildThemeUI([...merged.values()], mapKeywords);
                        return saved;
                    });
                }
                function updateReferences(done) {
                    const mapping = new Map(done.map(t => [t.from, t.to]));
                    const remap = name => mapping.has(name) ? mapping.get(name) : name;
                    const remapList = names => [...new Set(names.map(remap).filter(Boolean))];
                    const mtimes = getThemeMtimes();
                    const chars = readLocal(CHARACTER_THEME_BINDINGS_KEY, {});
                    for (const { from, to } of done) {
                        for (const dict of [themeBackgroundBindings, usageCount, mtimes]) {
                            if (!Object.hasOwn(dict, from))
                                continue;
                            if (to)
                                dict[to] = dict[from];
                            delete dict[from];
                        }
                        if (to && !mtimes[to])
                            mtimes[to] = Date.now();
                        selectedForBatch.delete(from);
                        if (lastClickedThemeName === from)
                            lastClickedThemeName = null;
                    }
                    for (const [key, name] of Object.entries(chars)) {
                        const replacement = remap(name);
                        if (replacement)
                            chars[key] = replacement;
                        else
                            delete chars[key];
                    }
                    const lastKey = 'themeManager_lastActiveTheme';
                    const last = localStorage.getItem(lastKey);
                    if (mapping.has(last)) {
                        if (mapping.get(last))
                            localStorage.setItem(lastKey, mapping.get(last));
                        else
                            localStorage.removeItem(lastKey);
                    }
                    saveThemeMtimes(mtimes);
                    updateFavorites(remapList(favorites));
                    localStorage.setItem(THEME_BACKGROUND_BINDINGS_KEY, JSON.stringify(themeBackgroundBindings));
                    localStorage.setItem(USAGE_COUNT_KEY, JSON.stringify(usageCount));
                    localStorage.setItem(CHARACTER_THEME_BINDINGS_KEY, JSON.stringify(chars));
                    autoModule?.remapThemes(mapping);
                    const tags = structuredClone(loadThemeTags());
                    for (const tag of tags) {
                        tag.themes = remapList(tag.themes || []);
                        if (tag.excludedThemes)
                            tag.excludedThemes = remapList(tag.excludedThemes);
                    }
                    saveThemeTags(tags);
                }
                async function runChanges(changes) {
                    if (!changes.length)
                        return;
                    const rename = changes[0].to !== null;
                    showLoader();
                    try {
                        await exclusive(async () => {
                            if (!tagManager.canEditTags())
                                throw new Error(__xT("uFuiNS5RJVuC-kBk1fqpy2iKhxq5qUo-KSpNxORlfILE3XMvFPx1Qb"));
                            const result = await mutateThemes(changes, {
                                read: getAllThemesFromAPI, save: writeTheme, remove: deleteTheme, pool: limitConcurrency
                            });
                            const { catalog, done, failed } = result;
                            if (done.length) {
                                const old = new Set(done.map(t => t.from));
                                const activeRemoved = old.has(originalSelect.value);
                                _suspendObserver = true;
                                try {
                                    for (const opt of Array.from(originalSelect.options))
                                        if (old.has(opt.value))
                                            opt.remove();
                                    syncStKnownThemes();
                                    for (const { from, to } of done) {
                                        allThemeObjectsMap.delete(from);
                                        if (to)
                                            allThemeObjectsMap.set(to, { name: to });
                                    }
                                    observer.takeRecords();
                                    updateReferences(done);
                                }
                                finally {
                                    _suspendObserver = false;
                                }
                                await browser.remap(done);
                                if (activeRemoved && originalSelect.value && !useNativeContextThemeSync)
                                    applyThemeDirect(originalSelect.value);
                                await repairNativeThemeBindings?.(true);
                            }
                            if (done.length || rename)
                                showRefreshNotification();
                            if (catalog.length || done.length)
                                await buildThemeUI(catalog);
                            const msg = (rename ? __xT("9VK4zR6j") : __xT("vYkZib")) + __xT("mosJ9EKc") + done.length + __xT("R6d6hRUL");
                            if (failed)
                                toastr.error(msg + failed + __xT("078SYCA_gg2dAYOackrgMOgnY0c26BNN") + (rename ? __xT("WmpK34FdcE6cEkJ6zjsfyC_Rj99bjZUGy-U1JJ__Cjb") : ''));
                            else
                                toastr.success(msg + (rename ? __xT("0rGiV8o7X2VeV_aKSToXUIZTu1P") : ''));
                        });
                    }
                    catch (err) {
                        toastr.error(__xT("sx2NbJ_SDxKKtv5vfAotV0hGeuAnlW3a5EvDNbks") + escapeHtml(err.message));
                    }
                    finally {
                        hideLoader();
                    }
                }
                let openBatchRenamePopup = () => { };
                try {
                    const { initBatchRename } = await import(`${baseDir}modules/batch-rename.js?v=${EXTENSION_VERSION}`);
                    const batchRenameModule = initBatchRename({
                        getSelectedForBatch: () => selectedForBatch,
                        runChanges,
                        callGenericPopup,
                        toastr,
                        escapeHtml
                    });
                    openBatchRenamePopup = batchRenameModule.openBatchRenamePopup;
                }
                catch (e) {
                    console.error(__xT("lj2WAZCkrdKHF0WtH9uUynvZ2K6DGEtotkyZ8TpdCoGg1TXURmc9mZKx1FT_SVJTQwb8g7unLV9"), e);
                }
                let performBatchDelete = () => { };
                try {
                    const { initBatchDelete } = await import(`${baseDir}modules/batch-delete.js?v=${EXTENSION_VERSION}`);
                    const batchDeleteModule = initBatchDelete({
                        getSelectedForBatch: () => selectedForBatch,
                        confirmAction, runChanges, toastr
                    });
                    performBatchDelete = batchDeleteModule.performBatchDelete;
                }
                catch (e) {
                    console.error(__xT("001_OCILPEG6X9J5CFda7lwsAO2ZuIL5T4jKB8YxcIkARwxPxtIWfI98RrKEf2EMY_Dy-Ch_"), e);
                }
                let openCustomExportModal = () => { };
                let openCustomImportModal = () => { };
                let triggerFullImport = () => { };
                const { initBackupManager, BACKUP_MODULE_DEFS } = await import(`${baseDir}modules/backup-manager.js?v=${EXTENSION_VERSION}`);
                const backupModule = initBackupManager({
                    getAllThemesFromAPI,
                    importThemes,
                    showLoader,
                    hideLoader,
                    callGenericPopup,
                    closePopup,
                    escapeHtml,
                    limitConcurrency,
                    onRestoreComplete: async () => {
                        invalidateTagsCache();
                        invalidateThemesCache();
                    }
                });
                openCustomExportModal = backupModule.openCustomExportModal;
                openCustomImportModal = backupModule.openCustomImportModal;
                triggerFullImport = backupModule.triggerFullImport;
                const fullBackupFileInput = { click: () => triggerFullImport() };
                const settingsKeysToSync = [
                    FAVORITES_KEY,
                    COLLAPSE_KEY,
                    THEME_TAGS_KEY,
                    THEME_BACKGROUND_BINDINGS_KEY,
                    CHARACTER_THEME_BINDINGS_KEY,
                    THEME_DAY_NIGHT_PAIRS_KEY,
                    AUTO_THEME_KEY,
                    TAG_FILTER_MODE_KEY,
                    ENABLE_SUBTAGS_KEY,
                    ACTIVE_TAG_PATH_KEY, ACTIVE_TAGS_KEY, LIST_MODE_KEY, PAGE_SIZE_KEY, SORT_SELECT_KEY,
                    USAGE_COUNT_KEY,
                    SHOW_USAGE_COUNT_KEY,
                    ENABLE_AVATAR_HELPER_KEY,
                    ENABLE_COLOR_TRANSFER_KEY,
                    ENABLE_DAYNIGHT_BINDING_KEY,
                    ENABLE_REPLACE_AVATAR_BTN_KEY,
                    TWO_LINE_LAYOUT_KEY,
                    HIDE_TAG_PILLS_KEY,
                    TAG_PILL_MODE_KEY, 'themeManager_view', 'themeManager_gallerySize', 'themeManager_colorSteps'
                ];
                let exportSettings = () => { };
                let importSettings = () => { };
                let openResetSystemModal = () => { };
                let openSettingsPopup = () => { };
                try {
                    const { initSettingsManager } = await import(`${baseDir}modules/settings-manager.js?v=${EXTENSION_VERSION}`);
                    const smModule = initSettingsManager({
                        settingsKeysToSync,
                        onViewChanged(state) {
                            ({ isTwoLineLayout, showUsageCount, enableDayNightBinding, enableReplaceAvatarBtn,
                                hideTagPills, tagPillDisplayMode, enableAvatarHelper, enableColorTransfer } = state);
                        },
                        callGenericPopup,
                        closePopup,
                        toastr,
                        invalidateTagsCache,
                        invalidateThemesCache,
                        loadThemeTags,
                        buildThemeTagIndex,
                        applyKeywordMappings: () => applyKeywordMappings(),
                        loadThemeDayNightPairs,
                        getTagsForTheme: (v, t) => getTagsForTheme(v, t),
                        getAllParsedThemes: () => allParsedThemes,
                        getContentWrapper: () => contentWrapper,
                        getThemeItemMap: () => themeItemMap,
                        getUsageCount: () => usageCount,
                        updateThemeItemDayNightState: (name) => updateThemeItemDayNightState(name),
                        softRefreshUI: () => softRefreshUI(),
                        updateActiveState: () => updateActiveState(),
                        checkAutoTheme: () => { if (typeof applyAutoThemeLoop === 'function')
                            applyAutoThemeLoop(); },
                        updateManualToggleBtnVisibility: () => updateManualToggleBtnVisibility(),
                        registerReplaceImageButtons: () => registerReplaceImageButtons(),
                        removeReplaceImageButtons: () => removeReplaceImageButtons(),
                        openCustomExportModal: () => openCustomExportModal(),
                        getSettingsFileInput: () => settingsFileInput,
                        getFullBackupFileInput: () => fullBackupFileInput,
                        hardResyncThemes: (showToast) => hardResyncThemes(showToast),
                        getFavorites: () => favorites,
                        setFavorites: (favs) => { favorites = favs; favoritesSet = new Set(favs); },
                        setAutoThemeSettings: (ats) => { autoThemeSettings = ats; },
                        getAutoThemeSettings: () => autoThemeSettings,
                        keys: {
                            TWO_LINE_LAYOUT_KEY,
                            TAG_PILL_MODE_KEY,
                            HIDE_TAG_PILLS_KEY,
                            SHOW_USAGE_COUNT_KEY,
                            ENABLE_DAYNIGHT_BINDING_KEY,
                            ENABLE_REPLACE_AVATAR_BTN_KEY,
                            ENABLE_AVATAR_HELPER_KEY,
                            ENABLE_COLOR_TRANSFER_KEY,
                            TAG_FILTER_MODE_KEY,
                            USAGE_COUNT_KEY,
                            FAVORITES_KEY,
                            THEME_DAY_NIGHT_PAIRS_KEY,
                            AUTO_THEME_KEY
                        }
                    });
                    exportSettings = smModule.exportSettings;
                    importSettings = smModule.importSettings;
                    openResetSystemModal = smModule.openResetSystemModal;
                    openSettingsPopup = smModule.openSettingsPopup;
                }
                catch (e) {
                    console.error(__xT("001_OCILPEG6X9J5CFda7lwsAO2ZuIL5T4jKB8YxcI1tD5RnPgtHTQ98RrKEf2EMY_Dy-Ch_"), e);
                }
                settingsFileInput.addEventListener('change', importSettings);
                const autoGroupBtn = managerPanel.querySelector('#tm-auto-group-btn');
                if (autoGroupBtn) {
                    autoGroupBtn.addEventListener('click', (e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        try {
                            openAutoGroupWizard();
                        }
                        catch (err) {
                            console.error(__xT("001_OCILPEG6X9J5CFda7lwsAO2ZuIL5T4jKB8YxcIFlfkSog2-wJAP1oPBC5J4sY_Dy-Ch_"), err);
                            toastr.error(__xT("G5Sn1zAjTOXBB05LsF9-EAMtKkacYkax") + (err.message || err));
                        }
                    });
                }
                const settingsBtn = managerPanel.querySelector('#tm-settings-btn');
                if (settingsBtn) {
                    settingsBtn.addEventListener('click', () => openSettingsPopup());
                    async function openTraceLogModal() {
                        const logs = window.__TM_TRACE_LOGS__ || [];
                        const logContent = logs.length > 0 ? logs.join('\n\n') : __xT("eLvNo-NtfxTiPsG3e3q_8pJXy-0ZZ6OZh2IAzGMIe7_KzVQ-qcr9ex11b-hnD2PE2O24aWLVxwH4lCOeMQu");
                        const html = `
                        <div style="display:flex; flex-direction:column; gap:10px; max-height:75vh; box-sizing:border-box;">
                            <div style="font-size:12px; color:var(--SmartThemeQuoteColor, #4a90e2); display:flex; justify-content:space-between; align-items:center;">
                                <span><b>Theme Manager v${EXTENSION_VERSION}${__xT("MCZ9XpSg8E1B4shgdTbAwaR3K8bJd_dl_Xb")}${logs.length}${__xT("uW2FxZxnRDhlureHuiC5Ay7qPehZxQ4_fD6QIWwbZIWO6eC5veVrnoD7wLazynp53Ay3o5xONIAfewfBIZ5BtvKcBODmMy--2flXZ6QB9nuwomrPeqIFTLSA6gyVvKuRemIFFQ_yCUKvHuNQB5ApKJnyxCR5SCdFi7jJX1RvaggtL13VDIjZYrKNyN044qWpa4gUSbM_xyw1R62wDLACroHwvytaL_nH_rHsXSXZiJUcTofbmDcLg64Cs4ECiiTKVfZF0svOT8PB4YBWpZgC7nkAHh-Cs5D6lnJ0WaRHUTOtZxIxxph5oRCUGDfYEdahfwuI7kDwPlR2HeJufwgyZnj7sTktUcdI2Sxp9glCQJPQ-d42PLr8x5XY89jj1ylSim5aQD4FY3r0uo316QKaxNz3XtO45wuKPo3HU8pBWxZoDu5j_H2Ngcb2NgAuzJtIG-M8zGTLBktGo0eYJjOqE-fPs5b0vfylh1RpTw1wycsTuk5h1wc8qgJfd78UzEk5KrlIBR3Y8pGk_JpT2h0Icw2Bh0n7rOCFmtIDyCZk-RYpUISwV0ygSd0FItmaFaLJ71z0FzTVHWR0SRZQUGgoUYaTI18A0JL_USc5PvQE9B3N6C6hPLn7wlNzL3fERJX1mbPmFJX2fKWSCjNHio6qp3LncQQsmvq-ZW5sBjA-L9g1-dNZEr1J3iIUcZyzaDwriBex2U1t3jvNYJg4oJxASCy4S7XjgKMtyqmaSiv0gG0iSEmtiKSY5ktplpAzOr09l5seWUX4um4Ii-SQNmL0MLiK_ENbNYHDUKP86KvDDOqizezOmQTGL33_HSh-vFt8eQ_pXrSlNgrWWchk-ad6IqddQ4gGA9QPoNGLhoASnKQCC3xhnx6wK_lhL2Y5G901oTtrFBcVqBhjpCToqKvi02Z82VlaYESmK4RDB9nxp0jmH0VVYJ8xRRZs0oHg4XJFfEAmsyYjMU4-rhWBPEzurwSaGcpk5lhRPYUmjlJkp6pw3ql4ODLXhBUM8eXUjHzv3M0Wiw9wJnUsA49XK4C")}${logContent.replace(/</g, '&lt;').replace(/>/g, '&gt;')}${__xT("U_giItN8wWexlP-LRKNXI_F4h0YMVyDiF8pI93EvOqct8SNFbRqX9JzU53Y2bYVJnqHqK5A-sWbR8LvS1c6SnQHRwXbymwbA7QYAA6eKBPzPxic99k22LdivFx1B-oH91E71KwECOUZIiyjCLpJOzY7q9YGpVBZM6gl8mDEf2SU6-LQ9uzxegZWiNIxdcgddhJLHjMbi_6XmyWwWN4KJ7mBaCwXQW900IcMXBXZSqPjUTN777C77KAFIdY8yxvI3mUFJJKWfJOIWoujd6v2xJrHZN54f7QOb1I8o8hBdPNAHZGtOjJuyLc64pq1vlFSysBZVhfCrfMGLpjk0hbmJzq-Q8nxUgdbOg15UlOi5gfrZjSr22vHoM8mCCM6aKigqIiMezCD3gM5ej73D51oLXRXMYMLGhyh_w9tN1A73FMLr3OTkJabYSs4qWVENJNMF1qYcmpeVBMLO4wGttV945zNg6mGAw34wYlTZVPFgdcq_coso5pyNwHgfBHvCLwQtqW9_p_8FWBGE84qW5JD8zB-X92v0eQ89HmkxmtG-njNneasgJNSS5OT9uwH5dcY0h_CJF-jqzF0pzZWr_fEW8Ah-WN4j5v31im1ZOen63u_jGvdvjPWSqXn31FQoxZmIH-OKddZClLE6XCFovsjRjm_Dp5wIGA01XmryeE8kioSmtj3w5RBBX82ajipTQHvEd3Ny-m0RmXDzxjMTMD9mpCdTrB-EUEuOP9ghAXBpoWG_gaN4-86J5lUbBXwAlsqQrYB4NAxJ6WkOENUOuFzFxIfH0SMpXh7i7khEZY9SaEl3XtSn8KhUWczq4B7lD0el2svlqMTmec3hma4VjNtKhcaDVX4d_cNI0D-tX4Jp-NKjdZgFwUbPecHgH8XEtyndEbCcjDxnoF7wMy5E7doBgynlE_fSmwb6Q2fFpxKv0sA_fU2_K648XobaZ55GH2xnLpK3Tk-lrHuM_MuBIIQM6_1DnBA8Dq6PfO_YeOG9iOtH_ASfjiiGHGEui81Qe6L7BSUHcH8qAsdharg1ruTa4i99BlFvqJJulnIn2s5agbdVZomRvqhl5GaSBnjgAseHwt1yjstAUH8D75elUScBzZ2LPvPc_p5F1Q_qNXVWBvArgq0zPAg2ihT93JeBOzSBHIixEzxlZZy4hReBhTR7zHpzCyHSBo_L_TuLW1EJ_yl1RHibs0z2jKBOUjMBCN7T6kNxEOxbqTAUv3qwYVXSI6q2n3d9fC0_82zNUFVI1zKPu-CLA3y7UtYo6t-9d99pPS3XCPEOs77uW7uNatlFASs48LsHn9EHc3gWkut_jkXx43jiIj7ryMjko9jz2TC-AKvecsnjvd7bUYOWHCNfLqqFooGh4izkAolxFre8opEZAqJrkPyYpmV_JF6OpWcPkflSRBjExyeJ6fQfEIW")}`;
                        await callGenericPopup(html, 2, null, {
                            title: __xT("Y5l29VBa8-kLXLtCsmUqX50aqUniwkwo4bdZ5B4l"),
                            okButton: __xT("VFLtip"),
                            cancelButton: null,
                            wide: true,
                            onOpen: (popup) => {
                                const dlg = popup.dlg;
                                const textarea = dlg.querySelector('#tm-log-textarea');
                                if (textarea)
                                    textarea.scrollTop = textarea.scrollHeight;
                                const copyBtn = dlg.querySelector('#tm-copy-logs-btn');
                                if (copyBtn) {
                                    copyBtn.addEventListener('click', async () => {
                                        const text = (window.__TM_TRACE_LOGS__ || []).join('\n\n');
                                        try {
                                            if (navigator.clipboard && navigator.clipboard.writeText) {
                                                await navigator.clipboard.writeText(text);
                                            }
                                            else {
                                                textarea.select();
                                                document.execCommand('copy');
                                            }
                                            if (typeof toastr !== 'undefined')
                                                toastr.success(__xT("czNi_tM36Flbpc-rFNQ8ZyCzUTprG5V7vTvuVkCBCIu"));
                                        }
                                        catch (err) {
                                            if (textarea) {
                                                textarea.select();
                                                document.execCommand('copy');
                                                if (typeof toastr !== 'undefined')
                                                    toastr.success(__xT("v6L0T6Yxn_OdSZGqB_Jht4ji"));
                                            }
                                        }
                                    });
                                }
                                const clearBtn = dlg.querySelector('#tm-clear-logs-btn');
                                if (clearBtn) {
                                    clearBtn.addEventListener('click', () => {
                                        window.__TM_TRACE_LOGS__ = [];
                                        try {
                                            sessionStorage.removeItem('TM_TRACE_LOGS');
                                        }
                                        catch (e) { }
                                        if (textarea)
                                            textarea.value = __xT("ueU-6M-vptE72a");
                                        if (typeof toastr !== 'undefined')
                                            toastr.info(__xT("ueU-6M-vptE72a"));
                                    });
                                }
                            }
                        });
                    }
                    const viewLogBtn = managerPanel.querySelector('#tm-view-log-btn');
                    if (viewLogBtn) {
                        viewLogBtn.addEventListener('click', () => openTraceLogModal());
                    }
                    window.openThemeManagerTraceLog = openTraceLogModal;
                }
                header.addEventListener('click', (e) => {
                    if (e.target.closest('#native-buttons-container'))
                        return;
                    if (e.target.closest('#tm-quick-manual-toggle-btn'))
                        return;
                    setCollapsed(!toggleIcon.classList.contains('collapsed'), true);
                });
                const quickManualToggleBtn = managerPanel.querySelector('#tm-quick-manual-toggle-btn');
                if (quickManualToggleBtn) {
                    quickManualToggleBtn.addEventListener('click', (e) => {
                        e.stopPropagation();
                        executeManualThemeToggle();
                    });
                }
                updateManualToggleBtnVisibility();
                let _searchDebounceTimer = null;
                searchBox.addEventListener('input', (e) => {
                    clearTimeout(_searchDebounceTimer);
                    _searchDebounceTimer = setTimeout(() => {
                        currentPage = 1;
                        filterThemeList(0);
                    }, 250);
                });
                listModeSelect.value = listMode;
                pageSizeSelect.value = String(pageSize);
                sortSelect.value = sortBy;
                pageSizeSelect.style.display = listMode === 'page' ? 'inline-block' : 'none';
                listModeSelect.addEventListener('change', (e) => {
                    listMode = e.target.value;
                    localStorage.setItem(LIST_MODE_KEY, listMode);
                    pageSizeSelect.style.display = listMode === 'page' ? 'inline-block' : 'none';
                    currentPage = 1;
                    buildThemeListLazy(0);
                });
                pageSizeSelect.addEventListener('change', (e) => {
                    pageSize = parseInt(e.target.value);
                    localStorage.setItem(PAGE_SIZE_KEY, String(pageSize));
                    currentPage = 1;
                    buildThemeListLazy(0);
                });
                sortSelect.addEventListener('change', (e) => {
                    sortBy = e.target.value;
                    localStorage.setItem(SORT_SELECT_KEY, sortBy);
                    currentPage = 1;
                    buildThemeListLazy(0);
                });
                const toggleUsageCountBtn = managerPanel.querySelector('#tm-toggle-usage-count-btn');
                if (toggleUsageCountBtn) {
                    toggleUsageCountBtn.classList.toggle('active', showUsageCount);
                    toggleUsageCountBtn.addEventListener('click', () => {
                        showUsageCount = !showUsageCount;
                        localStorage.setItem(SHOW_USAGE_COUNT_KEY, showUsageCount ? 'true' : 'false');
                        toggleUsageCountBtn.classList.toggle('active', showUsageCount);
                        themeItemMap.forEach((item, themeName) => {
                            const usageSpan = item.children[0].querySelector('.theme-usage-count');
                            if (usageSpan) {
                                if (showUsageCount && usageCount[themeName]) {
                                    usageSpan.textContent = usageCount[themeName];
                                    usageSpan.style.display = '';
                                }
                                else {
                                    usageSpan.style.display = 'none';
                                }
                            }
                        });
                    });
                }
                const toggleAvatarHelperBtn = managerPanel.querySelector('#tm-toggle-avatar-helper-btn');
                if (toggleAvatarHelperBtn) {
                    const updateAvatarHelperBtnIcon = (enabled) => {
                        const icon = toggleAvatarHelperBtn.querySelector('i');
                        if (icon) {
                            icon.className = enabled ? 'fa-solid fa-check' : 'fa-solid fa-xmark';
                        }
                        toggleAvatarHelperBtn.classList.toggle('active', enabled);
                    };
                    updateAvatarHelperBtnIcon(enableAvatarHelper);
                    toggleAvatarHelperBtn.addEventListener('click', () => {
                        enableAvatarHelper = !enableAvatarHelper;
                        localStorage.setItem(ENABLE_AVATAR_HELPER_KEY, String(enableAvatarHelper));
                        updateAvatarHelperBtnIcon(enableAvatarHelper);
                        document.dispatchEvent(new CustomEvent('themeManager:enableAvatarHelperChanged', { detail: enableAvatarHelper }));
                    });
                }
                const toggleColorTransferBtn = managerPanel.querySelector('#tm-toggle-color-transfer-btn');
                if (toggleColorTransferBtn) {
                    const updateColorTransferBtnIcon = (enabled) => {
                        const icon = toggleColorTransferBtn.querySelector('i');
                        if (icon) {
                            icon.className = enabled ? 'fa-solid fa-check' : 'fa-solid fa-xmark';
                        }
                        toggleColorTransferBtn.classList.toggle('active', enabled);
                    };
                    updateColorTransferBtnIcon(enableColorTransfer);
                    toggleColorTransferBtn.addEventListener('click', () => {
                        enableColorTransfer = !enableColorTransfer;
                        localStorage.setItem(ENABLE_COLOR_TRANSFER_KEY, String(enableColorTransfer));
                        updateColorTransferBtnIcon(enableColorTransfer);
                        toastr.info(`${__xT("j7oOAaSFYPVk7zgvFV_")}${enableColorTransfer ? __xT("oYhY5a") : __xT("VFLtip")}`);
                        themeItemMap.forEach((item) => {
                            const btn = item.querySelector('.color-transfer-btn');
                            if (btn)
                                btn.style.display = enableColorTransfer ? 'inline-flex' : 'none';
                        });
                    });
                }
                const toggleDayNightBindingBtn = managerPanel.querySelector('#tm-toggle-daynight-binding-btn');
                if (toggleDayNightBindingBtn) {
                    const updateDayNightBindingBtnIcon = (enabled) => {
                        const icon = toggleDayNightBindingBtn.querySelector('i');
                        if (icon) {
                            icon.className = enabled ? 'fa-solid fa-check' : 'fa-solid fa-xmark';
                        }
                        toggleDayNightBindingBtn.classList.toggle('active', enabled);
                    };
                    updateDayNightBindingBtnIcon(enableDayNightBinding);
                    toggleDayNightBindingBtn.addEventListener('click', () => {
                        enableDayNightBinding = !enableDayNightBinding;
                        localStorage.setItem(ENABLE_DAYNIGHT_BINDING_KEY, String(enableDayNightBinding));
                        updateDayNightBindingBtnIcon(enableDayNightBinding);
                        toastr.info(`${__xT("yMaoQwmG9q0gV7DAFV_")}${enableDayNightBinding ? __xT("mE6Kxp") : __xT("RfE6Vp")}`);
                        themeItemMap.forEach((item) => {
                            const btn = item.querySelector('.link-daynight-btn');
                            if (btn)
                                btn.style.display = enableDayNightBinding ? 'inline-flex' : 'none';
                        });
                    });
                }
                try {
                    const { initAvatarReplace } = await import(`${baseDir}modules/avatar-replace.js?v=${EXTENSION_VERSION}`);
                    const avatarReplaceModule = initAvatarReplace({
                        ENABLE_REPLACE_AVATAR_BTN_KEY,
                        toastr
                    });
                    removeReplaceImageButtons = avatarReplaceModule.removeReplaceImageButtons;
                    registerReplaceImageButtons = avatarReplaceModule.registerReplaceImageButtons;
                    avatarReplaceModule.initAvatarReplaceListeners();
                }
                catch (e) {
                    console.error(__xT("001_OCILPEG6X9J5CFda7lwsAO2ZuIL5T4jKB8YxcIFncIAIkkznkz98RrKEf2EMY_Dy-Ch_"), e);
                }
                const toggleReplaceAvatarBtn = managerPanel.querySelector('#tm-toggle-replace-avatar-btn');
                if (toggleReplaceAvatarBtn) {
                    const updateReplaceAvatarBtnIcon = (enabled) => {
                        const icon = toggleReplaceAvatarBtn.querySelector('i');
                        if (icon) {
                            icon.className = enabled ? 'fa-solid fa-check' : 'fa-solid fa-xmark';
                        }
                        toggleReplaceAvatarBtn.classList.toggle('active', enabled);
                    };
                    updateReplaceAvatarBtnIcon(enableReplaceAvatarBtn);
                    toggleReplaceAvatarBtn.addEventListener('click', () => {
                        enableReplaceAvatarBtn = !enableReplaceAvatarBtn;
                        localStorage.setItem(ENABLE_REPLACE_AVATAR_BTN_KEY, String(enableReplaceAvatarBtn));
                        updateReplaceAvatarBtnIcon(enableReplaceAvatarBtn);
                        toastr.info(`${__xT("4JlYOISl4i5FMW")}${enableReplaceAvatarBtn ? __xT("mE6Kxp") : __xT("RfE6Vp")}`);
                        if (enableReplaceAvatarBtn) {
                            registerReplaceImageButtons();
                        }
                        else {
                            removeReplaceImageButtons();
                        }
                        document.dispatchEvent(new CustomEvent('themeManager:enableReplaceAvatarBtnChanged', { detail: enableReplaceAvatarBtn }));
                    });
                }
                let openColorTransferModal = () => { };
                let closeColorTransferModal = () => { };
                let transferThemeColors = () => { };
                let extractThemeBaseName = () => '';
                let getSmartRecommendedThemes = () => [];
                try {
                    const { initColorTransfer } = await import(`${baseDir}modules/color-transfer.js?v=${EXTENSION_VERSION}`);
                    const colorModule = initColorTransfer({
                        getAllParsedThemes: () => allParsedThemes,
                        allThemeObjectsMap,
                        loadThemeTags,
                        saveTheme,
                        getAllThemesFromAPI,
                        originalSelect,
                        applyThemeDirect,
                        showLoader,
                        hideLoader
                    });
                    openColorTransferModal = colorModule.openColorTransferModal;
                    closeColorTransferModal = colorModule.closeColorTransferModal;
                    transferThemeColors = colorModule.transferThemeColors;
                    extractThemeBaseName = colorModule.extractThemeBaseName;
                    getSmartRecommendedThemes = colorModule.getSmartRecommendedThemes;
                }
                catch (e) {
                    console.error(__xT("001_OCILPEG6X9J5CFda7lwsAO2ZuIL5T4jKB8YxcIBHRx24Ubq3JI98RrKEf2EMY_Dy-Ch_"), e);
                }
                const scrollToThemeListTop = () => {
                    if (contentWrapper) {
                        contentWrapper.scrollTop = 0;
                    }
                    const themeListEl = contentWrapper ? contentWrapper.querySelector('.theme-list') : null;
                    const targetEl = themeListEl || contentWrapper;
                    if (targetEl) {
                        targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }
                };
                firstPageBtns.forEach(btn => {
                    btn.addEventListener('click', () => {
                        if (currentPage > 1) {
                            currentPage = 1;
                            buildThemeListLazy(0);
                            scrollToThemeListTop();
                        }
                    });
                });
                prevPageBtns.forEach(btn => {
                    btn.addEventListener('click', () => {
                        if (currentPage > 1) {
                            currentPage--;
                            buildThemeListLazy(0);
                            scrollToThemeListTop();
                        }
                    });
                });
                nextPageBtns.forEach(btn => {
                    btn.addEventListener('click', () => {
                        const totalPages = Math.ceil(filteredThemes.length / perPage());
                        if (currentPage < totalPages) {
                            currentPage++;
                            buildThemeListLazy(0);
                            scrollToThemeListTop();
                        }
                    });
                });
                lastPageBtns.forEach(btn => {
                    btn.addEventListener('click', () => {
                        const totalPages = Math.ceil(filteredThemes.length / perPage());
                        if (currentPage < totalPages) {
                            currentPage = totalPages;
                            buildThemeListLazy(0);
                            scrollToThemeListTop();
                        }
                    });
                });
                pageInputs.forEach(input => {
                    input.addEventListener('keydown', (e) => {
                        if (e.key === 'Enter') {
                            let targetPage = parseInt(e.target.value);
                            const totalPages = Math.ceil(filteredThemes.length / perPage()) || 1;
                            if (isNaN(targetPage)) {
                                e.target.value = String(currentPage);
                                return;
                            }
                            if (targetPage < 1)
                                targetPage = 1;
                            if (targetPage > totalPages)
                                targetPage = totalPages;
                            if (targetPage !== currentPage) {
                                currentPage = targetPage;
                                buildThemeListLazy(0);
                                scrollToThemeListTop();
                            }
                        }
                    });
                    input.addEventListener('blur', (e) => {
                        let targetPage = parseInt(e.target.value);
                        const totalPages = Math.ceil(filteredThemes.length / perPage()) || 1;
                        if (isNaN(targetPage)) {
                            e.target.value = String(currentPage);
                            return;
                        }
                        if (targetPage < 1)
                            targetPage = 1;
                        if (targetPage > totalPages)
                            targetPage = totalPages;
                        if (targetPage !== currentPage) {
                            currentPage = targetPage;
                            buildThemeListLazy(0);
                            scrollToThemeListTop();
                        }
                        else {
                            e.target.value = String(currentPage);
                        }
                    });
                });
                batchEditBtn.addEventListener('click', () => {
                    if (peek)
                        locateTheme(null);
                    isBatchEditMode = !isBatchEditMode;
                    managerPanel.classList.toggle('batch-edit-mode', isBatchEditMode);
                    batchActionsBar.style.display = isBatchEditMode ? 'flex' : 'none';
                    batchEditBtn.classList.toggle('selected', isBatchEditMode);
                    batchEditBtn.textContent = isBatchEditMode ? __xT("ofDKfp") : __xT("6uxaDW");
                    batchEditBtn.setAttribute('aria-pressed', String(isBatchEditMode));
                    if (!isBatchEditMode) {
                        selectedForBatch.clear();
                        lastClickedThemeName = null;
                        managerPanel.querySelectorAll('.selected-for-batch').forEach(item => item.classList.remove('selected-for-batch'));
                    }
                });
                function showMoreActions(open) {
                    moreActionsContainer.classList.toggle('collapsed', !open);
                    moreActionsContainer.inert = !open;
                    toggleMoreActionsBtn.setAttribute('aria-expanded', String(open));
                    toggleMoreActionsBtn.title = open ? __xT("FkFPuvn0ETm2WAzp") : __xT("MtKdy5n0ETm2WAzp");
                }
                showMoreActions(localStorage.getItem(BATCH_EDIT_COLLAPSED_KEY) === 'false');
                toggleMoreActionsBtn.addEventListener('click', () => {
                    const open = moreActionsContainer.classList.contains('collapsed');
                    showMoreActions(open);
                    localStorage.setItem(BATCH_EDIT_COLLAPSED_KEY, String(!open));
                });
                let showImportTagSelectionPopup = () => { };
                let handleBatchThemeImport = () => { };
                try {
                    const { initThemeImport } = await import(`${baseDir}modules/theme-import.js?v=${EXTENSION_VERSION}`);
                    const themeImportModule = initThemeImport({
                        loadThemeTags,
                        saveThemeTags,
                        isSubtagsEnabled,
                        getActiveTagFilters: () => activeTagFilters,
                        escapeHtml,
                        callGenericPopup,
                        toastr,
                        fileInput,
                        showLoader,
                        hideLoader,
                        importThemes,
                        openCustomImportModal: (backup) => openCustomImportModal(backup)
                    });
                    showImportTagSelectionPopup = themeImportModule.showImportTagSelectionPopup;
                    handleBatchThemeImport = themeImportModule.handleBatchThemeImport;
                }
                catch (e) {
                    console.error(__xT("001_OCILPEG6X9J5CFda7lwsAO2ZuIL5T4jKB8YxcIFQ8C_OktXciw98RrKEf2EMY_Dy-Ch_"), e);
                }
                fileInput.addEventListener('change', async (event) => {
                    const files = event.target.files;
                    try {
                        await handleBatchThemeImport(files);
                    }
                    finally {
                        event.target.value = '';
                    }
                });
                batchImportBtn.addEventListener('click', () => {
                    fileInput.click();
                });
                if (managerPanel) {
                    let dragCounter = 0;
                    managerPanel.addEventListener('dragenter', (e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        dragCounter++;
                        managerPanel.classList.add('tm-drop-active');
                    });
                    managerPanel.addEventListener('dragover', (e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        if (!managerPanel.classList.contains('tm-drop-active')) {
                            managerPanel.classList.add('tm-drop-active');
                        }
                    });
                    managerPanel.addEventListener('dragleave', (e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        dragCounter--;
                        if (dragCounter <= 0) {
                            dragCounter = 0;
                            managerPanel.classList.remove('tm-drop-active');
                        }
                    });
                    managerPanel.addEventListener('drop', async (e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        dragCounter = 0;
                        managerPanel.classList.remove('tm-drop-active');
                        const droppedFiles = e.dataTransfer?.files;
                        if (droppedFiles && droppedFiles.length > 0) {
                            await handleBatchThemeImport(droppedFiles);
                        }
                    });
                }
                document.querySelector('#batch-add-tag-btn').addEventListener('click', () => {
                    if (selectedForBatch.size === 0) {
                        toastr.info(__xT("Y9l-y3C-nOrPzJYuh7LF63lDsHNNEa"));
                        return;
                    }
                    openTagAssignmentPopup(Array.from(selectedForBatch));
                });
                document.querySelector('#batch-remove-tag-btn').addEventListener('click', () => {
                    if (selectedForBatch.size === 0) {
                        toastr.info(__xT("Y9l-y3C-nOrPzJYuh7LF63lDsHNNEa"));
                        return;
                    }
                    openTagRemovalPopup(Array.from(selectedForBatch));
                });
                document.querySelector('#batch-rename-btn')?.addEventListener('click', () => {
                    if (selectedForBatch.size === 0) {
                        toastr.info(__xT("Y9l-y3C-nOrPzJYuh7LF63lDsHNNEa"));
                        return;
                    }
                    openBatchRenamePopup(Array.from(selectedForBatch));
                });
                manageTagsBtn.addEventListener('click', () => {
                    openManageTagsPopup();
                });
                let aiGroupModule = null;
                try {
                    const { initAiGroup } = await import(`${baseDir}modules/ai-group.js?v=${EXTENSION_VERSION}`);
                    aiGroupModule = initAiGroup({
                        loadThemeTags,
                        saveThemeTags,
                        getAllParsedThemes: () => allParsedThemes,
                        getSelectedForBatch: () => selectedForBatch,
                        getFilteredThemes: () => (typeof filteredThemes !== 'undefined' ? filteredThemes : allParsedThemes),
                        findThemeObject,
                        getCachedThemes,
                        callGenericPopup,
                        toastr,
                        escapeHtml,
                        showLoader,
                        hideLoader,
                        closePopup,
                        getAdaptivePopoverBg,
                        limitConcurrency,
                        softRefreshUI: (names) => softRefreshUI(names)
                    });
                }
                catch (e) {
                    console.error(__xT("py46zjWb_22r_3sDkrqkaaB59psHgSVRuEZMt824n7D6zRYijDQ5Ds5b6nUiiDyhI0PP0wSyGMT0SUMp"), e);
                }
                try {
                    const { initAutoGroup, AUTO_GROUP_STOPWORDS, isTextMatchingCompositeSearch, sanitizeThemeTitle } = await import(`${baseDir}modules/auto-group.js?v=${EXTENSION_VERSION}`);
                    const autoGroupModule = initAutoGroup({
                        loadThemeTags,
                        saveThemeTags,
                        sanitizeSubtagThemeAssociations,
                        getValidInstalledThemeNames,
                        invalidateValidThemeNamesCache,
                        getAllParsedThemes: () => allParsedThemes,
                        getSelectedForBatch: () => selectedForBatch,
                        getFilteredThemes: () => (typeof filteredThemes !== 'undefined' ? filteredThemes : allParsedThemes),
                        getActiveTagAncestryPath: () => (typeof activeTagAncestryPath !== 'undefined' ? activeTagAncestryPath : []),
                        getAllDescendantTagIds: (id, tags) => getAllDescendantTagIds(id, tags),
                        getTagsForTheme: (tName, tags) => getTagsForTheme(tName, tags),
                        softRefreshUI: (names) => softRefreshUI(names),
                        renderTagsUI: () => renderTagsUI(),
                        updateActiveState: () => updateActiveState(),
                        callGenericPopup,
                        closePopup,
                        confirmAction,
                        toastr,
                        escapeHtml,
                        showLoader,
                        hideLoader,
                        getAiGroupModule: () => aiGroupModule,
                        getAdaptivePopoverBg
                    });
                    applyKeywordMappings = autoGroupModule.applyKeywordMappings;
                    openAutoGroupWizard = autoGroupModule.openAutoGroupWizard;
                    openAutoGroupBatchMatrix = autoGroupModule.openAutoGroupBatchMatrix;
                    runAutoGroupReviewStep = autoGroupModule.runAutoGroupReviewStep;
                    extractCandidateThemeGroups = autoGroupModule.extractCandidateThemeGroups;
                }
                catch (e) {
                    console.error(__xT("001_OCILPEG6X9J5CFda7lwsAO2ZuIL5T4jKB8YxcIkxYrWzcuopNI98RrKEf2EMY_Dy-Ch_"), e);
                }
                let openTagKeywordsModal = () => { };
                let openManageTagsPopup = () => { };
                let openTagAssignmentPopup = () => { };
                let openTagRemovalPopup = () => { };
                try {
                    const { initTagUI } = await import(`${baseDir}modules/tag-ui.js?v=${EXTENSION_VERSION}`);
                    const tagUiModule = initTagUI({
                        loadThemeTags,
                        saveThemeTags,
                        reorderTags,
                        isSubtagsEnabled,
                        getValidInstalledThemeNames,
                        escapeHtml,
                        getAdaptivePopoverBg,
                        softRefreshUI: (names) => softRefreshUI(names),
                        applyKeywordMappings: () => applyKeywordMappings(),
                        openAutoGroupWizard: () => openAutoGroupWizard(),
                        callGenericPopup,
                        toastr,
                        ENABLE_SUBTAGS_KEY,
                        getIsBatchEditMode: () => isBatchEditMode,
                        getSelectedForBatch: () => selectedForBatch,
                        resetBatchSelection: () => {
                            selectedForBatch.clear();
                            lastClickedThemeName = null;
                        }
                    });
                    openTagKeywordsModal = tagUiModule.openTagKeywordsModal;
                    openManageTagsPopup = tagUiModule.openManageTagsPopup;
                    openTagAssignmentPopup = tagUiModule.openTagAssignmentPopup;
                    openTagRemovalPopup = tagUiModule.openTagRemovalPopup;
                }
                catch (e) {
                    console.error(__xT("001_OCILPEG6X9J5CFda7lwsAO2ZuIL5T4jKB8YxcIFDXsRfjwOEeQ98RrKEf2EMY_Dy-Ch_"), e);
                }
                document.querySelector('#batch-delete-btn').addEventListener('click', performBatchDelete);
                const batchSelectAllBtn = managerPanel.querySelector('#batch-select-all-btn');
                if (batchSelectAllBtn) {
                    batchSelectAllBtn.addEventListener('click', () => {
                        if (!filteredThemes.length)
                            return toastr.info(__xT("oQvrdGda_8APKiEWswNDu725kaayiFH82_jbBa"));
                        for (const { value } of filteredThemes)
                            selectedForBatch.add(value);
                        refreshSelection();
                        toastr.info(__xT("v6aihaXTR8mdjiqtnK0wnN0t") + filteredThemes.length + __xT("IaqYz80bYjzIn_lEh0p") + selectedForBatch.size + __xT("R6d6hRUL"));
                    });
                }
                const batchSelectRangeBtn = managerPanel.querySelector('#batch-select-range-btn');
                if (batchSelectRangeBtn) {
                    batchSelectRangeBtn.addEventListener('click', () => {
                        const selectedIndices = [];
                        filteredThemes.forEach(({ value }, i) => { if (selectedForBatch.has(value))
                            selectedIndices.push(i); });
                        if (selectedIndices.length < 2) {
                            toastr.info(__xT("ijH1iBqz9FqBnbRQ4tv3QMWbUZSFHJTA48krmhBSL2xSqSgI3hNLaxfYYXfQaK0HhLpYYfuT9zey4vDJe0SZSa"));
                            return;
                        }
                        const start = selectedIndices[0];
                        const end = selectedIndices[selectedIndices.length - 1];
                        for (let i = start; i <= end; i++)
                            selectedForBatch.add(filteredThemes[i].value);
                        refreshSelection();
                        toastr.info(`${__xT("g9z0Ieg1uN9CjcIxj8pNlY-r6Xn4AAAT_Xb")}${end - start + 1}${__xT("lL8n4LAcmkyYBb")}`);
                    });
                }
                const batchInvertSelectBtn = managerPanel.querySelector('#batch-invert-select-btn');
                if (batchInvertSelectBtn) {
                    batchInvertSelectBtn.addEventListener('click', () => {
                        for (const { value } of filteredThemes) {
                            if (selectedForBatch.has(value))
                                selectedForBatch.delete(value);
                            else
                                selectedForBatch.add(value);
                        }
                        refreshSelection();
                        toastr.info(`${__xT("Ww1TPJ-QKfwrMvn2wefM4q3odkprOa")}${selectedForBatch.size}${__xT("R6d6hRUL")}`);
                    });
                }
                function refreshSelection() {
                    themeItemMap.forEach((el, name) => el.classList.toggle('selected-for-batch', selectedForBatch.has(name)));
                }
                contentWrapper.addEventListener('keydown', event => {
                    if (event.target.matches('.theme-item-name-text') && ['Enter', ' '].includes(event.key)) {
                        event.preventDefault();
                        if (!event.repeat)
                            event.target.click();
                    }
                });
                contentWrapper.addEventListener('click', async (event) => {
                    const target = event.target;
                    const button = target.closest('button');
                    if (!button && preventNextClick) {
                        preventNextClick = false;
                        return;
                    }
                    preventNextClick = false;
                    const themeItem = target.closest('.theme-item');
                    if (!themeItem)
                        return;
                    const themeName = themeItem.dataset.value;
                    if (isBatchEditMode) {
                        if (event.shiftKey && lastClickedThemeName) {
                            const items = Array.from(contentWrapper.querySelectorAll('.theme-item')).filter(item => item.style.display !== 'none');
                            const lastIdx = items.findIndex(item => item.dataset.value === lastClickedThemeName);
                            const currentIdx = items.findIndex(item => item.dataset.value === themeName);
                            if (lastIdx !== -1 && currentIdx !== -1) {
                                const start = Math.min(lastIdx, currentIdx);
                                const end = Math.max(lastIdx, currentIdx);
                                const shouldSelect = !selectedForBatch.has(themeName);
                                for (let i = start; i <= end; i++) {
                                    const item = items[i];
                                    const val = item.dataset.value;
                                    if (shouldSelect) {
                                        selectedForBatch.add(val);
                                        item.classList.add('selected-for-batch');
                                    }
                                    else {
                                        selectedForBatch.delete(val);
                                        item.classList.remove('selected-for-batch');
                                    }
                                }
                            }
                        }
                        else {
                            if (selectedForBatch.has(themeName)) {
                                selectedForBatch.delete(themeName);
                                themeItem.classList.remove('selected-for-batch');
                            }
                            else {
                                selectedForBatch.add(themeName);
                                themeItem.classList.add('selected-for-batch');
                            }
                        }
                        lastClickedThemeName = themeName;
                    }
                    else {
                        if (button && button.classList.contains('set-tag-btn')) {
                            openTagAssignmentPopup(themeName);
                            return;
                        }
                        if (button?.classList.contains('link-bg-btn')) {
                            browser.background(themeName);
                            return;
                        }
                        if (button?.classList.contains('tm-preview-button')) {
                            browser.preview(themeName);
                            return;
                        }
                        if (button && button.classList.contains('link-daynight-btn')) {
                            openDayNightPairModal(themeName);
                            return;
                        }
                        if (button?.classList.contains('favorite-btn')) {
                            toggleFavorite(themeName);
                            return;
                        }
                        if (button && button.classList.contains('color-transfer-btn')) {
                            openColorTransferModal(themeName);
                            return;
                        }
                        else if (button && button.classList.contains('rename-btn')) {
                            const input = await promptAction(__xT("Cxhm1s9FFnIEVwIr8BC"), themeName);
                            const to = input?.trim();
                            if (to && to !== themeName)
                                await runChanges([{ from: themeName, to }]);
                        }
                        else if (button && button.classList.contains('delete-btn')) {
                            if (await confirmAction(__xT("-RXVT3rGNFhlNyFRndh-0W") + themeName + __xT("8BgWzYmF"))) {
                                await runChanges([{ from: themeName, to: null }]);
                            }
                        }
                        else if (!button && target.closest('.theme-item-name-text')) {
                            applyThemeDirect(themeName);
                            updateActiveState();
                        }
                    }
                });
                contentWrapper.addEventListener('touchstart', (event) => {
                    if (!isBatchEditMode)
                        return;
                    preventNextClick = false;
                    const themeItem = event.target.closest('.theme-item');
                    if (!themeItem)
                        return;
                    const themeName = themeItem.dataset.value;
                    const touch = event.touches[0];
                    touchStartX = touch.clientX;
                    touchStartY = touch.clientY;
                    if (touchTimer)
                        clearTimeout(touchTimer);
                    touchTimer = setTimeout(() => {
                        preventNextClick = true;
                        touchTimer = null;
                        if (navigator.vibrate) {
                            navigator.vibrate(50);
                        }
                        if (lastClickedThemeName && lastClickedThemeName !== themeName) {
                            const items = Array.from(contentWrapper.querySelectorAll('.theme-item')).filter(item => item.style.display !== 'none');
                            const lastIdx = items.findIndex(item => item.dataset.value === lastClickedThemeName);
                            const currentIdx = items.findIndex(item => item.dataset.value === themeName);
                            if (lastIdx !== -1 && currentIdx !== -1) {
                                const start = Math.min(lastIdx, currentIdx);
                                const end = Math.max(lastIdx, currentIdx);
                                const shouldSelect = !selectedForBatch.has(themeName);
                                for (let i = start; i <= end; i++) {
                                    const item = items[i];
                                    const val = item.dataset.value;
                                    if (shouldSelect) {
                                        selectedForBatch.add(val);
                                        item.classList.add('selected-for-batch');
                                    }
                                    else {
                                        selectedForBatch.delete(val);
                                        item.classList.remove('selected-for-batch');
                                    }
                                }
                            }
                        }
                        else {
                            if (selectedForBatch.has(themeName)) {
                                selectedForBatch.delete(themeName);
                                themeItem.classList.remove('selected-for-batch');
                            }
                            else {
                                selectedForBatch.add(themeName);
                                themeItem.classList.add('selected-for-batch');
                            }
                        }
                        lastClickedThemeName = themeName;
                    }, 500);
                }, { passive: true });
                contentWrapper.addEventListener('touchmove', (event) => {
                    if (touchTimer) {
                        const touch = event.touches[0];
                        const deltaX = touch.clientX - touchStartX;
                        const deltaY = touch.clientY - touchStartY;
                        if (Math.sqrt(deltaX * deltaX + deltaY * deltaY) > 10) {
                            clearTimeout(touchTimer);
                            touchTimer = null;
                        }
                    }
                }, { passive: true });
                contentWrapper.addEventListener('touchend', () => {
                    if (touchTimer) {
                        clearTimeout(touchTimer);
                        touchTimer = null;
                    }
                });
                contentWrapper.addEventListener('touchcancel', () => {
                    if (touchTimer) {
                        clearTimeout(touchTimer);
                        touchTimer = null;
                    }
                });
                originalSelect.addEventListener('change', (event) => {
                    const newThemeName = event.target.value;
                    if (!newThemeName)
                        return;
                    const switching = (typeof isSwitchingTheme === 'function') ? isSwitchingTheme() : false;
                    log('[TM-TRACE] [SELECT-CHANGE]', newThemeName, switching);
                    if (!switching) {
                        localStorage.setItem('themeManager_lastActiveTheme', newThemeName);
                        scheduleBackground(newThemeName, 0);
                        document.dispatchEvent(new CustomEvent('themeManager:themeChanged', {
                            detail: { themeName: newThemeName, themeObj: structuredClone(findThemeObject(newThemeName)) }
                        }));
                    }
                    updateActiveState();
                });
                document.addEventListener('themeManager:themeChanged', (event) => {
                    const themeName = event.detail?.themeName;
                    if (!themeName)
                        return;
                    usageCount[themeName] = (usageCount[themeName] || 0) + 1;
                    localStorage.setItem(USAGE_COUNT_KEY, JSON.stringify(usageCount));
                    if (showUsageCount) {
                        const item = themeItemMap.get(themeName);
                        if (item) {
                            const usageSpan = item.children[0]?.querySelector('.theme-usage-count');
                            if (usageSpan) {
                                usageSpan.textContent = usageCount[themeName];
                                usageSpan.style.display = '';
                            }
                        }
                    }
                });
                const observer = new MutationObserver((mutations) => {
                    if (_suspendObserver)
                        return;
                    if (repairNativeThemeBindings && mutations.some(m => m.removedNodes.length))
                        void repairNativeThemeBindings(true);
                    syncStKnownThemes();
                    invalidateThemesCache();
                    const added = mutations.reduce((acc, m) => acc + m.addedNodes.length, 0);
                    const removed = mutations.reduce((acc, m) => acc + m.removedNodes.length, 0);
                    log(`[TM-TRACE] [MUTATION-OBSERVER] childList: +${added} -${removed}, select.value="${originalSelect.value}"`);
                    debouncedBuildThemeUI(300);
                });
                observer.observe(originalSelect, { childList: true });
                const bgMenuContent = document.getElementById('bg_menu_content');
                const bgCustomContent = document.getElementById('bg_custom_content');
                const bgObserverCallback = async (e) => {
                    if (!isBindingMode)
                        return;
                    const isRecentActivation = Date.now() - _bindingStartTime < 800;
                    const isWithinBackgroundArea = Boolean(e.target.closest('#Backgrounds, #backgrounds-drawer-toggle, #logo_block, .bg_folder_tile, #bg_back_to_folders, #bg_tabs, .ui-tabs-nav, .bg_example, [bgfile]'));
                    if (!isWithinBackgroundArea) {
                        if (!isRecentActivation && e.target.closest('#rm_print_characters_block, #send_textarea, #right-nav-panel, #sheld')) {
                            log(__xT("sviC0dxQPRNa633ZAvqddi3lveQGXUdkzQQY38tmpddCmWgcsTmRzX5yw413cBPMrMWg5Ay7NFJexqynCwx-eAzCDu65Vq4TZ0C"));
                            isBindingMode = false;
                            themeNameToBind = null;
                            if (_bindingTimeout)
                                clearTimeout(_bindingTimeout);
                        }
                        return;
                    }
                    if (e.target.closest('.bg_folder_tile, #bg_back_to_folders, .ui-tabs-anchor, .jg-button, .mobile-only-menu-toggle')) {
                        return;
                    }
                    if (e.target.closest('#Backgrounds.bg-selection-mode, #bg_tabs.tm-bg-batch-mode, .tm-bg-batch-checkbox'))
                        return;
                    const bgElement = e.target.closest('.bg_example, [bgfile], [data-bgfile]');
                    if (!bgElement) {
                        return;
                    }
                    if (bgElement.closest('#bg_custom_content') || bgElement.getAttribute('custom') === 'true') {
                        e.preventDefault();
                        e.stopPropagation();
                        toastr.info(__xT("3hBIVA8kMyvRE96qIniDHQ1q8PPHhByXp2adIH-rVgXExw8zKkNPyi8kwAB7ZOzLg9_INR4m"));
                        return;
                    }
                    e.preventDefault();
                    e.stopPropagation();
                    if (_bindingTimeout) {
                        clearTimeout(_bindingTimeout);
                        _bindingTimeout = null;
                    }
                    const bgFileName = bgElement.getAttribute('bgfile')
                        || bgElement.dataset?.bgfile
                        || bgElement.getAttribute('data-bgfile')
                        || (typeof $ !== 'undefined' ? $(bgElement).attr('bgfile') : null)
                        || bgElement.querySelector('[bgfile]')?.getAttribute('bgfile');
                    if (!bgFileName) {
                        console.warn(__xT("N3FyYw2cdXZYs_y6AMi5ZuzXEaraj0lyGh54Hoptk90pg0xcAZlAXNpTBIT1WmpvsbSSsY2F_odY9zNZoM6o-9WbZy9"), bgElement);
                        return;
                    }
                    const currentThemeToBind = themeNameToBind;
                    if (!currentThemeToBind) {
                        console.warn(__xT("Og_FNsUGGEZtwOpW_5y8uHKkfqxxMWOgtSW45Qb2PMC-g9c2UW3tZVjuBvUZVDITL4TZhRwMd6gokYlAfhZVtdNng0ochl4E6itJlkAW"));
                        isBindingMode = false;
                        return;
                    }
                    if (!allThemeObjectsMap.has(currentThemeToBind)) {
                        isBindingMode = false;
                        themeNameToBind = null;
                        return toastr.info(__xT("CQLbyaQ8tuOleYNUN_B3iyxYIvxTmtWDjwkGaM8NCjb"));
                    }
                    try {
                        localStorage.setItem(THEME_BACKGROUND_BINDINGS_KEY, JSON.stringify({ ...themeBackgroundBindings, [currentThemeToBind]: bgFileName }));
                        themeBackgroundBindings[currentThemeToBind] = bgFileName;
                    }
                    catch {
                        isBindingMode = false;
                        themeNameToBind = null;
                        return toastr.error(__xT("JTQfbBVEyQn7CtTuiWwZuT-UgbO6zA691MXbBa"));
                    }
                    isBindingMode = false;
                    themeNameToBind = null;
                    if (currentThemeToBind === originalSelect?.value) {
                        applyBackgroundDirectly(bgFileName);
                    }
                    const themeItem = themeItemMap.get(currentThemeToBind);
                    if (themeItem) {
                        const linkBtn = themeItem.querySelector('.link-bg-btn');
                        if (linkBtn) {
                            linkBtn.classList.add('linked');
                            const icon = linkBtn.querySelector('i');
                            if (icon) {
                                icon.className = 'fa-solid fa-link';
                            }
                            linkBtn.title = __xT("VCP1izqQYzrgObDGtf04Ky0t") + bgFileName;
                        }
                    }
                    browser.update();
                    if (browser.gallery || browser.filtered || searchBox.value)
                        filterThemeList();
                    setTimeout(() => {
                        const bgDrawer = document.querySelector('#Backgrounds');
                        if (bgDrawer && !bgDrawer.classList.contains('closedDrawer')) {
                            const bgToggleButton = document.querySelector('#backgrounds-drawer-toggle') || document.querySelector('#logo_block .drawer-toggle');
                            if (bgToggleButton) {
                                bgToggleButton.click();
                            }
                        }
                        setTimeout(() => {
                            const userSettingsPanel = document.querySelector('#user-settings-block');
                            if (userSettingsPanel && userSettingsPanel.classList.contains('closedDrawer')) {
                                const settingsToggleButton = document.querySelector('#user-settings-button .drawer-toggle') || document.querySelector('#user-settings-button');
                                if (settingsToggleButton) {
                                    settingsToggleButton.click();
                                }
                            }
                        }, 120);
                    }, 150);
                };
                document.addEventListener('click', bgObserverCallback, true);
                window.addEventListener('keydown', (e) => {
                    if (e.key === 'Escape' && isBindingMode && !e.target.closest?.('dialog')) {
                        isBindingMode = false;
                        themeNameToBind = null;
                        if (_bindingTimeout)
                            clearTimeout(_bindingTimeout);
                    }
                }, true);
                let getThemeForTarget = null;
                let applyBoundThemeForCharacter = null;
                let getAvatarFilename = null;
                try {
                    const baseDir = import.meta.url.substring(0, import.meta.url.lastIndexOf('/') + 1);
                    const { initCharacterBinding } = await import(`${baseDir}modules/character-binding.js?v=${EXTENSION_VERSION}`);
                    const cbModule = initCharacterBinding({
                        CHARACTER_THEME_BINDINGS_KEY,
                        hasNativeLock,
                        allParsedThemes,
                        getAllParsedThemes: () => allParsedThemes,
                        stKnownThemes,
                        applyThemeDirect,
                        updateActiveState,
                        escapeHtml
                    });
                    getThemeForTarget = cbModule.getThemeForTarget;
                    applyBoundThemeForCharacter = cbModule.applyBoundThemeForCharacter;
                    getAvatarFilename = cbModule.getAvatarFilename;
                }
                catch (e) {
                    console.error(__xT("001_OCILPEG6X9J5CFda7lwsAO2ZuIL5T4jKB8YxcIBpDH1-9grFLz98RrKEf2EMY_Dy-Ch_"), e);
                }
                let autoModule = null;
                try {
                    const baseDir = import.meta.url.substring(0, import.meta.url.lastIndexOf('/') + 1);
                    const { initAutoTheme } = await import(`${baseDir}modules/auto-theme.js?v=${EXTENSION_VERSION}`);
                    autoModule = initAutoTheme({
                        hasNativeLock,
                        initialSettings: autoThemeSettings,
                        initialState: earlyAutoState,
                        AUTO_THEME_KEY,
                        THEME_DAY_NIGHT_PAIRS_KEY,
                        managerPanel,
                        originalSelect,
                        allParsedThemes,
                        getAllParsedThemes: () => allParsedThemes,
                        themeItemMap,
                        getThemeForTarget,
                        applyThemeDirect,
                        applyBackgroundDirectly,
                        themeBackgroundBindings,
                        escapeHtml
                    });
                    executeManualThemeToggle = autoModule.executeManualThemeToggle;
                    updateThemeItemDayNightState = autoModule.updateThemeItemDayNightState;
                    openDayNightPairModal = autoModule.openDayNightPairModal;
                    applyAutoThemeLoop = autoModule.applyAutoThemeLoop;
                    updateManualToggleBtnVisibility = autoModule.updateManualToggleBtnVisibility;
                    getPairForTheme = autoModule.getPairForTheme;
                    saveThemeDayNightPairs = autoModule.saveThemeDayNightPairs;
                    loadThemeDayNightPairs = autoModule.loadThemeDayNightPairs;
                }
                catch (e) {
                    console.error(__xT("Kjg6Ebe4N6h7AcL5FdrqvrqmEel4QXMQ_f3fblo5FkzuBOURTOGq5DNtKJ73waI2k9gctSTLYw6F1a"), e);
                }
                async function initBackgroundEnhancements() {
                    try {
                        const baseDir = import.meta.url.substring(0, import.meta.url.lastIndexOf('/') + 1);
                        const { initBackgroundEnhancements: initBg } = await import(`${baseDir}modules/background-batch.js?v=${EXTENSION_VERSION}`);
                        if (typeof initBg === 'function') {
                            initBg({ getRequestHeaders, showLoader, hideLoader, limitConcurrency, getBgModule, showRefreshNotification });
                        }
                    }
                    catch (e) {
                        console.error(__xT("Kjg6Ebe4N6h7AcL5FdrqvrqmEel4QXMQ_f3fblo5FkNMQC80Jl4010W1ay1Ij3ledeFoTSTLYw6F1a"), e);
                    }
                }
                const isInitiallyCollapsed = localStorage.getItem(COLLAPSE_KEY) !== 'false';
                setCollapsed(isInitiallyCollapsed, false);
                if (eventSource && eventTypes) {
                    console.log(`[Theme Manager Debug] Event source & event types found. Registering listeners.`);
                    const onChatChangedHandler = () => {
                        cancelBackground();
                        const pu = typeof getPowerUser === 'function' ? getPowerUser() : null;
                        const lastActive = localStorage.getItem('themeManager_lastActiveTheme');
                        log(`[TM-TRACE] [CHAT_CHANGED] fired. select.value="${originalSelect?.value}", pu.theme="${pu?.theme}", lastActive="${lastActive}"`);
                        if (!useNativeContextThemeSync && lastActive && (stKnownThemes?.has(lastActive) || allThemeObjectsMap?.has(lastActive))) {
                            const isMismatch = (originalSelect && originalSelect.value !== lastActive) || (pu && pu.theme !== lastActive);
                            if (isMismatch) {
                                log(`${__xT("mfHlaiD-SaJluFpiMQbryj_iwgUAKrUF_sCFZ2WYalGFqelcttRMatwIVuBzxf_g4SIU_ILMgLu0i9yRx31ShKmenGvpjdgYiZc7U03FbRgD1wjh9B5Sx6xi8drzAEmHcLdgr0KEHGWaQOzeO54k1oiQ6tftvwZiUXle-b")}${originalSelect?.value}", pu="${pu?.theme}${__xT("O1ZsXm2g5XBgiYqRJDcgw95Sw58jdGrt_Eb")}${lastActive}"`);
                                applyThemeDirect(lastActive);
                            }
                        }
                        if (useNativeContextThemeSync)
                            updateActiveState();
                        const currentTheme = originalSelect?.value || pu?.theme || lastActive || '';
                        scheduleBackground(currentTheme, 300);
                        const ctx = SillyTavern.getContext();
                        if (!ctx.groupId)
                            applyBoundThemeForCharacter?.(ctx.characters?.[ctx.characterId]?.avatar);
                    };
                    if (eventTypes.CHAT_CHANGED)
                        eventSource.on(eventTypes.CHAT_CHANGED, onChatChangedHandler);
                }
                else {
                    console.warn(`[Theme Manager Debug] eventSource or eventTypes not found!`);
                }
                try {
                    const { characters, characterId } = SillyTavern.getContext() || {};
                    const character = characters ? characters[characterId] : null;
                    if (character && character.avatar) {
                        applyBoundThemeForCharacter(character.avatar);
                    }
                }
                catch (e) {
                    console.warn(__xT("Kjg6Ebe4N6h7AcL5FdrqvrqmEel4QXMQ_f3fblo5FkNb-IV7oX3yLu9WQMEMC1lv93o4-STLYw6F1a"), e);
                }
                const runSmoothInit = (fn) => {
                    if (typeof window !== 'undefined' && typeof window.requestIdleCallback === 'function') {
                        window.requestIdleCallback(() => fn(), { timeout: 1200 });
                    }
                    else {
                        setTimeout(() => fn(), 260);
                    }
                };
                runSmoothInit(() => {
                    buildThemeUI().then(() => {
                        applyAutoThemeLoop();
                        initBackgroundEnhancements();
                        const baseDir = import.meta.url.substring(0, import.meta.url.lastIndexOf('/') + 1);
                        const avatarScript = document.createElement('script');
                        avatarScript.src = `${baseDir}avatar-settings.js?v=${EXTENSION_VERSION}`;
                        avatarScript.type = 'module';
                        document.head.appendChild(avatarScript);
                        const firstRunShownKey = 'themeManager_firstRunNotificationShown';
                        if (!localStorage.getItem(firstRunShownKey)) {
                            const firstRunScript = document.createElement('script');
                            firstRunScript.src = `${baseDir}first-run.js?v=${EXTENSION_VERSION}`;
                            firstRunScript.type = 'module';
                            document.head.appendChild(firstRunScript);
                        }
                    });
                });
            }
            catch (error) {
                console.error(__xT("-BC2tPAAU9ftfj6kpyi83a7PHdxTODgOMwVn8mMpKE9V_A5nnNZ4NcLP6J03bbT4Bq5wPa"), error);
            }
        }
        else if (++bootAttempts < 180) {
            setTimeout(bootThemeManager, bootAttempts < 20 ? 100 : 500);
        }
    }
    void bootThemeManager();
})();
