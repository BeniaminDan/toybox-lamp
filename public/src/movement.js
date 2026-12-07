import { clamp, turnTowards } from "./maths.js";

const ROOM = 30; // px each person keeps around them
const STUCK = 0.8; // seconds of pushing without getting anywhere before trying another way
export const BODY = 9; // px a person's body, for bumping into things

// How people get about: heading for a spot or wandering, going round houses, trees and rocks,
// finding another way when stuck, and keeping a little room from each other.
export class Movement {
    constructor(land, rng) {
        this.land = land;
        this.rng = rng;
        this.S = land.S;
    }

    // Heads for a spot, going round whatever is in the way.
    seek(p, x, y, speed, dt) {
        const dx = x - p.x;
        const dy = y - p.y;
        const d = Math.hypot(dx, dy) || 1;
        const [ux, uy] = this.#way(p, dx / d, dy / d, d);
        const want = Math.min(speed, d * 2);
        const k = Math.min(1, dt * 3);
        p.vx += (ux * want - p.vx) * k;
        p.vy += (uy * want - p.vy) * k;
    }

    // Wanders slowly, turning back in near the edge of the land.
    amble(p, speed, dt) {
        p.wander += (this.rng.next() - 0.5) * dt * 3;
        const margin = 60 * this.S;
        const { width, height } = this.land;
        if (p.x < margin || p.y < margin || p.x > width - margin || p.y > height - margin) {
            p.wander += turnTowards(p.wander, Math.atan2(height / 2 - p.y, width / 2 - p.x)) * Math.min(1, dt * 2);
        }
        const [ux, uy] = this.#way(p, Math.cos(p.wander), Math.sin(p.wander));
        p.wander = Math.atan2(uy, ux);
        const k = Math.min(1, dt);
        p.vx += (ux * speed - p.vx) * k;
        p.vy += (uy * speed - p.vy) * k;
    }

    // The way to go: round anything ahead, or, if they've been stuck against something for a
    // moment, off to one side for a little while to find another way.
    #way(p, ux, uy, upTo) {
        if (p.detour > 0) return [Math.cos(p.detourAngle), Math.sin(p.detourAngle)];
        return this.land.steer(p, ux, uy, BODY * this.S, upTo);
    }

    slow(p, keep) {
        p.vx *= keep;
        p.vy *= keep;
    }

    // Moves someone on by their speed, then out of anything they've walked into.
    step(p, dt) {
        if (p.inside || p.hidden) return;
        const pace = this.land.speedAt(p.x, p.y);
        // Measured from where they stood last frame, so being nudged back by others counts too.
        const [fromX, fromY] = [p.lastX ?? p.x, p.lastY ?? p.y];
        p.x += p.vx * dt * pace;
        p.y += p.vy * dt * pace;
        this.land.collide(p, BODY * this.S);
        this.#unstick(p, Math.hypot(p.vx, p.vy) * dt * pace, Math.hypot(p.x - fromX, p.y - fromY), dt);
        [p.lastX, p.lastY] = [p.x, p.y];
        if (Math.hypot(p.vx, p.vy) > 3 * this.S) {
            p.moving = true;
            p.heading += turnTowards(p.heading, Math.atan2(p.vy, p.vx)) * clamp(dt * 8, 0, 1);
        }
    }

    // Someone pushing on but hardly moving is stuck against something: they turn to the
    // nearest side with room and walk that way for a moment, then try again.
    #unstick(p, meant, moved, dt) {
        p.detour = Math.max(0, (p.detour ?? 0) - dt);
        const pushing = meant > 4 * this.S * dt;
        p.stuck = pushing && moved < meant * 0.3 ? (p.stuck ?? 0) + dt : 0;
        if (p.stuck < STUCK) return;
        p.stuck = 0;
        p.detour = 0.9;
        // Turn further and further from the way they were going until there's room to walk.
        const ahead = Math.atan2(p.vy, p.vx);
        const side = this.rng.next() < 0.5 ? 1 : -1;
        const probe = 3 * BODY * this.S; // how far ahead to look for room
        for (const turn of [0.4, 0.6, 0.8, 1]) {
            for (const s of [side, -side]) {
                const a = ahead + s * turn * Math.PI;
                if (!this.land.clear(p.x + Math.cos(a) * probe, p.y + Math.sin(a) * probe, BODY * this.S)) continue;
                p.detourAngle = a;
                return;
            }
        }
        p.detourAngle = ahead + Math.PI;
    }

    // People keep a little room around them. Anyone `steady` (mid-conversation) stands their
    // ground, and everyone steps aside for you, so nobody gets jostled out of a conversation.
    spaceOut(people, you, steady, dt) {
        const room = ROOM * this.S;
        const size = room * 2;
        const grid = new Map();
        for (const p of people) {
            const key = Math.floor(p.x / size) * 100000 + Math.floor(p.y / size);
            if (!grid.has(key)) grid.set(key, []);
            grid.get(key).push(p);
        }
        for (const p of people) {
            if (steady(p)) continue;
            const gx = Math.floor(p.x / size);
            const gy = Math.floor(p.y / size);
            for (let x = gx - 1; x <= gx + 1; x++) {
                for (let y = gy - 1; y <= gy + 1; y++) {
                    for (const q of grid.get(x * 100000 + y) ?? []) {
                        if (q !== p) this.#pushApart(p, q, room, dt);
                    }
                }
            }
            this.#pushApart(p, you, room * 1.2, dt);
        }
    }

    #pushApart(p, q, room, dt) {
        const dx = p.x - q.x;
        const dy = p.y - q.y;
        const d2 = dx * dx + dy * dy;
        if (d2 > room * room || d2 === 0) return;
        const d = Math.sqrt(d2);
        const push = ((room - d) / room) * 60 * dt;
        p.x += (dx / d) * push;
        p.y += (dy / d) * push;
    }
}
