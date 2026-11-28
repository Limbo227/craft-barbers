/* Craft Barbers — renders the page from content/business.json.
   Rule: anything empty in the JSON is not shown. Nothing is invented. */
(function () {
  'use strict';

  var $ = function (sel, el) { return (el || document).querySelector(sel); };
  var $$ = function (sel, el) { return Array.prototype.slice.call((el || document).querySelectorAll(sel)); };
  var H = window.CraftHours;
  var DATA_URL = 'content/business.json';
  var VIDEO_DIR = 'assets/video/';

  var ICONS = {
    phone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/></svg>',
    pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>',
    calendar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>'
  };

  /* ---------- small helpers ---------- */
  function str(v) { return typeof v === 'string' ? v.trim() : ''; }
  function el(tag, attrs, text) {
    var n = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) { if (attrs[k] != null) n.setAttribute(k, attrs[k]); });
    if (text != null) n.textContent = text;
    return n;
  }
  function safeUrl(u) { u = str(u); return /^https?:\/\//i.test(u) ? u : null; }

  /* "020 1234 5678" -> "tel:+442012345678" (also handles +44 (0)…, 0044…) */
  function telHref(phone) {
    var s = str(phone).replace(/[^\d+]/g, '');
    if (!s) return null;
    if (s.indexOf('00') === 0) s = '+' + s.slice(2);
    else if (s.charAt(0) === '0') s = '+44' + s.slice(1);
    else if (s.indexOf('44') === 0) s = '+' + s;
    if (s.indexOf('+440') === 0) s = '+44' + s.slice(4);
    return s.replace(/\D/g, '').length >= 10 ? 'tel:' + s : null;
  }

  function mapsHref(d) {
    var a = d.address || {};
    var custom = safeUrl(a.mapUrl);
    if (custom) return custom;
    if (!str(a.street) && !str(a.postcode)) return null;   // a name alone is too vague
    var q = [str(d.name), str(a.street), str(a.city), str(a.postcode)].filter(Boolean).join(', ');
    return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(q);
  }

  function instagramHref(v) {
    v = str(v);
    if (!v) return null;
    if (/^https?:\/\//i.test(v)) return v;
    v = v.replace(/^@/, '');
    return /^[A-Za-z0-9._]+$/.test(v) ? 'https://www.instagram.com/' + v + '/' : null;
  }

  function addressLines(d) {
    var a = d.address || {};
    return [str(a.street), [str(a.city), str(a.postcode)].filter(Boolean).join(' ')].filter(Boolean);
  }

  function button(link, style, labelOverride) {
    var a = el('a', { class: 'btn ' + style, href: link.href });
    if (link.external) { a.target = '_blank'; a.rel = 'noopener'; }
    a.innerHTML = ICONS[link.icon] || '';
    a.appendChild(document.createTextNode(labelOverride || link.label));
    return a;
  }

  function lazyImg(photo, extraClass) {
    var img = el('img', { src: photo.src, alt: str(photo.alt), loading: 'lazy', decoding: 'async', class: extraClass || null });
    img.addEventListener('error', function () {
      console.warn('Image not found:', photo.src);
      var li = img.closest('li, figure');
      (li || img).hidden = true;
    });
    return img;
  }

  /* ---------- render ---------- */
  function render(d) {
    var name = str(d.name);
    var city = str((d.address || {}).city);
    var phone = str(d.phone);

    var L = {
      book: safeUrl(d.bookingUrl) ? { href: safeUrl(d.bookingUrl), label: 'Book online', icon: 'calendar', external: true } : null,
      call: telHref(phone) ? { href: telHref(phone), label: 'Call ' + phone, icon: 'phone' } : null,
      map: mapsHref(d) ? { href: mapsHref(d), label: 'Directions', icon: 'pin', external: true } : null
    };

    // Text fields
    $$('[data-field="name"]').forEach(function (n) { n.textContent = name; });
    setText('[data-field="tagline"]', str(d.tagline));
    setText('[data-field="city"]', city);

    document.title = city ? name + ' · Barber shop in ' + city : name + ' · Barber shop';
    var desc = str(d.tagline) || str(d.about).slice(0, 155) || (name + ' barber shop' + (city ? ' in ' + city : '') + '.');
    $('meta[name="description"]').setAttribute('content', desc);

    // Header CTA
    var cta = $('[data-header-cta]');
    var ctaLink = L.book || L.call;
    if (ctaLink) {
      cta.href = ctaLink.href;
      cta.textContent = L.book ? 'Book' : 'Call';
      if (ctaLink.external) { cta.target = '_blank'; cta.rel = 'noopener'; }
      cta.hidden = false;
    }

    // Action rows
    fillActions('hero', [
      L.book ? button(L.book, 'btn--gold') : L.call ? button(L.call, 'btn--gold') : null,
      L.book && L.call ? button(L.call, 'btn--ghost') : L.map ? button(L.map, 'btn--ghost') : null
    ]);
    fillActions('visit', [
      L.map ? button(L.map, 'btn--gold', 'Open in Google Maps') : null,
      L.call ? button(L.call, 'btn--ghost') : null
    ]);
    fillActions('book', [
      L.book ? button(L.book, 'btn--gold') : null,
      L.call ? button(L.call, L.book ? 'btn--ghost' : 'btn--gold') : null
    ]);

    // About / the shop
    var shop = ((d.photos || {}).shop || []).filter(function (p) { return p && p.src; });
    var about = str(d.about);
    var prose = $('[data-field="about"]');
    about.split(/\n\s*\n/).filter(Boolean).forEach(function (para) { prose.appendChild(el('p', null, para)); });
    var shopBox = $('[data-shop-photos]');
    shop.slice(0, 2).forEach(function (p) { shopBox.appendChild(lazyImg(p)); });
    show('about', shop.length || about);

    // Services — only those with a price
    var services = (d.services || []).filter(function (s) { return s && str(s.name) && str(s.price); });
    var list = $('[data-services]');
    services.forEach(function (s) {
      var li = el('li');
      li.appendChild(el('span', { class: 'menu__name' }, str(s.name)));
      li.appendChild(el('span', { class: 'menu__price' }, str(s.price)));
      var meta = [str(s.duration), str(s.description)].filter(Boolean).join(' · ');
      if (meta) li.appendChild(el('span', { class: 'menu__meta' }, meta));
      list.appendChild(li);
    });
    show('services', services.length);

    // Gallery
    var gallery = ((d.photos || {}).gallery || []).filter(function (p) { return p && p.src; });
    var g = $('[data-gallery]');
    gallery.forEach(function (p) { var li = el('li'); li.appendChild(lazyImg(p)); g.appendChild(li); });
    show('gallery', gallery.length);

    // Team — only people with a name
    var team = (d.team || []).filter(function (t) { return t && str(t.name); });
    var t = $('[data-team]');
    team.forEach(function (m) {
      var li = el('li');
      if (str(m.photo)) li.appendChild(lazyImg({ src: str(m.photo), alt: str(m.name) }));
      li.appendChild(el('p', { class: 'team__name' }, str(m.name)));
      if (str(m.role)) li.appendChild(el('p', { class: 'team__role' }, str(m.role)));
      t.appendChild(li);
    });
    show('team', team.length);

    // Visit: address, hours, exterior photo
    var lines = addressLines(d);
    var addr = $('[data-address]');
    lines.forEach(function (line, i) { if (i) addr.appendChild(el('br')); addr.appendChild(document.createTextNode(line)); });
    addr.hidden = !lines.length;

    var hours = d.hours || {};
    var known = H.DAYS.filter(function (k) { return str(hours[k]); });
    renderHoursTable(hours);
    $('[data-hours-block]').hidden = !known.length;

    var ext = (d.photos || {}).exterior;
    if (ext && ext.src) { $('[data-exterior]').appendChild(lazyImg(ext)); $('[data-exterior]').hidden = false; }
    show('visit', lines.length || known.length || L.call);

    show('book', L.book || L.call);

    // Footer
    var fa = $('[data-footer-address]');
    if (lines.length) { fa.textContent = lines.join(', '); fa.hidden = false; }
    var fl = $('[data-footer-links]');
    if (L.call) fl.appendChild(el('a', { href: L.call.href }, phone));
    if (str(d.email)) fl.appendChild(el('a', { href: 'mailto:' + str(d.email) }, str(d.email)));
    var ig = instagramHref(d.instagram);
    if (ig) fl.appendChild(el('a', { href: ig, target: '_blank', rel: 'noopener' }, 'Instagram'));
    if (L.book) fl.appendChild(el('a', { href: L.book.href, target: '_blank', rel: 'noopener' }, 'Book online'));
    $('[data-year]').textContent = new Date().getFullYear();

    // Nav (only sections that are shown)
    var nav = $('[data-nav]');
    [['about', 'The shop', true], ['services', 'Prices'], ['gallery', 'Gallery'], ['team', 'Team', true], ['visit', 'Visit']]
      .forEach(function (n) {
        if ($('#' + n[0]).hidden) return;
        nav.appendChild(el('a', { href: '#' + n[0], 'data-optional': n[2] ? '' : null }, n[1]));
      });

    // Mobile quick bar
    var qb = $('[data-quickbar]');
    [[L.call, 'Call'], [L.map, 'Directions'], [L.book, 'Book']].forEach(function (q) {
      if (!q[0]) return;
      var a = el('a', { href: q[0].href, class: q[0] === L.book ? 'is-primary' : null });
      if (q[0].external) { a.target = '_blank'; a.rel = 'noopener'; }
      a.innerHTML = ICONS[q[0].icon];
      a.appendChild(document.createTextNode(q[1]));
      qb.appendChild(a);
    });
    if (qb.children.length) { qb.hidden = false; document.body.classList.add('has-quickbar'); }

    // Open / closed badge (UK time), refreshed every minute
    updateStatus(hours);
    setInterval(function () { updateStatus(hours); }, 60000);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) updateStatus(hours); });

    addStructuredData(d, L, lines);
    return L;
  }

  function setText(sel, value) {
    $$(sel).forEach(function (n) { n.textContent = value; n.hidden = !value; });
  }
  function show(id, cond) { var s = document.getElementById(id); if (s) s.hidden = !cond; }
  function fillActions(where, buttons) {
    var box = $('[data-actions="' + where + '"]');
    buttons.filter(Boolean).forEach(function (b) { box.appendChild(b); });
  }

  function renderHoursTable(hours) {
    var body = $('[data-hours]');
    body.textContent = '';
    var today = H.londonNow().day;
    H.DAYS.forEach(function (k) {
      var raw = str(hours[k]);
      var tr = el('tr', { class: k === today ? 'is-today' : null });
      tr.appendChild(el('th', { scope: 'row' }, H.DAY_NAMES[k]));
      var parsed = H.parseDay(raw);
      var shown = !raw ? '—'
        : parsed && parsed.length ? parsed.map(function (r) { return H.fmt(r[0]) + '–' + H.fmt(r[1]); }).join(', ')
        : parsed ? 'Closed' : raw;
      tr.appendChild(el('td', null, shown));
      body.appendChild(tr);
    });
  }

  function updateStatus(hours) {
    var s = H.status(hours);
    $$('[data-status]').forEach(function (n) {
      n.hidden = !s;
      if (!s) return;
      n.textContent = s.text;
      n.classList.toggle('is-open', s.open);
    });
    var today = H.londonNow().day;
    $$('[data-hours] tr').forEach(function (tr, i) { tr.classList.toggle('is-today', H.DAYS[i] === today); });
  }

  function addStructuredData(d, L, lines) {
    var a = d.address || {};
    var ld = { '@context': 'https://schema.org', '@type': 'BarberShop', name: str(d.name), url: location.origin + location.pathname };
    if (lines.length) ld.address = { '@type': 'PostalAddress', streetAddress: str(a.street) || undefined, addressLocality: str(a.city) || undefined, postalCode: str(a.postcode) || undefined, addressCountry: 'GB' };
    if (L.call) ld.telephone = L.call.href.slice(4);
    if (str(d.email)) ld.email = str(d.email);
    var ig = instagramHref(d.instagram);
    if (ig) ld.sameAs = [ig];
    var spec = [];
    H.DAYS.forEach(function (k) {
      (H.parseDay(str((d.hours || {})[k])) || []).forEach(function (r) {
        spec.push({ '@type': 'OpeningHoursSpecification', dayOfWeek: H.DAY_NAMES[k], opens: H.fmt(r[0]), closes: r[1] === 1440 ? '23:59' : H.fmt(r[1]) });
      });
    });
    if (spec.length) ld.openingHoursSpecification = spec;
    var priced = (d.services || []).filter(function (s) { return s && str(s.name) && str(s.price); });
    if (priced.length) ld.makesOffer = priced.map(function (s) { return { '@type': 'Offer', name: str(s.name), price: str(s.price).replace(/[^\d.]/g, '') || undefined, priceCurrency: 'GBP' }; });
    var sc = el('script', { type: 'application/ld+json' });
    sc.textContent = JSON.stringify(ld);
    document.head.appendChild(sc);
  }

  /* ---------- header: transparent over the hero, solid after ---------- */
  function initHeader() {
    var header = $('[data-header]'), hero = $('[data-hero]');
    if (!header || !hero || !('IntersectionObserver' in window)) { if (header) header.classList.add('is-solid'); return; }
    new IntersectionObserver(function (e) {
      header.classList.toggle('is-solid', !e[0].isIntersecting);
    }, { rootMargin: '-80px 0px 0px 0px' }).observe(hero);
  }

  /* ---------- hero: photo now, video as soon as the files exist ----------
     Desktop (≥768px): assets/video/hero.mp4
     Mobile  (<768px): assets/video/hero-mobile.mp4 (vertical 9:16), optional
     assets/video/poster.jpg replaces the photo while the video loads (and on
     mobile when there is no mobile video).  If a file is missing the photo
     stays — no script errors.  Skipped for reduced-motion and data-saver. */
  function initHero() {
    var hero = $('[data-hero]');
    if (!hero) return;
    var photo = $('[data-hero-photo]', hero);
    var video = $('[data-hero-video]', hero);
    var toggle = $('[data-video-toggle]', hero);
    var mobile = window.matchMedia('(max-width: 767.98px)');
    var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    var saveData = !!(navigator.connection && navigator.connection.saveData);
    var probes = {};
    var userPaused = false;
    var run = 0;

    function exists(url) {
      if (!probes[url]) {
        probes[url] = fetch(url, { method: 'HEAD', cache: 'no-cache' })
          .then(function (r) { return r.ok && !/text\/html/i.test(r.headers.get('content-type') || ''); })
          .catch(function () { return false; });
      }
      return probes[url];
    }

    // Soften the photo only when it is stretched well beyond its real size
    function updateBlur() {
      if (!photo.naturalWidth) return;
      var k = Math.max(photo.clientWidth / photo.naturalWidth, photo.clientHeight / photo.naturalHeight);
      var blur = Math.max(0, Math.min(4, (k - 1.5) * 0.6));
      hero.style.setProperty('--hero-blur', blur.toFixed(1) + 'px');
    }
    photo.addEventListener('load', updateBlur);
    if (photo.complete) updateBlur();
    window.addEventListener('resize', updateBlur, { passive: true });

    function stopVideo() {
      hero.classList.remove('has-video');
      toggle.hidden = true;
      if (video.getAttribute('src')) {
        video.pause();
        video.removeAttribute('src');
        video.load();
      }
    }

    function setup() {
      var me = ++run;
      var file = VIDEO_DIR + (mobile.matches ? 'hero-mobile.mp4' : 'hero.mp4');
      var wantVideo = !reduce.matches && !saveData;
      Promise.all([exists(VIDEO_DIR + 'poster.jpg'), wantVideo ? exists(file) : false]).then(function (r) {
        if (me !== run) return;
        var hasPoster = r[0], hasVideo = r[1];
        if (hasPoster && photo.getAttribute('src') !== VIDEO_DIR + 'poster.jpg') photo.src = VIDEO_DIR + 'poster.jpg';
        if (video.getAttribute('src') === file && hasVideo) return;
        stopVideo();
        if (!hasVideo) return;
        if (hasPoster) video.poster = VIDEO_DIR + 'poster.jpg';
        video.muted = true;
        video.preload = 'auto';
        video.src = file;
        var p = video.play();
        if (p && p.catch) p.catch(function () { /* autoplay blocked (e.g. Low Power Mode) — photo stays */ });
      });
    }

    video.addEventListener('playing', function () { hero.classList.add('has-video'); toggle.hidden = false; });
    video.addEventListener('error', function () { hero.classList.remove('has-video'); toggle.hidden = true; });

    toggle.addEventListener('click', function () {
      userPaused = !video.paused;
      if (userPaused) video.pause(); else video.play().catch(function () {});
      toggle.setAttribute('aria-pressed', String(userPaused));
      toggle.setAttribute('aria-label', userPaused ? 'Play background video' : 'Pause background video');
    });

    // Save battery: pause the video while the hero is off screen
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (e) {
        if (!video.getAttribute('src') || userPaused) return;
        if (e[0].isIntersecting) video.play().catch(function () {}); else video.pause();
      }).observe(hero);
    }

    var onChange = function () { setup(); };
    [mobile, reduce].forEach(function (mq) {
      if (mq.addEventListener) mq.addEventListener('change', onChange); else mq.addListener(onChange);
    });
    setup();
  }

  /* ---------- preview helper: lists missing content (localhost only) ---------- */
  function isPreview() {
    return location.protocol === 'file:' || /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  }
  function devPanel(items, title) {
    if (!isPreview() || !items.length) return;
    try { if (sessionStorage.getItem('devPanelClosed')) return; } catch (e) { /* storage blocked */ }
    var box = el('aside', { class: 'dev-panel', 'aria-label': 'Preview notes' });
    box.appendChild(el('strong', null, title));
    var ul = el('ul');
    items.forEach(function (i) { ul.appendChild(el('li', null, i)); });
    box.appendChild(ul);
    box.appendChild(el('p', { style: 'margin-top:8px;opacity:.75' }, 'Only visible in local preview, never on the live site.'));
    var x = el('button', { type: 'button', 'aria-label': 'Close' }, '×');
    x.addEventListener('click', function () { box.remove(); try { sessionStorage.setItem('devPanelClosed', '1'); } catch (e) {} });
    box.appendChild(x);
    document.body.appendChild(box);
  }
  function missingContent(d) {
    var m = [], a = d.address || {}, hours = d.hours || {};
    if (!str(a.street) || !str(a.city) || !str(a.postcode)) m.push('Address (street, city, postcode)');
    if (!telHref(d.phone)) m.push('Phone number');
    if (!safeUrl(d.bookingUrl)) m.push('Booking link');
    var noHours = H.DAYS.filter(function (k) { return !str(hours[k]); });
    if (noHours.length) m.push('Opening hours: ' + noHours.map(function (k) { return H.SHORT[k]; }).join(', '));
    var bad = H.DAYS.filter(function (k) { return str(hours[k]) && H.parseDay(hours[k]) === null; });
    if (bad.length) m.push('Hours not understood (use 09:00-19:00): ' + bad.map(function (k) { return H.SHORT[k]; }).join(', '));
    var unpriced = (d.services || []).filter(function (s) { return s && str(s.name) && !str(s.price); });
    if (unpriced.length) m.push('Prices for: ' + unpriced.map(function (s) { return str(s.name); }).join(', ') + ' (hidden until priced)');
    if (!(d.team || []).some(function (t) { return t && str(t.name); })) m.push('Team members (section hidden)');
    if (!str(d.about)) m.push('About text');
    if (!str(d.tagline)) m.push('Tagline (optional)');
    if (!str(d.email)) m.push('Email (optional)');
    if (!str(d.instagram)) m.push('Instagram (optional)');
    return m;
  }

  /* ---------- start ---------- */
  initHeader();
  initHero();
  fetch(DATA_URL, { cache: 'no-cache' })
    .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
    .then(function (d) {
      render(d);
      devPanel(missingContent(d), 'Still missing in content/business.json');
    })
    .catch(function (err) {
      console.error('Could not load ' + DATA_URL + ':', err);
      devPanel(location.protocol === 'file:'
        ? ['This page must be opened through a local web server, not by double-clicking. See the preview steps.']
        : ['content/business.json could not be read — check it for a typo (a missing comma or quote).'],
        'Content not loaded');
    });
})();
