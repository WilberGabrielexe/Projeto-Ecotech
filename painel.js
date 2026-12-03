// =========================================================
// EcoTech TGA — Painel de monitoramento
// A chave de acesso é conferida no servidor (Apps Script).
// O código do navegador não guarda nenhuma senha.
// =========================================================
(function () {
    const CFG = window.ECOTECH;
    const MK = window.MotionKit;
    const $ = (sel, el = document) => el.querySelector(sel);
    const $$ = (sel, el = document) => Array.from(el.querySelectorAll(sel));
    const icone = (nome) => `<svg class="icon" aria-hidden="true"><use href="#i-${nome}"></use></svg>`;
    const DIA = 86400000;

    // Metas do projeto (o anel de cada KPI mostra o total acumulado em relação à meta)
    const METAS = { registros: 50, pecas: 1000, bairros: 30 };

    const SESSION_KEY = "ecotech_painel_chave";
    const NOME_KEY = "ecotech_painel_nome";
    const GUARD_KEY = "ecotech_auth_guard_v2";
    const PAGE_LOAD_TIME = Date.now();

    function escaparHTML(texto) {
        const div = document.createElement("div");
        div.textContent = texto == null ? "" : String(texto);
        return div.innerHTML;
    }

    // ================= LOGIN =================
    let captchaExpected = null;
    let lockTimerInterval = null;

    function getGuardState() {
        try {
            return JSON.parse(localStorage.getItem(GUARD_KEY)) || { fails: 0, lockUntil: 0 };
        } catch {
            return { fails: 0, lockUntil: 0 };
        }
    }

    function saveGuardState(state) {
        localStorage.setItem(GUARD_KEY, JSON.stringify(state));
    }

    function showAlert(msg) {
        const box = $("#login-alert");
        box.textContent = msg;
        box.classList.remove("hidden");
        MK.tremor($("#login-form"));
    }

    function hideAlert() {
        $("#login-alert").classList.add("hidden");
    }

    function gerarDesafioCaptcha() {
        const a = Math.floor(Math.random() * 9) + 2;
        const b = Math.floor(Math.random() * 9) + 1;
        captchaExpected = a + b;
        $("#captcha-label").textContent = `Verificação anti-robô: quanto é ${a} + ${b}?`;
        $("#captcha-answer").value = "";
        $("#captcha-box").classList.remove("hidden");
    }

    function verificarBloqueioAtivo() {
        const state = getGuardState();
        const btn = $("#btn-submit-login");

        if (state.fails >= 2 && captchaExpected === null) gerarDesafioCaptcha();

        if (state.lockUntil > Date.now()) {
            btn.disabled = true;
            if (lockTimerInterval) clearInterval(lockTimerInterval);
            const atualizar = () => {
                const restante = Math.ceil((state.lockUntil - Date.now()) / 1000);
                if (restante <= 0) {
                    clearInterval(lockTimerInterval);
                    btn.disabled = false;
                    hideAlert();
                    gerarDesafioCaptcha();
                    return;
                }
                $("#login-alert").textContent = `Muitas tentativas incorretas. Aguarde ${restante}s para tentar de novo.`;
                $("#login-alert").classList.remove("hidden");
            };
            atualizar();
            lockTimerInterval = setInterval(atualizar, 1000);
            return true;
        }
        btn.disabled = false;
        return false;
    }

    function registrarFalha() {
        const state = getGuardState();
        state.fails += 1;
        if (state.fails >= 5) state.lockUntil = Date.now() + 15 * 60 * 1000;
        else if (state.fails >= 3) state.lockUntil = Date.now() + 60 * 1000;
        saveGuardState(state);
        if (!verificarBloqueioAtivo()) {
            if (state.fails >= 2) gerarDesafioCaptcha();
            const restantes = 3 - state.fails;
            showAlert(restantes > 0 ? `Chave inválida. Restam ${restantes} tentativa(s) antes do bloqueio.` : "Chave inválida.");
        }
    }

    // Pergunta ao Apps Script. Respostas esperadas:
    //  { auth: true, lista: [...] }          -> chave correta (servidor novo)
    //  { erro: "nao_autorizado" }             -> chave errada
    //  { erro: "bloqueado", espera: 600 }     -> muitas tentativas no servidor
    //  { lista: [...] } sem "auth"            -> servidor antigo (não confere chave)
    async function consultarServidor(chave, extras = {}, tentativa = 1) {
        const params = new URLSearchParams({ acao: "painel", chave, ...extras });
        const url = `${CFG.API_URL}?${params}`;
        let res;
        try {
            res = await fetch(url, { cache: "no-store" });
        } catch (err) {
            // Falha de rede passageira: tenta mais uma vez
            if (tentativa < 2) {
                await new Promise((r) => setTimeout(r, 900));
                return consultarServidor(chave, extras, tentativa + 1);
            }
            throw err;
        }
        const data = await res.json();
        if (data.erro === "nao_autorizado") return { status: "negado" };
        if (data.erro === "bloqueado") return { status: "bloqueado", espera: data.espera || 600 };
        if (Array.isArray(data.lista)) return { status: "ok", data, servidorAntigo: data.auth !== true };
        throw new Error("Resposta inesperada do servidor");
    }

    // ----- Dados para a auditoria de login -----
    // Tipo de aparelho, sistema e navegador a partir do user agent
    function descreverAparelho() {
        const ua = navigator.userAgent;
        const tablet = /iPad|Tablet/i.test(ua) || (/Android/i.test(ua) && !/Mobile/i.test(ua));
        const celular = !tablet && (/Mobi|iPhone|iPod|Android/i.test(ua) || (navigator.userAgentData && navigator.userAgentData.mobile));
        const tipo = tablet ? "Tablet" : celular ? "Celular" : "PC";
        const so = /Windows/i.test(ua) ? "Windows" : /Android/i.test(ua) ? "Android" : /iPhone|iPad|iPod/i.test(ua) ? "iOS" : /Mac OS X/i.test(ua) ? "macOS" : /CrOS/i.test(ua) ? "ChromeOS" : /Linux/i.test(ua) ? "Linux" : "Outro";
        const nav = /Edg\//.test(ua) ? "Edge" : /OPR\//.test(ua) ? "Opera" : /SamsungBrowser/.test(ua) ? "Samsung Internet" : /Firefox\//.test(ua) ? "Firefox" : /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "Navegador";
        return `${tipo} · ${so} · ${nav}`;
    }

    // IP público e região aproximada (cidade/estado). O Apps Script não vê o IP,
    // então o navegador consulta um serviço público antes do login.
    const localizacao = (async () => {
        try {
            const r = await fetch("https://ipwho.is/?fields=success,ip,city,region,country_code", { cache: "no-store" });
            const d = await r.json();
            if (d.success === false) throw new Error();
            return { ip: d.ip || "indisponível", regiao: [d.city, d.region, d.country_code].filter(Boolean).join(" / ") || "indisponível" };
        } catch {
            try {
                const r = await fetch("https://api.ipify.org?format=json", { cache: "no-store" });
                const d = await r.json();
                return { ip: d.ip || "indisponível", regiao: "indisponível" };
            } catch {
                return { ip: "indisponível", regiao: "indisponível" };
            }
        }
    })();

    async function dadosAuditoria(nome) {
        const loc = await Promise.race([localizacao, new Promise((ok) => setTimeout(() => ok({ ip: "indisponível", regiao: "indisponível" }), 2500))]);
        return { registrar: "1", nome, ip: loc.ip, regiao: loc.regiao, disp: descreverAparelho(), ua: navigator.userAgent.slice(0, 300) };
    }

    $("#btn-toggle-pass").addEventListener("click", function () {
        const input = $("#login-chave");
        const mostrar = input.type === "password";
        input.type = mostrar ? "text" : "password";
        this.setAttribute("aria-label", mostrar ? "Ocultar chave" : "Mostrar chave");
        this.querySelector("use").setAttribute("href", `#i-${mostrar ? "eye-off" : "eye"}`);
    });

    $("#login-form").addEventListener("submit", async (e) => {
        e.preventDefault();
        if (verificarBloqueioAtivo()) return;

        const btn = $("#btn-submit-login");
        const rotulo = btn.querySelector("span");
        const honeypot = $("#website_confirm").value;

        // Robôs: preenchem o honeypot ou enviam rápido demais
        if (honeypot !== "" || Date.now() - PAGE_LOAD_TIME < 1200) {
            const state = getGuardState();
            state.fails += 3;
            state.lockUntil = Date.now() + 5 * 60 * 1000;
            saveGuardState(state);
            verificarBloqueioAtivo();
            return;
        }

        if (captchaExpected !== null && parseInt($("#captcha-answer").value, 10) !== captchaExpected) {
            showAlert("Resposta da verificação anti-robô incorreta.");
            gerarDesafioCaptcha();
            return;
        }

        const nome = $("#login-nome").value.replace(/\s+/g, " ").trim();
        const chave = $("#login-chave").value;
        if (nome.length < 2) {
            showAlert("Digite seu nome para a auditoria de acesso.");
            $("#login-nome").focus();
            return;
        }
        if (!chave) {
            showAlert("Digite a chave de acesso.");
            return;
        }

        btn.disabled = true;
        rotulo.textContent = "Verificando…";
        hideAlert();

        try {
            const r = await consultarServidor(chave, await dadosAuditoria(nome));
            if (r.status === "ok") {
                saveGuardState({ fails: 0, lockUntil: 0 });
                sessionStorage.setItem(SESSION_KEY, chave);
                sessionStorage.setItem(NOME_KEY, nome);
                liberarPainel(r);
            } else if (r.status === "bloqueado") {
                showAlert(`O servidor bloqueou novas tentativas por ${Math.ceil(r.espera / 60)} min.`);
            } else {
                registrarFalha();
            }
        } catch {
            showAlert("Não foi possível falar com a planilha. Confira a internet e tente de novo.");
        } finally {
            btn.disabled = false;
            rotulo.textContent = "Entrar no painel";
            verificarBloqueioAtivo();
        }
    });

    window.encerrarSessao = function () {
        sessionStorage.removeItem(SESSION_KEY);
        sessionStorage.removeItem(NOME_KEY);
        location.hash = "";
        location.reload();
    };

    // ================= ESTADO DO PAINEL =================
    let registros = [];
    const estado = { dias: 30, metrica: "pecas", material: "todos", ordem: { campo: "data", dir: -1 }, limite: 20, filtro: "" };

    function semAcento(t) {
        return t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
    }

    function normalizar(r) {
        const d = new Date(r.data);
        const ts = isNaN(d.getTime()) ? null : d.getTime();
        const bairro = String(r.bairro || "").replace(/\s+/g, " ").trim() || "Não informado";
        const itens = String(r.itens || "")
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean);
        return { ts, dataTxt: String(r.data || ""), bairro, chaveBairro: semAcento(bairro), itens, qtd: Number(r.qtd) || 0 };
    }

    function infoMaterial(id) {
        return CFG.MATERIAIS.find((m) => m.id === id) || { id, nome: id, curto: id, icone: "package" };
    }

    function janela() {
        const agora = Date.now();
        if (!estado.dias) return { atual: registros, anterior: [] };
        const ini = agora - estado.dias * DIA;
        const iniAnt = agora - 2 * estado.dias * DIA;
        return {
            atual: registros.filter((r) => r.ts !== null && r.ts >= ini),
            anterior: registros.filter((r) => r.ts !== null && r.ts >= iniAnt && r.ts < ini)
        };
    }

    function metricas(lista) {
        const pecas = lista.reduce((s, r) => s + r.qtd, 0);
        const bairros = new Set(lista.map((r) => r.chaveBairro)).size;
        return { registros: lista.length, pecas, bairros, media: lista.length ? pecas / lista.length : 0 };
    }

    // ================= CARREGAMENTO =================
    async function liberarPainel(resposta) {
        $("#login-screen").classList.add("hidden");
        $("#dashboard-screen").classList.remove("hidden");
        montarEstrutura();
        MK.observar($("#dashboard-screen"));
        MK.molas();
        if (resposta) aplicarDados(resposta);
        else await carregarDados();
    }

    async function carregarDados() {
        const chave = sessionStorage.getItem(SESSION_KEY);
        if (!chave) return window.encerrarSessao();
        const icon = $("#btn-atualizar .icon");
        const giro = MK.animar(icon, { rotate: [0, 360] }, { duration: 0.8, repeat: Infinity, ease: "linear" });
        try {
            const r = await consultarServidor(chave);
            if (r.status !== "ok") return window.encerrarSessao();
            aplicarDados(r);
        } catch {
            mostrarAviso("Não foi possível conectar à planilha. Verifique a internet ou a implantação do Apps Script.", true);
        } finally {
            if (giro && giro.stop) giro.stop();
            icon.style.transform = "";
        }
    }

    function mostrarAviso(html, erro = false) {
        const el = $("#aviso-servidor");
        el.innerHTML = `${icone(erro ? "circle-alert" : "shield-check")}<div>${html}</div>`;
        el.classList.toggle("erro", erro);
        el.classList.remove("hidden");
    }

    function aplicarDados(r) {
        registros = r.data.lista.map(normalizar).sort((a, b) => (b.ts || 0) - (a.ts || 0));
        if (r.servidorAntigo) {
            mostrarAviso(
                "<strong>Atenção:</strong> o Apps Script publicado ainda é a versão antiga e <strong>não confere a chave</strong>: os registros ficam visíveis para qualquer pessoa que acesse a URL. Publique o arquivo <code>apps-script/Code.gs</code> (passo a passo no README)."
            );
        } else {
            $("#aviso-servidor").classList.add("hidden");
        }
        renderizarAuditoria(r.data.acessos, r.servidorAntigo);
        $("#atualizado").textContent = `Atualizado às ${new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`;
        renderizarTudo(true);
    }

    // ================= ESTRUTURA (uma vez) =================
    let estruturaPronta = false;

    function montarEstrutura() {
        if (estruturaPronta) return;
        estruturaPronta = true;

        const cards = [
            { id: "registros", label: "Descartes registrados", ring: true },
            { id: "pecas", label: "Peças destinadas", ring: true },
            { id: "bairros", label: "Bairros alcançados", ring: true },
            { id: "media", label: "Média por descarte", ring: false }
        ];
        $("#kpis").innerHTML = cards
            .map(
                (c) => `
            <div class="kpi glass" data-reveal data-kpi="${c.id}">
                <div>
                    <span class="kpi-label">${c.label}</span>
                    <strong class="kpi-value">0</strong>
                    <span class="kpi-delta"></span>
                    ${c.ring ? '<span class="kpi-meta"></span>' : '<span class="kpi-meta">peças por registro</span>'}
                </div>
                ${c.ring
                        ? `<div class="ring"><svg viewBox="0 0 70 70" aria-hidden="true"><circle class="bg" cx="35" cy="35" r="29"/><circle class="fg" cx="35" cy="35" r="29"/></svg><span>0%</span></div>`
                        : `<div class="kpi-icon">${icone("scale")}</div>`
                    }
            </div>`
            )
            .join("");

        $("#mat-tabs").innerHTML =
            `<button role="tab" data-mat="todos" class="active" aria-selected="true">Todos</button>` +
            CFG.MATERIAIS.map((m) => `<button role="tab" data-mat="${m.id}">${m.curto}</button>`).join("");

        renderizarSkeletonTabela();

        // Interações
        $("#periodos").addEventListener("click", (e) => {
            const b = e.target.closest("button");
            if (!b) return;
            estado.dias = Number(b.dataset.dias);
            estado.limite = 20;
            ativarSegmento($("#periodos"), b);
            renderizarTudo(true);
        });
        $("#metricas").addEventListener("click", (e) => {
            const b = e.target.closest("button");
            if (!b) return;
            estado.metrica = b.dataset.metrica;
            ativarSegmento($("#metricas"), b);
            renderizarGrafico(true);
        });
        $("#mat-tabs").addEventListener("click", (e) => {
            const b = e.target.closest("button");
            if (!b) return;
            estado.material = b.dataset.mat;
            ativarSegmento($("#mat-tabs"), b);
            renderizarGrafico(true);
        });

        let t;
        $("#filtro").addEventListener("input", (e) => {
            clearTimeout(t);
            t = setTimeout(() => {
                estado.filtro = semAcento(e.target.value.trim());
                estado.limite = 20;
                renderizarTabela(true);
            }, 120);
        });

        $$(".th-sort").forEach((b) =>
            b.addEventListener("click", () => {
                const campo = b.dataset.ordem;
                estado.ordem = { campo, dir: estado.ordem.campo === campo ? -estado.ordem.dir : campo === "bairro" ? 1 : -1 };
                renderizarTabela(true);
            })
        );

        $("#btn-mais").addEventListener("click", () => {
            estado.limite += 20;
            renderizarTabela(false);
        });
        $("#btn-csv").addEventListener("click", exportarCSV);
        $("#btn-atualizar").addEventListener("click", carregarDados);

        // Menu lateral (celular)
        const sidebar = $("#sidebar");
        const fecharMenu = () => sidebar.classList.remove("aberta");
        $("#btn-menu").addEventListener("click", () => sidebar.classList.add("aberta"));
        $("#sidebar-fundo").addEventListener("click", fecharMenu);
        $$(".side-nav a").forEach((a) => a.addEventListener("click", fecharMenu));
        document.addEventListener("keydown", (e) => e.key === "Escape" && fecharMenu());

        // Destaca no menu a seção visível
        const links = $$('.side-nav a[href^="#"]');
        const obs = new IntersectionObserver(
            (entradas) => {
                entradas.forEach((en) => {
                    if (!en.isIntersecting) return;
                    links.forEach((l) => l.classList.toggle("active", l.getAttribute("href") === "#" + en.target.id));
                });
            },
            { rootMargin: "-40% 0px -55% 0px" }
        );
        ["sec-visao", "sec-evolucao", "sec-ranking", "sec-registros", "sec-auditoria"].forEach((id) => obs.observe(document.getElementById(id)));

        // Redesenha o gráfico quando o tamanho muda
        let largura = 0;
        new ResizeObserver((ent) => {
            const w = Math.round(ent[0].contentRect.width);
            if (largura && Math.abs(w - largura) > 4) renderizarGrafico(false);
            largura = w;
        }).observe($("#chart"));
    }

    function ativarSegmento(grupo, botao) {
        $$("button", grupo).forEach((b) => {
            b.classList.toggle("active", b === botao);
            b.setAttribute("aria-selected", b === botao ? "true" : "false");
        });
    }

    // ================= RENDERIZAÇÃO =================
    function renderizarTudo(animar) {
        renderizarSaudacao();
        renderizarKPIs();
        renderizarGrafico(animar);
        renderizarRankings();
        renderizarTabela(animar);
    }

    function renderizarSaudacao() {
        const h = new Date().getHours();
        const ola = h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite";
        const nome = (sessionStorage.getItem(NOME_KEY) || "").split(" ")[0];
        $("#saudacao").textContent = `${ola}, ${nome || "equipe EcoTech"} 👋`;
        const semana = registros.filter((r) => r.ts && r.ts >= Date.now() - 7 * DIA).length;
        $("#saudacao-sub").innerHTML = semana
            ? `Confira os <strong>${semana}</strong> ${semana === 1 ? "registro novo" : "registros novos"} dos últimos 7 dias`
            : "Nenhum registro novo nos últimos 7 dias. Que tal divulgar o cartaz?";
    }

    // "nos últimos 30 dias" / "em todo o período"
    function textoPeriodo() {
        return estado.dias ? `nos últimos ${estado.dias} dias` : "em todo o período";
    }

    function renderizarKPIs() {
        const { atual, anterior } = janela();
        const at = metricas(atual);
        const ant = metricas(anterior);
        const total = metricas(registros);
        const fmt1 = (v) => v.toLocaleString("pt-BR", { maximumFractionDigits: 1 });

        ["registros", "pecas", "bairros", "media"].forEach((id) => {
            const card = $(`[data-kpi="${id}"]`);
            MK.contar($(".kpi-value", card), at[id], id === "media" ? { formatar: fmt1 } : {});

            const delta = $(".kpi-delta", card);
            delta.className = "kpi-delta";
            if (!estado.dias) {
                delta.innerHTML = "desde o início";
            } else if (!ant[id] && !at[id]) {
                delta.innerHTML = "sem registros no período";
            } else if (!ant[id]) {
                delta.classList.add("sobe");
                delta.innerHTML = `${icone("trending-up")} novo no período`;
            } else {
                const pct = ((at[id] - ant[id]) / ant[id]) * 100;
                const sobe = pct >= 0;
                delta.classList.add(sobe ? "sobe" : "desce");
                delta.innerHTML = `${icone(sobe ? "trending-up" : "trending-down")} ${sobe ? "+" : ""}${fmt1(pct)}% vs. anterior`;
            }

            if (METAS[id]) {
                const pct = Math.min(100, (total[id] / METAS[id]) * 100);
                const ring = $(".ring", card);
                ring.classList.toggle("alerta", pct < 25);
                MK.anel($(".fg", ring), pct);
                MK.contar($("span", ring), pct, { formatar: (v) => `${Math.round(v)}%` });
                $(".kpi-meta", card).textContent = `${total[id].toLocaleString("pt-BR")} de ${METAS[id].toLocaleString("pt-BR")} da meta`;
            }
        });
    }

    // ----- Séries do gráfico -----
    function inicioDoDia(ts) {
        const d = new Date(ts);
        d.setHours(0, 0, 0, 0);
        return d.getTime();
    }

    function montarBaldes() {
        const hoje = inicioDoDia(Date.now());
        const fmtDia = (ts) => new Date(ts).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
        const baldes = [];

        if (estado.dias === 7 || estado.dias === 30) {
            for (let i = estado.dias - 1; i >= 0; i--) {
                const ini = hoje - i * DIA;
                baldes.push({ ini, fim: ini + DIA, rotulo: fmtDia(ini) });
            }
            return { baldes, desloc: estado.dias * DIA };
        }
        if (estado.dias === 90) {
            for (let i = 12; i >= 0; i--) {
                const fim = hoje + DIA - i * 7 * DIA;
                baldes.push({ ini: fim - 7 * DIA, fim, rotulo: fmtDia(fim - DIA) });
            }
            return { baldes, desloc: 91 * DIA };
        }
        // Tudo: por dia se o histórico for curto, por mês se for longo
        const datas = registros.filter((r) => r.ts).map((r) => r.ts);
        if (!datas.length) return { baldes: [], desloc: 0 };
        const primeiro = inicioDoDia(Math.min(...datas));
        const dias = Math.round((hoje - primeiro) / DIA) + 1;
        if (dias <= 60) {
            for (let ini = primeiro - Math.max(0, 7 - dias) * DIA; ini <= hoje; ini += DIA) baldes.push({ ini, fim: ini + DIA, rotulo: fmtDia(ini) });
        } else {
            const d = new Date(primeiro);
            d.setDate(1);
            while (d.getTime() <= hoje) {
                const ini = d.getTime();
                d.setMonth(d.getMonth() + 1);
                baldes.push({ ini, fim: d.getTime(), rotulo: new Date(ini).toLocaleDateString("pt-BR", { month: "short", year: "2-digit" }) });
            }
        }
        return { baldes, desloc: 0 };
    }

    function serie(baldes, desloc, base) {
        return baldes.map((b) => {
            const dentro = base.filter((r) => r.ts >= b.ini - desloc && r.ts < b.fim - desloc);
            return estado.metrica === "pecas" ? dentro.reduce((s, r) => s + r.qtd, 0) : dentro.length;
        });
    }

    function tetoBonito(v) {
        if (v <= 4) return 4;
        const pot = Math.pow(10, Math.floor(Math.log10(v)));
        const n = v / pot;
        const passo = n <= 1 ? 1 : n <= 2 ? 2 : n <= 4 ? 4 : n <= 5 ? 5 : 10;
        return passo * pot;
    }

    // Curva suave (Catmull-Rom -> Bézier) sem passar abaixo do eixo
    function caminhoSuave(pts, base) {
        if (pts.length === 1) return `M${pts[0][0]},${pts[0][1]}`;
        let d = `M${pts[0][0]},${pts[0][1]}`;
        for (let i = 0; i < pts.length - 1; i++) {
            const p0 = pts[i - 1] || pts[i];
            const p1 = pts[i];
            const p2 = pts[i + 1];
            const p3 = pts[i + 2] || p2;
            const t = 0.18;
            const c1 = [p1[0] + (p2[0] - p0[0]) * t, Math.min(base, p1[1] + (p2[1] - p0[1]) * t)];
            const c2 = [p2[0] - (p3[0] - p1[0]) * t, Math.min(base, p2[1] - (p3[1] - p1[1]) * t)];
            d += ` C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
        }
        return d;
    }

    function renderizarGrafico(animar) {
        const box = $("#chart");
        const base = estado.material === "todos" ? registros : registros.filter((r) => r.itens.includes(estado.material));
        const { baldes, desloc } = montarBaldes();
        const atual = serie(baldes, 0, base.filter((r) => r.ts));
        const anterior = desloc ? serie(baldes, desloc, base.filter((r) => r.ts)) : null;

        const nomeMetrica = estado.metrica === "pecas" ? "peças" : "registros";
        $("#leg-atual").textContent = `${nomeMetrica[0].toUpperCase() + nomeMetrica.slice(1)} ${textoPeriodo()}`;
        $("#leg-anterior").textContent = `Período anterior`;
        $("#leg-anterior-wrap").classList.toggle("hidden", !anterior);

        const soma = atual.reduce((a, b) => a + b, 0) + (anterior ? anterior.reduce((a, b) => a + b, 0) : 0);
        if (!baldes.length || soma === 0) {
            box.innerHTML = `<div class="chart-msg">${icone("calendar")}<span>Nenhum registro ${estado.material === "todos" ? "" : "deste material "}${textoPeriodo()}.</span></div>`;
            MK.animar($(".chart-msg", box), { opacity: [0, 1], y: [10, 0] });
            return;
        }

        const W = Math.max(280, box.clientWidth);
        const H = box.clientHeight || 260;
        const pad = { l: 38, r: 12, t: 16, b: 28 };
        const n = baldes.length;
        const maxY = tetoBonito(Math.max(...atual, ...(anterior || [0])));
        const x = (i) => (n === 1 ? (pad.l + W - pad.r) / 2 : pad.l + (i * (W - pad.l - pad.r)) / (n - 1));
        const y = (v) => pad.t + (1 - v / maxY) * (H - pad.t - pad.b);
        const yBase = y(0);

        const ptsAtual = atual.map((v, i) => [x(i), y(v)]);
        const ptsAnt = anterior ? anterior.map((v, i) => [x(i), y(v)]) : null;
        const dAtual = caminhoSuave(ptsAtual, yBase);
        const dArea = `${dAtual} L${x(n - 1)},${yBase} L${x(0)},${yBase} Z`;

        const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(maxY * f));
        const passoX = Math.ceil(n / Math.max(3, Math.floor((W - pad.l) / 64)));

        box.innerHTML = `
            <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Gráfico de ${nomeMetrica} por período">
                <defs>
                    <linearGradient id="area-grad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" style="stop-color: var(--primary-2)" stop-opacity="0.35"/>
                        <stop offset="100%" style="stop-color: var(--primary-2)" stop-opacity="0"/>
                    </linearGradient>
                </defs>
                <g class="grade">${ticks.map((t) => `<line x1="${pad.l}" x2="${W - pad.r}" y1="${y(t)}" y2="${y(t)}"/>`).join("")}</g>
                <g class="eixo">
                    ${ticks.map((t) => `<text x="${pad.l - 8}" y="${y(t) + 4}" text-anchor="end">${t}</text>`).join("")}
                    ${baldes.map((b, i) => (i % passoX === 0 || i === n - 1 ? `<text x="${x(i)}" y="${H - 6}" text-anchor="middle">${b.rotulo}</text>` : "")).join("")}
                </g>
                ${ptsAnt ? `<path class="linha-anterior" d="${caminhoSuave(ptsAnt, yBase)}"/>` : ""}
                <path class="area" d="${dArea}" fill="url(#area-grad)"/>
                <path class="linha-atual" d="${dAtual}"/>
                <g class="hover hidden">
                    <line class="guia" y1="${pad.t}" y2="${yBase}"/>
                    ${ptsAnt ? '<circle class="ponto-anterior" r="5"/>' : ""}
                    <circle class="ponto-atual" r="6"/>
                </g>
                <rect class="captura" x="${pad.l}" y="0" width="${W - pad.l - pad.r}" height="${H}" fill="transparent"/>
            </svg>
            <div class="chart-tip"></div>`;

        const linha = $(".linha-atual", box);
        const area = $(".area", box);
        const ant = $(".linha-anterior", box);
        if (animar) {
            MK.desenhar(linha, 1.4);
            MK.animar(area, { opacity: [0, 1] }, { duration: 0.9, delay: 0.5 });
            if (ant) MK.animar(ant, { opacity: [0, 1] }, { duration: 0.8, delay: 0.3 });
        }

        // Tooltip
        const svg = $("svg", box);
        const grupo = $(".hover", box);
        const tip = $(".chart-tip", box);
        const guia = $(".guia", box);
        const pA = $(".ponto-atual", box);
        const pB = $(".ponto-anterior", box);
        const mover = (ev) => {
            const r = svg.getBoundingClientRect();
            const px = ((ev.clientX - r.left) / r.width) * W;
            const i = Math.max(0, Math.min(n - 1, Math.round(n === 1 ? 0 : ((px - pad.l) / (W - pad.l - pad.r)) * (n - 1))));
            grupo.classList.remove("hidden");
            guia.setAttribute("x1", x(i));
            guia.setAttribute("x2", x(i));
            pA.setAttribute("cx", x(i));
            pA.setAttribute("cy", y(atual[i]));
            if (pB) {
                pB.setAttribute("cx", x(i));
                pB.setAttribute("cy", y(anterior[i]));
            }
            tip.innerHTML = `<strong>${baldes[i].rotulo}</strong><span class="a">${atual[i]} ${nomeMetrica}</span>${anterior ? `<br><span class="b">anterior: ${anterior[i]}</span>` : ""}`;
            tip.style.left = `${(x(i) / W) * 100}%`;
            tip.style.top = `${(Math.min(y(atual[i]), anterior ? y(anterior[i]) : Infinity) / H) * 100}%`;
            tip.classList.add("visivel");
        };
        const sair = () => {
            grupo.classList.add("hidden");
            tip.classList.remove("visivel");
        };
        const captura = $(".captura", box);
        captura.addEventListener("pointermove", mover);
        captura.addEventListener("pointerdown", mover);
        captura.addEventListener("pointerleave", sair);
    }

    function renderizarBarras(container, entradas, total, iconeDe, vazio) {
        if (!entradas.length) {
            container.innerHTML = `<div class="vazio">${icone("package")}<span>${vazio}</span></div>`;
            return;
        }
        container.innerHTML = entradas
            .map(([nome, valor]) => {
                const pct = total ? Math.round((valor / total) * 100) : 0;
                return `
                <div class="bar-item">
                    <span class="bar-icon">${iconeDe(nome)}</span>
                    <div>
                        <div class="bar-header"><span>${escaparHTML(nome)}</span><span>${valor} · ${pct}%</span></div>
                        <div class="bar-track"><div class="bar-fill" data-pct="${pct}"></div></div>
                    </div>
                </div>`;
            })
            .join("");
        const fills = $$(".bar-fill", container);
        requestAnimationFrame(() =>
            requestAnimationFrame(() =>
                fills.forEach((f, i) => {
                    f.style.transitionDelay = `${i * 80}ms`;
                    f.style.width = `${f.dataset.pct}%`;
                })
            )
        );
        MK.pronto.then(() => $$(".bar-item", container).forEach((el, i) => MK.animar(el, { opacity: [0, 1], x: [-12, 0] }, { delay: i * 0.06 }).then(() => (el.style.transform = ""))));
    }

    function renderizarRankings() {
        const { atual } = janela();
        const mats = {};
        let mencoes = 0;
        atual.forEach((r) =>
            r.itens.forEach((it) => {
                mats[it] = (mats[it] || 0) + 1;
                mencoes++;
            })
        );
        const entradasMat = Object.entries(mats)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 6)
            .map(([id, v]) => [infoMaterial(id).nome, v]);
        const porNome = Object.fromEntries(CFG.MATERIAIS.map((m) => [m.nome, m.icone]));
        renderizarBarras($("#chart-materiais"), entradasMat, mencoes, (nome) => icone(porNome[nome] || "package"), `Nenhum material ${textoPeriodo()}.`);

        const bairros = {};
        const nomes = {};
        atual.forEach((r) => {
            bairros[r.chaveBairro] = (bairros[r.chaveBairro] || 0) + 1;
            nomes[r.chaveBairro] = nomes[r.chaveBairro] || r.bairro;
        });
        const entradasB = Object.entries(bairros)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 6)
            .map(([k, v]) => [nomes[k], v]);
        renderizarBarras($("#chart-bairros"), entradasB, atual.length, () => icone("map-pin"), `Nenhum bairro ${textoPeriodo()}.`);
    }

    function formatarData(r) {
        if (!r.ts) return { principal: escaparHTML(r.dataTxt), rel: "" };
        const d = new Date(r.ts);
        const principal = `${d.toLocaleDateString("pt-BR")} ${d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`;
        const dias = Math.floor((Date.now() - r.ts) / DIA);
        const rel = dias <= 0 ? "hoje" : dias === 1 ? "ontem" : `há ${dias} dias`;
        return { principal, rel };
    }

    function iniciais(nome) {
        const partes = nome.replace(/\b(de|da|do|dos|das)\b/gi, " ").split(/\s+/).filter(Boolean);
        return ((partes[0] || "?")[0] + ((partes[1] || "")[0] || "")).toUpperCase();
    }

    function linhasDaTabela() {
        let lista = janela().atual;
        if (estado.filtro) {
            lista = lista.filter((r) => r.chaveBairro.includes(estado.filtro) || semAcento(r.itens.join(" ")).includes(estado.filtro) || semAcento(r.dataTxt).includes(estado.filtro));
        }
        const { campo, dir } = estado.ordem;
        return [...lista].sort((a, b) => {
            if (campo === "bairro") return a.bairro.localeCompare(b.bairro, "pt-BR") * dir;
            if (campo === "qtd") return (a.qtd - b.qtd) * dir;
            return ((a.ts || 0) - (b.ts || 0)) * dir;
        });
    }

    function renderizarSkeletonTabela() {
        $("#tabela-corpo").innerHTML = Array.from({ length: 4 })
            .map(() => `<tr class="linha-skeleton">${"<td><div class='skeleton'></div></td>".repeat(4)}</tr>`)
            .join("");
    }

    function renderizarTabela(animar) {
        const tbody = $("#tabela-corpo");
        const linhas = linhasDaTabela();
        $("#contagem").textContent = linhas.length;
        $$(".th-sort").forEach((b) => b.classList.toggle("ativo", b.dataset.ordem === estado.ordem.campo));

        if (!linhas.length) {
            tbody.innerHTML = `<tr><td colspan="4"><div class="vazio">${icone("search")}<span>${estado.filtro ? "Nenhum registro encontrado para essa busca." : `Nenhum registro ${textoPeriodo()}.`}</span></div></td></tr>`;
            $("#btn-mais").classList.add("hidden");
            return;
        }

        const visiveis = linhas.slice(0, estado.limite);
        tbody.innerHTML = visiveis
            .map((r) => {
                const d = formatarData(r);
                const chipsM = r.itens
                    .map((it) => {
                        const m = infoMaterial(it);
                        return `<span class="mat-chip" title="${escaparHTML(m.nome)}">${icone(m.icone)}<span class="sr-only">${escaparHTML(m.nome)}</span></span>`;
                    })
                    .join("");
                return `
                <tr>
                    <td class="cel-data"><strong>${d.principal}</strong><small>${d.rel}</small></td>
                    <td><div class="cel-bairro"><span class="avatar">${escaparHTML(iniciais(r.bairro))}</span>${escaparHTML(r.bairro)}</div></td>
                    <td><div class="mat-chips">${chipsM || '<small class="kpi-label">—</small>'}</div></td>
                    <td class="num"><span class="pill">${r.qtd} ${r.qtd === 1 ? "peça" : "peças"}</span></td>
                </tr>`;
            })
            .join("");

        $("#btn-mais").classList.toggle("hidden", linhas.length <= estado.limite);
        $("#btn-mais").textContent = `Mostrar mais (${linhas.length - visiveis.length} restantes)`;

        if (animar) {
            MK.pronto.then(() =>
                $$("tr", tbody)
                    .slice(0, 12)
                    .forEach((tr, i) => MK.animar(tr, { opacity: [0, 1], y: [10, 0] }, { duration: 0.4, delay: i * 0.04 }).then(() => (tr.style.transform = "")))
            );
        }
    }

    function renderizarAuditoria(acessos, servidorAntigo) {
        const tbody = $("#auditoria-corpo");
        const lista = Array.isArray(acessos) ? acessos : [];
        $("#contagem-acessos").textContent = lista.length || "";
        if (!lista.length) {
            const msg = servidorAntigo
                ? "A auditoria começa a funcionar depois de publicar o novo apps-script/Code.gs."
                : "Nenhum acesso registrado ainda.";
            tbody.innerHTML = `<tr><td colspan="6"><div class="vazio">${icone("history")}<span>${msg}</span></div></td></tr>`;
            return;
        }
        const rotulos = { permitido: "Permitido", negado: "Negado", bloqueado: "Bloqueado" };
        const icones = { permitido: "check", negado: "x", bloqueado: "lock" };
        tbody.innerHTML = lista
            .map((a) => {
                const d = formatarData({ ts: isNaN(new Date(a.data)) ? null : new Date(a.data).getTime(), dataTxt: a.data });
                const res = String(a.resultado || "").toLowerCase();
                const aparelho = /^Celular|^Tablet/.test(a.dispositivo) ? "smartphone" : "monitor";
                return `
                <tr>
                    <td class="cel-data"><strong>${d.principal}</strong><small>${d.rel}</small></td>
                    <td><div class="cel-bairro"><span class="avatar">${escaparHTML(iniciais(a.nome || "?"))}</span>${escaparHTML(a.nome)}</div></td>
                    <td><span class="res ${escaparHTML(res)}">${icone(icones[res] || "info")}${escaparHTML(rotulos[res] || a.resultado)}</span></td>
                    <td class="cel-mono">${escaparHTML(a.ip)}</td>
                    <td>${icone(aparelho)} ${escaparHTML(a.dispositivo)}</td>
                    <td>${icone("globe")} ${escaparHTML(a.regiao)}</td>
                </tr>`;
            })
            .join("");
    }

    function exportarCSV() {
        const linhas = linhasDaTabela();
        const esc = (v) => `"${String(v).replace(/"/g, '""')}"`;
        const corpo = linhas.map((r) => [formatarData(r).principal, r.bairro, r.itens.join(", "), r.qtd].map(esc).join(";"));
        const csv = "﻿" + ["Data;Bairro;Materiais;Quantidade", ...corpo].join("\r\n");
        const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
        const a = document.createElement("a");
        a.href = url;
        a.download = `ecotech-registros-${new Date().toISOString().slice(0, 10)}.csv`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        MK.toast(`${linhas.length} registro(s) exportado(s).`);
    }

    // ================= INÍCIO =================
    if (sessionStorage.getItem(SESSION_KEY)) {
        liberarPainel(null);
    } else {
        MK.observar($("#login-screen"));
        verificarBloqueioAtivo();
        setTimeout(() => $("#login-chave").focus(), 300);
    }
})();
