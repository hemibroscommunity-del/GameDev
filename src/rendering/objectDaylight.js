/* v2.3.7483: give the Wheel's props a common daylight before the
 * shape shader lights them. A page can hold timber, slate and leaves
 * together, so work from each paint colour. Read each entry once on
 * page load, writing straight into the existing premultiplied row.
 * The page's indices, opacity, shape and cast-shadow footprint stay put.
 * An empty page name requests the original flat rendering. */
export function objectDaylight(rgb, alpha, n, rgba, page, glow) {
  const building = page.startsWith('buildings-');
  const frost = page.startsWith('frost-');
  const flowers = page.startsWith('verdant-1') || page.startsWith('tidal-2');
  const canopy = page.startsWith('commons-1') || page.startsWith('sky-1')
    || page.startsWith('verdant-') || page.startsWith('mist-1');
  for (let i = 0; i < n; i++) {
    const r = rgb[i * 3], g = rgb[i * 3 + 1], b = rgb[i * 3 + 2], a = alpha[i];
    const y = .299 * r + .587 * g + .114 * b;
    const k = i * 4;
    let red = r, green = g, blue = b;
    // Keep the lantern and fire colours that the shader identifies as
    // glowing. Protect fruit, flowers and coloured crystals on mixed pages.
    const accent = !building && (b > Math.max(r, g) + 48 || (r > g + 64 && (flowers || b > g || r > 2.35 * g)));
    if (page && a && !accent && !(glow && glow(r / 255, g / 255, b / 255))) {
      // Let the painted blacks, snow and specular whites anchor both ends.
      const shade = Math.max(0, 1 - Math.abs(y - 56) / 56);
      const sun = Math.max(0, 1 - Math.abs(y - 176) / 79);
      const weight = Math.max(0, Math.min(1, y / 45, (235 - y) / 50));
      // Pull yellow-green leaves toward olive. Let the shift taper off
      // where the same palette turns to the oranges in bark and fruit.
      const leaf = canopy ? Math.max(0, Math.min(g - b, 2 * (g - b) - 5 * (r - g))) : 0;
      const fade = weight * (frost ? .06 : building ? .19 : .23);
      const warmth = frost ? 0 : sun;
      red   += (y - r) * fade + 8 * warmth - 5 * shade - .19 * leaf;
      green += (y - g) * fade + 4 * warmth + .02 * leaf;
      blue  += (y - b) * fade - 3 * warmth + 3 * shade;
    }
    rgba[k] = Math.round(Math.max(0, Math.min(255, red)) * a / 255);
    rgba[k + 1] = Math.round(Math.max(0, Math.min(255, green)) * a / 255);
    rgba[k + 2] = Math.round(Math.max(0, Math.min(255, blue)) * a / 255);
    rgba[k + 3] = a;
  }
}
