import { keepRoom, takeKeptRoom } from "./kept-room.ts";

// The packaged TV build supplies its own server and connection UI.
export const tvPerformance: import("../../../tv-webos/performance.ts").TVPerformance | undefined = undefined;
export const pairing = undefined;
export const serverOrigin: string | undefined = undefined;
export function updateConnection(_online: boolean, _code: string, _pairingFailed?: boolean) {}

if (!sessionStorage.getItem("revansh.display")) {
  await takeKeptRoom();
  keepRoom();
}
