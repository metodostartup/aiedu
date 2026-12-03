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

  function cantosNeon(d) {
    // pirâmides em ameixa profunda com facetas e filetes de ouro
    var camadas = [
      { pts: [[22, 22], [300, 22], [22, 198]], c: cor('#240c2e'), a: 100 },
      { pts: [[22, 22], [228, 22], [22, 148]], c: cor('#3a1050'), a: 100 },
      { pts: [[22, 22], [156, 22], [22, 100]], c: cor('#561a6d'), a: 100 },
      { pts: [[22, 22], [104, 22], [22, 76]], c: COR.ouroEscuro, a: 100 },
      { pts: [[22, 22], [58, 22], [22, 44]], c: COR.ouroClaro, a: 100 }
    ];
    var luzes = [COR.ouro, COR.ouroClaro, COR.ouroClaro];
    for (var i = 0; i < camadas.length; i++) {
      d.poligono(camadas[i].pts, camadas[i].c, true, 0, camadas[i].a);
      d.poligono(camadas[i].pts.map(function (p) { return [842 - p[0], p[1]]; }), camadas[i].c, true, 0, camadas[i].a);
      if (i < 3) {
        var a = camadas[i].pts[1], b = camadas[i].pts[2];
        d.linha(a[0], a[1], b[0], b[1], luzes[i], 0.5, 55 + i * 15);
        d.linha(842 - a[0], a[1], 842 - b[0], b[1], luzes[i], 0.5, 55 + i * 15);
      }
    }
    d.linha(104, 22, 22, 76, COR.ouroClaro, 0.4, 70);
    d.linha(842 - 104, 22, 842 - 22, 76, COR.ouroClaro, 0.4, 70);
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

  function moldura(d, opts) {
    var geral = opts.variante === 'geral';
    d.op('q 0 0 842 595 re W n /Sfundo sh Q');
    d.op('q 0 0 842 595 re W n /Shalo sh Q');
    raios(d, 421, 40, 74, 820, COR.ouro, 9);
    cantosNeon(d);
    d.contorno(22, 22, 798, 551, COR.ouro, 0.8, 88);
    d.contorno(27, 27, 788, 541, COR.ouroEscuro, 0.35, 62);
    if (geral) d.contorno(31, 31, 780, 533, COR.neon, 0.3, 38);
  }

  function divisor(d, y, largura, c) {
    d.linha(421 - largura / 2, y, 421 - 7, y, c, 0.7, 85);
    d.linha(421 + 7, y, 421 + largura / 2, y, c, 0.7, 85);
    d.poligono([[421, y + 3.4], [425, y], [421, y - 3.4], [417, y]], c, true, 0, 100);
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
     Variante de curso
     ============================================================ */
  function titulosCert() {
    return (typeof window !== 'undefined' && window.TITULOS_CERT) || {};
  }

  function montarCurso(d, opts) {
    moldura(d, opts);
    var logo = opts.logo;
    var tt = titulosCert();

    if (logo) {
      var lw = 104, lh = lw * logo.h / logo.w;
      d.op('q ' + num(lw) + ' 0 0 ' + num(lh) + ' ' + num(421 - lw / 2) + ' 518 cm /ImLogo Do Q');
    }
    d.texto('PLATAFORMA DE INTELIGÊNCIA ARTIFICIAL', 421, 500,
      { fonte: 'Helvetica', tamanho: 5.4, track: 2.2, cor: COR.ouroFosco, alpha: 80 });

    medalha(d, 770, 496, 36);
    seloQualidade(d, 68, 496, 34);

    tituloScript(d, tt.certificado, 421, 450, 44, '/Sgrad1');
    cinta(d, 421, 398, 262, 20, 'DE CONCLUSÃO DE CURSO');

    d.texto('ESTE CERTIFICADO É CONFERIDO A', 421, 370,
      { fonte: 'Helvetica', tamanho: 6.4, track: 2.9, cor: COR.ouroFosco });

    var nome = (opts.aluno || 'Aluno AI Edu').trim();
    var tamNome = 33;
    while (larguraTexto(nome, 'Times-Bold', tamNome) > 600 && tamNome > 17) tamNome -= 1;
    d.sombraTexto(nome, 421, 330, { fonte: 'Times-Bold', tamanho: tamNome, track: 0.4, cor: COR.marfim });
    var linhaNome = Math.min(540, larguraTexto(nome, 'Times-Bold', tamNome) + 90);
    d.linha(421 - linhaNome / 2, 313, 421 + linhaNome / 2, 313, COR.ouro, 0.7, 70);

    d.texto('concluiu integralmente a trilha', 421, 288, { fonte: 'Times-Italic', tamanho: 10.2, cor: COR.texto });

    var curso = opts.curso || 'Trilha AI Edu';
    var tamCurso = 19;
    while (larguraTexto(curso, 'Times-Bold', tamCurso) > 600 && tamCurso > 12) tamCurso -= 0.5;
    d.texto(curso, 421, 258, { fonte: 'Times-Bold', tamanho: tamCurso, track: 0.3, cor: COR.ouro });

    d.texto('cumprindo todas as aulas e atividades propostas, com carga horária de ' + (opts.cargaHoraria || '0h 00m') + '.', 421, 235,
      { fonte: 'Times-Roman', tamanho: 9.4, cor: COR.texto, alpha: 96 });
    d.texto('Emitido em ' + opts.data + '.', 421, 217, { fonte: 'Times-Italic', tamanho: 9, cor: COR.textoSutil });

    selo(d, 421, 140, 34, false);

    d.assinar(232, 150, 20, COR.ouroClaro, 96);
    d.linha(168, 146, 296, 146, COR.ouro, 0.7, 75);
    d.texto('Direção Acadêmica', 232, 133, { fonte: 'Times-Italic', tamanho: 9.4, cor: COR.marfim });
    d.texto('LEO SILVA · FUNDADOR', 232, 120, { fonte: 'Helvetica', tamanho: 5.8, track: 1.3, cor: COR.ouroFosco, alpha: 85 });

    d.assinar(610, 150, 20, COR.ouroClaro, 96);
    d.linha(546, 146, 674, 146, COR.ouro, 0.7, 75);
    d.texto('Fundador · AI Edu', 610, 133, { fonte: 'Times-Italic', tamanho: 9.4, cor: COR.marfim });
    d.texto('LEO SILVA', 610, 120, { fonte: 'Helvetica', tamanho: 5.8, track: 1.3, cor: COR.ouroFosco, alpha: 85 });

    finais(d, opts);
  }

  /* ============================================================
     Variante geral (AI Edu)
     ============================================================ */
  function montarGeral(d, opts) {
    moldura(d, opts);
    var logo = opts.logo;
    var tt = titulosCert();

    if (logo) {
      var lw = 100, lh = lw * logo.h / logo.w;
      d.op('q ' + num(lw) + ' 0 0 ' + num(lh) + ' ' + num(421 - lw / 2) + ' 518 cm /ImLogo Do Q');
    }
    d.texto('CERTIFICADO OFICIAL', 421, 500,
      { fonte: 'Helvetica', tamanho: 5.4, track: 2.4, cor: COR.ouroFosco, alpha: 80 });

    medalha(d, 770, 496, 36);
    seloQualidade(d, 68, 496, 34);

    tituloScript(d, tt.formacao, 421, 452, 30, '/Sgrad2');
    cinta(d, 421, 404, 244, 20, 'CERTIFICADO GERAL');

    d.texto('EM INTELIGÊNCIA ARTIFICIAL', 421, 384,
      { fonte: 'Times-Italic', tamanho: 12.6, track: 3, cor: COR.ouro });

    for (var s = 0; s < 5; s++) {
      d.estrela(421 + (s - 2) * 22, 366, s === 2 ? 7 : 5.4, s === 2 ? COR.ouroClaro : COR.ouro, 5, 100);
    }
    divisor(d, 350, 300, COR.ouro);

    d.texto('CONFERIDO A', 421, 332, { fonte: 'Helvetica', tamanho: 6.4, track: 2.9, cor: COR.ouroFosco });

    var nome = (opts.aluno || 'Aluno AI Edu').trim();
    var tamNome = 35;
    while (larguraTexto(nome, 'Times-Bold', tamNome) > 610 && tamNome > 18) tamNome -= 1;
    d.sombraTexto(nome, 421, 292, { fonte: 'Times-Bold', tamanho: tamNome, track: 0.5, cor: COR.marfim });
    var linhaNome = Math.min(560, larguraTexto(nome, 'Times-Bold', tamNome) + 100);
    d.linha(421 - linhaNome / 2, 276, 421 + linhaNome / 2, 276, COR.ouro, 0.7, 70);

    var resumo = opts.resumo ||
      'por concluir todas as trilhas da plataforma AI Edu, cumprindo ' + (opts.totalAulas || 0) + ' aulas e ' + (opts.cargaHoraria || '0h') + ' de formação.';
    d.texto(resumo, 421, 255, { fonte: 'Times-Roman', tamanho: 10.2, cor: COR.texto, alpha: 96 });
    d.texto('Emitido em ' + opts.data + ', como reconhecimento de excelência na formação em inteligência artificial.', 421, 237,
      { fonte: 'Times-Italic', tamanho: 9.4, cor: COR.textoSutil });

    selo(d, 421, 138, 34, true);

    d.assinar(232, 150, 20, COR.ouroClaro, 96);
    d.linha(168, 146, 296, 146, COR.ouro, 0.7, 75);
    d.texto('Direção Acadêmica', 232, 133, { fonte: 'Times-Italic', tamanho: 9.4, cor: COR.marfim });
    d.texto('LEO SILVA · FUNDADOR', 232, 120, { fonte: 'Helvetica', tamanho: 5.8, track: 1.3, cor: COR.ouroFosco, alpha: 85 });

    d.assinar(610, 150, 20, COR.ouroClaro, 96);
    d.linha(546, 146, 674, 146, COR.ouro, 0.7, 75);
    d.texto('Fundador · AI Edu', 610, 133, { fonte: 'Times-Italic', tamanho: 9.4, cor: COR.marfim });
    d.texto('LEO SILVA', 610, 120, { fonte: 'Helvetica', tamanho: 5.8, track: 1.3, cor: COR.ouroFosco, alpha: 85 });

    finais(d, opts);
  }

  /* ============================================================
     Escritor de PDF
     ============================================================ */
  function montarPDF(opts) {
    opts = opts || {};
    if (!opts.codigo) opts.codigo = codigoAuto((opts.aluno || 'aluno') + (opts.variante || 'curso'));
    var d = new Desenho();
    if (opts.variante === 'geral') montarGeral(d, opts);
    else montarCurso(d, opts);
    var conteudo = d.chama() + '\n';

    var objetos = [];
    function obj(head, stream) { objetos.push({ head: head, stream: stream }); }

    obj('<< /Type /Catalog /Pages 2 0 R >>');
    obj('<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
    obj('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 842 595] ' +
      '/Resources << /Font << /F1 5 0 R /F2 6 0 R /F3 7 0 R /F4 8 0 R /F5 9 0 R >> ' +
      (opts.logo ? '/XObject << /ImLogo 10 0 R >> ' : '') +
      '/Shading << /Sfundo 11 0 R /Shalo 12 0 R /Sgrad1 __GRAD1__ 0 R /Sgrad2 __GRAD2__ 0 R >> ' +
      '/ExtGState << /GS9 13 0 R /GS12 14 0 R /GS20 15 0 R /GS38 16 0 R /GS45 17 0 R /GS55 18 0 R /GS60 19 0 R /GS62 20 0 R /GS70 21 0 R /GS75 22 0 R /GS80 23 0 R /GS85 24 0 R /GS88 25 0 R /GS92 26 0 R /GS96 27 0 R /GS100 28 0 R >> >> ' +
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

    var t0 = cor('#0d0514'), t1 = cor('#010003');
    obj('<< /ShadingType 2 /ColorSpace /DeviceRGB /Coords [0 0 0 595] /Extend [true true] ' +
      '/Function << /FunctionType 2 /Domain [0 1] /C0 [' + num(t0[0]) + ' ' + num(t0[1]) + ' ' + num(t0[2]) + '] /C1 [' + num(t1[0]) + ' ' + num(t1[1]) + ' ' + num(t1[2]) + '] /N 1 >> >>');
    var h0 = cor('#2a1135'), h1 = cor('#07030b');
    obj('<< /ShadingType 3 /ColorSpace /DeviceRGB /Coords [421 430 0 421 430 330] /Extend [true false] ' +
      '/Function << /FunctionType 2 /Domain [0 1] /C0 [' + num(h0[0]) + ' ' + num(h0[1]) + ' ' + num(h0[2]) + '] /C1 [' + num(h1[0]) + ' ' + num(h1[1]) + ' ' + num(h1[2]) + '] /N 1 >> >>');

    [9, 12, 20, 38, 45, 55, 60, 62, 70, 75, 80, 85, 88, 92, 96, 100].forEach(function (v) {
      obj('<< /Type /ExtGState /ca ' + (v / 100) + ' /CA ' + (v / 100) + ' >>');
    });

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
    nomeArquivo: nomeArquivo,
    dataLonga: dataLonga,
    duracao: duracao,
    larguraTexto: larguraTexto
  };
});
