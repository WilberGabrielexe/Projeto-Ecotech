// Temas do EcoTech: verde (padrão) e claro.
// Carregado no <head> para aplicar o tema antes de desenhar a página (sem "piscar").
(function () {
    const KEY = "ecotech_tema";
    const TEMAS = ["verde", "claro"];
    const NOMES = { verde: "Verde", claro: "Claro" };
    const ICONES = { verde: "leaf", claro: "sun" };
    const COR_BARRA = { verde: "#050d0a", claro: "#f3f6f4" };
    const root = document.documentElement;

    function aplicar(tema) {
        if (!TEMAS.includes(tema)) tema = "verde";
        root.dataset.theme = tema;
        const meta = document.querySelector('meta[name="theme-color"]');
        if (meta) meta.content = COR_BARRA[tema];
        document.querySelectorAll("[data-tema-btn]").forEach((b) => {
            const use = b.querySelector("use");
            if (use) use.setAttribute("href", "#i-" + ICONES[tema]);
            b.title = `Tema: ${NOMES[tema]} (toque para trocar)`;
            b.setAttribute("aria-label", b.title);
        });
    }

    let salvo = null;
    try {
        salvo = localStorage.getItem(KEY);
    } catch (e) {}
    aplicar(salvo || "verde");

    window.EcoTema = {
        get atual() {
            return root.dataset.theme;
        },
        nomes: NOMES,
        definir(tema) {
            root.classList.add("trocando-tema");
            aplicar(tema);
            try {
                localStorage.setItem(KEY, tema);
            } catch (e) {}
            setTimeout(() => root.classList.remove("trocando-tema"), 500);
        },
        proximo() {
            const i = TEMAS.indexOf(this.atual);
            this.definir(TEMAS[(i + 1) % TEMAS.length]);
            return NOMES[this.atual];
        }
    };

    document.addEventListener("DOMContentLoaded", () => {
        aplicar(root.dataset.theme);
        document.querySelectorAll("[data-tema-btn]").forEach((b) =>
            b.addEventListener("click", () => {
                const nome = window.EcoTema.proximo();
                if (window.MotionKit) window.MotionKit.toast(`Tema: ${nome}`, "ok", 1800);
            })
        );
    });
})();
