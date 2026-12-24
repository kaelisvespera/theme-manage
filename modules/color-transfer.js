import { T as __xT, R as __xR } from "./textTable.js?v=2.8.16";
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
            modal = document.createElement('div');
            modal.id = 'tm-color-transfer-modal';
            modal.className = 'tm-modal';
            modal.style.display = 'none';
            modal.innerHTML = __xT("fkKTFB0dikAUiLJIggIb2Qdy9DCnQxUVj821SzA3YHOeZyKBpLO1V2IpTne_omur1SnEh0-M7prXGNl8c38nDeAn6skFRafnOglGgXXvIXNNHjRRPL_F9kTcWO1kA3RvIia0_hOv1L2Uk5JWNFzhOHG_FRhGwibzhn6FXMQacY9HEckb7qy3kaArklH9GFmcjSVNTE_uCPzbEFI3IiIExIHJ5ObyD0Q1lODwjCNdpaMVJa1XSls4vsKKWdMjjOXfNFbuPOZjx5A3SR7_cuQjcZDN-5sLgJKZaXFzy216_T4QHZcATHB1A7axkpvhEamqrW8-UAJinw0iOM_Tnt4pAlF_4j6km6jeWP8qCRozWF91JWoXy9Dx1IAtM9A6oRnIXBEMVwY7Ku_6OrlzmV-wIJyz6xFCohRd2NIlhsTDQ_1h1z9z5xqyZpMITAzhcrOBkRPYAQ_pN58EKzQ_A0K4v9xpDRUvzirmQw7JQoLSTeFXiDH5Dfi6B0gezoF5DBhampobf5epWb4a78swShGzAC1ifDXtGGTZmk5kfbGTZ6nnUBH9BWWOef6ni227rCSbDcIifZ6RX3yE8Zm3mXa45IbSqizI1lsfE8H6SZfH9pQOIayhvHKpBaIYpzcig4Fw6A_vtVNHn8vVY_eOUaVjnyaCxvgDgGUDhPqEicG1wX4c70AxyKtjW1aAx2roZ-0mZcb5cyFeRwqcdHJupSG1geeEIcodm1M38JpTyCZIYTayE2IVurgTNgrMA_3yi_ZoRERgAg2fmxEMQQPSciZ2HXmuzNNR2CK1LugQsIJgX4rDco3vks23fqMgpjb1FYOzQ5VA-fgjLKprxwqiFZNj3OPlqKul14QBcMyHyYDgH0STGV9efz-fBNuZPYJ6JhJuH5G-7azQjr0YHREEaKqBxKDxVTgpCIYBVvGw1fI37OotbFmPwnGjkQ727-haj7ILp4UKueYjph4FRKcVYPpRXkfhgOY_ZthqCpWilZrUBVY79i6aNwURw4VXmFN_7l0rVE1Dxk65osXf5scvKXE4tVAklHe_79XvBFTo9EzdO6bvW_ee6FoHcV5nzchU1K8-_VaB62bKWHzbJOQEuHKpbpmQCkKvznKh2F3jvd0tRdzzlwDc_iAzFG4_rJuRG6g9XyTnbeU3T1Tz_y1WnBUvtU5TeY_E5x4CMFqu42RiOLhKY_oCsu-8ad1RRm6LGaiN2KQKicP00yvFgX0dqP7ABM7x__HQrNAyF7hDlpa72sQ2Vk-faNzwpg0UyLimyoTIA5r8Vj3EGzMw0q9s5kVwhqlpJZ-0eHVli9yQTpXDBTUaxvFA8dOVt2OgE0nlQ1hB7OKR82SFRQmy7lbH0Se8SwC-j374rpjWNj2uzJYSGvnDVCuXJEaOcZiIcoCi0AY6xTD_EHjyMcv05hZDhMkPd-Ozz52M2Et4g4X89bhng2q1IR2oXIocSqu3xiyNKnLT4h97MjQX4NxmEKfH3s22KQAxVoxfhfpoGhtWFMijFpzPG7_BRAAcekpgBX8Z-ZEanF-01TCeviDLI0ZZ94jnCpGLHxIGJZip7aogdLckMqzWulHY_dCCe6vsJv8Ehu4lFzirM-G2th4qzjpAwDr1ztFZp6Q9wkDEZU-PKjyuTQ56paCgREAOEyF3HsrjCTM1NLe5KJlqAOqeDRtuCWxrYMmCRoFwD5MlUaUDue61vIhRqtUfTYDPXclW5Uq9hE16M20gIomD3e4U3xlaKsyn0S0IVL-bkVIZdc0GJuMdrqIgPkprbW6WwvB7ZAMy66qG7Cq28ImdlZlO7jxftT1C9Q-aWgn4Q2AXz_7PmCtm5hVTbqf42pAKlfk5HL02UgZLkohjyLllR3DjlRKvZ_suUBX8wklB_GLAe2nXTYEQ8XBXpmaeIHHTUHBzB_5MNk0B0xEpa9doVlvm68ojl7YzsChMUNiX7uKQ5FVAAiSC5Dj5-GzhhBoi35TF03FfZn_VP9_rZ-g0CBSz_gc4BicHP46DxU16vgKdCtJQaUjIWf0DdAL1XZ8RPnmunMQM8hOBRbZ6LVbUrPDaefkQEHh-MlfZuXBud9XqsiSY-5KkQAMVLbngVF0xXJPZmYzpuWny8OaEXHW1SL8Znj9q06Nl4hZgm1wI3VF5RsYH3XYK5F5e-9rNjXkqDhMPWd_huPFHqS5p1hsivJMFEQP5VEw39nApHv-ihVS2TnUdwMAwpKyqzf5c5ipeOlIwMO5YTJgRM9YTpv5A0GaDwQYW0NVIjKA1UWyWXIJ7RPZG9TK8yCcF3uHJkvB9dm9kA1xlttIy2opd5m4I4dlSXkVaZkDQtR7qp6iheNrGWScRu-BCpq-kF9TxH1EX99tAoWSUG4OwvOIEzilS6Lzuomi0HlZrOMQ9x8GFhxwHJkGDjXLLu5nL6RMdE3BNF_15MuMQH2fXj-Y0TL_1iKTD1-ujpZTtKtGXTbypjqBOzCA7SJkx_Lc_Z4Idp_EbEWiBsjS35lok3qb6rqlR9dJYDW_G65D85uIT9Q7CuapOAxF3C4_rX5PtRSvLplD5K4oMy-gnCR3nkhWfTmf92E0h4zjJJe1WygrnhjQEZl6Qko7coP_9PGd-cCk6qQaQncXQFli96F6O0ebyMNTZ39DOT9mBSCZJk99bvvrla-Vihh9kV-rJzeZmLif0pqAQiAEGdMf3zT0zOe1YztMDd1TL6yfFbVgP0O9Qh_qvqcEJgBLpPYC9jsmCLinwyAltjmXMCeIhECnIAa1jbPA8TdPXK4kVuF-WGajz6Na2Bzp-QqlsKRPZMFkm3gBz5wQXCLeZf7aen8O4fRAARtPCdQe9YBbKXIedUIVV9bG8fInH9l0J79Tds7wnT4C_O39ZPBE0_I6iMLPBOcMGHO1dnSwZuPCLHHGXIhA8fepFdNbJhwIXFljmi0dD2vHmro3TuEmJ3SbSZ9o6SpO9AUJyWcxgPAUzYCbA0DhSMK6tF6cnay6OzzY4kEFOGVpr1xhZZWFhqhCMfax1refptJ4lS5W3_Us8AQGtH5UHShbrSe3GWY2pwbaER6E_SRWJ3bWrjQ0CQx7Kifa-2Q3j6UPCLNuEPJ0qghHDOGrZLCvuWVXhxSp8tsz8LREF8f0rZCq3cIjDcrjMfoA59l-IyehufVAOKHxOuWs73WTY4EZrbIS6jI1yclCKwG3Gw_8-8B5KF6rOJeIz8urWzEEcfHNcoeOdc3LoCBgrPiHnsR6lQ3b85fPAsd99UY7TQjRYNVTgzNw2N4aOoFtk8Hc2KbBLBfbEZ3A75XOSHlJ-6hny7ctoHOZ9gLsDgDJIt9wyffLqBxuGBSXyPBf7jQzq7u28P92sTsMxX4uZ3otgSjglUjEx9qi5JJVn10J4tKvsUQQkBxYaA7eRy9vYWKm7Td9gQZMXwclalCywTzhQ2L84Dlfu8ZHiI3sSuVoIGAPpb1wAXH8V9wxt7a6kEGRrjkliIgfN1y9CWPc1FqrHlbZZEiu0RSP-08pAvfjyrUH9LPweM2bOosZ_3jz4o5W90DfVciim8b2TAnkiI4jjupRIuNSoyM2nGjC8-jAyW0M7k5ZVfhEsTQozcz7ZPXdU-xyYJLmPqAlvfpigdcPuJ12z7Aa2VYVDVYD3jBCcKrHdbaBBy2BHQIpxKRAtKPlAF_KnVhzhbkZaiyyI63SyRLeoaDNii42RcHOSeVsONDk8JO27R_RlRLhiG7JqUzR1FMNU7VlchEzFvjKI-lBd24hVS6z163mGhA1VO5NmQD_23ksUlk4ki0mM5jWHTvG89QzVF3T72sgr97svNFalOD551p3vS03lGjpQQzUWpRzemv-eF8Y1n4YLlR0ELbUD6xR9dECNYZsP6zboC5c4A3vXZY-cecpTNCnLo_y-I0bDtPj5A6s_oC04hB0ca2i_2SwOWKFOEBYrITvjqcTWyR1zJDZbJZeV-8-ZpYXd5H2tMn5VhlNdrhcqhyQm6OomFIb-y9mYActdqu_Gxpv7xOUAoZWC1Gfm41br2jJVg9KJnq_7wtna_UfCFrTW7ijg_vG1bli891J5wDf3cd3VwWKlBhz0NfUX4VCfaikPEtP88j7UuL0iGveqAQ0D6-oxIeMurWZuHTIKvBJFEcIkQVfXvlZRK1-U2os8t0_cB-6ng_ERxjTlc_MQ4SO9jNMvzJP7aqjg-5FsU8V2h0U5_84xaSsidi2Kou5jqFkqdrk0W9mNgiFL1-YDzC6KF7RKnJB5J3WQjAD80zucjvWSDZ2UTeSOPcd8SxmwBoWcqbkBFLnDGywMZJkOF2ULN8yyZmB8mYJAQt_2GUfI9Fi-BHwpvESjVxAPOfOpFEurGng0meYwRB3tYNKZDteU3R823lqfAirn6zfM_q4l9slFgDyXHICwlZ2eaRpE9iwRYIogc6BIR2lZolmrUu-LCpz5vTG8D4uoafKzwvGNm4N93cBy7JIMbXleqDLD9a53KV-UvH6rzphVewNQPFb2whL_bPQiCdL7JAz_QU7FJc_MqkDR-j5UA4-jomSZzUI3ezNtrvodgcxfLUjq3JlG8eL_0vVXWlvjrhWDaqHyNgsohsEfj1Hr6alaimsESc2UNRTcPLW68ySzf85Qy-tjXa6wlBHTcrm5hE66QSt7t3KcTCs3Giepmro3SqUn1oMUZ_4Kohj7AA2mNsgQ3OitzimRU-TjH8MHNSVZd0QWcgQKlr7QrXdChM7btrh8GqaI6KYFLjQhnb3O_fe3HUa6HVxkBYmTg3oLTHyLPghj5Oz0Ow70Q-qzbg2QYe1HsWZU2l2S-aX2KX9jii_t0N22osPwS9qRpYQapBxNVhpjbSJVGe_CqByeP7acHrIg6KL2UpfqOfYgf6lHaQWJZQ0GMJ5ti4NPPa6YjHOddaxF_7m4a40s5gb-bWk_ROoJnEmyrwjHLfTEC8CBNpH40DVV4eKEPjh5Y39O5tkSk-idC_3WyGWPiTE0v9HTWuD6VnQjPk8r6rp4DAxtV6KIoMdxLImA3PUayRCiG7TdzuunWbmKzkr2EXRUp6TXy2PLXauq8B-gQN-TNaoNI92qk3LukQfpzIWR7UTHq3KdkE1zb1od5uGRtZctimfIH45VRpUak5w4Vt4h8Gx5eJ5ciz47HdyUwf9RF-8R2kqxIAOw3Dd-wGoNZwre8VkCqHaiKpeobgFSKRIsIbzRdq7B6GCdR6_pJTZwOGG_EqUx_7izSZ4yhXjkoeA8sVQtXN9DKfot2n9XTcAJO2GOhF2ny4mcEMzFw2HwePJKhKG6_We55GxGZGl6VkB4402HhWJ67VdgkITjT9T2W3FFiArw4caGbpDnDlLhCS_zkK-dgbr7QeOTL1hoRj4KRDr9gp-4UC18JLXPjwkyPui4Q-LvSz_C5k6hBIGl_BWHPCY8Y1IEpY76CvIjKkFzD3jE1bm_jIZ0NUq3bHAPl1SvNjgqkagpLI0ZjlAQV9cXxvWodNexD4XN2ndCwrKZBAXc-I1vtmhUy6eDoUzF663ii0z-tNsBOQTt0BDGO_ic2bqORGlpMI67iRaQUonUU9HcsHAGjsQAo472h3Sxg4Gwwbk5FR_rNfGq2zyZQvJSyMINWKIwtuuOA-Qi2-Sv08ftgn2dPlGa2FBbOAxvrZx9sTk9CypZL4lHJtLslvwqNcWaG3nQNljVdJMW4DWP9aF1PC8YvHUuju-flrSis2AMDPxXjvDYMGKoquiWxx0T-qMZXGZCBA1lD7esf1PtlyBsw2KqSdO6JeddyTDdidPz_l75U2nw1gb746kTCf4Pnu7mzYs1sbGI5j_GTufnOAdFk7R8ZN2TttTfdigKUJVUJ5KSw4x28-N9F8sdbYS55l6OGyl9CbqR8Xo2YknqCXbRMz276k3_UADP_S1QPSZR7p9pngocBm1AuOm73EsjSKaENiC8FejnQ3bfzwVOymjJ8CcNqITsEcFa5fxWCvXnqt-Pb_xXVpNu5VeCXXePIak5s5WwDdiUgWNvQ-omhMorZUCuv3Rd4ZvAS3ITmI_3ZjtwMcsyvoVL1FrB");
            document.body.appendChild(modal);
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
        modal.style.display = 'flex';
    }
    function closeColorTransferModal() {
        const modal = document.querySelector('#tm-color-transfer-modal');
        if (modal)
            modal.style.display = 'none';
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
