// Seeded artwork keeps the ridges identical across hydration and theme changes.
export function forest(m: boolean) {
  let seed = 31,
    r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  let w = m ? 480 : 1000,
    h = m ? 744 : 740,
    x = m ? 354 : 711,
    y = m ? 332 : 271,
    R = m ? 90 : 123;

  let s =
    '<defs><filter id="noise"><feTurbulence baseFrequency=".5" numOctaves="3"/></filter></defs><g class="flock">';
  for (let [a, b, k] of [
    [-74, -27, 0.7],
    [-38, -51, 1],
    [-2, -65, 0.65],
    [26, -48, 0.45],
  ])
    s += `<g transform="translate(${x - R + a + (m ? 126 : 0)} ${y + b - (m ? 112 : 0)}) scale(${k})"><path class="wing" style="animation-delay:-${k}s" d="M-14 -4Q-4 -5 0 3Q4 -7 16 -10" fill="none" stroke="var(--ink)" stroke-linecap="round" stroke-width="3"/></g>`;
  s +=
    '</g><defs><path id="fir" d="M0 -100L9 -72L4 -75L14 -53L7 -57L18 -34L10 -38L22 -15L11 -19L24 0H-24L-11 -19L-22 -15L-10 -38L-18 -34L-7 -57L-14 -53L-4 -75L-9 -72Z"/></defs>';
  function pine(a: number, b: number, l: number) {
    const tree = `<use href="#fir" transform="translate(${a.toFixed(1)} ${b.toFixed(1)}) scale(${(l / 100).toFixed(2)})"/>`;
    return l > 75 ? `<g class="wind" style="animation-delay:-${a % 7}s">${tree}</g>` : tree;
  }
  function ridge(c: string, ys: number[], size: number, rough: number) {
    let d = "",
      trees = "",
      j = 0;
    for (let a = 0; a <= w; a += 2) {
      let u = (a / w) * (ys.length - 1),
        n = Math.floor(u),
        b = ys[n] + ((ys[n + 1] ?? ys[n]) - ys[n]) * (u - n);
      j = 0.87 * j + (r() - 0.5) * rough;
      b += j;
      d += (a ? "L" : "M") + a + " " + b.toFixed(1);
      if (size && r() < 0.46) trees += pine(a, b + 2, size * (0.25 + r() * 0.85));
    }
    s += `<g fill="var(--${c})"><path d="${d}V750H0Z"/>${trees}</g>`;
  }
  ridge(
    "far",
    m
      ? [398, 357, 312, 285, 267, 309, 360, 421, 390, 338, 363]
      : [435, 460, 408, 352, 330, 389, 309, 371, 328, 286, 303],
    0,
    7,
  );
  ridge(
    "mid",
    [389, 418, 465, 474, 503, 457, 430, 391, 416, 362, 335].map((a) => a + (m ? 55 : 0)),
    14,
    4,
  );
  ridge(
    "near",
    [486, 518, 548, 563, 535, 511, 470, 465, 431, 384, 320].map((a) => a + (m ? 72 : 0)),
    42,
    3,
  );
  ridge(
    "base",
    m
      ? [505, 535, 582, 599, 621, 602, 571, 555, 553, 512, 478]
      : [490, 535, 565, 601, 623, 602, 558, 531, 527, 490, 432],
    0,
    2,
  );
  s += '<g fill="var(--base)">';
  for (let i = 0; i < 100; i++) {
    let a = r();
    if (a < 0.43 || a > 0.8)
      s += pine(
        a * w,
        a < 0.43 ? 540 + a * 305 : (m ? 568 : 540) - (a - 0.8) * 410,
        (a < 0.43 ? (0.46 - a) * 335 : (a - 0.78) * 950) * (0.2 + r() * 0.8),
      );
  }
  s += pine(w * 0.967, 526, m ? 246 : 331) + pine(w * 0.901, 528, 186) + "</g>";
  s += '<g class="fireflies">';
  for (let i = 0; i < 21; i++) {
    const left = (0.38 + r() * 0.58) * w,
      top = (0.61 + r() * 0.19) * h;
    s += `<g transform="translate(${left} ${top})"><g class="firefly" style="animation-delay:-${i * 1.73}s;animation-duration:${6 + r() * 6}s"><circle r="6" opacity=".12"/><circle r="2.9" opacity=".24"/><circle r="1.4"/></g></g>`;
  }
  s += "</g>";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none">${s}<rect width="100%" height="100%" filter="url(#noise)" opacity=".11" style="mix-blend-mode:multiply"/></svg>`;
}
