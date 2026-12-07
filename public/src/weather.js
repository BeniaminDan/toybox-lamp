import { TAU, clamp } from "./maths.js";

const CALM = [70, 130]; // seconds between storms over a nation
const RISE = 6; // seconds a storm takes to build, and to die away
const LAST = [18, 28]; // seconds it blows at full strength

function stormKind(kind) {
    if (kind.snow) return "snow";
    return kind.ripples ? "dust" : "rain";
}

// Now and then a storm passes over a nation: rain, or snow in the Snowfields, or dust in the
// Red Sands. While it blows, every light there shrinks and people go indoors.
export class Weather {
    constructor(land, rng) {
        this.land = land;
        this.rng = rng;
        this.storms = land.nations.map((nation) => ({
            nation,
            kind: stormKind(nation.kind),
            wait: rng.range(40, 110),
            age: -1,
            last: 0,
            strength: 0,
        }));
        this.particles = [];
    }

    update(dt) {
        for (const storm of this.storms) {
            if (storm.age < 0) {
                storm.wait -= dt;
                if (storm.wait <= 0) {
                    storm.age = 0;
                    storm.last = this.rng.range(...LAST);
                }
                continue;
            }
            storm.age += dt;
            const total = storm.last + RISE * 2;
            storm.strength = clamp(Math.min(storm.age, total - storm.age) / RISE, 0, 1);
            if (storm.age >= total) {
                storm.age = -1;
                storm.strength = 0;
                storm.wait = this.rng.range(...CALM);
            }
        }
    }

    // How hard it's storming at a spot, from 0 to 1.
    at(x, y) {
        return this.storms[this.land.nationAt(x, y).index].strength;
    }

    stormOver(nation) {
        return this.storms[nation.index];
    }

    // Rain, snow or dust across the screen while you're in it; light snow always falls in the
    // Snowfields. The drops are only for show, so they use Math.random, not the land's seed.
    draw(ctx, dt, width, height, nation, time) {
        const storm = this.stormOver(nation);
        const kind = storm.kind;
        const amount = kind === "snow" ? 0.25 + storm.strength * 0.75 : storm.strength;
        const wanted = Math.round(amount * (kind === "rain" ? 220 : 160));
        const range = (low, high) => low + Math.random() * (high - low);
        while (this.particles.length < wanted) {
            this.particles.push({ x: range(-40, width + 40), y: range(-height, 0), s: range(0.6, 1.4) });
        }
        if (this.particles.length > wanted) this.particles.length = wanted;

        // A tint over everything while it blows.
        const tint = { dust: "150,105,60", rain: "20,30,50" }[kind];
        if (tint && storm.strength > 0) {
            ctx.fillStyle = `rgba(${tint},${(kind === "dust" ? 0.22 : 0.18) * storm.strength})`;
            ctx.fillRect(0, 0, width, height);
        }

        // Every drop, flake or streak in one path, drawn at once.
        ctx.save();
        ctx.lineCap = "round";
        ctx.beginPath();
        for (const p of this.particles) {
            if (kind === "rain") {
                p.x += -90 * dt;
                p.y += 620 * p.s * dt;
                ctx.moveTo(p.x, p.y);
                ctx.lineTo(p.x + 4, p.y - 14 * p.s);
            } else if (kind === "snow") {
                p.x += (Math.sin(time + p.y / 50) * 20 - 30 * storm.strength) * dt;
                p.y += (30 + 50 * storm.strength) * p.s * dt;
                ctx.moveTo(p.x + 1.6 * p.s, p.y);
                ctx.arc(p.x, p.y, 1.6 * p.s, 0, TAU);
            } else {
                p.x += 420 * p.s * dt;
                p.y += Math.sin(time * 3 + p.x / 60) * 30 * dt;
                ctx.moveTo(p.x, p.y);
                ctx.lineTo(p.x - 18 * p.s, p.y);
            }
            // Gone off screen: back in at the top, or the left for dust.
            if (p.y > height + 20 || p.x > width + 60 || p.x < -60) {
                p.x = kind === "dust" ? range(-60, 0) : range(-40, width + 40);
                p.y = kind === "dust" ? range(0, height) : range(-60, -10);
            }
        }
        if (kind === "snow") {
            ctx.fillStyle = "rgba(240,246,255,0.8)";
            ctx.fill();
        } else {
            ctx.strokeStyle = kind === "rain" ? "rgba(190,210,240,0.45)" : "rgba(210,170,120,0.45)";
            ctx.lineWidth = kind === "rain" ? 1.2 : 1.4;
            ctx.stroke();
        }
        ctx.restore();
    }
}
