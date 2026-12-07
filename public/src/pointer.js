// Where the pointer is over the canvas, whether it's pressed, and taps, presses and releases.
export class Pointer {
    constructor(canvas, { tap, press, release } = {}) {
        this.x = 0;
        this.y = 0;
        this.inside = false;
        this.down = false;
        this.touch = matchMedia("(pointer: coarse)").matches;
        let start = null;
        const place = (event) => {
            const box = canvas.getBoundingClientRect();
            this.x = event.clientX - box.left;
            this.y = event.clientY - box.top;
        };
        canvas.addEventListener("pointermove", (event) => {
            place(event);
            this.inside = true;
        });
        canvas.addEventListener("pointerdown", (event) => {
            place(event);
            this.inside = true;
            this.down = true;
            start = { x: this.x, y: this.y, at: performance.now() };
            press?.(this.x, this.y);
            try {
                canvas.setPointerCapture(event.pointerId);
            } catch {
                // Fine without: the pointer just stops being tracked outside the canvas.
            }
        });
        const end = () => {
            const quick =
                start && performance.now() - start.at < 300 && Math.hypot(this.x - start.x, this.y - start.y) < 10;
            this.down = false;
            start = null;
            release?.(this.x, this.y);
            if (quick) tap?.();
        };
        canvas.addEventListener("pointerup", end);
        canvas.addEventListener("pointercancel", () => {
            this.down = false;
            start = null;
        });
        canvas.addEventListener("pointerleave", (event) => {
            if (event.pointerType === "mouse") this.inside = false;
        });
    }

    // Whether you should be walking towards the pointer: a mouse just by being over the toy,
    // a finger only while it's down.
    get aiming() {
        return this.inside && (this.down || !this.touch);
    }
}
