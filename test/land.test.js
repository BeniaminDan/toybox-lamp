import { test } from "node:test";
import assert from "node:assert/strict";
import { Land } from "../public/src/land.js";
import { needed } from "../public/src/nations.js";

test("the same seed lays out the same land", () => {
    const a = new Land({ nations: 5, S: 1, seed: 42 });
    const b = new Land({ nations: 5, S: 1, seed: 42 });
    assert.deepEqual(
        a.villages.map((v) => [v.x, v.y]),
        b.villages.map((v) => [v.x, v.y]),
    );
    assert.deepEqual(a.start, b.start);
});

test("there are as many nations as asked, each with villages, and you start on dry land", () => {
    for (const count of [3, 5, 7]) {
        const land = new Land({ nations: count, S: 1, seed: count });
        assert.equal(land.nations.length, count);
        for (const nation of land.nations) {
            assert.ok(
                land.villages.some((v) => v.nation === nation.index),
                `${nation.name} has a village`,
            );
        }
        assert.equal(land.isWater(land.start.x, land.start.y), false);
    }
});

test("a small nation needs most of its people; a big one just over half", () => {
    assert.equal(needed(10), 8);
    assert.equal(needed(15), 12);
    assert.equal(needed(100), 51);
    for (let people = 5; people < 120; people++) {
        assert.ok(needed(people) > people / 2 && needed(people) <= Math.ceil(people * 0.8));
    }
});
