'use strict';
/* GET /api/abacatepay/status
   Diagnóstico do checkout AbacatePay para o painel (só administradores). */

const L = require('../_lib');

module.exports = async function handler(req, res) {
  try {
    if (req.method !== 'GET') return L.json(res, 405, { erro: 'Método não permitido.', codigo: 'metodo' });
    if (!(await L.ehAdmin(req.headers.authorization))) {
      return L.json(res, 401, { erro: 'Faça login como administrador.', codigo: 'nao_admin' });
    }

    const gateway = await L.lerGateway();
    const chaves = L.credenciaisAbacate(gateway);
    const base = L.originDaRequisicao(req) + '/api/abacatepay/webhook';

    const out = {
      provedor: gateway.provedor || null,
      modo: gateway.modo || null,
      chaves: {
        api: !!chaves.chave,
        webhook: !!chaves.webhook,
        origem: chaves.origem,
      },
      servidor: { service_role: L.hasService, leitura_do_painel: Object.keys(gateway).length > 0 },
      webhook_url: base,
      webhook_registado: null,
      produto: null,
      erro: null,
    };

    if (!chaves.chave) {
      out.erro = 'Nenhuma chave de API da AbacatePay encontrada (painel ou variáveis da Vercel).';
      return L.json(res, 200, out);
    }

    try {
      const plano = await L.lerPlano();
      const externalId = 'aiedu-plano-' + Math.round(Number(plano.preco || 0) * 100);
      const r = await L.abacate('GET', '/products/get?externalId=' + encodeURIComponent(externalId), null, chaves.chave);
      const p = (r && r.data) || null;
      out.produto = p ? { id: p.id, nome: p.name || null, preco: p.price || null } : null;
    } catch (e) {
      out.erro = e.message;
    }

    try {
      const lista = await L.abacate('GET', '/webhooks/list', null, chaves.chave);
      const itens = Array.isArray(lista && lista.data) ? lista.data : [];
      out.webhook_registado = itens.some(function (w) {
        return typeof w.url === 'string' && w.url.split('?')[0] === base;
      });
    } catch (e) {
      out.webhook_registado = null;
      if (!out.erro) out.erro = e.message;
    }

    return L.json(res, 200, out);
  } catch (e) {
    return L.responderErro(res, e);
  }
};
