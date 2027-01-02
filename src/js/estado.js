// O que está aberto agora: conta, filtros e contas feitas uma vez por filtro. Só este arquivo cria estado compartilhado.

let CONTA = { tag: '', nome: 'Você' };
let contasIndice = [];
let filtroModo = '';
let filtroDeck = '';
let todas = [];
let atuais = [];
let nomesDecks = {};
let filtroPeriodo = '';
let filtroResultado = '';
let visaoCartas = 'deck';
let limiteLista = 30;
let visaoJogo = 'decks';
let carregou = false;

// carreira do jogador, como o servidor mandou
let perfil = null;

let bandeiraCaiu = 0;
let furosNaColeta = 0;

// quem já apareceu mais de uma vez
let rivais = [];

let contasServidor = null;

// os fatores testados neste filtro, usados pelo Resumo e por Meu jogo
let memoAnalises = null;

// todas as cartas do rival neste filtro, com a mesma comparação justa das desculpas
let memoCartas = null;
