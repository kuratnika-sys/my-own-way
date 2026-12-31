// GeoJSON rings must be split at the antimeridian before planar tile indexing.
// Keep country features/IDs intact so visits and hit testing use the same identity.
function clip(ring, boundary, keepRight) {
  const result = [];
  const inside = point => keepRight ? point[0] >= boundary : point[0] <= boundary;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[(i + ring.length - 1) % ring.length], b = ring[i];
    if (inside(a) !== inside(b)) {
      const ratio = (boundary - a[0]) / (b[0] - a[0]);
      result.push([boundary, a[1] + ratio * (b[1] - a[1])]);
    }
    if (inside(b)) result.push(b);
  }
  return result;
}

function unwrap(ring) {
  const result = [ring[0].slice()];
  for (const [longitude, latitude] of ring.slice(1, -1)) {
    let x = longitude;
    while (x - result.at(-1)[0] > 180) x -= 360;
    while (x - result.at(-1)[0] < -180) x += 360;
    result.push([x, latitude]);
  }
  return result;
}

function close(ring) {
  const clean = ring.filter((point, i) => !i || point[0] !== ring[i - 1][0] || point[1] !== ring[i - 1][1]);
  if (clean.length < 3) return [];
  if (clean[0][0] !== clean.at(-1)[0] || clean[0][1] !== clean.at(-1)[1]) clean.push(clean[0].slice());
  return clean;
}

export function normalizeWorldGeometry(collection) {
  return { ...collection, features: collection.features.map(feature => {
    const polygons = feature.geometry.type === 'Polygon' ? [feature.geometry.coordinates] : feature.geometry.coordinates;
    const output = [];
    for (const polygon of polygons) {
      // A ring circling the South Pole needs its closing edge through the pole,
      // rather than a horizontal chord through the entire Mercator world.
      if (feature.id === '010' && polygon[0].some((p, i, ring) => i && Math.abs(p[0] - ring[i - 1][0]) > 359)) {
        const ring = [];
        polygon[0].forEach((point, i, original) => {
          if (i && Math.abs(point[0] - original[i - 1][0]) > 359) {
            const previous = original[i - 1];
            ring.push([previous[0], -90], [previous[0] / 2, -90], [0, -90], [point[0] / 2, -90], [point[0], -90]);
          }
          ring.push(point);
        });
        output.push([ring, ...polygon.slice(1)]);
        continue;
      }
      if (!polygon.some(ring => ring.some((p, i) => i && Math.abs(p[0] - ring[i - 1][0]) > 180))) {
        output.push(polygon); continue;
      }
      const rings = polygon.map(unwrap);
      const outerMean = rings[0].reduce((sum, p) => sum + p[0], 0) / rings[0].length;
      // Keep holes in the same longitude copy as their outer ring.
      for (const hole of rings.slice(1)) {
        const mean = hole.reduce((sum, p) => sum + p[0], 0) / hole.length;
        const shift = Math.round((outerMean - mean) / 360) * 360;
        hole.forEach(p => { p[0] += shift; });
      }
      const xs = rings[0].map(p => p[0]);
      const firstBand = Math.floor((Math.min(...xs) + 180) / 360);
      const lastBand = Math.floor((Math.max(...xs) + 180) / 360);
      for (let band = firstBand; band <= lastBand; band++) {
        const clipped = rings.map(ring => close(clip(clip(ring, -180 + band * 360, true), 180 + band * 360, false))
          .map(([x, y]) => [x - band * 360, y]));
        if (clipped[0].length >= 4) output.push(clipped.filter(ring => ring.length >= 4));
      }
    }
    return { ...feature, geometry: { type: 'MultiPolygon', coordinates: output } };
  }) };
}

// Polygon closure is required for fills, but these artificial edges are not
// coastlines. Drawing them as lines produces seams and a ring around the pole.
export function worldOutlines(collection) {
  return { type: 'FeatureCollection', features: collection.features.map(feature => {
    const lines = [];
    for (const polygon of feature.geometry.coordinates) for (const ring of polygon) {
      let line = [];
      for (let i = 1; i < ring.length; i++) {
        const a = ring[i - 1], b = ring[i];
        const seam = Math.abs(a[0]) === 180 && a[0] === b[0];
        const polarClosure = a[1] <= -85.05112878 && b[1] <= -85.05112878;
        if (seam || polarClosure) {
          if (line.length > 1) lines.push(line);
          line = [];
        } else {
          if (!line.length) line.push(a);
          line.push(b);
        }
      }
      if (line.length > 1) lines.push(line);
    }
    return { type: 'Feature', id: feature.id, properties: feature.properties, geometry: { type: 'MultiLineString', coordinates: lines } };
  }) };
}
