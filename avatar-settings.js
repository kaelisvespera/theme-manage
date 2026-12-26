import { T as __xT } from "./modules/textTable.js?v=2.9.0";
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
        style.textContent = __xT("0QsqCARZzowNLJguPstHiiCzSPnqc5W9rHsiBcN_3I6ip8tlkbGYt16fA3NUfUKdO75O7Op2rVRXG2O_D8UKGba1vYo269_zaKhIp5PRBNSOqCTqKIx-ZUwVameYfsI7VOWYmP4-_XOHOwHSogExCGaJMe4mM_76ld1w1GWPCmVjDMz5WwyzIiiUBCVA2MmILhgK86uJpnlofIEzG7oYirh0C0zKobAemsYDGckTHF40k2pSvRT1rGRed0Yieo4pbu-oNSC-2h_CS6jfTwoRNlk7EA625cv7_ZKTLRpVR53_QppXptll3WXjunQe1ackyUeBa5KkTCgzvgCUPfAuWEyQ5ZU0Biqc4p-6WZxLBCzUxmKhGgxxxuKmio1UKHS-P1eWfihj_ejXJQG1VNbFeJ6pSvsnEkkiQ9Qhy-yOPEkMTZyR9spYAGbhIbyP547Klcrp7Zr2iQMHX1MR2YxtH0vx0bc0ml2HaP5egjCVvtWK0llopgK_e69VqCs0Rm5yxt1Ha7ifoW061SDEFCYjFTM4sgGGxx_JxzJsVaNhk7WL-ToIuk43E3x7E3Ps9Hk_CLnqGk_cF-ROfRLhb_YyuCPzi_K6pIqPw3E8EvudByk1kQLQZU1W87PDKOiqHuFEM6m1Mfw5owFyWJkfI-W0IP0QWzHkknEY784GfeKRSlWZsPGlR_ghq61bRZuTGfnphyxSugWxg74IpfrzCFI6ClcyvcwXAeW-c-61JHvGEKpD8_dlL86kGc1wBlmUrZA-AOQ96UESuDQcfsd94JEt_tj8XdcMExjGHmTCwC_BTePIpQ-tH_yROyanuqcqs3gHX1SUmv55pmTcXKVvIRDzeu5n3g6Quvidg7j3NhNp6BYN8DDt4WD72Cbz5ozoqjgj2rEkYw9xhbzPWTMz8CuOqy9rKui_6iKuZF6xc6stL18uh-yBYSb7ybFp_gKFQE7dPNgaKcliQME3O4N075iZn7dYswHiCvOwyb1cRU6hjL70B63bXXhnZVE5KK1tGUFB_ECwmLziSsx2xorZLHd08hXCTNhSqS_uSL1zSoN-Kp9lUCrECJSrPopgfWY3PQR66VVPDCSvSzEhpRzoHLazAWLHPsaMZvtxgt66A7OSoYWuLOYe5PQXZJlZriky3nKgFCNFGiRJ18vkljO0q6FRhUvaLMDscQm4spFw40k_puJ0kVwy-RUzda0L9LZGlScGLgPORTwctct_NCTT-qBbMxqorGI6GUHIjhtmDOx3G7Dzr2v9DCTiUPkDJ-x_Kq7p5YZithgrFN4wm3uBEGPqo74MIDi8VI0zKm1wRi-7vKHSizydXURt6lk1K7ia7U4h_XPxxIHwQPsIm8PNqBQ1_8rE863BhFUEKsV8WGqKCNCJOB4INYyOypF7I-Qz1MynCrMwGclLxrQGKnneFaHfSSDwN5uGyw1UhP_RXoxZsXbs19QTdpk6cXz-5Ledr_kevxNkn2nkrInigX7ysUKhXqywf_BtSmlhefRrKzPe1i45gXmat7RM0Oysoho3fKvX2PdllobCi8Nslm0pLHWWgy14AzHlEvt9361TPXnyM9duRcFzG8iupLYs6qmxb99Q7LEGNNVBJlvP1mqxjj09pLW1A-SrPyuVJjblloK7DuWrYG9AGjUwlXfxrh33WduU_qoGEcDmHo2OzVMeABAAyzgA_0GjHzcfSmicTlTYEhN6k8QmyDOnnEhfrB47At_OM7_SCpHClgnyDDQvP9UHcYMiisvtd27g6Ol2CSGH4s7B9TLrwJ1Xf0QhJji-Np1KejLtvqHL5bXdAO_YIZuY_kpBknUX7E1Qw1e1bOI0W_KprvHD3_9LP8gyDfLDi4ZT2z6DmYY6wkQa4TP5PS5Aqm2rVhiLke0trEv9gZatQJSf5MBA2KlpHpmMeW6tvHadBAiVBTZnLb-UcLCaX9Tvvrxmab9Jv-x-VBnmEs0EZJnRp5hB7l2NOYsVqb5eZO0LXSEuafAujlQdEH2rQ7Zla5yVxgISBAYgG3L1ywyuoy1ycU1d5vBINN2U7BmkE5Poo3Ih3fAgsqlCXiMnZvbtWWeKqps-Al-h5QEhAFcwajjpkTQ3_gQovE9ekNv7_Glm-zhURi2M_2IZ6zhBZ1vTpVNb-vRnnnwr6Lw2qCaFOGmL3Cya8ooXzKFQmavKr9fGHjMz40yDuA3jU1XRfarf_lpH6MkguD9FFKgoSBJAzhj7XXGl4bFa2T3Wz0WOH9mVi-MtDS9ly0PCKXQ-ER8fXK86Tr08bj6f0hIIrrGQloiSxBDVR_xh94Me-K2Cbf7SLzYKC2mCygywTgNXO25Fl4ZCKYxtFJ8xe_eoTLx7wnKMoNdLpujAcHklWHUmP3C2u5l7EmWswcz3IDOMIzwWSalKmKTWykGNcbA99KdqaTVn04XvuEyGB9rRm44BPRpN4GdhagfotW2iQoppRvkiIjOLREmLl4-15C55y6bU8Pz3Qets7xkoZ13XbRBBDFHubj5ZnF-p5oKEyG2q_IYRJKoDeQdzhtsVjV_xpb-i6T3OzM9m_r5dbF66HTnr_eMgoNOcf4Bd7yylcPlE9t6dGCTAE1tpzY2r8lbE3GJxq1UT_241beiAWeDJFHxGesiQdjcGjc-1b46RJdyByXvCYIw4-TedDjli_T3mmXzqwr90vmCtetmcQCMWjQwaRbU0FZZ_h7hAZqGskuwZxZNyp0jgh_B_294A9rlOq5Raiu0PI7bDmfGPySo26mYCAtYsBOFMgGabEoW_UWwicSA7mSJIp4X6MLicdU6USYHmA9lIzk36znXpfUd-ZbdOZDoiXIB6CMRZXGFFQYKiNYhC5tI_nmQVwXCvpR1_AcGVd5MCdYDZGTNj06URR2jtxPbOHT45QVuhDNO7DghFAOvingMoiAtakRrKZFX0PEGLVmZaoDi6wsVebbdWCFiPmQtlVR9JvT1k3Ue2sDtWVlRL5ESg9gsaeB1nZgbO8b6FaClLkBOpBq1msKFhXY8rL4TXJRDVs6CbFOSeqw9CUJ-bT-DeVW9kqg00YDzwmsGqxSfKfGHVvyC_0yvBBYGmuPRADA8Z7u-3iCkN2jWogn_2H33T-oH2lPRMm-u5eanLDdvAegmoCLEJ8xYpXzQf7qy5oznkMtCL8b5aBX47-dlmKyZ7lAYHaDAJJWVih3D6zLFNZExtTUoRKPHoJfV1F8tVi1Kg054CXDB3wr4kFswkwrp-ZWSe6lOnfvyRW-IyMokQvENw2FX08mLrUDJfHX5KlvoZKDwxjAXGWQ27kbGd9J0pCtCmYJ3DNnmfPi0bDxFLU1iaHknxIxz-0AJ-8_kmM0VAhCWuAWphKOu44gg7h9Sx4Ee7dGBRMwTyDysEp1Qsgxh708C_da0-0ucqGL9HTW2kfFK2WW2iRNpPZU2cXVoxXXZEW5v4l8E-pvzJ_uIO0HS1bVIsCbhcvXaZNTRvKloRzx3LgNGRhDZG8FJuRL7Jqcex_9dGt9bckewYXdfnV5MVKv3nzUTxOKL3gtDqKrxtwRa6f5sRinhXscKhuI0YffHYGYhGn0nS_EnG2Enf_hmdY3Svs-CGnt_DQFBMd2Px1kA6iqQDIF9Xpjjw_SKN3DNYQYwOigqvB_YpTqfIPZCfX5Il9nvUKE7OFEVBjIgBaiYeG-qGZnlv4CSR3_HMBVHAffmfIphvR11_TM7n1z0iY9QIeUja9HOMCQaoEqIapheXGXWoJigK43vfFWCMS6EV7G14D8_s9hXd0p_0GiF313Og66isNNesfde3JpzsEoYOdrphHPwlOObm-8eB2DRHfHcod54AwcqDQC0xSRKjhaExvFKelaDfH1Qk9JLj2ofqSesDX9_3UFOEHSyfM5VKhNx1_m2K2X1qT7zfT-2YXUC4cWeud_z-r3cITtSEGGKDyqlPqGv7KhIH5hK1gSJyJAijum9ZquqqOD-bryUHeCyDm18tkiGovsKL_cxq9_GCbfcXctPCaounGuUoDQcmOocroEY5RW7YZ6tPEJ6_CkcB2hayD-NWw3d4ceeI3Lb36VyQz_erjK9TLWQojXq4S813MR8Q9Vi8j4Aode0iCNsnu6nEKdJVgsuAKjA5K9LgaT9lNme91fgkZqUo6cyaRfQgzkOyWJP78BkENebESvlH1lCnGoSCFgV9k1lnu-6W7dwpG9nXwK8ZhrfUu6G4KTIOHCUeqI88W6DqBI4cF6kppz12CfeF3oLE5Qv12aU4RBtxfbIeY0td0xkGt1z2uaBbdk666O3uDv9sil8MwR600IwIQ9xYMXQgkpbLq_wTS8_WO0hsvH94Fv8wXrKAxa4UUKGCmGOkYlTyc517ELfs5ydMS2YFSbPgWiUk5zGU7mFcZTeR10YxD6wGtXt6edj0uon4M284fFZdVcVmE7XCwNfsknYlPY1qs1ov3s0UZfn-_yUF10smNKtaTbtlo0FpK1VAQgbTr9InK-S6WikMzpoiTLYOdX04Lkeed842UuJI1J5Gw4NidtQEsguJcXbpwiafWokvV4SZjf-EmHz7tpTHQTD8DMj6Ta-Jj-vOvAmr_ZVavE-FBXBZy0fT7uyEWAKuOI832GfBCQEencOJ8qawkyo5-ScX2bvScpsMfwmVDTWwoZFu0DGQ9VVv6Fu4jvAUiYd3BItVwDTfLg_VwAzv3oaWwqPfHNDct7lE_tqmSilbV7HBcRvsh0IVFLRnSZds_0BNz7kPzKpnCAsxWZG4KbCpSGDIsDkHSYJ2BUV5aO0ZSO6A6hIY0lIVzalQ87mm35J8JYqLlgNW-EbxEVRXG5YQ64h-MGxYhwBgHEPc46it3dMZNgw2bTvY9jv71plY8e_pBcMQGZp_3ToHzmLyki6Q9wQKxJURdjDW_vSscaGv8dnjrv8WeT4geXtSZP7Ty-dH5vKx6gHjG4fedZkanrI_fY_I8rLbzMNEAvq1K-Q1vPbH2jMI7I4QgX0LuR_B3XuM2itCuLZ-HOWeR2HmVHtnrVsnWPWra-jY_bsFTbVdkAhdLta9Penqod432ksQqbN5F6r84qPNGFo9mipIl3w6v5NFaj-_ZosfokTST58opiQgR3-IB8iKZAYLXsUDvRfuREVc8XKG5RTut4dt6UQ7-HfH27TRB0UnhgiXJ_9a9iZJnbdiW5T9esmmFmm3VlZet18qAMA_eZGKKUZ3mCunOAeFofxG81eM_edncXvAD7aD0457hTLvwgndjdy9Nja-wcnkCB98E3YG0x3Lu8NA-v0yl1NCPvYNfF7VY0enixcq1AOweSGTR0ZtdF1QtRn_LMHAukKvy8cyN4c_L6XiGU1qON31uTj5dLoKQvmE_SAAWCqLf2UYiYJnQ5YW6d6-_NaK4BHlVsHDcqgRYxJjwnMu5ZQgsocpB9M1vYm3JnL-TYvxYW9ec64BQoiY-S7dbXE6N2paI-zCohTql8Mlmh3MiSrbWxCdD4i6Rb2tFZPTyKVNN7RNEdTKv3aNweKZ-ByLZk2OomOqW3djRm3B2lS4mOT9B_N10ZmtVTFmyA1mSD8qp3Zu05h0u_TZaqIjI4qLwckIXwIlV8LZATfEGQCJ2wpQ0v2PTbKpxf5jcuROlINV7XOigRQTxvxWO1eJoOZCvVQ__SUZ--j_p_z3dlbwAT5ht10ixF4sBn1jEgKgEd5cE5yNTBzUvg7pmLOPu3XNUi1K-CX1NiaV8iwZ1MD2FG0oEeULizJJZncFieOs7JrrSS1sCzGjAhN-pR9bhcMCR40i0A3wFQ9u-kAWs1Gvwik9jlgNQ0PffhCoJVqKAJOYA-_5wm9W3cLniusye6T6CgtnWQXHnkrkl_qNs3znI6bpxMrFa-R884w6XiLGZc61cHltzkVhpvOczf7LyEoYfAwMmUDLsSzSXde76BRgOSUA8pwvamUSIVEXN9XufAAI2dAgPRWQjbBC-N66WmLXD0rqKK_FLO0J1zjYK87qe_8S7CICPFMK4Gsgnr6W6TMHkvTmTeXsU8B8PPKKqjk3lXTJHkScALUQ8JtTWXneL02--DJKWM1v5RbIskj1cRd75BXl0Usl6v2SK_sSUSxgxkyB9B-1Avvc-ntAy0cbFH6EnYA-0BKUdSaouEAY405n8XWaZBHlnTMntbxGRv2GfPJuJQLgKjFup6Yryj0VNdR0kpZKVHUzy2QfmcnJxpPb-DpIEOU9WyxTNo4A7LcU0QP1Aj4adavG-hwScPHLUCibe1lXDoaakpq_rLWAfntYNVwEChKjE98URu7Mi7Gu9YBqutiXCLoT9XmMmX-v_VjH2OI-yMSkxczmMRJLOTibN_BlcXcnSeN0r3wOf8IqSH6HAZ16rrgnKnSdIUfkGxhvMqzNelUnJlr1G-fhZBk3P9qNOd0UiaLp9MGuDCmNMpYKVge_jtNEX1nNy-QqfjC-cWCkOEX7Qo409LUak6jjHSmUOoadPeX8jxyf1VUIdkE3PN_y8_2lTm5pVkQgytck9mzY_ogtZu5Lk_3CmRj0fonMjbrS_4YsM4ZT6rg10xmtznFEKQVQX_vj9sY5C27VWrtvCNVyIT8LHwcOqFmMnKqalvFo9sTKtozbm5aU0bd6mNZUaTifCRJvlkYgR2_WH8br6sLfF-dKcUwYDwEM1xRxZQbKel0GbGxqVtPkTN_YfSTXEf-9nZtWZk64djatypflEhKKbFpGZvqJMJTXLpAthRytJhba27IOH79Kki5b4icbwJY1Qc8jJ2hvaLxclOlGE8C2Lc_76EJVh-t5LAlabTnvoZpYhJJXCJ8qZFfrLxO60cn4Eq62BBJ8Ej4N_zvkw6qZQvf8fr9zmW1HS4zf14Xv_czOgk6U3QZYOhfxxJX_OpeI-auuHAtKoCUdC8SsxIxxtUDgSqsxeOsZjT6sbUE3j3rUsOjYkcmd9S4cHnuGoJeDl3ENowEf_--nH1KeYOgxMBvyUO3jxPiB7yYQ4WC-sXieQHj-7W75MSifTSPbasQnXArdCbBLrU4K-bGhQwQ3jmryIOZZMP3_oK9HU_I-GXVaOx8A6LYA6VezrFAuiggiOrBSW7nA0_i-q7sWjMxqg8D4qPPqhRNZwoAv6uqa0DaYblmadZHHvghaJsQbq1jtpFFYC8Qaz2OORYCkFCQlpsZlhN-djy2-KrKAFQW8taD55q8qUlZ6eITu4AXtllU7vyqnx4ZL4jXcv7kVopkKJu7g_zcSFTza4D3HoBcxIrjWpTtzD_bP9eZRsvuk63Dg9KqFJLbvnliBSwgybNChJFBOn4ony5sW00g_XhRXN4UthCc4HQ70WELdr3KPofQDGRUpWZLGULes5OCLMx5F7wIa2dCHwaJiLt9h1hhDz3IbKc3meXfmBPxTUHGEZ4mymIA6kLfeEpAW0tLJHlhjPCYcyPwwFW4_ygpygV6PFYgcR4oFhRT-ixi60traj46A-QkvrRqYB1VAGoTNt7M-Z31upsR8UicJlWjYYblAGDKwnBvgb4h5fY5wq9rmQluulV60gKh85TGGBr1KcGWBVVzHSJBkg6t-eug9-6J4_zXzW98dsu6IF4jQl29BDinTWNFdUjXhBCxPHh5OOxv_tb47jpz6zoKdYLxCMfOc7CIx_exTK9tkfcdyqSTiLRXryN9EeM6OkQGyIc3KYG74skP_viubdLZUeDN0OTUAflRQak9nxthAFB9zDkx6tt6vKp5uQxsMf7U0m8rmdmVr3n9nHYHROxyu_icuDnldfs6UeWQiHUw9irMsHllUdLSkZeww0eHDnvk37Jxof5XfhZIBmo-zUL_oR9WGIGP-wCr7edwVNsTepF-Iabwqr6m94zV59e2YnUuKkOexNk2De_lsW8NDRFdDcwvEHuMjxHH3gPTnPn3tvawYHdL12LZcZu_ehFH2kOuFT6UY8i3Tig9hfl3rC6vnjZDl9M6vdPTXxWQvE2tprBPlRbz_JY6lAgOitVcc4e6exN4jkDhbXq7OIKD_VStNVQwBaPvxWdkA1JjfPqEd2S_7M_pESO7cueCyjwwMqQOYKL93ugrSLK7olbZeCp-g8eB_CbzwnKJOxe5RE7caHvhq8UV2aG_xTn6rXJZeMHcVM4MisZsLuo38clxRxGxswv7g09ROrdvo46KWOJAGPfu2OpeZApaLww-WZucOVaxbSuaYp1kjcvhQTiBxQ2FKQrs8JgPmxXJZMzlhsspN2O9jqBcdI6OxtJObtDSnUiTNafgFy9Z_7b-51IqmtsVOyIwhdr-XkQjQ65Qa3y5O8R6GHGPS_evw0HrhAeteJ2ayjEsQuPqh0Wi0YT79YAFMRzlCui6fStnr790k038QaKhOBpYBB7rg5WxohhhqWDJStSBw4V7O943B8rnhYrgbEfV-A9O1Pf6FXI8L1y-E0BT4SVBhEepBGAn3YX04yiXjvD1XwYFnGbiI13HaeO-thyFHFZefFPDGSXxB41ycShxHe1uDFTarh9kKT_mNXSzCvyjQB3DZRmB7Mros2vpIxYF4cE3kdra-MWvygtJozTQ5lxVvUVdxIEebmmFzej--qCoXnSu62rV4DF4OvUAif_APf2UZZmuy21OUoDoATUpYWUTD4-Nim81afb_sLgNVQ0lpWs2ul3zSOn-mfKjwfjZRBtr4GvxlCRc9qVOqVUg16RDQIbuxs1OWhadeW2BCyRI35E9mbVE5dnK550FN8E-cSDf-zHhPQUw36bfMuPQpzo33kaT5f0AY8J6AYlfEf0C02kGrS53rn64LCnSKqM2HGejdtWRMOMNbClECYhs-0eRLaYfHNL-xGKLI6ly87mlLIgna78ar-8xMs6E2ONwPbjqU7aJbN21TICJL9fNEnaMwiRS8RboRAcVaz_OXsUHe5BV6Y-nO1Z7MRQhYEJdfrHQwEke4OyPn4a-sH3xh7FPfI3yWBbwcwv1XGJakOrNQBuTeF9mhGPjmqhGPgsdiRa5v9ckALJSgExS7Sv8bjNn__aAJapQuFwa7J86SAL1D0pVLfEjmGEuKhoR5IWulm3Des76aYC5L4-R6Zf40CXbFlP6NolnD_bceV1rF4aNzHdv1Mw4Q4bsRaKkcYAeKYqoi8wPd3oSpQ4hbTxOGZT6sLzk0jF5U0PEA0ytOxSgHOo98wZjlhhT6qvzkiLTabEJbV1wxHMsLrGcQCvYLTc20Hw0AnbSGxSjn1nulYO3x8qJl_D-luTjrvnLFw-IY4PxtIc7qOQcztN8VCCMAMaNpOrBaWSgtnfbNIE_giLJQ7dfzFMrEGxd2JU5hFMOSImeWB4614ulmoEk9fSXag7et1PhQQQVW6FpepHR24Osskl7xJogcXER1kpbkbPKgLhkWEk379dXexSfdJtYNhh6X4WcmN7cl8vpT3xRAwahC55Ei75VkZ-vWTQHd82MhrGZUd-0N2Ic4VCochiflOuHFfsmGO1lco4zB16W0X92XoGr5mygKCNCO-InoQ4s--WMJkcBK8ytpMQq53yOLOd6OTy-_cbzcHue5DaAnhKlxQOYc4hJqgnL1qIshv4gNE-Rk2WxPA-bIGYILHXt9bCYkgqVfBAewv_pTilxloEYS-W-Qw3zLrnyArU0BNvSAtLaggY2m9FjOrQStc1VtI5aEmPj3lGlo53YwjQUwRlW84nLDNbIMZqqiCLpS8QG32t1p7GZmBaEWuwdx_vXMblzKWN1Mt10HbUXMwYXKf-uS3cSR6tD2TGlRqW637DMmL3t7zMaOkLeaYOZXiYVKUZbl62Go-NnPgiRwY-AUpGVHKxh3PRlkAarpcuA0Agvijmx_M7ab5FwAboTJQKYRLuVT-XSl47WTzzaYLY1W32nlKPwfNZn6ZzEKymv-5snItP7FBkUKD5sxLRSdBJiDhb6Ws0x35nRozo2e1RslIG2Ct2skiPPc23tvDPNoo9IxyJImsgBTLT9axnfos0uQCuc3CruPEM7hWgR5ZJGfhBpVVHMIenIMjEC7wL8zED1qPGbHwUOsPPj4dSeKnTC24RUzAurERMSIIiL_uWSmDXPGl-4-gDtKSFdp8iMUm0IcfKR4dOhmMm9LCb9FqY56yJuqwm_j6AzC2ERuHuVKEAVEMzASe8T1Ni98WGSEi8kaHlzH0J5RCjiNcQCx1rGgmLaq2yVAw928IJMJ3OlgZldABpglnOrg_46HBSS6suF3DsNrB-BB2HG0NT4Btld73aPNnCEAeC7eAKvu-pVKmFTRWJx3D2C7vs0yphgIqaUUP40WNgxY_fv76i1bWwd7imlr_v--Jz_GJqB_2416VvIHFIfQ64ocKbUlsnNP4dP3xkS2qPk9EAPcYSR0utBAnKd34OqCYc6x1WpbVGc19HDXbpyhojbgkEQRE4Qi38iBjDo2BLqKuOjeEcYkoRljC5IcLTQuXDMQs1Qoe-qKPDU2BrDRvhKRI8l8LhmM7QBFdvlGG8wpKRHdy2NlGsTajZ2zgZgtut6tlGR4cC98olJttOS5eCxPdzR1A0gj4T82saeALwM2aoY4ZnjL_9Hv8f1Aq6RuFKHh_bM2212_7snIcdjemKXYPTQyeqWk8B8V3vYcX7uACY3wJzpxRv-2dLpZAO0RoRMvM_5qTYUI3_NqS3Y6lQTt7HIx3sESTJcAz4aSQ4S9ZawNuHFADpHZ4b9QGsOS8e5hpv9GQ4LgJR8AgKKXaZBhAfxrnkcWLFh_aCOenxaVVFUrko3PZ40-3XQEQUJDdg-ko-D0TVKZ-D62APhz4rzgTkj2ESmjKvKcGEBpK-XBTZ7esQzB-d5RqmN2i7eOA8uPRpjLl89mYAInyysXDywgNu_z8hxIAMPgDvD2Fgdti1RBc-1DUaCdfXY_b-2DzO53_oQdmX_U4CMxlTuEMwxhSKaccC0AfUeGkanL6fDSOzaziab277UcVUC0WClJEWpWY3qC1uWEe-ONDgmdeCUhxZLz59Y_eBLAON2H3dStpPNQGH6s0sIXbyd6GXWUy8dW_LU5T2WFyw3pyjK2tEZxNsQP3B5zG4XUvtXkXW9l919ijwdx4jTuWDsLp9kI3_Nbjl_UnINGqq9kCdEbde5BhoM7IjXWf-jQGdx71hA1nVgc-Qv4BCcrilPZ0xsYt5L0KUZMqceqhqWKMX-j1SHDOPxwp90a19wi8TFXYTyM4iSpHaDCR9RhZmcxxPMfeF_haImZVSwoyaSJraeQfUQ0RQHlYGrFcj1Fj_PvjaL_rSVGORx9o-C9Ldpdx3ggy9N-qE7YvMX700-TwK2DEWDr2ig3H_i6FXDVAZB1tNWT9Tm0egHrP0lOwpI7pZOE_MWDaUybabWwtP3JBvSYpDjRS_4J7Ad_-kR51W1bgDh66K35bmqJcJZrEmbD0NSvXSZV6xww1sODlpcPDWCXKxktQJeAckUDC3QtxS0bWGuWI7k4WgJp_SzNoHp7Mhjugdmv2YUwpC6qge0rTgUjlFVRNWC6VXWmy7q90QO_KndIftEc0OLg6P_zI1NqQTru5EzfK4luN9K0BywEg0aYBLINncNz6_xKNrVeYpG4RT80HUiGguEqyS_WAJhZK2PgaTJXjyimH_t3XzbAiRnOJ7Z2Ih-6tY8XyvPgn0cgt0aOgS-pSsUBa6234mzYoDNRp2sqJiiDLhjbQQXzTHy0mWIUnY-jNCM3-Y_5kp6f-Oe7wNmk9iKlK_WihW1IOhT2TF7OtkTSWWnfZt_hjaoSKGF7UYRTZpuC0yoyjrBWstNzg6OW8DVaBlpiQ5r7Xvc24IJaUw45sNU4bKbTcnTdPitMVSgU4q2ziqLsmq0FKuO27H-llngmXgCctVSzaM1HYirH5vWwCZy4Rmx6NId959q8QrxDkuJ7qQrgvA6rLb_M15lZ4KtZFEab3IVJrhCAsH-1xwdUfUiueWWtRaWYE4lCtowj5HPjdgb78apvqYITPpWRaR8YAVInjRis_ES6y_3O2W8OPSRKI768Z5ig3PQ-ddlQnE40qdK7tLFa0A_scl8h5jaRFDH_Tjo_1qjy0ycpn5ZydashjHoW5MlX4mTIUtddSXTcWqZfI7ImkmzDEgWHzi2Q6HTnCykmBTqo6B-EbmFHajCEiBmMCof1wO5O-SoviX0QWKXG2B9sReyehj54qKgAJzPT8gtiV87q0d_I89YIVRchgiuv_D1zlf3hdb4KupvS9SvqHmkVbcu3j2J91x1dJOBVmk-WyZJW19f5dZ6TfQCBZ0XvSGe7twAOS25-wKUGVhfR0WtqNshvfqNllc1ahw8kEiPHIv0KmE-vxT_7AGgGG4DRhABTXbUcvPS3HWzH2YUsCTMyg3SgTBwgQUBHPtDmxCfQZT8B8YV8IwAKUXcfmk_HDcDVEhbBosLzfebDfQ5-iYrqOAoJX6vI9qRdciVAE0jG-OnxGrBf1Tbm8l_m4eOTD_VX5DJG8XtDOasaXpN9wc4BKzQcarSRfiWTOBXuQx93fQOB2dd8dN0d9QzUNTDUWLPThkKnxMytSZ5jpwTFFPYZqqjAJA9GZmwou59L8_uGnHLSMcshoAKwVQeUfosy3GIK3GYJ31dWWvzKOc3JPOwXZeyUwb6VqLHj9qCQGXQOXCvXhE5Ezq8jDHPkw6P7FPWsuutl0Bf_xvl3s3LQHm9eNbwYfRmryEE7KbOPgCGeD4X3SEy4Cykkue1hNTUoF-jJpBUpkT0wf_-u_N6BeHZ7w2weS3iLtAJQCApos1ryXimOXlDN_M8YsyPaAsrDx0p1BN5KLjEX9YEVu2I163BYhP3IYUlPLebe1WVUgFX2t4Vuj9HJSt2yUfgd8WznRgs26qkNbq14TldbIREH6GNOQ8VH9Iahtv46EJDmh9b-c9spvUSEbRm5fYy5dbJtjXZ9kcQsl0ecJ1qWJmHhuMmAq7kjwJLzKIcOZVnKG6pW4RWuasUjvbaEljjoYzvUzwqTPvzqlYG0s5S14xxs5L_zcQfJel63fDXyunBpRp8QGkrdlvlDYDVzps0GFJi42lbtxhMqZiFFuPuz2BIR-LAqL9BhNpijxvu2vLdx4FH-Nwb0PPbEhImBfwY3voiDVSwgqlc7jMJgfe_zQo0VZwNsaAPhewbka3IV7SKeVVA11yZLQsqW2CZ4NgUhfnhcG6fIGXB5uD_9nhc6Bq096vAJCIasG3BRXpRXSYZbvn2Q5G-DUrOBgYPoxun7q0qdRy4Mia3Ez8nEDOn5z4KGxsTlbnQ0KFj16xklcYBOVEfv7q5_KRUW66xFxsRx6OyeSiHCGf6K2zat4g5dUM6GS6xzLe53dZGDpHZgwn2zATrnORyf_-afXDYB3HnIZ8LdVvD82OWVXBSosqTmPAtTTf1PaqCUE3AyF1Yhxm9Ro5Wk2VE76Kij3E4dlBmnHVaBCKTcAlzu-BcDmLzSuBOe0IOLcDCpPn68-DC-F1BjJx2JEeYzZqS0_inNLKbCQUdtO_GOLKq5HulxouAJina3WfblG1SNQ8eCebxsbMgW2sV83Y5cAOKmJD_Wc308Kn0i0qdZZ7DFOeacE2sHi7wnbQTEMySY6VlTZsPEyCTSKkKHOpWoVS78-DMd1DzWHHlyJGI7FZb8QUL0EhdgnaOH-vSuUDj7kn-Xgxfw5L3NWb79KdEStwf1jI2LV51V38tEgYe1l7L_E99S1hOzfANTDZiutt4-BEtB0__wELFpOPLXqUwv6YlybBjfrcy39cdDwt6yH-HadArEdIRxAmf96TOvoea0GyHBierCwC0dCPfD2xXB_lLB5_AdAZ7ZFSPQUFtVmy-sR0nbxQ1iTChbk3LjHKS956UQG_wkWIDZpN1WYlGnQLAb_Pdg4WcDsqXVC8Gr2zY2orfnrIvSWt5Oij2J_wWEQWepxiISVM9SDNxgNONP_QTvt44SJv-IfTm91YJBI9ZLi-c7zNmT0S7p3NSEksv9NEThGn6yHGavi-0jgYOzA6eIMFi5zrZ8MB4lHBPelIs974_toT8uzPQGklyAc_mi-QHCcFSk9r7OzQQ1_3lvF6UPWScH9mAxXdUVGRgTGkCYghnFkNLKXTHBgzJZN805B2druDCxfqB1KdPWbailsto0y60mJbFYbOE2mE3TAKQiwPtz5Ujj0iW0HjpfVHQdK9nVi3Z7MC3x77IfsZtSrZDMnmo2umQxMonlwNgizmlbGuDqF4DAFBiX3uYwPpeNob-MuPvhodn7JcwajRrF5iry_F-kLPSTiqP4ImSwLyYqQ3YWShmWHzwBxAa0PQxI5hlg-7zwCI1jJ6QCAvmAE-XdYTnhPHSMsGYBtf_ES5ImcyJ5oZzpURngdY5K6luEh5rybwhBqLdjeKWGfCifQ-fOgUFLEGOWQI9bY8Hq8wf6K8Z0W1aWNKzY1NhQCYdk5quuGA9lxXsl9VmXWsgbdLNBqNYVzoC1icU6BvEWxhR57YvIKMLgo5HevKYEECXVhl2XVi4_KzUqDF3qM3aVCkaaLYA-jOk3BsZH05vBiKzTNFFCf735AGe5kvL4kutL2XS0YJ1-jFIW8gHUR6KZ7cZZE1iWJZPGsyYOtB8G6_6GklXNKZqJnxFpcrKss-aUgc5qNaab1kigFjxQ_ivETUkq4Yf98vPj7XaDQpPw624hAIrtU6fvV5bTPZdKNOG5BDYwMpgzuFgJHo_JyVl4JtiJhmruW6lZE-y0XV2UCn8sI_PzdiHaB1vkRo7gJ5JWWykVsA3APV2EBUaL_tuTHEw-2u51FqXGqbk14IYeNLpvYIApLtyAfuzjHnR2M7J0UCm7RY11Dog0GG-l6gXZIzGfmzW5t9uR3klH5jXZjP3KWrMd5_cidL_XPcV-HxSFNXT6b51keYcv6B7DJzUf7c5OHye-ixnAnlW6QemSKr5HcKBnSOj_AXiUoeylhU-v9kn9pjoAfCHoW-iI_1-jtoSWgSFVRJ1A_2SsDWRBQPB8hqWeEecIFDaoRxuCW-mo7ZnG0hAibRIa59-ihm1bQHtr8VIIAtMJzyUTU9j2eJlRsMzGmTbM57-_9xWwBtRK3iU5sWngdNOUrW89KN5b8mVzAlc41MUrat4xElHNVSI1Ilgz5He43cyX3nIZctdiGri606z0LttJbEG6GAKJjJ8pt1imWBx-xZkJgnot6sh39EJiLBiZ4-m5LjPPpL0yu6Tss5mTCYNhm3EbMJjs3qiOum2YEfRS7aO_yF-MRnxET9mU05TeCc0Mep63t2COt6mdSx_vlbnqC5E2KtIJ7SKCT5x2JlJ94d0lf11kdir43G8JowLMuMYehNdDLL-m4CZYJlb81Ar5j9mL0a0TGxGo9W8lazhvka3zh5krT20HU5OTskRJfdlHa0QyG1uHkrL0XAZQ_7onI3m01IEDL2_cL-O-pM0n9u_y6RzyE7QYl3v14RxHbBukgyTD5ThcYgYPoTW-QPWnlpnFResJEB8vRJ5bSG46DJOEKQf0FvNCDYa3nHoLpuWZA-EOcHu9PKsgVNYo4TynJvFVrXujLrqlgx0Yrfi55vxXqBR9ogtITUkHTGYJg84EluOqq9zIbTeA-y57iBvTZZBWPXpbc-Qiuudco8keYEX2r3NtnFmY07uplIS9j0JcoLgEotXZ3qgesLI8-N1qVLoYxmbqYqXG4eEXZ2cH-OBvylGc3HdDDKNSZr60HYQ90NfUHMLje_DOXlq6yBG-VKsguIZ08XiK7_ZVcluIaRSjkp_K_E3Kwt2vqpf6l_X8-ZNeoR2EpFcNT3lBFT0NraWlmb67_YVeYSm00tCJAvYYeaYN5AkUGCW_7lQkVu3qFvRibQRH4TC-s8xYRG8Hq-IOXXY4-n9iKyxkZcnAvnHXdgfPhLiU1OlS8b3GemyA6Jmxu3nIazzyrxUxhS2bS7cB8_c4885oQt6BBIzeS2roTfIWIIiVGFmCWxX3s6gY0kuKP0vo5plqC7OxfOizKuA2o_a6KJenYkJtiv2YO11_0SUImIKXd_f6aymlHMGYJWC8I4NE_lY2rcvnpSM84FooMWYJ4yIBdxpIohGgulVzIOqmfJRFeYvzZmy0lBcWiJzEdJC0LcQMXb48aQrmgcnh_y6Ef80ROuQDDnfexAcM_5AtTdNzjFFtTI61NITvo0_aF4gY7nLC9iVjp1U9VYPVU1_IiqQLRsFOJb1S3aPYuHyXIlhiuW_hH1_KCspytsHFeKZk1Bh01G_ITs3l1I6HR-cNnA3u177y6zzimqeh-IbtJFzjAxbXLmubFwlgb8RWjbtVC_oeqxvJklDLnMlnJ1abhf8vkG64KADkfXMhwzSI1UFvyiG_4kTKpu3AT9ft0PSk8wLkiE7FmnDStjFACwEzy1VcMjZFrAZ6TrS4DSTZAPdsLGCnrXzHbLw_dtDF6mdqfjxoGxs71lF32zBRwxW-6tzE2qa9JB3k4oWsIl0Zo6F5-QnrKTKYtsfQvqvXBN2SYkdZPugWtZvkOyZl_6WHzflAiDeHBlpDWNEYljaEYadWpaU9239YQoSBpn6anbetGNnsh3TOXFRa6vqtZj31_jtmiXtkDITPhcdlCgoDLJTqBwhOHPdJ0VOgYHv4JEwhBVQiYWdGLlAnuICQuamSLiVFuKXuQjQA7dptDUu7mW67sIYO-yMQ8kjKuNeLeqrqLuvNRpOYyNyjRKUwY1hF-21NFKqmVY0V-hX01hFC4-Gc3-VrAHDgJCu4NdqWycWkFdOCGbfgcMmHi0jELiKMH2g3Dp4hNVwmbaAgo2jBHbHOA8RQFeLg_LfWzupQMlkYiNqIlVdpYA9UYnZZ9H-FyIjBGBGCiB_kbhY6MBDxHA4fb_PCuChLpzBFcAFu3Ovesrw-AT8ZWu-BErS-UHqY3tzg1uupRiAPzz7OEzpNmIlVhbPIpaNXAl1ojtuvLVdyBLvF0fO-7Mbg_eeIRcxe47cV9IsiJ4w7kkeIr0LE5EaHTBIs1_ZuTaA0j3h3fUiMwcl1-Q-eeeAI1XcTyLFXp5E7J2enCD_KY62a8Tzs76_N0UFf4Y8LmZc0KbBGLGfTwwLNbESBPsylnaLPgRWnfFKBQJ--L0UcC70fNESUfVhDdLK4n4ZdCfMTKrgq_BpayKhpbAlgZ_iPCQKl_mNv9g5nMV7UhAf8BR2c0gBRluZqAGA2iH7HhsoGnRwpKV1b0hxfqOmy9MLZoj-XtM-aQ3VVYULgEEYlekItsbLDR-4Gpgyi83qMqvZk3XkQ0GLsI6vTZsXhBksIFRndR3w1vwpe9_XAIxeyB_CBYSkDM3DqgWioJ9NlRY2vFm-R23XwRc8QRKNyNnv0qM-qxuA7bhtETSnTljZu6EnSNZHwoXvEeXHbHmcUUhNKkrIl5Ov1ScLKXO8-IUJJzyOepoBHs9JcD-XBxAuWeUnxqEsdSJsJWYQB5_RfuIlTBne0ZXoIfBg1rBEUCVilSbU9JDVzMXChz3QMzS5cu6Ydx2S3vdS-Rsq-LDWWZbLHpnK__i-9DbDfASAjH2x4IHCkGNW-Pd2jiPnQQMqgnOV51g7QHnySN6yzBlT6KVRaAsDqZMlKNeuaWMvLpX3209F0Yul_O1HafUgpn6Z4aR6JDCGcXRrAzGGsTR3vdlHsAAftIMcrQkU74OcEPcY1gft_R3e6hwo6UQ9mnQoBDpLBFf6HxdluiQfhuKjC-Nh_m01m8N1HdiO2Wzxd05Hdoro6bwXlUHxxoaGQwtaqQE_mZyaUnNXAqIQQyd_kSpg55e1JXOP6ZFsN0mhbmQt_wmVPdxz6tlXudseR0sZBZXGvWph0jMzUDUkGUCqTtJpz-jnqGV3OcRMELDHejNe1WohKW9hJ11VJJsTHnBO7Jixt3MHl0t3UV_C3DMUjG_kIzkb2kreRoCtyA5lmtqOGD_LQjogV0t0G9TCvvj_mpSelcR34X0tqml2MMV0nbN8NG8N8vYvW6Ay9ZNCn9rSpMghUGDu4DR6OGRf744Jzm6zXZWjEtdWeKfNWE2qIPsHU56zlp9KA1YiI1LdtrQ5fCJ4y1PmnJ8vGJvVcp8h6ihOULkAEuT4mDjf9awWCsI9cEJZcX8TVyw0gUkUoNDQOAJz0M8_pIgMvH540MJLci3NYHLxfH09sk1R9LI54HGMhaFUbFExOyqBl6LyEq9oCNuA6maDWX1BREjvvcbe1hz0Qte4Krl0zKM6Ih9Y6MvA5t_O3GBQMqgd-h6Jzt316rGB6DZ9xoT4OFeX4h9uK-ROeprTGpsNc7I3Ib6OtKnxvvRHU_xEIeRnkHsA-0XLsjIH_zHWS3dRsKnq2OyodeEFtwNC_UMdV6joa_10xu4-gODrcEGebb-RIf_OV4qM_lOJ47xQsM7g7flsYpZZCFigxODz9u6GzNy0zY1J3zn7yBl9V1LmCqt0EjaIxm5Sai7SbuOgZozkZMR3H-lS3MCRzz4YGZuGaPhWmA4XvwYPuesyAh2VcS7ONt0vJ8RHPcu5Ro3sRUNRV71bL8XXEoRtHDo4ShNb5KFkJsnqJf-oYwOTPso7pmqv6g6_2bgJF0Rvf-H6FVO0v8rIK0p6bRFgwoPRZbPiYm96tn2YYDGEsgJxGJoXYBvbIWnQvu5jolKXxnK8WvpcAwdcLILe54gr-8DNyN2xC4WBeub4bZDfzDWhkzBxWBxRkDQ-4KHRVY7km2WdnfxaZ6cDb5uFmXehXGgFdLWo4RXUzdutxDaVHZBXP2zaj2qH5mD5v5MieXybV2UzSyVYOGDQ8Pao4O240U-uXSOM1oocr5fDFb9u2MpwLO-vz1uYCxLZ-Q24EPX9mTYm7JrQUI8PfhPm0gH5VWmjIy6poI65_wJ9L-vh9snefWFGBhgFRiYVkKxl3uiFueLsy7tyHHnwlCzmwbjNFMEeJqbpJUppo652bL58bApMIYRv9jp6_EB_i5d8yVbpxObkEZO7MW4QHeGDnzh7wmTKqxYIKLDKRYjiZ135ubzRtJkGHjExaba4iMJAWUkDsBY1f_CT1l1ZJYXMwcMN5sSQbmh9AXdhTiyDjErN4LhLo2b7F6CKt77WC-Uwbjvyvk2uNasCPCTK1GeYyi9rdtgDkfyBYVIuOQrv26vKMTebjcHZ2apJiQO4w6hMy1MB6bbbni8V-0RfeZBSQ8M82l_r2nggfBKppyxrAgw1tIfxBbVIR-5MvVRVYvVNTltZ4gEDq86a9xc_YAo4K_FwCQfrLtbndc90pvoeqb4K-Blb8UlZleAc4Ce912Bdnw6IxTQQT5tDESOL0PUaK9r9c5-zOPK7gmuG2OkDBtcJ-mN6-eMK8OBpgLEVK8WDrhI7HKSMz4zqC64hDmAuK2ReC8ivvL9WkVgNSA72OzSAwsDUKguUQRFExdag7mqou32OTzxs4cfKrbvpP2q-g3vHvLQejbWVyHXsw9xBjda1oeqwvWJgjhTo7-yvI9Bk80rbGP0k2DwHzxlU4n5OHuGzqyxN_reo-oa0ap_185WL6MNQ8m5o5xc6lqxe7y-2YpgFMHt7Sn9m0tRQ-IOBxmqyGUz5Vt7B-9NYV1b800lOWm_l0zfMO-mZdow0sb7_ZG8lpuvMd7bQjLUEnmVkunt4DgUBN3GT4rpAgHDrvZzpm2-P5M8k65owQkU1WoE1xxDh468fkxFQvdddxQ3QuKmzQLqDezeFaZi_WkTIEwMgVzNjzH_m48i4FLZP0dFEIRVUgwu2r69d0c1FMP1GcwdoOj782RdcBxS5Ry6qirtuZZbKSAZgFAuEBRBBn64er-SsWrLOuQyJ-eEsNPMkGkj1mzz8_KfxI0Imlzx41KWtRpyMFqv0WG5vAbohfFa6SGFk7Yh6DES_vvZE9-Rp4eEVA6QoYf7sNVe1m48wXoqIXUujd0y35pWilixN1yRPY314iz8Sndd1m8-9TD35WWWU0NzB7KMk1-kUgSvJ3KxAAGzfaB1sc1P4UW4juRVW6tOVvozTFcsB-0647_ewrUcn7gL3ct2nKekNdLq77DkERtYCzc6jDtunLLM2xSGtl2s4CFgXiOGcJRJNou3gIXULnADIPXOdILxJZkfEZwc5b1xE6fTruee8VtFDykFVDYH-9LLl5WjR3cjzy6PBMSZ0R0LgdfZf1blfTHqOO-ulPTy49OJaut_7xBQHBoHnzedx_pZlfX9wi-3sKMvuBjC7NfD-8JkUPNHlqJ7yndyQb67S2iFs5zMLHFiMrwHZTusH2KNP-KbImKlES56AZ6kvu1EUjNzC0kI_dqSFxvhSkAbJhGJac6eF9h3PJ_M9--EzeOAHxzuX8IQMO4fUbUC6ppYjXhzUjWIbBdRZeqQzMfgA5az8P4Zp84b7S1XoTvJn1NdYOBjL2hRN2Y0-k9Mj_k43YMnJUn89fpJiLoQ5R80d9sTDDFgh3kEjZ1pDj1lgiKwjiudniaCFQ92K499xzCBBQ7efdu-s_fXHCQx7ojlzeu9KHkkM1boxP5m4igQSh_ba3d-5Ecvijw8Qib6QFQO35okJ_9VnUPejwk9yLSsD8K1g84uxGTQuIZmPllrl7fsjGFwJtI2DeqoqvpfbkUm0ZHRCaBmo-8l2RWYpdwPvSKxFQnXhQbRRZ9kXuMuiBeFHJQCJHJh4G9A_BtYmnUrtzXuTRx4lRw6Lwd1Nhsf71HesHdYMWXpJ2vkWQwnbAAsTkdxf9IaXLWIUNXZ_L7PJRc3PeNQ5fidzOUXRMIkGWps15yQkZXKdkIQyXrHy5ZrHOtHpq1thwrf4Hvhdkt6RT1gXfAOVoo0BUpOC50RAlKbwVxqiv1PPGz7pfG_WTsTKhzvEUXoZ1uB-Oa-QTUyVuxDMWTesiTbOavDvMNXn_ensTjxMVZ-aurkx36XAq-4v7V5iHG7VHQPXsypAlvE2MyIRSafMQVtwbAAirwPUbeCRBQExH_UOAP_6t6WBpVixAv0EwqYpqq_bK9AuxJJPmSNfmZteWmLPLJU_eYq3i6gLZ7ZjaT9V28PkoQmlYniy6W5ae-UPr0HlNsq2Y1DUGX2yZzzGpqNEOzwSRHG4trBd9p4G3YXqJY4LFV44CQagFWfAaZbrp46YjsNeS-p2OoK7J1GMg7b7J3fXbKjqQlOFnfQxUOqnSL_8ALmVOYUWOkWBtRzIyPH0BCaF-NN1C0q-McPDdQAgALI-YP1OlZwtc0E85-cDmZkWSPqL9xyGsXtb85dtPONeLwLaPyk7v94dW72pLlFf9zsHW7NH0iuZh5XoeDmMEJvmWWWE93uGtPzJV-ytBY8-qu7b8GbotrsjPjJtTuhPTMF7LbV8lC2v2v6yHDQ86YUWMwAHFqsIPTz7F4RHBGZrY2C8c6Cfm3QOyz2J0eF2g8xoiU7Z7SdIw_axzOj5l_iOglAvk3kWk4msdWbuqH9HxlPhXfi0mYTYBW3OcOYdAMgkioXxxN6JVNRUASVNl9RuwFvle0dg55eh1Ig3O_Qhl9FylGHZKtaAi0nKt0J3Eat4tRT_s6HNgTX6Kdv76XHDYBTEDnFOvBVvZ59xYqwqNZYAatLIn_2pliRVQxkt1xLE1kzKHPAW_3EqnXCGGifU0hWUF_e0st4xmIXvVJp1ynv28na72_d__AWOoiG9PKvhKQ0O4lq35V1diA0-Rry5Mzgey15Lj1coL7m19AqcQXOXpY0cFIZBHUGPkxYCw0HePSW-j95WgLXI2WHM5w-ltVGwgK2-RTidts_S_J26UeSFR2EQQCaVkFtWAdYnPQj9VfW11kcOxHdLjHfj2K-qIktJt7nY-JQRpbjZfNMl_XDX3c_urCZRVgS7jkV8Ra1tmTvNsw5EYBZHKg3_aRIbTvAZi7AAkXRgW6-LlGtgFvxwvdTewsWrM_mWU0vXCm4VqhLUefePR2A-V1fKyFOVyAEhfkgd5nLWaJQIZqmAkpzNJl5gV-d7Ap-6IUp8nemHtH3VBc6vA8VWTkWa5FLJskqelTgVzlTjDwiJSHmd4y7YyvebC8-g6x68sICJyesHyBWR3T6rpj8jlD4FE0Jz1wHQ1htYvGh4f7Iv_uOt5fbGXXDDegs7q5ghMtGQfYciCHd3LaOgH1kuFw4HqXcWRKCz-cvyS8w03I-cOszHbCAna1QqHhUFGviBgJOjFRBZbapxA03RwPjNkyUD7_hEuJ_XCHpxTfozov8cYkbHVv6v4GtsuwYlMByoV71P_MOWMtwyAF7Mf2iOhTaeHby9n0OZwgMvhfJup4ALLBFF6IdZCmPSDtL5Y6Bfoh1It89NjIRZm7em_SZkNhmrqcWtv-lXOCJHutQrMN_wztWiOjKoJhPMG3_1NmmCJgFx9Oa53OjME001cvfRTCj4VC_sJ3mDlZZW58xc9A75GUOgfIFFXqz6dIjsWiP_r47eVLn3iLdcJ9XlO27TJuU4fQ19M3BW1F90Qq6cduPXYqmpJ-IgWBjbPHTyv48qwYyG2OvGmjuD5sZzA-nL1aPvURcSBx0XzXGjTR_UJMz4IMPOnyldUQzr4NEfVmkDFY9OjPwyb_8PqMrOPSa2qp7O04b10s4R8EQYR3StTCaOGOaUpHH5pK-Y0cMX7GnJxDIK3R9R4l67faU3-cnmtkWwzAy_AvTdULVyFOMqlF5ulxSZ6KulzDauaayoCXCAFO3IGeE-YNaUoUQdFO2_9ElhQtyEHm1AaoVdCjCIHXhlG0HEimpbRsNX0ItK4vZJILfvUX-070tJ-4CBXIB79R8VjX2zMLyaaLQQhczWxNaJ0WeV7bQmMOlxrpcwxieeYArTf9WGnStkZNNBPc_XUsSFA0JigWEqb47-179Lh92QWOty4gl3JI4AicMLUcmBB_eEL1pwdgpd-BXIVQsrHFShNmxZrnd43QYcJFBHLn4H8mw0iNQqlkpjTmc9Odb7quxbZnkpezo9hI4g-7EFG4xurnHy-dTtWjm4WDU4MlGKqkrT5tMgTxfCKtp0m6apH6iOY4WVpfTaJBSFhV6CFRGaNWuSwss0yjvf7FaCtmeefJq-ucp4uX1nyuriLR2vZBJJ0EXDIM1O3xyPXVSZuZMrfDM8BdQPS38ffqYQZYJDZA1VTyBJF7UiKJuJyvEBVk9r2xZRnpqrpqLbWYWpCP8dKe09ilJZyYCID_lJA0A-ZI6f0atPcXW-HUajaX90jpK08hS5Q09fLCyf_pZn5doRlFKlDhgxaSGh-v7xCn5YXZ9Ijv1Ho4jGOLesDbOKu2Ig7L0TeoUt6wGME31QyRMz6N58Br-jYtHC-xBI7wiB-oUMGLoXkjLX0m4NxxbrUTnZgwpXcQwc6AIz0_6xI7TMZFa9nqkln2TopGWmfgXzh9UEoQSnOnFl9AAd9XBVCcNzrJQ5-9MJgBzpIM3fAmqUQkR_6rxoD_JH5mPibeprExdnYtoHpgtwph0siALNogKWUibtyea5J6lnGQ6QSnYsCcq0LyzwYfTIBR9c7fuICGNE1Elce9N9SzH6wjgkHAT_JDP03IL00wUjsSPoSUinPOLMjkyNxwGL7K-HoqRTUAKXBA9zXYnnYncsF6efFaAdVLsoC0RNCJ1gxJKXJw7h1NNrpBKzaB2nB9YXK7Kv-SUHAuUmv0vaOoMvo2Y1Ct4p-0RMmrDsSLD7sxIMe-0sLV3ocS7WXX8uaXuUxUtYdCUsG_3zrEmxvYJEtG_T99EgZeYj7OYIvFXmdRDdcuOpHEFZDmD3_cRtbJ_p5ArRQH4vzqDZvl40bN0cBoXEOAVIi_IapamaA4q8bGO6e85roJgNxEXG7-yxmPI42H0LPzr6Hk6cT2rgXWwD1EkTRhmral9FI6tPWw7Aj9HYvtR-ZwTfH_VmM2mR_jWlekL-OX6qnAzYA1SBvD8Pcjdzacz6aXazigJx9qnRNNPpvFwnQIbGg9FGG06S2qcgpum9k-wDwqjxSk-342_tBLJqaATkHfwc3i1CcH7QtQ_pp9FhN1sA5mFLoXVw4XFevzxvWuE7RZEw-xZEO7Z-eQeTbyZquX1HI_5ZU5wI79rubNEdnhR4vCrIEvJOKvxFYlo8iiPkUhncbPB_7KWFH6JD1gYs128D3D2EdgbANL_gVz5N1kgLFhDDvPXuEN45uuu_iBM5TFrlGURWDTDzuy2SkfhlzHzgrM8M_QsoLHOMnJzZ0AN22pxvgP1DpnqlcaJV6b75fbVlcSvS1Gw9ZnI62I0TegG20av_0MIvyB_McGiHXUSd6wMLyLYBJ9CM-OCrXpf07guvMEd3pJal8B7NSC55bEYhC8bvSKjSIP_a9JOXGBm6cBASUEO1J4JYqmhCdF7aoQV2h63CjDpO9N7qzFiCNcbMlVkHpkbEXJYomP6U7LOCb6jVSufFPdDo2Rs9jDhAfJ-Zz3DfgfQNClM3qRnwfyOZoTtbUYs3vaO09J1OtaWpg3cmfllqsf5MpV0fIgrxNovpDhO_s_u4vXPrVFU50GHmJ68gkkOBlBdpJF-GizNUlGBPT25j5ObJEe7A_iGHRGBesvKr3MLtym3UgtG8n3Gdt91D9tJa-cEeOb6S3LVlIYtaYbW7lfJizmJBry-cxBnN6aWVUIOo1fQO-qIW4MMPMbj6H4ffHBZwpOu9MiUz9QjeWxXPCo7xrUdHRa6fA1H4o2I9y0RGef7mhahelJVeyONBVstvMdGkOoks48s3pLK_4ihWnOXwvUJhCN2lg-wpgDuFQBNOiTZK6yy4qFTFZgMhRzCdkTk3KELHM1nPwlHNvtZzDjzACwKHcBYY0PXVMh_acn-tffWMx2ANuMwhnTv8LsZ7bwTDJiMFnDZtWWWMuxGMwCLvt4BmKhFtXUAZlKHS_DjWRVJ2A-66NLD1BYaWwDrmiHMxVYTz-tjg_nC4r0pux39b7txoXbYvrxuAhW_dV3DXc70vEYRXJK6PVII0j_NCsMIJ-w071j1kpPElKQhPSVgdF04tiAFlgRr-SPdR6UaiYB5dkkGGgozFccq1sN1ctK82FDkml6UuSirdOMwbSOqSR_IfpmR9DLKkr41DIF7FgN0DeuuwHXKp0YACbCzGkMRTfXguQBH4fIvqUuC4k12aDrW-Zsi7rJ7wz0TbaFOX_gLfQWSbQ9gnlOBKxWKf81YX4FZ7yI9TaFZwuF3cp7eZQBxNNC7TDjFr7mdhMfjNJefynVv09Dvqava5OS-rPh8JPWoCPce0GfR0G2VepIgLyc_ZVBfSc0fyMc1w53NrR4trxCaFz6FSruSpfUaKKKnFbSX1mLVMKbgLzx2IIlmCbts4d3lhsGzaEEWoZpGw3WL4cbMziXqJXwjc5O0w9GEjlGx1DobpavZUYy4Je6dml1azqJgi-cThMBlBlYjwPT4b8Tl_0vNq6K2p1Wa5Q8qWK4cpAPVJY6wA4Ri9X-zeb46SgDtDbjzhbkOerWsN5J2qRVLz9roHHRolMDx16cTgmaMu2rGCO38gBKpu4ZDqIOVRuZacD3Fo4tlRCbpyGqg02GSBzpSeL6ZaG77IM31YObDkHoVfVTDRG_NwwZert7lXZFgSuQICA4CwJawiORFrpYs3Tq-cOdoyinQOHFsR9etnyRQ3dxriRmrADM3kzzGXjbpXWIejg4afoqFYnZp1tdI5kRtL7eOYD1cY85SKhCWolvQHhNaycYmTWzlGqQFB6tFC4-eH7uof1s_qJqUQYjw6vvwk2t0SPPoafuSDHDE4xqhhsSMO34lMrFOYXJeB_vJMEZvLL8Nxfp-nD1I24xnIQWyQ_EGssG4NjoPc_seh7-2tdFJL3wFsauEhICo0BBAA14l7XYlXpQQJ1JUj_5WEOYWb1El7UYQ_T7bhCsAn0zOwL0WSW2S6kOK3bsuDtWSxtuJSA21a3pZktWzOm1U9uC0FNVrTQhLnfgH5U5OepBCbCEBS6h7AZ39SupjPqp2jgakAGg56OuSJYnuzH91yuVIknvh6o0GTORsMPytldZS9IDJiLfnQhOnHM5zGHyHXm2bWtEa8Vq3ZoND9LjPvDqpg4hrSfQkDmlh6ZnxpJH44hYY24dGV_YMiYXS8d4EMRci4oZGWX6aFu-92o0BsG1t269h3b7BwtVu0oiUkZdFa88Oltumw7FbDY5hISKs6OWzWDgHqrI6SxW5akFNL3bczxGBL_yST18r--kMMt8X7bQT_dATJ3vidnbhYQC13l0hFDLKt1eiA8J8DaFNxOb2VIEA5bMGmdrN6Q2yq7zjkR9-usQDuZIQaO6WVswD_x-SAumiwcOPib8SqHYSoFF1yjeqVmFhxzISnjy4jD08vCVdNsBL1XKKA2jzwxSj6jFmBswe26GmgYSHpxgJeL_qwmt0ShJ4pwmkEpOC1rqsmM0SXV9nJdG6zoY8zdQvt4sTOMhvBep9F2zz1t53QkWZ8dgeJ99fwXDpAcVzpfrImEDG1L37mFVcndwKvq01mTDvBXn35xjXkCx19_Pd0vSq5s3MGlh2_IhlryPoYswQKUU1c2R1uJAbMsaF9GGH-uafh6HDWOnd1QsTddyfWCVXpfNVLqpR9rENiZbv1X8Xa_uJObhQrQI7LA6XU82rULJ0568MD5r9hOLxu4oBGATeZgw2zq4hGJQB8kGZQgNwG1p2JT4H0_1_mK9R9c9Jc7ywwc0DyoZo_A3JuvyZhxbsZkk1NxBYp0b5kMoRcaEHsUeSL6Q-5i6mWTvdeuRs3krg4Q7LEqSIMhOQcqoyNncC7UZlonYPB9mSsvlu2HEzviJtfxysO-tZapeRlwQVkJXaQN6LeeMpb2ujaBsoaMUrSCHRH7_AHNcmUfR6pClfuIOTtXWQWQ3nfZGaKdZoBlg8lnmLYgw7HfES0HwBxYiSbObnHcewvOU7WkFfb61_w_9tNcjW08tWsFhjYvxfoDPuqL2nKCLuubWdxfkbv9kQCTflEUa6LEidlvaBDtp01-GTP5BJwaM6gh3Zb4FY85ixEuUTf9CIdxcOPIgjBf0xEBgbJQxRG7mBegkPVaycynLipSQLQYySfJODVZsUIS0kng52iWLPWuPXWiVMEZtwgoVoSMdlUhJFJhOoHxJN-yB8ll13B2fL2NvDZ8cEK1Fs9sAqSIr2ileNDKyLL_pKnFut_xXjipUohJBeI3uFdMSWZmm_cNld_bKcwqfN-nu5FJVH747IlkO5ES2lfEHyWohH__3Xwu5VY3xDqoO9Q_3AA0h13SYl3EqgdcvQzFydvtpXfJ4j2YAX8rBL9984gNDcz_9WvbxqnjTs1rQUvdAkv1fL0SBAq_GTQSX9v4PdK4r53wCBXLCXdYZHWGQtxxwLL2TdaGOJAN6Z2QZP9mCR3lpl39x8DteqWgu4cIT0rvrTJ0ZlvEiZCa2_p3ww-O3eGf4eWP2UFlZce0368FYGoAElYx0WCLpi7EKEfVdMy7eK486ausDiMopPYshRztpTBKytIx2yLkQqCszQflSNRUYtQqxFTtxkvreD7IbUwz3rwL2Y3nb8v2URiUvuFgTZRFRs_j9NGVUVe_fyqc6u6fCMMe_Dah6YI8--9Gtq9v5btmJG_SlKDGgbg3RJkuKl8BeaJEvvZZvBc8cjL0JtJgjKUIAqCC3pSALRlfjsdT1_ciHBgCjZcixnRUbIYpPgQVwcLnJtqfMSNm-Hi6Ih4hMkiWRtubaEDVx0VXWxu15eqJdrA-E4TmAD4lz4NRdDXwL8bD_oXeXX-v5S1LrId7FD8abIL5UCSlasRUGJcT3P3A1Oz0GLHybn8mULzQc9XoKmlgOkrCLBuvGf_dfNYH2pecqYy6YQq-eRTALoMMiNCkTsJiQQh88zPMBr-EuY0KdtQ9WTsWw-F_J-mIm1ElKOFNy10SHIrfv3FMM_O3teLluwbICU9EWoItGyrStFDUfllrm6FtPvik4AAzVdi8h2BTm2Lev2y1INW_JpADFoTR9nqlABdGWZYttkQqWpilYpKJgDRNHqBIjaM4VE65TUCIn6YANPyuP41jN6iTAxMEhcgYSrXcvn9Gvc-auteG1F6OLSxSUHu-xiRfkF8C7usHQDnW2_vTCimL23qaXhLPxR3YIPmgJjzqh-tcuK7UOF0KOsqih6za08hET_EsQs_hP1VG5f9jaZ3qcO4YRgtuO3IL5IUHy2dw-bfueoUSZ6V_pT96TKOLY_CraeLRyV8bZM2RKpr2vNt8pfOhxY64v2CxFG8-YRlPwMnGdOmb15zmlii7ugnevN6d7QY8DZmsxTScUhwGdTv7got0IoRM0WO4SUCZAiU4jfGxgAKKIoPO9KxT_axJN0tdf3NBWbc_Yhol1yxeVDDy-BfRkGvGFMfIetX2FBLt_-zN1RqPRjcftdbskyuIXOz939Mz9-dAB6MRv9Km6z5Oii_PBrGoQAYTblhYD2y_vJTJl-qUb7sL1kOtBeD16nMQh3GB6OoIvgG8J92zohlmHU4oLvdnH40Z8nWUBk93pSgjfsw3g_xGm328__TnhSnApFG7MkIfUbwieARmtZcvl5SKlr3BQDp4uiAAIfoAt4jXTPcWZfSuUj5SKovDx2GIBAthwRqX7cKMf7hpi0casowzDoAslXPHjmtx0uptX5lGHLB6AOfl4J19owtHvGMLk-6VpJbrN9DbkfcpVwcQMax4vF0sLcSNcae8f1X2JwjMrnfZcrK03LEi2tFZgQDjLmgOxCZIfV0FrHcRjSVdFf3aiWuJTs8_XDo1FbUdv8ND1Y-c_Z_8_MOXhRYIDRwaaRtJleGQnsQtBTN1rsnv1DFwfd8suR8wpA7vBByx8lBH7QzULgdax9BbuKcaJFE6ENAldd1IVCgRRIh6MLobtURfKce8B5fxiqPjkr4l0mL3EWCWQlOAt7PKOHyNXJeqz_Y0ICKnbjBBXTw5PKUtxpoJXKQl5W0smE7JwMk4L5QDapxi55vI9_5CxM7fFE4QEcGtA08Oc4NlrVds445qA33Vo1mYj3suHyYZgw6_ylLF_pd0dNLlBqIJ5iTmHAqCUmA9musveduPbNEQce5JM8gqy9crzU__gcd57fpUAM2UNCdmAfOJ0TLu58CE5dkKjtzpYSWsBtUUklHHiy8PlGJedi5-IS80ZM2ddIh1Fag68AwkM1dxVzEY-Un1TuTAcTRGOUuxQAbtzlNIvRfCyjslZ3YpKrkKpjHGDM5fIT1oEtxwiAjtruaMUWveMAxlI43VkojSy2KssTKfmsDpgT59oF6rQ4XuB8la1_TR6ohdm_PZcjnPN6FYFnyB7E3FiyRd4kQdqwvKIgZcGLE8FRQc1GZct0cWqQ_m3Oxp7R7eqvEtjdAs_ya8F7y9O4VNcKaKL7mQBjvb6Y08NlaN2S7yUDTUiGQ5jGzvdc3f3DrSkgg4RQOycN9sDOgO8rQPvLb51ocmbYrCkYUqO3kWz56-qTlQ7ICvxazRvDJ1roQhIflwi-3My59pD07ALWDDRZ4rgr2KCaB1CqU99WQH0UG0IErB7__8tBt7XVyliAYkpW3g7Y1qykCNEqWkY92NOr9RiRQoZAzu_CvIgH46jsWKec_ZS1_1Adhcg98J0McyE7Jw15ciVaGHnoix37zUiFjL4RcO_27loNcs783DmrlCO3MXA7RfZVYqULhqbGQXxQs7Lw-wJ-_a5SX2IMAmR5HSjoaj8HSABIIA-8iyEYqAvZfCCaTVxbJ3canC7ztu9v3z1a-p5yOJlhSPPFKcf4PmNuQeIqlWiCfJYWmNjnPsdyQkf-4P4GzpyaV8puQOmAM_gA0P-GhLnC_d87wg6xxywz2GVjW7ywMTOCpWYkUdSCZyhGaGtNnrsuRr4Mb4Zp5-p2uTsZkNZJp7TrPGK-S9_MJlJ250dkNmp4vffru109VOG4fCgtwvOVbV-BtIQHDqiaIAS1hr86xWiMbQ7t4k4q4VXe9Yk9H3tb6ytj6BKc6u7I_pBA-cS6xemtZzIR3FJM8Eqfh2ntQeIQJZdMmJKPZ18eMKzBv3HB-pJ9DK5WvKoxPv2UIcEcfdUjOAna61Ve0SvAulHXTJ6aVZTorZ70mQ-dE33pxIvtSCQr6FBWzbqeeQZBHRz1IMlbhb3mQ0T0LJg9wrFdbbFu74SglVTdjr3PyN-UvamAKA9HRiqf8CB1mAQtrnIVnxL-muBPDK2qr4k8KKhjs0CsSF_NJRm6hZaLFStaTf_W4-Seq7Hu7gk3sMeu3d0klNMWwR8foG-pbtf1QTbayNIH0xa82LPgzm1Q7Zl1SbI9pGHKAKtFQJsU6rJqH1HKz2LBZ-fujKuYdDCKwSI0VSs2fp1TwlOEOdTyRQksqyjx1z1l4I-pLX8jDuYXy-8e0MVRNndhzewlvFYi7tuwby84kftzDLzDi3hgjugJXc-GwOqS0p2L9bluksAi8YSCZD7ivY_3NPG7Xz4tfS62-lgyRIagBCV7sRihBt1OssSpmnhM_b7TyA45djylyT94eY66L4D6QP77tcro24L2aaoMeY1GuoLTaezMEbeGvqrYTu5eO_C1KO-RKNzEZjEp_TxnZGx3jeH0uhdBeUonTqJeb3tkIuq2x8KOlamTyeLUmQXMse0Nh_W7aFAyml-7kA3G3qXZ0kF7AMLqeAI7oJybN-TnB4CY_mf7gxCLTcXdC5_mcmW2KwA9W_RFUy6qyHQlebUc7MP1NChymDSDGOX2l4wbY7Dg9xHY_aFEM_kEPhgo59Y5pfouBHA11WAyH-VcgZ-pTbdrCUw5N437vTK3lYGbe77LrQx05xev2sR6TD5NtlXW0dN0ttJvRTd-u9Gme0zOfqR829Je-HewYdUxeu8bsGDRVodatmF_sEcRksn2XgqgxK8hzqGrzFPUINqwWubZUmu3tpezf7xxN96U6HwcYwNcW-xeKAYZohSSpJAn3y2MtIiY4z_1hMU64mzD4XpMNMhRa2Dq94xAIdYYrsw1gImWEVPbOTxOxCRgSx628oo_o5lMFGZ6CcOSfonSpeGUqjjAwOJJMyABx9YOkF7hPK3XCi-KsozQNjpOWJvdzRFh2R0TtvxyBlP-2smG2HtNkkgO7J85CO0Em8YrwJl9SpTAAvGrw5jXfoiAjX8dHitM43WbJNNO2Yag30Ijnrrm2OZHH8nq7wAO0SSv-vYc13UQsJGh0OJgpxvD-zh5qnRiAp53OarmiZAahpDND5WNJn623MrEIRHfRl7WmxG5x4_Ury6Hqh4Z6YSC15tTa4dELKIE1Mv0cj96cP-zSZtEcI96U_L8R61rfQpxvhI1HA_Kjap1GO4lvW981nOi6r8QDGfs-jPzBuUUH0-7gIT_E16-LF2NMgr0kod7ZDsTIHjQGC6SbB4Ce1BI75bBqp5xz_4Oz3MHdyf25mHOa0_TNN39a29W0IqXPtgSvVKZtMG9ZY0d54SauIh9RiS0ASPSG1hWlng1jrzDJQJZLp6bgahKSul0irjNqm3Yn7ZDu9HPd1RxIRV-6fvEiatJfUCpLBne5vP2r3iHdwh-oMzlKnGGzCd8pkvgKL461cQZ4dG08fyIvCD7Kje70js2-_02NLIyJcD0uY0l6tDO3YkuEYOopTxdH8gMKtwrfUs9svjrYXb45XTAypykeSK5WET1FDq47H35Ec3VEguoAPjxKGcxNcILdYso0X-bLhpXcWJBUwcpDxhiaWKN1JkyBj16CXFCOJ915YWn8rcOoRN0cy4FNLCsZ_OG-7cXA_WZ9NHqWeK-aXZA3emXjrC_X7QsR0eLCr19K7S2KnZ8NryrxMuadRpk01R4JTvQA13M3e173GxA5YLZrHhFGrzOKlNmTUzHHLkbrAXkKhgacijuuGl0BRS1YiX8QkLEQRXHb87XchYrJmwPYODovKkM2_PdAcMyRKx8Qi5mthanxndDUdeHYZ9c1WRP5eKTuyv6xrRo8syCZR75qPEiXurwUoKT-TLugzM5MhRwq68xdN51QNYE8a5UtmDM8_BCuwf-8swoQb34iQpeV16YyObT87Bn38ED3MtKjQFKT-Fey21GIDAebnYHPFAoP9hXe-JO8xIvSzDjEzA0E8YlUByjac_gdTAUwT9_ald5xYv28gbmdU7jisrDgRLkXbak5LEZPCgE9uk6w8apBaaLRVN_p8tunXtvC4fKIL-oGR1qgdTQSACIhHttW2k63AFEPleQUg-x9fawGUnPQF9JQ5vqGsnzGbYh_14EwRmFrnwOL4ddEtQyz7i6XFSwvZCdEdYClGT1i3xXOrr-gXujrI5kc5p2L9d7Dr0V6NIAZHJBcymSEOBEWkskUm9Grv9fCNH4HoZjcyTfJCNIVm_FJwSfp3H2RUTHylnRp9m73sZ1oKLqMiXOhxYibz-X--1uRWsww-yjAiegcuXrXEMPYBHq-FeNR_iJHQVKMAgaBGUgG9f7S9tmnPomLkoHdeIlFuY_v0Q43M9miUD9AJk7us8E1OEtPWp8PVi59VPye2SvuMHmb0biAviP9OYYqp7A_JvW5Z5wTbZCC3bt_D3AR0GrLrFRM3BSvX9HJ7E6nz9bxVhYt_1ID_G8nbaxc6wH62WgBwHx-7fzucHr_4Qo7qZuDEXfOKPuVO0gUts_jm8TTDdtu_qS7WjEd_2BottCGwoiEbY52ojmGByYaBnsmwDEeWiYIeQ2mHmMHI4_BX_z0X6ix5GJ7dqxGZunqV0YGCCo_aRRQULSn9sOTpuzY3_R7MWe4mnlB9CFQC0GERWIUpTeXad9vEWQFp0Bv771DIzhWmlzWp_N2MDNXjnfkkhonnCkcNDwRT0eFHgPeQf8unCCxPPvvABpfFDVvtC7ULqyMcCPuIr3YDS7ZK4F1sQfhCpEe6uTfyd4CAgHRChBU_VdyKNc_AyXSO96-liW0n8xGGweFKZreLjiOGPhx2LP7S1_oBsOsUk-SY4C38WUrbGDvXbvlJKISJ5m2CFitBapLempnwNfH3z1sXaoUHd00JXf_NXwsoNnzKhIJFG9Wsj3E__YKsu4Jd8K9i_yZK8apnuk7OsobHVhmhHHcYKd_W9KOIrvRaFo5cPbZtePsm_FXsWDyPoKggH0zazFNtXBelWfHfyIVd4mhdO-dsk8uPUBgWpuIKtYcBtCmeqfo7F-woN-NXicfBIRPyXgV_ZUWRWkCoC3S01m-lnKvbBeTok-Fy57YPeDXXKFU0M3rfNFbk0QhMrBCuAOI-xR9mBodLOYnge2wq-LqeNqNr8OPslycI4jipXDKIUGTZRgbEx6me1QKe_iEoTSod2-tgj1q2lI3TeMZmuU0VlRhkZeHT9PQnoe6I5oP4MI2nLJ7CeeBAu2UoR5jAwOYZ7VK3BAoNsoDDuh9KmjpOC9HqJdTyQey_8KDxEvXZP1E06RRCeZNnr0bwKBEgmREvGwcNKS_71H8DUAVU7mkUuk_8ZlTt5LAjiQZMyiqnpdWK3Zq6Oe7wvHnEEe7xAmsf3ZNSGX64VN4222_rs2RGVRY36_zKZF1QFUWk5Ll3C5IwbxhA7-zjHma5f0LpB9dV_8SxUG_ARiwzT1Q98CNTPL_FnLG4bF0_B1RkFFXz8Cjwpwjlw5mN52KeckcCGQ73bLeKfoURtmYjWJ-ZoEhoUPWbQKDOV98VTeHejQSG0tjj-7Ys0kUJ9EaUF0NtFdIVqDW6yVnz1zPGJN5n7yc7k1Fco3x3sy8oKbSYD2pWpOK1KwnTpBmGhygF_lep2kgKGS2CYbjYyuWH-AEUuyYTJZsHmfo57-3Up56qddMCAUK0b8J6qMVcvo0gdBGbSKKC5Jq6h5ieM1Vu7SwqucZBtV90mmV0kz0R-Xl-QAbji7yb9WaugmwzIN44Esk9X1DqwuU2rPKEFTkq-sJopHnM5Jlm9ZeDsg8qG_20aNdfbxKogrdwAwFEzgzIMpcvbq2XgQkUg6npT3mOKli7453EdKWgOfR13CfMU1bVnOudNX_xklXA53HUpbgoJSNotNJ6Me9gVE2848fzOnqJXH1yI6pYab9Pjtr2bzNeEJEy-pm6XkC_ugrnRjAIEyVUFTslScVQcvnJcPwLxg6DTP6OXCF0TUOibKOp7MYrkMQrPWNFLUmHLI583Fw5J-b0hH8MnCTuCglJJ8ql20H1NO-0r8FsrQbYhpmRc7aicOrPJFk8OCu4y0ZeuBgQ8Jcvxj2o-atnAuW1o6Or8zO76sv1bPWF5UOV9leXPBdSzR87v7cclT_irTYS-q4Yg45nkDtoXyln9MNf5O9EJwzTxOIMu9N4S_9gPjTDeM093YdE-ATjynzWAkU7hauyTRNkdTZ1EPL1WHsC5-k2eje9KGYNWb3SGvORQZdQzHKvGY2YmqRLinnbVNjtDTj6bQQwvHE7SXSIbYzzzCmESG7sFQp016XNaNj9S1Ic_scmteMDQYq6n4k-dYouqoS5O5gyYor8zK5mVkwhRiOGfiUUx5jE_H0_FYs9Y8sJW6c2mBc5MCa0kDGKz8TRoBCISB8Sv3dRX6sHcpxCQ-76wfzMgCnHJXR3GvJ6MhEwSqwS3dj0b7r3CLp6LrfMNYiA72AUH5qsCvYNPnU6cpMbTOqf6RjNNgx56_ARHqsJHOtkiXRTj6AnVCOPSsZIQoJ5zJqyVcpzIoXoSQr6fOUVyJwAzZUMym9gPQAIqbnDYzW_0MHHe9HYLFg5xROSNHGc1jDwHTODqnt54XgR-PlseIzFNVxm1mWDHEFcgRKN-43CyPtd5cHm1bS0w411rqWt5pebNt0aMRt-zx2GCnkIXKLTv6Y5enRqVIRVGHERHfATYXR1ls1nOyajqPOIknnm4PKOYDZYXvF3ZX-p8Dp6I2uwiuje-ubd-Tar838dIK55ywyaCBG5jQ-q_1ZVILcT91lWqiusAEc47nIQNt6Zxtp8bXYUaQ6-g8CPiLhYYkLkKU-CYVBKZ8Dk88MoOmdOvlV-K2bD6hAnLiVoD2rq-9mwpJsff516RaRreIYImrWZskE8BdleUxpfMvDivcyapZoopWF0p6wgOMCCDtedC-A22ByEcg-SehmFTP49Aiqrrbx8RNXIDhaGRlZmuJPqUJbqtWXUnUrOdnaIlGs_vzusszhur91fj_oi_gkiXhhSosuzGH4br8eBmoiVEoZRCAgdKLp_wRUDTVPQoGeiVOkVbZ9e0OgYZkRqnkVvB1m9Q5reBgmqdww8QBBZ0nqIQF1bN2ABjSYVD-wUxu5QfBcd4JUojDIEV-0AHL_Ty9NRnIpl6O96nZdyn9GfyM3VaLaZKQCyTWzxZITPfNH8dN2QaJvo6oHU2dhVSczlNgrSc73w6G0_l9u6K5autzug3OOv9PCuA4e7Jjeg268thNvUReyUuzX9Vsr2iM6GOmQviRZAzPfMXxi4L88retMYP8meMMjCD6r8FiejB43G-BzHv7Eso2RPeHA-x8A04egICBBy30JIJjn0WrFUSeXMjPUDphB57ZDDkDNzW4wcGczUuQWMOAlmF-YlXHS8BYwAzLgwQrxbEchfN9X96J_piTUR47ehc9OpGs1U3RhLtRrFMGA-HyTdJreeidgmfugfq-xV7WWZX64FzNkeO-HFf9wD8GuwS5whdfPS2tdTNyZGR2WVfT5uyFdfNltmP9okYJYgdWGgK4rk7Cc3_fER3qAYOj8knwNiSq0okBIAntgZT1soK8KS4gwyLYbfPTR1SZWvi8skuqhtDNUs-2YUx8b1O2RRogs11FlCIiex-oBsCjanDVRMdGf9YlnPttahBg_urdwctKoXINxu51QiqRaARtb8Ku2xzh0Z2f2sDlg5DU1v6Z4aBhjhbGffc8iIyOb7MILScY8UZhWXryGGllIb8JJMt9zczAO9MnO-3X_7cpKgVlvf9AJ8a9PFruJaKNm9qgNW4TWJHJwvAq5vGiE37RXgS6osT32YPjO4NgBoEGqdRASiyt1r8dKo-Mxn9MEWXkgPTPomawTNFTBPAVgx4GnVAOU1UdcjMU9cP6UaNaBLUAb4SSo4r8YvK9HdrDwITJe1gEwRtqXlg6wdY9IWAWTZUovpLxxfGJGywuFvPSq4gDIUOUsHhPx0L5lIHCFIS3ThI0gyFyz3632bAZ-BfEOhM9LITm4qCVfCEmNvOXujNfCI-I6fYiA3aVlvfJi7fkw_NLDu6cSxBf-P1s05lPoxlbH4-sV30A-5WosSNoJNR0ycHilARmoUAcXCB-JOAT4Fl941T838_dyx3B0sDmtgMgJqiIsDXdAQU4DwgT-0zOMUkLmukQHvrPQq7t4YTFIZQU5D1gurFub61wgOkOXtWcc6saGsZJm5ojAWD7B5JtxKiMF9q2wKb4nN9AA17Dyk4eWhsxOWk4W4NC_WGyR-KX-E4zazIUuRzVvNWBH2XlqNucH15wTuyhCIK000qmOO77BPtZp_rdFJAVq5VLwlPg8SyOVHtZYsRs_-_dg-VFyt6H8ZWLNJloM3kAv8IHCoMDobXM5gDX8101Kes97DMq_-Pa96V7jmUnkpmrisPnarEyP-pf4rvboAO53l608Xb4SANqoM-LacmKq_uEaaCP0eVZIRiJbtbSUgQEQcfazFeVOcHugo3Rotzhlf6mX1FIOp9m8FTR4qf4frbDg18QYypQtvyeeWElk6YNwFO8AxNsbDwesxQIEJiW4HVnkAjeSFEBSVRqPBJ9-fFIovBtN5aXIpsJTGftK3yVDH2V-Gc77NOQaYG6taHg29SFlHIXcFwWVv0vAo--iv8IMZ3qVGxAsUdoCjXGa4h_skpA-03yYRiEc4Onzu9Mg8w5OmoW9NjVwigJhnPbbRp2RmAtLqqys6gEfhA188vxzY8uR8JCTMwFIraMo0L8y8h86LTQbZQOXXo_eSSHmaoFGaHbhmRZ2B-nFoKaAm6Sav_s2oSRBRC99xXEhhYGknlHWFJ1eWohhGCRxqUoXjQclr3_55n-aH2qwJ7ZxX2JNOeq7u_fdmxD0paG_30XIlj7t40VR30W3lcp0DLz9se6RbcOKHQjvrDKb23qSHY1blim7Y3iuHDOfIqOGITSRl44QLPeKoYmVQh-rYj_xk6DPmUHce6huKgoUXcZuSI_kH8uM4AG1tPNLkHeJ2WjrQSvIt309WJ8IZPCcsp1eYKKJqPHZglG6FwBbcV6mIZiVx46Mh0DFV5MA_C9olAOX1H_EnQYB-olM-_FVTiRuLCzSXX9MRevVdmcDx5MLRM1GuW4sv-5cnQKk44CM6PqsKBDv7U11NEjUu_VUKgpoKRN3Sngcme9q1Hc_NpFKyp0Rs73RLAnS4zkysIny1KgxvZ3OKl-aUWhrMP3DoFz3Uxcbuq4fDQgxiGur4sHni7Ggi4l1VqU-XmH268iPF203oDhzOnjVbqz8RB64Y5hLYs0kGUSfQ1SVd3Z2T-cKN9ToF1Lp10pJvME56KtZUNswbuKRJjKTLFEKapEbiGro0X87KsjgfhAHh2PBYSikhuB6sUeyEokBid6VpDwiIePkRF4To4DJWjlSJsfQ3AIIT_5Y9eBiv-YWCcoo4gKIYOhQIteBC1PxrzpIu3wPuqsmC9JvDaP-lVZmg_NQdLqq-0TJgUR6w2llK3FnJ5KZNNjrQSapqUY82qi999FHCHrZtDzcp5qOMQCjdymhLmm7H6zBCred8awuSRHzqTgmj4ijmGe3DO8NIXHNg0BLz1AZ8AiBp9BmTL1CRgpK1hGxv-15_dJfxzLQhMzmPawhvssvBqRjNcE2-M9kWL9x-0_7YQHt87vHGP0qU17EwVQ870KXyEzXJ-G20Lb1d2GgVzm8DYKd67sf9vZrIELsJaOWrJgAjbr39G4QEpXLYHVDeZzjx4NnGfC0jHZpF1vSzKvLfUmTz8Cx5HZ05bAVR3No1IwmWBxCkelG02iHSZHW-YZqA7oHlA6BUWbaxe3HVUUHqExixiSIqtUuNYWX4s3-_GbQ5oScVD0U9PxoL8g_2Gv-eo9bRlDFwlurh4RoKIRL_7yws2fbJaLbK9-gkeD2gEwr_ofZNpRv3yk_0OXf3D8kwjcgMFA5M7JFwcuB7izALS8kpsXEJmDbPiajtYJKjrov1EJR8WVgaJEe7Gn0UOHNnLvVJvDfpW01JQxOnAVXG3bxqRiJDRZqWVdtIpwMvLGf2rrv_k4kK5WAs7FMRyOX4EKJgEGHt60ngMDEx9IQDHtTwdpdUQjjfDoykNsCk9Dc_FW0fXCUyYWSIM6GReEhxUt_Gwc4qgz8lFKxSz1jeQyuWLPIxdeNBayD2e-wX-4-6z5F2_PnTsegEUabftk4s95GRVldYGpC1GVx90AWBVCIwTQpZ5OnBkmjnsL0YeUxolEl1FEPg3eO_F-1k2zXJq4uCeXrRY239V58qYPbLZDeDeKYWyX0Gbp0pA_9XbEFGSte4f4vHW27xPPgrIvqvAxjWLo6g9LzBAH52o6prGZcsj9OCa6wXZ34flmH6GyGhUm20P02vDpJFeCys72IPp0mqjzNXWfaUmwJqr8fWEjDDNd2TAKz_ZWAdVAx1_Qev7riURFOOF3xyTIpxSjaDV70YIG2vWJGzbEVbABLIKPcJXpeY5e_8pD2c0TQ0r_GeYP9BiN2nOFd4BCyXHbmRTRCyjA4dOZfFntVXDW8eXy6jXUsjFOMpgPpmRpf4bDMkidOYe1JVjcdi-ZloVvSTye8cQpmCw2cBe8D9Pva00UZH4uE1LV2IumEcR51cUppscZXDSftYkcWH1A5l2cihRFqEIgq5Tdz8DK9Yv6ljKF43gfwt9eBSljxuYFfaSeQQq2LsVKyDzkPIRIGkGeraU9K0ZzcI6_yGIZEXm6cO0-CwXnzaPqCHyqgPD-RY9XtRjHXQ4lq9fxUksHhH_i5xsMvUZ8yY8f4alEr-NZHDPHoSh3FDj3YE_re5DaZ4jypSOSlKXguBctlsYrQWeeh_bekYCC_HSmI9_cMC5c2pAtrDx7RdRoUmUlX9h7Bnd1WSSQXVsWogetKDGoU7c6pWWfMrR8JIbU2G4XzccWfvzMprkbpsqYSo57EgolstdAUa77dNyd4-VvBNsnJ6eoNiPLd48OOpS1FMu4khNJA20bRTbh8nw4JtupuvY0cMOaLMQ8YRKjyANOhF2QpgXO-SHjOTMZefzKKRFz6hBHCceUF-tQX-2-GfoPeC-UIOvtFiSiXp7HpYeri_M-VN5rZ_dZ-1hMzMOq79Z8mjdMkqKieOxhziTzfaFEDcNvIuDd-Ja1cRPOMeREL0-K4_29io_tu51gDRpETWXDRca0WDT0MJVR5RKQlbNK7kuafPPu5qQ0wfNguEpwHZ6H3p4Tr8g6_TgRzLhmHqQ_pZDuldnvdCBtSyTUwFLJYxePh4bZlA3-aZ5yUkLVsqhBSp_bjuIQQVuEIJSTN1JIiejL-o4wtnBkx8thVQJIi0p9yAYKikpeowFR0jJ5XnAtP1fuChBHlzjzL85T5TzNQyAuy8O7XuZ5BG3UyO7kqNdTGLXZ6JEBxV6RwLTIyCO40d_IG6G8Zeu7RLNT77TN9xi_MLM_lJVK4V2F_WuXRBMdwV1N75CfNMQWNVgGTkqerqnXzxLKG-OvOecbWFxM8Jehs9Ak0ah-JIgrA96x9A796eG3Y17dBTs7w_C-m7Ue1xj7nYPMXT9i0FEGyAmxYGWlC2wduN6arM_xTH6QsOa-TV8T9KNVz5i6Y7t8ZWQyWlsgEjKpgaJAKCmBbYpEo6RVpKQtg8kqLceFPfdwTKvtNWSQdX8i9HuOvcVrJTiimxL8xRQyuBvPbAfIaFNXNaXboWzbV8r6dRuN-SR4yQJAbcQOGue5aFU2M3eXh7RBj4zqSfZrTDktZv4ENawliOr1pVPk8GxBj0WR2nOhfkF9-r5FRQyATaH-b_Q3weEsK0Kq053I5iQ-hMDrT6HsilEgjnyRsnvefF10SNVmRJAA6abAr2D-4bFWSD3iMFr-jsYbkjbg90o48EULbeZSOslvRhXOc3kJ74xkN7csBKiD6pRn6xEBfBNC9esogT-7oIVu6tZmiCzFtw1Edhe5CncLLChhcaR_uAy2Mw8VuJZc_RfMUxVbCveFUOC2mPwxHPpIebY_g7NSoLa8uJM4B-D5QJ1CCucIZzIunIwvBnLiBCr_XM2lzC_ew7o-FtI4hHn0XQViHfbaW6YLXBzS23YGJ4HmNyJYOoce2fy4_ZMwC9dxlw3lSIVmRNV_XBYEwtCMhAFqUN8aYgAD2V3G0JpxNuZy6RtUqSEdRlQTjfaWA4Jbq_GJmroRhUhopsAhpMIb8WEKHGBfH56TUcZt1yFrQ3YwwybDbVe2oTB2nm4yHKb2YrY8fZ4P5Bdz8lLQTT6mLPqXAnwb_cuSZestHNhWbIfwdNqn6c4uYIy_8LJTA-mTb9Hj5NnbrbFkrSu6VU01hcwlIn45z6nQp-V4XXVvirTz069s3LcHV77IsfrmMvladXiuMaOMG_9caeITwYq0OOEop69JOXxc8YOskViihDC6KLEnlA-s_IOsjxGUWiEILmDc41iVj0bAGO9g7_eH7MLv8rk5-wPeV_2199rTfRZAm0rOahQua4x5Un4gKiU50ouEH4For4-FFballofHhNbxhNHFpyJ1Ad-CCGb6V9_B6mr0g9Hd93R8HT_O0weAvy3Wt0GI4dwUkwCFDB_QkPK56e1kb8aqPOKDO4SYAupn3X_WEqWX7MjeC0rEa_bcrJR_X4Xack4RhESkeEr_sCnqMWt1HKl-8pUOe8RJZU38P7zd4T5-r9dPQMozzkseuCoXuTxPEzw9vs4CJ4E6VNCf9jFGFaDArKWV9ADcEsbFyjT-mENwX4rfa1ev483NGL-SMqhE2xjRpaYRclhVJVb5_uPi9SCdrWwaJwNHtvQn_YnVaJP-OMZ8eyvMrik41IxQGliCqeaQOpztfG_a_Xo08eNIeQWCVJTdkGVLDqCVYheWhUSShofV-MHeYglpAZWFBpGn7TmGB1hIRIkNhtudWpOaGmPgrS7UpOgXY3pBF3G8mSu1AxMf2mUvJxxuk2v2k7MglzcwVlzl-ymnEPfaKzKVQT7oXbfHRRbIfC4gmkhxRTiuETQtZlxz6_ouvc3OrcWnt6_3fwAm7wyMM2lY9caOzLH-y5UnfUREfkb5xr53E3Vc4dlmie8LBm_5_HS9YS5GaiVDZdv2D1c-1L58G2lLUDv9Kr9ubb29TtAA4sWVWzdK-rI42slQ5ToE8n1tm6p66q1Ufa06aCos8XDMdCtRYnDWc8TuSJRZbTfWIwX1O1hF5NUkUTfEnbbTAqRZhqLsHmIhC8M85r8v_n7ur0JnINu5x8DRBbGcdV_DJY2efKYsXRMIL-9ovuBUM_aHmBHrsDZemd11jwFMlQkUpA6EVChLIWpAa16tVOM6QAlJvqA7DxzsS18lw5BoYFldIhLIhvoJ_D96vm-cwwdR3_cP1g-oXQJDp8tfxnn5Mlwg4O3ADJ1W_Z7xJ1_CswGVN7Vw4MMKf69N0v8wfhCYZDpNcfWukXMK6gqz7gQN1RGxLKsYHXl-FZhdSbIZ1DTJ4vNI_V9c_u_IGaC1n8G76hN5kvm9RH1i3UYWPrBpPkLiuPYpv9-R7n9AtYHTPcallaBP6tDTZICQEWn497wfyuVAJFzk83CO_-a33JygakVKNrOXJ5zsV72H97PC7-D2CG0atAk_zP9o4WP9Khhcy3xGO0_-hzQd2Nr_7tVt1Y1Bob1pRmqfmXlUpf_hs6AsMSwnOR6pggMuDZhrxbl0KwrYzvVnklDFUFDYhE7Zjyb99eNMrvM4ZuJOimENs4aEkCcSzY2ttN02CdGDAc6zXVZkc4Vxhk5r_vUE2dT_bpqDOvgAfb8mPvZlAgwKUKSef5SQEiXWTAgsCQx4Fzxv0STzg8h-u-cHI74asQLYkTxqzY3zUg2RBkQd4XyDu-y5S3y6BUDqix-A4BZpwW35TtK8wfDIVWqiykxtvXEIw5tni-9r8r2QWvWwwhJ88aqfE0Y1i-Ju1stapMLwZBZMb1t6TvBy7ZMADB-XOnGtjLHXYKXbCOCmpJbua0gaofy9kHgd4cBg_yBE_MCBurzjfiVm5djUG1bWLqMEoiHS8umrnRhshY6tsNuJNArXWumqujLOQVNe90H9jB7G2hc4K8Ga9AKP6CNObSWD0r6dbOEGkfX3gA9l4ssGy34XOCgEIjKUXIO_48Sv62wXlXgVrs99jsVgthPO_LX4K3YlG19LwCvo4QW7diR2vZ74W92JDbnRE47QvzJfvHfqapyfSqeobZ2Xaqt7Flw6kk1slgL4zidHArBYBo-r4JbktQccMo-8g-WWOX-llN8REOIOLP2nZlwYRcMLSJIk2KCIQb-GbBsT2eiIxzKObNcvv2jqxFLzlcKRrvX-KFVxVj-lSFKWkCi51B4vtGoYelmRE77vBSuw9c8R9imgRkAdAjlUD7XBb-RNzxlY_344Hd4GhB2Tl3t9j_QBEV1RrFfxzrrZnkRdJsvi39JZt4HrQ1dUIk3BxTdhb0rI1lOFadh_ZqY_2Pe5AjXcTvKy2yGnzhkzdrH-R7-dlb2j1p0Fa6mOTl_9Pby_X9xW3Ld-a1eEoONSj0A5rEGTAkm3eHnP8GqF3wQ0tG0MKeAHAl65-_NOQMizJncO5wHWHpdvcYHyKW02RbE3S_7Sdmx5J8VQn-a9rg_A9tv7mgiEUyQqwZSyLnXR6ZWIoXixzjwpfAQw3vm7khogAULvcIgD6k8gRmUD-GuVgEkoK1Ex6gq0Gd6-zgjmoHF27d5dEwT7WrMteGn3utAQaOFfIpkzEXk638JPQag-jytFnQwI-cyz1i4XCVE5nUcQJOl1W25tOvWJnB_2615hTPWg3Kh73o8yhAjEWtSJYBDMiv9l6F0K1XHx524tr-dhriiy2An-C-YStlThHnCEBX1Zx3so56gbgDTgw4HIPhLUAOtxwMBQm1qHKh9k4l0FJrfYGmdFNEL6Zq3ln6cqZmgPnDTtqLTdeaqEFbtO-UorHA9wOu09P-3ssvZqyEuhN4nn3Bwpkre6kp2Pgo_xNLRQd6XxDnkEoLafQQ3NVUqxfYOp-RF5W21pFDgAY9xQ6KS7QnvvbB5q4IOKYcupGvPlu6aJv96NubCHniDXEQEZ_CPL-zRBdNVcYmU7QZ--GSDNpBVPdRbmGPQVB9somthBCFP9csERgogSijNhXbOCXc0sW2Kbc-ac4DNQJSeb8rAYtBLoROu1hBreRwgsznv_Go6tVbtC_MF2DkVCLWczua-uR2JK3DgqwdyvTyy_Q06MYXSzjjTroQEsAv10VQoM22ehKKM76otjsp1h2glKdhWfLOSX0Lsa0fy6J1kMPRI8OBVN9BXD4xjq0PC7LYTo-2_sEibVcglHe_4tIo9Eupqez84zTE0HJcBg5NucaWp8_GL2p3F2_XkXDzZMsMr0WaeW2c27l8orr6hziXAjquu7xB10VJs62h2T-rN1ExGYcmOrpSXq-s3y7YbKccghEZHFGs98q3VIV0b4gO0g1A_ektcBrV_15mxydyD1FErIaTvGvcGgi1ABhI-tUlzq-WMR9Fszdzph9hjY_kqcDuWFFYaX2_Wzc2swLDatXiwVMu5IhuG8brWAVilQo4BED_JU8Pr6olKJEhj71ccJEFPJV2XnEiyrsqOFnNkx9HDML5nIbvyQPgTiYAzDp2t7GFLXnhF4GZJZr0ytEnMM8OHZHdtUxu13W9nrf5upthAjbZn9qVMHvgTAZgklinKxOQ2EMz6GS9oPfaod5BQa0R1G5qwyBXo_6gs0VrtQ1Pcn2JRsFduHhX-JZKm9UJzMrZLhdw03TQM6hNHHjMG2VG8nPV1se9wi4GBFDHVK5zJkz-5LV2hBstwje3_VXhJostAdfKHmwIFkui-BN1DryUp53N8TkO4GZ2mi_d9JhCHcTrkISdf_YcP_9V5cEvZ51-cLTYV4ieRo6rZOY2-U4LmD9gDlFaU6VCMYcQlouEdWGrqmL2ehNHmERvYKfuofcPlqgCMqtn6tj7l2dE0dsz9d5Xj3aR44YnOuAWRXAYGnHGtqfP-NBBenG9j-8N_OhRx3aRZzbKDzCXR9_SXpl5ZOD2yOSmC2LKdRjY7EgwN-NlBFfIxzEEYsQNEGFQl9IVe9N9PxLezpqoquL488C5YMpMWIeaZX8ptth8g4SBpvBG_A4QrdpKVfSu44aGkSTux8N1TnxzcuDhGclB0Ppss27ykZBmGBlouXU3f5uw3DOCJX0Lpw0QjgM477EHp9C5hy-npP1G4BnCA2pY9hwGuWOTtlbdGiJfz_hd0p1a_Evavup8ZAPRIwNk4wd7G7tXnnldu5a9AO_ARG_zP8vKVMngBhzHSaq5gfSNoJy9YLOxBofrTWIccrnLs97xVCWNYrVLOMtRUXVbsO22s5yP6Mhc7PnYzdJrls8PA-NPnag-F6hdatTfk0dedVwscAI_AkHn6iTiCwpiyFSqhBQ0LnwaMTeTYnL7AMS2F-fdwshPZ5rvLtC8wRrONh7XtXcqkHv99bqa-tfXjR4G-aFRZAph2u4mJwtqjGv_dD2GJoHrveEYPz0kw3YKawWg_OHa2bq9UIdiRw85MvxfTgofO51qk94w8ByuTF-V1M9ugPNaFCb9rTpt6qb7R0ylpuD6CFc7pH-8mliC2AfpAOWQi7wtCOlF_ZiczoEozeK1GNnHhAVHdHOsuI8dNeoMJ74RIrvbW3Dcuh-uPeO_Zj5ZPus5gUiJFys_7o4utHTYOXRz61vihTm8HrP6cCwvHjqxcn2O3z-d9r6zjA8yQsYI7U6O0JStmVZGlmq9NpghNjiVAREuvQwE1Ygzqqdiy-uZc2cm9pvsi9-edPQpggeod2wNBl-XJolS3Z16htBkfCxxfDXqfxccwhpGMMJEMA2E5--S1q8PrvkqP94_qOijPeUL9Gq7E_AzSC0XrqAW6JPFkjAxVo1U4_90MwE7DQiwbn-2eTcwDJVXG5Zi85vVSkmTM_BecWbJf9Tp72WCMT3NnFteR96L2Cv8Z3ohADHAZ0tw2RTtusD6J8D2objyrWhVaU3z9BW0fVsluqUlnFIYHTY2WDDlRbC9vUVaguobIxSDJmtZACcuA38lLO1oxZJUv0cEEE7YBedTElxMP0CykWxftmCsyTuVhjM07OFnmVZkXF0-GFDJcpr4cWtHUai9JITIHg4qE7WiYjYIdEdbS7GJvDoZj3iXasxjbgFW5EufQhCJaZVOR5ZOBVsM4i_Oooceom-fIEmnlkyfMgWDqDN3By4s4SlprTEj-S8xEKhcim288KhbBd7tbLacKsDuwSz1zRzx6tE33l6N_wBYJnQJ-MU66P_J829S4wuoo2YFKwtUqtVsO0go_zR8NRiQwLtWt6S0tJ5BkrJKkryDTVNrJHVA7eHrarKor1grYBhrIH2TwGwktOMWHNY-7uUktS2gEOVmm28VsL1xu6A1XtukrRgc03Dq7fg9G0JXQLkjcoWFt_Gq2_QQNEiW9rEiSrWq8JAMLnzOLZaZ527V1oMty_WLxHSyP-O_6IpRZtUg3GVc5r39vQ55NWkRsA_K59clZUz59RtHv2i6HBbISVoErak0qWRYCyY0glfZHxD4AMmTPdgtM2Bs6nKAKfVAuTBMK76MIV1AKsRXOUkOLTUZN_xPhafbafZZFOZrEc5MLTDM54tLuoytlA-e0wv3T1fS01fUTuLDVrouyQcB45QzNNqQH7X5hvCV_FVbBHG8dhD7os-BtgwOvGmer0Wx3FbOmh29R1Qs8dP669enMkl8fs0P-pK3o36Pebe7RR9QZew7GYiO-kdnvdj7gxTbMN-9ZOZbtAYT8oiylYvpL3d0DipJW4xesyNmyxc2Kt2Hhf3xHdk3X17ImOUfWf-OOQ5eAYaqMx4LKcfCtl-qYYZq37WVdr34VTYeA4d9DXGlIMsE6j0_0tHWGWOYxKLnI252BQJ_2MxJ2hPQxMLh59WwjzCsyWncBVaq7esUCtS96zassf0-S1H4vjjG9V9mQofS7eq1XN2WpwQK2eflY7SdCQxoBc_PlBbcXeAndtInqarhvu5668HCxlLu0oEsAGCKwKnUvbmUZKKwxHebOdMigHqyUU6FUIDf8JV6HPPZ1oF4rN9gg5Y4tYzjWjIN9Hq7DJDuRPBHt1DxNeO7BZumY9nrVhYMNzOhp8peC1k2MWVezH6lueF8RNvjDg7jJgxuCuwa9mwPMxRucPLI4GKs-QJ5cVOjFFIh0FI_Ctf9aKCTHiiPhfHUTOcy6eNFMV2NVIfPK0xUGMotC_oGHn2o2kVMAwwkhlXZ6-1yoXIbNGlYUfX1f7m48eeLMygD8zucij5hCbUsh_nthj5rcbIqvKCrpT-O1IuvKsEONEDebncK-33sDSXlx0jhqcU52ztdLpkRykcp7sSDEvF6NWt2cNytpH5bUsTDYrRkSbcP44wtjbss5SEdixAYEzOXk7RHfWnuouYLYYz15vWVjGw28peaalwV2bzmm0MbleP5GxrOcF920o4PJFQAbbZrqnsQUm5ZpoqXmt4-UmD-vhdrmv2Zl62abU50shzpmuDFX6VlBlLVBAV_5E99qiXeVNBQrJWiryCHuUX9rKeBqoOq7Iblg5ApbNJq5PA_GxdvB7p2uOUFKeykXUiWFpdna8HOanRwVTcItOF3oBnTS4nGGikKnksXWUHRiMbuK82HSrK6lc9kYNrl5n1wFEr9JxOObXzSHhai7dU5RpBIE-WGq4fklbXS5XmgiCWQ0NXO74vOBPFWWoP575wcdUcX1rcy29LV6c8Xfc8CPC1xXIR5iJE73oz4NQeyT3yI7TzyYAY8kHDHdH8P-uHxHAS6TKfyh1uTEHKpEHliDZaKNBJngmIKElQgMrjt1daKc6NyOuuXOFkeJlNwS7OXVxG5IgoM6gdMf8EpgSMDZ7idaygMKMkDkgGrGIPCw2h9qCzFTH2ZYmSGeYy0SPiwR5aL3ebxQbPm2j_F12oHOFrXjlt74ymCGHr-vBHmvoS8zUHc-mXJdDlVKpkokaDpT5R8n_sMkg4ooABKpUckrqTWox1_ygYPDaVPMdw3S1dMml61v_-NdYGIt3VZ-tBPSIExPOIzmrcYyev5cM_dcqv3QP-X3LVWSTr8CYyVXenut8fIatg5E6XYOAEVXNnid3FnWs81qXMYN76SNEgaMhqrwGV0Xd4zIe6OJY91hKfq32SvZmtPdSoO56yYT3N_l49CX-CqQXFrGZQWwbLqRAYsUxGizr9Qu33isR96T63SE_JmoJRrh-NvaYcSABOQ_nJeXs1ISrLBReRLst5RAeKbtLPYGrxu-R8GCeT_yVtvwsSLBofmQleeGfFrWuLnQTtUWQEB77N1qKoGclaGKOYL5WgV-PQPK9bhZ0mBUHYZPo27OHLvctiIGjUoh1RJ7OluF-7EH40uqIn3CglNeFB8OrkXPyKa7ahLatlqQu3aytGVdMHrnjQLd0Iot65Ppfr8ElMeuVS715j-9ZtuP-Svmnv1mOJaB2_VpbrU9PwpwYTJ3j3pg5JUczCjY_r1nJmYF0Ip7-tE2Y5oz899ga7ecfyOTvv5z8ig9p2hOclgfTo77us1kaUz4xhsdZzo-ORmkeAdwhmNOVcAcren7VWaVjcBKPelDXFrLbVCEj5YiXSScd08wNOuFGRVM8CIaGAB7AmCmkA1HZrHfdAXTr1CQ-RAORsy0tdbxp8jcFjCmOrNmBa_H7TcRMcS-G_9Nt7xkNEViQg3tvPAuwU63WvuZxM_crq3b6Qd2jY36HUH0HjkTEDnXYXNlZDI1aDfqEmM9lmwke76mWKtH5ft3t4baFt-S8G0gwlfxsyyZg733drHm04lYwnbh1fJ9KvV0_M404GyDux2H4gacwI83CEdl6tQrF5kXWq7jquDKiWJNq5OuGGE9XjI_xgctAC60iet1jUzyXmf6x1Bl-4T9UMkRhWyVTwj5Ux2TAAhtG4wLr6Y4oKphufs33sJELk2STO7LoUDeiqS_X-2Qjzt-BqFku_N1nyCTjMSkKBW-u_j8m1e5SmZAerWD2r-q51puzOafUkp0hIG5GVnRcuVQbRLOrun0MVpX1muVf9Yg40CxdmrMOxP_2BkaBNcFeaYKo_TOquRl8_jGjMuQnwsLjxN06pmsKwOGlhjsGiO3l5ctZyHkOjVgO5GwBNFAaV6i-Slux8NZ-IYMetzaEspnEuQWU_aBfjsnsWfd-z5iucMosehL_qLCubwwrx07dMZWzjxgwiQN2h4sD_81SNgPjR_sSOhEF1dnsOxJeh_0KDljKDeFiCe9renR5qiu3dp9srpkbK5SZ_rdgq9IdL-sCnZb5B009C-JHCrD_JNU9Am8Yu35zn5RbmhyyhQ2cnndy8Xlu5tc3DmKAopNbkOMZ_urh3w1ZfNxccmOGYWmLvj52Txkdd8omW41h6NId_F6sj4uduWC7Zr1CVpup4-2p0HRnSmKHiw4dbNj7ttRbM2gII4Mc5k4cdk4GXvU-MzUC11E2BhtsM_Ys7Im2OElWaaKLmMVrNg9kLAPT2zFdNPCgzfqgxgMPKw714XbH-UGwIO2XUyalHqUcsVVk4d-YBcq4qy0iPDcj5hwIBlzZb_3Sptg5jW0yRCemIjlEEmpMpFByC59kTYB2rqEomH-VcehIoktWsDBuvIaq9E67MpSrn0-sV8lw6l9XIYQgYK8PeVGgkm_Ft1up4SSNu7GLJ5T50pqIyH0gbkG7cYuFwicUNm_CNYXw5jUV-t5ueWEtAlXcAy45Tjmhjs2j1rirrovUMhCRak-uNPkD6iDg_9_ib84b-oNhrcTAQnog8qIk4rmNFzbRs7sMYpt0NprbX49j1fGJJ5WAx9a1uR2NHBAYGX1n6C9ThmMTQPPmcHXzYrwEQQuMOrRmJlGU-j32hF7cwQyXmv9VhJyDkq6esG0A2aMoZ-YtbhzDpqeL7f-EHzt_k0HfVbXjq9oPPZ68ExBviXJ9YKHapTf-rVKPSoRwR9yKlUcjNSQI_SytH-nS1SwWoK7bYFVhDOb2F2ruvwO7-BmAPB7XycjbY1PSGXDy_GQbdftHRawcYc9vc132iFuUzAH170SydxwCfc-sMpEf2jpROlktiwvvEx1473dtNRVZ9UYhBIqO8XncXx_vD-6mtnqoTGu6bZLNmv4j6O3L429CWupFfq3lA2GPmec4jIyeIkEGkevkHfXrR4fAWWzmKS2UhMaFeyRytwn_9aeKHfqUQMUQ0pioRevD2jzfsRZQCJQoytSoBneLx9x8TjXNHLITBkcInT7HbuF0S-5jOQ9Y9G_ZUyZAAEu3hoypKQAd5pk_beaMczkWz5oDpxyhDhNfx81vAml2UKfyIkFAH31gL-SUOEj3xJw4nugmxrk4NPGSCiMGN4VFGFE8sF_4n1Cyl5qxiCEq5lXva2FmPhNLgSZWsbTrErn_r7z45eoMmF6dCEqHLrxwmvxDoW5PN2k0jqD7jePLBgLeWB_CC-6iZSB0bHFA_eVhDDxWRN_KUqAtGnHW6Ztx_-A2d5WTHuWJPhQ7RfHOZzInImWauI1LGTaFvOheM5AU5pVbXLuJqwlm8_vyffF3RX6kyvysbC6_L_mRij7dQ2OTKDa1EiixHnz1cWNX8_xMkz9Y2dihJDPbHgc6N-T5Y_5yXZ4JLO5cM3cNUuyoTivAjreOFzsyVVtL_l0vYogRScd3jFV_ydHGbERGqOcEGkFCsqtMeQ7obXRIVLjcjBQp0N3POn595o013cSmeSEbMoCvAzCw6FJTg8oDX7ac3_pQ9jFo2O5H_hkotwywXWtABm_6t1H3v8dz6BphwNmBGXJakHjVbs4_FD-6dPV2wlt_zi16F3StmGzX-g828Zp5QEatewax8jlFhRZZELfyZe-m3ZIcZID0ulyl1ASinWvAHemECZ68TOPFJviVQzRbE8hQGg0ws0quTOOH-a_Hvi7LZwLyWFjyDr0A3FeESiOeuvJqD97nhFFf9mIYKJ3JMm-TZepuODdObvBqYTSEW7_ZewYKhzY3piTdNQhVr5x8nTHKypRjOq-hqWXGzwf43x75MHlXSwlymcIjYlX3d5XE4hDlRGWos83In7EZVqb8NtNYX_IY8rnwb15k6Ee4sUv1yVvF-T0wx9Arjrc4zB6obt3qkuEx8ib9GKyV0tsOE3PmvwzZXJ1eTkW31_jFQ3PbI9PFpmtZQ-mhjYI21w01zQqazUMr0wyxsjxfeIxLaKjFIlnn3BBGksie-4uzqZRD5bTZ5Xd_vX5I8tMow0BnWYTNjZlCg5XQqN2eKrPXh3yAC0Bzuw3jn3QysJ9yaEoW4QxQpKyKsIclNTrGixWlipa1h5HUQaR_7a_axnjgkjOqp6Y6OrFOjEtfMjpnMqzKeexAAQcqK-3hvz2P--CUN8EpCK2AjuJ8vJ4ImyAUXjBD9PjVGvOxlSyVg0sCV0G2ijngvpIGgeDzW_3_CnqonHrf5RLjU5oHCHGZG_L8lNceDC5vkQSmsTgrn70f1QS4RjnDU2ItMkoxk9OxCQ1jK2vsqi71eAOe1BlUk4tL1YH4whpEQoZQ0r88LdefvgyWWR_JkMLe-XBGeB2OwQZK5vi5vKvVA0KPox4iEMckY2sweB4SW4bUxlyvJzt0eDZOZdMuOb2n679oVuz-2F83Wr0uLLU6izpxNc5POJ0aS3QkhpD3XICeNOgmcQLWa4jst4Q1FMbSNb7UQLVRJNF_gDM9XbiUpJbUqz0r2M74M-btOvaEnfTWF-kUsHQGTHYf_hYcTLS7VVJ3uXUUgpzJXfMS8v7BA0ylhd-hV8sHjMGDWnSCKr9iYmPEF-X3NvhXv0x3KMcY1EGvZcZNRQtr7oBHz47IkTUGFPygbIPWRG207q6kato3UDJj-zDQaK0PnhhH6KiKMSlnAwR3KxYGBcb_o_ypNvVyrLtbdevP4n0U-v7vPnohqUJRYkJC56iofy0YBVqqOZcRfy3xvsRuG_rxmV4QpYKZq4MOrs3MaE0gdgBG9CD6U0LWBCO-hTzZroakjlLySAi0lOnuGFpYkMOJoCHx61zmoG9yV31d34EpVqUBFNqmOoDCYw32NiQPiRxMPSLiGRdND3STzoUL7Y7HXzcVH5gumAxHWuCQinmYPhtY4-GKN6VW9mLUevcVYfGsZUZiUaPvf0tvpsFEQ7-iFrLAtQedPZD1uIgl0ZMpvol5fotTbGm3EJ4aLVtLB_FBw10bJWdg_RharUePwr8dj_ife0GdJT98V5lxREM5V-CSA4aZsqQEpHZP0PqPO3VcDiC33SH7Id1f2jblVwIV2-mJ7nLRZFzM7Ha1JkLm6tnpEkbnhKcTWIT90v0DAlJF7YNE-pjnTfPG2kBcpnUPZX_b9x4bXwAsJdKeRMxvsCari0Yz4OJFzuy4a7F5MSk_UQw7mBBBTGXHDf3LDO89J1npmRGERamMtVY2KiAp2-aFSzlRze0obHGRHknu-yR480FBUJKpJnAsVeGfjuASQ3h4QfgmZoIk9UfDkWWEmOko3CZHn96j3bCr9GyEJazLBxVtbWZsijW9lMmK-kHfzsvnjH-ZtNA98NUJOKmNbbgCpvq1fFmPOgVeDm7FNS6xQ6GR2KAssEHi1v0eiWLoyi0gEf_IF7xYF1XNlXL4QBBCAzhllILgps_-82xIhSeY8u0h9y9mh0ECt64x9hxEY9ODl5i0gM00lJ8q44QApXqUTKaBXjib5hfTeSTW2hXbQjdebkrM0IbBmlR8I-bS-JWO7IHOt-uBzHYr6gU1tGuLsQxouaf37fmJil6I4IIUUZbXKgxqklXsrIp5E3VWi9-L5dQYPOa7Yt4HYgfYaZHuF1N98G0Ryge4lMwlMDUON0klHbd3f8cbqtAUrbzrGr6jXBcr2CcbOsLORwSv8mRNKKVu5tQ4hF77MKqjLWHBq1vE2YftBbpANtmJ8jws0RT_G4Bcng7r30zknBcmyuZUJLj4bmF2waVijfHegVSzQczuY9nMHKdJWXcBSznqHltqysbuUZIzl0gHtYHYVG-tE9uXMugp5xBknkPK1PCdxzxV8ald8GgKcHSFwIi2ZNpFQdi7Q9SnE5w5inrzqEEs-BNgzpjp5nYewrl6xWLJvfD2LXgwo4Ybw6l_tfMeB7-8_fMURD5A0XuHYm0v6L3Htju62SZRfSfYiUFZpV7uhdDaGHF1K19q5OHMDiUIPlCkVJJKnbau3Tb5q4IDGzGZkaHDKDsLqZSKYhwpBtdrep059jMLnGh0MPVT1GouH8byz1R5QX2pDbRxF8sSVncRLWRBUjSCik1xbW0Lp0YXVrwMzR9Ty6rCwhFGOuMzF6_JOXmr2t3Kwy_tRMWqDEa0EnQFbjP8fQraFVAZzDYm_CYMfmqUCCmQHxtKr2_VhjRM3hPvzH4dajLO0hUH3sF9J4M5njpAPiAFORt-2QrEHjSbiv1y-LXSe95n0aMrKAZmz4Lu5Fo4VKQ64MeaBsqjfjmNYRHyrYoSB7eE4Uny3_F3XDFz3PkMOfVM3uqVQazzucmpGdDRLwVCqQgNpBl8kEjDXpwwgGmB1Avtq-HGuVbuFe_ilbVBBXLlo5w2N1bk0W8yFZAhhpeyToQMwU587cRYP062HA5EmP8R_5aL9NKx6XEzddAvsdcEXRbsQKB3UytA_zCudyzOEgfpBnTryHxLcW0z5Kun2_LpmPRte5ZPZHxjqhaK4_eklTfXGhCACWJnUHhPnpSOOgIhTbVUyH8CXcdrILyugQeZm4AvuVtXHGn-y92qElYcAf6XZBMtMRYe4CZUqBt_PQ0VKajvwIbvC0j3Agd14-w5Q0DyNsLnNss8uef-6niIBGvgUct1ZsAAR2psQrALO4TGwEXQQQGCA_oM9EcbnWRLnhswggaptYcajvuGQ3qNLE0rhUTZ64XxB03d_E3zN9DVQjGAjdZhszeV3KlWw3IPyHXYocantAcV6CRg-EwZcoNdK_QreeZFAnJfUx4OFWR25Rgk2fiKaemJBiw4SvnugVRbcfsdXgnZwO90JCmK7I1maI48byXOHLyZhHlOasnQ7gMariZZfHkKneECAoK8nGY5TDfuhvTtJ0za1_77vhbhbVhQzsz_GOFDn0JO2H6HSkE6nVHjALanqYYPaW-GWQP4A6uBURo59MtOkMbmxEFof8w-5RAhQZhtWcSR9cHi3pKAPJi4LGKxCOM66Xok9r3bQWDoDTreJvh6iqhZPWelqxAh7O_-Y5pcy5TEF4ueOg_3rsKIAlNPPmAxN6AkuQk5Cu_mS_s7KU9C5Z9nI_tZXytomWSjZPVaV3IWmEDoEZP4og4PTimVMMfj3yJx7KEvJRLrBKOVUzXiYBOhwzaGxtJPtkgFS1dbebL3j3F20QAptZYDgnnPKS0ddwY33ep26a6j5qn1T-FTitdXRIdBAzjlBMb57wrXmuau5XlOcqnWHgesYGtgo4S72q1832Y7gU2kI7AS6SsfkmVq8kVoNMlE8SMxFioAHwLkV5Bp9JJ3XI0m_b-MqR7cVzDaklA0Pet6fGswbbZoojEnHMBWfcSX0zf4bXyVGzPWqdE19iZ1kidN3-vdYc32YSJvFRqfLqNFAW_SI_P9BhVPERRuMMbml5zCYz8V4qQhGmt9JHXZMfJD8lM-f_53AK5gWBxnEJRuRAUZp3Ofy2EXVa-MmW7WgQZkW5zCEKUD6JQJY7JKScz-vsP_Veb0gBkKZCxlmFPFX9Kvwhbn2KE03DaP195hv4zcQLO975r9ovRbZyLyhiMyaTIUKUSKbQYJyjawW4AqP3U9j000uucOr0V-_EabUAHiEZUlras2s3mHtkQM3eLdVRix7rp4Cm3jj3QTPzgE6aNhGs1yY01OuNcLv2F9DFK0PFsvwK2ow1TXJ2cuaBFpBU5P6yM48KosuJ92RzgLbOQGVMD6gUMKjvWOGuV95zVpUIgNTQy6W8BCorgreIti963D7TJQt59NXIxN14V5j4_LCoJcab1zS563GaZTRweYqDnO6Xgh4ZKDoeFW2GjR-XAS7Wb4dxxnarlDk95Q2n_tMO9fxdyIgjNoBv96l5fRVoOz_0HNVwipYC-W9k_ZzT0nF3IRpkhq-z9CbLsfSDG9J-UzvHnAU-JeHj4MSwfvR5F90H9HaRkwP2EuIROE8smTpjcBDl_6pNKQ9oNAFqyc52TzZtiuhxEVt-pLKHc5ssLb8GhEZqSBipYHP6V-URZIhr84RD7Uh6mIV19bL7hbLt4l2jKVe55b_BezJiJcwHuNvZg-7beUcWu3zCEGpAzlWtvFyKOKC2U00BTTT9WU84cZPKcw7jLX71-k7xZeW88zay_gyXPkIwCygqoydJiu-P9839G1MgKEjoKgjKTxug7CNS2XJDObJSeM9NdC46d8PwXSotPHW7eUl1wHG6J3E8ls-PY3-Ta2kiQBX6M903RzVTqdwnfhgRsOFrGcRX1klgwJMVou8-55cAZMYxJOKHum4SBGO4Z5qVEsENJoB2XmYQ4qgLuDf78FFYGr2mqHe2GvxyYBOYRBVOwDzRK7mXNEdXmaJ0HkUX9w0XXBZ2alyUEZOZEuPojTbhxd7g0EhvHSHvujoqdJ2mu6MZdLo7jNMX2pWO142pWy2LC_zI4fY-8Iu9c-flQGyz3CJRRSnwfd4ESAOjCO0UySB45E30RCyabMjJ9BgU1VCXbTLDTDzfwvm69PUotNyExnx9-Hf8Qwo_1Qkn3tl8y4ZfiF0_xN57ZNiBoAq08UGo_AalMy7UDYWqpEL6uTp6DionS7oL-oqPY2D8R-nOy4JK61vYsCBBaGxnee-8ukrfkSsRBCKq8PXbTZnBzHvUfxkupL7d4YXukoB1lfgWndO4rls5cNobUu8zJUs7Y0vcVQ_1LnjdKRLthgpN6bY0y7Z3fj2RSvIpWiRgIbaHi1CTf7VPxeaxJjKtu2xm0bCQ-M_J9Y2rG24sPqg5WNawGGiFgm5eqcWafBKp2CQe8vbEXjyI4ycRta_GMUILk97ByrmKUECqtutSOd-w-VnVlJupsGashOqBHXNdWm0yut2H5ONsgxP8UBItQsptqkoCKv4z9sQ3RjwG4o3tCEFxKia0Gg8J0n5DGQtk2bOwkRS_fbLdQJaqrgTEFawSKVbz1Y_erTDN10jNWqbqvTasYrj-3di9f1QVy-pYw5fcY8PXQRyhGGXBuChvlg9JjISDJ-GPjMNH6kFltNhlvii-O8dj3h1PAqxXAOdUa_U9ghm0_k65QkhlgSFbZKhe6bU1igxiDeV2A-PU_XBiu-r4Gt1sPH3JYp35mYbSwWuQtDYVR2XRI7R5TR3Ixm2VArXCRhHPoWh3qcLDIEghvo3C7oGu7PAscgyUWwwmhVySoZMFyWRoGz2utiOC0tcyVLFNjyp1F0HDtNl7CY1mLrHBmePb_NIVseqqhI2_QHNJjPLzcHirJTpUz-EQEV1UgxwKcCOu_gCmggXQwtFnwoVUnNgHimhDmR_bqMwh8EU754AyokdRYv0bjvBT4y1Y4CQFz_abltq4qkaElGbL74gov4aRTE8LN_t2HXdaBO8twfGgeVf69-Ocz7HTKWJY00WJ_9FOFDcNxKzTcKdxAcaYhDyr-52H0RB1foLHHyJe3oXkJrNVZOw0lVmK3IQ1_e9avp5EwmC3SJs-zQOFnlHRvwJylFtwvuRApqFnS_of16Vu_nhsbC-eb4_GL2c_eTnjDgZdTmVbRInXVUeQmEE9AFFb15fo3XMMRsupo8QfcL4jr2_x1Xk4ATKK9YhHYbvPMYL-_sw_IyietmeFsLgxZV6i7njurTWspUUWMrb2t5KqR3nng1pWyHS_PEemnitIS4zWEp6qBIY_Z6GoGNJZkwh2jucPSkOkSTvo-UDSMf5q9H0NqTTYvOCNKZ80WSGuE0E3bF-VnI0_mqdWGrWldoaUzXIs22UFNTf03xOeteJXd242wGyjPLgSvT8dHVz6-OpOo_Fa7tO7klswMVH_Z4L0XgN1DN3Bx_fQuv4yFnRsPQSdJ5tkB1b0MJnFca3lV5Tw0USuD9BbaCZF-UX1jVOmGeHyZMNDp2p0hhaQYmtU1xyKwLQctvMZ2Xgd4to_y5u4JZnbYj73Z5P_v1oQ2EbbKJqMWZAH3LI9lfHZ-HsPIF4HjzojhYSZkkdV8IUZmFEs9fDnuHdS3C5kLytCAflo4xDNMmmPd-Hg0EI2uAeYHPFyp4g4364YnwsEAZr_H5Wvj06jNUoXXbdxWhKDwXc6n45OM2HAjJpIYl-K_XAoQjU1K00huWr_KNeAZon6iBpuwUoHPDhnALpGzhZIwlyUiKQmsqPo8RBRwor2rkEhCrPGDi8N-jZk6s5TeHM3h3e7dBhXGjpIIwHwnTgwVPGqFV83xWXN1_pfNaUJ0xHxSDiI6ijiTw-M5ESXL2JFV_A247H-YlUj5sblTl-aozJJhWad-uMh1wGjXKWOyoK6kV7XfuEFVNZTTaG8VlH5-dNeG_MRNOZGio79ijYnyoV79eG4GwsH_m21_AqQ9cVODgkKcf_WgUAEqejKe1Fi0tBVLHZ4m6XwvVMvNiAmZ1UscwySKFntF2qONAvgOiUrf6Jdc3sD2BLC6y-7HmqMIogDPmI1GmHNrgV2l_TB1KjIkepGdg3VvIe6No9juNFRgqUcEQchBvG00pu-cHnpR90fPvS8uIVDezWfWjN0zYdWMIY68QDq_RWydUDmwHjeWcGi4CkHuOelJXKbOZmLafrshE4_gKSU9hSni4_U7A3oIKNUlweETzgoX44DILcOJCgWvD7es5NX3qV5uAfxuV1bt1UjJdFEXFVVd_7z6v7TkNYOMtuBiSwr-UsnmiwvXe4KTiGt8OiHVRa91TubCt7VnWfankSbdenKrGeq4zR-oTEzwPJzClBUcN0YyATPqzk-gF5qx55uQnzhmyhRJKhNiYuIqTc_dYrN-uqnajggQaXlb25XhdOMJHd4F3DVdGEunhELQViC2uDgm-3ftNXvEd59mKxZGiNN-9LhdrIEVfmzyIWvciP7OMHgOToNH6SCWhlLhcRHtsycanDloNxRbwxQ9t4g6A3qiiLcB8uVYaMovDaOp5F-rlWNiMZu8s1vy_B_ssDQ3jrTgVwAHsjXF7rdR0LmqBiR30JHciuM6QzoTpKH-WGEtaz7HfnSACYEKTmtZOg437zFIxuqCJwZT_jQY6N8sVocc27UcOcev2e-kGsve41AL45vlaanl-Xw88ZPHtKbD_EJK0OBaUWlfR32gA5egNdSauWWpgdul5gIV0GL-vO20wSs22Al0vkLq9TZ6L5bGzzLruwQNulG6rG1RcSgeg6sriaUJUrqzDRaYjvAlYEfdvOVlylJGrB0Xid852UPQtzlhxrNFAFdnr2MQdEGWoz7NRoRV-B3FeHuzEUGW7iEytjE9aAZZ9IZB_CQOf9_KUa3HXmIaMKpIIYRwl6ub8PmHGFaKchYGJ6xZvzIrfT9MMDiNtIYK8N2kWwt3jv07W5n60dTxQdmaeuOmM8TBow2pEKL76abO8RUVhoC7Kb0Ew6YGTmbvrH-QzAqPGpA3OykjkbvAUEeMxEzLe5KyYpik9dST1Ahh67PYRUGzO9Lwo9kUOXtu4LhEKq6iBJD6yLMk3jgLr3D_gbWEaI8X1diq_AzebUcsVxwNT9EjF-xvMe4Z4d910bgIPqsq17rlQXQqqaLZsdUlj3xSCZppJpA_OnRfK7aqzCfcWhlN8jzXYDZ_85gf7AHLTA-WLhDR198tx3T6Sx4Bdfq44Vwj9FZTaegrWskarQWNy4H52kl7IXHcs__VWug6KGnsg3-0GI9v72qnbNY3CU_VvcaIXONtNUtW81mOASlj3VukmzN6ipl_Nw7IQLZHAKVscHHonO56HMZQDzPhf3FkM2L00-IvRDa3NQNEpjmIZMoQVbvdydhUW0ul1e5smj8mkCrrTv6pmUShoMlNFRm7NAH2XGxwCI1pLVrw56Pk3fX0IR194fT8NM9jfjfsDI45OPBdJYYqZgO75nbC5ltbqMSUbKiNG4TgMIxPk4KkMahkuh5_0WwrxG9I0KTupywtasiac7zVN5uV8QFElnP8hy8Mk_D0BtuExXblT5YsAxhg7l_f9HvjLlr6mTWD6YBmvuvKEHNjsm_Bt6f9I2KzKkZSuKsciMfYYF_pPqYBhbEgW9VUEZcyhr6klf2GFNoSLZrqokZgmLWA_4Nwqfhk2QEeaLJQ80XrFFIGdmzaeER_zilen4clk_OMrzh-vRojLOBlYeQZDpIBNjQ7twYX5uccWOq_2eAfNyXkHCCC-A19LwnEMvlOwGQoCIt-CWjGuhOtiDkdK6cFwZ2uNkGlhbGTF55K5aWVMj1xQWbJFxCLPswDvtQ1QU8PTQ1Y-Jvkf14lA93DThY2fO8H_6kcNyHbNnKgsE8wmlm7MavlmHPdc0-Ypglo3n4ReJ0_YkTv2y1ifo6VDpi7ahHbfp82FaZ4W9qK9ygx8yRSq7PitllZ1OmEUKmMhS-v_UfsR_-DWtj9Y4QL4O89_us40y8HUrxnWSUjEER8ics7ogga8qWA8cO5uChnxQ8iOtcmvlLr_wG2vuv31uaJ3YIlKn0ZaId_nce4FgxgQ4fpiaP-gYaCo1bUqR42mwBahGN8hk5BFiDKlq67tcqaB-WgRD17HWzDhCGQpKj5vN712r1Grz1C8R6AGAck---yTngQ6h86rW-73MoAskX34MEPpHtFRY1R1TdJD71UI5m7r8R43v0w9CZhFp053EeiBXung9hi9E5wh81HRUVOeunxUQ9I-N_97qDwT1LjNKwCQ-PCk90vUp9vT2tpBRtpsWIrqbPYjyHit3zZQBn9F2mJohE7Kg9t7IjHgWBaqJUBdGaNn1r_76vesWO_nt-d2mCvhse5fogoRI-TygKYVe2aU6Lb2Jc4yzWdC3qcwu08JJ0Xq2_iYRTTiKZnOKuLuTXTwaqBtdDgw1mr6PkVJ7iRsBI6G0vm2YS7jb7fErCRJJXsW_YFgoYbcyIu8gwwX4olvoMRss6AwugAq-O_Fz5S6hwsn3z0MKQNdMIr1UKTowwEExi0CvwNY_JDKFE1kYaF3lWrwHid8J7jA_dgrf91T8rIekjfLO34hSFLlwPwZ9ta4kvlM5ejdweUnf69Sptb8Mp60gv18noncgiTaQhnWc2sXDxWzdyt2xTLqcGR5H8zGLgXkMrrHEzsCAN7rZz6hq1vg9FHYT3mHZZ0Pwrf_i44KBx6UxhQfObzcgXBMUTxZQv60hKL3Vok95IJx9suzmgQD3oFpSZORDVY51Eq9OVR9PSuAE_eI82zIj1Q0sqA3C0jBjH0_xeKAINHH41Rm1MifVUshLDX09NwEz7b7Hga-P-c5MaTpejQMIRRBxsHzh7UZi90twp5fx-XnFg8CGPS9qGqSWOTAHmwscRSizqhNVVcrfOcqLIIrXXQ63PaRanIfffGFX8ycu3sTMASePdxyd8QN3wsiV1rpdirInrTdE1XIAbWLKHPILNO8T8SH5kpv2hohTD7MQIlt487IqHPl-_TXhPsQhy1yzND1mVa0q1sVQ1Hq-UCu9hcWnO_cQuDGsK-MTPFtiBnJupqZBg48I_HZa8GyboJyQlX2e-NMuCS2fuFdHd_yPUcz2XaKfjaWEHbr4-gErisYF_AHAnBXmMJKzHs_UHJH_ewUUq8c0GGZZX-ibrIFW4vcRTGaH9SdYd1u-K63joOLQ4PJWchWFwxRPsjGbc6iir5FZcVQ4g9befU6ps4Nruo_-ueBJtXvLF9JaKYemoKCzvaq9fVT-2_K_elj_OxDWK1fXSQyBn9fGHibXUEdBVfgnlik3D97bp2uKAKjwNQzIWx5kAP2BOsKBI3dLfJsxxDPFZ-N-IsYwJPGJdTcu_CxkH16ezS9G2DEz4ty9b7emUPVP1Ooe1lkN9RXtTh53QNwVkC9NDlW0SonsFJce5l0OWGWEOip-YTy7oebBtOVI3YkzncWBon-ElmU1BOdySSQki-wofQ7cXKdnxC6hKq4-xLnPuhKiqLfG7SxNh61USlMp0uSVBINuWWYJzJ1g-NYmilDGWnavfhge4CnL_6aMLKlGGKyhu9pm224ARB49XvXteo7PsyK2IpaPmrwfMZSuSSHicFaq1nf-flHC0Vt4BZLn22irYUWJfAmaOcWB-VvYTPw9AwwjD6ZkVJDJmQDFnnpzT09rR6FPBJpJDYTGhqi8kQ4SLdNf12CAdkK-hgC5f9ruW9DJfgXTwIlqg80oQwxyUFFyZO4lwfCknBXvIgGZZ0Im05HR6PAsJB4elzu29OE5mvLoK9iQJiZygUZmus2GOFvZd0tOonT5e3Vow62Fq0viUrjfS2cWaWBlyBgMBm_MOm1XM3cVzprYeiNJu0ZNJwqKaSsfJ4nyl9ts1Ytm5T0SVSyr3mUCHZjMIE7vI_CDamCDbQz9Sq2WnWZIuSeNLI7kt05oDWDAuggLu6yOH7pL-H7xXtHwI8d1jSIoLXfQyVL2iAoG51wGdJUD_jiKpDjDTYoivx_oyyUWCaWdN6FA5j57cTTZcQT7xKSLyoPTfQRJKnYc0nq5WznoF7QUOq9mF2IcAoZNs06u_3Xwrskl-XZOO8zZTMrMQSIvtJdvsHfme1sFMmFBwKxykP2iXNymnq-Pu8RNuXzv8Aj3C_ok7YCgHaO-d-ZLBtK8yGXAeUKVFTWLr6jzOO9Am9CQS3G7y5Ilbm1iXNR0rN3-sEr-Nftk8oqG6fAwvneQOXCQdg47rRZptb-hzLsdu8uZzQRIl2yKhmjXtXmjHtWnXfJXcbf47q8PzBjUnv3jHTOOuJAGK4uzDxmmGU1OqRT62BzASCelc3Xqof874HjyNfNs8y5kqMMaHAM6eRTxfnW-YIRUuYeamRL2JRsVGC47ShCB89tbZ9LJLRGcV-SDDlfViZyhBMN6CXfqRHS98JYmBcgzVFDacrtqphT7UJP-N2U41SeO5ywXBPQD7AHbX2nx0jfb_S1KckHbkxPwB-8FpYeh3cZkTiOYGPHDn3qKO3endp9EVokXACNqkvnK8r--sHTBN13EEFvHbozpqRuy5U3NA9AEeLUF15PdOoF4s4qobu9RygmMMfshsh56qwHG_hnvp0gSIhUWCwomPn1xkSEjPr07OcC1J4-B5KQEkENhDHGFW5hzqsXYCFjvQc9zry6aXFgW19K2s-CB4yS5k18NwOhiH7p7N-nqOl8Tstx2mXk4n_k9mLXJbWW4wJ0AUKvb_L23GHrqM_YI7_ObouNmEMNndFnBm2DaDVUxb1f-8R9D7hFYH80grmodg8AUTTCgO_TD3F-uscSQr9kPvyfEVCmRLbkFpMj-mISYQiQIJGhqNLssRY-jbuzFAet17h49s35fH_kEwFVEhEH1XOJrtURIPziX-FfUWNGp46u3kM8APe5OMNZwHr0OvXJQfnQpTmDtCislJSMeslZEUBCYu9l54k3abwMWTkfHVFwkuYhZb8TnYDtc6meRJLpIumfcYAltgnQLd7jn8AwncxfQfPPhsoFna6FTd_P_KTuQTZiME1eakE7s8m3Sy817IJDtCkxXQsnFjVqjFr0fq8m8uRj-H2pDPUNkAGJNBOqGHtYuO__9KqpF65he1QhVWbQMqjDgzJRdtSSYz0Q4vNvKNtBa6K0oIx3iuOxeB10KeAyE2wT97rlncwVVG1rKhCz2UDFsC0HRqtLm9e1tJFap0UW4Mbfryi3IE44I_oLdMYuW153mnw3Z34Ji7vqSCyvZqMtZS97-Anq9fA2Gw0IqhXRepf39gW9AdysswcpXLqUPXS3N0Dgpx9sZxA88AWm7uJRDOLfMKC0sSi1F7b0lNNgttGxF9zxiZ0FkR3teUUL2sf8mzCpMnnyR7_o6GpgBDPHgqTP8OF4LtMxU4wXd4gFRnPfgj2qvWXNp7RcgJueDhrdRod7hnN8qwtvcx4drbxW691PSGuY_pjE50aYROs4xB-WTc5L0nfqk4RlD7rbFQVh-x4QSOT6cepIbvoJn-f2y4Id8GIoFLzel2reB18HVDYx68UVogB2UrpBCeN_Xzt-746abBkOYN2cDC-kZKgYa-dn8hP3SLsz6DwUy7rY41Y99Cha0mRBbTqAfM0_pTpvbVJLNCc5vNCCRO7iVIKLClwDEy8MzByouBV6QFAoZLi3wQmnU_5F6kQ9LYz5IOdJNiYcUym3ksYGNlOJsvtqbXtexaO3r1Fmm1UlNj9asqWW9kmytKfJXQquC6Bchu2afVNBA4SkblARLY0mY79XW067xLvQGk1OyrPArelxDUzX_2ES6_Q5dkpcyyLb10f-XLSlrqh_nQ37RfvoCvMQvUoojw_4py9M5uDwDPjpKoryYFLm_KXEIj4Zf9y9wbqbM-bRZEIMlc6pmq3WnH0Tj342D-2G_GLISIavFnJR-az1OT66rt3U-TCOJq66hPoOyVzzdkzD0fmqUaXbqu6NiHtZnQ8ipBdIvufrmsrO7zm6drsMyN2TLzIY_eqhL8fdKDk_5jbjQjuysICINfK_TkObnVeiRroSBZtaMwweat2AvyAIaKzvmzkWXCOCA1FLWa5KZYQ7pgBI-bGVrH7zXjmO4Wl0ITbcWjnFCOaAqzv2mTdf6bP2sDb_mtz3iyLQgcLC85hSBqMaaL35gXi1V4IG0TuOZml0gNBxh_d_dOwJXe7iy9v9BNILL7cwu2LDgg_KtyFHNSCgAqUNkmIyFCUZYO0-qZ48UgcmXEZGdrLYlL4EkCZxDTezkVX16HzG_6Uxn1iD2AGP-EOF45Rj-26nj2Zhgi5-bgDFjmNsCw83UAmRjShla0U3JbfezfSEmInd-QV_NlL498aGTIWz217gwrAXWSpTW3GRLYwbnO_RW7y7VLeGSqU9go9hqZGvwhh4fZtXd3vdg50hazL-XAJ2_rTe1UDP5_AjES2Dt2yzcxgj1EbSURZJiLwxSwKSc8d0kQ9dkJJQHgt_nYf_dRUYTA2GYhCPvdX5j2UTrZQx-mxFW4xG1v_sFc7AZdY_gJdHXRUvhrq4BPAS40BrqFY8zCNeabdEjQvcazQ0L2YouxgXxGlkfusH0RVv3hK2p2Td0Nbat63lt3b9e4aNPfNQiM2WN3PHawy-G4SD45WpuFS7OAQmAKI1C-P9d7F6-5C8FdEyIsaVGLJUtaYo1a_H1AFDN53EbbLTmdKQzQ9QjvBflBmV7a5qxUAhl5lba7obU5SctARXJBwCWpV5yJ3zS9cj-D0tCaGkJPRaTUMNOQzuCDyJI5puL1qL_woKOqIJBNveFGf3bcq0l0QWhd09-kOMpVbzdhAgSZPDqaOz0_jyreu7BwKyAnFqK4QkNu3G3c1KU7A0w143BEZWq7gEsk2-2WvohmhzbAwZMnz75R1w2kgMlhPNXNNPtb8e_tlZq0ZuReFz_C2x6eY6En56ewfCoRZ4fR5MtOWM9xPwZGrnIhod_AOf7NNLzihljPJBJnYyQ0O3KOhOyIK2aHBKM9_sDoAIU2wbJVB5B1TMoMjTCCjCOGyHf78jFKnM3VmeeuBPE1VWb_pfvQHr43lS_IhdaLGbs_-8hnGNLhpWpwmFMe3UQvUWDjpsUarZ_rB5xal57GsOFZsOZtRyF9CJYPmOpAV3y7d1kKaOD4sXre4L15SXJhR4HIRb1zsUp45kdUfx89e_4-VmiVO717DPQaVOfRTYkdQaujIdgruNPQY87iwjynZotWrA8LCvollJK7IOuGHRwGrQPtZOecd2g1S0_knkvIIs1s2RYfXTJCNLvwmEE3S8Td2yIybdmm8o3ThxIP0ErnhsueczhwfubtHJ6jX4pyh8jASk0mxt8og7e2yZNPU48ou-BWfd9hCeUlKxMw-swYWwwLfHI5WnIfPDGHrfT2Ey9mfimlHbdnT6twb9fYlwupwcVVcqDuOb3GtfuZMGafMpul63a62TP7CEOsDIejn9DWEHA1mMwL2rRERK0wFe0ckVr4o6hn1SdfBFj0p9biryefyASlkMQnoFJGBmaBZWsfOciBhAN1X7hfhwGXeqrVw22f1f8AcWXXcSsqvYtu7Lg9LQ0TS0iY0YEh7AbyicljdgGojPmN7IbNQWZOo-y8FC1LFXknzHIow_oeY3SQJJiRl47Dt-Uv-fiQN6kwT8dNPHfqAnXgihtQDKN9xzSzPzfsNuSldDZSm9ctPQA6ayjbr3_JyGUEc5ey_3SnNCBtBwq0xxilijDDh4TgIz_ymIKac9c7LbkBvJ6vecRwHY7RzeLO5DjAtpewTDWk9fRW0sfYBOWRNT-bHYTtqrR_3v37qDQrFA04NIQ_eJB1yxgl51jdMyUw1-NR3r7RARVSoHgKwHNOTaa8YsNALoLcXpVOq53o-wshOwanYCo6nWk28UwcK6R2N63fAEdYZ0A_JHpWjo59kiRHivpydu4SR0pKlRAGrYUTeQwtbXQ3OA6-iWYkWnAcD39PYD_RAYYYJpXr_CsGBWgAQmSk-ZkWhrVQvyAwrR_SQ6UdAXYGTv4c0pdVNIuDik495l9ut52CzFxZyuWyWSnFcT1srHvDSc5F_e7o2taoezg8C2nC0jsqgCpPy89BqGlRrk-Qp8-llVRag9k8WfgG-43qd_6FRhQVdD-YNC8p9h4dsMbqGUaca5lptjYj2czBWpnWqKt1jOoUFOaPPcwAM8nifD85DoeXvmscSoc61JQ4cWufEdUwCJa0SBg2HOCsksSuAQDJhvAyA7cL4fLGbuDyTey4US5PNN5unsvHxXs_wf0nq-qZ7OB49hGTV3hSRwGtE_ScaIM4bmhZJU895KtoXkuvUsh451j2wGPGNnFd38-ku4cyIhkEJVG8z85IDzT6IODGeW1_CTcKx6z8cN15STe69a0i_57aZNUtjh_nJxrrIjjoHj83OlmtBhrnQWWva3p40_Gqgidpsqj7xPBNAvaaj13PVGJ-Qq-GjgjQZFPFJvkyGWqX208E32CH3KPCClgkyZi_JXa0xUVB1v1DnLulOLFJK2tOMYMnAmL7lLU2t9QwzgcgdWNYr5SXLwRmvd7b-VR4ApEqRoLedvNRbAcApUxFibZ_OBhv3KHc78bgJF8Y43uZXh0cQcOxYueSSUVk-HQf0Mr5NQOX5Zys1uFcckZNMfskj-5mjoQHm97qAauh-5asDOaioKPOT6-aCVVvAXpgXyXpp3Ppo0Vq4aR2sbqHgY5_XLA60kIuz4A1HoBH5RmWxWYtGm0MqY3V6KN-JZjXQ7RCzr829c3gkgVHq__knlCiyFfMo5LtRkLa3-5f5J6Eaxvl2vN6OyEImkPuv6ukki_-tlobgVsKZ1vvrhKb4VVvGnJdsy4CUQDCMf5EIs6pi9BOlG9QYFobscQFlk55citaPbT8QeHzM_umGF8rjZSJZamMhRAb80BVPDNJYc_VUgLMiQ44iw9PHbtZlRRa8EBU7k0apEVaXs6qYmrMoKFGCAQ-V658EtU004NaZgh6Cxj1YVMlx84oOEOyumAQlWUpVozXlbirDBNq4grlAOiAW10hu84b1TK5UqPIOwVpTL-xe_uCcHg6JjrOsTLbDruUvI5gQwGQf_FP93aWEoUXv5Z1C2b_aYi2x0PeRch9IOcRG2e0heclp7uMloRToxGrmNptRNcuyiqSi-3UdRmrPpMc8gST4pYw8vsSD1vHflUBVIVVbQapspEGf7fAwbQoOhtjFrnpQHkhQ2P_fz8wjkjiL01ZoXG3K15dpLSdUm9f7OCxeHFAzUnW9DC-JzfD6ahjguYhIP997nZMsLAxix-KExl7sNSwYZKPInjWy2Jwswtbwcycm3urMVSh9O8DcGw2OxaeaIJbEvZN39rPox0donF9UAfZqf52xHfhYybMqfP1xrGSiDYplxyKtZo9Xt8elJ3ImpO35fB82zDDJKmcGLep2tCmFZ0eLZEqHrGnltLRLJhvfGxFqY755-hRFjJ8ZZIcrHgp-z34C8S4rquHKAhvTSC-kil8uPqUhIR6Mnu7-EmhUxizwmsD2bU5zK_LsUfoFMGBV1LDjKCZxZxLOcJYlKXseSFq7MEqM1DCm_alTWOteIo6_fP8a5gLqlOfv5P3TKQT7uokPHW0st4Dl9xX0axiCdq9Qyvc2AE5tgllmmn-w9Qy3THeStASTtXLIvIcG8rT0ccmwg16fythjcFqzfSuk1bcM3BMDcxhhkbI160TZUJcMcdTC4d5aSdck1qjpMf1eO-T4ontC5mxrUCj9kpck2Pi_pVbOY9jSmV1tylVc1jJwi9wMSq2lvIurS_wD96_lScmkFuR9m7A5IibCKuOFLCB91Viv-aGkcoO94PxKgxwJ-9nghl95PBKuQ1h6wJL-Fm0xxsuwTSctxnpK1dErNTEk1zDO3X9GNerq_HHuRZva7ibaP1ltoDw6k9k4Fig1VBcEzg9A-vNUKM0VB1pnsx86sVe19ljK-MBtnpoQPnWohG4AJYzs8eV4EtW0EpMAVzYL_LBNR3q4i_tI61KzO2e_utjpJl1xfd0JefM7kuZo1aBlmid_I0nIfbyGsueE0MGfIUaU3FvsABR19AOS5SiniD99N-5df3-E4EmhqfcS_lioXcb0-O2E17ehiNp2nEaFevRbd2NVOXdHlZs6Jp_kFI6_kE7lOug6J8eamFvDDUMRfEbYsnzNaReBCkW4Fon2YwaXKGl3IornYKcGwtwbYUVZkJRGMyh2wNUAhdMxVqpVLQHoRI5Yh1XsP69jgTTwnNLyfmBazEwRUVARZliUhL1EzGd0JboSu4OaXsOp6HM4QJpX1mOoUaaJmiBwXyWzGLond-YP_xkS3y2IkIBlnGlImHPmVMIg6swlTRcX1vv662ubFKRH0t7nbN42t-2JTQeykVN1aPwL1LQHvlTiLclmVgfHqOmAjPdqHl-wYBGYn9O_a9kLBPubugUMUKZjBOQXnywurfjlp5tlDUZ-dbV1ZMzofWqQVrm8XnNVpi5rt7gWsIilnci6V_DQEMN1P4mlJgEsBoIQ6ZQeXfG0CVMpVkUZGGP7QZjeLqy_Jq6zaA8oShfcKZ3QAEXElwgIoBKfBdqIwG7CNhVmSIRDqtKhPmAc-QTGs1uqYNRnzMTh7tKfr12y7VOTF8p4UmLCrIYdBUl66jTUFcxMBzHCcct8LD-0iJD7IcjD8LGJzXZ9VY8Suy7aTs23qcMbDqTphGzwZf5O9cYvs4Evbt_0UY_Hr9hteWQ4niZkutrK2HKxlbDpTtba3GrmuP-TURM_ho2ZV8vakKNEIDHaNeXv-L6eu7g_fIv09mAuR2xReEkIeQi-Z2TT6E3ZeRgrbSoGt-rZk99aanbF6vvZHwyIW2-idOxu2DsWBkuJoKyAy_Rrns5G9kOWywV6FuP5kQg1KXMAqaN_4qk-gccYtKdNBIlWs8cemkjRsF2iLoizCdWzeDqGJK2bZ3iZPtHvSx55RwVcVZIgZkmYwRFDNXndtXfg6e-sUrBQMwVOugKYsonE9G3NoNH8-9JSYmCxBuVeR-AYHowN4OhpqaosZNl-_QzwDBMMOXB5kQBa_UHbh5NdlQina2Krt4k5PR_heaTaNrXJ4f5nVhnMif3EThomt2bF239mTT3g48jKQbHGGomJMlSemP9LBGA_R-jVHGG0DKRwxeNIJcNEPyga0h6635JkY1HlUm39-IL-T8nwE-7rvKOoH2QzPjLp3SGwHPFzkw6ExYgNVv_lHazjWL8_PaTbotd55p_9x-YnynQR2VHyU87itxEps4BzrPWa_CMnt40h1sr3pee1cCojfTiWm8CqR80mnUh9QTiWmLBSBY2cdGJUFZ8aUSgQgX7gxdaRyWEhiBjSONC2fhjnbT1Dmnp7GIvdO39IQAE1bmRolxfNL6gWbWggAIOkc3a7ZfxeHV2XenY5SBipjb9KKKX3srrVVKIwJcWqW_5BH_w3JxzZzig91eyX3mfVlPuL8-myZnumNWe08A1oVninrrsFepBrwsJjRviqCdqMVpKpALNmLoMBQKi_rO1yZXqnaOuf76bR29sm-M-dR1RkBXLxcF5sR8cmCbKytrUym1cjpvaldKKBY4_y6jnyGUxIh8eDPoytA5cXo2UfeVP8X7JzDmWlILousMqx546ijoIsq9blpHTZmF14kXX1LW0TzQ0OArSDq-p7DQNsAHKfEubHIyBXb7gNV--N9M1dzCMnrD47dWGk_NzS7qu6ySjWNMKwsmWus4Cg0BPZvce3R2AJhB5Vff-LQIbKlxP--yqqxS0zaxmQjrGgZgUw94wUFJzPOdfaUseueUDH16e-_sG5s2WZ48BS733ZfeoYPAxHx1qivA2fNynhH5wY84Va5diC98xPkJS3mwpWmBua1PcRWaudUkKSpWDLtmpfhgNYc5NvYq6HwCjwW01xi1EiZJ0GlNcijhRrOkCUagM1fNY4ML54dJd9rqAxxSo2DrW3Ig2jA3HStdjvaapyag-6b4j8_p8kvA5FrFaj_TemHPVmMfrc-R-1rmtsgUYeaajOnWQh3nQX8qixJqgmWYwO0pmpx-2rBchUZZhBTgVVoiDugcyKeS2ACuA1aSKsuZPnoEwmB63xLnGT1cvUNnQmwrIX_w9HViEHV6deUwMZZHO1UjKYmyghKL-4P-MbYQU-HTLdXD8mhntqw7bfXuCN7ifPg4huLnNL87R6LSscpZBJ7wdYxVU5HHSGVtYvVTCkRhYw2WldQYE4tQFmcQcntnjvuIHps7b3k4DVj09BcmmGm_5OnmmGpISWuCJdByKZcAaDT2P0qjwDoGyfVEaQzGT4SAkT1Z6eTB9cEz5NNSRImHTRE8fjTgmW1pL7Y0to2s2LIqMIbdl66wHBfpkGHJtuLIiHkOM_puqHenoy3yJoArnJNnPoMGt8cd8sqHhpAfWnS3Sv_oBQf3EEXwBUI3aP3kJjBS-pVIEXs3OTR72TtC8h3EkOLSoyNf1VrdsISe8xKCR39Ae3w7bnW5a-I0Saj1pBTwtX_BWz-7CczWVMTFVpGj4vv1oaKdZTndIXrrlf1pL0Jvv5WYDpdjgZv2KNuaf-FfhaEmHdhyRAU3ObovGHJDQK-FmdkzZO-Cohydprg3xn7gXnaS1JkYxDblBYZItKeoLdH8xXbyPyZEiixM08wojIOtQYzgb5H6Kp_EfdlGE8whU_1qtGVUi7Jyuxdq31-ajlqp6bJ181UFfs9fgkpYRNCseJCw30u0jBpGRKukO5eoqzfPbDa3A4F0OUeuy3qGj27n60kOS2EobKtGkcxRuSRmvem2t6QNl-pkUqu__DInsHZvGSHq59DXFeiK3mNxdY99Ab003bk2xypF8nXnH_IyYMPdnx9M6bL-osjw4hdUVInMTZ78-fugsqeryaw-m0c0Gtt4asTeJocbtBFSzBdoGdGN1LByXINU_UjIeabeMlvRk1rfzb7YfsW1PrR4kwmHA4OdNyNNkrMMD90xjkkcGTn61FANk4Y18KH6Rv8dyMb4hYPahl0qY3N72panhqj007sLoBEcA6bcqEunanP1NTXI1RpAURLz-DVn7qQuwzlYwTjsQCcZxhFrIOPI4w2bPVkTC9gxmA-Pl85Qf4IyNZz3isp9MK_91wk3_xHhsKt61_TALESiG47GP0_Kot7Cx4iyCJv1VxYrHZtbuDh0emGCDmkG4okfQ2jFPx5Gp2fJJqbWgoBJ7r1_LDsKyiHVvxJKhNhjk4M28Dbf2Vdys8UFaRyzRtVKiBKJxrGFrNon3HPuFXZ8RtvdzU4zbj9pPcNVdNPn47xxaFFCe9FTjj6GrDgAgkT2f1ezGH7ocLBfvSYe_b7HptDwt9o8elUex3tRYOMFIb6RUc4H0R8VYqvhBEnUkaxl7W6z7A2WYkMgpFmo6OZcR7yQjsQmRYiSCc8-FPiQNh5bTFqewqgdJApjghsGYLq-oeK0OJ9BhWrG9wbt7B-J7DnZN8MfCT_9YW8rEOA4c-f1pr3O92wUGAw_tTnaAVXHa2MZy3XiEb1I4TsXwoUiKZ_Cbn3mjSCyB1Yty_BCvvig2U_Th1z8XrEJHwi3I2jeAxDllBJviBnjwgnP9L4o1h_Uu_zh7-nA6lhEw4BFK5w6XDJwVtJja8A1kv4x0QtcniVFaMAzaMeuM88IlmB09aSRI1XjVH4Mu9GqhFW3wi_0n9T4aNdSCIGW8_8DmKpMN63-YApi4u8qTj648aiU7Drt2Q3UNSSGDrQZBiO7eF3_0YQY30-f3NwjLlTbLtV1WP_CkFkEt_e8vmW8DSZgP-Wdex_NOfiOEpwv4fYHXiN33gNzWyv9MD5TOSt15jXi02Nqvmdooj82H8xDZG6cyj_Ypiman4asCBawLOtzVJzBlEJHjKJXHvLF9TZo-GydAo6Ha5mF-yS4JAi9N5Nky1VCIg0_NQmLcZgDgh2zfD5VuCcFiALvRgreoTatR-cG9pi0dEIcaebAdT5MCAYn32jBXagcbcRChTUykDImuGn6NstAUa4hVIBnXoXzAB7MQCOA-F9XX4CBFq5ZXVDDAkMeXNedoqNHOLpHyCgwZ-9tz0UrxPc02CDYFz5stF_PgG7qbXZ90_bPdjfQMssDlAEpl2dNsDi9ht-E6pafIpeGdI9IzqAv0E9k0tAf9MgiTMRhVPs8WT97K67XoGv65hBWtrzbw3rz5GunjiOaLmopYq-6abO9f9jWHn-fjiZjKmmKEuKBS7azjeOsaJcmspzEvhL9HsvrrB9JfNxCNVW97oqDf9e64vFqYXZfJPqHXj6mdFRty-iz_V6k25ZyudGr4tS3b91iTr9ihORgdCROekQc4OT4H22jpLsTK5jVaGq6JQoyEc3Z0PIdtFQVTcV6mR5SQabcY-LqiEOIdFwpJBmtb_pGqBqI1AWH2bgkFZJS98YLtkpHxvUfvxw4aJSRdPWsKcR3KjN3kFzSfC-QB_2dMMWmrg6Jt84DKqfIT--kGxxcXjGLTb-joWAu6a6jykLazXcudlB1qRsCEomU4gyUPCoAV4wqf7J5n7M0G_v4WOYpOb6jDxrT3JcIAPuMBOfXZgP4uU-aFJw0QBpZ_w7p4RhO41EtogRMQ4muvLK-OVrwlp5yLTin58CLGUf95SnVjO7ZpaHCxMZlPzLOLxggpM7Zr-573vYVwKeiD36HGxWRgRXTdC6gpqBWvEKBASoliDUirsNXt8GVb82h2M1w4aKaKKmvqfEfHOUGHJahbbAvV3uKBZ3gNGBdRxXxYbpBeZeS1KblDt9S9kZqKpPMBcQ9KixV2hySVUlv83ULwLlWuoGerHJW32KgaoNJYDkpC8UIj16zkBtd_efSF48ZKhb3ddpwoo_y-9XYRpYrlNjPfd9UGbssjpK5deHUqE_DQGiRk_9JTuNR-0edofevx6JQ1Hr5vBzFrWo0Pwt8HrpUHPXRoOt8EOyx_JNKyIFMrTqUhRgBECyeXoE8CNNanOkgLiXmBgbuJgDBdkz_trnzTz7CaBw2wYSPIr728HFjYF0KwkR5aKNtOjdT9hf_9e5UscUnwE4l8pYzk-RIwXIRRxMfsKor92tBUT8dQxF9uDRpOUdbah69sA3JhGDmOCQNj-mIBlGkTQ6HhsfDQzMXcwloHg4zdca");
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
        window.addEventListener('keydown', e => {
            if (e.key === 'Escape' && !e.defaultPrevented && !document.querySelector('dialog[open]'))
                closePanel();
        }, { signal });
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
        const panel = document.createElement('div');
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
        document.body.appendChild(panel);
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
                    const radio = settingsPanel.querySelector(`input[value="${currentScheme}"]`);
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
                const canvas = cropperInstance.getCroppedCanvas();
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
                        const timestamp = Date.now();
                        if (targetType === 'char') {
                            await fetch(`/characters/${targetFile}`, { method: 'GET', cache: 'reload' });
                        }
                        else {
                            await fetch(`/User Avatars/${targetFile}`, { method: 'GET', cache: 'reload' });
                        }
                        document.querySelectorAll(`img[src*="${targetFile}"]`).forEach(img => {
                            const s = new URL(img.src, window.location.href);
                            s.searchParams.set('v', String(timestamp));
                            img.src = s.toString();
                        });
                        const sharedImg = document.getElementById('shared-preview-img');
                        if (sharedImg) {
                            const s = new URL(sharedImg.src, window.location.href);
                            s.searchParams.set('v', String(timestamp));
                            sharedImg.src = s.toString();
                        }
                        toastr.success(__xT("041tTy_4uks39KPML-obgRzGuW_"));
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
