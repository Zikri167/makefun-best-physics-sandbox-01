// Crumbleworks Yard — seeded random number generator. mulberry32: small,
// fast, and fully deterministic for a given seed, so a scene with a fixed
// seed plays back the same every time. Nothing in the game calls
// Math.random(); every random draw goes through one of these instances.
export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Range helper: rng in [lo, hi).
export function range(rng, lo, hi) {
  return lo + rng() * (hi - lo);
}

// Pick one element of an array with the seeded rng.
export function pick(rng, arr) {
  return arr[Math.floor(rng() * arr.length)];
}
