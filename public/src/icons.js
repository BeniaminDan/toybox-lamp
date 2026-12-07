// A small picture for each badge, drawn on a 48 × 48 grid. Each takes the badge's main colour
// and a second, dark colour, and returns plain SVG (no style attributes, so it passes a strict
// content security policy).

const person = (x, y, s, fill) =>
    `<circle cx="${x}" cy="${y - 7 * s}" r="${4 * s}" fill="${fill}"/><path d="M${x - 7 * s} ${y + 8 * s}q0-11 ${7 * s}-11t${7 * s} 11z" fill="${fill}"/>`;

export const ICONS = {
    // A lantern with a flame.
    first: (c, ink) =>
        `<rect x="17" y="12" width="14" height="4" rx="1.5" fill="${ink}"/><rect x="15" y="16" width="18" height="20" rx="4" fill="${ink}"/><rect x="18" y="19" width="12" height="14" rx="2" fill="#fbf6ea"/><path d="M24 22c3 3 3 6 0 8c-3-2-3-5 0-8z" fill="${c}"/><rect x="17" y="36" width="14" height="4" rx="1.5" fill="${ink}"/>`,
    // One person handing a light to another.
    passed: (c, ink) => `${person(15, 28, 1, ink)}${person(33, 28, 1, c)}<circle cx="24" cy="20" r="3" fill="${c}"/>`,
    // A flame that's caught again.
    rekindled: (c, ink) =>
        `<path d="M24 8c6 7 11 12 11 20a11 11 0 0 1-22 0c0-5 3-8 5-10c0 4 2 6 4 6c-2-6 0-11 2-16z" fill="${c}"/><path d="M24 24c3 3 4 5 4 8a4 4 0 0 1-8 0c0-3 2-5 4-8z" fill="#fbf6ea"/><rect x="14" y="40" width="20" height="3" rx="1.5" fill="${ink}"/>`,
    // A sprout breaking through hard ground.
    softened: (c, ink) =>
        `<path d="M10 36h28" stroke="${ink}" stroke-width="3" stroke-linecap="round"/><path d="M24 36V22" stroke="${c}" stroke-width="3" stroke-linecap="round"/><path d="M24 26c-7 0-10-4-10-8c6 0 10 3 10 8zM24 23c0-6 4-9 10-9c0 5-4 9-10 9z" fill="${c}"/><path d="M14 40l4-4M30 40l4-4" stroke="${ink}" stroke-width="2" stroke-linecap="round"/>`,
    // A sheep, found.
    lost: (c, ink) =>
        `<g fill="${ink}"><rect x="15" y="30" width="3" height="8" rx="1.4"/><rect x="28" y="30" width="3" height="8" rx="1.4"/><ellipse cx="36" cy="21" rx="5" ry="6"/></g><g fill="#fbf6ea" stroke="${c}" stroke-width="1.5"><circle cx="14" cy="24" r="6"/><circle cx="21" cy="19" r="7"/><circle cx="28" cy="21" r="6"/><circle cx="21" cy="28" r="6"/></g>`,
    // A fish.
    fishers: (c, ink) =>
        `<path d="M8 24c6-9 18-11 26-3l6-5v16l-6-5c-8 8-20 6-26-3z" fill="${c}"/><circle cx="16" cy="22" r="2" fill="${ink}"/><path d="M22 18c2 4 2 8 0 12" stroke="#fbf6ea" stroke-width="2" fill="none"/>`,
    // A cloud with rain, and a light under it.
    storm: (c, ink) =>
        `<path d="M14 26a7 7 0 0 1 2-14a9 9 0 0 1 17 2a6 6 0 0 1 1 12z" fill="${ink}"/><path d="M17 30l-2 5M24 30l-2 5M31 30l-2 5" stroke="${ink}" stroke-width="2" stroke-linecap="round"/><circle cx="24" cy="41" r="3.5" fill="${c}"/>`,
    // A small church with a cross.
    church: (c, ink) =>
        `<path d="M12 40V24l12-9l12 9v16z" fill="${ink}"/><rect x="21" y="30" width="6" height="10" rx="3" fill="${c}"/><rect x="23" y="5" width="2" height="10" fill="${c}"/><rect x="20" y="8" width="8" height="2" fill="${c}"/>`,
    // Footsteps heading off far away.
    sent: (c, ink) =>
        `<ellipse cx="14" cy="34" rx="3" ry="4.5" fill="${ink}"/><ellipse cx="21" cy="26" rx="3" ry="4.5" fill="${ink}"/><ellipse cx="28" cy="18" rx="3" ry="4.5" fill="${ink}"/><circle cx="37" cy="10" r="4" fill="${c}"/>`,
    // A sheaf of wheat: a hundredfold.
    hundredfold: (c, ink) =>
        `<path d="M24 42V16M24 30l-8-10M24 30l8-10M24 36l-10-8M24 36l10-8" stroke="${ink}" stroke-width="2" stroke-linecap="round"/><g fill="${c}"><ellipse cx="24" cy="12" rx="3" ry="6"/><ellipse cx="15" cy="18" rx="3" ry="5.5" transform="rotate(-40 15 18)"/><ellipse cx="33" cy="18" rx="3" ry="5.5" transform="rotate(40 33 18)"/><ellipse cx="12" cy="26" rx="3" ry="5.5" transform="rotate(-55 12 26)"/><ellipse cx="36" cy="26" rx="3" ry="5.5" transform="rotate(55 36 26)"/></g>`,
    // A globe with a light on it.
    nations: (c, ink) =>
        `<circle cx="24" cy="24" r="15" fill="none" stroke="${ink}" stroke-width="2.5"/><path d="M9 24h30M24 9c-6 8-6 22 0 30M24 9c6 8 6 22 0 30" stroke="${ink}" stroke-width="2" fill="none"/><circle cx="31" cy="16" r="4" fill="${c}"/>`,
    // A star over the edge of the world.
    ends: (c, ink) =>
        `<path d="M6 38q18-14 36 0" stroke="${ink}" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M24 8l3 7l7 1l-5 5l1 7l-6-3l-6 3l1-7l-5-5l7-1z" fill="${c}"/>`,
    // Many people, each with a light.
    many: (c, ink) =>
        `${person(12, 32, 0.8, ink)}${person(24, 30, 0.9, ink)}${person(36, 32, 0.8, ink)}<circle cx="12" cy="16" r="2.4" fill="${c}"/><circle cx="24" cy="13" r="2.6" fill="${c}"/><circle cx="36" cy="16" r="2.4" fill="${c}"/>`,
};
