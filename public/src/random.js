// Random numbers that can be replayed: the same seed always lays out the same land.
export function seeded(seed) {
    let state = seed >>> 0;
    const next = () => {
        state = (state + 0x6d2b79f5) >>> 0;
        let t = state;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    return {
        next,
        range: (low, high) => low + next() * (high - low),
        int: (low, high) => Math.floor(low + next() * (high - low + 1)), // both ends included
        chance: (p) => next() < p,
    };
}

export const freshSeed = () => Math.floor(Math.random() * 2 ** 31);
