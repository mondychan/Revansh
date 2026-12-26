import { clay, tint } from "@gamerr/kit/clay";
import type { Poster } from "@gamerr/kit/stage";
import { SphereGeometry, TorusGeometry } from "three";
export const poster: Poster = () =>
  [-1, 0, 1].map((n) => {
    const shell = clay(
      tint(new TorusGeometry(0.77, 0.23, 12, 32), n ? "#39bbdc" : "#ff7240", 0, 1, 0),
      tint(new SphereGeometry(0.54, 24, 16), "#fab9ff", 0, 1, 0.1),
      tint(new SphereGeometry(0.13), "#fff5ff", -0.17, 1.18, 0.59),
    );
    shell.position.set(n * 1.78, 0, n ? -0.4 : 0.7);
    return shell;
  });
