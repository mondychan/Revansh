import { createSimulation } from "../apps/server/dist/simulation.mjs";

const rss = () => process.memoryUsage().rss / 1048576;
console.log("Loaded process RSS MiB", rss().toFixed(1));
for (const game of process.argv.slice(2).length
  ? process.argv.slice(2)
  : ["bumper-arena", "kart-racer", "dark-rescue", "trivia-show", "mind-dial", "block-builders", "light-trails"]) {
  let phoneBytes = 0;
  const sim = createSimulation("12345678", false, (message) => {
    phoneBytes += Buffer.byteLength(JSON.stringify(message));
  });
  sim.receive({ t: "room", code: "BCDF", token: "test" });
  for (let seat = 0; seat < 4; seat++) sim.receive({ t: "seat", seat, name: `Seat ${seat}`, state: "on" });
  const step = () => sim.tick(1 / 60, true, false);
  const menu = (command, seat = 0) => sim.receive({ t: "from", seat, d: { k: "m", m: command } });
  step();
  menu({ do: "pick", game });
  menu({ do: "start" });
  for (let i = 0; i < 4; i++) menu({ do: "ready" }, i);
  for (let i = 0; i < 240; i++) step();
  if (!sim.playing) throw new Error(`${game} did not start`);
  phoneBytes = 0;
  let bytes = 0;
  const before = process.cpuUsage();
  const seconds = 15;
  for (let seq = 0; seq < 60 * seconds; seq++) {
    if (seq % 2 === 0)
      for (let seat = 0; seat < 4; seat++)
        sim.receive({
          t: "from",
          seat,
          d: { k: "i", v: [Math.cos(seq / 20 + seat), Math.sin(seq / 20 + seat), 0, 0, 0, seq] },
        });
    const frame = step();
    if (frame) bytes += Buffer.byteLength(JSON.stringify({ t: "display", data: frame }));
  }
  const cpu = process.cpuUsage(before);
  console.log(
    game,
    "CPU ms/s",
    ((cpu.user + cpu.system) / 1000 / seconds).toFixed(1),
    "TV kB/s",
    (bytes / seconds / 1000).toFixed(1),
    "4 phones kB/s",
    (phoneBytes / seconds / 1000).toFixed(1),
    "RSS MiB",
    rss().toFixed(1),
  );
}
