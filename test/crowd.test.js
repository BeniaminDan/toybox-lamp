import { test } from "node:test";
import assert from "node:assert/strict";
import { world, listener } from "./helpers.js";

const beside = (you, p) => () => Object.assign(you, { x: p.x + 20, y: p.y });

test("staying beside someone shares the light with them", () => {
    const { crowd, you, step } = world();
    const p = listener(crowd);
    step(5, beside(you, p));
    assert.equal(p.carrying, true);
    assert.equal(p.generation, 1);
    assert.equal(crowd.byYou, 1);
    const share = crowd.shares.at(-1);
    assert.equal(share.line, 1);
    assert.equal(share.mine, true);
});

test("walking away breaks the conversation off, and they soon forget it", () => {
    const { crowd, you, step } = world();
    const p = listener(crowd);
    step(1.5, beside(you, p));
    assert.equal(crowd.listener, p);
    const heard = p.progress;
    assert.ok(heard > 0.2);
    step(0.5, () => Object.assign(you, { x: p.x + 400, y: p.y }));
    assert.notEqual(crowd.listener, p);
    assert.ok(p.progress < heard);
    step(2, () => Object.assign(you, { x: p.x + 400, y: p.y }));
    assert.equal(p.progress, 0);
    assert.equal(p.carrying, false);
});

test("someone on wayside ground turns away and won't listen for a while", () => {
    const { crowd, you, step } = world();
    const p = listener(crowd);
    p.heart = "wayside";
    step(4, beside(you, p));
    assert.equal(p.carrying, false);
    assert.ok(p.wait > 0);
    assert.equal(p.saidNoBefore, true);
});

test("a nation is reached once enough of its people carry the light", () => {
    const { land, crowd, step } = world();
    const nation = land.nations[0];
    const people = crowd.people.filter((p) => p.nation === nation.index);
    for (const p of people.slice(0, nation.needed)) Object.assign(p, { carrying: true, generation: 1, rest: 99 });
    step(0.1);
    assert.equal(nation.reached, true);
    assert.equal(land.nations[1].reached, false);
});
