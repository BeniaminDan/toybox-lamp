import { TAU, clamp, distance } from "./maths.js";
import { seeded } from "./random.js";
import { KINDS, OTHER_KINDS } from "./nations.js";

const AREA = 820; // px; each nation is roughly this many px across, times S
const CELL = 36; // px; the land is laid out on a grid this fine, times S
const WADE = 0.45; // speed in water, compared with on land
const ON_PATH = 1.25; // speed on a path
const AHEAD = 46; // px walkers look ahead for things in their way, times S
const EDGE = 0.6; // cells at the edge of the land that nobody walks on
const GRID = 2; // cells per square of the grid houses, trees and rocks are filed in, to find them quickly

// The land: nations with borders of rivers, bridges where nations meet, villages joined by
// paths, trees and rocks. Laid out from a seed, so the same seed gives the same land.
const gridKey = (gx, gy) => gx * 100000 + gy;

export class Land {
    #found = []; // scratch list for #near
    constructor({ nations, S, seed }) {
        this.S = S;
        this.cell = CELL * S;
        const rng = seeded(seed);
        this.width = Math.sqrt(nations * (AREA * S) ** 2 * 1.5);
        this.height = this.width / 1.5;
        this.cols = Math.ceil(this.width / this.cell);
        this.rows = Math.ceil(this.height / this.cell);

        this.nations = this.#placeNations(rng, nations);
        this.owner = this.#divide(rng);
        this.water = new Uint8Array(this.cols * this.rows);
        this.path = new Uint8Array(this.cols * this.rows);
        this.bridges = [];
        this.villages = [];
        this.houses = [];
        this.trees = [];
        this.rocks = [];
        this.posts = [];
        this.stalls = [];
        this.boats = [];
        this.paths = [];
        this.#riversAndBridges();
        this.#lagoons(rng);
        for (const nation of this.nations) this.#placeVillages(rng, nation);
        this.#placePaths(rng);
        this.#placeTrees(rng);
        this.start = this.#startSpot();
        this.#indexObstacles();
    }

    // ---- Looking things up ----

    index(x, y) {
        const col = clamp(Math.floor(x / this.cell), 0, this.cols - 1);
        const row = clamp(Math.floor(y / this.cell), 0, this.rows - 1);
        return row * this.cols + col;
    }

    nationAt(x, y) {
        return this.nations[this.owner[this.index(x, y)]];
    }

    isWater(x, y) {
        return this.water[this.index(x, y)] === 1;
    }

    speedAt(x, y) {
        const i = this.index(x, y);
        if (this.water[i]) return WADE;
        return this.path[i] ? ON_PATH : 1;
    }

    // Pushes a moving body out of houses, trees and rocks, and keeps it on the land.
    collide(body, radius) {
        for (const o of this.#near(body.x, body.y)) {
            const dx = body.x - o.x;
            const dy = body.y - o.y;
            const reach = radius + o.solid;
            const d2 = dx * dx + dy * dy;
            if (d2 >= reach * reach || d2 === 0) continue;
            const d = Math.sqrt(d2);
            body.x = o.x + (dx / d) * reach;
            body.y = o.y + (dy / d) * reach;
        }
        const edge = this.cell * EDGE;
        body.x = clamp(body.x, edge, this.width - edge);
        body.y = clamp(body.y, edge, this.height - edge);
    }

    // Bends a direction of travel (a unit vector) round the nearest house, tree or rock in the
    // way, so walkers go round things instead of pressing into them. Anything at or beyond
    // `upTo` px is left alone, so someone can still walk up to the house they're going into.
    steer(body, dirX, dirY, radius, upTo = Infinity) {
        const ahead = AHEAD * this.S;
        let near = null;
        for (const o of this.#near(body.x, body.y)) {
            const cx = o.x - body.x;
            const cy = o.y - body.y;
            const along = cx * dirX + cy * dirY; // how far ahead it is
            const room = o.solid + radius + 3 * this.S;
            if (along <= 0 || along > ahead + room || along + o.solid * 0.5 > upTo) continue;
            const sx = cx - along * dirX; // how far its middle is from our line
            const sy = cy - along * dirY;
            const across = Math.hypot(sx, sy);
            if (across >= room || (near && along >= near.along)) continue;
            near = { cx, cy, sx, sy, across, room, along };
        }
        if (!near) return [dirX, dirY];
        const gap = Math.hypot(near.cx, near.cy);
        if (gap < near.room + 6 * this.S) {
            // Right up against it: walk round its edge, on the side nearer the way you're going,
            // easing a little outwards.
            const [ox, oy] = [near.cx / gap, near.cy / gap];
            let [tx, ty] = -oy * dirX + ox * dirY >= 0 ? [-oy, ox] : [oy, -ox];
            // That side blocked by the edge of the land? Go round the other way.
            if (!this.#roomAt(body.x + tx * near.room, body.y + ty * near.room, radius)) [tx, ty] = [-tx, -ty];
            const n = Math.hypot(tx - ox * 0.25, ty - oy * 0.25);
            return [(tx - ox * 0.25) / n, (ty - oy * 0.25) / n];
        }
        // Lean away from the side its middle is on; dead ahead, go left.
        const [ax, ay] = near.across > 0.01 ? [-near.sx / near.across, -near.sy / near.across] : [dirY, -dirX];
        const lean = 2 * (1 - near.across / near.room) * (1 - 0.5 * Math.min(1, near.along / (ahead + near.room)));
        const nx = dirX + ax * lean;
        const ny = dirY + ay * lean;
        const n = Math.hypot(nx, ny);
        return [nx / n, ny / n];
    }

    // Whether a body fits at x, y without going off the land.
    #roomAt(x, y, radius) {
        const edge = this.cell * EDGE + radius;
        return x > edge && y > edge && x < this.width - edge && y < this.height - edge;
    }

    // Whether a body fits at x, y: on the land and clear of houses, trees and rocks.
    clear(x, y, radius) {
        if (!this.#roomAt(x, y, radius)) return false;
        return this.#near(x, y).every((o) => Math.hypot(x - o.x, y - o.y) >= o.solid + radius);
    }

    // The houses, trees and rocks filed in the grid squares round a point. The same list is
    // handed back each time, so use it before asking again.
    #near(x, y) {
        const found = this.#found;
        found.length = 0;
        const size = this.cell * GRID;
        const bx = Math.floor(x / size);
        const by = Math.floor(y / size);
        for (let gx = bx - 1; gx <= bx + 1; gx++) {
            for (let gy = by - 1; gy <= by + 1; gy++) {
                const filed = this.obstacles.get(gridKey(gx, gy));
                if (filed) for (const o of filed) found.push(o);
            }
        }
        return found;
    }

    // A clear spot in a nation, at least `gap` px from its villages.
    spotIn(nation, rng, gap) {
        for (let i = 0; i < 200; i++) {
            const c = nation.cells[Math.floor(rng.next() * nation.cells.length)];
            const x = ((c % this.cols) + rng.next()) * this.cell;
            const y = (Math.floor(c / this.cols) + rng.next()) * this.cell;
            if (this.water[c] || this.#nearWater(c, 1)) continue;
            if (this.villages.every((v) => distance(v, { x, y }) > gap)) return { x, y };
        }
        return { ...nation.centre };
    }

    // ---- Laying out ----

    #placeNations(rng, count) {
        const kinds = ["meadows", ...OTHER_KINDS.slice(0, count - 1)];
        const centres = [];
        // Spread the centres out: each new one is the best of several random tries.
        for (let n = 0; n < count; n++) {
            let best = null;
            let bestGap = -1;
            for (let i = 0; i < 30; i++) {
                const p = { x: this.width * rng.range(0.14, 0.86), y: this.height * rng.range(0.16, 0.84) };
                const gap = Math.min(...centres.map((c) => distance(c, p)), Infinity);
                if (gap > bestGap) {
                    best = p;
                    bestGap = gap;
                }
            }
            centres.push(best);
        }
        // You start in the Meadows, nearest the middle.
        const middle = { x: this.width / 2, y: this.height / 2 };
        centres.sort((a, b) => distance(a, middle) - distance(b, middle));
        return centres.map((centre, index) => {
            const kind = KINDS[kinds[index]];
            return { index, kind, name: kind.name, centre, cells: [], villages: [], people: 0 };
        });
    }

    // Each cell belongs to the nearest nation centre, measured through a gentle wobble so the
    // borders wander like real ones.
    #divide(rng) {
        const owner = new Uint8Array(this.cols * this.rows);
        const [a, b, c] = [rng.range(0, TAU), rng.range(0, TAU), rng.range(0, TAU)];
        const S = this.S;
        for (let row = 0; row < this.rows; row++) {
            for (let col = 0; col < this.cols; col++) {
                const x = (col + 0.5) * this.cell;
                const y = (row + 0.5) * this.cell;
                const wx = x + Math.sin((y * 0.004) / S + a) * 70 * S + Math.sin((x * 0.011) / S + c) * 24 * S;
                const wy = y + Math.sin((x * 0.0045) / S + b) * 70 * S + Math.sin((y * 0.012) / S + a) * 24 * S;
                let best = 0;
                let bestD = Infinity;
                for (const n of this.nations) {
                    const d = (n.centre.x - wx) ** 2 + (n.centre.y - wy) ** 2;
                    if (d < bestD) {
                        bestD = d;
                        best = n.index;
                    }
                }
                owner[row * this.cols + col] = best;
                this.nations[best].cells.push(row * this.cols + col);
            }
        }
        return owner;
    }

    // A river runs along every border; each pair of neighbouring nations gets a bridge or two,
    // placed where the border is nearest the line between their centres.
    #riversAndBridges() {
        const crossings = new Map();
        for (let row = 0; row < this.rows; row++) {
            for (let col = 0; col < this.cols; col++) {
                const i = row * this.cols + col;
                const here = this.owner[i];
                for (const j of [col + 1 < this.cols ? i + 1 : -1, row + 1 < this.rows ? i + this.cols : -1]) {
                    if (j < 0 || this.owner[j] === here) continue;
                    this.water[i] = 1;
                    const pair = [here, this.owner[j]].sort().join("-");
                    if (!crossings.has(pair)) crossings.set(pair, []);
                    crossings.get(pair).push(i);
                }
            }
        }
        for (const [pair, cells] of crossings) {
            const [a, b] = pair.split("-").map((n) => this.nations[n]);
            const middle = { x: (a.centre.x + b.centre.x) / 2, y: (a.centre.y + b.centre.y) / 2 };
            const at = (c) => ({
                x: ((c % this.cols) + 0.5) * this.cell,
                y: (Math.floor(c / this.cols) + 0.5) * this.cell,
            });
            const byGap = [...cells].sort((p, q) => distance(at(p), middle) - distance(at(q), middle));
            const chosen = [byGap[0]];
            if (cells.length > 18) {
                const far = byGap.find((c) => distance(at(c), at(byGap[0])) > this.cell * 9);
                if (far !== undefined) chosen.push(far);
            }
            for (const c of chosen) {
                this.water[c] = 0;
                const angle = Math.atan2(b.centre.y - a.centre.y, b.centre.x - a.centre.x);
                this.bridges.push({ ...at(c), angle, nations: [a.index, b.index] });
            }
        }
    }

    // The Coast has a lagoon, with a couple of boats tied up at its edge.
    #lagoons(rng) {
        for (const nation of this.nations) {
            if (!nation.kind.lagoon) continue;
            const centre = {
                x: nation.centre.x + rng.range(-90, 90) * this.S,
                y: nation.centre.y + rng.range(-60, 60) * this.S,
            };
            const radius = this.cell * 3.4;
            for (const c of nation.cells) {
                const x = ((c % this.cols) + 0.5) * this.cell;
                const y = (Math.floor(c / this.cols) + 0.5) * this.cell;
                const wobble = 1 + Math.sin(Math.atan2(y - centre.y, x - centre.x) * 3) * 0.15;
                if (distance({ x, y }, centre) < radius * wobble) this.water[c] = 1;
            }
            for (let k = 0; k < 2; k++) {
                const a = rng.range(0, TAU);
                this.boats.push({
                    x: centre.x + Math.cos(a) * radius * 0.75,
                    y: centre.y + Math.sin(a) * radius * 0.75,
                    angle: a + Math.PI / 2,
                });
            }
            nation.lagoon = { ...centre, radius };
        }
    }

    #nearWater(c, reach) {
        const col = c % this.cols;
        const row = Math.floor(c / this.cols);
        for (let dy = -reach; dy <= reach; dy++) {
            for (let dx = -reach; dx <= reach; dx++) {
                const x = col + dx;
                const y = row + dy;
                if (x < 0 || y < 0 || x >= this.cols || y >= this.rows) return true;
                if (this.water[y * this.cols + x]) return true;
            }
        }
        return false;
    }

    #placeVillages(rng, nation) {
        const S = this.S;
        const town = nation.kind.town;
        const count = town ? 3 : clamp(Math.round(nation.cells.length / 110), 3, 5);
        for (let tries = 0; tries < 400 && nation.villages.length < count; tries++) {
            const c = nation.cells[Math.floor(rng.next() * nation.cells.length)];
            if (this.#nearWater(c, 3)) continue;
            const spot = { x: ((c % this.cols) + 0.5) * this.cell, y: (Math.floor(c / this.cols) + 0.5) * this.cell };
            if (this.villages.some((v) => distance(v, spot) < 250 * S)) continue;
            const village = { ...spot, nation: nation.index, houses: [], big: town && nation.villages.length === 0 };
            this.#buildHouses(rng, village, nation.kind);
            nation.villages.push(village);
            this.villages.push(village);
        }
    }

    #buildHouses(rng, village, kind) {
        const S = this.S;
        const add = (x, y, r, angle) => {
            const house = { x, y, r, angle, kind: kind.house, nation: village.nation };
            village.houses.push(house);
            this.houses.push(house);
        };
        if (village.big) {
            // A town square: houses in a ring of streets, with lamps at the corners.
            const gap = 66 * S;
            for (let gx = -1; gx <= 1; gx++) {
                for (let gy = -1; gy <= 1; gy++) {
                    if (gx === 0 && gy === 0) continue;
                    add(
                        village.x + gx * gap * 1.15,
                        village.y + gy * gap,
                        rng.range(21, 26) * S,
                        rng.range(-0.15, 0.15),
                    );
                }
            }
            for (const [dx, dy] of [
                [-1, -1],
                [1, -1],
                [-1, 1],
                [1, 1],
            ]) {
                this.posts.push({ x: village.x + dx * gap * 0.55, y: village.y + dy * gap * 0.5 });
            }
            // Market stalls round the middle of the square.
            for (let i = 0; i < 4; i++) {
                const a = (i / 4) * TAU + Math.PI / 4;
                const stall = {
                    x: village.x + Math.cos(a) * 26 * S,
                    y: village.y + Math.sin(a) * 22 * S,
                    angle: a,
                    colour: i,
                };
                this.stalls.push(stall);
                village.stalls = [...(village.stalls ?? []), stall];
            }
            return;
        }
        const n = rng.int(3, 6);
        const turn = rng.range(0, TAU);
        for (let i = 0; i < n; i++) {
            const a = turn + (i / n) * TAU + rng.range(-0.25, 0.25);
            const d = rng.range(56, 80) * S;
            add(village.x + Math.cos(a) * d, village.y + Math.sin(a) * d, rng.range(19, 26) * S, a);
        }
        if (kind.town || rng.chance(0.5)) {
            this.posts.push({ x: village.x + rng.range(-20, 20) * S, y: village.y + rng.range(-20, 20) * S });
        }
    }

    // Paths join each nation's villages to one another and to its bridges.
    #placePaths(rng) {
        for (const nation of this.nations) {
            const stops = [...nation.villages, ...this.bridges.filter((b) => b.nations.includes(nation.index))];
            if (stops.length < 2) continue;
            const joined = [stops[0]];
            const left = stops.slice(1);
            while (left.length) {
                let best = null;
                for (const a of joined) {
                    for (const b of left) {
                        const d = distance(a, b);
                        if (!best || d < best.d) best = { a, b, d };
                    }
                }
                left.splice(left.indexOf(best.b), 1);
                joined.push(best.b);
                this.#lay(rng, best.a, best.b);
            }
        }
    }

    #lay(rng, a, b) {
        const bend = rng.range(-0.18, 0.18);
        const c = { x: (a.x + b.x) / 2 - (b.y - a.y) * bend, y: (a.y + b.y) / 2 + (b.x - a.x) * bend };
        this.paths.push({ a, b, c });
        const steps = Math.ceil(distance(a, b) / (this.cell / 3));
        for (let s = 0; s <= steps; s++) {
            const t = s / steps;
            const x = (1 - t) ** 2 * a.x + 2 * (1 - t) * t * c.x + t * t * b.x;
            const y = (1 - t) ** 2 * a.y + 2 * (1 - t) * t * c.y + t * t * b.y;
            this.path[this.index(x, y)] = 1;
        }
    }

    #placeTrees(rng) {
        const S = this.S;
        const clearOf = (x, y, gap) =>
            this.villages.every((v) => distance(v, { x, y }) > 110 * S) &&
            this.bridges.every((b) => distance(b, { x, y }) > gap) &&
            this.houses.every((h) => distance(h, { x, y }) > h.r + gap * 0.6);
        for (const nation of this.nations) {
            const { kind } = nation;
            const add = (list, count, make) => {
                for (let i = 0; i < count; i++) {
                    const c = nation.cells[Math.floor(rng.next() * nation.cells.length)];
                    if (this.water[c] || this.path[c]) continue;
                    const x = ((c % this.cols) + rng.next()) * this.cell;
                    const y = (Math.floor(c / this.cols) + rng.next()) * this.cell;
                    if (clearOf(x, y, 40 * S)) list.push(make(x, y));
                }
            };
            add(this.trees, Math.round(nation.cells.length * kind.treeDensity), (x, y) => ({
                x,
                y,
                r: rng.range(14, 26) * S,
                kind: kind.trees[Math.floor(rng.next() * kind.trees.length)],
            }));
            if (kind.rocks) {
                add(this.rocks, Math.round(nation.cells.length * kind.rocks), (x, y) => ({
                    x,
                    y,
                    r: rng.range(9, 22) * S,
                }));
            }
        }
    }

    #startSpot() {
        const home = this.nations[0];
        const first = home.villages[0] ?? home.centre;
        const a = Math.atan2(home.centre.y - first.y, home.centre.x - first.x) || 0;
        return { x: first.x + Math.cos(a) * 130 * this.S, y: first.y + Math.sin(a) * 130 * this.S };
    }

    // Houses, rocks and tree trunks are solid; they're filed in a coarse grid for quick lookups.
    #indexObstacles() {
        const size = this.cell * GRID;
        this.obstacles = new Map();
        const file = (x, y, solid) => {
            const key = gridKey(Math.floor(x / size), Math.floor(y / size));
            if (!this.obstacles.has(key)) this.obstacles.set(key, []);
            this.obstacles.get(key).push({ x, y, solid });
        };
        for (const h of this.houses) file(h.x, h.y, h.r * 0.95);
        for (const r of this.rocks) file(r.x, r.y, r.r);
        for (const t of this.trees) file(t.x, t.y, t.r * 0.35);
    }
}
