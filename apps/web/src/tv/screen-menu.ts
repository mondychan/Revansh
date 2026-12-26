import { Remote, selectScreen } from "./remote.ts";
import type { Session } from "./session.ts";

const failures: Record<string, Record<string, string>> = {
  en: {
    capacity: "All shared rooms are busy. Join an existing room or try again later.",
    screens: "This room already has eight TVs.",
    expired: "This room closed because no players were connected. Create a new room to continue.",
    "no-room": "TV code not found. Check the code or create a new room.",
    "slow-down": "Too many attempts. Wait a minute before trying again.",
  },
  cs: {
    capacity: "Všechny společné místnosti jsou obsazené. Připoj se k existující místnosti nebo to zkus později.",
    screens: "V této místnosti už je osm televizí.",
    expired: "Místnost se zavřela, protože v ní nebyli žádní hráči. Založ novou.",
    "no-room": "Tento kód TV neplatí. Zkontroluj ho nebo založ novou místnost.",
    "slow-down": "Příliš mnoho pokusů. Zkus to znovu za minutu.",
  },
  hr: {
    capacity: "Sve su zajedničke sobe zauzete. Pridruži se postojećoj sobi ili pokušaj kasnije.",
    screens: "U ovoj sobi već je osam televizora.",
    expired: "Soba je zatvorena jer nema igrača. Otvori novu sobu.",
    "no-room": "Provjeri kôd TV-a ili otvori novu sobu.",
    "slow-down": "Previše pokušaja. Pokušaj ponovno za minutu.",
  },
};
const labels = {
  en: [
    "Screens",
    "Create shared room",
    "Join screen",
    "TV pairing code",
    "Single TV",
    "Close",
    "Cannot connect. Check the TV code or try again.",
    "Scan each TV’s QR code to group players in team games. Creating or joining leaves this room.",
    "Join",
    "Reconnecting…",
  ],
  cs: [
    "Obrazovky",
    "Založit společnou místnost",
    "Připojit TV",
    "Párovací kód TV",
    "Jedna TV",
    "Zavřít",
    "Připojení se nezdařilo. Zkontroluj kód TV nebo to zkus znovu.",
    "V týmových hrách určí tým QR kód na dané TV. Založením nebo připojením opustíš tuto místnost.",
    "Připojit",
    "Obnovuji spojení…",
  ],
  hr: [
    "Zasloni",
    "Otvori zajedničku sobu",
    "Poveži TV",
    "Kôd za povezivanje TV-a",
    "Jedan TV",
    "Zatvori",
    "Povezivanje nije uspjelo. Provjeri kôd TV-a i pokušaj ponovno.",
    "U timskim igrama QR kôd na TV-u određuje tim. Otvaranjem ili pridruživanjem napuštaš ovu sobu.",
    "Pridruži se",
    "Ponovno povezivanje…",
  ],
} as const;
export function screenMenu(
  s: Session,
  stage: HTMLElement,
  setup?: (toggle: HTMLButtonElement, dialog: HTMLElement) => (input: HTMLInputElement, join: HTMLElement) => void,
) {
  const remote = s instanceof Remote ? s : null;
  const toggle = document.createElement("button");
  toggle.className = "display-toggle";
  const dialog = document.createElement("section");
  dialog.className = "display-menu";
  dialog.hidden = true;
  dialog.setAttribute("role", "dialog");
  const panel = document.createElement("div");
  dialog.append(panel);
  stage.append(toggle, dialog);
  const configure = setup?.(toggle, dialog);
  const close = () => {
    if (remote?.failure) return selectScreen();
    dialog.hidden = true;
    toggle.focus();
  };
  const errorText = () => failures[s.lang]?.[remote?.failure ?? ""] ?? labels[s.lang][6];
  function open() {
    const t = labels[s.lang];
    dialog.hidden = false;
    panel.replaceChildren();
    function add(tag: string, text: string) {
      const el = document.createElement(tag);
      el.textContent = text;
      panel.append(el);
      return el;
    }
    function button(text: string, click: () => void) {
      const el = add("button", text);
      el.onclick = click;
      return el;
    }
    add("h1", remote?.pin ? `${t[3]} · ${remote.pin}` : t[0]);
    const notice = add("p", remote?.failure ? errorText() : t[7]);
    if (remote?.failure) {
      notice.setAttribute("role", "alert");
      notice.style.color = "#ffc83d";
    }
    const create = button(t[1], () => selectScreen({}));
    add("h2", t[2]);
    const input = document.createElement("input");
    input.inputMode = "numeric";
    input.type = "tel";
    input.maxLength = 8;
    input.placeholder = t[3];
    input.setAttribute("aria-label", t[3]);
    panel.append(input);
    function join() {
      if (!/^\d{8}$/.test(input.value)) {
        input.focus();
        input.classList.add("invalid");
        return;
      }
      selectScreen({ pin: input.value });
    }
    const submit = button(t[8], join);
    if (remote) button(t[4], () => selectScreen());
    if (!remote?.failure) button(t[5], close);
    input.oninput = () => input.classList.remove("invalid");
    configure?.(input, submit);
    create.focus();
  }
  toggle.onclick = open;
  document.addEventListener(
    "keydown",
    (event) => {
      const code = event.keyCode;
      if (document.querySelector("#shell:not([hidden])")) return;
      if (dialog.hidden) {
        if (
          (!toggle.hidden || remote?.pin) &&
          (code === 403 || event.key === "m" || (code === 13 && document.activeElement !== toggle))
        ) {
          event.preventDefault();
          open();
        }
        return;
      }
      event.stopImmediatePropagation();
      if (code === 27 || code === 461) {
        event.preventDefault();
        close();
        return;
      }
      const controls = Array.from(panel.querySelectorAll<HTMLElement>("button,input"));
      const index = controls.indexOf(document.activeElement as HTMLElement);
      if (
        code === 13 &&
        document.activeElement instanceof HTMLInputElement &&
        document.activeElement.value.length === 8
      ) {
        event.preventDefault();
        controls[index + 1]?.click();
        return;
      }
      if (
        code < 37 ||
        code > 40 ||
        (document.activeElement instanceof HTMLInputElement && (code === 37 || code === 39))
      )
        return;
      event.preventDefault();
      controls[(index + controls.length + (code < 39 ? -1 : 1)) % controls.length]?.focus();
    },
    true,
  );
  const update = () => {
    const t = labels[s.lang];
    toggle.hidden =
      s.phase !== "lobby" && s.phase !== "results" && !s.menuOpen && !remote?.failure && !(remote?.pin && !s.online);
    toggle.textContent = remote?.failure
      ? t[0]
      : remote?.pin && !s.online
        ? t[9]
        : remote?.pin
          ? `TV · ${remote.pin}`
          : `${t[0]} · OK`;
    if (remote?.failure) open();
  };
  update();
  return update;
}
