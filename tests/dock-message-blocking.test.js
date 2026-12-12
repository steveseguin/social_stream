const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const repoRoot = path.resolve(__dirname, "..");
const dock = fs.readFileSync(path.join(repoRoot, "dock.html"), "utf8");
const popup = fs.readFileSync(path.join(repoRoot, "popup.html"), "utf8");
const popupScript = fs.readFileSync(path.join(repoRoot, "popup.js"), "utf8");

function extractFunction(source, name) {
	const start = source.indexOf(`function ${name}(`);
	assert.ok(start >= 0, `${name} was not found`);
	const bodyStart = source.indexOf("{", start);
	let depth = 0;
	for (let index = bodyStart; index < source.length; index += 1) {
		if (source[index] === "{") depth += 1;
		if (source[index] === "}") {
			depth -= 1;
			if (depth === 0) return source.slice(start, index + 1);
		}
	}
	throw new Error(`${name} did not have a complete body`);
}

const matcherSource = [
	extractFunction(dock, "stripHtmlFunction"),
	extractFunction(dock, "isExactBlockedMessage"),
	"return isExactBlockedMessage;"
].join("\n");

const fakeDocument = {
	createElement: function () {
		let html = "";
		return {
			set innerHTML(value) { html = String(value || ""); },
			content: {
				get textContent() { return html.replace(/<[^>]*>/g, ""); }
			}
		};
	}
};

const isExactBlockedMessage = Function("document", matcherSource)(fakeDocument);
const blocked = ["t", "tt"];

assert.equal(isExactBlockedMessage({ chatmessage: "t" }, blocked), true);
assert.equal(isExactBlockedMessage({ chatmessage: " TT " }, blocked), true);
assert.equal(isExactBlockedMessage({ chatmessage: "<b>T</b>" }, blocked), true);
assert.equal(isExactBlockedMessage({ chatmessage: "<b>T</b>", textonly: true }, blocked), false);
assert.equal(isExactBlockedMessage({ chatmessage: "test" }, blocked), false);
assert.equal(isExactBlockedMessage({ chatmessage: "hello", chatname: "tt" }, blocked), false);
assert.equal(isExactBlockedMessage({ chatmessage: "", hasDonation: "$5" }, blocked), false);

assert.match(popup, /data-param1="exactblockedmessages"/);
assert.match(popup, />\s*🚫 Contains text or name\s*</);
assert.match(popup, />\s*🚫 Exact message\s*</);
assert.match(popupScript, /commaTagInputs[^;]+exactblockedmessages/);

console.log("dock message blocking tests passed");
