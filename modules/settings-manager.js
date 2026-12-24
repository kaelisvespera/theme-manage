import { T as __xT } from "./textTable.js?v=2.8.16";
import { prepareSettings, commitSettings } from "./settings-data.js?v=2.8.16";
export function initSettingsManager(config) {
    const { settingsKeysToSync, onViewChanged = () => { }, callGenericPopup, closePopup, toastr, invalidateTagsCache = () => { }, invalidateThemesCache = () => { }, loadThemeTags = () => [], buildThemeTagIndex = () => { }, applyKeywordMappings = () => { }, loadThemeDayNightPairs = () => ({}), getTagsForTheme = (v, t) => [], getAllParsedThemes = () => [], getContentWrapper = () => null, getThemeItemMap = () => new Map(), getUsageCount = () => ({}), updateThemeItemDayNightState = () => { }, softRefreshUI = () => { }, updateActiveState = () => { }, checkAutoTheme = () => { }, updateManualToggleBtnVisibility = () => { }, registerReplaceImageButtons = () => { }, removeReplaceImageButtons = () => { }, openCustomExportModal = () => { }, getSettingsFileInput = () => null, getFullBackupFileInput = () => null, hardResyncThemes = () => { }, getFavorites = () => [], setFavorites = () => { }, setAutoThemeSettings = () => { }, getAutoThemeSettings = () => ({}), keys = {} } = config;
    const { TWO_LINE_LAYOUT_KEY = 'themeManager_twoLineLayout', TAG_PILL_MODE_KEY = 'themeManager_tagPillMode', HIDE_TAG_PILLS_KEY = 'themeManager_hideTagPills', SHOW_USAGE_COUNT_KEY = 'themeManager_showUsageCount', ENABLE_DAYNIGHT_BINDING_KEY = 'themeManager_enableDayNightBinding', ENABLE_REPLACE_AVATAR_BTN_KEY = 'themeManager_enableReplaceAvatarBtn', ENABLE_AVATAR_HELPER_KEY = 'themeManager_enableAvatarHelper', ENABLE_COLOR_TRANSFER_KEY = 'themeManager_enableColorTransfer', TAG_FILTER_MODE_KEY = 'themeManager_tagFilterMode', USAGE_COUNT_KEY = 'themeManager_usageCount', FAVORITES_KEY = 'themeManager_favorites', THEME_DAY_NIGHT_PAIRS_KEY = 'themeManager_themeDayNightPairs', AUTO_THEME_KEY = 'themeManager_autoTheme' } = keys;
    function exportSettings() {
        const settingsToExport = {};
        settingsKeysToSync.forEach(key => {
            const value = localStorage.getItem(key);
            if (value !== null) {
                settingsToExport[key] = value;
            }
        });
        const blob = new Blob([JSON.stringify(settingsToExport, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'theme_manager_config.json';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        toastr.success(__xT("iL45iGjZ9BQMQ_Hrgi67Oa"));
    }
    async function importSettings(event) {
        const file = event.target.files[0];
        if (!file)
            return;
        try {
            const content = await file.text();
            const settingsToImport = JSON.parse(content);
            const settingsDict = (settingsToImport && typeof settingsToImport.settings === 'object')
                ? settingsToImport.settings
                : settingsToImport;
            const entries = prepareSettings(settingsDict, settingsKeysToSync);
            if (!entries.size)
                throw new Error(__xT("xFdmDbOAcU20QUfViR2wca"));
            const importCount = commitSettings(entries);
            toastr.success(`${__xT("GVYiE75qNRbuLb")}${importCount}${__xT("DCXfjGEj7tZeAGSpY9j55zPzD9hP0ep1O7V7_4wrS3b")}`, __xT("jdUguCDcP6N"));
            invalidateTagsCache();
            invalidateThemesCache();
            setTimeout(() => {
                location.reload();
            }, 1000);
        }
        catch (error) {
            console.error(__xT("gDQ0AbSFQecG98F6tsp"), error);
            toastr.error(`${__xT("IsVW3sxfo7S4iz-aeC53AyNFkMbFFL4bJhmG4VvU1iVmCKtHQEJv5ohbeRR7-p")}${error.message}`);
        }
        finally {
            event.target.value = '';
        }
    }
    async function openResetSystemModal() {
        const popupContent = document.createElement('div');
        popupContent.innerHTML = __xT("i3sawijC85sO7PNfG5ah0E4olkm2wgwlV0ccUaMoNmhnBLqkYEuVrsPH8ErOojrKie3y7iHCOhHncEETwK9uMnmTcbG_v-YVjOTb2y54Qp_mVuaTg-w-xQ_zsTYLB5Qkzs64o-6ffKkKUmh3K2gLa-z_XkkKafBZtGzgE-g-2_uGAF6axAyqQ0qFlXChebTltJQtaVd_EQO5lcWPOPdULi1yfSkcOXKflliN_H148PORHhP-cFFCehzBjqc_zqoBkQK4atr_XX9bpLwI_kpXKJbt0sHWppjLr4tgo7_Fd7Mx8fahcSSDII6sYuSP8SO-UUBTjqnjrB6_WDiDhX8Obxhar8HbXgZ3t3mY2AcILWSG68m36p37Lj2kvEB52SlhS_DZoZVJ0IBosNB7j2iRdEGBQlY0s9bs9zY7Qjb2Km0bldaSPGmVmIKa37gLUc0ykhgIkJeSDpAWezXtXWYJjEw5wnH0RLB9WjKdjKoo5p0LKFkDl6RiR7wAiUlbIMM1hrWyTvIYWi3kcZgUvX0VxYCVcgv2QTnETZ-v2ldOkXO8GKOO95nRo4lpoJK0C7VaoBfvTOkT62AC3GenhhGv7UV3q7qmHqAKnLL4YsXJ_5GbKfbBT_iv6ljkYehLuL3pKROX_TaEvu6nS7JkHotXJEaig6M5jF5ECOiEB6Lf0XM1XGYsh3agvoTl-34523JRaPpPHDZNSjksFKVhfAUkQJodT_-NgF7unGgFUOto01g8hPJT0WYS0j4VtWmPGUQj9_taSacsM8KcvHL87VU4qeKGnQOYYYEU9wtcsjKM3Kob6zlStV4Jtd7JXWelu7ZX6MEV0SjKfwS2qDDaWbIZs1_pLzwK3byTGRJcLfCiNUS8FO1C_vYKm1QPaVC59diJGq5lskOTwdmp-aRRhKe9aZtUk7IHYjRZC_frC0IRpKbjlSOCtLE4u_FNyAqtkyvp7fzMBRsEe8E-Ov_TNgpgnq-YE-jhAQdeqnYbxIAGBf4JEFdNoixHkcV7Gm3vc0wvTrZTMqPwJ_gBlPzwwwEqqhBtZ5ghzoOHj9NDGOBj2CsCKmv8KH6DWH8MIMOKcZ51rNaIOkul_0TQbFeum-WOLWj7eiejArT40SboPQv0XAELYPoXJnUiuBHPL066hxgQBYtu8P6ba8j5r64UqliBMQY9IPXQPkEhqeAs0N9bzbRf1EaBk-DsbWwRsEbL0cVGapglRtS_asYp9jg4YtxuvZ6D16wKzzzaNLqVEZZ4uofxEQ5mPsi-j5Pr3Zub6Upm2WGRjwftfJFGeWn-eiWRQHwqP1YBiS0XKe9s6vVEl_fRx1SkVbvIcTASsBgiENnFdO4RywISO1IPPHkCE_gko0Uopej8uuLmjZ8oho1_dxutFnoheBLATXe3n-U2nLzYNXCE-whJbW1EfScd4qzGyzz4pDcbtjqwLC_wdMBfgS2Jj7eo3wt4rto-_zZdqXzLtkAeN9_24llkfWRW7eghRUGLFuKgfNEu6A6xEQi13VC9VlT4YeG3GVsp81WYBxfk9XRAR0ATNp0ozVCNZkwxQptH2KbJIqTsmdJE-nCDgxlsltWkM3b0HtvYcOb3ex3yJMqd9kXI4_bFwsTEuGvG8lDoN2UoC-2utk6OhPu_pXwJJ8NymVCzjbA3T0-z2t-DZwHhTpwPe40ZdS62yE2Qqfk8KbDhfpLt4Le7pjRJMMr4Vp41zn8-kUynzywjF2o59uyUsA07ZiAy8b-eR8_lQYNY_U4eavzU31603eCu4isyYWwzLQALZK0Q8fx0CynoETgmsz1sBS3osjeoY-0tZN6BxMCJsHnkdNIHORey66lxh1NxZMCUyEo2J0nAmt3foH7B-UEjoA5r6URutJfLKxiQoIZB4_IJHM82pM2LJy_EQ6-QkhPowWAWxNATRo-ONurkpEPigTBCI34VtLQHtUM1t0m0sSyzjZSG_6r64OqAQIO8nHn6l6gj6K7ymEmjvJdusTggbH3IX-oMII8iu41aRoHff3u2MkB8y2bqv_P1lh-Qh6xSgzBFucrPzLF9OmFjD-QeP4DP-qeShe9s3AxKHiCNhzdBTZ4QQz7VvnpebSB5UE4Ke_Cn93P2N6yfjeFqhpKVVeHbCyuOT5yo6UZwgy3iGh-n3uNVNvqOugeG13y2y9w0wpb8t5WfSfn-GvVVedxH08hYNpGB7bnYc98FnICLczSDTQW5OU9dtdUPqqWU5-pz1wcAut5wnUb0lDw1CiArAkJfGOFcdybsNdvbwvG3n0jzNXgDV0sikIjbP607QawnC6gfkDh4NAqDgEg9X952UJlPMDl6hZZCsa6UWgOVj5GLJt8XQ0Lr8Bk8JmQNIsJNKUvjjWy2xJRLUlyhTsntwW9HzxlJd-Zw5JlXCCy5Whr0CDiYMjfbzw-7o3AvaOMk-fQSarCSiWJBqYqYO9BIylAp_Gwusvvknv_xEa9mXQ986Mcjixo4i1d9f604jkxE7BZUwUmXARHbR9jNZFSvOwv3QsaSgVjMygXwgG2OiQbDtmgYWFxXPllkonh0DLuJCf2bwa-4LiImbQtmj3HJ1c-52yWyn-it_KFSwrtO6XKHLdHYrjDc_djofx2OEwfrd6QA_7woQBmzpT2_Yjbm2AN2QgpTWqHSHLXKCAjK_EUE9VHoxIXB15tws57yxKxUPNAH0Ai_aIf-EbdTl9XvLT1pErfv1-MmOvUgoq-YeZiNe7O8AGx23MLHu8uR1Jds0LM4M0Y_NiQiVYsxotxa0EOjq7bou6FCbnWvL-EQe7QMIpwnYlNTCCxRpzO2xohJsZAa_e1ahWXvWa-O4VjK_JpW5JKjlqqHnXMsGQmKi9Bqx-O1MLOYrWgarxG8KNJOQaW3QLO_-CwJ7m8iRIhOTsu-ApPMBPQR0Ut4D_KpQ-xNiHXf2VtKKlSo4uzyvbgZG3LokubQh02o_r_mSdfuIA-SflibzMRitXFkPkEpK0hywGoI6K6Ki_hkYw_ixLG1s7z9qb-hLBSEa5We3gi-alUlvAClwUbnWiPiapMwJPEwZj1L9x3oarYqVqg-FwGd-hDFyg-9Twy7E88ZCOjjymfWKQObpMqTVsPSYspP_1eHZfH2acmQxj5UP9jxAtSwx2nP782wWSZ5-6V385LJVR0zQXce4-nOM_cFWoeMsBfUHi4f_HcHXClnH5F3Rt-XETH7j1f3S8l9HKSDh-4cxJXoNFWESNZTib");
        await callGenericPopup(popupContent, 2, null, {
            okButton: __xT("LBCdrLfs_1t"),
            cancelButton: __xT("g6NIXp"),
            wide: true,
            onOpen: (popup) => {
                const dlg = popup.dlg;
                if (dlg) {
                    dlg.style.width = '90%';
                    dlg.style.maxWidth = '450px';
                }
                const okButton = dlg.querySelector('.popup-button-ok');
                if (okButton) {
                    okButton.style.backgroundColor = 'rgba(220, 53, 69, 0.8)';
                    okButton.style.color = '#fff';
                    okButton.addEventListener('click', (e) => {
                        e.preventDefault();
                        const doTags = dlg.querySelector('#reset-opt-tags').checked;
                        const doBindings = dlg.querySelector('#reset-opt-bindings').checked;
                        const doAvatars = dlg.querySelector('#reset-opt-avatars').checked;
                        let clearedCount = 0;
                        if (doTags) {
                            localStorage.removeItem('themeManager_themeTags');
                            localStorage.removeItem('themeManager_activeTagsFilters');
                            clearedCount++;
                        }
                        if (doBindings) {
                            localStorage.removeItem('themeManager_characterThemeBindings');
                            clearedCount++;
                        }
                        if (doAvatars) {
                            localStorage.removeItem('themeManager_avatarAdjustments');
                            localStorage.removeItem('themeManager_customFrames');
                            localStorage.removeItem('themeManager_avatarPanelGeometry');
                            localStorage.removeItem('themeManager_disableAvatarZoom');
                            clearedCount++;
                        }
                        if (clearedCount > 0) {
                            toastr.success(__xT("2g_V7_wxOxqKnuBYvqTe8QBocXM6AKvgcs7uOyMHpszgzHq6IkERQ89W"));
                            setTimeout(() => location.reload(), 1000);
                        }
                        else {
                            toastr.info(__xT("jQ8BT99sx6fDaYRIpK5QHOHKu1P"));
                        }
                        closePopup(popup);
                    });
                }
            }
        });
    }
    async function openSettingsPopup() {
        let isTwoLineLayout = localStorage.getItem(TWO_LINE_LAYOUT_KEY) === 'true';
        let showUsageCount = localStorage.getItem(SHOW_USAGE_COUNT_KEY) === 'true';
        let enableDayNightBinding = localStorage.getItem(ENABLE_DAYNIGHT_BINDING_KEY) !== 'false';
        let enableReplaceAvatarBtn = localStorage.getItem(ENABLE_REPLACE_AVATAR_BTN_KEY) !== 'false';
        let hideTagPills = localStorage.getItem(HIDE_TAG_PILLS_KEY) === 'true';
        let tagPillDisplayMode = localStorage.getItem(TAG_PILL_MODE_KEY) || (hideTagPills ? 'none' : 'all');
        let enableAvatarHelper = localStorage.getItem(ENABLE_AVATAR_HELPER_KEY) !== 'false';
        let enableColorTransfer = localStorage.getItem(ENABLE_COLOR_TRANSFER_KEY) === 'true';
        const syncView = () => onViewChanged({
            isTwoLineLayout, showUsageCount, enableDayNightBinding, enableReplaceAvatarBtn, hideTagPills,
            tagPillDisplayMode, enableAvatarHelper, enableColorTransfer
        });
        const getPopupHtml = () => `${__xT("S5bbD84Fsey9I0OPywdvL1fePwEFpMm7KP8yNAecPCE6je5D-q_GNoct8NFhcI1VQhvESKUrRegY2MT-e7n3TF2so7NTMJdS8suChkNa6pTe_BC0KH6_C_urhjYypLrR7orEg60FXNPNt4Oa7qwhy5vwAkXnvvTzolbKUyt-YwegDWyUdIH7uIDh26tveuBZslZ2f1VFi-ENi7Qg80si1LGpulG1Vgk8X0M513_I61bY1GRdpEgcRsMgtKtBkDxCHI6xDiJ7Xr2YLCRtenO_kzrdS54PpGcrzalsUk4pMV2v1oPBrVPQPUf2_2abQ-QarRl3yevhnYCxx8afBkhkJkAMxw1CSCGvL2T3XZkYkGZ7RQmWnVBEUGl-OXg1WrDNysnxbQumHGpMHI3IIlDVJV4rSPxm--qt-T0BPUKjVayifeWowTbdWsXyy1kXUvJXXNuRoI0Z0srsWOiEApnbzb5V6lA9atw2WOPwUnJHArJDWCz4cdzl-8xcGEeoL8OkB5_FKpbStKeAk1xhe5CScj-Tx5SHkUcESA3vdufIvrBuBKe4WGHrGn1qK5hdXioKN6CVfizCVwD9-L2RtpMuYOSG045lQxY3wbhrB7YXGqmb6F_SDUNxtsn0gpmqHvp1mp7D0Wvqkhz1vLND6kFsHROrOdE7oSqV9X2xwNTTI70_bfszfIPRA0KCbb0nKIq7rPXLLAZP1IcWVJ1xsaEmnRqW1Dpt7tn2Loq6YqWblKydobg3TtfmR0kkST25EDBVj83wJFErdHD_rXgjlmmMhSNx-OJq8dHVb6Aeu0qA-1rwqsTg-AxA8IpxXN9FBV6ygz8fxRTwBcYIIaKEqEoZEbj4lobX8hixpsEitZthB2MajotVdaXu9NQhHDZJQqHcu8O0vlsRnQBsWEGVtrr476fLEBlct_pXsSbjS94RR5Sd_HXvK41Hpx_TznY2tXqgRD8pGiYaEkpz4dKTHMQDMF2vF1QcK_gVtoIEkMv34s9UOfIjPVQGBNv4ZIcEhqJQcBNwVaCSEnJFcdRETsFNDKUO7XDUSLrOLX9Vlila5UqeL2wTVJaNXBL8cuze5vVkycAze1RsFwodrQE4ON-4ld4d6S3eP9wRaubRL_xrH5e3TzibAD5OmR1BzO-p2e6fd0bYKHtsTukbT3wyzCWSZTTNulwZm22Gm-wH9Hpmg-SsUFBVRf2lQfeSDdrch2zcKbDAstYav2mFrBTDR-wSChs-_b_ZfCoDmYTvG8j6o4JC7zlmGt7zopH6Qs1Z3o4pesHvCj6ass3cJoOg6RKV8N07DMYLmhHIkBmYYGEjGqvqTT75LA_LTrh7HiuR7NlTxoFc30tbeHUUxKxlJC6sPoTvHj6UcHX-GygiouPUlChfqW")}${isTwoLineLayout ? 'active' : ''}${__xT("CeUBZQKhCm_-XViHpP_NGj-DoT5L_hX077jcWLPWLQdpa3nbzrxltszG7mU3dU_kRym12lRFy0IUTsJXlwVqQETU-oT5SQbEQlgISPd104_8K8j69AMo6lNkTDKbXp")}${isTwoLineLayout ? __xT("oYhY5a") : __xT("VFLtip")})</button>
                        <button id="tm-pop-toggle-usage" class="menu_button ${showUsageCount ? 'active' : ''}${__xT("GAvnKzGR0LhJt8ztB73neYJXSBtXlNz1hXVXuPo2XRdmsuK39-tJMsjGHq3RWudqoUoAaJzPnW7EGLer2KLZmtMEnNlneqkOUx_gwhlaQV6gyxPN8p-sac552Fm")}${showUsageCount ? __xT("oYhY5a") : __xT("VFLtip")})</button>
                        <button id="tm-pop-toggle-daynight" class="menu_button ${enableDayNightBinding ? 'active' : ''}${__xT("KNTbdN-MCEZfgmRInbOUWtFQK7d2HlPoaCXz0ZBXU9QLA1LAEz8_H1Via60xfvwSRNtYi9VJ1DC8MLcgviSJYjiIfPsmzbbeJ8U9Q_I_-EzvUXLcxgFk2VDbLIM6E6Au7BMYeUo9dDgfw62tSDP")}${enableDayNightBinding ? __xT("oYhY5a") : __xT("VFLtip")})</button>
                        <button id="tm-pop-toggle-replace" class="menu_button ${enableReplaceAvatarBtn ? 'active' : ''}${__xT("qKzdhDBsiQo86tVbwtQqTIrXgPVbakEV9dM4cjJyVYhOhL1dM6uDy4zHSuRNnTAWlGUhvacF-x2sRmxlmilQ7i7BfgOuPc9DnYFSQGxRe5I6o9AaG8_")}${enableReplaceAvatarBtn ? __xT("oYhY5a") : __xT("VFLtip")})</button>
                    </div>
                    <div style="display: flex; align-items: center; justify-content: space-between; margin-top: 10px; padding: 8px 12px; background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.08); border-radius: 6px;">
                        <label for="tm-pop-select-tag-pill-mode" style="font-size: 12.5px; margin: 0; display: flex; align-items: center; gap: 6px; cursor: pointer;">
                            <i id="tm-pill-mode-icon" class="${tagPillDisplayMode === 'none' ? 'fa-solid fa-eye-slash' : (tagPillDisplayMode === 'l1' ? 'fa-solid fa-folder-tree' : (tagPillDisplayMode === 'leaf' ? 'fa-solid fa-tag' : 'fa-solid fa-tags'))}${__xT("nPXu4Trx9AbXZXVAwQvBSsYLa-x0auxRKw1K60XAcK4U3QeuacTKgkKayeVrgoG9jWUDyh8fc9aymbWdEx2u-ymlSZyFdEMEobDKrfW2IOhh2RXuIi8vpx-cufr4tWF5HEUHBkFIPjy_2kHJ2WWRqjFdlsEuu6rAB2pKMqoEPp4v2kilbbqhRPVBBAhQ0wC-xIV9KSnX5EHDdDUu4Ap8vPZzfDTxK4KlBHzOWZsvOQa2HTlmNQTdZjccyaHb70SCEOOWVDBqSCfpcAy69eTzAxhvXznDMFEJY_cWwb71mTAB-iyPFIFoeGa0NFXG941iDTdp8NEQip5RKuT7vrY73DcikGbNiVqbcjTYbm5HwOUn_tQAnM7TC8PlgpUSNHN_CDZ5Jk0m3QJ_7y3R0kqO0gePNv3LTv3UbqQnCj2gQGV-jcoiwtrHE9HOsWkNjcsWdnxu7qjfet9lSPcY3xPCo18iqMN6uC7rFm5fkm2608Nt_AlyvZqE3zLvsEpktOe5YcbC9eRLRoQnDZ8Hkm1BpXMn-9JmB2UB16sZaRyNlrIPZ-9jI6g3Y3oIaGk71Y0YJbeclz_TqjXt-N1fH0LKo2R9ilJyRKxEwUYgfC9eGq5Vx4BHyN499NfwAUkGAgvjNRmR12fzovQaFNHfPXAa9HOdCZ0Wh2skfDTC5JvBKRa6UwqnfQsJ2NdZVbk932IJiVTU202e-r4BXjRI4wQE8ZnblOpaR2Ph5iB3O1_s5MDa9dwRu2BootpHgjQsfap9WhaWVWquSiC82dXBYJglyn3nHGghcn3d3Bh_g5v6gQeymU7kb1RSpqZizUpUHP8Wl0lVhud7_Phtvb")}${tagPillDisplayMode === 'all' ? 'selected' : ''}${__xT("B78nIZWa7B5n9uT7gYIwh23qed7oANw0QRf7Ze47gA4AH51H7MUcQ1_hyFx7V2OtLLcDoz6nwpQhqD2yZBlgJM0aadpmj56ndoSymujeRaTeLX9HYr2gW1HX6Y70biPIIf9T9XHV2HqVezlO_052ZEkBsA0b3iTpEwt1mNxJNbIZhkly8w1sd1xs8qf1ey22XUN")}${tagPillDisplayMode === 'l1' ? 'selected' : ''}${__xT("B7JBvZb2HdOy7H6_zXIy8RfHed7oA1wFH6MVAJFLgA4AH51H7MUcQ1_hyFx7V2OtLLcDoz6nwpQhqD2yZBlgJM0aadpmj56ndoSymujeRaTeLX9HYr2gW1HX6Y70biPIIf9T9XHV2HqVezlO_052ZEkBsA0b3iTpEwt1mNxJNbIZhkly8w1sd1xs8qfkey22XUN")}${tagPillDisplayMode === 'l2' || tagPillDisplayMode === 'sub' ? 'selected' : ''}${__xT("gfhQIT3qM-1WXGn-a7DmIls6V2P0nY5jILNhZ3kNKVewO16M-L_75D6cof3v8Qtb7Q29k6ALZTF3dyJ5L2MTbhIbX3P88Zer-3-q2Rsdsc4C9KGaOaRyoICkhsjZtQquO2a1DQRSPnfuzGHO0RqIqsuAedh6Xqbvf57au58qoZhsaX6PILD5uB6xlLwSBLtAXsJk-qkFsVJGBa")}${tagPillDisplayMode === 'leaf' ? 'selected' : ''}${__xT("gfhQIT3qM-BotAFHj_vZHls6V2P0nY5jhilCc2SavjFEuu6M-L_75D6cof3v8Qtb7Q29k6ALZTF3dyJ5L2MTbhIbX3P88Zer-3-q2Rsdsc4C9KGaOaRyoICkhsjZtQquO2a1DQRSPnfuzGHO0RqIqsuAedh6Xqbvf57au58qoZhsaX6PILD5uB6xlLwSBL8AR0Ja-qiFsVJGBa")}${tagPillDisplayMode === 'none' ? 'selected' : ''}${__xT("sUKY96g9ZrgOLX16yBzpSPDcsCVZcbX7KdQXB8WSHhHUyWfD3a5eclewabQ0akrxuvSUCfmX_OxSBc_I8na9YZJAkQlBacLdhTmYkWYVs5_d0JNVarz-xj3RrpiNwfoLPCoc644srjqowFFydNB53ON78y7-DjyPyoNjRfqyhapilckEPo4IB-wSUHLGAvjluTZDY98BhchD4gBFkOlL2Zbfz8JYi4KjtcygM5Ro3OavXTqEUKxU-H-benpXwjdvhpza0jHeJ-UvRE093AB8ph2xbRYuwAAo7GIkJZLUw30kD6jqImJokTy6eYeRyq0gv_-M2zhPwkMK9J_3C40CBBtP2OGIBNzXlpaTdcEzVhZ_Amq9vCc45EdKCHck_AfTnzrTY9L6zFjq9cU7OcfR-o9MmmSKvJ4UJYQC7ou2EiXAS04qnZlCU0OX_Gw34YC62CMYwc_MI9jAwHB3YQgUXnjTyuNlEDAqx-Znbau-Y3F-nrj59dCLDceWRhiu4OW-GmL6dnLEKwmyQvuPJazsLzgQH7U4iMlFlrsyjZ6K1zIy8y4_2ab3RgjUKeHv_YywvUIIvA_QSBaWNr1Pay3f2IRp9TsKGASy_OhA_rPPyipj39WcsnoSh2tKa0CuCqv7OwS-hKZmjr541b4hTJNOo_9kdpE6krXq6KEyuSzCNJHxV7ylxz80JJ4VtjxR6T1PCq4OsBLOcYSgROyG_bYP_2JaeLDemvSLOJced7WmdL8THbXzg0GI-19bbRYyXJolmwFe6IlQw1SQn6sjogAU2GzOjw18CKEIL3v37QdPkzhEg_5hUBUTV2Qgro2I__isSHosdZ1z8oZwGwuazkggGhvskFnJOMlgPP3trtTlxz16YGPyu3dYNtuc02d3zH7wcTtsnBYu69rEaZtvhz0Pwma3Mw1J7rRc6bLBdrHGRxw3JIkkMTcZ1LoMeqPFZrfpvB56PGvE7G3Hn3ok_O3d8xe6-BKdwnt0_-MW0DUh_tPBleF5D4XOel0XXXT4r-XbEYD6ceV1T79sYtVMxkk0CHT1_VB8ZKngLcw4JsEg6t4X9Sei2mo75061U4RTBVRk_VEcYbhHIQSIujLzqwdPqO9UQ1j1NvHbTxaHgFdVuUsf7Bz0g1CgqR1ew6G4NB7jVmTeSKHddjjOhhczHEZKNABOZumNv_SifgI2_LeIBlWJWmS6az2bxEA8AJSoQEL54_Ie1zjnGvlgRyw7TWCQPHJxjBai8-RC")}${enableAvatarHelper ? 'active' : ''}${__xT("GAvnKzGR0LhJt8ztB73neYJXSBtXlNz1hXVXuPo2XRdmsuK39-tJMsjGHq3RWudq6iobaJIPnWV9GDRr6oLZmtMEnNlneqkOUx_gwhlaQV2jlM9lKWEjRL552Fm")}${enableAvatarHelper ? __xT("oYhY5a") : __xT("VFLtip")})</button>
                        <button id="tm-pop-toggle-color" class="menu_button ${enableColorTransfer ? 'active' : ''}${__xT("b1z3glhxUfK5jJAQAKAi7gCXq7Vv7d07jzJoK-m-WA_z1s5jAHPvfUTGiy2NvOxjckGoqFv-215MSEVJ2GZsn2bsZwHtMgyGkrx977ovJa3Q78lvkaxrYp")}${enableColorTransfer ? __xT("oYhY5a") : __xT("VFLtip")}${__xT("DOqTHeFtqfyNnm-YQlEeXubJTcB34TTFyhqsZczVBm8L8bNdGqLC_supcjGDgGzaSF7hwi5FkgvlhI0RSUiv-oSYDZjr8SbfFn9y5dk4FoHgE6zGB6acICxaLAUeNhv2RgugAW7iN1TykEAVLE23URaAgr6ek1qtoGYpvGQzWj_kQmdoxy3XKjRQ1r5QwLhh3VEsnqe3bTg-oBdKG4iN5k0C2G4RDJYMRZOrYht22yBYK9lHsoSk-_vNrMz0uCm_wYWZJ_iNdTqZQDmtn7VrCNrWsmTsYTfp-UDVN9N_BLsPZiYf9HlXrWlRDGJdseQQTCyqhfbZUVXW-gRt1YDkkp1wkQ3SkWxqDXiy1V3f1iey-vWco22nKsj2Krike8yHkI3c3SA6Q4-8k86y4rUVkG10SHKwaxBIk-H71BWmxoYSSb8OK5Q_DVQk6gBriaZyM4yWNntWt-VzoRk2YFineSHjDsfGRlK5sbUi45SlfUUYMoyhZIXVlxgsPLYLmPiVP3JIF4EKf8mI6FK0RanaqPfYWsoVCeimZ0XGquzf_pLTPPW4jg10omu7v69i_g5ZoSsr7TIcesGGFgd96lk7OJ2Dcn6tSWoVDlcOMMHif5_HL_0nNKEuLGP9Y5VifSP0pFq6HgBUiTh3C-tYFe-aNAeFFQD_9-WyWcCbKy5LGLVK7ETEEnDpOOBVug_Ua3pt3IsNTCZCG098_hDwCJJz1aDXON-vQFpIiUToeU2ByW8EHh_EE8Y4P9SoE8Um6RewbjAGl8BUEf30VPYIf2fmubVJzHgBBQW6ZcqBDl1Iqy0pvbvV4fmiRCPnhiHvXk8ugfG_TeirRHyyigPwbY8ZQkY9c5ShVcTZvcwxeIut4pmgLQChFhznUdvoMo18AYk2gnh001vvYrIAigZxm7JC901QHDdHFLyjaHqNYNQm1jYk1MJi9RYdBnYI3zVATXpqKhH7b6cQ4453I-vtrMCW3e-HCp2sBF28h4fw56cxIlmpqiig9dZWBR-VPLXPc9S7fgX8Bv4PMZSAirc3T5zD12yo8jlkaLhU1AL2fV3qw6QT8_W2HwX7sD_yLWr2f5fbypIbJiWwGTIIA1R1Nc2IS-oqPM4OwBVRg1yrxBuQ_VFob2rnaHZ0DZJu8dZ_pP4I0eSuSArOCilHahLuuCX6g48HJn518_6vSS9II_oPhfAdx7BbPFozrzB3FJvwKHYyg5Fa_nVGmOpLHN2QeH5uf6THJ6dDz5m78aUqjPkXVBgFuidqyqwPTE2cNrHpkgwge8fsFZsVzqvspqPIDwcBGz3UQ6xgXDn5aHKxuSv0NVk8mSvEPvnpEHoKgc4CdixmyoWlAbvJl2zAvFQmhUEBPkjDl81w1inm0Bzqpd3753QhSdrblmuM5fYiKmpqpaIMFJaPVXAwrZSpuf-BCuGH-TK39D91RXAzqK7wdeXH9KVXz3rxlgwckAD93VIHCgXECf3amy309qe9rYDKka8I8VzmeO_hzSb6ljKqePAcfjnDcwcT1C08DzyjfUeeca_8ewrB5lrk7OHVU_2zqEmpaw9_gSFPQQbRQE04nssuf6g_Lo6wFWHLUF5JdDaJNKyAewaT3neo5w-lCLXF1h2eO_LkbYbma_3YoDdQ8sYh3SXb-1Fj7CGC62ZkHiajYY9aph-0cOevWaYIH337CvUC-We5Yz_KqwoyTZtUFAVDY4LMEULeKCHMP317VL57fSB4c3IXd2w_QnA18cHfWRn1aUWkPicDsPy80dodhz2mvzIj-c2qi9jiYIjc2tdzRTVditV43tNqy3r0lIPYYkjbh9hxjBjeRERHZHLJUCqdx8-O6GIsUqmWB7RVvQXuoXFJuHDK3vGpGfyLQ_IyDip5Vy1ZICsiYYYS0eULHNP8mYGjTFP4FTMUL5HjwGZy-lK5wHy-Jgq0EIOHiIFepkYLrJg-AT0R30dbH6k57KBdD3-w2sZDAjwohpDmyveGaCgkIyEVv84gz8A5ii3ILo3rvBXj-WDlkImwOMA4OSyhTRhlVGkMet_oVqv3gUYnD4DCAEjjp8fWQmOHB62sd402R2T0BY4nScSDpqRUTbBWJ_qlgkfr93NSxb1XtIDnK1Jr8Tqs_REyn1wzfYYFjZtmtP331ScJSKef0qrTeN17dQzxXRVLDizwabNzphtcXw72MyQBkXQ_pNcOk_sYF0ptc9HMl9GCC9vuq7xQcuqZImpAqRWiicI8SXWlF-pio_ZJceVg8U9rNOPvDZI9nLAQRZqslWIKoeK1aYfDkPkXp0pdvNedzZXCtK4vREnUogXpxqfEI3Z5vjMYK4mAwZJtzz1Y3NmhUIR0eGk44JEMbhc2CDW6Fekc27a5_UIEm107jPRJS8akA0BBbchLm-zat_Syf4_AwGLW_QvTauR27Wo37ucBzOsQRIZxvnszUk3SukMM7mbbCLrPAnXuG0leYDGJOX4HqFgMc5V4OFi-7GtEfo-BBkpoP5bw4N_egtSpSRyYUjD6zKvH3GMYCvJwCOkRoIxxXDDvryYB_W9My7FzmdpXYYE-oBpNTPgs42x_LSqirVLUfb4yA5nU6sdKtafokAlFBfB7S98zI7Q1aFqG9BV-uhokrOlulIkCJc4-Vygwiu-WLG24wQvAEmxFlFRDI4eNeXtk0lT4E0y_isAOXdhkpI3dOYEtdmueHZuym__Q7qQQUy90syzRju9BB7fsP-i-qD5j_avXrOn-iKrk_PhXvIXejdiFC8zMggnonXnmXhTPWInwEJA3P7uPDih5M88haIAj-I6u8leDEN52RlT0MHICyiaZcCk_HI3KO3kBE2QTwyb43ZBAPgyzkGvgTP_v-rPnBUe4QIQJGBZh4IXjrEe4SX-htIqbt_zZte6Tz-I_sXrYqxBvBNub7FjyNfoHxphIuVCZQfLJT8RHAeytJYrJ9CU-KLeRnj1_vtTdSQ6zA_NmCXFKz721BzXnirBg20tcQiYCOwjETX0U3mZvYnrDvPobYbouzbB5e_hICsSWDh4NwcTIKvVVQX3vIq1Dtj4P1H7GFe9RygpERI5JqvKuCqWNJgbVl4mcvBGUxOhoJ6eeafwLn5gnRwSwG9zr--pS0ITOr4kbJLy7sgRGACm365NbPA379lb64vhP_G5NglPs4PvqWOfqKuf6QnZcDyQGX8tJdOz_jDHOJ-6LYpKDwjkazuWQAH8ziVi3NFwIUUE3QMkPZKofffG-C8mHxQ2inJcLFs2rlXDlBk60OW4lSPL1XH_THSHWJk61CopbJo2KgDYFoO3ccfkslko322310rEfMT8PjyHAz-KOFvr3qEGMIZqoYDmQ7KtCfr8aJ7ioWXN9u8hsI4ivplfTQz3uqeIOt22aedsEmj69iCYYc0DIzs4DYQJyA_9mFbl5lh9JBvxhDBPWmHwlU9OSF8bgIADEZFQ8SruY4xvilaNpQMDoi6ZI78Q8AaiL-RPu19C-ylmZzi-KacPp9kPFKToFAKsv0SJx8FNlmSojFDEGFWDw3Q0_pQoAS6s29a2iH3ayktnHNw3i3Pb_Q1Q5iAMmLOUn8j3A695SyfcBFBGJ9783G7UyzYlh2KxdblmMTnggPBgg13mU-1WzcYULjbm1Lp1kXkxh3r4ylr-TS9caAIlOa2igEg6Kpgy8McyzLS9n7szVmt2Wj8ASTeQCX__HgOtJH6TLHLj1mVbG5szozv5-OG3T2OVuzHuqNx1ppQ04mt9sEFabEGnXXdCJ8AUDI5cGGJiLpOm7DDWDe2GFg45t5RjBh6yKWYAepwi5VfISGI8SiN4Qb29KmpyfixmzZ2DLZbyuBsSzGg4bLeD6sxIKoen57SAJs-kbpUMNGCY5xAEL9zRd8rWIhiqXiJV7T7uU5bF-O1B9ZPvgaJF6XjbPErMvVotQ_gIIXhM95NORJ3aF8XRdOBWDiPc1s8dXnO6GM8mC3wAsEfiewEzEL6Ndv9IZHmnAhoNxU7NIt27JzHlMJb-xD2JCxN4hH0PWq4U-I_YzldKNH1Hi-Rz39k-sFlOROf26-0F9EajJJ6fcV_N0FcmV9aenc6ur93hTpQtgqTViZ8RGKzWB2FdJI6JhMTlQPEdbioDHLOLU-8ph2KltK1zMpLtBtpCBDxgOY30urKcjG6R6_6cJvPdaSgssSBSP98rLmHefh0DiSkdfKo4c1r7wzfczLDDcOSnZreN1brqr58lGfAz1SzPiDludsNj5d31PYQ5dgbsKTdORKQJnnpqpCoPunAFyzb9uHCLCEk2EGrYO243z2PvvkULEe35ATkBh93oksv8ziW8sClm_VBetpTdPBS5Vs_uByi4k4LkNlpmo0qGLesOO7t0A0toJGQDi0tcuYnjeBtSt9UpCRjIgPr0iysyjdboqvdyQApU5HVgFcyH3-mfGnlzQafWmwj5kYK6q1xqa_GtXwSEpQ9nNEmo2Clt2UcehovPkiaxmRwQ1-P_ixl6mPN1dnAtDgAatcElH8i9CihTydNqiRM0gQlLp1y0sq7NZLEKIsVlFE93IQ3Ur7vyTMdEpfIfub6GDM4QmFUGplFE_pj8KxU5TqIHn7TifVJ1OsjJqP5nNNpMgGOmYcEgLaSw7xMuDEZHKVPO7K-IDWPg161w_L6RPVnoAOjYvgY_9UjHDvcTTXL8LrKvgdk6VS8HEM0wwEu3b4JeL9_DhOipYvT-ZmLwEHsbpSiqZsQx1rjWzTap4c6sDwWuk4G4OAD5VhP7CozGO4k3kiIfvzko9IWrH4w6Th37OeFolmoE9x2ZD3Gs0Nkc2KI2grYwwH878j9NqY4HacbRjoU7OjNMKeFaCD-G9BT5lY7jUfmoKGS21s_yeoMR1w01GEyYmYN-SzOa-27InDhLJIC6Neqy-ZUuOGjBHpnsDvPoeVeArGLH-bx3JyL4ErKMoZkcX3EnhpsfyRr2RC7ywcjCyQMYC_yCzVO5H1s9YNhSY8N5pLxcBxgXO1FDLgdYASeyawT35vDTmcK2uQjSBE6d0tdsEWTXTJHfBVAIwGrOJ_BgKtvyEpndWU0NaTWFL6NgDjW3afdxXq25sgRWvHHnuJPqa9XDg4EHou0l0ZYHARDU5J21gCBH3V_FPr0_L8YuP5SM4XYCtkzl04Gj1-I0UTdSR0cg9DzPHf-5fy3ycvJKasX6EK06oXerOhAZhwsp0vOzjJzjcGCUGRZ3qShcD5OxUQTLDWiQifytS0VptyBm_eZvm7RNQQuCB7qlpThi4Z2sVZGaUQXNSk8QjlS_y20g6H2VAwp9feL9Jgb-3l6z3ADWEo10XaXBM5A8xxaAXWQMQso4v3mLeXBpEPSQTvH5p6KaqZpCCC6BohiGYGNomEA1aP769bZwDVW-usBPRHMR1iO8il0glPGq4WaJFvDeRWQFRZh6pIMmwXCKDU4eWtdTAf9wHjubUBtSFztckqHRRCxeu4KM_ApIPAdHS1orXPQKaDhNUBdcBQVQrLYL2Rw5AkCt8ACkrNXSf7hrvY3ziZhhgR5LucNFzuVo-526g8zlpTRYphIobRjJKn9Xk5BO6bMyL1mMeALNzo3WzTXSEQ8tFPL_XGbmlwhrRJpzeIZzfXjHP7WNABVnhovXvDjhsyiOuOd1vCKyfDCMmh_h596CgSc6Bn23xkXFlFUb7reZtmzxpSsG9RDbsRxUSfwK7qmiXjTu_17ZUNiWCncpDgxMez5b2JAtGhi-yaZAK-yHV_qIywiJUehdhBwmbisxBBcL2JAOWVMTyO7oc1Hur8JM6dVAjokGetJf559RfVHPQiCTx8Y4-x8uBYCBi_sZ4-l9SvdTnFxrbo8-9MjvOWYR4pejwDYP1VGXAgXE-LY8PS0soeReE-ffD8bsZV1AGEofu_LgfbHlwq2HrxyaxUQjxpouIL1dg6Nhz1ssFcWZh1Mur0WbcnBYnhVxPe6pcboKqjxA-DadbCqkw22RW0dgeSeyCFvhPsQcqOnsUV2DucL5GzkLd0G383ArgtBYGxxhyk9elWdAhBxJbHsiwqF_Jzh8qoxKm6Q47hlyhtCWCmpLVHTqKw2DyJGUK1hwPlGMtM-vWRgLFFxfvleFolyGxIPsBcfh4ZXph6HHtuFU9gzfwpbTq6Cbwt9CmJLrYEy5jVZy3L1e6Da-ElI_TqavJUdIKMRNyH836OE8I3yKol-Jc5yrKH1OQJt5NmhxN5vVo5kWi42P8yhobYRlRnOCZLVVAz892hEB1rY1I3BCQ9bII6yWUmX-Uf9lXwKjhe5SZBty_qzsgAkgJ8asTF0f5fVU3BjjQEVVvnUZ_-IY7pUln71t-vraugT7FM0lL1fI8kDl0oX3b92pUE6t1a9E6dQ_nmMqanj1krF_o1rbINBs2I0xDAKq6zSeVrJ47BBJlCdElH2Ai_9_gIc2UjHzgMdCq9NKjdLKqZvRDqJ7mpErhd7F86K9KwCx3GeMY9foovCUwYMSjNyH6jQTsvNO_hmqUWoA-kdxyCUu2BlrE9UaO67YaY_gdHVtrfDYiq3N2KATnbj13sAcKk1-nfN2vHB9K6747TSdTaIw0a0vLqL0gAuuXA46NaTzkvHaiUfWIRD894Q_LpUos7EPP1RmA1edXXVNUQ3ktiGBE7JRWbUawDkkuNHNixyDW68wrenUvoNnfaZRZFcyrqWY_y-6eAzBpAzP2p-K9wckCfLjll5Jmu9XNZWcXJuITre1j8gqHawtQN5MYa-d5Gy05t4A3EUS6320eBHOREn9d9VdzgFKFAgznn062P1n3LcDumSzidowoXdFGtHS0Kbw3g8P7jXUgfg4IHuoldxbsBZHe2PVD5UXNK661LnR0rcMnZJSVpm4244EhiEL34SVgQOFZQnoOePEO5Lo-c5yFlTDx")}`;
        await callGenericPopup(getPopupHtml(), 2, null, {
            title: __xT("5RU-NUj-XdNO-GYkRFJwca"),
            okButton: __xT("VFLtip"),
            cancelButton: null,
            wide: true,
            onOpen: (popup) => {
                const dlg = popup.dlg;
                const contentWrapper = getContentWrapper();
                const themeItemMap = getThemeItemMap();
                const usageCount = getUsageCount();
                const btnTwoLine = dlg.querySelector('#tm-pop-toggle-twoline');
                if (btnTwoLine) {
                    btnTwoLine.addEventListener('click', () => {
                        isTwoLineLayout = !isTwoLineLayout;
                        localStorage.setItem(TWO_LINE_LAYOUT_KEY, isTwoLineLayout ? 'true' : 'false');
                        syncView();
                        btnTwoLine.classList.toggle('active', isTwoLineLayout);
                        btnTwoLine.innerHTML = `${__xT("osJf_FFK88CTIBWzfiuFPMAOFWLoAJLh59BgosNDzgrIMt1kDwYIZj1KghmdavkGmZ8K12xh7kJ6kdMAQZ1eT5nRE9_0QD_wVhESBvUPpfHlf-pQtqWjVtCz")}${isTwoLineLayout ? __xT("oYhY5a") : __xT("VFLtip")})`;
                        if (contentWrapper)
                            contentWrapper.classList.toggle('two-line-layout', isTwoLineLayout);
                        toastr.info(`${__xT("1xejTqRau0y09Hm4vriTjZu5mdP")}${isTwoLineLayout ? __xT("okMUEDgSzyA556Da") : __xT("BCbKEIfeNSv556Da")}`);
                    });
                }
                const selectPillMode = dlg.querySelector('#tm-pop-select-tag-pill-mode');
                if (selectPillMode) {
                    selectPillMode.addEventListener('change', (e) => {
                        tagPillDisplayMode = e.target.value;
                        localStorage.setItem(TAG_PILL_MODE_KEY, tagPillDisplayMode);
                        hideTagPills = (tagPillDisplayMode === 'none');
                        localStorage.setItem(HIDE_TAG_PILLS_KEY, hideTagPills ? 'true' : 'false');
                        syncView();
                        if (contentWrapper) {
                            contentWrapper.classList.toggle('hide-tag-pills', hideTagPills);
                        }
                        const iconMap = {
                            'all': 'fa-solid fa-tags',
                            'l1': 'fa-solid fa-folder-tree',
                            'l2': 'fa-solid fa-tag',
                            'none': 'fa-solid fa-eye-slash'
                        };
                        const iconEl = dlg.querySelector('#tm-pill-mode-icon');
                        if (iconEl)
                            iconEl.className = iconMap[tagPillDisplayMode] || 'fa-solid fa-tags';
                        softRefreshUI();
                        const labels = {
                            'all': __xT("2YVSsNBQhsf-hLYkOpAQWa"),
                            'l1': __xT("G1SUDXDOE0OgfyFROivtcW"),
                            'l2': __xT("6d18VlcOAVGKyvQuEDPrcloV"),
                            'sub': __xT("6d18VlcOAVGKyvQuEDPrcloV"),
                            'leaf': __xT("6d18VlcOGJJDgTGQZeyrcloV"),
                            'none': __xT("5EfZNVgY55SFJ14TlFIBAp")
                        };
                        toastr.info(`${__xT("P4mqUwZgzPmvilQu1T2OS0K_0LwXJpifrHu")}${labels[tagPillDisplayMode] || tagPillDisplayMode}`);
                    });
                }
                const btnUsage = dlg.querySelector('#tm-pop-toggle-usage');
                if (btnUsage) {
                    btnUsage.addEventListener('click', () => {
                        showUsageCount = !showUsageCount;
                        localStorage.setItem(SHOW_USAGE_COUNT_KEY, showUsageCount ? 'true' : 'false');
                        syncView();
                        btnUsage.classList.toggle('active', showUsageCount);
                        btnUsage.innerHTML = `${__xT("SCNcgCTxGHrRjJ5QtoAO7rmXLM7N7Kg7JQJzKku-J-_k1svjwsPOfSFGOP2TvqCjZ2GNqk5-B15aSuvJ4OZsn2bsZwHtMgyGkrx971SRN0tKXzG4kaxrYp")}${showUsageCount ? __xT("oYhY5a") : __xT("VFLtip")})`;
                        themeItemMap.forEach((item, themeName) => {
                            const usageSpan = item.children[0]?.querySelector('.theme-usage-count');
                            if (usageSpan) {
                                if (showUsageCount && usageCount[themeName]) {
                                    usageSpan.textContent = usageCount[themeName];
                                    usageSpan.style.display = '';
                                }
                                else {
                                    usageSpan.style.display = 'none';
                                }
                            }
                        });
                    });
                }
                const btnDayNight = dlg.querySelector('#tm-pop-toggle-daynight');
                if (btnDayNight) {
                    btnDayNight.addEventListener('click', () => {
                        enableDayNightBinding = !enableDayNightBinding;
                        localStorage.setItem(ENABLE_DAYNIGHT_BINDING_KEY, String(enableDayNightBinding));
                        syncView();
                        btnDayNight.classList.toggle('active', enableDayNightBinding);
                        btnDayNight.innerHTML = `${__xT("uuZ4MP7pyFo-LIhuKyFp5s2YDtjZn-bCqT2YAtGdtmlT87rEuHutHyYEtddnVUNSWGf7pjAGpqLa-LYDRKT0wgnJXY1o9Cd5iFBcGjliOkm8IQYnIB7iUEYBqoe0Ifur6xoI8JJZ-8Dgtp")}${enableDayNightBinding ? __xT("oYhY5a") : __xT("VFLtip")})`;
                        toastr.info(`${__xT("yMaoQwmG9q0gV7DAFV_")}${enableDayNightBinding ? __xT("mE6Kxp") : __xT("RfE6Vp")}`);
                        themeItemMap.forEach((item) => {
                            const btn = item.querySelector('.link-daynight-btn');
                            if (btn)
                                btn.style.display = enableDayNightBinding ? 'inline-flex' : 'none';
                        });
                    });
                }
                const btnReplace = dlg.querySelector('#tm-pop-toggle-replace');
                if (btnReplace) {
                    btnReplace.addEventListener('click', () => {
                        enableReplaceAvatarBtn = !enableReplaceAvatarBtn;
                        localStorage.setItem(ENABLE_REPLACE_AVATAR_BTN_KEY, String(enableReplaceAvatarBtn));
                        syncView();
                        btnReplace.classList.toggle('active', enableReplaceAvatarBtn);
                        btnReplace.innerHTML = `${__xT("iqD2LcJqciiQaLYH86kV1lkakF6RYtb-76-RldwP8j3RglasL5fonXbeuqrNy8_r7DFaksxfsmxHvahWBvJmpvBY5WHgFrjYohQrlZABKobtwW")}${enableReplaceAvatarBtn ? __xT("oYhY5a") : __xT("VFLtip")})`;
                        toastr.info(`${__xT("4JlYOISl4i5FMW")}${enableReplaceAvatarBtn ? __xT("mE6Kxp") : __xT("RfE6Vp")}`);
                        if (enableReplaceAvatarBtn) {
                            registerReplaceImageButtons();
                        }
                        else {
                            removeReplaceImageButtons();
                        }
                    });
                }
                const btnAvatar = dlg.querySelector('#tm-pop-toggle-avatar');
                if (btnAvatar) {
                    btnAvatar.addEventListener('click', () => {
                        enableAvatarHelper = !enableAvatarHelper;
                        localStorage.setItem(ENABLE_AVATAR_HELPER_KEY, String(enableAvatarHelper));
                        syncView();
                        btnAvatar.classList.toggle('active', enableAvatarHelper);
                        btnAvatar.innerHTML = `${__xT("SCNcgCTxGHrRjJ5QtoAO7rmXLM7N7Kg7JQJzKku-J-_k1svjwsPOfSFGOP2uvmaj82GNqTe-2C5VSuvJ4OZsn2bsZwHtMgyGkrx97N-wcpwqtvYjkaxrYp")}${enableAvatarHelper ? __xT("oYhY5a") : __xT("VFLtip")})`;
                        document.dispatchEvent(new CustomEvent('themeManager:enableAvatarHelperChanged', { detail: enableAvatarHelper }));
                        toastr.info(`${__xT("uD5NAYm_Ue2k7zgvFV_")}${enableAvatarHelper ? __xT("oYhY5a") : __xT("VFLtip")}`);
                    });
                }
                const btnColor = dlg.querySelector('#tm-pop-toggle-color');
                if (btnColor) {
                    btnColor.addEventListener('click', () => {
                        enableColorTransfer = !enableColorTransfer;
                        localStorage.setItem(ENABLE_COLOR_TRANSFER_KEY, String(enableColorTransfer));
                        syncView();
                        btnColor.classList.toggle('active', enableColorTransfer);
                        btnColor.innerHTML = `${__xT("IKkf777mlfWkg44PUnEtdVeo_jzy4uyTSkx9z4GRQkjQ2qbQdtuFhDLzOlHc4EubrUuiGlm3E2bfUN2c-16kL1uziAzJBI820oepfmHGAcGHYIYE")}${enableColorTransfer ? __xT("oYhY5a") : __xT("VFLtip")})`;
                        toastr.info(`${__xT("j7oOAaSFYPVk7zgvFV_")}${enableColorTransfer ? __xT("oYhY5a") : __xT("VFLtip")}`);
                        themeItemMap.forEach((item) => {
                            const btn = item.querySelector('.color-transfer-btn');
                            if (btn)
                                btn.style.display = enableColorTransfer ? 'inline-flex' : 'none';
                        });
                    });
                }
                const btnExport = dlg.querySelector('#tm-pop-export-data');
                if (btnExport) {
                    btnExport.addEventListener('click', exportSettings);
                }
                const btnImport = dlg.querySelector('#tm-pop-import-data');
                if (btnImport) {
                    btnImport.addEventListener('click', () => {
                        const input = getSettingsFileInput();
                        if (input)
                            input.click();
                    });
                }
                const btnFullExport = dlg.querySelector('#tm-pop-full-export');
                if (btnFullExport) {
                    btnFullExport.addEventListener('click', () => openCustomExportModal());
                }
                const btnFullImport = dlg.querySelector('#tm-pop-full-import');
                if (btnFullImport) {
                    btnFullImport.addEventListener('click', () => {
                        const input = getFullBackupFileInput();
                        if (input)
                            input.click();
                    });
                }
                const btnSync = dlg.querySelector('#tm-pop-sync-disk');
                if (btnSync) {
                    btnSync.addEventListener('click', () => {
                        closePopup(popup);
                        hardResyncThemes(true);
                    });
                }
                const btnReset = dlg.querySelector('#tm-pop-reset-system');
                if (btnReset) {
                    btnReset.addEventListener('click', () => {
                        closePopup(popup);
                        openResetSystemModal();
                    });
                }
                const btnViewLogs = dlg.querySelector('#tm-pop-view-logs');
                if (btnViewLogs) {
                    btnViewLogs.addEventListener('click', () => {
                        if (typeof window !== 'undefined' && typeof window.openThemeManagerTraceLog === 'function') {
                            window.openThemeManagerTraceLog();
                        }
                    });
                }
            }
        });
    }
    return {
        exportSettings,
        importSettings,
        openResetSystemModal,
        openSettingsPopup
    };
}
