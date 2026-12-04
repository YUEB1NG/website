import { motionAt, smooth } from './vendor/cool-particles/motions.ts';

/** Six kit presets that can start and end on two different, fully formed objects. */
export const transitionMotions = ['assemble', 'disperse', 'morph', 'scan', 'repel', 'twinkle'] as const;
export type TransitionMotion = typeof transitionMotions[number];

/** Shuffle bag: random order, each preset once per bag, no repeat across bag edges. */
export function createMotionPicker(random: () => number = Math.random) {
  let bag: TransitionMotion[] = [], previous: TransitionMotion | undefined;
  return () => {
    if (!bag.length) {
      bag = [...transitionMotions];
      for (let i = bag.length - 1; i > 0; i--) {
        const j = Math.min(i, Math.floor(random() * (i + 1)));
        [bag[i], bag[j]] = [bag[j], bag[i]];
      }
      if (bag[bag.length - 1] === previous) [bag[0], bag[bag.length - 1]] = [bag[bag.length - 1], bag[0]];
    }
    previous = bag.pop()!;
    return previous;
  };
}

/** One-shot envelope around the original looping preset, settled before handoff. */
export function transitionMotionAt(name: TransitionMotion, progress: number) {
  const phase = Math.max(0, Math.min(1, (progress - .09) / .65));
  const envelope = Math.sin(phase * Math.PI) ** 2;
  const state = motionAt(name, name === 'disperse' ? .5 + phase * .5 : name === 'scan' ? phase * .499 : phase);
  // Assemble's loop normally opens on a cloud; preserve the outgoing model first.
  const gather = name === 'assemble'
    ? 1 - smooth(phase / .28) * (1 - motionAt('assemble', Math.max(0, phase - .28) * .55).gather)
    : 1;
  return {phase, envelope, gather, burst: state.burst, scan: state.scan ?? -10,
    twinkle: state.twinkle * envelope, repel: state.repel.map(v => v * envelope) as [number, number, number]};
}
