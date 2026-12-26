# Connection and TV diagnostics

On webOS 1.2.0 open **Back → Show stats**. Select **Hide stats** to turn the panel off. It starts hidden and the choice stays on that TV. Multi-screen pairing is available under **Screens** in the lobby.

The panel shows frames per second, the fraction of wall time spent inside the frame callback, the longest frame interval in the current five-second window and each player's smoothed round-trip time. Frame work excludes asynchronous GPU work. A classic connection measures phone to TV, either directly over WebRTC or relayed over WebSocket. A multi-screen room measures phone to simulation server. Neither measurement includes the time it takes a display to show the result.

## Server

Set `DIAGNOSTICS_SOCKET` to an absolute, private Unix socket path in a writable directory to enable reporting. Leave it unset to disable the report. No public HTTP route is added. For a container named revansh-game, read the report as the application user with

```sh
docker exec revansh-game node -e 'require("node:net").connect(process.env.DIAGNOSTICS_SOCKET).pipe(process.stdout)'
```

Rows are grouped by UTC minute, process-local session number, game, phase, device and transport. Phone numbers are seat numbers starting at one. TV numbers identify connections within the session. Game and phase follow the host phone's screens. A sample may cross a phase boundary. A disconnect can also mean closing the app or reloading a page.

Phones report raw RTT samples through existing pings every two seconds. Jitter is the average absolute difference between consecutive samples on one path. A missing reply means the previous ping was unanswered at the next sample. The over120 field counts reports where smoothed latency exceeded 120 ms. Older TV clients still support phone measurements once the phone page is refreshed. FPS and frame work require an updated TV client. Hiding the panel does not disable server reporting.

Reports contain no names, IP addresses, pairing codes, room codes, phone tokens or game answers. They are held in memory for up to 24 hours or 16,384 rows, whichever comes first. Restarting clears the report.
