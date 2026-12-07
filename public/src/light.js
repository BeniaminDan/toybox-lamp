import { TAU } from "./maths.js";
import { offscreen } from "./canvas.js";

// A soft round light, drawn once per colour and stamped wherever that light is.
const sprites = new Map();
function sprite(rgb) {
    if (!sprites.has(rgb)) {
        const size = 128;
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = size;
        const ctx = canvas.getContext("2d");
        const fade = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
        fade.addColorStop(0, `rgba(${rgb},1)`);
        fade.addColorStop(0.35, `rgba(${rgb},0.55)`);
        fade.addColorStop(1, `rgba(${rgb},0)`);
        ctx.fillStyle = fade;
        ctx.fillRect(0, 0, size, size);
        sprites.set(rgb, canvas);
    }
    return sprites.get(rgb);
}

// The night. The scene is painted fully lit, then multiplied by a map of where light falls;
// outside every light it sinks to `ambient`, just enough to make out shapes.
export class Darkness {
    constructor(ambient) {
        this.ambient = `rgb(${ambient})`;
        this.lights = [];
    }

    resize(width, height) {
        this.width = width;
        this.height = height;
        // Soft light needs few pixels: half size close up, and a sixth from far away, where
        // hundreds of small lights are stamped at once.
        this.maps = { close: shrunk(width, height, 2), far: shrunk(width, height, 6) };
    }

    add(x, y, radius, rgb, strength = 1) {
        if (radius > 0 && strength > 0.01) this.lights.push({ x, y, radius, rgb, strength });
    }

    apply(ctx, close = true) {
        const { canvas, ctx: g, shrink } = close ? this.maps.close : this.maps.far;
        g.globalCompositeOperation = "source-over";
        g.globalAlpha = 1;
        g.fillStyle = this.ambient;
        g.fillRect(0, 0, this.width / shrink, this.height / shrink);
        g.globalCompositeOperation = "lighter";
        for (const { x, y, radius, rgb, strength } of this.lights) {
            const size = radius / shrink;
            g.globalAlpha = Math.min(1, strength);
            g.drawImage(sprite(rgb), x / shrink - size / 2, y / shrink - size / 2, size, size);
        }
        g.globalAlpha = 1;
        ctx.save();
        ctx.globalCompositeOperation = "multiply";
        ctx.drawImage(canvas, 0, 0, this.width, this.height);
        ctx.restore();
        this.lights.length = 0;
    }
}

function shrunk(width, height, shrink) {
    return { ...offscreen(width / shrink, height / shrink), shrink };
}

// The bright heart of a light, added on top after the darkness.
export function shine(ctx, x, y, radius, rgb, alpha = 1) {
    if (radius <= 0 || alpha <= 0) return;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = Math.min(1, alpha);
    ctx.drawImage(sprite(rgb), x - radius, y - radius, radius * 2, radius * 2);
    ctx.restore();
}

// Four beams of light in the shape of a cross; `amount` from 0 to 1 says how far it has formed.
export function crossOfLight(ctx, x, y, size, amount, time) {
    if (amount <= 0) return;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const breathe = 0.85 + Math.sin(time * 1.3) * 0.15;
    const arm = size * (0.4 + amount * 0.6);
    const width = size * 0.07;
    const beam = (dx, dy, length) => {
        const fade = ctx.createLinearGradient(x, y, x + dx * length, y + dy * length);
        fade.addColorStop(0, `rgba(255,244,214,${0.75 * amount * breathe})`);
        fade.addColorStop(1, "rgba(255,244,214,0)");
        ctx.fillStyle = fade;
        ctx.beginPath();
        ctx.moveTo(x - dy * width, y + dx * width);
        ctx.lineTo(x + dx * length - dy * width * 0.3, y + dy * length + dx * width * 0.3);
        ctx.lineTo(x + dx * length + dy * width * 0.3, y + dy * length - dx * width * 0.3);
        ctx.lineTo(x + dy * width, y - dx * width);
        ctx.fill();
    };
    beam(0, -1, arm * 1.05);
    beam(0, 1, arm * 1.9);
    beam(-1, 0, arm * 1.05);
    beam(1, 0, arm * 1.05);
    ctx.restore();
}

// A small solid cross, worn by those who carry the light.
export function crossMark(ctx, x, y, size, colour) {
    ctx.fillStyle = colour;
    ctx.fillRect(x - size * 0.11, y - size * 0.5, size * 0.22, size);
    ctx.fillRect(x - size * 0.34, y - size * 0.24, size * 0.68, size * 0.2);
}

// A ring that fills clockwise from the top as `amount` goes from 0 to 1.
export function ring(ctx, x, y, radius, amount, colour, width) {
    ctx.strokeStyle = colour;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.arc(x, y, radius, -Math.PI / 2, -Math.PI / 2 + amount * TAU);
    ctx.stroke();
}
