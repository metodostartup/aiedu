/* ============================================================
   AI Edu — gerador de certificados em PDF (vetorial, sem dependências)
   A4 paisagem (842 × 595 pt), fundo preto, dourado, logo oficial.
   Funciona no navegador (window.CertificadoPDF) e no Node (module.exports).
   ============================================================ */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.CertificadoPDF = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ---------- métricas dos tipos de letra base (unidades: 1/1000 em) ---------- */
  var LARGURAS = {
    'Times-Roman': '250,333,408,500,500,833,778,333,333,333,500,564,250,333,250,278,500,500,500,500,500,500,500,500,500,500,278,278,564,564,564,444,921,722,667,667,722,611,556,722,722,333,389,722,611,889,722,722,556,722,667,556,611,722,722,944,722,722,611,333,278,333,469,500,333,444,500,444,500,444,333,500,500,278,278,500,278,778,500,500,500,500,333,389,278,500,500,722,500,500,444,480,200,480,541',
    'Times-Bold': '250,333,555,500,500,1000,833,333,333,333,500,570,250,333,250,278,500,500,500,500,500,500,500,500,500,500,333,333,570,570,570,500,930,722,667,722,722,667,611,778,778,389,500,778,667,944,722,778,611,778,722,556,667,722,722,1000,722,722,667,333,278,333,581,500,333,500,556,444,556,444,333,500,556,278,333,556,278,833,556,500,556,556,444,389,333,556,500,722,500,500,444,394,220,394,520',
    'Times-Italic': '250,333,420,500,500,833,778,333,333,333,500,675,250,333,250,278,500,500,500,500,500,500,500,500,500,500,333,333,675,675,675,500,920,611,611,667,722,611,611,722,722,333,444,667,556,833,667,722,611,722,611,500,556,722,611,833,611,556,556,389,278,389,422,500,333,500,500,444,500,444,278,500,500,278,278,444,278,722,500,500,500,500,389,389,278,500,444,667,444,444,389,400,275,400,541',
    'Helvetica': '278,278,355,556,556,889,667,222,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,222,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584',
    'Helvetica-Bold': '278,333,474,556,556,889,722,278,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,278,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584'
  };
  var TABELAS = {};
  for (var nome in LARGURAS) TABELAS[nome] = LARGURAS[nome].split(',').map(Number);

  var FONTE_PDF = {
    'Times-Roman': 'F1', 'Times-Bold': 'F2', 'Times-Italic': 'F3',
    'Helvetica': 'F4', 'Helvetica-Bold': 'F5'
  };

  var ALTERNATIVOS = {
    '’': "'", '‘': "'", '“': '"', '”': '"', '–': '-', '—': '-',
    '·': '.', '•': '.', '…': '.', '€': 'E', 'º': 'o', 'ª': 'a', '°': 'o'
  };

  /* carácter base usado para medir (acentos têm a mesma largura da letra base) */
  function baseDe(ch) {
    var d = ch.normalize('NFD');
    if (d.length && d.charCodeAt(0) < 128) return d[0];
    if (ALTERNATIVOS[ch]) return ALTERNATIVOS[ch];
    return ch.charCodeAt(0) < 128 ? ch : 'n';
  }

  function larguraTexto(txt, fonte, tamanho) {
    var tab = TABELAS[fonte] || TABELAS['Times-Roman'];
    var total = 0;
    for (var i = 0; i < txt.length; i++) {
      var b = baseDe(txt[i]);
      var c = b.charCodeAt(0);
      total += (c >= 32 && c <= 126) ? tab[c - 32] : 500;
    }
    return total * tamanho / 1000;
  }

  /* ---------- codificação WinAnsi + escapes de string PDF ---------- */
  var WINANSI = { '’': 146, '‘': 145, '“': 147, '”': 148, '–': 150, '—': 151, '•': 149, '…': 133, '€': 128 };

  function bytesTexto(txt) {
    var out = [];
    for (var i = 0; i < txt.length; i++) {
      var ch = txt[i], code = WINANSI[ch];
      if (code === undefined) code = ch.charCodeAt(0);
      if (code > 255) code = 63; // ?
      if (code === 40 || code === 41 || code === 92) out.push(92);
      out.push(code);
    }
    return out;
  }

  function strPDF(txt) {
    var b = bytesTexto(txt), s = '(';
    for (var i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
    return s + ')';
  }

  /* ---------- cor ---------- */
  function cor(hex) {
    var h = hex.replace('#', '');
    return [
      parseInt(h.substr(0, 2), 16) / 255,
      parseInt(h.substr(2, 2), 16) / 255,
      parseInt(h.substr(4, 2), 16) / 255
    ];
  }
  function num(n) { return (Math.round(n * 1000) / 1000).toString(); }
  function fill(c) { return num(c[0]) + ' ' + num(c[1]) + ' ' + num(c[2]) + ' rg'; }
  function stroke(c) { return num(c[0]) + ' ' + num(c[1]) + ' ' + num(c[2]) + ' RG'; }

  /* ---------- paleta do certificado ---------- */
  var COR = {
    fundoTopo: cor('#0b0410'),
    fundoBase: cor('#010003'),
    halo: cor('#331640'),
    neon: cor('#a23cff'),
    neonQuente: cor('#ff2d8a'),
    ouro: cor('#d9b168'),
    ouroClaro: cor('#f6e0ad'),
    ouroEscuro: cor('#8a6a2f'),
    ouroFosco: cor('#b6945a'),
    marfim: cor('#fdf9f0'),
    texto: cor('#ded3e8'),
    textoSutil: cor('#ab9db8'),
    preto: cor('#010003')
  };

  /* ============================================================
     Construtor de conteúdo
     ============================================================ */
  function Desenho() { this.ops = []; }
  Desenho.prototype.op = function (s) { this.ops.push(s); return this; };

  Desenho.prototype.retangulo = function (x, y, w, h, c, alpha) {
    this.op('q ' + (alpha ? '/GS' + alpha + ' gs ' : '') + fill(c) + ' ' +
      num(x) + ' ' + num(y) + ' ' + num(w) + ' ' + num(h) + ' re f Q');
    return this;
  };

  Desenho.prototype.contorno = function (x, y, w, h, c, largura, alpha) {
    this.op('q ' + (alpha ? '/GS' + alpha + ' gs ' : '') + stroke(c) + ' ' + num(largura) + ' w ' +
      num(x) + ' ' + num(y) + ' ' + num(w) + ' ' + num(h) + ' re S Q');
    return this;
  };

  Desenho.prototype.linha = function (x1, y1, x2, y2, c, largura, alpha) {
    this.op('q ' + (alpha ? '/GS' + alpha + ' gs ' : '') + stroke(c) + ' ' + num(largura) + ' w 1 J ' +
      num(x1) + ' ' + num(y1) + ' m ' + num(x2) + ' ' + num(y2) + ' l S Q');
    return this;
  };

  Desenho.prototype.caminho = function (d, c, largura, preencher, alpha) {
    this.op('q ' + (alpha ? '/GS' + alpha + ' gs ' : '') +
      (preencher ? fill(c) : stroke(c) + ' ' + num(largura) + ' w 1 J 1 j') + ' ' + d + ' ' +
      (preencher ? 'f' : 'S') + ' Q');
    return this;
  };

  Desenho.prototype.assinar = function (cx, baseY, tamanho, c, alpha) {
    var a = typeof window !== 'undefined' && window.ASSINATURA_LEO;
    if (!a || !a.d) return this;
    var w = a.largura * tamanho;
    this.op('q ' + (alpha ? '/GS' + alpha + ' gs ' : '') + fill(c) +
      ' 1 0 0 1 ' + num(cx - w / 2) + ' ' + num(baseY) + ' cm ' +
      num(tamanho) + ' 0 0 ' + num(tamanho) + ' 0 0 cm ' + a.d + ' f Q');
    return this;
  };

  Desenho.prototype.circulo = function (x, y, r, c, preencher, largura, alpha) {
    var k = 0.5522847498 * r;
    var d = num(x + r) + ' ' + num(y) + ' m ' +
      num(x + r) + ' ' + num(y + k) + ' ' + num(x + k) + ' ' + num(y + r) + ' ' + num(x) + ' ' + num(y + r) + ' c ' +
      num(x - k) + ' ' + num(y + r) + ' ' + num(x - r) + ' ' + num(y + k) + ' ' + num(x - r) + ' ' + num(y) + ' c ' +
      num(x - r) + ' ' + num(y - k) + ' ' + num(x - k) + ' ' + num(y - r) + ' ' + num(x) + ' ' + num(y - r) + ' c ' +
      num(x + k) + ' ' + num(y - r) + ' ' + num(x + r) + ' ' + num(y - k) + ' ' + num(x + r) + ' ' + num(y) + ' c';
    return this.caminho(d, c, largura, preencher, alpha);
  };

  Desenho.prototype.poligono = function (pts, c, preencher, largura, alpha, fechar) {
    var d = num(pts[0][0]) + ' ' + num(pts[0][1]) + ' m ';
    for (var i = 1; i < pts.length; i++) d += num(pts[i][0]) + ' ' + num(pts[i][1]) + ' l ';
    if (fechar !== false) d += 'h';
    return this.caminho(d, c, largura, preencher, alpha);
  };

  Desenho.prototype.texto = function (txt, x, y, o) {
    o = o || {};
    var fonte = o.fonte || 'Times-Roman';
    var tam = o.tamanho || 11;
    var track = o.track || 0;
    var alinhamento = o.alinhamento || 'centro';
    var c = o.cor || COR.marfim;
    var inkW = larguraTexto(txt, fonte, tam) + track * Math.max(0, txt.length - 1);
    var px = x;
    if (alinhamento === 'centro') px = x - inkW / 2;
    else if (alinhamento === 'direita') px = x - inkW;
    var cmds = 'BT /' + FONTE_PDF[fonte] + ' ' + num(tam) + ' Tf ' + fill(c);
    if (track) cmds += ' ' + num(track) + ' Tc';
    cmds += ' 1 0 0 1 ' + num(px) + ' ' + num(y) + ' Tm ' + strPDF(txt) + ' Tj ET';
    this.op((o.alpha ? 'q /GS' + o.alpha + ' gs ' : '') + cmds + (o.alpha ? ' Q' : ''));
    return this;
  };

  Desenho.prototype.sombraTexto = function (txt, x, y, o) {
    var s = Object.assign({}, o, { cor: COR.preto, alpha: 12 });
    this.texto(txt, x + 0.6, y - 0.6, s);
    this.texto(txt, x, y, o);
    return this;
  };

  Desenho.prototype.estrela = function (x, y, raio, c, pontas, alpha) {
    pontas = pontas || 5;
    var pts = [];
    for (var i = 0; i < pontas * 2; i++) {
      var r = i % 2 ? raio * 0.42 : raio;
      var a = Math.PI / 2 + i * Math.PI / pontas;
      pts.push([x + Math.cos(a) * r, y + Math.sin(a) * r]);
    }
    return this.poligono(pts, c, true, 0, alpha);
  };

  Desenho.prototype.chama = function () { return this.ops.join('\n'); };

  /* ============================================================
     Desenhos ornamentais
     ============================================================ */
  function canto(d, x, y, sx, sy, c, grande) {
    var L = grande ? 42 : 34, dg = grande ? 4 : 3;
    var r = grande ? 16 : 12;    d.linha(x + sx * 6, y, x + sx * L, y, c, 0.9, 100);
    d.linha(x, y + sy * 6, x, y + sy * L, c, 0.9, 100);
    d.linha(x + sx * 2.8, y + sy * 4.4, x + sx * (L - 5), y + sy * 4.4, COR.ouroEscuro, 0.4, 70);
    d.linha(x + sx * 4.4, y + sy * 2.8, x + sx * 4.4, y + sy * (L - 5), COR.ouroEscuro, 0.4, 70);
    var ax = x + sx * 9, ay = y + sy * 9;
    d.caminho(num(ax + sx * r) + ' ' + num(ay) + ' m ' +
      num(ax + sx * r) + ' ' + num(ay + sy * r * 0.552) + ' ' + num(ax + sx * r * 0.552) + ' ' + num(ay + sy * r) + ' ' + num(ax) + ' ' + num(ay + sy * r) + ' c',
      c, 0.55, false, 62);
    d.poligono([[x + sx * 9, y], [x + sx * 9 + dg * sx, y + dg * sy], [x + sx * 9, y + 2 * dg * sy], [x + sx * 9 - dg * sx, y + dg * sy]], c, true, 0, 100);
    d.circulo(x + sx * (L - 7), y + sy * 4.4, 0.8, COR.ouroClaro, true, 0, 88);
    d.circulo(x + sx * 4.4, y + sy * (L - 7), 0.8, COR.ouroClaro, true, 0, 88);
    if (grande) {
      var bx = x + sx * 15, by = y + sy * 15;
      d.caminho(num(bx) + ' ' + num(by) + ' m ' +
        num(bx + sx * 10) + ' ' + num(by - sy * 1.5) + ' ' + num(bx + sx * 20) + ' ' + num(by + sy * 3.5) + ' ' + num(bx + sx * 24) + ' ' + num(by + sy * 12) + ' c', c, 0.55, false, 45);
    }
  }

  function guiloche(d, x0, x1, y, amplitude, c, alpha) {
    for (var k = 0; k < 3; k++) {
      var pts = [];
      for (var i = 0; i <= 60; i++) {
        var t = i / 60, x = x0 + (x1 - x0) * t;
        var f = (k - 1) * 0.9 + 1;
        pts.push([x, y + Math.sin(t * Math.PI * 3.2 + k) * amplitude * f + (k - 1) * amplitude * 0.7]);
      }
      d.poligono(pts, c, false, 0.5, alpha, false);
    }
  }

  function selo(d, x, y, r, escuro) {
    var i, a;
    // coroa de raios
    for (i = 0; i < 56; i++) {
      var a0 = i * 2 * Math.PI / 56, a1 = (i + 0.55) * 2 * Math.PI / 56, a2 = (i + 1) * 2 * Math.PI / 56;
      d.poligono([
        [x + Math.cos(a0) * r * 0.87, y + Math.sin(a0) * r * 0.87],
        [x + Math.cos(a1) * r * 1.07, y + Math.sin(a1) * r * 1.07],
        [x + Math.cos(a2) * r * 0.87, y + Math.sin(a2) * r * 0.87]
      ], i % 2 ? COR.ouroEscuro : COR.ouro, true, 0, i % 2 ? 70 : 100);
    }
    // aros
    d.circulo(x, y, r * 0.88, COR.preto, true, 0, 0);
    d.circulo(x, y, r * 0.88, COR.ouro, false, 1.8, 100);
    d.circulo(x, y, r * 0.82, COR.ouroClaro, false, 0.4, 88);
    d.circulo(x, y, r * 0.77, COR.ouroEscuro, false, 0.5, 70);
    d.circulo(x, y, r * 0.7, cor('#140a12'), true, 0, 0);
    // estrelas no anel
    for (i = 0; i < 12; i++) {
      a = i * Math.PI * 2 / 12;
      d.estrela(x + Math.cos(a) * r * 0.735, y + Math.sin(a) * r * 0.735, r * 0.033, COR.ouro, 5, 100);
    }
    for (i = 0; i < 24; i++) {
      a = i * Math.PI * 2 / 24;
      d.circulo(x + Math.cos(a) * r * 0.79, y + Math.sin(a) * r * 0.79, 0.7, COR.ouroFosco, true, 0, 70);
    }
    // louros
    for (i = 0; i < 8; i++) {
      var ang = Math.PI * (1.06 + i * 0.11);
      [1, -1].forEach(function (s) {
        var lx = x + Math.cos(ang) * r * 0.6 * s, ly = y + Math.sin(ang) * r * 0.6;
        d.circulo(lx, ly, r * 0.045, COR.ouro, true, 0, 92);
        d.circulo(x + Math.cos(ang + 0.05) * r * 0.52 * s, y + Math.sin(ang + 0.05) * r * 0.52, r * 0.035, COR.ouroEscuro, true, 0, 88);
      });
    }
    d.estrela(x, y + r * 0.34, r * 0.11, COR.ouroClaro, 5, 100);
    d.texto('AI EDU', x, y + r * 0.03, { fonte: 'Times-Bold', tamanho: r * 0.34, track: 0.7, cor: COR.ouroClaro });
    d.linha(x - r * 0.3, y - r * 0.08, x + r * 0.3, y - r * 0.08, COR.ouroFosco, 0.4, 80);
    d.texto(escuro ? 'EXCELÊNCIA' : 'CERTIFICADO', x, y - r * 0.24, { fonte: 'Helvetica-Bold', tamanho: r * 0.1, track: r * 0.024, cor: COR.ouro });
  }

  function seloQualidade(d, x, y, r) {
    var i, a;
    for (i = 0; i < 48; i++) {
      var a0 = i * 2 * Math.PI / 48, a1 = (i + 0.55) * 2 * Math.PI / 48, a2 = (i + 1) * 2 * Math.PI / 48;
      d.poligono([
        [x + Math.cos(a0) * r * 0.88, y + Math.sin(a0) * r * 0.88],
        [x + Math.cos(a1) * r * 1.06, y + Math.sin(a1) * r * 1.06],
        [x + Math.cos(a2) * r * 0.88, y + Math.sin(a2) * r * 0.88]
      ], i % 2 ? COR.ouroEscuro : COR.ouro, true, 0, i % 2 ? 70 : 100);
    }
    d.circulo(x, y, r * 0.89, COR.preto, true, 0, 0);
    d.circulo(x, y, r * 0.89, COR.ouro, false, 1.7, 100);
    d.circulo(x, y, r * 0.82, COR.ouroClaro, false, 0.35, 85);
    d.circulo(x, y, r * 0.76, COR.ouroEscuro, false, 0.4, 70);
    d.circulo(x, y, r * 0.7, cor('#150a13'), true, 0, 0);
    for (i = 0; i < 20; i++) {
      a = i * Math.PI * 2 / 20;
      d.circulo(x + Math.cos(a) * r * 0.79, y + Math.sin(a) * r * 0.79, 0.65, COR.ouroFosco, true, 0, 75);
    }
    d.texto('AI EDU', x, y + r * 0.52, { fonte: 'Helvetica-Bold', tamanho: r * 0.105, track: r * 0.03, cor: COR.ouro });
    d.linha(x - r * 0.3, y + r * 0.02, x - r * 0.06, y - r * 0.26, COR.ouroEscuro, r * 0.18, 100);
    d.linha(x - r * 0.06, y - r * 0.26, x + r * 0.34, y + r * 0.3, COR.ouroEscuro, r * 0.18, 100);
    d.linha(x - r * 0.3, y + r * 0.02, x - r * 0.06, y - r * 0.26, COR.ouroClaro, r * 0.11, 100);
    d.linha(x - r * 0.06, y - r * 0.26, x + r * 0.34, y + r * 0.3, COR.ouroClaro, r * 0.11, 100);
    d.texto('QUALIDADE', x, y - r * 0.55, { fonte: 'Helvetica-Bold', tamanho: r * 0.115, track: r * 0.028, cor: COR.ouroClaro });
  }

  /* ============================================================
     Moldura / fundo
     ============================================================ */
  function rosetaAnel(d, x, y, r) {
    d.circulo(x, y, r, COR.ouroEscuro, false, 0.35, 45);
    d.circulo(x, y, r + 6, COR.ouroEscuro, false, 0.25, 38);
    for (var i = 0; i < 4; i++) {
      var a = i * Math.PI / 2 + Math.PI / 4;
      d.estrela(x + Math.cos(a) * (r + 6), y + Math.sin(a) * (r + 6), 2.4, COR.ouro, 4, 55);
    }
  }

  function raios(d, cx, cy, n, r, c, alpha) {
    for (var i = 0; i < n; i++) {
      var a = Math.PI + (i / (n - 1)) * Math.PI;
      d.linha(cx + Math.cos(a) * 40, cy + Math.sin(a) * 40, cx + Math.cos(a) * r, cy + Math.sin(a) * r, c, 0.45, alpha);
    }
  }

  function cantosDeco(d) {
    var q = QUADRO, L = 30, g = 7;
    var cantos = [
      [q.x + g, q.y + g, 1, 1],
      [842 - q.x - g, q.y + g, -1, 1],
      [q.x + g, 595 - q.y - g, 1, -1],
      [842 - q.x - g, 595 - q.y - g, -1, -1]
    ];
    cantos.forEach(function (c) {
      var x = c[0], y = c[1], sx = c[2], sy = c[3];
      d.linha(x, y, x + L * sx, y, COR.ouro, 0.55, 85);
      d.linha(x, y, x, y + L * sy, COR.ouro, 0.55, 85);
      d.linha(x + 5 * sx, y + 5 * sy, x + (L - 5) * sx, y + 5 * sy, COR.ouroClaro, 0.25, 60);
      d.linha(x + 5 * sx, y + 5 * sy, x + 5 * sx, y + (L - 5) * sy, COR.ouroClaro, 0.25, 60);
      d.poligono([[x + L * sx, y], [x + (L + 4) * sx, y + 2.6 * sy], [x + L * sx, y + 5.2 * sy], [x + (L - 4) * sx, y + 2.6 * sy]],
        COR.ouroClaro, true, 0, 95);
    });
  }

  function cinta(d, cx, cy, w, h, txt) {
    var x0 = cx - w / 2, x1 = cx + w / 2, y0 = cy, y1 = cy + h;
    // pontas dobradas com sombra
    [-1, 1].forEach(function (s) {
      var xa = s < 0 ? x0 : x1, xb = xa + s * 26;
      d.poligono([[xa, y1], [xb, y1 - 6], [xb, y0 + 6], [xa, y0]], COR.neon, true, 0, 45);
      d.poligono([[xa, y1], [xb, y1 - 6], [xb, y1 - 2], [xa, y1 - 1]], COR.preto, true, 0, 38);
      d.linha(xa, y1, xb, y1 - 6, COR.ouro, 0.5, 70);
      d.linha(xb, y1 - 6, xb, y0 + 6, COR.ouro, 0.4, 55);
    });
    d.poligono([[x0, y1], [x1, y1], [x1, y0], [x0, y0]], COR.preto, true, 0, 0);
    d.contorno(x0, y0, w, h, COR.ouro, 1, 96);
    d.contorno(x0 + 3.2, y0 + 3.2, w - 6.4, h - 6.4, COR.ouroEscuro, 0.35, 70);
    d.linha(x0 + 6, y1 - 3, x1 - 6, y1 - 3, COR.ouroClaro, 0.3, 70);
    d.texto(txt, cx, y0 + h / 2 - 2.4, { fonte: 'Helvetica-Bold', tamanho: 7, track: 3.4, cor: COR.ouroClaro });
  }

  function medalha(d, x, y, r) {
    var rw = r * 0.62;
    // fita com duas faixas
    d.poligono([[x - rw, 595], [x + rw, 595], [x + rw, y], [x - rw, y]], COR.neonQuente, true, 0, 55);
    d.poligono([[x - rw * 0.3, 595], [x + rw * 0.3, 595], [x + rw * 0.3, y], [x - rw * 0.3, y]], COR.neon, true, 0, 45);
    d.linha(x - rw, 595, x - rw, y, COR.ouro, 0.5, 80);
    d.linha(x + rw, 595, x + rw, y, COR.ouro, 0.5, 80);
    d.linha(x - rw * 0.3, 595, x - rw * 0.3, y, COR.ouroEscuro, 0.3, 55);
    d.linha(x + rw * 0.3, 595, x + rw * 0.3, y, COR.ouroEscuro, 0.3, 55);
    // ponta recortada
    d.poligono([[x - rw, y], [x + rw, y], [x + rw, y - r * 1.6], [x, y - r * 1.15], [x - rw, y - r * 1.6]], COR.neonQuente, true, 0, 55);
    d.linha(x - rw, y - r * 1.6, x, y - r * 1.15, COR.ouro, 0.5, 80);
    d.linha(x + rw, y - r * 1.6, x, y - r * 1.15, COR.ouro, 0.5, 80);
    // coroa de raios
    for (var i = 0; i < 44; i++) {
      var a0 = i * 2 * Math.PI / 44, a1 = (i + 0.55) * 2 * Math.PI / 44, a2 = (i + 1) * 2 * Math.PI / 44;
      d.poligono([
        [x + Math.cos(a0) * r * 0.9, y + Math.sin(a0) * r * 0.9],
        [x + Math.cos(a1) * r * 1.1, y + Math.sin(a1) * r * 1.1],
        [x + Math.cos(a2) * r * 0.9, y + Math.sin(a2) * r * 0.9]
      ], i % 2 ? COR.ouroEscuro : COR.ouro, true, 0, i % 2 ? 70 : 100);
    }
    d.circulo(x, y, r * 0.9, COR.preto, true, 0, 0);
    d.circulo(x, y, r * 0.9, COR.ouro, false, 1.6, 100);
    d.circulo(x, y, r * 0.83, COR.ouroClaro, false, 0.35, 85);
    d.circulo(x, y, r * 0.76, COR.ouroEscuro, false, 0.4, 70);
    d.circulo(x, y, r * 0.7, cor('#160a14'), true, 0, 0);
    d.estrela(x, y + r * 0.36, r * 0.09, COR.ouroClaro, 5, 100);
    d.texto('AI EDU', x, y + r * 0.06, { fonte: 'Times-Bold', tamanho: r * 0.34, track: 0.6, cor: COR.ouroClaro });
    for (var s = 0; s < 3; s++) d.estrela(x + (s - 1) * r * 0.22, y - r * 0.13, r * 0.055, COR.ouro, 5, 100);
    d.texto('EXCELÊNCIA', x, y - r * 0.4, { fonte: 'Helvetica-Bold', tamanho: r * 0.105, track: r * 0.03, cor: COR.ouro });
  }

  function tituloScript(d, t, cx, baseY, tamanho, res) {
    if (!t || !t.d) return;
    var w = t.largura * tamanho;
    d.op('q 1 0 0 1 ' + num(cx - w / 2) + ' ' + num(baseY) + ' cm ' + num(tamanho) + ' 0 0 ' + num(tamanho) + ' 0 0 cm ' +
      t.d + ' W n ' + res + ' sh Q');
  }

  var QUADRO = { x: 40, y: 52, w: 762, h: 508, r: 28 };
  var PARADAS = [cor('#ff7a18'), cor('#ff2d8a'), cor('#a23cff')];

  function corGrad(t) {
    t = Math.max(0, Math.min(1, t));
    var i = t < 0.5 ? 0 : 1, f = t < 0.5 ? t / 0.5 : (t - 0.5) / 0.5;
    var a = PARADAS[i], b = PARADAS[i + 1];
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
  }

  function caminhoArredondado(x, y, w, h, r) {
    var k = 0.5522847498 * r;
    return num(x + r) + ' ' + num(y) + ' m ' +
      num(x + w - r) + ' ' + num(y) + ' l ' +
      num(x + w - r + k) + ' ' + num(y) + ' ' + num(x + w) + ' ' + num(y + r - k) + ' ' + num(x + w) + ' ' + num(y + r) + ' c ' +
      num(x + w) + ' ' + num(y + h - r) + ' l ' +
      num(x + w) + ' ' + num(y + h - r + k) + ' ' + num(x + w - r + k) + ' ' + num(y + h) + ' ' + num(x + w - r) + ' ' + num(y + h) + ' c ' +
      num(x + r) + ' ' + num(y + h) + ' l ' +
      num(x + r - k) + ' ' + num(y + h) + ' ' + num(x) + ' ' + num(y + h - r + k) + ' ' + num(x) + ' ' + num(y + h - r) + ' c ' +
      num(x) + ' ' + num(y + r) + ' l ' +
      num(x) + ' ' + num(y + r - k) + ' ' + num(x + r - k) + ' ' + num(y) + ' ' + num(x + r) + ' ' + num(y) + ' c';
  }

  function tracoGradiente(d, x, y, w, h, r, largura, alpha) {
    var caminho = caminhoArredondado(x, y, w, h, r), N = 60;
    for (var i = 0; i < N; i++) {
      var t0 = i / N, t1 = (i + 1) / N, c = corGrad((t0 + t1) / 2);
      d.op('q ' + (alpha ? '/GS' + alpha + ' gs ' : '') + num(x + w * t0) + ' ' + num(y - 3) + ' ' +
        num(w * (t1 - t0) + 0.8) + ' ' + num(h + 6) + ' re W n ' +
        stroke(c) + ' ' + num(largura) + ' w 1 j ' + caminho + ' S Q');
    }
  }

  function textoGradiente(d, txt, cx, y, tam, fonte, track) {
    var w = larguraTexto(txt, fonte, tam) + track * Math.max(0, txt.length - 1);
    var x0 = cx - w / 2, N = 64;
    for (var i = 0; i < N; i++) {
      var t0 = i / N, t1 = (i + 1) / N, c = corGrad((t0 + t1) / 2);
      d.op('q ' + num(x0 + w * t0) + ' ' + num(y - tam * 0.38) + ' ' + num(w * (t1 - t0) + 0.9) + ' ' +
        num(tam * 1.45) + ' re W n BT /' + FONTE_PDF[fonte] + ' ' + num(tam) + ' Tf ' + fill(c) +
        (track ? ' ' + num(track) + ' Tc' : '') + ' 1 0 0 1 ' + num(x0) + ' ' + num(y) + ' Tm ' +
        strPDF(txt) + ' Tj ET Q');
    }
  }

  function estrelasFundo(d) {
    var s = 20261203;
    function rnd() { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; }
    var alfas = [9, 12, 20];
    for (var i = 0; i < 110; i++) {
      var x = 46 + rnd() * 750, y = 60 + rnd() * 488, r = 0.3 + rnd() * 0.75, p = rnd();
      if (x > 196 && x < 646 && y > 250 && y < 482) continue;
      var c = p > 0.9 ? COR.neon : (p > 0.76 ? COR.ouroClaro : COR.marfim);
      d.circulo(x, y, r, c, true, 0, alfas[Math.floor(rnd() * alfas.length)]);
    }
  }

  function crachaLogo(d, logo, semPlaca) {
    var cx = 156, cy = 502, w = 124, h = 44, x = cx - w / 2, y = cy - h / 2;
    if (!semPlaca) {
      d.caminho(caminhoArredondado(x, y, w, h, 9), COR.fundoTopo, 0, true, 96);
      d.caminho(caminhoArredondado(x, y, w, h, 9), COR.ouro, 0.9, false, 100);
      d.caminho(caminhoArredondado(x + 3, y + 3, w - 6, h - 6, 7), COR.ouroClaro, 0.25, false, 45);
    }
    if (!logo) return;
    var lw = 88, lh = lw * logo.h / logo.w;
    d.op('q ' + num(lw) + ' 0 0 ' + num(lh) + ' ' + num(cx - lw / 2) + ' ' + num(cy - lh / 2) + ' cm /ImLogo Do Q');
  }

  function poligonoGradiente(d, pts, a, b, alpha, N) {
    var xs = pts.map(function (p) { return p[0]; }), ys = pts.map(function (p) { return p[1]; });
    var x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs);
    var y0 = Math.min.apply(null, ys), y1 = Math.max.apply(null, ys);
    var caminho = pts.map(function (p, i) { return num(p[0]) + ' ' + num(p[1]) + (i ? ' l' : ' m'); }).join(' ') + ' h';
    N = N || 44;
    for (var i = 0; i < N; i++) {
      var t = (i + 0.5) / N;
      var c = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
      d.op('q ' + (alpha ? '/GS' + alpha + ' gs ' : '') + num(x0 + (x1 - x0) * i / N) + ' ' + num(y0 - 2) + ' ' +
        num((x1 - x0) / N + 0.8) + ' ' + num(y1 - y0 + 4) + ' re W n ' + fill(c) + ' ' + caminho + ' f Q');
    }
  }

  function bruma(d, cx, cy, r, c) {
    var passos = [[1, 9], [0.8, 9], [0.62, 9], [0.46, 12], [0.3, 12], [0.18, 20]];
    for (var i = 0; i < passos.length; i++) d.circulo(cx, cy, r * passos[i][0], c, true, 0, passos[i][1]);
  }

  function leques(d) {
    var q = QUADRO;
    var cantos = [
      [q.x + 16, q.y + 16, 278], [842 - q.x - 16, q.y + 16, 187],
      [q.x + 16, 595 - q.y - 16, 7], [842 - q.x - 16, 595 - q.y - 16, 107]
    ];
    cantos.forEach(function (c) {
      for (var i = 0; i <= 6; i++) {
        var a = (c[2] + i * 12.4) * Math.PI / 180;
        d.linha(c[0], c[1], c[0] + Math.cos(a) * 46, c[1] + Math.sin(a) * 46, COR.ouro, 0.3, 42);
      }
      d.circulo(c[0], c[1], 1.8, COR.ouro, true, 0, 65);
    });
  }

  function cunhas(d) {
    var q = QUADRO, alt = 92, lar = 148;
    var esq = [[q.x, q.y], [q.x + lar, q.y], [q.x, q.y + alt]];
    var dir = [[842 - q.x - lar, q.y], [842 - q.x, q.y], [842 - q.x, q.y + alt]];
    poligonoGradiente(d, esq, COR.neonQuente, COR.neon, 55, 140);
    poligonoGradiente(d, dir, COR.neon, COR.neonQuente, 55, 140);
    d.linha(q.x + lar * 0.62, q.y, q.x, q.y + alt * 0.62, COR.marfim, 0.3, 25);
    d.linha(842 - q.x - lar * 0.62, q.y, 842 - q.x, q.y + alt * 0.62, COR.marfim, 0.3, 25);
    d.linha(q.x + lar * 0.34, q.y, q.x, q.y + alt * 0.34, COR.marfim, 0.3, 20);
    d.linha(842 - q.x - lar * 0.34, q.y, 842 - q.x, q.y + alt * 0.34, COR.marfim, 0.3, 20);
  }

  function faixaMedalha(d) {
    var cx = 690, topo = 554, base = 506;
    poligonoGradiente(d, [[cx - 26, base], [cx + 26, base], [cx + 26, topo], [cx - 26, topo]], COR.neon, COR.neonQuente, 100, 26);
    poligonoGradiente(d, [[cx - 26, base], [cx + 26, base], [cx + 26, 466], [cx + 9, 478], [cx, 466], [cx - 9, 478], [cx - 26, 466]],
      COR.neon, COR.neonQuente, 100, 26);
    d.circulo(cx, base - 2, 35, COR.ouroEscuro, true, 0, 100);
    d.circulo(cx, base - 2, 33, COR.fundoTopo, true, 0, 100);
    d.circulo(cx, base - 2, 33, COR.ouro, false, 2.6, 100);
    d.circulo(cx, base - 2, 27, COR.ouro, false, 0.7, 85);
    d.texto('AI EDU', cx, base + 7, { fonte: 'Times-Bold', tamanho: 10.4, track: 0.2, cor: COR.ouroClaro });
    d.texto('BEST AWARD', cx, base - 4, { fonte: 'Helvetica', tamanho: 4.4, track: 1, cor: COR.ouroFosco });
    for (var s = 0; s < 3; s++) d.estrela(cx + (s - 1) * 10, base - 15, 3.6, COR.ouroClaro, 5, 100);
  }

  function faixaTitulo(d, cy, txt) {
    var x0 = 306, x1 = 536, y0 = cy - 12, y1 = cy + 12;
    poligonoGradiente(d, [[x0 + 12, y0], [x1, y0], [x1 - 12, y1], [x0, y1]], COR.neon, COR.neonQuente, 96, 60);
    d.texto(txt, 421, cy - 3.2, { fonte: 'Helvetica', tamanho: 9, track: 1.4, cor: COR.marfim });
  }

  function diamantes(d, cx, y) {
    var padrao = [
      { dx: -56, r: 8, c: COR.ouro, cheio: false },
      { dx: -28, r: 5.6, c: COR.neonQuente, cheio: true },
      { dx: 0, r: 8.4, c: COR.ouroClaro, cheio: true },
      { dx: 28, r: 5.6, c: COR.neon, cheio: true },
      { dx: 56, r: 8, c: COR.ouro, cheio: false }
    ];
    padrao.forEach(function (p) {
      var pts = [[cx + p.dx, y + p.r], [cx + p.dx + p.r, y], [cx + p.dx, y - p.r], [cx + p.dx - p.r, y]];
      d.poligono(pts, p.c, true, 0, p.cheio ? 100 : 0);
      if (!p.cheio) d.poligono(pts, p.c, false, 0, 90);
    });
  }

  function floreio(d, x, y, dir) {
    var s = dir;
    d.linha(x, y, x + 14 * s, y, COR.ouro, 0.35, 45);
    var px = x + 14 * s, op = 'q ' + stroke(COR.ouro) + ' 0.5 w 1 j 1 J ' + num(px) + ' ' + num(y) + ' m ';
    for (var i = 0; i < 3; i++) {
      var amp = 6 - i * 1.8, comp = 7 - i;
      op += num(px + comp * s) + ' ' + num(y + amp) + ' ' + num(px + comp * 2 * s) + ' ' + num(y - amp) + ' ' +
        num(px + comp * 2.7 * s) + ' ' + num(y) + ' c ';
      px += comp * 2.7 * s;
    }
    d.op(op + 'S Q');
    d.circulo(px, y, 1.3, COR.ouro, true, 0, 70);
  }

  function assinaturas(d, semLinha) {
    var duplas = [
      { cx: 322, rotulo: 'DIREÇÃO ACADÊMICA' },
      { cx: 506, rotulo: 'COORDENAÇÃO DE CURSOS' }
    ];
    duplas.forEach(function (s) {
      d.assinar(s.cx, 186, 19, COR.marfim, 92);
      if (!semLinha) d.linha(s.cx - 66, 178, s.cx + 66, 178, COR.ouro, 0.55, 70);
      d.texto(s.rotulo, s.cx, 164, { fonte: 'Helvetica', tamanho: 6.4, track: 2, cor: COR.ouroFosco });
    });
  }

  function rodapeCentro(d, opts) {
    d.texto('aiedu.com.br', 421, 126, { fonte: 'Helvetica-Bold', tamanho: 8.4, track: 1.4, cor: COR.marfim, alpha: 92 });
    d.texto('Emitido em ' + opts.data + ' · Código ' + opts.codigo, 421, 112,
      { fonte: 'Helvetica', tamanho: 6.2, track: 0.4, cor: COR.ouroFosco, alpha: 85 });
    d.texto('Autenticidade verificável em aiedu.com.br', 421, 100,
      { fonte: 'Helvetica', tamanho: 5.2, track: 1.1, cor: COR.ouroFosco, alpha: 70 });
  }

  function moldura(d, opts) {
    var q = QUADRO, geral = opts.variante === 'geral';
    d.op('q 0 0 842 595 re W n /Sfundo sh Q');
    d.op('q 0 0 842 595 re W n /Shalo sh Q');
    estrelasFundo(d);
    cunhas(d);
    tracoGradiente(d, q.x, q.y, q.w, q.h, q.r, 0.9, 100);
    d.caminho(caminhoArredondado(q.x + 8, q.y + 8, q.w - 16, q.h - 16, q.r - 4), COR.ouro, 0.55, false, 85);
    d.caminho(caminhoArredondado(q.x + 12, q.y + 12, q.w - 24, q.h - 24, q.r - 6), COR.ouroClaro, 0.25, false, 45);
    if (geral) d.caminho(caminhoArredondado(q.x + 16, q.y + 16, q.w - 32, q.h - 32, q.r - 8), COR.neon, 0.25, false, 32);
    leques(d);
  }

  function codigoAuto(s) {
    var h = 5381, i;
    for (i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
    var base = '0123456789ABCDEFGHJKLMNPQRSTUVWXYZ', out = '';
    for (i = 0; i < 8; i++) { out += base.charAt(h % base.length); h = Math.floor(h / base.length); }
    return 'AIEDU-' + out.slice(0, 4) + '-' + out.slice(4);
  }

  function finais(d, opts) {
    d.linha(421 - 112, 92, 421 - 13, 92, COR.ouroEscuro, 0.5, 70);
    d.linha(421 + 13, 92, 421 + 112, 92, COR.ouroEscuro, 0.5, 70);
    d.poligono([[421, 95], [424, 92], [421, 89], [418, 92]], COR.ouro, true, 0, 88);
    d.texto('Código de verificação ' + opts.codigo, 421, 78, { fonte: 'Helvetica', tamanho: 7.4, track: 0.9, cor: COR.textoSutil });
    d.texto('Autenticidade verificável em aiedu.com.br', 421, 66, { fonte: 'Helvetica', tamanho: 6.8, track: 0.5, cor: COR.ouroFosco, alpha: 80 });
  }

  /* ============================================================
     Arte fixa do certificado
     O desenho (fundo, marco, medalha, faixas) é renderizado uma vez
     em canvas e embutido no PDF como imagem JPEG. Só os dados do
     aluno (título, nome, curso, datas, assinaturas, rodapé) são
     texto vetorial sobre a arte.
     ============================================================ */
  var ARTE_ESCALA = 2, ARTE_FABRICA = null;

  function definirCanvas(fn) { ARTE_FABRICA = fn; }

  function fabricaCanvas() {
    if (ARTE_FABRICA) return ARTE_FABRICA;
    if (typeof document !== 'undefined' && document.createElement) {
      return function (w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
    }
    return null;
  }

  function jpegDoCanvas(c) {
    try {
      if (typeof c.toBuffer === 'function') {
        var b = c.toBuffer('image/jpeg', 95);
        if (b && b.length) return new Uint8Array(b);
      }
      if (typeof c.toDataURL === 'function') {
        var u = c.toDataURL('image/jpeg', 0.95), corte = u.indexOf(',');
        if (corte < 0) return null;
        var cru = atob(u.slice(corte + 1)), saida = new Uint8Array(cru.length);
        for (var i = 0; i < cru.length; i++) saida[i] = cru.charCodeAt(i);
        return saida.length ? saida : null;
      }
    } catch (e) { /* canvas sem suporte a JPEG */ }
    return null;
  }

  var arteCache = {};

  function arteDoCertificado(variante) {
    var chave = variante === 'geral' ? 'geral' : 'curso';
    if (arteCache[chave]) return arteCache[chave];
    var fabrica = fabricaCanvas();
    if (!fabrica) return null;
    var c;
    try { c = fabrica(842 * ARTE_ESCALA, 595 * ARTE_ESCALA); } catch (e) { return null; }
    if (!c) return null;
    var ctx = c.getContext && c.getContext('2d');
    if (!ctx) return null;
    if (ctx.setTransform) ctx.setTransform(ARTE_ESCALA, 0, 0, ARTE_ESCALA, 0, 0);
    try { desenharArte(ctx, variante); } catch (e) { return null; }
    var jpeg = jpegDoCanvas(c);
    if (!jpeg) return null;
    arteCache[chave] = { w: 842 * ARTE_ESCALA, h: 595 * ARTE_ESCALA, jpeg: jpeg };
    return arteCache[chave];
  }

  function desenharArte(ctx, variante) {
    var W = 842, H = 595, geral = variante === 'geral';
    var OURO = '#c9a44c', OURO_CLARO = '#f7e7bb', OURO_ESCURO = '#7d5f27';
    var NEON = '#a23cff', QUENTE = '#ff2d8a', LARANJA = '#ff7a18';
    var semente = 20261206;
    function rnd() { semente = (semente * 1103515245 + 12345) % 2147483648; return semente / 2147483648; }
    function rrect(x, y, w, h, r) {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y); ctx.arcTo(x + w, y, x + w, y + r, r);
      ctx.lineTo(x + w, y + h - r); ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
      ctx.lineTo(x + r, y + h); ctx.arcTo(x, y + h, x, y + h - r, r);
      ctx.lineTo(x, y + r); ctx.arcTo(x, y, x + r, y, r);
      ctx.closePath();
    }
    function ouroGrad(x0, y0, x1, y1) {
      var g = ctx.createLinearGradient(x0, y0, x1, y1);
      g.addColorStop(0, '#a9822f'); g.addColorStop(0.22, '#f3dea2');
      g.addColorStop(0.5, '#c9a44c'); g.addColorStop(0.76, '#f7e7bb'); g.addColorStop(1, '#94712c');
      return g;
    }
    function nebulosa(x, y, r, c0, c1) {
      var g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, c0); g.addColorStop(0.55, c1); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    function estrela(x, y, raio, pontas) {
      pontas = pontas || 5;
      ctx.beginPath();
      for (var i = 0; i < pontas * 2; i++) {
        var r = i % 2 ? raio * 0.42 : raio, a = -Math.PI / 2 + i * Math.PI / pontas;
        var px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
        if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
      }
      ctx.closePath(); ctx.fill();
    }

    /* fundo */
    var bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#170819'); bg.addColorStop(0.5, '#0a0410'); bg.addColorStop(1, '#020004');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

    nebulosa(200, 90, 430, 'rgba(255,122,24,0.13)', 'rgba(255,122,24,0.035)');
    nebulosa(670, 70, 400, 'rgba(255,45,138,0.13)', 'rgba(255,45,138,0.03)');
    nebulosa(421, 610, 520, 'rgba(162,60,255,0.17)', 'rgba(162,60,255,0.04)');
    nebulosa(421, 300, 330, 'rgba(255,255,255,0.045)', 'rgba(255,255,255,0.012)');

    /* estrelas */
    var i, x, y, r, p;
    for (i = 0; i < 150; i++) {
      x = 30 + rnd() * 782; y = 22 + rnd() * 551; r = 0.35 + rnd() * 1.05; p = rnd();
      if (x > 250 && x < 600 && y > 120 && y < 330) continue;
      ctx.globalAlpha = 0.16 + rnd() * 0.5;
      ctx.fillStyle = p > 0.9 ? QUENTE : (p > 0.72 ? OURO_CLARO : '#ffffff');
      ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.fill();
    }
    ctx.globalAlpha = 1;

    /* grão fino (evita banding do gradiente) */
    for (i = 0; i < 7000; i++) {
      x = rnd() * W; y = rnd() * H;
      ctx.globalAlpha = 0.02 + rnd() * 0.045;
      ctx.fillStyle = rnd() > 0.5 ? '#ffffff' : '#000000';
      ctx.fillRect(x, y, 0.7, 0.7);
    }
    ctx.globalAlpha = 1;

    /* vinheta */
    var vg = ctx.createRadialGradient(421, 290, 190, 421, 290, 540);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.5)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);

    /* marco */
    var q = { x: 34, y: 32, w: 774, h: 531, r: 24 };
    var yb = q.y + q.h;

    ctx.save();
    ctx.shadowColor = 'rgba(255,45,138,0.45)'; ctx.shadowBlur = 26;
    ctx.lineWidth = 1.6; ctx.strokeStyle = ouroGrad(q.x, q.y, q.x + q.w, yb);
    rrect(q.x, q.y, q.w, q.h, q.r); ctx.stroke();
    ctx.restore();

    ctx.lineWidth = 0.6; ctx.strokeStyle = 'rgba(247,231,187,0.72)';
    rrect(q.x + 7, q.y + 7, q.w - 14, q.h - 14, q.r - 4); ctx.stroke();
    ctx.lineWidth = 0.4; ctx.strokeStyle = 'rgba(201,164,76,0.55)';
    rrect(q.x + 12, q.y + 12, q.w - 24, q.h - 24, q.r - 6); ctx.stroke();

    if (geral) {
      var gn = ctx.createLinearGradient(q.x, 0, q.x + q.w, 0);
      gn.addColorStop(0, LARANJA); gn.addColorStop(0.5, QUENTE); gn.addColorStop(1, NEON);
      ctx.globalAlpha = 0.5; ctx.lineWidth = 0.5; ctx.strokeStyle = gn;
      rrect(q.x + 17, q.y + 17, q.w - 34, q.h - 34, q.r - 8); ctx.stroke();
      ctx.globalAlpha = 1;
    }

    /* leques nos cantos */
    function leque(lx, ly, sx, sy) {
      ctx.save(); ctx.translate(lx, ly); ctx.scale(sx, sy);
      ctx.lineWidth = 0.35; ctx.strokeStyle = 'rgba(201,164,76,0.5)';
      for (var k = 0; k <= 7; k++) {
        var a = k * (Math.PI / 2) / 7;
        ctx.beginPath(); ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * 46, Math.sin(a) * 46); ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(201,164,76,0.28)';
      ctx.beginPath(); ctx.arc(0, 0, 46, 0, Math.PI / 2); ctx.stroke();
      ctx.fillStyle = 'rgba(247,231,187,0.85)';
      ctx.beginPath(); ctx.arc(0, 0, 1.7, 0, 6.2832); ctx.fill();
      ctx.restore();
    }
    leque(q.x + 15, q.y + 15, 1, 1);
    leque(q.x + q.w - 15, q.y + 15, -1, 1);
    leque(q.x + 15, yb - 15, 1, -1);
    leque(q.x + q.w - 15, yb - 15, -1, -1);

    /* cunhas de cor no rodapé */
    var cunhaL = ctx.createLinearGradient(q.x, yb, q.x + 148, yb - 92);
    cunhaL.addColorStop(0, QUENTE); cunhaL.addColorStop(1, NEON);
    ctx.globalAlpha = 0.6; ctx.fillStyle = cunhaL;
    ctx.beginPath(); ctx.moveTo(q.x, yb); ctx.lineTo(q.x, yb - 92); ctx.lineTo(q.x + 148, yb); ctx.closePath(); ctx.fill();
    var cunhaR = ctx.createLinearGradient(q.x + q.w, yb, q.x + q.w - 148, yb - 92);
    cunhaR.addColorStop(0, QUENTE); cunhaR.addColorStop(1, NEON);
    ctx.fillStyle = cunhaR;
    ctx.beginPath(); ctx.moveTo(q.x + q.w, yb); ctx.lineTo(q.x + q.w, yb - 92); ctx.lineTo(q.x + q.w - 148, yb); ctx.closePath(); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = 'rgba(201,164,76,0.55)'; ctx.lineWidth = 0.5;
    ctx.beginPath();
    ctx.moveTo(q.x, yb - 92); ctx.lineTo(q.x + 148, yb);
    ctx.moveTo(q.x + q.w, yb - 92); ctx.lineTo(q.x + q.w - 148, yb);
    ctx.stroke();

    /* placa da logo (topo esquerdo) */
    var pl = { x: 94, y: 71, w: 124, h: 44 };
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.65)'; ctx.shadowBlur = 16; ctx.shadowOffsetY = 3;
    ctx.fillStyle = 'rgba(11,4,16,0.9)'; rrect(pl.x, pl.y, pl.w, pl.h, 9); ctx.fill();
    ctx.restore();
    ctx.lineWidth = 1; ctx.strokeStyle = ouroGrad(pl.x, pl.y, pl.x + pl.w, pl.y + pl.h);
    rrect(pl.x, pl.y, pl.w, pl.h, 9); ctx.stroke();
    ctx.lineWidth = 0.35; ctx.strokeStyle = 'rgba(247,231,187,0.45)';
    rrect(pl.x + 3, pl.y + 3, pl.w - 6, pl.h - 6, 7); ctx.stroke();

    /* medalha (topo direito) */
    var mx = 690, my = 92, mr = 36;
    var gf = ctx.createLinearGradient(mx - 24, 0, mx + 24, 0);
    gf.addColorStop(0, '#9e1b52'); gf.addColorStop(0.5, QUENTE); gf.addColorStop(1, '#7a28c4');
    ctx.fillStyle = gf;
    ctx.beginPath();
    ctx.moveTo(mx - 24, 0); ctx.lineTo(mx + 24, 0); ctx.lineTo(mx + 24, my + 20);
    ctx.lineTo(mx, my + 8); ctx.lineTo(mx - 24, my + 20); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(201,164,76,0.7)'; ctx.lineWidth = 0.45;
    ctx.beginPath();
    ctx.moveTo(mx - 24, 0); ctx.lineTo(mx - 24, my + 20);
    ctx.moveTo(mx + 24, 0); ctx.lineTo(mx + 24, my + 20);
    ctx.moveTo(mx - 8, 0); ctx.lineTo(mx - 8, my + 26);
    ctx.moveTo(mx + 8, 0); ctx.lineTo(mx + 8, my + 26);
    ctx.stroke();

    ctx.save();
    ctx.shadowColor = 'rgba(201,164,76,0.5)'; ctx.shadowBlur = 16;
    for (i = 0; i < 48; i++) {
      var a0 = i * 2 * Math.PI / 48, a1 = (i + 0.55) * 2 * Math.PI / 48, a2 = (i + 1) * 2 * Math.PI / 48;
      ctx.beginPath();
      ctx.moveTo(mx + Math.cos(a0) * mr * 0.92, my + Math.sin(a0) * mr * 0.92);
      ctx.lineTo(mx + Math.cos(a1) * mr * 1.12, my + Math.sin(a1) * mr * 1.12);
      ctx.lineTo(mx + Math.cos(a2) * mr * 0.92, my + Math.sin(a2) * mr * 0.92);
      ctx.closePath();
      ctx.fillStyle = i % 2 ? OURO_ESCURO : ouroGrad(mx - mr, my - mr, mx + mr, my + mr);
      ctx.fill();
    }
    ctx.restore();

    ctx.beginPath(); ctx.arc(mx, my, mr * 0.9, 0, 6.2832);
    ctx.fillStyle = '#0a040e'; ctx.fill();
    ctx.lineWidth = 1.8; ctx.strokeStyle = ouroGrad(mx - mr, my - mr, mx + mr, my + mr); ctx.stroke();
    ctx.beginPath(); ctx.arc(mx, my, mr * 0.82, 0, 6.2832);
    ctx.lineWidth = 0.5; ctx.strokeStyle = 'rgba(247,231,187,0.85)'; ctx.stroke();
    ctx.beginPath(); ctx.arc(mx, my, mr * 0.76, 0, 6.2832);
    ctx.lineWidth = 0.5; ctx.strokeStyle = 'rgba(201,164,76,0.6)'; ctx.stroke();

    var gm = ctx.createRadialGradient(mx, my - mr * 0.3, 2, mx, my, mr * 0.74);
    gm.addColorStop(0, '#251126'); gm.addColorStop(1, '#06020a');
    ctx.beginPath(); ctx.arc(mx, my, mr * 0.72, 0, 6.2832); ctx.fillStyle = gm; ctx.fill();

    ctx.fillStyle = 'rgba(247,231,187,0.8)';
    for (i = 0; i < 16; i++) {
      var ang = i * Math.PI * 2 / 16;
      ctx.beginPath(); ctx.arc(mx + Math.cos(ang) * mr * 0.86, my + Math.sin(ang) * mr * 0.86, 0.7, 0, 6.2832); ctx.fill();
    }

    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = ouroGrad(mx - mr * 0.5, 0, mx + mr * 0.5, 0);
    ctx.font = 'bold ' + Math.round(mr * 0.4) + 'px Georgia, "Times New Roman", serif';
    ctx.fillText('AI EDU', mx, my + mr * 0.06);
    ctx.fillStyle = OURO;
    for (i = 0; i < 3; i++) estrela(mx + (i - 1) * mr * 0.2, my - mr * 0.2, mr * 0.055, 5);
    ctx.font = 'bold ' + Math.round(mr * 0.155) + 'px Helvetica, Arial, sans-serif';
    ctx.fillStyle = OURO;
    ctx.fillText('CERTIFICADO', mx, my + mr * 0.44);

    /* faixa do subtítulo */
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(318, 181); ctx.lineTo(536, 181); ctx.lineTo(524, 205); ctx.lineTo(306, 205); ctx.closePath();
    var cb = ctx.createLinearGradient(306, 0, 536, 0);
    cb.addColorStop(0, LARANJA); cb.addColorStop(0.5, QUENTE); cb.addColorStop(1, NEON);
    ctx.shadowColor = 'rgba(255,45,138,0.45)'; ctx.shadowBlur = 16;
    ctx.fillStyle = cb; ctx.fill();
    ctx.restore();

    /* filetes sob o nome */
    ctx.lineWidth = 0.5; ctx.strokeStyle = 'rgba(201,164,76,0.6)';
    ctx.beginPath(); ctx.moveTo(261, 289); ctx.lineTo(581, 289); ctx.stroke();
    ctx.lineWidth = 0.3; ctx.strokeStyle = 'rgba(255,45,138,0.45)';
    ctx.beginPath(); ctx.moveTo(261, 291.5); ctx.lineTo(581, 291.5); ctx.stroke();

    /* diamantes */
    var diam = [[-56, 8, OURO, false], [-28, 5.6, QUENTE, true], [0, 8.4, OURO_CLARO, true], [28, 5.6, NEON, true], [56, 8, OURO, false]];
    ctx.textAlign = 'center';
    for (i = 0; i < diam.length; i++) {
      var ddx = 421 + diam[i][0], ddy = 363, dr = diam[i][1], dc = diam[i][2];
      ctx.beginPath();
      ctx.moveTo(ddx, ddy + dr); ctx.lineTo(ddx + dr, ddy); ctx.lineTo(ddx, ddy - dr); ctx.lineTo(ddx - dr, ddy);
      ctx.closePath();
      if (diam[i][3]) { ctx.fillStyle = dc; ctx.fill(); }
      else { ctx.lineWidth = 0.6; ctx.strokeStyle = dc; ctx.stroke(); }
    }

    /* linhas das assinaturas */
    ctx.lineWidth = 0.55; ctx.strokeStyle = 'rgba(201,164,76,0.7)';
    ctx.beginPath();
    ctx.moveTo(322 - 66, 417); ctx.lineTo(322 + 66, 417);
    ctx.moveTo(506 - 66, 417); ctx.lineTo(506 + 66, 417);
    ctx.stroke();

    /* filete do rodapé */
    ctx.strokeStyle = 'rgba(201,164,76,0.55)'; ctx.lineWidth = 0.45;
    ctx.beginPath();
    ctx.moveTo(421 - 112, 503); ctx.lineTo(421 - 13, 503);
    ctx.moveTo(421 + 13, 503); ctx.lineTo(421 + 112, 503);
    ctx.stroke();
    ctx.fillStyle = OURO;
    ctx.beginPath();
    ctx.moveTo(421, 506); ctx.lineTo(424, 503); ctx.lineTo(421, 500); ctx.lineTo(418, 503);
    ctx.closePath(); ctx.fill();
  }

  /* ============================================================
     Variante de curso
     ============================================================ */
  function titulosCert() {
    return (typeof window !== 'undefined' && window.TITULOS_CERT) || {};
  }

  function montarCurso(d, opts) {
    var arte = !!opts.arte;
    if (!arte) { moldura(d, opts); faixaMedalha(d); }
    crachaLogo(d, opts.logo, arte);

    d.texto('CERTIFICADO DE', 421, 492, { fonte: 'Times-Bold', tamanho: 24, track: 3, cor: COR.marfim });
    textoGradiente(d, 'CONCLUSÃO', 421, 432, 54, 'Times-Bold', 1.4);
    if (arte) d.texto('de conclusão', 421, 399, { fonte: 'Helvetica', tamanho: 9, track: 1.4, cor: COR.marfim });
    else faixaTitulo(d, 402, 'de conclusão');

    d.texto('ESTE CERTIFICADO É CONCEDIDO A', 421, 372,
      { fonte: 'Helvetica', tamanho: 6.6, track: 2.6, cor: COR.marfim, alpha: 88 });

    var nome = (opts.aluno || 'Aluno AI Edu').trim();
    var tamNome = 44;
    while (larguraTexto(nome, 'Times-Italic', tamNome) > 520 && tamNome > 20) tamNome -= 1;
    d.sombraTexto(nome, 421, 328, { fonte: 'Times-Italic', tamanho: tamNome, track: 0.4, cor: COR.marfim });
    if (!arte) {
      var meia = larguraTexto(nome, 'Times-Italic', tamNome) / 2 + 10;
      floreio(d, 421 - meia, 320, -1);
      floreio(d, 421 + meia, 320, 1);

      d.linha(421 - 160, 306, 421 + 160, 306, COR.ouro, 0.5, 55);
      d.linha(421 - 160, 303.5, 421 + 160, 303.5, COR.neonQuente, 0.3, 45);
    }

    d.texto('por ter concluído com êxito o curso de', 421, 288, { fonte: 'Times-Roman', tamanho: 12.2, cor: COR.texto, alpha: 92 });

    var curso = opts.curso || 'Trilha AI Edu';
    var tamCurso = 15.5;
    while (larguraTexto(curso, 'Times-Bold', tamCurso) > 540 && tamCurso > 9) tamCurso -= 0.5;
    d.texto(curso + ' da AI Edu', 421, 269, { fonte: 'Times-Bold', tamanho: tamCurso, track: 0.2, cor: COR.marfim });

    d.texto('CARGA HORÁRIA · ' + String(opts.cargaHoraria || '0H 00M').toUpperCase(), 421, 253,
      { fonte: 'Helvetica', tamanho: 6.2, track: 2, cor: COR.ouroFosco, alpha: 80 });

    if (!arte) diamantes(d, 421, 232);
    assinaturas(d, arte);
    rodapeCentro(d, opts);
  }

  /* ============================================================
     Variante geral (AI Edu)
     ============================================================ */
  function montarGeral(d, opts) {
    var arte = !!opts.arte;
    if (!arte) { moldura(d, opts); faixaMedalha(d); }
    crachaLogo(d, opts.logo, arte);

    d.texto('CERTIFICADO DE', 421, 492, { fonte: 'Times-Bold', tamanho: 24, track: 3, cor: COR.marfim });
    textoGradiente(d, 'FORMAÇÃO COMPLETA', 421, 434, 40, 'Times-Bold', 1);
    if (arte) d.texto('certificado geral', 421, 399, { fonte: 'Helvetica', tamanho: 9, track: 1.4, cor: COR.marfim });
    else faixaTitulo(d, 402, 'certificado geral');

    d.texto('ESTE CERTIFICADO É CONCEDIDO A', 421, 372,
      { fonte: 'Helvetica', tamanho: 6.6, track: 2.6, cor: COR.marfim, alpha: 88 });

    var nome = (opts.aluno || 'Aluno AI Edu').trim();
    var tamNome = 44;
    while (larguraTexto(nome, 'Times-Italic', tamNome) > 520 && tamNome > 20) tamNome -= 1;
    d.sombraTexto(nome, 421, 328, { fonte: 'Times-Italic', tamanho: tamNome, track: 0.4, cor: COR.marfim });
    if (!arte) {
      var meia = larguraTexto(nome, 'Times-Italic', tamNome) / 2 + 10;
      floreio(d, 421 - meia, 320, -1);
      floreio(d, 421 + meia, 320, 1);

      d.linha(421 - 160, 306, 421 + 160, 306, COR.ouro, 0.5, 55);
      d.linha(421 - 160, 303.5, 421 + 160, 303.5, COR.neonQuente, 0.3, 45);
    }

    d.texto('por ter concluído com êxito todas as trilhas da', 421, 288,
      { fonte: 'Times-Roman', tamanho: 11.5, cor: COR.texto, alpha: 92 });
    d.texto('Plataforma AI Edu', 421, 269, { fonte: 'Times-Bold', tamanho: 15, cor: COR.marfim });
    d.texto((opts.totalAulas || 0) + ' AULAS · ' + String(opts.cargaHoraria || '0H').toUpperCase() + ' DE FORMAÇÃO', 421, 253,
      { fonte: 'Helvetica', tamanho: 6.2, track: 2, cor: COR.ouroFosco, alpha: 80 });

    if (!arte) diamantes(d, 421, 232);
    assinaturas(d, arte);
    rodapeCentro(d, opts);
  }

  /* ============================================================
     Escritor de PDF
     ============================================================ */
  function montarPDF(opts) {
    opts = opts || {};
    if (!opts.codigo) opts.codigo = codigoAuto((opts.aluno || 'aluno') + (opts.variante || 'curso'));
    var arte = opts.arte || arteDoCertificado(opts.variante === 'geral' ? 'geral' : 'curso');
    var o = Object.assign({}, opts, { arte: arte });
    var d = new Desenho();
    if (o.variante === 'geral') montarGeral(d, o);
    else montarCurso(d, o);
    var conteudo = d.chama() + '\n';
    if (arte) conteudo = 'q 842 0 0 595 0 0 cm /ImArte Do Q\n' + conteudo;

    var objetos = [];
    function obj(head, stream) { objetos.push({ head: head, stream: stream }); }

    obj('<< /Type /Catalog /Pages 2 0 R >>');
    obj('<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
    obj('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 842 595] ' +
      '/Resources << /Font << /F1 5 0 R /F2 6 0 R /F3 7 0 R /F4 8 0 R /F5 9 0 R >> ' +
      ((opts.logo || arte) ? '/XObject << ' + (arte ? '/ImArte __ARTE__ 0 R ' : '') +
        (opts.logo ? '/ImLogo 10 0 R ' : '') + '>> ' : '') +
      '/Shading << /Sfundo 11 0 R /Shalo 12 0 R /Sgrad1 __GRAD1__ 0 R /Sgrad2 __GRAD2__ 0 R >> __EXTG__ >> ' +
      '/Contents 4 0 R >>');
    obj('<<', conteudo);

    obj('<< /Type /Font /Subtype /Type1 /BaseFont /Times-Roman /Encoding /WinAnsiEncoding >>');
    obj('<< /Type /Font /Subtype /Type1 /BaseFont /Times-Bold /Encoding /WinAnsiEncoding >>');
    obj('<< /Type /Font /Subtype /Type1 /BaseFont /Times-Italic /Encoding /WinAnsiEncoding >>');
    obj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
    obj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');

    if (opts.logo) {
      obj('<< /Type /XObject /Subtype /Image /Width ' + opts.logo.w + ' /Height ' + opts.logo.h +
        ' /ColorSpace /DeviceRGB /BitsPerComponent 8' + (opts.logo.alpha ? ' /SMask __SMASK__ 0 R' : ''), opts.logo.rgb);
    }

    if (arte) {
      var nArte = objetos.length + 1;
      obj('<< /Type /XObject /Subtype /Image /Width ' + arte.w + ' /Height ' + arte.h +
        ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode', arte.jpeg);
      objetos[2].head = objetos[2].head.replace('__ARTE__', String(nArte));
    }

    var t0 = cor('#0d0514'), t1 = cor('#010003');
    obj('<< /ShadingType 2 /ColorSpace /DeviceRGB /Coords [0 0 0 595] /Extend [true true] ' +
      '/Function << /FunctionType 2 /Domain [0 1] /C0 [' + num(t0[0]) + ' ' + num(t0[1]) + ' ' + num(t0[2]) + '] /C1 [' + num(t1[0]) + ' ' + num(t1[1]) + ' ' + num(t1[2]) + '] /N 1 >> >>');
    var h0 = cor('#2a1135'), h1 = cor('#07030b');
    obj('<< /ShadingType 3 /ColorSpace /DeviceRGB /Coords [421 430 0 421 430 330] /Extend [true false] ' +
      '/Function << /FunctionType 2 /Domain [0 1] /C0 [' + num(h0[0]) + ' ' + num(h0[1]) + ' ' + num(h0[2]) + '] /C1 [' + num(h1[0]) + ' ' + num(h1[1]) + ' ' + num(h1[2]) + '] /N 1 >> >>');

    var usados = {};
    (conteudo.match(/\/GS(\d+) gs/g) || []).forEach(function (m) { usados[m.replace(/\D/g, '')] = true; });
    var entradasGS = '';
    Object.keys(usados).map(Number).sort(function (a, b) { return a - b; }).forEach(function (v) {
      obj('<< /Type /ExtGState /ca ' + (v / 100) + ' /CA ' + (v / 100) + ' >>');
      entradasGS += '/GS' + v + ' ' + objetos.length + ' 0 R ';
    });
    objetos[2].head = objetos[2].head.replace('__EXTG__', '/ExtGState << ' + entradasGS + '>> ');

    obj('<< /Title ' + strPDF(opts.tituloDoc || 'Certificado AI Edu') + ' /Author ' + strPDF('AI Edu') +
      ' /Creator ' + strPDF('AI Edu') + ' /Producer ' + strPDF('AI Edu') + ' >>');
    var infoObj = objetos.length;

    if (opts.logo && opts.logo.alpha) {
      var alfaNum = objetos.length + 1;
      obj('<< /Type /XObject /Subtype /Image /Width ' + opts.logo.w + ' /Height ' + opts.logo.h +
        ' /ColorSpace /DeviceGray /BitsPerComponent 8', opts.logo.alpha);
      objetos[9].head = objetos[9].head.replace('__SMASK__', String(alfaNum));
    }

    [{ ref: '__GRAD1__', largura: 8.409 }, { ref: '__GRAD2__', largura: 14.208 }].forEach(function (g) {
      var n = objetos.length + 1;
      obj('<< /ShadingType 2 /ColorSpace /DeviceRGB /Coords [0 0 ' + g.largura + ' 0] /Extend [true true] ' +
        '/Function << /FunctionType 3 /Domain [0 1] /Functions [ ' +
        '<< /FunctionType 2 /Domain [0 1] /C0 [1 0.478 0.094] /C1 [1 0.176 0.541] /N 1 >> ' +
        '<< /FunctionType 2 /Domain [0 1] /C0 [1 0.176 0.541] /C1 [0.635 0.235 1] /N 1 >> ] ' +
        '/Bounds [0.5] /Encode [0 1 0 1] >> >>');
      objetos[2].head = objetos[2].head.replace(g.ref, String(n));
    });

    /* ---- serializar ---- */
    var partes = [], offset = 0;
    function add(x) {
      var b = typeof x === 'string' ? textoBytes(x) : x;
      partes.push(b); offset += b.length;
    }
    function textoBytes(s) { var a = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) a[i] = s.charCodeAt(i) & 255; return a; }

    add('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
    var deslocamentos = [];
    for (var i = 0; i < objetos.length; i++) {
      deslocamentos.push(offset);
      var o = objetos[i];
      add((i + 1) + ' 0 obj\n');
      if (o.stream != null) {
        var stream = typeof o.stream === 'string' ? textoBytes(o.stream) : o.stream;
        add(o.head + ' /Length ' + stream.length + ' >>\nstream\n');
        add(stream);
        add('\nendstream\nendobj\n');
      } else {
        add(o.head + '\nendobj\n');
      }
    }
    var inicioXref = offset;
    var n = objetos.length + 1;
    var xref = 'xref\n0 ' + n + '\n0000000000 65535 f \n';
    for (var k = 0; k < deslocamentos.length; k++) {
      xref += String(deslocamentos[k]).padStart(10, '0') + ' 00000 n \n';
    }
    add(xref);
    add('trailer\n<< /Size ' + n + ' /Root 1 0 R /Info ' + infoObj + ' 0 R >>\nstartxref\n' + inicioXref + '\n%%EOF\n');

    var total = 0;
    partes.forEach(function (p) { total += p.length; });
    var saida = new Uint8Array(total), pos = 0;
    partes.forEach(function (p) { saida.set(p, pos); pos += p.length; });
    return saida;
  }

  /* ============================================================
     Utilidades de navegador
     ============================================================ */
  function dataLonga(d) {
    var meses = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
    d = d || new Date();
    return d.getDate() + ' de ' + meses[d.getMonth()] + ' de ' + d.getFullYear();
  }

  function duracao(min) {
    min = Math.round(min || 0);
    var h = Math.floor(min / 60), m = min % 60;
    return h + 'h ' + String(m).padStart(2, '0') + 'm';
  }

  function slug(s) {
    return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'certificado';
  }

  function nomeArquivo(opts) {
    return (opts.variante === 'geral' ? 'certificado-geral-aiedu-' : 'certificado-aiedu-') + slug(opts.aluno || 'aluno') +
      (opts.variante === 'geral' ? '' : '-' + slug(opts.curso)) + '.pdf';
  }

  var logotipoCache = null;

  function carregarLogo(largura) {
    if (logotipoCache) return Promise.resolve(logotipoCache);
    largura = largura || 360;
    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.onload = function () {
        var h = Math.max(1, Math.round(largura * img.naturalHeight / img.naturalWidth));
        var c = document.createElement('canvas');
        c.width = largura; c.height = h;
        var ctx = c.getContext('2d');
        ctx.clearRect(0, 0, largura, h);
        ctx.drawImage(img, 0, 0, largura, h);
        var px = ctx.getImageData(0, 0, largura, h).data;
        var rgb = new Uint8Array(largura * h * 3);
        var alpha = new Uint8Array(largura * h);
        for (var i = 0, j = 0, a = 0; i < px.length; i += 4, j += 3, a++) {
          var op = px[i + 3] / 255;
          rgb[j] = Math.round(px[i] * op);
          rgb[j + 1] = Math.round(px[i + 1] * op);
          rgb[j + 2] = Math.round(px[i + 2] * op);
          alpha[a] = px[i + 3];
        }
        logotipoCache = { w: largura, h: h, rgb: rgb, alpha: alpha };
        resolve(logotipoCache);
      };
      img.onerror = function () { reject(new Error('Não foi possível carregar a logo oficial.')); };
      img.src = 'assets/logo-aiedu.png';
    });
  }

  function gerar(opts) {
    return carregarLogo().then(function (logo) {
      var o = Object.assign({}, opts, {
        logo: logo,
        data: opts.data || dataLonga(),
        cargaHoraria: opts.cargaHoraria || duracao(opts.cargaHorariaMin),
        tituloDoc: (opts.variante === 'geral' ? 'Certificado geral' : 'Certificado') + ' — ' + (opts.aluno || 'AI Edu')
      });
      return montarPDF(o);
    });
  }

  function baixar(opts) {
    return gerar(opts).then(function (bytes) {
      var blob = new Blob([bytes], { type: 'application/pdf' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = nomeArquivo(opts);
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
      return bytes;
    });
  }

  return {
    montarPDF: montarPDF,
    gerar: gerar,
    baixar: baixar,
    carregarLogo: carregarLogo,
    definirCanvas: definirCanvas,
    nomeArquivo: nomeArquivo,
    dataLonga: dataLonga,
    duracao: duracao,
    larguraTexto: larguraTexto
  };
});
