import { clamp, lerp, ease } from "./maths.js";

const ZOOM_TIME = 1.2; // seconds to pull back to the whole land, or come back

// What the screen shows of the land: close up and following you, or pulled back over the whole
// land. Turns screen points into land points and back.
export class Camera {
    constructor() {
        this.width = 0;
        this.height = 0;
        this.reset({ x: 0, y: 0 });
    }

    resize(width, height) {
        this.width = width;
        this.height = height;
    }

    reset(at) {
        this.x = at.x;
        this.y = at.y;
        this.zoom = 1;
        this.zoomed = 0; // 0 following you, 1 showing the whole land
    }

    update(dt, you, land, wantLand) {
        const { width, height } = this;
        this.zoomed = clamp(this.zoomed + (wantLand ? dt : -dt) / ZOOM_TIME, 0, 1);
        const pulled = ease(this.zoomed);
        const fit = Math.min(width / land.width, height / land.height) * 0.94;
        this.zoom = lerp(1, fit, pulled);
        // Head for you (or the middle of the land), but never show past its edges.
        const halfW = width / 2 / this.zoom;
        const halfH = height / 2 / this.zoom;
        const x = clamp(lerp(you.x, land.width / 2, pulled), halfW, land.width - halfW);
        const y = clamp(lerp(you.y, land.height / 2, pulled), halfH, land.height - halfH);
        const k = Math.min(1, dt * 4);
        this.x += ((halfW * 2 > land.width ? land.width / 2 : x) - this.x) * k;
        this.y += ((halfH * 2 > land.height ? land.height / 2 : y) - this.y) * k;
    }

    toLand(x, y) {
        return { x: (x - this.width / 2) / this.zoom + this.x, y: (y - this.height / 2) / this.zoom + this.y };
    }

    toScreen(x, y) {
        return [(x - this.x) * this.zoom + this.width / 2, (y - this.y) * this.zoom + this.height / 2];
    }

    // The part of the land on screen, with `margin` screen px to spare all round.
    view(margin = 0) {
        const a = this.toLand(-margin, -margin);
        const b = this.toLand(this.width + margin, this.height + margin);
        return { x0: a.x, y0: a.y, x1: b.x, y1: b.y };
    }

    // Draws in land coordinates from here on.
    apply(ctx) {
        ctx.translate(this.width / 2, this.height / 2);
        ctx.scale(this.zoom, this.zoom);
        ctx.translate(-this.x, -this.y);
    }
}
