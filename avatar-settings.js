import { T as __xT } from "./modules/textTable.js?v=2.9.3";
import { bindDialog } from "./modules/theme-tools.js?v=2.9.3";
(function () {
    const ADJUSTMENTS_KEY = 'themeManager_avatarAdjustments';
    let _cachedAdjustments = null;
    function getAdjustments() {
        if (_cachedAdjustments)
            return _cachedAdjustments;
        try {
            const data = JSON.parse(localStorage.getItem(ADJUSTMENTS_KEY));
            _cachedAdjustments = data && typeof data === 'object' && !Array.isArray(data) ? data : {};
        }
        catch (e) {
            _cachedAdjustments = {};
        }
        return _cachedAdjustments;
    }
    function setAdjustments(adj) {
        localStorage.setItem(ADJUSTMENTS_KEY, JSON.stringify(adj));
        _cachedAdjustments = adj;
        userOverrides.clear();
    }
    const FRAMES_KEY = 'themeManager_customFrames';
    const BINDINGS_KEY = 'themeManager_characterThemeBindings';
    const TAGS_KEY = 'themeManager_themeTags';
    const DISABLE_ZOOM_KEY = 'themeManager_disableAvatarZoom';
    const GEOMETRY_KEY = 'themeManager_avatarPanelGeometry';
    let currentTargetType = 'char';
    let currentAvatarFile = '';
    let originalAvatarUrl = '';
    let cropperInstance = null;
    let isZoomDisabled = localStorage.getItem(DISABLE_ZOOM_KEY) === 'true';
    let avatarTriggerMethod = localStorage.getItem('themeManager_avatarTriggerMethod') || 'all';
    const PREVIEW_VISIBLE_KEY = 'themeManager_avatarPreviewVisible';
    let isPreviewVisible = localStorage.getItem(PREVIEW_VISIBLE_KEY) === 'true';
    let isHdEnabled = localStorage.getItem('themeManager_enableAvatarHD') !== 'false';
    function getSolidTavernColor() {
        const dummy = document.createElement('div');
        dummy.style.display = 'none';
        dummy.style.color = 'var(--SmartThemeBlurTintColor, rgba(30, 30, 30, 0.95))';
        document.body.appendChild(dummy);
        const computed = window.getComputedStyle(dummy).color;
        document.body.removeChild(dummy);
        if (computed) {
            const match = computed.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
            if (match) {
                return `rgb(${match[1]}, ${match[2]}, ${match[3]})`;
            }
        }
        return 'rgb(30, 30, 30)';
    }
    function applyPanelColorScheme(panel, scheme) {
        if (!panel)
            return;
        panel.style.removeProperty('background-color');
        panel.style.removeProperty('color');
        panel.style.removeProperty('border-color');
        panel.classList.remove('tm-scheme-morandi-beige', 'tm-scheme-morandi-dark');
        if (scheme === 'morandi-beige') {
            panel.style.backgroundColor = '#ece4d8';
            panel.style.color = '#4a3f35';
            panel.classList.add('tm-scheme-morandi-beige');
        }
        else if (scheme === 'morandi-dark') {
            panel.style.backgroundColor = '#3a3d42';
            panel.style.color = '#c8cdd4';
            panel.classList.add('tm-scheme-morandi-dark');
        }
        else {
            panel.style.backgroundColor = getSolidTavernColor();
        }
    }
    function savePanelGeometry(panel) {
        const geom = {
            width: panel.style.width,
            height: panel.style.height,
            left: panel.style.left,
            top: panel.style.top
        };
        localStorage.setItem(GEOMETRY_KEY, JSON.stringify(geom));
        console.log('[Theme Manager Avatar] Saved panel geometry:', geom);
    }
    function getAvatarFilename(src) {
        if (!src)
            return '';
        try {
            const url = new URL(src, window.location.href);
            const pathname = decodeURIComponent(url.pathname);
            const parts = pathname.split('/');
            return parts[parts.length - 1];
        }
        catch (e) {
            return '';
        }
    }
    function getActiveCharacterName() {
        try {
            const context = SillyTavern.getContext();
            const characters = context.characters || [];
            const characterId = context.characterId;
            const activeChar = characters[characterId];
            return activeChar ? activeChar.name : '';
        }
        catch (e) {
            return '';
        }
    }
    function updateActiveCharacterAttr() {
        const name = getActiveCharacterName();
        if (name) {
            document.body.setAttribute('data-active-char', name);
        }
        else {
            document.body.removeAttribute('data-active-char');
        }
    }
    const userOverrides = new Map();
    const appliedAvatars = new WeakMap();
    const avatarSelector = '.mesAvatarWrapper img, .avatar img, .user_avatar img, .mes_avatar img, .mes-avatar img, .profile_avatar img, img.avatar, img.avatarimg';
    const imageDecodeCache = new Map();
    function preloadAndDecodeImage(url) {
        if (!url || imageDecodeCache.has(url))
            return;
        const img = new Image();
        imageDecodeCache.set(url, img);
        if (imageDecodeCache.size > 12)
            imageDecodeCache.delete(imageDecodeCache.keys().next().value);
        img.src = url;
        img.decode?.().catch(() => { });
    }
    function findAvatarImgInMessage(messageEl) {
        const img = messageEl?.querySelector(avatarSelector);
        return img && !img.closest('.mes_text, .mes_reasoning, .mes_buttons, .extraMesButtons, .gallery-item') ? img : null;
    }
    function restoreAvatar(img) {
        const previous = appliedAvatars.get(img);
        if (!previous)
            return;
        if (img.src === previous.applied) {
            if (previous.original === null)
                img.removeAttribute('src');
            else
                img.setAttribute('src', previous.original);
        }
        appliedAvatars.delete(img);
        delete img.dataset.tmApplied;
    }
    function userOverrideFor(active, adjustments) {
        const persona = window.SillyTavern?.getContext?.()?.userAvatar || (typeof user_avatar !== 'undefined' ? user_avatar : '');
        const key = JSON.stringify([active, persona]);
        if (userOverrides.has(key))
            return userOverrides.get(key);
        const urlFor = prefix => {
            const id = persona ? prefix + persona : Object.keys(adjustments).find(k => k.startsWith(prefix) && adjustments[k]?.overrideUrl);
            return adjustments[id]?.overrideUrl;
        };
        const url = (active && urlFor('user_char_' + active + '_')) || urlFor('user_global_') || '';
        if (userOverrides.size > 24)
            userOverrides.clear();
        userOverrides.set(key, url);
        return url;
    }
    function tagMessageElementsWithCharName(messageEl) {
        if (!helperEnabled || !messageEl)
            return;
        const isUser = messageEl.getAttribute('is_user') === 'true';
        const nameSpan = messageEl.querySelector('.name_text');
        let name = '';
        if (nameSpan) {
            name = nameSpan.textContent.trim();
            if (name && messageEl.dataset.chName !== name) {
                messageEl.setAttribute('data-ch-name', name);
            }
        }
        const img = findAvatarImgInMessage(messageEl);
        if (!img)
            return;
        const adjustments = getAdjustments();
        let overrideUrl = '';
        if (isUser) {
            overrideUrl = userOverrideFor(getActiveCharacterName(), adjustments);
        }
        else {
            const charName = name || messageEl.getAttribute('data-ch-name') || messageEl.getAttribute('ch_name') || getActiveCharacterName();
            if (charName) {
                const charKey = `char_${charName}`;
                if (adjustments[charKey]?.overrideUrl) {
                    overrideUrl = adjustments[charKey].overrideUrl;
                }
            }
        }
        if (!overrideUrl)
            return restoreAvatar(img);
        const resolved = resolveImageUrl(overrideUrl);
        if (!resolved && overrideUrl.startsWith('db://')) {
            if (dbInstance)
                loadBlobUrl(overrideUrl.slice(5)).then(url => {
                    if (url && helperEnabled && messageEl.isConnected)
                        tagMessageElementsWithCharName(messageEl);
                });
            return;
        }
        if (!resolved)
            return;
        let target;
        try {
            target = new URL(resolved, document.baseURI).href;
        }
        catch {
            return;
        }
        if (img.src === target)
            return;
        const previous = appliedAvatars.get(img);
        const original = previous && img.src === previous.applied ? previous.original : img.getAttribute('src');
        appliedAvatars.set(img, { original, applied: target });
        img.dataset.tmApplied = 'true';
        img.src = target;
    }
    function tagAllMessages() {
        if (!helperEnabled)
            return;
        document.querySelectorAll('#chat .mes').forEach(tagMessageElementsWithCharName);
    }
    function refreshAvatar(type, key) {
        const selector = type === 'user' ? '#chat .mes[is_user="true"]'
            : '#chat .mes[data-ch-name="' + CSS.escape(key.slice(5)) + '"], #chat .mes[ch_name="' + CSS.escape(key.slice(5)) + '"]';
        document.querySelectorAll(selector).forEach(tagMessageElementsWithCharName);
    }
    function getAdjustmentKey(type, file) {
        const charName = getActiveCharacterName();
        if (type === 'char') {
            if (charName) {
                return `char_${charName}`;
            }
            return `char_${file}`;
        }
        if (charName) {
            return `user_char_${charName}_${file}`;
        }
        return `user_global_${file}`;
    }
    function adjustPreviewVisibility(panel) {
        const previewContainer = panel.querySelector('.avatar-adv-preview-container');
        if (!previewContainer)
            return;
        const activeTabBtn = panel.querySelector('.avatar-adv-tab-btn.active');
        const activeTab = activeTabBtn ? activeTabBtn.dataset.tab : 'adjust';
        let activeSubtab = 'apply';
        if (activeTab === 'frame') {
            const btnStore = panel.querySelector('#btn-subtab-store');
            if (btnStore && btnStore.classList.contains('active')) {
                activeSubtab = 'store';
            }
        }
        if (activeTab === 'bind' || (activeTab === 'frame' && activeSubtab === 'store')) {
            previewContainer.style.display = 'none';
        }
        else {
            previewContainer.style.display = isPreviewVisible ? 'flex' : 'none';
        }
    }
    function initStyles() {
        if (document.getElementById('avatar-adv-base-css'))
            return;
        const style = document.createElement('style');
        style.id = 'avatar-adv-base-css';
        style.textContent = __xT("PWO-P7ETXiusTKOuP72zQw1r8htCCT6JMQnA3tYHOPc0DxVwZI8YdFpMAU5I6ke2sn6VC3EDiztsSNyMytRmMF7xdVIBtZbQvg8CDUyLReO2RXjmayF5uGF98cUbWTNcm0e_DK__rq84UfI-QKbhkHyFDRBorusQwBVKGtTay46CImCOYOADubGMzg2PBHBQqZC5wEoydhAEOk9dcXjLlLXup1PFP7EmeAbaLkNt1E7RmY_6-ubPxvN81Q85ZyBQYRoCZBvnBOEHsErMB65O4g7ZlxeVpUq8OUShx2WG18-5ucqaZBA0Ykrg22j70dLXqI5s0Iwm7Ok5nXNSXLwATmjkQc4Lqan-2-u-T5OluHzh7IJod0sf5h6Ma_m3rm6wrUIxTpkHZaztK1vUTtdnxLMhJeKWOl9gdiV0em3xFApYOAlEEEdQhRFN8nhHeqI0sF5IvypP0JVsUa2uCUEVdfns6B2fIwzxpjpU3ngiLThSVY_e2uDnRAcg0ynTRSQaAdKhp9W-_8MBQVD0EL_vE9Lw4fq9psuLMgIwCm9PAebATzzOi-z7W7TeUSKJM_--RXt5OQh7Ka9uQ3y2eMyzE0Krat9JKlq9NUOdrQ8tfcvNbajl22H0a4xikVqDa052EoJdW6pn5O_Gb3eHFJSygKCWzhwlI8-QkF-ZYCbfslg98-JVQR3RE36vofJLLGavMxcbC3cayPhxE2h-V9DgXjk5Pbi7kMiTEAP1Sxh2vLQCM3J_ZcbhAuhZ9HUyl0MaXHZBnzdyvZQILhxA_lSVSELskukZ04KaCF3Kw6tZlC3EQkDhAV3-3mz1rR9EfAj4rzoy4J8P2bfuxVN2rR6xm5Ig8j2YHHIk1ePuIXQZZCRqDV9GpJhSgVXZAFYOgs6BoyLroX7tsQFuKIOaKJeRlRO5E3AZ9R52Kcn9GSmo4vwXrUV6CQocSsAqfKmoibiosGbs_LMetvEISd3TGq8Eb7M1WGtuO4fVp2wKiWwiIAPcv8ZrSSB7Sg5PlzPPnNlwwY9PxbWdI42iJPFixAC806V_b22j8TLe2U8IS6mRUdbqTkTXIV5Q6snJX6-JgpVHiKEtmE6mZF_QB7X1uneubjP9ATk_OJfS8lgbB2AbF6U6mOS8iUiIsxXpBhoPAhM4uhwz3XO7x7QHVRbB1-uI0vks-0YX90iYUAYSMKMGoN3I5Nj9j9xGF9PQQ99cgBq03OJ7WZ3y9IkbLqLHM1CzPHkHMX1_PBAzAmORXQKto0IsM_nf3SIi5x-W246lo980eRpb8hRUkDhGwtOHUU0Pp9PLzLW1GM7dttqnnwU9jLwGpETSo09Jk5TEon86wNjdOQH6fnplpPT2bEyWejP4a0dDEsEMwAmCbiRBTlNT3mktEVCMcgFWMZP05J15QDXOIgkBdw9ScRJoaG5brNlQHdkOTSHo9IkrVpYxr7mdnnQ7xUN9sHgV6AQ5n5XQG5DKa6E7bLKMM4PU7o5gERkITdoVHXTTTPwCWeXc6ilPsIoG7HB-18EeT_v-t0AeCr_7sxWmOCXPsYjxxSxbfUyBSlzzrcoleVcPTDmaDHma37ALe2BsjJRmZeAY07ff3Ch0U5dOUg4zOIu-n5Ot2SMNFoNnl5edNP69zus1etaPvVsNisUpTv8mBGiw2ZUgo1kmq0wgvN9Gw8YhvOdLunLZ36RA8Gfg8zNgMaGdfNNrgvlAxkH7H72tq3gMZYjYNmPWtl6FMJJsGFrapzSiQvphce9BkIVYylYL-ULEmg9hYKZwdCTh1D-h8i0sxdyd2PvRvQgC5R9bvaeVoo-qvlnQ3d_Jjzbn4swapUQrZLJBMwNyqIdPqmTFjU1sJ5EEhg-dn59n5numm9NNmHqFIyCPqcbhsX7dEz6hwY3GTQsL5GtNruvMidpnC-239BG0OIp22q9Qfc6YuVUaqaPhv0wuQ-5on_MUBZKdnVTNqvrsPMiGe1q8PptdU-RKXoq4dF8WTeFHkviKpYpe-2Qpbv3YPHJJp3elXaxe6Yzy9P7qohbkQbFb18Uz2NU2H-zzkiV6GXLelzwOjbe38I_CmdjFlbOw_hFrl3BMyg0SKCzfyE_BBIqIzQn6eUESfzoMRoz2uWOE-kOgN2v96jOxo5OUxbQHJXSh4Hpx_S3mUgsw1hO4cqXt9L3Q6KygfmhmhOFA6bcFfCHDTBQPd1x8Jct9zG24I0Nj9HnDGtG-EepaOh_GF4X20kojXXTfcdE75jSK0Qg6LXR2fnq8XRDQnHahRHEXJizaGMfXQFAvdx6_F4bUpu_JTrrBjUG3WniYL3C9oBRQ26U4kP5wxvKkjBAbbXKZFNwWtWDXjL7Zxl9HIjiKxm5kGst4cvaExKkT_SD_sAa-YDSN5bFm6Js2yfBQVJUaD9yzheHE_U2QLbzmYJjravFdzMHhUtel3oTmIl3_8z0lw4yqIE0KCREuOElTf2llXypiNEbfIGzwZl2_R4YyE_NpcDRbXWuzqexyf6TYNTBObMefUYqqOLcGPz_s47JLYT-w8txb1YuwnY1PePYXqPwaAwBOOoGqq0bcG0zR9N-HTwc5ZzZvFiGMZoevpQw3eFnn5tkJw118PZPJaOINWlS8qmAf3UWo8HY-wzP8Qqwp5CS5KcI8BBSdpN_kh_DlmL4cxlzZN_gGh-gvIWWg52VgJyngYkxfa4M-56WbiC_S7thfz8m-59CXUhFwym5m8WG7p0yIPRVkOC-6QnQ3hVBIkQk5-AVZ1FGLe01TcBJp1QQLR4yurP7AxjOayq0y949nyTBbuWoS8tsCNimycuyB2bPubiM_am0umtUQaFvfrlZiscZQOPTjPlUeGDOmvEloUZC3VXLsR75bEX_cdXQK8srsW-i0_0Hngx3p8Lhes0oL_-DntG1YUJ3tWNNoSJLIW1a3CguSlZzGP6QgHKdG4bifarAadkov7tZ1yq7TkdFq758YPV6-hKx6ag5ksh7uk1wZOnSMVjIkNj6Ag2otLhZ4kFj0Q5ZyTW0Wz3c7Ua043iEGJkCo4TJVQx235flV3rrFdKegLU6bebT4svesytFBSUjTGER0o7D6E20on7x3kFmj_Ds8pO6PknAa1JA3s9DZHRayJ4FWkaGhbM8YagpWk7iTKURnIVmJ_IlZKHmsMwvtE8ozzT9ex_6x0aYSdKaFmYEDhD9kgCtf_9yZRtwlP58sFbcUVdr3qzdkhmx2PHbrB9SFkGZuw8Jjf52S5-aCGnQLEBk3lBS0DbBjFJ6SPGxfkbJ25kjqAiLen3CbQZPSatAsMWUOpWZiLNCT4IqJxC6DiYA6aKCy3UVLh4Qcpi0G-9q9JP0XzU4S9i3L68AHXh2cA7w_7PM2-H43bnLDVrbwO4I7PeacAPm82PA4Ikz409-vrUP7wWS6Vww5TcvOlPXdcAZKCvuNi3R-MylD0W-3iaG69ofLhyDq0dXf_LnDhvduaopObadhd5228EfxaFh1U6cJogbR2DBQlhJ8SikA9yMII2ycTxJe7nIf5FNjFvbYiRQfUCEEFmBWJyz29zFJXCNimC_ZEHtCvsPy2IH1tWU9gZfc4kzdEvdVO4xba4q9vv8Pox7S2uqCYiVlxlV0G0R6jb3_pym9XAfYckZot878H9Nux5NGNveoPATdo3EjsgH0vWBo8CqgoQFPT9jA7t9YTddbpW_KdJ7t_PhCFQDmW1XRA47Y24ZNJTnwyoflN_Bh7_RD54Qup1fjpb5bxViVZ6mNupFAYTHVwQlr4LzRoON6wqg6P62LkM2i5v80UN2LrbGMdr4YFoFtesxdyIe_KYlwSlYiob1mE6Q7rfARtMhQokcMqpfZtyIl3Rv4IpbXI7ZTAn6ys2PeN-v9voixuGzbPZYmWCin83_eNeUdz0Mac4XjKN-Nzld54RqcFUZU2fugH_L62C6pESIVxJArrLyBsbEBAfSEtP4J4UVdhdg1MP-yz85TjGT6owXOZU2f8wK9cDUkHJ1IVXctBAU1mpdAsyNmGkd2x6WAW-gpXWtnkEWXeT6cnEgVKezo3hXnyVE6_F8fA6qYNEkEC6mHZNm-HOk4Njqr9JJGeMcrJSHpszcSgxtns40P0MJN96FE0Z5bKBUAA_YiLF1IYkk5AwxzbjUgO9A94gjmWAOsSI8NGA-cCoWeWY2tXs48OvyqnewTLlqY7Ftz3BZK13mjtEKYDB5Wav-LEB4HYSySSIfBGbnv8EpUNF6XXTm2pJQQn_LAqyv2sADZEqlijDnusIYDsnBieGLsh5A-htg83_o-ElNrd_N50pnhewDa-G8Gh8JU5Tt_lmtou7IoyOgTcOV9alY1xeXd7UH0zFDVwwVK_LJHNKy0aWg4WJEgeaVQ1fdCRnEWBJnItRCfitDUlzjoBu91USplNfrGx8ocpqs_5x6wZ9RkvQhKQ-HbP76dn1nQzZ6cP12Yqn57puHHOh3Y_pqFXZUdMsRcjS1qCruZL-NEqO7WV2do5-1F0VujTNYQtSrPig-RtPlkSDCe_KOD4dGDTm9wUJ_-g0M9xiGmzuy9yfPK6qZF3Mnnu_JzUhWvFB8qCAMwNcGUj_hMTPZrJSKYk7-J3qRJQYZ710MLKwndYjFksxm9O8chgqkHYfVXw0YLRV7v23rBcQ5iBsA7NHRcrueC0fadg7EoxA5WOOS0UOvwArvY8z-htYXejuC3bVAAJ9XvdIHAJTKY8IniLPEJNjNz2t0RBSl7VCK6xEYLiZgC2mOmVsyRabrORUYXGtBld1qAOY7i7CZKLOycbH-R0onTzrxc_xoqCZSSBDro1YYMaZA-cK3WMr6l8wLBrSm-bo1sa2qNjm6GQmeodxz0XfHrz6menKejSYNhnXTEuR5lp5DcqDpX959unhP6UFgDHOhUOSWXgKwtbEAeRsU3eHFApuNuSMcTDeHAf7KYeiCU87nlV7lQPJ2FJtAdrP-UwJmFCSbx2pTDMuwouyNKoVaMEgcc_kGJGoRBuniA9hoXNBGut9wxV5j-4VHzRURWUI9ebdVIT0rRiYsElfrbtSpnZ41P6VXHiyPWjiwTq1lMTo_EUShzrrm9PttTu_HXl3N4Snaa--ZUbBHAKxyALH4HzpR0OoVIvyNadTCqjRg-J1pzX8DorzSc6VRrckOMctoc0z7JxXFeKNjosHAiYB-j6SgfNjPbsL1NvMTiWVGUicx4MTZn8UZzvFeqTuChUm7mNdJBBqXIlLlWVRc1iH9UnRRNa_LWFpSAZgMbnLBa9ZSXtBoMbU1MUqNTScGZjxuicg5coFICLPxn51P7gRH6PyNqqDxwo6nkI_9ikSPO2CgyKqrUEDIk-vZ7NSNxB3BeypiYki64PqiBqpvoLQRaMVRYGLRfbXfps246TkP9xZuMUfHGXKHWvVh0VrznebNuSFwt1v9mjKNoTniykvVxaOqyPE3alIoAIM-Vp60REaoAuChAjzd0qo2DAN5wKOdGLsu_4Ws6YQ2qMjdWs9Cg_ItwOQOFM9MGV1Po_wuMccNHJCkNx3ZYV3BaM0nZhsaOmfLXJyVTqWVRUpMbjcRRtqJ906OoyDx_X6xCyLN5cR0BLyKBWucmmFdIjXFsDDbNAn41C9atwXg6op-q1H0XMEggt--ZJW3pFcFBhsMHMPDrtZN3e3ght1DD34KqN_L5dPmIm_7whRm6EW3g3_fnzwWEjGl2bvsHyCMS73mji012SpJUMOVSjj3nIbU09W_j2358NefnimfhpJre8UwbtVog0UjFFW7uqZGXUBlXWWkPG2MiMlErfRbzV27_0JyWe7EHmtqnUX-4yhiXcs59J5heg9-ZI50J2z0jioJ4hrD3uY7DiJlEuZfgS6Pgdd9j0C6oDwj5vY3S8gZYq9kJbsmMMy3DkO96b8JcaPMeJLyx9thRuvozCHjvoh29xWfJcFfhZ4RhwElb0YKSjrFyUuJck5Y6A91_grbsKGeb0qy6waSD9cxPuzDSPfydR-xuTrKhY4eNb9rh0L82TPP5ZfVYcPikSjB7JqjvN5WPdWTh5-KR2Ef4nffBBSGm2e9qiw7ChfBvAoiSVIrx6B0_7sNsyliWVmxl67J073ckFQp25wFGsMl-UoQ61Wm9dakW9VF_c-8TMEMpS7uluV6ZM2R0VYfaKGuZkciLU1mewyidBCaIuYxZV1pJf4z3j36tL9ZzApyg3dRt00Zu7-rW6K2XRe5LDY-L70raZexMVeccDXagR1au2Ry5JnSC7aZEzNUdiIW_k19a6rZZQ7yhaA2VEq0_kQ9GyixBmgy-uRARQJWYObGK6ZEGCliXfyuDE9gqbUjKVzpMgiYLl6pAg0ZUCwe3iVepd0q6_wXZUw-FtH-j_MTpYj6faDaWElTWukcjvfa8vDrtNBzX5pC5XneiBcWrk84EmNXVijjhqj0eIgs06pPfdLJibs2AW4tXNe13sN7b8WI8ZKPJf3-PQIFN3stB-er2pOrftPWVCHht_65FbhKEKevqB6_kKwoSvaykPcOYUnCaa3fY98I1KQ83QCsRzl72udTjSLmzkkNproOm3fVq_ppo2BdIpRLQlTTOuvHvoHoNOvWxHwhAJ5-xBXihPdVU-i-iwNjcxsYKj1zckQcc8fOBs0x04yLcu3WMhOaKI9D7IzjE0CpZwfzH8HdG_ZMV6nqDSG0Pwvd_kOCnHF-OsQGIDY8sdQETuhjqSs5x2rFuvgsNw-N4AA31S8vOnEvIZXfaucUTPMLB9S-xOKIMrHh3Bo2pzjVbfkd-hK_CkOWqF6ApjHvqX7UTP4_W6VstPySlz2tTr7c_k6dPOWTKQ4E_e8ss6Yc-CBMqi5-AopnFE5iveiri5-HK2NYOzwvzFshM5LD02PU_q8RuJUS1FH-1rvv7t2xHuJmhHfvuufj56dChAvvnhbymHeq99Z04H5H1wjz-Y8HZE9LA7B-tdzdU0kZg3Neh3mq0JPgvMAf5m8iTIriIkg38q88DynbH5AskCuieg2CWsEFOh2qBbnydYduJc2ibEaNOxLmM2gFr28VYCr217LIMkzqcddyW5eVhuDxNLAygHwV1R3vmEPzyi-l6KN0Hx-31GVJbtYxKBv_-R1nMw-IKEhLN7ebolvVnD-5J056E4g88ILcmQWkRpxrUW9wu3K_zlWilKIUDItnfPA61I69VSnntY4gsjzEHJlI3AKPburAwmDWo3_1AvBY48sD_SyjkQZUboOYRVepOife37IvoNpSw2DTTvwwPyR1U68POimXu9OwjUAefdDbqp02A3BqQDRwIwDUPKXq1UsIJz0wNHKNuIlRtVMrglPg24PHfnWlNzlcZUEkon88hCQGtlTnn16FQ64xg2WCvbjG7x1WWy7kKwga_Hjd3GEaXBafi7Uv6HI5XTd3xRqj74yz4XE1k6bRgI4uVK-LDWE8O-E4imG5VdkljesM1UtKfLWstFz4bIPC6IjaTwaaJkx3DKzd41wdWfO0v1DcLJjCG8wNq8Uk69DQAmJx6IFkIi2kcKeolxwOu5bcsj_YRrUxpgIgoUzJOaud0KcqDX71Bai5qH_CqfjAJ8-NBTAyAC8d8KWMGq34HraVhU70mgph_YawTmP46m_nxdM1cafbMwn-u9mNzyb6U_wBFOq-qF_d6OVqjq40xb2dNGbnVS3U4XioAWL5T7rdjdkAj_UuCs_21KbUbrAuD2zC-eI6BPWSFJ8nRZ8uFjCAL1HvTYC423UI21_PQK40W__qMsLLozS6B2SWp7cgRzQbvq-KCGiIHnVLhQdqYP_xP_zrcLxLbpvS3VXbLJhz-4VT3NAbKACOJkPtopY5gzPuPmemOnB2MzYiX2ocCHdeXrGorXbYvt0eh8XJIgAyH17FY7Rp-pJf1ENsH8iT9D0kaCCsf862o593j6cjL2CY8led253PZJzqc-Y32Egxr1dPdqz5ZoreUR_8LGEvt88DbKE-S43dtLZkPwCOn77dYtpl10n2POL7bcJMU7yRWQbVaKjCONk6oVMlflVdMKedqr-g1wJ75HbVL1x_sOzXES8B2zOhhfXSdsHJgjCKdpsQfYPLGW2lCCE0TUvNOjVHMeaeS5WPo42YPNB1V53oCyevrw7Tk3V3qE2QUxgt6VVGCZnLRTS4i8jkTsQlDY1TLQUoEyFk_3H3MdYeh8jZLHmLdkJvtkrenerwyjnkwMUB68061Dq1Um3swSmR3bC7zPvr-TFoGTI-3LxA3_SYwj1uCTJB4jsGXHMViACXNdP6SChKNIcvNBLCqUXNFaSnTxToJ6Sxop9jJDpYuLMT2ynGmLlSXg-tJD2C8looPLrTfUMvJXFQYZenSPjiBXtBn35NTdYkJG4Fmy1wIXijzW4R69DMKrvM8AZY1t_oGhMqGx7oVAYYZYDFQs7hDKc-KN20J1TVKSBt7vIedr8hkPRX2ZOnYnvjylHxUNUELfxkZ9_hMbpSZf4eydh910PpBJXNdi80gtK8UP7w8h7K3SkS8yvluqsUgVrxv7ivKU2qNi-MSghsyrez4mkN_mp4J6JqlC_wlf982-OMGWoOiUKuI4gxYtL6M9lPAcll-Pt9PH-Pn0FZH4ftfez8DS6s0X789JJiG7XKEfrip92gypVxxYB9foxSOX48jpErj93k7Kulq6UKhkO4E358JJKj0scTltSATQMuvfCI7V82wc9icT72KnEcDXrTT3rPxGYU2KntuHZE2ZX-MIYkn9-ZSjY73e7Kn4BcZ2TQ18GFa3Ciz3f8DmiVNLbioiGQTOu_nA-dqXqjCem72iYLgqZX-82VtsjGzS1drHzfDxff7ikcWZKRdY9wlqaDUrUWqzXAYLRV3hOclq-JvPAi-iH0ytviT0TaUQOYhvrR2n6R7un-3W099-YAAVER5v9uYidogsn8j00Vj91heOR4LjXubsjGK0e-Mr6f7M6aG0MrhPWdLZCxzJ3dw445bzpSgL1Ex02y_RqUuK_he6PoCyrbDBmWCTmzODESiRjZKKQUB5A7m7LYLpZ6TevsjG7DhMBU__N921rEO2a-k7A92ok8FyG24zzBPWxkoc6BZkPCnj5XOnpvEr1SV4sT1TvIrVadZZ9NonQ1U8JwiYckAKda4oyvM04lzp4YPabJU1QDTKpBWvqr3k3dksNAvC7YLcLQj9yaM62sDYwp5O2DkKLxQWVrj8tqYGrX0FYMDObtRUOg1_DTPqt9fHnC4-3_aUv9GcryqN1WiRWNDRq_8snIBo-nf619RyyqK4OH_L4AatQ2gkAreR0XrKNgTYufQDpVInLx94whO9xjKuF9OdlmMAIvh-2MszzGkShAKlQFrEospqvMTelN4Ov1GjDsIaQVyCkdPB4IpyVU9OMh8-aQupjgsLR1audqlg_7VjHWeWr51cP2W9SiUt59dT1dC50auIGEUuGvFD_6gKuaNvzm7gvrqGlAJOcddMfxh6mw8uj4cXwD79-HyEzHZFM0V80dusUdT5AcPdn0w0OyBchp_kisifYCYfMDiGw2R5Ws4musZdwN5fv7TaDFQ-Mz9pQQbYU4nF5EfrAI3Di_8v3j-oEGDOIq3bBER3TrLMbL5gIhkJQyylkbGWVXVs3XJpne_w86siq-neyDieoXqpoMiKL-K1rkwdobJNewenePMMwhbRGlwGHL1Pq2Qf2gMcQyHwMdds4YBfO3L8-AExpjFjQpMnYx2IupMCZyLJ5NjUdQVc_yzVrbfgVmj1KeuWnhy5Nalj9WmwX0d6O3Zv7qqZfzhfkhJIg5unKTH2XRrHWhCxXbV0xTqQohprnkQbnxU2zcObPX_lWn-oTOVOcOFWfRi8rDU8UbxUIhnLQF1KxLn83wxFwK2xKNbepwTHJOPlRCwdrzxG5J4UEOOM6mzlIefAPmN0dhnvrk0eneYtTEy7lo4Gva0ZckmqrD6Cs0PYGrEDzeP_azQGoJTZD_hWyzxLVd_eQQ-n7QxW1bw31TFsJYbjX_IYMZ7tJk6ViD2_hXiJH2AmDP4L_T1m3CJ-vMw_5nHwnIvKnPDxAfBqk886RpmcjL08MKEKDtKbUq8CQm-qkonk5Bv-2oIP2E5HWWrc861dcmTTRXshWddrJn7xhwhRTCtOp1O24kjOye2FoNcWVnwB_sRbzci-6-KYyDO0GZUOxzIpzQamV_CnRWMRmSrQ21MYQimlsWlkEHjXY10Tk0HQRxtMIc65jx2syzGGKEyqDK8Rx7Jrh5-ndBePC4MTsdW_Mu1D2tnp019kFhCYKqmGJymRB21JIcX3Pmuv-7_xpdUyADkWvbJPdm0j32yChT7GnAizR0fQLW14jBOTC60k1OxyMgIro34wuc7t5YE3ODLu1vupT_iBpEk6NKI-nihTydRw_2fxphLTMoGbBC0lGBzXNmo8Pdehdxr-3Lnbu-mEgRkn_wHgOvOfzx_jT6ue6EMbxeOpEfJuHn5xtbD3p6pAe8XNYdHu2uHSqV2DBfedFJ5nGqQ_LTr8c7TEzYwm24Vch7jR6sb3nw86sibjPy6kUBNN000qwE_cO_VJON8LVJUQTO0wq5PQI0fa5oe7SCBrOqz0AhvcLmWU2cEBtJpopHjcnDgLuBwhRrqjpAoUTXmtRLbSrUcm6DVdlxLd1atGg-rnOpsriq7O9ikL_0W3UlPDbNWWAQAdQ94miRl17ow5aRRlA8j3xWoT94xO1AikVuQ-r3S1NlTjnRWVCo_NPLuBmysBS2JKe8W_DY5ioBh5gDHVwjWXo3DgLdY5LbtOJbQ4w4tJ7l9wsCQ6fHaEgdH1qkpVB23kgpslAFE_-G76a67BgGXh7lpJXDFW3VjOFmFVKE6dvAGZP-Bji6T6k4ZLghk9OZyocCzuML3RTMqXnRl4m_-KIVGLsfWM5iRxUhAjdbS2FWGHhdq-JoJ5R-9-pphupeO8ad7nZt8qCIFBmLqo3HsDbrlnGU6TxAzHrLMqcz_JWhY8CCS5BF4WKe9Gs0Lo_eaKQ7jRa4VVVAOhNqVVGp2BsqzD6EiVodd8rhQdKYqwylYGq1BCuFGUNfsYCoU5je3DMbuahoNdBdLXmrflQ5p_rUIKLXM4tWNEKuJcJwh7tcW_mO252CPiywRgfmGXVf03mKADEsWJ0p4Bd1xpeCvPFXSkFxayUyXYPNiaECCuXlqTGSL1PUR_ZfhpZ1E8-gEi13B9LV9fb-nkc-PTJ2_XTHEsS7BiTokg8_DBcM7dhMA02ZUWg5gMpkiFm1AkclPS6kctCgpw9y2CoDnoBknUmWMco_UZgB5-RXzQs8hvVV6le5S-97PxT8zmR46kxsxbVF6jAPQBxncad-fQK3Au8kU4_CtqDQz3KDYX1Aw0_kEgr9mMwSDdV6Y06mcgewcIQOx9MWJjVXkeWp99Ise34U0DC9jetQ2gMErMKmYak1g0smo4rBA74ZeOkdNgAZEBkfVNwXhbM603xX1Tzbt_0U6JDw_-kcY3fjfPVVTMLcAbtA-uRvB4tPvErj48bLQ8DTOf565qIczt_M-QiDM5pSYyNLoR7VgoA4SLqGG656WRPZ6uDjSbP-cCoitvP1bM7rFZdMfdvnZlNu1ZVgIrvhqGho-Zq12CgzVFdxV-ZSqNRQv_aeM8AMdaclOvJztoMlBQVCahHzeYSF9oZVIR2OKUxOf6UQ0EJs5gOXelzc_pXxz38KTSfnYfqzcWUJEu7ikHOxx1beOD3IbvTNEp7ncY05KIhfXXIo4QuPrRFfdLcrjdfpqly3S5KdJpHNI9E7GYEuOE5dDndxQ6MWYufdW67LdkUCfh2gb0LLrU-oum_GCxUFuEYxnYedlgnyo8tDZsmpjIJR6JBbNTf2LaPJE--REqftWwawaiuOmLv93QPDgsjwkvnNuXKfsRP-fSVGhxBZ5541_YSzwYohQP3qE9EtP595RVgMSh8K4sqQnPTzvbIY4hfAkp7wwckKD4wtSp-3IS-aKq4Pw4imo9CiUCiiDGZ4DD_tjqiznsr8vlYSp8Zk06VXs-Ozw75UDmYyrRSKitnvVXCq4yWYXFsaAxl7nqVsQXZFkGtQPqrqw7ay8rKxghq0gYiL1LtVt7CS95aDbnCeWDxCN8lFGZPv_2KJNjZ9_noeED94H9UgkYIERXvKwzj5JUbXC4SuL6e7nqA9N6ABP1Y9ILQ0kKzCC3lXg8xRarQUFVISLOTpzAu1hNQgZdsaejN9QI7GPfhv4RFVOH_snTCTA5Ss_FdGQs2YXH4vyCGqLHrxYxeWepMRvSf95-1A1_sGKB3J14W-pV3g55r-guxxpQPajWkhCw9pCSO-3WhcGXIs0tOhy2VDxOTX0h0c-GAHgudPVeaatqz7bQ3QFooosLzHXIwuJrhwBtLk_1lEwToJXjDEnLGsHTphnM3pxcuSdcYGHz6m7tNBeYr2capTwPnNuABpaXRiGYYeAVzVdsQ7rTA959cT687CxYlSOUgjAqbQ_h1DeNj_SzHteuuQJ7Z-Hlx4s-tp-_i_0MfY7iYQfh6DHMJOG47_8AALqRIDm4S0rVy4H9J6rJ9lIYAgDYTz3zzQV6Bbe6GTd_xdNTzCen2ZwWjSCHMOxOxPzL9SiXc3cz759MnE0haOLI_BzxTP-FLIxTXZwLJlIb29vM7o7zGLBZzUvAJyvnFpiooYbkXvNzCl6TU92T948jrWTVFOnd3T-9Ff5G1AqK0tMVqCwOmzLu0ZNVOUhbxh6SYgZ7Dc_L9cZzXdqlmo0kSPzVNVp2uRxZTQclewzYes1syeARK2WaXPjST2MZC1dy1j2oSZkAXV1T6FMkwOAgjpR4-ULo7bAw-BEPD5RR1UtTldJJwms_zhfcLmCgbSEuN34Hzc2IZfQek0rjtfHaHCKOcnIXbjJUhH4SpHW_rqmZvQpR_V7OkHPqOB3QJHwG6K8pWYvN-nF_zaenKBb6oDWykpUNS_xdBtw_HVzlRl9Fc9mX34d2La5DiN5RXX17fUx_LL8ualIyeXfKlKirbmrN3zeDW0Z50ArSr3HY9lOmYnK7LOue0Ca0IAcD2tiCWLNFYuBq86jsB3cG2TJ5gn5nKRvdq4pZFNQkrhvQKQz3F2oC1Eapck24c47AX0xP7-KJcU-eVUBwhXNdUYvWYl8GoxMJ3GNs2WX6kGcN7YZvPf-HKGJdyEb1t178uM65gGdI9PEwNH9L7BCWTGP2rPQ2zbbFNY_bjQwmPqJxoH8mp78wrWO-zFKLCRf5rjHE74f3lKhthmJjpZOnbkRuLMP3yMVZ3EohMCg8DaXymO4DWY_wh2XJPfv454eZgNeI1XlhBtGA6TCKNTDM8SFpZuq95xpmkQVncLrhNfYhie1ZVnrEtWxG3Oj5TKnGs4buIehA3D5-U_sLJyHMCizt2TyU0CD9WI0Lgum8aTISimQwQohy35SQIw84SgsaHW0cT3pndhAX3koebg1mEqTQvbUKL1LPfbb5SHDh3LAbcbs2R74gr1q73zbnSbOhiCiXlMnv4v5yQZOsh99U5w7FOfXqaNPGzd-HVlxE20E7Lqa2piFc99Fcr3FxCi7rf-TbAAXBC5RzG3YRnVjKk0SbM5IRxIaXVu60f4ckbNE61lT2ziv8rtQ3q8rYixlf-CN0l7y66eqtN7bqCPhw1XfOZOmpWFDwyjpx7YUCqP5Dr8cxw14Mo0OZzFZgPwwc-kIVvl5Fcmr5ogc0DxdfVgS_SWaYWEQQDvSHYxx4Dn7kcgB9J8aij3Oh9A2dKyMogmNhmQdo7C8OEoEoGXhqBQemehtoCeEptv3KL1ms07IcRTgLqAzo5c6Ek3ax62yhTPd1N5Pya084s6U_QxXTb9-m3zXOmFKidL54jGcGH_gccONnWuwgIDkDRrR5V7nYwpNCKDf_iMM23O3sb9_-I5iuZIX0Pt1iJR3re6SrNAQKq4f5U5x_5ueHmvYwOAB_oi7SdqsiXUkH4NZ_juTC_N3x9fda33owlFKOvEPyLM85w7rldUHWKsjKTkeHkThpGiIXGRtfiXnSO2pKhBx1BkffhVSwMB5fTkZuOTTm9wNq36_OH_ogKAImHG-lXQcB74Pr9wSq1_VD9GnRi5K8XsMcPymsKqUPXwV-69ysXWkEy7Skg1q8y1-hJUOA_qUwzzLHqGxKEkayHxbpQC3EZEiwD2DIJx5yaWFWySPOFRFR8ZJKgdNn1FW5lWERdjiIls9WCSYBH5vujkIqxNC7odiNCbnbIseZMv8Y_CqY2wvxC7QcnQG1Qb0CPd5ULZil5UTGecxvI-qcJUI6X6A3lHhicwcKB0-dP8tHa1U6-Inneg7MWWv9kAESV902nT6LisqtW48dU806uY1Tu7eJuomavFh90IdWug0-LQ-o_Znk6gUUxLrQTBMdrAIJ7CSHqUDwFSJMx0CKEeb2dfiq18JVoHqXRlC8dZLxlYIbKaMMvUB0JrG9RJvB1ZR18oaO2J8Lex-6YDzUqNFZj6AKoWLwNyI5wJ_bi6fJm2RBrQ8XFJRW2Jni9cE_UV7iMdBUktqSM1W8oiUuA6BTy82pb4ODNf_v2Fk1XfaJg8knb3YTUY45ReepAr3V4ijL-JG-1EXDC63lfZGpdH6KGD8razpQHerBl_wy6-BudLSxfrwrN7H7QZskbeHWfWyewvKNWlWcq1uzZ7oUapRz6Jx6Ho5P0353i1SmB-amxUBOHYHNZdUFvU7oNJl6v_7Yo5rEzsYDskoyh4fBx-XyKVhfko1beVWrcs_VQZp9izqpf23I2UabMPH_e_qtLGOuKcSE7HUs6lrLsXlsR9_ZEAT82F4II8gj5bHP5gn_ge-JlHIzfyD4G8byT8Nxn0Om8s4ZNah4ox10sUd6Pj0NnwvVXq0dOTSWpWhpEgau6g9juldWnfIWItD2jMk8XOKJri38bCq1RnP-nmpt2Ai0uXMmZuML2gz7cWBWBcSduFaFoBMCnNwa4tvBhlEAWYi2h3XncQbeM-LSIJFJS_KCNfaM2QlmYQIlUVNwM7noTAH01cbbPUUP9D1yii27VobFI_ohRS5f1enYjQh8PbNKQwD96I-YrhYzqzaqrsbyW0NxIBp5hKySNKhnA84gO7UqrZ5mGFpCU2IWue28XX3oUR8Dhv32NfJz83B9AkbqkvgzSvLV45iYFGar_YLuV8N0XuQKYzC7kB9lj9hDceAlKJbeN2DU2hSbFSRNRuGT0DpkSsL_LaBqGPMmh6pUmjyrj3usGBeJekb0w4nJUTWVwejk64HXUTsqZyX-MSNGnwDd8BXPQ1PykZFax2_NFHa5v_gtXSVDXQ_nwxTMNCu4994DEKM6yvmJBfp8G_wobWSRocMU2N7Gq2O2kmHRJqJfzH3dSTwGo1Mpjqiw_QJDud5DRIk8_deZisKAaJjpUpvOV_OGCEbGTNUeEXq8beYzCS5pm2CcODx2mBofG5Gxeod05SqXOaycafOxKJLxTtS5416BaoaM5GDTL-Ty7f_UqPirrin_3TwL8d-aPAMbqZQzyBOgpo1Wzauxph4rDf2QmX-9nAs_HZaqpE5_t1NSLoUeacetNZCx5GTfLR7V1rhPHrUQjc4wZ2lRSD6jLzjFxzQ860Ig1E_kYH_Em-GJpoT3bExveF--neCyNXV9CN54fXxVxoBK9uRZvW7shp5FIRBLN7EwW0pTBYN_nU7x_FOf6rDqDOXhm2C56OIS0E1XzpWKOFWQKncT4NHm8mM_NuTq5wGfLQw29qBNSnQBbuJl2Hmiovq-D1qL5bbvX_iK-oYwENgUx5Fo-YdhrUx76F8xrT5CGM9xphtUKl7br7SdRtMB6hebT6am4Zoa4xLhKb3KeA92J2VpFTkFQzEGLoJjcjrBPYCaXe_Z5WKh5JHOfx86nJs4h9hv6xCJT6rNEdPkohvPpgvRgSXbkS_3tw1MH8t4EbFcXBtPIhelhXWkxHAXzxWPXHHFAqOMSx-v7j4J1-cL_Wc5Ay6otuaujhYlPar7H1pVv9fnzBR42wy0HbvbTPylXNJU9-23Cw1UnIO9NB4upHdSSPic_niYINwmVy6l6N85K8hzykUbj1NClHKmmrV15TG0_zl_pwKtRDQaxl3oHHYModbG8ml9NNBv6AZMnI310B7aVpoUD0hq5AC8OEIbpZp3cQBPNjkDBiKUur1cgyw0oj3al3sbt7O5-B0TwCq-6rFGRMXZuiQgiFaBtuSJnsAMyMmH99laG1vwUoUOAzGoGH_pr4fI1kP_HupKgQBp5RbAt7n1gjVnpCMIc1wWh6IyHCX0Lv0Hd_KBKAAfhZGBbrMJ77pC89zgIUv_-WGkjdL-GmBXa4ehJ0UYxb5i7xO1oMu5PI1k-EJ9wWx0L9cvF7chkwaJp9asVlPRzIm8x7cQ-sziEuVWpLWcD0huPaazjCyh1Hw6kHXusRoXMqmNmratfCuuISxS2EYfyeOy2OQ2ngkgW43t7wX-9cgn7ydVXs-CIH_f5Y_0FsTDd2QiGHmGHcUsACqErzQebxCES3fNo7Rkc6hI6lD59o59JdWTMtUuOzky0G7WjGNcsC75tuWUFsdVOa52O_MDlLQY6bCuEHkDfGzbCpzYgAWMrPVtDg2xPJu3gXoiHVfUXJsGXcWcZ36cHGc4b9U_NalVIdjwk40aLXAvliMKKCjYoyBkKCub-yMAMocdakYeIvsbRIX9nzfsiA_GbfS0nS0aJ_FfyPdr33c5CKXP4JcrE51Buj9d7kIgle0eCxtKJq41afrhkEklCEPs07HT06kg6pVzHS1ZXxshnCNhIkSDVaAdwi4c0sDgOOk1RAg3YHQ6o-OqZpvA0JiYaNMXU1d6Jij6BlViaSuq-vGevclnP0JjYyvOIx13alwt8pKPlSL4RGaCbKv2VrQKKiZDXg03mbDEj41CsaA6sN6Ia4s4RrHuiI2-WKy8R6GuRN9ZJE0J-Apn3dNyacuR8pU6iXi0DI4y3c2RcHLZTaN-JWphX2IwnU2LiiGA3tYytJzquJa6JEY5reDMrwUKiUlPShnlzL47xmjh8rtIiscbhudkuz5hsJgwpQ8CKINvmW63RV9mK2FXYlH3SOONIefqhobNI4ZZ-02cB7OiaCkWIYyGMtL5CKKoR7lqyMg-IDXa40tnWph8AU65ddJjrfqzwc950r2BayNU85I6D0-UcCcd2r3l_h3iW7tVQF6jIBdd1erKFeWPLAugcfWAACdrDKp_TXg0jVycB8flYUCYRx6dDNeBrW3hwm116EHWuQkZVQ4cvvSS2ayxmftBkL9cG4JyFPYfQWJgn6fw-8jIQjwVQAzM4jx2tiga5CDg6jWIvGgSh406TZHmYgJUwak9u4QW4fuysdZ4O9MJ52EDbcH3Eluo1EnfJzqXApp6Q82bKXjjOP3Ve17mqksrrH7U7RBkS1YHuZbqhyB1fe6vyP6PJat15zj9224NBmKk9Yvjz4JoJhD1wQF5tWGlNe94r5_-ATFDULGi1FHMMOllcfjFuz4K_w2RcuJHrX_HIBZXEUdB8CJJ2L2DriZDyo4JwzW-cifvaNriaV8D7ZQLw-QgbXF0sc0RxYFyV8TVlYf5MsZSPwlmBeSxAwws5uwHm8tRhbJOMx2ldTVU3A_1khquGYeBy9BAdvoGV9b6hu9Yx0hpy46sSaJWgVA2T_7wO1Vo2XotccbzyTLtKEHop5IjrFHp7H9c_8eWkLMXF81tDAYB2bt7ywJXb00o2tHXdr1ODoii_OyqsE1cQgrMRjEnxZi7_01arZ1B7RLVJMmJISPjhblL5A_5xnckU0GA-lrAh4Zym8NxRZlGpOgCiV9HempAjUooKBqjT0jA7AUHl7hR1FYVVg4b3G2BST2t2tfLQI4XGoUKbSMasdnGLmmhhQqD4kmpZtpj06sVpy7HmWjm473oM_qtHIM-hg04q-joEFV3H48KIbIAZX9XD7rj0me-H9BGqmucPJ5Pm78vKpXeG6NCJR7we4q8CZaLGe8DMRJSFj1wRGvwDigkG_cfD8HfgkzHfMYRW_Sx9NDa486gN1ulQJQ-bTknzdwE9BNuAl5nWbKABlP7l0MNiygsImGIIWVDPeT0v5CgzJaU47URf0OOND7NVziuCjEux3Aa13-nbUPo_rjvY2hXC17PsWANh4ilQb7j78Gc3iniUKIBB66doqaOF7mHsg8y_QfaLdkE_IwWdXDiLCpdw0vhOG214pUpuLRUZDkLFLjLzJn4IK2oi-FoXyQ2pwTMPoQjmbqFz-1ajW4RKRWPVI8AEvmf_KqvqHiCyq540vNVhW1hiRHNFvbIQgXL-OWqvQykA-NH3C2Nksk_R9sa2EpT_vTbsYHSrgQfMK_W2s7O9dYXgskfPMhOwS6pxdpD1L96IbP1g_DnCV8Uav0yAowRM1ZWILykEF9C70v-Yp9EJ9EBkviJ5OxbKcZTspKWjiS-2TXhNC6M_s_pBcmJcFb83tPxxMjR7-8PJ8qSC7h0eg6BmztfLEV1wSPPNbIgVSfKdyHUZG7U5ydoXiw0QwRL_8RfVb7Am2a-AsSlRQAVSy8U2I9v-CJbQZ7jsUSiXuK4zS_07Ffx1je1m-7obCo1h3RJB8u54BtZmH6I9gH5JfDPk8uau-bjcIcZVifO29bP0VBTRnmLgVUeA9bdb5_CTLPui0f8wPYO-HkL5ki3MRhOo468sDHB6ifMvICng4DEYkK8nTgSZgqB4UKPudW8hCOwWL_hUae7XzprSJSMBx7Wsj7dqU1ZHqxHS_02O8IeB3z4mynUh63NGlGvzxcOx17DedN8Qdd6axgV7atu-M5ic6ckibYdkjudkMFWPOCfaNK7aesWRWRPuzeku8MNMMouKbDRMAbVfBzVNanUiOCVUFCgfqrc6iQmtbNFAGJ6w54hvvOPRRBDdCwYh_7LkrNgG4hleRzh4Wa1ezEMlc255ZqaJRbwCP_0yAd7FjWJPs2HSfYhZC0TUp7YemFyh9JTfiALASBmSOriOU7WJtdOPXYO44jdwhEHVCk4SKdbPKSV1mLHMO2UMncuNzHum88l8cahDKfaDVhpaQYCuYPqKUfOCIqn8IFOjKYfXEnglziQ9U-knU-OENeurcI3V-rFoy1eKFY4zCWxAGmcpqXaGD4upQl5gMUWHswej9cnDRO5UQ6gkAaRQLF0E5yiyqjBfUMcsyz8R1umbmvFXf3zSdljFn65i8ObpZxQeGd47YS4qbhW_eTmZhSr_9ZUAmelL5Cj9uAOw8zFXLEk1opjacxxDMdA-fw07dz3YrudjqlNklE8F9KoGbno5SSMtZVTBL1QZM697zvSXPCEbHXS7l_NZFqWjayd6CCxKVzG__QB2n_nxSG3puhMsuN1mjBuKdHNVPGDMti0g5IhknMK2Nbdd5eYgHGPHk95AUD1ahh9p9rPoddKrkHkKZA8w4AdpuTeGSJcbAo5Z-VB4PR4IAH6o57im24tUPXkRwvD_Gx2xEM61vT5eQuowk2eMigR3aIDo3R8KeDmvkRa8bC8GGZhNKPMtFcKzuxQW8b0Kq4bi2-_slEB_Bu1sDeRE9tRlOrVZpCIJ0RgNyobV_25vlGJDbjQLrQWyNS-pLmFOqT0JgTUS44zgnxdtVdDepwXUiFJbbaAcbk143tLjxBSN46bg3qYzFtdmeFGh-rYSRMlPQCGYvUlzTjN7nfc_iTSAJIKalLgvu7YXXrmzyoijNaD0G_AHoZKavmSn6J2IByuUgSc6C2nZ0QpW_ni_iQ8djvKP7LvzpoygRvTAblWO3VvVeuUMNR8VblNo4hUpTpppxQzBUY7Vlj-pVkB5FIiaYQCxyn36nsUU2_kFYprHfVXs0fgVcPeNiRHzMYeb-af3iYUX3vehSafpOkyt8xnxQcOZ8sNJu6d7cQjLvqpi1fkwrzQ1E9Fwmvgn2IhQn_bxCEmZ9og7ps8nFeKgnlA37mnibvpSk_ijFNTEBS7TjJaCUH42fbDh1zxvR4f0qYUm9ARczMGZ41LwtQSOAW85PES7B-zdzbr_IUerjUbr0OepRcKnnauOMPvODs5TC1MYEKa4g_gaeY9IKIvvt9OxWOGyoVlQ5i2eeDMqMWAVga-5FI3VjAL48d4yRk_JYClO4MAthYlAbOdE8o5HuCW9QH1CKHmb8EYgyCt9Qat_Rup9_AgKnIkXwUQ1ub0GQGNalaLz-DnKrVHp4C7MNicxOKpkQ0tgkPHzhK1tTZUfOLq1byjkUOw8oc1qHVZWvgRizns6JRRiPeXCVFPxhyYwwM4mfvFu93L47hPGoURpEbk8big7iOQmKI_kHrImC_G_QbyyLjoOeqovIOLNIdSXaXKGR71CtPKq7MXc1Rd66494xzqLRNTYnlZ-B8dmfcIq-dMn2X99bFYLL5plKMsPYgM_Ak44hk9pKCaTFGIc1q4jX0bi73Q7TTdTCbKApGkhIBwczplq8IEfMl6Tbq_Sqb6v_gjRVm6mskQNlBsUfQ3RtMlelD7FAO0AeS8H0nYfAQ9IwipROrzTAk4cW2udKqmVziUwh4MPOg_cJWwW87AT4TbTap7z-gLGCH2pqzgA653pEtzTMB7wdh3gNNb_ZW4mxAh9RuhTaskqjurhPh1flxGq95xXka1XXZBXgOQhYpCs4ZP_jZnilssau1_xTnHl5rfI2nwiC-e6u-MJRz-DD_H8Lx842Cq7tKMOQRPPMjNc3AUPLPPqY0-wc1iyk81lTYWMty1O-MCO6bhaUw-FSRoMFSHYFAQMVG_bJ8seWkgVKswN2nJ0Uvh94zuTRCDyGaHXg6dBy7C3HKkOt_BO3XWdAtfPlMkbGuTnQwVHm5H5xtAs22Ym7_zBHs1JOp1ug-Qqbl8OpuPmOi_VbhdobZ7nHsxiXljv6dyHnVQ6pk2vF7yPo3Ji6eIusVZbzyFp2Hev05sjD7EyzYiL5vkUMXiBymC51KoexBdHhg8z38BE1ES_aNip8rEZrygOIsXSmZNWorLVYs4sWDPPVnRYImiXGKb8kmhgze_cgNnBQoz0dkaI7v3rh9F8XrGf6zIaY9g-gJSiWMlbNYi81_I0eJeCLfZ7jvShMXpeIL20U6KwAv_vj4WdWIuFN38nI8SKteHyvzgP1lZhZwjiZHZtM8zJY_Yi5HfmbmIkqtrkiWEVBOU-rltd2YU2JoK9PTexv82huYhfccqgQeW8zPT_ewI0PVZm-t-NBeyLSSuWjzMZGyGFLqlNjdBGNzvqOAP11KpfOg9wx2fcLvaoZntQUBUQo_Ah9-XRFOOZttzGMNuQ1bml-IcIZDZEPj-Xox0R8-zWdftydtbcdU8AsAjYASwATbuK9fmPXj9W9Oi5QT1sqRNnt59XHE3Pen4XLZEG-6SYSfTaNConoEONw4MBQz8YFdEp1WDr0MzJ7vW3GOpdJFuzxPSDsfV0lwXaCA5GtLgLCv_7FtKxUY6OeUPIjeglEscI-H3ZWoNQ0X6-wtHUYVD3w8Su-jewTwlo2Y-gMKiolT2xC6rO2ccYM1nJL2jk_Atjc6MTYas12O9xRBgUR0fU2YcK6FpMBjzZ5Y-OxZI2FV5q9HXDhYHMPjwbSoLprnh2gbb8kA7cSQdqOFOadIbph90uyazIHrJIQ5dW1_LGQYbHMCJIa-d_F14nTekEvPnlG8cIAHCJIT8L1fZ0GCqBK4PDIb1sPj8yqhKCi1hPAwiXAubYfUrJMs2b22veWkyvzZXPjNq4wgT8EoAQIVzza2GN5unVebuoc2BKz31BQjRFJlNUo04fb2qpMPUJ-7xaZ-OwKBN6ADpubNrVn_Bi0PjrbvXvUS1ImvVwVdoqD45iy2nT-4oRuK6Tw75SVM-OriiPdmIuQuSAV-JsCeK-MOszx4_X9g-r-uW7yncWr36NaAEGRC1Iby8r8IOHnnouF50xkXQyevq61PU-OjT0HK-d2IqP4L1-3qKC_GclpkfWiogEg7DCtH-wZEIDz2FOV6zkghZGFWMQuFXLd-HixFvuU9Vo4XoCZ8v0B_Rjr8rgH-uEUNxJDNrV9Ae28aS_0qaJH97KFrMpUZNhhnTdSof1EnnC7mZLYanpmdehd_NnAajr7FzDM9AmhRJw7DKVw7ksCIrXjyQ6T3lbo1Ft7nYuEulYpSI2qh31Cb03wfdTaJwMu_ehtPI-nD_NR61PyJziF5NpGk57EEZPwXC7UKhv6AfFzQKAdAjsjEEd1dbh2lwM3DbX0g-XS__Ur4Gk3dAd88Nb914NRDB2sbwpN5_nP2SFbcR2LAMLef_rzzLuZ7L3wIqqDFwna1CBWN7Q1_2jgvhSgSJbb6U5-OQg7UIyDg8zw2ERq1_BQU7B7fqV7qNngITLcOJDNeDxnVSSvwFv2ejp8XKHjFT-DaSORkqNAAYLnjobSgIvaiS-MacRiS8fSNMas7xnpX4BjuaLWnAueEupZoSeWF9WtHszIEfAdO-t1B-VlGrATKZXq82dyuswQt6yTyfJqQ71lKSZ9Vs5HhhZTUQ4t5VS_PHZGz7LNomfN7EFldgW83MP9hrTt2rNwPA2gy6OPmUOYgkj-yyVkowlW1JH7-A2Bs8vstsO7NuGum0AxkIx8azhZUWkngbWUENY2cS800NEXHuf6j3OLu67MkMU3_16xw1xd_hynpUp5thMsxlebJTl29qtxhk012PwtxIUEqpkEmmQ7SG1I7pwbWNSqNesToA1cgERXou4kGdGS2DhWX-jXAAF2eExJW8cWzKcPkrFg8DJt242HTBzneWHWMyrTxvpjzapWpDeg_6au1Xec9f73D9sCUO6rIGoUT0P4QbfkPIx6yhC2ozzpA08M0Qg5n3gP8wdgPwutQbhP4mbfzVjL5QQkCbefBE7TotYShyv9dQNh2afTmciWV_DO_D5r4zcl0ckZoBPJ5RljQO34EL1t4w3ACi5K92vVaKxNEgwZgLln8ZU4W2mCdgnygmWGlVmQ2a1fPwrER6Yk1WiEij2hKpsjZFvoS60RD9jtOUKAli62o_4GGu6xtl3O1T265mGnnGP7ra4STcrGGGc9a13PSYQu0gMYk3utRZYZmV-yH8dr3fXLJGDgpBsX1GqBthcC2wmDeYGb2GLlmEVXp5K3h6f0Ld1XP0KOulSSmP1GWV3ixFp06393Tjke4nz-jGr84WZ6Dec7Y1RvmBDk-LNeDTL4NbOmIiQb1DskGTrN69W8sTEqG9oykNR767AZ7yJirw7t5UaFOiPC5XiH7858OO2o_tUCI7iKUbB7JofLKnqkd1hnep8tX6CTRpH6pVuc3MW2JQ3Gu5IOKg4uJdjQIhb5y4iRl8ieTMUV-B6fvtdxAQa0E0pldSHk3nw0DoLc1ObcAHfCS3L6ctBSfVDu8T4H67DVdKJUjJeaRFZ8cWHOvx4xnqkpy2Xut6WC30eJm0TuDeCnvEZg4h6AqrdveFPal5iGeAkUTg744E1PbyFlDPic7ofVsc-6UC_PZGW8eOF7asVdwzulu3AILBm0gMvcvX2Fcrajvd-HbKbsKpPA8qYlDHBIV4dtXR5V-qvbs1wAYjKBZYngYV0D3b3lTgbDnQdOSGHxO0UNzcDHNRFfk7Pki4j39u7JPTqCYBfgx-4pJz_kMTbu-rCc7rSZN7k6Kk1eVU0z89sItRtGqrRAP3Z-0u2R_lMmeETacKPLAnEMez4lLSs1pg0FEKIDuUsxgEwU4_e5xwbDcdE_PfViBUvIyx5wVAyU-e3mYNkinbayGfRPw5LZHgo4yBOEWlSEMm1-2Uf9TzGIHvqAAp4qf7g4Aj1DL1BqsN5IgJ_ynO4GG6YNxrwQlNIRDPBbKcOXHYL_jBVtXNItX-4zrD9nfRVaH8WsZ7twQF5xSW3ONbatu_n3fbsxQm5stUirQpT5JuoUDiuNWRWmzNQMRRzRWeQ6Iswg0MEb71xS_8LIyB7gFWSFJpWuOysh44j2cdYiuWQBICIxU-Gr_hB0jL1Q2H6sBWSnnR8LZXsS5wZeTGZd8fKoFwCNV80gEH4rlL_DsOGFmei3zCPlR5FNdPPt8HP-VwEjJL6sKk5D_GfQM_O5C2oaBQ37x2HBX3gF_7hO0Y48PbDTWk0O07MkCzboNa8wZx6g9uLJWpuT7peXuI2SKLFHq7Xa6Ts3iAedpw6HJsmDS_MwF3ps4Wdi0KjUqOs7-WhO37obBn339NQXpjXTIPnM6ShQdla8NdVF5VG3EoB9ibh2kbH321k19m04lOnb7NL-Qz084Ymzq4Hzi76HhfxoqQ4bBG-dOaBBmATFXGwi7bhaWinOEsVSNhztPIlaMYZ8EiX9sIT22NnefKBe8n-KJJedWtvVj_BIUU4nReBeEiuOPRUX8N0GLomjbC_K621ifWFpWIEmDxAu_LcixLjL2kf24vHLLLZjSr_LcOI0hADZOXQjmXPeTqqgHYmYFV4F4sgnKCuH73OJ-X-ozMmXucKsyyu2MVkP5pf70lYjkeuWCK1i_RJiqbjHtUUA4a4s4eN5wnFrYyZzoG_CnNgRqieKWmqr8cycxQSfftg3aDd5RD1Oud8PiwtqRp9QwfDqBYB8YGm11rNIEOaGJKSDntsZ-vuBUIM7DvYso5cZiJXlYSqNhw536NZ9sbOk-9HXUQdvrNKCjHtyqVizPBcmmHUq9Q3Wn-u45JnB67q0iFhq3WHfT0Rf5AeHNpDVD_jb3ZD_5VEwsLFV3Sv_kPYTOknIK-qd_9u9DB-bCltOzibC4J6boa1dIWjWBYuodK1D66R1fx7fYuzEohw10_XC5ECSQXTlU7vh4sUm-n8qtWttbWlfFLtXnn4RiC7zA2ogGAXwDoohxx1mYk_MeR7CkCff-C7GJkHZltGuALMlwphpYIlkl_0VMt-S-d4NpdcglgbsiUaxiz9PRXfQvivclHDViTpI1qGFkj1dnkqBehlFi6T82tID9JXgcc5WdXQ9thsbXg-VEkkDojLLCssWicWvbLs83goJwnIe44A4K3txezkPrpr1IdZ4stCXJu1tBDSX4ZNcZL2bLMLAekTodhB0ZksZeev8ByMFXgB7v33SpWl9mQQabSBSJwrYhb8P3jm0pVRmHZNsCAFALCN0gPOV1Gv8UuKNDDtfcfj6quKu0k81k6iisxtgqRyDAbF9kLBCwPqNToOlab8VFgV53sjfqd6kS3Qs1Ac1T9avLnz8jATV1xGv_mb1bqyK8NpFduVXhHVdeyFw_NdYv-XVafZhhzM5yvoUr2jZ9jnwRhqM5nyGjxSFpQwBlGbKJvvh9-KhCJc52ipkgfmI0lDnDNORXxlxk6iB2sFYKt_PDqIe6fM2PRgpgWzOVIR7M9i4J0kaFZ2nXNUNkUabizU0-jUlj-SGVlozlXiHy079FzdnyM_lH_MuXQkIVwKybNuKumwQjpR7o37DWMjHtFYi__cvlJsh4mEBeFxUWusqZ9NNl_n56ba-s8-YEWK2l-OBTq-g9h-fLY5Qlwav6usZkblbi07MpYHjdcbrlogK_3P-IL7NZOyynycNewp2IylmDB8Al0S9FAHIQIqH6QEMx7UpoITh_WDrqiZhsGsk6vFvhz1M0shbwAd5zDK4pRfntCgTMIbsbiCoNxrnwCaB7nRbMPJogJ-HaYvoxSM51hEBLIfCpfdlBlInZ72eYiQgHz1HDpDG425kGPukm-4EyZwymEdp8N2onCH7EK_Bo7e25WQ5coqJAQJMMuYMclh9DgEm09IaAdp7YqDjJrFblCe9LDqZKwzvuqFuSv4SA5MBTisLXzzwJfDlv4fwGErrIpQ10ed4Qa9M5iwv7GwUYdeaCXcIpWqAoE12eMDPRuKBAs_7aLfeKJFSWpmoMo9iGF--u2butbVIXPzlTiKyoS82uzQUfTtahjm_x6WTRypFYsBn-BPzP1bQVQIHScjywt4IG0SfvVEEanJv7_K945YD7ImpOeJMn-k2Mx_Sbk0J7JkVtmhSuW3uUryaXxBKPTrzPKFNEPDchRiDZyNDFfQby_FkS9dnTswCKmUJEPaTuilqctksUFhUwElB0a0rcx80zelFsaqlRTMT6vyGjeWCEtTyu6rK3Jf72JQA6Pxs-iW01xHw4gh_E1s1QvjCVL7JllznpnckvPtnfuiGqBzrq6UM5k0oghxQksBRNpdg8haTsxdjj98aJ0FURMMbx9-wm-BNlMcrblyjTDup4etq3169FzTIqjyijPdYzbj-Tmm1xIWhcmnEthkIc3CJvSjHwdk8WspOqYeiE_GHndWtwp5_6AJOPbBrvNBmOspmTFd4t1MmC1hgyBfzp9Ke7zx0q7qEhwUvjSTtOElBjIynkYvJJyUOr5f2rFVo482IKb06DmDgJ_kGV9HfSQKffymAtA7fW5KG09zEhAYngFeUlTttOkR8iBUujFNi5RPffaKjGmUOyKQcMzbXa4rFyGNig3ABYQtQRSPKSGIvMH7tfAYcWaoT1gSrgJafFESLzQz4ict73vmdoVyZqITJoq1GrPiUfEB09iJOQ9h-CDfAE7lbdsJgQeJoGSl1v_vp6lDbfY5gCm1BeL-j_miMlFdE6NOubChwqZ2mbLMnApB7b0p3yMnuIO9BKZRqXGeZiqfpE4nd-KMwP3GQRdQ_EKc2dRs-aWOqJb-nVjNiiMXH1WbYu_yoS9g0v1ir88RYUOTSD74B7FkhYG-K73yvdy8JhLdpud-ll3FZdge_gkCC-Vhdl48prjOnK6k8HRZd1ZjI4wPh5BHOueO86cvlbGvsvkEQcwofhFmf7lGMSbUe8pCVz4aTk4TeyAAjuYw7ZyE2-RU9_lLJjZ66XfpapEkq_cV3XvzxaiTTTlnw_yt-SpPj2LQFFOcvNMofU3BfY8WezeAny6BiReNiKP88H8aGevH_TT5FOoJKvyabXKY7PbzotCk55kaBBD0bcUk39kLSXXg9XEFdyB0us7-DiqKwf0P9_6oZNuCPGfigTfjjAgRq8H9CM65FMf6wMT_-ROFW9AkH43STaGTzunW92yfZQ8qCH2AGAzl43iL45N-4r8Kyr2PVsnf28Mo4UA3QIV_2kU9HcOpvB03nj5rIJLsBJhohs-0umc_C5iUnORN0buKFZRnyMii8KlKZjy_8o5wCKaER-BWJNOiQtxGLKcpSP4Oc_s3lWQGe1QLtEYSxf7-MP_eMwewsNFdpXl271NQkA3YNniu-R_UnfyO99F46PHcjJZdSM2jNVCoTPmjbADSWyOoPqVk4xS9XP0_FEQuUsxck3FhAUFl1otG6XGmR-0QxEcAMsEZ9xyxgj77xrjULK1g1pv267i-l_2iDz0KbWsc49eanlRpWJPP_Gd14eQ6dku17qiXZcrx6I_d5xBAsWTaec59cu7ql0K29ZyR7DGm8_kVBBdryHSEBHkZVhiaY925OsojTBOstoWmv5EHI5RLEPNjtBAvd28x1FAUHp94Opu48Pzqw3zlqHOz-PfN2a_2ySvcdljyUTwu2eMIFSEStaVkAoGMyLRo7G_Njv4M5P0NnE8vajr9QbAzk6EaAL3nbLdoG-qb9Oe0rGVRCR145uV769Vt-7UdCHojLGJ30Z6A5Vf3pMhtaTIZJvqGUMUPszJZChv2vNbzWVP2q8bgIbufQknpJKGpNzsyehUGh5IBbia2pyEUsWy76E5FgAzo7VaqUoNYgpGTOa7yEnVklK3m2Xs-rtdZD0cBHVc7Fg95tRT6Xndrkmc9sHgeL9tSpVgbvBL2hM3fDicRYDurAldvSPRJ7fC8KRQX94hevYEXjls6iF_aOqgfaK-L6h97vJnxIszt8yUB3dQCFYNiuni5ZYt5bD1EKTvO3tpe-quA46tPKkAmUaEfDSafoQgGY1qwguzWBcTF24P1RI_a-Fy45gPwFxG6u5VLySzgTqJO1iB4w4Yrg-X2ETqWh9_EH_rtSWqzQVmxfLdWW0ncbmq1aF4umP-VnkPiHGiz1Zzwf7zN74uwvmUvI_UBaMhSy_2o6L4x-FuOTOCHzWenpR9LDQelh_hsz70j6pUJTBkhoXpbe5V16zqmspaktPCuj8g5tAn7HTS13J-NBHY9b9b17BVHVvf-oo4Em1nidoUpKsaLCeiV75TYJg8MoWLbY0BxAmQ4zZ8ybUmdbE-MTZHji4naCxJsl59wECHw51mRkUxpNHn76SEaWlSbfg_L2mWYmbyBg7RbZ_0tDAJolVzuNKyd8nEpwpckdS2bYkyVXqyRrTqGgGMMKjFJ7AN4yjpj5IeHF1w3wkFWmneyE1bMYdCIo26O4GYA8_AS5E-s7fraZOKXkqiCeXifXuMmxy0dTxPXeGozo1H8hqGlb447aC1VGryvWxh6tN844Nc_WBGnC8t-wkt_sSy5-K7TxyOoGRSPv92Yh9hF402N-qZ9gHdzT9iYZtcOh0UbmY7CY1BsGHKSVgiX_LGMVU31Dx0bBMIPbauaJpwoZgTfao0xAtv54mrZpw_6oB9vKVPvuDxX88VcHvjJrQPbRyLiky8UAp06IWgPvbwhELHqMwAEWTf6XPZj8clKrVhxZ6AzSxih9GDrPtN1VwHGCk8-jGTkz7y8WF_U_ioS2ULfGf1LFn_Y3XumOeUQsuFADJTBmylfX04M7S7wP5IexNTs0QlpoCpu-_Ru6ie11_G99l0LEYlzernPQxYT3Tjv8gOrYtiIpAEYndFZmCwepSurs65WjMIHqlTXTyqnhj4dZC37NBZ3xwBCwb07C5KEJ_KgWj57b-bYpufl0C90rJCXuCv4NPLbqsHZIfYvga-75ToOnQuwv8MZjvagakN3KldS1rknyVr4Ge91MyZ9aOVbowlSPjy9rEsQBHYi1Os_ll0nNLOVKHxnbP-8AMOSeByj0BcBYuVWzRdMcr0n3A7JI7EwFE5jprVPoeuHUbvQNyYqELbovDoBWV_xABuQOm6YhCg0i5OrQ2_9C-wkAZB8pRa0VvJgXcILmjeIB-RB11lTVkKkVp2GM9sUwQ3eILo89Y1GdJ5uegbopVatQKqqsA4NB_RVNr0pbZh2NZ5djzbYHqrP06mXie_Qlll4_JhpClGgHc5qTTX06XVFnE9PGgwYpkWftQ9xmue3FNGggwb2uRSjhw_iFkTaWn0A1QsNGfYmEcnUmM_Sd5_3FGZm5Dblgyl4IIup--tg4U5hHIW9PLYvZFPIxx9CXl7BhXxNtYCz6GQPhYKIGdjD5Ef7c3ucsLuM3tlIFviRzxjCMJWMwzNQZMiWoOosuynZ18Brmay6GRW42OObqnVUZSiiot2kgTf3nNtBB8y-Vq6feW3niY1_d82tmMvN9AnrwYtqSpmz8pcR7bh74jkt38fQDD7KwBiEoQVvBVygZrOf3xjFZU-PRo7Iza34aYzoNLpQeuTxSq_Jg2PxJw3MZ9omAPVMEOyYOjJym1aJ39RbI-miaEQoUR2QLW64eRgz77XoGadUXCWdcO1zipyawJq4kN6730UB2yug8IVTSBjFhe_XxiU1y1dWkwFed09oQHvEORM409RpTj-7o4Q5L4vDvGcder0z9YBqgjAPmFhFoUs1NDbBwZcRgTPU-37Qn1_bNr7YTrAFdE6nddgHyL4PRvOCzIZG5hldj2wTb-YhEx3xa5-3EUzgkdzJL4REaRE4TZcoVmqtDLv5b7jel4eGElTrC3pT3StXa3nFPiB-sDhLcm4hOP1Kk8KDMNc7mqNBFHHKtQ9O9TNoY3aU6_2WGoZDrYcalO0pVYNGvQWJP--pjFpQhfjStGN6-TGCMJzh1YFW8TsHgdHxdU46pnirEj-4R2sja-GNS8-6QRaBh77XXvIzypqz9hNU_APyoN6SUiuW_HWHhJD3I-Lb-BlomTwvuRw9YSJ3pATxSI_Zc55yrWNXUQSzEGOmWVL4P-Uu7nWqt86gKmUzp4VTvOen7cZgPsTt8AdKYzwaD_LvD7Y3E3uHRq1Z1b7JvvVUmbTvsxFo8Z1rTXqHvqdM4kQYbe9vxKqhBOSZYMzgOw22SBU5mI_H8XEzHXhFHsDMLjGnzdrxsPdWPJSVGqf25z8ljpXlbdg0DZO0VsioO1q0I73ykwfQiQzhxHrIbZR6p6q7BQXFDBjkmDKiq3mPLCSuW4_oapRYqxlvNjs_TRGTrLgYtL--deW0HxQX7Np2-VftMiMumNnY0aVzbkZEczfrMxgNBT8HDNDdWmhsEY661ubk1NMPk-TZ_RxK9cthM25AKx-S5uoKaZtOPfvJz4ZW-BX4oN5GRWL2DOk4VF0dHgi45iYS4QLMgJjnta5a0tdKRHM9XsxG96FHyRfHdwWMnvYITCl4TRDTovkBqJQIkFt8k7v2MYSVgqLkPVHgQ6I75cwm2X9ESCmErfyWJFWq7mkW6SyEktxCWGj8wf8iNLVvU9sX7_kd-BFXCbzHOQZImT9k5u4RFHZWRqrzJyoG5tLnpeHuEJ-I0W3GvvzQgjOzuePZ3C7UVb7BsbeDYiTIUkk66J-xU0ejs_DOVEcGUSFIRlK7r3tt9X9lynboLepeKdwqHwwp2I2Oucx0PW6dkArzCGSWSNt80dY2cm2J-RI3KYfaZjJuALUQQidKwHqGfDTBfr22hSdvZTYs84CvPHA8mNIT8TNhZZftA5oi0jkbM3MTmcLL71pZoYC9nLbbV0qGTEglwnJxg622m9UAobfOsU5uBXa4B4fVlcf8ZU-bPwd107FsHkCGnO69ZjH__7EWp3PpS-cVvMTLV9BG8O_m8OgNV1fvHCTsZRdkjgQZue92_uwjEnQho8SAqa6pFEm_CaksBsemRWs6aXzNMzEB6prKWpHakW1tstlCXwuw50RuNyDxHb7VRs--mwKQFJcFBMrCMjQDiqfJciMhNl976_5sauAcfFQRFu5vIcdsCt13ddtYteYTUO5p7FqEVxqVPO0Z7pBgmDu3oQK40A5OF2x1z7yGjAowtbBoPRxpdfZyRkFPEAlG8aSvFQlb5Vv9G3W8NMOGjNDOTzr97H0HB7UBVrCjEXTcKWjhspNZWju4AyfcGgvM_x3QSRcQ1IX6C8EAkROGsTUgfVdq3y5U-egzikwCtkf2jYcXmojIB_kaW2eEVm9lnNX4ruCVXgRL58QYK5kii0SUFODgDPy5nxjtHAgeVlwTZtQ8UYAhBQpCzrJ9bbLma9dZuuVqZX5Q__MOSTx9xCvYrpeU5a6id-j3WLJ9a4cacoJt8_f9OdBeuQg6ud6C2LlytX1HB2Sf5Cz4pmpS9naWDONMRORA-K_ihx4Tcs1f59HAeUZa1bZyCEdfXkClAbeXzAb6HgBuQVyjWoP8dhQGXIrle3CweKu5UsGlxha9hhguxIKK91LSKtIXcu7JSLsIA8KEDEU6hrZ0gcSmfdnO_uBr4CBz8aEGSrA2MAgG0LAGpY3WCCDdsKi1DdVws5CQ9TV7da_j_in2JNqeb9kwzkxzllzlT272aW-Z8BAF3NW8oqUm4S2F4S2wCbfZSpfWtWNTzbCT1m3lTRpEuHxnFeSIPGuhy0bDTORr0dDhsMzTPujaYmOh29jAkLULRociEtPH52iQnL0IQT7BU9kLAH6xFUlQM9e4PKs_NkmoLcj19PeXh_042sM9u47g5Ecskka6K5KqpwTQv3xFsPTZVd-O9xXZKjex22w7gYCpAup7uwVEJa-rJRze3WvEGW78uDknKrnEFVx_cIXkRmbu7PARVxLexKHFlM3XBx-D5Tn6xRa-LehA4XiAWKO26NBr8zr_hdEwtsD1q7rd3eNERUajcLUYkl30bdP2_PPMOmUVETJ3-7XSysXfyRZKRGfFq5cS1MoU0zGFXtMMSxFtOAHBuPArTFC73w46ePaRBorubEfOXdW8WXi-_MG9hsMbwiMyjyW7Ws3mAv4umUu5VL1QX5P2e7n55LWQphHjQZgXriYcXIWGwCNq3F0WZKxW7eV9sPZYuRtf9AP3-cQont1RFLqVzA5aEIJp8ZAslb7h2K6oqpqxwY433vMjrhygbf_n2feZGZAZmSJ5mU7O8pFvY5PjJ8XvNxVVsIQsjnp-SkrlQzs_KJ8WfMroVV-JEZbNvqgC0JLQkjfFFYCU1hZL7EIi9NgQmahrNFtWC6OOgTBrMtHQs4AUdPYw1dTstn4Hk9klWSrn_rmiag9hnMSQYNaue49Y-P68Q1g0_3wy3dzf4WQVgGCv8t8_iTSfQ0ruUirffMcWwV_VmaR62JIecbWOmwnBK0tuZEeoNzyITkvBo8OBAx9JHuiW9-fwe3iphyh0fSJ0LXQwkXl5n8lA3VJJNlLKkDUU9waZx0EOKs5ZfHQ2Nsnofq2LCyxEAPG_MvegZNtxQ14JAX9Fe8q0-1QFw1JlO51lDVBDy2FOEos7WWYxaQBO-8homq-B39R8VXctNivGZDbPRbNPkyCft96vV87nCdlNtkE6-th1K6Y527TWjV-gTEVPROlTn1LWf4FlYN-mhIquy-DcpIIGf8GktB7OiNv7_yiGxruNBpKkqtR-waqGERA2HrOAaS-MATG-H9G6MACDpZFSRAeVSeNMys_eWIiRaVcwzoBncAhUHMTnybCrcdMnqejKWmZAb4gEyMlj-TWYb_xJmh3J4TQhljLVxclkjdBRyhWsem0gFmCKBUczoH-QUqp-fkKjd_v75izcWHqUHh6nWqL7DH0BHEYljA4FEyTwa3m_aiSN88bgqIzgVojCnKbNDHuZIbAz8b-6uVcj-EYEO88tA3PLg1rBogRtitMUIWZ3pYrreRqH7vrgTlIBRNZDCKqOswZ8j-ooCruZNfzzeOFk9zCqpImSSXlebrkt4ut8fQYzViscUl5pHFM7AUEOu9QQb38raRn_uowRuD_jycnxGZen_B8TRVJAxpVTeZOZ9_zY46VM_0acwClpKaozvHlHTYV3TPZWLQrbJt_pSLTdW2oYXdQRN25hjmHypSfhG76LS_bInJ8pRyGuZvB5HdBhNwZocTvyCfymYQ6ZEkoBQ91eJLPLT058SomB0nRBmUp-5oZoD0xA_LY1pFQAxId061vLkeor-A6e_cgBRkELtjhc5NQxQ-3AznL2n-nOUDKjZVeu3H-HXyVErUinQX3nu-JN-bLN6EkTZcT7U2A0A_ALijlefSd8fnj2U_N1wsIm8et-Bz2tDV-Sg085smZaiHXACk3BySTrg54ZLL4zEmCflXJmn7wilUdpA3lzAsxZBU3WBVtrPSheBLhrKkaTtDbRVCyMjqAECZGlbZE3ZVpjseZwintF7qhtlDqCCGN0dOiBY0jNkaS3QnSQUAmJQuD0m0NQWKpieZRf0IPxy2zQi-YNKbdB3oXkd5Pd0OyUQbN8yeFCQEi0a8BfdTI7eigrUnvbhQF3A0kdgttPb0ICnGKmsPCOQJeENoeOX2x5kmlmBj4MiFyhMaSAd0SKhPhyfvXqAZ7rnGVI8-jAQam6Oniijbpm5JEFDyLEIILTg_vAcvaCfxanZanZaYGbc-OGIUDX1Tt0Gr71NCCvx8P5FnTHzpyvhEZ56m-S_QiAkmZD0sU04c7k9ICo5EnnS6uzffAy2ZN4iYcfMSjf5pfhX8ErfqdJQOeS3nVWp_03AKnel3pUavXXeJzDX49vibbvE1RUQq3QFHaDl0M-kV8gHRIaA1WarhLt6s8uKoaeaPYGd7IPfHh2Se-HPKP98lvMjEoKftFY0YQ36BEtlNG3Axegwcaqjn6asxgeaD6jeHUpSabcyicPLMfDGZZUV2AtiM_wLJvKAGmiTPBiUqDPR66MAEjjvjHCh0kulK_2pTc7LjAq7wkFGNyJahS9htbL24LcT4NDrAtDDSVGsGeA6v6kmZj7RzeXcHRTTQk5kpj0nFMoE8zU2TQxtcmO20ulBEBqJG52wL5Av9fC8X9xdqIPCJHl61DQxz2HPDaRs_7kpc6IzYFkW1dMo7PFnunFg-N1HXKqVataWpi88gTMw86i-Vm4sTlMJQY3Ub7uU6zra0XbFqShmeNky0xxq0_JqP84FlPM1S8E1847Wbsob74OwDjh6pnmTQqPrX-OowJ2Xd_wAPzugIJzylEXdPifMmNwMexVYXUjpikLdN7-2tbM9OpJ-0T-reXQAtnjHc7PTS7g6hWjvNfbOC2udPtp_Fx6-fN59-PG6Zw_c8q3wk2TL0lU_XamIgfyqbEEXEcsi4a-GgV1yBcJF3NiWIpq778D0N4RHovBrm9ry79A06R6HJrxbNYJTNt52ip4PU5vOfy9w0-qQig751mwro8LtiHtN0DAbulfWMZkiyxg0HlH_dLK_YmhsudR-wfJ3zx_6TB_lDsjgu4nL0t3SXB1IDDZmY_Nvk2VsW0qIml45bKWsG9TtTc6-mCyVBG5RKlu4g4N2Qf9mj_A6_HxMPftH2YaSSBM_B9eg6ncFoG-McBhVJu8bBcobu0Bsj1EMEJAXhAaFA7wd3Ukav-h2Vfvlpz_HGLSoqLRtBwXUKgGSnLVD11BxA7Tmyt7vmbx-mO7CrN-3DgM3au_NbZzCekNJr3cuu2vcaA-kYUidtGV0kB3YoS68VaJOOm0iuCHIu1UqKkHwPoP8nVE_Un6_xEDUj20VqDoTpExG-6Q80y2EMdwLKb_h4yezvHCzVtyKCWjLzm0gjt4RFJ7fpCCIiy0nR1-3TJbQuZn-y8dGG8VqgKwN3M4YYWBIYQt2-RREemXVhIFdBrMzAy_a_iPhmxpwz6k52DhTR9mmPfY7SDVx2Deea_rQXLueI9tsZFUavgraJSPRimxX9tTkcJcTtY47TaD7J8QTSBf72khl1a3vYJQIs3JXs_aa_C9bz1bdcD_NUvHZzPH1tVMfv-Gl3OeTNZwJ3OzMlpZE9NJulVildQKn96_i-jPb3Xy5WwUvkEBQ_UQl71KZFHkut-KzI2oTKGn0imFsf9vCWZwNhr7UKp1GNW9sJJCdH0Q3NQ9LR-m6pQKqd2Am2FlsHPrskYVjz9zlNmO25PEFXQ2uCGkEoJgxy2ayw91M0AQ0vdR6jdvmaMe5tZBldvm_z3flWTRNl9lS575jNgjKS2HRHBtNTIIttd_5CdH8IFOBLhx9V3AMOnuVlG-HqFaJXVoHkjA6H5khO_82Qt3jcmC_zTYPUPGEkREJHzPlCqZgo_NAaw2gMbtsFlhuaYWb6Xnf3b3mHdf4CxHnd7Z-9hdx2NgPCWQSujHLIcKFa8Ti1Ca66hnRau9AIai0alw1wZnhCHV-pbIBlAav1tTEwsBN4SBFXYHriyZyoFnRXNAdKdm_yVcSwSUCugCa9xXonrb3i3fqXs_HBe86E4-KbkxHlYsugbcwwVtARW0GDbeSJCGBBd7dBCt7rAd9Ub0IQG4VZ3CmDWDWeVnf5Yk9gcBJ_Ot8Pe61NxEu0IIAk2MVTFoQKHDczIs8bYB9z0rGstzms16uwwTksnLTGjtiWcy1vAUbdA_l2nNNN24jPPOqjpUhMIqbokZA66LkDbae6clzcfn_gNxgFX4yCJ6Z7CiM6-mpvDP8mUqGLzlchFWBmkTIriTq6x-ID5WAexrNmBmtqOOXTw8g6JzWcmydnobA_cwJ6wWpypj7WMeDbeo9AnHzuL4sa8aAEHT0DqbkEC9OqmPFKe3FzlaeLCU5PnVOvzI2dzeLi48pbHMfu4q_3lRbMDn3L36dfSf8kIhK9agIveCOTGXb0X9cRhGtz1mMOCsKmXWieUihU-7YHsz-tBMyL2ghKUAehXB3vbA-qyQUk_s4KqF_iXAcoIZEj1xaHVBQyfSq1s6S_CyTBaFRoN3tbumvtcqmhHJfMPLUYHnVTL_H_juuNqrG_vZaw9dWM-HFfxr6LMrCU19ZdJ1JA20ZwnlZH3daUuU1UB8TQZdZAxOAl_v1nDkaKEaNYrky1EbMDTVP408-iODS2WTx5jCpM0wfqq_sObGVOmmkOHGFz6C5ZLxFb4dMZ49S8Z3cqV3NizMGdUnyvk280B7tpSdfe63T6icy3cpuDxZVDoJZnGw51CreBhbchNw7sIVCCMR6Ncg47ngevfi3xrt_iC4WXphRuZIFWnZIvw3NsWopdshaQDIRWAvMacjRwKPZzDm4fEmGOL2B2sfisii_QcEWcP5n4QZzDj3DYhHTg5jphXLXoJY4qNoh97s_LPIboPLbtMonvwgR9LO4aCkE47OP-mBfIELX2Bkij-LNDAPbnDKWa5B6UFzRwf0hXM4guU03pFfDT3K-KaYEp6kiry61mjkCuxZfXOngTSjYt0Q87mA2dFlGpnP6EHPDAF8zJyZmS2kDNi-t2w3GXLbAg8rZ5iA9_JwFHcodL1smc4xxFmJ8tvEG8GXa_JxMJnu7BIzxyUXkm-0gbiaMvJZy9I1CqNhy7dN6xL2u_QBQAz0ts5OI1NK7Yo2nzlqp_89MHRTIOuN6dPo0le0wEwRaMH--Zc_H1arbWOn0WGxfFIe4OiaX3TFSpQNivMwOzyFbIQn55jcfAWiQjqkfXeO06UJj9INwo9Gx-gsLrzHD1x2JrqtOPIVDV3XonNuzQRPE6zOyHqfLNlJWOeA2mt8I6_Gw-ChF5RxrfRxqrF6Omruvs9YmQOIiywKeBINkwmzaqajgcFjeUuBsgKsqSRSpxE6hC6YqHkrmGxfUfj071-oezru7J1G9GtP8NSFeXoBS5bG5O1Wln6FmlAQY4kZflFjo-dffhYQOeQzVfR2ezkAiOZ6fMyQY_sxdMJDli6QSHWqfLWbkkrcKVGAHXeQzNS8_P7Em3UU4KHU7JTPVK9BxR7TlfBK4CkPZRuJxZ0NAi343J8lNptWaZRJm0V7OZNxlmJ52X46QomCMHjnXMGgfhJpkt2MyhyGGl4pxKtTLIZJNzh-IBnZCu68JJgfkTYT0qTEN_e_Z6eXvLjwwQ8mid-4FGETLywIQ6lbuuMHDqs4hMlGMUvCdvRDXKWEGNshdDZb4qt0aj0PmijkIzu-9UakZC77VCkMA0ewRUtdIzkd91VUIN-l-BHPUiBLAaRNGV4pZBJ1eWJ0nl5FmdzYxpemA0JAy9n08NfwO_YS5-jYA6kBq4JY4MR5eNpK68tIMRWhlakfXK9nAU2WB3FoTfLzVsQUhvgGgSu-GpPGqVVGkkDUFTl3fsrxOgxie-HkSXhQ81WDB8KNFm6bGHziUtafkSPSLfJYeRezZRZQYeAk8FKpI9UFwgs8lrg0CWpFEQ1QR19_hxFLkRBaWVfrxFPgJIDPcrR3rjwsf6ecK9L0iFUhmZWUGkqqSKZdfe8hBaE-66nGfiWnuzGfkAFKT4s9TmjhUnw5PkRlwqKpiYkKk4t6R-q1by69257UUWG8egAMC1pJlUn6cohP2LYUzoiHAHr6l8tswEgnv5rRdofNeEzzELqlZAnyebkPVqMwDG-4keTFbx4q54INgAe7g0LhEzOb1ca27914OPR2gYm2-chDxUf8rQVKliycv7OvF6x1qHkBIAa9S-jsUIBsn9LFajzD-5wBEIHXKnUefXYicEOaCWlbkLhlRBeTD6rFNDMns9YartU2-NoDrVXp11syp1EgSsmT2Ow6LT3hVnCZxem7NCMh-oL0-2SCnZYsDR30Ad0Qe8R3Oh1a4q7LkwA1phH1NVGwL18CWlwfzSuE7VQJ-bMA8bBepkKzsMzMXVxIXudXaiMgBp4KY8BU7o3Vttf1eBO2veS3gq5HrmIzFlql2Aous6esqSNal0sdoI1Wear121RKutOomMZ2B1f7AjPVnmKblF5fgEErNyoA7is7CvSLnHrlSCf8OiWp0wLftEe3-0UPhuyePJtY6VkVhuGyjJVKYsSj6pco-JRhXw70UN8zhmZTQjC1T-OwZM56CysHDUyUzFxGjgAE_qcvFY3_-tO6JPL0Ly4SK2mOoHoxgi9Aa0P5BMKW-FQBkfA2WAGgw0E2OnCUV7gfNBmd9RvAFyWNQ2wqLPMdPSZqUe310yzYBCn_htOA2cOg2BESgic7nul6jVuDSZretsfhWT9NL1PLujNoNs69r_-dCcL875n1q7Na_xDfD6JRiG6NDP7JKzc5fFsQt4mo8OUnyMPwifsTYz1sGasoPU7bQqZBbDy6-Jp27k0scaA-GOmYVs0qkQdDLgjQFEvsPA1bC7xxKc8Vu6GJLNMlWrK6HIKfS-3QlAPA5NFbgtUxRN7gCoeZ0SI7A7J4gV6Ug5QwKc0KHf4g9emi8Ce3I7w1B8Ii-ttM9Y3Z08PX6Bw_yRIHbbxh_yBQZ7Jg6Tgjos6TC7cMlVCT1rm-4o0ZXjQ0nWnsC8PQSExkGZnkBbVS8UkF1HefO_pdi8rJxRuhM7lHWmkGX_gYyJX1h0dmisQ3MOkIuxznivfLJgqhAySMECYmS0Q8UbaS33lpu2EQgbkBHCi5hSmOGGxAB_McseZ4O-3Rq1iXoRTk_wBLIxvPJbTeNUqXoTPrwPjRZNZU-2IMe0rS3rPQZ1huXIrQU4QSJyO-3S4zKldguckKGomdc_Vzf4L3MKWMDTv3CS_c-FlMBVIgv8nPgas9tBeg0RVDQlLzOqKPfeX0n7rwe_ymzoM5dJIuyn2ct6aUghVFZ0pVaZfBbeTgGiDhTNtb7YryQJrZsy5qYETLaVYDx3DybiKr5OWKi_3x0ZrUXylM_kxXahgizP-QVWnhUsRQ9oYE_lmgRUuH6ACTsSj31XOL7a6ntNieFmH-ro8LtcNlEPk1tVxKNCzc9AoaUSKrTHtEM95zgQa5tqTVCdyibbp9bp2EUMATt2j2ec0w6fWz_a5YwnbnRAgl0oDUzaA-zO3qTYHrwIa9WlvdY4tMcW4jhMVx4RrqdkJff_qcbUaA0xhgpsF5XdK465k99FgaReSEvCla511ACX9GpRVDVYhDeiIskD8VCp-m5EyXON7adMkyg-Ux79MMKLh8zYrG0lrVB-e4sFn9rwJM8spYgxIVYJGMUf2f0K-dTOmijp4PwTHEtDnhkrI3To_tG0S9FyceG1qPtnGXYUqnpBIQTwaUtAKTRQZfJKKuIIN5CgcwKcF9yfN_U2KWkAllVp3XEze8PgeMYygqMes2UusSdWU2f1gZHvCWSWMVc9XIKzLIcG0VHU0pnSuTVH4RIiqWokWAIEnmCl53G3v8YsYSWGr4l9xZjsFAzohO1mjuAPlGOpzhUTUJOhN4pTdsP3cmkF1_5F3gLE5u_XyqzXT-lhRdwg2gpo8oEZ3MXXy3wINigPGXkTMwd0yfojiH2G7kLAdwa-t2pUCHEQsJcxEvSOdU-i7tguaHrboYYdkdrc_4r597zUd76ylJn0jzl9r5CzfJz9zgo1k33jpPvAJDMoOjOccwoMDZIC4rSSvbNR55s7bgFZpONEMXmAnC3JudO4sTvPFwnEyclQ_T2TufqVdA8fcHcxo5NBXpAYh8KYmQ_6kHycyTgudWPxw0E558DsBXgeUlsYusnxG04ndL3ZS8LferrS0tzylBRJ8i3KRg7TqohRfW1kYLQAHtMY7B3Ctw5HoXxrPTIcr80DVb3lSfE4wZkjl75WexHl_AANAiB_DAwOAYlDaQNBr54A07qRlzpNoW4g9piwl0JTBy4abfxXeLlzaECOieAU7O8liM4ebuHnEa-GNonuO4cz6fWeDASHoi235_8tDDCUxyboksjjD9NGWLnnH-U7V-EDWyPR13zVnQw9enwzk3jVXk052wN_bMrsZrhYUu2zSFDdYHTpQLmmu-9E3OsB7DfPUGZ3WPj8DMWt2RncKjS3x0PdKbYfhyWcdDwWvnVZrcBmEeigI68Nh9toMTui_A_S3JwJb_19HxJmFoOuEU851mBx0rmF7qiTYLvgcyQx8yO5QbVR78C6MQ0M7nUc3x1J0gf0XH3G4a2agYAj4FpRTKfBxz85KG68IalqkWEItto3qjydqWw9xjyywFysKQTsUEM-Cetl82gT7Hl4H8360LYBimvlQ9y1S_7AK0GI-NZNYGEPsHEhT1vlHjf896bN46ya8JOP8bdAIxv74X98hSjygfq3GwILXpang_-myocUds4lN-xgfsBoJHdHEMP_7SlwTtM4PJ7T2cfsFXJjRNL25FcQbuojW02hm5maqDP9EOWcVsttUe2CgUwREeVLTGYlrBQsVyPSogVhYcTSr9Jo4ZvRbQwoeLP_vZcTWr05T0s-9_oc-nnAeBecvlBPbY6la3zousnV01Z_i4yvSlFZ330pkNCmuC8lJY4-2MZcS13JgAPzqt5tqJxKzgig7Has7d15Bojfl_DfetZXxfrqeiOqcTqGMH4K34Zmlr1lVpwtr-ASaO-WOuKuCCuCFyswMKpjrehBVcKS1zDzxjIqPQOFsY2kq2wSJRBEMT9e8j1ZME2ZOFR65lTNScV0wBkwE0pqm2aQFwq6dIR_djwO3FsOI2oHeSzuTUk3mR0mdQZkN4JmMRZMeLC5l6fenimm-kLvtjvjAgeu9gNFTdFhKwt5auPTXFVHqDPLzXnWfntXHvwnKbOQCFieIynmiTLRhQTm63A4zLcL1K9Of-dP2XrdXsDE_jQpzvLZ8xoXzFt5XsoYKRxoafKDCVhHBOEBbdgG8uBi57Qt4CjE8TCcKqZVCdjQbCVqWRYRmmbIQLQ3i4i8cU0AKBTg1Rkr-AC_S8gpJvtSC5ekDH-PXs62CDanDmxpGEO5ybvT9bx7E60e5a7RjyzN6w4Zw-DpBw8ecg5-bmbso47gzDjSQAZO5tGWHe9P4ywKwYNCiNv3gLWzdoGJQrR-5dlrByNfe5ZZxljH-4DefSunfmGBszjL70fIhqtWWX8DB3SAtkkQj28YzRMWSXsURkGDSuve1GzjxetP-DnfhfmKJpJxx_vu4g3fiwy4LGxc4se6_KFOy3Kj69zGK853rS4nGNsswTZ668N18FCQ5KB7EXdG8r6L7umqr738Mgo5uSmLsWegREWLoQRqIlw97hkhCz-zFv3_gqv3PUKs1_VcFs582W_rcVEYBol5Gw2tcldNHbiMqGW6wv_CVDBAo-2WNhc1qFuVKB3wBmLpMhBrXF9Tar-2f9YPpN8AJZuSr-PoUrzhA5Z6SyIjDdwK1k9E-AVjJB95Co2cdMnK48Ons0oosa93DhPSCjnioqbMIaaqNH5Q47OhxTECmtR3b4lAFO4QtBp1ET6YFQmt3wXd4wrn5DywJgYR8NdqzFNfW5hdSr6d4Z07iiYgqWCsg7Vpg78DjQ0r7tE6VYauVao-k8WDV133Ki2k-0Rj2zxrTTu78KWacJqBcH0hkMMTROtR1Ms2nd-eDNfXs4-WvLCCopJRMA9MD1Fm3eOSvSbRPyx2b_GyN7yYaxIEyQ7ow2aastYGG-1h8I_DIeT-clK0R3teuT7IsElkgsqOQxwcrpzb8G7cDQYGlGVadNQ9dKdX8rbj2BH68qr9Oo-UtQq05-HUOLxVhKtCcRiBlLkjqP62K8u_8MFAx6q1UYfY-s_joKf-_vuX3-a6eySUOhnnG9H0k7KidVEE8vYVj8GqePI7JEbi11PLJcImiBnWX8uKUvhiE_CfJsEGUnJQg_9pMBkzEKK8SXn0jUMOQfX1FfFQeQrRYTg73UGE6z9-q5D5U5HmBswVWQNX3ChRra3bHX9VnLpPKygsTcry5AvaUsIpCwjxxzqwBLs7txZls5g1ACoM_hZIiL4mON-98OVbecvQRAiSw5-3_MVzX3x3WYlzzH6RFgSNQgDyapAqO9ZYyss4WpxtGRw0tDOIDlUZteUvj1ReVNEExAiI7A81oMD053T0LgwkXDUuxmCRHjXF9hntLAcqtZObPbT_q-0Mz8smuDdj8Jx-a83NwoAk7kvmC6y-iKV2KwCZzOISP89NHJGA5reJXJodSN8xd6REUvHCaYQQgIEdQtTJjR-ri2iA519NNtDj7yiOiS4akqUAVOawfI8BoOYlTX3X2NRiksFN4PYBSIwUUvRY6ney2bVWZKiM2uNNdU4cxgws58g_hzIS-1dXjoe8kbxQJbYxRfTFa3952q7OcRAeP6DdpV4YfwFBYf61Z0vkrkf4sW9dfhgAbYiTKoLNx7U4i9HlOX8D6X312tv7-DY2Pt_sS062fiNiq6DUfQoZwWCjA4mZl3Tfn5geYA_innQyWqBlAdxyCOt97-wUOC7lKuAPxLtAYYttO0jmFok45rMzCKElHim3RpGe_o0yx2nlU_6GFmbEA_8YtxxG-w_Svey0hnszTyynQlZxqWkKXgMryWJkQBex4pY89JRLb0eDXnDi3eb-9SLjqTgV4lI9PQkW3rFEhfeh3zq4AdSTjkKZHCqKjpQsFB2IGTMp7XK-Ay07m4TB0ARGQvxYMHC1zadlQRxSnz2ynxibXxQ9qJte1faOHZypgW6UEDSQHUhS8rpXS_jG71EJCIYgEqzyKT7sBTNdIIriT2-vub4glQD_ekgLT08H5PT1f2Yq2U-Ad6Dq1YMLIKxoNxheLaDf5PrpOZMORrMmk4YANEStYh8hKGO_kFYxCjWfsY_r6TJU-ZaX8L8sVLRy40kCNnWbY5ghGK8F_Yl4NJNuopCTNqfZhtdaJq6tbAPhIupIdPv06rRCL7c-v6cBVjmNhcMzVdS4zzei_og_ReyCl67JL8mc5JoSKKCesSs95M7kwd0VwJHI5wCgX7oxOrw3R6KwBW7j9xWn0aDYjf9xIfmZEZPRNiTyPeEhFVnqbLBZNr09Cads-v183I3vl95OMirSPYRlj6wFMzFEfU7eLosyMi2YDOLOCVVfbvefRS4lbLho4jjvliO8CR21sNQUxD8JuH5ZyP3wFqpNENHmkP7kQRJyopcUq4Rr6dunv1xuhPI1PcbRVGoNa5V3XewHaj4Vi7mf8C5G3DnW5BPmAf6LdLbk5DZ2QoBxPOL0eDI0xZ27tDTR1o5jONGxali9JSSJvNpqmOVRbpW5yLyCldhZI4BViNTSDL3mWPDgFvTokA0GJeV7l-XtHMjRbWilHP3ekShRkKDtVmqDNgufwXPBwkbMTTqAZ5WKFte9R8imvokQnAbOXCuf9RGn8Mbfb9arxzdcGP-iKyDgjX4qKJUlYFN5_8Yjz-D6t0NyZtwTgNkjlLU4Q0-bCQiiAyz52zp-p-AuRyQLg1-wNCer28I3z2AlhY-fvux6N7siUAUHZTv54m-mS0wBl3aDNRjoFA3lOflkk0Im0LaCEX8onUDl2vO4f0LHnWIXQ04ZHwtagbEYPAOcczE8ZAlPu401dY__y6KnfzURlHWtgAgiGsbOwFBY4EFhZE55oQ29wXYJ4sST3tmRnRqJyu5rkM9mPxqW7JJ1nPWUfKEljXhDR7_bnZdlXQuGQQkDS3CX9LJ23LnUCGwdOVc-3mEPF8rIlkGyTeZwZi0AQKHg4vdWtq9GdABok0_g0PQwVQr43kwLL70_fW33pP4bgpHtdle9mcPLgEExthtVz_vvzRWutJrYR9E613vlo0zz7uvHwimg8brpo27Ocao1oF0yRY1o-gLeDgAAPY3bOnQwXL1htZpVRfi2Ms_EgCWl-Ki7xxGwEnYdtAuVdCjxaM9TwoCl0exh0_oJxWgTbYQYdBkXNWMJLdEwp3wKKMAR360axIGiayLN5aEOiM7M4G2IT-H9OxlO0xdjf1dqioXn3avhEWcRHhB2IWMD3kbgp5Kx6Kohk93JwoeeRdz_711fc9QtLGPEgXEscPXpvED9tt60c0eNZjifomEHy4Me5RuMqHtkUIW_ENmiP7OALGcGJPD4nqFGR7IH-4wjv4nHv8VP1s0w4txjjs7sZ7QhLk2Da8aFcmBlR77BWuVOOidVKlCA_qImkwUrZuRrCRvAOuSnpQAf40n89pMJJgU8A3QDOI8DR60U9hV6tKzMXLis-lWxZc928MUtxqHCzdr8Sz1ArXPtDferk5MjvESkt0maZVL95qO3dJTB3bfqNOKcyeBzk6q-iN-0KQBv5PYxT2YnRCIZg79AegTsI3g2YHihPa_ExtrqCOgUQos4SPpqtxYNtMwe_0GaglGHOfMhp1zfwv_k3eSSGMfSv1kNDw378g67rzTHZ-PIQ_XwdFr5cfh6t5pfyljb3PmU7g5QCb5M3YtF9Q0urwpZMN7LKTNY3v7pfDXQbtsuK5LOZDreqmYDrq3lsLOtR2TDkbcrJwjCM6ZeDmckxKlXNuptyGqeQLrDMS9VMCpMdysfRQYnTUCkAzdAeZUvUWcSHL-mB5_XdkD7PwUpUX5VZfz8vKRx1Zk22tSq1t2j22GUB2vAPornLcQ1cVjtWV4ry1mDlkfwFt6H90hNnnCeNw6EYeI2sLe6YwZl7fAdv9MiHihkU9Og4wzu9ikiJvTDUWQJ6pfGGzgcCTL2MTBMlN8pIsZj6jCSjbb7QrviezR71RV1952593fKWScyqSK-O9r6sqR_rCn5U0oXO2YLlH1ZpKT5jfJ5ooyg656ynb67y6Wgvgx2nFFXk-wInamPHMfXBQOB-bsOG2Z-55zKJNNZ78pLgKuCbDqIVekz5oxh5Xxup-ebLfRZJkC7tiHP3OyCUOO01_vtS1O0YU4a-yZk6m52A0E79-vDf4Gt3WU4ZonGonuK05v7OYufZxnMeOkozwujJ_bUS9g6mNYeqwKh4rrURLs-ZYplvDVSBFIh_0A98iIAscA1QcpIqWnCG4bkUyo1gJ5g72rCjLbXX0MmZnyXNwkXBkUQ-Nilo7OyyIoG1_vHLUcNV361AMHZH6vgTzpYmb0VSbjh4fy5DcXEFUt8SiB4ryPXmTZ3QAez1dDGAAGB5lIT---AvRbeRDoveK1eWbOz9jPUAaNBWtDkO1etizbus6PAUpGd44DkEKdOZ-5rUJDZUTsrMZ0Fqef_tIcoNKb5bCNIaYaDuDRrIBlPIT48BJbXyvAfObRMw6PWEgCSYfyUPNocjC32YoxEomZof6N-zbCZ8BwOb16X59fF5WzpWfC4iKqD2aUuAUVC23-goHMWDm5vgZP2LXT3kbKtnQqL3YGraULah6AxIh5p0MPiLC5ApMaEmh3KVg2LLUZjDG_z0d-fzFOuCvjaiBdzlFyBUwJfHv_wzVqwj5JfOe8c6FuCQYE3cXG_LXHQrOXridtIKUdtFkJCD_z4aY6JTVeTrmBreB3jYDY-4ISKJn7bSAka3TJzoCJE478FA-wXO9i4uCVz5qjFx2igLVPJqyepHuk6AUETDSwdwyj9-U1LjN4fZ2_nJHlZQwdaccHXjySGgGHRVIKPlDmzvzv_f0PFYbEIuMxumqD3WAd184sQHXUsKyUgDHJP644nAlZZ60IXizV3pDTftaZL1tt8qT4fSdDggreYggNtHKB03agRGqX-YORK4_eQj20cKNeyKGjhsPOnfQmkdbu5ZLJ188Va6tKR-TU0UXlvsRYoiXeLS76IkPMHRzf6EncPRKzzj7ujMbNQR5WMaFPWyTZx2dNZ_xv4wBaHTDfDxM9CNAsIpg-IWKmCz_697RrW-uSPMVuIgfU0jKX1hWgdzI8HzIm7BRRp6U3tUs3gPg7WEsZrnOXbW9NU_d94Uwc5E4Snt8pCrWa-HRwLzcn2zg5X3SWsN0eZONHMmCn7EKtzXG_NSCbcbgFs0UDfUa6Z83tCPm3doGtbLDypJGQ-zo6sWFlVnUO2uZ6JygyumTepG5Kw6mbNDztBuYYRIN-MfQlP8mcavUn4cpyj6FtPKyRnymIVmNX-VcuqYSQlgqjFbHTAxoXvEqSo3TlGTUPjL61blFXFS7xpUREHu7CoCIgD_9upcuDnQe4MCfyLGN52o3LfaorvMR2KrA3MGCHl1lpD3Jz1fCKYebpV0Ps8ey9Lk5uv0trxRYMllMajkFO__vvqMB-QlS46aK3WvOm9xlS0blPQMWzfrXcA45-dUvfn0cMCPp1rTyR3_oDaO7mvnosV0AwV32lp9Krea_myOPDi5btQPH3sEPBdC8nNkOueP53ArrE3-P2zUkUV9JEIjX33JWn72ZaC9NNWXMMo9-gZl7DUPAZh5h8cZjMt2ksX-AaT5SoDNgN_jWSoJ3YbG17mBpuMM6jLc-AhRFX18GDk1CfaPORFvSDCM5NMeNOEnIa8DOrbPuML--BqwRRuc6FNc81egJsz4Rq_nNMGkt0tM7FjibP8nc2pAM8u17heJU8SG3RF0KBsAtG_fZLOaIPsyNlpjEIZguB3KVHCSL7Vmtai51w_IVJEHbzSiq398wlxZTy_opZ28RTEJeQmnG4Krafd8ZGX-I5dAKxXJ3v3SQAmIfwh9SbYxFCbPDjtwlxOF5bdFs0ukdxr189mzzC-vNdz40-nsFOx-8DkwlfX2KPWWu-bto8eT0mnMWDapjZRg-ZW72LneEpBkvL0e518krZcvzqiLAFTtYiC7Lkii8-rBgRT7KohG-z00u8YUUa5WVhNBnqYGBL0XUKUGVkr641Ki5s3fuN6GvlQI09kO_kCoopFyvamPDjHywjw6zqNKmUN6yg-cdLB9Vi3heUV5kIYpOVBbQ7oFta9m09QnIvWbnjrQbC-Kbz88xjYEsL4HMEoGbdHN_xI-ys86PUsnyb1yOD5_lqqRbP1KFDNlN3zhkAV-zfs-OeDyZlqXFCj_nCRBR4ydqTigxnG136-BWzn_0_wSLH5uODDorSRJO2O_LISZ0JaRAxNAv0ZJu2afvjNcYPfVDyScWWoomBj75vV4vG9Fj4KAZAIhZ7A95Km_agFUdhVqC_z9bqvfOU-PIHOwD5fT_salOImi7VrbJPMzfRF4Cxz9yabykH2zxJMI9DdlIoEiPOnZUadVOSMAq4erIdApLBjNiSynQEqN1TuMHqN2mzKjTmbEdBDTqQSSiJjzEfqlT4ayrj5plltitroeNXyktmF2OQbPzARzO5AsZdhXOoOT8YTLoJ6xOaEQn7KjwRu4Ge_UE1P2pKoeUVxnuSe7ek51Z4KRNjkeTClyT_ldcfULPfipnAhuL2EJPDz3KBCQsAnF42WnPufmomE5exKD5exhNjJtDaugjcN-S6CQKPky24GiOftiHh8vjvdmdMvCR02flwarP0bxiTtDsSlwbbOz9yP11s8GL_VKcF2DrpnPlcJvcm2Hq8nXXnPwbK-ZFAFPD311QNXOO5GlMRp64A0mrlyBfqvCiJLUWM3wgqNOSFz6IeqpPK5EEYp3lT-VgtR8Yua7M6KBiJquk46a2H44uX9GbjN12lfb85zRoyfb2UFQWfft64a8wIC8v4Mkii1osrzgmmbJVhEd4NxUsMdWs20BQuRXuuRg-c9Klzg5V9WjUfCvcKpVSGW2vA0oI5xfzQjNZSYNQiNVktcUH2ol1nRjqMaTKB3JRNeyzPbm51EAWaSFFYOeH9I7Zp5wzX0GcmahnzfuFfbwVYvZCuxAr41ns0RMMss5GsGscDicNYxME8rWydjIH9QpCoC8HSbyizal_l6eFIWX89UHrbed6eXMcNaJqXXXSN3c_7qasX-IGdaFCru-XgroQBubOwCjv_LunxAeNJLvR4rwpGDUlS3MgXBUz2QOHW3czv2zrzRsnQvWsctGspBe6twiQMBVMBujG4YA2f6yautFkr1wqB-lBCTwGe1dUK9YKiQO-PUc8Q6cxjKzD6bmeLTCiREIhEjy7fewPVZRjJD5agGq4VaqM7SsjwQ8bpViGsEOKE6mYNdTNoUXWmtbhB4oL0dD1HSDp0cJsk8ZqT5tKa_2069IBMFJcGcQV3TMyDKgjL7FQ2Bi6vV3mydGvVPUnsxxo1TVtAfpppKEz4Ave7ZBag4z7SmuVszQ1DILm6EtCa5qpJNh9iBONTcXk4ro_yUM2loxly-zm232ZQR7_5xi8FFMhLHLNC_S2wm1orz_d_R6qi7eWJjgxF8emM1NM68PXaFF1o7KYIF9Fq11bql0sOnd9ud8IrL0Io-pxbGaFN1O9-jljosMkvokVpJ7RtlyMXDdeCYYLn4PyBcJJHwxAg0WfDnuFR1cGbmGugQqsLATiDD3CQ9uf8N-9Dp61PQ0iUMVceHjgvMNZZHVd1UF65U1gN8EM_nfjfOgJ2Ngqn-PSekkc2y6MJLSRHzWEwpRBd6Txo8qN1o600UIGZeUGrzqXsjTqjtpU65JQMt5DyatUmSTcM5L1W2o3YekmuvdcqYVpdD2fQ0aB7JeMpldKCmOvF5Xo-QxCNiAQG2WbcOmkNsPXCd3bWFdtdXQrffBLxqMUWJghOdthIGVTRe9XLJ6eUgD-X0MICMb6vSRDQIFbQ9ePPZJq8ObOcupSNpVvbEBPZPczxuL1foWmkN3Bko4pDLXbu1MVs8aeQE7aNHW1tcjn28RIkdeHslYYjsnjTtRwBZUFRewl21fw8Nrz7lj0Ix8EZjRpoGGRXgF9xVu0i8GQ3jfAX0af1CP2nnQrUyNgLcwuecXe5-MYHzLEYqHusfVYlXg1zHFHe_utbXsy9-zyqNjfH_WdV8y4nLxxQRh0My5bZaK8-gDQzEwPlghMCEPNXPu9ftQNW-AWmnkPckZ6DqKd80ePsLThEupxTkLn_29U_n4tbkYixOURNCvx-TrgClJGRyhLbbbbujTMKudQBRAURcnCuSchkxbOyCjZA3hadsg1GNj6q2Qp9yYPgUEQPH-5rF4ljAt1xMsjSyVq3kbB6_aA768_IobPP72OLCeuSnu9eJk0TZzkCoQlYVBl2ITuNHsvT9ow8U2i1N8DqklPY3-MnLD98jbDH4i_Wlmw_Ff0TzicL4q0gg52HkQoYeiAqxJo-OTbCu6Nb88bGl8elyl9UHecEMAQ_8mQp4PdaSviAvr8IuKbzz880wZpYuQzyc3RX7My3Beh3ayq0slh6NL2BgfquBwEOobEVOtILDOwIvTO5VRvKbt6W3v81yqClRmOAN79zV5HsKS9PFR21hPCpJFQJnxACsqeTMTWyIxLMBNsp6xeUWnPwxnLNyKZhBy21Ba8DAnjABSf8yMDl73cxKN60cZ4gphcMRDHN_MAxk0hiD4614H-smY7KjvU3MQ1VW1Mn6X9jywhpSoXa_c3UNv91nhFKblIP-RjyX4PDk2NRSjO_sFDL5nrbohYjZEgDQj0zMHkJgXVpQDqce6ZccgEkUMaZ9fd9wLwNJqbXjEzJJSYWFzZnf3B3MFnBbXUQK7UTgRmyHl4QwmRHURwMimemPRAENFFE1L0RK-KQ1WN9b_wFNhzNJstIUUwXO3Z5dtPWp2DPM62lChzv8WX2sLmVUH5ho0rkQ2Qz_Tu-vkq8pTmx9BSRFRksBaV3gLym_aaBQjWZ4I5GAHDYtEf2A7gLtfdEX6uQu1m_Mkt6o61lvuBcRYJnUuRyMfJw5qzJ_VvW1wp8EgTMZMaHJKdz9pzuwc0cHYq3NELlROG4yV8h2y9FmEJTSxfCdTgTBXWwusL1-2JOJ7Z5puVTd_lksotQB5j4tLIimA37Z0x-KltmLvXke0TUWz9On6l-QcUYZYFz7Noro4MSOuQN28E-lJlvbEsEfY9iprWMmSP2tp69B_q64AoJHBF7MxjzVDMtctnlSYHLoS2JmBV0lZyXCsEalQ0WkMkOFe0GxVDQFzzAPLTBKg3-ZP1nMWRT7wm8cwFfjcv8GLiHQCwb5Wo04aJgwBYdBYSZBAe62tk6da1AIQ30DqMYLbK7_I7bojfCfeHTDpPAGO8MirhMvggFplF5mFuOC1JdxghJ7rgkFF2atS3VsiyRBvMYYMSMoHVtSB3shsnITpvQFAks6nrW8vo1D74V4inZE8Bxv72SeOUCKJ0vmsVdN9qcbsHd3rwzujGdWwF-xwEzdxFOAyW-V4Bg6pGRuJvFxqkYsdPwWwpT_Wc5xVHFch4RHJr3k0If-TdjQY9GvS790i1NGNusu4KSiCFVUpEKksRUzhOUBVpsOfejQmZVeiOmMevDJrr_NKVh1AztnQRrh_HfZ0GSB5sdXFEaaOLELzh9GM4AdL953yoR9g8KEOfvg4IwxP_0VieFmaI943jvGE7G2BMnx9bDkYFePDhZNBIAMVGA6PNM6uZvaBB1Fq1NbMYdXaTp0x2iq-te6b8jNu2A8M3XI633beTrAov4XhAtXybXGITrZE7FIp3zZpkpd4ZFljWJug3Avut0dE7wnoxLRlfgM172Ohfr9kKa6mX5D3o-ydNrY_Oi6ge4NuS1ZcK6CNmjKrQeDCabN_4XdaVNJtLR5sD5KxhdK_KAKpnlxtVk5DZVU8qGpMfR6hjCQpNpFJXwKmMwG2k8lS_wQbRQATwH-Avy7COesMN5NZITGVOPGLBr_11y5q0sR6ttoKJ7QHFTxKjlbylqu2ZQz1rExaRGUvodACaCU4XkXW2RMAiZ4dMNoFtbpAGr-uMwa8v5kjKlepyGXg6UubuQTiZWQG5w-SrCfS8syjNm_H5gzCWSCwLFhQuzSJJxesLFYau_reP6iVP_28lFUqytldi1z9VklzuR769HmbuwqLO1raZyntuV-mEmtgjCnJmSM7IWDFZ2MuhmE-mJUUb6WF4EOKrIHBdEvUqDYpGm-1_8dJ3hbLoGId9Zn4UfPr3OvZ8FHawVnJ7kWIVAnvxC46slE9eE7UcEGlgbOvZwBxAA57PIgoU0j6QAqCSILk9kqSY49VcZc0e0CFXwQbBePkSDRuNSOlbTi5XMFkBrgNkWOKp-bwNq-MZZdmFqQWhjbGBfASFsVUSBdKLdJykr23jMn-WOwjgj9r5rI2-w9MNX4A_Fc6O34rfdk6MhX45xg6q9-0uJdMRi7zIxE94hePUggHRM1kK0QRDOV3dgCCCIyGA4VqUPboSmtmI43imtXwbKrk99IaKu6uzPROeIxh4hWB3vR182UG8Rg2Ldoq_9tDFGpBtQz1TdMUc3viGVsXyP3Us3eiIed4DbteONLspyDcC8O1Oc0waeOKVe9w42yeDQslzqy-RkoeZzmFMRMPhBmizjI9KR0UIM85xdt_-kgq8K8WD7QragXLpBBIpbWZuGtYVNzir4LBKfGcWwOBaVMlH1pBKKAJ5JAFRv4hOvAWO_562Ty-o4ad8XhxyEmi55zB3lABDKRZfbjqJ0uan0FUkn10lfY7iuYxw9Oh-YhI9r9cs15s_WFTBgLCkoNeZN-4qrbHNv8vjy-woeLWWRlCaUSL7ET5fhmIHLWkwYBPc3lQ8UyTJRckHMTtw3kL6PQdWXtNtPrw8GjN3puocHP2v6CpthTUn8ugtWYFJ4ybwCyyvKFU70hEGyE5P-m_sZwbiBO8VC0u79hHhoHMOzLMIciYuhPJ7uMsjyFtq4s2f274px9BmeXxpKNXYY9ByLMdJf67JBpmAjq6SnqJ1vVwOzX0NSFWBxCdSn8pJL8wd-m8VUJhbNlv5H0BgPAkyzCevkamM9BuFBPorUBnp2nkTiS95_VL5DCt0mBTFbwEbPafbkmimRFNn6Y7mkVhFgD8CEgpWvNfBdIo653ZDzTSQ2QBEUlV5Yp9zvFBIbWGTcf0ZchVysLTBK45zAwWuetLjuS07G_7paUPHoFl59d-XrGqt4AE-FGKFUJ7YFLrT7gCxXHCx95t4sSFK3r9BI3TspnYbt5JcriOPO1dWngvcG9i2EJEiaIdJbT9GD2ythw5RywY6PwYDMdHeiCC8c3ZknLomP4MwCDcgnW709DBUQr5ujUofPz3GAy6IKwAkH_ua9MLnWvji-BDYdOEte8T4-_gNo7rhasu8DYf8VCenqbO8Boz5FIe9gl78f7I2sQ59RaJ3K8X11vZqWTzMhoPLsuVMWobBclci_r25FEGlXUCqt0zc1b3ZjR7KwdmrT_QGMmZN0_DHAG77JZHeNKye20hnRhBGCiWbXvGq9bWie9orn7gDd_jNC5CtURgwAsmGvgXjfAXEtm4hvFhDkCsG_lw-oVCS77OcPJMkDZc2MAaAoVD0JvNSOnAmRQnMLkWQEqJXRLhga_IKyReydtgINssJEFmvWdlvYx2S8lGg0GwUAVJeLGHs3dAOFQK51dfjYuhD87WKXgzDB05EPkJWBdqezMtmkYzJe1xZBiOl27EhW8tXUGbE1O1C65-_SZx01VUi558jzZY9ct1HYWbOLM16uymLoxCkfwW9eobVOdPdxU_RaO8T8rcy3fCZ8VUHUAy32cMwF79Tu0jZhLGfq37jd4858SHlYUP3qwr1DOxVSaDiLDzJFUuUu6b0xXEzUEVi27rvtrAtf7bmRnZkX9sR44jVkMBzKFVvtM7pNsXawHoJ8-NFp1MPKOCClkURobuB50b29_LjB7Tg6Os8WYn6kZyuZ5MFwQYRmzZo4fZ3u7cAdVbi0-2uUC7O4x4XKasVixk9cAQGjvkX1EKO6cmkl8DO2RW2cFlVs_iDuU_2vu-N-62kdNTtj00UShotLcq7TGyPwGfDSrHEx2F24bRHBBRw83RAv4tufYdw5HAzqLPWBYu8fpM-rAJU1V7U4aBefNYzI0-PmLgDtmg3Y7dmu5aCbPj22Jffz90qaR02D0Ac8HiP68GF959rgAzEohi57L5BN-W9giLTZIL0WVBWtxreO6ArzW055gTKlY2-C-C_2mI7QYmmtG82LH3UYxUWQuejy7lxchEA4seYFtzU5Kgqncg6KbrXyDMV5Vmy43h4CID4_ET0FUlelfgYTjNirwczkz2CZuk7QqIojyxDz9pO8P-LnQPyuM1I46hN3kChoNfSsJ7o45Ojq5Xz0PH-3DL7RWkkWPJ3fqGb9Yje9JHaUol9NXOXpdG5SVHd4wMUNXDmAPdSLtwFopQClpuDqmIRAraczwyfHxTP9JdkQCpGEHsPdyC_et03nwEsyVwOqqZ_6DGTnFlv82c7puAyYnZfPrKPy7VmwzRvJgDefvVgUXiwZVsGGlonLogQxFOesVuwtse8DRHmf7T-LGKaubhdPKoDiKKNMh-HgHX2xoQwbVup3SVvuhJuTBlJW1wvNhfs-e3h3Scw2QcXJd8Ba53l9r2URkQ-t8OKuQuSaVUhyGrl4_W9g_UDjA9sD9lfZxO0hBwT12iBqZrosrKm8Rim-JQ1mnbrAU86DC45_1I0QAv-JU8yfz3Q80rwjs-aCBCRfAfmL9V8Mjp4qspsmNbr9bdQVtfoCojRhW8j7JFlowcXED_Q9690midnItXJpDVedCqAEg6EBPC5YoHOehB1u0RxjrHX5QTGFxqcc8RHAyKKY4etniHgD17yhOGMrS7prvW_iyK1FeNoLy1yeaik-xZfShmeqoBp8gN8jWnawDT22XYSR8muv3lsQP4uBNmn5xDcLXo2yOBUnYCMFZi1OC70RysXl4WOa6rzwq0zSt-TeJKO2a8t7Uc-sx-otxVRYGz0clZbCBg-p6jfJzCaEnsp_MuN1_Rnzrqs4T4jruMnC8mcZpzz4ztnTBjiOogyXu5OiWkyf2OvV-2ZnbNYaT4REOojQPZ3y4FoCzVb0lPn7O6cNG7vHa7X61pctK1ydZdmCMIHqzTbUDRjB_RiXIAXBXsU6DfuEu19h0TBfctQzcK9VvZdKVwLMlc--dElzXRGUeOMY32o25HF160lodtoEWV7K6KX2M9xm06alk9NCoVypw4JyNfaFnoA6xKpnmHSPoHSx0oMdjAZY-FO5NVRXxoKi05cJVQKXqZy3hbv6Xp12Ty7jKBbkitoJwJlPbabgYTWuFMwPe53Zmz2PjD6pYriT0rvoFWgKknQAWC-5bZtr5jqPaw1-TpaLXlvbbhGNGP4Uz1u-uL4yDrvh-BvHT4ZVe4mX_sN0INRHWjdVs0_ZE3magjGSb_wHxtPDz_XRSYYOO2A0VlgO9I2Q-ZvwLfiqSyg6eZK9CPrCZjTN5BQbOIGsExXWCOQ2EEAcfNjGtsy8s4cRL7nSezO4nhrlPKaPiXiDIT3MtEFiwULvjCtkyQHl_Wgou4yOWlrFx10WEUrxYhStzUdTlPc7uLjIgJwHecNjVzSKrxQJ3jqNSCXLuk9WOUfqzQ20Sn6YLo5TStdlrAHca2BZs42jQ9Agc_HogjjRPs0w-1iaByhJPibWhEYiCw8NZO0hk8SqHksaGOLPjxfqzbWbwHqNkausw1Vw0ahRiYJu2592OwOPox-zUD4uOA05kP_sXnSaY2FyQOxa-wTqI6Ef1sG24WjAyky5zpHSd8Hcxm7biCYJWhnRO5aqbxQ4L9dpSZHqioBI-woj5m8pq4dG01afxezO2B4plk_G3eKtiSD93cD4bk3Ba4pIlIUsGv2JckCWRFip7lQKozRCEmb-dlTbFuhdWDx8yLZif9d6al1FSO65a70DNBDG_EP6dXFfEXwPjPSEIklV1R5g2cucyXgRqhcKYux8bI0e8VzyjkjowWI5zyDwukQkTgL8w2k0Gbw8zk_8OPWUayvOIzdoF7c6j_gB93Bu98zDnTtdM0mBwBBk-l5zkWfjxaxB2p2ipUKr17EuDcljZNIempSfkrDqfQCXRc7hWK9sn6z44xQz2E_DvbnM1foA2JFwEjRJc_SPcu3nTDAajANZlO69XbZBPYFpY7vhTIFs5s7dz9WQiNDQ7WiR12d6XCzQwdyKkoL3LMccpgw8T4Z7R3iH2X3NKH7oJBkZK93Q5dIHTeMLA_PU1CdMnogQmENLWXOHzGAQNk8j4NAZA1XeMk8AD58kvTEghCPBpemmaCX5QOoNmOFXS0wxksBCo5XdmgnrvR9zw3Ldr5K7KGeQnyTXQLZ4bTWjq29Hkr1UCmU3kTq8j4RsCRy8EG56oO88dt9fPLgO2-2eKfbx9TD4mqOWm8fvER6Bp-eoVGDz_LjgcCwq134QMQeTuWCLQ81lQs5L2z5I38opPwrO2SFH0RdkPqrszRuusBToC3ENIUise_poqmCrAtgDZMO5QsH65sOYTwTd9wIQtwKCO0EgB2hqoARnX8IdUgt2giSe-dyO-AAIsEN0dbg4AUTSd08by9AQAdCbTlQeZEjFqKLK_TFggTBTMhgJU_q3Qy2nR5eehgc6iDBUan6_bS3s9Aghf8FCYy-H1mlg9EUP8s87eV9-tNv8NCy_WI3ddyfq4Ek48uQAWvsEFG5gutUeoF7mGZkX7OESR-o6KSbuK7A3WB1LaPIKpRV0ejS7K92y_MPJPRYv8pjFGjGkkOKA8JQiCiiTH2oBwIHfS3k3gVzV0E_HJ0oObRcWzQZHSJDGpRa_VwHvhUW6AZwCO7X22gKWEnqsRjbumQMfg-BAE6GhXAdmGtlqhBXrsNdW3votKjEsMKvU0Wb6ZHB0SMYFRs_EfnNbr7cTDw9SQSsUrAi3eTkx-aGkfGs4Mli9ARm-IFaOtF42Qt8YukEFZDe2ByGdOE8iBFuSoNZLV1Cv_5FpXgDg8oobQe7TgvuwoXkXdLBSVBaRffpkVirT8fffXzeFDJhy9qDiJD9QNXsLMLsHfoOBkyrs5F6kiSteokbNdoF-U53RWmGnxQnNgXEK4U9wRLx8rGVjRTgX4Tb_Cu_Ddoc32oxxvKvvFZp_1RGFvZDbO662xJdxFMmbiRfT8oeCG0XNKifa6UaRQyd7DfniEUDXZFrWb_ccvFmJaK-l6YF_N02ykOopr_winhg9vsh3osjKYHqBXa5pQ5eLmI1li2I_qOMroyYCTdR_c730pOdHGzqFwYTiHKDOFWyoMsOXbzSJsmhFrvZJXU-ySopW1jgZWShdXh5UWqQ_afvtZDo0apSkc280Ce2U1aFpdHQURCsmPtXK8qNftzZITESZzr4_IZxT9maRlQOJ9AM5MOcgEAwcKcv25PKUT3_gdANJJc1V3n6_yXrUAP3PPYXhxG2yrJFuUE6FMuhudYbWe0E6Wj9_Yn3ngdgdldnwR1jQurk3zgrN4LnNfbIHzdEUkl7ApzfWkPv8w9ZS-XEo1F03qKtvHQiwPMmZij8O4wywhSwUekiVydax5mfhahK5U4v2ugaCFDzpYO7yPASyqbU889Q2MFLg3djdLYn91ggVu23eYObDKKKIFsb-M-3mtETqMZRardX7iOaUrtUAK2QdVB0XfJt7hj8mgoeAo1wn42YGlIrVjdH9eUClFVQ6_u4ZntUvdSuOdxn_M5T28GL0ZipdzAAEDLN8opg9NqUMk8t2pyqdgGANh3tKvu0EWRC4j94alD5D_mcTA_ZyKcNPK-JO0H29P5wVgBq5lrapCAq7FNSuBKrKs-bgOsn4bZ23aHFO0_UZnD4lMvllA2McuM_ZMSW1Oph5uFLHTsRdqcB1OIsEyyi5hfQ5e7oo6_L3Pc2sWrb-JjgXxs_KEnlPFq52cULKfMgd5HiMCWR3HYJgyUbx2J0YV_pT5x4qumiLKYArCI9F3owyxQxMu1mtvuORbYxKb8N2jJ9ZhZo6DUtwGozaqM3pi1LAzkElhDcbS-NFGPYvqfXk9q5CN3Q_Krh-G8O-7WFpkmzZ2sF3IPzeuu_vsg2zNs5YRuq61r59b8m-4Iy2v4O8gInAkSN-1yecqbJqKhxSkpKALeGbcAxLVFEqcTslA9PMx6LKCaf5ZpbnmF9TOqlcFTa5wwDXUDZjdYfx-vVEe8O71W01O1TtmexQJ-x10perbqBJjY7AyiyWQd-xiuV9IGQGNMxKPxdgNokHowvI8O-3AI678_8rb9NVvOQpk7-RUGL5d8IHr9hy8O5AMAi3t4jJap7Oneo9gg0FUrBve0MDKFtYCJOz-SbHzpurhPV4yY9kkukRzpzj-eI6A7Ypj97tMlvkF5r8I5HRuaUOcVmJrd6NCYMaXdgGiTh8-YweyAU45H7QSm1zu0AJFssT3uyynCAHCVI3LMhAa-oRIIP05Y4TaumO9uj2IYFsdYJmNGlvqT2kV9BY268F19MEE6KAtzxTr7EFaM_1zRaDHYa1tmbhgxeA_TkjR5qwj4gQcd-zklOvEDs6SmSSTZC51sW9RrsNEMoSaQ4xpWzu1RMCpcLbpE5cemu1kw3UdptDDb-tEconXVZ3r0_kHmTtBXr4UQsD75dvorQzK_m8JNOaVqV96qCxhiPgqBiOQEXl7ppcPjFmjnTDMb4Unyym5GreyCNcq7SC_ihgQNyqmo1ZvZaOLbRrjE62RozIcOc9yWTXHYkgcCMy1eUJKnaAaWf3QbIirLAWM6K0jUIHCPjksisV6YXAn704O3F6zc6tv95T3NwGNurNSV78lhywIZFtbAvOq2jwH6GDReNUxYTP6A-Rd5gW8Ei4FD20QYZHTntiDxk0I5K7q8vsR1q8awWQOqd6VploL60tBdqE-izhphF0lVuFVGxZ1uPnJ7LS8Dtg_MDPRaeXuib_KnrsaZc8quCQJAGIUb-Gnlb7N8zydoyKHq-FysVP_Mi7ze5CR7ANMw8XOph1acqyMkeTlJ5Dz_mphbT8lPPSEW1UBI3Fqy2MAH3sCek2tTxEJBhUMA-ltsZoSyuGACSyHLM3udQjmenKhx6mMamY1hs1yQakNmSDFfZB-KNCQu2G1Fp9bRj9u9e8ZUIiBT2nIQZJmbbZG70FDcvvAFCq6JpHUmfUGzXHL1xsEpYJVMoWBEYzq9PiSBE1hRgIgm89_GYuri1_2ZoIz7W_C5kSOxLlZgh_3XWMpHmhPFu5LZ0MrJamfOU4dK3x_NzK2de_26rbjNSg1DGkhqqKzZhfVJceDdq3NKKIUdltTMZr_gmNliHpbAB1bsKvImaJ9xiOY6piFe_0H2M9eBkWi60MifoxmNE9HvhfgXIHqGX38hlZcvp-qE3nw_oX4Rhzj8uBoejfvetxGJg3zZfjlMz6FozeFp-nuMf_WgWgEuSH7W8WVnCuL5cGPn9K8hWyouAqNhKE-_20rJKoZD_QCX7Oxh81Lew1q9I6n5WjPHzA6SK7iUpgMQLfXaGiniDmlj3cVY6TtF47O0jxxy6hBBZl9HaM7Tq5q2b0850AZPh7gQeGSHUnG4avz5AwzjKOJ9xwC0uylKQUey83OE_Gca_wfxL1325bNiMciD2_DZ7SjenCEfsKeRqw5w8cVOGSLBFxMus60mUvAiMUsAzL94b7qwcJakZIP2U-ufUcT_cv8Q2CXq8Ma2D7JdzJ2_4nJGcs44VBHKTcXq64A7vYoEv7X7D50hcRehcDBi41FgNSyn5pKDNHRU02w9tTM6mbC6aVZTE69WkCc9aAiM-I7lLIVCgLM9una1HR9UPcn7DaSpBH58Phov3Rmu6pNxTgzpOgoLNpi8Pc9aF73dpE1nT42UlDo5QrHhER9g7lVVAC9gRc5d6aIulcMHFJT4jOx-x_m6NKZc7PLWVtqIgIL16rLIOiO6kTz3dLx6ExnuK9zl09dhBmqZTMfyJif5JEimqymkmeAXZc8H1x5c5gqRSrCR_hgbps6kj2_YsGFhl1FfUIxStNJxDClok3-y-JQkcy0akNmFhuuc6UogXO7lfk3Zcn5NNiQn2kOqnJvMFUkqhtuC7yqzCmA5vpQoBp2dS5NVdzzjtc81VabvNLNL8puJLqi6jVuGP1YcleHWJbSlDGObV1MFbZffqyx2UUPOczAiEZalVHaeWd_SNIlZLTOO6SNyom-P0n1wNBk2qVHc-xK0VwNA0USpU4gXAzIH8GpWr9nr_phka5ox0NygZvo2e7r5KGyHEBQ8MCBR6iu4AoYDJUxY3WNgnnYJuUEC2a4xVhGG50p1iLDRNYvlgcV2OetjpXM41Xr3UdkpjyYMnlTIM6Sy2T1N0CuSO9Q_h9JsFH1dj_qz1xIPwY0YLLjicuWud-CORr6mujz7lnDUOCmok-1B9vjS4VYzgqiHd9lKbskITV6F025-G-c5YnAlmCmBhK3N9d65fH2SjfmsIbRcCf1txwGNgedl5A6cshPly5sbwVq7HHdYhZ8guNoLtxcb3g1o7wLpWpB4NJSEvkPw74HkxvA3O_N8JvODFElY9tbMPPipMsaxOzQm7WI6m7aL0CfLx7qQXjAzYxvuGRMjQ5KbNKNGs-HRRJbmbZRowC8u_djZ_bSdhl18URbsiD1hdWNQ-dyrEoab18tBKZ9umfQ4DDhgWcTF8m_tm204WoXMRImfB2AlS9gebWbyQxV0MPuzluHmLyy6RRj-pm2__GGwo17-k8UA31mtC8OAM2o9AoW10mCIDT8Eu5e9w7WomHGBPtRO4aHgOcGVvQj2d-lYF2YLIuiRllIxt3jilrQMakY-iNq9DrtLR-Wl5ijWPnz2tWBzUmRJjeUQQFkH0kf2UulunGiTWYE5GKuQApCjUZ5mmQZ-HI6WFs_EbnlvTtt0R1SwFwQTvGIpkLYBjclA6tZ7OQx35YRJREpk7Ong18aQIL59Oe5ifCwbGx1Mgkr6RHSiUMb7UyUR2v_ZVZ2tPFZcunEje1dTKUJsCGC4A1wksvE7ME-7Sro5yWFwt10JwdUzcl6u-v2WyzY_Iu1hfdDcJlx68tK-Pme9Iv0WaSZSfJX6_FtF_MAVVjQqAhl3foayjykM5RB-zlo1maWn_xQvztVX6bzRCR_9YDCDzca_Gx9oCW31RNeHFI3mBQARamGJItlevM3VPeEjBpNAXYXkX_9u92ipJ1YQPiwsJQ-9_DuqGOP0uFv-JeVJJDx_lF8yAAg-csMVSToCwBRIZXEpBFBdEAfz2EZQlIUdsSKpnIBkQPAv0g8vfqSO5tFdbeQxUL4oGZ1N-7jp5A2m0c6V3CJRAV01U5VFm3HjsGd-yzkVoHq4UpY305MiO_SUkx0wMOUhBZISFc6YkvRCoKE9lpntLi-cnDddDaeH9rc7F1k16o--qrgwkp0Y2RZsT-3djDgWtxXyb4W1s9a7K3_kBen2gHaI4JEqfyPAUpI5HqGP_tgMDkn18kolbLqnRVnetuKlt6x43cJ1vpMGY_q7i9SbQn3jQa7f4oAWmnXrBxYyixAxlQLJ_XfLT2wTBPHF-vSVzes7vCcZpgLI2LvMShtIwgfFRLKDSzQMv3D-jToNrK_Nrp4ntMyj_tTKkPAEdhGY5BUSmj5NEGsxm27hKVnxcjnu706q5eHQ4nGEYcstVt_33sCUQycrZHqjgZpqBYjBRqXHfMy9x0O7miGfIALw_VOYxk2Qb7839gInAh1mVtsK6_0aXOikG0FzXMO2WvW-ooQlEYMVa2cmd1otUJNsD8nZckj3iZdYuHxmb8UadpQtzzrIjCcqLWtY8MxOls7D0gcqYd4LKwfS6Y5VXGXBpMnA8by8VY4cnDN2qO-FSVwfvw-gJYOxChUA2C6i_eEop22UfzxB6_x5S5vtY7v7QgTTzpwizK0BLoHPa7WgKCY2CPOYfI-RWSGFanTh07dk6riso2RVV8W_Gn0roTf6MrwxyrNmzkhqKhDlj0BxacWxeKKWF4Rbkz2-V4S76AWiG74QPwPb4tBsLyUObHFSUqzzQKgJ4C6gfLFOzLJq3yDpDUzGIBU7ZDp-mxNyjT27r1V9FqaJZcWP1qEB1OJJ8Cf1R0FAEcCTI15xyTmdYflbsuBlLBRxd2vBRSQNoBXFKTodgB5TA_jlGagxhwIis5EDK4kN1IV8UfInz06P8caoPROmpQqKBTZdzwofCih4P14ht3SyVL0TrQmoUtqs2VkqYA_JyJH4cDrBCIFDn0E0MohXrf1WbepI7N6rR-ovuDFo_kqnhN6anGjCQyZwX5yokiBtFcMDpqsKUwdD262HVpBZuOBfGXl5SXG99DRMEKWlnp9_w9-juHgiLRp34ivVBF3YxdzOU7i0ZW47ZRQS49rkJW0nS5GFmXy0K8B-Ste3NlO2tY1dz8xT4ELvB6Pe1_S4t04AU7ye8OtCrAxh820HyK3mYKaXbaKxcTo9JIgT-8Xb_5353w-HSDbQJKiralrfXPaDel3uOSnPFFfjSWc4zvyelt03Y4tF0cgY7T3E2M-VTRHZpTiYaEgycs6c_lGK06TBc8KIuseRS4HkwebkaVff3ZrZ2Z78JhXr0oiqVt_bR2YB9wsNf-5YvgwR21ZB8xtnGvM9mzszZX8eQgOGZgYLqQWfp4KjrXEO4JKLEp893UXdtWSdwMOZaHBMfwTy9xev5z4urxoKUDx7BhkqemCnCQ5V_eTvgnqMmqNF2vdJDCtBA6Crh8aKd6DUIZG4akDl7FFlVlH4bphRUfOYXMJanK_QFYuiV_4U10OZTTBKpi8PONvQ-vh1-sP-tjPAgeN0QVTEAsgNKgdVuOdK9nCgO6R-2KmCSnTtKOUlqkv8e5MPKoY_gG2FadyMNxGM0aJ6Ybqyv_6rQcgZJQNdU_0rPLuayxZvXsUhUOrysi-Ygd3-0jdVVE0HgrrYt6dzzYH9oUTZnrUwZOmwjxmK0zBgVdtZdQSvMoWq5NDROIpCF9nUHkn-DTUbRLVE2mto5g6A6NlHoMMGJvKSJWYcycLMCo4MakLo3Pfaf3BUHqTzywicltUK2LQeJSKzC4WSxbcnP6_KGkCFCWFI_1f2lg44aHSY5aq45a57NdKx_sOH5q7yo0VVoIPGl37EgIoHpo-j_JFCj_J0A4p2NTG-Q09IHMjSJAcH5bi5_ZCAHQVszClA2NB4M5PVGNQ7toxSQdIG7rL20PBf4VuQQpYbA8E_MwvZdMKANYufegul-DY7sCY06qVDCXLdtmRniiyId7QImzh8tdY1weyzZk4tzniWR6Agx-277Hi4rqGWJbO0psEUBQLFHYUKATnLAvNsog5JaVGgABJnV3JAKtD8kgjcWQ0JmktTvA7UI1Ge7gIMvP0PRRQuMhKPbosBhqkfPVQ60vhyMxYP18WuW-ONa2i4lEvoxnNu4FzW6KjaLwn4F9pd5zrvFdejAckvCW128pAVFTv7bIMfNqnAH_8pexC5iWMwVJeqv4hO80vkZQ0HAxJIYk61j98dR92rjXrY9fr6XYzqlEkdtT0wMmB9X_X2eTCTZmv0BWMpdbDC6s06NaidJoX61EUyPqjdB1BLc0am6REWxcLt5J3ofJ6KNKevrRsY85L9xmybw9yjlCtjAC4eqrxlNeUyEdg3sv5ITPtluNlnunNjdk79J5eV0pST0p6r2nOsFEdLE-zIAR6bA1ZLGvbdIALcGnkOqXsCaI6Ql3ZLH8ORmjTaVTJsTLTD0ArpJlWbmSwgDqaNneSVq_msK6AgO6bGDLrrrmaPzIWsjGXZHzY_IL06aFmDEbeg47VoEFS08hvNVddr0eI7llVHIcXH6fcw2m6uCcfJxxwTB18tJLvfrmONuZ00X7rHPxfjMq6XergHDWYUriUakC8CZe9uUhH_eoc356q0jVeAWxno5cFlPNOXz-3Bb_3iFxWITouZEP6VAcpLatlQRNLc_mOinFCdpaD8R_blntjKlpxDRFTyR4C_ZTyQmaeH8sHu3VfLQ4GkaLkjQHrQrdRtHPip-fMMf7ghIOED76nGSsk_PERvSfUJdOOsOaTdjk2Uxb4fBttDekOMVat6zqoyyTObLbuIZudw7NmPDGHr-ZC7M2cCDWqgce2LEAcmtmL5ho5nFDZ8kDXv2WvkrJmCJmBZHYfw0Jt6qNmvPWFKRENiifahjMKZA4XK2Gb-toQrhb6s85HtbZMrf-JwZiqbm9lpNLI2IfI-FrEeOxj9-tZhAiS7i1W0k9mMq8ot6OT6VoTp-9a6L7zSRg_QQdxrDNazBVc253KwlP2EPf2cH-UL4bTtnboTOIYZc6XCGeywyuWRP2vdoiCGy0vdOiwPD1k6MqGhmQQorEx9XWNzrNfDnNc7KoOl3hJRJhDRuKou02Sm8iCsEB3aM2y75uEJxap6AlVlZAu9W4X6DTb4hFkyPAz96vbaVG2tet9tpPv_gWHiJkd2VledrjCWZeNF28h-eBnYt2OD0raFm13sjaRCy2ATpciarAGZXUQoUee_9ay6OujDrkbdMubJeLd_PVO6WYDrF5rPaCGgpKosaeI9XLU3PKSOgoVsPxGR0vKLhRKiXyEQWN2S0zCpLKKvjedrJRtpyjT8GxciNYN6vmJY43N-K3r2QwqdjmedLZ0UI1-hvdUorsW9Q1Ie2ed6UFsi2Y6DwrXoz1GWH7W-fn7f7Eo9THrUfURHNOt1k-KZpfQfpy9vnOhWhOO6HL1K8hq2m7Z731WD5vavxMbzhXoAl66udIL1kB86umFiAJVarYoVPRAGcNt5e4tiHgvEU8bbZjOlzCqIRoe2ttXLmi8bkb_opCxv3-Ivvo_hOveyuctWyb1C3jv9PpbOEQeHFvukjqafrbAGcQ2FzB2wH5w_BP1ktjMsO9O4SszH-nu6FonCu-oIgXHdyBRWYzXVpGJl9wbURqSR6psuhdruGFmFkEJuB6YEX6lJ3txxbkORgT2W7xGSNdRYsZdUyzSoCPHYgqHB_pMulus4Rql46cHa1MGGLZoOVj74ND0yN3vvrtr-ho5WBtzgjmdYPsC2inrBpzPItVbShNqsHY7kU0k45kfRGosfXiRRti3TCZ1PO-DhS0zsPxwDVcHYR9zuI1b_gM0SYN_aa-u9mtGn8Bw1rItDJ1wM9i2Hkglem4DMsGBbGJABZrOGx1rF7nsbsf_vffFBK99ZfkINSVhRfO3vMsePDlH-WY2y2PVrldeOvFOyWrJng1fEYj3uhRxhen8Hty_YAbSqPf6O_VgwpiQaGoYALKrAoz5X2hgZDhUotfbeexapFcSwH-ypKBzhYAsXGiRYuoHvi3-gmg9Mj6isswFR3Sb9M1q7mCs9Oz4Ri43HYgP6oc3RcCzyS89g4pxyvKJ-zGGqwmk9lp6R1qmSX9MoV9Rsh9VT_0KwcwSV_NvlKEjM8vuggng7AYiCkQQG0eqhiummXXa7jGghhzuVEFN48fIXX77N4JDvBuzsX1rt6oeqQASaJ3M62tRaC7AkE1NB2ttyerEIiO3LVkbW454lKl0J8d-DlBnF9lVstqGKc0JGev4U-dyleheSJrOi_9mSzyKAxjM7OJcL5wAm4o--K24VjVTS17h7sTQQB7h5jqY9nIZLwwSwkPADLMyDHCyLVZFkwY3Iyr9YmRNUtfHbsZjj5QuAcBlOpwLBBphcntgaZhP6-Rv2VVu-2xPfozyuBIi_kFf-dKTzoRVy_eyLtNGq_ga3ebAA9YL1W8HCevaTXjghFz973XsV3zaLD_S0Ud_oDga0V_MCdz8HoZoJsyw-NeWF-CQBIBQ3JZ3gt8tLpg3TkSZlOH_0LGulRad0j2qdeWJu_QzhZr4sgYOQ7EtJVxcktTCLM2JEhZGh-eG5BFCRSIDdAu4Gfr0xo7iGXjn5aNNRyKAm4ufozpsIDkD1fErP379-c6NGHMo4JzdXUWp_3LHb7aoHrzctfXcQMz2PMHhI1w3O1qTBc-t28zNx1H5VTaOsDMtGPSNFZ9anXoN5Ih6E8n1H4mNs6YtJ5a_tvY6VuR4xv0ynzkbpD6Sp77Z9APUDtMO030O-EfRVi3FTWpyiY8ae2kBicGFdtArhfb9fHgjZtz7BN-bFEDARAejkI82MtOC26TR-lEswLfVkapb7RrCPLhG_JHkc8ZWrSqUY6xYeyw1tIkmTexQjPTtRwMx7_nSWoG9LJjdPgPrBWBFI-guFQyRmSjwj_tpRe3eDMLR62D0ocQWcaFy0Sq-YAKxfUmOeKCkljQ_EI7gg1d7LqJ9NvNag14Q5HrXZZMcEa7MlSUrK6XoTtOGg8SDQUC4S2Wb9EiZAKQJFAef3uYGL42xLJhUn4RwxrohaBoneSoWYDKZmjqUzE-AjfKIgsNo-9F0_9L3XDUE8RylRqMS4BuoFeySlwlZC6Uh-qYhLJ9NaV1HL3fVW6xmblcwT_4dpADGvtiMEPHeUXsBofbO7MXH3DLlSb2T4MzV_gnD8KirN2niKGxybXbnu9soOBCkJxivsuvMsWlpD35vKgFbI_9MhXomMdNmPofj4fEqgCfWLd1NwEAZRK5ZQeu23OdWSyPwAUFBeVUT0vo-EH9czYW90FOAccIPeD7qV22YEB7iuXg3YXIaWULkKd5npllAJMsZuWqQpPwgWAsz0_dfM3RdenShO-eqMKD3gZC-VdOJw8HNDwOiLRymff21cqHKgx9O0IWPs0Z2voh2L-jqivCe9SgWk_9p2CAJ1wawKRORIz-RdN2XyuSf9XXJNMXhgBo580dSHFk5WEagkGaW2X5yrsiZMfes2129OqGML_OgrAVE2A5IHLYID9W149Kem6kDCTTrNBNh0tq5ORChdVYTRSL0_MZgG4gIzMpxlimGQ1bqV4oGy49iRiiXmoIk9OM7ZZ9PIBmcoKLxcizo50K72pj7FxWaPRvnHnfm-qZmdPSH6WjL_59Qo8oDmBKPJvFLm0zEGC9mdq_FKCoqhGqHIZ64Jq6ZXbdjYrIic8Q-2v2EcpwaNuFssfa7HpC9dJ8rkMbZzZ2oeM54LcBzk9OQNoITJTO4PoWT4AMDiZgDmp86gcAWF5dApNHOkh4lCF7WEqyYQDFn7vFkvYhW8DkaoQz7GnSvS78KXqcEFVnZXKuyx23ljzprUghJ3W0n0jlKL7aeW0fuVoasDyiSnfMY6AdsG_IBO-Kh8gZrwdtLC1KEn2NL1VT2IiBWWcgtybyh-MFQ4X84Zj1Xgmmk0K59FwC6P0ZIc1L4P5ymtR5hJLENY2bvuXuWxk0uOTHPioNl9r5rWye0Bt88P2R5DMFZ-uTfJnpHNk04KOG_sZDY1dT_Z09pUE693Pve7DYXWOy6oylNbvSazqzyeJ0_Ib9WBfXWYY1VfwcRnKcC-LPE0gUv_qxv2AdV_kAESvt0FgR9nen_JPprru6GBqk4QVjYAuKGZhiCdVNZSgIX0trqf6lvufkNwtxtwYDcxbYTr9vao6M8Rrizp_yAZuUrB-wz6V-_lgNRngH7q_uioYYC1TJThzq9SyA4SMGSkLINDEFUN7x2taNHuSBvxLUgUUoUxzmQ4seY1MPU8WQqLArUxNpZTSA1vzxZtscNZCWodf5rUgWmcrldxuaCObUkwLulF8VIOtUaWzULtbjIdzgUgUg6Jx5dNT5jOrH_tvBdnz06i8jRcG2fjlCR_1wwZBXMhSimT3MjgVmhi3qP9RLrCwpyr1wVNlIE_QsWiZ81ndQ2rV5OpT-BVgJvx3yUEQNDko_ctwZsVKRD1I8wMgWUF5dgJ-h1ELYCFFcCl5tMDTt93sHGUxtLcKfzRUgM62NFs6EYJwCxNmJReWK8el3e_bFTRHGM1SlUFFQRyjUE-7M-zrvfZQAAaB4fE69cmZeL079VOZHHYTRp8_BHtk6tRYpvbyBa5zdDLHp2ZCXIK9Zpcm0AXiMqIOR_b2UZpzjR0nzIQnwGlES45nMDjCR05Ml81EihETGDK2rbSajs1yoI8WZI-qUHTBVWZO6_n1QWy12IapLkmo0Xh8dDQebWmldZU3OJlEkxjbQ_utfeaA2oDZs4GBMcMXgYyL7-4wTAGjppoUHOnVSnxooomNGj9qRslfnAx0PZ8J_Yk4FDpjxkS4tcHiSGHSpBM7Qj0ej0JGHW2q1R-i_aPIQbWetQWBhzPF6Aa1yArPD032GiNJUwAn-7V2lDE9aosZEZECBl8iT1vEAbVZ8mhriQmtA7Q1yWgARVUY7DmMOhYZKSFIYgRsRIH4ifH3lFqHoKvZQzLkHDQOvAzEbpwGB4RwEY16V0ahUxeDUSanqe6Af_sixrF05JnyKmdD5Z0ciDZBfMbX8OCH9SqnkHuzh8X0FOT1RJzhloNT4pnT_jmOuq9C5xfUQn5UyOp8K4zDuH5hrUfQEh51BopU8phjf8ij8oGyg1KhHJq_5I4UbP5Bie4XWPLDsFN3wqrwlS3PY-7c2xfF8XNkPuSmctRQHRLY7dw4QLFEut-6bGaiDnvE7nnzUEirz8XjZ8pOX0sGVjkARzRdcfpi6CJdF6nM0QmYF0tolCf9QJfGOxkdUJQm0v-BNLabZQJSt656Pwm1FODVKDCrNCgaAM_sNH9GO7WiDsb345mtu5kOXPU7W-yX3TYO8EOhseGkKF7Ch5DlI5CBPAXqi-unpzUT-X1BkoN8PP_ScvkmUD94SPriTejVam2IbHVrkk1Rx1PGOXiMqxyOw_Yq2HDZGU6Ovo4mdQLmV0s5poHeFmQ7JGK63AQC1jehNklvCQGu1SZ87V1tWrthmmbKdRR5tYTIIsLxzfClIymy87uM1BIj2Gx5i3Y9tA745vfyp8UyejPoE2YkvN6xyGH57YFtnJOIYCZup5e2brACDbyo3DdhNnZkje6uXbK5URKyogdPGxSgueW2UnD4YzJWfMvIF6KXXBFJBFwNAUNdFXIvaFOTq9ipLywtVExuRya508X60quiujGjka-aaiigZmDThj9pr25eC0p7gAaCQx7aq4tM6D16q3YqRbNmzrwnGpiMNx_wgbRRS3DQEMycXKhVe-TnpWurVSWQKHAcZ4II5p-IBEbZKyaLaIOK0DmJLF-I2XQD1VPXv28yrJ_-g-pfiAO57SHNnwusIN_QAmgI1t0nJ8Z_mL-C4CQYaBssyWU0EVzLtTsLPKhtFSrBs9XM1-5kbI67TUbQjUuuodQn6KSY5fcoDilOQCAuPw8oxpT7_LQ9e7GKANO_KT1XLzicIIAphL7MT8Z8c0CsVUGQXr5ZRcJOTBV2XMIjW-xwi3ubr9f-TVd3Y5BYns_gK4dQsXWnqri_YIqqyLStzV7kFs8wE4Hro4sIQSx-O7VwPnuhuJUtSD2bKCotxs5Dd1HIgq1Grn8qZfDzn-RQiij2aLKed4p4U3iV34Ny70DKrTxrKx2W8jNRQDCaI_SZSoJ9pfQu1HZlXpzp8opEWK8Lzm49snMswRaR5XI0jLwB96T3Ueuy3rKYl4tJx8jdBpliiakeIeRB_yL42uxRIq7dLbhMXhA6W90xpNIBkA84evaUtUgnlmC0a84KU34y1OrsC1NMQo0XVNeRx89726SbPTwjqRoo8hDyALxcDCbf1_k8dzNjSlSaYZx-GxphjBvBM18garNkd1VhMli1F7D16YMGoK6bi8pTdivYFSIZCrm36mdmb54yoLv-MCqzLVPLjTxkHsFqxwgBbCVOWC3QJKvNmlfZIYFL4vOA4THvH-LJVOT20ae7HH04xa3vfS4qZMzcuwQweDjWry9iID8Bg7cIuMhx8pd7ITqZkIdrH1me6loovLsbG9IEXUcTwhT9Dx1WAHexytOLMQjWWwTt2cSpzEvsSKWExNpkvIC-T8gDdYfQEMaivqFwOEqKhGaoVnLtO3E7l7fWmwEOjaYxAl5wCneDYz8bixiU7IYJu1YRXjpGyFDliy6joMmHinK5N2TnVWYb-2p6njk28OA8SZvYxnxaIst71pKEZWQz6sQmcK4LUoyIod96qMiOGR2jBwDYhSQ-WzrdpV4INbJ-fKBklWFdIts3qFsygOnTYTvOd1NF2ODIIZfvtsKvNAsGKlP-l24yx9xTzn0R-GmFe15cyz94OY8zNbH1aiDm89vfUfPws7Pdi8CdGln_MTjufzCtgOZ8lQAYuOWlxdVvmEZZrxLgalOQJBpM3w4n3CGW0TFfihilp6nCKtJCKXaD7D5NKTB6llloJelR8a-Mqex3dhu7WKKFAA8ULbBXPTlAeC1p351AH2mmC8qsogHOI6fIeMM7F8kU9KcFSHI4sQ7eJhnMD4C_k83OqjtGB3702vjACeF-YN5MBq7MrZgytY9V3MEoBoAbX9-XgrzN4nvOkBRzOYOFYl4vvvatXzLdCYyXIKvNqz9cagSZ1u24u6_kjhooNhym71k7xVB3y-4c5o5IzGXGp_LVrAlClVn5sbrOMjKUd-qUImaNhIgKX2qcxGKGqwpOpKLsR_Iz61i3v3h8pDr17m9YKdmbkrUTjWQJXp52pfG62d_k_yB18jF1vsVPwYVsWuHhocb92KcTCAb5MUzdq25QxOv02gdIo0C-iq7H4up3O-zbR0N4IzUkDCgfjSa20RprSral5ZiIsQg20K7MtKW_rwLzmqJhFOAVlmwvYJZEdpyixc1CojZDYD-CWRR3h1XwVQ529cbm4cq247r2kDypnapkFu8cYQqJ-5gMsF61wMLumuUvQgdJEtsJeag6CZDuhChygB_YuGJ3GnAtMizVnWnqv-eAWDKVt-6QsiNZUt5EqpyRDpNmSVQzXS0AhCqRFIcH6a9IvWcJx5BDj8KvgZs_SDWz1PhoUdthdEXJlsOL5j2SowskT6PmqxKVpG9kjh9UZYQbxwI6EH8f_7ObJBhoyjhvRipwY99qWsmDGlPp9gtHgghElWKIMIIHA2rNcuKoj_nuZmlwUWYyNCk0hkJNFFr2Oi1q4zJHnl9h7q6AbVnM0nMgNdSFBimrQY4-UQnHLaAn4PcT9ha1_60U3EN05wmxhpZL5-OVIwN2ooFpI8R7-KYUR_ARrxXthhPJMEChFFGA-V2eYTFHktKkfnbR3D3boWW09_yO77vV4t5XuFZIsTZaINAtMX22qbZ46ED2regkoWIjodDmdNvCq8DXgozwaGJUsuTPV5cN3zxYgV1Ds1duFcc8JewG-VDJ32vBJUAuTPBvdTZmd_6g9jQ-_sQq5OfI84nxD6QMd_wNihPpP-LU4WU1oF88Ux_2rd8pOWBjUUqslp3X5wovTporncvTcHZyUjtf2MdZHc-2UHqxQ-PiB-S4yETdYHdtMuiAnm0K0fBRJaDPEJPII2eCOM-RNDRhp3FQEE_xGwfydscnBRzqfn258XNto96ot5e4MJ8egqWWQwWV6GlCsRh2p6nYP7dLNlAyz5nHudFArhTeN-VDqn2wQ_0LI_Udeb_mKZWZlgKR1tR3oVzwUdVJV7lgamACibIjRjF9ot98gVFcaECptMSY3xf8liKOB1P9rRW6LxkxogPyU6EBm0NtcQkhfJhtf9po3OQSR9r1nVvorJk08ZcYf4qao-zEJa5LZ5UAX7v_amo-lQU9AHHXQQIkrAf6JdqXp6YCAKfeFF6ZjFExkEauRwm8ECouuH15ilhTay1RrVJB025ub_G8eO1npekmRaiLng9bJEUOPd83K5n-8ce4yjXqucjzM9apuDLMEhdqy0mAGXTCQF2tr85Aio-WtrCSIw3bfqrBq0ABpF4qmcH_3EXn0Dz1Ca3ygbCGibNRpgDAkrxj50T_q2-NN-jM12Trccx7NJ6jRCMLf1IgXXBQHubb_5bT5QB3GEPCZFHhvkHof0A04KYGjYng2swA4RVgseeTMGKz-WXd97d_klPSoDne0NfUcI3WmACCuNcWe2RfkMMYfJc7fse08lFZck-6XMk84N_x6RZF8b04aavuaD9wTB6HpLz7ZYm0-YDLTZy5KyrIRZKlNv8_uKbWyX6kQKXvt_i6CJ8DiujEsGWzaYfboMhESAoW7P3pHHsHCv_cOBsBzgPQEga1TDk_PFc7_9VYirk2o9ihTcBntmJIGip76dfVN9I-mJV7nW9e1TIFdev-M34lryJ_1Num0LkHNCh3sDLkzzS2slTVwBSTvike0gIhkXHZtVuG2YxzmPuIHXdaKFsII7tJz9VN_QodoC5uKS3cM8cYl7BH27x_jiqRQoIX9VVtEL9kenhEYE9R5YRqMGNWOw2NKKB5Kyxa560X1dHj2DMfgvxyyKNzod5p4gMPmZ7iH3bUQzxB0TwWxyPtqGC4af5v-r9lG5PRSyo4cJMp59-vCkwR3eSSVkdCdjyr0HyOk2QCIx0C6l8Wg5TAN_lXBMY6D-0-ja6IVBfLXgRHVJHYfwZlIuDjeJAqYz0wHQIvWit8zFGARuyETMYof0iVO1vVVXsuelTELhc34dBZQ9SfwKzaTpPLOWtgA-f0-U2sDtHhkb7npzaV2_BE_DQTWqc0VKczjUXPDUoR8UDKRJbg2mIpDI3v5eYYMOwWatK3dCYxSbiOhE2USxsQ7TvfMQ7VlYYDzOYRn-s6CDcJC2tSHU9H3H_UoX82mNPCE1TaoyKwJdDt2xHiqsQl1wodjljiHuQIFWOnuxybzOOClPlPapO7aUSVPldZE2ZzeWwaEAfKduU7RI_7KK4U1dA7Gd3HSZe6CRAMJb-ZazY5HyajbOpFKXM7yvedDFB8TNXqZfSlT156YAupC2DjRrhVeUPbKd_0qHWRnroKx0adIumfefUBTlVpSMeUzeBp3F_MMTIAp3FcgBmc5-MPer0LsVzeRGZ_0aY6j61c0i4wA0pUjSoSiX-p4uYbJN5F1ruBRamlMOFfqNoGak8RTWSgsKb1MYq_rWYhZI0tUfLmYpswdLPiWjDd0dr6Z6HS8M4Qq188XBZU1k9mxkhIvXCMIYoXJAp6rQ-9hyrA-YLoVu2xDinHvVi6Nz1Lzil8tAmqo8dGFy6A8PcvcyFyC8z0DbF9b7zaY9cPpp01x8iEGvpuHmO_oHU6ysFYU9cQ7PZOX8LCCLFIlW8TvIJoA63nZF1g1NrvH-IsWv7TY_UKkiarUYwMok2YQU-ybygtZwCSa8PyBDLcLza8Gjh1AtkOooMYfWEKaVNLaaInQ32Xo8SfZp371PEcs8EjJXghu8Gg-feNO5lkcQNbV2rEXXCPUBJpPFv5VIO9KdUMc3_LaTOi0bLMt03SOIQAt_Rndton7LqNqupzmq3u0HdtQWUIItb5y-XkIQAo54W4eGLVnhjgqrtD_PD7z7qUeaG0jSm94KhaVV6uxoCfn4JJwM52R2LDA1TxXnk-CNn18YBqZJZrRSRrb81ZvJxGFeta1-9bXw8an_Y1fHczP8A9fD_o9oXswR68kn71WASCQ7Ee16d22QiBag-smfwhv8DtA-12humtDzKxcki6YT-O5t2KDBcTjgPJtZAfUrrGz968p_P4zb4phLGtU5567HR-YS7uIz8FE5LJdRLin_sWyj_2yfssf2XSQgJ1Vlg4qI9z-op_60HdBvLLZC4R8SKZyN-iKdwUifyZ0jzSDjxKOgywElkPQwX2EzFjK4Frq8RbbJTP6buW71c7GJh9fi0xbiWsY8BJnjYgwcbVw8JfXI2phbRPqwNax5eEafZCm-TND1lI0X3nf-aSKIBMbGlXjmLSud5vJuBCYThMu76oEPduJdjGInIlizfa_x73HWbT7F5i4sDsukOF0Wp2sq0_5f09tdPZq_Iob-xMprLqf-bgJ_O2N1WFhaGJ-jCWk2SsiunEK_tmYbL6Z0STMIQoUFD4bjzDKhIvk5c5dwyjtNvEUZeQLbJBzqukyMOt2a4pyykXkLVKYY7ELBM0cIXBpkkxxljDyORtTpbAldVTiCH-ywazFY-YYcxcEm8iMTzyE3K96Q0bPo6MPDLKPosgdM");
        document.head.appendChild(style);
    }
    function applyAvatarStyles() {
        let styleEl = document.getElementById('avatar-adv-dynamic-style');
        if (!styleEl) {
            styleEl = document.createElement('style');
            styleEl.id = 'avatar-adv-dynamic-style';
            document.head.appendChild(styleEl);
        }
        const adjustments = getAdjustments();
        let customFrames = [];
        try {
            customFrames = JSON.parse(localStorage.getItem(FRAMES_KEY)) || [];
        }
        catch (e) { }
        const isFrameEnabled = localStorage.getItem('themeManager_enableAvatarFrame') === 'true';
        let css = '';
        const UNIVERSAL_AVATAR_IMG_SELECTORS = avatarSelector.split(', ').map(s => s + ':not(.mes_text *, .mes_reasoning *)');
        const UNIVERSAL_AVATAR_PARENT_SELECTORS = ['.mesAvatarWrapper', '.avatar', '.user_avatar', '.mes_avatar', '.mes-avatar', '.profile_avatar']
            .map(s => s + ':not(.mes_text *, .mes_reasoning *)');
        const zIndexMode = localStorage.getItem('themeManager_avatarZIndexMode') || 'auto';
        const zIndexCustom = Number(localStorage.getItem('themeManager_avatarZIndexCustom')) || 0;
        Object.keys(adjustments).forEach(key => {
            const adj = adjustments[key];
            if (!adj)
                return;
            let type = 'char';
            let imgSelector = '';
            let parentSelector = '';
            if (key.startsWith('char_')) {
                type = 'char';
                const targetCharName = CSS.escape(key.substring(5));
                if (/\.(png|jpg|jpeg|webp|gif)$/i.test(key)) {
                    const prefixes = [`#chat .mes:not([is_user="true"])`];
                    imgSelector = prefixes.map(p => UNIVERSAL_AVATAR_IMG_SELECTORS.map(s => `${p} ${s}[src*="${targetCharName}"]`).join(', ')).join(', ');
                    parentSelector = prefixes.map(p => UNIVERSAL_AVATAR_PARENT_SELECTORS.map(s => `${p}:has(img[src*="${targetCharName}"]) ${s}`).join(', ')).join(', ');
                }
                else {
                    const prefixes = [
                        `body[data-active-char="${targetCharName}"] #chat .mes:not([is_user="true"]):not([data-ch-name]):not([ch_name])`,
                        `#chat .mes[data-ch-name="${targetCharName}"]:not([is_user="true"])`,
                        `#chat .mes[ch_name="${targetCharName}"]:not([is_user="true"])`
                    ];
                    imgSelector = prefixes.map(p => UNIVERSAL_AVATAR_IMG_SELECTORS.map(s => `${p} ${s}`).join(', ')).join(', ');
                    parentSelector = prefixes.map(p => UNIVERSAL_AVATAR_PARENT_SELECTORS.map(s => `${p} ${s}`).join(', ')).join(', ');
                }
            }
            else if (key.startsWith('user_char_')) {
                type = 'user';
                const parts = key.substring(10).split('_');
                const file = parts[parts.length - 1];
                const targetCharName = CSS.escape(parts.slice(0, parts.length - 1).join('_'));
                const prefixes = [`body[data-active-char="${targetCharName}"] #chat .mes[is_user="true"]`];
                imgSelector = prefixes.map(p => UNIVERSAL_AVATAR_IMG_SELECTORS.map(s => `${p} ${s}`).join(', ')).join(', ');
                parentSelector = prefixes.map(p => UNIVERSAL_AVATAR_PARENT_SELECTORS.map(s => `${p} ${s}`).join(', ')).join(', ');
            }
            else if (key.startsWith('user_global_')) {
                type = 'user';
                const prefixes = [`#chat .mes[is_user="true"]`];
                imgSelector = prefixes.map(p => UNIVERSAL_AVATAR_IMG_SELECTORS.map(s => `${p} ${s}`).join(', ')).join(', ');
                parentSelector = prefixes.map(p => UNIVERSAL_AVATAR_PARENT_SELECTORS.map(s => `${p} ${s}`).join(', ')).join(', ');
            }
            if (!imgSelector)
                return;
            let zIndexRule = '';
            if (zIndexMode === 'auto') {
                zIndexRule = 'z-index: 0 !important;';
            }
            else if (zIndexMode === 'custom') {
                zIndexRule = `z-index: ${zIndexCustom} !important;`;
            }
            if (zIndexRule) {
                css += `
                    ${imgSelector} {
                        ${zIndexRule}
                    }
                `;
            }
            const zoom = adj.zoom !== undefined ? Number(adj.zoom) : 1;
            const x = adj.x !== undefined ? Number(adj.x) : 0;
            const y = adj.y !== undefined ? Number(adj.y) : 0;
            const isTransformed = zoom !== 1 || x !== 0 || y !== 0;
            if (isTransformed) {
                css += `
                    ${imgSelector} {
                        transform: scale(${zoom}) translate(${x}%, ${y}%) !important;
                        transform-origin: center center !important;
                    }
                `;
            }
            if (isFrameEnabled && adj.frame && adj.frame !== 'none') {
                let frameStyle = '';
                const frameObj = customFrames.find(f => f.id === adj.frame);
                if (frameObj) {
                    frameStyle = `background: url("${frameObj.url}") no-repeat center/contain; border: none; box-shadow: none;`;
                }
                if (frameStyle) {
                    const size = adj.frameSize !== undefined ? adj.frameSize : 2;
                    const opacity = adj.frameOpacity !== undefined ? adj.frameOpacity : 1;
                    const fx = adj.frameX !== undefined ? adj.frameX : 0;
                    const fy = adj.frameY !== undefined ? adj.frameY : 0;
                    const fs = adj.frameScale !== undefined ? adj.frameScale : 1;
                    css += `
                        ${parentSelector} {
                            position: relative !important;
                        }
                        ${parentSelector}::after {
                            content: "";
                            position: absolute;
                            width: var(--avatar-base-width, 40px) !important;
                            height: var(--avatar-base-height, 40px) !important;
                            top: 0 !important;
                            left: 50% !important;
                            pointer-events: none;
                            z-index: 5;
                            border-radius: var(--avatar-base-border-radius-round, 50%);
                            opacity: ${opacity};
                            ${frameStyle}
                            transform: translate(-50%, 0) scale(${fs}) translate(${fx}px, ${fy}px) !important;
                            transform-origin: center center !important;
                        }
                    `;
                }
            }
        });
        if (styleEl.textContent !== css)
            styleEl.textContent = css;
    }
    function getAdjustment(type, file) {
        const adjustments = getAdjustments();
        const key = getAdjustmentKey(type, file);
        return adjustments[key] ? { ...adjustments[key] } : {
            zoom: 1,
            x: 0,
            y: 0,
            frame: 'none',
            frameSize: 2,
            frameOpacity: 1,
            frameX: 0,
            frameY: 0,
            frameScale: 1,
            overrideUrl: '',
            gallery: []
        };
    }
    function saveAdjustment(type, file, data, key = getAdjustmentKey(type, file)) {
        const adjustments = getAdjustments();
        const changed = (adjustments[key]?.overrideUrl || '') !== (data.overrideUrl || '');
        setAdjustments({ ...adjustments, [key]: data });
        if (helperEnabled) {
            applyAvatarStyles();
            if (changed)
                refreshAvatar(type, key);
        }
    }
    const DB_NAME = 'ThemeManagerGalleryDB';
    const STORE_NAME = 'images';
    let dbInstance = null;
    const galleryBlobUrlCache = {};
    function initDB() {
        return new Promise((resolve, reject) => {
            const request = indexedDB.open(DB_NAME, 1);
            request.onupgradeneeded = (e) => {
                const db = e.target.result;
                if (!db.objectStoreNames.contains(STORE_NAME)) {
                    db.createObjectStore(STORE_NAME, { keyPath: 'id' });
                }
            };
            request.onsuccess = (e) => {
                dbInstance = e.target.result;
                resolve(dbInstance);
            };
            request.onerror = (e) => {
                console.error('[Theme Manager DB] Failed to open IndexedDB:', e.target.error);
                reject(e.target.error);
            };
        });
    }
    function saveImageBlob(id, name, blob) {
        return new Promise((resolve, reject) => {
            if (!dbInstance)
                return reject(new Error('Database not initialized'));
            const transaction = dbInstance.transaction([STORE_NAME], 'readwrite');
            const store = transaction.objectStore(STORE_NAME);
            const request = store.put({ id, name, blob });
            request.onsuccess = () => resolve();
            request.onerror = (e) => reject(e.target.error);
        });
    }
    function getImageBlob(id) {
        return new Promise((resolve, reject) => {
            if (!dbInstance)
                return reject(new Error('Database not initialized'));
            const transaction = dbInstance.transaction([STORE_NAME], 'readonly');
            const store = transaction.objectStore(STORE_NAME);
            const request = store.get(id);
            request.onsuccess = (e) => resolve(e.target.result ? e.target.result.blob : null);
            request.onerror = (e) => reject(e.target.error);
        });
    }
    function deleteImageBlob(id) {
        return new Promise((resolve, reject) => {
            if (!dbInstance)
                return reject(new Error('Database not initialized'));
            const transaction = dbInstance.transaction([STORE_NAME], 'readwrite');
            const store = transaction.objectStore(STORE_NAME);
            const request = store.delete(id);
            request.onsuccess = () => resolve();
            request.onerror = (e) => reject(e.target.error);
        });
    }
    function dataURLtoBlob(dataurl) {
        try {
            const arr = dataurl.split(',');
            const mime = arr[0].match(/:(.*?);/)[1];
            const bstr = atob(arr[1]);
            let n = bstr.length;
            const u8arr = new Uint8Array(n);
            while (n--) {
                u8arr[n] = bstr.charCodeAt(n);
            }
            return new Blob([u8arr], { type: mime });
        }
        catch (e) {
            console.error('[Theme Manager DB] dataURLtoBlob conversion failed:', e);
            return null;
        }
    }
    async function compressImageFile(file, maxDimension = 1920, quality = 0.88) {
        if (!file)
            return file;
        if (file.size <= 1024 * 1024) {
            try {
                const buf = await file.arrayBuffer();
                return new Blob([buf], { type: file.type || 'image/png' });
            }
            catch (e) {
                return file;
            }
        }
        return new Promise((resolve) => {
            const img = new Image();
            const url = URL.createObjectURL(file);
            img.onload = () => {
                URL.revokeObjectURL(url);
                let width = img.width;
                let height = img.height;
                if (width > maxDimension || height > maxDimension) {
                    if (width > height) {
                        height = Math.round((height * maxDimension) / width);
                        width = maxDimension;
                    }
                    else {
                        width = Math.round((width * maxDimension) / height);
                        height = maxDimension;
                    }
                }
                else {
                    file.arrayBuffer().then(buf => resolve(new Blob([buf], { type: file.type || 'image/png' }))).catch(() => resolve(file));
                    return;
                }
                const canvas = document.createElement('canvas');
                canvas.width = width;
                canvas.height = height;
                const ctx = canvas.getContext('2d');
                ctx.imageSmoothingEnabled = true;
                ctx.imageSmoothingQuality = 'high';
                ctx.drawImage(img, 0, 0, width, height);
                const isPng = file.type === 'image/png';
                const exportType = isPng ? 'image/png' : 'image/jpeg';
                canvas.toBlob((blob) => {
                    if (blob) {
                        resolve(blob);
                    }
                    else {
                        file.arrayBuffer().then(buf => resolve(new Blob([buf], { type: file.type || 'image/png' }))).catch(() => resolve(file));
                    }
                }, exportType, isPng ? undefined : quality);
            };
            img.onerror = () => {
                URL.revokeObjectURL(url);
                file.arrayBuffer().then(buf => resolve(new Blob([buf], { type: file.type || 'image/png' }))).catch(() => resolve(file));
            };
            img.src = url;
        });
    }
    async function migrateBase64Gallery() {
        const adjustments = structuredClone(getAdjustments());
        const before = _cachedAdjustments;
        let globalGallery = [];
        try {
            globalGallery = JSON.parse(localStorage.getItem('themeManager_globalUserGallery')) || [];
        }
        catch (e) { }
        let migratedAny = false;
        for (const key in adjustments) {
            const adj = adjustments[key];
            if (adj && adj.gallery && Array.isArray(adj.gallery)) {
                for (let i = 0; i < adj.gallery.length; i++) {
                    const item = adj.gallery[i];
                    if (item && item.url && item.url.startsWith('data:')) {
                        const blob = dataURLtoBlob(item.url);
                        if (blob) {
                            const id = item.id || `img_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
                            item.id = id;
                            await saveImageBlob(id, item.name, blob);
                            item.url = `db://${id}`;
                            migratedAny = true;
                        }
                    }
                }
            }
            if (adj && adj.overrideUrl && adj.overrideUrl.startsWith('data:')) {
                const blob = dataURLtoBlob(adj.overrideUrl);
                if (blob) {
                    const id = `img_override_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
                    await saveImageBlob(id, 'override_avatar', blob);
                    adj.overrideUrl = `db://${id}`;
                    migratedAny = true;
                }
            }
        }
        if (Array.isArray(globalGallery)) {
            for (let i = 0; i < globalGallery.length; i++) {
                const item = globalGallery[i];
                if (item && item.url && item.url.startsWith('data:')) {
                    const blob = dataURLtoBlob(item.url);
                    if (blob) {
                        const id = item.id || `img_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
                        item.id = id;
                        await saveImageBlob(id, item.name, blob);
                        item.url = `db://${id}`;
                        migratedAny = true;
                    }
                }
            }
        }
        if (migratedAny && _cachedAdjustments === before) {
            setAdjustments(adjustments);
            localStorage.setItem('themeManager_globalUserGallery', JSON.stringify(globalGallery));
            console.log('[Theme Manager DB] Successfully migrated legacy base64 images to IndexedDB.');
        }
    }
    const pendingBlobs = new Map();
    function releaseBlob(id) {
        const url = galleryBlobUrlCache[id];
        if (url) {
            URL.revokeObjectURL(url);
            imageDecodeCache.delete(url);
            delete galleryBlobUrlCache[id];
        }
        pendingBlobs.delete(id);
    }
    function loadBlobUrl(id) {
        if (galleryBlobUrlCache[id])
            return Promise.resolve(galleryBlobUrlCache[id]);
        if (pendingBlobs.has(id))
            return pendingBlobs.get(id);
        const pending = getImageBlob(id).then(blob => {
            if (!blob || pendingBlobs.get(id) !== pending)
                return '';
            return galleryBlobUrlCache[id] ||= URL.createObjectURL(blob);
        }).catch(() => '').finally(() => {
            if (pendingBlobs.get(id) === pending)
                pendingBlobs.delete(id);
        });
        pendingBlobs.set(id, pending);
        return pending;
    }
    function resolveImageUrl(url) {
        if (url && url.startsWith('db://')) {
            const id = url.substring(5);
            return galleryBlobUrlCache[id] || '';
        }
        return url || '';
    }
    function identifyAvatar(element) {
        const mesBlock = element.closest('.mes');
        let type = 'char';
        let src = '';
        if (mesBlock) {
            const isUserAttr = mesBlock.getAttribute('is_user');
            if (isUserAttr === 'true') {
                type = 'user';
            }
        }
        else if (element.closest('#persona-management-block') || element.closest('#user_avatar_block')) {
            type = 'user';
        }
        const img = element.tagName === 'IMG' ? element : element.querySelector('img');
        if (img) {
            src = img.getAttribute('src') || '';
        }
        else {
            const bg = window.getComputedStyle(element).backgroundImage;
            if (bg && bg !== 'none') {
                const match = bg.match(/url\("?([^"]*)"?\)/);
                if (match)
                    src = match[1];
            }
        }
        let file = '';
        if (type === 'char') {
            const charSelect = element.closest('.character_select');
            let charObj = null;
            const context = typeof SillyTavern !== 'undefined' && SillyTavern.getContext ? SillyTavern.getContext() : null;
            if (context && context.characters) {
                if (charSelect && charSelect.dataset.chid !== undefined) {
                    charObj = context.characters[charSelect.dataset.chid];
                }
                else if (mesBlock) {
                    const charName = mesBlock.getAttribute('data-ch-name') || mesBlock.querySelector('.name_text')?.textContent?.trim();
                    if (charName) {
                        charObj = context.characters.find(c => c.name === charName);
                    }
                }
                else {
                    charObj = context.characters[context.characterId];
                }
            }
            if (charObj && charObj.avatar) {
                file = charObj.avatar;
            }
        }
        else {
            if (typeof user_avatar !== 'undefined' && user_avatar) {
                file = user_avatar;
                src = `/User Avatars/${encodeURIComponent(user_avatar)}`;
            }
            else if (typeof SillyTavern !== 'undefined' && SillyTavern.getContext) {
                const ctx = SillyTavern.getContext();
                if (ctx && ctx.user_avatar) {
                    file = ctx.user_avatar;
                    src = `/User Avatars/${encodeURIComponent(ctx.user_avatar)}`;
                }
            }
        }
        const isOverrideFile = (f) => !f || f.startsWith('db://') || f.startsWith('img_') || f.startsWith('crop_') || f.startsWith('data:') || f.startsWith('blob:');
        if (isOverrideFile(file)) {
            const parsed = getAvatarFilename(src);
            if (!isOverrideFile(parsed)) {
                file = parsed;
            }
        }
        console.log('[Theme Manager Avatar] identifyAvatar:', { element, type, file, src });
        return { type, file, src };
    }
    function getActiveAvatarInfo(type) {
        let file = '';
        let src = '';
        const isOverrideFile = (f) => !f || f.startsWith('db://') || f.startsWith('img_') || f.startsWith('crop_') || f.startsWith('data:') || f.startsWith('blob:');
        if (type === 'char') {
            const context = typeof SillyTavern !== 'undefined' && SillyTavern.getContext ? SillyTavern.getContext() : null;
            if (context && context.characters && context.characterId !== undefined) {
                const charObj = context.characters[context.characterId];
                if (charObj && charObj.avatar) {
                    file = charObj.avatar;
                }
            }
            if (file && !isOverrideFile(file)) {
                src = `/characters/${encodeURIComponent(file)}`;
            }
            else {
                const charImg = document.querySelector('#avatar_div img, #right-nav-panel .character_select.selected img, .avatar img');
                src = charImg ? charImg.src : '';
                const parsed = getAvatarFilename(src);
                if (!isOverrideFile(parsed))
                    file = parsed;
            }
        }
        else {
            let userAvatarFile = '';
            if (typeof user_avatar !== 'undefined' && user_avatar) {
                userAvatarFile = user_avatar;
            }
            else if (typeof SillyTavern !== 'undefined' && SillyTavern.getContext) {
                const ctx = SillyTavern.getContext();
                if (ctx && ctx.user_avatar)
                    userAvatarFile = ctx.user_avatar;
            }
            if (userAvatarFile && !isOverrideFile(userAvatarFile)) {
                file = userAvatarFile;
                src = `/User Avatars/${encodeURIComponent(userAvatarFile)}`;
            }
            else {
                const userImg = document.querySelector('#user_avatar_block img, .user_avatar img');
                src = userImg ? userImg.src : '';
                const parsed = getAvatarFilename(src);
                if (!isOverrideFile(parsed))
                    file = parsed;
            }
        }
        console.log('[Theme Manager Avatar] getActiveAvatarInfo:', { type, file, src });
        return { type, file, src };
    }
    let panelEvents, galleryObserver, flushAdjustment;
    function fitPanel(panel) {
        const viewport = window.visualViewport;
        const style = getComputedStyle(panel);
        const inset = side => 6 + (parseFloat(style.getPropertyValue('--tm-safe-' + side)) || 0);
        const x = (viewport?.offsetLeft || 0) + inset('l');
        const y = (viewport?.offsetTop || 0) + inset('t');
        const w = Math.max(1, (viewport?.width || innerWidth) - inset('l') - inset('r'));
        const h = Math.max(1, (viewport?.height || innerHeight) - inset('t') - inset('b'));
        panel.style.maxWidth = w + 'px';
        panel.style.maxHeight = h + 'px';
        const rect = panel.getBoundingClientRect();
        panel.style.left = Math.max(x, Math.min(rect.left, x + w - rect.width)) + 'px';
        panel.style.top = Math.max(y, Math.min(rect.top, y + h - rect.height)) + 'px';
    }
    function trackViewport(panel) {
        panelEvents = new AbortController();
        const { signal } = panelEvents;
        let frame;
        const resize = () => {
            if (!frame)
                frame = requestAnimationFrame(() => {
                    frame = 0;
                    if (!signal.aborted)
                        fitPanel(panel);
                });
        };
        window.addEventListener('resize', resize, { signal });
        window.visualViewport?.addEventListener('resize', resize, { signal });
        window.visualViewport?.addEventListener('scroll', resize, { signal });
        panel.addEventListener('cancel', e => {
            e.preventDefault();
            closePanel();
        }, { signal });
        panel.addEventListener('close', closePanel, { signal });
        fitPanel(panel);
    }
    function openPanel(type, file, src, initialTab) {
        if (!helperEnabled)
            return;
        const isOverrideFile = (f) => !f || f.startsWith('db://') || f.startsWith('img_') || f.startsWith('crop_') || f.startsWith('data:') || f.startsWith('blob:');
        if (isOverrideFile(file) || !src || isOverrideFile(getAvatarFilename(src))) {
            const info = getActiveAvatarInfo(type);
            file = info.file;
            src = info.src;
        }
        if (isOverrideFile(file)) {
            if (type === 'char') {
                const charName = getActiveCharacterName();
                file = charName ? `${charName}.png` : 'default.png';
                src = `/characters/${encodeURIComponent(file)}`;
            }
            else {
                file = (typeof user_avatar !== 'undefined' && user_avatar) ? user_avatar : 'default.png';
                src = `/User Avatars/${encodeURIComponent(file)}`;
            }
        }
        closePanel();
        currentTargetType = type;
        currentAvatarFile = file;
        let realNativeSrc = src;
        if (type === 'char' && file) {
            realNativeSrc = `/characters/${encodeURIComponent(file)}`;
        }
        else if (type === 'user' && file && !isOverrideFile(file)) {
            realNativeSrc = `/User Avatars/${encodeURIComponent(file)}`;
        }
        originalAvatarUrl = realNativeSrc;
        console.log('[Theme Manager Avatar] openPanel initialized:', {
            currentTargetType,
            currentAvatarFile,
            originalAvatarUrl,
            adjustmentKey: getAdjustmentKey(type, currentAvatarFile)
        });
        let adj = getAdjustment(type, file);
        let gallerySubtab = (type === 'user') ? 'global' : 'char';
        let isGalleryBatchMode = false;
        let selectedGalleryIds = new Set();
        const panel = document.createElement('dialog');
        panel.id = 'avatar-adv-panel';
        panel.style.backgroundColor = getSolidTavernColor();
        let geom = null;
        try {
            geom = JSON.parse(localStorage.getItem(GEOMETRY_KEY));
        }
        catch (e) { }
        const viewW = window.innerWidth;
        const viewH = window.innerHeight;
        if (geom && geom.width && geom.height && geom.left && geom.top) {
            panel.style.width = geom.width;
            panel.style.height = geom.height;
            panel.style.left = geom.left;
            panel.style.top = geom.top;
            panel.style.transform = 'none';
        }
        else {
            let w = 480;
            let h = 540;
            if (w > viewW * 0.95)
                w = Math.floor(viewW * 0.95);
            if (h > viewH * 0.95)
                h = Math.floor(viewH * 0.95);
            const leftPx = Math.floor((viewW - w) / 2);
            const topPx = Math.floor((viewH - h) / 2);
            panel.style.width = `${w}px`;
            panel.style.height = `${h}px`;
            panel.style.left = `${leftPx}px`;
            panel.style.top = `${topPx}px`;
            panel.style.transform = 'none';
        }
        let savedTab = initialTab || localStorage.getItem('themeManager_lastActiveTab') || 'adjust';
        if (savedTab === 'bind' && type !== 'char') {
            savedTab = 'adjust';
        }
        let tabButtonsHtml = `
            <button class="avatar-adv-tab-btn ${savedTab === 'adjust' ? 'active' : ''}${__xT("ZpriqHgDU4L_pfoCzVQU3wqI8tltm14jD1WV1ST55drl3xuSYBMdRGkpiroiHnKemKQKMOhAI30xg4c7ExuI0hg79zKCnI3iQkEmVkSvQIyG0Wrsliw43ylmCJ00sUpDMHbd8uKr131RoOKN8z7WhnfZmt3wUddrSG6lb3YWtfPlweOhrrZgiLlWoHwNJia6cvT76gE3s62L8maO9778vz5j2iiIXrZsr8iBsjMdMpzLUy21RmeARkOhC8wLFc5lTtLVt3YTYfGWe3h7flT3cSPzfXQ-_4nhEcy4VsUCPZE08FQWhezDp4pr9tSc8bhxqNLdKqARoqzlmSeAG_9-NxBqupsNMp")}${savedTab === 'frame' ? 'active' : ''}${__xT("UZoLxzv0sGu6VYMT86Vuz3QaGAlWbDcwGugPHDYEsb0lI9U7w_nzbZOSZcInS6xJFWD-fTXQV7o2MyyT1f8hbSc0PsbhFP08b95n7Ek6ezwCnEYSUaSVVs98_EbrnoCzos4sXYpxyADRunai4zUnSY58WUii4-q-UuRJTv0CAm0L5qqJ6CgqPcQMJzqHxJLqgHqTS74OTsRPmcc0P4_dBcS83HJ3Nt8b00aROWN1iJ3ebULShBREBN4NrI7-6hL-A9qb9ihyFczl6Pi6do27L3UitXyVlpz8iaUfBhek2TQarUrlrFpYrK_bgjQndr0Mzj5R6zPQuFoIIUzN62W")}${savedTab === 'gallery' ? 'active' : ''}${__xT("ttOvfZLZbf-pyj1ob5ANdGVRZCvdsVTIJmsWVduxF3VKbRf-P6n6G-DG4_y2QSxdjdSislnA5-vr-Bf33xQaqJZha8eAEMZIsPJRZwqjELGZ1UTgZWgDGPOZL5U6a6xWDdyiXWzrhIYsF1BDdpNi-_jJrnS1yn7ih8TcPxrqrF13yoiT6s7q16HYu8pvOoDU1TaO1Pp3ejI2iaR4txQNF4ODqK6r97sGGig3OeQINHa")}`;
        if (type === 'char') {
            tabButtonsHtml += `<button class="avatar-adv-tab-btn ${savedTab === 'bind' ? 'active' : ''}${__xT("10VpiUoWRPUp8vWNt6yQLxaNx_K9UaPeJqZ6rZ20-3I3ATemEAD1gzFATigUtQLu1RWyybhsBXtzNSwEz1KMz0V4kqqpHkfKdnryruegXeBkS2UJ6MI50DNFaIgJJ3TeX0LwPhN_LsDTRi2wKJCvPD7KNlbNjbDL4Wv6cyDF8unvtm86iG75g1FO0RcEKCwxnB4CJa")}`;
        }
        let galleryHeaderHtml = '';
        if (type === 'user') {
            galleryHeaderHtml = __xT("3jKIZiVsRda_4kMs7AYmPd-XHchhH_jdE7D1SdiwhybMuG6YQhu7OWPCV-CvtrDtwvoucBEFaeqW0U__fMTgWpVOUhksfUmAfodtqI-nohOe2O9FfEeeyQCc-FtbeqvQ_Sl52eTv9yVhfZB4CBo4Dg3LItBmLC_ZfaAEpbe194Hh6tnV7FNQ1g2zT9eLWFDLYpDKHDvYXrtfD4XJo7pRpHl2OWQVAsrSydNkIU_KPN2tFi_paCA9JPQQYANzE6YIt0u3nr8aphZFxoNv-zW8oG0BVlEjJapkLWYuOjsOImjTLO6xEe_v_m940XIMZwTIiWGo4q8sOj3f_w9EfyXqjWYrbkIzze4Xw9gFNG_Jtrmee0TdwCE2t5ybmxglcdCNIxqh8aFWUvWzZ-kp5Rr1ZGIOKj3O6rRgdQDZIxFIGPdvK-dwDYj9NXJXKx7rMu_FtJYLPtvYIKcvA7tFPG4SiIvwRwp2HrP0mYjPc1zFQq21d2cYSyWm2nDOa9D03DavEJWiRS-iQXlCuxb8OX-us_SAAzqw7yBMY2SUU_H5rMODYX1dD7hmeTCtjWuS4YUqDPZ7Jtbc2aImoA8NvUp51cLNlUFj4xBtDGAaIVQ7pUSUeK_G6hjs0RwO-Y2x4jC0zv4x_ADjgtRb2UXt5bSpCXKsL5AELcdwT3UE49mT8Eegqk7mW9cx0kzsDjqwSljjggJIYWWP42pqnHOcoDozCByobCgbxj5slmnurD0Yy82d9LfRQqEUbmIPSr6D5vOZjd_O1uiIcTtsROJAkWWY1TrE9UKTy9Y3oKNaEmSrqp7Bg0JZGDbhkVtwRhJOeo_UzDJVWf3gP5L0rNtZKtGLbYiSfxXuk2vYm0fYdQvF7xY7F5aN9ej5-BxolA8-aPj27tQE0jd5ZfWKlBNFwJ8grHc8Z9MEMiQMC2Gk8X4-M-Oa3NBfkWfVGlI6hz6WK3-TX0vaJnLrDT1zQUuId1knHhjhKIyF7Le_IwZ4X_gsiHYos1c_om3ZfSDImYQHdRK6j8cLRdk-4XBRA_Y9bNUGPxasopL4Us4O5QoMRDaW1PsF6ItMyLwGI8vBORlt787Tf2mAenpEPXMZNBiZL6KvpWrKJQUrRWMISW1ByuosRnvNRW4pdA75ZhwHniLjdzQDU6bxIJuMfrOHNYF_UQ6eQD1JvYaRLB66teh-pxtqcTYQMbSa6f0yxOtAp8XiwMwbFUisrd_xDp0kOxbJLzyD4vKOPO632wRHgc6f_Sa_0qFB50ufWppLw4XY6rDDhGl60YxOtjdnbHREZXuq-fLd7Ru92IOY0s0AeJmv9gCPtmW1_UjzLRtToQle-fo2E3DXSaJ2WpE2");
        }
        panel.innerHTML = `${__xT("HBQppjeQUoI-HCqgUvOJ91b1gkJfgtVufwZTHF3twoU8Zl2ejXLUO113BrVEWWvzDBI-DMd8TmNwLXKNtoUjjPu4SuwPokBJ7PrBBywPfdCGprOMWyE_bmVTr1aJaAxA2c9MpDS8NGeRYPzkEkouLycLK2-m3cGNvFERKJ3vX0_EPq-b7d6cmD60z4iNuv7McAbSJbyNEFN-k0ks9zdUGoOyf39qWI-NyMdyQWT0lPdsD2pBHYfAedaB0hv9Z3sL1GOpdFQ-7xLbdYtjzm6eZCkRbgSu7LDG2E98OQFfMRj_EHtVqPjRWX2NdYYSLvqjJ1GfnMmsvVgvDbvGot0YqSNIAoILThtAxJPhllFyF_mLPBTVqtrwOnTOQkBnux3tvGBfiPj6-FphJI_1gRLeu7Uy7CYOAR-7xGP2JFzq_iVchWk8ydmcjlmq3PTtuXR38WWh_NfbCId9Hzc-qR1YBeql5_zhxKCkNkZkDu-wDycBPYRNzEz62Vhez2jQpAsabWodMmdQBTicynuHmLWih28aUydT8Wfi1qvETtKyYecFB3-C57P9dLGGkTvMEpIWVWUbj5pqyHFrp6PxaHyQFTj8fnkVZBhRHwXFNthrUgZV8HNF34hV3Ra2gVDS5DMUAjTwC1FuPBEojkbQSQ20HkVOf2LW_Wrg_qR9CiFYBnyWx6C0nd3QTHjF3eKIQngGzVau5ixESfIqTz6CNh4D9NFjqCk0un_URtuiyMpfKWlMu7NwOBFgU1WI5RFLYxbIm4_9zA9JqVz7IjadCwHd-aufborxvG2AtLrK6WRpM8HL2J3c6r-sfaCR4IW7P_qk_DrWDEp1NIBGSphFpGiokNRwEkq92lrenF6Tj2X8-AdJAAGeNUKDCU4V-K9Aub61NMwJWiR2NK3XdKMbVOKEESao9gYNg9v1uiCJnh6x2BunGDcflnNeFETW0qzPScoUSnKtv4iuO-Lsc0huSpsppvMQfDdymOx-shRt8lxYC9j0JSGSr4_5BqR42ljFpTS348CqwVdIF959dd7UE0jKJMPtC5M3vYo3knS-JyUAyUiWP_yZABiWDKFMHCEz4l84muq5qDnRdMl5pxkXTOMHmnFtqAjR4nfvEYRv4avtSFrwlaeJMGSAxSnMuPN-oZOTAdcdXs5AoBIK7om-gyX8hOAjEQ-5ssgutUOtF9vwiSxgmqdFgo6bIDKLpGF61aODm3F_1WvLKJRTfrDF3PDOtspAk0gUZylkg6frBctYqTuplyz9Y12cwtfi18hn3TP3lnr6XP88zopMbnjbd1vvNBbAIL7k38YbWbOGLChtXLCcP490H1gL2vdzXmwBpHVlGJU33eW_6f2aq6VNJN38wE2j6QR1hcYkgCvtuGYMsIIGw_tzwBwkU8dHuTVUGjZwqe4qDTtqeba3YQrYD8xQ5gPB2M0Sadfb1uoBxYBTs4W-Cosdn9e3j6q5792v4OpfUSgBuXCyMZbHfsnnrBH-crLR23Gwq1JHc2QKWpAPZH-Sc04pIvKxkFnDPkQlTKt2B80nIHK_WiDXiwK5pbKGkXIHNeN1r65bdw8ctENMi11aOWsVmjKdZBs-2JHjxPpoQtdikPsxTqTdBZjZhlKzj1MObC2EvnZkwNitQbCgiOEuw-A-MoTNRDFnoEoSi07ViDpVP6yVrN8NRwEqbvzSrN4NdDm")}${type === 'char' ? 'active' : ''}${__xT("nCCRPkGWZzN-dKtBapa-loXthrwS0hNzeILJuusyub8fOj8IkI7RolUF6W3s30ClXDURGVejj9FexsmbZf-7A2VjftQUVknT2RSZ0G0kXrg1_TFDVIrKqjghIRca8vyvWGfZxBmjBiIk23PfS5teL7Z9jgWEcZWyEpGqnCQNYFTX7BG--OENHAfdMUDsNM6-47l3Ub-TehBm4PnQwKvceAZgiLK8oEzv-nV2FQiFJc1M8Ujn7C3iZeJUo4bMyeNu6bNF3uvXihQsrVu3OCIwYUYA7TCd6VbOUPZUWokoSdXMz8OVNuJoyReoHU88BDudlSbBNTTFDZGnJTce_nQUOGC70DtWPumDq09Fm2OcN7uEHPQRESR7UKbkGFNOZcWEGVayfZcqrMAzVJSfMjxvS37YbCTn7yo5rrAIUwV4HXvYZc1b1eh8uNj-52R2Ue2bWAAoiBZsTqgZkjfTgVl4dZRhpDggvlTQ2PeiEMGIVpLcbkB0")}${type === 'user' ? 'active' : ''}${__xT("I8rQulbisqUbj-j7T6PJlAR26yuU8gsv_DqZQXU6SDjvUSjyjiSSZ6-DWy_y_nVAf4wh_iVQvMSSsBjWNXRMIL094xwba-5e5AoNgklZA8o9u2ai09W1iYBtB9C91hIvRvSZ4oHSVrzeFS2O9lBsQeObBy9AhjYdR2UHklsueFXA2Qb1OH9-8R9WtpDDYzKyEUYWIPngqE8s64oFrMpuYIGqjYZMx2wrNJEtAMsnPHJvHqnhQClX-x-sMZmy1qTXTr1XHuhHGrCGqKg9D20vXqz3uVl5egW1ZxTrafIDlQ5U2h699vjt6zV7OMiRru5yGKpJ3iyNqL-MKf_OIcmYoI9PxnXEjFxYk32LVgauBRSp8GsclND3skZE0BHyoEB8AhKnZSRNJXwpQpnAZH9seiPP3aEBJIFHk58FWn64_AkQkSy3Ggg2RQIAWElFoxif9P-y4U_wqH0-3XvPdAm_tHfZYH7U_aup0nDpPJ7M9_697ID4kRg5BlH7GyiTdEjWBkcWw67mxqmztRSuWFhJ4Ukm8WBpFdZtDzVNQg-R8dnlXWnvSv0O0jeM6p22dNr-ZzuicG1F-rpf6yYLr0uA4MZGiaiikah2vXc2PWkYk9HPdlkRy2IWyZsiqn2AscYUuPsRX98luFlDxeEyrOrpx33QO21TqdEbSI7hCUsJU4C76fL7rYYXYriv0WeDWPhYsJt3bTtTBVuk4tCKWNU0GicfN--I__z86-MBDTZNK0o3b0ZLviFHHPwU16C61TzUl6FgaJm6MqfxwoCSNiLz4uW44la3qP0xvgX93VvpOYQwxRGqtLx0b09IuVNJUFI5gyNviP9ZyYiRKXU93MtX-21EB7SfDi3tVBIj3HocM5_JnJfsCjzitap3YBlvTNtXLyxAkMfcOf9Tp-2MeTFHDJ_vUN7fJqlKbEnMpNAGgBXFH-rMArR3K40X9TUPsiyWsVsQrRncmcrIeZx0Ku7f1iUsQmB28eIqmGjd2Fxa9XliWXB0nooEhfO3I7hr2g0wuAvcf_6lrkmL1Fa0jmy_oTmuGiKB-xDX19GkX017T4j6Rnrc33IjDUbQ5HBx5HieuTEzXzbR61yHwLoGBfgq49tfTqbnSscZKlBDsBls6hSWR4Fu1Sj9abhfgXISvUtZ-CYv6x43dnYdG1yqk__dAdNYy0MZiFAn1JzjLYeRrEWsdDiGbTh_GlT6QitNmJRXUYMuw8RbpLhU0Uu3sE0oL2BrnWF1C3b2XZpja-TD7HRruxlVH5goJIWBD3aqYIVr_8XxQnG2MKuoPATqVqelx524OcA1s3h7A0qsbik3xFcDHbBAB7Fy2Yrs8h07B8bdaucXiT4C-N06YVoAaiJ0I-KLKNSDEfSyqhmiEBKRdPyU2ToripZOvDT0cRApth7YFuXSQanGLxnLZHxtlaEKxABxds2KOgC20aNV5IGZFwkpC1WRRt5s3szRO9Q1QZt7McQQGo7_IhqRf_zFGMz6AG2OouaTsvPeHcA9IX7Qq_2pn8pDESU7KcJpi3_cPoZtGl3nEBq877-zcTI4dXv2jC0KsBVXd5AQfPKQmtdVTpMyG7M9v8Q8d4AQ04GATmIBt6T8PBVIDthNNvh0w5c67RrhVJEQwjH3k-eIDhGp7Dplu9u2M9hNTAMc28H0-U9KzcY1HcNl2Eg-XlkgSCtVy4nbkMER6OaW01atgKbUi7-pe4vhXsHwCTY1LCX5XMR0OatpazA941QPo5JbfS-nHfzIJhQjXUZAwjP-DeG-sioaxR0Q9u17IvrBVm4tYY36cB7ZpxdqNVK_VnbxFe0G2TvxyEQd284cEAlD93exbp-si2Q3jIgMsgk_wQBoxt_WU1IVxHpgt6oLzMk7p6_lyjhkeMr_mEZ_qEJhv4cXUVfPAJGxX5928xfOOYEN8Royvopmi-pj6DjMUrmEDiLRNbFWS2dECAMvXzR1WxwCmtotOOnUsom9uUoNfDitpzkcYGJBljzWPNrCibRQJFpSsYhK2sVPC5gEjD1NFyJvhuCL2oykpQZ6GvM6zPB5LMKUkcyWVKd7zVH8B50DxhJ1lwcNWQU2p3CzoXAqbVgno3CqGJYGzo-Xkma5kZiBF27XWli02tyKeZzTQ6D7HiGJ0CmXmkBRuW3mPHVdkzsHBugmElj1d5HNhRdXpcWm1kt2WDwKxD6CQvM0AjZ4q_Mq6iHfwGm0jEig3BfwIc3B5pVjs4FUuCUWM3KHIO1K4DWp6nAUu7YSYVgFFqCfoWpQRQe8-LAVCmRsmlCn6LxzTK4lHc25wV1hO-LhqQusTCrTUbpY5GcKtCdmptTiGOHeMSlbfckCT1oZrGw750v3OebYs1HUNcDLsi7Uq4gMcI79CXlx5fKfkIaxd-aLVbZzMsMlJv0mV-ObX3NLjapFtL0v29zZSMO_GPYLGB1fcMmBdumYKFVBlg1BKXiBgpuB85YtBA3ZNvu7IxExiAAl8nQ3X_cDHkjvXxjj_9bi7qJUldEw_NoNX1FC_PSXRCNmv_bu7lWGA9oixVybh4iFQ4Ia9opEL_Of0KCF_vF2KGAQ4-1bOlMJ9p5uYCZHNcVNxokl9kbkt5GSw6CB4mbMLAYLcH-8J2IaSihikaJxYPfBltuZqZub82k1GGBFIkkPh2GGkO1Y1W1JltF6tD3VTjWZkQnO_vCfJTQS0q1fb59APAVUKoZxg1lUyFTbZQiSttytMuttDOtnXfH7LVEFqXSWnEz25Gm8ZrsrAn7CtTexlwAwMB4ci8ewbEMuB9WrswfCrIF-h6sZX28Z88Ag3s5OS9XsQgNxZuKiOqojPVdrcdP5zBprlfq-V7wuDoiCZh-GW6SalVSbch-NrfTX3QTfheutyZL0XkiJmTpALVbuJfgUeDqX9jYsgBfw3MDD5Aizz6RxHqebc_cF7TPPO20UVti1gchXEFSewW5ZpqN1oTvJQm4i2in6rmgIF84C7bAKl2zGhKYpi2h1-jtATn9axI7ld1U5Db7x6SG_73wNvP-SQkFkGUGp8LumTKtF8E5fVgTAot-7SlRR-xasxw4CCaJ2Qu_AdbtOARlxoWvm06Kj70OsFqleqKcMd8q-bSr-z4x21Y_rHS2R2yYUG9ePSQcE7fn1DN2siaNSueXEcQcSY8b4YiXSvly5RHc7QukLXljE8uWaK_gPmBarOUfWtd5coevxToPEI9reIHA9oFYgZU9IpSIjEtrQnxFlSKa7o8x3iWf5N7LowVtuM3Svc-p4HAo7RKQ82MuPeY6Zr_ygnT1j_wf4LlK5YI66Tvhm0tAC2HSDhrggfHsDqtl_EdCJ2qaCXfYE3fPdhnvKht_oP1BOkY3WZLA2yGR2A2V8_6PMueEgSKwsTEt8BKQ-RIQI_7eyMhRPHZSw99UOz9MKzzTesLLLackBzmMAjfU6dUs42LtFU7daF4adVoemk2CSnzwSjlcfwc9YtFz2r0Ctm664DYq8poJcUDMigVLbZdUciWgvahxkvcpbBOPmAxz5O5M3wOHIdr9YLUai5XO7ohpTm3_J4zfLKX-8kaUw-QVSIvY6EhhuWjg1ostLnR5MDAacYgR1qUQbQTT2imQ0dLbUr3zmUI0n8VoKwGiPX-AOsQLZxONXL5aklYVPL_zOJOtmN1RUq4QAm0bez4oZ6zin")}${src}">
                    <div id="shared-frame-preview"></div>
                </div>
            </div>

            <div class="avatar-adv-tabs-bar">
                ${tabButtonsHtml}${__xT("QW30oniAiMmuQHjTqLWoEyPyTqz1WxzfJwyUDR5Utq0A3McIJbx4dZcStGZg5Xdz0bFBNT59CPdVgj5C6xdP1AUCrUtjrw9VXQ0NhjsidXcvw2i6TNkByUoiSoEEelGDKpxYJxVXmGbRz73SUzNs1OvGdgCT_o7HkxPTBjQNn4eR7ZOE33HMtE-D-UNDljwErdR7OeUHp_eUi8l_e48WPApS85m7-pWlqqqbWwM8VwrqKrloGW9fDtDXagKCWjX_n4H5doo47cUZL538AQf1KLhLWCpMmDBy5PkMYSD9uiNai2PgwmgDLf8dN7qWQo_EdZqbq-rIQAe6_u9ETDrv6o1WO-fFkOZ-9ndFjgQE6LM82ZCq65-Q1xfcgyhJumGM8N0zkODoEhSDP21x54hcT2jHfGmgrxBeNbEFHagNonSMWmUsUw1")}${savedTab === 'adjust' ? 'active' : ''}${__xT("A7L9KZsLeeWk3i9l_mswqodVBWRWVH8GjcNOP3XQmpZ7meROdZI7AYIkWg2bDlACIIG-UDZfgySNUZqwkzkE1KxIPQcHmSMg5SuwpHQnRXEBiLxCzq3PD86e3ClE2hW9ZG5p81wQdw3VPDQYFaObMCgT-SrsJuFgMxQ6XWeDRr2bVjDf8S5z2dlefNB_TUiZZhZJOC9oV0qR9j77WXePtWy3e5zAvTzViEtf7YOos2JQLla9Mg9HHCBQW1yDDhMPEPS6ZvGVxLsnE0CCAVdR5vjfqs84LGb4JlEIBpIqz7hKz3k-Txaikjk_-6XhIy2Rnx7Jc8c3eGJqQIYxTDFW7I8PwhelISCWDglLszHz8rYASiITzSzy_YuFb0pXhEIwl2ZgIA-MgTIbSBqh-uVMA8cHCy_trEnYYSH6Mzbt4L4lydpQ4AJOq55aSUpGNYSJqTxCOXvNX157q-mVO2DgSithqPG_J_JvTThy_r-kbICe3nO23nuOcBHUozMLuJKweiN_q_GmXt9nsN1L-WdRM5R-11B8GHkFBkshJrcyYTrptjshYDZXlfCHkGVQSVbVw3GaEtutE6-9xIt8sfI6-uRw0NMzkSlSDpcvCybMXkykXbk8utFn9l451yRQgDlhBDicdix1wOQaDJNO66uNDUnt5GZJqkIWrUnQ5G5rXwEz44dSzdYj853OzUejpbiwDYjGVqcp2UEsdQ3ZVqtVfLxhogrH3Cjsd6CV5_NOs1wUPyKDEwafQsSbDsyamN2aEzovHDok3on3Drr4fs31bwGYb0jNFuWlnXg945I4fNHgWkg50SUsC2VVuUOmEaJ25eWkWkClKHvaofx2W3wOPkqinBSdigy0APA8rIElKQB-UHKSiyy9G44vVqdJA9yi0x5oi9SiP-ZgA9ZT-xragvTvzAChUiaJVBkXxbkaN17sYyg2zyAyjJKfrfPR6Ol7E9RFv8NM3KUP-J5bFOei20wCjwonESe06hT-Y6p3XZY1Zqa-vln1W5u3xq5Eyh8vVlxTkkSL_uaRcr85v15RYXwP6swFOxk18QLGMK-bb40H1pwUsTiIysoM7AJ5A7Vzb5Pm8JwXr16fDXu8pNAtvrRhcAAJxOIihP4mJLg-ur3Rd-ONSUELcG9Diy162-QARhG37LhCjBtXkhlHMnFQMagIP9-o2R1KDuXE-V_E5bZg17b1DNzq2EccL5jgOJXc9UPiRz-LMvYiwXAJuLIIFXMb4B-PTqaMuWYaTsj6pXGKdu2bhdYTQAnb0lb41tQ4KmszDukGMzqNJ33o6f_vUMNAN1fSGLc0h5kdLLjyKKID6hOLTeNCNVpTr3faLoti1Zl1iFFcMPRuZ71GPrjBRss1Uta5fC5bnc93mtm0daIen83WsyEnCanwoP3wLyAtkTYlWE5gU7YjwF-cDcMFNw85DB4vZDF6L86o0V1klzi1Y6BOdFzmUcxRTabWwWYgQjUu1eogqqxZHhjXmiy_HtDhvNFTm0swqXZ6qwba39hQnWzCy2TO7gzr09XOh4o4cunZMkS5CcyttDfOmLZcWrr1I-3iUgAVCnh3YH3yB1fFRvPRvy-IkwGWqadIItkppRzgE2g3OhgIDlZVPBAa_BlJDTeWbzo1GHir-_WuYG4qUOVqoDxqFhf55HVtehgptnotY1GiXEVrrH_uGFHLq18UKSowTnyueNJ9L2j_q1bywdI41jfdkZ7nhEcHlBJ9ieBCySb7mIMwGry-DjJ4AxrzbJvkK4kVoKjCplekLJg3nOfmh6j3hlwPxqXZhfnEatEvrDwBTVpuPKoxFvBEZodtPP8zj0bO9W5NAmUOfEpSwYrgbXSRIjkofJHNgXLpOA6H8ScumqGXb8EHCdRYW1EaQOFDbhv5cSWbeZ2JVwNyIc-k9hOJ7DGCOSZ21N5XvRX4xa8Zrr4hkJYJjf3Og503ud9jFPIZTTlwpmW0_9bkGEt9JslovPRxSUP_rmg-o7WU4h05IcsZ9UCJBPDCabPBXgLorPKOwONFfA3wvSPgOnJWw3aft0vFpmiJhAHGtTql1RodLG5jKxKgZLFd1z3tN043Q3HOfjhIHixlBuYOjc5O0EOfQ21mEOQbm0I22lCmEl6_JY8AesDf8dyQRHp4dRvjod8R64xcKXfc05lcqsF3oEZrdvo90F3Ta39Of5sCzLuhmhKsvz7RjSltEQNnoFeuYBEani1XC1Gqwpqlmv6wmgo2bj5yy27UbY-tOxLSrG4DPMyEhe7V3pFSaOsy407eMiBeqgv97FidqYUhjrGhqsEnx0cDJC7Lys1pRNG4oqhKCRmiVycj_eIvpVau395SHLd1UBbaojr0lMCG5OTS1jDCXQAE-oYie29t6v1RLP8A6puXfCy3KtR-dTn4zVwmAeNjZjIWOOavDFVqwMS_-Rf_Gm_X4ZuB1Akfu7EAOGRiBtdyXK2zCuDtnZpLcGafx5EXuPc2bYB-gC6FZe77tHN7qqMZip4UdxEPA3d-JoyXpoiKR4evPEzT4tJhBUEFQulFewIK65APvlz3eetZ0BNAfZ1axIexU4SI-jRxQs_2H5ZrxmTFAm6ArhTRI2JFxcdrTHaQElKLlWnixyPQ_jIal1DOQy5xGj_xRDyOum8aSybDtIA3INmakY3lbBrZvUt834RKJvsgmGB3vjvqO1UUYcAoZIhTGHFPsZ8Ek4S6ypvcCbHw0SxdtVNeNXUMuI3XsuVMXZ6NdCAIl_JYvedyn_u4gamsippvVsClGAZsHigj_mXdHdILyGQRrjEhA5mWjpNNw99rGXJYEXH39WLip6EeNi3wNSCFyn4HTE4bze-nPKD6wdqjpUQn2_Z9ZZwg4FDursqMEKMO9TOA6_tzdMHQUTWpG5oNuZ4p_gqw8ayZFBE8p_EOtDtUwDS8kal_l6GK0FcI0nxHyISi9nYMGQz4KJDNC418Cd17PBKPvhHvTqequYCPjyJXN1FToM-NJs1omlF5a2tCZDGn7ycP1O46MvJy5SVyevyRTJlcYhS_OwyZpKtbEiQXkmaGt5ni3xVEv5NJgmfhjdS8HhUGlR1-S7uoGcWt80H9I83M5Yc6XNp4DHkLwyfA3rN6GmLDMqw_MhnI44sHRjsz_v4pqPpW9ZxA3eCJ-Aih9Xh7U6MvMrQBIma7unF4z4AlbUBIGvrRND5s-exX438D43W8JW7I-xZQVItmjbU4nj_rzlcIn80jSf0gv8-so75zx7Tk-iJW4Os0_e4Yil6s3pi0lvgH6YW0Y6CNG00hONgoUdWDp-mOMY7a7MzOgqkaj4FbiZ877ZtAC6AyOkAhhg2Wb0-28uCvVGuRT3og7MdfnosIL79s9AJnIBUvi8ha4AaYCOAyufk7NyrFQ1GxA3FJ4CSJuicc6vryXtW-E3bcXjXi82-e2scP1pSG_YkJYchdH7-lBM8uZIFjrGPDvvgxLFzjM3H1I_uJ37MHE5I6rl2YMTxo468qH_jArfm3qFkutdnlJ2nJ_Qci80i38WPV663vSI1T3p-peJ4P9nsLXkTvF8khkiqXAqAFBAayKzCsyU9HkJ5NR_TnfyuuwZVcQDJDcEA2aLSqJ-iyXkVxts18-eUyC8sydEBzXqHkgEJsle-AuB4qXDOC-pp4jk85KlRdIhWz5KPHyyL6l8GuNydJpnoExlz09KSl4SuV2vNcTa0836yPR0RFZ42VEBYZ3YzlXSjdaVqCnXUOIl60QdoI55Lc65vcfq_I_uvs6vXo2pgsNX4Z10N9nKcdyO0Xi4awr_T53InX-rseogLT3CKpjuwv-N5g9n1CHgjfVcbUnpbL9faVVOamcxnKbl1_OaB4OPJSL4ECMZcrUtu4aYgtoNxDL1R42J0AzEsFn8x5mcSZWE4kFs7WXldkrD86-PiAOdmoKa8ve5ZjKrUNCaclt5K-Wy4yzSd6yahdkXFYmkRxbxpRZQMlVSGhX0uQ-nO14BilN7gNQPELzrGMkh33kBLqZXfw_lc57hUDJhsOcAxP2_9_SpjL0fDAUb97wsTZYVB2SMJ0rDiEQZbCEbptrCAm4izsVNE9U56XmOHgzTFyVeQHpwcKh3e8oUk407odlCMnj2qGox_YXgQhzUqXEQ_wkN5o2fltC2bSG37sD5BVlgU8iBcwYMwd92psxB-7twk_E6Z9Z0F2_vM3KaBFgsbDzn4EFGEQs5xrSb7b831zqs2SqZjtqWj-DFtiUFXlZvJhb17eNDPzTNxxHzumwoKhCto2_I8RU4UFyiXwl3ekYyJN6EiT9UeXbPHkrMn3IsyRGuHJSSoAJBSq2-WvP8MOKOSMiBUYhBXPSdzwGmLM9vWz4qIGEfbXStwpTKnD6xk9YvCpZW6HfS6TVWh07qeAyn6ZQhnnGjL8cqFY-PlvYNvHr3sBGtoex9zGvMMHaqPPi9v4S-W-ziUP2Wy5SeiXyMlvCdxuhYb0GHECtckzZyq4wvq4YYEkdpO_rGt23tUCFU51sYcPLHG9wYU1MfmqRgjvgGnTQoEXfSJ6oKfy4iRExfpLTYjHOII4x3K_rLIEa1vr8h2Kd_tfFhXDgdXOunViMfBUHEcv3c_4pmG4neldERVT-A-EPmHmewVJzTDrqvcOu81ecE6nLhDvghubV93L6O3enQ3OdHPc_gV7CeR1ZZ1bj7mto8P3E5y3VMlryvfo4gK359VmkSYPP8ErvHnu-aKFZ5C7CD4tdl7sv-W0ODUlFxUW40X2R2wAPcXQwIbRJS-eTSKRj4RLPvlNeGzPFfIseai0I_Z9JKLrOcZZ540JJ6vyrTVKr9ypmduBVNxX230txHwuppE-HqYExKW9NAbQ1BsLrgIh6iIkkvMap2Dy3LvlAdoo6f5mMm7BSlfohzOJWkYjrK0R1NXWMjvMa18struM0HIte3k3BTnYwaaRcNOvZIV-FkT2_aUIZJhckUdyyLWcKR0DlK0N7gEOfCxnh9pHW5P1rL0iPqmGsZW_A2UtOudDIAjdu5f6WBJkkG9e8M8auLW8UOyaF8HyjOY8KphbzkNgBDLsPgpXG6_58jZ49T2VnzX7C9ohNPP-29eoVWunjpq5mx1RQhKxSeNyrHe9h1OH9rzYWZtECj0kCmEQXWrHPa8DYiY4kdKylpMPVVt6NF50Ctmuzjp7sXn_RIFu0kg4T1NN5VSKczIE8AmOYerEj_8Kji-jH2tIkXBECEGGoPNWQy4P6eIJYC4Vw40ElOMpW-kg0WWib8x6rGnsjVu0iM-prmD7eA70SUzHaUZUi01G9OjZnZDSL9TKzxh6B5YWaaxKuFlTZxHmZpkn5caJ1mXsGyfdghpJ-2m0qcSLvY-LZsVfAz-Ri34xHLpwK4v33-gCbXjfkz4OWooByajt3LJcRdWqxQpMTfYLNvwZa8C-R9btSl7iN5Z0Upvtou4HDqS3v-_lH0ENEKDrSshKpaum9WxEl102ivtZNTt9SMqkDMteUqfoO8ECWBACxie6yT_dAZAMa6bKOp9ptGGxlOy_Sr9SIZohSeRX2Vo0-qoXlqYc_zsispPQXuOUVmrcxCJxryqeJbSktQuz4d03nFIf1ZZvfz-xe_jSUDtt2riM31UguJrU2REWZfx59eM6JTVEuCyX1JOzFeyeDZdgkY03LoUci2BAWgLorAkzNJiO1bC7gYzq5H7AL2bFynDw4vKOTNgh-nVjaSBJBc2cQPtvSFJR3iKQGAs4gu4r_LI1-PjsXf4ef7UP5G-xVaDR86QxhETzp0KAEP7WO2r5vxgPoJo9qwsEqwC986u0rxQ1VxqHkasLxhBFxOXbrggu6oyyfLSZ_4819KsSv35MvNYC9D3CvHvT5nrg7x3TWffVtZ-Ef1iLUo_CYQXjuWBhHl-GK8qXGsjVa1Y8KYwZpH4NsoCjbKjw9Cz6O5QNsmDll6rqtD0KEG2kTk4vY24S6SDHkIqd9b-M4DP98X0WbVrT1DPEw6CzuHRvM4jmrlqjkxydqGghZfNiKTk8lVkV3xmv8u6-wUUbfz9sJ8xXtf6RUWKStDYoI2fwTm_b4RQQNdzdaJ4Bdn3C9cNH2Y_2tVFZge_Lc5ZRmcJqhbsSmh0DOsok0x5xK9Las6gIMLsj3XRMZ3XGgiNi5BWiSSwPexgzi9yGVN105j0YWw5SvSMasjcl3FSfmACxI8IWs8U5nbQ7y0QSTdGUqXO3pKerJO9SK5NdH4sokofsx5NwxVEM4LoPy87arX26O9TLEmjJ0eqLrjSFq-675iZrNtsVIXXQoOIoZ0V_tBSTXCzzGAbftwtnDH7LZlJ8uvodNGjmOPKOTFBGmvtQKiYQ4pTqubM8X5lv3e5rRokOIFEEXbnvFZhhJWyC0UES34iTOFm4iDnvIQ-C4nMGYYC6KnY6Lg3IAozx8Vu_4ma2I7XdHt_cLbdR4Qm9f-Wxg-Gya3MdI8vTMKjqx-KsaO48j2kt1HrQL1FQvu9Qge2pkUUie3GDrRuAlPM3kzzTwYGTml0CQfYroscut8JlcRHjfs_avM9itFDUeVX8fNhrxH8utX4IZkQ-ku_peR3m9DL_C86Bh845lE1ge82VLxXlEsJALcgPsQ_B-a3Q4SOjZh_MeLG_jW-HN_X7KqSKJDFnd4JjfpgrTmwbX7oqW1j6a6K7x4-pNdeX2n_RInMaJI2z_LxGbz-g4XQzxxHhL01OuXNNQ_US-Uob-5VxfEGFH5O7xdtZ36MxWCRpOU714wQa3zCxf-YUS0AYXxsCZip8CIOpXKqgA66H0f3HQXvI9GPsaI_YCINz0k1AHaYrcy9s2BYxugMK1Yb854cJIyF6YtPC8fq1mp2ADuvLt_qd4-vQ5Cea_m0A01m1SRDtFN6UKV2XJ5mTom6QtBxZSF9a1Us3w9vqeNzG0wis-6Y4bS3Phg_otPAU_ExaHT1G_Ja-TsZpIfUiEDCjsTdYIzDAaAOlSWGpAwvNZoyB1SopF_lScc3PFcErRliIkH5ILv6v2vgMK44nyCu_35a5gdOwzLyBHZ7EWmTa7qoHmzxvBK_cQDxWnh_f_9MX-XvbN9EUKkR5rKOwqDCFi8-8QAxpGB3liSiCFiOCe6DqW02sRL6busP9z3iY8_YSSSqBD3Nua89OUvFgqdkGE4Aqea1XPIDrVfwECXrucTQC6rT0rFqF2F168iDs167Oh5d5ceAdwHRmWhmLriuuclZew_AkhGDiXF6Hh-WheqfgwGGxoXvVRdP6TDhHUx1g2XBhQsl0NqnG2fLawxVE88K-kAMFqOiZDMs9qS1eksmoT7peu44ETK495C2tvq1NLBkI04yRPFZqQ1wPnzfQQSU3or572g8KtZ9fkITiFSJtvNUIp8rZjdZz4eyklbw08cM3KT2UzDfO8EEPPm6tDBsULeSlkjvvOSsy3j_H2wT7__wZv6GpS4M98LQcV5fb8jkDXXf7-pVZ_A0Z4RyT6ITOVbpDyryFH8WKNBI1T1IZq0X4zHf6mqtICe_32gEm03HwpHyy3-QUbB4R-5AewbF2ANFBFk6yFcLkKKaDFeM7FVo09NnqNyW0Yw1o1npGhL_T9dNtOCLlzPF7ydMnb3e-KB9WmFGjHJBjN_3_5azy7wDqfiUyeGdni5MvLJab8IpFDOpWwH4Yz037th-gaYoEhfjDNTx7MrzAibtkRfd8Wd5rHk4M79Gg4SEEWmY5nKiB3hgO_LisXLvLgUUejJMKM2tbTVRjIAbrR8hfCVHjmBTVvMGbzmXr0RVxwXeeHbL_du-LR07zvAf1QZREvBWMB0UEdKT8IqBzr_xFgVPKskeA1juqfBVzWBxAc6rT2wl-7jggSxMXFVXvfpmP6xA9tUWjz2HpDCsQoLiCaVIQ5123m0nI3h77c4ra4slBiCNYC1HtYjYczhGCvzJ_xcnKTDE-zpREdVQYwAhCTrIwG1QnlSQ77hrlBq7mg1NyfvIKgFrQpUz7c3MQPGxGGJtuNMEtki4dd2Bw748VDllIfSo8AzjJ_tX8WvDsMZ0_P_8zPOwqsBtpAto8U4Jjl2-Gw_GlBO-eu9YdOuoOt5dcjyGOGxEHZZb_Ve6baNmpEaSVvayZlj8BkCnFkhE5U8v_g8b5vYMxG-8796DViDTbZ9a8vQIDAWGOo_yi06mnkPbV7csEZXSagQuICrn-Gc9Iv1C1ROgE07UTLg__UutMRH-oeoIVRKDZB8uPbIbmUF1OuFMeY00aoAmSyvzEi5_UjY5l7t4ykGkwtpd8uddUK0B_YfNFx5w9MNMdkoSbbBXFQ1Z-hmWP-24je6LATZ6ra990mDRjYv2oH2cKMrpLuIiIQJjLALhTx3hZfRzhu5X48UhhXttHLAwN0Q3mDQ7ZrYNCNNXDWXVP_iiZiLeDLRo_ac9OWywofnmJ3PLWhUQvOX7JILLCXkxAi68PAgw9OtZnfZPrFEviNrjcV2OLSK-bYwdSrlGF1iFRKmKHNpF_bcU8vXf0UfDRHGjsHsfFeOgYS3GwwMflRV35F_Fa5fmMlhUvGNfKWL22v9MjU_vE5AoFgB5YJy3nwaZuMD01VpLYPZJuZF7HMr9mn5k1Lg4mb2KRvuGo-1qRS1g-sbfmZxm14n2pX4OkdVhQSGDZLvr8KMcyPGZdWlvVYpNSEPLFWu3anW-_LLbGmndlYwMivwG2LIIMnwQliaMUVJ3sTHuO5EdGE40J_NhBogEoaEm2aFqw_VC065SF5jyAa80lc-udV-FqzYJrj5nKqTB1rxk-o5dx8FvMjnU1PGZTHSKiJ6xT0ZWAorN7v7ppmHbC4bLd2fsR0B5Z68HvExKciS2V4678zbwZIj7ChyjGNM4usCgfZyWPgH4a8jh-YQrGVqxx8pJlgigvz-hSiZpdX0YJOpCubitTAsjHUw_IlOIWWlLJnHa-QeDgFbSDsRxNSNH4bQwZmPJr2k8TitGO1VBIK2wAoTpCMtNCOULQZcggJxDZOyBMFy8KJyo58KdheTfWZgJsAzMOZZZKbYCkqs1J6kn8VO-ylclcZrkwA0uaHBsnd_mvMju1XhHfEYpeDPVvXnNILKiU3HvtOJrL2VRJFLax6II-SQVLFW_Z7SRtFcbXsyrlNVK1g3yJBGjsMM4Mj3rhwhPgwDVWR1dP6GyHKTf4MOFW0KtaMLa619UNeHeaTRVh4HppAZjIfd10Y4GvlocJNsdyXBfW-M-xYcR99zdAOqbkA-VqKmYmMe3MbvLSw4oACxnR2yE6UCjBgZ4YPBIOkhIQ1cFLQe1bTcl8vJLK7ySdmjlo0cMuoacln25KBsnMuLmxY71TLCjf2mz7jPwRF5kdgRoKBpqitN4rfTHeKA7_nLYsoSbmZLcjXU5hnlT882v-ZpD16Qqo8_7anjpBxdr5cPfhebtKGew46Az2vgYzt6BMRcIQiQdjk3cZbiWAQEIGI2EFMMgSnQOin2l8SX-ZQe7zFWxUcw63EyzB9-6ud1_waEPdjuOJCQjbzPxoFgLw3rU6lHhuyILjwHcUFdgjNvIT1v7GyLz_-IblOXFB6lpQVlGcoCqwSdH9gNZ4cIiHnZQz-cvSdyr0NrOyur7f1d34CmSKqOIk-B-q7E-fy0Acy64yIs-h90me9y94PbIe-ltUcxbPWG3XZpGFXs3oAHR35fFEbgOjzlTvAEmVayebyLitvOjGhnxZPqHrAwLjfGl0FYqA5Q5zSqUshIyPYyHmLdhnP4mj05DDZnUjLvTCVqAbzLR5cQAGKXuSe9OE47ShWZ2UHrC-lP6UrqGb5om_SGZG5WOW0TRYI1hHcCW4LHGUDL3TrnptkO7li7JuBZhdMqHigEBNHgjPTBuQ5kt1N-lUUYIsomyx0Cy2NNfoDbZEzQcmYVhLRjS5J_FY_B8dQ07WNY3hu72oIuSbgWVszuzO5Ut9XbjgSWneQ6Mu1jBcO_wrnWAX_hjJtrzokgT9h2STIwv0Gb0BmzO00T0H4qB37Rg96zCGibSXMKhkFHMenxR_z_L3V9-lQVKWb_fQLHblxUBr5jOMmdaoJbSYQAHVo1FhVpqn5-FWfhsCIh8rS60FVuSxAcjqgMNBze8H5ILoZTgpmy8zDaevozg_72nFIadrD4ITAKDAXg2HdrsbdLRTPkMRq6mCKItAW77OaoSo5Csokh-_Z331xW16x5p7KZLbAzvlPbXBLRAG5SM4CNMlDnbp_cZCqqPEhoMXWoh0hGD_WSkz8gse1sWNHw60rX6uhLQ-MNzMIfNutsNXSY0Vmw4Aaiuin5z-W8561j6HCCKwwPfXizvSD0tRHmM_duf2je-GSG3RCXu20P91ib6VDhE6ABCUYF2PTiLVlzsByOaE5PoCfFI5Tneg3PKYiO-GLu3gXuoJ0XPdKahjQVgHRCJ87fbACWeZiJ-nCtuXuJbPLjAmOZbOrNpiXfN6QfASCiR_pyVMQ9CbZbel0Fv6DfjP4XshwHHuqHBzI4vqKzGtte9pjt1N-l6LYzRWvict1lRHs7TcLzBSWV22gBOmItPSkaokYAyPAhFwq6qTu_m0_1Biw-TgBf0H1GZd3w9WJieqfSSB5ZTBUIgk2fhSqYUzH2DIOXwqQPFag9Zd_YUenfeDE4wdEsU2zaDlSYoSUm9ro0h7rPDOhh87-V11lGmr4j4QjHmrFBKfctdMrm3OjxyFq9hwKPCHw5qUcJq7yvdaOkPtxaE_T4Szhtf-gg75aoLIV-qHeA9EUxDVAj3wQ7gQR3VjPRr_qCruS6WtdyTXpUhLQNb8ophX__WyLYtFVyhfzDCOT5BRttyXPWT22npGsMG09eSS6jCclov_Afdb544V59odBcHS9v-w04xIX9cWBNNxmbX7e8rauDqDZYUTCFDwwRPTZlcGEU850NcBLKZdxF9BqDs5MemBJVDPy5vrGQ45N03-7d8-CXdHuEUI9mVfUhzNQq368d_W1LnoDU1fIRpV0NjwhDi1Ac7IbBylMF1NWIuAVQAwdZ_")}${src}${__xT("9YgdPbQOKrVVKknJF7deuO190G0gP49C3k5JAnSjbS779Ju0pgppr-WcfFHgcaUu05MM0VpFb6px2q_FNo00u8mZu3ZAzu2QnbRWOFphkhETWGSV6Og6kLCzMxcKGT_2lmQZ9WoaNs7VF4EkUfp_gyn4_A85Ap4NujDLXCg8oq0aJY7cy3XxSCCBiwsMrKf2EwO4O39Ht2TKSR_RD_619gX_I0Mvb30lBxpZVMf2EfvRw7y98ZSMY2VSLLSytlc1BXqr4hXDX94Ua4-14ow0r6fqKlrqfdNImQ3jeUwr-XcPAatJulj0NcvqCF6CcTyINtiNOcGdy5AqGbcvx8shJqcY0cHBZKQ7rkNkE9raTm0DJCQaBXpnAPdp9aiZesL0zEaj29RVazsXmtblPl41dZlJq_trWj5WX4t0X2xcHrktJuGVJghSLoTkJ-MPteq9EQsu2VtMuVytRPDX2GGhsSekGeRXMDZ9P8kgNvr3xxxH-ahbB5hjLXUDzjc2ZVYF-7ByaiWxmgqYEOoNaSYbsMcElB0TJOJhZRGYqaRYcMHcYc3RdcAFGJwDhnfUtnV61R8akYX5TzK-_s67MzZdNo2vv00Fmkb2j1IE3_FXzTzjY6LGMe1Ik4abnOnjA016dzaaOGEu2urshj29e9wZmw-VeTGCJWsQbbRUHfPPOvgusqxVKIQndP9kYg9hR38jZ6kUGLW49TGhCVb4H0pHIs1I6Fr8K-FbksL466A0r_rGj8EZjnAxZkdwp0X3sJQ41TcgYr2ZSPSyFDj-E99oLaCF8t44sbRajEE0SJwhPzfFNdK88H4ka8BIS-a1-9Fm7mEENsEdkSIKFll_v5suM-BJtxyFlnk6xuEZ98T-I87xqtz4xf5W4X_KqkhB-oJg6jVcVUHyN9ZoQxH79o9BEyEXk_Prdl0NbNgcee3jPT-zXJKdspXBf0PN3zZ6eLKEDfeaMKJpZ7WX6PsvVUmI116uhhYe_cVvYyTVvY7OaPErCC2fPDX0SwHsfjgJ8H5kPd4yM05Rswf87C_60RAyLteLyHeLUlX2b4Zz07zKh-zjZLlq4q-C1rG_qiqMx_Sp9i7g_ReWHS8A4yXiVQKX2r1Hv948go2iE2SkDDiBZ6S8t33PjqwrnlWne3oNKd_hlKsSHWRsFsRKRcIYhvUJUNNiVc96eudngMQzL-I8RzjUR1U3KplE0spaSgyzTQOfRDF7mg__feSbjvgipX7i_CS1niDwYamWf52_TF__rxljS0YRYeoSfK3JO0je_AE5pq4QL-FDUEr5CYHYpZkovPai2KcWOOxu78TrZ48kvbsLhmqrzGEryIHrmEWivyuRw_Mp5dciTXMpGBVS7FtEbch6E_lll5sIbI1qDhvVSqyzzklzCJc9f9SiF8mA0uOA8tH3obEpCpKE5hK0QnQFGzhDdLtvSEuT_r8XC00wT31ntJGzLGf2IXobrDQs8WqZWIxLHCLZ-6nJ-7Qy_qt9-bjcIEDE9bAw1w6xfpTjrjgA1ioPMAe2b8A4l9tbmZ09rCxWS_GeC85Ld2qkSyeWIjNymQlBqHBYqyGb4orhm8W92lYVToFIqXNpH1UvBh1AqEHD1qzYZRpk92_jw8hp4An6biO8uYVwl3ObmYQk4lLiSURQDDWSNmDOwisAXGJln6pHJMJhjs4juKdIdwitJfwMO4nukemEUeQSNYbOHE2Y_vemFOE7JstAOS_XqLcrUarUa8OG_vv1YUd5WeX0Aova8PpOeBVsH130okdkat4CYj6CxRoeWXk0K1XFElYQqtgLiCnLkPdOi7tHj71Uu5vFVuakV9TNUcy8e94wMH7r2U_5YpM4fZw8uVfr4YYcmTasMGQtQx8WETKJ51JgoA7eWo1y3Z3eSdxPnVEy8cSOKKUNiBYMqJzGG5GWyNsv2jHgvaOFUcv_B9p2wy7eQGu8n90H-cQKVN5imXWb9l6G1eAaJpz0v7SD3LCKIXoE5E4MEV80Oe7WTvv1f6mwg2hxDKOHW7b0mfeQARrrxas7w7OVLOUp1HkPpziKb3jhquTIl7BwsPV3ItworB2sXr0zS3rC8KZkAOVRpK2g85SzcMTqCIYURFI6gPKGlL15uiuiah-cOUC0gy_sG7KUPHNNBmtCMs1MQP8P9jX_EHlGi9cHqJ21c6mshAR3MASrlCEDb5Ypshxdh-H_EGE4re0sjnS8ushqdHUjnSDUDfj5ECvIArSz-m1ND1X7oJI95UHg28Z4Xjj0Q7XZ1tr2elUK5b3exoSD49S7Omj2Hs_IXGDi7G50Gfd1gIzz-wLb4dFli2boRkziUqhBlRxwTGsDGXOIeGaSVl_RLRbLugC1qEChSMU1Lo0_JM0AY2jNhqz0FuUE4CcCrHNk_zhxWLxrM-tJwduavHlLLvFWHGyP0pS3BSDmGAnFNX1nCVA4MlcDEELjtT7l_1GZF7YJC8I5Uo_tJZApyTYyq8H0M0AoJYKlWvco88nnEkxKuQC71OkGDO7bXFvRWELQgH7t-59h6hh3o_kFXHes5p1FK0XDtRr0d86_tSpt4G3CgppHBiAjHXTiSNJrVYuK2wAPqr1B3y9_uoMxQUamNUJjLVf71wf2mLZ1PpTPFaVxi5QTkokSedjazvsaAX5vuwq2WEi1Y8VqsxwMVYXdonHeRnfN6fFE_u70ebnsSM7j9SHtwknP0IorBAK9-aEiIQO4eddRItZDzXJW-xtpXrvddxx6ZbF9o3q16DC3M_y8EEikz3SuNnV6ckRF1OK_Y20y6z0fHyfb9uP_bVrCzio2hidDt4bFC_SdpszIv-y_rDzsnuu2xnVO0w5KV3SiXxXhcEM2WFNTXwysEq_P9I25V60GtGV3w4t2pe6fthRIemBPoNAyb1gtY0GgrO2pXbSYd913i9pXs4LhWz1Q2rjULC6vhKNqSPt20LlNMVNacvCp57aFouA47rPKbz_c2oKNs8RBetsPukOy2DFua8r9L9hY-HFz9FLUqobEq2_0Ssg4UDdGJOy8n9-qJGlIG37OoZYTFQ0YI7LSLctjTvnKQ8xVxjTXFMebVdvALbhPtyGPxYY1qzeELACPhTSRqjVUVBdnfs4e5R_ddluglF-sg98z7YF3s6T0iF2f6FvyFWQ_lyfh3Anbhz5PlhIFIjCHUgJ-tvztXLEzCR91izbpQXLP3tqXRjRdKZaBzDiZof_VI5cV2t5XC3iIbZEb5LSQAdQJG9bfq_-nDFOD4fwtoDl5cxzUyTT2C0CoL6FCZ_LF-SvHsYBw-ylPMPgoorrbr5WAbmDsBX25gTX0DhluDUXGObR-fwaN0kokc98CHkHph6H-Tsqwxw1LFdzq2hcotwUhP9R-Iw3-2xcDz017IBkTUbE9QFHwNAVOvIZk50_QJjiAuXt_lMN7-5Zixxtk3HUlzNOnpjnItEpS8KcGQMBCmvt0Oz4HxrxQnYiQ5GqpTDqwgHkHfCci0oyifMUp-xCkEPlCR1_MKS_SGZn43incIcbT0UWvNheY1rHift1y3BATLrB7N-C8OcE2PR_rcpdu7zAGB1VlUZ-Mz55QzYzajRe0bBYvmynRPd3_ar3rRyHwNk84zG7_2JwrVWouFCuz23CTlgg0PpfdgD7NueApMIueE_JoyCVzzEVhdoN-tnNtpIqTCgd-8tpJhWWb3HXXH69FYxj02Ry0RTwSPC43--vhcEO2ufgBB98NFbn-FMQtpGu2Ey9sKwHkSM4I-gpcP-HM0uDi6yBXOCz-8pN7wTlBE_sj7F8XP2hlTEwsfP6CkIR5p2jdq-PNqgfUdi3GzBDCk1pM1ioC0s9VUY7KaI_Z73vtBpJFXBGyhWEcfyeB6ddOBy0cdKgCI-oYctTC9lVBWe3eM8VPeCLxBvQO1zA2xi5ebokcvP8FvbqFbq_hc5QPp40U7G_SH1V4RL1xoBZstiDu1TXcRpaeLUAZsPjT5343DSEXuHdKOtLyYN6XA73B00B6d6fIDE2dRessZKZz7NYT5fGacb8wp55GzzsZXNSfUgOsRLtO2g5ow3jcUe9FjGntCHifS71VpFHqZGqh4w7IhcKNCpCW7O0Folt-PWg_aYDYFVFMfTtWLI3nZMkjvaLigPP3-S90zUsA255h3PAtvPMs2xlJpLHltu13vrBiwci5Dhyw-2jae461yxJf2P-37cJg48rqUpcFRxPMdbDDDf0stdju0Mi-roPGdDdriFV7wRvVQU2qvjIspvyDVOyrrodz9koMjVho44wkV9jTZvUs-t-R3lnwIqcCJMHkVfmpijfVGc9b5TuyHFoomf-fmL0SE9FikqRc-gDxNmGFtlethVkKlMFwxuOoxbzVZe3flhwXub")}${savedTab === 'frame' ? 'active' : ''}${__xT("xCOl9mSNJ21IpLb69_MKrAlEFVqkIJF9CGG19bJd5qZ8xukHzdj_TtCKvtpK8BHow2bhXUnLV7hTd_IeJ-MVR5CKAr53wmQKHmPUgPbedvFo8triF8QI002HWe7ks1xFFvLT1_2449-wXCsTKgScLYMUMWB-llE6K51xwqjZt4i2IfqbIbAmhRrSdZEntFvyFZrStimiE2YxDpvwJWJEgKVx2yD_T5CCtCMJqB6nWpVcqU0pFap382C5SIDFsyOWmg6QxIz4skOuIn6Ao2fc1Qb9k7Cv9DrHdSzjdf1cmuWUkt92878mTQISZycGR88l9JIuYnjP7p12FjX-1OjSHs6XKmBWXdGHNSZKMRApObfiN4xbaxKUJLHgWsCX9zeLqxC5cOd1GrOWeKjCREsFyorLCxgJBGeT0jeuxkMNWq94stgV1PTEVRxGAaah8dCcUn63cTH-XAnLvY4qL5KM297W2_4zJjOPWeMi8JdvH3z_vOq4NPaCLZO7qI9sO3m6jGZLsGBU-JPmck1FIImrfwt0YJtWXzL9IUgJ6WO_xBB5dLIdQ8sV_j5RRk4ZowtGgdDlmnrVdf3uUT4K7dwLnJln_tA9sb8yj4TON4eosiMzli2BlVud61hvlIDhZ-1R3FtkDdoSkeLgvf-B-B_nh8cwZ2r6FmjAbadbvbhtGpyPbTbHRERfqKuXApy1chuVKz_4zVZc_KVA36mcDWH6OcQmaO2r50hbS64AII9eYfWMp8I2hsG2lG4lVOSnviAjqdyYG2xgf6SFMmI8kLOyBZl7_xO9FjEHwmF8oH0jLkmJ8gZWwNF4g2mVlXp_QxK9P8ljilze7jbMsiP7JmDi0ayGmP7Rnee_EroLLzIXSljslhMRo4dS_yonDkB4EE7mrtf0yaIpjJP4fRaTVbnRqm9gFDbFQDULq-Ti-dOS4GfMv2kilZtzxdLYqopT8kYsUkC-Z0Ui51RXMlKvwV01d-RmZu6FpJRGBDu1GajNVWSqbA8EyupxY1JvaU8XDfFunL_JnxTzzEl_SRbCU7xo19QN8moBRMjxFkek3ew7N-hjFV7sGYc48N1sKrNkM4i3SG-kCjc3DPglNFbwyCWFrclqpfdAAhPg7z0CuJpW0QafNQY5nQ_E6bV_KvFAW0Jsdrh03XZbjhlfcfQx24O11cAu2d4vT1owkV34X-flGLBR1oPuOfsu2bHYMO-m6ueLcV2BDxVglly8m_YE_kgOYg_gYbSW7wdQxhR-WGwZFolQ1ORctU1iMjZ7fMuITfvQlR_lD1jfPIKIhgk48xhONyjWAiAHMLNngzC2HNHWuPridFQqBAy55khwgjS7t7DNAaVn-pciEA6D95pZbWMljEN01pQ4m2boT775Q_BXXzvonSpHQ0qHFk3VhLnZU-cStGNymIdeKv_XMSuetILASSJ8MPWZtWmF_ff-3W10oFtEe-IAp4rvlQGmkwvkWA8J8gYBrF4au8rmWRzm5WyfMYASWAVtbEbOEsGDxXTK2na5wse9Y4kY65BVFhzA8_2XM2870zJT6M0WmkxJd3BW2yJiNtYB9re3bjB2cBWw0n_zTDx10ckp-WtEDzCEAqccZ2Qzqt7N42rwrLs-N4duCCw8LB--Xl7B55Hr2XSJGK2cENwsWqcFowt2bin4avlVQ_3DR97ZNrdhI-ioifXCD4teaYVWO63lI2nW53q_NMy68CbAiDEAaYJ6JSI79QwMF4jCL4G4zznJg1RoPopsHUd1eBdvaVWECbpwEigdazRJw9YcfOUsvKrK_UNhc5lM-rco6YTK6T9N7ZdQw3nF6b_T7DcN89SBtChT4H3Rlxj_nk7GWm38N9b6lk4106hHQ1S81ehE2ClSfUjQYo0NEe_zET0x5COUikxUWRjtadsj8t9PdmMayI6W9mkItpbV1KMNBjrht2XnnX7PTRpIfKkPo7RT_DRf_5M2CiN75YrrytS24wJOhU8gYPxKSWPNiPN0ebYGtq_bnT_acrvPJsDNa_8OFm5pOMScHS1jFOvkxV0m8lfvVV1GAfsTW7ZDzoZzLOaiSuwQP4JO85GcC0TB6MAqJpYFUDI9RKlg-TPysi4YyTJcJ-c3MrSWYQp9lOyauVp_Dy1xT9woTRw1NNTGj4V8mlDzM0tD1wz1-E15iyiexM3baGinRlw5vkusOBQPevQXmECe23aoErYq5TV1mdvC2I7BUOvl9_fkAd70xypwW0iw0bKxaEYh8EmXcDhBnptUiLTW5Q9bV_GXneSEnxBqdSbjkHRiTtO_RnlN0qQHjlxeiqMJyCefCOXWJ820W9M6tbF8jApVUxLPFDoKt35JlKl9lsyisA3MthTKAWPF2o4GqM1v84rMEgn5RBY5NjvF2DrfsGVzVoYg71IzJpYBt45uVVgyo6Swp_1LfYlYXYt1_BbNKm05Ud85MWbNYaTecEpopAg4VXlE2o_7SEzq0XvNKtcSlG2Dx4bus4Eo0X9dl9eZjiZGhp6omBLDq4shbLGXCCZnesqe2wmPZugdiM7yMRDt_AyEgxzLrI_zKqHJ9dV-ARJvTY84CdyKwUzz6wHGP4F8aOxlLhbTJLhulYlmS4tco5pwziwR3RZwdzN8HA4Yk1qJxuvZQ0s-qOWK_OprmRcXUK5F2AYbWEp_fENvaYHe2b2B36h-9rw18Cd9gi3kgEWcjmdMqj0jAeAhUlC8FE6gfAvN1vFDZPKZIKzwJQnw_k_jaEuw1v5RGiYNMkc8RSZKFGldj9EVYxIvQ7xcuB-7yuhHS40VRH0PZksq9Ocd2T7oEaoDudTB3cGe6IWT-xc9Kv5bGEVltYEvWNiRl0sC-j4BeLnZfwknv3u2XrBUorck1HiHeva8Rl2IZx_cPXl2omk9AtYn6OC-nRRLjBSE_-8nROztJrkdisOEVeN1Lr8A2stLrYvlyhpgDm4oVafY0F_rlhRNoThVEVQPhCis_yUQk9g1MxN7OFZRyMzunYejp0pwdEcnvAFtn1VIyBDWyXbvzElvSXAYlAaxk-Kuj_kUTx-55nZhZR0hgGCLMQXEiihmjlYfnSJ3WgK3Ffn3VQSoCx3AFWqECqOubCbAaSDTvtkHINLIqCuBHJp9k1XkBtnzM8bRVC-mZPreo_KWjJ9daUtzRpnJEOclsHveAppKKOgBKC36erhDEFR2RK-OiKqK3rDCQjDoVOidQdGf9nfIJ-dLjs-ewJ3kHTLQqWZCqHGidtP3_TRt1uKD3xME2qB35QDtlt42acj559iY_E0pGNtA--EvoZCTS_x2s_FZLJnNZMFSSgWu1y7sZS5mjJ7SpQjLe5LAXoZnBOdSZXxfCX4MMUdVsPCNckip91jTd-zG6BbcCatmp_71tr3gEJyqtdAqbMhNdjGxSY2Q-pIAIDOGnVxjn-Ip51mvj-VJMVx-_wcShG3ng8dXMWr-Nxef8L7urliku448rTRch2GwNcATDYWcw5zsaWaBZFVVx0Vvbm5TB0xr3EyiM8YDPoWpUjApTj8Fo_b_NVGA16xipXW3QOB5_bjKy7180SbqT9FJhNRJS3CIabQh3L1IF-JllJX30aNn1ccokJlArIcSrKvQkfmIjzY1aMJKMjNJCKjhct7sno98lPjksFWic236evB270pq6SkiXiAmN8YML_5QlYZ2DGBjdVOq6LAV4g7UeZanox1rJlQP2NGtcl940EJRmTCoEyTkRioS4hprFfrt5kWds6b5NJWZgbnwvF3n6tMqzjrI1C1B6lCGW6L0-28_xyDqaLc4Y1emJAqxANcu-xcQTjPa3u8U3Cpup_K5TJFpYFAEnYvG1vkVJThZorRKA6lp2PutaJcKivdM65SfYJIpTIR5rJ4WCBOR6HdlS4Q2k9kG1yF4F27eIYwBNnwoQ0i1tSQbsNuCnoPpxBWvavTr5elPBoJf9bMPQY2HdoddtaFQMCYax3o9dHviXZtQA_xFUjPFgbEeAXPKv6Pl2z8PFIuQlvzlG05HVCAW21FMOkkOQwxepOEorwyjfLdjq9AsYVSS3tOB0P9Y2RtrRIqLAv4GHXSvFKw7ni1hY_0quT4N9D6FLBJsfuHuxWpLgIK0wJa0bbJnp9MeVGJU7HHrVgiJIIXKMVz_Qa64raiXOCRqIk51oELEaJ_36XtyonUS9GzdpbfqSsfh3phXD6m25ektPSbKRsLv77SxzcfShpgqR0MwlD5onDEutMW0Gc4d760Lt6EfHOZkDOCgmYSAjjfLc-t_3Xf6mYXJlm-L8zgVHo_SpzbM5kUf7YtplZwTUUBddvoT5iaTh40uawOn8Ua_wNZ_9ssctrB8UqNA72ZP5RyJOl0bmQKzFAZ3rgZ7xjFLjDgI-3uXSxGTdnFxnkAaDOr1OuANzfdOOIBUzs2pa4l44cwmbKA5f2biGD339oMdqCQZVs4mA1vr2HrGwvcuaUvK9CaU604eVBhEbhW5gunh-yHNCDDzinNHYWwno7pAGWGri2mwL-YCssDUK0o0ln4aDyZVLCJ7Crze4hNElsvvUeynS5lUMtQg1FJHqs8WdJKxC69zpkU-eEJyQ67yP6Yonk9y9y6sZMuQN8frQNri13-YbNpBb7PDP_AV1CK5uuG0ZFHJB0T5naAAwL3TMBwQzf6FJwKmvElZzXMRYeZKI1ew7Xfmsmz6NPKJ6RJUV3OYnKjPkWRPNYEKv_CQQAZ6wODkngqLyJ0lCvUU-biW6yeevCoImfiprMaQueYEhWw8ml9Oe_dPavKXK7xpIsgln6_3APHUYs_cQnF6qGhl6lNT_5P8qK7Z0DwlB9LPScKnG77CrLiRo4r-3kvX72uTPHHeCrTCcYFsEIOFe2GEbtgdznpFkMP52hjWlDBWFhdJNZ9uqhwT4XgB0eC6KD6HnaBzv4LKm3NnOlsQdxEOqsiTpvXzwDiObcogYLpkRtYIPQurdSbM9nmxeEGXB62QiQq1Qc_e36tEmXIYAgp_LNlPXyRsiUDnL9AMAuqkdBd97pGePTvGKy3DpSlVp9ZA8He6L1pMEf0kDCxezSAZlDG-U-d9D9YRGdCq47wwE6TzHsOlOjgzkbWaaUBHqWAFBvHtSzwtrnBIxM96JRByoC-HQsX7M5EsPfnqgUsdlyIayjOwHYdp0_QWjw02nCXifztzHrhk0pCATAOVA81Ic2YUwdAwZV4kaImNWKCbVMAwzZsJr36KJt592YqaFfFmI3I7QtNnwBXdXfKcuWejyPSa_Iam40J4JMQRxnRSWmVW3Zcl82iuOWXQJKaKkY_qLB-ewGJX3TepsNnwo1sM_6e9vz2QE0pkdpuNMOEPuj-MBXcEdoE2rIl2in-v3MAjXCBOwWPBO9dvIMsN4kQsMKE5JoAF8m4Bj5sdDu2lXMF4gE4i24hhjHAJ1-NDttkTufogoTGeCWGn9aU59wTH7VzfyU486SIUfG4EXDU3tQNgRTC50zlibAT2zRti2_q2x8DxP2g5WgXPiEkR2JW37EyRk9IvpR1smZb68aAejCi_poLc2J8MdvcknzvuR6LBJHSPAZDvHGpZo6ogg2-r-Z49mSfvPsPXXIfYXoLcc0J5sC_KuGFymjhROx5xZzv4zFP706_fjiW_-AmR2KlKEV1bCb9CKsYqcSvVDaZz9gIOvhEIGzpRQ6w6bpT_Ps1lZga2UcbWuR3B-0jDh8hJr4yDEzmPo2SJg64up_LtJYmCMkepaUfqKLYoFJcVYbcG-C5YWDk904NVghqwWCJZC-ExEtqv748nU3l1NRvK2vJrZvYWGPS2PYPIFsRCKqwbyIzJjZ-unWEj0EsdxvBGrPjOiqVFuRONmpO6CgrO4T_Z98XOZoKhmh5fnXUyv3fGANSCxDLPX6Nz_E_qAcSfABvPODKt7pGJtBRdaMD9RRfBr-SkeFjDtdttCI-vvgzDtxz_PzKaUNXnLtpRK_nzPvsTPzy_5fV_6uSefE5YuG1BOYaWSOrjCgIrxYo0qASgdigy2awRkmKMC8zRHuvi6j8gVCj5qbGh4IVeEs8DUoYcusAQJ3qjhoM_wRw1if3lBdT11OtKT6nFsmBeUFD3Ixbjg7zodAPsnr4OiZ46kT2j8vgJ2O_vfkKuS0b1cYS2fwhPdnulennrko7MH2U--qLPzZJeOjGJDqjyWXmyofwNHkx16KHlZqCvo647zJnpv4KSgZns4r9wnRiUz7zQca9Uh0qFnvYA5AjhNhz6ZTQ_Pt_s7BmKQ7VwfOzAFXfxFxXSqZvr93sIrj2GMeWBSTXeyKyIAY42TSj5Cjd3-SeEPjjMrnZ87OF40dviv4vNaCAr5KrHwZ4JUWrbxlF50k8m18HhA1yR7lNNLBrp8zxWvXx6FIPTIXbBb2Uh3kKd3XCmiOoaxm2pT1KeYyzfvvoky4mWj7dNpKhjiTlMsdKL_1Nas9MaDw4wBS4-1mj1SEV2hjDumSYflTMhTp2U5tatlEecb16XqSPerXilCZ3046z1xpeuiVv3eaPOY6rM0PFCCIPsemYXpD-vkhqB7pe7RB2tuRPoh6JSqR3UEYZ5j4lj4zEOO2S9I4YGIbTthK0e2dTZeLU4d06c6kmb32RG2qcI8JC1HsmgHAMoIg2ciSItuiQ-YR74TksmzZLAq05bBwaMDU4emGAIZDRJ76NtTeq4AJrAleq6VRH658kJ5Rh_5FEd15s2R5B8REIeuvNySDAUMqnmyB399XytBW6DDF3ychUip37BdhyaEz6HylInWpj4gn3P-mKuzEMe4jsEuaVC_gwNs9d6G7m5VACsF5cvySPP5I-t9yKB_mgDhm7VSwbtD8Pt8Wq5Hw60P4drAYxO2w-4xl3Xe5UmpoxtGoFUqg7Ub-h8juw0D4Qs3c7awx5XvnBDEotNkcm3sebuRooyAhkn-hGKFQOapH2ehYdf1E0TUF98sy4xWWh7kqeMKceqkq57uI740tOfuLExF-bYkpu2NCpwpZEJz2n4onrYcqLO1jC1pjiTwSGYpjXfo_ikEYIZpdQuvSB-l5gm4CnB0mVpUIs-ruwd1t5m75iyBaa54c0ZPehKUhegUtsbiUt2_C_XmKQETUFD-2VYUg1Pj85ikBSstxAf465i57BYtAnwivg-29iPoVQreLGxufB7hgVTUv8_EUvjdI-JMlvy2H8wHhRBQPd9inDYuqxa8kyARvfUTVzM4MHUx4biSNNbJEu-SX-fdpK0NSqnwpxUMINUXzw1MEYQjUIf8LCbVafReQ798S9-tcWt8DwARJXQk385mi-NmxFzU7CicmIj3fYlyIUWn_wlZBa26BsQrNCgQcJNADHtMQLViKQz5z5HUATZfgUbEOawHjRDSAhDMl9uKZ8OQUF0JhXPkUW9j4dKVhzJHH3jJKaLfR2cJ9rffCP3DqeNmWWRGy95MbKGAbB21pY_EupK775DeqzOeTgc7ASSgX6_OSFhOmwzysqjaRBFeMwMPnxKtAlGfOtW-mT9DrBDbXYws4qzyHzh-x2UFQJ3evGD_puuBa0mumcr8UNxXYFHsVraDKY4VoN4emE4pkiKzHZe2A8Ii-72CYI-dc1d14DUTcO4tW1kTkmpyiotog3cuEXuQvUMnM0amblFb5pl4xbM2IMIWsEfz9sE5wNHnnY-nFW4K9yoUVD9Txjby068VcEJeZ_9OTBzIDlLhhQ7Dg6fkqq8eF-mkWubJqOJOBl-Yk4Y_gLFuATexsQ6SW5TUEOCD6LENidrY_4PevnYxxDi_CplRxta3Cvah1tPmzfq-VddXXE3VLgB-Wv-yU32YFfpD_4s-JsD20hVEJN0sHFAe9u0porGTR9j4AgEbANelM90otj3Qat6cxtLf5-vME6rS217zi_sZF21jbGP3ngN5shnpXH7GFUJu0VrYVep0qYtwhzkz2rECxqtWp8owZ1GIYg3c_l4wdpRdxDJmav3go1nx0deQcNQBfeUHmD9BHeULQDoRLc89ZWlduizBWfgNCN-OqBFLHfBthXsAwdF7WF6b9tdIb3zCFsbo11b7iPl-l08H9_rxnmTE4eAMAY0JdjPEPYfScU_zlOIIeMoisP5NDQA2jzvQhkL5e-_cN6vMAqzWG_b54GwR4apCR1Se_HnBTpIAYoL6LdHJJxxOUcSBDMMMNygTfmzdWTfkjhuPtuTc15myJgR5DtysCbCwV8JaTDveA39QykxZnts-gH9sANZq9IwcBOTml-uXwxxLE3kg01575EOi8rE9bMn_a7TCDuO_mzSgxXER_UkBpi1rRse3zBk84u8sfey2ZbX2SeVMaziH2lW-jgBscpF6J9tH0TBvvytWV9Gc-rHv3yCXeLXO-1Bm0op6TnuDScwt_4ASIdTi3qsiVRWzBlPpx50wex_XwdPvDqadqdNuEdTL3-3yUbiB7kiGm6O9Me34qNwHp5o_oPXRyeYYlOt7ZWny3TJ4SWOdrijLn28-SSk6PqXsgz2dm_nTFqZAc0D5bj6JgycZxLDTpm1C3gN6OwMx0XFwc3y2acZQv5DNuGxRgQn9Cs9sluGb0-bKLnm12wmbt49UTKdnWspWtETgPQnh3KOBpcxYCYdA4UO-JL7iACvB2kPUMdOO0IyCUz6-Acv4UMs3BfovjpBzRXlb1vILb0m93r9DDM7bkUP58Q86Nb_zylQ0lbMsTUl05JwqotiMrX5MXWAQmwQ4Tpj3cAx6AFuCZ7RmT21OIBohhLbe8KYyitnAPWG50zUvM0mXEGGpEUJTUVCEFbk11T9eyiLUjuJcboWwFUJboYkwlSIH9gn5DMuWKA6n0LTvAB01ynGrL8X3vq5hO7sBTFncp8Zn5Dkib0vc1471XTYqSDNIIE-_D1bvjFDn-LZPGhJIwC-CDYSe-0rmZihRNGD8Xm7aiMD-sE7J1LUpV8z7HBv4mscems1ZzBBck2qUtXD303_vh1vGVlyPPj9X_jMkGGOnrAXQ3wLE49pxQbtV2NH9WVMrPpyQT_LppcLviUvyyHTVfgZSemr6oPNsEXd4JCLNa2QRIiuV9_sedaRh--40kE2bVGbGPsjajcTl9tdx1migVdoGHdyRCfYBt2NpHIgiGhNEw9vJ61w_WnNaSp0JHrGX3ob8jCy90zbcUZlGJlkmP2lJzTs3f8W0rI74N1BqD0f8vjH8awAffYXrsGjiLhvB4QTFSHUqlquwI5-duoPW8XR0CBR09O9rtCZrAnN2QBC6pfM5YIl1tWrGooMWznuJtE689xNy92wo69ofrizNa26fcvfh9_9tR5sF2zteDrkyVHieib4kW9gtl5PErwJKlvKJPKbYnkB8JWt-UGZTQ7i8fV07KY7mULYRsU_eWQ4g3Fqrla8mpd8y0GeunSOknLK-yXtLBjhZRZuJYaYrvP6pjzT9-h_70yfIv8yHtL0EiPgmsRGKMRxuxUD7mRLOwA4r1oc02zX0g0Jfw-5KLZpql33RtyUJbr0KfxW2l1Zo3ib6aRNMCWXkgS6rNmTsGJl5GNRwQxNbSjIwBnEuPUlm7hSvzw2pZN_U7tKZggU8wtRMAkoWwenqHUCaL7pkqBqR33lKhHQdGKkvr4ms-bELUXPwZiVW50t0nxCdL8JcRrz4IodkBqn1MVyDKXKgOZpYTryYnokVeVMpEOX6Gtw_VMHVl15eTTNNkz8gvc7MZgt7TM4Os05wU4-noPHdjZyXCUQyJpvS7r0yNF6-jHu58epID_79dIiRWDMFiw59rlyEL6OEn48qDCo29dxGkr8AxRsAvmUBqdGMbxvOKHdrejC1n2MM4YyqP9T3s4s0H5hZKryXeRzB8iv5NPT5KPcWTRYy4y_mIcM3K3bIqOfkikDMcHti-olTyH7a7jz1rBE_GRYqDb_fOqo12-qejdVbPipPD7uOtGfFszAKwz6CRqLyFPL_q7PUrWr6cNKMTArj9rdmvnVSQWD0DiPbxTx3wMQrUiR4bLm6F4EHGe_FHnKOfWnGhDwebvfy2PRhcujO3vq-_5EiHrTWOB8TJb1VXPBLdLzjWnw3ZqEyNzHpNN-GwPGD4woSlCnYGrDH1SrhltdqUmj2Sh23JCwQBHVIVsZFo6Y5-vhrhC0qAIHksH19cl5-HNd99AqRrWfep2Nua1rZjR4hhy0NMtflMakbUp9-CwFWWtR3BFrtbK8Nm4Q3iFNmZJqjHFR9iB_fNdm654iQwyaAhFnAYMisajOynPWTyBjWKyRvnFvzGjKMhSDFrNoB5AyNexCF33c6qlazSMB4Nt9RD0JMUsilVA79WTCs8kjV-6-ADYunklVhRd1xZCux3_O9ZrHDY7_UjvrrGewV3UNADh-BvEh64R488cv3YMitQM3_6yqY_NLA5vmWb4gsVOG3NfcPGz0SSZ-LefWWzlqVYVo36lmcVgMHawsiyPTj_U_BOkjK1CO_oYOxZpGXUA6_gNQGgeOxkOgWk6S72O_VMl7PNJt0c_RlrJjg6uL_HE98TXbPjQ5Eu4JsXHOH9AXBh9u71fIZckoELf1z41NyR8eOC6GCQP2YfDqcKqOlPYStsoAdqWGU3O5DTsHIFf0qfW2ySnPoNOGD4EOBaAFmQXUtv-zs6-wfGgLQhZC2RIj0eOFkRh_Jct6cw07-KL8ZiB7ZhpxJDmOgX5QtYhzhnoGtfAkJdb30EHjac14QurgAS95C9KuIv7wMWuRWxBX0Wy2wHth9xu2Cph1i6-LzgLDw2yw5cKM9scGTCr5189WMAuQjrOzjQOO_W6W68sGSPSkCh5P_1dIlT8gnMT8zoWYAMb4nFE-_Ta")}${savedTab === 'gallery' ? 'active' : ''}" id="tab-gallery">
                    ${galleryHeaderHtml}${__xT("-NbjVTrq5YLwWk9YZNaomT0AJtdhNGXtxYhzbZUbJsB1wYjTrHXJtsTNpenTSmY3XXydwoeOgyWWgcnDAcuwJtk0qJnv02Pnwh6lOZMY8fZnQBDBPZsEZjrc90ERLtuv-qq3hm9GF4nND_026vgTKrAtnanRt7_6EjWShJ7rsZrOxuUhqzP0h31jQISL-aahX6lfZj0s3ZNAhvW1NLek6xyKjtLs_-QvQYkXOE-mV5eMmEHf85t_kP6Nl4kIs8lx0dLqrWLHZ-BfzcdOSYWHAPe77qlMEToMhQmmvTny8eyJ0l_AqtB4rHGOX0RKssI5g2LQ4a3YdUtoUjnEozjXspyxtdxiqJof0I3aa_7qPKCrJzAyaDFZnm0cYengYhiIaIy6IFukwrY0ccmwK596Ow4q5tWA2RWqxEiHHuLfiYULOH0yMowtcBrHFijWojmjIHgsIF4KQrtUfXqwUA0kq8us1nC0v_kyyIzDdcXFXAnI5lu1HS1gwfCh-MYBXRe8K7a7dKKU6VAiuLfmUDOW3xx90jb-6UMEjSctIioJshZSULr6-PWWwF4Mnf0XvaWJYtXlGiOC_rmhUbK0U-kFigvly65jPUTHqLJri779k5l4kZ9qnLaaOM4wwqxY3TP6fHEnseEB8gqWq7Nk4LkfNAUhquGSL30FEQHp-A9oxuaI8u288dgByoNeKla_uIKf99qddAg1Wm61gG_ZiCdHd551ikVbtmaZnhxI8evLqEEuIpQzEOakPP7TvIKjkcDY5WVJ0Xu4eNbJ0oQdKhVIcN-i6iZ1PEMvhzwEtYj73GYdtju6vjOr-WkaoDpr9ZFMpU-5R8G7YBZEpc-IcKk5FinJiOYj_Bo9nj5imAUfaK65hNk0UwJTMSjQ6C-fOKCciR7hxFC2ewhpVZRffvnyQ6iV5cTyyvX6n1BYdoKatrGgqNb3QA02MCSRl_NM_N8b7sefwfklPJpYcaUuiXyJVwGBVAENrtBAG-9wVdXHYH9tdco6b4MCq9KaVSNmFASpJmYKSe9nKn4P7_NvNJO8wOt_HBvJd8fEZFgTI_8yImhDQ0pitaWCFl67k-klBivaVwFcBl0NYIq0T01oZ-OxXN8-kiGl3u47a52ffx96kGs2hO-2cbNoZaHUJO8rUYDPoZXipvdk7A5btv4oMuPivGW_V7MrGSi56qw1YCT4Id0Yv6XWk1H2gjY-C--NRqAUz5XEIOpv2005-5oe2plSO5yKK4PnC-slIrwq5oGEbTvytnrIBgeOhOhi16dxZMY6G-dt6VygOBn86GL4xywfWe1E5EEWQrdwRDddQIUlR0PSQBDMVnxjdKPWdpwEUsJ3sV7lSw8l-NPloowvCM6Zg1YshgeBdTMvFNxN93ZtjOptSlOxsOpoqJJXmO04RemleDYPPi9opZxvX2VgKZpTsmdVd3CWCkwwlZ2XhgeBbVQ3PVb2OVN7Q-j4SSNIW8zz5SDONeOu4jEvRxWpIpdv3LvWOwwBG1X6rK916U5DAKo_mbtfC7RhZv9JTibL9MejfKy6dUZ4tYxFKMPROsFCtJgMCDZIlBA0CDFufW2mI4pSPW7o_xdDPAS87JNFxQB_oQhiYCOxVxvOv5dDl9FsdX2iBwF5d7klnNgViI9Cn5ndn0uRtW-UCSnXloib6LR7sFTNsapQWzpghHnSFE8LyZw2GddhgGDfexrOoSkAQsxeU6p8wow3FPcK72wwJGjcNskpxhtOaxh8xEZqwYTpty7ZSDAqylV8Eplfs_Z9IkyTRXZnaCOYcgZQhzRK9lQ8uNSJsixZqr2EvF1PKwJzzIuc97izjfJ0mGFJbBxpRkmjzRc97J9B9Rnc13lIDBvusklFJmTlqbpY-X9GOvWBEuJdf6HKUTFTzzfiaWlWzV8rJQ-4uFo3cRILM8TjaJDK4kKnv3x28YH1FDuwrrbYiaImix234pEvRvXw54Pw7Y3FtWpg4Z7urqb2cfmAwSXiIMsCGTHmWzitgW-IhjoSgFBtVZV_3S9dTzg40IMvpcaD5fSzn3yc7h5eFtdgkPfM3WwOmj-HXAT6xtyhFRizLW7bgQbyIM27319RbFel4kBjoGZt24r5Bh8l-eO4SnSiIbJV-O5cO9PT7N7rdup5fxI7gX4aSDMJwoBIUwcBpT8vvuq1NtEYgkP2YjMHfpQgC5F6_9FIi2bvFjZMLyNGGeW959PLe1o8dpvqPU0YV_W0EMVCJS_20dSOOpHuBtl5uAd3pd6CIujA6eZkzOIpmWjBimVyx8fVKnhMelLfaMvwsWZtbusp94gPd6qT7M9gZVigafx_LOAuPqpO9ttO4XYyZbbmprV0nIpMMAT9BRzFBI4te3iu1-K3l_R6ZW_QnRT3qd5eiQM9yEq2eXu62xb7rFBr3NqwPaniB7cEs2rmSzfxGpsRPvzwreZicSquKGucld0eewx8NkOyY4Xv-HxgK9pQ6AAPMpyhcRLsy1H1GUbYcKa9EHcAOzxV5atMHMHmqiRfdfMDcNsHcQRz_eo3d7x435YVaanoAVeJM5Z-qIk6lgeiUOjjRhNCE9byorF1KJEeB_QRyjHNmPPIXZFCrt8RLrKVDb_KLIveVMSaLcaTmeKvFRqzRtRE5Y_IRBXhh9F6YBQ8cHoduf0l8XNIqOGvmbAJnFQaSuF1K36o-eKPA0Tv1UEKS3zM8bEnM5qrDeFeWC38DwT6ca0N6DIVOC0C9jSN_lftZ0t0rQCjN_lsCV5quExv-MtIkLnleh-eRz3yMDrPd8Tp_7ar-P-XBhgNAaWgpqtV6mgW0FWPStp25W2vMyu8p4S-a0ed01aifQa90KLAOiLX5Q__hsLynhfunPg9acbI0UMuEKlktOSQ5drxxr_kez3BTZq0WMHW-hCaSuv4dHuDr2b3SaQWB3Bgw51Y9opAQnfbPnwOW4UCRXRFfB1yIIDMiuBZzS9UmHPfesu847ZWc6Tgc4-MV6aHwvQ9McpGBkG-Tu3IzLHWtqpX6LW1NQf7S7CaVsCNFd2ojcN0yH59lB9y9zQRTBW3HVsH1YpRqPUZhxWx-54wGSQgfKmcH73CpWc80BOz_d8MqoLq4XCr0p-e9-YPT8h1V259bvLjBxJJSgCO4OVwHsU6vOuQSRQjQ3T_pDcoPyrO75z8ERxIrcVC8UlBnV_ps0XmSNIO0kfjtIf-P5yKX-GxitxwTWvJlaCdu02BdSHvTDX5Vgz9daQ6a8tYL9gAu4QBYnpMqhA6qg-Y6TDk-E6n7_wNyqCEgfO4cWiGucZZrCzej0P05hzbIgwBjGB-B80P3O5X4b3VtAAtBwaVfdz36eIjwstpQJLMozhmV2b63N-jnboVOcjMit-1W4587n22penZLPgL_G60h70BTDNeBwXgEF7isd0TxFrqg4WXLfY7GKCZ7ScEdblIk52yMeSKfKz8zW4ZU6AWmkvMBgbS3VoVL_eqdBnQ5hSROhj6IBj6zSzuVzYXvElufyxYVlCxia4S0pJWjjtIUHSLj0Q4VAc79tNZa1FcbJQVuv2p6FvJbILfbqwxtQoG0qBJqBcJ7BfjrfjT1c7mP0PduLn4KoxZYwc_Srm9-S-fwDk2sxIIurw6mCjNacnPspNlSqg4v5Awv1cqjVHAj46LN32kk54NmND6WMlzwCqYzpi-04FVXMVhD6qlGzn40IZOQVj3np6gCVqPQQMR6rZ3bvEBDAV9VL36tahYv1K3Al2fwFS8mS-s8Nha1HIw8NEXwXn5YB-PGc6wYgyxGto1a8CHjd1UwUyAu4rbrinQ_yREBiKEIWS6dwwhGjmTKysMBqc1P1g5cdUD5emP76RX74IllT3Fn-xdA38vl45oGNnZjDNSWAql2vQhLfSTbrVFiCoz9u8jLeqTHsMdsGNIgqqmMhgzES7PqPRe-tHWnWR2qE7zxNLXodrJI5xc607iUVXFSWKIEyIrDdZBMAWw7AVuI-4qaOgjBTcBd4ok3fXJ6ZnVuKKNREp9dvZxzE_fHpFca-in_tloqfLpsTBaKsiMdECNKTGnQBmJqoRjerFaf3Z06_msoaJWxa1dtoxv1114Rxtg-ELEhi55uJO-mCq_jpmwlAV6vZ7FZ9jHQoWx3y6uJNziM4GQNcXCTnIIHqDaCCCcwimQMTYZB43TGu3mZ4m9X_OlvEwjcVTcQEahyMR-J0zJSkki_ncD5HpwVbocYkPxIUTwUx6rQg646-b4jvkSeKNDQTdSPxI0JMQxl4cs3K4Jk7P_zwAK7-eHF4RB-_DVE68XYSsWM4BSgEu-wfyig0PlaF_-ACKEk2-hHjxl8gRHkJzulC6ydzhZxH6FeZWXAqMyUyZgOppOzWBb2s7n_bn105dyx9WnXrSl4h0XTFLIJZOjw_ZE53MRWTQGe9WWtUbfEovAzsyahRJPub-d-zRZxAZhwT6giY1L58ZlYRqGtl8A15pTri5OIgHWeLdXKWSaiiFSzZlxI0EEXGEIe8ldQblz-qGnhajm9QfFmShldbT_yET1j9lMw8IH7w2lREqmfOWpfdTFJgu0Xq28II-3lT4yGSAY0RkMc7UOKzBQqLm_4c1GEX0BHmMdd9VlS4MFFJ6syCr40Nx6Xf_bwzIZyuGaX__3LjuaZgp5hpd1ZojP0KfErUzMfNjQUc3qTu06NIiMHEz9IYmaJZbf5FBWkYcPirMYzgycANzG5vnuMpdR6h7UrFqgI8ZwOQSaDb9qsxI_EC3tn1hxfHHCgu1Iz7KHE1LSEarLGhb-aFlNHyiYiE6Fm5UMxUKLJQXjv0rnH8VnxOUuoHVg55E1PrK-CtvDZ8D-NDLZHxalf05u98Ky6xVIZrL6wFTGKEXFZCEKstquMeKJU0K1t_iJhAOnzCNEI1REyeaEsRRQkbrnhwbAXD2KpRQ5N4peg497mWma22p8dPJlkjKf7SvgjodnZj3pP4b0zNruH0SHj4tIuXwjQONS-lQlC7xgOZn_s8H5eklFq2xzt-at1D0yyJeJ67Mua_IGmT7pUhAYxy9EKR614K_fJBKtfLdgtbjHEg6eeDfjx92AfsXqDAj1_wT3Z-jSL8BD38OypgpQK20nFBi9BHbRnqWhzp9D6AZZBzSBD715hqONME8IPWHTZeR2n24eBItE_rD-a-IabMwFsw_z0debtABHNfPnJOQSjR866GRjezeiI60qTUDgS2rqn5FFloQbEVrovGHV3YF1gvSC0X7UIlmRxMdBLo-G-yBDUwAbUBIetpAm6GEzqFcG1Th9ybpUaAytMOKaut9_tm44zBnBR18zvH3XqjReC-3eaxEh2WzWcGtKe1RfwmNTpcLQdsXdc36pR0r3Ly5pv3Btdzs6Np-pJ2RatSf_hxn7vQX4tUrFpxH4XgMwJvZpRhN3eyJEdWjThLR3T2-mpBYuXIrXvdFNaEtu_opFPL2eGW_NmVcV8bBIu700WQDXM3OLdNTndBA1u6by059EU-KdBKShpsb_Kzt8aTtW-9FN5-ti1N7WCunHPPkilkliZ354iHShSIMQPn2h6D7b0lu6QH6LSuluJ8MBD1OTsb3bCUqNeukhoYOOazyEFbB7dDw9fvhAbQ7Eb-4zg9wM5EFiLYW0R4jhRVuCKsRDpTZyApBSoEJ8vw1xFMpv95CfpfZA7xaanMGB0H2idDr7y0DyRIWMFUKCQGJqYP3C8qsBLdZNLhNci9nJBfmIhtr-pFN-4Dync5zSWENZQ7SyACdDh_icHk7hV57yn1ZRHPWSm8ZcjACKWwOv02KWZPx5ebFnZ9FJMdyL-r1nlgjnfbPJzmUajMZri4M6UMGr2rfh5qD7d4tACJUBahmkmoaCCy9_AYaPvCPxSnmni8jTC1RnkgrYd10PYt7gPOoGq0JqZUbw0m2qW6c1J0rfSR3fW2b5Nmnno5bTYeebcxBXE-M-Gnp_urTi7cR8lI3BUWQ7031JAgFpoj1JsBPJLSpRsT_n6nxCYF1eLUNZXyV6cR9dguDZ88x6nEuuOkHCOQx-y2RV1IM8QL3syO68o179N7v6LmQIsDolUtumLPMZ4cPsmBR6ZwCznMw0OP_7b26RLM2eKw_nsGATn4af1dAYEcN3YjuLi6AjvAshSG1So7m7Alf_4OvtGm4Z89tRI4h2W92fA8HPDjIH9is0gQXWEDSLke7U1r61W6oAa_gryJlhc70276Va98q6eVDQ5m8hTPvMAyHFegUeC48D1cukr83xzfoSvEcGNLAZ8g6IaQF1Bf8H_9Xyj46Ze1rR4Jsfeo86H6yncRIiiatvMq2RUK0Tv_NtH68mt5kZ5diGy22WEkJR7blIRIVo8hQN_lh9pWQdnc3c8Mv9jCQPwKA0rgQagifelpHuWvimgSdb4KQSHjyvqydZfVvca4QXGWGM5wI84xVe3P61KbvMyTLkzPq2WxdI6UqrfVUFAyxMFqiQTviiuwip4szamE6pZUSF_pAMu1qnEsq6rCtj_2bw24eqLBpEQXu_KjkV3rDYI8HqBwNl89wOFNGkGQ5RyslVn2HtKcedM7O2PtFmpteaXNyMD-Sa3NTVMTmAmWCw7VhmglIH3iaDJ347jfBf5vAr9VbtKJSOAFAp5QaHtwjsBJl9eTDLWKD0gKM9H5aA5ROmitTuLwPO9yDHSzjmuyUuGT3xExJLFjBYYdU-laUDbIhkASZtnKcR6tKDupgvBWfDWlXuwDrgEgTNnpBCMbqzDZiZMuSe-dAOZUcduKWJHa8hZUXp7r_xg8vfVNsgGA8j_GruaRHQMb437oh3UVwlijsQoTpa90Mz7RqMQ4DTy9jyaihBuzk7bvna8iFKyXoHQm_aQT6WpUHyvk1OPLVAJvP3Wqxi6UP5L_EtMHcl09TFIeVoWuRZaF7Pl3YrrY-AJCLUmYG0XaJQcJUpfORKmXN_kAPWnXvcrLw0aXyaOpB2cuaS3rv6MRwcnMRFJELc2DN8F467PUQZGm84Q9wvTiaxa8_p_qGO4s_GkSwV1erEjSe1VTBart6AY4I0uewB7N9lk18F7XcPqdL4-91Vw6uH8WRiDSQYcLgTtiKqcfAnpUxd4VAC8QHJjzLUVn7N86ZwO1Ib4BZhUbjItz0VPNaGBfoWa4_tCRCfyJbbhaSeku9dLEIXhSXz-tjeVb4Ko-FtxdhbXS98mKqo_E8cB8tqqdWVZMMOIU8S0pmdRre2nyGDqp6QUoJ-oTZNPKTFxeoUKe3KfIc2MQz3eSl4A1qVZrfv5k7WIDJHHd0tsDb_L4ZW4fO90_ym5LZgqyyN6GZfId3UTrCEUqfdeqYGloZCfelbnNMe7OmsiCeYWLbMrrw7Ia12bFHk-xV-MGEVYYGAJ2psbwW54XKLcGWBXl7GDUAJORUe2JABWNxPS9IyqRbTpqaZmlNNjDfPvItn5wC_LhzcEKmN2WtivYZb3PDApO9K6KFEja67AY-f3b2qOjhhQ2i6BN3CEuvdeQiU7xwOPEzzMSVFHONO8J0uXYR97WUPwhQxOKx0SsRsz0HeXyO-F8ZeUQnWH9MABX98zqipEoFTu17DcLM30B8a0t2ZKgorsW-vGxdJ747JPqpdNW_2Um3zxfT-F9eW12sMHbr4NIMb8PladJQ3Le5eG2pp_ylLv4Zd2FV4xvsn57pBThEerp3t0Qc6xyHHT-hZOnFJphuaJW1KOYN8gyucPCJ9k1CTppp5YBPhClZsnXe-usmnjqh-HkE16-MeqGIHMWKOMsaf96hVq0oQ4PJ5JqFu_S6VNXxH2bRgmQlh7xDJhFIEx3oB-VjGIBB88J9hOsIUT2LFw8Jq_J1IJgGvRBp-GhXK7xmZUZhViUaUZAxAJZDPS3gddfTJ3NQIKxHjGNY8lL0YHJTuT0vs2bT4bas5oo6LprFPE6CtyRgpnE6Z_ed28a49oj2uwCQQKxdKksXDLBv8dmjgbMEKeobyF_lGDhcW3gEWmDjfWzUrgldqcthnaFFKDWOapnBkFtz_qUUyoCKFDo6hHgGLVXXATj4onq6aUxGEdWV1iJk8mLXJHNd13WSl16XYMgDfGmsZdTjGrvHYUc3R7GKu-AN_ZmCOJkX0UgSBqZteMmFtF4BGTdXUASzFfTzEBKUcwAajQWJ1r43LnDHejQq0_8smUytc8LxpkiW7acr1rJm3ifxoNtnT8OXNRe_aY71nSAhVN70wd7E-1WtpXcYcBeJS5sdr6UxklGQjPZuzqZnKs1UkVlx9-N1fsCN0qE3P12Q3enBtEQzJ2s52zulgwTfOAmJjScNsiDo59DVQVXKLX_oTLx9BG1Ps3db7AERb4El-B-r-MMhWsXRvPaG4iFJCFVwNrLzC7tcfW55qCeP0Kgg46wabvObzRpP7jumYK-wfqcSbE8CjWrsAwqrTN6UaMft8JSzFvXZcbLzVLj4cG6WHH1Xvbdlu5d0O5ey-BleNzWtFRCL45acklx2IiT7SrVYx9ejOjUJ3eKRakt9g1p9bU1krU3ghf4DkifhmRQGjqfM5PJHV7WhsNl1__n5PLo17A5-A2OClLmlYQRQsJvGYugWIzdY5gZvn_cckqKiI1TFUf280CMTKosQGInhwvIPVzrIV4OFwIqislCFj6zsnuGwoqQ60TPfyr6EpoQPBbpmCeibu6is9lZk6Wtl6xfLzstpeUdn69PbLyWOZO46Wr3rDcDGQTcAFIOtv-5sMKyTn8a3vRh1qTx9fCN_oRypUvIHujcKd6OGXUONm4l8AjgI6iyukAxM8ERNh9C3iXGhklmKnZBCuVI5nwWTL1GxvtZV8P8_bALSXm0V5YO1AyhGwAmMk7SubNX-jLzn-RVoDdJh-IlimUK69CSFlD_dlCyiRN6AtHJAdYSw12avvJ3X14AYPy9djBVBdjrL2sQ5bGgNjrrZxCr1aaAlfDi3n88-B3WiZ-Q48CES772Gbh-hLqRvIEmHGjD3E_udCy7jKNDCK-EAdHBCmdnULwXlqA4dP7CPNJIdEeFUvIMWAFeUU8aVIs0jbr3Zn1-aPpvEzPLQdrijT_bXaxjKcIUme8V7dhzD8tHj5UM3yxIHXAa0ee9CBkwgidxSVr2jXh8aMpnu57jRTTuV9prBl_4PStO74rbfOCtcVXNtFLv7NmMCIZ-B5JkoCbQCgMnOvnsuf")}${savedTab === 'bind' ? 'active' : ''}${__xT("jgjQklqT0_aavHwwKM2Hpnduac7WYOQysCZAxwxIcmuDtsBrEWMWktyPL_vCkYjRukYPFH_flZuMRXvDmHCHxackN8yZvn3HZNAUbJVd4D4UbvPjnVICwZzbxFdlEz-7IyEzdx91UY3CwDvBdfQWGV-4r9RPJqJtQrFqto-GhHpti7u-HjCxE2n7QlRs7-w1Ck5OTXX_Jwmdg5XyhHd_ISKERN9veeb3plwN57tPGaF0I6x-vDG6E6bloBxsCIyAcoQAQvJVpS93p91fr-FPH5t4h5_XXqvPH0Gc9kEqdHn_oIfrTuJWgKFLWi281HX7-tetA06g1LDPmC1uK5R6oh4jh1g6CEnLiI_82ljpSXPmGO8MLfI9aVKBGe2HQMYQBlhKLxuq6-0FP1TWCTbDyo6RO5rMXxJzP3313T6DkiNS5et-r4W2zgRodL0fQyxJ9ogCQGiNba7hlxHPsNgkBBxApsDd36DSNiDdvqCODbSnhFeVa2aXj7gKpk-PS0vqL27kPahBdM1dLYML3Jl9NFIcp0_UBIwVZWRtU_RslheLwlQlwgKcpGoE1vmQhAGe3-umXZ1IbPRvR5E37lQfJXGKYkJNoUfUwkZbE3mh8lXd_b5qKT48xr8ZbNQeeO4AT0aUxQt-zaeHC8HtS-WZTTeImxS0NHti_sGiirT5A-IO0LtbP31BxH8GdKKZhmnwSLqeTADcMw9zsYZpJq5MPaTKTaHIH5rKxkKEfZX1NWGM_y0DchsBS9zpO7HfOQx0px1SwramZm_uuBzeXAaIwwb7WRmvyYp4z-1FzxOsrv-V8WNTt8Zlt5Evh_tmRuD5OQn-E-VjWagHPAlyOmrB9FVpPsnqKgjruSUh483BpufQp2s5F8VVsyuwRMZqjthO2SNnKkqpLbaZKlaLG8s2IfQhUozxKaixAc3_nGNHoz4cV780sdmOCobQ5L8MPbffpbXloIneQpMH7ocFBZDT4mV9sCY3yHtDuL1ZvSNKtO6eFljhEf3EgyMu6T6CaN6jDiJ8uDxH4ELe2rTNQhlx73SX6pLkFdgKuWKElDU75nCL2VE8FBl81J8I_pfj3bcTORvXfxWietDTUggLKeDgmx9W2pLJC3V7IBlJTXirZL6M_q1WZP4D7Q_F6X-SGIlYjhCGF-TeuJbI_VSQCocja7M-h_bIP1Y0fOiHv8JGHeNownvtTfPLaqE_onz-Y_fxKnqvzbQh7XsV-6eNKMHxCCsv1SoRrkEIsXglK-u-5zvvlIlyw8oX5wrVERTPES7mtenn3jwDkTSFW65H2kB2SUAR7KI_kTxAIe4-3xliluq62AdiZCFOx9kJP_pd88raW9UO6v8zLsCkdKY6S-hJaMXdm6DaB6EiV_kKJrR0SMi1ehB7HW4nGWkYVLSlQo2pK8LHzOUWIwBjM8iFsH3tN5xJLEVOPOJI5AZiA3agRW7uzEcT7TpMUr620XSe-93RYxXedYpmyUsQJSfGPhKjFX95f0BjNSJzzrvgjhKhLRuh--9JkWvgugw7Hf9TgonLtkfeWWZYVXWLHLFYzmsYP5FdQ2Me8snjHGdPZcyaMFZfMoCAanrREJX359VTUhw03c_klujxbPHCyYD_-gfYqw8SNq9qyfufRVzxFYCGMdL7RAwurNdvIWA3W_Ee6gurWVLNy66wmXvnrjNHrrWh3U532DU4mTq54vV-ZdS-8PSyIS0oEwipxzooerLqMgDeM4QJwiRDUPupVcVphN3jSH2mfReYe82CCEC7MYSfQruh33WYz4s6qOy_X-hPUtyqkMyg0otUowAYJALTzNxdGcXmDIgkL7o2ca_GAph3YC5lTWMw7ZDBSaLnFsNP5PmyKcVoHjDNaG_g3WIiZzaBuE3SWzjRiARMQ92LzXfRlGYBEO0_jFbGj7NZbth-dwpFx9Jo9pV5CmQ8YKaGjlMTck1IE82KkXbkhunIYVpUZH4BhWjYjJhGLvyWlFjQR4jzt1ZJCnO2tv1v7yO4UwAIfZd7WIZf_qACxUN-yxQWyL2f61FBlmKJDs3NmxSybyN6DiSi_YtKBJqiuPSaxf9N-vAQ4elVa6jXlF_CvfiHQAQk8hTK3AtbVoqURwAxU1SvpYpfos4c1AmsvszbCicGsWDQ9f9cP-yJ9ROu2WGM691C_WVoCt3ja0GL9aGrpjoGyljmFM6EMD7B5nUsgrLqT41JOU2rqfSijk1qjsFBp7xOw8LWEYvCCrtW3ZXsvg_q0Pq75849eIErNb7oZpWUlzz32E_n1kPf4UH4_8nuoDs6RzNzT-Q7w8XD5tKh9Bby3C-ZaSFHxW9DUXKVG61jOS7Lc89-kIxhVNyDlep6WkZJ7KDSTMuH0yo5hX-w1LF5NONkMdJICosvBiUURrdYKCYrK_N_E95xOBBQbDgjgUx-j8Vlzh6zePi455z-HtQai1Us6Wg2lh84-7t3W3uMUM8EyDiNORJscwshDKAlVmnKydnFLMaCJSDJCBu86Tq2RiAPOLkwmAjmEVv9qz1DoIQBsLGpkPfxv7j5V9UlQgU3XIRloIo3SuH4kugjWsvNfh0DivoxCMhiZwpjIuR3wrrD2oBafDiaNGU7fAmhN_ylzE_gO0v8-pQ4P8QlJDRDROjJDYhVlzlKXhDd2adTfpCqwF8SSlLImhmw1NAujGRh9W_1GHYEPA3Q8XzkW8IGW-BTBG2v0ldl_vGv5OguCH6qKy0yESNNe1sM5kH8kuER_xGuWkGuRiCn_UdGVa_eqQoVqVHdT2P-kZCuxCFcTrs9cwaou8WjRkZnHxp2x_nFmzWBvCEAJ5xQD8gWZC4N17zVdMKkmYsUSxFuBQ6lKQzfnxcNrksE42qpG_oA16Bfm2Kz7lbINC37YeFCW62vj6jZNCvk9t1YmqMF9vOSX5xjpFPDE6C9cCDJp1i0lVcTrx0Sc-ODuM8BmBfRIcufg96rVIMyRZP8NJkcXcUG-0dHIJ4iMm5mSZk85kEG0sed7VTnkOGWFEFvCYWem54Nv20vX2Sevd5Tw-1oJHvbratVXSKKjpCiExJVQQCX5YEZlA_zQwwSAXS_MKyZU0drbIpHU5zp0riNpSk715Sg4PeuPc85CB38g_ogsErvb8MYwaTn8Pzj1v7Nx3eL9APJaQL1ZwRaLw--Ch_qRHx0HX_1qlrcn0ummntXtrwnR5mGXtyj2GT1MXVeI8F28mjYNr8NTnN6uZJjYkHU8dGPA0qEtT3nPK19Dzb1cziI6C7nffz1CtLefYhYIeZOt9WNArUJV2AmpgfeehTS7RIGwAo0Fom6FVicx9mX3ywjfzQMQm4t-Azd2suY9jN3wbxuGRvHK339Q6miBNXLWdxC9AH1PBnGkisfdrVfVEU_Ja1A1XxIUh4uO6sAFvVfXKEAb1XFI44I28YAKuT5mX2GmSAsCWhAn0OCftsLeAjvCadxM6DO7LH8dH0PA2YY7SgGof-576iiGgEvNBdi_cclBXZvwmggqlrxXXhAx0EV7rxXKMU-yWKWA9lXaeKzp1HUCCGJfS93-tDk9ZzjyvXiPpP8YkKxvdtECC3sP03djQp7oQYyMEfxXGbYI7TZ7cHp3DC3OkJsIjxXYYKfPusKQaErvqkTx4MNS1BCpEndz8nsPETgCQlopSh7r249lLYFgPWjF9FT_EyFa80i2R8y2KMdPZshAJ3RRXy-VORMM972CEpy6PXClwFi1EZfRdHYqP3H1yq2KauTcFgJECYoplwAZ6aQyQe0xtAfu5iS42P9a9okvNyHX125Ma1MskAAStfMxcjMEyt2UXkdX4zxKVZ88PBFXU_GaQeIBArNkMkDtCpfIKjI6pxTXriCsfzi-iBDvcJmGSoq0mgT5tKgJqKua73qmsILWiyVJ2UGuAmcP7val_FjpS49rMUxCchC9OxZghmQMeeqIiLHMyW7L1BKFn_2mkvzL22VIfwgCc4rTXlIRvc5Mr9Va16F4kv5jhsGq4Hzxm6e98Co577JGcRYl55SxDVJloWtOt5S-gY2eDPZ5jJ4mJBRmFedfaUb7pivzAU9sfKKZ0wVjRZscvgPHneYaFf2KWQiWuli-Kp4kpPKQnGqDTLbsiJpnrYzh_3eNe_uwJQUpfM2ARBKyr1lNTJf8j8hL5Ef_QqzEEpW6_pghwNjp2SZ_cDQlaEcsZoZkkZ6AMwNMew_DYWK3JxOgDcuBW7lo9REyHDI91_LCd7KSx158FBuMeb_lsuLtPJlK_hfJrFFEpUXY5dNxSNy0pG4Cbkk7DNg17vRhsFY4eYhs4vtBt1UDeUUFXjJ99okFrEYX_ISMmLmXbzaus7HGnE6KyW8fa5rSAnboumTz3b-nySIXcSSZHKaCosrFDvmtVCOVnZ7v7BVb5EW1jGtbsMUJ1Mdy4FhEgknmg4fKv_e3QGwpRzTvZGBXUSaPC73wb_LvkweDwJ1lAn31gaTc8whD5CikGv7v5FYZF8jzsl9HBw_aCyIrl6LfaK1aqE3DhLrEh-8Q8jUjk5xewrZ6oHRriyjxfe6vNw1ia3FwxVm_EM_gNnvQ6CMBeUIvfj8rqHjv_mfAhUyUfRdSx_Ib9tTK6pBHujFxsHv1tHsGY5HHgMJfDjJ2baAP90c0MJkk7u6ACmzjNabT2L4eDymt1NEbdnXQ0X5ec-C3rP48UgdH9hUUdCdbC9Nez_XrEwpS0M6x6GSDjwufg1nKsbMgtpvWxx6Lmn-PXm4_mUfSifp7ju6zKrqqWJIVf5sN90QqQDF-u7ZL2xHYE8TA0Xm-dk9tH_wds0qoX6g6dHHG0HMZTBr6Knu5ll5WY9eYhCHSAUkZu85kBjAS2fz6TVPY0aGye-XGHNvBd3nj_BvF9VQPfqLkLvCmxTKZ-tCejVOqnkYo1ddhNbP52JbUIxMTw3nqqvsIgYp8QucANg3pLfpy23LkYggxGeCH9GnaNdFrSenghSX-zHNzULXuk2bND7LHsBPVyTs38hyO59z8zI2ZnI7K14SZKU2jkN1KIyCTvxWtlaQOOf_nq3jc5ZAvGTgxb-uNxIRP1BLXsDAKQETGbUml2GluaFY6UsXMLjSvK0E05jHxNQ_F4Ss5c4rYbgKIlt8st_aQ-lu7mTd8u0mfqpI49yNodE6N2jF0r3MzT91xoH9umiUW717CbGWMAPRlShaZnC_0rP_G9GGsWNcrNergfr_5Y_0WgfDF_OHCzqhEcLq6b1TdR6F0BJpQk-l2RtOKjIAdiahTWZcWoLvViZ9sm8HcrpPLpnN9tHRsmynigatpeQanSZ0XOgXJHi_46_C5UoWZVHvYSZBxbM3xUFCmWSFR_ZSGLNtY6zY3Px3FtoQq8NxRsy78sfWu_Zbbxbx75-1U5FpwF4E-y7eWXiuZCtqm5ok_FNn03Q4pr4o8IoINhCnjC2fs6vivQ2Jvsne8uDqHCZNUkmMpRcYsiwQuQvJSNymT-fi7XM8xBc2H5_-yqNzvziBHlO-GNJ_e8mDrj0Vw9KuzesZ6F2HnH-z_Dfau6wXHGcZmjKg8moVoY0dmIoPheEkTvSCB9X3E_HOKQ4dgJHLA6B7LPnUws1IubmPV35ScobRYcGnQ0GdI9FKih8eE0dfSiy9VhbNhsfjoPeGWuCIpu1TAGWZz5FeaaqA9wkofhOBnLLkunLlKPlXQ66mRG_VoRalcNtWut3m1mFRmTUk_TlhprmzytjwZA_Ly6kD27IzteC4IDDKgVRT9ghffPffBh3qgH48jZ4whi7JmiUvqECjLbzjDAnFDqLDfHStj285r-UCiPatGjRPZqJuVWUP4XkhYnGMxYqaX7uZd8ZlAkQGh0yKAsOhN1cwp303RjQTm1AEQPwLP1ETxZHlN6UdPtoSk9w6nUf3kZwVodKZ1u4F-HTm7HiAUB0_ZzjqgSWmJDU1963UG-5tDH3vNKjeNjvP9of3KgmrN4Mk30YzM3sxrsjs6AFyhEyH1PaWsm2rl5rOxfU62IlGY8fW-CLobAJml-piTQnEeFDmzXDD0kdgypUD8l4TXthimw0Bbec_xW-C9HN0gF8wKrU8q5o8nX_kuFYI3yJt7Fzzm2EQ1fgnqqU6bOvOMF9o4rmTKqED-uP5tfc7grSqCtPHKPl-Px8SRjD_eF1xKe9fyHDuizxxXECmW7TxhS3fIjWBR8PWK0Pw6e0jpBTuyMCBCJwEegCg-chy6WGhusrH9Y9pk58lsKFPinIPAVHUtxGxDH_TyjD18IcThnSYdhSRRU5yytVmpkX2CAVRgVOLX6ElTYP6afJidPCjnIugOGgYBofn491iLZNsAF2lAF1mNEWpi2bRmDoPcS2E1j2VqtuFVcP2hX9_AuB3sPCdY8c56dKOwNZzMNPLLS7xrfytn62TQd26P1zbQdv7J4exjrNNxhSosvcEQ5Pc58p-y0qole1eZUjwJceZOnm6MqRxc0sCa8bLj-ybL3jTQ31JUXC3JYoP5ZUbuWDA1ee9FnQVHMXAgJyv18PZW5PFNj8jpXKIjN4o3pLF1N9X8XMLzAYt4f56fSuasghACKcXTfPdjDo1TsvWhGC-JIUnKzDuSI61do6ZiCzFxs3yfRjbRSjKaLraRKGu2YHOcjbBXTUuEfYGX51OxRXQ3SAuOhoBaibMBelIaNFTseoIKGQLNWujkBNb1rHIFB79loNrCPbV6CK01f3XTNe0LvsnV0N38WMPJy60DTkIZpbhBU0PJqej9vlVlnu3me5UhqRKLgJ-AH99bUzra0lTJq323JaF48iEgeE3KkVVQH4guwEvPNYjFHf6LzYMEhhgdIqPEAsOtClULuWfwUUHHUhrj5RhNAmF6LVjMjRTJDpWrMI7WOQ8oTxHhRcrMNb_MmzrLa8SZp0lHh3dU6uw7ojhiSyt97HTYXH0wppEf9VOG0K_tN3LzOapw-pQdSQL_td8YHCC56LDdultR6P3ABST_U2oCAri5SAO_Be-sf2FYMxG3YYkb5zo8MQrUbJdN5nwJKxg2GMtwHqrtllCBIl8M4EGigkdo85NuKck2LQJO42nPqKdoOZyWZ5Ej0DaQf1ceTaWg3zceNaLBRy7mIXFT3LIR7CA6j3aF2Nj6k__PVAMeutqcdBSQBXfY5T4pFyVPAz-b7UEQkTJ1ryddSVfDn-FbdA9sYKN-9mfj7S-yez8j20HFZ0ULtUSc79oyD6m0UurcQ4GEJhmPeGPP-QriKIB4fN2Pp69US2kyMoQXojR0dYloKhFDxn3UKz7i2TXkS1nzCAgdXxmBexzqpxhYpXQDplSXzZlReYMjttYm6w60nlK4wWYRqDDfa94cVww_bW1FITfi3W2uQL47nN6racgbxCDL3yhxxAsWDo2pQGcOXWk1OGPvIA-L-bYpCNTynmZ8JTynqvQqCmg_RHNSiyzxp5p8D00lP4NIQiD6gjYrEfMTBA6japv8DL0GvKC1pDmI0JLpZikpXD5zleMxoMCmJB70dWRWlmXs4zaNGTnR1pbUkQvN-HibHvM02NUZmHQZnIUROwr3RvBoCCUtRCg7UFgr8kUS0FYR4RYyg0_jrs6Jw7VP9pu7xRG7ihaEcXkJemmJxrIUbCx6WQL-jkmCTCbc2fvy13rhdkBxRnSTxitH5MtuXi2VJmGpf1CuN8Zp7zQDmmQAyW4-DZVVCLDUs6l4o4RXtVP0q9PgiLlVfOiULBfIhSmOGint4AAjnyft2Bm2q8eLUgxyqlPD03gjSjr2r2qoXCsWfFiHln1Ml-AZbvrn1QKPPs3hA61aKGCoVd0Orl0whzG0SS-CQqP5YTk83Mn4VOWLBxjV2h_Myib_ht1jcMDZeQ-cQiqV17TOJCfC2T-xuSujXBA38ZItxZoWT3eYRoKJ8naExT2PHM-fqGeaajPGJvUENPEH77JMVgu07o4fIQ9IWjiNrStV6e4Lt3wIAuWM0Y7ioeYTBGtPJOr1GxLD3Vq-uSB5NPyUyI6aeA6oOioHzoPRakl2zzBKwFxnSgiQdt1GSSaXUKlwQu2kHvFc1JVP2HkpB0MuexGElF890NcBtjGIg8cB-djfBL4Gsqotw-LxH_3Hbfcj-kJ2jzDC-oP7V8KDz6Z37vc9JUWwqTTzd8DcAZkXAydLZH4gmXsqLyIBJB7O1O9oohTjoqgtT7ezRo4Tgf9EaRacYC4j24WXc3dACgPgPWv0haKIv_Ee5Uj6jEPSo5m7DEyOUhrnXaJnbMPaxy7anSpdOry9djd5LedCG5nZ8rxviRlg3dpbuQmsZE9qxFY0U3sy3gsmKWfip7i-1-o5RKXOCtnZA8NxQMr-7QkOeeZFkl1HqClbDPwqO8gg-72i5J_Wj-qRhZixa_UxXIc-p1dQxLX3zBEWCGb4i41cv_DrT0Cm0MsIHX6NAmHEvTaBefSQuhgzsugfcJjPNGqIELoZLbf8VM1BhSNaAR6DEIfC15B6ab1Ei_P3uKJiCMw3OCfSVhOrAViBZvaNP41t0pDAA4XiHgRS4hSPj3wsTNeKB0SHNDQn02FXceSPhEC1AhOJEUKU0t7_vRdsEml1O3DorhYzdlSfqKmvOtPbZfF48Yrly8DXczu7Tccz0FLE0Ql8yhB2a4gHAzPpGF3diaU3e9lP1tVKq2GQ6jeINDy8gJIWEcBMpVes3cGqxjZB-H8CcxMlYSeJrEr68We7mvRBGHh4KsTrHNudHBcGKPv2JGyVtpCgUlFzHU4McRmofb9MwChn8nP-jSJdksVaQiIqMrO-hmWlyTtr3dluhkZj2X7KzKjBnT1Rea-jeuExkL9UwR7KqUkyYH0chkpOREwN4O2HfZRQhiprqEHsArIxt1aZ7hoBrdR3A7kfceQZlFCZLeUxBurElM5ojSmP6M-Uso4uqm2Bonw3NFRzOTgzajWXQFRfOodqvVVFniFrPSriFvHX8RgrzXZV1mmixLJS7Jxf6HktTOdSJOtt_2VX4eSDMD3B_FjpKpd7FObZY_sVqIsaccVC9w44yM2cfyQubo7o5Ps2KVu8nGRP2BtBHIcM3wtscTTVHXA5gr_zzCDpZSD9aSZWf6Y42dcszeOmZ_atuO3ZBacn2GpAi2zwnlyRsQdT9GR7JIu1xZk8hfPiXJhf1KkVfEdBlz7RF0APvolh9MEynHmtyQ-lItk8Cg5j7jC42knEJW-VTOFKmLdFS3PnjoP875zOzGAdpySWgLkL1wPke7HSU-oP2UpXayi-3B24vPM412Zcsn4bT-zSWFgvSY-go0gCKliLGGL9ALuRbyNdtHNti18Hr7dtTgtzq9eSnc_EM6WHevzL_i4UgD_jSiTWv5DO9fzeQoknwz5dAHSoJigHxX1RGFwJX_excUchUSdy9IfUh7xd-mIQrBXU3PbsP6Lngmo72_kxj4ygFa8h1elF3V8b3BtJyEbH6gOl87vjJc-qWpMZ8R8HtG14J8iGkc8c1Vsb6Va1iAQhqCE61h1IkuBdmuuMi9D8UUgg-9Kvjvoad6UUtNANBOPPU2izF3YQ8zbBEgsLY7EywtgXoAUQDMoE3Nml9WqvG78-kKjtZgo5OAYmLyLi96G3C0fXPXh0I6m_631XaXNRaLQ7WDivdbUYq_zJp3DQ_ZP2b5bUMV8_BX-OzI_lCYFcghPJZMOn2HLQ_EBjg2rNiIay1Q6WciVz9WHPvM6mYnikoJ3Xs3qxbZB79BvHqVoHO2oNVRg_6EpmyuBNya6TqNqR9atg8gWum3ZYBud9iKgZD6HUcwmHMBuhO0FTDgGmsEBuw14H5ggL39MZNW1qq5Dr_BwbPuFM4o6HpAbkM6n4deIlhDa9CfGwjK9j_6fvjp11qE_sB8JrSPpmX1guSct0Zmuwc0dw8IzIww4VF5mxU8cfVw1v-oY8oeQ9gBkDi9d6nTh6HX8ZrPb-_2QtEnrWTqEBdtboXRht_ubKV07MG_owpfApx9VqMhyRPl-py1BU73tDeJJ_PrZCmh4Dy98j3mXQurufhrN4ITF0-qvOgtWqaDnv7OsmMfN2wEgoxWwtGzDY_LEMZMjAO6BeFOsbA9J7BT5MSNQ0dSy90d73XOEr_Omw0EESusEmzwkY_k2lK980tf5UlxQC4Av3SczRaj_ebvINHDQ8tpvQJAl76FcTKYOt5ULNvvl7BloeLq935ckDnYzfu30_a5_8y1iawvzp6U-EQIaHxI59igGu9IiDuiSWf-U_K4IzO-xirEoMN0FrKDGSGt5WdM17qZH-cs7X8Li3VvrS_QFVppi-TSqIEn0wwoa4RlaN0RCSxtjIdiZ6_Ah5YxwLghnaf92aXfVkuajiJifbgHsxCR1BsfokRVmnHcCtT0vqs46Vw11C12Vd_q_oLM24SprFIyDY5dRdWMeOv3xVMpynrHhLIGy-HGuDC2DJCr2w-hf8PKj8dM_BbfFhNztWkNOKtT-kfN_dazVuECXEir54pgiBJViYOVjLylQ6TscAixt59sQ7knVJKansb-sQwanPSf9jyT3HkIUVE3uBFRIGWTpmEKqGeh4GMX3AE8kAT45TBE30vCWMzjyE9nIGiHZGK363FZXUqScuVV6ySmnQwmn9yDyf0Omy9yz1EcNPFXIKFOFJhZaOjyRWTYkGyIZJXNMAGpPPukiDf9UduoRFmlZ68FWR3b3LWJDLgN5eKYSQkhnup-c7A34KStxnoMedWe6lOgmiq3IaiGF34DX6N7wJlbSUSsMiohMYffqxlu1CV2ZBcFo24O0t5AgySwd-6j_l-v3u691TI0vxDMt8D6E1xpR1BDkW7qsPaqhdSUtUDChkGb-pc3tsOThd0QsUPhQHu6Z1whhneVmYNKAvLlz1C7PgtQuQpgAx8VQWgMPEdIJi3ht_e_9WmURYWjI5j4IMwgcAZNlysdFCtMIMOUm2HC1X-ZfptgibnZGxib5ZBU9N-AZfGrHuoUx3YTC8FlAjzyIif12aaqceqZfzCdp_uivlh0Ld8TXrNEs0H-LAe8Dmhd0VluD1iZ6eT6z2YLjEs7VDGI5ndMT75BF3Oj8_jmAB_A87XG2O0I0BwF6SO_bz5mFcYsG0oQi3FJDLVNQQxCIS5_tRR0_lZAYSIXjCt7hE8zy-D2wG-gIM9VUcHJMUarqecc0IwZVqf5mTJW4NEpa5hml6_hdW5TOOynAhUM6pKdOp_39fwXbnl0sj2disR3iGx4D6KYQ8o0vAotJwOuaJXMIePptVb8Ldg0g0TcSxr2ND01G1sZXZAHN-xmU_DrF6fsAhDH2r8D4I1-jPLBwUQYLmmJwndQwhR-OvWDkFbPE2dcgv7g4HWYwq9iE7soAiIDzExM2v34TenAt7ELV68NHTvO9-jS0NKpgCWZyiNPPIUcsy86uqievmrPVzWmS5MMtf795VBIoER0dzrKWN_bX14FYP3ZcckyJI8XhmUsZc400tOuiA60-G5myx5gZOacKlEGF5O0XVUdw83ztldzscdrIDPEuASzA4Qm71P2GKRLty6U_fb3zLiohR-FiBtZWtAvX-KxSqTqIuavZanjnjVRtbE3-FLMmOVXm_o9ztKPvWEwL8fahwLbNspTZb4B9ukmdgRqeoJZFqxBaIlRwc5i5wT30J1YAzQrt-gNsi3UxU7-gnsiXrA5eHZBqZzsseBeinCa8n0z-k3Pu1VikjuAfVu-E-GbWos5J5xn-EEaiJw_PF9s161v42khxgGmxnbj0-EoBJE-NGrtC749rzUfa7tfe0geOlFvhMOEOUidAHCru4Zmo0K0NemJ754HxcoijGWG3UabEKpUd8u9p45WttfxbvK7oWC9nAYvJamqZhRJJLX1pZHa0_9dHtSDBGfXz4MZHeT2Whi_areqR6V07J1F1YdkVh4UdhacxDw6ZcSzqW76lFWX9K0l4ewO3jEuO6A64MLfAYmNzAfK8CSojGXcGJaVN9G_orsUMs2XBhXzWywpY86Ld693zq0kuaW8pQdq5U1MXY5ILVCdf1HKSOevOFTWyj1qAWWM-UDI7stL-xw_Ij0vjc8Wsed50QYRznT08-nMyPOXJ8T04Cf_lhcc5arMetQGPGzLfa5XrRka36KlRKxD9D7I3hhHrMHjNmDq7gwfMji8vif76RaRZlJpmkwkCHuKpqCYUgjpDmpvYRQEYT9PtM-uX80yHEFAi7VhaxWONXBsvcqiBAfReZZCXgYz1NXxDcuTwOa4eQ8c2y5EOjSBpR6Ov-42hZ4W-Ik-vNailonVhYtiTLRiBcteLuJ6geEsNqTER7VssxCEcCL5Kagb4L6zvNpKamgEjtjWvmps3eMPGK5Ll9a6eE8JlLalQSa8sy8FYaUoU0Sqfc1o35L9T_1Rtq4cruuIskU6IG_BUrjYZg9bBgv8ImXQ5ayCK_TtkLoQZsH1CwJ_jJaaC1EJfe2iorszfZDgDClArhxkgxrlyrvfDGWv3gCPiKMZQ9bDdjt29T3l8Rx3brzHo958nI1-vP3iLRtXHFxav9ybAY20UN4Gm1YjcALhQaquDWtHA0K6hzulxK228A6iMqgpn5nI_7Ma5tSEJgE8RkmMkDL1mePsdj36hSwRT4ErtO9-8_u31JCP_YoEKfewjf53CuCQKylCEKxIw-PIctv5NrDW1V4Tl-jProD2dbY8C9INgvCIQDxYGas12_Fl-7SAJKG0yHmgH5tlyIyQ9aku6ANDFEX3uIaEABjlD-YBH1TpTXyj_7XFKJ0jmJC4SKXrROkkjdW2oTFUrrbe_OuOk6FH9Y-Slm2NJsRHc7xeSONxc_328Mpd746R36BycXuTSDfGEyuTbt50pBTHBkq7KgS6XaJcS6o4rx170xpHBI2udEfGssO7ftSJjr1ap_E61mAhgQJfm4tW6RhX43mV83HQ0K493eZsDE1PEHSatPyNMNkH8gLwLov6Ql44uAb3_OSh83oSbADTJgOoNx_FqxBKoQWp8yNRDLwfjsNBM5GdXbaATCHWpUDseA4LY6CqEd_8HLnxD0rrhbcZG0EOUhU5kv-4-MHrOEeMGMvKZwz9RLa_Lgyw6gOjAxwsLLNZgHCWJG-M-agWzEP1QiPWnFX1wXAQjsw8vAcu1OCpJqvT-WNmE-FBPm04XLcO1Ew9sqwszAL3pafk7opWU6bJ-Al99rnVvUijm74uXs6z3tMnmMCFR7vT7ei_T5vQbrBC2_lnQkHZ4cTW0qskvqNRbwc5SXcAlSIoJxrweBqttzJFPVw4S_5GtrV0MGW25hNC4fDU4alX5MUJdaYcGnueJygX9xBRpv-CP_ySI5DzZTnX55etsIDbXZQhhjknY3NCRqcyr14uU1kxFrccIZ0wTaxOtpD9VCeCR4JK-XsC-3XA4QpLrqqD22z9D1J8jJX72AWVyMycOSLDhWSJ_7EuWEkjKynyz5EE8aTDRk3TmT7u3BIxRktKot5k6z6I4PPEBBNkq1Ahy2LgcjyfloT4jOZFi2x3N_99PYMWbVhkIUiQW-Av9jvp82Q7zqbxw0FmzLADbDuWAcrnL6EkKEbMlg2KZpYdq8ku7vvpgdeoXogpfoyr7Ak9QfT9Jcm_c5NQAhkZRN89OaCsbCULAo4d4jvDf5iWIMAnpHjpGztbU4zNPpnintmWoIbJwJR2Nm0nUWTsyuVXcl6P--tMbK4r35QNhP0opDVA0870XIcFind3NYRe2hkiAAseJaGMdXYLKq2yB7OgIpQd0JOmPlstE406mVYARTp6-4ioxO8sGZ1WoplA8ArGiNCIv-3LYL4OCRss68FekxYRxFaepEBq7VBVb9JmB-6KMZlmNPWsWFdf9UlNWxevx8SgQTtbY4THEhfH5kOZGmYbSqfGKPfJFOcK_M5fG39ia4FqLflx44KyMn6_Jr0M7SIWmeAKSbf1tFiteK6gOT4CLEswdI_RlGDNdThVfJmY5JAonKXgYjORIQQlDMD31DCI36-0qTOUsDBgrD0GMcjiXhyTsuaNcHJzmnA4zbO3R_yElDRKH0U93DHlchEQ6_ZdWdpiW5PaD7QeR0Im6TTlgI29rSbxuMzMDDR992Yi_UhSSqeu5saH1TKYsTFuzEryN0EG78yyJF1VFjyt9vZAfZ0LtYiDFGSLy-8rJtBsDDAefmT4QEFSkJmR1q7x0ra6IpZBcp3xLDZu0Ht6seoGaIXtEjO5XQ3sPctLmYpaUyk_u5iQhw_mUutIY54XyP4KG-Jkupc_A8Wadco8uJN4yMKCoS3Fo2cCOY0SyUPN1C8mj9o-CiVgs34yNN2Zc2DcinkC16nEwncNgsr_vecKJvudmLq0NcZuuaw1pmpwq6YxvAg9XDimF2xH0siYekNXl19AWFXMTqoHrxm2zNudT_rpV9jNORrnjEzecMmmU0q_SRoSeig_JEhvq1gHgvSdZdVWKSpBU1Oh-bE_hqszI_kjbUaY83qCTsnvRQKvxwCZ9u8Intzntpkd3DrTzlvdj1zX117ggLHAtyC2l4zCSCK9wLaoso9RUesLMaOng3x_0Pt5LHqf7kIheaReHSndrOerPfQBsoNG38MSZhC8Ay7O23zzo_z_BfBKxwjlb5_t5B1TFapWgePn0EyDb4xGen5IaoyiEzO6xRw9EwJumrwOpgItb0L2MQ8LQRNDi4FQolptH4wg45vmnS4oAFx0ngzUbowT94JKltR1sjlc3mDCoAkFmVq85KZ0vAxjiDNKCWXrjBDByDS8VO4HxcB__yHkMfENtrG8SX0ZXFw6dq17sk_pOKLAHAuI876kTcLOkiB5zMjW0GuDIdHSh6lwHlAGNT_iRvQRkpg06UdtT6JK7D6I0i5pPm9bg33mJQk9tp8l6I5cpIsITKEZg169gvTRQMf4l7pQjOTjzAHJSUJwkNb6drmh6TYGOYkw9kLqv1pMOosfx2Sx-3E7f3RFu9-Ufq-0fwra-XFsRNDoSMj1JqW5PvgRH2els0UTT1qBLKnv8z-3shu1xQviTvOdJbtEspfZLgc-JKTtEnxUfHTLrRhdM2wbNf0iios4cPJR4-YXk7Fq82E1oAr-v-BbDmTeUG-2qbVCYtwt5XVUQnefxqMSb3iRS81WA2i1OIFfqT_QAAZ40hzLjDjbLBAsAUwYa78-ykuNONi4DL6rJmb1Tfo9xA58Gs4R60H2-T7JrQw8G6muJEvUMR-kF2s_jlozRNjkxYkJDsvlt46dR-JKnbm4EFhR6PLU2tNbkVH5nJObZlYb_uj7dx0It9AykfpijNnwKOOX9_mhxNQ6OUlsAyCrAyHyuDsGKeihgLXOgZehZjCMiAKHEX4fIKPWl36SoapmndVa_KfeAJkOspVChPYdqnkIQTRgX4sPs-fz_k3NekXjP09ZJCUktvh-QoVR2bg-AFEHVwZUz-xUSrdm_4YdZz9HL2iIlYtJ51_axo-4G2ah96jFRisjuFdMrv7V2DJhXpaUPFKDVWetNNYPEBB1lJSx_nodaI_oGSQNleHwj1jd91K099XCzAVweLzwEeUfy2QLvUYPAtWSdyiEkDFBRvmS7tbIGlnW6d3KpZtTyphTOH9T24PZzPZyOJNJR6_zvF9XJ-y2ymBH3nsrz7tcALBcv5gdbf-uTMzjXMIm4TA54JCN_prtnf4Ocs3vrc4Cs5vqDqcXrRW2QxoW2H99M23CfzM7d49ObG-JFdHq7wEfyqbfb4scQYV5l9Tvg3GSJw8mBIzsp4gg9lGDVqYKuTV934yV8u04k5DTeWMWfmbjqk8x")}`;
        bindDialog(panel, closePanel);
        document.body.appendChild(panel);
        panel.showModal();
        trackViewport(panel);
        const savedScheme = localStorage.getItem('themeManager_avatarPanelScheme') || 'default';
        applyPanelColorScheme(panel, savedScheme);
        function applyOverride(url) {
            console.log('[Theme Manager Avatar] applyOverride called:', { url, currentTargetType, currentAvatarFile });
            const current = getAdjustment(type, file);
            current.overrideUrl = url;
            saveAdjustment(type, file, current);
            const resolved = resolveImageUrl(url);
            if (resolved) {
                preloadAndDecodeImage(resolved);
            }
            updatePanelLivePreview(current);
            renderGalleryGrid();
            toastr.success(__xT("FQS1yhpHY2Vl-A0n2VL1pmLwigb-gW"));
        }
        function updatePanelLivePreview(currentAdj) {
            const img = document.getElementById('shared-preview-img');
            const frameOverlay = document.getElementById('shared-frame-preview');
            if (!img)
                return;
            const zoom = currentAdj.zoom || 1;
            const x = currentAdj.x || 0;
            const y = currentAdj.y || 0;
            img.style.transform = `scale(${zoom}) translate(${x}%, ${y}%)`;
            img.style.transformOrigin = 'center center';
            img.src = resolveImageUrl(currentAdj.overrideUrl) || originalAvatarUrl;
            const isFrameEnabled = localStorage.getItem('themeManager_enableAvatarFrame') === 'true';
            if (isFrameEnabled && currentAdj.frame && currentAdj.frame !== 'none') {
                let customFrames = [];
                try {
                    customFrames = JSON.parse(localStorage.getItem(FRAMES_KEY)) || [];
                }
                catch (e) { }
                const frameObj = customFrames.find(f => f.id === currentAdj.frame);
                if (frameObj && frameOverlay) {
                    const size = currentAdj.frameSize !== undefined ? currentAdj.frameSize : 2;
                    const opacity = currentAdj.frameOpacity !== undefined ? currentAdj.frameOpacity : 1;
                    const fx = currentAdj.frameX !== undefined ? currentAdj.frameX : 0;
                    const fy = currentAdj.frameY !== undefined ? currentAdj.frameY : 0;
                    const fs = currentAdj.frameScale !== undefined ? currentAdj.frameScale : 1;
                    frameOverlay.style.display = 'block';
                    frameOverlay.style.background = `url("${frameObj.url}") no-repeat center/contain`;
                    frameOverlay.style.opacity = opacity;
                    frameOverlay.style.width = `calc(100% + ${size * 2}px)`;
                    frameOverlay.style.height = `calc(100% + ${size * 2}px)`;
                    frameOverlay.style.top = '50%';
                    frameOverlay.style.left = '50%';
                    frameOverlay.style.transform = `translate(-50%, -50%) scale(${fs}) translate(${fx}px, ${fy}px)`;
                    frameOverlay.style.transformOrigin = 'center center';
                }
                else if (frameOverlay) {
                    frameOverlay.style.display = 'none';
                }
            }
            else if (frameOverlay) {
                frameOverlay.style.display = 'none';
            }
        }
        function renderActiveFramePanel() {
            const container = panel.querySelector('#active-frame-adjust-panel');
            if (!container)
                return;
            container.innerHTML = '';
            const current = getAdjustment(type, file);
            if (!current.frame || current.frame === 'none') {
                container.innerHTML = __xT("3rhkir01GGCCnGiqcdImzobhot3NOcGfZVt54Aqayk_bfSvFPUT3FkmMQ7Ia3qZvoHk6BYGX_5gxQSaKXNQpeK16PwWaHjqTN3pkPSFiwYRXfleZ4h2mh54MQsRSVaBXPpAI-4NTnAtU6Ms-SzdS4Ce2I1tg-MvD81RyJJkqPprY4fSQmXHIn3hcMKYCaFBKScnl9UHFnlj8IuC47hSnLjdYKHd1BoOyzexd9SkGWe5or3X_GKyHBh9OWEo9XCZdQ6fJkTR6NuGZ1P0ftLaaz_4gUMdnlfZ0wesxTyqV88_jp8Bw7seFAL-Vs9QNN3_7TI-JS6KdXl9bKK42Av9x1G1fmFe8uqa0B0aFuVaqDQcJk0PdMBHmlyVCxOQqse9ExUSbSl-NQPcQL9Z0JfDqMeifGCMFlGTfCmikb6uijTcwr9yNPFfXmt9L3wx_xLWzzd9eSh9NL-S0ca9bpa4f7qkPewewLERyk-ewL_C715mF8SYCI97ELcl535UZebXfzH1k39xizFyFGW2fu4FpCUXffLuo-3HfzpQJzyIdLDQDmStBtuMmCruG8_0J1qNTUNoP5UK9h8wVeli_qGMqgSmJiW64EaZlLFF0aAJmupEpn6MUpRSmdKk8ySy_IMawRlfs4xojnIglgGG-hfRm5fgdPDTP_FqyOtt6aMyEqH5hxT8g9pxIaCJThqvkFr4BxSBv-TLMdQTmqVW4IcLo8EMgwVsA5A5YIogBpNe7D4YnGE4MCGirJh-MNatENUAe4rnQUKv2B2-0G2IAXLE9d2BxybWLAyouoATC6kkGz28W15hr-MLzycn6yjDs37ye-DKsND53GtLVjEYfnhUY8QmB8SHCxX7jYHiijEk4VHOtxnlOTZDs444i3Sto_FHlxhPlS8Q_01LEXO45FLRbXZBwaM0Wdx2xw23i2XSW8FZ8hoLgx9S4YkFI_hi3vwlNJk_M3Pq6BWsNH7x71ERLePJNIZnF1lshhLc_C6dnAl3uu7yWUHNdcDAEyyHnzxRgdgOSBds2nwpaSYCM3Tj3CyQIyYu");
                return;
            }
            let customFrames = [];
            try {
                customFrames = JSON.parse(localStorage.getItem(FRAMES_KEY)) || [];
            }
            catch (e) { }
            const frameObj = customFrames.find(f => f.id === current.frame);
            if (!frameObj) {
                current.frame = 'none';
                saveAdjustment(type, file, current);
                container.innerHTML = __xT("3rhkir01GGCCnGiqcdImzobhot3NOcGfZVt54Aqayk_bfSvFPUT3FkmMQ7Ia3qZvoHk6BYGX_5gxQSaKXNQpeK16PwWaHjqTN3pkPSFiwYRXfleZ4h2mh54MQsRSVaBXPpAI-4NTnAtU6Ms-SzdS4Ce2I1tg-MvD81RyJJkqPprY4fSQmXHIn3hcMKYCaFBKScnl9UHFnlj8IuC47hSnLjdYKHd1BoOyzexd9SkGWe5or3X_GKyHBh9OWEo9XCZdQ6fJkTR6NuGZ1P0ftLaaz_4gUMdnlfZ0wesxTyqV88_jp8Bw7seFAL-Vs9QNN3_7TI-JS6KdXl9bKK42Av9x1G1fmFe8uqa0B0aFuVaqDQcJk0PdMBHmlyVCxOQqse9ExUSbSl-NQPcQL9Z0JfDqMeifGCMFlGTfCmikb6uijTcwr9yNPFfXmt9L3wx_xLWzzd9eSh9NL-S0ca9bpa4f7qkPewewLERyk-ewL_C715mF8SYCI97ELcl535UZebXfzH1k39xizFyFGW2fu4FpCUXffLuo-3HfzpQJzyIdLDQDmStBtuMmCruG8_0J1qNTUNoP5UK9h8wVeli_qGMqgSmJiW64EaZlLFF0aAJmupEpn6MUpRSmdKk8ySy_IMawRlfs4xojnIglgGG-hfRm5fgdPDTP_FqyOtt6aMyEqH5hxT8g9pxIaCJThqvkFr4BxSBv-TLMdQTmqVW4IcLo8EMgwVsA5A5YIogBpNe7D4YnGE4MCGirJh-MNatENUAe4rnQUKv2B2-0G2IAXLE9d2BxybWLAyouoATC6kkGz28W15hr-MLzycn6yjDs37ye-DKsND53GtLVjEYfnhUY8QmB8SHCxX7jYHiijEk4VHOtxnlOTZDs444i3Sto_FHlxhPlS8Q_01LEXO45FLRbXZBwaM0Wdx2xw23i2XSW8FZ8hoLgx9S4YkFI_hi3vwlNJk_M3Pq6BWsNH7x71ERLePJNIZnF1lshhLc_C6dnAl3uu7yWUHNdcDAEyyHnzxRgdgOSBds2nwpaSYCM3Tj3CyQIyYu");
                return;
            }
            const fSize = current.frameSize !== undefined ? current.frameSize : 2;
            const fOpacity = current.frameOpacity !== undefined ? current.frameOpacity : 1;
            const fX = current.frameX !== undefined ? current.frameX : 0;
            const fY = current.frameY !== undefined ? current.frameY : 0;
            const fScale = current.frameScale !== undefined ? current.frameScale : 1;
            container.innerHTML = `
                <div style="display:flex; flex-direction:row; justify-content:space-between; align-items:center; background:rgba(255,255,255,0.06); padding:8px 12px; border-radius:6px; flex-wrap:nowrap;">
                    <div style="display:flex; flex-direction:row; align-items:center; gap:8px; flex-wrap:nowrap;">
                        <div style="width:30px; height:30px; border-radius:var(--avatar-base-border-radius-round, 50%); background: url('${frameObj.url}${__xT("eo86_fYVB0z_ewyJY2eqRQa721wVROXnTn6Au2Jvb2TrHnX5veGVSAgCopORIynxNPBAyb_WVcBhYeaUwsJDt9aETHVA-_e5PFAsIGkWUeWRThultvcWTHjxBxZGL-5n5a4IgJ4G0up1GGNvjr0YuWO1FYY4R_LFV_PZjJS35_KuuvI-sighlUJvS4XZbc6ovg7Jf0RC6sjLu8o7728_lkeqljXkpna4IlAnsOyd6ppGHAvK2g2b8ofpcZ0rELTWMxiDXT1EeyvkT0cO_0Diy1eRyX0fqdnrtuuBD8CWsinNfnkBik1eG64Bil-zLtNfXIA4ipPczFrqMATVO9Bs5a")}${escapeHtml(frameObj.name)}${__xT("H3uGqF2db6er6omr1RgfvU8POOpfIYOSIiYEg9QNj37CL4r2PlSaM1cNx_pCQQJadt9Z03FdoZBs1l1JOzx-PwPcTDFtuOUbqfYSJgwujRqc_cZNmRlnqPLZHr_Deibvjx2bjX9vJfSwQPLBBg4Av9pE_k7b4JpT-6MdA8CUTUqKIc9RhhfrvCoFNGP_MXg4Y_03MOWllFPNxWAwxDLDtYCLHTFMa5jXp7eH92uCAIa4m7TwOU5f-WRY1lJQMbAwqmtpqTHeo6c8T7ZiK7qvmRuujf15V8UyM-2aersBjZnW6xl6YkPbyimJkQP3WZUI2SeZaY-5OpJI2GhTPCo2TmUfxfK2qIHuR6qyzjJXGdMvZBGrBPO__ipMtW5pwhg9GZH1mF7iWwnkVtYmpfUg5SEJUBupbCSi8G-gWp5p0Zel0WF8otm3NIyUrV6cWxIbBra6Sg5hbe2x1J7q8WlWGr4ydzDnZCktKV-YhKEruzaMi6tj4nKLgYHFCfMUrFUR0jGB8NtJXNHqqlTRThETyl1Ev49kfIJXZpvzZjx9_TDY1CH5frLvHeuTEVl18VUA4LEJgBusfiLjfzRQYn6pQeGHH8sdvH-XwSXJ0ZrejQb913R990GJ4mZEh8yR0Yt19dc_z3tO3lnxqppDpNa_uQkfMkOrxo3gpIsCcdEmNRxKMSbN6Fcyk8bZqhlRR5iW1hDmuXczOd2E4nfRvrHDZ2KjEx-Og6SdoRuU44jgYwfqCiUAHHpSxPLscGeCr6fKd1nm-8ducYiTvOiRqgnk4Hr6xfUdlNjVbrCarPIdBaBenYgXtRcBLvsZTfrE9P_hmmgzAqamFPysFohaq5ky-gPXKenyngX2i0QtXdB4rbVNwpbWICToz54tcrSwgwfxDvy7UZ_UMei-j9lCryRQAhyuFXuAnJY9ruh1bl5qniW96EF4sHmBt5lvmXt-Z2Mw7Gvijr2bmtfP-V7cGrpUteUz7jD8mQ4WFcrR0fq8AAcUa1S_GdE51rV3cRKo1BPLu3cxQo_FPizAvwX9rsORxpTMm_9Y4GweFj1dVfNyenCvC8SSqvedsFJRrr8o30EcNaLn54Y_LfQP_qQN42VW6bIadMk6NGozIrnkOb-h4PWRzNGFT_aLk98UvwUmc2nPvH53YGkgPyWCrjoN_HsZYsVdZOR9jqf3f-ySsqRD9JgyMt6Q22KVAIlZDaH199_KSScsP_xQAzay4JN1PxwvYRSWZg9XhG56p0sfzRTF_syepfDOWEpXJ59iRhmhTwas6rrdDEFp5bGpjzNnghNA1dY8nEeLvmOUdkiDU5UwU15X2b0T4Qf3neiieX-xM95_upETrhJU_C-6JeEvghAxSD4_idpu5ZWvFkVye4j_q5jHIn2jYc0quCyCdwfXM9moQLgDrolwoHzyzeyIo9OiQGYX4pOje8Qp77Goh_rnwQALCFj_ZRpe1EhY_cHvB8HR-w8DRARb1ztqvolNto4fO7Khr9oyHQUU0xlPu0pxm6Yr4rbs6dvC_-q5rcgMhUS82oJnQsuD")}${fSize}">
                        <span id="lbl-frame-size">${fSize}${__xT("8-okxIBmJfUBYtiFMnls-BdeHOHchfBkyvZrs0XOqBfO6N9m1qns2KMkCRU2qKROEMhuw-Qm-B1VlmTCXMzzI2T7QTLwzrXm5rWY1sJU5fU0zRzmwuK-l9updn1O-8UYKFFKERwV6o3wGeOLJORiko6t6YyjhJ4sXXlmloMi2293w2kx8Dh6uCq1t0G7WcgpXwsTxkR4dXxbAmzdLj37a9IMeDA_4qp-Elf4UZ_JPeRyY_yPSM_S0qCquHYIdYQ-LQaZhbnT0yjJlS_QVfagi3f229SQT0vccnrIWZZW5awtxtrX330zm7K4IVvlAOatCIr4pd_7B4og_KnEtVztUTO80Sc8SexPUiyhB6xyzJneTBP13NhBgqeIar_7Q06Y3wTdA6is3iBbcGLdcEHr7C6P2Y7a04w4nTFVo_OSylLOhcMlYp2SD44nzND3eUGnovTObnU8-mlB1V2iDD1_r_m4XLQLOsO8GpdujFzrgZhEdpkdcrEq-da38C2rWwOFzjQ2m3pSFtynHR0jSdQ0wiZFrppGbRhSKWAi6d-TEafAHU7NbyqNFbrcv8rs-lBYxaBPR_dgf30aXrXI0W048HmChVSpjMdSfurAs-TasZJdbZQvt5ajJa")}${fOpacity}">
                        <span id="lbl-frame-opacity">${fOpacity}${__xT("7CnIvus3i7rQr_K4w0lqekFTtue_bRXGCEXw5OmffyoDyXv6Z2WITf0atuQzyhMAXbkAMWlmlsF2V9e8ey5R-aEH4T8rOEhDbInekb8ru_5cCl7M5LGjNgg5KmstYgmvvOehib2GwXkEjzFGgm-xKzYIRBtrjWWpjutp8OWMuNucL0yxd6PfLoIt9KQLnUDnJtx9Zd7Duq31adiDJrPxOv3sBMRpBqbRQcgdQX5xNk3TJg_QzXDproxsb8htuoerpqLVsgAueyUdkhSpbf6RgWMzwFpTrqUaVp2Ud7EgOjNNPooU-t1nNNj5zdLCHsgO2ftd0OhGjJC31tHzaspO6c0g9fBUIontLMo7YxKfdy11eGbM5ggjvFQf3_LRVAFQt1V_gFg_Cci27DuWeNRx6K_GSFLiTWzxJFC4nyOtZevEWNF0IgBG11RRbwXRtOj7M4AWOSbxNdA5iPlV1T3SH-_ZiiY8u7YGgly5jFg4tWnK00mxXmIg5IBRzj17DipygGowKaqij82fhsXHFghVEiTfRMy0ffvG_QEZafQ7H7EvC2sPtCKL_RXI7_CJYMxv5Df4I2pIeWfCOW214sdfK7J0ZDEcMwSF")}${fX}">
                        <span id="lbl-frame-x">${fX}${__xT("aIwdsiJO2u91rE41kbnzVtfaLMzT7lr_YyylaoXRC6qgqBEGNJBkJUCbmFlwwW4H-eoSmlOXHtUE8Zev6wqBqQdr4j8dh7pcytq95pWyVMHVOF6fowAmhwgiDBxqRN_eauRxWGYBe1ygTzV_ZF8SOhdKmUbWLiFVqIr8Wannu-QknrFog16QfUeER7HIoYp89GVwx5C2Zwvah1oyMLlbXQYRXLhPbkGDxbWn2BHRDY6MRPwnX-QbISYqq2pBcFoHTU99YdP1OhKYHDOB7zpIo3CLBX1lEn3T2um_F1FCh8ke1u8O3rMPwlpVX81TlsrvUtrIPtRlpV1lZUxhds_REGy8i8TN4yCUig3XyOZW5ZDoZPMmcBUqj6a_8-FYhRdqh2fh2Hooxr2gLYh2je9jpgah2ow_XrEilVf_xRU4ZEsdLG2ZNy6dKLzprOKkIStAEtLr7wDeuGaXcWT3YGjjfpuKaiUFx0O7JPHINws5Yr7f2-nKbau9FpLLr2RPwyx9qoLHW018U9B3h3TO3TIvGfD4LFrbWVtgEUPYc8aL3p9WqXtsLYfjml0z5MqNes85agcImz1IHKZ5_NCQMksNPJpg_dnZ5LhuStmXwW")}${fY}">
                        <span id="lbl-frame-y">${fY}${__xT("_x3CgQE3H_l10xB1hy9Z7r2eByYHBEYQy-59c3rag9MKz8C8wb_p69NA6HPMvNEa4lC-E8XqyhY-kDZ3Vh1Xo0HPXkIi6CyBETtwfx-cqEg4CBoIzBhJ_fNgFQUZJKEzwLOVkuoHT37LRYfe6rqFGjt9ranX9WO7W1IopYyWwOIvfeEH8JyPmwcjUW72-BOXKPnDTBkDGbqffaTI8hE8EQb7uiuVIanxuZT6AAg-N45DGbpjKyja9QTV2Dexht0ID7CS6MOU9B8XG_o79zlS1--qRw-qPX3Dou5UBE8tWhKEqH_V3ReLBy6PbFBOvD_bTGTB9o8pMbuekIrMEXwXhvg7KWVNH9SnO-Rbwr1WCRPIMFtLTu8N1tGveFb2KiI7poktxJhixdvZAbJsewdo4l0CYAfxV-aqKqRx2Gsg_X7by00BJSK9dpj1ckASu31WAZNZUzIvv9TSkHjj7GLAqzTOQ17bmT-avW_LvQi4Eg0Ya7ngUrFZUGmQthyLDdZiJfX6-8_1NtjX1E2P5LIpxZmUn6bcAN5C0Bax3IQ3jek_gfE6ssCvpthGrE8m44Ph09ncLwftqDBQUzmpKDB_PX_17AmjpGZ_1tScVTkqbeZjB4XjryLuaeSHLPu")}${fScale}">
                        <span id="lbl-frame-scale">${Number(fScale).toFixed(2)}x</span>
                    </div>
                </div>
            `;
            const updateFrameLive = () => {
                const size = parseInt(panel.querySelector('#frame-size').value);
                const opacity = parseFloat(panel.querySelector('#frame-opacity').value);
                const fx = parseInt(panel.querySelector('#frame-x').value);
                const fy = parseInt(panel.querySelector('#frame-y').value);
                const fs = parseFloat(panel.querySelector('#frame-scale').value);
                panel.querySelector('#lbl-frame-size').textContent = `${size}px`;
                panel.querySelector('#lbl-frame-opacity').textContent = opacity;
                panel.querySelector('#lbl-frame-x').textContent = `${fx}px`;
                panel.querySelector('#lbl-frame-y').textContent = `${fy}px`;
                panel.querySelector('#lbl-frame-scale').textContent = `${fs.toFixed(2)}x`;
                const activeGeom = getAdjustment(type, file);
                activeGeom.frameSize = size;
                activeGeom.frameOpacity = opacity;
                activeGeom.frameX = fx;
                activeGeom.frameY = fy;
                activeGeom.frameScale = fs;
                updatePanelLivePreview(activeGeom);
                saveAdjustment(type, file, activeGeom);
            };
            const inputs = ['#frame-size', '#frame-opacity', '#frame-x', '#frame-y', '#frame-scale'];
            inputs.forEach(sel => {
                const el = container.querySelector(sel);
                if (el) {
                    el.addEventListener('input', updateFrameLive);
                    el.addEventListener('change', updateFrameLive);
                }
            });
            container.querySelector('#btn-remove-active-frame').addEventListener('click', () => {
                const currentVal = getAdjustment(type, file);
                currentVal.frame = 'none';
                saveAdjustment(type, file, currentVal);
                updatePanelLivePreview(currentVal);
                renderActiveFramePanel();
            });
        }
        function renderCustomFramesManage() {
            const container = panel.querySelector('#custom-frames-manage');
            if (!container)
                return;
            container.innerHTML = '';
            let customFrames = [];
            try {
                customFrames = JSON.parse(localStorage.getItem(FRAMES_KEY)) || [];
            }
            catch (e) { }
            if (customFrames.length === 0) {
                container.innerHTML = __xT("pr94r6lEdFoYDfVloeVbbBEpI8rSSQqPjU_Dq37MSDrOCiCF2mMO0Es935a96qBgd1kSwbOl4PHbRCay3G85efr0nS8rf2_tVeLnFO27VenHvgcP22kHzt6HshbAZXX98tcRbC4OQk_RrNWQ7pQrpJaCDOrKPtiDNxtkN8-T6R_XJ7bF5FCCVEri5hLhMU0503PVTgPySeVx1fuuqv42MHVKYVU7VIBPZKLG6_DeofIXUkneSZ0mpv_9ywLoIG_YDLy");
                return;
            }
            const grid = document.createElement('div');
            grid.className = 'frame-list-grid';
            customFrames.forEach(frame => {
                const card = document.createElement('div');
                const current = getAdjustment(type, file);
                card.className = `frame-item-card${current.frame === frame.id ? ' active' : ''}`;
                card.innerHTML = `${__xT("r_R6e2-lNNUASW_OF0yIpl1g5Z-kbXD16Xj9lBgKWjTtZ2oWfkaXQoAIaXpTEerAsj0kywq4bZ6LF_i0KVlliCf_aj4KG7C4me82KBI0nntWcByR4QkXSFaeKMwu6n5mL_xOSrIzfI68KuOx40CmnTrJm4KPMm5FVH0--fO1qkOPfYgHbznr2TGF3Y4V-w1xs1b776f_6a0FEZJFJ7mcGg_gH361yxog7vgYyZ7PCBhITIF8P9Jh8RNIg0l0MtrCbaavCnN3qimS4ktUDLOkO0zUtO5dtS1bB__KEhDSUR3xR5W1cjeOvRAh2QqKoekgGWyLSH2gWzYi9CLlU3dxBbAj6wC9jI2acswYrhm3hOeD9zzxSkmjIX_mDQvwnJZ_Ut3hKZSC-8lO30ZVyUWg65WwfU3wf5tMsDyS0f1hnllQKh3TGkcB7jbSFSKcB483v5oTSsAiILRDzMCqaEkPqW76tCqDrdT_nXXAzs8f37BjtCT5NDRtcrZNItCDapQImzzZ428syApYWc1a8s6ZNtz4Ztg_Kv90VVrHwTQhngmpmRo04iIUy25rdNcXZ6vAf0p2CGmz75brOXg4sXWo7EDWYqMlTr9Rbm3JrS_aNm8qgrLZfu3ctMpzV8eVjxJWceN5GcmusGR2v-JehdzWvuzU-oeYMALifbU2nYbpE_VlEPYATPYTjxUhhyJvhI_oPmgkIzac8pB-jjIcC2zKrXufVb1mhDe4zTpCiqQNrsfubfHF9ble8crUowiylrmGML3N8hcU7Yi6Q-U0Z4pYPnbQ-kqRrhb6Y84zwPFUjxQLkq3RrSBLlASetF5zJCw6l4TA4XICVn3hjOvHPUrIImfS9hSNWw99LTlF9KIVS-iFGi8FmKS-cCkEXPBAfTRzgf7a2RLYHtGef1GMB2N0eUcK7i9_Z7bbZuoOyA5uBobBC-_pebOHGRtD3OhdBEQumOtUfMgwZWM-o0bE8Ni5w6f1eJsT49v9aAZnBga5ADTg87uv4_o4GZanmFlosJQ-zLhI8LwFjHzYbM099aq2XaPif-9e1z3uIKpw_fdIiriKeqi2xbEObD_Qd8yUrIPFMFLHgYMNHVvJ19H4eE5wClzhBIH9ixEz_v1_LFXz6nxjOhSWcsIsRt7EejV8qlwqb6HKy603IYEUtHrCS5flMLAyC9W8BTgCYleh9Lh6AH1KEuSkKacyYSoK7nRLCzxbigq26BKeRkr49DXh0Ver179MRJjLdSeFa37neqju67TEVGNMOBk0DlqzYWH97BL45FZQLUxf-7_Qq4ayE01MWIA-PiySDKEVQKlYzFzvVTwJB3Ax2PCUYuEmq_yqMcNIiiIdxu1Dcc3h7Hf1D0qe-y9oZqw6JMX5oFy9sMwtR5aBpy_4FT_Pbdb0O59CpSSxyKsbhVMAC_grIgApl6WYyGnjp5rhDCrLCcmmuy9Yud0yP2rUOX40v49L-bBkCltHKmWv3kBdz1aPy1LHCMsb_vaPC1htgjOXSCAP1D-ydRl4qovZZa8AcW3PSqasqJoPU78vUd06FQ_Iu-_Co1WF6wh9QMG7NbMpnkWmPS_UZ8uYqfTPWQ0_IdBbgLDsn187kjA0HSkXCdQOMvoPeQqu4kWxl-V5G9GYy5mHwrnqwgUZNoLhArqx_ZEPZrlQZfFLvtLScAhUurYXB8CWdlYkhsbhejJHJSjsAz62aj456PXBOpJKGPQgFGAqvEvIm-4s4ST0F159psWI5fgpfsUBRmn0zkQYj7CUlUks6dQ_jM4rBZYckMnqy16YVo4zwqR-6X0FPkl3OkC1WNnK004imXQplmLgiopLNhfRuO8I43IbG5H8Eexnoz1QXWcYkqMJ4iPkJWLRN8GEHGwnfy5DHadpq6qVJAUMeF9gtd1fw0L2rnVu7zRgi1eCtHW6ZxRQKexXcTLbT939wlTV01b88p")}${escapeHtml(frame.name)}</span>
                    <button class="menu_button delete-custom-frame-btn" data-id="${frame.id}${__xT("vw2GqsCj-a7LE_1jqSMzEy7B_bXmkNcZk-Qr4rkRSsJnCRi78Q9oyssyhXxJe1AidQLxc0_ztsDkGqsjXHzN1bPtqodbhHtuUHofoR4dt2PSAIcNHmGT87lwJncYRV9fZGhJ7upwX7WY4gJO69Scc3bVC86QSXJKjcA8O8bDPsU1Ylau44ldBlSof5e6lpM8AtZICSESFXm6PpI6fJw_idUpYJpWtja0X8pjW5QrpS2ITzUNewN64yyY_JNQz8l75Ny9zDNly29QLkCOecTDdvtbf4zoF_64O5MYrD457F4xXjx9gJMpvcJ7__5n_amI2vCCg7hA_1fPwHBgJbZp4gqID-kONuhldCyDM36fw8Qm9CWbymahwyP4VQ-AyWAuk3HWXWidtZKnc8BWVs2zcF_UfmNUz9d9W5vrmszQaxsnJnM0n0bMtLiEFGI57LSPE81XaOv9mwzMgp1c3uVLZji-DnFLG_ICcBYyKdmMXCGLAh5CKnvcNUqp6yKK4TuhVbjxzrtpru8")}`;
                const previewLayer = card.querySelector('.frame-card-preview-layer');
                if (previewLayer) {
                    previewLayer.style.backgroundImage = `url(${JSON.stringify(frame.url)})`;
                    previewLayer.style.backgroundRepeat = 'no-repeat';
                    previewLayer.style.backgroundPosition = 'center';
                    previewLayer.style.backgroundSize = 'contain';
                }
                card.addEventListener('click', (e) => {
                    if (e.target.closest('.delete-custom-frame-btn'))
                        return;
                    const currentVal = getAdjustment(type, file);
                    currentVal.frame = frame.id;
                    saveAdjustment(type, file, currentVal);
                    updatePanelLivePreview(currentVal);
                    grid.querySelectorAll('.frame-item-card').forEach(c => c.classList.remove('active'));
                    card.classList.add('active');
                    toastr.success(`${__xT("CXwz-tBEBFm7QkhIP34jgW")}${frame.name}"`);
                });
                card.querySelector('.delete-custom-frame-btn').addEventListener('click', (e) => {
                    e.stopPropagation();
                    if (confirm(`${__xT("8xzwNu_oFds8nGPOxQFnCm85mkP")}${frame.name}${__xT("HTFKNtIVxmt")}`)) {
                        let updated = customFrames.filter(f => f.id !== frame.id);
                        localStorage.setItem(FRAMES_KEY, JSON.stringify(updated));
                        toastr.info(__xT("FCtbKNYCSTVfXPrz"));
                        const currentVal = getAdjustment(type, file);
                        if (currentVal.frame === frame.id) {
                            currentVal.frame = 'none';
                            saveAdjustment(type, file, currentVal);
                            updatePanelLivePreview(currentVal);
                        }
                        renderCustomFramesManage();
                    }
                });
                grid.appendChild(card);
            });
            container.appendChild(grid);
        }
        function renderGalleryGrid() {
            const galleryGrid = panel.querySelector('#gallery-list');
            if (!galleryGrid)
                return;
            galleryObserver?.disconnect();
            galleryObserver = typeof IntersectionObserver === 'function' ? new IntersectionObserver(entries => {
                for (const { target, isIntersecting } of entries) {
                    if (!isIntersecting)
                        continue;
                    galleryObserver?.unobserve(target);
                    loadBlobUrl(target.dataset.blobId).then(url => {
                        if (url && target.isConnected)
                            target.src = url;
                    });
                }
            }, { rootMargin: '180px' }) : null;
            galleryGrid.replaceChildren();
            const current = getAdjustment(type, file);
            console.log('[Theme Manager Avatar] renderGalleryGrid:', {
                type,
                file,
                overrideUrl: current.overrideUrl,
                originalAvatarUrl,
                gallerySubtab
            });
            const origItem = document.createElement('div');
            origItem.className = `gallery-item gallery-orig-item${!current.overrideUrl || current.overrideUrl === '' ? ' active' : ''}`;
            origItem.title = __xT("VYoUNm6vOR2rl7toJ4Jb6ZPZ_Xh3-5YaivpoHgmQyl9x3rWV2xxwuE4Xy26XJMHl");
            origItem.innerHTML = `
                <img src="${originalAvatarUrl}${__xT("vQvP3SZ0_jLlQBIOWYhx-jUU6_hZTOfVW3hBE2y3zUdg9nmEE_NKChxDqRPJnfoDhHgcFEAS-IdmH1l-07b-lFdlQmtJLJ_fGCk4wqOGDUio8ENqHTXW6Z9Odz2o5_8vFG7-eNUe")}${src}${__xT("VTH_G340MLtd274DaBaaNQNQZOwlcNTDKlG8ue6QEQzUhIgtAjXkh73_kut7PrU_jOv36rFn1bx6Ywr0R4-c4AhSayv-O0cD2S_8yQjLxOruTNVSCGvQotahvNBAxy7Hs9qBCdubt01HUslEIrEVGp2FkMq1BppFF8i_eV4uplSq7PnrEbIdkRFAzG8Rz4q8Hv05KIa1nMDGJgyA5PObYszZeDGS_85SGsei0xnM5dh8GkGxUZAtM_k6bOCwVx4XQ8Y37JMsb-F-A5zfANdWsI4Jz8T8qYgptbXuxOKDZqfEbYrrKCBoTX2vfupdMW")}`;
            if (!isGalleryBatchMode) {
                const origCropBtn = document.createElement('button');
                origCropBtn.className = 'gallery-item-crop';
                origCropBtn.title = __xT("rfdGumQaaFP");
                origCropBtn.innerHTML = '<i class="fa-solid fa-crop-simple"></i>';
                origItem.appendChild(origCropBtn);
                origCropBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    applyOverride('');
                    panel.querySelector('#input-gallery-url').value = '';
                    const tabBtn = panel.querySelector('.avatar-adv-tab-btn[data-tab="adjust"]');
                    if (tabBtn)
                        tabBtn.click();
                    const startBtn = panel.querySelector('#btn-start-crop');
                    if (startBtn)
                        startBtn.click();
                });
                origItem.addEventListener('click', (e) => {
                    if (e.target.closest('.gallery-item-crop'))
                        return;
                    applyOverride('');
                    panel.querySelector('#input-gallery-url').value = '';
                });
            }
            else {
                origItem.style.opacity = '0.4';
                origItem.style.cursor = 'not-allowed';
            }
            galleryGrid.appendChild(origItem);
            let dataSourceList = [];
            if (type === 'char') {
                dataSourceList = current.gallery || [];
            }
            else {
                if (gallerySubtab === 'global') {
                    try {
                        dataSourceList = JSON.parse(localStorage.getItem('themeManager_globalUserGallery')) || [];
                    }
                    catch (e) { }
                }
                else {
                    const charUserAdj = getAdjustment(type, file);
                    dataSourceList = charUserAdj.gallery || [];
                }
            }
            if (dataSourceList.length === 0) {
                const emptyTip = document.createElement('div');
                emptyTip.style.cssText = 'grid-column: 1 / -1; font-size: 11px; opacity: 0.55; text-align: center; padding: 12px 4px; font-style: italic;';
                emptyTip.textContent = __xT("mMBYSLYmKNfpmuM2q5dJ3Z8K0qp2WaC4AjBV7dFCnt6W_nKmTV4qaUu8AyW_8LmeCfnBB8PdgABeWEZvdWNRPbZ8cP9");
                galleryGrid.appendChild(emptyTip);
            }
            else {
                dataSourceList.forEach(itemData => {
                    const item = document.createElement('div');
                    const isSelected = selectedGalleryIds.has(itemData.id);
                    item.className = `gallery-item${current.overrideUrl === itemData.url ? ' active' : ''}${isGalleryBatchMode && isSelected ? ' batch-selected' : ''}`;
                    const imgEl = document.createElement('img');
                    imgEl.alt = escapeHtml(itemData.name);
                    imgEl.title = escapeHtml(itemData.name);
                    const initialSrc = resolveImageUrl(itemData.url);
                    imgEl.loading = 'lazy';
                    if (initialSrc) {
                        imgEl.src = initialSrc;
                    }
                    else if (itemData.url?.startsWith('db://')) {
                        imgEl.dataset.blobId = itemData.url.slice(5);
                        if (galleryObserver)
                            galleryObserver.observe(imgEl);
                        else
                            loadBlobUrl(imgEl.dataset.blobId).then(url => {
                                if (url && imgEl.isConnected)
                                    imgEl.src = url;
                            });
                    }
                    if (isGalleryBatchMode) {
                        item.appendChild(imgEl);
                        const chk = document.createElement('div');
                        chk.className = `gallery-item-batch-chk${isSelected ? ' checked' : ''}`;
                        chk.innerHTML = '<i class="fa-solid fa-check"></i>';
                        item.appendChild(chk);
                        item.addEventListener('click', () => {
                            if (selectedGalleryIds.has(itemData.id)) {
                                selectedGalleryIds.delete(itemData.id);
                            }
                            else {
                                selectedGalleryIds.add(itemData.id);
                            }
                            const lblCount = panel.querySelector('#lbl-gallery-batch-count');
                            if (lblCount)
                                lblCount.textContent = String(selectedGalleryIds.size);
                            renderGalleryGrid();
                        });
                    }
                    else {
                        item.appendChild(imgEl);
                        const cropBtn = document.createElement('button');
                        cropBtn.className = 'gallery-item-crop';
                        cropBtn.title = __xT("qIqnEkvjgkXAEa");
                        cropBtn.innerHTML = '<i class="fa-solid fa-crop-simple"></i>';
                        item.appendChild(cropBtn);
                        const delBtn = document.createElement('button');
                        delBtn.className = 'gallery-item-delete';
                        delBtn.title = __xT("WBbOrjr4pANwJyrz");
                        delBtn.innerHTML = '<i class="fa-solid fa-trash"></i>';
                        item.appendChild(delBtn);
                        cropBtn.addEventListener('click', (e) => {
                            e.stopPropagation();
                            applyOverride(itemData.url);
                            panel.querySelector('#input-gallery-url').value = (itemData.url.startsWith('data:') || itemData.url.startsWith('db://')) ? '' : itemData.url;
                            const tabBtn = panel.querySelector('.avatar-adv-tab-btn[data-tab="adjust"]');
                            if (tabBtn)
                                tabBtn.click();
                            const startBtn = panel.querySelector('#btn-start-crop');
                            if (startBtn)
                                startBtn.click();
                        });
                        item.addEventListener('click', (e) => {
                            if (e.target.closest('.gallery-item-delete') || e.target.closest('.gallery-item-crop'))
                                return;
                            applyOverride(itemData.url);
                            panel.querySelector('#input-gallery-url').value = (itemData.url.startsWith('data:') || itemData.url.startsWith('db://')) ? '' : itemData.url;
                        });
                        delBtn.addEventListener('click', (e) => {
                            e.stopPropagation();
                            if (confirm(`${__xT("-RXVT3rGLgaJxdYiP34jgW")}${itemData.name}${__xT("03ZYP0KBGta7BGow0gd4PSYuA6CuK1RV")}`)) {
                                deleteSingleGalleryItem(itemData);
                            }
                        });
                    }
                    galleryGrid.appendChild(item);
                });
            }
        }
        function deleteSingleGalleryItem(itemData) {
            if (itemData.url && itemData.url.startsWith('db://')) {
                const id = itemData.url.substring(5);
                deleteImageBlob(id).catch(err => console.error('[Theme Manager DB] Delete blob failed:', err));
                releaseBlob(id);
            }
            const isMatch = (img) => {
                if (itemData.id && img.id)
                    return img.id === itemData.id;
                return img.url === itemData.url;
            };
            if (type === 'char') {
                const currentVal = getAdjustment(type, file);
                currentVal.gallery = (currentVal.gallery || []).filter(img => !isMatch(img));
                if (currentVal.overrideUrl === itemData.url) {
                    currentVal.overrideUrl = '';
                    panel.querySelector('#input-gallery-url').value = '';
                }
                saveAdjustment(type, file, currentVal);
            }
            else {
                if (gallerySubtab === 'global') {
                    let globalGallery = [];
                    try {
                        globalGallery = JSON.parse(localStorage.getItem('themeManager_globalUserGallery')) || [];
                    }
                    catch (e) { }
                    globalGallery = globalGallery.filter(img => !isMatch(img));
                    localStorage.setItem('themeManager_globalUserGallery', JSON.stringify(globalGallery));
                }
                else {
                    const currentVal = getAdjustment(type, file);
                    currentVal.gallery = (currentVal.gallery || []).filter(img => !isMatch(img));
                    saveAdjustment(type, file, currentVal);
                }
                const currentVal = getAdjustment(type, file);
                if (currentVal.overrideUrl === itemData.url) {
                    currentVal.overrideUrl = '';
                    panel.querySelector('#input-gallery-url').value = '';
                    saveAdjustment(type, file, currentVal);
                }
            }
            updatePanelLivePreview(getAdjustment(type, file));
            renderGalleryGrid();
            toastr.info(__xT("ljUztoyz7DZXLzZrKKN"));
        }
        try {
            bindAdjustTab(panel, type, file);
        }
        catch (e) {
            console.error('[Theme Manager Avatar] Error binding adjust tab:', e);
        }
        try {
            bindFrameTab(panel, type, file);
        }
        catch (e) {
            console.error('[Theme Manager Avatar] Error binding frame tab:', e);
        }
        try {
            bindGalleryTab(panel, type, file);
        }
        catch (e) {
            console.error('[Theme Manager Avatar] Error binding gallery tab:', e);
        }
        if (type === 'char') {
            try {
                bindThemeBindingTab(panel, file);
            }
            catch (e) {
                console.error('[Theme Manager Avatar] Error binding theme binding tab:', e);
            }
        }
        try {
            const closeBtn = panel.querySelector('.avatar-adv-close-btn');
            if (closeBtn) {
                closeBtn.addEventListener('click', closePanel);
            }
        }
        catch (e) {
            console.error('[Theme Manager Avatar] Error binding close button:', e);
        }
        try {
            const togglePreviewBtn = panel.querySelector('.avatar-adv-toggle-preview-btn');
            if (togglePreviewBtn) {
                togglePreviewBtn.querySelector('i').className = isPreviewVisible ? 'fa-solid fa-eye' : 'fa-solid fa-eye-slash';
                togglePreviewBtn.addEventListener('click', () => {
                    isPreviewVisible = !isPreviewVisible;
                    localStorage.setItem(PREVIEW_VISIBLE_KEY, isPreviewVisible ? 'true' : 'false');
                    togglePreviewBtn.querySelector('i').className = isPreviewVisible ? 'fa-solid fa-eye' : 'fa-solid fa-eye-slash';
                    adjustPreviewVisibility(panel);
                });
            }
        }
        catch (e) {
            console.error('[Theme Manager Avatar] Error binding toggle preview button:', e);
        }
        try {
            bindDrag(panel);
        }
        catch (e) {
            console.error('[Theme Manager Avatar] Error binding drag events:', e);
        }
        try {
            bindResize(panel);
        }
        catch (e) {
            console.error('[Theme Manager Avatar] Error binding resize events:', e);
        }
        try {
            bindTabs(panel);
            adjustPreviewVisibility(panel);
        }
        catch (e) {
            console.error('[Theme Manager Avatar] Error binding tab switcher events:', e);
        }
        panel.querySelectorAll('.avatar-adv-major-tab-btn').forEach(btn => {
            btn.addEventListener('click', function (e) {
                e.preventDefault();
                const targetType = this.dataset.majorTab;
                if (targetType === 'settings') {
                    panel.querySelectorAll('.avatar-adv-major-tab-btn').forEach(b => b.classList.remove('active'));
                    this.classList.add('active');
                    const mainContent = panel.querySelector('.avatar-adv-content');
                    const previewContainer = panel.querySelector('.avatar-adv-preview-container');
                    const tabsBar = panel.querySelector('.avatar-adv-tabs-bar');
                    const settingsPanel = panel.querySelector('#major-tab-settings');
                    if (mainContent)
                        mainContent.style.display = 'none';
                    if (previewContainer)
                        previewContainer.style.display = 'none';
                    if (tabsBar)
                        tabsBar.style.display = 'none';
                    if (settingsPanel)
                        settingsPanel.style.display = 'flex';
                    const currentScheme = localStorage.getItem('themeManager_avatarPanelScheme') || 'default';
                    const radio = Array.from(settingsPanel.querySelectorAll('input[name="avatar-color-scheme"]'))
                        .find(input => input.value === currentScheme);
                    if (radio)
                        radio.checked = true;
                    settingsPanel.querySelectorAll('.avatar-scheme-option').forEach(opt => {
                        const isSelected = opt.dataset.scheme === currentScheme;
                        opt.style.border = isSelected ? '2px solid var(--SmartThemeQuoteColor, rgba(90,140,180,0.7))' : '2px solid transparent';
                        opt.style.background = isSelected ? 'rgba(255,255,255,0.06)' : '';
                    });
                    if (!settingsPanel.dataset.bound) {
                        settingsPanel.dataset.bound = '1';
                        settingsPanel.querySelectorAll('input[name="avatar-color-scheme"]').forEach(radio => {
                            radio.addEventListener('change', () => {
                                const scheme = radio.value;
                                localStorage.setItem('themeManager_avatarPanelScheme', scheme);
                                applyPanelColorScheme(panel, scheme);
                                settingsPanel.querySelectorAll('.avatar-scheme-option').forEach(opt => {
                                    const isSelected = opt.dataset.scheme === scheme;
                                    opt.style.border = isSelected ? '2px solid var(--SmartThemeQuoteColor, rgba(90,140,180,0.7))' : '2px solid transparent';
                                    opt.style.background = isSelected ? 'rgba(255,255,255,0.06)' : '';
                                });
                            });
                        });
                    }
                    return;
                }
                if (targetType === currentTargetType) {
                    const mainContent = panel.querySelector('.avatar-adv-content');
                    const previewContainer = panel.querySelector('.avatar-adv-preview-container');
                    const tabsBar = panel.querySelector('.avatar-adv-tabs-bar');
                    const settingsPanel = panel.querySelector('#major-tab-settings');
                    if (settingsPanel && settingsPanel.style.display !== 'none') {
                        if (mainContent)
                            mainContent.style.display = '';
                        if (previewContainer)
                            previewContainer.style.display = '';
                        if (tabsBar)
                            tabsBar.style.display = '';
                        settingsPanel.style.display = 'none';
                        panel.querySelectorAll('.avatar-adv-major-tab-btn').forEach(b => b.classList.remove('active'));
                        this.classList.add('active');
                    }
                    return;
                }
                if (cropperInstance) {
                    try {
                        cropperInstance.destroy();
                    }
                    catch (e) { }
                    cropperInstance = null;
                }
                const info = getActiveAvatarInfo(targetType);
                openPanel(targetType, info.file, info.src);
            });
        });
        adjustPreviewVisibility(panel);
        updatePanelLivePreview(adj);
        function bindAdjustTab(tabPanel, targetType, targetFile) {
            const zoomInput = tabPanel.querySelector('#adj-zoom');
            const xInput = tabPanel.querySelector('#adj-x');
            const yInput = tabPanel.querySelector('#adj-y');
            const zoomLbl = tabPanel.querySelector('#lbl-zoom');
            const xLbl = tabPanel.querySelector('#lbl-x');
            const yLbl = tabPanel.querySelector('#lbl-y');
            const chkDisableZoom = tabPanel.querySelector('#chk-disable-zoom');
            const currentAdj = getAdjustment(targetType, targetFile);
            zoomInput.value = currentAdj.zoom || 1;
            xInput.value = currentAdj.x || 0;
            yInput.value = currentAdj.y || 0;
            chkDisableZoom.checked = isZoomDisabled;
            chkDisableZoom.addEventListener('change', (e) => {
                isZoomDisabled = e.target.checked;
                localStorage.setItem(DISABLE_ZOOM_KEY, isZoomDisabled ? 'true' : 'false');
            });
            const chkEnableHd = tabPanel.querySelector('#chk-enable-hd');
            if (chkEnableHd) {
                chkEnableHd.checked = isHdEnabled;
                chkEnableHd.addEventListener('change', (e) => {
                    isHdEnabled = e.target.checked;
                    localStorage.setItem('themeManager_enableAvatarHD', isHdEnabled ? 'true' : 'false');
                    document.body.classList.toggle('tm-avatar-hd-rendering', isHdEnabled);
                });
            }
            const selTriggerMethod = tabPanel.querySelector('#sel-trigger-method');
            if (selTriggerMethod) {
                selTriggerMethod.value = avatarTriggerMethod;
                selTriggerMethod.addEventListener('change', (e) => {
                    avatarTriggerMethod = e.target.value;
                    localStorage.setItem('themeManager_avatarTriggerMethod', avatarTriggerMethod);
                });
            }
            const selZIndexMode = tabPanel.querySelector('#sel-zindex-mode');
            const inputZIndexCustom = tabPanel.querySelector('#input-zindex-custom');
            if (selZIndexMode) {
                const currentMode = localStorage.getItem('themeManager_avatarZIndexMode') || 'auto';
                const customVal = localStorage.getItem('themeManager_avatarZIndexCustom') || '0';
                selZIndexMode.value = currentMode;
                if (inputZIndexCustom) {
                    inputZIndexCustom.value = customVal;
                    inputZIndexCustom.style.display = currentMode === 'custom' ? 'inline-block' : 'none';
                }
                selZIndexMode.addEventListener('change', (e) => {
                    const mode = e.target.value;
                    localStorage.setItem('themeManager_avatarZIndexMode', mode);
                    if (inputZIndexCustom) {
                        inputZIndexCustom.style.display = mode === 'custom' ? 'inline-block' : 'none';
                    }
                    applyAvatarStyles();
                });
                if (inputZIndexCustom) {
                    inputZIndexCustom.addEventListener('input', (e) => {
                        localStorage.setItem('themeManager_avatarZIndexCustom', e.target.value);
                        applyAvatarStyles();
                    });
                }
            }
            const panelKey = getAdjustmentKey(targetType, targetFile);
            let previewFrame, dirty = false;
            const updatePreview = (commit = false) => {
                const zoom = zoomInput.value;
                const x = xInput.value;
                const y = yInput.value;
                zoomLbl.textContent = `${Number(zoom).toFixed(2)}x`;
                xLbl.textContent = `${x}%`;
                yLbl.textContent = `${y}%`;
                const currentVal = { ...(getAdjustments()[panelKey] || getAdjustment(targetType, targetFile)) };
                currentVal.zoom = parseFloat(zoom);
                currentVal.x = parseInt(x);
                currentVal.y = parseInt(y);
                updatePanelLivePreview(currentVal);
                if (commit && dirty) {
                    saveAdjustment(targetType, targetFile, currentVal, panelKey);
                    dirty = false;
                }
            };
            flushAdjustment = () => {
                cancelAnimationFrame(previewFrame);
                previewFrame = null;
                if (dirty)
                    updatePreview(true);
            };
            for (const input of [zoomInput, xInput, yInput]) {
                input.addEventListener('input', () => {
                    dirty = true;
                    previewFrame ||= requestAnimationFrame(() => {
                        previewFrame = null;
                        updatePreview();
                    });
                });
                input.addEventListener('change', () => { dirty = true; flushAdjustment(); });
            }
            tabPanel.querySelector('#btn-reset-adj').addEventListener('click', () => {
                zoomInput.value = 1;
                xInput.value = 0;
                yInput.value = 0;
                dirty = true;
                flushAdjustment();
            });
            const startCropBtn = tabPanel.querySelector('#btn-start-crop');
            const saveCropBtn = tabPanel.querySelector('#btn-save-crop');
            const cancelCropBtn = tabPanel.querySelector('#btn-cancel-crop');
            const cropSection = tabPanel.querySelector('#crop-section');
            const controlGroup = tabPanel.querySelector('.avatar-adv-control-group');
            startCropBtn.addEventListener('click', async () => {
                if (!window.Cropper) {
                    toastr.warning(__xT("dtP0EKI6yPM2Fbyt7_uLyJeZP-6LGuyogRyl8NydCobBi_rq_NX90Dlvt683wAKhZQR94HUwk99"));
                    return;
                }
                controlGroup.style.display = 'none';
                startCropBtn.style.display = 'none';
                cropSection.style.display = 'flex';
                const currentVal = getAdjustment(targetType, targetFile);
                let activeSrc = '';
                if (currentVal.overrideUrl) {
                    activeSrc = resolveImageUrl(currentVal.overrideUrl);
                    if (!activeSrc && currentVal.overrideUrl.startsWith('db://')) {
                        const blobId = currentVal.overrideUrl.substring(5);
                        try {
                            const blob = await getImageBlob(blobId);
                            if (blob) {
                                activeSrc = URL.createObjectURL(blob);
                                galleryBlobUrlCache[blobId] = activeSrc;
                            }
                        }
                        catch (e) {
                            console.error('[Theme Manager DB] Failed to fetch crop target blob:', e);
                        }
                    }
                }
                if (!activeSrc) {
                    activeSrc = originalAvatarUrl;
                }
                const cropperImg = tabPanel.querySelector('#cropper-img');
                if (cropperInstance) {
                    try {
                        cropperInstance.destroy();
                    }
                    catch (e) { }
                    cropperInstance = null;
                }
                cropperImg.src = activeSrc;
                cropperInstance = new Cropper(cropperImg, {
                    aspectRatio: NaN,
                    viewMode: 1,
                    dragMode: 'move',
                    autoCropArea: 0.8
                });
            });
            cancelCropBtn.addEventListener('click', () => {
                if (cropperInstance) {
                    cropperInstance.destroy();
                    cropperInstance = null;
                }
                cropSection.style.display = 'none';
                controlGroup.style.display = 'flex';
                startCropBtn.style.display = 'inline-flex';
            });
            saveCropBtn.addEventListener('click', () => {
                if (!cropperInstance)
                    return;
                const activeCrop = cropperInstance;
                const canvas = activeCrop.getCroppedCanvas();
                if (!canvas) {
                    toastr.error(__xT("siAuTf6bc_GICnZIxS9NNhr1"));
                    return;
                }
                canvas.toBlob(async (blob) => {
                    if (!blob) {
                        toastr.error(__xT("lcGFaLKq_YJVTU1W-Y6VH6r7gspgEENN"));
                        return;
                    }
                    const { getRequestHeaders, showLoader, hideLoader } = SillyTavern.getContext();
                    showLoader();
                    try {
                        const formData = new FormData();
                        let uploadUrl = '';
                        if (targetType === 'char') {
                            uploadUrl = '/api/characters/edit-avatar';
                            formData.append('avatar', blob, 'avatar.png');
                            formData.append('avatar_url', targetFile);
                        }
                        else {
                            uploadUrl = '/api/avatars/upload';
                            formData.append('avatar', blob, 'avatar.png');
                            formData.append('overwrite_name', targetFile);
                        }
                        const response = await fetch(uploadUrl, {
                            method: 'POST',
                            headers: getRequestHeaders({ omitContentType: true }),
                            body: formData
                        });
                        if (!response.ok) {
                            throw new Error(await response.text());
                        }
                        const folder = targetType === 'char' ? '/characters/' : '/User%20Avatars/';
                        const full = new URL(folder + encodeURIComponent(targetFile), location.href);
                        const kind = targetType === 'char' ? 'avatar' : 'persona';
                        let thumb;
                        try {
                            const thumbnail = SillyTavern.getContext().getThumbnailUrl?.(kind, targetFile);
                            if (thumbnail)
                                thumb = new URL(thumbnail, location.href);
                        }
                        catch { }
                        await fetch(full.href, { cache: 'reload' }).catch(() => { });
                        const timestamp = String(Date.now());
                        for (const img of document.images) {
                            const src = img.src;
                            if (!src || (!src.startsWith(full.href) && !(thumb && src.startsWith(thumb.origin + thumb.pathname))))
                                continue;
                            const url = new URL(src);
                            const original = url.origin === full.origin && url.pathname === full.pathname;
                            const preview = thumb && url.origin === thumb.origin && url.pathname === thumb.pathname
                                && url.searchParams.get('type') === kind && url.searchParams.get('file') === targetFile;
                            if (!original && !preview)
                                continue;
                            url.searchParams.set('v', timestamp);
                            img.src = url.href;
                        }
                        toastr.success(__xT("041tTy_4uks39KPML-obgRzGuW_"));
                        if (activeCrop === cropperInstance && tabPanel.isConnected)
                            cancelCropBtn.click();
                    }
                    catch (err) {
                        console.error('[Theme Manager Avatar] Upload failed:', err);
                        toastr.error(`${__xT("041tT_-uFg8_TwNlVIKqqDu5mdP")}${err.message}`);
                    }
                    finally {
                        hideLoader();
                    }
                }, 'image/png');
            });
            const chkAddCropToGallery = tabPanel.querySelector('#chk-add-crop-to-gallery');
            if (chkAddCropToGallery) {
                const isSaveToGallery = localStorage.getItem('themeManager_addCropToGallery') !== 'false';
                chkAddCropToGallery.checked = isSaveToGallery;
                chkAddCropToGallery.addEventListener('change', (e) => {
                    localStorage.setItem('themeManager_addCropToGallery', e.target.checked ? 'true' : 'false');
                });
            }
            const saveVisualCropBtn = tabPanel.querySelector('#btn-save-visual-crop');
            if (saveVisualCropBtn) {
                saveVisualCropBtn.addEventListener('click', () => {
                    if (!cropperInstance)
                        return;
                    const canvas = cropperInstance.getCroppedCanvas();
                    if (!canvas) {
                        toastr.error(__xT("siAuTf6bc_GICnZIxS9NNhr1"));
                        return;
                    }
                    canvas.toBlob(async (blob) => {
                        if (!blob) {
                            toastr.error(__xT("9-mv_41vM0rqts3f39CTqnDHliuNEa"));
                            return;
                        }
                        const id = `crop_${Date.now()}`;
                        const name = `${__xT("qIqnEz2uaECOLb")}${Date.now().toString().slice(-4)}`;
                        try {
                            await saveImageBlob(id, name, blob);
                            galleryBlobUrlCache[id] = URL.createObjectURL(blob);
                            const url = `db://${id}`;
                            const shouldAddToGallery = chkAddCropToGallery ? chkAddCropToGallery.checked : true;
                            const currentVal = getAdjustment(targetType, targetFile);
                            if (shouldAddToGallery) {
                                if (!currentVal.gallery)
                                    currentVal.gallery = [];
                                currentVal.gallery.push({ id, name, url });
                            }
                            currentVal.overrideUrl = url;
                            currentVal.zoom = 1;
                            currentVal.x = 0;
                            currentVal.y = 0;
                            saveAdjustment(targetType, targetFile, currentVal);
                            updatePanelLivePreview(currentVal);
                            zoomInput.value = 1;
                            xInput.value = 0;
                            yInput.value = 0;
                            zoomLbl.textContent = '1.00x';
                            xLbl.textContent = '0%';
                            yLbl.textContent = '0%';
                            cancelCropBtn.click();
                            toastr.success(shouldAddToGallery ? __xT("BCpWv7Xxnsv0Cq0rg0NkdTXurZzCMvykqts7g1L0-w15sR_QHWW") : __xT("81k5iZhD0HAFU5tIRDNhzGC556cp9OrCtOriOKCg8sW9k9_W8fBLoC6x9ddpl9YE"));
                        }
                        catch (err) {
                            console.error('[Theme Manager Avatar] Failed to save visual cropped image:', err);
                            toastr.error(__xT("7h51jQ-NtP1DceE6i7Ry966lABBaywHTuEWZzaks"));
                        }
                    }, 'image/png');
                });
            }
        }
        function bindFrameTab(tabPanel, targetType, targetFile) {
            const btnApply = tabPanel.querySelector('#btn-subtab-apply');
            const btnStore = tabPanel.querySelector('#btn-subtab-store');
            const applyContent = tabPanel.querySelector('#subtab-apply-content');
            const storeContent = tabPanel.querySelector('#subtab-store-content');
            const toggleBatchBtn = tabPanel.querySelector('#btn-toggle-batch-import');
            const batchImportPanel = tabPanel.querySelector('#batch-import-collapsible');
            const chkEnableFrame = tabPanel.querySelector('#chk-enable-avatar-frame');
            if (chkEnableFrame) {
                chkEnableFrame.checked = localStorage.getItem('themeManager_enableAvatarFrame') === 'true';
                chkEnableFrame.addEventListener('change', () => {
                    localStorage.setItem('themeManager_enableAvatarFrame', chkEnableFrame.checked ? 'true' : 'false');
                    applyAvatarStyles();
                    const current = getAdjustment(targetType, targetFile);
                    updatePanelLivePreview(current);
                });
            }
            toggleBatchBtn.addEventListener('click', () => {
                const isCollapsed = batchImportPanel.style.display === 'none';
                batchImportPanel.style.display = isCollapsed ? 'flex' : 'none';
                const icon = toggleBatchBtn.querySelector('i');
                if (icon) {
                    icon.className = isCollapsed ? 'fa-solid fa-chevron-down' : 'fa-solid fa-chevron-right';
                }
            });
            btnApply.addEventListener('click', () => {
                btnApply.classList.add('active');
                btnStore.classList.remove('active');
                applyContent.style.display = 'flex';
                storeContent.style.display = 'none';
                renderActiveFramePanel();
                adjustPreviewVisibility(panel);
            });
            btnStore.addEventListener('click', () => {
                btnStore.classList.add('active');
                btnApply.classList.remove('active');
                storeContent.style.display = 'flex';
                applyContent.style.display = 'none';
                renderCustomFramesManage();
                adjustPreviewVisibility(panel);
            });
            renderActiveFramePanel();
            const frameUrlInput = tabPanel.querySelector('#input-frame-url');
            const frameNameInput = tabPanel.querySelector('#input-frame-name');
            tabPanel.querySelector('#btn-import-frame-url').addEventListener('click', () => {
                const url = frameUrlInput.value.trim();
                let name = frameNameInput.value.trim();
                if (!url) {
                    toastr.warning(__xT("HSDbXHJi-dC2V7pbi1Fjnvt5kdP"));
                    return;
                }
                if (!name)
                    name = `${__xT("NoisNl2c")}${Date.now().toString().slice(-4)}`;
                let customFrames = [];
                try {
                    customFrames = JSON.parse(localStorage.getItem(FRAMES_KEY)) || [];
                }
                catch (e) { }
                customFrames.push({ id: `frame_${Date.now()}`, name, url });
                localStorage.setItem(FRAMES_KEY, JSON.stringify(customFrames));
                toastr.success(`${__xT("y9vvElo3Ir_6Lb")}${name}${__xT("-zokRiM2shJsceDB")}`);
                frameUrlInput.value = '';
                frameNameInput.value = '';
                renderCustomFramesManage();
            });
            const batchUrlsArea = tabPanel.querySelector('#textarea-frame-batch-urls');
            tabPanel.querySelector('#btn-batch-import-urls').addEventListener('click', () => {
                const text = batchUrlsArea.value.trim();
                if (!text) {
                    toastr.warning(__xT("HSDbXHJiFrTDvVLNP1kpnewG7Sx"));
                    return;
                }
                const urls = text.split('\n').map(u => u.trim()).filter(u => u.length > 0);
                if (urls.length === 0)
                    return;
                let customFrames = [];
                try {
                    customFrames = JSON.parse(localStorage.getItem(FRAMES_KEY)) || [];
                }
                catch (e) { }
                urls.forEach((url, i) => {
                    customFrames.push({
                        id: `frame_${Date.now()}_${i}`,
                        name: `${__xT("wNjyxl2c")}${Date.now().toString().slice(-4)}-${i + 1}`,
                        url: url
                    });
                });
                localStorage.setItem(FRAMES_KEY, JSON.stringify(customFrames));
                toastr.success(`${__xT("GVYiE75qNRbuLb")}${urls.length}${__xT("-woDCdnEy4fm5YRb")}`);
                batchUrlsArea.value = '';
                renderCustomFramesManage();
            });
            const fileInput = tabPanel.querySelector('#input-batch-frame-files');
            const selectFilesBtn = tabPanel.querySelector('#btn-batch-select-files');
            selectFilesBtn.addEventListener('click', () => fileInput.click());
            fileInput.addEventListener('change', async (e) => {
                const files = Array.from(e.target.files);
                if (files.length === 0)
                    return;
                let customFrames = [];
                try {
                    customFrames = JSON.parse(localStorage.getItem(FRAMES_KEY)) || [];
                }
                catch (err) { }
                let loadedCount = 0;
                const readFile = (fileObj) => {
                    return new Promise((resolve) => {
                        const reader = new FileReader();
                        reader.onload = () => {
                            customFrames.push({
                                id: `frame_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                                name: fileObj.name.substring(0, fileObj.name.lastIndexOf('.')) || fileObj.name,
                                url: reader.result
                            });
                            loadedCount++;
                            resolve();
                        };
                        reader.readAsDataURL(fileObj);
                    });
                };
                for (const fileObj of files) {
                    await readFile(fileObj);
                }
                localStorage.setItem(FRAMES_KEY, JSON.stringify(customFrames));
                toastr.success(`${__xT("GVYiE75qNRbuLb")}${loadedCount}${__xT("PP2JktEk1FdXAe6GLah7Oa")}`);
                fileInput.value = '';
                renderCustomFramesManage();
            });
        }
        function bindGalleryTab(tabPanel, targetType, targetFile) {
            const urlInput = tabPanel.querySelector('#input-gallery-url');
            const fileInput = tabPanel.querySelector('#input-gallery-file');
            const uploadBtn = tabPanel.querySelector('#btn-upload-gallery-file');
            const clearBtn = tabPanel.querySelector('#btn-clear-gallery-override');
            const btnGalleryGlobal = tabPanel.querySelector('#btn-gallery-subtab-global');
            const btnGalleryChar = tabPanel.querySelector('#btn-gallery-subtab-char');
            if (btnGalleryGlobal && btnGalleryChar) {
                btnGalleryGlobal.addEventListener('click', () => {
                    btnGalleryGlobal.classList.add('active');
                    btnGalleryChar.classList.remove('active');
                    gallerySubtab = 'global';
                    renderGalleryGrid();
                });
                btnGalleryChar.addEventListener('click', () => {
                    btnGalleryChar.classList.add('active');
                    btnGalleryGlobal.classList.remove('active');
                    gallerySubtab = 'char';
                    renderGalleryGrid();
                });
            }
            tabPanel.querySelector('#btn-apply-gallery-url').addEventListener('click', () => {
                const rawInput = urlInput.value.trim();
                if (!rawInput) {
                    toastr.warning(__xT("Cxhm1s9FEqmeFDI90S1"));
                    return;
                }
                const urls = rawInput.split(/[\n,\s]+/).map(u => u.trim()).filter(u => u.length > 0 && (u.startsWith('http://') || u.startsWith('https://') || u.startsWith('data:') || u.startsWith('db://')));
                if (urls.length === 0) {
                    toastr.warning(__xT("gOt5dYnehLC0_ZgJr2Ye874Jkhfw_XX013_WWL1WiWB4vs7bzhxXtVIGi80XdUCkCNq12woFKHIQTVvXrwViQPhUEKTYSxPE5-3MSPo1ZrjbK8yXIv8w7Iy0kakGXp"));
                    return;
                }
                let lastAddedUrl = '';
                let addedCount = 0;
                if (targetType === 'char') {
                    const currentVal = getAdjustment(targetType, targetFile);
                    if (!currentVal.gallery)
                        currentVal.gallery = [];
                    urls.forEach((url, idx) => {
                        if (!currentVal.gallery.some(img => img.url === url)) {
                            currentVal.gallery.push({
                                id: `img_${Date.now()}_${idx}`,
                                name: `${__xT("fAzIQX2c")}${Date.now().toString().slice(-4)}-${idx + 1}`,
                                url
                            });
                            addedCount++;
                        }
                        lastAddedUrl = url;
                    });
                    saveAdjustment(targetType, targetFile, currentVal);
                }
                else {
                    if (gallerySubtab === 'global') {
                        let globalGallery = [];
                        try {
                            globalGallery = JSON.parse(localStorage.getItem('themeManager_globalUserGallery')) || [];
                        }
                        catch (e) { }
                        urls.forEach((url, idx) => {
                            if (!globalGallery.some(img => img.url === url)) {
                                globalGallery.push({
                                    id: `img_${Date.now()}_${idx}`,
                                    name: `${__xT("R9cu6yoegi8OLb")}${Date.now().toString().slice(-4)}-${idx + 1}`,
                                    url
                                });
                                addedCount++;
                            }
                            lastAddedUrl = url;
                        });
                        localStorage.setItem('themeManager_globalUserGallery', JSON.stringify(globalGallery));
                    }
                    else {
                        const currentVal = getAdjustment(targetType, targetFile);
                        if (!currentVal.gallery)
                            currentVal.gallery = [];
                        urls.forEach((url, idx) => {
                            if (!currentVal.gallery.some(img => img.url === url)) {
                                currentVal.gallery.push({
                                    id: `img_${Date.now()}_${idx}`,
                                    name: `${__xT("OwOgwNoegi8OLb")}${Date.now().toString().slice(-4)}-${idx + 1}`,
                                    url
                                });
                                addedCount++;
                            }
                            lastAddedUrl = url;
                        });
                        saveAdjustment(targetType, targetFile, currentVal);
                    }
                }
                urlInput.value = '';
                renderGalleryGrid();
                if (urls.length > 1) {
                    toastr.success(`${__xT("q76PAv8XOzTC9pBsh0p")}${urls.length}${__xT("S2KIB-o9eEi7DE5uVz9FURQluW_")}`);
                }
                else if (urls.length === 1) {
                    toastr.success(__xT("gaRL1LUPCuhZ1rRBiYWzg-HJEfgPwlVV"));
                }
            });
            uploadBtn.addEventListener('click', () => fileInput.click());
            fileInput.addEventListener('change', async (e) => {
                const files = Array.from(e.target.files);
                if (files.length === 0)
                    return;
                const { showLoader, hideLoader } = SillyTavern.getContext ? SillyTavern.getContext() : { showLoader: () => { }, hideLoader: () => { } };
                showLoader();
                try {
                    const timestamp = Date.now();
                    const processTasks = files.map(async (f, idx) => {
                        const id = `img_${timestamp}_${idx}_${Math.random().toString(36).substring(2, 6)}`;
                        const name = f.name.substring(0, f.name.lastIndexOf('.')) || f.name;
                        try {
                            const cleanBlob = await compressImageFile(f, 1920, 0.88);
                            await saveImageBlob(id, name, cleanBlob);
                            galleryBlobUrlCache[id] = URL.createObjectURL(cleanBlob);
                            const url = `db://${id}`;
                            return { id, name, url };
                        }
                        catch (err) {
                            console.error('[Theme Manager DB] Failed to save uploaded image:', f.name, err);
                            return null;
                        }
                    });
                    const results = await Promise.all(processTasks);
                    const newItems = results.filter(item => item !== null);
                    hideLoader();
                    console.log('[Theme Manager Avatar] Local gallery upload finish, newItems:', newItems);
                    if (newItems.length > 0) {
                        if (targetType === 'char') {
                            const currentVal = getAdjustment(targetType, targetFile);
                            if (!currentVal.gallery)
                                currentVal.gallery = [];
                            currentVal.gallery.push(...newItems);
                            saveAdjustment(targetType, targetFile, currentVal);
                        }
                        else {
                            if (gallerySubtab === 'global') {
                                let globalGallery = [];
                                try {
                                    globalGallery = JSON.parse(localStorage.getItem('themeManager_globalUserGallery')) || [];
                                }
                                catch (err) { }
                                globalGallery.push(...newItems);
                                localStorage.setItem('themeManager_globalUserGallery', JSON.stringify(globalGallery));
                            }
                            else {
                                const currentVal = getAdjustment(targetType, targetFile);
                                if (!currentVal.gallery)
                                    currentVal.gallery = [];
                                currentVal.gallery.push(...newItems);
                                saveAdjustment(targetType, targetFile, currentVal);
                            }
                        }
                        urlInput.value = '';
                        fileInput.value = '';
                        renderGalleryGrid();
                        toastr.success(`${__xT("q76PAvNLMjsC9pBsh0p")}${newItems.length}${__xT("PP2X-GqYOtAQQ_4S8v07Oa")}`);
                    }
                    else {
                        toastr.error(__xT("GawgBIv3gd5PFUeWp6xz6CFegspgEENN"));
                    }
                }
                catch (err) {
                    hideLoader();
                    console.error('[Theme Manager DB] Batch upload error:', err);
                    toastr.error(__xT("8pYOtYABXBs1hYkDBkC32Qgp_FU_uXNN"));
                }
            });
            const btnToggleBatchDelete = tabPanel.querySelector('#btn-toggle-gallery-batch-delete');
            const batchToolbar = tabPanel.querySelector('#gallery-batch-toolbar');
            const lblBatchCount = tabPanel.querySelector('#lbl-gallery-batch-count');
            const btnBatchSelectAll = tabPanel.querySelector('#btn-gallery-batch-select-all');
            const btnBatchConfirmDelete = tabPanel.querySelector('#btn-gallery-batch-confirm-delete');
            const btnBatchCancel = tabPanel.querySelector('#btn-gallery-batch-cancel');
            const updateBatchCount = () => {
                if (lblBatchCount)
                    lblBatchCount.textContent = String(selectedGalleryIds.size);
            };
            if (btnToggleBatchDelete) {
                btnToggleBatchDelete.addEventListener('click', () => {
                    isGalleryBatchMode = !isGalleryBatchMode;
                    selectedGalleryIds.clear();
                    if (batchToolbar)
                        batchToolbar.style.display = isGalleryBatchMode ? 'flex' : 'none';
                    btnToggleBatchDelete.style.background = isGalleryBatchMode ? 'rgba(220,53,69,0.5)' : 'rgba(220,53,69,0.2)';
                    updateBatchCount();
                    renderGalleryGrid();
                });
            }
            if (btnBatchSelectAll) {
                btnBatchSelectAll.addEventListener('click', () => {
                    let dataSourceList = [];
                    if (targetType === 'char') {
                        dataSourceList = (getAdjustment(targetType, targetFile).gallery) || [];
                    }
                    else {
                        if (gallerySubtab === 'global') {
                            try {
                                dataSourceList = JSON.parse(localStorage.getItem('themeManager_globalUserGallery')) || [];
                            }
                            catch (e) { }
                        }
                        else {
                            dataSourceList = (getAdjustment(targetType, targetFile).gallery) || [];
                        }
                    }
                    if (selectedGalleryIds.size === dataSourceList.length) {
                        selectedGalleryIds.clear();
                    }
                    else {
                        dataSourceList.forEach(img => selectedGalleryIds.add(img.id));
                    }
                    updateBatchCount();
                    renderGalleryGrid();
                });
            }
            if (btnBatchCancel) {
                btnBatchCancel.addEventListener('click', () => {
                    isGalleryBatchMode = false;
                    selectedGalleryIds.clear();
                    if (batchToolbar)
                        batchToolbar.style.display = 'none';
                    if (btnToggleBatchDelete)
                        btnToggleBatchDelete.style.background = 'rgba(220,53,69,0.2)';
                    renderGalleryGrid();
                });
            }
            if (btnBatchConfirmDelete) {
                btnBatchConfirmDelete.addEventListener('click', async () => {
                    if (selectedGalleryIds.size === 0) {
                        toastr.warning(__xT("1MUuS6yWPNaDWv3tdov_z-BC71ipjQHTdlBenWks"));
                        return;
                    }
                    if (!confirm(`${__xT("Po0IrF1HHOr_B8hHU-GlwVZDDuWrOa")}${selectedGalleryIds.size}${__xT("-woky56HTPADtRVb")}`))
                        return;
                    const idsToDelete = Array.from(selectedGalleryIds);
                    let dataSourceList = [];
                    if (targetType === 'char') {
                        dataSourceList = (getAdjustment(targetType, targetFile).gallery) || [];
                    }
                    else {
                        if (gallerySubtab === 'global') {
                            try {
                                dataSourceList = JSON.parse(localStorage.getItem('themeManager_globalUserGallery')) || [];
                            }
                            catch (e) { }
                        }
                        else {
                            dataSourceList = (getAdjustment(targetType, targetFile).gallery) || [];
                        }
                    }
                    const itemsToDelete = dataSourceList.filter(img => idsToDelete.includes(img.id));
                    for (const itemData of itemsToDelete) {
                        if (itemData.url && itemData.url.startsWith('db://')) {
                            const id = itemData.url.substring(5);
                            try {
                                await deleteImageBlob(id);
                            }
                            catch (err) { }
                            releaseBlob(id);
                        }
                    }
                    const remainingList = dataSourceList.filter(img => !idsToDelete.includes(img.id));
                    let activeWasDeleted = false;
                    if (targetType === 'char') {
                        const currentVal = getAdjustment(targetType, targetFile);
                        currentVal.gallery = remainingList;
                        if (itemsToDelete.some(img => img.url === currentVal.overrideUrl)) {
                            currentVal.overrideUrl = '';
                            activeWasDeleted = true;
                        }
                        saveAdjustment(targetType, targetFile, currentVal);
                    }
                    else {
                        if (gallerySubtab === 'global') {
                            localStorage.setItem('themeManager_globalUserGallery', JSON.stringify(remainingList));
                            const currentVal = getAdjustment(targetType, targetFile);
                            if (itemsToDelete.some(img => img.url === currentVal.overrideUrl)) {
                                currentVal.overrideUrl = '';
                                saveAdjustment(targetType, targetFile, currentVal);
                                activeWasDeleted = true;
                            }
                        }
                        else {
                            const currentVal = getAdjustment(targetType, targetFile);
                            currentVal.gallery = remainingList;
                            if (itemsToDelete.some(img => img.url === currentVal.overrideUrl)) {
                                currentVal.overrideUrl = '';
                                activeWasDeleted = true;
                            }
                            saveAdjustment(targetType, targetFile, currentVal);
                        }
                    }
                    const deleteCount = selectedGalleryIds.size;
                    isGalleryBatchMode = false;
                    selectedGalleryIds.clear();
                    if (batchToolbar)
                        batchToolbar.style.display = 'none';
                    if (btnToggleBatchDelete)
                        btnToggleBatchDelete.style.background = 'rgba(220,53,69,0.2)';
                    if (activeWasDeleted) {
                        urlInput.value = '';
                        updatePanelLivePreview(getAdjustment(targetType, targetFile));
                    }
                    renderGalleryGrid();
                    toastr.success(`${__xT("CXKB9JOh6Ex7zI0UzdsSgW")}${deleteCount}${__xT("lL8t6MAPaECXYp")}`);
                });
            }
            clearBtn.addEventListener('click', () => {
                applyOverride('');
                urlInput.value = '';
                toastr.info(__xT("jzs3IaMO3PZksFjtfqBhH_2rOL9KQReCC6b"));
            });
            renderGalleryGrid();
        }
        function bindThemeBindingTab(tabPanel, targetFile) {
            const searchInput = tabPanel.querySelector('#bind-search-input');
            const listContainer = tabPanel.querySelector('#bind-themes-list');
            const saveBtn = tabPanel.querySelector('#btn-save-theme-binding');
            const chkApplyOnBind = tabPanel.querySelector('#chk-apply-on-bind');
            const APPLY_ON_BIND_KEY = 'themeManager_applyThemeOnBind';
            if (chkApplyOnBind) {
                const applyOnBind = localStorage.getItem(APPLY_ON_BIND_KEY) !== 'false';
                chkApplyOnBind.checked = applyOnBind;
                chkApplyOnBind.addEventListener('change', (e) => {
                    localStorage.setItem(APPLY_ON_BIND_KEY, e.target.checked ? 'true' : 'false');
                });
            }
            let bindings = {};
            try {
                bindings = JSON.parse(localStorage.getItem(BINDINGS_KEY)) || {};
            }
            catch (e) { }
            let selectedValue = bindings[targetFile] || '';
            const stThemesSelect = document.querySelector('#themes');
            const allThemes = [];
            if (stThemesSelect) {
                Array.from(stThemesSelect.options).forEach(opt => {
                    if (opt.value) {
                        allThemes.push({ value: opt.value, display: opt.textContent });
                    }
                });
            }
            let tags = [];
            try {
                tags = JSON.parse(localStorage.getItem(TAGS_KEY)) || [];
            }
            catch (e) { }
            const buildThemeGroups = () => {
                const groups = [];
                const byName = new Map(allThemes.map(t => [t.value, t]));
                tags.forEach(t => {
                    if (t.themes && t.themes.length > 0) {
                        const matchedThemes = Array.from(new Set(t.themes), name => byName.get(name)).filter(Boolean);
                        if (matchedThemes.length > 0) {
                            groups.push({
                                id: `group_tag_${t.id}`,
                                name: 'tags',
                                displayName: `${__xT("s2hOGtYMry-ywtx2")}${t.name}`,
                                items: matchedThemes.map(th => ({
                                    value: th.value,
                                    display: th.display,
                                    searchText: `${th.display} ${t.name}`.toLowerCase()
                                }))
                            });
                        }
                    }
                });
                const allTaggedThemeNames = new Set();
                tags.forEach(t => {
                    if (t.themes)
                        t.themes.forEach(name => {
                            if (name)
                                allTaggedThemeNames.add(name);
                        });
                });
                const uncategorizedThemes = allThemes.filter(th => !allTaggedThemeNames.has(th.value));
                if (uncategorizedThemes.length > 0) {
                    groups.push({
                        id: 'group_uncategorized',
                        name: 'folder-open',
                        displayName: __xT("o3NLAvtULec77qZEmKW"),
                        items: uncategorizedThemes.map(th => ({
                            value: th.value,
                            display: th.display,
                            searchText: th.display.toLowerCase()
                        }))
                    });
                }
                return groups;
            };
            const themeGroups = buildThemeGroups();
            const collapsedStates = {};
            themeGroups.forEach(g => {
                const hasActive = g.items.some(item => item.value === selectedValue);
                collapsedStates[g.id] = !hasActive;
            });
            const renderList = (filterQuery = '') => {
                listContainer.innerHTML = '';
                const noneItem = document.createElement('div');
                noneItem.className = `theme-row-item${selectedValue === '' ? ' active' : ''}`;
                noneItem.style.marginBottom = '6px';
                noneItem.style.background = 'rgba(255,255,255,0.03)';
                noneItem.innerHTML = __xT("lJnXRIgwaEnd1-SNOzKclHhNzYnIas7mGoEM_F7v2jFaMuaL4YqIzfATQnjeP12-p42aOdW1b9WRtIMGsIhrDn8yd7BUfjGFbn9LoamZ2bqdAnyA6fylA144bmzF93sF8UcJvIs8Gug8PA5P9Ace3hJB-jnNv6eN28iY_nfn7loa42cA7w5U1oRa");
                noneItem.addEventListener('click', () => {
                    selectedValue = '';
                    listContainer.querySelectorAll('.theme-row-item').forEach(el => el.classList.remove('active'));
                    noneItem.classList.add('active');
                });
                listContainer.appendChild(noneItem);
                let groupRendered = 0;
                themeGroups.forEach(g => {
                    let filteredItems = g.items;
                    if (filterQuery) {
                        filteredItems = g.items.filter(item => item.searchText.includes(filterQuery));
                    }
                    if (filteredItems.length === 0)
                        return;
                    groupRendered++;
                    const header = document.createElement('div');
                    header.className = 'theme-group-header';
                    const isCollapsed = filterQuery ? false : collapsedStates[g.id];
                    const chevronIcon = isCollapsed ? 'fa-chevron-right' : 'fa-chevron-down';
                    let groupIconClass = 'fa-folder';
                    if (g.name === 'tags')
                        groupIconClass = 'fa-tags';
                    else if (g.name === 'folder-open')
                        groupIconClass = 'fa-folder-open';
                    header.innerHTML = `
                        <span>
                            <i class="fa-solid ${chevronIcon}" style="margin-right:6px; font-size:10px;"></i>
                            <i class="fa-solid ${groupIconClass}" style="margin-right:6px;"></i>
                            ${escapeHtml(g.displayName)}
                        </span>
                        <span style="font-size:11px; opacity:0.6;">(${filteredItems.length})</span>
                    `;
                    const content = document.createElement('div');
                    content.className = 'theme-group-content';
                    content.style.display = isCollapsed ? 'none' : 'flex';
                    function fillGroup() {
                        if (content.childElementCount)
                            return;
                        filteredItems.forEach(item => {
                            const row = document.createElement('div');
                            row.className = `theme-row-item${selectedValue === item.value ? ' active' : ''}`;
                            row.textContent = item.display;
                            row.title = item.display;
                            row.addEventListener('click', () => {
                                selectedValue = item.value;
                                listContainer.querySelectorAll('.theme-row-item').forEach(el => el.classList.remove('active'));
                                row.classList.add('active');
                                noneItem.classList.remove('active');
                            });
                            content.appendChild(row);
                        });
                    }
                    if (!isCollapsed)
                        fillGroup();
                    header.addEventListener('click', () => {
                        if (filterQuery)
                            return;
                        collapsedStates[g.id] = !collapsedStates[g.id];
                        if (!collapsedStates[g.id])
                            fillGroup();
                        content.style.display = collapsedStates[g.id] ? 'none' : 'flex';
                        const icon = header.querySelector('.fa-chevron-right, .fa-chevron-down');
                        if (icon) {
                            icon.className = collapsedStates[g.id] ? 'fa-solid fa-chevron-right' : 'fa-solid fa-chevron-down';
                        }
                    });
                    listContainer.appendChild(header);
                    listContainer.appendChild(content);
                });
                if (groupRendered === 0) {
                    const emptyMsg = document.createElement('div');
                    emptyMsg.style = 'text-align:center; font-size:11px; opacity:0.5; padding:20px;';
                    emptyMsg.textContent = __xT("z4EX_q-zsHC3BYrn8nitK9Iwjlz8kW");
                    listContainer.appendChild(emptyMsg);
                }
            };
            searchInput.addEventListener('input', (e) => {
                renderList(e.target.value.trim().toLowerCase());
            });
            saveBtn.addEventListener('click', () => {
                if (selectedValue && !Array.from(stThemesSelect?.options || []).some(opt => opt.value === selectedValue)) {
                    return toastr.warning(__xT("kvDWuX9Oo8-R7bC6qcTa38WE_f-gSPUS6nm-6BdSEOxbPh82"));
                }
                try {
                    const updated = JSON.parse(localStorage.getItem(BINDINGS_KEY)) || {};
                    if (typeof updated !== 'object' || Array.isArray(updated))
                        throw new Error(__xT("0CoiObLlIFC"));
                    if (selectedValue)
                        updated[targetFile] = selectedValue;
                    else
                        delete updated[targetFile];
                    localStorage.setItem(BINDINGS_KEY, JSON.stringify(updated));
                }
                catch {
                    return toastr.error(__xT("Q9IGuxgTAYjtEr2809MfylVSr4_PdfJ5Vz7Wf0WhCjb"));
                }
                if (selectedValue)
                    toastr.success(__xT("CXy1iJD5UCk2QQUcXM4SgW") + selectedValue, '', { escapeHtml: true });
                else
                    toastr.info(__xT("MUsN1M5g1OHIAIyXSuBQmQTnMaFOyXNN"));
                const applyImmediately = chkApplyOnBind ? chkApplyOnBind.checked : true;
                if (applyImmediately && selectedValue && window.themeManager && typeof window.themeManager.applyBoundThemeForCharacter === 'function') {
                    window.themeManager.applyBoundThemeForCharacter(targetFile);
                }
            });
            renderList();
        }
    }
    function cleanUnusedGalleryObjectURLs() {
        const keep = new Set();
        for (const entry of Object.values(getAdjustments())) {
            if (entry?.overrideUrl?.startsWith('db://'))
                keep.add(entry.overrideUrl.slice(5));
        }
        for (const id of [...Object.keys(galleryBlobUrlCache), ...pendingBlobs.keys()]) {
            if (!helperEnabled || !keep.has(id))
                releaseBlob(id);
        }
        imageDecodeCache.clear();
    }
    function closePanel() {
        flushAdjustment?.();
        flushAdjustment = null;
        panelEvents?.abort();
        galleryObserver?.disconnect();
        galleryObserver = null;
        const existing = document.getElementById('avatar-adv-panel');
        if (existing) {
            existing.close();
            existing.remove();
        }
        if (cropperInstance) {
            try {
                cropperInstance.destroy();
            }
            catch (e) { }
            cropperInstance = null;
        }
        cleanUnusedGalleryObjectURLs();
    }
    function bindDrag(panel) {
        const header = panel.querySelector('#avatar-adv-header');
        let isDragging = false;
        let startX, startY;
        let panelX, panelY;
        let rafId = null;
        let latestClientX = 0;
        let latestClientY = 0;
        const startDrag = (clientX, clientY) => {
            isDragging = true;
            startX = clientX;
            startY = clientY;
            const rect = panel.getBoundingClientRect();
            panel.style.transform = 'none';
            panel.style.left = `${rect.left}px`;
            panel.style.top = `${rect.top}px`;
            panelX = rect.left;
            panelY = rect.top;
            latestClientX = clientX;
            latestClientY = clientY;
        };
        const updatePosition = () => {
            if (!isDragging)
                return;
            const dx = latestClientX - startX;
            const dy = latestClientY - startY;
            let nextLeft = panelX + dx;
            let nextTop = Math.max(0, panelY + dy);
            panel.style.left = `${nextLeft}px`;
            panel.style.top = `${nextTop}px`;
            rafId = null;
        };
        const moveDrag = (clientX, clientY) => {
            if (!isDragging)
                return;
            latestClientX = clientX;
            latestClientY = clientY;
            if (!rafId) {
                rafId = requestAnimationFrame(updatePosition);
            }
        };
        const endDrag = () => {
            if (isDragging) {
                isDragging = false;
                if (rafId) {
                    cancelAnimationFrame(rafId);
                    rafId = null;
                }
                savePanelGeometry(panel);
            }
        };
        header.addEventListener('mousedown', (e) => {
            if (e.target.closest('.avatar-adv-close-btn') || e.target.closest('.avatar-adv-toggle-preview-btn') || e.target.closest('.avatar-adv-major-tab-btn'))
                return;
            startDrag(e.clientX, e.clientY);
            document.addEventListener('mousemove', onMouseMove, { signal: panelEvents.signal });
            document.addEventListener('mouseup', onMouseUp, { signal: panelEvents.signal });
        });
        function onMouseMove(e) {
            moveDrag(e.clientX, e.clientY);
        }
        function onMouseUp() {
            endDrag();
            document.removeEventListener('mousemove', onMouseMove);
            document.removeEventListener('mouseup', onMouseUp);
        }
        header.addEventListener('touchstart', (e) => {
            if (e.target.closest('.avatar-adv-close-btn') || e.target.closest('.avatar-adv-toggle-preview-btn') || e.target.closest('.avatar-adv-major-tab-btn'))
                return;
            const touch = e.touches[0];
            startDrag(touch.clientX, touch.clientY);
            e.preventDefault();
        }, { passive: false });
        header.addEventListener('touchmove', (e) => {
            if (!isDragging)
                return;
            const touch = e.touches[0];
            moveDrag(touch.clientX, touch.clientY);
            e.preventDefault();
        }, { passive: false });
        header.addEventListener('touchend', endDrag, { passive: true });
        header.addEventListener('touchcancel', endDrag, { passive: true });
        const dragStrip = panel.querySelector('#avatar-adv-drag-strip');
        if (dragStrip) {
            dragStrip.addEventListener('mousedown', (e) => {
                startDrag(e.clientX, e.clientY);
                document.addEventListener('mousemove', onMouseMove, { signal: panelEvents.signal });
                document.addEventListener('mouseup', onMouseUp, { signal: panelEvents.signal });
            });
            dragStrip.addEventListener('touchstart', (e) => {
                const touch = e.touches[0];
                startDrag(touch.clientX, touch.clientY);
                e.preventDefault();
            }, { passive: false });
            dragStrip.addEventListener('touchmove', (e) => {
                if (!isDragging)
                    return;
                const touch = e.touches[0];
                moveDrag(touch.clientX, touch.clientY);
                e.preventDefault();
            }, { passive: false });
            dragStrip.addEventListener('touchend', endDrag, { passive: true });
            dragStrip.addEventListener('touchcancel', endDrag, { passive: true });
        }
    }
    function bindResize(panel) {
        const resizer = panel.querySelector('.avatar-adv-resizer');
        let isResizing = false;
        let startWidth, startHeight;
        let startX, startY;
        let rafId = null;
        let latestClientX = 0;
        let latestClientY = 0;
        const startResize = (clientX, clientY) => {
            isResizing = true;
            startX = clientX;
            startY = clientY;
            startWidth = panel.offsetWidth;
            startHeight = panel.offsetHeight;
            const rect = panel.getBoundingClientRect();
            panel.style.transform = 'none';
            panel.style.left = `${rect.left}px`;
            panel.style.top = `${rect.top}px`;
            latestClientX = clientX;
            latestClientY = clientY;
        };
        const updateSize = () => {
            if (!isResizing)
                return;
            const dw = latestClientX - startX;
            const dh = latestClientY - startY;
            const minW = Math.min(320, window.innerWidth - 20);
            const minH = Math.min(350, window.innerHeight - 20);
            const maxW = window.innerWidth - panel.offsetLeft - 10;
            const maxH = window.innerHeight - panel.offsetTop - 10;
            const finalMaxW = Math.max(minW, maxW);
            const finalMaxH = Math.max(minH, maxH);
            panel.style.width = `${Math.max(minW, Math.min(finalMaxW, startWidth + dw))}px`;
            panel.style.height = `${Math.max(minH, Math.min(finalMaxH, startHeight + dh))}px`;
            rafId = null;
        };
        const moveResize = (clientX, clientY) => {
            if (!isResizing)
                return;
            latestClientX = clientX;
            latestClientY = clientY;
            if (!rafId) {
                rafId = requestAnimationFrame(updateSize);
            }
        };
        const endResize = () => {
            if (isResizing) {
                isResizing = false;
                if (rafId) {
                    cancelAnimationFrame(rafId);
                    rafId = null;
                }
                savePanelGeometry(panel);
            }
        };
        resizer.addEventListener('mousedown', (e) => {
            startResize(e.clientX, e.clientY);
            document.addEventListener('mousemove', onMouseMove, { signal: panelEvents.signal });
            document.addEventListener('mouseup', onMouseUp, { signal: panelEvents.signal });
            e.preventDefault();
        });
        function onMouseMove(e) {
            moveResize(e.clientX, e.clientY);
        }
        function onMouseUp() {
            endResize();
            document.removeEventListener('mousemove', onMouseMove);
            document.removeEventListener('mouseup', onMouseUp);
        }
        resizer.addEventListener('touchstart', (e) => {
            const touch = e.touches[0];
            startResize(touch.clientX, touch.clientY);
            e.preventDefault();
        }, { passive: false });
        resizer.addEventListener('touchmove', (e) => {
            if (!isResizing)
                return;
            const touch = e.touches[0];
            moveResize(touch.clientX, touch.clientY);
            e.preventDefault();
        }, { passive: false });
        resizer.addEventListener('touchend', endResize, { passive: true });
        resizer.addEventListener('touchcancel', endResize, { passive: true });
    }
    function bindTabs(panel) {
        const tabs = panel.querySelectorAll('.avatar-adv-tab-btn[data-tab]');
        const contents = panel.querySelectorAll('.avatar-adv-tab-content');
        tabs.forEach(tab => {
            tab.addEventListener('click', () => {
                const targetTab = tab.dataset.tab;
                localStorage.setItem('themeManager_lastActiveTab', targetTab);
                tabs.forEach(t => t.classList.toggle('active', t === tab));
                contents.forEach(c => c.classList.toggle('active', c.id === `tab-${targetTab}`));
                adjustPreviewVisibility(panel);
                if (targetTab !== 'adjust' && cropperInstance) {
                    try {
                        cropperInstance.destroy();
                    }
                    catch (e) { }
                    cropperInstance = null;
                    panel.querySelector('#crop-section').style.display = 'none';
                    panel.querySelector('.avatar-adv-control-group').style.display = 'flex';
                    panel.querySelector('#btn-start-crop').style.display = 'inline-flex';
                }
            });
        });
    }
    function escapeHtml(str) {
        if (!str)
            return '';
        const div = document.createElement('div');
        div.appendChild(document.createTextNode(str));
        return div.innerHTML;
    }
    function registerWandButtons() {
        if (localStorage.getItem('themeManager_enableAvatarHelper') === 'false')
            return;
        const actions = document.querySelector('#avatar_controls .form_create_bottom_buttons_block');
        if (actions && !actions.querySelector('#tm-character-bind')) {
            const bind = document.createElement('button');
            bind.type = 'button';
            bind.id = 'tm-character-bind';
            bind.className = 'menu_button';
            bind.title = __xT("JYGZwclBVVQunkG1");
            bind.setAttribute('aria-label', bind.title);
            bind.innerHTML = '<i class="fa-solid fa-palette"></i>';
            bind.addEventListener('click', () => {
                const ctx = window.SillyTavern?.getContext?.();
                const file = ctx?.characters?.[ctx.characterId]?.avatar;
                if (!file || ctx.groupId)
                    return toastr.info(__xT("_mPUwi01Ax52BvjrHII4lxJrwpoBB8bYC6b"));
                openPanel('char', file, '/characters/' + encodeURIComponent(file), 'bind');
            });
            actions.append(bind);
        }
        const charWandMenu = document.getElementById('extensionsMenu');
        if (charWandMenu) {
            if (!document.getElementById('theme-manager-char-avatar-wand-btn')) {
                const btn = document.createElement('div');
                btn.id = 'theme-manager-char-avatar-wand-btn';
                btn.className = 'list-group-item flex-container flexGap5 clickable';
                btn.title = __xT("edw9uJLyY1p");
                btn.innerHTML = __xT("yKMtLdESOJ2PuSb3wcE3r8zP-JXcMddlZ6i2KazzuqnqKHz80iZKEuugBIX2LcuNI8zs87nZKUkMMKFV2o33iDA7BXS4fNi2t6APYmsDqZWxhHWZ_3CdEFZKGkMEdSd4uvPZUwdaPg_wRWANJd3mjPkBFoASX3mmPV85ZUzuyO3T0lwSxJYwm6W1-g5fi5oaOMTq4CMR_b3sXfvIlNe2_jN27zXfbG5XbRwlKO0LA81FW5kj7vmwG1MmN_11nAc1iMR8BVBYXTudqax8StjtNo7Aqnu4lZ1Og1ItiA0SQzNx4euxXzVLRHVehrNI4jJZv-cgXK8hBP9D7Z3BPgbG0mQeUpwOWRQft4mdHoLyOcKvkSxeKLvujuNzMXZDz5cfPw0pFMSk");
                btn.addEventListener('click', (e) => {
                    e.preventDefault();
                    $('#extensionsMenu').hide();
                    const context = typeof SillyTavern !== 'undefined' && SillyTavern.getContext ? SillyTavern.getContext() : null;
                    if (context && context.characters && context.characterId !== undefined) {
                        const charObj = context.characters[context.characterId];
                        if (charObj && charObj.avatar) {
                            const file = charObj.avatar;
                            const charImg = document.querySelector('#avatar_div img, #right-nav-panel .character_select.selected img, .avatar img');
                            const src = charImg ? charImg.src : `/characters/${file}`;
                            openPanel('char', file, src);
                            return;
                        }
                    }
                    toastr.warning(__xT("vTyqjZgtdNcbFlXNgIX4lQNQwGVBB8bYC6b"));
                });
                charWandMenu.appendChild(btn);
            }
        }
        const userWandMenu = document.getElementById('userExtensionsMenu');
        if (userWandMenu) {
            if (!document.getElementById('theme-manager-user-avatar-wand-btn')) {
                const btn = document.createElement('div');
                btn.id = 'theme-manager-user-avatar-wand-btn';
                btn.className = 'list-group-item flex-container flexGap5 clickable';
                btn.title = __xT("edw9uJLyY1p");
                btn.innerHTML = __xT("yKMtLdESOJ2PuSb3wcE3r8zP-JXcMddlZ6i2KazzuqnqKHz80iZKEuugBIX2LcuNI8zs87nZKUkMMKFV2o33iDA7BXS4fNi2t6APYmsDqZWxhHWZ_3CdEFZKGkMEdSd4uvPZUwdaPg_wRWANJd3mjPkBFoASX3mmPV85ZUzuyO3T0lwSxJYwm6W1-g5fi5oaOMTq4CMR_b3sXfvIlNe2_jN27zXfbG5XbRwlKO0LA81FW5kj7vmwG1MmN_11nAc1iMR8BVBYXTudqax8StjtNo7Aqnu4lZ1Og1ItiA0SQzNx4euxXzVLRHVehrNI4jJZv-cgXK8hBP9D7Z3BPgbG0mQeUpwOWRQft4mdHoLyOcKvkSxeKLvujuNzMXZDz5cfPw0pFMSk");
                btn.addEventListener('click', (e) => {
                    e.preventDefault();
                    $('#userExtensionsMenu').hide();
                    const info = getActiveAvatarInfo('user');
                    if (info.file) {
                        openPanel('user', info.file, info.src);
                    }
                    else {
                        toastr.warning(__xT("cEBhTi-MJ3e35UfET0Ipy2mXNoNVm2icyVkl9Qo9zwsb3A0RGPX4qb"));
                    }
                });
                userWandMenu.appendChild(btn);
            }
        }
    }
    function setupInteractionListeners(signal) {
        let pressTimer = null;
        let startX = 0, startY = 0;
        let lastClickTime = 0;
        let lastClickElement = null;
        let lastTouchTime = 0;
        let lastTouchElement = null;
        function handleAvatarTrigger(target, e) {
            const info = identifyAvatar(target);
            if (info.file) {
                if (e && typeof e.preventDefault === 'function') {
                    try {
                        e.preventDefault();
                        e.stopPropagation();
                    }
                    catch (err) { }
                }
                openPanel(info.type, info.file, info.src);
            }
        }
        const cancelPress = () => {
            if (pressTimer !== null) {
                clearTimeout(pressTimer);
                pressTimer = null;
            }
        };
        function beginPress(target, point) {
            cancelPress();
            startX = point.clientX;
            startY = point.clientY;
            pressTimer = setTimeout(() => {
                pressTimer = null;
                if (helperEnabled && !document.hidden && target.isConnected)
                    handleAvatarTrigger(target);
            }, 600);
        }
        function checkPress(point) {
            if (pressTimer === null)
                return;
            if (!point || (point.clientX - startX) ** 2 + (point.clientY - startY) ** 2 > 100)
                cancelGesture();
        }
        function cancelGesture() {
            cancelPress();
            lastClickElement = lastTouchElement = null;
        }
        window.addEventListener('blur', cancelGesture, { signal });
        document.addEventListener('visibilitychange', cancelGesture, { signal });
        signal.addEventListener('abort', cancelPress, { once: true });
        document.body.addEventListener('mousedown', (e) => {
            if (!helperEnabled || e.target.closest('.mes_text, .mes_reasoning'))
                return;
            const avatarTargetSelector = '.mesAvatarWrapper, .avatar, .avatarimg, #avatar_div, .user_avatar, .mes_avatar, .mes-avatar, [class*="avatar"], [class*="Avatar"]';
            const target = e.target.closest(avatarTargetSelector);
            if (!target || !target.closest('#chat'))
                return;
            const triggerMethod = avatarTriggerMethod;
            const now = Date.now();
            if (triggerMethod !== 'longpress') {
                if (now - lastClickTime < 450 && lastClickElement === target) {
                    lastClickTime = 0;
                    lastClickElement = null;
                    cancelPress();
                    handleAvatarTrigger(target, e);
                    return;
                }
            }
            lastClickTime = now;
            lastClickElement = target;
            if (triggerMethod !== 'dblclick')
                beginPress(target, e);
        }, { capture: true, signal });
        document.body.addEventListener('mousemove', checkPress, { capture: true, passive: true, signal });
        document.body.addEventListener('mouseup', cancelPress, { capture: true, signal });
        document.body.addEventListener('mouseleave', cancelPress, { capture: true, signal });
        document.body.addEventListener('touchstart', (e) => {
            if (e.touches.length !== 1)
                return cancelGesture();
            if (!helperEnabled || e.target.closest('.mes_text, .mes_reasoning'))
                return;
            const avatarTargetSelector = '.mesAvatarWrapper, .avatar, .avatarimg, #avatar_div, .user_avatar, .mes_avatar, .mes-avatar, [class*="avatar"], [class*="Avatar"]';
            const target = e.target.closest(avatarTargetSelector);
            if (!target || !target.closest('#chat'))
                return;
            const triggerMethod = avatarTriggerMethod;
            const touch = e.touches[0];
            const now = Date.now();
            if (triggerMethod !== 'longpress') {
                if (now - lastTouchTime < 450 && lastTouchElement === target) {
                    lastTouchTime = 0;
                    lastTouchElement = null;
                    cancelPress();
                    handleAvatarTrigger(target, e);
                    return;
                }
            }
            lastTouchTime = now;
            lastTouchElement = target;
            if (triggerMethod !== 'dblclick')
                beginPress(target, touch);
        }, { signal, capture: true, passive: false });
        document.body.addEventListener('touchmove', (e) => {
            if (pressTimer !== null)
                checkPress(e.touches[0]);
        }, { signal, capture: true, passive: true });
        document.body.addEventListener('touchend', cancelPress, { signal, capture: true, passive: true });
        document.body.addEventListener('touchcancel', cancelGesture, { signal, capture: true, passive: true });
        document.body.addEventListener('click', (e) => {
            if (!helperEnabled || e.target.closest('.mes_text, .mes_reasoning'))
                return;
            if (!isZoomDisabled)
                return;
            const avatarTargetSelector = '.mesAvatarWrapper, .avatar, .avatarimg, #avatar_div, .user_avatar, .mes_avatar, .mes-avatar, [class*="avatar"], [class*="Avatar"]';
            const target = e.target.closest(avatarTargetSelector);
            if (target && target.closest('#chat')) {
                e.preventDefault();
                e.stopPropagation();
            }
        }, { capture: true, signal });
    }
    let helperEnabled = false;
    let helperEvents, chatObserver, lastCharacter, chatFrame, dbReady;
    const pendingMessages = new Set();
    function updateMessage(id) {
        if (!helperEnabled || !['number', 'string'].includes(typeof id))
            return;
        const message = document.querySelector('#chat .mes[mesid="' + CSS.escape(String(id)) + '"]');
        if (message) {
            pendingMessages.delete(message);
            tagMessageElementsWithCharName(message);
        }
    }
    function observeChat() {
        const chat = document.getElementById('chat');
        if (!chat || chatObserver)
            return;
        chatObserver = new MutationObserver(records => {
            for (const mutation of records) {
                const node = mutation.target;
                if (node.closest('.mes_text, .mes_reasoning, .mes_buttons, .extraMesButtons'))
                    continue;
                if (mutation.type === 'attributes') {
                    if (node.matches('.mes'))
                        pendingMessages.add(node);
                    else if (node.matches(avatarSelector) && appliedAvatars.get(node)?.applied !== node.src)
                        pendingMessages.add(node.closest('.mes'));
                    continue;
                }
                for (const el of mutation.addedNodes) {
                    if (el.nodeType !== 1)
                        continue;
                    if (el.matches('.mes'))
                        pendingMessages.add(el);
                    else if (node === chat)
                        el.querySelectorAll('.mes').forEach(m => pendingMessages.add(m));
                    else if (el.matches(avatarSelector) || el.querySelector(avatarSelector))
                        pendingMessages.add(node.closest('.mes'));
                }
            }
            if (pendingMessages.size && !chatFrame) {
                chatFrame = requestAnimationFrame(() => {
                    chatFrame = null;
                    for (const message of pendingMessages) {
                        if (message?.isConnected)
                            tagMessageElementsWithCharName(message);
                    }
                    pendingMessages.clear();
                });
            }
        });
        chatObserver.observe(chat, { childList: true, subtree: true, attributes: true, attributeFilter: ['ch_name', 'src', 'is_user'] });
    }
    function onContextChange() {
        if (!helperEnabled)
            return;
        const name = getActiveCharacterName();
        if (name !== lastCharacter) {
            if (document.getElementById('avatar-adv-panel'))
                closePanel();
            lastCharacter = name;
            updateActiveCharacterAttr();
            refreshAvatar('user');
            cleanUnusedGalleryObjectURLs();
        }
        registerWandButtons();
        observeChat();
    }
    async function setHelper(enabled) {
        if (enabled === helperEnabled)
            return;
        helperEnabled = enabled;
        if (!enabled) {
            helperEvents?.abort();
            chatObserver?.disconnect();
            chatObserver = null;
            pendingMessages.clear();
            cancelAnimationFrame(chatFrame);
            chatFrame = null;
            closePanel();
            document.querySelectorAll('#chat img[data-tm-applied]').forEach(restoreAvatar);
            for (const id of ['tm-character-bind', 'avatar-adv-dynamic-style', 'avatar-adv-base-css', 'theme-manager-char-avatar-wand-btn', 'theme-manager-user-avatar-wand-btn']) {
                document.getElementById(id)?.remove();
            }
            document.body.classList.remove('tm-avatar-hd-rendering');
            document.body.removeAttribute('data-active-char');
            return;
        }
        helperEvents = new AbortController();
        const { signal } = helperEvents;
        initStyles();
        registerWandButtons();
        document.body.classList.toggle('tm-avatar-hd-rendering', isHdEnabled);
        setupInteractionListeners(signal);
        document.addEventListener('click', e => {
            if (e.target.closest('#rightNavDrawerIcon, #avatar-and-name-block, #persona_controls, .persona_item')) {
                requestAnimationFrame(() => { if (!signal.aborted)
                    registerWandButtons(); });
            }
        }, { signal });
        dbReady ??= initDB().then(migrateBase64Gallery).catch(err => {
            console.warn(__xT("ylYpemANI-jKg1TKtKOplsNbVWg3n5MAk9FxmXpwrxVkmx3m8IhfVQhDhW1wtIhZ0Sg4nGEBtAfiqY1V3vrI8W"), err);
        });
        await dbReady;
        if (signal.aborted)
            return;
        lastCharacter = getActiveCharacterName();
        updateActiveCharacterAttr();
        applyAvatarStyles();
        observeChat();
        tagAllMessages();
    }
    const { eventSource, eventTypes } = window.SillyTavern?.getContext?.() || {};
    const subscriptions = new Map();
    const listening = new Set();
    for (const name of ['CHARACTER_MESSAGE_RENDERED', 'USER_MESSAGE_RENDERED', 'MESSAGE_UPDATED']) {
        if (eventTypes?.[name])
            subscriptions.set(eventTypes[name], updateMessage);
    }
    if (eventTypes?.CHAT_CHANGED)
        subscriptions.set(eventTypes.CHAT_CHANGED, onContextChange);
    function toggleHelper(enabled) {
        const off = eventSource?.off || eventSource?.removeListener;
        for (const [type, fn] of subscriptions) {
            if (enabled && !listening.has(type) && eventSource?.on) {
                eventSource.on(type, fn);
                listening.add(type);
            }
            else if (!enabled && off && listening.delete(type)) {
                off.call(eventSource, type, fn);
            }
        }
        void setHelper(enabled);
    }
    document.addEventListener('themeManager:enableAvatarHelperChanged', e => toggleHelper(Boolean(e.detail)));
    window.addEventListener('pagehide', e => {
        flushAdjustment?.();
        if (!e.persisted)
            toggleHelper(false);
    });
    toggleHelper(localStorage.getItem('themeManager_enableAvatarHelper') !== 'false');
    window.ThemeManagerAvatarAdjuster = {
        open: openPanel,
        close: closePanel,
        refresh: applyAvatarStyles
    };
    console.log(__xT("r6-7iXrJ76gQ9CoO7SPDmmZW9ycnJ6srd8f_W_41zxK6Ki8X-jdnYncZ1e77oKVpDcT6HTYuV-VDTAAFLwApuaevUnwl25sf3nMJFOWR0nRyup97U_SjvPaLTu2Ar1a730zYup"));
})();
