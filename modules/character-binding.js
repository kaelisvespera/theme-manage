import { T as __xT } from "./textTable.js?v=2.8.16";
export function initCharacterBinding({ CHARACTER_THEME_BINDINGS_KEY, hasNativeLock = () => false, loadThemeTags, allParsedThemes, getAllParsedThemes, stKnownThemes, themeBackgroundBindings, applyThemeDirect, updateActiveState, applyBackgroundDirectly, escapeHtml }) {
    function getParsedThemes() {
        if (typeof getAllParsedThemes === 'function') {
            const list = getAllParsedThemes();
            if (Array.isArray(list) && list.length > 0)
                return list;
        }
        if (Array.isArray(allParsedThemes))
            return allParsedThemes;
        return [];
    }
    function getThemeForTarget(target) {
        if (!target || typeof target !== 'string')
            return null;
        if (target.startsWith('[Tag] ')) {
            const tagId = target.replace('[Tag] ', '');
            const tags = typeof loadThemeTags === 'function' ? loadThemeTags() : [];
            const tag = tags.find(t => t.id === tagId);
            if (!tag || !tag.themes || tag.themes.length === 0)
                return null;
            const pool = getParsedThemes().filter(t => tag.themes.includes(t.value));
            if (pool.length > 0) {
                return pool[Math.floor(Math.random() * pool.length)].value;
            }
        }
        else {
            const raw = String(target).trim();
            if (stKnownThemes?.has(raw) || getParsedThemes().some(t => t.value === raw))
                return raw;
        }
        return null;
    }
    function getAvatarFilename(url) {
        if (!url)
            return '';
        let cleanUrl = url.split('?')[0].split('#')[0];
        const lastSlash = cleanUrl.lastIndexOf('/');
        if (lastSlash !== -1) {
            cleanUrl = cleanUrl.substring(lastSlash + 1);
        }
        try {
            return decodeURIComponent(cleanUrl);
        }
        catch (e) {
            return cleanUrl;
        }
    }
    function applyBoundThemeForCharacter(avatarName) {
        const ctx = window.SillyTavern?.getContext?.();
        if (!avatarName || hasNativeLock() || ctx?.groupId)
            return;
        const current = ctx?.characters?.[ctx?.characterId]?.avatar;
        if (!current || getAvatarFilename(current) !== getAvatarFilename(avatarName))
            return;
        const cleanName = getAvatarFilename(avatarName);
        if (!cleanName)
            return;
        console.log(`[TM-TRACE] [CHAR-BINDING-CHECK] avatarName="${avatarName}", cleanName="${cleanName}"`);
        let bindings = {};
        try {
            bindings = JSON.parse(localStorage.getItem(CHARACTER_THEME_BINDINGS_KEY)) || {};
        }
        catch (e) {
            bindings = {};
        }
        const target = bindings[cleanName];
        if (target) {
            const themeToApply = getThemeForTarget(target);
            if (themeToApply) {
                const themeSelect = document.querySelector('#themes');
                if (themeSelect) {
                    if (themeSelect.value !== themeToApply) {
                        console.log(`${__xT("NXCUtPkAG9f8fGTk-xiP3ahPO2x1OD3OvI7Y8v0p_N16pXbS5S5-alg26J0YwejCxB25Pa")}${themeToApply}${__xT("-woVRTfURw-ywtx2")}${target})`);
                        if (applyThemeDirect(themeToApply) === false)
                            return;
                        if (typeof updateActiveState === 'function')
                            updateActiveState();
                        if (typeof toastr !== 'undefined') {
                            toastr.info(`${__xT("5wP5C0vSTmYVP9E034Qgq6auW57nGqo-sGwuLa")}${escapeHtml ? escapeHtml(themeToApply) : themeToApply}</b>`, '', { timeOut: 2000, escapeHtml: false });
                        }
                    }
                }
            }
        }
    }
    const ctx = window.SillyTavern?.getContext?.();
    if (!ctx?.eventTypes?.CHAT_CHANGED || !ctx.eventSource?.on) {
        let pending;
        const defer = event => {
            const el = event.target.closest('.character_select, .recentChat');
            if (!el)
                return;
            const avatar = el.dataset.avatar || window.SillyTavern?.getContext?.().characters?.[el.dataset.chid]?.avatar;
            clearTimeout(pending);
            pending = setTimeout(() => applyBoundThemeForCharacter(avatar), 80);
        };
        document.getElementById('right-nav-panel')?.addEventListener('click', defer);
        document.getElementById('chat')?.addEventListener('click', defer);
    }
    return {
        getThemeForTarget,
        applyBoundThemeForCharacter,
        getAvatarFilename
    };
}
