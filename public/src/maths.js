export const TAU = Math.PI * 2;

export const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
export const lerp = (from, to, t) => from + (to - from) * t;

// Slow at both ends, quick in the middle.
export const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

// The shortest turn from one angle to another, between -PI and PI.
export const turnTowards = (from, to) => ((((to - from) % TAU) + TAU * 1.5) % TAU) - Math.PI;

export const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
