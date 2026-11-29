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

  function onScroll() { nav.classList.toggle('scrolled', window.scrollY > 8); }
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
    var box = mini.getBoundingClientRect(), nodes = mini.querySelectorAll('.mini-node'), d = '', dots = '';
    for (var i = 0; i < nodes.length - 1; i++) {
      var a = nodes[i].getBoundingClientRect(), z = nodes[i + 1].getBoundingClientRect();
      var x1 = a.left + a.width / 2 - box.left, y1 = a.bottom - box.top, x2 = z.left + z.width / 2 - box.left, y2 = z.top - box.top, m = (y1 + y2) / 2;
      d += 'M' + x1 + ' ' + y1 + ' C' + x1 + ' ' + (m + 10) + ',' + x2 + ' ' + (m - 10) + ',' + x2 + ' ' + y2 + ' ';
      dots += '<circle cx="' + x1 + '" cy="' + y1 + '" r="4"/><circle cx="' + x2 + '" cy="' + y2 + '" r="4"/>';
    }
    svg.setAttribute('viewBox', '0 0 ' + box.width + ' ' + box.height);
    svg.innerHTML = '<path d="' + d + '"/>' + dots;
  }
  if (svg) {
    drawWires();
    window.addEventListener('resize', drawWires);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(drawWires);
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
