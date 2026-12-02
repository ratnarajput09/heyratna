/**
 * Petal burst on click — sunflower cursor effect
 */
(() => {
  const CONFIG = {
    count: 10,
    distance: [28, 52],
    duration: [850, 1100],
    size: [8, 14],
    colors: ['#EF9F27', '#FAC775', '#F5B83D'],
    cursorId: 'sunflower-cursor',
  };

  const finePointer = window.matchMedia('(pointer: fine)').matches;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!finePointer || reducedMotion) return;

  const rand = (min, max) => min + Math.random() * (max - min);
  const layer = document.createElement('div');
  Object.assign(layer.style, {
    position: 'fixed',
    inset: '0',
    pointerEvents: 'none',
    overflow: 'hidden',
    zIndex: '9999',
  });
  document.addEventListener('DOMContentLoaded', () => document.body.appendChild(layer));

  function burst(x, y) {
    const [w, h] = CONFIG.size;
    const step = 360 / CONFIG.count;

    for (let i = 0; i < CONFIG.count; i++) {
      const petal = document.createElement('span');
      Object.assign(petal.style, {
        position: 'absolute',
        left: `${x - w / 2}px`,
        top: `${y - h / 2}px`,
        width: `${w}px`,
        height: `${h}px`,
        borderRadius: '50% 50% 50% 50% / 60% 60% 40% 40%',
        background: CONFIG.colors[i % CONFIG.colors.length],
        willChange: 'transform, opacity',
      });
      layer.appendChild(petal);

      const angle = i * step + rand(-12, 12);
      const dist = rand(...CONFIG.distance);
      const anim = petal.animate(
        [
          { transform: `translate(0, 0) scale(0.8)`, opacity: 0 },
          { transform: `translate(${Math.cos(angle * Math.PI / 180) * dist * 0.55}px, ${Math.sin(angle * Math.PI / 180) * dist * 0.55}px) scale(1)`, opacity: 0.9, offset: 0.35 },
          { transform: `translate(${Math.cos(angle * Math.PI / 180) * dist}px, ${Math.sin(angle * Math.PI / 180) * dist}px) scale(0.45)`, opacity: 0 },
        ],
        {
          duration: rand(...CONFIG.duration),
          easing: 'cubic-bezier(0.2, 0.8, 0.3, 1)',
          fill: 'forwards',
        }
      );
      anim.onfinish = () => petal.remove();
    }

  }

  window.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;

    const target = event.target.closest &&
      event.target.closest('a,button,input,textarea,select,[role="button"],label');

    if (target) {
      const rect = target.getBoundingClientRect();
      burst(rect.left + rect.width / 2, rect.top + rect.height / 2);
    } else {
      burst(event.clientX, event.clientY);
    }
  });

  window.petalBurst = burst;
})();
