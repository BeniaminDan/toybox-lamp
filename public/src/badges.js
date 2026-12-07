// Badges to earn. Most are earned the moment something happens (`when` names the event);
// the last few are checked at the end of a game, from its results. The tier says how hard
// each one is, and picks its rosette's colour.
export const BADGES = [
    { id: "first", tier: "easy", name: "First light", text: "Share your light for the first time.", when: "mine" },
    { id: "passed", tier: "easy", name: "Passed on", text: "Someone you reached passes the light on.", when: "second" },
    { id: "church", tier: "easy", name: "A city on a hill", text: "A village gets a church.", when: "church" },
    { id: "rekindled", tier: "harder", name: "Rekindled", text: "Help a fading light shine again.", when: "rekindled" },
    { id: "fishers", tier: "harder", name: "Fishers of men", text: "Share with someone out fishing.", when: "fisher" },
    {
        id: "storm",
        tier: "harder",
        name: "Through the storm",
        text: "Share with someone while a storm blows.",
        when: "storm",
    },
    { id: "softened", tier: "tricky", name: "Softened", text: "Someone who once said no says yes.", when: "softened" },
    {
        id: "lost",
        tier: "tricky",
        name: "The lost sheep",
        text: "Bring back someone whose light went out.",
        when: "found",
    },
    {
        id: "sent",
        tier: "tricky",
        name: "Go ye",
        text: "Someone you sent shares the light where they went.",
        when: "missionary",
    },
    {
        id: "hundredfold",
        tier: "hardest",
        name: "Hundredfold",
        text: "One person passes the light on to five others.",
        when: "hundredfold",
    },
    {
        id: "nations",
        tier: "harder",
        name: "Every nation",
        text: "Reach every nation in a game.",
        when: "done",
        test: () => true,
    },
    {
        id: "many",
        tier: "tricky",
        name: "Many hands",
        text: "Finish with four times as many reached through others as by you.",
        when: "done",
        test: (r) => r.through >= r.mine * 4,
    },
    {
        id: "ends",
        tier: "hardest",
        name: "To the ends of the earth",
        text: "Reach all seven nations.",
        when: "done",
        test: (r) => r.nations === 7,
    },
];

export class Badges {
    constructor(saved) {
        this.saved = saved;
    }

    // Awards everything that `when` and the results earn. Returns the new ones.
    check(when, results = {}) {
        const earnedNow = (badge) => badge.when === when && (!badge.test || badge.test(results));
        return BADGES.filter((badge) => earnedNow(badge) && this.saved.addBadge(badge.id));
    }

    list() {
        return BADGES.map((badge) => ({ ...badge, earned: this.saved.hasBadge(badge.id) }));
    }

    get earned() {
        return BADGES.filter((badge) => this.saved.hasBadge(badge.id)).length;
    }
}
