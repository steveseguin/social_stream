"use strict";

const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { chromium } = require("playwright");

// Let Chromium deliver real media events. Distinct durations identify the lines
// even when a stale event advances the queue during the next synthesis.
function silentWav(ms) {
  const bytes = 16 * ms;
  const wav = Buffer.alloc(44 + bytes);
  wav.write("RIFF", 0);
  wav.writeUInt32LE(36 + bytes, 4);
  wav.write("WAVEfmt ", 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(8000, 24);
  wav.writeUInt32LE(16000, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write("data", 36);
  wav.writeUInt32LE(bytes, 40);
  return wav.toString("base64");
}

async function checkRemoteOff(browser) {
  const page = await browser.newPage();
  await page.route(/^https?:/, route => route.abort());
  const dock = pathToFileURL(path.join(__dirname, "..", "dock.html"));
  dock.search = "session=kokoro-queue-test&tts=en-US&ttsprovider=kokoro&voicekokoro=af_aoede";
  await page.addInitScript(wav => {
    if (window.top !== window) return;
    window.ssappEnvironment = { getCached: () => ({ prepareKokoro: true }) };
    const requests = [];
    let finish;
    window.ninjafy = {
      async tts(text) {
        requests.push(text);
        if (text === "Old") await new Promise(resolve => { finish = resolve; });
        return Uint8Array.from(atob(wav), c => c.charCodeAt(0));
      },
    };
    const ready = setInterval(() => {
      if (window.TTS?.TTSProvider !== "kokoro" || !TTS.speech || !TTS.audio) return;
      clearInterval(ready);
      const state = document.documentElement.dataset;
      TTS.speak("Old");
      TTS.speak("Queued");
      const off = () => processInput({ action: "toggleTTS", value: "off" });
      off();
      state.cleared = !TTS.speech && !TTS.premiumQueueActive && !TTS.premiumQueueTTS.length;
      finish();
      // Repeating Off while a fresh manual read is active should leave it alone.
      respondP2P("Manual", "TTS");
      off();
      TTS.audio.addEventListener("ended", () => {
        state.completed = JSON.stringify(requests);
      });
    }, 25);
  }, silentWav(200));
  await page.goto(dock.href, { waitUntil: "domcontentloaded" });
  assert.equal(await page.locator("html[data-cleared]").getAttribute("data-cleared", { timeout: 5000 }), "true");
  const done = page.locator("html[data-completed]");
  const unlock = page.locator("#ttsUnlock:visible");
  await done.or(unlock).first().waitFor({ timeout: 5000 });
  if (await unlock.isVisible()) await unlock.click({ timeout: 5000 });
  assert.equal(await done.getAttribute("data-completed", { timeout: 5000 }), JSON.stringify(["Old", "Manual"]));
  await page.close();
}

async function checkInterruptedSpeech(browser) {
  const page = await browser.newPage();
  await page.setContent('<button id="tts"></button>');
  await page.addScriptTag({ path: path.join(__dirname, "..", "tts.js") });
  const titles = await page.evaluate(async () => {
    TTS.TTSProvider = "kokoro";
    TTS.speech = true;
    TTS.audio = new Audio();
    window.ninjafy = { async tts(text) { throw new Error(text); } };
    const titles = [];
    for (const error of ["Electron IPC: Error: [SSAPP_TTS_INTERRUPTED] worker exit", "worker exit"]) {
      await TTS.kokoroTTS(error);
      titles.push(document.getElementById("tts").title);
    }
    return titles;
  });
  assert.deepEqual(titles, [
    "Speech was interrupted twice. This message was skipped.",
    "Speech generation failed. Try a different voice.",
  ]);
  await page.close();
}

async function run() {
  const browser = await chromium.launch();
  const durations = [200, 300, 400];
  const [Old, First, Second] = durations.map(silentWav);
  const results = {};
  try {
    for (const action of ["clear", "off"]) {
      const page = await browser.newPage();
      await page.setContent('<button id="tts"></button>');
      await page.addScriptTag({ path: path.join(__dirname, "..", "tts.js") });
      await page.evaluate(({ action, clips }) => {
        window.ssappEnvironment = { getCached: () => ({ prepareKokoro: true }) };
        window.ninjafy = {
          async tts(text) {
            // Simulate a new WAV arriving after the old media events drain.
            if (text === "First") await new Promise(resolve => setTimeout(resolve, 100));
            return Uint8Array.from(atob(clips[text]), c => c.charCodeAt(0));
          },
        };
        TTS.TTSProvider = "kokoro";
        TTS.speech = true;
        const audio = new Audio();
        TTS.audio = audio;
        audio.onended = TTS.finishedAudio;
        window.played = [];
        audio.addEventListener("playing", () => played.push(Math.round(audio.duration * 1000)));
        audio.addEventListener("timeupdate", function replace() {
          if (!audio.ended) return;
          audio.removeEventListener("timeupdate", replace);
          if (action === "clear") {
            TTS.clearQueue();
          } else {
            TTS.toggle();
            TTS.toggle();
          }
          TTS.speak("First", true);
          TTS.speak("Second", true);
        });
        TTS.speak("Old", true);
      }, { action, clips: { Old, First, Second } });

      await page.waitForFunction(
        () => played.length >= 2 && !TTS.premiumQueueActive && !TTS.premiumQueueTTS.length,
        null,
        { timeout: 5000 },
      );
      results[action] = await page.evaluate(() => played);
      await page.close();
    }
    await checkRemoteOff(browser);
    await checkInterruptedSpeech(browser);
  } finally {
    await browser.close();
  }
  assert.deepEqual(results, { clear: durations, off: durations });
  console.log("PASS desktop Kokoro queue after Clear, Off, remote Off and interruption notices");
}

run().catch(error => { console.error(error); process.exitCode = 1; });
