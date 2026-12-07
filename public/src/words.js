// A verse that fades in over the scene, then away. The last one stays.
export class Words {
    constructor(host) {
        this.box = document.createElement("div");
        this.box.className = "lamp-words";
        this.box.innerHTML = `<p class="lamp-text"></p><p class="lamp-ref"></p><p class="lamp-note"></p>`;
        host.append(this.box);
        this.timer = 0;
    }

    show({ text, ref }, { hold = 9, final = false, bare = false, note = "" } = {}) {
        clearTimeout(this.timer);
        this.box.classList.remove("shown");
        this.timer = setTimeout(() => {
            this.box.querySelector(".lamp-text").textContent = text;
            this.box.querySelector(".lamp-ref").textContent = bare ? "" : ref;
            this.box.querySelector(".lamp-note").textContent = typeof note === "function" ? note() : note;
            this.box.classList.toggle("final", final);
            this.box.classList.add("shown");
            if (!final) this.timer = setTimeout(() => this.box.classList.remove("shown"), hold * 1000);
        }, 700);
    }

    hide() {
        clearTimeout(this.timer);
        this.box.classList.remove("shown", "final");
    }
}

const QUIET = 16; // seconds of quiet after a verse before the next can come

// Steps of the story, shown in order as the game reaches them. A verse always gets its full
// time on screen before the next one comes, however fast the game moves.
export class Story {
    constructor(words, steps) {
        this.words = words;
        this.steps = steps; // [{ at, verse, ...options for Words.show, then }]
        this.reset();
    }

    reset() {
        this.next = 0;
        this.waitUntil = 0;
        this.asides = [];
        this.told = new Set();
        this.words.hide();
    }

    // A verse for something that has just happened. Each is told once, in a quiet moment
    // between the main steps, and never before the story has begun.
    aside(key, verse, options = {}) {
        if (this.told.has(key)) return;
        this.told.add(key);
        this.asides.push({ verse, ...options });
    }

    update(reached) {
        const now = performance.now();
        if (now < this.waitUntil) return;
        const step = this.steps[this.next];
        if (step && reached >= step.at) {
            this.next++;
            if (step.verse) this.#tell(step, now);
            else if (step.pause) this.waitUntil = now + step.pause * 1000; // a moment with no words
            step.then?.();
            return;
        }
        if (this.next > 0 && this.asides.length) this.#tell(this.asides.shift(), now);
    }

    #tell(step, now) {
        this.words.show(step.verse, step);
        this.waitUntil = now + ((step.hold ?? 9) + QUIET) * 1000;
    }
}
