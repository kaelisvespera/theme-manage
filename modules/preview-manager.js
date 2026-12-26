import { T as __xT } from "./textTable.js?v=2.9.0";
import { sheet } from "./theme-tools.js?v=2.9.0";
import { thumbnail, metadata, readImages, writeImages, exportPreviews, sourceImages } from "./preview-store.js?v=2.9.0";
export function managePreviews({ name, catalog, drawPreview, sampleBackground, refresh }) {
    const ui = sheet(name ? __xT("47NXn1iVpxwWHl9vh0p") + name : __xT("AUlir0XDo6x"), name ? __xT("e6RloI9pyi9PDmr9ES5_CoXi5RgQXtHT-p2z9PLZ2ta3KsGLMIhHKPMq1fUpEtPiEHYzkHAvoycPSA7L99rTU57pEzxfMTln7hQZRKdT9hViEY1aczBKtJt3kMgpMbPaO6kF1_St3uLQqOq6tu6MId7gGFS9ZQNx5rSMc-wqBFIrsFwuSVTeyw9TSg6vStlDsmiGPEQ4ZyAyzU3t6lmQWsJb2FWiHHBSx23MGyUYdDJztNzCDKV8K3qaocD8qQyoXobEsIo8YgUixgIyTLTob8DRrmLYMj_idqZjS4BsDg8P3PsjWeqlnb_LLTVcWymJ-1otK1WWQNSjbRvOghGQH2wl5m3c1Aa8lzvlqoD_qIpvNUvyX7_9Am33KjSwOT572-ju-VFIl-fZbiKch5FhMwJ7AeRKFQ7v5WXmvF7Urvk298pgb6847vy0xbgFBlmrnwub481e3FqBUR3NKWuhRe9mG449ZqbdtCbhL2Ma7zSVWOLCi2qKaKDIJKO29mx0ppMDOmLmtog0Rj2Bl7wnF9oo25aIqPX-h9YYm878gYJrM0UIDTfZgHhpWwYEiH7JOlq2OAWCTgBOeQHqzQaDJOXVs4GmpZZvlerhDQ0dYN9qOKx95MLKyMP70Qy3unYjzrUqaSiSlMYVHjO-aCLimTmPAGaC3v1ZvpcGeP5f3HZsgM6kWEirBeLIG17utMbHz7wZsvHMtV6OglsJTg4Yn52e231rnLRwSVbrRyXKDI5S4Z1ESL9k_YdpmE6yO0GYYqx0jooekyEVswVJ40cufRHHHS57-7IG8ebViabpSMhqrMBEkipsCTVbrrB8MB0ezUrW5B-kHlR01RjIv1J9S8Xy0WKHQsU6LGpLTTHT57ilKK7YOavFG8mmOkcQWr4lx_BNEwNQAR3hjlxV6cgh0xIamRasPp9XKdKRX2kjsdThHb_hFHsouKYzf3Fj54DeBb3v1OBObfrz1NRadQz_9h9ZUK9I7_zbKADGCmeQhwRWrRqc") : __xT("MzxPQeElAr9bsK4U_Qht2iYcXeZ_mTOpuC54l1c2AJt-y0NNUYmTtQ--3N4TEABuH7iLp89bKaC_4Vaw977rNog17LbugYqQiZPulBfn7BCAAzDHZabiEudAJLfVXUjvo1xtOXEgFiUBoJ34qgHsfXPY1T-uqsaOCpwzNC9D5aFKNE3v7n_LD2MRyr2_tO93sI8zYrA2uyOFZD49XwEwru5Ac_tGNoTheDTgptqlbDIdGgclgC8EGm8vVO8Mpb5q927WZJJMME_4Q-iirmGR5fKe1yo8P6-vgJNvrgvUHXQA3x_HjDZPglu4nfAMr790bDGaXZaaIaXby0Z7wf9fXiQLL3uDqYy7RY1xzuYLApk0XytJb2VlqLbQvID7lFoIxwwG_ugR-qsY20MvYUBA_1pCjHR7mu0phk3--s6kFr86mF1tvNhLvLdEX79SG8QNmfez2gSEN_Nvd_iIcTcYdGQ_3JvJMVSb9Ovgez2qHZsLJggJ2WD7fARpC3VAPWY0cGtlegjMQIkNnoamfGWYLc9n40Afb8QQh-D9TMkXV91J3PWFZM3pIh1_IOxHGJiJAIHyQ2XNYexCPiU_FltjxmpKNQFNrJxJO8Ts_yd3PH3zhGfNjY0NIWmpZBK1IZNMxUywnogOBbYpN5bBe5zYgEGPhMx9xwU1xKQYHIHeKqKBqOEY0_ta9dSuu199IfvHYmGtr9n2cDQlLorYkWP6kfWevyylSTF13n7pMghhha68JG_2z-jzc9EwdSYT3FmD9s-mb0l1XBD7W8y5tSP1DoiriSk2ZDE38Bfoe7U1EPzif1NLeQcVYanYPPkxeaiYbnO8PegWc0Lg2xpgCzNm1CqTfsjle6iyte8sSyBJ0u2tHizms8P-QmPtoGSy1odWRayjVjfsS4_kKQJ1mhrRY-_RjcPOL8uTndFLBZlaVVfPXStfRjfS709tWGsxiDKSk1wAPLnt7Mlyg7eD3VWHWdCJF8IbcPblWuAILSHv8tsxI1wkft33pt5CUoEjMSlioBYND7Tips9Xh6h5J1KnuxGMNagnPYzJ9xpNUcoSKKA1tnmNmhGBzNsGGskJZy06-4upMG5BIav4glGaQme_HeFJ4N7nnUTvbJ9hGvhPVavRwcf4vjAUGHJgIIFirhtG3Uo1Me7d7CQlAVvt3JyRcg4AGR8iD13myrXvDC_zmxzVtSdsANpxIo6ZPNX8o4CmYxfNZoJo9aWck7KQ4ifMry8dp-Iq-kbGN3DcL5EB48R6Hx7w0B9FNQWmtAwQoUjBwekW-qx-Se7j9jBteYTwGFB5m_q__4e2aWToJFjehsOXnvG0D9BAf6-6-CbRUSAbGwghZJWqhQW41IkXMGF5-UKoHRupw4cnMGtVJkZZ3LBRCGhByyaLbYjgJ4Nw29kAUVwviXaQX9w-4BzZtDnyBMeIB7QnOtSTrigy8Vve__aK3Qu3Uhyo2CX35A_yYgObhP9DPoKP1K2b_g5ETZyqzeoDCI5_bSIUYKB1rbzp40tKtCjIKur_dDLrUR6P3fGoghTLBn7kGHffpaV5GXlP7xaj9mjqKixbH9EY-C6oLim-Ex6WRq83zCh3DKFbE6PFULNbc6XBm-AeZpUO4pa0T0AsB2_Ni29c0x4lN4mmIjmgvtBNIQK0MUuPoHy59rZ7ErX7SLM2-_db4mk_iQt_RJ4H0ib6UPZPijHPOUosFBTYLffoBhZ2DeQFq0W_vZpsWSAStuW1_5tRELIORmaRZKUoAPArY8esuBHfxfqVvvmF4P-dn-Wn9TUnOmtT7PYKaBhvH6AVoe_9HX5yhYmoYV0hMhcmbVpWU_d0PyCfiL51RWYKuAKyrXc8cz8xXj5W24727qXQsaG4IpqhGPHaXXyQ37W8-dovhueMS4ibaN-tMg95xHGe8SAiuJK0RbbcoyKtyetl5Ee6Daf3HpJEjy-IhPmeqy-9MQ-W3MN4yDBGc_4xtqVBqfs1x17_tFmVnhN9ht8dRcLb27mpq0ugPNQPXdYfrXrcVNTjFUjfglz_kink0ztyz8fJf17n0JuvfJ8np87ExpLZ0anpJRfs8vkH9kwoZG-tNLNEuBwymePY_qsJZQl3gBQMfY8QDvFpw8dYTUVNZaZ68Tkf0F1r90UN1WAs7A95T0vf5jYqhQfLvoZT83iuAki3XbcZ6L7zx-BM4_Bzhl3ZU7ex2ayKj9mLPu5lwp0cHYttwZi5VaLyP-h_TesieAAcGKu61ZVR7VdMCCbKXppWCh7WnLDiwCvz4HRJEUtRfCnIwFq41iNei93VPr8_SSu7yggHRZrBCV_qoEjqmsKXokYuTgeO5gdnFqn_eX6yKktxEwISM5n9UiYC0f9kyfBrsVW5ghixKKIpEwrCYF-Hk94ranlsBraGk_zOZHX_dc0MdIoDVn7PnabYGoSFqwkhcegeAXuScb0xww2crN2gTK-W1q50tLvwIYJTNpfSy8nPtZzDJxE1go2toB4atzcnS7LgxPgO_U0KJeuz5MBoau3IM0Yj5VXeG00-I1AO4pgpa9WuzwqSLRETyAm2JMCM9DbYBzarBXiDqPaURCMJSAyDN-En67zPFlmqOXhXKYx0-f_8ueltkgFAwyg-R_-DAIowdof8J3uYIVMulceHzX7h8K_em2Blv1Tjg2Pdj5AlTPUBwCYXwyKIMCpiwBiuBaRX4OeEKUNIo7jwPqeoNpqFA0WzWXgbs_SNgxjZD9p1XIh3KEgMEugBs8PfM4mi4bJhvcIcRZytJXjcrPznvm17wfP5Uaa8UtvvzpIAV64PLpbxCcrKngvU3qD20su0hSFkluc3PLoPgTLM"));
    const { $, dialog, message, on, run, cleanup } = ui;
    const controller = new AbortController();
    cleanup.push(() => controller.abort());
    let url;
    const revoke = () => { if (url)
        URL.revokeObjectURL(url); url = null; };
    cleanup.push(revoke);
    if (name) {
        const card = $('#tm-large-card');
        const target = catalog.get(name);
        drawPreview(card, target);
        let ticket = 0;
        function display(blob) {
            revoke();
            card.querySelector('img')?.remove();
            $('#tm-clear').disabled = !blob;
            if (!blob)
                return;
            const img = new Image();
            url = URL.createObjectURL(blob);
            img.src = url;
            img.alt = name;
            card.append(img);
        }
        const first = ++ticket;
        readImages([name]).then(rows => {
            if (dialog.open && first === ticket)
                display(rows.get(name));
        }).catch(() => message(__xT("QlnVG6eCKjgDzdpB1OwlICHmIHTIq3DRISLiGtJ5SG3ZM482")));
        async function save(file) {
            const entry = file ? await thumbnail(file) : null;
            if (!dialog.open)
                return;
            if (!catalog.has(name))
                throw new Error(__xT("BNho4Qi7hsdiX7NRVhMww6LgWlbT7W"));
            ticket++;
            await writeImages([[name, entry]]);
            if (dialog.open)
                display(entry?.blob);
            await refresh();
            message(entry ? __xT("R1CfCQ72erAYWBOx") : __xT("vh2nDsW9Djnf-stOPqTsMZET2Iu"));
        }
        on('#tm-pick', () => $('#tm-upload').click());
        on('#tm-upload', async (e) => {
            const file = e.target.files[0];
            e.target.value = '';
            if (file)
                await save(file);
        }, 'change');
        on('#tm-clear', () => save(null));
        dialog.addEventListener('paste', e => {
            const file = [...(e.clipboardData?.files || [])].find(f => f.type.startsWith('image/'));
            if (file) {
                e.preventDefault();
                run(() => save(file));
            }
        });
        return;
    }
    let data, source;
    const list = $('#tm-image-list');
    const search = $('#tm-preview-search');
    const selected = new Set();
    let names = [];
    const shown = () => names.filter(n => n.toLowerCase().includes(search.value.trim().toLowerCase()));
    function render() {
        const results = shown();
        const fragment = document.createDocumentFragment();
        const show = start => {
            list.querySelector('button')?.remove();
            for (const n of results.slice(start, start + 50)) {
                const row = document.createElement('label');
                const check = document.createElement('input');
                check.type = 'checkbox';
                check.checked = selected.has(n);
                check.addEventListener('change', () => {
                    if (check.checked)
                        selected.add(n);
                    else
                        selected.delete(n);
                    status();
                });
                row.append(check, document.createTextNode(n + (source && data.has(n) ? __xT("-wIPRFS9STVoWLLz") : !catalog.has(n) ? __xT("-wIPRFS9OzloRsge") : '')));
                fragment.append(row);
            }
            if (results.length > start + 50) {
                const more = document.createElement('button');
                more.className = 'menu_button';
                more.textContent = __xT("5BoUDXDON-5tlNUcP3oYNW");
                more.onclick = () => show(start + 50);
                fragment.append(more);
            }
            list.append(fragment);
        };
        list.replaceChildren();
        show(0);
        status();
    }
    function status() {
        $('#tm-storage').textContent = (source ? __xT("sutHC04eqhY2BCx2") + names.length + ' / ' + source.names.length :
            __xT("tPfEDBKc") + data.size + __xT("lL8t6osFt4_uLb") + (Array.from(data.values()).reduce((total, r) => total + r.size, 0) / 1048576).toFixed(2) + ' MB') + __xT("-wIPRFS9STVoBtx2") + selected.size;
        for (const id of ['#tm-remove-images', '#tm-export-images', '#tm-restore-images'])
            $(id).disabled = !selected.size;
    }
    async function load(input = null) {
        data = await metadata();
        source = input;
        names = source ? source.names.filter(n => catalog.has(n)) : [...data.keys()];
        selected.clear();
        search.value = '';
        if (source)
            names.filter(n => !data.has(n)).forEach(n => selected.add(n));
        $('#tm-back-library').hidden = $('#tm-restore-images').hidden = !source;
        $('#tm-remove-images').hidden = $('#tm-export-images').hidden = Boolean(source);
        render();
    }
    search.addEventListener('input', () => { if (data)
        render(); });
    on('#tm-select-images', () => {
        const rows = shown();
        const remove = rows.every(n => selected.has(n));
        rows.forEach(n => remove ? selected.delete(n) : selected.add(n));
        render();
    });
    on('#tm-back-library', () => load());
    on('#tm-export-images', () => exportPreviews([...selected], data));
    on('#tm-remove-images', async () => {
        if (!confirm(__xT("_eBxCBiCv5_uLb") + selected.size + __xT("QgF8_JtSyoIRsR0jNt-RF9X07XkPUcnoSuwzJaks")))
            return;
        await writeImages([...selected].map(key => [key, null]));
        await refresh();
        await load();
        message(__xT("ljbs8HizfnDIngT-ar8"));
    });
    on('#tm-import-image', () => $('#tm-preview-file').click());
    on('#tm-preview-file', async (e) => {
        const file = e.target.files[0];
        e.target.value = '';
        if (file)
            await load(await sourceImages(file));
    }, 'change');
    on('#tm-legacy', async () => load(await sourceImages()));
    on('#tm-restore-images', async () => {
        const keys = [...selected];
        const overwrite = keys.filter(n => data.has(n)).length;
        if (!confirm(__xT("dxgrTlKc") + keys.length + __xT("-taUKFPiYkDSMO0OcMLY6X4sOtWrOa") + overwrite + __xT("IamSx9IdoVnXBVDVZEC")))
            return;
        const entries = [];
        let size = 0, failed = 0;
        for (const key of keys) {
            if (!dialog.open)
                return;
            try {
                const item = await thumbnail(await source.read(key));
                size += item.blob.size;
                entries.push([key, item]);
            }
            catch {
                failed++;
            }
            if (size > 32 * 1024 * 1024)
                throw new Error(__xT("fzjmbQZAoYl4Ay8WZ_5Vk8p1IzURhLdNizDcWF9ACjb"));
            if ((entries.length + failed) % 10 === 0)
                message(__xT("3kQ-H5O8JKa") + (entries.length + failed) + ' / ' + keys.length);
        }
        if (!dialog.open)
            return;
        if (entries.some(([n]) => !catalog.has(n)))
            throw new Error(__xT("LxmREF-_Kw_Vd8Qkrh23JzSy7k1uVnBobeGbBa"));
        await writeImages(entries);
        await refresh();
        await load();
        message(__xT("3kAwpXcTJKa") + entries.length + __xT("PP2X-g2eTlC8B9BhjiMSgW") + failed + __xT("vA7ccW"));
    });
    on('#tm-bg-colors', async () => {
        message(__xT("au3sE8ldJNNisC81xk1FRcp0e3duJirP-KKyuJMtXzx2p-Ue35bfk9Sx1TlZtVjbp0LqvpC8h7dj6anb"));
        const n = await sampleBackground(controller.signal, (done, total) => message(__xT("MzZ5p9oEBsCuLb") + done + ' / ' + total));
        message(__xT("3kQWraEaJKa") + n + __xT("NwJ2pZM1opbYmh06khlG6psORR4gOqmr0sIIGH4_FjrxNz_wHWW"));
    });
    run(() => load());
}
