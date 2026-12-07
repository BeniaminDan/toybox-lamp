import { TAU } from "./maths.js";

// The Hearth look: everything seen from above, chunky flat shapes with a soft shadow down and
// to the right. These paint things fully lit; the night is laid over them afterwards.

export const pick = (list, n) => list[((n % list.length) + list.length) % list.length];

export function shadow(g, x, y, rx, ry, angle = 0) {
    g.fillStyle = "rgba(0,0,0,0.3)";
    g.beginPath();
    g.ellipse(x, y, rx, ry, angle, 0, TAU);
    g.fill();
}

export function disc(g, x, y, r, colour) {
    g.fillStyle = colour;
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.fill();
}

// ---- Houses ----

const ROOFS = {
    // A round thatched roof.
    thatch(g, r) {
        disc(g, 0, 0, r, "#b8925a");
        g.strokeStyle = "rgba(110,80,40,0.55)";
        g.lineWidth = 1.2;
        for (let i = 0; i < 14; i++) {
            const a = (i / 14) * TAU;
            g.beginPath();
            g.moveTo(Math.cos(a) * r * 0.2, Math.sin(a) * r * 0.2);
            g.lineTo(Math.cos(a) * r * 0.95, Math.sin(a) * r * 0.95);
            g.stroke();
        }
        disc(g, -r * 0.12, -r * 0.12, r * 0.25, "#d6b277");
    },
    // A plank roof with a ridge.
    cabin(g, r, snowy) {
        g.fillStyle = snowy ? "#e9eef3" : "#8a5f3a";
        g.beginPath();
        g.roundRect(-r, -r * 0.75, r * 2, r * 1.5, 3);
        g.fill();
        g.strokeStyle = snowy ? "rgba(120,140,170,0.5)" : "rgba(60,36,18,0.55)";
        g.lineWidth = 1.2;
        for (let x = -r + 5; x < r; x += 5) {
            g.beginPath();
            g.moveTo(x, -r * 0.75);
            g.lineTo(x, r * 0.75);
            g.stroke();
        }
        g.fillStyle = snowy ? "#cfd8e2" : "#6e4a2c";
        g.fillRect(-r, -1.5, r * 2, 3);
        g.fillStyle = "#5a4a40";
        g.fillRect(r * 0.4, -r * 0.55, 5, 5); // chimney
    },
    snowcabin(g, r) {
        ROOFS.cabin(g, r, true);
    },
    // A flat clay roof with a low wall round it.
    clay(g, r) {
        g.fillStyle = "#c98f5e";
        g.beginPath();
        g.roundRect(-r, -r * 0.85, r * 2, r * 1.7, 5);
        g.fill();
        g.fillStyle = "#d9a273";
        g.beginPath();
        g.roundRect(-r + 4, -r * 0.85 + 4, r * 2 - 8, r * 1.7 - 8, 3);
        g.fill();
        disc(g, r * 0.35, r * 0.2, 3, "#a87148");
    },
    // A square roof of blue boards on stilts by the water.
    stilt(g, r) {
        g.fillStyle = "#5c3f22";
        for (const [x, y] of [
            [-r, -r],
            [r, -r],
            [-r, r],
            [r, r],
        ]) {
            disc(g, x * 0.85, y * 0.75, 2.4, "#5c3f22");
        }
        g.fillStyle = "#3f7d8c";
        g.beginPath();
        g.roundRect(-r * 0.8, -r * 0.7, r * 1.6, r * 1.4, 3);
        g.fill();
        g.fillStyle = "#326570";
        g.fillRect(-r * 0.8, -1.5, r * 1.6, 3);
    },
    // A round roof of grey slates.
    stone(g, r) {
        disc(g, 0, 0, r, "#7d7f86");
        g.strokeStyle = "rgba(40,40,46,0.45)";
        g.lineWidth = 1;
        for (const k of [0.75, 0.5, 0.25]) {
            g.beginPath();
            g.arc(0, 0, r * k, 0, TAU);
            g.stroke();
        }
        disc(g, 0, 0, r * 0.15, "#5d5f66");
    },
    // A red tiled roof with a ridge.
    tiled(g, r) {
        g.fillStyle = "#b5523b";
        g.beginPath();
        g.roundRect(-r, -r * 0.8, r * 2, r * 1.6, 3);
        g.fill();
        g.strokeStyle = "rgba(90,30,20,0.45)";
        g.lineWidth = 1;
        for (let y = -r * 0.8 + 4; y < r * 0.8; y += 4) {
            g.beginPath();
            g.moveTo(-r, y);
            g.lineTo(r, y);
            g.stroke();
        }
        g.fillStyle = "#8f3c2b";
        g.fillRect(-1.5, -r * 0.8, 3, r * 1.6);
    },
};

// A church is one of the village's own houses, with a cross on its roof.
export function house(g, h) {
    g.save();
    g.translate(h.x, h.y);
    shadow(g, 6, 8, h.r * 1.05, h.r * 0.9);
    g.save();
    g.rotate(h.angle + Math.PI / 2);
    ROOFS[h.kind](g, h.r);
    g.restore();
    if (h.church) {
        g.fillStyle = "rgba(60,40,20,0.5)";
        g.fillRect(-h.r * 0.16, -h.r * 0.62, h.r * 0.32, h.r * 1.2);
        g.fillRect(-h.r * 0.46, -h.r * 0.32, h.r * 0.92, h.r * 0.3);
        g.fillStyle = "#fff4d6";
        g.fillRect(-h.r * 0.1, -h.r * 0.56, h.r * 0.2, h.r * 1.08);
        g.fillRect(-h.r * 0.4, -h.r * 0.26, h.r * 0.8, h.r * 0.18);
    }
    g.restore();
}

// ---- Trees and rocks ----

const TREES = {
    oak(g, r) {
        for (const [dx, dy, s, c] of [
            [-0.3, 0.2, 0.7, "#2c5236"],
            [0.3, 0.25, 0.65, "#2c5236"],
            [0, -0.1, 0.8, "#3a6b44"],
            [-0.15, -0.3, 0.45, "#4f8a55"],
        ]) {
            disc(g, dx * r, dy * r, s * r, c);
        }
    },
    pine(g, r, snowy) {
        for (const [s, c] of [
            [1, snowy ? "#2b4a3c" : "#1f4030"],
            [0.7, snowy ? "#e8eef4" : "#2c5a3e"],
            [0.4, snowy ? "#f6f9fc" : "#3c7350"],
        ]) {
            g.fillStyle = c;
            g.beginPath();
            for (let i = 0; i < 16; i++) {
                const a = (i / 16) * TAU;
                const k = i % 2 ? 0.72 : 1;
                g.lineTo(Math.cos(a) * r * s * k, Math.sin(a) * r * s * k);
            }
            g.fill();
        }
    },
    snowpine(g, r) {
        TREES.pine(g, r, true);
    },
    palm(g, r) {
        g.strokeStyle = "#3f7a44";
        g.lineCap = "round";
        for (let i = 0; i < 7; i++) {
            const a = (i / 7) * TAU + 0.3;
            g.lineWidth = r * 0.28;
            g.beginPath();
            g.moveTo(0, 0);
            g.quadraticCurveTo(
                Math.cos(a) * r * 0.6,
                Math.sin(a) * r * 0.6 - r * 0.15,
                Math.cos(a) * r,
                Math.sin(a) * r,
            );
            g.stroke();
        }
        disc(g, 0, 0, r * 0.18, "#7a5a3a");
    },
    bush(g, r) {
        disc(g, 0, 0, r * 0.6, "#6b7a3c");
        disc(g, -r * 0.15, -r * 0.15, r * 0.35, "#86964c");
    },
};

export function tree(g, t) {
    g.save();
    g.translate(t.x, t.y);
    shadow(g, 6, 8, t.r, t.r * 0.85);
    TREES[t.kind](g, t.r);
    g.restore();
}

export function rock(g, r) {
    shadow(g, r.x + 4, r.y + 5, r.r, r.r * 0.8);
    disc(g, r.x, r.y, r.r, "#6f7178");
    disc(g, r.x - r.r * 0.2, r.y - r.r * 0.25, r.r * 0.55, "#8d8f96");
}

// ---- Water and crossings ----

export function bridge(g, b, cell) {
    const length = cell * 1.9;
    const width = cell * 0.62;
    g.save();
    g.translate(b.x, b.y);
    g.rotate(b.angle);
    g.fillStyle = "rgba(0,0,0,0.3)";
    g.fillRect(-length / 2 + 4, -width / 2 + 5, length, width);
    g.fillStyle = "#9a7448";
    g.fillRect(-length / 2, -width / 2, length, width);
    g.strokeStyle = "#6e4f2e";
    g.lineWidth = 1;
    for (let x = -length / 2 + 5; x < length / 2; x += 7) {
        g.beginPath();
        g.moveTo(x, -width / 2);
        g.lineTo(x, width / 2);
        g.stroke();
    }
    g.fillStyle = "#5c3f22";
    g.fillRect(-length / 2 - 2, -width / 2 - 3, length + 4, 3);
    g.fillRect(-length / 2 - 2, width / 2, length + 4, 3);
    g.restore();
}

export function boat(g, b, S) {
    g.save();
    g.translate(b.x, b.y);
    g.rotate(b.angle);
    g.fillStyle = "rgba(0,0,0,0.25)";
    g.beginPath();
    g.ellipse(3, 4, 22 * S, 8 * S, 0, 0, TAU);
    g.fill();
    g.fillStyle = "#8a5f3a";
    g.beginPath();
    g.ellipse(0, 0, 22 * S, 8 * S, 0, 0, TAU);
    g.fill();
    g.fillStyle = "#6e4a2c";
    g.beginPath();
    g.ellipse(0, 0, 17 * S, 5 * S, 0, 0, TAU);
    g.fill();
    g.restore();
}

// A market stall: a striped awning over a little table.
const AWNINGS = ["#b4436c", "#3e7cb1", "#4d9078", "#f2c14e"];
export function stall(g, s, S) {
    g.save();
    g.translate(s.x, s.y);
    g.rotate(s.angle + Math.PI / 2);
    g.fillStyle = "rgba(0,0,0,0.3)";
    g.fillRect(-11 * S + 3 * S, -7 * S + 4 * S, 22 * S, 14 * S);
    g.fillStyle = "#f4efe6";
    g.fillRect(-11 * S, -7 * S, 22 * S, 14 * S);
    g.fillStyle = AWNINGS[s.colour % AWNINGS.length];
    for (let x = -11; x < 11; x += 5.5) g.fillRect(x * S, -7 * S, 2.75 * S, 14 * S);
    g.restore();
}

// ---- Lights and fires ----

export function post(g, x, y, S) {
    disc(g, x + 3 * S, y + 4 * S, 5 * S, "rgba(0,0,0,0.35)");
    disc(g, x, y, 4 * S, "#6e4f2e");
    g.fillStyle = "#ffd98a";
    g.fillRect(x - 3 * S, y - 3 * S, 6 * S, 6 * S);
}

// A campfire in a ring of stones; from far away (`close` false), just its flame.
export function fire(g, x, y, t, S, strength, close = true) {
    if (!close) {
        if (strength > 0) disc(g, x, y, 8 * S * strength, "#f78154");
        return;
    }
    for (let i = 0; i < 9; i++) {
        const a = (i / 9) * TAU;
        disc(g, x + Math.cos(a) * 13 * S, y + Math.sin(a) * 11 * S, 4 * S, i % 2 ? "#6c6a66" : "#5a5854");
    }
    g.strokeStyle = "#3e2a18";
    g.lineWidth = 4 * S;
    g.beginPath();
    g.moveTo(x - 8 * S, y - 5 * S);
    g.lineTo(x + 8 * S, y + 5 * S);
    g.moveTo(x - 8 * S, y + 5 * S);
    g.lineTo(x + 8 * S, y - 5 * S);
    g.stroke();
    if (strength <= 0) return;
    for (const [s, c] of [
        [1, "#f78154"],
        [0.65, "#f2c14e"],
        [0.3, "#fff4d0"],
    ]) {
        const f = (1 + Math.sin(t * 13 + s * 4 + x) * 0.12) * strength;
        disc(g, x, y - 2 * S, 8 * s * f * S, c);
    }
}
