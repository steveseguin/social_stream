(function () {
  const SOURCE_TYPE = 'streamlabs';
  const IFRAME_ID = 'sl_frame';
  let lastSignature = null;
  let activeObserver = null;
  let streamlabsExclusiveOnly = false;
  let settingsLoaded = !window?.chrome?.runtime?.id;
  let settings = { /* Capture contract: textonly=true means a literal chatmessage string, not HTML. Do not add formatting tags or HTML-encode it; viewer-typed <i> / &amp; stays literal. HTML mode may include markup for the normal relay checks. The flag applies only to chatmessage. */ /* textonlymode selects literal chatmessage text versus constructed HTML. Keep plain characters unchanged; add reply/emote markup only in HTML mode. */ textonlymode: false };

  // If we're on the outer alert-box page that just embeds the real widget iframe,
  // let the iframe context handle the capture to avoid double sends.
  if (window.self === window.top) {
    const embedded = document.getElementById(IFRAME_ID) || document.querySelector('iframe[src*="alertbox"]');
    if (embedded) {
      return;
    }
  }

  function applySettings(incoming) {
    try {
      streamlabsExclusiveOnly = !!incoming?.streamlabsExclusive?.setting;
      const nextSettings = Object.assign({ /* textonlymode selects literal chatmessage text versus constructed HTML. Keep plain characters unchanged; add reply/emote markup only in HTML mode. */ textonlymode: false }, incoming || {});
      // textonlymode selects literal chatmessage text versus constructed HTML. Keep plain characters unchanged; add reply/emote markup only in HTML mode.
      nextSettings.textonlymode =
        !!incoming?.textonlymode?.setting || !!incoming?.textonlymode || false;
      settings = nextSettings;
      settingsLoaded = true;
    } catch (error) {
      streamlabsExclusiveOnly = false;
      settings = { /* textonlymode selects literal chatmessage text versus constructed HTML. Keep plain characters unchanged; add reply/emote markup only in HTML mode. */ textonlymode: false };
      settingsLoaded = true;
    }
  }

  function sanitizeText(value, stripHtml = false) {
    if (value === null || value === undefined) return '';
    const text = String(value).trim();
    if (!stripHtml) return text;
    return text.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
  }

  function sendToApp(message) {
    try {
      if (window.chrome?.runtime?.id) {
        window.chrome.runtime.sendMessage(window.chrome.runtime.id, { message }, function () {});
        return;
      }
    } catch (error) {
      console.warn('[Streamlabs] Failed to send via chrome.runtime', error);
    }
    try {
      if (window.ninjafy?.sendMessage) {
        window.ninjafy.sendMessage(null, { message }, null, window.__SSAPP_TAB_ID__ || null);
        return;
      }
    } catch (error) {
      console.warn('[Streamlabs] Failed to send via ninjafy', error);
    }
    try {
      const payload = Object.assign({ message }, window.__SSAPP_TAB_ID__ !== undefined ? { __tabID__: window.__SSAPP_TAB_ID__ } : {});
      window.postMessage(payload, '*');
    } catch (error) {
      console.warn('[Streamlabs] Failed to postMessage payload', error);
    }
  }

  function detectEventType(messageText, tokens) {
    const text = (messageText || '').toLowerCase();
    if (text.includes('following')) return 'follow';
    if (text.includes('cheer') || text.includes('bits')) return 'cheer';
    if (text.includes('raiding') || text.includes('raid')) return 'raid';
    if (text.includes('redeemed')) return 'redeem';
    if (text.includes('bought')) return 'merch';
    if (text.includes('gifted') && text.includes('membership')) return 'gift';
    if (text.includes('sponsor')) return 'sponsor';
    if (text.includes('super chat')) return 'superchat';
    if (text.includes('donated')) return 'donation';
    if (text.includes('subscribed')) return 'subscription';
    if (text.includes('tip')) return 'donation';
    if (tokens?.product) return 'merch';
    return 'event';
  }

  function widgetCount(value) {
    if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(value)) return 0;
    const count = Number(String(value).replace(/,/g, ''));
    return Number.isSafeInteger(count) ? count : 0;
  }

  function deriveDonation(tokens, messageText, eventType) {
    const amountToken = sanitizeText(tokens?.amount || tokens?.currency || '');
    const currencyToken = sanitizeText(tokens?.currency || '');
    const message = sanitizeText(messageText || '');

    // Bits / cheers
    if (eventType === 'cheer' && amountToken) {
      const bits = Number.parseFloat(amountToken.replace(/[^0-9.]+/g, ''));
      return { hasDonation: `${amountToken} bits`, donoValue: Number.isFinite(bits) ? bits / 100 : null };
    }

    // Monetary amounts
    const amountMatch = amountToken || (message.match(/[$€£¥]\s*\d+([\.,]\d+)?/i) || [])[0];
    if (amountMatch) {
      const hasDonation = currencyToken ? `${amountMatch} ${currencyToken}` : amountMatch;
      // Let the shared converter interpret both the currency and localized separators.
      return { hasDonation, donoValue: null };
    }
    return { hasDonation: '', donoValue: null };
  }

  function buildPayload(snapshot) {
    const { messageTemplate, userMessage, imageSrc, tokens, messageText } = snapshot || {};
    if (!messageTemplate && !userMessage && !imageSrc && !messageText) return null;

    // textonlymode selects literal chatmessage text versus constructed HTML. Keep plain characters unchanged; add reply/emote markup only in HTML mode.
    const textOnlyActive = settings.textonlymode || !settingsLoaded;
    const chatmessage = sanitizeText(
      userMessage || messageText || messageTemplate || 'Alert',
      textOnlyActive
    );
    const eventType = detectEventType(messageText || messageTemplate || '', tokens);
    const nameToken = sanitizeText(tokens?.name || tokens?.gifter || '');
    const recipient = eventType === 'gift' && tokens?.name && tokens?.gifter && tokens.name !== tokens.gifter;
    // The widget uses its amount token for the number of gifted memberships as well as for money.
    const giftCount = eventType === 'gift' && !recipient && !tokens?.currency ? widgetCount(tokens?.amount) : 0;
    const donation = recipient || giftCount ? null : deriveDonation(tokens, messageTemplate || messageText, eventType);

    const filteredTokens = {};
    Object.entries(tokens || {}).forEach(([key, value]) => {
      const normalizedKey = (key || '').toLowerCase();
      if (['name', 'gifter', 'amount', 'currency'].includes(normalizedKey)) return;
      filteredTokens[key] = value;
    });

    const meta = {};
    if (giftCount) meta.count = giftCount;
    const viewers = eventType === 'raid' ? widgetCount(tokens?.count) : 0;
    if (viewers) meta.viewers = viewers;
    if (Object.keys(filteredTokens).length) {
      meta.tokens = filteredTokens;
    }

    const payload = {
      type: SOURCE_TYPE,
      event: eventType,
      chatname: nameToken || 'Streamlabs Alert',
      chatmessage,
      contentimg: imageSrc || '',
      // Wire contract: textonly=true means a literal chatmessage string with no app-added HTML; false means HTML for the normal relay sanitization path.
      textonly: textOnlyActive
    };
    if (recipient) payload.membership = 'gift_recipient';
    if (Object.keys(meta).length) {
      payload.meta = meta;
    }
    if (donation?.hasDonation) {
      payload.hasDonation = donation.hasDonation;
      if (donation.donoValue !== null) {
        payload.donoValue = donation.donoValue;
      }
    }
    return payload;
  }

  function snapshotFromDocument(doc) {
    if (!doc) return null;
    // textonlymode selects literal chatmessage text versus constructed HTML. Keep plain characters unchanged; add reply/emote markup only in HTML mode.
    const textOnlyActive = settings.textonlymode || !settingsLoaded;
    const messageEl = doc.querySelector('#alert-message');
    const userMessageEl = doc.querySelector('#alert-user-message');
    const imageEl =
      doc.querySelector('#alert-image img') ||
      doc.querySelector('#alert-image-wrap img') ||
      doc.querySelector('#alert-image');

    const messageContentHtml = messageEl ? (messageEl.innerHTML || '').trim() : '';
    const messageContentText = messageEl ? sanitizeText(messageEl.textContent || '') : '';
    const userMessageContentHtml = userMessageEl ? (userMessageEl.innerHTML || '').trim() : '';
    const userMessageContentText = userMessageEl ? sanitizeText(userMessageEl.textContent || '') : '';

    const messageTemplate = textOnlyActive ? messageContentText : messageContentHtml || messageContentText;
    const userMessage = textOnlyActive ? userMessageContentText : userMessageContentHtml || userMessageContentText;
    const messageText = textOnlyActive ? messageContentText : messageContentHtml || messageContentText;
    const tokens = {};
    doc.querySelectorAll('[data-token]').forEach((node) => {
      const key = sanitizeText(node.getAttribute('data-token'));
      if (key) tokens[key] = sanitizeText(node.textContent);
    });
    let imageSrc = '';
    if (imageEl) {
      imageSrc = sanitizeText(imageEl.getAttribute('src') || imageEl.style?.backgroundImage || imageEl.textContent);
      if (imageSrc.startsWith('url(')) {
        imageSrc = imageSrc.replace(/^url\(["']?/, '').replace(/["']?\)$/, '').trim();
      }
    }
    return { messageTemplate, userMessage, imageSrc, tokens, messageText };
  }

  function isTemplateOnlySnapshot(snapshot) {
    if (!snapshot) return true;
    const messageText = sanitizeText(snapshot.messageText || '');
    const userMessage = sanitizeText(snapshot.userMessage || '');
    const hasBraces = /\{[^}]+\}/.test(messageText);
    const hasUserContent = userMessage.trim().length > 0 || (!hasBraces && messageText.trim().length > 0);
    const tokenHasValue = Object.values(snapshot.tokens || {}).some((value) => sanitizeText(value).length);
    return !hasUserContent && !tokenHasValue;
  }

  function isTemplatePayload(payload) {
    if (!payload) return true;
    const hasTemplateMarkers =
      /\{[^}]+\}/.test(payload.chatmessage || '') ||
      /\{[^}]+\}/.test(payload.contentimg || '') ||
      /\{[^}]+\}/.test(payload.meta?.messageTemplate || '') ||
      /\{[^}]+\}/.test(payload.meta?.userMessage || '');
    if (hasTemplateMarkers) return true;
    return false;
  }

  function handleSnapshot(doc) {
    const snapshot = snapshotFromDocument(doc);
    const payload = buildPayload(snapshot);
    if (!payload) return;
    if (isTemplatePayload(payload)) return;
    if (isTemplateOnlySnapshot(snapshot)) return;
    if (streamlabsExclusiveOnly) {
      const allowed = ['redeem', 'merch', 'donation'];
      if (!allowed.includes(payload.event)) {
        return;
      }
    }
    const signature = JSON.stringify([
      payload.chatmessage,
      payload.chatname,
      payload.contentimg,
      payload.event,
      payload.hasDonation || payload.meta?.count || ''
    ]);
    if (signature === lastSignature) return;
    lastSignature = signature;
    sendToApp(payload);
  }

  function observeDocument(doc) {
    if (!doc || !doc.documentElement) return;
    if (doc.__SS_STREAMLABS_OBSERVED) return;
    try {
      doc.__SS_STREAMLABS_OBSERVED = true;
    } catch (error) {
      // ignore if we cannot mark the document
    }
    handleSnapshot(doc);
    try {
      if (activeObserver) {
        activeObserver.disconnect();
      }
      activeObserver = new MutationObserver(function () {
        handleSnapshot(doc);
      });
      activeObserver.observe(doc.documentElement, { childList: true, subtree: true });
    } catch (error) {
      console.warn('[Streamlabs] Mutation observer failed', error);
    }
  }

  function initInsideFrame() {
    observeDocument(document);
  }

  function initFromTop() {
    const iframe = document.getElementById(IFRAME_ID) || document.querySelector('iframe[src*="alertbox"]');
    if (!iframe) {
      setTimeout(initFromTop, 800);
      return;
    }
    if (iframe.contentDocument && iframe.contentDocument.readyState === 'complete') {
      observeDocument(iframe.contentDocument);
    }
    iframe.addEventListener('load', function () {
      if (iframe.contentDocument) {
        observeDocument(iframe.contentDocument);
      }
    });
  }

  if (window.self !== window.top) {
    requestInitialSettings();
    if (window.chrome?.runtime?.onMessage?.addListener) {
      chrome.runtime.onMessage.addListener(handleSettingsMessage);
    }
    initInsideFrame();
  } else {
    requestInitialSettings();
    if (window.chrome?.runtime?.onMessage?.addListener) {
      chrome.runtime.onMessage.addListener(handleSettingsMessage);
    }
    initFromTop();
  }
  function handleSettingsMessage(message) {
    if (message?.settings) {
      applySettings(message.settings);
    }
  }

  function requestInitialSettings() {
    if (!window.chrome?.runtime?.id) {
      settingsLoaded = true;
      return;
    }
    const markLoadedFallback = () => {
      if (!settingsLoaded) {
        settingsLoaded = true;
      }
    };
    setTimeout(markLoadedFallback, 1500);
    try {
      chrome.runtime.sendMessage({ getSettings: true }, (response) => {
        if (chrome.runtime.lastError) {
          markLoadedFallback();
          return;
        }
        if (response?.settings) {
          applySettings(response.settings);
        } else {
          markLoadedFallback();
        }
      });
    } catch (error) {
      markLoadedFallback();
    }
  }

})();
