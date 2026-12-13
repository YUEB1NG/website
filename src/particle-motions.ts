import { smooth } from './vendor/cool-particles/motions.ts';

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

// One physical axis carries the shell, its unfurling seams, and the next
// paint job. An exact elapsed-time integral avoids drift at 60/90/120 Hz.
export const footballRate = .08;
export function handoffAngle(age:number, duration:number, sourceRate:number) {
  const t = Math.max(0, Math.min(1, age/duration));
  // Ease a planet's native spin into the ball speed over the first 30%.
  const u = Math.min(1, t/.30);
  const coast = duration * (t*footballRate + (sourceRate-footballRate)*.30*(u-u**3+.5*u**4));
  return coast + 2.24 * smooth((t-.09)/.69);
}

export function createFlightState() {
  return {phase:0, envelope:0, gather:1, burst:0, scan:-10, twinkle:0,
    repel:[0,0,0] as [number,number,number]};
}

/** One pass per gesture. The renderer reuses its state rather than
 * allocating a packet or a vector on each animation frame. */
export function transitionMotionAt(name: TransitionMotion, progress: number, out = createFlightState()) {
  const phase = Math.max(0, Math.min(1, (progress - .09) / .65));
  const envelope = 16 * phase*phase * (1-phase)*(1-phase);
  out.phase=phase; out.envelope=envelope;
  out.gather = name === 'assemble' ? 1-envelope : 1;
  out.burst = name === 'disperse' ? envelope : 0;
  out.scan = name === 'scan' ? 2.8*phase-1.4 : -10;
  out.twinkle = name === 'twinkle' ? envelope : 0;
  if (name === 'repel') {
    out.repel[0]=.56*Math.cos(phase*2*Math.PI);
    out.repel[1]=.48*Math.sin(phase*4*Math.PI);
    out.repel[2]=envelope;
  } else out.repel.fill(0);
  return out;
}
