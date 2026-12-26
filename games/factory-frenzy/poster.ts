import { clay, tint } from "@gamerr/kit/clay";
import type { Poster } from "@gamerr/kit/stage";
import { BoxGeometry, CylinderGeometry, TorusGeometry } from "three";

export const poster: Poster = () => {
  const base = clay(
    tint(new BoxGeometry(4.4, 0.51, 1.52), "#203753", 0, 0.4, 0),
    ...Array.from({ length: 9 }, (_, i) =>
      tint(
        new CylinderGeometry(0.21, 0.21, 1.65, 14).rotateX(Math.PI / 2),
        i % 2 ? "#627889" : "#a8c8d9",
        i * 0.48 - 1.92,
        0.49,
        0,
      ),
    ),
  );
  return [
    base,
    ...[-1, 1].map((i) => {
      const crate = clay(
        tint(new BoxGeometry(1.48, 1.48, 1.3), i > 0 ? "#29cdc5" : "#fb8552", 0, 1.44, 0),
        tint(new BoxGeometry(0.24, 1.5, 1.31), "#fce5b5", 0, 1.44, 0),
        tint(new TorusGeometry(0.39, 0.085, 6, 24), "#243955", 0, 1.44, 0.68),
        ...[-1, 1].map((j) =>
          tint(new BoxGeometry(0.36, 0.14, 0.1).rotateZ(-j * i * 0.66), "#243955", j * 0.125, 1.44, 0.71),
        ),
      );
      crate.position.x = i * 0.9;
      return crate;
    }),
  ];
};
