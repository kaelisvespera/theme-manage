
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '..');
const title = '大头像卡片·生成测试·全名可见·无信封 v1.20';
const themes = Array.from({ length: 400 }, (_, i) => ({
    name: title + ' ' + String(i).padStart(3, '0'),
    custom_css: ':root{--fixture-theme:' + i + '}',
    main_text_color: 'rgba(40, 50, 60, 1)',
}));
const assetRoot = '/scripts/extensions/third-party/theme-manage/';
const media = '<meta name="viewport" content="width=device-width,initial-scale=1">';
const controls = '<div id="drawer" style="overflow:auto;height:600px"><div><select id="themes">' +
    themes.map(x => '<option>' + x.name + '</option>').join('') +
    '</select><div id="ui-preset-update-button"></div><div id="ui-preset-save-button"></div></div></div>';
const stub = String.raw`
window.nativeChanges = 0;
window.jQuery = window.$ = node => ({
    trigger: () => { if(node.id === 'themes') ++window.nativeChanges; },
    val: value => { if(node instanceof HTMLElement && value !== undefined) node.value = value; },
    data: () => null,
    each: () => {},
    on: () => {},
});
window.toastr = {success(){},error(){},info(){},warning(){}};
const themeOptions = document.getElementById('themes').options;
window.themeNames = Array.from(themeOptions, o => o.value);
window.fixturePowerUser = {
    theme: themeOptions[0].value, theme_fallback: themeOptions[0].value,
    theme_bindings: {characters:{}, groups:{}},
};
window.bindingFixture = {
    metadata: {theme: themeOptions[2].value}, id: 'chat', group: null,
    metadataWrites: [], settingsWrites: 0, missing: [], failSave: false,
};
if (new URLSearchParams(location.search).has('stale')) {
    window.fixturePowerUser.theme_fallback = 'Deleted startup default';
    window.bindingFixture.metadata = {theme:'Deleted startup binding'};
}
const events = {chat:[], ready:[]};
function syncThemeForCurrentContext() {
    const select = document.getElementById('themes');
    if (!window.fixtureTt) {
        select.selectedIndex = 2;
        window.fixturePowerUser.theme = select.value;
        return;
    }
    const pu = window.fixturePowerUser;
    const f = window.bindingFixture;
    const candidates = [f.id && f.metadata.theme,
        f.group ? pu.theme_bindings.groups[f.group] : pu.theme_bindings.characters['person.png'],
        pu.theme_fallback];
    for (const name of candidates) {
        if (!name) continue;
        if (Array.from(select.options).some(o=>o.value===name)) {
            select.value = name;
            pu.theme = name;
            return;
        }
        f.missing.push(name);
    }
}
events.chat.push(syncThemeForCurrentContext);
events.ready.push(syncThemeForCurrentContext);
window.syncThemeFixture = syncThemeForCurrentContext;
const eventSource = {
    events,
    on(type, fn){(events[type] ??= []).push(fn)},
    makeFirst(type, fn){(events[type] ??= []).unshift(fn)},
    async emit(type){for(const fn of events[type] ?? []) await fn()},
};
window.SillyTavern = {getContext: () => ({
    getRequestHeaders: () => ({'Content-Type':'application/json'}),
    powerUserSettings: window.fixturePowerUser,
    eventSource, eventTypes:{CHAT_CHANGED:'chat',APP_READY:'ready',CHARACTER_SELECTED:'character'},
    showLoader(){},hideLoader(){}, saveSettingsDebounced(){window.bindingFixture.settingsWrites++}, chatMetadata:window.bindingFixture.metadata,
    getCurrentChatId: () => window.bindingFixture.id, groupId:window.bindingFixture.group,
    characters:[{avatar:'person.png'}], characterId:0,
    async saveMetadata(){let f=window.bindingFixture; if(f.failSave)throw Error('mock save'); f.metadataWrites.push([f.id, structuredClone(f.metadata)]);},
})};
document.getElementById('themes').addEventListener('change', () => ++window.nativeChanges);
localStorage.setItem('themeManager_collapsed','false');
localStorage.setItem('themeManager_firstRunNotificationShown','true');
localStorage.setItem('themeManager_lastActiveTheme',document.getElementById('themes').options[1].value);
`;
async function run() {
    const browser = await chromium.launch({channel: process.env.TM_BROWSER_CHANNEL || 'msedge', headless:true});
    try {
        for (const [tt,width] of [[true,360],[true,412],[false,1024]]) {
            const page = await browser.newPage({viewport:{width,height:740}, hasTouch:tt, isMobile:tt});
            let reads = 0;
            let backendMode = 'normal';
            let deletedName = null;
            const errors = [];
            page.on('pageerror', e => errors.push(e.message));
            page.on('console', m => {if(m.type()==='error') errors.push(m.text());});
            await page.route('**/*', async route => {
                const url = new URL(route.request().url());
                if (url.hostname !== 'theme.fixture.test') return route.abort();
                const file = url.pathname;
                if (file === '/') return route.fulfill({contentType:'text/html; charset=utf-8',body: media + '<body>' + controls + '<script>' + 'window.fixtureTt=' + tt + ';' + stub + '</script><link rel="stylesheet" href="' + assetRoot + 'style.css"><script type="module" src="' + assetRoot + 'script.js"></script>'});
                if (file === '/scripts/power-user.js') return route.fulfill({contentType:'text/javascript',body:'export const power_user = window.fixturePowerUser;' + (tt ? 'export function applyGlobalTheme(name){ window.fixturePowerUser.theme_fallback=name; window.syncThemeFixture(); }' : '')});
                if (file === '/api/settings/get') {
                    reads++;
                    if (backendMode==='unavailable') return route.fulfill({json:{themes:null}});
                    return route.fulfill({json:{themes:backendMode==='valid-on-disk'?[...themes,{name:'On disk only'}]:themes.filter(t=>t.name!==deletedName)}});
                }
                if (file.startsWith(assetRoot)) {
                    const rel = file.slice(assetRoot.length);
                    if (/^(?:modules\/)?[\w-]+\.js$|^style\.css$/.test(rel)) {
                        return route.fulfill({contentType:rel.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8',body:fs.readFileSync(path.join(root,rel))});
                    }
                }
                return route.fulfill({status:404,body:''});
            });
            await page.goto('https://theme.fixture.test/');
            const items = page.locator('#theme-manager-panel .theme-list > .theme-item');
            const initial = await items.count() || (await items.first().waitFor(), await items.count());
            assert.equal(initial,35,'only first chunk before scrolling');
            assert.equal(reads,1,'one settings read at startup');
            assert.equal(await page.locator('#themes').inputValue(),themes[tt?0:1].name,'TT preserves native selection');
            const name = items.first().locator('.theme-item-name-text');
            assert.equal(await name.textContent(),themes[0].name);
            assert(await name.evaluate(el=>getComputedStyle(el).whiteSpace==='normal'&&el.scrollWidth<=el.clientWidth+1));
            if(tt) assert(await name.evaluate(el=>el.closest('.theme-item').querySelector('.theme-item-buttons').getBoundingClientRect().top>=el.getBoundingClientRect().bottom-1));
            await page.locator('#drawer').evaluate(el=>el.scrollTop=el.scrollHeight);
            await page.waitForFunction(()=>document.querySelectorAll('.theme-list > .theme-item').length===70);
            assert.equal(reads,1,'scroll does not reload settings');
            await items.nth(1).locator('.theme-item-name-text').click();
            await page.waitForFunction(()=>window.nativeChanges===1);
            assert.equal(await page.locator('#themes').inputValue(),themes[1].name);
            assert.equal(await page.locator('#custom-style').textContent(),themes[1].custom_css);
            assert.equal(await page.evaluate(async()=>{await window.SillyTavern.getContext().eventSource.emit('chat');return document.getElementById('themes').value;}),themes[tt?2:1].name,'TT preserves native chat binding; legacy selection remains unchanged');

            if (tt) {
                const states = await page.evaluate(async () => {
                    const ctx = SillyTavern.getContext();
                    const f = window.bindingFixture, pu = window.fixturePowerUser, n = window.themeNames;
                    f.settingsWrites = 0;
                    f.metadata = {theme:'Deleted chat theme', unrelated: 'keep'};
                    pu.theme_bindings.characters = {'person.png':n[3], 'other.png':'Deleted other character theme'};
                    await ctx.eventSource.emit('chat');
                    const chat = [pu.theme, f.metadata, f.metadataWrites[0], f.settingsWrites];
                    f.group = 'group';
                    f.metadata = {theme:n[4]};
                    pu.theme_bindings.groups = {group:'Deleted group theme', another:n[5]};
                    await ctx.eventSource.emit('chat');
                    const group = [pu.theme, f.metadata, pu.theme_bindings, f.settingsWrites];
                    f.id = null;
                    f.group = null;
                    pu.theme_fallback = 'Deleted default theme';
                    await ctx.eventSource.emit('ready');
                    return {chat, group, global:[pu.theme_fallback, f.settingsWrites], missing:f.missing};
                });
                assert.deepEqual(states.chat,[themes[3].name,{unrelated:'keep'},['chat',{unrelated:'keep'}],0]);
                assert.deepEqual(states.group,[themes[4].name,{theme:themes[4].name},{
                    characters:{'person.png':themes[3].name,'other.png':'Deleted other character theme'},
                    groups:{another:themes[5].name},
                },1]);
                assert.deepEqual(states.global,[themes[4].name,2]);
                assert.deepEqual(states.missing,[], 'valid native fallback applied without a stale binding toast');
                assert.equal(reads,4,'no added settings read when ordinary context is valid');

                await page.evaluate(() => { window.bindingFixture.id = 'no-binding'; window.bindingFixture.metadata = {}; });
                await items.nth(2).locator('.theme-item-name-text').click();
                assert.equal(await page.evaluate(() => Object.hasOwn(window.bindingFixture.metadata, 'theme')),false,
                    'picking a theme must not silently bind the chat');

                backendMode = 'valid-on-disk';
                const pre = await page.evaluate(async () => {
                    const f = window.bindingFixture;
                    f.id = 'still-valid'; f.metadata = {theme:'On disk only'};
                    await SillyTavern.getContext().eventSource.emit('chat');
                    return [f.metadata.theme, f.metadataWrites.length];
                });
                assert.deepEqual(pre,['On disk only',1],'temporary UI/catalog disagreement must not erase bindings');

                backendMode = 'unavailable';
                const failure = await page.evaluate(async () => {
                    const f = window.bindingFixture;
                    f.metadata = {theme:'Unverified'};
                    await SillyTavern.getContext().eventSource.emit('chat');
                    return [f.metadata.theme, f.metadataWrites.length];
                });
                assert.deepEqual(failure,['Unverified',1],'failed catalog fetch must never erase bindings');
                backendMode = 'normal';

                const race = await page.evaluate(async () => {
                    const nativeFetch = window.fetch;
                    let unblock, seen;
                    const started = new Promise(resolve => { seen = resolve; });
                    const waiting = new Promise(resolve => { unblock = resolve; });
                    window.fetch = async (...args) => {
                        if (args[0] === '/api/settings/get') { seen(); await waiting; }
                        return nativeFetch(...args);
                    };
                    const f = window.bindingFixture;
                    const previous = {theme:'Deleted previous chat theme'};
                    f.id = 'before'; f.metadata = previous;
                    const change = SillyTavern.getContext().eventSource.emit('chat');
                    await started;
                    f.id = 'after'; f.metadata = {theme:'Deleted next chat theme'};
                    unblock();
                    await change;
                    window.fetch = nativeFetch;
                    return [previous.theme, f.metadata.theme, f.metadataWrites.length];
                });
                assert.deepEqual(race,['Deleted previous chat theme','Deleted next chat theme',1],
                    'a late catalog response must not write to the old or new chat');

                const saveFailure = await page.evaluate(async () => {
                    const f = window.bindingFixture;
                    f.failSave = true;
                    const metadata = {theme:'Deleted theme with failed save', unrelated:'keep'};
                    f.metadata = metadata;
                    await SillyTavern.getContext().eventSource.emit('chat');
                    f.failSave = false;
                    return metadata;
                });
                assert.deepEqual(saveFailure,{theme:'Deleted theme with failed save',unrelated:'keep'},
                    'failed metadata persistence must leave the binding available for a retry');

                deletedName = themes[80].name;
                await page.evaluate(name => {
                    const f=window.bindingFixture, pu=window.fixturePowerUser;
                    f.metadata = {theme:name, unrelated:true};
                    pu.theme_fallback = window.themeNames[0];
                    pu.theme = name;
                    Array.from(document.getElementById('themes').options).find(o=>o.value===name).remove();
                },deletedName);
                await page.waitForFunction(() => !Object.hasOwn(window.bindingFixture.metadata,'theme') &&
                    window.fixturePowerUser.theme === window.themeNames[3]);
                assert.deepEqual(await page.evaluate(() => window.bindingFixture.metadataWrites.at(-1)),['after',{unrelated:true}]);
                deletedName = null;
            }
            const options = page.locator('#tm-list-mode-select');
            await options.selectOption('page');
            assert((await items.count())>0 && (await items.count())<400);
            const search=page.locator('#theme-search-box');
            await search.fill('399');
            await page.waitForFunction(()=>document.querySelector('.theme-item-name-text')?.textContent.endsWith('399'));
            assert.equal(await items.count(),1);
            if (tt) {
                await page.goto('https://theme.fixture.test/?stale');
                await page.waitForFunction(() => window.bindingFixture.metadataWrites.length === 1 &&
                    window.fixturePowerUser.theme_fallback === window.themeNames[0]);
                assert.equal(await page.evaluate(() => window.bindingFixture.missing.length),0, 'startup recovery applies a valid unbound theme');
            }
            assert.deepEqual(errors,[]);
            console.log('PASS',tt?'TT contract':'ST contract',width,'full name / lazy scroll / native theme event / context / pagination');
            await page.close();
        }
    } finally { await browser.close(); }
}
run().catch(error=>{console.error(error);process.exitCode=1;});
