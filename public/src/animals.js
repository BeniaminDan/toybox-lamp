import { TAU, clamp, distance, turnTowards } from "./maths.js";
import { shine } from "./light.js";

const SCARE = 80; // px from a person at which birds take off and sheep shuffle away

// The animals: sheep grazing in the Meadows, goats on the hills, birds pecking about who take
// off when anyone comes near, fireflies over the grass, fish jumping in the lagoon, and a
// dog in each nation who trots after someone carrying the light.
export class Animals {
    constructor(land, rng) {
        this.land = land;
        this.rng = rng;
        this.S = land.S;
        this.herds = []; // sheep and goats
        this.birds = [];
        this.flies = [];
        this.fish = [];
        this.dogs = [];
        for (const nation of land.nations) {
            const { kind } = nation;
            if (kind.name === "Meadows") for (let i = 0; i < 2; i++) this.#flock(nation, "sheep", rng.int(4, 7));
            if (kind.rocks) for (let i = 0; i < 2; i++) this.#flock(nation, "goat", rng.int(3, 5));
            for (let i = 0; i < 3; i++) this.#birds(nation);
            if (kind.flowers || kind.trees.includes("pine")) {
                for (let i = 0; i < 26; i++) {
                    this.flies.push({ ...land.spotIn(nation, rng, 0), phase: rng.range(0, TAU) });
                }
            }
            const home = nation.villages[0] ?? nation.centre;
            this.dogs.push({
                x: home.x + 40 * this.S,
                y: home.y,
                vx: 0,
                vy: 0,
                heading: 0,
                home,
                follow: null,
                wag: 0,
                phase: 0,
            });
        }
    }

    #flock(nation, kind, count) {
        const centre = this.land.spotIn(nation, this.rng, 160 * this.S);
        const flock = { centre, drift: this.rng.range(0, TAU) };
        for (let i = 0; i < count; i++) {
            this.herds.push({
                kind,
                flock,
                x: centre.x + this.rng.range(-40, 40) * this.S,
                y: centre.y + this.rng.range(-40, 40) * this.S,
                vx: 0,
                vy: 0,
                heading: this.rng.range(0, TAU),
                size: this.rng.range(0.85, 1.15),
                phase: this.rng.range(0, TAU),
            });
        }
    }

    #birds(nation) {
        const spot = this.land.spotIn(nation, this.rng, 120 * this.S);
        for (let i = 0; i < 4; i++) {
            this.birds.push({
                x: spot.x + this.rng.range(-25, 25) * this.S,
                y: spot.y + this.rng.range(-25, 25) * this.S,
                nation,
                flying: 0, // seconds left in the air
                vx: 0,
                vy: 0,
                heading: this.rng.range(0, TAU),
                peck: this.rng.range(0, TAU),
            });
        }
    }

    update(dt, { you, people, weather, time }) {
        const walkers = [you, ...people.filter((p) => p.moving)];
        for (const a of this.herds) this.#graze(a, walkers, dt, time);
        for (const b of this.birds) this.#peck(b, walkers, weather, dt);
        this.#jump(dt);
        for (const dog of this.dogs) this.#trot(dog, people, dt);
    }

    // Sheep and goats graze round a slowly wandering middle, and shuffle away from walkers.
    #graze(a, walkers, dt, time) {
        const S = this.S;
        const f = a.flock;
        f.drift += (this.rng.next() - 0.5) * dt * 0.2;
        const tx = f.centre.x + Math.cos(time * 0.05 + f.drift) * 30 * S;
        const ty = f.centre.y + Math.sin(time * 0.04 + f.drift) * 30 * S;
        let ax = (tx - a.x) * 0.15 + Math.cos(time * 0.3 + a.phase) * 4 * S;
        let ay = (ty - a.y) * 0.15 + Math.sin(time * 0.27 + a.phase) * 4 * S;
        for (const w of walkers) {
            const d = distance(w, a);
            if (d < SCARE * S && d > 0) {
                ax += ((a.x - w.x) / d) * 60 * S;
                ay += ((a.y - w.y) / d) * 60 * S;
            }
        }
        a.vx += (ax - a.vx) * Math.min(1, dt * 2);
        a.vy += (ay - a.vy) * Math.min(1, dt * 2);
        a.x += a.vx * dt;
        a.y += a.vy * dt;
        this.land.collide(a, 8 * S);
        if (Math.hypot(a.vx, a.vy) > 3 * S) {
            a.heading += turnTowards(a.heading, Math.atan2(a.vy, a.vx)) * clamp(dt * 4, 0, 1);
        }
    }

    // Birds peck about; anyone coming near sends them up, and they land somewhere else.
    #peck(b, walkers, weather, dt) {
        const S = this.S;
        if (b.flying > 0) {
            b.flying -= dt;
            b.x += b.vx * dt;
            b.y += b.vy * dt;
            if (b.flying <= 0) Object.assign(b, this.land.spotIn(b.nation, this.rng, 100 * S), { vx: 0, vy: 0 });
            return;
        }
        b.peck += dt * 6;
        const reach = SCARE * S;
        const scared = walkers.some(
            (w) => Math.abs(w.x - b.x) < reach && Math.abs(w.y - b.y) < reach && distance(w, b) < reach,
        );
        if (scared || weather.at(b.x, b.y) > 0.5) {
            const a = this.rng.range(0, TAU);
            b.flying = this.rng.range(3, 5);
            b.vx = Math.cos(a) * 240 * S;
            b.vy = Math.sin(a) * 240 * S;
            b.heading = a;
        }
    }

    // A fish jumps in a lagoon now and then.
    #jump(dt) {
        this.fish = this.fish.filter((f) => (f.age += dt) < 1);
        for (const nation of this.land.nations) {
            if (!nation.lagoon || this.rng.next() > dt * 0.6) continue;
            const a = this.rng.range(0, TAU);
            const d = this.rng.range(0, 0.7) * nation.lagoon.radius;
            this.fish.push({
                x: nation.lagoon.x + Math.cos(a) * d,
                y: nation.lagoon.y + Math.sin(a) * d,
                dir: this.rng.range(0, TAU),
                age: 0,
            });
        }
    }

    // Each dog trots after someone carrying the light for a while, then wanders home.
    #trot(dog, people, dt) {
        const S = this.S;
        if (!dog.follow || this.rng.next() < dt * 0.02) {
            const friend = people.find((p) => p.carrying && p.moving && distance(p, dog) < 140 * S);
            dog.follow = friend ?? null;
        }
        const target = dog.follow ?? dog.home;
        const gap = distance(dog, target);
        const speed = gap > 34 * S ? Math.min(70 * S, gap) : 0;
        const tx = gap ? ((target.x - dog.x) / gap) * speed : 0;
        const ty = gap ? ((target.y - dog.y) / gap) * speed : 0;
        dog.vx += (tx - dog.vx) * Math.min(1, dt * 3);
        dog.vy += (ty - dog.vy) * Math.min(1, dt * 3);
        dog.x += dog.vx * dt;
        dog.y += dog.vy * dt;
        this.land.collide(dog, 7 * S);
        if (Math.hypot(dog.vx, dog.vy) > 4 * S) dog.heading = Math.atan2(dog.vy, dog.vx);
        dog.wag += dt * (dog.follow ? 18 : 6);
    }

    // Under the night: sheep, goats, dogs and birds on the ground.
    draw(ctx, { inView, time, close }) {
        const S = this.S;
        if (!close) {
            // From far away a flock is a scatter of pale dots; dogs and birds are too small to see.
            ctx.fillStyle = "#e8e1d4";
            ctx.beginPath();
            for (const a of this.herds) {
                if (!inView(a)) continue;
                ctx.moveTo(a.x + 6 * S, a.y);
                ctx.arc(a.x, a.y, 6 * S, 0, TAU);
            }
            ctx.fill();
            return;
        }
        for (const a of this.herds) if (inView(a)) (a.kind === "sheep" ? sheep : goat)(ctx, a, S * a.size, time);
        for (const dog of this.dogs) if (inView(dog)) drawDog(ctx, dog, S);
        for (const b of this.birds) if (inView(b) && b.flying <= 0) bird(ctx, b, S, false);
    }

    // Over the night: things that glow, or are up in the air.
    drawAbove(ctx, { inView, time, close }) {
        if (!close) return;
        const S = this.S;
        for (const f of this.flies) {
            if (!inView(f)) continue;
            const x = f.x + Math.sin(time * 0.7 + f.phase) * 18 * S;
            const y = f.y + Math.cos(time * 0.5 + f.phase * 2) * 12 * S;
            const blink = Math.max(0, Math.sin(time * 1.6 + f.phase * 3));
            shine(ctx, x, y, 7 * S, "220,255,150", blink * 0.9);
        }
        for (const b of this.birds) if (inView(b) && b.flying > 0) bird(ctx, b, S, true, time);
        for (const f of this.fish) {
            if (!inView(f)) continue;
            const t = f.age;
            const x = f.x + Math.cos(f.dir) * t * 22 * S;
            const y = f.y + Math.sin(f.dir) * t * 22 * S - Math.sin(t * Math.PI) * 14 * S;
            ctx.strokeStyle = `rgba(220,235,255,${1 - t})`;
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.arc(f.x, f.y, (4 + t * 14) * S, 0, TAU);
            ctx.stroke();
            if (t < 0.85) {
                ctx.fillStyle = "#c9d6e2";
                ctx.beginPath();
                ctx.ellipse(x, y, 4.5 * S, 1.8 * S, f.dir, 0, TAU);
                ctx.fill();
            }
        }
    }
}

function blob(ctx, x, y, r, colour) {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
}

function sheep(ctx, a, k, time) {
    ctx.save();
    ctx.translate(a.x, a.y);
    blob(ctx, 2 * k, 3 * k, 8 * k, "rgba(0,0,0,0.25)");
    ctx.rotate(a.heading);
    const bob = Math.sin(time * 2 + a.phase) * 0.6 * k;
    blob(ctx, 8 * k + bob, 0, 3.4 * k, "#2a2622");
    for (const [dx, dy, r] of [
        [-3, -3, 4.6],
        [-3, 3, 4.6],
        [2, -2.6, 4.4],
        [2, 2.6, 4.4],
        [0, 0, 5],
    ]) {
        blob(ctx, dx * k, dy * k, r * k, "#ece5d6");
    }
    blob(ctx, -1 * k, -1 * k, 2.6 * k, "#f7f2e8");
    ctx.restore();
}

function goat(ctx, a, k) {
    ctx.save();
    ctx.translate(a.x, a.y);
    blob(ctx, 2 * k, 3 * k, 7 * k, "rgba(0,0,0,0.25)");
    ctx.rotate(a.heading);
    ctx.fillStyle = "#9a8670";
    ctx.beginPath();
    ctx.ellipse(0, 0, 7 * k, 4.4 * k, 0, 0, TAU);
    ctx.fill();
    blob(ctx, 7 * k, 0, 2.8 * k, "#7d6a56");
    ctx.strokeStyle = "#d8cdbd";
    ctx.lineWidth = 1.2 * k;
    ctx.beginPath();
    ctx.moveTo(7 * k, -1.5 * k);
    ctx.lineTo(4 * k, -3.6 * k);
    ctx.moveTo(7 * k, 1.5 * k);
    ctx.lineTo(4 * k, 3.6 * k);
    ctx.stroke();
    ctx.restore();
}

function drawDog(ctx, dog, S) {
    ctx.save();
    ctx.translate(dog.x, dog.y);
    blob(ctx, 2 * S, 3 * S, 8 * S, "rgba(0,0,0,0.25)");
    ctx.rotate(dog.heading);
    ctx.strokeStyle = "#1d1b2a";
    ctx.lineWidth = 2.4 * S;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-7 * S, 0);
    ctx.lineTo(-12 * S, Math.sin(dog.wag) * 4 * S);
    ctx.stroke();
    ctx.fillStyle = "#1d1b2a";
    ctx.beginPath();
    ctx.ellipse(-1 * S, 0, 8 * S, 4.4 * S, 0, 0, TAU);
    ctx.fill();
    blob(ctx, 5 * S, 0, 3 * S, "#f4efe6");
    blob(ctx, 8 * S, 0, 3.4 * S, "#1d1b2a");
    ctx.restore();
}

function bird(ctx, b, S, flying, time = 0) {
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.heading);
    if (flying) {
        const flap = Math.sin(time * 18) * 3 * S;
        ctx.strokeStyle = "#2a2a30";
        ctx.lineWidth = 1.6 * S;
        ctx.beginPath();
        ctx.moveTo(-3 * S, -5 * S - flap);
        ctx.lineTo(1 * S, 0);
        ctx.lineTo(-3 * S, 5 * S + flap);
        ctx.stroke();
    } else {
        const peck = Math.max(0, Math.sin(b.peck)) * 1.5 * S;
        blob(ctx, 0, 0, 2.6 * S, "#5a4a3c");
        blob(ctx, 2.6 * S + peck, 0, 1.6 * S, "#4a3c30");
    }
    ctx.restore();
}
