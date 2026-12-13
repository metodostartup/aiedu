'use strict';
/* POST /api/stripe/webhook
   Recebe os eventos da Stripe, confere a assinatura e libera o pedido.
   Idempotente: o mesmo evento nunca libera o pedido duas vezes. */

const L = require('../_lib');

const PAGO = 'pago';
const CANCELADO = 'cancelado';

async function marcarPedido(referencia, status, dados) {
  const patch = Object.assign({ status, provedor: 'stripe' }, dados);
  const r = await L.sbPatch('pedidos?referencia=eq.' + encodeURIComponent(referencia) + '&status=eq.pendente', patch, L.SERVICE_KEY);
  return r;
}

function referenciaDaSessao(sessao) {
  const ref = sessao.client_reference_id || (sessao.metadata && sessao.metadata.referencia) || '';
  return String(ref).trim().toUpperCase();
}

module.exports = async function handler(req, res) {
  try {
    if (req.method !== 'POST') return L.json(res, 405, { erro: 'Método não permitido.', codigo: 'metodo' });

    const bruto = await L.lerCorpoBruto(req, 512 * 1024);
    if (!bruto) return L.json(res, 400, { erro: 'Corpo vazio.', codigo: 'corpo_vazio' });

    const gateway = await L.lerGateway();
    const chaves = L.credenciais(gateway);
    if (!chaves.webhook) {
      return L.json(res, 503, {
        erro: 'Webhook da Stripe sem segredo de assinatura configurado.',
        codigo: 'sem_webhook_secret',
      });
    }

    L.verificarAssinatura(bruto, req.headers['stripe-signature'], chaves.webhook);

    let evento;
    try { evento = JSON.parse(bruto); } catch (e) {
      return L.json(res, 400, { erro: 'Evento ilegível.', codigo: 'json_invalido' });
    }

    if (!L.hasService) {
      return L.json(res, 503, {
        erro: 'Falta SUPABASE_SERVICE_ROLE_KEY nas variáveis da Vercel para liberar pedidos.',
        codigo: 'sem_service_role',
      });
    }

    const tipo = String(evento.type || '');
    const sessao = (evento.data && evento.data.object) || {};
    const referencia = referenciaDaSessao(sessao);

    // Registro do evento: se já existia, nada a fazer (idempotência).
    const registro = await L.sbPost(
      'stripe_eventos?on_conflict=id',
      { id: String(evento.id || ''), tipo, pedido: referencia || null },
      L.SERVICE_KEY,
      'resolution=ignore-duplicates,return=representation'
    );
    if (registro.ok && Array.isArray(registro.dados) && registro.dados.length === 0) {
      return L.json(res, 200, { recebido: true, repetido: true });
    }

    let acao = 'ignorado';
    if (referencia && tipo === 'checkout.session.completed') {
      if (sessao.payment_status === 'paid') {
        await marcarPedido(referencia, PAGO, {
          pago_em: new Date().toISOString(),
          observacao: 'Stripe · ' + String(sessao.id || '') + ' · cartão confirmado',
        });
        acao = 'pago';
      } else {
        // PIX confirma depois, por outro evento: o pedido segue pendente.
        await marcarPedido(referencia, 'pendente', {
          observacao: 'Stripe · ' + String(sessao.id || '') + ' · aguardando confirmação do PIX',
        });
        acao = 'aguardando';
      }
    } else if (referencia && tipo === 'checkout.session.async_payment_succeeded') {
      await marcarPedido(referencia, PAGO, {
        pago_em: new Date().toISOString(),
        observacao: 'Stripe · ' + String(sessao.id || '') + ' · PIX confirmado',
      });
      acao = 'pago';
    } else if (referencia && tipo === 'checkout.session.async_payment_failed') {
      await marcarPedido(referencia, CANCELADO, {
        observacao: 'Stripe · ' + String(sessao.id || '') + ' · PIX não pago',
      });
      acao = 'cancelado';
    } else if (referencia && tipo === 'checkout.session.expired') {
      await marcarPedido(referencia, CANCELADO, {
        observacao: 'Stripe · ' + String(sessao.id || '') + ' · sessão expirada',
      });
      acao = 'cancelado';
    }

    return L.json(res, 200, { recebido: true, acao, referencia: referencia || null });
  } catch (e) {
    return L.responderErro(res, e);
  }
};

module.exports.config = { api: { bodyParser: false } };
