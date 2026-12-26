# Revansh for LG webOS TV

[Download the IPK](https://github.com/mondychan/Revansh/releases/tag/webos-v1.3.2-beta.6) for multi-screen support. The stable release is also in the [webOS TV catalog](https://github.com/mondychan/webos-tv-app-catalog). With LG Developer Mode and a paired TV you can also run `ares-install -d TV org.mondy.revansh_1.3.2_all.ipk`. Replace TV with your device name. No root required.

## Getting started

1. Open Revansh from the TV launcher. Select **Use revans.cocoit.cz**, or press Up and enter your own server. Choose **Connect**. Use HTTPS on public networks. A local address like `192.168.1.20:5173` defaults to HTTP. Use a server your phones can reach too.
2. Scan the lobby QR code on each phone. The setup menu stays in English. You can choose Czech, English or Croatian in Revansh.
3. Press **Back** for **Change server**, **Resume** or **Exit app**. Use arrows and OK or a pointer. Changing servers leaves the current room. **Cancel** returns to the game before you switch.

Press **Back → Quality** and use OK to cycle through **Auto** (default), **High**, **Balanced** and **Performance**. The TV saves the choice. Changes apply in the lobby or when the next game loads. Only High uses the 3D lobby on supported TVs. The other modes use a lighter animated lobby.

Auto starts at Balanced, adjusts 3D resolution during play and remembers a preset per game for the next launch. Sustained slow frames lower detail, while sustained smooth play can raise it. Fixed modes lock the resolution scale and detail settings. Performance also reduces motion. Text and controls keep their normal layout.

Press **Back → Show stats** for a local overlay with the active preset, resolution, frame rate, frame work, longest frame and player latency. **Hide stats** turns it off. This preference stays on the TV. In the lobby choose **Back → Screens** or press any arrow and OK to highlight the upper-right **Screens** button and open it directly. Choose **Create shared room** on the first TV. On another TV press Down and OK on **TV pairing code**. Use the arrows and OK on the keypad or enter the eight digits with the remote. Select **Join**. Back closes the keypad without losing the digits. Press Back again to return to the lobby.

The app saves the address locally once a room opens. Future launches go straight to the lobby. A failed connection offers **Retry** and **Change server**. Use a trusted server at the root of a domain or IP address, without credentials, paths or query strings.

## Compatibility

This is a packaged webOS web app. The TV runs the included client locally and connects to the selected Revansh server over WebSocket at `/ws`. The client uses its built-in soundtrack. For new games or protocol changes install a matching IPK. Use the [multi-screen server](../../docs/multi-screen.md) from the same branch for shared games. The stable catalog version 1.0.0 supports classic rooms only.

Recommended for webOS TV 23 or newer with WebGL 2. Versions 5, 6 and 22 are best effort. Older engines than Chromium 68 are unsupported. Hardware acceleration, available memory and TLS support vary by model. See [LG's engine table](https://webostv.developer.lge.com/develop/specifications/web-api-and-web-engine). Tested in desktop Chromium, including a run with selected newer APIs removed. Physical TV testing is pending.

## Build and test

From the repository root with Node 22.18+, pnpm and LG webOS CLI 3.2.6 using the TV profile, run

```sh
pnpm install --frozen-lockfile
node apps/tv-webos/build.mjs
pnpm exec playwright install chromium
node apps/tv-webos/smoke.mjs https://revans.cocoit.cz
node apps/tv-webos/pairing-smoke.mjs https://revans.cocoit.cz
ares-package --no-minify apps/tv-webos/dist/app -o apps/tv-webos/dist
ares-package -i apps/tv-webos/dist/org.mondy.revansh_1.3.2_all.ipk
```

The smoke test creates rooms and starts a match. Substitute your own compatible server URL to test locally. Set the environment variable `LEGACY=1` to exercise compatibility helpers. Screenshots go to `apps/tv-webos/dist`. The single Vite bundle is already minified and includes all TV views for local file loading. License notices ship in `licenses.txt`.
