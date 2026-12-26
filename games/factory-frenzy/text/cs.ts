import type { Text } from "./en.ts";
export const cs: Text = {
  title: "Tovární chaos",
  tagline: "Pošli díly dál po pásu. Každá chyba stojí tým pojistku.",
  how: {
    goal: "Splňte společnou objednávku, než dojdou pojistky.",
    play: "Tlačítkem A otoč velkou šipku podle zásilky. Poruchu nejdřív oprav tlačítkem B.",
    tip: "Díl putuje k dalšímu stroji. Po druhém správném roztřídění ho odešlete.",
  },
  awards: { mechanic: "Mistr oprav", perfect: "Bezchybná směna", crew: "Strážce pásu" },
  outcomes: { blackout: "Vypadl proud!", shipped: "Objednávka splněna!", short: "Objednávka zůstala nedokončená" },
  flip: "Otočit",
  fix: "Opravit",
  jam: "Porucha! Stiskni B",
  quota: "Odesláno",
  fuses: "Pojistky",
  time: "Cyklů",
  packed: "Balík",
  raw: "Díl",
  next: "Dál",
  ok: "Sedí",
  warning: "Otoč",
  route: (a: string, b: string) => `Výhybka ${a} · Zásilka ${b}`,
};
