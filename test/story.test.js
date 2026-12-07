import { test } from "node:test";
import assert from "node:assert/strict";
import { Story } from "../public/src/words.js";
import { VERSES } from "../public/src/verses.js";

const fakeWords = () => ({
    shown: [],
    show(verse) {
        this.shown.push(verse.ref);
    },
    hide() {},
});

test("each step comes once, in order, when the game reaches it", () => {
    const words = fakeWords();
    let done = false;
    const story = new Story(words, [
        { at: 1, verse: VERSES.lamp, hold: 0 },
        { at: 2, pause: 0, then: () => (done = true) },
    ]);
    story.update(0);
    assert.deepEqual(words.shown, []);
    story.update(1);
    assert.deepEqual(words.shown, ["Psalm 119:105"]);
    story.update(2); // too soon: a verse gets its quiet time first
    assert.equal(done, false);
});

test("every verse has its words and where they're from", () => {
    for (const [key, verse] of Object.entries(VERSES)) {
        assert.ok(verse.text.length > 20, key);
        assert.match(verse.ref, /^[1-3]? ?[A-Z][a-z]+ \d+:\d+$/, key);
    }
});
