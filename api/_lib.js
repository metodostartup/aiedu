'use strict';
/* AI Edu — helpers compartilhados das funções serverless da Stripe.
   Sem dependências: usa fetch global (Node 20+) e o crypto do Node. */

const crypto = require('crypto');

const SUPABASE_URL = (process.env.SUPABASE_URL || 'https://tsqqqebuohgvrluhueka.supabase.co').replace(/\/+$/, '');

// Chave pública do projeto (a mesma de assets/config.js). Nunca serve para escrever dados privilegiados.
const ANON_KEY = process.env.SUPABASE_ANON_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRzcXFxZWJ1b2hndnJsdWh1ZWthIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU3MTQ2MDQsImV4cCI6MjExMTI5MDYwNH0.KpXV8H4-_Oh30MSRhifJoxc2pOwkx2k_hyjsK-l38Ko';

const SERVICE_KEY = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
const hasService = SERVICE_KEY.length > 0;

function json(res, status, corpo) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(corpo));
}

function sbHeaders(chave) {
  return { apikey: chave, Authorization: 'Bearer ' + chave, 'Content-Type': 'application/json' };
}

async function sbGet(caminho, chave) {
  const r = await fetch(SUPABASE_URL + '/rest/v1/' + caminho, { headers: sbHeaders(chave) });
  const texto = await r.text();
  let dados = null;
  try { dados = texto ? JSON.parse(texto) : null; } catch (e) { /* resposta não-JSON */ }
  return { ok: r.ok, status: r.status, dados, texto };
}

async function sbPost(caminho, corpo, chave, prefer) {
  const r = await fetch(SUPABASE_URL + '/rest/v1/' + caminho, {
    method: 'POST',
    headers: Object.assign(sbHeaders(chave), { Prefer: prefer || 'return=representation' }),
    body: JSON.stringify(corpo),
  });
  const texto = await r.text();
  let dados = null;
  try { dados = texto ? JSON.parse(texto) : null; } catch (e) { /* idem */ }
  return { ok: r.ok, status: r.status, dados, texto };
}

async function sbPatch(caminho, corpo, chave) {
  const r = await fetch(SUPABASE_URL + '/rest/v1/' + caminho, {
    method: 'PATCH',
    headers: Object.assign(sbHeaders(chave), { Prefer: 'return=representation' }),
    body: JSON.stringify(corpo),
  });
  const texto = await r.text();
  let dados = null;
  try { dados = texto ? JSON.parse(texto) : null; } catch (e) { /* idem */ }
  return { ok: r.ok, status: r.status, dados, texto };
}

/* ---------- configuração do gateway ---------- */

async function lerGateway() {
  if (!hasService) {
    // Sem service_role o RLS esconde o registro; isso é esperado.
    return {};
  }
  const r = await sbGet('gateway_config?id=eq.1&select=*', SERVICE_KEY);
  return (r.ok && Array.isArray(r.dados) && r.dados[0]) ? r.dados[0] : {};
}

/* Preço e nome do plano pelo RPC público — o servidor nunca confia no valor que o cliente envia. */
async function lerPlano() {
  const r = await fetch(SUPABASE_URL + '/rest/v1/rpc/portal_gateway', {
    method: 'POST',
    headers: sbHeaders(ANON_KEY),
    body: '{}',
  });
  const texto = await r.text();
  let dados = null;
  try { dados = texto ? JSON.parse(texto) : null; } catch (e) { /* idem */ }
  if (!r.ok || !dados || typeof dados !== 'object') {
    throw new ErroApi('Não foi possível ler as condições do plano.', 503, 'plano_indisponivel');
  }
  return dados;
}

function credenciais(gateway) {
  const g = gateway || {};
  const doBanco = (g.provedor || '') === 'stripe';
  const doEnv = {
    secret: (process.env.STRIPE_SECRET_KEY || '').trim(),
    publica: (process.env.STRIPE_PUBLISHABLE_KEY || '').trim(),
    webhook: (process.env.STRIPE_WEBHOOK_SECRET || '').trim(),
  };
  const db = {
    secret: doBanco ? String(g.chave_secreta || '').trim() : '',
    publica: doBanco ? String(g.chave_publica || '').trim() : '',
    webhook: doBanco ? String(g.webhook_secret || '').trim() : '',
  };
  return {
    secret: db.secret || doEnv.secret,
    publica: db.publica || doEnv.publica,
    webhook: db.webhook || doEnv.webhook,
    origem: {
      secret: db.secret ? 'painel' : (doEnv.secret ? 'vercel' : null),
      publica: db.publica ? 'painel' : (doEnv.publica ? 'vercel' : null),
      webhook: db.webhook ? 'painel' : (doEnv.webhook ? 'vercel' : null),
    },
  };
}

function modoDaChave(secret) {  if (!secret) return null;
  if (/^sk_live_|^rk_live_/.test(secret)) return 'live';
  if (/^sk_test_|^rk_test_/.test(secret)) return 'test';
  return 'desconhecido';
}

function mascarar(valor) {
  const s = String(valor || '');
  if (!s) return '';
  if (s.length <= 12) return s.slice(0, 4) + '…';
  return s.slice(0, 8) + '…' + s.slice(-4);
}

/* ---------- Stripe ---------- */

async function stripe(metodo, caminho, pares, secret) {
  const corpo = pares && pares.length
    ? new URLSearchParams(pares.map(function (p) { return [p[0], String(p[1])]; })).toString()
    : undefined;
  const r = await fetch('https://api.stripe.com' + caminho, {
    method: metodo,
    headers: {
      Authorization: 'Bearer ' + secret,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: corpo,
  });
  const texto = await r.text();
  let dados = null;
  try { dados = texto ? JSON.parse(texto) : null; } catch (e) { /* idem */ }
  if (!r.ok) {
    const msg = (dados && dados.error && dados.error.message) || ('Stripe respondeu ' + r.status);
    const codigo = (dados && dados.error && dados.error.code) || 'stripe_erro';
    const e = new ErroApi(msg, r.status === 401 ? 401 : 502, codigo);
    e.stripe = dados && dados.error;
    throw e;
  }
  return dados;
}

/* ---------- AbacatePay ---------- */

function credenciaisAbacate(g) {
  const gw = g || {};
  const doBanco = (gw.provedor || '') === 'abacatepay';
  const db = {
    chave: doBanco ? String(gw.chave_secreta || '').trim() : '',
    webhook: doBanco ? String(gw.webhook_secret || '').trim() : '',
  };
  const env = {
    chave: (process.env.ABACATE_API_KEY || '').trim(),
    webhook: (process.env.ABACATE_WEBHOOK_SECRET || '').trim(),
  };
  return {
    chave: db.chave || env.chave,
    webhook: db.webhook || env.webhook,
    origem: {
      chave: db.chave ? 'painel' : (env.chave ? 'vercel' : null),
      webhook: db.webhook ? 'painel' : (env.webhook ? 'vercel' : null),
    },
  };
}

const ABACATE_BASE = 'https://api.abacatepay.com/v2';

async function abacate(metodo, caminho, corpo, chave) {
  const r = await fetch(ABACATE_BASE + caminho, {
    method: metodo,
    headers: {
      Authorization: 'Bearer ' + chave,
      'Content-Type': 'application/json',
    },
    body: corpo ? JSON.stringify(corpo) : undefined,
  });
  const texto = await r.text();
  let dados = null;
  try { dados = texto ? JSON.parse(texto) : null; } catch (e) { /* idem */ }
  if (!r.ok || (dados && dados.success === false)) {
    let msg = dados && dados.error;
    if (msg && typeof msg === 'object') msg = msg.message || msg.error || JSON.stringify(msg);
    if (!msg) msg = 'AbacatePay respondeu ' + r.status;
    throw new ErroApi(String(msg), r.status === 401 ? 401 : 502, 'abacatepay');
  }
  return dados || {};
}

async function marcarPedido(referencia, status, dados, provedor) {
  const patch = Object.assign({ status, provedor }, dados);
  return sbPatch('pedidos?referencia=eq.' + encodeURIComponent(referencia) + '&status=eq.pendente', patch, SERVICE_KEY);
}

/* ---------- assinatura do webhook ---------- */

function mesmoSegredo(a, b) {
  const ba = Buffer.from(String(a));
  const bb = Buffer.from(String(b));
  if (ba.length !== bb.length) return false;
  return crypto.timingSafeEqual(ba, bb);
}

function verificarAssinatura(corpoBruto, cabecalho, segredo, tolerancia) {
  const limite = tolerancia == null ? 300 : tolerancia;
  const itens = String(cabecalho || '').split(',');
  let t = null;
  const v1 = [];
  itens.forEach(function (item) {
    const i = item.indexOf('=');
    if (i < 0) return;
    const k = item.slice(0, i).trim();
    const v = item.slice(i + 1).trim();
    if (k === 't') t = v;
    else if (k === 'v1') v1.push(v);
  });
  if (!t || !v1.length) throw new ErroApi('Cabeçalho Stripe-Signature ausente ou inválido.', 400, 'assinatura_ausente');

  const esperado = crypto.createHmac('sha256', segredo).update(t + '.' + corpoBruto).digest('hex');
  const bateu = v1.some(function (v) { return mesmoSegredo(v, esperado); });
  if (!bateu) throw new ErroApi('Assinatura do webhook não confere.', 400, 'assinatura_invalida');

  const idade = Math.abs(Date.now() / 1000 - Number(t));
  if (!isFinite(idade) || idade > limite) {
    throw new ErroApi('Assinatura fora da janela de tolerância (' + limite + 's).', 400, 'assinatura_expirada');
  }
  return true;
}

/* ---------- utilitários de requisição ---------- */

function erro(msg, status, codigo) {
  const e = new Error(msg);
  e.status = status || 500;
  e.codigo = codigo || 'erro';
  return e;
}

class ErroApi extends Error {
  constructor(msg, status, codigo) {
    super(msg);
    this.status = status || 500;
    this.codigo = codigo || 'erro';
  }
}

async function lerCorpoBruto(req, limite) {
  const max = limite || 1024 * 1024;
  if (typeof req.body === 'string') return req.body;
  if (Buffer.isBuffer(req.body)) return req.body.toString('utf8');
  if (req.body && typeof req.body === 'object') return JSON.stringify(req.body);
  const partes = [];
  let total = 0;
  for await (const pedaco of req) {
    total += pedaco.length;
    if (total > max) throw new ErroApi('Corpo da requisição muito grande.', 413, 'corpo_grande');
    partes.push(pedaco);
  }
  return Buffer.concat(partes).toString('utf8');
}

async function lerJson(req) {
  const bruto = await lerCorpoBruto(req);
  if (!bruto) return {};
  try { return JSON.parse(bruto); } catch (e) { throw new ErroApi('JSON inválido.', 400, 'json_invalido'); }
}

function originDaRequisicao(req) {
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
  const proto = String(req.headers['x-forwarded-proto'] || 'https').split(',')[0].trim();
  if (!/^[a-z0-9.\-]+(:\d+)?$/i.test(host)) return 'https://aiedu.com.br';
  return proto + '://' + host;
}

async function ehAdmin(cabecalhoAuth) {
  const token = String(cabecalhoAuth || '').replace(/^Bearer\s+/i, '').trim();
  if (!token) return false;
  try {
    const r = await fetch(SUPABASE_URL + '/rest/v1/rpc/eh_admin', {
      method: 'POST',
      headers: { apikey: ANON_KEY, Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: '{}',
    });
    if (!r.ok) return false;
    return (await r.json()) === true;
  } catch (e) {
    return false;
  }
}

function responderErro(res, e) {
  const status = (e && e.status) || 500;
  json(res, status, {
    erro: (e && e.message) || 'Erro inesperado.',
    codigo: (e && e.codigo) || 'erro',
  });
}

module.exports = {
  SUPABASE_URL,
  ANON_KEY,
  SERVICE_KEY,
  hasService,
  json,
  sbGet,
  sbPost,
  sbPatch,
  lerGateway,
  lerPlano,
  credenciais,
  credenciaisAbacate,
  abacate,
  marcarPedido,
  modoDaChave,
  mascarar,
  stripe,
  verificarAssinatura,
  lerCorpoBruto,
  lerJson,
  originDaRequisicao,
  ehAdmin,
  responderErro,
  ErroApi,
  erro,
};
