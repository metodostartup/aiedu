'use strict';
/* POST /api/abacatepay/webhook?webhookSecret=…
   Confere o secret da URL e libera o pedido quando o checkout é pago. */

const crypto = require('crypto');
const L = require('../_lib');

function igual(a, b) {
  const ba = Buffer.from(String(a || ''));
  const bb = Buffer.from(String(b || ''));
  if (ba.length !== bb.length || ba.length === 0) return false;
  return crypto.timingSafeEqual(ba, bb);
}

function secretDaUrl(url) {
  try {
    return new URL(url || '', 'https://aiedu.com.br').searchParams.get('webhookSecret') || '';
  } catch (e) {
    return '';
  }
}

module.exports = async function handler(req, res) {
  try {
    if (req.method !== 'POST') return L.json(res, 405, { erro: 'Método não permitido.', codigo: 'metodo' });

    const gateway = await L.lerGateway();
    const chaves = L.credenciaisAbacate(gateway);
    if (!chaves.webhook) {
      return L.json(res, 503, { erro: 'Webhook da AbacatePay sem secret configurado.', codigo: 'sem_webhook_secret' });
    }
    if (!igual(secretDaUrl(req.url), chaves.webhook)) {
      return L.json(res, 401, { erro: 'Secret do webhook inválido.', codigo: 'secret_invalido' });
    }

    const bruto = await L.lerCorpoBruto(req, 512 * 1024);
    let evento;
    try { evento = JSON.parse(bruto || '{}'); } catch (e) {
      return L.json(res, 400, { erro: 'Evento ilegível.', codigo: 'json_invalido' });
    }

    const tipo = String(evento.event || '');
    const checkout = (evento.data && evento.data.checkout) || {};
    const referencia = String(checkout.externalId || '').trim().toUpperCase();

    if (tipo !== 'checkout.completed' || !referencia) {
      return L.json(res, 200, { recebido: true, acao: 'ignorado', evento: tipo || null });
    }
    if (String(checkout.status || '').toUpperCase() !== 'PAID') {
      return L.json(res, 200, { recebido: true, acao: 'aguardando', referencia });
    }
    if (!L.hasService) {
      return L.json(res, 503, {
        erro: 'Falta SUPABASE_SERVICE_ROLE_KEY nas variáveis da Vercel para liberar pedidos.',
        codigo: 'sem_service_role',
      });
    }

    const metodo = Array.isArray(checkout.methods) ? checkout.methods.join('/') : '';
    const r = await L.marcarPedido(referencia, 'pago', {
      pago_em: new Date().toISOString(),
      observacao: 'AbacatePay · ' + String(checkout.id || '') + ' · ' + (metodo || 'pagamento') + ' confirmado',
    }, 'abacatepay');

    if (!r.ok) {
      return L.json(res, 500, { erro: 'Não foi possível atualizar o pedido.', codigo: 'db', detalhe: r.texto });
    }

    return L.json(res, 200, { recebido: true, acao: 'pago', referencia });
  } catch (e) {
    return L.responderErro(res, e);
  }
};

module.exports.config = { api: { bodyParser: false } };
