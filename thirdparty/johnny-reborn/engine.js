/*! Johnny Reborn Web, GPL-3.0. See NOTICE.md and source.zip in this directory. */
var JohnnyReborn = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // src/studio.ts
  var studio_exports = {};
  __export(studio_exports, {
    createPlayer: () => createPlayer
  });

  // src/io/binary-reader.ts
  var BinaryReader = class {
    view;
    offset;
    constructor(buf, offset2 = 0) {
      this.view = new DataView(buf);
      this.offset = offset2;
    }
    get pos() {
      return this.offset;
    }
    set pos(v) {
      this.offset = v;
    }
    get remaining() {
      return this.view.byteLength - this.offset;
    }
    u8() {
      return this.view.getUint8(this.offset++);
    }
    u16() {
      const v = this.view.getUint16(this.offset, true);
      this.offset += 2;
      return v;
    }
    u32() {
      const v = this.view.getUint32(this.offset, true);
      this.offset += 4;
      return v;
    }
    bytes(n) {
      const out = new Uint8Array(this.view.buffer, this.view.byteOffset + this.offset, n);
      this.offset += n;
      return new Uint8Array(out);
    }
    fixedString(n) {
      const raw = this.bytes(n);
      let end = raw.indexOf(0);
      if (end < 0) end = n;
      return new TextDecoder("latin1").decode(raw.subarray(0, end));
    }
  };

  // src/resource/resource-map.ts
  var NAME_FIELD = 13;
  function parseMap(buf) {
    const r = new BinaryReader(buf);
    const hashPositions = Array.from(r.bytes(4), (b) => b << 24 >> 24);
    const archiveCount = r.u16();
    if (archiveCount !== 1) throw new Error(`RESOURCE.MAP lists ${archiveCount} archives, expected 1`);
    const resFileName = r.fixedString(NAME_FIELD);
    const count2 = r.u16();
    const entries = [];
    for (let i = 0; i < count2; i++) entries.push({ nameHash: r.u32(), offset: r.u32() });
    return { hashPositions, resFileName, entries };
  }

  // src/resource/resource-archive.ts
  function indexArchive(map, archive) {
    const r = new BinaryReader(archive);
    const list = [];
    const byName = /* @__PURE__ */ new Map();
    for (const entry of map.entries) {
      r.pos = entry.offset;
      const name = r.fixedString(13);
      const size = r.u32();
      const payload = r.bytes(size);
      const type = name.slice(name.length - 4);
      const res = { name, type, payload };
      list.push(res);
      byName.set(name, res);
    }
    return { byName, list };
  }

  // src/decode/chunks.ts
  var CONTAINER_FLAG = 2147483648;
  var SIZE_MASK = 2147483647;
  var TAG_LENGTH = 4;
  function walkChunks(payload, start = 0, end = payload.length, prefix = "") {
    const view = new DataView(payload.buffer, payload.byteOffset, payload.byteLength);
    const chunks = [];
    let pos = start;
    while (pos < end) {
      if (pos + 8 > end) throw new Error(`${end - pos} stray bytes in ${prefix || "top level"} at ${pos}`);
      const rawSize = view.getUint32(pos + 4, true);
      const chunk = {
        path: prefix + String.fromCharCode(...payload.subarray(pos, pos + TAG_LENGTH)),
        bodyOffset: pos + 8,
        size: rawSize & SIZE_MASK,
        container: (rawSize & CONTAINER_FLAG) !== 0
      };
      if (chunk.bodyOffset + chunk.size > end) throw new Error(`${chunk.path} at ${pos} overruns its parent`);
      chunks.push(chunk);
      if (chunk.container) chunks.push(...walkChunks(payload, chunk.bodyOffset, chunk.bodyOffset + chunk.size, chunk.path));
      pos = chunk.bodyOffset + chunk.size;
    }
    return chunks;
  }
  function findChunk(payload, path) {
    if (path.length === 0 || path.length % TAG_LENGTH !== 0) return void 0;
    return walkChunks(payload).find((chunk) => chunk.path === path);
  }
  function chunkBody(payload, path) {
    const chunk = findChunk(payload, path);
    return chunk && payload.subarray(chunk.bodyOffset, chunk.bodyOffset + chunk.size);
  }

  // src/decode/pal.ts
  var COLORS_READ_IN_16_COLOR_MODE = 16;
  var CHANNEL_LEVELS = Array.from({ length: 64 }, (_, level) => level === 63 ? 255 : level * 4);
  function decodePal(payload) {
    const body = chunkBody(payload, "PAL:VGA:");
    const size = COLORS_READ_IN_16_COLOR_MODE * 3;
    if (!body || body.length < size) throw new Error("PAL:VGA: missing or short");
    const colors = body.slice(0, size).map((level) => {
      const value = CHANNEL_LEVELS[level];
      if (value === void 0) throw new Error(`PAL:VGA: channel level ${level} above 63`);
      return value;
    });
    return { colors };
  }

  // src/gfx/palette.ts
  function makePalette() {
    return new Uint8Array(16 * 4);
  }
  function setPaletteColors(pal, colors) {
    for (let i = 0; i < 16; i++) {
      pal[i * 4 + 0] = colors[i * 3 + 0];
      pal[i * 4 + 1] = colors[i * 3 + 1];
      pal[i * 4 + 2] = colors[i * 3 + 2];
      pal[i * 4 + 3] = 255;
    }
  }

  // src/types.ts
  var SCREEN_W = 640;
  var SCREEN_H = 480;
  var TRANSPARENT = 255;

  // src/gfx/gdi/dirty.ts
  var COPY_RECT = 1;
  var SAVED_BITS = 4;
  var NO_SOURCE = -1;
  var LIST_SLOTS = 20;
  var MERGE_SLACK = 20;
  var int16 = (value) => value << 16 >> 16;
  var DirtyLists = class {
    constructor(width, height) {
      this.width = width;
      this.height = height;
    }
    width;
    height;
    heads = new Array(LIST_SLOTS).fill(null);
    add(x, y, w, h, kind, source, target, age, clip, saved = 0) {
      if (kind === SAVED_BITS) source = NO_SOURCE;
      const slot = this.find(source, target, age);
      if (slot < 0) return;
      let box = { x, y, w, h };
      if (kind === COPY_RECT) {
        box = clip ? cutToClip(box, clip) : cutToScreen(box, this.width, this.height);
        if (!box) return;
        box = { x: Math.trunc(box.x / 8), y: box.y, w: Math.trunc((box.w + box.x % 8 + 7) / 8), h: box.h };
      }
      if (box.w === 0 || box.h === 0) return;
      const node = { ...box, source, target, kind, age, area: int16(box.w * box.h), saved, next: null };
      if (kind === COPY_RECT) this.mergeInto(slot, node);
      node.next = this.heads[slot] ?? null;
      this.heads[slot] = node;
    }
    overlaps(x, y, w, h, target, age) {
      const left = Math.trunc(x / 8);
      const columns = Math.trunc((w + x % 8 + 7) / 8);
      for (const head of this.heads) {
        if (!head || head.target !== target || head.age !== age) continue;
        for (let node = head; node; node = node.next) {
          if (node.kind === COPY_RECT && node.x < left + columns && left < node.x + node.w && node.y < y + h && y < node.y + node.h) return node.kind;
        }
      }
      return 0;
    }
    drop(source, target, age) {
      const slot = this.find(source, target, age);
      if (slot >= 0) this.heads[slot] = null;
    }
    resize(width, height, dx, dy) {
      this.width = width;
      this.height = height;
      for (const head of this.heads) {
        for (let node = head; node; node = node.next) {
          node.x += node.kind === COPY_RECT ? dx / 8 : dx;
          node.y += dy;
        }
      }
    }
    clear() {
      this.heads.fill(null);
    }
    replay(source, target, age) {
      const slot = this.find(source, target, age);
      const head = slot >= 0 ? this.heads[slot] : null;
      if (!head) return [];
      const events = [];
      for (let node = head; node; node = node.next) {
        if (node.kind === COPY_RECT) {
          events.push({ kind: "copy", source: head.source, target: head.target, x: node.x * 8, y: node.y, w: node.w * 8, h: node.h });
        } else if (node.kind === SAVED_BITS) {
          events.push({ kind: "bits", target: head.target, saved: node.saved, x: node.x, y: node.y, w: node.w, h: node.h });
        }
      }
      this.heads[slot] = null;
      return events;
    }
    restorePass(pairs, ageAfter) {
      const events = pairs.flatMap(([source, target]) => this.replay(source, target, 0));
      if (ageAfter) {
        for (const head of this.heads) {
          for (let node = head; node; node = node.next) node.age -= 1;
        }
      }
      return events;
    }
    snapshot() {
      return this.heads.flatMap((head, slot) => {
        const rects = [];
        for (let node = head; node; node = node.next) {
          const { x, y, w, h, source, target, kind, age, area, saved } = node;
          rects.push({ x, y, w, h, source, target, kind, age, area, saved });
        }
        return rects.length ? [[slot, rects]] : [];
      });
    }
    find(source, target, age) {
      let empty = -1;
      for (let slot = 0; slot < LIST_SLOTS; slot++) {
        const head = this.heads[slot];
        if (!head) {
          if (empty < 0) empty = slot;
        } else if (head.age === age && head.source === source && head.target === target) {
          return slot;
        }
      }
      return empty;
    }
    mergeInto(slot, added) {
      let current = this.heads[slot];
      let stopAt = null;
      let resumeAt = null;
      for (; ; ) {
        let previous = null;
        let next;
        do {
          if (current === stopAt) return;
          stopAt = resumeAt;
          next = current.next;
          const left = Math.min(current.x, added.x);
          const right = Math.max(current.x + current.w, added.x + added.w);
          const top = Math.min(current.y, added.y);
          const bottom = Math.max(current.y + current.h, added.y + added.h);
          const area = int16((right - left) * (bottom - top));
          let newPrevious = current;
          if (area <= int16(current.area + added.area + MERGE_SLACK)) {
            Object.assign(added, { x: left, y: top, w: right - left, h: bottom - top, area });
            if (previous) previous.next = next;
            else this.heads[slot] = next;
            stopAt = previous;
            newPrevious = previous;
            resumeAt = next;
          }
          current = next;
          previous = newPrevious;
        } while (next !== null || stopAt === null);
        current = this.heads[slot];
      }
    }
  };
  function cutToScreen({ x, y, w, h }, width, height) {
    if (x > width - 1 || x + w < 0 || y > height - 1 || y + h < 0) return null;
    if (x < 0) {
      w += x;
      x = 0;
    }
    if (y < 0) {
      h += y;
      y = 0;
    }
    if (x + w - 1 > width - 1) w = width - x;
    if (y + h - 1 > height - 1) h = height - y;
    return { x, y, w, h };
  }
  function cutToClip({ x, y, w, h }, clip) {
    if (clip.x2 < x || x + w < clip.x1 || clip.y2 < y || y + h < clip.y1) return null;
    if (x < clip.x1) {
      w -= clip.x1 - x;
      x = clip.x1;
    }
    if (y < clip.y1) {
      h -= clip.y1 - y;
      y = clip.y1;
    }
    if (x + w - 1 > clip.x2) w = clip.x2 - x + 1;
    if (y + h - 1 > clip.y2) h = clip.y2 - y + 1;
    return { x, y, w, h };
  }

  // src/gfx/gdi/surface.ts
  function makeSurface(width = SCREEN_W, height = SCREEN_H) {
    return { width, height, pixels: new Uint8Array(width * height) };
  }
  function makeDrawState() {
    return {
      foreground: 0,
      background: 0,
      fill: true,
      clipOn: false,
      clip: { x1: 0, y1: 0, x2: SCREEN_W - 1, y2: SCREEN_H - 1 }
    };
  }
  function activeClip(surface, state) {
    return worldClip(surface, state.clipOn ? state.clip : null);
  }
  function worldClip(surface, clip) {
    const dx = surface.padX || 0, dy = surface.padY || 0;
    const left = -dx, top = -dy, right = surface.width - dx - 1, bottom = surface.height - dy - 1;
    if (!clip) return { x1: left, y1: top, x2: right, y2: bottom };
    return {
      x1: clip.x1 === 0 || (dx || dy) && clip.fullWidth ? left : Math.max(left, clip.x1),
      y1: clip.y1 === 0 ? top : Math.max(top, clip.y1),
      x2: clip.x2 === SCREEN_W - 1 || (dx || dy) && clip.fullWidth ? right : Math.min(right, clip.x2),
      y2: clip.y2 === SCREEN_H - 1 ? bottom : Math.min(bottom, clip.y2)
    };
  }
  function plot(surface, clip, x, y, index) {
    if (x < clip.x1 || x > clip.x2 || y < clip.y1 || y > clip.y2) return;
    surface.pixels[(y + (surface.padY || 0)) * surface.width + x + (surface.padX || 0)] = index;
  }
  function rawIndices(indexed) {
    return indexed.map((index) => index === TRANSPARENT ? 0 : index);
  }

  // src/gfx/gdi/display.ts
  var SURFACE_A = 0;
  var SURFACE_B = 1;
  var SURFACE_C = 2;
  var RESTORE_PAIRS = [
    [NO_SOURCE, SURFACE_A],
    [SURFACE_B, SURFACE_A],
    [NO_SOURCE, SURFACE_B],
    [SURFACE_C, SURFACE_B],
    [NO_SOURCE, SURFACE_C],
    [SURFACE_A, SURFACE_C],
    [SURFACE_A, SURFACE_B],
    [SURFACE_B, SURFACE_C],
    [SURFACE_C, SURFACE_A]
  ];
  var SINGLE_RESTORE_PAIRS = [[SURFACE_B, SURFACE_A]];
  var Display = class {
    surfaces = [makeSurface(), makeSurface(), makeSurface()];
    window = makeSurface();
    dirty = new DirtyLists(SCREEN_W, SCREEN_H);
    source = SURFACE_A;
    target = SURFACE_A;
    screenIsB = false;
    saved = /* @__PURE__ */ new Map();
    visiblePadX = 0;
    padX = 0;
    padY = 0;
    viewport;
    ocean = null;
    night = false;
    // Device coordinates stay in the original script's world. Only storage gets a new origin.
    fit() {
      const size = this.ocean && this.viewport ? this.viewport() : [SCREEN_W, SCREEN_H];
      const dx = Math.max(0, Math.min(1728, Math.ceil((size[0] - SCREEN_W) / 16) * 8));
      const dy = Math.max(0, Math.min(1536, Math.ceil((size[1] - SCREEN_H) / 2)));
      this.visiblePadX = Math.min(dx, Math.max(0, (size[0] - SCREEN_W) / 2));
      if (dx === this.padX && dy === this.padY) return;
      const width = SCREEN_W + 2 * dx, height = SCREEN_H + 2 * dy;
      this.dirty.resize(width, height, dx - this.padX, dy - this.padY);
      this.padX = dx;
      this.padY = dy;
      const base = this.ocean ? this.oceanPixels(this.ocean) : new Uint8Array(width * height);
      for (const surface of [...this.surfaces, this.window]) {
        const old = { ...surface };
        Object.assign(surface, { width, height, padX: dx, padY: dy, pixels: base.slice() });
        const left = -Math.min(dx, old.padX || 0), top = -Math.min(dy, old.padY || 0);
        copyPixels(old, left, top, surface, left, top, SCREEN_W - 2 * left, SCREEN_H - 2 * top);
        if (this.ocean && Boolean(old.padX) !== Boolean(dx)) {
          for (let y = 0; y < SCREEN_H; y++) {
            const index = (y + dy) * width + dx + 639;
            const oldColor = this.ocean.pixels[y * SCREEN_W + (old.padX ? 637 : 639)];
            if (surface.pixels[index] === oldColor) surface.pixels[index] = base[index];
          }
        }
      }
    }
    clearOcean() {
      this.ocean = null;
      this.fit();
    }
    oceanPixels(plate) {
      const dx = this.padX, dy = this.padY, width = SCREEN_W + dx * 2, height = SCREEN_H + dy * 2;
      const data = new Uint8Array(width * height), xs = new Uint16Array(width);
      const reflect = (n, span) => {
        const a = n % (2 * span);
        return Math.min(a, 2 * span - a);
      };
      const band = this.night ? 62 : 636;
      for (let i = 0; i < width; i++) {
        const x = i - dx;
        xs[i] = x < 0 ? reflect(-x, band) : dx && x > 638 ? 638 - reflect(x - 638, band) : x;
      }
      for (let j = 0; j < height; j++) {
        const y = j - dy, deep = y >= SCREEN_H && (!this.night || y > 752);
        const sy = y < 0 ? reflect(-y, 46) : deep ? 472 + y % 8 : y >= SCREEN_H ? 958 - y : y;
        for (let i = 0; i < width; i++) data[j * width + i] = plate.pixels[sy * SCREEN_W + (deep ? xs[i] % 8 : xs[i])];
      }
      return data;
    }
    mark(x, y, w, h, source, target, age, clip) {
      if (x === 0 && y === 0 && w === SCREEN_W && h === SCREEN_H) {
        x = -this.padX;
        y = -this.padY;
        w = this.window.width;
        h = this.window.height;
      }
      const bound = clip && worldClip(this.window, clip);
      const physical = bound && {
        x1: bound.x1 + this.padX,
        y1: bound.y1 + this.padY,
        x2: bound.x2 + this.padX,
        y2: bound.y2 + this.padY
      };
      this.dirty.add(x + this.padX, y + this.padY, w, h, COPY_RECT, source, target, age, physical);
    }
    shown() {
      return this.window;
    }
    copyRect(x, y, w, h) {
      if (this.source === this.target || w === 0 || h === 0) return;
      if (x === 0 && y === 0 && w === SCREEN_W && h === SCREEN_H) {
        x = -this.padX;
        y = -this.padY;
        w = this.window.width;
        h = this.window.height;
      }
      w += x % 8;
      x -= x % 8;
      w += 8 - w % 8;
      if (!(this.screenIsB && this.target === SURFACE_A)) {
        copyPixels(this.surfaces[this.source], x, y, this.surfaces[this.target], x, y, w, h);
      }
      this.present(x, y, w, h);
    }
    saveRect(id, x, y, w, h) {
      const rect = { width: w, height: h, pixels: new Uint8Array(w * h) };
      copyPixels(this.surfaces[this.source], x, y, rect, 0, 0, w, h);
      this.saved.set(id, rect);
    }
    restoreRect(id, x, y, w, h) {
      const rect = this.saved.get(id);
      if (!rect) return;
      copyPixels(rect, 0, 0, this.surfaces[this.target], x, y, w, h);
      this.present(x, y, w, h);
    }
    blitScreen(image2, x, y, name = "") {
      this.ocean = /^(OCEAN0[012]|NIGHT)\.SCR$/i.test(name) ? image2 : null;
      this.night = name.toUpperCase() === "NIGHT.SCR";
      this.fit();
      if (this.ocean && (this.padX || this.padY)) {
        this.surfaces[this.target].pixels.set(this.oceanPixels(image2));
        this.present(-this.padX, -this.padY, this.window.width, this.window.height);
      } else {
        copyPixels(image2, 0, 0, this.surfaces[this.target], x, y, image2.width, image2.height);
        this.present(x, y, image2.width, image2.height);
      }
    }
    restorePass(which) {
      const { source, target } = this;
      const pairs = which === 0 ? RESTORE_PAIRS : SINGLE_RESTORE_PAIRS;
      for (const event of this.dirty.restorePass(pairs, which === 0)) {
        this.target = event.target;
        if (event.kind === "copy") {
          this.source = event.source;
          this.copyRect(event.x - this.padX, event.y - this.padY, event.w, event.h);
        } else {
          this.restoreRect(event.saved, event.x - this.padX, event.y - this.padY, event.w, event.h);
        }
      }
      this.source = source;
      this.target = target;
    }
    present(x, y, w, h) {
      if (this.target !== SURFACE_A) return;
      const from = this.surfaces[this.screenIsB ? this.source : SURFACE_A];
      copyPixels(from, x, y, this.window, x, y, w, h);
    }
  };
  function copyPixels(from, fromX, fromY, to, toX, toY, w, h) {
    fromX += from.padX || 0;
    fromY += from.padY || 0;
    toX += to.padX || 0;
    toY += to.padY || 0;
    const left = Math.max(0, -fromX, -toX), right = Math.min(w, from.width - fromX, to.width - toX);
    const top = Math.max(0, -fromY, -toY), bottom = Math.min(h, from.height - fromY, to.height - toY);
    if (left >= right) return;
    for (let j = top; j < bottom; j++) {
      const start = (fromY + j) * from.width + fromX;
      to.pixels.set(from.pixels.subarray(start + left, start + right), (toY + j) * to.width + toX + left);
    }
  }

  // src/gfx/fade.ts
  var WIPE_TICKS = 16;
  var ELLIPSE_OUT = 0;
  var RECT_OUT = 1;
  var RIGHT_TO_LEFT = 2;
  var LEFT_TO_RIGHT = 3;
  var TOP_TO_BOTTOM = 4;
  var BOTTOM_TO_TOP = 5;
  var WIPE_COUNT = 6;
  var nextWipe = ELLIPSE_OUT;
  function nextFadeState() {
    const type = nextWipe;
    nextWipe = (nextWipe + 1) % WIPE_COUNT;
    return { type, step: 0, maxSteps: WIPE_TICKS };
  }
  function fadeDone(f) {
    return f.step >= f.maxSteps;
  }
  function wipeShapes(type, x, y, w, h) {
    const shapes = [];
    const rect = (left, top, right, bottom) => shapes.push({ kind: "rect", left, top, right, bottom });
    let halfW = Math.trunc(w / 2);
    let halfH = Math.trunc(h / 2);
    const cx = x + halfW;
    const cy = y + halfH;
    switch (type) {
      case ELLIPSE_OUT: {
        let step = 1;
        let radius = 1;
        while (halfW > 0 || halfH > 0) {
          halfW -= step;
          halfH -= step;
          radius += step;
          step++;
          shapes.push({ kind: "ellipse", left: cx - radius, top: cy - radius, right: cx + radius, bottom: cy + radius });
        }
        break;
      }
      case RECT_OUT: {
        const stepX = Math.trunc(cx / 50);
        const stepY = Math.trunc(cy / 50);
        for (let ix = stepX, iy = stepY; halfW > 0 || halfH > 0; ix += stepX, iy += stepY, halfW -= stepX, halfH -= stepY) {
          rect(cx - ix, cy - iy, cx + ix, cy + iy);
        }
        break;
      }
      case RIGHT_TO_LEFT:
      case LEFT_TO_RIGHT: {
        const strip = Math.trunc(w / 100);
        const fromRight = type === RIGHT_TO_LEFT;
        for (let left = fromRight ? x + w - strip : x, rest = w; rest > 0; left += fromRight ? -strip : strip, rest -= strip) {
          rect(left, y, left + strip, y + h);
        }
        break;
      }
      case TOP_TO_BOTTOM:
      case BOTTOM_TO_TOP: {
        const strip = Math.trunc(h / 200);
        const fromBottom = type === BOTTOM_TO_TOP;
        for (let top = fromBottom ? y + h - strip : y, rest = h; rest > 0; top += fromBottom ? -strip : strip, rest -= strip) {
          rect(x, top, x + w, top + strip);
        }
        break;
      }
    }
    return shapes;
  }
  function applyFade(px, f, width = SCREEN_W, height = SCREEN_H) {
    if (f.step <= 0) return;
    if (fadeDone(f)) {
      paintRect(px, width, height, 0, 0, width, height);
      return;
    }
    const shapes = wipeShapes(f.type, 0, 0, width, height);
    const shown = Math.ceil(shapes.length * f.step / f.maxSteps);
    const visible = f.type === ELLIPSE_OUT || f.type === RECT_OUT ? shapes.slice(shown - 1, shown) : shapes.slice(0, shown);
    for (const shape of visible) {
      if (shape.kind === "rect") paintRect(px, width, height, shape.left, shape.top, shape.right, shape.bottom);
      else paintEllipse(px, width, height, shape);
    }
  }
  function paintBlack(px, width, x, y) {
    const o = (y * width + x) * 4;
    px[o] = px[o + 1] = px[o + 2] = 0;
    px[o + 3] = 255;
  }
  function paintRect(px, width, height, left, top, right, bottom) {
    for (let y = Math.max(top, 0); y < Math.min(bottom, height); y++) {
      for (let x = Math.max(left, 0); x < Math.min(right, width); x++) paintBlack(px, width, x, y);
    }
  }
  function paintEllipse(px, width, height, { left, top, right, bottom }) {
    const cx = (left + right) / 2;
    const cy = (top + bottom) / 2;
    const radius = (right - left) / 2;
    for (let y = Math.max(top, 0); y < Math.min(bottom, height); y++) {
      for (let x = Math.max(left, 0); x < Math.min(right, width); x++) {
        if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= radius * radius) paintBlack(px, width, x, y);
      }
    }
  }

  // src/gfx/present.ts
  function presentSurface(out, surface, palette) {
    for (let p = 0; p < surface.pixels.length; p++) {
      const color = surface.pixels[p] * 4;
      const o = p * 4;
      out[o] = palette[color];
      out[o + 1] = palette[color + 1];
      out[o + 2] = palette[color + 2];
      out[o + 3] = 255;
    }
  }

  // src/engine/clock.ts
  var STEP_MS = 50;
  var CLOCK_MS = 16;
  var TIME_STEP_MS = 55;
  var EngineClock = class {
    start;
    nextTick;
    lastStep;
    constructor(now) {
      this.start = now;
      this.nextTick = now + CLOCK_MS;
      this.lastStep = now;
    }
    ticksDue(now) {
      const time = this.windowsTime(now);
      let ticks = 0;
      for (; this.nextTick <= time; this.nextTick += CLOCK_MS) ticks++;
      return ticks;
    }
    stepDue(now) {
      const time = this.windowsTime(now);
      if (time < this.lastStep + STEP_MS) return false;
      this.lastStep = time;
      return true;
    }
    resume(now) {
      this.start = now;
      this.nextTick = now + CLOCK_MS;
      this.lastStep = now;
    }
    windowsTime(now) {
      return this.start + Math.floor((now - this.start) / TIME_STEP_MS) * TIME_STEP_MS;
    }
  };

  // src/engine/timers.ts
  function makeTimers() {
    return { now: 0, walk: 0, idleWait: 0, surf: 0, waves: 0 };
  }
  function clockTick(timers) {
    timers.now = timers.now + 1 >>> 0;
    if (timers.walk !== 0) timers.walk--;
    if (timers.idleWait !== 0) timers.idleWait--;
    if (timers.surf !== 0) timers.surf--;
    if (timers.waves !== 0) timers.waves--;
  }

  // src/resource/uncompress.ts
  var END_OF_INPUT = -1;
  var CLEAR_CODE = 256;
  var FIRST_FREE_CODE = 257;
  var TABLE_SIZE = 4096;
  var MIN_WIDTH = 9;
  var MAX_WIDTH = 12;
  function unpackChunk(body) {
    const size = new DataView(body.buffer, body.byteOffset, body.byteLength).getUint32(1, true);
    return uncompress(body[0], body.subarray(5), size);
  }
  function uncompress(method, input, outSize) {
    if (method === 0) return input.slice(0, outSize);
    if (method === 1) return uncompressRle(input, outSize);
    if (method === 2) return uncompressLzw(input, outSize);
    throw new Error(`unknown compression method ${method}`);
  }
  function uncompressRle(input, outSize) {
    const out = new Uint8Array(outSize);
    let inOff = 0;
    let outOff = 0;
    while (outOff < outSize && inOff < input.length) {
      const control = input[inOff++];
      const count2 = control & 127;
      if (control & 128) {
        const value = inOff < input.length ? input[inOff++] : 255;
        for (let i = 0; i < count2 && outOff < outSize; i++) out[outOff++] = value;
      } else {
        for (let i = 0; i < count2 && outOff < outSize && inOff < input.length; i++) out[outOff++] = input[inOff++];
      }
    }
    return out.subarray(0, outOff);
  }
  function uncompressLzw(input, outSize) {
    const out = new Uint8Array(outSize);
    const prefix = new Uint16Array(TABLE_SIZE);
    const suffix = new Uint8Array(TABLE_SIZE);
    for (let i = 0; i < 256; i++) suffix[i] = i;
    const stack = new Uint8Array(TABLE_SIZE);
    let inOff = 0;
    let width = MIN_WIDTH;
    let maxCode = (1 << width) - 1;
    let freeCode = FIRST_FREE_CODE;
    let clearPending = false;
    const group = new Uint8Array(MAX_WIDTH + 1);
    let groupBits = 0;
    let bitOff = 0;
    const readCode = () => {
      if (clearPending || bitOff >= groupBits || freeCode > maxCode) {
        if (freeCode > maxCode) {
          width++;
          maxCode = width === MAX_WIDTH ? TABLE_SIZE : (1 << width) - 1;
        }
        if (clearPending) {
          width = MIN_WIDTH;
          maxCode = (1 << width) - 1;
          clearPending = false;
        }
        const bytes = input.subarray(inOff, inOff + width);
        if (bytes.length === 0) return END_OF_INPUT;
        group.set(bytes);
        inOff += bytes.length;
        bitOff = 0;
        groupBits = bytes.length * 8 - (width - 1);
      }
      let code = 0;
      for (let i = 0; i < width; i++) {
        const bit = bitOff + i;
        if (group[bit >> 3] & 1 << (bit & 7)) code |= 1 << i;
      }
      bitOff += width;
      return code;
    };
    let outOff = 0;
    let oldCode = readCode();
    let firstByte = oldCode & 255;
    if (outOff < outSize) out[outOff++] = firstByte;
    for (; ; ) {
      let code = readCode();
      if (code === END_OF_INPUT) break;
      if (code === CLEAR_CODE) {
        clearPending = true;
        freeCode = CLEAR_CODE;
        code = readCode();
        if (code === END_OF_INPUT) break;
      }
      const inCode = code;
      let sp = 0;
      if (code >= freeCode) {
        stack[sp++] = firstByte;
        code = oldCode;
      }
      while (code >= 256) {
        if (sp === stack.length) throw new Error("LZW prefix chain loops");
        stack[sp++] = suffix[code];
        code = prefix[code];
      }
      firstByte = suffix[code];
      stack[sp++] = firstByte;
      while (sp > 0) {
        if (outOff >= outSize) return out;
        out[outOff++] = stack[--sp];
      }
      if (freeCode < TABLE_SIZE) {
        prefix[freeCode] = oldCode;
        suffix[freeCode] = firstByte;
        freeCode++;
      }
      oldCode = inCode;
    }
    return out.subarray(0, outOff);
  }

  // src/decode/nibbles.ts
  function unpackNibbles(packed, pixelCount, from = 0) {
    const needed = Math.ceil(pixelCount / 2);
    if (from + needed > packed.length) throw new Error(`pixel data short: need ${needed} bytes at ${from}, have ${packed.length - from}`);
    const indexed = new Uint8Array(pixelCount);
    for (let i = 0; i < pixelCount; i++) {
      const byte = packed[from + (i >> 1)];
      const index = i & 1 ? byte & 15 : byte >> 4;
      indexed[i] = index === 0 ? TRANSPARENT : index;
    }
    return indexed;
  }

  // src/decode/bmp.ts
  function decodeBmp(payload) {
    const info = chunkBody(payload, "BMP:INF:");
    const bin = chunkBody(payload, "BMP:BIN:");
    if (!info || !bin) throw new Error("BMP:INF: or BMP:BIN: missing");
    const view = new DataView(info.buffer, info.byteOffset, info.byteLength);
    const count2 = view.getUint16(0, true);
    const packed = unpackChunk(bin);
    const sprites = [];
    let offset2 = 0;
    for (let i = 0; i < count2; i++) {
      const width = view.getUint16(2 + 2 * i, true);
      const height = view.getUint16(2 + 2 * (count2 + i), true);
      if (width & 1) throw new Error(`bmp ${i}: odd width ${width}`);
      sprites.push({ width, height, indexed: unpackNibbles(packed, width * height, offset2) });
      offset2 += width / 2 * height;
    }
    return { sprites };
  }

  // src/decode/scr.ts
  var DEFAULT_WIDTH = 320;
  var DEFAULT_HEIGHT = 400;
  function decodeScr(payload) {
    const dim = chunkBody(payload, "SCR:DIM:");
    const view = dim && new DataView(dim.buffer, dim.byteOffset, dim.byteLength);
    const width = view ? view.getUint16(0, true) : DEFAULT_WIDTH;
    const height = view ? view.getUint16(2, true) : DEFAULT_HEIGHT;
    const bin = chunkBody(payload, "SCR:BIN:");
    if (!bin) throw new Error("SCR:BIN: missing");
    return { width, height, indexed: unpackNibbles(unpackChunk(bin), width * height) };
  }

  // src/gfx/gdi/color.ts
  function colorIndex(color) {
    return color & 15;
  }
  function brushColorAt(color, x, y) {
    if (color < 16) return color;
    const high = color >> 4;
    const low = color & 15;
    const highFirst = (y & 1) === 1;
    const evenColumn = highFirst ? high : low;
    const oddColumn = highFirst ? low : high;
    return (x & 1) === 0 ? evenColumn : oddColumn;
  }

  // src/gfx/gdi/primitives.ts
  function setPixel(surface, state, x, y, color) {
    plot(surface, activeClip(surface, state), x, y, colorIndex(color));
  }
  function drawLine(surface, state, x1, y1, x2, y2) {
    lineTo(surface, activeClip(surface, state), x1, y1, x2, y2, colorIndex(state.foreground));
  }
  function drawRect(surface, state, x, y, w, h) {
    const clip = activeClip(surface, state);
    const pen = colorIndex(state.foreground);
    if (!state.fill || w < 2 || h < 2) {
      const right = x + w - 1;
      const bottom = y + h - 1;
      lineTo(surface, clip, x, y, right, y, pen);
      lineTo(surface, clip, right, y, right, bottom, pen);
      lineTo(surface, clip, right, bottom, x, bottom, pen);
      lineTo(surface, clip, x, bottom, x, y, pen);
      return;
    }
    if (state.foreground === state.background) {
      fillWithBrush(surface, clip, x, y, x + w, y + h, state.background);
      return;
    }
    fillWithBrush(surface, clip, x + 1, y + 1, x + w - 1, y + h - 1, state.background);
    for (let px = x; px < x + w; px++) {
      plot(surface, clip, px, y, pen);
      plot(surface, clip, px, y + h - 1, pen);
    }
    for (let py = y + 1; py < y + h - 1; py++) {
      plot(surface, clip, x, py, pen);
      plot(surface, clip, x + w - 1, py, pen);
    }
  }
  function drawCircle(surface, state, r, cx, cy) {
    const clip = activeClip(surface, state);
    const pen = colorIndex(state.foreground);
    const inside = (px, py) => (px + 0.5 - cx) ** 2 + (py + 0.5 - cy) ** 2 <= r * r;
    for (let py = cy - r; py < cy + r; py++) {
      for (let px = cx - r; px < cx + r; px++) {
        if (!inside(px, py)) continue;
        const border = !inside(px - 1, py) || !inside(px + 1, py) || !inside(px, py - 1) || !inside(px, py + 1);
        plot(surface, clip, px, py, border ? pen : brushColorAt(state.background, px, py));
      }
    }
  }
  function lineTo(surface, clip, x1, y1, x2, y2, index) {
    const dx = Math.abs(x2 - x1);
    const dy = Math.abs(y2 - y1);
    const sx = x2 >= x1 ? 1 : -1;
    const sy = y2 >= y1 ? 1 : -1;
    const major = Math.max(dx, dy);
    const minor = Math.min(dx, dy);
    let error = major >> 1;
    let x = x1;
    let y = y1;
    for (let i = 0; i < major; i++) {
      plot(surface, clip, x, y, index);
      error -= minor;
      const stepMinor = error < 0;
      if (stepMinor) error += major;
      if (dx >= dy) {
        x += sx;
        if (stepMinor) y += sy;
      } else {
        y += sy;
        if (stepMinor) x += sx;
      }
    }
  }
  function fillWithBrush(surface, clip, left, top, right, bottom, color) {
    for (let py = top; py < bottom; py++) {
      for (let px = left; px < right; px++) plot(surface, clip, px, py, brushColorAt(color, px, py));
    }
  }

  // src/gfx/gdi/sprite.ts
  var FLIP_VERTICAL = 1;
  var MIRROR = 2;
  function spriteSurface(sprite2) {
    return { width: sprite2.width, height: sprite2.height, pixels: rawIndices(sprite2.indexed) };
  }
  function drawSprite(surface, state, image2, x, y, flags = 0, hasMirroredCopy = false) {
    const mirror = (flags & MIRROR) !== 0;
    const flipVertical = (flags & FLIP_VERTICAL) !== 0 && !(mirror && hasMirroredCopy);
    blit(surface, activeClip(surface, state), image2, x, y, image2.width, image2.height, mirror, flipVertical);
  }
  function drawSpriteStretched(surface, state, image2, x, y, flags, width, height) {
    blit(surface, activeClip(surface, state), image2, x, y, width, height, (flags & MIRROR) !== 0, (flags & FLIP_VERTICAL) !== 0);
  }
  function blit(surface, clip, image2, x, y, width, height, mirror, flipVertical) {
    for (let j = 0; j < height; j++) {
      const row = Math.floor(j * image2.height / height);
      const sourceY = flipVertical ? image2.height - 1 - row : row;
      for (let i = 0; i < width; i++) {
        const column = Math.floor(i * image2.width / width);
        const sourceX = mirror ? image2.width - 1 - column : column;
        const index = image2.pixels[sourceY * image2.width + sourceX];
        if (index !== 0) plot(surface, clip, x + i, y + j, index);
      }
    }
  }

  // src/island/island-device.ts
  function loadSheet(archive, name) {
    const resource = archive.byName.get(name);
    return resource ? { name, images: decodeBmp(resource.payload).sprites.map(spriteSurface) } : null;
  }
  var DisplayIslandDevice = class {
    constructor(display, archive) {
      this.display = display;
      this.archive = archive;
    }
    display;
    archive;
    get horizontalPadding() {
      return this.display.padX;
    }
    draw = makeDrawState();
    wholeScreen = { ...this.draw.clip };
    loadSheet(name) {
      return loadSheet(this.archive, name);
    }
    loadScreen(name) {
      const resource = this.archive.byName.get(name);
      if (!resource) return;
      const screen = decodeScr(resource.payload);
      this.display.blitScreen({ width: screen.width, height: screen.height, pixels: rawIndices(screen.indexed) }, 0, 0, name);
    }
    setSource(surface) {
      this.display.source = surface;
    }
    setTarget(surface) {
      this.display.target = surface;
    }
    fillRect(x, y, w, h, color) {
      if (x === 0 && y === 0 && w === 640 && h === 480) this.display.clearOcean();
      Object.assign(this.draw, { fill: true, foreground: color, background: color });
      drawRect(this.target(), this.draw, x, y, w, h);
    }
    drawSprite(sheet, index, x, y, flags) {
      const image2 = sheet.images[index];
      if (image2) drawSprite(this.target(), this.draw, image2, x, y, flags);
    }
    drawLine(x1, y1, x2, y2, color) {
      this.draw.foreground = color;
      drawLine(this.target(), this.draw, x1, y1, x2, y2);
    }
    copyRect(x, y, w, h) {
      this.display.copyRect(x, y, w, h);
    }
    addDirtyRect(x, y, w, h, source, target, age) {
      this.display.mark(x, y, w, h, source, target, age, this.draw.clipOn ? this.draw.clip : null);
    }
    dirtyOverlaps(x, y, w, h, target, age) {
      return this.display.dirty.overlaps(x + this.display.padX, y + this.display.padY, w, h, target, age) !== 0;
    }
    setClip(clip) {
      this.draw.clipOn = clip !== null;
      this.draw.clip = clip ?? { ...this.wholeScreen };
    }
    target() {
      return this.display.surfaces[this.display.target];
    }
  };

  // src/story/calendar.ts
  var HOLIDAY_NONE = 0;
  var HOLIDAY_HALLOWEEN = 1;
  var HOLIDAY_CHRISTMAS = 2;
  var HOLIDAY_NEW_YEAR = 3;
  var HOLIDAY_ST_PATRICK = 4;
  var SLOTS = 16;
  function halfHourSlot(hhmm) {
    return (Math.trunc(hhmm / 50) + Math.trunc(hhmm % 100 / 30) + 14) % SLOTS;
  }
  function timeSlot(clock, startTime) {
    const now = clock.hour * 100 + (clock.minute >= 30 ? 30 : 0);
    return (halfHourSlot(now) - halfHourSlot(startTime) + SLOTS) % SLOTS;
  }
  function holidayOf({ month, day }) {
    if (month === 10 && day > 28) return HOLIDAY_HALLOWEEN;
    if (month === 12 && day > 22 && day < 26) return HOLIDAY_CHRISTMAS;
    if (month === 12 && day > 28) return HOLIDAY_NEW_YEAR;
    if (month === 1 && day === 1) return HOLIDAY_NEW_YEAR;
    if (month === 3 && day > 14 && day < 18) return HOLIDAY_ST_PATRICK;
    return HOLIDAY_NONE;
  }
  function wallClockOf(date) {
    return { year: date.getFullYear(), month: date.getMonth() + 1, day: date.getDate(), hour: date.getHours(), minute: date.getMinutes() };
  }

  // src/story/scene-table.ts
  var SCENE_OPENS = 1;
  var SCENE_CLOSES = 4;
  var SCENE_REPEATS = 8;
  var SCENE_NO_HOLIDAY = 16;
  var SCENE_NO_LOW_TIDE = 512;
  var SCENE_TTM_LEFT = 1024;
  var SCENE_NIGHT = 2048;
  var SCENE_STILL = 4096;
  var SCENE_NO_ISLAND = 8192;
  var SCENE_NO_RAFT = 16384;
  var IDLE_ENTRY = -1;
  var ADS_FILES = /* @__PURE__ */ new Map([
    [101, "ACTIVITY.ADS"],
    [102, "BUILDING.ADS"],
    [104, "FISHING.ADS"],
    [105, "JOHNNY.ADS"],
    [106, "MARY.ADS"],
    [107, "MISCGAG.ADS"],
    [108, "STAND.ADS"],
    [109, "SUZY.ADS"],
    [110, "VISITOR.ADS"],
    [111, "WALKSTUF.ADS"]
  ]);
  var ROWS = [
    // id, weight, spotStart, hdgStart, spotEnd, hdgEnd, length, fromSlot, toSlot, day, flags, place, ads, tag
    [200, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    [201, 30, 0, 0, 4, 7, 15, 0, 8, 0, 513, 0, 101, 8],
    [202, 10, 6, 2, 1, 2, 25, 0, 16, 0, 3, 0, 102, 1],
    [202, 10, 5, 6, 4, 7, 15, 0, 12, 0, 515, 0, 111, 2],
    [202, 10, 6, 2, 0, 0, 60, 0, 16, 0, 4612, 8, 102, 2],
    [203, 10, 4, 0, 4, 2, 15, 0, 16, 0, 3, 0, 110, 4],
    [203, 10, 4, 0, 4, 1, 10, 0, 16, 0, 3, 0, 110, 6],
    [203, 10, 4, 0, 4, 1, 10, 0, 16, 0, 3, 0, 110, 7],
    [203, 10, 5, 1, 0, 0, 60, 0, 16, 0, 1028, 1, 110, 5],
    [204, 10, 5, 6, 0, 0, 45, 0, 16, 1, 516, 8, 106, 2],
    [204, 10, 6, 1, 0, 0, 60, 8, 16, 4, 517, 8, 106, 3],
    [204, 10, 5, 1, 0, 0, 30, 12, 16, 5, 6148, 8, 106, 1],
    [204, 10, 5, 6, 0, 0, 35, 0, 16, 7, 516, 8, 106, 4],
    [204, 10, 0, 0, 0, 0, 45, 0, 16, 8, 17925, 3, 106, 5],
    [205, 10, 5, 7, 5, 7, 10, 0, 16, 0, 3, 0, 101, 4],
    [205, 10, 5, 7, 0, 0, 10, 0, 16, 0, 516, 0, 101, 1],
    [206, 10, 4, 2, 4, 6, 25, 0, 12, 0, 3, 0, 102, 5],
    [206, 10, 4, 2, 4, 6, 10, 0, 12, 0, 3, 0, 102, 7],
    [206, 10, 4, 2, 4, 6, 25, 12, 16, 0, 3, 0, 102, 9],
    [206, 10, 4, 2, 4, 6, 10, 12, 16, 0, 3, 0, 102, 8],
    [207, 10, 4, 2, 4, 6, 25, 0, 16, 0, 3, 0, 104, 1],
    [207, 10, 4, 2, 4, 6, 25, 0, 16, 0, 3, 0, 104, 2],
    [207, 10, 5, 6, 5, 2, 25, 0, 16, 0, 1027, 0, 104, 7],
    [207, 10, 5, 6, 5, 2, 20, 0, 16, 0, 1027, 0, 104, 8],
    [207, 10, 4, 2, 0, 0, 15, 0, 16, 0, 4, 16, 104, 3],
    [207, 10, 4, 2, 0, 0, 15, 0, 16, 0, 4, 16, 104, 6],
    [207, 10, 5, 6, 0, 0, 12, 0, 16, 0, 1028, 32, 104, 4],
    [207, 10, 5, 6, 0, 0, 10, 0, 16, 0, 516, 5, 104, 5],
    [208, 15, 5, 1, 6, 5, 30, 0, 12, 0, 515, 0, 105, 4],
    [208, 15, 5, 1, 6, 5, 30, 0, 12, 0, 515, 0, 105, 5],
    [208, 10, 4, 2, 5, 6, 60, 0, 16, 0, 3, 0, 111, 3],
    [208, 10, 4, 2, 0, 0, 20, 0, 8, 0, 516, 0, 107, 2],
    [208, 10, 5, 1, 0, 0, 50, 0, 16, 0, 4, 0, 101, 5],
    [208, 10, 4, 6, 0, 0, 15, 0, 16, 0, 4, 0, 107, 1],
    [209, 10, 4, 1, 6, 0, 15, 0, 16, 0, 3, 0, 101, 7],
    [209, 10, 4, 1, 0, 0, 25, 0, 16, 0, 516, 0, 101, 6],
    [209, 10, 4, 1, 0, 0, 25, 0, 16, 0, 4, 0, 101, 10],
    [209, 5, 0, 0, 0, 0, 30, 0, 16, 0, 517, 10, 101, 11],
    [209, 10, 4, 1, 0, 0, 25, 0, 16, 0, 4, 0, 101, 12],
    [210, 1, 1, 1, 1, 1, 15, 0, 16, 0, 3, 0, 108, 1],
    [210, 1, 1, 2, 1, 2, 15, 0, 16, 0, 3, 0, 108, 2],
    [210, 1, 1, 3, 1, 3, 15, 0, 16, 0, 3, 0, 108, 3],
    [210, 1, 2, 1, 2, 1, 15, 0, 16, 0, 3, 0, 108, 4],
    [210, 1, 2, 0, 2, 0, 15, 0, 16, 0, 3, 0, 108, 5],
    [210, 1, 2, 7, 2, 7, 15, 0, 16, 0, 3, 0, 108, 6],
    [210, 1, 3, 5, 3, 5, 15, 0, 16, 0, 3, 0, 108, 7],
    [210, 1, 3, 6, 3, 6, 15, 0, 16, 0, 3, 0, 108, 8],
    [210, 1, 4, 3, 4, 3, 15, 0, 16, 0, 3, 0, 108, 9],
    [210, 1, 4, 7, 4, 7, 15, 0, 16, 0, 3, 0, 108, 10],
    [210, 1, 5, 3, 5, 3, 15, 0, 16, 0, 3, 0, 108, 11],
    [210, 1, 6, 0, 6, 0, 15, 0, 16, 0, 3, 0, 108, 12],
    [211, 10, 1, 6, 3, 6, 60, 0, 16, 0, 3, 0, 102, 3],
    [211, 10, 1, 6, 0, 0, 105, 0, 12, 0, 4612, 8, 102, 4],
    [211, 10, 1, 6, 0, 0, 105, 12, 16, 0, 4612, 8, 102, 6],
    [212, 1, 1, 3, 1, 3, 5, 0, 16, 0, 11, 0, -1, 1],
    [212, 1, 1, 2, 1, 2, 5, 0, 16, 0, 11, 0, -1, 1],
    [212, 1, 1, 1, 1, 1, 5, 0, 16, 0, 11, 0, -1, 1],
    [212, 1, 2, 1, 2, 1, 5, 0, 16, 0, 11, 0, -1, 1],
    [212, 1, 2, 7, 2, 7, 5, 0, 16, 0, 11, 0, -1, 1],
    [212, 1, 2, 0, 2, 0, 5, 0, 16, 0, 11, 0, -1, 1],
    [212, 1, 3, 5, 3, 5, 5, 0, 16, 0, 11, 0, -1, 1],
    [212, 1, 3, 6, 3, 6, 5, 0, 16, 0, 11, 0, -1, 1],
    [212, 1, 3, 7, 3, 7, 5, 0, 16, 0, 11, 0, -1, 1],
    [212, 1, 4, 5, 4, 5, 5, 0, 16, 0, 11, 0, -1, 1],
    [212, 1, 5, 3, 5, 3, 5, 0, 16, 0, 11, 0, -1, 1],
    [212, 1, 6, 1, 6, 1, 5, 0, 16, 0, 11, 0, -1, 1],
    [212, 1, 6, 0, 6, 0, 5, 0, 16, 0, 11, 0, -1, 1],
    [212, 1, 6, 7, 6, 7, 5, 0, 16, 0, 11, 0, -1, 1],
    [213, 10, 5, 1, 6, 5, 30, 0, 16, 2, 3, 0, 105, 2],
    [213, 10, 0, 0, 0, 0, 35, 0, 16, 3, 8197, 0, 109, 1],
    [213, 10, 5, 1, 6, 5, 15, 0, 16, 6, 3, 0, 105, 3],
    [213, 10, 0, 0, 0, 0, 25, 12, 16, 9, 8197, 0, 109, 2],
    [213, 10, 0, 0, 0, 0, 15, 12, 16, 10, 8197, 0, 105, 6],
    [213, 10, 0, 0, 0, 0, 20, 12, 16, 11, 8197, 0, 105, 1],
    [214, 10, 1, 0, 1, 0, 15, 0, 16, 0, 3, 0, 108, 15],
    [214, 10, 3, 0, 3, 0, 15, 0, 16, 0, 3, 0, 108, 16],
    [215, 10, 5, 6, 0, 0, 20, 0, 12, 0, 4, 16, 101, 9],
    [215, 15, 1, 0, 1, 0, 25, 0, 16, 0, 3, 16, 110, 1],
    [215, 10, 1, 5, 0, 0, 60, 0, 16, 0, 4, 16, 111, 1],
    [215, 10, 2, 5, 0, 0, 105, 0, 16, 0, 4628, 16, 110, 3]
  ];
  var SCENES = ROWS.map(
    ([id, weight, spotStart, hdgStart, spotEnd, hdgEnd, length, fromSlot, toSlot, day, flags, place, ads, tag], index) => ({
      index,
      id,
      weight,
      spotStart,
      hdgStart,
      spotEnd,
      hdgEnd,
      length,
      fromSlot,
      toSlot,
      day,
      flags,
      place,
      ads,
      tag
    })
  );

  // src/story/sequence.ts
  var NO_PLACE = 65535;
  var NO_TIDE = 65535;
  var MODE_ISLAND = 0;
  var MODE_NIGHT = 1;
  var MODE_NO_ISLAND = 2;
  var KIND_OPENING = 1;
  var KIND_MIDDLE = 2;
  var KIND_CLOSING = 4;
  var KIND_DAY = 128;
  var SEQUENCE_BUDGET = 300;
  var UNLIMITED_BUDGET = 999;
  var QUEUE_LIMIT = 298;
  var LAST_DAY = 11;
  var PLACE_LEFT = 32;
  var PLACE_LOW = 16;
  var PLACE_BITS = 63;
  var PLACE_QUARTERS = [[1, 4], [2, 8], [4, 16], [8, 32]];
  function makeStoryWorld(random) {
    const island = {};
    resetIslandFlags(island);
    return {
      random,
      days: { numDays: 0, introduction: 0, year: 0, month: 0, day: 0 },
      memory: { lastClosing: null, lastExtra: null, dayScene: null, dayScenePicked: false, newSequence: false },
      island,
      sequence: { queue: [], position: 0, slot: 0, holiday: 0, spot: 0, heading: 0 },
      startTime: 900
    };
  }
  function resetIslandFlags(flags) {
    Object.assign(flags, { place: NO_PLACE, lowTide: NO_TIDE, mode: MODE_ISLAND, still: false, noRaft: false, holidayShown: true });
  }
  function applySceneFlags(flags, entry) {
    if (entry.flags & SCENE_NO_LOW_TIDE) flags.lowTide = 0;
    if (entry.flags & SCENE_NO_RAFT) flags.noRaft = true;
    if (entry.flags & SCENE_NO_HOLIDAY) flags.holidayShown = false;
    if (entry.flags & SCENE_STILL) flags.still = true;
    if (entry.flags & SCENE_NIGHT) flags.mode = MODE_NIGHT;
    if (entry.flags & SCENE_NO_ISLAND) flags.mode = MODE_NO_ISLAND;
    if (flags.place === NO_PLACE && entry.place & PLACE_BITS) flags.place = 0;
    if (entry.place & PLACE_LEFT) flags.place = 1;
    else if (entry.place & PLACE_LOW) flags.place = 2;
    for (const [from, to] of PLACE_QUARTERS) if (entry.place & from) flags.place |= to;
  }
  function fitsIsland(place, entryPlace) {
    if (place === NO_PLACE) return true;
    if (entryPlace & 32 && place & 42) return false;
    if (entryPlace & 16 && place & 21) return false;
    if (entryPlace & 1) {
      if (!(entryPlace & 2) && place & 42) return false;
      if (!(entryPlace & 4) && place & 48) return false;
    }
    if (entryPlace & 2) {
      if (!(entryPlace & 1) && place & 21) return false;
      if (!(entryPlace & 8) && place & 48) return false;
    }
    if (entryPlace & 4) {
      if (!(entryPlace & 8) && place & 42) return false;
      if (!(entryPlace & 1) && place & 12) return false;
    }
    if (entryPlace & 8) {
      if (!(entryPlace & 4) && place & 21) return false;
      if (!(entryPlace & 2) && place & 12) return false;
    }
    return true;
  }
  function advanceDays(world, clock) {
    const { days, memory } = world;
    if (days.year !== clock.year || days.month !== clock.month || days.day !== clock.day) {
      if (days.numDays < days.introduction) days.numDays++;
      if (days.numDays > LAST_DAY || days.numDays < 2) {
        days.introduction = 1;
        days.numDays = 1;
      }
      days.year = clock.year;
      days.month = clock.month;
      days.day = clock.day;
    }
    if (memory.newSequence && memory.dayScenePicked && days.introduction <= days.numDays) days.introduction++;
    memory.dayScenePicked = false;
    memory.newSequence = false;
  }
  function pickScene(world, kind, slot, budget) {
    const { random, days, island } = world;
    if (kind === KIND_CLOSING) {
      budget = UNLIMITED_BUDGET;
    } else if (kind === KIND_DAY) {
      if (random.next() % 10 !== 0) return null;
      days.introduction = days.numDays;
      budget = UNLIMITED_BUDGET;
    }
    const marked = [];
    let total = 0;
    for (const entry of SCENES) {
      const matches = kind === KIND_DAY && entry.day === days.introduction || (entry.flags & kind) !== 0 && entry.tag !== 0 && entry.fromSlot <= slot && entry.day === 0 && slot < entry.toSlot && Math.trunc(entry.length / 2) < budget && fitsIsland(island.place, entry.place);
      if (!matches) continue;
      marked.push(entry);
      total += entry.weight;
    }
    if (total === 0) return null;
    let left = random.next() % total + 1;
    for (const entry of marked) {
      left -= entry.weight;
      if (left <= 0) return entry;
    }
    return null;
  }
  function buildQueue(world, slot) {
    const { random, memory, island, days } = world;
    let closing = null;
    let extra = null;
    const day = pickScene(world, KIND_DAY, slot, 0);
    if (day && day !== memory.lastClosing && day !== memory.lastExtra) {
      memory.dayScene = day;
      if (day.flags & SCENE_CLOSES) closing = day;
      else extra = day;
    }
    while (!closing || closing === memory.lastClosing || extra && closing.flags & SCENE_OPENS) {
      closing = pickScene(world, KIND_CLOSING, slot, 0);
    }
    let budget = SEQUENCE_BUDGET - closing.length;
    applySceneFlags(island, closing);
    memory.lastClosing = closing;
    if (extra) {
      budget -= extra.length;
      applySceneFlags(island, extra);
    }
    memory.lastExtra = extra;
    if (closing.day === days.introduction || (extra == null ? void 0 : extra.day) === days.introduction) memory.dayScenePicked = true;
    const queue = [];
    let extraLeft = extra !== null;
    if (closing.flags & SCENE_OPENS) {
      budget = 0;
    } else if (extra && extra.flags & SCENE_OPENS && random.percent(50) !== 0) {
      queue.push(extra);
      extraLeft = false;
    } else {
      const opening = pickScene(world, KIND_OPENING, slot, budget);
      if (!opening) return [];
      queue.push(opening);
      budget -= opening.length;
      applySceneFlags(island, opening);
    }
    while (budget !== 0 && queue.length < QUEUE_LIMIT) {
      if (extraLeft && random.percent(5) !== 0) {
        queue.push(extra);
        extraLeft = false;
        continue;
      }
      const entry = pickScene(world, KIND_MIDDLE, slot, budget);
      if (!entry) break;
      let count2 = 1;
      if (entry.flags & SCENE_REPEATS) {
        do {
          do
            count2 = random.percent(10, 20, 30, 20, 10, 10);
          while (count2 === 0);
        } while (count2 > 1 && entry.length * count2 > budget);
      }
      for (; count2 !== 0 && queue.length < QUEUE_LIMIT; count2--) {
        queue.push(entry);
        budget -= entry.length;
        applySceneFlags(island, entry);
      }
    }
    queue.push(closing);
    return queue;
  }
  function newSequence(world, clock) {
    const { sequence } = world;
    sequence.queue = [];
    sequence.position = 0;
    sequence.slot = timeSlot(clock, world.startTime);
    sequence.holiday = holidayOf(clock);
    resetIslandFlags(world.island);
    advanceDays(world, clock);
    sequence.queue = buildQueue(world, sequence.slot);
    const first = sequence.queue[0];
    if (first) {
      sequence.spot = first.spotStart;
      sequence.heading = first.hdgStart;
    }
  }

  // src/island/island.ts
  var OCEANS = ["OCEAN00.SCR", "OCEAN01.SCR", "OCEAN02.SCR"];
  var NIGHT = "NIGHT.SCR";
  var NIGHT_SLOT = 12;
  var FILL_COLOR = 5;
  var GLINT_COLOR = 15;
  var ISLAND_X = 289;
  var ISLAND_Y = 279;
  var NO_SPRITE = -1;
  var SURF_PERIOD = 4;
  var SURF_FRAMES = 3;
  var WAVE_PERIOD = 10;
  var CLOUD_RECORDS = 15;
  var WAVE_RECORDS = 30;
  var LAST_RAFT = 5;
  var TTM_LEFT = 272;
  var HIGH_TIDE_SURF = [[271, 306, 72, 29, 3, 0], [365, 319, 156, 25, 6, 1], [519, 303, 65, 32, 9, 2]];
  var LOW_TIDE_SURF = [
    [234, 323, 120, 48, 30, 0],
    [368, 356, 171, 28, 33, 1],
    [559, 323, 81, 48, 36, 2],
    [130, 340, 97, 29, 39, 0]
  ];
  var HOLIDAY_SPOTS = {
    1: [0, 411, 298, 40, 34],
    2: [2, 405, 267, 56, 65],
    3: [3, 362, 155, 152, 47],
    4: [1, 334, 286, 128, 48]
  };
  var CLOUD_SPRITES = [15, 16, 17];
  var WAVE_FRAMES = [[18, 19, 20, 21, 20, 19, 18], [22, 23, 24, 25, 24, 23, 22], [26, 27, 28, 29, 28, 27, 26]];
  var WAVE_AREAS = [
    [-10, 249, 650, 40],
    [-40, 289, 680, 93],
    [-70, 382, 710, 142]
  ];
  var GLINT = 0;
  var SMALL = 0;
  var MEDIUM = 1;
  var LARGE = 2;
  var drifter = () => ({ x: 0, y: 0, frame: 0, kind: 0, period: 0, countdown: 0 });
  function makeIsland(device, world, timers, settings) {
    return {
      device,
      world,
      timers,
      settings,
      speed: 0,
      background: null,
      raft: null,
      holidays: null,
      x: 0,
      y: 0,
      raftFrame: 0,
      surf: [0, 0, 0],
      wind: 1,
      clouds: Array.from({ length: CLOUD_RECORDS }, drifter),
      cloudCount: 0,
      cloudsLeft: [0, 0, 0],
      waves: Array.from({ length: WAVE_RECORDS }, drifter),
      waveCount: 0,
      wavesLeft: [0, 0, 0, 0]
    };
  }
  function drawIntro(device) {
    device.setSource(SURFACE_B);
    device.setTarget(SURFACE_B);
    device.loadScreen("INTRO.SCR");
    device.setTarget(SURFACE_A);
    device.copyRect(0, 0, SCREEN_W, SCREEN_H);
  }
  function drawIsland(island) {
    const { device, world } = island;
    const flags = world.island;
    if (world.sequence.holiday !== 0 && !island.holidays) island.holidays = device.loadSheet("HOLIDAY.BMP");
    if (!island.background) {
      island.background = device.loadSheet("BACKGRND.BMP");
      island.raft = device.loadSheet("MRAFT.BMP");
      if (!island.background) island.cloudCount = island.waveCount = 0;
      return island.background !== null && island.raft !== null;
    }
    device.setTarget(SURFACE_C);
    if (!island.settings.background || flags.mode === MODE_NO_ISLAND) device.fillRect(0, 0, SCREEN_W, SCREEN_H, FILL_COLOR);
    else if (flags.mode === MODE_ISLAND && world.sequence.slot < NIGHT_SLOT) device.loadScreen(OCEANS[island.world.random.next() % OCEANS.length]);
    else device.loadScreen(NIGHT);
    if (flags.lowTide === NO_TIDE) flags.lowTide = island.world.random.next() & 1;
    placeIsland(island);
    island.x -= ISLAND_X;
    island.y -= ISLAND_Y;
    if (flags.mode !== MODE_NO_ISLAND) {
      drawRaft(island, true);
      sprite(island, 0, 289, 279);
      if (flags.lowTide === 1) {
        sprite(island, 1, 250, 303);
        sprite(island, 2, 151, 328);
      }
      island.timers.surf = 0;
      island.surf = [2, 2, 2];
      drawSurf(island);
      sprite(island, 14, 397, 279);
      sprite(island, 13, 443, 148);
      sprite(island, 12, 366, 122);
    }
    device.setSource(SURFACE_C);
    device.setTarget(SURFACE_B);
    device.copyRect(0, 0, SCREEN_W, SCREEN_H);
    device.addDirtyRect(0, 0, SCREEN_W, SCREEN_H, SURFACE_B, SURFACE_A, 0);
    island.waveCount = !island.settings.waves || flags.still ? 0 : WAVE_RECORDS;
    resetOceanWaves(island);
    island.cloudCount = island.settings.clouds ? CLOUD_RECORDS : 0;
    initClouds(island);
    animateIsland(island, true);
    drawHoliday(island, true);
    return true;
  }
  function animateIsland(island, first) {
    const flags = island.world.island;
    if (flags.mode === MODE_NO_ISLAND) return;
    island.device.setTarget(SURFACE_B);
    island.device.setSource(SURFACE_C);
    animateOceanWaves(island);
    if (first) animateClouds(island);
    if (!first && flags.still) return;
    drawSurf(island);
    drawRaft(island, false);
  }
  function ttmOffset(island, left) {
    if (island.world.island.mode === MODE_NO_ISLAND) return { x: 0, y: 0 };
    return { x: island.x + 1 + (left ? TTM_LEFT : 0), y: island.y };
  }
  function drawHoliday(island, full) {
    const flags = island.world.island;
    const spot = HOLIDAY_SPOTS[island.world.sequence.holiday];
    if (!spot || !island.holidays || !flags.holidayShown || flags.mode === MODE_NO_ISLAND) return;
    const [index, dx, dy, w, h] = spot;
    const x = island.x + dx;
    const y = island.y + dy;
    if (full || island.device.dirtyOverlaps(x, y, w, h, SURFACE_A, 0)) island.device.drawSprite(island.holidays, index, x, y, 0);
  }
  function rectOverlap(x, y, w, h, rx, ry, rw, rh) {
    const inside = !(x < rx || rx + rw <= x + w || y < ry || ry + rh <= y + h);
    const touches = !(x + w < rx || rx + rw <= x || y + h < ry || ry + rh <= y);
    return Number(inside) + Number(touches);
  }
  function redrawIslandOver(island, image2, x, y, scenery) {
    const { device } = island;
    const w = image2.width;
    const h = image2.height;
    const over = (rx, ry, rw, rh) => rectOverlap(x, y, w, h, island.x + rx, island.y + ry, rw, rh) !== 0;
    const under = ([rx, ry, rw, rh]) => rectOverlap(x, y + h, w, 1, island.x + rx, island.y + ry, rw, rh) !== 0;
    device.setClip({ x1: x, y1: y, x2: x + w, y2: y + h });
    if (!scenery) {
      if (y + h < island.y + 293 && over(443, 148, 22, 145)) sprite(island, 13, 443, 148);
    } else {
      if (over(0, 214, 640, 266)) {
        if (island.world.island.lowTide === 1) {
          if (over(151, 328, 57, 30)) sprite(island, 2, 151, 328);
          if (under(LOW_TIDE_SURF[3])) drawSurfSpot(island, LOW_TIDE_SURF[3]);
          if (over(289, 279, 279, 51)) sprite(island, 0, 289, 279);
          if (over(250, 303, 380, 69)) sprite(island, 1, 250, 303);
          for (const spot of LOW_TIDE_SURF.slice(0, 3)) if (under(spot)) drawSurfSpot(island, spot);
        } else {
          if (over(289, 279, 279, 51)) sprite(island, 0, 289, 279);
          for (const spot of HIGH_TIDE_SURF) if (under(spot)) drawSurfSpot(island, spot);
        }
      }
      if (over(443, 148, 22, 145)) sprite(island, 13, 443, 148);
      if (over(366, 122, 148, 69)) sprite(island, 12, 366, 122);
      if (over(397, 279, 104, 38)) sprite(island, 14, 397, 279);
    }
    device.setClip(null);
  }
  function sprite(island, index, dx, dy) {
    if (island.background) island.device.drawSprite(island.background, index, island.x + dx, island.y + dy, 0);
  }
  function image(island, index) {
    var _a;
    return (_a = island.background) == null ? void 0 : _a.images[index];
  }
  function randomPlace(island, spriteIndex, xBase, yBase, xRange, yRange) {
    const { random } = island.world;
    if (spriteIndex !== NO_SPRITE) {
      const picture = image(island, spriteIndex);
      xRange -= picture.width;
      yRange -= picture.height;
    }
    if (xRange < 0 || yRange < 0) return [0, 0];
    const x = xBase + (xRange === 0 ? 0 : random.next() % xRange);
    const y = yBase + (yRange === 0 ? 0 : random.next() % yRange);
    return [x, y];
  }
  function placeIsland(island) {
    const flags = island.world.island;
    if (flags.place === NO_PLACE) flags.place = 0;
    const place = flags.place;
    if (place & 2) {
      [island.x, island.y] = [289, 299];
      return;
    }
    if (place & 1) {
      [island.x, island.y] = [17, 309];
      return;
    }
    let [left, width, height] = flags.lowTide === 1 ? [168, 111, 59] : [67, 226, 129];
    let top = 255;
    if (place !== 0) {
      if (place === 16 || place === 32 || place === 48) top = Math.trunc(height / 2) + 255;
      if (!(place & 4 && place & 16 || place & 8 && place & 32)) height = Math.trunc(height / 2);
      if (place === 8 || place === 32 || place === 40) left += Math.trunc(width / 2);
      if (!(place & 4 && place & 8 || place & 16 && place & 32)) width = Math.trunc(width / 2);
    }
    [island.x, island.y] = randomPlace(island, NO_SPRITE, left, top, width, height);
  }
  function drawRaft(island, full) {
    if (full) island.raftFrame = Math.min(Math.max(island.world.days.numDays - 1, 1), LAST_RAFT);
    const flags = island.world.island;
    if (!island.raft || island.raftFrame === 0 || flags.noRaft) return;
    const index = island.raftFrame - 1;
    const picture = island.raft.images[index];
    if (!picture) return;
    const [x, y] = flags.lowTide === 0 ? [island.x + 513, island.y + 266] : [island.x + 530, island.y + 281];
    if (!full && !island.device.dirtyOverlaps(x, y, picture.width, picture.height, SURFACE_A, 0)) return;
    island.device.drawSprite(island.raft, index, x, y, 0);
    if (!full) redrawIslandOver(island, picture, x, y, true);
  }
  function surfSpots(island) {
    return island.world.island.lowTide === 0 ? HIGH_TIDE_SURF : LOW_TIDE_SURF;
  }
  function drawSurfSpot(island, [dx, dy, , , base, counter]) {
    sprite(island, base + island.surf[counter], dx, dy);
  }
  function drawSurf(island) {
    let advanced = false;
    if (island.timers.surf === 0) {
      island.timers.surf = SURF_PERIOD;
      const surf = island.surf;
      if (surf[0] === surf[2]) surf[0]++;
      else if (surf[1] === surf[0]) surf[2]++;
      else surf[1]++;
      for (let i = 0; i < surf.length; i++) if (surf[i] >= SURF_FRAMES) surf[i] = 0;
      advanced = true;
    }
    for (const spot of surfSpots(island)) {
      const [dx, dy, w, h] = spot;
      const x = island.x + dx;
      const y = island.y + dy;
      if (!advanced && !island.device.dirtyOverlaps(x, y, w, h, SURFACE_A, 0)) continue;
      drawSurfSpot(island, spot);
      island.device.addDirtyRect(x, y, w, h, SURFACE_B, SURFACE_A, 0);
      if (island.world.island.still) island.device.addDirtyRect(x, y, w, h, SURFACE_B, SURFACE_C, 0);
    }
  }
  function count(counts, index, by) {
    counts[index] = counts[index] + by;
  }
  function setCloud(island, cloud, kind, xBase, xRange) {
    cloud.kind = kind;
    count(island.cloudsLeft, kind, -1);
    [cloud.x, cloud.y] = randomPlace(island, CLOUD_SPRITES[kind], xBase, 1, xRange, 139);
  }
  function initClouds(island) {
    const { random } = island.world;
    island.cloudsLeft = [8, 4, 2];
    island.wind = random.percent(50) === 0 ? 1 : -1;
    for (const cloud of island.clouds) {
      cloud.x = 0;
      cloud.y = 0;
      if (random.percent(30) === 0) continue;
      const pick = random.percent(5, 10, 15);
      const left = island.cloudsLeft;
      let kind = null;
      if (pick === 1 && left[LARGE]) kind = LARGE;
      else if ((pick === 1 || pick === 2) && left[MEDIUM]) kind = MEDIUM;
      else if (pick >= 1 && left[SMALL]) kind = SMALL;
      if (kind === null) continue;
      setCloud(island, cloud, kind, -island.device.horizontalPadding, SCREEN_W + 2 * island.device.horizontalPadding);
      cloud.period = random.next() % 5 + 6;
      cloud.countdown = random.next() % cloud.period;
      cloud.frame = 0;
    }
  }
  function animateClouds(island) {
    const { random } = island.world;
    const { device } = island;
    const active = island.clouds.slice(0, island.cloudCount);
    for (const cloud of active) {
      if (cloud.x !== 0 || cloud.y !== 0) continue;
      const pick = random.percent(20, 30, 50);
      const kind = pick === 1 ? LARGE : pick === 2 ? MEDIUM : pick === 3 ? SMALL : null;
      if (kind === null || island.cloudsLeft[kind] === 0) continue;
      setCloud(island, cloud, kind, island.wind === 1 ? -1e3 - device.horizontalPadding : SCREEN_W + device.horizontalPadding, 1e3);
      cloud.countdown = 0;
      cloud.frame = 0;
      cloud.period = random.next() % 5 + 6;
    }
    for (const cloud of active) {
      if (cloud.x === 0 && cloud.y === 0) continue;
      if (cloud.countdown-- !== 0) continue;
      const picture = image(island, CLOUD_SPRITES[cloud.kind]);
      cloud.countdown = cloud.period;
      device.addDirtyRect(cloud.x, cloud.y, picture.width, picture.height, SURFACE_B, SURFACE_A, 0);
      cloud.x += island.wind;
      if (island.wind < 0 && cloud.x + picture.width < -device.horizontalPadding || island.wind > 0 && cloud.x > SCREEN_W + device.horizontalPadding) {
        cloud.x = 0;
        cloud.y = 0;
        count(island.cloudsLeft, cloud.kind, 1);
      }
    }
    for (const cloud of active) {
      if (cloud.x === 0 && cloud.y === 0) continue;
      const index = CLOUD_SPRITES[cloud.kind];
      const picture = image(island, index);
      const due = cloud.countdown === cloud.period || device.dirtyOverlaps(cloud.x, cloud.y, picture.width, picture.height, SURFACE_A, 0);
      if (!due || cloud.x + picture.width <= -device.horizontalPadding || cloud.x >= SCREEN_W + device.horizontalPadding) continue;
      device.drawSprite(island.background, index, cloud.x, cloud.y, island.wind < 1 ? 0 : MIRROR);
      device.addDirtyRect(cloud.x, cloud.y, picture.width, picture.height, SURFACE_B, SURFACE_A, 0);
      device.addDirtyRect(cloud.x, cloud.y, picture.width, picture.height, SURFACE_B, SURFACE_C, 0);
      redrawIslandOver(island, picture, cloud.x, cloud.y, true);
    }
  }
  function resetOceanWaves(island) {
    island.wavesLeft = [30, 4, 2, 1];
    for (const wave of island.waves) {
      wave.x = 0;
      wave.y = 0;
    }
  }
  function spawnWave(island, wave, pick) {
    const { random } = island.world;
    if (pick === 1) {
      if (!island.wavesLeft[GLINT]) return;
      wave.kind = GLINT;
      wave.period = random.next() % 30 + 10;
      wave.countdown = wave.period;
      [wave.x, wave.y] = randomPlace(island, NO_SPRITE, -island.device.horizontalPadding, 214, SCREEN_W + 2 * island.device.horizontalPadding, 35);
      const hidden = rectOverlap(wave.x, wave.y, 1, 1, island.x + 443, island.y + 148, 22, 145) !== 0 || rectOverlap(wave.x, wave.y, 1, 1, island.x + 366, island.y + 122, 148, 69) !== 0;
      if (hidden) {
        wave.x = 0;
        wave.y = 0;
      } else {
        island.wavesLeft[GLINT]--;
      }
      return;
    }
    const kind = pick - 1;
    if (kind < 1 || kind > 3 || !island.wavesLeft[kind]) return;
    wave.kind = kind;
    wave.frame = 0;
    wave.period = random.percent(30, 50);
    wave.countdown = wave.period;
    const [x, y, w, h] = WAVE_AREAS[kind - 1];
    [wave.x, wave.y] = randomPlace(island, NO_SPRITE, x - island.device.horizontalPadding, y, w + 2 * island.device.horizontalPadding, h);
    count(island.wavesLeft, kind, -1);
  }
  function animateOceanWaves(island) {
    const { random } = island.world;
    const { device, timers } = island;
    for (const wave of island.waves.slice(0, island.waveCount)) {
      if (wave.x === 0 && wave.y === 0 && random.percent(35) !== 0 && island.speed > 100) spawnWave(island, wave, random.percent(35, 5, 5, 5));
      if (wave.x === 0 && wave.y === 0) continue;
      if (wave.kind === GLINT) {
        device.drawLine(wave.x, wave.y, wave.x + 1, wave.y, GLINT_COLOR);
        device.addDirtyRect(wave.x, wave.y, 1, 1, SURFACE_B, SURFACE_A, 0);
        if (timers.waves === 0 && wave.countdown-- === 0) {
          device.addDirtyRect(wave.x, wave.y, 1, 1, SURFACE_B, SURFACE_A, 1);
          device.addDirtyRect(wave.x, wave.y, 1, 1, SURFACE_C, SURFACE_B, 0);
          wave.x = 0;
          wave.y = 0;
          island.wavesLeft[GLINT]++;
        }
        continue;
      }
      if (timers.waves === 0) {
        wave.x += island.wind;
        if (wave.countdown-- === 0) {
          wave.countdown = wave.period;
          wave.frame++;
        }
      }
      const index = WAVE_FRAMES[wave.kind - 1][wave.frame];
      if (index === void 0) {
        wave.x = 0;
        wave.y = 0;
        count(island.wavesLeft, wave.kind, 1);
        continue;
      }
      const picture = image(island, index);
      const spots = island.world.island.lowTide === 1 ? LOW_TIDE_SURF.slice(0, 3) : HIGH_TIDE_SURF;
      const behindSurf = spots.some(([dx, dy, w, h]) => rectOverlap(wave.x, wave.y, picture.width, picture.height, island.x + dx, island.y + dy, w, h) === 2);
      if (behindSurf) continue;
      device.drawSprite(island.background, index, wave.x, wave.y, 0);
      redrawIslandOver(island, picture, wave.x, wave.y, true);
      markIslandDrawn(island, wave.x, wave.y, picture.width, picture.height);
    }
    if (timers.waves === 0) timers.waves = WAVE_PERIOD;
  }
  function markIslandDrawn(island, x, y, w, h) {
    island.device.addDirtyRect(x, y, w, h, SURFACE_B, SURFACE_A, 0);
    island.device.addDirtyRect(x, y, w, h, SURFACE_B, SURFACE_A, 1);
    island.device.addDirtyRect(x, y, w, h, SURFACE_C, SURFACE_B, 0);
  }

  // src/ttm/gdi-device.ts
  var WALK_BITMAPS = "JOHNWALK.BMP";
  var GdiDevice = class {
    constructor(display, draw, archive, hooks) {
      this.display = display;
      this.draw = draw;
      this.archive = archive;
      this.hooks = hooks;
    }
    display;
    draw;
    archive;
    hooks;
    walk;
    get travelPadding() {
      return this.display.padX || this.display.padY ? this.display.visiblePadX : null;
    }
    setSurfaces(source, target) {
      this.display.source = source;
      this.display.target = target;
    }
    setPixel(x, y, color) {
      setPixel(this.target(), this.draw, x, y, color);
    }
    drawLine(x1, y1, x2, y2) {
      drawLine(this.target(), this.draw, x1, y1, x2, y2);
    }
    drawRect(x, y, w, h) {
      drawRect(this.target(), this.draw, x, y, w, h);
    }
    drawCircle(r, cx, cy) {
      drawCircle(this.target(), this.draw, r, cx, cy);
    }
    drawSprite(image2, mirroredCopy, x, y, flags) {
      drawSprite(this.target(), this.draw, image2, x, y, flags, mirroredCopy);
    }
    drawSpriteStretched(image2, x, y, flags, w, h) {
      drawSpriteStretched(this.target(), this.draw, image2, x, y, flags, w, h);
    }
    copyRect(x, y, w, h) {
      this.display.copyRect(x, y, w, h);
    }
    addDirtyRect(x, y, w, h, source, target, age) {
      this.display.mark(x, y, w, h, source, target, age, this.draw.clipOn ? this.draw.clip : null);
    }
    dropDirtyList(source, target, age) {
      this.display.dirty.drop(source, target, age);
    }
    saveZone(id, x, y, w, h) {
      this.display.saveRect(id, x, y, w, h);
    }
    restoreZone(id, x, y, w, h) {
      this.display.restoreRect(id, x, y, w, h);
    }
    loadScreen(name) {
      const resource = this.find(name);
      if (!resource) return;
      const screen = decodeScr(resource.payload);
      this.display.blitScreen({ width: screen.width, height: screen.height, pixels: rawIndices(screen.indexed) }, 0, 0, name);
    }
    loadBitmaps(name, mirroredCopy) {
      const resource = this.find(name);
      if (!resource) return null;
      return { name: name.toUpperCase(), images: decodeBmp(resource.payload).sprites.map(spriteSurface), mirrored: mirroredCopy };
    }
    walkBitmaps() {
      if (this.walk === void 0) this.walk = this.loadBitmaps(WALK_BITMAPS, true);
      return this.walk;
    }
    loadPalette(name) {
      const resource = this.find(name);
      return resource ? decodePal(resource.payload).colors : null;
    }
    playSound(sample) {
      this.hooks.playSound(sample);
    }
    random() {
      return this.hooks.random();
    }
    target() {
      return this.display.surfaces[this.display.target];
    }
    find(name) {
      return this.archive.byName.get(name.toUpperCase());
    }
  };

  // src/decode/ttm-bytecode.ts
  var MAX_WORD_ARGS = 7;
  var STRING_ARG = 15;
  var WORD_PAIR_LIST_OPCODES = /* @__PURE__ */ new Set([44831, 44847]);
  function readTtmInstruction(bytecode, offset2) {
    const view = new DataView(bytecode.buffer, bytecode.byteOffset, bytecode.byteLength);
    const opcode = view.getUint16(offset2, true);
    const argCode = opcode & 15;
    let next = offset2 + 2;
    const readWords = (count2) => {
      const values = Array.from({ length: count2 }, (_, i) => view.getUint16(next + 2 * i, true));
      next += 2 * count2;
      return values;
    };
    if (argCode <= MAX_WORD_ARGS) return { offset: offset2, opcode, args: readWords(argCode), next };
    const where = `TTM opcode 0x${opcode.toString(16).padStart(4, "0")} at ${offset2}`;
    if (argCode !== STRING_ARG) throw new Error(`${where}: arg code ${argCode} is invalid`);
    if (WORD_PAIR_LIST_OPCODES.has(opcode)) {
      const [pairs] = readWords(1);
      return { offset: offset2, opcode, args: [pairs, ...readWords(pairs * 2)], next };
    }
    const end = bytecode.indexOf(0, next);
    if (end < 0) throw new Error(`${where}: string runs past the end`);
    const text = String.fromCharCode(...bytecode.subarray(next, end));
    const field = end + 1 - next;
    return { offset: offset2, opcode, args: [], text, next: next + field + (field & 1) };
  }

  // src/ttm/opcodes.ts
  var OP = {
    SCREEN_TO_BACKGROUND: 32,
    FREE_PALETTE: 112,
    FREE_IMAGES: 128,
    FREE_ZONE: 192,
    PURGE: 272,
    KEEP_DRAWINGS: 1280,
    ERASE_DRAWINGS: 1296,
    UPDATE: 4080,
    SET_DELAY: 4129,
    SET_BMP_SLOT: 4177,
    SET_PALETTE_SLOT: 4193,
    LOCAL_TAG: 4353,
    TAG: 4369,
    SET_ZONE_SLOT: 4385,
    GOTO_TAG: 4609,
    PLAY_SAMPLE_ALIAS: 4865,
    STOP_SAMPLE_ALIAS: 4881,
    SET_COLORS: 8194,
    MIRROR_NEXT_LOAD: 8210,
    RANDOM_DELAY: 8226,
    CALL_PAGE: 12291,
    DIRTY_SCREEN: 12547,
    SET_CLIP_ZONE: 16388,
    COPY_TO_BACKGROUND: 16900,
    NO_OP_4214: 16916,
    DRAW_PIXEL: 40962,
    SAVE_ZONE: 41044,
    RESTORE_ZONE: 41060,
    DRAW_LINE: 41124,
    DRAW_RECT: 41220,
    DRAW_RECT_OUTLINE: 41236,
    DRAW_CIRCLE: 41988,
    DRAW_CIRCLE_OUTLINE: 42020,
    DRAW_SPRITE: 42244,
    DRAW_SPRITE_STRETCHED: 42246,
    DRAW_SPRITE_FLIPPED: 42260,
    DRAW_SPRITE_FLIPPED_STRETCHED: 42262,
    DRAW_SPRITE_MIRRORED: 42276,
    DRAW_SPRITE_MIRRORED_STRETCHED: 42278,
    DRAW_SPRITE_MIRRORED_FLIPPED: 42292,
    DRAW_SPRITE_MIRRORED_FLIPPED_STRETCHED: 42294,
    MARK_ZONE_DIRTY: 42497,
    COPY_SURFACE_RECT: 46598,
    PLAY_SAMPLE: 49233,
    STOP_SAMPLE: 49249,
    LOAD_SCREEN: 61471,
    LOAD_IMAGE: 61487,
    LOAD_PALETTE: 61535
  };
  var TTM_OPCODE_NAMES = Object.fromEntries(
    Object.entries(OP).map(([k, v]) => [v, k])
  );

  // src/ttm/travel.ts
  var passages = {
    "GJVIS5.TTM": [
      { first: 2, last: 54, sheets: ["GJVIS52.BMP"], start: ["L", 6], end: ["R", 629] },
      { first: 77, last: 113, sheets: ["GJVIS52.BMP"], start: ["R", 628], end: null },
      { first: 120, last: 131, sheets: ["GJVIS52.BMP"], start: null, end: ["R", 633] }
    ],
    "GJVIS5W.TTM": [
      { first: 2, last: 54, sheets: ["GJVIS52.BMP"], start: ["L", 6], end: ["R", 629] },
      { first: 78, last: 114, sheets: ["GJVIS52.BMP"], start: ["R", 634], end: null },
      { first: 122, last: 133, sheets: ["GJVIS52.BMP"], start: null, end: ["R", 633] }
    ],
    "GJVIS3.TTM": [
      { first: 14, last: 55, sheets: ["GJVIS3.BMP"], start: ["R", 633], end: ["L", 34] },
      { first: 60, last: 101, sheets: ["GJVIS3.BMP"], start: ["L", 8], end: ["R", 624] },
      { first: 102, last: 134, sheets: ["GJVIS3.BMP"], start: ["R", 634], end: null },
      { first: 155, last: 186, sheets: ["GJVIS3.BMP"], start: null, end: ["L", 7] }
    ],
    "WOULDBE.TTM": [
      { first: 17, last: 48, sheets: ["BOAT.BMP", "WOULDBE.BMP"], start: ["R", 626], end: ["L", 15] },
      { first: 65, last: 95, sheets: ["BOAT.BMP", "WOULDBE.BMP"], start: ["L", 14], end: null },
      { first: 114, last: 144, sheets: ["BOAT.BMP", "WOULDBE.BMP"], start: null, end: ["R", 630] },
      { first: 147, last: 177, sheets: ["BOAT.BMP", "WOULDBE.BMP"], start: ["R", 621], end: null },
      { first: 199, last: 219, sheets: ["BOAT.BMP", "WOULDBE.BMP"], start: null, end: ["L", 8] }
    ],
    "GJNAT3.TTM": [
      { first: 2, last: 36, sheets: ["BOAT.BMP", "GJNAT3.BMP"], start: ["L", 23], end: null },
      { first: 169, last: 187, sheets: ["BOAT.BMP", "GJNAT3.BMP"], start: null, end: ["R", 639] }
    ],
    "GJVIS6.TTM": [
      { first: 25, last: 43, sheets: ["TANKER.BMP"], start: ["L", 10], end: null },
      { first: 84, last: 100, sheets: ["TANKER.BMP"], start: null, end: ["L", 4] },
      { first: 113, last: 122, sheets: ["GJVIS6.BMP"], start: null, end: ["R", 570] },
      { first: 123, last: 153, sheets: ["GJPROW.BMP"], start: ["L", 30], end: ["R", 624] }
    ],
    "GJGULIVR.TTM": [
      { first: 101, last: 141, sheets: ["SHIPS.BMP"], start: ["L", 13], end: null },
      { first: 321, last: 357, sheets: ["SHIPS.BMP"], start: null, end: ["R", 597] },
      { first: 358, last: 412, sheets: ["GJGULL1.BMP"], start: ["L", 3], end: null },
      { first: 450, last: 472, sheets: ["GJGULL1.BMP"], start: null, end: ["R", 639] }
    ],
    "MJSAND.TTM": [
      { first: 128, last: 168, sheets: ["SHIPS.BMP"], start: ["L", 13], end: null }
    ],
    "GJLILIPU.TTM": [
      { first: 11, last: 51, sheets: ["SHIPS.BMP"], start: ["L", 13], end: null }
    ],
    "MJREAD.TTM": [
      { first: 81, last: 107, sheets: ["GJGULL1.BMP"], start: ["L", 14], end: null }
    ],
    "GJGULL1.TTM": [
      { first: 1, last: 27, sheets: ["GJGULL1.BMP"], start: ["L", 14], end: null }
    ],
    "MJBATH.TTM": [
      { first: 80, last: 92, sheets: ["GJGULL1.BMP"], start: ["R", 629], end: null },
      { first: 109, last: 132, sheets: ["GJGULL1.BMP"], start: null, end: ["L", 24] },
      { first: 134, last: 151, sheets: ["GJGULL1.BMP"], start: ["L", 23], end: null }
    ],
    // A hooked fish tows Johnny out, back across the water, then past the island again.
    "MJFISHC.TTM": [
      { first: 224, last: 229, sheets: ["GJCATCH1.BMP"], start: null, end: ["R", 603] },
      { first: 231, last: 241, sheets: ["GJCATCH1.BMP"], start: ["R", 439], end: ["L", 18] },
      { first: 243, last: 254, sheets: ["GJCATCH1.BMP"], start: ["L", 164], end: ["R", 595] }
    ],
    "SJLEAVES.TTM": [
      { first: 23, last: 42, sheets: ["SLEVEJM1.BMP"], start: ["L", 8], end: null },
      { first: 123, last: 150, sheets: ["SRAFT.BMP", "SLEVEJC1.BMP", "SLEVEJC3.BMP"], start: null, end: ["R", 619] }
    ],
    "SJMSSGE.TTM": [
      { first: 2, last: 27, sheets: ["MJBTL2.BMP"], start: ["L", 181], end: null }
    ]
  };
  function offset(route, page, origin, pad) {
    function shift2(edge) {
      if (!edge) return 0;
      return edge[0] === "L" ? -pad + 1 - origin - edge[1] : SCREEN_W + pad - 2 - origin - edge[1];
    }
    const t = Math.max(0, Math.min(1, (page - route.first) / (route.last - route.first)));
    return Math.round(shift2(route.start) * (1 - t) + shift2(route.end) * t);
  }
  function placeTraveler(slot, page, op, args, origin, top, pad) {
    var _a;
    const routes = slot.name && passages[slot.name];
    if (!routes) return;
    const rect = op === OP.DRAW_RECT || op === OP.COPY_TO_BACKGROUND;
    for (const route of routes) {
      if (rect && route.sheets[0] === "GJPROW.BMP" && page >= route.first && page <= route.last + 2) {
        const right = args[0] + args[2] + offset(route, page, origin, pad);
        args[0] = -Math.ceil(pad / 8) * 8;
        args[2] = Math.max(0, right - args[0]);
        return;
      }
      if (rect || page < route.first || page > route.last) continue;
      const sheet = (_a = slot.bitmaps[args[3]]) == null ? void 0 : _a.name;
      if (!sheet || !route.sheets.includes(sheet)) continue;
      if (sheet === "GJNAT3.BMP" && args[1] - top >= 200) return;
      if (sheet === "GJGULL1.BMP" && args[2] >= 27) return;
      args[0] += offset(route, page, origin, pad);
      return;
    }
  }

  // src/ttm/state.ts
  var BMP_SLOTS = 6;
  var PALETTE_SLOTS = 6;
  var ZONE_SLOTS = 12;
  var wholeScreen = () => ({ x1: 0, y1: 0, x2: SCREEN_W - 1, y2: SCREEN_H - 1 });
  function makeTtmSlot(id, ttm) {
    return {
      id,
      ttm,
      bitmaps: new Array(BMP_SLOTS).fill(null),
      palettes: new Array(PALETTE_SLOTS).fill(null),
      zones: new Array(ZONE_SLOTS).fill(null)
    };
  }
  function makeThread(slot = makeTtmSlot(0, null)) {
    return {
      slot,
      replay: false,
      paletteSlot: 0,
      bmpSlot: 0,
      zoneSlot: 0,
      foreground: 15,
      background: 15,
      clipOn: true,
      clip: wholeScreen()
    };
  }
  function zoneId(slotId, zone) {
    return slotId * ZONE_SLOTS + zone;
  }
  function loadThreadDrawState(thread, draw) {
    draw.foreground = thread.foreground;
    draw.background = thread.background;
    draw.clipOn = thread.clipOn;
    draw.clip = { ...thread.clip };
  }
  function resetDrawClip(draw) {
    draw.clipOn = true;
    draw.clip = wholeScreen();
  }

  // src/ttm/page-runner.ts
  var WALK_BITMAPS2 = "JOHNWALK.BMP";
  var SPRITE_OPCODES = /* @__PURE__ */ new Set([
    OP.DRAW_SPRITE,
    OP.DRAW_SPRITE_STRETCHED,
    OP.DRAW_SPRITE_FLIPPED,
    OP.DRAW_SPRITE_FLIPPED_STRETCHED,
    OP.DRAW_SPRITE_MIRRORED,
    OP.DRAW_SPRITE_MIRRORED_STRETCHED,
    OP.DRAW_SPRITE_MIRRORED_FLIPPED,
    OP.DRAW_SPRITE_MIRRORED_FLIPPED_STRETCHED
  ]);
  var int8 = (value) => value << 24 >> 24;
  var int162 = (value) => value << 16 >> 16;
  var isDrawOpcode = (opcode) => (opcode & 61440) === 40960;
  var isStretched = (opcode) => (opcode & 15) === 6;
  function makeTtmEnv(device, draw) {
    return { device, draw, islandX: 0, islandY: 0, pendingPalette: null, mirrorNextLoad: false, keepDrawings: false };
  }
  function runTtmPage(env, thread, page) {
    const run = { delay: null, gotoPage: null, purge: false, screenLoaded: false, callDepth: 0, callX: 0, callY: 0 };
    const ran = runPage(env, thread, page, run);
    return { ran, delay: run.delay, gotoPage: run.gotoPage, purge: run.purge };
  }
  function pageOfTag(ttm, tag) {
    for (let page = 0; page < ttm.pageOffsets.length; page++) {
      const first = readTtmInstruction(ttm.bytecode, ttm.pageOffsets[page]);
      if ((first.opcode === OP.TAG || first.opcode === OP.LOCAL_TAG) && first.args[0] === tag) return page;
    }
    return -1;
  }
  function randomDelay(random, low, high) {
    const remainder = int162((random & 65535) % (high - low & 65535));
    return int162(low + Math.abs(remainder));
  }
  function activatePendingPalette(env, palette) {
    if (!env.pendingPalette) return;
    setPaletteColors(palette, env.pendingPalette);
    env.pendingPalette = null;
  }
  function runPage(env, thread, page, run) {
    var _a;
    const ttm = thread.slot.ttm;
    if (!ttm || page < 0 || page >= ttm.pageCount || page >= ttm.pageOffsets.length) return false;
    run.gotoPage = null;
    let offset2 = ttm.pageOffsets[page];
    for (; ; ) {
      const instruction = readTtmInstruction(ttm.bytecode, offset2);
      offset2 = instruction.next;
      const opcode = remap(instruction.opcode);
      if (opcode === OP.UPDATE) break;
      env.device.setSurfaces(SURFACE_B, SURFACE_B);
      const args = instruction.args.map(int162);
      applyOffsets(env, run, opcode, args);
      if (env.device.travelPadding !== null && (SPRITE_OPCODES.has(opcode) || opcode === OP.DRAW_RECT || opcode === OP.COPY_TO_BACKGROUND)) {
        placeTraveler(thread.slot, page, opcode, args, env.islandX, env.islandY, env.device.travelPadding);
        if (thread.slot.name === "GJVIS6.TTM" && page >= 123 && page < 128 && opcode === OP.DRAW_SPRITE && args[2] === 0 && ((_a = thread.slot.bitmaps[args[3]]) == null ? void 0 : _a.name) === "GJPROW.BMP") {
          const left = -Math.ceil(env.device.travelPadding / 8) * 8;
          if (args[0] > left) {
            const { foreground, background } = env.draw;
            env.draw.foreground = env.draw.background = 12;
            const hull = [left, args[1], args[0] - left, 302];
            drawOpcode(env, thread, OP.DRAW_RECT, hull);
            markDrawn(env, thread, OP.DRAW_RECT, hull);
            env.draw.foreground = foreground;
            env.draw.background = background;
          }
        }
      }
      if ((opcode & 61440) === 49152) {
        if (!thread.replay && opcode === OP.PLAY_SAMPLE) env.device.playSound(args[0]);
      } else if (isDrawOpcode(opcode)) {
        drawOpcode(env, thread, opcode, args);
      } else {
        controlOpcode(env, thread, run, opcode, args, instruction.text ?? "");
      }
      if (isDrawOpcode(opcode)) markDrawn(env, thread, opcode, args);
    }
    if (run.screenLoaded) {
      const clipOn = env.draw.clipOn;
      env.draw.clipOn = false;
      env.device.addDirtyRect(0, 0, SCREEN_W, SCREEN_H, SURFACE_B, SURFACE_A, 0);
      env.draw.clipOn = clipOn;
      run.screenLoaded = false;
    }
    return true;
  }
  function remap(opcode) {
    if (opcode === OP.PLAY_SAMPLE_ALIAS) return OP.PLAY_SAMPLE;
    if (opcode === OP.STOP_SAMPLE_ALIAS) return OP.STOP_SAMPLE;
    return opcode;
  }
  function applyOffsets(env, run, opcode, args) {
    if (opcode === OP.MARK_ZONE_DIRTY) return;
    if (run.callDepth > 0 && isDrawOpcode(opcode)) shift(args, run.callX, run.callY, opcode === OP.DRAW_LINE);
    const islandOpcode = isDrawOpcode(opcode) || opcode === OP.SET_CLIP_ZONE || opcode === OP.COPY_TO_BACKGROUND;
    if (islandOpcode && (env.islandX !== 0 || env.islandY !== 0)) {
      shift(args, env.islandX, env.islandY, opcode === OP.DRAW_LINE || opcode === OP.SET_CLIP_ZONE);
    }
  }
  function shift(args, dx, dy, bothCorners) {
    args[0] = int162((args[0] ?? 0) + dx);
    args[1] = int162((args[1] ?? 0) + dy);
    if (!bothCorners) return;
    args[2] = int162((args[2] ?? 0) + dx);
    args[3] = int162((args[3] ?? 0) + dy);
  }
  function drawOpcode(env, thread, opcode, args) {
    const { device, draw } = env;
    const [x = 0, y = 0, a2 = 0, a3 = 0, a4 = 0, a5 = 0] = args;
    switch (opcode) {
      case OP.DRAW_PIXEL:
        device.setPixel(x, y, int8(draw.foreground));
        return;
      case OP.DRAW_LINE:
        device.drawLine(x, y, a2, a3);
        return;
      case OP.DRAW_RECT:
      case OP.DRAW_RECT_OUTLINE:
        draw.fill = opcode === OP.DRAW_RECT;
        device.drawRect(x, y, a2, a3);
        draw.fill = true;
        return;
      case OP.DRAW_CIRCLE:
      case OP.DRAW_CIRCLE_OUTLINE: {
        draw.fill = opcode === OP.DRAW_CIRCLE;
        const r = a3 >> 1;
        device.drawCircle(r, int162(x + r), int162(y + r));
        draw.fill = true;
        return;
      }
      case OP.SAVE_ZONE:
      case OP.RESTORE_ZONE:
        if (!thread.replay && a2 > 0 && a3 > 0 && x + a2 <= SCREEN_W && y + a3 <= SCREEN_H) zoneEffect(env, thread, opcode, x, y, a2, a3);
        return;
    }
    if (!SPRITE_OPCODES.has(opcode)) return;
    const bitmaps = thread.slot.bitmaps[a3];
    const image2 = bitmaps == null ? void 0 : bitmaps.images[a2];
    if (!bitmaps || !image2) return;
    const flags = opcode >> 4 & 15;
    if (isStretched(opcode)) device.drawSpriteStretched(image2, x, y, flags, a4, a5);
    else device.drawSprite(image2, bitmaps.mirrored, x, y, flags);
  }
  function zoneEffect(env, thread, opcode, x, y, w, h) {
    const { device } = env;
    const slot = thread.slot;
    if (opcode === OP.SAVE_ZONE) {
      slot.zones[0] = { x, y, w, h };
      device.setSurfaces(SURFACE_B, SURFACE_A);
      device.saveZone(zoneId(slot.id, 0), x, y, w, h);
    } else {
      const zone = slot.zones[0];
      device.setSurfaces(SURFACE_B, SURFACE_B);
      if (zone) device.restoreZone(zoneId(slot.id, 0), zone.x, zone.y, zone.w, zone.h);
    }
    device.setSurfaces(SURFACE_B, SURFACE_B);
  }
  function markDrawn(env, thread, opcode, args) {
    var _a;
    const [x = 0, y = 0, a2 = 0, a3 = 0, a4 = 0, a5 = 0] = args;
    switch (opcode) {
      case OP.DRAW_PIXEL:
        addDrawnRect(env, x, y, 8, 1);
        return;
      case OP.DRAW_LINE:
        addDrawnRect(env, Math.min(x, a2), Math.min(y, a3), Math.abs(x - a2) + 8, Math.abs(y - a3) + 2);
        return;
      case OP.DRAW_CIRCLE:
      case OP.DRAW_CIRCLE_OUTLINE:
        addDrawnRect(env, x - 20, y, a2 + 48, a3 + 1);
        return;
      case OP.MARK_ZONE_DIRTY: {
        const zone = thread.slot.zones[x];
        if (zone) addDrawnRect(env, zone.x, zone.y, zone.w, zone.h);
        return;
      }
    }
    if (SPRITE_OPCODES.has(opcode)) {
      const image2 = (_a = thread.slot.bitmaps[a3]) == null ? void 0 : _a.images[a2];
      if (!image2) return;
      if (isStretched(opcode)) addDrawnRect(env, x, y, a4, a5);
      else if (image2.width !== 0) addDrawnRect(env, x, y, image2.width, image2.height + 2);
      return;
    }
    addDrawnRect(env, x, y, a2 + 8, a3 + 2);
  }
  function addDrawnRect(env, x, y, w, h) {
    const [left, top, width, height] = [x, y, w, h].map(int162);
    env.device.addDirtyRect(left, top, width, height, SURFACE_B, SURFACE_A, 0);
    env.device.addDirtyRect(left, top, width, height, SURFACE_B, SURFACE_A, 1);
    if (!env.keepDrawings) env.device.addDirtyRect(left, top, width, height, SURFACE_C, SURFACE_B, 0);
  }
  function controlOpcode(env, thread, run, opcode, args, text) {
    const { device, draw } = env;
    const slot = thread.slot;
    const replay = thread.replay;
    const [a0 = 0, a1 = 0, a2 = 0, a3 = 0, a4 = 0, a5 = 0] = args;
    switch (opcode) {
      case OP.SCREEN_TO_BACKGROUND:
        if (!replay) screenToBackground(env, run);
        return;
      case OP.FREE_PALETTE:
        if (replay) return;
        if (slot.palettes[thread.paletteSlot] === env.pendingPalette) env.pendingPalette = null;
        slot.palettes[thread.paletteSlot] = null;
        return;
      case OP.FREE_IMAGES:
        if (!replay) slot.bitmaps[thread.bmpSlot] = null;
        return;
      case OP.FREE_ZONE:
        if (!replay) slot.zones[thread.zoneSlot] = null;
        return;
      case OP.PURGE:
        run.purge = true;
        return;
      case OP.KEEP_DRAWINGS:
        env.keepDrawings = true;
        return;
      case OP.ERASE_DRAWINGS:
        env.keepDrawings = false;
        return;
      case OP.SET_DELAY:
        run.delay = a0;
        return;
      case OP.SET_BMP_SLOT:
        thread.bmpSlot = a0;
        return;
      case OP.SET_PALETTE_SLOT:
        thread.paletteSlot = a0;
        if (!replay) env.pendingPalette = slot.palettes[a0] ?? null;
        return;
      case OP.SET_ZONE_SLOT:
        thread.zoneSlot = a0;
        return;
      case OP.GOTO_TAG: {
        const page = slot.ttm ? pageOfTag(slot.ttm, a0 & 65535) : -1;
        run.gotoPage = page < 0 ? null : page;
        return;
      }
      case OP.SET_COLORS:
        thread.foreground = draw.foreground = a0 & 255;
        thread.background = draw.background = a1 & 255;
        return;
      case OP.MIRROR_NEXT_LOAD:
        if (!replay) env.mirrorNextLoad = true;
        return;
      case OP.RANDOM_DELAY:
        if (!replay) run.delay = randomDelay(device.random(), a0, a1);
        return;
      case OP.CALL_PAGE:
        callPage(env, thread, run, a0, a1, a2);
        return;
      case OP.DIRTY_SCREEN:
        if (!replay) addDrawnRect(env, 0, 0, SCREEN_W, SCREEN_H);
        return;
      case OP.SET_CLIP_ZONE:
        thread.clipOn = draw.clipOn = true;
        thread.clip = { x1: a0, y1: a1, x2: a2, y2: a3, fullWidth: a2 - a0 === SCREEN_W - 1 };
        draw.clip = { ...thread.clip };
        return;
      case OP.COPY_TO_BACKGROUND:
        if (replay) return;
        copyToBackground(env, a0, a1, a2, a3);
        device.addDirtyRect(a0, a1, a2, a3, SURFACE_B, SURFACE_A, 0);
        return;
      case OP.COPY_SURFACE_RECT:
        if (replay) return;
        device.setSurfaces(surfaceByNumber(a4), surfaceByNumber(a5));
        device.copyRect(a0, a1, a2, a3);
        device.setSurfaces(SURFACE_A, SURFACE_B);
        return;
      case OP.LOAD_SCREEN:
        if (replay) return;
        device.loadScreen(text);
        screenToBackground(env, run);
        return;
      case OP.LOAD_IMAGE:
        if (!replay) loadImage(env, thread, text);
        return;
      case OP.LOAD_PALETTE: {
        if (replay) return;
        const palette = device.loadPalette(text);
        slot.palettes[thread.paletteSlot] = palette;
        env.pendingPalette = palette;
        return;
      }
    }
  }
  function callPage(env, thread, run, x, y, tag) {
    run.callDepth++;
    run.callX = x;
    run.callY = y;
    const purgedBefore = run.purge;
    const page = thread.slot.ttm ? pageOfTag(thread.slot.ttm, tag & 65535) : -1;
    if (page >= 0) runPage(env, thread, page, run);
    if (!purgedBefore) run.purge = false;
    run.callDepth--;
  }
  function screenToBackground(env, run) {
    run.screenLoaded = true;
    copyToBackground(env, 0, 0, SCREEN_W, SCREEN_H);
    env.device.dropDirtyList(SURFACE_C, SURFACE_B, 0);
  }
  function copyToBackground(env, x, y, w, h) {
    env.device.setSurfaces(SURFACE_B, SURFACE_C);
    env.device.copyRect(x, y, w, h);
    env.device.setSurfaces(SURFACE_B, SURFACE_B);
  }
  function surfaceByNumber(n) {
    if (n === 0) return SURFACE_A;
    if (n === 2) return SURFACE_C;
    return SURFACE_B;
  }
  function loadImage(env, thread, name) {
    thread.slot.bitmaps[thread.bmpSlot] = name.toUpperCase() === WALK_BITMAPS2 ? env.device.walkBitmaps() : env.device.loadBitmaps(name, env.mirrorNextLoad);
    env.mirrorNextLoad = false;
  }

  // src/walk/walk-tables.ts
  var MIRRORED_FRAME = 32768;
  var SEGMENTS = [
    { startHeading: 0, endHeading: 0, spot: 0, frames: [] },
    { startHeading: 5, endHeading: 5, spot: 5, frames: [
      [32787, 306, 238],
      [32788, 322, 235],
      [32789, 322, 233],
      [32790, 326, 232],
      [32791, 332, 227],
      [32779, 339, 223],
      [32787, 345, 223],
      [32788, 358, 222],
      [32789, 356, 221],
      [32790, 361, 221],
      [32791, 366, 217],
      [32779, 372, 215],
      [32787, 377, 215],
      [32788, 387, 213],
      [32789, 385, 213],
      [32790, 390, 213]
    ] },
    { startHeading: 6, endHeading: 5, spot: 6, frames: [
      [4, 311, 242],
      [5, 313, 244],
      [6, 324, 240],
      [7, 340, 240],
      [8, 342, 241],
      [1, 345, 243],
      [2, 355, 240],
      [3, 368, 237],
      [32779, 369, 234],
      [32787, 377, 236],
      [32788, 389, 232],
      [32789, 389, 231],
      [32790, 395, 231],
      [32791, 400, 227],
      [32779, 408, 227],
      [32787, 415, 229],
      [32788, 427, 227],
      [32789, 426, 226],
      [32790, 431, 227],
      [32791, 435, 224]
    ] },
    { startHeading: 6, endHeading: 5, spot: 3, frames: [
      [4, 310, 242],
      [5, 315, 244],
      [6, 323, 241],
      [7, 339, 241],
      [8, 340, 242],
      [1, 341, 245],
      [2, 350, 244],
      [3, 362, 242],
      [4, 367, 242],
      [5, 371, 244],
      [6, 380, 241],
      [7, 395, 240],
      [8, 396, 241],
      [1, 398, 244],
      [2, 407, 243],
      [3, 420, 240],
      [4, 428, 241],
      [5, 430, 242],
      [6, 441, 239],
      [7, 456, 238],
      [8, 459, 238],
      [1, 473, 240],
      [2, 483, 239],
      [3, 497, 237],
      [32779, 497, 235],
      [32787, 503, 236],
      [32788, 515, 234],
      [32789, 512, 233],
      [32790, 517, 233]
    ] },
    { startHeading: 6, endHeading: 7, spot: 2, frames: [
      [4, 310, 242],
      [5, 313, 243],
      [6, 324, 241],
      [7, 340, 241],
      [8, 343, 242],
      [1, 346, 245],
      [2, 356, 245],
      [3, 369, 243],
      [32794, 376, 246],
      [32795, 382, 248],
      [32796, 386, 247],
      [32797, 394, 250],
      [32792, 407, 252],
      [32793, 406, 251],
      [32794, 411, 252],
      [32795, 417, 253],
      [32796, 422, 252],
      [32797, 429, 254],
      [32792, 442, 255],
      [32793, 441, 254],
      [32794, 447, 255],
      [32795, 452, 255]
    ] },
    { startHeading: 0, endHeading: 0, spot: 0, frames: [
      [10, 300, 243],
      [32777, 293, 244],
      [32771, 285, 241],
      [23, 299, 240],
      [12, 297, 241],
      [32791, 300, 239],
      [3, 305, 241],
      [9, 300, 244]
    ] },
    { startHeading: 0, endHeading: 0, spot: 0, frames: [
      [16, 300, 243],
      [32785, 294, 243],
      [32768, 285, 241],
      [18, 299, 240],
      [15, 299, 241],
      [32786, 300, 239],
      [0, 305, 241],
      [17, 300, 243]
    ] },
    { startHeading: 3, endHeading: 3, spot: 1, frames: [
      [11, 446, 252],
      [19, 439, 254],
      [20, 433, 253],
      [21, 424, 252],
      [22, 419, 252],
      [23, 413, 249],
      [11, 406, 248],
      [19, 399, 250],
      [20, 393, 249],
      [21, 386, 248],
      [22, 380, 248],
      [23, 374, 245],
      [11, 367, 245],
      [19, 359, 247],
      [20, 353, 246],
      [21, 346, 247],
      [22, 341, 248],
      [23, 334, 244],
      [11, 327, 243],
      [19, 322, 245],
      [20, 318, 245],
      [21, 312, 244],
      [22, 303, 244]
    ] },
    { startHeading: 5, endHeading: 5, spot: 3, frames: [
      [32779, 461, 250],
      [32787, 469, 250],
      [32788, 481, 248],
      [32789, 479, 246],
      [32790, 488, 244],
      [32791, 493, 239],
      [32779, 499, 236],
      [32787, 506, 234],
      [32788, 516, 232],
      [32789, 514, 232],
      [32790, 518, 233]
    ] },
    { startHeading: 0, endHeading: 0, spot: 0, frames: [
      [10, 454, 255],
      [32777, 447, 256],
      [32771, 439, 253],
      [23, 453, 252],
      [12, 451, 253],
      [32791, 454, 251],
      [3, 459, 253],
      [9, 454, 256]
    ] },
    { startHeading: 0, endHeading: 0, spot: 0, frames: [
      [16, 454, 257],
      [32785, 448, 257],
      [32768, 439, 255],
      [18, 453, 254],
      [15, 453, 255],
      [32786, 454, 253],
      [0, 459, 255],
      [17, 454, 257]
    ] },
    { startHeading: 2, endHeading: 2, spot: 1, frames: [
      [32772, 503, 233],
      [32773, 492, 235],
      [32774, 485, 235],
      [32775, 487, 235],
      [32776, 477, 236],
      [32769, 469, 239],
      [32770, 455, 238],
      [32771, 450, 236],
      [32772, 444, 237],
      [32773, 435, 239],
      [32774, 426, 238],
      [32775, 427, 238],
      [32776, 418, 238],
      [32769, 410, 241],
      [32770, 399, 240],
      [32771, 394, 238],
      [32772, 390, 239],
      [32773, 381, 240],
      [32774, 368, 238],
      [32775, 370, 238],
      [32776, 361, 239],
      [32769, 353, 242],
      [32770, 346, 242],
      [32771, 341, 241],
      [32772, 336, 244],
      [32773, 325, 246],
      [32773, 325, 246],
      [32774, 315, 243],
      [32775, 316, 243],
      [32776, 307, 243],
      [32769, 297, 245],
      [32770, 289, 243]
    ] },
    { startHeading: 1, endHeading: 1, spot: 2, frames: [
      [32777, 515, 235],
      [28, 522, 233],
      [29, 515, 235],
      [24, 511, 237],
      [25, 504, 237],
      [26, 499, 238],
      [27, 494, 241],
      [28, 491, 241],
      [29, 482, 244],
      [24, 477, 249],
      [25, 470, 249],
      [26, 463, 251],
      [27, 457, 255],
      [32777, 447, 256]
    ] },
    { startHeading: 3, endHeading: 4, spot: 4, frames: [
      [11, 513, 230],
      [19, 506, 232],
      [20, 502, 230],
      [21, 495, 230],
      [22, 489, 230],
      [23, 485, 226],
      [32, 477, 224],
      [14, 480, 224],
      [30, 478, 220],
      [31, 481, 221],
      [32, 475, 215],
      [14, 479, 217]
    ] },
    { startHeading: 2, endHeading: 3, spot: 5, frames: [
      [32772, 502, 232],
      [32774, 491, 231],
      [32775, 492, 231],
      [32776, 484, 232],
      [32769, 475, 234],
      [32770, 467, 232],
      [32771, 463, 230],
      [32772, 457, 230],
      [32773, 449, 231],
      [32774, 439, 228],
      [32775, 441, 228],
      [21, 443, 229],
      [22, 438, 230],
      [23, 434, 225],
      [11, 428, 222],
      [19, 421, 223],
      [20, 414, 219],
      [21, 407, 216],
      [22, 401, 215],
      [23, 394, 210]
    ] },
    { startHeading: 2, endHeading: 3, spot: 6, frames: [
      [32772, 502, 232],
      [32774, 491, 231],
      [32775, 492, 231],
      [32776, 484, 232],
      [32769, 475, 234],
      [32770, 467, 232],
      [32771, 463, 230],
      [32772, 457, 230],
      [32773, 449, 231],
      [32774, 439, 228],
      [32775, 441, 228],
      [21, 443, 229],
      [22, 438, 230],
      [23, 434, 225]
    ] },
    { startHeading: 0, endHeading: 0, spot: 0, frames: [
      [10, 522, 233],
      [32777, 515, 234],
      [32771, 507, 231],
      [23, 521, 230],
      [12, 519, 231],
      [32791, 522, 229],
      [3, 527, 231],
      [9, 522, 234]
    ] },
    { startHeading: 0, endHeading: 0, spot: 0, frames: [
      [16, 522, 233],
      [32785, 516, 233],
      [32768, 507, 231],
      [18, 521, 230],
      [15, 521, 231],
      [32786, 522, 229],
      [0, 527, 231],
      [17, 522, 233]
    ] },
    { startHeading: 7, endHeading: 7, spot: 3, frames: [
      [32796, 481, 218],
      [32797, 487, 220],
      [32792, 500, 223],
      [32793, 499, 223],
      [32794, 504, 224],
      [32795, 507, 227],
      [32796, 509, 226],
      [32797, 514, 231],
      [32792, 521, 233],
      [32793, 521, 232]
    ] },
    { startHeading: 2, endHeading: 2, spot: 5, frames: [
      [32772, 459, 218],
      [32773, 448, 220],
      [32774, 437, 217],
      [32775, 438, 217],
      [32776, 427, 217],
      [32769, 418, 217],
      [32770, 410, 214],
      [32771, 407, 212],
      [32772, 400, 213],
      [32774, 394, 212],
      [32775, 395, 212],
      [32776, 387, 212]
    ] },
    { startHeading: 1, endHeading: 1, spot: 6, frames: [
      [32777, 473, 220],
      [28, 479, 217],
      [29, 472, 219],
      [24, 468, 221],
      [25, 461, 220],
      [26, 456, 221],
      [27, 450, 223],
      [28, 448, 222],
      [29, 442, 225],
      [24, 442, 228],
      [25, 436, 228]
    ] },
    { startHeading: 0, endHeading: 0, spot: 0, frames: [
      [10, 480, 219],
      [32777, 473, 220],
      [32771, 465, 217],
      [23, 479, 216],
      [12, 477, 217],
      [32791, 480, 215],
      [3, 485, 217],
      [9, 480, 220]
    ] },
    { startHeading: 0, endHeading: 0, spot: 0, frames: [
      [16, 480, 219],
      [32785, 474, 219],
      [32768, 465, 217],
      [18, 479, 216],
      [15, 479, 217],
      [32786, 480, 215],
      [0, 485, 217],
      [17, 480, 219]
    ] },
    { startHeading: 1, endHeading: 1, spot: 1, frames: [
      [28, 395, 212],
      [29, 388, 214],
      [24, 385, 216],
      [25, 379, 214],
      [26, 375, 215],
      [27, 369, 217],
      [28, 367, 215],
      [29, 360, 217],
      [24, 357, 220],
      [25, 351, 219],
      [26, 347, 220],
      [27, 342, 225],
      [28, 340, 224],
      [29, 335, 227],
      [24, 332, 231],
      [25, 326, 230],
      [26, 321, 231],
      [27, 316, 236],
      [28, 315, 234],
      [29, 309, 236],
      [24, 308, 240],
      [25, 303, 241],
      [27, 301, 242]
    ] },
    { startHeading: 7, endHeading: 6, spot: 3, frames: [
      [32796, 396, 212],
      [32797, 402, 214],
      [32792, 415, 216],
      [32793, 413, 216],
      [32794, 418, 217],
      [32795, 422, 220],
      [32796, 423, 219],
      [32797, 429, 221],
      [32792, 437, 225],
      [32793, 434, 226],
      [9, 435, 229],
      [3, 440, 226],
      [4, 444, 227],
      [5, 445, 230],
      [6, 455, 229],
      [7, 471, 228],
      [8, 473, 229],
      [1, 474, 232],
      [2, 488, 232],
      [3, 499, 229],
      [4, 506, 231],
      [6, 505, 231],
      [7, 519, 231],
      [8, 519, 231]
    ] },
    { startHeading: 6, endHeading: 6, spot: 4, frames: [
      [3, 400, 211],
      [4, 406, 212],
      [5, 409, 214],
      [6, 422, 212],
      [7, 438, 212],
      [8, 442, 214],
      [2, 437, 215],
      [3, 449, 213],
      [4, 457, 214],
      [6, 458, 214],
      [7, 473, 214],
      [8, 476, 217]
    ] },
    { startHeading: 7, endHeading: 7, spot: 6, frames: [
      [32796, 396, 212],
      [32797, 402, 214],
      [32792, 415, 216],
      [32793, 413, 216],
      [32794, 418, 217],
      [32795, 422, 220],
      [32796, 423, 219],
      [32797, 429, 221],
      [32792, 437, 225],
      [32793, 434, 226]
    ] },
    { startHeading: 0, endHeading: 0, spot: 0, frames: [
      [10, 395, 213],
      [32777, 388, 214],
      [32771, 380, 211],
      [23, 394, 210],
      [12, 392, 211],
      [32791, 395, 209],
      [3, 400, 211],
      [9, 395, 214]
    ] },
    { startHeading: 0, endHeading: 0, spot: 0, frames: [
      [16, 395, 213],
      [32785, 389, 213],
      [32768, 380, 211],
      [18, 394, 210],
      [15, 394, 214],
      [32786, 395, 209],
      [0, 400, 211],
      [17, 395, 213]
    ] },
    { startHeading: 2, endHeading: 2, spot: 1, frames: [
      [32772, 414, 228],
      [32773, 405, 230],
      [32774, 396, 229],
      [32775, 394, 229],
      [32776, 384, 229],
      [32769, 375, 232],
      [32770, 368, 232],
      [32771, 364, 231],
      [32772, 359, 232],
      [32773, 350, 234],
      [32774, 342, 234],
      [32775, 343, 234],
      [32776, 334, 236],
      [32769, 324, 239],
      [32770, 315, 239],
      [32771, 311, 238],
      [32772, 306, 241],
      [32773, 299, 243],
      [32774, 291, 242]
    ] },
    { startHeading: 6, endHeading: 6, spot: 3, frames: [
      [3, 440, 226],
      [4, 444, 227],
      [5, 445, 230],
      [6, 455, 229],
      [7, 471, 228],
      [8, 473, 229],
      [1, 474, 232],
      [2, 488, 232],
      [3, 499, 229],
      [4, 506, 231],
      [6, 505, 231],
      [7, 519, 231],
      [8, 519, 231]
    ] },
    { startHeading: 5, endHeading: 5, spot: 4, frames: [
      [32779, 441, 221],
      [32787, 450, 223],
      [32788, 467, 223],
      [32789, 465, 222],
      [32790, 476, 219]
    ] },
    { startHeading: 3, endHeading: 3, spot: 5, frames: [
      [23, 434, 225],
      [11, 428, 222],
      [19, 421, 223],
      [20, 414, 219],
      [21, 407, 216],
      [22, 401, 215],
      [23, 394, 210]
    ] },
    { startHeading: 0, endHeading: 0, spot: 0, frames: [
      [10, 435, 228],
      [32777, 428, 229],
      [32771, 420, 226],
      [23, 434, 225],
      [12, 432, 226],
      [32791, 435, 224],
      [3, 440, 226],
      [9, 435, 229]
    ] },
    { startHeading: 0, endHeading: 0, spot: 0, frames: [
      [16, 435, 228],
      [32785, 429, 228],
      [32768, 420, 226],
      [18, 434, 225],
      [15, 434, 226],
      [32786, 435, 224],
      [0, 440, 226],
      [17, 435, 228]
    ] }
  ];
  var STANDING_TURNS = [0, 6, 10, 17, 22, 28, 34];
  var WALKING_TURNS = [0, 5, 9, 16, 21, 27, 33];
  var ROUTES = [
    [
      null,
      [[[1, 13], [1, 12], [2, 25], [4, 25], [4, 25]], [[0, 0]], [[12, 50], [12, 50]], [[18, 100]], [[25, 25], [25, 25], [26, 50]], [[30, 100]]],
      [[[4, 16], [4, 17], [3, 25], [1, 13], [1, 12], [2, 17]], [[8, 50], [8, 50]], [[0, 0]], [[18, 100]], [[25, 25], [25, 25], [26, 50]], [[30, 100]]],
      [[[4, 12], [4, 13], [2, 25], [1, 25], [1, 25]], [[8, 50], [8, 50]], [[13, 100]], [[0, 0]], [[25, 50], [25, 50]], [[30, 25], [31, 75]]],
      [[[4, 16], [4, 17], [3, 34], [2, 33], [1, 25], [1, 25]], [[8, 50], [8, 50]], [[13, 100]], [[19, 100]], [[0, 0]], [[30, 100]]],
      [[[4, 8], [4, 8], [3, 17], [1, 8], [1, 9], [2, 50]], [[8, 50], [8, 50]], [[15, 100]], [[18, 100]], [[25, 15], [25, 15], [26, 70]], [[0, 0]]]
    ],
    [
      [[[0, 0]], [[8, 50], [7, 25], [7, 25]], [[13, 50], [15, 50]], [[19, 100]], [[23, 50], [23, 50]], [[32, 50], [29, 50]]],
      null,
      [[[1, 50], [1, 50]], [[7, 25], [7, 25], [8, 25], [8, 25]], [[0, 0]], [[18, 100]], [[25, 25], [25, 25], [26, 50]], [[30, 100]]],
      [[[1, 33], [1, 33], [2, 34]], [[7, 25], [7, 25], [8, 25], [8, 25]], [[13, 100]], [[0, 0]], [[25, 50], [25, 50]], [[31, 100]]],
      [[[1, 50], [1, 50]], [[7, 25], [7, 25], [8, 25], [8, 25]], [[13, 50], [15, 50]], [[19, 100]], [[0, 0]], [[32, 100]]],
      [[[1, 25], [1, 25], [2, 50]], [[7, 25], [7, 25], [8, 25], [8, 25]], [[14, 50], [13, 50]], [[20, 100]], [[26, 100]], [[0, 0]]]
    ],
    [
      [[[0, 0]], [[7, 50], [7, 50]], [[12, 12], [12, 13], [11, 25], [13, 25], [15, 25]], [[19, 100]], [[23, 50], [23, 50]], [[32, 25], [29, 75]]],
      [[[4, 50], [4, 50]], [[0, 0]], [[13, 25], [15, 25], [12, 25], [12, 25]], [[19, 100]], [[23, 50], [23, 50]], [[32, 100]]],
      null,
      [[[1, 50], [1, 50]], [[7, 50], [7, 50]], [[12, 25], [12, 25], [13, 50]], [[0, 0]], [[26, 50], [25, 25], [25, 25]], [[31, 100]]],
      [[[1, 100]], [[7, 50], [7, 50]], [[11, 17], [12, 16], [12, 17], [13, 50]], [[19, 50], [20, 50]], [[0, 0]], [[32, 100]]],
      [[[1, 25], [1, 25], [2, 50]], [[7, 50], [7, 50]], [[11, 13], [12, 6], [12, 6], [15, 50], [13, 25]], [[20, 100]], [[26, 100]], [[0, 0]]]
    ],
    [
      [[[0, 0]], [[7, 50], [7, 50]], [[12, 33], [12, 33], [15, 34]], [[18, 20], [20, 40], [19, 40]], [[23, 50], [23, 50]], [[29, 100]]],
      [[[4, 50], [4, 50]], [[0, 0]], [[12, 50], [12, 50]], [[19, 33], [20, 33], [18, 34]], [[23, 50], [23, 50]], [[29, 100]]],
      [[[4, 50], [4, 50]], [[8, 50], [8, 50]], [[0, 0]], [[20, 25], [19, 25], [18, 50]], [[23, 50], [23, 50]], [[32, 100]]],
      null,
      [[[1, 50], [1, 50]], [[7, 50], [7, 50]], [[12, 50], [12, 50]], [[18, 25], [19, 50], [20, 25]], [[0, 0]], [[32, 100]]],
      [[[2, 100]], [[7, 50], [7, 50]], [[12, 50], [12, 50]], [[18, 25], [20, 50], [19, 25]], [[23, 50], [26, 50]], [[0, 0]]]
    ],
    [
      [[[0, 0]], [[7, 50], [7, 50]], [[12, 17], [12, 16], [11, 34], [15, 33]], [[18, 100]], [[25, 25], [25, 25], [23, 25], [23, 25]], [[29, 100]]],
      [[[4, 50], [4, 50]], [[0, 0]], [[12, 50], [12, 50]], [[18, 100]], [[23, 25], [23, 25], [25, 15], [25, 10], [26, 25]], [[30, 100]]],
      [[[3, 34], [4, 33], [4, 33]], [[8, 50], [8, 50]], [[0, 0]], [[18, 100]], [[23, 50], [25, 15], [25, 10], [26, 25]], [[31, 100]]],
      [[[4, 50], [4, 50]], [[8, 50], [8, 50]], [[13, 100]], [[0, 0]], [[23, 13], [23, 12], [25, 25], [25, 25], [26, 25]], [[31, 100]]],
      null,
      [[[2, 100]], [[0, 0]], [[15, 100]], [[19, 50], [18, 50]], [[23, 13], [23, 12], [26, 50], [25, 15], [25, 10]], [[0, 0]]]
    ],
    [
      [[[0, 0]], [[7, 50], [7, 50]], [[12, 17], [12, 17], [11, 33], [13, 33]], [[19, 100]], [[23, 50], [23, 50]], [[30, 25], [32, 25], [29, 50]]],
      [[[4, 50], [4, 50]], [[0, 0]], [[12, 50], [12, 50]], [[18, 100]], [[23, 50], [23, 50]], [[32, 25], [29, 25], [30, 25], [31, 25]]],
      [[[3, 50], [4, 25], [4, 25]], [[8, 50], [8, 50]], [[0, 0]], [[18, 100]], [[23, 50], [23, 50]], [[32, 12], [29, 13], [30, 50], [31, 25]]],
      [[[4, 25], [4, 25], [1, 50]], [[8, 50], [8, 50]], [[13, 100]], [[0, 0]], [[25, 100]], [[29, 25], [31, 50], [32, 25]]],
      [[[1, 50], [1, 50]], [[0, 0]], [[13, 100]], [[19, 100]], [[0, 0]], [[29, 25], [32, 50], [31, 13], [30, 12]]],
      null
    ]
  ];

  // src/walk/walk.ts
  var NO_HEADING = -1;
  var NO_SEGMENT = 0;
  var WALK_BITMAPS3 = "JOHNWALK.BMP";
  var FIRST_SPOT = 1;
  var FRAME_DELAY = 4;
  var ROUTE_PERCENT = 100;
  var SPRITE_BITS = 32767;
  var HEADING_BITS = 7;
  var OPPOSITE = 4;
  var WALK_RECTS = [[SURFACE_B, SURFACE_A, 0], [SURFACE_B, SURFACE_A, 1], [SURFACE_C, SURFACE_B, 0]];
  function makeWalk(island) {
    return {
      island,
      sheet: null,
      targetSpot: 0,
      targetHeading: 0,
      routeFrom: 0,
      routeTo: 0,
      segment: 0,
      record: 0,
      frameSegment: 0,
      frameRecord: 0,
      wantedHeading: 0,
      segmentHeading: 0,
      segmentSpot: 0,
      lostRoutes: 0
    };
  }
  function loadWalk(walk) {
    if (!walk.sheet) {
      walk.sheet = walk.island.device.loadSheet(WALK_BITMAPS3);
      const { sequence } = walk.island.world;
      walk.targetSpot = FIRST_SPOT;
      sequence.spot = FIRST_SPOT;
      sequence.heading = 0;
    }
    return walk.sheet !== null;
  }
  function routeOf(from, to) {
    var _a;
    if (from === 0 || to === 0) return null;
    return ((_a = ROUTES[from - 1]) == null ? void 0 : _a[to - 1]) ?? null;
  }
  function segmentFrames(id) {
    return id >= 1 && id < SEGMENTS.length ? SEGMENTS[id].frames : null;
  }
  function pickSegment(choices, value) {
    let i = 0;
    let left = value - choices[0][1];
    while (left > 0 && ++i < choices.length) left -= choices[i][1];
    return i < choices.length ? choices[i][0] : NO_SEGMENT;
  }
  function walkReset(walk) {
    walk.routeFrom = 0;
    walk.routeTo = 0;
    walk.segment = 0;
    walk.wantedHeading = walk.island.world.sequence.heading;
  }
  function walkStep(walk) {
    if (walk.island.timers.walk === 0 && !advance(walk)) return;
    drawFrame(walk);
  }
  function advance(walk) {
    const { sequence, random } = walk.island.world;
    if (walk.routeFrom === 0 && sequence.spot !== walk.targetSpot && routeOf(sequence.spot, walk.targetSpot)) {
      walk.routeFrom = sequence.spot;
      walk.routeTo = walk.targetSpot;
    }
    if (walk.routeFrom !== 0 && walk.segment === 0) {
      const choices = routeOf(walk.routeFrom, walk.routeTo)[sequence.spot - 1];
      if (!choices) return false;
      const id = pickSegment(choices, random.next() % ROUTE_PERCENT);
      if (id === NO_SEGMENT) loseRoute(walk);
      else startSegment(walk, id);
    }
    if (walk.targetHeading !== NO_HEADING && sequence.spot === walk.targetSpot && sequence.heading === walk.wantedHeading) {
      if (walk.wantedHeading === walk.targetHeading) {
        showTurn(walk, STANDING_TURNS);
        walk.targetHeading = NO_HEADING;
      } else {
        walk.wantedHeading = walk.targetHeading;
      }
    }
    if (sequence.heading !== walk.wantedHeading) {
      sequence.heading = sequence.heading + turnStep(walk, sequence.heading - walk.wantedHeading) & HEADING_BITS;
      showTurn(walk, sequence.spot === walk.targetSpot ? STANDING_TURNS : WALKING_TURNS);
    }
    if (walk.segment !== 0 && sequence.heading === walk.wantedHeading) {
      walk.frameSegment = walk.segment;
      walk.frameRecord = walk.record;
      walk.record++;
      if (walk.record === segmentFrames(walk.segment).length) endSegment(walk);
    }
    return true;
  }
  function startSegment(walk, id) {
    const segment = SEGMENTS[id];
    walk.segment = id;
    walk.record = 0;
    walk.wantedHeading = segment.startHeading;
    walk.segmentHeading = segment.endHeading;
    walk.segmentSpot = segment.spot;
  }
  function loseRoute(walk) {
    walk.routeFrom = 0;
    walk.routeTo = 0;
    walk.segment = 0;
    walk.lostRoutes++;
  }
  function endSegment(walk) {
    const { sequence } = walk.island.world;
    sequence.heading = walk.segmentHeading;
    sequence.spot = walk.segmentSpot;
    walk.segment = 0;
    if (sequence.spot !== walk.targetSpot) return;
    walk.routeFrom = 0;
    walk.routeTo = 0;
  }
  function turnStep(walk, difference) {
    if (difference === OPPOSITE || difference === -OPPOSITE) return (walk.island.world.random.next() & 1) === 0 ? 1 : -1;
    return difference < -OPPOSITE || difference > 0 && difference < OPPOSITE ? -1 : 1;
  }
  function showTurn(walk, turns) {
    const { sequence } = walk.island.world;
    walk.frameSegment = turns[sequence.spot] ?? 0;
    walk.frameRecord = sequence.heading;
  }
  function drawFrame(walk) {
    var _a;
    const frame = (_a = segmentFrames(walk.frameSegment)) == null ? void 0 : _a[walk.frameRecord];
    if (!frame || !walk.sheet) return;
    const sprite2 = frame[0] & SPRITE_BITS;
    const image2 = walk.sheet.images[sprite2];
    if (!image2) return;
    const { island } = walk;
    const x = island.x + frame[1];
    const y = island.y + frame[2];
    island.device.drawSprite(walk.sheet, sprite2, x, y, frame[0] & MIRRORED_FRAME ? MIRROR : 0);
    redrawIslandOver(island, image2, x, y, false);
    for (const [source, target, age] of WALK_RECTS) island.device.addDirtyRect(x, y, image2.width, image2.height, source, target, age);
    island.timers.walk = FRAME_DELAY;
  }

  // src/story/random.ts
  var PERCENT_SCALE = 655;
  var RANDOM_START = {
    read: 24,
    write: 55,
    table: [
      56611,
      38195,
      62413,
      19394,
      63458,
      41695,
      43632,
      24746,
      5195,
      35144,
      6442,
      27405,
      40459,
      64497,
      34311,
      18013,
      60148,
      27133,
      27716,
      6951,
      56177,
      58255,
      43956,
      56391,
      4062,
      19854,
      64637,
      36152,
      22856,
      58223,
      43554,
      12070,
      17402,
      46501,
      8427,
      60805,
      62915,
      33183,
      11676,
      45677,
      59691,
      38869,
      15777,
      35309,
      58356,
      29877,
      44,
      54111,
      15112,
      3573,
      62078,
      49776,
      9609,
      11915,
      25426,
      55853
    ]
  };
  function percentPick(value, weights) {
    for (let i = 0; i < weights.length; i++) {
      const share = weights[i] * PERCENT_SCALE & 65535;
      if (share > value) return i + 1;
      value -= share;
    }
    return 0;
  }
  var StoryRandom = class {
    table = [...RANDOM_START.table];
    read = RANDOM_START.read;
    write = RANDOM_START.write;
    get writeIndex() {
      return this.write;
    }
    next() {
      const at = this.write;
      this.table[at] = this.table[at] + this.table[this.read] & 65535;
      this.write = (this.write + 1) % this.table.length;
      this.read = (this.read + 1) % this.table.length;
      return this.table[at];
    }
    discard(count2) {
      for (let i = 0; i < count2; i++) this.next();
    }
    percent(...weights) {
      return percentPick(this.next(), weights);
    }
  };
  function seedRandom(random, seconds) {
    random.discard(seconds & 65535);
  }

  // src/story/settings.ts
  var DEFAULTS = {
    Background: 1,
    Clouds: 1,
    Waves: 1,
    NumDays: 0,
    Introduction: 0,
    CurrentYear: 0,
    CurrentMonth: 0,
    CurrentDay: 0,
    StartTime: 900
  };
  var int82 = (value) => value << 24 >> 24;
  var int163 = (value) => value << 16 >> 16;
  function parse(text) {
    if (!text) return {};
    try {
      const value = JSON.parse(text);
      return typeof value === "object" && value !== null ? value : {};
    } catch {
      return {};
    }
  }
  function loadSettings(store, world, island) {
    const values = { ...DEFAULTS, ...parse(store.read()) };
    island.background = values.Background !== 0;
    island.clouds = values.Clouds !== 0;
    island.waves = values.Waves !== 0;
    world.days = {
      numDays: int82(values.NumDays),
      introduction: int82(values.Introduction),
      year: int163(values.CurrentYear),
      month: int163(values.CurrentMonth),
      day: int163(values.CurrentDay)
    };
    world.startTime = int163(values.StartTime);
  }
  function saveSettings(store, world, island) {
    const values = {
      Background: Number(island.background),
      Clouds: Number(island.clouds),
      Waves: Number(island.waves),
      NumDays: world.days.numDays,
      Introduction: world.days.introduction,
      CurrentYear: world.days.year,
      CurrentMonth: world.days.month,
      CurrentDay: world.days.day,
      StartTime: world.startTime
    };
    store.write(JSON.stringify(values));
  }

  // src/decode/ads-bytecode.ts
  var SECTION_END = 65535;
  var ARG_COUNTS = /* @__PURE__ */ new Map([
    [61440, 0],
    [61456, 1],
    [61952, 1],
    [61968, 1],
    [4112, 2],
    [4128, 2],
    [4144, 2],
    [4160, 2],
    [4176, 2],
    [4192, 2],
    [4208, 2],
    [4224, 1],
    [4880, 2],
    [4896, 2],
    [4912, 2],
    [4928, 2],
    [4944, 2],
    [4960, 2],
    [4976, 2],
    [4992, 1],
    [5008, 1],
    [5024, 1],
    [5025, 1],
    [5040, 1],
    [5041, 1],
    [5056, 1],
    [5057, 1],
    [8192, 4],
    [8197, 4],
    [8208, 3],
    [8213, 3],
    [8224, 3],
    [12320, 1],
    [16384, 3],
    [16400, 3]
  ]);
  function adsArgCount(opcode) {
    return ARG_COUNTS.get(opcode) ?? 0;
  }
  function indexAdsSections(bytecode) {
    const view = new DataView(bytecode.buffer, bytecode.byteOffset, bytecode.byteLength);
    const word2 = (offset3) => view.getUint16(offset3, true);
    const sections = [];
    let sectionStart = 2;
    let offset2 = sectionStart;
    while (offset2 < bytecode.length - 1) {
      const opcode = word2(offset2);
      if (opcode === SECTION_END) {
        sections.push({ tag: word2(sectionStart - 2), offset: sectionStart });
        offset2 += 4;
        sectionStart = offset2;
      } else {
        offset2 += 2 + 2 * adsArgCount(opcode);
      }
    }
    return sections;
  }

  // src/decode/ads-loader.ts
  function decodeAds(payload) {
    const res = chunkBody(payload, "ADS:RES:");
    const scr = chunkBody(payload, "ADS:SCR:");
    if (!res || !scr) throw new Error("ADS:RES: or ADS:SCR: missing");
    const bytecode = unpackChunk(scr);
    const tagList = chunkBody(payload, "ADS:TAG:");
    return {
      subResources: readIdNameList(res).map(({ id, name }) => ({ slot: id, name })),
      bytecode,
      sections: indexAdsSections(bytecode),
      tags: tagList ? readIdNameList(tagList).map(({ id, name }) => ({ id, description: name })) : []
    };
  }
  function readIdNameList(body) {
    const view = new DataView(body.buffer, body.byteOffset, body.byteLength);
    const count2 = view.getUint16(0, true);
    const list = [];
    let offset2 = 2;
    for (let i = 0; i < count2; i++) {
      const id = view.getUint16(offset2, true);
      const end = body.indexOf(0, offset2 + 2);
      if (end < 0) throw new Error(`id/name list entry ${i} has no end`);
      list.push({ id, name: String.fromCharCode(...body.subarray(offset2 + 2, end)) });
      offset2 = end + 1;
    }
    return list;
  }

  // src/decode/ttm-loader.ts
  var DEFAULT_PAGE_COUNT = 330;
  function decodeTtm(payload) {
    const pag = chunkBody(payload, "PAG:");
    const pageCount = pag ? new DataView(pag.buffer, pag.byteOffset, pag.byteLength).getUint16(0, true) : DEFAULT_PAGE_COUNT;
    const tt3 = chunkBody(payload, "TT3:");
    if (!tt3) throw new Error("TT3: missing");
    const bytecode = unpackChunk(tt3);
    return { pageCount, bytecode, ...indexPages(bytecode, pageCount) };
  }
  function indexPages(bytecode, pageCount) {
    const pageOffsets = [];
    const tags = [];
    let offset2 = 0;
    for (let page = 0; page < pageCount; page++) {
      pageOffsets.push(offset2);
      for (; ; ) {
        if (offset2 >= bytecode.length - 1) return { pageOffsets, tags };
        const instruction = readTtmInstruction(bytecode, offset2);
        offset2 = instruction.next;
        if (instruction.opcode === OP.UPDATE) break;
        if (instruction.opcode === OP.TAG) tags.push({ id: instruction.args[0], page });
      }
    }
    return { pageOffsets, tags };
  }

  // src/ads/state.ts
  var NO_PAGE = -1;
  var NO_SECTION = -1;
  var MODE_IDLE = 0;
  var MODE_ONCE = 1;
  var MODE_REPEAT = 2;
  var MODE_TIMED = 3;
  var MODE_DONE = 4;
  var MODE_HOLD = 5;
  var SECTION_IDLE = 0;
  var SECTION_RUN = 1;
  var SECTION_STOP = 2;
  var SECTION_RESTART = 3;
  var SECTION_START = 4;
  var SECTION_FREEZE = 5;
  var SECTION_HIDE = 6;
  var SECTION_FRESH = 8;
  var SECTION_END2 = 65535;
  var SCENE_OPCODES = [8192, 8197];
  function makeAdsState(ads, archive, random) {
    const nodes = [];
    for (const { slot: ttmId, name } of ads.subResources) {
      const resource = archive.byName.get(name.toUpperCase());
      if (!resource) throw new Error(`${name} is missing, so the ADS does not load`);
      const ttm = decodeTtm(resource.payload);
      const slot = makeTtmSlot(ttmId, ttm);
      slot.name = name.toUpperCase();
      for (const { id, page } of ttm.tags) nodes.push(makeNode(slot, ttmId, id, page));
    }
    nodes.forEach(resetNode);
    const state = {
      bytecode: ads.bytecode,
      nodes,
      sections: [],
      current: NO_SECTION,
      endBlock: 0,
      conditionTrue: false,
      now: 0,
      random
    };
    state.sections = ads.sections.map(({ tag, offset: offset2 }) => ({
      tag,
      start: offset2,
      state: SECTION_FRESH,
      counter: 0,
      resume: null,
      scenes: sectionScenes(state, offset2)
    }));
    return state;
  }
  function makeNode(slot, ttmId, tag, tagPage) {
    return {
      ...makeThread(slot),
      ttmId,
      tag,
      tagPage,
      page: tagPage,
      nextPage: NO_PAGE,
      lastRunPage: NO_PAGE,
      selfGoto: false,
      delay: 0,
      dueTime: 0,
      sectionState: SECTION_IDLE,
      playCount: 0,
      mode: MODE_IDLE,
      playsLeft: 0,
      endTime: 0
    };
  }
  function resetNode(node) {
    node.paletteSlot = 0;
    node.bmpSlot = 0;
    node.zoneSlot = 0;
    node.page = node.tagPage;
    node.nextPage = NO_PAGE;
    node.foreground = 15;
    node.background = 15;
    node.delay = 0;
    node.dueTime = 0;
    node.playsLeft = 0;
    node.playCount = 0;
    node.replay = false;
    node.mode = MODE_IDLE;
    node.sectionState = SECTION_IDLE;
    node.selfGoto = false;
    node.clipOn = true;
    node.clip = { x1: 0, y1: 0, x2: SCREEN_W - 1, y2: SCREEN_H - 1 };
  }
  function findNode(state, ttmId, tag) {
    return state.nodes.find((node) => node.ttmId === ttmId && node.tag === tag) ?? null;
  }
  function sectionIndex(state, tag) {
    return state.sections.findIndex((section) => section.tag === tag);
  }
  function word(state, at) {
    return (state.bytecode[at] ?? 0) | (state.bytecode[at + 1] ?? 0) << 8;
  }
  function nextInstruction(state, at) {
    if (at === null || at > state.bytecode.length - 1) return null;
    return at + 2 + 2 * adsArgCount(word(state, at));
  }
  function sectionScenes(state, start) {
    const scenes = [];
    for (let at = start; at !== null && word(state, at) !== SECTION_END2; at = nextInstruction(state, at)) {
      if (!SCENE_OPCODES.includes(word(state, at))) continue;
      const node = findNode(state, word(state, at + 2), word(state, at + 4));
      if (node && !scenes.includes(node)) scenes.push(node);
    }
    return scenes;
  }

  // src/ads/script.ts
  var ADS_OP = {
    MARKER_1: 1,
    MARKER_5: 5,
    WHILE_COUNT: 4224,
    AND: 5152,
    OR: 5168,
    ELSE: 5376,
    END_IF: 5392,
    END_WHILE: 5408,
    RESTART_SCENE: 8192,
    ADD_SCENE: 8197,
    STOP_SCENE: 8208,
    HOLD_SCENE: 8213,
    RESET_SCENE: 8224,
    RANDOM: 12304,
    RANDOM_NOTHING: 12320,
    RANDOM_END: 12543,
    DRAW_LAST: 16384,
    DRAW_FIRST: 16400,
    STOP_THIS_SECTION: 61440,
    STOP_SECTION: 61456,
    START_SECTION: 61952,
    RESTART_SECTION: 61968,
    END: 65535
  };
  var IF_OPCODES = /* @__PURE__ */ new Set([
    4880,
    4896,
    4912,
    4928,
    4944,
    4960,
    4976,
    4992,
    5008,
    5024,
    5025,
    5040,
    5041,
    5056,
    5057
  ]);
  var WHILE_OPCODES = /* @__PURE__ */ new Set([4112, 4128, 4144, 4160, 4176, 4192, 4208, 4224]);
  var STORY_VALUE_OPCODES_FROM = 4992;
  var THIS_SECTION = 65535;
  var int164 = (value) => value << 16 >> 16;
  function runBlock(state, from) {
    let at = from;
    while (at !== null) {
      if (word(state, at) === ADS_OP.END) return null;
      at = runInstruction(state, at);
      if (state.endBlock !== 0) {
        state.endBlock = 0;
        return at;
      }
    }
    return null;
  }
  function runInstruction(state, at) {
    const op = word(state, at);
    const arg = (index) => word(state, at + 2 + 2 * index);
    if (IF_OPCODES.has(op)) return ifBlock(state, at);
    if (WHILE_OPCODES.has(op)) return whileBlock(state, at);
    switch (op) {
      case ADS_OP.MARKER_1:
      case ADS_OP.MARKER_5:
        return at + 2;
      case ADS_OP.ELSE: {
        const end = skipBlock(state, at + 2);
        state.endBlock++;
        return end;
      }
      case ADS_OP.END_IF:
        state.endBlock++;
        return at;
      case ADS_OP.END_WHILE:
        state.endBlock++;
        return null;
      case ADS_OP.RESTART_SCENE:
        restartScene(state, arg(0), arg(1), arg(2));
        return at + 10;
      case ADS_OP.ADD_SCENE:
        addScene(state, arg(0), arg(1), arg(2));
        return at + 10;
      case ADS_OP.STOP_SCENE:
        setMode(state, arg(0), arg(1), MODE_IDLE);
        return at + 8;
      case ADS_OP.HOLD_SCENE:
        setMode(state, arg(0), arg(1), MODE_HOLD);
        return at + 8;
      case ADS_OP.RESET_SCENE: {
        const node = findNode(state, arg(0), arg(1));
        if (node) resetNode(node);
        return at + 8;
      }
      case ADS_OP.DRAW_LAST:
        moveNode(state, arg(0), arg(1), "last");
        return at + 8;
      case ADS_OP.DRAW_FIRST:
        moveNode(state, arg(0), arg(1), "first");
        return at + 8;
      case ADS_OP.RANDOM:
        return randomBlock(state, at + 2);
      case ADS_OP.STOP_THIS_SECTION:
        if (state.current !== NO_SECTION) state.sections[state.current].state = SECTION_STOP;
        return null;
      case ADS_OP.STOP_SECTION: {
        const index = arg(0) === THIS_SECTION ? state.current : sectionIndex(state, arg(0));
        if (index !== NO_SECTION) state.sections[index].state = SECTION_STOP;
        return index === state.current ? null : at + 4;
      }
      case ADS_OP.START_SECTION:
        startSection(state, arg(0), SECTION_START);
        return at + 4;
      case ADS_OP.RESTART_SECTION:
        startSection(state, arg(0), SECTION_RESTART);
        return at + 4;
      default:
        return null;
    }
  }
  function sectionResumePoint(state, start) {
    for (let at = start; at !== null && word(state, at) !== ADS_OP.END; at = nextInstruction(state, at)) {
      if (word(state, at) === ADS_OP.MARKER_5) return at + 2;
    }
    return start;
  }
  function ifBlock(state, at) {
    const body = evalConditions(state, at);
    if (body === null) return null;
    const end = state.conditionTrue ? runBlock(state, body) : skipFalseBlock(state, body);
    return end === null ? null : end + 2;
  }
  function whileBlock(state, at) {
    const body = evalConditions(state, at);
    const section = state.sections[state.current];
    if (state.conditionTrue) {
      section.counter++;
      section.resume = at;
      runBlock(state, body);
      return null;
    }
    section.counter = 0;
    section.resume = null;
    const end = whileEnd(state, body);
    return end === null ? null : end + 2;
  }
  function whileEnd(state, from) {
    let at = from;
    while (at !== null && word(state, at) !== 0) {
      const op = word(state, at);
      if (op === ADS_OP.END) return null;
      if (op === ADS_OP.END_WHILE) return at;
      at = nextInstruction(state, at);
    }
    return null;
  }
  function skipBlock(state, from) {
    let at = from;
    while (at !== null && word(state, at) !== 0) {
      const op = word(state, at);
      if (op === ADS_OP.ELSE || op === ADS_OP.END_IF) return at;
      if (op === ADS_OP.END) return null;
      if (IF_OPCODES.has(op)) {
        at = skipBlock(state, evalConditions(state, at));
        if (at !== null && word(state, at) === ADS_OP.ELSE) at = skipBlock(state, at + 2);
      }
      at = nextInstruction(state, at);
    }
    return null;
  }
  function skipFalseBlock(state, from) {
    const end = skipBlock(state, from);
    if (end !== null && word(state, end) === ADS_OP.ELSE) return runBlock(state, end + 2);
    return end;
  }
  function evalConditions(state, from) {
    let at = from;
    let holds = false;
    let someOrHeld = false;
    let evaluate = true;
    for (; ; ) {
      if (evaluate && conditionHolds(state, at)) holds = true;
      const joinerAt = nextInstruction(state, at);
      if (joinerAt === null) return null;
      const joiner = word(state, joinerAt);
      if (joiner !== ADS_OP.AND && joiner !== ADS_OP.OR) {
        state.conditionTrue = holds || someOrHeld;
        return joinerAt;
      }
      const nextAt = nextInstruction(state, joinerAt);
      if (nextAt === null) return null;
      at = nextAt;
      if (!holds) {
        evaluate = joiner === ADS_OP.OR;
      } else if (joiner === ADS_OP.OR) {
        someOrHeld = true;
        evaluate = false;
      } else {
        holds = false;
        evaluate = true;
      }
    }
  }
  function conditionHolds(state, at) {
    const op = word(state, at);
    const arg0 = word(state, at + 2);
    if (!IF_OPCODES.has(op) && !WHILE_OPCODES.has(op)) return false;
    if (op === ADS_OP.WHILE_COUNT) return int164(arg0) >= state.sections[state.current].counter;
    if (op >= STORY_VALUE_OPCODES_FROM) return storyValueHolds(op, arg0);
    const node = findNode(state, arg0, word(state, at + 4));
    const mode = node == null ? void 0 : node.mode;
    switch (op & 255) {
      case 16:
        return mode === MODE_HOLD;
      case 32:
        return mode !== MODE_HOLD;
      case 48:
        return node === null || node.playCount === 0;
      case 64:
        return node !== null && node.playCount !== 0;
      case 80:
        return mode === MODE_DONE;
      case 96:
        return node === null || mode === MODE_IDLE || mode === MODE_DONE;
      default:
        return mode === MODE_ONCE || mode === MODE_REPEAT || mode === MODE_TIMED;
    }
  }
  function storyValueHolds(op, value) {
    switch (op) {
      case 4992:
        return int164(value) >= 0;
      case 5008:
        return int164(value) <= 0;
      case 5024:
      case 5025:
        return true;
      default:
        return value === 0;
    }
  }
  function addScene(state, ttmId, tag, count2) {
    const node = findNode(state, ttmId, tag);
    if (!node) return;
    const plays = int164(count2);
    if (plays === 0) {
      node.mode = MODE_ONCE;
    } else if (plays < 0) {
      node.mode = MODE_TIMED;
      node.endTime = state.now - plays >>> 0;
    } else {
      node.mode = MODE_REPEAT;
      node.playsLeft = plays - 1;
    }
    node.playCount++;
  }
  function restartScene(state, ttmId, tag, count2) {
    const node = findNode(state, ttmId, tag);
    if (!node) return;
    node.page = node.tagPage;
    addScene(state, ttmId, tag, count2);
  }
  function setMode(state, ttmId, tag, mode) {
    const node = findNode(state, ttmId, tag);
    if (node) node.mode = mode;
  }
  function moveNode(state, ttmId, tag, to) {
    const node = findNode(state, ttmId, tag);
    if (!node) return;
    const index = state.nodes.indexOf(node);
    if (index === (to === "first" ? 0 : state.nodes.length - 1)) return;
    state.nodes.splice(index, 1);
    if (to === "first") state.nodes.unshift(node);
    else state.nodes.push(node);
  }
  function randomBlock(state, first) {
    let total = 0;
    let at = first;
    while (at !== null && word(state, at) !== ADS_OP.RANDOM_END) {
      total = total + randomWeight(state, at) & 65535;
      at = nextInstruction(state, at);
    }
    if (at === null) return null;
    const after = at + 2;
    if (total === 0) return after;
    let left = Math.abs(int164((state.random() & 65535) % total)) + 1;
    let pick = first;
    while (pick !== null) {
      left -= randomWeight(state, pick);
      if (left < 1) break;
      pick = nextInstruction(state, pick);
    }
    if (pick !== null && word(state, pick) !== ADS_OP.RANDOM_NOTHING) runInstruction(state, pick);
    return after;
  }
  function randomWeight(state, at) {
    const op = word(state, at);
    if (op === ADS_OP.RESTART_SCENE || op === ADS_OP.ADD_SCENE) return word(state, at + 8);
    if (op === ADS_OP.RANDOM_NOTHING) return word(state, at + 2);
    return word(state, at + 6);
  }
  function startSection(state, tag, how) {
    const index = sectionIndex(state, tag);
    if (index === NO_SECTION) return;
    const section = state.sections[index];
    section.state = section.state & SECTION_FRESH | how;
  }

  // src/ads/tick.ts
  var PLAYING_MODES = /* @__PURE__ */ new Set([MODE_ONCE, MODE_REPEAT, MODE_TIMED, MODE_HOLD]);
  function adsStartSection(state, tag) {
    const index = sectionIndex(state, tag);
    if (index === NO_SECTION) return;
    const section = state.sections[index];
    section.resume = null;
    section.state = section.state & SECTION_FRESH | SECTION_RESTART;
  }
  function adsSectionBusy(state, tag) {
    const index = sectionIndex(state, tag);
    if (index === NO_SECTION) return false;
    const section = state.sections[index];
    const running = section.state & ~SECTION_FRESH;
    if (running === SECTION_RUN || running === SECTION_START) return true;
    return section.scenes.some((node) => node.mode !== MODE_IDLE && node.mode !== MODE_DONE && !node.selfGoto);
  }
  function advancePage(node, now) {
    if (node.delay !== 0) {
      if (now < node.dueTime) return false;
      node.dueTime = now + node.delay >>> 0;
    }
    node.replay = false;
    if (node.nextPage === NO_PAGE) {
      node.page++;
    } else {
      node.page = node.nextPage;
      node.nextPage = NO_PAGE;
    }
    return true;
  }
  function adsTick(state, env, palette, now) {
    state.now = now;
    for (const section of state.sections) {
      const running = section.state & ~SECTION_FRESH;
      for (const node of section.scenes) {
        if (running === SECTION_RESTART) resetNode(node);
        else node.sectionState = running;
      }
    }
    state.sections.forEach((section, index) => runSection(state, section, index));
    let ran = false;
    for (const node of state.nodes) {
      if (playNode(env, node, now)) ran = true;
    }
    activatePendingPalette(env, palette);
    resetDrawClip(env.draw);
    return ran;
  }
  function runSection(state, section, index) {
    let start;
    if (section.state & SECTION_FRESH) {
      section.state &= ~SECTION_FRESH;
      start = section.start;
    } else {
      start = sectionResumePoint(state, section.start);
    }
    const from = section.resume ?? start;
    if (section.state === SECTION_RESTART || section.state === SECTION_START) section.state = SECTION_RUN;
    state.current = index;
    if (section.state === SECTION_RUN) runBlock(state, from);
  }
  function playNode(env, node, now) {
    node.lastRunPage = NO_PAGE;
    const section = node.sectionState;
    const mode = node.mode;
    let ran = false;
    if (section !== SECTION_HIDE && PLAYING_MODES.has(mode)) {
      loadThreadDrawState(node, env.draw);
      const result = runTtmPage(env, node, node.page);
      if (!result.ran || section === SECTION_FREEZE) {
        if (section !== SECTION_FREEZE) {
          node.nextPage = node.tagPage;
          node.mode = MODE_DONE;
        }
      } else {
        ran = true;
        node.replay = true;
        node.lastRunPage = node.page;
        if (result.delay !== null && result.delay !== node.delay) {
          node.dueTime = now + result.delay >>> 0;
          node.delay = result.delay;
        }
        if (!result.purge) {
          if (result.gotoPage !== null) {
            node.nextPage = result.gotoPage;
            if (node.page === result.gotoPage) node.selfGoto = true;
          }
          if (node.mode !== MODE_HOLD) advancePage(node, now);
        } else {
          node.nextPage = node.tagPage;
          if (node.mode === MODE_REPEAT && node.playsLeft !== 0) {
            if (advancePage(node, now)) node.playsLeft--;
          } else if (node.mode === MODE_TIMED && node.endTime !== 0) {
            advancePage(node, now);
          } else if (advancePage(node, now)) {
            node.mode = MODE_DONE;
            node.delay = 0;
          }
        }
      }
    } else if (section !== SECTION_HIDE && section !== SECTION_FREEZE && mode === MODE_DONE) {
      node.mode = MODE_IDLE;
    }
    if (mode === MODE_TIMED && node.endTime <= now) node.mode = MODE_DONE;
    return ran;
  }

  // src/story/story.ts
  var ANY_SPOT = 0;
  var SPOTS = 6;
  var HEADINGS = 8;
  var IDLE_WAIT_BASE = 180;
  var IDLE_WAIT_SPREAD = 240;
  var DAY_SCENE_SOUND = 25;
  function makeStoryState(debugAds = null) {
    return { started: false, adsId: 0, ads: null, debugAds, debugNext: 0 };
  }
  function currentEntry(game) {
    const { sequence } = game.world;
    return sequence.queue[sequence.position] ?? null;
  }
  function storyStep(state, game) {
    let entry = currentEntry(game);
    if (!entry) {
      if (!wipeDone(game)) return;
      startSequence(state, game);
      entry = currentEntry(game);
      if (!entry) return;
    }
    animateIsland(game.island, false);
    if (state.started || isAtSpot(game.walk, entry.spotStart, entry.hdgStart)) {
      if (entry.ads === IDLE_ENTRY) idleStep(state, game, entry);
      else playStep(state, game, entry);
    } else {
      walkStep(game.walk);
    }
    drawHoliday(game.island, false);
    if (game.world.memory.dayScene === entry) {
      game.ttm.device.playSound(DAY_SCENE_SOUND);
      game.world.memory.dayScene = null;
    }
    game.display.restorePass(0);
  }
  function isAtSpot(walk, spot, heading) {
    if (spot !== ANY_SPOT) walk.targetSpot = spot;
    if (heading !== NO_HEADING) walk.targetHeading = heading;
    const { sequence } = walk.island.world;
    return (spot === ANY_SPOT || sequence.spot === spot) && (heading === NO_HEADING || sequence.heading === heading);
  }
  function finishEntry(state, world, entry, scene) {
    const { sequence } = world;
    sequence.spot = entry.spotEnd;
    sequence.heading = entry.hdgEnd;
    state.started = false;
    sequence.position++;
    if (!scene) return;
    if (sequence.spot === ANY_SPOT) sequence.spot = world.random.next() % SPOTS + 1;
    if (sequence.heading === 0) sequence.heading = world.random.next() & HEADINGS - 1;
  }
  function wipeDone(game) {
    if (!game.fadeState) {
      game.fadeState = nextFadeState();
      return false;
    }
    game.fadeState.step++;
    if (!fadeDone(game.fadeState)) return false;
    game.fadeState = null;
    return true;
  }
  function startSequence(state, game) {
    const { world } = game;
    state.ads = null;
    state.started = false;
    const clock = wallClockOf(game.clock());
    world.memory.newSequence = true;
    if (state.debugAds) debugSequence(state, world, clock);
    else newSequence(world, clock);
    saveSettings(game.settings, world, game.island.settings);
    drawIsland(game.island);
    setTtmOffset(game, false);
  }
  function debugSequence(state, world, clock) {
    const { sequence } = world;
    const entries = SCENES.filter((entry2) => ADS_FILES.get(entry2.ads) === state.debugAds);
    const entry = entries[state.debugNext++ % Math.max(entries.length, 1)];
    sequence.slot = timeSlot(clock, world.startTime);
    sequence.holiday = holidayOf(clock);
    sequence.position = 0;
    sequence.queue = entry ? [entry] : [];
    resetIslandFlags(world.island);
    if (!entry) return;
    applySceneFlags(world.island, entry);
    sequence.spot = entry.spotStart;
    sequence.heading = entry.hdgStart;
  }
  function setTtmOffset(game, left) {
    const offset2 = ttmOffset(game.island, left);
    game.ttm.islandX = offset2.x;
    game.ttm.islandY = offset2.y;
  }
  function loadAdsById(state, game, id) {
    if (id !== state.adsId) {
      state.ads = null;
      state.adsId = id;
    }
    if (state.ads) return state.ads;
    const name = ADS_FILES.get(id);
    const resource = name ? game.archive.byName.get(name) : void 0;
    if (!resource) return null;
    state.ads = makeAdsState(decodeAds(resource.payload), game.archive, () => game.random.next());
    return state.ads;
  }
  function playStep(state, game, entry) {
    if (!state.started) {
      state.started = true;
      const ads = loadAdsById(state, game, entry.ads);
      if (ads) adsStartSection(ads, entry.tag);
      setTtmOffset(game, (entry.flags & SCENE_TTM_LEFT) !== 0);
    }
    if (state.ads) adsTick(state.ads, game.ttm, game.palette, game.timers.now);
    if (!state.ads || !adsSectionBusy(state.ads, entry.tag)) finishEntry(state, game.world, entry, true);
  }
  function idleStep(state, game, entry) {
    if (!state.started) {
      state.started = true;
      game.timers.idleWait = game.random.next() % IDLE_WAIT_SPREAD + IDLE_WAIT_BASE;
      walkReset(game.walk);
    }
    walkStep(game.walk);
    if (game.timers.idleWait === 0) finishEntry(state, game.world, entry, false);
  }

  // src/studio.ts
  function createPlayer(canvas, map, resources, settings, playSound, viewport) {
    const archive = indexArchive(parseMap(map), resources);
    const palette = makePalette();
    setPaletteColors(palette, decodePal(archive.byName.get("JOHNCAST.PAL").payload).colors);
    const display = new Display();
    display.screenIsB = true;
    display.viewport = viewport;
    const draw = makeDrawState();
    const random = new StoryRandom();
    seedRandom(random, Math.floor(Date.now() / 1e3));
    const device = new GdiDevice(display, draw, archive, { playSound, random: () => random.next() });
    const world = makeStoryWorld(random);
    const timers = makeTimers();
    const islandDevice = new DisplayIslandDevice(display, archive);
    const island = makeIsland(islandDevice, world, timers, { background: true, clouds: true, waves: true });
    loadSettings(settings, world, island.settings);
    drawIntro(islandDevice);
    drawIsland(island);
    const walk = makeWalk(island);
    loadWalk(walk);
    const game = {
      archive,
      display,
      ttm: makeTtmEnv(device, draw),
      palette,
      random,
      timers,
      world,
      island,
      walk,
      settings,
      fadeState: null,
      clock: () => /* @__PURE__ */ new Date()
    };
    const story = makeStoryState();
    const clock = new EngineClock(performance.now());
    canvas.width = SCREEN_W;
    canvas.height = SCREEN_H;
    const ctx = canvas.getContext("2d", { alpha: false });
    let frame = ctx.createImageData(canvas.width, canvas.height);
    function paint() {
      const { width, height } = display.window;
      if (frame.width !== width || frame.height !== height) {
        canvas.width = width;
        canvas.height = height;
        frame = ctx.createImageData(width, height);
      }
      presentSurface(frame.data, display.window, palette);
      if (game.fadeState) applyFade(frame.data, game.fadeState, width, height);
      ctx.putImageData(frame, 0, 0);
    }
    paint();
    return {
      resize() {
        display.fit();
        paint();
      },
      resume(now) {
        clock.resume(now);
      },
      step(now) {
        for (let ticks = clock.ticksDue(now); ticks > 0; ticks--) clockTick(timers);
        if (!clock.stepDue(now)) return;
        storyStep(story, game);
        paint();
      }
    };
  }
  return __toCommonJS(studio_exports);
})();
