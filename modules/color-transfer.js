import { T as __xT, R as __xR } from "./textTable.js?v=2.9.3";
import { bindDialog } from "./theme-tools.js?v=2.9.3";
export function extractThemeBaseName(name) {
    if (!name)
        return '';
    let base = name;
    base = base.replace(/by\s*.*$/i, '');
    base = base.replace(/v\d+(\.\d+)?/gi, '');
    const modifierRegex = __xR("2o2IwYgDUbnDq_pBXw4FEjKpJ3A6wyj9ZGBBNgUDwrfg0OM-TNCrBuk9xLScl5AU_MJ0bThVyCw499lzif6g-2_fx6nHqUgH0D2pd5l-RydtvbSybGoi_m3gXhLH0hYVuoQNA0fhOnOvxO9XRFdsJ0VG-GU0VExn2W8PNB-u5wLRBtEyAxMwmJFR9rEODN9yXUA5JkdlNtQ1m0E3oUV3RxxyYs9iWbIxoZ1JQ2Ae3LuMptkiUPtN02ZYbjVQeHutrvfVrOvWd0dyNJuYT-how9T7R6VNtwCaR2Pk1G3rjGbKF0lifz97DEheBwPGCI_oQqwXgI1-EVfoCndruEdc2w7qTujfg4HEKzGpeawuBycQMCj6LQhILYmeXvSbu6FVyQhJi1vb2Skz8wnM3lPgQKE03tcs8NXSPfr6lfdy0YTMr397dGoeCKcfDXlPHabrdXrlvW", "gi");
    base = base.replace(modifierRegex, '').trim();
    return base.toLowerCase();
}
export function getSmartRecommendedThemes(targetThemeName, allThemes) {
    const targetBase = extractThemeBaseName(targetThemeName);
    const recommendations = [];
    allThemes.forEach(t => {
        if (t.value === targetThemeName)
            return;
        const sourceBase = extractThemeBaseName(t.value);
        let isRecommended = false;
        let score = 0;
        if (targetBase && sourceBase) {
            if (targetBase === sourceBase) {
                isRecommended = true;
                score = 100;
            }
            else if (targetBase.length >= 2 && sourceBase.includes(targetBase)) {
                isRecommended = true;
                score = 80;
            }
            else if (sourceBase.length >= 2 && targetBase.includes(sourceBase)) {
                isRecommended = true;
                score = 70;
            }
        }
        if (!isRecommended && targetThemeName.length >= 3 && t.value.length >= 3) {
            const prefixTarget = targetThemeName.slice(0, 3).toLowerCase();
            const prefixSource = t.value.slice(0, 3).toLowerCase();
            if (prefixTarget === prefixSource) {
                isRecommended = true;
                score = 50;
            }
        }
        if (isRecommended) {
            recommendations.push({ theme: t, score });
        }
    });
    recommendations.sort((a, b) => b.score - a.score);
    return recommendations.map(r => r.theme);
}
export function initColorTransfer(options) {
    const { getAllParsedThemes = () => [], allThemeObjectsMap, loadThemeTags, saveTheme, originalSelect, applyThemeDirect, showLoader = () => { }, hideLoader = () => { } } = options;
    let _colorTransferTargetTheme = null;
    function getOrBuildColorTransferModal() {
        let modal = document.querySelector('#tm-color-transfer-modal');
        if (!modal) {
            modal = document.createElement('dialog');
            modal.id = 'tm-color-transfer-modal';
            modal.className = 'tm-modal';
            bindDialog(modal, closeColorTransferModal);
            modal.innerHTML = __xT("dGm0bFL0vJkqt-2gukh9a9ha_f-J-diBMZR-l-jXW3QZb2s0CtBd6zgMJ6h9pbFjWHv__Xe9UG1u3uc4X1UFE3WQGYs2xtqMk_Yi-B2W68LoBcEp_HAOxUC4c4LrSf3e4kb-yw_rg-q-v0DerbqXyh_PNK0SjV1TZmbjEsFlZRj-duibm9osF5YBqOGjtPfYcIoymouUPE6QUag2i-EnwVToggGUUzylUM15QIbgTcfhwzdXtH-CGK62RsSLtYOC96VsphDdK-zjDjeXPQx37WhMQWLH4cRzSVMlJx5d7ePNrwEcHRas_f5I77fi9EZ8i-3hSLF2Db9PFrrz7AKOedviNaUZyi6lstnWOyBjwo-BZTL6UWDARblv0CSjP2PIUM85ADKWO5qz8uQwCGSo1xwjLHiyonHMhUBhAvTavl777OWwPxWJpfI99Onp9VwKaDHTvj3VKvyQl5WdMZF0fJpx9BQgMblJj1aTj3ACb2rPZ-TnRUMYaU6dP7pOKr2dFUYCWIncTxwDTZxaL-mhjWxJO0TMspRMOkrrP07ZumTQbP9L1l5aNWZ1VcOG1nrpksqj1zA-07efdA_BVaIPllN6PmsMaFvvtUnk6qothVEnLD4OLk_IEs5X2nP3hzcTyCqL_pQu6p6rBGot9i9rhYdlIsdkZjmFlddLsqppCqcDnvDUccBkGWFoIihu2BQYZPPaCxdkr3j6ugKslzMtRAjiV9pv-6N9CjHwijquSAUn1H4E-Hxs7JXETP_KSTG-HMlfHeRi9NsptmGnIry1P4IBCAmJB1NboUbmx3bDpnmY8zW69C_VOhqJ2BX7HDvpbJOkrJ6WF309gsE6OXkPrkggJg26VctuF_sTMBJFrwR7j8LVh2bfKpsBgvifKG2-oCmv19D-XW18J0Ui-eyrlGytffB4FbAdVfrf2hqDHoKT-fNUW0T5HiqH6mRixEHckmozbkv3PktbqFV2l7tj1U4ZuwYL3IhsTbUBsAWocYk-9su5cI-Z_8l8woB_z07xYoHMYTETbj7NraM6i7qcjMyQwLGH11s3CPPG16pgNMBBJU_yWgVvbk5Rnx4Lf5rCZs2m4gMN1Yttl7wRIV0rPzxnOOFblH0XR_HxWZJX8y3fj_cV95R12bq7Cx_5ttbgzXdCNsSaSKJMo0dW84VyLmG5ZRJVldT-9WcuhMlpGPu73wYp1aVwVpiea0Volp6J5YH1efUCIdFeEZc1duWSJEryNdVC8hGkIzqvdDDB5L7oWyEsEVFGXOgZIVAi7JPprpMDv35JExLVbAUw-a7J76NNmRH2lK-GPNLDCvmlvZ_ZXQNPUenGuAQbZfBHFsbKFiZ-XYCCKFU-JKSh00UEQ7BvyLK6n3OYmjaAf5CtJoHW1pf1YXUftv-SjokOpX7rqR7RyJaFpz0MQ9n0oQSPi3R8Nj-RYDxxNtQM9XB8FYACuuk3o0VhxQ5mvIFRLT2SCsSQC52reWrvSMvrSIj1i7_btZ3ETVMNnjJyiRen5Gi7Y0e2k8xTtoGS5hTKGHq6sNgcfJ2D8rHsn7sj9vxyNPWyt4TTb13NpO5XqNvCypu_iHQfcxeN2TQ0rvzQ7p0YjM_khEQs58Apc5tR6zMWGRYj82at3MVcntiOC3ADp5GsL19m6RMbEzOEYmo0630z4sqO6Aa-RwioNiEsqTzGjceXSblE_depdhoZU1Mx_tU8iMZNCjiI4d-KMSnIMVPKCVFizFhYVCDbQn5jLSsBSSH4H3RLQkWcXenEFmio4B5L-tX9hTt8jJgNG8uU5-T1DmV_3xASp7QNFBVLcCr1IML49o4LoKc8uRRqI4Gi2_GRwgAwiQxoGEpu15jIdIX4Zt7KnW1--2lWSE1WY52EuOEUpBZ1fH5OdCcL_EqroVq_3qxv7Mus8Ei00syMEJB2DUxUU2a-AfWX1X0Pz3M8zFJoshoTsgos5FTINVxkMhkWFtKDdEpaSQ3aM5xtQmIzJTxtlPx3P-4bWXcVkwOuigVUWag74vcVN2CS85v4oyWyDN188v8Ixq_d0GHybyO2Zl5X_cs2UuDVPSOwxqiZkY9nopYGK2iJHb1o92amnafQV0YYIZI4sGPcDtGBXvg2LWZvrPL3gNPANl8EDcnKWixsYMBEoXxQJ4OK9eVRT8CK0VhV_qSkeAB6JKjU6lJPY5Yj_Mm7E0Opd0hg2tsi1o_UfJhPpaBSOCXGnLUiNx0RunA34RB2dvi3bnTUTKFmad5jCsg3l89BJWI42I9L6QX_6llLMLS9WEb3iegY-xPTPCpuBuf7udu8fdf2I-n_2oD4B1l4vRxEcHs31587QOX3Q8mC3Gd-T1K1VZGRWOlsRHUtztd3LLSsE739ygGgyPt_D0t2aNmjMhzPYpxuuBO0vk16EjrB3r_aQmFAW-R0Wr3RZIhhnkwoGn7k2PQ6QBDtsdx-W5eQgYaAxYkCt8GNZ_5nODY8E5u-DlPoSvMiYo6sFiN7gBvDmoxc147MEc0D_WcVZ-2S81UOsdivV1YGjw9wxzTxkXDR0jSZXOGSVaO7cdpcPXR9JFOpB6rzCWq79kNG4asXkULOmqBG3--S4u_BtAQ6d_ifgca3CSVkYklg2aQkpsKM7BOIcsghA9JEhuHdXp1S4ce_TYD9wzLyIjyZFlD4eL4DW_zpeNGi959LibIZs_xSGUKTFZyKEqxTMXT3vzZERqm8G33HjpYtCgPbb14IKQat6V-ZOwu90agxOhh-akuLnIq3HQeb6KUVroPFPY01UbsQ-ITMgE35vpiRGFox44v1Q6IdUFTdTUZ72uZDNBig53_yeHDxSjf9LrJA23MIcyPEbeh3LfPzAmdWythAz5vmoVll-MsAXaYfkUkBi3uh2PkbEZcPBs1UASv4kN_Ik8mVxdYyzaJp-FqCSWTCyeeK5tvekYwhEszZ8EQOkDntQRzuVe2zpRr2_rbDmJoB-nw1cRtFW9D2yZwmsuEp6F1CvuLYsMvt-sFknKMEYMv6ohHNqeGC29_NwJbcR7KWmDD72R6X81GYjDaK7hDXNJvirfBI1IMUEOMMn8ST8zw_5F3zHwT725s5jacm3a1DpW-mQ1e4CNt0YR-pH-Q0alUrxdLCtvZtN4HXVXdEGhEWXKcTo3kXYccsybWGCBEghu9LuqxqOjeQZ4AYM9FFrbOzTHJow0aFZ-xJ0Z2D-v4D5WzacKUDKNLOXKsE5LbmdflfdJMbxXz2fZFXDs3o7Kq8VzXz-OF0yiNU9oOJMh4YfClxkCyOVsuKlL_wdDisTkMgEncfI8AV8i468hfM0pt3n-52h90kMIvvdNDpnqZjPa0ngW19j4m6R3L3GOg_CPBW9L5jWFfFyARPtI-FrAEm8pV3YY-JkyZtt0AkNQ2_lffage0fQaoxH7_be4vI8YHuU092oj9Q_mY6Uzp7PBqft0EArNk7jksd1fPqifbMP4ShIHK6gmzhIXrGWOL3hZ8EUzNm_d9KAnArzcB5BwBd5tCa0Qda20uGtkOWK-9cO_qiCnMa1AAzDSLmgp65GLXQV2c676eFjw7wFYDvQtyRoTasAkcL_y7PPjhprbQvqTT5E-fp59B38K0GCSUblZWROThe35OuaVvCzQC4G4jAipDGyFAXFt7EFJELaSQk4n2L5YrfhtWuSK2YEr59JaPoA6DQsXLmZWScV_lm5NaR8Fdcuk_KJSZjhFnKnudDvU_AvAsrL-1rouv9b29C0cp0JOAzSgxi7bldU2hDGppBqOrSNvBjJ9t985tb2XIzAc3wyp2zVaA9P1lj2yLAFd03WNsGy7s_WWsWZOEcO0cDeHMQ85QNnq4AaZWDJvQSX8au9RrCECGSf-Cp1dXFSKIR3-Eny80MSMu1StYIn6cputX8WHP2Z5yXyRCiVCiVET0-5xkSNCb6ZXZ1a9j554stjAG0bSjRE7a9wV7Rn0b0F9qlTQuIeNRo47lxc-FGqy26r52CQKxXLmhfRqojPPD4dpRztN1hq50Uwr5Cv4emvE_p-XO8e13uFiqoGVPDRGlOrffm6oEEXHVioMxspyy_YDuJKP2t5kRvsEZnPS8M_OTInEfmdn5_KgxaTQlQbzA2kK6NNoHd3D7faR177_LoRuwor8W6RaQIP9fL45gIgelniVvEwtYQomTDXcd_XZWA6cPd2UelEKthT1s2J7oL5RNjO2B9pX48NTZ3ILZL3Ubw4B2jViFZniS6EU4Qep5SF4ljxHwmvenxQYAxSBKQBVvUvr_07iCCzS57RUxrfSLoJJdYt34feAcChy_3LNNZ-ntQzqnKpfO8hKWYgSaWNZz4DYTVeDDyvB7NNNWJJkkxqzutZiWTnSBKzPvw-dIRWX540UxxsW6YICmqWWxy3FnnWtKWRd7vUdf0fPP1DgIaRxEwRJ3gwhGHxYeJtKJgcdr5ujtyrMvYXLyHn8B7BFQ7CHeNrBS-44lMwbQwrQnDuobMCx_SqI5PKKJXVRedijOdCrc5UMFWVsyP6bh3zvEApToT4MQiFtPcDKh6kCa7BABpfs5BjRvjn9NTdIkK-6A0APBeXlWxRlVrIY4Gaax79zfhHiesf1YmSqwffIQ2AlFTVh5KnSE_mGTsjpp_xRaVNBEfzHmbrQH3ElbkxYlJBDRY0yNmnbCq3J7zGNAsa5DCsr5jp7mdrNn5s1Bg-a3_5wQzX0eIdeMYt3e_zn6jTu6e59V82Vyi0goltrCQ69FyDMY5VcZFrhgDW_1IHxN0_QOT2k6J01w9ZnjJGwLjb63iZFxsQRvDvHGv5ltcthpdJvG3KVVkcBD1GovbYLgMVijOn2m4XxuoURCwSJVoPYoMaRIS9Van4jVyjJHBLa55mFZu0W8LO0RwFkblNBr_4XUCF3Cu3_kyH8NSpASTZEFAn4Wx-v7Y2kZAvZr3kTKubSsi8NulDK8j6xtLXHGzDxgQLe1i-4yIsYwzmLPnoB-AhpOo979zJ0MGBqYy57x6cFxtxxePZvbH7-URsUFW3fq3XW195UxzEqt3DMH7Z1xoXWFNc7hDJxh0HnblVw-ypRkZFfQYzL9gLFn8JDe_60hFQrAAVyScF5j1-nsmu6OivWFmYRNRDtZlGtzSw85Y9kTHlTHioUnbzPC6oo0nqCq1Fmtq7Zav6WZQLkUMhYTeUwcJ_ho7jbVjxsXVOgTi7A0jML0NKJI9MaHN5gO6EDt-l0mh0qfG4_ljmE2IgyVm749_UPIXL6TEMBPN6GRt1GQogBLPDHg9QpTyBggij1qrQEttGFi1c6CtFv6lSA4_9rrWh0-68RkbV_tteTAbc9SquOg3GgV8L372Bj0PKmSEenkPJgQGzMo0VBi7zTfqi6H7xCnV8ZMJcBRDCv20OmIlQ9FUZGj4KHz0KRLJPn_VVeMKHRc0d2TM4af5aHTBEN3NSTChu50RNJbuLQ4hUDOt5dtwwEDYNmSi4FUYdFQhjzkAeZxY_9ReaOHHUc-Z6KtExFNiaX8REL_ns6LPLm69O3naEgrdrU7oXO99uvh2ERAAu4OT3wZj_yOdyJyp09ApSPt7I-4muaPSWw4E4u4gFNoeINGahW8li7eRSwFmgUj4yJIYwLovLwSaHR-7SiqjYNooEnTqh-FOkUwHbJOfA8KsPtcG7iBx29IfuAV_llSy_5e-mBVzThdONj12tz21bHDnMx2IuS4QH1mG8OkKTcyC_vn1yvzDvChbAJeZIUPAkYlY0Q4s5hRJMjTloDwiuKI5C16UZm3nGzqoDkqwEYebDqQXZQJbFLpu9MmoTr656jDHlcJAVKm3DVlPM1uepp2IOawJRYNgWapgnbkT54aHpQN4t9Vhb70Cff8xWH2TKfClPVgfxAjSUXoBgKSbVC1ga9dLqYRip-844yer5XCrNfQxoad20HegsGbksM9uinJ8tQyOuIIOv84WYTMNjKG37PcfIK9WrNkZ46mjLojmek8_XIdYDq-sTr5Ec6u7LyTrQQH_MXSwaIpsNCVo-1fkfQhj4F7P7chNtZR_KkJG-c_uifgEoINJzTJ0KV6ba_oPOv3XORxRO46cthZ1ZSM7Fs9vuhNtNZA0Sr24nEv-bmNnFVGiHUN82WPDCm_Y1i1ciLw99qaDMQK2");
            modal.addEventListener('close', () => { if (!modal.open)
                _colorTransferTargetTheme = null; });
            modal.querySelector('#close-color-transfer-modal').addEventListener('click', closeColorTransferModal);
            modal.querySelector('#cancel-color-transfer-btn').addEventListener('click', closeColorTransferModal);
            modal.querySelector('#confirm-color-transfer-btn').addEventListener('click', async () => {
                if (!_colorTransferTargetTheme)
                    return;
                const sourceSelect = modal.querySelector('#color-transfer-source-select');
                const sourceThemeName = sourceSelect ? sourceSelect.value : '';
                if (!sourceThemeName) {
                    toastr.warning(__xT("Y9l-y3C-nOwKh9HFUmS8MlQ8GY_-gW"));
                    return;
                }
                const targetThemeName = _colorTransferTargetTheme;
                closeColorTransferModal();
                await transferThemeColors(sourceThemeName, targetThemeName);
            });
        }
        return modal;
    }
    function openColorTransferModal(targetThemeName) {
        _colorTransferTargetTheme = targetThemeName;
        const modal = getOrBuildColorTransferModal();
        const targetNameSpan = modal.querySelector('#color-transfer-target-name');
        const sourceSelect = modal.querySelector('#color-transfer-source-select');
        const searchInput = modal.querySelector('#color-transfer-search-input');
        if (targetNameSpan)
            targetNameSpan.textContent = targetThemeName;
        if (searchInput)
            searchInput.value = '';
        const allParsedThemes = getAllParsedThemes();
        const otherThemes = allParsedThemes.filter(t => t.value !== targetThemeName);
        const recommendedThemes = getSmartRecommendedThemes(targetThemeName, otherThemes);
        const recommendedSet = new Set(recommendedThemes.map(t => t.value));
        const cachedTags = typeof loadThemeTags === 'function' ? loadThemeTags() : [];
        const tagMap = new Map();
        cachedTags.forEach(tag => {
            tagMap.set(tag.id, { name: tag.name, themes: [] });
        });
        const unclassifiedThemes = [];
        otherThemes.forEach(t => {
            if (recommendedSet.has(t.value))
                return;
            if (t.tags && t.tags.length > 0) {
                let added = false;
                t.tags.forEach(tagId => {
                    const group = tagMap.get(tagId);
                    if (group) {
                        group.themes.push(t);
                        added = true;
                    }
                });
                if (!added)
                    unclassifiedThemes.push(t);
            }
            else {
                unclassifiedThemes.push(t);
            }
        });
        function renderSourceSelectOptions(filterKeyword = '') {
            if (!sourceSelect)
                return;
            sourceSelect.innerHTML = '';
            const keyword = filterKeyword.toLowerCase().trim();
            let firstSelectableOption = null;
            const addGroup = (groupTitle, themes, isRecommend = false) => {
                const matched = themes.filter(t => !keyword || (t.display || t.value).toLowerCase().includes(keyword));
                if (matched.length === 0)
                    return;
                const optGroup = document.createElement('optgroup');
                optGroup.label = `${isRecommend ? __xT("kQrc3a") : ''}${groupTitle} (${matched.length})`;
                matched.forEach(t => {
                    const opt = document.createElement('option');
                    opt.value = t.value;
                    opt.textContent = t.display || t.value;
                    if (!firstSelectableOption)
                        firstSelectableOption = opt;
                    optGroup.appendChild(opt);
                });
                sourceSelect.appendChild(optGroup);
            };
            if (recommendedThemes.length > 0) {
                addGroup(__xT("wdMR25Tx64QunkG1"), recommendedThemes, true);
            }
            tagMap.forEach(group => {
                if (group.themes.length > 0) {
                    addGroup(group.name, group.themes);
                }
            });
            if (unclassifiedThemes.length > 0) {
                addGroup(__xT("dSy4EFdffBPrqp"), unclassifiedThemes);
            }
            if (firstSelectableOption) {
                firstSelectableOption.selected = true;
            }
        }
        renderSourceSelectOptions();
        if (searchInput) {
            searchInput.oninput = (e) => {
                renderSourceSelectOptions(e.target.value);
            };
        }
        document.body.append(modal);
        modal.showModal();
    }
    function closeColorTransferModal() {
        const modal = document.querySelector('#tm-color-transfer-modal');
        modal?.close();
        _colorTransferTargetTheme = null;
    }
    async function transferThemeColors(sourceName, targetName) {
        const sourceObj = allThemeObjectsMap.get(sourceName);
        const targetObj = allThemeObjectsMap.get(targetName);
        if (!sourceObj || !targetObj) {
            toastr.error(__xT("g9kqyF5_z0lphkIP39CTqnDHliu-gW"));
            return;
        }
        showLoader();
        try {
            const colorKeys = [
                'main_text_color', 'italics_text_color', 'underline_text_color', 'quote_text_color',
                'blur_tint_color', 'chat_tint_color', 'user_mes_blur_tint_color', 'bot_mes_blur_tint_color',
                'shadow_color', 'border_color'
            ];
            const colors = {};
            colorKeys.forEach(key => {
                if (sourceObj[key] !== undefined) {
                    colors[key] = sourceObj[key];
                }
            });
            await saveTheme(targetObj, { colors });
            toastr.success(__xT("uqKqodAkzy3lgIKUBTE4OGdAlRM0-SMYNVXbBa"));
        }
        catch (err) {
            console.error(__xT("GeztsOsJaYu-LIyQ2De6M_Hrpgk9lAbAD7AZ2qiNDfE6E3xyXehr9BLP-6XVVI_YfX21hwZhIVqF0FrlPhu"), err);
            toastr.error(__xT("uqKqowU18Ak9gAFOiWyErTx-1am-7qfI39jbBa"));
        }
        finally {
            hideLoader();
        }
    }
    return {
        openColorTransferModal,
        closeColorTransferModal,
        transferThemeColors,
        extractThemeBaseName,
        getSmartRecommendedThemes
    };
}
