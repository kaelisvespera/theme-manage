import { T as __xT } from "./textTable.js?v=2.9.3";
import { prepareSettings, commitSettings } from "./settings-data.js?v=2.9.3";
import { getJSZip, isZipFile, readZipText } from "./theme-import.js?v=2.9.3";
export const BACKUP_MODULE_DEFS = [
    {
        id: 'themes',
        name: __xT("bFSQKRTTX3OqWGGO"),
        icon: 'fa-solid fa-palette',
        desc: __xT("CpNBiNYouz4kfLZqGshll-KiJNcKDESJ1rgYaZG52IsoJKGYg3SQxFRHQxGf7aenNVx"),
        isThemes: true
    },
    {
        id: 'tags',
        name: __xT("s2hOGtYMDPsLhLqU"),
        icon: 'fa-solid fa-tags',
        desc: __xT("haHkgZl6znrQ4FQsoftpnLHE9P68JKX5hxD7xihbEEIPaGnKkwBTqS_QJa1IHSeTgJ9LdPPfzf1"),
        keys: [
            'themeManager_themeTags',
            'themeManager_tagFilterMode',
            'themeManager_enableSubtags',
            'themeManager_activeTagsFilters',
            'theme_manager_active_tag_path',
            'themeManager_tagPillMode',
            'themeManager_hideTagPills'
        ]
    },
    {
        id: 'daynight',
        name: __xT("wF-LT1wsiYkVYjnmeUXicp"),
        icon: 'fa-solid fa-circle-half-stroke',
        desc: __xT("CpNBi7BgXwHkfLZqcsIC2U2XFwKY9ESJO-z_8nZ5ix_7ZQBv5L-2joTulBuGH2xqvn9"),
        keys: [
            'themeManager_themeDayNightPairs',
            'themeManager_autoTheme',
            'themeManager_enableDayNightBinding'
        ]
    },
    {
        id: 'backgrounds',
        name: __xT("MzZ5p7APjX63ep"),
        icon: 'fa-solid fa-image',
        desc: __xT("hgudVbop67RVR5FT26xukVVSkMkY69-29n6ufK2RxDAdCSTWL8xn7p"),
        keys: [
            'themeManager_backgroundBindings'
        ]
    },
    {
        id: 'avatars',
        name: __xT("ovOxYUEMB_DC0Dw6VV01Z4AN"),
        icon: 'fa-solid fa-user-gear',
        desc: __xT("642o6ay4lI3GMtPNb0BvvhLSkXURTgzOtpeCINtrWObHkrDs_X45xHlW83mTUHKLV2S1F8YOS0WDatuF4uwjaEEpVyya4l_jmHZtP56z_qCEAEYt2fBJ1Yb9ktWtZSLc"),
        keys: [
            'themeManager_characterThemeBindings',
            'themeManager_enableAvatarHelper',
            'themeManager_enableReplaceAvatarBtn'
        ]
    },
    {
        id: 'favorites_usage',
        name: __xT("EYNHXBzcidTnYQs9SOb31a"),
        icon: 'fa-solid fa-star',
        desc: __xT("UG-VG7Qkz1qWRB46IxVbXas2FTjskFY6HxAoodc5mnY2Bgt5mt8yP8AGf9N"),
        keys: [
            'themeManager_favorites',
            'themeManager_usageCount',
            'themeManager_showUsageCount'
        ]
    },
    {
        id: 'ui_preferences',
        name: __xT("pgFB4R60qNMEXQB7"),
        icon: 'fa-solid fa-sliders',
        desc: __xT("taUGNbYQs7IQUi8L7tK6V-V1ksN8gAFzI9wkJiTMDhnJGk8tPBpEBx1XwmvFlOZXRyhC1hfx_9Kz4p"),
        keys: [
            'themeManager_twoLineLayout',
            'themeManager_pageSize',
            'themeManager_sortSelect',
            'themeManager_listMode',
            'themeManager_view', 'themeManager_gallerySize', 'themeManager_colorSteps', 'themeManager_colorFilter',
            'themeManager_enableColorTransfer',
            'themeManager_collapsed',
            'themeManager_batchEditCollapsed'
        ]
    }
];
export function initBackupManager(config = {}) {
    const attr = name => escapeHtml(name).replaceAll('"', '&quot;').replaceAll("'", '&#39;');
    const { getAllThemesFromAPI, importThemes, showLoader, hideLoader, callGenericPopup, closePopup, escapeHtml = (s) => String(s || ''), limitConcurrency, onRestoreComplete } = config;
    let fileInputEl = null;
    function getFileInput() {
        if (!fileInputEl) {
            fileInputEl = document.createElement('input');
            fileInputEl.type = 'file';
            fileInputEl.accept = '.json, .zip, application/zip, application/x-zip-compressed';
            fileInputEl.style.display = 'none';
            document.body.appendChild(fileInputEl);
            fileInputEl.addEventListener('change', handleBackupFileInputChange);
        }
        return fileInputEl;
    }
    function triggerFullImport() {
        getFileInput().click();
    }
    async function handleBackupFileInputChange(event) {
        const file = event.target.files[0];
        if (!file)
            return;
        try {
            if (file.size > 64 * 1024 * 1024)
                throw new Error(__xT("uuGfAsFj6lSUHdNtuGeKQYavJxMoOg5j2CP4Z-QicK6N0a"));
            let backup = null;
            if (isZipFile(file)) {
                const JSZip = await getJSZip();
                const zipData = (typeof file.arrayBuffer === 'function') ? await file.arrayBuffer() : file;
                const zip = await JSZip.loadAsync(zipData);
                const jsonEntries = [];
                zip.forEach((path, entry) => {
                    if (!entry.dir && path.toLowerCase().endsWith('.json') && !path.includes('__MACOSX/')) {
                        jsonEntries.push(entry);
                    }
                });
                if (jsonEntries.length > 2000)
                    throw new Error(__xT("AIQs03hX4-ooz0FrsQvHk0tf0Ow3JDUudy9"));
                let remaining = 64 * 1024 * 1024;
                for (const entry of jsonEntries) {
                    const { text, size } = await readZipText(entry, remaining);
                    remaining -= size;
                    try {
                        const parsed = JSON.parse(text);
                        if (parsed && (parsed._type === 'themeManager_customBackup' || parsed._modules || (parsed.settings && typeof parsed.settings === 'object') || Array.isArray(parsed.themes))) {
                            backup = parsed;
                            break;
                        }
                    }
                    catch (_) { }
                }
                if (!backup) {
                    throw new Error(__xT("ffkjp9qF9lcifUOqErb7i062MmodDh7AEQ3Ygzq6XMmWDMpVV1e2Pn2O4R_"));
                }
            }
            else {
                const content = await file.text();
                backup = JSON.parse(content);
            }
            await openCustomImportModal(backup);
        }
        catch (err) {
            console.error(__xT("AZDfMFx-UtJIGgiBNDGCAhY3G6pDHKRVf5FYbpCXlcV0i7DeSvLVKUgJpCIUpMJrEa9"), err);
            toastr.error(`${__xT("1rKbN4_PYI48_EhXyoTyjA6XLVz0kcbbCHSK4_JorCHmR3JG51CI9E1ZcxqRrQB1zzBJyXH_")}${err.message}`);
        }
        finally {
            event.target.value = '';
        }
    }
    async function openCustomExportModal() {
        showLoader();
        let allThemes = [];
        try {
            allThemes = await getAllThemesFromAPI();
        }
        catch (e) {
            console.error(__xT("AZDfMFx-UtJIGgiBNDGCAhY3G6pDHKRVf5FYbpCXlc7nL0EUtUGZuP6u-LLUpMJrEa9"), e);
            toastr.error(__xT("08Gcd52uPZA0Ckhm1r5kK3TuNgjC9yYCFMMY6b"));
        }
        finally {
            hideLoader();
        }
        const exportDlgHtml = `${__xT("-PaP8VldT2Lkoo5qlOYVnTAy1ua6RopF2m7ZMKExzO7WBTu7hR_tLF5CZEbpXnalupdJ-ogakeFaTysxy3ExwbEAJCArMmAwNvk2khtLwmIDsB6TcggD4p-Ex2JVbFYwEJZTWxamhk21jUhh7cVWLvqkfzABY7bI1PHTofG94bEXJoAKn33ND_uAvTr5I7woUYdCFnfiRbY0bayP3QIwiq8nC9Afc7MyHcgIKC478Nm4YVOaU1RSvVffPIqPKqZDOrhYeALwP93w82Oneu-0JTlMX4Id-ganHte9Cs1Qo_BtfiWymj7O0fIAO5E_hwnj3RXkgljUrTJajYr_Mx5ZwMh1ZJy642blnxUNhsf_E_e_OXtEVKXgNyrmkVJyfxxotCY2vfdoLZk5yAWZaOrk3jti2FlA08sz2NPD7zuQj52QdFeH9Y_Z-I9EH5NDcMan7cHIhowpY4THss8Wkl7dCQn-5llicbOk1FGgxQ1ReYhb173FgiXKzrpddPhhHNQisxlKFeCPhLgXus88MOc68uzA3wz4Kg3itHkux7N7L_6fOtWoWXakB22Nb9cIsd33VXLLSA5DdoPFnxq3r2pm_XftVaZermWoCjvPP3v_ck28_Qo-HBXGI9iY1YJ6vEgu9O5fkJrAa9BJY-qeU9sIAQdoWbHKj-nSaIvhprYLquVUNU_WXcA96MbAlvOSNw-KgxR5lkvC2r2vF6_vmO0rjMesUuJhPC_n4rRhzOpiukLo2dD9IEvW3HU3k_6cdqyVtaK9l4v8mefEENnBt41NGM7iJocBrDi7GD9jyBwmYD2CtJs8yojibmT0OQGdcA1OgZF_urPKT38QVpzWzKeiT7u0FljY_XgG5agyhzqKOEFxQ791v_Pjm800XmF4P58ID218BUm9gilD6ZGYFLRhjhRXWm_qbFP20TXUYN5lBrqGFhyL_VEwOmoc1bOJPP19EzGEqSTxfB1Jc4ZpQDeX20Mwo5SQaH_G9oQPNYii-e7RZD1gpVZcVjU6TZa3HxHWdP1uVTpbQiepMjgr-PYVmbyVbWrsr2Z5lwLOkynCsMNHvreg13cE5WjYA_Lg8BzssWLHF8GeQ2q6ZgFzorWlYr9Q04IBScNiEhEC1b943E8K7qfqCCR5lcdubeOFkjtGAVWdNZRqFSi6vM3AKnLCYgtTkDODhodSpOuSIlNStbfU8MQPzqz683G9HNlPCci-iIq5Wqr0RuR8us23rE87j7onBi9-JVfIbCeg4Ak9tO5GkJoWTyx5gOEz_1KANBoC-LaDENf0H62Q1qo68iZC5mZSacAiRT6Pn--wHpeNBLyqn-BTbYIAGSaO0J9Cqb8NWiKQHhP54ttSmLW6MFRbkf8wZRVF2AXGZwKbiMdf5NPcHC_kphNcLDGBpjVvo0BYf984DFo-kzKwDggAygdLIGlSdUkWkCeTz-57vSPo1Jjdz-w5adNhCWvP50foylLmGrUzKSVQ2QYXgrCvt41D1Eh5Nfo50agtOXgMaTZCwS0G_shrLHl2lb0HkBq-wUgZdjFnZQrGbJopNNdWXWJWwqV-k4FOzCc3wtZPnpCUdNDrdyaoAWHjHuqavPiwVyl_Rzx_KXm8cgfmq6T9fJQDZTq-LEGhmbgG8VSXffMFaCLfzA1w_D6hSl4g-Jc74UiYicf7951hE1Nbb-j2GbrVUfo7_wXla-KK5u-u1G46IJSQO-PsdZfe3JsKKy9iBkxVQetcTIhgaFVIgnS0J8Jkhv1izj03nx_jIo71nePV_1ALelyoB-MY15-k7tBC-YfYDc1Gnk02aZmJO98sfs1akknWwbhp4cFrRN45tvaio6EF83gUoD97qnCCO5A_6nG97Hx5s55nCrCYRfv2DzLOKmJdqkmnGl3grEc8BFAgrdZcmp0XTjJ_N05FZpG7JikmdNwGEo9IlDyuAgIeFPYYYfk6cu_fdZ3_QFZTjO0Ek3Aj1x2tWAJnrwjtHy-6C329QbP_y8mJBq63F07evH6uYqTyPc22GjP5s4z4qkQcQKzdK8sWYy2oPxJ7Rs6cuWIWsPUlIVUedG0_h2fhNgA2hXRs2z6-FSxXbgp4pBuV2ofR3gCrS1Uv4_0jK2XTzpqXrh_2_yd0cFogAxIzHDlPtkN4QnQBY97buxZKcK9CZcCuUWD1Kiw9JH5iSpDNKuAovldM4ThlhD-AoBbURMhpTJBaShowYCY6blN8gJu40ce8J-CvqnVWrVl-TRVLnSG6JNvZv31dZLXjM3GH3oLFeNSYc2S1N3ZCMVdS-OtZog2WCxWsAIthloZz_nmj7SWfQ3e7Q4se2eiOkKxJwl4T11gIajGPl6VU7zTlWLUerCHIxlOC-OlOTAV8jVAUhifLpl43ZqGKUpi_hU3nzL5ofMMCliHDynjhj9XwZMwGIf4FyPZQKEovh7SjK0u12CBTYjn9f2ZWFXRyCSTuE-V1z-fYGww0unRXHbqx6iz9C88wWLjGrUr_mCYYUuWHIUOuMuytICjAEMmEiI1cGh4KyUdE9GABXUzYqCG5OrbAcmsZciUl75pP75oLOtsjvik5QXC_t7EDSHf9Hm198-hkQK5uR7jhPZKChfB36x79ZoaarsSpOHnekC_TdBt8S8B_5ww-jA7zwWy96B6FlHq0fV-i69RnPG0MjyfHArWGmBeGQKg-hxEAPsKaLxgnw1pya-pC0EM56TfZG_qnX5-ZwT7G7HIEV0O60jQBWbpdj3gjQ4T_P35PH5aH40twF13Ncgde9_-bvATwBH_PxLS3AYL3WxMulyJ0vDoxiG4_jGq-DqeQ0bJXZJoNUxua11RBO2xWSYbajgstUpA0D-_7rKpyhtxuQHjoK351ZmRov7X0Jy94LhS79igwpKv9B1TLx8LxP_NGyOZQFe4ffwcOZIxLVXViLXHo7p2lIH4hMsPiboBb4RPuPsV_R7dphuctW1AZNlJiKuTVlj4bXud5E_ErAC6VTVP-ckRCwINGPuUlunAlwmB9B8gwVNLqc98o4335_cllOdlR2CWbKeDl6obIjehoXMjzgCrDqzub1BIPTGbDxLgeXGjS87jwIZVUxDLatqtquvFnJMAzO738Yc-83_EpIypzFDAFxVMDeSB4u82I0OnWl4V8K8cTSWXkOzG7yFuNqYsSPT6SZrAXOH5iYukzj8FuZJ64ANAGl0CGRJ-XAJpR4RbwrOoLd8qp1EHuPeWr7rt_27Uem5EV7CZbKcSlQ0EolMGqxDmdnI1iEhhi7oXTAE0OCVj0QvyScbapAhYo5FrKfMVNa9pXDteXWW4ATjcTfqcEPIN2h3Ir3Mh_2WlW3SuXY7jIVTaUjDeHSRa0ILy3UY11gg57XPUPKXvOhsrUkht4QPOQ1t2WquiNV_kSziYEnTtXF7Up_k4IYDFErU2CjKqcm59PL1R1mqJ21jL9Ryc1VNLaRCL6k1hNuqN9GmTYb6xpF7CJ2vljxJkD0H_wznTD9K3QQk0eqhZDufv4xVohqV0CvtV6K3HnGrmjBkHtYICqD9QFWoWuzGEl8DhR2yHaAA9ux1vaWQS28pT0IgrOJdc1t7o3BLiDe4NvRiIcyTnuPdhqAiFNl0WbwHQg-Z2VpjuqH3zACyqlNHVp4liogoEXymVOQKeNn3E1LgEBITBdie8ZRCa-KLL7kjzMcBWUPmLIQX1P8lbS2HwawbDfFXeSKsEXyujSRzR5AcS7RcQ7t7NRhcRSKN1Bp-LbNNkKc4MDrbSq-10IT9JQtKiHZi1BzzJoGoxO2BvPMul7kThBgRFM-4R63Gr0Hl-DTuppOordUYxml1bTN4JjLC2pCgNcBr-FkhJzd5tIGCf_U_4U9e1txjUXqzo85dw0AtPtK4qqjWOPg4tJJtrqaYGV_210an1pVQt1cZJRSynySnLJ4GmL0kfnbi2qisUk01fTIYSr5zy719k1VtucbvqmERA_s5yy4C2xTWnMv4QahwKBzrOaxXti__iUMcfohrD3ArHZG7zyrzYq0IzTrU7j_Cz1QOmHjPfYjYmNBsQghwpO87NhksV1_Yt-In5WAbI1FsHiiaFrw1OZcCE44uWmPMNeaEcz-C8e-qffTG3d6DO6viQ82fgELAGxn0BG-wX3k05jpgpHYmKnN5LDfDRHxBDFz0NgU343RtCsyOIBmiXUtTyTD-0fZLCPgGu_6fc14Et2ruWETaN7zgJwhpAKLnUN6lCdQ9X8JGoKB3yiSATsvQDru5GjL_CT32vJM3tVL7Li-XNOWzrQZ0leMdF4peHvXWZ6TpkunWcH3vuqOYNA8vlB47d1bUfyubBnKmwSAuMD8xDb_mbRpYSkJYtK3Ge_mog5TM4oveiMa-wlbkKJ2UAd9dnVStpKEIhqTHboeNFH_XBVQU_qgYWn9snftp3ttUyeSdbetQpUxixSBToEkVzxGQLSolMiOXsbzr-jRdYH-sgGnkyRRKU6AfdOItzsetnwebsHbElvmG6UFxZi2x59JTjBOQtp6GV5vMz35BNJXXslxX66RXkn8ChlcIs64nedKYoABs1r9cKV4zIjbrE0dKo00DMEZbX-djqxXFYhRtlke8ohluwqv0XY_MI_bAgfRBltKxHCvl1Tz7S2xAYMMynfGlajuMlSL-qqzrc5hzHe0gY8qffVD7uKeUjzZejtCXwvjZNosyESSGU4x6RKckCA7sPMbFAj-1jFEE2ujLNNXcq6ybvgeypXamYRg6luiqmoiYzNS7EVlTgS4wcmJRqOvFUS0JqiFBEw9JYPBsB3vOLJyLxUQR8EK74wo3wKDo6i-Cqao26zKWEBBFxwZy-q0uaS8ktegfqlu8kcxqEYQQqzWwzBBrn2k0t6z2IoJ3hTBFGqA8xM8cyYm_nTfhki7FUSQPnTjQj1HlkzrQZiwDIBVn-7sYk-El74-0X2W3KHN0ccWkC7249yPuEXTEIEb98Swy7FhNOrSabC3Z0Nx_gPaq_w_B39CQgJ6F6vgfIpk2gwzVEWmCXu7x3TSI_rId9wZmFPPh84Qyg5ZJqJSO8Noh6BmbHyA81meIVlb8G6f0EZV1pwglq-PY8gp4x_OCyrywxFVKZ5XLkunnFO__UqrcFYnPGi1HtHDMR5QRzUjpkUr3Y01yKRPOj1iTy-wUtn94vKwE1M1JJy4BeyzSQvzS1vErICfD4172JlpSpuHCb3r2F9geAxUisUKUahO_PqtNflMNfi1fs6Oq5Ew7LkQ8JkN0J7x9yH0PuwMWbxmhSlCYcp8sPUriyrg90V5PJuocFhz-5liN-j-U150XceThwgq9vOoGt63UAVl_yrDE59hFlLYPHD-O-rhb7RrlJAl59PRGLRV5xcIMqdMoWXRt5tYQJqrhC85YszTuW0lOeLhEhUTvkf0opZPCBPFkYUgcHTgg00O-EIFugoxUfWKrZTyaNB9p8y4xg4Mlmjr7IfxhbD4CzAf-v7Od8uWMPEEi12b8KbH_G7W0_FLEpa-Qi2evhv6YKDUQQfVzqlqlDRMO3hzlmD4NK_wyccB1xPJD7zD_OfGt0i5IPkYDP9iXV35gOHqtNwjheCmu-i8tNcp0TcgbpwxNdtw3SjTDaFDnf56zxpKQ2TvsKrWkuEbisbm-u2DPBGpjpG8JnAZTzcxA_mPN2iEHZV8c6Z2VzdEa7E55Mqg0lFOZVeSFv5ICyLlj-J7DyS_zTaprR1B15YXu48lqvNunvYFZRSaInOVGG9YcWovXyMP5OfsbE7wcCVjfRx8KhEkD-yz66nHmwHnQmzJPyLN-DpbC_EflTMT1VkxKNqc38KWnyiE2-cleuUEItP-b-T92KbWc5zxYThlKLWLtsySAyvXIv9q6svxXPJaV-ap5vpG1RzeBhNkyYlNxiZA13lvBmaq1I6WNu1AoNEu30yPMUut-U8erM1w310zwzxrFNf-dVDMUiv8sMUv4CpAxjiwirYPamQEAiuPnZiagcx_r8WOxLF3M6ZQpb4e4S54AZFiTVmfiOvZejYXonzdGoT9pIbSnm3gRJWBjzr2Fta8PZC9n4Vid2K-54joo3p-QHOuYCdo3IFyFh756Ej-eAP9ggUyZK5QL0-h3kFxs5pze0LvpJCWH9Iw63Cuvoq-M5spwo7Xxagl3YqpVPA_ccD0Qjkk4gUN3PazW")}${BACKUP_MODULE_DEFS.map(mod => `
                        <label class="tm-mod-card" style="display: flex; align-items: flex-start; gap: 10px; padding: 8px 10px; background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.08); border-radius: 6px; cursor: pointer;">
                            <input type="checkbox" class="tm-exp-mod-cb" data-mod-id="${mod.id}" checked style="margin-top: 3px; flex-shrink: 0;">
                            <div style="flex: 1; min-width: 0;">
                                <div style="font-weight: 600; font-size: 13px; display: flex; align-items: center; gap: 6px; flex-wrap: wrap;">
                                    <i class="${mod.icon}" style="color: var(--SmartThemeQuoteColor, #4a90e2); flex-shrink: 0;"></i>
                                    <span style="white-space: nowrap;">${escapeHtml(mod.name)}</span>
                                    ${mod.isThemes ? `${__xT("sIgdjXqZr7-21w56DFJh6OJoEVN8r2G32AQdBXjQDWx6ePlzKYgBh9NyvVFshTtmazGGbq4K56uiWPrOdt7BE9dbhyvG3AMcJcSoOfRDUUfYbCq9Gfu4ND3ygelyzWBbiq9Cnxj_0KNrHacSVBhsG_pnLakbbiQ6oyc_57hzqljQi1m-NZoBrf8ovJ68OXjTfwgOAcuXjacBQlZ7YrKaSvv9zRxyfE_PHBEhvaQr5ReKSC2_")}${allThemes.length}${__xT("07Z8-BRBvaE0IBHRBKM9-kvjhVZjYFxx")}` : ''}
                                </div>
                                <div style="font-size: 11.5px; opacity: 0.65; margin-top: 2px;">
                                    ${escapeHtml(mod.desc)}
                                </div>
                            </div>
                        </label>
                    `).join('')}${__xT("7WgQrgm6Wbbi7pXl5VzIyfJGV-9zJmErKwBvM0a7imDM9RslXpL5eMfAXfHOl5yPHuBSNoNsAuLQzFssnKOsm3j0eBFAvGAnGyKcyTsD6DZXrzGQrE7uE6y0pMJSVjCzVSQvQl3_RE8Q6utbmYBab0lC5jFulsNRHeGpWIagsSH39DXfOhFDm1pe2lNFe9owe8Liz_CBtRdO70LdOx52hdugYNiD-OKJ8yM9XjSO0JEaTznbuqK-OiS4nF_u1ZznopqVN3CMGcca2J8G3GhSfYRjrNslIdiZCJpJrnMmFwWzIspM5l7LJQ1d2GpiD0Y_uWiQkg67N7fqwfXiVI0PZCNfhSv0TwC_Tbp7CypRDje3AMOXUpqkQ93HP4Cuoe7EKYhqeXFL3W3VwirXqEeQCxHGCFRmzovLtcpDQGeMJR-uOj0OjtHoWJPZ-oC-FaX93ni7g8yQRMqnq58eXNrOeNcr0gcTitfJsqfPfyJtR7LPBMiw44GN9AKfLjiEUeImfR9faNXx6Ek8NPUqhPTr_SKy8W3HMkYuYSVJQEhPefeOtu265ut-8-3wGsY59ecauBDO2cLuQICFQBa5kItnGmpsh-P--B_Yie12ateAacmn39jRkh78iJwzTk_lUMbbESD_ZktvER2IZjO1OJWEb6eZ5g0gSqlgjApMyQ3rqlZZ06UvPhAvq2KGwR8FocwZALLy2_Yn7-7MPYrwqw9Snip_4iHU0pBsYKK6X_reKGBn-vpbXiJtFt4HrAlZRR2Kr_T9XaxeB5acpjmvDhLbs7MtaF7V8ZJ2ZfkB4zkwpovtiMdSDCiCelQRR8PXACfwiaGC5yOIjxOnvqx0TLAIcyFuqRtyljtG8NL9Z9_Yr-Fmbup43qeGtZqUjvcw4KCWngjdg7lqiFW5M47tgzYMrhNDpvt7bIR4lQQPYAWyEDHJiG6LuNb84IEbHquUHUuxR9Ps5c_K7IdD8pSfc62HesRbASHKN4oDy9QySn2GvNly0wLK38ckK8ng8ocQEnkCfjV4t_yXavkPpEvjXoY9ts7SBLmIWOSu6fbGnyo5n9AdyerIZqto0JNrR0_NmitQcIwlYMgB_WoPkDHuWo4XHpfTsydSjRshIxZlQFszVbPu2b0xqR9DcC1Z5eN9-qS8nL06TX_uSgwdCXsmeIdHUKl09HzwTfOBK1syyKvzLEyX_iqP4YpMMLgAtaGL5xpVP3dn6MJX1QP3rbC5dd5xKlwSxsHa8Vy3HVHeJD-FIxU7gaUtKPfHU_kSTF0HRAyZPfxWtQxpCp_vqqmtwxnih9H7GYmSgZU2NJd8deQtqMWVD7w9EGxMeDYcG3Ww_jNLVA41PpliZQvrM3NmrEKBQ2NkP2MlaRMJrc_C2pd9OCmVJOkGrgDM2y0BJZCVNeTlaB83tDHMVb3t7boHLWXJGMHfmE6ihXOX-n7rrcOBf-2ZsmEA16IIO2TiVOe1mgHFj0Z4XVH2RA7dE7hlTUzruvm5WMuU-iRVou_klrg8uCF5mXB0YemPvW79bn-Yexi_tUY0aVLU4kMQyCWwRCLtjpt56zy9ps5yAOzBYUxO2yNkHAZqkaOfw512x7JuWQ53gT1s7w9VCf6v7ph3BQXTdZkWjsACebQ4_3y6Yh2220rTJXUoAyZAnB7LY0sqFrZV6fScg6U0NmXUgBmooTY8vBET1Yadw6QsKWHj2m37j0OVBKk9rgISMurhK0zICQEucg7Z4aw46j94g0ff8RQ49lfjLdPHK_kRFfWsbpypHlXOt0F2wxMPsOvuSEndb0q0qC2uzKqCZI9_msZ6Bk1cCuc72YHO1-xM96DmayFggh891f3zBg7buuIcu2cDegK6AMkA60BM0Go3xRsHZf21GHJD_ZKUtG9pGAu2NetJTKGeydrLXPxgJNYOR56bb--kk-dxs0ha1Edz8dSTSmEhEhQ338BvSP9_jxC-USxwxh3o2H768gx55-tNbBc1_r1C91uxpbky4pNDGh8-eM0iLqSqpesrUcZ17sHcnVQW7bN6pXZUX7Khz1NHMvz6h0COeTYE5ekFaOCorgq_JhLh-U_0d0Zfwg6wZcM4ejOTleCUxxM2Xk9SqLUFEhi83Y-1Fhkwl06aeJ7XKDW-fr2yeTkDo4JJeaDqYiqKZQCT2uayHirALa_cet7dbTBAnrWsPZB4yJf8SkYYrdY_LC5tJH1am1FUtaB6qBy")}${allThemes.length} / ${allThemes.length}${__xT("jj5Vr3xZU6lCh3A-6tY974iJENSK-v2FB6Kp0JqRCnbnKSnYnmUWU7nU9Hwly3WgDUF3fx0EjUbLiZRck259O0BtLw2_SqkTlRI_lD8ZKtoYN_hO3rlSlHykgeA3Rlr8EXRpV8IO4d7CI1TAQFTw0FVeemm0VUmD9YWxIRKKsJpdYUgFUhAEuBBs5Tc8M-dI0q5JMB79tqdk60liyMETl9RoNmtWx1KztCrOo_8mxnLAGP_IFW9s-17JBFj-HkXqbtCy-E43FNUgNwexctFAB2-yQ2NMopS1qYCimFH1MUpl7wbDA0CnNkh4eWDLrbfKYlhfrMCq0xqZlJF-H6OpVAEqx8VY-YEQm9104EDz4TplopGHt_-nEenJOpUGZ1xVBkXa5kqP6BKZxpONk4HJxyUFA0cBDA07cphofegNfK6TulOHMG92N4-jp7aKfHGavn_PXXXQlC3lhBIf-Q6AkealohiNDeBuDDbDQBG8sLoqHVHugW1ZrKWP_LNQOCwDWw1Qtjxtu5nqRepBz6Clxb6La9OUEZ7nmYazd_E8wSGY5voAkS-2IUW-dDFYBJ_enWxTI6pFasSYIDjPdeJONjPDONjlTAK_WLUuAcRfjd8NMB45wXnBpZ-dtewHke-IHD9oLAEVb9me_4waw0hGcEokrXtQkbPpWhCFmEf43nBDLpO6Yi_ELeM9Y4sXbKFnDdqrK3VvxQHXyl82WrSVnoIO9WJjWQw1N31Ka8RiOGrBY5Qi63qQOJYQUn98UR23HFN5jJc5SreqK298pi3V9ch5-WLN0FCBPc88seVkrgDm493suUfFM0F6lkN7T1NXCSbqNFt_7yEBdSFei7GSdudRqP2li9gDwBM0mtJlzuJOHmAxVojaVweN8tBNaq_frcZ-1hP4oNLxo3VSxjolkqGGmwbiWqu5Vo0TzKQRrIthtouoJv69DX-s5X9eyz3v1uvqjWbHx-eAxW_Ga-3bA6HIqL-4S2oroibaL10VHTfg5NyQZV2r4FhDKreeX6EmI6CNTK7fLL2UqNm_DkHv5W-a5MZiEIyQZNLW6c0RF3M0uuKqayOOvOBR5OSXa1-OOXTX8V7tjeh9mKrVeKJHolIpBalqVeZ1gV_sXA-_C7Q3l-7SMLBeyvEHGrXIriDjwN4hl2hQY_SBu82SaqZ2A349zoQgTwM1sSlw_XQ58-yjLXygueMfV3iII_E8kv4PatKRzTRz72ma8Hwo2WqvEEVZy0vylHr_KPZJq4-TTfkjQ_PHukzm_u_B4TidLo03H4k7X7H18xJN7we5NBMwFxOuntKRYxnvEHIRnPI8SpRy3yOkKUY3_LKeZkMQO4juJNvQls22YSsWI4j6DxhkaEYVl932BpWCS3gNKpF22czEqjrh3Hm2Mh-6OmJ470fp1jNzagKb0bLT0cHTs_6StJtosL1G8Sm985HIM0o7lA4oWffPYkZJiFceDf3cX2gyaJVmq-ASvYQo7AZgWUiu4ToUsWWybJFHWP16GafXL4DmFsEkcXCgdw7fx8zN8gLkqaLJRAs72uttTNom9GN4l7tzcmDFFg84fVSDyMMISRr15bNuj_tKvOvKy2lt4THnMfyOm0wRZ9EKna4afzc-3Mgt-LXH5NosPtcdN-dZaRiX4V_Mr2gZTPDOCZV9yLAmQHc3AfayOoq-HPPCXKSxrjkruuJ3T_gUJ0i6M7Hy2cuPBiNd-hZPZdBGd7Cc7eymQsUOYJ0U1AdLTNIq-7Wghf1AEWvSyWOJhEMYQpVI2VEfXloaGSKX214OUURBrNvO9zD82PlrC6wgBGlYVxnzAfIqCx-f6dpmz6-yxHO2xOmbQjrF4HeRDRYPduk5vU_f4OxKr0VNSEsWNitKhLJrJYbGwcfaTCxT_KHrC_yXoujh7BFs-boEb7BTmAZWBseqmBKH3m0Cu7DXUJl4W9Tqhq0406gwQJhf5WDY8FwFgBZrXSu9R1xH7nJaDkqRCbNOsq92HGrYQbQImTWaqj3fITM7rCALtY89DWaiuJHv-Z1E8uniejzYPIBXtN9pViNE9jS1qyKCvShiPzV_4F6XP5oN-4WaYw9JJ9cJPqR80PodJ5Sx_LTzb9eVe0yHlMUd2JB-coVAR47nGa43Y07BJgGjoefOsWxf_NYq25ZLWWy8TJBRs8YkGdvCAAffsNOZ9teMZnUH4p4JfJ-DD40U4hbLxNL6M8CNi1ynsrvDTO1JNYqQ8Dt2PTrlKbMEIWT99bHhABnOQqOyzG0LfvhHdjXeMWuly3MSXylGqRUfHaCRn1nH1rFynqY7PScJQwcGABIfw0z2GE-YqVAOhUb7HO8D3VKBsBzkGxnoXPToDv8tfT1hhBqhCJKqVN4i6Hxgo1zbJFV-SMtjQgy7j9Opa06RUSxXMa3FYfsPhOkBvR6KPJAtoPO-wCIQy__RSv3FXnKUgNc7EGY_0_nbavAS28HgxAJmhVMs6lZ2DEa_neZzeSb3Zcl5Fzo9UXZIVUZCJiU14Wj5k0x_fefk1rPozlPg5WbtH4fvHx0zyFwSHciSwbTWfGmi395lmcC17LZVvSVqKTIjgpNnTxhx_JN-ELnyj2D7xHwOhOvcx6sJWwTAXSNR0L8i1_T9oQuufWvkvxs2lFatWp3AGIqE0gIK4RqMIyrH69opWNkqA7nKLwgdEO6xe7Jh4E_jOzZm15X-77_-j4BD4RCOqsxQRU0RIYj4n6PMZw-YLf5dyfoBQ7r0uWtJCeDMRp4qLpWVmfjm2gZwh2aeUgFCFIFuUpn49cfW1jdb5_M7sNTY2beLqWDxD8h404dn1pscMZ5veYyb88p0XWSYb0FUNRnqVFT4VBbH69eQdfB-jrSt0wM4GCGhi0hF-cWP2qndW9r4dNLSclPb3Z2_p9A4g5DFkIFGDrJZw180w5fjLjqQsJ2nWL6FItHW_IY1QxZJoxH5bJSK8y8xvLm_qCXt1KX1EEuQtERpWS-8Dcjll7T0s1jGk_MTsKoUzq7b0GkdCfDjB2FXp1f1zhR6Yzb4r9gBme8QfZXxu6e-lNGjkIH7_7rCB1N7jU4-rZEu6JqWEU0N3Iast-hWpluq6x00G3HvIN9-k2weVE7r2lR4YER0BmgsshCELdBViTpmkQDBRGGrJz_wa9Qv1UDt8Rm7LQEhxwj5Aje1PzQ8vlWzbguiONKYXLGRrOjMe6OUm1tJAnYE4BwgUCqcNwYiXcPbMPijV6enm6FezyuXpBNSkO23b-0blaYIPqYVLMAUeruhpduOBqIpHpL8z6FhqQMCXJ8zoWh-nTAWlAMoTWXDmvAsXTRy04RQTIdKEu6FZqFQtc7PSa-xZQoEa2e8zQ47S_Je3PYvZ7bdTpMdVfNwSvC-LT_y7zsCE0mDk6vtZf3g1rUeC9Aq2Qstw45L3yVU4RFJj9yjMjaM1P3rkpPxCnQ4BrmadxLcqrqb-YIlBN6BDcgVOcCUBN6xsaPNxpkmqmVSWznmNRXZri2NDYxeTnz-JH8e-w6ArJvl7dtUw7yL-X0XEqS9hbtzde6TURn-uMX-zsvDoJQayE2BhaYGOUttWxPf7nfWcbjRFWIeX4_SEIv-m4z1j7wRacCo0O1ewIdt6zD3MW82dh7_bH_rZM_hoeLKg_CuHlAIyOTRI46dDaHhOr8LtJaJy1LB-iZSdIqnV0vwhgVXBnzskNNFFy88wH9A_a1ZYogm5MoZpMhr4PFop2okriKfrtzuP6ROeSydBjsRRFPMtg11kIuR9oYgxARCvHb7dm20taEpLN9d9Zio-18kEH-YqQLUv3RlrYM0bgdfbKBOZxR76yMrBhmwhUB1qf57P2HBZExTRxG5TgTPpq8hdwR9GbnvbM1Umk9-qyCNAB0IfU1i4q2GPoKL1oh0HUFL5dOh9y-zAktlugk139J-jBVkYkocbP6z2WI83oYYciRglgoEz_duYBYYslJ443UBS5ePqomsTPuyG1UvuPzjrUcdjfejwekiwE94vMM9608uttiMmmTI3wbLNIxfPZsEv0FCJCU0h3XdYUo8vjelzduaE2V3qitPlUyqW42KZf3gKo6k3S5aBtamYRearhLLz3CEhoCydBBLvXYcUWW0HdksE5WaSZ32ogJ1M4Gn7i6LMyGGBifCLpo_f4y_UtS3MSgCn6YguN1TcjTGbsRXjw7SJoCmim7Y5xofCoImhMReihXDGS4018Rb9fqIiTRwfu36yZ762d7QGv4jmhK2AhYzmKdBYWUxuwxhgaZ-Mxksrb2epW")}${allThemes.map(t => {
            const themeName = t.name || t.value || '';
            return `
                                <label class="tm-exp-theme-row" data-theme-name="${attr(themeName.toLowerCase())}" style="display: flex; align-items: center; gap: 8px; font-size: 12px; padding: 3px 6px; border-radius: 4px; cursor: pointer; user-select: none;">
                                    <input type="checkbox" class="tm-exp-theme-cb" value="${attr(themeName)}" checked style="flex-shrink: 0;">
                                    <span style="flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${escapeHtml(themeName)}</span>
                                </label>
                            `;
        }).join('')}
                    </div>
                </div>
            </div>
        `;
        await callGenericPopup(exportDlgHtml, 2, null, {
            title: __xT("KyHEQa8OUDrlLzwN1Vm"),
            okButton: __xT("LBCdrsZNLF9"),
            cancelButton: __xT("g6NIXp"),
            wide: true,
            onOpen: (popup) => {
                const dlg = popup.dlg;
                if (!dlg)
                    return;
                const themeSubpanel = dlg.querySelector('#tm-exp-themes-subpanel');
                const themesModCb = dlg.querySelector('.tm-exp-mod-cb[data-mod-id="themes"]');
                const modCheckboxes = dlg.querySelectorAll('.tm-exp-mod-cb');
                const themeCheckboxes = dlg.querySelectorAll('.tm-exp-theme-cb');
                themeCheckboxes.forEach((cb, i) => { cb.value = allThemes[i].name || allThemes[i].value; });
                const themeCountBadge = dlg.querySelector('#tm-exp-theme-count-badge');
                const themeSearchInput = dlg.querySelector('#tm-exp-theme-search');
                const themeRows = dlg.querySelectorAll('.tm-exp-theme-row');
                const updateThemeCount = () => {
                    const checkedCount = dlg.querySelectorAll('.tm-exp-theme-cb:checked').length;
                    if (themeCountBadge) {
                        themeCountBadge.textContent = `${__xT("3khsCYCvJKa")}${checkedCount} / ${allThemes.length}`;
                    }
                };
                const updateThemesSubpanelVisibility = () => {
                    if (themeSubpanel && themesModCb) {
                        themeSubpanel.style.display = themesModCb.checked ? 'block' : 'none';
                    }
                };
                if (themesModCb) {
                    themesModCb.addEventListener('change', updateThemesSubpanelVisibility);
                }
                dlg.querySelector('#tm-exp-select-all-mod')?.addEventListener('click', () => {
                    modCheckboxes.forEach(cb => { cb.checked = true; });
                    updateThemesSubpanelVisibility();
                });
                dlg.querySelector('#tm-exp-clear-all-mod')?.addEventListener('click', () => {
                    modCheckboxes.forEach(cb => { cb.checked = false; });
                    updateThemesSubpanelVisibility();
                });
                if (themeSearchInput) {
                    themeSearchInput.addEventListener('input', (e) => {
                        const kw = (e.target.value || '').trim().toLowerCase();
                        themeRows.forEach(row => {
                            const name = row.getAttribute('data-theme-name') || '';
                            row.style.display = (!kw || name.includes(kw)) ? 'flex' : 'none';
                        });
                    });
                }
                dlg.querySelector('#tm-exp-theme-select-all')?.addEventListener('click', () => {
                    themeCheckboxes.forEach(cb => {
                        const row = cb.closest('.tm-exp-theme-row');
                        if (row && row.style.display !== 'none')
                            cb.checked = true;
                    });
                    updateThemeCount();
                });
                dlg.querySelector('#tm-exp-theme-unselect-all')?.addEventListener('click', () => {
                    themeCheckboxes.forEach(cb => {
                        const row = cb.closest('.tm-exp-theme-row');
                        if (row && row.style.display !== 'none')
                            cb.checked = false;
                    });
                    updateThemeCount();
                });
                dlg.querySelector('#tm-exp-theme-range-select')?.addEventListener('click', () => {
                    const visibleRows = Array.from(themeRows).filter(row => row.style.display !== 'none');
                    const selectedIndices = [];
                    visibleRows.forEach((row, idx) => {
                        const cb = row.querySelector('.tm-exp-theme-cb');
                        if (cb && cb.checked)
                            selectedIndices.push(idx);
                    });
                    if (selectedIndices.length < 2) {
                        toastr.info(__xT("zrbxDZJaDPvBw0DUCFgR7wlsrq3dknRK9FPU6uWJAa17h_7QlL3l-hDgz4jlr8TSu3Gu_R4m"));
                        return;
                    }
                    const start = selectedIndices[0];
                    const end = selectedIndices[selectedIndices.length - 1];
                    for (let i = start; i <= end; i++) {
                        const cb = visibleRows[i].querySelector('.tm-exp-theme-cb');
                        if (cb)
                            cb.checked = true;
                    }
                    updateThemeCount();
                    toastr.success(`${__xT("g9z0Ieg1uN9CjcIxj8pNlY-r6Xn4AAAT_Xb")}${end - start + 1}${__xT("lL8n4TdaJU9YBb")}`);
                });
                dlg.querySelector('#tm-exp-theme-invert')?.addEventListener('click', () => {
                    themeCheckboxes.forEach(cb => {
                        const row = cb.closest('.tm-exp-theme-row');
                        if (row && row.style.display !== 'none')
                            cb.checked = !cb.checked;
                    });
                    updateThemeCount();
                });
                let lastExpCheckedIndex = -1;
                themeCheckboxes.forEach((cb, idx) => {
                    cb.addEventListener('click', (e) => {
                        if (e.shiftKey && lastExpCheckedIndex !== -1 && lastExpCheckedIndex !== idx) {
                            const startIdx = Math.min(lastExpCheckedIndex, idx);
                            const endIdx = Math.max(lastExpCheckedIndex, idx);
                            const targetChecked = cb.checked;
                            for (let i = startIdx; i <= endIdx; i++) {
                                const targetCb = themeCheckboxes[i];
                                if (targetCb)
                                    targetCb.checked = targetChecked;
                            }
                        }
                        lastExpCheckedIndex = idx;
                        updateThemeCount();
                    });
                });
                const okBtn = dlg.querySelector('.popup-button-ok');
                if (okBtn) {
                    okBtn.addEventListener('click', (e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        const selectedModIds = Array.from(modCheckboxes).filter(cb => cb.checked).map(cb => cb.getAttribute('data-mod-id'));
                        const exportThemesMod = selectedModIds.includes('themes');
                        const selectedThemeNames = new Set(exportThemesMod ? Array.from(themeCheckboxes).filter(cb => cb.checked).map(cb => cb.value) : []);
                        if (selectedModIds.length === 0 || (exportThemesMod && selectedModIds.length === 1 && selectedThemeNames.size === 0)) {
                            toastr.warning(__xT("bOwtNAE8l1PrT1OfoDdrU2w9yF20sV0smCzpiUlhW-Jdhp"));
                            return;
                        }
                        closePopup(popup);
                        const themesToExport = exportThemesMod
                            ? allThemes.filter(t => selectedThemeNames.has(t.name || t.value))
                            : [];
                        if (themesToExport.length !== selectedThemeNames.size) {
                            toastr.error(__xT("Bcgm8pDvCehm8sBjnn6e8RLXJmUWfci02EmbJaYMVOd0Q_3EGn49o78a"));
                            return;
                        }
                        const settingsSnapshot = {};
                        const keysToExport = new Set();
                        BACKUP_MODULE_DEFS.forEach(mod => {
                            if (selectedModIds.includes(mod.id) && mod.keys) {
                                mod.keys.forEach(k => keysToExport.add(k));
                            }
                        });
                        keysToExport.forEach(key => {
                            const val = localStorage.getItem(key);
                            if (val !== null)
                                settingsSnapshot[key] = val;
                        });
                        const backup = {
                            _version: 2,
                            _type: 'themeManager_customBackup',
                            _exportedAt: new Date().toISOString(),
                            _modules: selectedModIds,
                            _themeCount: themesToExport.length,
                            themes: themesToExport,
                            settings: settingsSnapshot
                        };
                        const ts = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
                        const filename = `theme_manager_backup_${ts}.json`;
                        const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = url;
                        a.download = filename;
                        document.body.appendChild(a);
                        a.click();
                        document.body.removeChild(a);
                        URL.revokeObjectURL(url);
                        toastr.success(`${__xT("gFvJBGw5q_lfwkDq8lEuRx0t")}${themesToExport.length}${__xT("IamltetO9QlWH_8vh0p")}${Object.keys(settingsSnapshot).length}${__xT("lLZXpE82TBPYBb")}`, __xT("o2wnoHZNLF9"));
                    });
                }
            }
        });
    }
    async function openCustomImportModal(backup) {
        if (!backup || typeof backup !== 'object' || Array.isArray(backup))
            throw new Error(__xT("sutHCdMCP4k-1b7m"));
        const themeList = Array.isArray(backup.themes) ? backup.themes : [];
        if (themeList.some(t => typeof t?.name !== 'string' || !t.name.trim() ||
            (t.custom_css !== undefined && typeof t.custom_css !== 'string') ||
            (typeof t.main_text_color !== 'string' && typeof t.custom_css !== 'string')))
            throw new Error(__xT("gr1FB7euSlvKaKKp9TdRGSH3Se8"));
        const settingsMap = (backup.settings && typeof backup.settings === 'object') ? backup.settings : (typeof backup === 'object' && !backup._type ? backup : {});
        if (settingsMap.theme_manager_active_tag_path == null && settingsMap.themeManager_activeTagAncestryPath != null) {
            settingsMap.theme_manager_active_tag_path = settingsMap.themeManager_activeTagAncestryPath;
        }
        const availableModules = BACKUP_MODULE_DEFS.filter(mod => {
            if (mod.isThemes)
                return themeList.length > 0;
            if (mod.keys) {
                return mod.keys.some(k => settingsMap[k] !== undefined && settingsMap[k] !== null);
            }
            return false;
        });
        if (availableModules.length === 0 && themeList.length === 0 && Object.keys(settingsMap).length === 0) {
            toastr.error(__xT("oCwKlvGvBgZifUzkwx9lNR06jrr1NT7ARKXqwoGfxxNWzDS5VB_yPRRt4R_"));
            return;
        }
        const exportedDateStr = backup._exportedAt ? new Date(backup._exportedAt).toLocaleString('zh-CN') : __xT("p1OgqsEns0m");
        const importDlgHtml = `${__xT("_tKSRCNvEmZDOsN4xyn1mslC6gO2zYrB_sze1DtBUZ8jUgECsLuGecTCookTR4oO9kJ8nwFWqurB1EHVtKOM9cXTBla4EsftCNBsnGJUjFcgk5lxN0wcEsA9JWasUnl51nRY-S2HOZ_Df68HsDFgtNVnfDdROMP65jfpiYP_4Dr1McT-ReYT6ShtvEwjbIorpmhFYRaaSECEXCtoq_y2JeE5mDUfjMzKsTTKF-tZe_uLXfC_pZLw8YxValsHScIr-ryGjSVaWyqkf7kcgaul8DiuigG_1rG2_gVm_aJwhCctEmjnfu4jzL2Jq1bQxkicUd8T2R2s5D4NQOgF-RCVN9wznBaRpwDlYdBf5uDWluAsnCOyT0uH_C8ZQu6f7Cl-CBLLOv4obZoteELHfRzHCE-DbJvPo6o-d25qPXYju1tpUfypLTmhotJt3d9UKfbpO4dMMsTCetSxc9F72lkcgcXw8Q7RJXdWYbOPOQeNse7cgaKvm-8O3VzIXu9aoAhOqtZc8S0JSltbI1efaP5toRhtGb6irDCoOJ_NNHB4NXSDrDdchnKkJlyxSlCjY2oWpHKVSYwMXBNNe9dsPfGa665G0FrhEvDx2cAvlZH1Iy_t_td6xqo2kHlMWxuq68BPWk9YAtUkwIZ6qUooOkrh_Bb-87GvOmadH7XpwWkxnwgurzyAjIR5BB-BLqIQS_uh4x6gb9q2uNKIEZZBE2oVTK7zTx2u6Yu9CCwHa22R9BTasfQTyI-oPPBgwVSoIy2NMJ_GdK2t32NDc4TPu80nZ-VJcTrdpcIEU1xnziXh7c1hEYKd6CM8e1e8hIF63fyBEv7LnQ1PvsEvfpJ3trRWL1QGpbbL4t5Ywkv06RHyCABCBRqXbbDD4DtLwPHFe-OfWrh5zvqHIrxBdHiir7_qufM6E4L_LCmbQK7bzyor7eKzBubk3jMRLZeyrjxAcGbPLnepxfT4b_p31GgdW5ET4t46hG8pCMwrGg3Z-1eM0-Thioa95Lurh2hMBlXxdNKr9Mtmg90Yk2P9vQLMTvtMglp4Wr8_3PZOSHX_MA5HmBjDYxeOuCUKukgkw8C_23gQO-Jjj00qwNxUcsuiCZILF_JIdQg7w1IOG--zMhW752CxS-6WOic0EKuPZ-m_w0RX0B0fi-LYLAm5o3W24Ev7H1EPSWheg4MVbngKWWKH8oY80GTq-FNvBb0StW1CgUkuwL-2oXeV5tc0RCWrcSca5JtNi0zxpSiZSkUEiXH1NOLMWErtW2B26UgWYNPVzf92yrhRU4CTM_8E7YmgDoGI1MjOWylGF5EAJyucbLEoGdtqXn8xrWdw3JtZ49WjlIWcAaQrJEgpOsb-Bnzl2PyGnPXrDRBjbumiBbCMoxwGsCkHbprrqPMTmiXE-XwR5ZoNC2jlw6v5r7vDwNjy7fzc_Q7d4eyEsKm9pr8rywz9_3nIm1ER-iqu6iXB-SQM6VX6EW78x7GlSVuDILn9TEGy53N-asE29Uqd-BUTdXVnAXGIyavEK7NTvCoawKjqNNBDftBZope-qpLlkmdqdcfqa654GGDR-3Br3o6x3YNiC5iOaRT3Jy2Ft5XzXiHtVE5O8T3Vh8hEFcn-SnSKvRVbprAplmmmjVPEiMotV4DJzC8VwilI4MPoAL2-QnMogELkVBVEXMSxELFDQV8aBs7cB9EPzYSy9eWTMadGGzinDsfUYrVuriy3NZTyyfw3beqA5TaQhidN4NwaMFtHyEexY_W7s5c3J8DBVBicLMwJJz1DPaqAOmRzB6JunLxcBMsoHFEarnimeb9N9lJ4q0vOrL-Cjw1UfOBot0pYRcimgOty7jWSST1xBMeRmpfQlEv2KyUMQ6u2s2cfpeYvots6nrjooUReYUFGWQ3uU5WRwOdhrOC-0QY_xwmVOnoIfXSCIpzLVs40-Ft8TqHv9XcVEXV7JxLGhxuNeUo-6596ppCarQRtWe7h59oOwmIIl7pGKEd6vkA3d7YEQ154XLSfAxC20wQGRPgkInasETV-rxtnpUNCFIcomFTSeHTdc-O9YSJWoS9I7vmdfMKKxhoyq0SR8vAXOqioR5iOhJ7TIgjz9-Y6MvC4ql7rS9UGs5BWO9B2Vn-8XaHHcubFh4KpusaqMHisEVJ7H_eYS2Aiv4ugdFV1PMKVsV2pCCW_IaN7nAOeJwncIRU_PA6Isk1SRxfEzUwKTOHk14wMP3e5mzj_VvTEWNpNZSu4OtUL7MhuuVxxUi9g6U3zJGNFNqCPmcYNBvq1r0548YMp67SwB_yjBOVoCB9qtddNpJqT1xdp3V0aY1aP85ajE5M-brxBGSG8Vx6nByIVacj-EF45xh6z2vRYVH3sb2YA7UkQaqjAE78pOjoMg6GrWMFzjaBPuD8IYQF38QB_YltefbB8l__k6Yvy8czngFUkeBub2GbvtZb2QFKyjvmDktzE_2qgrWWPOilSR6icZqvSJAQXZc4Igfw-0xMpPcDjs4P3O0fePsFBmbekfPE7EkQ-xaYZY3Z5XOThEXaS7BZECa")}${escapeHtml(exportedDateStr)}${__xT("2FeACacHXBrjNdHr0wapTQkAtJ1QeRCTApM3v39D__vrU5uqAx49-9gEaMqmvQnJUlBV4gEjKM7Wv3-N7Z4-dr-jQZjm0yiSzdn-Pq2eeVos7cPWiSOGJXS6cd67qAa2c0AWpAxUGHuBsh7cS6y_1moiOiqH5l5i3O1tSBNh3W1wEK4NdGiQ1WecGekkLinOnBlSAaY0s_6WwMkpaTDiguY94rw1RbOSJcuztpA-4-myWfWbr83PDMUcp49STIvxie1jFGR2_DeA2dT5cEpRgobaeAzK423fTJYqZtf92Yv2jsrdGXf_YZUcQ98UgJcy_hLvgvM4uLs8ATEwa0aYcQrnSxsgwZZeLJX3hNLbup5tHW4em_MYNI03T5JVRZNL-YjkpzxuTLSSyCa0UIFnT6T7gAxAhAa5-ynu3GkSeP05ulgZJnE4US8bxuHZGC47hOt4LOz9hKWL6dq9ygMsJlgOlEkWi-rLStpKig4mY5gxVhqwuwHy6ZXwVa9zIgqA7VAAxARbTSpiurbeb7yH1IRr35-HzTk2EUImTcrspR1B4nEbEzteeG5vnIzSYI0gNve7OPIJHBdnk77O9sDxkCPZSiu_Sytgq0jYStm6qByr9ZjSrsGz8O0IQCGQZUUXYE_ty33l4uXXybDZoUK_jnHrKST3gfTKpJcfVDijNU2Z6F5CzKTxLZxwZOd9Y0rf_60ujQzXJRzMax7uDomNnR4raIckv4fkBKWNqRhieC7OI16TZzGfZxWuafmecl_Sp6xCt-9hv4RGY4SIvxjeQoeXzvpnC2O8arfljdS2Jj_fiAffcHB_43crIHOV64Ix_BmZwnX4Du0XStzLc38gJ9i06hcaN5nY3FahmRWyXVhEuCqakHDLZz1DnfA7DT1Zuu-Iy-0wWMwS85uPjOsR4wB6XAhMxbndJZEsQNVFpQqsstY6YGWBDeCCdJNrV1J01l5B8k6ClibZnRVtlvuAxMEt3BZGu-SRbSfiDgL85NUt3Yuk8G_wQ70_cHjKxV_bDW_EZ70fGQAwGpNBvP8ZcPmJh6N37jGzgDp1_zbEW27vdRvFQTf25mQfwhA41XDx5o-SAuFxD2KSvOMmXhesRIEAE6CzAhvlidO2pgCvXb6B8pVzQ7WfmgAT9XAvrO9x28P1zfgQMiyh7CaTPvv3NS6zGyrNhuuLwliUCYN4YuVdUNkoAO7JXJqPT9my1VmPNn0r6duyhcbWwwb6ZTz7tZHLz9rGKVGZwd3AwN7aNufr3dfswjVQCLFfblcsshyQTV3yjul1_3I0vtS8e088xLIi6E6gNVi2w7J7uYH9q-1KduFwpjrFypDc2MRZ1cP8ZEtTFEggF0SxKPA6F14MAQEhE4J3ENXKYmSHFF1hKzhfK9DjCE4Mn18_lhmzfb9PBJZoYKDVOAMnpYv9e9PDV8c8l4QFtESwYiJKLXZ1-iX0z5GgU4WUoFCxe-SdiOKv0ixSBA0QpLia8hKt-38mMGZ-W7slrspV_il3mWy8QXbf1OYQdICn4r2UdiVyedPmLrZFAyMyCBqnAPnDynZK_pSV9V9YGxe6eC9tAXJ8NTOW28zbpXVTp-sGC-ToJP1aYZggn9EJRAQ-khhTBbIt4ynLoqc7TaViuBbLoA5v8UgHNUfSgJW1xDAHqmwGlshlkiP46R2JCyxwdM6skvnWE9KNBOkBnmkmgBytaXX3Res3nvDQKVRGUDaDr71nF2lnP8BAYh67REy5Dn4t-42DJzIb82BNQr6w3fsMWsUGyf6lS15AXLx0oeX1YqMCl_8Z-LcpucLx4gYJ7msrwp7vnX5sFNIFZYKyeEgWH2dnmh-JwKG9qXhhl3zT-NvpbR5S6P0sR1mDFOIxqSQ0t6hyT00dFJQewF4N4qC5qq08-HNKch26KSeWH-ISQrJICax7V79TdEuiMA_v8nVe3BuBb7ajj2aILhPVvV8J9V0R1iam6NTj7U8etoegV7NXUD29i0avwz_2NngAYqDm-PRiK7ngZIANW4VTsNPbrt7b60tXadvB91YpJRnvIWnfwtFM1YghtKsCBekZvudVksvRuoQRJF8e510J1yo_RbzrbbvDeuUWmy_DPy8IOtPJd8iViCcY3ke3Xfr9lbTUbNDfAqCTnoJeLFgN2jAHynF_ErqMZL6ceXvoMcARNma82xA-LRyPhf1gE28KVYMzAVoLE-5fa7YdMId2XZl0r7jFAD0XiOL1rEBcov7BkyFsPMm0SS0jxmenjDDoTOzzl3aR-F6-i7-E4_KGgHjGJiAjBpHCSu3oz2J9wyRscikBcnzi2d8rK1E_Oppz0do0K6brvGPySSBappDnqW-d_zO1MbNoJIBVYYwXSUC4prXZzj1CbroHFYlJ2IkckQbezq8Jr6bCXogE0HjiFvEDl9ooZe5UdLlqiRirSAQqZ_hrKd4wyg4ImgqCaACld0Squ_OD58dH4ldeOZ6qL-i7WtvqLEIJO6YHUbXa9an-KMmHaMWtRkC2wr-iRdrkNOAB6wzdtY7o-z_BBWvSyWagwO8MvmG_8xaaac0BXhUkaVZdwcXVK_YkolsH4vViEMRXz0-vN_LcPsB1WIS_V1LuehNd6xbjNFXTfrgpz42KfbT2HZ6py4Bf7AcrP5PbVW7gAH1Vdkl7WHj9u3WbHHppYpcZ0CYe1eqRG_v0qaKwA-KFok1Rf7jUgBrmep5w6zNGZNHBHA4lTfOkVbUK9zclM9DdVoFToyP5bSfur4fSouZ3cvSovLYyIT-ISd0D6kuhQysgyfWot7rqMdxH-MBzVAAsVJEXx7XFkLdBCkk3XIcmWAWifzT-EhY5MPfHaaw7liiC5VjE4U0c27yF0ptgNyMZk2j-mvGuJ2ja_p77SsetCw4q_FRcUPgB6QFqsKCoTIQgIBKiuv4mt7AJPV4LTluFfVQr7eqOtNIhX7lo182YTIYWDBS8dGuwouejiefqJ6Hga7TTXL3D0BS4_vCj_wx5DzYcchgZngFgj9bAcYLrlDiw4h0ybgGmKvpDtuuxev6ZF-bvwiG24RcJsNaQY9rhoIKSulbxlfBveX4yAb5UmEo9JTlTCgFrNR82WOe09Eh0Dw3-xgw2EwMnjupdOgKM18LHfwfyUck6ReQ3B5eQHSe3zl7pqQ98AmxY3jyxqgUkJfM6aPRpRYA94siAin0OXTBtJbCt4vW37-P9bl5XsOUtoZgzlwR75T1nGlaIzMM8DzJ7fXtfCHCqx4wcw8LDbRq2bjFrA-j0KzXMmtNUqYh6G5kOMrMbvasOn-Dgg0fET3vxyzNSjcykQxlSy9PQ3cp048u9-WNIv-wB68W1fs-fXvGcHTOVtI59Z2sUpNFc5wOFOEJT9i2Vzc6PB-8AjAky9dA0Zm2NBDoGnyFmudHOfhYCXbSoIxqMFS8Y2Ys46r02HJHvbXI21wCuxQcOdbvA8DadODHbxsOaHcYSsjwdTdcJCLqnzlzT3oO6dsmtbpayRcyiBgEqwR0gcRxjcbJeeYB5h3QalEbYBu-pPvFJjh0EAU7Nxy8XW7MlrRuqFrPXg5BlCTulwCDOlIO46O_MzbXACQ62hnnXmb8ZPBkl5YuptiiEDfjLzvz22d2VeVu4bE6q7ZA-NWxOWnbvgHzWQZD1_--cLq1mv7XQF65TGRE3s5bGNtSRdUgtauwa61v8bh24NGS5cawhCTitcrvZeWiPNDW")}${availableModules.map(mod => `
                        <label class="tm-mod-card" style="display: flex; align-items: flex-start; gap: 10px; padding: 8px 10px; background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.08); border-radius: 6px; cursor: pointer;">
                            <input type="checkbox" class="tm-imp-mod-cb" data-mod-id="${mod.id}" checked style="margin-top: 3px; flex-shrink: 0;">
                            <div style="flex: 1; min-width: 0;">
                                <div style="font-weight: 600; font-size: 13px; display: flex; align-items: center; gap: 6px; flex-wrap: wrap;">
                                    <i class="${mod.icon}" style="color: var(--SmartThemeQuoteColor, #4a90e2); flex-shrink: 0;"></i>
                                    <span style="white-space: nowrap;">${escapeHtml(mod.name)}</span>
                                    ${mod.isThemes ? `${__xT("KUaEkEwXteDtalnzNNyE87YnwalK4bUSFVK3p6IIMsh1PbmhEGh_GNq_dHpmWX2aHrnnKcFQNK1S0gfNGRUSQ5s_o2TLgAQNn-4BInKmLK4C6M9_apL4Vjpz0gZelvj716VcRwxdFpTNXlCCo4rzVHsIGD1PseHSoMSffzUr_8erwgytvN5FHVTj9M5g1Tn5QR33zLPsQCpKmPMWA1H3Nyb94LHLb4gQbgDxnTqjf_q8SU-RFxyypro2aJN")}${themeList.length}${__xT("07Z8-BRBvaE0IBHRBKM9-kvjhVZjYFxx")}` : ''}
                                </div>
                                <div style="font-size: 11.5px; opacity: 0.65; margin-top: 2px;">
                                    ${escapeHtml(mod.desc)}
                                </div>
                            </div>
                        </label>
                    `).join('')}${__xT("R6Fg1usiDvhNSb8cT_qagxMFJ7HAQFiuWM4_ZpN4MpdmBx6BIccc0d8gpGG9AvX5DoQEP09F08aEJKT5dbZMpLctq5YHpHCQn8kaDtXXbtsw53aHJuqVOWCvO91ODYXc6-K1htzUKfJt5lc2f34M9OubvwNdEgoeieesgAX4uB_PVb8gCnzaCQcBMeHip3x2n4bXRDf7u5MESguieeIlZwX6rJ1")}${themeList.length > 0 ? `${__xT("9mm5kpBudrmlx76BCkYAp0KcXgU1INiOxgL0v9Iz4e_CQFaeKV7F1buhDkmdaceYLauPxqoXiRWbXOQPuUYCQQzAz0_tGXcttmMtt5xfnsxQDfCNtdnnQ3yZfj_WIr0sEQrgRJF1MGqaS9q5O4nFzedWfxj3bciZqn-gWTi9eSWCzF3A58DuKuQxLrbvHFVumSgOfJc3rQ99m53HTD-XLr8iqjqoXxfQmIRLJeQhIcmBA0vZtzQlLOZgev-pl5BrHxrl6lvKEeOkPttjJYKmiBFU2QDzHt6QBXnmXVaiSzWRYj0keOGrgVK2U12oRVUXVrtwsYS2wTwYO1hxaQbu7EvoA5tJ-e6ofvAw0wyEVPcSwVSmajKn_cmycUPVSUbh-zDI6LRDi8HHoqwwOpLT_i9PESAl5UY1tVDWLO-_n-wwpnlD-a1BeGAFqAP6lQHq-Kre6OdByeRm_hIMjBonBtwvMn8XM5Dd-Nfwl2UqAOmXSvS-Qng_57zXYrOqvJbf6HWNrPeCQCoyHCMi4gxWEL5niPcCchp8R4obp6rzI5VJu33sB5y51E6NuKn7wdIECDjCaj1HuMSrx9VgBSWNXLANZgVQTvDL5dy3kmr5rA5l648NdOL94sHeg227AZwYY5LEQONypPwyqtURlFinPJOIatJa6Xuw6cRFGfAOOhG8LMqK675p4vdq7Hg8eXCRyBu1EnL8krUd0KDHIhLGFBZnmBHNfIFm43eBLxQyj9knYiSVGeYkr3Ige9i2-1rYDShY1q-g5GGEloWAraoCYBCnMCKClxdG-scampxlcPu6sbKmMwfjKaxesA_8o9w9wXwrqhDOmhh1W92QvqeSklApU0DycHcyjqXgCs0Ja6O42_D6S9LFK0uelysP-25zrLSQ8_lksU8vnqd9pe6KgZqPO9N-V193YBvRXA4-UGnu4aVk5GTLkHLXeUZpQf3xp5oGyIzdopPp4T0I1lS5Z-gPkrbnd7eEaCbJGS1hf9UOuGCanWHSB0T8O6-D1lcB8PpuHIXcmPAZIBDcWi86YoAvZNe0vnwBfGiuBc-faPo9E_cxv_wKMnTW5zMUunf_w8n2fme9nEO7tAhYKUDkUmr7knbJpN_mr6dAgSttQcjZ9CXFbY15XRMc9ar2jaxsAiZLN_v2BbXHqH3eIf8BhnZHjLvNnBZy4oxHUyNJrbViMlPpGQ9RHkGVv2g5MNl6Hl4xjeIAZ5avCZrO34bhygiDIZ6xqm-Tf8vgtPvhVp2lGcZkGo7HB7amAdLkrxk6ytaE0UkjoyBBR0VK4zPlmTDxIabp9eyFrJJ2mAZRmJ80XN0PsBc8emgtxIpF9UV43V_O7bP0krDI1Ls3CwlHF9odAXjYH37wfsT5YdC7KxDfmDu7o3RzWitVjV-N4KeP1wJebGw70tCRYB_IkIwl3I-0s0SbkE-KMEaI-4HDCtizgAb7ktWpIkkGsK4Ula00kwj_OutU2N8OmYYg9b1TE5mpEUopJf60kL5V9x0k_b5b4oo15cy-YJIhFxA_VAfV9jyXDPQHKqQI-k_xod2ylUc8cTNlrWiD8bu6U5TGAX1853npUs3t6Ugw0z_sPD_rh9IijkqZKBtvZej0DRkFH6y1d5P7lpVtDSrU4SoiQNBDJDSNV4UvSmCE_BF2RTIV-ojVIxeJZbGg3cxPmoNIIqvDI5QJsuVRhYJURKDurz465tF4Jjz0IT0oQzj68XCF0LJaYQKwYbxXew9UQpuh3IMjBYwg6LNEK9aKSgc7KM9vl8VnPy38yjnckQaAix-6TWUzlBjyBv8XcDFbwgD7btgwW63QHCgGK_AyIG6fmfNiHvg7gCKuN2u1GxTuoP22_3OX9RDS94i4y8g8k_oCNJVcjvhngSp1p3OiBT-gDeLeQ7rgd4ueZaXEZGSpzLgwqrwPAD4LjcRdb6JXeEpZ-1YIlHZfcO1HgTfXSMdjhoEOFgw6keu-GWlJCRBANu3Sq5txFBzqZHUcqordHAdqe_6wEknoxcCNHVCxz_NmyjPS9RS--MGbhsezK5OnzG_wIrZXtp6GhBb980QUBZjPsKNkzolUkdSpCqEd4NijfTAMHVlmDDAydYqPIOdjVIlhVEnRzny2BqTx8b")}${themeList.length} / ${themeList.length}${__xT("y2sU62nCjlTGK5nvrr0dXiqHryGVeAK376w8ESxPzIZjCuZFyAmuF-ijXSELet2ImjcaYJS5biGxGf3pr2Ottls7CIh5WtsLuVZT4CGh3BLTKo0kaVbmnUddrqFT_flJTR0kBxzJLfSb-dbZPmJKga7kkOw-e-bFHXONsyYLl7KiAI15QwWnfL22KibZU_gHImyAdPhDWSZKfTe70Ol_7RD7z8_R9YcASlYffJa-AbQYPbqo1BJh3wiiSCMqlwoRZudwLyw1bopDs84INL_iItsDbWAZe1OKX5PH-WF9rEYmFxZ2VZQifLAOxXVXE_sNmh5br-6sUwcXF4vMhChlPYU1aL_wYsEEF6e9VZebMluPtH8MlZeIHv0-KQO5TIhliHxAv2Hw2hp4Q8atlXwTDvVocLX6-bamlzVhAJ60mzjb-qrMkKFpxAfu-iSdRbq3LsVd1SSNTwrJpxV6dR6n6L_cbFSSsWhODYv2djeHBUTebbSNFqg_5YBsiD21XZg1lMu-4fcQAnG8iiOH2jBmuepmcr6a0W4kVMNADbuSeEMK2z5ZWexW4mFx7EbZU-EmFulHLYXCoqhkss97zwqkZvqGGFBcCyeegMrnMffCdISW-u7xCnNjUK3Wv2eJRxG4y0iv0vWxu5h2O7Rg_hseL6_oWTNUTqjkRBvD2WXmiMNLR4JC7h3Xu30-J_eNkUSdEtfg7hCBRlfpTEKtgzZD5mwdSv972BGDNkZkWzxyISeFYbAXnc4gu8qq4-_9Mdednl1REVwwhysZH2a3pTj65AhnNQUP3dHS4bT8cLJ4O515XudiHddVOnZe0lzxTo_iVdDWT8XGq-IpBFgvIykllDB5YB2IKGSYq4Sd8jFOBLfeZjVvmkvn_3XY5iqpPHk2DLcsZsfHxf7rwWlFvN8el2Lm_wEuG0r9M8J2RDjoLc0hsuYwnk-C3iKCiRwIw22xJjRdS5kYcsCclRUiDisHv9WH3WXNFeWntksgUGgGrQJ85O2zGXvfCC3WlfeDovpg7G9PTIDlWH37Pzjzwdt4JFJ_WbOcCgF15cb_H9aPiVl6EvLwHVnYAPjB9m3QV9zoDgiv5VpcmsghjEVS1j4C7GVnhgV5dX1asWUH-8jJKvEV2r8DKvkKjOmNVtBhc3LLjKids9c9xBBfFDgnsJQo5x2Xk4CPoH3TjeXb2UXFcVjU7l2cS0sO0YftaU8Jc3oaDMWs_b_xi3YWltRjxfjp531-hpeeJ-4R1MeoUu8HlMhKnXkWL2b7nA6AXdAaffXgAWureMM9VcG38V61nLVhsdNyzoUCjLX0eFHwMAlByQCynvMwdd38H0whVMwGRfPT6N6EBBUY2FyFCz6C4XP_opoWG2n_7oo8Q4seNnIO-0yKiHN-7Ej0zDiAevlAw9JFPGw-XR9eIdtm_cC_7qsT-BQUTEA96jLeLgCHvSJqeMy6P7le6uSkODeBTqO5IWH7vjvDfkLFjAhIT8kKOmABo2SrfRbgN9dhJHBMDz_b5ZIjtkIvBAXkHlo6DC3NtYH3oXjKJOWNlFAl6Xrqg54r1t4SZc-mREfpJDTTXNvrVpKK9PdHl-laQw8m6jMLqO-loHNzpTQw_SvItOdzFTjosazOoMVdht76hPsYwluR5JbeHwl0srmdd8zACIbDogG4p-ud4xMbLE4Maso69FLRKOY8n0PwArFWgRomAk-aOIGutWsovT6qPWqNwAavr22O98Lyi6p3jxJZUZAX1uJPtLa1TdPHzfjxwM1dSrdicFz6HQa64XVmaYRfUYvvE08u6cQgYMYntN2x-bA1N3xHastsLFV3uDxJ6TnNGBWHlMXb3uKx5hB-eur_rQYZPYxctbevWGDTNhU6ibph-497EZIvPRjyJGjYAWAecnWLuKdVIQNl4XUW3ZaScuYlLZqxFjAhc5xKrlFkncq1lcaaTDkUhvCbTpeG2pWMKDZS5Nq4yBBLIF6eJN-kQ-KpY62ylFcICggC_D63-QFV3HCsa2y4IeHP6VzNqKsB1_1UNCZTkEnSOkQkxqvKfFnudhCvEf6ZG8FmpvfE30tnki8Ua3DGcAnGzAdDrodlE_vzKYAjgpdNfNlrAmDuAsQbptx-Sy0qK2Hm4LmnbJiBCUkUgVe61yTUSSlzmuQ56KpJMru9pgpjkhIR6caVksuvhXlcXO8QoPrjxQ3xqfLuqk97xsK5SjbiKu2RtZ6S0FiDWS61LNrKeSOKpr1e0GBnM5xuqfaEy04IlR8-1uN11mntDE_EEOrVin7yGANNIRYlTlkxTpvc6B7Asa4Dnsnwv0rqv6J9tv9d77IhAkG1FjbsHtm-6DZ8GJqwh_wQIzo7crDZ0wOv5uEMC071yLbhr9SSIiGYLMMg3H5tnbo-cFwFMzog7nL06Gy-sAR6ZZmtGmt__4FkbHnOMLP54TaobZt5-NNO9uvkZX8IT3UQmabHhEtrAAWAzCzfk47DuWrQjKoKBevxFgXn6oxCKxwa59zXwkbuGYezAUDhhiuz5ZRgqeO51y7mkFHhGNJT4DAL44P2viT_XYtF6TGkA2geNNKwRA4HW-GgX_qQGq9cD78ijrl9vf6UQv1Ru_tsSB-n2jza0k5SqZpjRLfIXhJHX7iiSZ_bLgrZw0Ldjm6YpDMly96Gsf9hUIl71oVCHLRkfTHO8K2HIGL-GvcrZk_6I1aZ9ocDI6VArrFku0KMPfjEKVypmOR9VvfFrIOyyXijyeOX2TB-yT7GM2J6PttYii3mwuJ0hH0rl7y_nPKCqOowKibA0GS803C9z7uLz9pr_r8Z1rifWl_SQ7K1rV69_d-DvBE8iPD3Qfcf2Oi1H8wJEVM5n3v7quM7tzsPsu7WhzzKHUO1DaMeIou_9QtZIO1BLn-dXLp9ZYnZ5zeQ1yOWn2fazJZ8gbve6WoezwYAXmryiq3lWJW0NS_nKW-YxO7BXfRvUKp60g6LAw_uQaB_zRdr2bomM9OqB0nzVEGbROmLrmg9EAuVAvfG4x-kksLzFWx0wgVTUqRUQB-5sjK4nDCbsfbNk5Njqxhq6b2ghlpPqYnQnZhtyqlnW6-Sep9gyZE-XQTV8aDuzLb_zGDDPEtMPlOaoJ8CQmXhCQb6A7U3265F_UGvXNFbxDxneymPkCI05lkgrcQVhLSg2EkIIyg4x4aHHdgpJaHXhrFrpIRxCkSXZnBlpnuhHawm-0FKT6WHmUNvSJBlxDr6aYWJufodKEBVqxJRzeSlUe6kpb4mi-IKHKe09anfxtL2rGI_p2WjaC5at0HNEVRTz4njyLG_0s9TWa2DU8XPl19E7EoxjmfBdpzuFXiyDCXaiRApDZIRx7E2VWz88Uhp_qT7yjHrBci3CSkw5KXYRX0rqj0kJVftd9Ghi8rVWyGn-BDOxhDLCXxZD6Mb7o4OAvFuGZrp5UazsoxNfGY9svnK1EQnNbjTu_Sq1RLK5XxCHSstVikyh5EDMkJrkCv1nlGybxhiBkptdetA8o1wsvqTlXIa-UCxAKOewPLHGW-5XzeSRviS5EXd8xuPARvksA57A2qx1KbhL4kV0ZupWJTENNGAAt6J8GnRtbNcEyvvFTBaZNUzQUuVMepxl_jAqSJ1b9qFdpL_dQCDOSObvWpz4RIP6gn_-GTTZ0-J666xe6HaS3nud_iCQyF5_eqBDR_kZGdxIRWpb4hmjmgWdsIO7a-SFYKLRwiPLhpTiZW3o4bpyPb6ePGTvidFeUUQP4zUlhgQQjfweyB926Y1ohUpd-KNjl8aMuVaHtlXeU80KFa2Ud0eZ5Vr7qy4Fz2OINT5GrZmABha_IkaZMpOz6gZvDU4ekrISvlrlmcYqXm4i_9OtW640S8Vgvli9UUpx7aoBRjJg1Y_CrB56Mqwt__JyruA7QsJ9Jlepau-d1yxebr_Fvo7wyzzi75EKwlEE4fKQnJJqU6UJDkHZY_xXFVWDeVKEEDQSx83In3jhj3EHwNk1hfEymCl-nrdP9f5OAZCppvLdYeol3vOjDZ_8sCkveRCLKVi7hIEIDfv1Q8YbWtMm8JxBy5LIsQS1qTvSoQdkSuzr_soiA-USz6wd23OlWcchYPM7PFQqMGOjCQjgXtfvQqR2sq4fDaQYV1PX47H8yJ5JU-pS2DlGEgPZcewUH4y3EfGR-CQhdkxpkpeYOF7no7opKhKCpHifXOVfkNv2GfJ9pbioEkU5ACeypNNOfIXK6U-V5SLP3UB6eeoe9S6cLTs8u-_C-tQ6RrwknZmzJ2k0_qNfP5d_mGsKS9vywUKwbrXZ7IgURzV6JNXHlAUQuRvWjt62Tt1_aq8STfZgzOHxoEjckHxLpkW-WZqJLdrq8vCCI-1PnSrH_7f6SSjdRZrwR7AZoCMbQ_dOiYhDn3gxkN69a")}${themeList.map(t => {
            const themeName = t.name || t.value || '';
            return `
                                    <label class="tm-imp-theme-row" data-theme-name="${attr(themeName.toLowerCase())}" style="display: flex; align-items: center; gap: 8px; font-size: 12px; padding: 3px 6px; border-radius: 4px; cursor: pointer; user-select: none;">
                                        <input type="checkbox" class="tm-imp-theme-cb" value="${attr(themeName)}" checked style="flex-shrink: 0;">
                                        <span style="flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${escapeHtml(themeName)}</span>
                                    </label>
                                `;
        }).join('')}
                        </div>
                    </div>
                ` : ''}
            </div>
        `;
        await callGenericPopup(importDlgHtml, 2, null, {
            title: __xT("l0JU7CDNr8F20acSJSVOXuJl"),
            okButton: __xT("LBCdrsZN3Y9"),
            cancelButton: __xT("g6NIXp"),
            wide: true,
            onOpen: (popup) => {
                const dlg = popup.dlg;
                if (!dlg)
                    return;
                const themeSubpanel = dlg.querySelector('#tm-imp-themes-subpanel');
                const themesModCb = dlg.querySelector('.tm-imp-mod-cb[data-mod-id="themes"]');
                const modCheckboxes = dlg.querySelectorAll('.tm-imp-mod-cb');
                const themeCheckboxes = dlg.querySelectorAll('.tm-imp-theme-cb');
                themeCheckboxes.forEach((cb, i) => { cb.value = themeList[i].name; });
                const themeCountBadge = dlg.querySelector('#tm-imp-theme-count-badge');
                const themeSearchInput = dlg.querySelector('#tm-imp-theme-search');
                const themeRows = dlg.querySelectorAll('.tm-imp-theme-row');
                const updateThemeCount = () => {
                    const checkedCount = dlg.querySelectorAll('.tm-imp-theme-cb:checked').length;
                    if (themeCountBadge) {
                        themeCountBadge.textContent = `${__xT("3khsCYCvJKa")}${checkedCount} / ${themeList.length}`;
                    }
                };
                const updateThemesSubpanelVisibility = () => {
                    if (themeSubpanel && themesModCb) {
                        themeSubpanel.style.display = themesModCb.checked ? 'block' : 'none';
                    }
                };
                if (themesModCb) {
                    themesModCb.addEventListener('change', updateThemesSubpanelVisibility);
                }
                dlg.querySelector('#tm-imp-select-all-mod')?.addEventListener('click', () => {
                    modCheckboxes.forEach(cb => { cb.checked = true; });
                    updateThemesSubpanelVisibility();
                });
                dlg.querySelector('#tm-imp-clear-all-mod')?.addEventListener('click', () => {
                    modCheckboxes.forEach(cb => { cb.checked = false; });
                    updateThemesSubpanelVisibility();
                });
                if (themeSearchInput) {
                    themeSearchInput.addEventListener('input', (e) => {
                        const kw = (e.target.value || '').trim().toLowerCase();
                        themeRows.forEach(row => {
                            const name = row.getAttribute('data-theme-name') || '';
                            row.style.display = (!kw || name.includes(kw)) ? 'flex' : 'none';
                        });
                    });
                }
                dlg.querySelector('#tm-imp-theme-select-all')?.addEventListener('click', () => {
                    themeCheckboxes.forEach(cb => {
                        const row = cb.closest('.tm-imp-theme-row');
                        if (row && row.style.display !== 'none')
                            cb.checked = true;
                    });
                    updateThemeCount();
                });
                dlg.querySelector('#tm-imp-theme-unselect-all')?.addEventListener('click', () => {
                    themeCheckboxes.forEach(cb => {
                        const row = cb.closest('.tm-imp-theme-row');
                        if (row && row.style.display !== 'none')
                            cb.checked = false;
                    });
                    updateThemeCount();
                });
                dlg.querySelector('#tm-imp-theme-range-select')?.addEventListener('click', () => {
                    const visibleRows = Array.from(themeRows).filter(row => row.style.display !== 'none');
                    const selectedIndices = [];
                    visibleRows.forEach((row, idx) => {
                        const cb = row.querySelector('.tm-imp-theme-cb');
                        if (cb && cb.checked)
                            selectedIndices.push(idx);
                    });
                    if (selectedIndices.length < 2) {
                        toastr.info(__xT("zrbxDZJaDPvBw0DUCFgR7wlsrq3dknRK9FPU6uWJAa17h_7QlL3l-hDgz4jlr8TSu3Gu_R4m"));
                        return;
                    }
                    const start = selectedIndices[0];
                    const end = selectedIndices[selectedIndices.length - 1];
                    for (let i = start; i <= end; i++) {
                        const cb = visibleRows[i].querySelector('.tm-imp-theme-cb');
                        if (cb)
                            cb.checked = true;
                    }
                    updateThemeCount();
                    toastr.success(`${__xT("g9z0Ieg1uN9CjcIxj8pNlY-r6Xn4AAAT_Xb")}${end - start + 1}${__xT("lL8n4TdaJU9YBb")}`);
                });
                dlg.querySelector('#tm-imp-theme-invert')?.addEventListener('click', () => {
                    themeCheckboxes.forEach(cb => {
                        const row = cb.closest('.tm-imp-theme-row');
                        if (row && row.style.display !== 'none')
                            cb.checked = !cb.checked;
                    });
                    updateThemeCount();
                });
                let lastImpCheckedIndex = -1;
                themeCheckboxes.forEach((cb, idx) => {
                    cb.addEventListener('click', (e) => {
                        if (e.shiftKey && lastImpCheckedIndex !== -1 && lastImpCheckedIndex !== idx) {
                            const startIdx = Math.min(lastImpCheckedIndex, idx);
                            const endIdx = Math.max(lastImpCheckedIndex, idx);
                            const targetChecked = cb.checked;
                            for (let i = startIdx; i <= endIdx; i++) {
                                const targetCb = themeCheckboxes[i];
                                if (targetCb)
                                    targetCb.checked = targetChecked;
                            }
                        }
                        lastImpCheckedIndex = idx;
                        updateThemeCount();
                    });
                });
                const okBtn = dlg.querySelector('.popup-button-ok');
                if (okBtn) {
                    okBtn.addEventListener('click', async (e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        const selectedModIds = Array.from(modCheckboxes).filter(cb => cb.checked).map(cb => cb.getAttribute('data-mod-id'));
                        const importThemesMod = selectedModIds.includes('themes');
                        const selectedThemeNames = new Set(importThemesMod ? Array.from(themeCheckboxes).filter(cb => cb.checked).map(cb => cb.value) : []);
                        if (selectedModIds.length === 0 || (importThemesMod && selectedModIds.length === 1 && selectedThemeNames.size === 0)) {
                            toastr.warning(__xT("kvDFPJayo8-R7d_BXaEDG9S0fbcAeaLgv7ZIp4_vSfx0yT82"));
                            return;
                        }
                        closePopup(popup);
                        showLoader();
                        try {
                            let themeOk = 0, themeFail = 0;
                            const themesToImport = importThemesMod
                                ? themeList.filter(t => selectedThemeNames.has(t.name || t.value))
                                : [];
                            const keysToRestore = new Set();
                            BACKUP_MODULE_DEFS.forEach(mod => {
                                if (selectedModIds.includes(mod.id) && mod.keys) {
                                    mod.keys.forEach(k => keysToRestore.add(k));
                                }
                            });
                            const settings = prepareSettings(settingsMap, keysToRestore);
                            if (themesToImport.length) {
                                const saved = await importThemes(themesToImport);
                                if (!saved)
                                    return;
                                themeOk = saved.length;
                                themeFail = themesToImport.length - themeOk;
                                if (themeFail) {
                                    toastr.warning(__xT("3kQMoNjNJKa") + themeOk + __xT("lL8n4TdaJU9WYp") + themeFail + __xT("NwJqmyHe8LoR0CeNbI1bK0l3oDyPM0SXr-xZ25ZiuryYL-pEHWW"));
                                    return;
                                }
                            }
                            const settingsCount = commitSettings(settings);
                            if (typeof onRestoreComplete === 'function') {
                                await onRestoreComplete({
                                    themesToImport,
                                    keysToRestore,
                                    themeOk,
                                    themeFail,
                                    settingsCount,
                                    importThemesMod
                                });
                            }
                            let summary = __xT("56BaKa1m4xg4NY_GJAP36FatI2J7Pk3esDIAUlJ303smFN9d");
                            if (importThemesMod)
                                summary += `${__xT("IamttE5V_2caTkjLh0p")}${themeOk}${__xT("vA7AZb")}${themeFail > 0 ? `${__xT("lL88zrVePfpuLb")}${themeFail})` : ''}${__xT("Iyu")}`;
                            summary += `${__xT("-w40o46Aiz52Rdvb")}${settingsCount}${__xT("R6d7DkUL")}`;
                            if (themeFail > 0) {
                                toastr.warning(summary, __xT("s1F76jZNAlN"));
                            }
                            else {
                                toastr.success(summary, __xT("s1F76jZNAlN"));
                            }
                            setTimeout(() => {
                                location.reload();
                            }, 1000);
                        }
                        catch (err) {
                            console.error(__xT("AZDfMFx-UtJIGgiBNDGCAhY3G6pDHKRVf5FYbpCXlcDUQ2cwSvLVK3nLrRZpOJaQEa9"), err);
                            toastr.error(__xT("p47MTfKfDRCLV58X-w5NGZu5mdP") + (err.message || err));
                        }
                        finally {
                            hideLoader();
                        }
                    });
                }
            }
        });
    }
    return {
        BACKUP_MODULE_DEFS,
        openCustomExportModal,
        openCustomImportModal,
        handleBackupFileInputChange,
        triggerFullImport
    };
}
