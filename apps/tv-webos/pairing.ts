// Registered after the launcher and before the shared screen-menu handler.
export function setupPairing(toggle: HTMLButtonElement, dialog: HTMLElement) {
  let keypad: HTMLElement | undefined;
  let input: HTMLInputElement;
  let join: HTMLElement;
  function dismiss() {
    keypad?.remove();
    keypad = undefined;
    dialog.classList.remove("typing-pin");
    input.focus();
  }
  function type(key: string) {
    if (key === "OK") {
      dismiss();
      if (input.value.length === 8) join.focus();
      return;
    }
    if (key === "⌫") input.value = input.value.slice(0, -1);
    else if (input.value.length < 8) input.value += key;
    input.classList.remove("invalid");
    if (keypad) {
      keypad.querySelector("output")!.textContent = input.value.padEnd(8, "–");
      if (input.value.length === 8 && key !== "⌫") {
        dismiss();
        join.focus();
      }
    }
  }
  function show() {
    if (keypad) return;
    keypad = document.createElement("div");
    keypad.className = "tv-keypad";
    const display = document.createElement("output");
    display.textContent = input.value.padEnd(8, "–");
    keypad.append(display);
    for (const key of ["1", "2", "3", "4", "5", "6", "7", "8", "9", "⌫", "0", "OK"]) {
      const button = document.createElement("button");
      button.textContent = key;
      button.onclick = () => type(key);
      keypad.append(button);
    }
    dialog.classList.add("typing-pin");
    dialog.append(keypad);
    keypad.querySelector("button")?.focus();
  }
  document.addEventListener(
    "keydown",
    (event) => {
      if (document.querySelector("#shell:not([hidden])")) return;
      const code = event.keyCode;
      const arrow = code >= 37 && code <= 40;
      const ok = code === 13;
      const back = code === 27 || code === 461;
      const consume = () => {
        event.preventDefault();
        event.stopImmediatePropagation();
      };
      if (dialog.hidden) {
        if (toggle.hidden || (!arrow && !ok)) return;
        consume();
        toggle.focus();
        if (ok && !event.repeat) toggle.click();
        return;
      }
      if (ok && event.repeat) return consume();
      if (keypad || document.activeElement === input) {
        const digit = code >= 96 && code <= 105 ? code - 96 : code - 48;
        if ((digit >= 0 && digit <= 9) || code === 8) {
          consume();
          if (!event.repeat || code === 8) type(code === 8 ? "⌫" : String(digit));
          if (!keypad && input.value.length === 8) join.focus();
          return;
        }
      }
      if (!keypad) {
        if (document.activeElement === input && (ok || code === 37 || code === 39)) {
          consume();
          if (ok) show();
          else if (code === 39) join.focus();
          else dialog.querySelector("button")?.focus();
        } else if (
          ok &&
          document.activeElement instanceof HTMLButtonElement &&
          dialog.contains(document.activeElement)
        ) {
          consume();
          document.activeElement.click();
        }
        return;
      }
      consume();
      if (back) return dismiss();
      const keys = Array.from(keypad.querySelectorAll("button"));
      const index = keys.indexOf(document.activeElement as HTMLButtonElement);
      if (index < 0) return keys[0]?.focus();
      if (ok) return keys[index]?.click();
      if (!arrow) return;
      const x = index % 3;
      const y = Math.floor(index / 3);
      const column = (x + (code === 37 ? -1 : code === 39 ? 1 : 0) + 3) % 3;
      const row = (y + (code === 38 ? -1 : code === 40 ? 1 : 0) + 4) % 4;
      keys[row * 3 + column]?.focus();
    },
    true,
  );
  return (field: HTMLInputElement, submit: HTMLElement) => {
    keypad?.remove();
    keypad = undefined;
    dialog.classList.remove("typing-pin");
    input = field;
    join = submit;
    input.readOnly = true;
    input.onclick = show;
  };
}
