'use strict';
// Rebuild the static, crawlable cards after changing docs/data/overlay-gallery.json.
const fs=require('fs'),path=require('path');
const root=path.resolve(__dirname,'..');
const escape=value=>String(value).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');

if (process.argv.includes('--directories')) {
  buildDirectories().catch(error => { console.error(error); process.exitCode = 1; });
} else {
  buildCards();
}

async function buildDirectories() {
  const {chromium} = require('playwright');
  const browser = await chromium.launch({args: ['--renderer-process-limit=2', '--num-raster-threads=2']});
  try {
    const page = await browser.newPage({offline: true});
    const errors = [];
    page.on('pageerror', error => errors.push(error));
    const studioFile = path.join(root, 'overlays/index.html');
    // Classic template scripts register their designs before their load event.
    // Record the actual source file for each new ID, including generated families.
    await page.addInitScript(() => {
      window.designSources = {};
      let registered = 0;
      document.addEventListener('load', event => {
        const file = event.target.src && event.target.src.match(/\/templates\/([\w-]+\.js)(?:\?|$)/);
        if (!file || event.target.tagName !== 'SCRIPT' || !window.SSO) return;
        const designs = SSO.list();
        for (; registered < designs.length; registered++) window.designSources[designs[registered].id] = file[1];
      }, true);
    });
    // Load the actual registry and asset paths without starting the gallery's live previews.
    await page.route('**/gallery.js*', route => route.abort());
    await page.goto(require('url').pathToFileURL(studioFile).href);
    const designs = await page.evaluate(() => SSO.list().map(def => {
      const presets = def.presets.filter(preset => !def.directOnly || preset.gallery).map(preset => {
        const query = new URLSearchParams(SSO.presetQuery(def, preset));
        // These four random draws use "session" as a local draw-history name.
        // Only the name authored in the public preset belongs in its link.
        if (!['numberdraw', 'spinner', 'carddraw', 'listdraw'].includes(def.id) ||
            !preset.values || query.get('session') !== preset.values.session) {
          query.delete('session');
        }
        query.delete('password');
        return { name: preset.name, query: query.toString(),
          image: preset.thumbnail || StudioCollections.poster(def.id, preset.name),
          size: StudioCollections.metadata(def, preset, SSO.readConfig(def, ''), false).describe().size };
      });
      return { id: def.id, name: def.name, description: def.description, size: def.size, source: window.designSources[def.id],
        category: SSO.CATEGORIES.find(category => category.id === def.category).label,
        presets, directOnly: def.directOnly };
    }));
    await page.addScriptTag({path: path.join(root, 'games/catalog.js')});
    const games = await page.evaluate(() => window.SSNGamesCatalog);
    if (errors.length) throw errors[0];
    if (!designs.length || !games.length) throw new Error('Missing overlay or game catalog');
    const byName = (a, b) => a.name.localeCompare(b.name, 'en');
    const publicDesigns = designs.filter(d => !d.directOnly || d.presets.length).sort(byName);
    await require('./build-studio-designs.cjs')(publicDesigns, new Set(designs.map(d => d.id)), browser, page);
    const designRows = publicDesigns.map(d => {
      const links = d.presets.map(p => `<a href="editor.html?${escape(p.query)}">${escape(p.name)}</a>`).join(', ');
      return `<li id="design-${escape(d.id)}"><a href="editor.html?t=${encodeURIComponent(d.id)}"><b>${escape(d.name)}</b></a> &middot; ${escape(d.description)} <a href="${encodeURIComponent(d.id)}/index.html" aria-label="${escape(d.name)} design page">Design page</a>${links ? '<br>' + links : ''}</li>`;
    });
    const gameRows = games.sort((a, b) => a.title.localeCompare(b.title, 'en')).map(g => {
      const href = g.demo ? '../' + g.path.split('?')[0] + '?demo' : g.image;
      return `<li><a href="${escape(href)}">${escape(g.title)}</a> &middot; ${escape(g.description)}</li>`;
    });
    writeDirectory(studioFile, designRows);
    writeDirectory(path.join(root, 'docs/games-gallery.html'), gameRows);
  } finally {
    await browser.close();
  }
}

function writeDirectory(file, rows) {
  const source = fs.readFileSync(file, 'utf8');
  const range = /<!-- DIRECTORY_START -->[\s\S]*?<!-- DIRECTORY_END -->/;
  if (!range.test(source)) throw new Error('Missing directory in ' + file);
  const block = ['<!-- DIRECTORY_START -->', '<ul>', ...rows, '</ul>', '<!-- DIRECTORY_END -->'];
  fs.writeFileSync(file, source.replace(range, () => block.join(source.includes('\r\n') ? '\r\n' : '\n')));
}

function buildCards() {
  const catalog=JSON.parse(fs.readFileSync(path.join(root,'docs/data/overlay-gallery.json'),'utf8'));
  const categories={chat:'Combined chat',featured:'Featured message',alerts:'Multi-alerts & events',widgets:'Widgets'};
  const cards=catalog.map(entry=>{
    const title=escape(entry.name),image=escape(entry.image),community=entry.tier==='community';
    // Near-identical styles share one card; the select swaps its path and preview.
    const variants=entry.variants?`<label class="gallery-variant">Variant <select>${entry.variants.map(v=>`<option value="${escape(v.path)}" data-image="${escape(v.image)}">${escape(v.label)}</option>`).join('')}</select></label>`:'';
    const search=entry.name+' '+entry.description+' '+entry.tags+' '+categories[entry.category]+(community?' community':'')+(entry.variants?' '+entry.variants.map(v=>v.label).join(' '):'');
    const thumb=image.replace(/\.webp$/,'-thumb.webp');
    const sampleType=entry.sampleAlerts ? 'alert' : entry.sampleFeatured ? 'featured' : entry.sampleChat ? 'chat' : '';
    const previewAction=sampleType
      ? `<a data-sample="${sampleType}" href="../${escape(entry.path + (entry.path.includes('?') ? '&' : '?') + (entry.sampleAlerts ? 'demo&valign=middle&align=center' : 'preview'))}" target="_blank" rel="noopener">${entry.sampleAlerts ? 'Preview alert' : 'Preview'}</a>`
      : `<a href="${image}" data-screenshot data-title="${title}">View screenshot</a>`;
    return `<article class="gallery-card"${entry.collection && entry.category === 'featured' ? ` id="pack-${escape(entry.collection)}"` : ''} data-kind="${entry.category}"${entry.collection ? ` data-collection="${escape(entry.collection)}"` : ''} data-path="${escape(entry.path)}"${community ? ' data-tier="community"' : ''} data-search="${escape(search.toLowerCase())}">
  <a class="gallery-preview" href="${image}" data-screenshot data-title="${title}" aria-label="${sampleType ? 'Preview ' + title : 'Enlarge ' + title + ' screenshot'}"><img src="${thumb}" width="800" height="480" loading="lazy" decoding="async" alt="${title} overlay with sample messages"></a>
  <div class="gallery-card-content"><span class="gallery-category">${escape(categories[entry.category])}${community ? '<span class="gallery-tier"> &middot; Community</span>' : ''}</span><h2>${title}</h2><p class="gallery-description">${escape(entry.description)}</p>${variants}
  <div class="gallery-card-actions"><button type="button" class="gallery-copy" aria-label="Copy OBS link for ${title}" hidden>Copy OBS link</button>${previewAction}<a class="gallery-open" href="overlay-template-quick-start.html" target="_blank" rel="noopener">${entry.sampleAlerts ? 'Open live alert' : 'Open overlay'}</a><a class="gallery-share" href="overlay-gallery.html#overlay=${escape(encodeURIComponent(entry.path))}" title="Copy public preset link" aria-label="Copy public link to ${title}"><span aria-hidden="true"></span></a>${entry.collection ? '<button type="button" class="gallery-use-set" hidden>Use matching set</button>' : ''}</div></div>
</article>`;
  }).join('\n');
  const file=path.join(root,'docs/overlay-gallery.html');
  const html=fs.readFileSync(file,'utf8').replace(/<!-- GALLERY_CARDS_START -->[\s\S]*?<!-- GALLERY_CARDS_END -->/,'<!-- GALLERY_CARDS_START -->\n'+cards+'\n<!-- GALLERY_CARDS_END -->');
  fs.writeFileSync(file,html);
  console.log('Built '+catalog.length+' gallery cards');
}
