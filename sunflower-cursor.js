(function () {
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
  let hideTimer;

  function animate() {
    x += (targetX - x) * 0.22;
    y += (targetY - y) * 0.22;
    cursor.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0) translate(-50%, -50%)';
    requestAnimationFrame(animate);
  }
  requestAnimationFrame(animate);

  function showAt(event) {
    targetX = event.clientX;
    targetY = event.clientY;
    clearTimeout(hideTimer);
    if (!visible) {
      visible = true;
      cursor.classList.add('is-visible');
    }
  }

  function hide() {
    visible = false;
    cursor.classList.remove('is-visible');
  }

  document.addEventListener('pointermove', showAt);
  document.addEventListener('pointerdown', showAt);

  document.addEventListener('pointerup', function (event) {
    if (event.pointerType === 'touch' || event.pointerType === 'pen') {
      hideTimer = setTimeout(hide, 900);
    }
  });

  document.addEventListener('pointercancel', hide);
  document.addEventListener('mouseleave', hide);

})();
