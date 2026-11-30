// Batched, static geometry for the cobalt architectural model in the cover.
export function cityMesh() {
  const vertices = []
  const pigment = new Map()
  let seed = 9437
  function random() {
    seed = (1664525 * seed + 1013904223) >>> 0
    return seed / 4294967296
  }
  function face(a, b, c, color) {
    const u = b.map((v, i) => v - a[i]),
      v = c.map((n, i) => n - a[i])
    const n = [
      u[1] * v[2] - u[2] * v[1],
      u[2] * v[0] - u[0] * v[2],
      u[0] * v[1] - u[1] * v[0],
    ]
    const len = Math.hypot(...n)
    if (!len) return
    if (!pigment.has(color))
      pigment.set(
        color,
        [16, 8, 0].map((s) => ((color >> s) & 255) / 255),
      )
    const normal = n.map((k) => k / len)
    for (const point of [a, b, c])
      vertices.push(...point, ...normal, ...pigment.get(color))
  }
  function quad(a, b, c, d, color) {
    face(a, b, c, color)
    face(a, c, d, color)
  }
  function box(x, y, z, w, h, d, color) {
    const l = x - w / 2,
      r = x + w / 2,
      f = z + d / 2,
      k = z - d / 2,
      t = y + h
    quad([l, t, f], [r, t, f], [r, t, k], [l, t, k], color)
    quad([l, y, f], [r, y, f], [r, t, f], [l, t, f], color)
    quad([r, y, k], [l, y, k], [l, t, k], [r, t, k], color)
    quad([r, y, f], [r, y, k], [r, t, k], [r, t, f], color)
    quad([l, y, k], [l, y, f], [l, t, f], [l, t, k], color)
  }
  // Successive rings give cornices, tapered crowns, trees and map markers a silhouette.
  function turned(x, z, rings, sides, color, phase = 0) {
    const point = (ring, i) => [
      x + ring[1] * Math.cos(phase + (i * 2 * Math.PI) / sides),
      ring[0],
      z + ring[1] * Math.sin(phase + (i * 2 * Math.PI) / sides),
    ]
    for (let j = 1; j < rings.length; j++)
      for (let i = 0; i < sides; i++)
        quad(
          point(rings[j - 1], i),
          point(rings[j], i),
          point(rings[j], i + 1),
          point(rings[j - 1], i + 1),
          color,
        )
    const top = rings[rings.length - 1]
    for (let i = 0; i < sides; i++)
      face([x, top[0], z], point(top, i + 1), point(top, i), color)
  }
  const sidewalk = 0x5277e5,
    trim = 0x6284f5,
    glass = 0x213fa9,
    wall = 0x496de4
  box(0, -0.65, 0, 90, 0.05, 90, 0x1942c7)
  box(0, -0.59, 0, 13.05, 0.49, 13.05, 0x2846ab)
  box(0, -0.1, 0, 13.1, 0.1, 13.1, 0x365bcb)
  function tree(x, z, s = 0.8) {
    turned(
      x,
      z,
      [
        [0.08, 0.057],
        [0.46 * s, 0.045],
      ],
      6,
      0x294bb7,
    )
    turned(
      x,
      z,
      [
        [0.34 * s, 0.08 * s],
        [0.48 * s, 0.21 * s],
        [0.77 * s, 0.19 * s],
        [0.94 * s, 0.06 * s],
        [0.99 * s, 0.009],
      ],
      7,
      0x5275e0,
      random(),
    )
  }
  function building(x, z, w, d, h, type) {
    const y = 0.1,
      top = y + h
    box(x, y, z, w, h, d, type === 1 ? glass : wall)
    const floors = Math.max(2, Math.round(h / 0.26))
    for (let i = 1; i <= floors; i++) {
      const at = y + (h * i) / floors - 0.04
      if (type === 0) {
        box(x, at - 0.08, z, w + 0.006, 0.085, d + 0.006, glass)
      } else {
        box(x, at, z, w + 0.055, 0.04, d + 0.055, trim)
      }
    }
    const columns = Math.max(3, Math.round(w / 0.2))
    for (let i = 0; i <= columns; i++) {
      const t = i / columns - 0.5
      box(
        x + t * (w - 0.035),
        y,
        z,
        0.035,
        h,
        d + 0.025,
        type === 1 ? wall : trim,
      )
      box(
        x,
        y,
        z + t * (d - 0.035),
        w + 0.025,
        h,
        0.035,
        type === 1 ? wall : trim,
      )
    }
    box(x, top, z, w + 0.07, 0.055, d + 0.07, trim)
    box(x, top + 0.055, z, w - 0.12, 0.025, d - 0.12, 0x375acb)
    box(
      x - w * 0.16,
      top + 0.08,
      z + d * 0.12,
      w * 0.32,
      0.15,
      d * 0.25,
      sidewalk,
    )
    if (h > 2) {
      box(
        x + w * 0.17,
        top + 0.08,
        z - d * 0.15,
        w * 0.25,
        0.09,
        d * 0.22,
        wall,
      )
      turned(
        x - w * 0.16,
        z + d * 0.12,
        [
          [top + 0.23, 0.023],
          [top + 0.54, 0.012],
        ],
        5,
        trim,
      )
    }
  }
  function house(x, z, w, d) {
    const y = 0.1,
      h = 0.42 + random() * 0.19
    box(x, y, z, w, h, d, sidewalk)
    const a = [x - w * 0.56, y + h, z + d * 0.55],
      b = [x + w * 0.56, y + h, z + d * 0.55],
      c = [x + w * 0.56, y + h, z - d * 0.55],
      d2 = [x - w * 0.56, y + h, z - d * 0.55],
      left = [x - w * 0.41, y + h + 0.22, z],
      right = [x + w * 0.41, y + h + 0.22, z]
    quad(a, b, right, left, wall)
    quad(left, right, c, d2, wall)
    face(b, c, right, trim)
    face(d2, a, left, trim)
    for (const sign of [-1, 1])
      box(x + sign * w * 0.25, y + 0.15, z + d / 2, 0.14, 0.16, 0.015, glass)
  }
  function pavilion(x, z) {
    // Radial concrete fins curl outward above a shallow dome.
    turned(
      x,
      z,
      [
        [0.1, 0.91],
        [0.18, 0.89],
        [0.31, 0.67],
        [0.66, 0.23],
      ],
      22,
      sidewalk,
    )
    for (let i = 0; i < 14; i++) {
      const angle = (i * 2 * Math.PI) / 14
      const at = (r, h, a) => [x + r * Math.cos(a), h, z + r * Math.sin(a)]
      const profile = [
        [0.91, 0.18],
        [0.61, 0.36],
        [0.32, 0.72],
        [0.22, 1.07],
        [0.34, 1.41],
      ]
      for (let j = 1; j < profile.length; j++) {
        const [r0, h0] = profile[j - 1],
          [r, h] = profile[j]
        const a = at(r0, h0, angle - 0.065),
          b = at(r0, h0, angle + 0.065)
        const c = at(r, h, angle + 0.065),
          d = at(r, h, angle - 0.065)
        quad(a, d, c, b, trim)
        quad(
          a,
          at(r0 - 0.1, h0, angle - 0.065),
          at(r - 0.1, h, angle - 0.065),
          d,
          wall,
        )
      }
    }
  }
  function arcade(x, z) {
    box(x, 0.1, z, 1.58, 0.2, 0.91, trim)
    for (const side of [-1, 1])
      box(x + side * 0.55, 0.3, z, 0.28, 0.44, 0.72, wall)
    for (let i = 0; i < 18; i++) {
      const end = ((i + 1) * Math.PI) / 18,
        start = (i * Math.PI) / 18
      const point = (angle, r, depth) => [
        x + Math.cos(angle) * r,
        0.71 + Math.sin(angle) * r,
        z + depth,
      ]
      quad(
        point(start, 0.7, 0.36),
        point(end, 0.7, 0.36),
        point(end, 0.41, 0.36),
        point(start, 0.41, 0.36),
        sidewalk,
      )
      quad(
        point(start, 0.7, -0.36),
        point(end, 0.7, -0.36),
        point(end, 0.7, 0.36),
        point(start, 0.7, 0.36),
        trim,
      )
      quad(
        point(start, 0.41, 0.36),
        point(end, 0.41, 0.36),
        point(end, 0.41, -0.36),
        point(start, 0.41, -0.36),
        wall,
      )
    }
  }
  const lanes = [-4.8, -2.4, 0, 2.4, 4.8]
  for (const c of [-6, -3.6, -1.2, 1.2, 3.6, 6]) {
    for (let i = -6; i <= 6; i += 0.64) {
      box(c, 0.005, i, 0.018, 0.009, 0.19, 0x7591e2)
      box(i, 0.005, c, 0.19, 0.009, 0.018, 0x7591e2)
    }
  }
  for (const [ix, x] of lanes.entries())
    for (const [iz, z] of lanes.entries()) {
      box(x, 0.01, z, 1.99, 0.08, 1.99, sidewalk)
      if (ix === 1 && iz === 3) {
        pavilion(x, z)
        continue
      }
      if (ix === 3 && iz === 3) {
        arcade(x, z)
        continue
      }
      if (
        (ix === 0 && iz === 3) ||
        (ix === 4 && iz === 0) ||
        (ix === 3 && iz === 4) ||
        (ix === 2 && iz === 2)
      ) {
        for (let j = 0; j < 7; j++) {
          const tx = (random() - 0.5) * 1.5,
            tz = (random() - 0.5) * 1.5
          if (ix !== 4 || tz < -0.5)
            tree(x + tx, z + tz, 0.68 + random() * 0.55)
        }
        continue
      }
      if (ix + iz < 4) {
        const h = 1.12 + random() * 1.55 + (ix === 1 && iz === 1 ? 2.05 : 0)
        building(
          x - 0.14,
          z - 0.19,
          1.07 + random() * 0.2,
          0.89 + random() * 0.29,
          h,
          ix % 2,
        )
        house(x + 0.53, z + 0.64, 0.54, 0.48)
      } else if ((ix + 2 * iz) % 3 === 0 && ix + iz < 7) {
        building(x, z - 0.21, 1.36, 0.94, 0.83 + random() * 0.72, 1)
      } else {
        house(x - 0.43, z - 0.39, 0.71, 0.75)
        house(x + 0.43, z - 0.27, 0.69, 0.71)
        house(x - 0.28, z + 0.49, 0.85, 0.57)
      }
      tree(x - 0.74, z + 0.71, 0.67 + random() * 0.3)
      tree(x + 0.76, z - 0.74, 0.64 + random() * 0.36)
    }
  const route = [
    [-1.2, 6.19],
    [-1.2, 3.6],
    [1.2, 3.6],
    [1.2, 1.2],
    [-1.2, 1.2],
    [-1.2, -1.2],
    [3.6, -1.2],
    [3.6, -3.6],
    [4.8, -3.6],
    [4.8, -4.57],
  ]
  for (let i = 0; i < route.length; i++) {
    const [x, z] = route[i]
    turned(
      x,
      z,
      [
        [0.02, 0.132],
        [0.17, 0.132],
      ],
      16,
      0xff851d,
    )
    if (i) {
      const [a, b] = route[i - 1]
      box(
        (x + a) / 2,
        0.02,
        (z + b) / 2,
        Math.abs(x - a) || 0.264,
        0.15,
        Math.abs(z - b) || 0.264,
        0xff8924,
      )
    }
    if ([0, 2, 5, 7, 9].includes(i)) {
      const r = i === 9 ? 0.44 : 0.235
      turned(
        x,
        z,
        [
          [0.16, r],
          [0.27, r],
          [0.3, r * 0.93],
        ],
        28,
        0xffbc72,
      )
      turned(
        x,
        z,
        [
          [0.299, r * 0.58],
          [0.308, r * 0.58],
        ],
        24,
        0xdb4c0b,
      )
    }
  }
  return new Float32Array(vertices)
}
