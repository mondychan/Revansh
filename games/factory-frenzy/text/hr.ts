import type { Text } from "./en.ts";
export const hr: Text = {
  title: "Tvornički kaos",
  tagline: "Šalji dijelove dalje po traci. Svaka pogreška košta ekipu osigurač.",
  how: {
    goal: "Zajedno ispunite narudžbu prije nego što pregore svi osigurači.",
    play: "Tipkom A okreni veliku strelicu prema oznaci na paketu. Kvar prvo popravi tipkom B.",
    tip: "Dio putuje do sljedećeg stroja. Drugo točno razvrstavanje šalje ga kupcu.",
  },
  awards: { mechanic: "Majstor popravaka", perfect: "Savršena smjena", crew: "Čuvar trake" },
  outcomes: { blackout: "Nestalo je struje!", shipped: "Narudžba je spremna!", short: "Narudžba nije dovršena" },
  flip: "Okreni",
  fix: "Popravi",
  jam: "Kvar! Pritisni B",
  quota: "Poslano",
  fuses: "Osigurači",
  time: "Krugovi",
  packed: "Paket",
  raw: "Dio",
  next: "Dalje",
  ok: "Dobro",
  warning: "Okreni",
  route: (a: string, b: string) => `Skretnica ${a} · Paket ${b}`,
};
