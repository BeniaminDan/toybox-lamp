import { createToybar } from "../vendor/toybar/index.js";
import { clamp, ease, distance } from "./maths.js";
import { freshSeed, seeded } from "./random.js";
import { Land } from "./land.js";
import { Ground } from "./ground.js";
import { Crowd } from "./crowd.js";
import { Fires } from "./fires.js";
import { Walker } from "./walker.js";
import { Pointer } from "./pointer.js";
import { MiniMap } from "./minimap.js";
import { Title } from "./title.js";
import { Weather } from "./weather.js";
import { Animals } from "./animals.js";
import { Saved } from "./saved.js";
import { Badges } from "./badges.js";
import { Panels } from "./panels.js";
import { Effects } from "./effects.js";
import { LampSound } from "./sound.js";
import { Darkness } from "./light.js";
import { Words, Story } from "./words.js";
import { VERSES } from "./verses.js";
import { Camera } from "./camera.js";
import { Scene } from "./scene.js";

const SIZES = [3, 5, 7];
const RAISE_TIME = 3; // seconds your lantern stays raised
const RAISE_REST = 6; // seconds after that before you can raise it again
const DAWN = 9; // seconds the dawn takes to spread over the whole land
const CARD_DELAY = 10; // seconds after the last verse appears before the end card
const CRACKLES = 7; // snaps a second from a fire right beside you
// Vibration patterns, in ms, for phones.
const BUZZ = {
    share: 15,
    raise: 10,
    sent: [10, 30, 10],
    church: 25,
    reached: [30, 50, 30, 50, 60],
    badge: [12, 40, 12],
};

// The game: you, a lantern, and a dark land of nations to carry the light into.
export class Lamp {
    #showingSize = false; // true while the game itself is changing the toolbar's size choice

    constructor(host, canvas) {
        this.host = host;
        this.canvas = canvas;
        this.ctx = canvas.getContext("2d");
        this.W = 0;
        this.H = 0;
        this.nationCount = SIZES[1];
        this.darkness = new Darkness("32,34,52");
        this.cam = new Camera();
        this.scene = new Scene(this);
        this.words = new Words(host);
        this.title = new Title(host);
        this.map = new MiniMap(host);
        // Inside the portfolio's frame the toolbar has no home button, so the map takes its corner.
        this.map.box.classList.toggle("framed", window.self !== window.top);
        this.saved = new Saved();
        this.badges = new Badges(this.saved);
        this.panels = new Panels(host, () => this.bar?.hint(""));
        this.sound = new LampSound();
        this.touchScreen = matchMedia("(pointer: coarse)").matches;
        this.pointer = new Pointer(canvas, {
            tap: () => this.tap(),
            press: (x, y) => {
                this.sound.wake();
                this.#press(x, y);
            },
            release: (x, y) => this.#release(x, y),
        });
        this.story = new Story(this.words, this.#storySteps());
        this.bar = this.#makeToolbar(host);
        this.nationCount = this.bar.get("nations"); // the toolbar may remember or be told a size
        this.sound.set(this.bar.get("sound") === true);
    }

    #makeToolbar(host) {
        const bar = createToybar(host, {
            name: "Lamp",
            hint: "Move to **walk with your lamp**",
            help: [
                "Move, or drag a finger, and you walk towards it. Paths are quicker; rivers are slow to wade.",
                "Stay close to someone for a moment to share your light with them. In time they'll share it too.",
                "Tap to raise your lantern: people nearby turn to look and are readier to listen.",
                "Drag from someone carrying the light to a far place to send them there.",
                "The map in the corner shows the nations; Nations under it counts each one live. Press Map to see the whole land.",
                "The Diary keeps your badges and the family tree of everyone who took the light.",
            ],
            url: "https://lamp.beniamindan.com/",
            backdrop: this.canvas,
            remember: true,
            readAddress: true,
            system: ["home", "sound", "help", "fullscreen", "share"],
            soundOn: true,
            items: [
                {
                    type: "choice",
                    id: "nations",
                    label: "Nations",
                    value: this.nationCount,
                    options: SIZES.map((n) => ({ value: n, label: `${n} nations` })),
                },
                { type: "sep" },
                { type: "readout", id: "reached", value: "", variant: "tag" },
                { type: "action", id: "map", label: "Map", variant: "ghost" },
                { type: "action", id: "diary", label: "Diary", variant: "ghost" },
                { type: "action", id: "again", label: "Start over", variant: "ghost" },
            ],
        });
        bar.on("nations", (n) => this.#showingSize || this.#askToStartOver(n));
        bar.on("map", () => (this.mapWanted = !this.mapWanted));
        bar.on("diary", () => this.openDiary());
        bar.on("again", () => this.#askToStartOver(this.nationCount));
        bar.on("sound", (on) => this.sound.set(on));
        return bar;
    }

    // The story, step by step; each step waits for the one before it.
    #storySteps() {
        const summary = () => {
            const mine = this.crowd.byYou;
            const line = this.crowd.longestLine;
            return `You shared with ${mine}. Through them, ${this.crowd.carrying - mine} more, in ${this.land.nations.length} nations. The longest line of people who passed it on: ${line}.`;
        };
        return [
            { at: 1, verse: VERSES.lamp, bare: true, hold: 8, then: () => this.bar.hint("") }, // the how-to line has done its job
            { at: 2, verse: VERSES.faithfulMen, hold: 11, then: () => this.bar.toast("Tap to raise your lantern") },
            {
                at: 3,
                verse: VERSES.goYe,
                then: () => this.bar.toast("Drag from someone carrying the light to send them far away"),
            },
            {
                at: 4,
                verse: VERSES.ye,
                then: () => {
                    this.crossesShown = true;
                    this.crowd.churches = true;
                },
            },
            { at: 5, verse: VERSES.lightOfTheWorld },
            { at: 6, verse: VERSES.greatLight, hold: 10 },
            { at: 7, pause: DAWN, then: () => this.#dawn() },
            { at: 8, verse: VERSES.allNations, final: true, note: summary, then: () => this.#finish() },
        ];
    }

    #storyReached() {
        const nations = this.land.nations;
        const reached = nations.filter((n) => n.reached).length;
        const steps = [
            this.crowd.byYou > 0,
            this.crowd.people.some((p) => p.generation >= 2),
            this.visited.size >= 2,
            reached >= 1,
            reached >= Math.ceil(nations.length / 2),
            reached >= nations.length - 1,
            reached === nations.length,
            reached === nations.length,
        ];
        const first = steps.indexOf(false);
        return first === -1 ? steps.length : first;
    }

    start() {
        const S = clamp(Math.min(this.W, this.H) / 380, 1, 1.7); // a close view: you see your village, not the land
        const seed = freshSeed();
        this.land = new Land({ nations: this.nationCount, S, seed });
        this.crowd = new Crowd(this.land, seeded(seed + 2));
        this.fires = new Fires(this.land, seeded(seed + 1));
        this.weather = new Weather(this.land, seeded(seed + 3));
        this.animals = new Animals(this.land, seeded(seed + 4));
        this.effects = new Effects(this.land, seeded(seed + 5));
        this.ground = new Ground(this.land);
        this.you = new Walker(this.land.start.x, this.land.start.y);
        this.cam.reset(this.you);
        this.mapWanted = false;
        this.dragging = null;
        this.raised = -RAISE_REST;
        this.ending = false;
        this.dawnAt = null;
        this.bells = [];
        this.crossesShown = false;
        this.crosses = 0;
        this.time = 0;
        this.visited = new Set();
        this.here = null;
        this.hereFor = 0;
        this.heard = 0; // shares already chimed
        this.gameBadges = []; // won in this game, for the end card
        this.cardAt = null;
        this.panels.close();
        this.story.reset();
        this.map.setLand(this.land, Math.min(this.W, this.H) < 500 ? 100 : 150);
    }

    // Starting over loses the game in progress, so it asks first once you've begun.
    #askToStartOver(nations) {
        const begun = this.crowd.carrying > 0 && !this.ending;
        if (!begun) {
            this.#startWith(nations);
            return;
        }
        this.#showSize(this.nationCount); // until they say yes
        const size = nations === this.nationCount ? "" : ` with ${nations} nations`;
        this.panels.confirm(`Start over${size}?`, "A new land is laid out and this game is lost.", {
            yesLabel: "Start over",
            noLabel: "Keep going",
            yes: () => this.#startWith(nations),
        });
    }

    #startWith(nations) {
        this.nationCount = nations;
        this.#showSize(nations);
        this.start();
    }

    // Puts a size on the toolbar. The toolbar reports every change, even this one, so it's
    // ignored here; otherwise each report would set it again, forever.
    #showSize(nations) {
        this.#showingSize = true;
        try {
            this.bar.set("nations", nations);
        } finally {
            this.#showingSize = false;
        }
    }

    // A tap raises your lantern for a moment (or leaves the map view).
    tap() {
        if (this.mapWanted) {
            this.mapWanted = false;
            return;
        }
        if (this.ending || this.dragging || this.raised > -RAISE_REST) return;
        this.raised = RAISE_TIME;
        this.crowd.raise(this.you);
        this.sound.raise();
        this.#buzz("raise");
    }

    // Pressing on someone who carries the light starts a drag to send them somewhere.
    #press(x, y) {
        if (this.ending || this.mapWanted) return;
        const spot = this.cam.toLand(x, y);
        const reach = 22 * this.land.S;
        const pick = this.crowd.people.find(
            (p) => p.carrying && !p.hidden && !p.inside && Math.hypot(p.x - spot.x, p.y - spot.y) < reach,
        );
        if (pick) this.dragging = { who: pick, x: spot.x, y: spot.y };
    }

    #release(x, y) {
        const drag = this.dragging;
        this.dragging = null;
        if (!drag) return;
        const spot = this.cam.toLand(x, y);
        if (Math.hypot(spot.x - drag.who.x, spot.y - drag.who.y) < 80 * this.land.S) return;
        if (!this.crowd.send(drag.who, spot)) {
            this.bar.toast("They need a moment before they can go");
            return;
        }
        this.title.show("Sent", `to ${this.land.nationAt(spot.x, spot.y).name}`);
        this.sound.sent(this.#placeOf(drag.who).where);
        this.#buzz("sent");
    }

    resize(width, height) {
        const first = !this.W;
        this.W = width;
        this.H = height;
        this.darkness.resize(width, height);
        this.cam.resize(width, height);
        if (first) this.start();
    }

    frame(dt) {
        this.time += dt;
        this.#update(dt);
        this.scene.draw(dt);
    }

    // ---- Each frame ----

    #update(dt) {
        const { land, you } = this;
        const walking = this.pointer.aiming && !this.ending && !this.mapWanted && !this.dragging && !this.panels.open;
        const target = walking ? this.cam.toLand(this.pointer.x, this.pointer.y) : null;
        if (this.dragging) Object.assign(this.dragging, this.cam.toLand(this.pointer.x, this.pointer.y));
        this.raised -= dt;
        // Your arm goes up quickly and comes down at the end.
        you.raised = this.raised > 0 ? Math.min(1, (RAISE_TIME - this.raised) * 5, this.raised * 3) : 0;
        you.update(dt, target, land);
        this.weather.update(dt);
        this.fires.update(dt, this.weather);
        const reached = this.crowd.update(dt, {
            you,
            fires: this.fires,
            weather: this.weather,
            ending: this.ending,
            time: this.time,
        });
        for (const nation of reached) {
            this.title.show(nation.name, "The light has taken root here", true);
            if (land.nations.filter((n) => n.reached).length === 1) this.bar.toast("Press Map to see the whole land");
            this.sound.reached();
            this.#buzz("reached");
        }
        this.#tellEvents();
        this.#listen(dt);
        this.#ringBells();
        if (this.cardAt !== null && this.time >= this.cardAt && !this.panels.open) this.#showEndCard();
        this.animals.update(dt, { you, people: this.crowd.people, weather: this.weather, time: this.time });
        this.effects.update(dt, [you, ...this.crowd.people.filter((p) => p.moving && !p.hidden)], this.time);
        this.#noticeNation(dt);
        if (this.crossesShown) this.crosses = Math.min(1, this.crosses + dt / 3);
        this.story.update(this.#storyReached());
        this.cam.update(dt, you, land, this.mapWanted || this.ending);
        const done = land.nations.filter((n) => n.reached).length;
        const reachedText = `${done} / ${land.nations.length} nations`;
        if (reachedText !== this.reachedText) this.bar.set("reached", reachedText); // setting it makes it ping
        this.reachedText = reachedText;
        const mine = this.crowd.byYou;
        this.map.update(dt, {
            you,
            here: this.here,
            people: this.crowd.people,
            view: this.cam.view(),
            stats: `${mine} by you · ${this.crowd.carrying - mine} through them`,
        });
    }

    // Every nation reached: the view pulls back over the whole land, dawn spreads out from
    // where you began, and every church bell rings, nearest first.
    #dawn() {
        this.ending = true;
        this.dawnAt = this.time;
        const { start } = this.land;
        this.bells = this.land.villages
            .filter((v) => v.church)
            .sort((a, b) => distance(a, start) - distance(b, start))
            .slice(0, 12)
            .map((v, k) => ({ at: this.time + 1.5 + k * 0.6, church: v.church }));
        this.sound.dawn();
        this.#buzz("reached");
    }

    // The badges for finishing, and what's kept for next time.
    #finish() {
        const mine = this.crowd.byYou;
        const results = { mine, through: this.crowd.carrying - mine, nations: this.land.nations.length };
        this.saved.addReached(this.crowd.carrying);
        for (const badge of this.badges.check("done", results)) this.#won(badge);
        this.cardAt = this.time + CARD_DELAY;
    }

    #showEndCard() {
        this.cardAt = null;
        this.words.hide();
        this.panels.finished(
            { numbers: this.#numbers(), badges: this.gameBadges },
            { onAgain: () => this.start(), onStay: () => (this.mapWanted = true) },
        );
    }

    // This game's numbers, and a line of totals from every game.
    #numbers() {
        const mine = this.crowd.byYou;
        const nations = this.land.nations;
        const games = this.saved.finished;
        return {
            total: this.crowd.carrying,
            game: [
                ["Nations", `${nations.filter((n) => n.reached).length} / ${nations.length}`],
                ["By you", mine],
                ["Through them", this.crowd.carrying - mine],
                ["Longest line", this.crowd.longestLine],
            ],
            minutes: Math.max(1, Math.round(this.time / 60)),
            ever: [`${games} ${games === 1 ? "game" : "games"} finished`, `${this.saved.reached} reached in all`],
        };
    }

    openDiary() {
        this.panels.diary({
            numbers: this.#numbers(),
            tree: this.crowd.tree(this.you),
            badges: this.badges.list(),
            earned: this.badges.earned,
        });
    }

    // What just happened among the people: a verse from the parable the first time each
    // thing happens, and a new church shows on its roof.
    #tellEvents() {
        const asides = {
            refused: ["wayside", VERSES.wayside],
            quick: ["stony", VERSES.stony],
            fell: ["withered", VERSES.withered],
            choked: ["thorns", VERSES.thorns],
            fruitful: ["good", VERSES.goodGround],
        };
        for (const event of this.crowd.events) {
            const name = event.type ?? event;
            for (const badge of this.badges.check(name)) this.#won(badge);
            if (event.type === "church") {
                const church = event.village.church;
                this.ground.refresh(church.x, church.y, church.r * 2);
                this.title.show("A church", `in ${this.land.nations[event.village.nation].name}`, true);
                const { where, near } = this.#placeOf(church);
                this.sound.church(where, Math.max(near, 0.25)); // a new church is news, even far away
                this.#buzz("church");
                continue;
            }
            if (asides[event]) this.story.aside(...asides[event]);
        }
    }

    #ringBells() {
        while (this.bells.length && this.bells[0].at <= this.time) {
            const { church } = this.bells.shift();
            this.sound.church(this.#placeOf(church).where, 0.5);
        }
    }

    // How far the dawn has come, from 0 to 1.
    get morning() {
        return this.dawnAt === null ? 0 : ease(clamp((this.time - this.dawnAt) / DAWN, 0, 1));
    }

    // How far your raised lantern has swelled, from 0 to 1 and back.
    get lanternSwell() {
        return this.raised > 0 ? Math.sin((this.raised / RAISE_TIME) * Math.PI) : 0;
    }

    // While your lantern rests after being raised, how far it is from ready (0 to 1), or null.
    get lanternResting() {
        return this.raised <= 0 && this.raised > -RAISE_REST ? -this.raised / RAISE_REST : null;
    }

    // Badges won at the end go on the end card; ones won while playing pop up at once.
    #won(badge) {
        this.gameBadges.push(badge);
        if (!this.ending) this.panels.badgeWon(badge, this.map.box.getBoundingClientRect().right);
        this.sound.badge();
        this.#buzz("badge");
    }

    #buzz(kind) {
        if (this.touchScreen) navigator.vibrate?.(BUZZ[kind]);
    }

    // Where something is for the ears: how far across the screen (0 to 1), and how close to
    // you (1 right beside you, 0 at the edge of hearing).
    #placeOf(spot) {
        const [x] = this.cam.toScreen(spot.x, spot.y);
        const reach = (0.6 * Math.hypot(this.W, this.H)) / this.cam.zoom;
        return { where: clamp(x / this.W, 0, 1), near: clamp(1 - distance(spot, this.you) / reach, 0, 1) };
    }

    // The sounds of the moment: a chime for every new share within earshot, the weather where
    // you are, and the crackle of a fire beside you.
    #listen(dt) {
        const shares = this.crowd.shares;
        for (; this.heard < shares.length; this.heard++) {
            const s = shares[this.heard];
            const { where, near } = this.#placeOf({ x: s.bx, y: s.by });
            if (near > 0) this.sound.share(s.line, where, near, s.mine);
            if (s.mine) this.#buzz("share");
        }
        const quiet = 1 - this.cam.zoomed;
        if (this.here) {
            const kind = this.weather.stormOver(this.here).kind;
            const storm = this.weather.at(this.you.x, this.you.y);
            this.sound.weather(kind, Math.max(storm, kind === "snow" ? 0.25 : 0) * quiet);
        }
        const S = this.land.S;
        for (const f of this.fires.list) {
            const near = 1 - distance(f, this.you) / (220 * S);
            if (near > 0 && quiet > 0 && f.glow > 0.5 && Math.random() < CRACKLES * near * dt) {
                this.sound.crackle(this.#placeOf(f).where, near * quiet);
            }
        }
    }

    // When you've been in a new nation for a moment, its name comes up.
    #noticeNation(dt) {
        const nation = this.land.nationAt(this.you.x, this.you.y);
        if (nation !== this.here) {
            this.here = nation;
            this.hereFor = 0;
            return;
        }
        this.hereFor += dt;
        if (this.hereFor > 0.6 && !this.visited.has(nation)) {
            this.visited.add(nation);
            const note = nation.reached ? "Reached" : `${nation.people} people live here`;
            this.title.show(nation.name, note, nation.reached);
        }
    }
}
