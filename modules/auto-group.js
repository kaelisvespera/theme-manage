import { T as __xT, R as __xR } from "./textTable.js?v=2.9.1";
export const AUTO_GROUP_STOPWORDS = new Set([
    'json', 'theme', 'themes', 'preset', 'presets', 'copy', 'new', 'fixed', 'final',
    '360px', '1080p', '720p', 'v1', 'v2', 'v3', 'v4', 'v5', 'v1.0', 'v2.0', 'v3.0',
    '01', '02', '03', '04', '05', '06', '07', '08', '09', '10',
    'mode', 'ui', 'dark', 'light', 'st', 'sillytavern', 'main', 'card', 'style', 'test', 'demo',
    __xT("xuhVfW"),
    __xT("qktzaa"),
    __xT("hf_d9W"),
    __xT("7XHI5a"),
    __xT("y0iRQW"),
    __xT("b2hyRp"),
    __xT("b2huWp"),
    __xT("oXIIQb"),
    __xT("xYKjRp"),
    __xT("EH7QAp"),
    __xT("ztFXRW"),
    __xT("4FGCZb"),
    __xT("aFFXRW"),
    __xT("Bpy"),
    __xT("5O8")
]);
export function isTextMatchingCompositeSearch(targetText, query) {
    if (!query)
        return true;
    const parts = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0)
        return true;
    const lowerText = (targetText || '').toLowerCase();
    return parts.every(part => lowerText.includes(part));
}
export function sanitizeThemeTitle(rawName) {
    if (!rawName)
        return '';
    return rawName
        .replace(__xR("l-OPHj39rGs1KLU8X9Imyplzp617LlT8Ss75GB6UuBAAZBi3BXtDIb", "g"), ' ')
        .replace(/\bv?\d+(\.\d+)*\b/gi, ' ')
        .replace(/[_\-\+\/\\]+/g, ' ')
        .trim();
}
export function extractCandidateThemeGroups(...args) {
    const steps = candidateSteps(...args);
    let step;
    do {
        step = steps.next();
    } while (!step.done);
    return step.value;
}
async function extractForPanel(signal, ...args) {
    const steps = candidateSteps(...args);
    let start = performance.now();
    while (!signal.aborted) {
        const step = steps.next();
        if (step.done)
            return step.value;
        if (performance.now() - start >= 8) {
            await new Promise(resolve => setTimeout(resolve, 0));
            start = performance.now();
        }
    }
    return null;
}
function* candidateSteps(themePool, minMatch = 2, targetLevel = 'l1', parentId = null, maxCandidates = 200, existingTags = []) {
    const list = themePool || [];
    const candidateMap = new Map();
    const ids = new Set(existingTags.map(t => t.id));
    const existingTagNamesAtLevel = new Set(existingTags
        .filter(t => targetLevel === 'l2' ? t.parentId === parentId : !t.parentId || !ids.has(t.parentId))
        .map(t => t.name.trim().toLowerCase()));
    for (const t of list) {
        yield;
        const name = t.display || t.value;
        if (!name)
            continue;
        let match;
        const bRegex = __xR("WJKzfmOKMEv6iinjyKNZdHTFQ5qRMJ-JXCu8asstPeRrnuL4AG-UMDyoMRYA-p", "g");
        while ((match = bRegex.exec(name)) !== null) {
            const kw = match[1].replace(/\bv?\d+(\.\d+)*\b/gi, '').trim();
            const kwLower = kw.toLowerCase();
            if (kw.length >= 1 && kw.length <= 20 && !AUTO_GROUP_STOPWORDS.has(kwLower) && !existingTagNamesAtLevel.has(kwLower)) {
                if (!candidateMap.has(kw))
                    candidateMap.set(kw, new Set());
                candidateMap.get(kw).add(t.value);
            }
        }
    }
    for (const t of list) {
        yield;
        const name = t.display || t.value;
        if (!name)
            continue;
        const sanitized = sanitizeThemeTitle(name);
        const tokens = sanitized.split(/\s+/).filter(Boolean);
        tokens.forEach(token => {
            const tokenLower = token.toLowerCase();
            if (token.length >= 2 && token.length <= 15) {
                if (!/^\d+$/.test(token) && !AUTO_GROUP_STOPWORDS.has(tokenLower) && !existingTagNamesAtLevel.has(tokenLower)) {
                    if (!candidateMap.has(token))
                        candidateMap.set(token, new Set());
                    candidateMap.get(token).add(t.value);
                }
            }
        });
    }
    for (const t of list) {
        yield;
        const name = t.display || t.value;
        if (!name)
            continue;
        const numMatches = name.match(/\b\d{3,8}\b/g);
        if (numMatches) {
            numMatches.forEach(numStr => {
                if (!AUTO_GROUP_STOPWORDS.has(numStr) && !existingTagNamesAtLevel.has(numStr)) {
                    if (!candidateMap.has(numStr))
                        candidateMap.set(numStr, new Set());
                    candidateMap.get(numStr).add(t.value);
                }
            });
        }
    }
    const nGramMap = new Map();
    for (const t of list) {
        yield;
        const name = t.display || t.value;
        if (!name)
            continue;
        const cleanedStr = name
            .replace(__xR("AZDhMB8-lCJwGweX9Mbw91EIWYOBHl-JwpkWbMbXALDtG48WlnSjxz2H3xbF7ilS9W9", "g"), '')
            .replace(/\d+/g, '');
        if (!cleanedStr)
            continue;
        const maxGram = Math.min(6, cleanedStr.length);
        for (let len = 2; len <= maxGram; len++) {
            for (let i = 0; i <= cleanedStr.length - len; i++) {
                const subStr = cleanedStr.substring(i, i + len).trim();
                const subLower = subStr.toLowerCase();
                if (subStr.length >= 2 && !AUTO_GROUP_STOPWORDS.has(subLower) && !existingTagNamesAtLevel.has(subLower)) {
                    if (!nGramMap.has(subStr))
                        nGramMap.set(subStr, new Set());
                    nGramMap.get(subStr).add(t.value);
                }
            }
        }
    }
    const hits = new Map(), lengths = new Set();
    for (const [word, members] of nGramMap) {
        if (members.size < minMatch)
            continue;
        const lower = word.toLowerCase();
        hits.set(lower, new Set());
        lengths.add(lower.length);
    }
    for (const theme of list) {
        yield;
        const title = (theme.display || theme.value || '').toLowerCase();
        for (const len of lengths) {
            for (let i = 0; i + len <= title.length; i++)
                hits.get(title.slice(i, i + len))?.add(theme.value);
        }
    }
    for (const [word, members] of nGramMap) {
        if (members.size < minMatch)
            continue;
        const matches = hits.get(word.toLowerCase());
        if (matches.size < minMatch)
            continue;
        if (!candidateMap.has(word))
            candidateMap.set(word, new Set(matches));
        else
            matches.forEach(name => candidateMap.get(word).add(name));
    }
    let candidateList = [];
    candidateMap.forEach((themesSet, kw) => {
        if (themesSet.size >= minMatch) {
            candidateList.push({
                keyword: kw,
                themes: Array.from(themesSet)
            });
        }
    });
    candidateList.sort((a, b) => b.keyword.length - a.keyword.length);
    function overlaps(item, index) {
        const counts = new Map();
        for (const name of item.themes) {
            for (const other of index.get(name) || [])
                counts.set(other, (counts.get(other) || 0) + 1);
        }
        return counts;
    }
    function register(item, index) {
        for (const name of item.themes) {
            if (!index.has(name))
                index.set(name, []);
            index.get(name).push(item);
        }
    }
    const longerIndex = new Map(), jaccardIndex = new Map();
    const jaccardDeduped = [];
    const lowercase = new Map();
    for (const item of candidateList) {
        yield;
        const lower = item.keyword.toLowerCase();
        let covered = false;
        for (const [other, count] of overlaps(item, longerIndex)) {
            if (count / other.themes.length >= 0.7 && lowercase.get(other).includes(lower)) {
                covered = true;
                break;
            }
        }
        if (covered)
            continue;
        register(item, longerIndex);
        lowercase.set(item, lower);
        let duplicate = false;
        for (const [other, count] of overlaps(item, jaccardIndex)) {
            if (count / (other.themes.length + item.themes.length - count) >= 0.75) {
                duplicate = true;
                break;
            }
        }
        if (!duplicate) {
            register(item, jaccardIndex);
            jaccardDeduped.push(item);
        }
    }
    const coveredByPrev = new Set();
    jaccardDeduped.sort((a, b) => b.themes.length - a.themes.length);
    jaccardDeduped.forEach(item => {
        const newCount = item.themes.filter(t => !coveredByPrev.has(t)).length;
        item._valueScore = newCount + item.themes.length * 0.1;
        item.themes.forEach(t => coveredByPrev.add(t));
    });
    jaccardDeduped.sort((a, b) => b._valueScore - a._valueScore);
    if (maxCandidates && maxCandidates > 0 && isFinite(maxCandidates)) {
        return jaccardDeduped.slice(0, maxCandidates);
    }
    return jaccardDeduped;
}
export function initAutoGroup(config = {}) {
    const { loadThemeTags, saveThemeTags, sanitizeSubtagThemeAssociations, getValidInstalledThemeNames, invalidateValidThemeNamesCache, getAllParsedThemes = () => [], getSelectedForBatch = () => new Set(), getFilteredThemes = () => [], getActiveTagAncestryPath = () => [], getAllDescendantTagIds = (id) => [id], getTagsForTheme = () => [], softRefreshUI = () => { }, renderTagsUI = () => { }, updateActiveState = () => { }, callGenericPopup, closePopup, confirmAction, toastr, escapeHtml = (s) => String(s || ''), showLoader = () => { }, hideLoader = () => { }, getAiGroupModule = () => null, getAdaptivePopoverBg = () => '#1e2026' } = config;
    function applyKeywordMappings(themeNames, skipSoftRefresh = false) {
        invalidateValidThemeNamesCache();
        const tags = loadThemeTags();
        const hasKeywords = tags.some(t => t.keywords && t.keywords.length > 0);
        if (!hasKeywords)
            return false;
        const validNames = getValidInstalledThemeNames();
        const inputNames = themeNames ? (Array.isArray(themeNames) ? themeNames : [themeNames]).filter(Boolean) : null;
        if (inputNames) {
            inputNames.forEach(n => validNames.add(n));
        }
        const themesToCheck = inputNames ? inputNames.filter(n => validNames.has(n)) : Array.from(validNames);
        if (themesToCheck.length === 0)
            return false;
        let changed = false;
        const tagsById = new Map(tags.map(t => [t.id, t]));
        function getTagDepth(t) {
            let depth = 0;
            let curr = t;
            const visited = new Set();
            while (curr && curr.parentId && !visited.has(curr.parentId)) {
                visited.add(curr.parentId);
                curr = tagsById.get(curr.parentId);
                if (curr)
                    depth++;
            }
            return depth;
        }
        const sortedTags = [...tags].sort((a, b) => getTagDepth(a) - getTagDepth(b));
        for (const tag of sortedTags) {
            if (!tag.keywords || tag.keywords.length === 0)
                continue;
            const kwLCs = tag.keywords.filter(Boolean).map(kw => kw.toLowerCase());
            if (kwLCs.length === 0)
                continue;
            if (!tag.themes)
                tag.themes = [];
            const existingThemesSet = new Set(tag.themes);
            const exclusions = new Set(tag.excludedThemes);
            const isGlobalSearch = tag.globalKeywords === true;
            let scopedThemesToCheck = themesToCheck;
            if (!isGlobalSearch) {
                if (tag.parentId) {
                    const parentTag = tagsById.get(tag.parentId);
                    const parentThemesSet = new Set(parentTag && Array.isArray(parentTag.themes) ? parentTag.themes : []);
                    scopedThemesToCheck = themesToCheck.filter(n => parentThemesSet.has(n));
                }
                else if (tag.scopeTagId) {
                    const scopeTag = tagsById.get(tag.scopeTagId);
                    const scopeThemesSet = new Set(scopeTag && Array.isArray(scopeTag.themes) ? scopeTag.themes : []);
                    scopedThemesToCheck = themesToCheck.filter(n => scopeThemesSet.has(n));
                }
                else {
                    scopedThemesToCheck = themesToCheck.filter(n => {
                        if (existingThemesSet.has(n))
                            return true;
                        const otherL1HasIt = tags.some(other => !other.parentId && other.id !== tag.id && Array.isArray(other.themes) && other.themes.includes(n));
                        return !otherL1HasIt;
                    });
                }
            }
            if (scopedThemesToCheck.length === 0)
                continue;
            for (let i = 0; i < scopedThemesToCheck.length; i++) {
                const themeName = scopedThemesToCheck[i];
                if (existingThemesSet.has(themeName) || exclusions.has(themeName))
                    continue;
                const nameLC = themeName.toLowerCase();
                for (let j = 0; j < kwLCs.length; j++) {
                    if (nameLC.includes(kwLCs[j])) {
                        tag.themes.push(themeName);
                        existingThemesSet.add(themeName);
                        changed = true;
                        break;
                    }
                }
            }
        }
        if (changed) {
            sanitizeSubtagThemeAssociations(tags);
            saveThemeTags(tags);
            if (!skipSoftRefresh) {
                softRefreshUI(themeNames && Array.isArray(themeNames) ? themeNames : null);
            }
        }
        return changed;
    }
    let isWizardOpening = false;
    async function openAutoGroupWizard() {
        if (isWizardOpening)
            return;
        isWizardOpening = true;
        try {
            let allParsedThemes = typeof getAllParsedThemes === 'function' ? getAllParsedThemes() : [];
            if (!allParsedThemes || allParsedThemes.length === 0) {
                const themesSelect = document.querySelector('#themes');
                if (themesSelect && themesSelect.options && themesSelect.options.length > 0) {
                    allParsedThemes = Array.from(themesSelect.options)
                        .filter(opt => opt && opt.value)
                        .map(opt => ({
                        value: opt.value,
                        display: (opt.textContent || opt.value).trim()
                    }));
                }
            }
            if (!allParsedThemes || allParsedThemes.length === 0) {
                toastr.info(__xT("IIL6yRgP2BMQpgV8aVZyi099DAwQKyRK1TevJc5fCjb"));
                return;
            }
            const rawTags = typeof loadThemeTags === 'function' ? loadThemeTags() : [];
            const existingTags = Array.isArray(rawTags) ? rawTags : [];
            function buildTagTreeOptionsHtml(allTags, parentTagId = null, depth = 0, visited = new Set()) {
                if (depth > 20)
                    return '';
                let optionsHtml = '';
                const children = allTags.filter(t => (parentTagId ? t.parentId === parentTagId : (!t.parentId || !allTags.some(p => p.id === t.parentId))));
                children.forEach(c => {
                    if (visited.has(c.id))
                        return;
                    visited.add(c.id);
                    const indent = '&nbsp;&nbsp;'.repeat(depth);
                    const prefix = depth > 0 ? __xT("6QHc3a") : '';
                    optionsHtml += `<option value="${c.id}">${indent}${prefix}${escapeHtml(c.name)} (${c.themes ? c.themes.length : 0})</option>`;
                    optionsHtml += buildTagTreeOptionsHtml(allTags, c.id, depth + 1, visited);
                });
                return optionsHtml;
            }
            let l1SelectOptionsHtml = buildTagTreeOptionsHtml(existingTags);
            if (!l1SelectOptionsHtml) {
                l1SelectOptionsHtml = __xT("oUie0gPQudN963FZy5msdshlpSQCX0SkzQxc35ampkdhzGvvrxSg9mV8H4vZ7gCls9a_P_bGPo5KuPXS9OxmFvbhiQ4NSOSbQJp");
            }
            let allTagsSelectOptionsHtml = existingTags.map(t => `<option value="${t.id}">${escapeHtml(t.name)} (${t.themes ? t.themes.length : 0})</option>`).join('');
            if (!allTagsSelectOptionsHtml) {
                allTagsSelectOptionsHtml = __xT("OMFvYyRcKlZhs_a6yns6ZEqX6WrBjUjyGhfqHuCtk_09J2gcyJkotttScZ1kJZCAIVdnOeXBTFGs_NjvbWNsP0X88y9");
            }
            const selectedForBatch = typeof getSelectedForBatch === 'function' ? getSelectedForBatch() : new Set();
            const filteredThemes = typeof getFilteredThemes === 'function' ? getFilteredThemes() : allParsedThemes;
            const activeTagAncestryPath = typeof getActiveTagAncestryPath === 'function' ? getActiveTagAncestryPath() : [];
            const selectedCount = selectedForBatch ? selectedForBatch.size : 0;
            const filteredCount = filteredThemes ? filteredThemes.length : allParsedThemes.length;
            const scopeFilteredLabel = selectedCount > 0 ? `${__xT("BIN3wcT1N9-vFgnZjolpdCArK8bJd_dl_Xb")}${selectedCount}${__xT("R6gBkEkc")}` : `${__xT("oQvrd_iS3q9VdtZSs3qgq6auW5716_--7mlsLa")}${filteredCount}${__xT("R6gBkEkc")}`;
            const deepestActiveTagId = (Array.isArray(activeTagAncestryPath) && activeTagAncestryPath.length > 0)
                ? activeTagAncestryPath[activeTagAncestryPath.length - 1]
                : null;
            const hasDeepestTag = deepestActiveTagId && existingTags.some(t => t.id === deepestActiveTagId);
            const popoverBg = typeof getAdaptivePopoverBg === 'function' ? getAdaptivePopoverBg() : '#1e2026';
            const setupHtml = `${__xT("CwjQ9byvD-yTzQcN7IVibEsGThxljACNnpSWXKQ5dV5RXRhGd-SINhsiXeE1CNXS4AQmiZUegXyzmMjQVc7QASo_8eVoQDb486J5TUDzcyyAGGC9IBYbfOIoE8iD1giIMER1PWima9rpC7LefRPEeKgMWOPs3y_WaohG18amhP-xmkNdSUTQNZpOfA_ymFH0z3hiYlzUXkZIyD8Kqw84HF0XT-W_2zIz3RukvBGNHqAvgaEb12Qb2kRM7wmfM-g0FiZGZpv7ZNfTQb2qssu-l7ZhSzVmbS_gSoMXeDvZncqxfxz2AjWukCvQLXUKXFc8rZ-rur1L1KQhH4CkufLByQoZgTKu_P-4Fa-CPTUkAdSW8t0jmpfcW8i2xbcyb4x_vnn9_jAUyI3cjzGp9L5ZvhUqEX2KQOb3Ia7PlXaKoT51V0ynOZLa3x2AGKCmEl4MQL9OK3zdrkb7d5-vIxB1-616VDubsRx4vCjnL2VB1w5IEozMHCMPRyi-YlDRqfzDuC-4QkeZ6cxGTqm3jyWTHLOG15u4ljYXY8YEYs57qctnS8ZUBjFtB1ya9wYQm64ZcT3HdM96DMBoclLDCsqVKY6Q2LB9_CC7L_ReUn8Ei3hJ4JuYZ_16cmxIbhwS4oshrIA8Sc994UPtojZJ9MMs7pIj4RjKMHyYkWmuekntddmZX2KMi_QuCy4L7Y-fveN85aIwE0iorZDQ1JG_h8nyVrnansZ4JDR17DfYV9shER41ZOz0FGCuH-yAFuBUXIOohuinOP5ntkXWWE11PGTKyMLGXYSTBylBenG1l-ZTrPfk2Wpk67mh1uNxS-Nwvovf2o0mhbcQTj4MCBw4St9WJa3glzTxwraoI7UsSrwcKSb7dLK1e4gJgVXwHx3WkYInjvW5cziOwicZHPt7qFW_hYKVF0UThcB9jPFg0M-pS5HbBzHqX3nf8Ydi8p39eFrxWhgYE1etXEztmHfEiCytXaFQEPIg1JdzYunYCKq4FN1l1gbAE2rr9hM8BRiqeGj-RaVx7HfjrIas1CgXZtepTTprOEDf5WfTwFvGsPP_tYe9IGwNCBGngbSo34OWlNVH7tVdmA78d95sLROYfsiGojaiNdvdb1jdQgPRFUFLOLrgYUiuRBrKWUbjpjqGTd30nsUnYmWNtbuLuE4_2WqnLQMxE5tV5zNTZN3B-0GHrZhbR25UjQ3aaNkDZ1nLSur1Rqm0t0QOotRT6QiEZaNd0-RgPoZylEyDKD9cZb5lkF4und4ImDmVOHADsmg7Jb_wSKza0rloTRE4oZi-_VWU7gw_LwBj5er3X4WbTvy9BCKcQXwUbbEazSNAZTjIT5m4sKeaEA4NmSNtqIyDbnVakE2L_uG5_DmxUXi5Lx_yEOllQfHxdwL8cB8rM64yxHBLwSLCm3TerJR_24pC9rvInFFBcJRbUGouqEzeQlcdM9JM9jSljFBGcRDgsWiOPg-Z4G76FGNjWixot7hkf14sZk4CPjB6i84nmrnqwfxHfrA45gWq-WBE06UTb9tq9qctow0qAB7cOajlloPD6zF-tBTbNot6Uq1_c4p6fijf9-yPTruie1I6vQT0cD-9MgXR6pylBf6kem5_XrRWxa-s4u69QaNJUbYTwOFwNvBYuUTVi0o5iBOWJBDC-sOSHGPiE50BejzWYj-VpHG0zcilcPDJwuP-rI5LJSwOxQhgspnvDXB1Z-QUCKwDmmSAzjzXIBbCIvGnNr9zL6yImsJcp2niPsAPuFyOAPUpPbSYhcDL4T78_9saNFpaq_NPitLg3-ZxYV-tL19X9dhlFamG5R9bi0sH1fddqUVBLKB059fAnwTwe6jCRawHT8E0B-1w-AhhHsLN1iKXJjzguFXIgZsErxo3d9s_v-hsz6zsLOryE1fXvL8HIocFmR_N76W-wEuUzX6vWCEd8TY7L8VnHUqRol6XuTDH3WpPnKSOgZhpeeFuaFuRfpswi-8G3EkRg8KxBqb_dL3eQpysH1fflxVrPQn95DiqNEsom9xWOMxwCQEkwvQ_sVod0Qo9CpwonhxVgWET7pmLoNQ5YCtgM3JVE_JMEi04Ybohdm3Ny3e0SVbju1ZjWpiIvtgLKepTJGHEDgcOtaW_n2-oCCWcdyIxOdRZ8d3DY6ufGuIwlKl6UsRrfSuNNMAciWklk8NPUoR0ABJjyvY9kItyBWFvUzPQZR4IBKBGbNtN2lzciLR3Xh54dhjNks0UCuYd0vHQRrLn2OB9XVGAeCfQykUADe4DhYQ9YLc-1YNjLUujVXfKi9kxnSNWwSlyW-FxHPFztS6N5moFi50JAltoL2wHQluhwsoifXPpqIZMwEz4xMEfe32DrGS3atO1WXpc7-PGieDY8r3nVLBDoPJLcKtJ__Ovr7klZP1BpkOcFCbXpQwsvAWtOPu6zn0KMHb7hIp0BFWQCiMl4aciLPlp08igci0eC4KDRkxIMAn7vfukTdhLZeg7MOcwfvnOLwG5XE0wvaRwtFesIiNfql-tCxT1g0bdRhyjQ9XIuJGYEcxgX9K4xz48MQRp0E8Te3AcDAVqwla9Aa_mzyyheeC_gUABP5NVl89bcWxRLnFxhd_GVNlrE-WGbUYnBBnrrtTYeq0cvjPIHm9ENt3yJnA9FqqrWoeDM4jZWvS3t7KQprz7Cq4kI29TF2h0yyS8nNfLyh8ldVznfispWoEuBC62YTMGxfjPTyXjG0XcWuyBh700i_ECa0uoYwKvxzSfIsoXPbX5qqq5arHhGwCyZpthA1KyAHdcdOUtkqB-5tEClxVWMSzrG2T3IC-gQdPS3Ew0BAc1uf39vreH1cQo7r_4jeRFZxdxr6drHAtBrwnlGwoSehksqgotThYxiU1WT-NX9pnget-swHunD5lLfoJyz3SpRkY_wvMDlyl7N5cGT14DTHuYJOD11EduHl5UERjy5EgBmNoDqmnZyhriivAWsiEhwaqQSS1beEJA1yWQKiFKsl5k_36qxc4FD_-rsF5ODSPXAWk8UkUvAX3Hqu3jMY8K3TF_jX-batIhEzH_NWcoeGVWWuhv7EqBimy3J480dKI0vnJFwTMRTPFaG7PKCf0GCUD3GVOBiuEGlovpecs_U8olUXybFzL-UYUcgUzAEk64mQNhC22ih2-TckH1boqRSpHlEjymdHeFoc4Mj09vYX-K5sv_RwWdL82n4EsZjSekd6gKyoPTL-ihgSB4x6cTuRqSsPpgYsipewuiC4Sry6dgtit9cB1fIJQ9Yh3k6bTLICQunPcObI6yWgDdx2-CwmXEvUzC1B8gDszxXK4dIXzof-dyTiqalxRYUBD0ewoaJB5upp2b65t6c8xrvw3Fdwg8SPM_isrZWVO-vVxlkK7nR8RbSp2_AnMS7B8Vp_bHtBHgI0O8YuBpH_TWQS_8If6Cp9ZC1fZqxeaHI7M5nRZ0sgBiKr31yiomxxHC0rN9iXyiGBDt21JpoGDgZgIQO2NnkvPLCyMHfns-GbVBO4I3Af9HCx_IwnTU8BfxiSkwhVuKHt9UuPWERgoaZOTGot6bn_m09lOlpZFic4rSAKk-JN47PfSFyNBaPduMOknmHjdOmHihxvd4dB7It838u7xFQakY6cY-kT8ZW0gPIw-8AzuRF3FY7wOUo1S88ACE1_5_3p8yMQWyWafo0kY-3-lZhaHMnjDU7Nh_fst0EteQ7PycEEUPzJftgAdLQe4JOLKl1dMsFpqdIdUH4dY46gboKvK-osbfk159CMyw0dA_k2Rh4E0O2Ds6QNDw_zGxYJTyIn-tCwzz7J-Z_USq9XV-ZgWEAtvMQ91FNSEvjruA58mlM_xFfGsLRcIAzLN6rVvSw2o6wSSc_UGjcO04nk5dFFOnoFCDQxYSLjYbYaGBur3j1Zmp86npQrim0I2eo4KR_l5gcpPzNKXq9w53YvF5ESoyqNs_pQKVau8r3j2bC4XDiuBLQmejjrAfq-23TiVeSY5tp5HhMQi11MfZzMgeSCa_7E93a1BO1XpPqhhuwKr9I3pOzdld_dG7YYcLpL5L1wD5fiUhO6lGdUvN_odxCrqmoBl_TVtJq7WWZ-FFQT0FYHAGRMWku0uwJ3FJ1nfbcBQvJ2OiWsnrXfxsaboQpQnO1eeli7bte2UrbiEa-j0sbmXace4cTcwkm-Pg7y4B3UGqAAFTiCk92O0C5sWUD-YZtYaEBJxbQyh1hgRdmHeATmdDzi-qF6xgsHvQEX_UQk6s-I6qh25HlpLlgQQdBnPuzyBHWJEsxcJGqJn1IyhekP5NCUCCTb99qHFs447NePvmIfuoEhmRWDZtKuCjLpHyi3Q9QLbhsD8yCUzBNBkpyA97X2wjphlwfPXFj6a81hASXIGQIQRYa5_OPPmh6E0ddZ-byV1b675Iwp5aGACHl29Zy3Djy-jn0-qZeDvZ0vM5_ZEhN5uMweEvQp2zzSN4dhOA7nq1qX71EafPpKfpAiVHmHqPo7uKZ-tXGAyK2n0LDPaJre8HHjgUqcfj5HLizxlSy9jZVtCNXSa-t6MKsJxdqYNKjJqTfafM0Rk3fzDD8JRhdwj14DY_5u5SVG7WOSzBhyUQTOawyICBmTX6OyqbQ65HC9BI2YWHnRGgnp5POGqflkbKqttK0Em0HH4ntTsAiwhsbZrGDRiN2jeht5Ao1czy8NizgkrewgslWapIG8fvBLAqsbIK8LeEFD1bF2e1QnmtEkNwL0JaTggdtuP79gIhUUDjVsv25m2OndUVVFLx8Sn3sc7AxqCiAP8uVhw6KypS-hZMS07z8QL1yITX9R8XjHeoyTCjpU8BPIgXWKYxDqgWpFepTT5Ay439aJjVEt90A1Oq5k17mlv3QVOX477uDNrWJEmQtUtL1Z_1MUvTbUtEiulZht7Q_OcSzAWTVrH5gKjFkZ2X19k7hIQtiBPEzMJOLNuYPIkRXkqqt2MARHxyr-jl7zwemDhwLR7kkI8EH195ZOTYbdynnEZ9MQSZU5qQTOH3E9TCG7mNqpKKkv5QsiOoX2FSyivmEipzrwE3tUX9p9eyhI5hl3p1x8918pxzQUXIVQoogko12DxE3t8ejbNkLNFEIOsF9wcdPe3_67-eb29ZavFhEpNFPjTzVEGhSj2DiBU6qMfx_9JwDe_BlHjenOMKGXDxQpk2doXHNGi_9J4j78TxAVS4YKEvjIFc9GhyD3W0RysRysNwVuxMGASXJ0v-USmAQQIn3urhaVaDfDkU-MsJ-kGinrFDkFC4AOXLzQQLAFoGoOyGKA9sVXi1OvgkLi070D81Ctn0i4m94kkDIZpDK3LQX_TaRbU190rN06ecjPlfWDjYuGHeKgLngIyPTI3VA-eRJVh9Ai9JdUc7OYZr74fKWlBiTB4ZfdbVpy7wxsrQhwKWlNtx9GOnZ7Y9BrKCTSuU194iWYSWUlUt5Q0nHkAxvXz5NfQjL-r_shCet9hqFZvEmI_pWGRWFAkkI1DIJOArUOj8CuGKWcjq7d06hFLNNOvdOjy-okUWqM7rUW3XtczYU_NsHKrzaAIdrH8LBiyx22v03ifIGm3xa3MfUbYnYcGJaNtHdPF0mH8")}${popoverBg}${__xT("2AesVhXZPszUpzl4M7kTn8rikAHzebv_ZjDa_53XsbAdaDJQM3ouVlWlIuSA39_TCzI4rfPB4ufk3qJCOI8t8G9nSKLl0nbhF-B53y7CRj5rpjRKC4dY__FP-0NQaGW33SOKzbeoO45Vl0IGzcoKQ37Gv8n2KBkS-umBZeczKz3Vnx9Gg4-zF_nf1NaRUiHELhaFHJPhYlbxSKYWbQS4yKJnDf0lEj43eWJ7UZIgtj1Kqhnu38dRAS2HLz4YABbOlVZnQls21Jjf32cqofYiUwovN-IkRSGCXG-SloDltCv9kpooUMawzttjRJ219FTj4jReVXkTBCrA6NpvlLSCWf9LAmy0i_OukUEbP2A19JSKKTWP2RtqRJ_DMNX-qzDTFxo6lKFilMgvcy05fcaAynnw82SWp-RaGIIlJBRBz6gBhFtk9Fi19XwXfYOwUp9eZFx1ZkOC5zNVyzmLd4peN-0gzzDzD6h9btZ9D16jtoynuUDfQLIE0IQmsRQzbT3jT15QVQwUsS6Hbbmp3B9RfSpLWAWwH-OKAOP0PkTIGqJK5M7Lw6kOeKWDfHos3wIiZvtkgJB-RAR8Q1v1B5-rCHvxTfSPhpoxG8cjwWCNo7R0K5bHY3lgOa9AL3OdUUH8bwfDFGj9jtTRQC1Cu23f6pMUodZ4J8vPCq8m_JwPpoMzwC8fHafdvlrZZMGtIPA9TNRayqmHpOXVl0bl9Qcp3xG4eZMt_OulCstfWd0wMkOFqhsVn-raNlMvJTUo__VX-mVyZug1SZKHuoBuNi_bsfYXQGSef5Vk6bhdI5cLiHEWkoSSILM3fK0UI0H7HpQmtV41IazVe_oUjFPG5P1qjaPh35xm2LoOjW3hYhLHCwCsJw3tfFKlFN6FHJ3SBKUZk_4eefIzpKnN175hDKLP8kxIPdybfroe0mNYUcqtIpk22rdWtopIvlsqfG7VcMKpvlZcoquqrydkqy93M9fQi7BRMh1HJGFkaGl81jmz5hJvsnEbRE77UOzLuod4W94cWMnIkXYYy4hZaro6Qb5m5FiHTDXkbLe3HjhQYPZcLHhBSicLYwbuh2EWrvAKsgr69Py-fMmiesl-B-bQ1aClxO0EQlp3o9f_111ziVzDKgzc_llOeqK5onANxgwAYCQyA9PPhr1YIJo2xCiDIsv5O2bn_23Q-CGieQqFER97O__Yjw7-Wfnn_pKHNhnX-My4OKMQXESzrrdYuXhvbJE0_OW6cQiKG8viz28nEE_XzjmWthjDbYp1BS_FGXWG2pua8BvI-S_uVvBpoXRJkq4idOdXVGGf1Jf6400qcbQ4bf5400rM_E0RkVTOQJXPqga6yvL1s9Z0EMhHADNR2-qOXR5fKVK1tqcILD7dGVWmiss7wypr97TP39V8H5mlnv14zA7fUr187UH_mBd8r6hofOEPf_rvZJCtxPw5J3M0bS4u-IBoNnEfACcDn3BXICIkCW1jbF--eZoyrYy6F-nP6sHJQHTb5QZ7Uij-r7SSkryATNtauz7swUe2kOvJuONHMOObQ80RIk5XJ76LcKVAPmMdNGGfD7i0uDYvxPSDyB9OWwWf5g1Hhx6obwc8kIZmGejk_izAbyyDv4p9xRUezuqQV7DY-npx3r556nuzkbQuHpcl38YAq1cG7eoUrayVXR-cL1FwzFslgokmodahcMkbfSjf6_vYKDyFSqK81KSeI23icqWHT2m35sUg80LKOCKWMMtf40qbw0HJzGjJQ5z1kFAVcA5UybSMWMBWitqq6OHbu8tM3xQp9qxcWpAxZvNUQemB9XdPNyj2n-FqEkOWQ2AWxTYrCgOXLB3bx1Fqx5b89-1SFMZ4yggvVe-SpFhGmA0igbzUt9JXxCSo2asOEquZ6blGYCsyYwXtyx3Hf4IaIL8mBp1cHkgBgqLlx9xnhTfZEw7nCMB0thFrje4jhMA3nPy4YR76TA_SrcQSodbnlJpyL612rDTxIw07Kd3eSwIfxePMIxfZPqLy3BafhrQttdH48C6bg7j371i2DaQRUIjtRJTWGBt0sVUGotu_9m73X_JS5pURUadR43DqobDqWBWh_PdljAc33U1tayHLGdVrAa10ALwzfmr-74lsUQnnfyjRMg6BPvQJig3YG_obZTJ_YXgRlMTI0m8xSQfJy8p6tH6PiDn6ZSTb5_W-WfRJs4Qh4TsyXW1E3OwsMb99UCn4SbKbSRYIbiVtl9gAag73A5ly8HkvwctybALJThJaRVfKxng_NhNV-qY4cQBfafazA3aft--Y1BN0BYsH0BwYYzvmBF8fgkwDLQxG0NPvWOcYEZlD8N5tp833L3FKWwP2rOvmUxSJF2DYlSQ5YcCkGJHq6ik1ibo3-1Zz3LTE7TJK75yCNwYM7Kft4DwhKj9siWGGjJUFmLjcevrx5QSuYjSLbqnuhRLt765sMZDqd1Mwz2C0KfX9Pky4rqcjkfMAxc5xw3k--9OB3pQWNOBa-YRZWeLrJ0eQmFidDGJhV3djY0JSD4qqaqOoUwxI3T93Ob9VrtUgI8W1DaHQ1N8mFkArJLYCrTjgUjRtnYvc7k_GYKrIdkdAYUxseLtyTOxg9WVqOUjXCqRnu0Dt_NCzBXHuCsZTxv-JnL3hhXdR6G0wQhxe-s-YhiOrAg3JHn1C_uLyuCw8NBiGxO0H4I5qbU3ujmJpxwVxohQ4eQ4c_9AYdUpfwCVeE47wfevu0R5P9_ohaXTeUmHVC3vihytCqmyJJfsboJTTihrtUdGl7zGlQqR5crF8PfE9xXM_VlKrAsZEgQ8Bnzt-2EjES0IvqHxtFHl81wzmApHBILEau4fye7ATIw1eAV-Z")}${scopeFilteredLabel}${__xT("O9-k-Rc5P2oOA11rp0FT00eLXHW2oRqROPBXEIx7jwHz5UFLJVU8rODgsfGsnEISh8TpoDXRhtclcG0dLr80U2G-FkxEnWgPDKtOuxWTjAddO_mp0x1v0uoP_n9nD6_Jkay48_u_hvZyPu7NGQSGEjMLM89UxF9Bdlt1gKO_UmcGMpypYl2HTqOGKj5fe87cKxu8974nlTtgHGCUUoWck_FK66Jl9WHfhtiYo_4TSJNwuAH0m3k9_guyCBhPisTlQqPvi8K2JP0L70kZqR2xJ4bzFGEcCt5akusMUg-I9uMNSpJTmtIi-zGwStqTMTAeOqimhi35CtW0d-fgllZ0nSn_Bp6fO0r0yLtQzI-1IWUI7V7GY_1Ybp98v_G7xTAQJXFGfr9SwkXMW-kqwjuIutSvaLKlxz1sneM8Mdm1_3AkJQQYK0b81NDn7j4FON-BRg7CDlcKGCBHluvYMxlgowtxXKvfcU81K7y2bkEt5sQUZPh4NKqyh4hnLXEkJTCsTlWEn_gWmTWUdzEHon0RM3MwFNOiv3Kv2NsGCpb8N-PFNs2w34fxBRoohBOXcarlLYS8HAaTRdIIFAPjiCYCRmZBwHb6MlUbA6EU_1ybVzh6dsBZfp99f6R8YrNhEgkorqGM7ZzXenipyE86Huyt0BJIOW4Cq7DCDqeaphkSGEr7Li26EBDvTRjPxpumZtsawICjpJ8UksQaaf3DkzBsfNBpn8lcFM1lO6OQpCdB-Fj_Et71tJi9ix5zZ1CBECNQqONe_jqHm1WC2fz6RdulSc1mLa6QAZ0bp0FUByaQWW7C6np5-3pPRPw3yvfLZhq_dPPSLZ4faVf0cNVjKJBvWXryFhW3CKjHmc9xZs83eQNGvvM6H0qbupE30xNiBEc49ozjGENAUicl4w0W9faY1lILhqZxY2gYrDYfyJZ_xwE3-ZvE2nn6jOVuFBa")}${allParsedThemes.length}${__xT("45gYUqtASTvlJ9uova5R45BmTEDGsx5HH9cZ4IwXF7apfT6f2qhjQN6H8i6zmtIQf708lyQ0EVWWOvkE7aSBN6UmIHj9wkHWwFuB93fYeWg-0Ei5uGq-HUrcBA4b5wzSKF8Esf-DzeBsA-wB0u59ps2m7puL_ThqJVeIrlIe9ZQQzLA_82tm5eq0JFoJqxKW35ZgpzHIWF0CqYZEX5Dt3xoReMiLyUs71dGA4xmETapFtnHUwM5ASvUJA50uQZPyg3xwHtpAf_73r123MyJ060qr_eEazILv3QnJE6oJBbluYmXZ3i7E62qP7c6QjOGBM3VmWm6oB69xmvVQRU-yCbgP5jO94D7o7dXi0FZLMXXUTY1iL6WoSNSn60JE5nK85EJWOzFBLvuVRAOxWrPxpt65mrlKczC4RMhfowYuhWY4_1LeN51W2UTilpw2HqUouLa8WTuqsMlhAxWlTB4w5ilHkkVNUrP2HeshekTQeztNSwg8f3jL3IaRWtywtTmgy7t-shctXwyzuC_RMfkEKNW03qoNf95c6w8BxcR0p6vFTvj15QmescB5pth8iDw8_Bd7co5UyWtf5McKZnXgCwkcKhnpi18mc8txnHkUgKlGu8CdBhsi4_QsmydWdEltNiQqRvzDy5RfBKUvvF0DszUdfHJL1F5MMVgTYXaqXx7ZjGaLqtW6N8wl15MQVL2yqAbf0KbUeLxoWCrtkXKWCYZogD3aoF8fuC9DCW1d0TDF5UaKBzxUqtvrm5ttsewZ2vWpTO8_Z8ce29XZAozKe61aMWR-MHy_j4NvMuJjDBSyPZjYQ3r19TC2p_pxSwWJtrUkvDhaoEsEl0gFamJ35Tqb_bG0XfClm0YX2_TvVwXPVb498PEAMF1QJPXlbhiwYwF8EE4NAe4TTxONo_XPpTYFJifxnfaQ5CBCe6bx6KBMUYIGZpeVRNRbyuUROXR7Fx2yIYOYFf_QawAdICbmWOWw_9zAfUX3kIpLMtskPdkuXNbaehf-u4XNo89exLltkhyhJIkRGWJHH-8-xuQwAd9SBJtjT6-g31p5NYJEusTAeG1nPePDpkIhGkhEboP9HzoYdA_SflvNcf2-_R8Bb3-0peeNDc2Uja4EbpRWxEVma4WQUISFyt_6UsQ3O0noti_DR3c_5lZFtjpWcoLWHzfFaQ44MBQOASXN9XjXSt4q6QVMTKeixGX4-EFcQSnrZwT499IGiF81vCI1xNWJx5Ngg9dyF6nsyBk0ahf3eVMfRfDErF1HQfOOgTEXg0JNlY-fDH3CucTZl_d5f7Gx_06KZHGCLk8dkezxRAk2PE8Tp2v3DqgSTRxGDh2fHBi5dWH0u2hfixICEhithiSNvyPfaxVM_mEFOeOy2plcvXqxAWzEp9DnAPaaVcbcKTNGdV0LELp-3ZYs8XRJMzFyzhB5Tr5fiNPaayxQKLBARuF-ShtlyJixG5BSUR2K0NWFzH9_2dFGSCXZeUF0jBWWM7bJ0ufmm87q8xrnVkd5vfvzO5Vt_Efw8Sax65xPbcE6gD9jOSp53GQjnyJzzhSTtP6pDK85gE0GACC4J5fHiJxCjE1gbTORXJGAJ3qKHrZe1_guISBjqbEeMrnH6WrU8HcNQuNrOvNyuzKMTcfPxTDTXEzInuzfw7mw9ag6HzbJBDfBfOOaDGViqJNkQ5CQZvCjnxwfMkLVUwkvi6q0YktskSzhXWoTHdeF_oU3ChXUwo7AB4K3AkeDwmfyyNFXdVhfhffhbj-GwNNVDDweBRtY5K3Yw9XUrifZ04u-0hbb8VQVMY3LuTvCznTxPVpq99BRw7vuJs-dTEZrL7lF59nT7HHF8AQGdTtT8v2ZopnEoEH4J7bQxyRDz8SlHwnFF_j6cKDYRYfnsLznIyOxq6AuQQsXp-F_l4kDJ6yRGfSyor1satKu")}${popoverBg}; color:var(--SmartThemeBodyColor, #ffffff);">
                                            ${allTagsSelectOptionsHtml}${__xT("zW9bkSxDnlJN4pulW6rigsJQEXD-aJ3ZtR6Q9vy3mgTrII3yedZjn8OHToE4XP_wp2OQFZkNwNGs-EAtXU0qBOWeBLObo3oGhXjRQ9CYOb5lsvNxWa4u2hFB-XyJkIHf1ssdA8ogqwVuLd6xl-vxZHqYYD4SyBxLI3O_EYPhi4S6gTlAUK3vRLCzqd0dhtsqfeQJvc6uxSGuqHSc72zMdUbuhdvcTpPHKp1UKOjT3TjEOrYEAMexeF9M0FsIIfwYtGVpLnTTfGLJWy4tB1mDPcl-x-XftdP-SfunoCJ6focHFeR8iuJIU8XWFuvjFy4z5hRRz5WfvFP09LVQOwce5Kgz7dY4GWFoUtk3jXTXXhomWVv-S-Dwy7Hj-rhWPrfIyY7aXq3_aMXfTNADq05kIs09oZiUuhu5cVae3ImnZP-iJX_P9OjRUqo1iXnMj9X3Kuo7bm8VoRW9I_z7aiPMxVWn6PA0CS2wqLAcFfneKQ7qsbb9I8cxr2ijDg4Blh6MYCWxvySvYDRqAHm347ZedkpPai3mqqEN3nXFiagbYmB5Gq7G_k4JSRqCqLN6wRpG4_q_1Rn84mkh5bZaOrC3-oQkbR9sfBZGrcRVuupETYR_JIrxnq-UvE07HMSomPlZzP9OGk1cRiwoJcVirIXJl3xSY7mdu4nkppaqAQjBxmGnqO0fLVN4ts8D9Kz1tBljfJqxFmO1zQ8wUQwO4lrHMczAXKCCwVQTsNUi4pp43ScTuXuPrewUPogivUbMUU_bwN_Kw3WqCxnX3ydsS631cnqNp16t4yUHbCa-25TahdrLgehRz9-Yq1h5qeK672gvtIqI-MO_WTfpQWKfP44GRKtRg4A6jU9UE29DT2wA2BM6LoYaWRQHAIfzipPbItmMZUPHjXpX9kqk3lvZ6ACU780lJmxNQydVCoZdTWoWHMiDUe_A7ue-h0-ZU9SjMdqMkxcrmwHEUF1XI2zvZT3NtHOQ-3QbCXj7mCFq3wMgh8lC6LZHTkzYnPeOt17I23ktI5RguCeD6Fvu_58Q2dZn_NGD58PLfJVL29jvCpuUJVBLXySbOZ5hYDx9gtXSgsn5QyJbIhALDtdfnT-NGnO1KN-IeDloIZhPA_F8iA-EfK0AYk4KDccv0C-pa6XveIWGzH3ubp7KsNwJWYPv4EZRoeEekv0a9UY1qi8ayD4TWPkjrXGICJ6WX3o2uSWF4BSYfNX43dBT2dnKwvCVWKhMhf9tu-5vHeTI30tmRq96ejenjP4mUSLk7mJOXBrTgr_8Sz-I-dPV8Gi0R2tcNg34jhhfMpsS6CC2a-aGEmSHxIM-cI0kBdlyRMAlEHm-25_b4dXNYsI2tBETtjixOYckgIKRXazrb3_YuhSyxWPw50LQWjOErY81urC85B0vQoycJCBbPo-OCEon0xwWbSAU8oH85QuYpc6ZTxzWLyr2XTCFfb_XqvNEixkja1PynRebIHcvkIBupGPOKgt8vSypH5FRce2JFVDh25tH5wXBFBmwfzJrjWyc9-L5IxgIfH_xPRS2bfOOgqT7CXJEmW-nrY156D0arg-1M3z4CyhKiFmZiRf9PftH52yb9AAhc3NDzy2S6tXxFWg1SoOKhllVQlK-iNcc8yDwU3RsRes6DiwxfRDkPLGDFYQv4S2bpydsmYsSmUxOysErlyJ1jN7cbVvmXUjlX5OdyJLUrECP6ztg81rXfL1Q_HfmpsQY0aqSsxzR3MfLEKYsem4ZddZB7BoPC2yNshFqgziDWJam-Wu_nOJQ-5Yrbt4iN-QaKYoqfvB2HbqovOn4cleS1fMcfSBCzDwsNBUjlKpSIT9Ry1r84dA_xElfq-KKMgJ2m_6BQKWbthBjpOyVAIkZKwbzQZDMI2lEnqCKeqaf2AO0rxP-XDCVmpfpO4ZP4-QOtmEASAzcsG4fuVuDh4rBd3gInHbOAC9PfUo3mTx7TmWCYI6S70JWxDVFa8jT9XZysT7thku30olL24g0FZZyhmST7imm8ejwGnidMnXvU2QdZALrpmmYz0vD0Kb6Xs3aSLw81LSBA1PWfG1j-r7Qix0IQvCXkuz13DeUGNdxMEML6A3MRImYcVajJFvyqP5SYfptJcuibjZ41smcOySvAeBDwfb2T1PoMC109KZvAxsTl-razObAI3U5g8QmRnrV5G_uOQcxHBqIXgF08zHLecRrLDU7YgBqzb-R375lWR7h-q6JZAJ0Mz_OniCxLI92PAVa1b8i6BtBhZF9OjK7d-PvIgCDO8VbUtYHRGFgXJe_s4Rh_8tTEVXnioKrOZoNXID5myvVMEpt8vOzWxv4vt1S7qKJHoP_k1qNI7VHFk7HBzEr-M9nRcChTfvcxeYXpL0fCjx3Va8PK85Xq_Pk3YwkzdKYiGUUcRqgfGGb6d7EPqFdg-H5kP7chzdnUNO4huM7W_Qo7yrdKNwlY9LwLmkpF1GN8tvV2drdHcZ92_F3G0iH7qlJ7NFIBB1_4hiM9pEcK3IQXUPLtnfv2QpMvwBS0grzUnu3RK7S2vXy0MR8s9WVafOjRkXpYSWWEMVgK8GwTmYbDAw1JWjnB4Z_JD8df1nIvLIm-9R8pXNOqELV4t45ZMaQEoTWR99PIk4v4YXuf8uBaHE7Rc9")}${!hasDeepestTag ? 'checked' : ''}${__xT("T_2NQYQfAvVA6A3FDh0lGeCYcttDjufTrMtLRR-WA6P516aRETPQ89WYaA_3EWE5Xjo3q4jl6h0Iy3mmRAEHB3EhUyPH_tz25kSh6znOSCDJn5VC2CUYXSw6QwfMLM2GLe3bg23y3GGBS-Nlrxwtrh3jAvBAwcxgEYR0XCL6vuirmfm6SxpwSWc-GvYuNn5ctCeeNJwrqkZUDZC5Sw9VcVgv2W0fvcsUZKtdRX2UY_z4WrHHA5Qm3fH-KZ27szeqkzhVcIfVBwuFCRQ13cZNk1smo7qh33hZvwCE9EMCO0WcPpBk6fvUggJPr0-GrT_E3tQm44SAiDj3nkUADA778Nvkf1zLEopLlo4DZj-TO5gBN3m1vBZmBp1r8KdBhxKVoiucP7gCJfYdKvVXZOZb8uTAT7Ew3Xe8DJFvtDytyf80SyrPsT4jc-at1s7mVOaqxCA1ZoJXRs0DY81XDVJKVPxQ4lgHk1GuHKIBTtyVAwP5nodoPVHPAf9uzMv6Ozp8SUaZwjDWNRGa-zVAq8S8C-qi6UWsEujpvBM3sR6B0lJeI93wgMyiTziO1y6R7CLXasq29_n2wg4N-zPjOSvJeNarHRHzdfO96Y2f7DT3DbLJ40XqKF3IwlNpAQKqMMqgGQpUjf2y3_hJ7ME97tmxwi9OxsuEJme07_wYwHcpWJVg0Swons-5MWFUHGwRN1GFvcTiAd7KlKPjJwJw1RNm5PDFVXm5vUPEKKs7ktZrMrQvgTQfY7A29uhbyJcOGWrPmj-GbnezysBQ0X_OCNE0yms0xVYZh72u58z4N1bOk072CUsrXyjs_QCbkUNo0VtRywFVoYiFj_QmvFLj8CcJ1NfhQ23z_HgzNbijxCNJXQ__PT3uCNh2_apGti2kOs2WqywIDslpMXvPTJOSc_8WRwP6UjgCFcNk4Lft7F8KvBabuE7vOdH63PugHHOX-vAGZ1bS5tUSm39")}${hasDeepestTag ? 'checked' : ''}${__xT("jwvDW51Ac4qkGGBlgKc3GxqyIT3r9xFZlkbeM0lcxhiG-pRyT6zpcWrph45gYM4AQkurmCg4TDYiSPf5K1EjyemU4cyd_dVZ4NVt0W7LOSbPa01zu7C5IwCEl_lqbJoHRKEIKt2JED7cKRGo0w9U10_i-6kK-y0mD4l3swn7Kl9AiAClzzw3gZ-v1EZ2njaXYqm9cgR5-03DDVKWm8VzS9Ipwkrassn1caHtAmX0_LVm3tWe1UBe-hYxbvLG4hyTN7tALFdufQ1C2nC7ScE4c2p_6o2EYl81Uyf10v0vDdY31L9Ia-V5lpJgWC7ZGgXGOOA9mghJoOcQZJ_M2HP1K2GBhS35rBGmA9TJZ3Ok70lt6ODNkmea9Eqtz_POCatP7DQvaNMGN80AFBIR9WI4CKFLBdCRDFZ_cMJYkQXPZDggOiQAMWM9gJ0o7d8GJagdXxvKCL66ndFknE7hTzTk_QFLgIZSJmY5Av2DCwa0O8U0IRhpa3hipqVEGI--Q0RB7JXN327WsvwgXCQwhrBKsqhvaJ2FE_PYhFISWwYLDxUcS7WXVU-46IS_b1DIaBTSJNjw_bG6gAxg-lU-BJXGuyQ5Co5vvt9lJZv9yE9n17kfDn8okRxHgsQYXxoBtDWkDpbhosdD_r9Ix8luX4iYls8xVoqwgxWYNKgzp11X")}${hasDeepestTag ? 'block' : 'none'};">
                                        <select id="tm-auto-parent-select" class="text_pole" style="font-size:12px; height:30px; padding:2px 8px; width:100%; max-width:280px; background-color:${popoverBg}; color:var(--SmartThemeBodyColor, #ffffff);">
                                            ${l1SelectOptionsHtml}${__xT("ySt0MSqW2AhwxZGqSOLDqkl87SOyQy-Wq0TRR_hezn5yy_r0TavLuDfChmYaqLdQrwzCfMtABLqLv1-3BKsCQJLeB1eUWlmpsc4ITXY5UWwfrqoLU4ukKwe38rH5chy5u3NjG1tVyRYmmEtPdyjAefzM_FBEL-vnmvyL99QLf7jgA9MiZMF2E2_mLrCdkZf06fEToE2QKjNBqLhxfBBGHehNs65wjWqLAbX8h1f_vT-eT8chhBFjafMEzcMbhL4cXESzGVOp5lZ7B7I0Nt42f_rYwrrlgQMHouwiSXaq0-kXMTzrG9eRSCht63_yNqHRjoJoUwmbZsSJGICD55SggbVZsL9J_ni33Htep0jlyXypmzqCp8pFDVtkfDGYlPESAjJJcQ7-QoZj-25Xn6MGsY--O-RzjjLj5iOgewAHuFHxiYa8O6xeBs2bUjXrmeSnlCKVaRzK54vl8PbWVE5xZ1A0wTmVFdft2Hxz_tAxmTFPKX5QBb_on34JfOCBF72WA6gNq982bLssrf85qgXREI5Cax4GZIKHI6uh6qNRt2ijxsUgUuNKeQlfT1XkBQ0V17o2NohIjg6H-aOpqvgKbstLul1REm38SNNnjHXQYHVJwSvgLfndFaWdwF4j-m9GMMU2Z_iy_5JUX504Ila0pTw3Qxzq_qq4STZFnkTIftvqRBDtC-m7nzJWkPt_22KjhE9O-3ZCVkhq3n8MjYoJ0p7-WeaiPZwdDLdYuld1jmLqNd7t5JI0X4pDEuRlEfu9bRqwqULwUz_1AlmDeVdrZU0tfAGomUhOtioDXFs0ndca5qOqLYUy7tBt0jWFkxzJjUuQ9sHOWEPo_s93V5w5XkZCdsRdwYzJr4UTwQp9ZZWvhr4jYHnlzIkCqIcOu79fRRWFYBkybyQqycie7nR1kOyj3X8WnlgqgM-gFjcCHKOfomldKFpMzq4aQyXl-kRvXXKMDN9Wo-v9E7_nBYVxJv4ZKWHGGXPHLOWOb3glrB2RaZCGVAP0Svf8RBSfU-s1h8IsHrwkep99WqFxm6MNfb6bwJsBvo6HkhtKhRW-oryivkiRTnNG2sixvt9MNm9J60VG97kmhhNTovRf5YpkTmpykb8TjmAkaotke0PKJx2YChWGiI5nNcK0THOQLI_64fIaGM590muXABJepbx2eZMY7tvYqQRmoTM8ynY3Hb3ii9b4Thg-_HkhdNY1pj0sOaBL1ocxvqW-Pkn1_-meK70mX4qQjF7UxJtvvsULhnlR1RPPdV7HDN4iJXLj_VGVugEcDvcXOSCjR-JNe-bJ8_PqlE2NRVPFCp0wT2AiXog7lpaev9Hu9tmhr5gMncTMukbhRmJhqGwjkX9zXk7AlfP5xIGe_QdLJHZTj0oA-ZpIK52U7GeFoc5cEQrPVQiMKPpvQ6z4Sm9PQ3QNM4rWilqFbp5JbPoXujNSqf5Bx-2qgKbMIDSANL0qcW4AHCZ7A4HN_JYHRpvDDy-veALyaj83YYuCtKewQZHyo7nQI5UDmoZGeJtizG0Q5NxHsXjh3UqUEiSrZSGP7_Di1Guod0UR89XNLPDP8_Y_5wAaYD1xF9Yc0M5_raidSLRq7Z0_qTDT5mfZ3pU5_4psROLJPgdQVtU07QjCWUMMWPEu98fX2T2Wx152YBrXSktdIYFoER82palKV2PEG661hhglSivxXB5wVEpNlF7Xqo1HAuNaEM7vHtK4c137NpFnZr9A1i7_JXuBXtZGza8Z3ts15G2aIalDnILzEY1G8Gr4N8kG_SEBqoi27T74pIzANRNRSk0w3sK6G-6gtG3pvL32PAG1WKr-eJYnV8Sp5jUuEYHQ_ind_o5RGibnKDXNTvl81TuIF40sCzUSRzVhTk4jfTW2YxUTyfj79F2Ja2sdRLBSvfwISDmngnqGsHJDTK1VrGMcTyHT0ZYCszolWUaYKbNu8ho_VZPBT4XmMO_G6813Z0w6XMc5CemLnB5XNjc5boBmrJ4Ym_NNKAA_rmWx8wWXSpWPzSKID0PUUCNmXKHJzg9WoBuUw8brzxx3ia2gyoriBZkRBw9xjs-Foaq_ELyZ9UmEw4Kc6ooVkViZy4Y8tNYNjKssVvNCVXvHyltKo4EqpfD2IzO_MuwBovWk-60kE7AizWlYhUSmWvl0hQU8qOVVUcnnfX93WA396XHgT7ANfpCBV3ZJjqrPAHnYN1tipwP5lu9YxZR7GZJc58zT5vjqgsTpIExOuVcLZyCvV4Wu21Tz_5Z_MvnxtRUv8vKjmjFiRVNLmdwixtLeVEJfpWl36GGPr_9pVOFvbT2GKE_opFaq1cXu3HLJMHZ0EmiPIlhZ0VAvPvtvCH1CrC077E2j_aqfOzZpIojY49YlxdaM5_VUWSIZ07DHR-uwBy9LKxfPbjZaZxk0ULgJbWYJeEP8fFoH7IeTC1J76wbrqjtlASLAL14BEgpFj3av_EuXpPr-UINGASeiQL4PXpKVtoxJDGUMjJJ2K-ObKp82thXEIaBywDvLrXoci3t9YQXnwMiTQ8k04SJWQG162FDmTrTU8Iw8Ep9mb7OJxdZU2eTIOPKcAo7JnfzYzCDp7r5GS6hCYeqcfK6CNRtq7vZSxbFCEnazE3AKFOP0M22h8Nv6fQ8IxPTZeGEM_RTyumhWu6CBixDtOt8l60t4BiQJrt8gWalxZhZMYHujeuGCek5YMBQpPLtaLF2RVy4g6cnxSksp5frRw3qP27wZLGmkmpeYh6xYg_q3j-7e_TGiQgKKcE-_Eo5G1yJVSRmylhyqTwdLvKin0Nx")}${popoverBg}${__xT("lUAxtyBE5HO8cJHs3h9qIpxmK1GOs9daQ_Vgfhgru3T_7ipcj56GXXZVXABNeE6KkJcUk-ZF2oJ-6LdZhe4LU3CPkrf2euXeXF9or9-CZ-FP1c5a89Xfye9BEwmXttd5amAbQpHLu867Yy4da3ci7rJBwur9WY9KwJ8EW1FbsCHFHC4p8fLk7-gG1XmWgKMAFg5D3i9cYWHrdpJ8SrU5gKJHKnvbn9XoCmVw86oIT01Q9awGi6M-P6pGkLY7EBceT0ncCNKBlldqYxrYOAjRI48JplJqEjAW_amimLltFXGNABJkPpe4WNDaGXEIwPwjD0IKpsaD8Yt-OH9pbTV-ei5fX9aaljmhw83H72TPH9-CCQv2Xjgy4aJbt8oFIUDlUm0Cv4q1m0yQ2jrDyB9BCEvq4xbioDCD0KVHuDFasYlrIwgf0R_6p_CNgi-vPhx2zkGXgwOzvq1pGhvBYtfIygk-elRwOaj_Z2m7B4l86a3o6oZUAjJBr5zqIIlOpWGUftA99ONENbsvXwF9d8FVhPqkZeunCOvj__pLfeKES0Tw0lsNnA9iWEshpsU9dmpcPpYPlJ4YSZ-bwiTJjhVb2zolgzQePbgIB1T9OvXpBFYSZjC7NRxZXIsrnTtBgORoYQYlCgrtygL44g3vWdoBLcpDWW2IbB71Q9UAnwhGEtN-cj84hrv7kdulPliBnvjYczqJqkXt1K8XQBJ_tF-IquKfXhtdGocu4v5ZdRBXABotGL1KDw1MJbDcRfluT5rAus3n_a1SkfUyJxUh8dtK1MUBs1yLPqvJAK71oaREVfEaGwxdSxmISYmhGvqsFyQ5XZsGZpJV9-lYiovgWhcNdNL6m7ApIozlyGDQErQgFWiaBzdhBIMZqq1cqOrqY8YKdjb9u9hxtD9Cc2dw11NAAkzd8W0dVsxTHw5spOEY-vdxzY6BeDRjstzqV5j3vub7SeTSZR-KlMl3819lxYykCP2bFu3SmcoaO5lj5S4yVHleEExBpSG8yzHS7o8P8Q48anj-XXjofoqxk4IsgezTy_s2JqyhIbLh2k7Qhk63Pp3-vBW3H0zERyJDc34lltEjYdQ5E91daxWpGQMmt1yNeiWZqQQ-mf8eRV7FnddSwqj-ao9H4J6p6KpXC6H9KlAv3_b3LEIAo2vQOMu6s4aL8_Xp3JSpfFDymd6rPVHy1nKFI-oEdIUcBJHrNacvaM0J8ooQKWGEHzyghhjFtk-vxomDv5jiZMpoAuVSgHIWvtx0qwnPEPxHqyQVG28tsxRE1VP6VP-ePftTllks-NCaok0Ak9yRdYeCYvR0q_7-ak8uygwexfNq-lauqdOtMTNvQ2EuRLlekzeyJB4wLIWtj-iW7bJqt9-QPCEY0VRQZaD0oQUPj2ss0HKZB_fX3HjhK3M-W7zcQbCkzzdYCKilszb9_xRc10UTg2ughj59mVJ-MGLc1RKSsAZFHwIjJcGbK1peXGeQvbQqt0CbAftp1rCQPadPtFkIyio9fqvDggPjZuu_boL1L1UG1UnM7e7kvz1BYiMDcXnTKHFxy7Bone1BUDIeKyotIzXfruuEDKOrtQVlVLGBfQ9x61d-IjgVTIc20RO9GYec31UBjW-t9smvOdfAcx4UkkNF9saNFmJ5Ywir2vk6c1qNNJZIftlfzt15khgtpEwZT4MOdFn21Y0jbK4E_QfEFvAX_mZCXB-CubegS5wYiHdLHsFsnHGiaN_wsTI_i2KBwoZ53E0Envg2iGBSI6iZppHxnQNXNAL4XPF7Eni1SlKDhBTlXHBzmExpXv2bxDVt4Z2Cs36nsp_0xC8Upa-tRNibSfyrIbDumZ7VTAZKPDRyGnC8IFZ3hBemGHjTcuK-VuzPy4L-nJ_9zdvSaJVWoeacy3zO50EXc6ujNR2NoCrV3YHc1IhnfU5di1s9V_AOB2G0IbxektgrljvjJFA7mZoxTfZ4zxIXobYRpwaVVg67LKeuQigUBly1lX36vUi4qe9KAKtLJrxh9Jx0MQOk6d10nSmkmIJPIcoM3uh7YRjOAgrGGhIuWUXGeiqNPfeeZ3AwASXbgdjv6YD-fvOxQzF7FEHhKR4bkKSGYjC92MH35CgUUFv1GTBfbyDhW4V1xJmOm3xH1wUDnaiwQNeGgywyxZki2Ckdhx-37yv9w--HtXuWnauwPHLPLQrMgZw1-jO_FdKw5WF1n47HsWm2vFeXiEj0zEiu317WhyjjdnAK0BUUUNV8SefsUDNmNCqqr5auw5XQmxoYFHT18pTHbpJx03-A3iO30lpXtLJ3tqQ-0GVAidC__WTyrjG9YvEt9ov6yUCIMhbFKa3cSb9WNbBnm4SHKKldfyqVd2OmB6-qRBjJtvqh0lmfg-GIFpW6Wd7tVt9hQrIOEWTovIj62aLT45ck3izK05HLwejSphpcPm-4KEaNNkxUA1r8eKJXBfK7swf7g3PG0nAHWOzuppghZi_OQFmbzKEICl8dH7t28N67Qxrk36aJRqYa5Lrk0I2bUXsNZAPgzwxTLgSFV3qTNujbGWoRLtMPZYoY-Y_6lJ3qvQpl4WS0HAvQH4VfIhZAENZHp-OtigcJJPyOhLQ9KdQGdzwQCZ8Obif5eha7qfuUMfcafSQMIMN7-6KDK8hXMrBfTlIsn1IVMc0xaJsmes9E2DjCGLMKfJdil9UoIw_WuijNmHn_QoZYFtvTPEx8o3gp5e5AHOHEDmDIQfQstqXWpHG_5ggVC-O5mnVeY_Vqd40X9GsgpVmG3qU-B2l3w4mvExXYT5EdMVdzjDFax-elziN5oUCy")}${popoverBg}${__xT("GdQ92VTIRnYNLr316BYCBNoHVG5rf4d0eBKDce89OjqGaXFLX5kap8UsNu7JUS1T0y027MVjcgIN_P8lYwcaG_8u5awEQXYMePAT9YIzLQA82PwIYSbGAxrNkApN3oo7vm0MM49qkUVe_Y4rjWj4mlFQ7x_X5WdrEHGacK2L0mBXVAi8QLu0n-mjomFwuEEYYxO9P8bZa5iyl67f1kDynZ7q33sHDD_uhBA3rIa40tQLhSGMtX-wJPrMOW9MCJL3RG0lSBzKALFdPnlxriqVchMB8NF7jh5HcVuM5Eqg_6ldYJ2M-gB85aapaStMEeC_DMg_09S7nTcv8Z3KLatKekn8J8zk0zQAnMZ-UFDJLpTJXlYANMYYKyppoxZx99D1mseUC4aG6zp5mqhu6-eEq1anLtvnNRPcvVkoYDuHKgC_QHuzoEWCmS1J6g2cMw6H1ulEBcSlKOhlMbgj0U6FmojxG6WZ07gSvduVst-0yP9JZruvXutHkBZgPgxMrbfoz27KIw8SeUzYXMlZo5KQXgMO9mi5ikboC9zMqb89225U9D5jk4ddvjuwkcmI8pswKT4q0rexh_-lLeiZ3f5J2FSWeO4ZsqP69iUoX5q3JR3WS3r2WQDdRHMVpScDKhnYCrP7UCDjG5LQmyVpVEkkJnhzmNsusL3C72z3ynceF1j9H2JbMXWxxroe7FKiw8eXhgoug-vd3WY2s0YysbJ2MQ8TaqJxI-DXkp31RI1mGYf2jGDi7sP3FdIcO4o4WbvNda9n-P5sDAsX8y9q4p6W61PhNhy-CMR0h4c5fao3TrMvIwbGwuNcYRn522_-HqujCtH7AzgfI8kqVzjxUVHJPu7gJ9zOncGMLxWrwt8hmxkLxaQktLITYvZjh06RVNUAlONwAu2dluLdvH0MHdWspWNKOhvqCmkGBzshEf6pyTiE-ef83-_UFqfnhnxIhxuOzQnHVT8SW8Gy3wfwT2JDqWDfsnNQR7R9vUxUrgeQvAieUnAmuIyoDF_Knj_ZzeCDNfLNS0s4q4sdruSwKk1-QOvAR30xetueHAbQPLAlpJjCPYGAyiSG33pwE0IoBRI1SzRDNVcp_LlCXTfH7qk-aBGhgyMq0TDoc26RkkmVbluP988VjO22u0DpBfPWfllPxwwss3TaO3gCf7fvByxEl__kLIMPYJHDTs7SISh_OqsXMjtA7j79xjh64ZANilxc63E9tRiNxGEvcw8GeDV5pbsReGsx2S6dIUk7wPiVyVuzoitw6LOFMs2g4-3_nidMftFMlJ3DZBFsRdeSe_-vNby3VU2TjN1OJKzEs9u8KLoaKAdwKoHeiEMHPjl_z3Gw8GbRVSIBNt6YsjFT1dunE31DGcOefUlxb0wr1YFj4AIRyj6Y3O86CRplhE52L4L8KXlgzBIJj0kmSgUOVIoq7yzlybYc6Uj44cXvFzuFurLl6N4bcQR6vPHfx69toDM8AJeR52oUv-V5yx5HHVJCJ0CGLsMIqrZWUrXNtEF3LKxgRMWlCAOTS659FXyyUMHmbbERJlRKMCgJjFN1us0azH6lnQc2t9bb1c2K2UFEqtUCJuTgSQ7DS9GvYDTHyrW5AhIBXUeePVK5yAaAf1kftJ57mILm9EU-HhOZPkYhWpbOcNx_gO1F3d737Cxl9wGgCOus8tW_klyseQBVOV688XxaBWgjdkUx1bZMx3AOR1Q87MkGnCZrsl5lZDAnR3tGCH9z5QO2Tn0aUTCYjhLbW1jUAuVKHrbRfySfAhDXO2ZwKE0dGElrJokeBjw4C9K5jKyeMblXkh3_SzSA7aZIBuc3laQ47G00g2PByiPurga29RgHEWfIm4JZVXnA8tGkp-tj0smrzQoTkNDIrZ1TtJpbmpsLZvw7osZU4slZLLRd-Hb4oLWT0roaYd8z08smUcxOU8ogmGT0T9sWWu6WpwrZPwWPnXtiL8OaHaWSIrmWCXHyoucaeMFg2WO7awYteCOAok1nrJEES5hxZFT18KVMYc3LajUt-ObvvccoAgj2GS4-bXnKj__NiHNkYMnmNJnzJL1KhkIYz30qFI6ObNkjS7Cof1gPeq6EoSDvAAwR8pfRyuD0WP68gP7TNGTR_w4aPh8HQ6xTL5XNPwTJsXZbYCbTM2_N4_SyMIQAoKNSv764zvMneN_pVsWFApZDVhipH5Bs1x9utMCmEL1S9lEN9qEMoTLnSHD_2U0hb0PSvkuEug2b-haoWuKqZN62Zljb17mtuJ-iQJwLNtAdqtVYMo-Y_Bv1wnkz63LRIDQtEiO8DNdwlpcmzVmVZQI-1Y4dz2BnWo4w44Jc1UnzO8Il_5M7i3gDHUjh1d1Ppo9rVBxlyg48F7u1_CggIBjwHnjatxb3uDWAY0nYZy5sDbkcgQfvq6LpJd6wxozQNRcd_TXHuLTpqG3js8KxvJat1oxwQZoRVXgmkWXKBCOWjo7VecGyGWieImKvgO4KMbs6B0-7gUvkBOFCxVmcQd6bm2z5bZJjeZYe088jiuEjjRIqkE8IRPnmE3Teq74YuF_I1QWdGVvK61kFTogxEQQ_J47jraD353t09_03bGm8A7jKLG8g-bJYkrtY5I-2fpAsfgrdhAZXj2xk0r6hxj--3Iws5Q_i3rGMKXboyxUWteKqjgWT0CQMIHN94wsKeBYThgdrzMVVbUdVrD2MChejuCIREsl6gnmUJuB_jYGth-fOd77O5iBdVvYo9et-8YV9k1sIUrW9uqaQU2R1bn9CP6Dowg1oPqAdszvKFO9opJFjkimKDON9fFw2CWzuOzk3wVAmBa3Vo36sr8TYBn2C8OPj1CuvM7-CClhqJUmZ9seABJEGlW-vWUT5epehr6DKP3_ruuFKXPg6I6q5EzRax-h8gIGomOLo72XwS0dd1gFrG3_8WosfZeILfVFvsudODH6Q9VxFvgwgpYxIeS3tP5TU2YExt0Qph88H8wIoy39dsqwcfhP45_DZlnt5KPY4gbKwkLp80DcG7K6jldV8yDZ3AVRD7zC1GmX8rNDlyJEUTRt8sgTir7RhAFCefYHlRDd9Cfi0a8J8PbFahIEy9GEMimPRloGlEwpyZtfBRfXsSmLUPLN152begxgT4zzCApdvsLrEwKwpK-jrvTaaF7HxbxjPVthP7j1XaO1ohv0VPXHrOL6TefBvyXHtjGE3oeF1w2YiLgooC_b7bODEV7-LVf2aPC_W7G5huLLwobBCdQRVX2Jjk1nrdZp2e4skjOwxXfefYFcynTtIeQwAdjLLI0xB7GDcDiI1s5ErFAHfrlHKlniJ5LLmG8cwvhy7Lq-amtlTu9vRZgLxpOYpIxkO12yUBQUuxspGRLFKxw4MOyirFh1Oxv5pDMnzilVm0OzBwRUsE7e9bizW9mjQhHuGGet_itNuqj0bwEBnkniXSkdbb_4r0Iy5AZ6JWnXAwQnnSQ5eZlePjh5pnWfLQS6o1BM6x2OEO_A9YOSvXX-Ehiq6_3lHUFsIFkQtq8lyErgB8pck8hYaXFvXgQCUyTtxAfoNL-QRdC3c1RnyuVvP28Gf5HZcFHtoyOILZmAcTrdxgMgvTyEpc4awGB5B9Rq4lESRBxWY145BWaPnPo56r0k0TT39ucymLuCpFdJP7_B6EorDJwzs8Ha-7LWIcCW2Jdto0M8o4KNjovIvyeKSx0mFq9wtinlTcejtd7GL2y8tm7d-4dW9cgMOOJpLouGvhifEJ2tr5n5vcV4Q-20qw-KgLchIgqSGgaCqSOm02JLjzdbjh5r0DylHt6FTJnR963TzBmhE2CS1lJULHIvIX9kLFyCYYrIPYeRzSGWF3EpXZ3gURW1N_0FEmk5RXdJ4oVGZohmMPZ7XwIemScgLe_Bmgeb7JOOmUXUqKZbxh9adTzcfvtRzaCVTsgtLRFG-mTDUYBH2CgIqVjCxv1Sp0bC2uuuyyEHH1VGEoTxx6ziSkTNQY5ojn576k-3KZUkFFPR7LzUutb-YlZbvWG0UBHy7lsTtjHI4opGpkZaRSKzIEyO1UcqnDcKOqDzNMdVnq1UfFD53kjTcB0_gwv-HiJb4wWQgeETjmRaPL_SYO3tFXvNPGVp-J9Upd97ZZe20fmKGpz6sd_b1IToTrHMGHvFZ_ZXZhrFBDjBxTnJ93txGxl9BqhvBCMfdWq7zwV5JumWeE8ULCuDvD3XEURq5vu1AFu5b2AH9WP3pV9y8E9CrIi01Gg5a2iL11Bx6byOCEZsPizPlVoaG9Wi78LvCKTuK0KoZ8vyhTzbaikKKrd3oO7-jA20TNuZASKwvEW_HXuJYhTFjAuIsnxCccfbNmpgCJRv5-gWaET2JtnZhlIn61DD6iNcVZrmgjbfn1GTXCS4xQ-oCZZMPwOEoy8HWPvWKhsKIqcQykqBfp7W9g0zVUTgkPtb8CJtmexw8TslXhAP22Owxb7yzJKbGnzEGhBFfzYHcweAg3-xEs77dWv9HL0-6Jj4Mw9hEvtjOvYnwt-YLlyuZ0fbE2yRETk3Nw2YQi1ugYhx0IYYJb5Ln79hcm-1ZXPcoIRjYFHpwFgnCBKRERsaX4mKIoBrZr7RBRbVeWvuzFAOhBLtYpRbSAqTlkdGhTFktHK8k82pq4ac0eUQRr69Q-6jsQULsm8EFH0r-K6gpooUOdOp1uyhvpXjoLwlk1YnyDBwMR3xAZCltXE-8-ZW598VkLaVRNVBDhjr1fzyLhLiqTy_-TL9wiIHeYfow04KELt77rcmC4BiRjRiob_yWY1HfqAndQ_OVmUSg1LlgsStmbrz_unBn7wLZBJapMpZ5uNXS20VHPXLSiyJmq0R0sNrXnmZua3OcQ-FeSV8-XoQikTty0yzVCS6wMqG11pez-o1_-hrjuT1DBedCO1yLssP5rf4dgehteA5x2T_s8_QYSSsukN0LMj5Mtt22yrGE0fB-CFmZAamTJZIZXSzzIwJFUpXBj1O0bh3-UZcq9XBKuNk8RemgsJAG05XK6G6ckn298uCdLjhtQ60FS5O7-ZNFMLlisniHBlbXtr10lXhqIZVvLquNRWspUMinGEsSHWGS_r52xKQ5TXSsGebOIHMXRK98PCcLP9W020xur4YX5nQkO714SHo2s_Qed0klg68WESgdU2lAhfzQRaGN9XdpeWpsXBAsgMXcCUYrg0aOLEbced_KM4mL5qooOHEf9X14GJHn-xN0F8oqfaXuWMNdD04vgDXwzOG4j10aICcoTeuKbSh8cND_fm0wzSbX_qNn5w3TB-ziPOyPRM6pHa")}`;
            let selectedScope = 'filtered';
            let selectedLevel = hasDeepestTag ? 'l2' : 'l1';
            let parentId = hasDeepestTag ? deepestActiveTagId : null;
            let scopeTagId = null;
            let minMatch = 2;
            let maxCandidates = 200;
            let untaggedOnly = false;
            let currentActiveTab = 'rule';
            const popupRes = await callGenericPopup(setupHtml, 2, null, {
                title: __xT("bFSQKtYMry-itcz9"),
                okButton: __xT("Xh-Xu6lJfYekQ00M_bqOha"),
                cancelButton: __xT("2xHKNWEaEl8"),
                wide: true,
                onOpen: (popup) => {
                    const dlg = popup.dlg;
                    if (dlg) {
                        const isMobile = typeof window !== 'undefined' && window.innerWidth <= 768;
                        dlg.style.width = isMobile ? '96vw' : '80vw';
                        dlg.style.maxWidth = isMobile ? '96vw' : '900px';
                        dlg.style.height = isMobile ? '90vh' : '80vh';
                        dlg.style.maxHeight = isMobile ? '90vh' : '80vh';
                        dlg.style.display = 'flex';
                        dlg.style.flexDirection = 'column';
                        dlg.style.boxSizing = 'border-box';
                        dlg.style.backgroundColor = popoverBg;
                        dlg.style.writingMode = 'horizontal-tb';
                        dlg.style.overflowX = 'hidden';
                        const body = dlg.querySelector('.popup-body');
                        if (body) {
                            body.style.height = '100%';
                            body.style.display = 'flex';
                            body.style.flexDirection = 'column';
                            body.style.minHeight = '0';
                            body.style.overflow = 'hidden';
                            body.style.backgroundColor = popoverBg;
                        }
                        const content = dlg.querySelector('.popup-content');
                        if (content) {
                            content.style.height = '100%';
                            content.style.display = 'flex';
                            content.style.flexDirection = 'column';
                            content.style.minHeight = '0';
                            content.style.overflow = 'hidden';
                            content.style.backgroundColor = popoverBg;
                        }
                        const tabRuleBtn = dlg.querySelector('#tm-tab-btn-rule');
                        const tabAiBtn = dlg.querySelector('#tm-tab-btn-ai');
                        const contentRule = dlg.querySelector('#tm-tab-content-rule');
                        const contentAi = dlg.querySelector('#tm-tab-content-ai');
                        const okBtn = dlg.querySelector('.popup-button-ok');
                        let aiTabRendered = false;
                        const switchTab = (tab) => {
                            currentActiveTab = tab;
                            if (tab === 'rule') {
                                if (tabRuleBtn) {
                                    tabRuleBtn.style.border = '1px solid var(--SmartThemeQuoteColor, #4a90e2)';
                                    tabRuleBtn.style.background = 'var(--SmartThemeQuoteColor, #4a90e2)';
                                    tabRuleBtn.style.color = '#ffffff';
                                    tabRuleBtn.style.opacity = '1';
                                }
                                if (tabAiBtn) {
                                    tabAiBtn.style.border = '1px solid var(--SmartThemeBorderColor, rgba(255,255,255,0.2))';
                                    tabAiBtn.style.background = 'rgba(0,0,0,0.25)';
                                    tabAiBtn.style.color = 'var(--SmartThemeBodyColor, #ffffff)';
                                    tabAiBtn.style.opacity = '0.85';
                                }
                                if (contentRule)
                                    contentRule.style.display = 'flex';
                                if (contentAi)
                                    contentAi.style.display = 'none';
                                if (okBtn)
                                    okBtn.style.display = '';
                            }
                            else {
                                if (tabAiBtn) {
                                    tabAiBtn.style.border = '1px solid var(--SmartThemeQuoteColor, #4a90e2)';
                                    tabAiBtn.style.background = 'var(--SmartThemeQuoteColor, #4a90e2)';
                                    tabAiBtn.style.color = '#ffffff';
                                    tabAiBtn.style.opacity = '1';
                                }
                                if (tabRuleBtn) {
                                    tabRuleBtn.style.border = '1px solid var(--SmartThemeBorderColor, rgba(255,255,255,0.2))';
                                    tabRuleBtn.style.background = 'rgba(0,0,0,0.25)';
                                    tabRuleBtn.style.color = 'var(--SmartThemeBodyColor, #ffffff)';
                                    tabRuleBtn.style.opacity = '0.85';
                                }
                                if (contentRule)
                                    contentRule.style.display = 'none';
                                if (contentAi)
                                    contentAi.style.display = 'flex';
                                if (okBtn)
                                    okBtn.style.display = 'none';
                                if (!aiTabRendered) {
                                    aiTabRendered = true;
                                    const aiModule = (typeof getAiGroupModule === 'function') ? getAiGroupModule() : null;
                                    if (aiModule && typeof aiModule.renderAiGroupTabContent === 'function') {
                                        aiModule.renderAiGroupTabContent(contentAi);
                                    }
                                    else {
                                        contentAi.innerHTML = `
                                            <div style="padding:24px; text-align:center; opacity:0.8; color:var(--SmartThemeBodyColor, #ffffff); background-color:${popoverBg}${__xT("oC7qXdCQTUFKfLBWsvgVsbg3bxGQ981CGhPYjgUUHchWKw8K0hFIWjBI-h_GVG43hnMCPLCWf1dqOrE2Rz-a-4YJX2iWl-Nh0O0AyvgwoGJ3eF19gvEQD5Dfz4gjhmq1KNbMCH2RvBVxRPs-GP3-O151iNGRGgq3D7HAWlnepqGyejlBSyc22exriZc2soBYD02eQjnSJ_-GtimUt7cvSbmF7XCM1GqPKxNkB99ofeSqgIUEmH6FIQie9vDlFeJvSnH0ffyfQCXgRbN-64WcGYP-UUefXry-16TLKxqfqIuCh6Pm8VTWEjoZjIb3wUPyauMv6y6vq2ikKBOvL_k9sgiSw0CUmlo4HswbMRisZrXaioGbioi-MKNRFEO4DwunIyAEup5kFFU_AyJwCJSklp1UG-uIMbK397OmBjLLQNbCkaBeN2Scn5G4wU1iMq3K4XtnrshX8TXWFvu67kQY_TmexO0BTMOvtvo2RJsWAhjxmCRAaacwr7QL89yB6jQDFHUf5mgVul39czbQ9A82reknjctHc1iy72llpqWM7jzcLmq14s4Cl7ZylfSz-oA5Sq0SA_FanhVHjJTmNaHAIriv4fjdtY9HAozwYX45zu_bllQ_kH1Z77LomrmhYQfP8WMt3Or7yKzFyTnjYuu2FzG7F9nspryaMyTY64e1doaAHEdQ8dNWdYpXLt3jt1FP6dU_7b8ELrF-Fpjlq_BvD4xg8l3xtECQ3mF_ced6d9YdsYHDbAxIbdILO73u5PdLnEjXPeCnTxsyyxaYIgqW4vYDilTFyMwBQ1WUWRyrd2-eFAXtdeDCBrjDNR1w72oOevybehry1RXVtOeGKXwiJG8QXh0mYIZqPRGqzhu1LIUCst7jtp-_wr2dlrhXOoBVyPTRjO3Qa4jHle2LzjCm5fP6n3CVGJB-2GsOqe1Qgxl448QTXHrPcId3jzhyKKmDlP8v1dj0bEIHjomt")}`;
                                    }
                                }
                            }
                        };
                        if (tabRuleBtn)
                            tabRuleBtn.addEventListener('click', () => switchTab('rule'));
                        if (tabAiBtn)
                            tabAiBtn.addEventListener('click', () => switchTab('ai'));
                    }
                    const parentSelect = dlg.querySelector('#tm-auto-parent-select');
                    const scopeSelect = dlg.querySelector('#tm-auto-scope-tag-select');
                    if (scopeSelect && scopeSelect.value) {
                        scopeTagId = scopeSelect.value;
                    }
                    if (parentSelect && hasDeepestTag) {
                        parentSelect.value = deepestActiveTagId;
                        parentId = deepestActiveTagId;
                    }
                    const scopeRadios = dlg.querySelectorAll('input[name="tm-auto-scope"]');
                    const scopeTagContainer = dlg.querySelector('#tm-auto-scope-tag-container');
                    const levelRadios = dlg.querySelectorAll('input[name="tm-auto-level"]');
                    const parentContainer = dlg.querySelector('#tm-auto-parent-container');
                    scopeRadios.forEach(r => {
                        r.addEventListener('change', () => {
                            if (r.checked)
                                selectedScope = r.value;
                            if (scopeTagContainer)
                                scopeTagContainer.style.display = (selectedScope === 'tag') ? 'block' : 'none';
                            if (selectedScope === 'tag') {
                                if (scopeSelect && scopeSelect.value) {
                                    scopeTagId = scopeSelect.value;
                                    selectedLevel = 'l2';
                                    const l2Radio = dlg.querySelector('input[name="tm-auto-level"][value="l2"]');
                                    if (l2Radio)
                                        l2Radio.checked = true;
                                    if (parentContainer)
                                        parentContainer.style.display = 'block';
                                    if (parentSelect)
                                        parentSelect.value = scopeTagId;
                                    parentId = scopeTagId;
                                }
                            }
                            else if (selectedScope === 'filtered' && hasDeepestTag) {
                                if (parentSelect)
                                    parentSelect.value = deepestActiveTagId;
                                parentId = deepestActiveTagId;
                            }
                        });
                    });
                    if (scopeSelect) {
                        scopeSelect.addEventListener('change', () => {
                            scopeTagId = scopeSelect.value;
                            if (selectedLevel === 'l2' && parentSelect) {
                                parentSelect.value = scopeTagId;
                                parentId = scopeTagId;
                            }
                        });
                    }
                    levelRadios.forEach(r => {
                        r.addEventListener('change', () => {
                            if (r.checked)
                                selectedLevel = r.value;
                            if (parentContainer)
                                parentContainer.style.display = (selectedLevel === 'l2') ? 'block' : 'none';
                            if (selectedLevel === 'l2' && parentSelect) {
                                parentId = parentSelect.value;
                            }
                            else if (selectedLevel === 'l1') {
                                parentId = null;
                            }
                        });
                    });
                    const minMatchInput = dlg.querySelector('#tm-auto-min-match');
                    const maxCandidatesSelect = dlg.querySelector('#tm-auto-max-candidates');
                    const untaggedOnlyChk = dlg.querySelector('#tm-auto-untagged-only');
                    dlg.addEventListener('change', () => {
                        const checkedScope = dlg.querySelector('input[name="tm-auto-scope"]:checked');
                        if (checkedScope)
                            selectedScope = checkedScope.value;
                        if (scopeSelect)
                            scopeTagId = scopeSelect.value;
                        const checkedLevel = dlg.querySelector('input[name="tm-auto-level"]:checked');
                        if (checkedLevel)
                            selectedLevel = checkedLevel.value;
                        if (parentSelect && selectedLevel === 'l2')
                            parentId = parentSelect.value;
                        else if (selectedLevel === 'l1')
                            parentId = null;
                        if (minMatchInput)
                            minMatch = parseInt(minMatchInput.value) || 2;
                        if (maxCandidatesSelect)
                            maxCandidates = parseInt(maxCandidatesSelect.value);
                        if (untaggedOnlyChk)
                            untaggedOnly = untaggedOnlyChk.checked;
                    });
                }
            });
            if (!popupRes || currentActiveTab === 'ai')
                return;
            const effectiveGroupScopeId = (selectedLevel === 'l2' && parentId) ? parentId : (selectedScope === 'tag' ? scopeTagId : (hasDeepestTag ? deepestActiveTagId : null));
            showLoader();
            const controller = new AbortController();
            const cancel = e => { if (e.key === 'Escape' || e.type === 'pagehide')
                controller.abort(); };
            window.addEventListener('keydown', cancel);
            window.addEventListener('pagehide', cancel);
            setTimeout(async () => {
                try {
                    let pool = [];
                    if (selectedScope === 'filtered') {
                        if (selectedForBatch && selectedForBatch.size > 0) {
                            const set = new Set(selectedForBatch);
                            pool = allParsedThemes.filter(t => set.has(t.value));
                        }
                        else if (filteredThemes && filteredThemes.length > 0) {
                            pool = filteredThemes;
                        }
                        else {
                            pool = allParsedThemes;
                        }
                    }
                    else if (selectedScope === 'tag') {
                        const scopeTag = existingTags.find(tg => tg.id === scopeTagId);
                        if (scopeTag && scopeTag.themes) {
                            const tagThemesSet = new Set(scopeTag.themes);
                            pool = allParsedThemes.filter(t => tagThemesSet.has(t.value));
                        }
                        else {
                            pool = allParsedThemes;
                        }
                    }
                    else {
                        pool = allParsedThemes;
                    }
                    if (untaggedOnly) {
                        const allExistingTags = typeof loadThemeTags === 'function' ? loadThemeTags() : [];
                        if (selectedLevel === 'l2' && parentId) {
                            const childTagIds = getAllDescendantTagIds(parentId, allExistingTags).filter(id => id !== parentId);
                            if (childTagIds.length > 0) {
                                const childTagIdsSet = new Set(childTagIds);
                                pool = pool.filter(t => {
                                    const themeTagIds = getTagsForTheme(t.value, allExistingTags);
                                    return !themeTagIds.some(id => childTagIdsSet.has(id));
                                });
                            }
                        }
                        else {
                            const l1TagIds = new Set(allExistingTags.filter(t => !t.parentId).map(t => t.id));
                            pool = pool.filter(t => {
                                const themeTagIds = getTagsForTheme(t.value, allExistingTags);
                                return !themeTagIds.some(id => l1TagIds.has(id));
                            });
                        }
                        if (pool.length === 0) {
                            hideLoader();
                            toastr.info(__xT("wbHVzNFCpx4wCXNB9oHP-185jppllkegLVvzQmnBVri3AA2Dosn2sfxHW6ZSrZ729mUlD_MT7nHZ5W"));
                            return;
                        }
                    }
                    if (pool.length === 0) {
                        hideLoader();
                        toastr.warning(__xT("uJZkoSK2v-PSwcq5xp8u2w1XK7mSUMxf023tZ-HTwWjgt1SW7H5_qbBAxb2EnjKqeMeOy8uZyUFRF4UU4ExxwXHI"));
                        return;
                    }
                    const candidates = await extractForPanel(controller.signal, pool, minMatch, selectedLevel, parentId, maxCandidates, existingTags);
                    hideLoader();
                    if (!candidates)
                        return;
                    if (candidates.length === 0) {
                        toastr.info(`${__xT("d9yqlbKqWltuLb")}${pool.length}${__xT("DCtQdXH-PYDAeJI9YS3xiAP-MI1WHpSaqwkN_6DN_7b")}${minMatch}${__xT("-taedmUtR6j3RYrnz4MbHjIIhCPNEa")}`);
                        return;
                    }
                    openAutoGroupBatchMatrix(candidates, selectedLevel, parentId, effectiveGroupScopeId);
                }
                catch (err) {
                    hideLoader();
                    console.error(__xT("WJKLfeEK-FHAtJsj0Nz9dOhFyvmWM5AJK1Edas4tVeYc0cmmBxxusnLfpV-u-p"), err);
                    toastr.error(__xT("ghbJLzUc5k9LV58X-w5NGZu5mdP") + (err.message || err));
                }
                finally {
                    window.removeEventListener('keydown', cancel);
                    window.removeEventListener('pagehide', cancel);
                }
            }, 150);
        }
        catch (err) {
            console.error(__xT("001_OCILPEG6X9J5CFda7lwsAO2ZuIL5T4jKB8YxcIkORjVMg2-wJAP1oPBC5J4sY_Dy-Ch_"), err);
            toastr.error(__xT("YWX6kIAjTOXBB05LsF9-EAMtKkacYkax") + (err.message || err));
        }
        finally {
            isWizardOpening = false;
        }
    }
    async function openAutoGroupBatchMatrix(candidates, level, parentId, scopeGroupId = null) {
        if (!candidates || candidates.length === 0) {
            toastr.info(__xT("KrWTjVd-F6GlXTrYLJJR6RDprENNEa"));
            return;
        }
        const targetLevelLabel = level === 'l2' ? __xT("7DFAM1iqpuDs2p") : __xT("jDFAMTdapuDs2p");
        const totalThemesCount = new Set(candidates.flatMap(c => c.themes)).size;
        const matrixHtml = `${__xT("WAmuj7GEqfiQRgycGez0rT2Li0qVOD3FCDPOPClTv_YLkbXWx1XOiIi9Pyvg13sK6hsIz1xbMR_yxL05k5TiNdTe6wSubDte-hkKsIw2MEtyc7TmG7_9xyRKOkwKcOZHOKf5zDtSaOQP9M2aIJQIxI_VCgzbSL67kiuc809gQ8LaiA5qTmQhTybc862INeElPyE9JSMGUpZh6DjvLbxKAdgKJ4mTcNdkE63b5WdDrZ6zx6WB8WPeEvbBV4oIglPv7-0sdD95VwUCu21xoej6LpRwmpsyq3Ofxsdplhuj50NlSLz7aEjPjVoBoWrpmGGC-pkOqTH_ftjcpThP_12wa_MN4hjYDcBmQwQjttGUnf5KePE_odZbj9QKt0l9BLuTA2U-pmk7Q77XktkV70VsJhAltWndyhOU5mVE7I7Uc--QwYBnRssRkQg89QsEiPkh43kqrPmCnyKd6xNK8BaDh7bTl5hs2HwzVGuTj6-0LCgI3N30svFhvdvfkyl_eENdpIByVbnElK88sE9ngALx9OMaKL4S7BPyVoydq_IZuouX1uGe1HMtUVN1X58KdQv-jzioN-NknnGX_fNepkVpuE6hZzPp_GP8iUE3TBmH5QL0V4EkiqSdhGvthxiucqdij07yYWd4dQdnpgnC6cB6H2ZJHnveHWm7SFILT62WQ20Vdq7imAa8oMANzdWsJN78motE9jf5O0I-8ikC_iK7xlrnehjSKFD-GYOHbuWJb5qkJX_n4lOKl_YMgHqayde5frs-oEFPnUTD9SSfLcMWv2j-CgmCYADzTp4Zd1DFw3AdfvR7Y4zcQP1QXIbihfUkgPMTDHFQnrvNZ6OsEmDSWuoHJZVoRHtJiGxK-9xu-5FTu1br9EHtZJJ02OZGKxHjDUhAvYgyGtOeMOlJENumJavgBc_w-7lu58DOGcTwI8gVhJDrjKwD0cJ0V7_JzwY_rmHDaG8UpOdryMNP_UEQHkNpZTBH9oriM_xnLiw6epLTz1mtdk2ZTtSt7n8WBA7_R6l9FxziwNKLavrAEMVgcyEXqHeh0vLMj74-7_AeIpr3yEM-hSjWmQ5oH1e5XebRm03ZVi0A-InFkyghtTPI27wkmihv5qL92hNoRCTXo9spepR76TnMg7EdJDSCFQu0JD_resAoRjQfWYDOBpMhPL9K9xbllig68eJbMAEHZExvoSWxQTHkdUe7BA-0bfX0ZRCJNSfRGRYPOb9Ehpfd8xf1J2eO7h5oxwcc4_MKszgi_MvYLY48Ro1HL8zG5ZmG_21i-tB7z_1L36tXafYHeBxDn8Og5NEL6JWZRwuGNtqgCmIMacRGG7rWVZ5mwkxTFnjWQwFfKvpS9O7B4OVEaSv2bv0QThnoh7ZJtrRA6lFlTaO8RF8arcQsMWHJM3AmVEuoAXt-slXuCO3mYtV_a4h6r9APW4cjgL5hCOEvDdCRfLgJ6yyRFywMkI55Bp4Ryiw3IyEMhCeQOq5sHazdf5J_1LgS0lk6BLg1c8iBQdr7EHMaLPZDZQZ71lDM5pzHKZXTPEdTMVd0GId7dsIoqRK0cI3VaS1SG0EdfJZhRs3ZX0L2wbbwR2Mxppdm3WDdJB0uDlUNNC7eqgUtA4PITWayNcImD7fkBh0SzBHcT_d7U34NRWV-74ibj-ZmbO1dbEE5qHLmc72xcfW8pOtPnBiE7abv0cLpH1t4HQt9BgCTNbkQSVNmLW0ixTe1mxXzf6rWwEKE83VJ-s464VtDKL9VjYYS1eZRJh-bI7tjJA063moLE1DfkkYicJGh2w5iDmawPA4JqKzMzR2b1f0Ydhf02m9tUJ6yG_NbMj-QkVPVXxOX6Jq09fbNKnbd8PD1gmZwI_Blxdo-wN-hC8vS50L2Hfmo8Er-wMyH66WsbQRS9azaM9zhqpX1q1lTLObjsx4YUGW5UQlI6punZjsx_q-UC8ks9c1PEEUk66acpwL4eBIgXT3_eRr6fzS9D_BDJzFVlJBj_NhPyFLxAi0yh3WwspEbYmFs1sgScVpeFVO-PRmjlQL39MPDcUCGGmx3GwcMLjWMNeSb9PFc9ssdi4veLrSMi17mhUhWJlCN3Uuv6vp8iCmTxTHkj_2xER_Plv5wlfSs1fMBSd2XhaI66uQcpdkiqfW7FMeSo-pej8bddcBReWugkRSIESGnerhirmZFyuH1a4H97_bEpp3ucyefBP_GkKqxd2vldWzkaJNOpyRMvVuldh8IHO_YgI907sl1iduI0fEX9k9DAuuc8EICBUUJd_zTXBp")}${targetLevelLabel}${__xT("5tpTgvUj08thS_m44wSQlQ9yq50cRNGXvX5I7uUCn91AvmMODpDacCEhtxckDHqV3TpOJ_sx-rJptcXhVhLpvdiylk0ULGMQoU0aKWq4W1Piv6aSxF6CEQXsU8fvCH6_hIb8Cy_yZJBFqSnvpfFF_aIojL-ZQA3C9Q_8CJPVFDIIw72455kdPZmUlJDMx83AC4xUiKWpSQ36z3gJiaMgJPT0fkohWBpJS2ds3srgD5y7W9UX6SarrB5KQ6iK6kkGvB1PkDpHBnKrH3jhvxOgSSwjUnNN0w542OsHavWAfFs3DTSaksu0HNonzBtRqImfaI8PGnBuwuUyZolgzCIAbMdrR6XwEW4gG0c2iizU6VyiMHDGkEGvTo-HELO49qzxh-EKqAD0xt-8FDaykANjfjDQYjppKlayugT3gxAC9P_6owtsb3Z71MTRWOe-Cz7NwC5at8_Mp1hDwNQNE0k0YMOsWA-RXVdVL9kU6Zf6VB_YP7LGSL4Ii-H06TQbLPyQp3QRg0gjccXKQcMgFv6nZKSd-SOYwbfmDj2NYKEbrYsmW7cCFllsq9xeleoYFY2tmRqj1WvVC_xjOmxWTeyJJrrlfOtA0DX4O3BdZcdp-xCQxRXsu8CSo8Ae3ssQH7Hy0UMK3r-jQzj9DYGNivykkFdPEAojxpFoHS7Ay-ruz3PbogiIp9lEFIJMaXEE81N-obraZNHA2Ei0Qevl35VmVJqKQ1WbYG46sE42DSypmyq0YOQTyKQJdbDbQfRrSOUW3bWWyeqRsAzbJLc_N2WhmDRjt-t742sHiuo_sgxRlEQrb-ma3woe_tY4rgvBWqSootD2uNLS-QbExJla7h4ymQleeq5LEcqhKleoL7TB6VTYQV6qOsMhDCEJLywOb-Z1fnpxxeyHgtDe1dluoKa-6VaE545wDLqnj_iJGEj_WRJsZ8gCE_2WnitFtsWt6tlGwnIbIPFImlPxBF-rJvoDiGBfW87Kh0P4kHSQ9shawHMH1h_8hbUdlTBM1QMlugz_abdyDJeaNrZhBJJeX147JeYt6cjcMJENkSpeTLo_meN0FIRR8sgt5X40xYCALnWyHfuSB2wIdSgxuYsKQXIr-iAa3fAKmcReGDP")}${candidates.length}</span> / ${candidates.length}${__xT("idnI9LX29zm_2pkoSvWCMmu-sMQ7OAs1rioq9zhxFq4QgC50QqXHFRuUE68rF6y9kh1z1e-bODNBgoL7HYJcNxF-Mj9Dpkr0g0flC7t84zAL7FK0tL2M-CV3gP8muWyjQS17AkE0Xh5qUXPIX8z7PTTV4XqTT9_MyOHpgWosuPdplxyM_l7W9ZMvpAo1Ie-Lpu9F7evyfuVGYki4bdCJFri6oUrlfzGyYUpP8oOTlIoIAP2XzDPmq8mSB5j4caydIDe4Jzk3_dOzDLkNaFmuPi4t3MgoQFX7GQlKLVZcBjHD3-_wPe4RIHIOn5HmbhhAPpIkKiw68cz_1QYqMk_7Ze8Uk8VVSofsS3VDey1IW1bJ_jEjUWCgop")}${totalThemesCount}${__xT("6IQl5Ut8dRmxLVGNYqhVJNMjWTNwdskU39ouIF1cM7ujknKgt5BY9kWfP7OJoKQWJHf1uhiZxSJcrhTnAp1i0pjHCzQOthPrU2K_HCZ5nx-_0lhYpW4METdKgD_wY_kJBSYkyrcVvmQW-Jf-AG0Hs1HtqOla60vUht_uARlygU7qjOrjnbrU3j1Hc9U5XIDsY94NIeYFkjNQ1BA9o_yNRMRNMMlRqJp4nB4_3r7DBHiYbX59gM25kVxD7P91Zt8-wkUS8TU12A_TIvTo8M0mpTjosmH_ExGgsk1omg5Cw4y8LC4YLPR3p0jKO1JPFhVEaeigOLWfAegEAXbYeTcgPnVDziCxHR6ByATGnF0Znja0Fhqh6mzRVbzZ6gm_nLrBrp7hQ0Sh3pngZOGLIALkTxynm5kXhLT1PDu1-6JLwjGL8GS82rlhKRgRQIi-35Ac9wk7cRM35gEb11WqBaI0bQB7DiRoG7O0XIwiU7AnUEygWbIsmrIzHNz7BzIZd02k-6v_4aLtailNWjaLyrwpYiXxIebtxAIGEQZQLbtpt1fjIJd9tpbX_58t3LT45wH60WEGu7VE0J3wf1yFdtgWKDxIPP1oNtiwg4SU-Op4NeQdQbxFFtFxxoSEaewL8kdJZ5lMDObDiXzyJ5b0t2JH99kXyz8JhLsZMUvYSGzNZTULdaGS0wR_zJJdsiOntTEaAlPqqDEA1CqiCX04eZ8mdrPChvDIC1kiX3OoaKWX6jSNrmz8NXhlR7SVPD9JDy9DMktlAKRHW1K750Rg5LnwYm3u1fGBFkAsmDi0GZlx4AMfrsAKBlyOVkVkX4pyPsMPdIaG3RPDFDAwaLds9g4YfCiiNXtjHa_s91sK6IJIg3TPRIsfIO6EepbD7dJJ64McfV1QeusTdutOcRrRrjve1IfpYM8iA3mjO9s2zEJ___o0sBFiQivZQtSTmbkq7ji5Lqtw4l9nerl8RRFuFXvXcE-5lgW26nnyLHsFCqZsjSTzbduoiuJXgvAhmE32dW9txYuj6TwmRYIayAxHQahYuiTIl6ffQOc8PrOkEpunWvhiMlpVZXPNFf_E9UfKrvHHPK2iQVFMS10yLe5bIOksmmG9eufe54lp7TyqbsFyNFzzcTa-4zUfXx0xfane9BZAFahnaIFvCjXPYxHsxAmXi3QcCopjoiZd53QdrivmsOLb1kjLo_c_f_HBnRVy8dVtZvYHGIvULC2YdhgEQYp-GUVf08CmoLXSR2f7auLeDop1pPw-XPdr2Wy5uqR6g8GK6z0_bAvnLrbe7srwnec-azm0HISklQ9M4QTXZaBC6qX0MGsMYbWvU6F47HM2K9rC1ZgjEcoGOuenArzYQl6tGXB_fy1zBzZ2SEkha6_youDz98-uv7SUNVvmSS8_fmGqeugoyonvpTlPpvLnOeL9cujPBOYPsBluKi3W_zRwhLNxfpU-ZWEjhMeQNEUwpzAIgWWN3ZesTatFQ9_tj6EXWwlST8Pyuj4eqRf0HmOA2d3rQ_d1nDLdzdeflXwNVZ0SBnNSZuq_ZpnjsXtGkjoODlmRqqMZwrBIxj5PIYtcHD8jXK4XW8TwOEHMvlwbUJqX-lJgnxoI3Nrna-XUba03k2LQ_fK3gd94V1BSAFAjtX03tOjpbuAOqtPpKBln2fFiF8D6F9H8GgPeJh_N2aF1FcqNRVmHNs8y7uBUlShB9qsl8Es_vcRK629r-hCJtXIscdq_AajJSAf7C3AbiPZufvuKHwInx9gCYacLTpuiU_v0KIuogOCLsFpSWbCOGJPuDDqV9OMS5KAGNqOHE3WITOpkGKHQtMaqbu0roxwQkQJcY_y9Rh_NDApKsOocIyynDE79SQh8lKZQDIwafXtjFvtRL9wjpAuD4D4wyinU66aIgdX3tjZzc3wAKi_pPF_0Cchc3cHsuogcKrXSTvlX2G8hKfI4SLN7kK1WDwNJbmblntgso4Z_dWHJt2oqWfbC1i86by7hXn0jkaCDWi4drSBV6fDardqwZAiDdLZsyR2mamnB64wQ0IQm0b_QKV1IXQx_FOn3SUJp4WaIff9tsW6qJlTYPzlOIn4BBwf-X1MfUPoTYwpt_xXYi6zqsTkT20nyvwnibBKHAP_X9U3cVGeWwhjLxVC3ND3JLTDCTrn0nOLMwGsyzZnN_0paIwQTwRhu_g1s-c5bOiT0sIBCqx_5PGjdEOfpIVwd_r2o7zuBGLQz_75RuHnXe4oAn1Ic6lnRw7Ig9InkZgag32wPX5KZHj8AwQ6JqFGY_nbuR8BIKQbXZA7-wlDTmDNLr1krF6kqTATqEj-DgYLb7nv8xUrq_QXwH3H28WZA2bxgyhe8rpZuxm3vdCn09QT4m333IABglqKdCIzAP3Li8ae_QArTp5wM7zubzv0cni6Uv1f0tg7Xt0Kf6U8xqpUIo7vWmMh_sYkZRGPac_7qKCvXFZFtXqUZZaZVYf1-G_CZttSNgn68-7YdpJ5Zed9j2DalLfpSBF9ryd3NlCrbNRAqliapo6z2VhBDMH0V1dD7bXA2jOBFUK30e7M3Mg73ARqaLiCsqhqSg8m19S0cmBwuZDOtvHKZ0vSpeko-hOplXQBcuwWL5Qp7ZxlJVBvfj1CzzOB_xf7tRGGLJ947IWyD2GmrWanaWeKATT54KrHS4DXhUdujEdW_7yQrXoAx-knjXaDIVtQa7ea8bKMtjWILbxZQLK1X0qsYkD5ZEowWJOQtIeup9Ts5NundBxW6NNOQ8-evsBanigbWaFJmCqJVKnEWktY4o1SfJK6CuKgGWsVBUjOTGukZtMMZ0QZYykR_zqoex3lJ9MDDAIjQQ-ZUO4LZL2ALQmTGlMV0vsbSRb7plQ90syy80HGJUOjHQKps1NBEKtlejeSVsL8h3wTS40AYXqtDkOkEEAPBjgtcM7dJ-JSxmMpq1NbX2c4FpnZ7Foj47re8DUjmhooftMfcZZ1OvTsilq9I932sbuiFMf7_XGgeH5G6v8O5BrwY_xF0saE_asvVqb_M_-yzzxfoGfxGR-zW1lmtjcIZxL94t6LQzUED4KiTbE8y89A3jaWanWH3dGCerZqqWy7g2gsKaKDv-zLDWjuC8vBBlQc3VPVzugfr1BvO-q6SSr7a6mLxNUv7LQUddzQER86B-DiBywD9asdb_daQzRnLgYUC0NzV_UwPfzLcLH3jmT8CwMOfXGUO8bMs9k4l6m_EWzRdDNL3xvtG0riDZlk-ohzwZ7H-AoQ6akoODoKQIY5Qqu5fSPTrHBUOMM6zK-9PEMLbKG6258o6koxa8EQmhHWcBXXelkNXVPmkDjJf9FhBjNeT3D-h2n0OpC600QQquxm6vPOhnxCS3JUqHZ4EzZOFBjSN1CW-W_FlOpxBmhqd-OeP-aFGTakprN4_66kaG3e6lgEC777KDtTFA3y-b78Dn2HLLMcsmalVzvwhuD30s9_3tX4wwfourqWWgbYEY-q7hSmAmDnBqHfEygI2S5nB7aSyieoYT9zEGyn6ibu71CHIvi3GeIWDOgiZ9fctXURp1A3oHjBMBmSHjq5LqnEILdRGkaMLpG_Fq6Btqbj0t4FDHRV2EhhgAcYPOTAMYUumXMUzoVLFKo1DVY4C0KiIhk1w4nGe2-eTIXJHHDxzJgMvtFcrbhHkQKPYF-RUpc7oRuPePLE1t9A9GY8")}${candidates.map((c, idx) => `
                        <div class="tm-matrix-card" data-idx="${idx}">
                            <div class="tm-matrix-card-header matrix-card-header">
                                <label style="display:flex; align-items:center; gap:6px; cursor:pointer; margin:0; flex-shrink:0;">
                                    <input type="checkbox" class="matrix-group-chk" data-idx="${idx}" checked style="margin:0;">
                                </label>
                                <input type="text" class="tm-matrix-tag-input matrix-tag-name-input text_pole" value="${escapeHtml(c.keyword)}${__xT("PovVn6JoDPvW9y2zKuTp-raapF1tpnfeq8nBkXaHqNZSD6G_9jW3UtyTIRLqFvmgRpZLuw57bIcrVtSN99DI07-DrG50qtcWAWmlotqcwl2gj3w2ZWHZSSkGLMn7S8fa76orXuurzBkqTRhcG7a1GWtXqmm1dQ9wURWe3sdJxnTV4CayA1-8MoNQDwoRhXxETycgpUpv6WVSrx6uHufo0fJNgvKOE7kejL33-1_HtDXJ6Xa2fGksn6tOz79JBKS0_bbyhphp7E8h7NmlJHRZW-mpE5MyVuaag8JpkkantLYa0zlzPOLj1ENZjzNv48631_uzUuwkYwGJDyKWMMK4-v1WM72Z2KpIs4LR1ph4Y200oZO4nWZV9xurfEaM4wjQVu5PflSlB_qHZfz5xporXPuPyxmjZReVjBSCAyv_0waE-4rdKiIKs4jTTmFHVPQVDAhUhax2OLN6l7dkHeznQh8bNZxOxwVdxoAksDoPE427SJluZVja9t_Vnem4iUs2lP0UMhOasIRATc1ZxlopJKWK561FhAaYcH1eQb8NJafJwR8sBGvt3jb4p4KYj28DWO9uIKSoqHnJhFmM8UStqU1Va9Awp_RhS1eMl5IkzgjEZnjuSUZLL4vIF7bWOSpgrIXRaNSBfigyRoyv9fBxUS0ekrFi6pWiRwKKvMlG9hfkoV3HnZ2KogwgVkTCS3XxjGT1PybnbVvDsZpk9h3hzZZSuscJgW_lVopdnMjL7ly6KCI2NEmEvKNZPIWwbINLqF3U-daUZFbJ6b6-6mYOJAvUlL3kx38_KbS2E1JG9GlHQobtY5ebWzXqrs5xoWiuzO1Y95mkBTkRLN0sk9hgUuGJvsQIkJgrMT4foYkM_xe-dsy6fb7z4J83oRSIwQmaKaGKjQcgVCi4nQ6RVmN")}${c.themes.length}${__xT("Dj4c72GYn8_ImzZ_0sLd8ZsVa7-wIm2GNkoDvIW90jbI1wpzUlcWdxPkddyU2cBjrdOFRd0ad3pPU6n5xojbelaocJFFT73OjE9cr2GfA7wndT7M3VRkmfnTaFkFZYd6HC4M9_Oe87CSD_0yWQ0k_UwJbY5M7XC-7UAxsZK2xTDYo3v3MY5safoTh2ro0EBNIQK0ss4-iheT_7gX3yLyuBIJYfNMMII4JnayIuGL6y0zUNGfcKWtL0fu3MG_erqNLGCRoI3HXPsiwm2CzNijEUDkkOMqlaLHHiAxc31fJ9xSosPu9AwIC5E_IHLzVbMeo7TMlvNwTh6Icb")}${idx}${__xT("XNs70KiA4zDs9cGk9MCfJM4G5b5CpiRtb7sl0dPPTVPCE5huCpN-WRhE1iRh7ZgoqvOP6NgoLOyUZhqrAbUt7nOqx9zOfq_P4ygMETt-RHsl5VUjO6yuDC-hnRwoFzrsYXJ1j1SlYEXfWJ5m0kZmRVVFG4N1MXaQdot9bAePHd_UgN7B3-kCKyfHqZLYSKmEoAZfBSp0-5ZpkGBA4CrNueE5qcFDf-TsAeQZTcIfBPBN2-E4zsMxlhXGUxF8p6q5qN2SZ2oJUyeOE4_KewkV_vaXu3D_3UAh4xWzWgC9RI7-3TBtnT0vtGzEKuj-3nuBXyqrmTAP9Pt0IKfx4gpoHsSpxrNS-N7Qbl87hHCe5qJSaCWRI2GAY2I69wiO-PaQIl5GUZgqwL4Dk0V-uuixt2RA6T_9w835wqMJ45SLlXsoVPdMJSIKXetuK2DxFyh-Oi-76dlYpqOvKMrFj7vWRcT6V3LTlcs3kZjXJZ-is4BLzlzIquCCm5fOR4Y_oEvB6L7bVCPCALM_BElyHNKrY2PKqqcPRi2f-enWyUkI8F6aZyhxnEIMmOUrycj-HglQFxdK4jNwCCRlNp0AMjaqR3YJqiHtaysvobuksRt2cX0SIX1co_DU4BGaOq0-BiCzLB9YTxK-Ohs36AzaiLQeq3grqpcWV_ehAKxB7RHBDiHaZc0QzbvC88ZIoDfTuEZcyqnHfcvfzCDOhYo5hO75SOhvZW1OT8OZIm1X8qUVqBjcE0hybk3k--fxyNO6Q0kP1phPBnD5Yb9MV89L73uDdT4HNdZHAsB6NM2HrI63TH57_6GtlTcM2GjA8VnS8L9B4BZcRRWLhgL1d0fH9-0Qsiy8ZRQiRh5ksHwesyE3MVH6KRO4SJZaL5CXh2frLg28g1a21ga_jP1bko5PZIJn2uVrjmQW1fw0CFnk-4_9CLXFbU762bBOMu9HN6-Bflre3PvlbF4GZWcZCU-KUkYMCW4YMTDUvNuM86TsL6xU5C9")}${idx}${__xT("aBkFXah0ZdldiW0fxvNVGMmk6q_dwkVAbUY9d2jD8840auZPef7XI2mgy_Q4TBUSu-VKTHTioasKCXpu1o6M3ljDHoQw5OzxK3gO3RjqGl2r8DGcNRKKhNToGSGXRR3ZGkP8YQdUBWAIlTnc_AMJmB_xrD2kqr3iVYG5AyCR_f-u1TuknUIjM_rXeursS17B2zmgr8BJc4ZEnsyYM8cQstF2P9b8mQoQlrmBg_UUH1vXGChwGsQunto0toA3jnwqqI80ktF4Trc-QDJvjMhXOMx8whXYuYc7UiKjAnxf29AgNo7V85f4BQo0-qJ5bFD1o7r156RwOSvOyAE_4finTs0OaVTPagCIuMqUYiEO0gXI8UbiuZSVmEV-v8IdbtN0a-sIO1zQb205h5eLYyi-sK0sp2WNcqWS0nNt_bVfYJjbGpJRGbnlcKI1sHb3isW_sZDOFDfcdOj_Yd1DNVyrXBFqO2vZz7b-55A2IrMPF0N5WDZHbTE-tEMVzDiaZhfBgwWHAiXkcBPQ_Hc5hIfKa4p8FS5lfEhZVAvxU4le1y8E3luD5g59kSl8CUl5v2_iIetudtLcR7ibLcWWoQxlN40tyCkQIy8-mwzZ-k6heQI8g2Bo23m1B_maUctR-Tqjl6un0ZrexfGtCrDZDE-VyLho9Q66v79tXWHpiMMcQCopAYY4j50X4SV6cXU3Cr95ir-BmgX3bneIjuOju2IRcU2R_zLIgi43fvLw-41f-eIsQKZR5KWo6QPQRQfq9hgT6kNs5Y5lFGrkFZlPTPrCneW20gnXhEBTYXYstKve6ZFK6T7YFOzbQOMuQp5PPgd7RHwdUZUVcSKujWc-lIQlvvGT0k9ZwQWP_RyNurvTswTbB7pXeyHXoPSEaeu29LVuiTapvmn55MtsGTZEXnzRH3VGJosfS5r1zXnZCn15Vdjv1vLY5hJXVwZ5xfz29bwSS4f_dhfWB5hYVg3LyIqrInF3RyavyfSoAVRnmqDdqqgW2RpwhXsivMu-Yu0m0e5aJQbTMPj4ZX3_aOxE_deBlywx2r08qBfyJO95rvlfq7C")}${idx}${__xT("4dE-fBt_7de59PoGl9JvHmlwg-tF6sf_lrZ5CRgcro3uD3j_HOo7KwaFsuDJuH24ZClFFu_fWoGAW3aLkhLL0G4ugVsGMvfxgXKGBQFnJCI_oxGrm9kegLHZz43VT6zV5HGrTzNgKrQkjwPk3tfQGMD_MTZ88uVUuKicH_-j87O7D5-BUlaYJvnXO6tfrQLBr7ThctuMXUPPdXrOZDFDxMUPXlC-9GRhQy5HBk1aPNPH48kw6UH4idxBnvoxFmAFLn-FXhALYL37hUcFsjknUu87B1972afplBuUWAwU25ofOpEyj47XesrilKmTfI4cDMzPRURoEyK-JMQbbPc_2pg9PD61PkwyfljHqIIhom2RofZSVcY_S0XHO7BAprYBdVa7imiL6KoVMa7rpbg2r2JOQOSAqhBWKzGFce133LOUZgeYoHKd77YpzVrr7M_aItVOLfY1zcfAfM39FCidjxi8GELHrZEvSJJG-R3Q77PIWgzQ3V3lucylkFSRgDdNqtMysrFkKCNJN5Wez6-juymARC3-eQQsuUD0ss-eITyUk5JoVzB2D2Be1G02ReUUssJdUzCNHwu41mWf6iU8L0PiYhIKeU615Vm92YZweyRb1pmPYqQ_21_FAr1G7MNqf0AHUzXgbTJqLcwEA3HXfElaul5P6J1k4cXqooHI1AOlPx950ulPcngjaBrDa6XFUk1v2u4v18W5mMBFm3nni4OQw-lJU_ieVHPDtW8lIifs99ycUm-56EHREAyHtRnL0Mbi1fNSeHKDhbehJxAIsyYQfURn7yyRFTvYEzaSEUC91qaXzsNM41swfx73y_925oQ-RrKJqjbcTQaZdwxEE_aPdujfM-PVFzTGN6c-ENbBM4_rOy87Ok93Excd28Nc5xi_DFVbGfm9KPzlQqQn57KGnUnl1ZQsrFZ_THU18sV6-bn_RyInO1RJxCX9XMm3WDcN8vB0oy2J53r5eM5BAAAHKudGkoAjhKmI431ABslxfs6PMlSbrgMcAhGx58TxRYf3cpJKU4h0TR5i9e9RqAbWNLkYlKiK47QEpnIs4_8RIgN5wvotDBdD8LSAYJEkYhEpjUS5sNmxZIxuqNHDtiAFCfwH94roJ_iXc4W9CH-7Z-mQ3F8iahWQsqZgjJUVHSKICGcTQig5wbLSOqyjolP6_ofEETdJybyPPtcY1OOproxWHYiobNof7Wxt273OuAFqMBcxOjmwihLpuRl_yNvPeXqlyQwX-2S3h_GlTvYLSXqGLuuZWpqBiLaDFITrYFQcsPnZMjX0HgSB5fEWNXzJko3EzBlXRppALoODOIlPTxhGvYo_9mlLs1_yC2Ph33K3kYHPWug7BP8GGQ6gIN-f4Dsu-ZIFQrdvhQYF83IF4ki7_mEKzX3TZWmQGqI_eWEQ1wYL-NplkNi5XHUfWaJgW5aafcX4lnil9Mxie_CqrtGfpEoFuDhKMscCTL9Hd1EBQ_2AbMLAxpwM3L5nlc07i2LVTO4NKZEL3eTgsbeoIWKTS7Zfi9aNtOWDIu-yjJDVPYwyUNWE1Nq3aD3wFmgXpsyhcpWTOIBp0AR7vl4jlUwyQCy5WyKOvDQiuIu6IBf3ZnTVkfAkGFeMfqHMupLRLHSRTJawb3cLmCFlIHZKMTvIMCkhxZHzi6wlEbzCkWLJIgqA")}${idx}${__xT("lyBNifSGhkUxcZwMrTDW6wHcALhLSQVJl_X8nRwqJYn2o9sVh24nxSefx4iuP5GFfkwUVMxCgEfPrBJ9JtsfXGJVS7hin2v20XZKsGnTuIVFj_fgQQ9fQZAcBEGgG4fsF0dgGfAyuIrooNt62LqJTffCz1tY5PUeKjhTSmiKerMz4hlpA2TJLQPScfAu8E513Ifb6qron1GJRuRor9rqwtYO8T-fCf3UwURX4o82l8SkiUlZ2n6P9-IM5U1nr_bPg6KjPz683AWwFhUxUAU4ybJV6ANxVmdxuelYwEILHCs8hKnkb7TVpwLn8b4RrzFQ6Suy5rOGLSVAlKYWZmGLYaat90n3c2a1csZRlBVGsJcRfi9scFdF-T4uGuWQy9WYTM9iT3VRRix")}${c.themes.map(tName => `
                                    <label style="display:flex; align-items:center; gap:6px; font-size:11.5px; cursor:pointer; padding:3px 6px; background:rgba(255,255,255,0.02); border-radius:3px; user-select:none; white-space:nowrap;">
                                        <input type="checkbox" class="matrix-theme-chk matrix-theme-chk-${idx}" value="${escapeHtml(tName)}" checked style="margin:0;">
                                        <span style="word-break:break-all;">${escapeHtml(tName)}</span>
                                    </label>
                                `).join('')}
                            </div>
                        </div>
                    `).join('')}${__xT("--vceLugrRnaXLBN8vr2am-L-eCwHLt8B9cMZ_FsUj3ZT0JIfd_Vu56aRqQ-1frQ-goNrqqUssBx9Xax6x00_qmGm07dLt-4PZCuyfRDph5hndijL3tsdDtN4I0tZ1XqnNZ2M85Z8yOpYcekfH_kTy_sbRQZa_iBNxl5F2s2rXUNj_VmKHHswaldd3_UdewjpResGc8bv4BwfvUpnyJp3ZRB5HoVsUgykT1eZDBrX_jPGV_V_tQ07tkr3wnIqgwcpM3euBkSGU4RpHFbKT2xu3L4PbRtGHImam9f10uKGh3x55TCi4ADlDTi91ChAU-XRRKlFk-UUAx2wAimHYP2PzPR4JZyoHIIUloR8U2SLAT58kBDZq2HP3oKgkUtFF7NiRTB1Ka0xIwW3Ctz4cX1P15qFn3lnEVmJxeMgHeU0Miak1Bm58_jZrrziKzy5j9PXlJPbTGrxXS5jWb1bm386iEZIQny6L2IyJfP01FZw1iMDBz3iiniBss4N7hO8NeXSrCEWAXR1QVSf2bRH9Qglqjj5q3rmMHvU7ebR9KxU5quM920mxfHYmhAuyTfI5IlNXhpSYIYWOwQ35aYeFRgJ5EEk8DLt6nCV2bhTtAlJnrPN52RSGxWhc02hchvVOHisSRd7VxgSLyvJ0K_RwBZE0iY3KDUKf4biek4Z7hgvS3o5ZRMD-lW8tmaP5fFXmSB7RwsZiE32r5OHLH5hvyC3CfT9dIkl0UzL169pOyFTsUGmhSBUmKdVvVvRZWLsvcWiM71_0qhZBfeM5Kmj3iWrPsVueNlMk8kpOAap_5X221rbWOFdA78X01EAw4aNqn2vDbgDhJEMWR9yRtLndh8acLXBlxKXDrba_VdhoY7719mQoiAlG-ddD1nT-kFuQL3MOhne72raHyiqKtooU2iExtUY-RoovQyF6VJQ1EcbmdRzysLG1QmseDANJveNNEplI-OkRCoXLYH0TsqU3vC9QoX2nvM5tB-ribvNHGgDaMi2MbRbLYDmaFJCBjcQQenkYSMknZZEyi_M8M3LAeMtkuIlKVfdH1j9Vu9WEjScK1iRB1pOeGF6mYbTq0l7_2U8DXMDkaojy4HiHXtFyvkrSOHfdQLZpUf1F5kSatYsJOrIZ1CWNrOS5MnGDhr2-YwHZeLumwVlv4mEqwBLuECUX8tfl_wMGvPElhYzfFTSVBnwudWenXt7daKr6dKYEdFP4ar0DqMHQZOdqeyYaWKECXZ0cAO9QIASTjronNDcM76oZTAUqR8UZ2rHCoeOJ-8ivA-fFw0Q1XqTr5DTAD6JXWvsSb0ja2lwAzzJiKD3r4zYbHoinC97bJ2LkkY1v-kMtDpFtfSQZ4UxjN17_rACX3jNt-OriVdWrz4Jc-k32z3sIxJ_REd805fIXqwGkkAXyQzLCWUsh054BFUZD5F962qAefIi4J85Spe-cbEyAiiIbyh-dOkZr4LKYr2PZAKU2tMCdiTDLrrifZPHG_4kq3ewtPrPfSWS32z7dyV3MkXOhWWEK3mn5Pq0o_SZXRicwdem7pKQ-aHbvZMzJw71Pmxe27wCM6vYZzqSorbFdtPy15Wf5Gba3frl5vhZiZMNo6xjB-4RZwV89aVlO8xMN7IhBY1c0UfJsTadrWY_AXHNv82iBbkGDlP4Hvcrq08tRNdNf5Yh_1tHjO7qv8a6jEzIv80PyZczUWl-I43P8fok5-WYzrFPj3mW6dgfhV-1dFzf09qVjIkttxrVXFp3YKl3HvlV1y3OaY4pXxLHYDVOYyPgY9cdS8SBIfOpakvFbpXzJvYaTUGIu0owfQnPmH48nRkV5Cr2dRN8U40pVk9xTVJD2toxfsVTkqnySwc_5b52FKCfKa44XQ8h57DzlTkiH4E9tCKpRP1LVmAcD6nTnD4yuiUOOVGatqvXam6W6MgFrdwjjHTBGKncQQlrzphi9LvgKLvwfScDLQTA9WrHxPKTHsAGxcnlb9BBnCSEnEXrHeGF61koqMc92cABPz9c6b3sFf89CanTEJjN_syBNo1d7AhV8Du732ChguZIPVXzDBfBdlbQbUo43YkWXkHznLx7KsFwaiUyneuy9YkTKCKFucbFP9V6YmseTTnns9G6Hh4pI85M1YGwd6KgTgUKkk4DrVeCXJxjAMwDlHlpkvRAZw5e9mHqHKvl6tvHGGaBdDs1TKYyB42I-gdTpNo8g0i3JxH0ZnEm5rO--oVgUMPKaFhtLuQ4rQL5awSYLxGbUM0Tpw-7T-WBeMsloxHnpa1KHC_uHNYHi_M44xwu5MvF9tPyv2xlH-JamhxZk6kLfZcLmP8YGZsKNdlzPonnqNbdSJ0-qGTYsr5UsixRYyyEkY28PHfdCLJFXHp4boItDFShrFKJziapcet4YHnquMcxQe7UVWAARRcqXMoHZm91XPxtA9CjkaxZ4b-j8UsUPA4Qp6G2DK5-PswlrhBBgKwPvxaD5hVxvecqTQ_HKUqKaL2GO4StTNvxH4_CjVGrpJton1WvMm-CZpK89nrSRYtLo6qc_oz4uBmUDpCj13YpXusOcXovZt6ruaijF4iDDO2Rbsd0hmQMI868mjHXrDbszOQ5zINnowgnXZq7XXKIkwiSfTqkwg5Qq-2OEygFu5DT-I2eU3M2jHUqX2KShqOwQkT6q8q11WqIPkzQAdgtUz7mx2ENx9W_a70p_7b8aZKJCPSiTvLK8r9FrACT0sunLNR1TrBLhUTiP7i3dI22X3W7JFt8Jnjd0i-eInr6oC0WHCP9uIBlTZ7t43YnoHxnUEG2EJUTB997KUvT7BmGKol1436pipZrHDdbEdGghikbZfd0Dn5Uu0n6e5iinPAZFrquEPjQ_Ltbv221hACyDe4SKRw2PpYMxhuyocEHtUxcBUpnoHb33Czu-2nKttP6SULwge2AogB1qJQUd3mSGHedAmSqjKt0dCGA3OdFiMvcCtvz2qk5v4MBL_NlYA-lTqsA7bI7s9BU1PUpwXLgQLUCPv6um-G5Ivb6eoU34_0bHVyZ2jv7fXwGX8zk7cW8beEtbbRGJ3Tpd0X2mb7JP6WHehjzhttmDBghSzAiWCaHFkCz_hq9VnxK8mV6knZYD9akxzmynTSRcKgATgbji3hVXetOrlUqnKkJkHjlgUf0iM5_b5QY4GxIbmubT0o_fntobyrtHqhlHCo0yXUVd3LQXqiE2i84BCVVt9QB7hD6zLyfxtXmFwUcyQVECgaONIFsloxpZjIG0n5pxHN3AUFTMok4at5FEcTBQjPthKV_J5JCAZffQESGzHOCFqm0k0DtU34Ia")}${candidates.length}</span>)</button>
                    </div>
                </div>
            </div>
        `;
        const createTagAndSaveSilent = (cItem, tagName, themesList, saveKeywords = true) => {
            if (!themesList || themesList.length === 0)
                return { success: false, isNew: false };
            let tags = loadThemeTags();
            let isNew = false;
            let tagObj = tags.find(t => t.name.toLowerCase() === tagName.toLowerCase() && (parentId ? t.parentId === parentId : (!t.parentId || !tags.some(p => p.id === t.parentId))));
            if (!tagObj) {
                isNew = true;
                tagObj = {
                    id: 'tag_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4),
                    name: tagName,
                    parentId: parentId || null,
                    scopeTagId: (!parentId && scopeGroupId) ? scopeGroupId : null,
                    themes: [],
                    keywords: saveKeywords ? [tagName] : [],
                    globalKeywords: false
                };
                tags.push(tagObj);
            }
            else {
                if (parentId && !tagObj.parentId)
                    tagObj.parentId = parentId;
                if (!tagObj.parentId && scopeGroupId && !tagObj.scopeTagId)
                    tagObj.scopeTagId = scopeGroupId;
                if (saveKeywords) {
                    if (!tagObj.keywords)
                        tagObj.keywords = [];
                    if (!tagObj.keywords.includes(tagName))
                        tagObj.keywords.push(tagName);
                }
                tagObj.globalKeywords = false;
            }
            if (!tagObj.themes)
                tagObj.themes = [];
            themesList.forEach(tn => {
                if (!tagObj.themes.includes(tn))
                    tagObj.themes.push(tn);
            });
            if (parentId) {
                let currPId = parentId;
                const visited = new Set();
                while (currPId && !visited.has(currPId)) {
                    visited.add(currPId);
                    const parentTagObj = tags.find(t => t.id === currPId);
                    if (parentTagObj) {
                        if (!parentTagObj.themes)
                            parentTagObj.themes = [];
                        themesList.forEach(tn => {
                            if (!parentTagObj.themes.includes(tn))
                                parentTagObj.themes.push(tn);
                        });
                        currPId = parentTagObj.parentId;
                    }
                    else {
                        break;
                    }
                }
            }
            saveThemeTags(tags);
            return { success: true, isNew: isNew, tagId: tagObj.id };
        };
        await callGenericPopup(matrixHtml, 2, null, {
            title: `${__xT("qJloT9AaJlfxVm8gcovDv885MdP")}${candidates.length}${__xT("Iamltq8kbwBM7Tzlxfp")}`,
            okButton: null,
            cancelButton: null,
            wide: true,
            onOpen: (popup) => {
                const dlg = popup.dlg;
                if (dlg) {
                    const isMobile = typeof window !== 'undefined' && window.innerWidth <= 768;
                    dlg.style.width = isMobile ? '96vw' : '85vw';
                    dlg.style.maxWidth = isMobile ? '96vw' : '980px';
                    dlg.style.height = isMobile ? '92vh' : '85vh';
                    dlg.style.maxHeight = isMobile ? '92vh' : '85vh';
                    dlg.style.display = 'flex';
                    dlg.style.flexDirection = 'column';
                    dlg.style.boxSizing = 'border-box';
                    const body = dlg.querySelector('.popup-body');
                    if (body) {
                        body.style.height = '100%';
                        body.style.display = 'flex';
                        body.style.flexDirection = 'column';
                        body.style.minHeight = '0';
                        body.style.overflow = 'hidden';
                    }
                    const content = dlg.querySelector('.popup-content');
                    if (content) {
                        content.style.height = '100%';
                        content.style.display = 'flex';
                        content.style.flexDirection = 'column';
                        content.style.minHeight = '0';
                        content.style.overflow = 'hidden';
                        content.style.padding = '4px 8px';
                    }
                }
                const matrixList = dlg ? dlg.querySelector('#tm-matrix-list') : null;
                const selectAllChk = dlg ? dlg.querySelector('#matrix-select-all-chk') : null;
                const searchBox = dlg ? dlg.querySelector('#matrix-search-box') : null;
                const sortSelect = dlg ? dlg.querySelector('#matrix-sort-select') : null;
                const mergeBtn = dlg ? dlg.querySelector('#matrix-merge-btn') : null;
                const applyBtn = dlg ? dlg.querySelector('#matrix-apply-all-btn') : null;
                const cancelBtn = dlg ? dlg.querySelector('#matrix-cancel-btn') : null;
                const selectedCountSpan = dlg ? dlg.querySelector('#matrix-selected-count') : null;
                const applyCountSpan = dlg ? dlg.querySelector('#matrix-apply-count') : null;
                const updateStats = () => {
                    if (!matrixList)
                        return;
                    const checkedGroupChks = matrixList.querySelectorAll('.matrix-group-chk:checked');
                    const checkedCount = checkedGroupChks.length;
                    if (selectedCountSpan)
                        selectedCountSpan.textContent = checkedCount;
                    if (applyCountSpan)
                        applyCountSpan.textContent = checkedCount;
                    if (applyBtn)
                        applyBtn.disabled = (checkedCount === 0);
                };
                if (searchBox && matrixList) {
                    searchBox.addEventListener('input', (e) => {
                        const q = e.target.value;
                        matrixList.querySelectorAll('.tm-matrix-card').forEach(card => {
                            const idx = card.dataset.idx;
                            const c = candidates[idx];
                            const nameVal = card.querySelector('.matrix-tag-name-input')?.value || '';
                            const themesVal = c ? c.themes.join(' ') : '';
                            const targetText = (nameVal + ' ' + themesVal).toLowerCase();
                            const match = isTextMatchingCompositeSearch(targetText, q);
                            card.style.display = match ? 'flex' : 'none';
                        });
                    });
                }
                if (sortSelect && matrixList) {
                    sortSelect.addEventListener('change', () => {
                        const mode = sortSelect.value;
                        const cards = Array.from(matrixList.querySelectorAll('.tm-matrix-card'));
                        cards.sort((a, b) => {
                            const ca = candidates[a.dataset.idx];
                            const cb = candidates[b.dataset.idx];
                            if (!ca || !cb)
                                return 0;
                            if (mode === 'count-desc')
                                return cb.themes.length - ca.themes.length;
                            if (mode === 'count-asc')
                                return ca.themes.length - cb.themes.length;
                            if (mode === 'name-asc')
                                return (ca.keyword || '').localeCompare(cb.keyword || '');
                            return parseInt(a.dataset.idx) - parseInt(b.dataset.idx);
                        });
                        cards.forEach(c => matrixList.appendChild(c));
                    });
                }
                if (mergeBtn && matrixList) {
                    mergeBtn.addEventListener('click', () => {
                        const checkedCards = Array.from(matrixList.querySelectorAll('.tm-matrix-card')).filter(card => {
                            const chk = card.querySelector('.matrix-group-chk');
                            return chk && chk.checked;
                        });
                        if (checkedCards.length < 2) {
                            toastr.warning(__xT("bk-q91OkNV4QGF9utbLWiFl7-3vJfxewasaruvcUrs-a1blLpr1SgMAk"));
                            return;
                        }
                        const firstCard = checkedCards[0];
                        const firstNameInput = firstCard.querySelector('.matrix-tag-name-input');
                        const mergedName = firstNameInput ? firstNameInput.value.trim() : candidates[firstCard.dataset.idx]?.keyword || __xT("Pd2X2EIAb1C");
                        const newName = prompt(`${__xT("46nc3a")}${checkedCards.length}${__xT("NwJqmr00EbUhGA73bIkXKZGEX79quV7smtKKPvIleheI-lWPmt1")}`, mergedName);
                        if (!newName || !newName.trim())
                            return;
                        const mergedThemes = new Set();
                        checkedCards.forEach(card => {
                            const idx = card.dataset.idx;
                            const c = candidates[idx];
                            if (c)
                                c.themes.forEach(t => mergedThemes.add(t));
                        });
                        if (firstNameInput)
                            firstNameInput.value = newName.trim();
                        const firstIdx = firstCard.dataset.idx;
                        if (candidates[firstIdx]) {
                            candidates[firstIdx].themes = Array.from(mergedThemes);
                            const countSpan = firstCard.querySelector('.fa-layer-group')?.parentElement;
                            if (countSpan)
                                countSpan.innerHTML = `<i class="fa-solid fa-layer-group" style="margin-right:3px;"></i>${mergedThemes.size}${__xT("XhmwiFf0")}`;
                            const wrapper = firstCard.querySelector(`#matrix-themes-wrapper-${firstIdx}`);
                            if (wrapper) {
                                wrapper.innerHTML = `${__xT("tuaRACdGKVP-B4jbVseCv4iSL8ProMqQ9V_gszRjQeXitbOBjDGVhA228YcrLMFVxKa__JihoBVQzpK3Pmbi4ajnrgoL_rv2hNh03JaE6j1BdSj8o_eCVX_ftGs4WxcuJBKtPWMdbF5L3uISFAxnFRo6GLRI1xDlQMLR0FfvUEJLq_oJQvnbYa1QO7MLNHNXLLTdvJ5A5O_Zff92ZLaHrWUIXVGPioFzOYFLhSI2aRqsZAl8zwIyroZEyAO_cH5GcjoJ3uyRaDZHCjtorWDoGASWKdUrI7LQMMWxxmmGclGaULS_jYQA82f8lrkT8LenV_ecIiy4M1owVi9aaBzIN21PGkIFBgNZSxcD1R9KMZU9dW5l5c7oral0zvD9gZNkrT7KK32xPvr9lnnta1DaEZfezFe5N_79RpyZSA9qpeJbLqfoRNjJ53Fm53lCQl5wDFyOZ9_ifrxXxOHQ7My9hZw1c287pWZ2Ui6evpscAUNvkh8krPiAWEzFErCo2wbJ6WZlsqcPq4BpcslnkdeFZfVePyg_OPANN7GzcmAanj29tnj-Hry4azll6NxBEzyCC69v0TNs-sl_itl4YrqpQ7l_C0TavFDQCSDzTzUVvepiYL5bttaLVsHh52hrHfGVusiTOC9JOldG0QvGsZoF0fCdOZYKMx7f5bFzDR0KcTsgGAfUgNT5W0ll6R3OHKxDg4wr4_z_-nZ6lq5lPKCxBkKeEatOSZEqPE9hl98d3kvRMn7h19py6rGzBrtflId_4RlyRITsei6EYWaDc0J1cPajw0FIWbUpKeYpsiYUxdHftPMe5oEBlwkT36LpMZJyK-hL6fKp57gkf2owsFBe3NXVZWplpDHOKlmxXUPpkYYzHCK1njig1rRabGXsyxcj-VcO3UAgGRo3wv6V2bzpU-qquUGuyfULtbTnekW22YBfXE8PThvd7Bc_6ZHpV1s7Zl3clOcMgg7fUg_2j8PsfqfCUOFx-P7LhMpDUmW1EObWmZisAdJZQ-VyOaKKddJsdTqfAN5EDIkUbEACdWNqJDuUIeX137_pQsUs2GT2qWmGnmufsBkrayNcO2RIHcyS7jAO4nKzPjguqGMiUTyPA8JljWiPKEqogUaBfaRUVcQrc3TRmQJUcT9RhLXryTm_Kwz8FXdSsS96fuKY2OHAEPwBWaGSoGiX1VUYaCtXZPbnwh1swp7VDNLtpeAQIFOqjdJc373-tcGIKtwCpVxFoagCkjWcJuGF5KrHbHAVPoFgbA3DnDVkQ6fP7lwI8kws_I876c6eQmArtnXBgoJztEq4_OYDmrojht3FuxoTZyUC4sNQRt9FVhmgUS-xrkhX-jIRBsXPcwLOSvBqU_tZOOL9-vz5z8-Xg0_KET9Zi0EjbszWVUm69zxITKzJuircN7lCIZcLp955It9CBRtcTozDw0tSPAzBiKvj9-JPAimwhvVLM_r_PGTcdCaXCJl2cCH_l3kYAE5BGhdZ-NturuB1gvgKjg6V")}${firstIdx}${__xT("8gFqkTgMqqOq68c1GLfY7LvRtRxLKtvz1uaeIcGD4gQ8NqoCzdMaOPsxiBf4CsdC5HRYGQ75srIh4Y1-9hrb_gypXbLH79i3VaCAulfDrCv0yMFh_JWvT1ruQEXuq7W4VL3HFh1Wub0iUZ1zbzdY0rlAKbCMuWJXx1IOnIa8VSXmAixunpcR-QBhW-dyYexrP3qg5NPngVc8pPzszCTnzDnYLMwJunabaY2i8eYyxeYHiu9YWTil1KJzQjkU57diQOL2ecTsdSujPi89aqpv550gua8HB1Gym8NTYhxAQQ8NxOtG-rdLmYQ2TGHERjlvKCZTfLMOAYrYGKNqgZXYcdeRk-eiFOxogCgK4_EdDgEx1v0pL9FWCUdsc2soaw9d3Z0wkwlnUT3HCd3I0PUIz_BYBbL7uOsslAXGzDZqo9p")}${Array.from(mergedThemes).map(tName => `
                                        <label style="display:flex; align-items:center; gap:6px; font-size:11.5px; cursor:pointer; padding:3px 6px; background:rgba(255,255,255,0.02); border-radius:3px; user-select:none; white-space:nowrap;">
                                            <input type="checkbox" class="matrix-theme-chk matrix-theme-chk-${firstIdx}" value="${escapeHtml(tName)}" checked style="margin:0;">
                                            <span style="word-break:break-all;">${escapeHtml(tName)}</span>
                                        </label>
                                    `).join('')}
                                `;
                            }
                        }
                        checkedCards.slice(1).forEach(card => card.remove());
                        updateStats();
                        toastr.success(`${__xT("-A4G-XKc")}${checkedCards.length}${__xT("S2KIBDVs95-MVgPnzz67GZEX2CP")}${newName.trim()}${__xT("3H8pnOSUUkyuLb")}${mergedThemes.size}${__xT("lL8n4LAcmkyXYp")}`);
                    });
                }
                if (selectAllChk && matrixList) {
                    selectAllChk.addEventListener('change', (e) => {
                        const isChecked = e.target.checked;
                        matrixList.querySelectorAll('.matrix-group-chk').forEach(chk => {
                            chk.checked = isChecked;
                        });
                        updateStats();
                    });
                }
                if (matrixList) {
                    matrixList.addEventListener('click', (e) => {
                        const toggleBtn = e.target.closest('.matrix-toggle-themes-btn');
                        if (toggleBtn) {
                            e.preventDefault();
                            const idx = toggleBtn.dataset.idx;
                            const wrapper = matrixList.querySelector(`#matrix-themes-wrapper-${idx}`);
                            if (wrapper) {
                                const isCurrentlyExpanded = wrapper.classList.contains('expanded') || (wrapper.style.display !== 'none' && wrapper.style.display !== '');
                                const willExpand = !isCurrentlyExpanded;
                                if (willExpand) {
                                    wrapper.classList.add('expanded');
                                    wrapper.style.display = 'flex';
                                    toggleBtn.innerHTML = __xT("iqD2LcJqciiQaLYH86kV1lkakF6RYtb-76-RldwP8j3RglasL5fonXbeuqrNy8_r7DFqkiufO9QsvLYWo5JBpHXY8pO8Cm16u54K8OfggXZUTb");
                                }
                                else {
                                    wrapper.classList.remove('expanded');
                                    wrapper.style.display = 'none';
                                    toggleBtn.innerHTML = __xT("H-Nxh9XsLI4x6tkbg1QVTEHXhN7Aa-OVM2MNcGRyaFhehLCd9FuVy6BHZCRTnFdWCLU_vLlFNx2VRm9lsUCr773B56OaPWtDaMGBGbTSSjauins34vu");
                                }
                            }
                            return;
                        }
                        const removeBtn = e.target.closest('.matrix-remove-card-btn');
                        if (removeBtn) {
                            e.preventDefault();
                            const idx = removeBtn.dataset.idx;
                            const card = matrixList.querySelector(`.tm-matrix-card[data-idx="${idx}"]`);
                            if (card) {
                                card.remove();
                                updateStats();
                            }
                            return;
                        }
                    });
                    matrixList.addEventListener('change', (e) => {
                        if (e.target.classList.contains('matrix-group-chk')) {
                            updateStats();
                            return;
                        }
                        if (e.target.classList.contains('matrix-sub-select-all')) {
                            const idx = e.target.dataset.idx;
                            const isChecked = e.target.checked;
                            matrixList.querySelectorAll(`.matrix-theme-chk-${idx}`).forEach(chk => {
                                chk.checked = isChecked;
                            });
                            return;
                        }
                    });
                }
                if (cancelBtn) {
                    cancelBtn.addEventListener('click', () => {
                        closePopup(popup);
                    });
                }
                if (applyBtn) {
                    applyBtn.addEventListener('click', () => {
                        let createdCount = 0;
                        let totalAssignedThemes = 0;
                        const saveKeywords = dlg ? (dlg.querySelector('#matrix-save-keywords-chk')?.checked ?? true) : true;
                        if (matrixList) {
                            matrixList.querySelectorAll('.tm-matrix-card').forEach(card => {
                                const groupChk = card.querySelector('.matrix-group-chk');
                                if (groupChk && groupChk.checked) {
                                    const idx = card.dataset.idx;
                                    const cItem = candidates[idx];
                                    const nameInput = card.querySelector('.matrix-tag-name-input');
                                    const tagName = (nameInput ? nameInput.value.trim() : cItem.keyword) || cItem.keyword;
                                    const checkedThemeChks = card.querySelectorAll(`.matrix-theme-chk-${idx}:checked`);
                                    const themesList = Array.from(checkedThemeChks).map(cb => cb.value);
                                    if (themesList.length > 0) {
                                        const saveRes = createTagAndSaveSilent(cItem, tagName, themesList, saveKeywords);
                                        if (saveRes.success) {
                                            createdCount++;
                                            totalAssignedThemes += themesList.length;
                                        }
                                    }
                                }
                            });
                        }
                        renderTagsUI();
                        updateActiveState();
                        toastr.success(`${__xT("k_qnWxAWfcpXp34UbAqcg3zctdIA46NddcFsCVWtmzSOsZus4vW")}${createdCount}${__xT("-tawdMe5vbBlXLMtQBD3qfn9DRprOa")}${totalAssignedThemes}${__xT("IamltuybSqaU75TvfXC")}`);
                        closePopup(popup);
                    });
                }
            }
        });
    }
    async function runAutoGroupReviewStep(candidates, currentIndex, level, parentId, createdTagsCount, assignedThemesCount, historyStack = [], scopeGroupId = null) {
        if (currentIndex >= candidates.length) {
            renderTagsUI();
            updateActiveState();
            toastr.success(`${__xT("k_qnWxAWlspnKE4COxPkdkQNxnlrXaWCdcFsCVWtKTCe1Dus4vW")}${createdTagsCount}${__xT("Iamltm1JXeGM7LZdfLp")}`);
            return;
        }
        const candidate = candidates[currentIndex];
        const targetLevelLabel = level === 'l2' ? __xT("7DFAM1iqpuDs2p") : __xT("jDFAMTdapuDs2p");
        const MAX_INITIAL_THEMES = 25;
        const initialThemes = candidate.themes.slice(0, MAX_INITIAL_THEMES);
        const remainingThemes = candidate.themes.slice(MAX_INITIAL_THEMES);
        const wizardHtml = `${__xT("HZI9CJtiHlhUSjzXLxMfQCM7T37szt3TyOC06w5HJ-NRV1xLed-1xN8e6rOMq5Lm1Rv0OQEmX-lv15NDSeB8sFeW3pynHrnOPYMMkbCqai5hW7gwXoQlFj6_54xXGdoHwq8KQkh3g1INhAZ_tmo1f81Lml7H1V-sWTihe9mwpCc37JCCuY8QZExggYTPim2lzEs6F-FCAR4Z9_kcrA3ohcIZ8G7dyAyN_eqDn-uAag1domqk2V723ksWzXeqzM7F4mgTcdwpvSm9t3SI3q9RYuKG7VEhKIMKhZBSj1UgBXvx4gro9aJFsJ0O6DVlv5n8foLnK0tB0u7X4iZBX6wgyS4NLxmq8ZKFyj_wQSkfrxkENLCKMjA4AROzRuRAq1zIa1vlmsV5rDeXMTz-2s1nS0mWE5Ru-a6jazyxlOQ2z-e_CPKO6qkK3HpqAYQuxOZYBssfJKu0g4LUvckERNzu2hqphG4StX48UrHWE_OJcN44QQgepLmZrUELz9KD8kyiBBLxHNnaPp_Km0JTU7rKELd_Seuf59y4zjv2BgWAuGuh1Csd6yjDWNgJwiIgjTpdFxTiaYnzhZ2jmgSE6JEqH519r4_r9oCnau8lzhl4ARR-_eobHSdpBhKADCuZQM21cEZ-n6CT1BEZk5daVxesO2AKRyzaxL20UFzmmbRg8G3MI7pIIJCJN3EVTVpol1TKPSnhJ-mRx-ifxh53TiTx1FSu0kYN6-N7OUQLN9QTNjQkeE919ws1UB8S9FAlPj9jkoVzpZuovg8OUo7IqmKf3H-RubLndKLp8BfGw5bxj7bzEVYkJqVCOmHLfc5bJT7E1GwCtpRTxN1Kvf0Xnrr8gSudAp80JKFKqLIQeu26Z_u7HQWlofmiy-KqbUhV1XhhSjKOwqmOkwVYT4epq64lCCKj36HsxjWrgs9P8ClePXExbesHfB4MwQsT6F9QFZZRzePylI18IkUijvTDo1xkhS5HarNbvmU-pfQxFxTzSNVMLHltrgCaeu0z7cypw0qOI5rytXBtZDL5R5bru5R7Z9KzqUmzIvaRdZ7SME-9-jT58bSSuQT-v3z1siZxR02Lb2Wi8lc6h3ZHE8nyQLhrb0QgPADzlAGcncF7jaWv6lPex5fxuE_Dk63_GsuRLH6loAzb5CZlC7c52bRwZ1eu_cd-fzifLDnZ731jxSNTw2vTk6XWyzG151FTTz6WR7D_4Rxs9ymm4SgSfTkcCrv1RL70Cam3V5sFyatC67prYmWmIECMFH1gbjTk84DDVhc5p_0M3S3SeqG03WjXOW7g1ku0R70EbAo1kv9_Hv_qZC_g6PR-NPe9ZXdnkkhBiHOdc4hbY37vpwMoBHjCF1qWolKgUgAdvdPzwgdeTVBFl-Ot1WRX0UhbULtzqkoeXFp6w7YqEuy1HwzTMUd95JJ6XdOB61OaTZ0KhCEQMSIXcP_Nfgervm5MZ9RQsQDz1BkPQ1askByTM1XCcfOdqEv5YuMh1pl5jjkZAL4uTmtxUcSI4Wb0h4FRgOfgfzW_Z5mjxIWZDRFotF6llb9bJDgHhPnnvdQ72mFBhhEIeZMQiIVWwQbAtsc7ocbBQA9H2LJRaCR16lIkzCcOLd1pkLA5UYceMLIzI1So2VskLQ6481W1mFIhP7dXqlRApL-tzaAlZuQ-sO1M7ULCSgwEhV_xWInX1E81jWVeVnOMA1vDMK9X3G71e1AL0QWyCAvWwKVfudaKYNDuNCZrEGv76UDUqnUzBfgnNHqcT7GMQzkIA3wLumWfcoM6WalkRkYLpGq47Je_CeeEzM9zRGTMmJ6jC6NCev-actEM4CMFh-WU3XjtqZUhFoC1hbGHJ1IS_C5zq6KTdc7tkBy-Njtmk0mcUuLJn5Awz8XWxn0YxO3VT7gCHvn948ltV-FwOyxsDHbW5GzyzsZqenz1I4vz0nmXXZzKqJzmP9eOgWAV7-nfyRKaQ0LaXUGKu2D4Hsv3QMcR4Gt_Pk9dhl616jmsnTv7Gesxdj8GZst2QAq-pnnqBOqeh5cnY0IioufglG9pvDzYBpz_UHeY0jRIhSZ9jbRDPYq3VZuVRME0U0weaBIwNIvdxx6pP7ax7NFxnj6d-_G-RNHQzRlXHoveioEjXZLFUCC0Y2nC9YG65XAqe1VXHAheEzu2IP27Uk9f9-JQQd4tcsoV11TH1mjJ_496zyKVSxmGrmccofPjNQUsKb")}${currentIndex + 1} / ${candidates.length})
                    </span>
                    <span style="font-size:12px; padding:3px 10px; border-radius:12px; background:rgba(0,123,255,0.18); color:#4dabf7; font-weight:bold; white-space:nowrap; writing-mode:horizontal-tb !important;">
                        <i class="fa-solid fa-sitemap" style="margin-right:4px;"></i>${targetLevelLabel}${__xT("fX27agRAFXyPdht6lmlQmR95ewULdQ0r3pAQDP5t2kAuVS5YK86qBL2FVpKRweoLXuFkk8QjXL9JX-qbJ1AjO4KBTU5HV__mUEpjOYT874dhbwFkC96_7l7dBsqD8M18yxy5XnOYD21CSBVsAD554Bo8jMCP5LLMV7ZO3ZcXjUUzkcwUX_TsTtVptTHhDFEW1KuipFe7eJKmaZZyJkAJsOW9qS8SCWUchKMUvfv9VLOI9uOXC6_Cttlv5uiNUaTcsV_MKTFdE-nScQ45XTPBgyTHREwfsbD5X6ZsCgCxH5l3pguT_SDF-GJKMipg8pi31kDWe4dNVVPPcWdXwTzmAyuF3OpyfDOrsTt-IdeIUjr6O_NUJFrjE5PR59zZm288pEJf2yIFemHEXzMKoABLIoYD82o9K0wi_DaGGbCZt4a3Cl_wwAurpjnLrXlu2dFOfDNRdXgs_Vpklh4EgdGyvrxzQDPJAT9IFli_jK1O2e05V6g9XVlcHYutaZWMxJM8ObaKZ8Zhs6NdLvHeEUajVtUit6du2tTx-W7v99GzpGaBVUqIwO-w6CLX2PVut5kdXGC8a6AifVgs9L4QgduLx8UB3kQdZ-NhvTecK7yH9kDXZXcQz6EjzdunUfVLOs1YSCDTw08vuZWgaa3hF-E7ELduyT-nn63pZoM0GJmbsRMiG85eK9Eaoe0w7l4ih8uu6btWKxkcRol3Jk0dnT8HzTtLqFEzxUA64EmmP-et_DR6pjpqddz_pYCCKudx9TrUUpOAPgG2dMX3qJXkziYsAi8SaGzUIC0tcXDxPahJzdfI7vjxNp9sklvJnhl_PTju8Kw7Xrjyku7cwNc2uzG0dPeApshNtn3BCImWSvIZHiRH6FZLsUT-bkiRKe0gYm7MxXNdauA0NhdNML1wC6mVokTWBckwOn6cNQ5XUd1AVilD_etx44gr_NaeqZrjezaHKEhIkjSzy0QjAPfokZIYBAeyixr68MoyFJQTHc3PnKtAM_9THARQSCFp6eFO-75qciO4yLlLEVsxH7UYxj8eMWcd4kk3DqKi6MbOW2Y7j-OuKV_5rnDWOzEjy7xMu_iAnJ5tMtFXXP2ZSMrApKbtZF9JRPrPd9iDzjjJbedg-xy0VsTVZvEwL_6ZXrsSz0nhUgzW8PeueiOho-HVzYFBi8P-Wy2LmfmBvKQ8MFhEsq0C7zCB-xPoRbQiv6ruJYlsuG0pfV-L6Svo1appsA4ZZHbELY17iH1yqIbw-09zGbRCmAM0tV-ZVkGyAxJsgS2BziciZ-1F7HlSIbg2kif7j5UbhZJ6bhd5A9REJij7JcpYWExBJkFobyXztJLHLf_EvbGqg5QyBjauW8KzvZD8Zk5NCSr_6DBg0KD5TaGTjQqv1BDFmx5UThhN_hMGPLGUS0J_r245xrAt2fWLoYMMzW0huJUedPePaUoOu3ubU1XNieWwblMKdTx7VsXlqxdrPmTtsrmteKAVAl6ullA9fIg8YuPMZOwNjskxbg3eCspuRzE3lAtB7TmZdjjP_s4gqzZ5N44ioPmT39tWgYUtZW-7s-ql7ioke6MTIWPU9Vf9R-3r6-tDxLNXJ31RJhkAfo--zVG9IW8pB8Pr9WbeN-6ncQaIv0HTr_jCRxnz4ibT9ZvGXyy_CtKM8az-1dr31g89u-_wvc_fNJUgor87Ls9qpQA4uMHpjIvMIFN_2D-v5cTA9shJSqnRjU6vmlAyCj2epGDGKM4oSjuumjL-oo6rCB752hzGmvnid_ToB342RJ1T0ttRrdjHvmw4tOF_nyQsY8UQXmARPCaP8dHXCq26r7MkCB1FASak5Y2Jlc6nm1UwDbhm80lKf4uBrAhQWROScSzSU13l_JZoGCtueLg9Hf4WjBym4n4dDXKxPbZq6yt4YKT-Y3H23njl38uMXq3pAdniyYlre2OntLs1BdoFIV57VgHLkHd9PZ9I1M7pvbbVE7M_BWgZ3nK3HES27TzZCO3LwJM-KtVgz6zYu_zDRWJOtffJe-8TPitRnZi_H3KpH2a3SZE_r1czO96MzQ-LW-XX9WRfaZjWpuc_Cw0JNySDLkTkMvtk49TvdBBSCmv3sD49ikQL3XFyC4Mhqueb64DzBq6JjuXtwjWKA0NAU9nXU5Veye98ZZPy3cQ5v8E4BHjtuF76pJfvHEpxMj0jVgzJrEZj8aJnBcQLnDHLUwdgMtcOCkYNzq7V9Zt6ydCT5Ylw9fp3k8pP4kHRS-MF9YXS_dAdH1mNAovp_A9eSA-lyEA4Vm1hsWe6iHOQ7I5T-2qRuoVL9Yd97Q8BijXgCZddvBLP7DAzShGDhx4d8y_IkD-O6juHy2HjFdTCFtsGy5QDOhz1uEsihhUd3msUnde7xC4dTeI4SFAbPEjqXO4_iDS3DOOJ7PNFfrzNMKd_r_HBZMSmLkJ3lIMLtHXxsvcVzyrWFe26fWFXLLvTQ3-Ssxomn7zQA00IPwUBy-2Z9gRzgbMvU_xAcxxhKkiW-KTHsNVANzeAwA5l6egWSDVvS3dsytvjaXIOUWhtlPWwAVskrBnBo409zt04ano2qUMSseoyoSO9c5BgxC1mfPG1OT1cPMacoWYro6RU8ihI6LhpuBI7Z-8nox7t712FF09DS6PguzaCMmW")}${escapeHtml(candidate.keyword)}${__xT("oeUf-fH9eLcFNbb3yIwz0dfNpmGOQREU8yQYIUaUqiB6uMzBR-6Rw0VSgHikXKHU9iCTCFq3XyGBELoECbFcd8hU5WiKoha-S3WJjZH_4SyJvTYHPbocymsJXwwCd_e2JUHswYb-amvAwZBNjFqJT1Ot68zoXegTRM1rjmfQpLdyYQXp9DE-Z-r7I_JGpr2I3JkWTd_mtI_5VxuFPXH7PvsKiAamnjRiAYdWXJJIDr-8CzXgizhPIERMKl7xSN7mooFZb5MaoS52JWfO8xuorowtAtkOWkC14bsoDABaAjGX-4_uxpF9ozJ4MBcRLWbSFo_-kLEd6vGdkohFCBdVybtPVXDnbn0XciA3rE3g_P218BgARXoipJ88enK6mcNUIUEwx4ATsSDdQw7rojPyELZyV2-rc9tGanxbUUVWW9_OPngJgk_zDZgw9Sz3Xl0ZlIEAC5RWY700MUWmKJTtL7pr5IUa8kCgiSu7Mj9GABlCa4E7zgp0IlWdoM3bx3G5ZvgVz_Jk1_ileFerNolG9_HV0Kdws0q-bzEa7uVAGiwDfYedbXMxkUhNOV8GKs6WliU-mhpjUWSfdtktbduiCXrzGZnSY1tD6xh3lSHM_C_LgX57zow9JiAXQSqK90qO21Us7W2ptxCH1FpHqMr7sJqSD-PFfJuSXDNoLyBUi8Deti83wrO4nO9hXI0KzGiGZ2nWY1eAWH5yTEN5r-EinNQBj-FztbeJxRrnGszrkwb6nFYJHQAHsN7I8AYp0vCUS4jUCTOfoi8YQlFkog0p7P0FTxlSy0dKAYMyX0t9WszLwLj5hKh7LeDlyrUQQzSssg7AzxwvVCP1N_7wRWlLnIDU2U2p-Kx6bn7OC5AQkjPvAgrUnVrACJS-4SdhjEOFU_ayHhPCy4wvR_8aFiYGLqtrwhpQCfkbx2JMWUdB0iSmn2Ap0UoLX8UppgPZmKkWAFT7OY0JV0BLbZrhGPsz687T8IbUGkeG-NtcCUTFpU06EtNMLd_qmajyAPKX8NZX1BEhgi9B2kkaZv6Vc8uzqTsv0_WjrlKLreO3TCsAWystyW34ZDQ9tak-cZN0NOJSVqeIzJu_minurOIqTvGgK7VNNqFcWeHVvUZBeCu_685BdbXRCkxJFQTQMP9k9dHNZn24BDMUZV_ZacWxGHYvl6BMfVEMF5fq-Ql7DgAfI04ZO6IsngtvTq6I")}${candidate.themes.length}${__xT("CZJIJEMTguBCdUVPHgnED4je6E_MXQw5NqITC85Gn6tjpmKaGXDYGk_vHp14WLODYLWnJQFcuhpwJXImDHZzqrp2t761B0EMF1K4oBbrwjxrgC7k6xmwTuZ9fQ_T6S5Ij4pp368eYQnEChEp0b0eSow61SLQ_rGouWQWcsFNumEHxvP0cqFp1RWZ7GGczgDp8QtXavBFn0ehsl097DwjLEkYiSdrC4vmwqMTTtc-ej_goS3M8bwszskflKmvUj1wNEjFSWlMkBsrmQs962UQI0AOr8mRm7CClCysuSLhQt0BplU5ibHkhHzbOVb9WO-w8msmhap5AIeFz25YAA6upDqHF5EPfWE4-8HexTMV1FOWA6XyrtrY9KoYZz1Gj7F-J-hZbe6KGB-f1ldr4Qjk0qotE3dYZbaTn_etvVmZGGA70K6MvUDhnU6-RRugxN1nLVojZm6oMQOR9iNvMFYQ_7d_lOJRF4aDa6DsPwn3LtpbMiOj66ZmfMfoE38MZlSD6_-iedz1T4N5srDPxOAAUJov0CvnPckDjfZirosz_1_JJlrvX2eHtIRvuGsSS1H5-y2t953I4bstGOQi6SuIRsaFFBAoaK-9i_XyVD8DDBf6ylZ3eKMNOsS-zv0L5uhcio7085OgY-1ecCS7GVRu9HxOZefPqNRYuMchEEToOYAbDfre4SdMyXwPcQ2Wy2ADLUJx3veT6sN-pEzr7IeqbLoDkRj8apDoq8UMMl_QJMbSTh5DMeGK_IswjcWeW8ueJ4dvwFSsCCgOvnGnXiJwKRxoQFOFpSz36LH0NEgv9923uHA4edvch60ttxFDWbSIUWgP-Ge0sMWjoX0Oyu6sfCVuj-tX8Mfxj4fhawFG5jyeVJgWlmiohn3pSw4PWFrXz1GM3232C4cgYDMrx-6trZtebvZ1CM3YTxnZHzBrsigEpkg91-PZ5JGeUBr-MLa5nyZzGyH3cRzH2cm2J2aRWN2G6VOD8fiV16T4T-j060D6TklNz-2jXBHBhbHyz5Q0I0paGBHpaOiNYPvK-pY3N2IT2j9x81dcoWIgdUqhXGwU_1FA-T1z4TnBsBExULEoS9ZCFlN5RniqTSF7_znmPgYfJuNhA4CEOpgcvTW_jFJrW5LkH16VvJKOYHp4jqiLD0VRkRKI-nOHX5UNWH9oJK0N5ZaBhiZ5l3hJ_Lcv1KujIgaL1pT-mj7oPXeNI-oolT9WNwJbfXQbqPWHOXUVdpphHmYAbjtyfZPhUUppkPXEc07Zj00D_zjqDFkf4jlu-h6nTkijS8_WruUKwvarYcTpeGsr34-RxzdOgXlTnXPiIxZkaAlvD7mv0noSvyddUi3JPY6VcnBmFdX50nSIHKx1Z9Yt4dIIbQ31-4kotTdttC2l_I3_TE85OITD5OvxAPVVBEHX7JQ_SGoPQTA7tKpO5FoL67jM02QNJQSJ5aFMlWglK8VZi1hbNBKrE2LKvztZgR6pFqhBpvUVGRv4QSmjX7jZbDJ5S-vQEZtr8KABKrwgBW8sfHHWI9674fItjwNPLhdr8toVKQoCuPgN47BzVAetwApppwuQLWOFDfMtDgQHzUpuN2fUPspqUgGHXQ16gBk1noAvNq1mln0B4dHDqC2XGI5NE6SCaY_JoPC72GUNQGTu-t1UNBNWQx4THnz7g5zVadTNBxlzyWXOqcx7043VUD8naEWqVT42tj_XoXvWAkjjXn7b7ZqTrUmnCy_Jge42L1R_nlSSDhtH28H-cfuM2GRCHSLNUk0KM_7DTqJnOfPW-C1Q4eo_2m1Ly1e-PiBKNBzBYfCxz_ME3WUPCCww1UxtvhR7iuzF7GP-gsyQ951sQOAdX0U7JJHYsrW9BpjSqstvgkC4XBA_907x4xSIO4_Zcg--ZYUMiwLI7PQ-RQE0IbnIxUbGQ_LJKe-l8mXDT6AkTo8kiqBj-Xu_OJ8mQdwPE2Di66iWEbBRxi5etbJ3L6GFKS1KJK8HHU3bdki5AAxAnilSKeHzKa2kWUsZtb5f-hvoe_K91HgM0PjuUSYW-g8aNUV0HaHi-AaMP8bpkGR7lSPyvEtXK7NCDm0TcWSLgHW925peR9GNICsouqOyDNGPJM90V8fOaYWWLEeASUAyhQXyyEv4a3_PLnLErZEltM0az_sXiHcrIeCQaGudg4fPoyH4hIylE7zwZw2FcTC")}${initialThemes.map(tName => `
                            <label style="display:flex; flex-direction:row; align-items:center; gap:8px; font-size:12px; cursor:pointer; padding:4px 8px; background:rgba(255,255,255,0.02); border-radius:3px; user-select:none; white-space:nowrap; writing-mode:horizontal-tb !important;">
                                <input type="checkbox" class="wizard-theme-chk" value="${escapeHtml(tName)}" checked style="margin:0;">
                                <span style="word-break:break-all; writing-mode:horizontal-tb !important;">${escapeHtml(tName)}</span>
                            </label>
                        `).join('')}
                        ${remainingThemes.length > 0 ? `${__xT("uEHlSE4DoU7LvtBEtnc1vvWb4jEb4P4qyYix_ZwRrUzSWkuNEa4THinF_jRGCtIVKh4UgrnNfAE9F6qVJByOnCsJb9uvSmnzE35D7onzgtGgm1YovLOzxa75yTgGRwOuhCRXHK2PpDMY5jV-FkT1ytFkDq25-tU_2gqgxxFWUHsN5HkWvySgx9M6POyBnZRGSpYrOCg3L72J-PYKP1D20vBjzU88n-Tlwf-2kiwPO1SnR-tm3CNgfm0FmJKkQ4iHhMAiP7NI4vJSrYmTp7CT-Kt-FOUFG7hLST7y1mn_me6ZtYJ3UGrgrmXb_SpmjoMzBI7AWtJssbQ8IZXH7b7z0BCBNqfL-YZUuouWPdbt3EOLItbenLxtd58-hKBAQpSwl13ZGI8NcbHIv33KkxwFMwYyHalmJcCvUZbuYHJcZ2qKv_weWhK1Ixj1dRQqLwmhqwVi_aZ9oMgR0BBilZV7u_R3HYTKH51JVmof95miKQBBv0-N6DHxnUeDl56dvlW83GsRSRa_mJ8dFllZrGTxH_f9034fHpXzh-cTCEmMCwwJZ37VhGyl7SPccOBvVMpkyyfELogO0suJt7-yJBUmsyikT1Yr3lp9Q7wHaJh_p1f9w-rOot9PI3sAXajUKDXiPWHQGnbn6Ut_bNruzRahK3oZ8MHOe9xzjNgOcfrVss-TUxfYuB3Fonp8Ntm")}${remainingThemes.length}${__xT("9q9uHoFrCMFAaDsHUFFN1CVa2F6CYX8-pF-UldlPbDSugwpsL55EnQ_e2DK-yW9reqkik7mfs8x1vLTWFUnEpHZY5WOyCmW6FU4Z8OfgKob8wW")}` : ''}
                    </div>
                </div>
                <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; flex-wrap:nowrap; margin-top:6px; flex-shrink:0; writing-mode:horizontal-tb !important;">
                    <div style="display:flex; gap:6px;">
                        ${historyStack.length > 0 ? __xT("CMPJx-mPbMuJLMCSwcZOxCNn0ZzK2qv29FgHQwbZJEcDNLpnlCV3s5LbzZnJRSJCHPX6KZ3018iGtrn43aLZSRMi74r_fnN-vLC6kU3AdQEas31_zY79Ya8AjdcyKA-_gyVt1yfSVGOFKslCEvPGEaXcHv676BsAUUrDdwploJv4VbQYuUfK6_j2-x8nem4BQxqpaFdMCuKCdkAPMPDw7A4ck-JK2HI6TBOpq7xtkpD9brp1tP8vsAqoPfOBwWBuTgEV7kW6bL3OS65WZq1rZce5Qzdc1L2iGc15YzxBQpgBaa_cKlgcVvS_bxa09CQK6GwmE54JXYGRb2Kpaly2CIyxinpwD5iYEf2coi58n0hTcZBCw--_JDZfgzADJZY-sFbbFK0PuFAB2R9rXTN2w7_H6_qclGYS8r5tPgYHi4LmQenPt8FXsYF98i3sCw4x5whvULuhhDkQXzDe4eR3Y0oHnbKeQTlJRY-xgSGH3WEVe7gJKctjt49JMFmWlzb9eoR4yJYgp6fDE0sUntPLAX6JaMD_A8q1sH8ddy4p2_mRg5ZhN3MMgpM9NDMjzwS0vLBwA6WHne20FcGEB14LKXxx4i-rwecZDRyXs42b6jPqNPG3wLrxkkAga0_VNTU-eoNgvzYEmLJmdXrJqgfm6z7NDxqoy9l473JCWd37bJl0VC6oGnTHyH6wI2SGPLTHpbMg0jIUhCbbWjy_8f2sqYHCf0z0WoPwBoyUEIT652gzr74lUrLbnVyDzcPrPre4ih9uNTPb9H08quJVdd2NhyZTW_FzdMoqTHHSBVh_OpTtnWnU_XWJaCuoiDiTmVsAqFflov4kKemN4zYx") : ''}${__xT("JcoCeiy5-sBCvkdpNqGesn_9u82KfcN6Yhsoi36FtNRPZl8HZ0wzW6LL_BygnboubGhjnpM7eukby59OjZlwDW-yn9Y5gMUXTj37Un9W7BNRg1mFsWIHiTGlwW6-evPQ2npTVe8or67fpE9njkI8pnt9tbiE-hWZWhesCnnsSIbkTytRAJudqKYSUtscOdwNQn9ZApNt7J_IAbBhWumey6w5sYkRsL67HzAQcC7dEDCrbWLp3VIiXxjoRFUOvS79IdiehFGeRKV7GGFJxV0_TMcv0CiJS78wMKlaubl-rLybuI0e6zelsExOuioHOS4v7FGZc0HeZbcVWYNv93G1FjhJGYC9FNlpNc_Vrqq4jWf2Jn0qH3pXWQ1uDYvjV8Cpj-iqj9PIiuPVp7kG5txQkuOZ9S6KLdSTyGKMRV5Caf5PjePOsKO46f5mFfv5i1uGeByS7dlYd2mu3DzF6u10acGjMaqBUT4-Ew5kttAblPthhduNZFgV9BLld6rYyXu3ubQer1ofy-KUjqoGu8QAIufD2aYg4zpLe2mubmmELabrjVfQROeFIyNe3xPXmPEpdd0iB7pJlIR6wKaAMvPZfYKP3dHWh0ZE1Udc-1VzuGgu-eBm2wIkE7VgF6niwT8FJp5eQnymk861DLVNyrf_NInR7DeIoLgpUitJoUEVXeBhR53NHfMUJRW5zhGLj5DK29VqO9CH7JKuhYzBBGA7Qgsr2RaiRDb_vIZa9iFLr8hvMU9bM8nTbe3JH1__Z4BmmqDvVY6Q2bSWicxIk46ZIHbf_UQbSn8BlY8EJwAtkvMyV3uH1CikyNUt45BsY2vYOKSrjzECMdOmjgxa_dq4cMCYToG-h0dAFG2HYlXQ27WHHoSZ_JQl0JhfpwST1jcNIs69Xj3TznVRnbg-CmTgCDXNgjNFcAa_N7VM_jjqDG8_UBTRocCfNf-hE2uu_X1LjGJwbUCRsfmsCEbExznwl6IJTwP9PpinW3nB7OtZalAriz5GfJP7z85Lmihjfuog0gi7SepwzZHLMF131hDC1GaWAtBcwDv57XcRpRhX0HXD9KtpjrhflZ3uBcYSYlBXvgLuMPwBKKK5p_DPLsUo0u8PjSoumAsv0r6tFiBboTy1wKgPkQjAW97kemrM4p8KncjtGrK6sZyeUeEMM8F4GHAfjDyalJEnj16BAADHWPT2uxAwftJrFcITVARhYXSawG5NrqqYqNng48RSbN2nVNhxpzn2kIs5JU-CYAkJWjsYK145C2iaw6FEl5GZ6QCFALfdTOLFftLQpyFcebyqaSqUqPUasUy4gZWZum9VJ5lu7oUttFhsEs8oUikNUTwlCbIgZ9x1EZthCM9Qn9oYNC6SukA6NvnagSjVu5iFCiqmOgQ5TEA_gszBMiRV6uYJ-iCyiffhlGleons7GeJ74CJVZKgXo1tG2OmqKhRPUPlN3JCg8shKF3GMVY7RUUICO8C9X7eNfDJY2quS51c62S0GVOvjUG_wTsHiUy0pp_PAxsgxWgEOzT-lDQztJTwYMnwYW9I4fQqVDS6MalrL0_Silg-MhMCV_apdiqcNOpZbKN3nRyMwRvoAX_ne5d0A6N35uUUWQv_qjHf7UaosRYVlzfzxCjFN37Snr4Gg_sXXhkx7uKaZchaJP5Pf7mjeVc9RuhccPCkvg28Fod-aCEW6VKumY5mP3tBsc4X9olU8lq4FA6brMPuAOv5fHgHWpt4GEYQ6YCqkWpbOlk1GzF9q3lKR8opiPVR1lS3iZmPK7CzQ-H4ZtzSGK5IJNzYC89R37z9U-Kt3P6EBVdQw_NqGL4loTnWDDT4DNHNousK8ws2VvuYlnUkl5e-9SKL1z3xIdoNle5CWnUe-XsKKT2R_dLjfgRWoAsZKpBK3htouJPVioxRzpM0htgDlZJNjgSL6Ha65iTR4Jqc3K54xwYhwcjPL-FyPwYHgdk9IjDdaZBxMI-KT9jeqaCoDw37rR1_PzS_d78sCocbtLFvDYzEXlVV6cIKjdYazIiyfL7LMg77Fy0wNhiqILlzyh4Asron30TsFxhVsAwgKdp7Z7-I-C81lW2krz6aQWGnZHulma-0leVJZTQ9kHBwPJJv_0hwFzq9TcJsmv3BmTsnDrHmlPFoYvAmmrkmEIUDC29Hnzmq8XTCDJ76_xHbZEvNjLJam4ZqLGq2_V6Pnxg3kV6G9bWc143rH9qBnqlfhyxutFY8TSpMJ2IOyBSB7PQ40eLxbLSRC66R76IvuHwQe_SciyxL5smqLpl1IBbWE6sTTSesNCjTLYksJAvUHcFqfxjRQ-mWgsYWALiErDlscDymp2gFX1lTs45Ll-usbgDDghexUrVrc5MM3Que1hAPFTE5hZ8SYQsqpePcZctu5qjkyMThbBOsYn420FxMF0j9YMGFCih7YEYz8_-VSC8bHOXZ2R9Mh0Ymtd7p8RsJ26_9-UnATsyITnbpez2rocPmlnLO3gf1Fy7cGvdfZzEmDwg-vG9B9paUAlIah_8sXqszJ-86Ip8ZIszOURtq6ZssLfRxlAVbGldHoJaCQGJskgFlXK7mJq3ge4GCoGyu_mGzreNVRrgzRwrFL1eS0X6Xefwdi7O3sCduuJeCpetli2NTRWu50O2zi95xn_GFgsysWLDi2BHUJoyL7iMECOR1PrAKkcUs6jQbvuxicTkQLVvJ6P5EG5w5qXDH_kXda2NCSwQyVwTrPEcl_EY6vUeBUdLuoucfZtEdcXmpB3Y9wyTnI2x3hvHhi8jFEtEm")}`;
        let saveKeywords = true;
        let actionTaken = 'standard';
        let currentTagName = candidate.keyword;
        let currentCheckedThemes = [...initialThemes];
        const isMobileReview = typeof window !== 'undefined' && window.innerWidth <= 768;
        const popupRes = await callGenericPopup(wizardHtml, 2, null, {
            title: `${__xT("5RU-NgZhc1zyAxsIP34dgW")}${currentIndex + 1}/${candidates.length})`,
            okButton: __xT("rEJv6jNsJHn39U_4ZwJ2nMqSLTb"),
            cancelButton: __xT("rXJv6_euaiNeWWzNatkpnIhYle_"),
            wide: true,
            onOpen: (popup) => {
                const dlg = popup.dlg;
                if (dlg) {
                    dlg.style.width = isMobileReview ? '96vw' : '80vw';
                    dlg.style.maxWidth = isMobileReview ? '96vw' : '900px';
                    dlg.style.height = isMobileReview ? '90vh' : '80vh';
                    dlg.style.maxHeight = isMobileReview ? '90vh' : '80vh';
                    dlg.style.display = 'flex';
                    dlg.style.flexDirection = 'column';
                    const body = dlg.querySelector('.popup-body');
                    if (body) {
                        body.style.height = '100%';
                        body.style.display = 'flex';
                        body.style.flexDirection = 'column';
                        body.style.minHeight = '0';
                        body.style.overflow = 'hidden';
                    }
                    const content = dlg.querySelector('.popup-content');
                    if (content) {
                        content.style.height = '100%';
                        content.style.display = 'flex';
                        content.style.flexDirection = 'column';
                        content.style.minHeight = '0';
                        content.style.overflow = 'hidden';
                    }
                }
                const updateWizardState = () => {
                    if (!dlg)
                        return;
                    const inp = dlg.querySelector('#wizard-tag-name-input');
                    if (inp) {
                        const val = inp.value.trim();
                        if (val)
                            currentTagName = val;
                    }
                    const chks = dlg.querySelectorAll('.wizard-theme-chk:checked');
                    if (chks.length > 0) {
                        currentCheckedThemes = Array.from(chks).map(cb => cb.value);
                    }
                };
                const nameInput = dlg ? dlg.querySelector('#wizard-tag-name-input') : null;
                if (nameInput) {
                    nameInput.addEventListener('input', updateWizardState);
                    nameInput.addEventListener('change', updateWizardState);
                    nameInput.addEventListener('blur', updateWizardState);
                }
                const themesContainer = dlg ? dlg.querySelector('#wizard-themes-container') : null;
                if (themesContainer) {
                    themesContainer.addEventListener('change', updateWizardState);
                }
                const okBtn = dlg ? dlg.querySelector('.popup-button-ok') : null;
                if (okBtn) {
                    okBtn.addEventListener('click', updateWizardState);
                }
                const loadMoreBtn = dlg ? dlg.querySelector('#wizard-load-more-btn') : null;
                if (loadMoreBtn) {
                    loadMoreBtn.addEventListener('click', (e) => {
                        e.preventDefault();
                        const container = dlg.querySelector('#wizard-themes-container');
                        loadMoreBtn.remove();
                        const frag = document.createDocumentFragment();
                        remainingThemes.forEach(tName => {
                            const lbl = document.createElement('label');
                            lbl.style.cssText = 'display:flex; flex-direction:row; align-items:center; gap:8px; font-size:12px; cursor:pointer; padding:4px 8px; background:rgba(255,255,255,0.02); border-radius:3px; user-select:none; white-space:nowrap; writing-mode:horizontal-tb !important;';
                            lbl.innerHTML = `<input type="checkbox" class="wizard-theme-chk" value="${escapeHtml(tName)}" checked style="margin:0;"><span style="word-break:break-all; writing-mode:horizontal-tb !important;">${escapeHtml(tName)}</span>`;
                            frag.appendChild(lbl);
                        });
                        container.appendChild(frag);
                        updateWizardState();
                    });
                }
                const undoBtn = dlg ? dlg.querySelector('#wizard-undo-btn') : null;
                if (undoBtn) {
                    undoBtn.addEventListener('click', (e) => {
                        e.preventDefault();
                        actionTaken = 'undo';
                        closePopup(popup);
                    });
                }
                const stopBtn = dlg ? dlg.querySelector('#wizard-stop-btn') : null;
                if (stopBtn) {
                    stopBtn.addEventListener('click', (e) => {
                        e.preventDefault();
                        actionTaken = 'stop';
                        closePopup(popup);
                    });
                }
                const passAllBtn = dlg ? dlg.querySelector('#wizard-pass-all-btn') : null;
                if (passAllBtn) {
                    passAllBtn.addEventListener('click', (e) => {
                        e.preventDefault();
                        actionTaken = 'pass_all';
                        if (dlg) {
                            saveKeywords = dlg.querySelector('#wizard-save-keywords-chk')?.checked ?? true;
                        }
                        closePopup(popup);
                    });
                }
                const saveKwChk = dlg ? dlg.querySelector('#wizard-save-keywords-chk') : null;
                if (saveKwChk) {
                    saveKwChk.addEventListener('change', () => {
                        saveKeywords = saveKwChk.checked;
                    });
                }
            }
        });
        const createTagAndSaveSilent = (cItem, tagName, themesList, shouldSaveKeywords = true) => {
            if (!themesList || themesList.length === 0)
                return { success: false, isNew: false };
            let tags = loadThemeTags();
            let isNew = false;
            let tagObj = tags.find(t => t.name.toLowerCase() === tagName.toLowerCase() && (parentId ? t.parentId === parentId : (!t.parentId || !tags.some(p => p.id === t.parentId))));
            if (!tagObj) {
                isNew = true;
                tagObj = {
                    id: 'tag_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4),
                    name: tagName,
                    parentId: parentId || null,
                    scopeTagId: (!parentId && scopeGroupId) ? scopeGroupId : null,
                    themes: [],
                    keywords: shouldSaveKeywords ? [tagName] : [],
                    globalKeywords: false
                };
                tags.push(tagObj);
            }
            else {
                if (parentId && !tagObj.parentId)
                    tagObj.parentId = parentId;
                if (!tagObj.parentId && scopeGroupId && !tagObj.scopeTagId)
                    tagObj.scopeTagId = scopeGroupId;
                if (shouldSaveKeywords) {
                    if (!tagObj.keywords)
                        tagObj.keywords = [];
                    if (!tagObj.keywords.includes(tagName))
                        tagObj.keywords.push(tagName);
                }
                tagObj.globalKeywords = false;
            }
            if (!tagObj.themes)
                tagObj.themes = [];
            themesList.forEach(tn => {
                if (!tagObj.themes.includes(tn))
                    tagObj.themes.push(tn);
            });
            if (parentId) {
                let currPId = parentId;
                const visited = new Set();
                while (currPId && !visited.has(currPId)) {
                    visited.add(currPId);
                    const parentTagObj = tags.find(t => t.id === currPId);
                    if (parentTagObj) {
                        if (!parentTagObj.themes)
                            parentTagObj.themes = [];
                        themesList.forEach(tn => {
                            if (!parentTagObj.themes.includes(tn))
                                parentTagObj.themes.push(tn);
                        });
                        currPId = parentTagObj.parentId;
                    }
                    else {
                        break;
                    }
                }
            }
            saveThemeTags(tags);
            return { success: true, isNew: isNew, tagId: tagObj.id };
        };
        if (actionTaken === 'undo') {
            if (historyStack.length > 0) {
                const lastStep = historyStack.pop();
                if (lastStep.action === 'approve' && lastStep.addedThemes && lastStep.addedThemes.length > 0) {
                    let tags = loadThemeTags();
                    const tagObj = tags.find(t => t.name.toLowerCase() === lastStep.tagName.toLowerCase() && (parentId ? t.parentId === parentId : true));
                    if (tagObj && tagObj.themes) {
                        const removeSet = new Set(lastStep.addedThemes);
                        tagObj.themes = tagObj.themes.filter(tn => !removeSet.has(tn));
                        if (tagObj.themes.length === 0 && lastStep.isNew) {
                            const idx = tags.indexOf(tagObj);
                            if (idx > -1)
                                tags.splice(idx, 1);
                        }
                        saveThemeTags(tags);
                    }
                }
                const newCreatedCount = Math.max(0, createdTagsCount - (lastStep.action === 'approve' ? 1 : 0));
                setTimeout(() => runAutoGroupReviewStep(candidates, lastStep.currentIndex, level, parentId, newCreatedCount, assignedThemesCount, historyStack, scopeGroupId), 50);
            }
            else {
                setTimeout(() => runAutoGroupReviewStep(candidates, currentIndex, level, parentId, createdTagsCount, assignedThemesCount, historyStack, scopeGroupId), 50);
            }
            return;
        }
        if (actionTaken === 'stop') {
            renderTagsUI();
            updateActiveState();
            toastr.info(`${__xT("UjrHdcyE-AOEYCzN-jgyVhD8rmVRlMA_1Rh9pYEyBODlxQr79r5ermtW")}${createdTagsCount}${__xT("Iamltm1JXeGM7LZdfLp")}`);
            return;
        }
        if (actionTaken === 'pass_all') {
            let passCount = 0;
            for (let i = currentIndex; i < candidates.length; i++) {
                const c = candidates[i];
                const res = createTagAndSaveSilent(c, c.keyword, c.themes, saveKeywords);
                if (res.success)
                    passCount++;
            }
            renderTagsUI();
            updateActiveState();
            toastr.success(`${__xT("8nfBjHT9t9Nq8G3p7HJpLO-m4Lc6q5NDk8Fpt2SLMysslRDw5zDxIb")}${createdTagsCount + passCount}${__xT("Iamltm1JXeGM7LZdfLp")}`);
            return;
        }
        if (popupRes) {
            const tagName = currentTagName.trim() || candidate.keyword;
            const finalThemes = (currentCheckedThemes && currentCheckedThemes.length > 0) ? currentCheckedThemes : candidate.themes;
            const saveRes = createTagAndSaveSilent(candidate, tagName, finalThemes, saveKeywords);
            historyStack.push({
                currentIndex: currentIndex,
                action: 'approve',
                tagName: tagName,
                addedThemes: finalThemes,
                isNew: saveRes.isNew
            });
            setTimeout(() => runAutoGroupReviewStep(candidates, currentIndex + 1, level, parentId, createdTagsCount + (saveRes.success ? 1 : 0), assignedThemesCount + finalThemes.length, historyStack, scopeGroupId), 50);
        }
        else {
            historyStack.push({
                currentIndex: currentIndex,
                action: 'skip',
                tagName: candidate.keyword,
                addedThemes: [],
                isNew: false
            });
            setTimeout(() => runAutoGroupReviewStep(candidates, currentIndex + 1, level, parentId, createdTagsCount, assignedThemesCount, historyStack, scopeGroupId), 50);
        }
    }
    return {
        applyKeywordMappings,
        openAutoGroupWizard,
        openAutoGroupBatchMatrix,
        runAutoGroupReviewStep,
        extractCandidateThemeGroups
    };
}
