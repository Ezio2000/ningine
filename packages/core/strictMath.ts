// TypeScript port of Sun fdlibm 5.3 (https://netlib.org/fdlibm/).
// Keep the original rounding points, split constants and evaluation order.
/*!
 * Copyright (C) 1993 by Sun Microsystems, Inc. All rights reserved.
 * Copyright (C) 2004 by Sun Microsystems, Inc. All rights reserved.
 * Copyright 2004 Sun Microsystems, Inc.  All Rights Reserved.
 * Developed at SunSoft, a Sun Microsystems, Inc. business.
 * Permission to use, copy, modify, and distribute this
 * software is freely granted, provided that this notice
 * is preserved.
 */
export const STRICT_MATH_VERSION = 1;
export const StrictMath = Object.freeze({ sin, cos, tan, atan2, exp, log, pow });
const bits = new DataView(new ArrayBuffer(8));
function high(x: number) {
  bits.setFloat64(0, x, false);
  return bits.getInt32(0, false);
}
function low(x: number) {
  bits.setFloat64(0, x, false);
  return bits.getInt32(4, false);
}
function setHigh(x: number, h: number) {
  bits.setFloat64(0, x, false);
  bits.setInt32(0, h, false);
  return bits.getFloat64(0, false);
}
function clearLow(x: number) {
  bits.setFloat64(0, x, false);
  bits.setInt32(4, 0, false);
  return bits.getFloat64(0, false);
}
function fabs(x: number) {
  return high(x) < 0 ? -x : x;
}
// Only used for normal, nonnegative arguments in reduction and the last scaling of pow.
function scalbn(x: number, n: number) {
  if (x === 0) return x;
  const h = high(x) + (n << 20);
  if (h >> 20 > 0) return setHigh(x, h);
  return setHigh(x, h + (54 << 20)) * 5.55111512312578270212e-17;
}
function floorPositive(x: number) {
  const k = (high(x) >>> 20) - 1023;
  if (k < 0) return 0;
  if (k >= 52) return x;
  if (k < 20) return clearLow(setHigh(x, high(x) & ~(0xfffff >> k)));
  bits.setFloat64(0, x, false);
  bits.setUint32(4, bits.getUint32(4, false) & ~(0xffffffff >>> (k - 20)), false);
  return bits.getFloat64(0, false);
}
function sin(x: number): number {
  if ((high(x) & 0x7fffffff) <= 0x3fe921fb) return kernelSin(x, 0, 0);
  const y: [number, number] = [0, 0],
    n = reduce(x, y);
  switch (n & 3) {
    case 0:
      return kernelSin(y[0], y[1], 1);
    case 1:
      return kernelCos(y[0], y[1]);
    case 2:
      return -kernelSin(y[0], y[1], 1);
    default:
      return -kernelCos(y[0], y[1]);
  }
}
function cos(x: number): number {
  if ((high(x) & 0x7fffffff) <= 0x3fe921fb) return kernelCos(x, 0);
  const y: [number, number] = [0, 0],
    n = reduce(x, y);
  switch (n & 3) {
    case 0:
      return kernelCos(y[0], y[1]);
    case 1:
      return -kernelSin(y[0], y[1], 1);
    case 2:
      return -kernelCos(y[0], y[1]);
    default:
      return kernelSin(y[0], y[1], 1);
  }
}
function tan(x: number): number {
  if ((high(x) & 0x7fffffff) <= 0x3fe921fb) return kernelTan(x, 0, 1);
  const y: [number, number] = [0, 0],
    n = reduce(x, y);
  return kernelTan(y[0], y[1], 1 - ((n & 1) << 1));
}

// e_log.c
function log(x: number): number {
  const ln2_hi = 6.9314718036912381649e-1,
    ln2_lo = 1.90821492927058770002e-10,
    two54 = 1.8014398509481984e16,
    Lg1 = 6.66666666666673513e-1,
    Lg2 = 3.999999999940941908e-1,
    Lg3 = 2.857142874366239149e-1,
    Lg4 = 2.222219843214978396e-1,
    Lg5 = 1.818357216161805012e-1,
    Lg6 = 1.531383769920937332e-1,
    Lg7 = 1.479819860511658591e-1;

  const zero = 0.0;
  let hfsq: number, f: number, s: number, z: number, R: number, w: number, t1: number, t2: number, dk: number;
  let k: number, hx: number, i: number, j: number;
  let lx: number;
  hx = high(x);
  lx = low(x);
  k = 0;
  if (hx < 0x00100000) {
    if (((hx & 0x7fffffff) | lx) === 0) return -two54 / zero;
    if (hx < 0) return (x - x) / zero;
    k -= 54;
    x *= two54;
    hx = high(x);
  }
  if (hx >= 0x7ff00000) return x + x;
  k += (hx >> 20) - 1023;
  hx &= 0x000fffff;
  i = (hx + 0x95f64) & 0x100000;
  x = setHigh(x, hx | (i ^ 0x3ff00000));
  k += i >> 20;
  f = x - 1.0;
  if ((0x000fffff & (2 + hx)) < 3) {
    if (f === zero)
      if (k === 0) return zero;
      else {
        dk = k;
        return dk * ln2_hi + dk * ln2_lo;
      }
    R = f * f * (0.5 - 0.33333333333333333 * f);
    if (k === 0) return f - R;
    else {
      dk = k;
      return dk * ln2_hi - (R - dk * ln2_lo - f);
    }
  }
  s = f / (2.0 + f);
  dk = k;
  z = s * s;
  i = hx - 0x6147a;
  w = z * z;
  j = 0x6b851 - hx;
  t1 = w * (Lg2 + w * (Lg4 + w * Lg6));
  t2 = z * (Lg1 + w * (Lg3 + w * (Lg5 + w * Lg7)));
  i |= j;
  R = t2 + t1;
  if (i > 0) {
    hfsq = 0.5 * f * f;
    if (k === 0) return f - (hfsq - s * (hfsq + R));
    else return dk * ln2_hi - (hfsq - (s * (hfsq + R) + dk * ln2_lo) - f);
  } else {
    if (k === 0) return f - s * (f - R);
    else return dk * ln2_hi - (s * (f - R) - dk * ln2_lo - f);
  }
}
// e_exp.c
function exp(x: number): number {
  const one = 1.0,
    halF = [0.5, -0.5],
    huge = 1.0e300,
    twom1000 = 9.3326361850321887899e-302,
    o_threshold = 7.09782712893383973096e2,
    u_threshold = -7.4513321910194110842e2,
    ln2HI = [6.9314718036912381649e-1, -6.9314718036912381649e-1],
    ln2LO = [1.90821492927058770002e-10, -1.90821492927058770002e-10],
    invln2 = 1.442695040888963387,
    P1 = 1.66666666666666019037e-1,
    P2 = -2.77777777770155933842e-3,
    P3 = 6.61375632143793436117e-5,
    P4 = -1.6533902205465251539e-6,
    P5 = 4.13813679705723846039e-8;
  let y: number,
    hi = 0,
    lo = 0,
    c: number,
    t: number;
  let k = 0,
    xsb: number;
  let hx: number;
  hx = high(x);
  xsb = (hx >> 31) & 1;
  hx &= 0x7fffffff;
  if (hx >= 0x40862e42) {
    if (hx >= 0x7ff00000) {
      if (((hx & 0xfffff) | low(x)) !== 0) return x + x;
      else return xsb === 0 ? x : 0.0;
    }
    if (x > o_threshold) return huge * huge;
    if (x < u_threshold) return twom1000 * twom1000;
  }
  if (hx > 0x3fd62e42) {
    if (hx < 0x3ff0a2b2) {
      hi = x - ln2HI[xsb]!;
      lo = ln2LO[xsb]!;
      k = 1 - xsb - xsb;
    } else {
      k = (invln2 * x + halF[xsb]!) | 0;
      t = k;
      hi = x - t * ln2HI[0]!;
      lo = t * ln2LO[0]!;
    }
    x = hi - lo;
  } else if (hx < 0x3e300000) {
    if (huge + x > one) return one + x;
  } else k = 0;
  t = x * x;
  c = x - t * (P1 + t * (P2 + t * (P3 + t * (P4 + t * P5))));
  if (k === 0) return one - ((x * c) / (c - 2.0) - x);
  else y = one - (lo - (x * c) / (2.0 - c) - hi);
  if (k >= -1021) {
    y = setHigh(y, high(y) + (k << 20));
    return y;
  } else {
    y = setHigh(y, high(y) + ((k + 1000) << 20));
    return y * twom1000;
  }
}
// e_pow.c
function pow(x: number, y: number): number {
  const bp = [1.0, 1.5],
    dp_h = [0.0, 5.84962487220764160156e-1],
    dp_l = [0.0, 1.35003920212974897128e-8],
    zero = 0.0,
    one = 1.0,
    two = 2.0,
    two53 = 9007199254740992.0,
    huge = 1.0e300,
    tiny = 1.0e-300,
    L1 = 5.99999999999994648725e-1,
    L2 = 4.28571428578550184252e-1,
    L3 = 3.33333329818377432918e-1,
    L4 = 2.72728123808534006489e-1,
    L5 = 2.30660745775561754067e-1,
    L6 = 2.06975017800338417784e-1,
    P1 = 1.66666666666666019037e-1,
    P2 = -2.77777777770155933842e-3,
    P3 = 6.61375632143793436117e-5,
    P4 = -1.6533902205465251539e-6,
    P5 = 4.13813679705723846039e-8,
    lg2 = 6.93147180559945286227e-1,
    lg2_h = 6.93147182464599609375e-1,
    lg2_l = -1.90465429995776804525e-9,
    ovt = 8.0085662595372944372e-17,
    cp = 9.61796693925975554329e-1,
    cp_h = 9.61796700954437255859e-1,
    cp_l = -7.02846165095275826516e-9,
    ivln2 = 1.442695040888963387,
    ivln2_h = 1.44269502162933349609,
    ivln2_l = 1.92596299112661746887e-8;
  let z: number, ax: number, z_h: number, z_l: number, p_h: number, p_l: number;
  let y1: number, t1: number, t2: number, r: number, s: number, t: number, u: number, v: number, w: number;
  let i: number, j: number, k: number, yisint: number, n: number;
  let hx: number, hy: number, ix: number, iy: number;
  let lx: number, ly: number;
  hx = high(x);
  lx = low(x);
  hy = high(y);
  ly = low(y);
  ix = hx & 0x7fffffff;
  iy = hy & 0x7fffffff;
  if ((iy | ly) === 0) return one;
  if (ix > 0x7ff00000 || (ix === 0x7ff00000 && lx !== 0) || iy > 0x7ff00000 || (iy === 0x7ff00000 && ly !== 0))
    return x + y;
  // Negative bases require the exact parity of y (0 non-integer, 1 odd, 2 even).
  yisint = 0;
  if (hx < 0) {
    if (iy >= 0x43400000) yisint = 2;
    else if (iy >= 0x3ff00000) {
      k = (iy >> 20) - 0x3ff;
      if (k > 20) {
        j = ly >>> (52 - k);
        if (j << (52 - k) === ly) yisint = 2 - (j & 1);
      } else if (ly === 0) {
        j = iy >> (20 - k);
        if (j << (20 - k) === iy) yisint = 2 - (j & 1);
      }
    }
  }
  if (ly === 0) {
    if (iy === 0x7ff00000) {
      if (((ix - 0x3ff00000) | lx) === 0) return y - y;
      else if (ix >= 0x3ff00000) return hy >= 0 ? y : zero;
      else return hy < 0 ? -y : zero;
    }
    if (iy === 0x3ff00000) {
      if (hy < 0) return one / x;
      else return x;
    }
    if (hy === 0x40000000) return x * x;
    if (hy === 0x3fe00000) {
      if (hx >= 0) return Math.sqrt(x);
    }
  }
  ax = fabs(x);
  if (lx === 0) {
    if (ix === 0x7ff00000 || ix === 0 || ix === 0x3ff00000) {
      z = ax;
      if (hy < 0) z = one / z;
      if (hx < 0) {
        if (((ix - 0x3ff00000) | yisint) === 0) {
          z = (z - z) / (z - z);
        } else if (yisint === 1) z = -z;
      }
      return z;
    }
  }
  n = (hx >> 31) + 1;
  if ((n | yisint) === 0) return (x - x) / (x - x);
  s = one;
  if ((n | (yisint - 1)) === 0) s = -one;
  if (iy > 0x41e00000) {
    if (iy > 0x43f00000) {
      if (ix <= 0x3fefffff) return hy < 0 ? huge * huge : tiny * tiny;
      if (ix >= 0x3ff00000) return hy > 0 ? huge * huge : tiny * tiny;
    }
    if (ix < 0x3fefffff) return hy < 0 ? s * huge * huge : s * tiny * tiny;
    if (ix > 0x3ff00000) return hy > 0 ? s * huge * huge : s * tiny * tiny;
    t = ax - one;
    w = t * t * (0.5 - t * (0.3333333333333333333333 - t * 0.25));
    u = ivln2_h * t;
    v = t * ivln2_l - w * ivln2;
    t1 = u + v;
    t1 = clearLow(t1);
    t2 = v - (t1 - u);
  } else {
    let ss: number, s2: number, s_h: number, s_l: number, t_h: number, t_l: number;
    n = 0;
    if (ix < 0x00100000) {
      ax *= two53;
      n -= 53;
      ix = high(ax);
    }
    n += (ix >> 20) - 0x3ff;
    j = ix & 0x000fffff;
    ix = j | 0x3ff00000;
    if (j <= 0x3988e) k = 0;
    else if (j < 0xbb67a) k = 1;
    else {
      k = 0;
      n += 1;
      ix -= 0x00100000;
    }
    ax = setHigh(ax, ix);
    u = ax - bp[k]!;
    v = one / (ax + bp[k]!);
    ss = u * v;
    s_h = ss;
    s_h = clearLow(s_h);
    t_h = zero;
    t_h = setHigh(t_h, ((ix >> 1) | 0x20000000) + 0x00080000 + (k << 18));
    t_l = ax - (t_h - bp[k]!);
    s_l = v * (u - s_h * t_h - s_h * t_l);
    s2 = ss * ss;
    r = s2 * s2 * (L1 + s2 * (L2 + s2 * (L3 + s2 * (L4 + s2 * (L5 + s2 * L6)))));
    r += s_l * (s_h + ss);
    s2 = s_h * s_h;
    t_h = 3.0 + s2 + r;
    t_h = clearLow(t_h);
    t_l = r - (t_h - 3.0 - s2);
    u = s_h * t_h;
    v = s_l * t_h + t_l * ss;
    p_h = u + v;
    p_h = clearLow(p_h);
    p_l = v - (p_h - u);
    z_h = cp_h * p_h;
    z_l = cp_l * p_h + p_l * cp + dp_l[k]!;
    t = n;
    t1 = z_h + z_l + dp_h[k]! + t;
    t1 = clearLow(t1);
    t2 = z_l - (t1 - t - dp_h[k]! - z_h);
  }
  // Multiply the split log2(|x|) by y before reconstructing the exponential.
  y1 = y;
  y1 = clearLow(y1);
  p_l = (y - y1) * t1 + y * t2;
  p_h = y1 * t1;
  z = p_l + p_h;
  j = high(z);
  i = low(z);
  if (j >= 0x40900000) {
    if (((j - 0x40900000) | i) !== 0) return s * huge * huge;
    else {
      if (p_l + ovt > z - p_h) return s * huge * huge;
    }
  } else if ((j & 0x7fffffff) >= 0x4090cc00) {
    if (((j - 0xc090cc00) | i) !== 0) return s * tiny * tiny;
    else {
      if (p_l <= z - p_h) return s * tiny * tiny;
    }
  }
  i = j & 0x7fffffff;
  k = (i >> 20) - 0x3ff;
  n = 0;
  if (i > 0x3fe00000) {
    n = j + (0x00100000 >> (k + 1));
    k = ((n & 0x7fffffff) >> 20) - 0x3ff;
    t = zero;
    t = setHigh(t, n & ~(0x000fffff >> k));
    n = ((n & 0x000fffff) | 0x00100000) >> (20 - k);
    if (j < 0) n = -n;
    p_h -= t;
  }
  t = p_l + p_h;
  t = clearLow(t);
  u = t * lg2_h;
  v = (p_l - (t - p_h)) * lg2 + t * lg2_l;
  z = u + v;
  w = v - (z - u);
  t = z * z;
  t1 = z - t * (P1 + t * (P2 + t * (P3 + t * (P4 + t * P5))));
  r = (z * t1) / (t1 - two) - (w + z * w);
  z = one - (r - z);
  j = high(z);
  j += n << 20;
  if (j >> 20 <= 0) z = scalbn(z, n);
  else z = setHigh(z, high(z) + (n << 20));
  return s * z;
}
// s_atan.c
const atanhi = [
  4.63647609000806093515e-1, 7.85398163397448278999e-1, 9.82793723247329054082e-1, 1.570796326794896558,
];

const atanlo = [
  2.26987774529616870924e-17, 3.06161699786838301793e-17, 1.39033110312309984516e-17, 6.12323399573676603587e-17,
];

const aT = [
  3.33333333333329318027e-1, -1.99999999998764832476e-1, 1.42857142725034663711e-1, -1.1111110405462355788e-1,
  9.09088713343650656196e-2, -7.69187620504482999495e-2, 6.66107313738753120669e-2, -5.83357013379057348645e-2,
  4.97687799461593236017e-2, -3.6531572744216915527e-2, 1.62858201153657823623e-2,
];

// atan uses four intervals with split high/low values at their centers.
function atan(x: number): number {
  const one = 1.0,
    huge = 1.0e300;
  let w: number, s1: number, s2: number, z: number;
  let ix: number, hx: number, id: number;
  hx = high(x);
  ix = hx & 0x7fffffff;
  if (ix >= 0x44100000) {
    if (ix > 0x7ff00000 || (ix === 0x7ff00000 && low(x) !== 0)) return x + x;
    if (hx > 0) return atanhi[3]! + atanlo[3]!;
    else return -atanhi[3]! - atanlo[3]!;
  }
  if (ix < 0x3fdc0000) {
    if (ix < 0x3e200000) {
      if (huge + x > one) return x;
    }
    id = -1;
  } else {
    x = fabs(x);
    if (ix < 0x3ff30000) {
      if (ix < 0x3fe60000) {
        id = 0;
        x = (2.0 * x - one) / (2.0 + x);
      } else {
        id = 1;
        x = (x - one) / (x + one);
      }
    } else {
      if (ix < 0x40038000) {
        id = 2;
        x = (x - 1.5) / (one + 1.5 * x);
      } else {
        id = 3;
        x = -1.0 / x;
      }
    }
  }
  z = x * x;
  w = z * z;
  s1 = z * (aT[0]! + w * (aT[2]! + w * (aT[4]! + w * (aT[6]! + w * (aT[8]! + w * aT[10]!)))));
  s2 = w * (aT[1]! + w * (aT[3]! + w * (aT[5]! + w * (aT[7]! + w * aT[9]!))));
  if (id < 0) return x - x * (s1 + s2);
  else {
    z = atanhi[id]! - (x * (s1 + s2) - atanlo[id]! - x);
    return hx < 0 ? -z : z;
  }
}
// e_atan2.c
function atan2(y: number, x: number): number {
  const tiny = 1.0e-300,
    zero = 0.0,
    pi_o_4 = 7.85398163397448279e-1,
    pi_o_2 = 1.570796326794896558,
    pi = 3.141592653589793116,
    pi_lo = 1.2246467991473531772e-16;
  let z: number;
  let k: number, m: number, hx: number, hy: number, ix: number, iy: number;
  let lx: number, ly: number;
  hx = high(x);
  ix = hx & 0x7fffffff;
  lx = low(x);
  hy = high(y);
  iy = hy & 0x7fffffff;
  ly = low(y);
  if ((ix | ((lx | -lx) >>> 31)) > 0x7ff00000 || (iy | ((ly | -ly) >>> 31)) > 0x7ff00000) return x + y;
  if (((hx - 0x3ff00000) | lx) === 0) return atan(y);
  m = ((hy >> 31) & 1) | ((hx >> 30) & 2);
  if ((iy | ly) === 0) {
    switch (m) {
      case 0:
      case 1:
        return y;
      case 2:
        return pi + tiny;
      case 3:
        return -pi - tiny;
    }
  }
  if ((ix | lx) === 0) return hy < 0 ? -pi_o_2 - tiny : pi_o_2 + tiny;
  if (ix === 0x7ff00000) {
    if (iy === 0x7ff00000) {
      switch (m) {
        case 0:
          return pi_o_4 + tiny;
        case 1:
          return -pi_o_4 - tiny;
        case 2:
          return 3.0 * pi_o_4 + tiny;
        case 3:
          return -3.0 * pi_o_4 - tiny;
      }
    } else {
      switch (m) {
        case 0:
          return zero;
        case 1:
          return -zero;
        case 2:
          return pi + tiny;
        case 3:
          return -pi - tiny;
      }
    }
  }
  if (iy === 0x7ff00000) return hy < 0 ? -pi_o_2 - tiny : pi_o_2 + tiny;
  k = (iy - ix) >> 20;
  if (k > 60) z = pi_o_2 + 0.5 * pi_lo;
  else if (hx < 0 && k < -60) z = 0.0;
  else z = atan(fabs(y / x));
  switch (m) {
    case 0:
      return z;
    case 1:
      z = setHigh(z, high(z) ^ 0x80000000);
      return z;
    case 2:
      return pi - (z - pi_lo);
    default:
      return z - pi_lo - pi;
  }
}
// k_sin.c
function kernelSin(x: number, y: number, iy: number): number {
  const half = 5.0e-1,
    S1 = -1.66666666666666324348e-1,
    S2 = 8.33333333332248946124e-3,
    S3 = -1.98412698298579493134e-4,
    S4 = 2.75573137070700676789e-6,
    S5 = -2.50507602534068634195e-8,
    S6 = 1.58969099521155010221e-10;
  let z: number, r: number, v: number;
  let ix: number;
  ix = high(x) & 0x7fffffff;
  if (ix < 0x3e400000) {
    return x;
  }
  z = x * x;
  v = z * x;
  r = S2 + z * (S3 + z * (S4 + z * (S5 + z * S6)));
  if (iy === 0) return x + v * (S1 + z * r);
  else return x - (z * (half * y - v * r) - y - v * S1);
}
// k_cos.c
function kernelCos(x: number, y: number): number {
  const one = 1.0,
    C1 = 4.16666666666666019037e-2,
    C2 = -1.38888888888741095749e-3,
    C3 = 2.48015872894767294178e-5,
    C4 = -2.75573143513906633035e-7,
    C5 = 2.0875723212981748279e-9,
    C6 = -1.13596475577881948265e-11;
  let a: number,
    hz: number,
    z: number,
    r: number,
    qx = 0;
  let ix: number;
  ix = high(x) & 0x7fffffff;
  if (ix < 0x3e400000) {
    return one;
  }
  z = x * x;
  r = z * (C1 + z * (C2 + z * (C3 + z * (C4 + z * (C5 + z * C6)))));
  if (ix < 0x3fd33333) return one - (0.5 * z - (z * r - x * y));
  else {
    if (ix > 0x3fe90000) {
      qx = 0.28125;
    } else {
      qx = setHigh(qx, ix - 0x00200000);
      qx = clearLow(qx);
    }
    hz = 0.5 * z - qx;
    a = one - qx;
    return a - (hz - (z * r - x * y));
  }
}
// k_tan.c
const T = [
  3.33333333333334091986e-1, 1.33333333333201242699e-1, 5.39682539762260521377e-2, 2.18694882948595424599e-2,
  8.86323982359930005737e-3, 3.59207910759131235356e-3, 1.45620945432529025516e-3, 5.88041240820264096874e-4,
  2.46463134818469906812e-4, 7.817944429395570923e-5, 7.14072491382608190305e-5, -1.85586374855275456654e-5,
  2.59073051863633712884e-5, 1.0, 7.85398163397448278999e-1, 3.06161699786838301793e-17,
];

// k_tan.c stores the polynomial coefficients and the split pi/4 together.
function kernelTan(x: number, y: number, iy: number): number {
  const one = 1,
    pio4 = T[14]!,
    pio4lo = T[15]!;
  let z: number, r: number, v: number, w: number, s: number;
  let ix: number, hx: number;
  hx = high(x);
  ix = hx & 0x7fffffff;
  if (ix < 0x3e300000) {
    if (iy === 1) return x;
    if ((ix | low(x)) === 0) return one / fabs(x);
    w = x + y;
    z = clearLow(w);
    v = y - (z - x);
    const a = -one / w;
    const t = clearLow(a);
    s = one + t * z;
    return t + a * (s + t * v);
  }
  if (ix >= 0x3fe59428) {
    if (hx < 0) {
      x = -x;
      y = -y;
    }
    z = pio4 - x;
    w = pio4lo - y;
    x = z + w;
    y = 0.0;
  }
  z = x * x;
  w = z * z;
  r = T[1]! + w * (T[3]! + w * (T[5]! + w * (T[7]! + w * (T[9]! + w * T[11]!))));
  v = z * (T[2]! + w * (T[4]! + w * (T[6]! + w * (T[8]! + w * (T[10]! + w * T[12]!)))));
  s = z * x;
  r = y + z * (s * (r + v) + y);
  r += T[0]! * s;
  w = x + r;
  if (ix >= 0x3fe59428) {
    v = iy;
    return (1 - ((hx >> 30) & 2)) * (v - 2.0 * (x - ((w * w) / (w + v) - r)));
  }
  if (iy === 1) return w;
  else {
    let a: number, t: number;
    z = w;
    z = clearLow(z);
    v = r - (z - x);
    t = a = -1.0 / w;
    t = clearLow(t);
    s = 1.0 + t * z;
    return t + a * (s + t * v);
  }
}
// e_rem_pio2.c
const two_over_pi = [
  0xa2f983, 0x6e4e44, 0x1529fc, 0x2757d1, 0xf534dd, 0xc0db62, 0x95993c, 0x439041, 0xfe5163, 0xabdebb, 0xc561b7,
  0x246e3a, 0x424dd2, 0xe00649, 0x2eea09, 0xd1921c, 0xfe1deb, 0x1cb129, 0xa73ee8, 0x8235f5, 0x2ebb44, 0x84e99c,
  0x7026b4, 0x5f7e41, 0x3991d6, 0x398353, 0x39f49c, 0x845f8b, 0xbdf928, 0x3b1ff8, 0x97ffde, 0x05980f, 0xef2f11,
  0x8b5a0a, 0x6d1f6d, 0x367ecf, 0x27cb09, 0xb74f46, 0x3f669e, 0x5fea2d, 0x7527ba, 0xc7ebe5, 0xf17b3d, 0x0739f7,
  0x8a5292, 0xea6bfb, 0x5fb11f, 0x8d5d08, 0x560330, 0x46fc7b, 0x6babf0, 0xcfbc20, 0x9af436, 0x1da9e3, 0x91615e,
  0xe61b08, 0x659985, 0x5f14a0, 0x68408d, 0xffd880, 0x4d7327, 0x310606, 0x1556ca, 0x73a8c9, 0x60e27b, 0xc08c6b,
];

const npio2_hw = [
  0x3ff921fb, 0x400921fb, 0x4012d97c, 0x401921fb, 0x401f6a7a, 0x4022d97c, 0x4025fdbb, 0x402921fb, 0x402c463a,
  0x402f6a7a, 0x4031475c, 0x4032d97c, 0x40346b9c, 0x4035fdbb, 0x40378fdb, 0x403921fb, 0x403ab41b, 0x403c463a,
  0x403dd85a, 0x403f6a7a, 0x40407e4c, 0x4041475c, 0x4042106c, 0x4042d97c, 0x4043a28c, 0x40446b9c, 0x404534ac,
  0x4045fdbb, 0x4046c6cb, 0x40478fdb, 0x404858eb, 0x404921fb,
];

// Reduce x to n * pi/2 + y[0] + y[1], retaining low bits near quadrant boundaries.
function reduce(x: number, y: [number, number]): number {
  const zero = 0.0,
    half = 5.0e-1,
    two24 = 1.6777216e7,
    invpio2 = 6.36619772367581382433e-1,
    pio2_1 = 1.57079632673412561417,
    pio2_1t = 6.07710050650619224932e-11,
    pio2_2 = 6.0771005063039659766e-11,
    pio2_2t = 2.02226624879595063154e-21,
    pio2_3 = 2.0222662487111664558e-21,
    pio2_3t = 8.47842766036889956997e-32;
  let z: number, w: number, t: number, r: number, fn: number;
  const tx: number[] = [];
  let e0: number, i: number, j: number, nx: number, n: number, ix: number, hx: number;
  hx = high(x);
  ix = hx & 0x7fffffff;
  if (ix <= 0x3fe921fb) {
    y[0] = x;
    y[1] = 0;
    return 0;
  }
  if (ix < 0x4002d97c) {
    if (hx > 0) {
      z = x - pio2_1;
      if (ix !== 0x3ff921fb) {
        y[0] = z - pio2_1t;
        y[1] = z - y[0] - pio2_1t;
      } else {
        z -= pio2_2;
        y[0] = z - pio2_2t;
        y[1] = z - y[0] - pio2_2t;
      }
      return 1;
    } else {
      z = x + pio2_1;
      if (ix !== 0x3ff921fb) {
        y[0] = z + pio2_1t;
        y[1] = z - y[0] + pio2_1t;
      } else {
        z += pio2_2;
        y[0] = z + pio2_2t;
        y[1] = z - y[0] + pio2_2t;
      }
      return -1;
    }
  }
  if (ix <= 0x413921fb) {
    t = fabs(x);
    n = (t * invpio2 + half) | 0;
    fn = n;
    r = t - fn * pio2_1;
    w = fn * pio2_1t;
    if (n < 32 && ix !== npio2_hw[n - 1]) {
      y[0] = r - w;
    } else {
      j = ix >> 20;
      y[0] = r - w;
      i = j - ((high(y[0]) >> 20) & 0x7ff);
      if (i > 16) {
        t = r;
        w = fn * pio2_2;
        r = t - w;
        w = fn * pio2_2t - (t - r - w);
        y[0] = r - w;
        i = j - ((high(y[0]) >> 20) & 0x7ff);
        if (i > 49) {
          t = r;
          w = fn * pio2_3;
          r = t - w;
          w = fn * pio2_3t - (t - r - w);
          y[0] = r - w;
        }
      }
    }
    y[1] = r - y[0] - w;
    if (hx < 0) {
      y[0] = -y[0];
      y[1] = -y[1];
      return -n;
    } else return n;
  }
  if (ix >= 0x7ff00000) {
    y[0] = y[1] = x - x;
    return 0;
  }
  z = x;
  e0 = (ix >> 20) - 1046;
  z = setHigh(z, ix - (e0 << 20));
  for (i = 0; i < 2; i++) {
    tx[i] = z | 0;
    z = (z - tx[i]!) * two24;
  }
  tx[2] = z;
  nx = 3;
  while (tx[nx - 1]! === zero) nx--;
  n = reduceLarge(tx, y, e0, nx, two_over_pi);
  if (hx < 0) {
    y[0] = -y[0];
    y[1] = -y[1];
    return -n;
  }
  return n;
}
// k_rem_pio2.c
const PIo2 = [
  1.57079625129699707031, 7.54978941586159635335e-8, 5.39030252995776476554e-15, 3.28200341580791294123e-22,
  1.27065575308067607349e-29, 1.22933308981111328932e-36, 2.73370053816464559624e-44, 2.16741683877804819444e-51,
];

// Large arguments require convolution with the base-2^24 digits of 2/pi.
function reduceLarge(x: number[], y: [number, number], e0: number, nx: number, ipio2: number[]): number {
  const zero = 0.0,
    one = 1.0,
    two24 = 1.6777216e7,
    twon24 = 5.9604644775390625e-8;
  let jz: number,
    jx: number,
    jv: number,
    jp: number,
    jk: number,
    carry: number,
    n: number,
    i: number,
    j: number,
    k: number,
    m: number,
    q0: number,
    ih: number;
  let z = 0,
    fw: number;
  const f: number[] = [],
    fq: number[] = [],
    q: number[] = [],
    iq: number[] = [];
  jk = 4;
  jp = jk;
  jx = nx - 1;
  jv = ((e0 - 3) / 24) | 0;
  if (jv < 0) jv = 0;
  q0 = e0 - 24 * (jv + 1);
  j = jv - jx;
  m = jx + jk;
  for (i = 0; i <= m; i++, j++) f[i] = j < 0 ? zero : ipio2[j]!;
  for (i = 0; i <= jk; i++) {
    for (j = 0, fw = 0.0; j <= jx; j++) fw += x[j]! * f[jx + i - j]!;
    q[i] = fw;
  }
  jz = jk;
  // If cancellation erased all significant fractional bits, extend the convolution.
  for (;;) {
    for (i = 0, j = jz, z = q[jz]!; j > 0; i++, j--) {
      fw = (twon24 * z) | 0;
      iq[i] = (z - two24 * fw) | 0;
      z = q[j - 1]! + fw;
    }
    z = scalbn(z, q0);
    z -= 8.0 * floorPositive(z * 0.125);
    n = z | 0;
    z -= n;
    ih = 0;
    if (q0 > 0) {
      i = iq[jz - 1]! >> (24 - q0);
      n += i;
      iq[jz - 1]! -= i << (24 - q0);
      ih = iq[jz - 1]! >> (23 - q0);
    } else if (q0 === 0) ih = iq[jz - 1]! >> 23;
    else if (z >= 0.5) ih = 2;
    if (ih > 0) {
      n += 1;
      carry = 0;
      for (i = 0; i < jz; i++) {
        j = iq[i]!;
        if (carry === 0) {
          if (j !== 0) {
            carry = 1;
            iq[i] = 0x1000000 - j;
          }
        } else iq[i] = 0xffffff - j;
      }
      if (q0 > 0) {
        switch (q0) {
          case 1:
            iq[jz - 1]! &= 0x7fffff;
            break;
          case 2:
            iq[jz - 1]! &= 0x3fffff;
            break;
        }
      }
      if (ih === 2) {
        z = one - z;
        if (carry !== 0) z -= scalbn(one, q0);
      }
    }
    if (z === zero) {
      j = 0;
      for (i = jz - 1; i >= jk; i--) j |= iq[i]!;
      if (j === 0) {
        for (k = 1; iq[jk - k]! === 0; k++);
        for (i = jz + 1; i <= jz + k; i++) {
          f[jx + i] = ipio2[jv + i]!;
          for (j = 0, fw = 0.0; j <= jx; j++) fw += x[j]! * f[jx + i - j]!;
          q[i] = fw;
        }
        jz += k;
        continue;
      }
    }
    break;
  }
  if (z === 0.0) {
    jz -= 1;
    q0 -= 24;
    while (iq[jz]! === 0) {
      jz--;
      q0 -= 24;
    }
  } else {
    z = scalbn(z, -q0);
    if (z >= two24) {
      fw = (twon24 * z) | 0;
      iq[jz] = (z - two24 * fw) | 0;
      jz += 1;
      q0 += 24;
      iq[jz] = fw | 0;
    } else iq[jz] = z | 0;
  }
  fw = scalbn(one, q0);
  for (i = jz; i >= 0; i--) {
    q[i] = fw * iq[i]!;
    fw *= twon24;
  }
  for (i = jz; i >= 0; i--) {
    for (fw = 0.0, k = 0; k <= jp && k <= jz - i; k++) fw += PIo2[k]! * q[i + k]!;
    fq[jz - i] = fw;
  }
  fw = 0.0;
  for (i = jz; i >= 0; i--) fw += fq[i]!;
  y[0] = ih === 0 ? fw : -fw;
  fw = fq[0]! - fw;
  for (i = 1; i <= jz; i++) fw += fq[i]!;
  y[1] = ih === 0 ? fw : -fw;
  return n & 7;
}
