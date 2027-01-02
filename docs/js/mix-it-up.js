(function () {
	"use strict";

	var source = document.getElementById("source-id");
	var command = document.getElementById("command-id");
	var sourceBodies = document.querySelectorAll(".request code[id$=\"-body\"]");
	var commandUrl = document.getElementById("command-url");
	var commandHint = document.getElementById("command-hint");
	var commandBase = commandUrl.textContent.replace("COMMAND_ID", "");

	function readId(input) {
		return input.value.trim().replace(/^"(.+)"$/, "$1");
	}

	function updateSource() {
		var id = readId(source);
		var invalid = /[{}"\r\n]/.test(id);
		document.getElementById("source-hint").textContent = invalid
			? "Copy just the value after id, without the rest of the entry."
			: "The request bodies below fill in as you type.";
		source.setAttribute("aria-invalid", String(invalid));
		sourceBodies.forEach(function (code) {
			var request = JSON.parse(code.textContent);
			request.value.sourceId = invalid || !id ? "SOURCE_ID" : id;
			code.textContent = JSON.stringify(request);
		});
	}

	function updateCommand() {
		var id = readId(command);
		var valid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
		commandUrl.textContent = commandBase + (valid ? id : "COMMAND_ID");
		command.setAttribute("aria-invalid", String(!!id && !valid));
		commandHint.textContent = id && !valid
			? "Copy the full command ID, including all four hyphens."
			: "The download includes this command ID. The flow starts inactive.";
		return valid;
	}

	function downloadFlow() {
		if (!updateCommand()) {
			command.focus();
			commandHint.textContent = "Paste the command ID with all four hyphens before downloading.";
			return;
		}
		var flow = {
			name: "Mix It Up chime",
			active: false,
			nodes: [
				{ id: "match", type: "trigger", triggerType: "messageEquals", x: 74, y: 50, config: { text: "!chime" } },
				{
					id: "ring", type: "action", actionType: "webhook", x: 74, y: 226,
					config: { url: commandUrl.textContent, method: "POST", body: "{}", includeMessage: false, syncMode: true, blockOnFailure: false }
				}
			],
			connections: [{ from: "match", to: "ring" }]
		};
		var file = new Blob([JSON.stringify(flow, null, 2)], { type: "application/json" });
		var link = document.createElement("a");
		link.href = URL.createObjectURL(file);
		link.download = "mix-it-up-chime.json";
		link.click();
		setTimeout(function () { URL.revokeObjectURL(link.href); }, 30000);
	}

	function addCopyButton(code) {
		// Copy as Markdown should include the example, even after someone enters a private ID.
		if (code.id !== "endpoint") {
			var example = code.cloneNode(true);
			example.removeAttribute("id");
			example.hidden = true;
			code.parentNode.insertBefore(example, code);
			code.setAttribute("data-copy-markdown-ignore", "");
		}
		var button = document.createElement("button");
		button.type = "button";
		button.textContent = "Copy";
		button.setAttribute("aria-describedby", code.id);
		button.setAttribute("aria-live", "polite");
		button.addEventListener("click", async function () {
			if (code.id.endsWith("-body") && (!readId(source) || source.getAttribute("aria-invalid") === "true")) {
				source.focus();
				document.getElementById("source-hint").textContent = "Paste your source ID here first.";
				return;
			}
			if (code === commandUrl && !updateCommand()) {
				command.focus();
				commandHint.textContent = "Paste your command ID here first.";
				return;
			}
			try {
				await navigator.clipboard.writeText(code.textContent);
				button.textContent = "Copied";
			} catch (error) {
				var range = document.createRange();
				range.selectNodeContents(code);
				window.getSelection().removeAllRanges();
				window.getSelection().addRange(range);
				button.textContent = "Press Ctrl+C";
			}
			setTimeout(function () { button.textContent = "Copy"; }, 2200);
		});
		code.parentNode.appendChild(button);
	}

	source.addEventListener("input", updateSource);
	command.addEventListener("input", updateCommand);
	document.getElementById("download-flow").addEventListener("click", downloadFlow);
	document.querySelectorAll(".request code").forEach(addCopyButton);
	updateSource();
	updateCommand();
	document.getElementById("source-builder").hidden = false;
	document.getElementById("flow-builder").hidden = false;
})();
