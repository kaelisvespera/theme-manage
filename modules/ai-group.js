import { T as __xT, R as __xR } from "./textTable.js?v=2.8.16";
export function initAiGroup(config = {}) {
    const { loadThemeTags = () => [], saveThemeTags = () => { }, getAllParsedThemes = () => [], getSelectedForBatch = () => new Set(), getFilteredThemes = () => [], findThemeObject = () => null, getCachedThemes = async () => [], callGenericPopup, closePopup = () => { }, toastr, escapeHtml = (s) => (s || ''), showLoader = () => { }, hideLoader = () => { }, getAdaptivePopoverBg = () => __xT("IWmndfD2gpBbHjpvRsp"), limitConcurrency = async (c, items, fn) => Promise.allSettled(items.map(fn)), softRefreshUI = () => { } } = config;
    function escapeAttr(str) {
        return String(str || '')
            .replace(__xR("MJb", "g"), __xT("CGZXzdnFBr_VLb"))
            .replace(__xR("eJb", "g"), __xT("Tz46R-59a2f3wXm2"))
            .replace(__xR("MSb", "g"), __xT("CG8RzrFF2h_VLb"))
            .replace(__xR("peb", "g"), __xT("vTkSNhmvcoa"))
            .replace(__xR("pJb", "g"), __xT("vTkCNhmvcoa"));
    }
    function extractThemeColorSummary(themeObj) {
        if (!themeObj || typeof themeObj !== __xT("PI4BRTk9sRfcwQy2"))
            return __xT("p1OgqTFOLuW");
        const colors = [];
        if (themeObj.main_text_color)
            colors.push(`${__xT("Myh-D1ic")}${themeObj.main_text_color}`);
        if (themeObj.quote_text_color || themeObj.italics_color)
            colors.push(`${__xT("Le9zkuic")}${themeObj.quote_text_color || themeObj.italics_color}`);
        if (themeObj.blur_tint_color || themeObj.chat_tint_color)
            colors.push(`${__xT("zAf_Rtic")}${themeObj.blur_tint_color || themeObj.chat_tint_color}`);
        if (themeObj.shadow_color)
            colors.push(`${__xT("heJM-1ic")}${themeObj.shadow_color}`);
        return colors.length > 0 ? colors.join(__xT("eeb")) : __xT("CU8drTFOjYt");
    }
    function extractCssHeaderSnippet(customCss) {
        if (!customCss || typeof customCss !== __xT("2I4oR-d9LRftwx_2"))
            return '';
        const header = customCss.trimStart().slice(0, 600).match(__xR("ASlMyGqKeyk3ilXpycCjwPLhD-zDDBoKL6z3LkPOXA0EqaIFj68JXE-vbEzr9yRGLYR3UMZic3R8xRccjRLzBl7g_XHBAZ-d33evqb", ""));
        if (!header)
            return '';
        return (header[1] || header[2] || '').match(__xR("BJ8ymHzzMa524rHVQGaLHLAw1iwAlbSbSDIQ0rrfyj3pUBwGKydoclP7tk5sTXLtHzh-5j_LF_aWtOtzcCzl1n7eGIN25CO8x8Le7XXZ9b8X93N16irENo5b7iBalszfhUHXzTfDZKpAWPcKWQrzPPNkfVaTWa", "iu"))?.[1] || '';
    }
    function getThemeFullDetails(th, includeAuthor) {
        if (!th)
            return { name: '', colors: __xT("CU8drTFOjYt"), cssHeader: '', fullObj: null };
        const name = th.name || th.value || th.display || '';
        let fullObj = (typeof findThemeObject === __xT("zx6yuPmyPAfXlBVc-MowgW") ? findThemeObject(name) : null) || th.data || th;
        const colors = extractThemeColorSummary(fullObj);
        const cssHeader = includeAuthor ? extractCssHeaderSnippet(fullObj?.custom_css || th.custom_css || '') : '';
        return {
            name,
            colors,
            cssHeader,
            fullObj
        };
    }
    function formatExistingTagsForPrompt(existingTags) {
        if (!Array.isArray(existingTags) || existingTags.length === 0) {
            return __xT("kEdrVOOZweZjKGLtZewM8rr1");
        }
        const roots = existingTags.filter(t => !t.parentId || !existingTags.some(p => p.id === t.parentId));
        const lines = [];
        roots.forEach(root => {
            const children = existingTags.filter(c => c.parentId === root.id);
            if (children.length > 0) {
                const subNames = children.map(c => `${c.name}${__xT("qeb")}${c.themes ? c.themes.length : 0}${__xT("O2Yx3a")}`).join(__xT("pA7c3a"));
                lines.push(`${__xT("oN2XuoayFR-kQCFBVn4SgW")}${root.name}${__xT("PP2ZuuLtmF2kQCFB674SgW")}${subNames}${__xT("qVb")}`);
            }
            else {
                lines.push(`${__xT("oN2XuoayFR-kQCFBVn4SgW")}${root.name}${__xT("vA7Q3a")}${root.themes ? root.themes.length : 0}${__xT("pF8De1EaZAa")}`);
            }
        });
        return lines.join(__xT("EJb"));
    }
    function parseJsonFromAi(raw) {
        if (!raw || typeof raw !== __xT("2I4oR-d9LRftwx_2"))
            return null;
        let cleaned = raw;
        cleaned = cleaned.replace(__xR("nzwNeRuB0SfWAul-Whnv6ABD7xYPvnVIr8UgBaTSFjwpW8ceLJD1kZigAhMfHJFl", "gi"), '').trim();
        const codeBlockMatch = cleaned.match(__xR("7MFuYwRctl8CsGm6wniBZucXEaKNjSBydr5oHu1tB9UGJPYcmGqSj3Qh_t10lcwaIVd0OMXB26GH_zZv0bNOP3q8cP9", "i"));
        if (codeBlockMatch && codeBlockMatch[1]) {
            cleaned = codeBlockMatch[1].trim();
        }
        const firstBrace = cleaned.indexOf(__xT("LSb"));
        const firstBracket = cleaned.indexOf(__xT("zSb"));
        let start = -1;
        if (firstBrace !== -1 && (firstBracket === -1 || firstBrace < firstBracket)) {
            start = firstBrace;
        }
        else if (firstBracket !== -1) {
            start = firstBracket;
        }
        if (start !== -1) {
            cleaned = cleaned.slice(start);
        }
        try {
            return JSON.parse(cleaned);
        }
        catch (_) { }
        try {
            return JSON.parse(cleaned.replace(__xR("NtL2tc7o7SGiwUealsxQBs8-5-yUOa", "g"), __xT("HA7b3a")));
        }
        catch (_) { }
        function autoCloseJson(str) {
            let inString = false;
            let isEscaped = false;
            const stack = [];
            for (let i = 0; i < str.length; i++) {
                const ch = str[i];
                if (inString) {
                    if (ch === __xT("Neb") && !isEscaped) {
                        isEscaped = true;
                    }
                    else if (ch === __xT("eJb") && !isEscaped) {
                        inString = false;
                    }
                    else {
                        isEscaped = false;
                    }
                }
                else {
                    if (ch === __xT("eJb")) {
                        inString = true;
                    }
                    else if (ch === __xT("LSb")) {
                        stack.push(__xT("aVb"));
                    }
                    else if (ch === __xT("zSb")) {
                        stack.push(__xT("NVb"));
                    }
                    else if (ch === __xT("aVb") || ch === __xT("NVb")) {
                        if (stack.length > 0 && stack[stack.length - 1] === ch) {
                            stack.pop();
                        }
                    }
                }
            }
            let repaired = str;
            if (inString) {
                repaired += __xT("eJb");
            }
            repaired = repaired.replace(__xR("KGZazgFFoT_PLb", ""), __xT("BzokRT297RfYwxN2"));
            repaired = repaired.replace(__xR("gLZazgFFoT_PLb", ""), '');
            while (stack.length > 0) {
                const closeChar = stack.pop();
                repaired = repaired.replace(__xR("gLZazgFFoT_PLb", ""), '');
                repaired += closeChar;
            }
            return repaired;
        }
        try {
            const repaired = autoCloseJson(cleaned);
            return JSON.parse(repaired);
        }
        catch (e1) {
            try {
                const fixed = autoCloseJson(cleaned.replace(__xR("NtL2tc7o7SGiwUealsxQBs8-5-yUOa", "g"), __xT("HA7b3a")));
                return JSON.parse(fixed);
            }
            catch (err2) {
                console.warn(__xT("MInYVF2W_S4Z8AexZBnNxpNvKbj-sQ8PuHniIPqdewRuTpNfZqC"));
                return null;
            }
        }
    }
    function getIndependentAiGenerator() {
        if (typeof SillyTavern !== __xT("fKZ_6NNyfOy9cbuVdHGNKCft") && SillyTavern.getContext) {
            const ctx = SillyTavern.getContext();
            if (typeof ctx.generateRaw === __xT("zx6yuPmyPAfXlBVc-MowgW")) {
                return async ({ systemPrompt, userPrompt, responseLength }) => {
                    const res = await ctx.generateRaw({
                        prompt: userPrompt,
                        systemPrompt: systemPrompt || '',
                        responseLength: responseLength || null
                    });
                    return typeof res === __xT("2I4oR-d9LRftwx_2") ? res : (res?.text || JSON.stringify(res));
                };
            }
        }
        return null;
    }
    async function planTagTreeWithAi({ userDemand, candidateThemes, existingTags, includeAuthor = false }) {
        const aiGenerate = getIndependentAiGenerator();
        if (!aiGenerate) {
            throw new Error(__xT("UHZjMt2Ce4ju6gQjCsEPNiK2kN9aZicy2IDS7TM_6SaGFsI1dssH_TpLLh7u11bNaULAs-cZO8QQbWl6MQu"));
        }
        const existingTagsDesc = formatExistingTagsForPrompt(existingTags);
        const sampleThemes = candidateThemes.slice(0, 80);
        const themeSampleLines = sampleThemes.map((t, idx) => {
            const info = getThemeFullDetails(t, includeAuthor);
            let line = `${idx + 1}${__xT("4bmSd8_-6JwrH_Pvhsp")}${info.name}${__xT("So8r6zyyULypOzqAhHbBKdFt")}${info.colors}${__xT("NVb")}`;
            if (info.cssHeader) {
                line += `${__xT("S2rk630HX2VIJDaJNI2Tnm85T2P")}${info.cssHeader}${__xT("NVb")}`;
            }
            return line;
        }).join(__xT("EJb"));
        const totalCount = candidateThemes.length;
        const systemPrompt = `${__xT("BIWtw-5XZz6WjrzWwPHlNYA6FAnpmWqDNVXZmvKg0wg4MprHHuIqQVAaD-TLZlEl2SLixBbfgIfTQ2__0NsV84E8nz3jGxuKtbi8EmTyWX8_HqvqPnb64uA44UNiJGFL9oVPCITa7D2Y5QjeFWRw2V7N8e_lmHBP3WQx5ykVSohyoHs23YGHYRUxgmrNCdUP5F9nujjPLAJiA0Zxg71AdBUgwr5OhjU9UCUVb52AbLXyeEbmxnWYx_Ov9RpuJFv9XfcPCJ0v6IbZRn26mpUO9KwgcVlysE0DmpHLsalY2lMIttMxx23A_ene4a6IvV3UXAkHUWV4DBkApWeCiAu2ABiWOgqVdNwwf6iKJ0ksqNkgBWVIytcHa0IkhXhc8NZEDTvRAZlJ60qP00ByHx9TvJLyEwcwltY97HP5XWGQVY1UDJoCL3ebuJLzVxkPhFdDLfvuYNVB4TmHfBkkKPPPbLNsob8w9UPMNABC-_qkpRqOGMMlcA1XxxexbaCw8zKax3COrdinMnWujCNNFAK578z15YNMxovS04y1pNgSI2ijz53UnzkMM135_hWSVaN513J7rfNkQV3r_uYYqICASLQN3kvuf_BwxddNqpbXbAlu7OY0UKk-eTgrYv2Hop")}${existingTagsDesc}${__xT("edZRJH1Sb6VOti-O5lnsg9J1ZemND-sWnVJVtv8Czrs39p7xNpM4M7B1GihaO8xiNSM4MsBU0eNro2nydprSzzttRDXijt6wFXmMimr_5ztUCMGRjzXFDiOaQcP8Df1JVZQQVt8Lp8PuJkGbSfiJAHXaYWLVdfzxZERvuPdGrStPsWa5LP0d9oRGM8aAPlZGsC_Se6BiDbIqGH1PUoy2j_MnKHcVyLVK9oyy7cJj0R_kTCEKAD3Y7Xy1twtGupfd2waXbbrMNlY4cD2JOpezn98kWOMbpbgZ0kcCHV51svWKN6gnBMWfIzG2zDcjyKrSeAYdVXLWCao8G6f8C7yt7Awk52aIbKiBpO0gUsphEsfn75fVvhVNEiqz7cywRIqV3nQDkBcAdgn4xvDmgYWsfTZbGRuIPvT6P_6tfsptcjABnDW9hSI6TO3yV24VsiR8n_-IjUrVQnpn60188q_S8o3LcRtN_rny4zvTfy7QD7Nl8qPkkpGKMRSrOmovKGpsVMENWdtz6EKqpfW1DO3HXpMmTHFIl6fZO_TXiEVobJeu8etIAT2g-uRr-owyTQjszRmcj4bqnvS2lbVaMNZlelG0yEpqRMERAVFLMZhA0xZMEYIwsoaoCOqekxBWrut0m-C6po5rmTuFe-oppn-Z_u881bCyL0sEbkcIonjDcHzTVuEDoFnKchsUlwMpVnI2tmYOZv9ey07fLfvfn5DbaiKtyU9gQbyk_uMR1_bIZE6d8mN5_ghJWP6FXny4a9Lc4twjq5gmxlluvES9lfVqCDKkYosD3LYJiPKpgjPMQxnqKZkaORXt6AELKq2Dv8Y0uRGX4VTVm8LJqcoclrfy7hZCDYXIl9kn-yjAtS-9kBNgc2uy9hnUKs00Si_Dbe4Zku3qIQSE6I2tETZ2agILv5gEQFgTYcwVKQ17bbHR00HtX4t3zN_IVSr4-AUaFCFks3580NkTuksX94l2RAUdOIiFd4ZVqIuQGaYi3NabgZmIO2TxIals6Sa6Y33V11r4l5Nwj_pmm1FHVL6O0PuUumGzMfzqV1nztr64pnUcpJR3F9LEwfe-zRPc_A0nKjeiG7PvGGswz1XBKUQk0xDHzEo7JsVM9UyYUDpB8xxOXGO2bELIf1-1p6OT9HyfX-1zV7MNiwI7G6tuj2PL_mP87GZU92aKGpIo5VOphfdyujqDWxJhwTmP0N9YKjAHm08a4__f16_LAjyDCB_FoPWfHBDhD8KEqzhXw-gr6qXyBYEg1Fu6uFjcck7phgTxSc3c_0lYPO-O5NQ52__-P0Je6yfUne7bG30FCNURwcSW6ZMYaqQoXbJ96E4e6I1OXaKPPYRR6D34B2CxOP3AXFRgRtcAvMnFRRL_g01o1as3OxDRAGez32loITah-7IPxLoECZGfF4rG8Sdo78gyTQ7o8mjebGp4-2wa6DbXNROUy8VhmbyVoaywb9cg8aQTXZgeqIA9BdPPfwElKTQelFFrG_Excq1KQwpERniBg1xz9M1")}`;
        const userPrompt = `${__xT("FTeZTikgSlO615poDxZypOc0mdP")}${totalCount}${__xT("5q6Fyv9Rc2ycOqXdmWSnF5TEkBiGZwBkSpqTGajM_NGj8zgFYyxILAUR7L0dGBbPj_11VjG9BV9")}${themeSampleLines}${totalCount > 80 ? `${__xT("Hx25uumy-K5LHR7T156SgW")}${totalCount}${__xT("IamltuybSqLKLkh-WXC")}` : ''}${__xT("o1ZGXed6chP4s3LvDQYjdEbg5HpFU0LigEb")}${userDemand || __xT("KjMTkxhFk1Ka2zIo2VjOyM5EXYfj6Mo7U2FSyKjhZ_cfd4yrKj0yteoTzLvLje0FRXVsQ4oDPcyHPDiwjH7AfZPPtYKd5jTBacupfpB8Qdm8GemrnWzL_hna1zv5WgkIcWAn6kG2FZk9fslvelOvtk-D7nkQYL-zZtfSnW1wHfXVuwgRonS7P0NpJKC")}${__xT("bmV38i3MtB_ZfyrmwwhtQpM2-ebULLFRNzl9SdZV4SN7OjQ0N4PeLlY2u5P")}`;
        const rawResult = await aiGenerate({
            systemPrompt: systemPrompt,
            userPrompt: userPrompt,
            responseLength: null
        });
        const parsed = parseJsonFromAi(rawResult);
        if (!parsed || !Array.isArray(parsed.tagTree) || parsed.tagTree.length === 0) {
            throw new Error(__xT("_s1QOyQL-KRFEkctvKn9221SLn7HNxWkeuVTHIo2hMcZDQWPDGtskqxO_zGAf27jaw1k5R4m"));
        }
        const tree = [];
        const seen = new Set();
        for (const root of parsed.tagTree) {
            const name = root?.rootName || root?.name;
            if (typeof name !== __xT("2I4oR-d9LRftwx_2") || !name.trim() || seen.has(name.trim().toLowerCase()))
                continue;
            seen.add(name.trim().toLowerCase());
            const children = (Array.isArray(root.children) ? root.children : [])
                .map(c => typeof c === __xT("2I4oR-d9LRftwx_2") ? c : c?.name || c?.title)
                .filter(c => typeof c === __xT("2I4oR-d9LRftwx_2") && c.trim()).map(c => c.trim());
            tree.push({ rootName: name.trim(), children: [...new Set(children)].map(name => ({ name })) });
        }
        if (!tree.length)
            throw new Error(__xT("ANOapx8M_K45XKO4F3YRslrgo1t0kdL2UOvDNbks"));
        return tree;
    }
    async function assignThemesToTreeWithAi({ tagTree, batchThemes, userDemand, batchIndex, totalBatches, onProgress, includeAuthor = false }) {
        const aiGenerate = getIndependentAiGenerator();
        if (!aiGenerate)
            throw new Error(__xT("DrcSG92RfQHSucsDNRMKNfEUXMTdX_TY5e3LqW"));
        const treeStructureText = tagTree.map(root => {
            const subs = (root.children || []).map(c => `${__xT("eJb")}${c.name || c}${__xT("eJb")}`).join(__xT("pA7c3a"));
            return `${__xT("4pmSdJtOUq9KB_Pv_Hp")}${root.rootName}${__xT("mCaUt8YoiSG-wUhoASW2H7y-CowOOa")}${subs || __xT("0Coo6BELGuW")}${__xT("NVb")}`;
        }).join(__xT("EJb"));
        const themesDetailList = batchThemes.map((t, idx) => {
            const info = getThemeFullDetails(t, includeAuthor);
            let line = `${idx + 1}${__xT("4bmSd8_-6JwrH_Pvhsp")}${info.name}${__xT("So8r6zyyULypOzqAhHbBKdFt")}${info.colors}${__xT("NVb")}`;
            if (info.cssHeader) {
                line += `${__xT("S2rk630HX2VIJDaJNI2Tnm85T2P")}${info.cssHeader}${__xT("NVb")}`;
            }
            return line;
        }).join(__xT("EJb"));
        const systemPrompt = `${__xT("25NxBcbVHpWujsW79L3sPJHhk3q0fC7fAfNkgC0fsa4IDNaXTuMC0DBxsTu_eHuiaCJHb-nIEKYSUPzPn3t4ybJDubyTSfKXnOzcpbuiqVtMHHj_687HoU6uvS81GDqfd5p4D7AMytD7_tPeM28QLrCRKxtwWa")}${treeStructureText}${__xT("y3ZmPdH5RFwtLwVB1gEnwu4z398OLXyx")}${userDemand || __xT("s2xwKMg2KVMaYzqU")}${__xT("D6CqeBi_wW1tLUeq6vjA-JbPeWt_7rhngb3ZjmT1c4pZhkcr6mBeo3poEo3dwvM1cBMow9zonappcem_T3KB62vnxeynuYFR3j1wtELAyE2wsYN8RN09Sv7W0-1GDZx_YENG54pTfYdnAFLLOBqwNWwYPFXgVxqq3MukafcrLygHRLncFZPoJbiuYS56nBmsJ7H12Ju_UtWIC4rByr9W-qpYEwrE3khX9WiVH6hzn1YYkUyLt98ABmVhQfSdduTNSC9YzlFBY1JFEsWWvFGIGwfIInqMoHvpx2rKIXKiBudis8d2la8gBxqJRZ330sRtcq5PN93pdDat5luSHVYoNSRpgdU0R8X6bHKbV6oG3X7cpSDWrOaXlrqGK4dayvgM5r6Mru-bi68_ByZxRBVQ3jbA9DvxyWFlggYHgHr8X8qi1rmdb8X_sAF97_-lYBbWnPj_Ia5QSOm21yoajUIeS1ahCPT3fJexuFnIssoiRP1qiB0ACQaS7vLwmbn4gPtQgsDEgKq5koDxEQl6DieKmpPQ3gdpRrpVTmnE26jbgGZjfrtuiaJJZ_6NAP9rIOcBNW_UWCTMlXwaxBjTaHAQ9JFYuPJSP4rmloGsFMY-cCzC7FYgzc2Pk2jBTur57Hn5sYTlDFrsI55MoknYScEe-9RQWBkyTr7NlJGzJQHctpiP1B1WhdlxKd0i-m-auCQO_Neh9C-15ESvBkdaDzDmHEvSS5QZpvO59Tf87nHXwUZzMMJ65t8d8DfPLUBPg-_Ba8lZZy0RxFn6WbGJdrXph4tdRg659xsvcS5-JuqN4M5DBhyOHYiG0c8vFlLpeE_NkPjDL2JdTrV7_cYJkzj0jsbBZGPEIeUOvhFFKAMuUL9NE1d_R9I5TNNADxqwhMvUbtpLiQ1R1rhc2_iygwuOq-cctKbvHh8dyMx37Dhm7VUhHdGXZJlONMYryScOHRKT_jS6iRDyHdxsKnDAcCHGIt3UaNqOQA-fVt63IiY7G1vDNJo_e8AQb7vdPOtRvxcVcGGGLmR-wjUUm1wzhvNhEUwE43sAWDf-2t0-lrXtaNQTvlXr0JfJkYnJMvKdkh49avOFMjdS2l3TvCXVtBhJpoH6h4N7FL8TDzxe4or9TIQJ0YcUCz1hgx0pzXpdMiNYRrli5lKrmrYcdlW9Po_-Cph5iewlMZZp6Ca5M0y7Ez7Az0SYbjasZTkod07ah82uOEAxTSSFO7774aekGssTMGdXG0IdWDyrfd3nDQ5PRx0KixeuA9DvXKPXy4JHcvk-zQYu8DkcxsOjzyYna5xyQ_40nviauA9bm1vHvlGLpfiq4004T0ux_sUMXvRD_qJ3MQ8E1GyG7YTVEIGSkDL0go_qVbFR_dvu7ebR_BZvCqq5o_K9Cx2QTOZDp4y8VO-yzW_5x9k3-NKkl02P0tHdv2IeuvztuGvvs4Vzm0WrcnRL5wdC0Ln6gcYkxs4m9EgkpTOUsMrU60RxWGOgp5S7BYaaGCWecTZAvV3_nrVC1oP45fX2P0OqRgmozimCObQfyKZviQuJY6csdk03Oc_CZW0J4O9_wi4w0GuzR1kmX4pKpE--3qYAo1RRsXQhhhHRhztUpFqUWb-r0ecItkd4Lo46E9L7CwpM7hN9rNxNomUWLv_ssqywLl11smzW1xNEZEwhN0UsViGGGgN1bqxPGZVnw-gubUHa8JlZmHksJeJnx9PQ7b-6q2G4lcMtmcW8tVQuvGL0_uQoRZaQouCGr1CULDr0_h7klWGQ2ztXRUkgOS6lY_5QpEVrytt3BfdAZWYUUi4bdf-SSRL1vgJF4WzloKOlVm4zYbdALuA_HRmgYVa-yN8iIpiCb4xY8HijDvCCxeF_deNm3kzyVqH5HTCeWg-7fxfdpWY-hgmhTERjGxz-5CDzbTv1b3Pmt9DKe_5-Ty_uALiBtcmq_gMMjV0p98Aur_qmvwpPbEmTgTAu65DMyVaiGc-hdMt")}`;
        const userPrompt = `${__xT("YO8MwffTIo-YJ1x2")}${batchIndex + 1}${__xT("mSb")}${totalBatches}${__xT("078Sa7KtWCfphhpJHYr1mNTJcFWOLXyx")}${themesDetailList}${__xT("LuaztR9mf0S9n9Aay0xJBLt-JAypgW")}`;
        if (typeof onProgress === __xT("zx6yuPmyPAfXlBVc-MowgW")) {
            onProgress({ batchIndex, totalBatches, status: __xT("ndrM604H2hT0v9BNM1FInp15D2P") });
        }
        const rawResult = await aiGenerate({
            systemPrompt: systemPrompt,
            userPrompt: userPrompt,
            responseLength: null
        });
        const parsed = parseJsonFromAi(rawResult);
        const assignments = (parsed && Array.isArray(parsed.assignments)) ? parsed.assignments : [];
        const allowed = new Map(tagTree.map(root => [root.rootName,
            new Set(root.children.map(c => typeof c === __xT("2I4oR-d9LRftwx_2") ? c : c.name))]));
        const byName = new Map(batchThemes.map(th => [th.name || th.value, th]));
        const result = new Map();
        for (const row of assignments) {
            if (typeof row?.theme !== __xT("2I4oR-d9LRftwx_2"))
                continue;
            const name = row.theme.trim();
            if (!byName.has(name))
                continue;
            for (const category of Array.isArray(row.categories) ? row.categories : [row]) {
                if (typeof category?.root !== __xT("2I4oR-d9LRftwx_2") || (category.sub != null && typeof category.sub !== __xT("2I4oR-d9LRftwx_2")))
                    continue;
                const root = category.root.trim();
                const sub = category.sub?.trim() || '';
                if (!allowed.has(root) || (sub && !allowed.get(root).has(sub)))
                    continue;
                result.set(JSON.stringify([name, root, sub]), { theme: name, root, sub, rawTheme: byName.get(name) });
            }
        }
        return [...result.values()];
    }
    function renderAiGroupTabContent(container, helpers = {}) {
        if (!container)
            return;
        const popoverBg = getAdaptivePopoverBg();
        const existingTags = loadThemeTags() || [];
        const allThemes = getAllParsedThemes() || [];
        const selectedThemes = getSelectedForBatch() || new Set();
        const filteredThemes = getFilteredThemes() || [];
        const uncatCount = allThemes.filter(th => {
            const name = th.name || th.value;
            return !existingTags.some(tag => Array.isArray(tag.themes) && tag.themes.includes(name));
        }).length;
        const selectedCount = selectedThemes.size;
        const filteredCount = filteredThemes.length;
        const totalCount = allThemes.length;
        container.innerHTML = `${__xT("uJIqTTm6rrycZE5yRNoH2jSWKKzE6TeO9zGY2JMgaK0z_X9JgmGsB51U6w7OmRcy_oudTRJac-V_sC0XbsOqmj8CO-dM-POikoghABxvnIEFlYJX6cszfh-gt_WntuKVsvXZWR5-gCvg7j6bDJyFuqYrJlWsCwjZEKPAWICuJSnC0yTz72GaHn4JXg2fH9gAPuzfUlLtatayhImwOpiOVxPpmJ5PXtNthr-YRKCysrWsBbv6dbiT2CABa9R3PkJnWIb-XlAWs339CtwepdbiLfg4D9aGnGoFjW_PUw_kPIW6tZhQYNBuy779IgmyBlnOu45q8vz5kM45NPULDy4neQATyOsAb-vfOlgb9xGJ11akwZ7vaPCxrG8hlRcdLPBUP9uvsnhuvvbhJ943QSqWnoDA-Tgv265pc3eu4GwHSpPTjIjMkaXf4PBpke_9Y7tfUH5hBCPla8mbMam6pNci6ZlMlhgjEjS02sOxhBAX4rJbwu4uW_XeNgklx-yQoDPFnSRdf6ISG1kU2_dHcCxwJCjRemmtdJdOhgmCEOV1n4fKSzItUOGHXGNkHhhV1-lVkPdGo3Iryf1hfc7IEBhn9Q1jXC2rae5Pd8P4cbBkkgAUcqzhzT55DamgTjmdXC_croVl6opwlj73XIvXnrVEmcWNj9TA0BvAWCxV7_bFyXI8ZUjMeIFdzw8alILnFCuU6JJE3aD5QrGfWYUIg96mAIDA3zJaRvQgFwhBrvFnNgU279GEYhqhGpaLG2cDwRR1-Cuw0Gxjv8cnbXn5PNhCtGJA9fTBFzHaW9JtUKF32NLxNLgF9WJBNGmhAdjS8NzaNULb4zWpqSBMNei8PUOFVhflIdf50PBLlpgneHZQO_X4jq-2PZx74BzIurWvZknIkdDGb80tVugckQ-Dp8q-uOQbCJitS9eHCzfwZOGDF-6K9RL6nDWu8uClH493hJsiad-RyItF2uXgb8DuTBuSHm5KMaLn2Chcl8VF_JQcTuWgwBnG8rkvKBC-by0AmOrNckytDpdMS3Ix_8vpYcqeJAyJoWBAKRTgkdX98X0189lWiVqQLZPlojQnz6yGmAm5R0HtdyA1t8VfIv51Nc20a5j8dkmdykddYg6yZTroZFCw1V7xlNCh9jxqslRjw2AZBqWDVbnuWoB-VeIDiBfifTi2JcsaeZ9_x3MvFqK-V1nZIKNqpOtQMWfaC73Zqts07x0HN_DeZ8Tot5xIVkPbNw4CQRUCMQo41s_0u2_sICqoNHlUbQHWeryE8SYtR-7XPC4UdoG73vv3QEulWXVhYpWNGtlqDymive4aX_VBtg0McG_u4Nf67Y4Dy3bP0WZp-jpHFpWs-uxMtlvRLKF5tYlRd4nXC0qhKirtmoM5-DjvtwBo9aqg3xnc9ZrUXB_huLr4nw0XoI5dr_rOvrYAdVy1DeNU7i3hc2l7wQj02IMp_ev3kPYcnx1hBqZ_4AHsEMkSYilgxzgj9-Hji0GRuxGSnazLN2_vi9xPdTiNxF-F8qzU1wcQuIoDbTkNp5gXE-gSVjqoji3HAtxZ5M6AwC9zzVV9Hu0zso0fWl94eRIiSLpSWfomhUyEyN0W2F8r1ro1blvA0QTuXjCRNEVMFt6XWwhdpuNM8VTg8aGIVQ2JHzV6zPKxeB8-CzUvyZhfE1kIZ1Jzi_MRi_oRVFOHPd8YO69e9FdwtaRlxkx1D0n20rvwZqafSfdNYan1eHzt1MQ1hAlnZc1Rodzk3NVJtcf78SPOiwt4wK0OjcpEMdP-e2iz_6s70FOxoRBjG_D6PfFVgLFLcBlUL4mbhue_C8K4kkG4Kpx7EpXhuljIpT0lOIpjmYG598_V_QQ6-akV3OlrYz9fpy_b3212fZAc78brq0qIqsNTLw2tMHK3Al63bVMDAJNiitxqHnBKevayu8VwStNs8DWC9o_pS6XWTkcE_zIm9n91yb7oHDIsm8nhXDoo0oYKjFE7QeSV-SjE1MMzcGOCYQPs6-Kax_OTzmwhwWEjKFp9aYGZFaC491zeFRdP2AR3_NZU7x5n72Ir6HNXJf7RrITYHIZLCPJnPyO_o9Y2Xvx0wg7fD9sQ8pKMFp9PE4RDq1-cFSlvU6uR4qX63TAsR6FkcTVdIvuFWvYx44E5d7QgYV8AW-fJFAgSApxZF87UR7TpPIRKMFd9ei-5vzlOb3Xg9GnKLtC5xj-7bV_krfZgKDb_xP5x3ZSVI6wjHb5Q0V80MpOtf3iMxdehs-Len08GQW_0MYcWVdQ_NeVypXLrhGjETpPRf6G8Y1K6Cy7B-pQlMgJfxWoLQOnxCs5F0Mw3K3I9dmVM4ook4hrVYiNSo7By2CUesmPHm6Xz3-kM1KxxBgmtATj7nClX4gghF1hSysz1i0jOhhSHZctjPcPPsYwzgxU-95TKiV5E5bqjKb1FhMYB7y0UCClRHUvFgqhhcP8GaFvaNIgxDPi9e1zn3UcClXv2-yQHfim9BFifJ_GFVcekgEvReQGkeA77-uRdh4Dbg0jYQrPEoxZTLf9LCrpYDx2YqomjClR0csHHld_X0xxZSn5hgR_McIXuEN0TrC-KLZTvST1nkH6Eyj7B8Q5G7OboNvsKk1w43cbOXClC__9A83XozPlDqQAjIgQjY2gHgKObfoht9toQnA-uttCIe8vEtsvtWqhzan5TrAVINlPiYh-yWKVCZQa8vC_OY_lvB2ZFreoiQo1DujmwAiScrL3j45dKuadtQCksMoZQL_wV5cZXQgsBMsva-G0Kqx4GjUHz9g4nGp7IbKT23BrzkejvY6BZq0GFkblZMKo4B9-CQWdnAGK_Oso7okv23susg62-SQwb7SkVTrFeDzvgoVTBLbUGegvN9gIVaZqTwPJlJLk3tICoppg6fX5ZZimjkmFoOiIUFJ3rmMRINeIIzJXa2zLFQP4H7428qYWVeXuqidp6MmpjL0XG4dKDtEmRUfwev5BLTHRB5DUbL2ElZZtWsD28Y3AwlBazfeuKuzNs_dtGpxCUZcBHqBhVJwPnRFJFKS2l05Ka7VNP9rAEg9ZaT_Wc_z_zO24mhEtI_0i2yZGgNRslGxRHF90K40-nCGhBjM2X1cbUTta5dXglRCNJ8rNFxig913jFdfoxO-e8fZ5pJUwUJRnrnm6yN379VmSEAliYVaCa3oYN6pN7hOwWJ2Xxf6rQokuC54FYqap0gnH9AP-JoTFkkDJ6nHnAZJjc5WO1Wym3A7hDfI86MuW8cAORJ-QF6BwgRBBjb4bUvhb9phiVyzr0p4_UyBzf9__CcfJIk4Bfw0XZkN_Ou_bpQf4zi1jELO_GNOKbqQVix2PjjcPicy7vtO0868XNCo5iv7Aro71yWfU3hgj4MEGKH13-zK1w-4avdLmQZ_CqiGsHcpJDgJKyH00jxjfZow5ojQngxg4kfrEhvoW40K3NNt-b9VCuf-CieRgnjxbut7Zbil0_o-IzLxed91Q7kO4uvT_7yMZXGA0QUCyGfc1ekv8")}${totalCount}${__xT("gVgDYOscdqSO_J5Rp77EcpxhGaQz66RADjmICzAiEzmC6Rw4qe71XNAuHZStmF_BNX1ApMInzXJQr5ep4U0OX7Y48IMVEprbEn3ee0nHWAm0IXl6fsQfo8EVDkOhv8S7Gk9RBhwsmT_AQA-VWlehdaXJENXITVbPCjrJ5x8Y")}${uncatCount > 0 ? __xT("1y6xuPuyIofrl15cznoUgW") : ''}${__xT("M1nggJ7fcopKFwXIjolpdCArK8bJd_dl_Xb")}${uncatCount}${__xT("9q9uHOvq35shaL7H8gka1y2au66JYQu-kgTClKqPSjSngwpsL55EnQ_e2DK-yW9reqkik7mfs8x1vLTWFUnEpHZY5WOyCmW6FU4Z8OfgKob8wW")}${selectedCount > 0 ? `${__xT("V-HEZJJwpn_J3SlZhtoDGaDX7oHpp1HCEXl5b67mH8TrhbveGQxyPoalnDnU9ALpP3778lhdSY4IqJrjxdHhEIATTW2xir62")}${selectedCount}${__xT("07Z8-1nihzX_IN6R4oMi-FJjQSZjYFxx")}` : ''}${__xT("RZdrE_J4IFA-AZq5FdKxvgOmFJCoQQTQZ0Sbbrd5FkTMlzsl1jolqVqgAOTS5S9NdLSC2MkPRcrm1a")}${filteredCount > 0 && filteredCount < totalCount ? `${__xT("UVCOyjwK9NkviwXp_OCdwEQh-KzZDBiKkFNNLN_OgAU-q9BFd6ZxX25vfXzf9dVGDgRw8btOTFIOl2_TW3sRpakOhx2WAZVdWUv4qb")}${filteredCount}${__xT("07Z8-1nihzX_IN6R4oMi-FJjQSZjYFxx")}` : ''}${__xT("TgsCWbh9EXSxPNE1v1o-9b0YErzSbGdhrxWQZPtP1r_55Gku9ZRY4AHCPtyLq2N_yokiy6FLgbRGKAqs1ImNQdyQiLzdw0XHUPr4bxgRqNqsWH0JExvGL4pkIIMKvsopjP4tAaaKuaB7ezAs6mEH_nbbqXzLjh437_b8ui_p4_1nRZ1n679Zv5-qGpHcwCC4g8Q8ASMt2mO0B2c785Xr4st-cHnyv0IdLT8qOrDEJRk8eDoYLmGRPqQbMR2zfcGPa0uwoaijDmezrRbvXSVZj3hsV7uoyE8Wxtqd9OkVsTe4TZsBbE0VWe3gIBL0BADfnQqHC6L9ANcjnl6ySO03LyWAMTMTa5r6gwFmwSD5GZnZUl-Eb4YxgHFdHcNmIsws-IQGqulPP-_pi1yIkF4HZ3dfTNbr37wkV-IHAjFLaDhc7GaoC_FokdW6KU5pYaFJ2rGbQ6Fxm_ZxaH6K6gOMKsiwRlUBd8gPmGjHOEgGtVYojvF57eh1DacCsPNc1TCNu1ckb8ukzNKoSZup7GwgFHiRaPUGzHKIA9pw33pCDKCwp3nkHVET_Vr3WHeDtBEnAxXOE-BEsxxhOXubEd_mZIhbhlz164HnLoROYX4hIJd19jQf3gjxFj8QR5OEYcwNuQkihaYZHAYjOr3Om1Q2BIc-0KpGwR5euCKmMbH-_FpGQ3tTII_k5tLRp8itKKE9SPQH_3gpb-hsdzUaWM4fUKzSBQtNZh4-cJdi9RWK_t3Gh7fZiwbeMXIdxBQ9AgSOHo_ENsiHOgCLZxKBtN1FNbUpbqovRNJs-YBTTihMzGTN5m39fNnwW-cCm39XVE_QxbO8-ZDi0hpKyXDq0Y4h9Chg0ZcF4z5x8assuE8NwkpA81rLuZ5KxyuQv-W6vPb_jQPUyZtypWmHklYypY4hIvZhDH6MprAEHuOda3xwr_ONeyFI4jX2KNpQijjo-B_m0FBLhCO3_1RUGrucyNifn7rfubVdlVpIXuM8jUPW39Kxi0-er-3JwNt50Kvx2pPMGLtLOhzfvSN1RUOHIPXR5lAeQpM0q-PmTLhccgQ98aR5Jec4PR_yY3M-a0ptAPpfDC0Q20NiJ0Twmoe8kvAiD0MrWMQIl9iWHWTs9O9MXkwyQ9Nchmw9jcwx5EKtcyCwhVtbSbE4tvpi7zuAQ7dv9Z4xzDCWegfD3EJyyEZap_0pgeCCWn_LjUU6jP31OXByNGU5LrTOaRjuX3HKIAkDXxOLtYZLDiaqoPLMVbPZX3q0WNNFJhX6C1fmST1GY2Ig_ghAWEJfnFiUiu6vlcxK3VyjOlZc6Gqnrs65PlDgZEZrPzylDdr3rq01hckvpg8fuz932msL9kERuSeQYs_gKQkiFsMlBeR5eFaxpd2tUVYRsuqUxY5SPSjuvJ3cJkSBRKGrPKPrC-xp_6GIkNIGL0Lm-C4fGuf5sO3gNHYHYKAU6hTozZN-_VNyM3O9iYE6rXYMpGLEQzngRFeJZutRuIli8ymyriRybVtcMPUC2oo1UP8leRCBxu20OsXU9Fz7J9C0TLvakX-34Ha0kPbqi8YJymENzTeUhs82iuZYArNXKqfMlQ_adajg2nso18kbIKNIbS9k3ATSzoQVNtwfnTLSciHucGB4CCIr0oV3xep_nMhQnY2q0MdlsAT3UMqnD13xYXvkztJMfu8vqllvOiFo1kpZ0TYH-GiH9qTczGNlD8iMKxWZyWR3xS2fjz-jbaK-5FUYTxRjC6-b-ioVy4C_Odp8vFlr2CFY0e-qhO4NWDHFE95qp960rNcV4LcVN0qm5LToYZm53qUXhMD2wuryldjW3MBWg5ZP6iYixEP3hSsjjrTebq9n3LDTtuYCjq1IItbclG8DUtf3Hzw8Asxa-I4RSWI0CD5MwNRLMV8VdRGn9RdKC8PRjxCKAvzGZA3u7L56cKg0G2r_P-oknooKyY6v7EBIoVy-uypyHdsCoJnxOg6OpT91BIAiNhiwAhKW_5RYfmX1u1UkeGS8aTmR3V90rJxzZWOxSNLB9h9OzB_3Eu4y947yH2NAjdIx-rZfA8n5jWSHQvZdxIXRdOxVMNPoI5zLz6xHzq5_j6VeooegiZnb2BU9sOFuLo5DX5vwq_UgveSgYPgHS7PwdtyKJMKRDOO5IG2WB0vZlCYcoJRvjdXop_4RtV95VK3a8gy7hh6AV2U_IUYveyfasMNbac749kxpxr3dce8WLxnvcgsNlIDID5zR-VLdi8zOL9zRj2s2wd3SrpjuxVbr66IzkLYA0tdNE65ecuiD1_nCfkXJUig9MaMSEeVbUfVbfaGD8efeZ2I8LEDo2_ElBAilx2bnH-wZ33BVGY2qWc2bubEADUKHjoGApgcRff-GU6EJJg8L98br9UFjKt0a8M68scb6zwA8moyzih7JQTu3pulSljarg9LgX5ijeJpJ4fVXz0orjrFXksA7EkpDx1l8CaPIxHGNor5xdIXWOr-y_OPt8-m3yYMcXliTzJDcvATBAjTwViEZNIS-WhdrHrAN67OdQc3V7N5JOX0rjRbWRLFktzkQHMDvRrqyZaZ0uD42oRxaBhyUJ6BJFRo7oH_FqQtZjaDeRqD66Aj4f6xYkDzk6Bs5aAVdfLBmL0b-8yKVBO3Zye-rmnDrz0sv22jwI8J-8LCs47sT3uQ9PivbZpIt70NquCi9EXo9LBNwiGpdbyuDXxOSrjG42vWyxz8KacXL13hyJbEW-aS4HJhVGXgwwMjF1K1j1ig6VJHAWp79Y1_UTjRCKY4bh8hvXKoXPBF5TTzjah_qHo5SO7q52ctBC-Ixd6nEs3XxZ0R0xxIP6z4uprFwM0u0FwyrwzGyQUk1ggZua9ibeaAO-uTAD7xAxBDvB5HTPfpUt4w-7aIrS91IAHJ1KEmjvORYogiBQfjjKTHryehkNnVOvGwP9iw1p2utqsoC_ZyCHzn-JU0O7d-uU4cGPFCpjk2UuyBF_aaBpjQLipwgHfImG3DrBInk86x621au06bStdl-tcxo0bE7u5ZSHAHZ3Bxn5KemVPiF2ND_ynOhiT_ZYPvp1Z1kc5kES_xa7lgvXxySxX5X4zHvI1TA48HZKOuP7BZEdiZ4aolWnEIU5vR-Xo1snFA9gCtioUhpvlN-N7amODcU7rV_EgKTYB50gv9a_wLqHh-P8i4hzxoAo0Rg23tgPTggSNN5kbdcm5MlmycJ589zjR-2xBEAZuzh1wXGrk840Z8f9y5aGGcVeoyJdXaYsiki-i2mz8nc0mNOtjvZaecj7NHJk-ZWRh8xL_maVWnHiT7qOGSx0uqhc53QTRf3B7pQpWP4DWol0iozqcgJoi5mKKwPdyWg_VJT0wG2Q38fOcu9v6Z0KU7JlpiEmlJBgdJ3kyI6q6qXD4g6BcVERB-0PojQycom_U9xFaUeUW3i3Wo_6393q5nxEEpG-Gd-v811vpwiOtJ-GWlb04ef3qS2ut8O_C6xITQ2fZ6IRYKj9FpH45B-RhrUYhj0xNXdpZ09CHfrRE36zdwIXezNqhbfAC-bPaiS2zSYdkrZmoT8p9dtq9AHpWOCLyBhzAzJFGMXfwy3fgF8whtnDd13XLcakR2GOTL8ORHLxItfD6sj3OxzhziE-F-38UFOPlDWtfkie_l6QNIsSCO3d4ocP4zqqb4fpYuGHtmMbLy0jznZeDvQU8pYrxAs4Hvx-yEWAvEVILtpZ0-iD6uoC8iSi-pYLAi-Re6OxxoLz87G4xMAtj_1kIPU28vbxqzEDNb25JKsgqGj54BL-9JgPmOgM-9qq4Uddt3KQgM8N4x4tT6be1xw3kKaM0c3ktsdO3JQa0_FZ5hsdyQchFypArKnNpikRQSE3EgPgR78ShqVVhY95y2_lKa4T6f1zbAQP4gJQhLDdQMowDGcG0amShLeC7UETHk3CwvJ4gTD6QUHtnKeHteUZF8vSzk7QOqqRLbCvNxLWxHtgljqF7hAV0PhW7xvk-UO3TV8F-frNvCv3WUYa7DmWw08yZZsb8Hf3LsUuILM6ukcolC6CaMP8r7Rhf66SHH6RvL7qSiIYXj6WWk8F_auK7-ot0oiSvL9eEcdWYZpI6z9jGSa2edyjkDqVyUMW7N47NjtCkEhEYEgIkyANQPFclTmECD_0n4mZij-C7H2aqVjhhohRMAM018FnoKccz4RVu9Ftf8OfPPfoVDS-7ZC4h1hOk94zTuVCMyEQyVHFbyRAPR5QVDJdEzHHlRbKSbb14HSu7C5KZgeuXtzEo24ebgZQwOEG70h5uugkLT6MRhKR5bwCmbKfWddfoVa_YsqcTCtMap1W6wIZD_fNR1RU10OPtM_uHbPLffbYFVHqqxDq1Xl_cLqT1Iio0Lqgc6nIG1-f362rEYKRoYAI7LOqw4jdMXnt3nLCKVw8VzknRYOQJoTzjlmdwHIhn60G_atrmARxg59BwOMmpeKWnITo0ARK1loIztPB3g40TsHjWJR3drJoW7FC6FN7DqV205hCRYuw0jvmnHUY-AeLYrX-8C_A_5JAGr3sTM4JdR-wF9uhk4fWoG6HnYwPobifFfETEbwbJmV7zw7EFvQP-uRo-MSB3Nt0KoaGIp1gM3eQtehcr9maDWVKUSmdh5BpfZdRLENQEG1l3T7SlnitXiG6g_OcQucWNrKUS7YzqeXBYazZlU0fYeWLROSb7HUKyW5s8z3jgVkDi8gEBYT66maSVU16pItmYiEbQpMFJiql57eaIsNsqtwBNTQXaerGWSAgwa-CUw9iByWtjQDROyof94PCGjWrWHrhpcZVP1Qs8rN2lnfJBg3AZU9YeUtPsUZYuXzOSS6p2KZ9XgDevQDBjjPtf8pEBRsC5vcBcNhQf8M6rFtYkuS0yicpDNAP8m5M60lu-KkPhZJc5egYRaIIZyKwCxUttCcVIEIsI-kUZupd68qvfYjK6klhGqR3pHAH9fzjtJ0IQgyNYx8AWswRf7UKtJ8ajA4ZJFZpJcvDdhWNGsl-MlTRWi5uUPu5tBXx9SYyRDv183w0UKChKaRJiZHmbGejaZ2eAGSCjDVSin1FL10-Z4WzBjC85-uR3wncudabcguqfzJkt8mZzvXMSIz9wBLxahDa3CDhaOwPyRgW7zvxZKbV7hAK9xK7O7VT6nPJNhytTX5ZdOi0b97_baxVqNm6BbC-aSxvhaX0bQCucfwHD97-Kn0QieMIkXD4VZBIQaCRLKzr0vRpQiNb4zFc665XlODe-aqWPOh7q3WbEl9g8VNoUg6oXCYVVaLK3OPdhpTlp9QAPQdhrZQ1Q4DQQAnJkSnxxX0XNcdnLdymYut3kR-gRQzVH46oMuPsj125Yl9haTDBrIya4SF7d6ndVA0dX_P-nQZym9MUOFV2kWsQn2RMfhLqRzAVebCDVHgg0CnkGed9DwjTdY1gCIFTS2gGvViUiS42qJ_s2ePEZQQEjkHP4wiZidkacv-MtdQaS8K5aDaR_xC6OwNh2XuOnh2oV7NXtihpwiGK-Mlhu0cnZynwHymE78P0mMS7h84ycXJVyLSQS6tWhvmyJz6hkpzeMmtW_N-rfeTPI_7zk9a1lBmtdgvplGc49G3_QGkZg5ILkEU4wPOyzS0gGZ7NCTLUdsh_y_xgdnWfoPn9EyFH9Kkldlvj4mCOjkryjcfR-1ZDp4RcLEm5RQlbcli1fSaJwGtaHls5AnKlyMzaXLe0_-00i3mDn9Tnb69_wjkX9ZFaIiA-OgWiBxN3xGkUFNHEurGg7Juhg9pA9y_eSUCxZiQ3Ca1IzZe5ahDJd3valbPb7enlkoI9d3ZRoATm-SlM11a1SE6B6kwi7caxLJdU7oqtzRc0n-1Tj5pzO6fdpvhUCK-NUaPeO-1T0LmEfp4vB26wq8x_JTQaRUn0Pog4awaLZHOC01U1g1gQGEhqbuPRs7QkLne4ZhyOen5OpE7l0ZCe4xcwN5OImMO8frG8iTkQVUJ5xN3U0BVVaVOzhKxx-75UlUNXNaMzTl4jvQhQ4b_yKe4zGXrC2R6T3pAflHkqpVEHkHAKlpu_QN7miD7uIrmKVUWrdUXJBaAsLqfmoz6jM0T1-lUJgiDP6GG9zy6SxNc5Ia8aUE4SzN9g0eZtS6tJA8AM_1pgFrA8lKHvI5ZVbUKAy6US9rdl6Waw1YAAOAiN2-zGpvzdPovFij3f2EFROQNUJAWfxG5FpofjStvNexYJJOmV74mp75N1V599Y0gL2rj-Xu9H-YSoJdz2mgyLIEHs-kaFa0XfJ2FhbqQjdwX07K3fd4uEdjitrzCgyJKz0IpW9JU0iJZUx2ozEizaxr9PwdEHhlRWaGgILGnh6b9JG3rTAwh1FXyl5k2wuVmmu-jvWSXgFqFf62rEMfLFk1Tzgrn2SimLCMEbQ6ytZkrqvPTgQrT63wDUi2d_X3HX_odRosMzFysY0ye0EAhAE4j5shS2pJlSJSLUHO2ED2s5Mxh5kQubhtQuQRSoDP-nMzoEMNgYiYo-yCmBPJxHuAEbnLvPJzP0KbOH2-IWqPKtm5TwCqvSd53g9SZ_1fkQIK9_74hSVvX5PmYsgW4JThtpoc4lwBaC01rH0WDtpVRE97ZhwDmTmcneDGdPI_aMt-Li469CkLg9Ql_moLzOuDdFZU5hHiakqtDLbUI-DFK4J22OeIUAf7hK6KPq5r1y6eRgwmDKLAJUcLBJvsRHxt8R0uZtZ6f80lJyIs34SAwnIGRk-MYShGRdwHSkVS4Q5DBv7-teTMKI18mR1dEseCMne0qdcX33EbdZCRfMddgICzS8RRNKUcwlkLrc2JwGFph4W6C_iVp3kNcPoYF3027i1r_DRyuy3DQpD9NHf4-Y-PvIZ3-CHb1NqYHNlYomaOVXlG-DcsYrOcrudwS1PzY-qRURBBfHzKiWg1YffbBPgOT_c8p_wZWYDWAfCB4h8h9okRHF_DtqxJtHm88KseutiGkHMRfHEPKKF8BcuDCc0hzEWMX4-y5OFaTOFfaodfXEdxWDxbcWdQWVxG5WSQsBjv5c-ZTGD9d-KrQu-N_hkgaGvnMdaCj7JT8ewDg9igmYIUobRaXgF_ST9sOxeVRCxTGbARgPpSAFRyQOD3Rid2xaK50LND1LkCIjDaVQckzOqsZjyiH9I0Bsb-PdroCsJ6iDB4TnTIvWscLGg3kHIc4KjYPo_Bvbs3geO82eC5areGfRzOs3ux59Ao4S0XEYVjdSbC0XXyMzy8wiJ34M7wrK3LcUR6-U9WhrIXzux5Sj4bdm38FxSZ5XfNKNNFv-HSwSh9maZgGxUOsrQ5YCkvMcxxiuOdXfx0wPXxaFjnecxdTw-3KiC2xgk2zI4MVJuYdy6gFUUD-_ddA1jx7-bgMovjMnuHF0G5mpRTHSgmNbu1y2BxXIfR2-P89fFg3enNmheS1zZHovt3NKDB5RiH6p5VLo7NYBkS32yKsiXmyRBGNx4bFygJED-lrzMle3tlMkZOKBXauVi299-EXIhYcfi3VIjPGgmrUAd7ipQFp1jH7-5xEvlIkVslu1-2OvuftfC9C7SbxEQgdjN835DIDKQdbUa5p2pbYw-x-6TM77hWTGEZsnC0QHhfxbJZ6Cu-Saqt9lBZ6bx23lKp51c5gHxqMC_r8JCrpLEo5AFer-95ZCQ9SP3yyjX8zJJ0t6J-LdhZ7HoKSShISBOBtrSMmwAsk6ZTp2Qvxs5XGazPGFz6ragr3vMbs4jlYtgRSwGD1-kNVWdjPG9XX6RoQ7doWYg55neCL7GlgRU5gpj2N44czndRiRrJmK1a0rJaTQRgg6cVLH1Mp5fFrdXtrGhQCj_tcjoj8p3k4maF02yJOQF3zwLoY2Rj5ynXl7s8hzjff9puNq9GtOLPoEejapqbhMmZARonMNmkfVJFPTsZGPcQMQ8ffWSH1HT3IxH_LvPtYIhfN_5avS1JDU2Eiynf0pN_MSU4m1r3t8cvGqw3g3r9nPrSoLTt3QZDCcG15C706OX-1GzPXcDnCQL5h6heSEnM0Sk2S8E2TUFI8_gfSRmQFgzI3AnRaRLwEDdMtuO_tsqD5OnsO_wUmPfpcbGd35svvhzuet0848PdalAECNAzzLiQeVPDheHC8YI0Bb91P-St5EvsDeiADIfpPwTveCq51n7vhVzrXOCfFi-ivwQj25-zDRAcJm4yWrhHkdkoIRkXuIPhJzbTwZR0VSqzNMjxUh7sM8sgVpQp71wyd0ACajtQCnixNabDMLFOtidZ3poutducBy-WhBqXmlrwObTBmrDtAeJQh7uvfFIf3DuWtDzUSf67JI7LYBxn6tjL4rEFXnbQjfc3Tgo7-FAweb9u2Wi1ISDLk4-at29fEIp4ye70j1VgS-ZUbPN61Xxu6wUmDtf7_Gk-L2bIt-6coOz5UDm5kaxxLYTqITTXLxiMBDBC30ioKE8Hm4UBDXw0Nr0S9pXle8_-tkWAY4jNPPn6ERBSRCmBmQMj0C1vE1AgNDRALSoqKxXHTc8at6h4fCHs4SJb4N1D1tmU_SOFLAdsO7kMWGFHIgcb5O150qu8TmRPyLx5GEHyHVPwOOo3nd_X9Flm8IdxLjm6h_rwpcjpacXTUe7NwFECC748duWRq75LP3cVXEVIHmFmkrp1lvZ1J3te8ZKJCUv-5A4quk7mYqCXvmJPnc7tW7-o96I6X47kbpyj6KS9WkI2FY_VC8c8riZfbK6mVjhypYk7E29RgFWjcBpPkyCCeJ0I4mgDExSlOMGDAZkd37apMYmWpFBKLWIshPXY9NHjPNWL28AMmwtSIXfjb4zltEMjWzObEz6-uetjh9LMuzSunrH1G24L8LIxeu90OmgJnO5JOE6wFkKEdNnmsirmTJEcS1W1cOfNoH5e_RVsFXDsggHHktOa8_sbQV11PWg8VXH6tet-nO2jrIdPlhNajLalpm4ewbx2UZ5Keey4KhzIP_dZTRU0NwnLL_PshOCLHtDQktBNcID-CDdppIDIWQSUPXEIrcQly2jrT1uYsozIwVwnoQrDcN8k3jlrW_5lDpPfdNad2b0oyp6m3ZO6KCUZ2rSqyt4lhPNXYRXXF1lCNSSpBI6PlihdvrBUVBztKEQFAEty6LhpiMBxNxYc2vucn8d9qiZmibwv-MiK4g7ASytIHAttrPi5F-Z3ZvH5k788i4KeHEjmqCkuKGC_3IkHgcIjp5uYUd_mOkO8D-Y_zT5eyRzylh12aRlKsMCZ8iFx0ACDdBOOtkVcCxQY-iI6xuOyK_Xh9mrflKL3mKTMVUFLyiY0UOIK47U_BPsFstj68rw2MAiwf3q3YwIBLB164bizb8yev-NoRa41Et683hlIjPGbBuY4vqKireOPbIaKDkVzdTbEgXGw70ca4r4f72cK3HRc-bEyQZWuMgQCjiFoE-vKzci0Vt-znLirnvMyU-s6_DSwpD2UyCdpihuIjXE9gDRICUtHe4i5AG8aQWzmFPWQA45uGIBKVWp0CRVLaa5a9tRpXSJj2LgsgimRIBLU6tlwUAy0RaKxzODdjg_OGcZ1DnCDbxsCmWEDx2RNj99INrUyusc_LTyb2uKFkoGQSuG78huHsrCwdyCWYv2KqXd1Xz2p-Sf4E7Nyl3Spr72J9aVq9egT9nqQTL0j1XVJUxgu_a0UvpgnbyVjSBx0rhulMOkVSWZpi-Muz1YQmFgKzl5_uwCGtgULuQXRmWdD6xETrah8_WUp39TcJ1kKRFiqkaMIRbzkbBziql8MoPxVKRGLpwTABGGIYd0p8HaycHomjc6wPZ4W0INRQP6rOg3-8olxv0NpyTb-yKPY7VB8IMe518CSIP3Vda3B8uE8zLXNnXd5iG2WaD1KB92wJ5wM5lWMKUQAOmRMIvo8weV1jJl0ky4oF4LX46el8jQA910j2dBAbbLIVt4lgmERpJlnqb8-Kxgdt8yeHTPlxWbBN3c9zCbHvMA5_lmVlBJI660v8NdVSb6jTa0Y_EdrzvXrYOkmLGN3nWMdAZP8y8vi9iQvd_khCu29M4kOzMCTyB3zsAH9pKPkRCNN-W-gOfV15xu7uI07MkSmNFzZZ5-uoOyKbAGQJpEJhOarcAA-UKIECokOn-7Tirm-eUb7bZwme2lTzwGWbMncon0aVKUeOwV5Z3J9xNNCfq1_bUYGOaXsn0ZCNkRaIoa0ZVUBKcz4K6ybPV6pdtYbMIxAvlp9y3PYVtPushMokfWiEPDvO2_z6wvHs1AI1Vbt9P2__v1CEAfCqiI1ggWx5Cxnq7A605H2NVo1TYrE6SYUvG3uS1VcCG_XnuaPvXdGQJjHjXLmV2t2tmPtLLVrnkCKI5bi2_TzE6t_M4zYYV0htiAB3yzQFKW_eRi9pNX76oPf4INUPihnkzkATwMxU17qBHnR5ZwIUEXfCJfxhFBTZHtvqVYqyIoaSwg2lEd5YzgRFn6YeQEIt9PIu-lUt5HjfopJBvI1-cXpQtTgKZVBNXnm2M7aoR2pKwafjmC_c3AAvWweMJtIBPSv_44UcJH-DZOeUlt_NuazPhY0Vb-KVYoulxHx1DMwKjQlhteuarGPIyEp29k-aKi8laSDbtNuNyBtFSYOCD9lI-1BYSfdoqa49mC9fxpExG1pa8R35242MWc03ox4sbCfK09Z0jm1pB8P3DYS4NXRVisRP9VSnmDUSKcjgVF2zDr1m3rjy_YOWnj6uu2k3rgYVBk5BKAaVeoJpqnb2gXB_z7bhOfChvuTMgC0BWfo3J9Zma6V3I79tB_dknWn52kibeKFlfNNalumanNLCFpXztLQ6O_kG-k7nomOg6MON1ED-Dtnyc4Xe4CElsVrZaC-OOPxavf44HXypoltYhFzuR-66g0-JtHpBspL3Dql23sSqFS1Hlsvr2KSkWl4N9NpAo4YFkZfKsFDIE_hJbRxSUr-KDsNoIOVOCInScqgcVI3jO-Z1KDeIDbm81caP_PjA9ygIC07aKnHc03qfA9NOIa5f6EX0HmnaUVI2KwRhZkS3MC-smQvvd8iVX1h_USN01hRmWKIFALSU1wcBzt8Y8nEJBKLP6Bpvgn_9XtI6Jd07GFLPLzjkDAqlkvMmDxE2YM8IroB1jGCxTUmLLeCAGSGxAdOKYIJYorKPCKXTwOdIQkX3XCTMImGbf3xPpjIQQb5ThBcMQLvLvK6HA-Z9_ZKYgYTo9ij4TZ6m1m4IevpL94kQsjwkpyG35C8CpKUq-NAO3Edq2Clz_SzegGJKNWtnMwXRoVafeOwmT7uK9y6ep8HvM_v1vs6uGKBV1nQH306JyW0P-_u0QyszQoQQYQMM3HoHs5qfLrbyhfu_tZeIX1YjurrACKK1Af0yCNRVGTKoN3GMauzaBthPTqVwifuqBwATLkIXKY_ya-SYZe2MuuwuUBIAbAlcMFnKEo7VULP-H-iMja5EZn-2U_xale-AEok-XgRDta2O3AAHCIq3ZWYW6J2N5rv3U8UicS2UYygXB_9PuJqHY9TxsYaPnKMzFo0wWdEfWTMbYv73jR1pf3m_ua915u_Ngk6KHhlcnH9PE8Vbyl-W2Fjzxt-jXZy5h5Jqmd8RHE-cN7Eyrzj32drleyXqpcTALPz12W8OdsOwJ7CYsStKr_NjiQHiAYvZZQRoNWJgTdPyOdY4JnEPbrS7CU5wWlPybXg1iPqEr3pJEYY2q3or3GXndV2KGhFosXqds9TwhxjLoWAiLTZb_n_E2fyiIc60Ogk8P5mXsoKAj9ovRuShQAg0u-UbEqWAex_VmW1r_pFhuSsIWb07n17Wy-k8hbtDom_SKZf_UWGDzahU2lIDTqL5pQSfu5uX-dG2iXrB5E9guKgam3jD7CfrVpgdSILHfC0yeGHJamLvmTdlc3arE96Tp53cIiM_UqS-OE-dfXFZKENv__OIZMHj3SCXcWpJF7sdy-jmUgHwRtrHWS_OVol5TQGdZirAAxgLgCocjyX_thU2SL9ZjiGzjU28bm0gJ9UOg4ZEzDKCA98e6LToEvlIx9Xl22g0xBJoUy2I8XbckY6144OEL7OFwvmfMpqU8_XJeMcSt-hth7fmQ4aQx3RLm2vMMkzC-PzUPEO7eTgAcUTP-kH2Kvv8hNrVPWgeYeri1j7aORMCm5uaCvcmhgA-QgQSgn5MjzAJ8JJ2i6-9Xti6K0CZXVkxiM7eJLW554tVMIOhUUx7Zbhn3h1Oqrskat56kG_KXocoowi4piuGm7fYHuetWpPHmKg_2TzO_Tf8MnzdUuIhOiydQeBrvj6tSTuf2Pn2TCkVTmt1HIeKq5RWHY0ImeobQ0r-vmR9VuqJ2rd4QaLzK8N7652F9IAbA-OatpfY1I75AH2N2A_j5FPE97RNv99lSv_jbQziR6ezALjNbfOpBCQR8gH58is2RSRwcpv_H_i63BTdzR3aB7fVUb9uWD6slaDsX0JXMvVGLtH3Z-IEvG1AIO4fosGdIrihWa33K-4_QunVJuk5ZbThAQQITTlu7bBo4TBQObrpIqlhKp0sd-fDaKQ0OpNHdcYjo6zsyyijPS24FKMQIe5QHKg4GxnynrrqX7vOUXNmtm5uGmgoDv4Xg9oZqGMLQS2nVKH0cWkfx-GgUw8S8rAwOVtqiJv25I6pVxRXUVUI7Gd_mYbuqe15KhNkRhLiQR9W4HiQuhfR5EhLDRuMS-I4EDNl7l7Q0ggERnKdnryZBFucFe1UAMoycxJ5Rd72vfN9fVie4dc_eX84SrCUt5cIfjvYRge5KwsyG_PkSIyYHWlckFU_1he5cCH269vvf3pkeQzH85bDs2ltGm8k15tDvPNZl46Go3zELdb06Me62R8J8_VyjwvOmKaDrJ9Kg0-NgEw1zK5zlSiCeBxxA56p-n5i_JFvjQ0_QQFAcELcn6tjemhMppiax_YT3uCUtnYyxWW36NCvsprsPyA81LRum2ek5JKAAzH_em4IZaXn6IYmRLjOmygUdtMAXKiJqUMsy76jTw2E2gVD86a9la4Q-QDk8uhJbrVKTVhGDEAstHkTWsSDjYqLBIZoGs0Jo0mMUmQpKFClWMq-81QM5bPOAs5ix-91kORcc0DjGxP6qE0zIjxwulw4-Y5yfbrdztDSrSZg_Z0jOtBNZbOQA16ZIai5FFg2Cp_tP33OT8D_aWpjXv1Gpmu1KsH74PIYRvDqOLRmGUYLOhEG2Ut4t2VyT0tzDze-ga_flOa7_5SYjcBBw2Ul-092Hatsz7HIAy5KYRWWpmnZkwEQ5e4LeZ8eEuJcwjWkgEeAotmFZYW-ZQNZLl_eNW0-WASkxcgOyQYCgvWnOft33-FZPHg4ipFrDiToy25_n1angSIODiyNn5xQGGaPY8l8wZ9VChsJbYHGaBSG_GFwzThWliBwIvsWB8wBaqgYKk-P_o-w-Xir0s424r32eTxJMhF_3T5pxp8HrT0RUy5QobwUutDtBlz2LYHn9jBHEb18n29-x-uP70O2VD0FYktNaQCrSPVWjGDjaBtjR5aLbx3uV7b4nxOhvTtgYmuL8uT5387p3jvqI9WT5jJ1Rjslr-ak9yT_NLyz9j0fUkHDuFcZu0qME2b_fIh-oo1QQncmMl3-nIbVifVtrgyk2XG83ZpNi53g_FU9Ka7eS3qFU1Ttp2YWkGEQfb2rrloA4_kFlrjK139vja8qmY8zsd7G4dIq6BhzL6QrOIs2r-3kFfMH93Rz6q_XV0qX1V1vjddLH_W1tbp_BT0FzA_DVXjbkZbDy-27WHG38e3T-tW-25ILkKFgDBNYQH-Fp33_7pLVAXlvULRg6-uRmz6psm8_xIYOulkYQYSagyU9fHriymHE0t-Jt1OlQIEDPMW4XfWi0kKMtqNTdGydfMpprdacPwoF5TaI8Yw43E9MgjwE_Ahfa4wYByUt2mNytSUaRIoRub3RJLLGdv1eUt70WGgalluRoohgAC1f0YQU01IVnaInNLvAgtlC-6_FJ_rBo3cjoRnhAqozVfBUmfNSnwRACOuDMUX6C7ZYAnhGNJoC14im_dtrDKbS3u_Pc9aDTHLUv8X-w1-9INiG0uBH6kS2NmgsftHTnbpBpaFnErlJL7SnYthMpTF6YjRjyxvglnXNGrkPXCsV4nij")}`;
        const startBtn = container.querySelector(__xT("DuXStv28M-NJ9OFAROABeqzCs17knVMmsR4T_2LrJ3b"));
        if (startBtn) {
            startBtn.addEventListener(__xT("XcZWzd3Fz4jeLb"), async () => {
                await executeAiGroupPipeline(container);
            });
        }
    }
    async function executeAiGroupPipeline(container) {
        const scopeSelect = container.querySelector(__xT("NIn-V1kWSJ4v8hAxjlnFxO9vSa_oscGX0m9-AUPtB1Jsqoz1kvW"));
        const demandInput = container.querySelector(__xT("NIn-V1kWSJ4v8hAxjlnIxOuvSb_TscBXW9DqAUytBCJeq4O1kvW"));
        const progressPanel = container.querySelector(__xT("qVSwpquELFoxG-yuRWarpyt_wsr4G6hQo-L2NxCEsVBKdHozzku8QW1W"));
        const progressBar = container.querySelector(__xT("NIn-V1kWSJ4v8hAxjlnBxpavSa_1sWXXWm9-A0atEuJDqoL1F5W"));
        const progressPercent = container.querySelector(__xT("gJKGfezKIFHJtJfjGPzQdpnFyimnMfdJK1Egaa0t9VRVnoOrj6nwMipKsRYH-p"));
        const progressTitle = container.querySelector(__xT("qVSwpquELFoxG-yuRWarpyt_wsr4G6hQo-L2NxCEsVBddHAzkduXQWyW"));
        const progressDesc = container.querySelector(__xT("5-OWH3Y9ncsWK7V9fVPCeSsnLgBNLrr9tGVtGzrUaEA_ZFS3FEtAIb"));
        const resultsPanel = container.querySelector(__xT("5-OWH3Y9ncsWK7V9fVPge36n7gB4LKH9xcVtG1HUeBAGZF-3-Xt8Ib"));
        const configSection = container.querySelector(__xT("qVSwpquELFoxG-yuRWaQpwN_wHroG2MQoKaLNxCEpVBxdvkzNRuYQW9W"));
        const startBtn = container.querySelector(__xT("DuXStv28M-NJ9OFAROABeqzCs17knVMmsR4T_2LrJ3b"));
        const active = () => container.isConnected && startBtn?.isConnected
            && container.querySelector(__xT("DuXStv28M-NJ9OFAROABeqzCs17knVMmsR4T_2LrJ3b")) === startBtn;
        const includeAuthor = Boolean(container.querySelector(__xT("Ou82XpogWlB14N8jk1nRW4nQY8GJdjMtWEb"))?.checked);
        const scope = scopeSelect ? scopeSelect.value : __xT("dFd-uQoc");
        const userDemand = demandInput ? demandInput.value.trim() : '';
        const allThemes = getAllParsedThemes() || [];
        const existingTags = loadThemeTags() || [];
        let pool = [];
        if (scope === __xT("xOZfzdFFzhjNLb")) {
            pool = allThemes.filter(th => {
                const name = th.name || th.value;
                return !existingTags.some(tag => Array.isArray(tag.themes) && tag.themes.includes(name));
            });
        }
        else if (scope === __xT("1y6xuPuyIofrl15cznoUgW")) {
            const selectedSet = getSelectedForBatch() || new Set();
            pool = allThemes.filter(th => selectedSet.has(th.name || th.value));
        }
        else if (scope === __xT("zx68uPuyE-fCl1KcznoUgW")) {
            pool = getFilteredThemes() || allThemes;
        }
        else {
            pool = allThemes;
        }
        if (pool.length === 0) {
            toastr.warning(__xT("pdRnUTZ5O0LJb34mCKrib8zLVDKWOVCdBsot3BZivwhu78SmHWW"));
            return;
        }
        if (progressPanel)
            progressPanel.style.display = __xT("iTkSNApvGKa");
        if (resultsPanel)
            resultsPanel.style.display = __xT("LTk_NAtv3Aa");
        if (startBtn)
            startBtn.disabled = true;
        try {
            if (typeof getCachedThemes === __xT("zx6yuPmyPAfXlBVc-MowgW")) {
                try {
                    await getCachedThemes();
                }
                catch (e) {
                    console.warn(__xT("N3FXYKocYlZmsj86y3i-ZEBXOWKLjCUWtEkW93EisGluqGekmeLqXvtjXw8ylWZaaFZlFftsoQnsxRp8oZ1ZFMG8Zy9"), e);
                }
            }
            if (!active())
                return;
            if (progressTitle)
                progressTitle.innerHTML = __xT("-s7IiS-WRxUN8vWNKYyYLXWNy_r2U9me_jZ9rZo0z3PlAFVmNADigN4A4vgZtXZu6k5NJeoO4IVUgyCUnz7qzU-4ujqzH-MKC3K3rIKggS1vS45JIMPZ0atFeQg8J3feXsaYPRsf_my1R72wKelBPszm0DDcci_PtSKjKlaZr4Mitqt6icVlgz3OUkcIKCOxnB4CJa");
            if (progressBar)
                progressBar.style.width = __xT("AYgeuXRc");
            if (progressPercent)
                progressPercent.textContent = __xT("AYgeuXRc");
            if (progressDesc)
                progressDesc.textContent = `${__xT("fWInBv2XJ1lBBwki8ihZpNrKFpxsSRax")}${existingTags.length}${__xT("Iamltm1JXeGulqcEh0p")}${pool.length}${__xT("OCZLgYMOYPswicQAaTMtSbdVsftcdGHtSEb")}`;
            const plannedTree = await planTagTreeWithAi({
                userDemand,
                candidateThemes: pool,
                existingTags, includeAuthor
            });
            if (!active())
                return;
            if (progressTitle)
                progressTitle.innerHTML = __xT("gHxqTK25auyujVeCN5ra7FKnpPZ_nhejcq5gr14ozvgTsyrM1Ljk5D3c103m8xPbVI29koALghk8dyJ5pRe-bhlbwMI_8c5rP7-e2YhdDc4U9dDaMbRyoPukgf_jtXOusRaHDxjcXb6uzb4OGkq-qaV9Bhzb0Uwaw7F0xrsmFaYSv-VWE3yyuzfxwcwQBDWAx0J6-qvFOVJRBa");
            const BATCH_SIZE = 35;
            const totalBatches = Math.ceil(pool.length / BATCH_SIZE);
            let allAssignments = [];
            for (let b = 0; b < totalBatches; b++) {
                if (!active())
                    return;
                const chunk = pool.slice(b * BATCH_SIZE, (b + 1) * BATCH_SIZE);
                const currentPct = 20 + Math.floor(((b + 1) / totalBatches) * 75);
                if (progressBar)
                    progressBar.style.width = `${currentPct}${__xT("MVb")}`;
                if (progressPercent)
                    progressPercent.textContent = `${currentPct}${__xT("MVb")}`;
                if (progressDesc)
                    progressDesc.textContent = `${__xT("o2JVrQgoDPiYJ1x2")}${b + 1}${__xT("mSb")}${totalBatches}${__xT("-w4MS_6A6TRfwtP2")}${chunk.length}${__xT("-woDCgi9pk5twta2")}`;
                const chunkResult = await assignThemesToTreeWithAi({
                    tagTree: plannedTree,
                    batchThemes: chunk,
                    userDemand,
                    existingTags,
                    batchIndex: b,
                    totalBatches, includeAuthor
                });
                if (!active())
                    return;
                allAssignments.push(...chunkResult);
            }
            if (progressBar)
                progressBar.style.width = __xT("MhFANY9vnAa");
            if (progressPercent)
                progressPercent.textContent = __xT("MhFANY9vnAa");
            if (progressTitle)
                progressTitle.innerHTML = __xT("eiCNRS_MDdnilB2VYWaRJh8RiqGUT5Yls1qIbsPjuSbpqfWnCrqUclobrxpEVlokyHtcRf1FLyDRfgmyp_gP9inBXL55SyoKhlSroCS-2suEIWiLCSNalCN-Wnu5DzykecBh4Rsyw7nOSQ-7vLojKGDR_4noLWuOAlKREUewm30-PAzEAQgIEsNSoJF8XTb2GQ6KdKxuWEZ28asF2LaTZ5XBVr4JFZLnJuN");
            const matched = new Set(allAssignments.map(a => a.theme));
            const pending = pool.map(th => th.name || th.value).filter(name => !matched.has(name));
            const summary = __xT("3kAI2TwdJKa") + matched.size + __xT("SA8bBlZ3BNzgF6lPdqszzP0t") + pending.length + __xT("R6gBk2UL");
            if (progressDesc)
                progressDesc.textContent = summary;
            if (configSection)
                configSection.style.display = __xT("LTk_NAtv3Aa");
            if (progressPanel)
                progressPanel.style.display = __xT("LTk_NAtv3Aa");
            renderAiReviewTree(container, plannedTree, allAssignments, pending, summary);
        }
        catch (err) {
            if (!active())
                return;
            console.warn(__xT("ouXHtOk8qoNO9p0AdcA-eqICB1VEna27xyUsXbbcyay"));
            toastr.error(__xT("vCLTt8ToB0rdn-YvXZlXyoYarAyrOa") + (err.message || err));
            if (progressTitle)
                progressTitle.innerHTML = __xT("BOZYrruKx3rQBNIPR5Qar_HdXrGlt7fILT8dV0qI1ABZAJDOXHBSPrzT3cWy2fksjjtidUpzLgAvW9_4VzaMbh0jYgOlNSyKD2l-AHWWxEx1_H6T9IlampMRrenpf7c-JFPH3Q3s5wFHpaL6qambc05DWoLRG9-De3PT3RAHv_PQasM9XRVbDJQ3D-M2NLUFu0Jjz_7ZWR2tyMpKu6eutdhlr0E6zL000t3NPik5iaa53W");
            if (progressDesc)
                progressDesc.textContent = err.message || __xT("DeKoWqNX-3s57MO1tSy");
        }
        finally {
            if (startBtn)
                startBtn.disabled = false;
        }
    }
    function renderAiReviewTree(container, plannedTree, assignments, pending, summary) {
        const resultsPanel = container.querySelector(__xT("5-OWH3Y9ncsWK7V9fVPge36n7gB4LKH9xcVtG1HUeBAGZF-3-Xt8Ib"));
        const treeContainer = container.querySelector(__xT("5j2pAZxkxdK6F0atOmuzyJ2Z2A6OGuboQdwr8N8dxAGfmbefVEZ4L50C2x0VfAfPtGEKxH6AvV9"));
        const confirmBtn = container.querySelector(__xT("cQwNeRNB5SfRAuj-8TnK6xLDLyY0vZdIG90wBLsSIZwtWcBeVJDEkcvgxhMlHfFl"));
        const reconfigBtn = container.querySelector(__xT("NIn-V1kWSJ4v8hAxjlnkxOuv_a_9scBXW_9OAUptEuJDq4q1z5W"));
        const configSection = container.querySelector(__xT("qVSwpquELFoxG-yuRWaQpwN_wHroG2MQoKaLNxCEpVBxdvkzNRuYQW9W"));
        if (!resultsPanel || !treeContainer)
            return;
        resultsPanel.style.display = __xT("iTkSNApvGKa");
        treeContainer.innerHTML = '';
        if (reconfigBtn) {
            reconfigBtn.onclick = () => {
                if (configSection)
                    configSection.style.display = __xT("iTkSNApvGKa");
                resultsPanel.style.display = __xT("LTk_NAtv3Aa");
            };
        }
        const effectiveTree = plannedTree;
        const info = document.createElement(__xT("ieb"));
        info.textContent = summary;
        treeContainer.append(info);
        if (pending.length) {
            const details = document.createElement(__xT("Naq0d5L2hb1QHbyvgHp"));
            const title = document.createElement(__xT("BWqfdfj2Qb1cHGpvCfp"));
            title.textContent = __xT("ttAGnbTUFHixLDf_p9_MrkO3TEo6-wQGGozznCEYJxd3Kb");
            const list = document.createElement(__xT("g6dFux5c"));
            list.style.overflowWrap = __xT("NN65uINyEAfGlBJc17o0gW");
            list.textContent = pending.join(__xT("29b"));
            details.append(title, list);
            treeContainer.append(details);
        }
        if (confirmBtn)
            confirmBtn.disabled = !assignments.length;
        effectiveTree.forEach((rootNode, rootIdx) => {
            const rootName = (rootNode.rootName || '').trim();
            const rootThemes = assignments.filter(a => (a.root || '').trim().toLowerCase() === rootName.toLowerCase());
            if (rootThemes.length === 0)
                return;
            const plannedSubNames = (rootNode.children || []).map(c => typeof c === __xT("2I4oR-d9LRftwx_2") ? c.trim() : (c.name || '').trim()).filter(Boolean);
            const actualSubNames = rootThemes.map(a => (a.sub || '').trim()).filter(Boolean);
            const allSubNames = Array.from(new Set([...plannedSubNames, ...actualSubNames]));
            const directThemes = rootThemes.filter(a => !(a.sub || '').trim() || (a.sub || '').trim().toLowerCase() === rootName.toLowerCase());
            const rootBox = document.createElement(__xT("g6dFux5c"));
            rootBox.className = __xT("aJSWpOuEHFoWGkxuyaaZpwN_dfKpG2gQ6ALiNx8Eqe1ndHvzTRuUQWCW");
            rootBox.style.cssText = __xT("FNo5Y1HB-QNLFpl0dAB94Jdwhe_-aEfi9Vdik5Y_4Y3pxmYmlhbwfo2aKf-tg9PgKaUa4cOvf8MpEN0PvIOZY2gmEyV8zWLHzQDGxGP4iWxOZbefoTh8tyHDEWLvBtFtakUj_LEVg6DAwaaCtLis-AHbFhFkO4lX_sQYsfDYB-ixpoeI-GZAAvC-7id8ltDEvEsSAqYbR4wxbJqK7M7x-bt6fZfOkPNbEBoblgcMgSJ3hb6sWd3zmZS3K3bFg2I4-qq-BcV1d7FgNitYj6McQ7d0mlOvWF-Ge3dgApjOvMAswQ_LYKr8HwDUmuGBiWZjRi4uAVxUN7ApHIKDfF10Lhnij4Q9hKyH9hm2kVuALw2ERIe5AlVUKAK4iP5Lavw9x_t6_uOrYmBEhQyiWLtTGrHF2MNns7MIKlPxPBFnGe68qw6RaVOeBW");
            const rootHeader = document.createElement(__xT("g6dFux5c"));
            rootHeader.style.cssText = __xT("8583YC8nBX1UYFUdIZdgGXgfzKLGBI52dzwHW36PUHjMzKTgLnJIFK3bP6r9CUOLeOLChz9hCp-OtJSv7hQ291IMGtbnMV_O9wSIsh7Gws0dUc6OAnJbWQZm1gFRjyw0cRDNxmBwfWMOjT7nrVlXb3kZz4bahxF2cs3NuP_87sjmBP3wl2rT60iKBhsODbcZDhqyR2guXrM-LYAH_CZ535k2RMSucPSPJiewNZT35iPP9SuNXRrnh1eh2oKMOZpdXCrly4hp3QUz7pSeUyNRL5jzHAzFHIOKu3K2zqGaQa8cEjr7gh6E96XMocwg4Zt0_Px-JiMxbkXEiYCQDeny5iczhfMWe0qy5Y-29FNuZLYXPxahZ0Ha7PinsWWsSskStK9GHMgG-agmyXJgOaVrca0rf9Spmk0mKl1a0sBBdRhWC3aCAetxIKaru3dcrhyAqPqnf9girQsU8z4OVd3HWR0tS8NidGxmgROt-I3TyIahfuI22bTnDr_imqtJbgc4gkwI7KALKTbHFhUgKZ1hFVsckaP0zt4VpcauhYTpp7GNVW1EYKE3jFqWZ29mN21B6_EUUb");
            rootHeader.innerHTML = `${__xT("AXtHLY0KP5dWRisRCrFOydQwvsdnLOkXc_iaji5elJRLv7H5nO5_FYLvxPESeiaiUTsPrDqiXdBXsr8MdCN03dtXBL5Z6NEME-rGxmIcKvFwejPVHFZDGAM7HHlOLbsA74SpMzMUkIw5nbbg3ouSLpqY5u4FAb095AQlZRNeDiyM4x8yLTcTV-iUk6OOIYR7mD2b6Fa_5fN-8LQt7jjq1hVy0LTmr1_qCL_JxNQIxgF4F_nWQSNiBo76u9IZxdDWx30OLBUJjZuYJCEvESkNCzt-qn2UzkZ-g8EW3bwD_SXxC_LVndzEGEU5aOeqboaKuYwzuY1kVESMsT-OsNWLUGuHyMn7bJd3VGVYVRw-2MdkZZtrhhbmpwGPuQ7ynazmzMOuZZR8Bt_zblOabqmsYWrbcLSyseT9bRsPwowSAfBdJW7na0aHuZ5aQkLzplJBww20IjTK7Y3CxvinLC8jG-WAjB082uWuol1w5IjT3m7BcuQ4-1BtmGFt03CiuhMCN5qqmGWnXT7CKO-F9qPXkmyeUahSpvo9qvBWfaGMVF3qMdiU-pO60uoHNR1k_s0rdBtZf3Z1oEWGLcoKjYenLIW2dxDbclNXYjMEo9Na23QfzlTBwSEZ4Dci-Qzor3XQ8PFgZpzc_j-d-tgHjj7S5ICmopmLwxJcsyqia6TLpWnFag_dbNnE4KNFkBjJLoVt15N6Lf51iOwheCw-60gDCW")}${escapeHtml(rootName)}${__xT("Ul69-v_pjoOYFMjYulvaRh78zM-h4jnhnRVDZpgQUNDGkQyxudr1F51IZ5ziiDRKKywmljWfO2d6Kd_TII5IBN_zBuiCQCxGtyhmdU1vwjixaHx-VNqI9wpIeLibJO4l3vyF1DhHhD247Ig8zmlrfPrsBqI7uW2hXslk8QYKjoaA1EaUDhEpB7MYUiK1jwjct7jsKvfSp6cTINScgYvtZksT5rw_wAt3JG1qxYpyXmfajyVGuElFHd46hMxsU-U7qtDbYd_f8E-c_ezBqqW_CHGLX1_dGDHMMyhCPsKmes_9c8KP0P1Qho2C5ruvUtG_WGUuc2jVtIbb6uWoCUhqA8SH8rR5gXJ8nrQzuYQmHnmiZGN6OeftHHGaBXaThfYlf_DgsNJ__jdI2ecuwefbkxfLVmcDkSRg8Sg4m6stRlKvpD_hxeHoKOKl-n60CGuWVgshwRf-Y3NloPTN2Xr3n5itEZzge7ZNBmjJs9j-ncGCzwL3z5-1Lpb_RQziAHEYDeF7Ck0a0enRhEwXKWyVeVX6Uq-bqx5QKYfYuwAR7SJg_f3maHkUK3fcHq_uucXsl3tfevweJRPl0-SmcG9gx8J4MMF3eWDay5C4FLPburcCKzZk_sLvrbxrjFmFVu7OpOiuU-DF09ObugWNSdxXVx1IfI_w5nmpyKslPrU14mdo5pQ0ciK0oEa23mu2YknOkchek1q1jieTdyPThVtNrepm7SGXlRguK1BVWI5vh990SDR3Cr5asTjrtALiq8N4TwuMlbtjJp8X1aWjA0OzoLUX1xO_-HTE44IFa5dxvn-djs-epWlgTYIGwQYo7RfTQxv0KpQdEr5Gs75fbxRE1Qp3M6O2HU44WU_BZmit2KJDJcdeoSVSbmkRcy15WNgleM46Atqm6J-Zgs6jTh3y6a")}${rootThemes.length}${__xT("e0rtOBVnutYXRWKbH85AmloJ2OQrnWc1KE21eyWexvKRCu6N7xZclvtkNxuajx-5f-eohtZUXltDFBooHsyV5Rkdo8DozeKPwXXymT0hAj2CCsuPcSbeyyz5ZXekS1oJXUdQY9EcZ2aoqW-TzgwHzDUqjHI83fXqHtwtgpm5sDkGfwRMBS25lz7739RTC02C6rDhhvF9Xm_hfZVI-ULl1Zvze94QcUNzGutZL1wOLCOmm710GXM_g72yMD6N1zwImdij72oDOvbsRQwaDey-qCxWH9wImTsviIkkSac-lCdTb7E9smfhlzb_G38egB2cuRB3qhVQn7gp2dM208DIA3xJ9enaVCsPqnd9DaCg9R2TMwcR2uMh--ePPqhSqmhgS7paHC80CH-JzsPkhmW-2nH9KcaUTlcuTUItNglIRyDLXTQbfqfNW5o4wu4JQ0JPCHv7F8WDr3sVQoJNNKsUGhYL0HRcGA7tJSvbkWkVe5PeYkj-AjGRHA149Kfdo1zx63DqLVbfCBulMqG7wSSwnQbnqpfb6GQQTTBDrO8gsnjdAXLILcd8Mapw3Zp4mke1qcEZWQj05gNek6Yb7DUwMZfna3Z46UwFVdqXpdVm4EiZsWX0R_M10k4Mb2ceh0GTW-9POezT0sS_YFdR7BqPEdDG1qOfg27_m_Lr1bDNO8gq0uCWa4iW6FR9skAOMujELL5KMr6RXWa8dKqtpOfWa5IUelkm6NbBZU2GMl2sJbJy1SWEeRBla8TCSbeVJqouMdBwPVuG7xufWVLzFVCfRP-IlK_eFW_xq35u9tWkc-HyStptERYu2JuqVvQXjDrM-YcRnK1m8ZyZ31nez00QsXaHJz-XkHKMv9N3kTK_4Og06AZUZAC")}`;
            const rootBody = document.createElement(__xT("g6dFux5c"));
            rootBody.style.cssText = __xT("GYkd1PHimvALS_1comq4gQnFU7vUQkduWMobZmC4sbg9BX6BTOcC0rxgmGbMAqL5IAQ7P09F5mLOJd65QbZopDGtVURapMxQ39FmDxIX51iS53PHStmDO8yv9mBVMOSwRuPrj455z8tZjPxzXz_i_nw5eCP8FLckIPrLgRj4FljmV3bgQ3NFCXGBpJvepUW23TG5RaY7N5euSKmi7VPUZCl6CV1");
            if (allSubNames.length > 0) {
                allSubNames.forEach((subName, subIdx) => {
                    const subThemes = rootThemes.filter(a => (a.sub || '').trim().toLowerCase() === subName.toLowerCase());
                    if (subThemes.length === 0)
                        return;
                    const subCard = document.createElement(__xT("g6dFux5c"));
                    subCard.className = __xT("3AOwH0Y9jcsxKse9jSPwe3snOFBNLrr9YLVhGz3UaEAUZFJ3FBttIb");
                    subCard.style.cssText = __xT("E1b3ivQ9ssmZM7_HXP5c-KA7FjM7sv7ik8RWSwAb5sZ80Rna1QgKV7Oh3oXwXMeWWBUZYqXv-dK9VS-vuyw4kv3uUGd1JrfYq2F74B5Ok1EqBwYSAcX2kOTUCZZMEenDSRLUyT4knhqI2onPpG3QVjr3L3NMnAiMmZ2KLe_XJ7W12vv0wYNYnpLsctsE5eoJ8R_H28RI4auO6w5FVhcGopaiWfiDsEjvStHEG4MBZ3S8e00374d2K09Dzh6-NV_NsOmtksz-J0xeS_UzVsXmWybHRxdoe4o5iSqvY2zjM11PLlzbEMHjznnHcozDTg5XlH4k6KOHvX4Y7Dx7ri4utkYMyaRFDVhVI7LDFXy6G9qGTsRIQWhYoJRtjqDkQ_FkgSuPEXCNZjoI5Bnvh3c1-VSvxRSu9mL2NmA8ImilogoYOlGvR5rp7ot4BV1TuKN8m8m0NovxFVr0M0-u7B8LPW");
                    subCard.innerHTML = `${__xT("U94Z4eCnxh0D87bDYcu_Tlic4IcgW7AQLbAyv3ZsjmME0fr5xTCrOKI16H06EaYCUhHNxUylXu7PhawayXX9TowfsziGXNrx9seji50tnlD3E0IU1Rp_AprJyQqhGqw2W5JbghGOU5_i9UMjqMT6SGquNbIPAR4_iYF17XbhPwfo75kySKdh3HslgfMWIDJF9HDe-lJH2Cbpvb5jxzcStQ9RXhkehHWFjMpIuaV19TpOCQDGQmANA325yDrwuUXtM_hzi5yY4DcRdhOlUidFNeTuGSUMu7Q-PmzvpcWydhOyT5Dfz9Det4ui9hVzIhKQkoI0GNetdEL6Lu10QPiFLDqUVypPEHzE0ODAwVW4pKOIJQSoWuCV0yDBF541BjDBsSe-Scm9cnMxtQw65bNoLGBRE-TwOah0tOTlkXb4f02Rbrfk3f40UC4PYsFZ_GbpP0le13W32h-wXbDZA8fc2D23JlSm4xJtWKGhO2Tit9VHqqjLN3aoRszKi51X5og97PVqWUoOV--_cthXNWfkK3DANLGL5P5WVDngvC--9qmodlXrPCCboKOnzsJuACdig6xY-NSkL5t3BC_U9KkyfNuE6JwoSdL1GbFflSxCbAS-BbwRW4xQEaJnH7mTVw8f8iKlt9TvNTPwTgt6ArYiswW7DPzXDi3pt3u_dzeqGuoM35zz6WVzFMEa-8e9JUgfrxL0m9DCA9gD0lAI5g3kx6ef9Ss-UxLbh71XYlK1mYdynjOyFDIYL7JqMototDgRY5d-B_NmEjbI2qFjhW6l_KoCdgu0Iu-h2VaLY3GJewzBCcqPa7_1qwZREka4uknKVjlbZW9wLv9TLW0kgkFLnsEmtps1xAq53jyGEh2e_F0gqA8BPohJJ1niIZ4xkxGIeT-dBBn8qWa6mYOs9V-zPY7dgdCS1nw-ye6vFFLlW1a4u4Ux1XAIn0sidQ9cMYUZ347_2GjUdCao7OZby08rQ8JrloUPlZbZ6Qfvztiu1TM2F7e9fcOQ2-5Gi3Yoepj5gUXhUKsPX70srDo7CpRfYOkli0b6jaNw3i917xPr5WBlc1ZMgQzj6Xcbz97Ar2eJjN-1Uj8gLb9LrlrAdSAr6yPlyMmNWbSTmkJWrlZTon2GEnCF")}${rootIdx}${__xT("So8r6zay5OyFcGCVl0bpKyrt")}${escapeHtml(subName)}${__xT("j-HnQnpiFyaaGM8m5AzvJehp5XqqDXTrDn7ly-P9gBHl7uUUIII4iSOb3oCwmFaDn5RPZmBaOBKIxMlqEopCyE9GPl1lHYLfyxQPNJyK7Uxs84FZ4-DlB7U3R8_ZlfBnB6QA_HVzdFgQDbXKQmNHElwpmnJ4z2HL-BlAy2pst14_g1loGZ1k41n85Z7kNoEWXZauY188KEJFowI1AQFw0wmsGMk5-c15YHD8tp9zdGLVPY1sDIC1_X67LHWd7hi7tREvMdkVQU0tmeOCqmcpNproIKuo0Ba9pCpRJVP60Wf6OFoq7UKUhEK7adScRPbB595SFn28g1SFXKfUKO8a2Qgj5PKnQ50j1xGAN0BYFsD8YQbJVxfKpgZMNe8_3rjbuh-r49LsAn6_4w4E6BJGsn5mkfPQyR6L0zLBDw6HYYpfw1DyRRTm9hDSkji-oNjtPSnkXTONaK7-iRyuKwOnAJpvQLK9QX7vPEu-NJPpylKZTzoBCMv7pp8Sv3T0aVjwvdZgFDaPrfF9p5VxQ_TKK59M_9A8H7T73bs6Oo2zELdEDZEWyOxB92xj-lR6ZBAKacUZvfXcIw5ptm6CKkyYvwm_LB-C1xQuRBPJ_gEWmIZLIYjWf8WCTaZa2oWCG4QVhY7f8hWoGTaF0knNYowk8U-1c4VZaTeQIZUIsxPL2EWsE_sBR7q3C9xLTZD0UKEVecmBbrhhr0DmbNHED83Dnr00ygGFUZeKDbo3yGUt5KpgR_zvaEQa44ucWYT5wyV356DZki76d66LivZlJkxmLOEzJeYTKNgfGmm3nmiyY9ChPBSbNQjCtewGc1ogoSd-E8T8LeAGwkOy-yu8RAVUujwgvvYJVGL3WLphKVE1omGxQCtPES2R4syK")}${subThemes.length}${__xT("OlSXqVujTW7NE_xjeeMTEr3BJWtqkBQZ6AxU4gJRG0J3CYd78QD-y77yKXQ5eN2itIaRcU1zx092Gp0jXHz61jPtiodAhHtuff4GoA6dx2IUAIjNV_bh8sQwcMcdR79fGGAd7EtwX7cw4rvOk93jc0aVrm2xSxUKWchAOZ1DPs09YwmuNTCyByJo_iMalpn8A18vCGzSNBm6PmO60SySiKkpdVO0tGt0y_OKWJwrMV6-TBRNVzz24yNYbeNKzZl7WNyOz99lC2DKLTCOLOTqdMNbUTNeFbT47vMUrL659Y4XX_N9gee7vZR7Umfr_DCITvlcgshA_1f4wMqgcbZu4gjIqokiNP7lRuwqsi__t_xP9w9bg9aGwCm4Dz-AyWJuEnHQXZ-dAqrCc8QWa02VckuUc8Ngzae90ivRm7LQLxiYJ560nHb7taSEzGIc7i5Pk_1UapU9eINmgqPc5u7qZGR-MMF2G3cCcBYyKdmMXCGLAh5CKnvcNUqp6yKK4TuhVbjxzrtpru8")}${subThemes.map(st => `${__xT("WRnoh9u-g-U5J2FLsATl1d-SEht24fXdkSMDvgaASYoYHEhU86PSHu-QeRVYAgKWvsB0vk0bWk4B8r8vrKlTFZYAhe2hkSrp_k2tdNE0cFDvCSSH3IkPTfKwnztjyUr-tB_DRkbj0tO0CnuwJqMedxVfQZPXjWx5fDCearxMZjtUKEdAkOogY-KRbAg0-ECsLy8F8U4-Wv0SqkvlbvavsQla6y7iTOla7f1WY1zQAOh9xF9ynb6_wLRpxmGsYq4XRVy_YGyuMrwCKWJhxk5RS4eTOYWr1Q6OkxrruagujGCHO7AsBjkUr1Kj7dv5mV03hGId9bg2yUEBAHvqVJ6Pt4lVlI9PGwNg95DEJQv8y3cuhNZcuVTUfb4sxrp6PzTMMV2oXxzYaRxM8ID4WuRdlk1DmiYk2I3coRhqOApPsdBrWDyySbKNrpSYY8PqN2nbInxOvm7bbcfAzdZOk0p1TAoEvc6hgCkNHPceKGSVG1nqFwlj3VFjzhyPErytrl_PHCH4puSpQZJcUw36-6U4edzM9muzc4oeMlCfUGlDhLSr72MsadjCJLDUgKNJbGrkE_6zKRsSUZyGL20d3rbi5rKicN5PWgHUdz2sY2iUMt3ZoF1H3jQnFIzw08OWhAvpEd7GphVFn5sXKXetlB60bPYvOx6rS0zy2oO9tsvDxiuUAfVssUsvfQDkwmUUPdYigN2ZPvKeFAqE0SPHL9aE7QUdDUyvkqaH6qqiioAMXQKCQdMt7ay8EWrWg2qx6L7VoBy2fWcvXdm9lgI_mUI6Fl4JIZdclvrFZ2Wiwkzx0Dc35I_Jb-PTQnbT85p")}${escapeAttr(st.theme)}${__xT("v3gFQhWD60o4tWXThvDNIUBcx_b-FvRXadlX6pDQraiK-8Y5PeMdtZoD8ML-s8tFNNzfVUsWVwO1yE2r2tVHg6GQgwYbvG2556W1n2Eop7zqctsEv2QBIYatd9Os9xitfJqCD3JxZJoH_aPZCrEzhNPo1IQd3kA_i_u8IMg_0rJgIM693U9_Ou4jMv3PzRdX63nE3zaZXy3Ss1Zl2q9FTR7KAm7QAun5S0RFGQoSVQ6Nrz0PWdCzZLh1NBdtiKvu456RZp")}${escapeAttr(st.theme)}${__xT("4GspiOdJ9yuiN5x8Jwwo2ry-L9_OXpuchRHj4wA0zkx_oeqIO4GTyBU17l89cVJrdWAv7BEXT5n_TgHjPUubYF_EuF0foCQx3VDMcS3R0v5wpM0L7JkGjVouE78IMsndmLuUk2Mbv891UfDC5IKHnBbVXBZValgDRRe1eQWl9fA9xQ9DCjDADSUxcehCyGn4GAILMqwOkIkTzo5W4aK2Q88qxnjlIFhJZL5jwiAfnwsMmoPOhw1VqqoAxx0knU8lrEErKuASpu5VL1GRtgxke9gO9jO_4KsZDaIS64W-BiqyXsMChvYbOfs37Bxw9Hvai_sdlOmAEZ6BrxosEt0yktBXo7lP24c3VAmTBcQYsW5beR0O8Cefn3yrpMYJkCToJem5Yl8rEtircnZwe2KvcoiPz6alJ-ST9QlHNCjN6PHXbuBWrW4OvLmIJ0tobK6fBtCX8dGZ7WXX4kFXfwynhSylfv0W0nsswDmlhgHaVga")}${escapeHtml(st.theme)}${__xT("gHQvTgv59CyOjVKCoUKQ7k2npx80nYvjfDfXrN3o4vdisChM1L_z5L0ckfSV8XPbqz6Tk2iLRrF3dyJ5L2MTbhIbX3P88Zer-3-q2Rsdsc4W9KEasaYwoE_kKH_QtxluoRa1DQRSPnfuzGHO0RqIqiCA92AFXpWvbUVkuJ1qoZAmaQ4PTL93uzTxrOwjBD1ACHnF-OeFsSJGBa")}`).join('')}${__xT("oRuBJHXhDt737BTGe0DohpXxd5ygyFriUMcXcVtvmC5LffdHNDQ5qJhQTSCtuve40J-HemBgktqwYsx-3oHrnTMyYa3CKd0shTKykIT20ALOVQlgZMjjQzT3lQcVJgJ2CL_vF35WrEN")}`;
                    rootBody.appendChild(subCard);
                });
            }
            if (directThemes.length > 0) {
                const directCard = document.createElement(__xT("g6dFux5c"));
                directCard.className = __xT("AVKxfvzKTFHRt50j5NzbdpnFrUmfMfJJQ1Ehaa3tmSRsn4DrfgnwMiaKDRYs-p");
                directCard.style.cssText = __xT("BD1CSOMV6aoLx0eXLCv5qzAi6VXm7aUi5BNbfyb1UGnq-GLoGHVYRRzfxOjWu_pcqMI3T6FDHvmln35SIbzPfSfqxWqc-MNEsBgAky8CMXQB6R1IV34D-yQSzRZF9-jYw98EpmErFMGoGK4uxZ1nD1K4qxjLdE0dMiQqStBdMtKuStwVNM9bcQQNpM6pudIu9VEtDf1QyM4A4oUzzoutXdIYSnI1semBDbdRKiEw-V2JkVJiLf-H7HqZRZmbFupckDhO4iE6vVFxYeUcKE3RjX505TDCU9b6VofPrEZidtU43pa0PWXyNo_dYTun4W0AqHqhDIGF9yTmnPSbxUYx60HKICYT4BrtczqsLk2bknxtgnhW3XK4jx0oXE9U-TNfpbUTrYKlFChPJaAg0j9YWOXg6l3R34ICjKvwhN4YX_OaqhMiZ4gvD4Vn7UkCtFItekW9JfvUBVVYyffO33B_uzWa");
                directCard.innerHTML = `${__xT("txQOfI0-72UvDdNEWd3wsd_Koua-9wH2HH1ZYSTHFnKgTDlw6q51Y4fNyDlq04O128rM39UNnm2GiZJcLMdUcukHR9fB3IvWn56ilU2W-JGXXBDyk04-wBRyy_dX_b0UeL1sh0Y8ZnIbudbapPvdZX8gXBCkH1jcNb74fehBlfE4FPy9Cq6rTusCXDKIngVKGEqQtSaJslHA1JYoJ-CX-weyjL3l1-qRQF9ymBdQOSatzR2SV-oBWuHH-h_BYCIq681s9Ez07RxkeU5MXz7HVNReU0JvkotymjiTn2pN8owWqVVFsZXKyWqL2TVFvIKbBlafGZjbEX9Rf3Z-b1nIrGxEVTXJx2pB4UJDGgx2dVVja86VjPygCnaiPvUDZ1sCZHDvgO0nTZIKxUqdmey73qSo0m0uiDsgd7Wol5-CYJ_xNpw1FED8FcJfvp3rSPH0dwcypCt1ugk6kfjXyhypklBI5B0VM6aZzSggaoYDmAMLyQjoqBJsn60cE47zzItdsxphVUAHiaQ0-rTIVxRdOxyv0sNOmXk4OV-PAxh23js7tTOXWFUdEWmQuq6CMWAFs8PSupcCmcrzZS4b2K18XjkyF0iI90-8uXG6qTSF0Y1tVqNUGgwqm1NmJ-ak5_C3GRqZo4YKgeQ5eN7wNKLKGBLVCIgTM38pQCKPiOiD9RsIrsSy-ZU30h7mLVr99nGGaoWA-uUECXyNMbOec6n6eDTtfgm")}${directThemes.length}${__xT("fX28lcun58u9mrRPhwUhoQ5sE8AKa1o_sMNZVR4DdDTI-3-fQzw0ZF3U3hjCVjnqAmubfEtp3jFIRgjSrVSRBTYC2lQG_4zV4yRD8AjxZdrpzvOZMXkkV9-NdRPJCya-b1igDOSS0e2xsXSNvCJ5rjc_fXLkFaDGQt_iiR-YqYGZqb_b2yQsWB3UVurTBZOdryrtkCiUH9fcnv6NQsMMcmLF-WS2oMdQIJpu1Al5mgW5TrNTrt2CfVYk8yE42u8br9eHUcYCTwD-nVvmIyRDpufnspwLxPGg-KbdErVbOHScJzlARv4VN58lfVcHrGOtRSJxnBZ97yRs4i3qgw9Jp508mOH52JaMAee44fV2tcdSV4acvvgOBfzuvUqJ5lyHmiXlD-yrIcYzVSXp")}${directThemes.map(dt => `${__xT("sCXRwra9Ks0wXavvTYDvoswgsH7KIJhpP3d-7YvAo-HGrcJDaqFEmxBKQzAomwVp7jlYwtaAkSLb2cBtb9_EQHAfL5mMgFc4Q90P5Oag3k0OB4RF7zWKXxDxvF4d05TKuyai6LC8f9aGzgs7FbqaeqcNa7SATmKU7et6PRvssdKCjK8wZGrk7-_AphEnxxa-5pDAMLPx0SdaABpbxxlyHd-GQvZGO7HHlZ0zLeFkvUrKjkxDL4UYEqbY1eP2EjySfVyDd6z9-x_KJ1hvkmxHFCyp6UdwdyjHMAijK7bFz0JdiHft-Rssu8tDTQ-Y-Bx6atsTg362uykP18n5KK1zFvN74bD24pYwFK6wI0fYCjaVdwhqLOklfdLfdN2VPAfBJsViwHMbCi17pyiymSqeYcTSVndqWb9-VH0bJ0HQsVsuqXbbnhAoWBrPrGA6V2i9MPTM4wBAZt5m3RcWeMep-9gtL7QvAFgGO5t-pDsfBQe1nplN9R1klaL7LpFwl4vonGqxGXOz7LNVN7JgeAPnP0X31SDsPLM4qhRk-Fy4Y1w81dLSaidsDubAYkLoICuorO65lp6yU91TgCFgGFMb-2ts7lAxHXM5D8J5kQdN3iShzs_mAqyZivFJclSU-JrBOjJ4C6pLRb0h1Z3cQ28F3swf1RGuxi0B2HhNT9_q5vPPvGHI49D8kI_oRbShLYhhCM5yLaHdpBWEd3Txm5RwfcpFKRGkC8BVASC224Rm8JmrFg4OKRmam1Clzg7quQmdxIkgItZjWe7GGc6K1HteUgwWMp3iGOrh3Kcf_cnWfq3hp7IO")}${escapeAttr(dt.theme)}${__xT("CiLpk4LXCV9falnzuxwz8i4nhaCg4GeSFSrbp4jID0APPbbhzOAlGBX_YspFWX2aMhnSK8FQ6K1t0gfNfk0JQJ7_-d-NgRINf-oII5KmpAon6eP_vbaiV_NzbF89lMX72YVgRwxd1WT9Xl9CErK-VHTIfj1msMrSPMSbfN2rjmeywg_tHPfTH76jVM5g1Tr5RR30zLbsQCptmu4WhCH0Nl89FGH9borQ569An-Ijj_mochrcmXSN9As-aeN")}${escapeAttr(dt.theme)}${__xT("J2Ev7Mi_zc0Qr4FsDsJt7LsuCNO4vBHJqDEJKd8To3RhaYxxnIGB2qwhChK3WHSHdKsNXbYM_wmhffAZlCr3O0T832qRp3g4IeVTtW-p5VL52KQ_oVBj3f2un618HnPbGvu-iaS7oNC4b-GqK7fFjb167msUIIUSXpDrI3mbzAMtXYMeiOU_8O-2TC3kg8ksW8Iqctt7jcuYq3HBgWokmWG9g2j0hqJgPjg-4lm6iQF3Zq_SKVCWK7m3zn56LhSHiiDiI11_hLSVvg-K5L3EEz81kyV1IE2DTtAWMcHtbP9se7oceiHXPtRxM5FgVwjEwmt-Ts_c6o4h0GBLIkk7nVIAzWwsyQJMgcLsD170dGHvoGuoW_dMOleer1BkLUvIzLyhQIq4awOfNjfhoaH1Ed3alGP5oD3d7d1VZd0z6qHRwyc7wfwScAsT79wPVnDex0YQseh7mPmtDQT4pahM1tat9ctm8r8x")}${escapeHtml(dt.theme)}${__xT("lJJARu0w9ln01-oNsIrNlvFNz6J2a7sm0-uD_Thv1jkzMPpL4Ym2znRTh3_qPNo-ih2sOdW188cKtufGOIAdDJayd31gfGjF5MDzoaaZupmbAJ8A20w8ATH4Zmzm9S4FbUWdvPg8GtgrPhiPV-W63AkB-jZYV_njTOAoRHbb4P3lFZN9-1tHvWMo")}`).join('')}${__xT("r1zxgCTxc0K5j5JQyKhs7KbXLnVF7dr78wn4K-b-_-j717ijwsIefUTGqN67vqujJ2G1q-o-9tfsSPeJFcZan6PsfwH5Mr1GNTx97z4WTjKm0GSOkax0Yp")}`;
                rootBody.appendChild(directCard);
            }
            rootHeader.querySelector(__xT("wm7P8T1EDr1S3eaouutToVUBkfVvubUBVCa0XgxtVGy-OSZ0VTPyLgH2Vu_")).addEventListener(__xT("XcZWzd3Fz4jeLb"), e => e.stopPropagation());
            const rootFoldIcon = rootHeader.querySelector(__xT("MeSwpquELFoxG-yuRWaypwN_wsrzGo7QoALiNQpEpe1ndHAzT2uYQW9W"));
            rootHeader.addEventListener(__xT("XcZWzd3Fz4jeLb"), () => {
                const isHidden = rootBody.style.display === __xT("LTk_NAtv3Aa");
                rootBody.style.display = isHidden ? __xT("iTkSNApvGKa") : __xT("LTk_NAtv3Aa");
                rootFoldIcon.style.transform = isHidden ? __xT("n38cPwsilItRINnR1oeV-FijAVZCYk_x") : __xT("vCdNAV0H3C4Lxd1uTReVNZEUQM-N6bR-icw-La");
            });
            rootBox.appendChild(rootHeader);
            rootBox.appendChild(rootBody);
            treeContainer.appendChild(rootBox);
        });
        if (confirmBtn) {
            confirmBtn.onclick = () => {
                applyAiClassificationToSystem(container, effectiveTree, assignments);
            };
        }
    }
    function applyAiClassificationToSystem(container, plannedTree, assignments) {
        showLoader();
        try {
            const allTags = structuredClone(loadThemeTags() || []);
            let createdCount = 0;
            let linkedCount = 0;
            const affectedThemes = new Set();
            const treeContainer = container.querySelector(__xT("5j2pAZxkxdK6F0atOmuzyJ2Z2A6OGuboQdwr8N8dxAGfmbefVEZ4L50C2x0VfAfPtGEKxH6AvV9"));
            const rootCards = treeContainer ? treeContainer.querySelectorAll(__xT("wm7P8T1EDr1S3eaouutToVUBkfVvubUBDtacXgWtiGwMOUj094PQLgF2iu_")) : [];
            if (!treeContainer?.querySelector(__xT("fwwNeRNB5SfRAuj-8Tnt6xEDiPYwvZ2In80SBDMSoqynWWLe7JDLkZKghrMtHf3l")))
                return toastr.info(__xT("Y9l-yw5zF6Ur-Rr6WDdbp3lDsHNNEa"));
            rootCards.forEach((rc, rIdx) => {
                if (!rc.querySelector(__xT("fwwNeRNB5SfRAuj-8Tnt6xEDiPYwvZ2In80SBDMSoqynWWLe7JDLkZKghrMtHf3l")))
                    return;
                const rootNameInput = rc.querySelector(__xT("wm7P8T1EDr1S3eaouutToVUBkfVvubUBVCa0XgxtVGy-OSZ0VTPyLgH2Vu_"));
                const rootName = (rootNameInput ? rootNameInput.value.trim() : plannedTree[rIdx]?.rootName) || `${__xT("vQ43RkTT4ThwnA92")}${rIdx + 1}`;
                let rootTag = allTags.find(t => t.name.toLowerCase() === rootName.toLowerCase() && !t.parentId);
                if (!rootTag) {
                    rootTag = {
                        id: `${__xT("dFdFuhec")}${Date.now()}${__xT("1-VU3a")}${rIdx}${__xT("NSb")}${Math.random().toString(36).substr(2, 4)}`,
                        name: rootName,
                        parentId: null,
                        themes: [],
                        keywords: []
                    };
                    allTags.push(rootTag);
                    createdCount++;
                }
                if (!Array.isArray(rootTag.themes))
                    rootTag.themes = [];
                const rootThemesSet = new Set(rootTag.themes);
                const subCards = rc.querySelectorAll(__xT("MeSwpquELFoxG-yuRWawpyb_rHKpG2gQ6ALiNx8Eqe1ndHvzTRuUQWCW"));
                subCards.forEach((subCard, sIdx) => {
                    if (!subCard.querySelector(__xT("fwwNeRNB5SfRAuj-8Tnt6xEDiPYwvZ2In80SBDMSoqynWWLe7JDLkZKghrMtHf3l")))
                        return;
                    const sInput = subCard.querySelector(__xT("MeSwpquELFoxG-yuRWawpyb_rHKpG2TQ4-LLNQ8EsVBfdHSzFdu_QcCW"));
                    const subName = (sInput ? sInput.value.trim() : '') || `${__xT("vQ43Rz324ThwnA92")}${sIdx + 1}`;
                    let subTag = allTags.find(t => t.name.toLowerCase() === subName.toLowerCase() && t.parentId === rootTag.id);
                    if (!subTag) {
                        subTag = {
                            id: `${__xT("dFdFuhec")}${Date.now()}${__xT("1-V03a")}${rIdx}${__xT("NSb")}${sIdx}${__xT("NSb")}${Math.random().toString(36).substr(2, 4)}`,
                            name: subName,
                            parentId: rootTag.id,
                            themes: [],
                            keywords: []
                        };
                        allTags.push(subTag);
                        createdCount++;
                    }
                    if (!Array.isArray(subTag.themes))
                        subTag.themes = [];
                    const subThemesSet = new Set(subTag.themes);
                    const checkedChks = subCard.querySelectorAll(__xT("fwwNeRNB5SfRAuj-8Tnt6xEDiPYwvZ2In80SBDMSoqynWWLe7JDLkZKghrMtHf3l"));
                    checkedChks.forEach(cb => {
                        const thName = cb.dataset.theme;
                        if (!thName)
                            return;
                        affectedThemes.add(thName);
                        if (!subThemesSet.has(thName)) {
                            subTag.themes.push(thName);
                            subThemesSet.add(thName);
                            linkedCount++;
                        }
                        if (!rootThemesSet.has(thName)) {
                            rootTag.themes.push(thName);
                            rootThemesSet.add(thName);
                        }
                    });
                });
                const allCheckedChks = rc.querySelectorAll(__xT("fwwNeRNB5SfRAuj-8Tnt6xEDiPYwvZ2In80SBDMSoqynWWLe7JDLkZKghrMtHf3l"));
                allCheckedChks.forEach(cb => {
                    if (!cb.closest(__xT("MeSwpquELFoxG-yuRWawpyb_rHKpG2gQ6ALiNx8Eqe1ndHvzTRuUQWCW"))) {
                        const thName = cb.dataset.theme;
                        if (!thName)
                            return;
                        affectedThemes.add(thName);
                        if (!rootThemesSet.has(thName)) {
                            rootTag.themes.push(thName);
                            rootThemesSet.add(thName);
                            linkedCount++;
                        }
                    }
                });
            });
            console.log(`${__xT("dQwXeXPBWJfIAEz-_rnX6QXDBPR_vYYMKGkie9kuEplPpZjemJ92e5h7RXhw-Ssl")}${allTags.length}${__xT("4amSdRphuqZeNGGyXfp")}${createdCount}${__xT("4amSd5uFJxFE-UwuXfp")}${linkedCount}${__xT("4amSdt8fpqi6BeLaXfp")}${affectedThemes.size}`);
            saveThemeTags(allTags);
            softRefreshUI(null);
            toastr.success(`${__xT("Hh9mSGyE4FopGk1ur74SWdlniZpknNk1pEmlJFBkJf88doFdYw-ermtW")}${createdCount}${__xT("-tawdMvzHWOC5GsAQBD8qCXIjYPrOa")}${affectedThemes.size}${__xT("-tawd65_z0CQYpgO9eeW4jEUAt9NEa")}`);
            setTimeout(() => {
                const dlg = container.closest(__xT("Nz42RTo9VdfSwQx2")) || container.closest(__xT("4w47RTU9adfXwx_2"));
                if (dlg) {
                    if (typeof closePopup === __xT("zx6yuPmyPAfXlBVc-MowgW")) {
                        closePopup(dlg);
                    }
                    const cancelBtn = dlg.querySelector(__xT("WoO8H3n9GGs_KVU9fVPYeS6nV6BoLK69YO70GNrUvEAgZFR3-Xt8Ib")) || dlg.querySelector(__xT("-znkV1VWWS4V8A2xjln2xpuvGW_2sczXf_DqAUatB1JNq4z1-iW"));
                    if (cancelBtn)
                        cancelBtn.click();
                    else if (typeof dlg.close === __xT("zx6yuPmyPAfXlBVc-MowgW"))
                        dlg.close();
                }
            }, 300);
        }
        catch (err) {
            console.error(__xT("_oKtx0G8OlzO6NliCm_W9AGKXMcMLqjeBqWNO1pBwUYsIwmd"), err);
            toastr.error(__xT("T4voi8AaPExBaJyvVIKqqDu5mdP") + (err.message || err));
        }
        finally {
            hideLoader();
        }
    }
    return {
        renderAiGroupTabContent,
        planTagTreeWithAi,
        assignThemesToTreeWithAi,
        extractThemeColorSummary,
        extractCssHeaderSnippet,
        formatExistingTagsForPrompt,
        parseJsonFromAi
    };
}
