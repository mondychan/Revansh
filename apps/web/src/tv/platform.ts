import { keepRoom, takeKeptRoom } from "./kept-room.ts";

// The packaged TV build supplies its own server and connection UI.
export const serverOrigin: string | undefined = undefined;
export function updateConnection(_online: boolean, _code: string) {}

await takeKeptRoom();
keepRoom();
