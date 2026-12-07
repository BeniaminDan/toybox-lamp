// Fires that burn for a while out in the dark. People gather round them, then the fire
// gutters out and leaves them in the dark again, and another starts somewhere else.
export class Fires {
    constructor(land, rng) {
        this.land = land;
        this.rng = rng;
        this.list = [];
        for (const nation of land.nations) {
            for (let k = 0; k < 2; k++) this.list.push(this.#light(nation, this.rng.range(10, 60)));
        }
    }

    #light(nation, life = this.rng.range(30, 60)) {
        const spot = this.land.spotIn(nation, this.rng, 180 * this.land.S);
        return { ...spot, nation, life, dying: 0, out: 0, glow: 1 };
    }

    // Rain and snow put fires out sooner.
    update(dt, weather) {
        for (const fire of this.list) {
            if (fire.out > 0) {
                fire.out -= dt;
                if (fire.out <= 0) Object.assign(fire, this.#light(fire.nation));
                continue;
            }
            fire.life -= dt * (1 + 3 * weather.at(fire.x, fire.y));
            if (fire.life > 0) {
                fire.glow = 1;
                continue;
            }
            // Guttering: it stutters, then goes out.
            fire.dying += dt;
            fire.glow = Math.sin(fire.dying * 30) > 0 ? Math.max(0, 1 - fire.dying / 2) : 0.1;
            if (fire.dying > 2) {
                fire.glow = 0;
                fire.out = this.rng.range(12, 24);
                fire.dying = 0;
            }
        }
    }
}
