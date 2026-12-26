// The launcher loads the TV bundle only after validating the selected origin.
const launcher = (
  window as Window & {
    revanshTV?: { origin: string; connection: (online: boolean, code: string, pairingFailed?: boolean) => void };
  }
).revanshTV;
if (!launcher) throw new Error("Missing TV launcher");
export const serverOrigin = launcher.origin;
export const updateConnection = launcher.connection;
