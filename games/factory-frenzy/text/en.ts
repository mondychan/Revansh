export const en = {
  title: "Factory Frenzy",
  tagline: "Pass parts along the belt. One blown fuse hurts the whole crew.",
  how: {
    goal: "Meet the shipping quota together without blowing all the fuses.",
    play: "Tap A to match the large arrow to the parcel. Repair jams with B first.",
    tip: "Raw parts go to the next station. Sort them again to ship them.",
  },
  awards: { mechanic: "Chief mechanic", perfect: "Perfect shift", crew: "Belt keeper" },
  outcomes: { blackout: "Factory blackout!", shipped: "Order complete!", short: "Order unfinished" },
  flip: "Flip",
  fix: "Repair",
  jam: "Jammed! Press B",
  quota: "Shipped",
  fuses: "Fuses",
  time: "Cycles",
  packed: "Box",
  raw: "Part",
  next: "Next",
  ok: "Ready",
  warning: "Change",
  route: (a: string, b: string) => `Switch ${a} · Parcel ${b}`,
};
export type Text = typeof en;
