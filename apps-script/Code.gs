/**
 * EcoTech TGA — Google Apps Script (backend da planilha)
 *
 * O que muda em relação à versão antiga:
 *  - GET público devolve só os TOTAIS (registros e peças), nunca a lista.
 *  - A lista completa só sai com a chave do painel, conferida AQUI no servidor.
 *  - A chave fica nas Propriedades do script (não aparece no código nem no site).
 *  - Bloqueio de força bruta no servidor (CacheService).
 *  - POST valida os campos antes de gravar e responde JSON de verdade.
 *
 * Como publicar: veja o README (seção "Backend / Apps Script").
 */

// Deixe vazio se o script estiver vinculado à planilha (Extensões > Apps Script).
// Se for um script separado, cole aqui o ID da planilha (o trecho entre /d/ e /edit na URL).
const SPREADSHEET_ID = "";
// Nome da aba com os registros. Vazio = primeira aba.
const NOME_ABA = "";

const MATERIAIS_VALIDOS = ["Cabos/Carregadores", "Pilhas/Baterias", "Celular/Tablet", "Periféricos/Placas"];
const MAX_FALHAS = 10; // tentativas erradas de chave...
const JANELA_FALHAS_S = 600; // ...em 10 minutos bloqueiam o painel por 10 minutos

function getAba_() {
  const planilha = SPREADSHEET_ID ? SpreadsheetApp.openById(SPREADSHEET_ID) : SpreadsheetApp.getActiveSpreadsheet();
  return NOME_ABA ? planilha.getSheetByName(NOME_ABA) : planilha.getSheets()[0];
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// Linhas: [data, bairro, itens, qtd]. Ignora a linha de cabeçalho, se houver.
function lerLinhas_() {
  const aba = getAba_();
  const ultima = aba.getLastRow();
  if (ultima < 1) return [];
  const valores = aba.getRange(1, 1, ultima, 4).getValues();
  return valores.filter(function (l) {
    return l[0] !== "" && !(typeof l[0] === "string" && /data/i.test(l[0]));
  });
}

function resumo_(linhas) {
  let pecas = 0;
  linhas.forEach(function (l) { pecas += Number(l[3]) || 0; });
  return { registros: linhas.length, pecas: pecas };
}

function compararSeguro_(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

// Evita que um texto vire fórmula na planilha (=, +, -, @ no começo)
function textoSeguro_(v, max) {
  const t = String(v == null ? "" : v).replace(/[\r\n\t]+/g, " ").trim().slice(0, max);
  return /^[=+\-@]/.test(t) ? "'" + t : t;
}

// ---------- Auditoria de acessos ao painel ----------
// Aba "Auditoria": Data | Pessoa | Resultado | IP | Dispositivo | Região aproximada | Navegador
// Observação: o Apps Script não enxerga o IP de quem acessa; IP e região são
// informados pelo navegador (consulta ao ipwho.is). Servem para auditoria, não como prova.
const ABA_AUDITORIA = "Auditoria";

function abaAuditoria_() {
  const planilha = SPREADSHEET_ID ? SpreadsheetApp.openById(SPREADSHEET_ID) : SpreadsheetApp.getActiveSpreadsheet();
  let aba = planilha.getSheetByName(ABA_AUDITORIA);
  if (!aba) {
    aba = planilha.insertSheet(ABA_AUDITORIA, planilha.getNumSheets());
    aba.appendRow(["Data", "Pessoa", "Resultado", "IP", "Dispositivo", "Região aproximada", "Navegador"]);
    aba.setFrozenRows(1);
  }
  return aba;
}

function auditar_(p, resultado) {
  try {
    abaAuditoria_().appendRow([
      new Date(),
      textoSeguro_(p.nome, 60) || "(sem nome)",
      resultado,
      textoSeguro_(p.ip, 45) || "indisponível",
      textoSeguro_(p.disp, 80),
      textoSeguro_(p.regiao, 120) || "indisponível",
      textoSeguro_(p.ua, 300)
    ]);
  } catch (e) {
    // auditoria nunca derruba o login
  }
}

function ultimosAcessos_(qtd) {
  const aba = abaAuditoria_();
  const ultima = aba.getLastRow();
  if (ultima < 2) return [];
  const ini = Math.max(2, ultima - qtd + 1);
  return aba
    .getRange(ini, 1, ultima - ini + 1, 6)
    .getValues()
    .map(function (l) {
      return {
        data: l[0] instanceof Date ? l[0].toISOString() : String(l[0]),
        nome: String(l[1]),
        resultado: String(l[2]),
        ip: String(l[3]),
        dispositivo: String(l[4]),
        regiao: String(l[5])
      };
    })
    .reverse();
}

function painel_(p) {
  const chave = p.chave;
  const cache = CacheService.getScriptCache();
  const falhas = Number(cache.get("falhas_painel") || 0);
  if (falhas >= MAX_FALHAS) {
    if (p.registrar) auditar_(p, "bloqueado");
    return json_({ erro: "bloqueado", espera: JANELA_FALHAS_S });
  }

  const correta = PropertiesService.getScriptProperties().getProperty("PAINEL_CHAVE");
  if (!correta) return json_({ erro: "chave_nao_configurada" });

  if (!chave || !compararSeguro_(String(chave), correta)) {
    cache.put("falhas_painel", String(falhas + 1), JANELA_FALHAS_S);
    auditar_(p, "negado");
    Utilities.sleep(700); // freia tentativas automáticas
    return json_({ erro: "nao_autorizado" });
  }

  if (p.registrar) auditar_(p, "permitido");

  const linhas = lerLinhas_();
  const lista = linhas
    .map(function (l) {
      const data = l[0] instanceof Date ? l[0].toISOString() : String(l[0]);
      return { data: data, bairro: String(l[1]), itens: String(l[2]), qtd: Number(l[3]) || 0 };
    })
    .reverse(); // mais recentes primeiro

  const r = resumo_(linhas);
  return json_({ auth: true, registros: r.registros, pecas: r.pecas, lista: lista, acessos: ultimosAcessos_(50) });
}

function doGet(e) {
  const p = (e && e.parameter) || {};
  if (p.acao === "painel") return painel_(p);
  return json_(resumo_(lerLinhas_()));
}

function doPost(e) {
  let dados;
  try {
    dados = JSON.parse(e.postData.contents);
  } catch (err) {
    return json_({ ok: false, erro: "Formato inválido." });
  }

  const bairro = textoSeguro_(dados.bairro, 80);
  const itens = String(dados.itens || "")
    .split(",")
    .map(function (s) { return s.trim(); })
    .filter(function (s) { return MATERIAIS_VALIDOS.indexOf(s) !== -1; });
  const qtd = Math.round(Number(dados.qtd));

  if (bairro.length < 2) return json_({ ok: false, erro: "Bairro inválido." });
  if (!itens.length) return json_({ ok: false, erro: "Escolha pelo menos um material." });
  if (!(qtd >= 1 && qtd <= 100)) return json_({ ok: false, erro: "Quantidade deve ser de 1 a 100." });

  const trava = LockService.getScriptLock();
  trava.waitLock(10000);
  try {
    getAba_().appendRow([new Date(), bairro, itens.join(", "), qtd]);
  } finally {
    trava.releaseLock();
  }
  return json_({ ok: true });
}
