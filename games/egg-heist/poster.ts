import { clay, tint } from "@gamerr/kit/clay";
import type { Poster } from "@gamerr/kit/stage";
import { ConeGeometry, SphereGeometry, TorusGeometry } from "three";
export const poster: Poster = () => {
  const nest = clay(
    ...[0, 1, 2].map((i) =>
      tint(
        new TorusGeometry(1.45 + i * 0.16, 0.28, 9, 31).rotateX(Math.PI / 2),
        i === 1 ? "#ad5530" : "#df9340",
        0,
        i * 0.32,
        0,
      ),
    ),
  );
  const egg = clay(
    tint(new SphereGeometry(1, 24, 16).scale(0.95, 1.35, 0.95), "#ffcf41", 0.8, 1.45, 0.1),
    ...[0, 1, 2, 3].map((i) =>
      tint(new SphereGeometry(0.15, 10, 8), "#fff5b0", 0.4 + i * 0.24, 1.2 + (i % 2) * 0.4, 1),
    ),
  );
  const bird = clay(
    tint(new SphereGeometry(1, 22, 18), "#41bdd2", -0.84, 1.63, 0.18),
    ...[-1, 1].map((k) => tint(new SphereGeometry(0.13, 12, 8), "#2b153d", -0.84 + k * 0.34, 1.85, 1.08)),
    tint(new ConeGeometry(0.3, 0.55, 8).rotateX(Math.PI / 2), "#f48b31", -0.84, 1.54, 1.35),
    tint(new SphereGeometry(0.36, 14, 8).scale(0.62, 1.3, 1), "#fb6354", -0.84, 2.62, 0.18),
  );
  return [nest, bird, egg];
};
