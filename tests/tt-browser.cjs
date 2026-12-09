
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
window.fixturePowerUser = {theme: document.getElementById('themes').value};
const events = {chat:[]};
function syncThemeForCurrentContext() {
    const select = document.getElementById('themes');
    select.selectedIndex = 2;
    window.fixturePowerUser.theme = select.value;
}
events.chat.push(syncThemeForCurrentContext);
const eventSource = {
    events,
    on(type, fn){(events[type] ??= []).push(fn)},
    makeFirst(type, fn){(events[type] ??= []).unshift(fn)},
    async emit(type){for(const fn of events[type] ?? []) await fn()},
};
window.SillyTavern = {getContext: () => ({
    getRequestHeaders: () => ({'Content-Type':'application/json'}),
    powerUserSettings: window.fixturePowerUser,
    eventSource, eventTypes:{CHAT_CHANGED:'chat',CHARACTER_SELECTED:'character'},
    showLoader(){},hideLoader(){}, saveSettingsDebounced(){}, chatMetadata:{},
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
            const errors = [];
            page.on('pageerror', e => errors.push(e.message));
            page.on('console', m => {if(m.type()==='error') errors.push(m.text());});
            await page.route('**/*', async route => {
                const url = new URL(route.request().url());
                if (url.hostname !== 'theme.fixture.test') return route.abort();
                const file = url.pathname;
                if (file === '/') return route.fulfill({contentType:'text/html; charset=utf-8',body: media + '<body>' + controls + '<script>' + stub + '</script><link rel="stylesheet" href="' + assetRoot + 'style.css"><script type="module" src="' + assetRoot + 'script.js"></script>'});
                if (file === '/scripts/power-user.js') return route.fulfill({contentType:'text/javascript',body:'export const power_user = window.fixturePowerUser;' + (tt ? 'export function applyGlobalTheme(){}' : '')});
                if (file === '/api/settings/get') {reads++;return route.fulfill({json:{themes}});}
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
            const options = page.locator('#tm-list-mode-select');
            await options.selectOption('page');
            assert((await items.count())>0 && (await items.count())<400);
            const search=page.locator('#theme-search-box');
            await search.fill('399');
            await page.waitForFunction(()=>document.querySelector('.theme-item-name-text')?.textContent.endsWith('399'));
            assert.equal(await items.count(),1);
            assert.deepEqual(errors,[]);
            console.log('PASS',tt?'TT contract':'ST contract',width,'full name / lazy scroll / native theme event / context / pagination');
            await page.close();
        }
    } finally { await browser.close(); }
}
run().catch(error=>{console.error(error);process.exitCode=1;});
