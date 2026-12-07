import { TAU } from "./maths.js";
import { RATIO } from "./canvas.js";

const EVERY = 0.25; // seconds between redraws; the map doesn't need more

// A small map in the corner: the nations, where you are, and every light carried. Under it,
// a list of the nations that can be opened to follow each one live.
export class MiniMap {
    constructor(host) {
        this.box = document.createElement("div");
        this.box.className = "lamp-map";
        this.canvas = document.createElement("canvas");
        this.stats = document.createElement("p");
        this.stats.className = "lamp-map-stats";
        this.toggle = document.createElement("button");
        this.toggle.type = "button";
        this.toggle.className = "lamp-map-toggle";
        this.list = document.createElement("ul");
        this.list.className = "lamp-nations";
        this.box.append(this.canvas, this.stats, this.toggle, this.list);
        host.append(this.box);
        this.toggle.addEventListener("click", () => this.#open(this.list.hidden));
        this.#open(host.clientWidth >= 700 && host.clientHeight >= 600); // open from the start where there's room
        this.wait = 0;
    }

    #open(open) {
        this.list.hidden = !open;
        this.toggle.textContent = open ? "Hide nations" : "Nations";
        this.toggle.setAttribute("aria-expanded", String(open));
        this.wait = 0;
    }

    // Paints the land once: each nation in its own colour, the rivers in blue.
    setLand(land, width) {
        this.land = land;
        this.width = width;
        this.height = Math.round(width / (land.width / land.height));
        this.canvas.style.width = `${width}px`;
        this.canvas.style.height = `${this.height}px`;
        this.canvas.width = Math.round(width * RATIO);
        this.canvas.height = Math.round(this.height * RATIO);
        const base = document.createElement("canvas");
        base.width = land.cols;
        base.height = land.rows;
        const g = base.getContext("2d");
        for (let i = 0; i < land.owner.length; i++) {
            g.fillStyle = land.water[i] ? "#3a7192" : land.nations[land.owner[i]].kind.map;
            g.fillRect(i % land.cols, Math.floor(i / land.cols), 1, 1);
        }
        this.base = base;
        this.rows = land.nations.map((nation) => {
            const row = document.createElement("li");
            row.className = "lamp-nation";
            const name = document.createElement("span");
            name.textContent = nation.name;
            const count = document.createElement("span");
            const bar = document.createElement("span");
            bar.className = "lamp-nation-bar";
            const fill = document.createElement("i");
            bar.append(fill);
            row.append(name, count, bar);
            return { nation, row, count, fill };
        });
        this.list.replaceChildren(...this.rows.map((r) => r.row));
        this.wait = 0;
    }

    update(dt, { you, here, people, view, stats }) {
        this.wait -= dt;
        if (this.wait > 0 || !this.land) return;
        this.wait = EVERY;
        const { land } = this;
        const g = this.canvas.getContext("2d");
        const k = this.width / land.width;
        g.setTransform(RATIO, 0, 0, RATIO, 0, 0);
        g.clearRect(0, 0, this.width, this.height);
        g.imageSmoothingEnabled = true;
        g.globalAlpha = 0.85;
        g.drawImage(this.base, 0, 0, this.width, this.height);
        g.globalAlpha = 1;
        // A nation that's been reached gets a gold name-dot at its middle.
        for (const nation of land.nations) {
            g.fillStyle = nation.reached ? "#f2c14e" : "rgba(3,7,18,0.45)";
            g.beginPath();
            g.arc(nation.centre.x * k, nation.centre.y * k, nation.reached ? 4 : 3, 0, TAU);
            g.fill();
        }
        g.fillStyle = "#ffd98a";
        for (const p of people) if (p.carrying) g.fillRect(p.x * k - 1, p.y * k - 1, 2, 2);
        g.strokeStyle = "rgba(255,255,255,0.7)";
        g.lineWidth = 1;
        g.strokeRect(view.x0 * k, view.y0 * k, (view.x1 - view.x0) * k, (view.y1 - view.y0) * k);
        g.fillStyle = "#fff";
        g.beginPath();
        g.arc(you.x * k, you.y * k, 2.6, 0, TAU);
        g.fill();
        this.stats.textContent = stats;
        if (!this.list.hidden) this.#showNations(here);
    }

    // Each nation: how many carry the light, out of how many it takes to reach it.
    #showNations(here) {
        for (const { nation, row, count, fill } of this.rows) {
            row.classList.toggle("here", nation === here);
            row.classList.toggle("reached", nation.reached);
            count.textContent = `${nation.carrying}/${nation.needed}`;
            fill.style.width = `${Math.min(100, (nation.carrying / nation.needed) * 100)}%`;
        }
    }
}
