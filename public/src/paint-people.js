import { TAU } from "./maths.js";
import { pick, shadow, disc } from "./paint.js";

// People, seen from above like everything else: shoulders, swinging hands, a head with hair
// or a hat, and whatever they're carrying.

const SKIN = ["#e8bf9a", "#c98f66", "#8d5a3b", "#f1cfae", "#a9714c", "#6e4630"];
const HAIR = ["#2b1d14", "#5a3a22", "#151515", "#8a5a2b", "#cfc7bd", "#3b2a20"];
const CLOTH = ["#b4436c", "#3e7cb1", "#4d9078", "#f2c14e", "#f78154", "#7fb069", "#8a6f9e", "#c96f4a"];

const HATS = {
    straw: (g) => {
        disc(g, 0.5, 0, 7.6, "#d8b56a");
        disc(g, 0.5, 0, 4.3, "#c29a4c");
    },
    knit: (g, colour) => {
        disc(g, 0.8, 0, 5.6, colour);
        disc(g, -0.6, 0, 1.8, "#f4efe6");
    },
    fur: (g) => {
        disc(g, 0.6, 0, 6.4, "#7a5a3c");
        disc(g, 0.6, 0, 4.4, "#5e4228");
    },
    wrap: (g, colour) => {
        disc(g, 0.8, 0, 5.8, colour);
        g.strokeStyle = "rgba(0,0,0,0.18)";
        g.lineWidth = 1;
        g.beginPath();
        g.arc(0.8, 0, 3.6, -1.2, 1.2);
        g.stroke();
    },
    cap: (g, colour) => {
        disc(g, 0.6, 0, 5.4, colour);
        g.fillStyle = colour;
        g.beginPath();
        g.ellipse(5, 0, 2.6, 3.8, 0, 0, TAU);
        g.fill();
    },
};

// Someone seen from above: shoulders, swinging hands, a head with hair or a hat.
// `who` holds look (a number picking colours), hat, heading, moving, phase and role.
export function person(g, who, t, size) {
    const scale = who.child ? size * 0.72 : size;
    const look = who.look ?? 0;
    const swing = who.moving ? Math.sin(t * 9 + (who.phase ?? 0)) : 0;
    let cloth = pick(CLOTH, look);
    if (who.carrying) cloth = "#efe0bf";
    if (who.role === "you") cloth = "#e9dcc0";
    g.save();
    g.translate(who.x, who.y);
    g.scale(scale, scale);
    shadow(g, 2, 3, 9, 7);
    g.rotate(who.heading ?? 0);
    const hands = [[1 - swing * 2.5, -8.5], who.role === "you" ? lanternHand(who, t) : [1 + swing * 2.5, 8.5]];
    if (who.role === "you") {
        // The lantern hangs from your hand on a short cord and swings a little behind it.
        const [hx, hy] = hands[1];
        const [lx, ly] = lanternSpot(who, t);
        g.strokeStyle = "#3a2a1a";
        g.lineWidth = 1;
        g.beginPath();
        g.moveTo(hx, hy);
        g.lineTo(lx, ly);
        g.stroke();
        g.fillStyle = "#ffe2a0";
        g.fillRect(lx - 2.5, ly - 2.5, 5, 5);
    }
    g.fillStyle = pick(SKIN, look * 7 + 3);
    for (const [hx, hy] of hands) {
        g.beginPath();
        g.arc(hx, hy, 2.2, 0, TAU);
        g.fill();
    }
    g.fillStyle = cloth;
    g.beginPath();
    g.ellipse(-0.5, 0, 6, 8.6, 0, 0, TAU);
    g.fill();
    g.fillStyle = "rgba(0,0,0,0.12)";
    g.beginPath();
    g.ellipse(-2, 0, 3.6, 8, 0, 0, TAU);
    g.fill();
    disc(g, 1, 0, 5, pick(SKIN, look * 7 + 3));
    tools(g, who, t);
    const hat = who.role === "you" || who.child ? null : who.hat;
    if (hat) HATS[hat](g, pick(CLOTH, look + 3));
    else {
        g.fillStyle = who.role === "you" ? "#7a5a3a" : pick(HAIR, look * 3 + 1);
        g.beginPath();
        g.arc(1, 0, 5.3, Math.PI / 2, (Math.PI * 3) / 2);
        g.fill();
    }
    g.restore();
}

// People seen from far away, as plain dots in their clothes' colours: one path per colour, so a
// crowd of hundreds costs a handful of fills.
export function dots(g, people, size) {
    const byColour = new Map();
    for (const who of people) {
        const colour = who.carrying ? "#efe0bf" : pick(CLOTH, who.look ?? 0);
        if (!byColour.has(colour)) byColour.set(colour, []);
        byColour.get(colour).push(who);
    }
    for (const [colour, group] of byColour) {
        g.fillStyle = colour;
        g.beginPath();
        for (const who of group) {
            const r = 7.5 * (who.child ? size * 0.72 : size);
            g.moveTo(who.x + r, who.y);
            g.arc(who.x, who.y, r, 0, TAU);
        }
        g.fill();
    }
}

// What someone is holding for the job they're doing: a bucket, a fishing line, an axe or a log.
function tools(g, who, t) {
    const job = who.task;
    if (!job) return;
    if (job.kind === "water" && job.phase === "back") {
        disc(g, 2, 10.5, 3.2, "#7d8a96");
        disc(g, 2, 10.5, 2, "#3a7192");
    }
    if (job.kind === "fish" && job.phase === "do") {
        g.strokeStyle = "rgba(230,220,200,0.8)";
        g.lineWidth = 0.8;
        g.beginPath();
        g.moveTo(3, 9);
        g.quadraticCurveTo(16, 12, 26, 6 + Math.sin(t * 2) * 1.5);
        g.stroke();
        disc(g, 26, 6 + Math.sin(t * 2) * 1.5, 1.4, "#f78154");
    }
    if (job.kind === "wood" && job.phase === "do") {
        const swing = Math.sin(t * 6) * 0.9;
        g.save();
        g.translate(2, 8.5);
        g.rotate(swing);
        g.fillStyle = "#6e4f2e";
        g.fillRect(0, -1, 11, 2);
        g.fillStyle = "#b8bcc4";
        g.fillRect(9, -3, 3, 4);
        g.restore();
    }
    if (job.kind === "wood" && job.phase === "back") {
        g.fillStyle = "#7a5a3a";
        g.fillRect(4, -9, 4, 18);
    }
}

// Your lantern hand, in your own sketch's units (x forward, y to your right). It swings as
// you walk, and reaches out in front when you raise the lantern (`raised`, 0 to 1).
function lanternHand(you, t) {
    const swing = you.moving ? Math.sin(t * 9 + (you.phase ?? 0)) : 0;
    const up = you.raised ?? 0;
    return [1 + swing * 2.5 + up * 9, 8.5 - up * 4];
}

// The lantern a cord's length from your hand, lagging a little behind its swing.
function lanternSpot(you, t) {
    const [hx, hy] = lanternHand(you, t);
    const lag = you.moving ? Math.sin(t * 9 + (you.phase ?? 0) - 0.9) * 1.5 : 0;
    return [hx + 4.5 + lag, hy + 1.5];
}

// Where your lantern is in the land, for its light.
export function lanternOf(you, scale, t) {
    const a = you.heading ?? 0;
    const [x, y] = lanternSpot(you, t);
    return {
        x: you.x + (Math.cos(a) * x - Math.sin(a) * y) * scale,
        y: you.y + (Math.sin(a) * x + Math.cos(a) * y) * scale,
    };
}

// A thought bubble with a mark in it.
export function bubble(g, x, y, text, t, S) {
    const bob = Math.sin(t * 2) * 1.5 * S;
    g.fillStyle = "#f6efe0";
    g.beginPath();
    g.ellipse(x, y + bob, 10 * S, 8 * S, 0, 0, TAU);
    g.fill();
    disc(g, x - 7 * S, y + 9 * S + bob, 2.2 * S, "#f6efe0");
    g.fillStyle = "#2a2a2a";
    g.font = `700 ${Math.round(11 * S)}px Sora, system-ui, sans-serif`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(text, x, y + bob + 0.5);
}
