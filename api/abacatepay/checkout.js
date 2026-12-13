'use strict';
/* POST /api/abacatepay/checkout
   Prepara o produto na AbacatePay (se ainda não existir) e cria um checkout.
   O valor vem do banco (RPC portal_gateway), nunca do navegador. */

const L = require('../_lib');

function externalDoPlano(valor) {
  return 'aiedu-plano-' + Math.round(valor * 100);
}

async function garantirProduto(chave, valor, nomePlano) {
  const externalId = externalDoPlano(valor);
  const buscar = async function () {
    try {
      const r = await L.abacate('GET', '/products/get?externalId=' + encodeURIComponent(externalId), null, chave);
      return (r && r.data && r.data.id) ? r.data : null;
    } catch (e) {
      return null;
    }
  };

  const existente = await buscar();
  if (existente) return existente;

  try {
    const novo = await L.abacate('POST', '/products/create', {
      externalId: externalId,
      name: 'AI Edu — Plano ' + nomePlano,
      price: Math.round(valor * 100),
      currency: 'BRL',
    }, chave);
    if (novo && novo.data && novo.data.id) return novo.data;
  } catch (e) {
    // Corrida: outro pedido criou o produto entre a busca e a criação.
    const depois = await buscar();
    if (depois) return depois;
    throw e;
  }

  throw new L.ErroApi('Não foi possível preparar o produto na AbacatePay.', 502, 'produto');
}

module.exports = async function handler(req, res) {
  try {
    if (req.method === 'OPTIONS') { res.statusCode = 204; return res.end(); }
    if (req.method !== 'POST') return L.json(res, 405, { erro: 'Método não permitido.', codigo: 'metodo' });

    let corpo;
    try { corpo = await L.lerJson(req); } catch (e) { return L.json(res, 400, { erro: 'JSON inválido.', codigo: 'json_invalido' }); }

    const referencia = String(corpo.referencia || '').trim().toUpperCase();
    const email = String(corpo.email || '').trim().slice(0, 160);
    if (!/^[A-Z0-9]{6,12}$/.test(referencia)) {
      return L.json(res, 400, { erro: 'Código de pedido inválido.', codigo: 'referencia' });
    }
    if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      return L.json(res, 400, { erro: 'E-mail inválido.', codigo: 'email' });
    }

    const gateway = await L.lerGateway();
    const plano = await L.lerPlano();

    if ((plano.modo || gateway.modo) === 'externo') {
      return L.json(res, 409, { erro: 'O checkout externo está ativo.', codigo: 'modo_externo' });
    }
    if (plano.vendas_abertas === false) {
      return L.json(res, 409, { erro: 'As vendas estão pausadas neste momento.', codigo: 'vendas_fechadas' });
    }
    if ((plano.provedor || gateway.provedor) !== 'abacatepay') {
      return L.json(res, 409, { erro: 'O provedor ativo não é a AbacatePay.', codigo: 'provedor' });
    }

    const chaves = L.credenciaisAbacate(Object.assign({}, gateway, { provedor: 'abacatepay' }));
    if (!chaves.chave) {
      return L.json(res, 503, {
        erro: 'A chave de API da AbacatePay ainda não foi configurada.',
        codigo: 'sem_chave_abacatepay',
      });
    }

    const valor = Number(plano.preco);
    if (!isFinite(valor) || valor <= 0) {
      return L.json(res, 503, { erro: 'Preço do plano inválido.', codigo: 'preco' });
    }

    const planoNome = String(plano.nome_plano || 'Vitalício');
    const produto = await garantirProduto(chaves.chave, valor, planoNome);
    const origem = L.originDaRequisicao(req);

    const pedido = {
      items: [{ id: produto.id, quantity: 1 }],
      methods: ['PIX', 'CARD', 'BOLETO'],
      externalId: referencia,
      completionUrl: origem + '/checkout?pago=1&ref=' + encodeURIComponent(referencia),
      returnUrl: origem + '/checkout?cancelado=1&ref=' + encodeURIComponent(referencia),
      metadata: { referencia: referencia, plataforma: 'aiedu' },
    };

    let sessao;
    try {
      sessao = await L.abacate('POST', '/checkouts/create', pedido, chaves.chave);
    } catch (e) {
      // Conta sem boleto habilitado: segue com PIX e cartão.
      if (!/boleto|method/i.test(e.message || '')) throw e;
      pedido.methods = ['PIX', 'CARD'];
      sessao = await L.abacate('POST', '/checkouts/create', pedido, chaves.chave);
    }

    const dados = (sessao && sessao.data) || {};
    if (!dados.url) throw new L.ErroApi('A AbacatePay não devolveu o link do checkout.', 502, 'sem_url');

    return L.json(res, 200, { url: dados.url, id: dados.id, valor, produto: produto.id });
  } catch (e) {
    return L.responderErro(res, e);
  }
};

module.exports.config = { api: { bodyParser: false } };
