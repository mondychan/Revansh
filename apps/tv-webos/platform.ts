import { setupPairing } from "./pairing.ts";
import { TVPerformance, type TVSettings } from "./performance.ts";

// The launcher loads the TV bundle only after validating the selected origin.
const launcher = (
  window as Window & {
    revanshTV?: TVSettings & {
      origin: string;
      connection: (online: boolean, code: string, pairingFailed?: boolean) => void;
    };
  }
).revanshTV;
if (!launcher) throw new Error("Missing TV launcher");
export const tvPerformance = new TVPerformance(launcher);
export const pairing = setupPairing;
export const serverOrigin = launcher.origin;
export const updateConnection = launcher.connection;
