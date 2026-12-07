// The kinds of land a nation can be. Each has its own ground, trees, houses and hats; the
// people in every nation are a mix of skin tones and looks, so no nation is a stereotype.
export const KINDS = {
    meadows: {
        name: "Meadows",
        ground: "#3f5a45",
        speck: "rgba(20,40,26,0.45)",
        flowers: ["#f2c14e", "#f4efe6", "#e58aa8"],
        trees: ["oak"],
        treeDensity: 0.1,
        house: "thatch",
        hats: ["straw", null, null],
        map: "#6f9a6c",
    },
    pinewood: {
        name: "Pinewood",
        ground: "#33503d",
        speck: "rgba(10,30,18,0.5)",
        trees: ["pine", "pine", "oak"],
        treeDensity: 0.3,
        house: "cabin",
        hats: ["knit", null],
        map: "#4f7c5c",
    },
    sands: {
        name: "Red Sands",
        ground: "#9a7450",
        speck: "rgba(90,50,20,0.35)",
        ripples: true,
        trees: ["palm", "bush", "bush"],
        treeDensity: 0.04,
        house: "clay",
        hats: ["wrap", "wrap", null],
        map: "#c79a6a",
    },
    snow: {
        name: "Snowfields",
        ground: "#c3cdd6",
        speck: "rgba(120,140,170,0.35)",
        trees: ["snowpine"],
        treeDensity: 0.2,
        house: "snowcabin",
        hats: ["fur", "knit"],
        snow: true,
        map: "#dfe7ee",
    },
    coast: {
        name: "The Coast",
        ground: "#a8936c",
        speck: "rgba(90,70,40,0.35)",
        trees: ["palm"],
        treeDensity: 0.05,
        house: "stilt",
        hats: ["cap", null],
        lagoon: true,
        map: "#d4bf8e",
    },
    hills: {
        name: "High Hills",
        ground: "#5d6652",
        speck: "rgba(30,36,26,0.45)",
        trees: ["pine"],
        treeDensity: 0.06,
        rocks: 0.12,
        house: "stone",
        hats: ["knit", null],
        map: "#8c967c",
    },
    town: {
        name: "Old Town",
        ground: "#4c4a4e",
        speck: "rgba(0,0,0,0.25)",
        cobbles: true,
        trees: ["oak"],
        treeDensity: 0.02,
        house: "tiled",
        hats: ["cap", null, null],
        town: true,
        map: "#9a8f8a",
    },
};

// The order other kinds are picked in after the Meadows, where you start.
export const OTHER_KINDS = ["pinewood", "sands", "coast", "snow", "hills", "town"];

// A nation counts as reached once most of its people carry the light: four in five for a small
// nation, just over half for a big one.
export function needed(people) {
    const share = 0.8 - ((people - 15) / 45) * 0.29;
    return Math.ceil(people * Math.min(0.8, Math.max(0.51, share)));
}
