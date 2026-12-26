# Multi-screen rooms

On the first TV, open **Screens** in the lobby with OK, M or the red remote button. Choose **Create shared room** before inviting phones. This creates a new room. Starting from a classic room does not transfer its players.

On each other TV open **Screens**, enter the eight-digit TV code displayed on the first TV and choose **Join**. The TV code is available during play by pressing M or the red button. Up to eight screens can join. Use the same server and matching client versions on all TVs. For LG devices build the IPK from this branch using [the webOS instructions](../apps/tv-webos/README.md).

Players scan their own TV's QR code or use the four-letter phone code. Each TV has its own QR code. Mind Dial, Signal Words and Three Turns use one team per TV when two TVs are connected. Manual joins and bots fill the remaining slots. With more displays than teams, or if either team would have fewer than two players, the game draws its two required sides automatically from one shared pool. Other games ignore these groups. The host can still move players before the countdown. Each game retains its player count and scoring rules. A shared display takes no seat.

Keep the TV code private. Displays receive the complete simulation state, including hidden information needed by some games. Pair only trusted devices. Phone controllers only receive their individual layouts. A TV cannot send player commands on its display connection.

## Hosting

Run `pnpm build` then `pnpm start`, or build the Dockerfile. The server loads the simulation bundle once on the first multi-screen request. The standard single-TV mode keeps local simulation and direct phone input. Multi-screen mode uses the existing WebSocket endpoint for all input and display updates. No extra service or port is required. All devices in a room must reach the same server process. Use a nearby server for action games.

The server runs the existing Session and Match at 60 simulation steps per second. It serializes one update per room and shares it across displays. Joining and reconnecting trigger full snapshots. Ordered deltas carry subsequent changes and events. Quiz and talk games batch routine changes for about 65 ms. No clock synchronization or audio synchronization between physical displays is assumed. When the last phone leaves explicitly, the server closes the room immediately. A dropped connection gets up to 30 seconds to reconnect, unless a new room needs the slot. After the last TV disconnects the server keeps the room for 60 seconds. At capacity, it first reclaims rooms with no connected devices, then the oldest lobby with screens but no phones for at least two minutes. A lobby with screens and no phones closes after ten minutes even when capacity is available. Connected phones protect a room from eviction under load. A server restart ends multi-screen rooms. Room preferences and scores live in memory.

Use `MAX_MULTI_ROOMS` to limit simultaneous simulations (default 16, zero disables creation). The existing room and socket limits also apply. Size the limit for your hardware. Restart the dev server after changing simulation code.

## Verification

- `pnpm exec vitest run apps/server/src/displays.test.ts apps/server/src/simulation.test.ts` checks resource cleanup, pairing and replication across games.
- Run `pnpm dev` and then `node tools/multi-screen.mjs http://localhost:5173` with Playwright Chromium installed. To use the packaged client as the second screen, build it with `VITE_TEST_HOOKS=1` and set `WEBOS=1` for the test. Ship a fresh production build without test hooks.
- `node tools/measure-multi.mjs` measures CPU time and serialized payloads for four simulated controllers after a build. Process RSS includes the shared game library, Node and earlier test cases.
- `node tools/latency-multi.mjs http://localhost:5173` measures steering input to the slower of two receiving sockets in a two-player Bumper Arena match. It excludes screen rendering, controller sampling and TV processing.
