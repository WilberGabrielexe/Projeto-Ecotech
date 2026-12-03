// =========================================================
// Motion Kit — animações do EcoTech usando a biblioteca Motion
// (mesmo time do Framer Motion, funciona sem React).
// Se a biblioteca não carregar (offline/CDN fora), cai para CSS.
// =========================================================
(function () {
    const root = document.documentElement;
    const reduzir = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const EASE = [0.22, 1, 0.36, 1];
    let M = null;

    const tempoLimite = new Promise((_, rejeita) => setTimeout(() => rejeita(new Error("timeout")), 3500));

    const pronto = (reduzir ? Promise.reject(new Error("reduced-motion")) : Promise.race([import(window.ECOTECH.MOTION_URL), tempoLimite]))
        .then((mod) => {
            M = mod;
            root.classList.add("motion-on");
            return mod;
        })
        .catch(() => {
            root.classList.add("motion-off");
            return null;
        });

    // Índice do elemento entre os irmãos que também têm data-reveal (para a cascata)
    function indiceNoGrupo(el) {
        const irmaos = el.parentElement ? Array.from(el.parentElement.children).filter((c) => c.hasAttribute("data-reveal")) : [el];
        return Math.min(irmaos.indexOf(el), 8);
    }

    // Entrada "card de vidro": desfocado -> nítido, sobe e cresce levemente
    function revelar(el, atrasoExtra = 0) {
        if (!el || el.dataset.revelado) return;
        el.dataset.revelado = "1";
        const i = indiceNoGrupo(el);

        if (reduzir) {
            el.style.opacity = 1;
            return;
        }
        if (M) {
            M.animate(
                el,
                { opacity: [0, 1], y: [26, 0], scale: [0.96, 1], filter: ["blur(12px)", "blur(0px)"] },
                { duration: 0.75, delay: atrasoExtra + i * 0.07, ease: EASE }
            ).then(() => {
                // Devolve o controle ao CSS (hover, :active etc.)
                el.style.filter = "";
                el.style.transform = "";
            });
        } else {
            el.style.setProperty("--i", i);
            el.classList.add("revelado");
        }
    }

    // Observa elementos [data-reveal] e revela quando entram na tela
    function observar(escopo = document) {
        const els = escopo.querySelectorAll("[data-reveal]:not([data-revelado])");
        if (!els.length) return;
        pronto.then(() => {
            if (!M || reduzir) {
                els.forEach((el) => revelar(el));
                return;
            }
            els.forEach((el) => {
                M.inView(el, () => revelar(el), { amount: 0.15 });
            });
        });
    }

    // Força a revelação imediata (ex.: conteúdo de uma aba que acabou de abrir)
    function revelarAgora(escopo, atraso = 0) {
        pronto.then(() => {
            escopo.querySelectorAll("[data-reveal]:not([data-revelado])").forEach((el) => revelar(el, atraso));
        });
    }

    // Contador numérico animado
    function contar(el, alvo, opcoes = {}) {
        const formatar = opcoes.formatar || ((v) => Math.round(v).toLocaleString("pt-BR"));
        const inicio = Number(el.dataset.valor || 0);
        el.dataset.valor = alvo;
        if (reduzir || !Number.isFinite(alvo)) {
            el.textContent = formatar(alvo);
            return;
        }
        pronto.then(() => {
            if (M) {
                M.animate(inicio, alvo, { duration: opcoes.duracao || 1.2, ease: EASE, onUpdate: (v) => (el.textContent = formatar(v)) });
            } else {
                const t0 = performance.now();
                const dur = (opcoes.duracao || 1.2) * 1000;
                const passo = (t) => {
                    const p = Math.min(1, (t - t0) / dur);
                    const e = 1 - Math.pow(1 - p, 3);
                    el.textContent = formatar(inicio + (alvo - inicio) * e);
                    if (p < 1) requestAnimationFrame(passo);
                };
                requestAnimationFrame(passo);
            }
        });
    }

    // Anel de progresso (circle SVG com stroke-dasharray = circunferência)
    function anel(circulo, pct) {
        const r = Number(circulo.getAttribute("r"));
        const c = 2 * Math.PI * r;
        const alvo = c * (1 - Math.max(0, Math.min(100, pct)) / 100);
        circulo.style.strokeDasharray = c;
        const atual = circulo.style.strokeDashoffset ? parseFloat(circulo.style.strokeDashoffset) : c;
        if (reduzir) {
            circulo.style.strokeDashoffset = alvo;
            return;
        }
        pronto.then(() => {
            if (M) {
                M.animate(atual, alvo, { duration: 1.3, ease: EASE, onUpdate: (v) => (circulo.style.strokeDashoffset = v) });
            } else {
                circulo.style.transition = "stroke-dashoffset 1.3s cubic-bezier(.22,1,.36,1)";
                circulo.style.strokeDashoffset = alvo;
            }
        });
    }

    // Desenha um path SVG da esquerda para a direita
    function desenhar(path, duracao = 1.4, atraso = 0) {
        const len = path.getTotalLength();
        path.style.strokeDasharray = len;
        path.style.strokeDashoffset = len;
        if (reduzir) {
            path.style.strokeDashoffset = 0;
            return;
        }
        pronto.then(() => {
            if (M) {
                M.animate(len, 0, { duration: duracao, delay: atraso, ease: EASE, onUpdate: (v) => (path.style.strokeDashoffset = v) })
                    .then(() => (path.style.strokeDasharray = "none"));
            } else {
                path.style.transition = `stroke-dashoffset ${duracao}s cubic-bezier(.22,1,.36,1) ${atraso}s`;
                requestAnimationFrame(() => (path.style.strokeDashoffset = 0));
            }
        });
    }

    // Animação genérica (no-op seguro sem Motion)
    function animar(el, keyframes, opcoes = {}) {
        if (reduzir || !M || !el) return Promise.resolve();
        return M.animate(el, keyframes, { duration: 0.45, ease: EASE, ...opcoes });
    }

    function pulo(el) {
        return animar(el, { scale: [1, 1.06, 1] }, { type: "spring", bounce: 0.6, duration: 0.5 });
    }

    function tremor(el) {
        return animar(el, { x: [0, -8, 8, -6, 6, -3, 0] }, { duration: 0.45, ease: "easeOut" });
    }

    // Botões com efeito de mola ao pressionar
    function molas(seletor = ".btn, .nav-btn, .chip") {
        pronto.then(() => {
            if (!M || reduzir || !M.press) return;
            M.press(seletor, (el) => {
                M.animate(el, { scale: 0.95 }, { type: "spring", stiffness: 600, damping: 30 });
                return () => M.animate(el, { scale: 1 }, { type: "spring", stiffness: 500, damping: 18 });
            });
        });
    }

    // Aviso flutuante (substitui o alert())
    function toast(mensagem, tipo = "ok", duracao = 4200) {
        let area = document.querySelector(".toast-area");
        if (!area) {
            area = document.createElement("div");
            area.className = "toast-area";
            area.setAttribute("role", "status");
            area.setAttribute("aria-live", "polite");
            document.body.appendChild(area);
        }
        const icones = { ok: "check", erro: "circle-alert", aviso: "wifi-off" };
        const el = document.createElement("div");
        el.className = `toast ${tipo}`;
        el.innerHTML = `<svg class="icon" aria-hidden="true"><use href="#i-${icones[tipo] || "info"}"></use></svg><span></span>`;
        el.querySelector("span").textContent = mensagem;
        area.appendChild(el);
        setTimeout(() => {
            el.classList.add("saindo");
            el.addEventListener("animationend", () => el.remove(), { once: true });
        }, duracao);
    }

    window.MotionKit = { pronto, revelar, observar, revelarAgora, contar, anel, desenhar, animar, pulo, tremor, molas, reduzir, toast };
})();
