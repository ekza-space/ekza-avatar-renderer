import { describe, expect, it } from "vitest";
import { AnimationClip, Bone, Quaternion, QuaternionKeyframeTrack, Vector3 } from "three";
import { runningClip } from "../src/locomotion";

describe("running animation", () => {
  it("uses an authored run first and never mistakes an unrelated pose for locomotion", () => {
    const run = new AnimationClip("Run", 1, []);
    const idle = new AnimationClip("idle", 1, []);
    expect(runningClip([idle, new AnimationClip("sprint", 1, []), run])).toBe(run);
    expect(runningClip([idle])).toBeUndefined();
  });

  it("quickens a private copy and widens both named and normalized limb tracks", () => {
    const arm = new Bone();
    const values = [-0.5, 0.5, -0.5].flatMap((a) =>
      new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), a).toArray(),
    );
    const walk = new AnimationClip(
      "walk",
      1,
      [arm.uuid, "mixamorigRightUpLeg", "Head"].map(
        (id) => new QuaternionKeyframeTrack(id + ".quaternion", [0, 0.5, 1], values),
      ),
    );
    const run = runningClip([walk], { getNormalizedBoneNode: () => arm })!;
    expect(run.duration).toBeCloseTo(1 / 1.65);
    expect(walk.tracks[0].times[2]).toBe(1);
    expect(run.tracks[0].times[2]).toBeCloseTo(run.duration);
    for (const track of run.tracks.slice(0, 2)) {
      expect(track.values[4]).toBeGreaterThan(walk.tracks[0].values[4]);
      expect(track.values.slice(0, 4)).toEqual(track.values.slice(8));
      expect(new Quaternion().fromArray(track.values, 4).length()).toBeCloseTo(1);
    }
    expect(run.tracks[2].values).toEqual(walk.tracks[2].values);
    expect(runningClip([walk])).toBe(run);
  });
});
