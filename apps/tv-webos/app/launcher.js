(() => {
  const get = (id) => document.getElementById(id);
  const shell = get("shell");
  const input = get("address");
  const key = "revansh.server";
  let mode,
    active,
    timer,
    ready = false;
  function parse(value) {
    const raw = (value || "").trim();
    if (!raw || /[\\?#@\s]/.test(raw)) return;
    const local = /^(localhost|\d+\.\d+\.\d+\.\d+|\[[\da-f:]+\]|[\w.-]+\.local)(:|\/|$)/i.test(raw);
    const url = /^https?:\/\//i.test(raw) ? raw : (local ? "http://" : "https://") + raw;
    if (!/^https?:\/\/[^/]+\/?$/i.test(url)) return;
    try {
      const parsed = new URL(url);
      if (parsed.hostname && parsed.port !== "0") return parsed.origin;
    } catch (_error) {
      return;
    }
  }
  let saved;
  try {
    saved = parse(localStorage.getItem(key));
  } catch (_error) {}
  function show(state, title, message, buttons) {
    mode = state;
    shell.hidden = false;
    shell.className = ready ? "overlay" : "";
    get("tip").hidden = true;
    get("heading").textContent = title;
    get("message").textContent = message;
    get("message").className = state === "failed" ? "error" : "";
    get("form").hidden = state !== "form";
    for (const button of shell.querySelectorAll("button")) button.hidden = !buttons.includes(button.id);
    get(buttons[0]).focus();
  }
  function edit() {
    input.value = active || saved || "";
    show("form", "Connect to a server", "Enter your Revansh server address.", [
      "connect",
      "example",
      ...(ready ? ["cancel"] : []),
      "exit",
    ]);
  }
  const modes = ["auto", "high", "balanced", "performance"];
  let quality = "auto";
  try {
    const stored = localStorage.getItem("revansh.quality");
    if (modes.includes(stored)) quality = stored;
  } catch (_error) {}
  function label() {
    get("quality").textContent = `Quality · ${quality[0].toUpperCase()}${quality.slice(1)}`;
  }
  label();
  get("quality").onclick = () => {
    quality = modes[(modes.indexOf(quality) + 1) % modes.length];
    label();
    try {
      localStorage.setItem("revansh.quality", quality);
    } catch (_error) {}
    window.revanshTV.quality = quality;
    if (window.revanshTV.applyQuality) window.revanshTV.applyQuality();
    get("message").textContent = "Quality changes take effect in the lobby or at the next game.";
  };
  function stats(enabled) {
    get("tvStats").hidden = !enabled;
    get("statsToggle").textContent = enabled ? "Hide stats" : "Show stats";
  }
  try {
    stats(localStorage.getItem("revansh.stats") === "1");
  } catch (_error) {}
  get("statsToggle").onclick = () => {
    const enabled = get("tvStats").hidden;
    stats(enabled);
    try {
      localStorage.setItem("revansh.stats", enabled ? "1" : "0");
    } catch (_error) {}
    resume();
  };
  const screenButton = () => document.querySelector(".display-toggle:not([hidden])");
  get("pairScreens").onclick = () => {
    const button = screenButton();
    if (!button) return menu();
    resume();
    button.click();
  };
  function menu() {
    show("menu", "Settings", active, [
      "resume",
      ...(screenButton() ? ["pairScreens"] : []),
      "edit",
      "quality",
      "statsToggle",
      "exit",
    ]);
  }
  function resume() {
    shell.hidden = true;
    mode = "game";
  }
  function fail(message) {
    clearTimeout(timer);
    show("failed", "Connection failed", message, ["retry", "edit", "exit"]);
  }
  function watch() {
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (mode === "waiting" || mode === "game")
        fail(`No room received from ${active}. Check the address and your network.`);
    }, 15000);
  }
  function connection(online, code, pairingFailed) {
    if (pairingFailed) {
      clearTimeout(timer);
      resume();
      return;
    }
    if (!online || !code) {
      if (ready) {
        ready = false;
        watch();
      }
      return;
    }
    if (ready) return;
    ready = true;
    clearTimeout(timer);
    try {
      localStorage.setItem(key, active);
      saved = active;
    } catch (_error) {
      get("tip").textContent = "Could not save this address. Press Back for settings.";
    }
    if (mode !== "waiting" && mode !== "failed" && mode !== "game") return;
    resume();
    get("tip").hidden = false;
    setTimeout(() => {
      get("tip").hidden = true;
    }, 5500);
  }
  function start(origin) {
    if (!origin) {
      get("message").textContent = "Enter a host or an HTTP or HTTPS address without a path.";
      get("message").className = "error";
      input.focus();
      return;
    }
    if (ready && active === origin) return resume();
    if (active) {
      sessionStorage.setItem("revansh.next", origin);
      location.reload();
      return;
    }
    if (sessionStorage.getItem("revansh.current") !== origin) {
      for (const item of ["gamerr:room", "gamerr:room-lang", "gamerr:evening"]) sessionStorage.removeItem(item);
      sessionStorage.removeItem("revansh.display");
      sessionStorage.setItem("revansh.current", origin);
    }
    active = origin;
    show("waiting", "Connecting…", origin, ["edit", "exit"]);
    window.revanshTV = { origin, connection, quality, preset: "balanced", fixed: false };
    watch();
    const script = document.createElement("script");
    script.src = "game.js";
    script.onerror = () => fail("Could not load the game. Check your installation.");
    document.body.appendChild(script);
  }
  function exit() {
    if (window.webOS && typeof window.webOS.platformBack === "function") window.webOS.platformBack();
    else window.close();
  }
  get("connect").onclick = () => start(parse(input.value));
  get("example").onclick = () => start("https://revans.cocoit.cz");
  get("retry").onclick = () => start(active);
  get("edit").onclick = edit;
  get("cancel").onclick = get("resume").onclick = resume;
  get("exit").onclick = exit;
  document.addEventListener(
    "keydown",
    (event) => {
      if (shell.hidden && document.querySelector(".display-menu:not([hidden])")) return;
      const code = event.keyCode;
      if (code === 461 || code === 27) {
        event.preventDefault();
        event.stopImmediatePropagation();
        if (shell.hidden) menu();
        else if (document.activeElement === input) get("connect").focus();
        else if (ready) resume();
        else if (mode === "waiting") edit();
        else exit();
        return;
      }
      if (shell.hidden) return;
      event.stopImmediatePropagation();
      const current = document.activeElement;
      if (code === 13 && current === input) {
        event.preventDefault();
        start(parse(input.value));
      }
      if (code < 37 || code > 40 || (current === input && (code === 37 || code === 39))) return;
      event.preventDefault();
      const controls = Array.from(shell.querySelectorAll("input,button")).filter((el) => el.offsetWidth);
      const index = controls.indexOf(current) + (code < 39 ? -1 : 1);
      controls[(index + controls.length) % controls.length].focus();
    },
    true,
  );
  const next = parse(sessionStorage.getItem("revansh.next"));
  sessionStorage.removeItem("revansh.next");
  if (next || saved) start(next || saved);
  else edit();
})();
