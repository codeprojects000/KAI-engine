// Uproszczona fizyka AABB (bez three.js).
// Ciało: { x, y, z } – punkt odniesienia (dolny środek), { vx, vy, vz }, box – przesunięcia AABB względem punktu:
// { minX, maxX, minY, maxY, minZ, maxZ }, dynamic, mass, friction, restitution, grounded.
// Obsługiwane: grawitacja, kolizje ze ścianami/podłogami (obiekty statyczne i dynamiczne),
// wykrywanie podłoża (teren + powierzchnie obiektów), tarcie na podłożu i odbicie.
// Ograniczenie: AABB nie uwzględnia obrotu obiektu wokół osi innych niż Y.

export const EPS = 0.001;

export function aabbOf(b) {
  return {
    minX: b.x + b.box.minX, maxX: b.x + b.box.maxX,
    minY: b.y + b.box.minY, maxY: b.y + b.box.maxY,
    minZ: b.z + b.box.minZ, maxZ: b.z + b.box.maxZ
  };
}

export function overlaps(a, b) {
  return a.minX < b.maxX && a.maxX > b.minX &&
    a.minY < b.maxY && a.maxY > b.minY &&
    a.minZ < b.maxZ && a.maxZ > b.minZ;
}

// colliders: [{ box: {minX..maxZ} absolutnie } (statyczne)] albo [{ body }] (dynamiczne).
function boxOf(c) {
  return c.body ? aabbOf(c.body) : c.box;
}

function resolveAxis(b, colliders, axis) {
  for (const c of colliders) {
    if (c.body === b) continue;
    const me = aabbOf(b);
    const o = boxOf(c);
    if (!overlaps(me, o)) continue;
    const other = c.body || null;
    const share = other ? other.mass / (b.mass + other.mass) : 1;
    if (axis === 'x' || axis === 'z') {
      const lo = axis === 'x' ? 'minX' : 'minZ';
      const hi = axis === 'x' ? 'maxX' : 'maxZ';
      const v = axis === 'x' ? 'vx' : 'vz';
      const penLeft = me[hi] - o[lo];   // przesunięcie w stronę ujemną
      const penRight = o[hi] - me[lo];  // przesunięcie w stronę dodatnią
      let toPositive;
      if (b[v] > 0) toPositive = false;
      else if (b[v] < 0) toPositive = true;
      else toPositive = penRight < penLeft;
      const amount = (toPositive ? penRight : penLeft) + EPS;
      const sign = toPositive ? 1 : -1;
      b[axis === 'x' ? 'x' : 'z'] += sign * amount * share;
      if (other) other[axis === 'x' ? 'x' : 'z'] -= sign * amount * (1 - share);
      b[v] = 0;
    } else {
      const penDown = me.maxY - o.minY; // czubek ciała w głąb przeszkody
      const penUp = o.maxY - me.minY;   // dno ciała w głąb przeszkody
      const landing = b.vy < 0 || (b.vy === 0 && penUp < penDown);
      if (landing) {
        b.y += (penUp + EPS) * share;
        if (other) other.y -= (penUp + EPS) * (1 - share);
        if (b.vy < -2 && b.restitution > 0.05) b.vy = -b.vy * b.restitution;
        else b.vy = 0;
        b.grounded = true;
      } else {
        b.y -= (penDown + EPS) * share;
        if (other) other.y += (penDown + EPS) * (1 - share);
        b.vy = 0;
      }
    }
  }
}

// Krok symulacji jednego ciała. env: { colliders, ground(x,z) -> wysokość | null, gravity }
export function stepBody(b, dt, env) {
  const g = env.gravity ?? -14;
  if (b.dynamic) b.vy += g * dt;
  b.grounded = false;

  b.x += b.vx * dt;
  resolveAxis(b, env.colliders, 'x');
  b.z += b.vz * dt;
  resolveAxis(b, env.colliders, 'z');
  b.y += b.vy * dt;
  resolveAxis(b, env.colliders, 'y');

  const h = env.ground ? env.ground(b.x, b.z) : null;
  if (h !== null && b.y < h) {
    b.y = h;
    if (b.vy < -2 && b.restitution > 0.05) b.vy = -b.vy * b.restitution;
    else b.vy = 0;
    b.grounded = true;
  }
  if (h !== null && Math.abs(b.y - h) < 0.02 && b.vy <= 0) b.grounded = true;

  if (b.grounded) {
    const k = Math.max(0, 1 - (b.friction ?? 0.6) * 12 * dt);
    b.vx *= k;
    b.vz *= k;
  }
  return b;
}

// Ustawia przyspieszenie poziome ciała według wejścia (kierunek znormalizowany, prędkość w m/s).
export function steerBody(b, dirX, dirZ, speed, accel, dt) {
  const tx = dirX * speed, tz = dirZ * speed;
  const k = Math.min(1, accel * dt);
  b.vx += (tx - b.vx) * k;
  b.vz += (tz - b.vz) * k;
}
