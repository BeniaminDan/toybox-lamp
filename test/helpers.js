import { Land } from "../public/src/land.js";
import { Crowd } from "../public/src/crowd.js";
import { Walker } from "../public/src/walker.js";
import { seeded } from "../public/src/random.js";

// A small land with its people, calm weather and no fires, so tests can play it step by step.
export function world(seed = 7, nations = 3) {
    const land = new Land({ nations, S: 1, seed });
    const crowd = new Crowd(land, seeded(seed + 2));
    const you = new Walker(land.start.x, land.start.y);
    const calm = { at: () => 0 };
    let time = 0;
    const step = (seconds, before = () => {}) => {
        for (let t = 0; t < seconds; t += 0.1) {
            before();
            time += 0.1;
            crowd.update(0.1, { you, fires: { list: [] }, weather: calm, ending: false, time });
        }
    };
    return { land, crowd, you, step };
}

// Someone ready to listen, kept at home so they don't wander off mid-test.
export function listener(crowd) {
    const p = crowd.people.find((q) => !q.hidden && !q.inside && !q.child);
    Object.assign(p, { heart: "good", task: null, wait: 0 });
    return p;
}

// Memory that behaves like localStorage.
export const memory = () => {
    const data = new Map();
    return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) };
};
