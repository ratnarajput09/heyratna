(function () {
  if (!window.matchMedia('(pointer: fine)').matches) return;

  const cursor = document.createElement('img');
  cursor.src = 'sunflower-cursor.png';
  cursor.alt = '';
  cursor.id = 'sunflower-cursor';
  cursor.className = 'sunflower-cursor';
  cursor.setAttribute('aria-hidden', 'true');
  document.addEventListener('DOMContentLoaded', function () {
    document.body.appendChild(cursor);
  });

  let x = -100;
  let y = -100;
  let targetX = -100;
  let targetY = -100;
  let visible = false;

  function animate() {
    x += (targetX - x) * 0.22;
    y += (targetY - y) * 0.22;
    cursor.style.transform = 'translate3d(' + (x - 36) + 'px,' + (y - 36) + 'px,0)';
    requestAnimationFrame(animate);
  }
  requestAnimationFrame(animate);

  document.addEventListener('mousemove', function (event) {
    targetX = event.clientX;
    targetY = event.clientY;
    if (!visible) {
      visible = true;
      cursor.classList.add('is-visible');
    }
  });

  document.addEventListener('mouseleave', function () {
    visible = false;
    cursor.classList.remove('is-visible');
  });

})();
