'use strict';
/* POST /api/stripe/checkout
   Cria uma Checkout Session na Stripe para um pedido já aberto no site.
   O valor vem do banco (RPC portal_gateway), nunca do navegador. */

const L = require('../_lib');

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
    if ((plano.provedor || gateway.provedor) !== 'stripe') {
      return L.json(res, 409, { erro: 'O provedor ativo não é a Stripe.', codigo: 'provedor' });
    }

    const chaves = L.credenciais(Object.assign({}, gateway, { provedor: 'stripe' }));
    if (!chaves.secret) {
      return L.json(res, 503, {
        erro: 'A chave secreta da Stripe ainda não foi configurada.',
        codigo: 'sem_chave_stripe',
      });
    }

    const valor = Number(plano.preco);
    if (!isFinite(valor) || valor <= 0) {
      return L.json(res, 503, { erro: 'Preço do plano inválido.', codigo: 'preco' });
    }

    const origem = L.originDaRequisicao(req);
    const planoNome = String(plano.nome_plano || 'Vitalício');
    const base = [
      ['mode', 'payment'],
      ['locale', 'pt-BR'],
      ['client_reference_id', referencia],
      ['success_url', origem + '/checkout?pago=1&ref=' + encodeURIComponent(referencia)],
      ['cancel_url', origem + '/checkout?cancelado=1&ref=' + encodeURIComponent(referencia)],
      ['line_items[0][quantity]', 1],
      ['line_items[0][price_data][currency]', 'brl'],
      ['line_items[0][price_data][unit_amount]', Math.round(valor * 100)],
      ['line_items[0][price_data][product_data][name]', 'AI Edu — Plano ' + planoNome],
      ['line_items[0][price_data][product_data][description]', 'Acesso completo à plataforma AI Edu.'],
      ['metadata[referencia]', referencia],
      ['metadata[origem]', 'aiedu'],
      ['payment_intent_data[description]', 'AI Edu — Plano ' + planoNome + ' (' + referencia + ')'],
      ['payment_intent_data[metadata][referencia]', referencia],
    ];
    if (email) base.push(['customer_email', email]);

    let sessao;
    try {
      sessao = await L.stripe('POST', '/v1/checkout/sessions',
        base.concat([['payment_method_types[0]', 'card'], ['payment_method_types[1]', 'pix']]),
        chaves.secret);
    } catch (e) {
      // Conta sem PIX habilitado: segue só com cartão em vez de derrubar a venda.
      const soPix = /pix/i.test(e.message || '');
      if (!soPix) throw e;
      sessao = await L.stripe('POST', '/v1/checkout/sessions',
        base.concat([['payment_method_types[0]', 'card']]),
        chaves.secret);
    }

    return L.json(res, 200, {
      url: sessao.url,
      id: sessao.id,
      valor,
      modo: L.modoDaChave(chaves.secret),
    });
  } catch (e) {
    return L.responderErro(res, e);
  }
};

module.exports.config = { api: { bodyParser: false } };
