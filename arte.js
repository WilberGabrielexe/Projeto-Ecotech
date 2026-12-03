// =========================================================
// EcoTech TGA: arte de compartilhamento do Quiz
// Desenha um cartão 1080x1920 (formato de status/stories) com o resultado
// e devolve um PNG. Tudo roda no aparelho: nada é enviado para servidor.
// =========================================================
(function () {
    const W = 1080;
    const H = 1920;
    const DISPLAY = '"Bricolage Grotesque", "Atkinson Hyperlegible Next", sans-serif';
    const TEXTO = '"Atkinson Hyperlegible Next", "Atkinson Hyperlegible", sans-serif';
    const COR = {
        branco: "#ecfdf5",
        suave: "#c7d6cf",
        apagado: "#8aa197",
        verde: "#10b981",
        verde2: "#34d399",
        lima: "#a3e635",
        erro: "#f87171"
    };

    let logo = null;
    function carregarLogo() {
        if (logo) return logo;
        logo = new Promise((ok) => {
            const img = new Image();
            img.onload = () => ok(img);
            img.onerror = () => ok(null);
            img.src = "logo-ecotech.svg";
        });
        return logo;
    }

    async function carregarFontes() {
        if (!document.fonts || !document.fonts.load) return;
        try {
            await Promise.all([
                document.fonts.load(`800 100px ${DISPLAY}`),
                document.fonts.load(`700 100px ${DISPLAY}`),
                document.fonts.load(`400 40px ${TEXTO}`),
                document.fonts.load(`700 40px ${TEXTO}`)
            ]);
        } catch (e) {
            /* sem as fontes, usa as do sistema */
        }
    }

    function retangulo(ctx, x, y, w, h, r) {
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.arcTo(x + w, y, x + w, y + h, r);
        ctx.arcTo(x + w, y + h, x, y + h, r);
        ctx.arcTo(x, y + h, x, y, r);
        ctx.arcTo(x, y, x + w, y, r);
        ctx.closePath();
    }

    function mancha(ctx, x, y, r, cor, alfa) {
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, cor + Math.round(alfa * 255).toString(16).padStart(2, "0"));
        g.addColorStop(1, cor + "00");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
    }

    // Quebra o texto em linhas que cabem na largura
    function linhas(ctx, texto, largura) {
        const palavras = texto.split(" ");
        const out = [];
        let atual = "";
        palavras.forEach((p) => {
            const teste = atual ? atual + " " + p : p;
            if (ctx.measureText(teste).width > largura && atual) {
                out.push(atual);
                atual = p;
            } else {
                atual = teste;
            }
        });
        if (atual) out.push(atual);
        return out;
    }

    // Diminui a fonte até o texto caber numa linha
    function caber(ctx, texto, peso, tamanho, familia, largura) {
        let t = tamanho;
        do {
            ctx.font = `${peso} ${t}px ${familia}`;
            t -= 2;
        } while (ctx.measureText(texto).width > largura && t > 20);
    }

    /**
     * dados: { acertos, total, respostas: [bool], titulo, nome, link }
     * Retorna Promise<Blob> (PNG)
     */
    async function gerar(dados) {
        const { acertos, total, respostas = [], titulo, nome = "", link = "" } = dados;
        await carregarFontes();
        const img = await carregarLogo();

        const canvas = document.createElement("canvas");
        canvas.width = W;
        canvas.height = H;
        const ctx = canvas.getContext("2d");

        // Fundo verde profundo com manchas de luz
        const fundo = ctx.createLinearGradient(0, 0, 0, H);
        fundo.addColorStop(0, "#03100a");
        fundo.addColorStop(1, "#0a2818");
        ctx.fillStyle = fundo;
        ctx.fillRect(0, 0, W, H);
        mancha(ctx, 160, 340, 640, "#10b981", 0.32);
        mancha(ctx, 980, 820, 520, "#a3e635", 0.16);
        mancha(ctx, 260, 1680, 620, "#0f766e", 0.3);

        // Cabeçalho: marca
        if (img) ctx.drawImage(img, 90, 120, 112, 112);
        ctx.fillStyle = COR.branco;
        ctx.textBaseline = "alphabetic";
        ctx.textAlign = "left";
        ctx.font = `800 66px ${DISPLAY}`;
        ctx.fillText("EcoTech", 230, 176);
        ctx.fillStyle = COR.apagado;
        ctx.font = `400 34px ${TEXTO}`;
        ctx.fillText("Tangará da Serra, MT", 232, 222);

        // Cartão de vidro
        const cx = 70, cy = 330, cw = 940, ch = 1150;
        retangulo(ctx, cx, cy, cw, ch, 60);
        const vidro = ctx.createLinearGradient(cx, cy, cx + cw, cy + ch);
        vidro.addColorStop(0, "rgba(255,255,255,0.11)");
        vidro.addColorStop(1, "rgba(255,255,255,0.03)");
        ctx.fillStyle = vidro;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = "rgba(255,255,255,0.16)";
        ctx.stroke();

        ctx.textAlign = "center";
        ctx.fillStyle = COR.suave;
        ctx.font = `700 36px ${TEXTO}`;
        ctx.fillText("Resultado do Quiz EcoTech", W / 2, cy + 110);

        // Anel da nota
        const rx = W / 2, ry = cy + 440, rr = 230;
        ctx.lineCap = "round";
        ctx.lineWidth = 34;
        ctx.strokeStyle = "rgba(255,255,255,0.1)";
        ctx.beginPath();
        ctx.arc(rx, ry, rr, 0, Math.PI * 2);
        ctx.stroke();
        const fracao = total ? acertos / total : 0;
        if (fracao > 0) {
            const anel = ctx.createLinearGradient(rx - rr, ry - rr, rx + rr, ry + rr);
            anel.addColorStop(0, COR.verde2);
            anel.addColorStop(1, COR.lima);
            ctx.strokeStyle = anel;
            ctx.beginPath();
            ctx.arc(rx, ry, rr, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * fracao);
            ctx.stroke();
        }
        ctx.fillStyle = COR.branco;
        ctx.font = `800 230px ${DISPLAY}`;
        ctx.fillText(String(acertos), rx, ry + 62);
        ctx.fillStyle = COR.apagado;
        ctx.font = `700 50px ${TEXTO}`;
        ctx.fillText(`de ${total}`, rx, ry + 140);

        // Título e frase personalizada
        ctx.fillStyle = COR.branco;
        caber(ctx, titulo, 800, 88, DISPLAY, cw - 120);
        ctx.fillText(titulo, W / 2, cy + 830);

        const limpo = nome.trim().replace(/\s+/g, " ").slice(0, 24);
        const frase = limpo ? `${limpo} acertou ${acertos} de ${total} perguntas` : `Acertei ${acertos} de ${total} perguntas`;
        ctx.fillStyle = COR.suave;
        caber(ctx, frase, 400, 42, TEXTO, cw - 120);
        ctx.fillText(frase, W / 2, cy + 910);
        ctx.font = `400 42px ${TEXTO}`;
        ctx.fillText("sobre descarte de lixo eletrônico", W / 2, cy + 964);

        // Trilha: uma marca por pergunta
        const n = respostas.length || total;
        const gap = 14;
        const largura = Math.min(720, n * 110);
        const seg = (largura - gap * (n - 1)) / n;
        let sx = (W - largura) / 2;
        for (let i = 0; i < n; i++) {
            retangulo(ctx, sx, cy + 1030, seg, 18, 9);
            ctx.fillStyle = respostas[i] === undefined ? "rgba(255,255,255,0.12)" : respostas[i] ? COR.verde : COR.erro;
            ctx.fill();
            sx += seg + gap;
        }

        // Frase de impacto fora do cartão
        ctx.textAlign = "left";
        ctx.fillStyle = COR.branco;
        ctx.font = `700 56px ${DISPLAY}`;
        const fato = linhas(ctx, "Uma pilha no lixo comum pode contaminar até 20 mil litros de água.", W - 180);
        fato.forEach((l, i) => ctx.fillText(l, 90, 1590 + i * 66));

        // Rodapé com o convite e o endereço do app
        const base = 1590 + fato.length * 66 + 70;
        ctx.fillStyle = COR.apagado;
        ctx.font = `400 34px ${TEXTO}`;
        ctx.fillText("Faça o quiz e ache um ponto de coleta:", 90, base);
        ctx.fillStyle = COR.verde2;
        caber(ctx, link, 700, 38, TEXTO, W - 180);
        ctx.fillText(link, 90, base + 52);

        return new Promise((ok, falha) => canvas.toBlob((b) => (b ? ok(b) : falha(new Error("toBlob"))), "image/png"));
    }

    window.EcoArte = { gerar };
})();
