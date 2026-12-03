// =========================================================
// EcoTech TGA — App
// Depende de config.js (window.ECOTECH) e motion-kit.js (window.MotionKit)
// =========================================================
(function () {
    const CFG = window.ECOTECH;
    const MK = window.MotionKit;
    const $ = (sel, el = document) => el.querySelector(sel);
    const $$ = (sel, el = document) => Array.from(el.querySelectorAll(sel));
    const icone = (nome) => `<svg class="icon" aria-hidden="true"><use href="#i-${nome}"></use></svg>`;

    // ================= ENTRADA (cortina de vidro) =================
    const splash = $("#splash");
    const jaViuSplash = sessionStorage.getItem("ecotech_splash") === "1";

    let conteudoIniciado = false;
    function iniciarConteudo() {
        if (conteudoIniciado) return;
        conteudoIniciado = true;
        MK.observar();
        MK.molas();
    }

    if (!splash || jaViuSplash || MK.reduzir) {
        splash && splash.remove();
        iniciarConteudo();
    } else {
        document.documentElement.classList.add("splash-on");
        sessionStorage.setItem("ecotech_splash", "1");
        let terminou = false;
        const fim = () => {
            if (terminou) return;
            terminou = true;
            splash.remove();
            document.documentElement.classList.remove("splash-on");
            iniciarConteudo();
        };
        // Os painéis de vidro sobem; o conteúdo entra logo atrás
        setTimeout(() => {
            document.documentElement.classList.remove("splash-on");
            iniciarConteudo();
        }, 1050);
        setTimeout(fim, 1900);
        splash.addEventListener("click", fim);
    }

    // ================= ABAS =================
    const navButtons = $$(".nav-btn");
    const indicador = $(".nav-indicator");
    const ordemAbas = navButtons.map((b) => b.dataset.target);
    let abaAtual = "tab-guia";

    function mudarAba(id, { rolar = true } = {}) {
        if (!document.getElementById(id) || id === abaAtual) return;
        const de = ordemAbas.indexOf(abaAtual);
        const para = ordemAbas.indexOf(id);
        const direcao = para > de ? 1 : -1;

        navButtons.forEach((b) => {
            const ativo = b.dataset.target === id;
            b.classList.toggle("active", ativo);
            if (ativo) b.setAttribute("aria-current", "page");
            else b.removeAttribute("aria-current");
        });
        indicador.style.transform = `translateX(${para * 100}%)`;

        $$(".tab-view").forEach((v) => v.classList.remove("active"));
        const secao = document.getElementById(id);
        secao.classList.add("active");
        abaAtual = id;

        MK.animar(secao, { opacity: [0, 1], x: [direcao * 28, 0] }, { duration: 0.4 }).then(() => (secao.style.transform = ""));
        MK.revelarAgora(secao, 0.05);
        if (rolar) window.scrollTo({ top: 0, behavior: MK.reduzir ? "auto" : "smooth" });
        history.replaceState(null, "", "#" + id.replace("tab-", ""));

        if (id === "tab-pontos") iniciarMapa();
    }

    navButtons.forEach((btn) => btn.addEventListener("click", () => mudarAba(btn.dataset.target)));
    $$("[data-ir]").forEach((btn) => btn.addEventListener("click", () => mudarAba(btn.dataset.ir)));

    function abrirAbaDoLink(rolar) {
        const aba = "tab-" + location.hash.replace("#", "");
        if (location.hash && ordemAbas.includes(aba)) mudarAba(aba, { rolar });
    }
    window.addEventListener("hashchange", () => abrirAbaDoLink(true));

    // ================= GUIA: verificador "o que você quer descartar?" =================
    const ITENS = CFG.ITENS || [];
    const chipsItens = $("#itens-chips");
    const buscaItem = $("#busca-item");
    const veredito = $("#veredito");
    const ROTULOS = {
        sim: { texto: "Pode levar", icone: "circle-check" },
        cuidado: { texto: "Pode, com cuidado", icone: "triangle-alert" },
        nao: { texto: "Não vai nos pontos", icone: "circle-x" },
        duvida: { texto: "Não está na lista", icone: "circle-help" }
    };
    const PALAVRAS_VAZIAS = ["de", "do", "da", "e", "o", "a", "os", "as", "um", "uma", "meu", "minha", "velho", "velha", "quebrado", "quebrada", "antigo", "antiga", "usado", "usada"];
    const normalizar = (t) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
    const escapar = (t) => t.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
    const nomeCurto = (p) => p.nome.split(" — ")[0];
    const textoBusca = Object.fromEntries(ITENS.map((it) => [it.id, normalizar(it.nome + " " + it.busca)]));

    chipsItens.innerHTML = ITENS.map(
        (it) => `<button type="button" class="item-chip" data-item="${it.id}" aria-pressed="false">${icone(it.icone)}<span>${it.curto || it.nome}</span></button>`
    ).join("");

    function palavrasDe(termo) {
        return normalizar(termo)
            .split(/\s+/)
            .filter((p) => p && !PALAVRAS_VAZIAS.includes(p))
            .map((p) => (p.length > 3 ? p.replace(/(es|s)$/, "") : p));
    }

    function procurarItens(termo) {
        const palavras = palavrasDe(termo);
        if (!palavras.length) return ITENS;
        return ITENS.filter((it) => palavras.every((p) => textoBusca[it.id].includes(p)));
    }

    // Resultado claro: o único achado, ou o único cujo próprio nome bate com a busca
    function melhorItem(termo, achados) {
        if (achados.length === 1) return achados[0];
        const palavras = palavrasDe(termo);
        const peloNome = achados.filter((it) => palavras.every((p) => normalizar(it.nome).includes(p)));
        return peloNome.length === 1 ? peloNome[0] : null;
    }

    function esconderVeredito() {
        veredito.hidden = true;
        $$(".item-chip", chipsItens).forEach((c) => c.setAttribute("aria-pressed", "false"));
    }

    function mostrarVeredito(item, termo) {
        $$(".item-chip", chipsItens).forEach((c) => c.setAttribute("aria-pressed", String(!!item && c.dataset.item === item.id)));
        const status = item ? item.status : "duvida";
        const r = ROTULOS[status];
        const nome = item ? item.nome : `“${escapar(termo)}”`;
        const dica = item ? item.dica : "Na dúvida, pergunte na COOPERTAN antes de levar. Ela recebe a maior parte do lixo eletrônico da cidade.";
        const ids = item ? item.pontos : ["coopertan"];
        const pontos = ids.map((id) => CFG.PONTOS.find((p) => p.id === id)).filter(Boolean);
        const onde = pontos.length
            ? `<div class="veredito-onde">
                   <span>${item ? "Onde levar" : "Fale com"}</span>
                   <div class="onde-lista">${pontos.map((p) => `<button type="button" class="onde-btn" data-ponto-ir="${p.id}">${icone("map-pin")}${nomeCurto(p)}</button>`).join("")}</div>
               </div>`
            : "";

        veredito.className = `veredito ${status}`;
        veredito.innerHTML = `
            <div class="veredito-cab">${icone(r.icone)}<div><strong>${r.texto}</strong><span>${nome}</span></div></div>
            <p class="veredito-dica">${dica}</p>
            ${onde}`;
        veredito.hidden = false;
        MK.animar(veredito, { opacity: [0, 1], y: [8, 0] }, { duration: 0.3 }).then(() => (veredito.style.transform = ""));
    }

    chipsItens.addEventListener("click", (e) => {
        const chip = e.target.closest("[data-item]");
        if (!chip) return;
        if (chip.getAttribute("aria-pressed") === "true") return esconderVeredito();
        MK.pulo(chip);
        mostrarVeredito(ITENS.find((it) => it.id === chip.dataset.item));
    });

    buscaItem.addEventListener("input", () => {
        const termo = buscaItem.value.trim();
        const achados = procurarItens(termo);
        // Sem nenhum achado, mostra todos de novo para a pessoa escolher
        const visiveis = achados.length ? achados : ITENS;
        $$(".item-chip", chipsItens).forEach((c) => (c.hidden = !visiveis.some((it) => it.id === c.dataset.item)));
        if (!termo) return esconderVeredito();
        const melhor = melhorItem(termo, achados);
        if (melhor) mostrarVeredito(melhor);
        else if (!achados.length && termo.length >= 3) mostrarVeredito(null, termo);
        else esconderVeredito();
    });

    buscaItem.addEventListener("keydown", (e) => {
        if (e.key !== "Enter") return;
        e.preventDefault();
        const termo = buscaItem.value.trim();
        if (!termo) return;
        const achados = procurarItens(termo);
        mostrarVeredito(melhorItem(termo, achados) || achados[0] || null, termo);
        buscaItem.blur();
    });

    veredito.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-ponto-ir]");
        if (btn) irParaPonto(btn.dataset.pontoIr);
    });

    function irParaPonto(id) {
        mudarAba("tab-pontos");
        const p = CFG.PONTOS.find((x) => x.id === id);
        iniciarMapa().then(() =>
            setTimeout(() => {
                focarPonto(id);
                if (!p || !p.lat || !mapa) {
                    const card = $(`[data-ponto="${id}"]`);
                    if (card) card.scrollIntoView({ behavior: MK.reduzir ? "auto" : "smooth", block: "center" });
                }
            }, 500)
        );
    }

    // ================= GUIA: checklist antes de levar o aparelho =================
    const checklist = $("#checklist");
    const checkStatus = $("#checklist-status");
    // O navegador pode restaurar campos ao recarregar: começa sempre limpo
    buscaItem.value = "";
    $$("input", checklist).forEach((c) => (c.checked = false));

    checklist.addEventListener("change", (e) => {
        const caixas = $$("input", checklist);
        const feitos = caixas.filter((c) => c.checked).length;
        e.target.closest("li").classList.toggle("feito", e.target.checked);
        if (e.target.checked) MK.pulo(e.target.nextElementSibling);
        checkStatus.classList.toggle("pronto", feitos === caixas.length);
        checkStatus.textContent =
            feitos === caixas.length
                ? "Tudo certo. O aparelho já pode ir para o ponto de coleta."
                : feitos === 0
                ? "Nenhum passo feito ainda."
                : `${feitos} de ${caixas.length} passos feitos.`;
    });

    // ================= PONTOS + MAPA =================
    const listaPontos = $("#lista-pontos");
    const filtroPontos = $("#filtro-pontos");
    const pontosResumo = $("#pontos-resumo");
    let mapa = null;
    let marcadores = {};
    let distancias = {};
    let filtroItem = null; // id de ITENS, ou null para todos
    let pontoAberto = (CFG.PONTOS.find((p) => p.destaque) || {}).id || null;

    // Número de cada ponto no mapa (só os que têm coordenadas), igual ao da lista
    const numeroPonto = {};
    CFG.PONTOS.filter((p) => p.lat).forEach((p, i) => (numeroPonto[p.id] = i + 1));

    // O que cada ponto recebe sai da mesma lista do verificador do Guia
    const ITENS_FILTRO = ITENS.filter((it) => it.status !== "nao");
    const itensDoPonto = (id) => ITENS_FILTRO.filter((it) => it.pontos.includes(id));

    function partesNome(p) {
        const [titulo, resto] = p.nome.split(" — ");
        return { titulo, sub: resto || p.tipo };
    }

    function linkRota(p) {
        return p.lat ? `https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}` : p.link;
    }

    function formatarKm(km) {
        return km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(1).replace(".", ",")} km`;
    }

    function pontosVisiveis() {
        if (!filtroItem) return CFG.PONTOS;
        const it = ITENS.find((x) => x.id === filtroItem);
        return CFG.PONTOS.filter((p) => it.pontos.includes(p.id));
    }

    filtroPontos.innerHTML = [`<button type="button" class="filtro-chip" data-filtro="" aria-pressed="true">Todos</button>`]
        .concat(
            ITENS_FILTRO.map(
                (it) => `<button type="button" class="filtro-chip" data-filtro="${it.id}" aria-pressed="false">${icone(it.icone)}${it.curto || it.nome}</button>`
            )
        )
        .join("");

    function definirFiltro(id, { voar = true } = {}) {
        filtroItem = id || null;
        $$(".filtro-chip", filtroPontos).forEach((c) => c.setAttribute("aria-pressed", String((c.dataset.filtro || null) === filtroItem)));
        renderizarPontos();
        marcarFiltroNoMapa();
        if (voar && mapa) {
            const comCoord = pontosVisiveis().filter((p) => p.lat);
            if (comCoord.length)
                mapa.flyToBounds(window.L.latLngBounds(comCoord.map((p) => [p.lat, p.lng])), { padding: [50, 50], maxZoom: 15, duration: MK.reduzir ? 0 : 0.8 });
        }
    }

    filtroPontos.addEventListener("click", (e) => {
        const b = e.target.closest("[data-filtro]");
        if (!b) return;
        MK.pulo(b);
        definirFiltro(b.dataset.filtro);
        // Rola a fileira de filtros para o botão escolhido ficar à vista
        filtroPontos.scrollTo({ left: b.offsetLeft - 16, behavior: MK.reduzir ? "auto" : "smooth" });
    });

    function marcarFiltroNoMapa() {
        const ids = pontosVisiveis().map((p) => p.id);
        Object.entries(marcadores).forEach(([id, m]) => {
            const el = m.getElement();
            if (el) el.classList.toggle("pin-apagado", !ids.includes(id));
        });
    }

    function renderizarPontos() {
        const pontos = [...pontosVisiveis()];
        if (Object.keys(distancias).length) {
            pontos.sort((a, b) => (distancias[a.id] ?? Infinity) - (distancias[b.id] ?? Infinity));
        }

        const item = filtroItem && ITENS.find((x) => x.id === filtroItem);
        const n = pontos.length;
        pontosResumo.textContent = item
            ? `${item.curto || item.nome}: ${n} ${n === 1 ? "ponto aceita" : "pontos aceitam"}`
            : `${n} pontos em Tangará da Serra`;

        listaPontos.innerHTML =
            pontos
                .map((p) => {
                    const { titulo, sub } = partesNome(p);
                    const num = numeroPonto[p.id];
                    const marca = num
                        ? `<span class="ponto-num ${p.destaque ? "destaque" : ""}" aria-hidden="true">${num}</span>`
                        : `<span class="ponto-num sem-mapa" aria-hidden="true">${icone("search")}</span>`;
                    const dist = distancias[p.id] != null ? `<span class="ponto-dist">${formatarKm(distancias[p.id])}</span>` : "";
                    const selo = p.destaque ? `<span class="ponto-selo">Principal</span>` : "";
                    const recebe = itensDoPonto(p.id).map((it) => it.curto || it.nome).join(", ");
                    const aberto = p.id === pontoAberto;
                    const acoes = p.lat
                        ? `<a class="btn btn-primary btn-sm" href="${linkRota(p)}" target="_blank" rel="noopener noreferrer">${icone("navigation")}Traçar rota</a>
                           <button type="button" class="btn btn-ghost btn-sm" data-ver="${p.id}">${icone("map")}Ver no mapa</button>`
                        : `<a class="btn btn-ghost btn-sm" href="${p.link}" target="_blank" rel="noopener noreferrer">${icone("external-link")}Procurar no Google Maps</a>`;
                    return `
                <li class="ponto ${aberto ? "aberto" : ""}" data-ponto="${p.id}">
                    <button type="button" class="ponto-cab" aria-expanded="${aberto}" aria-controls="det-${p.id}">
                        ${marca}
                        <span class="ponto-nome"><strong>${titulo}${selo}</strong><small>${sub}</small></span>
                        ${dist}
                        <svg class="icon ponto-seta" aria-hidden="true"><use href="#i-chevron-down"></use></svg>
                    </button>
                    <div class="ponto-det" id="det-${p.id}" ${aberto ? "" : "hidden"}>
                        <p>${p.descricao}</p>
                        ${recebe ? `<p class="ponto-recebe"><span>Recebe</span>${recebe}</p>` : ""}
                        ${p.lat ? "" : `<p class="ponto-aviso">Este ponto ainda não tem local exato no mapa.</p>`}
                        <div class="ponto-acoes">${acoes}</div>
                    </div>
                </li>`;
                })
                .join("") || `<li class="ponto-vazio">Nenhum ponto cadastrado aceita esse item.</li>`;
    }

    function abrirPonto(id) {
        pontoAberto = id;
        $$(".ponto", listaPontos).forEach((li) => {
            const aberto = li.dataset.ponto === id;
            const estava = li.classList.contains("aberto");
            const det = $(".ponto-det", li);
            li.classList.toggle("aberto", aberto);
            $(".ponto-cab", li).setAttribute("aria-expanded", String(aberto));
            det.hidden = !aberto;
            if (aberto && !estava) MK.animar(det, { opacity: [0, 1], y: [-6, 0] }, { duration: 0.25 }).then(() => (det.style.transform = ""));
        });
    }

    listaPontos.addEventListener("click", (e) => {
        if (e.target.closest("a")) return;
        const ver = e.target.closest("[data-ver]");
        if (ver) return focarPonto(ver.dataset.ver);
        const cab = e.target.closest(".ponto-cab");
        if (!cab) return;
        const id = cab.closest("[data-ponto]").dataset.ponto;
        if (id === pontoAberto) return abrirPonto(null);
        focarPonto(id, { rolar: false });
    });

    function focarPonto(id, { rolar = true } = {}) {
        // Se o filtro esconde esse ponto, volta a mostrar todos
        if (!$(`.ponto[data-ponto="${id}"]`, listaPontos)) definirFiltro(null, { voar: false });
        abrirPonto(id);
        const m = marcadores[id];
        if (!mapa || !m) return;
        mapa.flyTo(m.getLatLng(), 15, { duration: MK.reduzir ? 0 : 0.9 });
        m.openPopup();
        if (rolar) $("#mapa").scrollIntoView({ behavior: MK.reduzir ? "auto" : "smooth", block: "center" });
    }

    function carregarArquivo(tipo, url) {
        return new Promise((ok, falha) => {
            const el = document.createElement(tipo === "css" ? "link" : "script");
            if (tipo === "css") {
                el.rel = "stylesheet";
                el.href = url;
            } else {
                el.src = url;
            }
            el.onload = ok;
            el.onerror = falha;
            document.head.appendChild(el);
        });
    }

    // Uma única promessa: quem chamar de novo espera o mesmo mapa ficar pronto
    let promessaMapa = null;
    function iniciarMapa() {
        if (!promessaMapa)
            promessaMapa = montarMapa().then((ok) => {
                if (!ok) promessaMapa = null;
                return ok;
            });
        return promessaMapa;
    }

    async function montarMapa() {
        const caixa = $("#mapa");
        try {
            await Promise.all([
                carregarArquivo("css", "https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css"),
                carregarArquivo("js", "https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js")
            ]);
        } catch {
            caixa.innerHTML = `<div class="mapa-carregando">${icone("wifi-off")}<span>Mapa indisponível sem internet.<br>Abra um ponto na lista e use "Traçar rota".</span></div>`;
            return false;
        }

        caixa.innerHTML = "";
        const L = window.L;
        mapa = L.map(caixa, { zoomControl: true, scrollWheelZoom: false, attributionControl: true }).setView(CFG.CENTRO_CIDADE, 13);
        L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
            maxZoom: 19,
            attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        }).addTo(mapa);

        const comCoordenadas = CFG.PONTOS.filter((p) => p.lat);
        comCoordenadas.forEach((p) => {
            const { titulo, sub } = partesNome(p);
            const tam = p.destaque ? 40 : 34;
            const icon = L.divIcon({
                className: "pin-caixa",
                html: `<div class="pin ${p.destaque ? "destaque" : ""}"><span>${numeroPonto[p.id]}</span></div>`,
                iconSize: [tam, tam],
                iconAnchor: [4, tam],
                popupAnchor: [14, -tam]
            });
            const m = L.marker([p.lat, p.lng], { icon, title: titulo, alt: titulo }).addTo(mapa);
            m.bindPopup(`<strong>${titulo}</strong>${sub}<br><a href="${linkRota(p)}" target="_blank" rel="noopener noreferrer">Traçar rota</a>`);
            m.on("click", () => abrirPonto(p.id));
            marcadores[p.id] = m;
        });
        mapa.fitBounds(L.latLngBounds(comCoordenadas.map((p) => [p.lat, p.lng])), { padding: [40, 40] });
        marcarFiltroNoMapa();
        // Garante o tamanho certo depois da animação da aba
        setTimeout(() => mapa.invalidateSize(), 450);
        return true;
    }

    function haversine(a, b) {
        const R = 6371;
        const rad = (g) => (g * Math.PI) / 180;
        const dLat = rad(b[0] - a[0]);
        const dLng = rad(b[1] - a[1]);
        const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLng / 2) ** 2;
        return 2 * R * Math.asin(Math.sqrt(h));
    }

    let marcadorVoce = null;
    const btnPerto = $("#btn-perto");
    btnPerto.addEventListener("click", () => {
        const info = $("#perto-info");
        if (!("geolocation" in navigator)) {
            info.textContent = "Seu navegador não informa a localização.";
            return;
        }
        info.textContent = "Procurando você…";
        btnPerto.disabled = true;
        navigator.geolocation.getCurrentPosition(
            (pos) => {
                btnPerto.disabled = false;
                const voce = [pos.coords.latitude, pos.coords.longitude];
                distancias = {};
                CFG.PONTOS.filter((p) => p.lat).forEach((p) => (distancias[p.id] = haversine(voce, [p.lat, p.lng])));
                const candidatos = pontosVisiveis().filter((p) => p.lat);
                const maisPerto = (candidatos.length ? candidatos : CFG.PONTOS.filter((p) => p.lat)).sort((a, b) => distancias[a.id] - distancias[b.id])[0];
                info.innerHTML = `Mais perto de você: <strong>${partesNome(maisPerto).titulo}</strong>, a ${formatarKm(distancias[maisPerto.id])}.`;
                pontoAberto = maisPerto.id;
                renderizarPontos();
                if (mapa && window.L) {
                    const L = window.L;
                    if (marcadorVoce) marcadorVoce.remove();
                    marcadorVoce = L.marker(voce, { icon: L.divIcon({ className: "", html: '<div class="pin-voce"></div>', iconSize: [18, 18], iconAnchor: [9, 9] }), title: "Você" }).addTo(mapa);
                    mapa.flyToBounds(L.latLngBounds([voce, marcadores[maisPerto.id].getLatLng()]), { padding: [50, 50], duration: MK.reduzir ? 0 : 1 });
                }
            },
            () => {
                btnPerto.disabled = false;
                info.textContent = "Não foi possível pegar sua localização. Confira se o navegador tem permissão.";
            },
            { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
        );
    });

    renderizarPontos();

    // ================= QUIZ =================
    const PERGUNTAS = [
        {
            q: "Qual destes itens é lixo eletrônico?",
            options: ["Casca de banana", "Carregador de celular estragado", "Garrafa PET", "Papelão molhado"],
            answer: 1,
            exp: "Cabos, carregadores, pilhas e aparelhos são resíduos eletroeletrônicos e vão para os pontos de coleta."
        },
        {
            q: "Por que pilhas e baterias não podem ir para o lixo comum?",
            options: ["Porque ocupam muito espaço", "Porque têm metais pesados que contaminam o solo e a água", "Porque são feitas de papel", "Porque derretem no caminhão"],
            answer: 1,
            exp: "Chumbo, mercúrio e cádmio vazam com o tempo e chegam aos lençóis freáticos."
        },
        {
            q: "O que fazer antes de entregar um celular ou notebook antigo?",
            options: ["Quebrar a tela com martelo", "Apagar os dados e tirar o chip e o cartão de memória", "Deixar de molho na água", "Queimar a bateria"],
            answer: 1,
            exp: "Backup, sair das contas e restaurar o padrão de fábrica protegem sua privacidade."
        },
        {
            q: "O celular está com a bateria estufada. O que fazer?",
            options: ["Furar para ela murchar", "Isolar num saco plástico, longe do calor, e levar a um ponto", "Jogar no lixo do banheiro", "Deixar carregando para ver se volta ao normal"],
            answer: 1,
            exp: "Bateria estufada pode pegar fogo. Não fure nem amasse: isole e leve logo para a COOPERTAN."
        },
        {
            q: "Qual material valioso sai da reciclagem de placas eletrônicas?",
            options: ["Ouro e cobre", "Madeira", "Algodão", "Vidro temperado"],
            answer: 0,
            exp: "Placas de circuito têm ouro, prata, cobre e alumínio que voltam para a indústria."
        },
        {
            q: "Onde vai a lâmpada fluorescente usada?",
            options: ["No lixo reciclável, junto com o vidro", "Numa loja que recebe lâmpadas usadas", "No lixo orgânico", "Quebrada, dentro de uma garrafa PET"],
            answer: 1,
            exp: "Ela tem mercúrio e precisa de coleta própria. Lojas do programa Reciclus recebem lâmpadas usadas."
        },
        {
            q: "Em Tangará da Serra, para onde levar o lixo eletrônico?",
            options: ["Para um terreno baldio", "Para a COOPERTAN, os Ecopontos do SAMAE ou pontos parceiros", "Para o ralo da pia", "Junto com o lixo orgânico"],
            answer: 1,
            exp: "A cooperativa e os pontos oficiais fazem a triagem e a destinação correta."
        }
    ];

    const qProgress = $("#quiz-progress");
    const qTrilha = $("#quiz-trilha");
    const qText = $("#quiz-question");
    const qOptions = $("#quiz-options");
    const qFeedback = $("#quiz-feedback");
    const qAcertos = $("#quiz-acertos");
    const btnNext = $("#btn-next-question");
    const quizContainer = $("#quiz-container");
    const quizResult = $("#quiz-result");

    let rodada = [];
    let atual = 0;
    let respostas = []; // true = acertou

    function embaralhar(lista) {
        const a = [...lista];
        for (let i = a.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [a[i], a[j]] = [a[j], a[i]];
        }
        return a;
    }

    // A resposta certa muda de lugar a cada rodada
    function novaRodada() {
        rodada = PERGUNTAS.map((p) => {
            const ordem = embaralhar(p.options.map((_, i) => i));
            return { ...p, options: ordem.map((i) => p.options[i]), answer: ordem.indexOf(p.answer) };
        });
        atual = 0;
        respostas = [];
    }

    const acertos = () => respostas.filter(Boolean).length;
    const textoAcertos = (n) => `${n} ${n === 1 ? "acerto" : "acertos"}`;

    function desenharTrilha() {
        qTrilha.innerHTML = rodada
            .map((_, i) => `<li class="${i < respostas.length ? (respostas[i] ? "ok" : "erro") : i === atual ? "atual" : ""}"></li>`)
            .join("");
    }

    function loadQuestion() {
        const item = rodada[atual];
        qProgress.textContent = `Pergunta ${atual + 1} de ${rodada.length}`;
        qAcertos.textContent = textoAcertos(acertos());
        desenharTrilha();
        qText.textContent = item.q;
        qOptions.innerHTML = "";
        qFeedback.classList.add("hidden");
        btnNext.classList.add("hidden");

        item.options.forEach((opt, idx) => {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "option-btn";
            btn.innerHTML = `<span class="option-letra">${"ABCD"[idx]}</span><span></span>`;
            btn.lastChild.textContent = opt;
            btn.addEventListener("click", () => selectAnswer(idx, btn));
            qOptions.appendChild(btn);
        });

        MK.animar(qText, { opacity: [0, 1], y: [10, 0] }, { duration: 0.35 });
        MK.pronto.then(() => {
            $$(".option-btn", qOptions).forEach((b, i) =>
                // Limpa o estilo da animação para a classe "apagada" valer depois
                MK.animar(b, { opacity: [0, 1], x: [-14, 0] }, { duration: 0.35, delay: 0.05 + i * 0.05 }).then(() => {
                    b.style.transform = "";
                    b.style.opacity = "";
                })
            );
        });
    }

    function marcarOpcao(btn, classe, nomeIcone) {
        btn.classList.add(classe);
        btn.querySelector(".option-letra").innerHTML = icone(nomeIcone);
    }

    function selectAnswer(idx, btnSelected) {
        const item = rodada[atual];
        const allBtns = $$(".option-btn", qOptions);
        allBtns.forEach((b, i) => {
            b.disabled = true;
            if (i !== idx && i !== item.answer) b.classList.add("apagada");
        });

        const acertou = idx === item.answer;
        respostas.push(acertou);
        const titulo = document.createElement("strong");
        if (acertou) {
            marcarOpcao(btnSelected, "correct", "check");
            titulo.textContent = "Certo. ";
            MK.pulo(btnSelected);
        } else {
            marcarOpcao(btnSelected, "wrong", "x");
            marcarOpcao(allBtns[item.answer], "correct", "check");
            titulo.textContent = "Não foi dessa vez. ";
            MK.tremor(btnSelected);
        }
        qFeedback.className = `feedback ${acertou ? "ok" : "erro"}`;
        qFeedback.replaceChildren(titulo, document.createTextNode(item.exp));

        qAcertos.textContent = textoAcertos(acertos());
        desenharTrilha();
        btnNext.querySelector("span").textContent = atual === rodada.length - 1 ? "Ver resultado" : "Próxima pergunta";
        qFeedback.classList.remove("hidden");
        btnNext.classList.remove("hidden");
        MK.animar(qFeedback, { opacity: [0, 1], y: [8, 0] }, { duration: 0.3 });
        MK.animar(btnNext, { opacity: [0, 1], y: [8, 0] }, { duration: 0.3, delay: 0.08 });
        btnNext.focus({ preventScroll: true });
    }

    function mostrarResultado() {
        const total = rodada.length;
        const score = acertos();
        const taxa = score / total;
        quizContainer.classList.add("hidden");
        quizResult.classList.remove("hidden");

        $("#score-de").textContent = `de ${total}`;
        $("#quiz-score-title").textContent =
            taxa === 1 ? "Gabaritou!" : taxa >= 0.7 ? "Mandou bem!" : taxa >= 0.4 ? "Bom começo." : "Bora aprender mais.";
        $("#quiz-score-text").textContent =
            taxa === 1 ? `Você acertou as ${total} perguntas sobre descarte de lixo eletrônico.` : `Você acertou ${score} de ${total} perguntas sobre descarte de lixo eletrônico.`;

        const erradas = rodada.filter((_, i) => !respostas[i]);
        const revisao = $("#quiz-revisao");
        const lista = $("#quiz-revisao-lista");
        lista.replaceChildren(
            ...erradas.map((p) => {
                const li = document.createElement("li");
                const pergunta = document.createElement("strong");
                const certa = document.createElement("span");
                pergunta.textContent = p.q;
                certa.textContent = `Resposta certa: ${p.options[p.answer]}`;
                li.append(pergunta, certa);
                return li;
            })
        );
        revisao.classList.toggle("hidden", !erradas.length);

        MK.animar(quizResult, { opacity: [0, 1], scale: [0.94, 1], filter: ["blur(10px)", "blur(0px)"] }, { duration: 0.6 }).then(() => {
            quizResult.style.transform = "";
            quizResult.style.filter = "";
        });
        MK.anel($("#score-ring"), taxa * 100);
        MK.contar($("#score-num"), score, { duracao: 1 });
        window.scrollTo({ top: 0, behavior: MK.reduzir ? "auto" : "smooth" });
        atualizarArte();
    }

    // ================= QUIZ: arte de compartilhamento =================
    const ARTE_NOME_KEY = "ecotech_arte_nome";
    const arteNome = $("#arte-nome");
    const arteImg = $("#arte-img");
    let arteBlob = null;
    let arteUrl = null;
    let arteVersao = 0;
    let arteEspera = null;

    try {
        arteNome.value = localStorage.getItem(ARTE_NOME_KEY) || "";
    } catch {
        /* sem armazenamento local */
    }

    const linkApp = () => (location.host + location.pathname).replace(/index\.html$/, "").replace(/\/$/, "");

    async function atualizarArte() {
        if (!window.EcoArte) return null;
        const versao = ++arteVersao;
        arteImg.classList.add("gerando");
        const blob = await window.EcoArte.gerar({
            acertos: acertos(),
            total: rodada.length,
            respostas,
            titulo: $("#quiz-score-title").textContent,
            nome: arteNome.value,
            link: linkApp()
        });
        // Se a pessoa digitou de novo enquanto desenhava, vale só a última
        if (versao !== arteVersao) return arteBlob;
        arteBlob = blob;
        if (arteUrl) URL.revokeObjectURL(arteUrl);
        arteUrl = URL.createObjectURL(blob);
        arteImg.src = arteUrl;
        arteImg.classList.remove("gerando");
        return blob;
    }

    arteNome.addEventListener("input", () => {
        try {
            localStorage.setItem(ARTE_NOME_KEY, arteNome.value.trim());
        } catch {
            /* sem armazenamento local */
        }
        clearTimeout(arteEspera);
        arteEspera = setTimeout(atualizarArte, 250);
    });

    const nomeArquivoArte = () => `ecotech-quiz-${acertos()}-de-${rodada.length}.png`;

    function baixarArte(blob) {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = nomeArquivoArte();
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    }

    $("#btn-baixar-arte").addEventListener("click", async () => {
        const blob = arteBlob || (await atualizarArte());
        if (!blob) return;
        baixarArte(blob);
        MK.toast("Imagem salva no aparelho.");
    });

    btnNext.addEventListener("click", () => {
        atual++;
        if (atual < rodada.length) loadQuestion();
        else mostrarResultado();
    });

    $("#btn-restart-quiz").addEventListener("click", () => {
        novaRodada();
        $("#score-num").dataset.valor = 0;
        $("#score-ring").style.strokeDashoffset = "";
        quizResult.classList.add("hidden");
        quizContainer.classList.remove("hidden");
        loadQuestion();
    });

    $("#btn-share-quiz").addEventListener("click", async () => {
        const texto = `Acertei ${acertos()} de ${rodada.length} no Quiz EcoTech sobre lixo eletrônico em Tangará da Serra.`;
        const url = location.origin + location.pathname + "#quiz";
        const blob = arteBlob || (await atualizarArte());
        const arquivo = blob ? new File([blob], nomeArquivoArte(), { type: "image/png" }) : null;
        try {
            if (arquivo && navigator.canShare && navigator.canShare({ files: [arquivo] })) {
                // Celular: abre o compartilhar com a imagem (WhatsApp, Instagram…)
                await navigator.share({ files: [arquivo], title: "Quiz EcoTech", text: `${texto} ${url}` });
            } else if (blob) {
                // Computador: baixa a imagem e copia o texto com o link
                baixarArte(blob);
                try {
                    await navigator.clipboard.writeText(`${texto} ${url}`);
                    MK.toast("Imagem salva e texto copiado. É só postar.");
                } catch {
                    MK.toast("Imagem salva no aparelho.");
                }
            } else if (navigator.share) {
                await navigator.share({ title: "Quiz EcoTech", text: texto, url });
            } else {
                await navigator.clipboard.writeText(`${texto} ${url}`);
                MK.toast("Texto copiado. É só colar onde quiser.");
            }
        } catch {
            /* a pessoa cancelou */
        }
    });

    $("#quiz-sub").textContent = `${PERGUNTAS.length} perguntas rápidas sobre lixo eletrônico. Leva uns 2 minutos.`;
    novaRodada();
    loadQuestion();

    // ================= REGISTRO DE DESCARTE =================
    const form = $("#discard-form");
    const chips = $("#chips-materiais");
    const inputQtd = $("#qtd");
    const inputBairro = $("#bairro");
    const formErro = $("#form-erro");
    const FILA_KEY = "ecotech_fila";
    const STATS_KEY = "ecotech_stats";

    chips.innerHTML = CFG.MATERIAIS.map(
        (m) => `<label class="chip"><input type="checkbox" name="item" value="${m.id}" /><span class="chip-icon">${icone(m.icone)}</span>${m.nome}</label>`
    ).join("");

    $$("[data-passo]", form).forEach((b) =>
        b.addEventListener("click", () => {
            const v = Math.min(100, Math.max(1, (parseInt(inputQtd.value, 10) || 1) + Number(b.dataset.passo)));
            inputQtd.value = v;
            MK.pulo(inputQtd);
        })
    );

    function lerStats() {
        try {
            return JSON.parse(localStorage.getItem(STATS_KEY)) || { registros: 0, pecas: 0 };
        } catch {
            return { registros: 0, pecas: 0 };
        }
    }

    function renderStats(registros, pecas) {
        ["#hero-registros", "#total-registros"].forEach((s) => {
            $(s).classList.remove("skeleton");
            MK.contar($(s), registros);
        });
        ["#hero-pecas", "#total-pecas"].forEach((s) => {
            $(s).classList.remove("skeleton");
            MK.contar($(s), pecas);
        });
    }

    async function loadStats() {
        const local = lerStats();
        if (local.registros || local.pecas) renderStats(local.registros, local.pecas);
        try {
            const res = await fetch(CFG.API_URL);
            const data = await res.json();
            if (typeof data.registros === "number") {
                const stats = { registros: data.registros, pecas: Number(data.pecas) || 0 };
                localStorage.setItem(STATS_KEY, JSON.stringify(stats));
                renderStats(stats.registros, stats.pecas);
            }
        } catch {
            renderStats(local.registros, local.pecas);
        }
    }

    function lerFila() {
        try {
            return JSON.parse(localStorage.getItem(FILA_KEY)) || [];
        } catch {
            return [];
        }
    }

    function atualizarFilaInfo() {
        const n = lerFila().length;
        const el = $("#fila-info");
        el.classList.toggle("hidden", n === 0);
        el.textContent = n ? `${n} registro(s) aguardando internet para envio.` : "";
    }

    // Envia ao Apps Script. Retorna "ok", "sem-confirmacao" ou lança erro.
    async function enviar(payload) {
        let res;
        try {
            res = await fetch(CFG.API_URL, {
                method: "POST",
                headers: { "Content-Type": "text/plain;charset=utf-8" },
                body: JSON.stringify(payload)
            });
        } catch (err) {
            // Online + falha de leitura = o pedido saiu, mas o servidor antigo não permite ler a resposta
            if (navigator.onLine) return "sem-confirmacao";
            throw err;
        }
        let data = null;
        try {
            data = await res.json();
        } catch {
            /* resposta não-JSON do script antigo */
        }
        if (data && data.ok === false) throw new Error(data.erro || "Registro recusado pelo servidor.");
        if (!res.ok) throw new Error("Servidor indisponível.");
        return "ok";
    }

    async function enviarFila() {
        const fila = lerFila();
        if (!fila.length || !navigator.onLine) return;
        const restantes = [];
        for (const item of fila) {
            try {
                await enviar(item);
            } catch {
                restantes.push(item);
            }
        }
        localStorage.setItem(FILA_KEY, JSON.stringify(restantes));
        atualizarFilaInfo();
        if (restantes.length < fila.length) {
            MK.toast(`${fila.length - restantes.length} registro(s) pendente(s) enviado(s).`);
            loadStats();
        }
    }

    function mostrarErro(msg, campo) {
        formErro.textContent = msg;
        formErro.classList.remove("hidden");
        if (campo) {
            campo.classList.add("invalido");
            MK.tremor(campo);
            campo.focus();
        }
    }

    inputBairro.addEventListener("input", () => inputBairro.classList.remove("invalido"));
    chips.addEventListener("change", () => formErro.classList.add("hidden"));

    form.addEventListener("submit", async (e) => {
        e.preventDefault();
        formErro.classList.add("hidden");
        if ($("#site_confirm").value) return; // robô

        const bairro = inputBairro.value.trim();
        const itens = $$('input[name="item"]:checked', form).map((el) => el.value);
        const qtd = Math.min(100, Math.max(1, parseInt(inputQtd.value, 10) || 1));

        if (bairro.length < 2) return mostrarErro("Informe o bairro.", inputBairro);
        if (!itens.length) {
            MK.tremor(chips);
            return mostrarErro("Escolha pelo menos um material.");
        }

        const payload = { bairro, itens: itens.join(", "), qtd };
        const btn = form.querySelector('button[type="submit"]');
        const rotulo = btn.querySelector("span");
        btn.disabled = true;
        rotulo.textContent = "Enviando…";

        const somarLocal = () => {
            const stats = lerStats();
            stats.registros += 1;
            stats.pecas += qtd;
            localStorage.setItem(STATS_KEY, JSON.stringify(stats));
            renderStats(stats.registros, stats.pecas);
            MK.pulo($(".stats-card"));
        };

        try {
            if (!navigator.onLine) {
                const fila = lerFila();
                fila.push(payload);
                localStorage.setItem(FILA_KEY, JSON.stringify(fila));
                atualizarFilaInfo();
                MK.toast("Sem internet: o registro foi guardado e será enviado quando a conexão voltar.", "aviso", 5500);
            } else {
                await enviar(payload);
                somarLocal();
                MK.toast(`Registro enviado! +${qtd} ${qtd === 1 ? "peça" : "peças"} no impacto do projeto 🌱`);
                setTimeout(loadStats, 2500);
            }
            form.reset();
            inputQtd.value = 1;
        } catch (err) {
            mostrarErro(`Não foi possível enviar: ${err.message} Tente novamente.`);
        } finally {
            btn.disabled = false;
            rotulo.textContent = "Confirmar registro";
        }
    });

    window.addEventListener("online", enviarFila);
    atualizarFilaInfo();
    loadStats().then(enviarFila);

    // Abre a aba do link (#pontos, #quiz…) depois que tudo foi inicializado
    abrirAbaDoLink(false);

    // ================= PWA =================
    if ("serviceWorker" in navigator) {
        navigator.serviceWorker.register("sw.js").catch(() => {});
    }

    let deferredPrompt;
    const btnInstall = $("#btnInstall");

    window.addEventListener("beforeinstallprompt", (e) => {
        e.preventDefault();
        deferredPrompt = e;
        btnInstall.classList.remove("hidden");
    });

    btnInstall.addEventListener("click", async () => {
        if (!deferredPrompt) return;
        deferredPrompt.prompt();
        await deferredPrompt.userChoice;
        deferredPrompt = null;
        btnInstall.classList.add("hidden");
    });
})();
