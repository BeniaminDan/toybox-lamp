import { TAU, ease } from "./maths.js";
import { shine, crossOfLight, crossMark, ring } from "./light.js";
import { fire } from "./paint.js";
import { person, dots, lanternOf, bubble } from "./paint-people.js";

const PERSON = 1.3; // people are drawn this much bigger than their sketch, times S
const LANTERN = 135; // px your lantern lights
const CARRIED = 66; // px a carried light lights
const DETAIL = 0.45; // zoomed out further than this, people are drawn as dots and small marks are left out

// Draws the game as it stands each frame: the land fully lit, the night laid over it with
// every light cut out of it, then whatever glows above the night.
export class Scene {
    constructor(game) {
        this.game = game;
    }

    draw(dt) {
        const { game } = this;
        const { ctx, land, cam, time } = game;
        const S = land.S;
        const view = cam.view(60);
        const inView = (p) => p.x > view.x0 && p.x < view.x1 && p.y > view.y0 && p.y < view.y1;
        const close = cam.zoom > DETAIL;
        const scene = { inView, time, close }; // what every part needs to draw itself
        const people = game.crowd.people.filter((p) => !p.inside && !p.hidden && inView(p));

        // The land and everyone on it, fully lit.
        ctx.save();
        cam.apply(ctx);
        ctx.fillStyle = "#1b2420";
        ctx.fillRect(view.x0, view.y0, view.x1 - view.x0, view.y1 - view.y0);
        game.ground.draw(ctx, view, cam.zoom);
        game.effects.drawGround(ctx, scene);
        this.#drawStart(ctx);
        for (const f of game.fires.list) if (inView(f)) fire(ctx, f.x, f.y, time, S, f.glow, close);
        game.animals.draw(ctx, scene);
        this.#drawThreads(ctx);
        if (close) for (const p of people) person(ctx, p, time, PERSON * S);
        else dots(ctx, people, PERSON * S);
        person(ctx, game.you, time, PERSON * S);
        // While your lantern rests after being raised, a thin ring fills round you until it's ready.
        const resting = game.lanternResting;
        if (resting !== null) ring(ctx, game.you.x, game.you.y, 17 * S, resting, "rgba(255,226,160,0.45)", 1.5 * S);
        for (const p of close ? people : []) {
            if (!p.carrying && p.progress > 0.02) {
                ring(ctx, p.x, p.y, 13 * S, p.progress, "rgba(255,230,170,0.9)", 2.2 * S);
            }
        }
        this.#drawSending(ctx);
        ctx.restore();

        // Then the night over it, with the light that falls.
        this.#addLights(people);
        game.darkness.apply(ctx, close);
        const morning = game.morning;
        if (morning > 0) {
            ctx.fillStyle = `rgba(255,205,140,${0.14 * morning})`; // a warm sunrise wash
            ctx.fillRect(0, 0, game.W, game.H);
        }

        // Then what glows or floats above the night.
        ctx.save();
        cam.apply(ctx);
        this.#drawShine(ctx, people, close);
        game.animals.drawAbove(ctx, scene);
        game.effects.drawAir(ctx, scene);
        ctx.restore();
        this.#drawWeather(ctx, dt);
    }

    // A dashed gold line while you drag someone to send them, and to where they're going.
    #drawSending(ctx) {
        const { game } = this;
        const S = game.land.S;
        const lines = game.crowd.people.filter((p) => p.sentTo).map((p) => [p, p.sentTo]);
        if (game.dragging) lines.push([game.dragging.who, game.dragging]);
        ctx.save();
        ctx.setLineDash([6 * S, 6 * S]);
        ctx.lineDashOffset = -game.time * 20 * S;
        ctx.strokeStyle = "rgba(242,193,78,0.8)";
        ctx.lineWidth = 2 * S;
        for (const [from, to] of lines) {
            ctx.beginPath();
            ctx.moveTo(from.x, from.y);
            ctx.lineTo(to.x, to.y);
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(to.x, to.y, 8 * S, 0, TAU);
            ctx.stroke();
        }
        ctx.restore();
    }

    // Where you began: a lamp on a round stone. Later in the story its light takes the
    // shape of a cross.
    #drawStart(ctx) {
        const { game } = this;
        const { x, y } = game.land.start;
        const S = game.land.S;
        ctx.fillStyle = "rgba(0,0,0,0.3)";
        ctx.beginPath();
        ctx.ellipse(x + 4 * S, y + 6 * S, 15 * S, 11 * S, 0, 0, TAU);
        ctx.fill();
        for (const [r, colour] of [
            [13, "#7d7f86"],
            [9, "#8d8f96"],
        ]) {
            ctx.fillStyle = colour;
            ctx.beginPath();
            ctx.arc(x, y, r * S, 0, TAU);
            ctx.fill();
        }
        ctx.fillStyle = "#ffe2a0";
        ctx.fillRect(x - 3.5 * S, y - 3.5 * S, 7 * S, 7 * S);
    }

    // Where the light was passed on: thin gold threads that fade away close up. From the map
    // view you see them all, a web across the land.
    #drawThreads(ctx) {
        const { game } = this;
        const S = game.land.S;
        const pulled = ease(game.cam.zoomed);
        ctx.lineCap = "round";
        for (const s of game.crowd.shares) {
            const age = game.time - s.at;
            const alpha = Math.max(pulled * 0.55, 0.6 - age * 0.2);
            if (alpha <= 0.01) continue;
            ctx.strokeStyle = s.mine ? `rgba(255,236,190,${alpha})` : `rgba(242,200,120,${alpha})`;
            ctx.lineWidth = ((s.mine ? 2 : 1.3) * S) / Math.max(game.cam.zoom, 0.35) ** 0.8;
            ctx.beginPath();
            ctx.moveTo(s.ax, s.ay);
            ctx.lineTo(s.bx, s.by);
            ctx.stroke();
        }
    }

    // Every light this frame, in screen px, for the night to be cut away round.
    #addLights(people) {
        const { game } = this;
        const { land, cam, darkness } = game;
        const S = land.S;
        const z = cam.zoom;
        // A storm shrinks every light under it.
        const add = (x, y, radius, rgb, strength) =>
            darkness.add(...cam.toScreen(x, y), radius * z * (1 - 0.45 * game.weather.at(x, y)), rgb, strength);
        const lantern = lanternOf(game.you, PERSON * S, game.time);
        add(lantern.x, lantern.y, LANTERN * S * 2.6 * (1 + 0.8 * game.lanternSwell), "255,228,175", 1);
        for (const p of people) {
            if (!p.carrying) continue;
            const strength = 0.8 * (1 - p.fade * 0.8) * (p.choked ? 0.5 : 1);
            add(p.x, p.y, CARRIED * S * 2.6 * (0.35 + 0.65 * p.grown), "255,220,160", strength);
        }
        for (const v of land.villages) if (v.church) add(v.church.x, v.church.y, 260 * S, "255,236,200", 0.75);
        for (const f of game.fires.list) add(f.x, f.y, 190 * S, "255,150,80", f.glow * 0.8);
        for (const p of land.posts) add(p.x, p.y, 120 * S, "255,200,130", 0.6);
        for (const b of game.effects.boatLights()) add(b.x, b.y, 110 * S, "255,210,140", 0.6);
        add(land.start.x, land.start.y, 170 * S, "255,244,220", 0.7);
        // The dawn: a light from where you began that grows until it covers everything.
        const morning = game.morning;
        if (morning > 0) {
            const [x, y] = cam.toScreen(land.start.x, land.start.y);
            const far = Math.hypot(game.W, game.H) * 3.2;
            darkness.add(x, y, far * morning, "255,238,210", 1.4 * morning);
            darkness.add(game.W / 2, game.H / 2, Math.max(game.W, game.H) * 3, "255,240,220", morning * morning);
        }
        // From far away, the whole land shows a little, so the map view isn't black.
        if (cam.zoomed > 0) {
            darkness.add(game.W / 2, game.H / 2, Math.max(game.W, game.H) * 3, "60,64,90", cam.zoomed * 0.8);
        }
    }

    // The bright hearts of lights over the night, and the marks over people's heads.
    #drawShine(ctx, people, close) {
        const { game } = this;
        const { land, time } = game;
        const S = land.S;
        shine(ctx, land.start.x, land.start.y, 22 * S, "255,236,200", 0.85);
        crossOfLight(ctx, land.start.x, land.start.y, 56 * S, 0.7 * game.crosses, time);
        for (const f of game.fires.list) {
            shine(ctx, f.x, f.y, 22 * S * (1 + Math.sin(time * 11 + f.x) * 0.08), "255,160,80", f.glow);
        }
        for (const p of land.posts) shine(ctx, p.x, p.y, 10 * S, "255,210,140", 0.9);
        const lantern = lanternOf(game.you, PERSON * S, time);
        shine(ctx, lantern.x, lantern.y, 13 * S, "255,226,160", 0.95);
        for (const v of land.villages) if (v.church) shine(ctx, v.church.x, v.church.y, 30 * S, "255,240,210", 0.6);
        if (!close) return; // from far away the marks over people are too small to see
        for (const p of people) {
            if (p.carrying && game.crosses > 0) {
                const y = p.y - 17 * S;
                const bright = game.crosses * (1 - p.fade) * (p.choked ? 0.5 : 1);
                shine(ctx, p.x, y, 10 * S, "255,226,150", 0.5 * bright);
                ctx.globalAlpha = Math.max(0.15, bright);
                crossMark(ctx, p.x, y, 10 * S, "#fff6dc");
                ctx.globalAlpha = 1;
            }
            if (p.carrying && p.cheer > 0.02) ring(ctx, p.x, p.y, 15 * S, p.cheer, "rgba(255,236,190,0.9)", 2 * S);
            const mark = this.#thought(p);
            if (mark) bubble(ctx, p.x + 11 * S, p.y - 20 * S, mark, time, S);
        }
    }

    // What someone's bubble says while they listen: a quick "!" for stony ground, a "?" for
    // thorny ground thinking it over, "…" otherwise, and "no" when they've turned away.
    #thought(p) {
        const { game } = this;
        if (p.saidNo > 0) return "no";
        if (p.carrying || p.progress <= 0.02 || game.time - (p.heardAt ?? -1) > 0.25) return null;
        if (p.heart === "stony") return "!";
        if (p.heart === "thorny") return "?";
        return "…";
    }

    // Rain, snow or dust over the screen while you're somewhere it's storming.
    #drawWeather(ctx, dt) {
        const { game } = this;
        if (!game.here || game.cam.zoomed > 0.5) return;
        game.weather.draw(ctx, dt, game.W, game.H, game.here, game.time);
    }
}
