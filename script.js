import { T as __xT, R as __xR } from "./modules/textTable.js?v=2.8.16";
(function () {
    'use strict';
    const EXTENSION_VERSION = '2.8.16';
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
        let themeToApply = null;
        if (target.startsWith('[Tag] ')) {
            const tagId = target.replace('[Tag] ', '');
            try {
                const tags = JSON.parse(localStorage.getItem('themeManager_themeTags')) || [];
                const tag = tags.find(t => t.id === tagId);
                if (tag && tag.themes && tag.themes.length > 0) {
                    const tagThemesSet = new Set(tag.themes);
                    const pool = [];
                    for (let i = 0; i < originalSelect.options.length; i++) {
                        const val = originalSelect.options[i].value;
                        if (tagThemesSet.has(val)) {
                            pool.push(val);
                        }
                    }
                    if (pool.length > 0) {
                        themeToApply = pool[Math.floor(Math.random() * pool.length)];
                    }
                }
            }
            catch (e) {
                console.error(__xT("Kjg6Ebe4N6h7AcL5FdrqvrqmEel4QXMQ_f3fblo5Fkz284RT8Uh7FooSeeMaw0X5AVf0VSTLYw6F1a"), e);
            }
        }
        else {
            if (Array.from(originalSelect.options).some(o => o.value === target))
                themeToApply = target;
        }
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
                let activeLevel1TagId = null;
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
                managerPanel.id = 'theme-manager-panel';
                managerPanel.innerHTML = __xT("-NLhuW0SzDoGSa5oC2gaNj0Z6dwGdy8hSTPk6ZiIgqs0JudgiJAW3IaqCRg6oNp9hGv4M-fl5H0HFYr31-GRVMwlRf6-izYTf8VMBvTCw1VWyy23_yIB4HQlvjQRUsMgPA_rPotI89y0UVrBHJvp3Bc60jKl2rC9E7_Yof4C-JtqkwKv4zG_Wy_lzhLKbzZTcTM4vQP0TMdXnr1wPVIU-Bos5o7kNWEHk72iWBY9boaeDbbuUPrBX7s4p-PcVd5sFFcdinD383LzyPMYAiqUacM45xr6lN0Z9FAvWTPyi5IW3zm-d9d4LwcV9q3MnqxurKph-_1OW6fbLG-t6ZrJSXrerKW3itfwEKQuzsNTfwy-eI3akmF8Il4OiUOD_8K1-Wrm11uIsYrCoMD8kI0eF9ZaL9yVIUD2_Jj-JLQus1mL_aBvBJ8MP7L30-ySvm6aYh0uQ6cNzzd3HheDhq0OfBGOSQ6DdBJ11XaSCoX_ieos1rZEiJQ0biGtuglBpbggFbh_2x4ZBNpxenR_TnbZzkRimEQvHpZ7DJoI5lOMthIviHX2R0cK7JZiWwsb2qNdwhBwCgi_xFSpTRrcaPyqItBIkWY0flzSF3FmVgWQHOP_Q0PtiNv6I1Ret8HHI5Vk-hvIHA3V7XkMMi89E_ijLPK9CXl2q59bgU5Hj7Y4uJY7dZ9ty8ZIj4yKcody7sX_N4CTYDuiKf3-nMI0hIIp6MaCSh37_H4agk6FziC1QWJP2QYUIJ1vdLDrQvTg0hEhKkCFfL34Up7orgZ2dqm9uxmUKjxFo3DJ0eBr4Nw_3KS6JaKdUQ1TxQrK5rZ4XSQoGMP72H3P2K2K4SiYd2PUCtOzW_kGduN2PYug2EBNfN5JcGig3nz94tt6gDFNqW0EO04GZJk9VK1sfjP6H5kmtgCzjDFSNl414o_oHiPCOU_DzyDevMEqhBn3UT9h9ppow4gvBfcVKFeVvrZSjJ_cd3tFJhD1J6QB75UJTubvBS5w5a5BWjCoQEjp-ytB1mTyrt6HNO9J7SR_MIJRTGFzKcCfHIOdKd5wrlvU5iE3Q5-ZUChMDj64QliinmRusfXdkxd3Rjw0zmqCqAqVmMvzKmaXvNwatKm2MkHh-lv7sxfDIZe9ypR-5iOpMzY-zqeQO0XVtyyUxgsNc-2GHg2Dc2Oju8F3BVXF9d4mT9FnrhHdRhzuzmF_1i5ae2FRnYbHSDmzwNS3owQN6qEp9rh6Yx1V9gB_44jS_msrkWf2D6wsgJ46xCUtxtlEQlf5qFkmpM2uClFindIOVXKYPFTZdKAoNA3FHO3kKh8TfBE583Gsr-r7nytBYczUtUo8QoR70iCqEaENNmbs9QSHoxTu6Qtsf7Vs2Lt_eIaxlrIQ1S7FCNZ0kWMjIzR6G8CieQpuHdY_2lNeH5tacO_qG_SsdkR9L5jzLwLZYcDVh-VLXsMJZLRD2GBb7BEweDSdm2n92k6-mdRHFb3sgryX9uLeScaeISXPpSzOff_f6lbZHnfv9YI07zhCSybNu8EEOxY3qQ2cIGDuf2HT5fouoLwq_7gY-l0_JM8PHkMq0AMJq8ifEzf2xSFc-0UruyjGCRfgpdllCKHNRFY98CgwaALUKV7LCKT5HOWfHU3WPxKFWx_g-OHp6nomgEZCpMJMI15PvXrOu5iQtre3NIUiMZ5E-IXffnjb0KEJ8eXNI1fghcthwU9RAMTlKolDkdwEMZYhmgvkKyXEAHp_AccmKOy_ganvm3oBSd2MVJDViDfNEoNTIUCpIlIF2zb2IAi2QZNLqNNZOCc95cehv-qA2itA10pZpQAMmtFtuMMyLZzbqSWYcHB4v8XhJz8I4OlxJxISmRS7lXgrGfiApJ1B_hlABPOnF2sSkBWh584BBKWDwQBV5zJ6UXpyv78Cank-AEEtpzMcKAXFQYA_a0yYmgiWboMRbddboGXqxi3fdhqqV2jfLcFbGOqIWRvNPLLiSRwRZN_D1rbMgVSznWYEVmiSw3aFQpRZtT0r7MQMu9iOEI34g2aTR60jdJHK1VonmePTsHuURFn4acKY3wOt9r9ysrf1ToRT1NKIWBrvx1sQy4_NVBCMUjrdwauMYQIJvCreE2F12wFe58sLqGp1mxP2HmSiK31T11_oHqPDI2xE4WTgaenGhkLxoG_bfnB1raCItKGi_PVtDlTwEakpRJhVB0AJBDVe6tvCqm46TzbBJKm6JmE78nGhQNDeOKaSUATsv20W6qF9JyKj3inCCa4Zm87awVsj6rIApounbSkjJuCYY3LNPaUEhIxoWrhoOggvPcr3HC_NQ1Ao4Lk3LC_B0vbYVjFRv7SZWNyxOeQNycJNt3_QcG_l_Kg6Rurql_f1DKk2mCwu5IWAS52vIOMv_74cos_UR9QyNlgZnTpj9l5vyZI5nKU--Viq3TkTbGSJ0pJDuShY7kB-21RUvpz20GZjlpDAug9wATPPnYPU_rHUFyUjQ10I6V1aa_6szmMNvXWmnBL5QoVCMV-kW6-QAwtIVYIylQeBCTg2pJH-5-2d0Rx1TvQiA4cqQaC3eYHYtQXbYziLVE4fBlDZuKb3SRJSSmRg6dwChBze2GVC5LHrn5xbmfOzzb2cyuvjsGjUwTECrUljiK_2bCXY5dRk8ZZeirK-AdBRtv1_1PdpGI3KkS8mJf4uaApFWUr2eYCFWOyXVoL99xil_SXEraaJ6CT9PvPV5geKgte2o-DL33bVvJbDKoxgmXuyixURkGR9i6fQo2lI-gPKIUThuxAYOTbWqL4gV0tjkXPcfFNPSYONEBLK7750caneQU9GpKNM5r9xjbsiBg4l8hN6tJVkllQdPtgOoM-WlMKVkLRu7frhNHcfbqeOyEPO7Dmt8ZiTA8u2F9GETyoJLdGF0lf3F24l7bMtgZSxe7MlCpMIcrX-6he8kIShRSpWCG0Mjug35QnHEtn_fw05potWVqXz8O6OTzHi4KFkgxyzj9V1gCjwW6TPKw1x0ORGEuzkOYHl_D0I0oTkzt5tb4HeL-VMXOOWHwKfrZn6pVfuwcYsp5-_YtEEVmZTnwyUX5zSlLZm4OYZMX74daiUEeh9RudEEMn4Ppc_Q1qMg4fhOzR3erpBEnn1wT9sRB7JnjsLeOO4yXWKfzThgY936w0IlSAqt6Cgplx3gEx5PFdaJg45JZQsUWS-YXI4q2L0owUE45-ur0fOQEXbJCItXrSrJDrY-prGgq1ithprXpyWicTdsETTU0sgVSKY2MpUvoSQgzUzbolRQeFnPteyiyWIr2uRFWAIf5LL1axc10fvyijY04AWM7Ty73sfR3_9GUHL0mlxWNTOf7xsP-T8Lolmk6Dxlm1yJGRt3H-pxhX0VoLDWrVFJA37m_CUuyqX4KK9_k5Yeyj4Y4qUtcfhCZBC-7yIHeO0PEO5uiQlTi5jg8zoduDdZ7-TMPvAzYB4KQMTtR7LlRg8Yos4tSMeMaN2j-VORnFzx7KTxDwY-LQ4cOgnpXMfn1OWXlJUDbJfnHYUvMvb2zY4eF3li8WDOfrjwOjPRPMSOziHrZoLXB2lYsVSBtMrlm7DJNEewkiQW1npAlUO5EUy5qGJTrhGuKIA5fQzVJ9_541peBIPIRaY0tHbUWnFA8fS8c_p9ZC-YhHombD81ql-5WchPkn7jQfoGQuYQ-ZxBKgZ8OavkQ3_MQ0I6HSfHmC7TzIEvrcUj6DFk_d_Rwrtw7Y2QUyZG94diVnvrvPIOlhzpNukvYLlvnIPvc4vVn8-Ba81yREZ2gIiViZrGLjf2P3Er0A9aOfuIvitb_eix9qG8tctNk7KrH8SoRmgI89rIK_-EmYHoGGj62u23Dh9I6VNKNvCQq-OgQ11y9Dpxh9jR3uQXlNbd2GmdItddIuG3q_OB07B_lb0aVseLWMTGDiiGadBKwEylORLaeNYa7PEy3ggzMRA79HvXVaR38sDSGBEGsf9AJHo0jJKIu7VlewG01FwwPVSHPwnV38h0jbmf2XVRqlTeypT84hEnrDhwdNoCYKX-sG_3WMuruDWYsMNMrsNr4doK1fejUtWfLlASQN6CdSWOKR_buuzkSRu7ZkRFt4oyMpL_iE1-Z1ziAR8BNtssKWHPSjSwXge6q6MuSPy7k2ous2CWpfBhQ65ElAPQwIV711lGqOH5M7VEHlr1q1iUHqQLEKZbV4Zc19pQaIJQvszpTeJBlh4LHy3L9jtSE1eaJp9IRla_c7YK8Q3UZpOBwvib7Q55Qr0xCyO6H2PSNcdGVbIoQZrS8Kw_AhemvseP0uWBa7vmXBv3ag6IVypIY2dPLU9K63gJ_7j-tAKkBWHo8VUEaWPRJO0fkuOyKZ3oS6H7Q1mjfNo2776u9fEwbEZy64DYFULLb0sP5S13JHoQkJiNDgRqOvw5xn-sq0gBr0oZTE4EIDoze9MD3QGhrOFzzI-7uhXLzXCwjdkJO66YPJosv18jF-EH6hsz_LNLI44fEX_pGB-qopovmJk5tXD0jCRHr1Q4Cziu7uJFHiZ5B64sBHtjhNWHrHtdCmmvsQXbtrnrZi9hzDu8Ld527XP9g3d6uWckk942_nyIhvfZOV7xcYuzowuik0Rn8oNk_-9ARESDFSirPLs4oC_qrrHsppPQ8bbjqLqONgv9nequeoTyvF0p-jXFWSQjwCr4oqf2eE0IvBOdxhWvXy2u0E9o2CFAyHAx0HQ8rv-vRKwfSyhqqlr_S-ds4sw5OaF0sZyZ128yAyxEn9aD_A7UxKtuKwZ6x6ggRaRAq8eag2n_Q0197kMi16mnQfRHOoPR_L8IzG-o4A6ckm9Vwt4QkDaTZyGz-O96y6CZxvThp7rdcn6r2q24gaBurE-i2J2INY6HmVTmXodU_S5F4PcFCcSDp-fEBzlA5dFF818mqzDQSgAg0aOn0ELV9m1TtFQVZfHtAlaJVg9zoCPM35xrK0TX_PgnuttIMk7OFq_bGbdGRvtdLm49QZlHiqc76BtZs1e5VygN7YsB3zFOjC2DwIXw180OC6j_20C8cyGE-BRxWDH2g_dD3N5PTDlmZp2eqS--Sw4qDoiU0D7tT57pZAj1l-AG8K_wY4VGbq_fpDLyBtA7QmC6wfbgv9XnrfOuPsiJS15CivQkVHWL4l8bCgD61Ya41pmFnHMCflizGbh2np3_YijFJAVzZ2EIoQAau_URhpU-6cNIAeCHpj07mzprZnkcRJFK3177aGVjCz7vOlTxm8Gh3XdGzcOPPg7xRwhsCjhd4y8_5zHBHzveZs9mKdYv9HQXKOrG6GRsfz5rom2cr4_rheW7xHgtrpyeWOSJywZxMVOZDUMPHephmR4A5SJRBp8J2FaCyh_s5tZRg60dOlgxOvQnzrGoJy-gBj9qBE1n3LZQ0IIJ5uqI6ahbXcrTqXF5iBMtQdYQ3GKEZs1P_Aj5bOy3MBXHjN0N1c2lWUE9TOY6JRhr1A3XI4OKfsPDxkh2sWEw4nSuKr09oqfN-BqJQXt_vft_pPhJwwDgpAnVRPUTNS8WIuH1V5Ua3BphH64sv9muUYiytE5b_OagZuvTRVfeBCLXSuR5F8nZ3qaKM90tefjbwBL3z7X5TP0UlptM1PuUl5dofPupKXDcnmtqzsKINVgNnNrKlm6LRiR6u2cAe-hMgE38QRBcocjgIEqjArnwpPoFB72kgIpDNAE5LmSqpRykxdTn5JKogy9RSiJH8V3yEX0yaktw2229LGXUUyXXpe-pvvi5zsplzrcogI2Ls3uj6x9g7qXy5NVZB-zXGIufT2M94OhKc99MznJJbOZFOCfw6Lmxdq0zQrb61j22PtKw5MLdrYJ9L4u0DRE0VhjSYZQVTkvTDZD5i-_-9Bzth2CGUPZY_R9slxPaO0Thrz5uWRdE_945--yrCDUmHx0oJHN0XB8Gr0pTs_CMddJZYjQXL7OY2HJFBu92Gnqgvw8yom0qcKrIOzyzN9adO05QqBFood7rbsZwNl7cgDUaayVJvmwCfzbs87ORqanc8UFbOTMhfipMggEW_N8O2wltYwDa4coH8j9wthTLTspWeINiB2E9QQEQv7rOtbGKpmOgPRV044OkE-VmtVgtY0y6Mg0FBYOmd1CDtTQWzMVxXQGbs9tMLXhZP9XSHHzgalmsqjC7utrOvyQXHBI4vk0EvdWWX8PKlfddXdnDXtmgGtU1ZGc1xiPIfbKqojI4IA6HeUC6U54tYkiklXJFquaLsGPfFg5OxD8ahy1ytqZ3CV7pZEA3D25TiiyzHtjDoDQmrHyOI0V9SnQK7gGRPoygFxTm9V8oaOhq7aC8DO_sJXut4ctyuEXoEO1zbTf487oUdt3X7M-BEbfRKpONX9nIbzLExqtGKOjfDCgn1395b4engLz8J_C7SuutLjFI3VIUViIWGrGVFCOZ1YnVCzlv3MhsXF0tA8qVIGWIAa665TVtMDDTRFr2cYNXCM2S0RCa0KvyLolIaj02VpcHcAcPSlRD6cqj5dbJ6hs4v8kFlNcdV3gSClvt5zYfyUjn_ZHe4OuJ7auF3QuWCx9QBrrx3MS-VkQKcX0648VGMNAPUML1rJonabj8giQ71HHMXQFnDFo4MENr_0vCKMHxXxXKwMaDquFKAvq6EVjBLJeAij76UaeN0Wx0XeuUdSRUIEdo6ND8lFYDPBynLjOTa8X5yxelVHQm4y_Qk4bJvvsNOebhQhTP2AdVWm_WuhxMl1jpyN3RACuxolDmEuVBnSUwLalgrX-pJ2uFeGoC6pMERbUpow224OxYI2NoUnVO1JKOUpX9tx9wf67JWQ4SQu0e5rtrq91MJapL85MeSt1Arj4e7ett6P_n91DKABQDbPaTk-cLctkEFeOZjAFRrZAKQJEAWrF9W4a0NOEeWQw9fKNG4NkJ2YliKlTenMn8wdZAmz-niVNomp0w09jLYMZ4UN_XqpNdnGjKrZx4tabZJfTPHtb3pE_0f-b2i6XW6LsbdWqx87YiekHA3UxuiANrTO3d4wj409y2nehMSsN88yjZzdJxD2yMqC_j7mb66J-b-iBxcVJvWvyukqOV0Ne2BxW5WEaIM7ds1CzPCJPm-gFfzATlyIZcQGWcOcYcvOxzSvLDF1vM-4P--ufqei-pg5tKsX6q-VqaKIxFZByQRapLlyTdEh4Qy3HH_MyXE5oS0Ixi_YXoy569RzYsKh0TJMbQAAoiz0n78RvagH_GuIICHVwrFabwkuxmJ5NcLOsavvKJTG68RkBhbMV7VnibMLOPAhPwHpjHjad_1rdQthnijH-W16tOsPV-PBc4cRimA2dAvMXsnF9uEji_gHgZjH3KJQqAJG8tvxm4pFVH9g6QB_wvzxATh6cXxzmUEMC65KBRQeKDqXXBDZZ5KspudgIgHCnR_wc63b6H-06c9ebDmdWzHqI34l81MIXYvFstNvpSLNyXzXPxtAvcgWKZkJBJs6aNAf720YUDiXalkG_tpn1T-qCYTwG8r1symQzj62bx1yJlxHNSflQpUgIXVavSmkbtk-7JzAh6L-6laNR40E4FwMAYuve-iTu6zSjRT-9e-M35_72zto00VDDLgEDA5n9FBrdsU0YSUbmFsBkUpRk3wlb8nkIeWig-1LjM7AAqfdk67oYjl06V5zKI6yQBvEEBBOkGqLyfbhnI7reiwYZTUjuButgHkys3WlxEJnB7GIQDmnOzbVfG1hSeDP3cvLB2TO0i_vntTlBdddgevsrWSwxCemSOAtDpNwKQtX-vo-iWZ0FoZK-VyhHNAljCCLXRZIWRsypqe9JwUCgt8X7QDGQ4WmhBl3f3TOhmE_qx4TXonnHN_NWwXIcIDJ5FaJbzJ-79KI5UVwuFWNIgwYfiXcfI5-z2E89NFVpSkXgrt8-D8GLxJISY9JQvp-E3-DOi1B5VbOHrfb_aWLuCmvIm7iTOJE2_qil83-ckLmtkww2wAoxkWWG6MhPJuX8a-8ZW2sk53YJVSfPO34MxbqP2PCFT6LlFOKIYitqn77wiz2hQb4xtYQsWU2yIkLOFyrDbo7cKxeCE5EchOpJf6yedeKM1HI4fQGls3hKEbxpa6TJaS519nzxSoYiWfrSYI-MbwfOV13OXvSPZxKf9Ne3gadWrAIY0KjzeaQuP_r5RtmgdDB3ZEmFv5rDMHZHq28r2FFZZQcpVgcsQIarhDXlfsPkqGadP0T9TFBa8MJ7xZFyXgSL7-zlhUXrCAgKhdo3mfrTWqG_lJQePC9a9hm0Qrmaz3UcHAxqd6ohS7K1f3rClIZg7OMsyAyfTOq4tNBHbdNhOI2zTolOgPXQJUFrxmqokkzIGiDYJH1lSiCoBJPXRZH8Q3BQG-9mzGTmZgaZ68mJ7q-o-sOdfdtVgFJCOJ7zFAAA5dH2_CdpxVQ8NaXjB7JTUCLo_EtlOjFnJgd_WehK_bN2w71UXDXNzIgsq3KQVyjqVvZA7SgMLoD66vn019Xq7lh00318lX1u8ob6kpHdltIzSpeWhT2cRfQAacQKQIo6Bu78CiuOAwjIMDIxZ8HzAWmzCchI5VPa7dRtQweBPhRswjuVgdYl8JnGHwoGP7k06gpny11SAa4XGrYglivOWkaT5kQ-s0xgkWorHK_efgR1blKDvUsCfLkKYJKx2RJEXhhgh8g1MYPHNIf__HQlT6oeBRFUfmxSBbBQxrqRw5a_PbyOmhwR92OAuo1T66VqYRE0zVuFQoeY0GoPIvydxEs5HLZ6v-4nAJZA58RTly9xAFIZ-bqqNM-S_tFDmF9EFg2HufASr-TUEN7uq1jMW31O3dHBdWMMltrvT2rmdh2wlldbMW9k2Y_gJUj-rH5cFLWAWR-tp-Up08S8ASK5LloO7zVaNHwY1Vc5UAVugttdUyXywsIzdvyeBXy12urwkPgho4AimdY9m_vzZvH9dxCC616gEwqjt9U1iRSzPfurai_ghjuvRwS8QTLk0iGodx4PFsd9zEyCAzIaCM2L_I6d7ryxGIfayfIoWaw_c1nHZZB8qhLI3-gyq7TNLKeQW8TyvJudTEGMZi2SMqg6NmU4qwVy0T_oH8OLNw35dt53rK_DV8dV3vLt5TW3Sa_RPz1eNbomnh_a4Psk6SWSEDEmUmZ23pD7g8PCmEzPuvTkpw05C9xQq7TWr5_L52PacyX217dyCM2fvR12umO68CWBnT2suOZNBXMk7NYmfmwjRTvWQX7dkIzYwKXpAmN5HI46g0Z4rPczHgEPnaAyNKhiSVTKWbLsSsEqrXHvnpvfveDN4pDyx0EzN4qcOVNnQ1eA01V-ueHrlxWy4YnXqD470D-RjSa3b8xUK3o09UoJYM6ZwnBNJ1iu47dz1b_caev0rh4vIunbHrlIytKpnJkjnd2qTRksnCmqcjCXpN8RVeQClgW4wXhSP-zQHaPyjsXojMZoQjp3S_gj8WtgJfXRYt_YEEUvD16P9YM-0IyMMrCFpujPz1eRroBWk0rH6o9IqWU0ekdqwHShnTAtBHhBnvA-axWlaKLo8Lf4_L9Ne5i5S1-vAe-MTMNx95wijBUoFgwmm8kFM4lCAWUl3Rad_g345t41ICbXXkJ3US7D330KPYorfYMLJhObaLD5Es0DrdEF4xIFdAcLnXh0SM7l2FWHo-F8l8Lr03DFWIWwVTTeW2Et3I15jq95I8Hc41SHwxXY9ZhPoEbEKKF8siFReoWGtdKgnxCqewaAtMLI4bTvd7C8ZkFptJEZZWvq_jJw6h7RlBFf3TYfYR7N0Diy7w24SYU2ZMOuu1A1r_h5qjqKQ4oRt52AgI9NS_3bVJsNBkqAY2Fvo1PP3TxbS2I1ByQBsMRj1z-bX2GwZ3oIZgz7VuIgFLdER9kc8PJ04_H4aDtHf2uD0x-UGLTWZu3nGAz8BhGZBHyGjHlW2c7IJrRq6TARRFInl2Dz_CDyW2Py1vbw885oAOoMjUuI7nPQ-msguQPXsA2imVA4z2ZzRGa1PCLeGYDRReWwLXFmydpjwap_evF5kfJdaCuihvG1Y8r0gYklsJg5ePjNNKrHuRhhRPlUpaNhFcf8SS3laMz2vxhi9OBRKZLkYqTFBxjlHKz73EOuPKqVPOVoP1B6vRt3mGk1zQIgjItD4Yn95R6dPt98VVzoI1E_mKcPi1A_4-Ke0QaAX289CyGyhOvUk7jeBy8zk5BegjABYQd6TkJQ_punRD6hv9kGyxDC-3gsMuLLtb3TbgoSeqISm7Najyej-KJKPGfC10jBImFrIT9-v2XKKNFzHonPIgJuyIKWTw3wvYbnbdFHdRiNhMf3aEtCET7IOkOxs3YucBsDUtpQmaT4VpBmG5BB-I4hqXZ0l0bxuHEtXcACOTyF0nthLz83cEXewbfF9jRRAEVS-0l7EAizug_fWySnJfAiqaOxuO4ht5KNvyFOALO79pZQDP7Ix7zGus-UJtjxESK_g2JfqHcwpXGo7w19zNGKuaI4MxLrmmw0L3ti8aFkYXmGtLi2dKHLCVwhpslaDUmBBVaKryAY-MMpfio6n8x0zQh5iYDiZggK-hm0RXRmLGfHIY7tKxi7iHqxeVX5bqOx92JdHHjyFLLbxZuRhReEagUvleYHKf55DOsvnOsWF0R1rWQsnsMsbB7ckUtj5s9VdoyiBVdILCPug44Bxy0UoRxx5l7dpjZBlfp0m1bk9Kf80uA1j8P1PJjS_h0J_hoSe2IH6fL_pioml5X2teocpT3cmLnfHTLTdm3Y6cbHYJ7vqKPl8FWXgie4DZlDc5UJ7igoQOkw9h3FeaSfr_owy84FY8oCc4f-Z7ebqbQ-0nk_fqPkpBMK9rJipmt9Jqhy06kTDjg4PbmhqNVE5VUdE-ncYrimyiM5FEzl8GJJxzvj_FWw9jNX1pbUX0TBx-9kvgmKBZL9MdsihsCu7qSBScxHARfBM6AgiwErpMnufUa6c3cwuN1F5TiuYkAWYytiViZvkkrc2jt1fx3w4Esl3emWPuOQPochndEFa67x20HW0PAuQM1XredJOJWQTYmgpmK5iQ7AY3QA2YJcq45iutVTS9lHRHRDWS2dUYnhGQlTBBo2lDzypLmnM03NqbzMTT-VA8Ce2CAGKMEwPYPuSP62dsk1Bbdr-edY0ruRGxh74emt9FTuWGrO9996gaa6nl9ZSW7RpJIOYyNOq0GuUavGGK9Yf7polyPRw_AJSKQlYGPhrA8kSmqM8aBy1B2LYdC5UcoP2DkqQREN8RKdzBnGXPTXbiQ_M08as-YMfFW4DHM3RRjvYnHfmzpxL97x-wbLJi4SSgelcPcrMAWJYUox7QlMS8yVfU0URw1BRJz81OXLpaRc2AsRL8wRH-yPTO_JWbJj08v_NSNHwlyU7Udf3Sbbj7CM2qcayld6AVV4bhD9eoqZdV8nvUO9gKzpevg2ZaNQpTxTTaJA13i9OA0Cqpxmrf0lJ3XYVLPW1ovdEQBuX9kGUOKNk979xgYuBKXjtszhWMRw2mqU6ws6qQ8M-U2ak222XGNLoypr-Vfd4UxNM6VFl_b7cKMNNBjh8dQDKVoCIzysdSgalmBXyUHSl7Tt4Iexke9l8rbvcVJS6rtlcpEPfcWnKV4ZSAUPNqswBU2wooBy-cOeyMcP7LJ5Bf-xs5l--tpfN-PDVkb5lxCl4fUEe7IzQgQiuGrDxJTkNpR6nGL6RsnaRPadDJabrZ22mWsZCkDrXOx19J2HKtT1El0TaS1s06h24qn60tQPSeQQsrAGivwIV8tguDfH-AI2DgooGXpSQSQF5W9oBN0HdifUpMFYbvsBkD347ULnijF9pv9zW81RgYWkXqYlGmEa0wKzlJ1-VK-YP2iHbBcAkz8-eTmqIZhilid_dfr91YUeKkoX_I6pIAv0JkhpX7XKPJIx3PWCwulEg7fGqUMVh4NuxzLOkbWcPg64H_vfs-qvblnFD781Yk6UuZYmDFCHs9V_Mp7c-YhsEkWBJLS2DMD-PvoGV5wGfCNa3oES10JDkTsAdwGuuLJdD465n3kviSYivum85U4keiNO4BKewqU4H_MatpxepQnvrDabYNLfIWl_C0fF8uqn-UkF_RxXsWVOglxCPZ5e2yS1g_UQ9LP66kqOf-kFmkA8C-VnejXc7h71r7yZoxmk-IFY-iMSoxda5mpcirY6Vav-dqH2BdkvIg0z9qiY8JJ3PFMNM-lp1yG5WwgcUjhzWHU0Pfi5H2_PJk8SBelGa1MaLEvsb0zLlwOdhCYPQ1epN9mAUSo6C-BNspMaP1uvCoXneXA6Ek01WalYmGpBWeUyIuY1K5VJeuvop5bWGxS_Sn5DG_9JF1vkNeXGfhbCs2rDFDBETtAa7TRhi7WW9_Ev0ae5RBzPkHtmk0yMIti1gtlFXo0DehxQNzNAnmsYckI3BlXDGonjnmh5l0zMUgADoLU1pJMjimtNzkWWYey4rsq5hItdOB-7eCQXkMnJQfe9HnGuCfweARzKtKXs4OSpNNXwHZxUr7RiDVl4tD8ZdM4beISsUmyN2ewz_hY2s-HJsDuL-XoCUD8Dq1t8NcGDlH2pHEnAq_AgOw5fCgxU9FuNGqvLr3GHw-u_jnQYYUExM1s8V_FRl-I92LfuZAoOoisdHIL4Gnc-UGKgRqjraoZBzCOvA50nsuXsaWNr6dq08WZ1C9dy51DUXbb-mKNcRFYdcVYcLA0AxldIJZjTTTcpZcYCt0_DIPqW-snI93lolSIB9aSURjJb1HlonhPlNjqX6fYkJ1wc8vRK6Jo-hmsybpOAZ-pB8mr2InvKerua-oA41QMA-RiwHxVVtsfPMoEqiwCv7lBQN3h03pA89FAnlHGyYy9PfDbLmNV0gaaFBe7oMHjrhfWjoNtJIjsvQrpnjapmEG-c5N0Gj3tm68DoETgOQKLGd_NuzZHb5944J5V1EDRGi-8Rb09AkElHiKyeE3tkSPzE5PSQlw-b3qgDetsIHipGjhA002d_gv1uSxi5f3pAMvM9CVXVO9e_bG83afjEtq5qQ7scf0a7xLFNfh3J5pvlFrQmsUU2bG7QoeHPCSjuVe88SZhNFiVl8ceLu6mLw28LuvhaomH1wqZFp_piIcrH_NU69K8sGf05o_RfiGpMIQnulWtcwqBK1uxjYKxAu1L7Aa5EMw7tH-6d9wiCuWi7TrzCNyEOjSsqHsy9HjTQudkOv9_Ji0ukgn8KT4kaTjgf0D3VPK8eJWep-MXFRq2HyK9WIa3zWONB-2NZDP751vDcm2NhchUBko0BdXAD_3VB6coArXXuzGoYkzkD5eh0VFe6r4TDl8EBghqrtuBuwCEgvPYx9yX3bZXZLItLE1L47Om3dbMYBUZ48QmTi1kn8Rg81ZSU9plNj0Xe2nIyR9sAiYamv411eYW8cQq1zmVAJlrTIPe_NSFxGV9Db0EbH7_YMS17M6oGFvVBhTaD8dxM9EDJav2NOvlPmCb5hEWynMpo-tN1Yrus1sWIlBriqHqOCtuL2Yhg5mYwNpPrT3jx1pxQtpXK7dR0Id9O1Zq0Few30vNqMRc-QAvQ7zdKyXRd8qc-0AYiOHUAYy_wm7_o9rww9Um4pjKA2pVaG840ofyugnMGrsfubPe9Aw_lNy5P4r54rI3wu5epndNUSaPWGraqphR0LnEhxKM7aXRSGyYxk_6aJnLqb959Eh4Q-f7JAEGua0bzgrJzZE8fm_WtY5KHB0SqE0O641JpGFDtNyexnf-9Ew5488EEwgSj20IKOkZ01kdyrVNifQcor1L98beu58rM3d4rTcPI8PwyT4NMI9HBabWCPJD7Rzc5djqoLUe_xc6FoE1r9TGS5u6Uw8Etqxz2Byuc_3KCptrD2dQ5e4TOct8IvD3MTLeDE15pDwu1OOHPMJNEB1laR6ZNNpqZEYSjvN1tE11b8g39_ubcEeaCVJ6aVGhdesZeViPEpUBgsSEgUYjAcVYrbX6zVn3UbJVf2JPaelhVEzbnXP5lpX-wtpNOReLe7I0bjM1GZsnMTlKzlIvD7RCfegxHPqOa-LXgGHXn23uwVfR0gG0jh9hm9hIUy3ObOlsmGoOe8Xv899Nt9DJVSHtjjxEAJI7M27BGRiyKXkhizcl3unLSuW53XFkcz4JW3rWeIl7c35n2fTVZmWDjykmQ_M6EUv07l6ESTjenNWT5mfam04_RDn-zBiMiJUWpdMBerrrGKHXzmRZPZ5aFAuhzD1ioi7-RgdKCy5kI48nPE5YItCWn1NiW-3KasVS7v4WyADxhxT_EpFyuaGHcHqBH8WmszYqQ8z84PfKnMK6PMBN7dkaYBf9WJ0DwUJ2hBHqRaTs5YLZcWqXbk1noZ3FDOe5RzVjGLoQ19vTXAx8YgGJ_jQFGAOvpCw5KUj6brcss-IyrT1ZytfXgF1rnkU5vgvTbw4Byn8CCjzc_Hc9D5sfSyk82ZQo1Q2r92QWZSBHW8vT62xUf3THTDAcn1iJx3gGqzyVR2H0Bb8UTRV-GL0c2Orf-HERogRmgycQqLjD33erYqBR8M_UfX9C-rDPxA3v_TlD5vdasxlT6KgCNUFeeQVIIx0GQepcbnNN5SacCPM8KcsimdmHgVeQAyRZ0t7pkREADhNAVazrpgEOm_KQo2Q3mQBQAZfdBEHzcIVLri_FKvgzu-sHtmT08miDz54Q-phs5Mu5jmqdXBH6KHSeV7AtJvtDDZt6WpyspG6KmTkgbquNT8HClqytxIkU90OH2d565PLmcTJmlPFdnuLYcjD9Fsft3lEIPMyk2n42a4YS3OPenGudFfk5zCeaqlu1pMPtTpP2GiXy1Mur4lDh0ixVbf1zaskoZU5p4AmgKW99F-zfnlIh4dHByBSfcaCHAkfPuofix2fMlnljI6YTCXp-hWvxZE31Be5B09HTHyEAT26eleB9_G4XO8Jwq14Ub-M2aOyeKye11ziozX4S1faChhM40NljxqL97_keKEgXfZK8v0HopUJVSfGrMD1pHEpVAPgxaAksEuoKYvSujwO929PyyphOzn3LReJFw39N_8ImnmIebwBo3H4xly5ma-6Zm-RGEus14nDHdE_Cske24kYZXXG9XB-1d4BEWLh9V5d05PUM9rNP4u2ERPE1yq2PvQ90T9vfD9RaaknfGSneoIoy7WcGx2C2w0vYhfwyM7IdCkSQ-fO5egRYmVBGv2l2X9jWTIVDe2nNcfDdTe2SciIUf60KGLKgdqaLnRan1A4tnKtXLhbAGF72BZXuvPlnK9Rl7xctj0Zl0AW-kwUIxJyD_Pvnn4iSfhpElWMbGJ3M_BtDve_dJIF9KAIEsGslhJXbqLK_NUzSzVx6jjAR8CHovVmeHQaI9qlREk3jWNsFlAlS9GlxtyziaVQlZonq_nduZHE-DbtwwHvnypBMTlrCXXwi1FkZBjzAKtQmS1eN8Fv1KbYE6RjM0o-MRt7_yKpxDg2YNdOM9dFu-Pr-AsMZRvvV-0U190qEEffn50-C7TYBNpOZ8WmEzHMXKraOI2KFWslVmzKar4H0DOzH7dlYPxYovCgHrcW8xfVL63Et-83YB36XKdNLl4QqUQUYRkNwqVkuJfJ0Y-iWXkJNdU74NLOdpZZRQIOxe-Al3e3RZI_9U0xd293oPASN1SMvOJIurVYetkcmapDXaBKRBsqxSnuoVtSc-qzsIMYMRsG-IMdyPSKekeE3hHinq7mceUYqsGwLc7shWq-Jr2-9WEt2BKyRGBi98Mc79LAGUZ_AE5DEjvunzUAT4wxGnXtQYgu-6ANVXqR0VyXWluhqFIxIlvTGTD1FE18sAR1a3ZDpwvguNhx-wcM5ivawxV_coiu3v0c4t4h0DEnzkzXoBOe2SEmDZIO853bD_HUgvGd86jhYy6wpZi_B1mob0ebLpWZyyrkVgrgg4eEDxd0_QAiazcFqT8P-vHtMNWK3zQwQA41HHn8jMOMUVu_F8gHfIqawSqE3JQKqLbQEfSCCNBIq_AMrrE1cdLDy_opSEHpSISXPRYbiVNyHxbo7RTRFsSqDGFQn6GdTw4Z2qKwpJkT3knl0iQB2ffxHY46-XUHWaYZCsyOygdk3rbRX7EivNoOqSteYvON9HJbahLoKYuQj-zUFBR-jW6PpWtJzMy0gg0k2TagM2hfERD646DsecJmYg8iEL5t0zSibkn4A42gI2NpTHTwKuQcuFf7-DxvdsKCxLgCp3-_ygToIMty1bq4SPbWurrWCUk3lCeO-kX-6sIBLqFKx9tBzclvhDPnxG5iMUbS1gqXzwhgrMu_1vnTk_3Eqz7HwJvSy0hDexrKLrs0woMz8hyVfwh7MFoD-FzG6R4jqVw4p5eUh_2URVU02iomO5TwjaC-cubifevlFBSwFDtp7_TNLcdg--i06TxPtqqwyvGiWfXxJ6AmDuX4Hq9GEKhiVs88-9kjhl3G1himXMpupHte94UI1C99Iz_mDXvotYiOm8fol0NU9-ADUO2QumBj-y_hLervmAoB_CPG7Z7DdYmbQDhXWEg4w3AgncYVqenenfiaNvmOdbYAF0k0M75Dvjg3_k1JNTgDV4OmyfNAVrxCKAI-bDMgrjs-msKTWrUsCzkh8w4m98FvayRoDQ1vCQHEh3NHG2iMbKZd_LCGu1QkxKr7YnxlvQtrZfizKDg1tKF4La0tRIJ4z7HMYjeYC0mHSsXcDUqdVR7GM_WfPHRfjqrwmEEEe4auoQoUrWwzE2aLoCZnhrmH0bbH3vGnxbB2KFDFbaHJRUbZYivV4_ESOjPkdYEcOn0exJ2g-B-bn45uaXzwqiAJcGzxZ78qdH59_N7YXLr3ElI-ukOBqgjGr6z-zwhAcnJWWpK0kBCh__fLk0_nGv50F0C6uWFjNChF3qe17jEY6gMCUGtNvwLU-zcRx3DllKm6BtZ3cCJTihsyQzehIQBnaemnpSd1-wtowD0TZLc2FBf3HSXp95uRzn2Ib7em8-C0GhhDI223boQbSJ3leQSqPr7yqfkNRT3nN1zpXRix9-PHA9klH0Xsr7-XFAx2SPZsBabUu20vf6el0al8qUGX3ZCGnU0SIH1-padQnAtLEJJWWOFab1laygFQTWaL-fD0hqmM_mTY6XD7H_xS4id6l9Jn6Lc-Dgu6UaPwH3jt8qXczwYsznVZNvfkpShfh4ps-ybVodQ3pIrxUpeMJ0o0Ojsb1hN4_qIxG-q1fDRzm0bwyddATpolhsAvn-PLKYyDOauyZIteGiYEVlgv4JL63HHkd-E4FDY42UOM08evdSVg1kTzvK-0uvgBOO62hoAnKtCPnEli02D6oIWCAxW123dpkheDzfW-xLvpbT0K0l7RMaV9p_34KflrG1tnQjZHPrtaHH2rY5D48L9P7LeQnpwXrq5QPwmL9k9sf63cknTYrMo_ns1LzxlF4NuS6zXlCDfofbXYx7KQjL-_ltfUCVlFjtfRYisw0adRITffF2aSHRmn2O5llP1IuBQHFPlAuZehiIVLbaCjIwRf202bl-qmwOApSa8qLQMjP1pKAAWdxXjqqgNtu4i4Cxscg5vrWCh9m5KXhTnlF0biHHEXWp6ZfsU8XBbpOBMfdbNLeGlhHEMN83VXQCml4u-T9SYxBwK8PF6RtXc2UP3eO0IgW7lz4Axdu3CmZTe4SSvZji-HEhlECZVTEnfGzkUaZJ_9ObAnOKer-bjNvmSc79RR49kDi1tGAuqEX9pzTvsbbPsCO6W3eGdoD7Hes9RMlPwjvdIH75VK8G1rRlPEGPI1V-1NDFpPGv4ncKVOBf7m6fmkghrPwGCCcEyLbHIU6dGYcwaWOvZGQZWiiXD3YujdXXG3faXXhsjm0_eUbQpLq1C40H7-PvqHW_fsU4OQhkYYBZR8QvTmDvJhMPMBBMwVWtVmhODSTAiZ4ogapXwYEGdi3SZjxvST2oUY9Tw_s6xZksyTDKfyeW1AOTLCcqwNcQl70PMOX5LK_9tEDIQgj-y4RUEVVJoFrnNvvAjlSvyk0bdT7pN8uqnYcUqYR6QN6Q6Uc_bFqA_w1aNcKu7vATeOkI4pOFs7l91Aj7D3V7bBuRPGdb-QGDth6mzyYL1KZUGV5zYJcBSxb1LH_n_0dh7mtD9b-YZPV0VHX2rSAyf2ktrhp-SK2M0wKrdzygNhF_Lb3ObLTq9CRqWPZd5gMHoHnTbH9A2Zzj7oZDbperRIBUVeQxIoH5C_0M0V7xJ1WrWhucbu2bnVqBHIsmNMBHaIpJTWVolzij624EIkDQPtbQlYm0HGW74y2G_qZH2PTGz1azB31msSCcYxKFjpZaSK86fXWUwEr67Kbvl2Do4oaWZkBGl7TKl--D9fuyPcZqC4qNuGT29CWyxcH5n64d1EPlwGxsHuodGldFi-48tdWN4f4IuV3UEELA8CskBn6KFqZv6CoTi4IntEDxj9OcRU7Q-iJ7X2yODdVbS5uP_5CgsQIFRCmlkXdTWdzm6JQFxWdPz45PBqsUJD-UKdNo_7xzylbBVEZj4rUYvQvuvKS5p9ILw1NuBN7ueB3i_Uzp0DaTs3tr6YVzr0gQeoxVqaN8gDLRigAnwLjXHkUjQutMU9QVbWC8eqRBTWzkWfmWhYCeVtmPCLJmqdbLr_RDTF-NuM_pHb3cCwYR-IU_EEPGNFVp2sPY05qpRiDBBpbdN56UTdedT-E-fB_PKrp7B2wG4jTC4qUv2NrSoY0kJNfNv18df0r2JVAy1p2tRR2lTxksS990mB0M7Ch5kOvxWnDnJeagD8nMALTeqnvVK_KXD1G2R3LxrS7XT7UyoW4xf3cjerJpDowq7rupG2kqU9SvpiZ5THGwxvnJf7MauFe8ixU_fSO_q7D5arr-xydVqkznqpWUx9qIuXCBXaNwbcIPoswiNE43PE1GEfQn5zDmZRbLimt2zYKQTKyJBNWMmGa_GGiMc1JPjNB_5-SfJVMqIxhjOvyLd7kj4Pb4iQOG4Lx0QUtoLSTjg0oMxrDPK6LiZi6FC5zkrKJqQ-DaHj45WQlCkAQ3EajaZVs2qclPs9QlwxSpxRBstE_DrJk1izrAVlBxbhn03rCbr6lL11Gpzt0qTunbpv7cV_ySSat7ehQIsKf5DwjlDgVYbGpcgHbd1sNizdAKrJP6hTn-vNZCplBFKxb_T3nj27Nk9S5eAHyDL2N3jXOvhWQydwgg8nm6ZSxO1DhHD-upX4eOQbT4z6vIue8Ejws2HAycDreg6QvhTjYJPVCbtSFgs3M0TKe_H9cSBmWatsWyXUptaHeZzOaUvOPHjOEODJE_B57_HdZ1dPQ9ruVl1sat02jp8kdHYFn7sKr4-qGOd1g7fDdbEifQ1nR_DDuPvrtfjtEKlDnqPmbzMr4z6McHolHgw6rROj4Idal6QAG_dijSlh0LX1j6vB5Iy3NMrP0CLt_8p7lEIZE1FhkL9vcgXi9GgTmTXK_mz-ibFTQNK38dXwac4SD0chsjr2vju6pAJSjGUcUy1LtUEo3tQBTlxapGI7RP6QS0UsCtyxyNkYlXr5MqPkeqBpTayu1qND2WsnOv1UIH51jbVKj4uDSX6tM54Xu7g5GFXa0nkcigXdGt0MiG_55AHSaPmKfaJSlmfTh8nXAO6RZHBFJqkAO3crXBShXIrYiz7PRQUr4sq6zOTB_H98kV4JzUSJ3eipt7yGzcLl4SA10zyltyoRnkgelJ931RV4CBcVXYz0pt5gJDkvnaEEK9rFWbHgtznFhje38Pa1YTKHOSd_1Tb9JQwa-0hi67u0kvCiHcacE9atGnwNLzhKWo_9BpLTzsZ22rcxnU1fS0hfzjthaYrl5S_WfFfwDIah9pigLm67Oq389W2y-dQhQnfoW7KizpkkDKji63csIuKN0fzsX-psz7UZorpXB0aOrTQ17gOVgV7KbaDNaQF0Z_p6JZNwp5P_AufloCkF449eqUcsOgmudIl2zk6h37GX_DBgnPBFqGTCbr38la0iYnuZUUD6_iJOcm8FollhY27j5g5oxBTommZ7hIrg4ntnTwssrBZu6bkZ70Mh2P-FB3dGEwdCPmAf5f4RkQfQv2H7_HG1Tp1IpQsd5Cv46dTzZyrVeZNP02hj_ySPiG768lPSLYjKpnz3ruVe-o_7jTaDVKXei5P-tAleub6MQQkEPJs1hZPv4qHWG2KeAE8_UrsqxsezG0byioctyC3GWVC6gAH6n9kXLmb77hduO5AAid6qSmekN7NKotb3c1SwXtMSV4n4_OE5FKGpv31TUkigPDrxlnmlFFIr8MgHa7PE61LDh0WULxVLojxB5ShrJKtVZS94556Lolkp9AMO7JTK-2-48No8r79jEgXnf6WtCxTemoaw1ff2mce0V-_1opK5oPnpCXBUFjsvQ0NApMVYMa-ewEVJhFWJWvuyX7_Yl4nsLfQISpzwaYKB7AHs2JfsfZ3uVGym_mlqmS2VSuToHVxkCPcjmv3WNl1ZMOHE2aZ1jAxrjlQ3C9Te9Y_VWIQ53sYaE1hxV5U7G7ardO67c-ahR7YiPPrsRcF5j4qNmE1xMK6hJmd_UeDBaqikr5iexEhTFtYLOfbRaO-UIBTEJ41wNbRsah0ktjC5BRiOBQUpf0i3UALCa-VguwHBH1xPBpjRNwHcKJkpYtaKNi0fbZi3wcTrTjnN2_8N_w86Y18Mu7rPPE30_WDPgKHRTsh-ijo3O0WRWAdGuBIxlrEVKIqFZwg2xQS5n0r8XZvNB5K4aTLn68BlEchs8dZDwFF4H7V9cJgQmXVfujxJZV2EHfujIkr25146kLuA3kauxzJjTxVVrKWxTbYwbNRbeEVX1DXYt2Nt4dEkw47V_Xu48THoqUShv7x6bc6biRisxCSXHpKi0IEZU-OB5JoYOIEYsX9wfy8h9eNdWkbZO8CzRKKPWTl4CNePcPJ40Rs6ScveJinRxNEjXle19fs4hd_sAzVGegfelgKvOU5ZJZfJqc8I_cZTwmLtRhCBXwmT8o9008sxesDP5uPlG-PsIxUYQXSXQe-0WG5naYXCPYCfA3NbxhqOLO36d1bVTZDj7GZ_vslmsNyOKw0KTg7-vvCFDkBh2LVjSelf64cX4Mx2IucmYDweA6UpLpBiCHAKT7gHdQMYB5geKI5LKWir3uYlgyvJxqZgo-FrBNmPw5fkzHmKYuJGBRQMruq77nOvcqnQ-RlgiiRoBIn7O6U1LfmzzyYKjTJlvqx10P5ls7FJDeVZdCiti2f9ytW0eodryk_4mOCIBDWH-5f-Ozq7VlQDzUDBjfQPZGv7LS92h6hxVHA1FS6clYSGsYBTU2Q_1DyI_NpgqWnHtaYuTrFxct8Gf8uPbto5Rz0b3pZSYqMbKyRYJEa8A-YQd7PzTpB3hVD16umi748qZUyq3hvrRoamFtNRJcFI7EmnDt2cnFnPhufIBXbvvG74UDLL7kNfB1pDiFpusmXiSNbef60-tUz-0v8EMwwPvGwye8jxU3JzUon5imX7etAWtyB4eXBgAKtzFjrgbmNvAFImQj243qje8qAwzAel3I8Z0ewgQqC4ZaXzEOgywibl85IEiKY12xqdLb5flHk5htoqH3HcUrRgqyIWg_q-0YGjy82O4M4R9PuI4alSTv6mgyNs57TyX0cC1Uk3Xownh95yW0pnkaQs_xODVAKYG5uTLKU7_rbPLrnIzVnBIa55cAPKn5UU74m7Bml84e-Dwmng2ampd9T0jLdj8038mXM4jv_Ts9snDfT6FbtH5nVOQQQCCuH6P9fsBb1CnpEADX2lrhb-xRcjzcmhHf0ilt8D2UneoVuJteXxUgzwkJbxehcahY8jQQ1EHeBUnUqQWkZcq2EsSITSbznYTamNpnqZGR3Kc97cQ763iQT03CEc5apqCgPc09VJPfRAxuJG-nTtTSJahSQ1VAihhTVTEY9D4ixVBZHJx4zG8wrxLz6e0YSUOCqYlQljoaZJXI1ryRXpIwsoT8iECDvjlJpQm5LQqPj6_jYgIoFutbT3gnHp8oWGkSLmiY_LN0esjprQSIgPYQ6jz8UeV8N83Ec7I1uPuIWLWfqh_LId8UQcgNzRLX3VYNuzCtDc3LajjkCACeoDQmUyPgvM_BB-v75kJ8uC60DPtd-xu-ofyMXk4ormf5RBA8Wq5IqU3wOPfmSBznODem7BOCMd1jp-0Aqm6yWF0xNAY9EFQ1ltFjOwrNRPn06OmZQZIr01gxS0C-2V1Ge2ixnrRTmieNkWpeczRFQKGy270byncbWC7E39FuyalMEta6EXho8ld7F0YrPOO-diKlHlA3Iiv7CNoEbk8fnYdu55HKcwwYci5PBQ0NCa9pHqjRyGv2QpmxFYjwJX7UH4S_RbmrYDHzQ7kb5whT1YVIXKbXiJdjA0U1G3C_6OkUYAcxjX5rXoLC6ekRb2awp5jKiMXLy3u3L3zn7WJ_JmCm0lBgw7xpmhUU7rmhhTEI7c3mi41L4-DhLv2N3NGqgUWo5av1AAUOfBnSNpib6LALTNZXvW90HJDYckPgaVizU-lLdIgN7AwAjKFx9PKJNSQMNxW2SzZCpzbbbRgtJtuPQjIXAzIgktZpqxb-6qEOKJyvDcBmqBI_Zu-7YeKVudINebwcAKjBst8YVgWcuh571202TuMZMIuT59TfBqmSdlr0sxJQBmoxO1Rp4A1BWTw6VE6CXzczAOGhnf3PTfsbJa2Rml4t3WDEAZQGEzKQEdMK1mGb7K-9KqZHjn2HrwOFJXjNrYC0Ic9zQjRj-eodnQ5jnE6qlpiNLdrg2Aa5MlkZ4wksJFwHwvzazyhO6lKdkIN0t6LSaTJKZX8HOaPlK4OIXT2QmuQ2rvdTP_EqPMHwE58PDRw4xx4OMkASiigHhwKblLH6mmKwiRwSh7dC2LSgumvTDNxh4wFSvsUuIQXX0KL_NdQJIvs5q8715yTI28JSyXn_EvAbKAYSA7wOO2QQ9mhCozql4Lvwp3ihV1xtFNF-X0fIdaT-Os-hG2UYN2D_W-aJ2U7A29lDsotGeWjl36L_IpX0CjSiuKqHu2FlGaMGfG7XzKTnAGQV4f3n4J7dLlp-5hgTaVYaf9WuMb45dDj8OysYLtGZvVL60HCGopNK2h8qqEuNepQg_byN8dKGJxSC3PkUCyFvMaa_TqD7cybRbeOPWnB8BhcwcvtAcoeG_RsVhDZrn3Hs8ut0f6m1Vqa--LR_CjfnofttUD2zoMKDfADAnp-KTF86Mm90FVYjYtfmyQvePc_PC068hSw2aeCjLyd-G4FGuZopOwZQuGLeJ8pg6ewVXABLw8uPX5EJ2Avk4B_U8H3HDRplWmtWwKQ52s5JpZ1bI1EDKHtIoZ73yge2a5F5-HBxornzQQ-xwUOMlnPx192adTws-5QjUwyzbeNUxwXH-2I3AosTENk2jDsRmn4POx9l3IMdTl9-NolDCPkQCOsJEIMn2MunYc5qdZRlSlHhKb5ITKnIokhXUUdyCZpvsgSFBmJL1bIuYgx3tauYvrnvIPYio7pDzeQvnMChVtIYoN-ADADDSgUVOhembfAoKSRYOQ5L3HUUwAzyOP-KsKvE1nire5WoFRAxw5xvkC0MkEcAGwHj-ulzuJ59PmC-Z927EeGbJFmbiSaTpDAF7AXka9wFTp0wBB3QmfMTKscwqxasWuOneblA93lowmpFnHUfxc8z4DK6EDzCeO2kiGkL2b5m9qo6vrY-LdgDJJn1gVOKL-AUGcX1v5PT_SDVPJNAsPwFjv_vJCEKOAkJUJ1aiYLf8XGB3gVYijcE82IiqN107gCI4VXSVTOhnq750CHiYIY5DVRzk6ocJ0eL8nqek0_fcVChrSC4KzfIoJ10f_m7iuvdOIM_kga126E44l9FTt66BlXiPoAdNzS7yoqNuTo-71TfgK6cUFzuDuke9ln4ddZFyXehoNgo-dBWd1L83yKwF_PK_iFmIuuH2e_Z78hSaXT4iesl8wJZikYt0S3rc8rbvEhm5WBoFT380eWDhz3iTNI0_jXnw-zJoSf7qiPjmEb6RccSGu9qWLL_c204YoAQVvicflAJUolmsiw_GsXWpc7Efsanbg9sSZydX3LCYc5iWbysUdrBJiuYCTZfyKfYPxfxRcnKgzhJFeitH1vIHbOhPY--tnYxG-0Yz-nahf2shDqsNOrzmxLpUFKigDkCpbvr6sqctRGla8D0JhSNzRaYWYNzEKR8dmm6j_IhGp-2Ezk8SpFh-BtGHZ2E6NYosiMSQvVS7_BjwYX5QIpNJ3lAb3_sdOAKug8loqia9frW3GtKEDeES1zAA6V6ZiA-Sn0Z1nc_35cyUJIlRTuEB4oPBw9EZx2MRUgWj8hi2Aacij9rpP5UvLyZ3AwzQW0PdRkLv5HiVXuNYYTFPAIyCZHTKF2RY30cyj4IsILOsCNG4iUvkhQOXJ9XNhN7c_p55SsnOI9h_M7vMy9xMdaT9Ah3Mx5PjC0i1O15qKj0z4-d0mMiOzaHiRjfCe5i7uDnj2pPq2CO0XhHdUIABE81E3luimFZuZ2h2w22uJkqRDj82AGwjs7siNGXuuuPHYpk67sD2GTZ96F5uF1KtJ6MgH64rxwXMYw6lHhGWbLCCgxCJcMCKmGBNllpipzQM9po5C6D2Hxa89zQJ4WPPojZm6bz06JRFEdJUqbY3CH9WRCihJl1uD1Ltn6WGv-I_MqhYB1BoReGLfsA5FX2oCycrx1aYz4BfnopzQgLjdmErOTHVW5ns3Xl2ZiHdp03tXao9EOi2Jz3hULdovMPhiaxU29Y0OguSpkpV6rZ9jvXY7jgZY1ZFZUk_xCyJnNF57G3Fhic614pDJi0i666XPdJMxjEdAcV92LgyOSRQVNjndkteJfMnOzb1ApEZiaZAesArhZH4_hg4ct6rgqGdD5n3OzI5DYuT31DrD0t5VtiCC7tyVddjPlK2rfrRmP3tDYbWlSmt5OJIZi8lLHrzG9fqz9PcV99EcMoErMolru7dlKXzhd7QRekUQrnaEJb5wOV9_G2Gu6Xlk237Ll5X3-AGnxW5EzhuiM2pAoZRXXVO73jRqnpk_dyIe9cp_YmVyOSVBnYPdJHEbwNNf-KmGzEc_hmNxG2DMpp6OsdxnXLB-aLQz5TC37oig2-dDiZibfzIblmfzWpGJtBFmLKll3uF1uTNUR1Pl7CJPAlNfTFAHKRIHfXTXsE6FO56UBu3U0gdoRrGzNVqgQGT4AhClGhvUg6ayRV43Urdtf6pr-iBafSgQT85CRr1GqAf8r_LOxqGlpwmJd4XgrfG73g1rZnfbjudfnEYrM_-qP74lGdvz72j4xBRHS1GDMGBNqszzc5qFMicEetoOu8BGr5lr9g11y89KG2zCsGa3gAWXz8X9_tfgIFhgUM7pPXYdsnsQaLUjNLZp5GtQob7JNrSQIhaYxc6m2CF5qZ5JRszG_XpWjNSA_PGnaH6RqkorO7HdMHlR7Od3VaUS_Uzp3KT2YSnwiEl6VyPK7M3aAUs6vlDru7vqaVcnNMNUxfmcLME9Q1dScAMA6BDmBf8IO4MUth1VwsMlrzt4beifVlMrEvBYTJ7I-CSCZMgn-X2Ng_e0D5RbyQuCT4PJiuDuzOVTYPT5I7OOX8cvDTSdT7SJiwBWVWLzbkkAdRPi0iMg-KoBpAf3cN4f0UaruX54PnskWPHPXj23Y8WtecIpPDhwsVZXiV4Xq5Vnty-23_nrmy8ARQms6whrMfZzwT06ACNTQItJp4Rgw_NHluT1pkjF6ZjkTEDNIdbtKgq1WSzTlpfMJoZgUOpHoKYrI-zRQXRtACQ1doTsqpvHVjkw-K-wgwe2zOUzTh6UQdVq-i5iD3rIZ9l4EEZM-hNGDbmGEjbeDBzzTcQuA8hP6diY38bUCipiMAzzCjPk8E47MA35rmi-80tMoRlQ0VpgpMwYw2ZUq-Br7E65DhTbTj8_3V4GPYQNDOSqGgu9CToYWRTWaJ2W-KEf7oC4QyBmTiWGrs11bfqaprS21cb9Hcq62StDNOe6oG0rbOqRof8Xzl5LXPV3ESUvr3KaP0_fq0uV29xNP36E9wC7iigFbsL926Mo2kMYQEOLbzEaDfTIvQKmIZ-E7JlfFmIYx2Hycki1WMgT-z0LUGzDZWpshFEp9v91OfURHq_nhfpWZ2mR6O5Hlc4vVFAx4hoo4zNJdRbodk_O1RcVYFiMM8DREnU9e4QEhxAdDCe5oLOrS1qGF_QlgczeeN01HI53W7JDgXUV71x55IVcIhiImxNf2SkILV7wSDAJl2buSHMmWZ0wMyyyQzhLOSeMf-hpHNnUENDpVyQdzVZNGUXsL0x5HVxlu-L3NgaYJZpI0oS79yvFA0kdf6iiRcecBw7OQiBuIUgtvGD1NdnPzeJnZh96INpkoUmhmrsS6qQuvOm9FTgwTBf0CpZH9nl2QU6qht1rXDTW2gZZ7HEUKlHF_nShJnunYBIB5DvWxChF7mwhpIZlVsT0HPOn7EQumLon40rIPtomeEk4BEmabkmNMWFoZ0LBPG9cDer9KdGo3YTkxmTpRXB3hGXAOGmN3GIYNe0eoynQdR-vSp9w47upQHtuCK4qOQYYEeOz8r7Bd0hwNx8B5NlfMb8glgenB4m2nSonq2eCyExtLfgpuhXaAv3QnkhGGsgGuLENb6qQkkseH7R8R5sUOlNQhtIeKLDJY7Qc4JcoUWzsfs70xj7Y10zvXysLN5xYDmnqgA8IWRtMgliLET4mi1xdCLo0KKTwkTkYO4WjztKkXPDuzrAW8kf-Afs6E2r8esg9oNVYWqVnbufAE_3_xJx6fTLTbJBXqhwBImhXprFKPDgcIsdYo-nluPHQ0PIPlk9ko-GiIP_K_PH-GCdYYmFVwadvZ0I1ECl1dxR3RWdou2b4RwLmhgOANBEml8VTcSsTZghTENIQ5eRMHTcBoqsmZVgIZ_o3-hjPAbcihGFZfzPqKQi21z5xteoNtVy_XklCSzRtlrpD6CtKzGSSrGEzi9CQpsJcFAoORtC7w4wj0arfd0_Ofr8zZf14JHNw0y29ngXEgw-4Y-0nSvGVPmRRzM7oIe86TxCYQDCpDnddM4q632f9-lYanpqRQEwwJxkqqXaKRxqnsh_PhKzTfCaKoV_HjwvvJB9x4dUknnYvJVHO8byRXCDgMUXUkPpLx5PXc3oGce5F2ZzH23Ir-cGmnaR0sCIynlhngAY898gKBqBxjeuxBE7xuIclj4a8CmvOlUzyjuELde5HjMdOCDuhjmSJT3JStnLd18aYEMwbOELlG4SotcBjKCeNmXDWTi0iLF2U75fX0ZR0mdVK54ujWPnZQRypxW4YorUHrGKGXlaaKYt_EYp_0VeWJSOuHOAHm2m8u01CSnOSSbcn4_Uff2TDUbuqWb7DGqwtzbcbYAjLZPr92BlHjzPZczmtUXTc0fK9_KyibsVlgoQnkgLa8oTC9paZYsV3IxBtfg69jxFJTsqcACOtR862SOLyb1N5ZhQtW-0M0F74PGNwDnYi9zrhddpnFAJVyaZRjnYJEU0EVd6AfNHsTTDrtIcLg27MZ5eXEtjqOmSd4PEyXLj2Yh5QEZxvEAnwYG1WTYv3_rCKYcMl08mZLCD72IvXWNxN_hyturNL4o7xu6krNYJF9OHGR5roQfA6nl-pdgdO9FPihYoMuyvqJWIEghJG4LUav2ynM7BsT7GhfNXynMf7VnrZ0nwlikEKPnHOOZtiLmVyZN87dgKoNmgeogjxWxdAIloiNPncBCcEoJAFxAvtehSka6bHPMmNZ6AwPsd8wpFOSP43Y3GgwYuTtYC6BAr7ikNYcA1_2fNRzmwOf4wh3sYJ0eb1ybp9MoxPXY7kwJ008otX4FKj-33qfAGMGpj9foUnNWxkp2iOdpj4zUB2RoSOFlbupMCZaYo121hvtwKFEcDRScYnm7iCZdEf8qtxXXYCJXjd8ynJbICmV9Tla8p5o_6ggoGLb3DmR_ZCDoBaEFBB6Rt5MMPRqAJ1Iu8oaOG5rxqrr9poexsUHlsmjMLFOI1aToMR-tLFyalno6FKJOINvIwKoEtmA2UxNGiCdpyVKn93g_RD7zKYJ7hdR_b2WfiuTEZkWeNXw3SXfv4vjK2dQQeYTcexUKxYccNy9JTmz7NfuJyullIL_19YPOm431uPOMrgDghzVFfNBVXZuPLj-jXXsnKRyxAbXEnWhNlylWHIfrRfl5i-V3JX_kROGGA_zMJm5rch6tQwBRrGGxEQEvnJpl_HMu8qKmburZPlfSoMI5kfaj5Mbrx2_nlbgfz6l0VizRopOIgUau2xm5Z6Tl4cPC70mk5aSAqhFBj25pP1DJr7NYJPeR9gVc_ympxlTOkRrKbs8XeAmCR7Fe2zdHddJMCWsjohalEcnZcAPq_Iz_WI4elCQ4o4YnkIKXO_rz76N9Mej6LB0YwzmjgtxfCrns2dYRzkRW_EQcSXBffrB-yVUYsOE3NnOwIIqAgzS8xgUKSJQKgZdhaEFxNkb7fzTnEQchhE2TwhM3loOYs1IEeL3_MszewVO1gPncSZ4W1U0LMrOgbOfSIVFQj2_bsQXq_BflKMhWb5gO5QBx03E-d3m_v3skI-pxuWa1fsy6Ceh8dPDMzzQ_ci39EE8BOpfPK2Vf_hMlNU23IymT1DJlxGlCsBNHiYc_iSCuLz40368QJFoagAl9PYlppi4HmHawL5zkmZ8WPHiVDRosfoEUc7KBiPL357j-GKyHJGEJUcCdhBZdQJ2YXkrPtXk1saLgXFhZv1WjgrgV7NGFhEjR7QQ1i_b0xTcir-Dd6ArECiZF-cJd07JGLqg42QuVPZajj3RFU80EmnJnpJvuNeOHC9JeOykBKiOnxkKikBUd_u0o_9U-e5cfy9GZCHtc0chop-0hfcbg0AEQHqea0e_nOJ9WWro_GHsvWsFEZIddC5Cs1T3RQ1Y1ylg4RgpvOWiVGPUZiUgMjU1js5cVBxK7NPsEKSo3qS6nSKPvV9OQGa3yitAtL7mFeN1yAUh7JF7jb1Qj4oIc5SNqk9PQysHR_SDq4TcME2IzfKGmMfMbQ30DLliOa81cjat4z10mKUto6DR03-SaKlnx9iGV9XSZEdfi0ph5Z18jkjYuQDlj88kfHZeH7JBbwk7GfyE5Pg8aD5PZTt1UJ1idW40vhpG6xgEr0_zJzWTxI-wwkvY2aSmISXcM8YgRAh0oF6o_f5k3nINSXyRhOdSu3TxVpZxoLH_AEzoXUYADgZsC6crQ1--cADKyBsQGUKiV2HDAjRZlQ0A6w-jT7SprmNDJr_gIu8lXWlB33GIze-ZYaVNLdYi4zPgIg0c6oSpsM7yY10eiJJwFwrOBNnKt2FbISUE7_0w33KLYkqJF-FX2F8e95rSNYVGORyu8jx98Z0OQ7CHMnTkQsVP2qD0NmbUe1vUVcgBiy3NwvfQ61mj9b-rIWRDQdHevr2yuUz3LIa5SVuuh9Nh9DDbbZXW3PfNlaNQM0GuAkpgPpwetwJya0TVvBtRUbNcUzq-fpevP_kbGPDF3ABu6AR9NYk58vOkJUL_fqWRDQYacrQ_dHzWHIIU5E-l-Q-WfCQ1f3mPhfRUxhPfcad5TnoqaqBnEmB_GjtpkANt6gmnKkYVDHHfqdEEJSaY9PubdBj2nt2sfE25eONQEgdrxz4XkitwkNwKKGW1zDrqN3FGN65AKBnAxm4pCNXi8kCXRw9o4Kw262bhE2J1Xae-jhNZl9AbpPg-zmOoERi1ya1933oPelGIexOHE3amocnkoArU3K00AsYLSXQgapECeDnH2LRpc3v8kuf_DsoxQYueKc-Iwx7206d-A8EB0YhcGjDhw6VQ_qYZ4P74CWDztlf7jXuRPOGZEHimWQWXvFOJhPk2tgFejLMrZsFWMyqIWCNpnAkSXAU6HDIgc--teVqwTJucgGe3a9ZOde_B55Ywum6hpxZrspEKGp6L4wkNg2nfMmrjL2q2ft0bWWA1BjuD3mjDABiba_TV8VRn98hc5K2eoeiGz4aloNcd6xDoD7SyHsGwsnIRXAowLtluZjUSdS0-LqFiIC66D3sxm-ocJohD6kEFZWCWpyGJ24TDYZRINftnujn9SJ-6juDbfJfKSy_tyjknxa04PxM4Xo0UsX9TotelH8pSujOp6m1sTItX6nwr9TNUODboux2Or-wlMNHdttKgJod08AyTkJhVu4jyIg-kB7oCdUFb-K9Rau1P7rjLWu8IV0U26MSSRyhNxi6oOXqIAXkZa5RSSn_9NB42iGIsHQqkBr_Pt5tbVo1cAPE0ayTCC3LpviqmdHDQaqI_04Xbit1oHGnjBq6hLV2H-ZIMUHljq7q_lqWqxnG4INzZBs597U-l2El_10jGQaceHBiDEQCdVVgKLrvrt-jXxGQdEpvhmnacSBizK8-sTFVxdLg2_juMvqcTi_HgIbBftCvKQZNEYQlbIkJ26P2PcIz7QCbDiF8hVKNtkaJv5iT2XB1tpC1frHVmCwd7BVTcgsYZ9VZpgKsCyG0QMkGf6_vcPBjnWrZQnUY9rDf_32Q1558SPMuvt3YoAdrzv1RwqxIDZczid0FIjVosPBSy7wu9ZbDJiRve7S-ICZtip0x2k0ls4UG4fFI9i8bAv8h8DrYsbvBRD8cYTvqkxPLxehQFymiOnSJcmMvqFog09NpjPROodWkg89bCDSlDQYVDeU_DO1-uI1TEuuHk3HCGxPyq3TD-qo5YaGch4SyvMhgIFsl521BvBrGWlK4OpWKUmj62uuAYAuEnOLAsx5vbxIizQvk3z-QtthlKq-N_uvJs9QEZHCUJxpuRNAE5vaanBMde5LYWL1DKBU7Sk_g9xF86ZDuSBKixBDErNBczHQZscC05V4gzIdX0wkrR8Rw2H2onXIdfg5R-o584VY0zBFRVG6EEMu4QjEt41ZQZcCSVgbwF4sBSH-fgNmDlRk7PuteZ8VCiCUM6j5a2GxM_DijaX91PuIfqO0rPBB1wpjPyZHfFUHOfUhK0m-kVvnJRLWUmi5g3mh_av8KBYF2xW9f-H4-hhj4EPD5RZ8Rud7huJa1dHa7wEni5MEEjN6I7Xunyli4Tvmk4PvSYtysi5Dxagtee2xwZQY8uj9n9rtnZXvpHbPbGwT6niJpUR7frJI-R8irBDR8-dt8wUETWJOrY3pZiNuQZ-YoIUIDQ-ySTRSPFbH3Uy0lJR5B9kFOvMCOt7i1QeTFLWKQ040I859-YnyURBJLupU0lujqgMaq5ULT_YM0X_EP4-dbWz4huZK089LJV7_ws2CQArxcG9TmXwVvLu9YYnoIAL2RshQO3V7XVHJ9a391N7S4OuWuL7pfaIL8-f0Fd4-dzskX7KGGDGU8ib88tGrxlU0_vSbv0-WDy73hgNKihUsXisWm58lUjNd6dJLTbyA7D5KyXhs3K8l7ctU_LQFHGM8DJmgt-lcm6JUB5XmItQ6ZBjBaUMF3cGLcAvvV8p7U00jt0T3obYxFnEYEVEBrn8jg3b5yn9vVf8OgeyJ17-prSYnquA8jk73dIDnsWu22Q_A2iamGlEQ8AkxVbqPz5b5T7OT-W1DF5jYUuTAcFJu17m08POHmPHn6DiDRcZ6X5c_SwfdWxwxdI1bQDX1bVm_W8y7Nq-PludcsTc_Y5EqkfuqScQgchimbr8u5pCK5CMUTvT-LPgzy0z0O6wVDqBOcnNpzQoeiCsw7U3O-4OmODCnlTIt51lvb6cAbHcmO_qpH8epRNG70zMnj56_Z09D2z9oJQbuCF8tgbYQyEi6ig3rFlQptZ3o4EeZ-r4dBZzZe9j7gmrRGC9tx63ltOixoyl2a8pXV4eOdlGjW22l6e38p-iUmxNZI3YKBPQkTS4tncFxGPq3i4sw-UX-GEyv5zeM4rGB0EDo0JHjm_DbzNPW7nxU-NfppijfZk5kEY2d9XVyrBoBBv2sm1J-7kcwVmV_uaGmUqvMxxHIzbiNqK8k598iq8PBYvMh74zsc1WlokHVWMCDgbPc65OopJq9KshnKpr_19bQFLy0LZU9KVc1A7wYDjzfKFa26ZBkoUcyjsh0rPCM9jiYH7lNceheg1gXBV9gBbBuA1i3Hd-8MEB-AqRP4PDgDiiEItVBI6_vxj57M2Lvf7KwFAJWEpu0jd3qjQeeEDi1HJFGb2zu4GcXGitoADy_D7I4UfthqxJWXkY2GHv-La9T91fm7B6uh-fC1YRA3840DQNKtDP2sFl0BrcVyyv9eFm3qjvt4BcjYdJCrNtO6emepuXTzYXvy1auy1S1JJyRJ9Rk_r7TSPNwBwn4UKMurgn8KwMbfSa2s6JSCskcMfiBNxEljCqlI-0ZNVue0-YVGHAU8kdHXEO82_cm22DBa_bf9vrG5KP568g_UKVVSMsY85r73ZhEzKc8ZFFqDl-b8TyR2XG_iHYmFSH9AjWp6o1wZJ4Qf6_8sh44kvFcgsxFGYIj2SKWPs2LDU0odGOJRTRKU2_nvVt5N6sVeUGWtaaoDDgYp5TXws6qX2M50TRwJg4Q_cb2GPQ7Vq4Xd2xiFfgX7Ntk6AkfLM2eMF0vexgbulqgt828CNBDQMEqUIbAYtLiZfz5OZT9q0tHaCUYD1TZrKk4VaId8YtxWHetrRQmvdgLKc09PJIw8capJ6dUS5ziN6p7FCizeQCAPQBPoa0GvyCOOpl016MRyLPu_dHrEOmRUqVk3KEsF8fCPGNDAwJ_chnpYH1qPn4C4kDIamncnLVS6T7lyUWjBFiCnH28HmT55uNlWA9XFcJNQG0XbCvETSswbYmHKyl3ykRI9fYCJHSsJSOIsAb7stZz54eTsRclsg7fkpu88BIkysO9BjtyEM2QtlAFQUCpOuUtwmWx42uOiy_8aQPep-ABOA4R5PJG_KcsByFVp0SPbPC-FPOR24YAlbnEAGpvOabIWOXkksrsnu5NLZEZGJHPGawLKUrKWLK6xWs2m_LzD34U5vAj3OLFjIoTTqsfOA93BrujA1w3rfu1THTSuAAzMu677Hd2mQVE9_rDYHP3ppYewANYoonpSDcg4J6kM6pUeoudTIHxcKqCO79O6IkRL3t2wbRg_8Fv5wDTFd5pPGAMSIa9QFFysZsobKgiyk5FTxPzvZKop-mEyjCjXvYzzHgKjREfPV67HV3YBgfeOLY80Jugf9OEzG-73NsdqohxOGPiTvFklB8-9NmjXEaL4zUPnZIVtdFnVikXnFFNoQaWgHLJ9bz8bXHcj8upGp-UA2Z6NS92AYz2fRmOOo2j-7gvxg59wAkxT_6iPNW7g1hng-E-GYx5J14FYu3bZ4bocOv_R9ELRNleRtFq4FK0YzGACjcnQ4q_VV2UqxGuYbmDEOTyGl0kx-xpuXjsgMHRJ7p17IRoLG_RwPJtc6wfQQgCid3aI1JQHeunEmovpxszaAswT7sB-g4HwYAqi41vfGAYWZo4WoBG-bYRrJJSXn3XDWoHxLLbcR2QFhb9uN09YJWvMj5UEqVuFVrrGt9t9T8HhyQmlSxRNDwBH29zgfLJOPYtUW8RySwd8KOJ7HumBBKJzDagHur7yNyTuGqvp3lB8BnfOqFYdacc_gStXfRU8xrcCAwymqOHh04Kt6F_yrCVDnSYjaUDjFzTNdYhxuEdOz_E5nbp_eCTMcWJDvL22x84dxRIiCDPKoTJieUNBMTBrzc7Bd7QaFVBw_rSO0yUS5_CWbMQQbsSumLfD0X_pLuUOVR9OXfSFZD9MOsu3tCFUKCoQpZqxOXgLebQW_y_VYeZcLv0pVh9EWKev6pcy2EeWy0DdQ7_WcwzXJ03N130gjblvAs6OgcRTVQI9WpchwlV6Y5j7Jztez6FOMjiYgMjGnTBQaqvfqrkWmWM7jdVBnIvXa5E8GIyDxj8trfdg5_FPeZUlxxQgXcDdILyBPMKxP0N2oq0cgLxU7wkemh-6WqAITqxmh0ZBkGnrhlfIMGGSaKLbcHP1uRPh84mmMzjO0TKgh9wyXOMNfgZO-5Tx8Fze7pAEglYjII7Raeo90H9k2JpBDeqE9v4-EiteXJtGW29eSIgHUCRwpb4MHje2Ic8CV_dR8fa5PwskfGl8H0ejZT5mwZVJdr2et2cMugSIdDoR1YB39Fj3U7Y9_I-TOm5tWCQZgxXq5Wo5g9dTfr7mTYCSxRry-jycXXZ3bnic7mWluz96RXwI-aro1yfPC_sCje5IgxDtIEGAvsm0BBcYn-RjuM7ANFE01C45uB2TKa_GRJfxAQ65XD8d0F_ER0JWGeb2I2K2QOi0TZWEdKZ3PScXiKQMMkPsaymdO2mZ9B_ov4oGF8YxpQC8AVmy1-vnEwXzJYqb5RnyT3uYjHAfkTeQXQPoa1lReM3hxZUzzB04mos_ySJgixxUY45bExqNZlBkEr4_gfrGMdE-nIkXlteEfSiEBzDTvWZzaK_cQ2Hlfwu7BrprfgmnmrPh-W5iSse460w-houYxvBXuA1LuPs2dYKjy4m6Lw21i7JxWCONqLOJGfzd8Kv--G6Sf5k3LMBpGzWPlZ_LIic_lCF6QolI4KnJtgg2VxVA09PY6F6rW9lwkdR06MIetAG9tEBXHKvGORPOSsJwhGfFjgdMeuznK1c1EEn7mWX6-eDreXVozIwBuxuSfhjhpphgA1FTEC8m5qZLYG7y5mQGBM9oBDAdQRYT6D5QAdoCRDqQnRrqv3EHA5FWW5Rp_CCz3AiJEbqLIAOzx6lxNNbRPCjhDIJKF3MzX5gzGwc5Uq05hk4ZYdHHSTtVXEVvtJK7R7sCC1pIjyE1cu0nxFIuW7Cajkid3uIplf2phtbWLPPHJDNER7QZfmD_zCFj1W8jajwAjHBzgpOqX3B2mknAyUjIfh4cRuI-GHyHx3d9tZM1pUAt5I6Kq2nXJz3gkWzoIBxeFvcEMCf1LXl3_hqj5kb--fTTRjJxYckQhaakLdB8Wf9czgyjICbvylK_KSGl_EMhWEJvRqpj4HIRV4e_ltIqURkBkdQxaoF5hW2nY9lYKsbfS5JXjJSKEoe2k3eWIes00KipPnJPFylRWJHi0KwxA96r4-ERMoq_Ig_WGfH5zdCN1pQ3BWMQKww0L4TuO8ER7_CUfuxdL25ehmZOaFkDHq4T6Ci_-J7emKQrquN9XJEaeq6ewgwLlG06WvH2BoGgr5ohhjKj_eOsPN9jgcnPqOdy7coDGhh4L_W-WVjcP2nOLTtgf2V3AVha0akpAY0aupnwTpe6KQ_9KPhg1u4hKmNiqHLQjeIfWRTKkQzFzwktdOGefKyqtBUE29wixXKkMxk-Ny53vNsaXcCiDIDYg6v6GJDXjrYtuZr3RBnTimIa5jv9lrqjLyssHRwD5FYqjz3FI5zfhbIRtTZCrFHIlJI08JzePP0b62FNVTYPza27KC1WpDSMr_nunAN7iR1EH5wbf-KPy2cL0LaLABQ-lyqRrdKQm1jTky5W9y4SulIajPhhBayK4_IHWTsOtmtLMEYXjZDBZirEr8fp4XPVNtWqxZAFprJqyA-PnHlhMMpR96oa9B1I7nzBbMHpsaa5tBvyJGv77hA-Bg8DtttFfx8TIQyV5uFGGenwX_NrNJkqT4TyFRCVc6DF3bdT6-wBFfQ4xoWyfeXr9BEEyxyqVUoIjv7_Ne23JvTURho5eBdJ5Rvr0uo67-Xv00-tftz55kLNR9CvEewnCA-KE1bW9kb0IEjEncAAiG-b02eFpe42-6o9tYiahrfZseZZgsrLcNzdIuylDxgC7xk4msohp5jX9UIg1LE_in0Tgg9MQSgyYA8kBqvTNWK2s6qJRfkp5xq4vKhKMA4LoqPiwmrEAgE2B6vdSUGCuPEkptxoMsk2vwnezwRFo9G4xGWVnNm64l5t81HYlWbrKnrgrrDf-iPUxxQ7XusiB5q8o3iFT9zthGrgHfvYsNF6Mve39qIp8o0QmtOWWlMh__XlApyuivJ_73ELmTXwNbuCjJIG76aZ_50sIV72LzrhUPpp91xVzY7QjQIpYVWdjEgVrwrM4oAdFh4FgMyCAreL1lWuv-N-CIJMvQ5ONFVcvs3jWnyUe0k2Eu3HLZDW65vu5T-4yhA56_kULFLttcZ47rTOGNAji7jC0Zjx92k1hph67rqLg-KibPhxGfZrgw4dq8y94n5IYJiM-EkASBFfvDa6azeyKFSVz8lcmFSTHO12LvGO19RqYTShPKYBsHoNbY7VEJ5u78jVZ-d0JoLUPqZ_w_oL9LuJ40AXIZUSV0057-bcEm_EA1bXYSXOyrJ3p_-L_o67VlFB7CHfHeDTOJw1UmBKE-7dSOQy7UAM-KR_1r_llfrjEjQmC_nM5ASFUP9sFhWedeROO_8f7v2LHYLUvveveVJfG2xxdOFJy3SN6IzpmZJTsIqoSTWaaY-HYMNooSY2NgI7UeHOqMer485tQo5B4Nad1mT7-8GHecGZXKA5_KOo2jz-OXKuEGqm2of6f0PUPOtN3UoAHoRaAGQA72QAiDSsw3xtIKJHNMxquDuPJuSQivGEjxwHporl9-kHR2mMlXbVXALzc_G03mRPWop6-sk9nKcFEJcVwUHX4DyBRlUByc2jVgvETIQuqOw_5KXbi8Y5yRRFnmx8RxRzM7EQCipwLUzQEPt94R1ntZMpRAa2enSCKrhvyJDEU22tz2QxS4wjHhDyWAZnu3e-fcREFVs5PTd22iFfk0XC-JEacr06Gh_dWsgS1nXwkbjyfresp6ketOPQveNfOYGLSuE-VUAi4gzgCb7vFZtIdSrmVZMtDI17Z4NJgBulFR3EULT-VBBkqkJUlpdQfwJhfnTPxl5sizET-iFFTgCQFGf0_JoipLmxG64QEo8LCipxfjxOMi5bP1bUN5bgYT4XS20bTqLF5gsMOL-Q8lWG5jpY3T3ZXuqF9iSHclB0UCQzG4g3j-vOz7dsKGjkH97MPIptU-l1zhuM5gET6PsCcxkgB8rtzkeGOSUetHwJGRVfeQvu6V0Gdc29ryvPi9k0sYaBwyc2lDUSeEoyqhJ8RDVOhCrC7oDE3Ba2hDdP-98UZRSuW6hcJmeiOlHPkAAEYfTAyLlQZ4ZUfHYFWeig375xdcTUMazjinCWNdPFtiEw-s-ec81SLsqa8TvcO0moLDPfn0v1-3NC_21m2rWcPQF2b7hQnyzlTH7uZkaiU2uTzHO6onHq4IX4sC68-PAPQGBtLImx5fYDUi9RiOi__Yh1Aef_2TTgqaPh00ItmHqrJCQaN9RSaFhACoWZHfQ4y15R7X_ceHlM4gX4bnwaRWMCy2z2rjlfNyYjTPHLCNEu7N5HM9lP-gXt889XUN0gvg2YVAP7mx9PGPSj5OL4-fa4aAmi2FQquw6ZAXI1D93JvOpsCTKHHD2j1JBUyd4eTws83rKyaCZwgfuaPcwmySE5oSQxwer4RZbOJ0GseO03iEZSU28t0V2CBckJoPAynAyKK8PF-qBDcVOITSr_uZ3c4eX28pE5aVIcsKESXN1Fq-ULUD-2ouTJearCATvrdF2ntjf5mr9I43Z664Rs6N3rOBO0DJ5eT9j7AxzX6DIeVHjNmftmI6uIqYxWaBfr8BXXnMHsJg4rNXBQmAV2CyuaCDC27YRoIgKakSalaneW3lLDKLIP2B_Rgmcuc2n16gGdCJoxpJ3n_xKoFaLVDWjm6SPsIcZ8GST-Vr0zjxIGCx3fe9ir5CCdT5Ng1TBU7jbZ8u2fI1ubraF4jpD04WAH45XvOCbgkP1-ltNGRi3AZu3r-X173FVrW9AhWELUpalrJhHs6SEHqnKdXGwEY5GQgCAhLA8lSdKT7J12Osa0yOKxza9aYn0pa8RHiwd1NWtQlMRQBzPgs7vOt0R1T_w2FX3xamPr76If2A3mL3nZchTJ0780tgxAR3NBqmDeqPvicd47YqSiiIAuhe6KZM05pg6kkOuYIwdQHazDrjmFJUYOmD5T-KBgUQ2emfjFEUDmRpfonHAxkeMNtBomSg0uFo8fz0HRE3f0w6eZas1UvnSqDXN7SCw7s93i5_sAeMMDTc5puEqpBMRp6c5UWCoxftpzAw-jPDiYFIF81DJZ6UWuDc2RSB8H_13byzpn6vNVHKKwZKa5Why2CFiX72DhwHsiClPVSdxQC1N2XnyKPMMluoqgicgI89uAtSK4OYTdeNxOerZumzqFPtUt0t31pzfchOvaQ6wwASTp4wt3Z_6d-9TqL8CdcryAHV8xpdZXE9FUZNCZ2ngYKhxg2HZmrXRlVUYu0P74tHZ31YUl_YaNIgYSdFIFcJkSKRe8g4HVjFGL9QOkBhJUECoJQHgk2ZGq3iSrt5YwvbgVDYl66urOoPvEgG6jYfQrbhkaiRMYi2PQZFdaD2BpobOiUsSqu20kJn52nDw4gn8cfzaN4ke5wpmoYg1WYlk8iUYOdmIQhP6r6mZnEHhwAgXrWtVZAlpVz3Hema8iB_7MMstGNdLutWtPblYlVPc-qJpuZP8vh_4xSTO338pG8GRfTZwnazrvzCC0u_UJgnQQorWGbFfFoFdVIVZIvMTxjji00rIINxS1qs_t47ZdepjChqTD9I3a8OrN8PwlmyuaA0c0Js3b3W_YP-Bq7_m_WoEi5P8KIOG70iRz4OOAeVIPurfGVS1kER6g9rnqw0b2ANg1uH_lPkc7PmHpG7vNBptlLWnbNRlriMPnQWZwmfdW64OrkvPUbFhUSS2eRcywPs7sm0oRYTBYXLT1B7ZAbltrXq0pPWRhupVJ1rRIsxUuZKzUO7ZdHf9yd8V2f308ip_N5xiuvySxjxLz9mDKzfpKnjG4Aybx1IwkpDFNsuj-yjgNPO3JfMB7N-IIpO-qioDwHJHR2pcZ6D1Kt3kfTSu-g2Wi8-GEFXDHe5-tLvFS2DoXjnjxHtzOocNLCF3d7UAPBLdBxWddGjdbyb8FR91RuWRfO8PqbM-MbzM5CGVggOqyhr9ZYBrdptYU8rKWH7P6j8KKMQ0Qw2Si-RV1AzWEjc5DBLmIagv51u4Yzcta2zLR0LOS1aAsGmtnbwDWioeV2BecJyrRm20duHPFe1PFos6uhXDvGhLhOk6SYkXbJAGvbjRjFWUhbaLcEnoRM1k6KRakEWz92arIBhWM07YUeT-G86yHz-ApnuF2ry8zk2OXUPik1iU1zTzxcH2eOge3-SaRlKOO63bo_jA_8g-Yw5ni-JV6JbXDb1-hWQ43InCcsW7iDTFyzYv_zD0ygnhm2LkpOaG3doXtqB9aRMSxtq5CqlzPxIRI_5yde99iSHba7zQAm1qGLkn2iPna-qJ8fuFAFRaGpS-ZwdwbrlLE9VHKw-0oXezG_TIFHSh5q5hTA2Uzrq6zGu9H547PBtLnGf8cZOAUDexQwhMeTQWHT6yTeVfoCyHwTRe1EHcCN1vgQA9YXKJwimmuVJ6rKp7GLSyPGwz5YX9PEtjH2-6yUHbamvbZRq-CbJF95nfQP3AgeWjrc9_qoKXBiTrEenVcbmo12q_rW037sfHSao4UZ7xzSSdJbtyWSeKJ_q_7rR33y6t8HvFlqH4ScM0Cl_rCoLgbk1ecuV6cG_rSS921_COCc_yFiIQ_OpZGyLE5f5wHCGGU1RMoRMcnpZrsRfFyCDuQTgDtwlXuKH2oI1_6DZMIzleHwZPFXesdIjsgXVFXnne01MWm7-51auBxzG_cbR1XNlQ8pvwRt9tAM8YEKmg-O9jpJaho9UArDMiKNWNOo3ZiHy7UJcWkK95odh91wiSWin3QmBNmVT-viapuiKd73-YuoTAiIyrKriobu9sGBIdo47ywo-fQ_PO9XEztOuOzMIUvyPYWzbcf-pabi5D7p2a7bqF3pMGkAuiFo0IF-KY_bDyrFoEnONEvQp9FNYTQM3RuNpPRd8LXcAM6Y5DdkPrsjafqOXtV86OHXq9nUXlBGx2yVRxXwQvJIvCcwSGnCpBVJ7uRf7TtdPPltGmURQZpiaHEI_W5v8V48TvO06TcmV0iveeCd1X4sUIec6_yN-f4Kl9Q_N928FF4z0wNPO6S8LQPzH0zqj1QvFbFi_4IIXEPx_0G4_0G4g9VqHj-X6TTiB6FQ-FRe-_5XQlV-wGcWZ2_FysIsa7Dc5ikkElPvk3M-LwRABV35l4jorRfhTJ1uIDex-VNi1Ulc_TUDCEMxs1XIpISowaWl3uHPBQZ5tb7J0mjL5Tja3c8m8HTnPabUeh1GzTXEu1pd4uLsYGdtylNCN15RrMNMw0gz2IxQEWCJYC-hWnBd88to1cDngrtAd6DddIph46eQRnV-ozhItjxx5MhU_thTcO_LPd2An9-6jTQO6u7_jNZD5a1sqFhnl8S0MND-rYyTvvlgKg-D-sVCczJYGP5lY_k-LxsSXqrO-raNEMjJm1hZ2wEZySr9n3BjHnjXrAzzmTXQ1lvLRwKfutceYaqmYQ2muU4yrLk1DB1c9E-UuhIBoc1rNh8bEBpGfVSHsAn1s4G1SCI_c18aUno7OkKwUkRWYbNoknx1Vdy2tT7xXuIRAe4LkZPbYdBgp-IMpj-5Nz4qB5iaVY9qMXIY4HpjqoDIsGsUoJr6N3dEk0vddztKpgXmtOc79F2YYxv4Q1oCVV59ROIp34AUu-XROKJnhElfIMTk6fZ6mfdG11TAh32JACUBZnjXg24ZmbdEz_mQaVBrRlJDoy8P15KnYlkyzHq2rxR1vGaHBZ-nf91WBC59PTAhUvho6mEHZZ0RmtZ3zTSIlL6cAzz32zdkVwdMAQv3mp2ZeNYLJTNSoj0EEgp-Uemh65AmjYUFuFOJoNE8oCeXymwvEdT1MkmLnX4MIzBJVh7N5Fj70DQJKi5DdUbksHRLbcwb9QuR-AuSvCYv_pCXgSCmtsMqGljZFJKWSNf18lPrQoWTFtKrJfnwRLRpJ5WblVIFG3gz10y7grDJdc6di2cD79LM-J4mReL0_xKbrCwLUqHqCwD1pZ5SgLc5u57vCQRAMGO1_g3gO1e3MhyuOI9Z_Iju94bIYC8IcWt3YJjPG6axe4LgbgIsFck2zmsijk7sDXs9MfO44IwT8KfIHbBKRsYRI5w_L5Ga2mtJ_rCnGWdU9skU6Rv-Bfa9_z5R_2kbsg9kDu_3kZoGNbtd6GblgLp67H8Vm-f0Fp7V5fiLfl8YYfsUcxRHKcMI0HgF6CovmEM7fyyhM2Hln9TyO-vv5brkJxRAjjff4yUs4dE41nc_TECID7qZ1PvUSSyRlHJw61iF6WrfJojL5Yc1dDz0_xx0l9guqJkPcf9ZinrgRo8iR8yAYXhx2OxgIu27kKuQhU5j1-nfdkkjA_RA9DMV7ApEFE3kXXtFgubHH7pEDu8v2VMFy6j8XH5gUXsWi3Gd21ldmbpI58_A2iG6y6b3pwiHzF9tNuxAxIebUyA4mQGPIXsqgPzh3JE1z4AaM204jPQpFQONloVm2p-edobpc9MuzYOLE-JUXFh2ySnRpReHGC_HVkuOpA7EdmvoEO61JoTad51hD5mjwVnz1QZQwEULpGa_DNATN_XiN80FoREiXEWX8_pYn2Zx3SLNWqtDpLOyEdYwzTqaYSY6tUrZykJuFdWnp7gezeG7XGz1YXTX2G3WjpblDuXG6kCmITeuiq2LombSoNSfJWV2eiUIaZpd3W1Rk3udh7cH7kuW14iHbZIw6vYqrN6eSkLVBx5nSIKdSbDKVsq1flcFZ-9xIyZS27pxLZ5HeyFxYqWDr-k60AClP01KvkLqRoli6EzfPuN5CnoJlRHmeyqtM6BSscXVjtgLkvgLCKPGJqxqRRTTeKf9ifRWhWBf5BFQA80wz5MiGGO4TCMEK0zdVEXYO4zFNIuQ2c33MQUOk0bBlth1f-vlysSdarnViWAZ9dFMmFmtGrJVIZoGbwX37-wy3d5oA3I6tzLaqn_mkHE7jltfcOU6qKibigTi64CY3tMRedQm");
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
                const randomBtn = managerPanel.querySelector('#random-theme-btn');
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
                    favorites = newFavorites;
                    favoritesSet = new Set(favorites);
                    localStorage.setItem(FAVORITES_KEY, JSON.stringify(favorites));
                }
                let isBatchEditMode = false;
                let selectedForBatch = new Set();
                let lastClickedThemeName = null;
                let touchTimer = null;
                let preventNextClick = false;
                let touchStartX = 0;
                let touchStartY = 0;
                const _isTouchDevice = window.matchMedia('(hover: none)').matches;
                function setCollapsed(isCollapsed, animate = false) {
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
                            setTimeout(() => { content.style.maxHeight = ''; }, 300);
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
                        const serverThemeNames = new Set(Array.from(allThemeObjectsMap.keys()));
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
                        if (!fresh && allParsedThemes.length > 0 && isThemeListIdentical() && themeItemMap.size > 0 && contentWrapper.querySelector('.theme-list')) {
                            updateActiveState();
                            return;
                        }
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
                    if (!entries.some(entry => entry.isIntersecting) || listMode !== 'scroll'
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
                        linkBgBtn.children[0].className = 'fa-solid fa-link-slash';
                        linkBgBtn.title = __xT("_j4k8yU2Q7MgVLqsSrp");
                    }
                    if (linkDaynightBtn) {
                        linkDaynightBtn.style.display = enableDayNightBinding ? 'inline-flex' : 'none';
                    }
                    const pair = getPairForTheme(theme.value);
                    if (pair) {
                        linkDaynightBtn.classList.add('daynight-linked');
                        const otherTheme = pair.dayTheme === theme.value ? pair.nightTheme : pair.dayTheme;
                        linkDaynightBtn.title = `${__xT("B-QDCC_o2KvSfdOHB7S_EdRhI6nhSx3KqlPrrHVf")}${otherTheme || __xT("Xxfb97sr")})`;
                    }
                    else {
                        linkDaynightBtn.classList.remove('daynight-linked');
                        linkDaynightBtn.title = __xT("JYGZwffGurqunkG1");
                    }
                    if (isBatchEditMode && selectedForBatch.has(theme.value)) {
                        item.classList.add('selected-for-batch');
                    }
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
                            const allIdsSet = new Set(getAllDescendantTagIds(tagId, tags));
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
                    const savedScroll = scrollTop !== undefined ? scrollTop : contentWrapper.scrollTop;
                    themeItemMap.clear();
                    _activeThemeItem = null;
                    listObserver.unobserve(listEnd);
                    listEnd.remove();
                    const oldList = contentWrapper.querySelector('.theme-list');
                    if (oldList)
                        oldList.remove();
                    const list = document.createElement('ul');
                    list.className = 'theme-list';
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
                        if (searchFilterFn) {
                            let targetText = (theme.display || '') + ' ' + (theme.value || '');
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
                        bar.style.display = listMode === 'page' ? 'flex' : 'none';
                    });
                    if (listMode === 'page') {
                        const totalPages = Math.ceil(filteredThemes.length / pageSize) || 1;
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
                        const startIndex = (currentPage - 1) * pageSize;
                        const endIndex = Math.min(startIndex + pageSize, filteredThemes.length);
                        const pageThemes = filteredThemes.slice(startIndex, endIndex);
                        const tags = loadThemeTags();
                        const tagsMap = new Map(tags.map(t => [t.id, t]));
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
                }
                function getAllDescendantTagIds(tagId, tags) {
                    if (!isSubtagsEnabled())
                        return [tagId];
                    const result = [tagId];
                    const queue = [tagId];
                    while (queue.length > 0) {
                        const currId = queue.shift();
                        for (let i = 0; i < tags.length; i++) {
                            if (tags[i].parentId === currId) {
                                result.push(tags[i].id);
                                queue.push(tags[i].id);
                            }
                        }
                    }
                    return result;
                }
                function isThemeMatchingFilters(theme) {
                    if (activeTagFilters.size === 0)
                        return true;
                    const tags = loadThemeTags();
                    const themeTags = (theme && theme.tags && theme.tags.length > 0)
                        ? theme.tags
                        : getTagsForTheme(theme.value, tags);
                    if (tagFilterMode === 'and') {
                        for (const tagId of activeTagFilters) {
                            let matched = false;
                            if (tagId === '__FAVORITES__' && favoritesSet.has(theme.value))
                                matched = true;
                            if (tagId === '__UNCATEGORIZED__' && (!themeTags || themeTags.length === 0))
                                matched = true;
                            if (typeof tagId === 'string' && tagId.startsWith('__SUB_UNCATEGORIZED__:')) {
                                const l1Id = tagId.split(':')[1];
                                const l1Tag = tags.find(t => t.id === l1Id);
                                const l1Themes = l1Tag && l1Tag.themes ? l1Tag.themes : [];
                                const childTagIds = tags.filter(t => t.parentId === l1Id).map(t => t.id);
                                const belongsToL1 = (themeTags && themeTags.includes(l1Id)) || l1Themes.includes(theme.value);
                                const hasChildTag = themeTags && themeTags.some(tId => childTagIds.includes(tId));
                                if (belongsToL1 && !hasChildTag)
                                    matched = true;
                            }
                            else if (themeTags) {
                                const targetIds = getAllDescendantTagIds(tagId, tags);
                                if (themeTags.some(tId => targetIds.includes(tId)))
                                    matched = true;
                            }
                            if (!matched)
                                return false;
                        }
                        return true;
                    }
                    for (const tagId of activeTagFilters) {
                        if (tagId === '__FAVORITES__' && favoritesSet.has(theme.value))
                            return true;
                        if (tagId === '__UNCATEGORIZED__' && (!themeTags || themeTags.length === 0))
                            return true;
                        if (typeof tagId === 'string' && tagId.startsWith('__SUB_UNCATEGORIZED__:')) {
                            const l1Id = tagId.split(':')[1];
                            const l1Tag = tags.find(t => t.id === l1Id);
                            const l1Themes = l1Tag && l1Tag.themes ? l1Tag.themes : [];
                            const childTagIds = tags.filter(t => t.parentId === l1Id).map(t => t.id);
                            const belongsToL1 = (themeTags && themeTags.includes(l1Id)) || l1Themes.includes(theme.value);
                            const hasChildTag = themeTags && themeTags.some(tId => childTagIds.includes(tId));
                            if (belongsToL1 && !hasChildTag)
                                return true;
                        }
                        else if (themeTags) {
                            const targetIds = getAllDescendantTagIds(tagId, tags);
                            if (themeTags.some(tId => targetIds.includes(tId)))
                                return true;
                        }
                    }
                    return false;
                }
                function filterThemeList(scrollTop) {
                    buildThemeListLazy(scrollTop);
                }
                function updateTagChipsActiveState() {
                    const container = managerPanel.querySelector('#theme-tags-container');
                    const subtagsContainer = managerPanel.querySelector('#theme-subtags-container');
                    const cachedTags = loadThemeTags();
                    if (!container)
                        return;
                    container.querySelectorAll('.theme-tag-chip').forEach(chip => {
                        const tagId = chip.dataset.tagId;
                        if (tagId) {
                            const isL1 = chip.classList.contains('level1');
                            if (isL1) {
                                const childIds = isSubtagsEnabled() ? cachedTags.filter(t => t.parentId === tagId).map(t => t.id) : [];
                                const hasActiveChild = childIds.some(cId => activeTagFilters.has(cId));
                                const hasSubUncat = activeTagFilters.has(`__SUB_UNCATEGORIZED__:${tagId}`);
                                const isL1Active = activeLevel1TagId === tagId;
                                const isDirectActive = activeTagFilters.has(tagId);
                                chip.classList.toggle('active', isDirectActive || isL1Active || hasActiveChild || hasSubUncat);
                            }
                            else {
                                chip.classList.toggle('active', activeTagFilters.has(tagId));
                            }
                        }
                        else if (chip.dataset.special === 'favorites') {
                            chip.classList.toggle('active', activeTagFilters.has('__FAVORITES__'));
                        }
                        else if (chip.dataset.special === 'uncategorized') {
                            chip.classList.toggle('active', activeTagFilters.has('__UNCATEGORIZED__'));
                        }
                        else if (chip.dataset.special === 'all') {
                            chip.classList.toggle('active', activeTagFilters.size === 0);
                        }
                    });
                    if (subtagsContainer) {
                        subtagsContainer.querySelectorAll('.theme-tag-chip').forEach(chip => {
                            const tagId = chip.dataset.tagId;
                            if (tagId) {
                                chip.classList.toggle('active', activeTagFilters.has(tagId));
                            }
                            else if (chip.dataset.special === 'sub-uncategorized') {
                                const subUncatKey = `__SUB_UNCATEGORIZED__:${activeLevel1TagId}`;
                                chip.classList.toggle('active', activeTagFilters.has(subUncatKey));
                            }
                        });
                    }
                    const modeBtn = container.querySelector('.tm-filter-mode-btn');
                    if (modeBtn) {
                        modeBtn.title = tagFilterMode === 'and' ? __xT("ltqciPefySfpA6O-J4ZCBHPM1RvBJ5y3v5bRIvKZIi_nUmBekVDnkcSgy1RMD9OH") : __xT("ltqciPefKVf1APL-LgkV7KpYPOR1CNgwiOSiIjR9kLpCWfzekeDbkcSgy1RMD9OH");
                        modeBtn.innerHTML = tagFilterMode === 'and'
                            ? '<i class="fa-solid fa-layer-group"></i>'
                            : '<i class="fa-solid fa-circle-nodes"></i>';
                        modeBtn.classList.toggle('active', tagFilterMode === 'and');
                    }
                }
                function handleTagFilterChange() {
                    localStorage.setItem(ACTIVE_TAGS_KEY, JSON.stringify(Array.from(activeTagFilters)));
                    updateTagChipsActiveState();
                    currentPage = 1;
                    filterThemeList(0);
                }
                function softRefreshUI(changedThemeNames = null) {
                    const cachedTags = loadThemeTags();
                    buildThemeTagIndex(cachedTags);
                    if (Array.isArray(changedThemeNames) && changedThemeNames.length === 0) {
                        renderTagsUI(cachedTags);
                        updateTagChipsActiveState();
                        return;
                    }
                    const tagsById = new Map(cachedTags.map(t => [t.id, t]));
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
                    updateTagChipsActiveState();
                    const itemsToUpdate = changedThemeNames
                        ? changedThemeNames.map(n => [n, themeItemMap.get(n)]).filter(([, item]) => item)
                        : [...themeItemMap.entries()];
                    for (const [themeName, item] of itemsToUpdate) {
                        const theme = allParsedThemesMap.get(themeName);
                        if (!theme)
                            continue;
                        const oldTagsDiv = item.querySelector('.theme-item-tags');
                        if (oldTagsDiv)
                            oldTagsDiv.remove();
                        if (theme.tags && theme.tags.length > 0 && tagPillDisplayMode !== 'none') {
                            const tagsDiv = document.createElement('div');
                            tagsDiv.className = 'theme-item-tags';
                            theme.tags.forEach(tagId => {
                                const tagObj = tagsById.get(tagId);
                                if (tagObj && isTagPillVisible(tagObj, theme.tags, tagPillDisplayMode, tagsById)) {
                                    const pill = document.createElement('span');
                                    pill.className = 'theme-item-tag-pill';
                                    pill.textContent = tagObj.name;
                                    tagsDiv.appendChild(pill);
                                }
                            });
                            if (tagsDiv.children.length > 0) {
                                const buttonsDiv = item.querySelector('.theme-item-buttons');
                                if (buttonsDiv) {
                                    item.insertBefore(tagsDiv, buttonsDiv);
                                }
                                else {
                                    item.appendChild(tagsDiv);
                                }
                            }
                        }
                    }
                    filterThemeList();
                }
                const ACTIVE_TAG_PATH_KEY = 'theme_manager_active_tag_path';
                let activeTagAncestryPath = readLocal(ACTIVE_TAG_PATH_KEY, []);
                let renderAllAncestorSubtagRows = false;
                function saveActiveTagAncestryPath() {
                    localStorage.setItem(ACTIVE_TAG_PATH_KEY, JSON.stringify(activeTagAncestryPath));
                }
                function syncActiveAncestryPath(allTags) {
                    if (!isSubtagsEnabled() || activeTagFilters.size === 0) {
                        activeTagAncestryPath = [];
                        return;
                    }
                    const validPath = [];
                    for (const tagId of activeTagAncestryPath) {
                        const tag = allTags.find(t => t.id === tagId);
                        if (tag) {
                            validPath.push(tag.id);
                        }
                        else {
                            break;
                        }
                    }
                    activeTagAncestryPath = validPath;
                    if (activeTagAncestryPath.length === 0 && activeTagFilters.size > 0) {
                        for (const filterId of activeTagFilters) {
                            let currId = typeof filterId === 'string' && filterId.startsWith('__SUB_UNCATEGORIZED__:')
                                ? filterId.split(':')[1]
                                : filterId;
                            const ancestors = [];
                            const visited = new Set();
                            while (currId && !visited.has(currId)) {
                                visited.add(currId);
                                const tag = allTags.find(t => t.id === currId);
                                if (tag) {
                                    ancestors.unshift(tag.id);
                                    currId = tag.parentId;
                                }
                                else {
                                    break;
                                }
                            }
                            if (ancestors.length > 0) {
                                activeTagAncestryPath = ancestors;
                                saveActiveTagAncestryPath();
                                break;
                            }
                        }
                    }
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
                function renderTagsUI(cachedTags) {
                    const container = managerPanel.querySelector('#theme-tags-container');
                    if (!container)
                        return;
                    container.innerHTML = '';
                    const oldSubtags = managerPanel.querySelectorAll('.theme-subtags-row, .tm-breadcrumb-bar');
                    oldSubtags.forEach(el => el.remove());
                    const subtagsEnabled = isSubtagsEnabled();
                    const modeBtn = document.createElement('div');
                    modeBtn.className = `tm-filter-mode-btn${tagFilterMode === 'and' ? ' active' : ''}`;
                    modeBtn.title = tagFilterMode === 'and'
                        ? __xT("lILZzw--0heyj19WqZqElY2-hjOP19YAg5zGmp30WnMd5cAhJ22P369c6PWBdN5mCMKfznOuR4tj0tT_-kC2LCTf5hg7lp") : __xT("vKPeujy6KXZiwq9WQ3jWxMrjraDOwTWDj5Nr_nzGvvYFUkT1pXspfmAlpe4JmUYZ8ENKgK19dyU1u4QAJrZ3tdpntfPAwVdFp3P94yZZ");
                    modeBtn.innerHTML = tagFilterMode === 'and'
                        ? '<i class="fa-solid fa-layer-group"></i>'
                        : '<i class="fa-solid fa-circle-nodes"></i>';
                    modeBtn.addEventListener('click', () => {
                        tagFilterMode = tagFilterMode === 'or' ? 'and' : 'or';
                        localStorage.setItem(TAG_FILTER_MODE_KEY, tagFilterMode);
                        if (tagFilterMode === 'or') {
                            let activeTagToKeep = null;
                            if (activeTagAncestryPath.length > 0) {
                                activeTagToKeep = activeTagAncestryPath[activeTagAncestryPath.length - 1];
                            }
                            else if (activeTagFilters.size > 0) {
                                activeTagToKeep = Array.from(activeTagFilters)[0];
                            }
                            activeTagFilters.clear();
                            if (activeTagToKeep)
                                activeTagFilters.add(activeTagToKeep);
                            toastr.info(__xT("ObWGsgOy8NFmGCKBmjbLAYR1Q-l9HdiVPqU15cOG17R9fh7355r5u-fuSCIquiPuIW9"));
                        }
                        else {
                            toastr.info(__xT("0yIWyx3PnW-QfU4kpPiO39YPswO07chOaz9_es21rlKDMrI4LqlM1mBli3qRPmL8882hPa"));
                        }
                        handleTagFilterChange();
                        renderTagsUI();
                    });
                    container.appendChild(modeBtn);
                    const allChip = document.createElement('div');
                    allChip.className = `theme-tag-chip ${activeTagFilters.size === 0 && activeTagAncestryPath.length === 0 ? 'active' : ''}`;
                    allChip.dataset.special = 'all';
                    allChip.innerHTML = __xT("LYLQsa");
                    allChip.addEventListener('click', () => {
                        activeLevel1TagId = null;
                        activeTagAncestryPath = [];
                        saveActiveTagAncestryPath();
                        activeTagFilters.clear();
                        handleTagFilterChange();
                        renderTagsUI();
                    });
                    container.appendChild(allChip);
                    const favChip = document.createElement('div');
                    favChip.className = `theme-tag-chip ${activeTagFilters.has('__FAVORITES__') ? 'active' : ''}`;
                    favChip.dataset.special = 'favorites';
                    favChip.innerHTML = __xT("MEO6Vp");
                    favChip.addEventListener('click', () => {
                        activeLevel1TagId = null;
                        activeTagAncestryPath = [];
                        saveActiveTagAncestryPath();
                        if (activeTagFilters.has('__FAVORITES__')) {
                            activeTagFilters.delete('__FAVORITES__');
                        }
                        else {
                            if (tagFilterMode === 'or')
                                activeTagFilters.clear();
                            activeTagFilters.add('__FAVORITES__');
                        }
                        handleTagFilterChange();
                        renderTagsUI();
                    });
                    container.appendChild(favChip);
                    const uncatChip = document.createElement('div');
                    uncatChip.className = `theme-tag-chip ${activeTagFilters.has('__UNCATEGORIZED__') ? 'active' : ''}`;
                    uncatChip.dataset.special = 'uncategorized';
                    uncatChip.innerHTML = __xT("XxfGNP7B");
                    uncatChip.addEventListener('click', () => {
                        activeLevel1TagId = null;
                        activeTagAncestryPath = [];
                        saveActiveTagAncestryPath();
                        if (activeTagFilters.has('__UNCATEGORIZED__')) {
                            activeTagFilters.delete('__UNCATEGORIZED__');
                        }
                        else {
                            if (tagFilterMode === 'or')
                                activeTagFilters.clear();
                            activeTagFilters.add('__UNCATEGORIZED__');
                        }
                        handleTagFilterChange();
                        renderTagsUI();
                    });
                    container.appendChild(uncatChip);
                    const tags = cachedTags || loadThemeTags();
                    if (!subtagsEnabled) {
                        activeTagAncestryPath = [];
                    }
                    else {
                        syncActiveAncestryPath(tags);
                    }
                    if (tags.length > 0) {
                        const rootTags = subtagsEnabled
                            ? tags.filter(t => !t.parentId || !tags.some(p => p.id === t.parentId))
                            : tags;
                        rootTags.forEach(tag => {
                            const chip = document.createElement('div');
                            const descendantIds = subtagsEnabled ? getAllDescendantTagIds(tag.id, tags) : [tag.id];
                            const isPathActive = activeTagAncestryPath.length > 0 && activeTagAncestryPath[0] === tag.id;
                            const isDirectActive = activeTagFilters.has(tag.id);
                            const hasActiveChild = descendantIds.some(dId => activeTagFilters.has(dId));
                            chip.className = `theme-tag-chip level1 ${isDirectActive || isPathActive || hasActiveChild ? 'active' : ''}`;
                            chip.dataset.tagId = tag.id;
                            let count = tag.themes ? tag.themes.length : 0;
                            if (subtagsEnabled) {
                                const allThemeNames = new Set();
                                descendantIds.forEach(dId => {
                                    const dTag = tags.find(t => t.id === dId);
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
                                if (subtagsEnabled) {
                                    if (activeTagAncestryPath[0] === tag.id) {
                                        if (tagFilterMode === 'or' && activeTagFilters.has(tag.id) && activeTagAncestryPath.length === 1) {
                                            activeTagAncestryPath = [];
                                            activeTagFilters.clear();
                                        }
                                        else {
                                            activeTagAncestryPath = [tag.id];
                                            if (tagFilterMode === 'or') {
                                                activeTagFilters.clear();
                                                activeTagFilters.add(tag.id);
                                            }
                                            else {
                                                activeTagFilters.add(tag.id);
                                            }
                                        }
                                    }
                                    else {
                                        activeTagAncestryPath = [tag.id];
                                        if (tagFilterMode === 'or')
                                            activeTagFilters.clear();
                                        activeTagFilters.add(tag.id);
                                    }
                                    saveActiveTagAncestryPath();
                                }
                                else {
                                    if (activeTagFilters.has(tag.id)) {
                                        activeTagFilters.delete(tag.id);
                                    }
                                    else {
                                        if (tagFilterMode === 'or')
                                            activeTagFilters.clear();
                                        activeTagFilters.add(tag.id);
                                    }
                                }
                                handleTagFilterChange();
                                renderTagsUI();
                            });
                            container.appendChild(chip);
                        });
                        if (subtagsEnabled && activeTagAncestryPath.length > 0) {
                            let lastRowRef = container;
                            const breadcrumbBar = document.createElement('div');
                            breadcrumbBar.className = 'tm-breadcrumb-bar';
                            const rootCrumb = document.createElement('span');
                            rootCrumb.className = 'tm-breadcrumb-item';
                            rootCrumb.innerHTML = __xT("j7hbhAdoL4RXtRo5Rs2oa48qUcL6wKdEfrbtV_oZE7R648XfErc6euSeGEPGwHqIkXWoGJSkS98MavZrXM9iLo-idiJzyGwroYC_12vU6RY1sFluf43NX9W0U-TcTYucp0NJnZVlDhwlfAPPLTn0aufk-ODasyyMB1N");
                            rootCrumb.addEventListener('click', () => {
                                activeTagAncestryPath = [];
                                saveActiveTagAncestryPath();
                                activeTagFilters.clear();
                                handleTagFilterChange();
                                renderTagsUI();
                            });
                            breadcrumbBar.appendChild(rootCrumb);
                            activeTagAncestryPath.forEach((pathTagId, idx) => {
                                const pathTag = tags.find(t => t.id === pathTagId);
                                if (!pathTag)
                                    return;
                                const sep = document.createElement('span');
                                sep.className = 'tm-breadcrumb-separator';
                                sep.innerHTML = `<i class="fa-solid fa-angle-right"></i>`;
                                breadcrumbBar.appendChild(sep);
                                const item = document.createElement('span');
                                const isLast = idx === activeTagAncestryPath.length - 1;
                                item.className = `tm-breadcrumb-item${isLast ? ' active' : ''}`;
                                const descIds = getAllDescendantTagIds(pathTag.id, tags);
                                const allThemeNames = new Set();
                                descIds.forEach(dId => {
                                    const dTag = tags.find(t => t.id === dId);
                                    if (dTag && dTag.themes)
                                        dTag.themes.forEach(th => allThemeNames.add(th));
                                });
                                item.innerHTML = `${escapeHtml(pathTag.name)} <small style="opacity:0.6;">(${allThemeNames.size})</small>`;
                                item.addEventListener('click', () => {
                                    activeTagAncestryPath = activeTagAncestryPath.slice(0, idx + 1);
                                    saveActiveTagAncestryPath();
                                    if (tagFilterMode === 'or') {
                                        activeTagFilters.clear();
                                        activeTagFilters.add(pathTag.id);
                                    }
                                    handleTagFilterChange();
                                    renderTagsUI();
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
                            container.parentNode.insertBefore(breadcrumbBar, lastRowRef.nextSibling);
                            lastRowRef = breadcrumbBar;
                            const displayDepthIndices = renderAllAncestorSubtagRows
                                ? activeTagAncestryPath.map((_, idx) => idx)
                                : [activeTagAncestryPath.length - 1];
                            displayDepthIndices.forEach(depthIdx => {
                                const parentTagId = activeTagAncestryPath[depthIdx];
                                const parentTag = tags.find(t => t.id === parentTagId);
                                if (!parentTag)
                                    return;
                                const childTags = tags.filter(t => t.parentId === parentTagId);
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
                                    const subChip = document.createElement('div');
                                    const isSubDirectActive = activeTagFilters.has(childTag.id);
                                    const isSubInPath = currentDepthSelectedId === childTag.id;
                                    const cDescIds = getAllDescendantTagIds(childTag.id, tags);
                                    const cThemeNames = new Set();
                                    cDescIds.forEach(dId => {
                                        const dTag = tags.find(t => t.id === dId);
                                        if (dTag && dTag.themes)
                                            dTag.themes.forEach(th => cThemeNames.add(th));
                                    });
                                    subChip.className = `theme-tag-chip level2 ${isSubDirectActive || isSubInPath ? 'active' : ''}`;
                                    subChip.dataset.tagId = childTag.id;
                                    subChip.innerHTML = `${escapeHtml(childTag.name)} <span style="opacity:0.6;font-size:10px;margin-left:3px;">(${cThemeNames.size})</span>`;
                                    attachTagChipDragEvents(subChip, childTag, true, parentTagId);
                                    subChip.addEventListener('click', (e) => {
                                        e.stopPropagation();
                                        if (Date.now() - lastChipDragEndTime < 200)
                                            return;
                                        if (tagFilterMode === 'or') {
                                            if (isSubInPath && isSubDirectActive) {
                                                activeTagAncestryPath = activeTagAncestryPath.slice(0, depthIdx + 1);
                                                activeTagFilters.clear();
                                                const parentIdAtUpperLevel = activeTagAncestryPath[activeTagAncestryPath.length - 1];
                                                if (parentIdAtUpperLevel) {
                                                    activeTagFilters.add(parentIdAtUpperLevel);
                                                }
                                            }
                                            else {
                                                activeTagAncestryPath = [...activeTagAncestryPath.slice(0, depthIdx + 1), childTag.id];
                                                activeTagFilters.clear();
                                                activeTagFilters.add(childTag.id);
                                            }
                                        }
                                        else {
                                            activeTagAncestryPath = [...activeTagAncestryPath.slice(0, depthIdx + 1), childTag.id];
                                            if (activeTagFilters.has(childTag.id)) {
                                                activeTagFilters.delete(childTag.id);
                                            }
                                            else {
                                                activeTagFilters.add(childTag.id);
                                            }
                                        }
                                        saveActiveTagAncestryPath();
                                        handleTagFilterChange();
                                        renderTagsUI();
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
                                    const subUncatChip = document.createElement('div');
                                    subUncatChip.className = `theme-tag-chip level2 sub-uncategorized ${isSubUncatActive ? 'active' : ''}`;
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
                                        saveActiveTagAncestryPath();
                                        handleTagFilterChange();
                                        renderTagsUI();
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
                    for (const tag of tags)
                        tag.themes = remapList(tag.themes || []);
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
                    TAG_PILL_MODE_KEY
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
                        const totalPages = Math.ceil(filteredThemes.length / pageSize);
                        if (currentPage < totalPages) {
                            currentPage++;
                            buildThemeListLazy(0);
                            scrollToThemeListTop();
                        }
                    });
                });
                lastPageBtns.forEach(btn => {
                    btn.addEventListener('click', () => {
                        const totalPages = Math.ceil(filteredThemes.length / pageSize);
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
                            const totalPages = Math.ceil(filteredThemes.length / pageSize) || 1;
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
                        const totalPages = Math.ceil(filteredThemes.length / pageSize) || 1;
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
                randomBtn.addEventListener('click', async () => {
                    if (allParsedThemes.length > 0) {
                        const randomIndex = Math.floor(Math.random() * allParsedThemes.length);
                        const randomThemeName = allParsedThemes[randomIndex].value;
                        if (randomThemeName) {
                            applyThemeDirect(randomThemeName);
                            updateActiveState();
                        }
                    }
                });
                batchEditBtn.addEventListener('click', () => {
                    isBatchEditMode = !isBatchEditMode;
                    managerPanel.classList.toggle('batch-edit-mode', isBatchEditMode);
                    batchActionsBar.style.display = isBatchEditMode ? 'flex' : 'none';
                    batchEditBtn.classList.toggle('selected', isBatchEditMode);
                    batchEditBtn.textContent = isBatchEditMode ? __xT("ibPqKos3yMJ9nVYp") : '';
                    if (!isBatchEditMode) {
                        batchEditBtn.innerHTML = __xT("3oHGKNORbGAAt8LtTn3_ehkX5EX3l1D1yBVduuv2hkdHsu-3MotZM7GGaj3gWPkqP54YanEPcbV9G9drooLGmX4E0NClemJOSyjAwAwaKe2dANQXEchC7Hr1cMy");
                    }
                    if (!isBatchEditMode) {
                        selectedForBatch.clear();
                        lastClickedThemeName = null;
                        managerPanel.querySelectorAll('.selected-for-batch').forEach(item => item.classList.remove('selected-for-batch'));
                    }
                });
                const savedBatchEditCollapsed = localStorage.getItem(BATCH_EDIT_COLLAPSED_KEY);
                if (savedBatchEditCollapsed === 'false') {
                    moreActionsContainer.classList.remove('collapsed');
                    toggleMoreActionsBtn.innerHTML = '<i class="fa-solid fa-chevron-up"></i>';
                    toggleMoreActionsBtn.title = __xT("FkFPuvn0ETm2WAzp");
                }
                toggleMoreActionsBtn.addEventListener('click', () => {
                    const isCollapsed = moreActionsContainer.classList.toggle('collapsed');
                    toggleMoreActionsBtn.innerHTML = isCollapsed
                        ? '<i class="fa-solid fa-ellipsis"></i>'
                        : '<i class="fa-solid fa-chevron-up"></i>';
                    toggleMoreActionsBtn.title = isCollapsed ? __xT("MtKdy5n0ETm2WAzp") : __xT("FkFPuvn0ETm2WAzp");
                    localStorage.setItem(BATCH_EDIT_COLLAPSED_KEY, isCollapsed ? 'true' : 'false');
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
                        if (button && button.classList.contains('link-bg-btn')) {
                            if (themeBackgroundBindings[themeName]) {
                                delete themeBackgroundBindings[themeName];
                                localStorage.setItem(THEME_BACKGROUND_BINDINGS_KEY, JSON.stringify(themeBackgroundBindings));
                                button.classList.remove('linked');
                                button.querySelector('i').className = 'fa-solid fa-link';
                                button.title = __xT("Q8cNwjWFTuRsma");
                            }
                            else {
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
                            return;
                        }
                        if (button && button.classList.contains('link-daynight-btn')) {
                            openDayNightPairModal(themeName);
                            return;
                        }
                        if (button && button.classList.contains('favorite-btn')) {
                            if (favoritesSet.has(themeName)) {
                                updateFavorites(favorites.filter(f => f !== themeName));
                                button.innerHTML = '<i class="fa-regular fa-star"></i>';
                            }
                            else {
                                updateFavorites([...favorites, themeName]);
                                button.innerHTML = '<i class="fa-solid fa-star"></i>';
                            }
                            if (activeTagFilters.has('__FAVORITES__')) {
                                filterThemeList();
                            }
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
                        else {
                            applyThemeDirect(themeName);
                            updateActiveState();
                        }
                    }
                });
                contentWrapper.addEventListener('touchstart', (event) => {
                    if (!isBatchEditMode)
                        return;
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
                    themeBackgroundBindings[currentThemeToBind] = bgFileName;
                    localStorage.setItem(THEME_BACKGROUND_BINDINGS_KEY, JSON.stringify(themeBackgroundBindings));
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
                                icon.className = 'fa-solid fa-link-slash';
                            }
                            linkBtn.title = __xT("_j4k8yU2Q7MgVLqsSrp");
                        }
                    }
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
                        loadThemeTags,
                        allParsedThemes,
                        getAllParsedThemes: () => allParsedThemes,
                        stKnownThemes,
                        themeBackgroundBindings,
                        applyThemeDirect,
                        updateActiveState,
                        applyBackgroundDirectly,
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
                        loadThemeTags,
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
