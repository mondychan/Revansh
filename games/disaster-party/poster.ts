import { clay, tint } from "@gamerr/kit/clay";
import type { Poster } from "@gamerr/kit/stage";
import { ConeGeometry, DodecahedronGeometry } from "three";
export const poster: Poster = () =>
  [-1, 0, 1].map((n) => {
    const fire = clay(
      tint(new DodecahedronGeometry(0.83), "#492951", 0, 0.8, 0),
      tint(new ConeGeometry(0.92, 2.1, 7), "#fc5936", 0, 1.9, -0.1),
      tint(new ConeGeometry(0.7, 1.9, 6), "#ffd36f", 0, 1.75, 0.21),
    );
    fire.rotation.z = -0.42;
    fire.position.set(n * 2, 0, n ? -0.4 : 0.7);
    return fire;
  });
