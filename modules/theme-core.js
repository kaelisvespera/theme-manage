import { T as __xT } from "./textTable.js?v=2.8.16";
import { checkName, checkTarget, indexCatalog } from "./theme-safety.js?v=2.8.16";
export const DEFAULT_THEME_PROPS = {
    main_text_color: 'rgba(255, 255, 255, 1)',
    italics_text_color: 'rgba(255, 255, 255, 1)',
    underline_text_color: 'rgba(255, 255, 255, 1)',
    quote_text_color: 'rgba(255, 255, 255, 1)',
    blur_tint_color: 'rgba(0, 0, 0, 0.6)',
    chat_tint_color: 'rgba(0, 0, 0, 0.4)',
    user_mes_blur_tint_color: 'rgba(0, 0, 0, 0.4)',
    bot_mes_blur_tint_color: 'rgba(0, 0, 0, 0.4)',
    shadow_color: 'rgba(0, 0, 0, 0.8)',
    border_color: 'rgba(255, 255, 255, 0.1)',
    blur_strength: 10,
    shadow_width: 2,
    font_scale: 1,
    chat_width: 50,
    custom_css: ''
};
export const THEME_COLOR_KEYS = [
    { key: 'main_text_color', pickerId: '#main-text-color-picker', cssVar: '--SmartThemeBodyColor' },
    { key: 'italics_text_color', pickerId: '#italics-color-picker', cssVar: '--SmartThemeEmColor' },
    { key: 'underline_text_color', pickerId: '#underline-color-picker', cssVar: '--SmartThemeUnderlineColor' },
    { key: 'quote_text_color', pickerId: '#quote-color-picker', cssVar: '--SmartThemeQuoteColor' },
    { key: 'blur_tint_color', pickerId: '#blur-tint-color-picker', cssVar: '--SmartThemeBlurTintColor' },
    { key: 'chat_tint_color', pickerId: '#chat-tint-color-picker', cssVar: '--SmartThemeChatTintColor' },
    { key: 'user_mes_blur_tint_color', pickerId: '#user-mes-blur-tint-color-picker', cssVar: '--SmartThemeUserMesBlurTintColor' },
    { key: 'bot_mes_blur_tint_color', pickerId: '#bot-mes-blur-tint-color-picker', cssVar: '--SmartThemeBotMesBlurTintColor' },
    { key: 'shadow_color', pickerId: '#shadow-color-picker', cssVar: '--SmartThemeShadowColor' },
    { key: 'border_color', pickerId: '#border-color-picker', cssVar: '--SmartThemeBorderColor' }
];
export function normalizeThemeObject(t, fallbackName = '') {
    if (!t || typeof t !== 'object')
        t = {};
    const name = String(t.name || t.value || fallbackName || '');
    const normalized = { ...DEFAULT_THEME_PROPS, ...t, name, value: name };
    normalized.custom_css = (typeof t.custom_css === 'string') ? t.custom_css : '';
    return normalized;
}
export function getSolidRgbFromCssVar(varName) {
    try {
        let val = (getComputedStyle(document.documentElement).getPropertyValue(varName) ||
            getComputedStyle(document.body).getPropertyValue(varName) || '').trim();
        if (!val)
            return null;
        const match = val.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
        if (match) {
            return { r: parseInt(match[1]), g: parseInt(match[2]), b: parseInt(match[3]), str: `rgb(${match[1]}, ${match[2]}, ${match[3]})` };
        }
        if (val.startsWith('#')) {
            let hex = val.slice(1);
            if (hex.length === 3) {
                hex = hex.split('').map(c => c + c).join('');
            }
            if (hex.length >= 6) {
                const r = parseInt(hex.slice(0, 2), 16);
                const g = parseInt(hex.slice(2, 4), 16);
                const b = parseInt(hex.slice(4, 6), 16);
                if (!isNaN(r) && !isNaN(g) && !isNaN(b)) {
                    return { r, g, b, str: `rgb(${r}, ${g}, ${b})` };
                }
            }
        }
        return null;
    }
    catch (e) {
        return null;
    }
}
export function getAdaptivePopoverBg() {
    const candidateVars = [
        '--SmartThemeBlurTintColor',
        '--SmartThemeBotMesBlurTintColor',
        '--SmartThemeUserMesBlurTintColor',
        '--SmartThemeChatTintColor'
    ];
    for (const v of candidateVars) {
        const parsed = getSolidRgbFromCssVar(v);
        if (parsed) {
            if (parsed.r + parsed.g + parsed.b < 30) {
                return `rgb(${parsed.r + 32}, ${parsed.g + 34}, ${parsed.b + 42})`;
            }
            return parsed.str;
        }
    }
    return '#24262e';
}
let _powerUserModule = null;
let nativePowerUserPromise;
function loadNativePowerUserModule() {
    return nativePowerUserPromise ??= import("/scripts/power-user.js")
        .catch(() => import("../../../../power-user.js"))
        .then(module => _powerUserModule = module)
        .catch(err => {
        console.warn(__xT("hJCry_zKaPkeiwqpJclswujhNozxD1-KkFzVLkPORoGs12y04oXb6rAvJlzQ9rvGv6RNUMXi3nRuxtEcg2aqBg6gUlvWAZ0DQi-aqb"), err);
        return null;
    });
}
export async function hasNativeContextThemeSync() {
    return typeof (await loadNativePowerUserModule())?.applyGlobalTheme === 'function';
}
export function initNativeThemeBindingRepair({ originalSelect, getContext, readThemes }) {
    let pendingCatalog;
    const activeContext = () => {
        const ctx = getContext();
        const pu = _powerUserModule?.power_user;
        if (!pu?.theme_bindings || typeof ctx.saveSettingsDebounced !== 'function')
            return null;
        const group = ctx.groupId;
        const entity = group || ctx.characters?.[ctx.characterId]?.avatar;
        const id = ctx.getCurrentChatId?.();
        return {
            ctx, pu, entity, group, id,
            chat: id && typeof ctx.saveMetadata === 'function' ? ctx.chatMetadata : null,
            bindings: entity ? (group ? pu.theme_bindings.groups : pu.theme_bindings.characters) : null,
        };
    };
    const hasName = name => typeof name === 'string' && name.length > 0;
    const names = s => [s.chat?.theme, s.bindings?.[s.entity], s.pu.theme_fallback];
    const nativeNames = () => new Set(Array.from(originalSelect.options, o => o.value).filter(hasName));
    return async function repairNativeThemeBindings(reapply = false) {
        try {
            const start = activeContext();
            const options = nativeNames();
            if (!start || !options.size || !names(start).some(n => hasName(n) && !options.has(n)))
                return false;
            pendingCatalog ??= Promise.resolve().then(readThemes).finally(() => { pendingCatalog = null; });
            const catalog = await pendingCatalog;
            if (!Array.isArray(catalog) || !catalog.length || !catalog.every(t => hasName(t?.name)))
                return false;
            const current = activeContext();
            if (!current || current.chat !== start.chat || current.id !== start.id ||
                current.entity !== start.entity || current.group !== start.group)
                return false;
            const available = nativeNames();
            const stored = new Set(catalog.map(t => t.name));
            const missing = n => hasName(n) && !stored.has(n) && !available.has(n);
            const usable = n => available.has(n) && stored.has(n);
            const fallback = [current.pu.theme, ...available].find(usable);
            if (!fallback)
                return false;
            const [chatTheme, entityTheme, globalTheme] = names(current);
            const clearChat = missing(chatTheme);
            const clearEntity = missing(entityTheme);
            const repairDefault = missing(globalTheme) || (!hasName(globalTheme) &&
                (clearChat || clearEntity) && [chatTheme, entityTheme].every(n => !hasName(n) || missing(n)));
            if (!clearChat && !clearEntity && !repairDefault)
                return false;
            if (clearChat)
                delete current.chat.theme;
            if (clearEntity)
                delete current.bindings[current.entity];
            if (repairDefault)
                current.pu.theme_fallback = fallback;
            if (clearEntity || repairDefault)
                current.ctx.saveSettingsDebounced();
            if (clearChat) {
                void Promise.resolve(current.ctx.saveMetadata()).catch(error => {
                    if (!Object.hasOwn(current.chat, 'theme'))
                        current.chat.theme = chatTheme;
                    console.warn(__xT("001_OCILPEG6X9J5CFda7lwsAO2ZuIL5T4jKB8YxcIB28WSHNLZWfPCp1MMCQOssY_Dy-Ch_"), error);
                });
            }
            if (reapply && usable(current.pu.theme_fallback))
                _powerUserModule.applyGlobalTheme(current.pu.theme_fallback);
            return true;
        }
        catch (error) {
            console.warn(__xT("001_OCILPEG6X9J5CFda7lwsAO2ZuIL5T4jKB8YxcIFyYhWzYR5lLN9VxIG7ZOzL73oeY1h_"), error);
            return false;
        }
    };
}
export function getPowerUser() {
    let pu = null;
    if (_powerUserModule?.power_user)
        return _powerUserModule.power_user;
    if (typeof power_user !== 'undefined' && power_user)
        pu = power_user;
    else if (typeof window !== 'undefined' && window.power_user)
        pu = window.power_user;
    else if (typeof SillyTavern !== 'undefined' && SillyTavern.getContext) {
        try {
            const ctx = SillyTavern.getContext();
            if (ctx) {
                pu = ctx.powerUserSettings || ctx.power_user || null;
            }
        }
        catch (e) { }
    }
    return pu;
}
export function initThemeCore(options) {
    const { getRequestHeaders, originalSelect, recordThemeMtime, allParsedThemesMap = new Map(), getThemeBackgroundBindings = () => ({}), applyBackgroundDirectly = () => { }, updateActiveState = () => { }, getAllThemeObjects = () => [], onFilesChanged = () => { }, onObserverSuspendChange = () => { } } = options;
    let busy = false;
    async function exclusive(task) {
        if (busy)
            throw new Error(__xT("R481qBpjoIYPYLGAF7vsadr8_9SIHbrgvl7EYBOQ"));
        busy = true;
        try {
            return await task();
        }
        finally {
            busy = false;
        }
    }
    const allThemeObjectsMap = new Map();
    const stKnownThemes = new Set(Array.from(originalSelect?.options || []).map(opt => opt.value));
    let _themesCache = null;
    let _themesCacheTime = 0;
    const CACHE_TTL = 5000;
    let _cachedValidThemeNames = null;
    let _isSwitchingTheme = false;
    async function apiRequest(endpoint, method = 'POST', body = {}, suppressToast = false) {
        try {
            const headers = new Headers(getRequestHeaders?.() || {});
            if (!headers.has('Content-Type'))
                headers.set('Content-Type', 'application/json');
            const fetchOptions = { method, headers, body: JSON.stringify(body) };
            const response = await fetch(`/api/${endpoint}`, fetchOptions);
            const responseText = await response.text();
            if (!response.ok) {
                throw new Error(responseText || `HTTP error! status: ${response.status}`);
            }
            const data = responseText.trim().toUpperCase() === 'OK' ? { status: 'OK' } : (responseText ? JSON.parse(responseText) : {});
            if (data === false || data == null || data?.error || data?.ok === false || data?.success === false
                || ['error', 'failed', 'failure'].includes(String(data?.status).toLowerCase())) {
                throw new Error(data?.error || data?.message || __xT("Rl53ktDkRvcDAh0vUW-oXa"));
            }
            return data;
        }
        catch (error) {
            console.error(`API request to /api/${endpoint} failed:`, error);
            if (!suppressToast && typeof toastr !== 'undefined') {
                toastr.error(`${__xT("RKZ46TtyMQ9brjX6XrmeKy0t")}${error.message}`);
            }
            throw error;
        }
    }
    async function getAllThemesFromAPI() {
        const { themes } = await apiRequest('settings/get', 'POST', {});
        indexCatalog(themes);
        return themes;
    }
    let generation = 0;
    async function getCachedThemes(fresh) {
        if (!fresh && _themesCache && (Date.now() - _themesCacheTime) < CACHE_TTL)
            return _themesCache;
        const ticket = ++generation;
        const list = fresh || await getAllThemesFromAPI();
        if (ticket !== generation)
            return _themesCache;
        if (!list.length && !fresh && allThemeObjectsMap.size)
            throw new Error(__xT("6CjDhpq6q6B-8_hm6sUXWp"));
        _themesCache = list.map(t => normalizeThemeObject(t));
        _themesCacheTime = Date.now();
        invalidateValidThemeNamesCache();
        return _themesCache;
    }
    function invalidateThemesCache() {
        generation++;
        _themesCache = null;
        _themesCacheTime = 0;
        invalidateValidThemeNamesCache();
    }
    function invalidateValidThemeNamesCache() {
        _cachedValidThemeNames = null;
    }
    function findThemeObject(themeName) {
        return allThemeObjectsMap.get(themeName) || allParsedThemesMap.get(themeName)?.data || null;
    }
    function captureCurrentThemeSnapshot(themeName) {
        const pu = getPowerUser();
        const rawName = String(themeName || pu?.theme || originalSelect?.value || '');
        const currentObj = findThemeObject(rawName) || {};
        let currentCss = null;
        const maxTextarea = document.querySelector('.maximized_textarea[data-for="customCSS"]');
        if (maxTextarea && (maxTextarea.dataset?.for === 'customCSS' || maxTextarea.getAttribute('data-for') === 'customCSS')) {
            if (typeof maxTextarea.value === 'string') {
                const val = maxTextarea.value;
                if (val.trim().length > 0) {
                    currentCss = val;
                }
                else if (document.activeElement === maxTextarea) {
                    currentCss = '';
                }
                if (currentCss !== null) {
                    const origArea = document.querySelector('#customCSS');
                    if (origArea && origArea.value !== currentCss) {
                        origArea.value = currentCss;
                        try {
                            origArea.dispatchEvent(new Event('input', { bubbles: true }));
                        }
                        catch (e) { }
                    }
                }
            }
        }
        if (currentCss === null) {
            const editorEl = document.querySelector('#customCSS') || document.querySelector('#style_custom_content');
            if (editorEl) {
                let editorVal = null;
                if (editorEl.CodeMirror && typeof editorEl.CodeMirror.getValue === 'function') {
                    editorVal = editorEl.CodeMirror.getValue();
                }
                else if (window.jQuery && $(editorEl).data('codemirror')) {
                    const cm = $(editorEl).data('codemirror');
                    if (cm && typeof cm.getValue === 'function')
                        editorVal = cm.getValue();
                }
                else if (typeof editorEl.value === 'string') {
                    editorVal = editorEl.value;
                }
                if (typeof editorVal === 'string') {
                    if (editorVal.trim().length > 0) {
                        currentCss = editorVal;
                    }
                    else {
                        const activeStyle = document.getElementById('custom-style');
                        if (document.activeElement === editorEl || !pu?.custom_css || !activeStyle?.innerHTML?.trim()) {
                            currentCss = '';
                        }
                    }
                }
            }
        }
        if (currentCss === null) {
            if (pu && typeof pu.custom_css === 'string' && pu.custom_css.trim().length > 0) {
                currentCss = pu.custom_css;
            }
            else {
                const styleTag = document.getElementById('custom-style');
                if (styleTag && typeof styleTag.innerHTML === 'string' && styleTag.innerHTML.trim().length > 0) {
                    currentCss = styleTag.innerHTML;
                }
                else if (currentObj && typeof currentObj.custom_css === 'string' && currentObj.custom_css.trim().length > 0) {
                    currentCss = currentObj.custom_css;
                }
            }
        }
        if (currentCss === null)
            currentCss = '';
        if (currentCss) {
            const origArea = document.querySelector('#customCSS');
            if (origArea && origArea.value !== currentCss) {
                origArea.value = currentCss;
            }
            const styleTag = document.getElementById('custom-style');
            if (styleTag && styleTag.innerHTML !== currentCss) {
                styleTag.innerHTML = currentCss;
            }
        }
        const extractNum = (sliderId, counterId, puProp, minVal, maxVal, defaultVal) => {
            let val = null;
            const slider = sliderId ? document.querySelector(sliderId) : null;
            const counter = counterId ? document.querySelector(counterId) : null;
            if (counter && counter.value !== '' && !isNaN(Number(counter.value))) {
                const cVal = Number(counter.value);
                if (document.activeElement === counter || !slider || slider.value === '' || isNaN(Number(slider.value)) || cVal !== Number(slider.value)) {
                    val = cVal;
                }
            }
            if (val === null && slider && slider.value !== '' && !isNaN(Number(slider.value))) {
                val = Number(slider.value);
            }
            else if (val === null && counter && counter.value !== '' && !isNaN(Number(counter.value))) {
                val = Number(counter.value);
            }
            else if (val === null && pu && pu[puProp] !== undefined && pu[puProp] !== null && pu[puProp] !== '' && !isNaN(Number(pu[puProp]))) {
                val = Number(pu[puProp]);
            }
            else if (val === null && currentObj && currentObj[puProp] !== undefined && currentObj[puProp] !== null && currentObj[puProp] !== '' && !isNaN(Number(currentObj[puProp]))) {
                val = Number(currentObj[puProp]);
            }
            if (val !== null && !isNaN(val)) {
                if (minVal !== undefined && val < minVal)
                    val = minVal;
                if (maxVal !== undefined && val > maxVal)
                    val = maxVal;
                if (slider && Number(slider.value) !== val)
                    slider.value = val;
                if (counter && Number(counter.value) !== val)
                    counter.value = val;
                return val;
            }
            return defaultVal;
        };
        const finalChatWidth = extractNum('#chat_width_slider', '#chat_width_slider_counter', 'chat_width', 10, 100, DEFAULT_THEME_PROPS.chat_width);
        const finalFontScale = extractNum('#font_scale', '#font_scale_counter', 'font_scale', 0.1, 5, DEFAULT_THEME_PROPS.font_scale);
        const finalBlur = extractNum('#blur_strength', '#blur_strength_counter', 'blur_strength', 0, 100, DEFAULT_THEME_PROPS.blur_strength);
        const finalShadow = extractNum('#shadow_width', '#shadow_width_counter', 'shadow_width', 0, 50, DEFAULT_THEME_PROPS.shadow_width);
        if (pu) {
            pu.chat_width = finalChatWidth;
            pu.font_scale = finalFontScale;
            pu.blur_strength = finalBlur;
            pu.shadow_width = finalShadow;
            pu.custom_css = currentCss;
        }
        const getColorVal = (pickerId, puProp, cssVar) => {
            const picker = document.querySelector(pickerId);
            if (picker) {
                if (typeof picker.rgba === 'string' && picker.rgba.trim()) {
                    const pickerColor = picker.rgba.trim();
                    if (pu)
                        pu[puProp] = pickerColor;
                    return pickerColor;
                }
                if (typeof picker.value === 'string' && picker.value.trim()) {
                    const pickerColor = picker.value.trim();
                    if (pu)
                        pu[puProp] = pickerColor;
                    return pickerColor;
                }
            }
            if (cssVar) {
                try {
                    const cssVal = (document.documentElement.style.getPropertyValue(cssVar) ||
                        (typeof getComputedStyle === 'function' ? getComputedStyle(document.documentElement).getPropertyValue(cssVar) : '')).trim();
                    if (cssVal) {
                        if (pu)
                            pu[puProp] = cssVal;
                        return cssVal;
                    }
                }
                catch (e) { }
            }
            if (pu && typeof pu[puProp] === 'string' && pu[puProp].trim()) {
                return pu[puProp].trim();
            }
            if (currentObj && typeof currentObj[puProp] === 'string' && currentObj[puProp].trim()) {
                return currentObj[puProp].trim();
            }
            if (picker) {
                const attrCol = picker.getAttribute('color');
                if (attrCol && typeof attrCol === 'string' && attrCol.trim()) {
                    if (pu)
                        pu[puProp] = attrCol.trim();
                    return attrCol.trim();
                }
            }
            return DEFAULT_THEME_PROPS[puProp];
        };
        const snapshot = normalizeThemeObject({
            ...currentObj,
            ..._powerUserModule?.getThemeObject?.(rawName),
            name: rawName,
            value: rawName,
            custom_css: currentCss || '',
            main_text_color: getColorVal('#main-text-color-picker', 'main_text_color', '--SmartThemeBodyColor'),
            italics_text_color: getColorVal('#italics-color-picker', 'italics_text_color', '--SmartThemeEmColor'),
            underline_text_color: getColorVal('#underline-color-picker', 'underline_text_color', '--SmartThemeUnderlineColor'),
            quote_text_color: getColorVal('#quote-color-picker', 'quote_text_color', '--SmartThemeQuoteColor'),
            blur_tint_color: getColorVal('#blur-tint-color-picker', 'blur_tint_color', '--SmartThemeBlurTintColor'),
            chat_tint_color: getColorVal('#chat-tint-color-picker', 'chat_tint_color', '--SmartThemeChatTintColor'),
            user_mes_blur_tint_color: getColorVal('#user-mes-blur-tint-color-picker', 'user_mes_blur_tint_color', '--SmartThemeUserMesBlurTintColor'),
            bot_mes_blur_tint_color: getColorVal('#bot-mes-blur-tint-color-picker', 'bot_mes_blur_tint_color', '--SmartThemeBotMesBlurTintColor'),
            shadow_color: getColorVal('#shadow-color-picker', 'shadow_color', '--SmartThemeShadowColor'),
            border_color: getColorVal('#border-color-picker', 'border_color', '--SmartThemeBorderColor'),
            blur_strength: finalBlur,
            shadow_width: finalShadow,
            font_scale: finalFontScale,
            chat_width: finalChatWidth
        }, rawName);
        const extraKeys = [
            'fast_ui_mode', 'waifuMode', 'avatar_style', 'chat_display', 'toastr_position',
            'message_ttft_enabled', 'message_token_rate_enabled', 'message_cache_enabled',
            'noShadows', 'timer_enabled', 'timestamps_enabled', 'timestamp_model_icon',
            'mesIDDisplay_enabled', 'hideChatAvatars_enabled', 'message_token_count_enabled',
            'expand_message_actions', 'enableZenSliders', 'enableLabMode', 'hotswap_enabled',
            'bogus_folders', 'zoomed_avatar_magnification', 'reduced_motion', 'compact_input_area',
            'show_swipe_num_all_messages', 'click_to_edit', 'media_display'
        ];
        if (pu) {
            extraKeys.forEach(k => {
                if (pu[k] !== undefined)
                    snapshot[k] = pu[k];
            });
        }
        const checkboxKeys = ['fast_ui_mode', 'waifuMode', 'noShadows', 'timer_enabled', 'timestamps_enabled', 'reduced_motion', 'compact_input_area', 'click_to_edit', 'hotswap_enabled'];
        checkboxKeys.forEach(k => {
            const el = document.querySelector('#' + k);
            if (el && typeof el.checked === 'boolean') {
                snapshot[k] = el.checked;
                if (pu)
                    pu[k] = el.checked;
            }
        });
        const selectKeys = ['avatar_style', 'chat_display', 'toastr_position', 'media_display'];
        selectKeys.forEach(k => {
            const el = document.querySelector('#' + k);
            if (el && el.value !== undefined && el.value !== '') {
                const val = isNaN(Number(el.value)) ? el.value : Number(el.value);
                snapshot[k] = val;
                if (pu)
                    pu[k] = val;
            }
        });
        return snapshot;
    }
    async function writeTheme(payload) {
        checkName(payload.name);
        await apiRequest('themes/save', 'POST', payload, true);
        return true;
    }
    async function saveTheme(themeObject, { create = false, colors = null } = {}) {
        return exclusive(async () => {
            const disk = indexCatalog(await getAllThemesFromAPI());
            if (create && !disk.size && stKnownThemes.size)
                throw new Error(__xT("OGC-kMojNdwcTw-DDmKEHcn8AsWWl_0b"));
            const previous = checkTarget(disk, themeObject.name, !create);
            const { mtime, ...payload } = colors ? { ...previous, ...colors } : themeObject;
            const normalized = normalizeThemeObject(payload);
            await writeTheme(payload);
            const now = Date.now();
            recordThemeMtime?.(normalized.name, now);
            normalized.mtime = now;
            allThemeObjectsMap.set(normalized.name, normalized);
            const parsed = allParsedThemesMap.get(normalized.name);
            if (parsed)
                Object.assign(parsed, { mtime: now, data: normalized });
            const items = getAllThemeObjects();
            const i = items.findIndex(t => t.name === normalized.name);
            if (i < 0)
                items.push(normalized);
            else
                items[i] = normalized;
            invalidateThemesCache();
            onFilesChanged();
            return true;
        });
    }
    async function deleteTheme(name) {
        checkName(name);
        await apiRequest('themes/delete', 'POST', { name }, true);
        return true;
    }
    function triggerSelectChange(selectEl) {
        if (!selectEl)
            return;
        console.log(`[TM-TRACE] [TRIGGER-CHANGE] selectEl.value="${selectEl.value}", selectedIndex=${selectEl.selectedIndex}`);
        console.log(`${__xT("aokk7s3mCHWFg4TPJ7EsdsSoJjzd4uWTZkxDzIwRrkSnXFZrfwlH_vtVXN26VzPbwvuFGCa3oRbWU1ic1CuxHGQVHKzwB6QaDNpks0OYyuwNYI6E")}${selectEl.value}`);
        selectEl.dispatchEvent(new Event('change', { bubbles: true }));
    }
    function deduplicateSelectOptions(selectEl) {
        if (!selectEl || !selectEl.options)
            return;
        const pu = getPowerUser();
        const activeVal = pu?.theme || selectEl.value || '';
        const seen = new Map();
        const options = Array.from(selectEl.options);
        let removedCount = 0;
        onObserverSuspendChange(true);
        try {
            options.forEach(opt => {
                if (!opt.value) {
                    opt.remove();
                    removedCount++;
                    return;
                }
                if (seen.has(opt.value)) {
                    const prevOpt = seen.get(opt.value);
                    if (opt.selected || opt.value === activeVal) {
                        prevOpt.remove();
                        seen.set(opt.value, opt);
                    }
                    else {
                        opt.remove();
                    }
                    removedCount++;
                }
                else {
                    seen.set(opt.value, opt);
                }
            });
            if (activeVal && seen.has(activeVal)) {
                const targetOpt = seen.get(activeVal);
                targetOpt.selected = true;
                selectEl.value = activeVal;
                if (pu) {
                    pu.theme = activeVal;
                }
            }
        }
        finally {
            onObserverSuspendChange(false);
        }
        if (removedCount > 0) {
            console.log(`${__xT("fV0SZtAhdmj7XVoHiP__G_iDu4fE_Yw07nj0W7PWqzdoa3HbThxttVzG98UgdSukRymm2lkFj0IyT75XdQVvQusUDK-GSXNECXdISP51cT_8KZDoyK81EQWzUGvyXp")}${removedCount}${__xT("czyM9qTuA0eYAuX-U4nt6xIDLxYrvc-IE1wXOiDPncmByiaNk012u4DngheQHnYl")}${activeVal}"`);
        }
    }
    function syncStKnownThemes() {
        stKnownThemes.clear();
        for (const option of originalSelect?.options || []) {
            if (option.value)
                stKnownThemes.add(option.value);
        }
        invalidateValidThemeNamesCache();
    }
    function applyThemeDirect(themeName) {
        if (!themeName)
            return false;
        console.log(`[TM-TRACE] [APPLY-DIRECT-START] themeName="${themeName}", pu.theme="${getPowerUser()?.theme}", select.value="${originalSelect?.value}"`);
        console.log(`${__xT("dQwyeRuBGSf5Auq-J4nD6xQDLyYjvZeI_80nB7sSzjy-_p98bka2u4DngheQHnYl")}${themeName}"`);
        if (!originalSelect || !stKnownThemes.has(themeName)) {
            onFilesChanged();
            toastr.info(__xT("R481qT9EWxyUQv5vfAo5z762hHQ1qb3a5EpeYnFO"));
            return false;
        }
        _isSwitchingTheme = true;
        try {
            const select = originalSelect;
            const cleanTheme = normalizeThemeObject(findThemeObject(themeName) || { name: themeName }, themeName);
            const previous = select.value;
            select.value = themeName;
            if (select.value !== themeName) {
                select.value = previous;
                syncStKnownThemes();
                return false;
            }
            const pu = getPowerUser();
            if (pu) {
                pu.theme = cleanTheme.name;
            }
            triggerSelectChange(select);
            const customCss = cleanTheme.custom_css;
            const editorEl = document.querySelector('#customCSS, #style_custom_content, #custom_style');
            let customStyleTag = document.getElementById('custom-style');
            if (!customStyleTag) {
                customStyleTag = document.createElement('style');
                customStyleTag.id = 'custom-style';
                document.head.appendChild(customStyleTag);
            }
            if (pu)
                pu.custom_css = customCss;
            if (editorEl && editorEl.value !== customCss) {
                editorEl.value = customCss;
                if (editorEl.CodeMirror && typeof editorEl.CodeMirror.setValue === 'function') {
                    editorEl.CodeMirror.setValue(customCss);
                }
                else if (typeof $ !== 'undefined' && $(editorEl).data('codemirror')) {
                    const cm = $(editorEl).data('codemirror');
                    if (cm && typeof cm.setValue === 'function')
                        cm.setValue(customCss);
                }
            }
            if (customStyleTag) {
                if (customStyleTag.textContent !== customCss)
                    customStyleTag.textContent = customCss;
            }
            if (cleanTheme.fast_ui_mode !== undefined) {
                const fastUi = Boolean(cleanTheme.fast_ui_mode);
                if (pu)
                    pu.fast_ui_mode = fastUi;
                const fastUiEl = document.querySelector('#fast_ui_mode');
                if (fastUiEl)
                    fastUiEl.checked = fastUi;
                if (fastUi)
                    document.body.classList.add('fast-ui');
                else
                    document.body.classList.remove('fast-ui');
            }
            if (cleanTheme.waifuMode !== undefined) {
                const waifu = Boolean(cleanTheme.waifuMode);
                if (pu)
                    pu.waifuMode = waifu;
                const waifuEl = document.querySelector('#waifuMode');
                if (waifuEl)
                    waifuEl.checked = waifu;
                if (waifu)
                    document.body.classList.add('waifuMode');
                else
                    document.body.classList.remove('waifuMode');
            }
            if (cleanTheme.noShadows !== undefined) {
                const noShadows = Boolean(cleanTheme.noShadows);
                if (pu)
                    pu.noShadows = noShadows;
                const noShadowsEl = document.querySelector('#noShadows');
                if (noShadowsEl)
                    noShadowsEl.checked = noShadows;
                if (noShadows)
                    document.body.classList.add('noShadows');
                else
                    document.body.classList.remove('noShadows');
            }
            if (cleanTheme.reduced_motion !== undefined) {
                const redMotion = Boolean(cleanTheme.reduced_motion);
                if (pu)
                    pu.reduced_motion = redMotion;
                const redMotionEl = document.querySelector('#reduced_motion');
                if (redMotionEl)
                    redMotionEl.checked = redMotion;
                if (redMotion)
                    document.body.classList.add('reduced-motion');
                else
                    document.body.classList.remove('reduced-motion');
            }
            if (cleanTheme.compact_input_area !== undefined) {
                const compactInput = Boolean(cleanTheme.compact_input_area);
                if (pu)
                    pu.compact_input_area = compactInput;
                const compactInputEl = document.querySelector('#compact_input_area');
                if (compactInputEl)
                    compactInputEl.checked = compactInput;
                if (compactInput)
                    document.body.classList.add('compact-input');
                else
                    document.body.classList.remove('compact-input');
            }
            const extraKeys = [
                'avatar_style', 'chat_display', 'toastr_position',
                'timer_enabled', 'timestamps_enabled', 'timestamp_model_icon',
                'mesIDDisplay_enabled', 'hideChatAvatars_enabled', 'message_token_count_enabled',
                'expand_message_actions', 'enableZenSliders', 'enableLabMode', 'hotswap_enabled',
                'bogus_folders', 'zoomed_avatar_magnification', 'show_swipe_num_all_messages',
                'click_to_edit', 'media_display'
            ];
            if (pu) {
                extraKeys.forEach(k => {
                    if (cleanTheme[k] !== undefined) {
                        pu[k] = cleanTheme[k];
                    }
                });
            }
            THEME_COLOR_KEYS.forEach(({ key, pickerId, cssVar }) => {
                const col = cleanTheme[key] || DEFAULT_THEME_PROPS[key];
                if (col) {
                    if (pu)
                        pu[key] = col;
                    try {
                        document.documentElement.style.setProperty(cssVar, col);
                    }
                    catch (e) { }
                    const picker = document.querySelector(pickerId);
                    if (picker) {
                        try {
                            picker.setAttribute('color', col);
                            if ('rgba' in picker)
                                picker.rgba = col;
                        }
                        catch (e) { }
                    }
                    if (key === 'main_text_color' && typeof col === 'string' && col.includes('(')) {
                        try {
                            const parts = col.split('(')[1].split(')')[0].split(',');
                            if (parts.length >= 4) {
                                document.documentElement.style.setProperty('--SmartThemeCheckboxBgColorR', parts[0].trim());
                                document.documentElement.style.setProperty('--SmartThemeCheckboxBgColorG', parts[1].trim());
                                document.documentElement.style.setProperty('--SmartThemeCheckboxBgColorB', parts[2].trim());
                                document.documentElement.style.setProperty('--SmartThemeCheckboxBgColorA', parts[3].trim());
                            }
                        }
                        catch (e) { }
                    }
                    if (key === 'blur_tint_color') {
                        try {
                            const metaThemeColor = document.querySelector('meta[name=theme-color]');
                            if (metaThemeColor)
                                metaThemeColor.setAttribute('content', col);
                        }
                        catch (e) { }
                    }
                }
            });
            if (cleanTheme.chat_width !== undefined) {
                const widthVal = Number(cleanTheme.chat_width) || 50;
                if (pu)
                    pu.chat_width = widthVal;
                document.documentElement.style.setProperty('--sheldWidth', `${widthVal}vw`);
                const slider = document.querySelector('#chat_width_slider');
                if (slider)
                    slider.value = widthVal;
                const counter = document.querySelector('#chat_width_slider_counter');
                if (counter)
                    counter.value = widthVal;
            }
            if (cleanTheme.font_scale !== undefined) {
                const fontVal = Number(cleanTheme.font_scale) || 1;
                if (pu)
                    pu.font_scale = fontVal;
                document.documentElement.style.setProperty('--sheldFontScale', `${fontVal}`);
                document.documentElement.style.setProperty('--fontScale', String(fontVal));
                const slider = document.querySelector('#font_scale');
                if (slider)
                    slider.value = fontVal;
                const counter = document.querySelector('#font_scale_counter');
                if (counter)
                    counter.value = fontVal;
            }
            if (cleanTheme.blur_strength !== undefined) {
                const parsedBlur = Number(cleanTheme.blur_strength);
                const blurVal = Number.isFinite(parsedBlur) ? Math.max(0, parsedBlur) : 10;
                if (pu)
                    pu.blur_strength = blurVal;
                document.documentElement.style.setProperty('--sheldBlur', `${blurVal}px`);
                document.documentElement.style.setProperty('--blurStrength', String(blurVal));
                const slider = document.querySelector('#blur_strength');
                if (slider)
                    slider.value = blurVal;
                const counter = document.querySelector('#blur_strength_counter');
                if (counter)
                    counter.value = blurVal;
            }
            if (cleanTheme.shadow_width !== undefined) {
                const parsedShadow = Number(cleanTheme.shadow_width);
                const shadowVal = Number.isFinite(parsedShadow) ? Math.max(0, parsedShadow) : 2;
                if (pu)
                    pu.shadow_width = shadowVal;
                document.documentElement.style.setProperty('--shadowWidth', String(shadowVal));
                const slider = document.querySelector('#shadow_width');
                if (slider)
                    slider.value = shadowVal;
                const counter = document.querySelector('#shadow_width_counter');
                if (counter)
                    counter.value = shadowVal;
            }
            try {
                const bindings = getThemeBackgroundBindings();
                const boundBg = bindings ? bindings[cleanTheme.name] : null;
                if (boundBg) {
                    applyBackgroundDirectly(boundBg);
                }
            }
            catch (e) {
                console.error(__xT("AZDfMFx-UtJIGgiBNDGCAhY3G6pDHKRVf5FYbpCXlc7qnXjDHcubgJLHnYQUpMJrEa9"), e);
            }
            updateActiveState();
            try {
                localStorage.setItem('themeManager_lastActiveTheme', cleanTheme.name);
                localStorage.setItem('themeManager_lastThemeSwitchTime', String(Date.now()));
            }
            catch (e) { }
            try {
                document.dispatchEvent(new CustomEvent('themeManager:themeChanged', {
                    detail: { themeName: cleanTheme.name, themeObj: cleanTheme }
                }));
            }
            catch (e) { }
        }
        finally {
            _isSwitchingTheme = false;
            console.log(`[TM-TRACE] [APPLY-DIRECT-DONE] themeName="${themeName}", pu.theme="${getPowerUser()?.theme}", select.value="${originalSelect?.value}"`);
        }
    }
    function getValidInstalledThemeNames() {
        if (_cachedValidThemeNames)
            return _cachedValidThemeNames;
        const names = new Set();
        if (stKnownThemes && stKnownThemes.size > 0) {
            stKnownThemes.forEach(name => { if (name)
                names.add(name); });
        }
        if (allThemeObjectsMap && allThemeObjectsMap.size > 0) {
            allThemeObjectsMap.forEach((_, name) => { if (name)
                names.add(name); });
        }
        const select = originalSelect || document.querySelector('#themes');
        if (select && select.options) {
            for (let i = 0; i < select.options.length; i++) {
                const val = select.options[i].value;
                if (val)
                    names.add(val);
            }
        }
        _cachedValidThemeNames = names;
        return names;
    }
    return {
        getPowerUser,
        exclusive,
        writeTheme,
        allThemeObjectsMap,
        stKnownThemes,
        normalizeThemeObject,
        captureCurrentThemeSnapshot,
        findThemeObject,
        saveTheme,
        deleteTheme,
        apiRequest,
        getAllThemesFromAPI,
        getCachedThemes,
        invalidateThemesCache,
        triggerSelectChange,
        deduplicateSelectOptions,
        syncStKnownThemes,
        applyThemeDirect,
        getValidInstalledThemeNames,
        invalidateValidThemeNamesCache,
        THEME_COLOR_KEYS,
        isSwitchingTheme: () => _isSwitchingTheme
    };
}
