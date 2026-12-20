(function () {
    var settings = {};
    var checkReady = null;
    var updateAdAnnouncement = null;
    var adKeepAlive = null;
    var adKeepAliveRetry = null;
    var pageActive = true;
    let videoEventListeners = new Map();
    let lastKnownVolume = 1.0; // Store the last known volume of the main video
    let lastKnownMuted = null;
    
    // Callback functions for ad state changes
    const adCallbacks = {
        onAdStart: null,
        onAdEnd: null
    };

    // Function to set ad callbacks
    function setAdCallbacks(callbacks) {
        if (callbacks.onAdStart) adCallbacks.onAdStart = callbacks.onAdStart;
        if (callbacks.onAdEnd) adCallbacks.onAdEnd = callbacks.onAdEnd;
    }

    function updateAdPlayerSettings() {
        if (location.origin === 'null') return;
        window.postMessage({
            source: 'ssn-twitch-ad-player-settings',
            enabled: !!settings.twichadmute,
            volume: lastKnownVolume,
            muted: lastKnownMuted
        }, location.origin);
    }
    window.addEventListener('message', function (event) {
        if (event.source === window && event.origin === location.origin && event.data &&
            event.data.source === 'ssn-twitch-ad-player-ready') updateAdPlayerSettings();
    });

    function stopAdKeepAlive() {
        clearTimeout(adKeepAliveRetry);
        adKeepAliveRetry = null;
        var connection = adKeepAlive;
        adKeepAlive = null;
        if (!connection) return;
        connection.peers.forEach(function (peer) {
            peer.onicecandidate = null;
            peer.onconnectionstatechange = null;
            peer.ondatachannel = null;
            peer.close();
        });
    }

    function updateAdKeepAlive() {
        // An open local data channel avoids Chrome's intensive background timer
        // throttling. It needs no server, microphone, camera, or heartbeat timer.
        // Only keep the Twitch player awake while automatic ad muting is enabled.
        if (!pageActive || !settings.twichadmute || !document.querySelector('video')) {
            stopAdKeepAlive();
            return;
        }
        if (adKeepAlive || adKeepAliveRetry || typeof RTCPeerConnection === 'undefined') return;
        var connection = { peers: [], candidates: [[], []] };
        adKeepAlive = connection;

        function failed() {
            if (adKeepAlive !== connection) return;
            stopAdKeepAlive();
            adKeepAliveRetry = setTimeout(function () {
                adKeepAliveRetry = null;
                updateAdKeepAlive();
            }, 30000);
        }

        async function connect() {
            var local = new RTCPeerConnection({ iceServers: [] });
            connection.peers.push(local);
            var remote = new RTCPeerConnection({ iceServers: [] });
            connection.peers.push(remote);
            connection.peers.forEach(function (peer, index) {
                var other = connection.peers[1 - index];
                peer.onicecandidate = function (event) {
                    if (!event.candidate || adKeepAlive !== connection) return;
                    if (other.remoteDescription) {
                        other.addIceCandidate(event.candidate).catch(failed);
                    } else {
                        connection.candidates[1 - index].push(event.candidate);
                    }
                };
                peer.onconnectionstatechange = function () {
                    if (peer.connectionState === 'failed' || peer.connectionState === 'closed') failed();
                };
            });
            var channel = local.createDataChannel('ssn-twitch-ad-keepalive');
            channel.onclose = failed;
            remote.ondatachannel = function (event) {
                event.channel.onclose = failed;
            };
            var offer = await local.createOffer();
            if (adKeepAlive !== connection) return;
            await local.setLocalDescription(offer);
            if (adKeepAlive !== connection) return;
            await remote.setRemoteDescription(local.localDescription);
            if (adKeepAlive !== connection) return;
            await Promise.all(connection.candidates[1].splice(0).map(function (candidate) {
                return remote.addIceCandidate(candidate);
            }));
            if (adKeepAlive !== connection) return;
            var answer = await remote.createAnswer();
            if (adKeepAlive !== connection) return;
            await remote.setLocalDescription(answer);
            if (adKeepAlive !== connection) return;
            await local.setRemoteDescription(remote.localDescription);
            if (adKeepAlive !== connection) return;
            await Promise.all(connection.candidates[0].splice(0).map(function (candidate) {
                return local.addIceCandidate(candidate);
            }));
        }
        connect().catch(failed);
    }

    window.addEventListener('pagehide', function () {
        pageActive = false;
        stopAdKeepAlive();
    });
    window.addEventListener('pageshow', function () {
        pageActive = true;
        updateAdKeepAlive();
    });
    
    if (typeof chrome !== 'undefined' && chrome.runtime) {
        chrome.runtime.onMessage.addListener(
            function (request, sender, sendResponse) {
                try {
                    if (typeof request === "object") {
                        if ("settings" in request) {
                            settings = request.settings;
                            updateAdPlayerSettings();
                            updateAdKeepAlive();
                            if (updateAdAnnouncement) updateAdAnnouncement();
                            sendResponse(true);
                            if (settings.collecttwitchpoints) {
                                startCheck();
                            }
                            return;
                        }
                    }
                    // This helper is not a routeable chat source. Do not answer getSource here
                    // or it can override sources/twitch.js and break targeted sendChat routing.
                    if ("getSource" == request) { return; }
					if ("focusChat" == request) {
                        return;
                    }
                } catch(e) {}
                sendResponse(false);
            }
        );
        chrome.runtime.sendMessage(chrome.runtime.id, { "getSettings": true }, function(response) {
            if (response && "settings" in response) {
                settings = response.settings;
                updateAdPlayerSettings();
                updateAdKeepAlive();
                if (updateAdAnnouncement) updateAdAnnouncement();
                if (settings.collecttwitchpoints) {
                    startCheck();
                }
            }
        });
    }
    
    document.addEventListener('DOMContentLoaded', (ee) => {
        var announcedAd = false;
        updateAdAnnouncement = function () {
            if (!settings.twichadannounce) {
                announcedAd = false;
                return;
            }
            // Twitch renders these only for ad playback. A video without an ID
            // and ordinary play/abort events do not establish that an ad is running.
            var adPlaying = !!document.querySelector('[data-a-target="video-ad-label"], [data-a-target="video-ad-countdown"]');
            if (adPlaying === announcedAd) return;
            announcedAd = adPlaying;
            if (adPlaying) {
                adCallbacks.onAdStart();
            } else {
                adCallbacks.onAdEnd();
            }
        };
        var adObserver = new MutationObserver(function () {
            updateAdAnnouncement();
            updateAdKeepAlive();
        });
        adObserver.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-a-target'] });
        updateAdAnnouncement();
        updateAdKeepAlive();

        document.body.addEventListener("play", (event) => {
            updateAdKeepAlive();
            addVideoEventListeners();
        }, true);
        
        function addVideoEventListeners() {
            const videoEvents = [
                'abort', 'play', 'volumechange'
            ];
            
            const videos = document.querySelectorAll('video');
            const mainVideo = document.querySelector('video[id]');
            const adVideo = document.querySelector('video:not([id])');
            if (mainVideo && ((!videoEventListeners.has(mainVideo) && !adVideo) || lastKnownMuted === null)) {
                // Before touching either player, remember the viewer's audio state.
                const audioVideo = adVideo || mainVideo;
                lastKnownVolume = audioVideo.volume;
                lastKnownMuted = audioVideo.muted;
                updateAdPlayerSettings();
            }
            videos.forEach(video => {
                if (videoEventListeners.has(video)) {
                    let listeners = videoEventListeners.get(video);
                    for (let eventType in listeners) {
                        video.removeEventListener(eventType, listeners[eventType]);
                    }
                }
                
                let listeners = {};
                videoEvents.forEach(eventType => {
                    const listener = event => {
                        const mainVideo = document.querySelector("video[id]");
                        const adVideo = document.querySelector("video:not([id])");
                        
                        if (eventType === "volumechange" && event.target === mainVideo) {
                            // Store the volume only when it's manually changed (not during ad playback)
                            if (!adVideo) {
                                lastKnownVolume = mainVideo.volume;
                                lastKnownMuted = mainVideo.muted;
                                updateAdPlayerSettings();
                            }
                        }
                        
                        if (eventType === "play") {
							
                            if (!settings.twichadmute) {
                                return;
                            }
                            
                            if (mainVideo) {
                                if (mainVideo.paused) {
                                    event.target.muted = lastKnownMuted;
                                } else {
                                    if (adVideo) {
                                        // Use stored volume instead of ad video's volume
                                        mainVideo.volume = lastKnownVolume;
                                        adVideo.muted = true;
                                    }
                                    mainVideo.muted = lastKnownMuted;
                                }
                            }
                        } else if (eventType === 'abort') {
							
                            if (!settings.twichadmute) {
                                return;
                            }
                            
                            if (mainVideo) {
                                if (adVideo) {
                                    adVideo.muted = lastKnownMuted;
                                    mainVideo.muted = true;
                                }
                            }
                        }
                    };
                    video.addEventListener(eventType, listener);
                    listeners[eventType] = listener;
                });
                videoEventListeners.set(video, listeners);
            });
        }
        addVideoEventListeners();
    });
	
	function startCheck(){
		if (!checkReady){
			console.log("Social Stream Ninja static capture injected");
			if (settings.collecttwitchpoints){
				try {
					var channelPoints = document.querySelectorAll('[data-test-selector="community-points-summary"] button');
					if (channelPoints.length === 2){
						[...channelPoints].pop().click();
					}
				} catch(e){}
			}
			checkReady = setInterval(function(){
				try {
					var ele = document.querySelectorAll(".player-controls__right-control-group button[class^='ScCoreButton'][aria-label] .tw-core-button-icon");
					if (ele && ele.length == 2) {
						ele[0].parentNode.style = "margin-left: 10px;cursor:pointer;";
						ele[0].parentNode.title = "Clip this video";
						
						const existingElement = document.querySelector("[data-target='channel-header-right'] [data-added]");
						if (existingElement) {
							existingElement.remove();
						}
						
						ele[0].parentNode.dataset.added = true;
						document.querySelector("[data-target='channel-header-right']").appendChild(ele[0].parentNode);
					}
				} catch(e){
				}
				
				if (settings.collecttwitchpoints){
					var channelPoints = document.querySelectorAll('[data-test-selector="community-points-summary"] button');
					if (channelPoints.length === 2){
						[...channelPoints].pop().click();
					}
				} else {
					clearInterval(checkReady);
				}
			},10000);
	}}
	var data = {};
	data.chatname = "Ad Alert";
	data.nameColor = "#F33";
	data.chatmessage = ""
	data.event = "ad_break";
	data.chatimg = "./sources/images/twitch.png";
	// Capture contract: textonly=true means a literal chatmessage string, not HTML.
	// Do not add formatting tags or HTML-encode it; viewer-typed <i> / &amp; stays literal.
	// HTML mode may include markup for the normal relay checks. The flag applies only to chatmessage.
	// Literal chatmessage on the wire: no app-added HTML or entity decoding; receivers must render it as text.
	data.textonly = true;
	data.type = "twitch";
	
	
	setAdCallbacks({
		onAdStart: function() {
			console.log('Ad started playing');
			data.chatmessage = "An ad break is starting..";
			try {
				chrome.runtime.sendMessage(
					chrome.runtime.id,
					{
						message: data
					},
					function (e) {
						
					}
				);
			} catch (e) {
				//
			}
			
		},
		onAdEnd: function() {
			console.log('Ad finished playing');
			data.chatmessage = "An ad break is stopping.";
			try {
				chrome.runtime.sendMessage(
					chrome.runtime.id,
					{
						message: data
					},
					function (e) {
						
					}
				);
			} catch (e) {
				console.log(e);
			}
		}
	});
    
})();
