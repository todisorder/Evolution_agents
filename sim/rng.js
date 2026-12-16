// A seeded random number generator.
// The same seed always gives the same sequence, so a run can be repeated.
// Algorithm: mulberry32, a small and well-known generator.

export function makeRng(seed) {
  let state = seed >>> 0;

  // Uniform number in [0, 1)
  function uniform() {
    state = (state + 0x6D2B79F5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  // Standard normal N(0,1), Box-Muller method
  function normal() {
    const u1 = 1 - uniform();   // in (0, 1], avoids log(0)
    const u2 = uniform();
    return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  }

  // true with probability p
  function chance(p) {
    return uniform() < p;
  }

  // An event that happens at rate lambda (per unit time):
  // does it happen during one step of length dt?
  function eventAtRate(lambda, dt) {
    return uniform() < 1 - Math.exp(-lambda * dt);
  }

  return { uniform, normal, chance, eventAtRate };
}
