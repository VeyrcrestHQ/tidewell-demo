/* Veyrcrest demo sites: shared behaviour.
 * Nothing here sends data anywhere: no fetch, no XHR, no form action.
 * Requests are kept in this browser's localStorage so the inbox page can show them.
 */
(function () {
  'use strict';
  var cfg = window.SITE_CONFIG || {};
  var KEY = 'veyrcrest-demo:' + (cfg.slug || 'site') + ':requests';

  // ---------- storage ----------
  function load() {
    try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; }
  }
  function store(list) {
    try { localStorage.setItem(KEY, JSON.stringify(list)); return true; } catch (e) { return false; }
  }
  function ref() {
    var c = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', s = '';
    for (var i = 0; i < 6; i++) s += c[Math.floor(Math.random() * c.length)];
    return s;
  }
  function saveRequest(type, fields, extra) {
    var item = { id: ref(), type: type, at: new Date().toISOString(), fields: fields, extra: extra || null, urgent: !!(extra && extra.urgent) };
    var list = load();
    list.unshift(item);
    store(list.slice(0, 200));
    return item;
  }

  // ---------- helpers ----------
  function money(n) { return '$' + Math.round(n).toLocaleString('en-US'); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function digits(s) { return String(s || '').replace(/\D/g, ''); }
  function labelFor(el) {
    var l = el.id && document.querySelector('label[for="' + el.id + '"]');
    return l ? l.textContent.replace('*', '').trim() : el.name;
  }

  // Validate required fields, phone, email. Marks fields and returns the first bad one.
  function validate(form) {
    var bad = [];
    form.querySelectorAll('.field-error[data-generated]').forEach(function (n) { n.remove(); });
    form.querySelectorAll('[aria-invalid]').forEach(function (n) { n.removeAttribute('aria-invalid'); });
    form.querySelectorAll('input, select, textarea').forEach(function (el) {
      if (el.disabled || el.type === 'hidden') return;
      var msg = '';
      var v = el.type === 'checkbox' ? el.checked : String(el.value || '').trim();
      if (el.required && !v) msg = el.type === 'checkbox' ? 'Please tick this box to continue.' : 'Please fill in ' + labelFor(el).toLowerCase() + '.';
      else if (el.type === 'tel' && v) {
        var d = digits(v);
        if (d.length === 11 && d[0] === '1') d = d.slice(1);
        if (d.length !== 10) msg = 'Please enter a 10-digit phone number.';
      } else if (el.type === 'email' && v && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) msg = 'Please enter a valid email address.';
      if (msg) {
        el.setAttribute('aria-invalid', 'true');
        var p = document.createElement('p');
        p.className = 'field-error';
        p.id = (el.id || el.name) + '-error';
        p.setAttribute('data-generated', '');
        p.textContent = msg;
        var holder = el.closest('.field') || el.parentNode;
        holder.appendChild(p);
        var desc = (el.getAttribute('aria-describedby') || '').split(' ').filter(function (x) { return x && x !== p.id; });
        desc.push(p.id);
        el.setAttribute('aria-describedby', desc.join(' '));
        bad.push(el);
      }
    });
    var summary = form.querySelector('.form-error');
    if (summary) {
      summary.hidden = !bad.length;
      summary.textContent = bad.length ? (bad.length === 1 ? 'One field needs attention.' : bad.length + ' fields need attention.') : '';
    }
    if (bad.length) bad[0].focus();
    return bad.length === 0;
  }

  function collect(form) {
    var out = {};
    form.querySelectorAll('input, select, textarea').forEach(function (el) {
      if (!el.name || el.disabled) return;
      if (el.type === 'checkbox') { if (el.name !== 'consent') out[labelFor(el)] = el.checked ? 'Yes' : 'No'; return; }
      if (el.type === 'radio') { if (el.checked) out[el.name] = el.value; return; }
      if (String(el.value).trim()) out[labelFor(el)] = String(el.value).trim();
    });
    return out;
  }

  function showConfirm(box, item, heading, note) {
    var rows = Object.keys(item.fields).map(function (k) { return '<dt>' + esc(k) + '</dt><dd>' + esc(item.fields[k]) + '</dd>'; }).join('');
    box.innerHTML = '<h3>' + esc(heading) + '</h3>' +
      '<p>Reference <strong>' + esc(item.id) + '</strong>. ' + esc(note || ('In a live site, ' + cfg.shortName + ' would get this right away and reply within one business day.')) + '</p>' +
      '<dl>' + rows + '</dl>' +
      '<p class="hint">Demo only: nothing was sent. <a href="inbox.html">See it in the owner\'s inbox view</a>.</p>' +
      '<button type="button" class="btn btn-ghost" data-confirm-reset>Start a new request</button>';
    box.hidden = false;
    box.focus();
  }

  // ---------- generic request forms ----------
  function wireForm(form) {
    var type = form.getAttribute('data-request-form');
    var box = document.querySelector('[data-confirm="' + type + '"]');
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!validate(form)) return;
      var fields = collect(form);
      var extra = typeof form.__extra === 'function' ? form.__extra() : null;
      if (extra && extra.fields) Object.keys(extra.fields).forEach(function (k) { fields[k] = extra.fields[k]; });
      var item = saveRequest(type, fields, extra);
      form.hidden = true;
      if (box) showConfirm(box, item, (extra && extra.heading) || 'Thanks! Your request is in.', extra && extra.note);
      document.dispatchEvent(new CustomEvent('demo:submitted', { detail: item }));
    });
    form.addEventListener('input', function (e) {
      var el = e.target;
      if (el.getAttribute('aria-invalid') === 'true') {
        el.removeAttribute('aria-invalid');
        var err = document.getElementById((el.id || el.name) + '-error');
        if (err) err.remove();
      }
    });
    if (box) {
      box.addEventListener('click', function (e) {
        if (!e.target.closest('[data-confirm-reset]')) return;
        box.hidden = true;
        form.reset();
        form.hidden = false;
        document.dispatchEvent(new CustomEvent('demo:reset', { detail: { type: type } }));
        var first = form.querySelector('input, select, textarea, button');
        if (first) first.focus();
      });
    }
  }

  // ---------- nav ----------
  function wireNav() {
    var btn = document.querySelector('.nav-toggle');
    var nav = document.getElementById('site-nav');
    if (!btn || !nav) return;
    btn.addEventListener('click', function () {
      var open = btn.getAttribute('aria-expanded') !== 'true';
      btn.setAttribute('aria-expanded', String(open));
      nav.classList.toggle('open', open);
    });
    nav.addEventListener('click', function (e) {
      if (e.target.closest('a')) { btn.setAttribute('aria-expanded', 'false'); nav.classList.remove('open'); }
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && nav.classList.contains('open')) { btn.setAttribute('aria-expanded', 'false'); nav.classList.remove('open'); btn.focus(); }
    });
  }

  // ---------- service area check ----------
  function wireArea() {
    var form = document.querySelector('[data-area-check]');
    if (!form) return;
    var out = form.querySelector('.area-result');
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var v = form.town.value.trim().toLowerCase();
      if (!v) { out.textContent = 'Type your town first.'; return; }
      var hit = (cfg.serviceArea || []).filter(function (t) { return t.toLowerCase() === v || t.toLowerCase().indexOf(v) === 0; })[0];
      out.textContent = hit
        ? 'Good news: we serve ' + hit + '.'
        : 'We may still be able to help. Call ' + cfg.phone + ' to check ' + form.town.value.trim() + '.';
    });
  }

  // ---------- inbox page ----------
  var SAMPLES = {
    'lawn-snow': [
      { type: 'estimate', fields: { Name: 'Sample: A. Rivera', 'Mobile phone': '(908) 555-0101', Town: 'Cranford', Plan: 'Weekly mowing, 1/8 to 1/4 acre', 'Estimated price': '$50 per visit' } },
      { type: 'quote', fields: { Name: 'Sample: J. Chen', 'Mobile phone': '(908) 555-0102', Town: 'Westfield', 'What do you need?': 'Seasonal snow plan', 'Approximate lot size': '1/4 to 1/2 acre' } },
      { type: 'estimate', fields: { Name: 'Sample: M. Okafor', 'Mobile phone': '(908) 555-0103', Town: 'Clark', Plan: 'Fall cleanup', 'Estimated price': '$295' } }
    ],
    'plumbing-heating': [
      { type: 'booking', urgent: true, fields: { Name: 'Sample: D. Patel', 'Mobile phone': '(908) 555-0104', Town: 'Union', Problem: 'No heat (boiler or furnace)', When: 'Emergency: call back now' } },
      { type: 'booking', fields: { Name: 'Sample: L. Gomez', 'Mobile phone': '(908) 555-0105', Town: 'Summit', Problem: 'No hot water', When: 'Thu, 9 to 11 AM' } },
      { type: 'quote', fields: { Name: 'Sample: R. Wright', 'Mobile phone': '(908) 555-0106', Town: 'Linden', 'What do you need?': 'Water heater replacement quote' } }
    ],
    'mobile-detailing': [
      { type: 'booking', fields: { Name: 'Sample: T. Nguyen', 'Mobile phone': '(908) 555-0107', Town: 'Westfield', Vehicle: 'Large SUV, truck or minivan', Package: 'Full Detail + Pet hair removal', Total: '$352', When: 'Sat, 11 AM' } },
      { type: 'booking', fields: { Name: 'Sample: K. Brooks', 'Mobile phone': '(908) 555-0108', Town: 'Fanwood', Vehicle: 'Sedan or coupe', Package: 'Exterior Shine + Headlight restoration', Total: '$178', When: 'Wed, 2 PM' } },
      { type: 'quote', fields: { Name: 'Sample: S. Ali', 'Mobile phone': '(908) 555-0109', Town: 'Cranford', 'What do you need?': 'Fleet or multiple vehicles' } }
    ]
  };
  var TYPE_LABEL = { quote: 'Quote request', estimate: 'Estimate request', booking: 'Booking' };

  function renderInbox() {
    var host = document.querySelector('[data-inbox-list]');
    if (!host) return;
    var list = load();
    var count = document.querySelector('.inbox-count');
    if (count) count.textContent = list.length === 1 ? '1 request' : list.length + ' requests';
    if (!list.length) {
      host.innerHTML = '<p class="inbox-empty">No requests yet. Send one from the <a href="index.html">site</a>, or add sample requests.</p>';
      return;
    }
    host.innerHTML = list.map(function (it) {
      var rows = Object.keys(it.fields).map(function (k) { return '<dt>' + esc(k) + '</dt><dd>' + esc(it.fields[k]) + '</dd>'; }).join('');
      var when = new Date(it.at);
      return '<article class="card inbox-item"><h2><span>' + (it.urgent ? '<span class="tag urgent">Urgent</span> ' : '<span class="tag">' + esc(TYPE_LABEL[it.type] || it.type) + '</span> ') +
        esc(it.fields.Name || 'New request') + '</span><time datetime="' + esc(it.at) + '">' + esc(when.toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })) + ' · Ref ' + esc(it.id) + '</time></h2><dl>' + rows + '</dl></article>';
    }).join('');
  }

  function csv(list) {
    var keys = ['Reference', 'Type', 'Received'];
    list.forEach(function (it) { Object.keys(it.fields).forEach(function (k) { if (keys.indexOf(k) < 0) keys.push(k); }); });
    var q = function (v) { v = String(v == null ? '' : v); if (/^[=+\-@]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; };
    var lines = [keys.map(q).join(',')];
    list.forEach(function (it) {
      lines.push(keys.map(function (k) {
        if (k === 'Reference') return q(it.id);
        if (k === 'Type') return q(TYPE_LABEL[it.type] || it.type);
        if (k === 'Received') return q(it.at);
        return q(it.fields[k]);
      }).join(','));
    });
    return lines.join('\r\n');
  }

  function wireInbox() {
    if (!document.querySelector('[data-inbox-list]')) return;
    renderInbox();
    var add = document.querySelector('[data-inbox-sample]');
    if (add) add.addEventListener('click', function () {
      (SAMPLES[cfg.slug] || []).slice().reverse().forEach(function (s) { saveRequest(s.type, s.fields, s.urgent ? { urgent: true } : null); });
      renderInbox();
    });
    var clear = document.querySelector('[data-inbox-clear]');
    if (clear) clear.addEventListener('click', function () { store([]); renderInbox(); });
    var exp = document.querySelector('[data-inbox-export]');
    if (exp) exp.addEventListener('click', function () {
      var blob = new Blob([csv(load())], { type: 'text/csv' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = (cfg.slug || 'requests') + '-requests.csv';
      document.body.appendChild(a);
      a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
    });
  }

  function init() {
    wireNav();
    wireArea();
    document.querySelectorAll('[data-request-form]').forEach(wireForm);
    wireInbox();
    var y = document.querySelector('[data-year]');
    if (y) y.textContent = new Date().getFullYear();
  }

  window.VeyrDemo = { saveRequest: saveRequest, validate: validate, collect: collect, money: money, esc: esc, load: load, csv: csv, KEY: KEY };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
