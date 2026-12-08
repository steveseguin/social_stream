'use strict';

const fs = require('node:fs');
const path = require('node:path');
const {fileURLToPath, pathToFileURL} = require('node:url');
const studio = path.join(__dirname, '../overlays');
const root = path.dirname(studio);
const site = 'https://socialstream.ninja/';
const shareDir = path.join(root, 'docs/images/overlay-studio/share');
const escape = value => String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#x27;');
const relative = (from, to) => path.relative(from, to).split(path.sep).join('/');

// Use the same native canvas size and fit as the Studio gallery. Only capture a
// picture when the catalog doesn't already have one. OBS never loads this code.
async function capture(browser, design, preset, file) {
  const page = await browser.newPage({offline: true, viewport: {width: 960, height: 540}});
  try {
    const [w, h] = preset.size;
    const scale = Math.min(960 / w, 540 / h);
    // Same-origin HTTP lets the real viewer read its packaged maps, fonts and artwork.
    await page.route('http://studio.test/**', route => {
      const pathname = decodeURIComponent(new URL(route.request().url()).pathname);
      const asset = path.resolve(root, '.' + pathname);
      return relative(root, asset).startsWith('../') || !fs.existsSync(asset) || !fs.statSync(asset).isFile()
        ? route.fulfill({status: 404, body: ''}) : route.fulfill({path: asset});
    });
    const query = new URLSearchParams(preset.query);
    // A new garden starts bare and takes hours to reach the stage shown in the poster.
    if (design.id === 'growth') query.set('start', '85');
    else query.set('preview', '');
    await sampleFeed(page, design.id, query);
    const backdrop = ['ambient', 'skylight', 'glassbreak', 'seasonal'].includes(design.id)
      ? 'url(thumbs/gallery/game-background.webp) center / cover' : '';
    await page.route('**/design-preview-stage.html', route => route.fulfill({
      contentType: 'text/html',
      body: `<!doctype html><style>html{min-height:100%;background:#222733 ${backdrop}}body{margin:0}iframe{position:absolute;border:0;left:50%;top:50%;width:${w}px;height:${h}px;transform:translate(-50%,-50%) scale(${scale})}</style><iframe src="view.html?${escape(query.toString())}"></iframe>`
    }));
    await page.goto('http://studio.test/overlays/design-preview-stage.html');
    const frame = page.frameLocator('iframe');
    await frame.locator('#sso-root > *').first().waitFor({state: 'attached', timeout: 8000});
    // Give animated entrances a chance to show the sample, before the alert fades out.
    const settle = {floaties: 4800, sleighflyby: 4800, meteor: 2700, levelup: 2200, newsticker: 3500, crypto: 3500};
    await page.waitForTimeout(settle[design.id] || 1100);
    if (design.id === 'newsticker' || design.id === 'crypto') {
      // Freeze the ticker with its first headline or price inside the frame.
      await frame.locator('.lv-trk').evaluate(track => {
        track.style.animation = 'none';
        track.style.transform = 'translateX(-' + track.parentElement.clientWidth + 'px)';
      });
    }
    await page.screenshot({path: file, type: 'jpeg', quality: 85});
  } finally {
    await page.close();
  }
}

// Offline examples for overlays that normally wait for a user-supplied URL or a live feed.
async function sampleFeed(page, id, query) {
  const feeds = {
    newsticker: ['https://api.wikimedia.org/**', {news: [{story: 'Tonight on stream: community game night'}, {story: 'Voting opens for the next challenge'}]}],
    crypto: ['https://api.coingecko.com/**', {bitcoin: {usd: 65000, usd_24h_change: 2.4}, ethereum: {usd: 3100, usd_24h_change: 1.8}}],
    topsongs: ['https://itunes.apple.com/**', {feed: {entry: [{'im:name': {label: 'After Midnight'}, 'im:artist': {label: 'Night Shift'}, 'im:image': [{label: '/media/audio/catalog-art.webp'}]}]}}],
    trivia: ['https://opentdb.com/**', {results: [{category: 'Space', question: 'Which planet has the most prominent rings?', correct_answer: 'Saturn', incorrect_answers: ['Mars', 'Venus', 'Neptune']}]}]
  };
  if (feeds[id]) {
    const [url, json] = feeds[id];
    await page.route(url, route => route.fulfill({json, headers: {'Access-Control-Allow-Origin': '*'}}));
  }
  if (id === 'remotedata') {
    query.set('url', 'http://studio.test/sample.csv');
    await page.route('**/sample.csv', route => route.fulfill({contentType: 'text/csv', body: 'Goal,Raised\nCommunity fundraiser,1250'}));
  }
  if (['weather', 'skylight', 'sunpath'].includes(id)) {
    await page.route('https://geocoding-api.open-meteo.com/**', route => route.fulfill({
      json: {results: [{name: 'Toronto', latitude: 43.65, longitude: -79.38, timezone: 'America/Toronto', country: 'Canada'}]}
    }));
    await page.route('https://api.open-meteo.com/**', route => route.fulfill({json: {current_weather: {temperature: 18, weathercode: 1}}}));
  }
}

async function pictureFor(design, folder, browser, gallery) {
  let sample = design.presets[0] || {name: design.name, query: 't=' + design.id, size: design.size};
  let image;
  for (const preset of design.presets) {
    if (!preset.image) continue;
    const url = new URL(preset.image, pathToFileURL(path.join(studio, 'index.html')));
    if (url.protocol !== 'file:') continue;
    const asset = fileURLToPath(url);
    if (relative(root, asset).startsWith('../') || !fs.existsSync(asset)) continue;
    sample = preset;
    image = asset;
    // Documentation images are omitted from the extension ZIP. Keep the one
    // selected poster available when this public page is opened from a local copy.
    if (relative(studio, asset).startsWith('../docs/images/overlay-studio/')) {
      image = path.join(folder, 'preview' + path.extname(asset));
      if (!fs.existsSync(image) || !fs.readFileSync(asset).equals(fs.readFileSync(image))) fs.copyFileSync(asset, image);
    }
    break;
  }
  if (!image) {
    image = path.join(folder, 'preview.jpg');
    if (!fs.existsSync(image) || process.argv.includes('--refresh-previews')) await capture(browser, design, sample, image);
  }
  const {width, height, cardPath} = await writeShareCard(gallery, design, image);
  return {sample, href: relative(folder, image), cardPath, width, height};
}

async function writeShareCard(gallery, design, image) {
  // Use the local poster bytes so the gallery can draw file:// artwork on a canvas.
  const ext = path.extname(image).toLowerCase();
  const mime = {'.jpg': 'image/jpeg', '.svg': 'image/svg+xml'}[ext] || 'image/' + ext.slice(1);
  const poster = 'data:' + mime + ';base64,' + fs.readFileSync(image).toString('base64');
  const {width, height, card} = await gallery.evaluate(async ({poster, name}) => {
    const img = new Image();
    img.src = poster;
    await img.decode();
    const canvas = document.createElement('canvas');
    canvas.width = 1200;
    canvas.height = 630;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#222733';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const artHeight = 534;
    const scale = Math.min(canvas.width / img.naturalWidth, artHeight / img.naturalHeight);
    const w = img.naturalWidth * scale, h = img.naturalHeight * scale;
    ctx.drawImage(img, (canvas.width - w) / 2, (artHeight - h) / 2, w, h);
    ctx.fillStyle = '#171c27';
    ctx.fillRect(0, artHeight, canvas.width, canvas.height - artHeight);
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 36px Arial, sans-serif';
    ctx.fillStyle = '#f0f2f8';
    ctx.fillText(name, 32, 583, 840);
    ctx.textAlign = 'right';
    ctx.font = '26px Arial, sans-serif';
    ctx.fillStyle = '#cfbaff';
    ctx.fillText('socialstream.ninja', 1168, 583);
    return {width: img.naturalWidth, height: img.naturalHeight, card: canvas.toDataURL('image/jpeg', 0.89).split(',')[1]};
  }, {poster, name: design.name});
  const cardFile = path.join(shareDir, design.id + '.jpg');
  const bytes = Buffer.from(card, 'base64');
  if (!fs.existsSync(cardFile) || !fs.readFileSync(cardFile).equals(bytes)) fs.writeFileSync(cardFile, bytes);
  return {cardPath: relative(root, cardFile), width, height};
}

function unlistWithdrawnDesigns(publicDesigns, registered) {
  const active = new Set(publicDesigns.map(design => design.id));
  for (const dir of fs.readdirSync(studio, {withFileTypes: true})) {
    if (!dir.isDirectory() || active.has(dir.name)) continue;
    const file = path.join(studio, dir.name, 'index.html');
    if (!fs.existsSync(file)) continue;
    const saved = fs.readFileSync(file, 'utf8');
    if (!saved.includes(`<meta name="ssn-overlay-design" content="${dir.name}">`)) continue;
    let unlisted = saved.replace(/(<meta name="robots" content=")index\b/, '$1noindex');
    const browse = '<a class="btn primary" href="../index.html">Browse Overlay Studio</a>';
    if (registered.has(dir.name)) {
      unlisted = unlisted.replace(browse, `<a class="btn primary" href="../editor.html?t=${dir.name}">Customize in Overlay Studio</a>`);
    } else {
      unlisted = unlisted.replace(/<a class="btn primary" href="\.\.\/editor\.html\?[^"]*">[^<]*<\/a>/, browse)
        .replace(/\s*<details class="design-presets">[\s\S]*?<\/details>/, '')
        .replace(/<a href="\.\.\/templates\/([\w-]+\.js)">Source code<\/a> &middot; /, (link, source) =>
          fs.existsSync(path.join(studio, 'templates', source)) ? link : '');
    }
    if (unlisted !== saved) fs.writeFileSync(file, unlisted);
  }
}

function stampViewerVersion() {
  // File and extension editors can promote links when stable serves the same viewer and template code.
  const viewer = fs.readFileSync(path.join(studio, 'view.html'), 'utf8').replace(/\r\n/g, '\n');
  const hash = require('node:crypto').createHash('sha256').update(viewer);
  for (const script of viewer.matchAll(/<script\b[^>]*\bsrc="([^"?]+)(?:\?[^"]*)?"/g)) {
    hash.update('\0').update(fs.readFileSync(path.resolve(studio, script[1]), 'utf8').replace(/\r\n/g, '\n'));
  }
  const viewerVersion = hash.digest('hex');
  const editorFile = path.join(studio, 'editor.html');
  const editor = fs.readFileSync(editorFile, 'utf8');
  const versioned = editor.replace(/<meta name="ssn-studio-viewer" content="[^"]*">/, `<meta name="ssn-studio-viewer" content="${viewerVersion}">`);
  if (editor !== versioned) fs.writeFileSync(editorFile, versioned);
  return viewerVersion;
}

module.exports = async function buildStudioDesigns(publicDesigns, registered, browser, gallery) {
  const viewerVersion = stampViewerVersion();
  const template = fs.readFileSync(path.join(__dirname, 'studio-design-page.html'), 'utf8');
  const galleryHTML = fs.readFileSync(path.join(studio, 'index.html'), 'utf8');
  const header = galleryHTML.match(/<header class="site-header">[\s\S]*?<\/header>/)[0]
    .replace(/((?:href|src)=")\.\.\//g, '$1../../').replace(/ aria-current="page"/g, '');
  fs.mkdirSync(shareDir, {recursive: true});
  for (const design of publicDesigns) {
    if (!/^[a-z0-9][a-z0-9-]*$/.test(design.id)) throw new Error('Invalid Studio design ID: ' + design.id);
    if (!design.source || !fs.existsSync(path.join(studio, 'templates', design.source))) throw new Error('Missing template source for ' + design.id);
    const folder = path.join(studio, design.id);
    const file = path.join(folder, 'index.html');
    const existing = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
    if (existing && !existing.includes(`name="ssn-overlay-design" content="${design.id}"`)) {
      throw new Error('Design URL already in use: ' + file);
    }
    fs.mkdirSync(folder, {recursive: true});
    const picture = await pictureFor(design, folder, browser, gallery);
    const links = design.presets.map(preset =>
      `<li><a href="../editor.html?${escape(preset.query)}">${escape(preset.name)}</a></li>`);
    const fields = {
      id: design.id, viewerVersion, title: design.name + ' | Social Stream Ninja Overlay Studio', name: design.name,
      description: design.description, category: design.category, canonical: site + 'overlays/' + design.id + '/',
      picture: picture.href, sharePicture: site + picture.cardPath, cardPath: picture.cardPath, width: picture.width, height: picture.height,
      alt: picture.sample.name === design.name ? design.name + ' preview' : picture.sample.name + ' preset for ' + design.name,
      query: picture.sample.query, preset: picture.sample.name, source: design.source,
      credit: design.id === 'johnnycastaway' ? 'Studio integration' : 'Overlay code'
    };
    const upstream = design.id === 'johnnycastaway'
      ? '<p class="design-credit">Original screensaver by Dynamix, published by Sierra On-Line. Johnny Reborn by Jeremie Guillaume, with the browser port by Gil.<br><a href="../../thirdparty/johnny-reborn/NOTICE.md">Credits and notices</a> &middot; <a href="../../thirdparty/johnny-reborn/source.zip">Player source (ZIP)</a></p>' : '';
    const sections = {header, upstream, presets: links.length > 1 ?
      `<details class="design-presets"><summary>Presets (${links.length})</summary><ul>\n${links.join('\n')}\n</ul></details>` : ''};
    const html = template.replace(/\{\{(\w+)\}\}/g, (_, key) => key in sections ? sections[key] : escape(fields[key]));
    if (html !== existing) fs.writeFileSync(file, html);
  }
  unlistWithdrawnDesigns(publicDesigns, registered);
};
