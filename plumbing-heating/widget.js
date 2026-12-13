/* Plumbing and heating booking: emergency triage, day picker, arrival windows. */
(function () {
  'use strict';
  var cfg = window.SITE_CONFIG, B = cfg && cfg.booking, D = window.VeyrDemo;
  var root = document.getElementById('book');
  if (!root || !B || !D) return;
  var DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var sel = { day: null, slot: null };

  // Build the list of bookable days starting tomorrow. Exported for tests.
  function buildDays(from, count, closed) {
    var out = [];
    for (var i = 1; out.length < count && i < count * 2; i++) {
      var d = new Date(from.getFullYear(), from.getMonth(), from.getDate() + i);
      out.push({ date: d, closed: closed.indexOf(d.getDay()) >= 0 });
    }
    return out;
  }
  // Deterministic "already booked" windows so the demo looks real.
  function windowsFor(d) {
    var list = d.getDay() === 6 ? B.saturdayWindows : B.windows;
    var seed = d.getDate() + d.getMonth() * 31;
    return list.map(function (w, i) { return { label: w, booked: B.bookedPattern.indexOf((seed + i * 3) % 13) >= 0 }; });
  }
  function dayKey(d) { return DAYS[d.getDay()] + ', ' + MONTHS[d.getMonth()] + ' ' + d.getDate(); }

  var daysEl = root.querySelector('[data-days]');
  var slotsEl = root.querySelector('[data-slots]');
  var days = buildDays(new Date(), B.daysAhead, B.closedWeekdays);
  days.forEach(function (x, i) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'day';
    b.disabled = x.closed;
    b.setAttribute('aria-pressed', 'false');
    b.setAttribute('data-i', i);
    b.innerHTML = '<small>' + DAYS[x.date.getDay()] + '</small> <strong>' + x.date.getDate() + '</strong> <small>' + MONTHS[x.date.getMonth()] + '</small>' + (x.closed ? '<span class="visually-hidden">, closed</span>' : '');
    daysEl.appendChild(b);
  });

  function pickDay(i) {
    sel.day = days[i]; sel.slot = null;
    daysEl.querySelectorAll('.day').forEach(function (b) { b.setAttribute('aria-pressed', String(+b.getAttribute('data-i') === i)); });
    var ws = windowsFor(sel.day.date);
    slotsEl.innerHTML = ws.map(function (w, j) {
      return '<label class="choice"><input type="radio" name="slot" value="' + D.esc(w.label) + '"' + (w.booked ? ' disabled' : '') + '><span><strong>' + D.esc(w.label) + '</strong><small>' + (w.booked ? 'Booked' : 'Open') + '</small></span></label>';
    }).join('');
    render();
  }
  daysEl.addEventListener('click', function (e) {
    var b = e.target.closest('.day');
    if (b && !b.disabled) pickDay(+b.getAttribute('data-i'));
  });

  function urgent() { var u = root.querySelector('input[name=urgency]:checked'); return u && u.value === 'yes'; }
  function problem() { var p = root.querySelector('input[name=problem]:checked'); return p ? p.value : ''; }

  function render() {
    var em = urgent();
    var slot = root.querySelector('input[name=slot]:checked');
    sel.slot = slot ? slot.value : null;
    root.querySelector('[data-emergency]').hidden = !em;
    root.querySelector('[data-schedule]').hidden = em;
    var lines = [['Problem', problem()]];
    if (em) lines.push(['When', 'Emergency callback now']);
    else lines.push(['Day', sel.day ? dayKey(sel.day.date) : 'Choose a day'], ['Arrival', sel.slot || 'Choose a window']);
    root.querySelector('[data-book-lines]').innerHTML = lines.map(function (l) { return '<li><span>' + D.esc(l[0]) + '</span><strong>' + D.esc(l[1]) + '</strong></li>'; }).join('');
    root.querySelector('[data-fee]').textContent = D.money(em ? B.emergencyFee : B.diagnosticFee);
    root.querySelector('[data-fee-label]').textContent = em ? 'Emergency visit fee' : 'Diagnostic visit fee';
    root.querySelector('[data-fee-note]').textContent = (em ? 'Covers the first hour on site, any time of day. ' : 'Waived if you go ahead with the repair. ') + B.note;
    var btn = root.querySelector('[data-book-submit]');
    btn.textContent = em ? 'Request emergency callback' : 'Book this visit';
    btn.disabled = !em && !(sel.day && sel.slot);
  }
  root.addEventListener('change', render);

  var call = root.querySelector('[data-emergency-call]');
  call.href = 'tel:+1' + cfg.phone.replace(/\D/g, '').slice(-10);
  call.textContent = 'Call ' + cfg.phone + ' now';

  var hero = document.querySelector('[data-hero-secondary]');
  if (hero) hero.addEventListener('click', function () { root.querySelector('input[name=urgency][value=yes]').checked = true; render(); });

  // Pre-select the first open day.
  for (var i = 0; i < days.length; i++) { if (!days[i].closed) { pickDay(i); break; } }
  render();

  root.querySelector('[data-request-form=booking]').__extra = function () {
    var em = urgent();
    return {
      urgent: em,
      fields: { Problem: problem(), When: em ? 'Emergency: call back now' : dayKey(sel.day.date) + ', ' + sel.slot, 'Visit fee': D.money(em ? B.emergencyFee : B.diagnosticFee) },
      heading: em ? 'Emergency request received' : 'Visit booked: ' + dayKey(sel.day.date) + ', ' + sel.slot,
      note: em ? 'In a live site, the on-call plumber would be paged and call you back within minutes.' : 'In a live site, you would get a text confirmation now and another when the plumber is on the way.'
    };
  };
  document.addEventListener('demo:reset', function (e) { if (e.detail.type === 'booking') { pickDay(days.indexOf(sel.day) >= 0 ? days.indexOf(sel.day) : 0); } });
  window.ServiceBooking = { buildDays: buildDays, windowsFor: windowsFor };
})();
