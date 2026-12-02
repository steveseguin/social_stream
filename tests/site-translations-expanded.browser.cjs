const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const root = path.resolve(__dirname, '..');
const language = process.env.SITE_LANGUAGE || 'es';
const mime = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.ico':'image/x-icon'};
const server = http.createServer((req, res) => {
    let requested = decodeURIComponent(new URL(req.url, 'http://localhost').pathname).replace(/^\/beta\//, '/');
    let file = path.resolve(root, '.' + requested);
    if (file !== root && !file.startsWith(root + path.sep)) { res.writeHead(403); return res.end(); }
    if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
    if (!fs.existsSync(file)) { res.writeHead(404); return res.end(requested); }
    res.setHeader('Content-Type', (mime[path.extname(file)] || 'application/octet-stream') + '; charset=utf-8');
    res.end(fs.readFileSync(file));
});
function htmlFiles(directory) {
    return fs.readdirSync(directory, {withFileTypes:true}).flatMap(entry => entry.isDirectory() ? htmlFiles(path.join(directory,entry.name)) : entry.name.endsWith('.html') ? [path.join(directory,entry.name)] : []);
}
async function checkHeader(page) {
    const header = page.locator('.site-header');
    if (!await header.count()) return;
    const nav = page.locator('#ssn-site-nav');
    const picker = header.locator('.site-actions > [data-site-language-picker]');
    assert.equal(await picker.count(), 1, 'Language picker is outside the collapsible navigation');
    assert.equal(await picker.evaluate(el => el.nextElementSibling.classList.contains('site-theme')), true, 'Language precedes theme');
    const destinations = ['index.html', 'features.html', 'inspiration.html', 'download.html', 'guides.html', 'supported-sites.html', 'overlay-gallery.html', 'support.html'];
    for (const width of [1600, 1440, 1280, 1180, 1100, 1051, 1050, 768, 390, 320, 1600]) {
        await page.setViewportSize({width, height:1000});
        // Resize events can arrive after the viewport command completes.
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
        const menu = page.locator('.site-menu');
        assert.equal(await picker.isVisible(), true, 'Language remains visible at ' + width);
        const controls = await header.locator('.site-brand, .site-actions > :visible').evaluateAll(elements => elements.map(el => {
            const r = el.getBoundingClientRect();
            return {left:r.left,right:r.right,center:r.top + r.height / 2};
        }).sort((a,b) => a.left - b.left));
        assert.ok(controls.every(item => item.left >= 0 && item.right <= width && Math.abs(item.center - controls[0].center) < 1), 'Header controls fit and align at ' + width);
        for (let i=1;i<controls.length;i++) assert.ok(controls[i].left - controls[i-1].right >= 5, 'Header controls do not overlap');
        const links = nav.locator(':scope > a');
        assert.deepEqual(await links.evaluateAll(items => items.map(link => new URL(link.href).pathname.split('/').pop())), destinations);
        if (await menu.isVisible()) {
            await menu.click();
            assert.equal(await nav.isVisible(), true);
            for (const file of destinations) assert.equal(await nav.locator(':scope > a[href$="' + file + '"]').isVisible(), true, file + ' in expanded menu at ' + width);
            const active = nav.locator(':scope > a[aria-current="page"]');
            if (await active.count()) assert.equal(await active.evaluate(el => getComputedStyle(el).borderBottomWidth), '0px', 'No full-width active underline');
            await page.keyboard.press('Escape');
            assert.equal(await menu.getAttribute('aria-expanded'), 'false');
            await menu.click();
            await picker.locator('summary').click();
            assert.equal(await menu.getAttribute('aria-expanded'), 'false', 'Language menu closes navigation');
        } else {
            const layout = await nav.evaluate(el => {
                const box = el.getBoundingClientRect();
                return {left:box.left,right:box.right,items:Array.from(el.children).filter(item => !item.hidden).map(item => {
                    const r = item.getBoundingClientRect();
                    return {left:r.left,right:r.right,center:r.top + r.height / 2};
                }).sort((a,b) => a.left - b.left)};
            });
            assert.ok(layout.items.every(item => Math.abs(item.center - layout.items[0].center) < 1), 'Header stays on one row: ' + width);
            assert.ok(layout.items.every(item => item.left >= layout.left - 1 && item.right <= layout.right + 1), 'Header fits: ' + width);
            for (let i=1;i<layout.items.length;i++) assert.ok(layout.items[i].left - layout.items[i-1].right >= 19, 'Comfortable navigation spacing');
            assert.equal(layout.items.length, destinations.length, 'Every destination is visible at ' + width);
        }
        if (await picker.getAttribute('open') === null) await picker.locator('summary').click();
        const dropdown = await picker.locator('.site-language-options').boundingBox();
        assert.ok(dropdown && dropdown.x >= 0 && dropdown.x + dropdown.width <= width && dropdown.y + dropdown.height <= 1000, 'Language dropdown fits at ' + width);
        await page.keyboard.press('Escape');
        assert.equal(await picker.getAttribute('open'), null);
        assert.equal(await picker.locator('summary').evaluate(el => el === document.activeElement), true, 'Escape returns focus to language control');
    }
    for (let mode=0;mode<2;mode++) {
        const style = selector => page.locator(selector).evaluate(el => {
            const s=getComputedStyle(el);
            return {height:el.getBoundingClientRect().height,border:s.border,borderRadius:s.borderRadius,background:s.backgroundColor,color:s.color};
        });
        assert.deepEqual(await style('.site-language-picker summary'),await style('.site-theme'),'Matching theme and language controls');
        await page.locator('.site-theme').click();
    }
}
(async function () {
    await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
    const origin = 'http://127.0.0.1:' + server.address().port;
    const browser = await chromium.launch({headless:true});
    try {
        const context = await browser.newContext({viewport:{width:1440,height:1000}});
        await context.route('**/*', route => route.request().url().startsWith(origin) ? route.continue() : route.abort());
        const page = await context.newPage(), errors = [], failed = [], findings = [];
        page.setDefaultTimeout(10000);
        page.on('pageerror', error => errors.push(error.message));
        page.on('response', response => { if (response.url().startsWith(origin) && response.status() >= 400) failed.push(response.status() + ' ' + response.url()); });
        const selected = process.env.SITE_PAGES ? process.env.SITE_PAGES.split(',') : null;
        const files = htmlFiles(path.join(root,language)).filter(file => fs.readFileSync(file,'utf8').includes('name="ssn-site-translation"') && (!selected || selected.includes(path.relative(path.join(root,language),file).replace(/\\/g,'/'))));
        assert.ok(files.length, 'Build expanded translations first');
        for (const file of files) {
            const relative = path.relative(path.join(root,language),file).replace(/\\/g,'/');
            await page.goto(origin + '/beta/' + language + '/' + relative);
            await page.waitForLoadState('networkidle');
            assert.equal(await page.locator('html').getAttribute('lang'), language,relative);
            if (language === 'ar') assert.equal(await page.locator('html').getAttribute('dir'), 'rtl', relative);
            assert.equal(await page.locator('[data-site-language-picker]').count(),1,relative);
            if (['index.html', 'docs/ai-modes-guide.html', 'docs/services.html', 'docs/guides.html'].includes(relative)) await checkHeader(page);
            const picker = page.locator('[data-site-language-picker]');
            if (await picker.isVisible()) {
                await picker.locator('summary').click();
                assert.equal(await picker.locator('a[lang="en"]').isVisible(), true,relative);
                assert.ok((await picker.locator('a[lang="en"]').getAttribute('href')).endsWith('/beta/' + relative));
                await page.keyboard.press('Escape');
                assert.equal(await picker.getAttribute('open'),null);
            }
            const assets = await page.locator('img').evaluateAll((images, origin) => images.filter(image => image.src.startsWith(origin) && image.complete && image.naturalWidth === 0 && image.getAttribute('src') && image.getAttribute('src') !== '#').map(image => image.src), origin);
            if (assets.length) findings.push({page:relative,brokenImages:assets});
            for (const width of [390,1100,1440]) {
                await page.setViewportSize({width,height:1000});
                if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)) findings.push({page:relative,overflow:width});
            }
            if (relative === 'docs/games-gallery.html') {
                const sourcePaths = await page.locator('.game-actions a[href*="?demo"]').evaluateAll(links => links.map(link => link.pathname));
                assert.ok(sourcePaths.length > 10);
                assert.ok(sourcePaths.every(url => url.startsWith('/beta/games/') || url === '/beta/games.html'),JSON.stringify(sourcePaths));
                await page.locator('#game-connection > summary').click();
                await page.locator('#game-session').fill('translation-test');
                const target = await page.locator('.use-game').first().getAttribute('href');
                assert.match(target,/\/beta\/games\/.*session=translation-test/);
                await page.locator('#game-search').fill('luci');
                if (language === 'es') assert.equal(await page.locator('.game-card:visible').count(),1);
                if (language === 'es') assert.equal(await page.locator('#game-count').textContent(),'1 juego o interacción con el chat');
            }
            if (relative === 'docs/index.html') {
                const searchTerms = {es:'superposición', 'pt-br':'sobreposição', ru:'оверлей', fr:'superposition', de:'Über',
                    ja:'チャット', 'zh-cn':'聊天', 'zh-tw':'聊天', it:'impostazioni', pl:'ustawienia',
                    ko:'채팅', uk:'чат', ar:'الدردشة', tr:'sohbet', cs:'nastavení', th:'ข้อความ'};
                await page.locator('#search').fill(searchTerms[language]);
                await page.waitForFunction(() => document.querySelectorAll('#searchResults a').length > 0);
                const targets = await page.locator('#searchResults a').evaluateAll(links => links.map(link => link.pathname));
                assert.ok(targets.every(url => url.startsWith('/beta/' + language + '/docs/')),JSON.stringify(targets));
                const guideLabel = await page.evaluate(() => SSNSiteTranslate('Guide'));
                const metadata = await page.locator('#searchResults .search-result-meta').allTextContents();
                assert.deepEqual(metadata, targets.map(target => guideLabel + ' · ' + target.slice(('/beta/' + language + '/docs/').length)), 'Translated search-result labels: ' + language);
                const advanced = page.locator('#content a[href*="?file="]');
                assert.ok((await advanced.getAttribute('href')).includes('/beta/docs/index.html?file='));
                const additionalQueries = language === 'ja' ? ['音', 'ブラ'] : /^zh-/.test(language) ? ['聊'] : language === 'th' ? ['ขยาย', 'โอเพนซอร์ส'] : [];
                for (const query of additionalQueries) {
                    await page.locator('#search').fill('');
                    await page.waitForFunction(() => document.getElementById('searchResults').hidden);
                    await page.locator('#search').fill(query);
                    await page.waitForFunction(() => !document.getElementById('searchResults').hidden && document.querySelectorAll('#searchResults a').length > 0);
                    assert.ok(await page.locator('#searchResults a').count(), 'Localized search: ' + query);
                }
            }
            if (relative === 'docs/supported-sites.html') {
                await page.locator('.site-item').first().click();
                await page.waitForFunction(() => {
                    const text = document.getElementById('modalDescription').textContent.trim();
                    return Object.values(window.SSNSiteLanguage.strings).includes(text);
                });
                assert.ok((await page.locator('#modalIcon').getAttribute('src')).includes('/beta/sources/images/'));
                await page.keyboard.press('Escape');
            }
            if (relative === 'docs/settings.html') {
                await page.waitForFunction(() => document.querySelectorAll('#settings-root .setting-card').length > 100);
                const originalCount = await page.locator('#settings-root .setting-card').count();
                const query = language === 'es' ? 'voz' : await page.locator('#settings-root .setting-title').first().textContent();
                await page.locator('#setting-search').fill(query);
                const filteredCount = await page.locator('#settings-root .setting-card').count();
                assert.ok(filteredCount > 0 && filteredCount < originalCount, 'Translated settings search');
                await page.locator('#setting-search').fill('translation-test-no-such-setting');
                assert.equal(await page.locator('#settings-root .settings-empty').textContent(), await page.evaluate(() => SSNSiteTranslate('No settings match your filters.')));
                await page.locator('#tab-parameters').click();
                const totalParameters = await page.locator('#parameters-root .parameter-card').count();
                await page.locator('#parameter-search').fill('session');
                const visibleParameters = await page.locator('#parameters-root .parameter-card').count();
                assert.ok(visibleParameters > 0 && visibleParameters < totalParameters);
                const countText = await page.evaluate(values => SSNSiteTranslate('{0} of {1} parameters', values), [visibleParameters, totalParameters]);
                assert.ok((await page.locator('#parameter-target-context').textContent()).includes(countText));
            }
            if (relative === 'docs/overlay-gallery.html') {
                assert.doesNotMatch(await page.locator('#gallery-count').textContent(), /\{\d+\}/, 'Translated gallery count uses numbers');
                if (!(await page.locator('#gallery-setup').getAttribute('open'))) await page.locator('#gallery-setup > summary').click();
                await page.locator('#gallery-session').fill('translation-test');
                const targets = await page.locator('.gallery-open').evaluateAll(links => links.map(link => ({path:link.pathname,session:new URL(link.href).searchParams.get('session')})));
                assert.ok(targets.every(url => url.path.startsWith('/beta/') && !url.path.startsWith('/beta/' + language + '/') && url.session === 'translation-test'));
                await page.locator('[data-screenshot]').first().click();
                assert.equal(await page.locator('#gallery-lightbox').isVisible(),true);
                await page.keyboard.press('Escape');
            }
            console.log('Checked ' + relative);
        }
        await page.goto(origin + '/beta/docs/overlay-gallery.html');
        const totalOverlays = await page.locator('.gallery-card').count();
        assert.equal(await page.locator('#gallery-count').textContent(), totalOverlays + ' of ' + totalOverlays + ' overlays');
        await page.locator('#gallery-search').fill('no-such-overlay-count-check');
        assert.equal(await page.locator('#gallery-count').textContent(), '0 of ' + totalOverlays + ' overlays');
        await page.goto(origin + '/beta/docs/templates.html');
        const totalTemplates = await page.locator('.template-card:visible').count();
        assert.equal(await page.locator('#template-results').textContent(), totalTemplates + ' templates shown');
        await page.locator('#template-search-input').fill(await page.locator('.template-card h3').first().textContent());
        const filteredTemplates = await page.locator('.template-card:visible').count();
        assert.ok(filteredTemplates > 0 && filteredTemplates < totalTemplates);
        assert.equal(await page.locator('#template-results').textContent(), filteredTemplates + ' templates shown');
        assert.deepEqual(errors,[],'JavaScript errors');
        assert.deepEqual(failed,[],'Missing local resources');
        fs.mkdirSync(path.join(root,'.codex-tmp/site-translations'),{recursive:true});
        fs.writeFileSync(path.join(root,'.codex-tmp/site-translations/expanded-' + language + '-findings.json'),JSON.stringify(findings,null,2));
        console.log(JSON.stringify({pages:files.length,findings},null,2));
        assert.deepEqual(findings, [], 'Broken images or page overflow');
    } finally { await browser.close(); await new Promise(resolve => server.close(resolve)); }
})().catch(error => { console.error(error); process.exitCode=1; });
