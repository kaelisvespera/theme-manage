import { T as __xT } from "./textTable.js?v=2.9.3";
import { commitSettings, prepareSettings } from "./settings-data.js?v=2.9.3";
function onOutsideTap(root, outside, dismiss, signal) {
    const options = { signal, passive: true };
    let start;
    root.addEventListener('pointerdown', e => {
        start = e.isPrimary && e.button === 0 && outside(e)
            ? { x: e.clientX, y: e.clientY, id: e.pointerId } : null;
    }, options);
    root.addEventListener('pointercancel', () => { start = null; }, options);
    root.addEventListener('click', e => {
        const press = start;
        start = null;
        if (!press || !e.detail || e.button !== 0 || e.defaultPrevented)
            return;
        if (e.pointerId > 0 && press.id !== e.pointerId)
            return;
        if (Math.hypot(e.clientX - press.x, e.clientY - press.y) <= 10 && outside(e))
            dismiss();
    }, options);
}
export function bindDialog(dialog, dismiss = () => dialog.close()) {
    dialog.classList.add('tm-managed-dialog');
    const stop = e => e.stopPropagation();
    dialog.addEventListener('mousedown', stop);
    dialog.addEventListener('touchstart', stop, { passive: true });
    dialog.addEventListener('keydown', e => {
        if (e.key === 'Escape')
            e.stopPropagation();
    });
    onOutsideTap(dialog, e => {
        if (e.target !== dialog || !dialog.open)
            return false;
        if (dialog.classList.contains('tm-modal'))
            return true;
        const r = dialog.getBoundingClientRect();
        return e.clientX < r.left || e.clientX >= r.right || e.clientY < r.top || e.clientY >= r.bottom;
    }, dismiss);
}
export function withDismiss(hostPopup) {
    if (typeof hostPopup !== 'function')
        return hostPopup;
    return (content, type, input, options = {}) => hostPopup(content, type, input, {
        ...options,
        onOpen(popup) {
            if (popup.dlg instanceof HTMLDialogElement && options.allowEscapeClose !== false) {
                bindDialog(popup.dlg, () => {
                    if (typeof popup.completeCancelled === 'function')
                        popup.completeCancelled();
                    else
                        popup.dlg.querySelector('.popup-button-close, .popup-button-cancel')?.click();
                });
            }
            return options.onOpen?.call(this, popup);
        },
    });
}
export function watchPanel(panel, collapse) {
    const drawer = panel.closest('.drawer-content');
    if (!drawer)
        return;
    const controller = new AbortController();
    const { signal } = controller;
    const active = () => drawer.classList.contains('openDrawer') && panel.isConnected;
    const outside = e => {
        if (!active() || panel.contains(e.target) || !e.target.isConnected)
            return false;
        if (e.target.closest('dialog, .popup, [role="dialog"], .ui-widget, .select2-container, .select2-dropdown, #toast-container, .drawer-toggle, .drawer-icon'))
            return false;
        const other = e.target.closest('.drawer-content');
        return !other || other === drawer;
    };
    const protectDrawer = e => {
        if (outside(e) && !drawer.contains(e.target) && !drawer.classList.contains('pinnedOpen')) {
            e.stopPropagation();
        }
    };
    document.body.addEventListener('mousedown', protectDrawer, { signal });
    document.body.addEventListener('touchstart', protectDrawer, { signal, passive: true });
    onOutsideTap(document.body, outside, () => {
        if (!document.activeElement?.closest('dialog[open]'))
            collapse();
    }, signal);
    const root = document.documentElement;
    root.addEventListener('mousedown', e => {
        if (e.target !== root || e.isTrusted || e.detail || e.clientX || e.clientY)
            return;
        if (!active() || drawer.classList.contains('pinnedOpen'))
            return;
        e.stopPropagation();
        collapse();
    }, { capture: true, signal });
    panel.addEventListener('keydown', e => {
        if (e.key !== 'Escape' || e.isComposing || e.defaultPrevented || !active())
            return;
        if (e.target.closest('input, textarea, select, [contenteditable="true"]'))
            return;
        e.stopPropagation();
        e.preventDefault();
        collapse();
    }, { signal });
    return () => controller.abort();
}
export function sheet(title, html) {
    const dialog = document.createElement('dialog');
    dialog.className = 'tm-sheet';
    dialog.innerHTML = __xT("K1nhDkbNElpL46Zp6X7s5TbkA0GmdVwb4vNLOVvQPYnbN678C1SppKRwCx2RYMxJ0grwg4I6DhAIYrjvpa6lTR-5aQHp7kZAmfLnrELnarQXIaNByP2Uw91MeEGLrMDf-OBe_IZs8w0wjW5LwMmgV7AixHvzLw1mitjURfRdmeG2OgYJC1nJqhcxaOBjwqGRmpmoNpKuO92lDy5ONs6RTCfme1DP0rzy0TWhkZKXtIyPBLmHh1RslTqiw7w4-ZwpHtwA-C4qCqhACBlRC0_") +
        '<section>' + html + '</section><output role="status"></output>';
    dialog.querySelector('strong').textContent = title;
    dialog.setAttribute('aria-label', title);
    const $ = selector => dialog.querySelector(selector);
    const message = text => { $('output').textContent = text; };
    const header = $('header button');
    const close = () => dialog.close();
    bindDialog(dialog, close);
    header.addEventListener('click', close);
    const cleanup = [];
    dialog.addEventListener('close', () => {
        for (const fn of cleanup)
            fn();
        dialog.remove();
    }, { once: true });
    document.body.append(dialog);
    dialog.showModal();
    const viewport = window.visualViewport;
    if (viewport) {
        const fit = () => {
            dialog.style.setProperty('--tm-vh', viewport.height + 'px');
            dialog.style.setProperty('--tm-top', viewport.offsetTop + 'px');
        };
        fit();
        viewport.addEventListener('resize', fit);
        viewport.addEventListener('scroll', fit);
        cleanup.push(() => {
            viewport.removeEventListener('resize', fit);
            viewport.removeEventListener('scroll', fit);
        });
    }
    let busy = false;
    async function run(action) {
        if (!dialog.open || busy)
            return;
        busy = true;
        dialog.setAttribute('aria-busy', 'true');
        try {
            await action();
        }
        catch (error) {
            message(error.message || __xT("Ip_s-Ee4tOzV3ct8nE8HHh0sgHwvyJGy"));
        }
        finally {
            busy = false;
            dialog.removeAttribute('aria-busy');
        }
    }
    const on = (selector, action, type = 'click') => $(selector).addEventListener(type, e => run(() => action(e)));
    return { $, dialog, close, message, on, run, cleanup };
}
export function organize(names, { loadThemeTags, saveThemeTags, isSubtagsEnabled, afterSave }) {
    const snapshot = loadThemeTags();
    const before = JSON.stringify(snapshot);
    const tags = structuredClone(snapshot);
    const byId = new Map(tags.map(tag => [String(tag.id), tag]));
    const selected = new Set(names);
    const entries = tags.map(tag => {
        const parts = [tag.name];
        let parent = isSubtagsEnabled() && byId.get(String(tag.parentId ?? ''));
        while (parent && parts.length <= tags.length) {
            parts.unshift(parent.name);
            parent = byId.get(String(parent.parentId ?? ''));
        }
        return { tag, path: parts.join(' / '), count: (tag.themes || []).filter(n => selected.has(n)).length };
    });
    const { $, message, close, on } = sheet(names.length === 1 ? __xT("xVb4mKsFt4_uLb") + names[0] : __xT("kM2N-UahUeEWHl9vh0p") + names.length + __xT("vAVyaa"), __xT("qcvbb-v8MDccfrM45l0EPfX28nvbVdmKco9vbcBd9UwB11UMM9mVjg-Bd9K-8xptV4bNHVKJHizDjs9toXvECBhffiHMgYteVYDOE2jksKWb45g8d6z0ly_SUc_HwzIQFxuO-JrKjY3ZYf1MfVOF-FdS_ew28TLeomTlNfY3OHNuV7oBD-NUMb_zY8LMWrH4EWHMQH_G0cDKPWo87HSxdg3uft4atj27MJPrm6eDt_nI5ix7IC8cBZTSKi7sPCUXBpOZ_I5okuY31mc7CKI8UjnsnFrKThht20RM97lAb_ce4CAFNGeP42wDrBvkW1HmnU6N0mZPrGvFzdi24DIfcRSFHLRJQIHGr3GcDWYbGOOBqtQc_1w2H96RcaQksmjI3o4-3ixkHxiHsxgD9CQ4N29TddTNCauB1b4bmTkG9awfJKXUbOew3c857ZwxwF13mGaii3uniBy2G_6Tcnc8onOSiAAs5eDAzPk9PYKXdbe5Ai-qWLhLLMlJ6aprt9eNJAtvnaiSDoODXX88_t-iutShGQtnn38-Es8u3bM60wFr-dL55hYW_5ZoZQA_oJOb9UzE_ooVJcroFoXy0_zNRHVcxXs1JDduUsP8ec9yleh9And73Fvx-M4pcUXtEAnGCAOKj2heoF9LrhxUgaxFXQ2JEOr9bqU28R1CqdstMogE5Qw5Dg2l2otYI2KOJMx4OiMLdRnU0uMFScW0piktUJ9NQ5O2EePy-J9QQMUneGK8_XpiJZJMUx4yvSjxWQSJ0CWg6_VQlX6iu5-nds9KWuluas5Bu2OZnp43rVB_yy0W9NQaEmZu1eg27150_vrNI3ckq_siKhjVdRhkHqlmT3vapucst8lmoc34xqR3M4CEzuiFE4zdXwkESAL7fUv1jce697dSe5zP954FMKh_QVgX-XNL4EJC7nryYdZRreyIfzOyCKhMjRYRj1gpvQqk_SrPAluT4qdzGPwFHiaNFwFX9jF7bJTZvKQanaH_uYH1v3FDIY8ReSt-95sE1RqVrq1z-oqb5dfXhaCSxtjGcIMYFcZp8zDarFY-D0a66kADSjzMMRTxacvZZkAEn6pJEW0Hw_Ph6k7ahC-fepLB9GLzeqgJgBeDl_DgRIbiHtMNI2DRjiUABBDPU_X9CuBM6mjyflm_wIFT422lg7hxB7X5dfPXPireEhbb97q50ajRNhq3mW6wro5GB18bD5SNTa8_7APYPmhF9tYSKQPwrvpE6b7TZ5madR4jGM6rIKtafHvRmgaamSM9h0CdOyeefkse2D20RCRv55Jt1w6PceodfbJN-JY89A2udkn9muoXC5Bf2mQzPAK6o0xi2jBiYOWnRNLsCG3JBUxRu9ZscUNDx3s3JGy4ETT0Q0LCRv2ibyqVrhOUT6V2XQxm2xWV7Vw5qTswoTytDxOhaIqjoBqU6uTRbF2QE7CUHzucID3UIiUJQ8mobzbAJRetIO1BS6GdGOJjj0Ef5w9kobbCajtA4ClrUdZX3uKYxMEz8wD7pf6fX1q5KvZgFGiq5R1NrKJOtNPlxGQ7x0xidhyxowRq0fN8vUJe"));
    const from = $('#tm-move-from'), parent = $('#tm-tag-parent'), search = $('#tm-tag-search');
    parent.hidden = !isSubtagsEnabled();
    function addRow(entry) {
        const { tag, path, count } = entry;
        if (count)
            from.add(new Option(__xT("y2YEra") + path + __xT("IQBWM0lsJKa") + count + __xT("vAVyaa"), tag.id));
        if (!parent.hidden)
            parent.add(new Option(__xT("SjFAM-sFt4_uLb") + path, tag.id));
        const row = document.createElement('label');
        const check = document.createElement('input');
        check.className = 'tag-assign-cb';
        check.type = 'checkbox';
        check.dataset.id = tag.id;
        check.checked = names.length === 1 && count > 0;
        row.append(check, document.createTextNode(path + (names.length > 1 && count ? __xT("-wIPRFS9STVoW1x2") + count : '')));
        $('#tm-choices').append(row);
        Object.assign(entry, { row, check });
    }
    entries.forEach(addRow);
    function filter() {
        const term = search.value.trim().toLowerCase();
        for (const e of entries)
            e.row.hidden = !e.path.toLowerCase().includes(term);
    }
    search.addEventListener('input', filter);
    from.addEventListener('change', () => {
        for (const { tag, check } of entries) {
            check.disabled = String(tag.id) === from.value;
            check.checked = !from.value && names.length === 1 && tag.themes.includes(names[0]);
        }
        message(from.value ? __xT("1LmciQ6-LN502cam0wv42KND5vmtUt5s6SnpnPfoIyjKYYSPVrSAzdNpS8JI_jGKJ_qKaA6YoJYnaa") : '');
    });
    on('#tm-new-tag', () => {
        const name = search.value.trim();
        if (!name || name.length > 60)
            return message(__xT("bkTZD0IQsQd2A9svlZDhpCW_hfyFL-fQkAauNXbEu002f8sGBNcuCQXz"));
        const p = byId.get(parent.value);
        if (tags.some(t => t.name === name && (t.parentId || null) === (p?.id ?? null)))
            return message(__xT("HD7bWoPsb3p8NMDAlDt"));
        let id = 'tag_' + Date.now();
        while (byId.has(id))
            id += '_';
        const tag = { id, name, parentId: p?.id ?? null, themes: [], keywords: [] };
        tags.push(tag);
        byId.set(id, tag);
        const entry = { tag, path: p ? entries.find(x => x.tag === p).path + ' / ' + name : name, count: 0 };
        entries.push(entry);
        addRow(entry);
        entry.check.checked = true;
        search.value = '';
        filter();
        entry.row.scrollIntoView({ block: 'nearest' });
        message(__xT("iIR89UowVkAx7RtVEzUYUez7Fw1"));
    });
    on('#tm-save-tags', () => {
        if (snapshot !== loadThemeTags() || JSON.stringify(snapshot) !== before)
            return message(__xT("sTGX0zi7hsdiX7NRVhMww6LgWlbT7W"));
        const source = byId.get(from.value);
        if ((source || names.length > 1) && !entries.some(e => e.check.checked))
            return message(__xT("CxAQAmJkIeqeN3DAlDt"));
        const moving = source ? new Set(source.themes.filter(n => selected.has(n))) : selected;
        if (source) {
            const descendants = tags.filter(t => String(t.parentId) === from.value);
            if (descendants.some(t => t.themes.some(n => moving.has(n))))
                return message(__xT("Q0pwLVCu-wYktN4TakZoBS5BAIqReeRh3YQxif2l2NmSrS62xyZ4qb"));
            for (const e of entries.filter(e => e.check.checked)) {
                let p = e.tag;
                while (p) {
                    if (p === source)
                        return message(__xT("1uBFP59dW45bV611aWPuIdxIiczhYSFvOeTWSE9FyWU9ph82"));
                    p = byId.get(String(p.parentId ?? ''));
                }
            }
        }
        for (const { tag, check } of entries) {
            if (check.checked) {
                tag.themes = [...new Set([...tag.themes, ...moving])];
            }
            else if (tag === source || (!source && names.length === 1)) {
                const removed = tag.themes.filter(n => moving.has(n));
                tag.themes = tag.themes.filter(n => !moving.has(n));
                if (tag.keywords.length && removed.length)
                    tag.excludedThemes = [...new Set([...(tag.excludedThemes || []), ...removed])];
            }
        }
        saveThemeTags(tags);
        close();
        afterSave(names);
        toastr.success(__xT("B-QzbWCoS-3Dhi5vLJBuAjs24dbUjHn5lF1w5aks"));
    });
}
const keys = ['themeManager_favorites', 'themeManager_themeTags', 'themeManager_themeDayNightPairs',
    'themeManager_autoTheme', 'themeManager_tagFilterMode', 'themeManager_activeTagsFilters',
    'theme_manager_active_tag_path', 'themeManager_enableSubtags', 'themeManager_tagPillMode',
    'themeManager_sortSelect', 'themeManager_listMode', 'themeManager_pageSize',
    'themeManager_view', 'themeManager_gallerySize', 'themeManager_colorSteps', 'themeManager_colorFilter'];
const accountKey = 'themeManagePreferences';
const undoKey = 'themeManager_beforeAccountRestore';
function snapshot() {
    return Object.fromEntries(keys.map(key => [key, localStorage.getItem(key)]));
}
function validate(data) {
    if (!data || !keys.every(k => k === 'themeManager_colorFilter' || Object.hasOwn(data, k)))
        throw new Error(__xT("sZqhQ0CBwnOELFwNd_9"));
    if (new Blob([JSON.stringify(data)]).size > 256 * 1024)
        throw new Error(__xT("vunsOHlXE2SH8RexUlJ-xqNvga_wsJ7smtwL0JlzETrealPqlVN"));
    return prepareSettings(data, keys);
}
export function accountPanel() {
    const ctx = window.SillyTavern.getContext();
    const account = ctx.extensionSettings;
    const { $, message, on } = sheet(__xT("eaEwI6Xz34YEXQB7"), __xT("TBkFXDn0bdCni8HfwiN4GMukzZ_YwT5AyjZ-Ah1H_sVlI0t14VATBt3RHXuHwmr8aktRd7i19IidZSYIqP2Utw8YzyxhrnaGubA0tXuotyelMVCG14Fon-vkZdeKKTk0nr2klpGyPZumQK9YCfODfvF5K00_a0dpK-CT3RWkcnWWr9qroJ07ilUKEoUWsWd69LJctLN3wwZPnimYv_cZsYs268b8mXiQY4qigG5UOuHgGwgwU0xInQe0w-Arj5GqMIZ8kth4TTcEQ95v0MhSOeN8h4tUuYE7GiKRAJtfF8h0No4VJif4BtS0pZnJbTG1N3K-52ewqVHLyYX_Efs3Ti7OiSTiarbI6MqKYiEO06tN8SCi2j3pmIe-m_IKbtx0sAsNO1zQGd0thfvLhxs2sd4smRc7cpCSQ3zf_b5fCS_8GmURfWJYcrc1H0GUi7N_eZ9NF9fctc_WYgaD-Sy8X13qD2vwzV9-G5hFIr4P90zYWLGH5ru6t4rVIjsqZR0BAwcEAVDkclPQ_Mq5KIfna4P8oSfbfEFZeKHAU6Ge2PZN3w_D3g5zk0G8t5CjvoWiIJtsd58YGidCqqFXg1ZfN6gtyukRIyy-7QNx-kYhazIvg4Lo1MqaBbWafctR-FBjXFuA0c3erfbQCglZLE-EyaHoHw6qv7atyaHEiHgcgu42AAF4W50G4U56K-QF5Bx5u4TkmKw3ZnMBjPljkRIXcU2RnIaEgsg3f5aX-6xfNVPiQdQRUocm6t1QCI5L9h4TTdzV5hJl2GrBF8qPctHrq-E1cxJHCzwTyBYmtrAePqkG61HYEczYQvYuQp5PPgd7RHwdUZUVcSKujWc-lIQlvvGTjkDJwt_PcRwuugdTOzTbBsuX9yvtoEKEmSu69L5uL4auvqM5G3XeGFXEy3NKHUeG_KitS501zXJtCfu5aRjO1MOYbrJWVlc5ysNu9_qSfT5rdR0WFUAKVr6LQImjIn73RNivc8LF_iVJFjykkaTc2R_wQBsevMu-Rt0H0MKa5zG8MuD4_lSwaqCEW2eallZx-TUwqNFyfO9RrvXfOnC"));
    function refresh() {
        const saved = account?.[accountKey];
        $('#tm-account-date').textContent = saved ? __xT("TZuKn-Nh2QIWHl9vh0p") + new Date(saved.time).toLocaleString() : __xT("9l0pNtnjXYX-8j0m-vHKJa");
        $('#tm-account-read').disabled = !saved;
        $('#tm-account-undo').disabled = !localStorage.getItem(undoKey);
        $('#tm-account-save').disabled = !account || typeof ctx.saveSettingsDebounced !== 'function';
        if ($('#tm-account-save').disabled)
            message(__xT("ltqciHLMni-80SayIg-gXGbMlusuDz6hDOdNfX-86Om_l_tWpf44lD6OGdW_LmYE"));
    }
    refresh();
    on('#tm-account-save', () => {
        const data = snapshot();
        validate(data);
        if (!confirm(__xT("xz1RVkIkfQMptmrZE3eDS5-LujC2LtCprUD4HhQR-DtCcJNATgIveoX2O3epPV5qJRPJifPRjsTan72ZwB3hkR05hjfplp")))
            return;
        account[accountKey] = { time: Date.now(), data };
        ctx.saveSettingsDebounced();
        refresh();
        message(__xT("FFuIK-bTB9FpxHp1GGzzAiRbxO25MUliq_3sv4tvriv2mh82"));
    });
    function restore(undo) {
        const data = undo ? JSON.parse(localStorage.getItem(undoKey)) : account[accountKey].data;
        const entries = validate(data);
        if (!confirm(__xT("nsAeocKmHyLuPSlkM5JlNHH47yIr1lx-vp0oz13l7_YbN0zFya6epkaL6A7b-ktNtXAuRWCmrJhHKXG8Ojb")))
            return;
        if (!undo) {
            const before = snapshot();
            validate(before);
            localStorage.setItem(undoKey, JSON.stringify(before));
        }
        commitSettings(keys.map(key => [key, entries.get(key) ?? null]));
        if (undo)
            localStorage.removeItem(undoKey);
        location.reload();
    }
    on('#tm-account-read', () => restore(false));
    on('#tm-account-undo', () => restore(true));
}
