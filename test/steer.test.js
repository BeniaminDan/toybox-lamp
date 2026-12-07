import { test } from "node:test";
import assert from "node:assert/strict";
import { world } from "./helpers.js";

test("people don't stay pressed against houses, trees and rocks", () => {
    const { land, crowd, step } = world(1, 5);
    for (const p of crowd.people.filter((_, i) => i % 9 === 0)) Object.assign(p, { carrying: true, generation: 1 });
    const stuckFor = new Map();
    let worst = 0;
    step(90, () => {
        for (const p of crowd.people) {
            const near = !land.clear(p.x, p.y, 12);
            const meant = Math.hypot(p.vx, p.vy) * 0.1 * land.speedAt(p.x, p.y);
            const going = meant > 0.6 && !p.inside && !p.hidden;
            const was = stuckFor.get(p) ?? { x: p.x, y: p.y, t: 0 };
            const moved = Math.hypot(p.x - was.x, p.y - was.y);
            const t = near && going && moved < meant * 0.3 ? was.t + 0.1 : 0;
            stuckFor.set(p, { x: p.x, y: p.y, t });
            worst = Math.max(worst, t);
        }
    });
    assert.ok(worst < 4, `someone was stuck for ${worst.toFixed(1)}s`);
});

test("steering bends round something in the way", () => {
    const { land } = world();
    const o = [...land.obstacles.values()].flat()[0];
    const from = { x: o.x - o.solid - 40, y: o.y };
    const [x, y] = land.steer(from, 1, 0, 9);
    assert.ok(Math.abs(y) > 0.2, "should turn aside");
    assert.ok(x > 0, "should still head on");
});

test("a clear spot is off houses and on the land", () => {
    const { land } = world();
    const o = [...land.obstacles.values()].flat()[0];
    assert.equal(land.clear(o.x, o.y, 9), false);
    assert.equal(land.clear(-50, -50, 9), false);
});
