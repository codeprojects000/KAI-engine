// Sterowanie dotykowe 1.12: joystick po lewej, przyciski akcji po prawej. Włącza się na ekranach dotykowych albo w ustawieniach (game.touch).
export function createTouch(api) {
  const on = (typeof window !== 'undefined') && (('ontouchstart' in window && navigator.maxTouchPoints > 0) || api.settings.game?.touch === true);
  if (!on) return { dispose() {} };
  const root = document.createElement('div'); root.className = 'kai-touch';
  root.innerHTML = '<div class="tj" id="tj"><i></i></div><div class="tb"><button data-k=" ">⤒</button><button data-k="shift">⚡</button><button data-k="f">⚔</button><button data-k="e">🚗</button><button data-k="g">✋</button><button data-k="v">🎒</button><button data-k="m">🗺</button></div>';
  api.hud.appendChild(root);
  const joy = root.querySelector('#tj'), knob = joy.querySelector('i');
  const dirs = { w: 0, a: 0, s: 0, d: 0 };
  const setDir = (k, v) => { if (!!dirs[k] === v) return; dirs[k] = v ? 1 : 0; v ? api.press(k) : api.release(k); };
  const move = (e) => {
    const r = joy.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
    const len = Math.hypot(x, y) || 1, k = Math.min(0.5, len) / len;
    knob.style.transform = `translate(${x * k * 100}%, ${y * k * 100}%)`;
    setDir('w', y < -0.12); setDir('s', y > 0.12); setDir('a', x < -0.12); setDir('d', x > 0.12);
  };
  joy.addEventListener('pointerdown', (e) => { joy.setPointerCapture(e.pointerId); move(e); });
  joy.addEventListener('pointermove', (e) => { if (e.buttons || e.pointerType === 'touch') move(e); });
  const end = () => { knob.style.transform = ''; for (const k of Object.keys(dirs)) setDir(k, false); };
  joy.addEventListener('pointerup', end); joy.addEventListener('pointercancel', end);
  for (const b of root.querySelectorAll('button')) {
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); api.press(b.dataset.k); });
    b.addEventListener('pointerup', () => api.release(b.dataset.k)); b.addEventListener('pointerleave', () => api.release(b.dataset.k));
  }
  return { dispose() { root.remove(); } };
}
