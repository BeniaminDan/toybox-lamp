import { turnTowards, clamp } from "./maths.js";
import { BODY } from "./movement.js";

const WALK = 100; // px a second, your top speed on open ground

// You: you walk towards a point and stop when you get there.
export class Walker {
    constructor(x, y) {
        Object.assign(this, { x, y, vx: 0, vy: 0, heading: -Math.PI / 2, moving: false, role: "you", phase: 0 });
    }

    update(dt, target, land) {
        const S = land.S;
        const dx = target ? target.x - this.x : 0;
        const dy = target ? target.y - this.y : 0;
        const gap = Math.hypot(dx, dy);
        const speed = gap < 10 * S ? 0 : Math.min(WALK * S * land.speedAt(this.x, this.y), gap * 2.5);
        // Round houses, trees and rocks rather than into them.
        const [ux, uy] = gap ? land.steer(this, dx / gap, dy / gap, BODY * S, gap) : [0, 0];
        // Brake harder than you speed up, so you stop where you mean to.
        const k = Math.min(1, dt * (speed < Math.hypot(this.vx, this.vy) ? 10 : 4));
        this.vx += (ux * speed - this.vx) * k;
        this.vy += (uy * speed - this.vy) * k;
        this.x += this.vx * dt;
        this.y += this.vy * dt;
        land.collide(this, BODY * S);
        this.moving = Math.hypot(this.vx, this.vy) > 8 * S;
        if (this.moving) this.heading += turnTowards(this.heading, Math.atan2(this.vy, this.vx)) * clamp(dt * 8, 0, 1);
    }
}
