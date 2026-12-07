import { TAU } from "./maths.js";

const PRINTS = 400; // footprints kept at once
const PRINT_LIFE = 7; // seconds a footprint takes to fade
const STEP = 14; // px between footprints

// Small marks of life: footprints in snow and sand, rings where someone wades a river, smoke
// from chimneys, and a rowing boat out on each lagoon.
export class Effects {
    constructor(land, rng) {
        this.land = land;
        this.rng = rng;
        this.S = land.S;
        this.prints = [];
        this.rings = [];
        this.smoke = [];
        this.chimneys = land.houses.filter(
            (h) => ["cabin", "snowcabin", "stone", "tiled"].includes(h.kind) && rng.next() < 0.6,
        );
        this.boats = land.nations
            .filter((n) => n.lagoon)
            .map((n) => ({ lagoon: n.lagoon, angle: rng.range(0, TAU), speed: rng.range(0.05, 0.09), row: 0 }));
    }

    update(dt, walkers, time) {
        const S = this.S;
        for (const w of walkers) {
            if (!w.moving) continue;
            const kind = this.land.nationAt(w.x, w.y).kind;
            const wading = this.land.isWater(w.x, w.y);
            w.stride = (w.stride ?? 0) + Math.hypot(w.vx, w.vy) * dt;
            if (w.stride < STEP * S) continue;
            w.stride = 0;
            w.foot = -(w.foot ?? 1);
            if (wading) {
                this.rings.push({ x: w.x, y: w.y, age: 0 });
            } else if (kind.snow || kind.ripples || kind.lagoon) {
                const side = w.foot * 3.5 * S;
                this.prints.push({
                    x: w.x - Math.sin(w.heading) * side,
                    y: w.y + Math.cos(w.heading) * side,
                    angle: w.heading,
                    at: time,
                    snow: kind.snow,
                });
            }
        }
        if (this.prints.length > PRINTS) this.prints.splice(0, this.prints.length - PRINTS);
        this.prints = this.prints.filter((p) => time - p.at < PRINT_LIFE);
        this.rings = this.rings.filter((r) => (r.age += dt) < 1.4);
        for (const h of this.chimneys) {
            if (this.rng.next() < dt * 0.8) {
                this.smoke.push({ x: h.x + h.r * 0.4, y: h.y - h.r * 0.3, age: 0, drift: this.rng.range(-6, 6) });
            }
        }
        this.smoke = this.smoke.filter((s) => (s.age += dt) < 4);
        for (const boat of this.boats) {
            boat.angle += boat.speed * dt;
            boat.row += dt * 3;
        }
    }

    // On the ground, under everyone. From far away only the boats show.
    drawGround(ctx, { inView, time, close }) {
        const S = this.S;
        for (const p of close ? this.prints : []) {
            if (!inView(p)) continue;
            const fade = 1 - (time - p.at) / PRINT_LIFE;
            ctx.fillStyle = p.snow ? `rgba(110,130,160,${0.45 * fade})` : `rgba(70,45,20,${0.35 * fade})`;
            ctx.beginPath();
            ctx.ellipse(p.x, p.y, 2.6 * S, 1.6 * S, p.angle, 0, TAU);
            ctx.fill();
        }
        for (const r of close ? this.rings : []) {
            if (!inView(r)) continue;
            ctx.strokeStyle = `rgba(200,225,240,${0.5 * (1 - r.age / 1.4)})`;
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.arc(r.x, r.y, (6 + r.age * 16) * S, 0, TAU);
            ctx.stroke();
        }
        for (const boat of this.boats) {
            const b = this.#boatSpot(boat);
            if (inView(b)) rowingBoat(ctx, b, boat.row, S);
        }
    }

    // In the air, over the night: chimney smoke, too faint to see from far away.
    drawAir(ctx, { inView, close }) {
        const S = this.S;
        for (const s of close ? this.smoke : []) {
            if (!inView(s)) continue;
            const t = s.age / 4;
            ctx.fillStyle = `rgba(150,150,160,${0.25 * (1 - t)})`;
            ctx.beginPath();
            ctx.arc(s.x + s.drift * t * S + t * 14 * S, s.y - t * 40 * S, (3 + t * 9) * S, 0, TAU);
            ctx.fill();
        }
    }

    // Where each rowing boat is, with a lantern for its light.
    boatLights() {
        return this.boats.map((boat) => this.#boatSpot(boat));
    }

    #boatSpot(boat) {
        const { lagoon } = boat;
        const r = lagoon.radius * 0.55;
        return {
            x: lagoon.x + Math.cos(boat.angle) * r,
            y: lagoon.y + Math.sin(boat.angle) * r * 0.8,
            heading: boat.angle + Math.PI / 2,
        };
    }
}

function rowingBoat(ctx, b, row, S) {
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.heading);
    ctx.fillStyle = "rgba(0,0,0,0.25)";
    ctx.beginPath();
    ctx.ellipse(3 * S, 4 * S, 20 * S, 7 * S, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = "#8a5f3a";
    ctx.beginPath();
    ctx.ellipse(0, 0, 20 * S, 7 * S, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = "#6e4a2c";
    ctx.beginPath();
    ctx.ellipse(0, 0, 15 * S, 4.5 * S, 0, 0, TAU);
    ctx.fill();
    // Oars dipping in time.
    const dip = Math.sin(row) * 0.5;
    ctx.strokeStyle = "#c9a878";
    ctx.lineWidth = 1.6 * S;
    for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(0, side * 4 * S);
        ctx.lineTo(-6 * S + dip * 8 * S, side * 15 * S);
        ctx.stroke();
    }
    ctx.fillStyle = "#3e7cb1";
    ctx.beginPath();
    ctx.arc(0, 0, 4 * S, 0, TAU);
    ctx.fill();
    ctx.fillStyle = "#e8bf9a";
    ctx.beginPath();
    ctx.arc(1 * S, 0, 2.6 * S, 0, TAU);
    ctx.fill();
    ctx.fillStyle = "#ffd98a";
    ctx.fillRect(12 * S, -2 * S, 4 * S, 4 * S);
    ctx.restore();
}
