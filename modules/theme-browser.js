import { T as __xT } from "./textTable.js?v=2.9.3";
import { classify, families, isColorFilter, palette, sampleImage } from "./theme-palette.js?v=2.9.3";
import { sheet, accountPanel } from "./theme-tools.js?v=2.9.3";
import { metadata, readImages, remapImages } from "./preview-store.js?v=2.9.3";
const icon = (id, fa, tip) => '<button class="menu_button" type="button" id="tm-' + id +
    '" title="' + tip + '" aria-label="' + tip + '"><i class="fa-solid fa-' + fa + '"></i></button>';
export const toolbar = `
    <div class="tm-current">
        <div class="tm-now"><strong id="tm-current-name"></strong><small id="tm-current-bg"></small></div>
        ${icon('current-fav', 'star', __xT("Fk1b6IroNhQunkG1"))}
        ${icon('locate', 'location-crosshairs', __xT("j1n0CQroNhQunkG1"))}
        ${icon('current-preview', 'image', __xT("KYJw0zroNhQMkf4M"))}
        ${icon('current-link', 'link', __xT("KYJw0-rqFSW6zxDQ"))}${__xT("nas8At1jCpZutMvTTbNb-wCeepwwg-x5wn_ODdVV_2wQsuoGu4Gx_m56ycD2K8QApy00AQap6TFV3bcPSxCrbl4bS21z4Zmne6HgnKj5z67-u8dvQbXy_VSUVpsczkVPkRLTCDVNkxkXTXOmBVuoRjqkzgctymaDC0bc9b9tmWRTuBk80QJI5ZIugMJSc3Y2h55KnszObctSE_OcbiT0o5BBCGm6rvRxl5ys7lRMpCgoOca_GIYvFQOb4RAjjK4CYS2_l5HGBy2rp4JGIl1ZWkg4wLQl99e428mQqfrqNlJYdLcBHpDU0RrzKlIok9iQuQFABbRwnbq2iFukKy1nA8oyPCYfsIxofcwr-e931THdqUD7x10vv_0xhNdZBVFQvcaXm6fuBKpdfK3z22Kf1JNCRPBmtyLfZC_CSiGuLTbNBh9IRmAFGlNuOInRukjQSO5W2hAg0OTLPxwyNdPK-rGktLIygXIYtkbhUlXL_CuwvfmYnlBWUL5cLpDKnoVLYF2rFV3DXfwim_QI5xNyDc2Qg-Pkd_7uS6YZPV9Td5mkdT4apvBXPRM9tFE2s1-hhaLGFteRdCNLIBcyo7KChtVEFpk-zbRvmX-mDwQDwnIYbAYv15emL-g50kHhC7gKhG5t5ZFIiZJwfhiTcsvCGw_lRRmyCqwJAV_T9-3S0CIw9Kn92T5CNJojiXtZ5a3Du0pOs_LOneQqfej4h7C_iAa2uSqfi2WCIS89xS3SVSYwYvZKjbuPKMv5mnlX79hx4DlHmEDZ7a4SoRjmIkz3OUNQ1PO5omVAJMJnMVFf0ZVcP_JM82K3-wnX3VKyC3ClJaBfpdm8Uwmq85t3xLeWhr3z5tUo2ep43xGi_UVi6ATtfoLqLAoDaZBOxxwob8aJhSKcIU3jSzr0WZvTp-KzyJxMxY9MNWi4QLlcrLc0CSbRtZhkab7Z8hulfhPtsmsjRoQMmyXp9Gxnam3FATowrjIdec8zhqRZHDf7jsieeBp25TB34D-uSrnaRBrxreJxKm8bl9Dd9Zk8nwL13NpujZt3SG46RufdfgTx2Oe-zKhf7QDttvpACqdegxO14ybj05gtPCSwjuy7DihPNJ_hf6AYGzjaElQTu3JeFR_rH0t1HmVMYXbZOqUamR3q-QOmSeLZ58NQ2O-_1hApz6feQNBHIMfyCPAtZE35XzNtk6rcE0JC2c5rIc8izluvdbffMxJAMo1LTtj3TbeW8RQZX-iSav6Sgd6acs-bw2uS3Igkv8EzU1X_XjIf5WfiWAA8yi9iJ0fcHmX_JA7Zdg96PwO8t3EkZf0bXewoC3E6SvtMRaOOdMKWponxgMuWcMlgwHjXtZywb5-8EAOutHRMAZ2cJ-SRXmHn9r2TxKLMvGUa7nVyQmjQbvNhfshWvXCCJQenm9y7X-S7nOmExcC42SEVuZ3GPYUlQascK5lpjRv-iAM53IzvJD0oDepWPGnJoij4bwBrk_GN6X5c4aH96EoUUDm7RbQa1n7nSr6VC_y40c80nCnTpYmAg24cAOj4KjzbJKJAlec5ypaztHGo1zxUoldazkQSGLBUVULmVMWcszc2FD4z2c4nRb_75mRjAcmhbbJ-gXxltfDlvBljPCqTy9nn_TsXI-WdDh8B8A1PaqViqymLyy1NKc2IneUHQcqbpwnW0VRueKcnyNDVkpE9CbBTpVvrLTiYsJMostpbgUGPpi6hcsog3XIhzJ0z2I5oHGy8ZpgkngnK-YpwGA2I9Lq_wyWAW3GI4pNRt7h1zM-ByBVbxq5xUGipfYGhWG8E9-gDmoTkB1gaPF8tGmfK0NCcDrx8h59CVWkN4Toh32pGXf7SQa5mksBnGK0RQr3h8F7yCrDOVSyRQ4YwzQr9QfUlbVRlM-CkKVRaJ6bK0QFVfhzLLs_AKBxUo1ouNrn-zZ-qWO4HKgRSPuKytE-P4LlhjaLlQDsyfjgMRSquZldOsu9")}${icon('library', 'images', __xT("WzJkBKyz7DZ6L7DTBny"))}
        ${icon('account', 'cloud', __xT("eaEwI6Xz34YEXQB7"))}${__xT("3iLFkPwXCV9faC7z2NyB8VYndbCW4URSFSrbp4jID0A9P_yhuLhQGNl_lfOaWX2a9rJUKZhQ6-By0r7Nc2UjQ5H_6dTEgAGN5A4qInKmpKoA6HP_eWLVVGazGYZ1lvj74FVwRwmdub-kXlaCE4KHVeFI3qBTsHHSoMSnfzKrJmMqwdttmP5vHVTj7nfl1kf5lR3dzLWsQtOZmusWA1vJN0g-c9zR8yisCVD3n-Ojb9m7cAgcHlSs9YF-VeN")}`;
function css(rgb) {
    return rgb ? 'rgb(' + rgb.slice(0, 3).join(',') + ')' : '';
}
export function drawPreview(element, theme, rgb) {
    element.replaceChildren();
    const colors = palette(theme);
    const base = colors.background || colors.bot || colors.rgb;
    element.style.setProperty('--tm-surface', css(base));
    element.style.setProperty('--tm-swatch', css(rgb || colors.rgb));
    element.classList.add('tm-mini');
    for (const [text, fill] of [[__xT("oxXYr3Q_YUIsRhjk2JDrqLGDwlNqgW"), colors.user], [__xT("8JYY11awFyDpD6LEfLp"), colors.bot]]) {
        const line = document.createElement('span');
        line.textContent = text;
        line.style.backgroundColor = css(fill);
        const bg = fill || base;
        if (bg)
            line.style.setProperty('--tm-ink', bg[0] * 0.299 + bg[1] * 0.587 + bg[2] * 0.114 > 146 ? '#17191d' : '#fafafa');
        element.append(line);
    }
    const swatches = document.createElement('span');
    swatches.className = 'tm-swatches';
    for (const color of [colors.main, colors.quote, colors.user, colors.bot, rgb || colors.rgb]) {
        if (!color)
            continue;
        const dot = document.createElement('i');
        dot.style.backgroundColor = css(color);
        swatches.append(dot);
    }
    if (!swatches.childElementCount)
        swatches.textContent = __xT("h1qKOwfsUiN");
    element.append(swatches);
}
function localImage(filename) {
    const img = new Image();
    img.alt = filename;
    img.src = '/thumbnail?type=bg&file=' + encodeURIComponent(filename);
    return img;
}
const samples = {
    [__xT("qzuDip7B")]: '#df789b', [__xT("7EX6H8EZF0x")]: '#e7b878', [__xT("a7XPip7B")]: '#51a8aa', [__xT("Xwoqtp7B")]: '#9e80d1',
    [__xT("DXeAmQOYUiN")]: '#e7e8eb', [__xT("g5JAm8IZUiN")]: '#42454e',
    [__xT("QCJU7b")]: '#f1a5c2', [__xT("5uRU7b")]: '#dc5855', [__xT("GNDUAPG5")]: '#f2ae43', [__xT("V1JU7b")]: '#eddbb7', [__xT("glSU7b")]: '#9b6a51',
    [__xT("_1RU7b")]: '#63b58a', [__xT("CUeU7b")]: '#639be5', [__xT("O15U7b")]: '#a17ad5', [__xT("9C2U7b")]: '#fff', [__xT("3NoeaxG5")]: '#c5c8cd',
    [__xT("VtVU7b")]: '#878c98', [__xT("d0RU7b")]: '#22252b', [__xT("XxcGYB7U")]: 'transparent',
};
function colorChoices(mode) {
    return families.flatMap(([family, ...shades]) => mode === '6' ? [family] : shades);
}
function showColors(trigger, steps, filter, commit) {
    let mode = steps.value;
    const { dialog, $, close, message } = sheet(__xT("7sDWexwyXfa"), __xT("Xs5PFdMk2qIJ9MKCDuBVUgyBUkaMTrbz8qb2gBuaDyflCBsLkss05Zp0XuQo4pyLZwSBExYI48AzVezz6N5XwJMvzYbQY22aIpviVxELisMT7Lcz6hKsyD2h81Hy3lJ4J7RDO_McIRBzhqAqSzoz-7c3zzwLvHkHeeWBpSt0qfaSjIVr-5nroBbQKcOP7gXp0MM-PqGPzE9kQFx22Lt0gkdIyE4FqotpX18aABR9rCTZ-cmG37BkQW5wTBW5f-yyerql62_598z4ZRRgIWYAZIhxn5U8wplhxGjQWUC02vqXQOPROtLxWPxZuPjndl20lDU16qWWfXZIAzDXpXYW6VTDbRwq2G54xGSi6YLkECeS0aPrH7gKbgg4xWKSCcN73QSrAqnT2QL4G5HzKF4m0fP3GBbxPdOLTgluCXZQxRlKwT4AIlFVpN-h6PW_bXrBWvbWa66DtbWISix4toiNVHAQbGZKWl8zbZQ4CoYXoQXBAzqxro0HeCdC_9goCG_MtQNiOidVoN9VNXEwf0sGEyfF6Jx8lNFuRcsuNteHpfKfMwWpZLCwG-T3CuncTujD-ajA_FTFJ9NAt8BB_pgk6REHBbd5D-cyCvBUEd5UQnZAfrUxTjtLysJClsNgnpxttN92N1yyEXjsn8FYYMvIQw514IanLE5Z"));
    dialog.classList.add('tm-colors-sheet');
    trigger.setAttribute('aria-expanded', 'true');
    dialog.addEventListener('close', () => trigger.setAttribute('aria-expanded', 'false'), { once: true });
    const grid = $('.tm-color-choices');
    function draw() {
        for (const el of dialog.querySelectorAll('[data-mode]')) {
            el.setAttribute('aria-pressed', String(el.dataset.mode === mode));
        }
        grid.classList.toggle('tm-six', mode === '6');
        const choices = ['', __xT("XxcGYB7U"), ...colorChoices(mode)];
        message(choices.includes(filter.value) ? '' : __xT("Mq18uudZv5_WBb") + filter.value + __xT("FRt2iKMSgsk3EV1KywfykQtuI27q06_9qVpvAPj4Cjb"));
        const buttons = choices.map(name => {
            const button = document.createElement('button');
            button.type = 'button';
            button.dataset.shade = name;
            button.textContent = name || __xT("adzUChFOLuW");
            button.setAttribute('aria-pressed', String(name === filter.value));
            if (name)
                button.style.setProperty('--tm-shade', samples[name]);
            return button;
        });
        grid.replaceChildren(...buttons);
        grid.scrollTop = 0;
    }
    draw();
    dialog.addEventListener('click', event => {
        const button = event.target.closest('button');
        if (!button)
            return;
        if (button.dataset.mode) {
            if (mode === button.dataset.mode)
                return;
            mode = button.dataset.mode;
            commit(mode);
            draw();
        }
        else if (button.hasAttribute('data-shade')) {
            close();
            if (steps.value !== mode || filter.value !== button.dataset.shade)
                commit(mode, button.dataset.shade);
        }
    });
}
export function createBrowser({ panel, catalog, bindings, active, rerender, locate, favorite, beginBinding, removeBinding, getBgModule, isFavorite }) {
    const $ = id => panel.querySelector('#tm-' + id);
    const steps = $('steps'), filter = $('colors'), count = $('card-count'), toggle = $('view-switch');
    let gallery = localStorage.getItem('themeManager_view') === 'gallery';
    let collapsed = true, generation = 0, info = null, pending = null;
    const urls = new Set();
    const swatches = new WeakMap(), backgrounds = new Map();
    steps.value = localStorage.getItem('themeManager_colorSteps') === '12' ? '12' : '6';
    const size = localStorage.getItem('themeManager_gallerySize');
    count.value = ['4', '8', '12', '16'].includes(size) ? size : '8';
    function syncView() {
        toggle.textContent = gallery ? __xT("6FkQ9a") : __xT("q1Oocb");
        toggle.setAttribute('aria-pressed', String(gallery));
        count.hidden = !gallery;
        panel.classList.toggle('tm-gallery-view', gallery);
    }
    const mobileColor = $('mobile-color');
    function syncFilter() {
        mobileColor.querySelector('span').textContent = filter.value || __xT("adzUChFOLuW");
        mobileColor.classList.toggle('tm-filtered', Boolean(filter.value));
        mobileColor.style.setProperty('--tm-shade', samples[filter.value] || '');
    }
    function options(name) {
        const choices = colorChoices(steps.value);
        const select = [new Option(__xT("adzUChFOLuW"), ''), ...choices.map(color => new Option(color, color)), new Option(__xT("XxcGYB7U"), __xT("XxcGYB7U"))];
        if (name && name !== __xT("XxcGYB7U") && !choices.includes(name)) {
            const current = new Option(name, name);
            current.hidden = true;
            select.push(current);
        }
        filter.replaceChildren(...select);
        filter.value = name;
    }
    let preferred = steps.value;
    let chosen = localStorage.getItem('themeManager_colorFilter') || '';
    if (!isColorFilter(chosen))
        chosen = '';
    function remember(key, value) {
        try {
            localStorage.setItem(key, value);
        }
        catch {
            globalThis.toastr?.warning?.(__xT("lLndK_uWxovod2KnbkuDpjkwAjxUn4T-WD28PKAfDHU_GwWx_SMy58Q6-IK_Vp"));
        }
    }
    function selectColor(mode, name = chosen) {
        if (preferred !== mode) {
            preferred = steps.value = mode;
            remember('themeManager_colorSteps', mode);
            options(name);
        }
        if (name === chosen)
            return;
        chosen = name;
        for (const option of filter.options) {
            if (option.hidden) {
                option.remove();
                break;
            }
        }
        filter.value = name;
        remember('themeManager_colorFilter', name);
        syncFilter();
        rerender(true);
    }
    mobileColor.addEventListener('click', () => showColors(mobileColor, steps, filter, selectColor));
    syncView();
    options(chosen);
    syncFilter();
    toggle.addEventListener('click', () => {
        gallery = !gallery;
        localStorage.setItem('themeManager_view', gallery ? 'gallery' : 'list');
        syncView();
        rerender(true);
    });
    steps.addEventListener('change', () => selectColor(steps.value));
    count.addEventListener('change', () => {
        localStorage.setItem('themeManager_gallerySize', count.value);
        rerender(true);
    });
    filter.addEventListener('change', () => selectColor(steps.value, filter.value));
    function getInfo() {
        if (!pending)
            pending = metadata().catch(() => new Map()).then(data => {
                info = data;
                return data;
            });
        return pending;
    }
    function shade(name) {
        const fromImage = info?.get(name)?.rgb;
        if (fromImage)
            return fromImage;
        const bg = backgrounds.get(bindings[name]);
        if (bg)
            return bg;
        const theme = catalog.get(name);
        if (!theme)
            return null;
        if (!swatches.has(theme))
            swatches.set(theme, palette(theme).rgb);
        return swatches.get(theme);
    }
    function matcher() {
        const chosen = filter.value;
        if (!chosen)
            return null;
        const group = families.find(row => row[0] === chosen);
        const allowed = new Set(group ? group.slice(1) : [chosen]);
        return name => allowed.has(classify(shade(name)));
    }
    function release() {
        generation++;
        for (const url of urls)
            URL.revokeObjectURL(url);
        urls.clear();
    }
    function decorate(item, name) {
        const preview = document.createElement('button');
        preview.className = 'tm-preview-button';
        preview.type = 'button';
        preview.title = __xT("QexLftiVpxwWHl9vh0p") + name;
        preview.setAttribute('aria-label', preview.title);
        const rgb = shade(name);
        drawPreview(preview, catalog.get(name), rgb);
        const label = document.createElement('small');
        label.className = 'tm-swatch-label';
        label.textContent = classify(rgb);
        preview.append(label);
        item.prepend(preview);
    }
    function redraw() {
        release();
        if (collapsed || document.hidden || (!gallery && !filter.value))
            return;
        const token = generation;
        const list = gallery && (panel.querySelector('.tm-peek') || panel.querySelector('.theme-list'));
        const cards = list ? [...list.querySelectorAll('.tm-preview-button')] : [];
        const valid = () => token === generation && panel.isConnected;
        const missing = !info;
        getInfo().then(async (data) => {
            if (!valid())
                return;
            if (missing && data.size && filter.value)
                return rerender(false);
            if (!gallery)
                return;
            const entries = new Map(cards.map(card => [card.parentElement.dataset.value, card]));
            const names = [...entries.keys()].filter(name => data.has(name));
            if (!names.length)
                return;
            const blobs = await readImages(names);
            if (!valid())
                return;
            for (const [name, blob] of blobs) {
                const card = entries.get(name);
                const img = new Image();
                img.alt = '';
                const url = URL.createObjectURL(blob);
                urls.add(url);
                img.src = url;
                img.onerror = () => img.remove();
                card.querySelector('img')?.remove();
                card.prepend(img);
                card.querySelector('small').textContent = classify(shade(name));
                card.style.setProperty('--tm-swatch', css(shade(name)));
            }
        }).catch(() => { });
    }
    let previous;
    function update() {
        const name = active();
        const bg = Object.hasOwn(bindings, name) ? bindings[name] : '';
        const starred = isFavorite(name);
        const installed = catalog.has(name);
        if (previous && previous.name === name && previous.bg === bg &&
            previous.starred === starred && previous.installed === installed)
            return;
        previous = { name, bg, starred, installed };
        $('current-name').textContent = name || __xT("dSyqlKUAfBPrqp");
        $('current-name').title = name;
        $('current-bg').title = bg;
        $('current-bg').textContent = bg || __xT("dSwdEtpF00jvPa");
        $('current-fav').classList.toggle('tm-starred', starred);
        $('current-fav').setAttribute('aria-pressed', String(starred));
        $('current-fav').title = starred ? __xT("dkaivgEn1vm") : __xT("Fk1b6IroNhQunkG1");
        $('current-fav').setAttribute('aria-label', $('current-fav').title);
        for (const id of ['current-fav', 'locate', 'current-preview', 'current-link'])
            $(id).disabled = !installed;
    }
    async function preview(name) {
        try {
            const { managePreviews } = await import("./preview-manager.js?v=2.9.3");
            managePreviews({ name, catalog, drawPreview, bindings, sampleBackground, refresh });
        }
        catch {
            toastr.error(__xT("ZrK7S2r3siJH0oNfuMMxTHrvS_KT0KVcTTzjWDVGCjb"));
        }
    }
    async function refresh() {
        release();
        pending = null;
        info = null;
        await getInfo();
        if (gallery || filter.value)
            rerender(false);
    }
    async function sampleBackground(signal, progress) {
        const wanted = new Set(Object.keys(bindings).filter(n => catalog.has(n)).map(n => bindings[n]).filter(Boolean));
        backgrounds.clear();
        let done = 0;
        for (const filename of wanted) {
            if (signal.aborted || document.hidden)
                break;
            const image = localImage(filename);
            const cancel = () => image.removeAttribute('src');
            signal.addEventListener('abort', cancel, { once: true });
            try {
                await image.decode();
                if (signal.aborted)
                    break;
                const rgb = sampleImage(image);
                if (rgb)
                    backgrounds.set(filename, rgb);
            }
            catch { }
            finally {
                signal.removeEventListener('abort', cancel);
            }
            progress(++done, wanted.size);
        }
        if (gallery || filter.value)
            rerender(false);
        return backgrounds.size;
    }
    function background(name) {
        const file = Object.hasOwn(bindings, name) && bindings[name];
        if (!file)
            return beginBinding(name);
        const { $, dialog, message, on, close } = sheet(__xT("BZOvkxU2Q7qWHl9vh0p") + name, __xT("40oYu6Tu979PxKlVqgBNtDjN5tWpnCeqnQ4DLi6YvictYO4PlKzRkPUw4BmcsHHW2cc0K5ngfrDg-80dlyMN7Cx0gbpr8VNTqmWrq-eAOnzlR8z3l5Bx_kLr126J0EVlXsP_Ux9bBv6bo_N76qf4fwR617YE2wUGvO-NpPoSy5YNNW9RA2Xabv9tG3nRYDGe5Ff_STOABFUQegSMRpklcED2UliXEsx4Fonc94NMXhLmzdnFaHrmVsyFVI1bTD4ZFKF7qE5n32CLYN6enB7up4CgCW06b3ypbtqyv2q2hewTIOLlCxWYx-Tr15TJkh9ZER_qA5ZAhB1PjpwkssERnLBmcnNggwuYoDq6RMJR53t9bRKjzCEQF3JeWyuD6T6tZsHrEktmFE3z7Oa6fpAx4L23MIvd8pd8qLWJhcJgrkZJkB8mftlpxnQppIrtwN_qpxX6Xc-4qFKLNFKTRHBx7PdIoMrcd3KxxebQfwMI98_8ASci17c5S9rttVDSwMyF3yZ-687a14t5M3VD3QCUJnWzlTSPWgsYW1Q3k2aTY9rosNUj5abOzSJwT74TJaVAhLvUj_cGImnYVobHZVr0ZYmQgSS2esyoZ3GQurlVGuF_21i2PhV6ZwKcAWIR55sXaYghbtuMm_Ksb7u3L5l6fNZFPCJJgQiFGSUpo2xlFNHiyl4VWv6DxSkVNmKJ3cPR79AulxD5iQZJZsUSOPUpI1tS9S-fT-pZjVkiDxGbGUmfrnBFQiDvCAYG-oZVp_wMI8_"));
        $('#tm-bg-file').textContent = file;
        const image = localImage(file);
        image.onerror = () => { image.remove(); if (dialog.open)
            message(__xT("gDBdIpVuDzeEjQKUXVAHHQux-GQ5LTI-LJcbBa")); };
        $('#tm-bg-sample').append(image);
        getBgModule().then(host => {
            const files = host?.getSystemBackgroundEntries?.();
            if (dialog.open && files?.length && !files.some(entry => entry.filename === file)) {
                message(__xT("UaqskR4EOys8fdjAK7zr9zjkv9t-fQL7QgkPOIwY1cVxBsB2F4PDIn8a"));
            }
        }).catch(() => { });
        on('#tm-bg-change', () => { close(); beginBinding(name); });
        on('#tm-bg-remove', () => {
            if (bindings[name] !== file)
                return message(__xT("2zDeuQi7hsdiX7NRVhMww6LgWlbT7W"));
            removeBinding(name);
            close();
        });
    }
    $('current-fav').addEventListener('click', () => favorite(active()));
    $('current-link').addEventListener('click', () => background(active()));
    $('current-preview').addEventListener('click', () => preview(active()));
    $('library').addEventListener('click', () => preview(null));
    $('account').addEventListener('click', accountPanel);
    $('updates').addEventListener('click', () => {
        const { dialog } = sheet(__xT("Ogvi35n0Jw_3-FLQ"), __xT("vcqTXeawHEE3fExWj_0C2E8UbxTonDQB-ZTQQzZMzUBiOnR0RYkpDu3Vhn_vWlNxlOYLBvOj9biZ-LXLNPE7Qrks2XxLhn7kGcD9HfgWR_wSfLb45P5qddNimhjU9lSUXXe_MtOJnEgMAA-OqQ-CjNpbedWrQ4HtkW2ipqSsnoAQnxkbx9svfzk3UoF0yHWQBEOVUPbND7V5W5f-aqYWKkeEyJm-MOOBdThCFd87dL42YmrDHr0KjtGtXpDxoh485Izcjuf3KJ49_tdkYv-HAPlBICd6UsxrlqTDuxLCsozhMvIAz9nsye3Mq25l3pbrngUWcpGjT3kXeHLi-4B35bpohFrpmFEicLrZ4hZ8YKSin3P85BHFtEcBb32vTKM46kdCBCf7afY8xQRAYgoQOkl_CvfmZ7j_ImEanlqTj7Fcgt8DFzU1TE43A3as2bPzxC-NligyzN0laQzfF7xDRq8BwZHPGUfZGeoEOt8GFi-MJCNsJ-TTQy1WULozYaGEvNSYXk5LhEyihNSBSbd-ew4ns4JoeE5r4cLIHjRg8GWpYLnQiOls-83VEWBFJexYfE232Pth-JKp6g9enjJJ6VGMpuQAWTZxB2EG7g2qJxNQMU4cnvzgGMKWXHjTTIeskXFLSS8SGefIoxZYrzwnDid6fH4nd8QqjKq3eTSLWaFcM_5eKwOu1zWOPmy6xMLeAKxIPVqwaj2qlFIJM99wTrZ4aUE2pK7rwIuejr9FB_9z8bSMpi4KTxHwDRHRTxJq5-otYGtlelcw7tOKobxyqi3rPxZYutDZkZMY9CBnZy8j4SHDoyQObhRw9HNQf6oC9M-0cmIltnSvN0Ftfr4GQmkm1iQ8QpQmNeNrUqse8tC9uxNIUo7FJLlKWewB238vpMP7r0C-9fTJZ9y5IoOOt2HvqKKeYaZp5GMtC9qlesSbiJQLlFPOpv0a5ijobxvbpUdgTnbrYrH-tgpzIX2oHa6sljVu6W"));
        dialog.classList.add('tm-release-notes');
    });
    $('locate').addEventListener('click', () => locate(active()));
    $('return').addEventListener('click', () => locate(null));
    document.addEventListener('visibilitychange', redraw);
    window.addEventListener('pagehide', release);
    window.addEventListener('pageshow', event => { if (event.persisted)
        redraw(); });
    return {
        get gallery() { return gallery; },
        get size() { return Number(count.value); },
        get filtered() { return Boolean(filter.value); },
        update, matcher, background, preview, decorate, redraw, release,
        collapse(value) { collapsed = value; redraw(); },
        async remap(done) {
            try {
                const data = await getInfo();
                const changed = done.filter(({ from }) => data.has(from));
                if (changed.length)
                    await remapImages(changed);
                pending = null;
                info = null;
            }
            catch {
                toastr.warning(__xT("QlnVG6eCKjCtVWvi8G8b61HmeYE7qWsawPAWpsWdSaGiPh82"));
            }
        }
    };
}
export function guardList(root, inBatch) {
    let gesture;
    const hit = event => {
        const el = document.elementFromPoint(event.clientX, event.clientY);
        return el?.closest('button, .theme-item-name-text') || null;
    };
    root.addEventListener('pointerdown', event => {
        gesture = { id: event.pointerId, x: event.clientX, y: event.clientY, start: hit(event), canceled: !event.isPrimary };
    }, { passive: true });
    root.addEventListener('pointermove', event => {
        if (gesture?.id === event.pointerId && Math.hypot(event.clientX - gesture.x, event.clientY - gesture.y) > 9)
            gesture.canceled = true;
    }, { passive: true });
    root.addEventListener('pointercancel', () => { gesture = null; });
    root.addEventListener('pointerup', event => {
        if (!gesture || gesture.id !== event.pointerId)
            return;
        gesture.end = hit(event);
        gesture.time = performance.now();
    }, { passive: true });
    root.addEventListener('click', event => {
        if (!event.detail || inBatch()) {
            gesture = null;
            return;
        }
        const target = event.target.closest('button, .theme-item-name-text');
        if (!target || (gesture && (gesture.canceled || gesture.start !== target || gesture.end !== target ||
            performance.now() - gesture.time > 750))) {
            event.stopImmediatePropagation();
            event.preventDefault();
        }
        gesture = null;
    }, true);
}
