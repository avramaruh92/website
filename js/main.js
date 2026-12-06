// Menu, active section, nav border, LinkedIn click-to-load. Works without it: links stay plain links.
(function () {
  var nav = document.getElementById('nav');
  var toggle = document.querySelector('.nav-toggle');
  var menu = document.getElementById('nav-links');
  var links = menu ? menu.querySelectorAll('a') : [];

  function setMenu(open) {
    menu.classList.toggle('open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  }
  if (toggle && menu) {
    toggle.addEventListener('click', function () { setMenu(!menu.classList.contains('open')); });
    links.forEach(function (a) { a.addEventListener('click', function () { setMenu(false); }); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && menu.classList.contains('open')) { setMenu(false); toggle.focus(); } });
  }

  // Name in the nav turns into "Back to top" once the first screen is scrolled away.
  // Home page: both point at #top. Guides: the name goes home, "Back to top" to the guide's top.
  var home = document.querySelector('.nav-name'), homeHref = home && home.getAttribute('href');
  function onScroll() {
    nav.classList.toggle('scrolled', window.scrollY > 8);
    if (!home) return;
    var up = window.scrollY > window.innerHeight * 0.6;
    if (up === home.classList.contains('is-up')) return;
    home.classList.toggle('is-up', up);
    home.setAttribute('href', up ? '#top' : homeHref);
    home.querySelector('.nav-name-a').setAttribute('aria-hidden', String(up));
    home.querySelector('.nav-name-b').setAttribute('aria-hidden', String(!up));
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  if ('IntersectionObserver' in window) {
    var obs = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        links.forEach(function (l) { l.classList.toggle('active', l.getAttribute('href') === '#' + en.target.id); });
      });
    }, { rootMargin: '-40% 0px -55% 0px' });
    document.querySelectorAll('main section[id]').forEach(function (s) { obs.observe(s); });
  }

  // Hero mini workflow: draw curved wires with ports between the four nodes (decorative; nodes stand on their own without it).
  var mini = document.querySelector('.mini');
  var svg = mini && mini.querySelector('.mini-wires');
  function drawWires() {
    var box = mini.getBoundingClientRect(), nodes = mini.querySelectorAll('.mini-node'), paths = '', dots = '';
    for (var i = 0; i < nodes.length - 1; i++) {
      var a = nodes[i].getBoundingClientRect(), z = nodes[i + 1].getBoundingClientRect();
      var x1 = a.left + a.width / 2 - box.left, y1 = a.bottom - box.top, x2 = z.left + z.width / 2 - box.left, y2 = z.top - box.top, m = (y1 + y2) / 2;
      paths += '<path d="M' + x1 + ' ' + y1 + ' C' + x1 + ' ' + (m + 10) + ',' + x2 + ' ' + (m - 10) + ',' + x2 + ' ' + y2 + '"/>';
      dots += '<circle cx="' + x1 + '" cy="' + y1 + '" r="4"/><circle cx="' + x2 + '" cy="' + y2 + '" r="4"/>';
    }
    svg.setAttribute('viewBox', '0 0 ' + box.width + ' ' + box.height);
    svg.innerHTML = paths + dots + '<g class="mini-pulse"><circle class="mini-halo" r="9"/><circle r="4.5"/></g>';
  }

  // Hero pulse: a signal runs Data > Data analysis > Engine > Proactive signals, lighting each node on arrival.
  // Once on load, then every 9 s while the hero is on screen; hover replays it. Off for reduced motion.
  var calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (svg && !calm && svg.querySelector && 'requestAnimationFrame' in window) {
    var running = false, visible = true, HOP = 650, PAUSE = 220;
    var light = function (n) { n.classList.add('is-lit'); setTimeout(function () { n.classList.remove('is-lit'); }, n.classList.contains('is-out') ? 1400 : 700); };
    var ease = function (t) { return t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; };
    var pulse = function () {
      if (running || document.hidden || !visible) return;
      running = true;
      var nodes = mini.querySelectorAll('.mini-node'), hop = 0;
      var dot = svg.querySelector('.mini-pulse');
      light(nodes[0]);
      var step = function () {
        var wire = svg.querySelectorAll('path')[hop];
        if (!wire) { running = false; return; }
        var len = wire.getTotalLength(), t0 = null;
        dot.classList.add('is-on');
        var frame = function (now) {
          if (t0 === null) t0 = now;
          var t = Math.min(1, (now - t0) / HOP), p = wire.getPointAtLength(ease(t) * len);
          dot.setAttribute('transform', 'translate(' + p.x + ' ' + p.y + ')');
          if (t < 1) return requestAnimationFrame(frame);
          hop++;
          light(nodes[hop]);
          if (hop < nodes.length - 1) setTimeout(step, PAUSE);
          else { dot.classList.remove('is-on'); setTimeout(function () { running = false; }, 1400); }
        };
        requestAnimationFrame(frame);
      };
      setTimeout(step, PAUSE);
    };
    if ('IntersectionObserver' in window) new IntersectionObserver(function (e) { visible = e[0].isIntersecting; }).observe(mini);
    setTimeout(pulse, 900);
    setInterval(pulse, 9000);
    mini.addEventListener('mouseenter', pulse);
  }
  if (svg) {
    drawWires();
    window.addEventListener('resize', drawWires);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(drawWires);
  }

  // Guide diagrams: start faint, then each wire draws and its node lights up in turn, once, when the diagram scrolls into view.
  // Nothing is hidden: without JS, or with reduced motion, the diagram is simply there.
  var flows = document.querySelectorAll('.flow');
  if (flows.length && 'IntersectionObserver' in window && !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) {
    var flowObs = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        en.target.classList.add('is-in');
        flowObs.unobserve(en.target);
      });
    }, { rootMargin: '0px 0px -20% 0px' });
    flows.forEach(function (f) {
      // A diagram already on screen at load (above the fold) plays too, just after the page settles.
      f.querySelectorAll('.flow-node').forEach(function (n, i) { n.style.setProperty('--i', i); });
      f.classList.add('flow-anim');
      flowObs.observe(f);
    });
  }

  // GitHub calendar: the year fills in week by week (left to right; newest first on phones), once, when the card scrolls into view.
  // Without JS or with reduced motion the calendar is simply shown filled.
  var ghCard = document.querySelector('.gh-card');
  if (ghCard && 'IntersectionObserver' in window && !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) {
    // On phones the calendar scrolls and shows the newest weeks first, so fill from the right there.
    var ghScroll = ghCard.querySelector('.gh-scroll');
    var newestFirst = ghScroll && ghScroll.scrollWidth > ghScroll.clientWidth + 1;
    var ghRects = ghCard.querySelectorAll('.gh-cal rect');
    var col = function (r) { return Math.round((Number(r.getAttribute('x')) - 30) / 13); }; // week column, matches renderGithub in build.mjs
    var lastCol = ghRects.length ? col(ghRects[ghRects.length - 1]) : 0;
    ghRects.forEach(function (r) { r.style.setProperty('--c', newestFirst ? lastCol - col(r) : col(r)); });
    ghCard.classList.add('gh-anim');
    var ghObs = new IntersectionObserver(function (entries) {
      if (!entries[0].isIntersecting) return;
      ghCard.classList.add('is-in');
      ghObs.disconnect();
    }, { rootMargin: '0px 0px -20% 0px' });
    ghObs.observe(ghCard);
  }

  // LinkedIn: load LinkedIn's embed only after a click (no LinkedIn cookies or scripts before that).
  document.querySelectorAll('[data-li-embed]').forEach(function (btn) {
    btn.hidden = false;
    btn.addEventListener('click', function () {
      var src = btn.getAttribute('data-li-embed');
      if (!/^https:\/\/www\.linkedin\.com\/embed\/feed\/update\/urn:li:(activity|share|ugcPost):\d+$/.test(src)) return;
      var frame = document.createElement('iframe');
      frame.src = src;
      frame.className = 'li-embed';
      frame.title = btn.getAttribute('data-li-title') || 'LinkedIn post';
      frame.loading = 'lazy';
      frame.setAttribute('allowfullscreen', '');
      var card = btn.closest('.li-card');
      card.querySelector('.li-note') && card.querySelector('.li-note').remove();
      btn.replaceWith(frame);
    });
  });
})();
