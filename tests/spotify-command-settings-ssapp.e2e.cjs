#!/usr/bin/env node

"use strict";

// Spotify command names, switches and roles must survive an app restart, and
// touching one row must never save defaults over the others.

const assert = require("assert");
const fs = require("fs");
const http = require("http");
const net = require("net");
const os = require("os");
const path = require("path");
const { _electron } = require("playwright");

const repoRoot = process.env.SSAPP_REPO || path.resolve(__dirname, "..", "..", "ssapp");
const electronPath = require(path.join(repoRoot, "node_modules", "electron"));
const socialStreamRoot = path.resolve(__dirname, "..");
const profileDir = fs.mkdtempSync(path.join(os.tmpdir(), "ssapp-spotify-commands-"));
const token = `spotify-commands-${Date.now()}-${Math.random().toString(36).slice(2)}`;

function getFreePort() {
	return new Promise((resolve, reject) => {
		const server = net.createServer();
		server.once("error", reject);
		server.listen(0, "127.0.0.1", () => {
			const port = server.address().port;
			server.close(() => resolve(port));
		});
	});
}

function requestJson(port, pathname, body) {
	return new Promise((resolve, reject) => {
		const payload = body === undefined ? null : JSON.stringify(body);
		const request = http.request(
			{
				host: "127.0.0.1",
				port,
				path: `${pathname}${pathname.includes("?") ? "&" : "?"}token=${encodeURIComponent(token)}`,
				method: payload === null ? "GET" : "POST",
				headers: payload === null ? {} : { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(payload) }
			},
			response => {
				let text = "";
				response.setEncoding("utf8");
				response.on("data", chunk => {
					text += chunk;
				});
				response.on("end", () => {
					try {
						const parsed = text ? JSON.parse(text) : {};
						if (response.statusCode >= 200 && response.statusCode < 300) resolve(parsed);
						else reject(new Error(`HTTP ${response.statusCode}: ${text}`));
					} catch (error) {
						reject(error);
					}
				});
			}
		);
		request.on("error", reject);
		request.setTimeout(90000, () => request.destroy(new Error("SSApp control request timed out")));
		if (payload !== null) request.write(payload);
		request.end();
	});
}

async function waitForControl(port, child, timeoutMs = 60000) {
	const started = Date.now();
	while (Date.now() - started < timeoutMs) {
		if (child.exitCode !== null) throw new Error(`SSApp exited early with code ${child.exitCode}.`);
		try {
			const ping = await requestJson(port, "/ping");
			if (ping && ping.ok) return;
		} catch (_) {}
		await new Promise(resolve => setTimeout(resolve, 250));
	}
	throw new Error("Timed out waiting for SSApp remote control.");
}

async function stopApp(child) {
	if (!child || child.exitCode !== null) return;
	child.kill();
	await Promise.race([new Promise(resolve => child.once("exit", resolve)), new Promise(resolve => setTimeout(resolve, 5000))]);
}

// Runs inside the app's main window: frame1 is the settings menu, frame2 the background page.
const HELPERS = `
 await ensurePopupPanelLoaded();
 const frame=document.getElementById('frame1');
 for(let i=0;i<150;i++){if(frame.contentDocument?.getElementById('docklink')?.href)break;await new Promise(r=>setTimeout(r,200));}
 await new Promise(r=>setTimeout(r,1500));
 const d=frame.contentDocument,w=frame.contentWindow;
 const background=document.getElementById('frame2').contentWindow;
 const pause=ms=>new Promise(r=>setTimeout(r,ms));
 const row=name=>d.querySelector('.spotify-command-row[data-command="'+name+'"]');
 const trigger=name=>row(name).querySelector('.spotify-cmd-trigger');
 const enabled=name=>row(name).querySelector('.spotify-cmd-enabled');
 const role=(name,value)=>row(name).querySelector('.spotify-cmd-roles input[value="'+value+'"]');
 const rename=(name,value)=>{const input=trigger(name);input.focus();input.value=value;input.dispatchEvent(new w.FocusEvent('blur'));};
 const stored=()=>{const s=background.eval('settings');return JSON.parse(JSON.stringify({triggers:(s.spotifyCommandTriggers||{}).object||null,disabled:(s.spotifyDisabledCommands||{}).object||null,roles:(s.spotifyCommandPermissions||{}).object||null}));};
 const shown=()=>({queue:trigger('!queue').value,play:trigger('!play').value,song:trigger('!song').value,srEnabled:enabled('!sr').checked,queueEnabled:enabled('!queue').checked,skipVip:role('!skip','vip').checked,skipMod:role('!skip','mod').checked,queueAnyone:role('!queue','anyone').checked});
`;

async function run() {
	const port = await getFreePort();
	const localPort = await getFreePort();
	let electronApp;
	const launch = async () => {
		electronApp = await _electron.launch({ executablePath: electronPath, args: [".", "--multiinstance", "--preferlocalassets", `--filesource=${socialStreamRoot}`, "--remote-control", `--ssapp-local-server-port=${localPort}`], cwd: repoRoot, env: { ...process.env, SSAPP_USER_DATA_DIR: profileDir, SSAPP_REMOTE_CONTROL: "1", SSAPP_REMOTE_CONTROL_PORT: String(port), SSAPP_REMOTE_CONTROL_TOKEN: token, SSAPP_DIAGNOSTICS_SAFE_GPU: "1", SSAPP_DEBUG_LOGS: "0" }, timeout: 60000 });
		return electronApp.process();
	};
	const exec = async body => {
		let mainWindow;
		for (let i = 0; i < 100; i++) {
			mainWindow = ((await requestJson(port, "/windows")).windows || []).find(w => String(w.url).includes("index.html"));
			if (mainWindow) break;
			await new Promise(r => setTimeout(r, 200));
		}
		assert.ok(mainWindow, "SSApp main window is open");
		const response = await requestJson(port, "/exec", { windowId: mainWindow.id, code: `(async()=>{${HELPERS}${body}})()` });
		assert.ok(response.ok, JSON.stringify(response));
		return response.result;
	};

	let child = await launch();
	try {
		await waitForControl(port, child);
		const first = await exec(`
 const before=shown();
 rename('!queue','!play');
 rename('!song','!song, !cancion');
 enabled('!sr').click();
 role('!skip','vip').click();
 await pause(600);
 return {before,after:shown(),stored:stored()};`);
		assert.deepStrictEqual(first.before, { queue: "!queue", play: "!play", song: "!song", srEnabled: true, queueEnabled: true, skipVip: false, skipMod: true, queueAnyone: true }, "A fresh profile shows the default commands");
		assert.deepStrictEqual(first.stored.triggers, { "!queue": "!play", "!song": "!song, !cancion" }, "Renamed commands reach the background");
		assert.deepStrictEqual(first.stored.disabled, ["!sr"], "A switched-off command reaches the background");
		assert.deepStrictEqual(first.stored.roles["!skip"], ["vip", "mod"], "A role change reaches the background");
		console.log("Spotify command changes saved");

		await electronApp.close();
		child = await launch();
		await waitForControl(port, child);
		const second = await exec(`
 const restarted=shown();
 const storedAtStart=stored();
 // Touching one unrelated row re-saves the whole section.
 role('!volume','vip').click();
 await pause(600);
 const afterTouch=stored();
 // A settings update from the app must not overwrite a name that is still being typed.
 const input=trigger('!revoke');
 input.focus();
 input.value='!und';
 d.querySelector('input[data-setting="bttv"]').click();
 await pause(1200);
 const typing=input.value;
 input.value='!undo';
 input.dispatchEvent(new w.FocusEvent('blur'));
 await pause(600);
 // The background resolves chat commands with the same class the live handler uses.
 const reader=new (background.eval('SpotifyIntegration'))();
 reader.settings=background.eval('settings');
 const resolve=text=>(reader.resolveCommand(text)||{}).canonical||null;
 return {restarted,storedAtStart,afterTouch,typing,afterTyping:stored(),shownAfter:shown(),resolved:{play:resolve('!play'),resume:resolve('!resume'),cancion:resolve('!cancion'),undo:resolve('!undo')}};`);
		assert.deepStrictEqual(second.storedAtStart.triggers, { "!queue": "!play", "!song": "!song, !cancion" }, "Renamed commands are still stored after a restart");
		assert.deepStrictEqual(second.restarted, { queue: "!play", play: "!play", song: "!song, !cancion", srEnabled: false, queueEnabled: true, skipVip: true, skipMod: true, queueAnyone: true }, "The settings menu shows the saved commands after a restart");
		assert.deepStrictEqual(second.afterTouch.triggers, { "!queue": "!play", "!song": "!song, !cancion" }, "Changing another row keeps the renamed commands");
		assert.deepStrictEqual(second.afterTouch.disabled, ["!sr"], "Changing another row keeps the switched-off command");
		assert.deepStrictEqual(second.afterTouch.roles["!skip"], ["vip", "mod"], "Changing another row keeps the role change");
		assert.deepStrictEqual(second.afterTouch.roles["!volume"], ["vip", "mod"], "The new role change is saved");
		assert.strictEqual(second.typing, "!und", "A settings update leaves a half-typed command alone");
		assert.deepStrictEqual(second.afterTyping.triggers, { "!queue": "!play", "!song": "!song, !cancion", "!revoke": "!undo" }, "A third rename is saved beside the others");
		assert.strictEqual(second.shownAfter.queue, "!play", "The renamed queue command is still shown");
		assert.deepStrictEqual(second.resolved, { play: "!queue", resume: "!play", cancion: "!song", undo: "!revoke" }, "Chat commands follow the saved names");
		console.log("Spotify command names survive a restart and later edits");

		await electronApp.close();
		child = await launch();
		await waitForControl(port, child);
		const third = await exec(`
 const restarted=shown();
 // Clearing a name puts the built-in one back.
 rename('!queue','');
 await pause(600);
 return {restarted,revoke:trigger('!revoke').value,volumeVip:role('!volume','vip').checked,cleared:trigger('!queue').value,stored:stored()};`);
		assert.strictEqual(third.restarted.queue, "!play", "The rename survives a second restart");
		assert.strictEqual(third.revoke, "!undo", "The later rename survives a restart");
		assert.strictEqual(third.volumeVip, true, "The later role change survives a restart");
		assert.strictEqual(third.cleared, "!queue", "An emptied name falls back to the built-in command");
		assert.deepStrictEqual(third.stored.triggers, { "!song": "!song, !cancion", "!revoke": "!undo" }, "Only the remaining renames stay stored");
		console.log("Spotify command settings SSApp checks passed");
	} finally {
		await electronApp.close().catch(() => stopApp(child));
		try {
			fs.rmSync(profileDir, { recursive: true, force: true });
		} catch (_) {}
	}
}

run().catch(error => {
	console.error(error);
	process.exitCode = 1;
});
