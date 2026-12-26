import { clay, tint } from "@gamerr/kit/clay";
import type { Poster } from "@gamerr/kit/stage";
import { ConeGeometry, CylinderGeometry } from "three";
export const poster: Poster = () => {
  const fire = clay(
    tint(new ConeGeometry(0.66, 1.75, 8), "#ff6735", 0, 0.95),
    tint(new ConeGeometry(0.43, 1, 7), "#ffd460", 0.08, 0.64, 0.4),
    ...[-1, 1].map((i) =>
      tint(new CylinderGeometry(0.18, 0.18, 2, 8).rotateZ(Math.PI / 2).rotateY(i * 0.5), "#865139", 0, 0.18),
    ),
  );
  return [
    fire,
    ...[-1, 1].map((i) => {
      const tree = clay(
        tint(new CylinderGeometry(0.18, 0.25, 0.86, 7), "#7e5142", 0, 0.43),
        ...[0, 1, 2].map((j) =>
          tint(new ConeGeometry(0.84 - j * 0.13, 1.46, 7), ["#104d48", "#24755d", "#41a672"][j]!, 0, 1.1 + j * 0.53),
        ),
      );
      tree.position.set(i * 1.1, 0, -0.8);
      return tree;
    }),
  ];
};
