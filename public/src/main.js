import { Lamp } from "./lamp.js";
import { RATIO } from "./canvas.js";
import { clamp } from "./maths.js";

const canvas = document.getElementById("land");
const ctx = canvas.getContext("2d");
const game = new Lamp(document.body, canvas);

// Keeps the canvas as sharp as the screen, and tells the game its new size.
function fit() {
    canvas.width = Math.round(innerWidth * RATIO);
    canvas.height = Math.round(innerHeight * RATIO);
    game.resize(innerWidth, innerHeight);
}

let last = performance.now();
let failed = false;
function frame(now) {
    requestAnimationFrame(frame); // asked for first, so one bad frame can't stop the game for good
    // A long pause doesn't fling everything, and the first frame can be stamped a little before
    // the page started timing, which must not count as going back in time.
    const seconds = clamp((now - last) / 1000, 0, 0.05);
    last = now;
    ctx.setTransform(RATIO, 0, 0, RATIO, 0, 0);
    try {
        game.frame(seconds);
    } catch (error) {
        if (!failed) console.error(error); // once, not sixty times a second
        failed = true;
    }
}

addEventListener("resize", fit);
fit();
requestAnimationFrame(frame);
