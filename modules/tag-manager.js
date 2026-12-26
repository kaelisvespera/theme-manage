import { T as __xT } from "./textTable.js?v=2.9.3";
import { validTags } from "./settings-data.js?v=2.9.3";
export const THEME_TAGS_KEY = 'themeManager_themeTags';
export function indexTagTree(tags) {
    const children = new Map(tags.map(t => [String(t.id), []]));
    const roots = [];
    for (const tag of tags) {
        const parent = tag.parentId == null ? null : children.get(String(tag.parentId));
        (parent || roots).push(tag);
    }
    const childrenOf = tag => children.get(String(tag.id));
    const parents = [];
    const queue = roots.map(tag => ({ tag, depth: 0 }));
    for (const item of queue) {
        const nested = childrenOf(item.tag);
        if (nested.length)
            parents.push(item);
        for (const tag of nested)
            queue.push({ tag, depth: item.depth + 1 });
    }
    return { roots, childrenOf, parents };
}
export function createTagManager(config = {}) {
    const { getValidInstalledThemeNames = () => new Set(), getAllParsedThemes = () => [], } = config;
    let _tagsCache = null;
    let unreadableTags = false;
    let _themeTagIndex = null;
    function sanitizeSubtagThemeAssociations(tags) {
        if (!Array.isArray(tags))
            return tags;
        const tagMap = new Map(tags.map(t => [t.id, t]));
        tags.forEach(t => {
            if (!Array.isArray(t.themes))
                t.themes = [];
            if (!Array.isArray(t.keywords))
                t.keywords = [];
        });
        const membership = new Map(tags.map(t => [t, new Set(t.themes)]));
        tags.forEach(t => {
            let currentParentId = t.parentId;
            const visited = new Set();
            while (currentParentId && !visited.has(currentParentId)) {
                visited.add(currentParentId);
                const parent = tagMap.get(currentParentId);
                if (parent) {
                    if (!Array.isArray(parent.themes))
                        parent.themes = [];
                    t.themes.forEach(themeName => {
                        if (!membership.get(parent).has(themeName)) {
                            membership.get(parent).add(themeName);
                            parent.themes.push(themeName);
                        }
                    });
                    currentParentId = parent.parentId;
                }
                else {
                    break;
                }
            }
        });
        return tags;
    }
    function sanitizeTagsWithValidThemes(tags) {
        if (!Array.isArray(tags))
            return tags;
        const validThemeNames = getValidInstalledThemeNames();
        tags.forEach(t => {
            if (!Array.isArray(t.themes))
                t.themes = [];
            if (!Array.isArray(t.keywords))
                t.keywords = [];
        });
        if (validThemeNames && validThemeNames.size > 0) {
            const tagMap = new Map(tags.map(t => [t.id, t]));
            const allThemes = Array.from(validThemeNames);
            const themeToL1TagsMap = new Map();
            tags.forEach(t => {
                if (!t.parentId) {
                    (t.themes || []).forEach(th => {
                        if (!themeToL1TagsMap.has(th))
                            themeToL1TagsMap.set(th, new Set());
                        themeToL1TagsMap.get(th).add(t.id);
                    });
                }
            });
            tags.forEach(tag => {
                if (!tag.keywords || tag.keywords.length === 0)
                    return;
                const kwLCs = tag.keywords.filter(Boolean).map(kw => kw.toLowerCase());
                if (kwLCs.length === 0)
                    return;
                const existingThemesSet = new Set(tag.themes);
                const exclusions = new Set(tag.excludedThemes);
                let candidateThemes = allThemes;
                const isGlobal = tag.globalKeywords === true;
                if (!isGlobal) {
                    if (tag.parentId) {
                        const parentTag = tagMap.get(tag.parentId);
                        const parentThemesSet = new Set(parentTag && Array.isArray(parentTag.themes) ? parentTag.themes : []);
                        candidateThemes = allThemes.filter(th => parentThemesSet.has(th));
                    }
                    else if (tag.scopeTagId) {
                        const scopeTag = tagMap.get(tag.scopeTagId);
                        const scopeThemesSet = new Set(scopeTag && Array.isArray(scopeTag.themes) ? scopeTag.themes : []);
                        candidateThemes = allThemes.filter(th => scopeThemesSet.has(th));
                    }
                    else {
                        candidateThemes = allThemes.filter(th => {
                            if (existingThemesSet.has(th))
                                return true;
                            const owners = themeToL1TagsMap.get(th);
                            return !owners || owners.size === 0 || (owners.size === 1 && owners.has(tag.id));
                        });
                    }
                }
                for (let i = 0; i < candidateThemes.length; i++) {
                    const themeName = candidateThemes[i];
                    if (existingThemesSet.has(themeName) || exclusions.has(themeName))
                        continue;
                    const nameLC = themeName.toLowerCase();
                    for (let j = 0; j < kwLCs.length; j++) {
                        if (nameLC.includes(kwLCs[j])) {
                            tag.themes.push(themeName);
                            existingThemesSet.add(themeName);
                            if (!tag.parentId) {
                                if (!themeToL1TagsMap.has(themeName))
                                    themeToL1TagsMap.set(themeName, new Set());
                                themeToL1TagsMap.get(themeName).add(tag.id);
                            }
                            break;
                        }
                    }
                }
            });
        }
        return sanitizeSubtagThemeAssociations(tags);
    }
    function loadThemeTags() {
        if (_tagsCache)
            return _tagsCache;
        try {
            const stored = JSON.parse(localStorage.getItem(THEME_TAGS_KEY)) || [];
            if (!validTags(stored))
                throw new Error(__xT("s2hOGcrhhwCfWrIh"));
            for (const tag of stored) {
                tag.id = String(tag.id);
                if (tag.parentId != null)
                    tag.parentId = String(tag.parentId);
                if (typeof tag.scopeTagId === 'number')
                    tag.scopeTagId = String(tag.scopeTagId);
            }
            _tagsCache = stored;
        }
        catch (e) {
            unreadableTags = true;
            _tagsCache = [];
            console.warn(__xT("Kjg6Ebe4N6h7AcL5FdrqvrqmEel4QXMQ_f3fblo5FkTcJ1AMhE8oLnpJhzY-14BqpqIyVXf-G8VeMa"), e);
            globalThis.toastr?.warning?.(__xT("hUR4j9BryI3qeoHt_tfxta_TUYHtJll5Ih64ShL4_xUbnH0U5NoiqjiZA14Dj6eWP_Ws0v5ak99"));
        }
        sanitizeTagsWithValidThemes(_tagsCache);
        return _tagsCache;
    }
    function buildThemeTagIndex(tags) {
        const index = new Map();
        tags.forEach(t => {
            if (t.themes) {
                t.themes.forEach(themeName => {
                    if (!index.has(themeName))
                        index.set(themeName, []);
                    index.get(themeName).push(t.id);
                });
            }
        });
        _themeTagIndex = index;
        return index;
    }
    function invalidateThemeTagIndex() {
        _themeTagIndex = null;
    }
    function getTagsForTheme(themeName, cachedTags) {
        if (_themeTagIndex)
            return _themeTagIndex.get(themeName) || [];
        const allTags = cachedTags || loadThemeTags();
        return allTags.filter(t => t.themes && t.themes.includes(themeName)).map(t => t.id);
    }
    function refreshAllParsedThemesTags() {
        const tags = loadThemeTags();
        buildThemeTagIndex(tags);
        const parsedThemes = getAllParsedThemes();
        if (parsedThemes && parsedThemes.length > 0) {
            parsedThemes.forEach(t => {
                t.tags = getTagsForTheme(t.value, tags);
            });
        }
    }
    function saveThemeTags(tags) {
        if (unreadableTags)
            throw new Error(__xT("YIQCSOMqiAoxLLYgcQAHk0K_8cGXZoWZI4x"));
        sanitizeTagsWithValidThemes(tags);
        for (const tag of tags) {
            if (!tag.excludedThemes?.length)
                continue;
            const members = new Set(tag.themes);
            tag.excludedThemes = tag.excludedThemes.filter(n => !members.has(n));
        }
        localStorage.setItem(THEME_TAGS_KEY, JSON.stringify(tags));
        _tagsCache = tags;
        invalidateThemeTagIndex();
        refreshAllParsedThemesTags();
        document.dispatchEvent(new CustomEvent('themeManager:tagsChanged', { detail: structuredClone(tags) }));
    }
    function invalidateTagsCache() {
        unreadableTags = false;
        _tagsCache = null;
        invalidateThemeTagIndex();
    }
    return {
        loadThemeTags,
        canEditTags: () => { loadThemeTags(); return !unreadableTags; },
        saveThemeTags,
        invalidateTagsCache,
        buildThemeTagIndex,
        invalidateThemeTagIndex,
        getTagsForTheme,
        refreshAllParsedThemesTags,
        sanitizeTagsWithValidThemes,
        sanitizeSubtagThemeAssociations,
        reorderTags
    };
}
export function reorderTags(tags, sourceId, targetId, position = 'before') {
    if (!Array.isArray(tags) || !sourceId || !targetId || sourceId === targetId) {
        return tags;
    }
    const srcIndex = tags.findIndex(t => t.id === sourceId);
    const tgtIndex = tags.findIndex(t => t.id === targetId);
    if (srcIndex === -1 || tgtIndex === -1) {
        return tags;
    }
    const getSubtreeIds = (rootId) => {
        const result = [rootId];
        const queue = [rootId];
        const visited = new Set([rootId]);
        while (queue.length > 0) {
            const cur = queue.shift();
            const children = tags.filter(t => t.parentId === cur);
            for (const c of children) {
                if (!visited.has(c.id)) {
                    visited.add(c.id);
                    result.push(c.id);
                    queue.push(c.id);
                }
            }
        }
        return result;
    };
    const sourceSubtreeIds = new Set(getSubtreeIds(sourceId));
    if (sourceSubtreeIds.has(targetId)) {
        return tags;
    }
    const sourceBlock = [];
    const remainingTags = [];
    for (const t of tags) {
        if (sourceSubtreeIds.has(t.id)) {
            sourceBlock.push(t);
        }
        else {
            remainingTags.push(t);
        }
    }
    const targetIdxInRemaining = remainingTags.findIndex(t => t.id === targetId);
    if (targetIdxInRemaining === -1) {
        return tags;
    }
    if (position === 'after') {
        const targetSubtreeIds = new Set(getSubtreeIds(targetId));
        let lastTargetIdx = targetIdxInRemaining;
        for (let i = targetIdxInRemaining + 1; i < remainingTags.length; i++) {
            if (targetSubtreeIds.has(remainingTags[i].id)) {
                lastTargetIdx = i;
            }
        }
        remainingTags.splice(lastTargetIdx + 1, 0, ...sourceBlock);
    }
    else {
        remainingTags.splice(targetIdxInRemaining, 0, ...sourceBlock);
    }
    return remainingTags;
}
