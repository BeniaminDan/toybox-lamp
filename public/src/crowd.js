import { TAU, distance } from "./maths.js";
import { Movement, BODY } from "./movement.js";
import { Jobs } from "./jobs.js";
import { needed } from "./nations.js";

const NEAR = 56; // px you need to be from someone to share with them
const TALK_RANGE = 1.25; // times NEAR: walk further than this and the conversation breaks off
const FORGET = 0.8; // how much of a talk someone forgets each second once it breaks off
const SHARE_YOU = 4; // seconds you take to share
const SHARE_THEM = 10; // seconds someone who carries the light takes
const GROW = 26; // seconds someone new takes to grow into the light before they go out
const SIGHT = 300; // px they look around for someone to share with
const CHURCH = 5; // people carrying the light in one village before it gets a church
const SENDS = 40; // seconds between a church sending someone out again

// The parable of the sower: four kinds of ground, picked at random for each person.
// `pace` scales how long sharing with them takes.
const HEARTS = {
    good: { weight: 0.45, pace: 1 },
    stony: { weight: 0.2, pace: 0.55 }, // a quick yes, then it fades unless someone helps
    thorny: { weight: 0.2, pace: 1.8 }, // slow, and drawn away by the fires
    wayside: { weight: 0.15, pace: 1 }, // says no; now and then softens
};
const REFUSE_AT = 0.45; // how far into sharing the wayside turn away
const FRUIT = [1, 2, 2, 3, 3, 5]; // thirty, sixty and a hundredfold: how many good ground pass it on to

function pickHeart(rng) {
    let roll = rng.next();
    for (const [name, { weight }] of Object.entries(HEARTS)) {
        roll -= weight;
        if (roll < 0) return name;
    }
    return "good";
}

// Everyone in the land: where they live, whether they carry the light, and how they move.
// Each frame `events` lists what happened, for the story: refused, quick, accepted, fell,
// rekindled, choked, fruitful, and churches built.
export class Crowd {
    constructor(land, rng) {
        this.land = land;
        this.S = land.S;
        this.rng = rng;
        this.people = [];
        this.shares = []; // every time the light was passed on: from where, to where, and when
        this.events = [];
        this.listener = null; // who you're sharing with right now
        this.churches = false; // allowed once the story has shown the cross
        this.move = new Movement(land, rng);
        this.jobs = new Jobs(land, rng, this.move);
        for (const village of land.villages) {
            const count = Math.round(village.houses.length * (village.big ? 1.6 : 2)) + rng.int(0, 3);
            for (let i = 0; i < count; i++) this.people.push(this.#person(village));
        }
        for (const nation of land.nations) {
            nation.needed = needed(nation.people);
            nation.carrying = 0;
            nation.reached = false;
        }
    }

    #person(village) {
        const { rng, S } = this;
        const nation = this.land.nations[village.nation];
        nation.people++;
        const a = rng.range(0, TAU);
        const d = rng.range(30, 130) * S;
        const home = { x: village.x + Math.cos(a) * d, y: village.y + Math.sin(a) * d };
        this.land.collide(home, (BODY + 4) * S); // never inside a house or a tree, where they'd push forever
        const heart = pickHeart(rng);
        return {
            ...home,
            home,
            village,
            nation: nation.index,
            vx: 0,
            vy: 0,
            heading: rng.range(0, TAU),
            phase: rng.range(0, TAU),
            wander: rng.range(0, TAU),
            look: rng.int(0, 999),
            hat: nation.kind.hats[rng.int(0, nation.kind.hats.length - 1)],
            heart,
            child: rng.next() < 0.14,
            task: null, // a job they're off doing: water, fish, wood, market or indoors
            gives: heart === "good" ? FRUIT[rng.int(0, FRUIT.length - 1)] : 1,
            carrying: false,
            generation: 0,
            progress: 0,
            shared: 0,
            rest: 0,
            grown: 0,
            fade: 0, // 0 bright, 1 gone out
            fadeIn: 0, // seconds before a stony one starts to fade
            cheer: 0, // how far someone has got encouraging a fading one
            wait: 0, // seconds before they'll listen again after saying no
            saidNo: 0, // seconds left showing that they said no
            goal: null,
            fire: null,
        };
    }

    get carrying() {
        return this.people.filter((p) => p.carrying).length;
    }

    get byYou() {
        return this.people.filter((p) => p.generation === 1).length;
    }

    // Everyone who took the light, as a tree with you at the root.
    tree(you) {
        const nodes = new Map([[you, { children: [], lit: true }]]);
        const nodeOf = (p) => {
            if (!nodes.has(p)) nodes.set(p, { children: [], lit: p.carrying });
            return nodes.get(p);
        };
        for (const p of this.people) {
            if (p.parent) nodeOf(p.parent).children.push(nodeOf(p));
        }
        return nodes.get(you);
    }

    get longestLine() {
        return Math.max(0, ...this.people.map((p) => p.generation));
    }

    // Moves everyone on by `dt`. Returns the nations reached this frame.
    update(dt, { you, fires, weather, ending, time }) {
        this.events = [];
        this.time = time;
        this.weather = weather;
        this.#pickListener(you, ending);
        const taken = new Set(this.people.map((p) => p.goal).filter(Boolean));
        const helpers = this.people.filter((p) => p.carrying && p.fade === 0 && p.rest <= 0);

        for (const p of this.people) {
            p.moving = false;
            p.wait = Math.max(0, p.wait - dt);
            p.saidNo = Math.max(0, p.saidNo - dt);
            p.warm = Math.max(0, (p.warm ?? 0) - dt);
            if (p !== this.listener && !p.listening && this.#shelter(p, dt)) continue;
            if (!p.carrying) {
                if (p === this.listener) {
                    if (this.#listen(p, you, dt, SHARE_YOU) !== null) this.listener = null;
                    continue;
                }
                if (!p.listening) p.progress = Math.max(0, p.progress - dt * FORGET);
                p.listening = false;
                this.#live(p, fires, dt);
                continue;
            }
            this.#fading(p, you, helpers, dt);
            if (!p.carrying) continue;
            if (p.rest > 0) {
                // Growing into the light, or catching their breath after sharing.
                p.rest -= dt;
                p.grown = Math.min(1, p.grown + dt / GROW);
                this.move.slow(p, 0.9);
                continue;
            }
            if (p.sentTo) {
                this.#travel(p, dt);
                continue;
            }
            if (p.heart === "thorny" && this.#drawnToFire(p, fires, dt)) continue;
            if (p.shared >= p.gives || p.fade > 0) {
                // They've passed it on to all they will; now they live by it at home.
                this.#live(p, { list: [] }, dt);
                continue;
            }
            this.#goSharing(p, taken, dt);
        }
        const steady = (p) => p === this.listener || p.listening || p.progress > 0.02 || p.inside || p.hidden;
        this.move.spaceOut(this.people, you, steady, dt);
        for (const p of this.people) this.move.step(p, dt);
        this.#churches(dt);
        return this.#count();
    }

    // You keep talking with the same person until they've decided, or you walk away.
    #pickListener(you, ending) {
        const current = this.listener;
        if (ending) {
            this.listener = null;
            return;
        }
        const inRange = current && distance(current, you) < NEAR * TALK_RANGE * this.S;
        if (inRange && !current.carrying && current.wait === 0) return;
        this.listener = this.#nearestDark(you, new Set(), NEAR);
    }

    // Someone is being shared with. Returns "yes", "no", or null while they're still listening.
    #listen(p, from, dt, seconds) {
        const warm = p.warm > 0 ? 0.6 : 1; // a raised lantern makes the next talk quicker
        p.progress += dt / (seconds * HEARTS[p.heart].pace * warm);
        p.heardAt = this.time; // for the thought bubble: only while someone is actually talking to them
        this.move.slow(p, 0.6);
        p.heading = Math.atan2(from.y - p.y, from.x - p.x);
        if (p.heart === "wayside" && p.progress >= REFUSE_AT) {
            p.progress = 0;
            p.wait = 40;
            p.saidNo = 2.5;
            p.heading += Math.PI; // turns away
            this.events.push("refused");
            p.saidNoBefore = true;
            if (this.rng.next() < 0.35) p.heart = "thorny"; // the ground softens a little
            return "no";
        }
        if (p.progress < 1) return null;
        p.carrying = true;
        p.parent = from;
        p.generation = from.generation === undefined ? 1 : from.generation + 1;
        p.rest = GROW * (0.8 + this.rng.next() * 0.4);
        p.grown = 0;
        p.progress = 0;
        p.goal = null;
        p.fade = 0;
        p.fadeIn = this.rng.range(40, 75);
        this.shares.push({
            ax: from.x,
            ay: from.y,
            bx: p.x,
            by: p.y,
            at: this.time,
            line: p.generation,
            mine: p.generation === 1,
        });
        this.events.push(p.heart === "stony" ? "quick" : "accepted");
        this.#noteAccepted(p, from);
        return "yes";
    }

    // The things about a yes that badges care about.
    #noteAccepted(p, from) {
        if (p.generation === 1) this.events.push("mine");
        if (p.generation === 2) this.events.push("second");
        if (p.fell) this.events.push("found");
        if (p.saidNoBefore) this.events.push("softened");
        if (p.task?.kind === "fish") this.events.push("fisher");
        if (this.weather.at(p.x, p.y) > 0.4) this.events.push("storm");
        if (from.wasSent) this.events.push("missionary");
    }

    // Sends someone carrying the light off to a far place. They settle there and start sharing.
    send(p, spot) {
        if (!p.carrying || p.rest > 0 || p.fade > 0) return false;
        p.sentTo = spot;
        p.wasSent = true;
        p.goal = null;
        p.task = null;
        p.gives = Math.max(p.gives, p.shared + 2);
        this.events.push("sent");
        return true;
    }

    #travel(p, dt) {
        this.move.seek(p, p.sentTo.x, p.sentTo.y, 38 * this.S, dt);
        if (distance(p, p.sentTo) > 30 * this.S) return;
        p.home = { ...p.sentTo };
        p.sentTo = null;
        this.events.push("arrived");
    }

    // Your raised lantern: people nearby turn and come a few steps closer, and are readier to
    // listen for a while.
    raise(you) {
        const reach = 230 * this.S;
        for (const p of this.people) {
            if (p.carrying || p.hidden || p.inside || distance(p, you) > reach) continue;
            p.heading = Math.atan2(you.y - p.y, you.x - p.x);
            p.warm = 20; // seconds they stay readier to listen
            if (p.heart !== "wayside") {
                p.vx += Math.cos(p.heading) * 30 * this.S;
                p.vy += Math.sin(p.heading) * 30 * this.S;
            }
        }
    }

    // In a storm people go indoors, and come out again once it has passed. Anyone in the middle
    // of a conversation stays out until it's done.
    #shelter(p, dt) {
        const storm = this.weather.at(p.x, p.y);
        if (p.inside) {
            if (storm > 0.2) return true;
            p.inside = null;
            return false;
        }
        if (storm < 0.4 || p.progress > 0.02) return false;
        const house = p.village.houses.reduce((a, b) =>
            Math.hypot(a.x - p.x, a.y - p.y) < Math.hypot(b.x - p.x, b.y - p.y) ? a : b,
        );
        if (distance(p, house) < house.r + 16 * this.S) {
            p.inside = house;
            p.vx = 0;
            p.vy = 0;
            return true;
        }
        this.move.seek(p, house.x, house.y, 40 * this.S, dt);
        return true;
    }

    // Stony ground: after a while the light starts to fade. Someone coming alongside for a
    // moment brings it back for good; if nobody does, it goes out.
    #fading(p, you, helpers, dt) {
        if (p.heart !== "stony" || p.village.church) return;
        p.fadeIn -= dt;
        if (p.fadeIn > 0) return;
        const near = [you, ...helpers].some((h) => h !== p && distance(h, p) < NEAR * 1.2 * this.S);
        if (near) {
            p.cheer += dt / 2;
            if (p.cheer >= 1) {
                p.heart = "good";
                p.gives = p.shared + 1;
                p.fade = 0;
                p.cheer = 0;
                this.events.push("rekindled");
            }
            return;
        }
        p.cheer = Math.max(0, p.cheer - dt * 0.5);
        const storm = this.weather.at(p.x, p.y) > 0.4 ? 2 : 1; // bad weather wears it down faster
        p.fade = Math.min(1, p.fade + (dt / 20) * storm);
        if (p.fade < 1) return;
        p.carrying = false;
        p.fell = true;
        p.fade = 0;
        p.heart = "thorny"; // harder to reach a second time
        p.wait = 20;
        this.events.push("fell");
    }

    // Thorny ground: a burning fire pulls them away, and while they're there they don't share.
    #drawnToFire(p, fires, dt) {
        const fire = fires.list.find((f) => f.glow > 0.5 && distance(p, f) < 220 * this.S);
        p.choked = Boolean(fire);
        if (!fire) return false;
        this.events.push("choked");
        const a = Math.atan2(p.y - fire.y, p.x - fire.x);
        this.move.seek(p, fire.x + Math.cos(a) * 46 * this.S, fire.y + Math.sin(a) * 46 * this.S, 22 * this.S, dt);
        return true;
    }

    #goSharing(p, taken, dt) {
        if (!p.goal || p.goal.carrying || p.goal.wait > 0) p.goal = this.#nearestDark(p, taken, SIGHT);
        if (!p.goal && this.rng.next() < dt * 0.08) p.goal = this.#further(p, taken);
        if (!p.goal) {
            this.move.amble(p, 16 * this.S, dt);
            return;
        }
        taken.add(p.goal);
        const q = p.goal;
        if (distance(p, q) > 30 * this.S) {
            this.move.seek(p, q.x, q.y, 24 * this.S, dt);
            return;
        }
        this.move.slow(p, 0.85);
        p.heading = Math.atan2(q.y - p.y, q.x - p.x);
        q.listening = true;
        const answer = this.#listen(q, p, dt, SHARE_THEM);
        if (answer === null) return;
        p.goal = null;
        if (answer === "no") return;
        p.shared++;
        p.rest = 10; // a while before the next one
        if (p.shared === 3) this.events.push("fruitful");
        if (p.shared === 5) this.events.push("hundredfold");
    }

    // Life without a task: near home, or huddled round a fire while it burns.
    #live(p, fires, dt) {
        const S = this.S;
        if (!p.fire && !p.carrying) {
            for (const f of fires.list) {
                if (f.glow > 0.5 && distance(p, f) < 170 * S && this.rng.next() < dt * 0.3) p.fire = f;
            }
        }
        if (p.fire && p.fire.glow > 0) {
            const a = Math.atan2(p.y - p.fire.y, p.x - p.fire.x);
            this.move.seek(p, p.fire.x + Math.cos(a) * 46 * S, p.fire.y + Math.sin(a) * 46 * S, 22 * S, dt);
            return;
        }
        p.fire = null;
        if (p.task) {
            this.jobs.work(p, dt);
            return;
        }
        if (!p.child && this.rng.next() < dt * 0.008 && this.#busy(p.village) < p.village.houses.length * 0.5) {
            p.task = this.jobs.choose(p);
            if (p.task) return;
        }
        // Children run about and play; grown-ups potter near home.
        const roam = (p.child ? 80 : 40) * S;
        if (distance(p, p.home) > roam) this.move.seek(p, p.home.x, p.home.y, 14 * S, dt);
        else this.move.amble(p, (p.child ? 16 : 5) * S, dt);
    }

    // How many from a village are off on a job; only a few go at once, so villages stay lively.
    #busy(village) {
        return this.people.filter((q) => q.village === village && q.task).length;
    }

    // Once enough people in a village carry the light, one of its houses becomes a church. It
    // keeps stony ground from fading, and now and then sends someone out again.
    #churches(dt) {
        for (const village of this.land.villages) {
            const lit = this.people.filter((p) => p.village === village && p.carrying);
            if (!village.church) {
                if (!this.churches || lit.length < CHURCH) continue;
                village.church = village.houses.reduce((a, b) => (distance(a, village) < distance(b, village) ? a : b));
                village.church.church = true;
                village.sendIn = SENDS;
                this.events.push({ type: "church", village });
                continue;
            }
            village.sendIn -= dt;
            if (village.sendIn > 0) continue;
            village.sendIn = SENDS;
            const resting = lit.find((p) => p.shared >= p.gives);
            if (resting) resting.gives++;
        }
    }

    #nearestDark(p, taken, within) {
        let best = null;
        let bestGap = within * this.S;
        for (const q of this.people) {
            if (q.carrying || q.wait > 0 || q.inside || q.hidden || taken.has(q)) continue;
            const gap = distance(p, q);
            if (gap < bestGap) {
                best = q;
                bestGap = gap;
            }
        }
        return best;
    }

    // Nobody near: someone still in the dark in their own nation, or failing that, anywhere.
    #further(p, taken) {
        const lost = this.people.filter((q) => !q.carrying && q.wait === 0 && !q.inside && !q.hidden && !taken.has(q));
        const home = lost.filter((q) => q.nation === p.nation);
        const pool = home.length ? home : lost;
        return pool.length ? pool[Math.floor(this.rng.next() * pool.length)] : null;
    }

    // How many carry the light in each nation; returns the nations that have just been reached.
    #count() {
        const reached = [];
        for (const nation of this.land.nations) nation.carrying = 0;
        for (const p of this.people) {
            if (p.carrying) this.land.nations[p.nation].carrying++;
        }
        for (const nation of this.land.nations) {
            if (!nation.reached && nation.carrying >= nation.needed) {
                nation.reached = true;
                reached.push(nation);
            }
        }
        return reached;
    }
}
