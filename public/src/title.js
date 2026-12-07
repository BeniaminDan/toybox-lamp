// The name of the nation you've walked into, shown for a moment at the top.
export class Title {
    constructor(host) {
        this.box = document.createElement("div");
        this.box.className = "lamp-title";
        this.box.innerHTML = `<p class="lamp-title-name"></p><p class="lamp-title-note"></p>`;
        host.append(this.box);
        this.timer = 0;
    }

    show(name, note = "", golden = false) {
        clearTimeout(this.timer);
        this.box.querySelector(".lamp-title-name").textContent = name;
        this.box.querySelector(".lamp-title-note").textContent = note;
        this.box.classList.toggle("golden", golden);
        this.box.classList.add("shown");
        this.timer = setTimeout(() => this.box.classList.remove("shown"), 3600);
    }
}
