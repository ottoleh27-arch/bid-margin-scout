/* Quick bid check: the free calculator on the home page and the calculator pages.
   Runs entirely in the visitor's browser. Nothing is sent or stored. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.QC = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // "6,200", "$6200", " 46.50 " -> number. Anything unreadable is 0. Never negative.
  function num(s) {
    var t = String(s == null ? '' : s).replace(/[^0-9.]/g, '');
    var dot = t.indexOf('.');
    if (dot >= 0) t = t.slice(0, dot + 1) + t.slice(dot + 1).replace(/\./g, '');
    var n = parseFloat(t);
    if (!isFinite(n) || n < 0) return 0;
    return Math.min(n, 1e9);
  }

  function money(n) {
    if (!isFinite(n)) n = 0;
    var r = Math.round(Math.abs(n));
    var s = '$' + r.toLocaleString('en-US');
    return n < 0 && r > 0 ? '−' + s : s;
  }

  function pct(n) {
    if (!isFinite(n)) n = 0;
    return (Math.round(n * 1000) / 10).toFixed(1).replace(/\.0$/, '') + '%';
  }

  // Same verdict bands as the full app: 10% and up is worth bidding, 5% to 10% is thin.
  function verdict(margin, hasPrice) {
    if (!hasPrice) return { level: 'none', text: 'Enter your costs' };
    if (margin >= 0.10) return { level: 'good', text: 'Worth bidding' };
    if (margin >= 0.05) return { level: 'warn', text: 'Thin margin' };
    return { level: 'bad', text: 'Reprice or skip' };
  }

  // v: { mat, hrs, rate, sub, oth, oh, mode: 'margin'|'markup', pct, quote }  (all plain numbers)
  function calc(v) {
    var direct = v.mat + v.hrs * v.rate + v.sub + v.oth;
    var overhead = direct * (v.oh / 100);
    var cost = direct + overhead;
    var goal = v.mode === 'markup' ? Math.min(v.pct, 1000) / 100 : Math.min(v.pct, 95) / 100;
    var suggested = cost > 0 ? (v.mode === 'markup' ? cost * (1 + goal) : cost / (1 - goal)) : 0;
    var usingQuote = v.quote > 0;
    var price = usingQuote ? v.quote : suggested;
    var profit = price - cost;
    var margin = price > 0 ? profit / price : 0;
    var markup = cost > 0 ? profit / cost : 0;
    return {
      direct: direct, overhead: overhead, cost: cost, suggested: suggested, usingQuote: usingQuote,
      price: price, profit: profit, margin: margin, markup: markup,
      verdict: verdict(margin, price > 0 && cost > 0),
      gap: usingQuote ? suggested - v.quote : 0
    };
  }

  function sentence(v, r) {
    if (!(r.cost > 0)) return 'Enter your costs to see the price to quote and your profit.';
    if (r.usingQuote) {
      var s = 'At ' + money(r.price) + ' you keep ' + money(r.profit) + ' after overhead, a ' + pct(r.margin) + ' margin.';
      if (r.gap > 0.5) s += ' That is ' + money(r.gap) + ' below the price that reaches your goal of ' + money(r.suggested) + '.';
      else if (r.gap < -0.5) s += ' That is ' + money(-r.gap) + ' above the price that reaches your goal.';
      return s;
    }
    return 'Quote ' + money(r.price) + ' to keep ' + money(r.profit) + ' after overhead, a ' + pct(r.margin) + ' margin and a ' + pct(r.markup) + ' markup.';
  }

  var EXAMPLE = { mat: '6,200', hrs: '120', rate: '46.50', sub: '1,800', oth: '400', oh: '10', mode: 'margin', pct: '20', quote: '' };
  var BLANK = { mat: '', hrs: '', rate: '', sub: '', oth: '', oh: '10', mode: 'margin', pct: '20', quote: '' };

  function init(box) {
    if (!box || box.__qc) return;
    box.__qc = true;
    var $ = function (k) { return box.querySelector('[data-f="' + k + '"]'); };
    var O = function (k) { return box.querySelector('[data-o="' + k + '"]'); };
    var keys = ['mat', 'hrs', 'rate', 'sub', 'oth', 'oh', 'pct', 'quote'];

    function read() {
      var v = { mode: $('mode').value === 'markup' ? 'markup' : 'margin' };
      keys.forEach(function (k) { v[k] = num($(k).value); });
      return v;
    }
    function draw() {
      var v = read(), r = calc(v);
      O('cost').textContent = money(r.cost);
      O('price').textContent = r.price > 0 ? money(r.price) : '$0';
      O('profit').textContent = money(r.profit);
      O('margin').textContent = r.price > 0 && r.cost > 0 ? pct(r.margin) : '0%';
      O('markup').textContent = r.cost > 0 && r.price > 0 ? pct(r.markup) : '0%';
      O('priceLabel').textContent = r.usingQuote ? 'Your price' : 'Price to quote';
      var st = O('stamp'); st.textContent = r.verdict.text; st.className = 'qc-stamp ' + r.verdict.level;
      O('say').textContent = sentence(v, r);
      var hint = $('pct').parentNode.querySelector('.qc-unit');
      if (hint) hint.textContent = v.mode === 'markup' ? 'added on top of your cost' : 'of the price is your profit';
    }
    function fill(d) {
      keys.forEach(function (k) { $(k).value = d[k]; });
      $('mode').value = d.mode;
      draw();
    }
    box.addEventListener('input', draw);
    box.addEventListener('change', draw);
    var ex = box.querySelector('[data-act="example"]'), bl = box.querySelector('[data-act="blank"]');
    if (ex) ex.addEventListener('click', function () { fill(EXAMPLE); $('mat').focus(); });
    if (bl) bl.addEventListener('click', function () { fill(BLANK); $('mat').focus(); });
    draw();
  }

  function initAll() {
    var list = document.querySelectorAll('[data-qc]');
    for (var i = 0; i < list.length; i++) init(list[i]);
  }
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initAll);
    else initAll();
  }

  return { num: num, money: money, pct: pct, verdict: verdict, calc: calc, sentence: sentence, init: init, EXAMPLE: EXAMPLE };
});
