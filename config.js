// Configuração compartilhada entre o app (index.html) e o painel (painel.html)
window.ECOTECH = {
    // URL do Google Apps Script publicado como App da Web (termina em /exec)
    API_URL: "https://script.google.com/macros/s/AKfycbyVTZ4cJou_Ewlf6inJYzIhCHweU7HN-sXzA4SWSY4LX57hU9tX_LOWfz5EiU9DQX0PxQ/exec",

    // Biblioteca de animação Motion (mesmo time do Framer Motion, versão sem React)
    MOTION_URL: "https://cdn.jsdelivr.net/npm/motion@12.43.0/+esm",

    // Materiais aceitos no registro (o Apps Script valida a mesma lista)
    MATERIAIS: [
        { id: "Cabos/Carregadores", nome: "Cabos e Carregadores", curto: "Cabos", icone: "cable" },
        { id: "Pilhas/Baterias", nome: "Pilhas e Baterias", curto: "Pilhas", icone: "battery-full" },
        { id: "Celular/Tablet", nome: "Celular ou Tablet", curto: "Celular", icone: "smartphone" },
        { id: "Periféricos/Placas", nome: "Mouse, Teclado ou Placas", curto: "Periféricos", icone: "cpu" }
    ],

    // Pontos de coleta. lat/lng só quando a localização é confirmada.
    PONTOS: [
        {
            id: "coopertan",
            nome: "COOPERTAN — Cooperativa de Reciclagem",
            tipo: "Ponto principal",
            destaque: true,
            descricao: "Recebimento, triagem e destinação correta de lixo eletrônico, cabos, placas, computadores e periféricos.",
            lat: -14.6543049, lng: -57.4641271,
            link: "https://maps.app.goo.gl/ckA5drokcVVUzpir9"
        },
        {
            id: "ifmt",
            nome: "IFMT — Campus Tangará da Serra",
            tipo: "Ponto educacional",
            descricao: "Entrega voluntária ligada às campanhas de educação ambiental da rede de ensino.",
            lat: -14.6087616, lng: -57.4877795,
            link: "https://www.google.com/maps/search/?api=1&query=-14.6087616,-57.4877795"
        },
        {
            id: "unemat",
            nome: "UNEMAT — Campus Tangará da Serra",
            tipo: "Ponto educacional",
            descricao: "Ponto parceiro de coleta seletiva vinculado às ações de extensão universitária.",
            lat: -14.6467247, lng: -57.4301028,
            link: "https://www.google.com/maps/search/?api=1&query=-14.6467247,-57.4301028"
        },
        {
            id: "samae",
            nome: "SAMAE / Ecopontos Municipais",
            tipo: "Ponto oficial",
            descricao: "Pequenos volumes de eletroeletrônicos e resíduos domésticos nos setores da cidade (limite de 1 m³ por CPF/dia).",
            link: "https://www.google.com/maps/search/SAMAE+Tangara+da+Serra+MT"
        },
        {
            id: "caixa",
            nome: "Caixa Coletora — Polo / Parceiro Local",
            tipo: "Ponto EcoTech",
            descricao: "Ponto temporário para cabos, pilhas, carregadores e pequenos periféricos.",
            link: "https://www.google.com/maps/search/Centro+Tangara+da+Serra+MT"
        }
    ],

    CENTRO_CIDADE: [-14.6213903, -57.4907268],

    // Verificador "O que você quer descartar?" da aba Guia.
    // status: "sim" (pode levar), "cuidado" (pode, com cuidado) ou "nao" (não vai nos pontos).
    // pontos: ids de PONTOS que recebem o item. busca: palavras extras para a pesquisa.
    ITENS: [
        {
            id: "celular", curto: "Celular", nome: "Celular ou tablet", icone: "smartphone", status: "sim",
            busca: "smartphone telefone aparelho iphone android tablet ipad",
            dica: "Mesmo quebrado. Antes, apague seus dados com o passo a passo mais abaixo.",
            pontos: ["coopertan", "ifmt", "unemat", "caixa"]
        },
        {
            id: "carregador", curto: "Carregador", nome: "Carregador e cabos", icone: "cable", status: "sim",
            busca: "cabo fio usb fonte extensao adaptador tomada",
            dica: "Pode levar tudo junto, enrolado. Não precisa separar por tipo.",
            pontos: ["coopertan", "caixa", "samae"]
        },
        {
            id: "pilha", curto: "Pilhas", nome: "Pilhas", icone: "battery-full", status: "sim",
            busca: "pilha aa aaa palito controle remoto bateria de relogio",
            dica: "Junte num pote fechado até levar. Nunca jogue no lixo comum.",
            pontos: ["coopertan", "caixa"]
        },
        {
            id: "notebook", curto: "Notebook", nome: "Notebook ou computador", icone: "laptop", status: "sim",
            busca: "notebook laptop computador pc desktop gabinete cpu monitor",
            dica: "Formate o disco antes. Monitores e gabinetes grandes vão direto para a COOPERTAN.",
            pontos: ["coopertan", "samae"]
        },
        {
            id: "perifericos", curto: "Teclado e mouse", nome: "Teclado, mouse ou fone", icone: "keyboard", status: "sim",
            busca: "teclado mouse fone headset caixa de som webcam controle joystick",
            dica: "Pode levar com fio e tudo.",
            pontos: ["coopertan", "ifmt", "unemat", "caixa"]
        },
        {
            id: "placas", curto: "HD e roteador", nome: "Roteador, HD ou placas", icone: "hard-drive", status: "sim",
            busca: "roteador modem hd ssd pendrive memoria placa mae placa de video",
            dica: "HDs e pendrives guardam arquivos: apague ou formate antes.",
            pontos: ["coopertan", "ifmt", "unemat"]
        },
        {
            id: "bateria-estufada", curto: "Bateria estufada", nome: "Bateria estufada", icone: "battery-warning", status: "cuidado",
            busca: "bateria inchada estufada celular notebook lítio litio",
            dica: "Não fure, não amasse e não tente tirar do aparelho à força. Guarde num saco plástico, longe do sol e do calor, e leve logo.",
            pontos: ["coopertan"]
        },
        {
            id: "grandes", curto: "TV e eletrodomésticos", nome: "TV ou eletrodoméstico", icone: "tv", status: "cuidado",
            busca: "tv televisao televisão geladeira micro-ondas microondas maquina de lavar ventilador fogao",
            dica: "Itens grandes não cabem em todos os pontos. Ligue para a COOPERTAN antes. Nos ecopontos o limite é 1 m³ por CPF ao dia.",
            pontos: ["coopertan", "samae"]
        },
        {
            id: "lampada", curto: "Lâmpada", nome: "Lâmpada fluorescente", icone: "lightbulb", status: "nao",
            busca: "lampada lâmpada fluorescente tubular led",
            dica: "Ela tem mercúrio e precisa de coleta própria. Devolva numa loja que recebe lâmpadas usadas (programa Reciclus).",
            pontos: []
        },
        {
            id: "comum", curto: "Lixo comum", nome: "Lixo comum ou hospitalar", icone: "trash-2", status: "nao",
            busca: "organico orgânico comida resto remedio remédio seringa agulha entulho",
            dica: "Não é lixo eletrônico. Resto de comida vai na coleta comum; remédios e seringas, em farmácias e postos de saúde.",
            pontos: []
        }
    ]
};
