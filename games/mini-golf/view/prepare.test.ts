import { setup } from "@gamerr/kit/testing";
import { Texture } from "three";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HOLES, PLAYOFF } from "../sim/holes.ts";
import { create } from "../sim/index.ts";
import { HoleBuild, nextHole } from "./prepare.ts";

describe("next mini-golf hole", () => {
  it("uses the shuffled order and only predicts a play-off after final scoring", () => {
    const state = create(setup(2, 1, "quick"));
    state.order = [1, 4];
    expect(nextHole(state)).toEqual({ index: 1, hole: HOLES[4] });
    state.hole++;
    expect(nextHole(state)).toBeUndefined();
    state.phase = "table";
    expect(nextHole(state)).toEqual({ index: 1, hole: PLAYOFF });
    state.players[0]!.score++;
    expect(nextHole(state)).toBeUndefined();
    state.playoff = [0, 1];
    expect(nextHole(state)).toBeUndefined();
  });

  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal("window", { setTimeout, clearTimeout });
    vi.stubGlobal("document", {
      createElement: () => ({ getContext: () => ({ fillRect() {}, fillText() {} }) }),
    });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  const hole = () => new HoleBuild(HOLES[4]!, 1, { felt: new Texture(), ruler: new Texture(), hole: new Texture() });

  it("spreads work across timer ticks on older TVs and resumes an unfinished build on demand", () => {
    const pending = hole();
    const warm = vi.fn();
    pending.prepare(warm);
    expect(pending.course.group.children).toHaveLength(0);
    vi.advanceTimersToNextTimer();
    const first = pending.course.group.children[0];
    expect(first).toBeDefined();
    const actual = pending.take();
    expect(actual.course.group.children[0]).toBe(first);
    const immediate = hole().take();
    expect(actual.course.group.children).toHaveLength(immediate.course.group.children.length);
    const positions = actual.props.geometry.getAttribute("position").array;
    const expected = immediate.props.geometry.getAttribute("position").array;
    expect(positions.length).toBe(expected.length);
    expect(positions.every((value, i) => value === expected[i])).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
    expect(warm).not.toHaveBeenCalled();
  });

  it("cancels a pending idle callback on early exit, even if a stale callback runs", () => {
    let task = () => {};
    const cancelIdleCallback = vi.fn();
    vi.stubGlobal("window", {
      requestIdleCallback: (callback: () => void) => {
        task = callback;
        return 5;
      },
      cancelIdleCallback,
    });
    const pending = hole();
    const warm = vi.fn();
    const free = vi.fn();
    pending.prepare(warm);
    task();
    pending.discard(free);
    task();
    expect(cancelIdleCallback).toHaveBeenCalledWith(5);
    expect(free).toHaveBeenCalledExactlyOnceWith(pending.course.group);
    expect(warm).not.toHaveBeenCalled();
  });

  it("warms just once and releases both detached meshes if the game ends", () => {
    const pending = hole();
    const warm = vi.fn();
    pending.prepare(warm);
    vi.runAllTimers();
    expect(warm).toHaveBeenCalledExactlyOnceWith(pending.course);
    const free = vi.fn();
    pending.discard(free);
    expect(free).toHaveBeenCalledTimes(2);
    expect(vi.getTimerCount()).toBe(0);
  });
});
