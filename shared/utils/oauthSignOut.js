(function () {
	"use strict";

	function youtubeSession() {
		return {
			accessToken: localStorage.getItem("youtubeOAuthToken"),
			refreshToken: localStorage.getItem("youtubeRefreshToken"),
			expiresAt: Number(localStorage.getItem("youtubeOAuthExpiry"))
		};
	}

	const providers = {
		YouTube: {
			notice: "Revoking access removes this app's Google permissions. You may need to sign in again on other devices.",
			settings: "Google Account",
			url: "https://myaccount.google.com/connections"
		},
		Twitch: {
			notice: "Revoking access ends only this login. Unlink the app in Twitch Connections.",
			settings: "Twitch Connections",
			url: "https://www.twitch.tv/settings/connections"
		},
		Kick: {
			notice: "Revoking access also stops renewal. Unlink the app in Kick Connections.",
			settings: "Kick Connections",
			url: "https://kick.com/settings/connections"
		}
	};

	async function revoke(platform, session) {
		const controller = new AbortController();
		const timeout = setTimeout(() => controller.abort(), 12000);
		try {
			const options = {
				method: "POST",
				credentials: "omit",
				referrerPolicy: "no-referrer",
				keepalive: true,
				signal: controller.signal
			};
			if (platform === "Twitch" && session.accessToken && session.clientId) {
				const response = await fetch("https://id.twitch.tv/oauth2/revoke", {
					...options, redirect: "error",
					body: new URLSearchParams({ client_id: session.clientId, token: session.accessToken })
				});
				return response.ok;
			}
			if (platform === "Kick" && session.accessToken && session.hosted) {
				const response = await fetch("https://kick-bridge.socialstream.ninja/kick/revoke", {
					...options, redirect: "error",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({ access_token: session.accessToken, refresh_token: session.refreshToken })
				});
				return response.ok && (await response.json()).revoked === true;
			}
			if (platform !== "YouTube") return false;
			const token = session.accessToken && session.expiresAt > Date.now()
				? session.accessToken : session.refreshToken || session.accessToken;
			if (!token) return false;
			// Google accepts form posts but does not expose the response via CORS.
			const response = await fetch("https://oauth2.googleapis.com/revoke", {
				...options, mode: "no-cors", body: new URLSearchParams({ token })
			});
			return response.type === "opaque" || response.ok;
		} catch (_) {
			return false;
		} finally {
			clearTimeout(timeout);
		}
	}

	window.showOAuthSignOut = function (platform, signOut, readSession = youtubeSession, clearSaved = false) {
		if (document.getElementById("oauth-sign-out")) return;
		const provider = providers[platform];
		const session = readSession();
		if (!session) {
			window.alert(platform + " sign-in changed. Reload this page before signing out.");
			return;
		}
		const dialog = document.createElement("dialog");
		dialog.id = "oauth-sign-out";
		dialog.setAttribute("aria-labelledby", "oauth-sign-out-title");
		dialog.setAttribute("aria-describedby", "oauth-sign-out-detail");
		dialog.innerHTML = `
			<h2 id="oauth-sign-out-title"></h2>
			<p id="oauth-sign-out-detail" role="status"></p>
			<div>
				<button type="button" autofocus>Sign out here</button>
				<button type="button">Sign out and revoke access</button>
			</div>
			<a hidden target="_blank" rel="noopener noreferrer"></a>
			<button type="button" data-close>Cancel</button>`;
		const [local, remove, close] = dialog.querySelectorAll("button");
		const link = dialog.querySelector("a");
		const title = dialog.querySelector("h2");
		const detail = dialog.querySelector("p");
		title.textContent = "Sign out of " + platform + "?";
		if (clearSaved) {
			title.textContent = "Clear saved " + platform + " sign-in?";
			local.textContent = "Clear here";
			remove.textContent = "Clear and revoke access";
		}
		detail.textContent = provider.notice;
		link.href = provider.url;
		link.textContent = "Unlink the app in " + provider.settings;
		if (platform === "Kick" && !session.hosted) {
			detail.textContent = "Custom connections must be revoked on Kick.";
			remove.remove();
			link.hidden = false;
		}
		function dismiss() {
			if (dialog.close) dialog.close();
			dialog.remove();
		}
		close.onclick = dismiss;
		dialog.oncancel = dismiss;
		local.onclick = remove.onclick = async function () {
			if (local.parentNode.hidden) return;
			local.parentNode.hidden = true;
			close.textContent = "Done";
			close.focus();
			const current = readSession();
			if (!current || session.accessToken !== current.accessToken || session.refreshToken !== current.refreshToken ||
				session.clientId !== current.clientId || session.hosted !== current.hosted) {
				title.textContent = platform + " sign-in changed";
				detail.textContent = "Reload this page and check which account is signed in.";
				return;
			}
			if (this === local) {
				signOut(false);
				return dismiss();
			}
			const request = revoke(platform, session);
			signOut(true);
			title.textContent = clearSaved ? "Saved sign-in cleared" : "Signed out here";
			detail.textContent = "Requesting revocation...";
			// Lite supplies its own session and has no local message database.
			if (platform === "YouTube" && readSession === youtubeSession) {
				const historyHelp = document.createElement("p");
				historyHelp.textContent = 'Saved chat stays on this device. To clear it for all sources, choose "Switch to full mode" if shown, then go to Settings > Chat history & storage > local message database > Delete All History.';
				close.before(historyHelp);
			}
			const sent = await request;
			if (platform === "YouTube") {
				detail.textContent = sent ? "Request sent." : "Could not send the request.";
				link.textContent = sent ? "Check access in your Google Account" : "Remove access in your Google Account";
			} else {
				detail.textContent = sent ? "Access revoked for this login." : "Could not confirm revocation.";
			}
			link.hidden = false;
		};
		document.body.appendChild(dialog);
		if (dialog.showModal) dialog.showModal();
		else dialog.setAttribute("open", "");
	};
})();
