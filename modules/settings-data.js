import { T as __xT } from "./textTable.js?v=2.9.3";
import { isColorFilter } from "./theme-palette.js?v=2.9.3";
const record = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const text = x => typeof x === 'string';
const words = x => Array.isArray(x) && x.every(text);
const id = x => (text(x) && x.trim().length > 0) || Number.isSafeInteger(x);
const safeMap = x => record(x) && Object.keys(x).every(k => !(k in Object.prototype));
export function validTags(tags) {
    if (!Array.isArray(tags) || !tags.every(t => record(t) && id(t.id) && text(t.name) && t.name.trim()
        && (t.keywords === undefined || words(t.keywords)) && (t.themes === undefined || words(t.themes))
        && (t.excludedThemes === undefined || words(t.excludedThemes))
        && (t.globalKeywords === undefined || typeof t.globalKeywords === 'boolean')))
        return false;
    const byId = new Map(tags.map(t => [String(t.id), t]));
    if (byId.size !== tags.length)
        return false;
    const checked = new Set();
    for (const tag of tags) {
        const path = new Set();
        let item = tag;
        while (item && !checked.has(item)) {
            if (path.has(item))
                return false;
            path.add(item);
            if (item.parentId == null || item.parentId === '')
                break;
            if (!id(item.parentId))
                return false;
            item = byId.get(String(item.parentId));
            if (!item)
                return false;
        }
        for (const node of path)
            checked.add(node);
    }
    return true;
}
const validators = {
    themeManager_themeTags: validTags,
    themeManager_backgroundBindings: x => safeMap(x) && Object.values(x).every(text),
    themeManager_characterThemeBindings: x => safeMap(x) && Object.values(x).every(text),
    themeManager_favorites: words,
    themeManager_usageCount: x => safeMap(x) && Object.values(x).every(n => Number.isFinite(n) && n >= 0),
    theme_manager_active_tag_path: x => Array.isArray(x) && x.every(id),
    themeManager_activeTagsFilters: x => (Array.isArray(x) && x.every(id)) || text(x) || (safeMap(x) && Object.values(x).every(b => typeof b === 'boolean')),
    themeManager_themeDayNightPairs: x => Array.isArray(x)
        ? x.every(p => record(p) && (p.name == null || (text(p.name) && p.name.length <= 48)) && [p.dayTheme, p.nightTheme].every(v => v == null || text(v)) && (p.dayTheme || p.nightTheme))
        : safeMap(x) && Object.values(x).every(p => record(p) && [p.dayTarget, p.nightTarget].every(v => v == null || text(v))),
    themeManager_autoTheme: x => record(x)
        && [x.enabled, x.enableManualToggle].every(v => v === undefined || typeof v === 'boolean')
        && [x.dayTarget, x.nightTarget].every(v => v === undefined || text(v))
        && [x.dayStart, x.nightStart].every(v => v === undefined || (text(v) && /^(?:[01]?\d|2[0-3]):[0-5]\d$/.test(v)))
        && [undefined, 'time', 'system'].includes(x.mode)
};
const enums = {
    themeManager_view: ['gallery', 'list'],
    themeManager_gallerySize: ['4', '8', '12', '16'],
    themeManager_colorSteps: ['6', '12'],
    themeManager_listMode: ['scroll', 'page'],
    themeManager_tagFilterMode: ['or', 'and'],
    themeManager_tagPillMode: ['all', 'none', 'leaf', 'l1', 'l2', 'sub'],
};
export function prepareSettings(data, keys) {
    if (!record(data))
        throw new Error(__xT("sIOwWVbJGDcELaqxwDW"));
    const result = new Map();
    for (const key of keys) {
        const raw = data[key];
        if (raw == null)
            continue;
        const value = text(raw) ? raw : JSON.stringify(raw);
        const validate = validators[key];
        const ok = validate ? validate(JSON.parse(value))
            : key === 'themeManager_colorFilter' ? isColorFilter(value)
                : enums[key] ? enums[key].includes(value)
                    : key === 'themeManager_pageSize' ? /^[1-9]\d{0,3}$/.test(value)
                        : key === 'themeManager_sortSelect' ? /^[\w-]{1,40}$/.test(value)
                            : ['true', 'false'].includes(value);
        if (!ok)
            throw new Error(__xT("iL45iwTWkBv7hhD_K6nSgW") + key);
        result.set(key, value);
    }
    return result;
}
export function commitSettings(entries, storage = localStorage) {
    const undo = [];
    try {
        for (const [key, value] of entries) {
            const previous = storage.getItem(key);
            if (value === null)
                storage.removeItem(key);
            else
                storage.setItem(key, value);
            undo.push([key, previous]);
        }
    }
    catch (error) {
        for (const [key, previous] of undo.reverse()) {
            if (previous === null)
                storage.removeItem(key);
            else
                storage.setItem(key, previous);
        }
        throw error;
    }
    return undo.length;
}
