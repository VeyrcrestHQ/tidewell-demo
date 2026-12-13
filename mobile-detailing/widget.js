/* Mobile detailing package builder, slot picker and before/after slider. */
(function () {
  'use strict';
  var cfg = window.SITE_CONFIG, C = cfg && cfg.detailing, D = window.VeyrDemo;
  var root = document.getElementById('build');
  if (!root || !C || !D) return;
  var DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  function add(box, html) { box.insertAdjacentHTML('beforeend', html); }
  var vBox = root.querySelector('[data-vehicles]'), pBox = root.querySelector('[data-packages]'), aBox = root.querySelector('[data-addons]');
  C.vehicles.forEach(function (v, i) { add(vBox, '<label class="choice"><input type="radio" name="vehicle" value="' + v.id + '"' + (i === 0 ? ' checked' : '') + '><span><strong>' + D.esc(v.label) + '</strong></span></label>'); });
  C.packages.forEach(function (p) {
    add(pBox, '<label class="choice"><input type="radio" name="package" value="' + p.id + '"' + (p.popular ? ' checked' : '') + '><span><strong>' + D.esc(p.label) + (p.popular ? '<span class="badge">Popular</span>' : '') + '</strong><small>From ' + D.money(p.price) + '</small><small>' + D.esc(p.includes.join(', ')) + '</small></span></label>');
  });
  C.addons.forEach(function (a) { add(aBox, '<label class="choice"><input type="checkbox" name="addon" value="' + a.id + '"><span><strong>' + D.esc(a.label) + '</strong><small>+' + D.money(a.price) + (a.flat ? '' : ' and up') + '</small></span></label>'); });

  // Pure price calculation, exported for tests. Flat add-ons don't scale by vehicle size.
  function calc(vehicleId, packageId, addonIds) {
    var v = C.vehicles.filter(function (x) { return x.id === vehicleId; })[0];
    var p = C.packages.filter(function (x) { return x.id === packageId; })[0];
    if (!v || !p) return null;
    var lines = [[p.label + ' (' + v.label.toLowerCase() + ')', Math.round(p.price * v.multiplier)]];
    var total = lines[0][1], hours = p.hours * (v.multiplier > 1.2 ? 1.25 : 1);
    addonIds.forEach(function (id) {
      var a = C.addons.filter(function (x) { return x.id === id; })[0];
      if (!a) return;
      var price = Math.round(a.flat ? a.price : a.price * v.multiplier);
      lines.push([a.label, price]); total += price; hours += a.hours;
    });
    return { total: total, hours: Math.round(hours * 4) / 4, lines: lines, vehicle: v.label, pkg: p.label };
  }
  function current() {
    var v = root.querySelector('input[name=vehicle]:checked'), p = root.querySelector('input[name=package]:checked');
    var a = Array.prototype.map.call(root.querySelectorAll('input[name=addon]:checked'), function (x) { return x.value; });
    return calc(v && v.value, p && p.value, a);
  }

  // Days and slots
  var daysEl = root.querySelector('[data-ddays]'), slotsEl = root.querySelector('[data-dslots]');
  var days = [];
  var now = new Date();
  for (var i = 1; days.length < C.daysAhead; i++) {
    var d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
    days.push({ date: d, closed: C.closedWeekdays.indexOf(d.getDay()) >= 0 });
  }
  function dayKey(d) { return DAYS[d.getDay()] + ', ' + MONTHS[d.getMonth()] + ' ' + d.getDate(); }
  days.forEach(function (x, i) {
    add(daysEl, '<button type="button" class="day" data-i="' + i + '" aria-pressed="false"' + (x.closed ? ' disabled' : '') + '><small>' + DAYS[x.date.getDay()] + '</small> <strong>' + x.date.getDate() + '</strong> <small>' + MONTHS[x.date.getMonth()] + '</small>' + (x.closed ? '<span class="visually-hidden">, closed</span>' : '') + '</button>');
  });
  var sel = { day: null };
  function pickDay(i) {
    sel.day = days[i];
    daysEl.querySelectorAll('.day').forEach(function (b) { b.setAttribute('aria-pressed', String(+b.getAttribute('data-i') === i)); });
    var seed = sel.day.date.getDate();
    slotsEl.innerHTML = C.slots.map(function (s, j) {
      var taken = (seed + j) % 4 === 0;
      return '<label class="choice"><input type="radio" name="dslot" value="' + D.esc(s) + '"' + (taken ? ' disabled' : '') + '><span><strong>' + D.esc(s) + '</strong><small>' + (taken ? 'Taken' : 'Open') + '</small></span></label>';
    }).join('');
    render();
  }
  daysEl.addEventListener('click', function (e) { var b = e.target.closest('.day'); if (b && !b.disabled) pickDay(+b.getAttribute('data-i')); });

  var last;
  function slot() { var s = root.querySelector('input[name=dslot]:checked'); return s ? s.value : null; }
  function render() {
    var r = last = current();
    if (!r) return;
    root.querySelector('[data-total]').textContent = D.money(r.total);
    var lines = r.lines.map(function (l) { return '<li><span>' + D.esc(l[0]) + '</span><strong>' + D.money(l[1]) + '</strong></li>'; });
    lines.push('<li><span>Time on site</span><strong>About ' + r.hours + ' h</strong></li>');
    lines.push('<li><span>When</span><strong>' + (sel.day ? dayKey(sel.day.date) + (slot() ? ', ' + slot() : ', pick a time') : 'Pick a day') + '</strong></li>');
    root.querySelector('[data-dlines]').innerHTML = lines.join('');
    root.querySelector('[data-dnote]').textContent = C.note;
    root.querySelector('[data-dsubmit]').disabled = !(sel.day && slot());
  }
  root.addEventListener('change', render);
  for (var k = 0; k < days.length; k++) { if (!days[k].closed) { pickDay(k); break; } }
  render();

  root.querySelector('[data-request-form=booking]').__extra = function () {
    var addons = last.lines.slice(1).map(function (l) { return l[0]; });
    return {
      fields: { Vehicle: last.vehicle, Package: last.pkg + (addons.length ? ' + ' + addons.join(', ') : ''), Total: D.money(last.total), When: dayKey(sel.day.date) + ', ' + slot() },
      heading: 'Detail booked: ' + dayKey(sel.day.date) + ', ' + slot(),
      note: 'In a live site, you would get a text confirmation now and a reminder the day before.'
    };
  };

  // Before / after slider (range input for keyboard and screen readers, drag for touch)
  var ba = document.querySelector('[data-ba]'), range = document.querySelector('[data-ba-range]');
  if (ba && range) {
    var setPos = function (p) { p = Math.max(0, Math.min(100, p)); ba.style.setProperty('--pos', p + '%'); range.value = Math.round(p); };
    range.addEventListener('input', function () { setPos(+range.value); });
    var drag = false;
    var move = function (e) { if (!drag) return; var r = ba.getBoundingClientRect(); setPos((e.clientX - r.left) / r.width * 100); };
    ba.addEventListener('pointerdown', function (e) { drag = true; ba.setPointerCapture && ba.setPointerCapture(e.pointerId); move(e); });
    ba.addEventListener('pointermove', move);
    ['pointerup', 'pointercancel'].forEach(function (t) { ba.addEventListener(t, function () { drag = false; }); });
    setPos(50);
  }
  window.DetailBuilder = { calc: calc };
})();
