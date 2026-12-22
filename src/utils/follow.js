// A critically damped follower: the value chases a moving target like a well
// tuned spring. Unlike a plain exponential follow it keeps its velocity from
// frame to frame, so it starts and stops without a jolt and never overshoots.
// Used by the 3D scenes to trail the scroll position.
//
//   smoothMs  roughly how long it takes to catch up, in milliseconds
//   epsilon   how close counts as arrived (the value then snaps to the target)
export function createFollower(smoothMs, epsilon = 0.0003) {
  let value = null;
  let velocity = 0;
  const omega = 2 / (smoothMs / 1000);

  return {
    get value() {
      return value;
    },
    get settled() {
      return velocity === 0;
    },
    // Forget the past: the next step starts at the target, at rest.
    reset() {
      value = null;
      velocity = 0;
    },
    // Move toward target over dtMs (at most 64 ms, so a stalled tab doesn't
    // fling it) and return the new value.
    step(target, dtMs) {
      if (value === null) {
        value = target;
        velocity = 0;
        return value;
      }
      const dt = Math.min(64, Math.max(0, dtMs)) / 1000;
      const x = omega * dt;
      const decay = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
      const change = value - target;
      const temp = (velocity + omega * change) * dt;
      velocity = (velocity - omega * temp) * decay;
      value = target + (change + temp) * decay;
      if (Math.abs(value - target) < epsilon && Math.abs(velocity) < epsilon * 4) {
        value = target;
        velocity = 0;
      }
      return value;
    },
  };
}
