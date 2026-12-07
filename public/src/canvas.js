export const RATIO = Math.min(2, globalThis.devicePixelRatio || 1);

// A canvas off the page for things painted once, at the same sharpness as the toy.
export function offscreen(width, height) {
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(width * RATIO));
    canvas.height = Math.max(1, Math.round(height * RATIO));
    const ctx = canvas.getContext("2d");
    ctx.setTransform(RATIO, 0, 0, RATIO, 0, 0);
    return { canvas, ctx };
}
