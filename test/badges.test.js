import { test } from "node:test";
import assert from "node:assert/strict";
import { Badges, BADGES } from "../public/src/badges.js";
import { Saved } from "../public/src/saved.js";
import { memory } from "./helpers.js";

test("a badge is only awarded once", () => {
    const badges = new Badges(new Saved(memory()));
    assert.deepEqual(
        badges.check("mine").map((b) => b.id),
        ["first"],
    );
    assert.deepEqual(badges.check("mine"), []);
    assert.equal(badges.earned, 1);
    assert.equal(badges.list().length, BADGES.length);
});

test("the end-of-game badges look at the results", () => {
    const badges = new Badges(new Saved(memory()));
    const won = badges.check("done", { mine: 10, through: 50, nations: 7 }).map((b) => b.id);
    assert.deepEqual(won, ["nations", "many", "ends"]);
    const fresh = new Badges(new Saved(memory()));
    assert.deepEqual(
        fresh.check("done", { mine: 10, through: 20, nations: 3 }).map((b) => b.id),
        ["nations"],
    );
});

test("totals are kept, and broken storage doesn't break the toy", () => {
    const store = memory();
    new Saved(store).addReached(40);
    const again = new Saved(store);
    assert.equal(again.reached, 40);
    assert.equal(again.finished, 1);
    const broken = {
        getItem: () => "{not json",
        setItem: () => {
            throw new Error("full");
        },
    };
    const saved = new Saved(broken);
    saved.addReached(3);
    assert.equal(saved.reached, 3);
});
