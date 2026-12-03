# 🌱 EcoTech TGA — Gestão Consciente de Lixo Eletrônico

Aplicação Web Progressiva (**PWA**) desenvolvida como projeto de extensão universitária do curso de **Análise e Desenvolvimento de Sistemas**, com foco na educação ambiental e no mapeamento de pontos de coleta de resíduos eletroeletrônicos em **Tangará da Serra - MT**.

---

## 🔗 Links do Projeto

- **Aplicativo Web (PWA):** [wilbergabrielexe.github.io/Projeto-Ecotech](https://wilbergabrielexe.github.io/Projeto-Ecotech/)
- **Cartaz Digital com QR Code (Impressão A4):** [wilbergabrielexe.github.io/Projeto-Ecotech/cartaz.html](https://wilbergabrielexe.github.io/Projeto-Ecotech/cartaz.html)
- **Painel de Monitoramento (Acesso Restrito):** [wilbergabrielexe.github.io/Projeto-Ecotech/painel.html](https://wilbergabrielexe.github.io/Projeto-Ecotech/painel.html)

---

## 🚀 Funcionalidades Principais

1. **Guia de Triagem e Informativos:** Orientação visual sobre o que pode ou não ser descartado, impacto ambiental de metais pesados e links para portais oficiais (ONU Global E-waste Monitor, ABREE, Green Eletron e gestão municipal).
2. **Pontos de Coleta em Tangará da Serra:** Integração direta com rotas no Google Maps destacando a **COOPERTAN** (ponto principal), os **Ecopontos do SAMAE** e instituições de ensino parceiras (**IFMT / UNEMAT**).
3. **Quiz Educativo Interativo:** Questionário rápido de 5 perguntas com feedback explicativo imediato para fixação do conteúdo junto a estudantes e moradores.
4. **Registro Comunitário de Descartes:** Formulário integrado via API ao **Google Sheets** para contabilizar bairros participantes, categorias de materiais e volume de peças destinadas corretamente.
5. **Segurança, LGPD e Transparência:** Aba dedicada às boas práticas de sanitização de dados pessoais antes do descarte (remoção de chips, contas e restauração de fábrica) e segurança no manuseio de baterias.
6. **Painel Administrativo e Cartaz A4:** Dashboard com indicadores em tempo real, gráficos por bairro/categoria, exportação em PDF e gerador de cartaz com QR Code para divulgação em escolas e espaços públicos.

---

## 🛠️ Stack Tecnológica

- **Frontend:** HTML5, CSS3 (vidro/glassmorphism, temas verde e claro) e JavaScript puro (ES6+)
- **Animações:** [Motion](https://motion.dev) (mesmo time do Framer Motion, versão sem React), via CDN, com versão em CSS quando estiver offline
- **Mapa:** [Leaflet](https://leafletjs.com) + OpenStreetMap
- **Ícones:** [Lucide](https://lucide.dev), embutidos nas páginas (funcionam offline e abrindo o arquivo direto)
- **PWA & Offline:** Web App Manifest (`manifest.json`) e Service Worker (`sw.js`, rede primeiro + cache offline)
- **Backend & Persistência:** Google Sheets + Google Apps Script (`apps-script/Code.gs`)
- **Hospedagem:** GitHub Pages

### Arquivos

| Arquivo | Para que serve |
|---|---|
| `config.js` | URL da API, materiais e pontos de coleta (com coordenadas) |
| `base.css` / `motion-kit.js` | Visual e animações compartilhados entre app e painel |
| `index.html` / `style.css` / `app.js` | App público |
| `painel.html` / `painel.css` / `painel.js` | Painel administrativo |
| `apps-script/Code.gs` | Código do Google Apps Script |

---

## 🔐 Backend / Apps Script (publicar a versão segura)

A versão antiga do script entregava a lista completa de registros para qualquer pessoa que abrisse a URL, e a senha do painel ficava no próprio código do site. A versão nova confere a chave no servidor.

1. Abra a planilha → **Extensões → Apps Script**.
2. Substitua o código pelo conteúdo de `apps-script/Code.gs` (se o script não estiver vinculado à planilha, preencha `SPREADSHEET_ID`).
3. **Configurações do projeto (⚙️) → Propriedades do script → Adicionar**: nome `PAINEL_CHAVE`, valor = a chave que a equipe vai usar no painel. Nunca coloque a chave no código.
4. **Implantar → Gerenciar implantações → editar (✏️) → Versão: Nova versão → Implantar.** Editar a implantação existente mantém a mesma URL `/exec`; se criar uma nova, atualize `API_URL` em `config.js`.
5. Teste: abrir a URL `/exec` no navegador deve mostrar só `{"registros":…,"pecas":…}`, sem a lista.

Enquanto o script antigo estiver publicado, o painel mostra um aviso amarelo.

---

## 👨‍💻 Autor

Desenvolvido por **Wilber Gabriel** — Acadêmico de Análise e Desenvolvimento de Sistemas (Tangará da Serra - MT, 2026).

---

## 🕵️ Auditoria de acessos ao painel

Cada tentativa de login (permitida, negada ou bloqueada) vira uma linha na aba **Auditoria** da planilha (criada sozinha pelo script):

| Data | Pessoa | Resultado | IP | Dispositivo | Região aproximada | Navegador |
|---|---|---|---|---|---|---|

- **Pessoa:** nome digitado no login.
- **IP e região:** o Apps Script não enxerga o IP de quem acessa, então o navegador consulta o serviço público [ipwho.is](https://ipwho.is) (reserva: ipify) e envia junto. A região é aproximada (cidade/estado do provedor) e o dado é informado pelo navegador: serve para auditoria, não como prova.
- **Dispositivo:** PC, celular ou tablet, com sistema e navegador.
- O painel mostra as últimas 50 tentativas na seção **Auditoria**. A tela de login avisa que o acesso é registrado (LGPD: transparência).

## 🎨 Temas

Botão de tema no topo do app e do painel: **Verde** (padrão) e **Claro**. A escolha fica salva no aparelho (`tema.js`).
