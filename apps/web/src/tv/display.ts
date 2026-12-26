import type { GameEvent, MatchSetup, Side } from "@gamerr/kit";
import type { Session } from "./session.ts";

export function memory() {
  const items = new Map<string, string>();
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => items.set(key, value),
    removeItem: (key: string) => items.delete(key),
  };
}

export function header(s: Session, pin: string, teams: boolean) {
  return {
    pin,
    teams,
    code: s.code,
    lang: s.lang,
    roomLang: s.roomLang,
    phase: s.phase,
    game: s.game.id,
    host: s.host?.seat ?? -1,
    people: s.people.map(
      (p) =>
        p && {
          seat: p.seat,
          name: p.name,
          connected: p.connected,
          ready: p.ready,
          points: p.points,
          delay: p.delay,
          hopped: p.hopped,
        },
    ),
    wishes: [...s.wishes],
    bots: s.bots,
    length: s.length,
    muted: s.muted,
    menuOpen: s.menuOpen,
    paused: s.paused,
    result: s.result,
    rules: s.changedRules,
    how: s.howSeconds,
  };
}
export type Header = ReturnType<typeof header>;
export interface Frame {
  info?: Header;
  timer?: number;
  setup?: Pick<MatchSetup, "seats" | "seed" | "length" | "lang">;
  state?: unknown;
  changes?: Delta;
  events?: GameEvent[];
  step?: number;
}
export interface ScreenChoice {
  pin?: string;
  side?: Side;
  teams?: boolean;
}

// A sparse tree of changed fields. A one-element array replaces the whole value.
// Keep a detached baseline because games mutate objects and arrays in place.
export type Delta = number | [unknown] | [number, Delta] | { [key: string]: Delta };
type Fields = Record<string, unknown>;
export function difference(old: unknown, now: unknown): Delta | undefined {
  if (Object.is(old, now)) return;
  if (typeof now === "number" && Number.isFinite(now)) return now;
  if (!old || !now || typeof old !== "object" || typeof now !== "object" || Array.isArray(old) !== Array.isArray(now))
    return [now];
  // Sliding histories (e.g. trails) often drop the oldest samples and append one.
  if (
    Array.isArray(old) &&
    Array.isArray(now) &&
    old.length > 8 &&
    now.length &&
    old[0]?.n !== now[0]?.n &&
    typeof now[0]?.n === "number"
  ) {
    const offset = old.findIndex((item) => item?.n === now[0].n);
    if (offset > 0) {
      const rest = difference(old.slice(offset), now) ?? {};
      return [offset, rest];
    }
  }
  if (Array.isArray(old) && Array.isArray(now) && now.length < old.length) return [now];
  if (!Array.isArray(old)) for (const key in old) if (!Object.hasOwn(now, key)) return [now];
  let changed: Record<string, Delta> | undefined;
  for (const key in now) {
    const part = difference((old as Fields)[key], (now as Fields)[key]);
    if (part !== undefined) {
      changed ??= Object.create(null) as Record<string, Delta>;
      changed[key] = part;
    }
  }
  return changed;
}
export function applyDelta(old: unknown, delta: Delta, copy = false): unknown {
  if (typeof delta === "number") return delta;
  if (Array.isArray(delta) && delta.length === 2) {
    (old as unknown[]).splice(0, delta[0]);
    return applyDelta(old, delta[1], copy);
  }
  if (Array.isArray(delta))
    return copy && delta[0] && typeof delta[0] === "object" ? structuredClone(delta[0]) : delta[0];
  const fields = old as Fields;
  for (const key in delta) {
    if (key === "__proto__" || key === "constructor" || key === "prototype") continue;
    fields[key] = applyDelta(fields[key], delta[key] as Delta, copy);
  }
  return old;
}
