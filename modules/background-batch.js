import { T as __xT } from "./textTable.js?v=2.9.2";
export function initBackgroundEnhancements({ getRequestHeaders, showLoader, hideLoader, limitConcurrency, getBgModule, showRefreshNotification }) {
    const bgDrawer = document.getElementById('Backgrounds');
    if (!bgDrawer)
        return;
    const headerRow = bgDrawer.querySelector('.bg-header-row-1');
    if (!headerRow || document.getElementById('tm-bg-batch-toggle-btn'))
        return;
    let isBatchMode = false;
    const selectedBgs = new Set();
    const batchToggleBtn = document.createElement('button');
    batchToggleBtn.type = 'button';
    batchToggleBtn.id = 'tm-bg-batch-toggle-btn';
    batchToggleBtn.className = 'menu_button menu_button_icon';
    batchToggleBtn.title = __xT("5vkwf4IIUjlkYjr55BGF0uzIyMOB95z7B70D5QrXYV2niyQRCGWDgx6uxEgY4g_uHVm");
    batchToggleBtn.innerHTML = '<i class="fa-solid fa-list-check"></i>';
    headerRow.appendChild(batchToggleBtn);
    const actionsBar = document.createElement('div');
    actionsBar.id = 'tm-bg-batch-actions-bar';
    actionsBar.style.display = 'none';
    actionsBar.innerHTML = __xT("yHVwE83-yIPtrfuLXe-mKxA6rnos5G8_tB5bNvrGH1DLFLI87aGoMkGWi2WbASqVczgUHCCYJL5UvkgsML1nMaGRsRnsH1ZCM-sxxgeqQidGiDpFFtP-w0Vi-3IhK0fUuVWCbeq2lelYAlhVul77zkUH4HPNTPokd5aAYp-DRnjToovLCl0vFptWoeuQxyReI2YZQy_EIYhBiijw2r_fdfKs6YW9KoIAMrvwdoBW9YFT3xxscXjN21YRHSqmsa5RAJffWHnmsTkC-oMYGoEfFjR7DClxEs4Y3TI0EX2vQMBdTgi9OnydpRriRwkcqGpaMSxGcuqMQ9pG2lekq9rdoQSkcy3fiAr-lwbqPP0NVwv86eh7xz2qrMBUvcvUO9HsaX0G5W3KjZzGDNOxDtgGpn7XN2MARPrd_CdDEFV202n3qma1bjAUMRRPxlEjqi3xE_TP4tKjzQN0QIBFDfZsPszalTukmBtELTyCyf0MMeK5kM-2CPxrM8lvxEPbZlnz4gvQrtav6ByO3W-EFom_AQ1wEKwv85BfLsq_cSKZqt1G63r7pQYaDVglJZMpJfYZsuN-kDu7QxZZFNxQYBqUSigrHrNPFU3FCgHI6piwtKvGUKj1iroF0m66-gBtcaz07SglffymxYIHfT2uCItx5pc8GLI0gd1ilx9wpAB4qg4EU7jH-Wn7hYTKRsahmv4JiIAnrg03aRHBcG5ZyhXgU9rSylLjT61eAPjY18P3SHn0D8gPgVYxJAwBHNyX-CSpenxeWjx8d4yGAhP17CJi3UTeBZf1ERs2eyvJFL3C4R9EmVyFhSkBVt-Wp8fdhmNl0Ppsbm61_mb3Kgy91Wp");
    const bgTabs = bgDrawer.querySelector('#bg_tabs');
    if (bgTabs) {
        bgTabs.parentNode.insertBefore(actionsBar, bgTabs);
    }
    const selectAllBtn = actionsBar.querySelector('#tm-bg-select-all-btn');
    const deleteBtn = actionsBar.querySelector('#tm-bg-batch-delete-btn');
    const countSpan = actionsBar.querySelector('.tm-bg-count');
    const native = bgDrawer.querySelector('#bg_selection_mode_button');
    const supportsNative = !!(native && bgDrawer.querySelector('#bg_group_add_to_folder_button'));
    const nativeActive = () => supportsNative && native.classList.contains('active');
    const nativeFiles = () => new Set(Array.from(bgMenuContent.querySelectorAll('.bg_example.folder-group-selected[bgfile]:not([custom="true"])')).filter(el => el.getClientRects().length).map(el => el.getAttribute('bgfile')).filter(Boolean));
    function updateCount() {
        if (nativeActive()) {
            countSpan.textContent = __xT("2E-e42cGBFRy0CQy3XZTxqNvyQtxqiadHcTQIXETyADxTcJ1zjy");
            deleteBtn.disabled = deleting;
            return;
        }
        countSpan.textContent = selectedBgs.size > 0 ? __xT("-A4gxXKc") + selectedBgs.size + __xT("vAVyaa") : '';
        deleteBtn.disabled = deleting || selectedBgs.size === 0;
    }
    function injectCheckboxes(container) {
        if (!container)
            return;
        const tiles = container.matches('.bg_example') ? [container] : container.querySelectorAll('.bg_example');
        tiles.forEach(bgEl => {
            if (bgEl.querySelector('.tm-bg-batch-checkbox'))
                return;
            const bgFile = bgEl.getAttribute('bgfile');
            if (!bgFile)
                return;
            const cb = document.createElement('input');
            cb.type = 'checkbox';
            cb.className = 'tm-bg-batch-checkbox';
            cb.dataset.bgfile = bgFile;
            cb.checked = selectedBgs.has(bgFile);
            cb.addEventListener('change', (e) => {
                e.stopPropagation();
                if (cb.checked) {
                    selectedBgs.add(bgFile);
                    bgEl.classList.add('tm-bg-selected');
                }
                else {
                    selectedBgs.delete(bgFile);
                    bgEl.classList.remove('tm-bg-selected');
                }
                updateCount();
            });
            cb.addEventListener('click', (e) => { e.stopPropagation(); });
            bgEl.style.position = 'relative';
            bgEl.prepend(cb);
        });
    }
    const bgMenuContent = document.getElementById('bg_menu_content');
    const bgMutObs = new MutationObserver(records => {
        for (const record of records) {
            for (const el of record.addedNodes) {
                if (el.nodeType === 1)
                    injectCheckboxes(el);
            }
        }
    });
    batchToggleBtn.addEventListener('click', () => {
        if (nativeActive() || deleting)
            return;
        setMode(!isBatchMode);
    });
    function setMode(value) {
        isBatchMode = value;
        if (isBatchMode && bgMenuContent) {
            injectCheckboxes(bgMenuContent);
            bgMutObs.observe(bgMenuContent, { childList: true, subtree: true });
        }
        else {
            bgMutObs.disconnect();
        }
        batchToggleBtn.classList.toggle('active', isBatchMode);
        const bgTabsPanel = bgDrawer.querySelector('#bg_tabs');
        if (bgTabsPanel)
            bgTabsPanel.classList.toggle('tm-bg-batch-mode', isBatchMode);
        actionsBar.style.display = isBatchMode ? 'flex' : 'none';
        if (!isBatchMode) {
            selectedBgs.clear();
            bgDrawer.querySelectorAll('.tm-bg-selected').forEach(el => el.classList.remove('tm-bg-selected'));
            bgDrawer.querySelectorAll('.tm-bg-batch-checkbox').forEach(cb => cb.checked = false);
            updateCount();
        }
    }
    selectAllBtn.addEventListener('click', () => {
        const activeTab = document.querySelector('#bg_tabs .ui-tabs-panel[aria-hidden="false"]') ||
            document.querySelector('#bg_tabs .ui-tabs-panel:not([hidden])') ||
            bgMenuContent;
        if (!activeTab)
            return;
        if (!bgMenuContent || !(activeTab.contains(bgMenuContent) || bgMenuContent.contains(activeTab))) {
            return toastr.info(__xT("d8TSIN7X9jBms0g8C-oPlHkDmiovkje4C6b"));
        }
        const allBgEls = bgMenuContent.querySelectorAll('.bg_example[bgfile]');
        const allSelected = [...allBgEls].every(el => selectedBgs.has(el.getAttribute('bgfile')));
        allBgEls.forEach(el => {
            const bgFile = el.getAttribute('bgfile');
            const cb = el.querySelector('.tm-bg-batch-checkbox');
            if (allSelected) {
                selectedBgs.delete(bgFile);
                el.classList.remove('tm-bg-selected');
                if (cb)
                    cb.checked = false;
            }
            else {
                selectedBgs.add(bgFile);
                el.classList.add('tm-bg-selected');
                if (cb)
                    cb.checked = true;
            }
        });
        updateCount();
    });
    let deleting = false;
    if (supportsNative && bgMenuContent) {
        const syncNative = () => {
            const active = nativeActive();
            if (isBatchMode && !active)
                return;
            if (isBatchMode)
                setMode(false);
            batchToggleBtn.hidden = active;
            selectAllBtn.hidden = active;
            actionsBar.style.display = active ? 'flex' : 'none';
            updateCount();
        };
        new MutationObserver(syncNative).observe(native, { attributes: true, attributeFilter: ['class'] });
        syncNative();
    }
    deleteBtn.addEventListener('click', async () => {
        if (deleting || !bgMenuContent)
            return;
        const files = [...(nativeActive() ? nativeFiles() : selectedBgs)];
        if (!files.length)
            return toastr.info(__xT("f8iddpms9rH3dElFATPKrgyq-GQ5LTI-LJcbBa"));
        if (!confirm(__xT("-RXVTClhIsKazzMRcGsSgW") + files.length + __xT("DCtQdh7NrCf4_OeEc8rGy_NVwTMGjW54f4q1XPvRCjb")))
            return;
        deleting = true;
        updateCount();
        showLoader();
        try {
            const headers = new Headers(getRequestHeaders?.() || {});
            headers.set('Content-Type', 'application/json');
            const results = await limitConcurrency(5, files, async (bg) => {
                const response = await fetch('/api/backgrounds/delete', {
                    method: 'POST', headers, body: JSON.stringify({ bg })
                });
                if (!response.ok)
                    throw new Error('HTTP ' + response.status);
                const text = await response.text();
                if (text.trim().startsWith('{')) {
                    const data = JSON.parse(text);
                    if (data.error || data.ok === false || data.success === false)
                        throw new Error(__xT("HdVdl6LTn58"));
                }
                return bg;
            });
            const removed = new Set(results.filter(r => r.status === 'fulfilled').map(r => r.value));
            for (const el of bgMenuContent.querySelectorAll('.bg_example[bgfile]')) {
                if (removed.has(el.getAttribute('bgfile')))
                    el.remove();
            }
            for (const file of removed)
                selectedBgs.delete(file);
            const failed = files.length - removed.size;
            toastr[failed ? 'warning' : 'success'](__xT("0NqynMpBAQqaTkjLh0p") + removed.size + __xT("-woDCCmAeheJTCx2") + failed + __xT("R6gBk2UL"));
            if (removed.size) {
                const host = await getBgModule?.();
                const refresh = host?.getBackgrounds || host?.refreshSystemBackgroundEntries;
                if (refresh)
                    await refresh();
                else
                    showRefreshNotification?.();
            }
        }
        catch (err) {
            showRefreshNotification?.();
            toastr.error(__xT("s3kAr_pHtZ_kXPLziMvGYXCD458I_A6c6FJwtbks"));
        }
        finally {
            deleting = false;
            updateCount();
            hideLoader();
        }
    });
}
