import { clay, tint } from "@gamerr/kit/clay";
import type { Poster } from "@gamerr/kit/stage";
import { ConeGeometry, CylinderGeometry, TorusGeometry } from "three";
export const poster: Poster = () => {
  const gem = clay(
    tint(new ConeGeometry(1.05, 1.1, 8).rotateZ(Math.PI), "#10bcae", 0, 1.12),
    tint(new CylinderGeometry(0.63, 1.05, 0.44, 8), "#7dffe7", 0, 1.89),
    tint(new TorusGeometry(1.05, 0.045, 5, 32).rotateX(Math.PI / 2), "#fff5cd", 0, 1.67),
  );
  return [
    gem,
    ...[-1, 1].map((i) => {
      const column = clay(
        tint(new CylinderGeometry(0.21, 0.26, 1.45, 8), "#ccc6b5", 0, 0.8),
        ...[0, 1].map((j) => tint(new CylinderGeometry(0.34, 0.34, 0.19, 8), "#e4ad55", 0, 0.15 + 1.4 * j)),
      );
      column.position.set(i * 1.52, 0, -0.55);
      return column;
    }),
  ];
};
