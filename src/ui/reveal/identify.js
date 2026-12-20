/* Only a type and a silhouette leave the closed seal. Timings are seconds.
 * Rare, Elite and Godly have the same first turn. The last two share a
 * second turn. Only the worker supplies a result. */
export const TURN = 1.65;
export const TICKS = [0.06, .14, .22, .30, .38, .46, .54, .62, .7, .8, .91, 1.04, 1.19, 1.38, 1.6];
export const landsAt = (grade) => grade === 'rare' ? TURN : 2 * TURN;
export const holdsFor = (grade) => grade === 'godly' ? 3.5 : grade === 'elite' ? 2 : 1.8;
export const finishCue = (grade) => grade === 'godly' ? 'revealGodly' : grade === 'elite' ? 'revealElite' : 'revealRare';
export function itemKind(type) {
  return ({ sword: 'Sword', greatsword: 'Greatsword', staff: 'Staff', bow: 'Bow',
    armor: 'Chest armor', legs: 'Greaves', shield: 'Shield', cape: 'Cape', amulet: 'Amulet', jewel: 'Jewel'
  })[type] || 'Weapon';
}
export function shadeIcon(c, img, n) {
  c.clearRect(0, 0, n, n);
  c.drawImage(img, 0, 0, n, n);
  c.globalCompositeOperation = 'source-in';
  c.fillStyle = '#121c27';
  c.fillRect(0, 0, n, n);
  c.globalCompositeOperation = 'source-over';
}
const spectrum = ['#ff98a1','#ffd886','#acfcb4','#82e5ff','#cf9dff','#ff9bc5'];
const tau = Math.PI * 2;
const clamp = (x) => Math.max(0, Math.min(1, x));
export function paintReveal(c, secs, item, icon, silhouette, still = false) {
  const age = secs - landsAt(item.quality), open = age >= 0, second = secs >= TURN && !open;
  const phase = clamp((secs - (second ? TURN : 0)) / TURN);
  const tier = open ? item.quality : second ? 'elite' : null;
  const high = tier === 'godly', gold = tier === 'elite';
  const hue = high ? '#efd0ff' : gold ? '#ffac60' : tier ? '#8fcfff' : '#ffe2a7';
  const hot = high ? '#cb75fb' : gold ? '#e16f19' : tier ? '#287cef' : '#c89554';
  const seal = high ? '#ffffff' : gold ? '#ffda96' : tier ? '#cde4ff' : '#ffe7bb';
  const flash = !still && open ? Math.exp(-age * 6) : 0;
  const spin = still || open ? 0 : (1 - (1 - phase) ** 1.82) * tau * 1.5;
  function circle(r, ink, width = 0) {
    c.beginPath(); c.arc(0, 0, r, 0, tau);
    if (width) { c.strokeStyle = ink; c.lineWidth = width; c.stroke(); }
    else { c.fillStyle = ink; c.fill(); }
  }
  function diamond(x, y, w, h, ink) {
    c.fillStyle = ink;
    c.beginPath(); c.moveTo(x, y - h); c.lineTo(x + w, y);
    c.lineTo(x, y + h); c.lineTo(x - w, y); c.closePath(); c.fill();
  }
  function text(s, y, size, fill, title = false) {
    c.font = 'bold ' + size + (title ? 'px Georgia, serif' : 'px "Source Sans 3", sans-serif');
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineWidth = 4; c.lineJoin = 'round'; c.strokeStyle = '#09111d'; c.strokeText(s, 0, y, 316);
    c.fillStyle = fill; c.fillText(s, 0, y, 316);
  }
  c.save();
  c.translate(200, 181);
  const back = c.createRadialGradient(0, 0, 86, 0, 0, 192);
  back.addColorStop(0, '#060d17f5'); back.addColorStop(.64, '#040a14ae'); back.addColorStop(1, '#070f1800');
  circle(192, back);
  const dye = c.createLinearGradient(-80, 0, 80, 0);
  spectrum.forEach((color, i) => dye.addColorStop(i / 5, color));
  if (open && !still) {
    for (let i = 0; i < (high ? 36 : 20); i++) {
      c.save(); c.rotate((i * tau / (high ? 36 : 20)) + age * .10);
      const light = high ? spectrum[i % 6] : hue;
      c.globalAlpha *= .23 + flash * .6;
      diamond(0, -120, i % 2 ? 4 : 8, (high ? 68 : 45) * (.76 + .21 * Math.sin(i * 25 + age * 4)), light);
      c.restore();
    }
  }
  circle(121, '#101b26'); circle(121, '#0a111c', 5); circle(120, seal, 2);
  circle(114, '#5c4431', 3); circle(110, '#c39561', 1);
  const glow = c.createRadialGradient(0, 0, 1, 0, 0, 99);
  glow.addColorStop(0, open ? '#fff7da' : '#f6ddac'); glow.addColorStop(.55, hot);
  glow.addColorStop(1, '#0d2132'); circle(101, glow);
  c.save(); c.rotate(spin);
  for (let i = 0; i < 60; i++) {
    const bright = high ? spectrum[Math.floor(i / 10)] : seal;
    c.rotate(tau / 60);
    if (!(i % 5)) diamond(0, -110, 4, 7, bright);
    else { c.fillStyle = i % 2 ? '#876749' : bright; c.fillRect(-.7, -114, 1.4, 5); }
  }
  c.restore();
  circle(100, high ? dye : hue, 2);
  if (!open) {
    c.strokeStyle = hue; c.lineWidth = 3;
    c.beginPath(); c.arc(0, 0, 125, -Math.PI / 2, tau * phase - Math.PI / 2); c.stroke();
  }
  const locks = high ? 8 : gold ? 4 : 2;
  for (let i = 0; i < locks; i++) {
    c.save(); c.rotate(i * tau / locks);
    diamond(0, -119, 10, 17, '#26232c'); diamond(0, -119, 8, 14, seal);
    diamond(0, -119, 5, 9, high ? spectrum[i % 6] : hot); c.restore();
  }
  c.save();
  const kick = still || !open ? 1 : 1 - .25 * Math.exp(-age * 10) * Math.cos(age * 24);
  c.scale(kick, kick);
  const pic = open ? icon : silhouette;
  if (pic) c.drawImage(pic, -77, -77, 154, 154);
  if (!open) text('?', 3, 80, '#fff3c2', true);
  if (flash > .015) { c.globalAlpha = flash * .86; circle(98, '#ffffed'); }
  c.restore();
  if (open && !still) for (let i = 0; i < (high ? 55 : 25); i++) {
    const t = age - (i % 6) * .034, a = i * 2.4;
    if (t < 0 || t > 1.25) continue;
    const r = 87 + (99 + i % 4 * 55) * t / (1 + t * 1.8);
    const x = Math.cos(a) * r, y = Math.sin(a) * r - t * 65 + t * t * 125;
    if (Math.abs(y) > 171 || Math.abs(x) > 189) continue;
    const w = (1 - t / 1.25) * (2 + (i % 3));
    diamond(x, y, w, w * 2, high ? spectrum[i % 6] : seal);
  }
  const type = itemKind(item.itemType || item.kind);
  const caption = open ? String(item.quality).toUpperCase() : second ? 'ELITE OR BETTER' : 'IDENTIFYING';
  const banner = c.createLinearGradient(-190, 0, 190, 0);
  banner.addColorStop(0, '#09111c00'); banner.addColorStop(.20, '#09111cf7');
  banner.addColorStop(.8, '#09111cf7'); banner.addColorStop(1, '#09111c00');
  c.fillStyle = banner; c.fillRect(-190, 140, 380, 91);
  c.fillStyle = seal; c.fillRect(-95, 141, 190, 1);
  text(caption, 166, open ? 30 : 20, high ? dye : hue, true);
  text(open ? item.name : type, 201, open ? 22 : 23, open ? (high ? dye : hue) : '#fff3d7');
  c.restore();
}
