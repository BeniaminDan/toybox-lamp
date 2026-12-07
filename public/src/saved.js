// What the toy remembers between visits: badges, and how many games and people in all.
// Storage can be missing or full (private windows, some embeds), so every call is allowed to fail.
const KEY = "lamp";

export class Saved {
    constructor(storage = globalThis.localStorage) {
        this.storage = storage;
        this.data = { badges: [], reached: 0, finished: 0, ...this.#read() };
    }

    #read() {
        try {
            return JSON.parse(this.storage?.getItem(KEY) ?? "{}") ?? {};
        } catch {
            return {};
        }
    }

    #write() {
        try {
            this.storage?.setItem(KEY, JSON.stringify(this.data));
        } catch {
            // Nothing to do: the toy still works, it just forgets.
        }
    }

    hasBadge(id) {
        return this.data.badges.includes(id);
    }

    addBadge(id) {
        if (this.hasBadge(id)) return false;
        this.data.badges.push(id);
        this.#write();
        return true;
    }

    addReached(count) {
        this.data.reached += count;
        this.data.finished += 1;
        this.#write();
    }

    get reached() {
        return this.data.reached;
    }

    get finished() {
        return this.data.finished;
    }
}
