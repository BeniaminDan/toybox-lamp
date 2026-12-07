import { TAU } from "./maths.js";
import { RATIO } from "./canvas.js";
import { seeded } from "./random.js";
import { house, tree, rock, bridge, boat, post, stall } from "./paint.js";

const CHUNK = 512; // px of land per painted tile
const KEEP = 24; // close-up tiles kept painted at once
const FAR = 0.6; // screen pixels per px of land below which the small tiles are used
const FAR_SCALE = 0.5; // how finely the small tiles for the zoomed-out view are painted
const BLEED = 4; // px of land each tile is painted past its edges, so neighbours overlap with no seam

// Everything on the land that never moves, painted into tiles the first time they come into
// view and kept, so each frame only has to copy them.
export class Ground {
    constructor(land) {
        this.land = land;
        this.tiles = new Map();
        this.far = new Map(); // small tiles for the whole land, for the zoomed-out view; all kept
        this.items = new Map();
        // Each tile keeps a list of the paths and the things (houses, trees…) that touch it.
        const file = (list, value, x0, y0, x1, y1) => {
            for (let cx = Math.floor(x0 / CHUNK); cx <= Math.floor(x1 / CHUNK); cx++) {
                for (let cy = Math.floor(y0 / CHUNK); cy <= Math.floor(y1 / CHUNK); cy++) {
                    const key = `${cx},${cy}`;
                    if (!this.items.has(key)) this.items.set(key, { paths: [], things: [] });
                    this.items.get(key)[list].push(value);
                }
            }
        };
        const box = (x, y, r, draw) => file("things", draw, x - r - 12, y - r - 12, x + r + 12, y + r + 12);
        for (const p of land.paths) {
            const xs = [p.a.x, p.b.x, p.c.x];
            const ys = [p.a.y, p.b.y, p.c.y];
            file("paths", p, Math.min(...xs) - 20, Math.min(...ys) - 20, Math.max(...xs) + 20, Math.max(...ys) + 20);
        }
        const S = land.S;
        for (const b of land.bridges) box(b.x, b.y, land.cell * 1.2, (g) => bridge(g, b, land.cell));
        for (const b of land.boats) box(b.x, b.y, 24 * S, (g) => boat(g, b, S));
        for (const p of land.posts) box(p.x, p.y, 6 * S, (g) => post(g, p.x, p.y, S));
        for (const s of land.stalls) box(s.x, s.y, 16 * S, (g) => stall(g, s, S));
        for (const r of land.rocks) box(r.x, r.y, r.r, (g) => rock(g, r));
        for (const h of land.houses) box(h.x, h.y, h.r * 1.3, (g) => house(g, h));
        for (const t of land.trees) box(t.x, t.y, t.r * 1.2, (g) => tree(g, t));
    }

    // Paints a spot again next time it's seen, after something there has changed.
    refresh(x, y, r) {
        for (let cx = Math.floor((x - r) / CHUNK); cx <= Math.floor((x + r) / CHUNK); cx++) {
            for (let cy = Math.floor((y - r) / CHUNK); cy <= Math.floor((y + r) / CHUNK); cy++) {
                this.tiles.delete(`${cx},${cy}`);
                this.far.delete(`${cx},${cy}`);
            }
        }
    }

    // Copies the tiles in view; `view` is the visible part of the land. Zoomed out, small tiles
    // are used: the whole land can be in view, more than the close-up tiles kept.
    draw(ctx, view, zoom) {
        const count =
            (Math.floor(view.x1 / CHUNK) - Math.floor(view.x0 / CHUNK) + 1) *
            (Math.floor(view.y1 / CHUNK) - Math.floor(view.y0 / CHUNK) + 1);
        const far = zoom * RATIO < FAR || count > KEEP / 2;
        for (let cx = Math.floor(view.x0 / CHUNK); cx <= Math.floor(view.x1 / CHUNK); cx++) {
            for (let cy = Math.floor(view.y0 / CHUNK); cy <= Math.floor(view.y1 / CHUNK); cy++) {
                if (cx < 0 || cy < 0 || cx * CHUNK > this.land.width || cy * CHUNK > this.land.height) continue;
                const tile = far ? this.#farTile(cx, cy) : this.#tile(cx, cy);
                ctx.drawImage(tile, cx * CHUNK - BLEED, cy * CHUNK - BLEED, CHUNK + 2 * BLEED, CHUNK + 2 * BLEED);
            }
        }
    }

    #tile(cx, cy) {
        const key = `${cx},${cy}`;
        let tile = this.tiles.get(key);
        if (tile) {
            this.tiles.delete(key); // keep the most recently used at the end
        } else {
            tile = this.#paint(cx, cy, Math.min(RATIO, 1.5));
            if (this.tiles.size >= KEEP) this.tiles.delete(this.tiles.keys().next().value);
        }
        this.tiles.set(key, tile);
        return tile;
    }

    #farTile(cx, cy) {
        const key = `${cx},${cy}`;
        if (!this.far.has(key)) this.far.set(key, this.#paint(cx, cy, FAR_SCALE));
        return this.far.get(key);
    }

    #paint(cx, cy, scale) {
        const { land } = this;
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = Math.round((CHUNK + 2 * BLEED) * scale);
        const g = canvas.getContext("2d");
        g.scale(scale, scale);
        g.translate(BLEED - cx * CHUNK, BLEED - cy * CHUNK);
        const x0 = cx * CHUNK;
        const y0 = cy * CHUNK;
        const cell = land.cell;
        const c0 = Math.max(0, Math.floor(x0 / cell) - 1);
        const r0 = Math.max(0, Math.floor(y0 / cell) - 1);
        const c1 = Math.min(land.cols - 1, Math.ceil((x0 + CHUNK) / cell) + 1);
        const r1 = Math.min(land.rows - 1, Math.ceil((y0 + CHUNK) / cell) + 1);
        const each = (fn) => {
            for (let row = r0; row <= r1; row++) {
                for (let col = c0; col <= c1; col++) fn(row * land.cols + col, (col + 0.5) * cell, (row + 0.5) * cell);
            }
        };
        const kindOf = (i) => land.nations[land.owner[i]].kind;

        // Ground, with soft edges where nations meet.
        each((i, x, y) => {
            g.fillStyle = kindOf(i).ground;
            g.fillRect(x - cell / 2, y - cell / 2, cell, cell);
        });
        each((i, x, y) => {
            g.fillStyle = kindOf(i).ground;
            g.beginPath();
            g.arc(x, y, cell * 0.72, 0, TAU);
            g.fill();
        });
        each((i, x, y) => this.#details(g, kindOf(i), i, x, y, cell));

        // Worn paths.
        const items = this.items.get(`${cx},${cy}`) ?? { paths: [], things: [] };
        g.lineCap = "round";
        for (const p of items.paths) {
            g.strokeStyle = land.nationAt(p.a.x, p.a.y).kind.snow ? "rgba(140,150,168,0.55)" : "rgba(120,96,64,0.55)";
            g.lineWidth = 15 * land.S;
            g.beginPath();
            g.moveTo(p.a.x, p.a.y);
            g.quadraticCurveTo(p.c.x, p.c.y, p.b.x, p.b.y);
            g.stroke();
        }

        // Rivers and lagoons: a dark bank, the water, and a lighter middle away from the banks.
        const open = (i) => [i - 1, i + 1, i - land.cols, i + land.cols].every((j) => land.water[j]);
        const layers = [
            [0.86, "rgba(30,44,36,0.55)", false],
            [0.76, "#2f5f7c", false],
            [0.74, "#36698a", true],
        ];
        for (const [r, colour, middle] of layers) {
            g.fillStyle = colour;
            each((i, x, y) => {
                if (!land.water[i] || (middle && !open(i))) return;
                g.beginPath();
                g.arc(x, y, cell * r, 0, TAU);
                g.fill();
            });
        }
        for (const draw of items.things) draw(g);
        return canvas;
    }

    // Small marks that make each kind of land feel different, the same every time.
    #details(g, kind, i, x, y, cell) {
        if (this.land.water[i]) return;
        const rng = seeded(i * 7919 + 13);
        const S = this.land.S;
        g.strokeStyle = kind.speck;
        g.fillStyle = kind.speck;
        g.lineWidth = 1.3;
        for (let k = 0; k < 3; k++) {
            const px = x + rng.range(-0.5, 0.5) * cell;
            const py = y + rng.range(-0.5, 0.5) * cell;
            if (kind.cobbles) {
                g.strokeRect(px - 4 * S, py - 3 * S, 8 * S, 6 * S);
            } else if (kind.ripples) {
                g.beginPath();
                g.moveTo(px - 6 * S, py);
                g.quadraticCurveTo(px, py - 3 * S, px + 6 * S, py);
                g.stroke();
            } else if (kind.snow) {
                g.beginPath();
                g.arc(px, py, 1.4 * S, 0, TAU);
                g.fill();
            } else {
                g.beginPath();
                g.moveTo(px, py);
                g.lineTo(px - 2 * S, py - 5 * S);
                g.moveTo(px + 2 * S, py);
                g.lineTo(px + 3 * S, py - 4 * S);
                g.stroke();
            }
        }
        if (kind.flowers && rng.chance(0.35)) {
            g.fillStyle = kind.flowers[Math.floor(rng.next() * kind.flowers.length)];
            g.beginPath();
            g.arc(x + rng.range(-0.4, 0.4) * cell, y + rng.range(-0.4, 0.4) * cell, 2 * S, 0, TAU);
            g.fill();
        }
    }
}
