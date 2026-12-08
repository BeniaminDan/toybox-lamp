import { rosette, ROSETTE_DEFS } from "./rosette.js";
import { RATIO } from "./canvas.js";

// The cards that open over the land: the end of a game, "start over?", the Diary, and the
// little pop-up when a badge is won.
// They're plain HTML styled by the page (.card-*), in the site's look: an ink panel over a
// striped copy of itself.

const CONFETTI = ["#f2c14e", "#f78154", "#b4436c", "#3e7cb1", "#7fb069"];
const POP_TIME = 3200; // ms a badge pop-up stays
const SHORT = 520; // px of height below which cards get more room at the top
const TREE = 160; // px, the family tree drawing

function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
}

function button(label, solid, onClick) {
    const node = el("button", `card-button${solid ? " solid" : ""}`, label);
    node.type = "button";
    node.addEventListener("click", onClick);
    return node;
}

// A row of two buttons, the main one last; both close the card before doing their thing.
function actions(panels, [quietLabel, onQuiet], [mainLabel, onMain]) {
    const row = el("div", "card-actions");
    const closeThen = (then) => () => {
        panels.close();
        then();
    };
    row.append(button(quietLabel, false, closeThen(onQuiet)), button(mainLabel, true, closeThen(onMain)));
    return row;
}

// A game's numbers: how many carry the light, the game's details as [label, value] pairs, and
// a line of totals from every game underneath.
function stats({ total, game, ever }) {
    const box = el("div", "card-stats");
    const big = el("p", "card-stats-big");
    big.append(el("b", "", String(total)), el("span", "", total === 1 ? "carries the light" : "carry the light"));
    box.append(big);
    const list = el("dl", "card-stats-list");
    for (const [label, value] of game) {
        const row = el("div");
        row.append(el("dt", "", label), el("dd", "", String(value)));
        list.append(row);
    }
    box.append(list);
    box.append(el("p", "card-facts", ever.join(" · ")));
    return box;
}

const nothing = () => {};

function badgeTile(badge, earned) {
    const tile = el("li", `card-badge${earned ? "" : " locked"}`);
    tile.title = earned ? `${badge.name}: ${badge.text}` : badge.text;
    tile.innerHTML = rosette(badge, earned);
    tile.append(el("b", "", earned ? badge.name : "???"), el("span", "", badge.text));
    return tile;
}

// Everyone who took the light, as a tree growing out from you: each ring is one more
// person along the line. Gold for those still carrying it, grey for those whose light went out.
function drawTree(canvas, root) {
    canvas.width = TREE * RATIO;
    canvas.height = TREE * RATIO;
    const g = canvas.getContext("2d");
    g.setTransform(RATIO, 0, 0, RATIO, 0, 0);
    const leaves = (node) => (node.children.length ? node.children.reduce((n, c) => n + leaves(c), 0) : 1);
    const depth = (node) => 1 + Math.max(0, ...node.children.map(depth));
    const rings = Math.max(1, depth(root) - 1);
    const step = (TREE / 2 - 14) / rings;
    const dots = [];
    const place = (node, from, to, level, parent) => {
        const a = (from + to) / 2;
        const x = TREE / 2 + Math.cos(a) * level * step;
        const y = TREE / 2 + Math.sin(a) * level * step;
        if (parent) {
            g.strokeStyle = "rgba(242,193,78,0.45)";
            g.lineWidth = 1;
            g.beginPath();
            g.moveTo(parent.x, parent.y);
            g.lineTo(x, y);
            g.stroke();
        }
        dots.push({ x, y, lit: node.lit, root: level === 0 });
        let start = from;
        const total = leaves(node);
        for (const child of node.children) {
            const share = ((to - from) * leaves(child)) / total;
            place(child, start, start + share, level + 1, { x, y });
            start += share;
        }
    };
    place(root, -Math.PI / 2, Math.PI * 1.5, 0, null);
    for (const d of dots) {
        g.fillStyle = d.lit ? "#f2c14e" : "#6b7280";
        if (d.root) g.fillStyle = "#fff4d6";
        g.beginPath();
        g.arc(d.x, d.y, d.root ? 5 : 2.4, 0, Math.PI * 2);
        g.fill();
    }
}

export class Panels {
    constructor(host, onOpen = () => {}) {
        this.onOpen = onOpen;
        this.layer = el("div", "card-layer");
        this.layer.innerHTML = ROSETTE_DEFS;
        host.append(this.layer);
        this.card = null;
        this.pops = el("div", "card-pops");
        this.layer.append(this.pops);
        // Presses on a card shouldn't also reach the land underneath.
        this.layer.addEventListener("pointerdown", (event) => event.stopPropagation());
        // Escape closes whatever card is open.
        addEventListener("keydown", (event) => {
            if (event.key === "Escape" && this.card) this.close();
        });
        new ResizeObserver(() => {
            this.layer.classList.toggle("short", this.layer.clientHeight < SHORT);
            this.#fit();
        }).observe(this.layer);
    }

    get open() {
        return this.card !== null;
    }

    #show(card) {
        this.close();
        this.card = card;
        this.layer.append(card);
        this.#fit();
        this.onOpen();
        requestAnimationFrame(() => card.classList.add("shown"));
        card.querySelector(".card-button.solid")?.focus({ preventScroll: true });
    }

    // A card with more in it than fits scrolls as a whole, buttons held at the bottom. Short,
    // wide screens are left alone: there the parts of a card sit side by side (cards.css).
    #fit() {
        const card = this.card;
        if (!card) return;
        const style = getComputedStyle(this.layer);
        const width = this.layer.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
        const height = this.layer.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
        card.classList.add("scrolls");
        const tall = card.scrollHeight > card.clientHeight + 1;
        card.classList.toggle("scrolls", tall && !(width >= 400 && height <= 460));
    }

    close() {
        this.card?.remove();
        this.card = null;
    }

    // The end of a game: its numbers, the badges won in it, and what next.
    finished({ numbers, badges }, { onAgain, onStay = nothing }) {
        const card = el("div", `card-card${badges.length ? " has-won" : ""}`);
        card.setAttribute("role", "dialog");
        card.setAttribute("aria-label", "The whole land is lit");
        const main = el("div", "card-end-main");
        main.append(el("p", "card-eyebrow", `// every nation reached in ${numbers.minutes} min`));
        const title = el("h2", "card-title", "The whole land ");
        title.append(el("b", "", "is lit"));
        main.append(title, stats(numbers));
        card.append(main);
        if (badges.length) {
            const won = el("ul", "card-won");
            badges.forEach((badge, i) => {
                const tile = badgeTile(badge, true);
                tile.style.animationDelay = `${0.6 + i * 0.25}s`;
                won.append(tile);
            });
            const side = el("div", "card-end-won");
            side.append(el("p", "card-won-label", badges.length > 1 ? "Badges this game" : "Badge this game"), won);
            card.append(side);
            setTimeout(() => {
                if (this.card === card) this.confetti(won);
            }, 900);
        }
        main.append(actions(this, ["Look around", onStay], ["Play again", onAgain]));
        this.#show(card);
    }

    confirm(question, detail, { yesLabel, noLabel, yes, no = nothing }) {
        const card = el("div", "card-card");
        card.setAttribute("role", "alertdialog");
        card.setAttribute("aria-label", question);
        card.append(
            el("h2", "card-title small", question),
            el("p", "card-detail", detail),
            actions(this, [noLabel, no], [yesLabel, yes]),
        );
        this.#show(card);
    }

    // Bits of coloured paper flying out from the middle of an element.
    confetti(around) {
        const box = around.getBoundingClientRect();
        const layer = this.layer.getBoundingClientRect();
        const burst = el("div", "card-burst");
        burst.style.left = `${box.left - layer.left + box.width / 2}px`;
        burst.style.top = `${box.top - layer.top + box.height / 2}px`;
        for (let k = 0; k < 22; k++) {
            const bit = el("i");
            const angle = Math.random() * Math.PI * 2;
            const reach = 50 + Math.random() * 70;
            bit.style.background = CONFETTI[k % CONFETTI.length];
            bit.style.setProperty("--x", `${Math.cos(angle) * reach}px`);
            bit.style.setProperty("--y", `${Math.sin(angle) * reach - 30}px`);
            burst.append(bit);
        }
        this.layer.append(burst);
        setTimeout(() => burst.remove(), 1000);
    }

    // A badge just won: the rosette pops in at the top for a moment, clear of anything that
    // ends `free` px from the left edge.
    badgeWon(badge, free = 0) {
        this.pops.style.setProperty("--free", `${Math.round(free)}px`);
        const pop = el("div", "card-pop");
        pop.setAttribute("role", "status");
        const art = el("div", "card-pop-art");
        art.innerHTML = rosette(badge, true);
        const words = el("div", "card-pop-words");
        words.append(el("p", "card-eyebrow", "// new badge"), el("b", "", badge.name), el("span", "", badge.text));
        pop.append(art, words);
        this.pops.append(pop);
        requestAnimationFrame(() => {
            pop.classList.add("shown");
            setTimeout(() => this.confetti(art), 450);
        });
        setTimeout(() => {
            pop.classList.remove("shown");
            setTimeout(() => pop.remove(), 400);
        }, POP_TIME);
    }

    // This game's family tree and numbers, and every badge pinned on a cork board.
    diary({ numbers, tree, badges, earned }) {
        const card = el("div", "card-card wide");
        card.setAttribute("role", "dialog");
        card.setAttribute("aria-label", "Your lamp book");
        const side = el("div", "card-diary-side");
        side.append(el("p", "card-eyebrow", "// the lamplighter's diary"));
        const title = el("h2", "card-title", "Your ");
        title.append(el("b", "", "lamp book"));
        side.append(title);
        side.append(stats(numbers));
        const drawing = el("canvas", "card-tree");
        drawing.setAttribute("aria-label", "Everyone who took the light, as a tree growing out from you");
        drawTree(drawing, tree);
        side.append(drawing);
        const row = el("div", "card-actions");
        row.append(button("Close", true, () => this.close()));
        side.append(row);
        card.append(side);

        const board = el("div", "card-board");
        const progress = el("div", "card-progress");
        const bar = el("span", "card-progress-bar");
        const fill = el("i");
        fill.style.width = `${(earned / badges.length) * 100}%`;
        bar.append(fill);
        progress.append(el("span", "", `${earned} of ${badges.length}`), bar, el("span", "", "collected"));
        const grid = el("ul", "card-badges");
        for (const badge of badges) grid.append(badgeTile(badge, badge.earned));
        board.append(progress, grid);
        card.append(board);

        this.#show(card);
    }
}
