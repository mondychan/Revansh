import { clay, tint } from "@gamerr/kit/clay";
import type { Poster } from "@gamerr/kit/stage";
import { BoxGeometry, ConeGeometry, SphereGeometry } from "three";

export const poster: Poster = () => {
  const crate = clay(
    tint(new BoxGeometry(3.9, 0.8, 1.4), "#a6592e", 0, 0.45, 0),
    ...[0.22, 0.65].map((y) => tint(new BoxGeometry(4, 0.31, 1.48), "#eeae58", 0, y, 0)),
    ...[-1.75, 1.75].map((x) => tint(new BoxGeometry(0.22, 0.96, 1.52), "#ffe097", x, 0.5, 0)),
  );
  return [
    crate,
    ...[-1, 0, 1].map((i) => {
      const root = clay(
        tint(new ConeGeometry(0.57, 1.55, 24).rotateX(Math.PI), i ? "#f77926" : "#ffba15", 0, 0.95, 0),
        tint(new SphereGeometry(0.57, 22, 12).scale(1, 0.54, 1), i ? "#fea447" : "#ffdc51", 0, 1.72, 0),
        ...[-1, 0, 1].map((j) =>
          tint(
            new SphereGeometry(0.23, 12, 10).scale(1, 2.52, 1).rotateZ(-j * 0.78),
            j ? "#5ac54c" : "#258849",
            j * 0.38,
            2.24 - Math.abs(j) * 0.15,
            0,
          ),
        ),
        ...[-1, 1].map((j) => tint(new SphereGeometry(0.072, 12, 8), "#3b2135", j * 0.19, 1.5, 0.477)),
      );
      root.position.set(i * 0.83, i ? -0.18 : 0.2, 0);
      root.rotation.z = -i * 0.24;
      return root;
    }),
  ];
};
