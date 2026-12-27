import { AnimationClip, Quaternion } from "three";
import type { HumanoidRigView } from "./humanoidRetarget";

const runs = new WeakMap<AnimationClip, AnimationClip>();
const limbs = ["leftUpperArm", "rightUpperArm", "leftUpperLeg", "rightUpperLeg"] as const;

// Work in each joint's own frame. Extend its swing about the mean rotation
// without assuming a bind pose or bending knees and elbows past their limits.
function extendSwing(values: ArrayLike<number> & { [i: number]: number }) {
  const centre = new Quaternion().fromArray(values);
  const sample = new Quaternion();
  for (let i = 4; i < values.length; i += 4) {
    centre.slerp(sample.fromArray(values, i), 4 / (i + 4));
  }
  for (let i = 0; i < values.length; i += 4) {
    sample.fromArray(values, i);
    const angle = sample.angleTo(centre);
    if (angle > 0.001) {
      sample
        .slerp(centre, -Math.min(0.35, 0.22 / angle))
        .normalize()
        .toArray(values, i);
    }
  }
}

export function runningClip(clips: AnimationClip[], rig?: HumanoidRigView) {
  const match = (pattern: RegExp) => clips.find((clip) => pattern.test(clip.name.trim()));
  const native = match(/^run$/i) ?? match(/^(running|sprint|sprinting)$/i);
  if (native) return native;
  const walk = match(/^walk(ing)?$/i);
  if (!walk) return;
  const cached = runs.get(walk);
  if (cached) return cached;

  // Retargeted VRM clips address normalized bones by UUID. The bundled
  // animated GLBs instead use named Mixamo bones. Preserve unknown rigs.
  const targets = new Set(limbs.map((bone) => rig?.getNormalizedBoneNode(bone)?.uuid));
  const run = walk.clone();
  run.name = "run";
  for (const track of run.tracks) {
    track.scale(1 / 1.65);
    if (
      !track.name.endsWith(".quaternion") ||
      track.getValueSize() !== 4 ||
      !track.times.length
    )
      continue;
    const node = track.name.slice(0, -".quaternion".length);
    if (targets.has(node) || /(?:left|right)(?:arm|upleg|upperarm|upperleg)$/i.test(node)) {
      extendSwing(track.values);
    }
  }
  run.duration /= 1.65;
  runs.set(walk, run);
  return run;
}
