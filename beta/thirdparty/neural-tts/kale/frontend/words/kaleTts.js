// SSN includes only the pronunciation front end.
// Kale's text front end, no espeak: text -> words (dizione's text rules, ../dizione) -> IPA (a CMUdict-derived word
// list, hand-checked overrides, dizione's homograph picker and a 0.9M-weight GRU for unknown words) -> token ids.
// The kale-tts-1 runtimes (../../js/kale-tts.mjs, ../../python) use its front end (normalizer, G2p, sentences); the
// rendering class further down is an older Kale voice's and isn't used by kale-tts-1.
/* eslint-disable */
import { Normalizer, spokenText } from "../dizione/spoken.js";
import { covers, pronounce } from "../dizione/homographs.js";
import { ENDINGS } from "../dizione/tables.js";

// ------------------------------------------------------------------------------------------------ text -> words
/**
 * Numbers, money, dates, times, units, codes and abbreviations as words (dizione's rules). `lex` decides
 * which letter runs are words; letters to name come out in capitals ("A M", "T three"), which the G2p spells.
 * `Rules` is dizione's Normalizer or a subclass of it (enGb.js passes its British dates); every other step here (size suffixes,
 * "Dr." at the end, dotted names) is the same for en-us and en-gb, so both accents read "45.7M", "1.1x" or "4.8 s" alike.
 */
function normalizer(lex, Rules = Normalizer) {
  const rules = new Rules((word) => lex.has(word));
  const spell = (letters) => {
    const upper = letters.toUpperCase();
    return upper.length <= 5 && !(upper.length >= 3 && lex.has(letters.toLowerCase())) ? upper : [...upper].join(" ");
  };
  // The sentence splitter cuts after "Dr.", leaving it last, where dizione cannot tell it from "drive".
  return (text) => dottedNames(spokenText(weekdayAbbrevs(mathMultiply(mathEquations(relativePaths(sizeSuffixes(text))))).replace(/\bDr\.(?=\s*$)/, "Doctor"), rules, spell));
}

/**
 * A dot inside a name, with no space after it, is said "dot" (example.talk, kale.computer, api.staging.kale.computer): read as a full
 * stop it cut the name in two with a pause (18 Nov). Only between a letter or digit and a lower-case letter, so version numbers and
 * decimals (v1.0.275, 3.5) stay as dizione says them, "end.Next" stays a sentence end, and one-letter runs (e.g., i.e., U.S.) are left
 * alone. Runs after dizione, which already says the names it knows (hf.co, index.ts, README.md).
 */
const DOTTED = /(?<![\p{L}\p{N}.])((?:[\p{L}\p{N}][\p{L}\p{N}_-]*\.)+[\p{Ll}][\p{L}\p{N}_-]*)/gu;
function dottedNames(text) {
  return text.replace(DOTTED, (name) => {
    const parts = name.split(".");
    if (parts.every((x) => x.length === 1)) return name;   // e.g, i.e, U.S
    // A file ending dizione spells ("redeploy.sh" -> "dot S H"), not the word ("sh" is "shh").
    const end = parts.length - 1;
    if (ENDINGS[parts[end].toLowerCase()] === "letters") parts[end] = parts[end].toUpperCase();
    return parts.join(" dot ");
  });
}

/** "./" and "../" in front of a path are said ("dot slash redeploy dot S H"); dizione's path rule starts at a word, so it cut "./" off
 *  into the word before it ("and./redeploy"). */
function relativePaths(text) {
  return text.replace(/(?<![\p{L}\p{N}_./])(\.\.?)\/(?=[\p{L}\p{N}_~-])/gu, (m, dots) => (dots === ".." ? " dot dot slash " : " dot slash "));
}

/** The comma that closes a list ("speed, melody, clear words, and how it sounds") is dropped: read aloud it sounds like a
 *  break in the list. Decided by structure only: the comma sits right before "and"/"or", and the same clause (back to the
 *  last ; : or the sentence start) already has an earlier comma with only short items (1-2 words) between the commas.
 *  A lone clause comma ("we finished the work, and then we went home") has no earlier comma and stays. */
function dropListComma(s) {
  return s.replace(/,(\s+(?:and|or)\s)/gi, (m, tail, at) => {
    const clause = s.slice(0, at).split(/[;:]/).pop();
    const parts = clause.split(",");
    if (parts.length < 2) return m;
    const items = parts.slice(1).map((p) => p.trim().split(/\s+/).filter(Boolean).length);
    return items.every((n) => n >= 1 && n <= 2) ? tail : m;
  });
}

/** Size suffixes on numbers, as in model sizes: an uppercase M, B or K (or a lowercase k) right after the digits is a word
 *  ("Kokoro-82M" -> "Kokoro-82 million", "7.5M" -> "7.5 million", "3B" -> "3 billion", "5K" / "3k" -> "5 thousand" / "3 thousand").
 *  Structure only: digits, then the one letter, then no letter or digit (so "MB", "GB", "KB" stay units and "5m" / "3km" are
 *  untouched). Also, after a number: "x" or "×" right after the digits is "times" ("1.1x" -> "1.1 times"; "4x4" and "0x1F" stay),
 *  and a lone "s" is seconds when it can't be a plural: after a space ("4.8 s") or right after a decimal ("4.8s"); "1990s" stays. */
function sizeSuffixes(text) {
  const word = { M: "million", B: "billion", K: "thousand", k: "thousand" };
  return text.replace(/(?<![\p{L}\p{N}.])(\d+(?:\.\d+)?)([MBKk])(?![\p{L}\p{N}])/gu, (m, n, s) => `${n} ${word[s]}`)
    .replace(/(?<![\p{L}\p{N}.])(\d+(?:\.\d+)?)[x×](?![\p{L}\p{N}])/gu, (m, n) => `${n} times`)
    .replace(/(?<![\p{L}\p{N}.])(\d+(?: s|\.\d+ ?s))(?![\p{L}\p{N}'’])/gu, (m, n) => `${n.replace(/ ?s$/, "")} sec`);
}

/** Arithmetic equations containing "=" ("10 - 4 = ?", "10 - ? = 4", "10 - 4 - 2 = ?", "5 + 4 = 9, so 9 - 4 = ?"):
 *  binary "-" / "−" inside the equation span becomes "minus" before range or dash rules run. Pure equation structure, no word list. */
const MATH_OPERAND = String.raw`(?:\d+(?:,\d{3})*(?:\.\d+)?|\?)`;
const MATH_EQUATION = new RegExp(
  String.raw`(?<![\p{L}\p{N}.])${MATH_OPERAND}(?:\s*[+−×÷=-]\s*[-−]?${MATH_OPERAND})+(?![\p{L}\p{N}]|\.\d)`,
  "gu"
);
const MATH_SUB = new RegExp(String.raw`(${MATH_OPERAND})\s*[-−]\s*(?=${MATH_OPERAND})`, "g");
function mathEquations(text) {
  return text.replace(MATH_EQUATION, (expr) => (expr.includes("=") ? expr.replace(MATH_SUB, "$1 minus ") : expr));
}

/** Kids' math multiplication ("What is 3x4?", "3 x 4 = 12", "Solve 6x7") -> "times", while keeping "a 4x4 truck" and "0x1F". */
const MATH_BEFORE = /(?:what(?:'s|’s| is)|solve|calculate|compute|multiply|find|does|equals|[+\-=÷(])\s*$/i;
function mathMultiply(text) {
  return text.replace(/(?<![\p{L}\p{N}.])(\d+(?:\.\d+)?)\s?[xX]\s?(\d+(?:\.\d+)?)(?![\p{L}\p{N}])/gu, (m, a, b, at, whole) => {
    const before = whole.slice(Math.max(0, at - 24), at);
    const after = whole.slice(at + m.length, at + m.length + 12);
    if (MATH_BEFORE.test(before) || /^\s*(?:=|\?|equals\b|is\b)/i.test(after)) return `${a} times ${b}`;
    return m;
  });
}

/** Calendar "Sat" / "Sun" next to another weekday, after "on"/"every", or before a date/time ("The Sun is hot" and "Sat on a mat" stay). */
const DAY_BEFORE = /\b(?:Mon(?:day)?|Tue(?:s(?:day)?)?|Wed(?:nesday)?|Thu(?:r(?:s(?:day)?)?)?|Fri(?:day)?|Sat(?:urday)?|Sun(?:day)?|on|every|next|last|this)\b(?:,|\s+and|\s+or|\s+to|\s*&|\s*[-–])?\s*$/i;
const DAY_AFTER = /^(?:\s*,\s*(?:Mon(?:day)?|Tue(?:s(?:day)?)?|Wed(?:nesday)?|Thu(?:r(?:s(?:day)?)?)?|Fri(?:day)?|Sat(?:urday)?|Sun(?:day)?)\b|\s+(?:and|or|to|&)\s+(?:Mon(?:day)?|Tue(?:s(?:day)?)?|Wed(?:nesday)?|Thu(?:r(?:s(?:day)?)?)?|Fri(?:day)?|Sat(?:urday)?|Sun(?:day)?)\b|\s+(?:at\s+\d|\d{1,2}(?::\d{2}|st|nd|rd|th)?\b|Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)\b)/i;
function weekdayAbbrevs(text) {
  return text.replace(/\b(Sat|Sun)(\.?)(?!['’A-Za-z])/g, (m, day, dot, at, whole) => {
    const before = whole.slice(Math.max(0, at - 28), at);
    const after = whole.slice(at + m.length, at + m.length + 28);
    if (DAY_BEFORE.test(before) || DAY_AFTER.test(after)) {
      const full = day === "Sat" ? "Saturday" : "Sunday";
      return dot && (!after.trim() || /^\s+[A-Z]/.test(after)) ? `${full}.` : full;
    }
    return m;
  });
}

const oneWord = (s) => (s.match(/[\p{L}\p{N}]+(?:['’][\p{L}]+)*/gu) ?? []).length === 1;

/** Split normalized text into sentences without breaking at an interior "?" answer blank inside a math equation ("8 - ? = 5"). */
function splitNormalized(text, normalize) {
  const norm = normalize(text);
  const protectedSpans = [];
  let cursor = 0;
  for (const m of text.matchAll(MATH_EQUATION)) {
    if (!m[0].includes("=") || !m[0].slice(0, -1).includes("?")) continue;
    const eqNorm = normalize(m[0]);
    const at = norm.indexOf(eqNorm, cursor);
    if (at >= 0) {
      protectedSpans.push([at, at + eqNorm.length]);
      cursor = at + eqNorm.length;
    }
  }
  if (!protectedSpans.length) return norm.split(/(?<=[.!?…])\s+|\n+/);
  const out = [];
  let start = 0;
  for (const m of norm.matchAll(/(?<=[.!?…])\s+|\n+/g)) {
    if (protectedSpans.some(([a, b]) => m.index >= a && m.index < b)) continue;
    out.push(norm.slice(start, m.index));
    start = m.index + m[0].length;
  }
  out.push(norm.slice(start));
  return out;
}

/**
 * Sentences, each one model call (as the app and the bench render). A one-word sentence ("Four.", "Monday.") rides with the
 * next one: the small voices garble a word said alone, swallowing its end and adding a tail ("Four." -> "Forwarding", "Five." ->
 * "5-0"), and say it right in "Four. Thursday." (19 Nov). The text's last word said alone rides with the sentence before it.
 */
function sentences(text, normalize) {
  const out = [];
  let carry = "";
  for (const part of splitNormalized(text, normalize)) {
    const s = dropListComma(part.trim());
    if (!s) continue;
    const joined = carry ? `${carry} ${s}` : s;
    if (oneWord(joined)) { carry = joined; continue; }
    out.push(joined); carry = "";
  }
  if (carry) { if (out.length) out[out.length - 1] += ` ${carry}`; else out.push(carry); }
  return out;
}

// ------------------------------------------------------------------------------------------------ words -> IPA
const HYPHEN_PREFIX = { re: "ɹˌiː", de: "dˌiː", co: "kˌoʊ", pre: "pɹˌiː", non: "nˌɑːn", sub: "sˌʌb", un: "ˌʌn", semi: "sˌɛmi", anti: "ˌænti", multi: "mˌʌlti", e: "ˈiː", t: "tˈiː", x: "ˈɛks" };
const TOKEN = /(?:re|de|co|pre|non|sub|un|semi|anti|multi|e|t|x)-[A-Za-z]+(?:['’][A-Za-z]+)*|lead-(?:free|based)|[A-Za-z]+-minute(?![A-Za-z])|[A-Za-z]+(?:['’][A-Za-z]+)*|[.,!?;:…—–]/gi;
const PUNCT = { ".": ".", ",": ",", "!": "!", "?": "?", ";": ";", ":": ":", "…": "…", "—": ",", "–": "," };
const VOWELS = new Set("aeiouɑɐɒæɔəɘɚɛɜɝɞɨɪʊʌɤøœɶɯɵʉʏᵻ");
const SIBILANT = ["s", "z", "ʃ", "ʒ", "tʃ", "dʒ"];
const VOICELESS = ["p", "t", "k", "f", "θ"];
const SUFFIXES = [["ly", "li"], ["ness", "nəs"], ["ful", "fəl"], ["less", "ləs"], ["er", "ɚ"], ["est", "ɪst"], ["ment", "mənt"]];
const LETTER_SOUND = { a: "æ", b: "b", c: "k", d: "d", e: "ɛ", f: "f", g: "ɡ", h: "h", i: "ɪ", j: "dʒ", k: "k", l: "l", m: "m",
  n: "n", o: "ɑː", p: "p", q: "k", r: "ɹ", s: "s", t: "t", u: "ʌ", v: "v", w: "w", x: "ks", y: "j", z: "z" };
const FOLD = { "æ": "ae", "Æ": "Ae", "œ": "oe", "Œ": "Oe", "ø": "o", "Ø": "O", "ß": "ss", "ł": "l", "Ł": "L", "đ": "d", "Đ": "D",
  "ð": "d", "Ð": "D", "þ": "th", "Þ": "Th", "ı": "i", "ʻ": "", "ʼ": "", "‘": "'", "`": "'" };
const MAX_LEARNT = 4096;

function fold(text) {
  let out = "";
  for (const ch of text.normalize("NFD")) {
    if (/\p{Mn}/u.test(ch)) continue;
    out += ch in FOLD ? FOLD[ch] : ch;
  }
  return out.normalize("NFC");
}
const norm = (t) => t.replace(/’/g, "'");
const unstress = (ipa) => ipa.replace(/[ˈˌ]/g, "");
const secondary = (ipa) => ipa.replace(/ˈ/g, "ˌ");
const VOWEL = /eɪ|aɪ|aʊ|ɔɪ|oʊ|əʊ|ɑː|iː|uː|ɜː|ɔː|oː|[aeiouæɑɒɔəɚɛɜɪʊʌᵻɐ]/g;
const vowelCount = (ipa) => (ipa.match(VOWEL) || []).length;
const bare = (ipa) => ipa.replace(/[ˈˌː]/g, "");
function editDistance(x, y) {
  const d = Array.from({ length: y.length + 1 }, (_, j) => j);
  for (let i = 1; i <= x.length; i++) {
    let prev = d[0]; d[0] = i;
    for (let j = 1; j <= y.length; j++) { const t = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, prev + (x[i - 1] !== y[j - 1] ? 1 : 0)); prev = t; }
  }
  return d[y.length];
}
function firstSound(ipa) {
  for (const ch of ipa) if (ch !== "ˈ" && ch !== "ˌ") return ch;
  return null;
}
function stressFirstVowel(ipa) {
  const plain = unstress(ipa);
  const at = [...plain].findIndex((c) => VOWELS.has(c));
  if (at < 0) return plain;
  const cs = [...plain];
  return cs.slice(0, at).join("") + "ˈ" + cs.slice(at).join("");
}
const pluralSuffix = (ipa) => (SIBILANT.some((s) => ipa.endsWith(s)) ? "ᵻz" : VOICELESS.some((s) => ipa.endsWith(s)) ? "s" : "z");
function pastSuffix(ipa) {
  if (ipa.endsWith("t") || ipa.endsWith("d")) return "ᵻd";
  if (VOICELESS.concat(["s", "ʃ", "tʃ"]).some((s) => ipa.endsWith(s))) return "t";
  return "d";
}

function readTable(text, into) {
  const out = into || new Map();
  for (const raw of text.split("\n")) {
    const line = raw.replace(/\r$/, "");
    if (!line || line.startsWith("#")) continue;
    const tab = line.indexOf("\t");
    if (tab > 0) out.set(line.slice(0, tab), line.slice(tab + 1));
  }
  return out;
}

class G2pModel {
  constructor(buf) {
    const dv = new DataView(buf);
    let o = 0;
    const i32 = () => { const v = dv.getInt32(o, true); o += 4; return v; };
    const magic = String.fromCharCode(dv.getUint8(0), dv.getUint8(1), dv.getUint8(2), dv.getUint8(3));
    o = 4;
    if (magic !== "KG2P") throw new Error("not a g2p model");
    const version = i32();
    if (version !== 1) throw new Error("g2p model version " + version);
    const e = i32(), h = i32(), d = i32(), nIn = i32(), nOut = i32(), maxOut = i32();
    const inputs = Array.from({ length: nIn }, i32);
    const outputs = Array.from({ length: nOut }, i32);
    const take = (n) => { const a = new Float64Array(n); for (let k = 0; k < n; k++) { a[k] = half(dv.getUint16(o, true)); o += 2; } return a; };
    const gru = (cols, size) => ({ wIh: take(3 * size * cols), wHh: take(3 * size * size), bIh: take(3 * size), bHh: take(3 * size) });
    this.w = {
      embIn: take(nIn * e), encFwd: gru(e, h), encBwd: gru(e, h), initW: take(d * 2 * h), initB: take(d),
      embOut: take(nOut * e), dec: gru(e + 2 * h, d), attW: take(2 * h * d), combW: take(d * (d + 2 * h)), combB: take(d),
      outW: take(nOut * d), outB: take(nOut),
    };
    if (o !== buf.byteLength) throw new Error("g2p model size");
    this.e = e; this.h = h; this.d = d; this.maxOut = maxOut; this.outputs = outputs;
    this.inIndex = new Map();
    for (let i = 1; i < nIn; i++) this.inIndex.set(inputs[i], i);
  }

  phonemes(word) {
    if (!word || word.length > 24) return null;
    const { e, h, d, w } = this;
    const ids = [];
    for (const ch of word) { const id = this.inIndex.get(ch.codePointAt(0)); if (id === undefined) return null; ids.push(id); }
    const n = ids.length;
    const emb = (table, id) => table.subarray(id * e, id * e + e);
    const fwd = [], bwd = [];
    let hf = new Float64Array(h);
    for (let t = 0; t < n; t++) { hf = gruCell(w.encFwd, emb(w.embIn, ids[t]), hf, h); fwd[t] = hf; }
    let hb = new Float64Array(h);
    for (let t = n - 1; t >= 0; t--) { hb = gruCell(w.encBwd, emb(w.embIn, ids[t]), hb, h); bwd[t] = hb; }
    const enc = fwd.map((f, t) => cat(f, bwd[t]));
    let state = matVec(w.initW, cat(hf, hb), d, w.initB).map(Math.tanh);
    let ctx = new Float64Array(2 * h);
    let prev = 1; // BOS
    let out = "";
    const limit = Math.min(this.maxOut, 3 * n + 6);
    let ended = false;
    for (let step = 0; step < limit; step++) {
      state = gruCell(w.dec, cat(emb(w.embOut, prev), ctx), state, d);
      const q = matVec(w.attW, state, 2 * h, null);
      const scores = enc.map((v) => dot(v, q));
      const top = Math.max(...scores);
      let total = 0;
      for (let t = 0; t < n; t++) { scores[t] = Math.exp(scores[t] - top); total += scores[t]; }
      ctx = new Float64Array(2 * h);
      for (let k = 0; k < 2 * h; k++) { let s = 0; for (let t = 0; t < n; t++) s += scores[t] * enc[t][k]; ctx[k] = s / total; }
      const hid = matVec(w.combW, cat(state, ctx), d, w.combB).map(Math.tanh);
      const logits = matVec(w.outW, hid, this.outputs.length, w.outB);
      let best = 0;
      for (let i = 1; i < logits.length; i++) if (logits[i] > logits[best]) best = i;
      if (best === 2) { ended = true; break; } // EOS
      if (best < 3) return null;
      out += String.fromCodePoint(this.outputs[best]);
      prev = best;
    }
    if (!ended) return null;
    return [...out].some((c) => VOWELS.has(c)) ? out : null;
  }
}

function half(v) {
  const sign = v & 0x8000 ? -1 : 1, ex = (v >> 10) & 0x1f, m = v & 0x3ff;
  if (ex === 0) return Math.fround(sign * m * Math.pow(2, -24));
  if (ex === 0x1f) return m === 0 ? sign * Infinity : NaN;
  return Math.fround(sign * (1 + m / 1024) * Math.pow(2, ex - 15));
}
function cat(a, b) { const o = new Float64Array(a.length + b.length); o.set(a); o.set(b, a.length); return o; }
function dot(a, b) { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; }
function row(m, k, x, bias) { let s = bias; const base = k * x.length; for (let i = 0; i < x.length; i++) s += m[base + i] * x[i]; return s; }
function matVec(m, x, rows, b) { const o = new Float64Array(rows); for (let k = 0; k < rows; k++) o[k] = row(m, k, x, b ? b[k] : 0); return o; }
const sigmoid = (x) => 1 / (1 + Math.exp(-x));
function gruCell(g, x, hPrev, size) {
  const out = new Float64Array(size);
  for (let k = 0; k < size; k++) {
    const r = sigmoid(row(g.wIh, k, x, g.bIh[k]) + row(g.wHh, k, hPrev, g.bHh[k]));
    const z = sigmoid(row(g.wIh, size + k, x, g.bIh[size + k]) + row(g.wHh, size + k, hPrev, g.bHh[size + k]));
    const c = Math.tanh(row(g.wIh, 2 * size + k, x, g.bIh[2 * size + k]) + r * row(g.wHh, 2 * size + k, hPrev, g.bHh[2 * size + k]));
    out[k] = (1 - z) * c + z * hPrev[k];
  }
  return out;
}

// Context rules ahead of dizione's picker for homographs it got wrong (18 Nov: "the lead" came out as the metal).
// "lead" is the person or the verb (liːd) unless the words around it name the metal: lead pipe(s), lead paint,
// lead poisoning, lead-free, lead-based, lead-acid, red / white lead, made of lead. "read" before a habit
// ("I read every day", "we read daily") is the present, unless the sentence says it's the past.
const LEAD_METAL_NEXT = new Set(["pipe", "pipes", "piping", "paint", "paints", "poisoning", "poison", "acid", "oxide", "ore", "solder"]);
const LEAD_METAL_PREV = new Set(["red", "white"]);
const LEAD_MADE = new Set(["made", "built", "cast", "lined", "pipes", "weights"]);
const READ_HABIT = new Set(["daily", "often", "nightly", "regularly"]);
const PERIODS = new Set(["day", "night", "morning", "evening", "week", "weekend"]);
const PAST = new Set(["yesterday", "ago", "last", "had", "has", "have", "was", "were", "already"]);
const MINUTE_ADJ_NEXT = new Set(["detail", "details", "amount", "amounts", "trace", "traces", "fraction", "fractions", "particle", "particles", "difference", "differences", "change", "changes", "quantity", "quantities", "scale", "crack", "cracks", "speck", "specks", "organism", "organisms", "creature", "creatures", "piece", "pieces", "part", "parts", "drop", "drops", "grain", "grains", "insect", "insects"]);
const MINUTE_TIME_PREV = new Set(["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety", "hundred", "thousand", "million", "per", "every", "each", "last", "next", "first", "second", "third", "final", "half", "quarter", "single", "another", "this", "that"]);
function senseRule(low, words, i) {
  const at = (k) => (k >= 0 && k < words.length ? words[k] : "");
  if (low === "lead") {
    const metal = LEAD_METAL_NEXT.has(at(i + 1)) || LEAD_METAL_PREV.has(at(i - 1)) ||
      ((at(i - 1) === "of" || at(i - 1) === "from") && LEAD_MADE.has(at(i - 2)));
    return metal ? "lˈɛd" : "lˈiːd";
  }
  if (low === "read") {
    if (at(i - 1) === "well") return "ɹˈɛd";
    const habit = READ_HABIT.has(at(i + 1)) || ((at(i + 1) === "every" || at(i + 1) === "each") && PERIODS.has(at(i + 2)));
    if (habit && !words.some((x) => PAST.has(x))) return "ɹˈiːd";
  }
  if (low === "minute" && MINUTE_ADJ_NEXT.has(at(i + 1)) && !MINUTE_TIME_PREV.has(at(i - 1))) {
    return "maɪnˈuːt";
  }
  return null;
}

/**
 * Two or more one-letter capitals in a row ("G P U", "L L M's", the text rules' "A M") are one spelled name, as "GPU" is: read
 * as separate words, every letter got a full stress and a pause after it (19 Nov).
 */
function letterRun(tokens, start) {
  let letters = "", i = start;
  while (i < tokens.length && /^[A-Z]$/.test(tokens[i])) letters += tokens[i++];
  const plural = i < tokens.length && /^[A-Z]['’]s$/.test(tokens[i]);
  if (plural) letters += tokens[i++][0];
  return letters.length >= 2 ? { letters, plural, end: i } : null;
}

// Proclitic function words ("the", "a", "an", "to") reduce only before a following word; isolated or sentence-final
// ("the", "The word is the.", "Copy the word a.", "Peek whenever you need to.") they take their stressed strong form.
const FINAL_STRONG = { the: "ðˈʌ", a: "ˈeɪ", an: "ˈæn", to: "tˈuː" };

class G2p {
  constructor(lex, model) { this.lex = lex; this.model = model || null; this.learnt = new Map(); }

  phonemes(sentence) {
    const tokens = fold(sentence).match(TOKEN) || [];
    const out = [];
    let skip = false;
    for (let i = 0; i < tokens.length; i++) {
      const tok = tokens[i];
      const mark = PUNCT[tok];
      if (mark !== undefined) { if (out.length) out[out.length - 1] += mark; continue; }
      if (skip) { skip = false; continue; }
      const run = letterRun(tokens, i);
      if (run !== null) {
        const ipa = this.spell(run.letters);
        out.push(run.plural ? ipa + pluralSuffix(ipa) : ipa);
        i = run.end - 1;
        continue;
      }
      const nx = tokens[i + 1];
      const next = nx !== undefined && !(nx in PUNCT) ? nx : null;
      if (next !== null) {
        const pair = this.lex.get(norm(tok).toLowerCase() + " " + norm(next).toLowerCase());
        if (pair !== undefined) { out.push(pair); skip = true; continue; }
      }
      const reading = this.homograph(tok, tokens, i);
      if (reading !== null) { out.push(reading); continue; }
      const dash = tok.indexOf("-");
      if (dash > 0) {
        const pfx = tok.slice(0, dash).toLowerCase(), stem = tok.slice(dash + 1);
        if (pfx === "lead" && (stem.toLowerCase() === "free" || stem.toLowerCase() === "based")) {
          out.push("lˈɛd");
          const sIpa = this.word(stem, next);
          if (sIpa) out.push(sIpa);
          continue;
        }
        if (stem.toLowerCase() === "minute" && !(pfx in HYPHEN_PREFIX)) {
          const lIpa = this.word(tok.slice(0, dash), "minute");
          if (lIpa) out.push(lIpa);
          out.push("mˈɪnɪt");
          continue;
        }
        const pIpa = this.hyphenPrefix(pfx), sIpa = this.word(stem, next);
        if (pIpa && sIpa) { out.push(pIpa + (pIpa.includes("ˈ") ? secondary(sIpa) : sIpa)); continue; }
      }
      const ipa = this.word(tok, next);
      if (ipa) out.push(ipa);
    }
    return out.join(" ");
  }

  hyphenPrefix(pfx) { return HYPHEN_PREFIX[pfx] ?? null; }

  /**
   * A homograph as its sentence means it ("read" past or present). The word list's own pronunciation stays
   * when it is already the reading meant (closest to it of the readings); dizione's when another one is.
   */
  homograph(token, tokens, index) {
    const w = norm(token), low = w.toLowerCase();
    if (w.length > 1 && w === w.toUpperCase()) return null;
    const ruled = senseRule(low, tokens.map((t) => norm(t).toLowerCase()), index);
    if (ruled !== null) return ruled;
    if (!covers(low)) return null;
    const { sense, senses, plural } = pronounce(low, tokens.map(norm), index);
    const own = this.lex.get(plural ? low.slice(0, -1) : low);
    let ipa = sense;
    if (own !== undefined) {
      const nearest = senses.reduce((best, s) => (distance(s, own) < distance(best, own) ? s : best));
      if (nearest === sense) ipa = own;
    }
    return plural ? ipa + pluralSuffix(ipa) : ipa;
  }

  word(token, next) {
    const lex = this.lex;
    const w = norm(token), low = w.toLowerCase();
    if (w.length > 1 && w === w.toUpperCase()) {
      if (lex.has(w)) return lex.get(w);
      if (!(w.length >= 3 && lex.has(low)) && w.length <= 5) return this.spell(w);
    }
    if (next !== null) {
      const following = this.lookup(norm(next).toLowerCase(), null);
      const variant = lex.get(low + "#v");
      if (following != null && variant !== undefined) { const f = firstSound(following); if (f !== null && VOWELS.has(f)) return variant; }
    } else if (low in FINAL_STRONG) {
      return FINAL_STRONG[low];
    }
    return this.lookup(low, w);
  }

  lookup(low, original) {
    const lex = this.lex;
    if (lex.has(low)) return this.letters(low, lex.get(low));
    if (original === null) return null;
    for (const [cands, suffix] of this.stems(low)) {
      for (const stem of cands) { const base = lex.get(stem); if (base) return base + suffix(base); }
    }
    if (low.length === 1) return lex.has(low) ? lex.get(low) : LETTER_SOUND[low] ?? "";
    const said = this.fallback(low);
    if (said != null) return this.joined(low, said) ?? said;
    for (let i = 3; i < low.length - 2; i++) {
      const a = lex.get(low.slice(0, i)), b = lex.get(low.slice(i));
      if (a !== undefined && b !== undefined) return a + secondary(b);
    }
    return this.chunks(low);
  }

  /**
   * A guessed word of 6+ letters that is two listed words (3+ letters each, the first such split) read as the guess plus one
   * stray vowel ("barcode" guessed as "barcodey"): the two words instead. Any other difference keeps the guess, which reads
   * prefixes, -able words and names better than a split (17 Nov, 40,000-word sweep: 9 changes, none worse).
   */
  joined(low, said) {
    if (low.length < 6) return null;
    for (let i = 3; i <= low.length - 3; i++) {
      const a = this.lex.get(low.slice(0, i)), b = this.lex.get(low.slice(i));
      if (a === undefined || b === undefined) continue;
      const two = a + secondary(b);
      return vowelCount(said) > vowelCount(two) && editDistance(bare(said), bare(two)) <= 1 ? two : null;
    }
    return null;
  }

  fallback(low) {
    if (!this.model) return null;
    if (this.learnt.has(low)) return this.learnt.get(low);
    const said = this.model.phonemes(low);
    if (this.learnt.size >= MAX_LEARNT) this.learnt.clear();
    this.learnt.set(low, said);
    return said;
  }

  stems(w) {
    const out = [];
    const doubled = (b) => (b.length > 2 && b[b.length - 1] === b[b.length - 2] ? [b.slice(0, -1)] : []);
    if (w.endsWith("'s")) out.push([[w.slice(0, -2)], pluralSuffix]);
    if (w.endsWith("s'")) out.push([[w.slice(0, -1)], () => ""]);
    if (w.endsWith("ies") && w.length > 4) out.push([[w.slice(0, -3) + "y"], pluralSuffix]);
    if (w.endsWith("es") && w.length > 3) out.push([[w.slice(0, -2)], pluralSuffix]);
    if (w.endsWith("s") && !w.endsWith("ss") && w.length > 3) out.push([[w.slice(0, -1)], pluralSuffix]);
    if (w.endsWith("ied") && w.length > 4) out.push([[w.slice(0, -3) + "y"], pastSuffix]);
    if (w.endsWith("ed") && w.length > 4) { const b = w.slice(0, -2); out.push([[b, b + "e", ...doubled(b)], pastSuffix]); }
    if (w.endsWith("ing") && w.length > 5) { const b = w.slice(0, -3); out.push([[b, b + "e", ...doubled(b)], () => "ɪŋ"]); }
    for (const [suf, sound] of SUFFIXES) {
      if (w.endsWith(suf) && w.length > suf.length + 2) {
        const b = w.slice(0, -suf.length);
        out.push([[b, ...(b.endsWith("i") ? [b.slice(0, -1) + "y"] : []), ...doubled(b)], () => sound]);
      }
    }
    return out;
  }

  /** A listed reading that is only the word's letter names (CMUdict's "cpu", "pr", "url") is spelled as "GPU" is. */
  letters(low, ipa) {
    if (low.length < 2 || low.length > 5 || low === "ok" || !/^[a-z]+$/.test(low)) return ipa;   // "ok" is said as one word
    const names = [...low].map((c) => (c === "a" ? "eɪ" : bare(this.lex.get(c) ?? ""))).join("");
    return bare(ipa) === names ? this.spell(low) : ipa;
  }

  spell(word) {
    // The letter A is "ay"; the word list's "a" is the article ("uh"), which made VAD "vee-uh-dee". Its "i" is the unstressed pronoun.
    const parts = [...word].map((ch) => { const c = ch.toLowerCase(); return c === "a" ? "ˈeɪ" : c === "i" ? "ˈaɪ" : this.lex.get(c) ?? LETTER_SOUND[c] ?? ""; }).filter((p) => p);
    if (!parts.length) return "";
    // Letters stay apart (joined, the small voices blur "CPU" into "C-Q"), only the last one stressed, so they run on as one name.
    return [...parts.slice(0, -1).map(secondary), parts[parts.length - 1]].join(" ");
  }

  chunks(w) {
    let out = "", i = 0;
    while (i < w.length) {
      let matched = false;
      for (let j = w.length; j > i + 2; j--) {
        const piece = this.lex.get(w.slice(i, j));
        if (piece) { out += unstress(piece); i = j; matched = true; break; }
      }
      if (!matched) { out += LETTER_SOUND[w[i]] ?? ""; i++; }
    }
    return stressFirstVowel(out);
  }
}

function distance(a, b) {
  const x = [...a], y = [...b];
  let row = Array.from({ length: y.length + 1 }, (_, j) => j);
  for (let i = 1; i <= x.length; i++) {
    const next = [i];
    for (let j = 1; j <= y.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (x[i - 1] === y[j - 1] ? 0 : 1));
    row = next;
  }
  return row[y.length];
}

export { G2p, G2pModel, normalizer, readTable, sentences };
