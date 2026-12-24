import { T as __xT, R as __xR } from "./textTable.js?v=2.8.16";
import { reorderTags as defaultReorderTags } from "./tag-manager.js?v=2.8.16";
export function initTagUI(config) {
    const { loadThemeTags, saveThemeTags, isSubtagsEnabled, getValidInstalledThemeNames = () => new Set(), escapeHtml, getAdaptivePopoverBg = () => 'rgba(28, 28, 36, 0.98)', softRefreshUI = () => { }, applyKeywordMappings = () => { }, openAutoGroupWizard = () => { }, callGenericPopup, toastr, ENABLE_SUBTAGS_KEY = 'themeManager_enableSubtags', getIsBatchEditMode = () => false, getSelectedForBatch = () => new Set(), resetBatchSelection = () => { }, reorderTags = defaultReorderTags } = config;
    async function openTagKeywordsModal(tag, onSave) {
        let keywords = [...(tag.keywords || [])];
        const allTags = loadThemeTags();
        const parentTag = tag.parentId ? allTags.find(t => t.id === tag.parentId) : null;
        const parentName = parentTag ? parentTag.name : '';
        const buildKeywordsPillsHtml = () => {
            if (keywords.length === 0) {
                return __xT("2ry0rXAUqvDZvxQK7_TNvHrh5knnwnLv3wTdwa2Jv6M0d1eCLuxySY_suQH4he85BzHw6bQRxieWokM5mfD1YzngROPHbIW3oQnx9m6nntiUSsIVze3v7NVHV_gmX3DJVYgkP56zDj0TJOBlordrhmvyVe7kz9dcCRRoP6czJ35EZFwAfaEbHYETMTMYiC7eRq9gC3HodocFaD4Qd2FH6RGFBwlDsd9kY0CHkMp7uG15IcC59kqWSbxuEFRsUG3K-8UZeZhcn0fC7eexn3YWuspDmx9R5rJMEhDegq6o0kB9Eopk_cIdkvzB3MZIlDMuxW0P5tNcbozlAbZEiSJ4PBzNSkGezIMew62i9AGVpFY4vCPR6eJjGFbKE1H8_x5O7NJvbhcqT2kCmoK8zNjcEb3F9yQWddZB5N3q1AGGcA1rYlpYr7bw0Ijc7C6-j2pU7_PVPQ7_nEvkqsf7AAUnWZ2MZA7mOlKlCK4HjLT35P-sfftSWx-2JsGFTLNSrUaG85-blvp3");
            }
            return keywords.map((kw, idx) => `
                <span class="tm-kw-pill" style="display:inline-flex; align-items:center; gap:6px; padding:4px 10px; background:rgba(74,144,226,0.15); border:1px solid rgba(74,144,226,0.3); border-radius:14px; font-size:12px; font-weight:500; color:var(--SmartThemeQuoteColor, #4a90e2); margin:3px; writing-mode:horizontal-tb !important; user-select:none;">
                    <i class="fa-solid fa-key" style="font-size:10px; opacity:0.7;"></i>
                    <span>${escapeHtml(kw)}</span>
                    <i class="fa-solid fa-xmark btn-remove-kw" data-idx="${idx}${__xT("M-8e_JfV-szfelCJAdMBRtN76CwvROjn676Ju6KvZ2TgHnq5qSb7ShfCIWOUICTxPNBXyGuWOO1QYetUdsJItaNEBs73-Gd5T6h-IGdW0ecKTY1lQ5WGTeQxuP8KLF-njao6g50GYtpeGGNvnhURuZI12FRvRbQF98IQj55309rNuHc-7Udrl3evGrXJbc6o7gVYfSdCBs_PuWU7HRZjQdXitUOk9Urk8jMxsm9d6apCHAdK-Y69860pfjUQEDgWaPsaX-_EvxvETScOf0DPy1eRQEUXqKFrguukD8tWVvnafnKBMdBwG2fB7B-ILXNfAwAPiObcXKEZBTSre_Bs5a")}`).join('');
        };
        let modalHtml = `
            <div style="display:flex; flex-direction:column; gap:12px; writing-mode:horizontal-tb !important;">
                <div style="font-size:12px; opacity:0.85; line-height:1.5; background:rgba(255,255,255,0.04); padding:10px 12px; border-radius:6px; border-left:3px solid var(--SmartThemeQuoteColor, #4a90e2);">
                    <i class="fa-solid fa-circle-info" style="color:var(--SmartThemeQuoteColor, #4a90e2); margin-right:4px;"></i>
                    ${parentTag
            ? `${__xT("QWA4aYB4RTXQDR0Iipfd_BUZ8TKt80h0yCcFn1w4rcDUGutWoGR_dNrb9RIquiPupU9")}${escapeHtml(parentName)}${__xT("-PvQ3vVw77_t30wZaoLKYn9gE6a1FI50DxGjZHo41WW8w70I_uXjXa33C4-LvJUOXikCJlQCcsSOHThN4YkHeo-hkW2KeA32")}${escapeHtml(tag.name)}${__xT("1woaRTd9mk52jYWd")}` : `${__xT("WsukU1FK50d3IMh7NBJSYv6MzFz_sJCVuw4H34EevXmS3b58dXE2_ym90p4ThUjL3lI-TjFa53UnIbs5rus6uV_yqmneW8fuuy3k5rXEQ2IcR0cqNmPDT4IX4jKnXp")}${escapeHtml(tag.name)}${__xT("1woaRTd9mk52jYWd")}`}${__xT("IYkpqn0v48VGDI3AWgoEv3Y4UPZ8j0HbKvuhiWb0E3UkDWmLj6V94n5DnXo5ydFibJzxlnBXFtsOi97hgGQvPl2PlYl-AdJIXOp8LgVv6VPP-iX0Gam7lV5TDxlpdBAhawL2gx01x7hV8sTwpJ2Zs2WfZpZr0HcBGIkpzAH1Y843Lcfu5GpC6hWHfjUeP-OI9bbAnJzZtbNqqv6-r_BhzLmoQLXA4iTLTyFKjG3eOua9POq3YKJzcW-sC_i8nVmfUL0AAiIoENVlf5O8IzSA2x12kvIiv5nJYrYsZmNuDxQcbObntuTcJ7fEOn132bhzYf22Y4SpdXaSA4xj5G7JKTGcTnn336ZaaHeeoQfvqHqiY5nk_8SDFpbNljzhyp6uBnqsgwpeROgtDFSFNJvvzOKTN-j5WXR6JkljFS772HfRBNvPBvpvNJGu0ijlS_YRJkHZgqX5mQz0giJylrP_0c8rWybRbzFVsPYNR3ceKAUTl4SWHWEArSHUBOuP3-9VI6ayRAzKY0Vp9te8aLuh2PNGUW6acnAe8uENt6CJ6U6FdZKrUDUS5YbpRY2562OS7PBRbhcnjbswX37ijq6EsUCu8CugfvrEQ7x5oN6jEH5Hezazgu_hbAAV7o6HGDdzm53pOEU7Xlmymih4WwHqxp9KR4xaDFidvAtfaDDLHL4w42pEZssYvF5KG0yTXwJd3sTwWHPjSx8AH8CSD4OjWCO3SKv7h0sLTBU8O-V4MJHYPR0J_JqT3Ib1laNpMKIYGDg3qKjC5F3WlaReNNYyikB-27oVKpip_W-bw-qfVT7JjtGAWipByJUO2k_WSX4joV9zpX5BhVN8MuuRYoQSj3_SwCDwyrCUJklSf04gY4Zsh0AsYA6pjEWi9dX434gnCUzdlaBswsTIHW55O6PznV3vDqEMKAc6k3MYcXR7hq8DaBVUuXtXsoEPllrnOgsS9EJGx1h7xPgNXktjoFa5C_9laTfpiUNpMlB54TXz87uUPcyOB-1lzHbIdpKM5MGOYEZzg6yk03SXnv82tcbj6QswbULG4Zr7KlIydQMM7PqTYsoFjCiErbOKuP7-WNse6FswGWSbq-fUEbG1G2RStm1r5KpHspL66kPVDSnkyLskvQxI0doKmdfqahIXPivrfQ-jmlsGsdP8OxeeDneILY1xtd6_NqkqeDB3gMeqhQhPrf9TLRaJxfyzC5_CFplicgjp_4rmYFjlNMCm4zOBn0UbuJCLNmJoJE2n5SbFqc9OvTBlk4Fu-ednAVRO7pdhbdm1a3187MBJ0cBeTmq7zGvcGW_BWOHMlalF1rNi-5M5xogTB8CE1T_Hz7GDe86dUJ1U9pVMfhNXw2Lpay0BIR0779X60rUodXjDKathKD7m9Dubw6yleoMyYlo5dNaZ6WllL7xmCnXdF3c5ULQMfFT80gGd7E3am_OJJGHXGlYPTRD_wGUpPFVjl4lahWA0YAqCfJmyWM9ZKq5mDGclHnlkiXcep1dkie3BSs0u4CE7jteMD9BD0AuCIUJwSidgC1wIqTFCTIkZ7shAvPIBZTYU2kMcs2BhcmGM4-BYWe0hlAo_1xsHjcxDw0Z2Lz-0mPCFcSHHNPKO2MwBgnWUrq23tqJZEJsBbu0ZVsFKjHy3FOH0KUgQZaw1yfqKHO58sgBTq_Xbn9ys-K8lMVrw5_rEGYHf4395udOF_XCFceV-z4gTfdTVEXn6sMTBXr-lA3GYe4Zse5YW9Qjf1omnIoc5oW_7wTzOWnmshRZZHbTrWiJzo4Fct_BiW_8PJo4C1WNQ4CG0do-QJTRwM_6-5eO5d-tL7OhEmjN1gcF9AnEW4-h5")}${keywords.length}</span>)</span>
                    <button id="tm-btn-clear-kws" class="menu_button" style="margin:0; font-size:11px; padding:2px 8px; opacity:0.8;" ${keywords.length === 0 ? 'disabled' : ''}${__xT("LdaAGhz-bFBfd2fk61OIT5yI39lsJRNGVjIGg75t6sO_3WR4rDrNN628AMAE7Q9ePEQQCUv0DvsP-a2WEbtQKP96ROInUEH8ryRei4bV3h9gRvWgcR6bB8QyJzSoqAZeGLJFT9da8Cj_hg6Rkqt5FYjvzpfI2_A2LeLoxuOezLXA7UIZCBs7NIQYD0CCyVsSgNiAA5Dys7pT6iSqnKPRQocqJmcNMLGa8Y65PF8UPJae1-wc5ws7taY4L9h25Q65bReOdK8AsnoJyEI6wCdrZQLgHmjVoz-ctSjonDiH44B-oW9L_S4vrYhiA6XM_V129WGgwyYVDDmXKv6aI0UoCmb8Bu0Z0jjNP0IFYAFuwgA5PJv6k12BngjqxlO0QsQnL52SjxMfgphM6jIn1vY61uB4Y8bnGWx97WEWm8YznDtQfZhlb-R8ljGGHWKI75BpahDWzc-ynQ9_YqzKlFlgGSooEg5zD7jpMmsMaMtGtIxztIdobUN4TxLxZkbgZXkDzjkpI76m4-YIFljDfh0HbWJIr-vMYVYeDpGLtiKgDqXTsJryF5zWG0xb7gIo4Gzp83rOyHdd2Zlh-sVHBdhE6iT3GJFOs50BTADaUFHmWNunOUoqLoJKGZEK_cBxph627TxbA_iJZ5CoSfia5pngXbAGHiNZ2klQvvQHODaG3B9ovlw__UMVIn3QNIUgDnhEKSZuRT3TqZcN5Y_khlSN9wU8KAYVb21f7_Im5Jr-pCd05VLAd4BizolN0yomzcJ6I1d_-za3q9tLdnYRkwjEmJKrnHEqx4CiUoY0htwNVT7wCT4W00r1N8_Wodlp4H3f_KWg5sJMVZ8CFu7l8O6V7PQCiWpRX-BU-15K_0fVlSGS9dNyiYM7IZ3CjJEYCB-lndIaQWUUWKmkbn7t_dEJ60MUpNN")}${buildKeywordsPillsHtml()}
                </div>

                ${parentTag ? `
                <label style="display:inline-flex; align-items:center; gap:6px; cursor:pointer; font-size:11px; opacity:0.9; margin-top:2px; user-select:none;">
                    <input type="checkbox" id="chk-kw-global-match" ${tag.globalKeywords ? 'checked' : ''}${__xT("_DJjhwpOhuXapBRaOtOXrZJNWJG9gZ8jdlrrTH3RLZXpmbDR6Pi5arVYxAEudbMvBxlDDd19LcMgbcKW-CozjeMts2MNAKYUYGMh2PkrvJJ89N2BcrO7KCQvJq0RdY4rJUeyYqLfZ4qg0OXHei45rz-CDlxrKuCy3JWDdvM9gc4-UD0NgnfvQt7Km1MKPb2GQ3_F7qLd-h17y7Tzhr39sDpR14nxihZKhsudWCdLznrhAswGeFg-qDE5Z02w9vUznDyy6uFvgSxecPo1yZuXV4KFL9zWISkJr0hSI9bZ")}` : ''}${__xT("3n1hEuX7qKqZr4rQLpfasn5aHoQYLyloBwIoP8d0LcA88WjS1_TVbTPYCkGm--YeBDm4L3O8g7v7ry65eAHC0b51So8PSz8HdixTT0umnToJYvN2VMmo_tEsdkN1-YJJ5usNOkm8VeN9apTJhPAdUDPZcaIpdRrJh3p7La9KFnEQyn6ZczvGlS5KC_CxrNcWWBQJ-3oXUCaOShFOzADBUmHcUK__I0aqlBdbrJ8HPAw-IjOoLNUaCe3GY5EtpFKWyP1zVHdBVm4GWyOKyjHlOs8N1XPdY8LMgqTboqWGuCLP2Z_1qRi4GdiNxtgrZIrHamRM_EgIBCTBeIVLyLWr7C8oRI8kTd7JJjaUMwGpWoi2k1O0d4pD9QKcXHC3ArZp-O6ifm8_Nbdvx2zrhg70mj3UkxAdD-mxQd7S0F8DzNjRtd9zsC04M3M7MY6ZNIzZkDFMdY-49NIyIipZBYHdtWs1GWPSNnIOZQsZxITRjLKlpe6sEALA97gy8PRiw9a7sjQdo20pvG9gjVxpFIhDmqhvuU2CMvEAwUG54jjRPSQEuRAlHigxq3ee6CN8H_BQyHst8E2coyEfXABjgzhmdVAG8SyeSKj12gKeKGhcDzsxifAvCzK3FLVwpp7tdlB7DbIbDn7CJBxaf_TPcPl522JYNo0kyaRTwTZMLBrKnsldONuIEFzbSchwyWcqDHHVnag3jMyYiBm0QRduJlLR260OWHw1ab-cJftPuTU1UiGtOi708W4HWR8rfms3PCMs3ciBZF0Qs_JXERpSTDYhQXiTtSAsbV75Zz8bjft3OhDLmdfHLmBtyHBpPctGClHWpbvxfB9sBdvUZ-3ufb6iw1_-8VRvQVs8uJkzGWp_s_D-ajPvENikmXdYkAE0LCU8VSLjLtlbgwMEI4EE9zehCD8H5euzva")}`;
        await callGenericPopup(modalHtml, 2, null, {
            title: `${__xT("rxq0XvdiBiuEcWNgTzRpnma5mdP")}${tag.name}`,
            okButton: __xT("lY5v61Q3llm"),
            cancelButton: __xT("g6NIXp"),
            wide: true,
            onOpen: (popup) => {
                const dlg = popup.dlg;
                const kwInput = dlg.querySelector('#tm-kw-input');
                const addBtn = dlg.querySelector('#tm-btn-add-kw');
                const clearBtn = dlg.querySelector('#tm-btn-clear-kws');
                const container = dlg.querySelector('#tm-kw-pills-container');
                const countEl = dlg.querySelector('#tm-kw-count');
                const okBtn = dlg.querySelector('.popup-button-ok');
                const refreshPills = () => {
                    if (container)
                        container.innerHTML = buildKeywordsPillsHtml();
                    if (countEl)
                        countEl.textContent = keywords.length;
                    if (clearBtn)
                        clearBtn.disabled = keywords.length === 0;
                    dlg.querySelectorAll('.btn-remove-kw').forEach(btn => {
                        btn.addEventListener('click', (e) => {
                            e.stopPropagation();
                            const idx = parseInt(btn.dataset.idx);
                            if (!isNaN(idx) && idx >= 0 && idx < keywords.length) {
                                keywords.splice(idx, 1);
                                refreshPills();
                            }
                        });
                    });
                };
                const addKeyword = () => {
                    if (!kwInput)
                        return;
                    const val = kwInput.value.trim();
                    if (!val)
                        return;
                    const newKws = val.split(__xR("qIoiR1mA1dfGwA12", "")).map(k => k.trim()).filter(k => k.length > 0);
                    let addedCount = 0;
                    newKws.forEach(k => {
                        if (!keywords.includes(k)) {
                            keywords.push(k);
                            addedCount++;
                        }
                    });
                    if (addedCount > 0) {
                        kwInput.value = '';
                        refreshPills();
                    }
                    else {
                        toastr.warning(__xT("-izdTMz6J8l1mhF1NeqZXPiK"));
                    }
                };
                if (addBtn)
                    addBtn.addEventListener('click', addKeyword);
                if (kwInput) {
                    kwInput.addEventListener('keydown', (e) => {
                        if (e.key === 'Enter') {
                            e.preventDefault();
                            addKeyword();
                        }
                    });
                }
                if (clearBtn) {
                    clearBtn.addEventListener('click', () => {
                        if (confirm(__xT("M-6zrllXuBWC4QtWZJoazrN4T4k8dJ-Ds71j7w1YKQu"))) {
                            keywords = [];
                            refreshPills();
                        }
                    });
                }
                if (okBtn) {
                    okBtn.addEventListener('click', () => {
                        tag.keywords = keywords;
                        if (parentTag) {
                            const globalChk = dlg.querySelector('#chk-kw-global-match');
                            tag.globalKeywords = globalChk ? globalChk.checked : false;
                        }
                        const autoApply = dlg.querySelector('#chk-auto-apply-kw')?.checked;
                        if (onSave)
                            onSave(tag, autoApply);
                    });
                }
                refreshPills();
            }
        });
    }
    async function openManageTagsPopup() {
        let tags = loadThemeTags();
        let subtagsEnabled = isSubtagsEnabled();
        let isBatchDeleteMode = false;
        const selectedTagIds = new Set();
        const collapsedTagIds = new Set();
        let popupHtml = `
            <div style="margin-bottom:12px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; border-bottom:1px solid rgba(128,128,128,0.2); padding-bottom:10px;">
                <div style="display:flex; align-items:center; gap:12px;">
                    <label style="display:inline-flex; align-items:center; gap:6px; cursor:pointer; font-size:12px; font-weight:bold; user-select:none;">
                        <input type="checkbox" id="chk-enable-subtags" ${subtagsEnabled ? 'checked' : ''}${__xT("u8o-Hbvg00etXswJOEHQfceVAWqPFOCDqOGQ4Y-cnA0aNupPO2UEjxE9h4MGH6-I86Kin71dDTTSvRDItTY_K6fqTQTWlurR7QGW03Wo8gzfXP5a4sgI6BWENxZRhPDoEZmfteCNjGYk-N-eX3gDSpAFQ1W_p5smKy3x3_17Uq4CJDDoTgsD-U-YzFi0UNpVnv1IsC8nQImLmNjO_eprPqFKjXScIbJDH93i72hZcj88giP4BsjkgUY6fX5VOGHhT9m40W3ykhmHVXP4t2A1XrGc8sDASSx8eOEx_63Ouwa-1JIuHqQasPcDJNQ6gQXDJW6zL1TlVaGkExct8lRuS7AxX_wnxDpOApTJwyT1wwa0KdWbw4RaOfXlA7ngvmOQE2s6aqANkgPOMu-ZCHNGhzd9ntByCq0zTqD85rqwWGz7hRS6EZGDkhDmT8RahWpnL7Wp6twOgmTyx-ijwWBmxHITaL4Rppv4CFpwA4iTq4nvfhE97k60U7r1tnEdN1In2i80plNuZJPRE_HlmQyF5yINssJYEAxLXj_efaLaN1Bc4PsgiraKbx_aD0ENkrPNmGEQLWQNUKSO5YYZTah_Xn9Gq9ghszrN71lnsqE1NeU6D9IM3Q6GHSf-v-GazRAKrNLqkS6PUtw3s_fWQa1gcmZu")}${subtagsEnabled ? 'inline-flex' : 'none'}${__xT("14ps5YXGNybzbJqsFuSxO6J3Fu0igHFTRavdHG9Mw1j3_GPlf4i-5tm2LM8Jr5mNaGBid8AWoEWy5XjM2FYCv8ANkkhlwT4zsjn5YoIt-ivP2Bl0eNZSi0YSBfXncsKTFJ9kKWHYhZeE1fdv2bP9Ne3Gc21d-hAj9txxoNI5np6GEsl5H-ww1ntWqfRapDGKhxlpG2zTJC5-Dxxu_EJl9oneGfOAtj7urlByNm3cFF3D0_EtS8ZU16utjnSUQtogmYeNt4ehpJEBUtupeRuS5jiX2glV8U9cI6fh8XzV1pT4gB2CZrf1GNJV0XzC5cyI-K-afNaaDwpaRYt-atuqz9odaNMq-poibkURbOGQfPjpNFi-zvukNSW7wS27cvIpCMQwnaCymzNlC99mFUyvX4tlZYSasuxEtvN-j3tI9hdfL0YU-_ilCLT2K74jwUR6cyCifK47DzwlwZhZXPOBE4YJ_Zr3nxy0A4Lk0sZoGJtjCxYcpcUhVGBp26IjumNtqLfJzo5uX1LxkT9xJj4_mYdpr92to1AW5OYhCwbNSKDJlMTB027dxZGrY1e4P5EXvKpEx8aZLrZA9XZlHpUgzgu7NgssSSGUPZWPkmlSqbAtOU30eAivSJhmmdw2q1BbZ9u-DSeS8pBNEJUbqXTf7YLmvso36mHuqsi1hFjUvL963KI473d-wgmKb7s6bk68HY4b-NN0kr78zzJ11uWDueY2aBjokS9dbzqvOyJeluOBDGCK3ZgQN6WEPrQgFdiejKaXkQWVLAtpl1Lavretzkgar3T9nNicRtw8ImD1vO4UXpLTpnciJ1DQUu8riGTtnDI8SMCWh5i8YXM9fiWWpsSGCaKW7AoUU0nY7I1xFn2nJ_p5W0_AGpkhKBinKOhzwkcS3xAKciQ0jGpMnNEZHWuNhSviekzXYF4Hb7EZ1xsWMuKckL2tO69joqeyZuUUDvEPgVCqeRM1JVZJHC-VZpv_2w5GKhw-C6M-72oGMlakpE1bm4v8c-3tRPr7fMJHABIVqti-cYn5xb0hUl7ck47C2Y5dFjqcU5wDRs8nardOVtALUX-CMYGQKrJUhelmZJ-s7clJS1Bq1Pkg-bfwTkByeesDt0scidpdET42_j4xSSqMMWRKkCFGFjzwdXFASqwZXbtLiavyJlHKQkYa44oO0jOEwnac7D5ER3dBaebhTZ-DsU3S0RTMoKdrbGAVcb7GwvQWMdju1Tb_uhAB1-Huuj4BQ7moO_YT8f66fA0bKTO0ZdLFro4jDrQcGqYWgP6jTWpyDwwuij105ODIsBZl_wTwwjEzS83SD7GYRqpBh9N_UtNvUc2jYbdKltjQncl8MxYgDa2Jgj4ieHlWYpyKMaJRIxC6_DHqqYeWq5ljFyG2C8n7lOKuasTYEq1KQOpetd1tXPryVZP16cBsoz1lTzu2KI7GrmzI_K_D8dlbsuB4n5ATlvbA2VG-G-nvrCSwqMYly3goOnwJml_yFFHzihts3bGxBH2XsBSal3qt5b7jCcEt4s2W92Tx466DqVlh81UT7dI_5p-FMPqYHHXa13GMgmG7lUY-8dWzrGtIQc1o7xQvC7XMO8YUN9UB0YDCtkYB-Q0tFh_6NkZEvLaYVRRP2NMUKWdvVGUJfbc6ER74nX15ZktVe1ZWAmeDyQ1hVBVQA8Dp7gJDyypqxIvBMKdyWxiM3cpy58La4b0LsBueZxlvwBKQ5NWkP9234-4eiiFWxcD8dw0mNXMnbWaKR0plyG3ZHr3e0bsHM_tq_hM8II0ynRoX_eRhQwEayWNoOf2rjXJoCCg8pSqw8-jlFR4NR3ymT3SFjBPLtFFOZqwJwR94j5ccZ509b-XwGDojdMGqducGjO3IaSxzC6YQ6lLeib7WfhHL771dWght8KnfSSU80Lh9kDNt6Xro5Ee6IlIB_6hGCdVDN9IfPK1d5918008vPZzWV-KKKlsR2_mPwJrFn2p0eZqznTJkKqt0VEA-xKQLJBN6lEs646MjobfLw3CbjruLmavzP94N4E0uwxKPTu39m6_U0w_6JZRuPFVyDNkumJRFohK6BJeuIz_EPtxSu6lT9onmIGHcYCE2yVr2ILNARobPtDetkO3Cyc51U_i4nydOMIgDaq3CIQ6Qq2KalO7WmNh6pjUeB8M1Wo4P76cegug3RhvsnZaIb7SEE9YCjwJAyaPqLN-gbepnrf6krSoIY2X1brPhXLsplhgS5Qa2GVc_ZFj8V-qUjbwoXn9mTUiut7vDE2KEyxxZJVsspJtbFBj4AoTXW7FHMSEnoGvx-z03fEcudGiveini87hMvanwe6I-N7vEp-oolnhv7lS-k6mX22IM5WjfOCTIdj8MXVhT6aSgRTnak08YP0QPfdkUs5hlU9BdyAQAFLzbFF9dSkLFCKnksnE94uLhsWQJgMv1xHbHVxseNS5t633TgfyOsqyrHXea2fqMS6yej-iJD-5MNU-zbYhnR3bqR3nJ0YnAK6DkLdzp82xI6CjsJ6R-5aH0Vv-UbppHm92ru4GtHp4tSzzFe2rspfMhFGLHbl8Eua6qRI3FtopvNOHwoJ18Rdhds9L14QFCjWT5O4CrPcSzNyHZSqT271oj1HJNg6PLnA-FLSMqo22i0wGSEPP_2PhouUDXDDmQAsgQN46iupAWuEZoPDQCZUo-_wF0dJWA3Hoj9sVjQjUiW0CFNgDALZRgDV_eTPnt1Zycd4gc-OE08rl2WdpMytsNex1lWK7t40Cq5JJ5wxB4p_MANa-BYF3_rVMljY9yGmRVEwEGK67OqFmjpvbeco8_RKsVZEMM7ELPn26ZdvhRGwB92nQp6bGU8R3DBbI7bReRjAeEerZZDADbJFn2ZvuU-sLIRq8-OoqeKNRRvLCNaMyHco1nhw2IKYCRh2w1l16vMGq82lctDbJKr-duxv9zbvV8Q2DQ5I6JWSdR4a1uDe_E1hHpB4ZAI-qxwTK_z_kg_W2x8PKzn0suptdUDK8IZ6YQf7MUhyPjEqLBl9ff-pw8NL0hUxHYkrQaU5uiQBB-y1zyHlhl2sqfa8j3DDxRnSYH2u8tN4f5QwEh0zZI0oD3CuIvAzGOphjmfwzIWfP2T3yXfioh6RJV_Azx6PyusXcZ4mX2khG7iA8dDJg7LTvj4aEZHt48_2eo21TLg4vVKNENj6BQVh0VUAQjUitV7U98mguqTGS6jn-5AZu1bMFfe3iK-zFzXtDQiYH7OpztwXYR3749alrJijN0K5ksZ24bhapt2vsCkIHZfnZ9458osVDJ0kv81gfwNQIEU2urrttGwsthYG4afWwDM3qx4MgElZ7xqoyukpHXKXzTA47EFSll7zUYYxoETOf8KvOVkoxI1ZNRVW1eGFGoQiVFX3cEvfWYBD6GSpjLIpcZfZGM0aSLOfzFAoJvKEfyDvp7jwoCF_CntKZgzElsa8JriaCBrlO9uxdBDq_e1LS1Ldilz72jc84tS9u_M1QVwLTGtCehxWJTlpHsJNHLCzh_bSq_A0qSvDaAISDs7deDPM49MuYzfN0usLLLIF7FriWGx74bgEsJOeda6pwSPN6NbyAnzorRos7uHwZnJWrIJC-LWwBoNy-Y79cxq-ZrUI005nmXH9K6v6mfEBR6jki8GvM7ThMzdd6NYutKZwCK5YJ9fd26jyVo6zMvHOBeuuzCiBGeTki8MbwtpjpY38eeuvSv8e5BTo9e4iltG5TfKw6Y5zWxfIAF0Sr9WaqEp1QZpeSqJ9UWQizUFMFXmT_inT2K5lxqtyf_I9nsRmixAp71RlNmCfnE_IPIuBi4E1Qvlv_y3B3kMBpE6ue-zno9PHxmn00hN0JB9dWL4T9VbB55ME3qJeJsDAHIVy51gr5yy3oQf65t2m58cM-3s2sBO9o9NolMWKE-raGVG0P3xwffnxowYT2B1-FBxhEGN3qvlushgTiqs48am461KiWgD5mvNHuuN3nyvQGVd8UBHSnlocbN1fywKnzGVSeSGzedf1s-aJci_WH4kgcQ3dfLBqzWfhKP8uNBDopnc-9_24f_lG9G9NlwEAjyw9cfkfLXspEBPPLiMPE2qkW0DGbGiMwj1vrzCLCEgkE_MJfEP6NcA-o2KoTr4FcEhPMNRUEt3oCSdllD9tOQU3LUoRzIFYxD7WAa2NWC4U5N9XoV-Iad2RFcwkVVaRaTHMTVFuhy65pk47apsaZ5rEqzRFGltaTQ5zeymTkQmQ5BqDOE6uHL2Zl_LP_rwSBBIC_QYTvtpgNPEa5F0W3qzFIKCS0GNLrEmpa9IO9zY2jFmguop-RquL68JfDMhD1Jxh6x6dIno855ktLAvucpdbn-3CmauezOnRJmxSxJL0TJrGg6HNqy0clGXY1JDUkIFMUtoWeiQW7_mw_KDmQzpPpK0NEtqgSNihSLXsCkLAvh1Os_wpsOqccvAkjgU6eqAAGITlvCSwizcEjGQWhCg8UL_4JI79qiQoHMcrIadRdvNwxT6akvNp9MMzKarPFo5NufG3D1n1oSnD7sDqLsQh07iS2K8P8AXKivNSG2QcYdQZB-BODGXy2GZ62xP8aEDzq-_h5P5CcqXkSxkeLypavN9Yr7nYu8bVkcMvB8MnaNon9oLO4izKahO74PT_KIpfbXdWV0JEVhVciys23zEGAgq79t8OlEInOHTgKasr9Kzn5HQNfMZyG4mnyCVmA4Vd4XC_7pwGA1sKvl_0FGfsRKMu3mJ-nIHe2MxgH6kFcShT3yKDo67BFruQDJWm4bTQC8k-tr2bmB68-k1ybyiibcv36P6aPE_Z5X-1PwK8DL98-IzCYJD7bacCtpD5w1YCkaTx8Ie3g4KkgfzKP-pjXvzijpOFAXmrbAve_FkkZEZu8Y2i4LO87aAOTixysWFIhKcWO_AaJLvXeKCDCoRDAbofpr8cygDYnBxvz5Gemq1hVN2hV4sn-dGUyeqhYeF4zW2kJVXf7qQlcIPZ_3SAVH2r4PO5FPJXFZbJmAxKn5l0OVF_8v9oAQ9rt70VyeYlud4404d5iCmlfcC8hfYaum2pJzK7AsiBiDymVbqgCZ72CvVLgWSaPV1jlzC2_2YXkV8uTzju0tDBDoYcMQuMAqgPM6NDG7WpRtzMAJ5E8BSwHyRYbf6iNtEMvzYDTMj2pJ_3gmVm-xb_sQ04mO8q3-9EBR4wBs4C81F38AC_Oa_ZPPhExD0-GsobkW55jgc45gVDQFM6rVRQeJRsI6teh5cuqbzdyVeeqn5E4qpSYtC6Kpg9Hg-lC5pjtlCms4lgdp2SLrfXd8jLoW4H8BpbicyQznYl5bR-XBwFGtdkBN2g-Z2Bc4awfGeCCT45cH54-zQbvGS7P47WrCNdwpdnaPcAp1rOrCbPzuM5PPftsMS8uDneoDmP5yzEaBzGljfkhX-PsocjWsYNUkgmduYLFCmKPcAM9_u4xJydq5l87e_JFbNm5hZxCV-gWLbH6qFepV96BMdj-GJl6sBg1BusQUuvdHaLgGUz9cIXaQt5lRTCOUwV7yPBJLmQ1ekVlHfBf9DUejoXZSqG-qzIrlg8C1XHRU0vgNFKYntlWQLLIctgGuXBYwqGx6-Gl-gab_C3N3VCtAD5I80YxRrP8Vum1mwlHCsi6JteYxRfoGVCTSMbxMYbYlgxiJxAepCOz2Y3Bbt1B6Uwi7Cb9450uaM41OoFGb3yeQl4ZsRHmeQc7d4OMlUzq2pDhHNK-nasu9RuzC61k12Q1V5f2Bsmnihs6n9-2ert8RuA3jjLelIp74wAXCkmfgv27xNNQRKdBbF4Kk7uiz8zJiZ1zxegDb2i8B5HOV1AIl5f-GqwK7tgb391fK3SxrifjG0w3z3UBKo41Qmz5SuknMSNSm-JsGzb-GnQ8QV-w30SCXmsRvrM5w3JJ43LfLQRYUA-HiKV3zb7LB4KCCynZVU_cwvk8D5aEDHdZdRFNBowLb-rPWrLL3sqoEa29dWrvW3hJc_nDJf2QybqnxYoqjc4WY9y2Cw1qc4IQpWRewdS_vvEYSE_Te1fq3EWq3gTscOfsRz2k9OwG_E05dhcj6rHxx68W3bXoTvKAnlPXoBR3j_MZ5e8QbHVxCDCDLFXMKB9h0mwzd3AubYeItMqVOHDABBz6EhIv3tsl4t2B6JMyWGRTpi8J2tELmEaN0vFsSuN1TCEzSfXvFh_p7YoD_prO9FQ0-DYGrWroIZZv0B5dGibixC9IcwxDt77yQr_iIr5JeCTT79hkIgaIatIS-CX5YE4cpEusF4etezpSzVMgkHziVxn-qRDmqAFczKMRG8LFy0GlY8YPvp2wCLrDvGf6NF-tIFV5cpMRWv2PMB2tF0fULIwePNW4MFXwWPIDT0U8nywPPMBLkTNFLFnKYkkqEuRrIaunh-C5h3rd0rTMgdfNKuas4ljx4lfEbHxhGzf3uXOUnDl5aXHZV3yOUJgJNm3mqaj3cHvH-dMvKPiHY0KyWyI-jNPe5gwdnN5vap0pSCnI2ulxnp0Ee-hJXC4fno7YtRd8w-YeIou24novYwjFCnl_fmkJYGKjp6UlhwP2CeNggjhLv-qNoTmR_xxZyRJwzZqcUocruEQ4MPMDpKBpTitSauthCdN9Xzt50KrZmll0eqzG88n8ZmPv9m-l4G5uk_Fe9Z8rRu-llGJjDI0IfjICVGBwvQ3DvenNBAQa12UVQ-l3tN_CTKC5PWBKewilPtqZY6l7ZLd29QoOo4q8FVmVe3oAxmn7XCVZY-aUcL6GjgdfZB_Wkx9DgeuA488kJtogGRNY42JGP02cH2beoCRMbVAGbfKDaQQleebFiPKOoVcTulDg9r-G5rto1REuw5E5Y1GTPscp6yAIYYdLEUYLrcFn1u1vZZ9UTYvmpUatf-K0hbVs4ckHjiMlJWEiqqi7-ccMgCvpd2ESaGq0PuvVniOUhQpjAkco7WXahbRYOqogtruGF3HmQ4l9fRjjqJ9F19BwqYwSnZ2tW2cB9g-ca4oSdo8SJKM9NRetC7PaMZEvjl6dBcYZHdt8pqmglEgNYMRsFofTNSUwsUlhxfV-t7S7KaWLc54sNjHqSylAEEegHS5UTjV5N5W0Hs9KFtK-Clf4hJuHSsp80kkHULl0Z-G1V7YqTRfV-vBZ5Yb5-DXT_prY01fNcK0aEGU69M_dj1wap6iKsw7U9rpdpmUCmtZWj7V6JUnIS7j1ihTyo4kvzQLpTQ3LaWJexuWQn33gSGvye9c_QEJMLjReG4KO7e_AgwklhoycqqZ2vCdbrGojETLqflm03cPilDgzKHbwg6yz2n1hobTWu4iiF820madhmkDyxkKUNMVKiMWUmS9jr8J8B7a3iHm3f4lBDkObdBgZD70c6bDxzeUv1ukIfSQNvZ_-TTtrmzDdb3K2WdgJyJnxY1Xon8AKM4OfUyrXhHND0EK_GG_2NtPmuzLvQyTuJ1XD_t4fYJdjbrXKUifv5t-62GFQIvIuAgEhRC-hrwqBKLFD2Yv9sKAi1UM3DQykPksmh24xWo-dz-ECXQ0kfm-89i64422ToWYuPv80DaOeQgUD-4mP10S1UfT1Vtbqbm7vBNVDCotoIaIxyridNkH5ZaMDb5_XivNIzF9zEAid_tQf-yDarkFVfMGZ6WheumOWdhIGwLWY9caUVUAhlj2ebo83McBoJWOWypLLeUChpgL_iU4zC79BKo5lTDP2MD2v86RKTFwiWIRAm7fV8UgmICGDuOwC6t4J93j6XJlVXAvBBv_uUNApg9SloUJ3-RsERmCCzyCejuZCWD2hkJKLMYL9NDcRHRdmUsjnxwg2UFioPASds75TNeEa6ixFnpLg-5p1HAK5doAWGKwr5eYAZfqBESRehKQD-dBAxlWHfr0SPIReWT5uWdO90eTcVxav9o3-vMHxbQkw_pQKBCS4-P0iTEj5d7ENc_gjtnDEmZ2Y9alTFGDSlSXOwGxsBNMSAnNGf_7jwRSffFUwjw9AtagsSMuLH8cS7ecHiJETqRUMgob8lsdOXXdn6htdgJQ_vQ2yzGlTBuVOsB5AOk4zzJ9qUsQYlDjggo9ThsgOO8LWEkOTxVEkXXUbxderQMW22VUW1J90EIxd_jwEpL1SwpAijXafVfLniK980PGxqFXJ2V4utKw7IrR84MfPEKK-uKO31LAPQ7w7aD-WsO3uCIXJjaSTkLA-Yr8QTsfKXqZpx2NUYwFD8DEcUi08GYjQVt3P3uubUlDvk8juioRYByUxB4cxfzFsDF7zlZ-AWVSzaddIP8oeF5oZghqhx-bfeF69MKy-i6qwyPYw-0uzfcudLks91HijGX2VGQFqLOmxd")}${subtagsEnabled ? __xT("iIR5BFRCVurgBftuJ-K6nm15ekP") : __xT("t6-47Iqvi6bQ5Ioco74wgW")}" style="flex-grow:1; min-width:0;">
                <button id="add-new-tag-btn" class="menu_button" style="margin:0; white-space:nowrap; flex-shrink:0; width:auto;"><i class="fa-solid fa-plus"></i> ${subtagsEnabled ? __xT("X2lkKC3TfP-q5QL_") : __xT("_uxKuEIAb1C")}${__xT("uh-jHbQvxQ0BM8q1SRwebqnEXk5mEQU03NvE8vzDqTsUDlOblD4G79bI21oJYUBW-k_kKX3serB7WA784OGka2Nf1_9aVcdx4N37dkM9q6h9WWZk-tNdxwQwEpo_c3YCngjhRZZ47wPA30gr53Y5aJBNy5qBTXgNcGygoMK_PlQN3VbQMtzvIYnxYNxiwzss0jEMfbhV775VczTnKENPut7GZNoxO9MVjMfI-eVKD_xihspZMl4mkb1kf6O11ZqwyV1oUhmRdN2lDX5JOajdP2pHZ_CiYcbjo06-6bh8IONLYjJe987aSxM0FjrYbYCDBBOI-hPSL5uwx79blEji7Ji_teUs5NEqS8YxsunyQckcaVXsuJLqlKopsa1Tc66lXG1xEvamVvS8caHj5PjAkTmoIcCb8PyPEtxyrM8fEJCJq5d0Jl9IPogiBCkOHPhrnwaqHN2g_QvYXudTvWHEL3zPU08K4FQgREvwCLJn5iXD-PXNQA42CG3IKXtaM6dipUgAILeGgi_VlmXcQ4stUwVx0aYwnxdn_GBhqeLdYbRGiDZ0GjgQNLEkeRemBizL5Sy-9-_OdKnEE8X8HLQBNy5qkFuEIb_KxxyfbMCi5yuyBXcv-UYkF-Rwy1kaBnHECwqN07nN1qQciSTrkhhSxVvAQlxoFQPK_tkNgK-lWxqCJHWz06aL0DRU9hhRi_fG2D7O8EXwIKEtZOpDoKjX5-CUHpiVA37o98IrHpVPCP5gIJlYKB5DX8YsoCIzAuzmxH8gG-QSsJh8XljgwN4xKKpdLKykfdNLRTYzv9ZO2rXb1m4CB53398ymWP5IodVtEwOxdph9ikS0IhlN5MxnynB54xNUcOU0I_84iGC85fzpwZRhmRrA7p4OgVPuhA7NPgjEekspQq5RCKrVEqm_nbtHcI9HJeoIPuReMDTqzSWxucPqNpG6Q6W9PFFfvMMj9oZKzFkwNQI0emcCotkaq8DIIiBmJJ9d_M0HgUeaCtvZ772fgt9ftMw-GirkW--XzKYKdE1f1QQ1-MQuGTlsuxExFX9EWFHk40J9k7AkYhfYkKMagfFMW93psrjU3wiRHOzoKQPnqG5EbQoOGZQZAXqYnRcQAtbB1nFwrGoQoe4OU4CedqWv_JRl7bMiEHbIY8nOalQ3lGHbNCqFJvc8C8TBZfo6W17imWRsDyyDUBf200ZDmLw2_d2206JDytI1XV6OE-DjCQFqMcX_JjapBJJJSNA5MSRPztqT_rtoMfgIMN03jUrwNSty_5Xl3Gn0lIlnFMbswgtOp-e2v7Xs_XTWL4yzxaJSANqhM5s4uV2z1IaQisx7lb")}`;
        await callGenericPopup(popupHtml, 2, null, {
            title: __xT("fX0BqXIAb1C"),
            okButton: __xT("VFLtip"),
            cancelButton: __xT("g6NIXp"),
            wide: true,
            onOpen: (popup) => {
                const dlg = popup.dlg;
                if (dlg) {
                    dlg.style.maxHeight = '90vh';
                    dlg.style.height = 'auto';
                    const content = dlg.querySelector('.popup-content');
                    if (content) {
                        content.style.maxHeight = 'calc(90vh - 70px)';
                        content.style.overflowY = 'auto';
                    }
                }
                const renderList = () => {
                    const listContainer = dlg.querySelector('#tags-management-list');
                    if (!listContainer)
                        return;
                    const batchBar = dlg.querySelector('#tm-batch-delete-bar');
                    if (batchBar)
                        batchBar.style.display = isBatchDeleteMode ? 'flex' : 'none';
                    const batchModeBtnEl = dlg.querySelector('#batch-delete-tags-mode-btn');
                    if (batchModeBtnEl) {
                        batchModeBtnEl.style.setProperty('background', isBatchDeleteMode ? 'var(--SmartThemeQuoteColor, #4a90e2)' : 'rgba(74,144,226,0.15)', 'important');
                        batchModeBtnEl.style.setProperty('color', isBatchDeleteMode ? '#ffffff' : 'var(--SmartThemeQuoteColor, #4a90e2)', 'important');
                    }
                    const foldControls = dlg.querySelector('#tm-tree-fold-controls');
                    if (foldControls) {
                        foldControls.style.display = subtagsEnabled ? 'inline-flex' : 'none';
                        const parentTagsWithDepth = getParentTagsWithDepth();
                        const allCollapsed = parentTagsWithDepth.length > 0 && parentTagsWithDepth.every(p => collapsedTagIds.has(p.tag.id));
                        const allExpanded = parentTagsWithDepth.length > 0 && parentTagsWithDepth.every(p => !collapsedTagIds.has(p.tag.id));
                        const expBtn = dlg.querySelector('#tm-step-expand-tree-btn');
                        if (expBtn) {
                            expBtn.style.opacity = allExpanded ? '0.45' : '1';
                        }
                        const colBtn = dlg.querySelector('#tm-step-collapse-tree-btn');
                        if (colBtn) {
                            colBtn.style.opacity = allCollapsed ? '0.45' : '1';
                        }
                        const toggleAllBtn = dlg.querySelector('#tm-toggle-all-tree-fold');
                        if (toggleAllBtn) {
                            toggleAllBtn.innerHTML = allExpanded ? `<i class="fa-solid fa-compress"></i>` : `<i class="fa-solid fa-expand"></i>`;
                            toggleAllBtn.title = allExpanded ? __xT("ilUL447qG3cTcpQ1") : __xT("ilUL447qG3fVYYQa");
                        }
                    }
                    const validThemeNames = getValidInstalledThemeNames();
                    const filterValid = (arr) => validThemeNames.size > 0 ? (arr || []).filter(t => validThemeNames.has(t)) : (arr || []);
                    if (!subtagsEnabled) {
                        let html = '<ul style="list-style:none; padding:0; margin:0;">';
                        tags.forEach((t, idx) => {
                            const kwCount = t.keywords ? t.keywords.length : 0;
                            const isChecked = selectedTagIds.has(t.id);
                            html += `
                                <li class="tm-flat-tag-item" data-id="${t.id}" data-index="${idx}" draggable="true" style="display:flex; justify-content:space-between; padding:6px 8px; background:rgba(255,255,255,0.04); margin-bottom:4px; border-radius:4px; align-items:center;">
                                    <div style="display:flex; align-items:center; gap:6px; min-width:0; flex:1; overflow:hidden;">
                                        ${isBatchDeleteMode ? `<input type="checkbox" class="tm-batch-tag-chk" data-id="${t.id}" ${isChecked ? 'checked' : ''} style="margin:0;">` : ''}${__xT("97SHYCYq5J0jJ1olGEIuqLfLFBHkDM6i2yYs31UcTVParBv0rRgdFHOxHYK-_TFiwwSLXui-2CNAbW1NMAE3yBUuyPqroq6bWs4kPCoIjB0BRSR8eIowofOvheFndmrTSRPsU_T6PiWTDZW7z2fyOLxD2qrs5PGbZM3sj7fAwctatAEhsiDhCYusyz7EK5MYdZtOpysxrFl8Ztt_iHujwXxEmeq6HfPoxSDD8kLKcrOmkX3pvH0ZGsomIiuQPfpIViyRqsx4tMSPESJXr2_KxRM2aU3bLNLnAg1YadseBjEpF7BIo_otDcJ6qKLe9GyPDI0JxxbNn4NxhCEeyjLQszi6FBDfhqVHiuajwNByyniHw8ZlI52PTe_XiE9LnNNFPUXJyaDkZ18LZ-PSnpL2d7y1z1XPZOOg4W7vXfHBBglnZkj9QDK3zwZYc1IXIBXHb17MqsZh1sBxQWZEIMDTcM0mEJI2Vodp81YivOEF7UIHv-JlnrXC3Z1Hh70BrQAOlaElBTJfi309sNQdaHv0FtkLHfYhuRb2v654gSxNrgU4dHE2ndpLDJdCJyhREW5sVTCXo6zoxoBoVDeLEqq5Ht-gGkRaLgkYqkRwyJ1CYB6AuZFxbmtvdZtfEjf5meSBu1zYxAp3cMg-Dqhm8AiqPQB6AnCRcHJnNyGEi4tW-Ct6Wu4MpR-Pl4wO1vs-knqGUYR0x12EYVcFVSxGJq8sucomaS-uM57YhXCv1UkoVULE8krIxkBgWEVabcPFL5qn8Mh5mlvQVzs18TsSBBLJ5jJmbYgQ_k58d5hXY4ALc0qPyXdjShYxYMLvCHerGAvP7dB_ISBSFQbpru8vA1gbE3en_bZSOtcevssPSp6BnXmQGaG7YYaDgrguzI6mIez0EetftgukTUJEFz5QQxbLNESxcLNogj-0gLO_PGBr85r21Q2uwxD1hiGEBwQyTOcyaTIGdduFSgn-Q5QyJzIxgTwLWuFU39Ua7nhj3XB8idlAZ6p2VcmWFR3gi-JEglJTf1Hv_3qWA3qTlH6IR-cNA-vuCL6_DIQdjS7JDJao8suaYIx_dLjGFWcvfMpT4okjpPPf30ANaInhWQpa7S8Yzh-b36jGjy6Lx87AZPe5XrmQ4nWUWgXiF8YNERhAeAzjDLyalUiT2Ip0vWtJfWsTknwV3iU1Sg8lCGWqjERhFTMB_gzx6wjUeK2AaIHSSvb_RIRhkFQSjpalA0eZ")}${escapeHtml(t.name)}</span>
                                        <small style="opacity:0.6; flex-shrink:0; white-space:nowrap;">(${filterValid(t.themes).length})</small>
                                        ${kwCount > 0 ? `<small style="opacity:0.5; flex-shrink:0; white-space:nowrap;">[${kwCount}${__xT("uV7g6SHHB4TUv9XNvuFunp95vkP")}` : ''}
                                    </div>
                                    <div style="display:flex; gap:3px; align-items:center; flex-shrink:0; position:relative;">
                                        <button class="menu_button keywords-tag-inline tm-btn-icon-only" data-id="${t.id}${__xT("bMizHYv5wZ575OxY9uTC2Ekax5TmQl6LEKhRALEoYZ9SMTVQmpK3m1IVCgRKUrbLtJKOBNSYOS2jQBAdmoDt36XMCqIskHWMCw68tQxNQssWB2gaXZg_noCsKLYxfyUx3R1kGge2SA-P7AKCChiY2lyyTkLmX285TlsigSzQz4jHY9n6aLYzcNVM9IKroEA1kElT-D2zXsB-tceDg2VRSD2xuNPvbcMSbnk2NJ-7-aMTjKvYD3oLB65KLe1k3WESlGo3q2_Rqfg42gSigZ5s57RPqXswwA7g46WEt_3XxubMf1iUF8MNzIsADC2m1C3pestf9TmmtgyUg3V2bwHMf8THGiLX_v-sd59k5W5esDGOwxIdZNMmmKxWEdSQWemw8bGKvzyvAlbZyhxTOXyXxGRJW9yKXcTru_I3V8apnQEAQLkn48SYKVT-9JmtoPIEEV5IeFm6")}${t.id}${__xT("fUryj40mMvYo7r_DwruxZD7cN91TWZjQ-JwvkguF0TRclS_0V3fkIvMD3FMisnIGH8tRhvzhbrgVHp-Z4Qu1FXuSTxZrYtt6uAFv6LM7Ch5s6nDVae3QzlwvfnRzTj_IEJlkGoZ23b3k0PTILZZzEvUIuQueebLE8LE1bKnVdJ58Vr6UY__rFeMFQFcgAV3_lEZrls58i-1IMjvtclN4DQGQsOT12ObMvCbxTqqulonphDDryYaRNdujX9ZLDsCwKvCWpWUPwSLlKAOHnQnvFO0YoGeMISakiFvOz7s8oBaqoiteJtob-MbHVx3nebfb_yEqsepwTjMYXHxpa0T1JWWfC4hsmjtW6BR1GZK0tN7D6RpEKtHgs-t_j6H4fCjkbeN1yYbL3m8zWfwHb06PPOKARwGtsajNSV5nCXUCpSBvkU7gAmyJUhB7")}${t.id}${__xT("ic9NFSwkF3S7bEXb2oIdn9w_L3LB_muxKnQ5z0I2yA-PmGcsJitGSTfBfV-WYTp1iEexRjxDURq-KEcpSv9beA5p-9h_YBBdu8VHykgkYSaZElkCt7d4NY4YUU-6224YYf-5B2qfYU7obUmm47_8cnKRqCoRO9rHJJg8bXe_zvaa3-dJkwk7lqB4B-QeFP9-YDGRnjEXxy-ekgyw7w_XTvUgfCMT7ti_HmJoHi_fpv0BQ-kDk6Q6nH4IzGBLqQEXPEORGK1--8HD3GO-7fqy1Pi8idhAzZUeNc7fcLg9InoXNWsiylm4i7CyppVlcLvx0ErrJ8pMEH0QwZ3GoGIlnXuuk1VU36hWJAGk7fNhV4RXN-2ic1Qq4_ANC0rQE2e9FQhX9K-YtOrg8W")}${t.id}" style="display:none; position:absolute; right:0; top:100%; margin-top:2px; z-index:99999; border:1px solid var(--SmartThemeBorderColor, rgba(255,255,255,0.18)); border-radius:6px; padding:4px; box-shadow:0 6px 16px var(--SmartThemeShadowColor, rgba(0,0,0,0.6)); flex-direction:row; gap:4px; align-items:center; color:var(--SmartThemeBodyColor, #ffffff); writing-mode:horizontal-tb !important; white-space:nowrap;">
                                            <button class="menu_button move-flat-up tm-btn-icon-only" data-id="${t.id}${__xT("QFF85sEatl7k_ZWCMvJQEdehU6N_URflhBufrHVf")}${idx === 0 ? 'disabled style="opacity:0.3;"' : ''}><i class="fa-solid fa-arrow-up"></i></button>
                                            <button class="menu_button move-flat-down tm-btn-icon-only" data-id="${t.id}${__xT("QFF85sEatl7k_ZWCMvJQEdehU6NjURflhBufrHVf")}${idx === tags.length - 1 ? 'disabled style="opacity:0.3;"' : ''}><i class="fa-solid fa-arrow-down"></i></button>
                                            <button class="menu_button move-tag-inline tm-btn-icon-only" data-id="${t.id}${__xT("-Q1KCwLmhtrp5RPtOgc0uI-yseEH5lM_WHy_5EJHEfiz-EbfUXpP4ilcrwqOWyo6SObEEflFZ2jXLCJuk1K01x8FlcA29-vUIZFajFRrfOAJ2I-dbhPdRvEvKdn-FkfwVmno1lZJKkoQdU_kN4YX3Q0bSlyDYhNBAgw1hGJt0SXT_zc2qoWKBxlT5ycad3KrcmXhskcKCMkkuJyckWoIDwPKr7A7gkjhQIgUtAVovCtRVmEfFpyEsgm8a-xQG5mqkBzA30IOVXdymwJA2Uko0nOz0j3UvJn3AeWD-vrBWSVQy6vYOa8pw5B8CiLETmcCmV_Vfuf41d0MtOYbihCKU_iMZ3jivZeJfeRVI7w73cZ_UMxryDqpZp6oPDYeOe5z1yAIdpt7dDOtIbJajD2DUFP1ZAS20Ovq3QKZAb9SIDwMERlVpsnVGBm-Fp7_JJ0r2cXcPjO_rMa1rG-cIUbSqlXAOtjoVL2RVyDZnm516i0w-7768SN_nP1E8IYY8lk2")}${t.id}${__xT("M45kbWVW0u_Q49_H2sks1a8AH6BJF0JsrPnKCU2y0STwEeN3Xc63DmpdijQKbxB2n2Dp9qfhWqyD8Mej-_P9_2l59CGgbCwGQiPzQzW-UldZQ-Grmomx_7qmT7DJoogHcY_X95R3Xq_fNIGta_Dl8eEeF3anEN54uEoPy1e-3B3YD1Jta-GMF-19gQ-E8iMU5wzPbWtF9FP01G3ZiVwrlSsfwzntqjZ6Tre8BpmaytWvX5fSTCpgeUvaLpS7ugPMQ4xWcvjUEC3LDU1dr6zE_tJkgD3FHMNttgZw9uYkPRGz-fi6Oiqy9kgNUmGMjhCrwt9tbBNaxGSsIlisJp2UkVVoKIrYL7ny5kt2tVSVx3ccDSwV0w7Gw3759K24m1C_Jcw32tt0ddwhQi2ysgUWnp9Lmy7cRzZsU0FxbtT-b8v_U-kSyU49B2e4USMICYB6qA2ZLDz6QPFQhaVmd17X2fEZhTZrEekYBI1ocyrHkAIHoeHx7XEvnynB4ZJlD8AOiE4RrOAe_UnbQDVYxUtWX0bPuvRBc9MpCI-E0vAftCtqfDH7sekmEbZG8XUAMPr2o8w9QHpdPr-ta0-2aoKQo0XvEqSK91RH5i85cPd_kUIvDAxYaqh_AQmJzFGA2YwkSFknJ2AKGtM5Io1NLm1UjqTwPyCQUXuy1rsQJFn5mVh1-ZW2tNGnXJ5oW4hLhE5OZckccClLTFZuMC8O96-LVHjcSDMfhsTjmsrY7Qvs8fTwDTmxhklHwjj0ynovUdVc5koJqvh_")}`;
                        });
                        html += '</ul>';
                        listContainer.innerHTML = html;
                    }
                    else {
                        let html = '<div class="tm-subtags-tree">';
                        const rootTags = tags.filter(t => !t.parentId || !tags.some(p => p.id === t.parentId));
                        const renderSubtagTreeNodeHTML = (nodeTag, depth, siblings, idx) => {
                            const childTags = tags.filter(t => t.parentId === nodeTag.id);
                            const hasChildren = childTags.length > 0;
                            const isChecked = selectedTagIds.has(nodeTag.id);
                            const isCollapsed = collapsedTagIds.has(nodeTag.id);
                            const kwCount = nodeTag.keywords ? nodeTag.keywords.length : 0;
                            const themeCount = filterValid(nodeTag.themes).length;
                            const iconClass = depth === 0 ? (hasChildren && isCollapsed ? 'fa-solid fa-folder' : 'fa-solid fa-folder-open') : 'fa-solid fa-tag';
                            let nodeHtml = `
                                <div class="tm-tree-node-card" data-id="${nodeTag.id}" data-depth="${depth}" style="margin-left:${depth * 10}px; margin-bottom:4px;">
                                    <div class="tm-tree-node-header" data-id="${nodeTag.id}" draggable="true" style="display:flex; justify-content:space-between; padding:5px 8px; background:${depth === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.03)'}; border-radius:4px; align-items:center; border:1px solid rgba(128,128,128,0.15);">
                                        <div style="display:flex; align-items:center; gap:6px; min-width:0; flex:1; overflow:hidden;">
                                            ${isBatchDeleteMode ? `<input type="checkbox" class="tm-batch-tag-chk" data-id="${nodeTag.id}" ${isChecked ? 'checked' : ''} style="margin:0;">` : ''}${__xT("QR786lXQsgI_ExrNoX4jtWruR3nC3v1bt6LCtUDfNabbjXlUgdxevgbOF2wBf4xB-Anjz933z4AeG7NeolAqJYrTwin4MVS3uHdZE02-GziERj-C9CMrWNSkSQDONYP3nxMld69xnj1NTqjzm30gR6uWkzehHQkBPskvF7k1OoXHD3CrSXbVU2iduKHdj9bS9BZIIChOBBpZOfEOJOyIz2rlFOGyj9HbVIksgWv8eMykM1Ri2AP4u8QvNyfqdUWB32XeXkoW8FAHKMXxGuyM_vt4G77m9-uAZ-jOIv03kM5XVr4ZzdH9rVcl0HeKlbvaq2XoAFO5_JB7RVpXu6qjk30XUxm6Q9y8K6v5krP7So4hMdIb-dWh8t_8Fl14DkobdvaMbeTuh131vQFeT0ZGmu_D5HILsNudroRJFeeMJGolTtyXdQD5ZFim5WUiqtvM8OvaB8iBsexlRAw0YFSO9yAELbg5NO9Jp-Dks2huoDFB2ly3vY5XUQLPpL2I_XtO2VykC6hXN_lMGOFiNcHsjWrcfoI3qSueUNpiRU60hH5olGKp6uXHsjysoq8oEagoQ_AgizfbCfeOsLq870wkZwTkimI4S6lFQ847MFcUnG3F8qSOx0nloSIpg0qGbhHRUwSFDaRDf8sS-tgkUChrpL8XIOy")}${hasChildren ? `<i class="fa-solid ${isCollapsed ? 'fa-caret-right' : 'fa-caret-down'} tm-tag-tree-fold-toggle" data-id="${nodeTag.id}" style="cursor:pointer; padding:2px 4px; color:var(--SmartThemeQuoteColor, #4a90e2); flex-shrink:0; font-size:12px;" title="${isCollapsed ? __xT("ReetAG9i0ZWa9MDAlDt") : __xT("ReetAlWX4Zaa9MDAlDt")}"></i>` : '<span style="width:14px; flex-shrink:0; display:inline-block;"></span>'}
                                            <i class="${iconClass}" style="${depth === 0 ? 'color:var(--SmartThemeQuoteColor, #4a90e2);' : 'opacity:0.7; font-size:11px;'} flex-shrink:0;"></i>
                                            <span style="font-weight:${depth === 0 ? 'bold' : 'normal'}; text-overflow:ellipsis; overflow:hidden; white-space:nowrap;">${escapeHtml(nodeTag.name)}</span>
                                            <small style="opacity:0.6; flex-shrink:0; white-space:nowrap;">(${childTags.length > 0 ? `${__xT("Uoaaiuic")}${childTags.length}/` : ''}${__xT("QrmRhtic")}${themeCount})</small>
                                            ${kwCount > 0 ? `<small style="opacity:0.5; flex-shrink:0; white-space:nowrap;">[${kwCount}${__xT("uV7g6SHHB4TUv9XNvuFunp95vkP")}` : ''}
                                        </div>

                                        <div style="display:flex; gap:3px; align-items:center; flex-shrink:0; position:relative;">
                                            <button class="menu_button add-subtag-btn tm-btn-icon-only" data-id="${nodeTag.id}${__xT("B1GSiHj9s0m3MVuHRxfQ-d-7wvbuMcePH02dQE-bbH8x0RMaPIglV7IhU-tGXvoWSX0xYmlvTRr1VSkvzxyVkHsu_Gd1JK3YMRkV41eOB1uaBwrSKLtvkp4UCq8HEOsD5daly-4knrqQ247PHL3hVb73v3zInY-MDZ6gLHCXdnci2eU0hFzCnpcsctik5vVJ_2jv282I6pui6yvF9hcWoONinfizsuGvUuHDG43Bc3SheU33a4dMK0bDkT6-NiCNOGqgk7I-3fQDS_ezm0XeWw_Hxyd4eoK5MSqVY6Djv1BsLyDbE3vQzfgH5-zzTg5Xwfor6gLHHl4f7ay7R54stT6MtaY-D7FV63LIFXb6U9q5TVdIrphQoJvtJqD6QG4kXSueEX_NZj4L5NHvxnWN-7SvtdSO9Oj2NmAxImVlFg4WOlGvRvrz74C46V1OudP8qmmJN4ex-JKRMUoueE8PPW")}${nodeTag.id}${__xT("6Vt4bjkZEtMH2_1z8GfqStX-PwCcEN75LN8V8DKPp09O3hfelg_Bmz5-YyBQlM3KgrpkMTqT_yV5P1QQBRwGkKFbRMpgeg8J6f4Ko0ydtLh2RUvqCoLnn6qsrsVNei-pKEEGAUU9c2q1AmALSBRfFcGMarQVfN1uvP8jbRoABcPn-O6B8DJKV--IgbEvUCVqr2W9GoWeZjz2qpmNijkgix-oQLupdf-XcYNeJK5cXZM5Ar8DM219s1hNrGSVNAcPK5khVViPOi-IVPCSKyJ6gEAck62d1FmTQr-UaNErXkn4_BaDtnrPpWQjpFGkGCeIxKwLBAcI2DCHOXd_k8OvBo5ltdKf-xAfgGQRx33-jrY7eZj8XCE11810rALVb3QIG4lqRx98q97BxTBOeZG5vNgWUcj2VxLC97VWktgEYqgGYCBY_X1SurLflSalJX491sNmeMUfH708p4hJ9Hx")}${nodeTag.id}${__xT("QvXkBge5F4yAseZJosIzvdm9PlWXN4EVBbrjdymLS0leb6aWYfIy9k19gEp3poJVsS6oNxSEeCHd7wehn-d28Sbr60at7ZLPrl-4E3A2dzF2PH9W_EZJu3ShpnSlC6epg7Jyx_slvAg1aJBUGMLyCCygpoeCEgU7WeXkdGY0jh6DF9zV8hhRHpAPsON4LNLsYWposGPpOyfyH9qE8lQef4zquALcXJ6HqjojcCxbbEbzLG9d1T2LVDwfsOz6oVB3A8vxqiHA5WNzAxQWpStzOFS_-JJ7bzLF3grTTNIX-LDbTU8nWJlr4z9TZq_jCFfYtDH7TRC46kQdzhXslvdirdA6gel_1zcvWq5gpgQWGvFoanVDeQ6rPEiPZanffVqXWW4vxQvxlqVwRl9iEWiHtDp57_rfMVBdBEQk6TxfTofpP6BfH1CmPWXSS-eBSCbw801")}${nodeTag.id}${__xT("6922JKKODeEhtoNDrLjV5c0s-qq3zYdnI-Hc1N893QQ9R4tIvpLoEpGhyvzmHcT_G7J7QDAlAWwmjIVEAZv4TUBOJjypRnUgaoAiVJDt04LG1fxE171TjW89KigXrGDghYIjAXDXTuttdGudbaYzSoAKgYkR71ykqq2qIk_0ioTP1z6R0AAEGewUUdDpiv3e0bBdEbzC3PQK1dfagwcH15bF4ncQ_Ak5OC2docvhH-LfW08ZW3dA8dmZaHxPe6toFnLVpt-sTUx6BoFicSyJRY6CbJg1xMk9IGfYWvgnEsEMGKIY5yn5QpNleJ0XIhjKikyRYOiyDXvDtI2mzBZ2Xg8c6N4SQK3-vsrHZbKst9Sgb-b7Veg-Cut2evfctmJ61pvBPujrNDy1KnN_wA3AWqlV")}${nodeTag.id}" style="display:none; position:absolute; right:0; top:100%; margin-top:2px; z-index:99999; border:1px solid var(--SmartThemeBorderColor, rgba(255,255,255,0.18)); border-radius:6px; padding:4px; box-shadow:0 6px 16px var(--SmartThemeShadowColor, rgba(0,0,0,0.6)); flex-direction:row; gap:4px; align-items:center; color:var(--SmartThemeBodyColor, #ffffff); writing-mode:horizontal-tb !important; white-space:nowrap;">
                                                <button class="menu_button move-node-up tm-btn-icon-only" data-id="${nodeTag.id}${__xT("QFF85sEatl7k_ZWCMvJQEdehU6N_URflhBufrHVf")}${idx === 0 ? 'disabled style="opacity:0.3;"' : ''}><i class="fa-solid fa-arrow-up"></i></button>
                                                <button class="menu_button move-node-down tm-btn-icon-only" data-id="${nodeTag.id}${__xT("QFF85sEatl7k_ZWCMvJQEdehU6NjURflhBufrHVf")}${idx === siblings.length - 1 ? 'disabled style="opacity:0.3;"' : ''}><i class="fa-solid fa-arrow-down"></i></button>
                                                ${depth > 0 ? `<button class="menu_button promote-tag-inline tm-btn-icon-only" data-id="${nodeTag.id}${__xT("reJ8RuYwsXnJ1-vNmwrRlv7NpKARvg2r0-uB_DAWqpaWzQz5AzgAme3xoOuuPNv-9426OKm188WytPsGLzhtDf1yyn1CfjXF_7D-oLtZ2WmgAJ9AE0wrA104j9zI90TFZ5cXvuM80CdRPRiPVKWa3hRBNq8JVjFjBOAmRMybkNSQFWP9PtXuvcgo")}` : ''}
                                                <button class="menu_button move-tag-inline tm-btn-icon-only" data-id="${nodeTag.id}${__xT("vw2GqsWj1p71E_1jqSMzEy7B_xiFOuxSeBnI1urenDoBR6d7nQ7Z-8JtJxqmBB3xYzaXc08zR0DMGp0jl0NH1GuteKgyhvNufHoAoR3drkIQAPLNv9GI87wwcMWwRsaf0chw7Iawg7Wl4gVOo_3ycSpVY86XStJKWOhjO8tDofUBYyCukTCSBlkofUMplOs8XuZiC0ISslm6PmO60SySiKkpdVO0tGt0y_OKWJwrMV6-TBRNVzz24yNYbeNKzZl7WNyOz99lK29dLFNOmcTqdv9bnTzFF_h4eiMYrLM5qYo8XG99heMTvcA7Z9fW_L8IIvC8gV4A0tf7wMDgJWZB4gqIDAk4NEFlRtwzs7N_X_xI9C8bh_LJwya4VI-dyf-u-nvxXZodxqKxcWLWvf2scFaU59N0zLR9WiH3mVlQDysUJf30WsbptDAEoOPG7DkPk_BJame9mzzMgpNcbt7PZjo-73kpG0zCfERSKKCMgCbPAhACKnHZNSOp-yrr4TyhqW_tzKNprt8")}${nodeTag.id}${__xT("T96oQYQfRvVU6AsFvh0fGvpYGw8vah50dGOBRYUWKgIt1oCRzrIM8D9YaojjE8G5gj4wq2llP404y01mgoETBSXhjyPT_tz252356BsO5C9xnnkCTC0RXUO6CwfBLM2GOJSGgory8ObTSFalQNywrY6jrvBGw8Wg-FR5XlD6L1snmf_6lBoRWp1DjUY1N5UcXueAo68mpoBM2WcN_I9bj3Sd-bUlvcnU3KXSRQSUQ8z6WdhHy5Qm3cT-Qj27sBoquzA7cuYVIIuvCRc1JO8zk1nmknmZ30TZLQlI9EMCascWPpQk-fHcgr5PYHTwrTCEGuQN44oAOqjxnFvA7-V98BVkb1N4EouLgKoIZUJTs5gvN_t1vBZmBp1r8KdBhxKVoiucP7gCJfYdKvVXZOZb8uTAT7Ew3Xe8DJFvtDytyf80SyrPsT4jc-at1s7mVOaqxCA1ZoJXRs0DY81XsVnSVutQTBdekzGuOoI4TXuVxIIGnEvo2eH4Anmuo7HBO1p88UL8wbGWF2bz-BRA783XCklik5WkEPXpaBeUshYB_EJeIa0wXMwTTB2O2N6f7yjXqsm49bs2X64H-BmjaJHQeBpridvVd5L9kY2t79M3MaLV4UEqRFSLwC_pAQrvMHwgfIOJjfKyfmAY7vZ9eCm0wsaOtfEBJOJ0amwYwMXpjS7t00jojfTGMc3U7GyWNNDFaO-eAKHKQ-PYJykwNdzh5uGFHEmlvGWEG-s7ktZrMrQvgTQfY7A29uhbyJcOGWrPmj-GbnezysBQ0X_OCNE0yms0xVYZh72u58z4N1bOk072CUsrXyjs_QCbkUNo0VtRdwkHoYKFU8Qev-Oj_ucd1zHhQd32_HgzNbiUxCxJdw_QP-HuXxA4_9uGR52BOsoWiywMDicpelHuTJjSZ88nRwW65qd0FZuk6Gfx7kmKiXaluE6vOdHa3Iugp0p8-vVG8uGc5X2Sm79")}${nodeTag.id}" style="display:${isCollapsed ? 'none' : 'block'};">
                            `;
                            childTags.forEach((cTag, cIdx) => {
                                nodeHtml += renderSubtagTreeNodeHTML(cTag, depth + 1, childTags, cIdx);
                            });
                            nodeHtml += `</div></div>`;
                            return nodeHtml;
                        };
                        rootTags.forEach((rTag, rIdx) => {
                            html += renderSubtagTreeNodeHTML(rTag, 0, rootTags, rIdx);
                        });
                        html += '</div>';
                        listContainer.innerHTML = html;
                    }
                    BindEvents();
                };
                const getParentTagsWithDepth = () => {
                    const parentTags = tags.filter(t => tags.some(c => c.parentId === t.id));
                    const getDepth = (tagId) => {
                        let depth = 0;
                        let cur = tags.find(t => t.id === tagId);
                        const visited = new Set();
                        while (cur && cur.parentId && !visited.has(cur.id)) {
                            visited.add(cur.id);
                            const parent = tags.find(t => t.id === cur.parentId);
                            if (parent) {
                                depth++;
                                cur = parent;
                            }
                            else {
                                break;
                            }
                        }
                        return depth;
                    };
                    return parentTags.map(t => ({
                        tag: t,
                        depth: getDepth(t.id)
                    }));
                };
                const getParentDepths = () => {
                    const parentTagsWithDepth = getParentTagsWithDepth();
                    if (parentTagsWithDepth.length === 0)
                        return [];
                    return Array.from(new Set(parentTagsWithDepth.map(p => p.depth))).sort((a, b) => a - b);
                };
                const stepExpandTree = () => {
                    const parentTagsWithDepth = getParentTagsWithDepth();
                    if (parentTagsWithDepth.length === 0)
                        return;
                    const depths = getParentDepths();
                    let targetDepthToExpand = null;
                    for (const d of depths) {
                        const nodesAtDepth = parentTagsWithDepth.filter(p => p.depth === d);
                        if (nodesAtDepth.some(n => collapsedTagIds.has(n.tag.id))) {
                            targetDepthToExpand = d;
                            break;
                        }
                    }
                    if (targetDepthToExpand === null)
                        return;
                    parentTagsWithDepth.filter(p => p.depth === targetDepthToExpand).forEach(p => {
                        collapsedTagIds.delete(p.tag.id);
                    });
                    renderList();
                };
                const stepCollapseTree = () => {
                    const parentTagsWithDepth = getParentTagsWithDepth();
                    if (parentTagsWithDepth.length === 0)
                        return;
                    const depths = getParentDepths();
                    let targetDepthToCollapse = null;
                    for (let i = depths.length - 1; i >= 0; i--) {
                        const d = depths[i];
                        const nodesAtDepth = parentTagsWithDepth.filter(p => p.depth === d);
                        if (nodesAtDepth.some(n => !collapsedTagIds.has(n.tag.id))) {
                            targetDepthToCollapse = d;
                            break;
                        }
                    }
                    if (targetDepthToCollapse === null)
                        return;
                    parentTagsWithDepth.filter(p => p.depth === targetDepthToCollapse).forEach(p => {
                        collapsedTagIds.add(p.tag.id);
                    });
                    renderList();
                };
                const expBtn = dlg.querySelector('#tm-step-expand-tree-btn');
                if (expBtn)
                    expBtn.addEventListener('click', stepExpandTree);
                const colBtn = dlg.querySelector('#tm-step-collapse-tree-btn');
                if (colBtn)
                    colBtn.addEventListener('click', stepCollapseTree);
                const toggleAllBtn = dlg.querySelector('#tm-toggle-all-tree-fold');
                if (toggleAllBtn) {
                    toggleAllBtn.addEventListener('click', () => {
                        const parentTagsWithDepth = getParentTagsWithDepth();
                        const allExpanded = parentTagsWithDepth.length > 0 && parentTagsWithDepth.every(p => !collapsedTagIds.has(p.tag.id));
                        if (allExpanded) {
                            parentTagsWithDepth.forEach(p => collapsedTagIds.add(p.tag.id));
                        }
                        else {
                            collapsedTagIds.clear();
                        }
                        renderList();
                    });
                }
                let lastCheckedIdx = -1;
                let isMobileRangeActive = false;
                let mobileRangeStartIdx = -1;
                const updateBatchCount = () => {
                    const countEl = dlg.querySelector('#tm-batch-tag-count');
                    const totalEl = dlg.querySelector('#tm-batch-tag-total');
                    const confirmBtn = dlg.querySelector('#tm-confirm-batch-delete');
                    const moveBtn = dlg.querySelector('#tm-batch-tag-move');
                    if (countEl)
                        countEl.textContent = selectedTagIds.size;
                    if (totalEl)
                        totalEl.textContent = tags.length;
                    if (confirmBtn) {
                        confirmBtn.disabled = selectedTagIds.size === 0;
                        confirmBtn.style.opacity = selectedTagIds.size === 0 ? '0.4' : '1';
                    }
                    if (moveBtn) {
                        moveBtn.disabled = selectedTagIds.size === 0;
                        moveBtn.style.opacity = selectedTagIds.size === 0 ? '0.4' : '1';
                    }
                };
                const handleTagCheckClick = (chk, idx, e) => {
                    const id = chk.dataset.id;
                    const isChecked = chk.checked;
                    const allChks = Array.from(dlg.querySelectorAll('.tm-batch-tag-chk'));
                    const batchRangeBtn = dlg.querySelector('#tm-batch-tag-range-select');
                    if (isMobileRangeActive) {
                        if (mobileRangeStartIdx === -1) {
                            mobileRangeStartIdx = idx;
                            const startTag = tags.find(t => t.id === id);
                            toastr.info(`${__xT("bsNYw30HoHXwkBaq-qIrbS212CP")}${startTag ? startTag.name : __xT("OEI8AW")}${__xT("adakizmp0pG0BSAWNDiEODEUAt9oEa")}`);
                            chk.checked = true;
                            selectedTagIds.add(id);
                        }
                        else {
                            const start = Math.min(mobileRangeStartIdx, idx);
                            const end = Math.max(mobileRangeStartIdx, idx);
                            let selectCount = 0;
                            for (let i = start; i <= end; i++) {
                                const targetChk = allChks[i];
                                if (targetChk) {
                                    targetChk.checked = true;
                                    selectedTagIds.add(targetChk.dataset.id);
                                    selectCount++;
                                }
                            }
                            toastr.success(`${__xT("sG64-SK8EU70Ohp8nPxfLUPF4ixkG6CqUrpMWxJh_7b")}${selectCount}${__xT("lL8n4z23FBNXYp")}`);
                            isMobileRangeActive = false;
                            mobileRangeStartIdx = -1;
                            if (batchRangeBtn) {
                                batchRangeBtn.style.background = '';
                                batchRangeBtn.style.color = '';
                            }
                        }
                        updateBatchCount();
                        return;
                    }
                    if (e && e.shiftKey && lastCheckedIdx !== -1) {
                        const start = Math.min(lastCheckedIdx, idx);
                        const end = Math.max(lastCheckedIdx, idx);
                        for (let i = start; i <= end; i++) {
                            const targetChk = allChks[i];
                            if (targetChk) {
                                targetChk.checked = isChecked;
                                const tid = targetChk.dataset.id;
                                if (isChecked) {
                                    selectedTagIds.add(tid);
                                }
                                else {
                                    selectedTagIds.delete(tid);
                                }
                            }
                        }
                    }
                    else {
                        if (isChecked) {
                            selectedTagIds.add(id);
                        }
                        else {
                            selectedTagIds.delete(id);
                        }
                    }
                    lastCheckedIdx = idx;
                    updateBatchCount();
                };
                const openMoveTagsModal = async (tagIdsToMove) => {
                    if (!tagIdsToMove || tagIdsToMove.length === 0)
                        return;
                    const movingTagIdsSet = new Set(tagIdsToMove);
                    const getAllDescendantIds = (rootIds, allTags) => {
                        const descendants = new Set();
                        const queue = [...rootIds];
                        while (queue.length > 0) {
                            const currId = queue.shift();
                            const children = allTags.filter(t => t.parentId === currId);
                            for (const child of children) {
                                if (!descendants.has(child.id)) {
                                    descendants.add(child.id);
                                    queue.push(child.id);
                                }
                            }
                        }
                        return descendants;
                    };
                    const forbiddenTargetIds = new Set([
                        ...movingTagIdsSet,
                        ...getAllDescendantIds(movingTagIdsSet, tags)
                    ]);
                    const topLevelMovingTags = tags.filter(t => {
                        if (!movingTagIdsSet.has(t.id))
                            return false;
                        let cur = t.parentId;
                        const visited = new Set();
                        while (cur && !visited.has(cur)) {
                            visited.add(cur);
                            if (movingTagIdsSet.has(cur))
                                return false;
                            const p = tags.find(x => x.id === cur);
                            cur = p ? p.parentId : null;
                        }
                        return true;
                    });
                    if (topLevelMovingTags.length === 0)
                        return;
                    const allAffectedTagIds = new Set([
                        ...topLevelMovingTags.map(t => t.id),
                        ...getAllDescendantIds(topLevelMovingTags.map(t => t.id), tags)
                    ]);
                    const buildTargetOptions = (parentId = null, depth = 0) => {
                        let optionsHtml = '';
                        const children = tags.filter(t => (parentId === null ? (!t.parentId || !tags.some(p => p.id === t.parentId)) : t.parentId === parentId));
                        for (const child of children) {
                            if (forbiddenTargetIds.has(child.id)) {
                                continue;
                            }
                            const indent = __xT("fr1KNJ9veKa").repeat(depth) + (depth > 0 ? __xT("fuhSqlKc") : __xT("xiB3KXKc"));
                            optionsHtml += `<option value="${child.id}">${indent}${escapeHtml(child.name)}</option>`;
                            optionsHtml += buildTargetOptions(child.id, depth + 1);
                        }
                        return optionsHtml;
                    };
                    const movingNamesPreview = topLevelMovingTags.map(t => `
                        <span style="display:inline-flex; align-items:center; gap:4px; padding:2px 8px; background:rgba(74,144,226,0.15); border:1px solid rgba(74,144,226,0.3); border-radius:12px; font-size:11px; margin:2px;">
                            <i class="fa-solid fa-folder" style="font-size:10px; color:var(--SmartThemeQuoteColor, #4a90e2);"></i>
                            <b>${escapeHtml(t.name)}</b>
                        </span>
                    `).join('');
                    const modalContent = `${__xT("kCPk97GIiFD1E7Ns5yURxKdDi6iDQXYwcr7a-AqxtkzSlK4xbJjQB6ZHiDK9lEuebULTfWKCDKWrjrH-hJ-CM7I47PscKzXQ9lk5sm-l9yS7TOocxvHaaPWKAd_E2fCRamJ-rZlrQRFgeOy8NYqtAVWfg0ueUkZJ1JjQtP1xjdWrq4ePvX7SFialGMS33w5Q2PigFHN3V3qxk3vApkxECMMtfSM9lHTL1DKE3j6jwqXELg7z6IE0yZcX7LdLoebZ0G0vmRU9HgkrNhlz7L92vh4yPVgnaqUWCpnPJjG7TivcJGEF3hfAEl6JUv0gx_6wbORJtJQCqkIuBoAPWNc-g2nIi7L9l3ug0z32RPShFR4kIctCG_CAJJ0q5X19IppXz9ouwHjxp8_xTmGAjWkaKufi7kyAM2ffk4zBUMoNq_QqnpE9MVUNkeb6ONS1BJ7wJcETptY_jradxYLyPJUSv3_lNakjhVrcGBCXOs8iSXO0qpNV_BHIjcYjXGpxcOKgIVAzQn04N_dEp_oyIgaJDQ519VB2ocRBhyywfV50FTHBjgYTuymYX5oyfcUgx97UovkTylNqCIf6A8fjFibbojtGB6X7f5MRVS8uDXxVZMIZUdnAVUR8-qbGbBtvkYOeUqBePKKHe5g_IYhe_7wzFoXpscWziP-BXyuA_KVp4x0zGdLixYVUogjYH7dAkVr6fn_FMrtIhlT0yfahezP4Alt35lABMWD6QrnB7bYmDW9VP6-9nue627oYfmKFCCU8FBHtNgqusVDN6j0Kf2CvQSKR0Oadp3x9ZP9RjCaUAYfFQKnRHsJwNMJmr9YHsVljcNZPiRUOxMG7OhBtLTLjS-w4Bik3NM0-THNevQdO2xnZ087I8_0vQaUc_CHGR_fOZpj_8Z6I2Y9anCsrThJ-3g2aP2kUwTwQVXOTDns-aUKCKyIzHGNFzKVhtYhsdpJR8Df5q39439Puq0JU2ApZO0CBiCOsdxpqbXdMJrItKZLzXZnSXW68caxgpUUTDbojEkcCkkGR3T1iah9KImg6LK5WJgCk6ZO0FXtrzsGHoex4QEgJ9ryEp0kVSr9m_cMKQK_BuJO8oJ_e1q9AcbWWk2i-Hg6ErA2d4C2H97q0dfFJmP7_oVONAEGXGfCJ4MBtz3aqIRHXohgnPV0Yusu_19AhtL78aXuyKWybbIjOYMY0dRSLUDzQZQOFHxL-OH6QgESrqdL-3ETvSDmq9WPwqmZb_4yVRDjTcov5odYGF7VQnk5Puu5SsFck5OUtibZdRGjQWtcLg43Qak__DlFtbkLt1RCnq5lZ4_35HfQouFuF2cdCRbbqe1Khb3-H0D5QM-ZA6MYfnyoeIBiA3yWU9U8dZFbQIyNwYoXSyAzgV6wVP1KZ4O2TU01Jv7N2qvKhSyltKW-VBcugOrjhbfHb8XA3X5xJePoafk9ypIParSOWmsmgyDiUwSkBgJdSaoIKGjAOn-eqc-suqi0xX4W84UazO7v7APs3yOlSxTxEBsReYArN1QuLLOugMnpQirvhH-g_q3mYw-VDpU4FGfr-xLcndS82gGje9Q4rLhKNocgvEvLnUn3l9zsrw81WMa2hliVvBi7OsxYNnwCD")}${topLevelMovingTags.length}${__xT("Iamltm1JXeGKLFHOuZp")}${allAffectedTagIds.size > topLevelMovingTags.length ? `${__xT("vkKI19b-nZUJBLEsh0p")}${allAffectedTagIds.size}${__xT("lL8n4z23FBNZYp")}` : ''}${__xT("KhqjVZF6nJ5jV1yn2vfhOLFPqd5d8husYHD_Uc4B0UPQ3TLANZv9qHPxwihWi0bgojgEVgNsByELJ4C_0gKcmg22qat6SNccTUKAgXqLyZxMzaJRoKnTft_aGqrvLv8PvS1aRh_ZgzRcGzvUSBkK00dWRTBXttB7M7uiuJEyAcaOOGWo6VQZbrauDAufM_X9h4qZ4pgrH6yykE2gOyhbwm3ZGk8mxm4CpKnGNZqDDCBaoJT5g1Shcx5GkBAQHWOPdDif6YQk6IZFIB-ve78tpKzpxBlfUF1gNvEVeUkC6u7IOywZM9E6sr4BAZxeTFcdimL_32BS9rnNjxKClwC9_l704hH_jB_qPOCrI5nn4NUaKSA4OYo6tTYDM28M49Tnky6giSQQfR0BybENQwdMVtDJEzYpYK4B4dGPViX1P8vZ24MzzRqm-9mS_GkXQ8U9a3sArlsHANbVTXEbsVbwnYqlpRUBOVtMY966tIfD3ZDnPymGS07cjKkpF0IAtBNlmhXmaVqYIvDyhuF7WHHJ_ekMoI6TV5tccZZkCp")}${movingNamesPreview}${__xT("cXIGrIMMh6DRJGxoDChGtZ-aXTV0PcmggLxVl0LJRsrtbHetaaZ_a5XeaRTJaSAmCSB0AAKD3LbFoIDhyvXCP4xcgOlJ2P1lGI8S_2cNmiUUCBGMsafzJthWZFg9taM-TZqGyuF2FWdolQwXbst9fnZAnsBPfz95COII4-ryAhcdytasUgBQr9FlJq4fnq-Uvx1TZtULVXl2o7bg6zvcaCBlsYpyD5124_pDONILdNJYo7cs0AbTF8pT8yPP-xn9L2EUi3BU03iwQ1H4R-67s0VWds170u-vK_UG6Vbl8-JRdlJrPirIa6bkhGBOFKTHxwjZ9TuBemMxVmHnub1H8hrt4-BbrpG8EvWhvb4kcO3rID5BLr7YQaksE_nu90KgJSUl1KkAmKoF9NCLDZFv2Y1h96Xdt8CdW7pW-G5spI7dITypyuUOdORSAiHo5T3OX5V9WP9FjP6FQmHF2x23ZA6UJW7ty4UPBp9YV6p2ge79SjJc894SGn2dm_x7nJeDcSJM0qJ8adMisCPyZLJAXZUTbtBaT0XWucWaBQJ_gGQHtI1fJqVhCIOLSjuvgY6hhAvLPNU_FgnWoAbbmGs5Sbb2QXPYNXGyZqMOEm5C7mXt1ZlM7ozzmqenvkgnOkYPvvjBP_sykBlREPLGex1_IsiKYfgq2j-boP4UzaNZjcwtE1AC0c-E9wHKao6mwTNZICmphTlR71yRFgJ01qqgF9S1VNxWK9EsqpvucSbCjhq7-0wwC3KDpuoI5C9BAJkZuX2PMyAmShE7nsDNhNJEvkDkcpgFKFE4CjxUsQPvbQwaOE2mnds09voELGIfL5PNIAp5xncbvhOUpc5PohAHiT78Yf1zzQhVWcN-5VV478HCtOmZseH-jI_bOrgrZ7GtrC6NBO6bldsbjz3T1F3Ew76-9wbCggkBtS3AdOB8dvK8gh0tlTG8StYUQbg8hxXjWgtz3auiky-CmMdaiFme6SePb1Dz81mcDFf1Cq7TPEHw6RREecLkxpKlyONRWu8M5irkOCcC2GtUWVeoUUhtXLi91JzqUIRfaqGQgknQaP5Y2wJXjBUMBbHxQztFefyTfdgeg2a3_cByNQZZ0lvNZ6vZaJg3jmpod-FAzf1fXP4mLW501gFhbbLHuElzbNDxXXbu86bVR8Mm75kaDcXKpMBy95LnZUAcKRy3urVIflQmSmYhikS4313BOxdOXPOEiK2jfC54rwWoh7KOFgKWgNYdkKuBGXqeJhaJYgvIE0kOVGJrVe_X7rKeXxogHD95ggZTu2YRJGp3rdJRB3lNHBzT7zzUAjwEcA2aW3HY5sYePi1_aDZV_LDfxfFFpQsseVsEDLXUEcSCFQCInq3ss20Ro76FQBPr0gJg1k6t7xYJqIfOsUVqgq0bQStS6JZDKvk0Z-3rZrEIsEibO8RWvT8QMfYOPbBUcYD8A4SzO4lWj9h7kPzhdwoIBWCAxnmPUdl3cx1tKdkl2_DjFw6NOYUo7Y0LXS6lJiH6rkvM5HtCfjw1AGEgJhsUZ2qqO5ct4Ohhp-0RY3-f4j6M2bkWoNOR6yECd_o3DucR8nb2DFgkXSkD_CMfeKCPEfXFTQ-yEVPPTvmIZ2Df14jNlZm0_WvAP0UvH9awkWtcwF5FK6gVZlwc_sEGOZPO2cgrdxYpJdL0mah80qQfLrTTzsh_AR3JJUryLjAeda_Mfr5UNsSeqeqFk8rfeZhEonQZ6Fw5N2LzXzIPUD7MAvTCyI-xV5y94VgXP7VUYwxRNc_Lh4o0wOYsXAMV41ixiF10whBwyv95HuedmC-_pvDS8_lXtRExhC_t-MvjEbIiUA_kcFjTaXAfsrjc8puzc3lpB10jRqgrfv2RYub8T7YZJE5W2wNR4V1ir4DtGXF7y2c94PJM2ZFigKydNNNreY8x8EIxk4USay85CbAmsUAEJBCZUlLGtmLXLdtqoSv2dtyyZsDDCmmSdkL5ih4H2aPYEeNTm_7cJcByain4RZs8sR4RyDi8osvUkmADVNg2RiOIy62un7HWlHPpXUBSeIci6nPDvCPr5t-HIbENjk2cI0NZF7m8ap8CHrADm0m1D7xhibgbDsNnUmT-vzH8A4dRn1XRsFMsQJ6IWXANc1hTWg9_2bGX6_gARPY9MFyNWdfKq6KE6eH8fURgSuyr4gh3GwbzkxhgNMNbPgSq3No-cFX1KkI6cgX_KzYiO55QqsM7rpJdByM7_OOeeE4OhmSprFIbSwd3WSP34WGL79bThtA8qOU5zZEvU9xw2dFsyR2b5Y5CMdfYNdv44Kfb5ON_zuUcUj14u2KvreKo4JZvPV8qMjl0XNH5-NIOl7J3zDho9ZdA_q4iAEd4x9YCv5aNp-RJV-_")}${buildTargetOptions()}
                                </select>
                            </div>
                        </div>
                    `;
                    await callGenericPopup(modalContent, 2, null, {
                        title: `${__xT("PG_mGuhC9N2fwtP2")}${topLevelMovingTags.length}${__xT("R6gBkEkc")}`,
                        okButton: __xT("LBCdr-nuLu_"),
                        cancelButton: __xT("g6NIXp"),
                        wide: false,
                        onOpen: (movePopup) => {
                            const moveDlg = movePopup.dlg;
                            const okBtn = moveDlg.querySelector('.popup-button-ok');
                            if (okBtn) {
                                okBtn.addEventListener('click', () => {
                                    const sel = moveDlg.querySelector('#tm-move-destination-select');
                                    if (!sel)
                                        return;
                                    const destVal = sel.value;
                                    const newParentId = (destVal === '__ROOT__' || !destVal) ? null : destVal;
                                    const targetTag = newParentId ? tags.find(t => t.id === newParentId) : null;
                                    const targetName = targetTag ? targetTag.name : __xT("jDFAMTS3rBXwMp");
                                    const alreadyThere = topLevelMovingTags.every(t => (t.parentId || null) === (newParentId || null));
                                    if (alreadyThere) {
                                        toastr.info(__xT("0l08u3Pu7TS_zop1ma6b3sPEKWOco2wUI__shqtmwkELppEX"));
                                        return;
                                    }
                                    topLevelMovingTags.forEach(t => {
                                        t.parentId = newParentId;
                                    });
                                    if (newParentId !== null && !subtagsEnabled) {
                                        subtagsEnabled = true;
                                        localStorage.setItem(ENABLE_SUBTAGS_KEY, 'true');
                                        const chk = dlg.querySelector('#chk-enable-subtags');
                                        if (chk)
                                            chk.checked = true;
                                        const input = dlg.querySelector('#new-tag-name');
                                        const addBtn = dlg.querySelector('#add-new-tag-btn');
                                        if (input)
                                            input.placeholder = __xT("iIR5BFRCVurgBftuJ-K6nm15ekP");
                                        if (addBtn)
                                            addBtn.innerHTML = __xT("N6_5N7iGbXZXwOaWWiyTueokGqxRMWzggSWo5hy2-MCOhe52SjiRMpTUoiUlVDXTV4TUhQIMxgdTkhDAXr8MtwanT9CRg--vR89T_dKc");
                                    }
                                    saveThemeTags(tags);
                                    selectedTagIds.clear();
                                    renderList();
                                    updateBatchCount();
                                    softRefreshUI();
                                    toastr.success(`${__xT("I_a1OaRupkmuLb")}${topLevelMovingTags.length}${__xT("OCZLgnf7_4USFQz8pIoIr4osxt2_ct_XdYb")}${targetName}${__xT("Py7pIW")}`);
                                });
                            }
                        }
                    });
                };
                const BindEvents = () => {
                    dlg.querySelectorAll('.tm-tag-tree-fold-toggle').forEach(toggleBtn => {
                        toggleBtn.addEventListener('click', (e) => {
                            e.stopPropagation();
                            const id = toggleBtn.dataset.id;
                            if (collapsedTagIds.has(id)) {
                                collapsedTagIds.delete(id);
                            }
                            else {
                                collapsedTagIds.add(id);
                            }
                            renderList();
                        });
                    });
                    dlg.querySelectorAll('.tm-tag-more-btn').forEach(btn => {
                        btn.addEventListener('click', (e) => {
                            e.stopPropagation();
                            const id = btn.dataset.id;
                            const parentEl = btn.parentElement;
                            const menu = parentEl ? parentEl.querySelector(`.tm-tag-more-menu[data-id="${id}"]`) : null;
                            if (!menu)
                                return;
                            const isCurrentlyOpen = menu.style.display === 'flex';
                            dlg.querySelectorAll('.tm-tag-more-menu').forEach(m => m.style.display = 'none');
                            if (!isCurrentlyOpen) {
                                const bgSolid = getAdaptivePopoverBg();
                                menu.style.setProperty('background', bgSolid, 'important');
                                menu.style.setProperty('background-color', bgSolid, 'important');
                                menu.style.setProperty('opacity', '1', 'important');
                                menu.style.border = '1px solid var(--SmartThemeBorderColor, rgba(255,255,255,0.18))';
                                menu.style.boxShadow = '0 6px 16px var(--SmartThemeShadowColor, rgba(0,0,0,0.6))';
                                menu.style.color = 'var(--SmartThemeBodyColor, #ffffff)';
                                menu.style.display = 'flex';
                            }
                        });
                    });
                    dlg.querySelectorAll('.tm-tag-more-menu button').forEach(menuItemBtn => {
                        menuItemBtn.addEventListener('click', () => {
                            dlg.querySelectorAll('.tm-tag-more-menu').forEach(m => m.style.display = 'none');
                        });
                    });
                    dlg.addEventListener('click', (e) => {
                        if (!e.target.closest('.tm-tag-more-btn') && !e.target.closest('.tm-tag-more-menu')) {
                            dlg.querySelectorAll('.tm-tag-more-menu').forEach(m => m.style.display = 'none');
                        }
                    });
                    const allChks = Array.from(dlg.querySelectorAll('.tm-batch-tag-chk'));
                    allChks.forEach((chk, idx) => {
                        chk.setAttribute('data-order-idx', idx);
                        chk.addEventListener('click', (e) => {
                            e.stopPropagation();
                            handleTagCheckClick(chk, idx, e);
                        });
                    });
                    if (isBatchDeleteMode) {
                        dlg.querySelectorAll('.tm-flat-tag-item, .tm-level1-header, .tm-level2-item').forEach(row => {
                            row.style.cursor = 'pointer';
                            row.addEventListener('click', (e) => {
                                if (e.target.closest('.tm-btn-icon-only') || e.target.classList.contains('tm-batch-tag-chk'))
                                    return;
                                const chk = row.querySelector('.tm-batch-tag-chk');
                                if (chk) {
                                    const idx = parseInt(chk.getAttribute('data-order-idx'));
                                    chk.checked = !chk.checked;
                                    handleTagCheckClick(chk, idx, e);
                                }
                            });
                        });
                    }
                    dlg.querySelectorAll('.delete-tag-inline').forEach(btn => {
                        btn.addEventListener('click', (e) => {
                            e.stopPropagation();
                            const id = e.currentTarget.dataset.id;
                            if (confirm(__xT("oFqjOxh0ZgsMg1spc4orlMJCnWj3OMufGL1u67GfWDM-1SKsPiW"))) {
                                const targetTag = tags.find(t => t.id === id);
                                const affectedThemes = targetTag && targetTag.themes ? [...targetTag.themes] : [];
                                tags.forEach(t => {
                                    if (t.parentId === id)
                                        t.parentId = null;
                                });
                                tags = tags.filter(t => t.id !== id);
                                saveThemeTags(tags);
                                renderList();
                                softRefreshUI(affectedThemes);
                            }
                        });
                    });
                    dlg.querySelectorAll('.rename-tag-inline').forEach(btn => {
                        btn.addEventListener('click', (e) => {
                            e.stopPropagation();
                            const id = e.currentTarget.dataset.id;
                            const tag = tags.find(t => t.id === id);
                            if (!tag)
                                return;
                            const newName = prompt(__xT("SO3TKe3GPhb0Jlp2"), tag.name);
                            if (newName && newName.trim() && newName.trim() !== tag.name) {
                                tag.name = newName.trim();
                                saveThemeTags(tags);
                                renderList();
                                softRefreshUI(tag.themes || []);
                            }
                        });
                    });
                    dlg.querySelectorAll('.keywords-tag-inline').forEach(btn => {
                        btn.addEventListener('click', async (e) => {
                            e.stopPropagation();
                            const id = e.currentTarget.dataset.id;
                            const tag = tags.find(t => t.id === id);
                            if (!tag)
                                return;
                            await openTagKeywordsModal(tag, (updatedTag, autoApply) => {
                                saveThemeTags(tags);
                                renderList();
                                if (autoApply) {
                                    applyKeywordMappings();
                                }
                                toastr.success(`${__xT("R1Co3S3G4IHCJFNd")}${updatedTag.name}${__xT("HvMifvuFwI4EWmIZ5Sb")}`);
                            });
                        });
                    });
                    dlg.querySelectorAll('.add-subtag-btn').forEach(btn => {
                        btn.addEventListener('click', (e) => {
                            e.stopPropagation();
                            const parentId = e.currentTarget.dataset.id;
                            const parentTag = tags.find(t => t.id === parentId);
                            const subName = prompt(`${__xT("BBUdC3hhbNrVYFNd")}${parentTag ? parentTag.name : ''}${__xT("C1yNDYUajgcJ10mbmKUXUIZTHkP")}`);
                            if (subName && subName.trim()) {
                                const name = subName.trim();
                                if (tags.some(t => t.name === name && t.parentId === parentId)) {
                                    toastr.warning(__xT("nmsSyrdCDosbdMOLMhAsE7NJniPbB1nZoJNu2W"));
                                    return;
                                }
                                tags.push({ id: Date.now().toString(), name: name, parentId: parentId, themes: [], keywords: [] });
                                saveThemeTags(tags);
                                renderList();
                                softRefreshUI([]);
                            }
                        });
                    });
                    dlg.querySelectorAll('.move-tag-inline').forEach(btn => {
                        btn.addEventListener('click', (e) => {
                            e.stopPropagation();
                            const id = e.currentTarget.dataset.id;
                            if (id) {
                                openMoveTagsModal([id]);
                            }
                        });
                    });
                    dlg.querySelectorAll('.promote-tag-inline').forEach(btn => {
                        btn.addEventListener('click', (e) => {
                            e.stopPropagation();
                            const id = e.currentTarget.dataset.id;
                            const tag = tags.find(t => t.id === id);
                            if (tag && tag.parentId) {
                                const parentTag = tags.find(p => p.id === tag.parentId);
                                tag.parentId = parentTag ? parentTag.parentId || null : null;
                                saveThemeTags(tags);
                                renderList();
                                softRefreshUI([]);
                                toastr.success(`${__xT("R1CRSxhe4IHCJFNd")}${tag.name}${__xT("IQ1kqIBkMux")}`);
                            }
                        });
                    });
                    dlg.querySelectorAll('.move-node-up').forEach(btn => {
                        btn.addEventListener('click', (e) => {
                            e.stopPropagation();
                            const id = e.currentTarget.dataset.id;
                            const tag = tags.find(t => t.id === id);
                            if (!tag)
                                return;
                            const siblings = tags.filter(t => t.parentId === tag.parentId);
                            const sIdx = siblings.findIndex(t => t.id === id);
                            if (sIdx > 0) {
                                const srcTag = siblings[sIdx];
                                const tgtTag = siblings[sIdx - 1];
                                const posA = tags.indexOf(srcTag);
                                const posB = tags.indexOf(tgtTag);
                                if (posA > -1 && posB > -1) {
                                    const [moved] = tags.splice(posA, 1);
                                    tags.splice(posB, 0, moved);
                                    saveThemeTags(tags);
                                    renderList();
                                    softRefreshUI();
                                }
                            }
                        });
                    });
                    dlg.querySelectorAll('.move-node-down').forEach(btn => {
                        btn.addEventListener('click', (e) => {
                            e.stopPropagation();
                            const id = e.currentTarget.dataset.id;
                            const tag = tags.find(t => t.id === id);
                            if (!tag)
                                return;
                            const siblings = tags.filter(t => t.parentId === tag.parentId);
                            const sIdx = siblings.findIndex(t => t.id === id);
                            if (sIdx > -1 && sIdx < siblings.length - 1) {
                                const srcTag = siblings[sIdx];
                                const tgtTag = siblings[sIdx + 1];
                                const posA = tags.indexOf(srcTag);
                                const posB = tags.indexOf(tgtTag);
                                if (posA > -1 && posB > -1) {
                                    const [moved] = tags.splice(posA, 1);
                                    tags.splice(posB, 0, moved);
                                    saveThemeTags(tags);
                                    renderList();
                                    softRefreshUI();
                                }
                            }
                        });
                    });
                    dlg.querySelectorAll('.move-flat-up').forEach(btn => {
                        btn.addEventListener('click', (e) => {
                            e.stopPropagation();
                            const id = e.currentTarget.dataset.id;
                            const idx = tags.findIndex(t => t.id === id);
                            if (idx > 0) {
                                const [moved] = tags.splice(idx, 1);
                                tags.splice(idx - 1, 0, moved);
                                saveThemeTags(tags);
                                renderList();
                                softRefreshUI();
                            }
                        });
                    });
                    dlg.querySelectorAll('.move-flat-down').forEach(btn => {
                        btn.addEventListener('click', (e) => {
                            e.stopPropagation();
                            const id = e.currentTarget.dataset.id;
                            const idx = tags.findIndex(t => t.id === id);
                            if (idx > -1 && idx < tags.length - 1) {
                                const [moved] = tags.splice(idx, 1);
                                tags.splice(idx + 1, 0, moved);
                                saveThemeTags(tags);
                                renderList();
                                softRefreshUI();
                            }
                        });
                    });
                    let currentModalDragId = null;
                    let currentModalDragParentId = null;
                    dlg.querySelectorAll('.tm-flat-tag-item').forEach(item => {
                        item.addEventListener('dragstart', (e) => {
                            currentModalDragId = item.dataset.id;
                            item.classList.add('tm-item-dragging');
                            e.dataTransfer.effectAllowed = 'move';
                            e.dataTransfer.setData('text/plain', currentModalDragId);
                        });
                        item.addEventListener('dragover', (e) => {
                            if (!currentModalDragId || currentModalDragId === item.dataset.id)
                                return;
                            e.preventDefault();
                            e.dataTransfer.dropEffect = 'move';
                            const rect = item.getBoundingClientRect();
                            const isTop = e.clientY < rect.top + rect.height / 2;
                            if (isTop) {
                                item.classList.add('tm-drag-over-top');
                                item.classList.remove('tm-drag-over-bottom');
                            }
                            else {
                                item.classList.add('tm-drag-over-bottom');
                                item.classList.remove('tm-drag-over-top');
                            }
                        });
                        item.addEventListener('dragleave', () => {
                            item.classList.remove('tm-drag-over-top', 'tm-drag-over-bottom');
                        });
                        item.addEventListener('drop', (e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            const targetId = item.dataset.id;
                            const isTop = item.classList.contains('tm-drag-over-top') || (e.clientY < item.getBoundingClientRect().top + item.getBoundingClientRect().height / 2);
                            item.classList.remove('tm-drag-over-top', 'tm-drag-over-bottom');
                            if (currentModalDragId && currentModalDragId !== targetId) {
                                tags = reorderTags(tags, currentModalDragId, targetId, isTop ? 'before' : 'after');
                                saveThemeTags(tags);
                                renderList();
                                softRefreshUI();
                                toastr.success(__xT("ljb915ahU7Cg12OWOey"));
                            }
                        });
                        item.addEventListener('dragend', () => {
                            dlg.querySelectorAll('.tm-item-dragging, .tm-drag-over-top, .tm-drag-over-bottom').forEach(el => {
                                el.classList.remove('tm-item-dragging', 'tm-drag-over-top', 'tm-drag-over-bottom');
                            });
                            currentModalDragId = null;
                        });
                    });
                    dlg.querySelectorAll('.tm-tree-node-header').forEach(header => {
                        header.addEventListener('dragstart', (e) => {
                            const id = header.dataset.id;
                            const tag = tags.find(t => t.id === id);
                            currentModalDragId = id;
                            currentModalDragParentId = tag ? (tag.parentId || null) : null;
                            header.classList.add('tm-item-dragging');
                            e.dataTransfer.effectAllowed = 'move';
                            e.dataTransfer.setData('text/plain', id);
                        });
                        header.addEventListener('dragover', (e) => {
                            if (!currentModalDragId || currentModalDragId === header.dataset.id)
                                return;
                            const id = header.dataset.id;
                            const tag = tags.find(t => t.id === id);
                            const tagParentId = tag ? (tag.parentId || null) : null;
                            if (tagParentId !== currentModalDragParentId)
                                return;
                            e.preventDefault();
                            e.dataTransfer.dropEffect = 'move';
                            const rect = header.getBoundingClientRect();
                            const isTop = e.clientY < rect.top + rect.height / 2;
                            if (isTop) {
                                header.classList.add('tm-drag-over-top');
                                header.classList.remove('tm-drag-over-bottom');
                            }
                            else {
                                header.classList.add('tm-drag-over-bottom');
                                header.classList.remove('tm-drag-over-top');
                            }
                        });
                        header.addEventListener('dragleave', () => {
                            header.classList.remove('tm-drag-over-top', 'tm-drag-over-bottom');
                        });
                        header.addEventListener('drop', (e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            const targetId = header.dataset.id;
                            const tag = tags.find(t => t.id === targetId);
                            const tagParentId = tag ? (tag.parentId || null) : null;
                            if (tagParentId !== currentModalDragParentId)
                                return;
                            const isTop = header.classList.contains('tm-drag-over-top') || (e.clientY < header.getBoundingClientRect().top + header.getBoundingClientRect().height / 2);
                            header.classList.remove('tm-drag-over-top', 'tm-drag-over-bottom');
                            if (currentModalDragId && currentModalDragId !== targetId) {
                                tags = reorderTags(tags, currentModalDragId, targetId, isTop ? 'before' : 'after');
                                saveThemeTags(tags);
                                renderList();
                                softRefreshUI();
                                toastr.success(__xT("ljb915ahU7Cg12OWOey"));
                            }
                        });
                        header.addEventListener('dragend', () => {
                            dlg.querySelectorAll('.tm-item-dragging, .tm-drag-over-top, .tm-drag-over-bottom').forEach(el => {
                                el.classList.remove('tm-item-dragging', 'tm-drag-over-top', 'tm-drag-over-bottom');
                            });
                            currentModalDragId = null;
                            currentModalDragParentId = null;
                        });
                    });
                    dlg.querySelectorAll('.tm-tag-drag-handle').forEach(handle => {
                        handle.addEventListener('touchstart', (e) => {
                            if (e.touches.length !== 1)
                                return;
                            const touch = e.touches[0];
                            const item = handle.closest('.tm-flat-tag-item') || handle.closest('.tm-tree-node-header');
                            if (!item)
                                return;
                            const isTree = item.classList.contains('tm-tree-node-header');
                            const sourceId = item.dataset.id;
                            const tag = tags.find(t => t.id === sourceId);
                            const sourceParentId = tag ? (tag.parentId || null) : null;
                            if (typeof navigator !== 'undefined' && navigator.vibrate) {
                                navigator.vibrate(25);
                            }
                            const rect = item.getBoundingClientRect();
                            const ghost = item.cloneNode(true);
                            ghost.classList.add('tm-touch-drag-ghost');
                            ghost.style.width = rect.width + 'px';
                            ghost.style.left = rect.left + 'px';
                            ghost.style.top = (rect.top - 6) + 'px';
                            document.body.appendChild(ghost);
                            item.classList.add('tm-item-dragging');
                            let currentOverTarget = null;
                            let currentDropPosition = null;
                            const onTouchMove = (moveEvt) => {
                                if (!moveEvt.touches || moveEvt.touches.length === 0)
                                    return;
                                if (moveEvt.cancelable)
                                    moveEvt.preventDefault();
                                const curTouch = moveEvt.touches[0];
                                ghost.style.left = (curTouch.clientX - rect.width / 2) + 'px';
                                ghost.style.top = (curTouch.clientY - 25) + 'px';
                                ghost.style.visibility = 'hidden';
                                const hit = document.elementFromPoint(curTouch.clientX, curTouch.clientY);
                                ghost.style.visibility = 'visible';
                                const targetEl = isTree
                                    ? (hit ? hit.closest('.tm-tree-node-header') : null)
                                    : (hit ? hit.closest('.tm-flat-tag-item') : null);
                                dlg.querySelectorAll('.tm-drag-over-top, .tm-drag-over-bottom').forEach(el => {
                                    el.classList.remove('tm-drag-over-top', 'tm-drag-over-bottom');
                                });
                                if (targetEl && targetEl.dataset.id !== sourceId) {
                                    if (isTree) {
                                        const targetTag = tags.find(t => t.id === targetEl.dataset.id);
                                        const targetParentId = targetTag ? (targetTag.parentId || null) : null;
                                        if (targetParentId !== sourceParentId) {
                                            currentOverTarget = null;
                                            currentDropPosition = null;
                                            return;
                                        }
                                    }
                                    const targetRect = targetEl.getBoundingClientRect();
                                    const isTop = curTouch.clientY < targetRect.top + targetRect.height / 2;
                                    if (isTop) {
                                        targetEl.classList.add('tm-drag-over-top');
                                        currentDropPosition = 'before';
                                    }
                                    else {
                                        targetEl.classList.add('tm-drag-over-bottom');
                                        currentDropPosition = 'after';
                                    }
                                    currentOverTarget = targetEl.dataset.id;
                                }
                                else {
                                    currentOverTarget = null;
                                    currentDropPosition = null;
                                }
                            };
                            const onTouchEnd = () => {
                                window.removeEventListener('touchmove', onTouchMove);
                                window.removeEventListener('touchend', onTouchEnd);
                                window.removeEventListener('touchcancel', onTouchEnd);
                                if (ghost && ghost.parentNode) {
                                    ghost.parentNode.removeChild(ghost);
                                }
                                item.classList.remove('tm-item-dragging');
                                dlg.querySelectorAll('.tm-drag-over-top, .tm-drag-over-bottom').forEach(el => {
                                    el.classList.remove('tm-drag-over-top', 'tm-drag-over-bottom');
                                });
                                if (currentOverTarget && currentOverTarget !== sourceId && currentDropPosition) {
                                    if (typeof navigator !== 'undefined' && navigator.vibrate) {
                                        navigator.vibrate([15, 20, 15]);
                                    }
                                    tags = reorderTags(tags, sourceId, currentOverTarget, currentDropPosition);
                                    saveThemeTags(tags);
                                    renderList();
                                    softRefreshUI();
                                    toastr.success(__xT("ljb915ahU7Cg12OWOey"));
                                }
                            };
                            window.addEventListener('touchmove', onTouchMove, { passive: false });
                            window.addEventListener('touchend', onTouchEnd);
                            window.addEventListener('touchcancel', onTouchEnd);
                        }, { passive: false });
                    });
                };
                const batchModeBtn = dlg.querySelector('#batch-delete-tags-mode-btn');
                if (batchModeBtn) {
                    batchModeBtn.addEventListener('click', () => {
                        isBatchDeleteMode = !isBatchDeleteMode;
                        if (!isBatchDeleteMode)
                            selectedTagIds.clear();
                        renderList();
                    });
                }
                const batchSelectAllBtn = dlg.querySelector('#tm-batch-tag-select-all');
                if (batchSelectAllBtn) {
                    batchSelectAllBtn.addEventListener('click', () => {
                        if (selectedTagIds.size === tags.length && tags.length > 0) {
                            selectedTagIds.clear();
                        }
                        else {
                            tags.forEach(t => selectedTagIds.add(t.id));
                        }
                        renderList();
                        updateBatchCount();
                    });
                }
                const batchInvertBtn = dlg.querySelector('#tm-batch-tag-invert-select');
                if (batchInvertBtn) {
                    batchInvertBtn.addEventListener('click', () => {
                        tags.forEach(t => {
                            if (selectedTagIds.has(t.id)) {
                                selectedTagIds.delete(t.id);
                            }
                            else {
                                selectedTagIds.add(t.id);
                            }
                        });
                        renderList();
                        updateBatchCount();
                    });
                }
                const batchRangeBtn = dlg.querySelector('#tm-batch-tag-range-select');
                if (batchRangeBtn) {
                    batchRangeBtn.addEventListener('click', () => {
                        isMobileRangeActive = !isMobileRangeActive;
                        mobileRangeStartIdx = -1;
                        if (isMobileRangeActive) {
                            batchRangeBtn.style.background = 'var(--SmartThemeQuoteColor, #007bff)';
                            batchRangeBtn.style.color = '#ffffff';
                            toastr.info(__xT("ncEcrTb8fHIHWjgR2CeP_fVVFMBe17bpUr0egujxOjvEVUy_QkPRIDHYfM53J2W-4SSkavySyQRAJRTmhBV_Twszg9s66b"));
                        }
                        else {
                            batchRangeBtn.style.background = '';
                            batchRangeBtn.style.color = '';
                            toastr.info(__xT("v6aThLcQKQ3M_-sNnKb1cT2U"));
                        }
                    });
                }
                const cancelBatchDeleteBtn = dlg.querySelector('#tm-cancel-batch-delete');
                if (cancelBatchDeleteBtn) {
                    cancelBatchDeleteBtn.addEventListener('click', () => {
                        isBatchDeleteMode = false;
                        selectedTagIds.clear();
                        renderList();
                    });
                }
                const batchMoveBtn = dlg.querySelector('#tm-batch-tag-move');
                if (batchMoveBtn) {
                    batchMoveBtn.addEventListener('click', () => {
                        if (selectedTagIds.size === 0)
                            return;
                        openMoveTagsModal(Array.from(selectedTagIds));
                    });
                }
                const confirmBatchDeleteBtn = dlg.querySelector('#tm-confirm-batch-delete');
                if (confirmBatchDeleteBtn) {
                    confirmBatchDeleteBtn.addEventListener('click', () => {
                        if (selectedTagIds.size === 0)
                            return;
                        if (confirm(`${__xT("Po0IrF1HHOr_B8hHU-GlwVZDDuWrOa")}${selectedTagIds.size}${__xT("r8V7SCjZOEGO5po_E1XPkSBoq8SIsH0i4ytfrmQyXMmWDHtChUQ8PvyOp1_")}`)) {
                            const removeSet = new Set(selectedTagIds);
                            tags.forEach(t => {
                                if (removeSet.has(t.parentId))
                                    t.parentId = null;
                            });
                            tags = tags.filter(t => !removeSet.has(t.id));
                            saveThemeTags(tags);
                            selectedTagIds.clear();
                            isBatchDeleteMode = false;
                            renderList();
                            softRefreshUI();
                            toastr.success(__xT("jzLAjRHtjKV0YuOJEqdem2eJs5xPZ_vVC0u"));
                        }
                    });
                }
                const chkSubtags = dlg.querySelector('#chk-enable-subtags');
                if (chkSubtags) {
                    chkSubtags.addEventListener('change', () => {
                        subtagsEnabled = chkSubtags.checked;
                        localStorage.setItem(ENABLE_SUBTAGS_KEY, subtagsEnabled ? 'true' : 'false');
                        const input = dlg.querySelector('#new-tag-name');
                        const addBtn = dlg.querySelector('#add-new-tag-btn');
                        if (input)
                            input.placeholder = subtagsEnabled ? __xT("iIR5BFRCVurgBftuJ-K6nm15ekP") : __xT("t6-47Iqvi6bQ5Ioco74wgW");
                        if (addBtn)
                            addBtn.innerHTML = subtagsEnabled ? __xT("N6_5N7iGbXZXwOaWWiyTueokGqxRMWzggSWo5hy2-MCOhe52SjiRMpTUoiUlVDXTV4TUhQIMxgdTkhDAXr8MtwanT9CRg--vR89T_dKc") : __xT("oUiO0KPQI2NL63nZdUqOd7MlaeQ3XUJkoQQR3J8midglzjUv_EM0EUg3SdrYqNLDa5lO1LDEEK5KuPXSDcQ4FMWhS2lV5JsNwWt");
                        renderList();
                        softRefreshUI();
                    });
                }
                dlg.querySelector('#add-new-tag-btn').addEventListener('click', () => {
                    const input = dlg.querySelector('#new-tag-name');
                    const name = input.value.trim();
                    if (!name)
                        return;
                    if (tags.some(t => t.name === name && !t.parentId)) {
                        toastr.warning(__xT("HD9Th81JXe00D5QNxS1"));
                        return;
                    }
                    tags.push({ id: Date.now().toString(), name: name, parentId: null, themes: [], keywords: [] });
                    saveThemeTags(tags);
                    input.value = '';
                    renderList();
                    softRefreshUI();
                });
                const applyMappingsBtn = dlg.querySelector('#apply-keyword-mappings-btn');
                if (applyMappingsBtn) {
                    applyMappingsBtn.addEventListener('click', () => {
                        const applied = applyKeywordMappings();
                        if (applied) {
                            toastr.success(__xT("2z9lIrtp9LQdYwfEzoRmmuOqgut-gW"));
                        }
                        else {
                            toastr.info(__xT("4X48GOtMqys3Ve8ZQcyNbCHmdbQCM4QR8xcb4uWb0dqJCh82"));
                        }
                    });
                }
                const modalAutoGroupBtn = dlg.querySelector('#modal-auto-group-btn');
                if (modalAutoGroupBtn) {
                    modalAutoGroupBtn.addEventListener('click', (e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        if (typeof popup.complete === 'function')
                            popup.complete(1);
                        else
                            popup.close?.();
                        setTimeout(() => {
                            try {
                                openAutoGroupWizard();
                            }
                            catch (err) {
                                console.error(__xT("001_OCILPEG6X9J5CFda7lwsAO2ZuIL5T4jKB8YxcIkORjVMg2-wJAP1oPBC5J4sY_Dy-Ch_"), err);
                            }
                        }, 200);
                    });
                }
                renderList();
            }
        });
    }
    async function openTagAssignmentPopup(themeNames) {
        const singleMode = typeof themeNames === 'string';
        const themesToAssign = singleMode ? [themeNames] : themeNames;
        let tags = loadThemeTags();
        if (tags.length === 0) {
            toastr.info(__xT("KRPt-vBh1KOUn0GHG8XETyB2cXmTilvyCgFBMkQwNGljc3rVm4MKgM8a"));
            return;
        }
        const subtagsEnabled = isSubtagsEnabled();
        let popupHtml = __xT("CZD9-zsUSLjeWefxvinQm9B9aMFWFRpdqJZMNTVupBMqo0LJ4JLNbxsaadVE6Om1RjkjUull99xRKxyvX7n2t6qc50uSe3VqED1zGj7eF6OSbL-wn_o_PHY9dNYufBbDpjXpqhiTIEQSxv0TiSUSdOulHxTYiY4FXiyzCWqT67nKxGZ4iF2zKSJC7jelQ_zp8eiXR1-TI5ogPOGSZrD9vlYrAqcr6193QDdEXi88rMhdGvRc85ihO2MNq6JdVbkRIIw9hoP7Ml2UKRrrFJgUvvvsK3ENbz0vStEZz14YzG1EWDOURAE5DfmyFKayq4lhFlfxySonsvd077_vHEWz8uKNVjiWZvnfUJkCP4WghjIYTU7q4mYUlEyz00qXWuHYoiY5wmgHYmUGLTrutKJGrwRwHFZAJp9CCKI4vzYwULwkx5fZz5EiEh2FYKEqqbHCqQtYmNVoVThmqny42-_WRCAHR7O6Rmpk9V2mOUKtefSkoRAW8b-YikWr3obSBDCb4fqMn22Ip_NhYOxHMDP2opDQWQ8x7hQgfQziXyhW96q74QkgOlaREV1Ixs9zhvQcpOqllNwuiEaKgrUHqfiCkmQ-teHJj5c9hybs5NVVLyYnQYYT20aKOc3EbQpX4IvD1F0HA2vbJjTUwIM4ePYK29zdODDDZNIzkQCrf356AB3CW0qnKx5iXpDoYHfJEQLuvHZbwy1QevQns8C3pEm4gbV-2aE78hnOTnhN1GUyWxGV4iWN7ivD6y8ANsncf-GzI9eLSLltxRUWkNfF2O56EKBBqwReQruA32Vw1rg5W9v4sza2ILGeJJcVm5r3MebFKk6_yX-Mf-tp5lIQ6dqXjF9MsxBox1KFi5ILpfGj1k5HWxsvEHfRJwsZL2VF4rNT1MdJunLjDXQMODRdapUfM94RWLOzK-wxpUIhK1Xptmb");
        if (!subtagsEnabled) {
            tags.forEach(t => {
                const isChecked = singleMode ? (t.themes && t.themes.includes(themeNames)) : false;
                popupHtml += `
                    <label style="display:flex; align-items:center; gap:8px; padding:4px; cursor:pointer;">
                        <input type="checkbox" class="tag-assign-cb" data-id="${t.id}" ${isChecked ? 'checked' : ''}>
                        ${escapeHtml(t.name)}
                    </label>
                `;
            });
        }
        else {
            const renderAssignTreeHtml = (nodeTag, depth) => {
                const childTags = tags.filter(t => t.parentId === nodeTag.id);
                const isChecked = singleMode ? (nodeTag.themes && nodeTag.themes.includes(themeNames)) : false;
                let html = `
                    <div style="margin-left:${depth > 0 ? 14 : 0}px; margin-bottom:4px; ${depth === 0 ? 'border:1px solid rgba(255,255,255,0.08); border-radius:6px; padding:6px; background:rgba(255,255,255,0.02);' : ''}">
                        <label style="display:flex; align-items:center; gap:6px; font-size:${depth === 0 ? '12px' : '11px'}; font-weight:${depth === 0 ? 'bold' : 'normal'}; cursor:pointer;">
                            <input type="checkbox" class="tag-assign-cb" data-id="${nodeTag.id}" ${isChecked ? 'checked' : ''}>
                            <i class="${depth === 0 ? 'fa-solid fa-folder-open' : 'fa-solid fa-tag'}" style="${depth === 0 ? 'color:var(--SmartThemeQuoteColor, #4a90e2);' : 'opacity:0.7;'} font-size:11px;"></i>
                            ${escapeHtml(nodeTag.name)}
                        </label>
                `;
                if (childTags.length > 0) {
                    html += `<div style="display:flex; flex-direction:column; gap:4px; margin-left:18px; margin-top:4px; padding-left:6px; border-left:2px solid rgba(255,255,255,0.1);">`;
                    childTags.forEach(cTag => {
                        html += renderAssignTreeHtml(cTag, depth + 1);
                    });
                    html += `</div>`;
                }
                html += `</div>`;
                return html;
            };
            const rootTags = tags.filter(t => !t.parentId || !tags.some(p => p.id === t.parentId));
            rootTags.forEach(rTag => {
                popupHtml += renderAssignTreeHtml(rTag, 0);
            });
        }
        popupHtml += `</div></div>`;
        await callGenericPopup(popupHtml, 2, null, {
            title: singleMode ? `${__xT("CLnLbthC9N2ywtx2")}${themeNames.replace(/\[.*?\]/g, '').trim()}` : `${__xT("FFmHxDMUoCkFJ14TP34dgW")}${themesToAssign.length}${__xT("lL8n4TdaJU9qLb")}`,
            okButton: __xT("CdAzWW"),
            onOpen: (popup) => {
                const dlg = popup.dlg;
                if (dlg) {
                    dlg.classList.add('tm-tag-assign-dialog');
                    dlg.style.maxHeight = '80vh';
                    dlg.style.height = 'auto';
                    const body = dlg.querySelector('.popup-body');
                    if (body) {
                        body.style.maxHeight = 'calc(80vh - 16px)';
                        body.style.height = 'auto';
                        body.style.minHeight = '0';
                        body.style.flex = '0 1 auto';
                    }
                    const content = dlg.querySelector('.popup-content');
                    if (content) {
                        content.style.maxHeight = 'calc(80vh - 80px)';
                        content.style.display = 'flex';
                        content.style.flexDirection = 'column';
                        content.style.overflow = 'hidden';
                        content.style.minHeight = '0';
                        content.style.flex = '0 1 auto';
                    }
                }
                popup.dlg.querySelector('.popup-button-ok').addEventListener('click', () => {
                    const checkboxes = popup.dlg.querySelectorAll('.tag-assign-cb');
                    const tagsById = new Map(tags.map(t => [t.id, t]));
                    checkboxes.forEach(cb => {
                        const tagId = cb.dataset.id;
                        const tag = tagsById.get(tagId);
                        if (!tag)
                            return;
                        if (!tag.themes)
                            tag.themes = [];
                        if (cb.checked) {
                            themesToAssign.forEach(th => {
                                if (!tag.themes.includes(th))
                                    tag.themes.push(th);
                            });
                        }
                        else {
                            if (singleMode) {
                                const idx = tag.themes.indexOf(themeNames);
                                if (idx > -1)
                                    tag.themes.splice(idx, 1);
                            }
                        }
                    });
                    saveThemeTags(tags);
                    toastr.success(__xT("pnZQc9NBcwT0DAlu_St"));
                    if (!singleMode && getIsBatchEditMode()) {
                        resetBatchSelection();
                    }
                    softRefreshUI(themesToAssign);
                });
            }
        });
    }
    async function openTagRemovalPopup(themeNames) {
        const themesToAssign = themeNames;
        let tags = loadThemeTags();
        if (tags.length === 0) {
            toastr.info(__xT("V3WZyDySbN1L5ul04e-iVr3L_9SFwBTxgRc8kWks"));
            return;
        }
        const subtagsEnabled = isSubtagsEnabled();
        let popupHtml = __xT("COVrZclG64BEC7hiXUVSMyRMiDAYydM6FNuwAu0ghsm0ca3Qk1og5XjJSKMSw0FyM9quovt20E3Tg71dOZq-fPWDNPkpeAuFummKFrnqUGPdYR-MFVFTzFhDzPsZt-TRgLAtu2HCtYVi0jWly6OrnwNM8QpyeJICjay__4NuOda53wK-RA6GLQKyQ9oC4fIxAqUVlOMepX3f95ZKNpy3sNAq2tCbBIl_RMfZ88vwcn52MmXB6hc4fGGaEvxigYugy9BoXr-83yfIoHgKnAXTw9zolJaebXUAJBH5zwe5JOZIw9WdLimCCdB89mblk8nnjxQVwLAuiavY2tTiqo-FL_7q3Hmm0b2vUgUNyYdvnSkwShIHUUaEd1aB9gbDeF1L4Y6KxiMZKIN_l7m4vLtTj1PaUXVBMnQng9bMZeEdRUwSTzHmxiSNXTKqX8Hs9EwkXYjCwqYyRhTRgRazUyrUiIan4DL1va1s_P9n_-GJtFDzCBK99SWC1eDqx4HU4duROUvq4FPvQFD4pNS5OmxEtnD2m9BoEOKItr6VsG8NFsZVt4X-XDhHCPlAaQQJQpzIB38_OuZ3jJogGBCnp0Wcl5J2pknA5QH3QkrV9GesFYX1vt1NI7zBBNXhnRynoVeJvIoLqhh7W6bc13PHo6sraAoBrbum2QumSytufDZUXu7lSJaX7JQUaX0ZxgP3c6AEAwfZtLsjyeBFOp6qvfpjxOIsk-xldEInM9wds09P7TUXE6BI6t_vjw5dRwWYLe5ZbVr522DwvcsL8Nj4IBKSU9DLeJbVyTwC0YIaD10tqNjcEvUAO-ezpvJOkAPgY4D2t5nobbr5uSDblnEpoebxQPpVrY6jpyrYdcXkg9DfZ9G0i8iQbaa7alfNpVMezsnKfWtvZLrxH713C3Ep5zsHlgWuVI3fGaYka_AHt3VAeQ7oQy8bPcBVuYSaS_UzbA7WjB29La");
        if (!subtagsEnabled) {
            tags.forEach(t => {
                popupHtml += `
                    <label style="display:flex; align-items:center; gap:8px; padding:4px; cursor:pointer;">
                        <input type="checkbox" class="tag-remove-cb" data-id="${t.id}">
                        ${escapeHtml(t.name)}
                    </label>
                `;
            });
        }
        else {
            const renderRemoveTreeHtml = (nodeTag, depth) => {
                const childTags = tags.filter(t => t.parentId === nodeTag.id);
                let html = `
                    <div style="margin-left:${depth > 0 ? 14 : 0}px; margin-bottom:4px; ${depth === 0 ? 'border:1px solid rgba(255,255,255,0.08); border-radius:6px; padding:6px; background:rgba(255,255,255,0.02);' : ''}">
                        <label style="display:flex; align-items:center; gap:6px; font-size:${depth === 0 ? '12px' : '11px'}; font-weight:${depth === 0 ? 'bold' : 'normal'}; cursor:pointer;">
                            <input type="checkbox" class="tag-remove-cb" data-id="${nodeTag.id}">
                            <i class="${depth === 0 ? 'fa-solid fa-folder-open' : 'fa-solid fa-tag'}" style="${depth === 0 ? 'color:var(--SmartThemeQuoteColor, #4a90e2);' : 'opacity:0.7;'} font-size:11px;"></i>
                            ${escapeHtml(nodeTag.name)}
                        </label>
                `;
                if (childTags.length > 0) {
                    html += `<div style="display:flex; flex-direction:column; gap:4px; margin-left:18px; margin-top:4px; padding-left:6px; border-left:2px solid rgba(255,255,255,0.1);">`;
                    childTags.forEach(cTag => {
                        html += renderRemoveTreeHtml(cTag, depth + 1);
                    });
                    html += `</div>`;
                }
                html += `</div>`;
                return html;
            };
            const rootTags = tags.filter(t => !t.parentId || !tags.some(p => p.id === t.parentId));
            rootTags.forEach(rTag => {
                popupHtml += renderRemoveTreeHtml(rTag, 0);
            });
        }
        popupHtml += `</div></div>`;
        await callGenericPopup(popupHtml, 2, null, {
            title: `${__xT("FFmHxLLOIsKFJ14TP34dgW")}${themesToAssign.length}${__xT("lL8n4TdaJU9qLb")}`,
            okButton: __xT("j1UZib"),
            cancelButton: __xT("g6NIXp"),
            onOpen: (popup) => {
                const dlg = popup.dlg;
                if (dlg) {
                    dlg.classList.add('tm-tag-assign-dialog');
                    dlg.style.maxHeight = '80vh';
                    dlg.style.height = 'auto';
                    const body = dlg.querySelector('.popup-body');
                    if (body) {
                        body.style.maxHeight = 'calc(80vh - 16px)';
                        body.style.height = 'auto';
                        body.style.minHeight = '0';
                        body.style.flex = '0 1 auto';
                    }
                    const content = dlg.querySelector('.popup-content');
                    if (content) {
                        content.style.maxHeight = 'calc(80vh - 80px)';
                        content.style.display = 'flex';
                        content.style.flexDirection = 'column';
                        content.style.overflow = 'hidden';
                        content.style.minHeight = '0';
                        content.style.flex = '0 1 auto';
                    }
                }
                popup.dlg.querySelector('.popup-button-ok').addEventListener('click', () => {
                    const checkboxes = popup.dlg.querySelectorAll('.tag-remove-cb');
                    let removedAnything = false;
                    checkboxes.forEach(cb => {
                        if (cb.checked) {
                            const tagId = cb.dataset.id;
                            const tag = tags.find(t => t.id === tagId);
                            if (tag && tag.themes) {
                                themesToAssign.forEach(th => {
                                    const idx = tag.themes.indexOf(th);
                                    if (idx > -1) {
                                        tag.themes.splice(idx, 1);
                                        removedAnything = true;
                                    }
                                });
                            }
                        }
                    });
                    if (removedAnything) {
                        saveThemeTags(tags);
                        toastr.success(__xT("ljbeJECBuVy8J7DAlDt"));
                    }
                    if (getIsBatchEditMode()) {
                        resetBatchSelection();
                    }
                    softRefreshUI();
                });
            }
        });
    }
    return {
        openTagKeywordsModal,
        openManageTagsPopup,
        openTagAssignmentPopup,
        openTagRemovalPopup
    };
}
