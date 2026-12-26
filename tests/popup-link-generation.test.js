const assert = require("assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const SocialStreamLocalServer = require("../js/local-server-url.js");

const popupSource = fs.readFileSync(path.resolve(__dirname, "..", "popup.js"), "utf8");
const popupHtml = fs.readFileSync(path.resolve(__dirname, "..", "popup.html"), "utf8");
const dockHtml = fs.readFileSync(path.resolve(__dirname, "..", "dock.html"), "utf8");
const windowsOverlayHtml = fs.readFileSync(path.resolve(__dirname, "..", "themes", "Windows3.1", "index.html"), "utf8");
const backgroundSource = fs.readFileSync(path.resolve(__dirname, "..", "background.js"), "utf8");
const parametersSource = fs.readFileSync(path.resolve(__dirname, "..", "parameters.md"), "utf8");
const urlParameterConfig = fs.readFileSync(path.resolve(__dirname, "..", "shared", "config", "urlParameters.js"), "utf8");
const manifest = JSON.parse(fs.readFileSync(path.resolve(__dirname, "..", "manifest.json"), "utf8"));

assert.strictEqual(SocialStreamLocalServer.getPort(new URLSearchParams()), 3000);
assert.strictEqual(SocialStreamLocalServer.getWebSocketUrl(new URLSearchParams("localserverport=3003")), "ws://127.0.0.1:3003");
// Relay routing must retain hosted behavior and explicit server addresses.
for (const flag of ["server", "server2", "server3"]) {
  for (const suffix of ["", "&localserver", "&localserver&localserverport=32123"]) {
    const params = new URLSearchParams(flag + suffix);
    assert.strictEqual(SocialStreamLocalServer.getRelayUrl(params, flag, "wss://example.test/api"),
      suffix ? "ws://127.0.0.1:" + (suffix.includes("32123") ? "32123" : "3000") : "wss://example.test/api");
    params.set(flag, "ws://192.0.2.1:32124/relay");
    assert.strictEqual(SocialStreamLocalServer.getRelayUrl(params, flag, "wss://example.test/api"), "ws://192.0.2.1:32124/relay");
  }
}
for (const query of ["", "server3", "localserver", "localserver&server3"]) {
  assert.strictEqual(SocialStreamLocalServer.getChatRelayConfig(new URLSearchParams(query)).enabled, false, query);
}
assert.deepStrictEqual(SocialStreamLocalServer.getChatRelayConfig(new URLSearchParams("server&server2")),
  { enabled: true, url: "wss://io.socialstream.ninja/extension", out: 3, in: 4 });
assert.deepStrictEqual(SocialStreamLocalServer.getChatRelayConfig(new URLSearchParams("server2")),
  { enabled: true, url: "wss://io.socialstream.ninja/extension", out: 3, in: 4 });
assert.deepStrictEqual(SocialStreamLocalServer.getChatRelayConfig(new URLSearchParams("localserver&localserverport=32123&server2")),
  { enabled: true, url: "ws://127.0.0.1:32123", out: 3, in: 4 });
assert.deepStrictEqual(SocialStreamLocalServer.getChatRelayConfig(new URLSearchParams("localserver&localserverport=32123&server&server2")),
  { enabled: true, url: "ws://127.0.0.1:32123", out: 3, in: 4 });
assert.deepStrictEqual(SocialStreamLocalServer.getChatRelayConfig(new URLSearchParams("localserver&localserverport=32123&server=ws://192.0.2.1:32124/relay&server2")),
  { enabled: true, url: "ws://192.0.2.1:32124/relay", out: 2, in: 1 });
assert.deepStrictEqual(SocialStreamLocalServer.getChatRelayConfig(new URLSearchParams("localserver&localserverport=32123&server2=ws://192.0.2.1:32124/relay")),
  { enabled: true, url: "ws://192.0.2.1:32124/relay", out: 3, in: 4 });
for (const query of ["", "server3", "localserver"]) {
  assert.strictEqual(SocialStreamLocalServer.connectLocalRelay(new URLSearchParams(query), "test", () => {}), false,
    "Legacy pages must retain their existing bridge without a supported chat feed");
}
for (const invalidPort of ["", "80", "1023", "65536", "3000/path", "3000@example.com", "3.5", "port"]) {
  assert.strictEqual(SocialStreamLocalServer.normalizeExplicitPort(invalidPort), null, `accepted invalid port: ${invalidPort}`);
}

function extractFunction(name) {
  const marker = `function ${name}(`;
  const start = popupSource.indexOf(marker);
  assert.notStrictEqual(start, -1, `Missing ${name}`);
  const bodyStart = popupSource.indexOf("{", start);
  let depth = 0;
  for (let index = bodyStart; index < popupSource.length; index += 1) {
    if (popupSource[index] === "{") depth += 1;
    if (popupSource[index] === "}") {
      depth -= 1;
      if (depth === 0) return popupSource.slice(start, index + 1);
    }
  }
  throw new Error(`Could not extract ${name}`);
}

function loadFunctions(names, context) {
  const sandbox = vm.createContext(Object.assign({
    URL,
    URLSearchParams,
    encodeURIComponent,
    decodeURIComponent,
    console,
  }, context));
  const exports = names.map((name) => `${name}: ${name}`).join(",");
  vm.runInContext(`${names.map(extractFunction).join("\n")}\nthis.testExports = {${exports}};`, sandbox);
  return { sandbox, functions: sandbox.testExports };
}

for (const retiredSource of ['trovo', 'dlive']) {
  assert.ok(!popupHtml.includes(`id="${retiredSource}_username"`), `${retiredSource} quick-open input is still present`);
  assert.ok(!popupHtml.includes(`data-action="openchat" data-value="${retiredSource}"`), `${retiredSource} quick-open button is still present`);
  assert.ok(!backgroundSource.includes(`target == "${retiredSource}"`), `${retiredSource} quick-open handler is still present`);
}

assert.ok(
  popupHtml.includes('data-translate="viewer-count-and-chat-activity-overlay">Viewer Count &amp; Chat Activity Overlay'),
  "viewer-count overlay section title is missing"
);
const reserveViewerSpaceOption = popupHtml.match(/<input type="checkbox" data-param1="reserveviewercountspace"[^>]*>/);
assert.ok(reserveViewerSpaceOption, "reserve viewer-count space option is missing");
assert.ok(!/\bchecked\b/.test(reserveViewerSpaceOption[0]), "reserve viewer-count space must default to off");
assert.ok(
  dockHtml.includes('var reserveviewercountspace = showviewercount && urlParams.has("reserveviewercountspace");'),
  "dock must require both viewer counts and the reserve-space option"
);
assert.ok(dockHtml.includes('--viewer-count-reserved-space: 0px;'), "reserved space must default to zero");
assert.ok(dockHtml.includes('new MutationObserver(scheduleViewerBarSpaceUpdate)'), "viewer bar height tracking is missing");
assert.ok(parametersSource.includes('| `reserveviewercountspace` | boolean |'), "parameter documentation is missing");
assert.ok(urlParameterConfig.includes('"key": "reserveviewercountspace"'), "generated parameter metadata is missing");

const themeAutoHideControl = popupHtml.match(/<input\b[^>]*id="theme-auto-hide"[^>]*>/);
assert.ok(themeAutoHideControl && themeAutoHideControl[0].includes('data-param30="showtime"'), "theme auto-hide must use its own link control");
assert.ok(!/\bchecked\b/.test(themeAutoHideControl[0]), "theme auto-hide must default to off");
assert.ok(/<input\b[^>]*id="theme-showtime"[^>]*data-numbersetting30="showtime"/.test(popupHtml), "theme duration must use its own numeric setting");

// Theme timing is independent of the dock and survives preset changes.
{
  const dock = { raw: "https://socialstream.ninja/dock.html?session=test&showtime=12000" };
  const template = { raw: "https://socialstream.ninja/themes/compact-classic.html?session=test&ultra&font=18&showtime=999" };
  const autoHide = { checked: false };
  const duration = { value: "30000" };
  const apply = Function("document", "getGeneratedLinkParams", "mergeSupportedServerParamsIntoQuery", "buildGeneratedUrl", "setGeneratedLink", "syncChatOverlayTemplateConfig", "refreshLinks", "DEFAULT_CHAT_OVERLAY_TEMPLATE", "baseURL",
    extractFunction("applyChatOverlayTemplatePreset") + "; return applyChatOverlayTemplatePreset;")(
      { getElementById: id => ({ dock, chatoverlaytemplate: template, "theme-auto-hide": autoHide, "theme-showtime": duration })[id] || null },
      element => element.raw.split("?")[1], params => params,
      Function("baseURL", extractFunction("buildGeneratedUrl") + "; return buildGeneratedUrl;")("https://socialstream.ninja/"),
      (element, url) => { element.raw = url; }, () => {}, () => {}, "sampleoverlay.html", "https://socialstream.ninja/"
    );
  for (const timing of ["12000", "5000", "0", null]) {
    dock.raw = "https://socialstream.ninja/dock.html?session=test" + (timing === null ? "" : "&showtime=" + timing);
    const originalDockUrl = dock.raw;
    for (const [enabled, value, expected] of [[false, "5000", "0"], [true, "5000", "5000"], [true, "", "30000"], [true, "0", "1"], [true, "1000000", "999999"]]) {
      autoHide.checked = enabled;
      duration.value = value;
      for (const preset of ["themes/compact-classic.html", "themes/compact-clean.html?style=cute", "themes/compact-clean.html?style=cozy", "themes/compact-clean.html", "sampleoverlay.html"]) {
        apply(preset);
        const params = new URL(template.raw).searchParams;
        assert.strictEqual(params.get("showtime"), expected);
        assert.strictEqual(dock.raw, originalDockUrl, "theme changes must not alter the dock URL");
        if (preset.includes("compact-clean")) assert.strictEqual(params.get("style"), new URL(preset, "https://socialstream.ninja/").searchParams.get("style"));
        assert.strictEqual(params.get("font"), "18");
        assert.ok(params.has("ultra"));
        assert.strictEqual(params.get("session"), "test");
      }
    }
  }
}
assert.ok(windowsOverlayHtml.includes('urlParams.has("showtime")'), "Windows 3.1 overlay must consume showtime");

const viewerCountOptionIndex = popupHtml.indexOf('data-param1="showviewercount"');
const likeCountOptionIndex = popupHtml.indexOf('data-param1="showlikecount"');
const reserveViewerSpaceOptionIndex = popupHtml.indexOf('data-param1="reserveviewercountspace"');
assert.ok(viewerCountOptionIndex !== -1 && likeCountOptionIndex > viewerCountOptionIndex, "like totals must follow viewer counts");
assert.ok(likeCountOptionIndex < reserveViewerSpaceOptionIndex, "like totals must be directly below viewer counts");
assert.match(popupHtml, /aria-hidden="true">❤️<\/span>\s*<span data-translate="reaction-dock-totals">Show like totals/, "like totals must keep the full-width heart beside the translated label");

assert.ok(
  backgroundSource.includes('if (settings.showlikecount && syncLikeTotalSettings(settings, true))'),
  "saved dock like-total state must repair global capture settings"
);
assert.ok(
  backgroundSource.includes('request.setting === "showlikecount" && request.value'),
  "enabling dock like totals must enable global capture in the background"
);
assert.ok(
  backgroundSource.includes('request.setting == "showviewercount" || request.setting == "showlikecount"'),
  "enabling dock like totals must refresh source settings"
);

{
  const start = popupSource.indexOf("const sourceTypes = ['relaytargets','eventsSources','ttssources'];");
  const end = popupSource.indexOf('function formatSourceLabel(', start);
  assert.notStrictEqual(start, -1, 'source catalog start marker is missing');
  assert.notStrictEqual(end, -1, 'source catalog end marker is missing');

  const sandbox = vm.createContext({ URL, console, Set, window: {}, chrome: undefined });
  vm.runInContext(
    popupSource.slice(start, end) + extractFunction('collectSourcesFromManifest') +
      '\nthis.catalog = { sourceTypes, sourcesList, collectSourcesFromManifest };',
    sandbox
  );

  assert.deepStrictEqual(Array.from(sandbox.catalog.sourceTypes), ['relaytargets', 'eventsSources', 'ttssources']);
  assert.ok(sandbox.catalog.sourcesList.has('velora'), 'Velora must be available without manifest loading');

  sandbox.catalog.collectSourcesFromManifest(manifest);
  assert.ok(!sandbox.catalog.sourcesList.has('dlive'), 'DLive must not appear in source dropdowns');
  assert.ok(!sandbox.catalog.sourcesList.has('trovo'), 'retired Trovo must not appear in source dropdowns');
  for (const expected of [
    'arena', 'clouthub', 'external', 'instagramlive', 'meet', 'obs', 'socialstreamchat',
    'stageten', 'threads', 'twitter', 'velora', 'workplace', 'youtubeshorts', 'zoom_poll'
  ]) {
    assert.ok(sandbox.catalog.sourcesList.has(expected), `missing canonical source type: ${expected}`);
  }

  const manifestSourceFiles = manifest.content_scripts
    .flatMap(entry => entry.js || [])
    .filter(file => file.startsWith('./sources/') && file.endsWith('.js') && !file.startsWith('./sources/inject/'))
    .filter(file => path.basename(file, '.js') !== 'dlive');
  for (const file of manifestSourceFiles) {
    const sourceName = path.basename(file, '.js');
    assert.ok(sandbox.catalog.sourcesList.has(sourceName), `missing manifest source: ${sourceName}`);
  }
  assert.ok(Array.from(sandbox.catalog.sourcesList).every(source => !source.includes('/')));
}

{
  let loaded = loadFunctions(["getLocalServerConnectionParams"], {
    urlParams: new URLSearchParams("localserver&localserverport=3003"),
    SocialStreamLocalServer,
  });
  assert.strictEqual(loaded.functions.getLocalServerConnectionParams(), "&localserver&localserverport=3003");

  loaded = loadFunctions(["getLocalServerConnectionParams"], {
    urlParams: new URLSearchParams("localserver&localserverport=invalid"),
    SocialStreamLocalServer,
  });
  assert.strictEqual(loaded.functions.getLocalServerConnectionParams(), "&localserver");
}

// Exercise source validation through popup initialization, base selection, and both link paths.
{
  const initStart = popupSource.indexOf("var urlParams = new URLSearchParams(window.location.search);");
  const initEnd = popupSource.indexOf("var ssapp = false;", initStart);
  const baseStart = popupSource.indexOf("// First check if we're on a beta URL");
  const baseEnd = popupSource.indexOf("function streamInfoLinkOptions(", baseStart);
  const directLink = popupSource.match(/^\s*obsControlDockUrl\.href = baseURL \+ [^\r\n]+/m);
  assert.ok(initStart >= 0 && initEnd > initStart && baseStart >= 0 && baseEnd > baseStart && directLink);

  function resolveSourceMode(query, popupUrl = "chrome-extension://fixture/popup.html") {
    const location = new URL(popupUrl);
    location.search = query;
    const loaded = loadFunctions(["getSourceModeBase", "normalizeGeneratedLinkBase", "buildGeneratedUrl"], {
      location, window: { location }, Beta: false, baseURL: "https://socialstream.ninja/",
      document: { querySelectorAll: () => [] },
      response: { streamID: "room&one" }, obsControlDockUrl: {}, getLocalServerConnectionParams: () => "",
    });
    vm.runInContext(popupSource.slice(initStart, initEnd) + popupSource.slice(baseStart, baseEnd) + directLink[0], loaded.sandbox);
    loaded.sandbox.generatedLink = loaded.functions.buildGeneratedUrl("obs-control-dock.html", "session=room%26one");
    return loaded.sandbox;
  }

  for (const base of [
    "https://socialstream.ninja/", "https://beta.socialstream.ninja/",
    "https://selfhost.example.test/social_stream/", "http://localhost:8080/social_stream/",
    "file:///C:/SSN/", "file:///C:/Social Stream/",
    "chrome-extension://fixture/", "moz-extension://fixture/",
  ]) {
    const result = resolveSourceMode(new URLSearchParams({ sourcemode: base }).toString());
    assert.strictEqual(result.sourcemode, base);
    assert.strictEqual(result.baseURL, base);
    const expected = new URL("obs-control-dock.html?session=room%26one", base).href;
    assert.strictEqual(new URL(result.obsControlDockUrl.href).href, expected);
    assert.strictEqual(result.generatedLink, expected);
  }

  for (const source of ["", "not a URL", "/relative/", "mailto:fixture", "data:text/plain,fixture", "about:blank", "custom-source://fixture/"]) {
    const result = resolveSourceMode(new URLSearchParams({ sourcemode: source }).toString());
    assert.strictEqual(result.sourcemode, false);
    assert.strictEqual(result.baseURL, "https://socialstream.ninja/");
    assert.strictEqual(result.obsControlDockUrl.href, "https://socialstream.ninja/obs-control-dock.html?session=room%26one");
    assert.strictEqual(result.generatedLink, result.obsControlDockUrl.href);
  }

  assert.strictEqual(resolveSourceMode("").sourcemode, false);
  for (const [popupUrl, query, expected] of [
    ["https://beta.socialstream.ninja/popup.html", "", "https://beta.socialstream.ninja/"],
    ["http://localhost:8080/popup.html", "", "http://localhost:8080/"],
    ["file:///C:/SSN/popup.html", "&devmode", "file:///C:/SSN/"],
    ["chrome-extension://fixture/popup.html", "&generatedlinkbase=https%3A%2F%2Fbeta.socialstream.ninja%2F", "https://beta.socialstream.ninja/"],
  ]) {
    assert.strictEqual(resolveSourceMode("sourcemode=mailto%3Afixture" + query, popupUrl).baseURL, expected);
  }
}

{
  const { functions } = loadFunctions(["buildGeneratedUrl"], { baseURL: "https://socialstream.ninja/" });
  const generated = functions.buildGeneratedUrl(
    "themes/compact-classic.html?ultra",
    "session=room%26one&password=p%2Bq&v=1.2.3"
  );
  const parsed = new URL(generated);
  assert.strictEqual(parsed.pathname, "/themes/compact-classic.html");
  assert.strictEqual(parsed.searchParams.has("ultra"), true);
  assert.strictEqual(parsed.searchParams.get("session"), "room&one");
  assert.strictEqual(parsed.searchParams.get("password"), "p+q");
  assert.strictEqual((generated.match(/\?/g) || []).length, 1);
}

{
  const elements = {
    overlay: {
      raw: "https://socialstream.ninja/featured.html?session=room1&password=p%26q&v=9&ln=fr&server&server2=two&server3&localserver&localserverport=3003&scale=2&cssb64=classic",
      id: "overlay",
    },
    dock: {
      raw: "https://socialstream.ninja/dock.html?session=room1&password=p%26q&v=9&ln=fr&server&server2=two&server3&localserver&localserverport=3003",
      id: "dock",
    },
    "featured-preset-select": { id: "featured-preset-select", value: "" },
    sessionid: { value: "room1" },
    sessionpassword: { value: "p&q" },
  };
  const document = {
    body: { classList: { contains: () => false } },
    getElementById: (id) => elements[id] || null,
    querySelectorAll: () => [],
  };
  let refreshCount = 0;
  const loaded = loadFunctions([
    "buildGeneratedUrl",
    "appendMissingGeneratedParams",
    "getFeaturedConnectionParams",
    "getFeaturedClassicParams",
    "syncStylePreview",
    "applyFeaturedOverlayPreset",
  ], {
    baseURL: "https://socialstream.ninja/",
    document,
    lastResponse: { streamID: "room1", password: "p&q" },
    urlParams: new URLSearchParams("localserver&localserverport=3003"),
    SocialStreamLocalServer,
    FEATURED_CONNECTION_PARAM_NAMES: ["session", "password", "v", "ln", "server", "server2", "server3", "localserver", "localserverport"],
    getPopupVersionParam: () => "&v=9",
    getSelectedTranslationLinkParam: () => "&ln=fr",
    normalizeGeneratedPath: (raw) => new URL(raw, "https://socialstream.ninja/").pathname.replace(/^\//, ""),
    setGeneratedLink: (element, url) => { element.raw = url; },
    refreshLinks: () => { refreshCount += 1; },
  });

  loaded.functions.applyFeaturedOverlayPreset("themes/featured-styles/featured-modern.html?style=glass");
  let parsed = new URL(elements.overlay.raw);
  assert.strictEqual(parsed.pathname, "/themes/featured-styles/featured-modern.html");
  assert.strictEqual(parsed.searchParams.get("style"), "glass");
  for (const key of ["session", "password", "v", "ln", "server", "server2", "server3", "localserver", "localserverport"]) {
    assert.strictEqual(parsed.searchParams.has(key), true, `Preset lost ${key}`);
  }
  assert.strictEqual(parsed.searchParams.get("localserverport"), "3003");
  assert.strictEqual(parsed.searchParams.has("scale"), false);
  assert.strictEqual(parsed.searchParams.has("cssb64"), false);

  loaded.functions.applyFeaturedOverlayPreset("");
  parsed = new URL(elements.overlay.raw);
  assert.strictEqual(parsed.pathname, "/featured.html");
  assert.strictEqual(parsed.searchParams.get("scale"), "2");
  assert.strictEqual(parsed.searchParams.get("cssb64"), "classic");
  assert.strictEqual(parsed.searchParams.has("style"), false);
  assert.strictEqual(refreshCount, 2);
}

{
  const target = {
    raw: "https://socialstream.ninja/dock.html?session=room&base64css=one&b64css=two&cssbase64=three&cssb64=four",
  };
  const css = 'body::after{content:"\u00ff"}';
  const document = {
    getElementById: () => target,
    querySelector: () => null,
    querySelectorAll: () => [],
  };
  const { functions } = loadFunctions([
    "updateURL",
    "removeQueryParamWithValue",
    "cleanURL",
    "syncDuplicateParamValues",
    "handleTextParam",
  ], {
    document,
    btoa: (value) => Buffer.from(value, "binary").toString("base64"),
    chrome: { runtime: { sendMessage: () => {} } },
    handleColorAndPalette: () => false,
    updateRangeDisplay: () => {},
  });
  functions.handleTextParam({ dataset: { textparam1: "cssb64" }, value: css }, "dock", "textparam1", false);
  const parsed = new URL(target.raw);
  const expected = Buffer.from(encodeURIComponent(css), "binary").toString("base64");
  assert.strictEqual(parsed.searchParams.get("cssb64"), expected);
  assert.strictEqual(parsed.searchParams.has("base64css"), false);
  assert.strictEqual(parsed.searchParams.has("b64css"), false);
  assert.strictEqual(parsed.searchParams.has("cssbase64"), false);
  assert.ok(target.raw.includes(`cssb64=${encodeURIComponent(expected)}`));
}

{
  const { functions } = loadFunctions([
    "updateURL",
    "removeQueryParamWithValue",
    "cleanURL",
    "replaceGeneratedConnectionParam",
  ], {});
  let generated = functions.replaceGeneratedConnectionParam(
    "https://socialstream.ninja/dock.html?room=old&session=older&password=old&darkmode",
    "session",
    "new room&one"
  );
  let parsed = new URL(generated);
  assert.strictEqual(parsed.searchParams.get("session"), "new room&one");
  assert.strictEqual(parsed.searchParams.has("room"), false);
  assert.strictEqual(parsed.searchParams.has("darkmode"), true);

  generated = functions.replaceGeneratedConnectionParam(generated, "password", "");
  parsed = new URL(generated);
  assert.strictEqual(parsed.searchParams.has("password"), false);
  assert.strictEqual(parsed.searchParams.get("session"), "new room&one");
}

{
  const current = { dataset: { param2: "scale=2" }, checked: true };
  const conflicting = { dataset: { param2: "scale=1" }, checked: true };
  const duplicate = { dataset: { param2: "scale=2" }, checked: false };
  const target = { raw: "https://socialstream.ninja/featured.html?session=room&scale=1" };
  const saved = [];
  const document = {
    getElementById: () => target,
    querySelector: () => null,
    querySelectorAll: (selector) => selector === "input[data-param2]" ? [current, conflicting, duplicate] : [current, conflicting, duplicate],
  };
  const { functions } = loadFunctions([
    "updateURL",
    "removeQueryParamWithValue",
    "cleanURL",
    "syncDuplicateParamCheckboxes",
    "saveParamCheckboxState",
    "handleElementParam",
  ], {
    document,
    chrome: { runtime: { sendMessage: (message) => saved.push(message) } },
    normalizeParamKey: (key) => key,
    handleExclusiveCases: () => {},
    updateFirstTimerUiState: () => {},
  });
  functions.handleElementParam(current, "overlay", "param2", true);
  assert.strictEqual(new URL(target.raw).searchParams.get("scale"), "2");
  assert.strictEqual(conflicting.checked, false);
  assert.strictEqual(duplicate.checked, true);
  assert.ok(saved.some((message) => message.setting === "scale=1" && message.value === false));
}

{
  const current = { dataset: { numbersetting2: "showtime" }, value: "12000" };
  const duplicate = { dataset: { numbersetting2: "showtime" }, value: "30000" };
  const unrelated = { dataset: { numbersetting2: "scale" }, value: "2" };
  const document = {
    querySelectorAll: () => [current, duplicate, unrelated],
  };
  const { functions } = loadFunctions(["syncDuplicateParamValues"], {
    document,
    updateRangeDisplay: () => {},
  });
  functions.syncDuplicateParamValues(current, "numbersetting2", "showtime");
  assert.strictEqual(duplicate.value, "12000");
  assert.strictEqual(unrelated.value, "2");
}

{
  const elements = {
    dock: {
      raw: "https://socialstream.ninja/dock.html?session=current",
    },
  };
  const { functions } = loadFunctions(["getEditableGeneratedLinkConfig", "normalizeEditableGeneratedLink"], {
    baseURL: "https://socialstream.ninja/",
    document: { getElementById: (id) => elements[id] || null },
  });

  let parsed = functions.normalizeEditableGeneratedLink(
    "https://beta.socialstream.ninja/dock.html?session=scene-one&darkmode&customfuture=kept",
    "dock"
  );
  assert.strictEqual(parsed.searchParams.get("session"), "scene-one");
  assert.strictEqual(parsed.searchParams.has("darkmode"), true);
  assert.strictEqual(parsed.searchParams.get("customfuture"), "kept");

  parsed = functions.normalizeEditableGeneratedLink("?session=scene-two&compact", "dock");
  assert.strictEqual(parsed.pathname, "/dock.html");
  assert.strictEqual(parsed.searchParams.get("session"), "scene-two");

  assert.throws(
    () => functions.normalizeEditableGeneratedLink("https://socialstream.ninja/featured.html?session=scene", "dock"),
    /dock\.html/
  );
  assert.throws(
    () => functions.normalizeEditableGeneratedLink("https://socialstream.ninja/dock.html?darkmode", "dock"),
    /session ID/
  );
}

{
  const { functions } = loadFunctions([
    "normalizeParamKey",
    "getImportedParamCheckboxState",
    "decodeImportedCssParamValue",
    "findImportedOptionValue",
  ], {
    atob: (value) => Buffer.from(value, "base64").toString("binary"),
  });

  const params = new URLSearchParams("darkmode&scale=1.35&chroma=fff&trim=200");
  const paramValues = ["darkmode", "scale", "chromaalpha", "chroma", "chroma=fff", "trim=200"];
  assert.strictEqual(functions.getImportedParamCheckboxState(params, "darkmode", paramValues), true);
  assert.strictEqual(functions.getImportedParamCheckboxState(params, "scale", paramValues), true);
  assert.strictEqual(functions.getImportedParamCheckboxState(params, "chroma=fff", paramValues), true);
  assert.strictEqual(functions.getImportedParamCheckboxState(params, "chroma", paramValues), false);
  assert.strictEqual(functions.getImportedParamCheckboxState(params, "chromaalpha", paramValues), false);
  assert.strictEqual(functions.getImportedParamCheckboxState(params, "trim=200", paramValues), true);

  const alphaParams = new URLSearchParams("chroma=0008");
  assert.strictEqual(functions.getImportedParamCheckboxState(alphaParams, "chromaalpha", paramValues), true);
  assert.strictEqual(functions.getImportedParamCheckboxState(alphaParams, "chroma=fff", paramValues), false);

  const css = "body { color: #fff; }\n.message::after { content: '\u2713'; }";
  const encodedCss = Buffer.from(encodeURIComponent(css), "binary").toString("base64");
  assert.strictEqual(functions.decodeImportedCssParamValue(encodedCss), css);

  const languageSelect = {
    options: [
      { value: "lang=en-US&voice=Voice%20A" },
      { value: "lang=fr-FR&voice=Voice%20B" },
    ],
  };
  const importedLanguage = functions.findImportedOptionValue(
    languageSelect,
    "lang",
    new URLSearchParams("lang=fr-FR&voice=Voice%20B")
  );
  assert.strictEqual(importedLanguage.found, true);
  assert.strictEqual(importedLanguage.value, "lang=fr-FR&voice=Voice%20B");
}

{
  const darkmode = { dataset: { param1: "darkmode" }, checked: false };
  const lightmode = { dataset: { param1: "lightmode" }, checked: true };
  const scaleToggle = { dataset: { param1: "scale" }, checked: false };
  const beepToggle = { dataset: { param1: "beepvolume" }, checked: true };
  const scale = { dataset: { numbersetting: "scale" }, value: "2", defaultValue: "1", type: "range" };
  const staleVolume = { dataset: { numbersetting: "beepvolume" }, value: "90", defaultValue: "30", type: "range" };
  const unrelatedRateLimit = { dataset: { numbersetting: "ollamaRateLimitPerTab" }, value: "9000", defaultValue: "5000", type: "number" };
  const customCss = { dataset: { textparam1: "cssb64" }, value: "", defaultValue: "", id: "customCSS" };
  const staleApiKey = { dataset: { textparam1: "elevenlabskey" }, value: "old-secret", defaultValue: "", id: "elevenLabsAPIKey" };
  const ttsProvider = {
    dataset: { optionparam1: "ttsprovider", optionsetting: "ttsProvider" },
    tagName: "SELECT",
    value: "google",
    options: [{ value: "system", defaultSelected: true }, { value: "google" }],
  };
  const staleFont = {
    dataset: { optionparam1: "font" },
    tagName: "SELECT",
    value: "Arial",
    options: [{ value: "", defaultSelected: true }, { value: "Arial" }],
  };
  const dock = { id: "dock", raw: "https://socialstream.ninja/dock.html?session=current&lightmode" };
  const saved = [];
  let templateSyncCount = 0;
  const css = ".message { color: red; }";
  const encodedCss = Buffer.from(encodeURIComponent(css), "binary").toString("base64");
  const document = {
    getElementById: (id) => id === "dock" ? dock : null,
    querySelectorAll: (selector) => {
      if (selector === "input[data-param1]") return [darkmode, lightmode, scaleToggle, beepToggle];
      if (selector === "[data-numbersetting]") return [scale, staleVolume, unrelatedRateLimit];
      if (selector === "[data-textparam1]") return [customCss, staleApiKey];
      if (selector === "[data-optionparam1]") return [ttsProvider, staleFont];
      return [];
    },
  };
  const { functions } = loadFunctions([
    "normalizeParamKey",
    "decodeImportedCssParamValue",
    "getImportedParamCheckboxState",
    "findImportedOptionValue",
    "getImportedControlDefaultValue",
    "saveImportedLinkControl",
    "applyImportedGeneratedLink",
  ], {
    document,
    chrome: { runtime: { sendMessage: (message) => saved.push(message) } },
    getTargetMap: () => ({ dock: 1 }),
    getPercentFromChromaValue: () => 50,
    updateRangeDisplay: () => {},
    handleColorAndPalette: () => false,
    commaTagInputs: [],
    userTypes: [],
    refreshCommaTagInput: () => {},
    updateUsernameList: () => {},
    ensureSelectValueOption: () => {},
    handleOptionSetting: () => {},
    setGeneratedLink: (element, url) => { element.raw = url; },
    syncChatOverlayTemplateLinkFromDock: () => { templateSyncCount += 1; },
    updateStreamElementsImporterLink: () => {},
    atob: (value) => Buffer.from(value, "base64").toString("binary"),
  });

  const importedUrl = new URL(
    `https://socialstream.ninja/dock.html?session=scene-one&darkmode&scale=1.5&cssb64=${encodeURIComponent(encodedCss)}&customfuture=kept`
  );
  const loadedCount = functions.applyImportedGeneratedLink("dock", importedUrl);
  assert.ok(loadedCount >= 5);
  assert.strictEqual(darkmode.checked, true);
  assert.strictEqual(lightmode.checked, false);
  assert.strictEqual(scaleToggle.checked, true);
  assert.strictEqual(scale.value, "1.5");
  assert.strictEqual(staleVolume.value, "30");
  assert.strictEqual(unrelatedRateLimit.value, "9000");
  assert.strictEqual(customCss.value, css);
  assert.strictEqual(staleApiKey.value, "");
  assert.strictEqual(ttsProvider.value, "system");
  assert.strictEqual(staleFont.value, "");
  assert.strictEqual(new URL(dock.raw).searchParams.get("customfuture"), "kept");
  assert.strictEqual(templateSyncCount, 1);
  assert.ok(saved.some((message) => message.setting === "darkmode" && message.value === true));
  assert.ok(saved.some((message) => message.setting === "lightmode" && message.value === false));
  assert.ok(saved.some((message) => message.setting === "cssb64" && message.value === css));
  assert.ok(saved.some((message) => message.setting === "beepvolume" && message.value === "30"));
  assert.ok(!saved.some((message) => message.setting === "ollamaRateLimitPerTab"));
  assert.ok(saved.some((message) => message.setting === "elevenlabskey" && message.value === ""));
  assert.ok(saved.some((message) => message.setting === "font" && message.value === ""));
}

{
  let updatedResponse = null;
  let refreshedPassword = null;
  const { functions } = loadFunctions(["handleSpecialSettings"], {
    chrome: {
      storage: { sync: { set: () => {} } },
      runtime: {
        sendMessage: (message, callback) => {
          assert.strictEqual(message.cmd, "sidUpdated");
          callback({ state: true, cohostCapability: "rotated-capability" });
        },
      },
    },
    refreshGeneratedConnectionLinks: (name, value) => {
      if (name === "password") refreshedPassword = value;
    },
    update: (response) => { updatedResponse = response; },
    log: () => {},
  });
  functions.handleSpecialSettings({ dataset: { special: "password" }, value: "new-password" }, true);
  assert.strictEqual(refreshedPassword, "new-password");
  assert.deepStrictEqual(updatedResponse, { state: true, cohostCapability: "rotated-capability" });
}

{
  const sidUpdatedStart = backgroundSource.indexOf('} else if (request.cmd && request.cmd === "sidUpdated")');
  const sidUpdatedEnd = backgroundSource.indexOf('} else if (request.cmd && request.cmd === "uploadCustomJs")', sidUpdatedStart);
  assert.notStrictEqual(sidUpdatedStart, -1, "sidUpdated handler is missing");
  assert.notStrictEqual(sidUpdatedEnd, -1, "sidUpdated handler end marker is missing");
  const sidUpdatedHandler = backgroundSource.slice(sidUpdatedStart, sidUpdatedEnd);
  assert.ok(
    sidUpdatedHandler.includes("cohostCapability: await getOpenAIRealtimeCohostCapability()"),
    "sidUpdated must return the rotated cohost capability"
  );
  assert.ok(
    !/if\s*\(isSSAPP\)\s*\{\s*sendResponse\(\{\s*state:\s*isExtensionOn\s*\}\)/.test(sidUpdatedHandler),
    "SSApp must not receive a reduced sidUpdated response"
  );
}

assert.ok(popupHtml.includes('data-edit-link="dock"'));
assert.ok(popupHtml.includes('id="dock-edit-status"'));
assert.ok(popupSource.includes('input.value = currentLinkElement && currentLinkElement.raw ? currentLinkElement.raw : "";'));
assert.ok(popupSource.includes("input.select();"));
assert.ok(popupSource.includes("refreshGeneratedConnectionLinks('session', xsx);"));
assert.ok(popupSource.includes("refreshGeneratedConnectionLinks('password', ele.value || '');"));
assert.ok(popupSource.includes("displayPopupLink(link, fullURL, visibleURL);"));
{
  const window = {};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, "../shared/utils/linkPrivacy.js"), "utf8"), { window });
  const url = "https://socialstream.ninja/dock.html?session=room&password=p%26q&scale=2&elevenlabskey=one&client_id=two#access_token=three";
  const masked = window.SSNLinkPrivacy.maskUrl(url);
  assert.strictEqual(masked, "https://socialstream.ninja/dock.html?session=••••••••&password=••••••••&scale=2&elevenlabskey=********&client_id=********#access_token=********");
  assert.strictEqual(window.SSNLinkPrivacy.maskUrl(url, true), masked.replace("••••••••", "room").replace("••••••••", "p%26q"));
  const { maskUrl, maskLog } = window.SSNLinkPrivacy;
  assert.strictEqual(
    maskUrl("?s=one&room2=two&pass=three&dark&api%5Fkey=value&CLIENT-ID=abc&key=1&key=2#cohostauth=xyz"),
    "?s=••••••••&room2=••••••••&pass=••••••••&dark&api%5Fkey=********&CLIENT-ID=********&key=********&key=********#cohostauth=********"
  );
  assert.strictEqual(maskUrl("?server=https%3A%2F%2Ftest.invalid%2F%3Ftoken%3Dabc&scale=2", true), "?server=********&scale=2");
  assert.strictEqual(maskUrl("?hotkey=a&pubkey=public&flag&scale=0#theme=dark"), "?hotkey=a&pubkey=public&flag&scale=0#theme=dark");
  assert.strictEqual(maskLog("Error: client_id=abc, token=secret"), "Error: client_id=********, token=********");
}
{
  const { functions } = loadFunctions(["hiddenLinkText"], { getTranslation: (_key, fallback) => fallback });
  assert.strictEqual(functions.hiddenLinkText("timer"), "Click to open link");
  assert.strictEqual(functions.hiddenLinkText("captions"), "Microphone");
  assert.strictEqual(functions.hiddenLinkText("captionsoverlay"), "Captions overlay for OBS");
}
assert.ok(popupSource.includes("setGeneratedLink(existingOverlay, existingOverlay.raw);"));
assert.ok(!popupSource.includes(".wrapper:has(.options_group.single_message)"));

console.log("PASS popup link generation regressions");


// Each exposed editor must validate its own page before touching controls.
{
  const { functions } = loadFunctions([
    "getEditableGeneratedLinkConfig", "normalizeEditableGeneratedLink", "getTargetMap"
  ], {
    document: { getElementById: () => null },
    baseURL: "https://socialstream.ninja/"
  });
  const targets = Object.keys(functions.getTargetMap()).filter(id => functions.getEditableGeneratedLinkConfig(id));
  for (const target of targets) {
    const config = functions.getEditableGeneratedLinkConfig(target);
    assert.ok(popupHtml.includes('data-edit-link="' + target + '"'));
    assert.ok(popupHtml.includes('id="' + target + '-edit-status"'));
    const url = 'https://socialstream.ninja/' + config.path + '?session=old-session&customfuture=keep#fragment';
    const expected = new URL(url);
    if (target === 'giveaway') expected.searchParams.set('managed', '');
    assert.equal(functions.normalizeEditableGeneratedLink(url, target).href, expected.href);
    assert.throws(() => functions.normalizeEditableGeneratedLink('https://socialstream.ninja/' + config.path, target), /session ID/);
    for (const other of targets.filter(id => id !== target)) {
      const wrongUrl = 'https://socialstream.ninja/' + functions.getEditableGeneratedLinkConfig(other).path + '?session=old';
      assert.throws(() => functions.normalizeEditableGeneratedLink(wrongUrl, target), /Paste a/);
    }
  }
  for (const target of ['chatoverlaytemplate', 'games', 'commerce', '__proto__']) {
    assert.equal(functions.getEditableGeneratedLinkConfig(target), null);
    assert.throws(() => functions.normalizeEditableGeneratedLink('https://socialstream.ninja/dock.html?session=old', target), /not available/);
  }
  assert.throws(() => functions.normalizeEditableGeneratedLink('javascript:alert(1)', 'dock'), /Only web/);
}

// Numbered imports must load standalone values and leave every other namespace alone.
{
  const { functions: configFunctions } = loadFunctions(['getTargetMap', 'getEditableGeneratedLinkConfig'], {});
  for (const [targetId, num] of Object.entries(configFunctions.getTargetMap())) {
    if (num === 1 || !configFunctions.getEditableGeneratedLinkConfig(targetId)) continue;
    const config = configFunctions.getEditableGeneratedLinkConfig(targetId);
    const flag = { dataset: { ['param' + num]: 'enabled' }, checked: false };
    const number = { dataset: { ['numbersetting' + num]: 'duration' }, value: '10', defaultValue: '20' };
    const absent = { dataset: { ['numbersetting' + num]: 'scale' }, value: '9', defaultValue: '1' };
    const text = { dataset: { ['textparam' + num]: 'label' }, value: 'previous', defaultValue: '' };
    const option = { dataset: { ['optionparam' + num]: 'style' }, value: 'old', tagName: 'SELECT', options: [{value:'', defaultSelected:true}, {value:'new'}] };
    const link = { raw: 'https://socialstream.ninja/' + config.path + '?session=current' };
    const unrelated = { raw: 'https://socialstream.ninja/dock.html?session=current&scale=9' };
    const saved = [];
    const provider = { dataset: { ['optionparam' + num]: 'ttsprovider', ['optionsetting' + num]: 'ttsProvider' }, value: 'google', tagName: 'SELECT', options: [{value:'system', defaultSelected:true}, {value:'google'}] };
    const preset = {dataset: {}, value: 'themes/featured-styles/featured-modern.html?style=glass'};
    const minLikes = { dataset: {}, defaultValue: '10', min: '2', max: '1000' };
    let visibleProvider;
    let alertPreviewUpdates = 0;
    let classicSelected = false;
    const selectors = {
      ['input[data-param' + num + ']']: [flag],
      ['[data-numbersetting' + num + ']']: [number, absent],
      ['[data-textparam' + num + ']']: [text],
      ['[data-optionparam' + num + ']']: num === 2 || num === 18 ? [option, provider] : [option]
    };
    const { functions } = loadFunctions([
      'applyImportedGeneratedLink', 'syncStylePreview', 'normalizeParamKey', 'getImportedParamCheckboxState',
      'getImportedControlDefaultValue', 'findImportedOptionValue', 'saveImportedLinkControl', 'ensureAlertEffectForKey', 'validReactionMinimum'
    ], {
      getTargetMap: configFunctions.getTargetMap,
      document: {
        getElementById: id => {
          if (targetId === 'reactions' && id === 'reactions-minlikes') return minLikes;
          if (targetId === 'hypemeter' && id === 'hype-display-style') return option;
          return id === targetId ? link : id === 'dock' ? unrelated : id === 'featured-preset-select' && num === 2 ? preset : null;
        },
        querySelectorAll: selector => {
          assert.ok(Object.hasOwn(selectors, selector), 'Unexpected scope: ' + selector);
          return selectors[selector];
        }
      },
      chrome: { runtime: {sendMessage: msg => saved.push(msg)} },
      updateRangeDisplay: () => {}, handleColorAndPalette: () => {}, ensureSelectValueOption: () => {},
      syncMultiAlertsPreview: () => { alertPreviewUpdates++; },
      syncReactionStylePreview: () => {},
      commaTagInputs: [], userTypes: [],
      handleTTSProvider2Visibility: value => { visibleProvider = value; },
      handleTTSProvider18Visibility: value => { visibleProvider = value; },
      applyFeaturedOverlayPreset: value => { assert.equal(value, ''); classicSelected = true; },
      setGeneratedLink: (element, url) => { element.raw = url; }
    });
    const url = new URL('https://socialstream.ninja/' + config.path + '?session=imported&password=secret&enabled&duration=45&label=Hello&style=new&unknown=keep#fragment');
    functions.applyImportedGeneratedLink(targetId, url);
    assert.equal(alertPreviewUpdates, targetId === 'multialerts' ? 1 : 0);
    assert.equal(flag.checked, true, targetId);
    assert.equal(number.value, '45', targetId);
    assert.equal(absent.value, '1', targetId);
    assert.equal(text.value, 'Hello', targetId);
    assert.equal(option.value, 'new', targetId);
    assert.equal(link.raw, url.href, targetId);
    assert.equal(unrelated.raw, 'https://socialstream.ninja/dock.html?session=current&scale=9', targetId);
    assert.ok(saved.every(msg => ['param', 'numbersetting', 'textparam', 'optionparam', 'optionsetting'].some(prefix => msg.type === prefix + num) || (num === 2 && msg.type === 'optionsetting' && msg.setting === 'featuredOverlayStyle')), targetId);
    if (num === 2 || num === 18) {
      assert.equal(visibleProvider, 'system');
      assert.equal(provider.value, 'system');
      assert.ok(saved.some(msg => msg.type === 'optionsetting' + num && msg.setting === 'ttsProvider' && msg.value === 'system'));
    }
    if (num === 2) {
      assert.equal(preset.value, '');
      assert.equal(classicSelected, true);
    }
  }
}
console.log('Page-specific link editor isolation tests passed');
