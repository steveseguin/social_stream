// One settings field per overlay, shared by the popup and gallery.
function setupNameColorPicker(panel, field, save) {
    "use strict";
    var sources = window.SSNSourceIcons;
    var modes = { "": "Use default", fixed: "One color", all: "Random for all", missing: "Fill missing" };
    var controls, platform, mode, color, rules;

    function select(title) {
        var label = document.createElement("label");
        label.textContent = title;
        var input = document.createElement("select");
        label.appendChild(input);
        controls.appendChild(label);
        return input;
    }

    function showPlatform() {
        var value = rules[platform.value] || "";
        var fixed = value && value !== "all" && value !== "missing";
        mode.value = fixed ? "fixed" : value;
        color.hidden = !fixed;
        color.value = fixed ? "#" + value : "#38bdf8";
        color.setAttribute("aria-label", sources.platformLabel(platform.value) + " name color");
    }

    function listPlatforms() {
        var selected = Object.keys(rules);
        var current = platform.value || selected[0];
        platform.textContent = "";
        var custom = platform, others = platform;
        if (selected.length) {
            custom = document.createElement("optgroup");
            custom.label = "Customized";
            others = document.createElement("optgroup");
            others.label = "Other platforms";
            platform.append(custom, others);
        }
        sources.platformKeys(selected).forEach(function (key) {
            var group = rules[key] ? custom : others;
            group.appendChild(new Option(sources.platformLabel(key), key));
        });
        if (current) platform.value = current;
        if (!platform.value) platform.selectedIndex = 0;
    }

    function edit(event) {
        var key = platform.value;
        color.hidden = mode.value !== "fixed";
        if (mode.value) rules[key] = color.hidden ? mode.value : color.value.slice(1);
        else delete rules[key];
        if (event.target === mode) listPlatforms();
        field.value = Object.keys(rules).map(function (id) { return id + ":" + rules[id]; }).join(",");
        save(field);
    }

    function render() {
        if (!panel.open) return;
        if (!controls) {
            controls = document.createElement("div");
            controls.className = "name-color-controls";
            panel.appendChild(controls);
            platform = select("Platform");
            mode = select("Name colors");
            Object.keys(modes).forEach(function (value) { mode.add(new Option(modes[value], value)); });
            mode.title = "Fill missing keeps supplied colors and generates the rest. Use default removes this platform's override.";
            color = document.createElement("input");
            color.type = "color";
            color.className = "colorPicker";
            controls.appendChild(color);
            platform.onchange = showPlatform;
            mode.onchange = color.onchange = edit;
        }
        rules = SSNNameColors.read(field.value);
        listPlatforms();
        showPlatform();
    }
    panel.addEventListener("toggle", render);
    field.addEventListener("namecolors-loaded", render);
    render();
}
