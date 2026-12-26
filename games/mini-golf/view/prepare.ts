import { finish, type Steps } from "@gamerr/kit/stage";
import { Mesh } from "three";
import { HOLES, type Hole, PLAYOFF } from "../sim/holes.ts";
import type { State } from "../sim/index.ts";
import { Course, type Paint } from "./course.ts";
import { buildProps } from "./props.ts";

export function nextHole(state: Readonly<State>) {
  if (state.playoff) return;
  const index = state.hole + 1;
  const id = state.order[index];
  if (id !== undefined) return { index, hole: HOLES[id] as Hole };
  // Once scoring is final a tie leads to a play-off, with the same hole number.
  if (state.phase !== "table") return;
  const high = Math.max(...state.players.map((p) => p.score));
  if (state.players.filter((p) => p.score === high).length > 1) return { index: state.hole, hole: PLAYOFF };
}

function idle(step: () => void): () => void {
  if (typeof window.requestIdleCallback === "function" && typeof window.cancelIdleCallback === "function") {
    const id = window.requestIdleCallback(step, { timeout: 64 });
    return () => window.cancelIdleCallback(id);
  }
  const id = window.setTimeout(step, 32);
  return () => window.clearTimeout(id);
}

/** One detached course. The view either takes ownership or releases the partial build. */
export class HoleBuild {
  readonly course: Course;
  readonly hole: Hole;
  readonly index: number;
  private readonly steps: Steps<void>;
  private props?: Mesh;
  private cancel?: () => void;

  constructor(hole: Hole, index: number, paint: Paint) {
    this.hole = hole;
    this.index = index;
    this.course = new Course(hole);
    this.steps = this.build(paint);
  }

  private *build(paint: Paint): Steps<void> {
    yield* this.course.build(this.hole === PLAYOFF ? "!" : String(this.index + 1), paint);
    yield;
    this.props = yield* buildProps(this.hole, this.index * 31 + 7);
  }

  prepare(warm: (course: Course) => void): void {
    const advance = () => {
      if (!this.cancel) return;
      const result = this.steps.next();
      if (!result.done) {
        this.cancel = idle(advance);
        return;
      }

      this.cancel = idle(() => {
        if (!this.cancel) return;
        this.props?.geometry.computeBoundingSphere();
        this.course.group.traverse((part) => {
          if (part instanceof Mesh && !part.geometry.boundingSphere) part.geometry.computeBoundingSphere();
        });
        warm(this.course);
        this.cancel = undefined;
      });
    };
    this.cancel = idle(advance);
  }

  take(): { course: Course; props: Mesh } {
    this.stop();
    if (!this.props) finish(this.steps);
    return { course: this.course, props: this.props! };
  }

  discard(free: (root: Course["group"] | Mesh) => void): void {
    this.stop();
    // Closing a suspended generator drops the unmerged, CPU-only prop parts.
    this.steps.return();
    free(this.course.group);
    if (this.props) free(this.props);
  }

  private stop(): void {
    this.cancel?.();
    this.cancel = undefined;
  }
}
