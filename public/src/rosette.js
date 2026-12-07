import { ICONS } from "./icons.js";

// Badges are prize rosettes, like at a country show: pleated ribbon in a colour that says
// how hard the badge is, two tails, and the badge's picture in the middle.
export const TIERS = {
    easy: { colour: "#4d9078", label: "Easy" },
    harder: { colour: "#3e7cb1", label: "Harder" },
    tricky: { colour: "#b4436c", label: "Tricky" },
    hardest: { colour: "#d9a21b", label: "Hardest" },
};

let clipCount = 0; // each rosette needs its own clip id on the page

// The zigzag edge of the pleats: points alternating between two radii.
function pleats(cx, cy, outer, inner, count) {
    return Array.from({ length: count * 2 }, (_, i) => {
        const a = (i / (count * 2)) * Math.PI * 2;
        const r = i % 2 ? inner : outer;
        return `${(cx + Math.cos(a) * r).toFixed(1)},${(cy + Math.sin(a) * r).toFixed(1)}`;
    }).join(" ");
}

function lighter(hex, amount) {
    const n = parseInt(hex.slice(1), 16);
    const rgb = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(v + (255 - v) * amount));
    return `rgb(${rgb.join(",")})`;
}

export function rosette(badge, earned) {
    if (!earned) {
        // Still to win: a pin and a dashed ring, with the picture just showing through.
        return `<svg class="card-rosette locked" viewBox="0 0 104 120" aria-hidden="true">
            <circle cx="52" cy="46" r="34" fill="none" stroke="rgba(59,42,26,0.45)" stroke-width="2" stroke-dasharray="5 5"/>
            <g transform="translate(32 26) scale(0.833)" opacity="0.22">${ICONS[badge.id]("#3b2a1a", "#c69c6d")}</g>
            <circle cx="52" cy="13" r="3" fill="#8a5a2b"/></svg>`;
    }
    const colour = TIERS[badge.tier].colour;
    const clip = `card-clip-${clipCount++}`;
    return `<svg class="card-rosette" viewBox="0 0 104 120" aria-hidden="true">
        <defs><clipPath id="${clip}"><circle cx="52" cy="46" r="37"/></clipPath></defs>
        <g filter="url(#card-drop)">
            <path d="M38 66L28 112l10-8 6 10 8-44z" fill="${colour}"/>
            <path d="M66 66l10 46-10-8-6 10-8-44z" fill="${lighter(colour, 0.15)}"/>
            <polygon points="${pleats(52, 46, 37, 32, 26)}" fill="${colour}"/>
            <polygon points="${pleats(52, 46, 31, 28, 22)}" fill="${lighter(colour, 0.35)}"/>
            <circle cx="52" cy="46" r="24" fill="#fbf6ea" stroke="${colour}" stroke-width="2"/>
            <g transform="translate(34 28) scale(0.75)">${ICONS[badge.id](colour, "#2a1d10")}</g>
        </g>
        <circle cx="52" cy="13" r="3.2" fill="#e8e1d2" stroke="#8a5a2b"/>
        <g clip-path="url(#${clip})"><rect class="card-shine" x="10" y="-10" width="18" height="140" fill="rgba(255,255,255,0.55)"/></g>
    </svg>`;
}

// Shared bits the rosettes refer to (their drop shadow). Added once to the page.
export const ROSETTE_DEFS = `<svg class="card-defs" width="0" height="0" aria-hidden="true"><defs>
    <filter id="card-drop" x="-30%" y="-30%" width="160%" height="170%"><feDropShadow dx="-3" dy="4" stdDeviation="2.5" flood-color="#000" flood-opacity="0.35"/></filter>
</defs></svg>`;
