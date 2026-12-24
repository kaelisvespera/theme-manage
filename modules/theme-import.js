import { T as __xT } from "./textTable.js?v=2.8.16";
let jszipPromise = null;
export function readZipText(entry, maxBytes) {
    return new Promise((resolve, reject) => {
        const stream = entry.internalStream('uint8array');
        const decoder = new TextDecoder();
        let size = 0, text = '';
        stream.on('data', chunk => {
            size += chunk.length;
            if (size > maxBytes) {
                stream.pause();
                reject(new Error(__xT("HYvq1qJP7WAFhobwDmyawxTJtLRJyAqw")));
                return;
            }
            text += decoder.decode(chunk, { stream: true });
        }).on('error', reject).on('end', () => resolve({ size, text: text + decoder.decode() })).resume();
    });
}
export async function getJSZip() {
    if (typeof window !== 'undefined' && window.JSZip) {
        return window.JSZip;
    }
    if (jszipPromise)
        return jszipPromise;
    jszipPromise = (async () => {
        if (typeof window !== 'undefined' && window.JSZip) {
            return window.JSZip;
        }
        try {
            const mod = await import("/lib/jszip.min.js");
            if (typeof window !== 'undefined' && window.JSZip)
                return window.JSZip;
            if (mod && mod.default)
                return mod.default;
        }
        catch (_) { }
        try {
            const mod = await import("../../../lib/jszip.min.js");
            if (typeof window !== 'undefined' && window.JSZip)
                return window.JSZip;
            if (mod && mod.default)
                return mod.default;
        }
        catch (_) { }
        if (typeof document !== 'undefined' && document.head) {
            await new Promise((resolve, reject) => {
                const script = document.createElement('script');
                script.src = '/lib/jszip.min.js';
                script.onload = () => resolve();
                script.onerror = () => {
                    const fallbackScript = document.createElement('script');
                    fallbackScript.src = 'lib/jszip.min.js';
                    fallbackScript.onload = () => resolve();
                    fallbackScript.onerror = (err) => reject(new Error(__xT("c5LIoQBECSM2F0mtamu1yfKZ6K6eGuNoRkyJ8BudR-GYmbAfVlZvLfHC1PGx3kvSS_v34B-uKHt")));
                    document.head.appendChild(fallbackScript);
                };
                document.head.appendChild(script);
            });
            if (typeof window !== 'undefined' && window.JSZip)
                return window.JSZip;
        }
        throw new Error(__xT("ZxqgIRv4O-St9r5OLVPYmmwWaxWcJOo8WoBwHpU8lZGioM1YrHmdrqNeuJVsorApOGT2Hk6ue-7VTxfuwt6ZNRFNXbb2vX-GivvcFpnrKacQkJZS3Gsl6z1LhdNSKEpy8FzYup"));
    })();
    return jszipPromise;
}
export function isZipFile(file) {
    if (!file || !file.name)
        return false;
    const name = file.name.toLowerCase();
    return name.endsWith('.zip') ||
        (file.type && (file.type === 'application/zip' ||
            file.type === 'application/x-zip-compressed' ||
            file.type === 'application/x-zip'));
}
export function initThemeImport(config) {
    const { loadThemeTags, saveThemeTags, isSubtagsEnabled, getActiveTagFilters = () => new Set(), escapeHtml, callGenericPopup, toastr, fileInput, showLoader, hideLoader, importThemes, openCustomImportModal = () => { } } = config;
    async function showImportTagSelectionPopup(validFiles, invalidFiles) {
        const tags = loadThemeTags();
        const subtagsEnabled = isSubtagsEnabled();
        const activeTagFilters = getActiveTagFilters();
        const sourceZips = [...new Set(validFiles.map(f => f.sourceZip).filter(Boolean))];
        const detectedFolders = [...new Set(validFiles.map(f => f.zipFolderName).filter(Boolean))];
        const isFromZip = sourceZips.length > 0;
        const singleZipCleanName = (sourceZips.length === 1) ? sourceZips[0].replace(/\.zip$/i, '').trim() : null;
        const currentActiveTagId = (activeTagFilters && activeTagFilters.size === 1)
            ? Array.from(activeTagFilters)[0]
            : null;
        let optionsHtml = __xT("IKk87i7mysWTg40P_3uddiAo8qz04ExTZkQTz6qRrd_g2O9QCCENhiWVoP41Y-DNg9c7Gy_3nMo5Lx5c1C66L1mzMKz3BEN2TEIf33aWtwyuYP3E");
        optionsHtml += __xT("3oHSKBORjOAYt8QtB3SJeYUXUlXClBq1hB7GuPS2nRd_suU3V-t_MDIGuDStWEUq3L75aWbTmZXIxvYsPCl0imd7SXw3emVOUyjAwAwarJ6GABwXIJW10D-54gm");
        if (!subtagsEnabled) {
            tags.forEach(t => {
                const isSelected = (currentActiveTagId && t.id === currentActiveTagId);
                optionsHtml += `<option value="${escapeHtml(t.id)}" ${isSelected ? 'selected' : ''}${__xT("rG8bR3EOHquuLb")}${escapeHtml(t.name)}${isSelected ? __xT("Iamddcuacj9-1MYixfp") : ''}</option>`;
            });
        }
        else {
            const rootTags = tags.filter(t => !t.parentId || !tags.some(p => p.id === t.parentId));
            const renderOptionTree = (nodeTag, depth) => {
                const isSelected = (currentActiveTagId && nodeTag.id === currentActiveTagId);
                const indent = '&nbsp;&nbsp;&nbsp;&nbsp;'.repeat(depth);
                const icon = depth === 0 ? __xT("xiB3KXKc") : __xT("do2kRkmu3HkEMux2");
                let h = `<option value="${escapeHtml(nodeTag.id)}" ${isSelected ? 'selected' : ''}>${indent}${icon}${escapeHtml(nodeTag.name)}${isSelected ? __xT("Iamddcuacj9-1MYixfp") : ''}</option>`;
                const children = tags.filter(t => t.parentId === nodeTag.id);
                children.forEach(c => {
                    h += renderOptionTree(c, depth + 1);
                });
                return h;
            };
            rootTags.forEach(rTag => {
                optionsHtml += renderOptionTree(rTag, 0);
            });
        }
        let parentOptionsHtml = __xT("iqDIL8Jq85itaL7H5FFm1wUa2Y6ZYXW-m6TclKEPSDSygyS4QgiEnYqPIGvHffIsafUik78fTWs-1l57vnTmpvDYWapSCOW6oUot8qFgxAbrwW");
        if (subtagsEnabled && tags.length > 0) {
            const rootTags = tags.filter(t => !t.parentId || !tags.some(p => p.id === t.parentId));
            const renderParentOptionTree = (nodeTag, depth) => {
                const indent = '&nbsp;&nbsp;&nbsp;&nbsp;'.repeat(depth);
                const icon = depth === 0 ? __xT("xiB3KXKc") : __xT("do2kRkmu3HkEMux2");
                let h = `<option value="${escapeHtml(nodeTag.id)}">${indent}${icon}${__xT("xxAsNdoL")}${escapeHtml(nodeTag.name)}${__xT("IQFao29vZKa")}${depth + 2}${__xT("WoBCSOMqcl1O41Cj2CngW4fQQ_GWdjHtUEb")}`;
                const children = tags.filter(t => t.parentId === nodeTag.id);
                children.forEach(c => {
                    h += renderParentOptionTree(c, depth + 1);
                });
                return h;
            };
            rootTags.forEach(rTag => {
                parentOptionsHtml += renderParentOptionTree(rTag, 0);
            });
        }
        let multitagHtml = '';
        if (tags.length > 0) {
            if (!subtagsEnabled) {
                tags.forEach(t => {
                    const isChecked = (currentActiveTagId && t.id === currentActiveTagId);
                    multitagHtml += `
                        <label style="display:flex; align-items:center; gap:6px; padding:3px 4px; font-size:12px; cursor:pointer;">
                            <input type="checkbox" class="tm-imp-multitag-cb" value="${escapeHtml(t.id)}" ${isChecked ? 'checked' : ''}${__xT("E4UzN_HFfl1KjERDBdoIF21bFvEpW-zUerCew_zorVLkGwMT-dA8SUQCU3C2zvA77n760AWCM27cPvekNO5p8f9l_mXMCxNtra3NRp7ShH9")}${escapeHtml(t.name)}</span>
                        </label>
                    `;
                });
            }
            else {
                const rootTags = tags.filter(t => !t.parentId || !tags.some(p => p.id === t.parentId));
                const renderTreeMulti = (nodeTag, depth) => {
                    const isChecked = (currentActiveTagId && nodeTag.id === currentActiveTagId);
                    let h = `
                        <div style="margin-left:${depth > 0 ? 12 : 0}px; margin-bottom:3px;">
                            <label style="display:flex; align-items:center; gap:6px; font-size:${depth === 0 ? '12px' : '11px'}; font-weight:${depth === 0 ? 'bold' : 'normal'}; cursor:pointer;">
                                <input type="checkbox" class="tm-imp-multitag-cb" value="${escapeHtml(nodeTag.id)}" ${isChecked ? 'checked' : ''}>
                                <i class="${depth === 0 ? 'fa-solid fa-folder-open' : 'fa-solid fa-tag'}" style="${depth === 0 ? 'color:var(--SmartThemeQuoteColor, #4a90e2);' : 'opacity:0.7;'} font-size:11px;"></i>
                                <span>${escapeHtml(nodeTag.name)}</span>
                            </label>
                    `;
                    const children = tags.filter(t => t.parentId === nodeTag.id);
                    if (children.length > 0) {
                        h += `<div style="display:flex; flex-direction:column; gap:3px; margin-left:14px; padding-left:4px; border-left:1px solid rgba(255,255,255,0.1);">`;
                        children.forEach(c => {
                            h += renderTreeMulti(c, depth + 1);
                        });
                        h += `</div>`;
                    }
                    h += `</div>`;
                    return h;
                };
                rootTags.forEach(r => {
                    multitagHtml += renderTreeMulti(r, 0);
                });
            }
        }
        else {
            multitagHtml = __xT("_Q1fRJd0eM4zmTbpVDnpmVaJzPTPYXZSNiZEmrrIbclm2k4SOwpgPWo3Tkjoj8pzTaejIxLH_rgRxlcS4Y18ReNi0751bhdClHC45pE8Xm_NGzyulQoUbfaXaiJMLGKT0DuqXhJbOSobJD2VBxypsbEImyXb7P7anzgQ033T1WlHC9PAtcExv-KYP2GlIDJHTmHcb4b3BMYOirfR");
        }
        const popupHtml = `${__xT("kcrifLQ6IVeVhureqQy9yawHdAyUDZHSkf4wFdecEX0B6yjt-T1ec87UesY2dhYrS3lf8MkzwsW2gtXoDBUu5xpDZhKoYhB7fpLAfXg2rovmDwj2U6g53ltgt-4B5u4kUdRKBiOdq0wf-vYMmrW6ddN7Ym1c0cFqF6q8nNEJ9FrQOIQqQLt_fYOo2MuT4kvAOonIMxV1hNAPjzjpk3ZDz54fmpx-bzDMWwb8qoZsQUc9PdgIjCkeFD5AaU2iqgGX7WSXwjoJReCPfuMFeprzRI315gF2LiagOf_6R-JI3-CxzYe7rQhrm6j8gUm71tGygjSQvs5DiWalJt26oaT6s9XNTZArXW8yWrmvJnJU1aRzH7f5k_W1e0WV5xKLieKjaP_cI65lJwetuBlUKjbCzDOVDmPUooZrWml4KmUM0XWQXdJaVE2OBa3V1Z_mF15xcBldQZcqQDwtDx_kEIPpxVK0Hf1uZBJNolP05pZP4crg44wlzxu87XJWThXgGDQF_DCtF-s96skdpbvN2SIZxBxavt2rRONz0AOlm4mBN1_7a1GfbErnRHXsAAYBlWqq_AMUmfnHvZwuwf4wreX5cOt9crVtDvRp2ZzsAmukOLabaNtkYHGJpk8lZtcRg66jlrMTsPO0HinwHpf0cU8HM1LWQyFqRNXmPMlkW2bN3tu-KPgHf7y2oJl2YHyUIRLm3SOuxrAWHQut2BAKDXtT8f08f2iKM76EqXQj_ZSiSBHNWA6UQNvUKBGl4cTxrhmYCUFKuj2oEQTnoPLplijjEwthTtEuJirGaenmzNL6SLvBzvOsnYCD0pQa7U-jVm3CpIkBI6RqAlhlfuEvGAna-qyPn4phBU9GKTz-RTvc8mfj4t6wQeTysuGHwQ81wrepxbiZdGq4_GY-MjEERVzZsEYym7CQjy8xQpZ3pKaZrbikWbvx5rShxUwdxcUX7TCuSTThebGg_NGjddJGOgg2OTcrR6uB44XA7bqwp5g11bZQU_6CfLz-iHboTgmYfwsy7AUTEa_WwYee70anSKHoEgAbdkldcDcfX6sLjl_gvNmOKqxSUanhUSLTT8IyWVpEsg3uOzqQHpfeD-7NeJfXUPGnHyVJ2JjgJXn7KWn4rs65_2YpybdP1m2HFI35GGISAGKGHImtojxsCEHWKOEnBWKTel6ptRJQ2keo72CInaffdJ83QB1Kgw80WG_NLjwUCnYSWpVpYygyfH9LCisicXWQl9yl63yh2ui7nYiLUwTZfG9jPucyxwXUCv3fo7thp-A9YHF8QsLOJs3rj3a4hRhqfLWwnKdPZmhIZbqvc4Wh3LgpVYUSm24-qj9rGdYPueT-DBe3bXhsqbjffkhtCwZ1mijWoTyYLni9ov9uJqKBHzkHD6FaVHP7xRfLYvi73aiHMAo7iMmtXagHgV7FdP0SKWeRJd-cJc72xqMsP-xWT8lWsNZouGn0IPbvbgQoPl5GSvsoiThAt8DbVJrXSlDdKEr-plbGTpOoFUBI1XrMdYJdaUXABefHLSXkraMbcVu-voImY4oinA9eIS7jX5QZi8dYeI7WXFcs84FUVdYmrbujGihauUso-ctQ0Q9zRnE-xlhihjADBbToNTm0xDBY3EDBPliQFfBVPExZHjI3hJ05qwPot6eU4gbOpBPCRrAnZeofBRtBHwmO5ZPPoialYEVrWldsHNnUrDmiqXhSVYbOuKZefwWDK_DjFM6_OIs2a3riZoybunJ0Kuve5nOmgwa6s7A9IU3D3RU1Yjlaa-QymNel_2AShemQRT74-k7mLhbbWvP3c7ahx0a-ZU9RetOFDjBQrU7PzDU1qXS_uOzdmeDqmfcrIUXqLm-0mQBdGEzsKXVYluSvrUxtTIs4qvnr_HjYfvwFiOZx543saYOmwTNpMs_BLO2oHW")}${isFromZip ? 'fa-solid fa-file-zipper' : 'fa-solid fa-file-arrow-up'}" style="color:${isFromZip ? '#e5a93c' : 'var(--SmartThemeQuoteColor, #4a90e2)'};"></i>
                            ${isFromZip ? __xT("oUcIFfKBetc07YJCQ6hH2pr4SfxWl_0b") : __xT("GXo4TLE5I6ZVfhh06Hb2NW")}${__xT("qIccgBVe0CPO8T5F7I8KJ9rvnKu6K2KpMRsZcOv_vYWnPvFNyeCsDjKuAzTNf-JcP-h51tHq8VuxP2ci9PlurYge0NXVDVyQzXFz7PVvsW5NkHg3GbzudAusAW7f2ezCkRznADm95lEvuyzaDC-jWQvRoqhcLMRlIkRvDXG8yncCXj0Y7851CmBGE2gliOGzcB1rU3bIzDfDxM4PnB88ozulUkwrFu8-tjtbap_P0pn7f57VgTlFHBjcr7jzwTmQ3ezo8nSMooZBb3E6zj531ht2_3-WllsbG9R7mTk38bFvpRcYc5ebe7CxoZIuJ7hfcw0pyXiLKjvnoc1NNJJSrrqHqF8haBRLofh2x7ibE8CoC1q5EjPEo0Ooe41qZnDrds3t90GbkNUrC-_Ci_EPpiHHitM-CCQuT-NZt3Rox18Q9wCsEBP_3CSBSrkSdVuUSU_bZltymEtILEopnlPwIk82PxDUJoOG5mYlK1idPxTvTFHfF8ZLV4EFSERHKU7Yt5O5fb2i-wk-ny6tADPtNJifNyK1M92IoveqTBWPHtemwSu3w-oq2qMYwf1MrxAB8pRP_lxzWz3j5272PFvhkpRVxWROQGATdw_rO-lQ9tqytKf2Q0cmSr8trVZ5hVGl9I0B37ALdeb73Hwfn-fHphnnT_e0FxG0yWetWd7daGAHIGBRy1oE3lTBKtvqN_AiCN4JRA0wmX7jlLWfvNQmLiNxCNtIBdPlM_iT_60gCIHuUbWrPmB5YdRfYvpecn7FvqHyOEO0HSWxsb")}${validFiles.length}${__xT("mjNUN_irlZ_QwwzgQh1KnF5FlJtLL5EHkgjt9wqNB4RCH0umibdQUkiXzjHlN9r02psOn_oUQ-QuvBcC84CJmhdO-eGaGcwQYLUNlGvKsGYyd8blvjZ-b8Gm0-rJF8vcq8avI9TXU0sLq7HI26-qm3gxmyMiE_QN0B2lu37NHc4QxenAeFTHDad8Hr9angvNFMAq_TRcSAw7tLzitpzg6gPUpgQ8vkfamtgDKzhz1EYBYm7d-f57GlFKUfXyEk2p0AomtIUNyiQg-CetWip-8yAe52KerdpNED4sODLcZtle2VUwGDQ5qwF-GaRmEHUqc2iL6h0K728zeUMNxF518-Cjx62_YNl5Z1cU8B0SMikdVV0_c5cb2EgjWFTm41LeuGxcMrKysX0dZRa5AW8DMxOkVi-EHk7rJPhLVciZ6cqWSxUhAwudB40xrySF2Pj0YG_sb2v6L9p2i00iVPuvlKWr_pnd687tpacGCzLDYW1XWH2IP4NaTHxE_ZL_RBSdWpHbAVxw7EEQckH9O1jEgFBNrIvh-WV3n1eTjNgYgzjeRAFfMKZv5ifKdBvXmSzNGPfCWE6RUOkjUtpxojvAjScatM7648d0urJEMRRL6OCXU-4QfG66d-DIQ5hGJL1rzQsfz2QkVW0I72s3UGGSIMMmvIdgioof7__hYjV2Wnb775hZebpMBy6qEVea_-PWWkR7lCJ8SH39wsCTQ16bkkqLdqWJYMjMBMs7kO5RieVt_h9FXvMJUL4-KgAmmlXRT8GBsuKNy69TxdWz2HaNVyFhtvY0CC0C_Sdrsky3jNOAeGBkeAkWE6f081S4oP3unxplewR3KmmEQ5EhGrQfScTquIYDTsiDgjc9_pdvuZTJHgWsbxrUfs-W0YHPIuX7J-5rjZWMYc1PxeuwIXRqaO_MzN4qicGY8nlw4F2k7-yeUdZqVlg8L15UeiR2ZNesEDJowk1FWXhbZx66Yo_haLj91jrFLyxKtCdQcvS97y9tK5J4ZJNPJCk_TiaxSzrDncQb10g_s6YByROxdJqG-Bvou90qiJgn6I888rzVjHNhhOzqfLoA8gRfcshMu-0eou4nlE8Fp6CfbUv1msIW1vfz5wT_j1C7Ofi5FR6quVJIFsC0_BqGu0msET7tJNN-7Ws3P-jefpbDPRIbHibNfXPYcrZLjmXPPA5cc5Zgz51uJHSeZ7PsZ5nztfCfaK-_g9foMxgf5QN-PVe784E4cdHFw6Vwy7p0sVygpJq9HNXFl-K5FRncKb")}${isFromZip ? `${__xT("h_TrwI22Ez6OZM9BzP1SOG0OmQ_L0Fe0vEXHEjD6HSc5I0qfg8in1JlMISbykFF7fRaCONKXTCSor33SOC1pfPVerviADRpDtWQs-tMTXObyulgK8y2iwnNoJusAlcVwOiupwG4r8Ldgub_JzKYygHEiowWRJiJK1wnrYHZDpQ7WtwFxnfgcC6sm3eBsIs4pJxy9i16l7ZDUJdWj7JS3o4fVewj_x_7HmY5T4WNtk094Hqeadx6jLG7mEngGCH18f1LyKLO_1YgX3Zs8iqjVtuO-Lav1OEXohVHISkm6xt8YYgfW5ynxfSO6zHAQ7R2a0HAuf0aLWz7nqJLbplFh9bw-n0FPqJHGn5p0mZn3i47OM5luGlPJfYP1NqMa1QcMmVGrDtbI35UP_3flIhTga9Digs-y9R5T3vVpghrDsxa5ZMZ9C0nyTvqhq2DouW3NPP59UrtWOWeiOKWkyLQIPM387yZsmVbt7cPvuB7jlKZcbWEKuRAVWT9vswpaa3PlDdi3UrcEcYVny4w1GVS7TYGePLy_1TeOGAJSpqZ2F_6xbG3QCOFLE5tOu28JYOIRkJK3-Paq9NF_0m2Hj_fToKNxQW9vXPzYxKbr4iEv7xHdJfZNs9bHsBnFbplwdykMgaQjG6PyiXt22HQYo-ZLRWAd5-IlTHQo9QW9gCSEY_8E13K6DGE-CWUKA3QcZ-lJN7pCzJfdntgxINqVn5Rt0YVymRjJA4UtEgHqQfuACTQfzAmD3zEk_OSG5cwSxezIuKxvO1jL5VqeHdtbOw-TfuLBkdH6pJpAmGaPYQ4oXcp52zDwX1e144tEQ03OhovK2QAu3I9xbLs0_q_-lbOzYzu_M22BEuWeXD-PWoV_ALL5SrE_-WEKwiXfRNazlgAB3lPP6fqrsUKP08U5MVwsWdyg1ZnbZ9b-DRiT3S97DCEZGD_KK5UUXCbREjZ8O2NOiH1xjNrhJBTmfaodqckZnStZzY22TkavaIe1I3XUIk1aGTOFcaJIx3H-eHsfBV0A4zk45DiwVhTAIMSkIqz94-ikf9DH3VoMCoS4cYR5lJn3CbWa-p1pw-WT4el0M6P3xGEDuzxMURiy9i8s1atJ37q4Bj52x-2sNBxspKesDyAw5hLJu-cqoEmn4yge6vc_S1xYGUQfs8EGbyLH5PwarHFO4SfJttQqsI8yEbOQtiUL32xwczx8VqisYxxxryDVojDU7yonRzTGmMqUfI-smv9Exib")}${escapeHtml(sourceZips.join(', '))}</b>
                            </span>
                        </div>
                    ` : ''}

                    <div style="max-height:75px; overflow-y:auto; display:flex; flex-wrap:wrap; gap:4px; padding:2px;">
                        ${validFiles.slice(0, 60).map(f => `
                            <span style="display:inline-flex; align-items:center; gap:4px; padding:2px 6px; background:rgba(255,255,255,0.06); border:1px solid rgba(255,255,255,0.05); border-radius:4px; font-size:11px; font-family:monospace;" title="${f.sourceZip ? `${__xT("NMTe8ut1yScq7qWvh0p")}${escapeHtml(f.sourceZip)}${f.zipFolderName ? `${__xT("IamydnO2IemDDqWvh0p")}${escapeHtml(f.zipFolderName)}` : ''}` : ''}">
                                <i class="fa-solid ${f.sourceZip ? 'fa-file-zipper' : 'fa-palette'}" style="font-size:10px; opacity:0.7; ${f.sourceZip ? 'color:#e5a93c;' : ''}"></i>
                                ${escapeHtml(f.themeObject.name)}
                                ${f.zipFolderName ? `<span style="opacity:0.6; font-size:9.5px; margin-left:2px;">[${escapeHtml(f.zipFolderName)}]</span>` : ''}
                            </span>
                        `).join('')}
                        ${validFiles.length > 60 ? `${__xT("J-82ZoSCoIe_sqR6G5iS9O5iCnRGYmE5lEHMfXvj_Q8xI0N__De4tm7qSILmYP4ZcvsriLw0cAtpohLVzkY_XSsEDKhFK_7_Gqt-BbMrvJludR6rhFcG77aU8AEpF3qcun6qMMLSm4mWpkfLoAk8FMeyJ6Kib2a0zgVc4TlaR3xKG7uB4R3dgLBB0BbIruqo9Koqi8mKpnSDym3Ya_5Dd6w-LqoCtYmz4DdQ2Sn-ZXhHiOxiCh1DhYlHTyQd7Ai18eKVZ8Ua8gQbitVqDfUHOXSCfU8lUc1JK-LDBWdPFRENk5diAukaV0rcyehTheM1GN5TH5vAxio59YEEuHNCbKpvmW5lMQ-VVQPpcTh_CYVtmjyrFQVlasrbTHDqyGAlOXRNOhb85SHz6SbqCWzxxnO2xKF5_uf9OtgMEHLUdLeYCdVGw9C3QW-t2BOpjT4x33h1UhPP19qY5ki818YpgwRRG4zDqfXFZbCpBaEfhvpS9Y7vmyZMB9JeBDLBhHRIGd0KMLgN4OdQtAjHuksZ9W-rfKNgyjpREdIjFWH2qtOKvNDhcr_46SCg8UU9aWrk_PFARi_EtJe85UN8vtmpLlUu8yEvbfme2q-dpDkFJrIDQP97uN6eIQCGruzLLO3O-q9muC5K0dBZm9li1qW4WxyglccV-6HD4AGpRhJh4fY6tOY5zeJOaAXUXSFWuXMT")}${validFiles.length - 60}${__xT("6EhI7MhHwFolPpFeybLY_POmB7q-xergK1koAI5hDW1XJP-qHcITyjqTsSTkAHKc8yeK7_fM1IUzVa3oBVheBzfI6A0E_uV5nmPWKUy4gIFMR7BckSpIxukok2flgIsMVV-6GRuh7UsxGWAv6NPNUBf-X2dj_iHoU-iFysQSIJgviLJGFv6YFpddRNC")}` : ''}
                    </div>
                    ${invalidFiles.length > 0 ? `${__xT("FYAeDvZ21-Uf_CjKevDwJJcwSp2gzsmVnAK5JIakrvoX_UlWOnrRUmQ41q_DGH5vSJ1BWBWgmsBFhnLUeIBiAWJJxbgCaXhArcLvE5cONiSAiMqd4VXBfFSj--hgKq9hXqY698eWfx58ngnZL0rEM6FsMS_viBxQv3ZiGRDwp8WMqlsv9vwMOT8HS6iu2Sc3C9o6WBNUYtZDY_amBL1Uprh8jxhuTiC2be7PLjcZAhpSrz4YR1K_MB7_A6jYlD_vDZ60VoFW-R4jn8J23AVmSqdwJFn5zzwQHMTvZctMr8PjUfAqM7WUPEEG8Ydxs0JBda0QSAzcRLn6pJXOzVoLnCs-A1aQeKPV3-h_3O6KR-cFLVMN2BQJV_MXWJgr4NTCYH0iQvrVuiEe9ldY23H7JiMjYFnhIP4EhOPGniRG9cC9J6FuDtrkrEaSQVY-1UZOQCwkLqf0uTU7q5LpCSD_WWBYYAF4IFkw5UYVsG9SlHIhgcGIXYBCp0u9qxuS7tZfdJ1JOvxhbP1fgHvf9l4GVovW3HopEtsDM7a-lqFmb2U7Z3KOePGUC5skp0koTWNWpaXUOxwAP4iEh7wMxNxfhl1KRwn4O1r3TcaWRfkixsJeGTuaCZ1V6HuM")}${invalidFiles.length}${__xT("sXELsj7Bd0DOYGGYaKbL2LiYqacZO5aYMHVmR8BUjWjIpeYKP9WSAIAe7pNFfdHfMU6O5GUHGQ_xHLURXd-AzfHKqV5pwvw0XJXvxtL72lAsDzW0NcTpEeG1cBNDLlOEztMlJfL68Nzj67IT8wIWqCIxuZ_IjI_yXErbXqemlIwCK6AH7PhYiAOT9vAEwW")}` : ''}${__xT("XvM3zZuKuw1y0SahAke4vfKpGhVQ_n4XVtWJtLaUJK1le-bPFoNhjtoGir3GXgr_Wg-mRfPlSW5sJCede_R3t9972rR3G5bgSpyWg-RPHVxweKCASY2gDy6BxdN5n4hxRLoqZZ865NIIYEIyrTaFkT6vE4312yTzGnYc4yZXEd_cD3rHf1H4AtirB2OhAex4UAr_UGJEqHF3kP97GGSuuMvMh2S9JI0Z7l99UYchByx-fzcrMg1Z-fQ0StfW0a4tTR-rly-dMvr50i0ERvt1Ffb__rAZyqcyUiR_9cEVNmdwUafS1eMYneMhRQenWI-CJI_TUzIKcI-3QmwFvdloI7Kz7P3JMcGbsLC30yU3pEjukJAFF32BI5aZIEbWKuppRjn9f6wfBl1dhFrCjBj2fQjZsvmeiBW3H6MYfMw5bj_z61i9m5NTsnlQtpqo-gC_oZwwoht-m074jS8JfqxrGQYPtnHxhTGohpAHlQrbVdGpzBEJFvkDDAqy1AorvnFC2rxUq_4BawdmpG6qbfjl0JxJp9jJgP86_7au-o0nQn9Q1YVViF8EZqBMGeFzhEcSoG5LdGwY0eyy8m8nJm4eLQBLcgzHzg4lQIDnQBIFoZ0USe6I6WVRyB4CvZA2OxjDXcjlNVE_fraP4xk0CI2BgRS3knQl5w-h1ku-UUBV0E7steYR5W6djZeF1NzqN6nUxEMfQXrSQSm5pLWQsCVf_k4ewTGZIZuPx4jO74atV6EHniC3L6Ep2DBZ3fHe0XPq3fVaOQDwZn5P7AKVFFBJ1LbzV9xroEJIrq3FU4xr7hPSGoy_YYoJ4t0Y39LcHQKgt135NpAgCkhacQZ0REhgQdSqYH9hNssw9DgBHlOnOfWxklkavsbX5-KiFZUcvaCJS_AVtPZD4E_Veugu4MZKlDwOsF41HVwagdmAFXs_mBGudVRgxPcJeZJVU80ppaNipjwbkIIxaFLfiAzQ0LzATZ3z0qmvSmgtPo7vl-FctFddbnFqUmBjxyMJRzB1fDldVhjGrC6-Jq3-DfahnLJERKKqKxhQ10ZhAzsJLGLp2hVXqQZog9U3KsT5FSw5yEAJUVTAJLjJB2k0duaTFEAsGEWR055v9txAsMel01fhqtkqo8hBpZ0VxSinr0AxLerc3hUeDgiSEU3RR4LNjuXwqys9ArVXDnxQ7IUU6Gk5KROSfHsPoLqX9v3A-HsLVIVvwrUHky6fQo1kmRgxL18e90l9Nt0gO5Rf0u52fddYoUWCRuH6Ykx2AySDE4zGmxZYl3A1hl8nCYKsIA7XW5q4wEp9zhhBftEcsFmqsNJYm1d6AO0K_Dib1AEzM0deN0NkDp8YZbAAfc19GWQN4--EqOKyQT9sup34rirev2UV5lJgGmbbcBq2EbCHjJTS0LaBOgFxCEEfrVyfhcSshSfQFIBjF198lcSQnznrJavbqkI593nPZFII4Sx8HjOzTdyV8LuvQ1d9xUYrwF2yWClAKD6YUi8RHtfa94PujJohEpej458RcaUhhTc4_xGAuQehRqW4p2rLgBS4QAHSRES90JVS37pSORDrNCW9OwBxDfj3yZ0F3vOgwLs6ECTwq0L1OA6v7gs5a61ofIImyn1Mevht8oAfWMgxEpKMa7wbI1H7eo57bBX8gNeypU04Q0HPaics0RonnlgCBf7H3XsLn-9Xv3xS1lc6oohZhW5XHZBToZkom1mduZ4-r2CXMwrLmmt")}${tags.length > 0 ? __xT("gqeVNxqWfV99tiiaS52L-U-Igo57mZajO8jWygv3osg3x5LdHMGUnNOl5tkUq_RA2oKo76Ka7j9cvESoZNGYIvUbXkxP8QgxEqcyuTTW44mZhn05_tD2ou5I3iL1RKgr1Bbq-Kn6tZBhTkiWBfk7zvHlMVyE7FZ3QdswmZY-Gb1RGiquKaQS7OJi9V7cSnLDHorsmpXHQxoVWSyTS-5UTJLfTNx0XDSozLv7KDM4O1VNQ43rAwugJh7xHshiBH8ArgvKDYL8slIDLBFDJsGTdV1j97ViYZS2i0DIKPteXacHu-nFwEhs_GRPkwtuvaDjS-rnfcCKpzDl-4re3wXYph3cK_CSGFnp5k_N2sOgpJHaqlGc-AXKly-w788OlH68cl7JcHhsbqTjFEvxgX8uSCyrGLPlBrWoBrO9rez9Q850uc6KjNs2Af56dJJaEmkhUe1KSJsuCUWy584dQuO5hdkJdudNyVpMEREiPPf0w6XpVeeqfGp_J9o7xDNq4FdMWSWsMwFtZUNBl5DJXb_4Ktah7vBzHc_qrH59-2g8EwBAN3q2a51ylZXjCzOSbUZ7y1M5f6i05M84-k3AHUgCjjizJXGtIDp5PH3Zzl9aovS15sHcATMVRAYLIhVinasdO3veX1NBXUpZa47AJW_XdLDMf8chc6_QxqzGDiMkbxnhuirV7lWkrc4ssVQAcwzxnxBac9_pkz6GN0LuBWhT8XhlxcJ5EzCfPWiXcPupdrTrZu7vF_J2A3J90kqqz0LM7cDCsdTRnrP-CPKg5zqpEoYGBXTIi6v2jOA5x7mW4g3jOvV_VMn7c_m11Iq44Mix9ZuBahbOw8Yif8yeNGz6050PCd1tyD-tWy5_BqlcWdK3DgRvnuW0rvZkQBVkZWEXuXtCblLHJq_izHHxg6riZzge5tbzzEL7QUnA86GvmRnxU90IDwGFUkoLJqkckKWjaLrZ4cYvAW8iwF6x_LPL7BoFtzK_3tntQl5b9I5WJxtCwYg9U7d11y_Ncfd0fayJGPEJhZjeRJ200T4EYQwxfF0qLjNvzNEXjgtOaK32Pr_8_ZeUAVzIqgbn3xeSGiRepOLt3KcxM9YRZtd0-AGCfLrkpWxouHtwmdoMlCrVEc-MTbQnq_9i0FsY7Y0Tm_2-zuCDS1dH9AgbbA0STVc9rVDP") : ''}${__xT("VWy7KGvDRL_EzKyrLRYI9STQyRoOtHbQbV5ZDbL1pIpn2N4s6SVOK1xm_SrvJCTdpoT7MmRzIpxUW6ni_5zZy-ZyIgUeaVDkXlftd1IxKcD38StA05vtUArUkz_78UztkyxBuAMznH6JzHAUBgR5hvDJUHlw2yUf70WuHUcyqlBEjdjw_hH_VYb-UnNvnMCYPaLg1uy2EgYKES-GlDRqWtSQXJs66AYizqvntYleMNjqbMMh730D7xwC_DleuL4yqYJguU0haydC9WtTz0y4K00BcQMGyC7I9A9LlW_chp6MSbLmimUMGqQsyGhXif8kMyY5UxpXrC1mwaK_FFd9QapUgq__lIe09Rm7mT757Ffo8O6B2OeSM6NTJ-yLRO-iOwKih75_C_3hjXHZD54MFufOpt-r28IGGECwOjeuM_yCvVosYbl9J4YuF0_yzTcoXTKPqowX0kcQ9cSgVk57Cp5oKutTGqOAFdVNdF7ZJVBS86IWKJnAEDEBlrftlpqsNsWmbF_AKhdhNdPAkUsO03ZDhKxPD3QJrdHmuHLUwdCHhN7mh4On9YQN8yBdgx_m5fpgHHkworCsCqjn-PG3wqQpUgGXsltveIkCqfBBBQeWnIX6_YVngpdW6ef0X-1Hw0TVLTb63YWi5d8uRW78iY3mNrKQX3HjUHGRlXj75z_20m_kpq5EQREH6BQfDn8OY77-HYlnTCPLOYMoSHAMisKCv6nB5aQmN6I17TbZVbqgX1J2Y4KHJRtbFa_WOFlgFj5V8Jo0slst-LMJzXSHk6sva_N-1mXjW7KoHGHZZGW2eg6sj62w2yqJMDdgmDXviQ7mB-YIFrv-D0P2qWWXUtko")}${optionsHtml}
                        </select>

                        ${singleZipCleanName ? `${__xT("MN6a73GmsPhE_4F2sErA6Ss5wpzqO96Vlr5wgfi_Jukf54Xt-p9VWbybRZ251oz8PGb7VNWDd_2PSsR0hoWT5amfOPXaTOKZyzgFmUIfDQiLOKfgD0oFXlyqtq6e4n7rl0wQS-gRkTSoHcEC8ssYy6cJZRI9qQ-WI5EdOGOXWsYw0_urFbailBtH7DruIOCfIULu5gzZdbj6J2Zw3YlPGzAhjVo5FYJdE5nB_tcs3f8I6eEhP7MYM3NI6AgDkopbf7-0Nh8Ixe-T-6iGH4BqeufSHrM2UdxsYPZ4fK5ORtXnmfVhS5SjTcWexdj0oNyJnlEQrxYgyZMQ7DdwpjArnMKYFXfVbJcQrPqcUhPXRYAh2gBj2x3U4bLxnuIrsIrztOYobpgAU9sbQ6KB8wDq7jutaLMnoSLiybX19KUjy_E52T2lr1yqfEeuQrqotdA0YeGOKz7L5IPesbNb8LhMfePCOMo7ROkg4Xd91x_i9uw-dPsU09OoGyqNDRm6466_48bg3t8UG8URbGxzaFY5pUreBBSAyYLnmunBBymC0t7d1rYzkqCRL9XwbSPLlMjDm5e-YWRyOYDJJ8I3NZuwweRPRZc33lSMfsamxFJtU-Zxb2GMgE9lV0OAvVmdJ12IceAGNuJ6xu4UZoS5EPwZUTwr01qQ-iSlFMe4wP2PYER8Pz6G3QcyOCX94zHt_CZ7wIAZIblg5POxRaBwD4DC4yp2uNP880Gi_LQKUGunayDWZU8sOpUGHu_YIh3kzphzE20jWQKQHjjzBZpD5TirThBPPqriSLweS2tfiHPQyUT0Jj-FPo4kKB9OOo3uMOJLqRGusEgVpJWjDndeVXFFt5iJ7DFbuCdFXmfT1T612fmyiMYBir1q7oi4PmMifU0GcOZSfVWkh3dUAT6uOdQwleUA7nYSnfy375OWAWnJI5WzHqWLnuFjjrWkc_L2mQUaTfZQX76Zi-av_DGaH9SUG-T6rArpn-HLzr61PAPSZ7cNXncU_jaxxC7I8OCuMupaU0OCJzJnHC02DxTH16SSAvI9mewEif5UoaFtWbB964FKAaDflqfgSBJxgO-jiawATW7_e4oDRoPyyCDXDAXVRrHTCS6dcUfLWbkXlxwZIeL0R9Eglfl9A6IXQOckqVwzGZUOBwY_dKRc-XhSzgseoQHVJUrqcupG2qr7cgPvGxuQN6i1509Y0N1xlm_LXQRfDVBis1U4RbzK-oA0enCIfV0aGvqc7XgJvwT00OF2AzbOHrKUGD_lxfHucAgs5QPXUBXJULd1fkqVbWlWehNjaEKMNVdQ6Usep5tQ8kgvX-4OpVStNnpwLbFZ_yuNGBdvNdBjesaLD82NUkaArYK6gZmBzdMsMltXrGHnBlhGnluIHhap1O-dP7hT68yFowu4WDj_EkkiL8P0YQTYfmY8nuYhaEJHljV-eh9MJcVIVQ93E9LYB6_xuvb92F-ad5a1hvSm6VWqB6IpVACaZGDdGbyLnGXYjVziu5K6Blnj4TTU1wJdyoWXeIjHXleX0OarStiGjbV0SPO6NgTNtQpLYspAIvm8YARnzq59X_sMjg5Fg_ucB1X12RLEE2JzG-InoRBxJHDHMMJPFUkvVbh8jngx5SuEbMtWwIQzv9OGFtP1oIvzf0JoZeOMdrZ3luwEt_Qg19GIjZoTTlhu88Vb1wcj6doRCk0RPOOGcCCi0XqH6mdZZkHjo_Vdy0aV6r-f4QaOvFh20BOys-tX5w5W_18BDODK-SRb2w-uP3gy4MU8NuAq1-o7HSa__LaYPP_7Q8cB35RY5fODJ2_4gDz0-VIs7vzMjAMwW50ieoeoVjNA3ILN4sX7GnExkpjtzcnNjY56fnGwIRcrtY1sR2Qt8m0nNie9jqRQGLxK20-cSh6Fnut5ETcFMQsSR6CSANpxB8BXFYocrXasloqYHRRCaHZAoyP-LQmOJP0tycvyoAZr6I5Hf4w1xqTV1yGOOhjd3MlReHudDVFu4W7-0bQf7mEA9EK4R_Xyzgfcnkls1im_bNFjSbJaCdLz-Jqccg0sZHWU7D3hBLsHBn3CJyxMJlBCO7rynYaAbEus3VGZJSgxYIEcda1I0Ej7E0I8NUKXq6dgRH5k2-HJrIyaVvSox5J2KVuaM5yz1iDkNRlpSDto_7Ol9qyL3lOQZ0uSEK-76glgIJl0_D5ha_gQdUbQV45og9zx3VEs0HK9ATRRMz75gDjb_iRcqPJZWIe5ajiQOlyjQV1uILMOTyybph5IY-ye2YkfQP6yanfrEphdlFBgmVS0G0LWob3-C6VYCBbDEI8R3oXAJAU4L8g8Fk4M4RfE2dQxrVTPxPOTaB9zy7faiUTtO3jw3DT3H7-Ey_4NdPAGJ8TEZ73xrZTkDj6mf72A1PYpC3AZ1n6tX4EZwydKLeUx9z890FnEjy7dtzrF9wo_1wRGJIGKiqJHIci_aIkoLdzUUTHHyyTiTEGna-3QjDnZ3FZIeKErxNfSGADwRAVDGbvFSOSy2QhPDZW3TVAI03ijZ8g-d3xzVPd7lW0MHsFpmXliOcJUHTc_qJIzsPQ-vVbo6AKp1iNJ1A4Zoa")}${escapeHtml(singleZipCleanName)}${__xT("yff0WXXdYo_PFiLoojbxd4Y4mOOdfyvYsbooFng8G1tTYJSrFqBm-uEUskvQ7N6znRWwpVjQcHwaT8Bq0AYYelV8tqGZBGykqsId6-stx0hfPPolLUmD-EDygZOAxxpu2jJrP5ZyVTmQ7idGj4Se7Dis5PswhLMpdu0OaS-39iCJLOWETx_lafN44vir7Wp2s_-_VhHTtaWiqrvFlTixMZTMPUPrLA6eav9PqIPnzwj_BFXvBkWCR5-bfiWL7Br_gcUwURhQFhOQMxg1nTtwr7zZCW_S6xD6DiLahSIxGgRvagPNTaYWdX6Ip38Ae7jZ9V-wVahlBv4pUcZz7mHoQNUSgx3ZtCYJqeLaoU37g0CiIEwZrlbYXA51V4WyjPP_NLL5L0TUN4DkxZCRYcnufNFrMKx2WQ9GNGuEvxoBfa9EE2ukCRAJaachY3c0GLvMYp6_AtQTmTQFp5ACG9FicP84_5mmV38xhn2GmHBDQSmYjr14gRj2fwn3yA7dsdpwvInV9oV9Hv2VV81ImBxQzOSXdE_59Gp8vbDwS0YH5Rj40Gn_10OwMu0PiZHDxXm2rUIFiBNZ6j9cU3sF_sMDawD3z02hpgoK7qcmGu9wjSPyqcUgXr8d69IRhkYyX5W7cUmcgR2lJ9RYxED6-PfgpsIHF6XMaa3drUcP8OaShvm2Rw-uVdX6LMaLFdeUlI-sdZwj6KnxfYfV0lV0De4B-o_m_TdHdLJ_P_b1BqQDTk9W_1GZf0vnSQU3xSXXv0WU71vmX8IIxwgroXt8aFa4XNk3PCoB5GeC1-SiBvW7Sa22-tQ04Jv26NXvfCyLzq0SgeMFduMxJP8mnTAKNiXqnF6MUSMdE6N605UAity2SbHtCRku_s04_3c273f23uL6XDSY6Fi2ZTTK7B7a8YFfHNK55Q621e8oPoNXDg0WFkMML5241COOtwv1DMsg0FPCt1am8Lkkyzz4KLw4aZkZw-7rVCVM795vYkJOIrJKnVLzv0xWn7urC2mkGk4Ur_MivO_QGBFCrUjt7uhkOYkbR3jmwd6LyMgfcn495L9gpFViZQ9gaYUr9JOTLM-FlfgSOLBbTwYcRYbn5u3_RspVYd6XWT_k_zAVTgvonCuzIo84qgJu7fBXvxEItU2v7x1ZuJHmDJ2NNUVeQT1H8ueYn_Xnxw-YOwJCXA9mt2bYxWH9qwpYJGTGsKE0Z1PjihXmFLZfmIhMzMvEbdXut5VQGNaIl_y7cYL6FAylNoMtWrUcMVcHAVjDiI7dNL1p_kqaYlmrZnzKMT1BLCrH53ppqeLrGQrDCyF9zd7EKo7eJw-zwT48i-ovnsUzwmyIe1mlqkQ5CRnbqHjP8LTaRjBLkHAZ_z2zlZz9gHVgL-RdOVAFMwIjB-vRTMgTA9geG8dVEmplWLBcQZMhgsUBK3Ub_cCp0gozUguzAZDoBHty-IunwjLjd-gAUiTxrYv_kqDniuBJ_fCi5nvZtscKDydKpt5QVIKgFDXrFFl5fipc55QhuvTTrYkHQ_8KUTFALAxNfalYxb3Ak5iwlGm2-9ZAWsqPlaZFa0lfv3suraWY3rrLG4fwiVzlQKQj6jmLqjbicxfp-AtG7mHtQWH9mxCMiNqpjXZbBUelHadtitUWPgYJgABq28-TiNbgOT2R4MMUeZ_qtFGio8M5AIcBAXPAKUUqU1XZBmWEkSOc_cQyycp0P6BxXIe9N9lDFomDH6zFLVKxPmlaPiDCXSxd9jerNH0itvTpvq1ubS2xseobGLcuaWPDSXBGzQBB9QeMuWn8Ebs19tZ5ynjQbTWOx0hgdVETw7n0h68R0f6wDjSIqMpm1EIgo5i-Eq1Bb10l5oU0rZgzajrCbTZxLIM4FsL8uESQ3s85Ce8EIki2FVeFCPgdkoGiUR30haWZmOdmtbtV0CP8ozLCZfx4IAXE_s4ctvOJrKlZCoslNFFLy___a7NVqxlQhf_CquSaMPp4Cm5831_9NDdZbz_VnrY6l5m")}${escapeHtml(singleZipCleanName)}${__xT("VFyKBXTr11imwsge_ILBymLLXxK12XoWxb_x4yldHJwB1c2k3AJAaG7IqeQzOCqBTYPCgIZFfxjA168oHaz9fIeWQwABaqHQSapyb6Gvz__6l_7-LDS1HFbcdL-TGKMKjxHx_nbPZO5znyg8MJhbPPwotLy7EDUzWhUCyyXMixkLXiCJm4MIrltUwyFy1SoiuiVJhxmmI3pdSNabdDU-qnPdy9fHg_e6Dyl_j2W6xziQQ9vPpa6MlrtWfvvdmCGVciH6XTw25VXneBJEflwWtCc90KmEE3SogCB1QFZ0MlWbyHQODlhW6N96BBn5v0HTiVqGj0jXQ1Mfd6MonJVI7aQvapPcOYwn6AzTm9lqxFTkChtjTgPU4YOEp2VZwk-T2gMgPQs41BHlCsoyVBiAsHu50UnioXPe4cxxXstBMkoE1iXwzncdvIjMXM15AM1_bHTEnsGEY6CesvhWzZjg5Cb16LyReU4gbergUYKS604dpuBZSpnvGAym483zQbXasTn8FVYKnx8wFoqRan6SmjMa-5A1dZmSxabAYj8wbWmO4FDIuBB-wYQg48Qr06InEEhlLJky3wDNlcvatOX2vAweK_mZv6HfAmi220y6jii6ijvvavXSGRvC-B8WA9ljmOTws-rgvf9Dk7Qts5ymaszfPVATQnQpHD-N1G8C2NuwJ-ZTFrMxT8VjNdSYIiJH4qja3ICIcG8eUyi6lWt0bL6SHnTz_JFv1CbWrmLS4c_bIW9FS5T5iWbuuG2OLylQ_yZ_rNNrOImZjN9en7IUzodWLYvjBxiWuFvkpvn8ReVb-mjjZ4gBFXTpXF9y2JQVWH5iq_yCQP8ANKBmVIdiThS1WDbN7Dstf27BSr0u2pAB_-0o7Us422dX--POLl1W2bEHl_cEG9ThpnFOPe7AoUL0UXdbe5BJG2GhzGx5WjUoU0LdZFdOj3dE8iZYEN38ZUzyBZ015O6KdPAwtcViSQHnhQUPDRZZWQXHJ5TIqP5BiC4fxrtj7lDYs23XZeoY5E3M54IskYG4wDzqkA1M8S4CuRrCvqAhNfIRD9IV7DGkTLknsmtyayFiiWo28W9kaHbagS0EugD9aWEfZSynvVN5NL_p3qGYaB0gCg_KJRIs2gPR1ekoZ-iRBNNz1XJwSCFil6USKlNrKeaPlD1_SbfbJ0A2h_gTcPD6vWCLddY8UbCtdmWGASCeI5t4lJFo5jGvyE3DhQIrzO_2PjjKiYAG0RMU5z-vU7iD2aDUDMspP73Cor3VaDbYaWdcgACJ2L0dwVkP3WW6Tq3S2hHrT6GD4MqAfCPjOfE1uHFc5tNMqNLdk5Ysuf7624Mrs_x4yah4-5p2CJ1WSnZmbVUyX-pWjNWH8ZfQaMwXY9HdUq9ksJUO-X0Y3YbJnfuKZ-wAWTjgt24woElv4XNiqOl7UYa992qUPsuN6aEAgzHaBwMfaSzm5Lf6X8piBHTRjIJo6A0uZhDASGcbLj1ZhxEWt0DFI248PQN8WelX-HRQ04WDDoZFrNLktJb_j9An2_rKQFNXgTnZKNq816VhgzBGu-XzPKGLVb")}` : ''}${__xT("D6CqeFimZqcS6l67MKS7PiIAumDPqPCneNTYcRJ2RkP9n14qm8B7o3yoEojTh5JoAoTZWGaU0JCW_mQ71HvjGaktD3lBMZl_y88U7HGphgbHFgx_9AU2xOhaStWFHtjKlAVgSjsDBonCjCPvVhj-9fLYugXbVxqqBcbQma9YZdTyafuGNWbYUpgNDFvsCkpf_gPvactmb-hUhUUc821ovfwcLcrsQXAwudtGLG5p8QVIMetLc8ZgBmJhR03yd2SrfuDuDj2y2DUiELLwfJ8tlgc3sqmQoHKpA2KdItDLdoEHO90R5RTVqspxDcEFAMnoyMWAgC2687Ltw7XoZHUcKj0KQeKRyFNBbmRMxjlgpyFoVv91YQN_huydct85cQWFS1R532-bkYZ9LUVcJykNr0i96ZHry84lR6RW0MKObfPJ45qOVc7fOOJeTGJJGF9atJoTk4s6CqCD2sHRC7qs83r06g6ACDnCWyKuOb01SaBxtfV8stjTq_ew4Wn5Odi7VJz7hXmmN1ks-s27vZnLKgcn1-N7KqY2Ts9Izu8sknh5GazAdSo-TMvrCWkG7vhfFp_cW0AzX8zNlQlTiHAr9nFYuPJfP60mloGTFMh-J1NQ7F5-nMSiuxmIwhXP6wvt-AgBMC5pk9akBAWfjOEE-717SQfY6xJuPO8AbFKlNy9GdcBGx-q6RTkRi-JrulcOSyeh90nScQ2ZIrst8uwOco08W3wZpMq5Drf07n6Xl5ZMMMR6buZASUvTsmXugFyBQGtdZCYRr6J4WjlJCrXDh2udZKfFpEddbVfQAmVThbjQMYEs2J7CnSQu_To_98qnvENgqY6vqDAH_WFJ1zjdjTq68_QSTf5OmrF1KYsu5LDPE9gHfczDHKZFadXpCU4PSNwMiXpR64Amv0-yRIuDqkQcgkIiNZrbPiYKI_smMV0zHwEXgelONoocxRLXlF40dpItqly3ua9yK5wAA1HGIt3UaympQYVfv12dIV07fCHNN5k_9mhlbi2dPctjvxcVyObsLmR-Qq0dmNlzxvziE0EE47iXWLn-uCUPlgzt7NQ-vlQrcSf8khhJvUrRkY09pD0qab3ntQEFvru6rXAJpEg6XTN9FDaTqIQD42n9PwQh0hLUlw1ngx0pNBpwM79YKhla5yirmhY5dK_9qA_9Cm659JKXkyuFe4GlNoHBP6hLnpVY8DLBZF5oh07shZJuOEAhTbMLP6794aSkGssNM_UX8fPlWDbr8k3nDQAPSBlG3P2uA99FXKyX0hJFcv5-PQRq8aecR0OkzyYnMixyQ_H005skuRxbL1vpvCzLpfie4KPOrh5MsiHYX5Rz_qJ3MIZF1_tGM6TDEPzSkDLbgeZ7Azd0RUT9HJGr_BOvdqmBoGk9xx6tTpLDphwbVq2y2W_tx9V3-yKml05PnuvQv4LezUzcujRvD0Bs-dlXrgF75CiCGOJNgWnkt0oo9IskDTp5svnUR8TypsbJZTfNBh9a01cgc-LAvSSWngvC4oIF5fZ27sp4Rr_oPvmgOjBfRK8ZiXPJggWVd-s3mcjTZ8fJ-LDnwsgw0L26EJzoQkesfa6gibD47grevhqedJo70QX_pTqU0pTS0MQIhkgiLI4669auClxM7Tzkr1PN980xLH1s7DyQLC11i9zw1t9EJBwKN0vsViG3Ggp18jQFGc-nXKd6b0YarVCImM5s_Jn0x9CQHpTeq4z4tGeXmW88xVQ6vbE0cuxkRWNQBCljrN8U8XDl7abeCMLw211XwUkCOUflR85UpuUrguX_BnoAVJclWCvVqj3RSAj1e6nD45zl--p0VOHzdbgYLI5_OdqCY7p-YN84Iq-CbhxW8HojmilRxvn_CSN973Pm_Wk9cFPebY-ufQ0dpaY7hKWhTERGGhG-51DzRmD4Kas4d_BKe_fMTr1uALiBtcmq_gMMjV0po_Anr_qmvwpPbEmTQ4An65DMyVLYG5Uhx7t")}${subtagsEnabled ? `${__xT("-UsRsKdTutuGZjPSB2IN2FKi2Ax3dUqI2WGYetKf1be81rijrtRbE3V86vKuLxwlaW-lxlkKK6H7WaRG0oRff_M2KTXxeecRUOAGIf_ZiH1J6j8NAyKsbjiml5zB3KKlOeowmzn-aIFcZWzCwaJjQxqbXSUlP3FfQo7K-ftZ1-oK-SHcg77Hpe00NNgE_aJXb8WI3KZ4Da54nTGpdcnOAbhhXkOEfQxaW4K_xpAucNmncIz2oNWcrNj0JSWtbvhONxBIDrkRstdNHIvXhkowRdaoD7pGZNMFdpRBB746SRY-lWtoenpa6RG3WCSpHFUIxStENhAlyPy0ff2KaMDWa9cILTfY0Z1uDzNLnTvzOfcVPxVXt4te-Mbx2V_e45ncggfi4KBqMqGTeTShjXSeq0vKenRA0LmvNLYUTrW3yqQr2KYsVLT5--uht53fw8_PjafvzTliyFtIrjUbCFUseVP2pHAQfo0T3mhjLOfD2I-UFlhAfCkTzIlR8ybq4NvEo8tCVY0mia1sppmlEuRIExdZD8sgF1jx2uZK5iIo80qL6NOo7V7YA91WZLYMWvpBkXOWPb4RZ0vgVnl276vIDLvqajx7k6WOsM8cVX6rGbth0zqW_TA_ytf6jAWOSotEAWgFZ7IFPPJQlCUHXnN4mE9M-ZA00C-0J2B5WLpSxfU0XNMg1iFA-BTecCgRBNBI_l2C97Pt5RZDXYF3NWOoQNBe4POlXESIqT-g1lmx98Cy6wkEgdSX76-EkUpkrfZzWsUPXVIf1Wk25fR3nzly1DwfH-zRiAc6gkwmcXD07e9dXDpMr6gQwW1OpWUt-VdiMSiCylVbX7qhzCrpo2QulThc9mlBgvd1KqhQgEm2EbO1iyUTpVlK8VWv2j6FmbBaYrv4UdT91aRxNdamFA1iYlAwS-BJkDk9PUQIlmhId4L0MvNlduiN04xUGFIkT0CtiaMI0HPG7Cuy0Zy6RKWvGtFYqvu9U8tAdAhtma_tDGglgH7SQH3F6jKpr96Ty6Jb1NWzI5vAl31yfE4TZoxKIvXNmnoSVgPP41yzhdh2ccN88NTF_e5fsVMZF6KGsCH9ZuvhN-V2eR7Ejjlj5UM0W72YSBtSz77rhgjpieKZRC1-NgW0fkqf-TjLsjtjFdhyqQwq2F3HTIqOCw9Chx-9ERjR_208Nnr9wM8MgqUTEd3PqrIsyLztFf3PC9ZAJEOS_5y1yvgu1hUn5g9MytYrzoddUx4_NEfVGm8NETnz58_qs-id03YDl09OkAgNihLe_23PoMPq6H-sAWxrwZbmO7hlzo0BeRGroOeYo_1erP9JOw83pXaj2uykgJPUIyvF7hLBD4H_VZGU0J845oFOP5-Rbs1oD33TYiUJj74WRzx-OiioAY06O-Vo9QfgoNC9ZEo8MDcYkiiIa-R8mht4A5fCTL8K-6x-GdYh-YPmor1oDCWpf55Rd1hD2JaBhXBjtdC3saQOTSJBxIVxKqoOo7W8qw9Y9a5to4ttX3PYSZBW9JAXNWynnBDhr9duWN20H1l4Rtcq8XBudmPiXJaL-heBwv2wlLJg24bu8XIz0fn37dyK4dJNXqI1o-9zScurs8mPfB4ojUW-YNM9ycnFffM8zGj3tKpqpSlrlSYTKUy")}${parentOptionsHtml}
                                    </select>
                                </div>
                            ` : ''}${__xT("Bz27oTK65C5KbOX551IhA1MuXZWPwM4lJRtkjFk1eBPA_opi83scOjTlrNd767Ma8pN7bL6fSgtbp2btBVI1Ao6MliK1ApGHE86KFE_m4TH1aYTtNB_uHPoaPkxp4GVi-fjAjAtRuAJrylEvpW9cxzLgr1FhV5S--tfl8ZKMERnn6fEEawHEtscRjeIzEfpML5u-nAsEGCROKwI6v4Gx5rQfDBpE-L730BDwbB7i2O1GrlWiPW9QJpAKB7Y-NLpZTt2Qtnr1zur-6REQDR-A-TBAY6dPR2s913O4hsju5Q65vHjrrIG0DeK4TG8H0ekix81wvLdEh22bx-RerMkJYxfJsLC-cFRAmzCZRrn0520gejHPMB-ClMnrfK1T90kJ2S78fBU71HuRGptjjyQBRs_D8w_-DGaf4S-yaQP85W2-hudhk8kP7aOH3HFE9JRIrLwdFe2rcRfZO0sAlVqftwmVBXexH6OMA0VwPd5_8SqUnfusNn-8kVGyEyQUEen6QF8_U7jcAENSkrEZ6ioTLk_vAuDbMXPTGO6sKrWI3MfRI0Ul78vayfcQzD5GZrLi3G33aXv-czAvImBkLX4imdKsKYJ_YVg71Et5tkk3x95dLCgPSwvG138twD1LalTtFrgbHSGl4eFIvWcdEIy1ZacoqaGfY3cPyY2P7cVK5MM72lP9ULLLFVkniUlX4YRq6Vod6Z0JggSl6flU0JN6ZkkmuE9Lq89kme5OUjqPrKC9Klu6_hQc2t1d7DZVssXP_4hmTz9kB4_SanMr3rUlx9poxm1yusbCmC9uupuLSh3UzBGs1PzPSuExph7NUBA5aShFCm2pEdteSy_CLdNyaibm7Tiuo23cnHfUsKMNmuPXaJPNXzSzTxbjpbw2MzzgKwDIi8kCj5v4V8GdnMCUJHGZS2f3OBvym1jPqh3Eo0TpiqOLDWSUcT7ZRWjZph1Jebf6GeKYVxXmwym1ZNEGbl1-UhdYFI_kqGMXPFzcAKF70nafsaHIfhMvdmM7r2HlQW4dFJupH3STPbo3M2295-c-VI4um0OO-3W8sA4udNF-bluRnoTp62hdwwZL8P2OYdayYixEbxfycfZ8MAM4OSWtCrcaX9j6Q_mCx7AboV6gFU6vAmJDmzBVYDYYzoSHoldooKTWhioGgKLFHLINP3ZrKb2BPmuBjkkfzhUtzmXHKTjQm-ZilwW9P9V0hCSoxzKAlpxjHWjtSF2P8wUgRWo1apwVfLzrdNbsklrZ-2nush-7HqhNLfkPkhEWXi4hR4yvV6iYFNGvhzLKuJ44a-a0zPPEuFNT78Z_ZZcKIzs99u7x_sQsHkttfsX4bUUtJBNbNAmcMjpugSAbHkSAlTKgY5l9ml5yUT_AfaqH8Mms3hGHfKgOovvvRL_lNb8W5vJQKlqLQjqS4v191-2HKN5KfsebpnlN09x5-BkTPcz-NfY_")}${multitagHtml}${__xT("1daSGYl-bF1cdoskFupTTn_IGmlaJApGeZICgiRtBfpy38o4ADrNN4V8K7Ap7tme1Xx_C3U07viu-L-WTpXEKP16xcIrUEg8xxRzi4bVdCX8GJORin6tB8DySw3FqYje8LnLTaea51jHhg0R6qXhFAXvFWf523v2LeLoxuOezLXA7UIZCBs7NIQYs0CUyiHStPslAfXyN3pb6iSqnKPRQ4Lq3mWLM9Qa8Y2bP-_UFSLo1kXc8Qs9t9T4Mmhz5Q35SkM2dd_A7n4jyPO6h1gcZtZgM__-ozRcQVjEnD-Hu41qoZtL3V47rYMiyYt7_sC2ipG5wC4VDjqfKvHaufULCm88z1Uc0_DNkfPLYRnudghbP5V6Fu2ingXqtXOZQVEnMU6YjQTfrpAI6_cno5R71Iz4C_GfGZW92buSm8TzbqtUfcYlZoYblGEGmaKI7nBppr98zZoy_wDrYOqKKglnG0oo-g5HD7jp78i9no5XlIht_lF0yCnqyzxVyrWsTNf04iGakndD01_JOo8Mrdp4aCH-NF4srov1gqIr3VMqThi-ogSSN3qDA3GoFPQ7zim53cIvRbXRLsaOd9suQPeRiDMMRJFusnrB4K99UTnmjPEjO05q9AnAGWXK0LBxpYM2M4QUAbdJ_ilzSnRaGaJdXbAG75Nc2TzQzvxvODbG0B9evCw_SUMeInMQ1IUbDJYEgJZqR-TTqZW15AWkllSu9wJ8g-Rabu1fE_PP55Y-7CdQ5VLAYh1kz2QN8yoIz8K6BCgj-1a3v_XMdf7R2w_amn5rnH6RCgQtx6cag01lcYR5hH1cvVbs2HlP2yalYMyrZ-cr5Lgzw5qTqN-RXmWNoh_5UMDOrTC4Ft5L_07VgJGQ9lbyiYM7IZ3CjJEYCB-lndIaQWUUWKmkbn7t_dEJ60MUpNN")}${detectedFolders.length > 0 ? `${__xT("0Tn5HO5Rv7Zt_gYB0r0qhAV_zmBKu7aXwBxyUdh88U40pRm5lD4pJHjB4_3hkNB_12D-a1fv5JlTRltyY133frJh8UHsJtFhD06rwGFAfQHniISiLzVQXQwFMX0hNyZGmyfnyQ6919dmJshmfzMfOHFHxexWBnAGoVMiusddhNEoAqq1l23r9Sh-AtX8rxm1XlDwc4f8D37aFuablDF81HzgvzRxKtGDUH5Ei7IC6MHpjQ-a46IeH3fSPxnemWX2LzpOL2DeL9D7KUHdPUWXEKUOVqZtKFU9aW46zKXKGV8KZFqRot3txgnhYKieinhFTohbO1okZB-UwVi9SVoxeUbR_V0p0aNojYpYQDT3gD0aE6EpulKlXMO-weKHdOB5KScsPSgDEZ3vDEOyDNuX20nsHifo5F5DuM8P3KJNm2Y651cOvYlah69Z-_dGNbVwio7NI1A7JjhKjX5kN7D-4mc2oz8AsQP8TiO84HBBFAgt2aQvkONrLN-H8SjT87SbPqZAoJooxeCJgAmXXs16djSevyc4D2efT-GbCIMZfX5a1zuF7a7Vcqr7sxQ-t81VgGfqmjGRcv_CkO6ROBwo6yooSi2_toC0fuYPXk2ssZ24LloMyzMrwg8aUOQDYYzIhCxvXeS7s6v--ToH9cgRd0bEKVhcOzDfr45DKCF6re05v7_SZ2MQ0mRWMC13GwWZQu2jH9-Nd1nMsI5D2HptHvFS1BTCWR9GqnmvgJkLgor7S0wgE_-BTc5aRzh9po-lFHDyW6H11CNqzJ9jTLd5297OR-ipo5yVFYrYL_O_oOyRNEt5NO9jk3CMjiJ_8ft4F78DsbFeuyVQPncqaR9s7NOLBLAuJasJ2lz7eQbwfyu7-ms2oMjUTeTcX9BP6ggT2t3yNFr8P-lbXki2feiF1xrihxcSt9RfnlK2XlMxC3VhsQZjwt-sAdR3mBYGiR2JDKIsUnMOWZXt_HwekzTzBst6mokkU1hR8FsacOGWdD0iTIZnLv107HUe1ehN5OucZhGmO5snF1CZrOs-ry-DyH2NXs04TQCnMKt8Yts0hJi8XFP6R-3B-b94BodxxsjVbX9e4Y3HCA4tk-gXYhW2ODqhb-XMbd6gX3USKNrJ0JEADo2tHAHO8DH-D5LWnQ9NUFiFyyy5fVqvjTIxSyInjE7U1glEVZ9UTk2iqpH7RrINx3phLTXxVLN-SfTL1ocPGsyvx6LTqZ-6M2vszwMu49nkDFE6kQ1mQtZCTbRJmzgtVaa9iihSM9MJBRjZopRZatpPRFM081duRGA8OHT6smh4SDHevheHkDFGc-MK3_mguxHWwPSkHgeWLrLDAuSfiEUO4mKMSMl9SOgJ0n0PiTVXiE-Uzi-bCQUDOX1P48zp4VSkptz7jr4Q3Er6ozCvBer_oUKfHxeLQZw3n5zuwHcseOLAAGSNLiCqtmbUL5V5c2LXHSnqqKkMkXH4hbjASfD5i_VXnlc4Mid-S3Pvri7uQ5zwipF6iz3JOj5B4EjEFolp_k15Mo64GxvDbzzkxKVmO3kQ0FZKpVEjk2ReXltV4ZtADl8n5sq8_ypMEDaeC4nrMel5f1q1Yqm9gxYwyOQgSlgfxS4Hxv1GejjlO4equJ4l7zkO_QsQhuStsKxlFhyunnMiRIVv92DkD9tosMQ6I4VPtk_q_l6QIm2L-VceTC05HPpybqZLX0U3_YrEee8eY_5hdVRrYk4ScO-Y4pFAbBlbcZD54fTfVS74dp6mTKAv2y6Ov-FwtHW0j9n9RHrNo8RDda_aYa8vMZPyAgupzRyT-76LBBPUs-ysGuGeneP3ngrajy3hiDsDnjQG7FPcNILnpxmU8T9qhWwFbiuoTgsfq7eWAIB44-bH6nELqRqYR2SjBq7Vc47ASYP7uRgOrXViVmkjdBx0J49qy182OuI1zYAuOGNqgK6PH94DZcV2ozWdwDMhCHRsHJgAvTn7K5Qc52cQUqeTlHqYfdhsFy-BqpfIeIwzYqerdrpzlGWei_FzTcTZGKO1tsJ2A2VM-kKNnPKTx80rXpVFgb2bZEWSSxiyK0rZ6E2i-CpU95hlVSaHrJ2-MOJO9wFCfeKKc4woKrAmqjhtI92_ApGbfI6ujpEsIIPffCxcTyI-JJq437bNOl-xn6FDKwCoj7lKascq0DlfzwFsFw-VK9hIQV892mAGnGNsGtiOxTPLFHdzdFmJbnvjVrViSBHTz03o_AbFak7lf3_MyukipziJuY26I9KMpYo6mylTgo5epA6aNIsMfbU4iL0sXWOuHO_mSKc-JD9dqFeSqw1jpgzk8e7mH8ZtcESvUmPye3yMbewiK8Y9LNdoQ4paumsPzzkiSgpGYNMl72qmUcSPoC_Gy9LeqUEMs4NbU5UPM5so_TtvVjo24VGnPfH7auMOscXO6LMgyOIL6QfEUB18p5JRnVuKX2dNoa")}${escapeHtml(detectedFolders.slice(0, 5).join(__xT("29b")))}${detectedFolders.length > 5 ? `${__xT("HrksMTLsJKa")}${detectedFolders.length}${__xT("vA7AZb")}` : ''}${__xT("kiPnbWY7cBCj04NSNXFwtqGsD7a4FMDJIa6Es8hlJLdcZsw4DLUbwDD1OfIykUKOlK3T5D7Wm6M9iALxKES1HNAMhOIxC-uR7kxP9j5nyEwZSM4HA5XtBo0eGhlk7FRhxTIZms9YWB7yIOdOpa97eMGaX_Cf_aPZb3SW4bvYg_ikTzGV8Ru6XDnLcM5RZFBsU8p17Qlzv3xBoK3iGft67SzQrFXyyAAYwGS9QJcXHI9HljnEaxM1skXJL7KSsvhmtKhWYvtjG93hk0_T6_jmYYoSYvcsIEatC5uF0DHVpLnWKMLslKmXyOcAbK82nh9cKpx6MHyfFvQoX11UyKmTR_qi-2xtjkPqUFu-AsXBQ5E6p0DVvKWEg4B_CVwA8sLGvvLJ1h56vSqXuzYDu18wS-2GCrZr2tVLYM7MWjyWobTNSIaZ0IZHjS0pMuNCnXy_k3LByzES6apX8HeSZGhT51Y1IFndIPI6jGgJNKSQRyUoQb")}` : ''}${__xT("5tpbgvUj08thS_m44wSQlQ9yq50cRNGXvX5I7uUCn91AvmMOspDLcCwhxycaDI-Ft2IQvjub1TJJtczha4Lhvdiylk0ULGMQoU0aKWq4W1Piv6aSxF6CEQXs_8fuCMF_dzb3ClxyrJB_q0hvDfke_9wo8O-yQAgCpQjZC5NV2DPpwsS40ikZP8mUrJ9axZsAdhxxid8p5ISZzU0JeWM5JPs0Sk4JWB_J8kgi3VhgOvwkWLiXEJLYrzkKrgsS6-VGiEBMkLyHE3KAHSGhMyp0S3cjc3zv0wo4ELiTaMPAb6stD--ak0uSHNSnBltRqu1fqwZ2Gfquj1UyZ2wg4CPfbH5rCYX_E8Yg80W4iVXUTJyIMMzG6BbET6oH1OpN9mjxX-EyqAj0Qu-gFaCyNANtfGjQrqO-Kw8yu6T5gX2C9N_6ow8sf38N1vfRSLeeCNgNR1fHtWuMOthPwNwNFfFgYqOs_ATWXi-VH_FJ6c36vl_jP7LGfOoTik70TrQlLE_QLnx5g3hjGLtRQWYgE52QZd2dEJpww_YmHj6SYdlbrYieWsLC6XCOqL8erVotFhKt9dmc1ZoVY8QXOm1W6SwfJg4lULXx0al4Hn1gZ8dpTylhxYBsI8CcoWdebsi0HsryQvMn3rijwQ_1DhZNvUw9kTSPF-4Xxp7oHSVfykhuFnP0oKvIimlpFEvMvluB81t--WKpZBHA1EsAQMel3vVBVfEKCuWJYjh67B4DD39pmymAYpzTfAxRd_ObwsYGSqKWZpcyyeERsANwJDG_kkWxmL-jCoXH44THO14tsg1RQlxdbk_aJQ4N_t04XYvBWqdokuDYzLmsdCFTgiWOdXLD-Fm9e5AgRW8KQmLfUxP990abI4oVs9koHd82Md9abkB1f3pdxeNHgtDv1CDuEoaz67xEQh5wDLqnj_iJGEj_WRJsZ8gCE_2WnitFtsWt6tlGwnIbIIYIeEI8BTkrS54aijXfJm7Lh0P4kHSQ9iTaX0es1Yb8waUclFCV7beB91CizD_14eeaBrZwBnKeAu4OJHYtmO_xM5BNNJpqTDd_9VznFuJR3Hd_5Xg0CFl0LftyH0ulB2GIQedMuYnKwBPj-7daZHhRmcJe3jP")}`;
        return new Promise(async (resolve) => {
            let isResolved = false;
            let isMultiMode = false;
            await callGenericPopup(popupHtml, 2, null, {
                title: isFromZip ? `${__xT("BFxULYBAjZvhewzulS_BKyst")}${validFiles.length}${__xT("lL8n4LAcmkyqLb")}` : `${__xT("dEfxNBL33sOJkX4FP34dgW")}${validFiles.length}${__xT("lL8n4LAcmkyqLb")}`,
                okButton: __xT("LBCdrsZN3Y9"),
                cancelButton: __xT("g6NIXp"),
                wide: false,
                onOpen: (popup) => {
                    const dlg = popup.dlg;
                    if (!dlg)
                        return;
                    dlg.classList.add('tm-tag-assign-dialog');
                    dlg.style.maxHeight = '80vh';
                    dlg.style.maxHeight = '80dvh';
                    dlg.style.height = 'auto';
                    dlg.style.display = 'flex';
                    dlg.style.flexDirection = 'column';
                    dlg.style.width = '92vw';
                    dlg.style.maxWidth = '500px';
                    const body = dlg.querySelector('.popup-body');
                    if (body) {
                        body.style.maxHeight = 'calc(80vh - 16px)';
                        body.style.maxHeight = 'calc(80dvh - 16px)';
                        body.style.height = 'auto';
                        body.style.minHeight = '0';
                        body.style.flex = '0 1 auto';
                        body.style.display = 'flex';
                        body.style.flexDirection = 'column';
                        body.style.overflow = 'hidden';
                    }
                    const content = dlg.querySelector('.popup-content');
                    if (content) {
                        content.style.maxHeight = 'calc(80vh - 80px)';
                        content.style.maxHeight = 'calc(80dvh - 80px)';
                        content.style.height = 'auto';
                        content.style.minHeight = '0';
                        content.style.flex = '0 1 auto';
                        content.style.display = 'flex';
                        content.style.flexDirection = 'column';
                        content.style.overflow = 'hidden';
                        content.style.padding = '0 4px';
                        content.style.marginTop = '6px';
                    }
                    const tagSelect = dlg.querySelector('#tm-imp-tag-select');
                    const newTagWrap = dlg.querySelector('#tm-imp-new-tag-wrap');
                    const newTagInput = dlg.querySelector('#tm-imp-new-tag-input');
                    const singleWrap = dlg.querySelector('#tm-imp-singletag-wrap');
                    const multiWrap = dlg.querySelector('#tm-imp-multitag-wrap');
                    const multiToggleBtn = dlg.querySelector('#tm-imp-multitag-toggle');
                    const reselectBtn = dlg.querySelector('#tm-imp-reselect-btn');
                    const useZipNameBtn = dlg.querySelector('#tm-imp-use-zipname-btn');
                    const zipFolderCb = dlg.querySelector('#tm-imp-zip-folder-tags');
                    const applyKwCb = dlg.querySelector('#tm-imp-apply-kw');
                    const okBtn = dlg.querySelector('.popup-button-ok');
                    if (tagSelect) {
                        tagSelect.addEventListener('change', () => {
                            if (tagSelect.value === '__new__') {
                                newTagWrap.style.display = 'block';
                                if (newTagInput) {
                                    newTagInput.focus();
                                }
                            }
                            else {
                                newTagWrap.style.display = 'none';
                            }
                        });
                    }
                    if (useZipNameBtn && singleZipCleanName) {
                        useZipNameBtn.addEventListener('click', () => {
                            if (isMultiMode && multiToggleBtn) {
                                multiToggleBtn.click();
                            }
                            if (tagSelect) {
                                tagSelect.value = '__new__';
                                tagSelect.dispatchEvent(new Event('change'));
                            }
                            if (newTagInput) {
                                newTagInput.value = singleZipCleanName;
                                newTagInput.focus();
                            }
                        });
                    }
                    if (multiToggleBtn) {
                        multiToggleBtn.addEventListener('click', () => {
                            isMultiMode = !isMultiMode;
                            if (isMultiMode) {
                                singleWrap.style.display = 'none';
                                multiWrap.style.display = 'block';
                                multiToggleBtn.innerHTML = '<i class="fa-solid fa-list"></i>';
                                multiToggleBtn.title = __xT("pZEjJzyzJjLIn3ZEa8P");
                            }
                            else {
                                singleWrap.style.display = 'block';
                                multiWrap.style.display = 'none';
                                multiToggleBtn.innerHTML = '<i class="fa-solid fa-list-check"></i>';
                                multiToggleBtn.title = __xT("gFXy7Xc3l_BKq3jdKq11cT2U");
                            }
                        });
                    }
                    if (reselectBtn) {
                        reselectBtn.addEventListener('click', () => {
                            isResolved = true;
                            resolve(null);
                            const cancelBtn = dlg.querySelector('.popup-button-cancel');
                            if (cancelBtn)
                                cancelBtn.click();
                            setTimeout(() => { if (fileInput)
                                fileInput.click(); }, 120);
                        });
                    }
                    if (okBtn) {
                        okBtn.addEventListener('click', (e) => {
                            let targetTagIds = [];
                            let newTagName = null;
                            let newTagParentId = null;
                            if (isMultiMode) {
                                const checkedCbs = dlg.querySelectorAll('.tm-imp-multitag-cb:checked');
                                targetTagIds = Array.from(checkedCbs).map(cb => cb.value);
                            }
                            else {
                                if (tagSelect.value === '__new__') {
                                    const val = newTagInput ? newTagInput.value.trim() : '';
                                    if (!val) {
                                        e.preventDefault();
                                        e.stopImmediatePropagation();
                                        toastr.warning(__xT("bOyu-uBQivk9NKwVH89ASrVCyF2pZbjx6caqxuLzOz2dhp"));
                                        if (newTagInput)
                                            newTagInput.focus();
                                        return;
                                    }
                                    newTagName = val;
                                    const parentSel = dlg.querySelector('#tm-imp-new-tag-parent-select');
                                    newTagParentId = (parentSel && parentSel.value) ? parentSel.value : null;
                                }
                                else if (tagSelect.value) {
                                    targetTagIds = [tagSelect.value];
                                }
                            }
                            isResolved = true;
                            resolve({
                                confirmed: true,
                                targetTagIds,
                                newTagName,
                                newTagParentId,
                                applyKeywords: applyKwCb ? applyKwCb.checked : true,
                                useZipFolderTags: zipFolderCb ? zipFolderCb.checked : false
                            });
                        }, true);
                    }
                }
            });
            if (!isResolved) {
                resolve(null);
            }
        });
    }
    async function handleBatchThemeImport(files) {
        if (!files || !files.length)
            return;
        console.log(`[TM-TRACE] [IMPORT-START] files count=${files ? files.length : 0}`);
        let loading = false;
        const setLoading = flag => {
            if (flag !== loading)
                (flag ? showLoader : hideLoader)();
            loading = flag;
        };
        setLoading(true);
        try {
            const rawFiles = Array.from(files);
            const fileEntries = [];
            const invalidFiles = [];
            let detectedBackup = null;
            const byteLimit = 64 * 1024 * 1024;
            if (rawFiles.length > 2000 || rawFiles.reduce((sum, f) => sum + f.size, 0) > byteLimit) {
                throw new Error(__xT("-PGM3gguYceQf_Mkkxsj3DYPsRQVsKS8JlRBxqFpGNkCfg6jEbNvMvVwe4sRwMzlzyfn1p"));
            }
            let remaining = byteLimit;
            for (const file of rawFiles) {
                if (isZipFile(file)) {
                    try {
                        const JSZip = await getJSZip();
                        const zipData = (typeof file.arrayBuffer === 'function') ? await file.arrayBuffer() : file;
                        const zip = await JSZip.loadAsync(zipData);
                        const zipEntriesToRead = [];
                        zip.forEach((relativePath, entry) => {
                            if (entry.dir)
                                return;
                            if (relativePath.includes('__MACOSX/') || relativePath.split('/').some(p => p.startsWith('.'))) {
                                return;
                            }
                            if (relativePath.toLowerCase().endsWith('.json')) {
                                zipEntriesToRead.push({ relativePath, entry });
                            }
                        });
                        if (zipEntriesToRead.length === 0) {
                            invalidFiles.push({
                                file,
                                valid: false,
                                error: __xT("9f3tlGyx5-etj7dV3BiftfKLcjNIklnLty3D3k5If57RzdXrU6nQMixKsRRd8b")
                            });
                        }
                        for (const { relativePath, entry } of zipEntriesToRead) {
                            const parts = relativePath.split('/').filter(Boolean);
                            const name = parts.pop() || entry.name;
                            fileEntries.push({
                                file: { name }, entry, sourceZip: file.name,
                                zipFolderName: parts.at(-1), zipFolderPath: parts.join('/')
                            });
                        }
                    }
                    catch (zipErr) {
                        console.error(__xT("lj2WAZCkrdKHF0WtH9uUynvZ2K6DGEtotkyZ8TpdCoUCno4G8ZHfqV6CHx0hfxnPgcu8g7unLV9"), zipErr);
                        invalidFiles.push({
                            file,
                            valid: false,
                            error: `${__xT("eiHLTnZAGMqSjqX6XrmeKy0t")}${zipErr.message}`
                        });
                    }
                }
                else {
                    fileEntries.push({ file });
                }
                if (fileEntries.length > 2000)
                    throw new Error(__xT("GVLO-4x3VyVkK8n0CFgR7ylsCc6_uEE5IguQBZ0xlwkBSLYzxQHvF_PpwpTT9Nf-CSrcYzVZ"));
            }
            const parsedFiles = [];
            for (const { file, entry, sourceZip, zipFolderName, zipFolderPath } of fileEntries) {
                const maxBytes = Math.min(remaining, 16 * 1024 * 1024);
                let fileContent;
                if (entry) {
                    const { text, size } = await readZipText(entry, maxBytes);
                    remaining -= size;
                    fileContent = text;
                }
                else {
                    if (file.size > maxBytes)
                        throw new Error(__xT("JGzKlvGvFtOuWi_oouXFoi2BVHVFu32B2itJ_Rw6McypO0L0mrPqLd02Tt_"));
                    remaining -= file.size;
                    fileContent = await file.text();
                }
                try {
                    const parsed = JSON.parse(fileContent);
                    const filenameWithoutExt = file.name.replace(/\.json$/i, '').trim();
                    const isCustomBackup = parsed && (parsed._type === 'themeManager_customBackup' ||
                        (Array.isArray(parsed.themes) && parsed.settings && typeof parsed.settings === 'object') ||
                        (parsed._modules && parsed.settings));
                    const isSettingsBackup = parsed && typeof parsed === 'object' && !Array.isArray(parsed) &&
                        typeof parsed.main_text_color === 'undefined' &&
                        !parsed.themes &&
                        Object.keys(parsed).some(k => typeof k === 'string' && k.startsWith('themeManager_'));
                    if (isCustomBackup || isSettingsBackup) {
                        detectedBackup = parsed;
                        continue;
                    }
                    if (Array.isArray(parsed)) {
                        parsed.forEach((item, idx) => {
                            if (item && typeof item.main_text_color !== 'undefined') {
                                const internalName = (typeof item.name === 'string' && item.name.trim()) ? item.name.trim() : '';
                                const effectiveName = internalName || `${filenameWithoutExt}_${idx + 1}`;
                                item.name = effectiveName;
                                item.value = effectiveName;
                                parsedFiles.push({
                                    file,
                                    themeObject: item,
                                    valid: true,
                                    sourceZip,
                                    zipFolderName,
                                    zipFolderPath
                                });
                            }
                        });
                        continue;
                    }
                    if (parsed && Array.isArray(parsed.themes) && !parsed.settings) {
                        parsed.themes.forEach((item, idx) => {
                            if (item && typeof item.main_text_color !== 'undefined') {
                                const internalName = (typeof item.name === 'string' && item.name.trim()) ? item.name.trim() : '';
                                const effectiveName = internalName || `${filenameWithoutExt}_${idx + 1}`;
                                item.name = effectiveName;
                                item.value = effectiveName;
                                parsedFiles.push({
                                    file,
                                    themeObject: item,
                                    valid: true,
                                    sourceZip,
                                    zipFolderName,
                                    zipFolderPath
                                });
                            }
                        });
                        continue;
                    }
                    if (parsed && typeof parsed.main_text_color !== 'undefined') {
                        const internalName = (typeof parsed.name === 'string' && parsed.name.trim()) ? parsed.name.trim() : '';
                        const effectiveName = internalName || filenameWithoutExt || __xT("dSwGuwJ4fBPrqp");
                        parsed.name = effectiveName;
                        parsed.value = effectiveName;
                        parsedFiles.push({
                            file,
                            themeObject: parsed,
                            valid: true,
                            sourceZip,
                            zipFolderName,
                            zipFolderPath
                        });
                        continue;
                    }
                    invalidFiles.push({ file, valid: false, error: __xT("VcimDrBBG1KfY0LwcpBcXp") });
                }
                catch (err) {
                    invalidFiles.push({ file, valid: false, error: err.message });
                }
            }
            if (detectedBackup && parsedFiles.length === 0) {
                setLoading(false);
                if (typeof openCustomImportModal === 'function') {
                    toastr.info(__xT("Hf3Sd2Qkh19vcOQsyPVRs67ieBQq-tX1nzNpjNBU29kosVPs2RXzm3J94R_"));
                    await openCustomImportModal(detectedBackup);
                }
                else {
                    toastr.warning(__xT("Fo6k1L44LgiAX0iFzkyOHAHKkDjVG9T-Qt0_-zbIhOIFPU69MTIB2-7w7KTCAJhHsMReR0y477vAG_xJTgUZSa"));
                }
                return;
            }
            if (detectedBackup && Array.isArray(detectedBackup.themes)) {
                detectedBackup.themes.forEach((item, idx) => {
                    if (item && typeof item.main_text_color !== 'undefined') {
                        const internalName = (typeof item.name === 'string' && item.name.trim()) ? item.name.trim() : '';
                        const effectiveName = internalName || `${__xT("_8vG4TdaJUDULb")}${idx + 1}`;
                        item.name = effectiveName;
                        item.value = effectiveName;
                        parsedFiles.push({
                            file: { name: effectiveName },
                            themeObject: item,
                            valid: true,
                            sourceZip: null,
                            zipFolderName: null,
                            zipFolderPath: null
                        });
                    }
                });
            }
            console.log(`${__xT("6AH3Znewm3_53SDZwu4yGLIXDKHEpB4CEXCtbIhm79-kl4FFQCEBDoZkuCWAHkuLnWpUWARXlS4X0O6chk8Kp809unT5eh62")}${files.length}${__xT("G7ZYPbuTOk0cB6VPmEi1PGcXYObcYkax")}${parsedFiles.length}`);
            const validFiles = parsedFiles.filter(f => f.valid);
            if (invalidFiles.length > 0) {
                invalidFiles.forEach(f => {
                    console.error(`${__xT("GeztsOsJaYu-LIyQ2De6M_Hrpgk9lAbAD7AZ2qiNDfE6E3xyXehr9BLP-6XJ7WuNaUsDzw7tfnMzSYtb6hu")}${f.file.name}":`, f.error);
                });
            }
            setLoading(false);
            if (validFiles.length === 0) {
                toastr.error(__xT("pdRnUs3qOiU2SM4mCKKxCjjVY3xUod_-SWRbElZivwxb1susHWW"));
                return;
            }
            const importConfig = await showImportTagSelectionPopup(validFiles, invalidFiles);
            if (!importConfig) {
                return;
            }
            setLoading(true);
            let targetTagIds = importConfig.targetTagIds || [];
            const items = new Map(validFiles.map(item => [item.themeObject, item]));
            const importedThemes = await importThemes([...items.keys()], saved => {
                let allTags = structuredClone(loadThemeTags());
                if (importConfig.newTagName) {
                    const targetParentId = importConfig.newTagParentId || null;
                    let existingTag = allTags.find(t => t.name.toLowerCase() === importConfig.newTagName.toLowerCase() &&
                        (t.parentId || null) === targetParentId);
                    if (!existingTag) {
                        existingTag = {
                            id: Date.now().toString(),
                            name: importConfig.newTagName,
                            parentId: targetParentId,
                            themes: [],
                            keywords: []
                        };
                        allTags.push(existingTag);
                    }
                    if (!targetTagIds.includes(existingTag.id)) {
                        targetTagIds.push(existingTag.id);
                    }
                }
                const importedThemes = saved.map(t => ({ ...t, _zipFolderName: items.get(t).zipFolderName }));
                const detectedFolders = [...new Set(importedThemes.map(t => t._zipFolderName).filter(Boolean))];
                if (targetTagIds.length > 0 || (importConfig.useZipFolderTags && detectedFolders.length > 0)) {
                    const subtagsEnabled = isSubtagsEnabled();
                    if (importConfig.useZipFolderTags && detectedFolders.length > 0) {
                        let folderParentId = null;
                        if (subtagsEnabled) {
                            if (importConfig.newTagName && targetTagIds.length > 0) {
                                folderParentId = targetTagIds[0];
                            }
                            else if (targetTagIds.length === 1) {
                                folderParentId = targetTagIds[0];
                            }
                        }
                        const folderTagMap = new Map();
                        detectedFolders.forEach(folderName => {
                            let existingTag = allTags.find(t => t.name.toLowerCase() === folderName.toLowerCase() &&
                                (!folderParentId || (t.parentId || null) === folderParentId));
                            if (!existingTag) {
                                existingTag = {
                                    id: (Date.now() + Math.floor(Math.random() * 100000)).toString(),
                                    name: folderName,
                                    parentId: folderParentId,
                                    themes: [],
                                    keywords: []
                                };
                                allTags.push(existingTag);
                            }
                            folderTagMap.set(folderName, existingTag);
                        });
                        importedThemes.forEach(th => {
                            const folder = th._zipFolderName;
                            if (folder && folderTagMap.has(folder)) {
                                const tag = folderTagMap.get(folder);
                                if (!Array.isArray(tag.themes))
                                    tag.themes = [];
                                if (!tag.themes.includes(th.name))
                                    tag.themes.push(th.name);
                            }
                            else if (targetTagIds.length > 0) {
                                targetTagIds.forEach(tId => {
                                    const tag = allTags.find(t => String(t.id) === String(tId));
                                    if (tag) {
                                        if (!Array.isArray(tag.themes))
                                            tag.themes = [];
                                        if (!tag.themes.includes(th.name))
                                            tag.themes.push(th.name);
                                    }
                                });
                            }
                        });
                    }
                    else if (targetTagIds.length > 0) {
                        const targetTagIdSet = new Set(targetTagIds.map(String));
                        allTags.forEach(tag => {
                            if (targetTagIdSet.has(String(tag.id))) {
                                if (!Array.isArray(tag.themes))
                                    tag.themes = [];
                                const existingThemesSet = new Set(tag.themes);
                                importedThemes.forEach(th => {
                                    if (!existingThemesSet.has(th.name)) {
                                        tag.themes.push(th.name);
                                        existingThemesSet.add(th.name);
                                    }
                                });
                            }
                        });
                    }
                    saveThemeTags(allTags);
                }
            }, importConfig.applyKeywords !== false);
            if (!importedThemes)
                return;
            const successCount = importedThemes.length;
            const errorCount = validFiles.length - successCount + invalidFiles.length;
            const sourceZips = [...new Set(validFiles.map(f => f.sourceZip).filter(Boolean))];
            let summary = sourceZips.length > 0
                ? `${__xT("AIQs03hX9xGNFMGYa4R2kCUo9LKUQqRl_Xb")}${successCount}${__xT("-woDC_6A6TRwhe4V")}` : `${__xT("czbthAvz2RBuD5Nr-v5bgRzGmdP")}${successCount}${__xT("vA7AZb")}`;
            if (importedThemes.length > 0 && (targetTagIds.length > 0 || importConfig.useZipFolderTags)) {
                const finalTags = loadThemeTags();
                const assignedTagNames = finalTags.filter(t => targetTagIds.includes(String(t.id))).map(t => t.name).join(', ');
                if (assignedTagNames) {
                    summary += `${__xT("vebd-FZhvH8hBoYIkLn-0W")}${assignedTagNames}${__xT("u9b")}`;
                }
            }
            if (errorCount > 0) {
                summary += __xT("HkK81ykpSMDG98F6h0p") + errorCount + __xT("SA8bBgKe38UHynLv5DZjfhr1");
                toastr.warning(summary);
            }
            else {
                summary += __xT("HkyWA2phGqEkkfQnfLp");
                toastr.success(summary);
            }
        }
        catch (err) {
            console.error(__xT("N3FyYw2cdXZYs_y6AMi5ZuzXEaraj0lyGh54Hu_tMmUNJ47cvGqzj3LhACBcZ6KOCHsdDkuiMz8PXhbWePDdke_rZy9"), err);
            toastr.error(__xT("p47MTtolik9LV58X-w5NGZu5mdP") + (err.message || err));
        }
        finally {
            setLoading(false);
        }
    }
    return {
        showImportTagSelectionPopup,
        handleBatchThemeImport,
        getJSZip
    };
}
