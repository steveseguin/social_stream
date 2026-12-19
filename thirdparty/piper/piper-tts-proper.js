// Proper Piper TTS implementation using the actual phonemizer
(function(window) {
  'use strict';
  const scriptUrl = typeof document !== 'undefined' && document.currentScript && document.currentScript.src;
  
  const DEFAULT_REMOTE_PIPER_BASE = 'https://largefiles.socialstream.ninja/piper';
  const HUGGING_FACE_PIPER_BASE = 'https://huggingface.co/rhasspy/piper-voices/resolve/main';
  const PIPER_VOICE_PATHS = {
    'ar_JO-clartts-medium': 'ar/ar_JO/clartts/medium/ar_JO-clartts-medium.onnx',
    'da_DK-talesyntese-medium': 'da/da_DK/talesyntese/medium/da_DK-talesyntese-medium.onnx',
    'fi_FI-harri-medium': 'fi/fi_FI/harri/medium/fi_FI-harri-medium.onnx',
    'is_IS-bui-medium': 'is/is_IS/bui/medium/is_IS-bui-medium.onnx',
    'no_NO-talesyntese-medium': 'no/no_NO/talesyntese/medium/no_NO-talesyntese-medium.onnx',
    'sv_SE-nst-medium': 'sv/sv_SE/nst/medium/sv_SE-nst-medium.onnx',
    'en_US-hfc_female-medium': 'en/en_US/hfc_female/medium/en_US-hfc_female-medium.onnx',
    'en_US-amy-medium': 'en/en_US/amy/medium/en_US-amy-medium.onnx',
    'en_US-danny-low': 'en/en_US/danny/low/en_US-danny-low.onnx',
    'en_US-ryan-high': 'en/en_US/ryan/high/en_US-ryan-high.onnx',
    'en_GB-alan-low': 'en/en_GB/alan/low/en_GB-alan-low.onnx',
    'en_GB-alba-medium': 'en/en_GB/alba/medium/en_GB-alba-medium.onnx',
    'es_ES-davefx-medium': 'es/es_ES/davefx/medium/es_ES-davefx-medium.onnx',
    'es_MX-ald-medium': 'es/es_MX/ald/medium/es_MX-ald-medium.onnx',
    'pt_BR-edresson-low': 'pt/pt_BR/edresson/low/pt_BR-edresson-low.onnx',
    'pt_BR-faber-medium': 'pt/pt_BR/faber/medium/pt_BR-faber-medium.onnx',
    'pt_PT-tug\u00e3o-medium': 'pt/pt_PT/tug\u00e3o/medium/pt_PT-tug\u00e3o-medium.onnx'
  };
  // English greetings the Portuguese phonemizer reads by its own rules ("hi" -> "i"), spelled as they sound.
  const PIPER_RESPELLINGS = {
    pt: { hi: 'rai', hello: 'relou', hey: 'rei', bye: 'bai' }
  };
  const trimTrailingSlash = (value) => typeof value === 'string' ? value.replace(/\/+$/, '') : '';
  
  class ProperPiperTTS {
    constructor(voiceId = 'en_US-hfc_female-medium') {
      this.initialized = false;
      this.initializing = false;
      this.initPromise = null;
      this.session = null;
      this.voiceConfig = null;
      this.createPiperPhonemize = null;
      this.phonemizerModule = null;
      this.phonemizerBusy = false;
      this.synthesisQueue = [];
      this.isProcessingQueue = false;
      const extensionBase = typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.getURL === 'function'
        ? trimTrailingSlash(chrome.runtime.getURL(''))
        : null;
      const locationBase = trimTrailingSlash(scriptUrl
        ? new URL('../../', scriptUrl).href
        : new URL('.', window.location.href).href);
      this.baseUrl = locationBase;
      this.extensionBaseUrl = extensionBase && extensionBase !== locationBase ? extensionBase : null;
      this.localPiperBase = this.baseUrl + '/thirdparty/piper';
      this.extensionPiperBase = this.extensionBaseUrl ? this.extensionBaseUrl + '/thirdparty/piper' : null;
      this.updateVoicePaths(voiceId);
      
      // Available voices
      this.availableVoices = {
        'ar_JO-clartts-medium': 'Arabic (ClArTTS) - Medium',
        'da_DK-talesyntese-medium': 'Danish (Talesyntese) - Medium',
        'fi_FI-harri-medium': 'Finnish (Harri) - Medium',
        'is_IS-bui-medium': 'Icelandic (Bui) - Medium',
        'no_NO-talesyntese-medium': 'Norwegian (Talesyntese) - Medium',
        'sv_SE-nst-medium': 'Swedish (NST) - Medium',
        // US English voices
        'en_US-hfc_female-medium': 'US Female (HFC) - Medium',
        'en_US-amy-medium': 'US Female (Amy) - Medium',
        'en_US-danny-low': 'US Male (Danny) - Low',
        'en_US-ryan-high': 'US Male (Ryan) - High Quality',
        // British English voices
        'en_GB-alan-low': 'British Male (Alan) - Low',
        'en_GB-alba-medium': 'British Female (Alba) - Medium',
        // Spanish voices
        'es_ES-davefx-medium': 'Spanish (Spain DaveFX) - Medium',
        'es_MX-ald-medium': 'Spanish (Mexico Ald) - Medium',
        // Portuguese voices
        'pt_BR-edresson-low': 'Brazilian Portuguese (Edresson) - Low',
        'pt_BR-faber-medium': 'Brazilian Portuguese (Faber) - Medium',
        'pt_PT-tug\u00e3o-medium': 'Portuguese (Portugal Tugao) - Medium'
      };
    }

    async init() {
      if (this.initialized) return true;
      
      // If already initializing, wait for it to complete
      if (this.initializing && this.initPromise) {
        return this.initPromise;
      }
      
      this.initializing = true;
      this.initPromise = this._doInit();
      
      try {
        await this.initPromise;
        return true;
      } catch (error) {
        this.initializing = false;
        this.initPromise = null;
        throw error;
      }
    }
    
    async _doInit() {
      try {
        // Check ONNX Runtime
        if (!window.ort) {
          throw new Error('ONNX Runtime not loaded');
        }

        // Load the phonemizer module
        console.log('Loading Piper phonemizer module...');
        await this.loadPhonemizer();

        console.log('Loading Piper voice assets...');
        let { configResult, modelResult } = await this.fetchVoiceAssets();

        // Configure ONNX Runtime
        const wasmRoot = this.baseUrl + '/thirdparty/';
        ort.env.wasm.numThreads = 1;
        ort.env.wasm.simd = true;
        ort.env.wasm.wasmPaths = wasmRoot;
        
        // Create ONNX session
        const sessionOptions = {
          executionProviders: ['wasm'],
          graphOptimizationLevel: 'all',
          enableCpuMemArena: true,
          // Piper's variable-length intermediates cannot reuse the first run's memory pattern.
          enableMemPattern: false,
          executionMode: 'sequential',
          interOpNumThreads: 1,
          intraOpNumThreads: 1
        };
        
        const wasmObjectUrls = [];
        try {
          // SSApp's file pages expose Node globals, but this browser runtime has no fs loader.
          // Blob URLs keep its WASM loading on the browser fetch path.
          if (window.location.protocol === 'file:' && typeof process === 'object' && process.versions && process.versions.node) {
            const wasmPaths = {};
            for (const filename of ['ort-wasm.wasm', 'ort-wasm-simd.wasm']) {
              const response = await fetch(wasmRoot + filename);
              if (!response.ok) throw new Error('Could not load Piper runtime: ' + filename);
              const url = URL.createObjectURL(await response.blob());
              wasmObjectUrls.push(url);
              wasmPaths[filename] = url;
            }
            ort.env.wasm.wasmPaths = wasmPaths;
          }
          try {
            this.session = await ort.InferenceSession.create(modelResult.data, sessionOptions);
          } catch (error) {
            if (!modelResult.cached) throw error;
            // Retry a damaged local copy once using the normal download order.
            await modelResult.cache.delete(modelResult.url).catch(() => {});
            if (this.hasRemoteBaseOverride) {
              // A custom setup may intentionally split the files across origins.
              modelResult = await this.fetchWithFallback(this.voiceModelCandidates, 'arrayBuffer', true);
            } else {
              // The replacement may come from another mirror. Refresh its matching config too.
              ({ configResult, modelResult } = await this.fetchVoiceAssets(true));
            }
            this.session = await ort.InferenceSession.create(modelResult.data, sessionOptions);
          }
          this.voiceConfig = configResult.data;
          this.voiceConfigPath = configResult.url;
          this.voiceModelPath = modelResult.url;
          console.log('Voice config source:', this.voiceConfigPath);
          console.log('Using Piper voice model from:', this.voiceModelPath);
          // Only persist a model after ONNX accepted it. Storage is optional.
          for (const file of [modelResult, configResult]) {
            if (!file.cache || file.cached) continue;
            try {
              const body = file === modelResult ? file.data : JSON.stringify(file.data);
              await file.cache.put(file.url, new Response(body));
            } catch (_) {}
          }
        } finally {
          if (wasmObjectUrls.length) {
            ort.env.wasm.wasmPaths = wasmRoot;
            wasmObjectUrls.forEach(url => URL.revokeObjectURL(url));
          }
        }
        console.log('ONNX session created successfully');
        
        this.initialized = true;
        this.initializing = false;
        console.log('Piper TTS initialized successfully!');
      } catch (error) {
        console.error('Piper TTS initialization failed:', error);
        this.initializing = false;
        throw error;
      }
    }

    async loadPhonemizer() {
      // Import the packaged module directly; inline execution is blocked by extension CSP.
      const module = await import(this.baseUrl + '/thirdparty/piper/piper-o91UDS6e.js');
      this.createPiperPhonemize = module.createPiperPhonemize;
      console.log('Phonemizer module loaded');
    }

    async initPhonemizer() {
      if (this.phonemizerModule) return;
      
      const input = JSON.stringify([{ text: "test" }]);
      const wasmPaths = {
        piperWasm: this.baseUrl + '/thirdparty/piper/piper_phonemize.wasm',
        piperData: this.baseUrl + '/thirdparty/piper/piper_phonemize.data'
      };
      
      // Create a single instance of the phonemizer module
      this.phonemizerModule = await this.createPiperPhonemize({
        print: (data) => {
          if (this.phonemizerCallback) {
            this.phonemizerCallback(data);
          }
        },
        printErr: (message) => {
          console.error('Phonemizer error:', message);
          if (this.phonemizerErrorCallback) {
            this.phonemizerErrorCallback(message);
          }
        },
        locateFile: (url) => {
          if (url.endsWith(".wasm")) {
            return wasmPaths.piperWasm;
          }
          if (url.endsWith(".data")) {
            return wasmPaths.piperData;
          }
          return url;
        }
      });
      
      console.log('Phonemizer module initialized');
    }

    async phonemize(text, returnPhonemes = false) {
      if (!this.createPiperPhonemize) {
        throw new Error('Phonemizer not loaded');
      }
      
      // Wait if phonemizer is busy
      while (this.phonemizerBusy) {
        await new Promise(resolve => setTimeout(resolve, 50));
      }
      
      this.phonemizerBusy = true;
      
      try {
        const input = JSON.stringify([{ text: text.trim() }]);
        
        for (let attempt = 0; ; attempt++) {
          if (!this.phonemizerModule) await this.initPhonemizer();
          try {
            return await this.convertPhonemes(input, returnPhonemes);
          } catch (error) {
            // An aborted WASM instance cannot process subsequent chat messages.
            if (!(error instanceof WebAssembly.RuntimeError) && !/^Aborted\(/.test(error.message)) throw error;
            this.phonemizerModule = null;
            if (attempt > 0) throw error;
          }
        }
      } finally {
        this.phonemizerBusy = false;
        this.phonemizerCallback = null;
        this.phonemizerErrorCallback = null;
      }
    }

    convertPhonemes(input, returnPhonemes) {
      return new Promise((resolve, reject) => {
        let resolved = false;

        // Set up callbacks
        this.phonemizerCallback = (data) => {
          if (!resolved) {
            try {
              const result = JSON.parse(data);
              if (result.phoneme_ids) {
                const value = returnPhonemes ? result.phonemes.join('') : this.encodePhonemes(result);
                resolved = true;
                resolve(value);
              }
            } catch (e) {
              console.error('Failed to parse phonemizer output:', e);
            }
          }
        };

        this.phonemizerErrorCallback = (message) => {
          if (!resolved) {
            resolved = true;
            reject(new Error(message));
          }
        };

        // Call the phonemizer
        const espeakVoice = this.voiceConfig?.espeak?.voice || 'en-us';
        this.phonemizerModule.callMain([
          "-l", espeakVoice,
          "--input", input,
          "--espeak_data", "/espeak-ng-data"
        ]);

        // Timeout after 5 seconds
        setTimeout(() => {
          if (!resolved) {
            resolved = true;
            reject(new Error('Phonemizer timeout'));
          }
        }, 5000);
      });
    }

    // Older/low-quality models can use different IDs from the phonemizer default.
    encodePhonemes(result) {
      const map = this.voiceConfig && this.voiceConfig.phoneme_id_map;
      if (!map || !Array.isArray(result.phonemes)) return result.phoneme_ids;
      const ids = [];
      const append = symbol => {
        if (Object.prototype.hasOwnProperty.call(map, symbol)) ids.push(...map[symbol]);
      };
      append('^');
      append('_');
      for (const phoneme of result.phonemes) {
        if (!Object.prototype.hasOwnProperty.call(map, phoneme)) continue;
        append(phoneme);
        append('_');
      }
      append('$');
      return ids;
    }

    // Whole words only; other languages and unlisted words pass through unchanged.
    respell(text) {
      const voice = (this.voiceConfig && this.voiceConfig.espeak && this.voiceConfig.espeak.voice) || '';
      const words = PIPER_RESPELLINGS[String(voice).toLowerCase().split(/[-_]/)[0]];
      if (!words || typeof text !== 'string') return text;
      return text.replace(/[A-Za-z\u00C0-\u024F]+/g, word => {
        const key = word.toLowerCase();
        return Object.prototype.hasOwnProperty.call(words, key) ? words[key] : word;
      });
    }

    // One clip keeps sender and message together in the playback/skip queue.
    async synthesizeWithPause(intro, message, speed = 1.0, cancelled = () => false, generatePart = part => this.synthesize(part, speed, true)) {
      const first = await generatePart(intro);
      if (cancelled()) return null;
      const second = await generatePart(message);
      if (cancelled()) return null;
      const sampleRate = this.voiceConfig.audio?.sample_rate || 22050;
      const pauseSamples = Math.round(sampleRate * 0.3);
      const samples = new Float32Array(first.length + pauseSamples + second.length);
      samples.set(first);
      samples.set(second, first.length + pauseSamples);
      return this.createWAV(samples, sampleRate);
    }

    async synthesize(text, speed = 1.0, returnSamples = false) {
      // Ensure initialization is complete
      if (!this.initialized) {
        console.log('Waiting for Piper TTS initialization...');
        await this.init();
      }

      try {
        // Get phoneme IDs using the real phonemizer
        console.log('Phonemizing text:', text);
        const phonemeIds = await this.phonemize(this.respell(text));
        console.log('Phoneme IDs:', phonemeIds);

        // Create input tensors
        const inputs = {
          'input': new ort.Tensor('int64', 
            new BigInt64Array(phonemeIds.map(id => BigInt(id))), 
            [1, phonemeIds.length]
          ),
          'input_lengths': new ort.Tensor('int64', 
            new BigInt64Array([BigInt(phonemeIds.length)]), 
            [1]
          ),
          'scales': new ort.Tensor('float32', 
            new Float32Array([0.667, speed, 0.8]), 
            [3]
          )
        };

        console.log('Running inference...');
        const startTime = performance.now();
        let results;
        
        try {
          results = await this.session.run(inputs);
        } catch (error) {
          // Handle numeric error codes
          if (typeof error === 'number') {
            console.error(`ONNX Runtime error code: ${error}`);
            throw new Error(`ONNX inference failed with code ${error}. This often means the session is corrupted or out of memory.`);
          }
          throw error;
        }
        
        const inferenceTime = performance.now() - startTime;
        console.log(`Inference completed in ${inferenceTime.toFixed(2)}ms`);
        
        // Get audio output
        if (!results || !results.output || !results.output.data) {
          throw new Error('No audio output from model');
        }
        
        const audioData = results.output.data;
        console.log(`Generated audio: ${audioData.length} samples`);

        // Copy before another inference can reuse the model output buffer.
        if (returnSamples) return new Float32Array(audioData);

        // Convert to WAV format
        const sampleRate = this.voiceConfig.audio?.sample_rate || 22050;
        const wav = this.createWAV(audioData, sampleRate);
        
        return wav;
        
      } catch (error) {
        console.error('Synthesis failed:', error);
        throw error;
      }
    }

    createWAV(audioData, sampleRate) {
      const length = audioData.length;
      const arrayBuffer = new ArrayBuffer(44 + length * 2);
      const view = new DataView(arrayBuffer);
      
      // WAV header
      const writeString = (offset, string) => {
        for (let i = 0; i < string.length; i++) {
          view.setUint8(offset + i, string.charCodeAt(i));
        }
      };
      
      writeString(0, 'RIFF');
      view.setUint32(4, 36 + length * 2, true);
      writeString(8, 'WAVE');
      writeString(12, 'fmt ');
      view.setUint32(16, 16, true); // fmt chunk size
      view.setUint16(20, 1, true); // PCM format
      view.setUint16(22, 1, true); // Mono
      view.setUint32(24, sampleRate, true);
      view.setUint32(28, sampleRate * 2, true); // byte rate
      view.setUint16(32, 2, true); // block align
      view.setUint16(34, 16, true); // bits per sample
      writeString(36, 'data');
      view.setUint32(40, length * 2, true);
      
      // Convert float samples to 16-bit PCM
      let offset = 44;
      for (let i = 0; i < length; i++) {
        const sample = Math.max(-1, Math.min(1, audioData[i]));
        view.setInt16(offset, sample * 0x7FFF, true);
        offset += 2;
      }
      
      return new Blob([arrayBuffer], { type: 'audio/wav' });
    }

    async speak(text, speed = 1.0) {
      // Add to queue
      return new Promise((resolve, reject) => {
        this.synthesisQueue.push({ text, speed, resolve, reject });
        
        // If not initialized yet, wait for initialization before processing
        if (!this.initialized && !this.initializing) {
          console.log('Piper TTS not initialized, initializing now...');
          this.init().then(() => {
            this.processQueue();
          }).catch(error => {
            console.error('Failed to initialize Piper TTS:', error);
            // Reject all queued items
            while (this.synthesisQueue.length > 0) {
              const item = this.synthesisQueue.shift();
              item.reject(error);
            }
          });
        } else {
          this.processQueue();
        }
      });
    }
    
    async processQueue() {
      if (this.isProcessingQueue || this.synthesisQueue.length === 0) {
        return;
      }
      
      // Wait for initialization if needed
      if (!this.initialized) {
        if (!this.initializing) {
          // Should not happen, but just in case
          await this.init();
        } else {
          // Wait for ongoing initialization
          await this.initPromise;
        }
      }
      
      this.isProcessingQueue = true;
      
      while (this.synthesisQueue.length > 0) {
        const { text, speed, resolve, reject } = this.synthesisQueue.shift();
        
        try {
          console.log(`Processing TTS for: "${text}"`);
          const wav = await this.synthesize(text, speed);
          
          // Create audio element and play
          const audio = new Audio();
          audio.src = URL.createObjectURL(wav);
          
          // Set volume if available from TTS settings
          if (window.TTS && (window.TTS.volume || window.TTS.volume === 0)) {
            audio.volume = window.TTS.volume;
          }
          
          // Resume audio context if needed - use shared TTS audioContext
          try {
            if (window.TTS && window.TTS.audioContext) {
              if (window.TTS.audioContext.state === 'suspended') {
                await window.TTS.audioContext.resume();
              }
            } else if (window.TTS && window.TTS.initAudioContext) {
              // Initialize audio context if not already done
              window.TTS.initAudioContext();
              if (window.TTS.audioContext && window.TTS.audioContext.state === 'suspended') {
                await window.TTS.audioContext.resume();
              }
            }
            
            await audio.play();
          } catch (e) {
            console.error("REMEMBER TO CLICK THE PAGE FIRST - audio won't play until you do");
            console.error("Audio playback error:", e);
            throw e;
          }
          
          await new Promise((audioResolve, audioReject) => {
            audio.onended = () => {
              URL.revokeObjectURL(audio.src);
              audioResolve();
            };
            audio.onerror = (e) => {
              URL.revokeObjectURL(audio.src);
              console.error('Audio playback error:', e);
              audioReject(new Error('Audio playback failed'));
            };
          });
          
          resolve();
          
        } catch (error) {
          console.error('Failed to speak:', error);
          reject(error);
        }
        
        // Small delay between utterances
        if (this.synthesisQueue.length > 0) {
          await new Promise(r => setTimeout(r, 100));
        }
      }
      
      this.isProcessingQueue = false;
    }
    
    // Clear pending speech queue
    clearQueue() {
      const queueLength = this.synthesisQueue.length;
      this.synthesisQueue.forEach(item => {
        item.reject(new Error('Queue cleared'));
      });
      this.synthesisQueue = [];
      console.log(`Cleared ${queueLength} pending TTS requests`);
    }
    
    // Get queue status
    getQueueLength() {
      return this.synthesisQueue.length;
    }
    
    // Change voice (requires re-initialization)
    async changeVoice(voiceId) {
      if (!this.availableVoices[voiceId]) {
        throw new Error(`Unknown voice: ${voiceId}. Available voices: ${Object.keys(this.availableVoices).join(', ')}`);
      }
      
      console.log(`Changing voice from ${this.voiceId} to ${voiceId}`);
      
      // Clear any pending speech
      this.clearQueue();
      
      // Update voice paths
      this.updateVoicePaths(voiceId);
      
      // Reset initialization state
      this.initialized = false;
      this.initializing = false;
      this.initPromise = null;
      this.session = null;
      this.voiceConfig = null;
      
      // Re-initialize with new voice
      await this.init();
      
      console.log(`Voice changed to ${voiceId} successfully`);
    }
    
    // Get available voices
    getAvailableVoices() {
      return this.availableVoices;
    }
    
    // Get current voice
    getCurrentVoice() {
      return this.voiceId;
    }

    static getRemoteBaseUrl() {
      return ProperPiperTTS.getRemoteBaseOverride() ?? DEFAULT_REMOTE_PIPER_BASE;
    }

    static getRemoteBaseOverride() {
      if (typeof ProperPiperTTS.remoteBaseUrl === 'string' && ProperPiperTTS.remoteBaseUrl.trim()) {
        return ProperPiperTTS.remoteBaseUrl.trim().replace(/\/+$/, '');
      }
      if (typeof window !== 'undefined') {
        const override = window.SSN_PIPER_REMOTE_BASE || window.ProperPiperRemoteBaseUrl || window.PIPER_REMOTE_BASE_URL;
        if (typeof override === 'string' && override.trim()) {
          return override.trim().replace(/\/+$/, '');
        }
      }
      return null;
    }

    updateVoicePaths(voiceId) {
      this.voiceId = voiceId;
      const override = ProperPiperTTS.getRemoteBaseOverride();
      this.remoteBaseUrl = override ?? DEFAULT_REMOTE_PIPER_BASE;
      this.hasRemoteBaseOverride = override !== null;
      const { model, config } = this.buildVoiceAssetPaths(voiceId);
      this.voiceModelCandidates = model;
      this.voiceConfigCandidates = config;
      this.voiceModelPath = null;
      this.voiceConfigPath = null;
    }

    buildVoiceAssetPaths(voiceId) {
      const candidates = this.buildVoiceAssetBases(voiceId).map(base => trimTrailingSlash(base)).filter(Boolean);
      const uniqueBases = [...new Set(candidates)];
      return {
        model: uniqueBases.map(base => `${base}.onnx`),
        config: uniqueBases.map(base => `${base}.onnx.json`)
      };
    }

    buildVoiceAssetBases(voiceId) {
      const bases = [];
      const addBase = (root) => {
        if (!root || typeof root !== 'string') return;
        const trimmed = trimTrailingSlash(root.trim());
        bases.push(`${trimmed}/piper-voices/${voiceId}`);
        bases.push(`${trimmed}/piper-voices/${voiceId}/${voiceId}`);
      };
      const addMappedBase = (root, prefix = '') => {
        const voicePath = PIPER_VOICE_PATHS[voiceId];
        if (!voicePath || !root || typeof root !== 'string') return;
        const trimmed = trimTrailingSlash(root.trim());
        const modelBasePath = voicePath.replace(/\.onnx$/i, '');
        bases.push(`${trimmed}/${prefix}${modelBasePath}`);
      };
      // These packs live on the SSN model host. Keep packaged voices and custom roots first.
      const hostedPack = PIPER_VOICE_PATHS[voiceId] && !voiceId.startsWith('en_');
      if (hostedPack && this.remoteBaseUrl === DEFAULT_REMOTE_PIPER_BASE &&
          /^https:\/\/(?:cache\.|beta\.)?socialstream\.ninja(?:\/beta)?$/.test(this.baseUrl)) {
        addBase(DEFAULT_REMOTE_PIPER_BASE);
      }
      addBase(this.localPiperBase);
      addBase(this.extensionPiperBase);
      addBase(this.remoteBaseUrl);
      if (this.remoteBaseUrl !== DEFAULT_REMOTE_PIPER_BASE) addBase(DEFAULT_REMOTE_PIPER_BASE);
      addMappedBase(this.localPiperBase, 'piper-voices/');
      addMappedBase(this.extensionPiperBase, 'piper-voices/');
      addMappedBase(this.remoteBaseUrl);
      if (this.remoteBaseUrl !== DEFAULT_REMOTE_PIPER_BASE) addMappedBase(DEFAULT_REMOTE_PIPER_BASE);
      if (/^(ar_JO|da_DK|fi_FI|is_IS|no_NO|sv_SE)-/.test(voiceId) && this.remoteBaseUrl === DEFAULT_REMOTE_PIPER_BASE) {
        addMappedBase(HUGGING_FACE_PIPER_BASE.replace(/main$/, '5e5cbfd83ff2692b1220d72e3effc4a4a62c6dd7'));
      }
      addMappedBase(HUGGING_FACE_PIPER_BASE);
      return bases;
    }

    // Without the pronunciation language, the phonemizer silently uses English.
    // This check is only for SSN's published non-English packs.
    validPackConfig(data) {
      return data && data.espeak && typeof data.espeak.voice === 'string' && data.espeak.voice.trim() &&
        data.phoneme_id_map && Array.isArray(data.phoneme_id_map['_']) &&
        (!data.language || !data.language.code || data.language.code === this.voiceId.split('-')[0]);
    }

    async fetchVoiceAssets(bypassCache = false) {
      const { voiceConfigCandidates, voiceModelCandidates } = this;
      if (this.hasRemoteBaseOverride) {
        const configResult = await this.fetchWithFallback(voiceConfigCandidates, 'json');
        const modelResult = await this.fetchWithFallback(voiceModelCandidates, 'arrayBuffer', bypassCache);
        return { configResult, modelResult };
      }

      // The two candidate arrays are generated from the same ordered bases.
      // Read the small config first; don't download a model without its config.
      let lastError;
      for (let i = 0; i < voiceModelCandidates.length; i++) {
        try {
          const configResult = await this.fetchWithFallback([voiceConfigCandidates[i]], 'json', bypassCache);
          const modelResult = await this.fetchWithFallback([voiceModelCandidates[i]], 'arrayBuffer', bypassCache);
          return { configResult, modelResult };
        } catch (error) {
          lastError = error;
        }
      }
      throw lastError || new Error('No complete Piper voice asset pair');
    }

    async fetchWithFallback(urls, responseType, bypassCache = false) {
      if (!Array.isArray(urls) || urls.length === 0) {
        throw new Error('No URLs provided for fetchWithFallback');
      }
      let lastError = null;
      for (const url of urls) {
        if (!url) continue;
        try {
          // Keep packaged voices, custom roots and upstream fallbacks in their
          // original order. Only the published SSN packs have stable cache keys.
          let cache;
          const pack = DEFAULT_REMOTE_PIPER_BASE + '/piper-voices/' + this.voiceId + '.onnx';
          const hosted = this.remoteBaseUrl === DEFAULT_REMOTE_PIPER_BASE && PIPER_VOICE_PATHS[this.voiceId] &&
              !this.voiceId.startsWith('en_') && (url === pack || url === pack + '.json');
          if (hosted) {
            try {
              cache = await caches.open('ssn-piper-v1');
              const saved = !bypassCache && await cache.match(url);
              if (saved) {
                const data = responseType === 'json' ? await saved.json() : await saved.arrayBuffer();
                if (responseType === 'json' ? this.validPackConfig(data) : data.byteLength) {
                  return { data, url, cache, cached: true };
                }
              }
            } catch (_) {}
          }
          const fetchOptions = { cache: 'no-store' };
          try {
            const parsed = new URL(url, window.location.href);
            if (parsed.protocol === 'chrome-extension:') {
              // leave mode undefined for extension resources
            } else {
              fetchOptions.mode = 'cors';
            }
          } catch (_urlError) {
            fetchOptions.mode = 'cors';
          }
          const response = await fetch(url, fetchOptions);
          if (!response || !response.ok) {
            throw new Error(`Failed to fetch ${url}: ${response ? response.status : 'no response'}`);
          }
          const contentType = (response.headers && response.headers.get && response.headers.get('content-type')) || '';
          let data;
          if (responseType === 'json') {
            const isJsonAssetUrl = /\.json(?:[?#]|$)/i.test(url);
            if (contentType && !contentType.includes('application/json') && !isJsonAssetUrl) {
              throw new Error(`Unexpected content-type for JSON fetch: ${contentType}`);
            }
            data = await response.json();
            if (hosted && !this.validPackConfig(data)) throw new Error('Invalid Piper voice download');
          } else if (responseType === 'arrayBuffer') {
            if (contentType && contentType.includes('text/html')) {
              throw new Error(`Unexpected HTML response when expecting binary: ${contentType}`);
            }
            data = await response.arrayBuffer();
          } else if (responseType === 'text') {
            data = await response.text();
          } else {
            data = await response.blob();
          }
          return { data, url, cache };
        } catch (error) {
          lastError = error;
          console.warn('Piper asset fetch failed, trying next candidate:', url, error);
        }
      }
      throw lastError || new Error('All fetch attempts failed');
    }
  }

  ProperPiperTTS.remoteBaseUrl = null;
  ProperPiperTTS.DEFAULT_REMOTE_BASE = DEFAULT_REMOTE_PIPER_BASE;
  ProperPiperTTS.setRemoteBaseUrl = function(url) {
    if (typeof url === 'string' && url.trim()) {
      ProperPiperTTS.remoteBaseUrl = url.trim();
    } else {
      ProperPiperTTS.remoteBaseUrl = null;
    }
  };

  // Export to window
  window.ProperPiperTTS = ProperPiperTTS;
  
})(window);
