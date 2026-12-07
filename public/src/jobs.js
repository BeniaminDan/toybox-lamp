import { distance } from "./maths.js";

// The jobs of village life: fetching water, fishing, chopping wood, a turn at the market, or
// a while indoors. Each job is a trip: go, do it, come back.
export class Jobs {
    constructor(land, rng, move) {
        this.land = land;
        this.rng = rng;
        this.move = move;
        this.S = land.S;
    }

    // A job someone sets off to do, depending on where they live.
    choose(p) {
        const S = this.S;
        const village = p.village;
        const nation = this.land.nations[p.nation];
        const jobs = [];
        const water = this.#waterNear(village);
        if (water && distance(water, village) < 320 * S) jobs.push({ kind: "water", ...water, time: 3 });
        if (nation.lagoon) {
            const l = nation.lagoon;
            const a = Math.atan2(village.y - l.y, village.x - l.x) + this.rng.range(-0.6, 0.6);
            jobs.push({
                kind: "fish",
                x: l.x + Math.cos(a) * l.radius * 1.02,
                y: l.y + Math.sin(a) * l.radius * 1.02,
                look: l,
                time: this.rng.range(14, 24),
            });
        }
        const tree = this.#treeNear(village);
        if (tree && ["pine", "snowpine"].includes(tree.kind) && distance(tree, village) < 380 * S) {
            jobs.push({ kind: "wood", x: tree.x + tree.r, y: tree.y, look: tree, time: this.rng.range(8, 12) });
        }
        if (village.stalls) {
            const s = village.stalls[this.rng.int(0, village.stalls.length - 1)];
            jobs.push({
                kind: "market",
                x: s.x + Math.cos(s.angle) * 20 * S,
                y: s.y + Math.sin(s.angle) * 20 * S,
                look: s,
                time: this.rng.range(10, 18),
            });
        }
        const house = village.houses.reduce((a, b) => (distance(a, p) < distance(b, p) ? a : b));
        jobs.push({ kind: "indoors", x: house.x, y: house.y, house, time: this.rng.range(10, 25) });
        const job = jobs[this.rng.int(0, jobs.length - 1)];
        return { ...job, phase: "go" };
    }

    // Goes to the job, does it for a while, then comes home.
    work(p, dt) {
        const S = this.S;
        const job = p.task;
        if (job.phase === "go") {
            this.move.seek(p, job.x, job.y, 18 * S, dt);
            const arrived = job.house ? distance(p, job.house) < job.house.r + 16 * S : distance(p, job) < 12 * S;
            if (!arrived) return;
            job.phase = "do";
            p.hidden = job.kind === "indoors";
            return;
        }
        if (job.phase === "do") {
            this.move.slow(p, 0.8);
            if (job.look) p.heading = Math.atan2(job.look.y - p.y, job.look.x - p.x);
            job.time -= dt;
            if (job.time > 0) return;
            p.hidden = false;
            if (job.kind === "indoors" || job.kind === "market") {
                p.task = null;
                return;
            }
            job.phase = "back";
            return;
        }
        this.move.seek(p, p.home.x, p.home.y, 16 * S, dt);
        if (distance(p, p.home) < 30 * S) p.task = null;
    }

    // The nearest water and the nearest tree to a village, worked out once.
    #waterNear(village) {
        if (village.water === undefined) {
            const { land } = this;
            let best = null;
            let bestGap = Infinity;
            for (let i = 0; i < land.water.length; i++) {
                if (!land.water[i]) continue;
                const spot = {
                    x: ((i % land.cols) + 0.5) * land.cell,
                    y: (Math.floor(i / land.cols) + 0.5) * land.cell,
                };
                const gap = distance(spot, village);
                if (gap < bestGap) {
                    best = spot;
                    bestGap = gap;
                }
            }
            if (best) {
                // Stand on the bank, not in the river.
                const a = Math.atan2(village.y - best.y, village.x - best.x);
                best = {
                    x: best.x + Math.cos(a) * land.cell * 0.9,
                    y: best.y + Math.sin(a) * land.cell * 0.9,
                    look: best,
                };
            }
            village.water = best;
        }
        return village.water;
    }

    #treeNear(village) {
        if (village.tree === undefined) {
            village.tree = this.land.trees.reduce(
                (a, b) => (!a || distance(b, village) < distance(a, village) ? b : a),
                null,
            );
        }
        return village.tree;
    }
}
