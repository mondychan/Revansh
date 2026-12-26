import { clay, tint } from "@gamerr/kit/clay";
import type { Poster } from "@gamerr/kit/stage";
import { ConeGeometry, SphereGeometry } from "three";
export const poster: Poster = () =>
  ["#fb6847", "#53dacc", "#bd85ff"].map((color, i) => {
    const body = clay(
      tint(new SphereGeometry(1, 26, 18), color, 0, 1, 0),
      ...[-1, 1].flatMap((k) => [
        tint(new SphereGeometry(i === 1 ? 0.44 : 0.27, 16, 12), "#fff5d8", 0.36 * k, 1.16, 0.83),
        tint(new SphereGeometry(0.145, 12, 10), "#2e1645", 0.36 * k, 1.16, i === 1 ? 1.19 : 1.04),
        tint(new ConeGeometry(0.43, 0.92, 6).rotateZ(-k * 0.35), color, k * 0.67, 1.96, 0),
        tint(new SphereGeometry(i === 2 ? 0.48 : 0.31, 14, 10), color, k * 1.03, i === 2 ? 1.2 : 0.69, 0.23),
      ]),
      tint(new ConeGeometry(0.2, 0.44, 6).rotateX(Math.PI / 2), "#ffb024", 0, 0.89, 1.12),
    );
    body.position.set((i - 1) * 1.95, 0, i === 1 ? 1 : 0);
    return body;
  });
