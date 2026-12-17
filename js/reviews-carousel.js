// Customer review carousel (/ and /shop/): native scroller, auto-advances,
// pauses on hover, focus and touch, and stays put for reduced motion.
(function () {
  const track = document.querySelector('[data-rv]');
  if (track) {
    const cards = [...track.querySelectorAll('.rv-card')];
    const dots = document.createElement('div');
    dots.className = 'rv-dots';
    cards.forEach((c, i) => {
      const b = document.createElement('button');
      b.type = 'button'; b.setAttribute('aria-label', 'Review ' + (i + 1));
      b.addEventListener('click', () => go(i));
      dots.appendChild(b);
    });
    track.after(dots);
    const cur = () => { let best = 0, d = Infinity; cards.forEach((c, i) => { const x = Math.abs(c.offsetLeft - track.offsetLeft - track.scrollLeft); if (x < d) { d = x; best = i; } }); return best; };
    const atEnd = () => track.scrollLeft >= track.scrollWidth - track.clientWidth - 2;
    const go = i => { const n = (i + cards.length) % cards.length; track.scrollTo({ left: cards[n].offsetLeft - track.offsetLeft, behavior: 'smooth' }); };
    const mark = () => { const c = cur(); [...dots.children].forEach((b, i) => b.setAttribute('aria-current', i === c)); };
    document.querySelector('[data-rv-prev]').addEventListener('click', () => go(cur() - 1));
    document.querySelector('[data-rv-next]').addEventListener('click', () => go(atEnd() ? 0 : cur() + 1));
    track.addEventListener('keydown', e => { if (e.key === 'ArrowRight') { e.preventDefault(); go(cur() + 1); } if (e.key === 'ArrowLeft') { e.preventDefault(); go(cur() - 1); } });
    track.addEventListener('scroll', mark, { passive: true }); mark();
    let paused = false;
    for (const [ev, v] of [['mouseenter', true], ['mouseleave', false], ['focusin', true], ['focusout', false], ['touchstart', true]]) track.addEventListener(ev, () => { paused = v; }, { passive: true });
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setInterval(() => { if (!paused && !document.hidden) go(atEnd() ? 0 : cur() + 1); }, 4500);
    }
  }
})();
