const assert = require("assert");
const SpotifyIntegration = require("../spotify.js");

// A reader with the playback calls replaced, so only command routing is exercised.
function reader(settings) {
  const spotify = new SpotifyIntegration();
  spotify.settings = settings || {};
  spotify.calls = [];
  ["skip", "previous", "pause", "resume"].forEach(name => {
    spotify[name] = async () => {
      spotify.calls.push([name]);
      return { message: name };
    };
  });
  spotify.setVolume = async value => {
    spotify.calls.push(["volume", value]);
    return { message: "volume" };
  };
  spotify.addToQueue = async query => {
    spotify.calls.push(["queue", query]);
    return { message: "queued " + query };
  };
  return spotify;
}

const stored = value => ({ json: JSON.stringify(value), object: value });
const viewer = { chatname: "Viewer", type: "tiktok" };
const mod = { chatname: "Mod", type: "tiktok", mod: true };
const canonical = (spotify, word) => (spotify.resolveCommand(word) || {}).canonical || null;

async function main() {
  // Built-in names and their old aliases.
  let spotify = reader();
  assert.strictEqual(canonical(spotify, "!play"), "!play");
  assert.strictEqual(canonical(spotify, "!QUEUE"), "!queue");
  assert.strictEqual(canonical(spotify, "!resume"), "!play");
  assert.strictEqual(canonical(spotify, "!request"), "!queue");
  assert.strictEqual(canonical(spotify, "!hello"), null);
  assert.strictEqual(await spotify.handleCommand("!play", viewer), null, "viewers cannot resume playback by default");
  assert.strictEqual(await spotify.handleCommand("!play", mod), "resume");
  assert.strictEqual(await spotify.handleCommand("!resume", mod), "resume");
  assert.strictEqual(await spotify.handleCommand("!queue some song", viewer), "queued some song");
  assert.strictEqual(await spotify.handleCommand("!request some song", viewer), "queued some song");
  assert.strictEqual(await spotify.handleCommand("!queue", viewer), "Usage: !queue <song name or artist>");
  assert.strictEqual(await spotify.handleCommand("!next", mod), "skip");
  assert.strictEqual(await spotify.handleCommand("!vol 40", mod), "volume");
  assert.deepStrictEqual(spotify.calls, [["resume"], ["resume"], ["queue", "some song"], ["queue", "some song"], ["skip"], ["volume", "40"]]);

  // The queue command renamed to another command's built-in name takes that name over.
  spotify = reader({ spotifyCommandTriggers: stored({ "!queue": "!play" }) });
  assert.strictEqual(canonical(spotify, "!play"), "!queue");
  assert.strictEqual(canonical(spotify, "!resume"), "!play", "playback can still be resumed");
  assert.strictEqual(await spotify.handleCommand("!play Never Gonna Give You Up", viewer), "queued never gonna give you up");
  assert.strictEqual(await spotify.handleCommand("!play", viewer), "Usage: !play <song name or artist>");
  assert.strictEqual(await spotify.handleCommand("!resume", mod), "resume");
  assert.deepStrictEqual(spotify.calls, [["queue", "never gonna give you up"], ["resume"]]);

  // Settings restored from an older backup hold the plain object.
  spotify = reader({ spotifyCommandTriggers: { "!queue": "!play" } });
  assert.strictEqual(canonical(spotify, "!play"), "!queue");

  // An added alias keeps the built-in name working too.
  spotify = reader({ spotifyCommandTriggers: stored({ "!queue": "!queue, !Play" }) });
  assert.strictEqual(await spotify.handleCommand("!play one", viewer), "queued one");
  assert.strictEqual(await spotify.handleCommand("!queue two", viewer), "queued two");
  assert.deepStrictEqual(spotify.calls, [["queue", "one"], ["queue", "two"]]);

  // A name that used to be an alias of another command follows the row it was typed into.
  spotify = reader({ spotifyCommandTriggers: stored({ "!queue": "!next", "!revoke": "!stop" }) });
  assert.strictEqual(await spotify.handleCommand("!next a song", viewer), "queued a song");
  assert.strictEqual(await spotify.handleCommand("!stop", mod), "Queue revoke is disabled. Enable managed queue in Spotify settings to use !revoke.");
  assert.deepStrictEqual(spotify.calls, [["queue", "a song"]]);

  // Switching the renamed command off silences its name; it does not fall through to the built-in one.
  spotify = reader({ spotifyCommandTriggers: stored({ "!queue": "!play" }), spotifyDisabledCommands: stored(["!queue"]) });
  assert.strictEqual(await spotify.handleCommand("!play a song", mod), null);
  assert.deepStrictEqual(spotify.calls, []);

  // Role changes follow the command, not the word typed.
  spotify = reader({ spotifyCommandTriggers: stored({ "!queue": "!play" }), spotifyCommandPermissions: stored({ "!queue": ["subscriber"], "!play": ["mod"] }) });
  assert.strictEqual(await spotify.handleCommand("!play a song", viewer), null);
  assert.strictEqual(await spotify.handleCommand("!play a song", { chatname: "Sub", type: "tiktok", subscriber: true }), "queued a song");

  console.log("Spotify command tests passed");
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
