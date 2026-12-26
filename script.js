import { T as __xT, R as __xR } from "./modules/textTable.js?v=2.9.1";
(function () {
    'use strict';
    const EXTENSION_VERSION = '2.9.1';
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
                const { getRequestHeaders, showLoader, hideLoader, callGenericPopup, eventSource, eventTypes } = SillyTavern.getContext();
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
                const themeCoreModule = await import(`${baseDir}modules/theme-core.js?v=${EXTENSION_VERSION}`);
                const { mutateThemes, planImport } = await import(`${baseDir}modules/theme-safety.js?v=${EXTENSION_VERSION}`);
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
                managerPanel.innerHTML = `${__xT("H0WicncaWdE-CD9-RaNkgA5WKPLJYGNGTKY95hoKj_Xr02P0DJf6XxtE_ZWd5toECTR3GqZPhJDR-3dghstUQ5lba7eijrdyk8KSp5KdlMFAvWfD0d6mytWeCX1n2WRFQi_NCzZNv8eznTMvSlTP2gJYocu1cFA073OuzvPTvUCkOI8pNe7G_A1JMrFScF-GBV5PQSwfMbZNycwqEUOYLBWwFgoZTZ_PwFEo7Gs23LXvwCRREMBMlgKGPH0CndxuEDtVXXxyRYikhkIE1HJH2IZkywITrXBsR07gffAApg-0ieu-foPk6AmfFe5R_bs-L3AlsvNn0mrGyo4lJhcs5hiJCkRILnXOSMuXAm7fjCYqZWIQ4ot1Z1SvHNeMZZOTSdIUhssYc0lvfPEs3Z5S_9r7kOksTH4Kop4_2sPOO1eFefd5rjolI-ZOJq5a-Axc-6Xn6yGWWGQMyMR5TPRjz9pUqRdxps-jXZ3Fk3v4xoKIBDzdh_Lu84IbHwgzulfC4AUBwEy2PO656G7NlwZzwQOtRTbA9OSsghAbZS5RuRBl4WSWJ86RAiOgastLa0zclDB-yMhF6U1IaTFjfl502XNcN8WeZCUEBY6j-Pk6dqFnxbPi0pM8adW44D57DZn6NoNoqrDsgD-RLcmO2s-lxKTFwCYHOyDGEYZ-36A7l00Pk6hpbS4cbaMtyyrLWk7V7XR7-d-EYDnzdF8eIEe5CPlUTtubYP4hTUN8hHgjPFV6_SnZMA0e7wk9209lskkyyC0t-OeJaaVqlf5vGj-FXjkQcVwFBaArJWyW-7F4A36Cz7KtQVeuNTNKdeQTvjBusKDr5Xp65Jz6oPaUouL9bQau7wV3mx71zt0_UpF4mRRWIOhBJJX9naIBV176k0cQK4zxm7c4vsHARmeY_ehiPbseFY_oepmsCOTgzaXwnzfiDSpPsb2ocgxMUrJOQgrlvouGmx59_5p1POSZzgvyUDCbQj30RhmDknE1z_QWlmhI_0ZrLN9RvWygbIRSpoRcVWjxVj8D8zYzB6542LThkC7UHYTgeYIK17QyHJ0sLexLhv6-pm_31l2MEQLPaW3zxUN43zc3iujf7kDsts0hGKPcGkInMIYlguwb3owTdiNiOpWcrvBKLO7cLAdgFg-BXhnHBlQczjkB3ZMKMzhJ8GNovLIK2UPjyOS5LN8CiXj6_24ImyZHLm9NlJV-0rRuweMQzlrkxQSJWIfxDL2EZvuhvxjyIqYpK5nl-PxtGcbegmbOVodhjDfx_6EU7SH-KA1rXso8ir1fPR2S8v9B6FCC8SZqJJXxfK6F9UB8kgYmrHZfi_Di8aq-xyHIiqOIe89uOF_YwcPXqGmQC0V2-5kTjn4TF9ysCtwxDtOp-LVtEexds2pj3-EidimDgFAC0_tNvfF3GDequ0NM9Tx8_NiWfKmWVCnFmqHZHruOkn7T1IHoh2wsz61eTZqOZySpE4up_r5z5JVEYtFnwVshFfgbYRrM7848iAX2HHW78ihW9fX6EnUvXRB3Gc31eehEno8Cv0hF3qsMtWdarscKBe1wPa-s894sN5c8NLnttEle_cikgDP7OQjbBxN-0yHcVSmUrR5qHZL34IP87i7o56QTOAKVAWeI6qqpx6zL3IWF7l_bXbCVCN-eZO2J1W9xIj4uQcFcrP1pgp_L94ui1m2hcn6Jix0-wq9ifFpL5aUYO4-CQS_UwiU5DSW0B0gc9pNqErd4hS1fbx7foShHGEsUQBLW54YyHbchRHs2JxbpE_2L3WFtMMXDotY5hIC06QwCybhJNdfyrcS8sNvpP_bydl3QEl181RmDZp7UrBiF0NVcx-tRy-irDDdL2SXwU_iZZfEcebOk_YLLAQPIizEwhOx6J9AhIgcP8LPIr_gKDMCCMhqHyzITMxJGwfuUyQY4GQh46JJjvhsvYNrQXwUnKLf91auGJTgKOjgypVkhozqRjyfzJW4_R7B2rHYHKPSGfIxxKiQOZkCnfgLyONYAG8FPEMJFojzhTyRisrHCkhqY2zdaRCHr8EkwuARuCab4NUsp22HIDHC6gg9fuisl5sce-77MHwb5urORUyKwAFH_zBsEjt2fxjy1ReYGorB5fsoliLypMe8Suj3JjxUQQswo09VGg9DPpaJ_m45MPcW3t-4MwiZENYQ2EtZ8NeMvawMpvTAGD93acFSRnufEM6ADKaY3ai39B5MxKqa939JWiL-pFmG3TgP4tu7uvgf01G2ueThHYiC3fy2aftLi3CezVR_POXD0w3YfqLMp-GcZ-tXtLWUOIjW9Jb9wLyNHtKsu9kEWfE4JJG1ow8rAuMPOruzhPeTeHpXYxi1-SsmWNDgVrtZZl47qj4sOFObgpwAwvv_706hNfuHj1AbC_Cz8b0ksdbPp8_P2DnMc4C1pkHl2OCG-5e5wiCACJ1yxZTOh4tpRUr8cRrSkKNfCRxU3QUZoMOv_ZgG6Pk6tVLrarYQ4TMQXuUuvFKQ9_3T-KhF5GHmbqKaVd7N5ZA5BugTnLLA0uEnr496EW8PTo9YptRX33WQ9WpbONBQO348LrnYN9cpM49pql2a5KtmiCJAF5KZS9WDvmFet303StX98rYFmkz_if71oGy9funEIDyj4C-R8F02QzCRcjm7l-M5jQSS9gHcJk7aJsJSmgqqxwwk_JlBzEJA-7lL5vOFFS6KeV1-C0C_cpakH69sf1yncdqi2f6qiicfyage3NcD9ijNh_n5JD-UNeZoCzGieBKxQFfssCA_F0GQ9BXOSA4HLcix-bfcFhLcWjncCkZ9f4js5bzwRviWEefYPuP0PRef_PKVTRlj03yAGlXfqjSKOqTz96Y7Sj1qSkin1SwaBf5wvzZDUfErBHY4yfQgSzKqdoi5WRD5eBkaX6pyBhSzo_Aq63P6dk9NdRGhNHbj9j6xYcL2coSZsO1VChqhzAAn83Rc8Vp6u57YsdVZN9Dr_nyFosU8fBrlf1R-jxs9mOfzRySYiS34pq-C0NWTInFo1O2Ze8Kfuk_G6bZxPpyKorG6YAIgYkTuFzm70XtW2NOK7U2ukOify_7-Eo-AKZ-soIKuEqNezDo54AD6npqF26qhKt6bA70Yx8B4_TO1X-FiL__Id_HQv_geK9Ka4_WEi9K-IQhlCM8wOa275bUtB1BvoOcDfBjjxTSImrJT1QK15mC2Y1z0xnmH4Roa6fmLAtEkQTA99i1BDHKwsdiVxuh78ulstVqylR5Rj6lOtsA0gq5PUkB1rP3Lkw_Co-ck0zNNkNwX4_OHw-rsL4-ryo7ZTSN21H0uqCzwbaoa1bBKGAO8sPtM7agScoSfb0TkadYtj2PEHJsFiYZNm1fO8XorUwBVuz4D3IHHVhYdM")}${toolbar}${__xT("YjY5nRkonr6M9lOnvaK1ugEDE9eyL8_VuVa6D4CSNQ0oC8xe7hymmmx18h7B2Ew6XSdRc2JAO5lH7-0E3FNVBdZCHxhShrwPZFEGIo-lJ9QHJdqJEODCDtTHTYo1SG1NC9DWkeJ5hvumdxE6-csz9Gu5_8MU3tNq3AJTdV8BgB-YustdXrlBrActfhCZE1ZbGQefzAEP-tmwGqia_wt7RJhc5Qqph0T2Qoq7IcQjlNlutwC1gUNvwM93bhZ-tUiqYZ9m_xoYEQ0nAGOAHcQuq1-UNPqz0OY_AR2QrSkIqDt3jZAVMcU1AzhIqtFxD1mCapcy12QbrAUQYjt86thbsRnStG5go8-IrBX0VgFSjxVXh3Tx1DWKi5btcHDJKs1h0UWyRnMKsJSO7uxIDNvL1WT1Y253WNMruN5ZUcC_hDK8stCvkTEyFl9C7dynbkPqsodn8Y_t1y1RLEYQVewawIibZAPEQsiV8YfvH1K9n5tXXgcmTZ_PtO5uf2Qs6EoiCzImBVKvIUEt_nrrsQVcVwep3ybKnaEPqt6eqFY1c33HTcL-2YLxcgIpu9Ct-kocZyRzVma18egcR7ubu30W7X2UstXIrn8y6Vmxna5p9-Rs90mYsvuRiXfcHfNrC_cFNvSX6DdVnzVcPyjAic0Wh1yiFH1Pri8hU6g5N5W_GiTMdJ1UQ0o8OD7Q-W9t0ORiqZnwA2cjACkP2R_0y1q4AxyBwDJKc0r_tFZ3WjnoiTLlV-jYiBnCYcgRD4MpdenCOg6_KdKcN60OLAwvyr_pRMXkh1OKTwBISOgcJrZPk_4dY32wYtr8KmTgOmvFEksu4_1HtCEQC0lRgeVVkvrex2TBOq9Qpdh97h52PH3cEQA2_KCpyEVKglC4hRAvLIQxdkxP9Vu3CTmE9gXHwWKsFLO7pX6eYP0Eelk-KOFVWRCTwC9luJ__dXJIqWHjRvE5CDBwvOCqgt1bf_mWLU76QhYVnBBZ1SgwBiOqeVE8mFXXM9kj54am_dNV9V4eXtzTPj9bwLcjWjzKDmldl2bpoibFTodg8sIYhyG9ePgOgwe3Hg7W2QVwPwWIqTXuk-IFHJR5HlbAjRFcskAVm66zRJXGgQx3p4wQFhkWU5L0nUJY7a5Czt_S7Viu_eAoFv6i7Phhz6jrSoOctHnLyXR6XTc96olbJJeRjDGn4RsdLygvZCfm8feG9MuEO1s6olTM94uFamL39m3Y9bz5CE-fxEacs4Irzc0y-owACRu625RbWVxh0kiezkhqVUIzN7r1t5Mv3WqPbyCRv3r2HCPlApjZPytrBCBZ3Kd-IBMO4uSm6reH2YrmieQUO-qGnz37gnkYuAncbCgjUeWlU2ygl8EDQvyD2I2gY0a6xSW1yjjgfMSKrZ6-wr8iBIb6GY37vlE6pjo7iuwitOiyXyK8n1dZn6OCi7M0P1YR1F3DpClBR-DxnsIJBi2TbwuxRWM79uCyMdiT6Qi5uq2oHf5U60Is55DTiOJHfxi67RbufFIa85t4FL3cBKwPmGT-doiFVDKfeLaRD-74z7RORtQsR172-JGEcrgbnxvdOrd9gw7O3usYonl2k037SM72dcUopV-cFvdGb3D-u2qySG70Vizt0CTrozFrr-T3ra4_ougHB4hQWhcs9p-uJZ6cAs75Gr80cwroMAUO0jV9ZLNnzy-iUm8qE05R7mlgiz641B02Sqj7buVDNQnMqyleK1uwHxUvTkLk9BQOjQ3vrtogG47-v4s95ZgKnwfUElm7fcoP-nx_1EDPUDUwK98WxAJ25qHRKbXdLb4aHRVCtvHUXjHGTMDG67BIzBG2YC83UyrbRmgmEBqM4xmDTWQ00kBCPFzAAgWM5HkA2BzCLaDcj1mFf8yeu3DcpK9Ys8Fh5OT0BV8MIMpUCxazsCqgGswR-XZy2Wfc61uCXo3aCGZWHtYFCQ7AcRAsC3hfRmZVXFgv-MWsSwFNLqbl7riqxVzGl-x-cDt6Fj8dHWNGVXgUqhD3oFQE8t3IMfNGWLAkmN33KWl70bQOd5MQXdj1R9ql9YBHNnQVTzfrkQhY1YtrSF7SrHJHBA_B6sxyot59fjXmqr2pgL7geingYdTtQ_sqDUZp_uU4nDKfaGb54N4AlFVQbMWqu3USaexWA1AprAw5l5lYl6GOKyWm0SGouyHRRb9CiMlYfAQpj6XYdX6MtazKAHzasr2tb_FBsv-2NQc4l9eYUiMXm6st9qtBZ8tmuZ9avRXwZPkAhG9pStY2QSc11ht_nd2ScZaEikgzAdC6J0fvJN7LiZYo6loMdIOLO6l4fmQkRZDoWX0PmztjS44OQabAFu4nnzw4ux5MrPLn-gCSJW9LrM3PfTAQ0JUkOgIlTqywRNqiQhAywpdAJaxOTkPCCw25r0vgP5TEU87qwj7TabWwfkoiTw70R9uKmyCHS5ZdB5QIbX4z9JAKhXqIZgKnyGwEMPiKTpUpTQ-nVvrtAmjNGFADkmhY8zo0T1fQtraYqmyL7D1_WFkPyYbjBgXhRRGM7T2p2cdBF5BblI9ndcFTg4S2SVyNaYrOyC71mbKJa1Zr27kh1NjwKnYD6aHnHVjvr33fzWZyj6elrrtynHJmBcCKQACiFirT6KBqvYh1YITWhOM_ZCFE7b-GYM0edSnnYB5iDYORBNKEP8VSfpXvASHeIwJRDnOqwxtkPv6kaUwKIPjte1YzeqDUXXQQtpT-HoaNkAWvSkwHRGkMC85RfBur18YKBgv6qxfrAozygV85hkIutEIxhBis9Uh-adwBr13nAn-Nhq_gsU5kASVtC04h1-pcaFD-Z7WBxh9Q-ncqx3dV7nYS8fcZ0A_lJog2ewoJzajojrDJDE3CvYaULCECmqAtHOs5-iczgskyFTwo4EF2mZntd4fhHFprKVQQid8KX5sEWVyU2F9u2l4frxozpwr3vB2ZoLtOgjWYnHh4lGvY_lLuNsSHRFJva0tFwgjk1Jj-etkZ41gy4M0qHdCH_3qetgFz3n7ICk87OZ-kEdyGob9aMHKqCovWo9NDKL0j5WqjD_od35ccjxfX8kariBK-JStSzNTkcLn11Kvct9Mmo9ci3BiyXG_XnzuV09OBQrQ2SmqY_IpWGHY-7HteOEL-ZDzezJg9JtDny0cKg9lJKFI34ShFsZebjZq-Dftq3X7GgNJaO06gqolFvNliBDYwlIoqXWgqBLJfH8NWSIfi2aaYW7NUsQuwPR6nn3FrBZFainX3uWsO0GxpjPbFQNyMbTK4kvVCPcUzhRSXZELIvIw2KvIdBHHPcKEmJFa8QZ7fZLjMdxnwE-qXeXjb9IvFwFgCsvoZoA5Sfk-ve02eM5Kp-o8OXUpgvZBwYRCzkwUZndENGQWn8ik4_U75MFJB8quClQpsWLZxmJm6tfk1pXeQsjLcmVBiDtnBXYKMCRF2bs-3ZvNly-dI54rAbL9M5nDSlB3-vo8ABIwx-u9xG4RFXhMl2y_YgXbUasWwwYbwAPw7XsVcXf2k86AUCpecbfFHcbL8kY24fA8rOtt8kRxvMn2X4oCZ5flsRPzZ_bvZHMK5DgGFqgKzXXPtCW1ZCthFEYdd2WHvYMOIJI1wwPaTvE18p7PqWDc-ONZZ6bl7LRDuicc2ot6UnqfyBGic-ndX308X7ssYPzf23kKOrEkTz5Yx_1tqM-UHjrApLDaCg4UmZ0zW4PhRW3bemCD3t7HI0CUNcnDCYs16oKTq95A-Pradk7yD2K0u3DaPr02aihWqUQk4x-GmSyFbZ55sjsZRWgYA7B3yn8PxjtCvT2_z_KCHMdoJ4cqG0wWzHhfhg99kwk2ReO9DyYx_PAMHA5jjankTxKahyfp4tUjBMuQQHgQD0YbN1zWxAzguE0ABMnwtjrLBYEzhDNRaeFGPyA3yPWi9U88-pwuSM6JpK6ZSaciiypSryXEw6ihuhJtgzxC0eNYsWYJNSEO--T0vzQbi-3zQDWpm-3vTHv5Oas_5_ZRHH7fw-p5yOAU3iFaRAq2Kd7OB_V7cMAXu3VM8VdSxfFCb_SRUgu-FZGe25YmWdsfiROvunJOB_6JOEOKB36INX1pM_b9rmWBjSQCACJwCaT-3FsR47H9pdunhURRiWMO068sQ8KyUkmc_3o2hlF_2HWVeX_IRh7VBiF2znvrV0bmxZe-VuF_Sh3XGQg9oNao2Pdvw_YwkuG9OLRs-jGSn4egKJfTIlSJT0RNXQ-2dEQbfNuRNFVZ5hVQLKnrxN69VpSQI7BFCXNyxrAhWdzWrW6B1jmw7Tj0D61w9xJnEUscLG54E9RmLXe7rRj848CjLST3zRemp1bpSC_AdmepUke-cHqJWQdal2XUYTLNFndbHPJR9LiWgCCvYfq9k64DYLh6JkHEE98HBAQuJiqcTwjCOgCMs6Pi8QLApHBh9acTNf9z22YCcvkNJqUX_yI6bPYF0LQ0XI2pvM12-V7vS3QV47c4XPbwiJPBmoTve4nZmVGDiGrDi3NdQHSGDRjfBqbz90K6_LWWbxRMKJCkVSYBHY6Cx7WY4K5Xm335ewVYFcY5xwtiGIjOI2j5rOsVnpfoPeDzyqJFauGgb5674tPGe9gSr0rJ5aJsIuqo8cg_BmwygLq7k_gW8f-8wjNXczSh_ONQ7o_q3tDvRZKLYLn5qGMNaOU1DdpUE_NaAUczRT7wbTTJWUUi0ahOvOIWoF16RgRiKAoC3Bt8-kteCu4ash5tKp7kmYqipSf0rYz4mjYN3icCqrlCn1D3N-_kNtB3j7y_0fT7ZU19l1Vy37IQJ41FUwX9AvbeSQwpLxF-HMklQLRZtp6RwD74T5LJgVjcXZ1ZghHiQ0O9LIWubs2B-6u9HrfhppwJ4uJhxqnNtB59lVKi6ZTKertJhk0qW0VwXlo0ZkjmmLlnY-zA25CUnN8FKzRGBRv-SQuU1umO9GriDYJVph-93M9Y5nuRXhDS7qbdEmQ7HsVjLUIRJbSfPKdfaVAx71OjGiRYXpqaEQtSTgr1hx4Jh9pglr4ErAu2sO600uMjmIB3RgZyvsttCL9ISl4ZryisFsjs7rtqZu2crdq0g2hEtrgv9psBYml_LvyKngSLqYGVb3HeGkOAknziJHvdpUQVGLZ0c66fXZfH8XPnb32j93beu__rkZ-RXWpqumE9PwEsrjUzGJLBHzPVGOXIs9Lj-4ZUSyaWxSBK5_WAwLgHLUHToE5HipA5aueZw-LAsmLTZAlz9DqPXMvob6dUEDoKw8FPRuKvEMqGYUafekh7QK1TJCuqGqxItff1IbdkMUC-a69irpMZSmfwz1ljk7BVfeEdUHFImyLAtOihh78jUsgM3gJMVbsPweP_e-pfA6jvZw0rAaqhC_tIGc-65h84wzcGKLlU2GqDdXSyh33La3sQ-Sz9U_QZXlN4Ek_3ebTMeyjBH8194-duOypXe2gVfXss7hmff49SNybRk1t6Xmb6vJzee5OrBErzzp7tqTycj6fS3XexRHQC_YCncNhSuACcoFE6GHVsA-8yhgpZpakWyCHvIzhSNWt13_4Z4px5gHK1uPVcsJsbFpmXi6cBfHyILOzWzMrjGezTl0WcLtBay2cu3tKKLEBQGcrhdkgE9qqMoDPT90kk-qxhqa5oenk_NmCa1tS2PAFwBWFLdQMAwX-J3mgAK3x2aGzVTjz_szZKvmOfjYdlEbI93To-gnm20eUqa9g5FEvWQHutnHGJblZvONyDS-z-vkvgD8909A6PVAo4TzTqM_tZ_Q_XhrMVb0yeiE8Lh2i1MRkjIbqdaoLv62OPsm_K14Du7eYpfRWlbLOnHff9GELstJhG0jhfl5rOnils_jm0cNBrcblbs2L7bA-VRKM5z1AcwmtLho8YukQ8HxlvXZIH85Y5fCYCjxfTNdgEBxPklUCyiSn6jLPxcrMebtXSlyLjZ-V67k-1vrQM-1IuZHwvXdXn-NoW8wiA_hRjFsdU5ZmUtVFWrQaKG9UcwjR1NEfsbzCMJcyz4sbxZ36aRqx0kHLEfFSuEKeXU8ok1sjF1aSOkBC_wh7Oz4FillokXdUc3fxniNy6rWTj2taymoAru3puz42DI5Fahu2-wU-ns_Zc2yJydkmZcSec6TX8v9wY_blKJHRdsOB78LQnLqFof94-70yLl864P6Pv4drXIIk6dKiG2WPIDHYgj_F0_npjFlYE-cenx7KYqWG3o0o4dyeaGtBtQ3aRkvg2mbxLDlu7hhE1-WXIoilLlN5E4WWC81G_Xu75wvc65H2nwHD6eT7BNhY_p58yhj6Flay4r-X7bnKKMILlUyMmBIyruk50y5vcymEap4N34Q_eIcwLMXKhfyG-Ux4zxvo8WWB_dtS9zeMorWS3-miGJh7zIZOTeTYx4nnURH3KOEpPmjg2K-NjXzYaaMN-_o8aMOHwa95L93tvQpwq87Y9XS9GvmTiyn_ySFKxK4A5QMWTyADyj6WcxldFoG2ie45Nz9UtLK8b2NFQSSNHsQUeYpQ-3yfVVvjDVTngWPjUucjZWwe2afoPKKcxssLCJtVZEKDY0pSIe4FuAbe5eZ-fuwpkyuxwef-HAc0NgMJZyinFXYhmpbBD2kxGPRCUp4uKiKTxCApNSbyuPpUqrU6dTLa3FYya3x_HPvyPN846S9ZAgqRr8Z_EeaR4HZggzyR7k9cNi3nj6m52WfnXjEt4CPn9JvXHWXRh_65fRzkrSyAmKUp6m0Z0Tvn5cuG1-wRwcOSqQZ6oD84fdJuGvhxb3rvAcR8qHwW5pE9ylPZYeU9r5hivpToI5G5X4BrXIfcCiM6eSgq7vww3qSbEtKQ_02ko5Dj4ioj32-UkMcj4rF4QSzt3CX0rnU-SStfI7i98a8b8d4o4ipMxoLvy_YSR2NSLSNnjikMxxQkAAW2VFacCAqidgSI1M-6NSanklvvhwcg8sc7O8lS_vS1euDVY8Tqtg-2t0lYcLy3ptGAz3r1467O6Y4kWC6Wn9R9FKx9JJrT6GAHDQHvqWMaHA4wFHkHbI3jxOWX8BCbRyU5Z3KbZCgfbJmuXxEjqXQHT3VCWVklD_TsmjwWraj382839hRVQHfftYwxMzV9t0DrnEuqMrZJ_kj1j0LB6WiL5L1dN6N7bkMOK5sHPZIxVmsm86oF6ABPzMr3J76tllMIYdDKsAnJECVX7BdPyLek1TCO7_euDFozzJunHyajTLfYLCq4oN5Rdf4RQnCQ12c_cutUid32c8kc1pObGR22QLYb2uasaAkdgTj11EwMgs5Gl_gDrmYRme54jgqG5mTFe-nlfNSCUvauJj82JZwiFCrGNK8AcpM_q65VbSKKXLwVhXGHZHEqSvyYXBrHU21Ul8kE_oj0D7fHUkawJJ_2oO_UyU1L0RYIIhFExwpJnVEQGB65kIgTwfTnBBlI1rKJzr77B5p9kwhbYo0PSV24vnag_CpChxGEGSkM5Z4ADiaRwFMDMlx88Y0J1aQTi8QB-jm53hnbXR2nXjKlYWB1ya_rUQt1usEEGeqCF4RPx7bb0ZVQKUdKfcnN2DOdIqepW4e9cvVkUai_N5hdlEZq4Dayt1bMkglzNheMqCc6RXAeg7EyBBrXJuOYJd6OWpn5un0Zo7CdATlAbc3f_VExdFoz78bvQ_RCCj1Wh-wlsI_iG_MxyS7AhQ6POo0woGUEDb5Ro2ZHZfqP1p0gKj0H6YmGdlR6OdESjDCe5W-vEamRz-wD9q7mPqa4i1vVV4K6D6tEL9y7d3KlB_n2k1ofsbB5ervXLG-7GmaOsPFm0BjodWWRluOqNdFU8EMTKOgUbAqi-10usoIDqB28AKY0gGqAWePxIDWx-kB3J-3A0_lPAyP4-i72F2ts2nLYOvRenO8Bavhr9ZYOp-6j4kcMgQwxdjQUhIIJh0GAP0AoRHodmbTgnVmMewteQL7rGbGRc8iUwHPOgW5mYXQwV0Nw29lLR4XstbkBAuK9p8enMvffZ184bF9klEFE8frRG8HG2LsOlwvI86357oc6H_Pd1p03gqRqyFPDOEnMtZDDaF_LOgc5jNzR-TB37CEj2Au6n74QBXUUS8jJvxkaKlLb7fL6cExOKB4A7UOY0I6forxkhztAcAOpZapQq3BcBvERUIIZJLn5o8j47y_rEhWukficZ6Ry7C9KU8AS3zq2-rOPbHiFMO6k0WxhcNgDn_btk-f20A-faMG2CxKDxu83ZcfR8cJgtuE2CeWfWjvSEml5h_u04pd9GTc2awuBHjJHdRUaB1XFKwV4sZ0hyJCoG9GCoJuOXG_2rYUUlYxCK9K4poUZTrKiEm53r4kOyWEA8PcTcx5En7Lf-IEfrQ_D7MqQ3qFFoSK9dPFvM_3OAxAOOGM2fLaegR_DotY26E8BQT4HnhJg2pMWumEFcz92cb_0_mLpfR2WXh99IMODge4CaWH0jh9g-yQkY8KNV1g2gYapQ92b3EqHMsPuxwz-k5vra3cSoCVJlEsdyQM6ArKfJZ6zmxHJpdbA-TruRfbP6Retu813a0QTQojBULzxXME8G9wsjOD3roxROTBrPjC6cWTIHiP5z7e3bottNfqPvXpSMdXNz0qcbJYejHarrUR-yuVqPAusO9bVH1Vs4DrxcoIfY7e0qF2NrfsQiSxSD1jd4nPz6gX8YE3zXn3eXoa3iGxedqNZN7xsDgU-dRfZtu3ui34WVBc9XmzXpsoY3gumgUY9FkxMbcDDSo6OssvyQ5NPnqghXhlSpChjRQTCcKxvQhcOvBTmJr37sMCXRsyhzfqaTkMeHmUp044gVgmo6C8bvocRx_Qotm3fEdgU4r1O2ZJpFzqv60KJPuZzNi-jeZ4y0c3jRYeOONzzNRkL2drR0TAFsFtHlqHP3ZKRMRBRSQPUYGxjm0lWwDWZPv6d3IIrLDUspAKJClFGDgPHecH7hsizRzW8LjCHC-YRyURGfycZih2pmRcHa0BE30yQbxsLanxw2h_vSi-jJZFHEdifbBZjwb2vUrji4j4AC-B_KHLQxW14-5TMqiu2oWkF_oJHwNZAQS7Ujm5gDZUnvqu50EKyTntPnO2xr1WG7kQwv82p2GTHpdVb0wReOKrJFVFvWUqt3Gi5O9Hnh-RwnFxBtfr47xHGVkSA8veMWfrAGAJcSRTSXdnfeBB6svYlTaH7WSELFHPqWfcHJ-rIWXBumesRSI3iBQgHo3fiqKIWNUBZI7NovqArMKBfW2I6RWAqm0XlF3Ud4fxj9X-PGkDTbBX_rjuWgNYIuZuoUTY1INC2WLQZ64hARgb6TGu6GBxsSqw-dNnyeT1jmkDRZdtg3O_SnKB0JTr_fsIPhZG-N190UFEZ4rnxGtdyqb54c4u16-Xyjs33iQvKNlMvsKDxft73HzncuCdt2yqnlhzgkH_wfQJIPxtFqlbTL4F8bJOOZZv0ok0xKkkZH9x90Y37XKF1EP1fA60mV3-dEagCeVzLC0DekX5aFpGwTw27MBoYacCYkEYJtNl4ol8ZvMqa8qeE7Bo5zyirSR4DqOX3OTQlG9IkdaTBVV_679_F24poA2nIDsLiTZkY2xv__LGjx4dUtdBZ4-grpYP46FWNXQ91L30TH8OpIbb_yKxNceDM8wWZHcrpMtC97-Y6U7ayA-8QWZVZxg0ISweEJR3KyZ6ooCdm8U89x3hxn05VsNjB_92vi2JOVe3Dcfd063XEqgQ-AOjvC-eJE2J7zIt4eeUIKW_l1WXaT27HRc-rBLU4KX1sw2awJ2szeplyHXVtkjSa283LExqSUBi4s9eVHFpKLaXDupbO8MLCtzYb6hTNy0JRhchvdOaRyUGwkE6iOTh3NbkGybogGeEwJTBuIL4NVot4nbrFcfpEarFTvUV8Ht78i6t2g66hpi_V5tZ-7JE6aOnW9K_f-6HFPEz-yvwrxD54RgO8FAaclDNUGw3ttOTVmxul1AB0LNl8vMAlMpH7NuI2NqUrdgId-mfHu-FoOrIr3jYho1ZF4Ghd4-hk96Iis3faWpiVUiEeTz3Sr8apedDxd1EnyW_jrUmFiNmvWG9Dg00cCYm0-6JoLwPSXh_Blrfi57rZdZPIjLEJVk5m_fCdEJmM1RqPiqFTC9-Z5Vx-Xi4uDSQ1iMrjN-NbAFjbEkFJyi0V8qRkrECx5eomLjo9gHAiOiMyYr_8uSEkdflP6f4Kpe2QsXnJct3u3mgCij7KMmfB7pwQssPKGYYtm3K9u_3OycsCkwu74WGoPhUfbTR3l000ybWzUZ96AZoaj45VJs0bPcYsHB1NOpdNvyt0_zn7AU6UPsp3uiijHTiuAOnvzcgFtsAGp6ejZb6sfj-qvSvmVejEd8kpkaUo_tpOBeUvLtj6kaLtMZaTCYQUjDCYNeNEjG5VcWMJ__cBobvYX8_h-WmG9mXmSb988AR1mWvxpbEn4EQx0RVeo2IaU54mnRvDTIL94qou7QPRcVBw2pqv-S_4_nUv3W1ZQiKwsEE_cmw8RnLl5HEgwSruyTchKasTlSQjpp96sPPogIboa1SAyfANPk9iMiAc14DTqjtA_qLuKKV_GoNRhbCvzse_hiSRUd72Ysu-pg4ZvOs_2f9BkXW3Vk64rNiqhkNmBKTOZL3btlfx-sujTONUsrWGCOK1gXRcTCIAVPw5Fj6G0HznCa17-IMvIBdiFBWa9VaBYkgjkvP9y0s5VrFlXDAtoyM930-VZHYulFrfUrOWS0ZXZC2v4AJH0XGEfOsjmXZ5DxO8CZdzWeJMYXhZ5i3wg_k5hVTkXOAgGq1WOlgj3sl4piCsJfSvez5D4WsxkQZtk6X3bMxcCA3tgCT1uUfyTyLZr5gmOR64HiT3u9noudcONUA_mU0JW1YGsO57SlQHC7srhxmkaujY2bk4FQcM12Fzkug9ztP6F4y51veLGgjgMEaVIJel8amDfV5bxdk8p8Ka5m2b1EYFBdBYZ8mru8dxIOMD2qeSEFmPCV4rQvHzxGLqaXyCIzS0gaXX4nKQlmwPct7b5mUO_U4vmYcPU1WVharxqgUSKJBua-cbcwHKCHvNOVWJefrSYSv9ER6XDvciZdR7LS1E757xAFtmYZkU6w98GqmUWI8dtggXsZd5Kc9os-ye1L7efPMiYIZDnedB89qgxy-r8OxQkowRi3MUBcXNNbgk_j6mtcsx9ny-ztB879f1xBSYbnpdjfdGBpF8zXYineY_DLWlw5LqSXJFT5Nv9S6I5-cyfhrjOt-TtsgrLpdRtCEQQP_22aL4bEiVDH57o5HxzcYxS0bMdNELN1X8w15MPeS6CtlmF7H0_fT5h1EdANoKTvjmu7_dJEG1WDg0QO47A0zURDWsjNtLZAXOJMX2wFqvxEd7ShBMHcwXXs5e96RV7xUdK4nmC5j2KClc4_qM27mJRQ1o09EObSkvfHybKXwzYTkSyF15e-RZ7HT1BkAheoudj0xUGt5YPQ28yHVuk70Pda7pwKvfOoXM4bHTqBD5JgNh677G8nspriPb6GO4V6t5wJekKJJSrz224O4u0ZwGom-zWD5V6nT-PUUNfKdmq_BpJjNXlkrto9RtjhPsw2j4GikUAZWAS0zoRHL3V78zg4LVlyZLOnnanqlxWcG3SiT-MlWOCC0-KyEeYne9IonIjTzkxXEdmANctguSsPIW2LLa1bU1RffUiP6C8YOcwIhVJtbpoDYOiPw15Mesk2qqaDonrK5TPoc5n1ExFRfxqoKhw22VBQrSrtJzCGYALPymoeQfEwpwjaWqdaOOFDhow3_0-Bov9LfmsyoJm9KSii1l-soy8Jrd3cb-hLXQqM4duOMmxsWTN4r4ErFofDBihX7jt_yQ9nfhEUU0FHMa7sJlm7yzFAIQYyNwI4oBCA3OOuTyzKuVXHbdphrSuETn9yQJeGigDOTBBZqBdiuM-ibJheC2vJpZQA6iUPXUFXbHi8NdjlUWtzuA6ZfyUVL_L3yr_V4LcYojhsUuMjsH3OW-2Wjz3XyFtWkTf8z_Nbdhhi69VoDGVGXcDOXVvGs9G3h3gIHEwzMxmZxe2dJ0O09-DfADswcGufMlx42kqQ2zoDyTNpaIpcXY_v3bI4ZzVmeOTzjaOqiLj8i2BOZeBE7ILtYbbp1NCtFXkmKgomJuYwr0uFb3J1fk0Qtnqn0cYQPRSrB9qemQE3-gv00HQhDpgQneTV0bGxwz21PPd_225YKdE3KouiGASqwnOFFyTYy_6TchJNEbqSu22CbSXiEl3LPb1u3sp1f19MSLRnkovxHta526IKllbsRKl09nIXEx8QAUK4S-OqxkUjKY5ORKa1H3TUBcvZcX6Bq2txGkTfb-2IGKV6P-V1YMmHy8_aPCcX-73ZIMSuL1IE26NfK7hmEtimFS9HjS2vLlA3WwQT0HGZhV7RypOzudtO6TxaioBJxziXcfgmyAszOdq2Pq83TXAbGhLB15tDRkfO64MGMglcrPQP84O5r2TAg7Q-P9xu43E2UmCC2soDlAD5jP43exxj6pMb0TwuLE_tMQSGFLF4hJAktjF_QKp8b-mJwVTxeArtKpcKG5vtxOWPu5_qspCACGTvaKviXlAENFVKuSuPDBw4T8YK3ndUxR6424gzSXtDtlieaYfl2aMhreRkNu9qXj0-KGXp7Gjavl0I2dnv6mctOkpbnKDnhulOJOffKLpkssRpTyS3q5phDN9TwaecYIuOj8ZG-syYEaLv_UNgrhRamRsw15f9znk_i16G9I43gNvv5vDEVBdWNtrE6KxDb4K1M0X4RoEUQxnOmYpdup8_l75oVWbn_ak3OnQSOSeELB1Dvckb4D3Anl0ZFycUxsWmn847NrsvVD7YPu3_M44de82i9Wq4bwzG1c-Lq7Yi03_7ToKX5Vz882xr-QFIdov7Btrb0WfrpYxliUSJjwPhQPujLWAickBp_kK92VZ9N827rig-v9-Vs4KrweaQ5UnnYVa_-Y9MY4a6WD42GA2l5724sM--DSi4ZzXGm2B_Ey15FDw_56EbGLkU7jbPZPQmdGpHPm1fBz4wkJhJc6k-PHZLtZJ08-N-1mwEyjjrctEyTCEh8qm66ky2dgZYbRoYtihMskSLMsHp3rGUgPKLEVy24HaUQd5JbId_9nINPE0nig1UxCQP8GWNlEU0p2MANApl5EphU3QaNA-R5DdeUkEVMlDFApcNHM9QZJ9gnFedYVGIKiE3v4UzP9KVZpY6aKbUOGEzVA7XUbab0VrkZ8oyvrcuoMlY2FQXUQB8Fd80eiAcHfFMDr-oPojIojD6290FSZwa4T5s25AYLXQ787nQwfdQstRa8Geg4AfmxlbG52CbctBc029MPKf_fGsH9eprnObD55CPvJs6IxBkESfN6JJnSiusG_oPwJGPCXrzqJlpD2EzQXt5kPxYxY4s45YjqI5GnyWAiJ6og1Zkkf1NN4ZpZsnJH4gG5kAHwK3TPCNY_6TWfmwRxRYRxvftMos9xGghjFXhRQKtIvX14ta4reos1A-1eCgI3-Lv7iJZPq_yxy0cf9h9fr7RGxHpUgvCZ10Eltf_ivGnypEt-zB5GcIzhuSPhIz8gLARQzf2C5lW7SiOElGAi-g14zb_hpDAx_7lcZsMNwG26uZWmqoqFP4jzRDy89HU-lO1SPivrl_leHei0r2kCJHIyHlMEW3ZBKaappaJ5TJF7zhpLw1LYcC-oZlrcHYocLGgzKnZ7RIV-TTz7r-yoiUyYiDR0joq_L0soV3FTbq6rNzpaL27BUmSLLGYxkvI0bXhjcN1A5nC2ca_hWJtAjA19KFXHz8vIe-fIUlfAToHYb_ppHSFOHuuCacnhOJddgst_KC-H5X-LkouIMeUlRr-vl01PCYcW3mh4ZR0_dmuJ3_xrzsDiRht_iNiIbYmHVoYRRTkKxQz0CGGf2bGRivG2id-Ki005dghWkVjZJOOdSekDJd0ptSAojpcaO4DynZUQUCxUl_PE9b9PUI40YoYdB14JmuYMrm2yprZUYSd11AQOFhhu51Uh9TmwSMMxRLoe2y72z2Y7VJIs768DLEvZOF97fYozMKivs85FRyGGR1V_5oFqUSWTdFhV2JB6s8cCtbRxSPuzxvCbBVMTI3KwJDjWxnUyo-yKCOCEAu-0GfB8aLppmKBSdpFsiT3Z1jgkmEO7_lj4JjtEXrg3ED7tM4oAG5_clF0R3Da2aocJ1-tztBmjeUL_nyHrcze3Q8Rfj4dGbUo60XZAy2BSm0Wkg4k7oYzTCWybafLhEieoki9gunG9PE3Pt6x0gn-yKn829WMIyCMYGtMAPpP024Mq0qZGQH89cGiZ9cdg-KPt4HhNYR1klXcLJFmbuC0KMnGJrzS62ZTDQ3egUeWm5C0kmdyh1HlQvg1RP7lY9LD-DsHQCslsU99Q_oSfY6vlsaJr7_HXJk2PSxt3G2ZdQj3D7r6vSlS2SQFmYo8lTpUnKeHwFBF7ue7UY6mXbdmHh_Q1jpVw3kWaBbsq_nlm0T70fw_sHLYQ2lyclID5db1kw5Q88byZM_lJ9ebIoaVH9Vu8jKQczIoa-AtGcdjKDSXrGYnAfeT41PIWvj2GjIX9uoMKyWGkWhfpUHxdUyao0FUN8tA110jsSN9dCfXqdXUIJJISl_mp4t1dQ4rv0YXfyJBx-n7HMvLe2PsCPqYszRs6iOhjNwQ13cxr9sJ8-MomDfDty3k2s9p4V7pIMVSapLnjxrDmX6QTJKLkqLS6Xgm-SU4oUp5MTaum2MJ6_guPinJnJ--5ypJtB9XzwJHrfvM9NwnhtHkB-Ymf276uYvk2TcIpzWsHCPGECKRCqfnqW7xEVSpe_z39-gEJ7iVYC4n5hXi7ptoJzf3AOdYJKNSEOrxdlnmYwVSIErMooSeelXVXrZ0A2sfsS4ccq-G0ZT0haE_cvAFWTrPSNrEF9vHSqmc5W8w7-I7zG_OMV5HpHJ6UVd8hwPpJ_23yb2A1d4rPj1JIRPoeZO54XOWt2P2MjDgcDwco0L8cct2Udost952laZdJKJKYM4lhDZ4YoG15PHK1Fw1_nZDO-n_677rWgmyguIbo34aBKBBZhbFmie9U5DLQIjSro3ZSTHzsvDGaKNZsHiSQXMsb4T1f2LcMGJhUshft06ztQrKsC0uvOR51pi8KTVv5fU1ExYVTU2yQtsg7VafhdRkxIoJchJKAdh8UrbQDn5JDh-zgCczgOi53YmJzHeZsH1y5g-tlF7lW8dc5OHn2VF9KUMGPyZVYaM8UGGsiQJXPv8nHMSsLDpiJ1HYfHwQqpI4dsW1oIX8CsjV-T9CsnFG6DFaeRte21lXGdonKZp7lx6VrepgavA-pbdcT-luDxjYVY8qp08z9_XGO0qO9WHTe43Ks8IxIXltylAJNYwBZjZfnSWshc_MLBOH2aslkONgGfqNiLX0hSsBmuNLXm3zEOQW8hnwHYNroaq-Idcs9EkIC6nauhfhqrsJpA7qyFy-zjU2a5J-UEWySGYPL8-eiQsg40W-Y3FiMF61gxXuS9VIaAEpPmspFB24Suu5LkBYQS43_12rveRXPkdVW02vN8gugRmEx_TmTBcOnYEnN82ful3fBBgqO72EaiEb4ccOhiuwEzNae-dUyhLRKe0wabSpPjK7zlE4cTbG52bCS4ZI6MsHGhK3tm073y-tp389iFcpco4WmQgmgVyqNI-Pu10TCH90njwE9_oSYF-XtF531SxUsYCnXycZN6xMLbnCvHOw9aC731wYq7RQ6kpzAJIwDcVTgvWANB25wCLZHXx9GRrQqeP0fw7enMW7iLPubnmW7o37y7EQrxdDI-imt0aMrJOlnRkkoE66_z8D3AGKTcDX3g1PNVX-1e6PVz0LOl2532gG7fIGCJPwmcY-U1PuL3irbzngWhueVUpwCeG72YdQ-wDfJa4ayJ4XbXII7YyN6YhrsjZN-VfiWb_qWkyQePwuoPiB1JJu7Y3-9SzVkmdw7rjWm2S10WEIGFhsz0NvljGDpYAsBn0meVuO3nRNkahIVwnVbc2KGWvfc8n0hW11UOOEjzQ9GWFyrblYTtO4Ujgz20HNmWkaVANZb7hlhlGgxlPhpzBT-bIc3uKxMg2UYxQ459ryV_dg2jE9H3aCfjmRqpXOtOxfsBmyDZ5qvyFlg3tQQ04lHkOmoNKxB1tuKki1M1EsOnW-jkBJh3zLhcMtUMyy_11TUXWrE4KWtFCHIStj611AaQAX9SWV8ekYJHIRYhzMMNrZ_NB-hvTldiYEG1bSc7WnjC3_O53wwYvHRTcUR_tKtp5UpOr6F5x_XZodkR1iig19UZy_vwPkiLxJwC2R2Ofqz69Mg8ezSbs3BFOFKjNWGi4WIl4nnMQGZvE2iDgFgVWK-aOxGMQjm4FfTvkX06ffegr2HE_AN9_FrGgz8t9FFVevAh9hKcajkZebh6zQn_eXoPMFXovonTTPhiBHIuoswrTteErPmS97l980_9n-IYOXGJp3tggKX1CheeWCV3GPr4haNWbFkXfxs3L60jh0r6pwzenqvFfWpR6NKV4zplufG_ciyNkpUPq7qb4gcTTjId9mjI43Q_r4Jx8Ugutotd8dW_e55sfLX62DkB0VuD8U12Z2edOlakqhAT9RuVkwifWKdNC_JVDW1XGi0dqqn9NZCCtUsa0a9nhavbqRzIosZuq6Fjt5Pt26kxAhKs3vhK8lWFoCJ_MySQWLrUccrjD-JwtN13FKYuGOfK-cUHAfrYGS60KQ_4qseBVR1zyFdKMzr3i0kyO8eTAlWEvKjSvwwBGAypAoN74G4ROA1G35baYdw3JLQRmGjs6oKhegXlPkZ_BxzRwVFeVna93Ql5OPiM3hPzr9_Sq3lrycz9Eg5G9GmaYLYTubrOfWIPyuv5YPnPAHNbVf4vyz9tTSgzdsNvFjU4z9LgT7dn31TIK-PYd1Z-z2-lFGz7ReceieeTXDguqYoNjWar0PAWyY-PKunhC47LITfFH9BsdD8M_NFmAROobocD28bze51rkl7W1iCUq0Vv9NsTLGD-yW7eetfdtLzu0uuT13ewzTtMhYc_Fw0-ZsZ5Adh5F5NEUEb6PHyHDjMTPc1bEAmXczrBrDn69-XVBNRw2ENjNeNfWpXXoB9w-fxjOvwFRf27KFUAT0VjktYvHNmg0pQvchFQWc0ELMOV5PVSK_Lok_ZEyCGp-hfrJGxTs36VU-Tap_UgAy_-7PdYUKjeG9NwEg4ZHQOxowkGtPfLKtTArq03NqFyFJjI7F2hedzDfBRVOg5GGJuEF8q4jVTH92E4295FN2AfCP8-s-0IKSzPrKewHLoDEZp4WrrmNRpoigrvUs2Wi1b0SA604PkZQQ0n4SlzYKYd_ri4RBRQhXcDji22CfJySa3VYJAFZurd55mNr2ggQ0x1bptlypot6Eu_K3EYCdSesw2uK4NcmIrWPp0Y8AiwiL50E-4k-mMz6P0CQhYJaoT2CgEettjaCL_ykSxmEmNwDJG5mxWtZXLkLje_a-bYPvLwAk9pihANIk8eMN7Jf-psi2Tgit8sWkUJfwZaPvdTARWIj2CH1zBHWve-TxA3V6XApTMA14pi30i8E_bQlCNR5UbRZNkOY38rIdvG6dSE5xUWOGlvImiMobTglykbSMWZ6_dV95K4Pmvo92pnEox2p1GjqesMQxp-0NULTtVj-O3Sd73JXUV3rpJ5EkLT8EmAYfGfkaTBx5cd2PrxICBGchoeeJ_4X6Qxq3U1YnpfFab-3ZzAl5WMQ_XgAMtHabqZPOvG1YR4rJq4IpltQg_8cAYzCnTfeHgBMK7iRhdoiWqGPl25DtYU1inyioDuWboCaqXT8MudTDGcyAvFPTk8oakm4u3MORjJ4WXcBtVM0jFAvFPjnjwumpm3Omznd9_GcZUJeefIZOX_rPCVY0-lMTBRmO7GpxAiu0H99y7X0FLxcTCnz-4x9117QGSpWXP05quJgflopVdOUbb9Bg3TKduQ6UlA1_6iknZ4BYTvJ5pys_-8XgAhAHzdongOP7PRvSyS0ll3GRni0-jM5ZNez3X2UiI5AbFwISmGOFx2S3HnwSDU5b-OTf0nmVRRFugsjouz_zxmREn9hzCr6vOyV08O5jlRLWg22CCIYRlSeT6Ui42opZktsWNTbfPk-xagBkvKFSAzzl-OXc97FR7_KRWnYDC1PHFIzyNznb8BbF2dE4owVwTrTtWeuyc9b_Wm6zrYLAH8Qc8ESrDX81r4X-ohMgHn8GQbBDeGVfrKDN41LJn_q_HORuAyZH9BgSChbkVJ7g016CkltJPGeLc4JJJNa8GUBRXWPP4cvleTiWFKYpoya54boug46vlggB0dLxpHH3uiuKDySCjUa5950R-x2MAOtUQ0-GqcdjGyIfACXJ6lDKb7YaUna8_7GKqQ_C2f4J621GSEW4KC-GDAaVwFkKs1EaKPtTlewoD3Mtp1iVEQ1ZI6lOebnhiwjQabgUC7ftql1GeSmIunCUn0Psf6C1me1EqbovPxNgaO_yTHJea6YiDjHqHmzlIhy45yoTwQjd7bw41n9XTYQHlSRu0mUSYp2DIys-dipwIYiWkP4udefy2tgBVOFLjIf8BN57WfzlFYwbp49OG1xG2qwuyULnoGVrnpDYqrdvB0D1TxEB7dWHXa1mnSn6dWnA6VTrO_V4wi0DUpIE3d5W6R_AK7wxF1Ygtc6NmrbJA24K_sEEdASCkYmfSa6nIi3s6Kb_X9NtE7pWkPQtrdXrhHPhtFLUVtt_PxjQEycOr4KePAtDPAscmqAJhXjPdcPElJYyUouy0JN5fgiUAMtsd28UI-C-hD2YHSD7YtsJoYr69oj3wOGfn7VlePDHJj29XTd5hLT_uBNI3wJitb06AFFpxOR5LqHlRCvnv6o6y4WMaU3yuDoS6pFi3lk-EXzPDozTrOGunZwqG98u5Dya1-6ZQ-ldqzFVe8xeHqrLACmn5CaZMCeEifM2KTCsHVRfax1yMrTOCejXfS3qpM65dnEtYqzGBfnXMN_TawFEWddlTqrGx-Kd-PXnapkSXlkbaee7TSUOXGRu_bX3ADZBfG94gc4NAUDyxnfg7YYy-nsiuzGwTL5uWLFXynUan270Tla8IH7wWk4nRLwn0iMzuGDdMz2SxwMvtpew8KQCpbYC-xNNZQ0OykCr7aHORXhyvkn78lyOnroUAry1cIHtVp7_0VW8b2fo4tn7DFfmIDpdC21rtg1iJ8HMV9hllVFpI5BWTe9WslxvLcP4PjU8KRkPHEottRSs2OSVoh8P8Yl1biI6SlnyBYvGho8eoy3b3_O3_U0FqPcSr8yoIAiM5GtiWtFx2-RjSuVMxdjK2RIHvLsyzIL8Jna0jxG0LggPsflQvEtlOONLv5UX0H8sffQ2hHBHO7lqkLMY5Z9MOKmSQJ1k9QzJEF9c_rCZdKaP3LDb-JNOivvLOJfsSoILyvbsPbSBQoQJo_PIVw6UudnwMFd3SjNWrLGfutcehCyOW--IXlLhHgrbAtloqkN1TNfZKMifv3-BO7FKTykeRKz5qp9tkNLQ_cFwDZ_ONydxXV8kuYM9RY3Z_ZbLZ4forAWl4Kgctcnr_8fki73wJXRgz_BRLrh2oQelrNCBOWbTt61vpH2cq731-NhvW9rru3CylM21F4rfquj_YcnDHGl5yBdhDdBYMZvZ-qq3ubequNzjfzVEIaBivWyi310srT9rrAyWB4g-GXInm2glc63qfQGChR0GUiSNuZHmpHCSyAGRb_WT_qHvsI8aJ7S22uM17ROaGm8oqZEdaQrIVawvPs-Qvaz59TTHZ9Xwb2L4MW2NGXpwthUR1oRLgdJyvrjzGcsKFs6TqEKVsyqBV65zyGJc7CKyCWluwljao87G16I6cu6by8l1OI3kJR8-Uw5ZH7GNkwCsymeqU5ePvXzEdKQ1vA3J1iHrWa0mu_rfQ-yuWFSwymONVG44-QCzomAySZ1t5DMycQvQnGXwznXLVdth0hDpehuIJ9C3UpJp1Q3pST0Yi5c2MR7Ly6H8cc1uWeVFctQ3sdxzjzJH7Tg6eyeD1ja2Ns7OJgvRVna2Tz-GCpnUbV2KGUwqhiVgeT9zHMfv-OCtB2qDI809wu6KWv6snqZfhwtHgpwkJlV7knTqsXHVtmNy1cs29iouvALsM-RAaHJd0f1Wt2oPMP7u97h_A2P8hsKtFkU7CRUA5rv29gI-Akl0xHLYBD7CMjn5uUyGH3kszEF6BOkORcmioPIa2VBqyYk680_juBkiSKJw2ROJG_JoKIBKh9VD3EKD3nOBJibJK8bO403k9iXds8Q7h5a3RfIt3CWPYJ16g_v6_KwumODhfdGTuPRrsCdb2xI9aqK4ZJYZMi2dczAUJI7ENTl_pu-RI89tKYOBFPGd_DtYWYd1K-4o9sF82OuTb0AsM05K-yBbFu3RhpnYTzLBbDEf74ln7P93K8_TkCq0VfJXe59wkL07BANIpeCVNFESwoc1d0_MT0-OMUMsvt0D7lFY1P0gMstL-RY8UJGDCkPMzziUYSlfal2h3u8jgEMfTQz33iiWKuOJzQ-07VUGJmDbL2_bMBRG9L03cQVx92cwudyg92s66-pGcQBlkMFzSLYY0lt1IzmA_TvWLkB-wKfLo-pcMRXbXTTUGttwhsfx2pfNJVi9xcMOk23WWsGyoH_3QA7BOT4DfxwHx8POYQK-a3381R_p_i4v6wLXxiYmZO22JhSfXDoktCMOFQ-ER1DwOY2Lq3hUqXQupRpdISqF0N3wv7_b_qrEKPa5f2poIzxckmFUMOEYe-edy6Abep3lHxDvBZmUsPDnxM4247PI6hZ1NoKF5iyG1F0JHlIyBnwTDU2YDhv_WKNBhIFA2FbFr471e6gN_iSoi39DgobEWjf5xjiOGo_048Sior-LFYUp1OGQWXxPrYQsPzIR8vNpthrqPUbp4HQaHTL5XqA-mWPq06H2GB-LmO8Ek8-2oUPBn-XnWNfxPhb4rZxq2_AnG9a6C9pFdKChPbDTDzaKw82Ecz8tRvNunVWSpuE8BYKX-cG4a0z6rDnYd74A2H7BL7Xl43pdSbGvzlcR2PTFBfDS5mG5v620FCJ0UNUmkwfP4d5tVNHGDVtH45Ear9fLmm08SBZoNzkieMW1m6YHXeu7ZYVXIFa-X6JowL3Vi9yXvB9-hn0m8wRjE0HQiZ77pXabi54NtyI5Nincr-po_rmF5v6cyjr4oW3GOzugIXDRtfaz19l0gnrfDvriXnLTXnWxRV4Et3o5bhPh2em4G2CSBkdr-plJaD_bwlpZxnh4oPD4rcpqi6LrsXDYsqije0Gabu40tyRqK5oiL7pFlVnS_KekJjEel1oxSsXANghqVxVM41ShMnEFvlOtnn6PxLCEUXAVauvKI9R9O6HdaXtDYPrf-tYF8LLw8Exb_NpCM_Vr7lcGR6h1xddXsHn0TJUp5K6xjaZiMpcZiW1h8bHPk0Muxrpo0G2k5EcdI3HgeUI0xC5A5Hbvg2RySkTa28K7Wgp8sv9sE-6t-_bEh5xAZdjXmfi47ZB0VdOnq1vyr3DXXAH0XJav640IQA69HIZO0TMhKPkdMZCdiGdi8iwYZWD8qcfGiAfbqgX5b7erXG_RtJu9TtPPOfOiywCoXq_bQaNRSewPVW2tcV6eX0b1xWk1BcBHU3dSGkVYjYdJAiZSHXXsJ1WKfWsTR5VirGzkzTPm_bCJ4c4IXXynwT6JgUNekYNVG7sps9UlIyb2uvpoG4KF1laUHOLcfZddysCpBwoKggT6KMU5_eErwpRId7_JUHQnNTpCJ7lD0h7Q1u_OfOtacnvX2LOJwXW_zFZbS1h2jdbzxLmyCRC_-qqi8OdnYwDBZxdrg1zNhO0beB7YJAjcRFdaTPsTC3DagbsWEqUetiirJ-w_M2PsxkLLD4fGM08C6R2S1hWHU2wS9AndJgPhLr8QVkRcordH5NC_71iEvPpo9XksO2IciOYkqvy19kwKAlEuK2iP7EOPKWDgKMrxw-3HaB_lJK_2SATF_wHcqAt3Oi8wE14tsAb4_OBKYuU388z-69a_wi6g-9CJuM3cPScvF0w2F-oo_H2OdXGt1kzAOnUHwlRCvJkrbSsEnUVpeug-yedrQZ-f6LAXquO60PFcWahr3FVp3b9QjJr7lzyIptqoDlFAKjYiefT0JcIeOwSd021xbR58O3XrenEiL8QlZvBNIKf_GgPB9zvwwU8Fh4olKP1CK3dy_Lb70qHXh0O9rnnkbK10grQI7HXgepTqF7HghAGkq-pvTK7ydM6-evy4lPbUYQujoLkS-v1AMl7Od0W2DsYHHtYPSAOy8oam1aiyyUHvu_F0s6lhD7tK9xkJ6XtWVf8sc_SYwXqRkwhPWmL_XTR2LhnB1KOzZa396zZfnViK8FQsgReMVkudrnLiykUaG2WoBY5IadsKZK6c46dINqH_JPoOWpMege4RhjVMVxb8Ryu5dmG1fAlgz6dGwXbnNY9Pfga1ur4TPVAiisnhWIjxSHaatzu1BpXsh5HjUAbQ7YPJjG4c1JsTEsO9pBQDF72xLo1b8V1bU827de1tHzdkVKFCcDU3wv8sSzUsm1dPYzlVVwdqN6Zlb1Ezk4TdTemuS1ff7oQBosGpVubMuSzA2A2LwWJgid96of5SKJtn2VGij6WpDQSzuTFDW5Weorkn4QdnfQdyLrOSF0ItsEosjvG-guvNNtiOIE_ubyTVIsyxjkVG2viU53Ke8CiJW5E5rOQ2ZyHCGG0SnLlst7guQuK466359rurWPJE0jF63VkyDqLegYPPo0fNv2-4FATnGuoBU-9ZQlvBafKwMW2EcD_r91VsYejeiA5N8mqLQLz6FT4wGN_E4rmF1P6Vyk5AVMLCbrAzYwN28eC5bFpTCFpRh_pI9bS2oonNZEJ95Jp2JpDUAsxWDvDzES0oK69s6lR0HXi62vD386t4u_BVqNdnGdqfBberobYzyfEi4OJiiQv1IxYkpzKEifgh635V4UyKwUGauk1NPGGeXjtB2ZlVxiy_s7XoQPVZIhelC2b2WWslA9NrzvoZrL7YsXuU7S5rax8l6QMBtCvP5fWHULsup3q15ZHDzjEPm1nAurjaA0s8LC1x7Uc9eFve4mOJgjzcsnyGfCE0kQu268InHeINLc2bxjs6rWdwgdOIbVJN-uI9cPw2pcud05LZwUTqDGHTv97JFUcb5NSvSe6Qzjz2ZNX9WP0Tr6LUiiSmzbrIJ8_8DTDe6IeHEhBz6tw3f2iUmLz3PM1XqdIynQuJVybIT-ARhw-W8ldiJ9Fs9EwxhT4dAbMN501i3KVqWxygbQrvnYJkoESOkuYptfxlg570psPhzw4-gdhCJzdj0SMXfwFlg0p4ynI4dZY7KSBU9lQYe1LDab0ttxZE1hpwXFgiOzSpchaRfqwjFg6SVfJil2Dh87021MmXxAA-ETXB55qoCBVV88jnhl8aZMCBQyq8meZ7QTk1eHFvgerSvnRwXKusCTdT4W_nZCNxbVEwYpRminLQd8Jn26LPVIFcimcRNQXcZI9FIqcVUK8CjohPOXHcOEREBY6g_C3gjZ2Zps7bTs-_NakNqyDmDB3pP2IDm0p0yNpwnJBkpaJXuiTZ4wg01qTIM5V6Z_Zmb0dK6wXht15h_qzttogZSiEePxYuck2X0CDjK-rO8phsW2BXM3Op3A4IYVKR7yXfVaicSHbwoPz5NM0RRld4_zcUHtg8EN7HH43yclBOyrPzuthdcp9Nue-xW3CumecZHnYAL6d7Uj1wMznOv4ZQEFqrdmy5SJlMytLVzyIkV4_-JRzWOG8JugMoerys8SDSxEGykjHtNnOimXrVqA9blLUsL5vOrWZrdD6cGyCgdo09nywY-894zDOIbtSTA9WkY5zNhAkxavnIJE45coZx7lRsnJrqAhUAZuGFE-l2yHfLFOE_6ZUNeI88AVQIrVgKKNbyKKOaCZD7q1nFV1Fr1HydTCWUb1AWUvbT95bBAtzej84SRdp-H0-0W5mZC90YVVr75xi8x-GeoSHlzPKbua19M-13BsAeXB6DSi1KKyEFWcMQb83QgfveFMIbdC4KTs3D9yu543Gn7Ct4sCw9Xthe5czMH__UZD57T-W024nJWw5CwbTcFG3iHi3jOkbrFJJAEGAeZdTJDlT4HKcCC60HdsPyv5UUOv5j7LWVIeGVxiLX-6ybXj-UWMHfwwEwXJFtlotiS4Uz_1P0hOA0q8AtWaJLUHK7dOi_4OiQ4joVbcPKC655cNaLp7eKnrDAi4ex2XXHcHI_AfclDgxmK0brkW5i3NTpBnzIYoQKf3BBiK55rEOBNel_CMiV0evotljgEdSNhVZD1GStD9gufC-kkeW14bj0YtP1Algy5AG4QPb-qbwt1qNd-nPyPxhH8p5GI2WofyhQpLr9xLOje9WDu-r5sr5WwDB3yt7p9j04y2TelRmUgeKF9rXbWVoM_5CCHuwXqGnrV8AMXNZ_S1cHmW6pVKv-EmADb3CxHGf2R-cudxePVXcQorzmq62orp6AnXpSsu-cdwWQoP_8yJWTtLY5LylEFCjikbI_MAN-sMtK5nxEdMNNXTZ7YTx1YultfMHKJ3CxRbZj4lWZpZhPO3dDlKOzzsAqxLaodBJ_TxxLrRX70kqLqcpFdi2BZEJKEqoY7qvOkovCCfgGVrmoxVH6X1FKKUT08pxJj5R7XvH-LfZ6EHzodikYPBlvWiXml75ooSQtyR_K29qqzDWjvj_r4zxRbM_Xe5RgPCvzLPkbJCMjf8G47je-caR34jzIF3sLBERgpKE38AlcXwqz60to1IzyToDb3lWJ-jcv0-SvosIc6AUrXQnAhL1H4tgnEm69C8e1OUBtAsDtb1oMb1dZLeQWP9JjPFJFJPGl842m9NzZQoszbIFDDI5WopE1UvxCCG5Tvs6VQtjCXIj1ig7XB65dNIU1Qp8n87DTqfg7qSaVkWvxymOyXbbRSckUTNO59r8r_RBDLbQZGy4kKZx7VklJkmMh9LJmfhFsVpzPOoq39AiCyS2N9Yma9979NOAN3B3sUfUpRXI5BlovVp-Fe2upncnkrb7a3iVWEctvKiHvvSVZxpKqcP3p7O2qLJByr-kf50uMVc-Nfl1WVnW_b526yMZ8JrVuxWVR74yvQFuQyeSyjVgFR3d7bCtAT5eYGUYAZfYriLYN7kiWJqZJUlnbwjzqEt71nDKOMBg0joKhugsfF3J4VTXv6on8vFOKTbmlW6FXnZWVAfOC0wvjd3MVeLee3WH7hU0qcXH25AXfkaF23pU-BxmX_AGFNsJkZp-rTBlXvJYt8fKsy67fu4CinEn5HGx1KlVV5525KaooMcP2C3pUY5Y9MjGZSvelxa73R1iFdCgfCUhCdn7IIEuqFKL14pWSFUW8sIjXk_yjuDgK46omylZSIUGSaGSVNEeupKsChvhzOIQG3PrN8BRquRk4DfSVwBWxc4WNG9oiKi5KOsjI1tM9Uw_0Ztd_rJiFiNCQX1cSChGE_mU5YuL1hjTdVtl4NPCC3EMzkAgepMrtpNOjlG41fqdQOXJyk-eKiCCMFOMF_VWDEBCnKrri9IzLDBz08nG2dKOXXiq6O_VR4PIr7IF80oZhgv_7xMRZgdB-lq4FKgXrszfeB8I2pubBhOiBqj-4SSRiHLpoZv4ksxuOxDh4wG1aGfIf8FQeYEBt_1TtrSZb_geYWmCkXg5jDxJmPnXo09mTXClaPtAmju6xlLOEYnDvsVHGYM224obxps8dCXrt-0p0iUxRsYLGFmy0g4LeWLlD5Cd8ann4lFIUVG_eh8PVFR75FzBNH3buceK_VIhILDXlnp0uY0HpuZAI5xMbjxMpkv-MfskHohMAoZZikgtlwU2BY_bDmswuJ9PZVtsbcfYFTrcttRKSxfhGhyYknYmzLRN2HTyYsOiR0Kj8V82cOtovjR63ad7GodQayh6Jck_bmxI5yFJa80kkZoCpkrs4BwiWS_p1B-p2UmH7cPZ0PKFnMdNzIdzDQsMV8pF4Ss_YjCBqkkZvZMgRjQgfQDCIGLSDEayBWrvN5nAl6C2kdH3V4gZFFkhzhUSDwy2h5S7HuJiyCIpHaqrqryBFuN5GPzYFwYbZrdWjmDwFqjoPdzjO9HslDgTMItxYSyb-ncy92kBZHZwJfXMWcEo-ZokNtIQJaUVvNXn2xifc83QDHhdxhnSIpYD4ZvhYtwtt0bYfIhsDB-vKL_S-q7r-h67QKL-3kL3de-gXxi23qtZKJ-sYrKGHo924BXE_WfkRprEGBxC_MPaNzgHVuO8R-7HQkIjBwkWk2ZqWl-BP02koQnnjTfWjY4E_rV5i5MDAbFKfhSOxjuJ4GfBepn5EZbD0xPdNUf_iPa_Q05AdnlWuEvQuiUZ_e9WneUoG--rWalYoYZkHXSOOeCQf1rrYe1fLWS2UYVvdCmWlCfCzLtxQB-YS0a5V9YZmeb3ntVisi6lxsUPZzZy2o3MO6A1sTun0WUE3MtU0sRsnkHFA96NdUfaXIs99A7mheLiBo6LpE56_VsYQM-mIfVkUjrNcKYqgSKYHBNaU4Y1zJD0FYyP0Jk1VItkT_8WwlvB_s-m2zAvwHhZce06BvsnjUlz92TrNHHyHJ-TifBvDkT71Wtv1iDgYltOMtLOg4Efdn9JEAyffKUwvkgAAo9xl4-TsPjHYYZZoGW94M8BTHTTW7QleQpsJcqJe0OUlJp-m4lM8KmVKW3SX2pZclDcRyYLpZvO77_vDDMiymaUwHn-admsMjC_JO-gr5Y93acaiai8frTNQ7nfhNXCgtB1eH2nURM7H9-4P1ESw-0qUGJUnyOiwDd2MFY3Dzqq5IzwCFKGiu371qkkzPB9IY3TJhwkiCmcYUgQ9dau9vJfu8nABP5dMW_Nw9T3_fVUzTQ8p7r8I9x1ZpvmMc3NpuZHMkmYGJYB874Y558FqQNUMy-7l11TlpE0hp9kjgdEUOKHhKCzJldOzMCRiVocw-tkxMJAxSJy4NVN0CzJ96WPofRdnHdyfp7KQPvLJtqk5p5hsQE7uEoR95-d_sTcMM0454V9tTcMimb4rhMHN_y98-KZrIxQ1sqRzZ8Z4Jwggo5t9lfL6IECHGp5SHYyzctWLUuoNV2Ij4c5cb2fF9ToN6MEb45iQUAek1-ECRed2Nn_PkASRjWW2CLH7jfDhzUP6a4bRRUibX_mM5RopN9i5kc7aKrsp-E5EBss--_YWQhaaBFro9jkVpipfzK1IdAys86IiYLHaBWoZJR3J8FHtqbKvveeiIdOqQYtldvA1sc9fmOj4o0hVi2DSHZKrNYL6WrWgXHv6Fmi6YgofcBTqBEQMcbPtEzGnZKexNAIUblAFy8f89AevjRQefw1PLhRXFxd2NQRPFlGCf9TMT-VP89yq7bG4HNADTnhiwpfrI793i3DnpftFvLAAh-uUJYfERPG5C9rttG-c0jQkVyhP34y0lWHeFKkUoTlhbDLAqHXWM7p87X-xdFf_yPqTIfGzihadoo6BxmRVPu9-ZgKIw6Tdy3c9r_XnHLUUrpSdC6ZNUUepnZS-9M_AySkavCDgz55HukhQC3liaYAzuu_NU3DnkMR76cI_zLMBIIWjWbzF8-AI2-tywAoZ5wCjt9t5ilE3do432B9nDhg5oNid2ogpyd7Yy7gkQL2wJqbu3Jr7-tSSYuAh_j-K3YbL2zr3_qpxm-XQMkRMlVHWVQx8w_Vh05I31ymORHaZXbQNrbZg4Q9wUdyHI-Lc6wAoDisjBlb68OFw8hrnY7JVnm3fXJGUpYE2xjmYCFb7QMBcUMk458B-eiYVnh9xQfWgL-iJppPo7MgdaAGvgk6anim2coIEkAc4OT4fkRlCN70Kd7MljDJH9-3WIlKRW8t6e9hHUz1aLoLDCs1IpoXoUJhX5hIYUVK_DrVAAUvqDE-AdkFZ3fKGnPbKa_CVyRl0tGiiO6ru0RzEsEWMPQgjIBspww0TqGaA24nGK_1FM8d_O6lQ_oaXArTXYECBrgCd9O_pr3Lm6Ztp-sVI8AMMdLkxy6CS64Ps5axqe1t5DSy3v9Rtq2v11R0SNr_uUQQZv2eW7uXUjuwDYdhsdD4zCz46cG3rX5_PKGaFFPwH1pYs2mfPPhM8sqrj83544ePyag1h6BYsGi6UaTrsm-450KRQAMTtABOA6iLrszQ3cu9Mlh6vqXwv766pdedZZHqVuXPB52MGT8pb0tEoVbBGhFvprTm2AtRaKDq7XiSCCeSZYSq2SHmHmpZBRTtaKqiInFHZjUPE3SFgCTD3gusjPWgKWc4pAwxukZFSTmkhHqjCE5I2DVTghUpS-sMTbDpra25rsvlyKsVGvGyN1gZNILfjGMyvwTFy1lIrLlRteHF_5KMnSVIHHmSYBlWAuS6i9XTx5e_lO256fb5Xtp-5QOsSfGInlUTcUYzGi6TsfGvg7cXA8WouLZs_kgRuUKprvH7HO1v1r1EstGqsczi9xZh6KDefZruMOcYGO287IZ3gMkexoF3bKu_SbXgWer09lf8QpUYN0s1nVvXIOVIREFc2mXbMDct3Wa9BRcY-RhZ-u7z_WiALFNHfjqi6ieh2bZgyAdx0G167uK_Ih5EV2G-vN__enTlQFCMBknqhKEz64OYHra3CCgKY_JrvxsnFCFEo6WkAtZ5Qo7KPHLppjui3AvVd7eWhZlkjLGkY2ywCuA9okKMkFCxUTUbEJ6p70Avpl1OuBjRV5s5pmhDOg-5eXbIfJR7iWjFbl7SlfNUpO40unuzqM5wF-LxJGBylx7uo7ZjLYDD6gpmw9ej56P2frWyW_UM3PTipNfH2V6jB8UXESggtg8DrGAuqqKnB70u2sPdPd5snHaTI9Njgr1HSSiq-45SodGGBnbIZtAuwxURMgqOv2mSIDHTrDHoo-Fg3TVWeQm4MSXeBFExVt1KUXalGlu6dpoK2xGO0FTrkbLRETcsbpShPK_uJVER-JY_79GgqWffS7k0aUwxqJT_D9tkA24BGBkBWvnxcPBNr_1Ak3VEm5YehR0g2cuS2NdMet9vebH-EsfITbpi2mJmyxGBgZdZJX4rGOq0C0Zc8czt7V9_z7q0_Hkib0CrKm4R8qkIK4MykURN2lkLV-fUrB7YMEZAJfk9wtvXFSQM1BL0inu7uPbF4ecu36g0AGUOPga2Djv_-RCxUiAOMEqsPaEYPg3L7Cg4Ib5CzZLw1H3HIMuZmHUrVjqXCFAfHuvHohcXBZ3kgW43qrEwzuP9yfDYnZieJysLuQVjkdtzN794C9R_6aI6lU_dA9SKnQ17-ZI0szPNIyNOrbRHSL4p9E-nGHoEXP6gPbH2Xh5PMLSSQ7nXytlLonN-rPDmxUtJlmrLXu0u_t7P4pXgKhRZnhPnQe8rCeKLv8uHdG83hcrJ6ou67OCyLaHygJWsHQjE0aBoEiEXbbFHK7tUlY1dQca-GSH4pGlB4YHxYMCNDPP7DE_f0IBHEGj8lE27IZZKryHuiL-yehGV92uIEPnrW__xOP197PNo6bqyr7-JZYA4AmmZWkAWeLx5h0bXAD3UMY8arJpcdefhzrfIHsJ4CNQj5bnjJWxncX1ccCIUA5wMYF2WODajG1EmJEHa6PAeA_N_xIu2ysl7GHd2Sm_Ij_bhB2knx1ZCewzeG0_7mQDEeY-eephYTQrPE1uYhqkA69pnYgjlyxEpuudYefCrjKfZBNdQPUwck-c4SmnOY4sTi5D7mOkalgvTuzkdwPAXxF4faRivpS0HHbjRVTvFxmbGhmv5fnTpEmt76Hbi-Uii0g8ivZ4ib6C2xtftrTLtEwnLNZb4a0PIT5wSEpQKvLw_9w2GSvXhr3_453BChedrzSFKuCPP-xYqJEDRRTGJjivKhOoM1-euMmiIouu7bkDkOZAhcPluXu-BfAvil2yFA_zdylghpQA9dt4obwha9_zDBd1xK94rriaaE7twbFqJLUptKJeEDKlxoAyEHCtLUmWr6AZaiOjePOtgIC7LwNdtk5OzYqZHpF1-pZz_6oxA2UDAEQ_NsbsSOsp88m2Yz8cdp0wsN6mlT-1MmsIl5vnTVWENO4LkCMZ-JK2-VtW5V50EqzTEnDbTKDEhpmrk_z3VYUS9rT0dr0lO_hTIdeqUgMYJO_1NUs1INLoPEwQrEd5QqxnA4T_94U73pl1vZ-SsjFIGA-1U197W2PV6NQ3xRDKFzPvFa9ekY-qDZePgJphVSuOm_AWY1tJlopkyvsAtsyn3iuilwch3H-osS4JWEls1ymPZZdPz34Owb71X3QGtzNmqsO_DkYgtCwlDHwCukXAPLIieZhYv4O96T1V6gihDS9N62xgzEI-3aXWiTPjnLDCDaNtIqpL1-fAAS8nKG4unexX5Zzqst8wuUtbxQi1_bAaTsqGTm6jMnlx2FVdwEP7iyHG33nZijKKayBHx8tHofSGfQ1K1kVNa77VXZkBuNkT7Nvy_7RXGMvJkW1lirb6C6twXZQR4PqJzn8z4gDE4aEb9Md4alh_aamIMLtGJMQlYimhT-Eg_dvtgScNcuggkEwPqvCtOd9fYILYEo6CVcmZq_SYsJeMjguI16w066W-ar0xsO_a7DmrERA_p_VDKrOpQaSKNWV24_FUxy9b-_QVvchXN-h13BGrJTn7ASz3y2JAAG9UPPNXZRvsjoCQfQXpn3yP_lQulnPOnecXPvmFj5qREALmrBZAi-S4e0aJNZOsXYEf1Hjzqikuq1bcNcNi_f7OK7eu0Vu0ps1SaVQVEcmqaZp4E6g5SHuhtk6ABe1CC0t2SOtgElDgvP1bIQy7RXvUoImWyMvARBeX67pzFVVr82WmqqRYmaEnlhpYxeaTaNxwXsVN_DA4w7oWRAoDTp1pOScojoil_NcgyjgFCSSm-k-k8YJpE6Ph3JTn9xb9KD2VFiEv75QxUyOpy72OUpWw82nZt8b9H0TKYIYBqMbOc3kdYygeI4fmfwl4fxdgCOYGjjKrrONQXEi-R94qq4YbSgvi9gt8rVwGP69Q7m9x1I-dpC7LGwVODE9At02hPVBg9R8eCxLoeyG3zxr63uACNUooz5EuqZtUQvAW84cOfKGNwmcIW85HlpIPVzO8BGBtHoVM2XLkh3-FZbUSCuuLVrAvqDUsXaVL1ibDmUbQML928GQSfdBTPMitt1iVJajIXxzd36WqVOiQudCme1-wNFOXUfvrfBLRzDWGWpQVlSQu0KMfrbbrcRbimtQdJTRZgHlsuWDcqL0hawC4aiyd00vRfxdnqD_2ZilNa9I-C6yChX6qBDZcCRvdCXsvXVpXKAAb1-fNyKbNEzMxPcemSVklSMSMpyqhmeYpBHOjkNYWJDI_PYRh-4TObaHJ5IePhin-2r0JCBLb7L8Vc0BAhx1w4N2MCwVh7M1LPgagZjLzj5djbq6mb1FbGg_XGGfjiM3wZ_UAcb4mJQGeigK9PtxAICa1ttOeKlw5AD8uFO5MHyOcKfSxNpCF4ANHsHja39uptWIBrfj4u7RNUDu2gHr1VkxnLetCJRacgXsHP8KHVuY5VvH3ZsdUXFHltTx2thzlp4AyVLuncJWpEjY9fiIWv_YZjAeNG6oYKmXKl2a0xQ-xEfGeiqOjN2L_To-VJEiT7QX8rcSkxokxvcymglD5XOvdLMCSlCZPxyikRJbhFCktqzzMfafF1SkUGx9xp_bpHknAhTHUPF8NeSjAYt9pzlIqQ97nuHL1slGJH8_Q3-Qseuj3c1ZEkEjFDwW_h3jWNXONsyAmsE5eYHUNJRhpW5_R2o68YJ-s07yYxhBmD9bwrYeHx5hlGXcYQX27HUs6BTL7Zq3u7QC6Qh-T4REIG4oV6rbowPF5sa5JjObEmTsU32gSJ8m6lv-MVu5t4b-5k_oFi_OXgsEhzcB75R_Hiu0T-MKIhbTufL_BwiNbWU0HJRFhbjs6wu8zSwN2fL34IxtIHbltymMbHF1RXSI_T7sIiPK744QtU-RGCCg_a-AXvsfdNcKXycNqA1knxzEmDK1zMgD3k5U9VTNL9M6koWClFD7_CB4q1QomID-V5JQD10IKz3zw55-1aim9cnd0gqKocoMfFZ_-nDYPCuX8Av3V0e0I3wiZUCYVmSG_cmDvcDbm61hnr8VgUPUpn8YE2KKdf7Lec3QfNoySgK3_SnI67CSW_99KyFtCzVQ8171qHmVHl6wmQHM0knhZKmgKdMxmDzRtUrwFbkXhGJU5UHwTFT2O3-DpkhyFCikXFolLHMAMgtMvY7-4tgHsz9ECaqBCPJQ-Le5CUWo6kxM9yFhSvkB2RkbpsfCPf4sxSGQlNWTLCUFsrkTM6ia2iqZDEk9KHAGg6DYMIs0etF8Nc7HA7O7R9xh1QCaznnzPjAKzqG27FM0KvWfkT6iJIziMJdXDLb2s1b3iqkwpVIWNJjUjfSrJqiMsvWkhaGru1xSXqNbQ9zYGKLhkAa2X3v0SsRjRKkxvgqqVd0secGx4NwCkujD-n61PMShe7n0gmwc0lr5iwIKaS87ye_p0-532ANlayeY0S2swSOlnVTw8M41gownFd6LcVx9bN2Inos6ncT5mrGprvPZ9pGBprsA1rmwls_OowAlgBBYTKbFHjK6XaBhlenIsE_f2i8zU-8qsjwRSmVo2hNbs0kvdWUYgV5kuoFzInD8XPexG1BniRk5Cbb3lw9HRlRo4_B7zDsmEEbIy1nzGDp6dNjCbGRoJi9dTYJmBAB1Av4Qw0qEhCr__Q9sLUg23twt445R3rCIwurK2zmkePpXxnAe3p-pILGVDEOpwY6J_H3VwMgPNfnUBrdQ-STMOPsmQoGRAQwFcepdB7K3YqLi2Om_enlif527pMQnY53v1T1v-986SL9qMenwBa4nNLo3pFQ2L4LvfdU1lNX8P38PhY27NUXPrNBjmDcOFWN2DqMZD1QBNum_CcBedsIqZ16jCsH6BMPwZn5n66-cp9ZsiI13sF0_sKrw0ibGwULAEima9spjAwoG0hu6XF2V9BPJ08AAdYrGL6UTRJ2tecvwj0HqeXHTJopePEOSZm4wivJXgr-c15QDU66bGWtHeh63IpswZuzh2EvZ_vf3vwzyuBOXILbJC5KAw8b6kMupr7fy4Kd0QaKUvYirmqiPfF2AgBmrL-23SiWmhJ7PajraP0Z39azpCv6K-XThYpQcuSZODGCxSpK8Tq67HK0E2MuEuwVxKtF7opJkqj5hbsLQLL_AYFInuls1wqS4BsVXJxHDZUEbtLQcbKz3Z8HOIIOyzT5jXXz2boWhANx-u104mmE597MK1qkpF4xh2A3mWTxTMDiQDzlQk9-reWt9y4OlY-PC8PggAqWBBZd95P_wD58BPKA4HN_mzIW00gz1O_kpLpMzn50KfQHCvCIgie00g7r2BqOp3cXpcZjSiNPcw2WaOeNkN6iwtb0yMppHHhZerQegyMWIZyTeAtl0Yr9UzBGeODHZzaoOtP65K9P-twhfpwjyIg4kcJlmtYmQ7IVEb9LcKcJINwsWhyawrN-EMb_xZRv4AaIagXWsnGuoUTMMHwPdlArE18ZISytqwYpORLNUxBcmMQ25jpXJUNoGCskhjnxGJQWExSxXW1_koY4QufWBc_pEwFWXfI90JA3UFajFMnrUkkFjwYeCAgpLYTWpA7Sq1MrqDSM8FIVOLN0957CooZAr7CpWALgtX8DuW_w1jF3D4K364q38e52jJ92K73ArPY40WYmcFr_Fxty5iiwXFLoB6yemirSlCNYQNwHK-6mvHjnEcAl5N3yKBKoQDh5AFZDAHFe4VMzwwg1I5g0BYR_p-7ICSRbdRinumR_EWE_LHQC94N_fIT52lpPMJtSP7znhyTrcuky9jtg3l72XcI3UL8GO6W1IDEoGsikLDKlAfbUZik4zllSopK3QTiL-79l12UPKoOz8ycZttQYXA6TNbM59ZpfnQ3es2UFg-WaeoLvUl4EdqZi7TqYSxtR9zuN1k8Au85CjKk55TU5Zf691pIwSuVYKfDpphEb8dt3SovRv0TfdWaOcoVThogepTymopGLMQStegXqL1mbW839jLkc7IRpUazp2zkTesIUmtHKbGvB9I93KkylRyU929RoO1vlh5HIly5HN_sIZXV7aEbdKJzDNyPerdPkCgTLvk_rDYpyMmxvtLEPIXJc2_s4myEJF5jNnjTbnhrZlM1KKnfgfnk8FAZ3TubkJ66a75I5LEpYVXZL4upjmloxEx7uSr-pOi9_MrboGkUflgAOm65nYTjUR4zq4LJcMzmfffJtPCQoeC73LrvgAY2VSpODjzxMGNwhNydva7oOy3tE8XFMT2iGLMPlZRY9rjsTL6JX0nNJ3fpk3Szf5ED0YkhIIJsN_jN3MkyiFTRyeB462sFcmXuFL9VAjDgFVkvGzPJOwkH5WSOUNoIhLCzv2BuHnfOpBVhhfnWxiaKCvV4x1JWxR646aLiE6GnwhYdxfoifCZFiPDwnb-kRtdl8mTpA1epnQDtcGgOZIJjinkoCXsD6cDpxOqv2InUngNaRSWJhIXBhjr83zFgjnCD2Pnt8NBSReQwDZyewCmoyQ8N238i-m4n3SM9DBGnel18SDJAuyrIbCyMu66bcXYSbwbHlSqlpTmgD4FlDWxh0pY_BQRgmqL__8FFXN-XY9OkJxakZjg4b5gvN-GRusZaBRlb8QA9e1P4CruKnZL9hsxgmzhZO65v-JiNVkXYNZ-s5y467JroM1sJuNANtowNTi04UvqSXqFN-C6cTzNm-d60bPvs1em7eGFIuytmLTT5eeJj8sPitH0IIwgExHKJqF0MGhSuku5ogUzNbA8Kitgst59apbKD7lOz_37op9-o0kOscNxM6RRB6NdYexYrCh3jJE0EVHcXWf-N0KlhHypfGap_EPiXq5314sNt3igHGeywPDRmywilVvtvoRLfbKhsDTdtjVktUflsAJSNU7mj8rbBDcj9jJ1F-HuYy2JeQs3qi3Bm6NR6lQzXdBPhuUh_56EClqRWDAhGC8_ROjNmzhZCWUoaIReMRQFiwdihLDPaz_Kd4cwxR_70kpVLOYYF-0XakqOa0ehTfIri1y3i-9aD1rqjVXuwL7cUJ98qh0MftigjPG8QLNn5MQB2-At-oRd1_UJamYagQtqzHZw6BytCKFcS1HBfBYJuU4pGPvFGGLWAHNsJ05f_5mJKdwsfYtxZ2hLDMJdomNtP95UznCCD4DXROfSfXyiFckSv651_FgAgwShBuOtXS_Z3p5OXof0UFMfhnaNwl4H8EAUkqlIoskEumPSOlIxjhB6CtGInUU59jX7nVJGRsSTOxiXrBNtREjBS7ijTyZmoaMHjz2wPUrpIhdAJ1x8O5Wfw_L7yEfywIIe08GI7X-TfpAcEVbki8mA4XsPfyBQUA3U7eQjoo_6RbH8LYFEvGNZHWStHaJaxNR0gseD0VheoTSP4gXKb1s3h-jXGuOaYNuoWM71obLUMnMewMbC11WfGRb_j_cJgeCt_98DYL6ZILdZsDoEe6_H9kTCKFHlVk-NN65gkt_kZYkTkJbk9VCw8aFSe1ULTP4G2lJkVX3b_TZnE6sQsfU0vfV04FN3n42uoHO40Bw0eMn3tBEC0L9vSkpziyI0GBdVgWuTP_iZpkpZKWFce6poay5fhAsueTzuJfAbHJdzAljAJhP0Yd5b-m_GYcDUYjLMfb1UsqWNyUDUQhcW_wCUacPagW6W79FrHdUeUQSiBNCsVDIWhKWPMCsqGglHjzewDZaTEw5IaEcMv5V8D9Yp6cfh4TSn3NSqCbM4MARIoTqCiLSX-pSFn0KhZ9U0-TjeHqHQpawvZq8t-6FlSjyitt5OfZPZMgF2vjxphCTm6Z0TNzEp3WWD1tZzYNg5vdkH9uGX1N-_t1q536nR_J9xMo3Qob9Tsfb4rnA7mQ1qQQlrlFolnZlNhDQm4JVEZ_TqOSQzCMfpG-eC0BlLj6mczYU-8HddSgHaUhSY7xXubqjVqvfUFaO1HqMVpuxQffS0goVnYjdiChmA6qcAjWAyojsvbFUcitkDAtldRu9MqLwWUDi-4snrIwJbGe4CAKYyevEJ33pmVo8NvHHBXBYMLKVBjOc-ogN7NJgnJhG_A6b0tVXnYCrpgw_QTuM7-hz-TBFrV8APxvjN5ntCIvwGGgdcqsSiGJEESovxx9LQXRpVSXVZbsvGXG4l3-3K2bUrBaYBVHrJ7y0YTG3iIqvD1OdePLK4yQWqS2El2zjaPnHdobJHJK0Me-Kvkk5IXznTjb8-EhQy5sj2r7Q2ndHVH_RehXjvKAmrfTLpLFTqHIeHNUS35tmoR-g7Cg3pL3mFqR0uKj1a-Oxr93_z4dDQHbQfTD9k8Q6_LL_ckNDwukgfssbTc-39ke6iVwXhDrM8NL9nx8svXDRLeg_HqsqE-deEan_aMEdFTQFJCBaVIooan47eu0cy5W54vE2I99qJ7WXaPjH6uEr98iUd-V0AlVbmwsMPPsSRKrtVqHivvDX5kOt1CHfijZTRYBgOGpOXgbDwPrU9ejemZGPcjecCBq0N248Sp2LC550tdxe0oxqETO4bXSsmWQCmR1txceLx8ANmvxjprs79kBgXqVZUdLdYOvLHLwL9GUFxEtOgP5KoWWn4WOvcEYo92xxtBNmiqJklKiKXFePafAIx-s1Y887uyiFeCga0M3Qvkcvy9bgOwU5WZJyK3Jh9y92-YVZBRSQDiV7dd46SmB5utFBxsNkMGwSVt5xwipiwfWa5iR8RlS7ptLC9v_sSHXlhkt9uBLI8xeOaDijpLdX6kuVvIQSWZxUmoCBYzOL-CqGWG5db3_xmPO3jga3tKcT3ZDQeMEvB_3cP6GZ_ZApOuC0qA0nT0-MQnrAO1N3rWtMmiJ0Yie-UyBql6NdMB2T409mPyH8gyD_uHcyP1-RzhAQbL90dm2VETtaFBhwHtHCkWtkCFpJyMj5MgAya429r8SfLCi2SBJhG2KbwWv9JavH6d1Vp9ITG2SRbYxJjUJux0c-j5CnD8mKr8EwbdJ7S9KRMqJ8ZsSS2znqxAM6tb8WjoXtcGQPl8Tz7n8ryF-ujswWqO8DsT02aSiTWU-1XURCOxriN7veQKlXN7WDkc6P3OXlb1Jw4wRwGAWfoz04ehNRVrp3NoKyR5GfN6lVAOEEfU1VHY7hmokykZ-5bhaMlM6p9-QLXE8FZsLTaobYvEayueSiNTRnvoSg_lcg_Mm6h7_i0VC9XZl3vYoKSMyhh-XN-I0bzJJ6TrnrpUNvexRIOCDbC4FLqrjGijWVx5CcHl-Xrhj8X7stHDpDn3MhqjxlS9m0GehH8xbwcK4KDj4f9R-wNRaN7WF4tHVZAYFm6p9RQBi4_oq1v3DnjcOTEAn8AfTYyl8J-kYEtHuu2TSpAYmJdh4jYz7JTvhuyqKrSFzzrQ9uLWMXlRJLLI6WpUibeYVaCX7oeqYnODy5q57lMap2RVyRHfswaqJCDiUeDmTMr8Ja3ZEK0tnqMs0l4WlFZ1TPqiVwHnoA4e9368-OIuEuVTkCS4xJ1ifjbEw7hJpZCOJUQXBW2P9ODQhU6WsScf2JOYWn2joA7HqnqUzbZKvOnGFdl_BRlI_Lgogbdt3DQ64A7t5hzbiiLdUQs_VI8VBoXF8mkxwoSwWjw9_0I3IVVosca-tfGiLSc7goVDYmbVoH1PfKRs91-JSj4ybIOMNOaydsq7WD7UtGaBl0aCsoNxTHW6rfz8TrbTOI-jFwxUimZ-z3SuaN48Mzj2UnlseBrVol9gBocTWIa9Cn32x10dV1wlpGlDrH0Yb9e5zV3Iot-5tNPaXlZ41LvGVqCuyhpV5B25GwrnZx6k7WCtJ7nmks31qM2HvywIqD8ONlbpnngZfaPlpFj9S2eJJRYV_I_XdTyFuOnQ2304f9cLG07dhZw8hwgCll58nhKen1S38ZrNk9HN01rIEojXx5fiVzVounjyhDGtbBdejEhyH-7AHvjPoy3_E5LJe_kT4P-dh-frw_ypX9L9a4-QOyinANaVYK-et8yjZaUD-4XDBxigrZ7yl5Gj2CoUS1iwvte2fPd6t8g7yklwrh-HV8HVZn9D3Q0FX-2OgQisPJzfxMCfGIME97RPR")}`;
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
                function setCollapsed(isCollapsed, animate = false) {
                    content.inert = isCollapsed;
                    browser.collapse(isCollapsed);
                    if (_isTouchDevice)
                        animate = false;
                    if (isCollapsed) {
                        if (animate) {
                            content.style.maxHeight = content.scrollHeight + 'px';
                            requestAnimationFrame(() => {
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
                            setTimeout(() => { if (!toggleIcon.classList.contains('collapsed'))
                                content.style.maxHeight = ''; }, 300);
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
                    setCollapsed(content.style.maxHeight !== '0px', true);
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
                    if (e.key === 'Escape' && isBindingMode) {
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
