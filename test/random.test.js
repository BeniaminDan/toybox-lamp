import { test } from "node:test";
import assert from "node:assert/strict";
import { seeded } from "../public/src/random.js";
import { turnTowards } from "../public/src/maths.js";

test("the same seed gives the same numbers, and ints include both ends", () => {
    const a = seeded(9);
    const b = seeded(9);
    const seen = new Set();
    for (let i = 0; i < 500; i++) {
        assert.equal(a.next(), b.next());
        seen.add(a.int(1, 3));
        b.int(1, 3);
    }
    assert.deepEqual([...seen].sort(), [1, 2, 3]);
});

test("turning takes the short way round", () => {
    assert.ok(Math.abs(turnTowards(0.1, -0.1) + 0.2) < 1e-9);
    assert.ok(Math.abs(turnTowards(3, -3) - (2 * Math.PI - 6)) < 1e-9);
});
