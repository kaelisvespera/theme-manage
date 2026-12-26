import { T as __xT, R as __xR } from "./modules/textTable.js?v=2.9.0";
(function () {
    'use strict';
    const EXTENSION_VERSION = '2.9.0';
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
                const { toolbar, createBrowser, guardList } = await import(`${baseDir}modules/theme-browser.js?v=${EXTENSION_VERSION}`);
                managerPanel.id = 'theme-manager-panel';
                managerPanel.innerHTML = `${__xT("H0WicncaWdE-CD9-RaNkgA5WKPLJYGNGTKY95hoKj_Xr02P0DJf6XxtE_ZWd5toECTR3GqZPhJDR-3dghstUQ5lba7eijrdyk8KSp5KdlMFAvWfD0d6mytWeCX1n2WRFQi_NCzZNv8eznTMvSlTP2gJYocu1cFA073OuzvPTvUCkOI8pNe7G_A1JMrFScF-GBV5PQSwfMbZNycwqEUOYLBWwFgoZTZ_PwFEo7Gs23LXvwCRREMBMlgKGPH0CndxuEDtVXXxyRYikhkIE1HJH2IZkywITrXBsR07gffAApg-0ieu-foPk6AmfFe5R_bs-L3AlsvNn0mrGyo4lJhcs5hiJCkRILnXOSMuXAm7fjCYqZWIQ4ot1Z1SvHNeMZZOTSdIUhssYc0lvfPEs3Z5S_9r7kOksTH4Kop4_2sPOO1eFefd5rjolI-ZOJq5a-Axc-6Xn6yGWWGQMyMR5TPRjz9pUqRdxps-jXZ3Fk3v4xoKIBDzdh_Lu84IbHwgzulfC4AUBwEy2PO656G7NlwZzwQOtRTbA9OSsghAbZS5RuRBl4WSWJ86RAiOgastLa0zclDB-yMhF6U1IaTFjfl502XNcN8WeZCUEBY6j-Pk6dqFnxbPi0pM8adW44D57DZn6NoNoqrDsgD-RLcmO2s-lxKTFwCYHOyDGEYZ-36A7l00Pk6hpbS4cbaMtyyrLWk7V7XR7-d-EYDnzdF8eIEe5CPlUTtubYP4hTUN8hHgjPFV6_SnZMA0e7wk9209lskkyyC0t-OeJaaVqlf5vGj-FXjkQcVwFBaArJWyW-7F4A36Cz7KtQVeuNTNKdeQTvjBusKDr5Xp65Jz6oPaUouL9bQau7wV3mx71zt0_UpF4mRRWIOhBJJX9naIBV176k0cQK4zxm7c4vsHARmeY_ehiPbseFY_oepmsCOTgzaXwnzfiDSpPsb2ocgxMUrJOQgrlvouGmx59_5p1POSZzgvyUDCbQj30RhmDknE1z_QWlmhI_0ZrLN9RvWygbIRSpoRcVWjxVj8D8zYzB6542LThkC7UHYTgeYIK17QyHJ0sLexLhv6-pm_31l2MEQLPaW3zxUN43zc3iujf7kDsts0hGKPcGkInMIYlguwb3owTdiNiOpWcrvBKLO7cLAdgFg-BXhnHBlQczjkB3ZMKMzhJ8GNovLIK2UPjyOS5LN8CiXj6_24ImyZHLm9NlJV-0rRuweMQzlrkxQSJWIfxDL2EZvuhvxjyIqYpK5nl-PxtGcbegmbOVodhjDfx_6EU7SH-KA1rXso8ir1fPR2S8v9B6FCC8SZqJJXxfK6F9UB8kgYmrHZfi_Di8aq-xyHIiqOIe89uOF_YwcPXqGmQC0V2-5kTjn4TF9ysCtwxDtOp-LVtEexds2pj3-EidimDgFAC0_tNvfF3GDequ0NM9Tx8_NiWfKmWVCnFmqHZHruOkn7T1IHoh2wsz61eTZqOZySpE4up_r5z5JVEYtFnwVshFfgbYRrM7848iAX2HHW78ihW9fX6EnUvXRB3Gc31eehEno8Cv0hF3qsMtWdarscKBe1wPa-s894sN5c8NLnttEle_cikgDP7OQjbBxN-0yHcVSmUrR5qHZL34IP87i7o56QTOAKVAWeI6qqpx6zL3IWF7l_bXbCVCN-eZO2J1W9xIj4uQcFcrP1pgp_L94ui1m2hcn6Jix0-wq9ifFpL5aUYO4-CQS_UwiU5DSW0B0gc9pNqErd4hS1fbx7foShHGEsUQBLW54YyHbchRHs2JxbpE_2L3WFtMMXDotY5hIC06QwCybhJNdfyrcS8sNvpP_bydl3QEl181RmDZp7UrBiF0NVcx-tRy-irDDdL2SXwU_iZZfEcebOk_YLLAQPIizEwhOx6J9AhIgcP8LPIr_gKDMCCMhqHyzITMxJGwfuUyQY4GQh46JJjvhsvYNrQXwUnKLf91auGJTgKOjgypVkhozqRjyfzJW4_R7B2rHYHKPSGfIxxKiQOZkCnfgLyONYAG8FPEMJFojzhTyRisrHCkhqY2zdaRCHr8EkwuARuCab4NUsp22HIDHC6gg9fuisl5sce-77MHwb5urORUyKwAFH_zBsEjt2fxjy1ReYGorB5fsoliLypMe8Suj3JjxUQQswo09VGg9DPpaJ_m45MPcW3t-4MwiZENYQ2EtZ8NeMvawMpvTAGD93acFSRnufEM6ADKaY3ai39B5MxKqa939JWiL-pFmG3TgP4tu7uvgf01G2ueThHYiC3fy2aftLi3CezVR_POXD0w3YfqLMp-GcZ-tXtLWUOIjW9Jb9wLyNHtKsu9kEWfE4JJG1ow8rAuMPOruzhPeTeHpXYxi1-SsmWNDgVrtZZl47qj4sOFObgpwAwvv_706hNfuHj1AbC_Cz8b0ksdbPp8_P2DnMc4C1pkHl2OCG-5e5wiCACJ1yxZTOh4tpRUr8cRrSkKNfCRxU3QUZoMOv_ZgG6Pk6tVLrarYQ4TMQXuUuvFKQ9_3T-KhF5GHmbqKaVd7N5ZA5BugTnLLA0uEnr496EW8PTo9YptRX33WQ9WpbONBQO348LrnYN9cpM49pql2a5KtmiCJAF5KZS9WDvmFet303StX98rYFmkz_if71oGy9funEIDyj4C-R8F02QzCRcjm7l-M5jQSS9gHcJk7aJsJSmgqqxwwk_JlBzEJA-7lL5vOFFS6KeV1-C0C_cpakH69sf1yncdqi2f6qiicfyage3NcD9ijNh_n5JD-UNeZoCzGieBKxQFfssCA_F0GQ9BXOSA4HLcix-bfcFhLcWjncCkZ9f4js5bzwRviWEefYPuP0PRef_PKVTRlj03yAGlXfqjSKOqTz96Y7Sj1qSkin1SwaBf5wvzZDUfErBHY4yfQgSzKqdoi5WRD5eBkaX6pyBhSzo_Aq63P6dk9NdRGhNHbj9j6xYcL2coSZsO1VChqhzAAn83Rc8Vp6u57YsdVZN9Dr_nyFosU8fBrlf1R-jxs9mOfzRySYiS34pq-C0NWTInFo1O2Ze8Kfuk_G6bZxPpyKorG6YAIgYkTuFzm70XtW2NOK7U2ukOify_7-Eo-AKZ-soIKuEqNezDo54AD6npqF26qhKt6bA70Yx8B4_TO1X-FiL__Id_HQv_geK9Ka4_WEi9K-IQhlCM8wOa275bUtB1BvoOcDfBjjxTSImrJT1QK15mC2Y1z0xnmH4Roa6fmLAtEkQTA99i1BDHKwsdiVxuh78ulstVqylR5Rj6lOtsA0gq5PUkB1rP3Lkw_Co-ck0zNNkNwX4_OHw-rsL4-ryo7ZTSN21H0uqCzwbaoa1bBKGAO8sPtM7agScoSfb0TkadYtj2PEHJsFiYZNm1fO8XorUwBVuz4D3IHHVhYdM")}${toolbar}${__xT("Z5UXM5VGorlAr69jBFoMyCmVDkxI9k5igKHpujkvsUswoLdzxanX2dLQ1rvM7N5v-x-M-sUQYJipv1so5Jiro893yfBgxz95sD_3wKSzn8lrKaWY95pfpFnevdzlVZ2Wfn0qOcCnIHcRECDy2_3L6koYu3KLdaDbCM5gHNlat6lJEpt-kWsn1woTKQKO09GMAV6I5jHzOVnZbBA1U-T7xDP-7BEwPCG4RnZ3q3tVGoKADIayvpVnYxVsDtFCSBL5eIq01fsNHVKg46QGLyQW5mJYQTOHYzaeFYHPPIdL169YsSXtiilOlrYSNgFI5SdpCGEkpnn9SSN9YW9KfxEY7k7yPuyJtJTfkdv-PBuRM2N71sn4WbJLQ166Y-xoqPACdfum6lQqFVxUO0HxHfUUn2Z7MlPmpvAS9kdzIOnQOKkg95FLrfdZn1CJzYjRqks84HLGBpxZr60gNNUDghPW_svXhcdZ0-EjPT8uW2DaCEw63W57NyHqEhB5Sq_IvzaXJ2Acw7pmzck8zzMgtlWPn-74rB_eZ79Aw10q8hyIHyIlTAqqjxBN2TxunSxCYL5wWSwHHs8egVm_V7MDlxfb10EvNbQJqTcdfu39rW3wy9K87lgher2WH72_lnItZUQqHtkPt3xroYdxMXekEnvhx4PE_RtbxM5zGOl2HaL_uzQ-VpyaK3OKmnDD6FcapKKNL5FVhu85oS2U5AE1ZST-evkuDGI3b6aCsgOg8lpwrVQJ3600M0vaUZR5b1AO1Wa74ONEZJWFmo2JTOdW9Jknun5VU_KUsQQtzKTxQm3I-xIhB2mlESoVPGQ_5TfRN4mFUSnFTg7422C0STWvQUQaT94xiNc81qj2Zf-sxHBS64jAW_TNlkrryh9j5dcYQiXWYbrKTqhyExPmAjmQ0Ss4nzveHv5ltvgBncDpYFXdBQndBWOp-hiuhNwPAmduspCiy0eKO4s4bJv5kxbsZDRcH8wOT9D25LaADhQGoFjHBuF6-xa3x4zTTS22PAyjK2oAzhybdkb-d_k_fhOBmBZQF-vUe_AqhLu9QunaJpLW_4ybsvvbkEXaR6LQ1YF-bODBN9jk0MfrwcGs_XgiVptqp08QNX4gwUj0PLBU9chEymYfS1ap_KSU8gVb6bxpB21n-JQk-vOvgdSL8IAbMEUvEyDqz0x_HKcjTUFrOOdWAkxbsMgwWRJ6-rhQU31mmV50zVJRX554McCDS84yE9jlX13_HCZ2LelwaaFaqb4nDzhEl8fk4fBLNFUaCQHwtEX_ySbOYOX0CTHnpD6qPxUxnl5iaM_oZy_pCINLrh1JvWjDgitcs1oMd8TEsMn2TRcWyqgkmVsZo6EYQP2zfNdBfXTEUCPUzki4aDju2pqNiOFRg7khHJVNyi8AsHzB_71iI-Y4Fs17DWXVuxEyex9CCH5XvnfY_rQ9EJd-njAen7DTS3az6KtYYYjNVszxj2JIfGCd7XHLXoWeuDnka79Qs7OLEJX8REPO6iV0UOTe-fthdKZO02ZKpDrL9kNG4Q-eiJoJZZHcWNGM6aUJ6yZeGTRg13-xhfp70d__9A-LG7-om3a8DDYgMSkf38XeD_13YCs-HjpiPnFYglIQN2w_lsyl0b445e4_5SJzHlodN1D7GBUhK2m2py3uaJDjTNUvvv0A14UyeBcDtRpyhb2W0jPWNspDriTANHS_RCJV-9cFOng5RrGgEmoYdGQ8Rjy-2BssusoG0Yp0DEfYlGiL2YWED0GGKH4BuLBLPYydPL7uIt73EnbFlret3ZkKYQ_wO4cXvsRyhwfWDHDGSCrliQhiOVQAu8QsW9pwGT0seezcaj3urQVVHEMVMufQOHOk5orT_LcqK2iDw_qY4ieMLBXjgKoZl8JHF24Q9b5ZabSluGs0Bslo7aM06TlrTDhBaRVb3nGab5HsR5ry_CjUYGV2snrDUSi31JOBI7KH1Ho5z8HaV1ujgjsgbt7ryStIOtLQhN2oN02JpdvHTNOJd6ep_06lJNn84OrjfBVSd7YqgPc6-SxaMZ0oRQgH7H_VSJk0gC4e69KRHJmwBBaoaYuga4rYkFAp9sOnOdyDIKfdVNKni8UbGk56wuaQ60TW5CJgPijTcBgaZFLCUx30CZWMNTnKn8oGoVKIbRIPEfl-qCPL2eihvrBH41J0homl-eN1F0t1ioKaoEK2tP4dNU3xsO8vXtkMVXFBpo8ML2VYdvrwaa6tNK_lOfmXFYPP3TYeDxpt5Ld773FsqBOBsqtNoQmHEAeuP7L3dRfwznMPGNYZmhQ-kasME_QwULUQ_yJYMpDUxSrQur7V3GVlgIj2M7h-pzjedyRLjArRY7YzJ1GqNOfy5xpDpdQNw-aoNoUsuOXZ7pncyZ8hM9KVelkEZ-tXP6nCmExRK_80SwKM_gfeDUyMMcUoa7MMWqYrU5X5-Z8luA_SSaSFjR24cXPRcJbRGf0wXUB54b1uFRxYxGxQ1_BUlnagX1D2wfPG7nF40JzKO7ADvqlzS5zezsAfEFRJlluaObw2A8FoorjxVlpnJMPclyl8ZCOE_Vu9qmvxIPW70CDNOhzw_Zyr4KlPXJhaTW_QQzMTrJBL6aLjvQwOYCsYo8MHxDzE_YbQmhSNP8pLWEVRXHdglOTTXDYE3A6eET2hRSr6GvMgGyigpbOZfC8nt1ZJm6germwo4KXNZx_Acy_mIWcVluuMDFc8BpSRc8VJ5nU4jiEJkgcEYpUzzdOM3WsDsSlttYV52ayecKnmZUsIizSSw-M-Mu1WtjBNQogU3Cfz06h_sAMeH5rpqJAcZ_nwnNySS3g_-jih4T2PolUJYZfSaWmdntL_F-V57fgT_7i3vI-cw7cRay7JPvwCc9tMSl-VP_lKd8AiDlgoBSn5TrblCwv9U3cn3KQgbrnDSkL35a740QsaZ79ZZtmEc4_v7t5IWj28SC_XDdVWPaPN0N50WTdMSsx7Xn1KKMDGNn7-XvD8wG_NoIBU5U6rDwWXVIKoTK3MascoUAwZA07AmnMJJDv608a-1BY4S9Uj8jHLdSsesiio3UMOJ8RSR463PacODv1JiVliiiS96JxrSz1RVA7YDLP-HORRAmuDXKKQLAU0hCuH1_-7GXOMvHNw9hA1kNZS8O1yWdGLOceN4fvAC20ju1PMju2OsBb3FIkahP-Wpv8S4oo5JnByQhkH-Z-KMo7gwxhzpBQkdN6FbQ93q0uPkIV-cIBGuhfrO8etIKAtoZAbc5ccTqsJEiH1u_-wSP43WfB_h_6ok4zZ7Dvo30bR58YL11L99Eb_mHzQhHC3DxgZImXNvTRW0hrO94z6wKxPIm3A80lpOVvG3NlUK0FkyZhAU8lUVeKGdM1-dSsen9iLqaR-C_lFlZg4ZMMvtJUB2llWwym-AgSMyTdnD9F77NgtdrbRhhO9HuDR6abdruLnWAtUG8E6wF7mTi2dkeg5gtvx3ivXg8EIl5FavGDtvXyYWpds_lgkZcMw0lxndBGPNAq7SXQafvz0ytGlmNpEWQ9PyL4BS3LQRu9CeXaIr4EzdJ1YpOIAx9zzFpjsm0x2LxodVr7AoYWisYNFFHKvvPvyE36dGqTVr7jWiTrR3tbhRXbVQHOtgxJGRh1tfpjBNgoJ1whenJr5nX9uZPfJ6RrXAopCT1_QmKyefCDpue0OYd9FAZtMPeBisp3-btzHZSoGqGuAjHB0sJeJS2nujdG0UDZrNAX8irweYXdaoFqZy_tkDfdOh_HytUYYu-aw3iiTN4Sex1su8WyDlk4KIhq0ITEmURieUvs-d_Hsl04ZuNuWfTq8kux4yTo6PPNVhMzDKYLdyvvPE7CqnoDKbhm-o41TK-nzwWnM5hx3ZC1kOewn_mNhmIqTN1ulSomy2xnL6wWiWzeKeShOeTgXyM72cbaPZdTwyu7dbswDdGWU5ZMY2vVPUDTGRFIw0nu34ziiT17BkWDH2DLS9zWChbRu8Yfie3uEr75TRkRHrxhl9CIJppz9J_xI7Tg--BychiCK9P6_0dXpl_TFg-rd-8yVgbNiEaf1SzIqSVDhvGKOFNco-d3FmSjJ1Y6K-FTdojZ-oaSsrObcuX4xL3KWbw1jmp6vk81At2Nd97ueitDWY567fqMAogklOWzlWas7YWcJHQ_vSuJ8ngGiGd3AwzarQkEgRxAyyCS9naMnaTiI2KdLXdMZj2b4nyCZersDwIdUxOGH3zN8l4HxoEk0GpnNd51s5175V-ZSD_i7CQSTG9yifA33uo2uJZKuM2lpU5MMEcicjOaO67wv5GvnbFgHrAyREjKyZ27PhYZgfIdT341srPspwAYYZyN3kIuI1WJAoyNpVCRRaCtmQXl0PcnzNrCscsylT96-rDb-XA-LvppIijWq1MBT2APsVGg51QYPJ-Jgu2MQN3SwFH0wkJKWyTS0waGBrDX7-JUeb5G6v2PjOBvpMI4GXTkK0jBpIRMkX4lwBHATaTsdHXW6ueVO7WidfqIjzqa39Sev7U7ZduWvGlTah5_DM3MPCfnxcS9CrM4QCV0Mym_emmtqaEDrz7pGje9VsaTLXs4HA2S4YGHg9QNGZk6FbLH1kLFdnhh3KconK5BanROuAD7oHb3nAwjiWFk6S6lBouuLkpUBrXXiqcrq2W7v2Wpy3Db_AS6n7p-JV2YHg8m3PwpJK3cO0wJJVQvw8XRCE7rt_PfEdobLZVojEJ5a1njQ02n_nBLrwUTFSe3q67ZFk8uE3GC1E2E5IGCtloM_6TYjUi6D3TNwu3O-czrbvQ3TK-l_Wn0XKRoxyAjwT7_RVE37YEYcPx9xy678b-JajILupB2qBzERIJwOHEH4J5-d2o8Nza1X9Ipm9Ea1-s-m7uLRMFdpZN1a76J5FniaHoa6Fhf6C8tiXsyrG6oi1CVxxm3UrxaFVlaWmC4e5xX8MtBdYW6JVmfFzTlxkzUZYy1Kmnf5xGbmIh95idxZ2xkqRDePw2CxdLZbbKfprIiiou18Q-25LAQSAyUzgoWonUVzhGST8zFSTxhpDGZhxB63LEMs-0vHs9oqT5C2Gfbf8cqsIg7lf9pPppOo17RdXru5zMt-7zp0OTGetTXqC6uAEdrX-VED0eQ98892kZMGGM5Z0axv3zantELQhdpSwCPqRQW5avZq5VrfddCmjQHRCXNddbH9gsSbLhLyPWP73xQzOp25AxUxQtYSg9UnTS9mvS_l81Rb5494cF0Y75wrsMCoNnOj87UcxCPlvHu6FAb-DiAxEJlwBuGh70RS8c_es_J2_AXVkbEUlwy3mpfIOK0z1HNYz9kbEpbp4J8hUyHwmSM2ZoJZUkeU0IobKmDAnwl6GiX9AEmlww3na0oE0QsdhQ1fwkJPfPbtfxKRy3HKj-ed4BUoNYP0kLfMpOC_9Et203r98SUSJERZ6dDu-V1xC1WjqGkppk5vmCVNJjwmd3_W0kt8fjUgU-bkK9iJ7pNBGE2TISPMwHrLhoAYeYeAbxt4O7DjuCIdh2qDxZ4My2l-DDF87xA8YJM9bt2WKBJ8flCPNhXNRDR6J1vmvnlacMCYNt-4TJd7u8w53NtchaWQqNoBJAfBw-3dUMh41rTLHYUwXvqEYVoZWMdjeuwH_vJIZDQ3XRhYeQET8JSIKxN-bAEu_FYNySyNGK-ao7IYzACXGon7WxMXaeCHmc45zm9Fz0_bQnhEGc4y0j3_rbBg8WZf1M8_5QjBwmK45Tw7oAIscoUHf0aXP_XiVdHCsCznXXQDRb1uZqZwhva2QKi1VG9Hzq2UDFGmMmBIcwREU6XdQ3E0YPCY3duC7JujYebb9koAXSgVN0pXzw8xCc1vUX1ybvfF5wqMzuuqTFkke8uvBJSziFAvfuWgitD-cBr13OhH8CRYq1bAe4e-KWDNTTeHOFCbPvRi3yz4BD0NSLTAVVW_M4lBY9rVwFDJpkkzZl2yZpqCfXWkzWosbZA05vdXBtaNfDHmkG7999yFAGv-2hiD6aZoMyFMtvV_GcBTrTuehj4pT8ob5O-zQezg35V_QYW0G5nTuU_CUTndr7NjfWuMTHdxdTcOXWaupNFVPxYx2W0mPxmVqUmkDnctqfT36kSXavmZg_PHrj6u9WlVwub-TC6WhwkrVF4ZDV_Gj1QVgkffazBgI4v3XWeK6uajlI-Buy3imZmQe5vICKUwDUSRFVpzMVFpr5CZxhGO655LAgjVjyyv_LAP7pgIDVUdVSOy3m_LB_ggEbdnV8u88dxRy9EtUDxzLzu5Bjr3VdM0HpZM4FVM5sBw6LgMWv84RAMY5wf800XpnTsnekPhQOFCAuesO20fQeygxsbdTnYyzRwXBaahjeHxnXFYfaqXjBnJYtexpP6loy4HIFP2CL5VRUiRCxDCbyUmIIWgysA5of4m9Ef29PESonPmGy9JT7a83hMgreqRlgi6LYxsDh0yFxEW-kcuZV_KHj-mDAUYjHBTQT4NxlBUmFgOqrgtx5gTq9BSjSZNjrBkPOuc-tcGb52KiITt-BKwkmACx-oZpXXN4ybp5GMB2ZP8900khYxwoM_Zj1vvSK4tYEkB0JPMqff31mjhlPGw2Xi2tE_zAd2rozJ7OHswVuU5k_m4UBOWL1FOjVK2dfvGmNvLYLJ7K8E9q4_9ZLvS3V8jx4bc9meKQCWunXJv5k0SnNJxP_krKxqplZSMNkyKsGqPYMT6FXvwupMG1kHM9J5EpopPUpNB6gn8CSp3gLmao0vLemSUcdpcMEzE0bqS24nluUyNPvczfvRFopUInCDzOBKDN6u_Va9GvQdGfzq-Sw4oKiFf9nIkwmCh1J4QokeJYlqstDzC3w_i8_EN-LbnxKquXo4n-aWr4kPue00ekVoSOmb9TUvDlzOwBs8GyFClJ1NUJ9HYqZHOkpQSUscj6Sm5h_9QXr8QvXRL2kREK6_fvROrplmn-iJF629_IUNHX9TpMnYvp3rEodguvihUKafqRastStTHVwdNyeDKDWmcWgHY3wgubw8JwR_QlsuHBPBEgq42jtsAM1jGedYWKErEw1QF66REBSoKkAHC-yqWwMg6dfSm_tguF6grlYQXB20ZXTlCFUbb6Qzk-ibQgX_pcj0P1G2UDEa-IvMDbpjq01DSRQ0lbI3zD6tNov_bzqSyAv-Ih12meB-Fx3Z7WqvSVrDUd7Y2aVeN4iKUCMgrx-KlAfkGb5_GDZmOFg2rWfH_aeHjiqn_F0vCXviyuNFN0dn05uDMJdE_2hv7_1vXI8UMZn--5QYaNMP5yD4O7NSfpMnsrULy8RQyr8miff6D7gbUo794GF8CXVYuuSQahifKxyZ-txmFdamDZHuiokqaL-ftGPMO-JI8etbFif0h2EsDM-nDEDb6tVobMrj4IMsKkQtxeAD3RtVo9Azwu8mSHPm4ECKXq4PSSAx2b3gimosFtruachCF477FMIX4uITHBtgjrel-HC3bKGlRSQI-Veb1_16qt6NrgKKtuoxDyXNwIpZ8gjPI2ZT1aLBsY2y-qHyCP6KB-qj4Jcz_ntnxyEGa9tH8L8b0yX6jrAL61TcHwZNt8bpTJqZTc1ZvqNd4cm3ZkY2ADiecW7YXOb_0hHQOM1F5bo3aXXXWAk3lyUfxNKHF6yZiOGg_C9__0-B_iEd9sUacfIqhKXec3VKd8NIEb-0LC3pNAe7oaLgrkLo_Olid3DmY99sRekIWWJfJBiDmq48fpqyOfC19Pm_WmeU1CBzTUFbERg6eKNmgTvFwrO17tpB8HoXkelCl5mNrxCsD4s0DQMYk24Z2zlUePOALAZJRDTDYDJSV0QRemszwjsVc5SY3JLD7mZ3bZy4G3MPUFzSK9NT3U9NUJut471XODlr2XstF7LsUAAopD8QT2RxMC2ODaJRgR0NEXZORFs-mTNgktGEF9fnwYVFUSjGY3ndsQx9hkIOB6KzuWXfsELhTdltvvKgcDmw2Uw_06aeILLbxi67x2vdG60kMEc2xyauJquO6DrZ-UTMzNK5R-Cdvn-w2ENBX_BmiwIJ6KlSenmzgf9tOa2dWXHKwmjye63Td0hd5k-rG4cFA7nLEfxZWn-MSzMTABJhkQqMEmAUD9XR_a5povuODj7e6bqWfcQX4kfvGhSCs98hY1KVptr6ZwApb7a2e9WQCdg83uksg2pfImgMsCNLkYHM-YFuxkbgxDFdibzEPNLmN6Pc9-my6el15epdKGmCjKeZimCpn8sFMuCIbFCtiKnClpjTvodbMCTcEv0pKhG4VQpUq3K2PuYEsJjg9R164Q4j4oTQ2TEEnqGcjjVbBC8py_ghGFMAKv9hr3kNQCIG6406LS5-u4UW0njHBoZbGLJp6dbmODTkGuTsKwtOXA5h5mJMA-v1T9DXFPC_iTq-ZapmYcyLWKDI6kTArQtkKKlRDRVKVQK7AgXNTqT5CVu-8vUOX5JHMAo-qCzPDzal6CeGhO5NtKI2YK-JK0WaCOYvjKI_nrNZyl5HCyUf5aGDl5FFm-YSX2mZCqDly88X3I5TqJD5XGAxDnMW8GYuPuLl0lGn17peIcEnW0mrNymTmVrixmGNJHk--nT_e_UpEWlF5rrLQ_gLxXkOCodQ_vLqnFEy6oJYrQEMln79bWPggHcXXT8Cy2eMr9Meh3u5zpe-lyddx5GnyPrHyF-Zu1nZl1nMiO93THXqmuqCGl4Ip8fAz3yF9IqH1rBn6mRzd1haq6MT4-YgCEte_cg6nOOj0YBNX6Xsq0Qo1jN16YrYMFcRFD-rezmsM4orC6Nw8r3KKgT3XML4b3XA4FRTwYF7ZRaPxSXNdns9BWypz1IQD0hNlW6wsqJ4xCVRKuBk90FQBTMS7BetajABA-HTCDcRjrzwiW_SpmnTrGVhoTcA2IAMiXesB9qsPANbLcjSy1Ef_cWxNSxncSDb0UXGKNp3P3nFYsJCXgLpPgIvC0uvHEtSdVG3aoTABd9ZN_QeV4s25SHRnnyB2db6v2fLMhZztb60nF2a0V9y4JbBZusI7oSUMZDN4Q_PZ6E6nKkbExIvB8EwQNFGgW50XwJgMS85m4dZ4KvkpquHHK0-1EeM9TLuy0uEWO_vidIoPKqhn856EFhkjASDcnYo4QeFp695BNBKvBVomNlnuKSGGSZ_hwpHpQN_4VybuIxI8pXFTGhUepB2_LFGU02YO8zK4gCv1DwDJYFBQMiRPb12y5IYBj-a4Fo8rISes1jnGK7xG3vjkuk5BWFQIRfI4wGCg7yXxcRKlfkN_Rk5UGTIIwXUfNXiVFmEdQ434AZqPxMJTzLgS-gvOtjJfFMig9gdEBGjv3PpXanqDmsG_JMB1QRqlOsEPLKZleMs98Pm_6F-hu2D3ItlcV8qeLeYNPJOSWU7DaVVGLYTfW0HltbNJMA7igK-QxPjLE_dW9FFuttqSIzuulkPSJBRNO3cy1_zxs7_d48hTfwNo4h79k9Y-aR-LrxAGaJ4uO7IaKSF4mDcOJ4Tr29rrVj-1DsER7-bRSyUXhHXHHhTzvUxfRuJ8AleQSnnETaN0QBBQvzrfeKL3gxdCtV5NAJRtw4jbpoVdwdgc8WMJl4UK3JDC2SFUF3Hs7B7SdBuFagH4Xd3GuS8_F30CWULlVTUlxD62GHBhQU92LOpY2Lh4NIObDOqCsI9XQf7qRDUJg_Dw5AntLv7kVaaGkC86VNDLINWmP60hLf-GAqQZvXwi55pqBBxXtHuJnyiWfcm_vSlBVWdWFAUQh5zCyifIcM0bmBOFkiJZ6IHyMAWN2wNVDG43bXnBy4IexGM__pd4ucaoyKCystLlbPQg3BXpqfPvOFJ9lpxPki5yJmGeT9suNuwzggimb4Hzmg3DRMbYjEU-VAKOUKusst5n8fr3nWD8VNN-a_tkpBR20gDqy9Kep_0P583iAqB2IvboB2a-suGUiisY4iZAQDYrD6EgdrBsJ6WEFBIec8QGwyDwKzJwvlRr0FbGMBSfWFX2OxohE7_iBQ2ojHbKw6kLt0QmWd5fcwB_RXAMwgIZiKAt9XPBZ7Pcz2ab8oZ8knIbGJdP54Li5rw6CQakssD_YkydbcLYtwfEUgJ5Kb-zTeenbe70LBmer57WPkAiOdqqTahOFpxNxyJRiPJCGGK4gUH-jLn5sX39zZPKsVACPBNfk9l6xUeoDqES24b37h6EalvY_Pe2EwPM3qtDWj01yjWmjRN46GIh1N3Q7FbHAhQ7CgdvJxIS0o9BmZuovfI6r1K-Z7fQxjYB2ZP4y0_Xus55SaWRxXpcV5tKSOHlB_eZcIGCGiq3hb8bZJS-IFThpGAQiuuS4pn70ikR-yEUhiOEtqYu5Pg-dpc1jxIGI15wjId5UyWc4J_iLZZyqMXboEdWBqUU7pRisSpw_RBRpbMnM-4SePtO4zLO_w7CnN3rMqc9xqIhocldl53dOlHfJ1km7S0P-QNOOGHnmB9rXTpCfd_-d-RxPg0ssHOUnSsJBmgkzA8XN8j0KOCwQMRnkm319kZHJQvLfOszpLUdE0ZOO8Fsjqpz8VE5mEi_WHGWM24J3m_EaiR2cnusED4RG8_t13jQ2YWmozbUoYLFZNDPz0tcCsfyj14faJzM3NcAEOlHUbw3pTPig9jiiS0I6K2B4p41S6jws_CPId1UUgS3V4EjH02kptNFNWjG1p_jtuJ_4EZMrgBXdQgIh4zYrK1KVYYlxr2ZuAQLr_jKiKu9oMgvpPrI1FNVn94wehkQhyDRXfqfKL8vqyywSFF7VufnpVRJreBk42lL3j6NPLl23looAeMvnn4LjvsD8aUCaYkUlFSb4aYaYrWwhTV49bVNz0ZwjkeoNoaeBZI_PIX1MEuLcRLJxvYC3PoMG3-P5PUJrOGIbfS33Y9_Xm_7CJpCnnjLBg_EBIDgXEFddI4JSm8M28VaQcfdh_dG6jTLGPyeXYkMinWUluuoxj7razLVTvt49xhOSO1_GdOgx-0WGHjf2N-IBH7OyTC-JOcnL83REngkhnR_vhKq2xzJA9BkAhSDMZirxxjPm_drVuv2w9ipVVS94RIewUq0Aw1SZCiucWYb8xWZgWP4N6gnt5CwPE4JQfZa4v6m5PF3I1X6VqZWJBk2HFIlvPtqdz-VK8PKQWJZ0K8jwGfK7al63gwXHxk5adAa2JtCRjqEPetF-_YVEcT9wCDjf3YHK8Nn446mCQtJPfmmULYEb9F9WSBeCGRvUpsUK6nVGSXf--inZnwtKIdn4257v5r2xgvWeC_526-aCDqaLgxJtm1E5gjIkZ6lQJ7qDujyUvncNmct3CXy7_x4HPodAcwt5JpaONHAqzgSkr9ifEH5v2ucC7txAQX6GHdOK_hhLIlSCUBYocSPZDbdAVBTtfPWoWYwzYP_BY3aTzhRpPirDYnyr-8hB4rFlfpYKFWFkVCsEinXfWlG0yu7TTrvgGdtj0hi0rDP1TSUOxkEsaCeat9rHP4jXlYUJIaIFxoIm-2mjIFMOM9mDzGHjiYe3mud0eMawqAZLM1jmeLtghNjMGMfzURxZwpU7hAay4djkE3CwrEmaQuyi2ls6ffG2A-dcV2iSLA29fw5u9wMfEDdGdJO5C-lvYCom4_mINMcxUjRrKFYuFLjlwDeMEyi5mqVAOkE-bQyAwsm5nXUZkLLiRMZD68XFNBjwWnhgp2893SzcwOkJQWid08rnT8JD5vL0rGrYK6neOpYc2s_maO1N4HkoDEHY_g5RiCvTNKkxo7wfvzE_aPvC_QAPXKkKFJk7_CLFfRLvzxHJ0NbMnylzMDnqojEpqy6KUexgBqdF9egcCzetI0t50fnGrMDOZcYVv6hUi1PqPeRdwssX8G1edWO56wZwCwjsjJfSEK5i3066a10NqTezPmnSi3TyMs5hNxsqO8H4tDMrdQPCvHtgv9lH9aLHBGOMgQ6kkeB49G2PK__DZMkPOUsR20PikgHLK5bZ_VG9d9ZnGj0KHvtF_W1_boe9IDbW2pi-ZrUn-qBt9hh-Z8x9jMHk0du7Zx049kd7HcT7jb76IWzqtP8_4_dXjK12x9xjl694OLIAR9ouyUe5yHoPnIMacqd4-T-2XhdoN8rZGBH2KMcVllBD4hhlNpncPGiU2Jfnp93GSLXfzUXXlvq3xRR98BNU5VKX69MNHnW4ESfZeyXOZFOGjm88iotUo7OBNQv_vtmcTbMchlOpdylxHmFmxeCzPVVLXeeEgzfSh1swzfZmr9VjaCpqTvaEZUPZLCGe1nR5Fp4s8VUHxGNfgAQ5ElVo3ZkH6R37a_T0KmhtskPb95Fw_VOrONw5Vm2yFnGMa0frFZv5C8NhiF1dSHI7qnddlXns6cXIIODAwgDLYH5hihrD0pVq-3W8zNbWR08BLp-spOsAPvyks7bMEJBPZJLvj2efKi-zrurxS5cICG2AodADinRjcAR4Ul1CIT75kJ04DlmU7OmcVQ2-R4VX-A0yVKD7299-JW8iLRea4uxvSzmOdG5bLdMzu6L4CiuKpVqU2MhL54IG8KLSLHRe7nY28RlGRdrgVvumSQ0e-5m3VT_z9kzsPmZdmjOmYd61tmAtq7gpWzv69qPASZKnBsmliEbNSwuFu0-4Kq_Imc4bVUPVyezku9FWe4UwissDjHvT7Z5TKXLKAvqNEn-Y38XBPB6qpCydPpMu0CcmBtz37kL-0VxgEyQsWYmyRrU-akteTz0WC5Y7s0C95_LnpCzg6J2gsSd77Lu6qufvOn5YiztVzkDgJ8gVHaK2m8eqbOyXjZKoa6dFZ6FFR_mAUC4v-LCKDq1W7_JvHxwEdC3MLhhORuw_9bF6AzXpB3VPmCn96ysJYv9erfYFX-eIiItahcwkLCGEoTxxbqgc1C0mox3M45vf24phZnlxE3vmVAIize6X1C_jAVKmEkjph6u6Ay6q315YQGP2gmpgKC_TRb6Xl9bkvFzeqID7ETzqUqJ-Riig2UzTT9UsQVc80xv-xFKkgJ6LTY5k6aDzesmD2zk7tyZ7ZwM19ulCMmJVxYJhgyJnZe6_A8w5TrZqsI25k638L5-qeQW42-lxKGQQ6jce3vpsMnXtRE6y7ubEit3Kpn5Vu-gtAbrQps304QvgWqLF4PdKOFfbhBSHewj0YP6D_0X9bUKKhIXki-2hq1eGm7Ao_8w1Mj-l8hjcmJx56uWAroXRhaFVODINswffT5Ai6KJQPXMtPdNhV7_nXs8g7SxYN3ReuopI91pHCt0KZ4yt4iPYm-30z938L6GMCDgMyPCdbf2tMboFecRCpp4arB3ksP48j54jWhQP5ve3QbY1pQsjLp4N4L4gSJHodIxKJapXn6MsCbV3e8D5dz9Zt9QxQluHDvq4SVBLy4MsHBZn-Wp7cpqT8NQlwTC0Mhgml5OB3Fo8To7zcuNGr1x9jsrMTAWVqU8mQuUMswb1PcbliAlIm34ouRZpTZonPuY70fv9En5dAz8TKqmSKh7EKdWVuyMOlurrmBeXeNgYgxoBKc8YEZNaajMCA-vou_YWxvJ7yu5pArCaEpq03zLbzzeFNZujs8U1Ol7tDZu0qfPE3yYxx-00TyTVhR-lWlorj-WwSG5N-YtERy4pv_1_sZxKGfBcjyzskUj0QlGUJDsZdXa-1etEKYdjsWImXjvM9Q3T8UUsGIarotIHq2smqYqNLOB4o0OV6axzqOfPrdZkfCjixF0L2UxflY0ieX7or7FuAWvIxKept56WSjUQTdHTbdkS1a-epmlGOH8rK9pXb__Hfd_XdtXEGfLtZTAO6irAIzXtR7YYaXum-v7pvf1u3FCUnTabdxv3GOmb0V3c8im2cVyqYEhiv5WkAPQKUeN7zR7gkjJQ8JHtew7by9mmBr92MQ6_QcjpL79Styv9snl5fI3NoFT7x2QOHE5iGZI5gDE0rJXXlPrsXo7ah-YvqTCNh0p8Qtl9Z55FFMPxH9bhcgZDExu1aqnlvMgrWkzgwsfDvF4blnXbUo0Sk1h43UyAuAPs9tLMzrGElCYFjN-C6bSaRvVD5E6UpVsBsAq9oZF_BRvkOhnYIZdcEHZcIfnZOo_2-gQBw6tw26KJ1Hfltu8zmB9-As-YSUNQdxpRhYpPjfyD6BTO4kw08XssYI730bJDQRRzah0kw8vAIty40PdpiL9qzoPQ2E9ksV2StkW12KNQ46Qru9CrHf4OYR-7YSAC7pCkTyLB9aur-bl2n6y_ypiR-GgfrCG7NbaVrRy8jR2VPCvc6VnNOFdx79BJrlGYXN7vxiuMZBxtGHARW4WHGMvDBoVEH6UfBtJSNMkrFxpcdkJRc8f_TsJIc5Ndbn2RTBQIut3RklsnC7VbZubMIbWE6ik5fuo98Zk62Y4_ZkUzAI1C7JSfA-PQTzLK5wTwi13qqocPRrp94rKEo23Zlvk0EpBFjQIJCCqoQ6M4DPGAR9UQ8vBBZS4RzPODNVduPXplWmatuKB0g6JDpMqgyuF2bl2Nf8x59-dpUKQMycFfeoMdKzX_YjuCKMC1_pUYtkU_KA-eAABq_cQgooBGQzyQoVEHgl6KOYYFUFSDgpJtT7Aw4GfjepUkx_xhcDjrRbCvhhCVOK6W9v6tSvTtrpw7O2nitzEjNCRrJ9LcuhFDvmY5UwkS9DCPW_W4vZ4hwEf8Sj98Xb3ODGleQyQ8HbKrYFA16ALVzn3HNLqpIDkVadO4ixu00zNfqL5RtfaUWFwyKAdt41pYsoLFlL0sqgffTR18kH41OTlm9lGnmjxe6gkRnD4VMw26bLQty_mo__oB_3MUFrBU0gfiygQFRlhmwhigETs9-JF2RILljdec7gvE4jGDLjKuLo7Yb2Ip3A0R-vYoKAq6ryxRcpG45geY5VI6WQLjVNKH6HIAgpl2POkIZ0En0tGOBEsvbQUh4nxnVI4jtkn32p4Irvvkc4ko7tW9nt6x7qh9OXQpwkxw_ZRoZzX100VvuRabjxrlmIT5CUmc2RBOdpyuQojrNcIk9gTf7AahvHBB99OCWLvydfvMxLqROlqsBcBaNtNzK6ePvgrchKGocwWbasfotld0BUYsL1S5Yqj-IZJYSd4wu5wm-gonSzsHk5pKDv_DKBHrML-2nzQc6oBl-hnTUietylW0dNsOrqArPXZb3DhFplH2AF4-6C1KwQd-RY8PLg3pSTgMK4v_3izi2gj8hBFYOc-jZgj7WOtRff2FRURP_51Es-FGpJdj_NClM6yyGD4eptGCT0UCHHi-8v9dI0O08J4vCbl2ssa6PIDe6Z9AjO1a59v1z-zjwJbxiZc2HH3VyWINDM1qHW4fxh5QNaK3iGxWrAomzV4rDLPjDvEVa--5RKmrmbGYUz9qNvIn8Nl3Q1RiN05rshdLwGlVvheU_O5aI3vb0yEu0jlgEiiDg6SaPO_0Dfq4a-4tfAhpd0xs78eLWcBqOTO_kp6JU0ECW_VjiyGKbchrrB3KGIf0YTAS4ntcP14JZwF1qvbmkZCEigOwUmsOVfxzALzuTD_EF4Cc5kcU0Dpf7eGiX8IlqSDIVw4BoWSpyK0KT4gBL2ChiELWIHs0o3AGfAoL6mfSCMgQgOJoqFaiC2S-TbzOEM5XGmw3PoG7qPe1Oj0sk1gkbowkWa_tZ1hLPRIepMQ315yGXpcPbMr-Dn3HExKNZo9vCfEMFA34ZecFRRtRYCEAqIcK_nDkRttR5CNXw0ww0qzyKiu9S0wr57UsGj-cwzkjq3ox-l2IkxuCcjdtQsc9iKOsxNVOPwd2s0-LCM4YgZ47LQwoV4L6mADGni2Y9BzZhzo3Qax5DxqCHsQNxFJwv17L8_SXoW9n_5XS0Z_JDUhoGV3emZAp9ZctlOMiuDjSGuZXVRMY_XUjW4FItFStNFPHSbVBhTyHrbWdMTdz87l_9-dDSZ_sA0vB1R0ArHixJoT97P_5H2__jCnLL6StfCDLboWrRoN6xYfBrCHYsdqsGFiayZfKvGTnN7nb-s8feoH2G-jGyQTo-8VsQvJ2548gfzFFynK-KTKnG1lM67HZgD8rHKIwrupXwh2XfOxfFHFcPBgFRqZGeq9wLv6cgSxoBjaXfuSxcioRhtzHpMhX4sQEhndGZ7yzXXEgRsyYdLWP3cumdhAeHbSYG0yX-ZiPt--Db1YHE3g_sjCl6qKhOLKFqtOZMxNAigLz_ASCmF2Rnc6C7mR49bN-zIgFai55U17UkK0GvuIb5dZKqRFTErvIc8MmIB0mrfa2eQzYD25kGAV3gKsrAYHKB10oKwVbeyaSxgOG5BTEJ2giPfc8yQAW9djNvPAp_39x5BSSC6gfmYyf3Z7U4uZcIFMwiQXcmroIQbbp1rJJIyWGa29hjIc14syHCJocGzsZGYuj2MmLOOmL4NP37JviygKY7QG4rweBxjp4qqwfS1e2638clWWqNnq9_zS_EvyYVJi4UUIcfskG1JL4MmQvN_LXHY8MOVra4-H61KxyKLxCHWRy9_CbXn9JfxC5JW141f-qatQXlHc8Oagui_kePA1kKyN1Te6avRI5PQMWQZgIYdmNtTnDJUQMjZ4P__ixhHSgzxl8XRtXUIS_Oq2Zc27c17_zdkvtNnYFRL5OPZ488-2HQF63UQ9r5_C1NS90Tb2KFUTzDPMYB89BfceJf72zWEFVVIky3KBm9kx6vs47ECUuLBWf8EMVSZSoUL_uPKi1gTkFvxVH9uv1KOREpL38xusyjmWIgj4N15qVX98wgI0TlZ9vgQbua9Bd496WWXv6e9MlgzCGsJF0DNcteMTP1FOww7kEETA6pFPe8kOJ4rawsIW7DyHRNyr-pusAEWX1n_CWMFCpbS_I_bnCNRbPJreWeFTa59oBNZGGcli2YWnO-KB3GL0x6WzFz-avniaCAZ9vBR0CgyavXJl6ChxN482UacNqDpLgBRH9CdFhgCU6iPmRXsgTX0myWpgOQ2AtOW4UAaRfWrga1E58ALJQeFS7ToQS5Dkvk_bGHTZxxQfg9M_zIGmgF0oOwYOAj44E1Xjb8lBvmzky3yZp_cQCiN5of_OsQcmhK8PZXnPb3G88E75XBw5A00bKdAdJw5E_LqMqMBiCELPtMMfZyGb-PCL1GmlttlZCXupdnj-kIOmjSHz_3TndSn-Bhv19ozY6sOOKaL-t482yLN_BOnYnjfd38l2JKt2eW-IVmZnoqY84CI9yQnFE-jfw1s35M4N0qSf4I3_OjgmBhbOhCcKNce75fC8ebCOSGtv_lbJfJU0PFvkfmTgxn_cu-vEN5u_kg0Tui8UMB8utGQQVa-c5HYPvfCrl6PTJD9ym64xjhsymtXteRcI4zfpQwpfPkFaM90rcaGpUd6dUoZFHmP34UVSNLhMTElExjrbmof1kXr6DgcBGZJVz3rVrdY_8Sq5od8uUytxUSJ2K0UW0j4-MXHTCorbOj1DYNFcJDLQ_AUh7KVPY3pLtNJfm0nQLUx1Lu9HglS8iZhWnfHJQK4YaVeLnjfzMTwgYlWmaAAlVIcTqqzIXVkKu0cYy2fSHasbzyqOA49_U8QrtPAA4AB1AZysutLgOXTIEEZCjzXmUU9R7zJVa0trJ9S6JetyWldg1BC_YROBC2nmMqDHc0NaPcf9BXccFOBdFPzs2E8s7U65XqAWKiOwtDS8y0x0sy2KKieeNLqnyxOH8_d-Wl7P60Dtnj6NPT-KEfkNCvJifBrhqz6QeUXiYnnUyG7nZUNJoLwOguw1sCKKUh2h_gkPK75SAvppKkfXT-pudH_TJBNswmyB6Kcs8vGdEu_FOVpteSUD_QeHQW7RWHjRFtlhkQIOe37vgPi2FP3OgrFj3gi_oK8hSqGfUoCKFoMdGGMTOIT5EOV6QnkOLRf6ECb7KQw_XJIgVXmzanjdS_QgohMS3AFduWaiXX3WFwtEkrwYj8Z7Nya1iO9sDstiBQX7YXPHAUJQDWI5JYVKjm6jW9JzcpAJ1ZxomotGCHQwiteic6Qw0vx6pI-uSF6DzkmVHRjfZMSzcMi-YvWv7VHMblJj3ViGyR7_Ax6RRxqCs9XMvIhiwYp2PUXijCURknPa4yEYQ9Qge2Hd4zZgYiUUHgSbdEybQdDGkKNwyLuyl_Ms-uNuWiC0aiYRfwpTdWKgdRRd04BqotcJV28TgDm55VgWSNXibA4MZdxe8U1k48xelhseldMxmmSskdN-g7NNviF3ZdGxxWUg4WpmqPi4XUKq3peXdmVI3DGW9C7_9qOmoFC00zvu0_nDuDsZ_FXvt1iBNgFLt1Ym1zPyze5zjdzO9TbDbUoDTkNvraaP041mxbdwerLe4uCq2jUALRCU81QMe1hJkwy1MqBwOi2VEElj8RBPEl0H68knXzWOFHgsAH6BTURKKaLJqrr0zYFjAapc9304zzs0x4nYhL2RBVNkvAWMt_aryenT7pTO29SOq9vln1LFhgWMiHq3S0f1kF2uW6w0K2zWf3brycoI6sPSoi3yWY9WL80kCeR69zQR5H2VK_mPr8drAxFsqrTKl7LLhfeYlUaENjcmCInZbyjcMKXK2qXk8R2eTdvxBRzkgN6CWv7SoJQUsd8VyKNzn3i4912KXuwPuNx9dQW7a0S1YS22K9zHuDS6QyVfpUd5O6_ApXxPOKfqIXx_c1b9hgdlV5-QjbDQKtfXS8p9BfpP6Hqx1JAKC8hVC_tPgdrDi0mPQ-Z9qy0DJ1KkWqvnxbg4hhXywyB7IU-VJRk0HWbtSIKLaQL69udRat2lTdrWyLF-z_yjXUU8UIEi6If4cxSFtPot2fXJ2750LcB1YtUuJSEI9IT1TTYr9GZrAThlpbRk63VwRqTHS2OKgEQfh6GoR9j95eq0s9Iz-xzgNQ5cw2wdMmRXGPHm3uvFxuPMaBadiJs3Oqmk3BEak9nhp-1E25fY1FTNySS7tLiCxE-WbEFxpzNstskpgAKuQOdSK7d6qROMipUkBe9hgO3oZFnlmg7O3whAuzhVI97-cc3gO4Nhnw6xGGpnQFBhI2QOH6OSTkKCF6OIVFZndr3K5AlXICH0mVXEc67_wgzuKPlt4U7v7ZZ-sdRzPXaIX69Mp1aqTnGG1d52NEAUodHG5JWLs1nZ5IhJrmeJZomxRZ9w-v4UPosBzEQS-Ihw1BiXAybBtzcG6ROsOe5RDV3IXqwD4dt-jrwIJSDk4GH-3c775_2ivu6MZh5Ak3_R_LIV23ykjbq07px8Wfvwi-2XH9BefVx8hbJvWCl6p-V62lguaCZJQPGOVYxFlkcivoNqpBC1SoIqd-reuPrffxjtbcCnXFqJ-KhJR55JlUqK4m1NVc-9b6THjO0QBaQccZ15zphVt_0l44qokqUewdyQmmaIa9l_8qgTWo0lAYp9BWwmEo2UbQcocoO8rVHBMnzEpYIx90OThuWEQtAj7cjfwHhzJ0YlPfc-ORcBMzejNjDrIyzQN1Ef6UhKfa1uiifmxb1Ngm2zXfwjsLRx9MQ_UpsTuBK7Z4bpG7aa66lv_6qC-X-O0lcQ6DxHV8y0FwHWhGPCwDfiDnpyIjtGEbXAU1ggXuZ5iZKoej-rPbUmYAGKUbOyH-aojUQHVR44Gp-Wk5dqYaANtPKSGF9p-Kbq9AdpEi4beZO-K9nASk6fX5oNp2U0M_77Bggz7mJLsR5bZylbAsGAaouY-e13sW7bHA50jZCOxIL8flD-r4KFu0x8HzQg0ISEVi3G6b_Idn3y1JwyY5rrvAnrzg4iNAUK1jT-dF3Q7c-nqZXLorYOqyWzDsMnqxIikuHRG8TtK-88lIkI_TD_3fCgcta6Hft0tHB9yxitzMDkGGVA_uXCSbZGFScRhvnOpkGH2a50jsXONo53JokM8ip39bTimWtZt2TiYFvjYMQEpyIlqeNXUJBqBzHUkmMEUpz45s19c9in-UxufTspYcl4zxRfqTGoBN0zg1EumMzV3oVn47fTja8KC6OgaCHxBLUzOPB1NVw28xWUBenZyUlcDdcxCbWLbM7a2Tdg0BAthyl3gmh8y8YX5fr5nwm3sWx_xqt2wzbbvFHm2tSdJczEOlDvMab7IzW9yXJCHog_nE_cQcqJnWWAS9veZQcmU0KP2IA2ReeaeD4YCkdIGZXnr0PMrCJMorz-K_d2YI2fvQXVJ-sQzIIm780gtEJcSbcrWx1XdUWzxD7wp8FzMSV-mdY_T5KGo9KGvbI4G25lOaB2JirDGtmYRhkgguQnQa9nXClEc5c15Ssw3q2rTLn7rl7UyxDe9kHMgkD_i_2pZr0rSUdO8B22o_S1UlzipLb36wsN5WAkAa3QRx63QZoo_85oixWCTBzC83ZE4kUREVI0LBpiqIT4e1s9S8fbhJ-3a47QcllAbCrLihCHcoId0qq9EZkwASn2jV2hXTuJ_hV4HFgJMlRaFsThk2cTIhMC6w2aSKv3AqqusmdC2V2LnIL7J4x6x_u6LgfADBMfKvJR5WsZEr_DAcJkvV1Ya4mKCQqnJaN65SlMwqJf-7xgMQu1zNfglHfTXP_gDMh2ZX3IU2L45ozkWLFMIbHPA4o5X0UaxRPquXUz_ie9cit7IDyztmCSstFWsyI-6eJozwclwPbPOuOIdgHlM8-lFhA5eR65O36TS1xAERjwGzZaRrbmYUd7bk0oFy1aOhQFy7FFDCqHsUz0rzUUETj8MOvyIeYG9Gy0F6d8utKpsFlqCSwtSFOY7Sap4VXeaOAQYrU0feAYZnTdjDIsPlmH5dJGZKp4SMABjM3eEFzaZTRjBf1tAjOOevl0AHk5-75Ei0iEf61pkDJ0Ia0NND1KLU5pVb05u_DE-fVHdltcr7-_iz2sgIOsIMz1vY1ohruUyORBKUJ0_MwNRUe4W4WMuqmnK_6LM9-IUFTxeAxSRDwUxVLauG_zMsCrjJVbt8Xx_1Ayqcb-bHrm2tBPR9BoELQO_dvY-q8T4kgvORaBChdzbxcZj3k4w_5UAvxNKNtDIvWM0DATicarpmXPL2c4xQ8WlozB2ivQnEFdcvxSbHZnWffxJxr9xV9AEEn0VdIomAjTZM0rSqhLHinLwaO7KmSFI8gg1tkoG_I3ZGYjsXPrsKl1esnAyfE2CO-9OwGjWKTyRZQHm1WX9xnabZqpYDHN65TbkNGCBJRtBZJlmuqIRG6X2aqnnWRfOY2WDjh8uOOrXKBSLRRa06D87IZ687uzc2JU_2pPA_V-LZ4naLk5x6yy8wHZaRITnNOgtxOGi89mc0DULYKTeId8Fp121Dp0NuYShzzbc5jnAvRChMOmAWHPmQF3MD_OCi1MFEKTInEYZDZCDVyXVpYXrALLp4fOivVuZRWUOzoZO8-ntkpz5YmOxFEt3eRGp_J30jjXzCumBeQue_CbwWUZuualV0sjFb7fflaZkIdrpMG_97WNYq32UzHw3XW3GsUBEI_z14K-Wl0rDtlZ_9yp6C5CvnNHefsGHRsaV5XGKA0At8-DsEvZHfbDROlj50xWE2wn8Qo80mfC66-1XMpRjS7SMfjML_4K6HcqZoBosRQ27vIqMroEnNTe0h2WFjBFiH0QssJUxocTGGmPB87Z9kgtkuWX98LAdViWKxqFEs5RkELUq1osGLMhySfckxUr_DmWST80I9qKyaC9GbK38f6oNrQJGXy4NbgcDP_0yx31Far35aTX51JhjlF8g7DOsS8LNgogtOFLDR0ftXx_nchx7iES9WIDSB7HzpVqosruAwCr7leNAn4yEgFEiFYK_MGoiVORlqdNxDhYK_mjCRMjQpdOYsuCPs923EuRsbXxntSPMusYjlvLYNw2DEnUlvW1JxCkd2L-oiYtMhF1w0mlpE7DdzlET_in0IwGTmTjT6uSg7MQ2ql3Bw56qjBNEAeCwY7YRtRAsuPYzb8cU-EI18HCGUhN9o0wo1F_pEhPUl7WJY8ZKuY1yUtTcTt1_2rxVQiM38tFK2pKOdF3kQIQ-6L6Chyz1dG2lKPTUa2-xpHFyOP7B6bfiGtf3wJ3ECE5t-BYITIJBwkxNWt3grM62k0gJvAgLzfE-V7VyZGzeBCW7tzaxHMYaloTcf_It_qvV5tBnlCV7pGR3zPwrSciKJHtmCynqAD76FAGupveT8JO4dRCLK-4VzBt0ODNyM7vrPvvqC4jYQNM_TSImcYEk-0Yz9ux1LWKct9FjPw7bj9pjeSLxHgYYHoA5WHiwtnRkw4UMO4JAjlEcenuUTxqmGfjhvHbuG1B7OvmJ_Xg3qSLc6TBk9nrXZLcN7KSAtfzmiIcAPPDlvlyL3cP5ksKAxUocL1zGQPOysHdf6tM5atRwE917Oz4Dy9D0Ecuci_5jFrj2Pq4JiFbY_zMGvg1FRf7yO4L6f21vyTJVv51jY8Mfs_568xA23kVzc_y3-L5LW-nBV3K9hwGuq41qI5WB3FQ6mQWrkqdR_05_ew1lajjmgW3hHonpP7V42mN0QauhKxXkjwb6UFoUXfEAU5RLYu_-9XHwpGZrFZpDlS0Lk2M1tNt6p7hjpnVVi-CuMWJhQUrgB5IyFEdKKUAo-O7O2qVOsblmslDyBWMKZmxh2VqIZQ-V9aDO1mVLZql1Vpn4nMpGKwCgpoJt3U26OiPFYLHzJJUAYTKWCe3OiSnnK1MYcu2RKsXdhAhfYv12BC0d3NNp5dGVKJ0VorYGWLW9kiLtq21G_YcXFnzmq4j1qWVmuji4rH1jlBJkpufBBXDBfbaT5Mk7aOON9eN7z9sXUZkcNx6V1Z-8rJFdUnFcrlMD0nfmFSohvpww9naDX6vMCBHtKfnSbYumkT6PXxgE5q74st6-roE_Zwycjjrs25R6CMJOwr3duBCXE71VxPS_ir7rQNIaOwmI8XPEwKv4mp-YNbV8DIrUtuBpzKfFEL1kNBWGxhR6A4xkz3DOUgwihUS-LI83Ii9Co761XYj5xbC4_ch0pckElLSDsiSC5C404GLDIW6xMjPqxMxKHqmJ0GeyZWi7Q-ZS-EibDzmivf9ukqw9_E2wxPfX38jBXWDjd8zDj0eYjhJh9rpiu0RWUiBUcpiMWoH5E_brN8cWdT0ZxOeYjXBxoJQuSEfAVJ1E4aIH_erIvq46J_13Y0jNPuRZJBV6jBAFb6qklcRNJfgObEQtLOAFqNeaqPB6e_X_RZAaQ_04FKmF3BTTRmxbvSOr5o336lRjdDP_wDfqn3eYT13dGeAGRUb1FGjfELjrhWnKDwOiSgBrjkbaEkGfBlCGIjA9oA8kRJrCGdvAbMaGI---tfAiN7u0Tg2ecyPg434dRdADj3A0Z4gdspClRejfDFPUOW5K3yvbsZpxpdkpVdqa927xTQBegLh_pN-AkCtmkiY27GLe1Ul-CUIjMfyO9QrOmYssBKqGJZtWMEbwuf0HWTq4mgd-fE6uwa0fjbAGKPaSav82UiXGDhZ7nf9Wyvs9dEXFaudIgUdFjO9HXQjixw6It35NhVFNOBSJBjAGh9V8X_ECzY5t4s-_OCpv8Eucec17pSGbPwktX0F6O_feNGo1R6Psh2BvYI4DNtCxx_G-TD4ykPlfYCIeB3QAhX2E0BJlX-EI-c9gELc4J9kgpGa3oK5CSi36ac4v776NMyTrUCFTcPXi9VYn0B_RtTMQNz5ycZfDCHMbNMAPZnJ8Y7ZWvPakpADVmNAdiJNHYP45P5Ub7vb5RFAeYdToE4MLnGzHgI9FOSK6QiohL9lnSLEgXsTp7znlA0lqx-sqaLInwa_z8YsK20keDKW-TNgOpG9wIILcAjWuvRu4OXRVb-hei7rxJBVsZCGr8FDqfeNpqGcQrtGIRoLAG61lXmSFO6VEK4b5IKoGoDECmhSDhQKIKM0QpS6siElxvjzbTytarhj2zYIWWTLb0I5poI3VTD5zb0qkXF3ryG5MNN-fX-vD-o5YHgLlSlqlqjOcXbb9MkPe1ioaCaqM6torMNxPpW4yES15VIWxK6kaL8TBkEYV3ctonoUQB21vkLneRfClqvHiqMv9AKPJdQXCcG0E7CTiAVP0u4BucsTvG_Qa35V6msun_zmCgW2lB6T44_Jhx6Wuh_m9J2nA5YMBwYE0hvAY62HR9mnWNJTfd-8iljphRLp46bJ89AiS6LaMVAvFU3mAYcyjt-QaaD-9ftxPPmWIi4WomH9lHNksTiGRjNBy3yNqtZek4HpyPYqsvC-U665CTMroZRU1ToErbumhjfPEhm8TJ8228YGa-NH9PX2VSAQHTnQAwyQhkFFH6B12vyoJKQyogLkGPfbE4u4Q0xun76L_GkroaqXt1F726IJBdIN2KNt1irrw5J8bjeWXS5qO5VeITJhvYZH2NH9QMEtr66aVKGpJLDKdRKkcx4dwn4_4S9cCGgxjOO-_-ELbN47RisKDQVig7e7PBmOxdGEv648IwJzvgoBgZtpEN6sOkTfGFvReuPDKBstqjVCrMWXpVg0Riz5wkXhM0rsB02iEKAxxMJ7vrB17v7nuylQsDI-KxO1XXvO6T4aPJxW13ZIDyWKifqZX1rJYPLg2Rtn0Z3sVJ8-WonbDV5BnSZIpbT704IdcL1n_YBipn9bTjjqVVcKRJYfe7o1jI6AUT-x7Y843MoTEc_mwBtiaubUCVDbc002jx31Osu3lpNwoqE9PGhGV5IdqPzzTxjg6-tYo1W6qPaVw9GPisvryPuswjvU1LcOTCLie4tPa_Gba_Qx7-Qjl40s9zELOvpnhs6n6hGw6ZWdBh7GlTK50gGAduWhAkWOZZyX4sq_9jz4WP_xNGDA2LwyNw8xtdzGLUXqEuejAvWw7VwntfcGDVwqitpFhLpxborcXBxSJgu62KeNLq7WnScHm41fejVvrav5vz0JaF8Vyp6rl9yOXwPSFGpI_V_GPC_l382i7kiJNjbtFJx8WqHZmWFI8ecwpWE5qHLzwXi_piaXA0rW7Uo6taij4NAQjEcajcKjBUotnE3xyIWC-fltjoZikhVfTnfHAJrm0En424DWCbpNewHnCTq3zBATkBtfyL0AE_VcAuJnYAEXKnxklMK25va5w96NDzd5HeH-kYhjPpVBTx8YJ43y5Q4xaa4oXA74CVXjLs3QBBVimrP2IllIJdrC1c7ZBfuXcXzc0m0rNm3VAaDnoiTWzz4MNsC5rXZo4AZUS7rXQCgEAi9rQ1Mh7Fuze3bx8Qx_BHiLe3X5U4stwLLARfQaQy7wTnAtzQm9YuuluxagAtIVK7YLVA42xnWZijdHOpwJoSiVbxOPUelSS9imEAgNA_FW0rdqOF6pgGR0DSD_e8dlZkZ-KEn_5CtOqGG6i2JpI33up6YHGCV5WJeAMES8XB3uZNDDX4c3NcsC_VVkZTVnP9n8yPTr3FkagiNKAXN99aujlIz0Qzogf4V1U2mbAj4LOrIRgzXCjxgfOYmJrkvjTKDxzO6Gm_134QDSaTyW54POAdHgdkqRn87slJN3z_pdDxyRycjmcm_pcUI0OFArTLMUNKEL_6koSvuH4Oyy5fUDyw18b_edBL1Q7cDmOcuQbHAi4dWj08H5spGy5e3b6Oxt34hq8TDsV9OW0fXVbAjCyhpnMmIC5zIhYUm_F9vaQqWC25B1oQCHiwsDEVh45BGnNWpIdpgJ2GPDOTZX0NowSjIleOh463PSPo6gfgRVhsKJ-eZdhcBMRO-jvIjEC_J70aGf_ukkGWxV2AwaatJnTS_Fdqx2pjqLL8hwKYqAkjejZ3OP1tqS-O6z2076rb3wMJMO8cGzEvI0oKsfUcMngAydf-aHbNi2xBh-Fg31wmYXqly3RelqeXkm1gVmXiuhJsKI9twUYRD4KiwzuhiNsyh35iHWI6LMQC4EXUH0q6m5znUL3HQ-dBNjtADhzF4NJafF63FOnt9__GClYXFin17t2ofwYqX43gIxIY8AsEKjX9oD-lnvM6glDgXmW8wGRC5yKvzoCTMOGHrpqTiYq6Wi-qiuXWWl2xp6Ta-O6ZZEKw52iDaj-nr6MT53BKG77MjjLKZyFSGSPezCx1fC_J3b6r6yPmDeF-IByS5WRJuGowxGJOF_Yz-6piDrK0tXHnOL71_aDZF75Ghb9H1gr0m0a32KekALUAEIsGwfSa9t5fb7ycYb2v8w3XSKLWE1WUPi5GSCcUHGioG-EzbonB_gIzqvQB6qgoiA9T4--YrnHFKdsRj76_loyAdnganpvBNxRkaoZvLQ6b7N9qRtX21c25xJNPY23K7UFyLpZ8_tz72adALhwZOn3v5fRSAMpxnA56FoFSqigPaZ4Hoc5j4ZZ1I_SFr0ApNzoE8eVOhD-bq4cE1OwdURFNb7XJx3H9GJgBEXWY9jRbeU5BjRnSFYxJr9tszmfAplUmhDN9Lo7BfRSvdZ40zUE5HpPmMfWhqNEvnm04A8Nys-eeW9AgbquyJTZdyNCCqGw9sbORzlgeZALF2JvYFsekIQeepSzxWuEvyOFCWPSrA6NeHPfBmUX46OadBhtTnrED0YzC-pqkqP4CjYpwOlgRxI6mUc9agGC6cYslavFvn00A23tjiGQ3U1DPJDVxXvuERd27TQW2lMRPLtln2PXDXq7CznJARMi6rdbfmoaKR-ETAleiaXFVRx3MyJ71d5SwuOdc86ulCC56R-QW9URdN41DZsGPLTi9H8GDq9ZbmeMJyoulCqhMAtlt259sVW4fy9_6jzqGheLU5MqBvO7sQ_XN36qWIFdn3ex5MT0ZFE5AARex5AE5mEMjfbLKYVTOITAseZAf0Ka6AC3qnGgsLMkKdK3yMtD7a4S5SlTWVX4NL6amxXrzbEvmhw3Cgc7IDYqUQqzCISH2kTcdazClq4SK-ZbuKWzjlF3YunCrf-yTfMFIKOvcuclb_LWv09zk3oC4Txtv5mrHy-ngx6zEV9Yc5BSQEui1YYRa2sHJCvDqAq8JuG3OhY_ak4-x5T5gTmVPRCvOoxydvWGHLIS9dBdG5H7A8OWeF9E06i_Oa7Q8wE1DKq3JLQaQKPUctDVuRaLClYJLVnZ1hPi0K-1-YB5lUMqCDhMyhPJZk3BiF1ScWGX4Z1YKRjf4q2cZFffBJg1uH6nC4kT7br1d3cq_jGRHnOcvkEhSKiIjZGXwqwFVtrGd-Sta2quLLXXo1XWBCS6tNzydjBQYkmWHP67geF10q8h38VA47ky_8VZDUFoBVLNZgxgo2zW_aqU36wKmDLsxesXwF8SOI0DB3UYssdYA9cG7LYAVwqNZq4rXmIAFrFPVfNYyKFWJbVhzfPweJMWIAkp_0vEODjtZAekyU9tXP6WdIspl0WZQWN63no9BlgIC7Lk7bVprCVGXQ1i445bUA4wfZQOf4qIDG_sSmNkNqp9Is6XtGzMvGyAW-GYoQ2H0Gbf-iwYPt4hHSFIEJgljc1wJo5EaHmBG6AuStSYLtuM4uQaWCx29fDw-gbOCYmUAsK6z9d6eLvRZQohkcLODlOxUDgXFp2U3GYt7aSn0WSsU79zwry6L2J2RWLokUj-rwAdu-_TEZIskMcs7iIY10Sj_7ikInXDSgzdK-40pGBor6ThVD1j7PMy51x6aLO_WgKunPw2CU_bCcY8mBmXnndlkwFKhUUeaCmFDzCHbktrhMGPM-v5kMH2OCqKg6WHp07RbHreEoXVd084ElAUZ7ZNLvOB_VVO90KcOQ4l8mW2sH1AL4YYhTGfLLEmMraTygkUfFQzApBzUnFGoFEXQMQc3OGcTI1GxFN1cCF8OLjdhKbR6GmliThp-XlLBAIRTx8AdVj1AG8pIkL2M6Vq2zi6m2Nas5i2gigJDmqTQC9bAiJdCsMb5KuO8qhDKNwWtDveqCcOJaHHWUECPNbM8FguJyha3fdoMiVg8dqcCWNuWwairJ_BGNXcDai9UJeFcakw79BgqiZ1O9kc-bBYIw3CDdx0rABWcaWx5JEFO6BFnMj2lWdHr8O2WG5rSk587doOBY7zVLrQnI5n6Tx_Ez4AW0S53oc9-LMb9XS-dBCzpFeJBR1i6jU2UXTW9K9pm5vsmmTr4ARX1wETZhq_HkgCfpe9hd3sygrniJYrKlz6wnTndgjAIyIlcA0ykoDATuIpcUl1ggccFO706nVjr9zsdyVVhzDPYaPrrRxO2D5MbYso5vqVfW1c7NkhXD9PL33Qo5YhCUkKGvQzTDCaR0sYyx7388CWVynOH43u1EnNGb4DlZf06Lqyc8gEJUUJPSd0swkSbOiXNj3TFXDSk64fQhs1vPlq1CG1b_Xozhic9X5auF0Wi_mo7WAqDk_nz3fLMYiiBKXOkXjqC5h31-cajahoxyHzovsFvXFvzYNuiKrP8B5-F_ODxGwbapNYJnGYsgHWPfP0Ol5kvq45alMFqdJjiwrkuEFAjmJAK5bwT4ilUHYylmKThLnrnvuriWlP-3pwBbj6y61uF9MOUH_0bh1xAVTS4r52u5QVkJhHm-FO96dAtNxMAEOfTHOvsP9H3g-d-fktBYn-TgA6w-m6KoDvoeUVQdiwJ1-vuqFUADjxUHz3EMF5TDoJjY4QGvQffC1kXF7a7zn4-H4A16gM97jUD9EkPJJXGk0zsJ2rBp0kVXp2Wra4sIgrOgiuD_JJHbUN4_Gxl67cK5cEGlrqeB5tkm2hd-05noq8x1RpvNvGEUNK6hwf8Gk1HYTPdQSQ8lahKrK2PJQ-6GRj05xE0-950hZMZ2FbS73KZqBYtpUD8-2BhLGxTR1PG9XO7MzWLNUg9KIUL_ghFEH7PgXul9aO6J5_mNlqttUIG_joiS6mE40xe5EXRe93jXK3E1sBtwncuZuBpGa6_OWYGIH-VEP5IwSY7Fl0etsrHuXPNTFUfrrassUCwhftqy8MbrbOahKkgbhBYcQG_TK67_nzgKjZNOczVYOjSTg7D2VEGdPwN4FcH3xb7JfvsEY8WfpM4p3TY6HlSIQ6DvZQsvWlm81UcPko4pLXZrqCmJUrwvMGj97hQSuH6sEPN1-x5Hnr0s1BkZtPwzZlXkswO9GR_TKP6cIDpE1cz4DXd9huNXS7Y4DHQh3hQE7bhkLq4Rgb8gJ_llJWEJfKnkloxA-lrvRthxFgBE_r1awLNKfTG3JJEhtNoChQQtVv1dGxZ---JTOlh7prG-wGrkSOyfVFTpggpCKG0fbX93iAy7qUTPZcuDPFrL0sYJ7N4BQo9yiGwuTAoENh0wsVdPWR8KZbPeHVg0Z0GsJ8E1zHj62K2rHz2uEllZ_w1BK-g4JtT0YMYkTuXegVnB5SNfjBRVAD3uAjGZt6yz5lARxAQ2kdq_l82zqJaoVCMYiWeKVpygQ10evRgO1acgeJ9uguML_gkCabKCY3u1JKCvuv8jIUMa7sm0IWXsoBmwoEb7IySboVWCooB09hHKPyP8zCzbwwJzU3yCIBHwV8cia2V2F0GeC7JtVrjt6xEoSKQDYGBV5U8ZC7GjKtuybDc-YRjXUUSrFZwcQqsWSq12DcMLCROvKGtirq9rK4LJa9eBhZFl1uQ3y0jbq7kjInvyQKMOJKp_kh5oWQa_L9VcP0fCF57Z0V3SXEZG2dLzIXnZY6mYLUcpwLv_9g_FCmYQu_DFO1HyVTZD0YhQ1bkIqIxXN8vJiif3Bg8kgJTRk3HJROSI7xC1ocgzALf1_Nbt1WRm_B297mFKG6o5GNsCIX9Aa00IpzUFg6vjxmfq0_EGeYSH4h9s6iF_qtzpLCbV_Enwrts-7rNiajpLlELVf-E0ecQrTnZ9p6UGaB_2cgLTET-CEe0hzviEZYi-u0zt3xklQkdePvu8nSIQeI3VjtxrxjADAnPYL53Bliw_NkFHZkiQVH1X7EScRgCirWSwEMT0HSM4vtLw91h73BPZR6ba9T00HcVYEdK_JQUmh7MfgxEDtvdQhnvt4xTcCgVkwKwK_WZjVqR5FBld9esNl0nt87TEhyo2nuKzaGMcSnwJr_PNbHfTz7-yClRIT2DcNGXvaPy3fBjIPs-AE0bOpqDrS-ZSVfUqvgScDMmIkC3Y5V-15a78_aDZ5GRCkAIARfOrS8rfTuXbwGaqKMablV2vXWhEgYX9dYdEohjZxSUSNK37zkL5iOTy6EV5SlxmMGe0vV5x9GEUPWl9-qbt__yoDpbhZt7p_gDuWKFF-HuCuKtZ8UEKBF0rmeNMckLR5SwynPTLreZBfYC_oTCcFMBxY8dHh8SSwoYhZePmWyi79Oe2bvw3nUv2n3hXFK106VidaFQNalDDI-QM0YyJuXas1QDY7XlS0Ol5sb51Vuc8b1QyruztXlF9i5VQdAd8v4IYjpUmDbMoZf1Lvxfu9i2WBwxYVHfKhgptYJvx6EN-xAbW11jgKF7NSxKOTgdCnxSjLHMRHqJr9vAEl6EwUNiRq8pzxkfIqpOM_5l1qvu2DM1K-FsRavc3TYZURgLRH8VOUCpjOBSzkEOTxhOwGzaFN7612kgAVppjAVblCZYmZBKbhV_5wGf1goeMbkUEpT8-uoCfI9EQAsuHZud5zuoWCUk4YrVPoQx_d4MxmGpmHv3h0o5Y0pcGljCwzQXHVNdRWSjL0VmNk2rfoOMi9qWgRW6vi3a_iOBz-kUPuVzKc_7zRlxKx4d1BuWzi_hoCY6jiWBYCH_2x6RZ5FBanYTtWwH3Y2YY4ZWkUpNKDQriBZFBavbWeL6Qc5wePYPYdL_HwSkbiwZe7USj5V_h15wz44pE5-6OqxSoiJqP89sL3JixzNVAx7cUbBKEHLErEntMujXyyMShkoOYpL4-6BAhbKQOxLOSoEmouaQLmFvp-f8nTJNhMWhc4-jONP2lFzdHYAFTBeKQ3KVooQaNUwadPRDGxYaeROne9BDbQm38ftPwp8qrH4nUpp9naVs1latQwmwbtpR24WKQ2LgmwsNT99AfwcscwBw9Sk8zdVPm6UFHXJD_wAphcT86051iHsunAreU8CMgbt30SvZ0m33CaxUjBAOHIBwiwbh4CuLjVNWjdycnLwn2Ff-7lGK7dSjqyWgEArt6pQzbo-eGQ4dacqP2unFxc2bSDBd7yLgN2PnlYtRHbqe7XhE8Ai5zT2aONjyRR5YU6-g8eKm_p9KoEqGXSVgjbFPD6Hl3YcMor9Uph1X4n-FyATbZtW--46HdVLJNKgtJ53ECQ7MfvjoSY6tzJPdx2BICZfJyTzdp_swvnSoGQx_-sjSMbNWcBHFFUUxxRbQ45jvxpmgQxCk-0c6L-LPL0C58uFMrYJJNwcWXbjPdnrGxcXesBJuj78jlCaAKSrizp8s9W6lI6GYYUkLNAP9FUtcgq6R7wKQQS3IqjQwBV5elLHafgZNlmfBSaQ51jGYmtSIAnFkoKA-qubppe9RcoVpEezMCnlkA9r5zB5oxxPzLfVnCwN8v6jdQHtT-9HCV-n2zOK77lKYoKTxSSH16BsuZalUcLtl0PKJxTvVVSXq7yA-wL9CF5b49cQ1PFF6qty9Z9wR6E9dFOO1OzH2wg7XJZN3SQG5afxgGN-zBdeI4ovtn_Z3wERxspV6hhytGsU1Dwsfl8Hluz2Wkh8W-xo2AdC6QtKNyIT6M9oWujS5ZcAVM2gPO0VpYdRapHxhfgbOJn4tasd-29cs-7KrJ_NWlw1E2nkkTHD8Iy-c78zDSuwTQEa95U8MT9aKW4T325S6t6PHPhsMw9WncJtDTBef47UptJmIvqv4P4CcI6riBHwUUaV_iJD4sgBoxAe8N0ZV9_t3NzCkvV01GHwh6avvK_9oXSLR2gBV-pftLjzjNTJkEitdA4CZsxW0zsbPjlLc7m9yO2PyvvOs0aPhYSo6_UVnQvIYx-fluKmkCiEieBpGqwu6amsl0h_z61VpjpmZ3Or1DX6_nRkY7FDyQRQ6fEuB1aEM8M9ovZA1qX_Wq8aQ1IimarahHL0nwxbyspHsfaHvCCGaIvwGcnttkHNlGdupUP2iwOJrcFp753NmMWuaexE7kqbz5xTirZlbrAwrhYCrYxB4ZqhKvhqzECfouKCAmWXX2QxcfzPOiloSZztyu1pvL6aKLZH_mMc3YEl2j_CWL9hBio3TcYmqI5TeJgkyq6c-q77OhJtZqc7CxbVhG0pJxgmFZzcevGBkJI4Gw8IHg4HsuDKkdOQ8KMUDbmJR5PPZwc_iu_vXwMCT2Jj4K7WvYhDQVRm8ir5Gc4IOF6g_Td6p9gjJIR7TgqtbdAIdBxQGJmZBhERdSzMjgG8PcKfK5GzPXwCYWptcOlvDuXj76yq8QOKzYpvTxFWWB2Gta0kBj6-gOCxEtM9GxAhU5j3lLzJFpDfeP9IyWjG5_M10FujDHyysYLWt4zng6LJKQ-F-rlXT9U33fh6p8uWsk2AnMuN2SOEGcx3z5yfa6Y-wE0lkMH2VKjjkMJyWXAkm88OR7MeZuoNHbuEx0Ab3BTflPk2amC51pUNT9Tv6sAV3lJ9OSk8wew6tGa6S72ZgwJ3Z3afzb8SeUiCQk2-L2gid-qxWKfsKFEIJ3hDTfWFetoFKEbfGr4YzHHuu2lK09xxtokDvAMW-0Ul65JSgD9YQv68-aCD6vn96J7a8ZiCnV1yKe6sldSNGv-PpQjzGhTIWo6AMTfRK13Lqrs5urxD8KqzWztWEuB-5Fyq3DTBKnqUVqNTAEKFQW5YqK6b2h-4vRt5Xf_ovEdM3Xk3NphClWM49AGRCTUczhI3JOV3WY3SNPtw-TkNsvgJiDuMLWTNCzsZTT-7YY5RUm1TS9gn0jFxfmWDi6_y2bFyK9W5JiREMD6HuT1129Jua47MaWbWDvFYRANKevQ7NRP0Th0k4iNb4qMFr9c3myM0IzQdVGJZ8T55RU6opu_zmkUlsShHp01YGAY_JUzf-FxRLEgVu3E-iqm7EB5K67u_AdJgpGtHzF8NZsdvOkdsSC-aVPXpzQC8VIuCQ43_kQdGXrtd2qrJO2HaFkXCV6SgMjOKy3Pig4UmJWYegiJG6-HAJalAdCw41E1q0zuQP8nc1MryiTE3GNIQ86Vzz0t2QzUx5X1GJ-FPJEtKyeIA6THV80M4qjW9YFmDUKAUcAhiCTFnhS6U_rPscLxCrqBYrswegh-6HxFBdzWK4lMYBZVoHXtCEv2OsG0evzgL04Vf2TcjJKFfuZq6dvjRZnrFXPtlWxOXPL2D-SazFhQriNjaOvON09YGTu_sBSjGXC7ayBDlBWHinqFj-3tCAZB3SuGQQqLUERJ3899ih-doAvdBjKxsWZOT3ToTFUdAJz_xwpdKHmvuARNPl0lgKKPaIv6v-KS8a3rT8CbdFON7SkI6RFVm8Fh0z-x4i0SfByNUX0gS2Y3HGGy-a8TpLtMzahGmwu47hRplZG2D7p5Nu9GJBO2d9FGMKb-EkhOvRhGCHq29zwIGk6atUaV52uHVIMv_vcoVIDJgUXJ1j--SLvNPTnRy3LuHHi8w0t5nmK-dIzeJYXSgDsRLqwmX3RagvRHH04TYdI0Pc_PnEnnDsEYicO3TaEw0KoDti9Fe3fn5B_7geNt-3FbE5N6h0kxmCZe56D1elmHai-IuJMgqMUboEUY8mvkatuKGhLTisgxjDetpKNu1iDsGHUsS4PxZqLlzqaiJGU0SvAokHkffeYt_tqgJaTUf7vZWVbOwbw9CLY_zRJ5Fe6xUkPobUEf9lhDOnOhWu2Lsshq5gbp8KmX-QkpwqGx_w7E5NnA-RcQAzkxlg4BNNchbIQeGSbzwaOGVAdmjFi0PQEW1JlU2Bv66CjFedtFZ-mw2t5XNdtXK0BbMN-gcuB-06ef8_qdNvkjjYplVkwTvyqTre1Jck5mqmy2TKJKWo0upXIbudouUXKXVNWcf7RfpXbA28ckD3d0H40_zwFt6Xhxbf6WHNTMmHO-QfFq-FxI70saWuC-YHxn6HpvPbQEKJy6Wu8s10i5rHbay39gaVpzGkerpYs2i0-kn7WV12Lxt7jl2dUYD3-DiVfFp4pQJ87uKkLjIkkaHceEwRrakeF_YXLWycpIFntUtTstLiC9reoHC4h94STr5i3OST2ZW3gpm1e-3vFmyT6RSMJnPdrP2SIKLp_kLgl8phYU4kegEkSf4fOjLS-xlfkmvdLvsFWj1kzXcSLmTq57Yk5NaRHPSLyS6ArR1nqdHkYwHguvM7V-FQWo0truNLs4JzMi6GGAVoxTeqIKml5IL7AHGqT8fhhf_xWc7_2hd5fTUtUNDJ-G7CGjqJG3-veboqmPFPHrcSrtxmKScE5Mbq20RJQIS0VEkOJ6eRsdQKSgfjuGgvBckM5fOtSU-AXrKwjyOt-TZwfwWmEHvSF3srzJyMYyBHQgajcQactU7IdBy8a5_AhvONORFiun7yBqRQal8xajBymG9CL2IMEjasW2tGPS0ugAOA6LZt-_BdKAxqkPg8fBj_RTvrilsVZIqzIDxGHhbk2_C7wUshQsLRWqml_CVo62pvBRfRh0C52TLbRE1suMjK6H6ZojQvkY30DXYp3O59dUVNTY1iKsldD6TS_Urb4otnNsa78p_m6EY1iMuLsDWaykXCh5c-8fNwWQ9EE7p9ZLRoCZTKOxXYIW74tfGpMR_2B55XKy3OR0lVlZZd3_QysujNZ_RxWacg6AWcoy3qjtlJNnPLFb7Usz2O_NHa8MqlxeN8G6xkcvh61k4bNaEk1oQu3xTu2sALd2Yfau3DmauWe-r6B2p4L3m0SzCEIowO54ExWTatwA1ugg4DyL_MUxL8V7JwZ_55Vxqp_8cQoZuKHib6FK58jkpLjFv9zWklJp6MixfVqQE0V6belcSg4TA-BlfyidRv2ED_zWmwcPzcGDBBXXQ3e7e6BfTOj68UqzPAeHySFAJVNuv3TyZ810wNkDpJfFaJDJ3y56jnAaWwN4oegMbKPbEWV73RgKjD89b8xnFfaNr6vDaYbfvh-o6nlCK2ROgVfxTasKgXHzRCHyloyR9nkBrcotJ1RQcmD71XFEVP71fvR9BBIArjJ_eJ0KZbD-r6TILqkac-4vT-HKCV-r69Orqo_Y1uAWX8Rm1NgYMBA0tvvlb92tXtIwSL_L8YmELUExqvptIuDZsw6h6TC8fEv3lDsnLf2GFa5pxXsvzCPWQhDgRnobNpxajfWyhRCRIMcLu256RP-8kb33uX6qXcu66cw-PtHiDnc8XSFc5qmSuS9fW1oaUCC4yRNN-cAXOG8jwqe5QUlEWrznJuMunwZq-78UdcnjqqCB_M1zxv5tSKBHnQ6lsQBiycog9yvfqer9PG_abJyWQIx66KDDeEhI-ISk620DBoA0PwojuJPZLPStGetkmkdpiRjBlTIzu1TZkzrbxjmhyqXcMTvESQ3WpdlWUX_Dh-ps5lcEoObnRMqzW6zSAXyiNWXXDV59HuhIqhzRfWNh1Xmeo95RU6DaozYa83yK8LA8SCi8L0FFNsUDYD4rKxgdO605VpPx0o_eg3WkozDcBr4HOUMGpUC54PUtB9jzsMUYh4aOtmnEJBU3vUcHViK0UDBbHXRQ04vvIg2vqAh0f7rZmzXp_PslGT20ML7FP1UkSflZVf0wskfw0ECl-_EIdoHk1jt7G2SyiLxrOMtvFqHOXc3NiyRf-ye6K0uL1TX5ngn3p0S2KVoEiJC7VuhOmvl4ezNPuZQriOjie9PjPvqKwnhMjWqQZI3bmnkOpfufQdAQ6abkcfLfMB_bbu844l4znF3F5kA1nSkbQ7cP_MRhnhxPh0uti7yFv6MZdb0wpbWwRhD6_2o5Xjz23ikFCiJeHGEpLSSPMpJyDIx2MB0vuCi8vHShZch6ujnX5eBLhyZWi7iU9kOkWwc5Upqww3Jp9bZCvMEO8_dSD8cpZWRtkuGSUNqdXv79i84RNDEtSj8S7sDGxepUEZ3TwycBzldJB9LjORWLuuWoP-bf_za67AWekrQpHgfjS12wcIAEpLvGkP-JoCKi0j7EAAdmVTPa2KDcb87BuqQJX1HPgxFZCkeNOmqsCrJjjMk33_lRoOf0zlLNgIVD4J6Sik7f-9OM3JqWQWjWk4_-BXsOi3RLwjDVXiHGYdQ-lU17ox1a_R7DIytTAR38WyxEIax4T9GgdFvU9uOYcdwd4hTZabaEJ7XNwMW0h5CkjSkut2ODLw4GszD885RS670oRbd9RPhESPXmndWQK3XlFif0T-Xij2yTDuyIRlIc8LP29UDzwF0qznb71O9y_eVArv60Bh7nOZKw2kUEHxU_t7zoY-1FTgY5qLDuAlWvVmZuHS0KZ2gBxpUIS0NfofncCCnX89v9kkg4Tp0bjK_nMf-dBPUrjUbBhU7SXlkH0Oz6qwibSC-sSMnfEPLNItk7bfFgMloTmepSj1cMWsxFhAtBCSjillZfm9hY4rp-E8YrugQBz8gjdrSB8h6zmwiMd7B0fP9Pzuws5djrBrzVjLp-OAs8Axq8OslXLjuEu-mv712YEP_jZklU4AFL2lVYEQzcfDIEu5UCvh6CHMhrqtZ6ghnUFpBHAGBJD8seLVZzMYksqtXQn7Jc6sAN5QwK0biu0R3kks6cc0e9ZKvSxvjf5y7FIJXyPU6kJwtSij15WZYmq9YnpC6usnQa4_DIl3E2oUmI9fTWTWIcY8OEJqTaA_br2uaTgMUKaE0fIRrZ0HGJhqBBBH2Rxdb3KxDoZL27e8aH5EwqVJDhrI0haJM3lp4eYL140Gmi3BAOL4vyzOmS1K6zYKnEq1P3qnElXCEJHD9XvbNZKsdXsXmGBVOd63OxahlHQbnoBcIkbVP-Ti3xLvL2Nl5gbnQ_zIWSvtw12FHkNp0wdEZzK57igaJ85TS7OHIcRs6Nu_0v16VuxOzaewycOAMBsZmsfu1ieJfO3TDc4u3xjOArygb4dK4ek8JBGqJ9GVmoMU3e47kK3BB33KHoWMh1SKCIEnvL5QDyjDNoctZrECr2IU7u3IVnzvo3ld3NNnsDNtGckqoY7Gq_U8gv--VAjN9365J9XBboCrcWRQUW2jpq0Xgn6SmRcl5YSo9k2E9iT2fP94uQqpTusCtqs6hL9nRe4S5-qKleTMEcSm8sfwx8FhCM1_dxMrK0CgRoSiU4py_n3Y8amVvcGRheQhhBcYZn9z6XZi9Drl8CCRJ98pYzazc1pBhwiy0NWSMfvFa4oPh-jMAisnuDTTnsCSFMX-xY6z3GZkwPokfKI_3o8wcKKoLKQoKrjLEW4m1rUNuoG407kKHu6kcGFlt3OiGHMQi7O3Sr8Vb056IV1iqkWcf09ZVTcXUhmVuBFPHDxUzpUOVF9Cw_qQtF0Uhvwqon89JUfej9W3-z-96rfXDGc_5TsEJ4f-sHQcz1bnSCpb9PKod2NZW3fRdw5apkil5IHCyQPZehivYBnDXC2V3S_IirB8c3QiwGkwp8qyQ_MLctV0Gg3ffVyjBvXZEstbTESiO2caqU45YI_ya0BJNWKn2i-3DTlgXOdnmAaUDGIbVuZaKQNhUbEXNPiJsPW26APmor1vjtNrq-WVjlD9srf6oQ9Ms-nssofz151JHi_RwfaFijMRu1sQUdxLQHil7AMHtgqxCZd4iXUXXTJ1SW73WBeXuP5CTqgLl9LPudAEQzHKSHFO9EZ4qDNls9lZbhmWCDzkG5v5XTcSbJ_bQHgNrivouOJ2zmz4kH5wuGY1M1SoutKZkI__dncr6tQZ6QMvKauTGa9_2s-2F_ZbGKdyXa2M7700sipRRepIIlSXMNk737HYiSYMKLwlaV7JemsUhTSPlSkqa-uFTEMRUkzl-Iqo1X2zK8PW85LTeBykQqi2zJNIakK1jGz8uB66_EF8D4KOH7LrTJZzKCCduOvOk9HaoUwCShb48NLucovZr73rg9GSSWlvMT_5jTE_ORpyebthON5mOz-lkSkKwNIL3LtR1QnHGvVISp4emV5z5KL7wrVrz_Azzc3txM_-m_2OmcpIt8LitQ7ZF8geUaebtwnREPohapwgrTjhHE795SSP7qQuRbdE82PgqM63yjCGqXKhBL_Dl8tUR9C1eAXKURCjnJ4aWUEQFxMaQD7uHOSOIusTaPl_c3z_FplT9fH2k5eUSZKOcptP9_JXOIEzqZaTwOFVS15gQInOCG9UFj0AxhPlsnM8h0ly_rvcVFU7ELDQldb0bqlkWUb10TsiSW7IXVcPgYcz-8oq9orxG7tFPUQrP-RRMGBnXzgjcETm4yf0nrFiAz_7uL4WQ-EaoJiXKeMN9QxaAU2teA9x9TUB96BP8eEMQtCIka-sI9ZeeNSxyjI4sD5GJSTl9FLQEi7BdEudXdSp6wMAkJKzUzkrEjL_-q2GJkrS18qDLrNskihdQnEuMLltCfI_Fm3OCezwWN0Qz1L8Q0oAOs9uBS2mejQcQImzxxux9D9alXVHOk4LW8DgVq63cuWqkMJ2k4EYzlOHUUudRyi6xUPd34NwpHZkkD89P1sc1Ba97Y3SU9CVoqe6Ei-NUqh2Ozh1Rkqq4kE6bJmVvkZxUGS7jUsikUm3wgGGvqbAumTGYwq3oeouwD6a-MZ57YPanA4xrPHdOcJXBtkbQpCAA4S5ORztETvhK3J5SC6MWR6MpxXPtSibiSo7_7WxL2_O5b4D13NZQmA_wC-fN68pe1FH-S2qLQrvWC3uMndjOwdYwgip5IUkCg4Bmi9mtzKc_c-XLF0HvxCCMddwln3r10DzXRQDtIYpLXSNyP_vokU1lEdpD89bXLUQxdT_WLT5a1JSfdN8bgESlKeO06RoW6ssuX4drLtN-Od8-9FjNDDfUVe3cit-b64Ov54AabfqSRPy-bBnAzYXapdBCH-tNzwhE9IXoTfZOBkDMb_UZ9Nfm2cIVbY_3n7NW8D6yGVNbzuVzA3fbOh-5jukuZVnOCBZ_4YbbskCkLbPTD8rhU8O-WUlVkrSeMD54lYpe1A_aLkw4D8m8JMPKKcqOnsLKP8ICyBarh8XJ2CSkO6juj4It2v3jgfvTHVuGHGVhaHJmfzDqzTknjDaEosa")}`;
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
                        bar.style.display = paged ? 'flex' : 'none';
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
