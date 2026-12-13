/* Lawn and snow instant estimator. Prices come from SITE_CONFIG.pricing. */
(function () {
  'use strict';
  var cfg = window.SITE_CONFIG, P = cfg && cfg.pricing, D = window.VeyrDemo;
  var root = document.getElementById('estimate');
  if (!root || !P || !D) return;
  var season = 'lawn';
  var lotBox = root.querySelector('[data-lot-choices]');
  P.lotSizes.forEach(function (l, i) {
    var lab = document.createElement('label');
    lab.className = 'choice';
    lab.innerHTML = '<input type="radio" name="lot" value="' + l.id + '"' + (i === 1 ? ' checked' : '') + '><span><strong>' + D.esc(l.label) + '</strong></span>';
    lotBox.appendChild(lab);
  });

  function lot() { var c = root.querySelector('input[name=lot]:checked'); return P.lotSizes.filter(function (l) { return l.id === (c && c.value); })[0] || P.lotSizes[0]; }
  function checked(name, val) { var el = root.querySelector('input[name="' + name + '"][value="' + val + '"]'); return !!(el && el.checked); }
  function radio(name) { var el = root.querySelector('input[name=' + name + ']:checked'); return el ? el.value : ''; }

  // Pure calculation, exported for tests.
  function calc(state) {
    var L = P.lotSizes.filter(function (l) { return l.id === state.lot; })[0];
    var lines = [], total = 0, label = 'First month', note = P.note, summary = [];
    if (state.season === 'lawn') {
      if (state.mow) {
        var per = L.mow * (P.frequencyMultiplier[state.freq] || 1);
        var visits = state.freq === 'biweekly' ? 2.17 : 4.33;
        var month = per * visits;
        lines.push(['Mowing, ' + (state.freq === 'biweekly' ? 'every 2 weeks' : 'weekly'), D.money(per) + ' a visit']);
        total += month;
        summary.push('Mowing ' + (state.freq === 'biweekly' ? 'every 2 weeks' : 'weekly') + ' at ' + D.money(per) + ' a visit');
      }
      if (state.cleanup) { lines.push(['Seasonal cleanup (one time)', D.money(L.cleanup)]); total += L.cleanup; summary.push('Cleanup ' + D.money(L.cleanup)); }
      if (state.mulch) { lines.push(['Mulch and beds (one time)', D.money(L.mulch)]); total += L.mulch; summary.push('Mulch ' + D.money(L.mulch)); }
      if (!state.mow && !state.cleanup && !state.mulch) label = 'Pick at least one service';
      else if (!state.mow) label = 'One-time total';
    } else {
      var pct = state.corner ? Math.round(P.cornerLotSnowAdd * 100) : 0; // whole percent avoids float drift
      if (state.plan === 'season') {
        total = L.snowSeason * (100 + pct) / 100; label = 'Full season, December to March';
        lines.push(['Season contract', D.money(L.snowSeason)]);
      } else {
        total = L.snowStorm * (100 + pct) / 100; label = 'Per storm';
        lines.push(['Per-storm plowing', D.money(L.snowStorm)]);
      }
      if (state.corner) lines.push(['Corner lot (+' + Math.round(P.cornerLotSnowAdd * 100) + '%)', D.money(total - (state.plan === 'season' ? L.snowSeason : L.snowStorm))]);
      if (state.salt) lines.push(['Salt walks', 'Included']);
      summary.push((state.plan === 'season' ? 'Season snow contract ' : 'Per-storm plowing ') + D.money(total) + (state.corner ? ', corner lot' : '') + (state.salt ? ', salt walks' : ''));
    }
    lines.unshift(['Lot size', L.label]);
    return { total: Math.round(total), label: label, lines: lines, note: note, summary: summary.join('; '), lot: L.label };
  }

  function state() {
    return { season: season, lot: lot().id, mow: checked('svc[]', 'mow'), cleanup: checked('svc[]', 'cleanup'), mulch: checked('svc[]', 'mulch'), freq: radio('freq') || 'weekly', plan: radio('snowplan') || 'season', corner: checked('corner', 'corner'), salt: checked('salt', 'salt') };
  }

  var last;
  function render() {
    var r = last = calc(state());
    root.querySelector('[data-price]').textContent = D.money(r.total);
    root.querySelector('[data-price-label]').textContent = r.label;
    root.querySelector('[data-price-note]').textContent = r.note;
    root.querySelector('[data-lines]').innerHTML = r.lines.map(function (l) { return '<li><span>' + D.esc(l[0]) + '</span><strong>' + D.esc(l[1]) + '</strong></li>'; }).join('');
    root.querySelector('[data-freq]').hidden = !(season === 'lawn' && checked('svc[]', 'mow'));
    root.querySelector('[data-est-submit]').disabled = r.total <= 0;
  }

  function setSeason(s) {
    season = s;
    root.querySelectorAll('[data-season]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-season') === s)); });
    root.querySelector('[data-panel=lawn]').hidden = s !== 'lawn';
    root.querySelector('[data-panel=snow]').hidden = s !== 'snow';
    render();
  }

  root.addEventListener('change', render);
  root.querySelectorAll('[data-season]').forEach(function (b) { b.addEventListener('click', function () { setSeason(b.getAttribute('data-season')); }); });
  var heroSnow = document.querySelector('[data-hero-secondary]');
  if (heroSnow) heroSnow.addEventListener('click', function () { setSeason('snow'); });
  // Default to snow season from December to March.
  var m = new Date().getMonth();
  if (m === 11 || m <= 2) setSeason('snow'); else render();

  var form = root.querySelector('[data-request-form=estimate]');
  form.__extra = function () {
    return { fields: { Plan: last.summary, 'Lot size': last.lot, 'Estimated price': D.money(last.total) + ' (' + last.label.toLowerCase() + ')' }, heading: 'Estimate saved: ' + D.money(last.total), note: 'In a live site, ' + cfg.shortName + ' would text you within one business day to book a quick look at the property.' };
  };
  window.LawnEstimator = { calc: calc, setSeason: setSeason };
})();
