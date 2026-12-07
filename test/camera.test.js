import { test } from "node:test";
import assert from "node:assert/strict";
import { Camera } from "../public/src/camera.js";

const land = { width: 3000, height: 2000 };

test("a point on screen and on the land turn into each other", () => {
    const cam = new Camera();
    cam.resize(400, 800);
    cam.reset({ x: 900, y: 700 });
    cam.zoom = 0.5;
    const spot = cam.toLand(120, 650);
    const [x, y] = cam.toScreen(spot.x, spot.y);
    assert.ok(Math.abs(x - 120) < 1e-9 && Math.abs(y - 650) < 1e-9);
});

test("close up, the view never goes past the edge of the land", () => {
    const cam = new Camera();
    cam.resize(400, 800);
    cam.reset({ x: 0, y: 0 });
    for (let i = 0; i < 200; i++) cam.update(0.05, { x: 5, y: 5 }, land, false);
    const view = cam.view();
    assert.ok(view.x0 > -0.5 && view.y0 > -0.5);
});

test("pulled back, the whole land is in view", () => {
    const cam = new Camera();
    cam.resize(400, 800);
    cam.reset({ x: 100, y: 100 });
    for (let i = 0; i < 200; i++) cam.update(0.05, { x: 100, y: 100 }, land, true);
    const view = cam.view();
    assert.ok(view.x0 <= 0.5 && view.y0 <= 0.5 && view.x1 >= land.width - 0.5 && view.y1 >= land.height - 0.5);
});
