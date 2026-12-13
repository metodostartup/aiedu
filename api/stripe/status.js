'use strict';
/* GET /api/stripe/status
   Diagnóstico do gateway para o painel /admin#gateway (só administradores).
   Diz se as chaves existem, se a conta Stripe responde e se o webhook está registado. */

const L = require('../_lib');

module.exports = async function handler(req, res) {
  try {
    if (req.method !== 'GET') return L.json(res, 405, { erro: 'Método não permitido.', codigo: 'metodo' });

    if (!(await L.ehAdmin(req.headers.authorization))) {
      return L.json(res, 401, { erro: 'Faça login como administrador.', codigo: 'nao_admin' });
    }

    const gateway = await L.lerGateway();
    const chaves = L.credenciais(gateway);
    const provedor = String(gateway.provedor || '');
    const webhookUrl = L.originDaRequisicao(req) + '/api/stripe/webhook';

    const resultado = {
      provedor,
      modo: gateway.modo || null,
      chaves: {
        secreta: !!chaves.secret,
        publica: !!chaves.publica,
        webhook: !!chaves.webhook,
        origem: chaves.origem,
        modoChave: L.modoDaChave(chaves.secret),
        publicaMascarada: L.mascarar(chaves.publica),
      },
      servidor: {
        service_role: L.hasService,
        leitura_do_painel: Object.keys(gateway).length > 0,
      },
      webhook_url: webhookUrl,
      webhook_registado: null,
      conta: null,
      erro: null,
    };

    if (!chaves.secret) {
      resultado.erro = 'Nenhuma chave secreta da Stripe encontrada (painel ou variáveis da Vercel).';
      return L.json(res, 200, resultado);
    }

    try {
      const conta = await L.stripe('GET', '/v1/account', [], chaves.secret);
      resultado.conta = {
        id: conta.id,
        pais: conta.country,
        email: conta.email || null,
        recebimentos_ativos: conta.charges_enabled === true,
        detalhes_completos: conta.details_submitted === true,
        pix: !!(conta.capabilities && conta.capabilities.pix_payments === 'active'),
        cartao: !!(conta.capabilities && conta.capabilities.card_payments === 'active'),
        nome: (conta.business_profile && conta.business_profile.name) || conta.settings && conta.settings.dashboard && conta.settings.dashboard.display_name || null,
      };
    } catch (e) {
      resultado.erro = e.message;
      return L.json(res, 200, resultado);
    }

    try {
      const lista = await L.stripe('GET', '/v1/webhook_endpoints?limit=100', [], chaves.secret);
      const alvo = (lista.data || []).filter(function (w) { return w.url === webhookUrl && w.status !== 'disabled'; });
      resultado.webhook_registado = alvo.length > 0;
    } catch (e) {
      resultado.webhook_registado = null;
    }

    return L.json(res, 200, resultado);
  } catch (e) {
    return L.responderErro(res, e);
  }
};
