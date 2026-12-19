"use strict";

const assert = require("node:assert/strict");
const path = require("node:path");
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
  } finally {
    await browser.close();
  }
  assert.deepEqual(results, { clear: durations, off: durations });
  console.log("PASS desktop Kokoro queue after Clear and Off at the end of a clip");
}

run().catch(error => { console.error(error); process.exitCode = 1; });
