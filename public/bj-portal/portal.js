/**
* @vue/shared v3.5.43
* (c) 2018-present Yuxi (Evan) You and Vue contributors
* @license MIT
**/
// @__NO_SIDE_EFFECTS__
function Kl(n) {
  const e = /* @__PURE__ */ Object.create(null);
  for (const t of n.split(",")) e[t] = 1;
  return (t) => t in e;
}
const dt = {}, Ji = [], zn = () => {
}, ih = () => !1, Ya = (n) => n.charCodeAt(0) === 111 && n.charCodeAt(1) === 110 && // uppercase letter
(n.charCodeAt(2) > 122 || n.charCodeAt(2) < 97), Ka = (n) => n.startsWith("onUpdate:"), kt = Object.assign, Zl = (n, e) => {
  const t = n.indexOf(e);
  t > -1 && n.splice(t, 1);
}, Dp = Object.prototype.hasOwnProperty, lt = (n, e) => Dp.call(n, e), We = Array.isArray, Ii = (n) => zr(n) === "[object Map]", Vs = (n) => zr(n) === "[object Set]", Lc = (n) => zr(n) === "[object Date]", Ke = (n) => typeof n == "function", bt = (n) => typeof n == "string", Hn = (n) => typeof n == "symbol", ft = (n) => n !== null && typeof n == "object", sh = (n) => (ft(n) || Ke(n)) && Ke(n.then) && Ke(n.catch), rh = Object.prototype.toString, zr = (n) => rh.call(n), Ip = (n) => zr(n).slice(8, -1), ah = (n) => zr(n) === "[object Object]", Jl = (n) => bt(n) && n !== "NaN" && n[0] !== "-" && "" + parseInt(n, 10) === n, br = /* @__PURE__ */ Kl(
  // the leading comma is intentional so empty string "" is also included
  ",key,ref,ref_for,ref_key,onVnodeBeforeMount,onVnodeMounted,onVnodeBeforeUpdate,onVnodeUpdated,onVnodeBeforeUnmount,onVnodeUnmounted"
), Za = (n) => {
  const e = /* @__PURE__ */ Object.create(null);
  return ((t) => e[t] || (e[t] = n(t)));
}, Up = /-\w/g, nn = Za(
  (n) => n.replace(Up, (e) => e.slice(1).toUpperCase())
), Op = /\B([A-Z])/g, Bi = Za(
  (n) => n.replace(Op, "-$1").toLowerCase()
), Ja = Za((n) => n.charAt(0).toUpperCase() + n.slice(1)), yo = Za(
  (n) => n ? `on${Ja(n)}` : ""
), Bn = (n, e) => !Object.is(n, e), Aa = (n, ...e) => {
  for (let t = 0; t < n.length; t++)
    n[t](...e);
}, oh = (n, e, t, i = !1) => {
  Object.defineProperty(n, e, {
    configurable: !0,
    enumerable: !1,
    writable: i,
    value: t
  });
}, Ql = (n) => {
  const e = parseFloat(n);
  return isNaN(e) ? n : e;
};
let Dc;
const Qa = () => Dc || (Dc = typeof globalThis < "u" ? globalThis : typeof self < "u" ? self : typeof window < "u" ? window : typeof global < "u" ? global : {});
function jt(n) {
  if (We(n)) {
    const e = {};
    for (let t = 0; t < n.length; t++) {
      const i = n[t], s = bt(i) ? Bp(i) : jt(i);
      if (s)
        for (const r in s)
          e[r] = s[r];
    }
    return e;
  } else if (bt(n) || ft(n))
    return n;
}
const Np = /;(?![^(]*\))/g, Fp = /:([^]+)/, kp = /"(?:[^"\\]|\\[^])*"|'(?:[^'\\]|\\[^])*'|\\[^]|\/\*[^]*?\*\//g;
function Bp(n) {
  const e = {};
  return n.replace(kp, (t) => t.startsWith("/*") ? "" : t).split(Np).forEach((t) => {
    if (t) {
      const i = t.split(Fp);
      i.length > 1 && (e[i[0].trim()] = i[1].trim());
    }
  }), e;
}
function at(n) {
  let e = "";
  if (bt(n))
    e = n;
  else if (We(n))
    for (let t = 0; t < n.length; t++) {
      const i = at(n[t]);
      i && (e += i + " ");
    }
  else if (ft(n))
    for (const t in n)
      n[t] && (e += t + " ");
  return e.trim();
}
const zp = "itemscope,allowfullscreen,formnovalidate,ismap,nomodule,novalidate,readonly", Hp = /* @__PURE__ */ Kl(zp);
function lh(n) {
  return !!n || n === "";
}
function Gp(n, e, t) {
  if (n.length !== e.length) return !1;
  let i = !0;
  for (let s = 0; i && s < n.length; s++)
    i = er(n[s], e[s], t);
  return i;
}
function Ic(n, e, t) {
  if (n.size !== e.size) return !1;
  const i = Array.from(e), s = new Uint8Array(i.length);
  for (const r of n) {
    let o = -1;
    for (let a = 0; a < i.length; a++)
      if (!s[a] && er(r, i[a], t)) {
        o = a;
        break;
      }
    if (o < 0) return !1;
    s[o] = 1;
  }
  return !0;
}
function Vp(n, e, t) {
  let i = Ii(n), s = Ii(e);
  if (i || s || (i = Vs(n), s = Vs(e), i || s))
    return i && s ? Ic(n, e, t) : !1;
  const r = Object.keys(n).length, o = Object.keys(e).length;
  if (r !== o)
    return !1;
  for (const a in n) {
    const l = n.hasOwnProperty(a), c = e.hasOwnProperty(a);
    if (l && !c || !l && c || !er(n[a], e[a], t))
      return !1;
  }
  return String(n) === String(e);
}
function Uc(n, e, t, i) {
  t || (t = [/* @__PURE__ */ new Map(), /* @__PURE__ */ new Map()]);
  const [s, r] = t;
  if (s.has(n) || r.has(e))
    return s.get(n) === e && r.get(e) === n;
  s.set(n, e), r.set(e, n);
  const o = i(n, e, t);
  return s.delete(n), r.delete(e), o;
}
function er(n, e, t) {
  if (n === e) return !0;
  let i = Lc(n), s = Lc(e);
  return i || s ? i && s ? n.getTime() === e.getTime() : !1 : (i = Hn(n), s = Hn(e), i || s ? n === e : (i = We(n), s = We(e), i || s ? i && s ? Uc(n, e, t, Gp) : !1 : (i = ft(n), s = ft(e), i || s ? !i || !s ? !1 : Uc(n, e, t, Vp) : String(n) === String(e))));
}
function ch(n, e) {
  return n.findIndex((t) => er(t, e));
}
const uh = (n) => !!(n && n.__v_isRef === !0), ee = (n) => bt(n) ? n : n == null ? "" : We(n) || ft(n) && (n.toString === rh || !Ke(n.toString)) ? uh(n) ? ee(n.value) : JSON.stringify(n, fh, 2) : String(n), fh = (n, e) => uh(e) ? fh(n, e.value) : Ii(e) ? {
  [`Map(${e.size})`]: [...e.entries()].reduce(
    (t, [i, s], r) => (t[Mo(i, r) + " =>"] = s, t),
    {}
  )
} : Vs(e) ? {
  [`Set(${e.size})`]: [...e.values()].map((t) => Mo(t))
} : Hn(e) ? Mo(e) : ft(e) && !We(e) && !ah(e) ? String(e) : e, Mo = (n, e = "") => {
  var t;
  return (
    // Symbol.description in es2019+ so we need to cast here to pass
    // the lib: es2016 check
    Hn(n) ? `Symbol(${(t = n.description) != null ? t : e})` : n
  );
};
/**
* @vue/reactivity v3.5.43
* (c) 2018-present Yuxi (Evan) You and Vue contributors
* @license MIT
**/
let Nt;
class Wp {
  // TODO isolatedDeclarations "__v_skip"
  constructor(e = !1) {
    this.detached = e, this._active = !0, this._on = 0, this.effects = [], this.cleanups = [], this._isPaused = !1, this._warnOnRun = !0, this.__v_skip = !0, !e && Nt && (Nt.active ? (this.parent = Nt, this.index = (Nt.scopes || (Nt.scopes = [])).push(
      this
    ) - 1) : (this._active = !1, this._warnOnRun = !1));
  }
  get active() {
    return this._active;
  }
  pause() {
    if (this._active) {
      this._isPaused = !0;
      let e, t;
      if (this.scopes) {
        const i = this.scopes.slice();
        for (e = 0, t = i.length; e < t; e++)
          i[e].pause();
      }
      for (e = 0, t = this.effects.length; e < t; e++)
        this.effects[e].pause();
    }
  }
  /**
   * Resumes the effect scope, including all child scopes and effects.
   */
  resume() {
    if (this._active && this._isPaused) {
      this._isPaused = !1;
      let e, t;
      if (this.scopes) {
        const s = this.scopes.slice();
        for (e = 0, t = s.length; e < t; e++)
          s[e].resume();
      }
      const i = this.effects.slice();
      for (e = 0, t = i.length; e < t; e++)
        i[e].resume();
    }
  }
  run(e) {
    if (this._active) {
      const t = Nt;
      try {
        return Nt = this, e();
      } finally {
        Nt = t;
      }
    }
  }
  /**
   * This should only be called on non-detached scopes
   * @internal
   */
  on() {
    ++this._on === 1 && (this.prevScope = Nt, Nt = this);
  }
  /**
   * This should only be called on non-detached scopes
   * @internal
   */
  off() {
    if (this._on > 0 && --this._on === 0) {
      if (Nt === this)
        Nt = this.prevScope;
      else {
        let e = Nt;
        for (; e; ) {
          if (e.prevScope === this) {
            e.prevScope = this.prevScope;
            break;
          }
          e = e.prevScope;
        }
      }
      this.prevScope = void 0;
    }
  }
  stop(e) {
    if (this._active) {
      this._active = !1;
      let t, i;
      for (t = 0, i = this.effects.length; t < i; t++)
        this.effects[t].stop();
      for (this.effects.length = 0, t = 0, i = this.cleanups.length; t < i; t++)
        this.cleanups[t]();
      if (this.cleanups.length = 0, this.scopes) {
        const s = this.scopes.slice();
        for (t = 0, i = s.length; t < i; t++)
          s[t].stop(!0);
        this.scopes.length = 0;
      }
      if (!this.detached && this.parent && !e) {
        const s = this.parent.scopes.pop();
        s && s !== this && (this.parent.scopes[this.index] = s, s.index = this.index);
      }
      this.parent = void 0;
    }
  }
}
function jp() {
  return Nt;
}
let pt;
const bo = /* @__PURE__ */ new WeakSet();
class hh {
  constructor(e) {
    this.fn = e, this.deps = void 0, this.depsTail = void 0, this.flags = 5, this.next = void 0, this.cleanup = void 0, this.scheduler = void 0, Nt && (Nt.active ? Nt.effects.push(this) : this.flags &= -2);
  }
  pause() {
    this.flags |= 64;
  }
  resume() {
    this.flags & 64 && (this.flags &= -65, bo.has(this) && (bo.delete(this), this.trigger()));
  }
  /**
   * @internal
   */
  notify() {
    this.flags & 2 && !(this.flags & 32) || this.flags & 8 || ph(this);
  }
  run() {
    if (!(this.flags & 1))
      return this.fn();
    this.flags |= 2, Oc(this), mh(this);
    const e = pt, t = Cn;
    pt = this, Cn = !0;
    try {
      return this.fn();
    } finally {
      gh(this), pt = e, Cn = t, this.flags &= -3;
    }
  }
  stop() {
    if (this.flags & 1) {
      for (let e = this.deps; e; e = e.nextDep)
        nc(e);
      this.deps = this.depsTail = void 0, Oc(this), this.onStop && this.onStop(), this.flags &= -2;
    }
  }
  trigger() {
    this.flags & 64 ? bo.add(this) : this.scheduler ? this.scheduler() : this.runIfDirty();
  }
  /**
   * @internal
   */
  runIfDirty() {
    Sl(this) && this.run();
  }
  get dirty() {
    return Sl(this);
  }
}
let dh = 0, Sr, Er;
function ph(n, e = !1) {
  if (n.flags |= 8, e) {
    n.next = Er, Er = n;
    return;
  }
  n.next = Sr, Sr = n;
}
function ec() {
  dh++;
}
function tc() {
  if (--dh > 0)
    return;
  if (Er) {
    let e = Er;
    for (Er = void 0; e; ) {
      const t = e.next;
      e.next = void 0, e.flags &= -9, e = t;
    }
  }
  let n;
  for (; Sr; ) {
    let e = Sr;
    for (Sr = void 0; e; ) {
      const t = e.next;
      if (e.next = void 0, e.flags &= -9, e.flags & 1)
        try {
          e.trigger();
        } catch (i) {
          n || (n = i);
        }
      e = t;
    }
  }
  if (n) throw n;
}
function mh(n) {
  for (let e = n.deps; e; e = e.nextDep)
    e.version = -1, e.prevActiveLink = e.dep.activeLink, e.dep.activeLink = e;
}
function gh(n) {
  let e, t = n.depsTail, i = t;
  for (; i; ) {
    const s = i.prevDep;
    i.version === -1 ? (i === t && (t = s), nc(i), Xp(i)) : e = i, i.dep.activeLink = i.prevActiveLink, i.prevActiveLink = void 0, i = s;
  }
  n.deps = e, n.depsTail = t;
}
function Sl(n) {
  for (let e = n.deps; e; e = e.nextDep)
    if (e.dep.version !== e.version || e.dep.computed && (_h(e.dep.computed) || e.dep.version !== e.version))
      return !0;
  return !!n._dirty;
}
function _h(n) {
  if (n.flags & 4 && !(n.flags & 16) || (n.flags &= -17, n.globalVersion === Pr) || (n.globalVersion = Pr, !n.isSSR && n.flags & 128 && (!n.deps && !n._dirty || !Sl(n))))
    return;
  n.flags |= 2;
  const e = n.dep, t = pt, i = Cn;
  pt = n, Cn = !0;
  try {
    mh(n);
    const s = n.fn(n._value);
    (e.version === 0 || Bn(s, n._value)) && (n.flags |= 128, n._value = s, e.version++);
  } catch (s) {
    throw e.version++, s;
  } finally {
    pt = t, Cn = i, gh(n), n.flags &= -3;
  }
}
function nc(n, e = !1) {
  const { dep: t, prevSub: i, nextSub: s } = n;
  if (i && (i.nextSub = s, n.prevSub = void 0), s && (s.prevSub = i, n.nextSub = void 0), t.subs === n && (t.subs = i, !i && t.computed)) {
    t.computed.flags &= -5;
    for (let r = t.computed.deps; r; r = r.nextDep)
      nc(r, !0);
  }
  !e && !--t.sc && t.map && t.map.delete(t.key);
}
function Xp(n) {
  const { prevDep: e, nextDep: t } = n;
  e && (e.nextDep = t, n.prevDep = void 0), t && (t.prevDep = e, n.nextDep = void 0);
}
let Cn = !0;
const vh = [];
function pi() {
  vh.push(Cn), Cn = !1;
}
function mi() {
  const n = vh.pop();
  Cn = n === void 0 ? !0 : n;
}
function Oc(n) {
  const { cleanup: e } = n;
  if (n.cleanup = void 0, e) {
    const t = pt;
    pt = void 0;
    try {
      e();
    } finally {
      pt = t;
    }
  }
}
let Pr = 0;
class $p {
  constructor(e, t) {
    this.sub = e, this.dep = t, this.version = t.version, this.nextDep = this.prevDep = this.nextSub = this.prevSub = this.prevActiveLink = void 0;
  }
}
class ic {
  // TODO isolatedDeclarations "__v_skip"
  constructor(e) {
    this.computed = e, this.version = 0, this.activeLink = void 0, this.subs = void 0, this.map = void 0, this.key = void 0, this.sc = 0, this.__v_skip = !0;
  }
  track(e) {
    if (!pt || !Cn || pt === this.computed)
      return;
    let t = this.activeLink;
    if (t === void 0 || t.sub !== pt)
      t = this.activeLink = new $p(pt, this), pt.deps ? (t.prevDep = pt.depsTail, pt.depsTail.nextDep = t, pt.depsTail = t) : pt.deps = pt.depsTail = t, xh(t);
    else if (t.version === -1 && (t.version = this.version, t.nextDep)) {
      const i = t.nextDep;
      i.prevDep = t.prevDep, t.prevDep && (t.prevDep.nextDep = i), t.prevDep = pt.depsTail, t.nextDep = void 0, pt.depsTail.nextDep = t, pt.depsTail = t, pt.deps === t && (pt.deps = i);
    }
    return t;
  }
  trigger(e) {
    this.version++, Pr++, this.notify(e);
  }
  notify(e) {
    ec();
    try {
      for (let t = this.subs; t; t = t.prevSub)
        t.sub.notify() && t.sub.dep.notify();
    } finally {
      tc();
    }
  }
}
function xh(n) {
  if (n.dep.sc++, n.sub.flags & 4) {
    const e = n.dep.computed;
    if (e && !n.dep.subs) {
      e.flags |= 20;
      for (let i = e.deps; i; i = i.nextDep)
        xh(i);
    }
    const t = n.dep.subs;
    t !== n && (n.prevSub = t, t && (t.nextSub = n)), n.dep.subs = n;
  }
}
const El = /* @__PURE__ */ new WeakMap(), ns = /* @__PURE__ */ Symbol(
  ""
), Tl = /* @__PURE__ */ Symbol(
  ""
), Lr = /* @__PURE__ */ Symbol(
  ""
);
function Vt(n, e, t) {
  if (Cn && pt) {
    let i = El.get(n);
    i || El.set(n, i = /* @__PURE__ */ new Map());
    let s = i.get(t);
    s || (i.set(t, s = new ic()), s.map = i, s.key = t), s.track();
  }
}
function ri(n, e, t, i, s, r) {
  const o = El.get(n);
  if (!o) {
    Pr++;
    return;
  }
  const a = (l) => {
    l && l.trigger();
  };
  if (ec(), e === "clear")
    o.forEach(a);
  else {
    const l = We(n), c = l && Jl(t);
    if (l && t === "length") {
      const u = Number(i);
      o.forEach((f, h) => {
        (h === "length" || h === Lr || !Hn(h) && h >= u) && a(f);
      });
    } else
      switch ((t !== void 0 || o.has(void 0)) && a(o.get(t)), c && a(o.get(Lr)), e) {
        case "add":
          l ? c && a(o.get("length")) : (a(o.get(ns)), Ii(n) && a(o.get(Tl)));
          break;
        case "delete":
          l || (a(o.get(ns)), Ii(n) && a(o.get(Tl)));
          break;
        case "set":
          Ii(n) && a(o.get(ns));
          break;
      }
  }
  tc();
}
function us(n) {
  const e = /* @__PURE__ */ ot(n);
  return e === n || (Vt(e, "iterate", Lr), /* @__PURE__ */ bn(n)) ? e : /* @__PURE__ */ Gn(n) ? /* @__PURE__ */ Ui(n) ? e.map((t) => ki(Sn(t))) : e.map(ki) : e.map(Sn);
}
function eo(n) {
  return Vt(n = /* @__PURE__ */ ot(n), "iterate", Lr), n;
}
function Nn(n, e) {
  return /* @__PURE__ */ Gn(n) ? ki(/* @__PURE__ */ Ui(n) ? Sn(e) : e) : Sn(e);
}
const qp = {
  __proto__: null,
  [Symbol.iterator]() {
    return So(this, Symbol.iterator, (n) => Nn(this, n));
  },
  concat(...n) {
    return us(this).concat(
      ...n.map((e) => We(e) ? us(e) : e)
    );
  },
  entries() {
    return So(this, "entries", (n) => (n[1] = Nn(this, n[1]), n));
  },
  every(n, e) {
    return qn(this, "every", n, e, void 0, arguments);
  },
  filter(n, e) {
    return qn(
      this,
      "filter",
      n,
      e,
      (t) => t.map((i) => Nn(this, i)),
      arguments
    );
  },
  find(n, e) {
    return qn(
      this,
      "find",
      n,
      e,
      (t) => Nn(this, t),
      arguments
    );
  },
  findIndex(n, e) {
    return qn(this, "findIndex", n, e, void 0, arguments);
  },
  findLast(n, e) {
    return qn(
      this,
      "findLast",
      n,
      e,
      (t) => Nn(this, t),
      arguments
    );
  },
  findLastIndex(n, e) {
    return qn(this, "findLastIndex", n, e, void 0, arguments);
  },
  // flat, flatMap could benefit from ARRAY_ITERATE but are not straight-forward to implement
  forEach(n, e) {
    return qn(this, "forEach", n, e, void 0, arguments);
  },
  includes(...n) {
    return Eo(this, "includes", n);
  },
  indexOf(...n) {
    return Eo(this, "indexOf", n);
  },
  join(n) {
    return us(this).join(n);
  },
  // keys() iterator only reads `length`, no optimization required
  lastIndexOf(...n) {
    return Eo(this, "lastIndexOf", n);
  },
  map(n, e) {
    return qn(this, "map", n, e, void 0, arguments);
  },
  pop() {
    return ar(this, "pop");
  },
  push(...n) {
    return ar(this, "push", n);
  },
  reduce(n, ...e) {
    return Nc(this, "reduce", n, e);
  },
  reduceRight(n, ...e) {
    return Nc(this, "reduceRight", n, e);
  },
  shift() {
    return ar(this, "shift");
  },
  // slice could use ARRAY_ITERATE but also seems to beg for range tracking
  some(n, e) {
    return qn(this, "some", n, e, void 0, arguments);
  },
  splice(...n) {
    return ar(this, "splice", n);
  },
  toReversed() {
    return us(this).toReversed();
  },
  toSorted(n) {
    return us(this).toSorted(n);
  },
  toSpliced(...n) {
    return us(this).toSpliced(...n);
  },
  unshift(...n) {
    return ar(this, "unshift", n);
  },
  values() {
    return So(this, "values", (n) => Nn(this, n));
  }
};
function So(n, e, t) {
  const i = eo(n), s = i[e]();
  return i !== n && !/* @__PURE__ */ bn(n) && (s._next = s.next, s.next = () => {
    const r = s._next();
    return r.done || (r.value = t(r.value)), r;
  }), s;
}
const Yp = Array.prototype;
function qn(n, e, t, i, s, r) {
  const o = eo(n), a = o !== n && !/* @__PURE__ */ bn(n), l = o[e];
  if (l !== Yp[e]) {
    const f = l.apply(n, r);
    return a ? Sn(f) : f;
  }
  let c = t;
  o !== n && (a ? c = function(f, h) {
    return t.call(this, Nn(n, f), h, n);
  } : t.length > 2 && (c = function(f, h) {
    return t.call(this, f, h, n);
  }));
  const u = l.call(o, c, i);
  return a && s ? s(u) : u;
}
function Nc(n, e, t, i) {
  const s = eo(n), r = s !== n && !/* @__PURE__ */ bn(n);
  let o = t, a = !1;
  s !== n && (r ? (a = i.length === 0, o = function(c, u, f) {
    return a && (a = !1, c = Nn(n, c)), t.call(this, c, Nn(n, u), f, n);
  }) : t.length > 3 && (o = function(c, u, f) {
    return t.call(this, c, u, f, n);
  }));
  const l = s[e](o, ...i);
  return a ? Nn(n, l) : l;
}
function Eo(n, e, t) {
  const i = /* @__PURE__ */ ot(n);
  Vt(i, "iterate", Lr);
  const s = i[e](...t);
  return (s === -1 || s === !1) && /* @__PURE__ */ ac(t[0]) ? (t[0] = /* @__PURE__ */ ot(t[0]), i[e](...t)) : s;
}
function ar(n, e, t = []) {
  pi(), ec();
  const i = (/* @__PURE__ */ ot(n))[e].apply(n, t);
  return tc(), mi(), i;
}
const Kp = /* @__PURE__ */ Kl("__proto__,__v_isRef,__isVue"), yh = new Set(
  /* @__PURE__ */ Object.getOwnPropertyNames(Symbol).filter((n) => n !== "arguments" && n !== "caller").map((n) => Symbol[n]).filter(Hn)
);
function Zp(n) {
  Hn(n) || (n = String(n));
  const e = /* @__PURE__ */ ot(this);
  return Vt(e, "has", n), e.hasOwnProperty(n);
}
class Mh {
  constructor(e = !1, t = !1) {
    this._isReadonly = e, this._isShallow = t;
  }
  get(e, t, i) {
    if (t === "__v_skip") return e.__v_skip;
    const s = this._isReadonly, r = this._isShallow;
    if (t === "__v_isReactive")
      return !s;
    if (t === "__v_isReadonly")
      return s;
    if (t === "__v_isShallow")
      return r;
    if (t === "__v_raw")
      return i === (s ? r ? om : Th : r ? Eh : Sh).get(e) || // receiver is not the reactive proxy, but has the same prototype
      // this means the receiver is a user proxy of the reactive proxy
      Object.getPrototypeOf(e) === Object.getPrototypeOf(i) ? e : void 0;
    const o = We(e);
    if (!s) {
      let l;
      if (o && (l = qp[t]))
        return l;
      if (t === "hasOwnProperty")
        return Zp;
    }
    const a = Reflect.get(
      e,
      t,
      // if this is a proxy wrapping a ref, return methods using the raw ref
      // as receiver so that we don't have to call `toRaw` on the ref in all
      // its class methods
      /* @__PURE__ */ Xt(e) ? e : i
    );
    if ((Hn(t) ? yh.has(t) : Kp(t)) || (s || Vt(e, "get", t), r))
      return a;
    if (/* @__PURE__ */ Xt(a)) {
      const l = o && Jl(t) ? a : a.value;
      return s && ft(l) ? /* @__PURE__ */ wl(l) : l;
    }
    return ft(a) ? s ? /* @__PURE__ */ wl(a) : /* @__PURE__ */ tr(a) : a;
  }
}
class bh extends Mh {
  constructor(e = !1) {
    super(!1, e);
  }
  set(e, t, i, s) {
    let r = e[t];
    const o = We(e) && Jl(t);
    if (!this._isShallow) {
      const c = /* @__PURE__ */ Gn(r);
      if (!/* @__PURE__ */ bn(i) && !/* @__PURE__ */ Gn(i) && (r = /* @__PURE__ */ ot(r), i = /* @__PURE__ */ ot(i)), !o && /* @__PURE__ */ Xt(r) && !/* @__PURE__ */ Xt(i))
        return c || (r.value = i), !0;
    }
    const a = o ? Number(t) < e.length : lt(e, t), l = Reflect.set(
      e,
      t,
      i,
      /* @__PURE__ */ Xt(e) ? e : s
    );
    return e === /* @__PURE__ */ ot(s) && l && (a ? Bn(i, r) && ri(e, "set", t, i) : ri(e, "add", t, i)), l;
  }
  deleteProperty(e, t) {
    const i = lt(e, t);
    e[t];
    const s = Reflect.deleteProperty(e, t);
    return s && i && ri(e, "delete", t, void 0), s;
  }
  has(e, t) {
    const i = Reflect.has(e, t);
    return (!Hn(t) || !yh.has(t)) && Vt(e, "has", t), i;
  }
  ownKeys(e) {
    return Vt(
      e,
      "iterate",
      We(e) ? "length" : ns
    ), Reflect.ownKeys(e);
  }
}
class Jp extends Mh {
  constructor(e = !1) {
    super(!0, e);
  }
  set(e, t) {
    return !0;
  }
  deleteProperty(e, t) {
    return !0;
  }
}
const Qp = /* @__PURE__ */ new bh(), em = /* @__PURE__ */ new Jp(), tm = /* @__PURE__ */ new bh(!0);
const Al = (n) => n, $r = (n) => Reflect.getPrototypeOf(n);
function nm(n, e, t) {
  return function(...i) {
    const s = this.__v_raw, r = /* @__PURE__ */ ot(s), o = Ii(r), a = n === "entries" || n === Symbol.iterator && o, l = n === "keys" && o, c = s[n](...i), u = t ? Al : e ? ki : Sn;
    return !e && Vt(
      r,
      "iterate",
      l ? Tl : ns
    ), kt(
      // inheriting all iterator properties
      Object.create(c),
      {
        // iterator protocol
        next() {
          const { value: f, done: h } = c.next();
          return h ? { value: f, done: h } : {
            value: a ? [u(f[0]), u(f[1])] : u(f),
            done: h
          };
        }
      }
    );
  };
}
function qr(n) {
  return function(...e) {
    return n === "delete" ? !1 : n === "clear" ? void 0 : this;
  };
}
function im(n, e) {
  const t = {
    get(s) {
      const r = this.__v_raw, o = /* @__PURE__ */ ot(r), a = /* @__PURE__ */ ot(s);
      n || (Bn(s, a) && Vt(o, "get", s), Vt(o, "get", a));
      const { has: l } = $r(o), c = e ? Al : n ? ki : Sn;
      if (l.call(o, s))
        return c(r.get(s));
      if (l.call(o, a))
        return c(r.get(a));
      r !== o && r.get(s);
    },
    get size() {
      const s = this.__v_raw;
      return !n && Vt(/* @__PURE__ */ ot(s), "iterate", ns), s.size;
    },
    has(s) {
      const r = this.__v_raw, o = /* @__PURE__ */ ot(r), a = /* @__PURE__ */ ot(s);
      return n || (Bn(s, a) && Vt(o, "has", s), Vt(o, "has", a)), s === a ? r.has(s) : r.has(s) || r.has(a);
    },
    forEach(s, r) {
      const o = this, a = o.__v_raw, l = /* @__PURE__ */ ot(a), c = e ? Al : n ? ki : Sn;
      return !n && Vt(l, "iterate", ns), a.forEach((u, f) => s.call(r, c(u), c(f), o));
    }
  };
  return kt(
    t,
    n ? {
      add: qr("add"),
      set: qr("set"),
      delete: qr("delete"),
      clear: qr("clear")
    } : {
      add(s) {
        const r = /* @__PURE__ */ ot(this), o = $r(r), a = /* @__PURE__ */ ot(s), l = !e && !/* @__PURE__ */ bn(s) && !/* @__PURE__ */ Gn(s) ? a : s;
        return o.has.call(r, l) || Bn(s, l) && o.has.call(r, s) || Bn(a, l) && o.has.call(r, a) || (r.add(l), ri(r, "add", l, l)), this;
      },
      set(s, r) {
        !e && !/* @__PURE__ */ bn(r) && !/* @__PURE__ */ Gn(r) && (r = /* @__PURE__ */ ot(r));
        const o = /* @__PURE__ */ ot(this), { has: a, get: l } = $r(o);
        let c = a.call(o, s);
        c || (s = /* @__PURE__ */ ot(s), c = a.call(o, s));
        const u = l.call(o, s);
        return o.set(s, r), c ? Bn(r, u) && ri(o, "set", s, r) : ri(o, "add", s, r), this;
      },
      delete(s) {
        const r = /* @__PURE__ */ ot(this), { has: o, get: a } = $r(r);
        let l = o.call(r, s);
        l || (s = /* @__PURE__ */ ot(s), l = o.call(r, s)), a && a.call(r, s);
        const c = r.delete(s);
        return l && ri(r, "delete", s, void 0), c;
      },
      clear() {
        const s = /* @__PURE__ */ ot(this), r = s.size !== 0, o = s.clear();
        return r && ri(
          s,
          "clear",
          void 0,
          void 0
        ), o;
      }
    }
  ), [
    "keys",
    "values",
    "entries",
    Symbol.iterator
  ].forEach((s) => {
    t[s] = nm(s, n, e);
  }), t;
}
function sc(n, e) {
  const t = im(n, e);
  return (i, s, r) => s === "__v_isReactive" ? !n : s === "__v_isReadonly" ? n : s === "__v_raw" ? i : Reflect.get(
    lt(t, s) && s in i ? t : i,
    s,
    r
  );
}
const sm = {
  get: /* @__PURE__ */ sc(!1, !1)
}, rm = {
  get: /* @__PURE__ */ sc(!1, !0)
}, am = {
  get: /* @__PURE__ */ sc(!0, !1)
};
const Sh = /* @__PURE__ */ new WeakMap(), Eh = /* @__PURE__ */ new WeakMap(), Th = /* @__PURE__ */ new WeakMap(), om = /* @__PURE__ */ new WeakMap();
function lm(n) {
  switch (n) {
    case "Object":
    case "Array":
      return 1;
    case "Map":
    case "Set":
    case "WeakMap":
    case "WeakSet":
      return 2;
    default:
      return 0;
  }
}
// @__NO_SIDE_EFFECTS__
function tr(n) {
  return /* @__PURE__ */ Gn(n) ? n : rc(
    n,
    !1,
    Qp,
    sm,
    Sh
  );
}
// @__NO_SIDE_EFFECTS__
function Ah(n) {
  return rc(
    n,
    !1,
    tm,
    rm,
    Eh
  );
}
// @__NO_SIDE_EFFECTS__
function wl(n) {
  return rc(
    n,
    !0,
    em,
    am,
    Th
  );
}
function rc(n, e, t, i, s) {
  if (!ft(n) || n.__v_raw && !(e && n.__v_isReactive) || n.__v_skip || !Object.isExtensible(n))
    return n;
  const r = s.get(n);
  if (r)
    return r;
  const o = lm(Ip(n));
  if (o === 0)
    return n;
  const a = new Proxy(
    n,
    o === 2 ? i : t
  );
  return s.set(n, a), a;
}
// @__NO_SIDE_EFFECTS__
function Ui(n) {
  return /* @__PURE__ */ Gn(n) ? /* @__PURE__ */ Ui(n.__v_raw) : !!(n && n.__v_isReactive);
}
// @__NO_SIDE_EFFECTS__
function Gn(n) {
  return !!(n && n.__v_isReadonly);
}
// @__NO_SIDE_EFFECTS__
function bn(n) {
  return !!(n && n.__v_isShallow);
}
// @__NO_SIDE_EFFECTS__
function ac(n) {
  return n ? !!n.__v_raw : !1;
}
// @__NO_SIDE_EFFECTS__
function ot(n) {
  const e = n && n.__v_raw;
  return e ? /* @__PURE__ */ ot(e) : n;
}
function cm(n) {
  return !lt(n, "__v_skip") && Object.isExtensible(n) && oh(n, "__v_skip", !0), n;
}
const Sn = (n) => ft(n) ? /* @__PURE__ */ tr(n) : n, ki = (n) => ft(n) ? /* @__PURE__ */ wl(n) : n;
// @__NO_SIDE_EFFECTS__
function Xt(n) {
  return n ? n.__v_isRef === !0 : !1;
}
// @__NO_SIDE_EFFECTS__
function ke(n) {
  return wh(n, !1);
}
// @__NO_SIDE_EFFECTS__
function um(n) {
  return wh(n, !0);
}
function wh(n, e) {
  return /* @__PURE__ */ Xt(n) ? n : new fm(n, e);
}
class fm {
  constructor(e, t) {
    this.dep = new ic(), this.__v_isRef = !0, this.__v_isShallow = !1, this._rawValue = t ? e : /* @__PURE__ */ ot(e), this._value = t ? e : Sn(e), this.__v_isShallow = t;
  }
  get value() {
    return this.dep.track(), this._value;
  }
  set value(e) {
    const t = this._rawValue, i = this.__v_isShallow || /* @__PURE__ */ bn(e) || /* @__PURE__ */ Gn(e);
    e = i ? e : /* @__PURE__ */ ot(e), Bn(e, t) && (this._rawValue = e, this._value = i ? e : Sn(e), this.dep.trigger());
  }
}
function ui(n) {
  return /* @__PURE__ */ Xt(n) ? n.value : n;
}
const hm = {
  get: (n, e, t) => e === "__v_raw" ? n : ui(Reflect.get(n, e, t)),
  set: (n, e, t, i) => {
    const s = n[e];
    return /* @__PURE__ */ Xt(s) && !/* @__PURE__ */ Xt(t) ? (s.value = t, !0) : Reflect.set(n, e, t, i);
  }
};
function Rh(n) {
  return /* @__PURE__ */ Ui(n) ? n : new Proxy(n, hm);
}
class dm {
  constructor(e, t, i) {
    this.fn = e, this.setter = t, this._value = void 0, this.dep = new ic(this), this.__v_isRef = !0, this.deps = void 0, this.depsTail = void 0, this.flags = 16, this.globalVersion = Pr - 1, this.next = void 0, this.effect = this, this.__v_isReadonly = !t, this.isSSR = i;
  }
  /**
   * @internal
   */
  notify() {
    if (this.flags |= 16, !(this.flags & 8) && // avoid infinite self recursion
    pt !== this)
      return ph(this, !0), !0;
  }
  get value() {
    const e = this.dep.track();
    return _h(this), e && (e.version = this.dep.version), this._value;
  }
  set value(e) {
    this.setter && this.setter(e);
  }
}
// @__NO_SIDE_EFFECTS__
function pm(n, e, t = !1) {
  let i, s;
  return Ke(n) ? i = n : (i = n.get, s = n.set), new dm(i, s, t);
}
const Yr = {}, Ua = /* @__PURE__ */ new WeakMap();
let qi;
function mm(n, e = !1, t = qi) {
  if (t) {
    let i = Ua.get(t);
    i || Ua.set(t, i = []), i.push(n);
  }
}
function gm(n, e, t = dt) {
  const { immediate: i, deep: s, once: r, scheduler: o, augmentJob: a, call: l } = t, c = (T) => s ? T : /* @__PURE__ */ bn(T) || s === !1 || s === 0 ? ai(T, 1) : ai(T);
  let u, f, h, m, x = !1, _ = !1;
  if (/* @__PURE__ */ Xt(n) ? (f = () => n.value, x = /* @__PURE__ */ bn(n)) : /* @__PURE__ */ Ui(n) ? (f = () => c(n), x = !0) : We(n) ? (_ = !0, x = n.some((T) => /* @__PURE__ */ Ui(T) || /* @__PURE__ */ bn(T)), f = () => n.map((T) => {
    if (/* @__PURE__ */ Xt(T))
      return T.value;
    if (/* @__PURE__ */ Ui(T))
      return c(T);
    if (Ke(T))
      return l ? l(T, 2) : T();
  })) : Ke(n) ? e ? f = l ? () => l(n, 2) : n : f = () => {
    if (h) {
      pi();
      try {
        h();
      } finally {
        mi();
      }
    }
    const T = qi;
    qi = u;
    try {
      return l ? l(n, 3, [m]) : n(m);
    } finally {
      qi = T;
    }
  } : f = zn, e && s) {
    const T = f, P = s === !0 ? 1 / 0 : s;
    f = () => ai(T(), P);
  }
  const d = jp(), p = () => {
    u.stop(), d && d.active && Zl(d.effects, u);
  };
  if (r && e) {
    const T = e;
    e = (...P) => {
      const D = T(...P);
      return p(), D;
    };
  }
  let y = _ ? new Array(n.length).fill(Yr) : Yr;
  const g = (T) => {
    if (!(!(u.flags & 1) || !u.dirty && !T))
      if (e) {
        const P = u.run();
        if (T || s || x || (_ ? P.some((D, A) => Bn(D, y[A])) : Bn(P, y))) {
          h && h();
          const D = qi;
          qi = u;
          try {
            const A = [
              P,
              // pass undefined as the old value when it's changed for the first time
              y === Yr ? void 0 : _ && y[0] === Yr ? [] : y,
              m
            ];
            y = P, l ? l(e, 3, A) : (
              // @ts-expect-error
              e(...A)
            );
          } finally {
            qi = D;
          }
        }
      } else
        u.run();
  };
  return a && a(g), u = new hh(f), u.scheduler = o ? () => o(g, !1) : g, m = (T) => mm(T, !1, u), h = u.onStop = () => {
    const T = Ua.get(u);
    if (T) {
      if (l)
        l(T, 4);
      else
        for (const P of T) P();
      Ua.delete(u);
    }
  }, e ? i ? g(!0) : y = u.run() : o ? o(g.bind(null, !0), !0) : u.run(), p.pause = u.pause.bind(u), p.resume = u.resume.bind(u), p.stop = p, p;
}
function ai(n, e = 1 / 0, t) {
  if (e <= 0 || !ft(n) || n.__v_skip || (t = t || /* @__PURE__ */ new Map(), (t.get(n) || 0) >= e))
    return n;
  if (t.set(n, e), e--, /* @__PURE__ */ Xt(n))
    ai(n.value, e, t);
  else if (We(n))
    for (let i = 0; i < n.length; i++)
      ai(n[i], e, t);
  else if (Vs(n) || Ii(n))
    n.forEach((i) => {
      ai(i, e, t);
    });
  else if (ah(n)) {
    for (const i in n)
      ai(n[i], e, t);
    for (const i of Object.getOwnPropertySymbols(n))
      Object.prototype.propertyIsEnumerable.call(n, i) && ai(n[i], e, t);
  }
  return n;
}
/**
* @vue/runtime-core v3.5.43
* (c) 2018-present Yuxi (Evan) You and Vue contributors
* @license MIT
**/
function Hr(n, e, t, i) {
  try {
    return i ? n(...i) : n();
  } catch (s) {
    to(s, e, t);
  }
}
function Dn(n, e, t, i) {
  if (Ke(n)) {
    const s = Hr(n, e, t, i);
    return s && sh(s) && s.catch((r) => {
      to(r, e, t);
    }), s;
  }
  if (We(n)) {
    const s = [];
    for (let r = 0; r < n.length; r++)
      s.push(Dn(n[r], e, t, i));
    return s;
  }
}
function to(n, e, t, i = !0) {
  const s = e ? e.vnode : null, { errorHandler: r, throwUnhandledErrorInProduction: o } = e && e.appContext.config || dt;
  if (e) {
    let a = e.parent;
    const l = e.proxy, c = `https://vuejs.org/error-reference/#runtime-${t}`;
    for (; a; ) {
      const u = a.ec;
      if (u) {
        for (let f = 0; f < u.length; f++)
          if (u[f](n, l, c) === !1)
            return;
      }
      a = a.parent;
    }
    if (r) {
      pi(), Hr(r, null, 10, [
        n,
        l,
        c
      ]), mi();
      return;
    }
  }
  _m(n, t, s, i, o);
}
function _m(n, e, t, i = !0, s = !1) {
  if (s)
    throw n;
  console.error(n);
}
const en = [];
let On = -1;
const Bs = [];
let Ri = null, Us = 0;
const Ch = /* @__PURE__ */ Promise.resolve();
let Oa = null;
function Ph(n) {
  const e = Oa || Ch;
  return n ? e.then(this ? n.bind(this) : n) : e;
}
function vm(n) {
  let e = On + 1, t = en.length;
  for (; e < t; ) {
    const i = e + t >>> 1, s = en[i], r = Dr(s);
    r < n || r === n && s.flags & 2 ? e = i + 1 : t = i;
  }
  return e;
}
function oc(n) {
  if (!(n.flags & 1)) {
    const e = Dr(n), t = en[en.length - 1];
    !t || // fast path when the job id is larger than the tail
    !(n.flags & 2) && e >= Dr(t) ? en.push(n) : en.splice(vm(e), 0, n), n.flags |= 1, Lh();
  }
}
function Lh() {
  Oa || (Oa = Ch.then(Ih));
}
function xm(n) {
  if (!We(n))
    Ri && n.id === -1 ? Ri.splice(Us + 1, 0, n) : n.flags & 1 || (Bs.push(n), n.flags |= 1);
  else
    for (let e = 0; e < n.length; e++)
      Bs.push(n[e]);
  Lh();
}
function Fc(n, e, t = On + 1) {
  for (; t < en.length; t++) {
    const i = en[t];
    if (i && i.flags & 2) {
      if (n && i.id !== n.uid)
        continue;
      en.splice(t, 1), t--, i.flags & 4 && (i.flags &= -2), i(), i.flags & 4 || (i.flags &= -2);
    }
  }
}
function Dh(n) {
  if (Bs.length) {
    const e = [...new Set(Bs)].sort(
      (t, i) => Dr(t) - Dr(i)
    );
    if (Bs.length = 0, Ri) {
      for (let t = 0; t < e.length; t++)
        Ri.push(e[t]);
      return;
    }
    for (Ri = e, Us = 0; Us < Ri.length; Us++) {
      const t = Ri[Us];
      t.flags & 4 && (t.flags &= -2), t.flags & 8 || t(), t.flags &= -2;
    }
    Ri = null, Us = 0;
  }
}
const Dr = (n) => n.id == null ? n.flags & 2 ? -1 : 1 / 0 : n.id;
function Ih(n) {
  try {
    for (On = 0; On < en.length; On++) {
      const e = en[On];
      e && !(e.flags & 8) && (e.flags & 4 && (e.flags &= -2), Hr(
        e,
        e.i,
        e.i ? 15 : 14
      ), e.flags & 4 || (e.flags &= -2));
    }
  } finally {
    for (; On < en.length; On++) {
      const e = en[On];
      e && (e.flags &= -2);
    }
    On = -1, en.length = 0, Dh(), Oa = null, (en.length || Bs.length) && Ih();
  }
}
let fn = null, Uh = null;
function Na(n) {
  const e = fn;
  return fn = n, Uh = n && n.type.__scopeId || null, e;
}
function is(n, e = fn, t) {
  if (!e || n._n)
    return n;
  const i = (...s) => {
    i._d && Ba(-1);
    const r = Na(e), o = ss.length;
    let a;
    try {
      a = n(...s);
    } finally {
      for (let l = ss.length; l > o; l--) sd();
      Na(r), i._d && Ba(1);
    }
    return a;
  };
  return i._n = !0, i._c = !0, i._d = !0, i;
}
function Ws(n, e) {
  if (fn === null)
    return n;
  const t = ao(fn), i = n.dirs || (n.dirs = []);
  for (let s = 0; s < e.length; s++) {
    let [r, o, a, l = dt] = e[s];
    r && (Ke(r) && (r = {
      mounted: r,
      updated: r
    }), r.deep && ai(o), i.push({
      dir: r,
      instance: t,
      value: o,
      oldValue: void 0,
      arg: a,
      modifiers: l
    }));
  }
  return n;
}
function Gi(n, e, t, i) {
  const s = n.dirs, r = e && e.dirs;
  for (let o = 0; o < s.length; o++) {
    const a = s[o];
    r && (a.oldValue = r[o].value);
    let l = a.dir[i];
    l && (pi(), Dn(l, t, 8, [
      n.el,
      a,
      n,
      e
    ]), mi());
  }
}
function wa(n, e) {
  if (Wt) {
    let t = Wt.provides;
    const i = Wt.parent && Wt.parent.provides;
    i === t && (t = Wt.provides = Object.create(i)), t[n] = e;
  }
}
function Pn(n, e, t = !1) {
  const i = _g();
  if (i || zs) {
    let s = zs ? zs._context.provides : i ? i.parent == null || i.ce ? i.vnode.appContext && i.vnode.appContext.provides : i.parent.provides : void 0;
    if (s && n in s)
      return s[n];
    if (arguments.length > 1)
      return t && Ke(e) ? e.call(i && i.proxy) : e;
  }
}
const ym = /* @__PURE__ */ Symbol.for("v-scx"), Mm = () => Pn(ym);
function fi(n, e, t) {
  return Oh(n, e, t);
}
function Oh(n, e, t = dt) {
  const { immediate: i, deep: s, flush: r, once: o } = t, a = kt({}, t), l = e && i || !e && r !== "post";
  let c;
  if (Nr) {
    if (r === "sync") {
      const m = Mm();
      c = m.__watcherHandles || (m.__watcherHandles = []);
    } else if (!l) {
      const m = () => {
      };
      return m.stop = zn, m.resume = zn, m.pause = zn, m;
    }
  }
  const u = Wt;
  a.call = (m, x, _) => Dn(m, u, x, _);
  let f = !1;
  r === "post" ? a.scheduler = (m) => {
    sn(m, u && u.suspense);
  } : r !== "sync" && (f = !0, a.scheduler = (m, x) => {
    x ? m() : oc(m);
  }), a.augmentJob = (m) => {
    e && (m.flags |= 4), f && (m.flags |= 2, u && (m.id = u.uid, m.i = u));
  };
  const h = gm(n, e, a);
  return Nr && (c ? c.push(h) : l && h()), h;
}
function bm(n, e, t) {
  const i = this.proxy, s = bt(n) ? n.includes(".") ? Nh(i, n) : () => i[n] : n.bind(i, i);
  let r;
  Ke(e) ? r = e : (r = e.handler, t = e);
  const o = Vr(this), a = Oh(s, r.bind(i), t);
  return o(), a;
}
function Nh(n, e) {
  const t = e.split(".");
  return () => {
    let i = n;
    for (let s = 0; s < t.length && i; s++)
      i = i[t[s]];
    return i;
  };
}
const Sm = /* @__PURE__ */ Symbol("_vte"), no = (n) => n.__isTeleport, To = /* @__PURE__ */ Symbol("_leaveCb");
function Em(n) {
  let e = n[0];
  if (n.length > 1) {
    for (const t of n)
      if (t.type !== gi) {
        e = t;
        break;
      }
  }
  return e;
}
function Fh(n) {
  if (!cc(n))
    return no(n.type) && n.children ? Em(n.children) : n;
  if (n.component)
    return n.component.subTree;
  const { shapeFlag: e, children: t } = n;
  if (t) {
    if (e & 16)
      return t[0];
    if (e & 32 && Ke(t.default))
      return t.default();
  }
}
function lc(n, e) {
  if (n.shapeFlag & 6 && n.component) {
    n.transition = e;
    const t = n.component.subTree;
    lc(
      no(t.type) && Fh(t) || t,
      e
    );
  } else n.shapeFlag & 128 ? (n.ssContent.transition = e.clone(n.ssContent), n.ssFallback.transition = e.clone(n.ssFallback)) : n.transition = e;
}
// @__NO_SIDE_EFFECTS__
function jn(n, e) {
  return Ke(n) ? (
    // #8236: extend call and options.name access are considered side-effects
    // by Rollup, so we have to wrap it in a pure-annotated IIFE.
    kt({ name: n.name }, e, { setup: n })
  ) : n;
}
function kh(n) {
  n.ids = [n.ids[0] + n.ids[2]++ + "-", 0, 0];
}
function kc(n, e) {
  let t;
  return !!((t = Object.getOwnPropertyDescriptor(n, e)) && !t.configurable);
}
const Fa = /* @__PURE__ */ new WeakMap();
function Tr(n, e, t, i, s = !1) {
  if (We(n)) {
    n.forEach(
      (_, d) => Tr(
        _,
        e && (We(e) ? e[d] : e),
        t,
        i,
        s
      )
    );
    return;
  }
  if (Ar(i) && !s) {
    i.shapeFlag & 512 && i.type.__asyncResolved && i.component.subTree.component && Tr(n, e, t, i.component.subTree);
    return;
  }
  const r = i.shapeFlag & 4 ? ao(i.component) : i.el, o = s ? null : r, { i: a, r: l } = n, c = e && e.r, u = a.refs === dt ? a.refs = {} : a.refs, f = a.setupState, h = /* @__PURE__ */ ot(f), m = f === dt ? ih : (_) => kc(u, _) ? !1 : lt(h, _), x = (_, d) => !(d && kc(u, d));
  if (c != null && c !== l) {
    if (Bc(e), bt(c))
      u[c] = null, m(c) && (f[c] = null);
    else if (/* @__PURE__ */ Xt(c)) {
      const _ = e;
      x(c, _.k) && (c.value = null), _.k && (u[_.k] = null);
    }
  }
  if (Ke(l))
    Hr(l, a, 12, [o, u]);
  else {
    const _ = bt(l), d = /* @__PURE__ */ Xt(l);
    if (_ || d) {
      const p = () => {
        if (n.f) {
          const y = _ ? m(l) ? f[l] : u[l] : x() || !n.k ? l.value : u[n.k];
          if (s)
            We(y) && Zl(y, r);
          else if (We(y))
            y.includes(r) || y.push(r);
          else if (_)
            u[l] = [r], m(l) && (f[l] = u[l]);
          else {
            const g = [r];
            x(l, n.k) && (l.value = g), n.k && (u[n.k] = g);
          }
        } else _ ? (u[l] = o, m(l) && (f[l] = o)) : d && (x(l, n.k) && (l.value = o), n.k && (u[n.k] = o));
      };
      if (o) {
        const y = () => {
          p(), Fa.delete(n);
        };
        y.id = -1, Fa.set(n, y), sn(y, t);
      } else
        Bc(n), p();
    }
  }
}
function Bc(n) {
  const e = Fa.get(n);
  e && (e.flags |= 8, Fa.delete(n));
}
Qa().requestIdleCallback;
Qa().cancelIdleCallback;
const Ar = (n) => !!n.type.__asyncLoader, cc = (n) => n.type.__isKeepAlive;
function Tm(n, e) {
  Bh(n, "a", e);
}
function Am(n, e) {
  Bh(n, "da", e);
}
function Bh(n, e, t = Wt) {
  const i = n.__wdc || (n.__wdc = () => {
    let s = t;
    for (; s; ) {
      if (s.isDeactivated)
        return;
      s = s.parent;
    }
    return n();
  });
  if (io(e, i, t), t) {
    let s = t.parent;
    for (; s && s.parent; )
      cc(s.parent.vnode) && wm(i, e, t, s), s = s.parent;
  }
}
function wm(n, e, t, i) {
  const s = io(
    e,
    n,
    i,
    !0
    /* prepend */
  );
  zh(() => {
    Zl(i[e], s);
  }, t);
}
function io(n, e, t = Wt, i = !1) {
  if (t) {
    const s = t[n] || (t[n] = []), r = e.__weh || (e.__weh = (...o) => {
      pi();
      const a = Vr(t), l = Dn(e, t, n, o);
      return a(), mi(), l;
    });
    return i ? s.unshift(r) : s.push(r), r;
  }
}
const xi = (n) => (e, t = Wt) => {
  (!Nr || n === "sp") && io(n, (...i) => e(...i), t);
}, Rm = xi("bm"), nr = xi("m"), Cm = xi(
  "bu"
), Pm = xi("u"), uc = xi(
  "bum"
), zh = xi("um"), Lm = xi(
  "sp"
), Dm = xi("rtg"), Im = xi("rtc");
function Um(n, e = Wt) {
  io("ec", n, e);
}
const Om = "components";
function Gr(n, e) {
  return Fm(Om, n, !0, e) || n;
}
const Nm = /* @__PURE__ */ Symbol.for("v-ndc");
function Fm(n, e, t = !0, i = !1) {
  const s = fn || Wt;
  if (s) {
    const r = s.type;
    {
      const a = bg(
        r,
        !1
      );
      if (a && (a === e || a === nn(e) || a === Ja(nn(e))))
        return r;
    }
    const o = (
      // local registration
      // check instance[type] first which is resolved for options API
      zc(s[n] || r[n], e) || // global registration
      zc(s.appContext[n], e)
    );
    return !o && i ? r : o;
  }
}
function zc(n, e) {
  return n && (n[e] || n[nn(e)] || n[Ja(nn(e))]);
}
function Gt(n, e, t, i) {
  let s;
  const r = t, o = We(n);
  if (o || bt(n)) {
    const a = o && /* @__PURE__ */ Ui(n);
    let l = !1, c = !1;
    a && (l = !/* @__PURE__ */ bn(n), c = /* @__PURE__ */ Gn(n), n = eo(n)), s = new Array(n.length);
    for (let u = 0, f = n.length; u < f; u++)
      s[u] = e(
        l ? c ? ki(Sn(n[u])) : Sn(n[u]) : n[u],
        u,
        void 0,
        r
      );
  } else if (typeof n == "number") {
    s = new Array(n);
    for (let a = 0; a < n; a++)
      s[a] = e(a + 1, a, void 0, r);
  } else if (ft(n))
    if (n[Symbol.iterator])
      s = Array.from(
        n,
        (a, l) => e(a, l, void 0, r)
      );
    else {
      const a = Object.keys(n);
      s = new Array(a.length);
      for (let l = 0, c = a.length; l < c; l++) {
        const u = a[l];
        s[l] = e(n[u], u, l, r);
      }
    }
  else
    s = [];
  return s;
}
const Rl = (n) => n ? od(n) ? ao(n) : Rl(n.parent) : null, wr = (
  // Move PURE marker to new line to workaround compiler discarding it
  // due to type annotation
  /* @__PURE__ */ kt(/* @__PURE__ */ Object.create(null), {
    $: (n) => n,
    $el: (n) => n.vnode.el,
    $data: (n) => n.data,
    $props: (n) => n.props,
    $attrs: (n) => n.attrs,
    $slots: (n) => n.slots,
    $refs: (n) => n.refs,
    $parent: (n) => Rl(n.parent),
    $root: (n) => Rl(n.root),
    $host: (n) => n.ce,
    $emit: (n) => n.emit,
    $options: (n) => Gh(n),
    $forceUpdate: (n) => n.f || (n.f = () => {
      oc(n.update);
    }),
    $nextTick: (n) => n.n || (n.n = Ph.bind(n.proxy)),
    $watch: (n) => bm.bind(n)
  })
), Ao = (n, e) => n !== dt && !n.__isScriptSetup && lt(n, e), km = {
  get({ _: n }, e) {
    if (e === "__v_skip")
      return !0;
    const { ctx: t, setupState: i, data: s, props: r, accessCache: o, type: a, appContext: l } = n;
    if (e[0] !== "$") {
      const h = o[e];
      if (h !== void 0)
        switch (h) {
          case 1:
            return i[e];
          case 2:
            return s[e];
          case 4:
            return t[e];
          case 3:
            return r[e];
        }
      else {
        if (Ao(i, e))
          return o[e] = 1, i[e];
        if (s !== dt && lt(s, e))
          return o[e] = 2, s[e];
        if (lt(r, e))
          return o[e] = 3, r[e];
        if (t !== dt && lt(t, e))
          return o[e] = 4, t[e];
        Cl && (o[e] = 0);
      }
    }
    const c = wr[e];
    let u, f;
    if (c)
      return e === "$attrs" && Vt(n.attrs, "get", ""), c(n);
    if (
      // css module (injected by vue-loader)
      (u = a.__cssModules) && (u = u[e])
    )
      return u;
    if (t !== dt && lt(t, e))
      return o[e] = 4, t[e];
    if (
      // global properties
      f = l.config.globalProperties, lt(f, e)
    )
      return f[e];
  },
  set({ _: n }, e, t) {
    const { data: i, setupState: s, ctx: r } = n;
    return Ao(s, e) ? (s[e] = t, !0) : i !== dt && lt(i, e) ? (i[e] = t, !0) : lt(n.props, e) || e[0] === "$" && e.slice(1) in n ? !1 : (r[e] = t, !0);
  },
  has({
    _: { data: n, setupState: e, accessCache: t, ctx: i, appContext: s, props: r, type: o }
  }, a) {
    let l;
    return !!(t[a] || n !== dt && a[0] !== "$" && lt(n, a) || Ao(e, a) || lt(r, a) || lt(i, a) || lt(wr, a) || lt(s.config.globalProperties, a) || (l = o.__cssModules) && l[a]);
  },
  defineProperty(n, e, t) {
    return t.get != null ? n._.accessCache[e] = 0 : lt(t, "value") && this.set(n, e, t.value, null), Reflect.defineProperty(n, e, t);
  }
};
function Hc(n) {
  return We(n) ? n.reduce(
    (e, t) => (e[t] = null, e),
    {}
  ) : n;
}
let Cl = !0;
function Bm(n) {
  const e = Gh(n), t = n.proxy, i = n.ctx;
  Cl = !1, e.beforeCreate && Gc(e.beforeCreate, n, "bc");
  const {
    // state
    data: s,
    computed: r,
    methods: o,
    watch: a,
    provide: l,
    inject: c,
    // lifecycle
    created: u,
    beforeMount: f,
    mounted: h,
    beforeUpdate: m,
    updated: x,
    activated: _,
    deactivated: d,
    beforeDestroy: p,
    beforeUnmount: y,
    destroyed: g,
    unmounted: T,
    render: P,
    renderTracked: D,
    renderTriggered: A,
    errorCaptured: G,
    serverPrefetch: S,
    // public API
    expose: w,
    inheritAttrs: j,
    // assets
    components: K,
    directives: F,
    filters: V
  } = e;
  if (c && zm(c, i, null), o)
    for (const W in o) {
      const Z = o[W];
      Ke(Z) && (i[W] = Z.bind(t));
    }
  if (s) {
    const W = s.call(t, t);
    ft(W) && (n.data = /* @__PURE__ */ tr(W));
  }
  if (Cl = !0, r)
    for (const W in r) {
      const Z = r[W], me = Ke(Z) ? Z.bind(t, t) : Ke(Z.get) ? Z.get.bind(t, t) : zn, be = !Ke(Z) && Ke(Z.set) ? Z.set.bind(t) : zn, $ = ze({
        get: me,
        set: be
      });
      Object.defineProperty(i, W, {
        enumerable: !0,
        configurable: !0,
        get: () => $.value,
        set: (N) => $.value = N
      });
    }
  if (a)
    for (const W in a)
      Hh(a[W], i, t, W);
  if (l) {
    const W = Ke(l) ? l.call(t) : l;
    Reflect.ownKeys(W).forEach((Z) => {
      wa(Z, W[Z]);
    });
  }
  u && Gc(u, n, "c");
  function oe(W, Z) {
    We(Z) ? Z.forEach((me) => W(me.bind(t))) : Z && W(Z.bind(t));
  }
  if (oe(Rm, f), oe(nr, h), oe(Cm, m), oe(Pm, x), oe(Tm, _), oe(Am, d), oe(Um, G), oe(Im, D), oe(Dm, A), oe(uc, y), oe(zh, T), oe(Lm, S), We(w))
    if (w.length) {
      const W = n.exposed || (n.exposed = {});
      w.forEach((Z) => {
        Object.defineProperty(W, Z, {
          get: () => t[Z],
          set: (me) => t[Z] = me,
          enumerable: !0
        });
      });
    } else n.exposed || (n.exposed = {});
  P && n.render === zn && (n.render = P), j != null && (n.inheritAttrs = j), K && (n.components = K), F && (n.directives = F), S && kh(n);
}
function zm(n, e, t = zn) {
  We(n) && (n = Pl(n));
  for (const i in n) {
    const s = n[i];
    let r;
    ft(s) ? "default" in s ? r = Pn(
      s.from || i,
      s.default,
      !0
    ) : r = Pn(s.from || i) : r = Pn(s), /* @__PURE__ */ Xt(r) ? Object.defineProperty(e, i, {
      enumerable: !0,
      configurable: !0,
      get: () => r.value,
      set: (o) => r.value = o
    }) : e[i] = r;
  }
}
function Gc(n, e, t) {
  Dn(
    We(n) ? n.map((i) => i.bind(e.proxy)) : n.bind(e.proxy),
    e,
    t
  );
}
function Hh(n, e, t, i) {
  let s = i.includes(".") ? Nh(t, i) : () => t[i];
  if (bt(n)) {
    const r = e[n];
    Ke(r) && fi(s, r);
  } else if (Ke(n))
    fi(s, n.bind(t));
  else if (ft(n))
    if (We(n))
      n.forEach((r) => Hh(r, e, t, i));
    else {
      const r = Ke(n.handler) ? n.handler.bind(t) : e[n.handler];
      Ke(r) && fi(s, r, n);
    }
}
function Gh(n) {
  const e = n.type, { mixins: t, extends: i } = e, {
    mixins: s,
    optionsCache: r,
    config: { optionMergeStrategies: o }
  } = n.appContext, a = r.get(e);
  let l;
  return a ? l = a : !s.length && !t && !i ? l = e : (l = {}, s.length && s.forEach(
    (c) => ka(l, c, o, !0)
  ), ka(l, e, o)), ft(e) && r.set(e, l), l;
}
function ka(n, e, t, i = !1) {
  const { mixins: s, extends: r } = e;
  r && ka(n, r, t, !0), s && s.forEach(
    (o) => ka(n, o, t, !0)
  );
  for (const o in e)
    if (!(i && o === "expose")) {
      const a = Hm[o] || t && t[o];
      n[o] = a ? a(n[o], e[o]) : e[o];
    }
  return n;
}
const Hm = {
  data: Vc,
  props: Wc,
  emits: Wc,
  // objects
  methods: xr,
  computed: xr,
  // lifecycle
  beforeCreate: Zt,
  created: Zt,
  beforeMount: Zt,
  mounted: Zt,
  beforeUpdate: Zt,
  updated: Zt,
  beforeDestroy: Zt,
  beforeUnmount: Zt,
  destroyed: Zt,
  unmounted: Zt,
  activated: Zt,
  deactivated: Zt,
  errorCaptured: Zt,
  serverPrefetch: Zt,
  // assets
  components: xr,
  directives: xr,
  // watch
  watch: Vm,
  // provide / inject
  provide: Vc,
  inject: Gm
};
function Vc(n, e) {
  return e ? n ? function() {
    return kt(
      Ke(n) ? n.call(this, this) : n,
      Ke(e) ? e.call(this, this) : e
    );
  } : e : n;
}
function Gm(n, e) {
  return xr(Pl(n), Pl(e));
}
function Pl(n) {
  if (We(n)) {
    const e = {};
    for (let t = 0; t < n.length; t++)
      e[n[t]] = n[t];
    return e;
  }
  return n;
}
function Zt(n, e) {
  return n ? [...new Set([].concat(n, e))] : e;
}
function xr(n, e) {
  return n ? kt(/* @__PURE__ */ Object.create(null), n, e) : e;
}
function Wc(n, e) {
  return n ? We(n) && We(e) ? [.../* @__PURE__ */ new Set([...n, ...e])] : kt(
    /* @__PURE__ */ Object.create(null),
    Hc(n),
    Hc(e ?? {})
  ) : e;
}
function Vm(n, e) {
  if (!n) return e;
  if (!e) return n;
  const t = kt(/* @__PURE__ */ Object.create(null), n);
  for (const i in e)
    t[i] = Zt(n[i], e[i]);
  return t;
}
function Vh() {
  return {
    app: null,
    config: {
      isNativeTag: ih,
      performance: !1,
      globalProperties: {},
      optionMergeStrategies: {},
      errorHandler: void 0,
      warnHandler: void 0,
      compilerOptions: {}
    },
    mixins: [],
    components: {},
    directives: {},
    provides: /* @__PURE__ */ Object.create(null),
    optionsCache: /* @__PURE__ */ new WeakMap(),
    propsCache: /* @__PURE__ */ new WeakMap(),
    emitsCache: /* @__PURE__ */ new WeakMap()
  };
}
let Wm = 0;
function jm(n, e) {
  return function(i, s = null) {
    Ke(i) || (i = kt({}, i)), s != null && !ft(s) && (s = null);
    const r = Vh(), o = /* @__PURE__ */ new WeakSet(), a = [];
    let l = !1;
    const c = r.app = {
      _uid: Wm++,
      _component: i,
      _props: s,
      _container: null,
      _context: r,
      _instance: null,
      version: Eg,
      get config() {
        return r.config;
      },
      set config(u) {
      },
      use(u, ...f) {
        return o.has(u) || (u && Ke(u.install) ? (o.add(u), u.install(c, ...f)) : Ke(u) && (o.add(u), u(c, ...f))), c;
      },
      mixin(u) {
        return r.mixins.includes(u) || r.mixins.push(u), c;
      },
      component(u, f) {
        return f ? (r.components[u] = f, c) : r.components[u];
      },
      directive(u, f) {
        return f ? (r.directives[u] = f, c) : r.directives[u];
      },
      mount(u, f, h) {
        if (!l) {
          const m = c._ceVNode || ut(i, s);
          return m.appContext = r, h === !0 ? h = "svg" : h === !1 && (h = void 0), n(m, u, h), l = !0, c._container = u, u.__vue_app__ = c, ao(m.component);
        }
      },
      onUnmount(u) {
        a.push(u);
      },
      unmount() {
        l && (Dn(
          a,
          c._instance,
          16
        ), n(null, c._container), delete c._container.__vue_app__);
      },
      provide(u, f) {
        return r.provides[u] = f, c;
      },
      runWithContext(u) {
        const f = zs;
        zs = c;
        try {
          return u();
        } finally {
          zs = f;
        }
      }
    };
    return c;
  };
}
let zs = null;
const Xm = (n, e) => e === "modelValue" || e === "model-value" ? n.modelModifiers : n[`${e}Modifiers`] || n[`${nn(e)}Modifiers`] || n[`${Bi(e)}Modifiers`];
function $m(n, e, ...t) {
  if (n.isUnmounted) return;
  const i = n.vnode.props || dt;
  let s = t;
  const r = e.startsWith("update:"), o = r && Xm(i, e.slice(7));
  o && (o.trim && (s = t.map((u) => bt(u) ? u.trim() : u)), o.number && (s = s.map(Ql)));
  let a, l = i[a = yo(e)] || // also try camelCase event handler (#2249)
  i[a = yo(nn(e))];
  !l && r && (l = i[a = yo(Bi(e))]), l && Dn(
    l,
    n,
    6,
    s
  );
  const c = i[a + "Once"];
  if (c) {
    if (!n.emitted)
      n.emitted = {};
    else if (n.emitted[a])
      return;
    n.emitted[a] = !0, Dn(
      c,
      n,
      6,
      s
    );
  }
}
const qm = /* @__PURE__ */ new WeakMap();
function Wh(n, e, t = !1) {
  const i = t ? qm : e.emitsCache, s = i.get(n);
  if (s !== void 0)
    return s;
  const r = n.emits;
  let o = {}, a = !1;
  if (!Ke(n)) {
    const l = (c) => {
      const u = Wh(c, e, !0);
      u && (a = !0, kt(o, u));
    };
    !t && e.mixins.length && e.mixins.forEach(l), n.extends && l(n.extends), n.mixins && n.mixins.forEach(l);
  }
  return !r && !a ? (ft(n) && i.set(n, null), null) : (We(r) ? r.forEach((l) => o[l] = null) : kt(o, r), ft(n) && i.set(n, o), o);
}
function so(n, e) {
  return !n || !Ya(e) ? !1 : (e = e.slice(2), e = e === "Once" ? e : e.replace(/Once$/, ""), lt(n, e[0].toLowerCase() + e.slice(1)) || lt(n, Bi(e)) || lt(n, e));
}
function jc(n) {
  const {
    type: e,
    vnode: t,
    proxy: i,
    withProxy: s,
    propsOptions: [r],
    slots: o,
    attrs: a,
    emit: l,
    render: c,
    renderCache: u,
    props: f,
    data: h,
    setupState: m,
    ctx: x,
    inheritAttrs: _
  } = n, d = Na(n);
  let p, y;
  try {
    if (t.shapeFlag & 4) {
      const T = s || i, P = T;
      p = Fn(
        c.call(
          P,
          T,
          u,
          f,
          m,
          h,
          x
        )
      ), y = a;
    } else {
      const T = e;
      p = Fn(
        T.length > 1 ? T(
          f,
          { attrs: a, slots: o, emit: l }
        ) : T(
          f,
          null
        )
      ), y = e.props ? a : Ym(a);
    }
  } catch (T) {
    ss.length = 0, to(T, n, 1), p = ut(gi);
  }
  let g = p;
  if (y && _ !== !1) {
    const T = Object.keys(y), { shapeFlag: P } = g;
    T.length && P & 7 && (r && T.some(Ka) && (y = Km(
      y,
      r
    )), g = js(g, y, !1, !0));
  }
  if (t.dirs && (g = js(g, null, !1, !0), g.dirs = g.dirs ? g.dirs.concat(t.dirs) : t.dirs), t.transition) {
    const T = no(g.type) && Fh(g) || g;
    lc(T, t.transition);
  }
  return p = g, Na(d), p;
}
const Ym = (n) => {
  let e;
  for (const t in n)
    (t === "class" || t === "style" || Ya(t)) && ((e || (e = {}))[t] = n[t]);
  return e;
}, Km = (n, e) => {
  const t = {};
  for (const i in n)
    (!Ka(i) || !(i.slice(9) in e)) && (t[i] = n[i]);
  return t;
};
function Zm(n, e, t) {
  const { props: i, children: s, component: r } = n, { props: o, children: a, patchFlag: l } = e, c = r.emitsOptions;
  if (e.dirs || e.transition)
    return !0;
  if (t && l >= 0) {
    if (l & 1024)
      return !0;
    if (l & 16)
      return i ? Xc(i, o, c) : !!o;
    if (l & 8) {
      const u = e.dynamicProps;
      for (let f = 0; f < u.length; f++) {
        const h = u[f];
        if (jh(o, i, h) && !so(c, h))
          return !0;
      }
    }
  } else
    return (s || a) && (!a || !a.$stable) ? !0 : i === o ? !1 : i ? o ? Xc(i, o, c) : !0 : !!o;
  return !1;
}
function Xc(n, e, t) {
  const i = Object.keys(e);
  if (i.length !== Object.keys(n).length)
    return !0;
  for (let s = 0; s < i.length; s++) {
    const r = i[s];
    if (jh(e, n, r) && !so(t, r))
      return !0;
  }
  return !1;
}
function jh(n, e, t) {
  const i = n[t], s = e[t];
  return t === "style" && ft(i) && ft(s) ? !er(i, s) : i !== s;
}
function Jm({ vnode: n, parent: e, suspense: t }, i) {
  for (; e; ) {
    const s = e.subTree;
    if (s.suspense && s.suspense.activeBranch === n && (s.suspense.vnode.el = s.el = i, n = s), s === n)
      (n = e.vnode).el = i, e = e.parent;
    else
      break;
  }
  t && t.activeBranch === n && (t.vnode.el = i);
}
const Xh = {}, $h = () => Object.create(Xh), qh = (n) => Object.getPrototypeOf(n) === Xh;
function Qm(n, e, t, i = !1) {
  const s = {}, r = $h();
  n.propsDefaults = /* @__PURE__ */ Object.create(null), Yh(n, e, s, r);
  for (const o in n.propsOptions[0])
    o in s || (s[o] = void 0);
  t ? n.props = i ? s : /* @__PURE__ */ Ah(s) : n.type.props ? n.props = s : n.props = r, n.attrs = r;
}
function eg(n, e, t, i) {
  const {
    props: s,
    attrs: r,
    vnode: { patchFlag: o }
  } = n, a = /* @__PURE__ */ ot(s), [l] = n.propsOptions;
  let c = !1;
  if (
    // always force full diff in dev
    // - #1942 if hmr is enabled with sfc component
    // - vite#872 non-sfc component used by sfc component
    (i || o > 0) && !(o & 16)
  ) {
    if (o & 8) {
      const u = n.vnode.dynamicProps;
      for (let f = 0; f < u.length; f++) {
        let h = u[f];
        if (so(n.emitsOptions, h))
          continue;
        const m = e[h];
        if (l)
          if (lt(r, h))
            m !== r[h] && (r[h] = m, c = !0);
          else {
            const x = nn(h);
            s[x] = Ll(
              l,
              a,
              x,
              m,
              n,
              !1
            );
          }
        else
          m !== r[h] && (r[h] = m, c = !0);
      }
    }
  } else {
    Yh(n, e, s, r) && (c = !0);
    let u;
    for (const f in a)
      (!e || // for camelCase
      !lt(e, f) && // it's possible the original props was passed in as kebab-case
      // and converted to camelCase (#955)
      ((u = Bi(f)) === f || !lt(e, u))) && (l ? t && // for camelCase
      (t[f] !== void 0 || // for kebab-case
      t[u] !== void 0) && (s[f] = Ll(
        l,
        a,
        f,
        void 0,
        n,
        !0
      )) : delete s[f]);
    if (r !== a)
      for (const f in r)
        (!e || !lt(e, f)) && (delete r[f], c = !0);
  }
  c && ri(n.attrs, "set", "");
}
function Yh(n, e, t, i) {
  const [s, r] = n.propsOptions;
  let o = !1, a;
  if (e)
    for (let l in e) {
      if (br(l))
        continue;
      const c = e[l];
      let u;
      s && lt(s, u = nn(l)) ? !r || !r.includes(u) ? t[u] = c : (a || (a = {}))[u] = c : so(n.emitsOptions, l) || (!(l in i) || c !== i[l]) && (i[l] = c, o = !0);
    }
  if (r) {
    const l = /* @__PURE__ */ ot(t), c = a || dt;
    for (let u = 0; u < r.length; u++) {
      const f = r[u];
      t[f] = Ll(
        s,
        l,
        f,
        c[f],
        n,
        !lt(c, f)
      );
    }
  }
  return o;
}
function Ll(n, e, t, i, s, r) {
  const o = n[t];
  if (o != null) {
    const a = lt(o, "default");
    if (a && i === void 0) {
      const l = o.default;
      if (o.type !== Function && !o.skipFactory && Ke(l)) {
        const { propsDefaults: c } = s;
        if (t in c)
          i = c[t];
        else {
          const u = Vr(s);
          i = c[t] = l.call(
            null,
            e
          ), u();
        }
      } else
        i = l;
      s.ce && s.ce._setProp(t, i);
    }
    o[
      0
      /* shouldCast */
    ] && (r && !a ? i = !1 : o[
      1
      /* shouldCastTrue */
    ] && (i === "" || i === Bi(t)) && (i = !0));
  }
  return i;
}
const tg = /* @__PURE__ */ new WeakMap();
function Kh(n, e, t = !1) {
  const i = t ? tg : e.propsCache, s = i.get(n);
  if (s)
    return s;
  const r = n.props, o = {}, a = [];
  let l = !1;
  if (!Ke(n)) {
    const u = (f) => {
      l = !0;
      const [h, m] = Kh(f, e, !0);
      kt(o, h), m && a.push(...m);
    };
    !t && e.mixins.length && e.mixins.forEach(u), n.extends && u(n.extends), n.mixins && n.mixins.forEach(u);
  }
  if (!r && !l)
    return ft(n) && i.set(n, Ji), Ji;
  if (We(r))
    for (let u = 0; u < r.length; u++) {
      const f = nn(r[u]);
      $c(f) && (o[f] = dt);
    }
  else if (r)
    for (const u in r) {
      const f = nn(u);
      if ($c(f)) {
        const h = r[u], m = o[f] = We(h) || Ke(h) ? { type: h } : kt({}, h), x = m.type;
        let _ = !1, d = !0;
        if (We(x))
          for (let p = 0; p < x.length; ++p) {
            const y = x[p], g = Ke(y) && y.name;
            if (g === "Boolean") {
              _ = !0;
              break;
            } else g === "String" && (d = !1);
          }
        else
          _ = Ke(x) && x.name === "Boolean";
        m[
          0
          /* shouldCast */
        ] = _, m[
          1
          /* shouldCastTrue */
        ] = d, (_ || lt(m, "default")) && a.push(f);
      }
    }
  const c = [o, a];
  return ft(n) && i.set(n, c), c;
}
function $c(n) {
  return n[0] !== "$" && !br(n);
}
const fc = (n) => n === "_" || n === "_ctx" || n === "$stable", hc = (n) => We(n) ? n.map(Fn) : [Fn(n)], ng = (n, e, t) => {
  if (e._n)
    return e;
  const i = is((...s) => hc(e(...s)), t);
  return i._c = !1, i;
}, Zh = (n, e, t) => {
  const i = n._ctx;
  for (const s in n) {
    if (fc(s)) continue;
    const r = n[s];
    if (Ke(r))
      e[s] = ng(s, r, i);
    else if (r != null) {
      const o = hc(r);
      e[s] = () => o;
    }
  }
}, Jh = (n, e) => {
  const t = hc(e);
  n.slots.default = () => t;
}, Qh = (n, e, t) => {
  for (const i in e)
    (t || !fc(i)) && (n[i] = e[i]);
}, ig = (n, e, t) => {
  const i = n.slots = $h();
  if (n.vnode.shapeFlag & 32) {
    const s = e._;
    s ? (Qh(i, e, t), t && oh(i, "_", s, !0)) : Zh(e, i);
  } else e && Jh(n, e);
}, sg = (n, e, t) => {
  const { vnode: i, slots: s } = n;
  let r = !0, o = dt;
  if (i.shapeFlag & 32) {
    const a = e._;
    a ? t && a === 1 ? r = !1 : Qh(s, e, t) : (r = !e.$stable, Zh(e, s)), o = e;
  } else e && (Jh(n, e), o = { default: 1 });
  if (r)
    for (const a in s)
      !fc(a) && o[a] == null && delete s[a];
}, sn = cg;
function rg(n) {
  return ag(n);
}
function ag(n, e) {
  const t = Qa();
  t.__VUE__ = !0;
  const {
    insert: i,
    remove: s,
    patchProp: r,
    createElement: o,
    createText: a,
    createComment: l,
    setText: c,
    setElementText: u,
    parentNode: f,
    nextSibling: h,
    setScopeId: m = zn,
    insertStaticContent: x
  } = n, _ = (v, I, O, q = null, Y = null, ie = null, xe = void 0, ce = null, ge = !!I.dynamicChildren) => {
    if (v === I)
      return;
    v && !or(v, I) && (q = z(v), N(v, Y, ie, !0), v = null), I.patchFlag === -2 && (ge = !1, I.dynamicChildren = null), I.dynamicChildren && v && v.dynamicChildren && v.dynamicChildren.hasOnce && (I.dynamicChildren === Ji && (I.dynamicChildren = []), I.dynamicChildren.hasOnce = !0);
    const { type: ue, ref: Oe, shapeFlag: E } = I;
    switch (ue) {
      case ro:
        d(v, I, O, q);
        break;
      case gi:
        p(v, I, O, q);
        break;
      case Ra:
        v == null && y(I, O, q, xe);
        break;
      case st:
        K(
          v,
          I,
          O,
          q,
          Y,
          ie,
          xe,
          ce,
          ge
        );
        break;
      default:
        E & 1 ? P(
          v,
          I,
          O,
          q,
          Y,
          ie,
          xe,
          ce,
          ge
        ) : E & 6 ? F(
          v,
          I,
          O,
          q,
          Y,
          ie,
          xe,
          ce,
          ge
        ) : (E & 64 || E & 128) && ue.process(
          v,
          I,
          O,
          q,
          Y,
          ie,
          xe,
          ce,
          ge,
          Re
        );
    }
    Oe != null && Y ? Tr(Oe, v && v.ref, ie, I || v, !I) : Oe == null && v && v.ref != null && Tr(v.ref, null, ie, v, !0);
  }, d = (v, I, O, q) => {
    if (v == null)
      i(
        I.el = a(I.children),
        O,
        q
      );
    else {
      const Y = I.el = v.el;
      I.children !== v.children && c(Y, I.children);
    }
  }, p = (v, I, O, q) => {
    v == null ? i(
      I.el = l(I.children || ""),
      O,
      q
    ) : I.el = v.el;
  }, y = (v, I, O, q) => {
    [v.el, v.anchor] = x(
      v.children,
      I,
      O,
      q,
      v.el,
      v.anchor
    );
  }, g = ({ el: v, anchor: I }, O, q) => {
    let Y;
    for (; v && v !== I; )
      Y = h(v), i(v, O, q), v = Y;
    i(I, O, q);
  }, T = ({ el: v, anchor: I }) => {
    let O;
    for (; v && v !== I; )
      O = h(v), s(v), v = O;
    s(I);
  }, P = (v, I, O, q, Y, ie, xe, ce, ge) => {
    if (I.type === "svg" ? xe = "svg" : I.type === "math" && (xe = "mathml"), v == null)
      D(
        I,
        O,
        q,
        Y,
        ie,
        xe,
        ce,
        ge
      );
    else {
      const ue = v.el && v.el._isVueCE ? v.el : null;
      try {
        ue && ue._beginPatch(), S(
          v,
          I,
          Y,
          ie,
          xe,
          ce,
          ge
        );
      } finally {
        ue && ue._endPatch();
      }
    }
  }, D = (v, I, O, q, Y, ie, xe, ce) => {
    let ge, ue;
    const { props: Oe, shapeFlag: E, transition: M, dirs: k } = v;
    if (ge = v.el = o(
      v.type,
      ie,
      Oe && Oe.is,
      Oe
    ), E & 8 ? u(ge, v.children) : E & 16 && G(
      v.children,
      ge,
      null,
      q,
      Y,
      wo(v, ie),
      xe,
      ce
    ), k && Gi(v, null, q, "created"), A(ge, v, v.scopeId, xe, q), Oe) {
      for (const fe in Oe)
        fe !== "value" && !br(fe) && r(ge, fe, null, Oe[fe], ie, q);
      "value" in Oe && r(ge, "value", null, Oe.value, ie), (ue = Oe.onVnodeBeforeMount) && Un(ue, q, v);
    }
    k && Gi(v, null, q, "beforeMount");
    const pe = og(Y, M);
    pe && M.beforeEnter(ge), i(ge, I, O), ((ue = Oe && Oe.onVnodeMounted) || pe || k) && sn(() => {
      try {
        ue && Un(ue, q, v), pe && M.enter(ge), k && Gi(v, null, q, "mounted");
      } finally {
      }
    }, Y);
  }, A = (v, I, O, q, Y) => {
    if (O && m(v, O), q)
      for (let ie = 0; ie < q.length; ie++)
        m(v, q[ie]);
    if (Y) {
      let ie = Y.subTree;
      if (I === ie || id(ie.type) && (ie.ssContent === I || ie.ssFallback === I)) {
        const xe = Y.vnode;
        A(
          v,
          xe,
          xe.scopeId,
          xe.slotScopeIds,
          Y.parent
        );
      }
    }
  }, G = (v, I, O, q, Y, ie, xe, ce, ge = 0) => {
    for (let ue = ge; ue < v.length; ue++) {
      const Oe = v[ue] = ce ? si(v[ue]) : Fn(v[ue]);
      _(
        null,
        Oe,
        I,
        O,
        q,
        Y,
        ie,
        xe,
        ce
      );
    }
  }, S = (v, I, O, q, Y, ie, xe) => {
    const ce = I.el = v.el;
    let { patchFlag: ge, dynamicChildren: ue, dirs: Oe } = I;
    ge |= v.patchFlag & 16;
    const E = v.props || dt, M = I.props || dt;
    let k;
    if (O && Vi(O, !1), (k = M.onVnodeBeforeUpdate) && Un(k, O, I, v), Oe && Gi(I, v, O, "beforeUpdate"), O && Vi(O, !0), // #6385 the old vnode may be a user-wrapped non-isomorphic block
    // Force full diff when block metadata is unstable.
    ue && (!v.dynamicChildren || v.dynamicChildren.length !== ue.length) && (ge = 0, xe = !1, ue = null), (E.innerHTML && M.innerHTML == null || E.textContent && M.textContent == null) && u(ce, ""), ue ? w(
      v.dynamicChildren,
      ue,
      ce,
      O,
      q,
      wo(I, Y),
      ie
    ) : xe || Z(
      v,
      I,
      ce,
      null,
      O,
      q,
      wo(I, Y),
      ie,
      !1
    ), ge > 0) {
      if (ge & 16)
        j(ce, E, M, O, Y);
      else if (ge & 2 && E.class !== M.class && r(ce, "class", null, M.class, Y), ge & 4 && r(ce, "style", E.style, M.style, Y), ge & 8) {
        const pe = I.dynamicProps;
        for (let fe = 0; fe < pe.length; fe++) {
          const ye = pe[fe], Le = E[ye], Se = M[ye];
          (Se !== Le || ye === "value") && r(ce, ye, Le, Se, Y, O);
        }
      }
      ge & 1 && v.children !== I.children && u(ce, I.children);
    } else !xe && ue == null && j(ce, E, M, O, Y);
    ((k = M.onVnodeUpdated) || Oe) && sn(() => {
      k && Un(k, O, I, v), Oe && Gi(I, v, O, "updated");
    }, q);
  }, w = (v, I, O, q, Y, ie, xe) => {
    for (let ce = 0; ce < I.length; ce++) {
      const ge = v[ce], ue = I[ce], Oe = (
        // oldVNode may be an errored async setup() component inside Suspense
        // which will not have a mounted element
        ge.el && // - In the case of a Fragment, we need to provide the actual parent
        // of the Fragment itself so it can move its children.
        (ge.type === st || // - In the case of different nodes, there is going to be a replacement
        // which also requires the correct parent container
        !or(ge, ue) || // - In the case of a component, it could contain anything.
        ge.shapeFlag & 198) ? f(ge.el) : (
          // In other cases, the parent container is not actually used so we
          // just pass the block element here to avoid a DOM parentNode call.
          O
        )
      );
      _(
        ge,
        ue,
        Oe,
        null,
        q,
        Y,
        ie,
        xe,
        !0
      );
    }
  }, j = (v, I, O, q, Y) => {
    if (I !== O) {
      if (I !== dt)
        for (const ie in I)
          !br(ie) && !(ie in O) && r(
            v,
            ie,
            I[ie],
            null,
            Y,
            q
          );
      for (const ie in O) {
        if (br(ie)) continue;
        const xe = O[ie], ce = I[ie];
        xe !== ce && ie !== "value" && r(v, ie, ce, xe, Y, q);
      }
      "value" in O && r(v, "value", I.value, O.value, Y);
    }
  }, K = (v, I, O, q, Y, ie, xe, ce, ge) => {
    const ue = I.el = v ? v.el : a(""), Oe = I.anchor = v ? v.anchor : a("");
    let { patchFlag: E, dynamicChildren: M, slotScopeIds: k } = I;
    k && (ce = ce ? ce.concat(k) : k), v == null ? (i(ue, O, q), i(Oe, O, q), G(
      // #10007
      // such fragment like `<></>` will be compiled into
      // a fragment which doesn't have a children.
      // In this case fallback to an empty array
      I.children || [],
      O,
      Oe,
      Y,
      ie,
      xe,
      ce,
      ge
    )) : E > 0 && E & 64 && M && // #2715 the previous fragment could've been a BAILed one as a result
    // of renderSlot() with no valid children
    v.dynamicChildren && v.dynamicChildren.length === M.length ? (w(
      v.dynamicChildren,
      M,
      O,
      Y,
      ie,
      xe,
      ce
    ), // #2080 if the stable fragment has a key, it's a <template v-for> that may
    //  get moved around. Make sure all root level vnodes inherit el.
    // #2134 or if it's a component root, it may also get moved around
    // as the component is being moved.
    (I.key != null || Y && I === Y.subTree) && ed(
      v,
      I,
      !0
      /* shallow */
    )) : Z(
      v,
      I,
      O,
      Oe,
      Y,
      ie,
      xe,
      ce,
      ge
    );
  }, F = (v, I, O, q, Y, ie, xe, ce, ge) => {
    I.slotScopeIds = ce, v == null ? I.shapeFlag & 512 ? Y.ctx.activate(
      I,
      O,
      q,
      xe,
      ge
    ) : V(
      I,
      O,
      q,
      Y,
      ie,
      xe,
      ge
    ) : X(v, I, ge);
  }, V = (v, I, O, q, Y, ie, xe) => {
    const ce = v.component = gg(
      v,
      q,
      Y
    );
    if (cc(v) && (ce.ctx.renderer = Re), vg(ce, !1, xe), ce.asyncDep) {
      if (Y && Y.registerDep(ce, oe, xe), !v.el) {
        const ge = ce.subTree = ut(gi);
        p(null, ge, I, O), v.placeholder = ge.el;
      }
    } else
      oe(
        ce,
        v,
        I,
        O,
        Y,
        ie,
        xe
      );
  }, X = (v, I, O) => {
    const q = I.component = v.component;
    if (Zm(v, I, O))
      if (q.asyncDep && !q.asyncResolved) {
        I.el = v.el, W(q, I, O);
        return;
      } else
        q.next = I, q.update();
    else
      I.el = v.el, q.vnode = I;
  }, oe = (v, I, O, q, Y, ie, xe) => {
    const ce = () => {
      if (v.isMounted) {
        let { next: E, bu: M, u: k, parent: pe, vnode: fe } = v;
        {
          const U = td(v);
          if (U) {
            E && (E.el = fe.el, W(v, E, xe)), U.asyncDep.then(() => {
              sn(() => {
                v.isUnmounted || ue();
              }, Y);
            });
            return;
          }
        }
        let ye = E, Le;
        Vi(v, !1), E ? (E.el = fe.el, W(v, E, xe)) : E = fe, M && Aa(M), (Le = E.props && E.props.onVnodeBeforeUpdate) && Un(Le, pe, E, fe), Vi(v, !0);
        const Se = jc(v), J = v.subTree;
        v.subTree = Se, _(
          J,
          Se,
          // parent may have changed if it's in a teleport
          f(J.el),
          // anchor may have changed if it's in a fragment
          z(J),
          v,
          Y,
          ie
        ), E.el = Se.el, ye === null && Jm(v, Se.el), k && sn(k, Y), (Le = E.props && E.props.onVnodeUpdated) && sn(
          () => Un(Le, pe, E, fe),
          Y
        );
      } else {
        let E;
        const { el: M, props: k } = I, { bm: pe, m: fe, parent: ye, root: Le, type: Se } = v, J = Ar(I);
        Vi(v, !1), pe && Aa(pe), !J && (E = k && k.onVnodeBeforeMount) && Un(E, ye, I), Vi(v, !0);
        {
          Le.ce && Le.ce._hasShadowRoot() && Le.ce._injectChildStyle(
            Se,
            v.parent ? v.parent.type : void 0
          );
          const U = v.subTree = jc(v);
          _(
            null,
            U,
            O,
            q,
            v,
            Y,
            ie
          ), I.el = U.el;
        }
        if (fe && sn(fe, Y), !J && (E = k && k.onVnodeMounted)) {
          const U = I;
          sn(
            () => Un(E, ye, U),
            Y
          );
        }
        (I.shapeFlag & 256 || ye && Ar(ye.vnode) && ye.vnode.shapeFlag & 256) && v.a && sn(v.a, Y), v.isMounted = !0, I = O = q = null;
      }
    };
    v.scope.on();
    const ge = v.effect = new hh(ce);
    v.scope.off();
    const ue = v.update = ge.run.bind(ge), Oe = v.job = ge.runIfDirty.bind(ge);
    Oe.i = v, Oe.id = v.uid, ge.scheduler = () => oc(Oe), Vi(v, !0), ue();
  }, W = (v, I, O) => {
    I.component = v;
    const q = v.vnode.props;
    v.vnode = I, v.next = null, eg(v, I.props, q, O), sg(v, I.children, O), pi(), Fc(v), mi();
  }, Z = (v, I, O, q, Y, ie, xe, ce, ge = !1) => {
    const ue = v && v.children, Oe = v ? v.shapeFlag : 0, E = I.children, { patchFlag: M, shapeFlag: k } = I;
    if (M > 0) {
      if (M & 128) {
        be(
          ue,
          E,
          O,
          q,
          Y,
          ie,
          xe,
          ce,
          ge
        );
        return;
      } else if (M & 256) {
        me(
          ue,
          E,
          O,
          q,
          Y,
          ie,
          xe,
          ce,
          ge
        );
        return;
      }
    }
    k & 8 ? (Oe & 16 && Ue(ue, Y, ie), E !== ue && u(O, E)) : Oe & 16 ? k & 16 ? be(
      ue,
      E,
      O,
      q,
      Y,
      ie,
      xe,
      ce,
      ge
    ) : Ue(ue, Y, ie, !0) : (Oe & 8 && u(O, ""), k & 16 && G(
      E,
      O,
      q,
      Y,
      ie,
      xe,
      ce,
      ge
    ));
  }, me = (v, I, O, q, Y, ie, xe, ce, ge) => {
    v = v || Ji, I = I || Ji;
    const ue = v.length, Oe = I.length, E = Math.min(ue, Oe);
    let M;
    for (M = 0; M < E; M++) {
      const k = I[M] = ge ? si(I[M]) : Fn(I[M]);
      _(
        v[M],
        k,
        O,
        null,
        Y,
        ie,
        xe,
        ce,
        ge
      );
    }
    ue > Oe ? Ue(
      v,
      Y,
      ie,
      !0,
      !1,
      E
    ) : G(
      I,
      O,
      q,
      Y,
      ie,
      xe,
      ce,
      ge,
      E
    );
  }, be = (v, I, O, q, Y, ie, xe, ce, ge) => {
    let ue = 0;
    const Oe = I.length;
    let E = v.length - 1, M = Oe - 1;
    for (; ue <= E && ue <= M; ) {
      const k = v[ue], pe = I[ue] = ge ? si(I[ue]) : Fn(I[ue]);
      if (or(k, pe))
        _(
          k,
          pe,
          O,
          null,
          Y,
          ie,
          xe,
          ce,
          ge
        );
      else
        break;
      ue++;
    }
    for (; ue <= E && ue <= M; ) {
      const k = v[E], pe = I[M] = ge ? si(I[M]) : Fn(I[M]);
      if (or(k, pe))
        _(
          k,
          pe,
          O,
          null,
          Y,
          ie,
          xe,
          ce,
          ge
        );
      else
        break;
      E--, M--;
    }
    if (ue > E) {
      if (ue <= M) {
        const k = M + 1, pe = k < Oe ? I[k].el : q;
        for (; ue <= M; )
          _(
            null,
            I[ue] = ge ? si(I[ue]) : Fn(I[ue]),
            O,
            pe,
            Y,
            ie,
            xe,
            ce,
            ge
          ), ue++;
      }
    } else if (ue > M)
      for (; ue <= E; )
        N(v[ue], Y, ie, !0), ue++;
    else {
      const k = ue, pe = ue, fe = /* @__PURE__ */ new Map();
      for (ue = pe; ue <= M; ue++) {
        const Ae = I[ue] = ge ? si(I[ue]) : Fn(I[ue]);
        Ae.key != null && fe.set(Ae.key, ue);
      }
      let ye, Le = 0;
      const Se = M - pe + 1;
      let J = !1, U = 0;
      const Me = new Array(Se);
      for (ue = 0; ue < Se; ue++) Me[ue] = 0;
      for (ue = k; ue <= E; ue++) {
        const Ae = v[ue];
        if (Le >= Se) {
          N(Ae, Y, ie, !0);
          continue;
        }
        let Ce;
        if (Ae.key != null)
          Ce = fe.get(Ae.key);
        else
          for (ye = pe; ye <= M; ye++)
            if (Me[ye - pe] === 0 && or(Ae, I[ye])) {
              Ce = ye;
              break;
            }
        Ce === void 0 ? N(Ae, Y, ie, !0) : (Me[Ce - pe] = ue + 1, Ce >= U ? U = Ce : J = !0, _(
          Ae,
          I[Ce],
          O,
          null,
          Y,
          ie,
          xe,
          ce,
          ge
        ), Le++);
      }
      const De = J ? lg(Me) : Ji;
      for (ye = De.length - 1, ue = Se - 1; ue >= 0; ue--) {
        const Ae = pe + ue, Ce = I[Ae], Ge = I[Ae + 1], Ze = Ae + 1 < Oe ? (
          // #13559, #14173 fallback to el placeholder for unresolved async component
          Ge.el || nd(Ge)
        ) : q;
        Me[ue] === 0 ? _(
          null,
          Ce,
          O,
          Ze,
          Y,
          ie,
          xe,
          ce,
          ge
        ) : J && (ye < 0 || ue !== De[ye] ? $(Ce, O, Ze, 2) : ye--);
      }
    }
  }, $ = (v, I, O, q, Y = null) => {
    const { el: ie, type: xe, transition: ce, children: ge, shapeFlag: ue } = v;
    if (ue & 6) {
      $(v.component.subTree, I, O, q);
      return;
    }
    if (ue & 128) {
      v.suspense.move(I, O, q);
      return;
    }
    if (ue & 64) {
      xe.move(v, I, O, Re);
      return;
    }
    if (xe === st) {
      i(ie, I, O);
      for (let E = 0; E < ge.length; E++)
        $(ge[E], I, O, q);
      i(v.anchor, I, O);
      return;
    }
    if (xe === Ra) {
      g(v, I, O);
      return;
    }
    if (q !== 2 && ue & 1 && ce)
      if (q === 0)
        ce.persisted && !ie[To] ? i(ie, I, O) : (ce.beforeEnter(ie), i(ie, I, O), sn(() => ce.enter(ie), Y));
      else {
        const { leave: E, delayLeave: M, afterLeave: k } = ce, pe = () => {
          v.ctx.isUnmounted ? s(ie) : i(ie, I, O);
        }, fe = () => {
          const ye = ie._isLeaving || !!ie[To];
          ie._isLeaving && ie[To](
            !0
            /* cancelled */
          ), ce.persisted && !ye ? pe() : E(ie, () => {
            pe(), k && k();
          });
        };
        M ? M(ie, pe, fe) : fe();
      }
    else
      i(ie, I, O);
  }, N = (v, I, O, q = !1, Y = !1) => {
    const {
      type: ie,
      props: xe,
      ref: ce,
      children: ge,
      dynamicChildren: ue,
      shapeFlag: Oe,
      patchFlag: E,
      dirs: M,
      cacheIndex: k,
      memo: pe
    } = v;
    if ((E === -2 || ue && ue.hasOnce) && (Y = !1), ce != null && (pi(), Tr(ce, null, O, v, !0), mi()), k != null && (!v.ctx || v.ctx === I) && (I.renderCache[k] = void 0), Oe & 256) {
      I.ctx.deactivate(v);
      return;
    }
    const fe = Oe & 1 && M, ye = !Ar(v);
    let Le;
    if (ye && (Le = xe && xe.onVnodeBeforeUnmount) && Un(Le, I, v), Oe & 6)
      we(v.component, O, q);
    else {
      if (Oe & 128) {
        v.suspense.unmount(O, q);
        return;
      }
      fe && Gi(v, null, I, "beforeUnmount"), Oe & 64 ? v.type.remove(
        v,
        I,
        O,
        Re,
        q
      ) : ue && // #5154
      // when v-once is used inside a block, setBlockTracking(-1) marks the
      // parent block with hasOnce: true
      // so that it doesn't take the fast path during unmount - otherwise
      // components nested in v-once are never unmounted.
      !ue.hasOnce && // #1153: fast path should not be taken for non-stable (v-for) fragments
      (ie !== st || E > 0 && E & 64) ? Ue(
        ue,
        I,
        O,
        !1,
        !0
      ) : (ie === st && E & 384 || !Y && Oe & 16) && Ue(ge, I, O), q && te(v);
    }
    const Se = pe != null && k == null;
    (ye && (Le = xe && xe.onVnodeUnmounted) || fe || Se) && sn(() => {
      Le && Un(Le, I, v), fe && Gi(v, null, I, "unmounted"), Se && (v.el = null);
    }, O);
  }, te = (v) => {
    const { type: I, el: O, anchor: q, transition: Y } = v;
    if (I === st) {
      _e(O, q);
      return;
    }
    if (I === Ra) {
      T(v), Y && !Y.persisted && Y.afterLeave && Y.afterLeave();
      return;
    }
    const ie = () => {
      s(O), Y && !Y.persisted && Y.afterLeave && Y.afterLeave();
    };
    if (v.shapeFlag & 1 && Y && !Y.persisted) {
      const { leave: xe, delayLeave: ce } = Y, ge = () => xe(O, ie);
      ce ? ce(v.el, ie, ge) : ge();
    } else
      ie();
  }, _e = (v, I) => {
    let O;
    for (; v !== I; )
      O = h(v), s(v), v = O;
    s(I);
  }, we = (v, I, O) => {
    const { bum: q, scope: Y, job: ie, subTree: xe, um: ce, m: ge, a: ue } = v;
    qc(ge), qc(ue), q && Aa(q), Y.stop(), ie ? (ie.flags |= 8, N(xe, v, I, O)) : v.vnode.el && xe && (xe.transition = v.vnode.transition, N(xe, v, I, O)), ce && sn(ce, I), sn(() => {
      v.isUnmounted = !0;
    }, I);
  }, Ue = (v, I, O, q = !1, Y = !1, ie = 0) => {
    for (let xe = ie; xe < v.length; xe++)
      N(v[xe], I, O, q, Y);
  }, z = (v) => {
    if (v.shapeFlag & 6)
      return z(v.component.subTree);
    if (v.shapeFlag & 128)
      return v.suspense.next();
    const I = h(v.anchor || v.el), O = I && I[Sm];
    return O ? h(O) : I;
  };
  let ae = !1;
  const le = (v, I, O) => {
    let q;
    v == null ? I._vnode && (N(I._vnode, null, null, !0), q = I._vnode.component) : _(
      I._vnode || null,
      v,
      I,
      null,
      null,
      null,
      O
    ), I._vnode = v, ae || (ae = !0, Fc(q), Dh(), ae = !1);
  }, Re = {
    p: _,
    um: N,
    m: $,
    r: te,
    mt: V,
    mc: G,
    pc: Z,
    pbc: w,
    n: z,
    o: n
  };
  return {
    render: le,
    hydrate: void 0,
    createApp: jm(le)
  };
}
function wo({ type: n, props: e }, t) {
  return t === "svg" && n === "foreignObject" || t === "mathml" && n === "annotation-xml" && e && e.encoding && e.encoding.includes("html") ? void 0 : t;
}
function Vi({ effect: n, job: e }, t) {
  t ? (n.flags |= 32, e.flags |= 4) : (n.flags &= -33, e.flags &= -5);
}
function og(n, e) {
  return (!n || n && !n.pendingBranch) && e && !e.persisted;
}
function ed(n, e, t = !1) {
  const i = n.children, s = e.children;
  if (We(i) && We(s))
    for (let r = 0; r < i.length; r++) {
      const o = i[r];
      let a = s[r];
      a.shapeFlag & 1 && !a.dynamicChildren && ((a.patchFlag <= 0 || a.patchFlag === 32) && (a = s[r] = si(s[r]), a.el = o.el), !t && a.patchFlag !== -2 && ed(o, a)), a.type === ro && (a.patchFlag === -1 && (a = s[r] = si(a)), a.el = o.el), a.type === gi && !a.el && (a.el = o.el);
    }
}
function lg(n) {
  const e = n.slice(), t = [0];
  let i, s, r, o, a;
  const l = n.length;
  for (i = 0; i < l; i++) {
    const c = n[i];
    if (c !== 0) {
      if (s = t[t.length - 1], n[s] < c) {
        e[i] = s, t.push(i);
        continue;
      }
      for (r = 0, o = t.length - 1; r < o; )
        a = r + o >> 1, n[t[a]] < c ? r = a + 1 : o = a;
      c < n[t[r]] && (r > 0 && (e[i] = t[r - 1]), t[r] = i);
    }
  }
  for (r = t.length, o = t[r - 1]; r-- > 0; )
    t[r] = o, o = e[o];
  return t;
}
function td(n) {
  const e = n.subTree.component;
  if (e)
    return e.asyncDep && !e.asyncResolved ? e : td(e);
}
function qc(n) {
  if (n)
    for (let e = 0; e < n.length; e++)
      n[e].flags |= 8;
}
function nd(n) {
  if (n.placeholder)
    return n.placeholder;
  const e = n.component;
  return e ? nd(e.subTree) : null;
}
const id = (n) => n.__isSuspense;
function cg(n, e) {
  e && e.pendingBranch ? We(n) ? e.effects.push(...n) : e.effects.push(n) : xm(n);
}
const st = /* @__PURE__ */ Symbol.for("v-fgt"), ro = /* @__PURE__ */ Symbol.for("v-txt"), gi = /* @__PURE__ */ Symbol.for("v-cmt"), Ra = /* @__PURE__ */ Symbol.for("v-stc"), ss = [];
let hn = null;
function ne(n = !1) {
  ss.push(hn = n ? null : []);
}
function sd() {
  ss.pop(), hn = ss[ss.length - 1] || null;
}
let Ir = 1;
function Ba(n, e = !1) {
  Ir += n, n < 0 && hn && e && (hn.hasOnce = !0);
}
function rd(n) {
  return n.dynamicChildren = Ir > 0 ? hn || Ji : null, sd(), Ir > 0 && hn && hn.push(n), n;
}
function re(n, e, t, i, s, r) {
  return rd(
    b(
      n,
      e,
      t,
      i,
      s,
      r,
      !0
    )
  );
}
function Ur(n, e, t, i, s) {
  return rd(
    ut(
      n,
      e,
      t,
      i,
      s,
      !0
    )
  );
}
function za(n) {
  return n ? n.__v_isVNode === !0 : !1;
}
function or(n, e) {
  return n.type === e.type && n.key === e.key;
}
const ad = ({ key: n }) => n ?? null, Ca = ({
  ref: n,
  ref_key: e,
  ref_for: t
}) => (typeof n == "number" && (n = "" + n), n != null ? bt(n) || /* @__PURE__ */ Xt(n) || Ke(n) ? { i: fn, r: n, k: e, f: !!t } : n : null);
function b(n, e = null, t = null, i = 0, s = null, r = n === st ? 0 : 1, o = !1, a = !1) {
  const l = {
    __v_isVNode: !0,
    __v_skip: !0,
    type: n,
    props: e,
    key: e && ad(e),
    ref: e && Ca(e),
    scopeId: Uh,
    slotScopeIds: null,
    children: t,
    component: null,
    suspense: null,
    ssContent: null,
    ssFallback: null,
    dirs: null,
    transition: null,
    el: null,
    anchor: null,
    target: null,
    targetStart: null,
    targetAnchor: null,
    staticCount: 0,
    shapeFlag: r,
    patchFlag: i,
    dynamicProps: s,
    dynamicChildren: null,
    appContext: null,
    ctx: fn
  };
  return a ? (Ha(l, t), r & 128 && n.normalize(l)) : t && (l.shapeFlag |= bt(t) ? 8 : 16), Ir > 0 && // avoid a block node from tracking itself
  !o && // has current parent block
  hn && // presence of a patch flag indicates this node needs patching on updates.
  // component nodes also should always be patched, because even if the
  // component doesn't need to update, it needs to persist the instance on to
  // the next vnode so that it can be properly unmounted later.
  (l.patchFlag > 0 || r & 6) && // the EVENTS flag is only for hydration and if it is the only flag, the
  // vnode should not be considered dynamic due to handler caching.
  l.patchFlag !== 32 && hn.push(l), l;
}
const ut = ug;
function ug(n, e = null, t = null, i = 0, s = null, r = !1) {
  if ((!n || n === Nm) && (n = gi), za(n)) {
    const a = js(
      n,
      e,
      !0
      /* mergeRef: true */
    );
    return t && Ha(a, t), Ir > 0 && !r && hn && (a.shapeFlag & 6 ? hn[hn.indexOf(n)] = a : hn.push(a)), a.patchFlag = -2, a;
  }
  if (Sg(n) && (n = n.__vccOpts), e) {
    e = fg(e);
    let { class: a, style: l } = e;
    a && !bt(a) && (e.class = at(a)), ft(l) && (/* @__PURE__ */ ac(l) && !We(l) && (l = kt({}, l)), e.style = jt(l));
  }
  const o = bt(n) ? 1 : id(n) ? 128 : no(n) ? 64 : ft(n) ? 4 : Ke(n) ? 2 : 0;
  return b(
    n,
    e,
    t,
    i,
    s,
    o,
    r,
    !0
  );
}
function fg(n) {
  return n ? /* @__PURE__ */ ac(n) || qh(n) ? kt({}, n) : n : null;
}
function js(n, e, t = !1, i = !1) {
  const { props: s, ref: r, patchFlag: o, children: a, transition: l } = n, c = e ? dg(s || {}, e) : s, u = {
    __v_isVNode: !0,
    __v_skip: !0,
    type: n.type,
    props: c,
    key: c && ad(c),
    ref: e && e.ref ? (
      // #2078 in the case of <component :is="vnode" ref="extra"/>
      // if the vnode itself already has a ref, cloneVNode will need to merge
      // the refs so the single vnode can be set on multiple refs
      t && r ? We(r) ? r.concat(Ca(e)) : [r, Ca(e)] : Ca(e)
    ) : r,
    scopeId: n.scopeId,
    slotScopeIds: n.slotScopeIds,
    children: a,
    target: n.target,
    targetStart: n.targetStart,
    targetAnchor: n.targetAnchor,
    staticCount: n.staticCount,
    shapeFlag: n.shapeFlag,
    // if the vnode is cloned with extra props, we can no longer assume its
    // existing patch flag to be reliable and need to add the FULL_PROPS flag.
    // note: preserve flag for fragments since they use the flag for children
    // fast paths only.
    patchFlag: e && n.type !== st ? o === -1 ? 16 : o | 16 : o,
    dynamicProps: n.dynamicProps,
    dynamicChildren: n.dynamicChildren,
    appContext: n.appContext,
    dirs: n.dirs,
    transition: l,
    // These should technically only be non-null on mounted VNodes. However,
    // they *should* be copied for kept-alive vnodes. So we just always copy
    // them since them being non-null during a mount doesn't affect the logic as
    // they will simply be overwritten.
    component: n.component,
    suspense: n.suspense,
    ssContent: n.ssContent && js(n.ssContent),
    ssFallback: n.ssFallback && js(n.ssFallback),
    placeholder: n.placeholder,
    el: n.el,
    anchor: n.anchor,
    ctx: n.ctx,
    ce: n.ce,
    cacheIndex: n.cacheIndex
  };
  return l && i && lc(
    u,
    l.clone(u)
  ), u;
}
function Ye(n = " ", e = 0) {
  return ut(ro, null, n, e);
}
function hg(n, e) {
  const t = ut(Ra, null, n);
  return t.staticCount = e, t;
}
function Be(n = "", e = !1) {
  return e ? (ne(), Ur(gi, null, n)) : ut(gi, null, n);
}
function Fn(n) {
  return n == null || typeof n == "boolean" ? ut(gi) : We(n) ? ut(
    st,
    null,
    // #3666, avoid reference pollution when reusing vnode
    n.slice()
  ) : za(n) ? si(n) : ut(ro, null, String(n));
}
function si(n) {
  return n.el === null && n.patchFlag !== -1 || n.memo ? n : js(n);
}
function Ha(n, e) {
  let t = 0;
  const { shapeFlag: i } = n;
  if (e == null)
    e = null;
  else if (We(e))
    t = 16;
  else if (typeof e == "object")
    if (i & 65) {
      const s = e.default;
      s && (s._c && (s._d = !1), Ha(n, s()), s._c && (s._d = !0));
      return;
    } else {
      t = 32;
      const s = e._;
      !s && !qh(e) ? e._ctx = fn : s === 3 && fn && (fn.slots._ === 1 ? e._ = 1 : (e._ = 2, n.patchFlag |= 1024));
    }
  else if (Ke(e)) {
    if (i & 65) {
      Ha(n, { default: e });
      return;
    }
    e = { default: e, _ctx: fn }, t = 32;
  } else
    e = String(e), i & 64 ? (t = 16, e = [Ye(e)]) : t = 8;
  n.children = e, n.shapeFlag |= t;
}
function dg(...n) {
  const e = {};
  for (let t = 0; t < n.length; t++) {
    const i = n[t];
    for (const s in i)
      if (s === "class")
        e.class !== i.class && (e.class = at([e.class, i.class]));
      else if (s === "style")
        e.style = jt([e.style, i.style]);
      else if (Ya(s)) {
        const r = e[s], o = i[s];
        o && r !== o && !(We(r) && r.includes(o)) ? e[s] = r ? [].concat(r, o) : o : o == null && r == null && // mergeProps({ 'onUpdate:modelValue': undefined }) should not retain
        // the model listener.
        !Ka(s) && (e[s] = o);
      } else s !== "" && (e[s] = i[s]);
  }
  return e;
}
function Un(n, e, t, i = null) {
  Dn(n, e, 7, [
    t,
    i
  ]);
}
const pg = Vh();
let mg = 0;
function gg(n, e, t) {
  const i = n.type, s = (e ? e.appContext : n.appContext) || pg, r = {
    uid: mg++,
    vnode: n,
    type: i,
    parent: e,
    appContext: s,
    root: null,
    // to be immediately set
    next: null,
    subTree: null,
    // will be set synchronously right after creation
    effect: null,
    update: null,
    // will be set synchronously right after creation
    job: null,
    scope: new Wp(
      !0
      /* detached */
    ),
    render: null,
    proxy: null,
    exposed: null,
    exposeProxy: null,
    withProxy: null,
    provides: e ? e.provides : Object.create(s.provides),
    ids: e ? e.ids : ["", 0, 0],
    accessCache: null,
    renderCache: [],
    // local resolved assets
    components: null,
    directives: null,
    // resolved props and emits options
    propsOptions: Kh(i, s),
    emitsOptions: Wh(i, s),
    // emit
    emit: null,
    // to be set immediately
    emitted: null,
    // props default value
    propsDefaults: dt,
    // inheritAttrs
    inheritAttrs: i.inheritAttrs,
    // state
    ctx: dt,
    data: dt,
    props: dt,
    attrs: dt,
    slots: dt,
    refs: dt,
    setupState: dt,
    setupContext: null,
    // suspense related
    suspense: t,
    suspenseId: t ? t.pendingId : 0,
    asyncDep: null,
    asyncResolved: !1,
    // lifecycle hooks
    // not using enums here because it results in computed properties
    isMounted: !1,
    isUnmounted: !1,
    isDeactivated: !1,
    bc: null,
    c: null,
    bm: null,
    m: null,
    bu: null,
    u: null,
    um: null,
    bum: null,
    da: null,
    a: null,
    rtg: null,
    rtc: null,
    ec: null,
    sp: null
  };
  return r.ctx = { _: r }, r.root = e ? e.root : r, r.emit = $m.bind(null, r), n.ce && n.ce(r), r;
}
let Wt = null;
const _g = () => Wt || fn;
let Ga, Or;
{
  const n = Qa(), e = (t, i) => {
    let s;
    return (s = n[t]) || (s = n[t] = []), s.push(i), (r) => {
      s.length > 1 ? s.forEach((o) => o(r)) : s[0](r);
    };
  };
  Ga = e(
    "__VUE_INSTANCE_SETTERS__",
    (t) => Wt = t
  ), Or = e(
    "__VUE_SSR_SETTERS__",
    (t) => Nr = t
  );
}
const Vr = (n) => {
  const e = Wt;
  return Ga(n), n.scope.on(), () => {
    n.scope.off(), Ga(e);
  };
}, Yc = () => {
  Wt && Wt.scope.off(), Ga(null);
};
function od(n) {
  return n.vnode.shapeFlag & 4;
}
let Nr = !1;
function vg(n, e = !1, t = !1) {
  e && Or(e);
  const { props: i, children: s } = n.vnode, r = od(n);
  Qm(n, i, r, e), ig(n, s, t || e);
  const o = r ? xg(n, e) : void 0;
  return e && Or(!1), o;
}
function xg(n, e) {
  const t = n.type;
  n.accessCache = /* @__PURE__ */ Object.create(null), n.proxy = new Proxy(n.ctx, km);
  const { setup: i } = t;
  if (i) {
    pi();
    const s = n.setupContext = i.length > 1 ? Mg(n) : null, r = Vr(n), o = Hr(
      i,
      n,
      0,
      [
        n.props,
        s
      ]
    ), a = sh(o);
    if (mi(), r(), (a || n.sp) && !Ar(n) && kh(n), a) {
      if (o.then(Yc, Yc), e)
        return o.then((l) => {
          Or(!0);
          try {
            Kc(n, l, e);
          } finally {
            Or(!1);
          }
        }).catch((l) => {
          to(l, n, 0);
        });
      n.asyncDep = o;
    } else
      Kc(n, o);
  } else
    ld(n);
}
function Kc(n, e, t) {
  Ke(e) ? n.type.__ssrInlineRender ? n.ssrRender = e : n.render = e : ft(e) && (n.setupState = Rh(e)), ld(n);
}
function ld(n, e, t) {
  const i = n.type;
  n.render || (n.render = i.render || zn);
  {
    const s = Vr(n);
    pi();
    try {
      Bm(n);
    } finally {
      mi(), s();
    }
  }
}
const yg = {
  get(n, e) {
    return Vt(n, "get", ""), n[e];
  }
};
function Mg(n) {
  const e = (t) => {
    n.exposed = t || {};
  };
  return {
    attrs: new Proxy(n.attrs, yg),
    slots: n.slots,
    emit: n.emit,
    expose: e
  };
}
function ao(n) {
  return n.exposed ? n.exposeProxy || (n.exposeProxy = new Proxy(Rh(cm(n.exposed)), {
    get(e, t) {
      if (t in e)
        return e[t];
      if (t in wr)
        return wr[t](n);
    },
    has(e, t) {
      return t in e || t in wr;
    }
  })) : n.proxy;
}
function bg(n, e = !0) {
  return Ke(n) ? n.displayName || n.name : n.name || e && n.__name;
}
function Sg(n) {
  return Ke(n) && "__vccOpts" in n;
}
const ze = (n, e) => /* @__PURE__ */ pm(n, e, Nr);
function cd(n, e, t) {
  try {
    Ba(-1);
    const i = arguments.length;
    return i === 2 ? ft(e) && !We(e) ? za(e) ? ut(n, null, [e]) : ut(n, e) : ut(n, null, e) : (i > 3 ? t = Array.prototype.slice.call(arguments, 2) : i === 3 && za(t) && (t = [t]), ut(n, e, t));
  } finally {
    Ba(1);
  }
}
const Eg = "3.5.43";
/**
* @vue/runtime-dom v3.5.43
* (c) 2018-present Yuxi (Evan) You and Vue contributors
* @license MIT
**/
let Dl;
const Zc = typeof window < "u" && window.trustedTypes;
if (Zc)
  try {
    Dl = /* @__PURE__ */ Zc.createPolicy("vue", {
      createHTML: (n) => n
    });
  } catch {
  }
const ud = Dl ? (n) => Dl.createHTML(n) : (n) => n, Tg = "http://www.w3.org/2000/svg", Ag = "http://www.w3.org/1998/Math/MathML", ii = typeof document < "u" ? document : null, Jc = ii && /* @__PURE__ */ ii.createElement("template"), wg = {
  insert: (n, e, t) => {
    e.insertBefore(n, t || null);
  },
  remove: (n) => {
    const e = n.parentNode;
    e && e.removeChild(n);
  },
  createElement: (n, e, t, i) => {
    const s = e === "svg" ? ii.createElementNS(Tg, n) : e === "mathml" ? ii.createElementNS(Ag, n) : t ? ii.createElement(n, { is: t }) : ii.createElement(n);
    return n === "select" && i && i.multiple != null && s.setAttribute("multiple", i.multiple), s;
  },
  createText: (n) => ii.createTextNode(n),
  createComment: (n) => ii.createComment(n),
  setText: (n, e) => {
    n.nodeValue = e;
  },
  setElementText: (n, e) => {
    n.textContent = e;
  },
  parentNode: (n) => n.parentNode,
  nextSibling: (n) => n.nextSibling,
  querySelector: (n) => ii.querySelector(n),
  setScopeId(n, e) {
    n.setAttribute(e, "");
  },
  // __UNSAFE__
  // Reason: innerHTML.
  // Static content here can only come from compiled templates.
  // As long as the user only uses trusted templates, this is safe.
  insertStaticContent(n, e, t, i, s, r) {
    const o = t ? t.previousSibling : e.lastChild;
    if (s && (s === r || s.nextSibling))
      for (; e.insertBefore(s.cloneNode(!0), t), !(s === r || !(s = s.nextSibling)); )
        ;
    else {
      Jc.innerHTML = ud(
        i === "svg" ? `<svg>${n}</svg>` : i === "mathml" ? `<math>${n}</math>` : n
      );
      const a = Jc.content;
      if (i === "svg" || i === "mathml") {
        const l = a.firstChild;
        for (; l.firstChild; )
          a.appendChild(l.firstChild);
        a.removeChild(l);
      }
      e.insertBefore(a, t);
    }
    return [
      // first
      o ? o.nextSibling : e.firstChild,
      // last
      t ? t.previousSibling : e.lastChild
    ];
  }
}, Rg = /* @__PURE__ */ Symbol("_vtc");
function Cg(n, e, t) {
  const i = n[Rg];
  i && (e = (e ? [e, ...i] : [...i]).join(" ")), e == null ? n.removeAttribute("class") : t ? n.setAttribute("class", e) : n.className = e;
}
const Va = /* @__PURE__ */ Symbol("_vod"), fd = /* @__PURE__ */ Symbol("_vsh"), hd = {
  // used for prop mismatch check during hydration
  name: "show",
  beforeMount(n, { value: e }, { transition: t }) {
    n[Va] = n.style.display === "none" ? "" : n.style.display, t && e ? t.beforeEnter(n) : lr(n, e);
  },
  mounted(n, { value: e }, { transition: t }) {
    t && e && t.enter(n);
  },
  updated(n, { value: e, oldValue: t }, { transition: i }) {
    !e != !t && (i ? e ? (i.beforeEnter(n), lr(n, !0), i.enter(n)) : i.leave(n, () => {
      lr(n, !1);
    }) : lr(n, e));
  },
  beforeUnmount(n, { value: e }) {
    lr(n, e);
  }
};
function lr(n, e) {
  n.style.display = e ? n[Va] : "none", n[fd] = !e;
}
const Pg = /* @__PURE__ */ Symbol(""), Lg = /(?:^|;)\s*display\s*:/;
function Dg(n, e, t) {
  const i = n.style, s = bt(t);
  let r = !1;
  if (t && !s) {
    if (e)
      if (bt(e))
        for (const o of e.split(";")) {
          const a = o.slice(0, o.indexOf(":")).trim();
          t[a] == null && yr(i, a, "");
        }
      else
        for (const o in e)
          t[o] == null && yr(i, o, "");
    for (const o in t) {
      o === "display" && (r = !0);
      const a = t[o];
      a != null ? Ug(
        n,
        o,
        !bt(e) && e ? e[o] : void 0,
        a
      ) || yr(i, o, a) : yr(i, o, "");
    }
  } else if (s) {
    if (e !== t) {
      const o = i[Pg];
      o && (t += ";" + o), i.cssText = t, r = Lg.test(t);
    }
  } else e && n.removeAttribute("style");
  Va in n && (n[Va] = r ? i.display : "", n[fd] && (i.display = "none"));
}
const Kr = /\s*!important$/;
function yr(n, e, t) {
  if (We(t))
    t.forEach((i) => yr(n, e, i));
  else if (t == null && (t = ""), e.startsWith("--"))
    Kr.test(t) ? n.setProperty(e, t.replace(Kr, ""), "important") : n.setProperty(e, t);
  else {
    const i = Ig(n, e);
    Kr.test(t) ? n.setProperty(
      Bi(i),
      t.replace(Kr, ""),
      "important"
    ) : n[i] = t;
  }
}
const Qc = ["Webkit", "Moz", "ms"], Ro = {};
function Ig(n, e) {
  const t = Ro[e];
  if (t)
    return t;
  let i = nn(e);
  if (i !== "filter" && i in n)
    return Ro[e] = i;
  i = Ja(i);
  for (let s = 0; s < Qc.length; s++) {
    const r = Qc[s] + i;
    if (r in n)
      return Ro[e] = r;
  }
  return e;
}
function Ug(n, e, t, i) {
  return n.tagName === "TEXTAREA" && (e === "width" || e === "height") && bt(i) && t === i;
}
const eu = "http://www.w3.org/1999/xlink";
function tu(n, e, t, i, s, r = Hp(e)) {
  i && e.startsWith("xlink:") ? t == null ? n.removeAttributeNS(eu, e.slice(6, e.length)) : n.setAttributeNS(eu, e, t) : t == null || r && !lh(t) ? n.removeAttribute(e) : n.setAttribute(
    e,
    r ? "" : Hn(t) ? String(t) : t
  );
}
function nu(n, e, t, i, s) {
  if (e === "innerHTML" || e === "textContent") {
    t != null && (n[e] = e === "innerHTML" ? ud(t) : t);
    return;
  }
  const r = n.tagName;
  if (e === "value" && r !== "PROGRESS" && // custom elements may use _value internally
  !r.includes("-")) {
    const a = r === "OPTION" ? n.getAttribute("value") || "" : n.value, l = t == null ? (
      // #11647: value should be set as empty string for null and undefined,
      // but <input type="checkbox"> should be set as 'on'.
      n.type === "checkbox" ? "on" : ""
    ) : String(t);
    (a !== l || !("_value" in n)) && (n.value = l), t == null && n.removeAttribute(e), n._value = t;
    return;
  }
  let o = !1;
  if (t === "" || t == null) {
    const a = typeof n[e];
    a === "boolean" ? t = lh(t) : t == null && a === "string" ? (t = "", o = !0) : a === "number" && (t = 0, o = !0);
  }
  try {
    n[e] = t;
  } catch {
  }
  o && n.removeAttribute(s || e);
}
function Ki(n, e, t, i) {
  n.addEventListener(e, t, i);
}
function Og(n, e, t, i) {
  n.removeEventListener(e, t, i);
}
const iu = /* @__PURE__ */ Symbol("_vei");
function Ng(n, e, t, i, s = null) {
  const r = n[iu] || (n[iu] = {}), o = r[e];
  if (i && o)
    o.value = i;
  else {
    const [a, l] = Bg(e);
    if (i) {
      const c = r[e] = Gg(
        i,
        s
      );
      Ki(n, a, c, l);
    } else o && (Og(n, a, o, l), r[e] = void 0);
  }
}
const Fg = /(Once|Passive|Capture)$/, kg = /^on:?(?:Once|Passive|Capture)$/;
function Bg(n) {
  let e, t;
  for (; (t = n.match(Fg)) && !kg.test(n); )
    e || (e = {}), n = n.slice(0, n.length - t[1].length), e[t[1].toLowerCase()] = !0;
  return [n[2] === ":" ? n.slice(3) : Bi(n.slice(2)), e];
}
let Co = 0;
const zg = /* @__PURE__ */ Promise.resolve(), Hg = () => Co || (zg.then(() => Co = 0), Co = Date.now());
function Gg(n, e) {
  const t = (i) => {
    if (!i._vts)
      i._vts = Date.now();
    else if (i._vts <= t.attached)
      return;
    const s = t.value;
    if (We(s)) {
      const r = i.stopImmediatePropagation;
      i.stopImmediatePropagation = () => {
        r.call(i), i._stopped = !0;
      };
      const o = s.slice(), a = [i];
      for (let l = 0; l < o.length && !i._stopped; l++) {
        const c = o[l];
        c && Dn(
          c,
          e,
          5,
          a
        );
      }
    } else
      Dn(
        s,
        e,
        5,
        [i]
      );
  };
  return t.value = n, t.attached = Hg(), t;
}
const su = (n) => n.charCodeAt(0) === 111 && n.charCodeAt(1) === 110 && // lowercase letter
n.charCodeAt(2) > 96 && n.charCodeAt(2) < 123, Vg = (n, e, t, i, s, r) => {
  const o = s === "svg";
  e === "class" ? Cg(n, i, o) : e === "style" ? Dg(n, t, i) : Ya(e) ? Ka(e) || Ng(n, e, t, i, r) : (e[0] === "." ? (e = e.slice(1), !0) : e[0] === "^" ? (e = e.slice(1), !1) : Wg(n, e, i, o)) ? (nu(n, e, i), !n.tagName.includes("-") && (e === "value" || e === "checked" || e === "selected") && tu(n, e, i, o, r, e !== "value")) : /* #11081 force set props for possible async custom element */ n._isVueCE && // #12408 check if it's declared prop or it's async custom element
  (jg(n, e) || // @ts-expect-error _def is private
  n._def.__asyncLoader && (/[A-Z]/.test(e) || !bt(i))) ? nu(n, nn(e), i, r, e) : (e === "true-value" ? n._trueValue = i : e === "false-value" && (n._falseValue = i), tu(n, e, i, o));
};
function Wg(n, e, t, i) {
  if (i)
    return !!(e === "innerHTML" || e === "textContent" || e in n && su(e) && Ke(t));
  if (e === "spellcheck" || e === "draggable" || e === "translate" || e === "autocorrect" || e === "sandbox" && n.tagName === "IFRAME" || e === "form" || e === "list" && n.tagName === "INPUT" || e === "type" && n.tagName === "TEXTAREA")
    return !1;
  if (e === "width" || e === "height") {
    const s = n.tagName;
    if (s === "IMG" || s === "VIDEO" || s === "CANVAS" || s === "SOURCE")
      return !1;
  }
  return su(e) && bt(t) ? !1 : e in n;
}
function jg(n, e) {
  const t = (
    // @ts-expect-error _def is private
    n._def.props
  );
  if (!t)
    return !1;
  const i = nn(e);
  return Array.isArray(t) ? t.some((s) => nn(s) === i) : Object.keys(t).some((s) => nn(s) === i);
}
const Wa = (n) => {
  const e = n.props["onUpdate:modelValue"] || !1;
  return We(e) ? (t) => Aa(e, t) : e;
};
function Xg(n) {
  n.target.composing = !0;
}
function ru(n) {
  const e = n.target;
  e.composing && (e.composing = !1, e.dispatchEvent(new Event("input")));
}
const Qi = /* @__PURE__ */ Symbol("_assign"), Zr = /* @__PURE__ */ Symbol("_initialValue");
function Po(n, e, t) {
  return e && (n = n.trim()), t && (n = Ql(n)), n;
}
const Il = {
  created(n, { modifiers: { lazy: e, trim: t, number: i } }, s) {
    n.parentNode && (n.type === "text" ? n[Zr] = n.defaultValue.replace(/[\r\n]/g, "") : n.type === "textarea" && (n[Zr] = n.defaultValue.replace(/\r\n?/g, `
`))), n[Qi] = Wa(s);
    const r = i || s.props && s.props.type === "number";
    Ki(n, e ? "change" : "input", (o) => {
      o.target.composing || n[Qi](Po(n.value, t, r));
    }), (t || r) && Ki(n, "change", () => {
      n.value = Po(n.value, t, r);
    }), e || (Ki(n, "compositionstart", Xg), Ki(n, "compositionend", ru), Ki(n, "change", ru));
  },
  // set value on mounted so it's after min/max for type="range"
  mounted(n, { value: e, modifiers: { trim: t, number: i } }) {
    const s = e ?? "", r = n[Zr];
    delete n[Zr], r !== void 0 && (n.type === "text" || n.type === "textarea") && n.value !== r ? n[Qi](Po(n.value, t, i)) : n.value = s;
  },
  beforeUpdate(n, { value: e, oldValue: t, modifiers: { lazy: i, trim: s, number: r } }, o) {
    if (n[Qi] = Wa(o), n.composing) return;
    const a = (r || n.type === "number") && !/^0\d/.test(n.value) ? Ql(n.value) : n.value, l = e ?? "";
    if (a === l)
      return;
    const c = n.getRootNode();
    (c instanceof Document || c instanceof ShadowRoot) && c.activeElement === n && n.type !== "range" && (i && e === t || s && n.value.trim() === l) || (n.value = l);
  }
}, $g = {
  // #4096 array checkboxes need to be deep traversed
  deep: !0,
  created(n, e, t) {
    n[Qi] = Wa(t), Ki(n, "change", () => {
      const i = n._modelValue, s = qg(n), r = n.checked, o = n[Qi];
      if (We(i)) {
        const a = ch(i, s), l = a !== -1;
        if (r && !l)
          o(i.concat(s));
        else if (!r && l) {
          const c = [...i];
          c.splice(a, 1), o(c);
        }
      } else if (Vs(i)) {
        const a = new Set(i);
        r ? a.add(s) : a.delete(s), o(a);
      } else
        o(dd(n, r));
    });
  },
  // set initial checked on mount to wait for true-value/false-value
  mounted: au,
  beforeUpdate(n, e, t) {
    n[Qi] = Wa(t), au(n, e, t);
  }
};
function au(n, { value: e, oldValue: t }, i) {
  n._modelValue = e;
  let s;
  if (We(e))
    s = ch(e, i.props.value) > -1;
  else if (Vs(e))
    s = e.has(i.props.value);
  else {
    if (e === t) return;
    s = er(e, dd(n, !0));
  }
  n.checked !== s && (n.checked = s);
}
function qg(n) {
  return "_value" in n ? n._value : n.value;
}
function dd(n, e) {
  const t = e ? "_trueValue" : "_falseValue";
  return t in n ? n[t] : e;
}
const Yg = ["ctrl", "shift", "alt", "meta"], Kg = {
  stop: (n) => n.stopPropagation(),
  prevent: (n) => n.preventDefault(),
  self: (n) => n.target !== n.currentTarget,
  ctrl: (n) => !n.ctrlKey,
  shift: (n) => !n.shiftKey,
  alt: (n) => !n.altKey,
  meta: (n) => !n.metaKey,
  left: (n) => "button" in n && n.button !== 0,
  middle: (n) => "button" in n && n.button !== 1,
  right: (n) => "button" in n && n.button !== 2,
  exact: (n, e) => Yg.some((t) => n[`${t}Key`] && !e.includes(t))
}, Fs = (n, e) => {
  if (!n) return n;
  const t = n._withMods || (n._withMods = {}), i = e.join(".");
  return t[i] || (t[i] = ((s, ...r) => {
    for (let o = 0; o < e.length; o++) {
      const a = Kg[e[o]];
      if (a && a(s, e)) return;
    }
    return n(s, ...r);
  }));
}, Zg = {
  esc: "escape",
  space: " ",
  up: "arrow-up",
  left: "arrow-left",
  right: "arrow-right",
  down: "arrow-down",
  delete: "backspace"
}, pd = (n, e) => {
  const t = n._withKeys || (n._withKeys = {}), i = e.join(".");
  return t[i] || (t[i] = ((s) => {
    if (!("key" in s))
      return;
    const r = Bi(s.key);
    if (e.some(
      (o) => o === r || Zg[o] === r
    ))
      return n(s);
  }));
}, Jg = /* @__PURE__ */ kt({ patchProp: Vg }, wg);
let ou;
function Qg() {
  return ou || (ou = rg(Jg));
}
const e_ = ((...n) => {
  const e = Qg().createApp(...n), { mount: t } = e;
  return e.mount = (i) => {
    const s = n_(i);
    if (!s) return;
    const r = e._component;
    !Ke(r) && !r.render && !r.template && (r.template = s.innerHTML), s.nodeType === 1 && (s.textContent = "");
    const o = t(s, !1, t_(s));
    return s instanceof Element && (s.removeAttribute("v-cloak"), s.setAttribute("data-v-app", "")), o;
  }, e;
});
function t_(n) {
  if (n instanceof SVGElement)
    return "svg";
  if (typeof MathMLElement == "function" && n instanceof MathMLElement)
    return "mathml";
}
function n_(n) {
  return bt(n) ? document.querySelector(n) : n;
}
/*!
 * vue-router v4.6.4
 * (c) 2025 Eduardo San Martin Morote
 * @license MIT
 */
const Os = typeof document < "u";
function md(n) {
  return typeof n == "object" || "displayName" in n || "props" in n || "__vccOpts" in n;
}
function i_(n) {
  return n.__esModule || n[Symbol.toStringTag] === "Module" || n.default && md(n.default);
}
const gt = Object.assign;
function Lo(n, e) {
  const t = {};
  for (const i in e) {
    const s = e[i];
    t[i] = In(s) ? s.map(n) : n(s);
  }
  return t;
}
const Rr = () => {
}, In = Array.isArray;
function lu(n, e) {
  const t = {};
  for (const i in n) t[i] = i in e ? e[i] : n[i];
  return t;
}
const gd = /#/g, s_ = /&/g, r_ = /\//g, a_ = /=/g, o_ = /\?/g, _d = /\+/g, l_ = /%5B/g, c_ = /%5D/g, vd = /%5E/g, u_ = /%60/g, xd = /%7B/g, f_ = /%7C/g, yd = /%7D/g, h_ = /%20/g;
function dc(n) {
  return n == null ? "" : encodeURI("" + n).replace(f_, "|").replace(l_, "[").replace(c_, "]");
}
function d_(n) {
  return dc(n).replace(xd, "{").replace(yd, "}").replace(vd, "^");
}
function Ul(n) {
  return dc(n).replace(_d, "%2B").replace(h_, "+").replace(gd, "%23").replace(s_, "%26").replace(u_, "`").replace(xd, "{").replace(yd, "}").replace(vd, "^");
}
function p_(n) {
  return Ul(n).replace(a_, "%3D");
}
function m_(n) {
  return dc(n).replace(gd, "%23").replace(o_, "%3F");
}
function g_(n) {
  return m_(n).replace(r_, "%2F");
}
function Fr(n) {
  if (n == null) return null;
  try {
    return decodeURIComponent("" + n);
  } catch {
  }
  return "" + n;
}
const __ = /\/$/, v_ = (n) => n.replace(__, "");
function Do(n, e, t = "/") {
  let i, s = {}, r = "", o = "";
  const a = e.indexOf("#");
  let l = e.indexOf("?");
  return l = a >= 0 && l > a ? -1 : l, l >= 0 && (i = e.slice(0, l), r = e.slice(l, a > 0 ? a : e.length), s = n(r.slice(1))), a >= 0 && (i = i || e.slice(0, a), o = e.slice(a, e.length)), i = b_(i ?? e, t), {
    fullPath: i + r + o,
    path: i,
    query: s,
    hash: Fr(o)
  };
}
function x_(n, e) {
  const t = e.query ? n(e.query) : "";
  return e.path + (t && "?") + t + (e.hash || "");
}
function y_(n, e, t) {
  const i = e.matched.length - 1, s = t.matched.length - 1;
  return i > -1 && i === s && Xs(e.matched[i], t.matched[s]) && Md(e.params, t.params) && n(e.query) === n(t.query) && e.hash === t.hash;
}
function Xs(n, e) {
  return (n.aliasOf || n) === (e.aliasOf || e);
}
function Md(n, e) {
  if (Object.keys(n).length !== Object.keys(e).length) return !1;
  for (var t in n) if (!M_(n[t], e[t])) return !1;
  return !0;
}
function M_(n, e) {
  return In(n) ? cu(n, e) : In(e) ? cu(e, n) : (n == null ? void 0 : n.valueOf()) === (e == null ? void 0 : e.valueOf());
}
function cu(n, e) {
  return In(e) ? n.length === e.length && n.every((t, i) => t === e[i]) : n.length === 1 && n[0] === e;
}
function b_(n, e) {
  if (n.startsWith("/")) return n;
  if (!n) return e;
  const t = e.split("/"), i = n.split("/"), s = i[i.length - 1];
  (s === ".." || s === ".") && i.push("");
  let r = t.length - 1, o, a;
  for (o = 0; o < i.length; o++)
    if (a = i[o], a !== ".")
      if (a === "..")
        r > 1 && r--;
      else break;
  return t.slice(0, r).join("/") + "/" + i.slice(o).join("/");
}
const bi = {
  path: "/",
  name: void 0,
  params: {},
  query: {},
  hash: "",
  fullPath: "/",
  matched: [],
  meta: {},
  redirectedFrom: void 0
};
let Ol = /* @__PURE__ */ (function(n) {
  return n.pop = "pop", n.push = "push", n;
})({}), uu = /* @__PURE__ */ (function(n) {
  return n.back = "back", n.forward = "forward", n.unknown = "", n;
})({});
const Io = "";
function S_(n) {
  if (!n) if (Os) {
    const e = document.querySelector("base");
    n = e && e.getAttribute("href") || "/", n = n.replace(/^\w+:\/\/[^\/]+/, "");
  } else n = "/";
  return n[0] !== "/" && n[0] !== "#" && (n = "/" + n), v_(n);
}
const E_ = /^[^#]+#/;
function T_(n, e) {
  return n.replace(E_, "#") + e;
}
function A_(n, e) {
  const t = document.documentElement.getBoundingClientRect(), i = n.getBoundingClientRect();
  return {
    behavior: e.behavior,
    left: i.left - t.left - (e.left || 0),
    top: i.top - t.top - (e.top || 0)
  };
}
const w_ = () => ({
  left: window.scrollX,
  top: window.scrollY
});
function R_(n) {
  let e;
  if ("el" in n) {
    const t = n.el, i = typeof t == "string" && t.startsWith("#"), s = typeof t == "string" ? i ? document.getElementById(t.slice(1)) : document.querySelector(t) : t;
    if (!s)
      return;
    e = A_(s, n);
  } else e = n;
  "scrollBehavior" in document.documentElement.style ? window.scrollTo(e) : window.scrollTo(e.left != null ? e.left : window.scrollX, e.top != null ? e.top : window.scrollY);
}
function fu(n, e) {
  return (history.state ? history.state.position - e : -1) + n;
}
const Nl = /* @__PURE__ */ new Map();
function C_(n, e) {
  Nl.set(n, e);
}
function P_(n) {
  const e = Nl.get(n);
  return Nl.delete(n), e;
}
function L_(n) {
  return typeof n == "string" || n && typeof n == "object";
}
function bd(n) {
  return typeof n == "string" || typeof n == "symbol";
}
let Mt = /* @__PURE__ */ (function(n) {
  return n[n.MATCHER_NOT_FOUND = 1] = "MATCHER_NOT_FOUND", n[n.NAVIGATION_GUARD_REDIRECT = 2] = "NAVIGATION_GUARD_REDIRECT", n[n.NAVIGATION_ABORTED = 4] = "NAVIGATION_ABORTED", n[n.NAVIGATION_CANCELLED = 8] = "NAVIGATION_CANCELLED", n[n.NAVIGATION_DUPLICATED = 16] = "NAVIGATION_DUPLICATED", n;
})({});
const Sd = Symbol("");
Mt.MATCHER_NOT_FOUND + "", Mt.NAVIGATION_GUARD_REDIRECT + "", Mt.NAVIGATION_ABORTED + "", Mt.NAVIGATION_CANCELLED + "", Mt.NAVIGATION_DUPLICATED + "";
function $s(n, e) {
  return gt(/* @__PURE__ */ new Error(), {
    type: n,
    [Sd]: !0
  }, e);
}
function Yn(n, e) {
  return n instanceof Error && Sd in n && (e == null || !!(n.type & e));
}
const D_ = [
  "params",
  "query",
  "hash"
];
function I_(n) {
  if (typeof n == "string") return n;
  if (n.path != null) return n.path;
  const e = {};
  for (const t of D_) t in n && (e[t] = n[t]);
  return JSON.stringify(e, null, 2);
}
function U_(n) {
  const e = {};
  if (n === "" || n === "?") return e;
  const t = (n[0] === "?" ? n.slice(1) : n).split("&");
  for (let i = 0; i < t.length; ++i) {
    const s = t[i].replace(_d, " "), r = s.indexOf("="), o = Fr(r < 0 ? s : s.slice(0, r)), a = r < 0 ? null : Fr(s.slice(r + 1));
    if (o in e) {
      let l = e[o];
      In(l) || (l = e[o] = [l]), l.push(a);
    } else e[o] = a;
  }
  return e;
}
function hu(n) {
  let e = "";
  for (let t in n) {
    const i = n[t];
    if (t = p_(t), i == null) {
      i !== void 0 && (e += (e.length ? "&" : "") + t);
      continue;
    }
    (In(i) ? i.map((s) => s && Ul(s)) : [i && Ul(i)]).forEach((s) => {
      s !== void 0 && (e += (e.length ? "&" : "") + t, s != null && (e += "=" + s));
    });
  }
  return e;
}
function O_(n) {
  const e = {};
  for (const t in n) {
    const i = n[t];
    i !== void 0 && (e[t] = In(i) ? i.map((s) => s == null ? null : "" + s) : i == null ? i : "" + i);
  }
  return e;
}
const N_ = Symbol(""), du = Symbol(""), oo = Symbol(""), pc = Symbol(""), Fl = Symbol("");
function cr() {
  let n = [];
  function e(i) {
    return n.push(i), () => {
      const s = n.indexOf(i);
      s > -1 && n.splice(s, 1);
    };
  }
  function t() {
    n = [];
  }
  return {
    add: e,
    list: () => n.slice(),
    reset: t
  };
}
function Ci(n, e, t, i, s, r = (o) => o()) {
  const o = i && (i.enterCallbacks[s] = i.enterCallbacks[s] || []);
  return () => new Promise((a, l) => {
    const c = (h) => {
      h === !1 ? l($s(Mt.NAVIGATION_ABORTED, {
        from: t,
        to: e
      })) : h instanceof Error ? l(h) : L_(h) ? l($s(Mt.NAVIGATION_GUARD_REDIRECT, {
        from: e,
        to: h
      })) : (o && i.enterCallbacks[s] === o && typeof h == "function" && o.push(h), a());
    }, u = r(() => n.call(i && i.instances[s], e, t, c));
    let f = Promise.resolve(u);
    n.length < 3 && (f = f.then(c)), f.catch((h) => l(h));
  });
}
function Uo(n, e, t, i, s = (r) => r()) {
  const r = [];
  for (const o of n)
    for (const a in o.components) {
      let l = o.components[a];
      if (!(e !== "beforeRouteEnter" && !o.instances[a]))
        if (md(l)) {
          const c = (l.__vccOpts || l)[e];
          c && r.push(Ci(c, t, i, o, a, s));
        } else {
          let c = l();
          r.push(() => c.then((u) => {
            if (!u) throw new Error(`Couldn't resolve component "${a}" at "${o.path}"`);
            const f = i_(u) ? u.default : u;
            o.mods[a] = u, o.components[a] = f;
            const h = (f.__vccOpts || f)[e];
            return h && Ci(h, t, i, o, a, s)();
          }));
        }
    }
  return r;
}
function F_(n, e) {
  const t = [], i = [], s = [], r = Math.max(e.matched.length, n.matched.length);
  for (let o = 0; o < r; o++) {
    const a = e.matched[o];
    a && (n.matched.find((c) => Xs(c, a)) ? i.push(a) : t.push(a));
    const l = n.matched[o];
    l && (e.matched.find((c) => Xs(c, l)) || s.push(l));
  }
  return [
    t,
    i,
    s
  ];
}
/*!
 * vue-router v4.6.4
 * (c) 2025 Eduardo San Martin Morote
 * @license MIT
 */
function k_(n = "") {
  let e = [], t = [[Io, {}]], i = 0;
  n = S_(n);
  function s(a, l = {}) {
    i++, i !== t.length && t.splice(i), t.push([a, l]);
  }
  function r(a, l, { direction: c, delta: u }) {
    const f = {
      direction: c,
      delta: u,
      type: Ol.pop
    };
    for (const h of e) h(a, l, f);
  }
  const o = {
    location: Io,
    state: {},
    base: n,
    createHref: T_.bind(null, n),
    replace(a, l) {
      t.splice(i--, 1), s(a, l);
    },
    push(a, l) {
      s(a, l);
    },
    listen(a) {
      return e.push(a), () => {
        const l = e.indexOf(a);
        l > -1 && e.splice(l, 1);
      };
    },
    destroy() {
      e = [], t = [[Io, {}]], i = 0;
    },
    go(a, l = !0) {
      const c = this.location, u = a < 0 ? uu.back : uu.forward;
      i = Math.max(0, Math.min(i + a, t.length - 1)), l && r(this.location, c, {
        direction: u,
        delta: a
      });
    }
  };
  return Object.defineProperty(o, "location", {
    enumerable: !0,
    get: () => t[i][0]
  }), Object.defineProperty(o, "state", {
    enumerable: !0,
    get: () => t[i][1]
  }), o;
}
let es = /* @__PURE__ */ (function(n) {
  return n[n.Static = 0] = "Static", n[n.Param = 1] = "Param", n[n.Group = 2] = "Group", n;
})({});
var Lt = /* @__PURE__ */ (function(n) {
  return n[n.Static = 0] = "Static", n[n.Param = 1] = "Param", n[n.ParamRegExp = 2] = "ParamRegExp", n[n.ParamRegExpEnd = 3] = "ParamRegExpEnd", n[n.EscapeNext = 4] = "EscapeNext", n;
})(Lt || {});
const B_ = {
  type: es.Static,
  value: ""
}, z_ = /[a-zA-Z0-9_]/;
function H_(n) {
  if (!n) return [[]];
  if (n === "/") return [[B_]];
  if (!n.startsWith("/")) throw new Error(`Invalid path "${n}"`);
  function e(m) {
    throw new Error(`ERR (${t})/"${c}": ${m}`);
  }
  let t = Lt.Static, i = t;
  const s = [];
  let r;
  function o() {
    r && s.push(r), r = [];
  }
  let a = 0, l, c = "", u = "";
  function f() {
    c && (t === Lt.Static ? r.push({
      type: es.Static,
      value: c
    }) : t === Lt.Param || t === Lt.ParamRegExp || t === Lt.ParamRegExpEnd ? (r.length > 1 && (l === "*" || l === "+") && e(`A repeatable param (${c}) must be alone in its segment. eg: '/:ids+.`), r.push({
      type: es.Param,
      value: c,
      regexp: u,
      repeatable: l === "*" || l === "+",
      optional: l === "*" || l === "?"
    })) : e("Invalid state to consume buffer"), c = "");
  }
  function h() {
    c += l;
  }
  for (; a < n.length; ) {
    if (l = n[a++], l === "\\" && t !== Lt.ParamRegExp) {
      i = t, t = Lt.EscapeNext;
      continue;
    }
    switch (t) {
      case Lt.Static:
        l === "/" ? (c && f(), o()) : l === ":" ? (f(), t = Lt.Param) : h();
        break;
      case Lt.EscapeNext:
        h(), t = i;
        break;
      case Lt.Param:
        l === "(" ? t = Lt.ParamRegExp : z_.test(l) ? h() : (f(), t = Lt.Static, l !== "*" && l !== "?" && l !== "+" && a--);
        break;
      case Lt.ParamRegExp:
        l === ")" ? u[u.length - 1] == "\\" ? u = u.slice(0, -1) + l : t = Lt.ParamRegExpEnd : u += l;
        break;
      case Lt.ParamRegExpEnd:
        f(), t = Lt.Static, l !== "*" && l !== "?" && l !== "+" && a--, u = "";
        break;
      default:
        e("Unknown state");
        break;
    }
  }
  return t === Lt.ParamRegExp && e(`Unfinished custom RegExp for param "${c}"`), f(), o(), s;
}
const pu = "[^/]+?", G_ = {
  sensitive: !1,
  strict: !1,
  start: !0,
  end: !0
};
var Qt = /* @__PURE__ */ (function(n) {
  return n[n._multiplier = 10] = "_multiplier", n[n.Root = 90] = "Root", n[n.Segment = 40] = "Segment", n[n.SubSegment = 30] = "SubSegment", n[n.Static = 40] = "Static", n[n.Dynamic = 20] = "Dynamic", n[n.BonusCustomRegExp = 10] = "BonusCustomRegExp", n[n.BonusWildcard = -50] = "BonusWildcard", n[n.BonusRepeatable = -20] = "BonusRepeatable", n[n.BonusOptional = -8] = "BonusOptional", n[n.BonusStrict = 0.7000000000000001] = "BonusStrict", n[n.BonusCaseSensitive = 0.25] = "BonusCaseSensitive", n;
})(Qt || {});
const V_ = /[.+*?^${}()[\]/\\]/g;
function W_(n, e) {
  const t = gt({}, G_, e), i = [];
  let s = t.start ? "^" : "";
  const r = [];
  for (const c of n) {
    const u = c.length ? [] : [Qt.Root];
    t.strict && !c.length && (s += "/");
    for (let f = 0; f < c.length; f++) {
      const h = c[f];
      let m = Qt.Segment + (t.sensitive ? Qt.BonusCaseSensitive : 0);
      if (h.type === es.Static)
        f || (s += "/"), s += h.value.replace(V_, "\\$&"), m += Qt.Static;
      else if (h.type === es.Param) {
        const { value: x, repeatable: _, optional: d, regexp: p } = h;
        r.push({
          name: x,
          repeatable: _,
          optional: d
        });
        const y = p || pu;
        if (y !== pu) {
          m += Qt.BonusCustomRegExp;
          try {
            `${y}`;
          } catch (T) {
            throw new Error(`Invalid custom RegExp for param "${x}" (${y}): ` + T.message);
          }
        }
        let g = _ ? `((?:${y})(?:/(?:${y}))*)` : `(${y})`;
        f || (g = d && c.length < 2 ? `(?:/${g})` : "/" + g), d && (g += "?"), s += g, m += Qt.Dynamic, d && (m += Qt.BonusOptional), _ && (m += Qt.BonusRepeatable), y === ".*" && (m += Qt.BonusWildcard);
      }
      u.push(m);
    }
    i.push(u);
  }
  if (t.strict && t.end) {
    const c = i.length - 1;
    i[c][i[c].length - 1] += Qt.BonusStrict;
  }
  t.strict || (s += "/?"), t.end ? s += "$" : t.strict && !s.endsWith("/") && (s += "(?:/|$)");
  const o = new RegExp(s, t.sensitive ? "" : "i");
  function a(c) {
    const u = c.match(o), f = {};
    if (!u) return null;
    for (let h = 1; h < u.length; h++) {
      const m = u[h] || "", x = r[h - 1];
      f[x.name] = m && x.repeatable ? m.split("/") : m;
    }
    return f;
  }
  function l(c) {
    let u = "", f = !1;
    for (const h of n) {
      (!f || !u.endsWith("/")) && (u += "/"), f = !1;
      for (const m of h) if (m.type === es.Static) u += m.value;
      else if (m.type === es.Param) {
        const { value: x, repeatable: _, optional: d } = m, p = x in c ? c[x] : "";
        if (In(p) && !_) throw new Error(`Provided param "${x}" is an array but it is not repeatable (* or + modifiers)`);
        const y = In(p) ? p.join("/") : p;
        if (!y) if (d)
          h.length < 2 && (u.endsWith("/") ? u = u.slice(0, -1) : f = !0);
        else throw new Error(`Missing required param "${x}"`);
        u += y;
      }
    }
    return u || "/";
  }
  return {
    re: o,
    score: i,
    keys: r,
    parse: a,
    stringify: l
  };
}
function j_(n, e) {
  let t = 0;
  for (; t < n.length && t < e.length; ) {
    const i = e[t] - n[t];
    if (i) return i;
    t++;
  }
  return n.length < e.length ? n.length === 1 && n[0] === Qt.Static + Qt.Segment ? -1 : 1 : n.length > e.length ? e.length === 1 && e[0] === Qt.Static + Qt.Segment ? 1 : -1 : 0;
}
function Ed(n, e) {
  let t = 0;
  const i = n.score, s = e.score;
  for (; t < i.length && t < s.length; ) {
    const r = j_(i[t], s[t]);
    if (r) return r;
    t++;
  }
  if (Math.abs(s.length - i.length) === 1) {
    if (mu(i)) return 1;
    if (mu(s)) return -1;
  }
  return s.length - i.length;
}
function mu(n) {
  const e = n[n.length - 1];
  return n.length > 0 && e[e.length - 1] < 0;
}
const X_ = {
  strict: !1,
  end: !0,
  sensitive: !1
};
function $_(n, e, t) {
  const i = W_(H_(n.path), t), s = gt(i, {
    record: n,
    parent: e,
    children: [],
    alias: []
  });
  return e && !s.record.aliasOf == !e.record.aliasOf && e.children.push(s), s;
}
function q_(n, e) {
  const t = [], i = /* @__PURE__ */ new Map();
  e = lu(X_, e);
  function s(f) {
    return i.get(f);
  }
  function r(f, h, m) {
    const x = !m, _ = _u(f);
    _.aliasOf = m && m.record;
    const d = lu(e, f), p = [_];
    if ("alias" in f) {
      const T = typeof f.alias == "string" ? [f.alias] : f.alias;
      for (const P of T) p.push(_u(gt({}, _, {
        components: m ? m.record.components : _.components,
        path: P,
        aliasOf: m ? m.record : _
      })));
    }
    let y, g;
    for (const T of p) {
      const { path: P } = T;
      if (h && P[0] !== "/") {
        const D = h.record.path, A = D[D.length - 1] === "/" ? "" : "/";
        T.path = h.record.path + (P && A + P);
      }
      if (y = $_(T, h, d), m ? m.alias.push(y) : (g = g || y, g !== y && g.alias.push(y), x && f.name && !vu(y) && o(f.name)), Td(y) && l(y), _.children) {
        const D = _.children;
        for (let A = 0; A < D.length; A++) r(D[A], y, m && m.children[A]);
      }
      m = m || y;
    }
    return g ? () => {
      o(g);
    } : Rr;
  }
  function o(f) {
    if (bd(f)) {
      const h = i.get(f);
      h && (i.delete(f), t.splice(t.indexOf(h), 1), h.children.forEach(o), h.alias.forEach(o));
    } else {
      const h = t.indexOf(f);
      h > -1 && (t.splice(h, 1), f.record.name && i.delete(f.record.name), f.children.forEach(o), f.alias.forEach(o));
    }
  }
  function a() {
    return t;
  }
  function l(f) {
    const h = Z_(f, t);
    t.splice(h, 0, f), f.record.name && !vu(f) && i.set(f.record.name, f);
  }
  function c(f, h) {
    let m, x = {}, _, d;
    if ("name" in f && f.name) {
      if (m = i.get(f.name), !m) throw $s(Mt.MATCHER_NOT_FOUND, { location: f });
      d = m.record.name, x = gt(gu(h.params, m.keys.filter((g) => !g.optional).concat(m.parent ? m.parent.keys.filter((g) => g.optional) : []).map((g) => g.name)), f.params && gu(f.params, m.keys.map((g) => g.name))), _ = m.stringify(x);
    } else if (f.path != null)
      _ = f.path, m = t.find((g) => g.re.test(_)), m && (x = m.parse(_), d = m.record.name);
    else {
      if (m = h.name ? i.get(h.name) : t.find((g) => g.re.test(h.path)), !m) throw $s(Mt.MATCHER_NOT_FOUND, {
        location: f,
        currentLocation: h
      });
      d = m.record.name, x = gt({}, h.params, f.params), _ = m.stringify(x);
    }
    const p = [];
    let y = m;
    for (; y; )
      p.unshift(y.record), y = y.parent;
    return {
      name: d,
      path: _,
      params: x,
      matched: p,
      meta: K_(p)
    };
  }
  n.forEach((f) => r(f));
  function u() {
    t.length = 0, i.clear();
  }
  return {
    addRoute: r,
    resolve: c,
    removeRoute: o,
    clearRoutes: u,
    getRoutes: a,
    getRecordMatcher: s
  };
}
function gu(n, e) {
  const t = {};
  for (const i of e) i in n && (t[i] = n[i]);
  return t;
}
function _u(n) {
  const e = {
    path: n.path,
    redirect: n.redirect,
    name: n.name,
    meta: n.meta || {},
    aliasOf: n.aliasOf,
    beforeEnter: n.beforeEnter,
    props: Y_(n),
    children: n.children || [],
    instances: {},
    leaveGuards: /* @__PURE__ */ new Set(),
    updateGuards: /* @__PURE__ */ new Set(),
    enterCallbacks: {},
    components: "components" in n ? n.components || null : n.component && { default: n.component }
  };
  return Object.defineProperty(e, "mods", { value: {} }), e;
}
function Y_(n) {
  const e = {}, t = n.props || !1;
  if ("component" in n) e.default = t;
  else for (const i in n.components) e[i] = typeof t == "object" ? t[i] : t;
  return e;
}
function vu(n) {
  for (; n; ) {
    if (n.record.aliasOf) return !0;
    n = n.parent;
  }
  return !1;
}
function K_(n) {
  return n.reduce((e, t) => gt(e, t.meta), {});
}
function Z_(n, e) {
  let t = 0, i = e.length;
  for (; t !== i; ) {
    const r = t + i >> 1;
    Ed(n, e[r]) < 0 ? i = r : t = r + 1;
  }
  const s = J_(n);
  return s && (i = e.lastIndexOf(s, i - 1)), i;
}
function J_(n) {
  let e = n;
  for (; e = e.parent; ) if (Td(e) && Ed(n, e) === 0) return e;
}
function Td({ record: n }) {
  return !!(n.name || n.components && Object.keys(n.components).length || n.redirect);
}
function xu(n) {
  const e = Pn(oo), t = Pn(pc), i = ze(() => {
    const l = ui(n.to);
    return e.resolve(l);
  }), s = ze(() => {
    const { matched: l } = i.value, { length: c } = l, u = l[c - 1], f = t.matched;
    if (!u || !f.length) return -1;
    const h = f.findIndex(Xs.bind(null, u));
    if (h > -1) return h;
    const m = yu(l[c - 2]);
    return c > 1 && yu(u) === m && f[f.length - 1].path !== m ? f.findIndex(Xs.bind(null, l[c - 2])) : h;
  }), r = ze(() => s.value > -1 && iv(t.params, i.value.params)), o = ze(() => s.value > -1 && s.value === t.matched.length - 1 && Md(t.params, i.value.params));
  function a(l = {}) {
    if (nv(l)) {
      const c = e[ui(n.replace) ? "replace" : "push"](ui(n.to)).catch(Rr);
      return n.viewTransition && typeof document < "u" && "startViewTransition" in document && document.startViewTransition(() => c), c;
    }
    return Promise.resolve();
  }
  return {
    route: i,
    href: ze(() => i.value.href),
    isActive: r,
    isExactActive: o,
    navigate: a
  };
}
function Q_(n) {
  return n.length === 1 ? n[0] : n;
}
const ev = /* @__PURE__ */ jn({
  name: "RouterLink",
  compatConfig: { MODE: 3 },
  props: {
    to: {
      type: [String, Object],
      required: !0
    },
    replace: Boolean,
    activeClass: String,
    exactActiveClass: String,
    custom: Boolean,
    ariaCurrentValue: {
      type: String,
      default: "page"
    },
    viewTransition: Boolean
  },
  useLink: xu,
  setup(n, { slots: e }) {
    const t = /* @__PURE__ */ tr(xu(n)), { options: i } = Pn(oo), s = ze(() => ({
      [Mu(n.activeClass, i.linkActiveClass, "router-link-active")]: t.isActive,
      [Mu(n.exactActiveClass, i.linkExactActiveClass, "router-link-exact-active")]: t.isExactActive
    }));
    return () => {
      const r = e.default && Q_(e.default(t));
      return n.custom ? r : cd("a", {
        "aria-current": t.isExactActive ? n.ariaCurrentValue : null,
        href: t.href,
        onClick: t.navigate,
        class: s.value
      }, r);
    };
  }
}), tv = ev;
function nv(n) {
  if (!(n.metaKey || n.altKey || n.ctrlKey || n.shiftKey) && !n.defaultPrevented && !(n.button !== void 0 && n.button !== 0)) {
    if (n.currentTarget && n.currentTarget.getAttribute) {
      const e = n.currentTarget.getAttribute("target");
      if (/\b_blank\b/i.test(e)) return;
    }
    return n.preventDefault && n.preventDefault(), !0;
  }
}
function iv(n, e) {
  for (const t in e) {
    const i = e[t], s = n[t];
    if (typeof i == "string") {
      if (i !== s) return !1;
    } else if (!In(s) || s.length !== i.length || i.some((r, o) => r.valueOf() !== s[o].valueOf())) return !1;
  }
  return !0;
}
function yu(n) {
  return n ? n.aliasOf ? n.aliasOf.path : n.path : "";
}
const Mu = (n, e, t) => n ?? e ?? t, sv = /* @__PURE__ */ jn({
  name: "RouterView",
  inheritAttrs: !1,
  props: {
    name: {
      type: String,
      default: "default"
    },
    route: Object
  },
  compatConfig: { MODE: 3 },
  setup(n, { attrs: e, slots: t }) {
    const i = Pn(Fl), s = ze(() => n.route || i.value), r = Pn(du, 0), o = ze(() => {
      let c = ui(r);
      const { matched: u } = s.value;
      let f;
      for (; (f = u[c]) && !f.components; ) c++;
      return c;
    }), a = ze(() => s.value.matched[o.value]);
    wa(du, ze(() => o.value + 1)), wa(N_, a), wa(Fl, s);
    const l = /* @__PURE__ */ ke();
    return fi(() => [
      l.value,
      a.value,
      n.name
    ], ([c, u, f], [h, m, x]) => {
      u && (u.instances[f] = c, m && m !== u && c && c === h && (u.leaveGuards.size || (u.leaveGuards = m.leaveGuards), u.updateGuards.size || (u.updateGuards = m.updateGuards))), c && u && (!m || !Xs(u, m) || !h) && (u.enterCallbacks[f] || []).forEach((_) => _(c));
    }, { flush: "post" }), () => {
      const c = s.value, u = n.name, f = a.value, h = f && f.components[u];
      if (!h) return bu(t.default, {
        Component: h,
        route: c
      });
      const m = f.props[u], x = m ? m === !0 ? c.params : typeof m == "function" ? m(c) : m : null, d = cd(h, gt({}, x, e, {
        onVnodeUnmounted: (p) => {
          p.component.isUnmounted && (f.instances[u] = null);
        },
        ref: l
      }));
      return bu(t.default, {
        Component: d,
        route: c
      }) || d;
    };
  }
});
function bu(n, e) {
  if (!n) return null;
  const t = n(e);
  return t.length === 1 ? t[0] : t;
}
const rv = sv;
function av(n) {
  const e = q_(n.routes, n), t = n.parseQuery || U_, i = n.stringifyQuery || hu, s = n.history, r = cr(), o = cr(), a = cr(), l = /* @__PURE__ */ um(bi);
  let c = bi;
  Os && n.scrollBehavior && "scrollRestoration" in history && (history.scrollRestoration = "manual");
  const u = Lo.bind(null, (z) => "" + z), f = Lo.bind(null, g_), h = Lo.bind(null, Fr);
  function m(z, ae) {
    let le, Re;
    return bd(z) ? (le = e.getRecordMatcher(z), Re = ae) : Re = z, e.addRoute(Re, le);
  }
  function x(z) {
    const ae = e.getRecordMatcher(z);
    ae && e.removeRoute(ae);
  }
  function _() {
    return e.getRoutes().map((z) => z.record);
  }
  function d(z) {
    return !!e.getRecordMatcher(z);
  }
  function p(z, ae) {
    if (ae = gt({}, ae || l.value), typeof z == "string") {
      const O = Do(t, z, ae.path), q = e.resolve({ path: O.path }, ae), Y = s.createHref(O.fullPath);
      return gt(O, q, {
        params: h(q.params),
        hash: Fr(O.hash),
        redirectedFrom: void 0,
        href: Y
      });
    }
    let le;
    if (z.path != null)
      le = gt({}, z, { path: Do(t, z.path, ae.path).path });
    else {
      const O = gt({}, z.params);
      for (const q in O) O[q] == null && delete O[q];
      le = gt({}, z, { params: f(O) }), ae.params = f(ae.params);
    }
    const Re = e.resolve(le, ae), Pe = z.hash || "";
    Re.params = u(h(Re.params));
    const v = x_(i, gt({}, z, {
      hash: d_(Pe),
      path: Re.path
    })), I = s.createHref(v);
    return gt({
      fullPath: v,
      hash: Pe,
      query: i === hu ? O_(z.query) : z.query || {}
    }, Re, {
      redirectedFrom: void 0,
      href: I
    });
  }
  function y(z) {
    return typeof z == "string" ? Do(t, z, l.value.path) : gt({}, z);
  }
  function g(z, ae) {
    if (c !== z) return $s(Mt.NAVIGATION_CANCELLED, {
      from: ae,
      to: z
    });
  }
  function T(z) {
    return A(z);
  }
  function P(z) {
    return T(gt(y(z), { replace: !0 }));
  }
  function D(z, ae) {
    const le = z.matched[z.matched.length - 1];
    if (le && le.redirect) {
      const { redirect: Re } = le;
      let Pe = typeof Re == "function" ? Re(z, ae) : Re;
      return typeof Pe == "string" && (Pe = Pe.includes("?") || Pe.includes("#") ? Pe = y(Pe) : { path: Pe }, Pe.params = {}), gt({
        query: z.query,
        hash: z.hash,
        params: Pe.path != null ? {} : z.params
      }, Pe);
    }
  }
  function A(z, ae) {
    const le = c = p(z), Re = l.value, Pe = z.state, v = z.force, I = z.replace === !0, O = D(le, Re);
    if (O) return A(gt(y(O), {
      state: typeof O == "object" ? gt({}, Pe, O.state) : Pe,
      force: v,
      replace: I
    }), ae || le);
    const q = le;
    q.redirectedFrom = ae;
    let Y;
    return !v && y_(i, Re, le) && (Y = $s(Mt.NAVIGATION_DUPLICATED, {
      to: q,
      from: Re
    }), $(Re, Re, !0, !1)), (Y ? Promise.resolve(Y) : w(q, Re)).catch((ie) => Yn(ie) ? Yn(ie, Mt.NAVIGATION_GUARD_REDIRECT) ? ie : be(ie) : Z(ie, q, Re)).then((ie) => {
      if (ie) {
        if (Yn(ie, Mt.NAVIGATION_GUARD_REDIRECT))
          return A(gt({ replace: I }, y(ie.to), {
            state: typeof ie.to == "object" ? gt({}, Pe, ie.to.state) : Pe,
            force: v
          }), ae || q);
      } else ie = K(q, Re, !0, I, Pe);
      return j(q, Re, ie), ie;
    });
  }
  function G(z, ae) {
    const le = g(z, ae);
    return le ? Promise.reject(le) : Promise.resolve();
  }
  function S(z) {
    const ae = _e.values().next().value;
    return ae && typeof ae.runWithContext == "function" ? ae.runWithContext(z) : z();
  }
  function w(z, ae) {
    let le;
    const [Re, Pe, v] = F_(z, ae);
    le = Uo(Re.reverse(), "beforeRouteLeave", z, ae);
    for (const O of Re) O.leaveGuards.forEach((q) => {
      le.push(Ci(q, z, ae));
    });
    const I = G.bind(null, z, ae);
    return le.push(I), Ue(le).then(() => {
      le = [];
      for (const O of r.list()) le.push(Ci(O, z, ae));
      return le.push(I), Ue(le);
    }).then(() => {
      le = Uo(Pe, "beforeRouteUpdate", z, ae);
      for (const O of Pe) O.updateGuards.forEach((q) => {
        le.push(Ci(q, z, ae));
      });
      return le.push(I), Ue(le);
    }).then(() => {
      le = [];
      for (const O of v) if (O.beforeEnter) if (In(O.beforeEnter)) for (const q of O.beforeEnter) le.push(Ci(q, z, ae));
      else le.push(Ci(O.beforeEnter, z, ae));
      return le.push(I), Ue(le);
    }).then(() => (z.matched.forEach((O) => O.enterCallbacks = {}), le = Uo(v, "beforeRouteEnter", z, ae, S), le.push(I), Ue(le))).then(() => {
      le = [];
      for (const O of o.list()) le.push(Ci(O, z, ae));
      return le.push(I), Ue(le);
    }).catch((O) => Yn(O, Mt.NAVIGATION_CANCELLED) ? O : Promise.reject(O));
  }
  function j(z, ae, le) {
    a.list().forEach((Re) => S(() => Re(z, ae, le)));
  }
  function K(z, ae, le, Re, Pe) {
    const v = g(z, ae);
    if (v) return v;
    const I = ae === bi, O = Os ? history.state : {};
    le && (Re || I ? s.replace(z.fullPath, gt({ scroll: I && O && O.scroll }, Pe)) : s.push(z.fullPath, Pe)), l.value = z, $(z, ae, le, I), be();
  }
  let F;
  function V() {
    F || (F = s.listen((z, ae, le) => {
      if (!we.listening) return;
      const Re = p(z), Pe = D(Re, we.currentRoute.value);
      if (Pe) {
        A(gt(Pe, {
          replace: !0,
          force: !0
        }), Re).catch(Rr);
        return;
      }
      c = Re;
      const v = l.value;
      Os && C_(fu(v.fullPath, le.delta), w_()), w(Re, v).catch((I) => Yn(I, Mt.NAVIGATION_ABORTED | Mt.NAVIGATION_CANCELLED) ? I : Yn(I, Mt.NAVIGATION_GUARD_REDIRECT) ? (A(gt(y(I.to), { force: !0 }), Re).then((O) => {
        Yn(O, Mt.NAVIGATION_ABORTED | Mt.NAVIGATION_DUPLICATED) && !le.delta && le.type === Ol.pop && s.go(-1, !1);
      }).catch(Rr), Promise.reject()) : (le.delta && s.go(-le.delta, !1), Z(I, Re, v))).then((I) => {
        I = I || K(Re, v, !1), I && (le.delta && !Yn(I, Mt.NAVIGATION_CANCELLED) ? s.go(-le.delta, !1) : le.type === Ol.pop && Yn(I, Mt.NAVIGATION_ABORTED | Mt.NAVIGATION_DUPLICATED) && s.go(-1, !1)), j(Re, v, I);
      }).catch(Rr);
    }));
  }
  let X = cr(), oe = cr(), W;
  function Z(z, ae, le) {
    be(z);
    const Re = oe.list();
    return Re.length ? Re.forEach((Pe) => Pe(z, ae, le)) : console.error(z), Promise.reject(z);
  }
  function me() {
    return W && l.value !== bi ? Promise.resolve() : new Promise((z, ae) => {
      X.add([z, ae]);
    });
  }
  function be(z) {
    return W || (W = !z, V(), X.list().forEach(([ae, le]) => z ? le(z) : ae()), X.reset()), z;
  }
  function $(z, ae, le, Re) {
    const { scrollBehavior: Pe } = n;
    if (!Os || !Pe) return Promise.resolve();
    const v = !le && P_(fu(z.fullPath, 0)) || (Re || !le) && history.state && history.state.scroll || null;
    return Ph().then(() => Pe(z, ae, v)).then((I) => I && R_(I)).catch((I) => Z(I, z, ae));
  }
  const N = (z) => s.go(z);
  let te;
  const _e = /* @__PURE__ */ new Set(), we = {
    currentRoute: l,
    listening: !0,
    addRoute: m,
    removeRoute: x,
    clearRoutes: e.clearRoutes,
    hasRoute: d,
    getRoutes: _,
    resolve: p,
    options: n,
    push: T,
    replace: P,
    go: N,
    back: () => N(-1),
    forward: () => N(1),
    beforeEach: r.add,
    beforeResolve: o.add,
    afterEach: a.add,
    onError: oe.add,
    isReady: me,
    install(z) {
      z.component("RouterLink", tv), z.component("RouterView", rv), z.config.globalProperties.$router = we, Object.defineProperty(z.config.globalProperties, "$route", {
        enumerable: !0,
        get: () => ui(l)
      }), Os && !te && l.value === bi && (te = !0, T(s.location).catch((Re) => {
      }));
      const ae = {};
      for (const Re in bi) Object.defineProperty(ae, Re, {
        get: () => l.value[Re],
        enumerable: !0
      });
      z.provide(oo, we), z.provide(pc, /* @__PURE__ */ Ah(ae)), z.provide(Fl, l);
      const le = z.unmount;
      _e.add(z), z.unmount = function() {
        _e.delete(z), _e.size < 1 && (c = bi, F && F(), F = null, l.value = bi, te = !1, W = !1), le();
      };
    }
  };
  function Ue(z) {
    return z.reduce((ae, le) => ae.then(() => S(le)), Promise.resolve());
  }
  return we;
}
function ov() {
  return Pn(oo);
}
function lv(n) {
  return Pn(pc);
}
const yi = (n, e) => {
  const t = n.__vccOpts || n;
  for (const [i, s] of e)
    t[i] = s;
  return t;
}, cv = {}, uv = { class: "bj-portal-shell" }, fv = { class: "bj-portal-main" };
function hv(n, e) {
  const t = Gr("router-view");
  return ne(), re("div", uv, [
    b("main", fv, [
      ut(t)
    ])
  ]);
}
const dv = /* @__PURE__ */ yi(cv, [["render", hv], ["__scopeId", "data-v-4f2d9857"]]), Ad = "/api/bj";
function pv() {
  const n = { "Content-Type": "application/json" };
  try {
    const e = localStorage.getItem("qqbot-http-token");
    e && (n["X-Local-Token"] = e);
  } catch {
  }
  return n;
}
async function Ne(n, e = {}) {
  const t = await fetch(Ad + n, {
    credentials: "include",
    headers: { ...pv(), ...e.headers },
    ...e
  }), i = await t.json().catch(() => null);
  if (!t.ok || i == null || typeof i != "object")
    throw new Error((i == null ? void 0 : i.error) || "请求失败");
  return i;
}
const cn = {
  getPosts: (n = {}) => {
    const e = new URLSearchParams();
    return Object.entries(n).forEach(([t, i]) => {
      i !== void 0 && i !== "" && e.set(t, String(i));
    }), Ne("/posts?" + e.toString());
  },
  getPost: (n) => Ne("/posts/" + encodeURIComponent(n)),
  getTags: () => Ne("/posts/tags"),
  getBuilds: (n = {}) => {
    const e = new URLSearchParams();
    return Object.entries(n).forEach(([t, i]) => {
      i !== void 0 && i !== "" && e.set(t, String(i));
    }), Ne("/builds?" + e.toString());
  },
  getBuildCategories: () => Ne("/builds/categories"),
  likeBuild: (n) => Ne(`/builds/${n}/like`, { method: "POST" }),
  unlikeBuild: (n) => Ne(`/builds/${n}/like`, { method: "DELETE" }),
  myBuildLikes: () => Ne("/builds/me/likes"),
  // 玩家自助上传 / 管理自己的建筑（UUID 身份）
  getMyBuilds: (n) => Ne(`/builds/mine?me=${encodeURIComponent(n)}`),
  createMyBuild: (n, e) => Ne("/builds", { method: "POST", body: JSON.stringify({ me: n, ...e }) }),
  updateMyBuild: (n, e, t) => Ne(`/builds/${n}`, { method: "PUT", body: JSON.stringify({ me: e, ...t }) }),
  deleteMyBuild: (n, e) => Ne(`/builds/${n}?me=${encodeURIComponent(e)}`, { method: "DELETE" }),
  // 玩家随笔（UUID 身份，与建筑展馆同一套自助模式）
  getEssays: (n = {}) => {
    const e = new URLSearchParams();
    return Object.entries(n).forEach(([t, i]) => {
      i != null && e.set(t, String(i));
    }), Ne("/essays?" + e.toString());
  },
  getMyEssays: (n) => Ne(`/essays/mine?me=${encodeURIComponent(n)}`),
  createMyEssay: (n, e) => Ne("/essays", { method: "POST", body: JSON.stringify({ me: n, ...e }) }),
  updateMyEssay: (n, e, t) => Ne(`/essays/${n}`, { method: "PUT", body: JSON.stringify({ me: e, ...t }) }),
  deleteMyEssay: (n, e) => Ne(`/essays/${n}?me=${encodeURIComponent(e)}`, { method: "DELETE" }),
  // 随笔后台管理（仅管理员）
  adminEssays: (n = {}) => {
    const e = new URLSearchParams();
    return Object.entries(n).forEach(([t, i]) => {
      i != null && i !== "" && e.set(t, String(i));
    }), Ne("/admin/essays?" + e.toString());
  },
  getAdminEssay: (n) => Ne("/admin/essays/" + n),
  getAdminEssayStats: () => Ne("/admin/essays/stats"),
  createAdminEssay: (n) => Ne("/admin/essays", { method: "POST", body: JSON.stringify(n) }),
  updateAdminEssay: (n, e) => Ne(`/admin/essays/${n}`, { method: "PUT", body: JSON.stringify(e) }),
  deleteAdminEssay: (n) => Ne(`/admin/essays/${n}`, { method: "DELETE" }),
  // 服务器更新日志
  getChangelogs: (n = {}) => {
    const e = new URLSearchParams();
    return Object.entries(n).forEach(([t, i]) => {
      i != null && e.set(t, String(i));
    }), Ne("/changelogs?" + e.toString());
  },
  adminChangelogs: () => Ne("/admin/changelogs"),
  createChangelog: (n) => Ne("/admin/changelogs", { method: "POST", body: JSON.stringify(n) }),
  updateChangelog: (n, e) => Ne(`/admin/changelogs/${n}`, { method: "PUT", body: JSON.stringify(e) }),
  deleteChangelog: (n) => Ne(`/admin/changelogs/${n}`, { method: "DELETE" }),
  getVisitorMe: () => Ne("/visitor/me"),
  getVisitorStats: () => Ne("/visitor/stats"),
  // 上报页面路径（SPA 路由切换用）：后端据此记一条访问记录
  trackVisit: (n) => Ne("/visitor/track?p=" + encodeURIComponent(n)),
  // 玩家档案（数据源：Plan 插件的 MySQL 库，只读）
  getPlayer: (n, e) => Ne(`/players?uuid=${encodeURIComponent(n)}&me=${encodeURIComponent(e)}`),
  // 玩家南瓜币余额历史（曲线用）：余额变动时的采样点，按时间正序
  getBalanceHistory: (n, e) => Ne(`/players/balance-history?uuid=${encodeURIComponent(n)}&me=${encodeURIComponent(e)}`),
  // 玩家南瓜币变化明细（按类型区分）：带类型的余额变动记录，最新在前
  getBalanceLedger: (n, e, t = 200) => Ne(`/players/balance-ledger?uuid=${encodeURIComponent(n)}&me=${encodeURIComponent(e)}&limit=${t}`),
  // 全服南瓜币总量走势（首页卡片用）：每位玩家最新余额累计求和，公开只读
  getServerBalanceHistory: () => Ne("/players/server-balance-history"),
  // 玩家皮肤：汇总列表公开只读，但不含 UUID —— UUID 就是本站身份凭证，公开泄露等于账号失窃
  getSkins: () => Ne("/skins"),
  // 历史皮肤：按列表下发的 key（uuid 哈希）查，公开但不含 UUID
  getSkinHistory: (n) => Ne(`/skins/history?key=${encodeURIComponent(n)}`),
  // 自己的历史皮肤：带 UUID 鉴权
  getSkinHistoryByUuid: (n, e) => Ne(`/skins/${encodeURIComponent(n)}/history?me=${encodeURIComponent(e)}`),
  // 单个玩家的皮肤：必须带上自己的 UUID 做身份校验，否则拿任意 UUID 就能反复打 Mojang 上游
  getSkin: (n, e) => Ne(`/skins/${encodeURIComponent(n)}?me=${encodeURIComponent(e)}`),
  // 自助上传皮肤：把自己上传好的图记到账号上，覆盖自动抓取的结果
  saveMySkin: (n, e, t = "classic") => Ne("/skins/mine", { method: "POST", body: JSON.stringify({ me: n, skinUrl: e, model: t }) }),
  clearMySkin: (n) => Ne(`/skins/mine?me=${encodeURIComponent(n)}`, { method: "DELETE" }),
  // 全部玩家概览（仅管理员）
  getPlayerList: (n) => Ne(`/players/list?me=${encodeURIComponent(n)}`),
  // 首页 3D 玩家星球（公开只读）：只含名字与活跃度
  getPlayerNames: (n = 80) => Ne(`/players/names?limit=${n}`),
  // 首页排行榜（公开只读）：南瓜币 / 在线时长，只返回名字与数值
  getPlayerRanking: (n = 8) => Ne(`/players/ranking?limit=${n}`),
  // 玩家加入时间：历史数据取 playerdata 的 firstPlayed 快照，之后的新玩家由 Plan 自动补齐
  getJoinStats: () => Ne("/join/stats"),
  getJoinOverview: () => Ne("/join/overview"),
  getMe: () => Ne("/admin/me"),
  // 上传图片（multipart）：me 填玩家 UUID（已登录时可省略），返回 { url }
  uploadImage: async (n, e) => {
    const t = new FormData();
    e && t.append("me", e), t.append("file", n);
    const i = await fetch(Ad + "/upload", { method: "POST", credentials: "include", body: t }), s = await i.json().catch(() => null);
    if (!i.ok || s == null || typeof s != "object")
      throw new Error((s == null ? void 0 : s.error) || "上传失败");
    return s;
  },
  // UUID 即管理员：白名单内的 UUID 直接换发后台会话
  uuidLogin: (n) => Ne("/admin/login", { method: "POST", body: JSON.stringify({ uuid: n }) }),
  // 只读判定某个 UUID 是否为管理员（导航栏据此决定是否显示「后台」入口）
  checkAdminUuid: (n) => Ne(`/admin/check-uuid?uuid=${encodeURIComponent(n)}`),
  login: (n, e) => Ne("/admin/login", { method: "POST", body: JSON.stringify({ username: n, password: e }) }),
  logout: () => Ne("/admin/logout", { method: "POST" }),
  adminPosts: () => Ne("/admin/posts"),
  adminPost: (n) => Ne("/admin/posts/" + n),
  createPost: (n) => Ne("/admin/posts", { method: "POST", body: JSON.stringify(n) }),
  updatePost: (n, e) => Ne("/admin/posts/" + n, { method: "PUT", body: JSON.stringify(e) }),
  deletePost: (n) => Ne("/admin/posts/" + n, { method: "DELETE" }),
  adminBuildings: (n = {}) => {
    const e = new URLSearchParams();
    return Object.entries(n).forEach(([t, i]) => {
      i != null && i !== "" && e.set(t, String(i));
    }), Ne("/admin/buildings?" + e.toString());
  },
  toggleBuildingPublished: (n, e) => Ne(`/admin/buildings/${n}/published`, { method: "PATCH", body: JSON.stringify({ published: e }) }),
  adminBuilding: (n) => Ne("/admin/buildings/" + n),
  createBuilding: (n) => Ne("/admin/buildings", { method: "POST", body: JSON.stringify(n) }),
  updateBuilding: (n, e) => Ne(`/admin/buildings/${n}`, { method: "PUT", body: JSON.stringify(e) }),
  deleteBuilding: (n) => Ne("/admin/buildings/" + n, { method: "DELETE" }),
  // 玩家查询（仅管理员）：按玩家名 / 曾用名 / UUID 反查 UUID，数据源 Plan 库
  adminSearchPlayers: (n) => Ne("/admin/players/search?name=" + encodeURIComponent(n)),
  // 数据库本地 / 云端一键切换（仅管理员）
  getDbMode: () => Ne("/admin/db-mode"),
  setDbMode: (n) => Ne("/admin/db-mode", { method: "POST", body: JSON.stringify({ mode: n }) }),
  // 访问记录（仅管理员）：匿名身份 / IP / 地区 / 设备
  adminVisits: (n = {}) => {
    const e = new URLSearchParams();
    return Object.entries(n).forEach(([t, i]) => {
      i != null && i !== "" && e.set(t, String(i));
    }), Ne("/admin/visits?" + e.toString());
  },
  // 清理 N 天以前的访问明细
  pruneVisits: (n) => Ne(`/admin/visits?days=${n}`, { method: "DELETE" }),
  // 后台手动触发全量皮肤同步（含正版 Mojang / LittleSkin / 基岩 BedrockSkinRecorder），后端异步执行
  adminSkinRefresh: () => Ne("/admin/skins/refresh", { method: "POST" }),
  // 查询全量皮肤同步状态（进行中 / 上次结果 / 错误）
  adminSkinRefreshStatus: () => Ne("/admin/skins/refresh"),
  // 单玩家皮肤刷新（管理员 / 本人）：只重拉这一个玩家并立即返回最新皮肤
  adminSkinRefreshPlayer: (n) => Ne(`/admin/skins/refresh/${encodeURIComponent(n)}`, { method: "POST" }),
  // 主页自定义布局：公开读 / 管理员保存（拖拽排序后提交）
  getHomeLayout: () => Ne("/home/layout"),
  saveHomeLayout: (n) => Ne("/home/layout", { method: "PUT", body: JSON.stringify(n) })
}, qs = /* @__PURE__ */ tr({
  loggedIn: !1,
  username: null,
  async refresh() {
    try {
      const n = await cn.getMe();
      this.loggedIn = n.loggedIn, this.username = n.username;
    } catch {
      this.loggedIn = !1, this.username = null;
    }
  }
}), Oo = "bj_trace_uuid", kl = /* @__PURE__ */ tr({
  uuid: "",
  load() {
    try {
      this.uuid = localStorage.getItem(Oo) || "";
    } catch {
      this.uuid = "";
    }
    return this.uuid;
  },
  set(n) {
    this.uuid = n;
    try {
      n ? localStorage.setItem(Oo, n) : localStorage.removeItem(Oo);
    } catch {
    }
  },
  clear() {
    this.set("");
  }
}), mv = av({
  history: k_(),
  routes: [
    { path: "/", redirect: "/players" },
    { path: "/players", component: () => Promise.resolve().then(() => rM) },
    { path: "/skins", component: () => Promise.resolve().then(() => IM) },
    { path: "/join-analysis", component: () => Promise.resolve().then(() => ob) }
  ]
});
async function hR(n) {
  try {
    const e = localStorage.getItem("qqbot-http-token") || "", i = await (await fetch("/api/bj/admin/me", {
      headers: e ? { "X-Local-Token": e } : {}
    })).json().catch(() => null);
    i && i.adminUuid && kl.set(i.adminUuid);
  } catch {
  }
  qs.loggedIn = !0, qs.username = "admin", e_(dv).use(mv).mount(n);
}
const gv = { class: "bc-wrap" }, _v = {
  key: 0,
  class: "bc-empty"
}, vv = { class: "bc-head" }, xv = { class: "bc-asset" }, yv = { class: "bc-val" }, Mv = { class: "bc-chg" }, bv = { class: "bc-pct" }, Sv = { class: "bc-legend" }, Ev = ["viewBox", "aria-label"], Tv = ["stop-color"], Av = ["stop-color"], wv = ["y1", "y2"], Rv = ["y1", "y2"], Cv = ["d", "fill"], Pv = ["d"], Lv = ["d", "stroke"], Dv = ["x1", "y1", "y2", "stroke"], Iv = ["cx", "cy", "fill"], Uv = ["x", "y"], Ov = ["x", "y"], Nv = ["x", "y"], Fv = ["y", "fill"], kv = ["x", "y"], Bv = ["x", "y", "text-anchor"], zv = {
  key: 3,
  class: "bc-hover"
}, Hv = ["x1", "x2"], Gv = ["cx", "cy", "fill"], Vv = ["transform"], Wv = {
  x: "9",
  y: "15",
  class: "bc-tip-time"
}, jv = {
  x: "9",
  y: "32",
  class: "bc-tip-val"
}, Xv = ["fill"], No = "#ef4d4d", Fo = "#16a34a", Jr = "#9aa0a6", ko = 680, ur = 8, Bo = 64, pn = 14, $v = 24, zo = 108, fs = 42, qv = /* @__PURE__ */ jn({
  __name: "BalanceChart",
  props: {
    points: {},
    height: { default: 232 },
    emptyText: { default: "暂无历史记录" },
    assetName: { default: "南瓜币" }
  },
  setup(n) {
    const e = n, t = e.height, i = ur, s = ko - Bo, r = t - $v, o = s - i, a = r - pn, l = "bc-" + Math.random().toString(36).slice(2, 9), c = (N) => Number(N).toLocaleString("zh-CN", { minimumFractionDigits: 2, maximumFractionDigits: 2 }), u = (N, te, _e) => Math.max(te, Math.min(_e, N)), f = ze(() => {
      const N = e.points || [];
      if (!N.length) return null;
      const te = N.map((ie) => ie.balance), _e = te[0], we = te[te.length - 1], Ue = Math.max(...te), z = Math.min(...te), ae = Math.max(Math.abs(Ue - _e), Math.abs(_e - z)), le = Math.max(ae, 1e-6), Re = _e - le, Pe = _e + le, v = N[0].t, I = N[N.length - 1].t, O = we - _e, q = _e !== 0 ? O / _e * 100 : 0, Y = O > 0 ? No : O < 0 ? Fo : Jr;
      return { baseline: _e, last: we, min: z, max: Ue, lo: Re, hi: Pe, t0: v, t1: I, diff: O, pct: q, trend: Y };
    }), h = (N, te) => te.t1 === te.t0 ? i + o / 2 : i + (N - te.t0) / (te.t1 - te.t0) * o, m = (N, te) => pn + (1 - (N - te.lo) / (te.hi - te.lo)) * a, x = ze(() => {
      const N = f.value;
      return N ? e.points.map((te, _e) => ({ x: h(te.t, N), y: m(te.balance, N), ...te, i: _e })) : [];
    }), _ = ze(() => {
      const N = f.value;
      if (!N || e.points.length < 2) return [];
      let te = 0;
      return e.points.map((_e, we) => {
        te += _e.balance;
        const Ue = te / (we + 1);
        return { x: h(_e.t, N), y: m(Ue, N) };
      });
    }), d = ze(() => x.value.length < 2 ? "" : x.value.map((N, te) => `${te ? "L" : "M"}${N.x.toFixed(1)} ${N.y.toFixed(1)}`).join(" ")), p = ze(() => {
      if (x.value.length < 2) return "";
      const N = x.value[0], te = x.value[x.value.length - 1];
      return `${d.value} L${te.x.toFixed(1)} ${r} L${N.x.toFixed(1)} ${r} Z`;
    }), y = ze(() => _.value.length < 2 ? "" : _.value.map((N, te) => `${te ? "L" : "M"}${N.x.toFixed(1)} ${N.y.toFixed(1)}`).join(" ")), g = ze(() => [0.2, 0.4, 0.6, 0.8].map((N) => ({ y: pn + N * a }))), T = ze(() => f.value ? m(f.value.baseline, f.value) : pn + a / 2), P = ze(() => x.value.length ? x.value[x.value.length - 1] : { x: i + o / 2, y: T.value }), D = ze(() => {
      var N;
      return ((N = f.value) == null ? void 0 : N.trend) || Jr;
    }), A = ze(() => f.value ? c(f.value.last) : "—"), G = ze(() => {
      const N = f.value;
      if (!N) return "";
      const te = c(Math.abs(N.diff));
      return (N.diff > 0 ? "+" : N.diff < 0 ? "-" : "") + te;
    }), S = ze(() => {
      const N = f.value;
      return N ? (N.pct >= 0 ? "+" : "") + N.pct.toFixed(2) + "%" : "";
    }), w = ze(() => {
      const N = f.value;
      return N ? "+" + (N.baseline !== 0 ? (N.hi - N.baseline) / N.baseline * 100 : 0).toFixed(2) + "%" : "";
    }), j = ze(() => {
      const N = f.value;
      return N ? (N.baseline !== 0 ? (N.lo - N.baseline) / N.baseline * 100 : 0).toFixed(2) + "%" : "";
    }), K = ze(() => {
      const N = f.value, te = e.points;
      if (!N || te.length === 0) return [];
      const _e = (ae) => {
        const le = new Date(ae), Re = (Pe) => String(Pe).padStart(2, "0");
        return `${Re(le.getMonth() + 1)}-${Re(le.getDate())} ${Re(le.getHours())}:${Re(le.getMinutes())}`;
      };
      if (te.length === 1) return [{ x: i + 2, text: _e(te[0].t), anchor: "start" }];
      const we = 4, Ue = /* @__PURE__ */ new Set(), z = [];
      for (let ae = 0; ae <= we; ae++) {
        const le = Math.round(ae * (te.length - 1) / we);
        if (Ue.has(le)) continue;
        Ue.add(le);
        const Re = te[le], Pe = ae === 0 ? "start" : ae === we ? "end" : "middle";
        z.push({ x: h(Re.t, N), text: _e(Re.t), anchor: Pe });
      }
      return z;
    }), F = /* @__PURE__ */ ke(null), V = /* @__PURE__ */ ke(-1);
    function X(N) {
      const te = F.value;
      if (!te || x.value.length === 0) {
        V.value = -1;
        return;
      }
      const _e = te.getBoundingClientRect(), we = (N.clientX - _e.left) / _e.width * ko;
      let Ue = 0, z = 1 / 0;
      for (let ae = 0; ae < x.value.length; ae++) {
        const le = Math.abs(x.value[ae].x - we);
        le < z && (z = le, Ue = ae);
      }
      V.value = Ue;
    }
    function oe() {
      V.value = -1;
    }
    const W = ze(() => V.value >= 0 ? x.value[V.value] : null), Z = ze(() => {
      const N = W.value;
      if (!N) return "";
      const te = new Date(N.t), _e = (we) => String(we).padStart(2, "0");
      return `${_e(te.getMonth() + 1)}-${_e(te.getDate())} ${_e(te.getHours())}:${_e(te.getMinutes())}`;
    }), me = ze(() => {
      const N = f.value, te = W.value;
      return !N || !te ? null : N.baseline !== 0 ? (te.balance - N.baseline) / N.baseline * 100 : 0;
    }), be = ze(() => {
      const N = me.value;
      return N === null ? Jr : N > 0 ? No : N < 0 ? Fo : Jr;
    }), $ = ze(() => {
      const N = W.value;
      if (!N) return null;
      const te = u(N.x - zo / 2, ur, s - zo);
      let _e;
      return N.y - fs - 10 >= pn ? _e = N.y - fs - 10 : N.y + fs + 10 <= r ? _e = N.y + 10 : _e = u(N.y - fs / 2, pn, r - fs), { x: te, y: _e };
    });
    return (N, te) => (ne(), re("div", gv, [
      !n.points || n.points.length === 0 ? (ne(), re("div", _v, ee(n.emptyText), 1)) : (ne(), re(st, { key: 1 }, [
        b("div", vv, [
          b("span", xv, ee(n.assetName), 1),
          b("span", {
            class: "bc-price",
            style: jt({ color: D.value })
          }, [
            b("b", yv, ee(A.value), 1),
            b("i", Mv, ee(G.value), 1),
            b("i", bv, ee(S.value), 1)
          ], 4),
          b("span", Sv, [
            b("i", {
              class: "lg line",
              style: jt({ background: D.value })
            }, null, 4),
            te[0] || (te[0] = Ye("分时 ", -1)),
            te[1] || (te[1] = b("i", { class: "lg avg" }, null, -1)),
            te[2] || (te[2] = Ye("均价 ", -1))
          ])
        ]),
        (ne(), re("svg", {
          ref_key: "svgRef",
          ref: F,
          class: "bc-svg",
          viewBox: `0 0 ${ko} ${ui(t)}`,
          preserveAspectRatio: "xMidYMid meet",
          role: "img",
          "aria-label": `${n.assetName}分时曲线，最新 ${A.value}，${S.value}`
        }, [
          b("defs", null, [
            b("linearGradient", {
              id: l,
              x1: "0",
              y1: "0",
              x2: "0",
              y2: "1"
            }, [
              b("stop", {
                offset: "0%",
                "stop-color": D.value,
                "stop-opacity": "0.30"
              }, null, 8, Tv),
              b("stop", {
                offset: "100%",
                "stop-color": D.value,
                "stop-opacity": "0"
              }, null, 8, Av)
            ])
          ]),
          (ne(!0), re(st, null, Gt(g.value, (_e, we) => (ne(), re("line", {
            key: "g" + we,
            x1: ur,
            y1: _e.y,
            x2: s,
            y2: _e.y,
            class: "bc-grid"
          }, null, 8, wv))), 128)),
          b("line", {
            x1: ur,
            y1: T.value,
            x2: s,
            y2: T.value,
            class: "bc-base"
          }, null, 8, Rv),
          p.value ? (ne(), re("path", {
            key: 0,
            d: p.value,
            fill: `url(#${l})`,
            stroke: "none"
          }, null, 8, Cv)) : Be("", !0),
          y.value ? (ne(), re("path", {
            key: 1,
            d: y.value,
            fill: "none",
            class: "bc-avg"
          }, null, 8, Pv)) : Be("", !0),
          d.value ? (ne(), re("path", {
            key: 2,
            d: d.value,
            fill: "none",
            stroke: D.value,
            "stroke-width": "1.8",
            "stroke-linejoin": "round",
            "stroke-linecap": "round"
          }, null, 8, Lv)) : Be("", !0),
          b("line", {
            x1: P.value.x,
            y1: P.value.y,
            x2: s,
            y2: P.value.y,
            stroke: D.value,
            "stroke-width": "1",
            "stroke-dasharray": "2 3",
            opacity: "0.7"
          }, null, 8, Dv),
          b("circle", {
            cx: P.value.x,
            cy: P.value.y,
            r: "2.6",
            fill: D.value
          }, null, 8, Iv),
          b("line", {
            x1: s,
            y1: pn,
            x2: s,
            y2: r,
            class: "bc-axis-sep"
          }),
          b("text", {
            x: s + 6,
            y: pn + 11,
            fill: No,
            class: "bc-axis r"
          }, ee(w.value), 9, Uv),
          b("text", {
            x: s + 6,
            y: T.value + 4,
            class: "bc-axis r muted"
          }, ee("0.00%"), 8, Ov),
          b("text", {
            x: s + 6,
            y: r - 3,
            fill: Fo,
            class: "bc-axis r"
          }, ee(j.value), 9, Nv),
          b("rect", {
            x: s,
            y: u(P.value.y - 9, pn, r - 18),
            width: Bo,
            height: "18",
            fill: D.value,
            rx: "2"
          }, null, 8, Fv),
          b("text", {
            x: s + Bo / 2,
            y: u(P.value.y - 9, pn, r - 18) + 13,
            class: "bc-axis r tag"
          }, ee(A.value), 9, kv),
          (ne(!0), re(st, null, Gt(K.value, (_e, we) => (ne(), re("text", {
            key: "x" + we,
            x: _e.x,
            y: ui(t) - 6,
            class: "bc-axis",
            "text-anchor": _e.anchor
          }, ee(_e.text), 9, Bv))), 128)),
          W.value && $.value ? (ne(), re("g", zv, [
            b("line", {
              x1: W.value.x,
              y1: pn,
              x2: W.value.x,
              y2: r,
              class: "bc-cross"
            }, null, 8, Hv),
            b("circle", {
              cx: W.value.x,
              cy: W.value.y,
              r: "3.6",
              fill: be.value,
              stroke: "#fff",
              "stroke-width": "1.3"
            }, null, 8, Gv),
            b("g", {
              transform: `translate(${$.value.x}, ${$.value.y})`
            }, [
              b("rect", {
                width: zo,
                height: fs,
                rx: "5",
                class: "bc-tip-bg"
              }),
              b("text", Wv, ee(Z.value), 1),
              b("text", jv, [
                Ye(ee(c(W.value.balance)) + " ", 1),
                b("tspan", {
                  fill: be.value,
                  dx: "7"
                }, ee((me.value ?? 0) >= 0 ? "+" : "") + ee((me.value ?? 0).toFixed(2)) + "% ", 9, Xv)
              ])
            ], 8, Vv)
          ])) : Be("", !0),
          x.value.length ? (ne(), re("rect", {
            key: 4,
            x: ur,
            y: pn,
            width: o,
            height: a,
            fill: "transparent",
            class: "bc-overlay",
            onMousemove: X,
            onMouseleave: oe
          }, null, 32)) : Be("", !0)
        ], 8, Ev))
      ], 64))
    ]));
  }
}), Yv = /* @__PURE__ */ yi(qv, [["__scopeId", "data-v-3d6739b6"]]), Kv = ["title"], Zv = ["aria-label"], Jv = {
  key: 0,
  class: "sr-ph"
}, Qv = /* @__PURE__ */ jn({
  __name: "SkinRender",
  props: {
    skinUrl: { default: "" },
    model: { default: "classic" },
    mode: { default: "body" },
    size: { default: 96 },
    alt: { default: "" }
  },
  setup(n) {
    const e = n, t = /* @__PURE__ */ ke(null), i = /* @__PURE__ */ ke(!1);
    let s = null;
    const r = ze(() => e.mode === "head" ? 8 : 16), o = ze(() => e.mode === "head" ? 8 : 32), a = ze(() => e.size), l = ze(() => Math.round(e.size * o.value / r.value));
    function c() {
      const f = t.value, h = s;
      if (!f || !h || i.value) return;
      const m = f.getContext("2d");
      if (!m) return;
      const x = e.mode === "head", _ = e.model === "slim", d = h.naturalHeight > 0 && h.naturalHeight < 48, p = Math.min(2, window.devicePixelRatio || 1), y = Math.max(1, Math.round(e.size / r.value * p));
      f.width = r.value * y, f.height = o.value * y, m.imageSmoothingEnabled = !1, m.clearRect(0, 0, f.width, f.height);
      const g = (T, P, D, A, G, S, w, j) => {
        m.drawImage(h, T, P, D, A, G * y, S * y, w * y, j * y);
      };
      if (x) {
        g(8, 8, 8, 8, 0, 0, 8, 8), d || g(40, 8, 8, 8, 0, 0, 8, 8);
        return;
      }
      g(20, 20, 8, 12, 4, 8, 8, 12), d || g(20, 36, 8, 12, 4, 8, 8, 12), g(4, 20, 4, 12, 4, 20, 4, 12), d ? g(4, 20, 4, 12, 8, 20, 4, 12) : (g(20, 52, 4, 12, 8, 20, 4, 12), g(4, 36, 4, 12, 4, 20, 4, 12), g(4, 52, 4, 12, 8, 20, 4, 12)), _ ? (g(44, 20, 3, 12, 1, 8, 3, 12), d ? g(44, 20, 3, 12, 12, 8, 3, 12) : (g(36, 52, 3, 12, 12, 8, 3, 12), g(44, 36, 3, 12, 1, 8, 3, 12), g(52, 52, 3, 12, 12, 8, 3, 12))) : (g(44, 20, 4, 12, 0, 8, 4, 12), d ? g(44, 20, 4, 12, 12, 8, 4, 12) : (g(36, 52, 4, 12, 12, 8, 4, 12), g(44, 36, 4, 12, 0, 8, 4, 12), g(52, 52, 4, 12, 12, 8, 4, 12))), g(8, 8, 8, 8, 4, 0, 8, 8), d || g(40, 8, 8, 8, 4, 0, 8, 8);
    }
    function u() {
      const f = String(e.skinUrl || "").trim();
      if (i.value = !f, !f) return;
      const h = new Image();
      s = h, h.onload = () => {
        s === h && (i.value = !1, c());
      }, h.onerror = () => {
        s === h && (i.value = !0);
      }, h.src = f;
    }
    return nr(u), fi(() => [e.skinUrl, e.model, e.mode, e.size], u), (f, h) => (ne(), re("div", {
      class: "skin-render",
      style: jt({ width: a.value + "px", height: l.value + "px" }),
      title: n.alt
    }, [
      Ws(b("canvas", {
        ref_key: "cv",
        ref: t,
        "aria-label": n.alt
      }, null, 8, Zv), [
        [hd, !i.value]
      ]),
      i.value ? (ne(), re("div", Jv, "🧍")) : Be("", !0)
    ], 12, Kv));
  }
}), lo = /* @__PURE__ */ yi(Qv, [["__scopeId", "data-v-809db812"]]), e0 = {
  key: 0,
  class: "sv3d-fallback"
}, t0 = {
  key: 1,
  class: "sv3d-loading"
}, n0 = /* @__PURE__ */ jn({
  __name: "SkinViewer3D",
  props: {
    skinUrl: { default: "" },
    model: { default: "classic" },
    width: { default: 240 },
    height: { default: 300 },
    autoRotate: { type: Boolean, default: !0 },
    name: { default: "" }
  },
  setup(n, { expose: e }) {
    const t = n, i = /* @__PURE__ */ ke(null), s = /* @__PURE__ */ ke(!1), r = /* @__PURE__ */ ke(!1);
    let o = null, a = !1;
    function l() {
      return t.model === "slim" ? "slim" : "default";
    }
    async function c() {
      const d = i.value, p = String(t.skinUrl || "").trim();
      if (!d || !p) {
        s.value = !0;
        return;
      }
      s.value = !1, r.value = !0;
      try {
        const y = await Promise.resolve().then(() => yl);
        if (a) return;
        if (o)
          o.setSize(t.width, t.height), o.autoRotate = t.autoRotate;
        else {
          o = new y.SkinViewer({
            canvas: d,
            width: t.width,
            height: t.height
          }), o.autoRotate = t.autoRotate, o.autoRotateSpeed = 0.7;
          try {
            o.animation = new y.IdleAnimation();
          } catch {
          }
        }
        if (await o.loadSkin(p, { model: l() }), a) return;
        r.value = !1, s.value = !1;
      } catch (y) {
        if (console.warn("[SkinViewer3D] 3D 渲染失败，降级为平面预览：", y), r.value = !1, s.value = !0, o) {
          try {
            o.dispose();
          } catch {
          }
          o = null;
        }
      }
    }
    function u() {
      if (a = !0, o) {
        try {
          o.dispose();
        } catch {
        }
        o = null;
      }
    }
    nr(c), fi(
      () => [t.skinUrl, t.model, t.width, t.height, t.autoRotate],
      () => {
        a || c();
      }
    );
    async function f(d) {
      var X;
      const p = String(t.skinUrl || "").trim();
      if (!p) throw new Error("当前玩家没有可导出的皮肤");
      const y = await Promise.resolve().then(() => yl), { GIFEncoder: g, quantize: T, applyPalette: P } = await Promise.resolve().then(() => fR), D = Math.max(32, Math.min(512, Math.round((d == null ? void 0 : d.size) ?? 160))), A = Math.max(8, Math.min(120, Math.round((d == null ? void 0 : d.frames) ?? 40))), G = Math.max(400, Math.min(6e3, Math.round((d == null ? void 0 : d.durationMs) ?? 1400))), S = ((d == null ? void 0 : d.name) || "skin").replace(/[^\w一-龥-]/g, "_").slice(0, 40), w = Math.max(20, Math.round(G / A)), j = document.createElement("canvas"), K = document.createElement("canvas");
      K.width = D, K.height = D;
      const F = K.getContext("2d");
      if (!F) throw new Error("浏览器无法创建 2D 画布（请更换或升级浏览器）");
      const V = new y.SkinViewer({
        canvas: j,
        width: D,
        height: D,
        preserveDrawingBuffer: !0,
        // 关键：允许抓帧（drawImage 从此画布读取）
        renderPaused: !0,
        // 关掉内部循环，我们手动 render
        enableControls: !1,
        zoom: 0.82,
        fov: 45
      });
      V.autoRotate = !1;
      try {
        V.animation = null;
      } catch {
      }
      try {
        await V.loadSkin(p, { model: l() });
        const oe = g();
        for (let be = 0; be < A; be++) {
          V.playerObject.rotation.y = be / A * Math.PI * 2, V.render(), F.clearRect(0, 0, D, D), F.drawImage(j, 0, 0, D, D);
          let $;
          try {
            $ = F.getImageData(0, 0, D, D).data;
          } catch {
            throw new Error("皮肤图片跨域受限，无法导出 GIF（请使用已下载到本站的皮肤）");
          }
          const N = T($, 256, { format: "rgba4444" }), te = P($, N, "rgba4444");
          oe.writeFrame(te, D, D, { palette: N, delay: w, transparent: !0 }), (X = d == null ? void 0 : d.onProgress) == null || X.call(d, (be + 1) / A);
        }
        oe.finish();
        const W = oe.bytes(), Z = new Blob([W], { type: "image/gif" }), me = document.createElement("a");
        me.href = URL.createObjectURL(Z), me.download = `${S}.gif`, document.body.appendChild(me), me.click(), me.remove(), setTimeout(() => URL.revokeObjectURL(me.href), 1e3);
      } finally {
        V.dispose();
      }
    }
    async function h(d) {
      const p = String(t.skinUrl || "").trim();
      if (!p) throw new Error("当前玩家没有可导出的皮肤");
      const y = await Promise.resolve().then(() => yl), g = Math.max(32, Math.min(1024, Math.round((d == null ? void 0 : d.size) ?? 360))), T = (d == null ? void 0 : d.rotationY) ?? Math.PI / 9, P = ((d == null ? void 0 : d.name) || "skin").replace(/[^\w一-龥-]/g, "_").slice(0, 40), D = document.createElement("canvas"), A = document.createElement("canvas");
      A.width = g, A.height = g;
      const G = A.getContext("2d");
      if (!G) throw new Error("浏览器无法创建 2D 画布（请更换或升级浏览器）");
      const S = new y.SkinViewer({
        canvas: D,
        width: g,
        height: g,
        preserveDrawingBuffer: !0,
        renderPaused: !0,
        enableControls: !1,
        zoom: 0.82,
        fov: 45
      });
      S.autoRotate = !1;
      try {
        S.animation = null;
      } catch {
      }
      try {
        await S.loadSkin(p, { model: l() }), S.playerObject.rotation.y = T, S.render(), G.clearRect(0, 0, g, g), G.drawImage(D, 0, 0, g, g);
        const w = await new Promise((j) => A.toBlob(j, "image/png"));
        if (!w) throw new Error("导出图片失败");
        _(w, `${P}.png`);
      } finally {
        S.dispose();
      }
    }
    async function m(d) {
      const p = String(t.skinUrl || "").trim();
      if (!p) throw new Error("当前玩家没有可导出的皮肤");
      const y = Math.max(8, Math.min(256, Math.round((d == null ? void 0 : d.size) ?? 64))), g = ((d == null ? void 0 : d.name) || "skin").replace(/[^\w一-龥-]/g, "_").slice(0, 40), T = await x(p), P = document.createElement("canvas");
      P.width = 8, P.height = 8;
      const D = P.getContext("2d");
      if (!D) throw new Error("浏览器无法创建 2D 画布（请更换或升级浏览器）");
      D.drawImage(T, 8, 8, 8, 8, 0, 0, 8, 8), D.drawImage(T, 40, 8, 8, 8, 0, 0, 8, 8);
      const A = document.createElement("canvas");
      A.width = y, A.height = y;
      const G = A.getContext("2d");
      if (!G) throw new Error("浏览器无法创建 2D 画布（请更换或升级浏览器）");
      G.imageSmoothingEnabled = !1, G.drawImage(P, 0, 0, 8, 8, 0, 0, y, y);
      const S = await new Promise((w) => A.toBlob(w, "image/png"));
      if (!S) throw new Error("导出头像失败");
      _(S, `${g}-head.png`);
    }
    function x(d) {
      return new Promise((p, y) => {
        const g = new Image();
        g.crossOrigin = "anonymous", g.onload = () => p(g), g.onerror = () => y(new Error("皮肤图片加载失败")), g.src = d;
      });
    }
    function _(d, p) {
      const y = document.createElement("a");
      y.href = URL.createObjectURL(d), y.download = p, document.body.appendChild(y), y.click(), y.remove(), setTimeout(() => URL.revokeObjectURL(y.href), 1e3);
    }
    return e({ exportGif: f, exportImage: h, exportHead: m }), uc(u), (d, p) => (ne(), re("div", {
      class: "sv3d",
      style: jt({ width: n.width + "px", height: n.height + "px" })
    }, [
      b("canvas", {
        ref_key: "cv",
        ref: i,
        class: "sv3d-canvas",
        style: jt({ width: n.width + "px", height: n.height + "px" })
      }, null, 4),
      s.value ? (ne(), re("div", e0, [
        ut(lo, {
          "skin-url": n.skinUrl,
          model: n.model,
          size: Math.min(n.width, 96),
          alt: n.name || "skin"
        }, null, 8, ["skin-url", "model", "size", "alt"])
      ])) : r.value ? (ne(), re("div", t0, [...p[0] || (p[0] = [
        b("span", { class: "sv3d-spin" }, null, -1),
        Ye(" 加载中… ", -1)
      ])])) : Be("", !0)
    ], 4));
  }
}), wd = /* @__PURE__ */ yi(n0, [["__scopeId", "data-v-a36a7d19"]]), i0 = {
  class: "modal",
  role: "dialog",
  "aria-modal": "true"
}, s0 = { class: "modal-body" }, r0 = { class: "hero-wrap" }, a0 = {
  key: 0,
  class: "hero-version-note"
}, o0 = { class: "modal-desc" }, l0 = ["disabled"], c0 = { key: 0 }, u0 = { key: 1 }, f0 = { key: 2 }, h0 = { key: 0 }, d0 = { class: "hist-wrap" }, p0 = {
  key: 1,
  class: "hist-empty"
}, m0 = {
  key: 2,
  class: "hist-grid"
}, g0 = ["title", "onClick"], _0 = { class: "hist-time" }, v0 = { class: "hist-actions" }, x0 = ["onClick"], y0 = ["href", "download"], M0 = ["href", "download"], b0 = ["disabled"], S0 = { key: 0 }, E0 = { key: 1 }, T0 = ["disabled"], A0 = { key: 0 }, w0 = { key: 1 }, R0 = ["disabled"], C0 = { key: 0 }, P0 = { key: 1 }, L0 = {
  key: 1,
  class: "gif-prog"
}, D0 = /* @__PURE__ */ jn({
  __name: "SkinModal",
  props: {
    visible: { type: Boolean },
    name: {},
    skinUrl: {},
    model: { default: "classic" },
    source: { default: "none" },
    historyKey: { default: "" },
    uuid: { default: "" },
    me: { default: "" },
    showPlayerLink: { type: Boolean, default: !1 }
  },
  emits: ["close"],
  setup(n, { emit: e }) {
    const t = n, i = e, s = /* @__PURE__ */ ke(null), r = /* @__PURE__ */ ke(null), o = /* @__PURE__ */ ke([]), a = /* @__PURE__ */ ke(!1), l = /* @__PURE__ */ ke(!1), c = /* @__PURE__ */ ke(0), u = /* @__PURE__ */ ke(!1), f = /* @__PURE__ */ ke(0), h = /* @__PURE__ */ ke(!1), m = /* @__PURE__ */ ke(!1), x = ze(
      () => r.value ? {
        skinUrl: r.value.skinUrl,
        model: r.value.model,
        name: t.name
      } : { skinUrl: t.skinUrl, model: t.model, name: t.name }
    ), _ = ze(
      () => (t.name || "skin").replace(/[^\w一-龥-]/g, "_").slice(0, 40)
    );
    function d(K) {
      return K === "upload" ? "自定义" : K === "bedrock" ? "基岩" : K === "auto" ? "正版" : "默认";
    }
    function p(K) {
      return K === "upload" ? "玩家自己在网页上传的皮肤" : K === "bedrock" ? "基岩客户端的真实皮肤（由服务端采集器抓取，非玩家 /skin 选的推荐皮）" : K === "auto" ? "从 Mojang / LittleSkin 同步的皮肤" : "官方默认皮肤（Steve / Alex）—— 该玩家的真实皮肤存在服务器本地，网页取不到";
    }
    function y(K) {
      if (!K) return "未知时间";
      const F = new Date(K), V = (X) => String(X).padStart(2, "0");
      return `${F.getFullYear()}-${V(F.getMonth() + 1)}-${V(F.getDate())} ${V(F.getHours())}:${V(F.getMinutes())}`;
    }
    function g(K) {
      if (!K) return "unknown";
      const F = new Date(K), V = (X) => String(X).padStart(2, "0");
      return `${F.getFullYear()}${V(F.getMonth() + 1)}${V(F.getDate())}-${V(F.getHours())}${V(F.getMinutes())}`;
    }
    function T() {
      return _.value + (r.value ? "-" + g(r.value.capturedAt) : "") + ".png";
    }
    function P(K) {
      return _.value + "-" + g(K) + ".png";
    }
    function D() {
      i("close");
    }
    async function A() {
      if (!(a.value || o.value.length)) {
        a.value = !0;
        try {
          if (t.historyKey) {
            const K = await cn.getSkinHistory(t.historyKey);
            o.value = (K == null ? void 0 : K.versions) || [];
          } else if (t.uuid && t.me) {
            const K = await cn.getSkinHistoryByUuid(t.uuid, t.me);
            o.value = (K == null ? void 0 : K.versions) || [];
          }
          c.value = o.value.length;
        } catch {
          o.value = [];
        } finally {
          a.value = !1;
        }
      }
    }
    function G() {
      if (l.value) {
        l.value = !1;
        return;
      }
      l.value = !0, r.value = null, A();
    }
    async function S() {
      const K = s.value;
      if (!(!K || !x.value.skinUrl || u.value)) {
        u.value = !0, f.value = 0;
        try {
          await K.exportGif({
            name: _.value + (r.value ? "-" + g(r.value.capturedAt) : ""),
            onProgress: (F) => {
              f.value = F;
            }
          });
        } catch (F) {
          window.alert((F == null ? void 0 : F.message) || "GIF 生成失败");
        } finally {
          u.value = !1, f.value = 0;
        }
      }
    }
    async function w() {
      const K = s.value;
      if (!(!K || !x.value.skinUrl || h.value)) {
        h.value = !0;
        try {
          await K.exportImage({
            name: _.value + (r.value ? "-" + g(r.value.capturedAt) : "")
          });
        } catch (F) {
          window.alert((F == null ? void 0 : F.message) || "展示图生成失败");
        } finally {
          h.value = !1;
        }
      }
    }
    async function j() {
      const K = s.value;
      if (!(!K || !x.value.skinUrl || m.value)) {
        m.value = !0;
        try {
          await K.exportHead({
            name: _.value + (r.value ? "-" + g(r.value.capturedAt) : "")
          });
        } catch (F) {
          window.alert((F == null ? void 0 : F.message) || "头像生成失败");
        } finally {
          m.value = !1;
        }
      }
    }
    return fi(
      () => t.visible,
      (K) => {
        document.body.style.overflow = K ? "hidden" : "", r.value = null, l.value = !1, o.value = [], c.value = 0, K && A();
      }
    ), fi(
      () => [t.historyKey, t.uuid, t.skinUrl],
      () => {
        t.visible && (r.value = null, o.value = [], c.value = 0, A());
      }
    ), uc(() => {
      document.body.style.overflow = "";
    }), (K, F) => {
      const V = Gr("router-link");
      return n.visible ? (ne(), re("div", {
        key: 0,
        class: "mask",
        onClick: Fs(D, ["self"])
      }, [
        b("div", i0, [
          b("button", {
            class: "close",
            onClick: D,
            "aria-label": "关闭"
          }, "×"),
          b("div", s0, [
            b("h2", null, ee(n.name), 1),
            n.showPlayerLink ? (ne(), Ur(V, {
              key: 0,
              class: "player-home-link",
              to: { path: "/players", query: { name: n.name } },
              onClick: F[0] || (F[0] = Fs(() => {
              }, ["stop"]))
            }, {
              default: is(() => [...F[3] || (F[3] = [
                Ye("查看 TA 的玩家主页 →", -1)
              ])]),
              _: 1
            }, 8, ["to"])) : Be("", !0),
            b("div", r0, [
              ut(wd, {
                ref_key: "viewer",
                ref: s,
                "skin-url": x.value.skinUrl,
                model: x.value.model,
                name: n.name,
                width: 240,
                height: 300
              }, null, 8, ["skin-url", "model", "name"]),
              F[4] || (F[4] = b("p", { class: "hero-hint" }, "拖拽旋转 · 滚轮缩放 · 自动旋转", -1)),
              r.value ? (ne(), re("p", a0, " 🕘 正在预览历史版本 · " + ee(y(r.value.capturedAt)) + "（" + ee(d(r.value.source)) + "） ", 1)) : Be("", !0)
            ]),
            b("p", o0, [
              r.value ? (ne(), re(st, { key: 0 }, [
                Ye("历史版本来源：" + ee(p(r.value.source)), 1)
              ], 64)) : (ne(), re(st, { key: 1 }, [
                Ye("皮肤来源：" + ee(p(n.source)), 1)
              ], 64))
            ]),
            b("button", {
              class: "btn ghost hist-btn",
              disabled: a.value,
              onClick: G
            }, [
              a.value ? (ne(), re("span", c0, "读取中…")) : l.value ? (ne(), re("span", u0, "收起历史皮肤")) : (ne(), re("span", f0, [
                F[5] || (F[5] = Ye("🕘 查看历史皮肤", -1)),
                c.value ? (ne(), re("span", h0, "（" + ee(c.value) + " 版）", 1)) : Be("", !0)
              ]))
            ], 8, l0),
            Ws(b("div", d0, [
              r.value ? (ne(), re("button", {
                key: 0,
                class: "btn ghost back-btn",
                onClick: F[1] || (F[1] = (X) => r.value = null)
              }, " ← 回到当前皮肤 ")) : Be("", !0),
              !a.value && !o.value.length ? (ne(), re("p", p0, [...F[6] || (F[6] = [
                Ye(" 暂无历史版本 —— 这位玩家的皮肤入本地库后还没换过。", -1),
                b("br", null, null, -1),
                Ye(" 每天会自动检查一次，换过皮肤才会留下新版本。 ", -1)
              ])])) : (ne(), re("div", m0, [
                (ne(!0), re(st, null, Gt(o.value, (X) => {
                  var oe, W;
                  return ne(), re("figure", {
                    key: X.file,
                    class: at(["hist-item", { sel: ((oe = r.value) == null ? void 0 : oe.file) === X.file }]),
                    title: `预览 ${y(X.capturedAt)} 的皮肤`,
                    onClick: (Z) => r.value = X
                  }, [
                    ut(lo, {
                      "skin-url": X.skinUrl,
                      model: X.model,
                      mode: "head",
                      size: 54
                    }, null, 8, ["skin-url", "model"]),
                    b("figcaption", null, [
                      b("span", _0, ee(y(X.capturedAt)), 1),
                      b("span", v0, [
                        b("button", {
                          class: "hist-view",
                          onClick: Fs((Z) => r.value = X, ["stop"])
                        }, ee(((W = r.value) == null ? void 0 : W.file) === X.file ? "预览中" : "预览"), 9, x0),
                        b("a", {
                          class: "hist-dl",
                          href: X.skinUrl,
                          download: P(X.capturedAt),
                          target: "_blank",
                          rel: "noopener",
                          onClick: F[2] || (F[2] = Fs(() => {
                          }, ["stop"]))
                        }, "下载", 8, y0)
                      ])
                    ])
                  ], 10, g0);
                }), 128))
              ]))
            ], 512), [
              [hd, l.value]
            ]),
            b("a", {
              class: "btn",
              href: x.value.skinUrl,
              download: T(),
              target: "_blank",
              rel: "noopener"
            }, "⬇ 下载皮肤原图", 8, M0),
            b("button", {
              class: "btn",
              disabled: h.value,
              onClick: w
            }, [
              h.value ? (ne(), re("span", S0, "🖼 生成中…")) : (ne(), re("span", E0, "🖼 下载展示图"))
            ], 8, b0),
            b("button", {
              class: "btn",
              disabled: m.value,
              onClick: j
            }, [
              m.value ? (ne(), re("span", A0, "👤 生成中…")) : (ne(), re("span", w0, "👤 下载头像"))
            ], 8, T0),
            b("button", {
              class: "btn accent",
              disabled: u.value,
              onClick: S
            }, [
              u.value ? (ne(), re("span", C0, "🎬 生成中 " + ee(Math.round(f.value * 100)) + "%", 1)) : (ne(), re("span", P0, "🎬 下载 GIF 表情包"))
            ], 8, R0),
            u.value ? (ne(), re("div", L0, [
              b("span", {
                style: jt({ width: f.value * 100 + "%" })
              }, null, 4)
            ])) : Be("", !0)
          ])
        ])
      ])) : Be("", !0);
    };
  }
}), Rd = /* @__PURE__ */ yi(D0, [["__scopeId", "data-v-66d3a2b2"]]), I0 = {
  over: "主世界",
  world: "主世界",
  world_nether: "下界",
  nether: "下界",
  world_the_end: "末地",
  the_end: "末地",
  end: "末地"
};
function U0(n) {
  const e = (n || "").replace(/^minecraft:/, "");
  return I0[e] || e;
}
const O0 = { class: "pside" }, N0 = /* @__PURE__ */ jn({
  __name: "PlayersSidebar",
  props: {
    active: {},
    admin: { type: Boolean }
  },
  setup(n) {
    return (e, t) => {
      const i = Gr("router-link");
      return ne(), re("aside", O0, [
        t[3] || (t[3] = b("p", { class: "pside-label" }, "玩家", -1)),
        ut(i, {
          class: at(["pside-item", { active: n.active === "list" }]),
          to: "/players"
        }, {
          default: is(() => [
            t[0] || (t[0] = b("span", {
              class: "pside-ico",
              "aria-hidden": "true"
            }, "🧑", -1)),
            b("span", null, ee(n.admin ? "玩家列表" : "我的信息"), 1)
          ]),
          _: 1
        }, 8, ["class"]),
        ut(i, {
          class: at(["pside-item", { active: n.active === "skins" }]),
          to: "/skins"
        }, {
          default: is(() => [...t[1] || (t[1] = [
            b("span", {
              class: "pside-ico",
              "aria-hidden": "true"
            }, "🖼", -1),
            b("span", null, "皮肤墙", -1)
          ])]),
          _: 1
        }, 8, ["class"]),
        ut(i, {
          class: at(["pside-item", { active: n.active === "join" }]),
          to: "/join-analysis"
        }, {
          default: is(() => [...t[2] || (t[2] = [
            b("span", {
              class: "pside-ico",
              "aria-hidden": "true"
            }, "📅", -1),
            b("span", null, "加入时间", -1)
          ])]),
          _: 1
        }, 8, ["class"])
      ]);
    };
  }
}), mc = /* @__PURE__ */ yi(N0, [["__scopeId", "data-v-1eec15a3"]]), F0 = { class: "container" }, k0 = {
  key: 0,
  class: "gate-card"
}, B0 = { class: "gate-row" }, z0 = ["disabled"], H0 = {
  key: 0,
  class: "gate-err"
}, G0 = {
  key: 1,
  class: "players-hero"
}, V0 = { class: "hero-main" }, W0 = {
  key: 2,
  class: "me-bar"
}, j0 = {
  key: 0,
  class: "me-badge"
}, X0 = {
  key: 1,
  class: "me-badge plain"
}, $0 = {
  key: 3,
  class: "state-card"
}, q0 = {
  key: 4,
  class: "state-card"
}, Y0 = {
  key: 5,
  class: "state-card err-card"
}, K0 = { class: "state-err" }, Z0 = { class: "state-row" }, J0 = ["disabled"], Q0 = { class: "skin-card" }, ex = ["title"], tx = {
  key: 1,
  class: "sc-art-ph"
}, nx = {
  key: 2,
  class: "sc-art-zoom"
}, ix = { class: "sc-info" }, sx = {
  key: 0,
  class: "sc-src"
}, rx = {
  key: 1,
  class: "sc-src muted"
}, ax = { class: "sc-actions" }, ox = ["disabled", "title"], lx = {
  key: 2,
  class: "sc-err"
}, cx = {
  key: 3,
  class: "sc-ok"
}, ux = { class: "profile-card" }, fx = { class: "pf-head" }, hx = ["title"], dx = { class: "pf-id" }, px = {
  key: 0,
  class: "tag op"
}, mx = {
  key: 1,
  class: "tag ban"
}, gx = {
  key: 2,
  class: "tag admin"
}, _x = {
  key: 3,
  class: "tag bedrock"
}, vx = { class: "pf-sub" }, xx = {
  key: 0,
  class: "pf-join-rank"
}, yx = {
  key: 0,
  class: "pf-uuid-row"
}, Mx = ["title"], bx = ["title", "aria-label"], Sx = {
  key: 0,
  viewBox: "0 0 24 24",
  width: "15",
  height: "15",
  fill: "none",
  stroke: "currentColor",
  "stroke-width": "2",
  "stroke-linecap": "round",
  "stroke-linejoin": "round"
}, Ex = {
  key: 1,
  viewBox: "0 0 24 24",
  width: "15",
  height: "15",
  fill: "none",
  stroke: "currentColor",
  "stroke-width": "2",
  "stroke-linecap": "round",
  "stroke-linejoin": "round"
}, Tx = { class: "stat-grid" }, Ax = { class: "stat" }, wx = { class: "c-green" }, Rx = { class: "stat" }, Cx = { class: "c-green" }, Px = { class: "stat" }, Lx = { class: "c-blue" }, Dx = { class: "stat" }, Ix = { class: "stat" }, Ux = { class: "c-muted" }, Ox = { class: "stat" }, Nx = { class: "c-orange" }, Fx = { class: "stat" }, kx = { class: "c-red" }, Bx = { class: "stat" }, zx = { class: "stat" }, Hx = {
  key: 0,
  class: "card"
}, Gx = { class: "bar-list" }, Vx = { class: "bar-name" }, Wx = { class: "bar-track" }, jx = { class: "bar-val" }, Xx = { class: "card" }, $x = { class: "kv-grid" }, qx = {
  key: 0,
  class: "kv"
}, Yx = {
  key: 1,
  class: "kv"
}, Kx = {
  key: 2,
  class: "kv"
}, Zx = {
  key: 3,
  class: "kv"
}, Jx = {
  key: 4,
  class: "kv"
}, Qx = {
  key: 5,
  class: "kv"
}, ey = {
  key: 6,
  class: "kv"
}, ty = {
  key: 7,
  class: "kv"
}, ny = {
  key: 8,
  class: "kv"
}, iy = { class: "kv" }, sy = {
  key: 0,
  class: "chip-row"
}, ry = { class: "card" }, ay = { class: "card" }, oy = { class: "ledger-summary" }, ly = { class: "ls-item" }, cy = { class: "ls-val up" }, uy = { class: "ls-item" }, fy = { class: "ls-val down" }, hy = { class: "ls-item" }, dy = { class: "ls-item" }, py = { class: "ls-val" }, my = {
  key: 0,
  class: "ledger-state"
}, gy = {
  key: 1,
  class: "ledger-state"
}, _y = { class: "state-msg" }, vy = {
  key: 2,
  class: "ledger-list"
}, xy = { class: "ledger-bal" }, yy = { class: "ledger-time" }, My = {
  key: 0,
  class: "ledger-counter"
}, by = {
  key: 1,
  class: "ledger-note"
}, Sy = {
  key: 1,
  class: "card"
}, Ey = { class: "sess-list" }, Ty = { class: "sess-date" }, Ay = { class: "sess-time" }, wy = { class: "sess-dur" }, Ry = { class: "sess-meta" }, Cy = {
  key: 2,
  class: "card"
}, Py = { class: "kill-list" }, Ly = { class: "kill-time" }, Dy = {
  key: 0,
  class: "kill-text"
}, Iy = {
  key: 1,
  class: "kill-text"
}, Uy = {
  key: 3,
  class: "card"
}, Oy = { class: "chip-row" }, Ny = {
  key: 7,
  class: "card plist pshell"
}, Fy = { class: "plist-head" }, ky = {
  key: 0,
  class: "plist-count"
}, By = {
  key: 0,
  class: "plist-state"
}, zy = {
  key: 1,
  class: "plist-state"
}, Hy = { class: "state-err" }, Gy = {
  key: 2,
  class: "plist-state"
}, Vy = {
  key: 3,
  class: "plist-rows"
}, Wy = {
  class: "plist-head-row",
  "aria-hidden": "true"
}, jy = ["onClick"], Xy = { class: "pr-no" }, $y = { class: "pr-name" }, qy = {
  key: 0,
  class: "tag op"
}, Yy = {
  key: 1,
  class: "tag ban"
}, Ky = ["title", "onClick"], Zy = { class: "pr-stat" }, Jy = { class: "pr-stat" }, Qy = { class: "pr-stat muted" }, eM = ["title"], tM = {
  key: 0,
  class: "pr-join-rank"
}, nM = { class: "pr-stat pr-balance ph-hide-mobile" }, iM = /* @__PURE__ */ jn({
  __name: "Players",
  setup(n) {
    ov();
    const e = lv(), t = ze(() => kl.uuid), i = /* @__PURE__ */ ke(!1), s = /* @__PURE__ */ ke(""), r = /* @__PURE__ */ ke(""), o = /* @__PURE__ */ ke(!1), a = /* @__PURE__ */ ke(""), l = ze(
      () => i.value && !a.value ? "list" : "profile"
    ), c = ze(() => i.value && l.value === "profile"), u = ze(() => l.value === "list" ? "全部玩家" : i.value && a.value !== t.value ? "玩家信息" : "我的信息"), f = ze(() => l.value === "list" ? "服务器里每一位玩家的档案" : i.value && a.value !== t.value ? "这是 TA 在服务器里的那份档案" : "这是你在服务器里的那份档案"), h = /* @__PURE__ */ ke(null), m = /* @__PURE__ */ ke(null), x = /* @__PURE__ */ ke(!1), _ = /* @__PURE__ */ ke(""), d = /* @__PURE__ */ ke([]), p = /* @__PURE__ */ ke(!1), y = /* @__PURE__ */ ke([]), g = /* @__PURE__ */ ke({
      income: 0,
      expense: 0,
      net: 0,
      trades: 0
    }), T = /* @__PURE__ */ ke(!1), P = /* @__PURE__ */ ke(!1), D = {
      add: { label: "收入", cls: "lt-add" },
      subtract: { label: "支出", cls: "lt-subtract" },
      set: { label: "校正", cls: "lt-set" },
      pay: { label: "转账", cls: "lt-pay" },
      system: { label: "其他", cls: "lt-system" }
    };
    function A(C) {
      return D[C] || D.system;
    }
    function G(C) {
      return Number(C).toLocaleString("zh-CN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      });
    }
    function S(C) {
      return C > 0 ? "up" : C < 0 ? "down" : "zero";
    }
    const w = /* @__PURE__ */ ke("loading"), j = /* @__PURE__ */ ke(null), K = ze(
      () => !!h.value && !!t.value && h.value.uuid === t.value
    ), F = ze(() => j.value ? j.value.source === "upload" ? "你自己上传的皮肤" : j.value.source === "bedrock" ? "基岩客户端的真实皮肤（由服务端采集器抓取）" : j.value.source === "auto" ? "从 Mojang 官方同步的正版皮肤（已存本站本地，每天 8:00 检查更新）" : "官方默认皮肤（Steve / Alex）——你的真实皮肤存在服务器本地，网页取不到，可以自己上传一张" : ""), V = /* @__PURE__ */ ke(""), X = /* @__PURE__ */ ke(!1), oe = /* @__PURE__ */ ke(""), W = /* @__PURE__ */ ke(!1);
    function Z() {
      j.value && (W.value = !0);
    }
    function me() {
      W.value = !1;
    }
    async function be(C) {
      j.value = null, V.value = "", W.value = !1;
      try {
        const R = await cn.getSkin(C, t.value);
        j.value = (R == null ? void 0 : R.skin) || null;
      } catch {
        j.value = null;
      }
    }
    async function $() {
      var R;
      const C = (R = h.value) == null ? void 0 : R.uuid;
      if (!(!C || X.value)) {
        X.value = !0, oe.value = "";
        try {
          const B = await cn.adminSkinRefreshPlayer(C);
          B != null && B.skin && (j.value = B.skin);
          const ve = B == null ? void 0 : B.outcome;
          oe.value = ve === "updated" || ve === "new" ? "已更新到最新皮肤" : ve === "unchanged" ? "当前已是最新" : ve === "skipped" ? "该玩家皮肤为上传/基岩来源，无需刷新" : ve === "missing" ? "来源无该玩家皮肤，已保持现状" : "已重新拉取";
        } catch (B) {
          oe.value = "", V.value = (B == null ? void 0 : B.message) || "刷新失败";
        } finally {
          X.value = !1, setTimeout(() => {
            oe.value && (oe.value = "");
          }, 3e3);
        }
      }
    }
    const N = /* @__PURE__ */ ke(null), te = /* @__PURE__ */ ke("loading"), _e = /* @__PURE__ */ ke(""), we = /* @__PURE__ */ ke(""), Ue = ze(() => {
      const C = we.value.trim().toLowerCase(), R = N.value || [];
      return C ? R.filter(
        (B) => {
          var ve, Te;
          return ((ve = B.name) == null ? void 0 : ve.toLowerCase().includes(C)) || ((Te = B.uuid) == null ? void 0 : Te.toLowerCase().includes(C));
        }
      ) : R;
    }), z = /* @__PURE__ */ ke("lastSeen"), ae = /* @__PURE__ */ ke("desc");
    function le(C) {
      z.value === C ? ae.value = ae.value === "asc" ? "desc" : "asc" : (z.value = C, ae.value = C === "name" ? "asc" : "desc");
    }
    function Re(C) {
      return z.value !== C ? "↕" : ae.value === "asc" ? "▲" : "▼";
    }
    const Pe = ze(() => {
      const C = Ue.value.slice(), R = z.value, B = ae.value === "asc" ? 1 : -1;
      return C.sort((ve, Te) => {
        if (R === "name" || R === "uuid") {
          const je = String(ve[R] || "").toLowerCase(), it = String(Te[R] || "").toLowerCase();
          return je < it ? -B : je > it ? B : 0;
        }
        return (Number(ve[R] || 0) - Number(Te[R] || 0)) * B;
      }), C;
    }), v = ze(() => {
      var C;
      return ((C = h.value) == null ? void 0 : C.extension) || {};
    }), I = ze(
      () => !!v.value.bedrock || !!v.value.bedrockUsername
    ), O = ze(() => {
      const C = v.value.playerHomes;
      return C != null && /^-?\d+$/.test(String(C)) ? String(C) : "";
    }), q = ze(
      () => {
        var C;
        return (((C = h.value) == null ? void 0 : C.nicknames) || []).map((R) => E(R.nickname)).filter(Boolean);
      }
    ), Y = ze(() => {
      const C = h.value;
      return !C || !C.totalPlayMs ? 0 : Math.max(
        0,
        Math.min(
          100,
          Math.round((C.totalPlayMs - C.afkMs) / C.totalPlayMs * 100)
        )
      );
    }), ie = ze(() => {
      var R;
      const C = Number(((R = h.value) == null ? void 0 : R.totalPlayMs) || 0);
      return Math.max(0, Math.round(C / 6e4));
    }), xe = ze(
      () => ie.value.toLocaleString("zh-CN")
    ), ce = /* @__PURE__ */ ke(""), ge = /* @__PURE__ */ ke(!0);
    function ue(C) {
      return (C || "").replace(/[0-9a-fA-F]/g, "*");
    }
    async function Oe(C) {
      if (C)
        try {
          await navigator.clipboard.writeText(C), ce.value = C, setTimeout(() => {
            ce.value === C && (ce.value = "");
          }, 1500);
        } catch {
        }
    }
    function E(C) {
      return String(C ?? "").replace(/§./g, "");
    }
    function M(C) {
      if (!C || C <= 0) return "0 分钟";
      const R = Math.round(C / 6e4);
      if (R < 60) return `${R} 分钟`;
      const B = Math.floor(R / 60), ve = Math.floor(B / 24);
      return ve > 0 ? `${ve} 天 ${B % 24} 小时` : `${B} 小时 ${R % 60} 分`.trim();
    }
    function k(C) {
      if (!C) return "—";
      const R = new Date(C), B = (ve) => String(ve).padStart(2, "0");
      return `${R.getFullYear()}-${B(R.getMonth() + 1)}-${B(R.getDate())}`;
    }
    function pe(C) {
      if (!C) return "";
      const R = new Date(C), B = (ve) => String(ve).padStart(2, "0");
      return `${B(R.getHours())}:${B(R.getMinutes())}`;
    }
    function fe(C) {
      if (!C) return "—";
      const R = Date.now() - C;
      if (R < 6e4) return "刚刚";
      const B = Math.floor(R / 6e4);
      if (B < 60) return `${B} 分钟前`;
      const ve = Math.floor(B / 60);
      if (ve < 24) return `${ve} 小时前`;
      const Te = Math.floor(ve / 24);
      return Te < 30 ? `${Te} 天前` : k(C);
    }
    function ye(C, R) {
      return R ? Math.max(2, Math.round(C / R * 100)) : 0;
    }
    function Le(C) {
      let R = 0;
      for (let B = 0; B < C.length; B++) R = (R * 31 + C.charCodeAt(B)) % 360;
      return `hsl(${R} 45% 62%)`;
    }
    function Se(C) {
      return C.includes("nether") ? "hsl(18 55% 55%)" : C.includes("end") ? "hsl(275 40% 62%)" : "hsl(135 32% 52%)";
    }
    async function J(C) {
      r.value = "", o.value = !0;
      try {
        const R = await cn.checkAdminUuid(C);
        i.value = !!(R != null && R.admin);
      } catch {
        i.value = !1;
      }
      if (o.value = !1, kl.set(C), i.value) {
        a.value = "", De();
        const R = String(e.query.name || "").trim();
        R && U(R);
      } else
        a.value = C, Me();
    }
    async function U(C) {
      try {
        const R = await cn.adminSearchPlayers(C), B = (R == null ? void 0 : R.players) || [], ve = C.toLowerCase(), Te = B.find((je) => String((je == null ? void 0 : je.name) || "").toLowerCase() === ve) || B[0];
        if (!(Te != null && Te.uuid)) return;
        Ae(String(Te.uuid));
      } catch {
      }
    }
    async function Me() {
      const C = a.value || t.value;
      if (C) {
        x.value = !0, _.value = "", w.value = "loading";
        try {
          const R = await cn.getPlayer(C, t.value);
          h.value = R.profile, m.value = R.join || null, w.value = "ok", p.value = !1, be(C);
          try {
            const B = await cn.getBalanceHistory(C, t.value);
            d.value = Array.isArray(B == null ? void 0 : B.history) ? B.history : [];
          } catch {
            d.value = [], p.value = !0;
          }
          T.value = !1, P.value = !1;
          try {
            const B = await cn.getBalanceLedger(C, t.value, 200);
            y.value = Array.isArray(B == null ? void 0 : B.entries) ? B.entries : [], g.value = (B == null ? void 0 : B.summary) || {
              income: 0,
              expense: 0,
              net: 0,
              trades: 0
            }, P.value = !!(B != null && B.hasData);
          } catch {
            y.value = [], T.value = !0;
          }
        } catch (R) {
          _.value = (R == null ? void 0 : R.message) || "读取失败", h.value = null, w.value = /没有记录/.test(_.value) ? "empty" : "error";
        } finally {
          x.value = !1;
        }
      }
    }
    async function De() {
      if (t.value) {
        te.value = "loading", _e.value = "";
        try {
          const C = await cn.getPlayerList(t.value);
          N.value = C.players || [], te.value = "ok";
        } catch (C) {
          _e.value = (C == null ? void 0 : C.message) || "读取失败", N.value = null, te.value = "error";
        }
      }
    }
    function Ae(C) {
      a.value = C.toLowerCase(), h.value = null, Me();
    }
    function Ce() {
      a.value = "", h.value = null, w.value = "ok", De();
    }
    function Ge() {
      Me();
    }
    async function Ze() {
      const C = s.value.trim().toLowerCase();
      !C || o.value || await J(C);
    }
    return nr(() => {
      t.value ? J(t.value) : w.value = "loading";
    }), fi(t, (C) => {
      C && J(C);
    }), (C, R) => {
      var ve, Te, je, it, ct, Bt;
      const B = Gr("router-link");
      return ne(), re("div", F0, [
        t.value ? Be("", !0) : (ne(), re("section", k0, [
          R[13] || (R[13] = b("span", { class: "tape tape-gate" }, null, -1)),
          R[14] || (R[14] = b("h2", null, "查看我的玩家信息", -1)),
          R[15] || (R[15] = b("p", null, " 输入你的游戏 UUID，即可查看个人档案：游玩时长、世界分布、权限组、上线记录 ", -1)),
          b("div", B0, [
            Ws(b("input", {
              "onUpdate:modelValue": R[0] || (R[0] = (Ee) => s.value = Ee),
              class: "gate-input",
              placeholder: "粘贴你的游戏 UUID",
              onKeyup: pd(Ze, ["enter"])
            }, null, 544), [
              [Il, s.value]
            ]),
            b("button", {
              class: "gate-btn",
              disabled: o.value || !s.value.trim(),
              onClick: Ze
            }, ee(o.value ? "验证中…" : "查看信息"), 9, z0)
          ]),
          r.value ? (ne(), re("p", H0, ee(r.value), 1)) : Be("", !0),
          r.value ? (ne(), re("button", {
            key: 1,
            class: "chip small gate-retry",
            onClick: Ze
          }, " 重试 ")) : Be("", !0)
        ])),
        t.value ? (ne(), re("section", G0, [
          b("div", V0, [
            R[16] || (R[16] = b("span", { class: "tape tape-hero" }, null, -1)),
            b("h1", null, ee(u.value), 1),
            b("p", null, ee(f.value), 1)
          ])
        ])) : Be("", !0),
        t.value ? (ne(), re("section", W0, [
          i.value ? (ne(), re("span", j0, "管理员 · 可查看全部")) : (ne(), re("span", X0, "个人视角")),
          R[17] || (R[17] = b("span", { class: "toolbar-gap" }, null, -1)),
          c.value ? (ne(), re("button", {
            key: 2,
            class: "chip small",
            onClick: Ce
          }, " ← 全部玩家 ")) : Be("", !0),
          w.value === "error" ? (ne(), re("button", {
            key: 3,
            class: "chip small",
            onClick: Ge
          }, " 重试 ")) : Be("", !0)
        ])) : Be("", !0),
        t.value && l.value === "profile" && w.value === "loading" ? (ne(), re("section", $0, [...R[18] || (R[18] = [
          b("div", {
            class: "spinner",
            "aria-hidden": "true"
          }, null, -1),
          b("p", { class: "state-msg" }, "正在读取玩家信息…", -1)
        ])])) : t.value && l.value === "profile" && w.value === "empty" ? (ne(), re("section", q0, [...R[19] || (R[19] = [
          b("span", { class: "tape tape-gate" }, null, -1),
          b("h2", null, "Plan 里没有这位玩家", -1),
          b("p", { class: "state-tip" }, [
            Ye(" 玩家信息来自服务器上的 "),
            b("b", null, "Plan"),
            Ye(" 插件。可能的原因：UUID 填错了，或者这个号"),
            b("b", null, "从没上过线"),
            Ye(" （Plan 只会为真正进过服务器的玩家建档）。换个 UUID 试试。 ")
          ], -1)
        ])])) : t.value && l.value === "profile" && w.value === "error" ? (ne(), re("section", Y0, [
          R[20] || (R[20] = b("span", { class: "tape tape-gate" }, null, -1)),
          R[21] || (R[21] = b("h2", null, "玩家信息读取失败", -1)),
          b("p", K0, ee(_.value), 1),
          R[22] || (R[22] = b("p", { class: "state-tip" }, [
            Ye(" 若一直失败， 请联系服主： "),
            b("code", null, "PumpkinVegetable")
          ], -1)),
          b("div", Z0, [
            b("button", {
              class: "gate-btn",
              disabled: x.value,
              onClick: Ge
            }, ee(x.value ? "重新加载…" : "重新加载"), 9, J0)
          ])
        ])) : t.value && l.value === "profile" && h.value ? (ne(), re(st, { key: 6 }, [
          b("section", Q0, [
            R[24] || (R[24] = b("span", { class: "tape tape-skin" }, null, -1)),
            b("div", {
              class: at(["sc-art", { "sc-art-click": !!j.value }]),
              title: j.value ? "点击弹窗大图预览 / 下载" : "",
              onClick: R[1] || (R[1] = (Ee) => j.value && Z())
            }, [
              j.value ? (ne(), Ur(wd, {
                key: 0,
                "skin-url": j.value.skinUrl,
                model: j.value.model,
                name: h.value.name,
                width: 128,
                height: 168
              }, null, 8, ["skin-url", "model", "name"])) : (ne(), re("div", tx, "🧍")),
              j.value ? (ne(), re("span", nx, "🔍 大图")) : Be("", !0)
            ], 10, ex),
            b("div", ix, [
              b("h3", null, ee(h.value.name) + " 的皮肤", 1),
              j.value ? (ne(), re("p", sx, ee(F.value), 1)) : (ne(), re("p", rx, "正在读取皮肤…")),
              b("div", ax, [
                j.value ? (ne(), re("button", {
                  key: 0,
                  class: "btn",
                  onClick: Z
                }, " 🔍 查看 / 下载皮肤 ")) : Be("", !0),
                i.value || K.value ? (ne(), re("button", {
                  key: 1,
                  class: "btn",
                  disabled: X.value,
                  title: K.value && ((ve = j.value) == null ? void 0 : ve.source) === "upload" ? "你已上传自定义皮肤，刷新不会覆盖它" : "重新从来源拉取该玩家的皮肤",
                  onClick: $
                }, ee(X.value ? "更新中…" : "🔄 更新此玩家皮肤"), 9, ox)) : Be("", !0),
                ut(B, {
                  class: "btn",
                  to: "/skins"
                }, {
                  default: is(() => [...R[23] || (R[23] = [
                    Ye("🖼 全服皮肤墙", -1)
                  ])]),
                  _: 1
                })
              ]),
              V.value ? (ne(), re("p", lx, ee(V.value), 1)) : oe.value ? (ne(), re("p", cx, ee(oe.value), 1)) : Be("", !0)
            ])
          ]),
          ut(Rd, {
            visible: W.value,
            name: h.value.name || "",
            "skin-url": ((Te = j.value) == null ? void 0 : Te.skinUrl) || "",
            model: ((je = j.value) == null ? void 0 : je.model) || "classic",
            source: ((it = j.value) == null ? void 0 : it.source) || "none",
            uuid: h.value.uuid,
            me: t.value,
            onClose: me
          }, null, 8, ["visible", "name", "skin-url", "model", "source", "uuid", "me"]),
          b("section", ux, [
            b("div", fx, [
              b("span", {
                class: at(["avatar skin-avatar", { "skin-avatar-click": !!j.value }]),
                style: jt({ background: Le(h.value.uuid) }),
                title: j.value ? "点击弹窗查看皮肤" : "",
                onClick: R[2] || (R[2] = (Ee) => j.value && Z())
              }, [
                j.value ? (ne(), Ur(lo, {
                  key: 0,
                  "skin-url": j.value.skinUrl,
                  model: j.value.model,
                  mode: "head",
                  size: 52,
                  alt: h.value.name
                }, null, 8, ["skin-url", "model", "alt"])) : (ne(), re(st, { key: 1 }, [
                  Ye(ee((h.value.name || "").slice(0, 1).toUpperCase()), 1)
                ], 64))
              ], 14, hx),
              b("div", dx, [
                b("h2", null, [
                  Ye(ee(h.value.name || "") + " ", 1),
                  h.value.opped ? (ne(), re("span", px, "OP")) : Be("", !0),
                  h.value.banned ? (ne(), re("span", mx, "已封禁")) : Be("", !0),
                  i.value && a.value === t.value ? (ne(), re("span", gx, "管理员")) : Be("", !0),
                  I.value ? (ne(), re("span", _x, "基岩版")) : Be("", !0)
                ]),
                b("p", vx, [
                  Ye(" 加入于 " + ee(k(((ct = m.value) == null ? void 0 : ct.first) || h.value.firstJoin || h.value.registered)) + " ", 1),
                  (Bt = m.value) != null && Bt.rank ? (ne(), re("span", xx, "第 " + ee(m.value.rank) + " 位", 1)) : Be("", !0),
                  Ye(" · 最近上线 " + ee(fe(h.value.lastSeen)) + " ", 1),
                  h.value.avgPing != null ? (ne(), re(st, { key: 1 }, [
                    Ye(" · 平均延迟 " + ee(h.value.avgPing) + " ms", 1)
                  ], 64)) : Be("", !0)
                ]),
                i.value ? (ne(), re("p", yx, [
                  b("code", {
                    class: "pf-uuid",
                    title: h.value.uuid
                  }, ee(ge.value ? ue(h.value.uuid) : h.value.uuid), 9, Mx),
                  b("button", {
                    class: "pf-eye",
                    type: "button",
                    title: ge.value ? "显示 UUID" : "隐藏 UUID",
                    "aria-label": ge.value ? "显示 UUID" : "隐藏 UUID",
                    onClick: R[3] || (R[3] = (Ee) => ge.value = !ge.value)
                  }, [
                    ge.value ? (ne(), re("svg", Ex, [...R[26] || (R[26] = [
                      b("path", { d: "M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" }, null, -1),
                      b("line", {
                        x1: "1",
                        y1: "1",
                        x2: "23",
                        y2: "23"
                      }, null, -1)
                    ])])) : (ne(), re("svg", Sx, [...R[25] || (R[25] = [
                      b("path", { d: "M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" }, null, -1),
                      b("circle", {
                        cx: "12",
                        cy: "12",
                        r: "3"
                      }, null, -1)
                    ])]))
                  ], 8, bx),
                  b("button", {
                    class: "pf-copy",
                    type: "button",
                    onClick: R[4] || (R[4] = (Ee) => Oe(h.value.uuid))
                  }, ee(ce.value === h.value.uuid ? "已复制" : "复制"), 1)
                ])) : Be("", !0)
              ])
            ]),
            b("dl", Tx, [
              b("div", Ax, [
                R[27] || (R[27] = b("dt", null, "游玩时长", -1)),
                b("dd", wx, ee(M(h.value.totalPlayMs)), 1)
              ]),
              b("div", Rx, [
                R[28] || (R[28] = b("dt", null, "总时长（分钟）", -1)),
                b("dd", Cx, ee(xe.value), 1)
              ]),
              b("div", Px, [
                R[29] || (R[29] = b("dt", null, "上线次数", -1)),
                b("dd", Lx, ee(h.value.sessionCount), 1)
              ]),
              b("div", Dx, [
                R[30] || (R[30] = b("dt", null, "平均每次", -1)),
                b("dd", null, ee(M(h.value.avgSessionMs)), 1)
              ]),
              b("div", Ix, [
                R[31] || (R[31] = b("dt", null, "AFK", -1)),
                b("dd", Ux, ee(M(h.value.afkMs)), 1)
              ]),
              b("div", Ox, [
                R[32] || (R[32] = b("dt", null, "击杀怪物", -1)),
                b("dd", Nx, ee(h.value.mobKills), 1)
              ]),
              b("div", Fx, [
                R[33] || (R[33] = b("dt", null, "死亡", -1)),
                b("dd", kx, ee(h.value.deaths), 1)
              ]),
              b("div", Bx, [
                R[34] || (R[34] = b("dt", null, "被踢", -1)),
                b("dd", null, ee(h.value.timesKicked), 1)
              ]),
              b("div", zx, [
                R[35] || (R[35] = b("dt", null, "活跃度", -1)),
                b("dd", null, ee(Y.value) + "%", 1)
              ])
            ])
          ]),
          h.value.worlds.length ? (ne(), re("section", Hx, [
            R[36] || (R[36] = b("h3", null, "世界时长分布", -1)),
            b("div", Gx, [
              (ne(!0), re(st, null, Gt(h.value.worlds, (Ee) => (ne(), re("div", {
                key: Ee.key,
                class: "bar-row"
              }, [
                b("span", Vx, ee(ui(U0)(Ee.key)), 1),
                b("span", Wx, [
                  b("span", {
                    class: "bar-fill",
                    style: jt({
                      width: ye(Ee.totalMs, h.value.worldTotalMs) + "%",
                      background: Se(Ee.key)
                    })
                  }, null, 4)
                ]),
                b("span", jx, ee(M(Ee.totalMs)), 1)
              ]))), 128))
            ])
          ])) : Be("", !0),
          b("section", Xx, [
            R[49] || (R[49] = b("h3", null, "客户端与身份", -1)),
            b("div", $x, [
              v.value.version ? (ne(), re("div", qx, [
                R[37] || (R[37] = b("dt", null, "客户端版本", -1)),
                b("dd", null, ee(v.value.version), 1)
              ])) : Be("", !0),
              v.value.protocolVersion ? (ne(), re("div", Yx, [
                R[38] || (R[38] = b("dt", null, "协议版本", -1)),
                b("dd", null, ee(v.value.protocolVersion), 1)
              ])) : Be("", !0),
              v.value.device ? (ne(), re("div", Kx, [
                R[39] || (R[39] = b("dt", null, "设备", -1)),
                b("dd", null, ee(v.value.device), 1)
              ])) : Be("", !0),
              v.value.languageCode ? (ne(), re("div", Zx, [
                R[40] || (R[40] = b("dt", null, "语言", -1)),
                b("dd", null, ee(v.value.languageCode), 1)
              ])) : Be("", !0),
              v.value.bedrockUsername ? (ne(), re("div", Jx, [
                R[41] || (R[41] = b("dt", null, "基岩 ID", -1)),
                b("dd", null, ee(v.value.bedrockUsername), 1)
              ])) : Be("", !0),
              v.value.javaUsername ? (ne(), re("div", Qx, [
                R[42] || (R[42] = b("dt", null, "Java 名", -1)),
                b("dd", null, ee(v.value.javaUsername), 1)
              ])) : Be("", !0),
              O.value ? (ne(), re("div", ey, [
                R[43] || (R[43] = b("dt", null, "家园", -1)),
                b("dd", null, ee(O.value) + " 个", 1)
              ])) : Be("", !0),
              v.value.balance ? (ne(), re("div", ty, [
                R[44] || (R[44] = b("dt", null, "南瓜币", -1)),
                b("dd", null, ee(v.value.balance), 1)
              ])) : Be("", !0),
              v.value.prefix || v.value.suffix ? (ne(), re("div", ny, [
                R[45] || (R[45] = b("dt", null, "前缀/后缀", -1)),
                b("dd", null, ee(E(v.value.prefix || "")) + ee(E(v.value.suffix || "")), 1)
              ])) : Be("", !0),
              b("div", iy, [
                R[47] || (R[47] = b("dt", null, "状态", -1)),
                b("dd", null, [
                  b("span", {
                    class: at(v.value.isMuted ? "c-red" : "c-green")
                  }, ee(v.value.isMuted ? "禁言中" : "正常"), 3),
                  R[46] || (R[46] = b("span", { class: "sep" }, "·", -1)),
                  b("span", {
                    class: at(v.value.isJailed ? "c-red" : "c-green")
                  }, ee(v.value.isJailed ? "关押中" : "自由"), 3)
                ])
              ])
            ]),
            h.value.groups.length ? (ne(), re("div", sy, [
              R[48] || (R[48] = b("span", { class: "group-label" }, "权限组", -1)),
              (ne(!0), re(st, null, Gt(h.value.groups, (Ee) => (ne(), re("span", {
                key: Ee,
                class: "chip small static"
              }, ee(Ee), 1))), 128))
            ])) : Be("", !0)
          ]),
          b("section", ry, [
            R[50] || (R[50] = b("h3", null, "南瓜币曲线", -1)),
            ut(Yv, {
              points: d.value,
              "asset-name": "南瓜币",
              "empty-text": p.value ? "南瓜币历史接口暂不可用（后端未部署新代码？）" : "暂无历史记录"
            }, null, 8, ["points", "empty-text"]),
            R[51] || (R[51] = b("p", { class: "bc-tip" }, " 分时曲线：橙黄虚线为累计均价，基准线（0%）取首次记录值。余额每次变动时记录一个采样点（每 15 秒检测一次），历史从今日起积累，越往后曲线越完整。 ", -1))
          ]),
          b("section", ay, [
            R[57] || (R[57] = hg('<h3 data-v-1b661a0e>南瓜币变化明细</h3><p class="ledger-tip" data-v-1b661a0e> 每笔余额变动按交易类型区分： <span class="ledger-type lt-add" data-v-1b661a0e>收入</span><span class="ledger-type lt-subtract" data-v-1b661a0e>支出</span><span class="ledger-type lt-set" data-v-1b661a0e>校正</span><span class="ledger-type lt-pay" data-v-1b661a0e>转账</span><span class="ledger-type lt-system" data-v-1b661a0e>其他</span> 。来源：Essentials 经济日志回填（精确类型）+ 15 秒一次的余额采样（涨记为收入、跌记为支出）。 </p>', 2)),
            b("div", oy, [
              b("div", ly, [
                R[52] || (R[52] = b("span", { class: "ls-label" }, "总收入", -1)),
                b("span", cy, "+" + ee(G(g.value.income)), 1)
              ]),
              b("div", uy, [
                R[53] || (R[53] = b("span", { class: "ls-label" }, "总支出", -1)),
                b("span", fy, "-" + ee(G(g.value.expense)), 1)
              ]),
              b("div", hy, [
                R[54] || (R[54] = b("span", { class: "ls-label" }, "净变化", -1)),
                b("span", {
                  class: at([
                    "ls-val",
                    g.value.net > 0 ? "up" : g.value.net < 0 ? "down" : ""
                  ])
                }, ee(g.value.net > 0 ? "+" : "") + ee(G(g.value.net)), 3)
              ]),
              b("div", dy, [
                R[55] || (R[55] = b("span", { class: "ls-label" }, "收支笔数", -1)),
                b("span", py, ee(g.value.trades), 1)
              ])
            ]),
            T.value ? (ne(), re("div", my, [...R[56] || (R[56] = [
              b("p", { class: "state-err" }, "南瓜币明细接口暂不可用（后端未部署新代码？）", -1)
            ])])) : y.value.length ? (ne(), re("div", vy, [
              (ne(!0), re(st, null, Gt(y.value, (Ee, At) => (ne(), re("div", {
                key: At,
                class: "ledger-row"
              }, [
                b("span", {
                  class: at(["ledger-type", A(Ee.type).cls])
                }, ee(A(Ee.type).label), 3),
                b("span", {
                  class: at(["ledger-amount", S(Ee.amount)])
                }, ee(Ee.amount > 0 ? "+" : "") + ee(G(Ee.amount)), 3),
                b("span", xy, "余 " + ee(G(Ee.balance)), 1),
                b("span", yy, ee(k(Ee.t)) + " " + ee(pe(Ee.t)), 1),
                Ee.counterpart ? (ne(), re("span", My, "↔ " + ee(Ee.counterpart), 1)) : Be("", !0),
                Ee.note ? (ne(), re("span", by, "备注：" + ee(Ee.note), 1)) : Be("", !0)
              ]))), 128))
            ])) : (ne(), re("div", gy, [
              b("p", _y, ee(P.value ? "暂无变化记录" : "南瓜币还没有发生过变动，明细从第一次收支开始积累"), 1)
            ]))
          ]),
          h.value.sessions.length ? (ne(), re("section", Sy, [
            R[58] || (R[58] = b("h3", null, "最近上线", -1)),
            b("div", Ey, [
              (ne(!0), re(st, null, Gt(h.value.sessions, (Ee, At) => (ne(), re("div", {
                key: At,
                class: "sess-row"
              }, [
                b("span", Ty, ee(k(Ee.start)), 1),
                b("span", Ay, ee(pe(Ee.start)), 1),
                b("span", wy, ee(M(Ee.durationMs)), 1),
                b("span", Ry, [
                  Ye("击杀 " + ee(Ee.mobKills) + " · 死亡 " + ee(Ee.deaths), 1),
                  Ee.afkMs > 0 ? (ne(), re(st, { key: 0 }, [
                    Ye(" · AFK " + ee(M(Ee.afkMs)), 1)
                  ], 64)) : Be("", !0)
                ])
              ]))), 128))
            ])
          ])) : Be("", !0),
          h.value.kills.length ? (ne(), re("section", Cy, [
            R[63] || (R[63] = b("h3", null, "最近击杀", -1)),
            b("div", Py, [
              (ne(!0), re(st, null, Gt(h.value.kills, (Ee, At) => (ne(), re("div", {
                key: At,
                class: "kill-row"
              }, [
                b("span", Ly, ee(k(Ee.date)) + " " + ee(pe(Ee.date)), 1),
                Ee.victimName ? (ne(), re("span", Dy, [
                  R[59] || (R[59] = Ye("用 ", -1)),
                  b("b", null, ee(Ee.weapon), 1),
                  R[60] || (R[60] = Ye(" 击败了 ", -1)),
                  b("b", null, ee(Ee.victimName), 1)
                ])) : (ne(), re("span", Iy, [
                  R[61] || (R[61] = Ye("用 ", -1)),
                  b("b", null, ee(Ee.weapon), 1),
                  R[62] || (R[62] = Ye(" 完成了一次击败", -1))
                ]))
              ]))), 128))
            ])
          ])) : Be("", !0),
          h.value.nicknames.length ? (ne(), re("section", Uy, [
            R[64] || (R[64] = b("h3", null, "用过的名字", -1)),
            b("div", Oy, [
              (ne(!0), re(st, null, Gt(q.value, (Ee, At) => (ne(), re("span", {
                key: At,
                class: "chip small static"
              }, ee(Ee), 1))), 128))
            ])
          ])) : Be("", !0)
        ], 64)) : Be("", !0),
        t.value && l.value === "list" ? (ne(), re("section", Ny, [
          ut(mc, {
            active: "list",
            admin: i.value
          }, null, 8, ["admin"]),
          b("div", Fy, [
            b("h3", null, [
              R[65] || (R[65] = Ye(" 全部玩家 ", -1)),
              N.value ? (ne(), re("span", ky, ee(N.value.length), 1)) : Be("", !0)
            ]),
            Ws(b("input", {
              "onUpdate:modelValue": R[5] || (R[5] = (Ee) => we.value = Ee),
              class: "plist-filter",
              placeholder: "搜索玩家名字"
            }, null, 512), [
              [Il, we.value]
            ])
          ]),
          b("div", null, [
            te.value === "loading" ? (ne(), re("div", By, [...R[66] || (R[66] = [
              b("div", {
                class: "spinner",
                "aria-hidden": "true"
              }, null, -1),
              b("p", { class: "state-msg" }, "正在读取玩家列表…", -1)
            ])])) : te.value === "error" ? (ne(), re("div", zy, [
              b("p", Hy, ee(_e.value), 1),
              b("button", {
                class: "chip small",
                onClick: De
              }, "重试")
            ])) : Ue.value.length ? (ne(), re("div", Vy, [
              b("div", Wy, [
                R[75] || (R[75] = b("span", { class: "ph-no" }, "#", -1)),
                R[76] || (R[76] = b("span", { class: "ph-spacer" }, null, -1)),
                b("button", {
                  class: at(["ph-cell", { active: z.value === "name" }]),
                  onClick: R[6] || (R[6] = (Ee) => le("name"))
                }, [
                  R[68] || (R[68] = Ye(" 玩家", -1)),
                  b("span", {
                    class: at(["ph-arrow", { active: z.value === "name" }])
                  }, ee(Re("name")), 3)
                ], 2),
                b("button", {
                  class: at(["ph-cell ph-hide-mobile", { active: z.value === "uuid" }]),
                  onClick: R[7] || (R[7] = (Ee) => le("uuid"))
                }, [
                  R[69] || (R[69] = Ye(" UUID", -1)),
                  b("span", {
                    class: at(["ph-arrow", { active: z.value === "uuid" }])
                  }, ee(Re("uuid")), 3)
                ], 2),
                b("button", {
                  class: at(["ph-cell ph-hide-mobile", { active: z.value === "totalPlayMs" }]),
                  onClick: R[8] || (R[8] = (Ee) => le("totalPlayMs"))
                }, [
                  R[70] || (R[70] = Ye(" 游玩时长", -1)),
                  b("span", {
                    class: at(["ph-arrow", { active: z.value === "totalPlayMs" }])
                  }, ee(Re("totalPlayMs")), 3)
                ], 2),
                b("button", {
                  class: at(["ph-cell ph-hide-mobile", { active: z.value === "sessionCount" }]),
                  onClick: R[9] || (R[9] = (Ee) => le("sessionCount"))
                }, [
                  R[71] || (R[71] = Ye(" 上线次数", -1)),
                  b("span", {
                    class: at(["ph-arrow", { active: z.value === "sessionCount" }])
                  }, ee(Re("sessionCount")), 3)
                ], 2),
                b("button", {
                  class: at(["ph-cell ph-hide-mobile", { active: z.value === "lastSeen" }]),
                  onClick: R[10] || (R[10] = (Ee) => le("lastSeen"))
                }, [
                  R[72] || (R[72] = Ye(" 最近上线", -1)),
                  b("span", {
                    class: at(["ph-arrow", { active: z.value === "lastSeen" }])
                  }, ee(Re("lastSeen")), 3)
                ], 2),
                b("button", {
                  class: at(["ph-cell ph-hide-mobile", { active: z.value === "joinFirst" }]),
                  onClick: R[11] || (R[11] = (Ee) => le("joinFirst"))
                }, [
                  R[73] || (R[73] = Ye(" 加入时间", -1)),
                  b("span", {
                    class: at(["ph-arrow", { active: z.value === "joinFirst" }])
                  }, ee(Re("joinFirst")), 3)
                ], 2),
                b("button", {
                  class: at(["ph-cell ph-hide-mobile", { active: z.value === "balance" }]),
                  onClick: R[12] || (R[12] = (Ee) => le("balance"))
                }, [
                  R[74] || (R[74] = Ye(" 南瓜币", -1)),
                  b("span", {
                    class: at(["ph-arrow", { active: z.value === "balance" }])
                  }, ee(Re("balance")), 3)
                ], 2),
                R[77] || (R[77] = b("span", { class: "ph-spacer" }, null, -1))
              ]),
              (ne(!0), re(st, null, Gt(Pe.value, (Ee, At) => (ne(), re("button", {
                key: Ee.uuid,
                class: "plist-row",
                onClick: (Ot) => Ae(Ee.uuid)
              }, [
                b("span", Xy, ee(At + 1), 1),
                b("span", {
                  class: "avatar sm",
                  style: jt({ background: Le(Ee.uuid) })
                }, ee((Ee.name || "").slice(0, 1).toUpperCase()), 5),
                b("span", $y, [
                  Ye(ee(Ee.name) + " ", 1),
                  Ee.opped ? (ne(), re("span", qy, "OP")) : Be("", !0),
                  Ee.banned ? (ne(), re("span", Yy, "已封禁")) : Be("", !0)
                ]),
                b("span", {
                  class: "pr-stat pr-uuid ph-hide-mobile",
                  title: Ee.uuid,
                  onClick: Fs((Ot) => Oe(Ee.uuid), ["stop"])
                }, ee(Ee.uuid), 9, Ky),
                b("span", Zy, ee(M(Ee.totalPlayMs)), 1),
                b("span", Jy, ee(Ee.sessionCount) + " 次", 1),
                b("span", Qy, ee(fe(Ee.lastSeen)), 1),
                b("span", {
                  class: "pr-stat ph-hide-mobile",
                  title: Ee.joinSource === "snapshot" ? "取自服务端首次进服记录" : "取自 Plan 注册时间"
                }, [
                  Ye(ee(k(Ee.joinFirst || 0)) + " ", 1),
                  Ee.joinRank ? (ne(), re("span", tM, "#" + ee(Ee.joinRank), 1)) : Be("", !0)
                ], 8, eM),
                b("span", nM, ee(Ee.balance != null ? Number(Ee.balance).toLocaleString("zh-CN") : "—"), 1),
                R[78] || (R[78] = b("span", { class: "pr-arrow" }, "→", -1))
              ], 8, jy))), 128))
            ])) : (ne(), re("div", Gy, [...R[67] || (R[67] = [
              b("p", { class: "state-msg" }, "没有匹配的玩家", -1)
            ])]))
          ])
        ])) : Be("", !0)
      ]);
    };
  }
}), sM = /* @__PURE__ */ yi(iM, [["__scopeId", "data-v-1b661a0e"]]), rM = /* @__PURE__ */ Object.freeze(/* @__PURE__ */ Object.defineProperty({
  __proto__: null,
  default: sM
}, Symbol.toStringTag, { value: "Module" })), aM = { class: "container" }, oM = { class: "sk-panel" }, lM = { class: "stats" }, cM = { class: "stat" }, uM = { class: "c-yellow" }, fM = { class: "stat" }, hM = { class: "c-green" }, dM = { class: "stat" }, pM = { class: "c-pink" }, mM = { class: "stat" }, gM = { class: "c-blue" }, _M = { class: "stat" }, vM = { class: "c-purple" }, xM = { class: "toolbar" }, yM = { class: "chk" }, MM = ["disabled"], bM = {
  key: 0,
  class: "sync-tip"
}, SM = {
  key: 1,
  class: "muted"
}, EM = {
  key: 2,
  class: "empty"
}, TM = {
  key: 3,
  class: "skin-grid"
}, AM = ["onClick"], wM = { class: "scard-art" }, RM = ["title"], CM = { class: "scard-foot" }, PM = ["title"], LM = /* @__PURE__ */ jn({
  __name: "Skins",
  setup(n) {
    const e = /* @__PURE__ */ ke([]), t = /* @__PURE__ */ ke(0), i = /* @__PURE__ */ ke(0), s = /* @__PURE__ */ ke(0), r = /* @__PURE__ */ ke(0), o = /* @__PURE__ */ ke(!1), a = /* @__PURE__ */ ke(""), l = /* @__PURE__ */ ke(!1), c = /* @__PURE__ */ ke(null), u = /* @__PURE__ */ ke(!1), f = ze(
      () => e.value.filter((y) => y.source === "upload").length
    ), h = ze(() => {
      const y = a.value.trim().toLowerCase();
      return e.value.filter((g) => l.value && g.source === "none" ? !1 : !y || g.name.toLowerCase().includes(y));
    });
    function m(y) {
      return y === "upload" ? "自定义" : y === "bedrock" ? "基岩" : y === "auto" ? "正版" : "默认";
    }
    function x(y) {
      return { path: "/players", query: { name: y } };
    }
    async function _() {
      o.value = !0;
      try {
        const y = await cn.getSkins();
        e.value = y.players || [], t.value = y.total ?? e.value.length, i.value = y.real ?? 0, s.value = y.pending ?? 0, r.value = y.totalSkins ?? 0;
      } catch (y) {
        console.warn("皮肤接口不可用：", y);
      } finally {
        o.value = !1;
      }
    }
    function d(y) {
      c.value = y;
    }
    function p() {
      c.value = null;
    }
    return nr(async () => {
      try {
        await qs.refresh();
      } catch {
      }
      u.value = qs.loggedIn, _();
    }), (y, g) => {
      var P, D, A, G, S;
      const T = Gr("router-link");
      return ne(), re("div", aM, [
        ut(mc, {
          active: "skins",
          admin: u.value
        }, null, 8, ["admin"]),
        b("section", oM, [
          g[8] || (g[8] = b("span", {
            class: "tape tape--yellow",
            "aria-hidden": "true"
          }, null, -1)),
          g[9] || (g[9] = b("div", { class: "sk-panel-main" }, [
            b("h1", { class: "sk-title" }, "玩家皮肤墙"),
            b("p", { class: "sk-sub" }, "服里每个人的方块脸，一张墙贴完")
          ], -1)),
          b("dl", lM, [
            b("div", cM, [
              g[3] || (g[3] = b("dt", null, "玩家", -1)),
              b("dd", uM, ee(t.value), 1)
            ]),
            b("div", fM, [
              g[4] || (g[4] = b("dt", null, "真皮肤", -1)),
              b("dd", hM, ee(i.value), 1)
            ]),
            b("div", dM, [
              g[5] || (g[5] = b("dt", null, "自定义", -1)),
              b("dd", pM, ee(f.value), 1)
            ]),
            b("div", mM, [
              g[6] || (g[6] = b("dt", null, "默认", -1)),
              b("dd", gM, ee(Math.max(0, t.value - i.value)), 1)
            ]),
            b("div", _M, [
              g[7] || (g[7] = b("dt", null, "皮肤总数", -1)),
              b("dd", vM, ee(r.value), 1)
            ])
          ])
        ]),
        b("div", xM, [
          Ws(b("input", {
            "onUpdate:modelValue": g[0] || (g[0] = (w) => a.value = w),
            class: "input",
            placeholder: "搜索玩家名…",
            onKeyup: pd((w) => {
            }, ["enter"])
          }, null, 544), [
            [Il, a.value]
          ]),
          b("label", yM, [
            Ws(b("input", {
              type: "checkbox",
              "onUpdate:modelValue": g[1] || (g[1] = (w) => l.value = w)
            }, null, 512), [
              [$g, l.value]
            ]),
            g[10] || (g[10] = Ye(" 只看有真皮肤的 ", -1))
          ]),
          g[11] || (g[11] = b("span", { class: "toolbar-gap" }, null, -1)),
          b("button", {
            class: "btn",
            disabled: o.value,
            onClick: _
          }, ee(o.value ? "读取中…" : "刷新"), 9, MM)
        ]),
        !o.value && s.value ? (ne(), re("p", bM, " 💾 还有 " + ee(s.value) + " 位玩家没进本地皮肤库，冷启动后会分批补上；已入库的皮肤由每天 8:00 统一检查更新 ", 1)) : Be("", !0),
        o.value ? (ne(), re("p", SM, "加载中…")) : h.value.length ? (ne(), re("div", TM, [
          (ne(!0), re(st, null, Gt(h.value, (w) => (ne(), re("article", {
            key: w.name,
            class: "scard",
            onClick: (j) => d(w)
          }, [
            b("div", wM, [
              ut(lo, {
                "skin-url": w.skinUrl,
                model: w.model,
                size: 64,
                alt: w.name
              }, null, 8, ["skin-url", "model", "alt"]),
              (w.count || 0) > 1 ? (ne(), re("span", {
                key: 0,
                class: at(["scard-count", w.source]),
                title: `累计 ${w.count} 张皮肤（含历史版本）`
              }, ee(w.count), 11, RM)) : Be("", !0)
            ]),
            b("div", CM, [
              u.value ? (ne(), Ur(T, {
                key: 0,
                class: "scard-name link",
                to: x(w.name),
                title: `前往 ${w.name} 的玩家主页`,
                onClick: g[2] || (g[2] = Fs(() => {
                }, ["stop"]))
              }, {
                default: is(() => [
                  Ye(ee(w.name), 1)
                ]),
                _: 2
              }, 1032, ["to", "title"])) : (ne(), re("b", {
                key: 1,
                class: "scard-name",
                title: w.name
              }, ee(w.name), 9, PM)),
              b("span", {
                class: at(["tag", w.source])
              }, ee(m(w.source)), 3)
            ])
          ], 8, AM))), 128))
        ])) : (ne(), re("div", EM, "没有匹配的玩家皮肤。")),
        ut(Rd, {
          visible: !!c.value,
          name: ((P = c.value) == null ? void 0 : P.name) || "",
          "skin-url": ((D = c.value) == null ? void 0 : D.skinUrl) || "",
          model: ((A = c.value) == null ? void 0 : A.model) || "classic",
          source: ((G = c.value) == null ? void 0 : G.source) || "none",
          "history-key": ((S = c.value) == null ? void 0 : S.key) || "",
          "show-player-link": u.value,
          onClose: p
        }, null, 8, ["visible", "name", "skin-url", "model", "source", "history-key", "show-player-link"])
      ]);
    };
  }
}), DM = /* @__PURE__ */ yi(LM, [["__scopeId", "data-v-5dfa90df"]]), IM = /* @__PURE__ */ Object.freeze(/* @__PURE__ */ Object.defineProperty({
  __proto__: null,
  default: DM
}, Symbol.toStringTag, { value: "Module" })), UM = { class: "container" }, OM = { class: "card ja-hero" }, NM = {
  key: 0,
  class: "ja-stats"
}, FM = {
  key: 1,
  class: "ja-note"
}, kM = {
  key: 0,
  class: "card ja-state"
}, BM = {
  key: 1,
  class: "card ja-state ja-err"
}, zM = { class: "card ja-card" }, HM = { class: "bars" }, GM = { class: "bar-val" }, VM = { class: "bar-stack" }, WM = { class: "bar-lab" }, jM = { class: "ja-foot" }, XM = { class: "card ja-card" }, $M = { class: "hours" }, qM = ["title"], YM = {
  key: 0,
  class: "hour-lab"
}, KM = { class: "card ja-card" }, ZM = { class: "ja-hint" }, JM = { class: "rlab" }, QM = { class: "rtrack" }, eb = { class: "rval" }, tb = { class: "card ja-card" }, nb = { class: "ja-table" }, ib = { class: "card ja-card" }, sb = { class: "ja-table" }, rb = /* @__PURE__ */ jn({
  __name: "JoinAnalysis",
  setup(n) {
    const e = /* @__PURE__ */ ke(!1), t = /* @__PURE__ */ ke(!0), i = /* @__PURE__ */ ke(""), s = /* @__PURE__ */ ke(null);
    nr(async () => {
      try {
        await qs.refresh();
      } catch {
      }
      e.value = qs.loggedIn;
      try {
        s.value = await cn.getJoinOverview();
      } catch (_) {
        i.value = (_ == null ? void 0 : _.message) || "加入时间数据读取失败";
      } finally {
        t.value = !1;
      }
    });
    const r = ze(() => {
      var _;
      return Math.max(1, ...(((_ = s.value) == null ? void 0 : _.monthly) || []).map((d) => d.real + d.bots));
    }), o = ze(() => {
      var _;
      return Math.max(1, ...((_ = s.value) == null ? void 0 : _.hourly) || [1]);
    }), a = ze(() => {
      var _;
      return Math.max(1, ...(((_ = s.value) == null ? void 0 : _.retention) || []).map((d) => d.count));
    });
    function l(_) {
      return `${Math.round(_ / r.value * 150)}px`;
    }
    function c(_) {
      return `${Math.max(2, Math.round(_ / o.value * 96))}px`;
    }
    function u(_) {
      return `${_ / a.value * 100}%`;
    }
    function f(_, d) {
      return d ? Math.round(_ / d * 100) : 0;
    }
    function h(_) {
      return Number(_ || 0).toLocaleString("zh-CN");
    }
    function m(_) {
      return _ === "bedrock" ? "基岩版" : _ === "offline" ? "离线" : "Java";
    }
    function x(_) {
      if (!_) return "—";
      const d = new Date(_), p = (y) => String(y).padStart(2, "0");
      return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
    }
    return (_, d) => {
      var p;
      return ne(), re("div", UM, [
        ut(mc, {
          active: "join",
          admin: e.value
        }, null, 8, ["admin"]),
        b("section", OM, [
          d[5] || (d[5] = b("h1", null, "玩家加入时间", -1)),
          d[6] || (d[6] = b("p", { class: "ja-sub" }, " 从服务端首次进服记录算起，看看谁来过、什么时候来、留下了多久 ", -1)),
          s.value ? (ne(), re("dl", NM, [
            b("div", null, [
              d[0] || (d[0] = b("dt", null, "开服天数", -1)),
              b("dd", null, ee(s.value.serverDays) + " 天", 1)
            ]),
            b("div", null, [
              d[1] || (d[1] = b("dt", null, "累计玩家", -1)),
              b("dd", null, ee(h(s.value.totalPlayers)) + " 人", 1)
            ]),
            b("div", null, [
              d[2] || (d[2] = b("dt", null, "本月新增", -1)),
              b("dd", null, ee(h(s.value.thisMonth)) + " 人", 1)
            ]),
            b("div", null, [
              d[3] || (d[3] = b("dt", null, "累计时长", -1)),
              b("dd", null, ee(h(Math.round(s.value.stats.totalHours))) + " h", 1)
            ])
          ])) : Be("", !0),
          s.value ? (ne(), re("p", FM, [
            Ye(" 开服于 " + ee(x(s.value.openedAt)) + "　·　历史玩家取 playerdata 的 firstPlayed， 之后有 ", 1),
            b("strong", null, ee(s.value.liveNew), 1),
            d[4] || (d[4] = Ye(" 位新玩家由 Plan 自动补齐 ", -1))
          ])) : Be("", !0)
        ]),
        t.value ? (ne(), re("div", kM, "正在读取加入时间数据…")) : i.value ? (ne(), re("div", BM, ee(i.value), 1)) : s.value ? (ne(), re(st, { key: 2 }, [
          b("section", zM, [
            d[7] || (d[7] = b("h2", null, "每月新增玩家", -1)),
            d[8] || (d[8] = b("p", { class: "ja-hint" }, "绿色为真人，橙色是同期识别出的压测号 / 测试小号；柱顶数字为真人新增。", -1)),
            b("div", HM, [
              (ne(!0), re(st, null, Gt(s.value.monthly, (y) => (ne(), re("div", {
                key: y.month,
                class: "bar-col"
              }, [
                b("span", GM, ee(y.real), 1),
                b("div", VM, [
                  b("i", {
                    class: "bar bots",
                    style: jt({ height: l(y.bots) })
                  }, null, 4),
                  b("i", {
                    class: "bar real",
                    style: jt({ height: l(y.real) })
                  }, null, 4)
                ]),
                b("span", WM, ee(y.month.slice(5)) + "月", 1)
              ]))), 128))
            ]),
            b("p", jM, "累计 " + ee((p = s.value.monthly[s.value.monthly.length - 1]) == null ? void 0 : p.cumulative) + " 人", 1)
          ]),
          b("section", XM, [
            d[9] || (d[9] = b("h2", null, "大家第一次进来是几点", -1)),
            d[10] || (d[10] = b("p", { class: "ja-hint" }, "19 点和 23 点是双高峰，放学下班后与睡前是拉新的黄金时段。", -1)),
            b("div", $M, [
              (ne(!0), re(st, null, Gt(s.value.hourly, (y, g) => (ne(), re("div", {
                key: g,
                class: "hour-col",
                title: `${g} 点 · ${y} 人`
              }, [
                b("i", {
                  class: at(["hour-bar", { peak: y >= o.value * 0.7 }]),
                  style: jt({ height: c(y) })
                }, null, 6),
                g % 3 === 0 ? (ne(), re("span", YM, ee(g), 1)) : Be("", !0)
              ], 8, qM))), 128))
            ])
          ]),
          b("section", KM, [
            d[11] || (d[11] = b("h2", null, "留存结构", -1)),
            b("p", ZM, " 按累计游玩时长分层。" + ee(s.value.stats.core) + " 位核心玩家（≥50 h）撑起了绝大部分在线时长。 ", 1),
            (ne(!0), re(st, null, Gt(s.value.retention, (y) => (ne(), re("div", {
              key: y.label,
              class: "rrow"
            }, [
              b("span", JM, ee(y.label), 1),
              b("span", QM, [
                b("i", {
                  style: jt({ width: u(y.count) })
                }, null, 4)
              ]),
              b("span", eb, ee(y.count) + " 人", 1)
            ]))), 128))
          ]),
          b("section", tb, [
            d[13] || (d[13] = b("h2", null, "各月来的人现在还在吗", -1)),
            d[14] || (d[14] = b("p", { class: "ja-hint" }, "「30 天存活」= 最近 30 天内登录过；「玩够 5h」= 真正上过手。", -1)),
            b("table", nb, [
              d[12] || (d[12] = b("thead", null, [
                b("tr", null, [
                  b("th", null, "加入月份"),
                  b("th", null, "新增"),
                  b("th", null, "30 天存活"),
                  b("th", null, "存活率"),
                  b("th", null, "≥5h"),
                  b("th", null, "上手率")
                ])
              ], -1)),
              b("tbody", null, [
                (ne(!0), re(st, null, Gt(s.value.cohort, (y) => (ne(), re("tr", {
                  key: y.month
                }, [
                  b("td", null, ee(y.month), 1),
                  b("td", null, ee(y.total), 1),
                  b("td", null, ee(y.alive30), 1),
                  b("td", null, ee(f(y.alive30, y.total)) + "%", 1),
                  b("td", null, ee(y.engaged), 1),
                  b("td", null, ee(f(y.engaged, y.total)) + "%", 1)
                ]))), 128))
              ])
            ])
          ]),
          b("section", ib, [
            d[16] || (d[16] = b("h2", null, "最早加入的 20 位", -1)),
            b("table", sb, [
              d[15] || (d[15] = b("thead", null, [
                b("tr", null, [
                  b("th", null, "#"),
                  b("th", null, "玩家"),
                  b("th", null, "首次加入"),
                  b("th", null, "平台"),
                  b("th", null, "累计时长")
                ])
              ], -1)),
              b("tbody", null, [
                (ne(!0), re(st, null, Gt(s.value.elders, (y, g) => (ne(), re("tr", {
                  key: y.name + g
                }, [
                  b("td", null, ee(g + 1), 1),
                  b("td", null, ee(y.name), 1),
                  b("td", null, ee(x(y.first)), 1),
                  b("td", null, ee(m(y.geo)), 1),
                  b("td", null, ee(h(Math.round(y.playHours))) + " h", 1)
                ]))), 128))
              ])
            ]),
            d[17] || (d[17] = b("p", { class: "ja-foot ja-source" }, [
              Ye(" 数据来源：服务端 "),
              b("code", null, "world/players/data/*.dat"),
              Ye(" 的 "),
              b("code", null, "bukkit.firstPlayed"),
              Ye("； 同一人的多个 UUID 已归并，压测号与测试小号不计入元老编号。 ")
            ], -1))
          ])
        ], 64)) : Be("", !0)
      ]);
    };
  }
}), ab = /* @__PURE__ */ yi(rb, [["__scopeId", "data-v-802ccb87"]]), ob = /* @__PURE__ */ Object.freeze(/* @__PURE__ */ Object.defineProperty({
  __proto__: null,
  default: ab
}, Symbol.toStringTag, { value: "Module" }));
/**
 * @license
 * Copyright 2010-2023 Three.js Authors
 * SPDX-License-Identifier: MIT
 */
const gc = "156", hs = { ROTATE: 0, DOLLY: 1, PAN: 2 }, ds = { ROTATE: 0, PAN: 1, DOLLY_PAN: 2, DOLLY_ROTATE: 3 }, lb = 0, Su = 1, cb = 2, Cd = 1, ub = 2, ni = 3, Vn = 0, rn = 1, yn = 2, hi = 0, Hs = 1, Eu = 2, Tu = 3, Au = 4, fb = 5, Ns = 100, hb = 101, db = 102, wu = 103, Ru = 104, pb = 200, mb = 201, gb = 202, _b = 203, Pd = 204, Ld = 205, vb = 206, xb = 207, yb = 208, Mb = 209, bb = 210, Sb = 0, Eb = 1, Tb = 2, Bl = 3, Ab = 4, wb = 5, Rb = 6, Cb = 7, Dd = 0, Pb = 1, Lb = 2, Oi = 0, Db = 1, Ib = 2, Ub = 3, Ob = 4, Nb = 5, Id = 300, Ys = 301, Ks = 302, ja = 303, zl = 304, co = 306, Hl = 1e3, wn = 1001, Gl = 1002, xt = 1003, Cu = 1004, Ho = 1005, vn = 1006, Fb = 1007, kr = 1008, Ni = 1009, kb = 1010, Bb = 1011, _c = 1012, Ud = 1013, Li = 1014, li = 1015, Zs = 1016, Od = 1017, Nd = 1018, rs = 1020, zb = 1021, Rn = 1023, Hb = 1024, Gb = 1025, as = 1026, Js = 1027, Vb = 1028, Fd = 1029, Wb = 1030, kd = 1031, Bd = 1033, Go = 33776, Vo = 33777, Wo = 33778, jo = 33779, Pu = 35840, Lu = 35841, Du = 35842, Iu = 35843, jb = 36196, Uu = 37492, Ou = 37496, Nu = 37808, Fu = 37809, ku = 37810, Bu = 37811, zu = 37812, Hu = 37813, Gu = 37814, Vu = 37815, Wu = 37816, ju = 37817, Xu = 37818, $u = 37819, qu = 37820, Yu = 37821, Xo = 36492, Ku = 36494, Zu = 36495, Xb = 36283, Ju = 36284, Qu = 36285, ef = 36286, zd = 3e3, os = 3001, $b = 3200, qb = 3201, Hd = 0, Yb = 1, ls = "", _t = "srgb", Wn = "srgb-linear", uo = "display-p3", $o = 7680, Kb = 519, Zb = 512, Jb = 513, Qb = 514, eS = 515, tS = 516, nS = 517, iS = 518, sS = 519, Vl = 35044, tf = "300 es", Wl = 1035, ci = 2e3, Xa = 2001;
class cs {
  addEventListener(e, t) {
    this._listeners === void 0 && (this._listeners = {});
    const i = this._listeners;
    i[e] === void 0 && (i[e] = []), i[e].indexOf(t) === -1 && i[e].push(t);
  }
  hasEventListener(e, t) {
    if (this._listeners === void 0) return !1;
    const i = this._listeners;
    return i[e] !== void 0 && i[e].indexOf(t) !== -1;
  }
  removeEventListener(e, t) {
    if (this._listeners === void 0) return;
    const s = this._listeners[e];
    if (s !== void 0) {
      const r = s.indexOf(t);
      r !== -1 && s.splice(r, 1);
    }
  }
  dispatchEvent(e) {
    if (this._listeners === void 0) return;
    const i = this._listeners[e.type];
    if (i !== void 0) {
      e.target = this;
      const s = i.slice(0);
      for (let r = 0, o = s.length; r < o; r++)
        s[r].call(this, e);
      e.target = null;
    }
  }
}
const zt = ["00", "01", "02", "03", "04", "05", "06", "07", "08", "09", "0a", "0b", "0c", "0d", "0e", "0f", "10", "11", "12", "13", "14", "15", "16", "17", "18", "19", "1a", "1b", "1c", "1d", "1e", "1f", "20", "21", "22", "23", "24", "25", "26", "27", "28", "29", "2a", "2b", "2c", "2d", "2e", "2f", "30", "31", "32", "33", "34", "35", "36", "37", "38", "39", "3a", "3b", "3c", "3d", "3e", "3f", "40", "41", "42", "43", "44", "45", "46", "47", "48", "49", "4a", "4b", "4c", "4d", "4e", "4f", "50", "51", "52", "53", "54", "55", "56", "57", "58", "59", "5a", "5b", "5c", "5d", "5e", "5f", "60", "61", "62", "63", "64", "65", "66", "67", "68", "69", "6a", "6b", "6c", "6d", "6e", "6f", "70", "71", "72", "73", "74", "75", "76", "77", "78", "79", "7a", "7b", "7c", "7d", "7e", "7f", "80", "81", "82", "83", "84", "85", "86", "87", "88", "89", "8a", "8b", "8c", "8d", "8e", "8f", "90", "91", "92", "93", "94", "95", "96", "97", "98", "99", "9a", "9b", "9c", "9d", "9e", "9f", "a0", "a1", "a2", "a3", "a4", "a5", "a6", "a7", "a8", "a9", "aa", "ab", "ac", "ad", "ae", "af", "b0", "b1", "b2", "b3", "b4", "b5", "b6", "b7", "b8", "b9", "ba", "bb", "bc", "bd", "be", "bf", "c0", "c1", "c2", "c3", "c4", "c5", "c6", "c7", "c8", "c9", "ca", "cb", "cc", "cd", "ce", "cf", "d0", "d1", "d2", "d3", "d4", "d5", "d6", "d7", "d8", "d9", "da", "db", "dc", "dd", "de", "df", "e0", "e1", "e2", "e3", "e4", "e5", "e6", "e7", "e8", "e9", "ea", "eb", "ec", "ed", "ee", "ef", "f0", "f1", "f2", "f3", "f4", "f5", "f6", "f7", "f8", "f9", "fa", "fb", "fc", "fd", "fe", "ff"], Pa = Math.PI / 180, jl = 180 / Math.PI;
function Fi() {
  const n = Math.random() * 4294967295 | 0, e = Math.random() * 4294967295 | 0, t = Math.random() * 4294967295 | 0, i = Math.random() * 4294967295 | 0;
  return (zt[n & 255] + zt[n >> 8 & 255] + zt[n >> 16 & 255] + zt[n >> 24 & 255] + "-" + zt[e & 255] + zt[e >> 8 & 255] + "-" + zt[e >> 16 & 15 | 64] + zt[e >> 24 & 255] + "-" + zt[t & 63 | 128] + zt[t >> 8 & 255] + "-" + zt[t >> 16 & 255] + zt[t >> 24 & 255] + zt[i & 255] + zt[i >> 8 & 255] + zt[i >> 16 & 255] + zt[i >> 24 & 255]).toLowerCase();
}
function tn(n, e, t) {
  return Math.max(e, Math.min(t, n));
}
function rS(n, e) {
  return (n % e + e) % e;
}
function qo(n, e, t) {
  return (1 - t) * n + t * e;
}
function nf(n) {
  return (n & n - 1) === 0 && n !== 0;
}
function Xl(n) {
  return Math.pow(2, Math.floor(Math.log(n) / Math.LN2));
}
function oi(n, e) {
  switch (e.constructor) {
    case Float32Array:
      return n;
    case Uint32Array:
      return n / 4294967295;
    case Uint16Array:
      return n / 65535;
    case Uint8Array:
      return n / 255;
    case Int32Array:
      return Math.max(n / 2147483647, -1);
    case Int16Array:
      return Math.max(n / 32767, -1);
    case Int8Array:
      return Math.max(n / 127, -1);
    default:
      throw new Error("Invalid component type.");
  }
}
function ht(n, e) {
  switch (e.constructor) {
    case Float32Array:
      return n;
    case Uint32Array:
      return Math.round(n * 4294967295);
    case Uint16Array:
      return Math.round(n * 65535);
    case Uint8Array:
      return Math.round(n * 255);
    case Int32Array:
      return Math.round(n * 2147483647);
    case Int16Array:
      return Math.round(n * 32767);
    case Int8Array:
      return Math.round(n * 127);
    default:
      throw new Error("Invalid component type.");
  }
}
const aS = {
  DEG2RAD: Pa
};
class He {
  constructor(e = 0, t = 0) {
    He.prototype.isVector2 = !0, this.x = e, this.y = t;
  }
  get width() {
    return this.x;
  }
  set width(e) {
    this.x = e;
  }
  get height() {
    return this.y;
  }
  set height(e) {
    this.y = e;
  }
  set(e, t) {
    return this.x = e, this.y = t, this;
  }
  setScalar(e) {
    return this.x = e, this.y = e, this;
  }
  setX(e) {
    return this.x = e, this;
  }
  setY(e) {
    return this.y = e, this;
  }
  setComponent(e, t) {
    switch (e) {
      case 0:
        this.x = t;
        break;
      case 1:
        this.y = t;
        break;
      default:
        throw new Error("index is out of range: " + e);
    }
    return this;
  }
  getComponent(e) {
    switch (e) {
      case 0:
        return this.x;
      case 1:
        return this.y;
      default:
        throw new Error("index is out of range: " + e);
    }
  }
  clone() {
    return new this.constructor(this.x, this.y);
  }
  copy(e) {
    return this.x = e.x, this.y = e.y, this;
  }
  add(e) {
    return this.x += e.x, this.y += e.y, this;
  }
  addScalar(e) {
    return this.x += e, this.y += e, this;
  }
  addVectors(e, t) {
    return this.x = e.x + t.x, this.y = e.y + t.y, this;
  }
  addScaledVector(e, t) {
    return this.x += e.x * t, this.y += e.y * t, this;
  }
  sub(e) {
    return this.x -= e.x, this.y -= e.y, this;
  }
  subScalar(e) {
    return this.x -= e, this.y -= e, this;
  }
  subVectors(e, t) {
    return this.x = e.x - t.x, this.y = e.y - t.y, this;
  }
  multiply(e) {
    return this.x *= e.x, this.y *= e.y, this;
  }
  multiplyScalar(e) {
    return this.x *= e, this.y *= e, this;
  }
  divide(e) {
    return this.x /= e.x, this.y /= e.y, this;
  }
  divideScalar(e) {
    return this.multiplyScalar(1 / e);
  }
  applyMatrix3(e) {
    const t = this.x, i = this.y, s = e.elements;
    return this.x = s[0] * t + s[3] * i + s[6], this.y = s[1] * t + s[4] * i + s[7], this;
  }
  min(e) {
    return this.x = Math.min(this.x, e.x), this.y = Math.min(this.y, e.y), this;
  }
  max(e) {
    return this.x = Math.max(this.x, e.x), this.y = Math.max(this.y, e.y), this;
  }
  clamp(e, t) {
    return this.x = Math.max(e.x, Math.min(t.x, this.x)), this.y = Math.max(e.y, Math.min(t.y, this.y)), this;
  }
  clampScalar(e, t) {
    return this.x = Math.max(e, Math.min(t, this.x)), this.y = Math.max(e, Math.min(t, this.y)), this;
  }
  clampLength(e, t) {
    const i = this.length();
    return this.divideScalar(i || 1).multiplyScalar(Math.max(e, Math.min(t, i)));
  }
  floor() {
    return this.x = Math.floor(this.x), this.y = Math.floor(this.y), this;
  }
  ceil() {
    return this.x = Math.ceil(this.x), this.y = Math.ceil(this.y), this;
  }
  round() {
    return this.x = Math.round(this.x), this.y = Math.round(this.y), this;
  }
  roundToZero() {
    return this.x = Math.trunc(this.x), this.y = Math.trunc(this.y), this;
  }
  negate() {
    return this.x = -this.x, this.y = -this.y, this;
  }
  dot(e) {
    return this.x * e.x + this.y * e.y;
  }
  cross(e) {
    return this.x * e.y - this.y * e.x;
  }
  lengthSq() {
    return this.x * this.x + this.y * this.y;
  }
  length() {
    return Math.sqrt(this.x * this.x + this.y * this.y);
  }
  manhattanLength() {
    return Math.abs(this.x) + Math.abs(this.y);
  }
  normalize() {
    return this.divideScalar(this.length() || 1);
  }
  angle() {
    return Math.atan2(-this.y, -this.x) + Math.PI;
  }
  angleTo(e) {
    const t = Math.sqrt(this.lengthSq() * e.lengthSq());
    if (t === 0) return Math.PI / 2;
    const i = this.dot(e) / t;
    return Math.acos(tn(i, -1, 1));
  }
  distanceTo(e) {
    return Math.sqrt(this.distanceToSquared(e));
  }
  distanceToSquared(e) {
    const t = this.x - e.x, i = this.y - e.y;
    return t * t + i * i;
  }
  manhattanDistanceTo(e) {
    return Math.abs(this.x - e.x) + Math.abs(this.y - e.y);
  }
  setLength(e) {
    return this.normalize().multiplyScalar(e);
  }
  lerp(e, t) {
    return this.x += (e.x - this.x) * t, this.y += (e.y - this.y) * t, this;
  }
  lerpVectors(e, t, i) {
    return this.x = e.x + (t.x - e.x) * i, this.y = e.y + (t.y - e.y) * i, this;
  }
  equals(e) {
    return e.x === this.x && e.y === this.y;
  }
  fromArray(e, t = 0) {
    return this.x = e[t], this.y = e[t + 1], this;
  }
  toArray(e = [], t = 0) {
    return e[t] = this.x, e[t + 1] = this.y, e;
  }
  fromBufferAttribute(e, t) {
    return this.x = e.getX(t), this.y = e.getY(t), this;
  }
  rotateAround(e, t) {
    const i = Math.cos(t), s = Math.sin(t), r = this.x - e.x, o = this.y - e.y;
    return this.x = r * i - o * s + e.x, this.y = r * s + o * i + e.y, this;
  }
  random() {
    return this.x = Math.random(), this.y = Math.random(), this;
  }
  *[Symbol.iterator]() {
    yield this.x, yield this.y;
  }
}
class et {
  constructor(e, t, i, s, r, o, a, l, c) {
    et.prototype.isMatrix3 = !0, this.elements = [
      1,
      0,
      0,
      0,
      1,
      0,
      0,
      0,
      1
    ], e !== void 0 && this.set(e, t, i, s, r, o, a, l, c);
  }
  set(e, t, i, s, r, o, a, l, c) {
    const u = this.elements;
    return u[0] = e, u[1] = s, u[2] = a, u[3] = t, u[4] = r, u[5] = l, u[6] = i, u[7] = o, u[8] = c, this;
  }
  identity() {
    return this.set(
      1,
      0,
      0,
      0,
      1,
      0,
      0,
      0,
      1
    ), this;
  }
  copy(e) {
    const t = this.elements, i = e.elements;
    return t[0] = i[0], t[1] = i[1], t[2] = i[2], t[3] = i[3], t[4] = i[4], t[5] = i[5], t[6] = i[6], t[7] = i[7], t[8] = i[8], this;
  }
  extractBasis(e, t, i) {
    return e.setFromMatrix3Column(this, 0), t.setFromMatrix3Column(this, 1), i.setFromMatrix3Column(this, 2), this;
  }
  setFromMatrix4(e) {
    const t = e.elements;
    return this.set(
      t[0],
      t[4],
      t[8],
      t[1],
      t[5],
      t[9],
      t[2],
      t[6],
      t[10]
    ), this;
  }
  multiply(e) {
    return this.multiplyMatrices(this, e);
  }
  premultiply(e) {
    return this.multiplyMatrices(e, this);
  }
  multiplyMatrices(e, t) {
    const i = e.elements, s = t.elements, r = this.elements, o = i[0], a = i[3], l = i[6], c = i[1], u = i[4], f = i[7], h = i[2], m = i[5], x = i[8], _ = s[0], d = s[3], p = s[6], y = s[1], g = s[4], T = s[7], P = s[2], D = s[5], A = s[8];
    return r[0] = o * _ + a * y + l * P, r[3] = o * d + a * g + l * D, r[6] = o * p + a * T + l * A, r[1] = c * _ + u * y + f * P, r[4] = c * d + u * g + f * D, r[7] = c * p + u * T + f * A, r[2] = h * _ + m * y + x * P, r[5] = h * d + m * g + x * D, r[8] = h * p + m * T + x * A, this;
  }
  multiplyScalar(e) {
    const t = this.elements;
    return t[0] *= e, t[3] *= e, t[6] *= e, t[1] *= e, t[4] *= e, t[7] *= e, t[2] *= e, t[5] *= e, t[8] *= e, this;
  }
  determinant() {
    const e = this.elements, t = e[0], i = e[1], s = e[2], r = e[3], o = e[4], a = e[5], l = e[6], c = e[7], u = e[8];
    return t * o * u - t * a * c - i * r * u + i * a * l + s * r * c - s * o * l;
  }
  invert() {
    const e = this.elements, t = e[0], i = e[1], s = e[2], r = e[3], o = e[4], a = e[5], l = e[6], c = e[7], u = e[8], f = u * o - a * c, h = a * l - u * r, m = c * r - o * l, x = t * f + i * h + s * m;
    if (x === 0) return this.set(0, 0, 0, 0, 0, 0, 0, 0, 0);
    const _ = 1 / x;
    return e[0] = f * _, e[1] = (s * c - u * i) * _, e[2] = (a * i - s * o) * _, e[3] = h * _, e[4] = (u * t - s * l) * _, e[5] = (s * r - a * t) * _, e[6] = m * _, e[7] = (i * l - c * t) * _, e[8] = (o * t - i * r) * _, this;
  }
  transpose() {
    let e;
    const t = this.elements;
    return e = t[1], t[1] = t[3], t[3] = e, e = t[2], t[2] = t[6], t[6] = e, e = t[5], t[5] = t[7], t[7] = e, this;
  }
  getNormalMatrix(e) {
    return this.setFromMatrix4(e).invert().transpose();
  }
  transposeIntoArray(e) {
    const t = this.elements;
    return e[0] = t[0], e[1] = t[3], e[2] = t[6], e[3] = t[1], e[4] = t[4], e[5] = t[7], e[6] = t[2], e[7] = t[5], e[8] = t[8], this;
  }
  setUvTransform(e, t, i, s, r, o, a) {
    const l = Math.cos(r), c = Math.sin(r);
    return this.set(
      i * l,
      i * c,
      -i * (l * o + c * a) + o + e,
      -s * c,
      s * l,
      -s * (-c * o + l * a) + a + t,
      0,
      0,
      1
    ), this;
  }
  //
  scale(e, t) {
    return this.premultiply(Yo.makeScale(e, t)), this;
  }
  rotate(e) {
    return this.premultiply(Yo.makeRotation(-e)), this;
  }
  translate(e, t) {
    return this.premultiply(Yo.makeTranslation(e, t)), this;
  }
  // for 2D Transforms
  makeTranslation(e, t) {
    return e.isVector2 ? this.set(
      1,
      0,
      e.x,
      0,
      1,
      e.y,
      0,
      0,
      1
    ) : this.set(
      1,
      0,
      e,
      0,
      1,
      t,
      0,
      0,
      1
    ), this;
  }
  makeRotation(e) {
    const t = Math.cos(e), i = Math.sin(e);
    return this.set(
      t,
      -i,
      0,
      i,
      t,
      0,
      0,
      0,
      1
    ), this;
  }
  makeScale(e, t) {
    return this.set(
      e,
      0,
      0,
      0,
      t,
      0,
      0,
      0,
      1
    ), this;
  }
  //
  equals(e) {
    const t = this.elements, i = e.elements;
    for (let s = 0; s < 9; s++)
      if (t[s] !== i[s]) return !1;
    return !0;
  }
  fromArray(e, t = 0) {
    for (let i = 0; i < 9; i++)
      this.elements[i] = e[i + t];
    return this;
  }
  toArray(e = [], t = 0) {
    const i = this.elements;
    return e[t] = i[0], e[t + 1] = i[1], e[t + 2] = i[2], e[t + 3] = i[3], e[t + 4] = i[4], e[t + 5] = i[5], e[t + 6] = i[6], e[t + 7] = i[7], e[t + 8] = i[8], e;
  }
  clone() {
    return new this.constructor().fromArray(this.elements);
  }
}
const Yo = /* @__PURE__ */ new et();
function Gd(n) {
  for (let e = n.length - 1; e >= 0; --e)
    if (n[e] >= 65535) return !0;
  return !1;
}
function $a(n) {
  return document.createElementNS("http://www.w3.org/1999/xhtml", n);
}
function oS() {
  const n = $a("canvas");
  return n.style.display = "block", n;
}
const sf = {};
function Cr(n) {
  n in sf || (sf[n] = !0, console.warn(n));
}
function Gs(n) {
  return n < 0.04045 ? n * 0.0773993808 : Math.pow(n * 0.9478672986 + 0.0521327014, 2.4);
}
function Ko(n) {
  return n < 31308e-7 ? n * 12.92 : 1.055 * Math.pow(n, 0.41666) - 0.055;
}
const lS = /* @__PURE__ */ new et().fromArray([
  0.8224621,
  0.0331941,
  0.0170827,
  0.177538,
  0.9668058,
  0.0723974,
  -1e-7,
  1e-7,
  0.9105199
]), cS = /* @__PURE__ */ new et().fromArray([
  1.2249401,
  -0.0420569,
  -0.0196376,
  -0.2249404,
  1.0420571,
  -0.0786361,
  1e-7,
  0,
  1.0982735
]);
function uS(n) {
  return n.convertSRGBToLinear().applyMatrix3(cS);
}
function fS(n) {
  return n.applyMatrix3(lS).convertLinearToSRGB();
}
const hS = {
  [Wn]: (n) => n,
  [_t]: (n) => n.convertSRGBToLinear(),
  [uo]: uS
}, dS = {
  [Wn]: (n) => n,
  [_t]: (n) => n.convertLinearToSRGB(),
  [uo]: fS
}, _n = {
  enabled: !0,
  get legacyMode() {
    return console.warn("THREE.ColorManagement: .legacyMode=false renamed to .enabled=true in r150."), !this.enabled;
  },
  set legacyMode(n) {
    console.warn("THREE.ColorManagement: .legacyMode=false renamed to .enabled=true in r150."), this.enabled = !n;
  },
  get workingColorSpace() {
    return Wn;
  },
  set workingColorSpace(n) {
    console.warn("THREE.ColorManagement: .workingColorSpace is readonly.");
  },
  convert: function(n, e, t) {
    if (this.enabled === !1 || e === t || !e || !t)
      return n;
    const i = hS[e], s = dS[t];
    if (i === void 0 || s === void 0)
      throw new Error(`Unsupported color space conversion, "${e}" to "${t}".`);
    return s(i(n));
  },
  fromWorkingColorSpace: function(n, e) {
    return this.convert(n, this.workingColorSpace, e);
  },
  toWorkingColorSpace: function(n, e) {
    return this.convert(n, e, this.workingColorSpace);
  }
};
let ps;
class Vd {
  static getDataURL(e) {
    if (/^data:/i.test(e.src) || typeof HTMLCanvasElement > "u")
      return e.src;
    let t;
    if (e instanceof HTMLCanvasElement)
      t = e;
    else {
      ps === void 0 && (ps = $a("canvas")), ps.width = e.width, ps.height = e.height;
      const i = ps.getContext("2d");
      e instanceof ImageData ? i.putImageData(e, 0, 0) : i.drawImage(e, 0, 0, e.width, e.height), t = ps;
    }
    return t.width > 2048 || t.height > 2048 ? (console.warn("THREE.ImageUtils.getDataURL: Image converted to jpg for performance reasons", e), t.toDataURL("image/jpeg", 0.6)) : t.toDataURL("image/png");
  }
  static sRGBToLinear(e) {
    if (typeof HTMLImageElement < "u" && e instanceof HTMLImageElement || typeof HTMLCanvasElement < "u" && e instanceof HTMLCanvasElement || typeof ImageBitmap < "u" && e instanceof ImageBitmap) {
      const t = $a("canvas");
      t.width = e.width, t.height = e.height;
      const i = t.getContext("2d");
      i.drawImage(e, 0, 0, e.width, e.height);
      const s = i.getImageData(0, 0, e.width, e.height), r = s.data;
      for (let o = 0; o < r.length; o++)
        r[o] = Gs(r[o] / 255) * 255;
      return i.putImageData(s, 0, 0), t;
    } else if (e.data) {
      const t = e.data.slice(0);
      for (let i = 0; i < t.length; i++)
        t instanceof Uint8Array || t instanceof Uint8ClampedArray ? t[i] = Math.floor(Gs(t[i] / 255) * 255) : t[i] = Gs(t[i]);
      return {
        data: t,
        width: e.width,
        height: e.height
      };
    } else
      return console.warn("THREE.ImageUtils.sRGBToLinear(): Unsupported image type. No color space conversion applied."), e;
  }
}
let pS = 0;
class Wd {
  constructor(e = null) {
    this.isSource = !0, Object.defineProperty(this, "id", { value: pS++ }), this.uuid = Fi(), this.data = e, this.version = 0;
  }
  set needsUpdate(e) {
    e === !0 && this.version++;
  }
  toJSON(e) {
    const t = e === void 0 || typeof e == "string";
    if (!t && e.images[this.uuid] !== void 0)
      return e.images[this.uuid];
    const i = {
      uuid: this.uuid,
      url: ""
    }, s = this.data;
    if (s !== null) {
      let r;
      if (Array.isArray(s)) {
        r = [];
        for (let o = 0, a = s.length; o < a; o++)
          s[o].isDataTexture ? r.push(Zo(s[o].image)) : r.push(Zo(s[o]));
      } else
        r = Zo(s);
      i.url = r;
    }
    return t || (e.images[this.uuid] = i), i;
  }
}
function Zo(n) {
  return typeof HTMLImageElement < "u" && n instanceof HTMLImageElement || typeof HTMLCanvasElement < "u" && n instanceof HTMLCanvasElement || typeof ImageBitmap < "u" && n instanceof ImageBitmap ? Vd.getDataURL(n) : n.data ? {
    data: Array.from(n.data),
    width: n.width,
    height: n.height,
    type: n.data.constructor.name
  } : (console.warn("THREE.Texture: Unable to serialize Texture."), {});
}
let mS = 0;
class $t extends cs {
  constructor(e = $t.DEFAULT_IMAGE, t = $t.DEFAULT_MAPPING, i = wn, s = wn, r = vn, o = kr, a = Rn, l = Ni, c = $t.DEFAULT_ANISOTROPY, u = ls) {
    super(), this.isTexture = !0, Object.defineProperty(this, "id", { value: mS++ }), this.uuid = Fi(), this.name = "", this.source = new Wd(e), this.mipmaps = [], this.mapping = t, this.channel = 0, this.wrapS = i, this.wrapT = s, this.magFilter = r, this.minFilter = o, this.anisotropy = c, this.format = a, this.internalFormat = null, this.type = l, this.offset = new He(0, 0), this.repeat = new He(1, 1), this.center = new He(0, 0), this.rotation = 0, this.matrixAutoUpdate = !0, this.matrix = new et(), this.generateMipmaps = !0, this.premultiplyAlpha = !1, this.flipY = !0, this.unpackAlignment = 4, typeof u == "string" ? this.colorSpace = u : (Cr("THREE.Texture: Property .encoding has been replaced by .colorSpace."), this.colorSpace = u === os ? _t : ls), this.userData = {}, this.version = 0, this.onUpdate = null, this.isRenderTargetTexture = !1, this.needsPMREMUpdate = !1;
  }
  get image() {
    return this.source.data;
  }
  set image(e = null) {
    this.source.data = e;
  }
  updateMatrix() {
    this.matrix.setUvTransform(this.offset.x, this.offset.y, this.repeat.x, this.repeat.y, this.rotation, this.center.x, this.center.y);
  }
  clone() {
    return new this.constructor().copy(this);
  }
  copy(e) {
    return this.name = e.name, this.source = e.source, this.mipmaps = e.mipmaps.slice(0), this.mapping = e.mapping, this.channel = e.channel, this.wrapS = e.wrapS, this.wrapT = e.wrapT, this.magFilter = e.magFilter, this.minFilter = e.minFilter, this.anisotropy = e.anisotropy, this.format = e.format, this.internalFormat = e.internalFormat, this.type = e.type, this.offset.copy(e.offset), this.repeat.copy(e.repeat), this.center.copy(e.center), this.rotation = e.rotation, this.matrixAutoUpdate = e.matrixAutoUpdate, this.matrix.copy(e.matrix), this.generateMipmaps = e.generateMipmaps, this.premultiplyAlpha = e.premultiplyAlpha, this.flipY = e.flipY, this.unpackAlignment = e.unpackAlignment, this.colorSpace = e.colorSpace, this.userData = JSON.parse(JSON.stringify(e.userData)), this.needsUpdate = !0, this;
  }
  toJSON(e) {
    const t = e === void 0 || typeof e == "string";
    if (!t && e.textures[this.uuid] !== void 0)
      return e.textures[this.uuid];
    const i = {
      metadata: {
        version: 4.6,
        type: "Texture",
        generator: "Texture.toJSON"
      },
      uuid: this.uuid,
      name: this.name,
      image: this.source.toJSON(e).uuid,
      mapping: this.mapping,
      channel: this.channel,
      repeat: [this.repeat.x, this.repeat.y],
      offset: [this.offset.x, this.offset.y],
      center: [this.center.x, this.center.y],
      rotation: this.rotation,
      wrap: [this.wrapS, this.wrapT],
      format: this.format,
      internalFormat: this.internalFormat,
      type: this.type,
      colorSpace: this.colorSpace,
      minFilter: this.minFilter,
      magFilter: this.magFilter,
      anisotropy: this.anisotropy,
      flipY: this.flipY,
      generateMipmaps: this.generateMipmaps,
      premultiplyAlpha: this.premultiplyAlpha,
      unpackAlignment: this.unpackAlignment
    };
    return Object.keys(this.userData).length > 0 && (i.userData = this.userData), t || (e.textures[this.uuid] = i), i;
  }
  dispose() {
    this.dispatchEvent({ type: "dispose" });
  }
  transformUv(e) {
    if (this.mapping !== Id) return e;
    if (e.applyMatrix3(this.matrix), e.x < 0 || e.x > 1)
      switch (this.wrapS) {
        case Hl:
          e.x = e.x - Math.floor(e.x);
          break;
        case wn:
          e.x = e.x < 0 ? 0 : 1;
          break;
        case Gl:
          Math.abs(Math.floor(e.x) % 2) === 1 ? e.x = Math.ceil(e.x) - e.x : e.x = e.x - Math.floor(e.x);
          break;
      }
    if (e.y < 0 || e.y > 1)
      switch (this.wrapT) {
        case Hl:
          e.y = e.y - Math.floor(e.y);
          break;
        case wn:
          e.y = e.y < 0 ? 0 : 1;
          break;
        case Gl:
          Math.abs(Math.floor(e.y) % 2) === 1 ? e.y = Math.ceil(e.y) - e.y : e.y = e.y - Math.floor(e.y);
          break;
      }
    return this.flipY && (e.y = 1 - e.y), e;
  }
  set needsUpdate(e) {
    e === !0 && (this.version++, this.source.needsUpdate = !0);
  }
  get encoding() {
    return Cr("THREE.Texture: Property .encoding has been replaced by .colorSpace."), this.colorSpace === _t ? os : zd;
  }
  set encoding(e) {
    Cr("THREE.Texture: Property .encoding has been replaced by .colorSpace."), this.colorSpace = e === os ? _t : ls;
  }
}
$t.DEFAULT_IMAGE = null;
$t.DEFAULT_MAPPING = Id;
$t.DEFAULT_ANISOTROPY = 1;
class vt {
  constructor(e = 0, t = 0, i = 0, s = 1) {
    vt.prototype.isVector4 = !0, this.x = e, this.y = t, this.z = i, this.w = s;
  }
  get width() {
    return this.z;
  }
  set width(e) {
    this.z = e;
  }
  get height() {
    return this.w;
  }
  set height(e) {
    this.w = e;
  }
  set(e, t, i, s) {
    return this.x = e, this.y = t, this.z = i, this.w = s, this;
  }
  setScalar(e) {
    return this.x = e, this.y = e, this.z = e, this.w = e, this;
  }
  setX(e) {
    return this.x = e, this;
  }
  setY(e) {
    return this.y = e, this;
  }
  setZ(e) {
    return this.z = e, this;
  }
  setW(e) {
    return this.w = e, this;
  }
  setComponent(e, t) {
    switch (e) {
      case 0:
        this.x = t;
        break;
      case 1:
        this.y = t;
        break;
      case 2:
        this.z = t;
        break;
      case 3:
        this.w = t;
        break;
      default:
        throw new Error("index is out of range: " + e);
    }
    return this;
  }
  getComponent(e) {
    switch (e) {
      case 0:
        return this.x;
      case 1:
        return this.y;
      case 2:
        return this.z;
      case 3:
        return this.w;
      default:
        throw new Error("index is out of range: " + e);
    }
  }
  clone() {
    return new this.constructor(this.x, this.y, this.z, this.w);
  }
  copy(e) {
    return this.x = e.x, this.y = e.y, this.z = e.z, this.w = e.w !== void 0 ? e.w : 1, this;
  }
  add(e) {
    return this.x += e.x, this.y += e.y, this.z += e.z, this.w += e.w, this;
  }
  addScalar(e) {
    return this.x += e, this.y += e, this.z += e, this.w += e, this;
  }
  addVectors(e, t) {
    return this.x = e.x + t.x, this.y = e.y + t.y, this.z = e.z + t.z, this.w = e.w + t.w, this;
  }
  addScaledVector(e, t) {
    return this.x += e.x * t, this.y += e.y * t, this.z += e.z * t, this.w += e.w * t, this;
  }
  sub(e) {
    return this.x -= e.x, this.y -= e.y, this.z -= e.z, this.w -= e.w, this;
  }
  subScalar(e) {
    return this.x -= e, this.y -= e, this.z -= e, this.w -= e, this;
  }
  subVectors(e, t) {
    return this.x = e.x - t.x, this.y = e.y - t.y, this.z = e.z - t.z, this.w = e.w - t.w, this;
  }
  multiply(e) {
    return this.x *= e.x, this.y *= e.y, this.z *= e.z, this.w *= e.w, this;
  }
  multiplyScalar(e) {
    return this.x *= e, this.y *= e, this.z *= e, this.w *= e, this;
  }
  applyMatrix4(e) {
    const t = this.x, i = this.y, s = this.z, r = this.w, o = e.elements;
    return this.x = o[0] * t + o[4] * i + o[8] * s + o[12] * r, this.y = o[1] * t + o[5] * i + o[9] * s + o[13] * r, this.z = o[2] * t + o[6] * i + o[10] * s + o[14] * r, this.w = o[3] * t + o[7] * i + o[11] * s + o[15] * r, this;
  }
  divideScalar(e) {
    return this.multiplyScalar(1 / e);
  }
  setAxisAngleFromQuaternion(e) {
    this.w = 2 * Math.acos(e.w);
    const t = Math.sqrt(1 - e.w * e.w);
    return t < 1e-4 ? (this.x = 1, this.y = 0, this.z = 0) : (this.x = e.x / t, this.y = e.y / t, this.z = e.z / t), this;
  }
  setAxisAngleFromRotationMatrix(e) {
    let t, i, s, r;
    const l = e.elements, c = l[0], u = l[4], f = l[8], h = l[1], m = l[5], x = l[9], _ = l[2], d = l[6], p = l[10];
    if (Math.abs(u - h) < 0.01 && Math.abs(f - _) < 0.01 && Math.abs(x - d) < 0.01) {
      if (Math.abs(u + h) < 0.1 && Math.abs(f + _) < 0.1 && Math.abs(x + d) < 0.1 && Math.abs(c + m + p - 3) < 0.1)
        return this.set(1, 0, 0, 0), this;
      t = Math.PI;
      const g = (c + 1) / 2, T = (m + 1) / 2, P = (p + 1) / 2, D = (u + h) / 4, A = (f + _) / 4, G = (x + d) / 4;
      return g > T && g > P ? g < 0.01 ? (i = 0, s = 0.707106781, r = 0.707106781) : (i = Math.sqrt(g), s = D / i, r = A / i) : T > P ? T < 0.01 ? (i = 0.707106781, s = 0, r = 0.707106781) : (s = Math.sqrt(T), i = D / s, r = G / s) : P < 0.01 ? (i = 0.707106781, s = 0.707106781, r = 0) : (r = Math.sqrt(P), i = A / r, s = G / r), this.set(i, s, r, t), this;
    }
    let y = Math.sqrt((d - x) * (d - x) + (f - _) * (f - _) + (h - u) * (h - u));
    return Math.abs(y) < 1e-3 && (y = 1), this.x = (d - x) / y, this.y = (f - _) / y, this.z = (h - u) / y, this.w = Math.acos((c + m + p - 1) / 2), this;
  }
  min(e) {
    return this.x = Math.min(this.x, e.x), this.y = Math.min(this.y, e.y), this.z = Math.min(this.z, e.z), this.w = Math.min(this.w, e.w), this;
  }
  max(e) {
    return this.x = Math.max(this.x, e.x), this.y = Math.max(this.y, e.y), this.z = Math.max(this.z, e.z), this.w = Math.max(this.w, e.w), this;
  }
  clamp(e, t) {
    return this.x = Math.max(e.x, Math.min(t.x, this.x)), this.y = Math.max(e.y, Math.min(t.y, this.y)), this.z = Math.max(e.z, Math.min(t.z, this.z)), this.w = Math.max(e.w, Math.min(t.w, this.w)), this;
  }
  clampScalar(e, t) {
    return this.x = Math.max(e, Math.min(t, this.x)), this.y = Math.max(e, Math.min(t, this.y)), this.z = Math.max(e, Math.min(t, this.z)), this.w = Math.max(e, Math.min(t, this.w)), this;
  }
  clampLength(e, t) {
    const i = this.length();
    return this.divideScalar(i || 1).multiplyScalar(Math.max(e, Math.min(t, i)));
  }
  floor() {
    return this.x = Math.floor(this.x), this.y = Math.floor(this.y), this.z = Math.floor(this.z), this.w = Math.floor(this.w), this;
  }
  ceil() {
    return this.x = Math.ceil(this.x), this.y = Math.ceil(this.y), this.z = Math.ceil(this.z), this.w = Math.ceil(this.w), this;
  }
  round() {
    return this.x = Math.round(this.x), this.y = Math.round(this.y), this.z = Math.round(this.z), this.w = Math.round(this.w), this;
  }
  roundToZero() {
    return this.x = Math.trunc(this.x), this.y = Math.trunc(this.y), this.z = Math.trunc(this.z), this.w = Math.trunc(this.w), this;
  }
  negate() {
    return this.x = -this.x, this.y = -this.y, this.z = -this.z, this.w = -this.w, this;
  }
  dot(e) {
    return this.x * e.x + this.y * e.y + this.z * e.z + this.w * e.w;
  }
  lengthSq() {
    return this.x * this.x + this.y * this.y + this.z * this.z + this.w * this.w;
  }
  length() {
    return Math.sqrt(this.x * this.x + this.y * this.y + this.z * this.z + this.w * this.w);
  }
  manhattanLength() {
    return Math.abs(this.x) + Math.abs(this.y) + Math.abs(this.z) + Math.abs(this.w);
  }
  normalize() {
    return this.divideScalar(this.length() || 1);
  }
  setLength(e) {
    return this.normalize().multiplyScalar(e);
  }
  lerp(e, t) {
    return this.x += (e.x - this.x) * t, this.y += (e.y - this.y) * t, this.z += (e.z - this.z) * t, this.w += (e.w - this.w) * t, this;
  }
  lerpVectors(e, t, i) {
    return this.x = e.x + (t.x - e.x) * i, this.y = e.y + (t.y - e.y) * i, this.z = e.z + (t.z - e.z) * i, this.w = e.w + (t.w - e.w) * i, this;
  }
  equals(e) {
    return e.x === this.x && e.y === this.y && e.z === this.z && e.w === this.w;
  }
  fromArray(e, t = 0) {
    return this.x = e[t], this.y = e[t + 1], this.z = e[t + 2], this.w = e[t + 3], this;
  }
  toArray(e = [], t = 0) {
    return e[t] = this.x, e[t + 1] = this.y, e[t + 2] = this.z, e[t + 3] = this.w, e;
  }
  fromBufferAttribute(e, t) {
    return this.x = e.getX(t), this.y = e.getY(t), this.z = e.getZ(t), this.w = e.getW(t), this;
  }
  random() {
    return this.x = Math.random(), this.y = Math.random(), this.z = Math.random(), this.w = Math.random(), this;
  }
  *[Symbol.iterator]() {
    yield this.x, yield this.y, yield this.z, yield this.w;
  }
}
class gS extends cs {
  constructor(e = 1, t = 1, i = {}) {
    super(), this.isRenderTarget = !0, this.width = e, this.height = t, this.depth = 1, this.scissor = new vt(0, 0, e, t), this.scissorTest = !1, this.viewport = new vt(0, 0, e, t);
    const s = { width: e, height: t, depth: 1 };
    i.encoding !== void 0 && (Cr("THREE.WebGLRenderTarget: option.encoding has been replaced by option.colorSpace."), i.colorSpace = i.encoding === os ? _t : ls), this.texture = new $t(s, i.mapping, i.wrapS, i.wrapT, i.magFilter, i.minFilter, i.format, i.type, i.anisotropy, i.colorSpace), this.texture.isRenderTargetTexture = !0, this.texture.flipY = !1, this.texture.generateMipmaps = i.generateMipmaps !== void 0 ? i.generateMipmaps : !1, this.texture.internalFormat = i.internalFormat !== void 0 ? i.internalFormat : null, this.texture.minFilter = i.minFilter !== void 0 ? i.minFilter : vn, this.depthBuffer = i.depthBuffer !== void 0 ? i.depthBuffer : !0, this.stencilBuffer = i.stencilBuffer !== void 0 ? i.stencilBuffer : !1, this.depthTexture = i.depthTexture !== void 0 ? i.depthTexture : null, this.samples = i.samples !== void 0 ? i.samples : 0;
  }
  setSize(e, t, i = 1) {
    (this.width !== e || this.height !== t || this.depth !== i) && (this.width = e, this.height = t, this.depth = i, this.texture.image.width = e, this.texture.image.height = t, this.texture.image.depth = i, this.dispose()), this.viewport.set(0, 0, e, t), this.scissor.set(0, 0, e, t);
  }
  clone() {
    return new this.constructor().copy(this);
  }
  copy(e) {
    this.width = e.width, this.height = e.height, this.depth = e.depth, this.scissor.copy(e.scissor), this.scissorTest = e.scissorTest, this.viewport.copy(e.viewport), this.texture = e.texture.clone(), this.texture.isRenderTargetTexture = !0;
    const t = Object.assign({}, e.texture.image);
    return this.texture.source = new Wd(t), this.depthBuffer = e.depthBuffer, this.stencilBuffer = e.stencilBuffer, e.depthTexture !== null && (this.depthTexture = e.depthTexture.clone()), this.samples = e.samples, this;
  }
  dispose() {
    this.dispatchEvent({ type: "dispose" });
  }
}
class _i extends gS {
  constructor(e = 1, t = 1, i = {}) {
    super(e, t, i), this.isWebGLRenderTarget = !0;
  }
}
class jd extends $t {
  constructor(e = null, t = 1, i = 1, s = 1) {
    super(null), this.isDataArrayTexture = !0, this.image = { data: e, width: t, height: i, depth: s }, this.magFilter = xt, this.minFilter = xt, this.wrapR = wn, this.generateMipmaps = !1, this.flipY = !1, this.unpackAlignment = 1;
  }
}
class _S extends $t {
  constructor(e = null, t = 1, i = 1, s = 1) {
    super(null), this.isData3DTexture = !0, this.image = { data: e, width: t, height: i, depth: s }, this.magFilter = xt, this.minFilter = xt, this.wrapR = wn, this.generateMipmaps = !1, this.flipY = !1, this.unpackAlignment = 1;
  }
}
class Mn {
  constructor(e = 0, t = 0, i = 0, s = 1) {
    this.isQuaternion = !0, this._x = e, this._y = t, this._z = i, this._w = s;
  }
  static slerpFlat(e, t, i, s, r, o, a) {
    let l = i[s + 0], c = i[s + 1], u = i[s + 2], f = i[s + 3];
    const h = r[o + 0], m = r[o + 1], x = r[o + 2], _ = r[o + 3];
    if (a === 0) {
      e[t + 0] = l, e[t + 1] = c, e[t + 2] = u, e[t + 3] = f;
      return;
    }
    if (a === 1) {
      e[t + 0] = h, e[t + 1] = m, e[t + 2] = x, e[t + 3] = _;
      return;
    }
    if (f !== _ || l !== h || c !== m || u !== x) {
      let d = 1 - a;
      const p = l * h + c * m + u * x + f * _, y = p >= 0 ? 1 : -1, g = 1 - p * p;
      if (g > Number.EPSILON) {
        const P = Math.sqrt(g), D = Math.atan2(P, p * y);
        d = Math.sin(d * D) / P, a = Math.sin(a * D) / P;
      }
      const T = a * y;
      if (l = l * d + h * T, c = c * d + m * T, u = u * d + x * T, f = f * d + _ * T, d === 1 - a) {
        const P = 1 / Math.sqrt(l * l + c * c + u * u + f * f);
        l *= P, c *= P, u *= P, f *= P;
      }
    }
    e[t] = l, e[t + 1] = c, e[t + 2] = u, e[t + 3] = f;
  }
  static multiplyQuaternionsFlat(e, t, i, s, r, o) {
    const a = i[s], l = i[s + 1], c = i[s + 2], u = i[s + 3], f = r[o], h = r[o + 1], m = r[o + 2], x = r[o + 3];
    return e[t] = a * x + u * f + l * m - c * h, e[t + 1] = l * x + u * h + c * f - a * m, e[t + 2] = c * x + u * m + a * h - l * f, e[t + 3] = u * x - a * f - l * h - c * m, e;
  }
  get x() {
    return this._x;
  }
  set x(e) {
    this._x = e, this._onChangeCallback();
  }
  get y() {
    return this._y;
  }
  set y(e) {
    this._y = e, this._onChangeCallback();
  }
  get z() {
    return this._z;
  }
  set z(e) {
    this._z = e, this._onChangeCallback();
  }
  get w() {
    return this._w;
  }
  set w(e) {
    this._w = e, this._onChangeCallback();
  }
  set(e, t, i, s) {
    return this._x = e, this._y = t, this._z = i, this._w = s, this._onChangeCallback(), this;
  }
  clone() {
    return new this.constructor(this._x, this._y, this._z, this._w);
  }
  copy(e) {
    return this._x = e.x, this._y = e.y, this._z = e.z, this._w = e.w, this._onChangeCallback(), this;
  }
  setFromEuler(e, t) {
    const i = e._x, s = e._y, r = e._z, o = e._order, a = Math.cos, l = Math.sin, c = a(i / 2), u = a(s / 2), f = a(r / 2), h = l(i / 2), m = l(s / 2), x = l(r / 2);
    switch (o) {
      case "XYZ":
        this._x = h * u * f + c * m * x, this._y = c * m * f - h * u * x, this._z = c * u * x + h * m * f, this._w = c * u * f - h * m * x;
        break;
      case "YXZ":
        this._x = h * u * f + c * m * x, this._y = c * m * f - h * u * x, this._z = c * u * x - h * m * f, this._w = c * u * f + h * m * x;
        break;
      case "ZXY":
        this._x = h * u * f - c * m * x, this._y = c * m * f + h * u * x, this._z = c * u * x + h * m * f, this._w = c * u * f - h * m * x;
        break;
      case "ZYX":
        this._x = h * u * f - c * m * x, this._y = c * m * f + h * u * x, this._z = c * u * x - h * m * f, this._w = c * u * f + h * m * x;
        break;
      case "YZX":
        this._x = h * u * f + c * m * x, this._y = c * m * f + h * u * x, this._z = c * u * x - h * m * f, this._w = c * u * f - h * m * x;
        break;
      case "XZY":
        this._x = h * u * f - c * m * x, this._y = c * m * f - h * u * x, this._z = c * u * x + h * m * f, this._w = c * u * f + h * m * x;
        break;
      default:
        console.warn("THREE.Quaternion: .setFromEuler() encountered an unknown order: " + o);
    }
    return t !== !1 && this._onChangeCallback(), this;
  }
  setFromAxisAngle(e, t) {
    const i = t / 2, s = Math.sin(i);
    return this._x = e.x * s, this._y = e.y * s, this._z = e.z * s, this._w = Math.cos(i), this._onChangeCallback(), this;
  }
  setFromRotationMatrix(e) {
    const t = e.elements, i = t[0], s = t[4], r = t[8], o = t[1], a = t[5], l = t[9], c = t[2], u = t[6], f = t[10], h = i + a + f;
    if (h > 0) {
      const m = 0.5 / Math.sqrt(h + 1);
      this._w = 0.25 / m, this._x = (u - l) * m, this._y = (r - c) * m, this._z = (o - s) * m;
    } else if (i > a && i > f) {
      const m = 2 * Math.sqrt(1 + i - a - f);
      this._w = (u - l) / m, this._x = 0.25 * m, this._y = (s + o) / m, this._z = (r + c) / m;
    } else if (a > f) {
      const m = 2 * Math.sqrt(1 + a - i - f);
      this._w = (r - c) / m, this._x = (s + o) / m, this._y = 0.25 * m, this._z = (l + u) / m;
    } else {
      const m = 2 * Math.sqrt(1 + f - i - a);
      this._w = (o - s) / m, this._x = (r + c) / m, this._y = (l + u) / m, this._z = 0.25 * m;
    }
    return this._onChangeCallback(), this;
  }
  setFromUnitVectors(e, t) {
    let i = e.dot(t) + 1;
    return i < Number.EPSILON ? (i = 0, Math.abs(e.x) > Math.abs(e.z) ? (this._x = -e.y, this._y = e.x, this._z = 0, this._w = i) : (this._x = 0, this._y = -e.z, this._z = e.y, this._w = i)) : (this._x = e.y * t.z - e.z * t.y, this._y = e.z * t.x - e.x * t.z, this._z = e.x * t.y - e.y * t.x, this._w = i), this.normalize();
  }
  angleTo(e) {
    return 2 * Math.acos(Math.abs(tn(this.dot(e), -1, 1)));
  }
  rotateTowards(e, t) {
    const i = this.angleTo(e);
    if (i === 0) return this;
    const s = Math.min(1, t / i);
    return this.slerp(e, s), this;
  }
  identity() {
    return this.set(0, 0, 0, 1);
  }
  invert() {
    return this.conjugate();
  }
  conjugate() {
    return this._x *= -1, this._y *= -1, this._z *= -1, this._onChangeCallback(), this;
  }
  dot(e) {
    return this._x * e._x + this._y * e._y + this._z * e._z + this._w * e._w;
  }
  lengthSq() {
    return this._x * this._x + this._y * this._y + this._z * this._z + this._w * this._w;
  }
  length() {
    return Math.sqrt(this._x * this._x + this._y * this._y + this._z * this._z + this._w * this._w);
  }
  normalize() {
    let e = this.length();
    return e === 0 ? (this._x = 0, this._y = 0, this._z = 0, this._w = 1) : (e = 1 / e, this._x = this._x * e, this._y = this._y * e, this._z = this._z * e, this._w = this._w * e), this._onChangeCallback(), this;
  }
  multiply(e) {
    return this.multiplyQuaternions(this, e);
  }
  premultiply(e) {
    return this.multiplyQuaternions(e, this);
  }
  multiplyQuaternions(e, t) {
    const i = e._x, s = e._y, r = e._z, o = e._w, a = t._x, l = t._y, c = t._z, u = t._w;
    return this._x = i * u + o * a + s * c - r * l, this._y = s * u + o * l + r * a - i * c, this._z = r * u + o * c + i * l - s * a, this._w = o * u - i * a - s * l - r * c, this._onChangeCallback(), this;
  }
  slerp(e, t) {
    if (t === 0) return this;
    if (t === 1) return this.copy(e);
    const i = this._x, s = this._y, r = this._z, o = this._w;
    let a = o * e._w + i * e._x + s * e._y + r * e._z;
    if (a < 0 ? (this._w = -e._w, this._x = -e._x, this._y = -e._y, this._z = -e._z, a = -a) : this.copy(e), a >= 1)
      return this._w = o, this._x = i, this._y = s, this._z = r, this;
    const l = 1 - a * a;
    if (l <= Number.EPSILON) {
      const m = 1 - t;
      return this._w = m * o + t * this._w, this._x = m * i + t * this._x, this._y = m * s + t * this._y, this._z = m * r + t * this._z, this.normalize(), this._onChangeCallback(), this;
    }
    const c = Math.sqrt(l), u = Math.atan2(c, a), f = Math.sin((1 - t) * u) / c, h = Math.sin(t * u) / c;
    return this._w = o * f + this._w * h, this._x = i * f + this._x * h, this._y = s * f + this._y * h, this._z = r * f + this._z * h, this._onChangeCallback(), this;
  }
  slerpQuaternions(e, t, i) {
    return this.copy(e).slerp(t, i);
  }
  random() {
    const e = Math.random(), t = Math.sqrt(1 - e), i = Math.sqrt(e), s = 2 * Math.PI * Math.random(), r = 2 * Math.PI * Math.random();
    return this.set(
      t * Math.cos(s),
      i * Math.sin(r),
      i * Math.cos(r),
      t * Math.sin(s)
    );
  }
  equals(e) {
    return e._x === this._x && e._y === this._y && e._z === this._z && e._w === this._w;
  }
  fromArray(e, t = 0) {
    return this._x = e[t], this._y = e[t + 1], this._z = e[t + 2], this._w = e[t + 3], this._onChangeCallback(), this;
  }
  toArray(e = [], t = 0) {
    return e[t] = this._x, e[t + 1] = this._y, e[t + 2] = this._z, e[t + 3] = this._w, e;
  }
  fromBufferAttribute(e, t) {
    return this._x = e.getX(t), this._y = e.getY(t), this._z = e.getZ(t), this._w = e.getW(t), this;
  }
  toJSON() {
    return this.toArray();
  }
  _onChange(e) {
    return this._onChangeCallback = e, this;
  }
  _onChangeCallback() {
  }
  *[Symbol.iterator]() {
    yield this._x, yield this._y, yield this._z, yield this._w;
  }
}
class H {
  constructor(e = 0, t = 0, i = 0) {
    H.prototype.isVector3 = !0, this.x = e, this.y = t, this.z = i;
  }
  set(e, t, i) {
    return i === void 0 && (i = this.z), this.x = e, this.y = t, this.z = i, this;
  }
  setScalar(e) {
    return this.x = e, this.y = e, this.z = e, this;
  }
  setX(e) {
    return this.x = e, this;
  }
  setY(e) {
    return this.y = e, this;
  }
  setZ(e) {
    return this.z = e, this;
  }
  setComponent(e, t) {
    switch (e) {
      case 0:
        this.x = t;
        break;
      case 1:
        this.y = t;
        break;
      case 2:
        this.z = t;
        break;
      default:
        throw new Error("index is out of range: " + e);
    }
    return this;
  }
  getComponent(e) {
    switch (e) {
      case 0:
        return this.x;
      case 1:
        return this.y;
      case 2:
        return this.z;
      default:
        throw new Error("index is out of range: " + e);
    }
  }
  clone() {
    return new this.constructor(this.x, this.y, this.z);
  }
  copy(e) {
    return this.x = e.x, this.y = e.y, this.z = e.z, this;
  }
  add(e) {
    return this.x += e.x, this.y += e.y, this.z += e.z, this;
  }
  addScalar(e) {
    return this.x += e, this.y += e, this.z += e, this;
  }
  addVectors(e, t) {
    return this.x = e.x + t.x, this.y = e.y + t.y, this.z = e.z + t.z, this;
  }
  addScaledVector(e, t) {
    return this.x += e.x * t, this.y += e.y * t, this.z += e.z * t, this;
  }
  sub(e) {
    return this.x -= e.x, this.y -= e.y, this.z -= e.z, this;
  }
  subScalar(e) {
    return this.x -= e, this.y -= e, this.z -= e, this;
  }
  subVectors(e, t) {
    return this.x = e.x - t.x, this.y = e.y - t.y, this.z = e.z - t.z, this;
  }
  multiply(e) {
    return this.x *= e.x, this.y *= e.y, this.z *= e.z, this;
  }
  multiplyScalar(e) {
    return this.x *= e, this.y *= e, this.z *= e, this;
  }
  multiplyVectors(e, t) {
    return this.x = e.x * t.x, this.y = e.y * t.y, this.z = e.z * t.z, this;
  }
  applyEuler(e) {
    return this.applyQuaternion(rf.setFromEuler(e));
  }
  applyAxisAngle(e, t) {
    return this.applyQuaternion(rf.setFromAxisAngle(e, t));
  }
  applyMatrix3(e) {
    const t = this.x, i = this.y, s = this.z, r = e.elements;
    return this.x = r[0] * t + r[3] * i + r[6] * s, this.y = r[1] * t + r[4] * i + r[7] * s, this.z = r[2] * t + r[5] * i + r[8] * s, this;
  }
  applyNormalMatrix(e) {
    return this.applyMatrix3(e).normalize();
  }
  applyMatrix4(e) {
    const t = this.x, i = this.y, s = this.z, r = e.elements, o = 1 / (r[3] * t + r[7] * i + r[11] * s + r[15]);
    return this.x = (r[0] * t + r[4] * i + r[8] * s + r[12]) * o, this.y = (r[1] * t + r[5] * i + r[9] * s + r[13]) * o, this.z = (r[2] * t + r[6] * i + r[10] * s + r[14]) * o, this;
  }
  applyQuaternion(e) {
    const t = this.x, i = this.y, s = this.z, r = e.x, o = e.y, a = e.z, l = e.w, c = l * t + o * s - a * i, u = l * i + a * t - r * s, f = l * s + r * i - o * t, h = -r * t - o * i - a * s;
    return this.x = c * l + h * -r + u * -a - f * -o, this.y = u * l + h * -o + f * -r - c * -a, this.z = f * l + h * -a + c * -o - u * -r, this;
  }
  project(e) {
    return this.applyMatrix4(e.matrixWorldInverse).applyMatrix4(e.projectionMatrix);
  }
  unproject(e) {
    return this.applyMatrix4(e.projectionMatrixInverse).applyMatrix4(e.matrixWorld);
  }
  transformDirection(e) {
    const t = this.x, i = this.y, s = this.z, r = e.elements;
    return this.x = r[0] * t + r[4] * i + r[8] * s, this.y = r[1] * t + r[5] * i + r[9] * s, this.z = r[2] * t + r[6] * i + r[10] * s, this.normalize();
  }
  divide(e) {
    return this.x /= e.x, this.y /= e.y, this.z /= e.z, this;
  }
  divideScalar(e) {
    return this.multiplyScalar(1 / e);
  }
  min(e) {
    return this.x = Math.min(this.x, e.x), this.y = Math.min(this.y, e.y), this.z = Math.min(this.z, e.z), this;
  }
  max(e) {
    return this.x = Math.max(this.x, e.x), this.y = Math.max(this.y, e.y), this.z = Math.max(this.z, e.z), this;
  }
  clamp(e, t) {
    return this.x = Math.max(e.x, Math.min(t.x, this.x)), this.y = Math.max(e.y, Math.min(t.y, this.y)), this.z = Math.max(e.z, Math.min(t.z, this.z)), this;
  }
  clampScalar(e, t) {
    return this.x = Math.max(e, Math.min(t, this.x)), this.y = Math.max(e, Math.min(t, this.y)), this.z = Math.max(e, Math.min(t, this.z)), this;
  }
  clampLength(e, t) {
    const i = this.length();
    return this.divideScalar(i || 1).multiplyScalar(Math.max(e, Math.min(t, i)));
  }
  floor() {
    return this.x = Math.floor(this.x), this.y = Math.floor(this.y), this.z = Math.floor(this.z), this;
  }
  ceil() {
    return this.x = Math.ceil(this.x), this.y = Math.ceil(this.y), this.z = Math.ceil(this.z), this;
  }
  round() {
    return this.x = Math.round(this.x), this.y = Math.round(this.y), this.z = Math.round(this.z), this;
  }
  roundToZero() {
    return this.x = Math.trunc(this.x), this.y = Math.trunc(this.y), this.z = Math.trunc(this.z), this;
  }
  negate() {
    return this.x = -this.x, this.y = -this.y, this.z = -this.z, this;
  }
  dot(e) {
    return this.x * e.x + this.y * e.y + this.z * e.z;
  }
  // TODO lengthSquared?
  lengthSq() {
    return this.x * this.x + this.y * this.y + this.z * this.z;
  }
  length() {
    return Math.sqrt(this.x * this.x + this.y * this.y + this.z * this.z);
  }
  manhattanLength() {
    return Math.abs(this.x) + Math.abs(this.y) + Math.abs(this.z);
  }
  normalize() {
    return this.divideScalar(this.length() || 1);
  }
  setLength(e) {
    return this.normalize().multiplyScalar(e);
  }
  lerp(e, t) {
    return this.x += (e.x - this.x) * t, this.y += (e.y - this.y) * t, this.z += (e.z - this.z) * t, this;
  }
  lerpVectors(e, t, i) {
    return this.x = e.x + (t.x - e.x) * i, this.y = e.y + (t.y - e.y) * i, this.z = e.z + (t.z - e.z) * i, this;
  }
  cross(e) {
    return this.crossVectors(this, e);
  }
  crossVectors(e, t) {
    const i = e.x, s = e.y, r = e.z, o = t.x, a = t.y, l = t.z;
    return this.x = s * l - r * a, this.y = r * o - i * l, this.z = i * a - s * o, this;
  }
  projectOnVector(e) {
    const t = e.lengthSq();
    if (t === 0) return this.set(0, 0, 0);
    const i = e.dot(this) / t;
    return this.copy(e).multiplyScalar(i);
  }
  projectOnPlane(e) {
    return Jo.copy(this).projectOnVector(e), this.sub(Jo);
  }
  reflect(e) {
    return this.sub(Jo.copy(e).multiplyScalar(2 * this.dot(e)));
  }
  angleTo(e) {
    const t = Math.sqrt(this.lengthSq() * e.lengthSq());
    if (t === 0) return Math.PI / 2;
    const i = this.dot(e) / t;
    return Math.acos(tn(i, -1, 1));
  }
  distanceTo(e) {
    return Math.sqrt(this.distanceToSquared(e));
  }
  distanceToSquared(e) {
    const t = this.x - e.x, i = this.y - e.y, s = this.z - e.z;
    return t * t + i * i + s * s;
  }
  manhattanDistanceTo(e) {
    return Math.abs(this.x - e.x) + Math.abs(this.y - e.y) + Math.abs(this.z - e.z);
  }
  setFromSpherical(e) {
    return this.setFromSphericalCoords(e.radius, e.phi, e.theta);
  }
  setFromSphericalCoords(e, t, i) {
    const s = Math.sin(t) * e;
    return this.x = s * Math.sin(i), this.y = Math.cos(t) * e, this.z = s * Math.cos(i), this;
  }
  setFromCylindrical(e) {
    return this.setFromCylindricalCoords(e.radius, e.theta, e.y);
  }
  setFromCylindricalCoords(e, t, i) {
    return this.x = e * Math.sin(t), this.y = i, this.z = e * Math.cos(t), this;
  }
  setFromMatrixPosition(e) {
    const t = e.elements;
    return this.x = t[12], this.y = t[13], this.z = t[14], this;
  }
  setFromMatrixScale(e) {
    const t = this.setFromMatrixColumn(e, 0).length(), i = this.setFromMatrixColumn(e, 1).length(), s = this.setFromMatrixColumn(e, 2).length();
    return this.x = t, this.y = i, this.z = s, this;
  }
  setFromMatrixColumn(e, t) {
    return this.fromArray(e.elements, t * 4);
  }
  setFromMatrix3Column(e, t) {
    return this.fromArray(e.elements, t * 3);
  }
  setFromEuler(e) {
    return this.x = e._x, this.y = e._y, this.z = e._z, this;
  }
  setFromColor(e) {
    return this.x = e.r, this.y = e.g, this.z = e.b, this;
  }
  equals(e) {
    return e.x === this.x && e.y === this.y && e.z === this.z;
  }
  fromArray(e, t = 0) {
    return this.x = e[t], this.y = e[t + 1], this.z = e[t + 2], this;
  }
  toArray(e = [], t = 0) {
    return e[t] = this.x, e[t + 1] = this.y, e[t + 2] = this.z, e;
  }
  fromBufferAttribute(e, t) {
    return this.x = e.getX(t), this.y = e.getY(t), this.z = e.getZ(t), this;
  }
  random() {
    return this.x = Math.random(), this.y = Math.random(), this.z = Math.random(), this;
  }
  randomDirection() {
    const e = (Math.random() - 0.5) * 2, t = Math.random() * Math.PI * 2, i = Math.sqrt(1 - e ** 2);
    return this.x = i * Math.cos(t), this.y = i * Math.sin(t), this.z = e, this;
  }
  *[Symbol.iterator]() {
    yield this.x, yield this.y, yield this.z;
  }
}
const Jo = /* @__PURE__ */ new H(), rf = /* @__PURE__ */ new Mn();
class Wr {
  constructor(e = new H(1 / 0, 1 / 0, 1 / 0), t = new H(-1 / 0, -1 / 0, -1 / 0)) {
    this.isBox3 = !0, this.min = e, this.max = t;
  }
  set(e, t) {
    return this.min.copy(e), this.max.copy(t), this;
  }
  setFromArray(e) {
    this.makeEmpty();
    for (let t = 0, i = e.length; t < i; t += 3)
      this.expandByPoint(Zn.fromArray(e, t));
    return this;
  }
  setFromBufferAttribute(e) {
    this.makeEmpty();
    for (let t = 0, i = e.count; t < i; t++)
      this.expandByPoint(Zn.fromBufferAttribute(e, t));
    return this;
  }
  setFromPoints(e) {
    this.makeEmpty();
    for (let t = 0, i = e.length; t < i; t++)
      this.expandByPoint(e[t]);
    return this;
  }
  setFromCenterAndSize(e, t) {
    const i = Zn.copy(t).multiplyScalar(0.5);
    return this.min.copy(e).sub(i), this.max.copy(e).add(i), this;
  }
  setFromObject(e, t = !1) {
    return this.makeEmpty(), this.expandByObject(e, t);
  }
  clone() {
    return new this.constructor().copy(this);
  }
  copy(e) {
    return this.min.copy(e.min), this.max.copy(e.max), this;
  }
  makeEmpty() {
    return this.min.x = this.min.y = this.min.z = 1 / 0, this.max.x = this.max.y = this.max.z = -1 / 0, this;
  }
  isEmpty() {
    return this.max.x < this.min.x || this.max.y < this.min.y || this.max.z < this.min.z;
  }
  getCenter(e) {
    return this.isEmpty() ? e.set(0, 0, 0) : e.addVectors(this.min, this.max).multiplyScalar(0.5);
  }
  getSize(e) {
    return this.isEmpty() ? e.set(0, 0, 0) : e.subVectors(this.max, this.min);
  }
  expandByPoint(e) {
    return this.min.min(e), this.max.max(e), this;
  }
  expandByVector(e) {
    return this.min.sub(e), this.max.add(e), this;
  }
  expandByScalar(e) {
    return this.min.addScalar(-e), this.max.addScalar(e), this;
  }
  expandByObject(e, t = !1) {
    if (e.updateWorldMatrix(!1, !1), e.boundingBox !== void 0)
      e.boundingBox === null && e.computeBoundingBox(), ms.copy(e.boundingBox), ms.applyMatrix4(e.matrixWorld), this.union(ms);
    else {
      const s = e.geometry;
      if (s !== void 0)
        if (t && s.attributes !== void 0 && s.attributes.position !== void 0) {
          const r = s.attributes.position;
          for (let o = 0, a = r.count; o < a; o++)
            Zn.fromBufferAttribute(r, o).applyMatrix4(e.matrixWorld), this.expandByPoint(Zn);
        } else
          s.boundingBox === null && s.computeBoundingBox(), ms.copy(s.boundingBox), ms.applyMatrix4(e.matrixWorld), this.union(ms);
    }
    const i = e.children;
    for (let s = 0, r = i.length; s < r; s++)
      this.expandByObject(i[s], t);
    return this;
  }
  containsPoint(e) {
    return !(e.x < this.min.x || e.x > this.max.x || e.y < this.min.y || e.y > this.max.y || e.z < this.min.z || e.z > this.max.z);
  }
  containsBox(e) {
    return this.min.x <= e.min.x && e.max.x <= this.max.x && this.min.y <= e.min.y && e.max.y <= this.max.y && this.min.z <= e.min.z && e.max.z <= this.max.z;
  }
  getParameter(e, t) {
    return t.set(
      (e.x - this.min.x) / (this.max.x - this.min.x),
      (e.y - this.min.y) / (this.max.y - this.min.y),
      (e.z - this.min.z) / (this.max.z - this.min.z)
    );
  }
  intersectsBox(e) {
    return !(e.max.x < this.min.x || e.min.x > this.max.x || e.max.y < this.min.y || e.min.y > this.max.y || e.max.z < this.min.z || e.min.z > this.max.z);
  }
  intersectsSphere(e) {
    return this.clampPoint(e.center, Zn), Zn.distanceToSquared(e.center) <= e.radius * e.radius;
  }
  intersectsPlane(e) {
    let t, i;
    return e.normal.x > 0 ? (t = e.normal.x * this.min.x, i = e.normal.x * this.max.x) : (t = e.normal.x * this.max.x, i = e.normal.x * this.min.x), e.normal.y > 0 ? (t += e.normal.y * this.min.y, i += e.normal.y * this.max.y) : (t += e.normal.y * this.max.y, i += e.normal.y * this.min.y), e.normal.z > 0 ? (t += e.normal.z * this.min.z, i += e.normal.z * this.max.z) : (t += e.normal.z * this.max.z, i += e.normal.z * this.min.z), t <= -e.constant && i >= -e.constant;
  }
  intersectsTriangle(e) {
    if (this.isEmpty())
      return !1;
    this.getCenter(fr), Qr.subVectors(this.max, fr), gs.subVectors(e.a, fr), _s.subVectors(e.b, fr), vs.subVectors(e.c, fr), Si.subVectors(_s, gs), Ei.subVectors(vs, _s), Wi.subVectors(gs, vs);
    let t = [
      0,
      -Si.z,
      Si.y,
      0,
      -Ei.z,
      Ei.y,
      0,
      -Wi.z,
      Wi.y,
      Si.z,
      0,
      -Si.x,
      Ei.z,
      0,
      -Ei.x,
      Wi.z,
      0,
      -Wi.x,
      -Si.y,
      Si.x,
      0,
      -Ei.y,
      Ei.x,
      0,
      -Wi.y,
      Wi.x,
      0
    ];
    return !Qo(t, gs, _s, vs, Qr) || (t = [1, 0, 0, 0, 1, 0, 0, 0, 1], !Qo(t, gs, _s, vs, Qr)) ? !1 : (ea.crossVectors(Si, Ei), t = [ea.x, ea.y, ea.z], Qo(t, gs, _s, vs, Qr));
  }
  clampPoint(e, t) {
    return t.copy(e).clamp(this.min, this.max);
  }
  distanceToPoint(e) {
    return this.clampPoint(e, Zn).distanceTo(e);
  }
  getBoundingSphere(e) {
    return this.isEmpty() ? e.makeEmpty() : (this.getCenter(e.center), e.radius = this.getSize(Zn).length() * 0.5), e;
  }
  intersect(e) {
    return this.min.max(e.min), this.max.min(e.max), this.isEmpty() && this.makeEmpty(), this;
  }
  union(e) {
    return this.min.min(e.min), this.max.max(e.max), this;
  }
  applyMatrix4(e) {
    return this.isEmpty() ? this : (Kn[0].set(this.min.x, this.min.y, this.min.z).applyMatrix4(e), Kn[1].set(this.min.x, this.min.y, this.max.z).applyMatrix4(e), Kn[2].set(this.min.x, this.max.y, this.min.z).applyMatrix4(e), Kn[3].set(this.min.x, this.max.y, this.max.z).applyMatrix4(e), Kn[4].set(this.max.x, this.min.y, this.min.z).applyMatrix4(e), Kn[5].set(this.max.x, this.min.y, this.max.z).applyMatrix4(e), Kn[6].set(this.max.x, this.max.y, this.min.z).applyMatrix4(e), Kn[7].set(this.max.x, this.max.y, this.max.z).applyMatrix4(e), this.setFromPoints(Kn), this);
  }
  translate(e) {
    return this.min.add(e), this.max.add(e), this;
  }
  equals(e) {
    return e.min.equals(this.min) && e.max.equals(this.max);
  }
}
const Kn = [
  /* @__PURE__ */ new H(),
  /* @__PURE__ */ new H(),
  /* @__PURE__ */ new H(),
  /* @__PURE__ */ new H(),
  /* @__PURE__ */ new H(),
  /* @__PURE__ */ new H(),
  /* @__PURE__ */ new H(),
  /* @__PURE__ */ new H()
], Zn = /* @__PURE__ */ new H(), ms = /* @__PURE__ */ new Wr(), gs = /* @__PURE__ */ new H(), _s = /* @__PURE__ */ new H(), vs = /* @__PURE__ */ new H(), Si = /* @__PURE__ */ new H(), Ei = /* @__PURE__ */ new H(), Wi = /* @__PURE__ */ new H(), fr = /* @__PURE__ */ new H(), Qr = /* @__PURE__ */ new H(), ea = /* @__PURE__ */ new H(), ji = /* @__PURE__ */ new H();
function Qo(n, e, t, i, s) {
  for (let r = 0, o = n.length - 3; r <= o; r += 3) {
    ji.fromArray(n, r);
    const a = s.x * Math.abs(ji.x) + s.y * Math.abs(ji.y) + s.z * Math.abs(ji.z), l = e.dot(ji), c = t.dot(ji), u = i.dot(ji);
    if (Math.max(-Math.max(l, c, u), Math.min(l, c, u)) > a)
      return !1;
  }
  return !0;
}
const vS = /* @__PURE__ */ new Wr(), hr = /* @__PURE__ */ new H(), el = /* @__PURE__ */ new H();
class vc {
  constructor(e = new H(), t = -1) {
    this.center = e, this.radius = t;
  }
  set(e, t) {
    return this.center.copy(e), this.radius = t, this;
  }
  setFromPoints(e, t) {
    const i = this.center;
    t !== void 0 ? i.copy(t) : vS.setFromPoints(e).getCenter(i);
    let s = 0;
    for (let r = 0, o = e.length; r < o; r++)
      s = Math.max(s, i.distanceToSquared(e[r]));
    return this.radius = Math.sqrt(s), this;
  }
  copy(e) {
    return this.center.copy(e.center), this.radius = e.radius, this;
  }
  isEmpty() {
    return this.radius < 0;
  }
  makeEmpty() {
    return this.center.set(0, 0, 0), this.radius = -1, this;
  }
  containsPoint(e) {
    return e.distanceToSquared(this.center) <= this.radius * this.radius;
  }
  distanceToPoint(e) {
    return e.distanceTo(this.center) - this.radius;
  }
  intersectsSphere(e) {
    const t = this.radius + e.radius;
    return e.center.distanceToSquared(this.center) <= t * t;
  }
  intersectsBox(e) {
    return e.intersectsSphere(this);
  }
  intersectsPlane(e) {
    return Math.abs(e.distanceToPoint(this.center)) <= this.radius;
  }
  clampPoint(e, t) {
    const i = this.center.distanceToSquared(e);
    return t.copy(e), i > this.radius * this.radius && (t.sub(this.center).normalize(), t.multiplyScalar(this.radius).add(this.center)), t;
  }
  getBoundingBox(e) {
    return this.isEmpty() ? (e.makeEmpty(), e) : (e.set(this.center, this.center), e.expandByScalar(this.radius), e);
  }
  applyMatrix4(e) {
    return this.center.applyMatrix4(e), this.radius = this.radius * e.getMaxScaleOnAxis(), this;
  }
  translate(e) {
    return this.center.add(e), this;
  }
  expandByPoint(e) {
    if (this.isEmpty())
      return this.center.copy(e), this.radius = 0, this;
    hr.subVectors(e, this.center);
    const t = hr.lengthSq();
    if (t > this.radius * this.radius) {
      const i = Math.sqrt(t), s = (i - this.radius) * 0.5;
      this.center.addScaledVector(hr, s / i), this.radius += s;
    }
    return this;
  }
  union(e) {
    return e.isEmpty() ? this : this.isEmpty() ? (this.copy(e), this) : (this.center.equals(e.center) === !0 ? this.radius = Math.max(this.radius, e.radius) : (el.subVectors(e.center, this.center).setLength(e.radius), this.expandByPoint(hr.copy(e.center).add(el)), this.expandByPoint(hr.copy(e.center).sub(el))), this);
  }
  equals(e) {
    return e.center.equals(this.center) && e.radius === this.radius;
  }
  clone() {
    return new this.constructor().copy(this);
  }
}
const Jn = /* @__PURE__ */ new H(), tl = /* @__PURE__ */ new H(), ta = /* @__PURE__ */ new H(), Ti = /* @__PURE__ */ new H(), nl = /* @__PURE__ */ new H(), na = /* @__PURE__ */ new H(), il = /* @__PURE__ */ new H();
class Xd {
  constructor(e = new H(), t = new H(0, 0, -1)) {
    this.origin = e, this.direction = t;
  }
  set(e, t) {
    return this.origin.copy(e), this.direction.copy(t), this;
  }
  copy(e) {
    return this.origin.copy(e.origin), this.direction.copy(e.direction), this;
  }
  at(e, t) {
    return t.copy(this.origin).addScaledVector(this.direction, e);
  }
  lookAt(e) {
    return this.direction.copy(e).sub(this.origin).normalize(), this;
  }
  recast(e) {
    return this.origin.copy(this.at(e, Jn)), this;
  }
  closestPointToPoint(e, t) {
    t.subVectors(e, this.origin);
    const i = t.dot(this.direction);
    return i < 0 ? t.copy(this.origin) : t.copy(this.origin).addScaledVector(this.direction, i);
  }
  distanceToPoint(e) {
    return Math.sqrt(this.distanceSqToPoint(e));
  }
  distanceSqToPoint(e) {
    const t = Jn.subVectors(e, this.origin).dot(this.direction);
    return t < 0 ? this.origin.distanceToSquared(e) : (Jn.copy(this.origin).addScaledVector(this.direction, t), Jn.distanceToSquared(e));
  }
  distanceSqToSegment(e, t, i, s) {
    tl.copy(e).add(t).multiplyScalar(0.5), ta.copy(t).sub(e).normalize(), Ti.copy(this.origin).sub(tl);
    const r = e.distanceTo(t) * 0.5, o = -this.direction.dot(ta), a = Ti.dot(this.direction), l = -Ti.dot(ta), c = Ti.lengthSq(), u = Math.abs(1 - o * o);
    let f, h, m, x;
    if (u > 0)
      if (f = o * l - a, h = o * a - l, x = r * u, f >= 0)
        if (h >= -x)
          if (h <= x) {
            const _ = 1 / u;
            f *= _, h *= _, m = f * (f + o * h + 2 * a) + h * (o * f + h + 2 * l) + c;
          } else
            h = r, f = Math.max(0, -(o * h + a)), m = -f * f + h * (h + 2 * l) + c;
        else
          h = -r, f = Math.max(0, -(o * h + a)), m = -f * f + h * (h + 2 * l) + c;
      else
        h <= -x ? (f = Math.max(0, -(-o * r + a)), h = f > 0 ? -r : Math.min(Math.max(-r, -l), r), m = -f * f + h * (h + 2 * l) + c) : h <= x ? (f = 0, h = Math.min(Math.max(-r, -l), r), m = h * (h + 2 * l) + c) : (f = Math.max(0, -(o * r + a)), h = f > 0 ? r : Math.min(Math.max(-r, -l), r), m = -f * f + h * (h + 2 * l) + c);
    else
      h = o > 0 ? -r : r, f = Math.max(0, -(o * h + a)), m = -f * f + h * (h + 2 * l) + c;
    return i && i.copy(this.origin).addScaledVector(this.direction, f), s && s.copy(tl).addScaledVector(ta, h), m;
  }
  intersectSphere(e, t) {
    Jn.subVectors(e.center, this.origin);
    const i = Jn.dot(this.direction), s = Jn.dot(Jn) - i * i, r = e.radius * e.radius;
    if (s > r) return null;
    const o = Math.sqrt(r - s), a = i - o, l = i + o;
    return l < 0 ? null : a < 0 ? this.at(l, t) : this.at(a, t);
  }
  intersectsSphere(e) {
    return this.distanceSqToPoint(e.center) <= e.radius * e.radius;
  }
  distanceToPlane(e) {
    const t = e.normal.dot(this.direction);
    if (t === 0)
      return e.distanceToPoint(this.origin) === 0 ? 0 : null;
    const i = -(this.origin.dot(e.normal) + e.constant) / t;
    return i >= 0 ? i : null;
  }
  intersectPlane(e, t) {
    const i = this.distanceToPlane(e);
    return i === null ? null : this.at(i, t);
  }
  intersectsPlane(e) {
    const t = e.distanceToPoint(this.origin);
    return t === 0 || e.normal.dot(this.direction) * t < 0;
  }
  intersectBox(e, t) {
    let i, s, r, o, a, l;
    const c = 1 / this.direction.x, u = 1 / this.direction.y, f = 1 / this.direction.z, h = this.origin;
    return c >= 0 ? (i = (e.min.x - h.x) * c, s = (e.max.x - h.x) * c) : (i = (e.max.x - h.x) * c, s = (e.min.x - h.x) * c), u >= 0 ? (r = (e.min.y - h.y) * u, o = (e.max.y - h.y) * u) : (r = (e.max.y - h.y) * u, o = (e.min.y - h.y) * u), i > o || r > s || ((r > i || isNaN(i)) && (i = r), (o < s || isNaN(s)) && (s = o), f >= 0 ? (a = (e.min.z - h.z) * f, l = (e.max.z - h.z) * f) : (a = (e.max.z - h.z) * f, l = (e.min.z - h.z) * f), i > l || a > s) || ((a > i || i !== i) && (i = a), (l < s || s !== s) && (s = l), s < 0) ? null : this.at(i >= 0 ? i : s, t);
  }
  intersectsBox(e) {
    return this.intersectBox(e, Jn) !== null;
  }
  intersectTriangle(e, t, i, s, r) {
    nl.subVectors(t, e), na.subVectors(i, e), il.crossVectors(nl, na);
    let o = this.direction.dot(il), a;
    if (o > 0) {
      if (s) return null;
      a = 1;
    } else if (o < 0)
      a = -1, o = -o;
    else
      return null;
    Ti.subVectors(this.origin, e);
    const l = a * this.direction.dot(na.crossVectors(Ti, na));
    if (l < 0)
      return null;
    const c = a * this.direction.dot(nl.cross(Ti));
    if (c < 0 || l + c > o)
      return null;
    const u = -a * Ti.dot(il);
    return u < 0 ? null : this.at(u / o, r);
  }
  applyMatrix4(e) {
    return this.origin.applyMatrix4(e), this.direction.transformDirection(e), this;
  }
  equals(e) {
    return e.origin.equals(this.origin) && e.direction.equals(this.direction);
  }
  clone() {
    return new this.constructor().copy(this);
  }
}
class Tt {
  constructor(e, t, i, s, r, o, a, l, c, u, f, h, m, x, _, d) {
    Tt.prototype.isMatrix4 = !0, this.elements = [
      1,
      0,
      0,
      0,
      0,
      1,
      0,
      0,
      0,
      0,
      1,
      0,
      0,
      0,
      0,
      1
    ], e !== void 0 && this.set(e, t, i, s, r, o, a, l, c, u, f, h, m, x, _, d);
  }
  set(e, t, i, s, r, o, a, l, c, u, f, h, m, x, _, d) {
    const p = this.elements;
    return p[0] = e, p[4] = t, p[8] = i, p[12] = s, p[1] = r, p[5] = o, p[9] = a, p[13] = l, p[2] = c, p[6] = u, p[10] = f, p[14] = h, p[3] = m, p[7] = x, p[11] = _, p[15] = d, this;
  }
  identity() {
    return this.set(
      1,
      0,
      0,
      0,
      0,
      1,
      0,
      0,
      0,
      0,
      1,
      0,
      0,
      0,
      0,
      1
    ), this;
  }
  clone() {
    return new Tt().fromArray(this.elements);
  }
  copy(e) {
    const t = this.elements, i = e.elements;
    return t[0] = i[0], t[1] = i[1], t[2] = i[2], t[3] = i[3], t[4] = i[4], t[5] = i[5], t[6] = i[6], t[7] = i[7], t[8] = i[8], t[9] = i[9], t[10] = i[10], t[11] = i[11], t[12] = i[12], t[13] = i[13], t[14] = i[14], t[15] = i[15], this;
  }
  copyPosition(e) {
    const t = this.elements, i = e.elements;
    return t[12] = i[12], t[13] = i[13], t[14] = i[14], this;
  }
  setFromMatrix3(e) {
    const t = e.elements;
    return this.set(
      t[0],
      t[3],
      t[6],
      0,
      t[1],
      t[4],
      t[7],
      0,
      t[2],
      t[5],
      t[8],
      0,
      0,
      0,
      0,
      1
    ), this;
  }
  extractBasis(e, t, i) {
    return e.setFromMatrixColumn(this, 0), t.setFromMatrixColumn(this, 1), i.setFromMatrixColumn(this, 2), this;
  }
  makeBasis(e, t, i) {
    return this.set(
      e.x,
      t.x,
      i.x,
      0,
      e.y,
      t.y,
      i.y,
      0,
      e.z,
      t.z,
      i.z,
      0,
      0,
      0,
      0,
      1
    ), this;
  }
  extractRotation(e) {
    const t = this.elements, i = e.elements, s = 1 / xs.setFromMatrixColumn(e, 0).length(), r = 1 / xs.setFromMatrixColumn(e, 1).length(), o = 1 / xs.setFromMatrixColumn(e, 2).length();
    return t[0] = i[0] * s, t[1] = i[1] * s, t[2] = i[2] * s, t[3] = 0, t[4] = i[4] * r, t[5] = i[5] * r, t[6] = i[6] * r, t[7] = 0, t[8] = i[8] * o, t[9] = i[9] * o, t[10] = i[10] * o, t[11] = 0, t[12] = 0, t[13] = 0, t[14] = 0, t[15] = 1, this;
  }
  makeRotationFromEuler(e) {
    const t = this.elements, i = e.x, s = e.y, r = e.z, o = Math.cos(i), a = Math.sin(i), l = Math.cos(s), c = Math.sin(s), u = Math.cos(r), f = Math.sin(r);
    if (e.order === "XYZ") {
      const h = o * u, m = o * f, x = a * u, _ = a * f;
      t[0] = l * u, t[4] = -l * f, t[8] = c, t[1] = m + x * c, t[5] = h - _ * c, t[9] = -a * l, t[2] = _ - h * c, t[6] = x + m * c, t[10] = o * l;
    } else if (e.order === "YXZ") {
      const h = l * u, m = l * f, x = c * u, _ = c * f;
      t[0] = h + _ * a, t[4] = x * a - m, t[8] = o * c, t[1] = o * f, t[5] = o * u, t[9] = -a, t[2] = m * a - x, t[6] = _ + h * a, t[10] = o * l;
    } else if (e.order === "ZXY") {
      const h = l * u, m = l * f, x = c * u, _ = c * f;
      t[0] = h - _ * a, t[4] = -o * f, t[8] = x + m * a, t[1] = m + x * a, t[5] = o * u, t[9] = _ - h * a, t[2] = -o * c, t[6] = a, t[10] = o * l;
    } else if (e.order === "ZYX") {
      const h = o * u, m = o * f, x = a * u, _ = a * f;
      t[0] = l * u, t[4] = x * c - m, t[8] = h * c + _, t[1] = l * f, t[5] = _ * c + h, t[9] = m * c - x, t[2] = -c, t[6] = a * l, t[10] = o * l;
    } else if (e.order === "YZX") {
      const h = o * l, m = o * c, x = a * l, _ = a * c;
      t[0] = l * u, t[4] = _ - h * f, t[8] = x * f + m, t[1] = f, t[5] = o * u, t[9] = -a * u, t[2] = -c * u, t[6] = m * f + x, t[10] = h - _ * f;
    } else if (e.order === "XZY") {
      const h = o * l, m = o * c, x = a * l, _ = a * c;
      t[0] = l * u, t[4] = -f, t[8] = c * u, t[1] = h * f + _, t[5] = o * u, t[9] = m * f - x, t[2] = x * f - m, t[6] = a * u, t[10] = _ * f + h;
    }
    return t[3] = 0, t[7] = 0, t[11] = 0, t[12] = 0, t[13] = 0, t[14] = 0, t[15] = 1, this;
  }
  makeRotationFromQuaternion(e) {
    return this.compose(xS, e, yS);
  }
  lookAt(e, t, i) {
    const s = this.elements;
    return on.subVectors(e, t), on.lengthSq() === 0 && (on.z = 1), on.normalize(), Ai.crossVectors(i, on), Ai.lengthSq() === 0 && (Math.abs(i.z) === 1 ? on.x += 1e-4 : on.z += 1e-4, on.normalize(), Ai.crossVectors(i, on)), Ai.normalize(), ia.crossVectors(on, Ai), s[0] = Ai.x, s[4] = ia.x, s[8] = on.x, s[1] = Ai.y, s[5] = ia.y, s[9] = on.y, s[2] = Ai.z, s[6] = ia.z, s[10] = on.z, this;
  }
  multiply(e) {
    return this.multiplyMatrices(this, e);
  }
  premultiply(e) {
    return this.multiplyMatrices(e, this);
  }
  multiplyMatrices(e, t) {
    const i = e.elements, s = t.elements, r = this.elements, o = i[0], a = i[4], l = i[8], c = i[12], u = i[1], f = i[5], h = i[9], m = i[13], x = i[2], _ = i[6], d = i[10], p = i[14], y = i[3], g = i[7], T = i[11], P = i[15], D = s[0], A = s[4], G = s[8], S = s[12], w = s[1], j = s[5], K = s[9], F = s[13], V = s[2], X = s[6], oe = s[10], W = s[14], Z = s[3], me = s[7], be = s[11], $ = s[15];
    return r[0] = o * D + a * w + l * V + c * Z, r[4] = o * A + a * j + l * X + c * me, r[8] = o * G + a * K + l * oe + c * be, r[12] = o * S + a * F + l * W + c * $, r[1] = u * D + f * w + h * V + m * Z, r[5] = u * A + f * j + h * X + m * me, r[9] = u * G + f * K + h * oe + m * be, r[13] = u * S + f * F + h * W + m * $, r[2] = x * D + _ * w + d * V + p * Z, r[6] = x * A + _ * j + d * X + p * me, r[10] = x * G + _ * K + d * oe + p * be, r[14] = x * S + _ * F + d * W + p * $, r[3] = y * D + g * w + T * V + P * Z, r[7] = y * A + g * j + T * X + P * me, r[11] = y * G + g * K + T * oe + P * be, r[15] = y * S + g * F + T * W + P * $, this;
  }
  multiplyScalar(e) {
    const t = this.elements;
    return t[0] *= e, t[4] *= e, t[8] *= e, t[12] *= e, t[1] *= e, t[5] *= e, t[9] *= e, t[13] *= e, t[2] *= e, t[6] *= e, t[10] *= e, t[14] *= e, t[3] *= e, t[7] *= e, t[11] *= e, t[15] *= e, this;
  }
  determinant() {
    const e = this.elements, t = e[0], i = e[4], s = e[8], r = e[12], o = e[1], a = e[5], l = e[9], c = e[13], u = e[2], f = e[6], h = e[10], m = e[14], x = e[3], _ = e[7], d = e[11], p = e[15];
    return x * (+r * l * f - s * c * f - r * a * h + i * c * h + s * a * m - i * l * m) + _ * (+t * l * m - t * c * h + r * o * h - s * o * m + s * c * u - r * l * u) + d * (+t * c * f - t * a * m - r * o * f + i * o * m + r * a * u - i * c * u) + p * (-s * a * u - t * l * f + t * a * h + s * o * f - i * o * h + i * l * u);
  }
  transpose() {
    const e = this.elements;
    let t;
    return t = e[1], e[1] = e[4], e[4] = t, t = e[2], e[2] = e[8], e[8] = t, t = e[6], e[6] = e[9], e[9] = t, t = e[3], e[3] = e[12], e[12] = t, t = e[7], e[7] = e[13], e[13] = t, t = e[11], e[11] = e[14], e[14] = t, this;
  }
  setPosition(e, t, i) {
    const s = this.elements;
    return e.isVector3 ? (s[12] = e.x, s[13] = e.y, s[14] = e.z) : (s[12] = e, s[13] = t, s[14] = i), this;
  }
  invert() {
    const e = this.elements, t = e[0], i = e[1], s = e[2], r = e[3], o = e[4], a = e[5], l = e[6], c = e[7], u = e[8], f = e[9], h = e[10], m = e[11], x = e[12], _ = e[13], d = e[14], p = e[15], y = f * d * c - _ * h * c + _ * l * m - a * d * m - f * l * p + a * h * p, g = x * h * c - u * d * c - x * l * m + o * d * m + u * l * p - o * h * p, T = u * _ * c - x * f * c + x * a * m - o * _ * m - u * a * p + o * f * p, P = x * f * l - u * _ * l - x * a * h + o * _ * h + u * a * d - o * f * d, D = t * y + i * g + s * T + r * P;
    if (D === 0) return this.set(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0);
    const A = 1 / D;
    return e[0] = y * A, e[1] = (_ * h * r - f * d * r - _ * s * m + i * d * m + f * s * p - i * h * p) * A, e[2] = (a * d * r - _ * l * r + _ * s * c - i * d * c - a * s * p + i * l * p) * A, e[3] = (f * l * r - a * h * r - f * s * c + i * h * c + a * s * m - i * l * m) * A, e[4] = g * A, e[5] = (u * d * r - x * h * r + x * s * m - t * d * m - u * s * p + t * h * p) * A, e[6] = (x * l * r - o * d * r - x * s * c + t * d * c + o * s * p - t * l * p) * A, e[7] = (o * h * r - u * l * r + u * s * c - t * h * c - o * s * m + t * l * m) * A, e[8] = T * A, e[9] = (x * f * r - u * _ * r - x * i * m + t * _ * m + u * i * p - t * f * p) * A, e[10] = (o * _ * r - x * a * r + x * i * c - t * _ * c - o * i * p + t * a * p) * A, e[11] = (u * a * r - o * f * r - u * i * c + t * f * c + o * i * m - t * a * m) * A, e[12] = P * A, e[13] = (u * _ * s - x * f * s + x * i * h - t * _ * h - u * i * d + t * f * d) * A, e[14] = (x * a * s - o * _ * s - x * i * l + t * _ * l + o * i * d - t * a * d) * A, e[15] = (o * f * s - u * a * s + u * i * l - t * f * l - o * i * h + t * a * h) * A, this;
  }
  scale(e) {
    const t = this.elements, i = e.x, s = e.y, r = e.z;
    return t[0] *= i, t[4] *= s, t[8] *= r, t[1] *= i, t[5] *= s, t[9] *= r, t[2] *= i, t[6] *= s, t[10] *= r, t[3] *= i, t[7] *= s, t[11] *= r, this;
  }
  getMaxScaleOnAxis() {
    const e = this.elements, t = e[0] * e[0] + e[1] * e[1] + e[2] * e[2], i = e[4] * e[4] + e[5] * e[5] + e[6] * e[6], s = e[8] * e[8] + e[9] * e[9] + e[10] * e[10];
    return Math.sqrt(Math.max(t, i, s));
  }
  makeTranslation(e, t, i) {
    return e.isVector3 ? this.set(
      1,
      0,
      0,
      e.x,
      0,
      1,
      0,
      e.y,
      0,
      0,
      1,
      e.z,
      0,
      0,
      0,
      1
    ) : this.set(
      1,
      0,
      0,
      e,
      0,
      1,
      0,
      t,
      0,
      0,
      1,
      i,
      0,
      0,
      0,
      1
    ), this;
  }
  makeRotationX(e) {
    const t = Math.cos(e), i = Math.sin(e);
    return this.set(
      1,
      0,
      0,
      0,
      0,
      t,
      -i,
      0,
      0,
      i,
      t,
      0,
      0,
      0,
      0,
      1
    ), this;
  }
  makeRotationY(e) {
    const t = Math.cos(e), i = Math.sin(e);
    return this.set(
      t,
      0,
      i,
      0,
      0,
      1,
      0,
      0,
      -i,
      0,
      t,
      0,
      0,
      0,
      0,
      1
    ), this;
  }
  makeRotationZ(e) {
    const t = Math.cos(e), i = Math.sin(e);
    return this.set(
      t,
      -i,
      0,
      0,
      i,
      t,
      0,
      0,
      0,
      0,
      1,
      0,
      0,
      0,
      0,
      1
    ), this;
  }
  makeRotationAxis(e, t) {
    const i = Math.cos(t), s = Math.sin(t), r = 1 - i, o = e.x, a = e.y, l = e.z, c = r * o, u = r * a;
    return this.set(
      c * o + i,
      c * a - s * l,
      c * l + s * a,
      0,
      c * a + s * l,
      u * a + i,
      u * l - s * o,
      0,
      c * l - s * a,
      u * l + s * o,
      r * l * l + i,
      0,
      0,
      0,
      0,
      1
    ), this;
  }
  makeScale(e, t, i) {
    return this.set(
      e,
      0,
      0,
      0,
      0,
      t,
      0,
      0,
      0,
      0,
      i,
      0,
      0,
      0,
      0,
      1
    ), this;
  }
  makeShear(e, t, i, s, r, o) {
    return this.set(
      1,
      i,
      r,
      0,
      e,
      1,
      o,
      0,
      t,
      s,
      1,
      0,
      0,
      0,
      0,
      1
    ), this;
  }
  compose(e, t, i) {
    const s = this.elements, r = t._x, o = t._y, a = t._z, l = t._w, c = r + r, u = o + o, f = a + a, h = r * c, m = r * u, x = r * f, _ = o * u, d = o * f, p = a * f, y = l * c, g = l * u, T = l * f, P = i.x, D = i.y, A = i.z;
    return s[0] = (1 - (_ + p)) * P, s[1] = (m + T) * P, s[2] = (x - g) * P, s[3] = 0, s[4] = (m - T) * D, s[5] = (1 - (h + p)) * D, s[6] = (d + y) * D, s[7] = 0, s[8] = (x + g) * A, s[9] = (d - y) * A, s[10] = (1 - (h + _)) * A, s[11] = 0, s[12] = e.x, s[13] = e.y, s[14] = e.z, s[15] = 1, this;
  }
  decompose(e, t, i) {
    const s = this.elements;
    let r = xs.set(s[0], s[1], s[2]).length();
    const o = xs.set(s[4], s[5], s[6]).length(), a = xs.set(s[8], s[9], s[10]).length();
    this.determinant() < 0 && (r = -r), e.x = s[12], e.y = s[13], e.z = s[14], En.copy(this);
    const c = 1 / r, u = 1 / o, f = 1 / a;
    return En.elements[0] *= c, En.elements[1] *= c, En.elements[2] *= c, En.elements[4] *= u, En.elements[5] *= u, En.elements[6] *= u, En.elements[8] *= f, En.elements[9] *= f, En.elements[10] *= f, t.setFromRotationMatrix(En), i.x = r, i.y = o, i.z = a, this;
  }
  makePerspective(e, t, i, s, r, o, a = ci) {
    const l = this.elements, c = 2 * r / (t - e), u = 2 * r / (i - s), f = (t + e) / (t - e), h = (i + s) / (i - s);
    let m, x;
    if (a === ci)
      m = -(o + r) / (o - r), x = -2 * o * r / (o - r);
    else if (a === Xa)
      m = -o / (o - r), x = -o * r / (o - r);
    else
      throw new Error("THREE.Matrix4.makePerspective(): Invalid coordinate system: " + a);
    return l[0] = c, l[4] = 0, l[8] = f, l[12] = 0, l[1] = 0, l[5] = u, l[9] = h, l[13] = 0, l[2] = 0, l[6] = 0, l[10] = m, l[14] = x, l[3] = 0, l[7] = 0, l[11] = -1, l[15] = 0, this;
  }
  makeOrthographic(e, t, i, s, r, o, a = ci) {
    const l = this.elements, c = 1 / (t - e), u = 1 / (i - s), f = 1 / (o - r), h = (t + e) * c, m = (i + s) * u;
    let x, _;
    if (a === ci)
      x = (o + r) * f, _ = -2 * f;
    else if (a === Xa)
      x = r * f, _ = -1 * f;
    else
      throw new Error("THREE.Matrix4.makeOrthographic(): Invalid coordinate system: " + a);
    return l[0] = 2 * c, l[4] = 0, l[8] = 0, l[12] = -h, l[1] = 0, l[5] = 2 * u, l[9] = 0, l[13] = -m, l[2] = 0, l[6] = 0, l[10] = _, l[14] = -x, l[3] = 0, l[7] = 0, l[11] = 0, l[15] = 1, this;
  }
  equals(e) {
    const t = this.elements, i = e.elements;
    for (let s = 0; s < 16; s++)
      if (t[s] !== i[s]) return !1;
    return !0;
  }
  fromArray(e, t = 0) {
    for (let i = 0; i < 16; i++)
      this.elements[i] = e[i + t];
    return this;
  }
  toArray(e = [], t = 0) {
    const i = this.elements;
    return e[t] = i[0], e[t + 1] = i[1], e[t + 2] = i[2], e[t + 3] = i[3], e[t + 4] = i[4], e[t + 5] = i[5], e[t + 6] = i[6], e[t + 7] = i[7], e[t + 8] = i[8], e[t + 9] = i[9], e[t + 10] = i[10], e[t + 11] = i[11], e[t + 12] = i[12], e[t + 13] = i[13], e[t + 14] = i[14], e[t + 15] = i[15], e;
  }
}
const xs = /* @__PURE__ */ new H(), En = /* @__PURE__ */ new Tt(), xS = /* @__PURE__ */ new H(0, 0, 0), yS = /* @__PURE__ */ new H(1, 1, 1), Ai = /* @__PURE__ */ new H(), ia = /* @__PURE__ */ new H(), on = /* @__PURE__ */ new H(), af = /* @__PURE__ */ new Tt(), of = /* @__PURE__ */ new Mn();
class fo {
  constructor(e = 0, t = 0, i = 0, s = fo.DEFAULT_ORDER) {
    this.isEuler = !0, this._x = e, this._y = t, this._z = i, this._order = s;
  }
  get x() {
    return this._x;
  }
  set x(e) {
    this._x = e, this._onChangeCallback();
  }
  get y() {
    return this._y;
  }
  set y(e) {
    this._y = e, this._onChangeCallback();
  }
  get z() {
    return this._z;
  }
  set z(e) {
    this._z = e, this._onChangeCallback();
  }
  get order() {
    return this._order;
  }
  set order(e) {
    this._order = e, this._onChangeCallback();
  }
  set(e, t, i, s = this._order) {
    return this._x = e, this._y = t, this._z = i, this._order = s, this._onChangeCallback(), this;
  }
  clone() {
    return new this.constructor(this._x, this._y, this._z, this._order);
  }
  copy(e) {
    return this._x = e._x, this._y = e._y, this._z = e._z, this._order = e._order, this._onChangeCallback(), this;
  }
  setFromRotationMatrix(e, t = this._order, i = !0) {
    const s = e.elements, r = s[0], o = s[4], a = s[8], l = s[1], c = s[5], u = s[9], f = s[2], h = s[6], m = s[10];
    switch (t) {
      case "XYZ":
        this._y = Math.asin(tn(a, -1, 1)), Math.abs(a) < 0.9999999 ? (this._x = Math.atan2(-u, m), this._z = Math.atan2(-o, r)) : (this._x = Math.atan2(h, c), this._z = 0);
        break;
      case "YXZ":
        this._x = Math.asin(-tn(u, -1, 1)), Math.abs(u) < 0.9999999 ? (this._y = Math.atan2(a, m), this._z = Math.atan2(l, c)) : (this._y = Math.atan2(-f, r), this._z = 0);
        break;
      case "ZXY":
        this._x = Math.asin(tn(h, -1, 1)), Math.abs(h) < 0.9999999 ? (this._y = Math.atan2(-f, m), this._z = Math.atan2(-o, c)) : (this._y = 0, this._z = Math.atan2(l, r));
        break;
      case "ZYX":
        this._y = Math.asin(-tn(f, -1, 1)), Math.abs(f) < 0.9999999 ? (this._x = Math.atan2(h, m), this._z = Math.atan2(l, r)) : (this._x = 0, this._z = Math.atan2(-o, c));
        break;
      case "YZX":
        this._z = Math.asin(tn(l, -1, 1)), Math.abs(l) < 0.9999999 ? (this._x = Math.atan2(-u, c), this._y = Math.atan2(-f, r)) : (this._x = 0, this._y = Math.atan2(a, m));
        break;
      case "XZY":
        this._z = Math.asin(-tn(o, -1, 1)), Math.abs(o) < 0.9999999 ? (this._x = Math.atan2(h, c), this._y = Math.atan2(a, r)) : (this._x = Math.atan2(-u, m), this._y = 0);
        break;
      default:
        console.warn("THREE.Euler: .setFromRotationMatrix() encountered an unknown order: " + t);
    }
    return this._order = t, i === !0 && this._onChangeCallback(), this;
  }
  setFromQuaternion(e, t, i) {
    return af.makeRotationFromQuaternion(e), this.setFromRotationMatrix(af, t, i);
  }
  setFromVector3(e, t = this._order) {
    return this.set(e.x, e.y, e.z, t);
  }
  reorder(e) {
    return of.setFromEuler(this), this.setFromQuaternion(of, e);
  }
  equals(e) {
    return e._x === this._x && e._y === this._y && e._z === this._z && e._order === this._order;
  }
  fromArray(e) {
    return this._x = e[0], this._y = e[1], this._z = e[2], e[3] !== void 0 && (this._order = e[3]), this._onChangeCallback(), this;
  }
  toArray(e = [], t = 0) {
    return e[t] = this._x, e[t + 1] = this._y, e[t + 2] = this._z, e[t + 3] = this._order, e;
  }
  _onChange(e) {
    return this._onChangeCallback = e, this;
  }
  _onChangeCallback() {
  }
  *[Symbol.iterator]() {
    yield this._x, yield this._y, yield this._z, yield this._order;
  }
}
fo.DEFAULT_ORDER = "XYZ";
class $d {
  constructor() {
    this.mask = 1;
  }
  set(e) {
    this.mask = (1 << e | 0) >>> 0;
  }
  enable(e) {
    this.mask |= 1 << e | 0;
  }
  enableAll() {
    this.mask = -1;
  }
  toggle(e) {
    this.mask ^= 1 << e | 0;
  }
  disable(e) {
    this.mask &= ~(1 << e | 0);
  }
  disableAll() {
    this.mask = 0;
  }
  test(e) {
    return (this.mask & e.mask) !== 0;
  }
  isEnabled(e) {
    return (this.mask & (1 << e | 0)) !== 0;
  }
}
let MS = 0;
const lf = /* @__PURE__ */ new H(), ys = /* @__PURE__ */ new Mn(), Qn = /* @__PURE__ */ new Tt(), sa = /* @__PURE__ */ new H(), dr = /* @__PURE__ */ new H(), bS = /* @__PURE__ */ new H(), SS = /* @__PURE__ */ new Mn(), cf = /* @__PURE__ */ new H(1, 0, 0), uf = /* @__PURE__ */ new H(0, 1, 0), ff = /* @__PURE__ */ new H(0, 0, 1), ES = { type: "added" }, TS = { type: "removed" };
class qt extends cs {
  constructor() {
    super(), this.isObject3D = !0, Object.defineProperty(this, "id", { value: MS++ }), this.uuid = Fi(), this.name = "", this.type = "Object3D", this.parent = null, this.children = [], this.up = qt.DEFAULT_UP.clone();
    const e = new H(), t = new fo(), i = new Mn(), s = new H(1, 1, 1);
    function r() {
      i.setFromEuler(t, !1);
    }
    function o() {
      t.setFromQuaternion(i, void 0, !1);
    }
    t._onChange(r), i._onChange(o), Object.defineProperties(this, {
      position: {
        configurable: !0,
        enumerable: !0,
        value: e
      },
      rotation: {
        configurable: !0,
        enumerable: !0,
        value: t
      },
      quaternion: {
        configurable: !0,
        enumerable: !0,
        value: i
      },
      scale: {
        configurable: !0,
        enumerable: !0,
        value: s
      },
      modelViewMatrix: {
        value: new Tt()
      },
      normalMatrix: {
        value: new et()
      }
    }), this.matrix = new Tt(), this.matrixWorld = new Tt(), this.matrixAutoUpdate = qt.DEFAULT_MATRIX_AUTO_UPDATE, this.matrixWorldNeedsUpdate = !1, this.matrixWorldAutoUpdate = qt.DEFAULT_MATRIX_WORLD_AUTO_UPDATE, this.layers = new $d(), this.visible = !0, this.castShadow = !1, this.receiveShadow = !1, this.frustumCulled = !0, this.renderOrder = 0, this.animations = [], this.userData = {};
  }
  onBeforeRender() {
  }
  onAfterRender() {
  }
  applyMatrix4(e) {
    this.matrixAutoUpdate && this.updateMatrix(), this.matrix.premultiply(e), this.matrix.decompose(this.position, this.quaternion, this.scale);
  }
  applyQuaternion(e) {
    return this.quaternion.premultiply(e), this;
  }
  setRotationFromAxisAngle(e, t) {
    this.quaternion.setFromAxisAngle(e, t);
  }
  setRotationFromEuler(e) {
    this.quaternion.setFromEuler(e, !0);
  }
  setRotationFromMatrix(e) {
    this.quaternion.setFromRotationMatrix(e);
  }
  setRotationFromQuaternion(e) {
    this.quaternion.copy(e);
  }
  rotateOnAxis(e, t) {
    return ys.setFromAxisAngle(e, t), this.quaternion.multiply(ys), this;
  }
  rotateOnWorldAxis(e, t) {
    return ys.setFromAxisAngle(e, t), this.quaternion.premultiply(ys), this;
  }
  rotateX(e) {
    return this.rotateOnAxis(cf, e);
  }
  rotateY(e) {
    return this.rotateOnAxis(uf, e);
  }
  rotateZ(e) {
    return this.rotateOnAxis(ff, e);
  }
  translateOnAxis(e, t) {
    return lf.copy(e).applyQuaternion(this.quaternion), this.position.add(lf.multiplyScalar(t)), this;
  }
  translateX(e) {
    return this.translateOnAxis(cf, e);
  }
  translateY(e) {
    return this.translateOnAxis(uf, e);
  }
  translateZ(e) {
    return this.translateOnAxis(ff, e);
  }
  localToWorld(e) {
    return this.updateWorldMatrix(!0, !1), e.applyMatrix4(this.matrixWorld);
  }
  worldToLocal(e) {
    return this.updateWorldMatrix(!0, !1), e.applyMatrix4(Qn.copy(this.matrixWorld).invert());
  }
  lookAt(e, t, i) {
    e.isVector3 ? sa.copy(e) : sa.set(e, t, i);
    const s = this.parent;
    this.updateWorldMatrix(!0, !1), dr.setFromMatrixPosition(this.matrixWorld), this.isCamera || this.isLight ? Qn.lookAt(dr, sa, this.up) : Qn.lookAt(sa, dr, this.up), this.quaternion.setFromRotationMatrix(Qn), s && (Qn.extractRotation(s.matrixWorld), ys.setFromRotationMatrix(Qn), this.quaternion.premultiply(ys.invert()));
  }
  add(e) {
    if (arguments.length > 1) {
      for (let t = 0; t < arguments.length; t++)
        this.add(arguments[t]);
      return this;
    }
    return e === this ? (console.error("THREE.Object3D.add: object can't be added as a child of itself.", e), this) : (e && e.isObject3D ? (e.parent !== null && e.parent.remove(e), e.parent = this, this.children.push(e), e.dispatchEvent(ES)) : console.error("THREE.Object3D.add: object not an instance of THREE.Object3D.", e), this);
  }
  remove(e) {
    if (arguments.length > 1) {
      for (let i = 0; i < arguments.length; i++)
        this.remove(arguments[i]);
      return this;
    }
    const t = this.children.indexOf(e);
    return t !== -1 && (e.parent = null, this.children.splice(t, 1), e.dispatchEvent(TS)), this;
  }
  removeFromParent() {
    const e = this.parent;
    return e !== null && e.remove(this), this;
  }
  clear() {
    return this.remove(...this.children);
  }
  attach(e) {
    return this.updateWorldMatrix(!0, !1), Qn.copy(this.matrixWorld).invert(), e.parent !== null && (e.parent.updateWorldMatrix(!0, !1), Qn.multiply(e.parent.matrixWorld)), e.applyMatrix4(Qn), this.add(e), e.updateWorldMatrix(!1, !0), this;
  }
  getObjectById(e) {
    return this.getObjectByProperty("id", e);
  }
  getObjectByName(e) {
    return this.getObjectByProperty("name", e);
  }
  getObjectByProperty(e, t) {
    if (this[e] === t) return this;
    for (let i = 0, s = this.children.length; i < s; i++) {
      const o = this.children[i].getObjectByProperty(e, t);
      if (o !== void 0)
        return o;
    }
  }
  getObjectsByProperty(e, t) {
    let i = [];
    this[e] === t && i.push(this);
    for (let s = 0, r = this.children.length; s < r; s++) {
      const o = this.children[s].getObjectsByProperty(e, t);
      o.length > 0 && (i = i.concat(o));
    }
    return i;
  }
  getWorldPosition(e) {
    return this.updateWorldMatrix(!0, !1), e.setFromMatrixPosition(this.matrixWorld);
  }
  getWorldQuaternion(e) {
    return this.updateWorldMatrix(!0, !1), this.matrixWorld.decompose(dr, e, bS), e;
  }
  getWorldScale(e) {
    return this.updateWorldMatrix(!0, !1), this.matrixWorld.decompose(dr, SS, e), e;
  }
  getWorldDirection(e) {
    this.updateWorldMatrix(!0, !1);
    const t = this.matrixWorld.elements;
    return e.set(t[8], t[9], t[10]).normalize();
  }
  raycast() {
  }
  traverse(e) {
    e(this);
    const t = this.children;
    for (let i = 0, s = t.length; i < s; i++)
      t[i].traverse(e);
  }
  traverseVisible(e) {
    if (this.visible === !1) return;
    e(this);
    const t = this.children;
    for (let i = 0, s = t.length; i < s; i++)
      t[i].traverseVisible(e);
  }
  traverseAncestors(e) {
    const t = this.parent;
    t !== null && (e(t), t.traverseAncestors(e));
  }
  updateMatrix() {
    this.matrix.compose(this.position, this.quaternion, this.scale), this.matrixWorldNeedsUpdate = !0;
  }
  updateMatrixWorld(e) {
    this.matrixAutoUpdate && this.updateMatrix(), (this.matrixWorldNeedsUpdate || e) && (this.parent === null ? this.matrixWorld.copy(this.matrix) : this.matrixWorld.multiplyMatrices(this.parent.matrixWorld, this.matrix), this.matrixWorldNeedsUpdate = !1, e = !0);
    const t = this.children;
    for (let i = 0, s = t.length; i < s; i++) {
      const r = t[i];
      (r.matrixWorldAutoUpdate === !0 || e === !0) && r.updateMatrixWorld(e);
    }
  }
  updateWorldMatrix(e, t) {
    const i = this.parent;
    if (e === !0 && i !== null && i.matrixWorldAutoUpdate === !0 && i.updateWorldMatrix(!0, !1), this.matrixAutoUpdate && this.updateMatrix(), this.parent === null ? this.matrixWorld.copy(this.matrix) : this.matrixWorld.multiplyMatrices(this.parent.matrixWorld, this.matrix), t === !0) {
      const s = this.children;
      for (let r = 0, o = s.length; r < o; r++) {
        const a = s[r];
        a.matrixWorldAutoUpdate === !0 && a.updateWorldMatrix(!1, !0);
      }
    }
  }
  toJSON(e) {
    const t = e === void 0 || typeof e == "string", i = {};
    t && (e = {
      geometries: {},
      materials: {},
      textures: {},
      images: {},
      shapes: {},
      skeletons: {},
      animations: {},
      nodes: {}
    }, i.metadata = {
      version: 4.6,
      type: "Object",
      generator: "Object3D.toJSON"
    });
    const s = {};
    s.uuid = this.uuid, s.type = this.type, this.name !== "" && (s.name = this.name), this.castShadow === !0 && (s.castShadow = !0), this.receiveShadow === !0 && (s.receiveShadow = !0), this.visible === !1 && (s.visible = !1), this.frustumCulled === !1 && (s.frustumCulled = !1), this.renderOrder !== 0 && (s.renderOrder = this.renderOrder), Object.keys(this.userData).length > 0 && (s.userData = this.userData), s.layers = this.layers.mask, s.matrix = this.matrix.toArray(), s.up = this.up.toArray(), this.matrixAutoUpdate === !1 && (s.matrixAutoUpdate = !1), this.isInstancedMesh && (s.type = "InstancedMesh", s.count = this.count, s.instanceMatrix = this.instanceMatrix.toJSON(), this.instanceColor !== null && (s.instanceColor = this.instanceColor.toJSON()));
    function r(a, l) {
      return a[l.uuid] === void 0 && (a[l.uuid] = l.toJSON(e)), l.uuid;
    }
    if (this.isScene)
      this.background && (this.background.isColor ? s.background = this.background.toJSON() : this.background.isTexture && (s.background = this.background.toJSON(e).uuid)), this.environment && this.environment.isTexture && this.environment.isRenderTargetTexture !== !0 && (s.environment = this.environment.toJSON(e).uuid);
    else if (this.isMesh || this.isLine || this.isPoints) {
      s.geometry = r(e.geometries, this.geometry);
      const a = this.geometry.parameters;
      if (a !== void 0 && a.shapes !== void 0) {
        const l = a.shapes;
        if (Array.isArray(l))
          for (let c = 0, u = l.length; c < u; c++) {
            const f = l[c];
            r(e.shapes, f);
          }
        else
          r(e.shapes, l);
      }
    }
    if (this.isSkinnedMesh && (s.bindMode = this.bindMode, s.bindMatrix = this.bindMatrix.toArray(), this.skeleton !== void 0 && (r(e.skeletons, this.skeleton), s.skeleton = this.skeleton.uuid)), this.material !== void 0)
      if (Array.isArray(this.material)) {
        const a = [];
        for (let l = 0, c = this.material.length; l < c; l++)
          a.push(r(e.materials, this.material[l]));
        s.material = a;
      } else
        s.material = r(e.materials, this.material);
    if (this.children.length > 0) {
      s.children = [];
      for (let a = 0; a < this.children.length; a++)
        s.children.push(this.children[a].toJSON(e).object);
    }
    if (this.animations.length > 0) {
      s.animations = [];
      for (let a = 0; a < this.animations.length; a++) {
        const l = this.animations[a];
        s.animations.push(r(e.animations, l));
      }
    }
    if (t) {
      const a = o(e.geometries), l = o(e.materials), c = o(e.textures), u = o(e.images), f = o(e.shapes), h = o(e.skeletons), m = o(e.animations), x = o(e.nodes);
      a.length > 0 && (i.geometries = a), l.length > 0 && (i.materials = l), c.length > 0 && (i.textures = c), u.length > 0 && (i.images = u), f.length > 0 && (i.shapes = f), h.length > 0 && (i.skeletons = h), m.length > 0 && (i.animations = m), x.length > 0 && (i.nodes = x);
    }
    return i.object = s, i;
    function o(a) {
      const l = [];
      for (const c in a) {
        const u = a[c];
        delete u.metadata, l.push(u);
      }
      return l;
    }
  }
  clone(e) {
    return new this.constructor().copy(this, e);
  }
  copy(e, t = !0) {
    if (this.name = e.name, this.up.copy(e.up), this.position.copy(e.position), this.rotation.order = e.rotation.order, this.quaternion.copy(e.quaternion), this.scale.copy(e.scale), this.matrix.copy(e.matrix), this.matrixWorld.copy(e.matrixWorld), this.matrixAutoUpdate = e.matrixAutoUpdate, this.matrixWorldNeedsUpdate = e.matrixWorldNeedsUpdate, this.matrixWorldAutoUpdate = e.matrixWorldAutoUpdate, this.layers.mask = e.layers.mask, this.visible = e.visible, this.castShadow = e.castShadow, this.receiveShadow = e.receiveShadow, this.frustumCulled = e.frustumCulled, this.renderOrder = e.renderOrder, this.animations = e.animations.slice(), this.userData = JSON.parse(JSON.stringify(e.userData)), t === !0)
      for (let i = 0; i < e.children.length; i++) {
        const s = e.children[i];
        this.add(s.clone());
      }
    return this;
  }
}
qt.DEFAULT_UP = /* @__PURE__ */ new H(0, 1, 0);
qt.DEFAULT_MATRIX_AUTO_UPDATE = !0;
qt.DEFAULT_MATRIX_WORLD_AUTO_UPDATE = !0;
const Tn = /* @__PURE__ */ new H(), ei = /* @__PURE__ */ new H(), sl = /* @__PURE__ */ new H(), ti = /* @__PURE__ */ new H(), Ms = /* @__PURE__ */ new H(), bs = /* @__PURE__ */ new H(), hf = /* @__PURE__ */ new H(), rl = /* @__PURE__ */ new H(), al = /* @__PURE__ */ new H(), ol = /* @__PURE__ */ new H();
let ra = !1;
class xn {
  constructor(e = new H(), t = new H(), i = new H()) {
    this.a = e, this.b = t, this.c = i;
  }
  static getNormal(e, t, i, s) {
    s.subVectors(i, t), Tn.subVectors(e, t), s.cross(Tn);
    const r = s.lengthSq();
    return r > 0 ? s.multiplyScalar(1 / Math.sqrt(r)) : s.set(0, 0, 0);
  }
  // static/instance method to calculate barycentric coordinates
  // based on: http://www.blackpawn.com/texts/pointinpoly/default.html
  static getBarycoord(e, t, i, s, r) {
    Tn.subVectors(s, t), ei.subVectors(i, t), sl.subVectors(e, t);
    const o = Tn.dot(Tn), a = Tn.dot(ei), l = Tn.dot(sl), c = ei.dot(ei), u = ei.dot(sl), f = o * c - a * a;
    if (f === 0)
      return r.set(-2, -1, -1);
    const h = 1 / f, m = (c * l - a * u) * h, x = (o * u - a * l) * h;
    return r.set(1 - m - x, x, m);
  }
  static containsPoint(e, t, i, s) {
    return this.getBarycoord(e, t, i, s, ti), ti.x >= 0 && ti.y >= 0 && ti.x + ti.y <= 1;
  }
  static getUV(e, t, i, s, r, o, a, l) {
    return ra === !1 && (console.warn("THREE.Triangle.getUV() has been renamed to THREE.Triangle.getInterpolation()."), ra = !0), this.getInterpolation(e, t, i, s, r, o, a, l);
  }
  static getInterpolation(e, t, i, s, r, o, a, l) {
    return this.getBarycoord(e, t, i, s, ti), l.setScalar(0), l.addScaledVector(r, ti.x), l.addScaledVector(o, ti.y), l.addScaledVector(a, ti.z), l;
  }
  static isFrontFacing(e, t, i, s) {
    return Tn.subVectors(i, t), ei.subVectors(e, t), Tn.cross(ei).dot(s) < 0;
  }
  set(e, t, i) {
    return this.a.copy(e), this.b.copy(t), this.c.copy(i), this;
  }
  setFromPointsAndIndices(e, t, i, s) {
    return this.a.copy(e[t]), this.b.copy(e[i]), this.c.copy(e[s]), this;
  }
  setFromAttributeAndIndices(e, t, i, s) {
    return this.a.fromBufferAttribute(e, t), this.b.fromBufferAttribute(e, i), this.c.fromBufferAttribute(e, s), this;
  }
  clone() {
    return new this.constructor().copy(this);
  }
  copy(e) {
    return this.a.copy(e.a), this.b.copy(e.b), this.c.copy(e.c), this;
  }
  getArea() {
    return Tn.subVectors(this.c, this.b), ei.subVectors(this.a, this.b), Tn.cross(ei).length() * 0.5;
  }
  getMidpoint(e) {
    return e.addVectors(this.a, this.b).add(this.c).multiplyScalar(1 / 3);
  }
  getNormal(e) {
    return xn.getNormal(this.a, this.b, this.c, e);
  }
  getPlane(e) {
    return e.setFromCoplanarPoints(this.a, this.b, this.c);
  }
  getBarycoord(e, t) {
    return xn.getBarycoord(e, this.a, this.b, this.c, t);
  }
  getUV(e, t, i, s, r) {
    return ra === !1 && (console.warn("THREE.Triangle.getUV() has been renamed to THREE.Triangle.getInterpolation()."), ra = !0), xn.getInterpolation(e, this.a, this.b, this.c, t, i, s, r);
  }
  getInterpolation(e, t, i, s, r) {
    return xn.getInterpolation(e, this.a, this.b, this.c, t, i, s, r);
  }
  containsPoint(e) {
    return xn.containsPoint(e, this.a, this.b, this.c);
  }
  isFrontFacing(e) {
    return xn.isFrontFacing(this.a, this.b, this.c, e);
  }
  intersectsBox(e) {
    return e.intersectsTriangle(this);
  }
  closestPointToPoint(e, t) {
    const i = this.a, s = this.b, r = this.c;
    let o, a;
    Ms.subVectors(s, i), bs.subVectors(r, i), rl.subVectors(e, i);
    const l = Ms.dot(rl), c = bs.dot(rl);
    if (l <= 0 && c <= 0)
      return t.copy(i);
    al.subVectors(e, s);
    const u = Ms.dot(al), f = bs.dot(al);
    if (u >= 0 && f <= u)
      return t.copy(s);
    const h = l * f - u * c;
    if (h <= 0 && l >= 0 && u <= 0)
      return o = l / (l - u), t.copy(i).addScaledVector(Ms, o);
    ol.subVectors(e, r);
    const m = Ms.dot(ol), x = bs.dot(ol);
    if (x >= 0 && m <= x)
      return t.copy(r);
    const _ = m * c - l * x;
    if (_ <= 0 && c >= 0 && x <= 0)
      return a = c / (c - x), t.copy(i).addScaledVector(bs, a);
    const d = u * x - m * f;
    if (d <= 0 && f - u >= 0 && m - x >= 0)
      return hf.subVectors(r, s), a = (f - u) / (f - u + (m - x)), t.copy(s).addScaledVector(hf, a);
    const p = 1 / (d + _ + h);
    return o = _ * p, a = h * p, t.copy(i).addScaledVector(Ms, o).addScaledVector(bs, a);
  }
  equals(e) {
    return e.a.equals(this.a) && e.b.equals(this.b) && e.c.equals(this.c);
  }
}
let AS = 0;
class ir extends cs {
  constructor() {
    super(), this.isMaterial = !0, Object.defineProperty(this, "id", { value: AS++ }), this.uuid = Fi(), this.name = "", this.type = "Material", this.blending = Hs, this.side = Vn, this.vertexColors = !1, this.opacity = 1, this.transparent = !1, this.alphaHash = !1, this.blendSrc = Pd, this.blendDst = Ld, this.blendEquation = Ns, this.blendSrcAlpha = null, this.blendDstAlpha = null, this.blendEquationAlpha = null, this.depthFunc = Bl, this.depthTest = !0, this.depthWrite = !0, this.stencilWriteMask = 255, this.stencilFunc = Kb, this.stencilRef = 0, this.stencilFuncMask = 255, this.stencilFail = $o, this.stencilZFail = $o, this.stencilZPass = $o, this.stencilWrite = !1, this.clippingPlanes = null, this.clipIntersection = !1, this.clipShadows = !1, this.shadowSide = null, this.colorWrite = !0, this.precision = null, this.polygonOffset = !1, this.polygonOffsetFactor = 0, this.polygonOffsetUnits = 0, this.dithering = !1, this.alphaToCoverage = !1, this.premultipliedAlpha = !1, this.forceSinglePass = !1, this.visible = !0, this.toneMapped = !0, this.userData = {}, this.version = 0, this._alphaTest = 0;
  }
  get alphaTest() {
    return this._alphaTest;
  }
  set alphaTest(e) {
    this._alphaTest > 0 != e > 0 && this.version++, this._alphaTest = e;
  }
  onBuild() {
  }
  onBeforeRender() {
  }
  onBeforeCompile() {
  }
  customProgramCacheKey() {
    return this.onBeforeCompile.toString();
  }
  setValues(e) {
    if (e !== void 0)
      for (const t in e) {
        const i = e[t];
        if (i === void 0) {
          console.warn(`THREE.Material: parameter '${t}' has value of undefined.`);
          continue;
        }
        const s = this[t];
        if (s === void 0) {
          console.warn(`THREE.Material: '${t}' is not a property of THREE.${this.type}.`);
          continue;
        }
        s && s.isColor ? s.set(i) : s && s.isVector3 && i && i.isVector3 ? s.copy(i) : this[t] = i;
      }
  }
  toJSON(e) {
    const t = e === void 0 || typeof e == "string";
    t && (e = {
      textures: {},
      images: {}
    });
    const i = {
      metadata: {
        version: 4.6,
        type: "Material",
        generator: "Material.toJSON"
      }
    };
    i.uuid = this.uuid, i.type = this.type, this.name !== "" && (i.name = this.name), this.color && this.color.isColor && (i.color = this.color.getHex()), this.roughness !== void 0 && (i.roughness = this.roughness), this.metalness !== void 0 && (i.metalness = this.metalness), this.sheen !== void 0 && (i.sheen = this.sheen), this.sheenColor && this.sheenColor.isColor && (i.sheenColor = this.sheenColor.getHex()), this.sheenRoughness !== void 0 && (i.sheenRoughness = this.sheenRoughness), this.emissive && this.emissive.isColor && (i.emissive = this.emissive.getHex()), this.emissiveIntensity && this.emissiveIntensity !== 1 && (i.emissiveIntensity = this.emissiveIntensity), this.specular && this.specular.isColor && (i.specular = this.specular.getHex()), this.specularIntensity !== void 0 && (i.specularIntensity = this.specularIntensity), this.specularColor && this.specularColor.isColor && (i.specularColor = this.specularColor.getHex()), this.shininess !== void 0 && (i.shininess = this.shininess), this.clearcoat !== void 0 && (i.clearcoat = this.clearcoat), this.clearcoatRoughness !== void 0 && (i.clearcoatRoughness = this.clearcoatRoughness), this.clearcoatMap && this.clearcoatMap.isTexture && (i.clearcoatMap = this.clearcoatMap.toJSON(e).uuid), this.clearcoatRoughnessMap && this.clearcoatRoughnessMap.isTexture && (i.clearcoatRoughnessMap = this.clearcoatRoughnessMap.toJSON(e).uuid), this.clearcoatNormalMap && this.clearcoatNormalMap.isTexture && (i.clearcoatNormalMap = this.clearcoatNormalMap.toJSON(e).uuid, i.clearcoatNormalScale = this.clearcoatNormalScale.toArray()), this.iridescence !== void 0 && (i.iridescence = this.iridescence), this.iridescenceIOR !== void 0 && (i.iridescenceIOR = this.iridescenceIOR), this.iridescenceThicknessRange !== void 0 && (i.iridescenceThicknessRange = this.iridescenceThicknessRange), this.iridescenceMap && this.iridescenceMap.isTexture && (i.iridescenceMap = this.iridescenceMap.toJSON(e).uuid), this.iridescenceThicknessMap && this.iridescenceThicknessMap.isTexture && (i.iridescenceThicknessMap = this.iridescenceThicknessMap.toJSON(e).uuid), this.anisotropy !== void 0 && (i.anisotropy = this.anisotropy), this.anisotropyRotation !== void 0 && (i.anisotropyRotation = this.anisotropyRotation), this.anisotropyMap && this.anisotropyMap.isTexture && (i.anisotropyMap = this.anisotropyMap.toJSON(e).uuid), this.map && this.map.isTexture && (i.map = this.map.toJSON(e).uuid), this.matcap && this.matcap.isTexture && (i.matcap = this.matcap.toJSON(e).uuid), this.alphaMap && this.alphaMap.isTexture && (i.alphaMap = this.alphaMap.toJSON(e).uuid), this.lightMap && this.lightMap.isTexture && (i.lightMap = this.lightMap.toJSON(e).uuid, i.lightMapIntensity = this.lightMapIntensity), this.aoMap && this.aoMap.isTexture && (i.aoMap = this.aoMap.toJSON(e).uuid, i.aoMapIntensity = this.aoMapIntensity), this.bumpMap && this.bumpMap.isTexture && (i.bumpMap = this.bumpMap.toJSON(e).uuid, i.bumpScale = this.bumpScale), this.normalMap && this.normalMap.isTexture && (i.normalMap = this.normalMap.toJSON(e).uuid, i.normalMapType = this.normalMapType, i.normalScale = this.normalScale.toArray()), this.displacementMap && this.displacementMap.isTexture && (i.displacementMap = this.displacementMap.toJSON(e).uuid, i.displacementScale = this.displacementScale, i.displacementBias = this.displacementBias), this.roughnessMap && this.roughnessMap.isTexture && (i.roughnessMap = this.roughnessMap.toJSON(e).uuid), this.metalnessMap && this.metalnessMap.isTexture && (i.metalnessMap = this.metalnessMap.toJSON(e).uuid), this.emissiveMap && this.emissiveMap.isTexture && (i.emissiveMap = this.emissiveMap.toJSON(e).uuid), this.specularMap && this.specularMap.isTexture && (i.specularMap = this.specularMap.toJSON(e).uuid), this.specularIntensityMap && this.specularIntensityMap.isTexture && (i.specularIntensityMap = this.specularIntensityMap.toJSON(e).uuid), this.specularColorMap && this.specularColorMap.isTexture && (i.specularColorMap = this.specularColorMap.toJSON(e).uuid), this.envMap && this.envMap.isTexture && (i.envMap = this.envMap.toJSON(e).uuid, this.combine !== void 0 && (i.combine = this.combine)), this.envMapIntensity !== void 0 && (i.envMapIntensity = this.envMapIntensity), this.reflectivity !== void 0 && (i.reflectivity = this.reflectivity), this.refractionRatio !== void 0 && (i.refractionRatio = this.refractionRatio), this.gradientMap && this.gradientMap.isTexture && (i.gradientMap = this.gradientMap.toJSON(e).uuid), this.transmission !== void 0 && (i.transmission = this.transmission), this.transmissionMap && this.transmissionMap.isTexture && (i.transmissionMap = this.transmissionMap.toJSON(e).uuid), this.thickness !== void 0 && (i.thickness = this.thickness), this.thicknessMap && this.thicknessMap.isTexture && (i.thicknessMap = this.thicknessMap.toJSON(e).uuid), this.attenuationDistance !== void 0 && this.attenuationDistance !== 1 / 0 && (i.attenuationDistance = this.attenuationDistance), this.attenuationColor !== void 0 && (i.attenuationColor = this.attenuationColor.getHex()), this.size !== void 0 && (i.size = this.size), this.shadowSide !== null && (i.shadowSide = this.shadowSide), this.sizeAttenuation !== void 0 && (i.sizeAttenuation = this.sizeAttenuation), this.blending !== Hs && (i.blending = this.blending), this.side !== Vn && (i.side = this.side), this.vertexColors && (i.vertexColors = !0), this.opacity < 1 && (i.opacity = this.opacity), this.transparent === !0 && (i.transparent = this.transparent), i.depthFunc = this.depthFunc, i.depthTest = this.depthTest, i.depthWrite = this.depthWrite, i.colorWrite = this.colorWrite, i.stencilWrite = this.stencilWrite, i.stencilWriteMask = this.stencilWriteMask, i.stencilFunc = this.stencilFunc, i.stencilRef = this.stencilRef, i.stencilFuncMask = this.stencilFuncMask, i.stencilFail = this.stencilFail, i.stencilZFail = this.stencilZFail, i.stencilZPass = this.stencilZPass, this.rotation !== void 0 && this.rotation !== 0 && (i.rotation = this.rotation), this.polygonOffset === !0 && (i.polygonOffset = !0), this.polygonOffsetFactor !== 0 && (i.polygonOffsetFactor = this.polygonOffsetFactor), this.polygonOffsetUnits !== 0 && (i.polygonOffsetUnits = this.polygonOffsetUnits), this.linewidth !== void 0 && this.linewidth !== 1 && (i.linewidth = this.linewidth), this.dashSize !== void 0 && (i.dashSize = this.dashSize), this.gapSize !== void 0 && (i.gapSize = this.gapSize), this.scale !== void 0 && (i.scale = this.scale), this.dithering === !0 && (i.dithering = !0), this.alphaTest > 0 && (i.alphaTest = this.alphaTest), this.alphaHash === !0 && (i.alphaHash = this.alphaHash), this.alphaToCoverage === !0 && (i.alphaToCoverage = this.alphaToCoverage), this.premultipliedAlpha === !0 && (i.premultipliedAlpha = this.premultipliedAlpha), this.forceSinglePass === !0 && (i.forceSinglePass = this.forceSinglePass), this.wireframe === !0 && (i.wireframe = this.wireframe), this.wireframeLinewidth > 1 && (i.wireframeLinewidth = this.wireframeLinewidth), this.wireframeLinecap !== "round" && (i.wireframeLinecap = this.wireframeLinecap), this.wireframeLinejoin !== "round" && (i.wireframeLinejoin = this.wireframeLinejoin), this.flatShading === !0 && (i.flatShading = this.flatShading), this.visible === !1 && (i.visible = !1), this.toneMapped === !1 && (i.toneMapped = !1), this.fog === !1 && (i.fog = !1), Object.keys(this.userData).length > 0 && (i.userData = this.userData);
    function s(r) {
      const o = [];
      for (const a in r) {
        const l = r[a];
        delete l.metadata, o.push(l);
      }
      return o;
    }
    if (t) {
      const r = s(e.textures), o = s(e.images);
      r.length > 0 && (i.textures = r), o.length > 0 && (i.images = o);
    }
    return i;
  }
  clone() {
    return new this.constructor().copy(this);
  }
  copy(e) {
    this.name = e.name, this.blending = e.blending, this.side = e.side, this.vertexColors = e.vertexColors, this.opacity = e.opacity, this.transparent = e.transparent, this.blendSrc = e.blendSrc, this.blendDst = e.blendDst, this.blendEquation = e.blendEquation, this.blendSrcAlpha = e.blendSrcAlpha, this.blendDstAlpha = e.blendDstAlpha, this.blendEquationAlpha = e.blendEquationAlpha, this.depthFunc = e.depthFunc, this.depthTest = e.depthTest, this.depthWrite = e.depthWrite, this.stencilWriteMask = e.stencilWriteMask, this.stencilFunc = e.stencilFunc, this.stencilRef = e.stencilRef, this.stencilFuncMask = e.stencilFuncMask, this.stencilFail = e.stencilFail, this.stencilZFail = e.stencilZFail, this.stencilZPass = e.stencilZPass, this.stencilWrite = e.stencilWrite;
    const t = e.clippingPlanes;
    let i = null;
    if (t !== null) {
      const s = t.length;
      i = new Array(s);
      for (let r = 0; r !== s; ++r)
        i[r] = t[r].clone();
    }
    return this.clippingPlanes = i, this.clipIntersection = e.clipIntersection, this.clipShadows = e.clipShadows, this.shadowSide = e.shadowSide, this.colorWrite = e.colorWrite, this.precision = e.precision, this.polygonOffset = e.polygonOffset, this.polygonOffsetFactor = e.polygonOffsetFactor, this.polygonOffsetUnits = e.polygonOffsetUnits, this.dithering = e.dithering, this.alphaTest = e.alphaTest, this.alphaHash = e.alphaHash, this.alphaToCoverage = e.alphaToCoverage, this.premultipliedAlpha = e.premultipliedAlpha, this.forceSinglePass = e.forceSinglePass, this.visible = e.visible, this.toneMapped = e.toneMapped, this.userData = JSON.parse(JSON.stringify(e.userData)), this;
  }
  dispose() {
    this.dispatchEvent({ type: "dispose" });
  }
  set needsUpdate(e) {
    e === !0 && this.version++;
  }
}
const qd = {
  aliceblue: 15792383,
  antiquewhite: 16444375,
  aqua: 65535,
  aquamarine: 8388564,
  azure: 15794175,
  beige: 16119260,
  bisque: 16770244,
  black: 0,
  blanchedalmond: 16772045,
  blue: 255,
  blueviolet: 9055202,
  brown: 10824234,
  burlywood: 14596231,
  cadetblue: 6266528,
  chartreuse: 8388352,
  chocolate: 13789470,
  coral: 16744272,
  cornflowerblue: 6591981,
  cornsilk: 16775388,
  crimson: 14423100,
  cyan: 65535,
  darkblue: 139,
  darkcyan: 35723,
  darkgoldenrod: 12092939,
  darkgray: 11119017,
  darkgreen: 25600,
  darkgrey: 11119017,
  darkkhaki: 12433259,
  darkmagenta: 9109643,
  darkolivegreen: 5597999,
  darkorange: 16747520,
  darkorchid: 10040012,
  darkred: 9109504,
  darksalmon: 15308410,
  darkseagreen: 9419919,
  darkslateblue: 4734347,
  darkslategray: 3100495,
  darkslategrey: 3100495,
  darkturquoise: 52945,
  darkviolet: 9699539,
  deeppink: 16716947,
  deepskyblue: 49151,
  dimgray: 6908265,
  dimgrey: 6908265,
  dodgerblue: 2003199,
  firebrick: 11674146,
  floralwhite: 16775920,
  forestgreen: 2263842,
  fuchsia: 16711935,
  gainsboro: 14474460,
  ghostwhite: 16316671,
  gold: 16766720,
  goldenrod: 14329120,
  gray: 8421504,
  green: 32768,
  greenyellow: 11403055,
  grey: 8421504,
  honeydew: 15794160,
  hotpink: 16738740,
  indianred: 13458524,
  indigo: 4915330,
  ivory: 16777200,
  khaki: 15787660,
  lavender: 15132410,
  lavenderblush: 16773365,
  lawngreen: 8190976,
  lemonchiffon: 16775885,
  lightblue: 11393254,
  lightcoral: 15761536,
  lightcyan: 14745599,
  lightgoldenrodyellow: 16448210,
  lightgray: 13882323,
  lightgreen: 9498256,
  lightgrey: 13882323,
  lightpink: 16758465,
  lightsalmon: 16752762,
  lightseagreen: 2142890,
  lightskyblue: 8900346,
  lightslategray: 7833753,
  lightslategrey: 7833753,
  lightsteelblue: 11584734,
  lightyellow: 16777184,
  lime: 65280,
  limegreen: 3329330,
  linen: 16445670,
  magenta: 16711935,
  maroon: 8388608,
  mediumaquamarine: 6737322,
  mediumblue: 205,
  mediumorchid: 12211667,
  mediumpurple: 9662683,
  mediumseagreen: 3978097,
  mediumslateblue: 8087790,
  mediumspringgreen: 64154,
  mediumturquoise: 4772300,
  mediumvioletred: 13047173,
  midnightblue: 1644912,
  mintcream: 16121850,
  mistyrose: 16770273,
  moccasin: 16770229,
  navajowhite: 16768685,
  navy: 128,
  oldlace: 16643558,
  olive: 8421376,
  olivedrab: 7048739,
  orange: 16753920,
  orangered: 16729344,
  orchid: 14315734,
  palegoldenrod: 15657130,
  palegreen: 10025880,
  paleturquoise: 11529966,
  palevioletred: 14381203,
  papayawhip: 16773077,
  peachpuff: 16767673,
  peru: 13468991,
  pink: 16761035,
  plum: 14524637,
  powderblue: 11591910,
  purple: 8388736,
  rebeccapurple: 6697881,
  red: 16711680,
  rosybrown: 12357519,
  royalblue: 4286945,
  saddlebrown: 9127187,
  salmon: 16416882,
  sandybrown: 16032864,
  seagreen: 3050327,
  seashell: 16774638,
  sienna: 10506797,
  silver: 12632256,
  skyblue: 8900331,
  slateblue: 6970061,
  slategray: 7372944,
  slategrey: 7372944,
  snow: 16775930,
  springgreen: 65407,
  steelblue: 4620980,
  tan: 13808780,
  teal: 32896,
  thistle: 14204888,
  tomato: 16737095,
  turquoise: 4251856,
  violet: 15631086,
  wheat: 16113331,
  white: 16777215,
  whitesmoke: 16119285,
  yellow: 16776960,
  yellowgreen: 10145074
}, An = { h: 0, s: 0, l: 0 }, aa = { h: 0, s: 0, l: 0 };
function ll(n, e, t) {
  return t < 0 && (t += 1), t > 1 && (t -= 1), t < 1 / 6 ? n + (e - n) * 6 * t : t < 1 / 2 ? e : t < 2 / 3 ? n + (e - n) * 6 * (2 / 3 - t) : n;
}
class rt {
  constructor(e, t, i) {
    return this.isColor = !0, this.r = 1, this.g = 1, this.b = 1, this.set(e, t, i);
  }
  set(e, t, i) {
    if (t === void 0 && i === void 0) {
      const s = e;
      s && s.isColor ? this.copy(s) : typeof s == "number" ? this.setHex(s) : typeof s == "string" && this.setStyle(s);
    } else
      this.setRGB(e, t, i);
    return this;
  }
  setScalar(e) {
    return this.r = e, this.g = e, this.b = e, this;
  }
  setHex(e, t = _t) {
    return e = Math.floor(e), this.r = (e >> 16 & 255) / 255, this.g = (e >> 8 & 255) / 255, this.b = (e & 255) / 255, _n.toWorkingColorSpace(this, t), this;
  }
  setRGB(e, t, i, s = _n.workingColorSpace) {
    return this.r = e, this.g = t, this.b = i, _n.toWorkingColorSpace(this, s), this;
  }
  setHSL(e, t, i, s = _n.workingColorSpace) {
    if (e = rS(e, 1), t = tn(t, 0, 1), i = tn(i, 0, 1), t === 0)
      this.r = this.g = this.b = i;
    else {
      const r = i <= 0.5 ? i * (1 + t) : i + t - i * t, o = 2 * i - r;
      this.r = ll(o, r, e + 1 / 3), this.g = ll(o, r, e), this.b = ll(o, r, e - 1 / 3);
    }
    return _n.toWorkingColorSpace(this, s), this;
  }
  setStyle(e, t = _t) {
    function i(r) {
      r !== void 0 && parseFloat(r) < 1 && console.warn("THREE.Color: Alpha component of " + e + " will be ignored.");
    }
    let s;
    if (s = /^(\w+)\(([^\)]*)\)/.exec(e)) {
      let r;
      const o = s[1], a = s[2];
      switch (o) {
        case "rgb":
        case "rgba":
          if (r = /^\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*(\d*\.?\d+)\s*)?$/.exec(a))
            return i(r[4]), this.setRGB(
              Math.min(255, parseInt(r[1], 10)) / 255,
              Math.min(255, parseInt(r[2], 10)) / 255,
              Math.min(255, parseInt(r[3], 10)) / 255,
              t
            );
          if (r = /^\s*(\d+)\%\s*,\s*(\d+)\%\s*,\s*(\d+)\%\s*(?:,\s*(\d*\.?\d+)\s*)?$/.exec(a))
            return i(r[4]), this.setRGB(
              Math.min(100, parseInt(r[1], 10)) / 100,
              Math.min(100, parseInt(r[2], 10)) / 100,
              Math.min(100, parseInt(r[3], 10)) / 100,
              t
            );
          break;
        case "hsl":
        case "hsla":
          if (r = /^\s*(\d*\.?\d+)\s*,\s*(\d*\.?\d+)\%\s*,\s*(\d*\.?\d+)\%\s*(?:,\s*(\d*\.?\d+)\s*)?$/.exec(a))
            return i(r[4]), this.setHSL(
              parseFloat(r[1]) / 360,
              parseFloat(r[2]) / 100,
              parseFloat(r[3]) / 100,
              t
            );
          break;
        default:
          console.warn("THREE.Color: Unknown color model " + e);
      }
    } else if (s = /^\#([A-Fa-f\d]+)$/.exec(e)) {
      const r = s[1], o = r.length;
      if (o === 3)
        return this.setRGB(
          parseInt(r.charAt(0), 16) / 15,
          parseInt(r.charAt(1), 16) / 15,
          parseInt(r.charAt(2), 16) / 15,
          t
        );
      if (o === 6)
        return this.setHex(parseInt(r, 16), t);
      console.warn("THREE.Color: Invalid hex color " + e);
    } else if (e && e.length > 0)
      return this.setColorName(e, t);
    return this;
  }
  setColorName(e, t = _t) {
    const i = qd[e.toLowerCase()];
    return i !== void 0 ? this.setHex(i, t) : console.warn("THREE.Color: Unknown color " + e), this;
  }
  clone() {
    return new this.constructor(this.r, this.g, this.b);
  }
  copy(e) {
    return this.r = e.r, this.g = e.g, this.b = e.b, this;
  }
  copySRGBToLinear(e) {
    return this.r = Gs(e.r), this.g = Gs(e.g), this.b = Gs(e.b), this;
  }
  copyLinearToSRGB(e) {
    return this.r = Ko(e.r), this.g = Ko(e.g), this.b = Ko(e.b), this;
  }
  convertSRGBToLinear() {
    return this.copySRGBToLinear(this), this;
  }
  convertLinearToSRGB() {
    return this.copyLinearToSRGB(this), this;
  }
  getHex(e = _t) {
    return _n.fromWorkingColorSpace(Ht.copy(this), e), Math.round(tn(Ht.r * 255, 0, 255)) * 65536 + Math.round(tn(Ht.g * 255, 0, 255)) * 256 + Math.round(tn(Ht.b * 255, 0, 255));
  }
  getHexString(e = _t) {
    return ("000000" + this.getHex(e).toString(16)).slice(-6);
  }
  getHSL(e, t = _n.workingColorSpace) {
    _n.fromWorkingColorSpace(Ht.copy(this), t);
    const i = Ht.r, s = Ht.g, r = Ht.b, o = Math.max(i, s, r), a = Math.min(i, s, r);
    let l, c;
    const u = (a + o) / 2;
    if (a === o)
      l = 0, c = 0;
    else {
      const f = o - a;
      switch (c = u <= 0.5 ? f / (o + a) : f / (2 - o - a), o) {
        case i:
          l = (s - r) / f + (s < r ? 6 : 0);
          break;
        case s:
          l = (r - i) / f + 2;
          break;
        case r:
          l = (i - s) / f + 4;
          break;
      }
      l /= 6;
    }
    return e.h = l, e.s = c, e.l = u, e;
  }
  getRGB(e, t = _n.workingColorSpace) {
    return _n.fromWorkingColorSpace(Ht.copy(this), t), e.r = Ht.r, e.g = Ht.g, e.b = Ht.b, e;
  }
  getStyle(e = _t) {
    _n.fromWorkingColorSpace(Ht.copy(this), e);
    const t = Ht.r, i = Ht.g, s = Ht.b;
    return e !== _t ? `color(${e} ${t.toFixed(3)} ${i.toFixed(3)} ${s.toFixed(3)})` : `rgb(${Math.round(t * 255)},${Math.round(i * 255)},${Math.round(s * 255)})`;
  }
  offsetHSL(e, t, i) {
    return this.getHSL(An), An.h += e, An.s += t, An.l += i, this.setHSL(An.h, An.s, An.l), this;
  }
  add(e) {
    return this.r += e.r, this.g += e.g, this.b += e.b, this;
  }
  addColors(e, t) {
    return this.r = e.r + t.r, this.g = e.g + t.g, this.b = e.b + t.b, this;
  }
  addScalar(e) {
    return this.r += e, this.g += e, this.b += e, this;
  }
  sub(e) {
    return this.r = Math.max(0, this.r - e.r), this.g = Math.max(0, this.g - e.g), this.b = Math.max(0, this.b - e.b), this;
  }
  multiply(e) {
    return this.r *= e.r, this.g *= e.g, this.b *= e.b, this;
  }
  multiplyScalar(e) {
    return this.r *= e, this.g *= e, this.b *= e, this;
  }
  lerp(e, t) {
    return this.r += (e.r - this.r) * t, this.g += (e.g - this.g) * t, this.b += (e.b - this.b) * t, this;
  }
  lerpColors(e, t, i) {
    return this.r = e.r + (t.r - e.r) * i, this.g = e.g + (t.g - e.g) * i, this.b = e.b + (t.b - e.b) * i, this;
  }
  lerpHSL(e, t) {
    this.getHSL(An), e.getHSL(aa);
    const i = qo(An.h, aa.h, t), s = qo(An.s, aa.s, t), r = qo(An.l, aa.l, t);
    return this.setHSL(i, s, r), this;
  }
  setFromVector3(e) {
    return this.r = e.x, this.g = e.y, this.b = e.z, this;
  }
  applyMatrix3(e) {
    const t = this.r, i = this.g, s = this.b, r = e.elements;
    return this.r = r[0] * t + r[3] * i + r[6] * s, this.g = r[1] * t + r[4] * i + r[7] * s, this.b = r[2] * t + r[5] * i + r[8] * s, this;
  }
  equals(e) {
    return e.r === this.r && e.g === this.g && e.b === this.b;
  }
  fromArray(e, t = 0) {
    return this.r = e[t], this.g = e[t + 1], this.b = e[t + 2], this;
  }
  toArray(e = [], t = 0) {
    return e[t] = this.r, e[t + 1] = this.g, e[t + 2] = this.b, e;
  }
  fromBufferAttribute(e, t) {
    return this.r = e.getX(t), this.g = e.getY(t), this.b = e.getZ(t), this;
  }
  toJSON() {
    return this.getHex();
  }
  *[Symbol.iterator]() {
    yield this.r, yield this.g, yield this.b;
  }
}
const Ht = /* @__PURE__ */ new rt();
rt.NAMES = qd;
class Yd extends ir {
  constructor(e) {
    super(), this.isMeshBasicMaterial = !0, this.type = "MeshBasicMaterial", this.color = new rt(16777215), this.map = null, this.lightMap = null, this.lightMapIntensity = 1, this.aoMap = null, this.aoMapIntensity = 1, this.specularMap = null, this.alphaMap = null, this.envMap = null, this.combine = Dd, this.reflectivity = 1, this.refractionRatio = 0.98, this.wireframe = !1, this.wireframeLinewidth = 1, this.wireframeLinecap = "round", this.wireframeLinejoin = "round", this.fog = !0, this.setValues(e);
  }
  copy(e) {
    return super.copy(e), this.color.copy(e.color), this.map = e.map, this.lightMap = e.lightMap, this.lightMapIntensity = e.lightMapIntensity, this.aoMap = e.aoMap, this.aoMapIntensity = e.aoMapIntensity, this.specularMap = e.specularMap, this.alphaMap = e.alphaMap, this.envMap = e.envMap, this.combine = e.combine, this.reflectivity = e.reflectivity, this.refractionRatio = e.refractionRatio, this.wireframe = e.wireframe, this.wireframeLinewidth = e.wireframeLinewidth, this.wireframeLinecap = e.wireframeLinecap, this.wireframeLinejoin = e.wireframeLinejoin, this.fog = e.fog, this;
  }
}
const Ct = /* @__PURE__ */ new H(), oa = /* @__PURE__ */ new He();
class Ln {
  constructor(e, t, i = !1) {
    if (Array.isArray(e))
      throw new TypeError("THREE.BufferAttribute: array should be a Typed Array.");
    this.isBufferAttribute = !0, this.name = "", this.array = e, this.itemSize = t, this.count = e !== void 0 ? e.length / t : 0, this.normalized = i, this.usage = Vl, this.updateRange = { offset: 0, count: -1 }, this.gpuType = li, this.version = 0;
  }
  onUploadCallback() {
  }
  set needsUpdate(e) {
    e === !0 && this.version++;
  }
  setUsage(e) {
    return this.usage = e, this;
  }
  copy(e) {
    return this.name = e.name, this.array = new e.array.constructor(e.array), this.itemSize = e.itemSize, this.count = e.count, this.normalized = e.normalized, this.usage = e.usage, this.gpuType = e.gpuType, this;
  }
  copyAt(e, t, i) {
    e *= this.itemSize, i *= t.itemSize;
    for (let s = 0, r = this.itemSize; s < r; s++)
      this.array[e + s] = t.array[i + s];
    return this;
  }
  copyArray(e) {
    return this.array.set(e), this;
  }
  applyMatrix3(e) {
    if (this.itemSize === 2)
      for (let t = 0, i = this.count; t < i; t++)
        oa.fromBufferAttribute(this, t), oa.applyMatrix3(e), this.setXY(t, oa.x, oa.y);
    else if (this.itemSize === 3)
      for (let t = 0, i = this.count; t < i; t++)
        Ct.fromBufferAttribute(this, t), Ct.applyMatrix3(e), this.setXYZ(t, Ct.x, Ct.y, Ct.z);
    return this;
  }
  applyMatrix4(e) {
    for (let t = 0, i = this.count; t < i; t++)
      Ct.fromBufferAttribute(this, t), Ct.applyMatrix4(e), this.setXYZ(t, Ct.x, Ct.y, Ct.z);
    return this;
  }
  applyNormalMatrix(e) {
    for (let t = 0, i = this.count; t < i; t++)
      Ct.fromBufferAttribute(this, t), Ct.applyNormalMatrix(e), this.setXYZ(t, Ct.x, Ct.y, Ct.z);
    return this;
  }
  transformDirection(e) {
    for (let t = 0, i = this.count; t < i; t++)
      Ct.fromBufferAttribute(this, t), Ct.transformDirection(e), this.setXYZ(t, Ct.x, Ct.y, Ct.z);
    return this;
  }
  set(e, t = 0) {
    return this.array.set(e, t), this;
  }
  getComponent(e, t) {
    let i = this.array[e * this.itemSize + t];
    return this.normalized && (i = oi(i, this.array)), i;
  }
  setComponent(e, t, i) {
    return this.normalized && (i = ht(i, this.array)), this.array[e * this.itemSize + t] = i, this;
  }
  getX(e) {
    let t = this.array[e * this.itemSize];
    return this.normalized && (t = oi(t, this.array)), t;
  }
  setX(e, t) {
    return this.normalized && (t = ht(t, this.array)), this.array[e * this.itemSize] = t, this;
  }
  getY(e) {
    let t = this.array[e * this.itemSize + 1];
    return this.normalized && (t = oi(t, this.array)), t;
  }
  setY(e, t) {
    return this.normalized && (t = ht(t, this.array)), this.array[e * this.itemSize + 1] = t, this;
  }
  getZ(e) {
    let t = this.array[e * this.itemSize + 2];
    return this.normalized && (t = oi(t, this.array)), t;
  }
  setZ(e, t) {
    return this.normalized && (t = ht(t, this.array)), this.array[e * this.itemSize + 2] = t, this;
  }
  getW(e) {
    let t = this.array[e * this.itemSize + 3];
    return this.normalized && (t = oi(t, this.array)), t;
  }
  setW(e, t) {
    return this.normalized && (t = ht(t, this.array)), this.array[e * this.itemSize + 3] = t, this;
  }
  setXY(e, t, i) {
    return e *= this.itemSize, this.normalized && (t = ht(t, this.array), i = ht(i, this.array)), this.array[e + 0] = t, this.array[e + 1] = i, this;
  }
  setXYZ(e, t, i, s) {
    return e *= this.itemSize, this.normalized && (t = ht(t, this.array), i = ht(i, this.array), s = ht(s, this.array)), this.array[e + 0] = t, this.array[e + 1] = i, this.array[e + 2] = s, this;
  }
  setXYZW(e, t, i, s, r) {
    return e *= this.itemSize, this.normalized && (t = ht(t, this.array), i = ht(i, this.array), s = ht(s, this.array), r = ht(r, this.array)), this.array[e + 0] = t, this.array[e + 1] = i, this.array[e + 2] = s, this.array[e + 3] = r, this;
  }
  onUpload(e) {
    return this.onUploadCallback = e, this;
  }
  clone() {
    return new this.constructor(this.array, this.itemSize).copy(this);
  }
  toJSON() {
    const e = {
      itemSize: this.itemSize,
      type: this.array.constructor.name,
      array: Array.from(this.array),
      normalized: this.normalized
    };
    return this.name !== "" && (e.name = this.name), this.usage !== Vl && (e.usage = this.usage), (this.updateRange.offset !== 0 || this.updateRange.count !== -1) && (e.updateRange = this.updateRange), e;
  }
}
class Kd extends Ln {
  constructor(e, t, i) {
    super(new Uint16Array(e), t, i);
  }
}
class Zd extends Ln {
  constructor(e, t, i) {
    super(new Uint32Array(e), t, i);
  }
}
class di extends Ln {
  constructor(e, t, i) {
    super(new Float32Array(e), t, i);
  }
}
let wS = 0;
const mn = /* @__PURE__ */ new Tt(), cl = /* @__PURE__ */ new qt(), Ss = /* @__PURE__ */ new H(), ln = /* @__PURE__ */ new Wr(), pr = /* @__PURE__ */ new Wr(), Ut = /* @__PURE__ */ new H();
class Mi extends cs {
  constructor() {
    super(), this.isBufferGeometry = !0, Object.defineProperty(this, "id", { value: wS++ }), this.uuid = Fi(), this.name = "", this.type = "BufferGeometry", this.index = null, this.attributes = {}, this.morphAttributes = {}, this.morphTargetsRelative = !1, this.groups = [], this.boundingBox = null, this.boundingSphere = null, this.drawRange = { start: 0, count: 1 / 0 }, this.userData = {};
  }
  getIndex() {
    return this.index;
  }
  setIndex(e) {
    return Array.isArray(e) ? this.index = new (Gd(e) ? Zd : Kd)(e, 1) : this.index = e, this;
  }
  getAttribute(e) {
    return this.attributes[e];
  }
  setAttribute(e, t) {
    return this.attributes[e] = t, this;
  }
  deleteAttribute(e) {
    return delete this.attributes[e], this;
  }
  hasAttribute(e) {
    return this.attributes[e] !== void 0;
  }
  addGroup(e, t, i = 0) {
    this.groups.push({
      start: e,
      count: t,
      materialIndex: i
    });
  }
  clearGroups() {
    this.groups = [];
  }
  setDrawRange(e, t) {
    this.drawRange.start = e, this.drawRange.count = t;
  }
  applyMatrix4(e) {
    const t = this.attributes.position;
    t !== void 0 && (t.applyMatrix4(e), t.needsUpdate = !0);
    const i = this.attributes.normal;
    if (i !== void 0) {
      const r = new et().getNormalMatrix(e);
      i.applyNormalMatrix(r), i.needsUpdate = !0;
    }
    const s = this.attributes.tangent;
    return s !== void 0 && (s.transformDirection(e), s.needsUpdate = !0), this.boundingBox !== null && this.computeBoundingBox(), this.boundingSphere !== null && this.computeBoundingSphere(), this;
  }
  applyQuaternion(e) {
    return mn.makeRotationFromQuaternion(e), this.applyMatrix4(mn), this;
  }
  rotateX(e) {
    return mn.makeRotationX(e), this.applyMatrix4(mn), this;
  }
  rotateY(e) {
    return mn.makeRotationY(e), this.applyMatrix4(mn), this;
  }
  rotateZ(e) {
    return mn.makeRotationZ(e), this.applyMatrix4(mn), this;
  }
  translate(e, t, i) {
    return mn.makeTranslation(e, t, i), this.applyMatrix4(mn), this;
  }
  scale(e, t, i) {
    return mn.makeScale(e, t, i), this.applyMatrix4(mn), this;
  }
  lookAt(e) {
    return cl.lookAt(e), cl.updateMatrix(), this.applyMatrix4(cl.matrix), this;
  }
  center() {
    return this.computeBoundingBox(), this.boundingBox.getCenter(Ss).negate(), this.translate(Ss.x, Ss.y, Ss.z), this;
  }
  setFromPoints(e) {
    const t = [];
    for (let i = 0, s = e.length; i < s; i++) {
      const r = e[i];
      t.push(r.x, r.y, r.z || 0);
    }
    return this.setAttribute("position", new di(t, 3)), this;
  }
  computeBoundingBox() {
    this.boundingBox === null && (this.boundingBox = new Wr());
    const e = this.attributes.position, t = this.morphAttributes.position;
    if (e && e.isGLBufferAttribute) {
      console.error('THREE.BufferGeometry.computeBoundingBox(): GLBufferAttribute requires a manual bounding box. Alternatively set "mesh.frustumCulled" to "false".', this), this.boundingBox.set(
        new H(-1 / 0, -1 / 0, -1 / 0),
        new H(1 / 0, 1 / 0, 1 / 0)
      );
      return;
    }
    if (e !== void 0) {
      if (this.boundingBox.setFromBufferAttribute(e), t)
        for (let i = 0, s = t.length; i < s; i++) {
          const r = t[i];
          ln.setFromBufferAttribute(r), this.morphTargetsRelative ? (Ut.addVectors(this.boundingBox.min, ln.min), this.boundingBox.expandByPoint(Ut), Ut.addVectors(this.boundingBox.max, ln.max), this.boundingBox.expandByPoint(Ut)) : (this.boundingBox.expandByPoint(ln.min), this.boundingBox.expandByPoint(ln.max));
        }
    } else
      this.boundingBox.makeEmpty();
    (isNaN(this.boundingBox.min.x) || isNaN(this.boundingBox.min.y) || isNaN(this.boundingBox.min.z)) && console.error('THREE.BufferGeometry.computeBoundingBox(): Computed min/max have NaN values. The "position" attribute is likely to have NaN values.', this);
  }
  computeBoundingSphere() {
    this.boundingSphere === null && (this.boundingSphere = new vc());
    const e = this.attributes.position, t = this.morphAttributes.position;
    if (e && e.isGLBufferAttribute) {
      console.error('THREE.BufferGeometry.computeBoundingSphere(): GLBufferAttribute requires a manual bounding sphere. Alternatively set "mesh.frustumCulled" to "false".', this), this.boundingSphere.set(new H(), 1 / 0);
      return;
    }
    if (e) {
      const i = this.boundingSphere.center;
      if (ln.setFromBufferAttribute(e), t)
        for (let r = 0, o = t.length; r < o; r++) {
          const a = t[r];
          pr.setFromBufferAttribute(a), this.morphTargetsRelative ? (Ut.addVectors(ln.min, pr.min), ln.expandByPoint(Ut), Ut.addVectors(ln.max, pr.max), ln.expandByPoint(Ut)) : (ln.expandByPoint(pr.min), ln.expandByPoint(pr.max));
        }
      ln.getCenter(i);
      let s = 0;
      for (let r = 0, o = e.count; r < o; r++)
        Ut.fromBufferAttribute(e, r), s = Math.max(s, i.distanceToSquared(Ut));
      if (t)
        for (let r = 0, o = t.length; r < o; r++) {
          const a = t[r], l = this.morphTargetsRelative;
          for (let c = 0, u = a.count; c < u; c++)
            Ut.fromBufferAttribute(a, c), l && (Ss.fromBufferAttribute(e, c), Ut.add(Ss)), s = Math.max(s, i.distanceToSquared(Ut));
        }
      this.boundingSphere.radius = Math.sqrt(s), isNaN(this.boundingSphere.radius) && console.error('THREE.BufferGeometry.computeBoundingSphere(): Computed radius is NaN. The "position" attribute is likely to have NaN values.', this);
    }
  }
  computeTangents() {
    const e = this.index, t = this.attributes;
    if (e === null || t.position === void 0 || t.normal === void 0 || t.uv === void 0) {
      console.error("THREE.BufferGeometry: .computeTangents() failed. Missing required attributes (index, position, normal or uv)");
      return;
    }
    const i = e.array, s = t.position.array, r = t.normal.array, o = t.uv.array, a = s.length / 3;
    this.hasAttribute("tangent") === !1 && this.setAttribute("tangent", new Ln(new Float32Array(4 * a), 4));
    const l = this.getAttribute("tangent").array, c = [], u = [];
    for (let w = 0; w < a; w++)
      c[w] = new H(), u[w] = new H();
    const f = new H(), h = new H(), m = new H(), x = new He(), _ = new He(), d = new He(), p = new H(), y = new H();
    function g(w, j, K) {
      f.fromArray(s, w * 3), h.fromArray(s, j * 3), m.fromArray(s, K * 3), x.fromArray(o, w * 2), _.fromArray(o, j * 2), d.fromArray(o, K * 2), h.sub(f), m.sub(f), _.sub(x), d.sub(x);
      const F = 1 / (_.x * d.y - d.x * _.y);
      isFinite(F) && (p.copy(h).multiplyScalar(d.y).addScaledVector(m, -_.y).multiplyScalar(F), y.copy(m).multiplyScalar(_.x).addScaledVector(h, -d.x).multiplyScalar(F), c[w].add(p), c[j].add(p), c[K].add(p), u[w].add(y), u[j].add(y), u[K].add(y));
    }
    let T = this.groups;
    T.length === 0 && (T = [{
      start: 0,
      count: i.length
    }]);
    for (let w = 0, j = T.length; w < j; ++w) {
      const K = T[w], F = K.start, V = K.count;
      for (let X = F, oe = F + V; X < oe; X += 3)
        g(
          i[X + 0],
          i[X + 1],
          i[X + 2]
        );
    }
    const P = new H(), D = new H(), A = new H(), G = new H();
    function S(w) {
      A.fromArray(r, w * 3), G.copy(A);
      const j = c[w];
      P.copy(j), P.sub(A.multiplyScalar(A.dot(j))).normalize(), D.crossVectors(G, j);
      const F = D.dot(u[w]) < 0 ? -1 : 1;
      l[w * 4] = P.x, l[w * 4 + 1] = P.y, l[w * 4 + 2] = P.z, l[w * 4 + 3] = F;
    }
    for (let w = 0, j = T.length; w < j; ++w) {
      const K = T[w], F = K.start, V = K.count;
      for (let X = F, oe = F + V; X < oe; X += 3)
        S(i[X + 0]), S(i[X + 1]), S(i[X + 2]);
    }
  }
  computeVertexNormals() {
    const e = this.index, t = this.getAttribute("position");
    if (t !== void 0) {
      let i = this.getAttribute("normal");
      if (i === void 0)
        i = new Ln(new Float32Array(t.count * 3), 3), this.setAttribute("normal", i);
      else
        for (let h = 0, m = i.count; h < m; h++)
          i.setXYZ(h, 0, 0, 0);
      const s = new H(), r = new H(), o = new H(), a = new H(), l = new H(), c = new H(), u = new H(), f = new H();
      if (e)
        for (let h = 0, m = e.count; h < m; h += 3) {
          const x = e.getX(h + 0), _ = e.getX(h + 1), d = e.getX(h + 2);
          s.fromBufferAttribute(t, x), r.fromBufferAttribute(t, _), o.fromBufferAttribute(t, d), u.subVectors(o, r), f.subVectors(s, r), u.cross(f), a.fromBufferAttribute(i, x), l.fromBufferAttribute(i, _), c.fromBufferAttribute(i, d), a.add(u), l.add(u), c.add(u), i.setXYZ(x, a.x, a.y, a.z), i.setXYZ(_, l.x, l.y, l.z), i.setXYZ(d, c.x, c.y, c.z);
        }
      else
        for (let h = 0, m = t.count; h < m; h += 3)
          s.fromBufferAttribute(t, h + 0), r.fromBufferAttribute(t, h + 1), o.fromBufferAttribute(t, h + 2), u.subVectors(o, r), f.subVectors(s, r), u.cross(f), i.setXYZ(h + 0, u.x, u.y, u.z), i.setXYZ(h + 1, u.x, u.y, u.z), i.setXYZ(h + 2, u.x, u.y, u.z);
      this.normalizeNormals(), i.needsUpdate = !0;
    }
  }
  normalizeNormals() {
    const e = this.attributes.normal;
    for (let t = 0, i = e.count; t < i; t++)
      Ut.fromBufferAttribute(e, t), Ut.normalize(), e.setXYZ(t, Ut.x, Ut.y, Ut.z);
  }
  toNonIndexed() {
    function e(a, l) {
      const c = a.array, u = a.itemSize, f = a.normalized, h = new c.constructor(l.length * u);
      let m = 0, x = 0;
      for (let _ = 0, d = l.length; _ < d; _++) {
        a.isInterleavedBufferAttribute ? m = l[_] * a.data.stride + a.offset : m = l[_] * u;
        for (let p = 0; p < u; p++)
          h[x++] = c[m++];
      }
      return new Ln(h, u, f);
    }
    if (this.index === null)
      return console.warn("THREE.BufferGeometry.toNonIndexed(): BufferGeometry is already non-indexed."), this;
    const t = new Mi(), i = this.index.array, s = this.attributes;
    for (const a in s) {
      const l = s[a], c = e(l, i);
      t.setAttribute(a, c);
    }
    const r = this.morphAttributes;
    for (const a in r) {
      const l = [], c = r[a];
      for (let u = 0, f = c.length; u < f; u++) {
        const h = c[u], m = e(h, i);
        l.push(m);
      }
      t.morphAttributes[a] = l;
    }
    t.morphTargetsRelative = this.morphTargetsRelative;
    const o = this.groups;
    for (let a = 0, l = o.length; a < l; a++) {
      const c = o[a];
      t.addGroup(c.start, c.count, c.materialIndex);
    }
    return t;
  }
  toJSON() {
    const e = {
      metadata: {
        version: 4.6,
        type: "BufferGeometry",
        generator: "BufferGeometry.toJSON"
      }
    };
    if (e.uuid = this.uuid, e.type = this.type, this.name !== "" && (e.name = this.name), Object.keys(this.userData).length > 0 && (e.userData = this.userData), this.parameters !== void 0) {
      const l = this.parameters;
      for (const c in l)
        l[c] !== void 0 && (e[c] = l[c]);
      return e;
    }
    e.data = { attributes: {} };
    const t = this.index;
    t !== null && (e.data.index = {
      type: t.array.constructor.name,
      array: Array.prototype.slice.call(t.array)
    });
    const i = this.attributes;
    for (const l in i) {
      const c = i[l];
      e.data.attributes[l] = c.toJSON(e.data);
    }
    const s = {};
    let r = !1;
    for (const l in this.morphAttributes) {
      const c = this.morphAttributes[l], u = [];
      for (let f = 0, h = c.length; f < h; f++) {
        const m = c[f];
        u.push(m.toJSON(e.data));
      }
      u.length > 0 && (s[l] = u, r = !0);
    }
    r && (e.data.morphAttributes = s, e.data.morphTargetsRelative = this.morphTargetsRelative);
    const o = this.groups;
    o.length > 0 && (e.data.groups = JSON.parse(JSON.stringify(o)));
    const a = this.boundingSphere;
    return a !== null && (e.data.boundingSphere = {
      center: a.center.toArray(),
      radius: a.radius
    }), e;
  }
  clone() {
    return new this.constructor().copy(this);
  }
  copy(e) {
    this.index = null, this.attributes = {}, this.morphAttributes = {}, this.groups = [], this.boundingBox = null, this.boundingSphere = null;
    const t = {};
    this.name = e.name;
    const i = e.index;
    i !== null && this.setIndex(i.clone(t));
    const s = e.attributes;
    for (const c in s) {
      const u = s[c];
      this.setAttribute(c, u.clone(t));
    }
    const r = e.morphAttributes;
    for (const c in r) {
      const u = [], f = r[c];
      for (let h = 0, m = f.length; h < m; h++)
        u.push(f[h].clone(t));
      this.morphAttributes[c] = u;
    }
    this.morphTargetsRelative = e.morphTargetsRelative;
    const o = e.groups;
    for (let c = 0, u = o.length; c < u; c++) {
      const f = o[c];
      this.addGroup(f.start, f.count, f.materialIndex);
    }
    const a = e.boundingBox;
    a !== null && (this.boundingBox = a.clone());
    const l = e.boundingSphere;
    return l !== null && (this.boundingSphere = l.clone()), this.drawRange.start = e.drawRange.start, this.drawRange.count = e.drawRange.count, this.userData = e.userData, this;
  }
  dispose() {
    this.dispatchEvent({ type: "dispose" });
  }
}
const df = /* @__PURE__ */ new Tt(), Xi = /* @__PURE__ */ new Xd(), la = /* @__PURE__ */ new vc(), pf = /* @__PURE__ */ new H(), Es = /* @__PURE__ */ new H(), Ts = /* @__PURE__ */ new H(), As = /* @__PURE__ */ new H(), ul = /* @__PURE__ */ new H(), ca = /* @__PURE__ */ new H(), ua = /* @__PURE__ */ new He(), fa = /* @__PURE__ */ new He(), ha = /* @__PURE__ */ new He(), mf = /* @__PURE__ */ new H(), gf = /* @__PURE__ */ new H(), _f = /* @__PURE__ */ new H(), da = /* @__PURE__ */ new H(), pa = /* @__PURE__ */ new H();
class mt extends qt {
  constructor(e = new Mi(), t = new Yd()) {
    super(), this.isMesh = !0, this.type = "Mesh", this.geometry = e, this.material = t, this.updateMorphTargets();
  }
  copy(e, t) {
    return super.copy(e, t), e.morphTargetInfluences !== void 0 && (this.morphTargetInfluences = e.morphTargetInfluences.slice()), e.morphTargetDictionary !== void 0 && (this.morphTargetDictionary = Object.assign({}, e.morphTargetDictionary)), this.material = Array.isArray(e.material) ? e.material.slice() : e.material, this.geometry = e.geometry, this;
  }
  updateMorphTargets() {
    const t = this.geometry.morphAttributes, i = Object.keys(t);
    if (i.length > 0) {
      const s = t[i[0]];
      if (s !== void 0) {
        this.morphTargetInfluences = [], this.morphTargetDictionary = {};
        for (let r = 0, o = s.length; r < o; r++) {
          const a = s[r].name || String(r);
          this.morphTargetInfluences.push(0), this.morphTargetDictionary[a] = r;
        }
      }
    }
  }
  getVertexPosition(e, t) {
    const i = this.geometry, s = i.attributes.position, r = i.morphAttributes.position, o = i.morphTargetsRelative;
    t.fromBufferAttribute(s, e);
    const a = this.morphTargetInfluences;
    if (r && a) {
      ca.set(0, 0, 0);
      for (let l = 0, c = r.length; l < c; l++) {
        const u = a[l], f = r[l];
        u !== 0 && (ul.fromBufferAttribute(f, e), o ? ca.addScaledVector(ul, u) : ca.addScaledVector(ul.sub(t), u));
      }
      t.add(ca);
    }
    return t;
  }
  raycast(e, t) {
    const i = this.geometry, s = this.material, r = this.matrixWorld;
    s !== void 0 && (i.boundingSphere === null && i.computeBoundingSphere(), la.copy(i.boundingSphere), la.applyMatrix4(r), Xi.copy(e.ray).recast(e.near), !(la.containsPoint(Xi.origin) === !1 && (Xi.intersectSphere(la, pf) === null || Xi.origin.distanceToSquared(pf) > (e.far - e.near) ** 2)) && (df.copy(r).invert(), Xi.copy(e.ray).applyMatrix4(df), !(i.boundingBox !== null && Xi.intersectsBox(i.boundingBox) === !1) && this._computeIntersections(e, t, Xi)));
  }
  _computeIntersections(e, t, i) {
    let s;
    const r = this.geometry, o = this.material, a = r.index, l = r.attributes.position, c = r.attributes.uv, u = r.attributes.uv1, f = r.attributes.normal, h = r.groups, m = r.drawRange;
    if (a !== null)
      if (Array.isArray(o))
        for (let x = 0, _ = h.length; x < _; x++) {
          const d = h[x], p = o[d.materialIndex], y = Math.max(d.start, m.start), g = Math.min(a.count, Math.min(d.start + d.count, m.start + m.count));
          for (let T = y, P = g; T < P; T += 3) {
            const D = a.getX(T), A = a.getX(T + 1), G = a.getX(T + 2);
            s = ma(this, p, e, i, c, u, f, D, A, G), s && (s.faceIndex = Math.floor(T / 3), s.face.materialIndex = d.materialIndex, t.push(s));
          }
        }
      else {
        const x = Math.max(0, m.start), _ = Math.min(a.count, m.start + m.count);
        for (let d = x, p = _; d < p; d += 3) {
          const y = a.getX(d), g = a.getX(d + 1), T = a.getX(d + 2);
          s = ma(this, o, e, i, c, u, f, y, g, T), s && (s.faceIndex = Math.floor(d / 3), t.push(s));
        }
      }
    else if (l !== void 0)
      if (Array.isArray(o))
        for (let x = 0, _ = h.length; x < _; x++) {
          const d = h[x], p = o[d.materialIndex], y = Math.max(d.start, m.start), g = Math.min(l.count, Math.min(d.start + d.count, m.start + m.count));
          for (let T = y, P = g; T < P; T += 3) {
            const D = T, A = T + 1, G = T + 2;
            s = ma(this, p, e, i, c, u, f, D, A, G), s && (s.faceIndex = Math.floor(T / 3), s.face.materialIndex = d.materialIndex, t.push(s));
          }
        }
      else {
        const x = Math.max(0, m.start), _ = Math.min(l.count, m.start + m.count);
        for (let d = x, p = _; d < p; d += 3) {
          const y = d, g = d + 1, T = d + 2;
          s = ma(this, o, e, i, c, u, f, y, g, T), s && (s.faceIndex = Math.floor(d / 3), t.push(s));
        }
      }
  }
}
function RS(n, e, t, i, s, r, o, a) {
  let l;
  if (e.side === rn ? l = i.intersectTriangle(o, r, s, !0, a) : l = i.intersectTriangle(s, r, o, e.side === Vn, a), l === null) return null;
  pa.copy(a), pa.applyMatrix4(n.matrixWorld);
  const c = t.ray.origin.distanceTo(pa);
  return c < t.near || c > t.far ? null : {
    distance: c,
    point: pa.clone(),
    object: n
  };
}
function ma(n, e, t, i, s, r, o, a, l, c) {
  n.getVertexPosition(a, Es), n.getVertexPosition(l, Ts), n.getVertexPosition(c, As);
  const u = RS(n, e, t, i, Es, Ts, As, da);
  if (u) {
    s && (ua.fromBufferAttribute(s, a), fa.fromBufferAttribute(s, l), ha.fromBufferAttribute(s, c), u.uv = xn.getInterpolation(da, Es, Ts, As, ua, fa, ha, new He())), r && (ua.fromBufferAttribute(r, a), fa.fromBufferAttribute(r, l), ha.fromBufferAttribute(r, c), u.uv1 = xn.getInterpolation(da, Es, Ts, As, ua, fa, ha, new He()), u.uv2 = u.uv1), o && (mf.fromBufferAttribute(o, a), gf.fromBufferAttribute(o, l), _f.fromBufferAttribute(o, c), u.normal = xn.getInterpolation(da, Es, Ts, As, mf, gf, _f, new H()), u.normal.dot(i.direction) > 0 && u.normal.multiplyScalar(-1));
    const f = {
      a,
      b: l,
      c,
      normal: new H(),
      materialIndex: 0
    };
    xn.getNormal(Es, Ts, As, f.normal), u.face = f;
  }
  return u;
}
class Et extends Mi {
  constructor(e = 1, t = 1, i = 1, s = 1, r = 1, o = 1) {
    super(), this.type = "BoxGeometry", this.parameters = {
      width: e,
      height: t,
      depth: i,
      widthSegments: s,
      heightSegments: r,
      depthSegments: o
    };
    const a = this;
    s = Math.floor(s), r = Math.floor(r), o = Math.floor(o);
    const l = [], c = [], u = [], f = [];
    let h = 0, m = 0;
    x("z", "y", "x", -1, -1, i, t, e, o, r, 0), x("z", "y", "x", 1, -1, i, t, -e, o, r, 1), x("x", "z", "y", 1, 1, e, i, t, s, o, 2), x("x", "z", "y", 1, -1, e, i, -t, s, o, 3), x("x", "y", "z", 1, -1, e, t, i, s, r, 4), x("x", "y", "z", -1, -1, e, t, -i, s, r, 5), this.setIndex(l), this.setAttribute("position", new di(c, 3)), this.setAttribute("normal", new di(u, 3)), this.setAttribute("uv", new di(f, 2));
    function x(_, d, p, y, g, T, P, D, A, G, S) {
      const w = T / A, j = P / G, K = T / 2, F = P / 2, V = D / 2, X = A + 1, oe = G + 1;
      let W = 0, Z = 0;
      const me = new H();
      for (let be = 0; be < oe; be++) {
        const $ = be * j - F;
        for (let N = 0; N < X; N++) {
          const te = N * w - K;
          me[_] = te * y, me[d] = $ * g, me[p] = V, c.push(me.x, me.y, me.z), me[_] = 0, me[d] = 0, me[p] = D > 0 ? 1 : -1, u.push(me.x, me.y, me.z), f.push(N / A), f.push(1 - be / G), W += 1;
        }
      }
      for (let be = 0; be < G; be++)
        for (let $ = 0; $ < A; $++) {
          const N = h + $ + X * be, te = h + $ + X * (be + 1), _e = h + ($ + 1) + X * (be + 1), we = h + ($ + 1) + X * be;
          l.push(N, te, we), l.push(te, _e, we), Z += 6;
        }
      a.addGroup(m, Z, S), m += Z, h += W;
    }
  }
  copy(e) {
    return super.copy(e), this.parameters = Object.assign({}, e.parameters), this;
  }
  static fromJSON(e) {
    return new Et(e.width, e.height, e.depth, e.widthSegments, e.heightSegments, e.depthSegments);
  }
}
function Qs(n) {
  const e = {};
  for (const t in n) {
    e[t] = {};
    for (const i in n[t]) {
      const s = n[t][i];
      s && (s.isColor || s.isMatrix3 || s.isMatrix4 || s.isVector2 || s.isVector3 || s.isVector4 || s.isTexture || s.isQuaternion) ? s.isRenderTargetTexture ? (console.warn("UniformsUtils: Textures of render targets cannot be cloned via cloneUniforms() or mergeUniforms()."), e[t][i] = null) : e[t][i] = s.clone() : Array.isArray(s) ? e[t][i] = s.slice() : e[t][i] = s;
    }
  }
  return e;
}
function Jt(n) {
  const e = {};
  for (let t = 0; t < n.length; t++) {
    const i = Qs(n[t]);
    for (const s in i)
      e[s] = i[s];
  }
  return e;
}
function CS(n) {
  const e = [];
  for (let t = 0; t < n.length; t++)
    e.push(n[t].clone());
  return e;
}
function Jd(n) {
  return n.getRenderTarget() === null ? n.outputColorSpace : Wn;
}
const Qd = { clone: Qs, merge: Jt };
var PS = `void main() {
	gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
}`, LS = `void main() {
	gl_FragColor = vec4( 1.0, 0.0, 0.0, 1.0 );
}`;
class vi extends ir {
  constructor(e) {
    super(), this.isShaderMaterial = !0, this.type = "ShaderMaterial", this.defines = {}, this.uniforms = {}, this.uniformsGroups = [], this.vertexShader = PS, this.fragmentShader = LS, this.linewidth = 1, this.wireframe = !1, this.wireframeLinewidth = 1, this.fog = !1, this.lights = !1, this.clipping = !1, this.forceSinglePass = !0, this.extensions = {
      derivatives: !1,
      // set to use derivatives
      fragDepth: !1,
      // set to use fragment depth values
      drawBuffers: !1,
      // set to use draw buffers
      shaderTextureLOD: !1
      // set to use shader texture LOD
    }, this.defaultAttributeValues = {
      color: [1, 1, 1],
      uv: [0, 0],
      uv1: [0, 0]
    }, this.index0AttributeName = void 0, this.uniformsNeedUpdate = !1, this.glslVersion = null, e !== void 0 && this.setValues(e);
  }
  copy(e) {
    return super.copy(e), this.fragmentShader = e.fragmentShader, this.vertexShader = e.vertexShader, this.uniforms = Qs(e.uniforms), this.uniformsGroups = CS(e.uniformsGroups), this.defines = Object.assign({}, e.defines), this.wireframe = e.wireframe, this.wireframeLinewidth = e.wireframeLinewidth, this.fog = e.fog, this.lights = e.lights, this.clipping = e.clipping, this.extensions = Object.assign({}, e.extensions), this.glslVersion = e.glslVersion, this;
  }
  toJSON(e) {
    const t = super.toJSON(e);
    t.glslVersion = this.glslVersion, t.uniforms = {};
    for (const s in this.uniforms) {
      const o = this.uniforms[s].value;
      o && o.isTexture ? t.uniforms[s] = {
        type: "t",
        value: o.toJSON(e).uuid
      } : o && o.isColor ? t.uniforms[s] = {
        type: "c",
        value: o.getHex()
      } : o && o.isVector2 ? t.uniforms[s] = {
        type: "v2",
        value: o.toArray()
      } : o && o.isVector3 ? t.uniforms[s] = {
        type: "v3",
        value: o.toArray()
      } : o && o.isVector4 ? t.uniforms[s] = {
        type: "v4",
        value: o.toArray()
      } : o && o.isMatrix3 ? t.uniforms[s] = {
        type: "m3",
        value: o.toArray()
      } : o && o.isMatrix4 ? t.uniforms[s] = {
        type: "m4",
        value: o.toArray()
      } : t.uniforms[s] = {
        value: o
      };
    }
    Object.keys(this.defines).length > 0 && (t.defines = this.defines), t.vertexShader = this.vertexShader, t.fragmentShader = this.fragmentShader, t.lights = this.lights, t.clipping = this.clipping;
    const i = {};
    for (const s in this.extensions)
      this.extensions[s] === !0 && (i[s] = !0);
    return Object.keys(i).length > 0 && (t.extensions = i), t;
  }
}
class ep extends qt {
  constructor() {
    super(), this.isCamera = !0, this.type = "Camera", this.matrixWorldInverse = new Tt(), this.projectionMatrix = new Tt(), this.projectionMatrixInverse = new Tt(), this.coordinateSystem = ci;
  }
  copy(e, t) {
    return super.copy(e, t), this.matrixWorldInverse.copy(e.matrixWorldInverse), this.projectionMatrix.copy(e.projectionMatrix), this.projectionMatrixInverse.copy(e.projectionMatrixInverse), this.coordinateSystem = e.coordinateSystem, this;
  }
  getWorldDirection(e) {
    this.updateWorldMatrix(!0, !1);
    const t = this.matrixWorld.elements;
    return e.set(-t[8], -t[9], -t[10]).normalize();
  }
  updateMatrixWorld(e) {
    super.updateMatrixWorld(e), this.matrixWorldInverse.copy(this.matrixWorld).invert();
  }
  updateWorldMatrix(e, t) {
    super.updateWorldMatrix(e, t), this.matrixWorldInverse.copy(this.matrixWorld).invert();
  }
  clone() {
    return new this.constructor().copy(this);
  }
}
class un extends ep {
  constructor(e = 50, t = 1, i = 0.1, s = 2e3) {
    super(), this.isPerspectiveCamera = !0, this.type = "PerspectiveCamera", this.fov = e, this.zoom = 1, this.near = i, this.far = s, this.focus = 10, this.aspect = t, this.view = null, this.filmGauge = 35, this.filmOffset = 0, this.updateProjectionMatrix();
  }
  copy(e, t) {
    return super.copy(e, t), this.fov = e.fov, this.zoom = e.zoom, this.near = e.near, this.far = e.far, this.focus = e.focus, this.aspect = e.aspect, this.view = e.view === null ? null : Object.assign({}, e.view), this.filmGauge = e.filmGauge, this.filmOffset = e.filmOffset, this;
  }
  /**
   * Sets the FOV by focal length in respect to the current .filmGauge.
   *
   * The default film gauge is 35, so that the focal length can be specified for
   * a 35mm (full frame) camera.
   *
   * Values for focal length and film gauge must have the same unit.
   */
  setFocalLength(e) {
    const t = 0.5 * this.getFilmHeight() / e;
    this.fov = jl * 2 * Math.atan(t), this.updateProjectionMatrix();
  }
  /**
   * Calculates the focal length from the current .fov and .filmGauge.
   */
  getFocalLength() {
    const e = Math.tan(Pa * 0.5 * this.fov);
    return 0.5 * this.getFilmHeight() / e;
  }
  getEffectiveFOV() {
    return jl * 2 * Math.atan(
      Math.tan(Pa * 0.5 * this.fov) / this.zoom
    );
  }
  getFilmWidth() {
    return this.filmGauge * Math.min(this.aspect, 1);
  }
  getFilmHeight() {
    return this.filmGauge / Math.max(this.aspect, 1);
  }
  /**
   * Sets an offset in a larger frustum. This is useful for multi-window or
   * multi-monitor/multi-machine setups.
   *
   * For example, if you have 3x2 monitors and each monitor is 1920x1080 and
   * the monitors are in grid like this
   *
   *   +---+---+---+
   *   | A | B | C |
   *   +---+---+---+
   *   | D | E | F |
   *   +---+---+---+
   *
   * then for each monitor you would call it like this
   *
   *   const w = 1920;
   *   const h = 1080;
   *   const fullWidth = w * 3;
   *   const fullHeight = h * 2;
   *
   *   --A--
   *   camera.setViewOffset( fullWidth, fullHeight, w * 0, h * 0, w, h );
   *   --B--
   *   camera.setViewOffset( fullWidth, fullHeight, w * 1, h * 0, w, h );
   *   --C--
   *   camera.setViewOffset( fullWidth, fullHeight, w * 2, h * 0, w, h );
   *   --D--
   *   camera.setViewOffset( fullWidth, fullHeight, w * 0, h * 1, w, h );
   *   --E--
   *   camera.setViewOffset( fullWidth, fullHeight, w * 1, h * 1, w, h );
   *   --F--
   *   camera.setViewOffset( fullWidth, fullHeight, w * 2, h * 1, w, h );
   *
   *   Note there is no reason monitors have to be the same size or in a grid.
   */
  setViewOffset(e, t, i, s, r, o) {
    this.aspect = e / t, this.view === null && (this.view = {
      enabled: !0,
      fullWidth: 1,
      fullHeight: 1,
      offsetX: 0,
      offsetY: 0,
      width: 1,
      height: 1
    }), this.view.enabled = !0, this.view.fullWidth = e, this.view.fullHeight = t, this.view.offsetX = i, this.view.offsetY = s, this.view.width = r, this.view.height = o, this.updateProjectionMatrix();
  }
  clearViewOffset() {
    this.view !== null && (this.view.enabled = !1), this.updateProjectionMatrix();
  }
  updateProjectionMatrix() {
    const e = this.near;
    let t = e * Math.tan(Pa * 0.5 * this.fov) / this.zoom, i = 2 * t, s = this.aspect * i, r = -0.5 * s;
    const o = this.view;
    if (this.view !== null && this.view.enabled) {
      const l = o.fullWidth, c = o.fullHeight;
      r += o.offsetX * s / l, t -= o.offsetY * i / c, s *= o.width / l, i *= o.height / c;
    }
    const a = this.filmOffset;
    a !== 0 && (r += e * a / this.getFilmWidth()), this.projectionMatrix.makePerspective(r, r + s, t, t - i, e, this.far, this.coordinateSystem), this.projectionMatrixInverse.copy(this.projectionMatrix).invert();
  }
  toJSON(e) {
    const t = super.toJSON(e);
    return t.object.fov = this.fov, t.object.zoom = this.zoom, t.object.near = this.near, t.object.far = this.far, t.object.focus = this.focus, t.object.aspect = this.aspect, this.view !== null && (t.object.view = Object.assign({}, this.view)), t.object.filmGauge = this.filmGauge, t.object.filmOffset = this.filmOffset, t;
  }
}
const ws = -90, Rs = 1;
class DS extends qt {
  constructor(e, t, i) {
    super(), this.type = "CubeCamera", this.renderTarget = i, this.coordinateSystem = null;
    const s = new un(ws, Rs, e, t);
    s.layers = this.layers, this.add(s);
    const r = new un(ws, Rs, e, t);
    r.layers = this.layers, this.add(r);
    const o = new un(ws, Rs, e, t);
    o.layers = this.layers, this.add(o);
    const a = new un(ws, Rs, e, t);
    a.layers = this.layers, this.add(a);
    const l = new un(ws, Rs, e, t);
    l.layers = this.layers, this.add(l);
    const c = new un(ws, Rs, e, t);
    c.layers = this.layers, this.add(c);
  }
  updateCoordinateSystem() {
    const e = this.coordinateSystem, t = this.children.concat(), [i, s, r, o, a, l] = t;
    for (const c of t) this.remove(c);
    if (e === ci)
      i.up.set(0, 1, 0), i.lookAt(1, 0, 0), s.up.set(0, 1, 0), s.lookAt(-1, 0, 0), r.up.set(0, 0, -1), r.lookAt(0, 1, 0), o.up.set(0, 0, 1), o.lookAt(0, -1, 0), a.up.set(0, 1, 0), a.lookAt(0, 0, 1), l.up.set(0, 1, 0), l.lookAt(0, 0, -1);
    else if (e === Xa)
      i.up.set(0, -1, 0), i.lookAt(-1, 0, 0), s.up.set(0, -1, 0), s.lookAt(1, 0, 0), r.up.set(0, 0, 1), r.lookAt(0, 1, 0), o.up.set(0, 0, -1), o.lookAt(0, -1, 0), a.up.set(0, -1, 0), a.lookAt(0, 0, 1), l.up.set(0, -1, 0), l.lookAt(0, 0, -1);
    else
      throw new Error("THREE.CubeCamera.updateCoordinateSystem(): Invalid coordinate system: " + e);
    for (const c of t)
      this.add(c), c.updateMatrixWorld();
  }
  update(e, t) {
    this.parent === null && this.updateMatrixWorld();
    const i = this.renderTarget;
    this.coordinateSystem !== e.coordinateSystem && (this.coordinateSystem = e.coordinateSystem, this.updateCoordinateSystem());
    const [s, r, o, a, l, c] = this.children, u = e.getRenderTarget(), f = e.xr.enabled;
    e.xr.enabled = !1;
    const h = i.texture.generateMipmaps;
    i.texture.generateMipmaps = !1, e.setRenderTarget(i, 0), e.render(t, s), e.setRenderTarget(i, 1), e.render(t, r), e.setRenderTarget(i, 2), e.render(t, o), e.setRenderTarget(i, 3), e.render(t, a), e.setRenderTarget(i, 4), e.render(t, l), i.texture.generateMipmaps = h, e.setRenderTarget(i, 5), e.render(t, c), e.setRenderTarget(u), e.xr.enabled = f, i.texture.needsPMREMUpdate = !0;
  }
}
class tp extends $t {
  constructor(e, t, i, s, r, o, a, l, c, u) {
    e = e !== void 0 ? e : [], t = t !== void 0 ? t : Ys, super(e, t, i, s, r, o, a, l, c, u), this.isCubeTexture = !0, this.flipY = !1;
  }
  get images() {
    return this.image;
  }
  set images(e) {
    this.image = e;
  }
}
class IS extends _i {
  constructor(e = 1, t = {}) {
    super(e, e, t), this.isWebGLCubeRenderTarget = !0;
    const i = { width: e, height: e, depth: 1 }, s = [i, i, i, i, i, i];
    t.encoding !== void 0 && (Cr("THREE.WebGLCubeRenderTarget: option.encoding has been replaced by option.colorSpace."), t.colorSpace = t.encoding === os ? _t : ls), this.texture = new tp(s, t.mapping, t.wrapS, t.wrapT, t.magFilter, t.minFilter, t.format, t.type, t.anisotropy, t.colorSpace), this.texture.isRenderTargetTexture = !0, this.texture.generateMipmaps = t.generateMipmaps !== void 0 ? t.generateMipmaps : !1, this.texture.minFilter = t.minFilter !== void 0 ? t.minFilter : vn;
  }
  fromEquirectangularTexture(e, t) {
    this.texture.type = t.type, this.texture.colorSpace = t.colorSpace, this.texture.generateMipmaps = t.generateMipmaps, this.texture.minFilter = t.minFilter, this.texture.magFilter = t.magFilter;
    const i = {
      uniforms: {
        tEquirect: { value: null }
      },
      vertexShader: (
        /* glsl */
        `

				varying vec3 vWorldDirection;

				vec3 transformDirection( in vec3 dir, in mat4 matrix ) {

					return normalize( ( matrix * vec4( dir, 0.0 ) ).xyz );

				}

				void main() {

					vWorldDirection = transformDirection( position, modelMatrix );

					#include <begin_vertex>
					#include <project_vertex>

				}
			`
      ),
      fragmentShader: (
        /* glsl */
        `

				uniform sampler2D tEquirect;

				varying vec3 vWorldDirection;

				#include <common>

				void main() {

					vec3 direction = normalize( vWorldDirection );

					vec2 sampleUV = equirectUv( direction );

					gl_FragColor = texture2D( tEquirect, sampleUV );

				}
			`
      )
    }, s = new Et(5, 5, 5), r = new vi({
      name: "CubemapFromEquirect",
      uniforms: Qs(i.uniforms),
      vertexShader: i.vertexShader,
      fragmentShader: i.fragmentShader,
      side: rn,
      blending: hi
    });
    r.uniforms.tEquirect.value = t;
    const o = new mt(s, r), a = t.minFilter;
    return t.minFilter === kr && (t.minFilter = vn), new DS(1, 10, this).update(e, o), t.minFilter = a, o.geometry.dispose(), o.material.dispose(), this;
  }
  clear(e, t, i, s) {
    const r = e.getRenderTarget();
    for (let o = 0; o < 6; o++)
      e.setRenderTarget(this, o), e.clear(t, i, s);
    e.setRenderTarget(r);
  }
}
const fl = /* @__PURE__ */ new H(), US = /* @__PURE__ */ new H(), OS = /* @__PURE__ */ new et();
class Pi {
  constructor(e = new H(1, 0, 0), t = 0) {
    this.isPlane = !0, this.normal = e, this.constant = t;
  }
  set(e, t) {
    return this.normal.copy(e), this.constant = t, this;
  }
  setComponents(e, t, i, s) {
    return this.normal.set(e, t, i), this.constant = s, this;
  }
  setFromNormalAndCoplanarPoint(e, t) {
    return this.normal.copy(e), this.constant = -t.dot(this.normal), this;
  }
  setFromCoplanarPoints(e, t, i) {
    const s = fl.subVectors(i, t).cross(US.subVectors(e, t)).normalize();
    return this.setFromNormalAndCoplanarPoint(s, e), this;
  }
  copy(e) {
    return this.normal.copy(e.normal), this.constant = e.constant, this;
  }
  normalize() {
    const e = 1 / this.normal.length();
    return this.normal.multiplyScalar(e), this.constant *= e, this;
  }
  negate() {
    return this.constant *= -1, this.normal.negate(), this;
  }
  distanceToPoint(e) {
    return this.normal.dot(e) + this.constant;
  }
  distanceToSphere(e) {
    return this.distanceToPoint(e.center) - e.radius;
  }
  projectPoint(e, t) {
    return t.copy(e).addScaledVector(this.normal, -this.distanceToPoint(e));
  }
  intersectLine(e, t) {
    const i = e.delta(fl), s = this.normal.dot(i);
    if (s === 0)
      return this.distanceToPoint(e.start) === 0 ? t.copy(e.start) : null;
    const r = -(e.start.dot(this.normal) + this.constant) / s;
    return r < 0 || r > 1 ? null : t.copy(e.start).addScaledVector(i, r);
  }
  intersectsLine(e) {
    const t = this.distanceToPoint(e.start), i = this.distanceToPoint(e.end);
    return t < 0 && i > 0 || i < 0 && t > 0;
  }
  intersectsBox(e) {
    return e.intersectsPlane(this);
  }
  intersectsSphere(e) {
    return e.intersectsPlane(this);
  }
  coplanarPoint(e) {
    return e.copy(this.normal).multiplyScalar(-this.constant);
  }
  applyMatrix4(e, t) {
    const i = t || OS.getNormalMatrix(e), s = this.coplanarPoint(fl).applyMatrix4(e), r = this.normal.applyMatrix3(i).normalize();
    return this.constant = -s.dot(r), this;
  }
  translate(e) {
    return this.constant -= e.dot(this.normal), this;
  }
  equals(e) {
    return e.normal.equals(this.normal) && e.constant === this.constant;
  }
  clone() {
    return new this.constructor().copy(this);
  }
}
const $i = /* @__PURE__ */ new vc(), ga = /* @__PURE__ */ new H();
class xc {
  constructor(e = new Pi(), t = new Pi(), i = new Pi(), s = new Pi(), r = new Pi(), o = new Pi()) {
    this.planes = [e, t, i, s, r, o];
  }
  set(e, t, i, s, r, o) {
    const a = this.planes;
    return a[0].copy(e), a[1].copy(t), a[2].copy(i), a[3].copy(s), a[4].copy(r), a[5].copy(o), this;
  }
  copy(e) {
    const t = this.planes;
    for (let i = 0; i < 6; i++)
      t[i].copy(e.planes[i]);
    return this;
  }
  setFromProjectionMatrix(e, t = ci) {
    const i = this.planes, s = e.elements, r = s[0], o = s[1], a = s[2], l = s[3], c = s[4], u = s[5], f = s[6], h = s[7], m = s[8], x = s[9], _ = s[10], d = s[11], p = s[12], y = s[13], g = s[14], T = s[15];
    if (i[0].setComponents(l - r, h - c, d - m, T - p).normalize(), i[1].setComponents(l + r, h + c, d + m, T + p).normalize(), i[2].setComponents(l + o, h + u, d + x, T + y).normalize(), i[3].setComponents(l - o, h - u, d - x, T - y).normalize(), i[4].setComponents(l - a, h - f, d - _, T - g).normalize(), t === ci)
      i[5].setComponents(l + a, h + f, d + _, T + g).normalize();
    else if (t === Xa)
      i[5].setComponents(a, f, _, g).normalize();
    else
      throw new Error("THREE.Frustum.setFromProjectionMatrix(): Invalid coordinate system: " + t);
    return this;
  }
  intersectsObject(e) {
    if (e.boundingSphere !== void 0)
      e.boundingSphere === null && e.computeBoundingSphere(), $i.copy(e.boundingSphere).applyMatrix4(e.matrixWorld);
    else {
      const t = e.geometry;
      t.boundingSphere === null && t.computeBoundingSphere(), $i.copy(t.boundingSphere).applyMatrix4(e.matrixWorld);
    }
    return this.intersectsSphere($i);
  }
  intersectsSprite(e) {
    return $i.center.set(0, 0, 0), $i.radius = 0.7071067811865476, $i.applyMatrix4(e.matrixWorld), this.intersectsSphere($i);
  }
  intersectsSphere(e) {
    const t = this.planes, i = e.center, s = -e.radius;
    for (let r = 0; r < 6; r++)
      if (t[r].distanceToPoint(i) < s)
        return !1;
    return !0;
  }
  intersectsBox(e) {
    const t = this.planes;
    for (let i = 0; i < 6; i++) {
      const s = t[i];
      if (ga.x = s.normal.x > 0 ? e.max.x : e.min.x, ga.y = s.normal.y > 0 ? e.max.y : e.min.y, ga.z = s.normal.z > 0 ? e.max.z : e.min.z, s.distanceToPoint(ga) < 0)
        return !1;
    }
    return !0;
  }
  containsPoint(e) {
    const t = this.planes;
    for (let i = 0; i < 6; i++)
      if (t[i].distanceToPoint(e) < 0)
        return !1;
    return !0;
  }
  clone() {
    return new this.constructor().copy(this);
  }
}
function np() {
  let n = null, e = !1, t = null, i = null;
  function s(r, o) {
    t(r, o), i = n.requestAnimationFrame(s);
  }
  return {
    start: function() {
      e !== !0 && t !== null && (i = n.requestAnimationFrame(s), e = !0);
    },
    stop: function() {
      n.cancelAnimationFrame(i), e = !1;
    },
    setAnimationLoop: function(r) {
      t = r;
    },
    setContext: function(r) {
      n = r;
    }
  };
}
function NS(n, e) {
  const t = e.isWebGL2, i = /* @__PURE__ */ new WeakMap();
  function s(c, u) {
    const f = c.array, h = c.usage, m = n.createBuffer();
    n.bindBuffer(u, m), n.bufferData(u, f, h), c.onUploadCallback();
    let x;
    if (f instanceof Float32Array)
      x = n.FLOAT;
    else if (f instanceof Uint16Array)
      if (c.isFloat16BufferAttribute)
        if (t)
          x = n.HALF_FLOAT;
        else
          throw new Error("THREE.WebGLAttributes: Usage of Float16BufferAttribute requires WebGL2.");
      else
        x = n.UNSIGNED_SHORT;
    else if (f instanceof Int16Array)
      x = n.SHORT;
    else if (f instanceof Uint32Array)
      x = n.UNSIGNED_INT;
    else if (f instanceof Int32Array)
      x = n.INT;
    else if (f instanceof Int8Array)
      x = n.BYTE;
    else if (f instanceof Uint8Array)
      x = n.UNSIGNED_BYTE;
    else if (f instanceof Uint8ClampedArray)
      x = n.UNSIGNED_BYTE;
    else
      throw new Error("THREE.WebGLAttributes: Unsupported buffer data format: " + f);
    return {
      buffer: m,
      type: x,
      bytesPerElement: f.BYTES_PER_ELEMENT,
      version: c.version
    };
  }
  function r(c, u, f) {
    const h = u.array, m = u.updateRange;
    n.bindBuffer(f, c), m.count === -1 ? n.bufferSubData(f, 0, h) : (t ? n.bufferSubData(
      f,
      m.offset * h.BYTES_PER_ELEMENT,
      h,
      m.offset,
      m.count
    ) : n.bufferSubData(
      f,
      m.offset * h.BYTES_PER_ELEMENT,
      h.subarray(m.offset, m.offset + m.count)
    ), m.count = -1), u.onUploadCallback();
  }
  function o(c) {
    return c.isInterleavedBufferAttribute && (c = c.data), i.get(c);
  }
  function a(c) {
    c.isInterleavedBufferAttribute && (c = c.data);
    const u = i.get(c);
    u && (n.deleteBuffer(u.buffer), i.delete(c));
  }
  function l(c, u) {
    if (c.isGLBufferAttribute) {
      const h = i.get(c);
      (!h || h.version < c.version) && i.set(c, {
        buffer: c.buffer,
        type: c.type,
        bytesPerElement: c.elementSize,
        version: c.version
      });
      return;
    }
    c.isInterleavedBufferAttribute && (c = c.data);
    const f = i.get(c);
    f === void 0 ? i.set(c, s(c, u)) : f.version < c.version && (r(f.buffer, c, u), f.version = c.version);
  }
  return {
    get: o,
    remove: a,
    update: l
  };
}
class yc extends Mi {
  constructor(e = 1, t = 1, i = 1, s = 1) {
    super(), this.type = "PlaneGeometry", this.parameters = {
      width: e,
      height: t,
      widthSegments: i,
      heightSegments: s
    };
    const r = e / 2, o = t / 2, a = Math.floor(i), l = Math.floor(s), c = a + 1, u = l + 1, f = e / a, h = t / l, m = [], x = [], _ = [], d = [];
    for (let p = 0; p < u; p++) {
      const y = p * h - o;
      for (let g = 0; g < c; g++) {
        const T = g * f - r;
        x.push(T, -y, 0), _.push(0, 0, 1), d.push(g / a), d.push(1 - p / l);
      }
    }
    for (let p = 0; p < l; p++)
      for (let y = 0; y < a; y++) {
        const g = y + c * p, T = y + c * (p + 1), P = y + 1 + c * (p + 1), D = y + 1 + c * p;
        m.push(g, T, D), m.push(T, P, D);
      }
    this.setIndex(m), this.setAttribute("position", new di(x, 3)), this.setAttribute("normal", new di(_, 3)), this.setAttribute("uv", new di(d, 2));
  }
  copy(e) {
    return super.copy(e), this.parameters = Object.assign({}, e.parameters), this;
  }
  static fromJSON(e) {
    return new yc(e.width, e.height, e.widthSegments, e.heightSegments);
  }
}
var FS = `#ifdef USE_ALPHAHASH
	if ( diffuseColor.a < getAlphaHashThreshold( vPosition ) ) discard;
#endif`, kS = `#ifdef USE_ALPHAHASH
	const float ALPHA_HASH_SCALE = 0.05;
	float hash2D( vec2 value ) {
		return fract( 1.0e4 * sin( 17.0 * value.x + 0.1 * value.y ) * ( 0.1 + abs( sin( 13.0 * value.y + value.x ) ) ) );
	}
	float hash3D( vec3 value ) {
		return hash2D( vec2( hash2D( value.xy ), value.z ) );
	}
	float getAlphaHashThreshold( vec3 position ) {
		float maxDeriv = max(
			length( dFdx( position.xyz ) ),
			length( dFdy( position.xyz ) )
		);
		float pixScale = 1.0 / ( ALPHA_HASH_SCALE * maxDeriv );
		vec2 pixScales = vec2(
			exp2( floor( log2( pixScale ) ) ),
			exp2( ceil( log2( pixScale ) ) )
		);
		vec2 alpha = vec2(
			hash3D( floor( pixScales.x * position.xyz ) ),
			hash3D( floor( pixScales.y * position.xyz ) )
		);
		float lerpFactor = fract( log2( pixScale ) );
		float x = ( 1.0 - lerpFactor ) * alpha.x + lerpFactor * alpha.y;
		float a = min( lerpFactor, 1.0 - lerpFactor );
		vec3 cases = vec3(
			x * x / ( 2.0 * a * ( 1.0 - a ) ),
			( x - 0.5 * a ) / ( 1.0 - a ),
			1.0 - ( ( 1.0 - x ) * ( 1.0 - x ) / ( 2.0 * a * ( 1.0 - a ) ) )
		);
		float threshold = ( x < ( 1.0 - a ) )
			? ( ( x < a ) ? cases.x : cases.y )
			: cases.z;
		return clamp( threshold , 1.0e-6, 1.0 );
	}
#endif`, BS = `#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, vAlphaMapUv ).g;
#endif`, zS = `#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`, HS = `#ifdef USE_ALPHATEST
	if ( diffuseColor.a < alphaTest ) discard;
#endif`, GS = `#ifdef USE_ALPHATEST
	uniform float alphaTest;
#endif`, VS = `#ifdef USE_AOMAP
	float ambientOcclusion = ( texture2D( aoMap, vAoMapUv ).r - 1.0 ) * aoMapIntensity + 1.0;
	reflectedLight.indirectDiffuse *= ambientOcclusion;
	#if defined( USE_ENVMAP ) && defined( STANDARD )
		float dotNV = saturate( dot( geometry.normal, geometry.viewDir ) );
		reflectedLight.indirectSpecular *= computeSpecularOcclusion( dotNV, ambientOcclusion, material.roughness );
	#endif
#endif`, WS = `#ifdef USE_AOMAP
	uniform sampler2D aoMap;
	uniform float aoMapIntensity;
#endif`, jS = `vec3 transformed = vec3( position );
#ifdef USE_ALPHAHASH
	vPosition = vec3( position );
#endif`, XS = `vec3 objectNormal = vec3( normal );
#ifdef USE_TANGENT
	vec3 objectTangent = vec3( tangent.xyz );
#endif`, $S = `float G_BlinnPhong_Implicit( ) {
	return 0.25;
}
float D_BlinnPhong( const in float shininess, const in float dotNH ) {
	return RECIPROCAL_PI * ( shininess * 0.5 + 1.0 ) * pow( dotNH, shininess );
}
vec3 BRDF_BlinnPhong( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in vec3 specularColor, const in float shininess ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( specularColor, 1.0, dotVH );
	float G = G_BlinnPhong_Implicit( );
	float D = D_BlinnPhong( shininess, dotNH );
	return F * ( G * D );
} // validated`, qS = `#ifdef USE_IRIDESCENCE
	const mat3 XYZ_TO_REC709 = mat3(
		 3.2404542, -0.9692660,  0.0556434,
		-1.5371385,  1.8760108, -0.2040259,
		-0.4985314,  0.0415560,  1.0572252
	);
	vec3 Fresnel0ToIor( vec3 fresnel0 ) {
		vec3 sqrtF0 = sqrt( fresnel0 );
		return ( vec3( 1.0 ) + sqrtF0 ) / ( vec3( 1.0 ) - sqrtF0 );
	}
	vec3 IorToFresnel0( vec3 transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - vec3( incidentIor ) ) / ( transmittedIor + vec3( incidentIor ) ) );
	}
	float IorToFresnel0( float transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - incidentIor ) / ( transmittedIor + incidentIor ));
	}
	vec3 evalSensitivity( float OPD, vec3 shift ) {
		float phase = 2.0 * PI * OPD * 1.0e-9;
		vec3 val = vec3( 5.4856e-13, 4.4201e-13, 5.2481e-13 );
		vec3 pos = vec3( 1.6810e+06, 1.7953e+06, 2.2084e+06 );
		vec3 var = vec3( 4.3278e+09, 9.3046e+09, 6.6121e+09 );
		vec3 xyz = val * sqrt( 2.0 * PI * var ) * cos( pos * phase + shift ) * exp( - pow2( phase ) * var );
		xyz.x += 9.7470e-14 * sqrt( 2.0 * PI * 4.5282e+09 ) * cos( 2.2399e+06 * phase + shift[ 0 ] ) * exp( - 4.5282e+09 * pow2( phase ) );
		xyz /= 1.0685e-7;
		vec3 rgb = XYZ_TO_REC709 * xyz;
		return rgb;
	}
	vec3 evalIridescence( float outsideIOR, float eta2, float cosTheta1, float thinFilmThickness, vec3 baseF0 ) {
		vec3 I;
		float iridescenceIOR = mix( outsideIOR, eta2, smoothstep( 0.0, 0.03, thinFilmThickness ) );
		float sinTheta2Sq = pow2( outsideIOR / iridescenceIOR ) * ( 1.0 - pow2( cosTheta1 ) );
		float cosTheta2Sq = 1.0 - sinTheta2Sq;
		if ( cosTheta2Sq < 0.0 ) {
			return vec3( 1.0 );
		}
		float cosTheta2 = sqrt( cosTheta2Sq );
		float R0 = IorToFresnel0( iridescenceIOR, outsideIOR );
		float R12 = F_Schlick( R0, 1.0, cosTheta1 );
		float T121 = 1.0 - R12;
		float phi12 = 0.0;
		if ( iridescenceIOR < outsideIOR ) phi12 = PI;
		float phi21 = PI - phi12;
		vec3 baseIOR = Fresnel0ToIor( clamp( baseF0, 0.0, 0.9999 ) );		vec3 R1 = IorToFresnel0( baseIOR, iridescenceIOR );
		vec3 R23 = F_Schlick( R1, 1.0, cosTheta2 );
		vec3 phi23 = vec3( 0.0 );
		if ( baseIOR[ 0 ] < iridescenceIOR ) phi23[ 0 ] = PI;
		if ( baseIOR[ 1 ] < iridescenceIOR ) phi23[ 1 ] = PI;
		if ( baseIOR[ 2 ] < iridescenceIOR ) phi23[ 2 ] = PI;
		float OPD = 2.0 * iridescenceIOR * thinFilmThickness * cosTheta2;
		vec3 phi = vec3( phi21 ) + phi23;
		vec3 R123 = clamp( R12 * R23, 1e-5, 0.9999 );
		vec3 r123 = sqrt( R123 );
		vec3 Rs = pow2( T121 ) * R23 / ( vec3( 1.0 ) - R123 );
		vec3 C0 = R12 + Rs;
		I = C0;
		vec3 Cm = Rs - T121;
		for ( int m = 1; m <= 2; ++ m ) {
			Cm *= r123;
			vec3 Sm = 2.0 * evalSensitivity( float( m ) * OPD, float( m ) * phi );
			I += Cm * Sm;
		}
		return max( I, vec3( 0.0 ) );
	}
#endif`, YS = `#ifdef USE_BUMPMAP
	uniform sampler2D bumpMap;
	uniform float bumpScale;
	vec2 dHdxy_fwd() {
		vec2 dSTdx = dFdx( vBumpMapUv );
		vec2 dSTdy = dFdy( vBumpMapUv );
		float Hll = bumpScale * texture2D( bumpMap, vBumpMapUv ).x;
		float dBx = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdx ).x - Hll;
		float dBy = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdy ).x - Hll;
		return vec2( dBx, dBy );
	}
	vec3 perturbNormalArb( vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float faceDirection ) {
		vec3 vSigmaX = dFdx( surf_pos.xyz );
		vec3 vSigmaY = dFdy( surf_pos.xyz );
		vec3 vN = surf_norm;
		vec3 R1 = cross( vSigmaY, vN );
		vec3 R2 = cross( vN, vSigmaX );
		float fDet = dot( vSigmaX, R1 ) * faceDirection;
		vec3 vGrad = sign( fDet ) * ( dHdxy.x * R1 + dHdxy.y * R2 );
		return normalize( abs( fDet ) * surf_norm - vGrad );
	}
#endif`, KS = `#if NUM_CLIPPING_PLANES > 0
	vec4 plane;
	#pragma unroll_loop_start
	for ( int i = 0; i < UNION_CLIPPING_PLANES; i ++ ) {
		plane = clippingPlanes[ i ];
		if ( dot( vClipPosition, plane.xyz ) > plane.w ) discard;
	}
	#pragma unroll_loop_end
	#if UNION_CLIPPING_PLANES < NUM_CLIPPING_PLANES
		bool clipped = true;
		#pragma unroll_loop_start
		for ( int i = UNION_CLIPPING_PLANES; i < NUM_CLIPPING_PLANES; i ++ ) {
			plane = clippingPlanes[ i ];
			clipped = ( dot( vClipPosition, plane.xyz ) > plane.w ) && clipped;
		}
		#pragma unroll_loop_end
		if ( clipped ) discard;
	#endif
#endif`, ZS = `#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
	uniform vec4 clippingPlanes[ NUM_CLIPPING_PLANES ];
#endif`, JS = `#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
#endif`, QS = `#if NUM_CLIPPING_PLANES > 0
	vClipPosition = - mvPosition.xyz;
#endif`, eE = `#if defined( USE_COLOR_ALPHA )
	diffuseColor *= vColor;
#elif defined( USE_COLOR )
	diffuseColor.rgb *= vColor;
#endif`, tE = `#if defined( USE_COLOR_ALPHA )
	varying vec4 vColor;
#elif defined( USE_COLOR )
	varying vec3 vColor;
#endif`, nE = `#if defined( USE_COLOR_ALPHA )
	varying vec4 vColor;
#elif defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR )
	varying vec3 vColor;
#endif`, iE = `#if defined( USE_COLOR_ALPHA )
	vColor = vec4( 1.0 );
#elif defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR )
	vColor = vec3( 1.0 );
#endif
#ifdef USE_COLOR
	vColor *= color;
#endif
#ifdef USE_INSTANCING_COLOR
	vColor.xyz *= instanceColor.xyz;
#endif`, sE = `#define PI 3.141592653589793
#define PI2 6.283185307179586
#define PI_HALF 1.5707963267948966
#define RECIPROCAL_PI 0.3183098861837907
#define RECIPROCAL_PI2 0.15915494309189535
#define EPSILON 1e-6
#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
#define whiteComplement( a ) ( 1.0 - saturate( a ) )
float pow2( const in float x ) { return x*x; }
vec3 pow2( const in vec3 x ) { return x*x; }
float pow3( const in float x ) { return x*x*x; }
float pow4( const in float x ) { float x2 = x*x; return x2*x2; }
float max3( const in vec3 v ) { return max( max( v.x, v.y ), v.z ); }
float average( const in vec3 v ) { return dot( v, vec3( 0.3333333 ) ); }
highp float rand( const in vec2 uv ) {
	const highp float a = 12.9898, b = 78.233, c = 43758.5453;
	highp float dt = dot( uv.xy, vec2( a,b ) ), sn = mod( dt, PI );
	return fract( sin( sn ) * c );
}
#ifdef HIGH_PRECISION
	float precisionSafeLength( vec3 v ) { return length( v ); }
#else
	float precisionSafeLength( vec3 v ) {
		float maxComponent = max3( abs( v ) );
		return length( v / maxComponent ) * maxComponent;
	}
#endif
struct IncidentLight {
	vec3 color;
	vec3 direction;
	bool visible;
};
struct ReflectedLight {
	vec3 directDiffuse;
	vec3 directSpecular;
	vec3 indirectDiffuse;
	vec3 indirectSpecular;
};
struct GeometricContext {
	vec3 position;
	vec3 normal;
	vec3 viewDir;
#ifdef USE_CLEARCOAT
	vec3 clearcoatNormal;
#endif
};
#ifdef USE_ALPHAHASH
	varying vec3 vPosition;
#endif
vec3 transformDirection( in vec3 dir, in mat4 matrix ) {
	return normalize( ( matrix * vec4( dir, 0.0 ) ).xyz );
}
vec3 inverseTransformDirection( in vec3 dir, in mat4 matrix ) {
	return normalize( ( vec4( dir, 0.0 ) * matrix ).xyz );
}
mat3 transposeMat3( const in mat3 m ) {
	mat3 tmp;
	tmp[ 0 ] = vec3( m[ 0 ].x, m[ 1 ].x, m[ 2 ].x );
	tmp[ 1 ] = vec3( m[ 0 ].y, m[ 1 ].y, m[ 2 ].y );
	tmp[ 2 ] = vec3( m[ 0 ].z, m[ 1 ].z, m[ 2 ].z );
	return tmp;
}
float luminance( const in vec3 rgb ) {
	const vec3 weights = vec3( 0.2126729, 0.7151522, 0.0721750 );
	return dot( weights, rgb );
}
bool isPerspectiveMatrix( mat4 m ) {
	return m[ 2 ][ 3 ] == - 1.0;
}
vec2 equirectUv( in vec3 dir ) {
	float u = atan( dir.z, dir.x ) * RECIPROCAL_PI2 + 0.5;
	float v = asin( clamp( dir.y, - 1.0, 1.0 ) ) * RECIPROCAL_PI + 0.5;
	return vec2( u, v );
}
vec3 BRDF_Lambert( const in vec3 diffuseColor ) {
	return RECIPROCAL_PI * diffuseColor;
}
vec3 F_Schlick( const in vec3 f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
}
float F_Schlick( const in float f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
} // validated`, rE = `#ifdef ENVMAP_TYPE_CUBE_UV
	#define cubeUV_minMipLevel 4.0
	#define cubeUV_minTileSize 16.0
	float getFace( vec3 direction ) {
		vec3 absDirection = abs( direction );
		float face = - 1.0;
		if ( absDirection.x > absDirection.z ) {
			if ( absDirection.x > absDirection.y )
				face = direction.x > 0.0 ? 0.0 : 3.0;
			else
				face = direction.y > 0.0 ? 1.0 : 4.0;
		} else {
			if ( absDirection.z > absDirection.y )
				face = direction.z > 0.0 ? 2.0 : 5.0;
			else
				face = direction.y > 0.0 ? 1.0 : 4.0;
		}
		return face;
	}
	vec2 getUV( vec3 direction, float face ) {
		vec2 uv;
		if ( face == 0.0 ) {
			uv = vec2( direction.z, direction.y ) / abs( direction.x );
		} else if ( face == 1.0 ) {
			uv = vec2( - direction.x, - direction.z ) / abs( direction.y );
		} else if ( face == 2.0 ) {
			uv = vec2( - direction.x, direction.y ) / abs( direction.z );
		} else if ( face == 3.0 ) {
			uv = vec2( - direction.z, direction.y ) / abs( direction.x );
		} else if ( face == 4.0 ) {
			uv = vec2( - direction.x, direction.z ) / abs( direction.y );
		} else {
			uv = vec2( direction.x, direction.y ) / abs( direction.z );
		}
		return 0.5 * ( uv + 1.0 );
	}
	vec3 bilinearCubeUV( sampler2D envMap, vec3 direction, float mipInt ) {
		float face = getFace( direction );
		float filterInt = max( cubeUV_minMipLevel - mipInt, 0.0 );
		mipInt = max( mipInt, cubeUV_minMipLevel );
		float faceSize = exp2( mipInt );
		highp vec2 uv = getUV( direction, face ) * ( faceSize - 2.0 ) + 1.0;
		if ( face > 2.0 ) {
			uv.y += faceSize;
			face -= 3.0;
		}
		uv.x += face * faceSize;
		uv.x += filterInt * 3.0 * cubeUV_minTileSize;
		uv.y += 4.0 * ( exp2( CUBEUV_MAX_MIP ) - faceSize );
		uv.x *= CUBEUV_TEXEL_WIDTH;
		uv.y *= CUBEUV_TEXEL_HEIGHT;
		#ifdef texture2DGradEXT
			return texture2DGradEXT( envMap, uv, vec2( 0.0 ), vec2( 0.0 ) ).rgb;
		#else
			return texture2D( envMap, uv ).rgb;
		#endif
	}
	#define cubeUV_r0 1.0
	#define cubeUV_v0 0.339
	#define cubeUV_m0 - 2.0
	#define cubeUV_r1 0.8
	#define cubeUV_v1 0.276
	#define cubeUV_m1 - 1.0
	#define cubeUV_r4 0.4
	#define cubeUV_v4 0.046
	#define cubeUV_m4 2.0
	#define cubeUV_r5 0.305
	#define cubeUV_v5 0.016
	#define cubeUV_m5 3.0
	#define cubeUV_r6 0.21
	#define cubeUV_v6 0.0038
	#define cubeUV_m6 4.0
	float roughnessToMip( float roughness ) {
		float mip = 0.0;
		if ( roughness >= cubeUV_r1 ) {
			mip = ( cubeUV_r0 - roughness ) * ( cubeUV_m1 - cubeUV_m0 ) / ( cubeUV_r0 - cubeUV_r1 ) + cubeUV_m0;
		} else if ( roughness >= cubeUV_r4 ) {
			mip = ( cubeUV_r1 - roughness ) * ( cubeUV_m4 - cubeUV_m1 ) / ( cubeUV_r1 - cubeUV_r4 ) + cubeUV_m1;
		} else if ( roughness >= cubeUV_r5 ) {
			mip = ( cubeUV_r4 - roughness ) * ( cubeUV_m5 - cubeUV_m4 ) / ( cubeUV_r4 - cubeUV_r5 ) + cubeUV_m4;
		} else if ( roughness >= cubeUV_r6 ) {
			mip = ( cubeUV_r5 - roughness ) * ( cubeUV_m6 - cubeUV_m5 ) / ( cubeUV_r5 - cubeUV_r6 ) + cubeUV_m5;
		} else {
			mip = - 2.0 * log2( 1.16 * roughness );		}
		return mip;
	}
	vec4 textureCubeUV( sampler2D envMap, vec3 sampleDir, float roughness ) {
		float mip = clamp( roughnessToMip( roughness ), cubeUV_m0, CUBEUV_MAX_MIP );
		float mipF = fract( mip );
		float mipInt = floor( mip );
		vec3 color0 = bilinearCubeUV( envMap, sampleDir, mipInt );
		if ( mipF == 0.0 ) {
			return vec4( color0, 1.0 );
		} else {
			vec3 color1 = bilinearCubeUV( envMap, sampleDir, mipInt + 1.0 );
			return vec4( mix( color0, color1, mipF ), 1.0 );
		}
	}
#endif`, aE = `vec3 transformedNormal = objectNormal;
#ifdef USE_INSTANCING
	mat3 m = mat3( instanceMatrix );
	transformedNormal /= vec3( dot( m[ 0 ], m[ 0 ] ), dot( m[ 1 ], m[ 1 ] ), dot( m[ 2 ], m[ 2 ] ) );
	transformedNormal = m * transformedNormal;
#endif
transformedNormal = normalMatrix * transformedNormal;
#ifdef FLIP_SIDED
	transformedNormal = - transformedNormal;
#endif
#ifdef USE_TANGENT
	vec3 transformedTangent = ( modelViewMatrix * vec4( objectTangent, 0.0 ) ).xyz;
	#ifdef FLIP_SIDED
		transformedTangent = - transformedTangent;
	#endif
#endif`, oE = `#ifdef USE_DISPLACEMENTMAP
	uniform sampler2D displacementMap;
	uniform float displacementScale;
	uniform float displacementBias;
#endif`, lE = `#ifdef USE_DISPLACEMENTMAP
	transformed += normalize( objectNormal ) * ( texture2D( displacementMap, vDisplacementMapUv ).x * displacementScale + displacementBias );
#endif`, cE = `#ifdef USE_EMISSIVEMAP
	vec4 emissiveColor = texture2D( emissiveMap, vEmissiveMapUv );
	totalEmissiveRadiance *= emissiveColor.rgb;
#endif`, uE = `#ifdef USE_EMISSIVEMAP
	uniform sampler2D emissiveMap;
#endif`, fE = "gl_FragColor = linearToOutputTexel( gl_FragColor );", hE = `vec4 LinearToLinear( in vec4 value ) {
	return value;
}
vec4 LinearTosRGB( in vec4 value ) {
	return vec4( mix( pow( value.rgb, vec3( 0.41666 ) ) * 1.055 - vec3( 0.055 ), value.rgb * 12.92, vec3( lessThanEqual( value.rgb, vec3( 0.0031308 ) ) ) ), value.a );
}`, dE = `#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vec3 cameraToFrag;
		if ( isOrthographic ) {
			cameraToFrag = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToFrag = normalize( vWorldPosition - cameraPosition );
		}
		vec3 worldNormal = inverseTransformDirection( normal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vec3 reflectVec = reflect( cameraToFrag, worldNormal );
		#else
			vec3 reflectVec = refract( cameraToFrag, worldNormal, refractionRatio );
		#endif
	#else
		vec3 reflectVec = vReflect;
	#endif
	#ifdef ENVMAP_TYPE_CUBE
		vec4 envColor = textureCube( envMap, vec3( flipEnvMap * reflectVec.x, reflectVec.yz ) );
	#else
		vec4 envColor = vec4( 0.0 );
	#endif
	#ifdef ENVMAP_BLENDING_MULTIPLY
		outgoingLight = mix( outgoingLight, outgoingLight * envColor.xyz, specularStrength * reflectivity );
	#elif defined( ENVMAP_BLENDING_MIX )
		outgoingLight = mix( outgoingLight, envColor.xyz, specularStrength * reflectivity );
	#elif defined( ENVMAP_BLENDING_ADD )
		outgoingLight += envColor.xyz * specularStrength * reflectivity;
	#endif
#endif`, pE = `#ifdef USE_ENVMAP
	uniform float envMapIntensity;
	uniform float flipEnvMap;
	#ifdef ENVMAP_TYPE_CUBE
		uniform samplerCube envMap;
	#else
		uniform sampler2D envMap;
	#endif
	
#endif`, mE = `#ifdef USE_ENVMAP
	uniform float reflectivity;
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		varying vec3 vWorldPosition;
		uniform float refractionRatio;
	#else
		varying vec3 vReflect;
	#endif
#endif`, gE = `#ifdef USE_ENVMAP
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		
		varying vec3 vWorldPosition;
	#else
		varying vec3 vReflect;
		uniform float refractionRatio;
	#endif
#endif`, _E = `#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vWorldPosition = worldPosition.xyz;
	#else
		vec3 cameraToVertex;
		if ( isOrthographic ) {
			cameraToVertex = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToVertex = normalize( worldPosition.xyz - cameraPosition );
		}
		vec3 worldNormal = inverseTransformDirection( transformedNormal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vReflect = reflect( cameraToVertex, worldNormal );
		#else
			vReflect = refract( cameraToVertex, worldNormal, refractionRatio );
		#endif
	#endif
#endif`, vE = `#ifdef USE_FOG
	vFogDepth = - mvPosition.z;
#endif`, xE = `#ifdef USE_FOG
	varying float vFogDepth;
#endif`, yE = `#ifdef USE_FOG
	#ifdef FOG_EXP2
		float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
	#else
		float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
	#endif
	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif`, ME = `#ifdef USE_FOG
	uniform vec3 fogColor;
	varying float vFogDepth;
	#ifdef FOG_EXP2
		uniform float fogDensity;
	#else
		uniform float fogNear;
		uniform float fogFar;
	#endif
#endif`, bE = `#ifdef USE_GRADIENTMAP
	uniform sampler2D gradientMap;
#endif
vec3 getGradientIrradiance( vec3 normal, vec3 lightDirection ) {
	float dotNL = dot( normal, lightDirection );
	vec2 coord = vec2( dotNL * 0.5 + 0.5, 0.0 );
	#ifdef USE_GRADIENTMAP
		return vec3( texture2D( gradientMap, coord ).r );
	#else
		vec2 fw = fwidth( coord ) * 0.5;
		return mix( vec3( 0.7 ), vec3( 1.0 ), smoothstep( 0.7 - fw.x, 0.7 + fw.x, coord.x ) );
	#endif
}`, SE = `#ifdef USE_LIGHTMAP
	vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
	vec3 lightMapIrradiance = lightMapTexel.rgb * lightMapIntensity;
	reflectedLight.indirectDiffuse += lightMapIrradiance;
#endif`, EE = `#ifdef USE_LIGHTMAP
	uniform sampler2D lightMap;
	uniform float lightMapIntensity;
#endif`, TE = `LambertMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularStrength = specularStrength;`, AE = `varying vec3 vViewPosition;
struct LambertMaterial {
	vec3 diffuseColor;
	float specularStrength;
};
void RE_Direct_Lambert( const in IncidentLight directLight, const in GeometricContext geometry, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometry.normal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Lambert( const in vec3 irradiance, const in GeometricContext geometry, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Lambert
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Lambert`, wE = `uniform bool receiveShadow;
uniform vec3 ambientLightColor;
uniform vec3 lightProbe[ 9 ];
vec3 shGetIrradianceAt( in vec3 normal, in vec3 shCoefficients[ 9 ] ) {
	float x = normal.x, y = normal.y, z = normal.z;
	vec3 result = shCoefficients[ 0 ] * 0.886227;
	result += shCoefficients[ 1 ] * 2.0 * 0.511664 * y;
	result += shCoefficients[ 2 ] * 2.0 * 0.511664 * z;
	result += shCoefficients[ 3 ] * 2.0 * 0.511664 * x;
	result += shCoefficients[ 4 ] * 2.0 * 0.429043 * x * y;
	result += shCoefficients[ 5 ] * 2.0 * 0.429043 * y * z;
	result += shCoefficients[ 6 ] * ( 0.743125 * z * z - 0.247708 );
	result += shCoefficients[ 7 ] * 2.0 * 0.429043 * x * z;
	result += shCoefficients[ 8 ] * 0.429043 * ( x * x - y * y );
	return result;
}
vec3 getLightProbeIrradiance( const in vec3 lightProbe[ 9 ], const in vec3 normal ) {
	vec3 worldNormal = inverseTransformDirection( normal, viewMatrix );
	vec3 irradiance = shGetIrradianceAt( worldNormal, lightProbe );
	return irradiance;
}
vec3 getAmbientLightIrradiance( const in vec3 ambientLightColor ) {
	vec3 irradiance = ambientLightColor;
	return irradiance;
}
float getDistanceAttenuation( const in float lightDistance, const in float cutoffDistance, const in float decayExponent ) {
	#if defined ( LEGACY_LIGHTS )
		if ( cutoffDistance > 0.0 && decayExponent > 0.0 ) {
			return pow( saturate( - lightDistance / cutoffDistance + 1.0 ), decayExponent );
		}
		return 1.0;
	#else
		float distanceFalloff = 1.0 / max( pow( lightDistance, decayExponent ), 0.01 );
		if ( cutoffDistance > 0.0 ) {
			distanceFalloff *= pow2( saturate( 1.0 - pow4( lightDistance / cutoffDistance ) ) );
		}
		return distanceFalloff;
	#endif
}
float getSpotAttenuation( const in float coneCosine, const in float penumbraCosine, const in float angleCosine ) {
	return smoothstep( coneCosine, penumbraCosine, angleCosine );
}
#if NUM_DIR_LIGHTS > 0
	struct DirectionalLight {
		vec3 direction;
		vec3 color;
	};
	uniform DirectionalLight directionalLights[ NUM_DIR_LIGHTS ];
	void getDirectionalLightInfo( const in DirectionalLight directionalLight, const in GeometricContext geometry, out IncidentLight light ) {
		light.color = directionalLight.color;
		light.direction = directionalLight.direction;
		light.visible = true;
	}
#endif
#if NUM_POINT_LIGHTS > 0
	struct PointLight {
		vec3 position;
		vec3 color;
		float distance;
		float decay;
	};
	uniform PointLight pointLights[ NUM_POINT_LIGHTS ];
	void getPointLightInfo( const in PointLight pointLight, const in GeometricContext geometry, out IncidentLight light ) {
		vec3 lVector = pointLight.position - geometry.position;
		light.direction = normalize( lVector );
		float lightDistance = length( lVector );
		light.color = pointLight.color;
		light.color *= getDistanceAttenuation( lightDistance, pointLight.distance, pointLight.decay );
		light.visible = ( light.color != vec3( 0.0 ) );
	}
#endif
#if NUM_SPOT_LIGHTS > 0
	struct SpotLight {
		vec3 position;
		vec3 direction;
		vec3 color;
		float distance;
		float decay;
		float coneCos;
		float penumbraCos;
	};
	uniform SpotLight spotLights[ NUM_SPOT_LIGHTS ];
	void getSpotLightInfo( const in SpotLight spotLight, const in GeometricContext geometry, out IncidentLight light ) {
		vec3 lVector = spotLight.position - geometry.position;
		light.direction = normalize( lVector );
		float angleCos = dot( light.direction, spotLight.direction );
		float spotAttenuation = getSpotAttenuation( spotLight.coneCos, spotLight.penumbraCos, angleCos );
		if ( spotAttenuation > 0.0 ) {
			float lightDistance = length( lVector );
			light.color = spotLight.color * spotAttenuation;
			light.color *= getDistanceAttenuation( lightDistance, spotLight.distance, spotLight.decay );
			light.visible = ( light.color != vec3( 0.0 ) );
		} else {
			light.color = vec3( 0.0 );
			light.visible = false;
		}
	}
#endif
#if NUM_RECT_AREA_LIGHTS > 0
	struct RectAreaLight {
		vec3 color;
		vec3 position;
		vec3 halfWidth;
		vec3 halfHeight;
	};
	uniform sampler2D ltc_1;	uniform sampler2D ltc_2;
	uniform RectAreaLight rectAreaLights[ NUM_RECT_AREA_LIGHTS ];
#endif
#if NUM_HEMI_LIGHTS > 0
	struct HemisphereLight {
		vec3 direction;
		vec3 skyColor;
		vec3 groundColor;
	};
	uniform HemisphereLight hemisphereLights[ NUM_HEMI_LIGHTS ];
	vec3 getHemisphereLightIrradiance( const in HemisphereLight hemiLight, const in vec3 normal ) {
		float dotNL = dot( normal, hemiLight.direction );
		float hemiDiffuseWeight = 0.5 * dotNL + 0.5;
		vec3 irradiance = mix( hemiLight.groundColor, hemiLight.skyColor, hemiDiffuseWeight );
		return irradiance;
	}
#endif`, RE = `#ifdef USE_ENVMAP
	vec3 getIBLIrradiance( const in vec3 normal ) {
		#ifdef ENVMAP_TYPE_CUBE_UV
			vec3 worldNormal = inverseTransformDirection( normal, viewMatrix );
			vec4 envMapColor = textureCubeUV( envMap, worldNormal, 1.0 );
			return PI * envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	vec3 getIBLRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness ) {
		#ifdef ENVMAP_TYPE_CUBE_UV
			vec3 reflectVec = reflect( - viewDir, normal );
			reflectVec = normalize( mix( reflectVec, normal, roughness * roughness) );
			reflectVec = inverseTransformDirection( reflectVec, viewMatrix );
			vec4 envMapColor = textureCubeUV( envMap, reflectVec, roughness );
			return envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	#ifdef USE_ANISOTROPY
		vec3 getIBLAnisotropyRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness, const in vec3 bitangent, const in float anisotropy ) {
			#ifdef ENVMAP_TYPE_CUBE_UV
				vec3 bentNormal = cross( bitangent, viewDir );
				bentNormal = normalize( cross( bentNormal, bitangent ) );
				bentNormal = normalize( mix( bentNormal, normal, pow2( pow2( 1.0 - anisotropy * ( 1.0 - roughness ) ) ) ) );
				return getIBLRadiance( viewDir, bentNormal, roughness );
			#else
				return vec3( 0.0 );
			#endif
		}
	#endif
#endif`, CE = `ToonMaterial material;
material.diffuseColor = diffuseColor.rgb;`, PE = `varying vec3 vViewPosition;
struct ToonMaterial {
	vec3 diffuseColor;
};
void RE_Direct_Toon( const in IncidentLight directLight, const in GeometricContext geometry, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	vec3 irradiance = getGradientIrradiance( geometry.normal, directLight.direction ) * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Toon( const in vec3 irradiance, const in GeometricContext geometry, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Toon
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Toon`, LE = `BlinnPhongMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularColor = specular;
material.specularShininess = shininess;
material.specularStrength = specularStrength;`, DE = `varying vec3 vViewPosition;
struct BlinnPhongMaterial {
	vec3 diffuseColor;
	vec3 specularColor;
	float specularShininess;
	float specularStrength;
};
void RE_Direct_BlinnPhong( const in IncidentLight directLight, const in GeometricContext geometry, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometry.normal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
	reflectedLight.directSpecular += irradiance * BRDF_BlinnPhong( directLight.direction, geometry.viewDir, geometry.normal, material.specularColor, material.specularShininess ) * material.specularStrength;
}
void RE_IndirectDiffuse_BlinnPhong( const in vec3 irradiance, const in GeometricContext geometry, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_BlinnPhong
#define RE_IndirectDiffuse		RE_IndirectDiffuse_BlinnPhong`, IE = `PhysicalMaterial material;
material.diffuseColor = diffuseColor.rgb * ( 1.0 - metalnessFactor );
vec3 dxy = max( abs( dFdx( geometryNormal ) ), abs( dFdy( geometryNormal ) ) );
float geometryRoughness = max( max( dxy.x, dxy.y ), dxy.z );
material.roughness = max( roughnessFactor, 0.0525 );material.roughness += geometryRoughness;
material.roughness = min( material.roughness, 1.0 );
#ifdef IOR
	material.ior = ior;
	#ifdef USE_SPECULAR
		float specularIntensityFactor = specularIntensity;
		vec3 specularColorFactor = specularColor;
		#ifdef USE_SPECULAR_COLORMAP
			specularColorFactor *= texture2D( specularColorMap, vSpecularColorMapUv ).rgb;
		#endif
		#ifdef USE_SPECULAR_INTENSITYMAP
			specularIntensityFactor *= texture2D( specularIntensityMap, vSpecularIntensityMapUv ).a;
		#endif
		material.specularF90 = mix( specularIntensityFactor, 1.0, metalnessFactor );
	#else
		float specularIntensityFactor = 1.0;
		vec3 specularColorFactor = vec3( 1.0 );
		material.specularF90 = 1.0;
	#endif
	material.specularColor = mix( min( pow2( ( material.ior - 1.0 ) / ( material.ior + 1.0 ) ) * specularColorFactor, vec3( 1.0 ) ) * specularIntensityFactor, diffuseColor.rgb, metalnessFactor );
#else
	material.specularColor = mix( vec3( 0.04 ), diffuseColor.rgb, metalnessFactor );
	material.specularF90 = 1.0;
#endif
#ifdef USE_CLEARCOAT
	material.clearcoat = clearcoat;
	material.clearcoatRoughness = clearcoatRoughness;
	material.clearcoatF0 = vec3( 0.04 );
	material.clearcoatF90 = 1.0;
	#ifdef USE_CLEARCOATMAP
		material.clearcoat *= texture2D( clearcoatMap, vClearcoatMapUv ).x;
	#endif
	#ifdef USE_CLEARCOAT_ROUGHNESSMAP
		material.clearcoatRoughness *= texture2D( clearcoatRoughnessMap, vClearcoatRoughnessMapUv ).y;
	#endif
	material.clearcoat = saturate( material.clearcoat );	material.clearcoatRoughness = max( material.clearcoatRoughness, 0.0525 );
	material.clearcoatRoughness += geometryRoughness;
	material.clearcoatRoughness = min( material.clearcoatRoughness, 1.0 );
#endif
#ifdef USE_IRIDESCENCE
	material.iridescence = iridescence;
	material.iridescenceIOR = iridescenceIOR;
	#ifdef USE_IRIDESCENCEMAP
		material.iridescence *= texture2D( iridescenceMap, vIridescenceMapUv ).r;
	#endif
	#ifdef USE_IRIDESCENCE_THICKNESSMAP
		material.iridescenceThickness = (iridescenceThicknessMaximum - iridescenceThicknessMinimum) * texture2D( iridescenceThicknessMap, vIridescenceThicknessMapUv ).g + iridescenceThicknessMinimum;
	#else
		material.iridescenceThickness = iridescenceThicknessMaximum;
	#endif
#endif
#ifdef USE_SHEEN
	material.sheenColor = sheenColor;
	#ifdef USE_SHEEN_COLORMAP
		material.sheenColor *= texture2D( sheenColorMap, vSheenColorMapUv ).rgb;
	#endif
	material.sheenRoughness = clamp( sheenRoughness, 0.07, 1.0 );
	#ifdef USE_SHEEN_ROUGHNESSMAP
		material.sheenRoughness *= texture2D( sheenRoughnessMap, vSheenRoughnessMapUv ).a;
	#endif
#endif
#ifdef USE_ANISOTROPY
	#ifdef USE_ANISOTROPYMAP
		mat2 anisotropyMat = mat2( anisotropyVector.x, anisotropyVector.y, - anisotropyVector.y, anisotropyVector.x );
		vec3 anisotropyPolar = texture2D( anisotropyMap, vAnisotropyMapUv ).rgb;
		vec2 anisotropyV = anisotropyMat * normalize( 2.0 * anisotropyPolar.rg - vec2( 1.0 ) ) * anisotropyPolar.b;
	#else
		vec2 anisotropyV = anisotropyVector;
	#endif
	material.anisotropy = length( anisotropyV );
	anisotropyV /= material.anisotropy;
	material.anisotropy = saturate( material.anisotropy );
	material.alphaT = mix( pow2( material.roughness ), 1.0, pow2( material.anisotropy ) );
	material.anisotropyT = tbn[ 0 ] * anisotropyV.x - tbn[ 1 ] * anisotropyV.y;
	material.anisotropyB = tbn[ 1 ] * anisotropyV.x + tbn[ 0 ] * anisotropyV.y;
#endif`, UE = `struct PhysicalMaterial {
	vec3 diffuseColor;
	float roughness;
	vec3 specularColor;
	float specularF90;
	#ifdef USE_CLEARCOAT
		float clearcoat;
		float clearcoatRoughness;
		vec3 clearcoatF0;
		float clearcoatF90;
	#endif
	#ifdef USE_IRIDESCENCE
		float iridescence;
		float iridescenceIOR;
		float iridescenceThickness;
		vec3 iridescenceFresnel;
		vec3 iridescenceF0;
	#endif
	#ifdef USE_SHEEN
		vec3 sheenColor;
		float sheenRoughness;
	#endif
	#ifdef IOR
		float ior;
	#endif
	#ifdef USE_TRANSMISSION
		float transmission;
		float transmissionAlpha;
		float thickness;
		float attenuationDistance;
		vec3 attenuationColor;
	#endif
	#ifdef USE_ANISOTROPY
		float anisotropy;
		float alphaT;
		vec3 anisotropyT;
		vec3 anisotropyB;
	#endif
};
vec3 clearcoatSpecular = vec3( 0.0 );
vec3 sheenSpecular = vec3( 0.0 );
vec3 Schlick_to_F0( const in vec3 f, const in float f90, const in float dotVH ) {
    float x = clamp( 1.0 - dotVH, 0.0, 1.0 );
    float x2 = x * x;
    float x5 = clamp( x * x2 * x2, 0.0, 0.9999 );
    return ( f - vec3( f90 ) * x5 ) / ( 1.0 - x5 );
}
float V_GGX_SmithCorrelated( const in float alpha, const in float dotNL, const in float dotNV ) {
	float a2 = pow2( alpha );
	float gv = dotNL * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNV ) );
	float gl = dotNV * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNL ) );
	return 0.5 / max( gv + gl, EPSILON );
}
float D_GGX( const in float alpha, const in float dotNH ) {
	float a2 = pow2( alpha );
	float denom = pow2( dotNH ) * ( a2 - 1.0 ) + 1.0;
	return RECIPROCAL_PI * a2 / pow2( denom );
}
#ifdef USE_ANISOTROPY
	float V_GGX_SmithCorrelated_Anisotropic( const in float alphaT, const in float alphaB, const in float dotTV, const in float dotBV, const in float dotTL, const in float dotBL, const in float dotNV, const in float dotNL ) {
		float gv = dotNL * length( vec3( alphaT * dotTV, alphaB * dotBV, dotNV ) );
		float gl = dotNV * length( vec3( alphaT * dotTL, alphaB * dotBL, dotNL ) );
		float v = 0.5 / ( gv + gl );
		return saturate(v);
	}
	float D_GGX_Anisotropic( const in float alphaT, const in float alphaB, const in float dotNH, const in float dotTH, const in float dotBH ) {
		float a2 = alphaT * alphaB;
		highp vec3 v = vec3( alphaB * dotTH, alphaT * dotBH, a2 * dotNH );
		highp float v2 = dot( v, v );
		float w2 = a2 / v2;
		return RECIPROCAL_PI * a2 * pow2 ( w2 );
	}
#endif
#ifdef USE_CLEARCOAT
	vec3 BRDF_GGX_Clearcoat( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material) {
		vec3 f0 = material.clearcoatF0;
		float f90 = material.clearcoatF90;
		float roughness = material.clearcoatRoughness;
		float alpha = pow2( roughness );
		vec3 halfDir = normalize( lightDir + viewDir );
		float dotNL = saturate( dot( normal, lightDir ) );
		float dotNV = saturate( dot( normal, viewDir ) );
		float dotNH = saturate( dot( normal, halfDir ) );
		float dotVH = saturate( dot( viewDir, halfDir ) );
		vec3 F = F_Schlick( f0, f90, dotVH );
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
		return F * ( V * D );
	}
#endif
vec3 BRDF_GGX( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material ) {
	vec3 f0 = material.specularColor;
	float f90 = material.specularF90;
	float roughness = material.roughness;
	float alpha = pow2( roughness );
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( f0, f90, dotVH );
	#ifdef USE_IRIDESCENCE
		F = mix( F, material.iridescenceFresnel, material.iridescence );
	#endif
	#ifdef USE_ANISOTROPY
		float dotTL = dot( material.anisotropyT, lightDir );
		float dotTV = dot( material.anisotropyT, viewDir );
		float dotTH = dot( material.anisotropyT, halfDir );
		float dotBL = dot( material.anisotropyB, lightDir );
		float dotBV = dot( material.anisotropyB, viewDir );
		float dotBH = dot( material.anisotropyB, halfDir );
		float V = V_GGX_SmithCorrelated_Anisotropic( material.alphaT, alpha, dotTV, dotBV, dotTL, dotBL, dotNV, dotNL );
		float D = D_GGX_Anisotropic( material.alphaT, alpha, dotNH, dotTH, dotBH );
	#else
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
	#endif
	return F * ( V * D );
}
vec2 LTC_Uv( const in vec3 N, const in vec3 V, const in float roughness ) {
	const float LUT_SIZE = 64.0;
	const float LUT_SCALE = ( LUT_SIZE - 1.0 ) / LUT_SIZE;
	const float LUT_BIAS = 0.5 / LUT_SIZE;
	float dotNV = saturate( dot( N, V ) );
	vec2 uv = vec2( roughness, sqrt( 1.0 - dotNV ) );
	uv = uv * LUT_SCALE + LUT_BIAS;
	return uv;
}
float LTC_ClippedSphereFormFactor( const in vec3 f ) {
	float l = length( f );
	return max( ( l * l + f.z ) / ( l + 1.0 ), 0.0 );
}
vec3 LTC_EdgeVectorFormFactor( const in vec3 v1, const in vec3 v2 ) {
	float x = dot( v1, v2 );
	float y = abs( x );
	float a = 0.8543985 + ( 0.4965155 + 0.0145206 * y ) * y;
	float b = 3.4175940 + ( 4.1616724 + y ) * y;
	float v = a / b;
	float theta_sintheta = ( x > 0.0 ) ? v : 0.5 * inversesqrt( max( 1.0 - x * x, 1e-7 ) ) - v;
	return cross( v1, v2 ) * theta_sintheta;
}
vec3 LTC_Evaluate( const in vec3 N, const in vec3 V, const in vec3 P, const in mat3 mInv, const in vec3 rectCoords[ 4 ] ) {
	vec3 v1 = rectCoords[ 1 ] - rectCoords[ 0 ];
	vec3 v2 = rectCoords[ 3 ] - rectCoords[ 0 ];
	vec3 lightNormal = cross( v1, v2 );
	if( dot( lightNormal, P - rectCoords[ 0 ] ) < 0.0 ) return vec3( 0.0 );
	vec3 T1, T2;
	T1 = normalize( V - N * dot( V, N ) );
	T2 = - cross( N, T1 );
	mat3 mat = mInv * transposeMat3( mat3( T1, T2, N ) );
	vec3 coords[ 4 ];
	coords[ 0 ] = mat * ( rectCoords[ 0 ] - P );
	coords[ 1 ] = mat * ( rectCoords[ 1 ] - P );
	coords[ 2 ] = mat * ( rectCoords[ 2 ] - P );
	coords[ 3 ] = mat * ( rectCoords[ 3 ] - P );
	coords[ 0 ] = normalize( coords[ 0 ] );
	coords[ 1 ] = normalize( coords[ 1 ] );
	coords[ 2 ] = normalize( coords[ 2 ] );
	coords[ 3 ] = normalize( coords[ 3 ] );
	vec3 vectorFormFactor = vec3( 0.0 );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 0 ], coords[ 1 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 1 ], coords[ 2 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 2 ], coords[ 3 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 3 ], coords[ 0 ] );
	float result = LTC_ClippedSphereFormFactor( vectorFormFactor );
	return vec3( result );
}
#if defined( USE_SHEEN )
float D_Charlie( float roughness, float dotNH ) {
	float alpha = pow2( roughness );
	float invAlpha = 1.0 / alpha;
	float cos2h = dotNH * dotNH;
	float sin2h = max( 1.0 - cos2h, 0.0078125 );
	return ( 2.0 + invAlpha ) * pow( sin2h, invAlpha * 0.5 ) / ( 2.0 * PI );
}
float V_Neubelt( float dotNV, float dotNL ) {
	return saturate( 1.0 / ( 4.0 * ( dotNL + dotNV - dotNL * dotNV ) ) );
}
vec3 BRDF_Sheen( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, vec3 sheenColor, const in float sheenRoughness ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float D = D_Charlie( sheenRoughness, dotNH );
	float V = V_Neubelt( dotNV, dotNL );
	return sheenColor * ( D * V );
}
#endif
float IBLSheenBRDF( const in vec3 normal, const in vec3 viewDir, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	float r2 = roughness * roughness;
	float a = roughness < 0.25 ? -339.2 * r2 + 161.4 * roughness - 25.9 : -8.48 * r2 + 14.3 * roughness - 9.95;
	float b = roughness < 0.25 ? 44.0 * r2 - 23.7 * roughness + 3.26 : 1.97 * r2 - 3.27 * roughness + 0.72;
	float DG = exp( a * dotNV + b ) + ( roughness < 0.25 ? 0.0 : 0.1 * ( roughness - 0.25 ) );
	return saturate( DG * RECIPROCAL_PI );
}
vec2 DFGApprox( const in vec3 normal, const in vec3 viewDir, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	const vec4 c0 = vec4( - 1, - 0.0275, - 0.572, 0.022 );
	const vec4 c1 = vec4( 1, 0.0425, 1.04, - 0.04 );
	vec4 r = roughness * c0 + c1;
	float a004 = min( r.x * r.x, exp2( - 9.28 * dotNV ) ) * r.x + r.y;
	vec2 fab = vec2( - 1.04, 1.04 ) * a004 + r.zw;
	return fab;
}
vec3 EnvironmentBRDF( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float roughness ) {
	vec2 fab = DFGApprox( normal, viewDir, roughness );
	return specularColor * fab.x + specularF90 * fab.y;
}
#ifdef USE_IRIDESCENCE
void computeMultiscatteringIridescence( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float iridescence, const in vec3 iridescenceF0, const in float roughness, inout vec3 singleScatter, inout vec3 multiScatter ) {
#else
void computeMultiscattering( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float roughness, inout vec3 singleScatter, inout vec3 multiScatter ) {
#endif
	vec2 fab = DFGApprox( normal, viewDir, roughness );
	#ifdef USE_IRIDESCENCE
		vec3 Fr = mix( specularColor, iridescenceF0, iridescence );
	#else
		vec3 Fr = specularColor;
	#endif
	vec3 FssEss = Fr * fab.x + specularF90 * fab.y;
	float Ess = fab.x + fab.y;
	float Ems = 1.0 - Ess;
	vec3 Favg = Fr + ( 1.0 - Fr ) * 0.047619;	vec3 Fms = FssEss * Favg / ( 1.0 - Ems * Favg );
	singleScatter += FssEss;
	multiScatter += Fms * Ems;
}
#if NUM_RECT_AREA_LIGHTS > 0
	void RE_Direct_RectArea_Physical( const in RectAreaLight rectAreaLight, const in GeometricContext geometry, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
		vec3 normal = geometry.normal;
		vec3 viewDir = geometry.viewDir;
		vec3 position = geometry.position;
		vec3 lightPos = rectAreaLight.position;
		vec3 halfWidth = rectAreaLight.halfWidth;
		vec3 halfHeight = rectAreaLight.halfHeight;
		vec3 lightColor = rectAreaLight.color;
		float roughness = material.roughness;
		vec3 rectCoords[ 4 ];
		rectCoords[ 0 ] = lightPos + halfWidth - halfHeight;		rectCoords[ 1 ] = lightPos - halfWidth - halfHeight;
		rectCoords[ 2 ] = lightPos - halfWidth + halfHeight;
		rectCoords[ 3 ] = lightPos + halfWidth + halfHeight;
		vec2 uv = LTC_Uv( normal, viewDir, roughness );
		vec4 t1 = texture2D( ltc_1, uv );
		vec4 t2 = texture2D( ltc_2, uv );
		mat3 mInv = mat3(
			vec3( t1.x, 0, t1.y ),
			vec3(    0, 1,    0 ),
			vec3( t1.z, 0, t1.w )
		);
		vec3 fresnel = ( material.specularColor * t2.x + ( vec3( 1.0 ) - material.specularColor ) * t2.y );
		reflectedLight.directSpecular += lightColor * fresnel * LTC_Evaluate( normal, viewDir, position, mInv, rectCoords );
		reflectedLight.directDiffuse += lightColor * material.diffuseColor * LTC_Evaluate( normal, viewDir, position, mat3( 1.0 ), rectCoords );
	}
#endif
void RE_Direct_Physical( const in IncidentLight directLight, const in GeometricContext geometry, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometry.normal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	#ifdef USE_CLEARCOAT
		float dotNLcc = saturate( dot( geometry.clearcoatNormal, directLight.direction ) );
		vec3 ccIrradiance = dotNLcc * directLight.color;
		clearcoatSpecular += ccIrradiance * BRDF_GGX_Clearcoat( directLight.direction, geometry.viewDir, geometry.clearcoatNormal, material );
	#endif
	#ifdef USE_SHEEN
		sheenSpecular += irradiance * BRDF_Sheen( directLight.direction, geometry.viewDir, geometry.normal, material.sheenColor, material.sheenRoughness );
	#endif
	reflectedLight.directSpecular += irradiance * BRDF_GGX( directLight.direction, geometry.viewDir, geometry.normal, material );
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Physical( const in vec3 irradiance, const in GeometricContext geometry, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectSpecular_Physical( const in vec3 radiance, const in vec3 irradiance, const in vec3 clearcoatRadiance, const in GeometricContext geometry, const in PhysicalMaterial material, inout ReflectedLight reflectedLight) {
	#ifdef USE_CLEARCOAT
		clearcoatSpecular += clearcoatRadiance * EnvironmentBRDF( geometry.clearcoatNormal, geometry.viewDir, material.clearcoatF0, material.clearcoatF90, material.clearcoatRoughness );
	#endif
	#ifdef USE_SHEEN
		sheenSpecular += irradiance * material.sheenColor * IBLSheenBRDF( geometry.normal, geometry.viewDir, material.sheenRoughness );
	#endif
	vec3 singleScattering = vec3( 0.0 );
	vec3 multiScattering = vec3( 0.0 );
	vec3 cosineWeightedIrradiance = irradiance * RECIPROCAL_PI;
	#ifdef USE_IRIDESCENCE
		computeMultiscatteringIridescence( geometry.normal, geometry.viewDir, material.specularColor, material.specularF90, material.iridescence, material.iridescenceFresnel, material.roughness, singleScattering, multiScattering );
	#else
		computeMultiscattering( geometry.normal, geometry.viewDir, material.specularColor, material.specularF90, material.roughness, singleScattering, multiScattering );
	#endif
	vec3 totalScattering = singleScattering + multiScattering;
	vec3 diffuse = material.diffuseColor * ( 1.0 - max( max( totalScattering.r, totalScattering.g ), totalScattering.b ) );
	reflectedLight.indirectSpecular += radiance * singleScattering;
	reflectedLight.indirectSpecular += multiScattering * cosineWeightedIrradiance;
	reflectedLight.indirectDiffuse += diffuse * cosineWeightedIrradiance;
}
#define RE_Direct				RE_Direct_Physical
#define RE_Direct_RectArea		RE_Direct_RectArea_Physical
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Physical
#define RE_IndirectSpecular		RE_IndirectSpecular_Physical
float computeSpecularOcclusion( const in float dotNV, const in float ambientOcclusion, const in float roughness ) {
	return saturate( pow( dotNV + ambientOcclusion, exp2( - 16.0 * roughness - 1.0 ) ) - 1.0 + ambientOcclusion );
}`, OE = `
GeometricContext geometry;
geometry.position = - vViewPosition;
geometry.normal = normal;
geometry.viewDir = ( isOrthographic ) ? vec3( 0, 0, 1 ) : normalize( vViewPosition );
#ifdef USE_CLEARCOAT
	geometry.clearcoatNormal = clearcoatNormal;
#endif
#ifdef USE_IRIDESCENCE
	float dotNVi = saturate( dot( normal, geometry.viewDir ) );
	if ( material.iridescenceThickness == 0.0 ) {
		material.iridescence = 0.0;
	} else {
		material.iridescence = saturate( material.iridescence );
	}
	if ( material.iridescence > 0.0 ) {
		material.iridescenceFresnel = evalIridescence( 1.0, material.iridescenceIOR, dotNVi, material.iridescenceThickness, material.specularColor );
		material.iridescenceF0 = Schlick_to_F0( material.iridescenceFresnel, 1.0, dotNVi );
	}
#endif
IncidentLight directLight;
#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )
	PointLight pointLight;
	#if defined( USE_SHADOWMAP ) && NUM_POINT_LIGHT_SHADOWS > 0
	PointLightShadow pointLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {
		pointLight = pointLights[ i ];
		getPointLightInfo( pointLight, geometry, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_POINT_LIGHT_SHADOWS )
		pointLightShadow = pointLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getPointShadow( pointShadowMap[ i ], pointLightShadow.shadowMapSize, pointLightShadow.shadowBias, pointLightShadow.shadowRadius, vPointShadowCoord[ i ], pointLightShadow.shadowCameraNear, pointLightShadow.shadowCameraFar ) : 1.0;
		#endif
		RE_Direct( directLight, geometry, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_SPOT_LIGHTS > 0 ) && defined( RE_Direct )
	SpotLight spotLight;
	vec4 spotColor;
	vec3 spotLightCoord;
	bool inSpotLightMap;
	#if defined( USE_SHADOWMAP ) && NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHTS; i ++ ) {
		spotLight = spotLights[ i ];
		getSpotLightInfo( spotLight, geometry, directLight );
		#if ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#define SPOT_LIGHT_MAP_INDEX UNROLLED_LOOP_INDEX
		#elif ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		#define SPOT_LIGHT_MAP_INDEX NUM_SPOT_LIGHT_MAPS
		#else
		#define SPOT_LIGHT_MAP_INDEX ( UNROLLED_LOOP_INDEX - NUM_SPOT_LIGHT_SHADOWS + NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#endif
		#if ( SPOT_LIGHT_MAP_INDEX < NUM_SPOT_LIGHT_MAPS )
			spotLightCoord = vSpotLightCoord[ i ].xyz / vSpotLightCoord[ i ].w;
			inSpotLightMap = all( lessThan( abs( spotLightCoord * 2. - 1. ), vec3( 1.0 ) ) );
			spotColor = texture2D( spotLightMap[ SPOT_LIGHT_MAP_INDEX ], spotLightCoord.xy );
			directLight.color = inSpotLightMap ? directLight.color * spotColor.rgb : directLight.color;
		#endif
		#undef SPOT_LIGHT_MAP_INDEX
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		spotLightShadow = spotLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( spotShadowMap[ i ], spotLightShadow.shadowMapSize, spotLightShadow.shadowBias, spotLightShadow.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
		#endif
		RE_Direct( directLight, geometry, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
	DirectionalLight directionalLight;
	#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) {
		directionalLight = directionalLights[ i ];
		getDirectionalLightInfo( directionalLight, geometry, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_DIR_LIGHT_SHADOWS )
		directionalLightShadow = directionalLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
		#endif
		RE_Direct( directLight, geometry, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_RECT_AREA_LIGHTS > 0 ) && defined( RE_Direct_RectArea )
	RectAreaLight rectAreaLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_RECT_AREA_LIGHTS; i ++ ) {
		rectAreaLight = rectAreaLights[ i ];
		RE_Direct_RectArea( rectAreaLight, geometry, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if defined( RE_IndirectDiffuse )
	vec3 iblIrradiance = vec3( 0.0 );
	vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );
	irradiance += getLightProbeIrradiance( lightProbe, geometry.normal );
	#if ( NUM_HEMI_LIGHTS > 0 )
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_HEMI_LIGHTS; i ++ ) {
			irradiance += getHemisphereLightIrradiance( hemisphereLights[ i ], geometry.normal );
		}
		#pragma unroll_loop_end
	#endif
#endif
#if defined( RE_IndirectSpecular )
	vec3 radiance = vec3( 0.0 );
	vec3 clearcoatRadiance = vec3( 0.0 );
#endif`, NE = `#if defined( RE_IndirectDiffuse )
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		vec3 lightMapIrradiance = lightMapTexel.rgb * lightMapIntensity;
		irradiance += lightMapIrradiance;
	#endif
	#if defined( USE_ENVMAP ) && defined( STANDARD ) && defined( ENVMAP_TYPE_CUBE_UV )
		iblIrradiance += getIBLIrradiance( geometry.normal );
	#endif
#endif
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
	#ifdef USE_ANISOTROPY
		radiance += getIBLAnisotropyRadiance( geometry.viewDir, geometry.normal, material.roughness, material.anisotropyB, material.anisotropy );
	#else
		radiance += getIBLRadiance( geometry.viewDir, geometry.normal, material.roughness );
	#endif
	#ifdef USE_CLEARCOAT
		clearcoatRadiance += getIBLRadiance( geometry.viewDir, geometry.clearcoatNormal, material.clearcoatRoughness );
	#endif
#endif`, FE = `#if defined( RE_IndirectDiffuse )
	RE_IndirectDiffuse( irradiance, geometry, material, reflectedLight );
#endif
#if defined( RE_IndirectSpecular )
	RE_IndirectSpecular( radiance, iblIrradiance, clearcoatRadiance, geometry, material, reflectedLight );
#endif`, kE = `#if defined( USE_LOGDEPTHBUF ) && defined( USE_LOGDEPTHBUF_EXT )
	gl_FragDepthEXT = vIsPerspective == 0.0 ? gl_FragCoord.z : log2( vFragDepth ) * logDepthBufFC * 0.5;
#endif`, BE = `#if defined( USE_LOGDEPTHBUF ) && defined( USE_LOGDEPTHBUF_EXT )
	uniform float logDepthBufFC;
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`, zE = `#ifdef USE_LOGDEPTHBUF
	#ifdef USE_LOGDEPTHBUF_EXT
		varying float vFragDepth;
		varying float vIsPerspective;
	#else
		uniform float logDepthBufFC;
	#endif
#endif`, HE = `#ifdef USE_LOGDEPTHBUF
	#ifdef USE_LOGDEPTHBUF_EXT
		vFragDepth = 1.0 + gl_Position.w;
		vIsPerspective = float( isPerspectiveMatrix( projectionMatrix ) );
	#else
		if ( isPerspectiveMatrix( projectionMatrix ) ) {
			gl_Position.z = log2( max( EPSILON, gl_Position.w + 1.0 ) ) * logDepthBufFC - 1.0;
			gl_Position.z *= gl_Position.w;
		}
	#endif
#endif`, GE = `#ifdef USE_MAP
	vec4 sampledDiffuseColor = texture2D( map, vMapUv );
	#ifdef DECODE_VIDEO_TEXTURE
		sampledDiffuseColor = vec4( mix( pow( sampledDiffuseColor.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), sampledDiffuseColor.rgb * 0.0773993808, vec3( lessThanEqual( sampledDiffuseColor.rgb, vec3( 0.04045 ) ) ) ), sampledDiffuseColor.w );
	
	#endif
	diffuseColor *= sampledDiffuseColor;
#endif`, VE = `#ifdef USE_MAP
	uniform sampler2D map;
#endif`, WE = `#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
	#if defined( USE_POINTS_UV )
		vec2 uv = vUv;
	#else
		vec2 uv = ( uvTransform * vec3( gl_PointCoord.x, 1.0 - gl_PointCoord.y, 1 ) ).xy;
	#endif
#endif
#ifdef USE_MAP
	diffuseColor *= texture2D( map, uv );
#endif
#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, uv ).g;
#endif`, jE = `#if defined( USE_POINTS_UV )
	varying vec2 vUv;
#else
	#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
		uniform mat3 uvTransform;
	#endif
#endif
#ifdef USE_MAP
	uniform sampler2D map;
#endif
#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`, XE = `float metalnessFactor = metalness;
#ifdef USE_METALNESSMAP
	vec4 texelMetalness = texture2D( metalnessMap, vMetalnessMapUv );
	metalnessFactor *= texelMetalness.b;
#endif`, $E = `#ifdef USE_METALNESSMAP
	uniform sampler2D metalnessMap;
#endif`, qE = `#if defined( USE_MORPHCOLORS ) && defined( MORPHTARGETS_TEXTURE )
	vColor *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		#if defined( USE_COLOR_ALPHA )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor += getMorph( gl_VertexID, i, 2 ) * morphTargetInfluences[ i ];
		#elif defined( USE_COLOR )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor += getMorph( gl_VertexID, i, 2 ).rgb * morphTargetInfluences[ i ];
		#endif
	}
#endif`, YE = `#ifdef USE_MORPHNORMALS
	objectNormal *= morphTargetBaseInfluence;
	#ifdef MORPHTARGETS_TEXTURE
		for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
			if ( morphTargetInfluences[ i ] != 0.0 ) objectNormal += getMorph( gl_VertexID, i, 1 ).xyz * morphTargetInfluences[ i ];
		}
	#else
		objectNormal += morphNormal0 * morphTargetInfluences[ 0 ];
		objectNormal += morphNormal1 * morphTargetInfluences[ 1 ];
		objectNormal += morphNormal2 * morphTargetInfluences[ 2 ];
		objectNormal += morphNormal3 * morphTargetInfluences[ 3 ];
	#endif
#endif`, KE = `#ifdef USE_MORPHTARGETS
	uniform float morphTargetBaseInfluence;
	#ifdef MORPHTARGETS_TEXTURE
		uniform float morphTargetInfluences[ MORPHTARGETS_COUNT ];
		uniform sampler2DArray morphTargetsTexture;
		uniform ivec2 morphTargetsTextureSize;
		vec4 getMorph( const in int vertexIndex, const in int morphTargetIndex, const in int offset ) {
			int texelIndex = vertexIndex * MORPHTARGETS_TEXTURE_STRIDE + offset;
			int y = texelIndex / morphTargetsTextureSize.x;
			int x = texelIndex - y * morphTargetsTextureSize.x;
			ivec3 morphUV = ivec3( x, y, morphTargetIndex );
			return texelFetch( morphTargetsTexture, morphUV, 0 );
		}
	#else
		#ifndef USE_MORPHNORMALS
			uniform float morphTargetInfluences[ 8 ];
		#else
			uniform float morphTargetInfluences[ 4 ];
		#endif
	#endif
#endif`, ZE = `#ifdef USE_MORPHTARGETS
	transformed *= morphTargetBaseInfluence;
	#ifdef MORPHTARGETS_TEXTURE
		for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
			if ( morphTargetInfluences[ i ] != 0.0 ) transformed += getMorph( gl_VertexID, i, 0 ).xyz * morphTargetInfluences[ i ];
		}
	#else
		transformed += morphTarget0 * morphTargetInfluences[ 0 ];
		transformed += morphTarget1 * morphTargetInfluences[ 1 ];
		transformed += morphTarget2 * morphTargetInfluences[ 2 ];
		transformed += morphTarget3 * morphTargetInfluences[ 3 ];
		#ifndef USE_MORPHNORMALS
			transformed += morphTarget4 * morphTargetInfluences[ 4 ];
			transformed += morphTarget5 * morphTargetInfluences[ 5 ];
			transformed += morphTarget6 * morphTargetInfluences[ 6 ];
			transformed += morphTarget7 * morphTargetInfluences[ 7 ];
		#endif
	#endif
#endif`, JE = `float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;
#ifdef FLAT_SHADED
	vec3 fdx = dFdx( vViewPosition );
	vec3 fdy = dFdy( vViewPosition );
	vec3 normal = normalize( cross( fdx, fdy ) );
#else
	vec3 normal = normalize( vNormal );
	#ifdef DOUBLE_SIDED
		normal *= faceDirection;
	#endif
#endif
#if defined( USE_NORMALMAP_TANGENTSPACE ) || defined( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY )
	#ifdef USE_TANGENT
		mat3 tbn = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn = getTangentFrame( - vViewPosition, normal,
		#if defined( USE_NORMALMAP )
			vNormalMapUv
		#elif defined( USE_CLEARCOAT_NORMALMAP )
			vClearcoatNormalMapUv
		#else
			vUv
		#endif
		);
	#endif
	#if defined( DOUBLE_SIDED ) && ! defined( FLAT_SHADED )
		tbn[0] *= faceDirection;
		tbn[1] *= faceDirection;
	#endif
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	#ifdef USE_TANGENT
		mat3 tbn2 = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn2 = getTangentFrame( - vViewPosition, normal, vClearcoatNormalMapUv );
	#endif
	#if defined( DOUBLE_SIDED ) && ! defined( FLAT_SHADED )
		tbn2[0] *= faceDirection;
		tbn2[1] *= faceDirection;
	#endif
#endif
vec3 geometryNormal = normal;`, QE = `#ifdef USE_NORMALMAP_OBJECTSPACE
	normal = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	#ifdef FLIP_SIDED
		normal = - normal;
	#endif
	#ifdef DOUBLE_SIDED
		normal = normal * faceDirection;
	#endif
	normal = normalize( normalMatrix * normal );
#elif defined( USE_NORMALMAP_TANGENTSPACE )
	vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	mapN.xy *= normalScale;
	normal = normalize( tbn * mapN );
#elif defined( USE_BUMPMAP )
	normal = perturbNormalArb( - vViewPosition, normal, dHdxy_fwd(), faceDirection );
#endif`, eT = `#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`, tT = `#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`, nT = `#ifndef FLAT_SHADED
	vNormal = normalize( transformedNormal );
	#ifdef USE_TANGENT
		vTangent = normalize( transformedTangent );
		vBitangent = normalize( cross( vNormal, vTangent ) * tangent.w );
	#endif
#endif`, iT = `#ifdef USE_NORMALMAP
	uniform sampler2D normalMap;
	uniform vec2 normalScale;
#endif
#ifdef USE_NORMALMAP_OBJECTSPACE
	uniform mat3 normalMatrix;
#endif
#if ! defined ( USE_TANGENT ) && ( defined ( USE_NORMALMAP_TANGENTSPACE ) || defined ( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY ) )
	mat3 getTangentFrame( vec3 eye_pos, vec3 surf_norm, vec2 uv ) {
		vec3 q0 = dFdx( eye_pos.xyz );
		vec3 q1 = dFdy( eye_pos.xyz );
		vec2 st0 = dFdx( uv.st );
		vec2 st1 = dFdy( uv.st );
		vec3 N = surf_norm;
		vec3 q1perp = cross( q1, N );
		vec3 q0perp = cross( N, q0 );
		vec3 T = q1perp * st0.x + q0perp * st1.x;
		vec3 B = q1perp * st0.y + q0perp * st1.y;
		float det = max( dot( T, T ), dot( B, B ) );
		float scale = ( det == 0.0 ) ? 0.0 : inversesqrt( det );
		return mat3( T * scale, B * scale, N );
	}
#endif`, sT = `#ifdef USE_CLEARCOAT
	vec3 clearcoatNormal = geometryNormal;
#endif`, rT = `#ifdef USE_CLEARCOAT_NORMALMAP
	vec3 clearcoatMapN = texture2D( clearcoatNormalMap, vClearcoatNormalMapUv ).xyz * 2.0 - 1.0;
	clearcoatMapN.xy *= clearcoatNormalScale;
	clearcoatNormal = normalize( tbn2 * clearcoatMapN );
#endif`, aT = `#ifdef USE_CLEARCOATMAP
	uniform sampler2D clearcoatMap;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform sampler2D clearcoatNormalMap;
	uniform vec2 clearcoatNormalScale;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform sampler2D clearcoatRoughnessMap;
#endif`, oT = `#ifdef USE_IRIDESCENCEMAP
	uniform sampler2D iridescenceMap;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform sampler2D iridescenceThicknessMap;
#endif`, lT = `#ifdef OPAQUE
diffuseColor.a = 1.0;
#endif
#ifdef USE_TRANSMISSION
diffuseColor.a *= material.transmissionAlpha;
#endif
gl_FragColor = vec4( outgoingLight, diffuseColor.a );`, cT = `vec3 packNormalToRGB( const in vec3 normal ) {
	return normalize( normal ) * 0.5 + 0.5;
}
vec3 unpackRGBToNormal( const in vec3 rgb ) {
	return 2.0 * rgb.xyz - 1.0;
}
const float PackUpscale = 256. / 255.;const float UnpackDownscale = 255. / 256.;
const vec3 PackFactors = vec3( 256. * 256. * 256., 256. * 256., 256. );
const vec4 UnpackFactors = UnpackDownscale / vec4( PackFactors, 1. );
const float ShiftRight8 = 1. / 256.;
vec4 packDepthToRGBA( const in float v ) {
	vec4 r = vec4( fract( v * PackFactors ), v );
	r.yzw -= r.xyz * ShiftRight8;	return r * PackUpscale;
}
float unpackRGBAToDepth( const in vec4 v ) {
	return dot( v, UnpackFactors );
}
vec2 packDepthToRG( in highp float v ) {
	return packDepthToRGBA( v ).yx;
}
float unpackRGToDepth( const in highp vec2 v ) {
	return unpackRGBAToDepth( vec4( v.xy, 0.0, 0.0 ) );
}
vec4 pack2HalfToRGBA( vec2 v ) {
	vec4 r = vec4( v.x, fract( v.x * 255.0 ), v.y, fract( v.y * 255.0 ) );
	return vec4( r.x - r.y / 255.0, r.y, r.z - r.w / 255.0, r.w );
}
vec2 unpackRGBATo2Half( vec4 v ) {
	return vec2( v.x + ( v.y / 255.0 ), v.z + ( v.w / 255.0 ) );
}
float viewZToOrthographicDepth( const in float viewZ, const in float near, const in float far ) {
	return ( viewZ + near ) / ( near - far );
}
float orthographicDepthToViewZ( const in float depth, const in float near, const in float far ) {
	return depth * ( near - far ) - near;
}
float viewZToPerspectiveDepth( const in float viewZ, const in float near, const in float far ) {
	return ( ( near + viewZ ) * far ) / ( ( far - near ) * viewZ );
}
float perspectiveDepthToViewZ( const in float depth, const in float near, const in float far ) {
	return ( near * far ) / ( ( far - near ) * depth - far );
}`, uT = `#ifdef PREMULTIPLIED_ALPHA
	gl_FragColor.rgb *= gl_FragColor.a;
#endif`, fT = `vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_INSTANCING
	mvPosition = instanceMatrix * mvPosition;
#endif
mvPosition = modelViewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;`, hT = `#ifdef DITHERING
	gl_FragColor.rgb = dithering( gl_FragColor.rgb );
#endif`, dT = `#ifdef DITHERING
	vec3 dithering( vec3 color ) {
		float grid_position = rand( gl_FragCoord.xy );
		vec3 dither_shift_RGB = vec3( 0.25 / 255.0, -0.25 / 255.0, 0.25 / 255.0 );
		dither_shift_RGB = mix( 2.0 * dither_shift_RGB, -2.0 * dither_shift_RGB, grid_position );
		return color + dither_shift_RGB;
	}
#endif`, pT = `float roughnessFactor = roughness;
#ifdef USE_ROUGHNESSMAP
	vec4 texelRoughness = texture2D( roughnessMap, vRoughnessMapUv );
	roughnessFactor *= texelRoughness.g;
#endif`, mT = `#ifdef USE_ROUGHNESSMAP
	uniform sampler2D roughnessMap;
#endif`, gT = `#if NUM_SPOT_LIGHT_COORDS > 0
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#if NUM_SPOT_LIGHT_MAPS > 0
	uniform sampler2D spotLightMap[ NUM_SPOT_LIGHT_MAPS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_DIR_LIGHT_SHADOWS > 0
		uniform sampler2D directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		uniform sampler2D spotShadowMap[ NUM_SPOT_LIGHT_SHADOWS ];
		struct SpotLightShadow {
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		uniform sampler2D pointShadowMap[ NUM_POINT_LIGHT_SHADOWS ];
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
	float texture2DCompare( sampler2D depths, vec2 uv, float compare ) {
		return step( compare, unpackRGBAToDepth( texture2D( depths, uv ) ) );
	}
	vec2 texture2DDistribution( sampler2D shadow, vec2 uv ) {
		return unpackRGBATo2Half( texture2D( shadow, uv ) );
	}
	float VSMShadow (sampler2D shadow, vec2 uv, float compare ){
		float occlusion = 1.0;
		vec2 distribution = texture2DDistribution( shadow, uv );
		float hard_shadow = step( compare , distribution.x );
		if (hard_shadow != 1.0 ) {
			float distance = compare - distribution.x ;
			float variance = max( 0.00000, distribution.y * distribution.y );
			float softness_probability = variance / (variance + distance * distance );			softness_probability = clamp( ( softness_probability - 0.3 ) / ( 0.95 - 0.3 ), 0.0, 1.0 );			occlusion = clamp( max( hard_shadow, softness_probability ), 0.0, 1.0 );
		}
		return occlusion;
	}
	float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
		float shadow = 1.0;
		shadowCoord.xyz /= shadowCoord.w;
		shadowCoord.z += shadowBias;
		bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
		bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
		if ( frustumTest ) {
		#if defined( SHADOWMAP_TYPE_PCF )
			vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
			float dx0 = - texelSize.x * shadowRadius;
			float dy0 = - texelSize.y * shadowRadius;
			float dx1 = + texelSize.x * shadowRadius;
			float dy1 = + texelSize.y * shadowRadius;
			float dx2 = dx0 / 2.0;
			float dy2 = dy0 / 2.0;
			float dx3 = dx1 / 2.0;
			float dy3 = dy1 / 2.0;
			shadow = (
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx0, dy0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( 0.0, dy0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx1, dy0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx2, dy2 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( 0.0, dy2 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx3, dy2 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx0, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx2, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy, shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx3, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx1, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx2, dy3 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( 0.0, dy3 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx3, dy3 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx0, dy1 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( 0.0, dy1 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx1, dy1 ), shadowCoord.z )
			) * ( 1.0 / 17.0 );
		#elif defined( SHADOWMAP_TYPE_PCF_SOFT )
			vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
			float dx = texelSize.x;
			float dy = texelSize.y;
			vec2 uv = shadowCoord.xy;
			vec2 f = fract( uv * shadowMapSize + 0.5 );
			uv -= f * texelSize;
			shadow = (
				texture2DCompare( shadowMap, uv, shadowCoord.z ) +
				texture2DCompare( shadowMap, uv + vec2( dx, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, uv + vec2( 0.0, dy ), shadowCoord.z ) +
				texture2DCompare( shadowMap, uv + texelSize, shadowCoord.z ) +
				mix( texture2DCompare( shadowMap, uv + vec2( -dx, 0.0 ), shadowCoord.z ),
					 texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, 0.0 ), shadowCoord.z ),
					 f.x ) +
				mix( texture2DCompare( shadowMap, uv + vec2( -dx, dy ), shadowCoord.z ),
					 texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, dy ), shadowCoord.z ),
					 f.x ) +
				mix( texture2DCompare( shadowMap, uv + vec2( 0.0, -dy ), shadowCoord.z ),
					 texture2DCompare( shadowMap, uv + vec2( 0.0, 2.0 * dy ), shadowCoord.z ),
					 f.y ) +
				mix( texture2DCompare( shadowMap, uv + vec2( dx, -dy ), shadowCoord.z ),
					 texture2DCompare( shadowMap, uv + vec2( dx, 2.0 * dy ), shadowCoord.z ),
					 f.y ) +
				mix( mix( texture2DCompare( shadowMap, uv + vec2( -dx, -dy ), shadowCoord.z ),
						  texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, -dy ), shadowCoord.z ),
						  f.x ),
					 mix( texture2DCompare( shadowMap, uv + vec2( -dx, 2.0 * dy ), shadowCoord.z ),
						  texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, 2.0 * dy ), shadowCoord.z ),
						  f.x ),
					 f.y )
			) * ( 1.0 / 9.0 );
		#elif defined( SHADOWMAP_TYPE_VSM )
			shadow = VSMShadow( shadowMap, shadowCoord.xy, shadowCoord.z );
		#else
			shadow = texture2DCompare( shadowMap, shadowCoord.xy, shadowCoord.z );
		#endif
		}
		return shadow;
	}
	vec2 cubeToUV( vec3 v, float texelSizeY ) {
		vec3 absV = abs( v );
		float scaleToCube = 1.0 / max( absV.x, max( absV.y, absV.z ) );
		absV *= scaleToCube;
		v *= scaleToCube * ( 1.0 - 2.0 * texelSizeY );
		vec2 planar = v.xy;
		float almostATexel = 1.5 * texelSizeY;
		float almostOne = 1.0 - almostATexel;
		if ( absV.z >= almostOne ) {
			if ( v.z > 0.0 )
				planar.x = 4.0 - v.x;
		} else if ( absV.x >= almostOne ) {
			float signX = sign( v.x );
			planar.x = v.z * signX + 2.0 * signX;
		} else if ( absV.y >= almostOne ) {
			float signY = sign( v.y );
			planar.x = v.x + 2.0 * signY + 2.0;
			planar.y = v.z * signY - 2.0;
		}
		return vec2( 0.125, 0.25 ) * planar + vec2( 0.375, 0.75 );
	}
	float getPointShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowBias, float shadowRadius, vec4 shadowCoord, float shadowCameraNear, float shadowCameraFar ) {
		vec2 texelSize = vec2( 1.0 ) / ( shadowMapSize * vec2( 4.0, 2.0 ) );
		vec3 lightToPosition = shadowCoord.xyz;
		float dp = ( length( lightToPosition ) - shadowCameraNear ) / ( shadowCameraFar - shadowCameraNear );		dp += shadowBias;
		vec3 bd3D = normalize( lightToPosition );
		#if defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_PCF_SOFT ) || defined( SHADOWMAP_TYPE_VSM )
			vec2 offset = vec2( - 1, 1 ) * shadowRadius * texelSize.y;
			return (
				texture2DCompare( shadowMap, cubeToUV( bd3D + offset.xyy, texelSize.y ), dp ) +
				texture2DCompare( shadowMap, cubeToUV( bd3D + offset.yyy, texelSize.y ), dp ) +
				texture2DCompare( shadowMap, cubeToUV( bd3D + offset.xyx, texelSize.y ), dp ) +
				texture2DCompare( shadowMap, cubeToUV( bd3D + offset.yyx, texelSize.y ), dp ) +
				texture2DCompare( shadowMap, cubeToUV( bd3D, texelSize.y ), dp ) +
				texture2DCompare( shadowMap, cubeToUV( bd3D + offset.xxy, texelSize.y ), dp ) +
				texture2DCompare( shadowMap, cubeToUV( bd3D + offset.yxy, texelSize.y ), dp ) +
				texture2DCompare( shadowMap, cubeToUV( bd3D + offset.xxx, texelSize.y ), dp ) +
				texture2DCompare( shadowMap, cubeToUV( bd3D + offset.yxx, texelSize.y ), dp )
			) * ( 1.0 / 9.0 );
		#else
			return texture2DCompare( shadowMap, cubeToUV( bd3D, texelSize.y ), dp );
		#endif
	}
#endif`, _T = `#if NUM_SPOT_LIGHT_COORDS > 0
	uniform mat4 spotLightMatrix[ NUM_SPOT_LIGHT_COORDS ];
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_DIR_LIGHT_SHADOWS > 0
		uniform mat4 directionalShadowMatrix[ NUM_DIR_LIGHT_SHADOWS ];
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		struct SpotLightShadow {
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		uniform mat4 pointShadowMatrix[ NUM_POINT_LIGHT_SHADOWS ];
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
#endif`, vT = `#if ( defined( USE_SHADOWMAP ) && ( NUM_DIR_LIGHT_SHADOWS > 0 || NUM_POINT_LIGHT_SHADOWS > 0 ) ) || ( NUM_SPOT_LIGHT_COORDS > 0 )
	vec3 shadowWorldNormal = inverseTransformDirection( transformedNormal, viewMatrix );
	vec4 shadowWorldPosition;
#endif
#if defined( USE_SHADOWMAP )
	#if NUM_DIR_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * directionalLightShadows[ i ].shadowNormalBias, 0 );
			vDirectionalShadowCoord[ i ] = directionalShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * pointLightShadows[ i ].shadowNormalBias, 0 );
			vPointShadowCoord[ i ] = pointShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
#endif
#if NUM_SPOT_LIGHT_COORDS > 0
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_COORDS; i ++ ) {
		shadowWorldPosition = worldPosition;
		#if ( defined( USE_SHADOWMAP ) && UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
			shadowWorldPosition.xyz += shadowWorldNormal * spotLightShadows[ i ].shadowNormalBias;
		#endif
		vSpotLightCoord[ i ] = spotLightMatrix[ i ] * shadowWorldPosition;
	}
	#pragma unroll_loop_end
#endif`, xT = `float getShadowMask() {
	float shadow = 1.0;
	#ifdef USE_SHADOWMAP
	#if NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
		directionalLight = directionalLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( directionalShadowMap[ i ], directionalLight.shadowMapSize, directionalLight.shadowBias, directionalLight.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_SHADOWS; i ++ ) {
		spotLight = spotLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( spotShadowMap[ i ], spotLight.shadowMapSize, spotLight.shadowBias, spotLight.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
	PointLightShadow pointLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
		pointLight = pointLightShadows[ i ];
		shadow *= receiveShadow ? getPointShadow( pointShadowMap[ i ], pointLight.shadowMapSize, pointLight.shadowBias, pointLight.shadowRadius, vPointShadowCoord[ i ], pointLight.shadowCameraNear, pointLight.shadowCameraFar ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#endif
	return shadow;
}`, yT = `#ifdef USE_SKINNING
	mat4 boneMatX = getBoneMatrix( skinIndex.x );
	mat4 boneMatY = getBoneMatrix( skinIndex.y );
	mat4 boneMatZ = getBoneMatrix( skinIndex.z );
	mat4 boneMatW = getBoneMatrix( skinIndex.w );
#endif`, MT = `#ifdef USE_SKINNING
	uniform mat4 bindMatrix;
	uniform mat4 bindMatrixInverse;
	uniform highp sampler2D boneTexture;
	uniform int boneTextureSize;
	mat4 getBoneMatrix( const in float i ) {
		float j = i * 4.0;
		float x = mod( j, float( boneTextureSize ) );
		float y = floor( j / float( boneTextureSize ) );
		float dx = 1.0 / float( boneTextureSize );
		float dy = 1.0 / float( boneTextureSize );
		y = dy * ( y + 0.5 );
		vec4 v1 = texture2D( boneTexture, vec2( dx * ( x + 0.5 ), y ) );
		vec4 v2 = texture2D( boneTexture, vec2( dx * ( x + 1.5 ), y ) );
		vec4 v3 = texture2D( boneTexture, vec2( dx * ( x + 2.5 ), y ) );
		vec4 v4 = texture2D( boneTexture, vec2( dx * ( x + 3.5 ), y ) );
		mat4 bone = mat4( v1, v2, v3, v4 );
		return bone;
	}
#endif`, bT = `#ifdef USE_SKINNING
	vec4 skinVertex = bindMatrix * vec4( transformed, 1.0 );
	vec4 skinned = vec4( 0.0 );
	skinned += boneMatX * skinVertex * skinWeight.x;
	skinned += boneMatY * skinVertex * skinWeight.y;
	skinned += boneMatZ * skinVertex * skinWeight.z;
	skinned += boneMatW * skinVertex * skinWeight.w;
	transformed = ( bindMatrixInverse * skinned ).xyz;
#endif`, ST = `#ifdef USE_SKINNING
	mat4 skinMatrix = mat4( 0.0 );
	skinMatrix += skinWeight.x * boneMatX;
	skinMatrix += skinWeight.y * boneMatY;
	skinMatrix += skinWeight.z * boneMatZ;
	skinMatrix += skinWeight.w * boneMatW;
	skinMatrix = bindMatrixInverse * skinMatrix * bindMatrix;
	objectNormal = vec4( skinMatrix * vec4( objectNormal, 0.0 ) ).xyz;
	#ifdef USE_TANGENT
		objectTangent = vec4( skinMatrix * vec4( objectTangent, 0.0 ) ).xyz;
	#endif
#endif`, ET = `float specularStrength;
#ifdef USE_SPECULARMAP
	vec4 texelSpecular = texture2D( specularMap, vSpecularMapUv );
	specularStrength = texelSpecular.r;
#else
	specularStrength = 1.0;
#endif`, TT = `#ifdef USE_SPECULARMAP
	uniform sampler2D specularMap;
#endif`, AT = `#if defined( TONE_MAPPING )
	gl_FragColor.rgb = toneMapping( gl_FragColor.rgb );
#endif`, wT = `#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
uniform float toneMappingExposure;
vec3 LinearToneMapping( vec3 color ) {
	return saturate( toneMappingExposure * color );
}
vec3 ReinhardToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	return saturate( color / ( vec3( 1.0 ) + color ) );
}
vec3 OptimizedCineonToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	color = max( vec3( 0.0 ), color - 0.004 );
	return pow( ( color * ( 6.2 * color + 0.5 ) ) / ( color * ( 6.2 * color + 1.7 ) + 0.06 ), vec3( 2.2 ) );
}
vec3 RRTAndODTFit( vec3 v ) {
	vec3 a = v * ( v + 0.0245786 ) - 0.000090537;
	vec3 b = v * ( 0.983729 * v + 0.4329510 ) + 0.238081;
	return a / b;
}
vec3 ACESFilmicToneMapping( vec3 color ) {
	const mat3 ACESInputMat = mat3(
		vec3( 0.59719, 0.07600, 0.02840 ),		vec3( 0.35458, 0.90834, 0.13383 ),
		vec3( 0.04823, 0.01566, 0.83777 )
	);
	const mat3 ACESOutputMat = mat3(
		vec3(  1.60475, -0.10208, -0.00327 ),		vec3( -0.53108,  1.10813, -0.07276 ),
		vec3( -0.07367, -0.00605,  1.07602 )
	);
	color *= toneMappingExposure / 0.6;
	color = ACESInputMat * color;
	color = RRTAndODTFit( color );
	color = ACESOutputMat * color;
	return saturate( color );
}
vec3 CustomToneMapping( vec3 color ) { return color; }`, RT = `#ifdef USE_TRANSMISSION
	material.transmission = transmission;
	material.transmissionAlpha = 1.0;
	material.thickness = thickness;
	material.attenuationDistance = attenuationDistance;
	material.attenuationColor = attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		material.transmission *= texture2D( transmissionMap, vTransmissionMapUv ).r;
	#endif
	#ifdef USE_THICKNESSMAP
		material.thickness *= texture2D( thicknessMap, vThicknessMapUv ).g;
	#endif
	vec3 pos = vWorldPosition;
	vec3 v = normalize( cameraPosition - pos );
	vec3 n = inverseTransformDirection( normal, viewMatrix );
	vec4 transmitted = getIBLVolumeRefraction(
		n, v, material.roughness, material.diffuseColor, material.specularColor, material.specularF90,
		pos, modelMatrix, viewMatrix, projectionMatrix, material.ior, material.thickness,
		material.attenuationColor, material.attenuationDistance );
	material.transmissionAlpha = mix( material.transmissionAlpha, transmitted.a, material.transmission );
	totalDiffuse = mix( totalDiffuse, transmitted.rgb, material.transmission );
#endif`, CT = `#ifdef USE_TRANSMISSION
	uniform float transmission;
	uniform float thickness;
	uniform float attenuationDistance;
	uniform vec3 attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		uniform sampler2D transmissionMap;
	#endif
	#ifdef USE_THICKNESSMAP
		uniform sampler2D thicknessMap;
	#endif
	uniform vec2 transmissionSamplerSize;
	uniform sampler2D transmissionSamplerMap;
	uniform mat4 modelMatrix;
	uniform mat4 projectionMatrix;
	varying vec3 vWorldPosition;
	float w0( float a ) {
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - a + 3.0 ) - 3.0 ) + 1.0 );
	}
	float w1( float a ) {
		return ( 1.0 / 6.0 ) * ( a *  a * ( 3.0 * a - 6.0 ) + 4.0 );
	}
	float w2( float a ){
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - 3.0 * a + 3.0 ) + 3.0 ) + 1.0 );
	}
	float w3( float a ) {
		return ( 1.0 / 6.0 ) * ( a * a * a );
	}
	float g0( float a ) {
		return w0( a ) + w1( a );
	}
	float g1( float a ) {
		return w2( a ) + w3( a );
	}
	float h0( float a ) {
		return - 1.0 + w1( a ) / ( w0( a ) + w1( a ) );
	}
	float h1( float a ) {
		return 1.0 + w3( a ) / ( w2( a ) + w3( a ) );
	}
	vec4 bicubic( sampler2D tex, vec2 uv, vec4 texelSize, float lod ) {
		uv = uv * texelSize.zw + 0.5;
		vec2 iuv = floor( uv );
		vec2 fuv = fract( uv );
		float g0x = g0( fuv.x );
		float g1x = g1( fuv.x );
		float h0x = h0( fuv.x );
		float h1x = h1( fuv.x );
		float h0y = h0( fuv.y );
		float h1y = h1( fuv.y );
		vec2 p0 = ( vec2( iuv.x + h0x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p1 = ( vec2( iuv.x + h1x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p2 = ( vec2( iuv.x + h0x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		vec2 p3 = ( vec2( iuv.x + h1x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		return g0( fuv.y ) * ( g0x * textureLod( tex, p0, lod ) + g1x * textureLod( tex, p1, lod ) ) +
			g1( fuv.y ) * ( g0x * textureLod( tex, p2, lod ) + g1x * textureLod( tex, p3, lod ) );
	}
	vec4 textureBicubic( sampler2D sampler, vec2 uv, float lod ) {
		vec2 fLodSize = vec2( textureSize( sampler, int( lod ) ) );
		vec2 cLodSize = vec2( textureSize( sampler, int( lod + 1.0 ) ) );
		vec2 fLodSizeInv = 1.0 / fLodSize;
		vec2 cLodSizeInv = 1.0 / cLodSize;
		vec4 fSample = bicubic( sampler, uv, vec4( fLodSizeInv, fLodSize ), floor( lod ) );
		vec4 cSample = bicubic( sampler, uv, vec4( cLodSizeInv, cLodSize ), ceil( lod ) );
		return mix( fSample, cSample, fract( lod ) );
	}
	vec3 getVolumeTransmissionRay( const in vec3 n, const in vec3 v, const in float thickness, const in float ior, const in mat4 modelMatrix ) {
		vec3 refractionVector = refract( - v, normalize( n ), 1.0 / ior );
		vec3 modelScale;
		modelScale.x = length( vec3( modelMatrix[ 0 ].xyz ) );
		modelScale.y = length( vec3( modelMatrix[ 1 ].xyz ) );
		modelScale.z = length( vec3( modelMatrix[ 2 ].xyz ) );
		return normalize( refractionVector ) * thickness * modelScale;
	}
	float applyIorToRoughness( const in float roughness, const in float ior ) {
		return roughness * clamp( ior * 2.0 - 2.0, 0.0, 1.0 );
	}
	vec4 getTransmissionSample( const in vec2 fragCoord, const in float roughness, const in float ior ) {
		float lod = log2( transmissionSamplerSize.x ) * applyIorToRoughness( roughness, ior );
		return textureBicubic( transmissionSamplerMap, fragCoord.xy, lod );
	}
	vec3 volumeAttenuation( const in float transmissionDistance, const in vec3 attenuationColor, const in float attenuationDistance ) {
		if ( isinf( attenuationDistance ) ) {
			return vec3( 1.0 );
		} else {
			vec3 attenuationCoefficient = -log( attenuationColor ) / attenuationDistance;
			vec3 transmittance = exp( - attenuationCoefficient * transmissionDistance );			return transmittance;
		}
	}
	vec4 getIBLVolumeRefraction( const in vec3 n, const in vec3 v, const in float roughness, const in vec3 diffuseColor,
		const in vec3 specularColor, const in float specularF90, const in vec3 position, const in mat4 modelMatrix,
		const in mat4 viewMatrix, const in mat4 projMatrix, const in float ior, const in float thickness,
		const in vec3 attenuationColor, const in float attenuationDistance ) {
		vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, ior, modelMatrix );
		vec3 refractedRayExit = position + transmissionRay;
		vec4 ndcPos = projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 );
		vec2 refractionCoords = ndcPos.xy / ndcPos.w;
		refractionCoords += 1.0;
		refractionCoords /= 2.0;
		vec4 transmittedLight = getTransmissionSample( refractionCoords, roughness, ior );
		vec3 transmittance = diffuseColor * volumeAttenuation( length( transmissionRay ), attenuationColor, attenuationDistance );
		vec3 attenuatedColor = transmittance * transmittedLight.rgb;
		vec3 F = EnvironmentBRDF( n, v, specularColor, specularF90, roughness );
		float transmittanceFactor = ( transmittance.r + transmittance.g + transmittance.b ) / 3.0;
		return vec4( ( 1.0 - F ) * attenuatedColor, 1.0 - ( 1.0 - transmittedLight.a ) * transmittanceFactor );
	}
#endif`, PT = `#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_SPECULARMAP
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`, LT = `#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	uniform mat3 mapTransform;
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	uniform mat3 alphaMapTransform;
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	uniform mat3 lightMapTransform;
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	uniform mat3 aoMapTransform;
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	uniform mat3 bumpMapTransform;
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	uniform mat3 normalMapTransform;
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_DISPLACEMENTMAP
	uniform mat3 displacementMapTransform;
	varying vec2 vDisplacementMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	uniform mat3 emissiveMapTransform;
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	uniform mat3 metalnessMapTransform;
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	uniform mat3 roughnessMapTransform;
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	uniform mat3 anisotropyMapTransform;
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	uniform mat3 clearcoatMapTransform;
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform mat3 clearcoatNormalMapTransform;
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform mat3 clearcoatRoughnessMapTransform;
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	uniform mat3 sheenColorMapTransform;
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	uniform mat3 sheenRoughnessMapTransform;
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	uniform mat3 iridescenceMapTransform;
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform mat3 iridescenceThicknessMapTransform;
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SPECULARMAP
	uniform mat3 specularMapTransform;
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	uniform mat3 specularColorMapTransform;
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	uniform mat3 specularIntensityMapTransform;
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`, DT = `#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	vUv = vec3( uv, 1 ).xy;
#endif
#ifdef USE_MAP
	vMapUv = ( mapTransform * vec3( MAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ALPHAMAP
	vAlphaMapUv = ( alphaMapTransform * vec3( ALPHAMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_LIGHTMAP
	vLightMapUv = ( lightMapTransform * vec3( LIGHTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_AOMAP
	vAoMapUv = ( aoMapTransform * vec3( AOMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_BUMPMAP
	vBumpMapUv = ( bumpMapTransform * vec3( BUMPMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_NORMALMAP
	vNormalMapUv = ( normalMapTransform * vec3( NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_DISPLACEMENTMAP
	vDisplacementMapUv = ( displacementMapTransform * vec3( DISPLACEMENTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_EMISSIVEMAP
	vEmissiveMapUv = ( emissiveMapTransform * vec3( EMISSIVEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_METALNESSMAP
	vMetalnessMapUv = ( metalnessMapTransform * vec3( METALNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ROUGHNESSMAP
	vRoughnessMapUv = ( roughnessMapTransform * vec3( ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ANISOTROPYMAP
	vAnisotropyMapUv = ( anisotropyMapTransform * vec3( ANISOTROPYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOATMAP
	vClearcoatMapUv = ( clearcoatMapTransform * vec3( CLEARCOATMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	vClearcoatNormalMapUv = ( clearcoatNormalMapTransform * vec3( CLEARCOAT_NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	vClearcoatRoughnessMapUv = ( clearcoatRoughnessMapTransform * vec3( CLEARCOAT_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCEMAP
	vIridescenceMapUv = ( iridescenceMapTransform * vec3( IRIDESCENCEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	vIridescenceThicknessMapUv = ( iridescenceThicknessMapTransform * vec3( IRIDESCENCE_THICKNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_COLORMAP
	vSheenColorMapUv = ( sheenColorMapTransform * vec3( SHEEN_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	vSheenRoughnessMapUv = ( sheenRoughnessMapTransform * vec3( SHEEN_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULARMAP
	vSpecularMapUv = ( specularMapTransform * vec3( SPECULARMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_COLORMAP
	vSpecularColorMapUv = ( specularColorMapTransform * vec3( SPECULAR_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	vSpecularIntensityMapUv = ( specularIntensityMapTransform * vec3( SPECULAR_INTENSITYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_TRANSMISSIONMAP
	vTransmissionMapUv = ( transmissionMapTransform * vec3( TRANSMISSIONMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_THICKNESSMAP
	vThicknessMapUv = ( thicknessMapTransform * vec3( THICKNESSMAP_UV, 1 ) ).xy;
#endif`, IT = `#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0
	vec4 worldPosition = vec4( transformed, 1.0 );
	#ifdef USE_INSTANCING
		worldPosition = instanceMatrix * worldPosition;
	#endif
	worldPosition = modelMatrix * worldPosition;
#endif`;
const UT = `varying vec2 vUv;
uniform mat3 uvTransform;
void main() {
	vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	gl_Position = vec4( position.xy, 1.0, 1.0 );
}`, OT = `uniform sampler2D t2D;
uniform float backgroundIntensity;
varying vec2 vUv;
void main() {
	vec4 texColor = texture2D( t2D, vUv );
	#ifdef DECODE_VIDEO_TEXTURE
		texColor = vec4( mix( pow( texColor.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), texColor.rgb * 0.0773993808, vec3( lessThanEqual( texColor.rgb, vec3( 0.04045 ) ) ) ), texColor.w );
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`, NT = `varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`, FT = `#ifdef ENVMAP_TYPE_CUBE
	uniform samplerCube envMap;
#elif defined( ENVMAP_TYPE_CUBE_UV )
	uniform sampler2D envMap;
#endif
uniform float flipEnvMap;
uniform float backgroundBlurriness;
uniform float backgroundIntensity;
varying vec3 vWorldDirection;
#include <cube_uv_reflection_fragment>
void main() {
	#ifdef ENVMAP_TYPE_CUBE
		vec4 texColor = textureCube( envMap, vec3( flipEnvMap * vWorldDirection.x, vWorldDirection.yz ) );
	#elif defined( ENVMAP_TYPE_CUBE_UV )
		vec4 texColor = textureCubeUV( envMap, vWorldDirection, backgroundBlurriness );
	#else
		vec4 texColor = vec4( 0.0, 0.0, 0.0, 1.0 );
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`, kT = `varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`, BT = `uniform samplerCube tCube;
uniform float tFlip;
uniform float opacity;
varying vec3 vWorldDirection;
void main() {
	vec4 texColor = textureCube( tCube, vec3( tFlip * vWorldDirection.x, vWorldDirection.yz ) );
	gl_FragColor = texColor;
	gl_FragColor.a *= opacity;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`, zT = `#include <common>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
varying vec2 vHighPrecisionZW;
void main() {
	#include <uv_vertex>
	#include <skinbase_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vHighPrecisionZW = gl_Position.zw;
}`, HT = `#if DEPTH_PACKING == 3200
	uniform float opacity;
#endif
#include <common>
#include <packing>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
varying vec2 vHighPrecisionZW;
void main() {
	#include <clipping_planes_fragment>
	vec4 diffuseColor = vec4( 1.0 );
	#if DEPTH_PACKING == 3200
		diffuseColor.a = opacity;
	#endif
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <logdepthbuf_fragment>
	float fragCoordZ = 0.5 * vHighPrecisionZW[0] / vHighPrecisionZW[1] + 0.5;
	#if DEPTH_PACKING == 3200
		gl_FragColor = vec4( vec3( 1.0 - fragCoordZ ), opacity );
	#elif DEPTH_PACKING == 3201
		gl_FragColor = packDepthToRGBA( fragCoordZ );
	#endif
}`, GT = `#define DISTANCE
varying vec3 vWorldPosition;
#include <common>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <skinbase_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <worldpos_vertex>
	#include <clipping_planes_vertex>
	vWorldPosition = worldPosition.xyz;
}`, VT = `#define DISTANCE
uniform vec3 referencePosition;
uniform float nearDistance;
uniform float farDistance;
varying vec3 vWorldPosition;
#include <common>
#include <packing>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <clipping_planes_pars_fragment>
void main () {
	#include <clipping_planes_fragment>
	vec4 diffuseColor = vec4( 1.0 );
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	float dist = length( vWorldPosition - referencePosition );
	dist = ( dist - nearDistance ) / ( farDistance - nearDistance );
	dist = saturate( dist );
	gl_FragColor = packDepthToRGBA( dist );
}`, WT = `varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
}`, jT = `uniform sampler2D tEquirect;
varying vec3 vWorldDirection;
#include <common>
void main() {
	vec3 direction = normalize( vWorldDirection );
	vec2 sampleUV = equirectUv( direction );
	gl_FragColor = texture2D( tEquirect, sampleUV );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`, XT = `uniform float scale;
attribute float lineDistance;
varying float vLineDistance;
#include <common>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	vLineDistance = scale * lineDistance;
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`, $T = `uniform vec3 diffuse;
uniform float opacity;
uniform float dashSize;
uniform float totalSize;
varying float vLineDistance;
#include <common>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	#include <clipping_planes_fragment>
	if ( mod( vLineDistance, totalSize ) > dashSize ) {
		discard;
	}
	vec3 outgoingLight = vec3( 0.0 );
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`, qT = `#include <common>
#include <uv_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphcolor_vertex>
	#if defined ( USE_ENVMAP ) || defined ( USE_SKINNING )
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinbase_vertex>
		#include <skinnormal_vertex>
		#include <defaultnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <fog_vertex>
}`, YT = `uniform vec3 diffuse;
uniform float opacity;
#ifndef FLAT_SHADED
	varying vec3 vNormal;
#endif
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <fog_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	#include <clipping_planes_fragment>
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		reflectedLight.indirectDiffuse += lightMapTexel.rgb * lightMapIntensity * RECIPROCAL_PI;
	#else
		reflectedLight.indirectDiffuse += vec3( 1.0 );
	#endif
	#include <aomap_fragment>
	reflectedLight.indirectDiffuse *= diffuseColor.rgb;
	vec3 outgoingLight = reflectedLight.indirectDiffuse;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`, KT = `#define LAMBERT
varying vec3 vViewPosition;
#include <common>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphcolor_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`, ZT = `#define LAMBERT
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <packing>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_lambert_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	#include <clipping_planes_fragment>
	vec4 diffuseColor = vec4( diffuse, opacity );
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_lambert_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`, JT = `#define MATCAP
varying vec3 vViewPosition;
#include <common>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <displacementmap_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphcolor_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
	vViewPosition = - mvPosition.xyz;
}`, QT = `#define MATCAP
uniform vec3 diffuse;
uniform float opacity;
uniform sampler2D matcap;
varying vec3 vViewPosition;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	#include <clipping_planes_fragment>
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	vec3 viewDir = normalize( vViewPosition );
	vec3 x = normalize( vec3( viewDir.z, 0.0, - viewDir.x ) );
	vec3 y = cross( viewDir, x );
	vec2 uv = vec2( dot( x, normal ), dot( y, normal ) ) * 0.495 + 0.5;
	#ifdef USE_MATCAP
		vec4 matcapColor = texture2D( matcap, uv );
	#else
		vec4 matcapColor = vec4( vec3( mix( 0.2, 0.8, uv.y ) ), 1.0 );
	#endif
	vec3 outgoingLight = diffuseColor.rgb * matcapColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`, e1 = `#define NORMAL
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <common>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	vViewPosition = - mvPosition.xyz;
#endif
}`, t1 = `#define NORMAL
uniform float opacity;
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <packing>
#include <uv_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	gl_FragColor = vec4( packNormalToRGB( normal ), opacity );
	#ifdef OPAQUE
		gl_FragColor.a = 1.0;
	#endif
}`, n1 = `#define PHONG
varying vec3 vViewPosition;
#include <common>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphcolor_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`, i1 = `#define PHONG
uniform vec3 diffuse;
uniform vec3 emissive;
uniform vec3 specular;
uniform float shininess;
uniform float opacity;
#include <common>
#include <packing>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_phong_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	#include <clipping_planes_fragment>
	vec4 diffuseColor = vec4( diffuse, opacity );
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_phong_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + reflectedLight.directSpecular + reflectedLight.indirectSpecular + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`, s1 = `#define STANDARD
varying vec3 vViewPosition;
#ifdef USE_TRANSMISSION
	varying vec3 vWorldPosition;
#endif
#include <common>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphcolor_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
#ifdef USE_TRANSMISSION
	vWorldPosition = worldPosition.xyz;
#endif
}`, r1 = `#define STANDARD
#ifdef PHYSICAL
	#define IOR
	#define USE_SPECULAR
#endif
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float roughness;
uniform float metalness;
uniform float opacity;
#ifdef IOR
	uniform float ior;
#endif
#ifdef USE_SPECULAR
	uniform float specularIntensity;
	uniform vec3 specularColor;
	#ifdef USE_SPECULAR_COLORMAP
		uniform sampler2D specularColorMap;
	#endif
	#ifdef USE_SPECULAR_INTENSITYMAP
		uniform sampler2D specularIntensityMap;
	#endif
#endif
#ifdef USE_CLEARCOAT
	uniform float clearcoat;
	uniform float clearcoatRoughness;
#endif
#ifdef USE_IRIDESCENCE
	uniform float iridescence;
	uniform float iridescenceIOR;
	uniform float iridescenceThicknessMinimum;
	uniform float iridescenceThicknessMaximum;
#endif
#ifdef USE_SHEEN
	uniform vec3 sheenColor;
	uniform float sheenRoughness;
	#ifdef USE_SHEEN_COLORMAP
		uniform sampler2D sheenColorMap;
	#endif
	#ifdef USE_SHEEN_ROUGHNESSMAP
		uniform sampler2D sheenRoughnessMap;
	#endif
#endif
#ifdef USE_ANISOTROPY
	uniform vec2 anisotropyVector;
	#ifdef USE_ANISOTROPYMAP
		uniform sampler2D anisotropyMap;
	#endif
#endif
varying vec3 vViewPosition;
#include <common>
#include <packing>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <iridescence_fragment>
#include <cube_uv_reflection_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_physical_pars_fragment>
#include <transmission_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <clearcoat_pars_fragment>
#include <iridescence_pars_fragment>
#include <roughnessmap_pars_fragment>
#include <metalnessmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	#include <clipping_planes_fragment>
	vec4 diffuseColor = vec4( diffuse, opacity );
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <roughnessmap_fragment>
	#include <metalnessmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <clearcoat_normal_fragment_begin>
	#include <clearcoat_normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_physical_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 totalDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
	vec3 totalSpecular = reflectedLight.directSpecular + reflectedLight.indirectSpecular;
	#include <transmission_fragment>
	vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;
	#ifdef USE_SHEEN
		float sheenEnergyComp = 1.0 - 0.157 * max3( material.sheenColor );
		outgoingLight = outgoingLight * sheenEnergyComp + sheenSpecular;
	#endif
	#ifdef USE_CLEARCOAT
		float dotNVcc = saturate( dot( geometry.clearcoatNormal, geometry.viewDir ) );
		vec3 Fcc = F_Schlick( material.clearcoatF0, material.clearcoatF90, dotNVcc );
		outgoingLight = outgoingLight * ( 1.0 - material.clearcoat * Fcc ) + clearcoatSpecular * material.clearcoat;
	#endif
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`, a1 = `#define TOON
varying vec3 vViewPosition;
#include <common>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphcolor_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`, o1 = `#define TOON
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <packing>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <gradientmap_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_toon_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	#include <clipping_planes_fragment>
	vec4 diffuseColor = vec4( diffuse, opacity );
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_toon_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`, l1 = `uniform float size;
uniform float scale;
#include <common>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
#ifdef USE_POINTS_UV
	varying vec2 vUv;
	uniform mat3 uvTransform;
#endif
void main() {
	#ifdef USE_POINTS_UV
		vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	#endif
	#include <color_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	gl_PointSize = size;
	#ifdef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) gl_PointSize *= ( scale / - mvPosition.z );
	#endif
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <fog_vertex>
}`, c1 = `uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <color_pars_fragment>
#include <map_particle_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <logdepthbuf_fragment>
	#include <map_particle_fragment>
	#include <color_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`, u1 = `#include <common>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <shadowmap_pars_vertex>
void main() {
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`, f1 = `uniform vec3 color;
uniform float opacity;
#include <common>
#include <packing>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <logdepthbuf_pars_fragment>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
void main() {
	#include <logdepthbuf_fragment>
	gl_FragColor = vec4( color, opacity * ( 1.0 - getShadowMask() ) );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
}`, h1 = `uniform float rotation;
uniform vec2 center;
#include <common>
#include <uv_pars_vertex>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	vec4 mvPosition = modelViewMatrix * vec4( 0.0, 0.0, 0.0, 1.0 );
	vec2 scale;
	scale.x = length( vec3( modelMatrix[ 0 ].x, modelMatrix[ 0 ].y, modelMatrix[ 0 ].z ) );
	scale.y = length( vec3( modelMatrix[ 1 ].x, modelMatrix[ 1 ].y, modelMatrix[ 1 ].z ) );
	#ifndef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) scale *= - mvPosition.z;
	#endif
	vec2 alignedPosition = ( position.xy - ( center - vec2( 0.5 ) ) ) * scale;
	vec2 rotatedPosition;
	rotatedPosition.x = cos( rotation ) * alignedPosition.x - sin( rotation ) * alignedPosition.y;
	rotatedPosition.y = sin( rotation ) * alignedPosition.x + cos( rotation ) * alignedPosition.y;
	mvPosition.xy += rotatedPosition;
	gl_Position = projectionMatrix * mvPosition;
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`, d1 = `uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
}`, Qe = {
  alphahash_fragment: FS,
  alphahash_pars_fragment: kS,
  alphamap_fragment: BS,
  alphamap_pars_fragment: zS,
  alphatest_fragment: HS,
  alphatest_pars_fragment: GS,
  aomap_fragment: VS,
  aomap_pars_fragment: WS,
  begin_vertex: jS,
  beginnormal_vertex: XS,
  bsdfs: $S,
  iridescence_fragment: qS,
  bumpmap_pars_fragment: YS,
  clipping_planes_fragment: KS,
  clipping_planes_pars_fragment: ZS,
  clipping_planes_pars_vertex: JS,
  clipping_planes_vertex: QS,
  color_fragment: eE,
  color_pars_fragment: tE,
  color_pars_vertex: nE,
  color_vertex: iE,
  common: sE,
  cube_uv_reflection_fragment: rE,
  defaultnormal_vertex: aE,
  displacementmap_pars_vertex: oE,
  displacementmap_vertex: lE,
  emissivemap_fragment: cE,
  emissivemap_pars_fragment: uE,
  colorspace_fragment: fE,
  colorspace_pars_fragment: hE,
  envmap_fragment: dE,
  envmap_common_pars_fragment: pE,
  envmap_pars_fragment: mE,
  envmap_pars_vertex: gE,
  envmap_physical_pars_fragment: RE,
  envmap_vertex: _E,
  fog_vertex: vE,
  fog_pars_vertex: xE,
  fog_fragment: yE,
  fog_pars_fragment: ME,
  gradientmap_pars_fragment: bE,
  lightmap_fragment: SE,
  lightmap_pars_fragment: EE,
  lights_lambert_fragment: TE,
  lights_lambert_pars_fragment: AE,
  lights_pars_begin: wE,
  lights_toon_fragment: CE,
  lights_toon_pars_fragment: PE,
  lights_phong_fragment: LE,
  lights_phong_pars_fragment: DE,
  lights_physical_fragment: IE,
  lights_physical_pars_fragment: UE,
  lights_fragment_begin: OE,
  lights_fragment_maps: NE,
  lights_fragment_end: FE,
  logdepthbuf_fragment: kE,
  logdepthbuf_pars_fragment: BE,
  logdepthbuf_pars_vertex: zE,
  logdepthbuf_vertex: HE,
  map_fragment: GE,
  map_pars_fragment: VE,
  map_particle_fragment: WE,
  map_particle_pars_fragment: jE,
  metalnessmap_fragment: XE,
  metalnessmap_pars_fragment: $E,
  morphcolor_vertex: qE,
  morphnormal_vertex: YE,
  morphtarget_pars_vertex: KE,
  morphtarget_vertex: ZE,
  normal_fragment_begin: JE,
  normal_fragment_maps: QE,
  normal_pars_fragment: eT,
  normal_pars_vertex: tT,
  normal_vertex: nT,
  normalmap_pars_fragment: iT,
  clearcoat_normal_fragment_begin: sT,
  clearcoat_normal_fragment_maps: rT,
  clearcoat_pars_fragment: aT,
  iridescence_pars_fragment: oT,
  opaque_fragment: lT,
  packing: cT,
  premultiplied_alpha_fragment: uT,
  project_vertex: fT,
  dithering_fragment: hT,
  dithering_pars_fragment: dT,
  roughnessmap_fragment: pT,
  roughnessmap_pars_fragment: mT,
  shadowmap_pars_fragment: gT,
  shadowmap_pars_vertex: _T,
  shadowmap_vertex: vT,
  shadowmask_pars_fragment: xT,
  skinbase_vertex: yT,
  skinning_pars_vertex: MT,
  skinning_vertex: bT,
  skinnormal_vertex: ST,
  specularmap_fragment: ET,
  specularmap_pars_fragment: TT,
  tonemapping_fragment: AT,
  tonemapping_pars_fragment: wT,
  transmission_fragment: RT,
  transmission_pars_fragment: CT,
  uv_pars_fragment: PT,
  uv_pars_vertex: LT,
  uv_vertex: DT,
  worldpos_vertex: IT,
  background_vert: UT,
  background_frag: OT,
  backgroundCube_vert: NT,
  backgroundCube_frag: FT,
  cube_vert: kT,
  cube_frag: BT,
  depth_vert: zT,
  depth_frag: HT,
  distanceRGBA_vert: GT,
  distanceRGBA_frag: VT,
  equirect_vert: WT,
  equirect_frag: jT,
  linedashed_vert: XT,
  linedashed_frag: $T,
  meshbasic_vert: qT,
  meshbasic_frag: YT,
  meshlambert_vert: KT,
  meshlambert_frag: ZT,
  meshmatcap_vert: JT,
  meshmatcap_frag: QT,
  meshnormal_vert: e1,
  meshnormal_frag: t1,
  meshphong_vert: n1,
  meshphong_frag: i1,
  meshphysical_vert: s1,
  meshphysical_frag: r1,
  meshtoon_vert: a1,
  meshtoon_frag: o1,
  points_vert: l1,
  points_frag: c1,
  shadow_vert: u1,
  shadow_frag: f1,
  sprite_vert: h1,
  sprite_frag: d1
}, Ie = {
  common: {
    diffuse: { value: /* @__PURE__ */ new rt(16777215) },
    opacity: { value: 1 },
    map: { value: null },
    mapTransform: { value: /* @__PURE__ */ new et() },
    alphaMap: { value: null },
    alphaMapTransform: { value: /* @__PURE__ */ new et() },
    alphaTest: { value: 0 }
  },
  specularmap: {
    specularMap: { value: null },
    specularMapTransform: { value: /* @__PURE__ */ new et() }
  },
  envmap: {
    envMap: { value: null },
    flipEnvMap: { value: -1 },
    reflectivity: { value: 1 },
    // basic, lambert, phong
    ior: { value: 1.5 },
    // physical
    refractionRatio: { value: 0.98 }
    // basic, lambert, phong
  },
  aomap: {
    aoMap: { value: null },
    aoMapIntensity: { value: 1 },
    aoMapTransform: { value: /* @__PURE__ */ new et() }
  },
  lightmap: {
    lightMap: { value: null },
    lightMapIntensity: { value: 1 },
    lightMapTransform: { value: /* @__PURE__ */ new et() }
  },
  bumpmap: {
    bumpMap: { value: null },
    bumpMapTransform: { value: /* @__PURE__ */ new et() },
    bumpScale: { value: 1 }
  },
  normalmap: {
    normalMap: { value: null },
    normalMapTransform: { value: /* @__PURE__ */ new et() },
    normalScale: { value: /* @__PURE__ */ new He(1, 1) }
  },
  displacementmap: {
    displacementMap: { value: null },
    displacementMapTransform: { value: /* @__PURE__ */ new et() },
    displacementScale: { value: 1 },
    displacementBias: { value: 0 }
  },
  emissivemap: {
    emissiveMap: { value: null },
    emissiveMapTransform: { value: /* @__PURE__ */ new et() }
  },
  metalnessmap: {
    metalnessMap: { value: null },
    metalnessMapTransform: { value: /* @__PURE__ */ new et() }
  },
  roughnessmap: {
    roughnessMap: { value: null },
    roughnessMapTransform: { value: /* @__PURE__ */ new et() }
  },
  gradientmap: {
    gradientMap: { value: null }
  },
  fog: {
    fogDensity: { value: 25e-5 },
    fogNear: { value: 1 },
    fogFar: { value: 2e3 },
    fogColor: { value: /* @__PURE__ */ new rt(16777215) }
  },
  lights: {
    ambientLightColor: { value: [] },
    lightProbe: { value: [] },
    directionalLights: { value: [], properties: {
      direction: {},
      color: {}
    } },
    directionalLightShadows: { value: [], properties: {
      shadowBias: {},
      shadowNormalBias: {},
      shadowRadius: {},
      shadowMapSize: {}
    } },
    directionalShadowMap: { value: [] },
    directionalShadowMatrix: { value: [] },
    spotLights: { value: [], properties: {
      color: {},
      position: {},
      direction: {},
      distance: {},
      coneCos: {},
      penumbraCos: {},
      decay: {}
    } },
    spotLightShadows: { value: [], properties: {
      shadowBias: {},
      shadowNormalBias: {},
      shadowRadius: {},
      shadowMapSize: {}
    } },
    spotLightMap: { value: [] },
    spotShadowMap: { value: [] },
    spotLightMatrix: { value: [] },
    pointLights: { value: [], properties: {
      color: {},
      position: {},
      decay: {},
      distance: {}
    } },
    pointLightShadows: { value: [], properties: {
      shadowBias: {},
      shadowNormalBias: {},
      shadowRadius: {},
      shadowMapSize: {},
      shadowCameraNear: {},
      shadowCameraFar: {}
    } },
    pointShadowMap: { value: [] },
    pointShadowMatrix: { value: [] },
    hemisphereLights: { value: [], properties: {
      direction: {},
      skyColor: {},
      groundColor: {}
    } },
    // TODO (abelnation): RectAreaLight BRDF data needs to be moved from example to main src
    rectAreaLights: { value: [], properties: {
      color: {},
      position: {},
      width: {},
      height: {}
    } },
    ltc_1: { value: null },
    ltc_2: { value: null }
  },
  points: {
    diffuse: { value: /* @__PURE__ */ new rt(16777215) },
    opacity: { value: 1 },
    size: { value: 1 },
    scale: { value: 1 },
    map: { value: null },
    alphaMap: { value: null },
    alphaMapTransform: { value: /* @__PURE__ */ new et() },
    alphaTest: { value: 0 },
    uvTransform: { value: /* @__PURE__ */ new et() }
  },
  sprite: {
    diffuse: { value: /* @__PURE__ */ new rt(16777215) },
    opacity: { value: 1 },
    center: { value: /* @__PURE__ */ new He(0.5, 0.5) },
    rotation: { value: 0 },
    map: { value: null },
    mapTransform: { value: /* @__PURE__ */ new et() },
    alphaMap: { value: null },
    alphaMapTransform: { value: /* @__PURE__ */ new et() },
    alphaTest: { value: 0 }
  }
}, kn = {
  basic: {
    uniforms: /* @__PURE__ */ Jt([
      Ie.common,
      Ie.specularmap,
      Ie.envmap,
      Ie.aomap,
      Ie.lightmap,
      Ie.fog
    ]),
    vertexShader: Qe.meshbasic_vert,
    fragmentShader: Qe.meshbasic_frag
  },
  lambert: {
    uniforms: /* @__PURE__ */ Jt([
      Ie.common,
      Ie.specularmap,
      Ie.envmap,
      Ie.aomap,
      Ie.lightmap,
      Ie.emissivemap,
      Ie.bumpmap,
      Ie.normalmap,
      Ie.displacementmap,
      Ie.fog,
      Ie.lights,
      {
        emissive: { value: /* @__PURE__ */ new rt(0) }
      }
    ]),
    vertexShader: Qe.meshlambert_vert,
    fragmentShader: Qe.meshlambert_frag
  },
  phong: {
    uniforms: /* @__PURE__ */ Jt([
      Ie.common,
      Ie.specularmap,
      Ie.envmap,
      Ie.aomap,
      Ie.lightmap,
      Ie.emissivemap,
      Ie.bumpmap,
      Ie.normalmap,
      Ie.displacementmap,
      Ie.fog,
      Ie.lights,
      {
        emissive: { value: /* @__PURE__ */ new rt(0) },
        specular: { value: /* @__PURE__ */ new rt(1118481) },
        shininess: { value: 30 }
      }
    ]),
    vertexShader: Qe.meshphong_vert,
    fragmentShader: Qe.meshphong_frag
  },
  standard: {
    uniforms: /* @__PURE__ */ Jt([
      Ie.common,
      Ie.envmap,
      Ie.aomap,
      Ie.lightmap,
      Ie.emissivemap,
      Ie.bumpmap,
      Ie.normalmap,
      Ie.displacementmap,
      Ie.roughnessmap,
      Ie.metalnessmap,
      Ie.fog,
      Ie.lights,
      {
        emissive: { value: /* @__PURE__ */ new rt(0) },
        roughness: { value: 1 },
        metalness: { value: 0 },
        envMapIntensity: { value: 1 }
        // temporary
      }
    ]),
    vertexShader: Qe.meshphysical_vert,
    fragmentShader: Qe.meshphysical_frag
  },
  toon: {
    uniforms: /* @__PURE__ */ Jt([
      Ie.common,
      Ie.aomap,
      Ie.lightmap,
      Ie.emissivemap,
      Ie.bumpmap,
      Ie.normalmap,
      Ie.displacementmap,
      Ie.gradientmap,
      Ie.fog,
      Ie.lights,
      {
        emissive: { value: /* @__PURE__ */ new rt(0) }
      }
    ]),
    vertexShader: Qe.meshtoon_vert,
    fragmentShader: Qe.meshtoon_frag
  },
  matcap: {
    uniforms: /* @__PURE__ */ Jt([
      Ie.common,
      Ie.bumpmap,
      Ie.normalmap,
      Ie.displacementmap,
      Ie.fog,
      {
        matcap: { value: null }
      }
    ]),
    vertexShader: Qe.meshmatcap_vert,
    fragmentShader: Qe.meshmatcap_frag
  },
  points: {
    uniforms: /* @__PURE__ */ Jt([
      Ie.points,
      Ie.fog
    ]),
    vertexShader: Qe.points_vert,
    fragmentShader: Qe.points_frag
  },
  dashed: {
    uniforms: /* @__PURE__ */ Jt([
      Ie.common,
      Ie.fog,
      {
        scale: { value: 1 },
        dashSize: { value: 1 },
        totalSize: { value: 2 }
      }
    ]),
    vertexShader: Qe.linedashed_vert,
    fragmentShader: Qe.linedashed_frag
  },
  depth: {
    uniforms: /* @__PURE__ */ Jt([
      Ie.common,
      Ie.displacementmap
    ]),
    vertexShader: Qe.depth_vert,
    fragmentShader: Qe.depth_frag
  },
  normal: {
    uniforms: /* @__PURE__ */ Jt([
      Ie.common,
      Ie.bumpmap,
      Ie.normalmap,
      Ie.displacementmap,
      {
        opacity: { value: 1 }
      }
    ]),
    vertexShader: Qe.meshnormal_vert,
    fragmentShader: Qe.meshnormal_frag
  },
  sprite: {
    uniforms: /* @__PURE__ */ Jt([
      Ie.sprite,
      Ie.fog
    ]),
    vertexShader: Qe.sprite_vert,
    fragmentShader: Qe.sprite_frag
  },
  background: {
    uniforms: {
      uvTransform: { value: /* @__PURE__ */ new et() },
      t2D: { value: null },
      backgroundIntensity: { value: 1 }
    },
    vertexShader: Qe.background_vert,
    fragmentShader: Qe.background_frag
  },
  backgroundCube: {
    uniforms: {
      envMap: { value: null },
      flipEnvMap: { value: -1 },
      backgroundBlurriness: { value: 0 },
      backgroundIntensity: { value: 1 }
    },
    vertexShader: Qe.backgroundCube_vert,
    fragmentShader: Qe.backgroundCube_frag
  },
  cube: {
    uniforms: {
      tCube: { value: null },
      tFlip: { value: -1 },
      opacity: { value: 1 }
    },
    vertexShader: Qe.cube_vert,
    fragmentShader: Qe.cube_frag
  },
  equirect: {
    uniforms: {
      tEquirect: { value: null }
    },
    vertexShader: Qe.equirect_vert,
    fragmentShader: Qe.equirect_frag
  },
  distanceRGBA: {
    uniforms: /* @__PURE__ */ Jt([
      Ie.common,
      Ie.displacementmap,
      {
        referencePosition: { value: /* @__PURE__ */ new H() },
        nearDistance: { value: 1 },
        farDistance: { value: 1e3 }
      }
    ]),
    vertexShader: Qe.distanceRGBA_vert,
    fragmentShader: Qe.distanceRGBA_frag
  },
  shadow: {
    uniforms: /* @__PURE__ */ Jt([
      Ie.lights,
      Ie.fog,
      {
        color: { value: /* @__PURE__ */ new rt(0) },
        opacity: { value: 1 }
      }
    ]),
    vertexShader: Qe.shadow_vert,
    fragmentShader: Qe.shadow_frag
  }
};
kn.physical = {
  uniforms: /* @__PURE__ */ Jt([
    kn.standard.uniforms,
    {
      clearcoat: { value: 0 },
      clearcoatMap: { value: null },
      clearcoatMapTransform: { value: /* @__PURE__ */ new et() },
      clearcoatNormalMap: { value: null },
      clearcoatNormalMapTransform: { value: /* @__PURE__ */ new et() },
      clearcoatNormalScale: { value: /* @__PURE__ */ new He(1, 1) },
      clearcoatRoughness: { value: 0 },
      clearcoatRoughnessMap: { value: null },
      clearcoatRoughnessMapTransform: { value: /* @__PURE__ */ new et() },
      iridescence: { value: 0 },
      iridescenceMap: { value: null },
      iridescenceMapTransform: { value: /* @__PURE__ */ new et() },
      iridescenceIOR: { value: 1.3 },
      iridescenceThicknessMinimum: { value: 100 },
      iridescenceThicknessMaximum: { value: 400 },
      iridescenceThicknessMap: { value: null },
      iridescenceThicknessMapTransform: { value: /* @__PURE__ */ new et() },
      sheen: { value: 0 },
      sheenColor: { value: /* @__PURE__ */ new rt(0) },
      sheenColorMap: { value: null },
      sheenColorMapTransform: { value: /* @__PURE__ */ new et() },
      sheenRoughness: { value: 1 },
      sheenRoughnessMap: { value: null },
      sheenRoughnessMapTransform: { value: /* @__PURE__ */ new et() },
      transmission: { value: 0 },
      transmissionMap: { value: null },
      transmissionMapTransform: { value: /* @__PURE__ */ new et() },
      transmissionSamplerSize: { value: /* @__PURE__ */ new He() },
      transmissionSamplerMap: { value: null },
      thickness: { value: 0 },
      thicknessMap: { value: null },
      thicknessMapTransform: { value: /* @__PURE__ */ new et() },
      attenuationDistance: { value: 0 },
      attenuationColor: { value: /* @__PURE__ */ new rt(0) },
      specularColor: { value: /* @__PURE__ */ new rt(1, 1, 1) },
      specularColorMap: { value: null },
      specularColorMapTransform: { value: /* @__PURE__ */ new et() },
      specularIntensity: { value: 1 },
      specularIntensityMap: { value: null },
      specularIntensityMapTransform: { value: /* @__PURE__ */ new et() },
      anisotropyVector: { value: /* @__PURE__ */ new He() },
      anisotropyMap: { value: null },
      anisotropyMapTransform: { value: /* @__PURE__ */ new et() }
    }
  ]),
  vertexShader: Qe.meshphysical_vert,
  fragmentShader: Qe.meshphysical_frag
};
const _a = { r: 0, b: 0, g: 0 };
function p1(n, e, t, i, s, r, o) {
  const a = new rt(0);
  let l = r === !0 ? 0 : 1, c, u, f = null, h = 0, m = null;
  function x(d, p) {
    let y = !1, g = p.isScene === !0 ? p.background : null;
    g && g.isTexture && (g = (p.backgroundBlurriness > 0 ? t : e).get(g)), g === null ? _(a, l) : g && g.isColor && (_(g, 1), y = !0);
    const T = n.xr.getEnvironmentBlendMode();
    T === "additive" ? i.buffers.color.setClear(0, 0, 0, 1, o) : T === "alpha-blend" && i.buffers.color.setClear(0, 0, 0, 0, o), (n.autoClear || y) && n.clear(n.autoClearColor, n.autoClearDepth, n.autoClearStencil), g && (g.isCubeTexture || g.mapping === co) ? (u === void 0 && (u = new mt(
      new Et(1, 1, 1),
      new vi({
        name: "BackgroundCubeMaterial",
        uniforms: Qs(kn.backgroundCube.uniforms),
        vertexShader: kn.backgroundCube.vertexShader,
        fragmentShader: kn.backgroundCube.fragmentShader,
        side: rn,
        depthTest: !1,
        depthWrite: !1,
        fog: !1
      })
    ), u.geometry.deleteAttribute("normal"), u.geometry.deleteAttribute("uv"), u.onBeforeRender = function(P, D, A) {
      this.matrixWorld.copyPosition(A.matrixWorld);
    }, Object.defineProperty(u.material, "envMap", {
      get: function() {
        return this.uniforms.envMap.value;
      }
    }), s.update(u)), u.material.uniforms.envMap.value = g, u.material.uniforms.flipEnvMap.value = g.isCubeTexture && g.isRenderTargetTexture === !1 ? -1 : 1, u.material.uniforms.backgroundBlurriness.value = p.backgroundBlurriness, u.material.uniforms.backgroundIntensity.value = p.backgroundIntensity, u.material.toneMapped = g.colorSpace !== _t, (f !== g || h !== g.version || m !== n.toneMapping) && (u.material.needsUpdate = !0, f = g, h = g.version, m = n.toneMapping), u.layers.enableAll(), d.unshift(u, u.geometry, u.material, 0, 0, null)) : g && g.isTexture && (c === void 0 && (c = new mt(
      new yc(2, 2),
      new vi({
        name: "BackgroundMaterial",
        uniforms: Qs(kn.background.uniforms),
        vertexShader: kn.background.vertexShader,
        fragmentShader: kn.background.fragmentShader,
        side: Vn,
        depthTest: !1,
        depthWrite: !1,
        fog: !1
      })
    ), c.geometry.deleteAttribute("normal"), Object.defineProperty(c.material, "map", {
      get: function() {
        return this.uniforms.t2D.value;
      }
    }), s.update(c)), c.material.uniforms.t2D.value = g, c.material.uniforms.backgroundIntensity.value = p.backgroundIntensity, c.material.toneMapped = g.colorSpace !== _t, g.matrixAutoUpdate === !0 && g.updateMatrix(), c.material.uniforms.uvTransform.value.copy(g.matrix), (f !== g || h !== g.version || m !== n.toneMapping) && (c.material.needsUpdate = !0, f = g, h = g.version, m = n.toneMapping), c.layers.enableAll(), d.unshift(c, c.geometry, c.material, 0, 0, null));
  }
  function _(d, p) {
    d.getRGB(_a, Jd(n)), i.buffers.color.setClear(_a.r, _a.g, _a.b, p, o);
  }
  return {
    getClearColor: function() {
      return a;
    },
    setClearColor: function(d, p = 1) {
      a.set(d), l = p, _(a, l);
    },
    getClearAlpha: function() {
      return l;
    },
    setClearAlpha: function(d) {
      l = d, _(a, l);
    },
    render: x
  };
}
function m1(n, e, t, i) {
  const s = n.getParameter(n.MAX_VERTEX_ATTRIBS), r = i.isWebGL2 ? null : e.get("OES_vertex_array_object"), o = i.isWebGL2 || r !== null, a = {}, l = d(null);
  let c = l, u = !1;
  function f(V, X, oe, W, Z) {
    let me = !1;
    if (o) {
      const be = _(W, oe, X);
      c !== be && (c = be, m(c.object)), me = p(V, W, oe, Z), me && y(V, W, oe, Z);
    } else {
      const be = X.wireframe === !0;
      (c.geometry !== W.id || c.program !== oe.id || c.wireframe !== be) && (c.geometry = W.id, c.program = oe.id, c.wireframe = be, me = !0);
    }
    Z !== null && t.update(Z, n.ELEMENT_ARRAY_BUFFER), (me || u) && (u = !1, G(V, X, oe, W), Z !== null && n.bindBuffer(n.ELEMENT_ARRAY_BUFFER, t.get(Z).buffer));
  }
  function h() {
    return i.isWebGL2 ? n.createVertexArray() : r.createVertexArrayOES();
  }
  function m(V) {
    return i.isWebGL2 ? n.bindVertexArray(V) : r.bindVertexArrayOES(V);
  }
  function x(V) {
    return i.isWebGL2 ? n.deleteVertexArray(V) : r.deleteVertexArrayOES(V);
  }
  function _(V, X, oe) {
    const W = oe.wireframe === !0;
    let Z = a[V.id];
    Z === void 0 && (Z = {}, a[V.id] = Z);
    let me = Z[X.id];
    me === void 0 && (me = {}, Z[X.id] = me);
    let be = me[W];
    return be === void 0 && (be = d(h()), me[W] = be), be;
  }
  function d(V) {
    const X = [], oe = [], W = [];
    for (let Z = 0; Z < s; Z++)
      X[Z] = 0, oe[Z] = 0, W[Z] = 0;
    return {
      // for backward compatibility on non-VAO support browser
      geometry: null,
      program: null,
      wireframe: !1,
      newAttributes: X,
      enabledAttributes: oe,
      attributeDivisors: W,
      object: V,
      attributes: {},
      index: null
    };
  }
  function p(V, X, oe, W) {
    const Z = c.attributes, me = X.attributes;
    let be = 0;
    const $ = oe.getAttributes();
    for (const N in $)
      if ($[N].location >= 0) {
        const _e = Z[N];
        let we = me[N];
        if (we === void 0 && (N === "instanceMatrix" && V.instanceMatrix && (we = V.instanceMatrix), N === "instanceColor" && V.instanceColor && (we = V.instanceColor)), _e === void 0 || _e.attribute !== we || we && _e.data !== we.data) return !0;
        be++;
      }
    return c.attributesNum !== be || c.index !== W;
  }
  function y(V, X, oe, W) {
    const Z = {}, me = X.attributes;
    let be = 0;
    const $ = oe.getAttributes();
    for (const N in $)
      if ($[N].location >= 0) {
        let _e = me[N];
        _e === void 0 && (N === "instanceMatrix" && V.instanceMatrix && (_e = V.instanceMatrix), N === "instanceColor" && V.instanceColor && (_e = V.instanceColor));
        const we = {};
        we.attribute = _e, _e && _e.data && (we.data = _e.data), Z[N] = we, be++;
      }
    c.attributes = Z, c.attributesNum = be, c.index = W;
  }
  function g() {
    const V = c.newAttributes;
    for (let X = 0, oe = V.length; X < oe; X++)
      V[X] = 0;
  }
  function T(V) {
    P(V, 0);
  }
  function P(V, X) {
    const oe = c.newAttributes, W = c.enabledAttributes, Z = c.attributeDivisors;
    oe[V] = 1, W[V] === 0 && (n.enableVertexAttribArray(V), W[V] = 1), Z[V] !== X && ((i.isWebGL2 ? n : e.get("ANGLE_instanced_arrays"))[i.isWebGL2 ? "vertexAttribDivisor" : "vertexAttribDivisorANGLE"](V, X), Z[V] = X);
  }
  function D() {
    const V = c.newAttributes, X = c.enabledAttributes;
    for (let oe = 0, W = X.length; oe < W; oe++)
      X[oe] !== V[oe] && (n.disableVertexAttribArray(oe), X[oe] = 0);
  }
  function A(V, X, oe, W, Z, me, be) {
    be === !0 ? n.vertexAttribIPointer(V, X, oe, Z, me) : n.vertexAttribPointer(V, X, oe, W, Z, me);
  }
  function G(V, X, oe, W) {
    if (i.isWebGL2 === !1 && (V.isInstancedMesh || W.isInstancedBufferGeometry) && e.get("ANGLE_instanced_arrays") === null)
      return;
    g();
    const Z = W.attributes, me = oe.getAttributes(), be = X.defaultAttributeValues;
    for (const $ in me) {
      const N = me[$];
      if (N.location >= 0) {
        let te = Z[$];
        if (te === void 0 && ($ === "instanceMatrix" && V.instanceMatrix && (te = V.instanceMatrix), $ === "instanceColor" && V.instanceColor && (te = V.instanceColor)), te !== void 0) {
          const _e = te.normalized, we = te.itemSize, Ue = t.get(te);
          if (Ue === void 0) continue;
          const z = Ue.buffer, ae = Ue.type, le = Ue.bytesPerElement, Re = i.isWebGL2 === !0 && (ae === n.INT || ae === n.UNSIGNED_INT || te.gpuType === Ud);
          if (te.isInterleavedBufferAttribute) {
            const Pe = te.data, v = Pe.stride, I = te.offset;
            if (Pe.isInstancedInterleavedBuffer) {
              for (let O = 0; O < N.locationSize; O++)
                P(N.location + O, Pe.meshPerAttribute);
              V.isInstancedMesh !== !0 && W._maxInstanceCount === void 0 && (W._maxInstanceCount = Pe.meshPerAttribute * Pe.count);
            } else
              for (let O = 0; O < N.locationSize; O++)
                T(N.location + O);
            n.bindBuffer(n.ARRAY_BUFFER, z);
            for (let O = 0; O < N.locationSize; O++)
              A(
                N.location + O,
                we / N.locationSize,
                ae,
                _e,
                v * le,
                (I + we / N.locationSize * O) * le,
                Re
              );
          } else {
            if (te.isInstancedBufferAttribute) {
              for (let Pe = 0; Pe < N.locationSize; Pe++)
                P(N.location + Pe, te.meshPerAttribute);
              V.isInstancedMesh !== !0 && W._maxInstanceCount === void 0 && (W._maxInstanceCount = te.meshPerAttribute * te.count);
            } else
              for (let Pe = 0; Pe < N.locationSize; Pe++)
                T(N.location + Pe);
            n.bindBuffer(n.ARRAY_BUFFER, z);
            for (let Pe = 0; Pe < N.locationSize; Pe++)
              A(
                N.location + Pe,
                we / N.locationSize,
                ae,
                _e,
                we * le,
                we / N.locationSize * Pe * le,
                Re
              );
          }
        } else if (be !== void 0) {
          const _e = be[$];
          if (_e !== void 0)
            switch (_e.length) {
              case 2:
                n.vertexAttrib2fv(N.location, _e);
                break;
              case 3:
                n.vertexAttrib3fv(N.location, _e);
                break;
              case 4:
                n.vertexAttrib4fv(N.location, _e);
                break;
              default:
                n.vertexAttrib1fv(N.location, _e);
            }
        }
      }
    }
    D();
  }
  function S() {
    K();
    for (const V in a) {
      const X = a[V];
      for (const oe in X) {
        const W = X[oe];
        for (const Z in W)
          x(W[Z].object), delete W[Z];
        delete X[oe];
      }
      delete a[V];
    }
  }
  function w(V) {
    if (a[V.id] === void 0) return;
    const X = a[V.id];
    for (const oe in X) {
      const W = X[oe];
      for (const Z in W)
        x(W[Z].object), delete W[Z];
      delete X[oe];
    }
    delete a[V.id];
  }
  function j(V) {
    for (const X in a) {
      const oe = a[X];
      if (oe[V.id] === void 0) continue;
      const W = oe[V.id];
      for (const Z in W)
        x(W[Z].object), delete W[Z];
      delete oe[V.id];
    }
  }
  function K() {
    F(), u = !0, c !== l && (c = l, m(c.object));
  }
  function F() {
    l.geometry = null, l.program = null, l.wireframe = !1;
  }
  return {
    setup: f,
    reset: K,
    resetDefaultState: F,
    dispose: S,
    releaseStatesOfGeometry: w,
    releaseStatesOfProgram: j,
    initAttributes: g,
    enableAttribute: T,
    disableUnusedAttributes: D
  };
}
function g1(n, e, t, i) {
  const s = i.isWebGL2;
  let r;
  function o(c) {
    r = c;
  }
  function a(c, u) {
    n.drawArrays(r, c, u), t.update(u, r, 1);
  }
  function l(c, u, f) {
    if (f === 0) return;
    let h, m;
    if (s)
      h = n, m = "drawArraysInstanced";
    else if (h = e.get("ANGLE_instanced_arrays"), m = "drawArraysInstancedANGLE", h === null) {
      console.error("THREE.WebGLBufferRenderer: using THREE.InstancedBufferGeometry but hardware does not support extension ANGLE_instanced_arrays.");
      return;
    }
    h[m](r, c, u, f), t.update(u, r, f);
  }
  this.setMode = o, this.render = a, this.renderInstances = l;
}
function _1(n, e, t) {
  let i;
  function s() {
    if (i !== void 0) return i;
    if (e.has("EXT_texture_filter_anisotropic") === !0) {
      const A = e.get("EXT_texture_filter_anisotropic");
      i = n.getParameter(A.MAX_TEXTURE_MAX_ANISOTROPY_EXT);
    } else
      i = 0;
    return i;
  }
  function r(A) {
    if (A === "highp") {
      if (n.getShaderPrecisionFormat(n.VERTEX_SHADER, n.HIGH_FLOAT).precision > 0 && n.getShaderPrecisionFormat(n.FRAGMENT_SHADER, n.HIGH_FLOAT).precision > 0)
        return "highp";
      A = "mediump";
    }
    return A === "mediump" && n.getShaderPrecisionFormat(n.VERTEX_SHADER, n.MEDIUM_FLOAT).precision > 0 && n.getShaderPrecisionFormat(n.FRAGMENT_SHADER, n.MEDIUM_FLOAT).precision > 0 ? "mediump" : "lowp";
  }
  const o = typeof WebGL2RenderingContext < "u" && n.constructor.name === "WebGL2RenderingContext";
  let a = t.precision !== void 0 ? t.precision : "highp";
  const l = r(a);
  l !== a && (console.warn("THREE.WebGLRenderer:", a, "not supported, using", l, "instead."), a = l);
  const c = o || e.has("WEBGL_draw_buffers"), u = t.logarithmicDepthBuffer === !0, f = n.getParameter(n.MAX_TEXTURE_IMAGE_UNITS), h = n.getParameter(n.MAX_VERTEX_TEXTURE_IMAGE_UNITS), m = n.getParameter(n.MAX_TEXTURE_SIZE), x = n.getParameter(n.MAX_CUBE_MAP_TEXTURE_SIZE), _ = n.getParameter(n.MAX_VERTEX_ATTRIBS), d = n.getParameter(n.MAX_VERTEX_UNIFORM_VECTORS), p = n.getParameter(n.MAX_VARYING_VECTORS), y = n.getParameter(n.MAX_FRAGMENT_UNIFORM_VECTORS), g = h > 0, T = o || e.has("OES_texture_float"), P = g && T, D = o ? n.getParameter(n.MAX_SAMPLES) : 0;
  return {
    isWebGL2: o,
    drawBuffers: c,
    getMaxAnisotropy: s,
    getMaxPrecision: r,
    precision: a,
    logarithmicDepthBuffer: u,
    maxTextures: f,
    maxVertexTextures: h,
    maxTextureSize: m,
    maxCubemapSize: x,
    maxAttributes: _,
    maxVertexUniforms: d,
    maxVaryings: p,
    maxFragmentUniforms: y,
    vertexTextures: g,
    floatFragmentTextures: T,
    floatVertexTextures: P,
    maxSamples: D
  };
}
function v1(n) {
  const e = this;
  let t = null, i = 0, s = !1, r = !1;
  const o = new Pi(), a = new et(), l = { value: null, needsUpdate: !1 };
  this.uniform = l, this.numPlanes = 0, this.numIntersection = 0, this.init = function(f, h) {
    const m = f.length !== 0 || h || // enable state of previous frame - the clipping code has to
    // run another frame in order to reset the state:
    i !== 0 || s;
    return s = h, i = f.length, m;
  }, this.beginShadows = function() {
    r = !0, u(null);
  }, this.endShadows = function() {
    r = !1;
  }, this.setGlobalState = function(f, h) {
    t = u(f, h, 0);
  }, this.setState = function(f, h, m) {
    const x = f.clippingPlanes, _ = f.clipIntersection, d = f.clipShadows, p = n.get(f);
    if (!s || x === null || x.length === 0 || r && !d)
      r ? u(null) : c();
    else {
      const y = r ? 0 : i, g = y * 4;
      let T = p.clippingState || null;
      l.value = T, T = u(x, h, g, m);
      for (let P = 0; P !== g; ++P)
        T[P] = t[P];
      p.clippingState = T, this.numIntersection = _ ? this.numPlanes : 0, this.numPlanes += y;
    }
  };
  function c() {
    l.value !== t && (l.value = t, l.needsUpdate = i > 0), e.numPlanes = i, e.numIntersection = 0;
  }
  function u(f, h, m, x) {
    const _ = f !== null ? f.length : 0;
    let d = null;
    if (_ !== 0) {
      if (d = l.value, x !== !0 || d === null) {
        const p = m + _ * 4, y = h.matrixWorldInverse;
        a.getNormalMatrix(y), (d === null || d.length < p) && (d = new Float32Array(p));
        for (let g = 0, T = m; g !== _; ++g, T += 4)
          o.copy(f[g]).applyMatrix4(y, a), o.normal.toArray(d, T), d[T + 3] = o.constant;
      }
      l.value = d, l.needsUpdate = !0;
    }
    return e.numPlanes = _, e.numIntersection = 0, d;
  }
}
function x1(n) {
  let e = /* @__PURE__ */ new WeakMap();
  function t(o, a) {
    return a === ja ? o.mapping = Ys : a === zl && (o.mapping = Ks), o;
  }
  function i(o) {
    if (o && o.isTexture && o.isRenderTargetTexture === !1) {
      const a = o.mapping;
      if (a === ja || a === zl)
        if (e.has(o)) {
          const l = e.get(o).texture;
          return t(l, o.mapping);
        } else {
          const l = o.image;
          if (l && l.height > 0) {
            const c = new IS(l.height / 2);
            return c.fromEquirectangularTexture(n, o), e.set(o, c), o.addEventListener("dispose", s), t(c.texture, o.mapping);
          } else
            return null;
        }
    }
    return o;
  }
  function s(o) {
    const a = o.target;
    a.removeEventListener("dispose", s);
    const l = e.get(a);
    l !== void 0 && (e.delete(a), l.dispose());
  }
  function r() {
    e = /* @__PURE__ */ new WeakMap();
  }
  return {
    get: i,
    dispose: r
  };
}
class ip extends ep {
  constructor(e = -1, t = 1, i = 1, s = -1, r = 0.1, o = 2e3) {
    super(), this.isOrthographicCamera = !0, this.type = "OrthographicCamera", this.zoom = 1, this.view = null, this.left = e, this.right = t, this.top = i, this.bottom = s, this.near = r, this.far = o, this.updateProjectionMatrix();
  }
  copy(e, t) {
    return super.copy(e, t), this.left = e.left, this.right = e.right, this.top = e.top, this.bottom = e.bottom, this.near = e.near, this.far = e.far, this.zoom = e.zoom, this.view = e.view === null ? null : Object.assign({}, e.view), this;
  }
  setViewOffset(e, t, i, s, r, o) {
    this.view === null && (this.view = {
      enabled: !0,
      fullWidth: 1,
      fullHeight: 1,
      offsetX: 0,
      offsetY: 0,
      width: 1,
      height: 1
    }), this.view.enabled = !0, this.view.fullWidth = e, this.view.fullHeight = t, this.view.offsetX = i, this.view.offsetY = s, this.view.width = r, this.view.height = o, this.updateProjectionMatrix();
  }
  clearViewOffset() {
    this.view !== null && (this.view.enabled = !1), this.updateProjectionMatrix();
  }
  updateProjectionMatrix() {
    const e = (this.right - this.left) / (2 * this.zoom), t = (this.top - this.bottom) / (2 * this.zoom), i = (this.right + this.left) / 2, s = (this.top + this.bottom) / 2;
    let r = i - e, o = i + e, a = s + t, l = s - t;
    if (this.view !== null && this.view.enabled) {
      const c = (this.right - this.left) / this.view.fullWidth / this.zoom, u = (this.top - this.bottom) / this.view.fullHeight / this.zoom;
      r += c * this.view.offsetX, o = r + c * this.view.width, a -= u * this.view.offsetY, l = a - u * this.view.height;
    }
    this.projectionMatrix.makeOrthographic(r, o, a, l, this.near, this.far, this.coordinateSystem), this.projectionMatrixInverse.copy(this.projectionMatrix).invert();
  }
  toJSON(e) {
    const t = super.toJSON(e);
    return t.object.zoom = this.zoom, t.object.left = this.left, t.object.right = this.right, t.object.top = this.top, t.object.bottom = this.bottom, t.object.near = this.near, t.object.far = this.far, this.view !== null && (t.object.view = Object.assign({}, this.view)), t;
  }
}
const ks = 4, vf = [0.125, 0.215, 0.35, 0.446, 0.526, 0.582], Zi = 20, hl = /* @__PURE__ */ new ip(), xf = /* @__PURE__ */ new rt();
let dl = null;
const Yi = (1 + Math.sqrt(5)) / 2, Cs = 1 / Yi, yf = [
  /* @__PURE__ */ new H(1, 1, 1),
  /* @__PURE__ */ new H(-1, 1, 1),
  /* @__PURE__ */ new H(1, 1, -1),
  /* @__PURE__ */ new H(-1, 1, -1),
  /* @__PURE__ */ new H(0, Yi, Cs),
  /* @__PURE__ */ new H(0, Yi, -Cs),
  /* @__PURE__ */ new H(Cs, 0, Yi),
  /* @__PURE__ */ new H(-Cs, 0, Yi),
  /* @__PURE__ */ new H(Yi, Cs, 0),
  /* @__PURE__ */ new H(-Yi, Cs, 0)
];
class Mf {
  constructor(e) {
    this._renderer = e, this._pingPongRenderTarget = null, this._lodMax = 0, this._cubeSize = 0, this._lodPlanes = [], this._sizeLods = [], this._sigmas = [], this._blurMaterial = null, this._cubemapMaterial = null, this._equirectMaterial = null, this._compileMaterial(this._blurMaterial);
  }
  /**
   * Generates a PMREM from a supplied Scene, which can be faster than using an
   * image if networking bandwidth is low. Optional sigma specifies a blur radius
   * in radians to be applied to the scene before PMREM generation. Optional near
   * and far planes ensure the scene is rendered in its entirety (the cubeCamera
   * is placed at the origin).
   */
  fromScene(e, t = 0, i = 0.1, s = 100) {
    dl = this._renderer.getRenderTarget(), this._setSize(256);
    const r = this._allocateTargets();
    return r.depthBuffer = !0, this._sceneToCubeUV(e, i, s, r), t > 0 && this._blur(r, 0, 0, t), this._applyPMREM(r), this._cleanup(r), r;
  }
  /**
   * Generates a PMREM from an equirectangular texture, which can be either LDR
   * or HDR. The ideal input image size is 1k (1024 x 512),
   * as this matches best with the 256 x 256 cubemap output.
   */
  fromEquirectangular(e, t = null) {
    return this._fromTexture(e, t);
  }
  /**
   * Generates a PMREM from an cubemap texture, which can be either LDR
   * or HDR. The ideal input cube size is 256 x 256,
   * as this matches best with the 256 x 256 cubemap output.
   */
  fromCubemap(e, t = null) {
    return this._fromTexture(e, t);
  }
  /**
   * Pre-compiles the cubemap shader. You can get faster start-up by invoking this method during
   * your texture's network fetch for increased concurrency.
   */
  compileCubemapShader() {
    this._cubemapMaterial === null && (this._cubemapMaterial = Ef(), this._compileMaterial(this._cubemapMaterial));
  }
  /**
   * Pre-compiles the equirectangular shader. You can get faster start-up by invoking this method during
   * your texture's network fetch for increased concurrency.
   */
  compileEquirectangularShader() {
    this._equirectMaterial === null && (this._equirectMaterial = Sf(), this._compileMaterial(this._equirectMaterial));
  }
  /**
   * Disposes of the PMREMGenerator's internal memory. Note that PMREMGenerator is a static class,
   * so you should not need more than one PMREMGenerator object. If you do, calling dispose() on
   * one of them will cause any others to also become unusable.
   */
  dispose() {
    this._dispose(), this._cubemapMaterial !== null && this._cubemapMaterial.dispose(), this._equirectMaterial !== null && this._equirectMaterial.dispose();
  }
  // private interface
  _setSize(e) {
    this._lodMax = Math.floor(Math.log2(e)), this._cubeSize = Math.pow(2, this._lodMax);
  }
  _dispose() {
    this._blurMaterial !== null && this._blurMaterial.dispose(), this._pingPongRenderTarget !== null && this._pingPongRenderTarget.dispose();
    for (let e = 0; e < this._lodPlanes.length; e++)
      this._lodPlanes[e].dispose();
  }
  _cleanup(e) {
    this._renderer.setRenderTarget(dl), e.scissorTest = !1, va(e, 0, 0, e.width, e.height);
  }
  _fromTexture(e, t) {
    e.mapping === Ys || e.mapping === Ks ? this._setSize(e.image.length === 0 ? 16 : e.image[0].width || e.image[0].image.width) : this._setSize(e.image.width / 4), dl = this._renderer.getRenderTarget();
    const i = t || this._allocateTargets();
    return this._textureToCubeUV(e, i), this._applyPMREM(i), this._cleanup(i), i;
  }
  _allocateTargets() {
    const e = 3 * Math.max(this._cubeSize, 112), t = 4 * this._cubeSize, i = {
      magFilter: vn,
      minFilter: vn,
      generateMipmaps: !1,
      type: Zs,
      format: Rn,
      colorSpace: Wn,
      depthBuffer: !1
    }, s = bf(e, t, i);
    if (this._pingPongRenderTarget === null || this._pingPongRenderTarget.width !== e || this._pingPongRenderTarget.height !== t) {
      this._pingPongRenderTarget !== null && this._dispose(), this._pingPongRenderTarget = bf(e, t, i);
      const { _lodMax: r } = this;
      ({ sizeLods: this._sizeLods, lodPlanes: this._lodPlanes, sigmas: this._sigmas } = y1(r)), this._blurMaterial = M1(r, e, t);
    }
    return s;
  }
  _compileMaterial(e) {
    const t = new mt(this._lodPlanes[0], e);
    this._renderer.compile(t, hl);
  }
  _sceneToCubeUV(e, t, i, s) {
    const a = new un(90, 1, t, i), l = [1, -1, 1, 1, 1, 1], c = [1, 1, 1, -1, -1, -1], u = this._renderer, f = u.autoClear, h = u.toneMapping;
    u.getClearColor(xf), u.toneMapping = Oi, u.autoClear = !1;
    const m = new Yd({
      name: "PMREM.Background",
      side: rn,
      depthWrite: !1,
      depthTest: !1
    }), x = new mt(new Et(), m);
    let _ = !1;
    const d = e.background;
    d ? d.isColor && (m.color.copy(d), e.background = null, _ = !0) : (m.color.copy(xf), _ = !0);
    for (let p = 0; p < 6; p++) {
      const y = p % 3;
      y === 0 ? (a.up.set(0, l[p], 0), a.lookAt(c[p], 0, 0)) : y === 1 ? (a.up.set(0, 0, l[p]), a.lookAt(0, c[p], 0)) : (a.up.set(0, l[p], 0), a.lookAt(0, 0, c[p]));
      const g = this._cubeSize;
      va(s, y * g, p > 2 ? g : 0, g, g), u.setRenderTarget(s), _ && u.render(x, a), u.render(e, a);
    }
    x.geometry.dispose(), x.material.dispose(), u.toneMapping = h, u.autoClear = f, e.background = d;
  }
  _textureToCubeUV(e, t) {
    const i = this._renderer, s = e.mapping === Ys || e.mapping === Ks;
    s ? (this._cubemapMaterial === null && (this._cubemapMaterial = Ef()), this._cubemapMaterial.uniforms.flipEnvMap.value = e.isRenderTargetTexture === !1 ? -1 : 1) : this._equirectMaterial === null && (this._equirectMaterial = Sf());
    const r = s ? this._cubemapMaterial : this._equirectMaterial, o = new mt(this._lodPlanes[0], r), a = r.uniforms;
    a.envMap.value = e;
    const l = this._cubeSize;
    va(t, 0, 0, 3 * l, 2 * l), i.setRenderTarget(t), i.render(o, hl);
  }
  _applyPMREM(e) {
    const t = this._renderer, i = t.autoClear;
    t.autoClear = !1;
    for (let s = 1; s < this._lodPlanes.length; s++) {
      const r = Math.sqrt(this._sigmas[s] * this._sigmas[s] - this._sigmas[s - 1] * this._sigmas[s - 1]), o = yf[(s - 1) % yf.length];
      this._blur(e, s - 1, s, r, o);
    }
    t.autoClear = i;
  }
  /**
   * This is a two-pass Gaussian blur for a cubemap. Normally this is done
   * vertically and horizontally, but this breaks down on a cube. Here we apply
   * the blur latitudinally (around the poles), and then longitudinally (towards
   * the poles) to approximate the orthogonally-separable blur. It is least
   * accurate at the poles, but still does a decent job.
   */
  _blur(e, t, i, s, r) {
    const o = this._pingPongRenderTarget;
    this._halfBlur(
      e,
      o,
      t,
      i,
      s,
      "latitudinal",
      r
    ), this._halfBlur(
      o,
      e,
      i,
      i,
      s,
      "longitudinal",
      r
    );
  }
  _halfBlur(e, t, i, s, r, o, a) {
    const l = this._renderer, c = this._blurMaterial;
    o !== "latitudinal" && o !== "longitudinal" && console.error(
      "blur direction must be either latitudinal or longitudinal!"
    );
    const u = 3, f = new mt(this._lodPlanes[s], c), h = c.uniforms, m = this._sizeLods[i] - 1, x = isFinite(r) ? Math.PI / (2 * m) : 2 * Math.PI / (2 * Zi - 1), _ = r / x, d = isFinite(r) ? 1 + Math.floor(u * _) : Zi;
    d > Zi && console.warn(`sigmaRadians, ${r}, is too large and will clip, as it requested ${d} samples when the maximum is set to ${Zi}`);
    const p = [];
    let y = 0;
    for (let A = 0; A < Zi; ++A) {
      const G = A / _, S = Math.exp(-G * G / 2);
      p.push(S), A === 0 ? y += S : A < d && (y += 2 * S);
    }
    for (let A = 0; A < p.length; A++)
      p[A] = p[A] / y;
    h.envMap.value = e.texture, h.samples.value = d, h.weights.value = p, h.latitudinal.value = o === "latitudinal", a && (h.poleAxis.value = a);
    const { _lodMax: g } = this;
    h.dTheta.value = x, h.mipInt.value = g - i;
    const T = this._sizeLods[s], P = 3 * T * (s > g - ks ? s - g + ks : 0), D = 4 * (this._cubeSize - T);
    va(t, P, D, 3 * T, 2 * T), l.setRenderTarget(t), l.render(f, hl);
  }
}
function y1(n) {
  const e = [], t = [], i = [];
  let s = n;
  const r = n - ks + 1 + vf.length;
  for (let o = 0; o < r; o++) {
    const a = Math.pow(2, s);
    t.push(a);
    let l = 1 / a;
    o > n - ks ? l = vf[o - n + ks - 1] : o === 0 && (l = 0), i.push(l);
    const c = 1 / (a - 2), u = -c, f = 1 + c, h = [u, u, f, u, f, f, u, u, f, f, u, f], m = 6, x = 6, _ = 3, d = 2, p = 1, y = new Float32Array(_ * x * m), g = new Float32Array(d * x * m), T = new Float32Array(p * x * m);
    for (let D = 0; D < m; D++) {
      const A = D % 3 * 2 / 3 - 1, G = D > 2 ? 0 : -1, S = [
        A,
        G,
        0,
        A + 2 / 3,
        G,
        0,
        A + 2 / 3,
        G + 1,
        0,
        A,
        G,
        0,
        A + 2 / 3,
        G + 1,
        0,
        A,
        G + 1,
        0
      ];
      y.set(S, _ * x * D), g.set(h, d * x * D);
      const w = [D, D, D, D, D, D];
      T.set(w, p * x * D);
    }
    const P = new Mi();
    P.setAttribute("position", new Ln(y, _)), P.setAttribute("uv", new Ln(g, d)), P.setAttribute("faceIndex", new Ln(T, p)), e.push(P), s > ks && s--;
  }
  return { lodPlanes: e, sizeLods: t, sigmas: i };
}
function bf(n, e, t) {
  const i = new _i(n, e, t);
  return i.texture.mapping = co, i.texture.name = "PMREM.cubeUv", i.scissorTest = !0, i;
}
function va(n, e, t, i, s) {
  n.viewport.set(e, t, i, s), n.scissor.set(e, t, i, s);
}
function M1(n, e, t) {
  const i = new Float32Array(Zi), s = new H(0, 1, 0);
  return new vi({
    name: "SphericalGaussianBlur",
    defines: {
      n: Zi,
      CUBEUV_TEXEL_WIDTH: 1 / e,
      CUBEUV_TEXEL_HEIGHT: 1 / t,
      CUBEUV_MAX_MIP: `${n}.0`
    },
    uniforms: {
      envMap: { value: null },
      samples: { value: 1 },
      weights: { value: i },
      latitudinal: { value: !1 },
      dTheta: { value: 0 },
      mipInt: { value: 0 },
      poleAxis: { value: s }
    },
    vertexShader: Mc(),
    fragmentShader: (
      /* glsl */
      `

			precision mediump float;
			precision mediump int;

			varying vec3 vOutputDirection;

			uniform sampler2D envMap;
			uniform int samples;
			uniform float weights[ n ];
			uniform bool latitudinal;
			uniform float dTheta;
			uniform float mipInt;
			uniform vec3 poleAxis;

			#define ENVMAP_TYPE_CUBE_UV
			#include <cube_uv_reflection_fragment>

			vec3 getSample( float theta, vec3 axis ) {

				float cosTheta = cos( theta );
				// Rodrigues' axis-angle rotation
				vec3 sampleDirection = vOutputDirection * cosTheta
					+ cross( axis, vOutputDirection ) * sin( theta )
					+ axis * dot( axis, vOutputDirection ) * ( 1.0 - cosTheta );

				return bilinearCubeUV( envMap, sampleDirection, mipInt );

			}

			void main() {

				vec3 axis = latitudinal ? poleAxis : cross( poleAxis, vOutputDirection );

				if ( all( equal( axis, vec3( 0.0 ) ) ) ) {

					axis = vec3( vOutputDirection.z, 0.0, - vOutputDirection.x );

				}

				axis = normalize( axis );

				gl_FragColor = vec4( 0.0, 0.0, 0.0, 1.0 );
				gl_FragColor.rgb += weights[ 0 ] * getSample( 0.0, axis );

				for ( int i = 1; i < n; i++ ) {

					if ( i >= samples ) {

						break;

					}

					float theta = dTheta * float( i );
					gl_FragColor.rgb += weights[ i ] * getSample( -1.0 * theta, axis );
					gl_FragColor.rgb += weights[ i ] * getSample( theta, axis );

				}

			}
		`
    ),
    blending: hi,
    depthTest: !1,
    depthWrite: !1
  });
}
function Sf() {
  return new vi({
    name: "EquirectangularToCubeUV",
    uniforms: {
      envMap: { value: null }
    },
    vertexShader: Mc(),
    fragmentShader: (
      /* glsl */
      `

			precision mediump float;
			precision mediump int;

			varying vec3 vOutputDirection;

			uniform sampler2D envMap;

			#include <common>

			void main() {

				vec3 outputDirection = normalize( vOutputDirection );
				vec2 uv = equirectUv( outputDirection );

				gl_FragColor = vec4( texture2D ( envMap, uv ).rgb, 1.0 );

			}
		`
    ),
    blending: hi,
    depthTest: !1,
    depthWrite: !1
  });
}
function Ef() {
  return new vi({
    name: "CubemapToCubeUV",
    uniforms: {
      envMap: { value: null },
      flipEnvMap: { value: -1 }
    },
    vertexShader: Mc(),
    fragmentShader: (
      /* glsl */
      `

			precision mediump float;
			precision mediump int;

			uniform float flipEnvMap;

			varying vec3 vOutputDirection;

			uniform samplerCube envMap;

			void main() {

				gl_FragColor = textureCube( envMap, vec3( flipEnvMap * vOutputDirection.x, vOutputDirection.yz ) );

			}
		`
    ),
    blending: hi,
    depthTest: !1,
    depthWrite: !1
  });
}
function Mc() {
  return (
    /* glsl */
    `

		precision mediump float;
		precision mediump int;

		attribute float faceIndex;

		varying vec3 vOutputDirection;

		// RH coordinate system; PMREM face-indexing convention
		vec3 getDirection( vec2 uv, float face ) {

			uv = 2.0 * uv - 1.0;

			vec3 direction = vec3( uv, 1.0 );

			if ( face == 0.0 ) {

				direction = direction.zyx; // ( 1, v, u ) pos x

			} else if ( face == 1.0 ) {

				direction = direction.xzy;
				direction.xz *= -1.0; // ( -u, 1, -v ) pos y

			} else if ( face == 2.0 ) {

				direction.x *= -1.0; // ( -u, v, 1 ) pos z

			} else if ( face == 3.0 ) {

				direction = direction.zyx;
				direction.xz *= -1.0; // ( -1, v, -u ) neg x

			} else if ( face == 4.0 ) {

				direction = direction.xzy;
				direction.xy *= -1.0; // ( -u, -1, v ) neg y

			} else if ( face == 5.0 ) {

				direction.z *= -1.0; // ( u, v, -1 ) neg z

			}

			return direction;

		}

		void main() {

			vOutputDirection = getDirection( uv, faceIndex );
			gl_Position = vec4( position, 1.0 );

		}
	`
  );
}
function b1(n) {
  let e = /* @__PURE__ */ new WeakMap(), t = null;
  function i(a) {
    if (a && a.isTexture) {
      const l = a.mapping, c = l === ja || l === zl, u = l === Ys || l === Ks;
      if (c || u)
        if (a.isRenderTargetTexture && a.needsPMREMUpdate === !0) {
          a.needsPMREMUpdate = !1;
          let f = e.get(a);
          return t === null && (t = new Mf(n)), f = c ? t.fromEquirectangular(a, f) : t.fromCubemap(a, f), e.set(a, f), f.texture;
        } else {
          if (e.has(a))
            return e.get(a).texture;
          {
            const f = a.image;
            if (c && f && f.height > 0 || u && f && s(f)) {
              t === null && (t = new Mf(n));
              const h = c ? t.fromEquirectangular(a) : t.fromCubemap(a);
              return e.set(a, h), a.addEventListener("dispose", r), h.texture;
            } else
              return null;
          }
        }
    }
    return a;
  }
  function s(a) {
    let l = 0;
    const c = 6;
    for (let u = 0; u < c; u++)
      a[u] !== void 0 && l++;
    return l === c;
  }
  function r(a) {
    const l = a.target;
    l.removeEventListener("dispose", r);
    const c = e.get(l);
    c !== void 0 && (e.delete(l), c.dispose());
  }
  function o() {
    e = /* @__PURE__ */ new WeakMap(), t !== null && (t.dispose(), t = null);
  }
  return {
    get: i,
    dispose: o
  };
}
function S1(n) {
  const e = {};
  function t(i) {
    if (e[i] !== void 0)
      return e[i];
    let s;
    switch (i) {
      case "WEBGL_depth_texture":
        s = n.getExtension("WEBGL_depth_texture") || n.getExtension("MOZ_WEBGL_depth_texture") || n.getExtension("WEBKIT_WEBGL_depth_texture");
        break;
      case "EXT_texture_filter_anisotropic":
        s = n.getExtension("EXT_texture_filter_anisotropic") || n.getExtension("MOZ_EXT_texture_filter_anisotropic") || n.getExtension("WEBKIT_EXT_texture_filter_anisotropic");
        break;
      case "WEBGL_compressed_texture_s3tc":
        s = n.getExtension("WEBGL_compressed_texture_s3tc") || n.getExtension("MOZ_WEBGL_compressed_texture_s3tc") || n.getExtension("WEBKIT_WEBGL_compressed_texture_s3tc");
        break;
      case "WEBGL_compressed_texture_pvrtc":
        s = n.getExtension("WEBGL_compressed_texture_pvrtc") || n.getExtension("WEBKIT_WEBGL_compressed_texture_pvrtc");
        break;
      default:
        s = n.getExtension(i);
    }
    return e[i] = s, s;
  }
  return {
    has: function(i) {
      return t(i) !== null;
    },
    init: function(i) {
      i.isWebGL2 ? t("EXT_color_buffer_float") : (t("WEBGL_depth_texture"), t("OES_texture_float"), t("OES_texture_half_float"), t("OES_texture_half_float_linear"), t("OES_standard_derivatives"), t("OES_element_index_uint"), t("OES_vertex_array_object"), t("ANGLE_instanced_arrays")), t("OES_texture_float_linear"), t("EXT_color_buffer_half_float"), t("WEBGL_multisampled_render_to_texture");
    },
    get: function(i) {
      const s = t(i);
      return s === null && console.warn("THREE.WebGLRenderer: " + i + " extension not supported."), s;
    }
  };
}
function E1(n, e, t, i) {
  const s = {}, r = /* @__PURE__ */ new WeakMap();
  function o(f) {
    const h = f.target;
    h.index !== null && e.remove(h.index);
    for (const x in h.attributes)
      e.remove(h.attributes[x]);
    for (const x in h.morphAttributes) {
      const _ = h.morphAttributes[x];
      for (let d = 0, p = _.length; d < p; d++)
        e.remove(_[d]);
    }
    h.removeEventListener("dispose", o), delete s[h.id];
    const m = r.get(h);
    m && (e.remove(m), r.delete(h)), i.releaseStatesOfGeometry(h), h.isInstancedBufferGeometry === !0 && delete h._maxInstanceCount, t.memory.geometries--;
  }
  function a(f, h) {
    return s[h.id] === !0 || (h.addEventListener("dispose", o), s[h.id] = !0, t.memory.geometries++), h;
  }
  function l(f) {
    const h = f.attributes;
    for (const x in h)
      e.update(h[x], n.ARRAY_BUFFER);
    const m = f.morphAttributes;
    for (const x in m) {
      const _ = m[x];
      for (let d = 0, p = _.length; d < p; d++)
        e.update(_[d], n.ARRAY_BUFFER);
    }
  }
  function c(f) {
    const h = [], m = f.index, x = f.attributes.position;
    let _ = 0;
    if (m !== null) {
      const y = m.array;
      _ = m.version;
      for (let g = 0, T = y.length; g < T; g += 3) {
        const P = y[g + 0], D = y[g + 1], A = y[g + 2];
        h.push(P, D, D, A, A, P);
      }
    } else if (x !== void 0) {
      const y = x.array;
      _ = x.version;
      for (let g = 0, T = y.length / 3 - 1; g < T; g += 3) {
        const P = g + 0, D = g + 1, A = g + 2;
        h.push(P, D, D, A, A, P);
      }
    } else
      return;
    const d = new (Gd(h) ? Zd : Kd)(h, 1);
    d.version = _;
    const p = r.get(f);
    p && e.remove(p), r.set(f, d);
  }
  function u(f) {
    const h = r.get(f);
    if (h) {
      const m = f.index;
      m !== null && h.version < m.version && c(f);
    } else
      c(f);
    return r.get(f);
  }
  return {
    get: a,
    update: l,
    getWireframeAttribute: u
  };
}
function T1(n, e, t, i) {
  const s = i.isWebGL2;
  let r;
  function o(h) {
    r = h;
  }
  let a, l;
  function c(h) {
    a = h.type, l = h.bytesPerElement;
  }
  function u(h, m) {
    n.drawElements(r, m, a, h * l), t.update(m, r, 1);
  }
  function f(h, m, x) {
    if (x === 0) return;
    let _, d;
    if (s)
      _ = n, d = "drawElementsInstanced";
    else if (_ = e.get("ANGLE_instanced_arrays"), d = "drawElementsInstancedANGLE", _ === null) {
      console.error("THREE.WebGLIndexedBufferRenderer: using THREE.InstancedBufferGeometry but hardware does not support extension ANGLE_instanced_arrays.");
      return;
    }
    _[d](r, m, a, h * l, x), t.update(m, r, x);
  }
  this.setMode = o, this.setIndex = c, this.render = u, this.renderInstances = f;
}
function A1(n) {
  const e = {
    geometries: 0,
    textures: 0
  }, t = {
    frame: 0,
    calls: 0,
    triangles: 0,
    points: 0,
    lines: 0
  };
  function i(r, o, a) {
    switch (t.calls++, o) {
      case n.TRIANGLES:
        t.triangles += a * (r / 3);
        break;
      case n.LINES:
        t.lines += a * (r / 2);
        break;
      case n.LINE_STRIP:
        t.lines += a * (r - 1);
        break;
      case n.LINE_LOOP:
        t.lines += a * r;
        break;
      case n.POINTS:
        t.points += a * r;
        break;
      default:
        console.error("THREE.WebGLInfo: Unknown draw mode:", o);
        break;
    }
  }
  function s() {
    t.calls = 0, t.triangles = 0, t.points = 0, t.lines = 0;
  }
  return {
    memory: e,
    render: t,
    programs: null,
    autoReset: !0,
    reset: s,
    update: i
  };
}
function w1(n, e) {
  return n[0] - e[0];
}
function R1(n, e) {
  return Math.abs(e[1]) - Math.abs(n[1]);
}
function C1(n, e, t) {
  const i = {}, s = new Float32Array(8), r = /* @__PURE__ */ new WeakMap(), o = new vt(), a = [];
  for (let c = 0; c < 8; c++)
    a[c] = [c, 0];
  function l(c, u, f) {
    const h = c.morphTargetInfluences;
    if (e.isWebGL2 === !0) {
      const m = u.morphAttributes.position || u.morphAttributes.normal || u.morphAttributes.color, x = m !== void 0 ? m.length : 0;
      let _ = r.get(u);
      if (_ === void 0 || _.count !== x) {
        let V = function() {
          K.dispose(), r.delete(u), u.removeEventListener("dispose", V);
        };
        _ !== void 0 && _.texture.dispose();
        const y = u.morphAttributes.position !== void 0, g = u.morphAttributes.normal !== void 0, T = u.morphAttributes.color !== void 0, P = u.morphAttributes.position || [], D = u.morphAttributes.normal || [], A = u.morphAttributes.color || [];
        let G = 0;
        y === !0 && (G = 1), g === !0 && (G = 2), T === !0 && (G = 3);
        let S = u.attributes.position.count * G, w = 1;
        S > e.maxTextureSize && (w = Math.ceil(S / e.maxTextureSize), S = e.maxTextureSize);
        const j = new Float32Array(S * w * 4 * x), K = new jd(j, S, w, x);
        K.type = li, K.needsUpdate = !0;
        const F = G * 4;
        for (let X = 0; X < x; X++) {
          const oe = P[X], W = D[X], Z = A[X], me = S * w * 4 * X;
          for (let be = 0; be < oe.count; be++) {
            const $ = be * F;
            y === !0 && (o.fromBufferAttribute(oe, be), j[me + $ + 0] = o.x, j[me + $ + 1] = o.y, j[me + $ + 2] = o.z, j[me + $ + 3] = 0), g === !0 && (o.fromBufferAttribute(W, be), j[me + $ + 4] = o.x, j[me + $ + 5] = o.y, j[me + $ + 6] = o.z, j[me + $ + 7] = 0), T === !0 && (o.fromBufferAttribute(Z, be), j[me + $ + 8] = o.x, j[me + $ + 9] = o.y, j[me + $ + 10] = o.z, j[me + $ + 11] = Z.itemSize === 4 ? o.w : 1);
          }
        }
        _ = {
          count: x,
          texture: K,
          size: new He(S, w)
        }, r.set(u, _), u.addEventListener("dispose", V);
      }
      let d = 0;
      for (let y = 0; y < h.length; y++)
        d += h[y];
      const p = u.morphTargetsRelative ? 1 : 1 - d;
      f.getUniforms().setValue(n, "morphTargetBaseInfluence", p), f.getUniforms().setValue(n, "morphTargetInfluences", h), f.getUniforms().setValue(n, "morphTargetsTexture", _.texture, t), f.getUniforms().setValue(n, "morphTargetsTextureSize", _.size);
    } else {
      const m = h === void 0 ? 0 : h.length;
      let x = i[u.id];
      if (x === void 0 || x.length !== m) {
        x = [];
        for (let g = 0; g < m; g++)
          x[g] = [g, 0];
        i[u.id] = x;
      }
      for (let g = 0; g < m; g++) {
        const T = x[g];
        T[0] = g, T[1] = h[g];
      }
      x.sort(R1);
      for (let g = 0; g < 8; g++)
        g < m && x[g][1] ? (a[g][0] = x[g][0], a[g][1] = x[g][1]) : (a[g][0] = Number.MAX_SAFE_INTEGER, a[g][1] = 0);
      a.sort(w1);
      const _ = u.morphAttributes.position, d = u.morphAttributes.normal;
      let p = 0;
      for (let g = 0; g < 8; g++) {
        const T = a[g], P = T[0], D = T[1];
        P !== Number.MAX_SAFE_INTEGER && D ? (_ && u.getAttribute("morphTarget" + g) !== _[P] && u.setAttribute("morphTarget" + g, _[P]), d && u.getAttribute("morphNormal" + g) !== d[P] && u.setAttribute("morphNormal" + g, d[P]), s[g] = D, p += D) : (_ && u.hasAttribute("morphTarget" + g) === !0 && u.deleteAttribute("morphTarget" + g), d && u.hasAttribute("morphNormal" + g) === !0 && u.deleteAttribute("morphNormal" + g), s[g] = 0);
      }
      const y = u.morphTargetsRelative ? 1 : 1 - p;
      f.getUniforms().setValue(n, "morphTargetBaseInfluence", y), f.getUniforms().setValue(n, "morphTargetInfluences", s);
    }
  }
  return {
    update: l
  };
}
function P1(n, e, t, i) {
  let s = /* @__PURE__ */ new WeakMap();
  function r(l) {
    const c = i.render.frame, u = l.geometry, f = e.get(l, u);
    if (s.get(f) !== c && (e.update(f), s.set(f, c)), l.isInstancedMesh && (l.hasEventListener("dispose", a) === !1 && l.addEventListener("dispose", a), s.get(l) !== c && (t.update(l.instanceMatrix, n.ARRAY_BUFFER), l.instanceColor !== null && t.update(l.instanceColor, n.ARRAY_BUFFER), s.set(l, c))), l.isSkinnedMesh) {
      const h = l.skeleton;
      s.get(h) !== c && (h.update(), s.set(h, c));
    }
    return f;
  }
  function o() {
    s = /* @__PURE__ */ new WeakMap();
  }
  function a(l) {
    const c = l.target;
    c.removeEventListener("dispose", a), t.remove(c.instanceMatrix), c.instanceColor !== null && t.remove(c.instanceColor);
  }
  return {
    update: r,
    dispose: o
  };
}
const sp = /* @__PURE__ */ new $t(), rp = /* @__PURE__ */ new jd(), ap = /* @__PURE__ */ new _S(), op = /* @__PURE__ */ new tp(), Tf = [], Af = [], wf = new Float32Array(16), Rf = new Float32Array(9), Cf = new Float32Array(4);
function sr(n, e, t) {
  const i = n[0];
  if (i <= 0 || i > 0) return n;
  const s = e * t;
  let r = Tf[s];
  if (r === void 0 && (r = new Float32Array(s), Tf[s] = r), e !== 0) {
    i.toArray(r, 0);
    for (let o = 1, a = 0; o !== e; ++o)
      a += t, n[o].toArray(r, a);
  }
  return r;
}
function Dt(n, e) {
  if (n.length !== e.length) return !1;
  for (let t = 0, i = n.length; t < i; t++)
    if (n[t] !== e[t]) return !1;
  return !0;
}
function It(n, e) {
  for (let t = 0, i = e.length; t < i; t++)
    n[t] = e[t];
}
function ho(n, e) {
  let t = Af[e];
  t === void 0 && (t = new Int32Array(e), Af[e] = t);
  for (let i = 0; i !== e; ++i)
    t[i] = n.allocateTextureUnit();
  return t;
}
function L1(n, e) {
  const t = this.cache;
  t[0] !== e && (n.uniform1f(this.addr, e), t[0] = e);
}
function D1(n, e) {
  const t = this.cache;
  if (e.x !== void 0)
    (t[0] !== e.x || t[1] !== e.y) && (n.uniform2f(this.addr, e.x, e.y), t[0] = e.x, t[1] = e.y);
  else {
    if (Dt(t, e)) return;
    n.uniform2fv(this.addr, e), It(t, e);
  }
}
function I1(n, e) {
  const t = this.cache;
  if (e.x !== void 0)
    (t[0] !== e.x || t[1] !== e.y || t[2] !== e.z) && (n.uniform3f(this.addr, e.x, e.y, e.z), t[0] = e.x, t[1] = e.y, t[2] = e.z);
  else if (e.r !== void 0)
    (t[0] !== e.r || t[1] !== e.g || t[2] !== e.b) && (n.uniform3f(this.addr, e.r, e.g, e.b), t[0] = e.r, t[1] = e.g, t[2] = e.b);
  else {
    if (Dt(t, e)) return;
    n.uniform3fv(this.addr, e), It(t, e);
  }
}
function U1(n, e) {
  const t = this.cache;
  if (e.x !== void 0)
    (t[0] !== e.x || t[1] !== e.y || t[2] !== e.z || t[3] !== e.w) && (n.uniform4f(this.addr, e.x, e.y, e.z, e.w), t[0] = e.x, t[1] = e.y, t[2] = e.z, t[3] = e.w);
  else {
    if (Dt(t, e)) return;
    n.uniform4fv(this.addr, e), It(t, e);
  }
}
function O1(n, e) {
  const t = this.cache, i = e.elements;
  if (i === void 0) {
    if (Dt(t, e)) return;
    n.uniformMatrix2fv(this.addr, !1, e), It(t, e);
  } else {
    if (Dt(t, i)) return;
    Cf.set(i), n.uniformMatrix2fv(this.addr, !1, Cf), It(t, i);
  }
}
function N1(n, e) {
  const t = this.cache, i = e.elements;
  if (i === void 0) {
    if (Dt(t, e)) return;
    n.uniformMatrix3fv(this.addr, !1, e), It(t, e);
  } else {
    if (Dt(t, i)) return;
    Rf.set(i), n.uniformMatrix3fv(this.addr, !1, Rf), It(t, i);
  }
}
function F1(n, e) {
  const t = this.cache, i = e.elements;
  if (i === void 0) {
    if (Dt(t, e)) return;
    n.uniformMatrix4fv(this.addr, !1, e), It(t, e);
  } else {
    if (Dt(t, i)) return;
    wf.set(i), n.uniformMatrix4fv(this.addr, !1, wf), It(t, i);
  }
}
function k1(n, e) {
  const t = this.cache;
  t[0] !== e && (n.uniform1i(this.addr, e), t[0] = e);
}
function B1(n, e) {
  const t = this.cache;
  if (e.x !== void 0)
    (t[0] !== e.x || t[1] !== e.y) && (n.uniform2i(this.addr, e.x, e.y), t[0] = e.x, t[1] = e.y);
  else {
    if (Dt(t, e)) return;
    n.uniform2iv(this.addr, e), It(t, e);
  }
}
function z1(n, e) {
  const t = this.cache;
  if (e.x !== void 0)
    (t[0] !== e.x || t[1] !== e.y || t[2] !== e.z) && (n.uniform3i(this.addr, e.x, e.y, e.z), t[0] = e.x, t[1] = e.y, t[2] = e.z);
  else {
    if (Dt(t, e)) return;
    n.uniform3iv(this.addr, e), It(t, e);
  }
}
function H1(n, e) {
  const t = this.cache;
  if (e.x !== void 0)
    (t[0] !== e.x || t[1] !== e.y || t[2] !== e.z || t[3] !== e.w) && (n.uniform4i(this.addr, e.x, e.y, e.z, e.w), t[0] = e.x, t[1] = e.y, t[2] = e.z, t[3] = e.w);
  else {
    if (Dt(t, e)) return;
    n.uniform4iv(this.addr, e), It(t, e);
  }
}
function G1(n, e) {
  const t = this.cache;
  t[0] !== e && (n.uniform1ui(this.addr, e), t[0] = e);
}
function V1(n, e) {
  const t = this.cache;
  if (e.x !== void 0)
    (t[0] !== e.x || t[1] !== e.y) && (n.uniform2ui(this.addr, e.x, e.y), t[0] = e.x, t[1] = e.y);
  else {
    if (Dt(t, e)) return;
    n.uniform2uiv(this.addr, e), It(t, e);
  }
}
function W1(n, e) {
  const t = this.cache;
  if (e.x !== void 0)
    (t[0] !== e.x || t[1] !== e.y || t[2] !== e.z) && (n.uniform3ui(this.addr, e.x, e.y, e.z), t[0] = e.x, t[1] = e.y, t[2] = e.z);
  else {
    if (Dt(t, e)) return;
    n.uniform3uiv(this.addr, e), It(t, e);
  }
}
function j1(n, e) {
  const t = this.cache;
  if (e.x !== void 0)
    (t[0] !== e.x || t[1] !== e.y || t[2] !== e.z || t[3] !== e.w) && (n.uniform4ui(this.addr, e.x, e.y, e.z, e.w), t[0] = e.x, t[1] = e.y, t[2] = e.z, t[3] = e.w);
  else {
    if (Dt(t, e)) return;
    n.uniform4uiv(this.addr, e), It(t, e);
  }
}
function X1(n, e, t) {
  const i = this.cache, s = t.allocateTextureUnit();
  i[0] !== s && (n.uniform1i(this.addr, s), i[0] = s), t.setTexture2D(e || sp, s);
}
function $1(n, e, t) {
  const i = this.cache, s = t.allocateTextureUnit();
  i[0] !== s && (n.uniform1i(this.addr, s), i[0] = s), t.setTexture3D(e || ap, s);
}
function q1(n, e, t) {
  const i = this.cache, s = t.allocateTextureUnit();
  i[0] !== s && (n.uniform1i(this.addr, s), i[0] = s), t.setTextureCube(e || op, s);
}
function Y1(n, e, t) {
  const i = this.cache, s = t.allocateTextureUnit();
  i[0] !== s && (n.uniform1i(this.addr, s), i[0] = s), t.setTexture2DArray(e || rp, s);
}
function K1(n) {
  switch (n) {
    case 5126:
      return L1;
    // FLOAT
    case 35664:
      return D1;
    // _VEC2
    case 35665:
      return I1;
    // _VEC3
    case 35666:
      return U1;
    // _VEC4
    case 35674:
      return O1;
    // _MAT2
    case 35675:
      return N1;
    // _MAT3
    case 35676:
      return F1;
    // _MAT4
    case 5124:
    case 35670:
      return k1;
    // INT, BOOL
    case 35667:
    case 35671:
      return B1;
    // _VEC2
    case 35668:
    case 35672:
      return z1;
    // _VEC3
    case 35669:
    case 35673:
      return H1;
    // _VEC4
    case 5125:
      return G1;
    // UINT
    case 36294:
      return V1;
    // _VEC2
    case 36295:
      return W1;
    // _VEC3
    case 36296:
      return j1;
    // _VEC4
    case 35678:
    // SAMPLER_2D
    case 36198:
    // SAMPLER_EXTERNAL_OES
    case 36298:
    // INT_SAMPLER_2D
    case 36306:
    // UNSIGNED_INT_SAMPLER_2D
    case 35682:
      return X1;
    case 35679:
    // SAMPLER_3D
    case 36299:
    // INT_SAMPLER_3D
    case 36307:
      return $1;
    case 35680:
    // SAMPLER_CUBE
    case 36300:
    // INT_SAMPLER_CUBE
    case 36308:
    // UNSIGNED_INT_SAMPLER_CUBE
    case 36293:
      return q1;
    case 36289:
    // SAMPLER_2D_ARRAY
    case 36303:
    // INT_SAMPLER_2D_ARRAY
    case 36311:
    // UNSIGNED_INT_SAMPLER_2D_ARRAY
    case 36292:
      return Y1;
  }
}
function Z1(n, e) {
  n.uniform1fv(this.addr, e);
}
function J1(n, e) {
  const t = sr(e, this.size, 2);
  n.uniform2fv(this.addr, t);
}
function Q1(n, e) {
  const t = sr(e, this.size, 3);
  n.uniform3fv(this.addr, t);
}
function eA(n, e) {
  const t = sr(e, this.size, 4);
  n.uniform4fv(this.addr, t);
}
function tA(n, e) {
  const t = sr(e, this.size, 4);
  n.uniformMatrix2fv(this.addr, !1, t);
}
function nA(n, e) {
  const t = sr(e, this.size, 9);
  n.uniformMatrix3fv(this.addr, !1, t);
}
function iA(n, e) {
  const t = sr(e, this.size, 16);
  n.uniformMatrix4fv(this.addr, !1, t);
}
function sA(n, e) {
  n.uniform1iv(this.addr, e);
}
function rA(n, e) {
  n.uniform2iv(this.addr, e);
}
function aA(n, e) {
  n.uniform3iv(this.addr, e);
}
function oA(n, e) {
  n.uniform4iv(this.addr, e);
}
function lA(n, e) {
  n.uniform1uiv(this.addr, e);
}
function cA(n, e) {
  n.uniform2uiv(this.addr, e);
}
function uA(n, e) {
  n.uniform3uiv(this.addr, e);
}
function fA(n, e) {
  n.uniform4uiv(this.addr, e);
}
function hA(n, e, t) {
  const i = this.cache, s = e.length, r = ho(t, s);
  Dt(i, r) || (n.uniform1iv(this.addr, r), It(i, r));
  for (let o = 0; o !== s; ++o)
    t.setTexture2D(e[o] || sp, r[o]);
}
function dA(n, e, t) {
  const i = this.cache, s = e.length, r = ho(t, s);
  Dt(i, r) || (n.uniform1iv(this.addr, r), It(i, r));
  for (let o = 0; o !== s; ++o)
    t.setTexture3D(e[o] || ap, r[o]);
}
function pA(n, e, t) {
  const i = this.cache, s = e.length, r = ho(t, s);
  Dt(i, r) || (n.uniform1iv(this.addr, r), It(i, r));
  for (let o = 0; o !== s; ++o)
    t.setTextureCube(e[o] || op, r[o]);
}
function mA(n, e, t) {
  const i = this.cache, s = e.length, r = ho(t, s);
  Dt(i, r) || (n.uniform1iv(this.addr, r), It(i, r));
  for (let o = 0; o !== s; ++o)
    t.setTexture2DArray(e[o] || rp, r[o]);
}
function gA(n) {
  switch (n) {
    case 5126:
      return Z1;
    // FLOAT
    case 35664:
      return J1;
    // _VEC2
    case 35665:
      return Q1;
    // _VEC3
    case 35666:
      return eA;
    // _VEC4
    case 35674:
      return tA;
    // _MAT2
    case 35675:
      return nA;
    // _MAT3
    case 35676:
      return iA;
    // _MAT4
    case 5124:
    case 35670:
      return sA;
    // INT, BOOL
    case 35667:
    case 35671:
      return rA;
    // _VEC2
    case 35668:
    case 35672:
      return aA;
    // _VEC3
    case 35669:
    case 35673:
      return oA;
    // _VEC4
    case 5125:
      return lA;
    // UINT
    case 36294:
      return cA;
    // _VEC2
    case 36295:
      return uA;
    // _VEC3
    case 36296:
      return fA;
    // _VEC4
    case 35678:
    // SAMPLER_2D
    case 36198:
    // SAMPLER_EXTERNAL_OES
    case 36298:
    // INT_SAMPLER_2D
    case 36306:
    // UNSIGNED_INT_SAMPLER_2D
    case 35682:
      return hA;
    case 35679:
    // SAMPLER_3D
    case 36299:
    // INT_SAMPLER_3D
    case 36307:
      return dA;
    case 35680:
    // SAMPLER_CUBE
    case 36300:
    // INT_SAMPLER_CUBE
    case 36308:
    // UNSIGNED_INT_SAMPLER_CUBE
    case 36293:
      return pA;
    case 36289:
    // SAMPLER_2D_ARRAY
    case 36303:
    // INT_SAMPLER_2D_ARRAY
    case 36311:
    // UNSIGNED_INT_SAMPLER_2D_ARRAY
    case 36292:
      return mA;
  }
}
class _A {
  constructor(e, t, i) {
    this.id = e, this.addr = i, this.cache = [], this.setValue = K1(t.type);
  }
}
class vA {
  constructor(e, t, i) {
    this.id = e, this.addr = i, this.cache = [], this.size = t.size, this.setValue = gA(t.type);
  }
}
class xA {
  constructor(e) {
    this.id = e, this.seq = [], this.map = {};
  }
  setValue(e, t, i) {
    const s = this.seq;
    for (let r = 0, o = s.length; r !== o; ++r) {
      const a = s[r];
      a.setValue(e, t[a.id], i);
    }
  }
}
const pl = /(\w+)(\])?(\[|\.)?/g;
function Pf(n, e) {
  n.seq.push(e), n.map[e.id] = e;
}
function yA(n, e, t) {
  const i = n.name, s = i.length;
  for (pl.lastIndex = 0; ; ) {
    const r = pl.exec(i), o = pl.lastIndex;
    let a = r[1];
    const l = r[2] === "]", c = r[3];
    if (l && (a = a | 0), c === void 0 || c === "[" && o + 2 === s) {
      Pf(t, c === void 0 ? new _A(a, n, e) : new vA(a, n, e));
      break;
    } else {
      let f = t.map[a];
      f === void 0 && (f = new xA(a), Pf(t, f)), t = f;
    }
  }
}
class La {
  constructor(e, t) {
    this.seq = [], this.map = {};
    const i = e.getProgramParameter(t, e.ACTIVE_UNIFORMS);
    for (let s = 0; s < i; ++s) {
      const r = e.getActiveUniform(t, s), o = e.getUniformLocation(t, r.name);
      yA(r, o, this);
    }
  }
  setValue(e, t, i, s) {
    const r = this.map[t];
    r !== void 0 && r.setValue(e, i, s);
  }
  setOptional(e, t, i) {
    const s = t[i];
    s !== void 0 && this.setValue(e, i, s);
  }
  static upload(e, t, i, s) {
    for (let r = 0, o = t.length; r !== o; ++r) {
      const a = t[r], l = i[a.id];
      l.needsUpdate !== !1 && a.setValue(e, l.value, s);
    }
  }
  static seqWithValue(e, t) {
    const i = [];
    for (let s = 0, r = e.length; s !== r; ++s) {
      const o = e[s];
      o.id in t && i.push(o);
    }
    return i;
  }
}
function Lf(n, e, t) {
  const i = n.createShader(e);
  return n.shaderSource(i, t), n.compileShader(i), i;
}
let MA = 0;
function bA(n, e) {
  const t = n.split(`
`), i = [], s = Math.max(e - 6, 0), r = Math.min(e + 6, t.length);
  for (let o = s; o < r; o++) {
    const a = o + 1;
    i.push(`${a === e ? ">" : " "} ${a}: ${t[o]}`);
  }
  return i.join(`
`);
}
function SA(n) {
  switch (n) {
    case Wn:
      return ["Linear", "( value )"];
    case _t:
      return ["sRGB", "( value )"];
    default:
      return console.warn("THREE.WebGLProgram: Unsupported color space:", n), ["Linear", "( value )"];
  }
}
function Df(n, e, t) {
  const i = n.getShaderParameter(e, n.COMPILE_STATUS), s = n.getShaderInfoLog(e).trim();
  if (i && s === "") return "";
  const r = /ERROR: 0:(\d+)/.exec(s);
  if (r) {
    const o = parseInt(r[1]);
    return t.toUpperCase() + `

` + s + `

` + bA(n.getShaderSource(e), o);
  } else
    return s;
}
function EA(n, e) {
  const t = SA(e);
  return "vec4 " + n + "( vec4 value ) { return LinearTo" + t[0] + t[1] + "; }";
}
function TA(n, e) {
  let t;
  switch (e) {
    case Db:
      t = "Linear";
      break;
    case Ib:
      t = "Reinhard";
      break;
    case Ub:
      t = "OptimizedCineon";
      break;
    case Ob:
      t = "ACESFilmic";
      break;
    case Nb:
      t = "Custom";
      break;
    default:
      console.warn("THREE.WebGLProgram: Unsupported toneMapping:", e), t = "Linear";
  }
  return "vec3 " + n + "( vec3 color ) { return " + t + "ToneMapping( color ); }";
}
function AA(n) {
  return [
    n.extensionDerivatives || n.envMapCubeUVHeight || n.bumpMap || n.normalMapTangentSpace || n.clearcoatNormalMap || n.flatShading || n.shaderID === "physical" ? "#extension GL_OES_standard_derivatives : enable" : "",
    (n.extensionFragDepth || n.logarithmicDepthBuffer) && n.rendererExtensionFragDepth ? "#extension GL_EXT_frag_depth : enable" : "",
    n.extensionDrawBuffers && n.rendererExtensionDrawBuffers ? "#extension GL_EXT_draw_buffers : require" : "",
    (n.extensionShaderTextureLOD || n.envMap || n.transmission) && n.rendererExtensionShaderTextureLod ? "#extension GL_EXT_shader_texture_lod : enable" : ""
  ].filter(Mr).join(`
`);
}
function wA(n) {
  const e = [];
  for (const t in n) {
    const i = n[t];
    i !== !1 && e.push("#define " + t + " " + i);
  }
  return e.join(`
`);
}
function RA(n, e) {
  const t = {}, i = n.getProgramParameter(e, n.ACTIVE_ATTRIBUTES);
  for (let s = 0; s < i; s++) {
    const r = n.getActiveAttrib(e, s), o = r.name;
    let a = 1;
    r.type === n.FLOAT_MAT2 && (a = 2), r.type === n.FLOAT_MAT3 && (a = 3), r.type === n.FLOAT_MAT4 && (a = 4), t[o] = {
      type: r.type,
      location: n.getAttribLocation(e, o),
      locationSize: a
    };
  }
  return t;
}
function Mr(n) {
  return n !== "";
}
function If(n, e) {
  const t = e.numSpotLightShadows + e.numSpotLightMaps - e.numSpotLightShadowsWithMaps;
  return n.replace(/NUM_DIR_LIGHTS/g, e.numDirLights).replace(/NUM_SPOT_LIGHTS/g, e.numSpotLights).replace(/NUM_SPOT_LIGHT_MAPS/g, e.numSpotLightMaps).replace(/NUM_SPOT_LIGHT_COORDS/g, t).replace(/NUM_RECT_AREA_LIGHTS/g, e.numRectAreaLights).replace(/NUM_POINT_LIGHTS/g, e.numPointLights).replace(/NUM_HEMI_LIGHTS/g, e.numHemiLights).replace(/NUM_DIR_LIGHT_SHADOWS/g, e.numDirLightShadows).replace(/NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS/g, e.numSpotLightShadowsWithMaps).replace(/NUM_SPOT_LIGHT_SHADOWS/g, e.numSpotLightShadows).replace(/NUM_POINT_LIGHT_SHADOWS/g, e.numPointLightShadows);
}
function Uf(n, e) {
  return n.replace(/NUM_CLIPPING_PLANES/g, e.numClippingPlanes).replace(/UNION_CLIPPING_PLANES/g, e.numClippingPlanes - e.numClipIntersection);
}
const CA = /^[ \t]*#include +<([\w\d./]+)>/gm;
function $l(n) {
  return n.replace(CA, LA);
}
const PA = /* @__PURE__ */ new Map([
  ["encodings_fragment", "colorspace_fragment"],
  // @deprecated, r154
  ["encodings_pars_fragment", "colorspace_pars_fragment"],
  // @deprecated, r154
  ["output_fragment", "opaque_fragment"]
  // @deprecated, r154
]);
function LA(n, e) {
  let t = Qe[e];
  if (t === void 0) {
    const i = PA.get(e);
    if (i !== void 0)
      t = Qe[i], console.warn('THREE.WebGLRenderer: Shader chunk "%s" has been deprecated. Use "%s" instead.', e, i);
    else
      throw new Error("Can not resolve #include <" + e + ">");
  }
  return $l(t);
}
const DA = /#pragma unroll_loop_start\s+for\s*\(\s*int\s+i\s*=\s*(\d+)\s*;\s*i\s*<\s*(\d+)\s*;\s*i\s*\+\+\s*\)\s*{([\s\S]+?)}\s+#pragma unroll_loop_end/g;
function Of(n) {
  return n.replace(DA, IA);
}
function IA(n, e, t, i) {
  let s = "";
  for (let r = parseInt(e); r < parseInt(t); r++)
    s += i.replace(/\[\s*i\s*\]/g, "[ " + r + " ]").replace(/UNROLLED_LOOP_INDEX/g, r);
  return s;
}
function Nf(n) {
  let e = "precision " + n.precision + ` float;
precision ` + n.precision + " int;";
  return n.precision === "highp" ? e += `
#define HIGH_PRECISION` : n.precision === "mediump" ? e += `
#define MEDIUM_PRECISION` : n.precision === "lowp" && (e += `
#define LOW_PRECISION`), e;
}
function UA(n) {
  let e = "SHADOWMAP_TYPE_BASIC";
  return n.shadowMapType === Cd ? e = "SHADOWMAP_TYPE_PCF" : n.shadowMapType === ub ? e = "SHADOWMAP_TYPE_PCF_SOFT" : n.shadowMapType === ni && (e = "SHADOWMAP_TYPE_VSM"), e;
}
function OA(n) {
  let e = "ENVMAP_TYPE_CUBE";
  if (n.envMap)
    switch (n.envMapMode) {
      case Ys:
      case Ks:
        e = "ENVMAP_TYPE_CUBE";
        break;
      case co:
        e = "ENVMAP_TYPE_CUBE_UV";
        break;
    }
  return e;
}
function NA(n) {
  let e = "ENVMAP_MODE_REFLECTION";
  if (n.envMap)
    switch (n.envMapMode) {
      case Ks:
        e = "ENVMAP_MODE_REFRACTION";
        break;
    }
  return e;
}
function FA(n) {
  let e = "ENVMAP_BLENDING_NONE";
  if (n.envMap)
    switch (n.combine) {
      case Dd:
        e = "ENVMAP_BLENDING_MULTIPLY";
        break;
      case Pb:
        e = "ENVMAP_BLENDING_MIX";
        break;
      case Lb:
        e = "ENVMAP_BLENDING_ADD";
        break;
    }
  return e;
}
function kA(n) {
  const e = n.envMapCubeUVHeight;
  if (e === null) return null;
  const t = Math.log2(e) - 2, i = 1 / e;
  return { texelWidth: 1 / (3 * Math.max(Math.pow(2, t), 112)), texelHeight: i, maxMip: t };
}
function BA(n, e, t, i) {
  const s = n.getContext(), r = t.defines;
  let o = t.vertexShader, a = t.fragmentShader;
  const l = UA(t), c = OA(t), u = NA(t), f = FA(t), h = kA(t), m = t.isWebGL2 ? "" : AA(t), x = wA(r), _ = s.createProgram();
  let d, p, y = t.glslVersion ? "#version " + t.glslVersion + `
` : "";
  t.isRawShaderMaterial ? (d = [
    "#define SHADER_TYPE " + t.shaderType,
    "#define SHADER_NAME " + t.shaderName,
    x
  ].filter(Mr).join(`
`), d.length > 0 && (d += `
`), p = [
    m,
    "#define SHADER_TYPE " + t.shaderType,
    "#define SHADER_NAME " + t.shaderName,
    x
  ].filter(Mr).join(`
`), p.length > 0 && (p += `
`)) : (d = [
    Nf(t),
    "#define SHADER_TYPE " + t.shaderType,
    "#define SHADER_NAME " + t.shaderName,
    x,
    t.instancing ? "#define USE_INSTANCING" : "",
    t.instancingColor ? "#define USE_INSTANCING_COLOR" : "",
    t.useFog && t.fog ? "#define USE_FOG" : "",
    t.useFog && t.fogExp2 ? "#define FOG_EXP2" : "",
    t.map ? "#define USE_MAP" : "",
    t.envMap ? "#define USE_ENVMAP" : "",
    t.envMap ? "#define " + u : "",
    t.lightMap ? "#define USE_LIGHTMAP" : "",
    t.aoMap ? "#define USE_AOMAP" : "",
    t.bumpMap ? "#define USE_BUMPMAP" : "",
    t.normalMap ? "#define USE_NORMALMAP" : "",
    t.normalMapObjectSpace ? "#define USE_NORMALMAP_OBJECTSPACE" : "",
    t.normalMapTangentSpace ? "#define USE_NORMALMAP_TANGENTSPACE" : "",
    t.displacementMap ? "#define USE_DISPLACEMENTMAP" : "",
    t.emissiveMap ? "#define USE_EMISSIVEMAP" : "",
    t.anisotropyMap ? "#define USE_ANISOTROPYMAP" : "",
    t.clearcoatMap ? "#define USE_CLEARCOATMAP" : "",
    t.clearcoatRoughnessMap ? "#define USE_CLEARCOAT_ROUGHNESSMAP" : "",
    t.clearcoatNormalMap ? "#define USE_CLEARCOAT_NORMALMAP" : "",
    t.iridescenceMap ? "#define USE_IRIDESCENCEMAP" : "",
    t.iridescenceThicknessMap ? "#define USE_IRIDESCENCE_THICKNESSMAP" : "",
    t.specularMap ? "#define USE_SPECULARMAP" : "",
    t.specularColorMap ? "#define USE_SPECULAR_COLORMAP" : "",
    t.specularIntensityMap ? "#define USE_SPECULAR_INTENSITYMAP" : "",
    t.roughnessMap ? "#define USE_ROUGHNESSMAP" : "",
    t.metalnessMap ? "#define USE_METALNESSMAP" : "",
    t.alphaMap ? "#define USE_ALPHAMAP" : "",
    t.alphaHash ? "#define USE_ALPHAHASH" : "",
    t.transmission ? "#define USE_TRANSMISSION" : "",
    t.transmissionMap ? "#define USE_TRANSMISSIONMAP" : "",
    t.thicknessMap ? "#define USE_THICKNESSMAP" : "",
    t.sheenColorMap ? "#define USE_SHEEN_COLORMAP" : "",
    t.sheenRoughnessMap ? "#define USE_SHEEN_ROUGHNESSMAP" : "",
    //
    t.mapUv ? "#define MAP_UV " + t.mapUv : "",
    t.alphaMapUv ? "#define ALPHAMAP_UV " + t.alphaMapUv : "",
    t.lightMapUv ? "#define LIGHTMAP_UV " + t.lightMapUv : "",
    t.aoMapUv ? "#define AOMAP_UV " + t.aoMapUv : "",
    t.emissiveMapUv ? "#define EMISSIVEMAP_UV " + t.emissiveMapUv : "",
    t.bumpMapUv ? "#define BUMPMAP_UV " + t.bumpMapUv : "",
    t.normalMapUv ? "#define NORMALMAP_UV " + t.normalMapUv : "",
    t.displacementMapUv ? "#define DISPLACEMENTMAP_UV " + t.displacementMapUv : "",
    t.metalnessMapUv ? "#define METALNESSMAP_UV " + t.metalnessMapUv : "",
    t.roughnessMapUv ? "#define ROUGHNESSMAP_UV " + t.roughnessMapUv : "",
    t.anisotropyMapUv ? "#define ANISOTROPYMAP_UV " + t.anisotropyMapUv : "",
    t.clearcoatMapUv ? "#define CLEARCOATMAP_UV " + t.clearcoatMapUv : "",
    t.clearcoatNormalMapUv ? "#define CLEARCOAT_NORMALMAP_UV " + t.clearcoatNormalMapUv : "",
    t.clearcoatRoughnessMapUv ? "#define CLEARCOAT_ROUGHNESSMAP_UV " + t.clearcoatRoughnessMapUv : "",
    t.iridescenceMapUv ? "#define IRIDESCENCEMAP_UV " + t.iridescenceMapUv : "",
    t.iridescenceThicknessMapUv ? "#define IRIDESCENCE_THICKNESSMAP_UV " + t.iridescenceThicknessMapUv : "",
    t.sheenColorMapUv ? "#define SHEEN_COLORMAP_UV " + t.sheenColorMapUv : "",
    t.sheenRoughnessMapUv ? "#define SHEEN_ROUGHNESSMAP_UV " + t.sheenRoughnessMapUv : "",
    t.specularMapUv ? "#define SPECULARMAP_UV " + t.specularMapUv : "",
    t.specularColorMapUv ? "#define SPECULAR_COLORMAP_UV " + t.specularColorMapUv : "",
    t.specularIntensityMapUv ? "#define SPECULAR_INTENSITYMAP_UV " + t.specularIntensityMapUv : "",
    t.transmissionMapUv ? "#define TRANSMISSIONMAP_UV " + t.transmissionMapUv : "",
    t.thicknessMapUv ? "#define THICKNESSMAP_UV " + t.thicknessMapUv : "",
    //
    t.vertexTangents && t.flatShading === !1 ? "#define USE_TANGENT" : "",
    t.vertexColors ? "#define USE_COLOR" : "",
    t.vertexAlphas ? "#define USE_COLOR_ALPHA" : "",
    t.vertexUv1s ? "#define USE_UV1" : "",
    t.vertexUv2s ? "#define USE_UV2" : "",
    t.vertexUv3s ? "#define USE_UV3" : "",
    t.pointsUvs ? "#define USE_POINTS_UV" : "",
    t.flatShading ? "#define FLAT_SHADED" : "",
    t.skinning ? "#define USE_SKINNING" : "",
    t.morphTargets ? "#define USE_MORPHTARGETS" : "",
    t.morphNormals && t.flatShading === !1 ? "#define USE_MORPHNORMALS" : "",
    t.morphColors && t.isWebGL2 ? "#define USE_MORPHCOLORS" : "",
    t.morphTargetsCount > 0 && t.isWebGL2 ? "#define MORPHTARGETS_TEXTURE" : "",
    t.morphTargetsCount > 0 && t.isWebGL2 ? "#define MORPHTARGETS_TEXTURE_STRIDE " + t.morphTextureStride : "",
    t.morphTargetsCount > 0 && t.isWebGL2 ? "#define MORPHTARGETS_COUNT " + t.morphTargetsCount : "",
    t.doubleSided ? "#define DOUBLE_SIDED" : "",
    t.flipSided ? "#define FLIP_SIDED" : "",
    t.shadowMapEnabled ? "#define USE_SHADOWMAP" : "",
    t.shadowMapEnabled ? "#define " + l : "",
    t.sizeAttenuation ? "#define USE_SIZEATTENUATION" : "",
    t.useLegacyLights ? "#define LEGACY_LIGHTS" : "",
    t.logarithmicDepthBuffer ? "#define USE_LOGDEPTHBUF" : "",
    t.logarithmicDepthBuffer && t.rendererExtensionFragDepth ? "#define USE_LOGDEPTHBUF_EXT" : "",
    "uniform mat4 modelMatrix;",
    "uniform mat4 modelViewMatrix;",
    "uniform mat4 projectionMatrix;",
    "uniform mat4 viewMatrix;",
    "uniform mat3 normalMatrix;",
    "uniform vec3 cameraPosition;",
    "uniform bool isOrthographic;",
    "#ifdef USE_INSTANCING",
    "	attribute mat4 instanceMatrix;",
    "#endif",
    "#ifdef USE_INSTANCING_COLOR",
    "	attribute vec3 instanceColor;",
    "#endif",
    "attribute vec3 position;",
    "attribute vec3 normal;",
    "attribute vec2 uv;",
    "#ifdef USE_UV1",
    "	attribute vec2 uv1;",
    "#endif",
    "#ifdef USE_UV2",
    "	attribute vec2 uv2;",
    "#endif",
    "#ifdef USE_UV3",
    "	attribute vec2 uv3;",
    "#endif",
    "#ifdef USE_TANGENT",
    "	attribute vec4 tangent;",
    "#endif",
    "#if defined( USE_COLOR_ALPHA )",
    "	attribute vec4 color;",
    "#elif defined( USE_COLOR )",
    "	attribute vec3 color;",
    "#endif",
    "#if ( defined( USE_MORPHTARGETS ) && ! defined( MORPHTARGETS_TEXTURE ) )",
    "	attribute vec3 morphTarget0;",
    "	attribute vec3 morphTarget1;",
    "	attribute vec3 morphTarget2;",
    "	attribute vec3 morphTarget3;",
    "	#ifdef USE_MORPHNORMALS",
    "		attribute vec3 morphNormal0;",
    "		attribute vec3 morphNormal1;",
    "		attribute vec3 morphNormal2;",
    "		attribute vec3 morphNormal3;",
    "	#else",
    "		attribute vec3 morphTarget4;",
    "		attribute vec3 morphTarget5;",
    "		attribute vec3 morphTarget6;",
    "		attribute vec3 morphTarget7;",
    "	#endif",
    "#endif",
    "#ifdef USE_SKINNING",
    "	attribute vec4 skinIndex;",
    "	attribute vec4 skinWeight;",
    "#endif",
    `
`
  ].filter(Mr).join(`
`), p = [
    m,
    Nf(t),
    "#define SHADER_TYPE " + t.shaderType,
    "#define SHADER_NAME " + t.shaderName,
    x,
    t.useFog && t.fog ? "#define USE_FOG" : "",
    t.useFog && t.fogExp2 ? "#define FOG_EXP2" : "",
    t.map ? "#define USE_MAP" : "",
    t.matcap ? "#define USE_MATCAP" : "",
    t.envMap ? "#define USE_ENVMAP" : "",
    t.envMap ? "#define " + c : "",
    t.envMap ? "#define " + u : "",
    t.envMap ? "#define " + f : "",
    h ? "#define CUBEUV_TEXEL_WIDTH " + h.texelWidth : "",
    h ? "#define CUBEUV_TEXEL_HEIGHT " + h.texelHeight : "",
    h ? "#define CUBEUV_MAX_MIP " + h.maxMip + ".0" : "",
    t.lightMap ? "#define USE_LIGHTMAP" : "",
    t.aoMap ? "#define USE_AOMAP" : "",
    t.bumpMap ? "#define USE_BUMPMAP" : "",
    t.normalMap ? "#define USE_NORMALMAP" : "",
    t.normalMapObjectSpace ? "#define USE_NORMALMAP_OBJECTSPACE" : "",
    t.normalMapTangentSpace ? "#define USE_NORMALMAP_TANGENTSPACE" : "",
    t.emissiveMap ? "#define USE_EMISSIVEMAP" : "",
    t.anisotropy ? "#define USE_ANISOTROPY" : "",
    t.anisotropyMap ? "#define USE_ANISOTROPYMAP" : "",
    t.clearcoat ? "#define USE_CLEARCOAT" : "",
    t.clearcoatMap ? "#define USE_CLEARCOATMAP" : "",
    t.clearcoatRoughnessMap ? "#define USE_CLEARCOAT_ROUGHNESSMAP" : "",
    t.clearcoatNormalMap ? "#define USE_CLEARCOAT_NORMALMAP" : "",
    t.iridescence ? "#define USE_IRIDESCENCE" : "",
    t.iridescenceMap ? "#define USE_IRIDESCENCEMAP" : "",
    t.iridescenceThicknessMap ? "#define USE_IRIDESCENCE_THICKNESSMAP" : "",
    t.specularMap ? "#define USE_SPECULARMAP" : "",
    t.specularColorMap ? "#define USE_SPECULAR_COLORMAP" : "",
    t.specularIntensityMap ? "#define USE_SPECULAR_INTENSITYMAP" : "",
    t.roughnessMap ? "#define USE_ROUGHNESSMAP" : "",
    t.metalnessMap ? "#define USE_METALNESSMAP" : "",
    t.alphaMap ? "#define USE_ALPHAMAP" : "",
    t.alphaTest ? "#define USE_ALPHATEST" : "",
    t.alphaHash ? "#define USE_ALPHAHASH" : "",
    t.sheen ? "#define USE_SHEEN" : "",
    t.sheenColorMap ? "#define USE_SHEEN_COLORMAP" : "",
    t.sheenRoughnessMap ? "#define USE_SHEEN_ROUGHNESSMAP" : "",
    t.transmission ? "#define USE_TRANSMISSION" : "",
    t.transmissionMap ? "#define USE_TRANSMISSIONMAP" : "",
    t.thicknessMap ? "#define USE_THICKNESSMAP" : "",
    t.vertexTangents && t.flatShading === !1 ? "#define USE_TANGENT" : "",
    t.vertexColors || t.instancingColor ? "#define USE_COLOR" : "",
    t.vertexAlphas ? "#define USE_COLOR_ALPHA" : "",
    t.vertexUv1s ? "#define USE_UV1" : "",
    t.vertexUv2s ? "#define USE_UV2" : "",
    t.vertexUv3s ? "#define USE_UV3" : "",
    t.pointsUvs ? "#define USE_POINTS_UV" : "",
    t.gradientMap ? "#define USE_GRADIENTMAP" : "",
    t.flatShading ? "#define FLAT_SHADED" : "",
    t.doubleSided ? "#define DOUBLE_SIDED" : "",
    t.flipSided ? "#define FLIP_SIDED" : "",
    t.shadowMapEnabled ? "#define USE_SHADOWMAP" : "",
    t.shadowMapEnabled ? "#define " + l : "",
    t.premultipliedAlpha ? "#define PREMULTIPLIED_ALPHA" : "",
    t.useLegacyLights ? "#define LEGACY_LIGHTS" : "",
    t.decodeVideoTexture ? "#define DECODE_VIDEO_TEXTURE" : "",
    t.logarithmicDepthBuffer ? "#define USE_LOGDEPTHBUF" : "",
    t.logarithmicDepthBuffer && t.rendererExtensionFragDepth ? "#define USE_LOGDEPTHBUF_EXT" : "",
    "uniform mat4 viewMatrix;",
    "uniform vec3 cameraPosition;",
    "uniform bool isOrthographic;",
    t.toneMapping !== Oi ? "#define TONE_MAPPING" : "",
    t.toneMapping !== Oi ? Qe.tonemapping_pars_fragment : "",
    // this code is required here because it is used by the toneMapping() function defined below
    t.toneMapping !== Oi ? TA("toneMapping", t.toneMapping) : "",
    t.dithering ? "#define DITHERING" : "",
    t.opaque ? "#define OPAQUE" : "",
    Qe.colorspace_pars_fragment,
    // this code is required here because it is used by the various encoding/decoding function defined below
    EA("linearToOutputTexel", t.outputColorSpace),
    t.useDepthPacking ? "#define DEPTH_PACKING " + t.depthPacking : "",
    `
`
  ].filter(Mr).join(`
`)), o = $l(o), o = If(o, t), o = Uf(o, t), a = $l(a), a = If(a, t), a = Uf(a, t), o = Of(o), a = Of(a), t.isWebGL2 && t.isRawShaderMaterial !== !0 && (y = `#version 300 es
`, d = [
    "precision mediump sampler2DArray;",
    "#define attribute in",
    "#define varying out",
    "#define texture2D texture"
  ].join(`
`) + `
` + d, p = [
    "#define varying in",
    t.glslVersion === tf ? "" : "layout(location = 0) out highp vec4 pc_fragColor;",
    t.glslVersion === tf ? "" : "#define gl_FragColor pc_fragColor",
    "#define gl_FragDepthEXT gl_FragDepth",
    "#define texture2D texture",
    "#define textureCube texture",
    "#define texture2DProj textureProj",
    "#define texture2DLodEXT textureLod",
    "#define texture2DProjLodEXT textureProjLod",
    "#define textureCubeLodEXT textureLod",
    "#define texture2DGradEXT textureGrad",
    "#define texture2DProjGradEXT textureProjGrad",
    "#define textureCubeGradEXT textureGrad"
  ].join(`
`) + `
` + p);
  const g = y + d + o, T = y + p + a, P = Lf(s, s.VERTEX_SHADER, g), D = Lf(s, s.FRAGMENT_SHADER, T);
  if (s.attachShader(_, P), s.attachShader(_, D), t.index0AttributeName !== void 0 ? s.bindAttribLocation(_, 0, t.index0AttributeName) : t.morphTargets === !0 && s.bindAttribLocation(_, 0, "position"), s.linkProgram(_), n.debug.checkShaderErrors) {
    const S = s.getProgramInfoLog(_).trim(), w = s.getShaderInfoLog(P).trim(), j = s.getShaderInfoLog(D).trim();
    let K = !0, F = !0;
    if (s.getProgramParameter(_, s.LINK_STATUS) === !1)
      if (K = !1, typeof n.debug.onShaderError == "function")
        n.debug.onShaderError(s, _, P, D);
      else {
        const V = Df(s, P, "vertex"), X = Df(s, D, "fragment");
        console.error(
          "THREE.WebGLProgram: Shader Error " + s.getError() + " - VALIDATE_STATUS " + s.getProgramParameter(_, s.VALIDATE_STATUS) + `

Program Info Log: ` + S + `
` + V + `
` + X
        );
      }
    else S !== "" ? console.warn("THREE.WebGLProgram: Program Info Log:", S) : (w === "" || j === "") && (F = !1);
    F && (this.diagnostics = {
      runnable: K,
      programLog: S,
      vertexShader: {
        log: w,
        prefix: d
      },
      fragmentShader: {
        log: j,
        prefix: p
      }
    });
  }
  s.deleteShader(P), s.deleteShader(D);
  let A;
  this.getUniforms = function() {
    return A === void 0 && (A = new La(s, _)), A;
  };
  let G;
  return this.getAttributes = function() {
    return G === void 0 && (G = RA(s, _)), G;
  }, this.destroy = function() {
    i.releaseStatesOfProgram(this), s.deleteProgram(_), this.program = void 0;
  }, this.type = t.shaderType, this.name = t.shaderName, this.id = MA++, this.cacheKey = e, this.usedTimes = 1, this.program = _, this.vertexShader = P, this.fragmentShader = D, this;
}
let zA = 0;
class HA {
  constructor() {
    this.shaderCache = /* @__PURE__ */ new Map(), this.materialCache = /* @__PURE__ */ new Map();
  }
  update(e) {
    const t = e.vertexShader, i = e.fragmentShader, s = this._getShaderStage(t), r = this._getShaderStage(i), o = this._getShaderCacheForMaterial(e);
    return o.has(s) === !1 && (o.add(s), s.usedTimes++), o.has(r) === !1 && (o.add(r), r.usedTimes++), this;
  }
  remove(e) {
    const t = this.materialCache.get(e);
    for (const i of t)
      i.usedTimes--, i.usedTimes === 0 && this.shaderCache.delete(i.code);
    return this.materialCache.delete(e), this;
  }
  getVertexShaderID(e) {
    return this._getShaderStage(e.vertexShader).id;
  }
  getFragmentShaderID(e) {
    return this._getShaderStage(e.fragmentShader).id;
  }
  dispose() {
    this.shaderCache.clear(), this.materialCache.clear();
  }
  _getShaderCacheForMaterial(e) {
    const t = this.materialCache;
    let i = t.get(e);
    return i === void 0 && (i = /* @__PURE__ */ new Set(), t.set(e, i)), i;
  }
  _getShaderStage(e) {
    const t = this.shaderCache;
    let i = t.get(e);
    return i === void 0 && (i = new GA(e), t.set(e, i)), i;
  }
}
class GA {
  constructor(e) {
    this.id = zA++, this.code = e, this.usedTimes = 0;
  }
}
function VA(n, e, t, i, s, r, o) {
  const a = new $d(), l = new HA(), c = [], u = s.isWebGL2, f = s.logarithmicDepthBuffer, h = s.vertexTextures;
  let m = s.precision;
  const x = {
    MeshDepthMaterial: "depth",
    MeshDistanceMaterial: "distanceRGBA",
    MeshNormalMaterial: "normal",
    MeshBasicMaterial: "basic",
    MeshLambertMaterial: "lambert",
    MeshPhongMaterial: "phong",
    MeshToonMaterial: "toon",
    MeshStandardMaterial: "physical",
    MeshPhysicalMaterial: "physical",
    MeshMatcapMaterial: "matcap",
    LineBasicMaterial: "basic",
    LineDashedMaterial: "dashed",
    PointsMaterial: "points",
    ShadowMaterial: "shadow",
    SpriteMaterial: "sprite"
  };
  function _(S) {
    return S === 0 ? "uv" : `uv${S}`;
  }
  function d(S, w, j, K, F) {
    const V = K.fog, X = F.geometry, oe = S.isMeshStandardMaterial ? K.environment : null, W = (S.isMeshStandardMaterial ? t : e).get(S.envMap || oe), Z = W && W.mapping === co ? W.image.height : null, me = x[S.type];
    S.precision !== null && (m = s.getMaxPrecision(S.precision), m !== S.precision && console.warn("THREE.WebGLProgram.getParameters:", S.precision, "not supported, using", m, "instead."));
    const be = X.morphAttributes.position || X.morphAttributes.normal || X.morphAttributes.color, $ = be !== void 0 ? be.length : 0;
    let N = 0;
    X.morphAttributes.position !== void 0 && (N = 1), X.morphAttributes.normal !== void 0 && (N = 2), X.morphAttributes.color !== void 0 && (N = 3);
    let te, _e, we, Ue;
    if (me) {
      const Ee = kn[me];
      te = Ee.vertexShader, _e = Ee.fragmentShader;
    } else
      te = S.vertexShader, _e = S.fragmentShader, l.update(S), we = l.getVertexShaderID(S), Ue = l.getFragmentShaderID(S);
    const z = n.getRenderTarget(), ae = F.isInstancedMesh === !0, le = !!S.map, Re = !!S.matcap, Pe = !!W, v = !!S.aoMap, I = !!S.lightMap, O = !!S.bumpMap, q = !!S.normalMap, Y = !!S.displacementMap, ie = !!S.emissiveMap, xe = !!S.metalnessMap, ce = !!S.roughnessMap, ge = S.anisotropy > 0, ue = S.clearcoat > 0, Oe = S.iridescence > 0, E = S.sheen > 0, M = S.transmission > 0, k = ge && !!S.anisotropyMap, pe = ue && !!S.clearcoatMap, fe = ue && !!S.clearcoatNormalMap, ye = ue && !!S.clearcoatRoughnessMap, Le = Oe && !!S.iridescenceMap, Se = Oe && !!S.iridescenceThicknessMap, J = E && !!S.sheenColorMap, U = E && !!S.sheenRoughnessMap, Me = !!S.specularMap, De = !!S.specularColorMap, Ae = !!S.specularIntensityMap, Ce = M && !!S.transmissionMap, Ge = M && !!S.thicknessMap, Ze = !!S.gradientMap, C = !!S.alphaMap, R = S.alphaTest > 0, B = !!S.alphaHash, ve = !!S.extensions, Te = !!X.attributes.uv1, je = !!X.attributes.uv2, it = !!X.attributes.uv3;
    let ct = Oi;
    return S.toneMapped && (z === null || z.isXRRenderTarget === !0) && (ct = n.toneMapping), {
      isWebGL2: u,
      shaderID: me,
      shaderType: S.type,
      shaderName: S.name,
      vertexShader: te,
      fragmentShader: _e,
      defines: S.defines,
      customVertexShaderID: we,
      customFragmentShaderID: Ue,
      isRawShaderMaterial: S.isRawShaderMaterial === !0,
      glslVersion: S.glslVersion,
      precision: m,
      instancing: ae,
      instancingColor: ae && F.instanceColor !== null,
      supportsVertexTextures: h,
      outputColorSpace: z === null ? n.outputColorSpace : z.isXRRenderTarget === !0 ? z.texture.colorSpace : Wn,
      map: le,
      matcap: Re,
      envMap: Pe,
      envMapMode: Pe && W.mapping,
      envMapCubeUVHeight: Z,
      aoMap: v,
      lightMap: I,
      bumpMap: O,
      normalMap: q,
      displacementMap: h && Y,
      emissiveMap: ie,
      normalMapObjectSpace: q && S.normalMapType === Yb,
      normalMapTangentSpace: q && S.normalMapType === Hd,
      metalnessMap: xe,
      roughnessMap: ce,
      anisotropy: ge,
      anisotropyMap: k,
      clearcoat: ue,
      clearcoatMap: pe,
      clearcoatNormalMap: fe,
      clearcoatRoughnessMap: ye,
      iridescence: Oe,
      iridescenceMap: Le,
      iridescenceThicknessMap: Se,
      sheen: E,
      sheenColorMap: J,
      sheenRoughnessMap: U,
      specularMap: Me,
      specularColorMap: De,
      specularIntensityMap: Ae,
      transmission: M,
      transmissionMap: Ce,
      thicknessMap: Ge,
      gradientMap: Ze,
      opaque: S.transparent === !1 && S.blending === Hs,
      alphaMap: C,
      alphaTest: R,
      alphaHash: B,
      combine: S.combine,
      //
      mapUv: le && _(S.map.channel),
      aoMapUv: v && _(S.aoMap.channel),
      lightMapUv: I && _(S.lightMap.channel),
      bumpMapUv: O && _(S.bumpMap.channel),
      normalMapUv: q && _(S.normalMap.channel),
      displacementMapUv: Y && _(S.displacementMap.channel),
      emissiveMapUv: ie && _(S.emissiveMap.channel),
      metalnessMapUv: xe && _(S.metalnessMap.channel),
      roughnessMapUv: ce && _(S.roughnessMap.channel),
      anisotropyMapUv: k && _(S.anisotropyMap.channel),
      clearcoatMapUv: pe && _(S.clearcoatMap.channel),
      clearcoatNormalMapUv: fe && _(S.clearcoatNormalMap.channel),
      clearcoatRoughnessMapUv: ye && _(S.clearcoatRoughnessMap.channel),
      iridescenceMapUv: Le && _(S.iridescenceMap.channel),
      iridescenceThicknessMapUv: Se && _(S.iridescenceThicknessMap.channel),
      sheenColorMapUv: J && _(S.sheenColorMap.channel),
      sheenRoughnessMapUv: U && _(S.sheenRoughnessMap.channel),
      specularMapUv: Me && _(S.specularMap.channel),
      specularColorMapUv: De && _(S.specularColorMap.channel),
      specularIntensityMapUv: Ae && _(S.specularIntensityMap.channel),
      transmissionMapUv: Ce && _(S.transmissionMap.channel),
      thicknessMapUv: Ge && _(S.thicknessMap.channel),
      alphaMapUv: C && _(S.alphaMap.channel),
      //
      vertexTangents: !!X.attributes.tangent && (q || ge),
      vertexColors: S.vertexColors,
      vertexAlphas: S.vertexColors === !0 && !!X.attributes.color && X.attributes.color.itemSize === 4,
      vertexUv1s: Te,
      vertexUv2s: je,
      vertexUv3s: it,
      pointsUvs: F.isPoints === !0 && !!X.attributes.uv && (le || C),
      fog: !!V,
      useFog: S.fog === !0,
      fogExp2: V && V.isFogExp2,
      flatShading: S.flatShading === !0,
      sizeAttenuation: S.sizeAttenuation === !0,
      logarithmicDepthBuffer: f,
      skinning: F.isSkinnedMesh === !0,
      morphTargets: X.morphAttributes.position !== void 0,
      morphNormals: X.morphAttributes.normal !== void 0,
      morphColors: X.morphAttributes.color !== void 0,
      morphTargetsCount: $,
      morphTextureStride: N,
      numDirLights: w.directional.length,
      numPointLights: w.point.length,
      numSpotLights: w.spot.length,
      numSpotLightMaps: w.spotLightMap.length,
      numRectAreaLights: w.rectArea.length,
      numHemiLights: w.hemi.length,
      numDirLightShadows: w.directionalShadowMap.length,
      numPointLightShadows: w.pointShadowMap.length,
      numSpotLightShadows: w.spotShadowMap.length,
      numSpotLightShadowsWithMaps: w.numSpotLightShadowsWithMaps,
      numClippingPlanes: o.numPlanes,
      numClipIntersection: o.numIntersection,
      dithering: S.dithering,
      shadowMapEnabled: n.shadowMap.enabled && j.length > 0,
      shadowMapType: n.shadowMap.type,
      toneMapping: ct,
      useLegacyLights: n._useLegacyLights,
      decodeVideoTexture: le && S.map.isVideoTexture === !0 && S.map.colorSpace === _t,
      premultipliedAlpha: S.premultipliedAlpha,
      doubleSided: S.side === yn,
      flipSided: S.side === rn,
      useDepthPacking: S.depthPacking >= 0,
      depthPacking: S.depthPacking || 0,
      index0AttributeName: S.index0AttributeName,
      extensionDerivatives: ve && S.extensions.derivatives === !0,
      extensionFragDepth: ve && S.extensions.fragDepth === !0,
      extensionDrawBuffers: ve && S.extensions.drawBuffers === !0,
      extensionShaderTextureLOD: ve && S.extensions.shaderTextureLOD === !0,
      rendererExtensionFragDepth: u || i.has("EXT_frag_depth"),
      rendererExtensionDrawBuffers: u || i.has("WEBGL_draw_buffers"),
      rendererExtensionShaderTextureLod: u || i.has("EXT_shader_texture_lod"),
      customProgramCacheKey: S.customProgramCacheKey()
    };
  }
  function p(S) {
    const w = [];
    if (S.shaderID ? w.push(S.shaderID) : (w.push(S.customVertexShaderID), w.push(S.customFragmentShaderID)), S.defines !== void 0)
      for (const j in S.defines)
        w.push(j), w.push(S.defines[j]);
    return S.isRawShaderMaterial === !1 && (y(w, S), g(w, S), w.push(n.outputColorSpace)), w.push(S.customProgramCacheKey), w.join();
  }
  function y(S, w) {
    S.push(w.precision), S.push(w.outputColorSpace), S.push(w.envMapMode), S.push(w.envMapCubeUVHeight), S.push(w.mapUv), S.push(w.alphaMapUv), S.push(w.lightMapUv), S.push(w.aoMapUv), S.push(w.bumpMapUv), S.push(w.normalMapUv), S.push(w.displacementMapUv), S.push(w.emissiveMapUv), S.push(w.metalnessMapUv), S.push(w.roughnessMapUv), S.push(w.anisotropyMapUv), S.push(w.clearcoatMapUv), S.push(w.clearcoatNormalMapUv), S.push(w.clearcoatRoughnessMapUv), S.push(w.iridescenceMapUv), S.push(w.iridescenceThicknessMapUv), S.push(w.sheenColorMapUv), S.push(w.sheenRoughnessMapUv), S.push(w.specularMapUv), S.push(w.specularColorMapUv), S.push(w.specularIntensityMapUv), S.push(w.transmissionMapUv), S.push(w.thicknessMapUv), S.push(w.combine), S.push(w.fogExp2), S.push(w.sizeAttenuation), S.push(w.morphTargetsCount), S.push(w.morphAttributeCount), S.push(w.numDirLights), S.push(w.numPointLights), S.push(w.numSpotLights), S.push(w.numSpotLightMaps), S.push(w.numHemiLights), S.push(w.numRectAreaLights), S.push(w.numDirLightShadows), S.push(w.numPointLightShadows), S.push(w.numSpotLightShadows), S.push(w.numSpotLightShadowsWithMaps), S.push(w.shadowMapType), S.push(w.toneMapping), S.push(w.numClippingPlanes), S.push(w.numClipIntersection), S.push(w.depthPacking);
  }
  function g(S, w) {
    a.disableAll(), w.isWebGL2 && a.enable(0), w.supportsVertexTextures && a.enable(1), w.instancing && a.enable(2), w.instancingColor && a.enable(3), w.matcap && a.enable(4), w.envMap && a.enable(5), w.normalMapObjectSpace && a.enable(6), w.normalMapTangentSpace && a.enable(7), w.clearcoat && a.enable(8), w.iridescence && a.enable(9), w.alphaTest && a.enable(10), w.vertexColors && a.enable(11), w.vertexAlphas && a.enable(12), w.vertexUv1s && a.enable(13), w.vertexUv2s && a.enable(14), w.vertexUv3s && a.enable(15), w.vertexTangents && a.enable(16), w.anisotropy && a.enable(17), S.push(a.mask), a.disableAll(), w.fog && a.enable(0), w.useFog && a.enable(1), w.flatShading && a.enable(2), w.logarithmicDepthBuffer && a.enable(3), w.skinning && a.enable(4), w.morphTargets && a.enable(5), w.morphNormals && a.enable(6), w.morphColors && a.enable(7), w.premultipliedAlpha && a.enable(8), w.shadowMapEnabled && a.enable(9), w.useLegacyLights && a.enable(10), w.doubleSided && a.enable(11), w.flipSided && a.enable(12), w.useDepthPacking && a.enable(13), w.dithering && a.enable(14), w.transmission && a.enable(15), w.sheen && a.enable(16), w.opaque && a.enable(17), w.pointsUvs && a.enable(18), w.decodeVideoTexture && a.enable(19), S.push(a.mask);
  }
  function T(S) {
    const w = x[S.type];
    let j;
    if (w) {
      const K = kn[w];
      j = Qd.clone(K.uniforms);
    } else
      j = S.uniforms;
    return j;
  }
  function P(S, w) {
    let j;
    for (let K = 0, F = c.length; K < F; K++) {
      const V = c[K];
      if (V.cacheKey === w) {
        j = V, ++j.usedTimes;
        break;
      }
    }
    return j === void 0 && (j = new BA(n, w, S, r), c.push(j)), j;
  }
  function D(S) {
    if (--S.usedTimes === 0) {
      const w = c.indexOf(S);
      c[w] = c[c.length - 1], c.pop(), S.destroy();
    }
  }
  function A(S) {
    l.remove(S);
  }
  function G() {
    l.dispose();
  }
  return {
    getParameters: d,
    getProgramCacheKey: p,
    getUniforms: T,
    acquireProgram: P,
    releaseProgram: D,
    releaseShaderCache: A,
    // Exposed for resource monitoring & error feedback via renderer.info:
    programs: c,
    dispose: G
  };
}
function WA() {
  let n = /* @__PURE__ */ new WeakMap();
  function e(r) {
    let o = n.get(r);
    return o === void 0 && (o = {}, n.set(r, o)), o;
  }
  function t(r) {
    n.delete(r);
  }
  function i(r, o, a) {
    n.get(r)[o] = a;
  }
  function s() {
    n = /* @__PURE__ */ new WeakMap();
  }
  return {
    get: e,
    remove: t,
    update: i,
    dispose: s
  };
}
function jA(n, e) {
  return n.groupOrder !== e.groupOrder ? n.groupOrder - e.groupOrder : n.renderOrder !== e.renderOrder ? n.renderOrder - e.renderOrder : n.material.id !== e.material.id ? n.material.id - e.material.id : n.z !== e.z ? n.z - e.z : n.id - e.id;
}
function Ff(n, e) {
  return n.groupOrder !== e.groupOrder ? n.groupOrder - e.groupOrder : n.renderOrder !== e.renderOrder ? n.renderOrder - e.renderOrder : n.z !== e.z ? e.z - n.z : n.id - e.id;
}
function kf() {
  const n = [];
  let e = 0;
  const t = [], i = [], s = [];
  function r() {
    e = 0, t.length = 0, i.length = 0, s.length = 0;
  }
  function o(f, h, m, x, _, d) {
    let p = n[e];
    return p === void 0 ? (p = {
      id: f.id,
      object: f,
      geometry: h,
      material: m,
      groupOrder: x,
      renderOrder: f.renderOrder,
      z: _,
      group: d
    }, n[e] = p) : (p.id = f.id, p.object = f, p.geometry = h, p.material = m, p.groupOrder = x, p.renderOrder = f.renderOrder, p.z = _, p.group = d), e++, p;
  }
  function a(f, h, m, x, _, d) {
    const p = o(f, h, m, x, _, d);
    m.transmission > 0 ? i.push(p) : m.transparent === !0 ? s.push(p) : t.push(p);
  }
  function l(f, h, m, x, _, d) {
    const p = o(f, h, m, x, _, d);
    m.transmission > 0 ? i.unshift(p) : m.transparent === !0 ? s.unshift(p) : t.unshift(p);
  }
  function c(f, h) {
    t.length > 1 && t.sort(f || jA), i.length > 1 && i.sort(h || Ff), s.length > 1 && s.sort(h || Ff);
  }
  function u() {
    for (let f = e, h = n.length; f < h; f++) {
      const m = n[f];
      if (m.id === null) break;
      m.id = null, m.object = null, m.geometry = null, m.material = null, m.group = null;
    }
  }
  return {
    opaque: t,
    transmissive: i,
    transparent: s,
    init: r,
    push: a,
    unshift: l,
    finish: u,
    sort: c
  };
}
function XA() {
  let n = /* @__PURE__ */ new WeakMap();
  function e(i, s) {
    const r = n.get(i);
    let o;
    return r === void 0 ? (o = new kf(), n.set(i, [o])) : s >= r.length ? (o = new kf(), r.push(o)) : o = r[s], o;
  }
  function t() {
    n = /* @__PURE__ */ new WeakMap();
  }
  return {
    get: e,
    dispose: t
  };
}
function $A() {
  const n = {};
  return {
    get: function(e) {
      if (n[e.id] !== void 0)
        return n[e.id];
      let t;
      switch (e.type) {
        case "DirectionalLight":
          t = {
            direction: new H(),
            color: new rt()
          };
          break;
        case "SpotLight":
          t = {
            position: new H(),
            direction: new H(),
            color: new rt(),
            distance: 0,
            coneCos: 0,
            penumbraCos: 0,
            decay: 0
          };
          break;
        case "PointLight":
          t = {
            position: new H(),
            color: new rt(),
            distance: 0,
            decay: 0
          };
          break;
        case "HemisphereLight":
          t = {
            direction: new H(),
            skyColor: new rt(),
            groundColor: new rt()
          };
          break;
        case "RectAreaLight":
          t = {
            color: new rt(),
            position: new H(),
            halfWidth: new H(),
            halfHeight: new H()
          };
          break;
      }
      return n[e.id] = t, t;
    }
  };
}
function qA() {
  const n = {};
  return {
    get: function(e) {
      if (n[e.id] !== void 0)
        return n[e.id];
      let t;
      switch (e.type) {
        case "DirectionalLight":
          t = {
            shadowBias: 0,
            shadowNormalBias: 0,
            shadowRadius: 1,
            shadowMapSize: new He()
          };
          break;
        case "SpotLight":
          t = {
            shadowBias: 0,
            shadowNormalBias: 0,
            shadowRadius: 1,
            shadowMapSize: new He()
          };
          break;
        case "PointLight":
          t = {
            shadowBias: 0,
            shadowNormalBias: 0,
            shadowRadius: 1,
            shadowMapSize: new He(),
            shadowCameraNear: 1,
            shadowCameraFar: 1e3
          };
          break;
      }
      return n[e.id] = t, t;
    }
  };
}
let YA = 0;
function KA(n, e) {
  return (e.castShadow ? 2 : 0) - (n.castShadow ? 2 : 0) + (e.map ? 1 : 0) - (n.map ? 1 : 0);
}
function ZA(n, e) {
  const t = new $A(), i = qA(), s = {
    version: 0,
    hash: {
      directionalLength: -1,
      pointLength: -1,
      spotLength: -1,
      rectAreaLength: -1,
      hemiLength: -1,
      numDirectionalShadows: -1,
      numPointShadows: -1,
      numSpotShadows: -1,
      numSpotMaps: -1
    },
    ambient: [0, 0, 0],
    probe: [],
    directional: [],
    directionalShadow: [],
    directionalShadowMap: [],
    directionalShadowMatrix: [],
    spot: [],
    spotLightMap: [],
    spotShadow: [],
    spotShadowMap: [],
    spotLightMatrix: [],
    rectArea: [],
    rectAreaLTC1: null,
    rectAreaLTC2: null,
    point: [],
    pointShadow: [],
    pointShadowMap: [],
    pointShadowMatrix: [],
    hemi: [],
    numSpotLightShadowsWithMaps: 0
  };
  for (let u = 0; u < 9; u++) s.probe.push(new H());
  const r = new H(), o = new Tt(), a = new Tt();
  function l(u, f) {
    let h = 0, m = 0, x = 0;
    for (let j = 0; j < 9; j++) s.probe[j].set(0, 0, 0);
    let _ = 0, d = 0, p = 0, y = 0, g = 0, T = 0, P = 0, D = 0, A = 0, G = 0;
    u.sort(KA);
    const S = f === !0 ? Math.PI : 1;
    for (let j = 0, K = u.length; j < K; j++) {
      const F = u[j], V = F.color, X = F.intensity, oe = F.distance, W = F.shadow && F.shadow.map ? F.shadow.map.texture : null;
      if (F.isAmbientLight)
        h += V.r * X * S, m += V.g * X * S, x += V.b * X * S;
      else if (F.isLightProbe)
        for (let Z = 0; Z < 9; Z++)
          s.probe[Z].addScaledVector(F.sh.coefficients[Z], X);
      else if (F.isDirectionalLight) {
        const Z = t.get(F);
        if (Z.color.copy(F.color).multiplyScalar(F.intensity * S), F.castShadow) {
          const me = F.shadow, be = i.get(F);
          be.shadowBias = me.bias, be.shadowNormalBias = me.normalBias, be.shadowRadius = me.radius, be.shadowMapSize = me.mapSize, s.directionalShadow[_] = be, s.directionalShadowMap[_] = W, s.directionalShadowMatrix[_] = F.shadow.matrix, T++;
        }
        s.directional[_] = Z, _++;
      } else if (F.isSpotLight) {
        const Z = t.get(F);
        Z.position.setFromMatrixPosition(F.matrixWorld), Z.color.copy(V).multiplyScalar(X * S), Z.distance = oe, Z.coneCos = Math.cos(F.angle), Z.penumbraCos = Math.cos(F.angle * (1 - F.penumbra)), Z.decay = F.decay, s.spot[p] = Z;
        const me = F.shadow;
        if (F.map && (s.spotLightMap[A] = F.map, A++, me.updateMatrices(F), F.castShadow && G++), s.spotLightMatrix[p] = me.matrix, F.castShadow) {
          const be = i.get(F);
          be.shadowBias = me.bias, be.shadowNormalBias = me.normalBias, be.shadowRadius = me.radius, be.shadowMapSize = me.mapSize, s.spotShadow[p] = be, s.spotShadowMap[p] = W, D++;
        }
        p++;
      } else if (F.isRectAreaLight) {
        const Z = t.get(F);
        Z.color.copy(V).multiplyScalar(X), Z.halfWidth.set(F.width * 0.5, 0, 0), Z.halfHeight.set(0, F.height * 0.5, 0), s.rectArea[y] = Z, y++;
      } else if (F.isPointLight) {
        const Z = t.get(F);
        if (Z.color.copy(F.color).multiplyScalar(F.intensity * S), Z.distance = F.distance, Z.decay = F.decay, F.castShadow) {
          const me = F.shadow, be = i.get(F);
          be.shadowBias = me.bias, be.shadowNormalBias = me.normalBias, be.shadowRadius = me.radius, be.shadowMapSize = me.mapSize, be.shadowCameraNear = me.camera.near, be.shadowCameraFar = me.camera.far, s.pointShadow[d] = be, s.pointShadowMap[d] = W, s.pointShadowMatrix[d] = F.shadow.matrix, P++;
        }
        s.point[d] = Z, d++;
      } else if (F.isHemisphereLight) {
        const Z = t.get(F);
        Z.skyColor.copy(F.color).multiplyScalar(X * S), Z.groundColor.copy(F.groundColor).multiplyScalar(X * S), s.hemi[g] = Z, g++;
      }
    }
    y > 0 && (e.isWebGL2 || n.has("OES_texture_float_linear") === !0 ? (s.rectAreaLTC1 = Ie.LTC_FLOAT_1, s.rectAreaLTC2 = Ie.LTC_FLOAT_2) : n.has("OES_texture_half_float_linear") === !0 ? (s.rectAreaLTC1 = Ie.LTC_HALF_1, s.rectAreaLTC2 = Ie.LTC_HALF_2) : console.error("THREE.WebGLRenderer: Unable to use RectAreaLight. Missing WebGL extensions.")), s.ambient[0] = h, s.ambient[1] = m, s.ambient[2] = x;
    const w = s.hash;
    (w.directionalLength !== _ || w.pointLength !== d || w.spotLength !== p || w.rectAreaLength !== y || w.hemiLength !== g || w.numDirectionalShadows !== T || w.numPointShadows !== P || w.numSpotShadows !== D || w.numSpotMaps !== A) && (s.directional.length = _, s.spot.length = p, s.rectArea.length = y, s.point.length = d, s.hemi.length = g, s.directionalShadow.length = T, s.directionalShadowMap.length = T, s.pointShadow.length = P, s.pointShadowMap.length = P, s.spotShadow.length = D, s.spotShadowMap.length = D, s.directionalShadowMatrix.length = T, s.pointShadowMatrix.length = P, s.spotLightMatrix.length = D + A - G, s.spotLightMap.length = A, s.numSpotLightShadowsWithMaps = G, w.directionalLength = _, w.pointLength = d, w.spotLength = p, w.rectAreaLength = y, w.hemiLength = g, w.numDirectionalShadows = T, w.numPointShadows = P, w.numSpotShadows = D, w.numSpotMaps = A, s.version = YA++);
  }
  function c(u, f) {
    let h = 0, m = 0, x = 0, _ = 0, d = 0;
    const p = f.matrixWorldInverse;
    for (let y = 0, g = u.length; y < g; y++) {
      const T = u[y];
      if (T.isDirectionalLight) {
        const P = s.directional[h];
        P.direction.setFromMatrixPosition(T.matrixWorld), r.setFromMatrixPosition(T.target.matrixWorld), P.direction.sub(r), P.direction.transformDirection(p), h++;
      } else if (T.isSpotLight) {
        const P = s.spot[x];
        P.position.setFromMatrixPosition(T.matrixWorld), P.position.applyMatrix4(p), P.direction.setFromMatrixPosition(T.matrixWorld), r.setFromMatrixPosition(T.target.matrixWorld), P.direction.sub(r), P.direction.transformDirection(p), x++;
      } else if (T.isRectAreaLight) {
        const P = s.rectArea[_];
        P.position.setFromMatrixPosition(T.matrixWorld), P.position.applyMatrix4(p), a.identity(), o.copy(T.matrixWorld), o.premultiply(p), a.extractRotation(o), P.halfWidth.set(T.width * 0.5, 0, 0), P.halfHeight.set(0, T.height * 0.5, 0), P.halfWidth.applyMatrix4(a), P.halfHeight.applyMatrix4(a), _++;
      } else if (T.isPointLight) {
        const P = s.point[m];
        P.position.setFromMatrixPosition(T.matrixWorld), P.position.applyMatrix4(p), m++;
      } else if (T.isHemisphereLight) {
        const P = s.hemi[d];
        P.direction.setFromMatrixPosition(T.matrixWorld), P.direction.transformDirection(p), d++;
      }
    }
  }
  return {
    setup: l,
    setupView: c,
    state: s
  };
}
function Bf(n, e) {
  const t = new ZA(n, e), i = [], s = [];
  function r() {
    i.length = 0, s.length = 0;
  }
  function o(f) {
    i.push(f);
  }
  function a(f) {
    s.push(f);
  }
  function l(f) {
    t.setup(i, f);
  }
  function c(f) {
    t.setupView(i, f);
  }
  return {
    init: r,
    state: {
      lightsArray: i,
      shadowsArray: s,
      lights: t
    },
    setupLights: l,
    setupLightsView: c,
    pushLight: o,
    pushShadow: a
  };
}
function JA(n, e) {
  let t = /* @__PURE__ */ new WeakMap();
  function i(r, o = 0) {
    const a = t.get(r);
    let l;
    return a === void 0 ? (l = new Bf(n, e), t.set(r, [l])) : o >= a.length ? (l = new Bf(n, e), a.push(l)) : l = a[o], l;
  }
  function s() {
    t = /* @__PURE__ */ new WeakMap();
  }
  return {
    get: i,
    dispose: s
  };
}
class QA extends ir {
  constructor(e) {
    super(), this.isMeshDepthMaterial = !0, this.type = "MeshDepthMaterial", this.depthPacking = $b, this.map = null, this.alphaMap = null, this.displacementMap = null, this.displacementScale = 1, this.displacementBias = 0, this.wireframe = !1, this.wireframeLinewidth = 1, this.setValues(e);
  }
  copy(e) {
    return super.copy(e), this.depthPacking = e.depthPacking, this.map = e.map, this.alphaMap = e.alphaMap, this.displacementMap = e.displacementMap, this.displacementScale = e.displacementScale, this.displacementBias = e.displacementBias, this.wireframe = e.wireframe, this.wireframeLinewidth = e.wireframeLinewidth, this;
  }
}
class ew extends ir {
  constructor(e) {
    super(), this.isMeshDistanceMaterial = !0, this.type = "MeshDistanceMaterial", this.map = null, this.alphaMap = null, this.displacementMap = null, this.displacementScale = 1, this.displacementBias = 0, this.setValues(e);
  }
  copy(e) {
    return super.copy(e), this.map = e.map, this.alphaMap = e.alphaMap, this.displacementMap = e.displacementMap, this.displacementScale = e.displacementScale, this.displacementBias = e.displacementBias, this;
  }
}
const tw = `void main() {
	gl_Position = vec4( position, 1.0 );
}`, nw = `uniform sampler2D shadow_pass;
uniform vec2 resolution;
uniform float radius;
#include <packing>
void main() {
	const float samples = float( VSM_SAMPLES );
	float mean = 0.0;
	float squared_mean = 0.0;
	float uvStride = samples <= 1.0 ? 0.0 : 2.0 / ( samples - 1.0 );
	float uvStart = samples <= 1.0 ? 0.0 : - 1.0;
	for ( float i = 0.0; i < samples; i ++ ) {
		float uvOffset = uvStart + i * uvStride;
		#ifdef HORIZONTAL_PASS
			vec2 distribution = unpackRGBATo2Half( texture2D( shadow_pass, ( gl_FragCoord.xy + vec2( uvOffset, 0.0 ) * radius ) / resolution ) );
			mean += distribution.x;
			squared_mean += distribution.y * distribution.y + distribution.x * distribution.x;
		#else
			float depth = unpackRGBAToDepth( texture2D( shadow_pass, ( gl_FragCoord.xy + vec2( 0.0, uvOffset ) * radius ) / resolution ) );
			mean += depth;
			squared_mean += depth * depth;
		#endif
	}
	mean = mean / samples;
	squared_mean = squared_mean / samples;
	float std_dev = sqrt( squared_mean - mean * mean );
	gl_FragColor = pack2HalfToRGBA( vec2( mean, std_dev ) );
}`;
function iw(n, e, t) {
  let i = new xc();
  const s = new He(), r = new He(), o = new vt(), a = new QA({ depthPacking: qb }), l = new ew(), c = {}, u = t.maxTextureSize, f = { [Vn]: rn, [rn]: Vn, [yn]: yn }, h = new vi({
    defines: {
      VSM_SAMPLES: 8
    },
    uniforms: {
      shadow_pass: { value: null },
      resolution: { value: new He() },
      radius: { value: 4 }
    },
    vertexShader: tw,
    fragmentShader: nw
  }), m = h.clone();
  m.defines.HORIZONTAL_PASS = 1;
  const x = new Mi();
  x.setAttribute(
    "position",
    new Ln(
      new Float32Array([-1, -1, 0.5, 3, -1, 0.5, -1, 3, 0.5]),
      3
    )
  );
  const _ = new mt(x, h), d = this;
  this.enabled = !1, this.autoUpdate = !0, this.needsUpdate = !1, this.type = Cd;
  let p = this.type;
  this.render = function(P, D, A) {
    if (d.enabled === !1 || d.autoUpdate === !1 && d.needsUpdate === !1 || P.length === 0) return;
    const G = n.getRenderTarget(), S = n.getActiveCubeFace(), w = n.getActiveMipmapLevel(), j = n.state;
    j.setBlending(hi), j.buffers.color.setClear(1, 1, 1, 1), j.buffers.depth.setTest(!0), j.setScissorTest(!1);
    const K = p !== ni && this.type === ni, F = p === ni && this.type !== ni;
    for (let V = 0, X = P.length; V < X; V++) {
      const oe = P[V], W = oe.shadow;
      if (W === void 0) {
        console.warn("THREE.WebGLShadowMap:", oe, "has no shadow.");
        continue;
      }
      if (W.autoUpdate === !1 && W.needsUpdate === !1) continue;
      s.copy(W.mapSize);
      const Z = W.getFrameExtents();
      if (s.multiply(Z), r.copy(W.mapSize), (s.x > u || s.y > u) && (s.x > u && (r.x = Math.floor(u / Z.x), s.x = r.x * Z.x, W.mapSize.x = r.x), s.y > u && (r.y = Math.floor(u / Z.y), s.y = r.y * Z.y, W.mapSize.y = r.y)), W.map === null || K === !0 || F === !0) {
        const be = this.type !== ni ? { minFilter: xt, magFilter: xt } : {};
        W.map !== null && W.map.dispose(), W.map = new _i(s.x, s.y, be), W.map.texture.name = oe.name + ".shadowMap", W.camera.updateProjectionMatrix();
      }
      n.setRenderTarget(W.map), n.clear();
      const me = W.getViewportCount();
      for (let be = 0; be < me; be++) {
        const $ = W.getViewport(be);
        o.set(
          r.x * $.x,
          r.y * $.y,
          r.x * $.z,
          r.y * $.w
        ), j.viewport(o), W.updateMatrices(oe, be), i = W.getFrustum(), T(D, A, W.camera, oe, this.type);
      }
      W.isPointLightShadow !== !0 && this.type === ni && y(W, A), W.needsUpdate = !1;
    }
    p = this.type, d.needsUpdate = !1, n.setRenderTarget(G, S, w);
  };
  function y(P, D) {
    const A = e.update(_);
    h.defines.VSM_SAMPLES !== P.blurSamples && (h.defines.VSM_SAMPLES = P.blurSamples, m.defines.VSM_SAMPLES = P.blurSamples, h.needsUpdate = !0, m.needsUpdate = !0), P.mapPass === null && (P.mapPass = new _i(s.x, s.y)), h.uniforms.shadow_pass.value = P.map.texture, h.uniforms.resolution.value = P.mapSize, h.uniforms.radius.value = P.radius, n.setRenderTarget(P.mapPass), n.clear(), n.renderBufferDirect(D, null, A, h, _, null), m.uniforms.shadow_pass.value = P.mapPass.texture, m.uniforms.resolution.value = P.mapSize, m.uniforms.radius.value = P.radius, n.setRenderTarget(P.map), n.clear(), n.renderBufferDirect(D, null, A, m, _, null);
  }
  function g(P, D, A, G) {
    let S = null;
    const w = A.isPointLight === !0 ? P.customDistanceMaterial : P.customDepthMaterial;
    if (w !== void 0)
      S = w;
    else if (S = A.isPointLight === !0 ? l : a, n.localClippingEnabled && D.clipShadows === !0 && Array.isArray(D.clippingPlanes) && D.clippingPlanes.length !== 0 || D.displacementMap && D.displacementScale !== 0 || D.alphaMap && D.alphaTest > 0 || D.map && D.alphaTest > 0) {
      const j = S.uuid, K = D.uuid;
      let F = c[j];
      F === void 0 && (F = {}, c[j] = F);
      let V = F[K];
      V === void 0 && (V = S.clone(), F[K] = V), S = V;
    }
    if (S.visible = D.visible, S.wireframe = D.wireframe, G === ni ? S.side = D.shadowSide !== null ? D.shadowSide : D.side : S.side = D.shadowSide !== null ? D.shadowSide : f[D.side], S.alphaMap = D.alphaMap, S.alphaTest = D.alphaTest, S.map = D.map, S.clipShadows = D.clipShadows, S.clippingPlanes = D.clippingPlanes, S.clipIntersection = D.clipIntersection, S.displacementMap = D.displacementMap, S.displacementScale = D.displacementScale, S.displacementBias = D.displacementBias, S.wireframeLinewidth = D.wireframeLinewidth, S.linewidth = D.linewidth, A.isPointLight === !0 && S.isMeshDistanceMaterial === !0) {
      const j = n.properties.get(S);
      j.light = A;
    }
    return S;
  }
  function T(P, D, A, G, S) {
    if (P.visible === !1) return;
    if (P.layers.test(D.layers) && (P.isMesh || P.isLine || P.isPoints) && (P.castShadow || P.receiveShadow && S === ni) && (!P.frustumCulled || i.intersectsObject(P))) {
      P.modelViewMatrix.multiplyMatrices(A.matrixWorldInverse, P.matrixWorld);
      const K = e.update(P), F = P.material;
      if (Array.isArray(F)) {
        const V = K.groups;
        for (let X = 0, oe = V.length; X < oe; X++) {
          const W = V[X], Z = F[W.materialIndex];
          if (Z && Z.visible) {
            const me = g(P, Z, G, S);
            n.renderBufferDirect(A, null, K, me, P, W);
          }
        }
      } else if (F.visible) {
        const V = g(P, F, G, S);
        n.renderBufferDirect(A, null, K, V, P, null);
      }
    }
    const j = P.children;
    for (let K = 0, F = j.length; K < F; K++)
      T(j[K], D, A, G, S);
  }
}
function sw(n, e, t) {
  const i = t.isWebGL2;
  function s() {
    let C = !1;
    const R = new vt();
    let B = null;
    const ve = new vt(0, 0, 0, 0);
    return {
      setMask: function(Te) {
        B !== Te && !C && (n.colorMask(Te, Te, Te, Te), B = Te);
      },
      setLocked: function(Te) {
        C = Te;
      },
      setClear: function(Te, je, it, ct, Bt) {
        Bt === !0 && (Te *= ct, je *= ct, it *= ct), R.set(Te, je, it, ct), ve.equals(R) === !1 && (n.clearColor(Te, je, it, ct), ve.copy(R));
      },
      reset: function() {
        C = !1, B = null, ve.set(-1, 0, 0, 0);
      }
    };
  }
  function r() {
    let C = !1, R = null, B = null, ve = null;
    return {
      setTest: function(Te) {
        Te ? z(n.DEPTH_TEST) : ae(n.DEPTH_TEST);
      },
      setMask: function(Te) {
        R !== Te && !C && (n.depthMask(Te), R = Te);
      },
      setFunc: function(Te) {
        if (B !== Te) {
          switch (Te) {
            case Sb:
              n.depthFunc(n.NEVER);
              break;
            case Eb:
              n.depthFunc(n.ALWAYS);
              break;
            case Tb:
              n.depthFunc(n.LESS);
              break;
            case Bl:
              n.depthFunc(n.LEQUAL);
              break;
            case Ab:
              n.depthFunc(n.EQUAL);
              break;
            case wb:
              n.depthFunc(n.GEQUAL);
              break;
            case Rb:
              n.depthFunc(n.GREATER);
              break;
            case Cb:
              n.depthFunc(n.NOTEQUAL);
              break;
            default:
              n.depthFunc(n.LEQUAL);
          }
          B = Te;
        }
      },
      setLocked: function(Te) {
        C = Te;
      },
      setClear: function(Te) {
        ve !== Te && (n.clearDepth(Te), ve = Te);
      },
      reset: function() {
        C = !1, R = null, B = null, ve = null;
      }
    };
  }
  function o() {
    let C = !1, R = null, B = null, ve = null, Te = null, je = null, it = null, ct = null, Bt = null;
    return {
      setTest: function(Ee) {
        C || (Ee ? z(n.STENCIL_TEST) : ae(n.STENCIL_TEST));
      },
      setMask: function(Ee) {
        R !== Ee && !C && (n.stencilMask(Ee), R = Ee);
      },
      setFunc: function(Ee, At, Ot) {
        (B !== Ee || ve !== At || Te !== Ot) && (n.stencilFunc(Ee, At, Ot), B = Ee, ve = At, Te = Ot);
      },
      setOp: function(Ee, At, Ot) {
        (je !== Ee || it !== At || ct !== Ot) && (n.stencilOp(Ee, At, Ot), je = Ee, it = At, ct = Ot);
      },
      setLocked: function(Ee) {
        C = Ee;
      },
      setClear: function(Ee) {
        Bt !== Ee && (n.clearStencil(Ee), Bt = Ee);
      },
      reset: function() {
        C = !1, R = null, B = null, ve = null, Te = null, je = null, it = null, ct = null, Bt = null;
      }
    };
  }
  const a = new s(), l = new r(), c = new o(), u = /* @__PURE__ */ new WeakMap(), f = /* @__PURE__ */ new WeakMap();
  let h = {}, m = {}, x = /* @__PURE__ */ new WeakMap(), _ = [], d = null, p = !1, y = null, g = null, T = null, P = null, D = null, A = null, G = null, S = !1, w = null, j = null, K = null, F = null, V = null;
  const X = n.getParameter(n.MAX_COMBINED_TEXTURE_IMAGE_UNITS);
  let oe = !1, W = 0;
  const Z = n.getParameter(n.VERSION);
  Z.indexOf("WebGL") !== -1 ? (W = parseFloat(/^WebGL (\d)/.exec(Z)[1]), oe = W >= 1) : Z.indexOf("OpenGL ES") !== -1 && (W = parseFloat(/^OpenGL ES (\d)/.exec(Z)[1]), oe = W >= 2);
  let me = null, be = {};
  const $ = n.getParameter(n.SCISSOR_BOX), N = n.getParameter(n.VIEWPORT), te = new vt().fromArray($), _e = new vt().fromArray(N);
  function we(C, R, B, ve) {
    const Te = new Uint8Array(4), je = n.createTexture();
    n.bindTexture(C, je), n.texParameteri(C, n.TEXTURE_MIN_FILTER, n.NEAREST), n.texParameteri(C, n.TEXTURE_MAG_FILTER, n.NEAREST);
    for (let it = 0; it < B; it++)
      i && (C === n.TEXTURE_3D || C === n.TEXTURE_2D_ARRAY) ? n.texImage3D(R, 0, n.RGBA, 1, 1, ve, 0, n.RGBA, n.UNSIGNED_BYTE, Te) : n.texImage2D(R + it, 0, n.RGBA, 1, 1, 0, n.RGBA, n.UNSIGNED_BYTE, Te);
    return je;
  }
  const Ue = {};
  Ue[n.TEXTURE_2D] = we(n.TEXTURE_2D, n.TEXTURE_2D, 1), Ue[n.TEXTURE_CUBE_MAP] = we(n.TEXTURE_CUBE_MAP, n.TEXTURE_CUBE_MAP_POSITIVE_X, 6), i && (Ue[n.TEXTURE_2D_ARRAY] = we(n.TEXTURE_2D_ARRAY, n.TEXTURE_2D_ARRAY, 1, 1), Ue[n.TEXTURE_3D] = we(n.TEXTURE_3D, n.TEXTURE_3D, 1, 1)), a.setClear(0, 0, 0, 1), l.setClear(1), c.setClear(0), z(n.DEPTH_TEST), l.setFunc(Bl), Y(!1), ie(Su), z(n.CULL_FACE), O(hi);
  function z(C) {
    h[C] !== !0 && (n.enable(C), h[C] = !0);
  }
  function ae(C) {
    h[C] !== !1 && (n.disable(C), h[C] = !1);
  }
  function le(C, R) {
    return m[C] !== R ? (n.bindFramebuffer(C, R), m[C] = R, i && (C === n.DRAW_FRAMEBUFFER && (m[n.FRAMEBUFFER] = R), C === n.FRAMEBUFFER && (m[n.DRAW_FRAMEBUFFER] = R)), !0) : !1;
  }
  function Re(C, R) {
    let B = _, ve = !1;
    if (C)
      if (B = x.get(R), B === void 0 && (B = [], x.set(R, B)), C.isWebGLMultipleRenderTargets) {
        const Te = C.texture;
        if (B.length !== Te.length || B[0] !== n.COLOR_ATTACHMENT0) {
          for (let je = 0, it = Te.length; je < it; je++)
            B[je] = n.COLOR_ATTACHMENT0 + je;
          B.length = Te.length, ve = !0;
        }
      } else
        B[0] !== n.COLOR_ATTACHMENT0 && (B[0] = n.COLOR_ATTACHMENT0, ve = !0);
    else
      B[0] !== n.BACK && (B[0] = n.BACK, ve = !0);
    ve && (t.isWebGL2 ? n.drawBuffers(B) : e.get("WEBGL_draw_buffers").drawBuffersWEBGL(B));
  }
  function Pe(C) {
    return d !== C ? (n.useProgram(C), d = C, !0) : !1;
  }
  const v = {
    [Ns]: n.FUNC_ADD,
    [hb]: n.FUNC_SUBTRACT,
    [db]: n.FUNC_REVERSE_SUBTRACT
  };
  if (i)
    v[wu] = n.MIN, v[Ru] = n.MAX;
  else {
    const C = e.get("EXT_blend_minmax");
    C !== null && (v[wu] = C.MIN_EXT, v[Ru] = C.MAX_EXT);
  }
  const I = {
    [pb]: n.ZERO,
    [mb]: n.ONE,
    [gb]: n.SRC_COLOR,
    [Pd]: n.SRC_ALPHA,
    [bb]: n.SRC_ALPHA_SATURATE,
    [yb]: n.DST_COLOR,
    [vb]: n.DST_ALPHA,
    [_b]: n.ONE_MINUS_SRC_COLOR,
    [Ld]: n.ONE_MINUS_SRC_ALPHA,
    [Mb]: n.ONE_MINUS_DST_COLOR,
    [xb]: n.ONE_MINUS_DST_ALPHA
  };
  function O(C, R, B, ve, Te, je, it, ct) {
    if (C === hi) {
      p === !0 && (ae(n.BLEND), p = !1);
      return;
    }
    if (p === !1 && (z(n.BLEND), p = !0), C !== fb) {
      if (C !== y || ct !== S) {
        if ((g !== Ns || D !== Ns) && (n.blendEquation(n.FUNC_ADD), g = Ns, D = Ns), ct)
          switch (C) {
            case Hs:
              n.blendFuncSeparate(n.ONE, n.ONE_MINUS_SRC_ALPHA, n.ONE, n.ONE_MINUS_SRC_ALPHA);
              break;
            case Eu:
              n.blendFunc(n.ONE, n.ONE);
              break;
            case Tu:
              n.blendFuncSeparate(n.ZERO, n.ONE_MINUS_SRC_COLOR, n.ZERO, n.ONE);
              break;
            case Au:
              n.blendFuncSeparate(n.ZERO, n.SRC_COLOR, n.ZERO, n.SRC_ALPHA);
              break;
            default:
              console.error("THREE.WebGLState: Invalid blending: ", C);
              break;
          }
        else
          switch (C) {
            case Hs:
              n.blendFuncSeparate(n.SRC_ALPHA, n.ONE_MINUS_SRC_ALPHA, n.ONE, n.ONE_MINUS_SRC_ALPHA);
              break;
            case Eu:
              n.blendFunc(n.SRC_ALPHA, n.ONE);
              break;
            case Tu:
              n.blendFuncSeparate(n.ZERO, n.ONE_MINUS_SRC_COLOR, n.ZERO, n.ONE);
              break;
            case Au:
              n.blendFunc(n.ZERO, n.SRC_COLOR);
              break;
            default:
              console.error("THREE.WebGLState: Invalid blending: ", C);
              break;
          }
        T = null, P = null, A = null, G = null, y = C, S = ct;
      }
      return;
    }
    Te = Te || R, je = je || B, it = it || ve, (R !== g || Te !== D) && (n.blendEquationSeparate(v[R], v[Te]), g = R, D = Te), (B !== T || ve !== P || je !== A || it !== G) && (n.blendFuncSeparate(I[B], I[ve], I[je], I[it]), T = B, P = ve, A = je, G = it), y = C, S = !1;
  }
  function q(C, R) {
    C.side === yn ? ae(n.CULL_FACE) : z(n.CULL_FACE);
    let B = C.side === rn;
    R && (B = !B), Y(B), C.blending === Hs && C.transparent === !1 ? O(hi) : O(C.blending, C.blendEquation, C.blendSrc, C.blendDst, C.blendEquationAlpha, C.blendSrcAlpha, C.blendDstAlpha, C.premultipliedAlpha), l.setFunc(C.depthFunc), l.setTest(C.depthTest), l.setMask(C.depthWrite), a.setMask(C.colorWrite);
    const ve = C.stencilWrite;
    c.setTest(ve), ve && (c.setMask(C.stencilWriteMask), c.setFunc(C.stencilFunc, C.stencilRef, C.stencilFuncMask), c.setOp(C.stencilFail, C.stencilZFail, C.stencilZPass)), ce(C.polygonOffset, C.polygonOffsetFactor, C.polygonOffsetUnits), C.alphaToCoverage === !0 ? z(n.SAMPLE_ALPHA_TO_COVERAGE) : ae(n.SAMPLE_ALPHA_TO_COVERAGE);
  }
  function Y(C) {
    w !== C && (C ? n.frontFace(n.CW) : n.frontFace(n.CCW), w = C);
  }
  function ie(C) {
    C !== lb ? (z(n.CULL_FACE), C !== j && (C === Su ? n.cullFace(n.BACK) : C === cb ? n.cullFace(n.FRONT) : n.cullFace(n.FRONT_AND_BACK))) : ae(n.CULL_FACE), j = C;
  }
  function xe(C) {
    C !== K && (oe && n.lineWidth(C), K = C);
  }
  function ce(C, R, B) {
    C ? (z(n.POLYGON_OFFSET_FILL), (F !== R || V !== B) && (n.polygonOffset(R, B), F = R, V = B)) : ae(n.POLYGON_OFFSET_FILL);
  }
  function ge(C) {
    C ? z(n.SCISSOR_TEST) : ae(n.SCISSOR_TEST);
  }
  function ue(C) {
    C === void 0 && (C = n.TEXTURE0 + X - 1), me !== C && (n.activeTexture(C), me = C);
  }
  function Oe(C, R, B) {
    B === void 0 && (me === null ? B = n.TEXTURE0 + X - 1 : B = me);
    let ve = be[B];
    ve === void 0 && (ve = { type: void 0, texture: void 0 }, be[B] = ve), (ve.type !== C || ve.texture !== R) && (me !== B && (n.activeTexture(B), me = B), n.bindTexture(C, R || Ue[C]), ve.type = C, ve.texture = R);
  }
  function E() {
    const C = be[me];
    C !== void 0 && C.type !== void 0 && (n.bindTexture(C.type, null), C.type = void 0, C.texture = void 0);
  }
  function M() {
    try {
      n.compressedTexImage2D.apply(n, arguments);
    } catch (C) {
      console.error("THREE.WebGLState:", C);
    }
  }
  function k() {
    try {
      n.compressedTexImage3D.apply(n, arguments);
    } catch (C) {
      console.error("THREE.WebGLState:", C);
    }
  }
  function pe() {
    try {
      n.texSubImage2D.apply(n, arguments);
    } catch (C) {
      console.error("THREE.WebGLState:", C);
    }
  }
  function fe() {
    try {
      n.texSubImage3D.apply(n, arguments);
    } catch (C) {
      console.error("THREE.WebGLState:", C);
    }
  }
  function ye() {
    try {
      n.compressedTexSubImage2D.apply(n, arguments);
    } catch (C) {
      console.error("THREE.WebGLState:", C);
    }
  }
  function Le() {
    try {
      n.compressedTexSubImage3D.apply(n, arguments);
    } catch (C) {
      console.error("THREE.WebGLState:", C);
    }
  }
  function Se() {
    try {
      n.texStorage2D.apply(n, arguments);
    } catch (C) {
      console.error("THREE.WebGLState:", C);
    }
  }
  function J() {
    try {
      n.texStorage3D.apply(n, arguments);
    } catch (C) {
      console.error("THREE.WebGLState:", C);
    }
  }
  function U() {
    try {
      n.texImage2D.apply(n, arguments);
    } catch (C) {
      console.error("THREE.WebGLState:", C);
    }
  }
  function Me() {
    try {
      n.texImage3D.apply(n, arguments);
    } catch (C) {
      console.error("THREE.WebGLState:", C);
    }
  }
  function De(C) {
    te.equals(C) === !1 && (n.scissor(C.x, C.y, C.z, C.w), te.copy(C));
  }
  function Ae(C) {
    _e.equals(C) === !1 && (n.viewport(C.x, C.y, C.z, C.w), _e.copy(C));
  }
  function Ce(C, R) {
    let B = f.get(R);
    B === void 0 && (B = /* @__PURE__ */ new WeakMap(), f.set(R, B));
    let ve = B.get(C);
    ve === void 0 && (ve = n.getUniformBlockIndex(R, C.name), B.set(C, ve));
  }
  function Ge(C, R) {
    const ve = f.get(R).get(C);
    u.get(R) !== ve && (n.uniformBlockBinding(R, ve, C.__bindingPointIndex), u.set(R, ve));
  }
  function Ze() {
    n.disable(n.BLEND), n.disable(n.CULL_FACE), n.disable(n.DEPTH_TEST), n.disable(n.POLYGON_OFFSET_FILL), n.disable(n.SCISSOR_TEST), n.disable(n.STENCIL_TEST), n.disable(n.SAMPLE_ALPHA_TO_COVERAGE), n.blendEquation(n.FUNC_ADD), n.blendFunc(n.ONE, n.ZERO), n.blendFuncSeparate(n.ONE, n.ZERO, n.ONE, n.ZERO), n.colorMask(!0, !0, !0, !0), n.clearColor(0, 0, 0, 0), n.depthMask(!0), n.depthFunc(n.LESS), n.clearDepth(1), n.stencilMask(4294967295), n.stencilFunc(n.ALWAYS, 0, 4294967295), n.stencilOp(n.KEEP, n.KEEP, n.KEEP), n.clearStencil(0), n.cullFace(n.BACK), n.frontFace(n.CCW), n.polygonOffset(0, 0), n.activeTexture(n.TEXTURE0), n.bindFramebuffer(n.FRAMEBUFFER, null), i === !0 && (n.bindFramebuffer(n.DRAW_FRAMEBUFFER, null), n.bindFramebuffer(n.READ_FRAMEBUFFER, null)), n.useProgram(null), n.lineWidth(1), n.scissor(0, 0, n.canvas.width, n.canvas.height), n.viewport(0, 0, n.canvas.width, n.canvas.height), h = {}, me = null, be = {}, m = {}, x = /* @__PURE__ */ new WeakMap(), _ = [], d = null, p = !1, y = null, g = null, T = null, P = null, D = null, A = null, G = null, S = !1, w = null, j = null, K = null, F = null, V = null, te.set(0, 0, n.canvas.width, n.canvas.height), _e.set(0, 0, n.canvas.width, n.canvas.height), a.reset(), l.reset(), c.reset();
  }
  return {
    buffers: {
      color: a,
      depth: l,
      stencil: c
    },
    enable: z,
    disable: ae,
    bindFramebuffer: le,
    drawBuffers: Re,
    useProgram: Pe,
    setBlending: O,
    setMaterial: q,
    setFlipSided: Y,
    setCullFace: ie,
    setLineWidth: xe,
    setPolygonOffset: ce,
    setScissorTest: ge,
    activeTexture: ue,
    bindTexture: Oe,
    unbindTexture: E,
    compressedTexImage2D: M,
    compressedTexImage3D: k,
    texImage2D: U,
    texImage3D: Me,
    updateUBOMapping: Ce,
    uniformBlockBinding: Ge,
    texStorage2D: Se,
    texStorage3D: J,
    texSubImage2D: pe,
    texSubImage3D: fe,
    compressedTexSubImage2D: ye,
    compressedTexSubImage3D: Le,
    scissor: De,
    viewport: Ae,
    reset: Ze
  };
}
function rw(n, e, t, i, s, r, o) {
  const a = s.isWebGL2, l = s.maxTextures, c = s.maxCubemapSize, u = s.maxTextureSize, f = s.maxSamples, h = e.has("WEBGL_multisampled_render_to_texture") ? e.get("WEBGL_multisampled_render_to_texture") : null, m = typeof navigator > "u" ? !1 : /OculusBrowser/g.test(navigator.userAgent), x = /* @__PURE__ */ new WeakMap();
  let _;
  const d = /* @__PURE__ */ new WeakMap();
  let p = !1;
  try {
    p = typeof OffscreenCanvas < "u" && new OffscreenCanvas(1, 1).getContext("2d") !== null;
  } catch {
  }
  function y(E, M) {
    return p ? (
      // eslint-disable-next-line compat/compat
      new OffscreenCanvas(E, M)
    ) : $a("canvas");
  }
  function g(E, M, k, pe) {
    let fe = 1;
    if ((E.width > pe || E.height > pe) && (fe = pe / Math.max(E.width, E.height)), fe < 1 || M === !0)
      if (typeof HTMLImageElement < "u" && E instanceof HTMLImageElement || typeof HTMLCanvasElement < "u" && E instanceof HTMLCanvasElement || typeof ImageBitmap < "u" && E instanceof ImageBitmap) {
        const ye = M ? Xl : Math.floor, Le = ye(fe * E.width), Se = ye(fe * E.height);
        _ === void 0 && (_ = y(Le, Se));
        const J = k ? y(Le, Se) : _;
        return J.width = Le, J.height = Se, J.getContext("2d").drawImage(E, 0, 0, Le, Se), console.warn("THREE.WebGLRenderer: Texture has been resized from (" + E.width + "x" + E.height + ") to (" + Le + "x" + Se + ")."), J;
      } else
        return "data" in E && console.warn("THREE.WebGLRenderer: Image in DataTexture is too big (" + E.width + "x" + E.height + ")."), E;
    return E;
  }
  function T(E) {
    return nf(E.width) && nf(E.height);
  }
  function P(E) {
    return a ? !1 : E.wrapS !== wn || E.wrapT !== wn || E.minFilter !== xt && E.minFilter !== vn;
  }
  function D(E, M) {
    return E.generateMipmaps && M && E.minFilter !== xt && E.minFilter !== vn;
  }
  function A(E) {
    n.generateMipmap(E);
  }
  function G(E, M, k, pe, fe = !1) {
    if (a === !1) return M;
    if (E !== null) {
      if (n[E] !== void 0) return n[E];
      console.warn("THREE.WebGLRenderer: Attempt to use non-existing WebGL internal format '" + E + "'");
    }
    let ye = M;
    return M === n.RED && (k === n.FLOAT && (ye = n.R32F), k === n.HALF_FLOAT && (ye = n.R16F), k === n.UNSIGNED_BYTE && (ye = n.R8)), M === n.RED_INTEGER && (k === n.UNSIGNED_BYTE && (ye = n.R8UI), k === n.UNSIGNED_SHORT && (ye = n.R16UI), k === n.UNSIGNED_INT && (ye = n.R32UI), k === n.BYTE && (ye = n.R8I), k === n.SHORT && (ye = n.R16I), k === n.INT && (ye = n.R32I)), M === n.RG && (k === n.FLOAT && (ye = n.RG32F), k === n.HALF_FLOAT && (ye = n.RG16F), k === n.UNSIGNED_BYTE && (ye = n.RG8)), M === n.RGBA && (k === n.FLOAT && (ye = n.RGBA32F), k === n.HALF_FLOAT && (ye = n.RGBA16F), k === n.UNSIGNED_BYTE && (ye = pe === _t && fe === !1 ? n.SRGB8_ALPHA8 : n.RGBA8), k === n.UNSIGNED_SHORT_4_4_4_4 && (ye = n.RGBA4), k === n.UNSIGNED_SHORT_5_5_5_1 && (ye = n.RGB5_A1)), (ye === n.R16F || ye === n.R32F || ye === n.RG16F || ye === n.RG32F || ye === n.RGBA16F || ye === n.RGBA32F) && e.get("EXT_color_buffer_float"), ye;
  }
  function S(E, M, k) {
    return D(E, k) === !0 || E.isFramebufferTexture && E.minFilter !== xt && E.minFilter !== vn ? Math.log2(Math.max(M.width, M.height)) + 1 : E.mipmaps !== void 0 && E.mipmaps.length > 0 ? E.mipmaps.length : E.isCompressedTexture && Array.isArray(E.image) ? M.mipmaps.length : 1;
  }
  function w(E) {
    return E === xt || E === Cu || E === Ho ? n.NEAREST : n.LINEAR;
  }
  function j(E) {
    const M = E.target;
    M.removeEventListener("dispose", j), F(M), M.isVideoTexture && x.delete(M);
  }
  function K(E) {
    const M = E.target;
    M.removeEventListener("dispose", K), X(M);
  }
  function F(E) {
    const M = i.get(E);
    if (M.__webglInit === void 0) return;
    const k = E.source, pe = d.get(k);
    if (pe) {
      const fe = pe[M.__cacheKey];
      fe.usedTimes--, fe.usedTimes === 0 && V(E), Object.keys(pe).length === 0 && d.delete(k);
    }
    i.remove(E);
  }
  function V(E) {
    const M = i.get(E);
    n.deleteTexture(M.__webglTexture);
    const k = E.source, pe = d.get(k);
    delete pe[M.__cacheKey], o.memory.textures--;
  }
  function X(E) {
    const M = E.texture, k = i.get(E), pe = i.get(M);
    if (pe.__webglTexture !== void 0 && (n.deleteTexture(pe.__webglTexture), o.memory.textures--), E.depthTexture && E.depthTexture.dispose(), E.isWebGLCubeRenderTarget)
      for (let fe = 0; fe < 6; fe++) {
        if (Array.isArray(k.__webglFramebuffer[fe]))
          for (let ye = 0; ye < k.__webglFramebuffer[fe].length; ye++) n.deleteFramebuffer(k.__webglFramebuffer[fe][ye]);
        else
          n.deleteFramebuffer(k.__webglFramebuffer[fe]);
        k.__webglDepthbuffer && n.deleteRenderbuffer(k.__webglDepthbuffer[fe]);
      }
    else {
      if (Array.isArray(k.__webglFramebuffer))
        for (let fe = 0; fe < k.__webglFramebuffer.length; fe++) n.deleteFramebuffer(k.__webglFramebuffer[fe]);
      else
        n.deleteFramebuffer(k.__webglFramebuffer);
      if (k.__webglDepthbuffer && n.deleteRenderbuffer(k.__webglDepthbuffer), k.__webglMultisampledFramebuffer && n.deleteFramebuffer(k.__webglMultisampledFramebuffer), k.__webglColorRenderbuffer)
        for (let fe = 0; fe < k.__webglColorRenderbuffer.length; fe++)
          k.__webglColorRenderbuffer[fe] && n.deleteRenderbuffer(k.__webglColorRenderbuffer[fe]);
      k.__webglDepthRenderbuffer && n.deleteRenderbuffer(k.__webglDepthRenderbuffer);
    }
    if (E.isWebGLMultipleRenderTargets)
      for (let fe = 0, ye = M.length; fe < ye; fe++) {
        const Le = i.get(M[fe]);
        Le.__webglTexture && (n.deleteTexture(Le.__webglTexture), o.memory.textures--), i.remove(M[fe]);
      }
    i.remove(M), i.remove(E);
  }
  let oe = 0;
  function W() {
    oe = 0;
  }
  function Z() {
    const E = oe;
    return E >= l && console.warn("THREE.WebGLTextures: Trying to use " + E + " texture units while this GPU supports only " + l), oe += 1, E;
  }
  function me(E) {
    const M = [];
    return M.push(E.wrapS), M.push(E.wrapT), M.push(E.wrapR || 0), M.push(E.magFilter), M.push(E.minFilter), M.push(E.anisotropy), M.push(E.internalFormat), M.push(E.format), M.push(E.type), M.push(E.generateMipmaps), M.push(E.premultiplyAlpha), M.push(E.flipY), M.push(E.unpackAlignment), M.push(E.colorSpace), M.join();
  }
  function be(E, M) {
    const k = i.get(E);
    if (E.isVideoTexture && ue(E), E.isRenderTargetTexture === !1 && E.version > 0 && k.__version !== E.version) {
      const pe = E.image;
      if (pe === null)
        console.warn("THREE.WebGLRenderer: Texture marked for update but no image data found.");
      else if (pe.complete === !1)
        console.warn("THREE.WebGLRenderer: Texture marked for update but image is incomplete");
      else {
        le(k, E, M);
        return;
      }
    }
    t.bindTexture(n.TEXTURE_2D, k.__webglTexture, n.TEXTURE0 + M);
  }
  function $(E, M) {
    const k = i.get(E);
    if (E.version > 0 && k.__version !== E.version) {
      le(k, E, M);
      return;
    }
    t.bindTexture(n.TEXTURE_2D_ARRAY, k.__webglTexture, n.TEXTURE0 + M);
  }
  function N(E, M) {
    const k = i.get(E);
    if (E.version > 0 && k.__version !== E.version) {
      le(k, E, M);
      return;
    }
    t.bindTexture(n.TEXTURE_3D, k.__webglTexture, n.TEXTURE0 + M);
  }
  function te(E, M) {
    const k = i.get(E);
    if (E.version > 0 && k.__version !== E.version) {
      Re(k, E, M);
      return;
    }
    t.bindTexture(n.TEXTURE_CUBE_MAP, k.__webglTexture, n.TEXTURE0 + M);
  }
  const _e = {
    [Hl]: n.REPEAT,
    [wn]: n.CLAMP_TO_EDGE,
    [Gl]: n.MIRRORED_REPEAT
  }, we = {
    [xt]: n.NEAREST,
    [Cu]: n.NEAREST_MIPMAP_NEAREST,
    [Ho]: n.NEAREST_MIPMAP_LINEAR,
    [vn]: n.LINEAR,
    [Fb]: n.LINEAR_MIPMAP_NEAREST,
    [kr]: n.LINEAR_MIPMAP_LINEAR
  }, Ue = {
    [Zb]: n.NEVER,
    [sS]: n.ALWAYS,
    [Jb]: n.LESS,
    [eS]: n.LEQUAL,
    [Qb]: n.EQUAL,
    [iS]: n.GEQUAL,
    [tS]: n.GREATER,
    [nS]: n.NOTEQUAL
  };
  function z(E, M, k) {
    if (k ? (n.texParameteri(E, n.TEXTURE_WRAP_S, _e[M.wrapS]), n.texParameteri(E, n.TEXTURE_WRAP_T, _e[M.wrapT]), (E === n.TEXTURE_3D || E === n.TEXTURE_2D_ARRAY) && n.texParameteri(E, n.TEXTURE_WRAP_R, _e[M.wrapR]), n.texParameteri(E, n.TEXTURE_MAG_FILTER, we[M.magFilter]), n.texParameteri(E, n.TEXTURE_MIN_FILTER, we[M.minFilter])) : (n.texParameteri(E, n.TEXTURE_WRAP_S, n.CLAMP_TO_EDGE), n.texParameteri(E, n.TEXTURE_WRAP_T, n.CLAMP_TO_EDGE), (E === n.TEXTURE_3D || E === n.TEXTURE_2D_ARRAY) && n.texParameteri(E, n.TEXTURE_WRAP_R, n.CLAMP_TO_EDGE), (M.wrapS !== wn || M.wrapT !== wn) && console.warn("THREE.WebGLRenderer: Texture is not power of two. Texture.wrapS and Texture.wrapT should be set to THREE.ClampToEdgeWrapping."), n.texParameteri(E, n.TEXTURE_MAG_FILTER, w(M.magFilter)), n.texParameteri(E, n.TEXTURE_MIN_FILTER, w(M.minFilter)), M.minFilter !== xt && M.minFilter !== vn && console.warn("THREE.WebGLRenderer: Texture is not power of two. Texture.minFilter should be set to THREE.NearestFilter or THREE.LinearFilter.")), M.compareFunction && (n.texParameteri(E, n.TEXTURE_COMPARE_MODE, n.COMPARE_REF_TO_TEXTURE), n.texParameteri(E, n.TEXTURE_COMPARE_FUNC, Ue[M.compareFunction])), e.has("EXT_texture_filter_anisotropic") === !0) {
      const pe = e.get("EXT_texture_filter_anisotropic");
      if (M.magFilter === xt || M.minFilter !== Ho && M.minFilter !== kr || M.type === li && e.has("OES_texture_float_linear") === !1 || a === !1 && M.type === Zs && e.has("OES_texture_half_float_linear") === !1) return;
      (M.anisotropy > 1 || i.get(M).__currentAnisotropy) && (n.texParameterf(E, pe.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(M.anisotropy, s.getMaxAnisotropy())), i.get(M).__currentAnisotropy = M.anisotropy);
    }
  }
  function ae(E, M) {
    let k = !1;
    E.__webglInit === void 0 && (E.__webglInit = !0, M.addEventListener("dispose", j));
    const pe = M.source;
    let fe = d.get(pe);
    fe === void 0 && (fe = {}, d.set(pe, fe));
    const ye = me(M);
    if (ye !== E.__cacheKey) {
      fe[ye] === void 0 && (fe[ye] = {
        texture: n.createTexture(),
        usedTimes: 0
      }, o.memory.textures++, k = !0), fe[ye].usedTimes++;
      const Le = fe[E.__cacheKey];
      Le !== void 0 && (fe[E.__cacheKey].usedTimes--, Le.usedTimes === 0 && V(M)), E.__cacheKey = ye, E.__webglTexture = fe[ye].texture;
    }
    return k;
  }
  function le(E, M, k) {
    let pe = n.TEXTURE_2D;
    (M.isDataArrayTexture || M.isCompressedArrayTexture) && (pe = n.TEXTURE_2D_ARRAY), M.isData3DTexture && (pe = n.TEXTURE_3D);
    const fe = ae(E, M), ye = M.source;
    t.bindTexture(pe, E.__webglTexture, n.TEXTURE0 + k);
    const Le = i.get(ye);
    if (ye.version !== Le.__version || fe === !0) {
      t.activeTexture(n.TEXTURE0 + k), n.pixelStorei(n.UNPACK_FLIP_Y_WEBGL, M.flipY), n.pixelStorei(n.UNPACK_PREMULTIPLY_ALPHA_WEBGL, M.premultiplyAlpha), n.pixelStorei(n.UNPACK_ALIGNMENT, M.unpackAlignment), n.pixelStorei(n.UNPACK_COLORSPACE_CONVERSION_WEBGL, n.NONE);
      const Se = P(M) && T(M.image) === !1;
      let J = g(M.image, Se, !1, u);
      J = Oe(M, J);
      const U = T(J) || a, Me = r.convert(M.format, M.colorSpace);
      let De = r.convert(M.type), Ae = G(M.internalFormat, Me, De, M.colorSpace, M.isVideoTexture);
      z(pe, M, U);
      let Ce;
      const Ge = M.mipmaps, Ze = a && M.isVideoTexture !== !0, C = Le.__version === void 0 || fe === !0, R = S(M, J, U);
      if (M.isDepthTexture)
        Ae = n.DEPTH_COMPONENT, a ? M.type === li ? Ae = n.DEPTH_COMPONENT32F : M.type === Li ? Ae = n.DEPTH_COMPONENT24 : M.type === rs ? Ae = n.DEPTH24_STENCIL8 : Ae = n.DEPTH_COMPONENT16 : M.type === li && console.error("WebGLRenderer: Floating point depth texture requires WebGL2."), M.format === as && Ae === n.DEPTH_COMPONENT && M.type !== _c && M.type !== Li && (console.warn("THREE.WebGLRenderer: Use UnsignedShortType or UnsignedIntType for DepthFormat DepthTexture."), M.type = Li, De = r.convert(M.type)), M.format === Js && Ae === n.DEPTH_COMPONENT && (Ae = n.DEPTH_STENCIL, M.type !== rs && (console.warn("THREE.WebGLRenderer: Use UnsignedInt248Type for DepthStencilFormat DepthTexture."), M.type = rs, De = r.convert(M.type))), C && (Ze ? t.texStorage2D(n.TEXTURE_2D, 1, Ae, J.width, J.height) : t.texImage2D(n.TEXTURE_2D, 0, Ae, J.width, J.height, 0, Me, De, null));
      else if (M.isDataTexture)
        if (Ge.length > 0 && U) {
          Ze && C && t.texStorage2D(n.TEXTURE_2D, R, Ae, Ge[0].width, Ge[0].height);
          for (let B = 0, ve = Ge.length; B < ve; B++)
            Ce = Ge[B], Ze ? t.texSubImage2D(n.TEXTURE_2D, B, 0, 0, Ce.width, Ce.height, Me, De, Ce.data) : t.texImage2D(n.TEXTURE_2D, B, Ae, Ce.width, Ce.height, 0, Me, De, Ce.data);
          M.generateMipmaps = !1;
        } else
          Ze ? (C && t.texStorage2D(n.TEXTURE_2D, R, Ae, J.width, J.height), t.texSubImage2D(n.TEXTURE_2D, 0, 0, 0, J.width, J.height, Me, De, J.data)) : t.texImage2D(n.TEXTURE_2D, 0, Ae, J.width, J.height, 0, Me, De, J.data);
      else if (M.isCompressedTexture)
        if (M.isCompressedArrayTexture) {
          Ze && C && t.texStorage3D(n.TEXTURE_2D_ARRAY, R, Ae, Ge[0].width, Ge[0].height, J.depth);
          for (let B = 0, ve = Ge.length; B < ve; B++)
            Ce = Ge[B], M.format !== Rn ? Me !== null ? Ze ? t.compressedTexSubImage3D(n.TEXTURE_2D_ARRAY, B, 0, 0, 0, Ce.width, Ce.height, J.depth, Me, Ce.data, 0, 0) : t.compressedTexImage3D(n.TEXTURE_2D_ARRAY, B, Ae, Ce.width, Ce.height, J.depth, 0, Ce.data, 0, 0) : console.warn("THREE.WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()") : Ze ? t.texSubImage3D(n.TEXTURE_2D_ARRAY, B, 0, 0, 0, Ce.width, Ce.height, J.depth, Me, De, Ce.data) : t.texImage3D(n.TEXTURE_2D_ARRAY, B, Ae, Ce.width, Ce.height, J.depth, 0, Me, De, Ce.data);
        } else {
          Ze && C && t.texStorage2D(n.TEXTURE_2D, R, Ae, Ge[0].width, Ge[0].height);
          for (let B = 0, ve = Ge.length; B < ve; B++)
            Ce = Ge[B], M.format !== Rn ? Me !== null ? Ze ? t.compressedTexSubImage2D(n.TEXTURE_2D, B, 0, 0, Ce.width, Ce.height, Me, Ce.data) : t.compressedTexImage2D(n.TEXTURE_2D, B, Ae, Ce.width, Ce.height, 0, Ce.data) : console.warn("THREE.WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()") : Ze ? t.texSubImage2D(n.TEXTURE_2D, B, 0, 0, Ce.width, Ce.height, Me, De, Ce.data) : t.texImage2D(n.TEXTURE_2D, B, Ae, Ce.width, Ce.height, 0, Me, De, Ce.data);
        }
      else if (M.isDataArrayTexture)
        Ze ? (C && t.texStorage3D(n.TEXTURE_2D_ARRAY, R, Ae, J.width, J.height, J.depth), t.texSubImage3D(n.TEXTURE_2D_ARRAY, 0, 0, 0, 0, J.width, J.height, J.depth, Me, De, J.data)) : t.texImage3D(n.TEXTURE_2D_ARRAY, 0, Ae, J.width, J.height, J.depth, 0, Me, De, J.data);
      else if (M.isData3DTexture)
        Ze ? (C && t.texStorage3D(n.TEXTURE_3D, R, Ae, J.width, J.height, J.depth), t.texSubImage3D(n.TEXTURE_3D, 0, 0, 0, 0, J.width, J.height, J.depth, Me, De, J.data)) : t.texImage3D(n.TEXTURE_3D, 0, Ae, J.width, J.height, J.depth, 0, Me, De, J.data);
      else if (M.isFramebufferTexture) {
        if (C)
          if (Ze)
            t.texStorage2D(n.TEXTURE_2D, R, Ae, J.width, J.height);
          else {
            let B = J.width, ve = J.height;
            for (let Te = 0; Te < R; Te++)
              t.texImage2D(n.TEXTURE_2D, Te, Ae, B, ve, 0, Me, De, null), B >>= 1, ve >>= 1;
          }
      } else if (Ge.length > 0 && U) {
        Ze && C && t.texStorage2D(n.TEXTURE_2D, R, Ae, Ge[0].width, Ge[0].height);
        for (let B = 0, ve = Ge.length; B < ve; B++)
          Ce = Ge[B], Ze ? t.texSubImage2D(n.TEXTURE_2D, B, 0, 0, Me, De, Ce) : t.texImage2D(n.TEXTURE_2D, B, Ae, Me, De, Ce);
        M.generateMipmaps = !1;
      } else
        Ze ? (C && t.texStorage2D(n.TEXTURE_2D, R, Ae, J.width, J.height), t.texSubImage2D(n.TEXTURE_2D, 0, 0, 0, Me, De, J)) : t.texImage2D(n.TEXTURE_2D, 0, Ae, Me, De, J);
      D(M, U) && A(pe), Le.__version = ye.version, M.onUpdate && M.onUpdate(M);
    }
    E.__version = M.version;
  }
  function Re(E, M, k) {
    if (M.image.length !== 6) return;
    const pe = ae(E, M), fe = M.source;
    t.bindTexture(n.TEXTURE_CUBE_MAP, E.__webglTexture, n.TEXTURE0 + k);
    const ye = i.get(fe);
    if (fe.version !== ye.__version || pe === !0) {
      t.activeTexture(n.TEXTURE0 + k), n.pixelStorei(n.UNPACK_FLIP_Y_WEBGL, M.flipY), n.pixelStorei(n.UNPACK_PREMULTIPLY_ALPHA_WEBGL, M.premultiplyAlpha), n.pixelStorei(n.UNPACK_ALIGNMENT, M.unpackAlignment), n.pixelStorei(n.UNPACK_COLORSPACE_CONVERSION_WEBGL, n.NONE);
      const Le = M.isCompressedTexture || M.image[0].isCompressedTexture, Se = M.image[0] && M.image[0].isDataTexture, J = [];
      for (let B = 0; B < 6; B++)
        !Le && !Se ? J[B] = g(M.image[B], !1, !0, c) : J[B] = Se ? M.image[B].image : M.image[B], J[B] = Oe(M, J[B]);
      const U = J[0], Me = T(U) || a, De = r.convert(M.format, M.colorSpace), Ae = r.convert(M.type), Ce = G(M.internalFormat, De, Ae, M.colorSpace), Ge = a && M.isVideoTexture !== !0, Ze = ye.__version === void 0 || pe === !0;
      let C = S(M, U, Me);
      z(n.TEXTURE_CUBE_MAP, M, Me);
      let R;
      if (Le) {
        Ge && Ze && t.texStorage2D(n.TEXTURE_CUBE_MAP, C, Ce, U.width, U.height);
        for (let B = 0; B < 6; B++) {
          R = J[B].mipmaps;
          for (let ve = 0; ve < R.length; ve++) {
            const Te = R[ve];
            M.format !== Rn ? De !== null ? Ge ? t.compressedTexSubImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X + B, ve, 0, 0, Te.width, Te.height, De, Te.data) : t.compressedTexImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X + B, ve, Ce, Te.width, Te.height, 0, Te.data) : console.warn("THREE.WebGLRenderer: Attempt to load unsupported compressed texture format in .setTextureCube()") : Ge ? t.texSubImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X + B, ve, 0, 0, Te.width, Te.height, De, Ae, Te.data) : t.texImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X + B, ve, Ce, Te.width, Te.height, 0, De, Ae, Te.data);
          }
        }
      } else {
        R = M.mipmaps, Ge && Ze && (R.length > 0 && C++, t.texStorage2D(n.TEXTURE_CUBE_MAP, C, Ce, J[0].width, J[0].height));
        for (let B = 0; B < 6; B++)
          if (Se) {
            Ge ? t.texSubImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X + B, 0, 0, 0, J[B].width, J[B].height, De, Ae, J[B].data) : t.texImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X + B, 0, Ce, J[B].width, J[B].height, 0, De, Ae, J[B].data);
            for (let ve = 0; ve < R.length; ve++) {
              const je = R[ve].image[B].image;
              Ge ? t.texSubImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X + B, ve + 1, 0, 0, je.width, je.height, De, Ae, je.data) : t.texImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X + B, ve + 1, Ce, je.width, je.height, 0, De, Ae, je.data);
            }
          } else {
            Ge ? t.texSubImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X + B, 0, 0, 0, De, Ae, J[B]) : t.texImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X + B, 0, Ce, De, Ae, J[B]);
            for (let ve = 0; ve < R.length; ve++) {
              const Te = R[ve];
              Ge ? t.texSubImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X + B, ve + 1, 0, 0, De, Ae, Te.image[B]) : t.texImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X + B, ve + 1, Ce, De, Ae, Te.image[B]);
            }
          }
      }
      D(M, Me) && A(n.TEXTURE_CUBE_MAP), ye.__version = fe.version, M.onUpdate && M.onUpdate(M);
    }
    E.__version = M.version;
  }
  function Pe(E, M, k, pe, fe, ye) {
    const Le = r.convert(k.format, k.colorSpace), Se = r.convert(k.type), J = G(k.internalFormat, Le, Se, k.colorSpace);
    if (!i.get(M).__hasExternalTextures) {
      const Me = Math.max(1, M.width >> ye), De = Math.max(1, M.height >> ye);
      fe === n.TEXTURE_3D || fe === n.TEXTURE_2D_ARRAY ? t.texImage3D(fe, ye, J, Me, De, M.depth, 0, Le, Se, null) : t.texImage2D(fe, ye, J, Me, De, 0, Le, Se, null);
    }
    t.bindFramebuffer(n.FRAMEBUFFER, E), ge(M) ? h.framebufferTexture2DMultisampleEXT(n.FRAMEBUFFER, pe, fe, i.get(k).__webglTexture, 0, ce(M)) : (fe === n.TEXTURE_2D || fe >= n.TEXTURE_CUBE_MAP_POSITIVE_X && fe <= n.TEXTURE_CUBE_MAP_NEGATIVE_Z) && n.framebufferTexture2D(n.FRAMEBUFFER, pe, fe, i.get(k).__webglTexture, ye), t.bindFramebuffer(n.FRAMEBUFFER, null);
  }
  function v(E, M, k) {
    if (n.bindRenderbuffer(n.RENDERBUFFER, E), M.depthBuffer && !M.stencilBuffer) {
      let pe = n.DEPTH_COMPONENT16;
      if (k || ge(M)) {
        const fe = M.depthTexture;
        fe && fe.isDepthTexture && (fe.type === li ? pe = n.DEPTH_COMPONENT32F : fe.type === Li && (pe = n.DEPTH_COMPONENT24));
        const ye = ce(M);
        ge(M) ? h.renderbufferStorageMultisampleEXT(n.RENDERBUFFER, ye, pe, M.width, M.height) : n.renderbufferStorageMultisample(n.RENDERBUFFER, ye, pe, M.width, M.height);
      } else
        n.renderbufferStorage(n.RENDERBUFFER, pe, M.width, M.height);
      n.framebufferRenderbuffer(n.FRAMEBUFFER, n.DEPTH_ATTACHMENT, n.RENDERBUFFER, E);
    } else if (M.depthBuffer && M.stencilBuffer) {
      const pe = ce(M);
      k && ge(M) === !1 ? n.renderbufferStorageMultisample(n.RENDERBUFFER, pe, n.DEPTH24_STENCIL8, M.width, M.height) : ge(M) ? h.renderbufferStorageMultisampleEXT(n.RENDERBUFFER, pe, n.DEPTH24_STENCIL8, M.width, M.height) : n.renderbufferStorage(n.RENDERBUFFER, n.DEPTH_STENCIL, M.width, M.height), n.framebufferRenderbuffer(n.FRAMEBUFFER, n.DEPTH_STENCIL_ATTACHMENT, n.RENDERBUFFER, E);
    } else {
      const pe = M.isWebGLMultipleRenderTargets === !0 ? M.texture : [M.texture];
      for (let fe = 0; fe < pe.length; fe++) {
        const ye = pe[fe], Le = r.convert(ye.format, ye.colorSpace), Se = r.convert(ye.type), J = G(ye.internalFormat, Le, Se, ye.colorSpace), U = ce(M);
        k && ge(M) === !1 ? n.renderbufferStorageMultisample(n.RENDERBUFFER, U, J, M.width, M.height) : ge(M) ? h.renderbufferStorageMultisampleEXT(n.RENDERBUFFER, U, J, M.width, M.height) : n.renderbufferStorage(n.RENDERBUFFER, J, M.width, M.height);
      }
    }
    n.bindRenderbuffer(n.RENDERBUFFER, null);
  }
  function I(E, M) {
    if (M && M.isWebGLCubeRenderTarget) throw new Error("Depth Texture with cube render targets is not supported");
    if (t.bindFramebuffer(n.FRAMEBUFFER, E), !(M.depthTexture && M.depthTexture.isDepthTexture))
      throw new Error("renderTarget.depthTexture must be an instance of THREE.DepthTexture");
    (!i.get(M.depthTexture).__webglTexture || M.depthTexture.image.width !== M.width || M.depthTexture.image.height !== M.height) && (M.depthTexture.image.width = M.width, M.depthTexture.image.height = M.height, M.depthTexture.needsUpdate = !0), be(M.depthTexture, 0);
    const pe = i.get(M.depthTexture).__webglTexture, fe = ce(M);
    if (M.depthTexture.format === as)
      ge(M) ? h.framebufferTexture2DMultisampleEXT(n.FRAMEBUFFER, n.DEPTH_ATTACHMENT, n.TEXTURE_2D, pe, 0, fe) : n.framebufferTexture2D(n.FRAMEBUFFER, n.DEPTH_ATTACHMENT, n.TEXTURE_2D, pe, 0);
    else if (M.depthTexture.format === Js)
      ge(M) ? h.framebufferTexture2DMultisampleEXT(n.FRAMEBUFFER, n.DEPTH_STENCIL_ATTACHMENT, n.TEXTURE_2D, pe, 0, fe) : n.framebufferTexture2D(n.FRAMEBUFFER, n.DEPTH_STENCIL_ATTACHMENT, n.TEXTURE_2D, pe, 0);
    else
      throw new Error("Unknown depthTexture format");
  }
  function O(E) {
    const M = i.get(E), k = E.isWebGLCubeRenderTarget === !0;
    if (E.depthTexture && !M.__autoAllocateDepthBuffer) {
      if (k) throw new Error("target.depthTexture not supported in Cube render targets");
      I(M.__webglFramebuffer, E);
    } else if (k) {
      M.__webglDepthbuffer = [];
      for (let pe = 0; pe < 6; pe++)
        t.bindFramebuffer(n.FRAMEBUFFER, M.__webglFramebuffer[pe]), M.__webglDepthbuffer[pe] = n.createRenderbuffer(), v(M.__webglDepthbuffer[pe], E, !1);
    } else
      t.bindFramebuffer(n.FRAMEBUFFER, M.__webglFramebuffer), M.__webglDepthbuffer = n.createRenderbuffer(), v(M.__webglDepthbuffer, E, !1);
    t.bindFramebuffer(n.FRAMEBUFFER, null);
  }
  function q(E, M, k) {
    const pe = i.get(E);
    M !== void 0 && Pe(pe.__webglFramebuffer, E, E.texture, n.COLOR_ATTACHMENT0, n.TEXTURE_2D, 0), k !== void 0 && O(E);
  }
  function Y(E) {
    const M = E.texture, k = i.get(E), pe = i.get(M);
    E.addEventListener("dispose", K), E.isWebGLMultipleRenderTargets !== !0 && (pe.__webglTexture === void 0 && (pe.__webglTexture = n.createTexture()), pe.__version = M.version, o.memory.textures++);
    const fe = E.isWebGLCubeRenderTarget === !0, ye = E.isWebGLMultipleRenderTargets === !0, Le = T(E) || a;
    if (fe) {
      k.__webglFramebuffer = [];
      for (let Se = 0; Se < 6; Se++)
        if (a && M.mipmaps && M.mipmaps.length > 0) {
          k.__webglFramebuffer[Se] = [];
          for (let J = 0; J < M.mipmaps.length; J++)
            k.__webglFramebuffer[Se][J] = n.createFramebuffer();
        } else
          k.__webglFramebuffer[Se] = n.createFramebuffer();
    } else {
      if (a && M.mipmaps && M.mipmaps.length > 0) {
        k.__webglFramebuffer = [];
        for (let Se = 0; Se < M.mipmaps.length; Se++)
          k.__webglFramebuffer[Se] = n.createFramebuffer();
      } else
        k.__webglFramebuffer = n.createFramebuffer();
      if (ye)
        if (s.drawBuffers) {
          const Se = E.texture;
          for (let J = 0, U = Se.length; J < U; J++) {
            const Me = i.get(Se[J]);
            Me.__webglTexture === void 0 && (Me.__webglTexture = n.createTexture(), o.memory.textures++);
          }
        } else
          console.warn("THREE.WebGLRenderer: WebGLMultipleRenderTargets can only be used with WebGL2 or WEBGL_draw_buffers extension.");
      if (a && E.samples > 0 && ge(E) === !1) {
        const Se = ye ? M : [M];
        k.__webglMultisampledFramebuffer = n.createFramebuffer(), k.__webglColorRenderbuffer = [], t.bindFramebuffer(n.FRAMEBUFFER, k.__webglMultisampledFramebuffer);
        for (let J = 0; J < Se.length; J++) {
          const U = Se[J];
          k.__webglColorRenderbuffer[J] = n.createRenderbuffer(), n.bindRenderbuffer(n.RENDERBUFFER, k.__webglColorRenderbuffer[J]);
          const Me = r.convert(U.format, U.colorSpace), De = r.convert(U.type), Ae = G(U.internalFormat, Me, De, U.colorSpace, E.isXRRenderTarget === !0), Ce = ce(E);
          n.renderbufferStorageMultisample(n.RENDERBUFFER, Ce, Ae, E.width, E.height), n.framebufferRenderbuffer(n.FRAMEBUFFER, n.COLOR_ATTACHMENT0 + J, n.RENDERBUFFER, k.__webglColorRenderbuffer[J]);
        }
        n.bindRenderbuffer(n.RENDERBUFFER, null), E.depthBuffer && (k.__webglDepthRenderbuffer = n.createRenderbuffer(), v(k.__webglDepthRenderbuffer, E, !0)), t.bindFramebuffer(n.FRAMEBUFFER, null);
      }
    }
    if (fe) {
      t.bindTexture(n.TEXTURE_CUBE_MAP, pe.__webglTexture), z(n.TEXTURE_CUBE_MAP, M, Le);
      for (let Se = 0; Se < 6; Se++)
        if (a && M.mipmaps && M.mipmaps.length > 0)
          for (let J = 0; J < M.mipmaps.length; J++)
            Pe(k.__webglFramebuffer[Se][J], E, M, n.COLOR_ATTACHMENT0, n.TEXTURE_CUBE_MAP_POSITIVE_X + Se, J);
        else
          Pe(k.__webglFramebuffer[Se], E, M, n.COLOR_ATTACHMENT0, n.TEXTURE_CUBE_MAP_POSITIVE_X + Se, 0);
      D(M, Le) && A(n.TEXTURE_CUBE_MAP), t.unbindTexture();
    } else if (ye) {
      const Se = E.texture;
      for (let J = 0, U = Se.length; J < U; J++) {
        const Me = Se[J], De = i.get(Me);
        t.bindTexture(n.TEXTURE_2D, De.__webglTexture), z(n.TEXTURE_2D, Me, Le), Pe(k.__webglFramebuffer, E, Me, n.COLOR_ATTACHMENT0 + J, n.TEXTURE_2D, 0), D(Me, Le) && A(n.TEXTURE_2D);
      }
      t.unbindTexture();
    } else {
      let Se = n.TEXTURE_2D;
      if ((E.isWebGL3DRenderTarget || E.isWebGLArrayRenderTarget) && (a ? Se = E.isWebGL3DRenderTarget ? n.TEXTURE_3D : n.TEXTURE_2D_ARRAY : console.error("THREE.WebGLTextures: THREE.Data3DTexture and THREE.DataArrayTexture only supported with WebGL2.")), t.bindTexture(Se, pe.__webglTexture), z(Se, M, Le), a && M.mipmaps && M.mipmaps.length > 0)
        for (let J = 0; J < M.mipmaps.length; J++)
          Pe(k.__webglFramebuffer[J], E, M, n.COLOR_ATTACHMENT0, Se, J);
      else
        Pe(k.__webglFramebuffer, E, M, n.COLOR_ATTACHMENT0, Se, 0);
      D(M, Le) && A(Se), t.unbindTexture();
    }
    E.depthBuffer && O(E);
  }
  function ie(E) {
    const M = T(E) || a, k = E.isWebGLMultipleRenderTargets === !0 ? E.texture : [E.texture];
    for (let pe = 0, fe = k.length; pe < fe; pe++) {
      const ye = k[pe];
      if (D(ye, M)) {
        const Le = E.isWebGLCubeRenderTarget ? n.TEXTURE_CUBE_MAP : n.TEXTURE_2D, Se = i.get(ye).__webglTexture;
        t.bindTexture(Le, Se), A(Le), t.unbindTexture();
      }
    }
  }
  function xe(E) {
    if (a && E.samples > 0 && ge(E) === !1) {
      const M = E.isWebGLMultipleRenderTargets ? E.texture : [E.texture], k = E.width, pe = E.height;
      let fe = n.COLOR_BUFFER_BIT;
      const ye = [], Le = E.stencilBuffer ? n.DEPTH_STENCIL_ATTACHMENT : n.DEPTH_ATTACHMENT, Se = i.get(E), J = E.isWebGLMultipleRenderTargets === !0;
      if (J)
        for (let U = 0; U < M.length; U++)
          t.bindFramebuffer(n.FRAMEBUFFER, Se.__webglMultisampledFramebuffer), n.framebufferRenderbuffer(n.FRAMEBUFFER, n.COLOR_ATTACHMENT0 + U, n.RENDERBUFFER, null), t.bindFramebuffer(n.FRAMEBUFFER, Se.__webglFramebuffer), n.framebufferTexture2D(n.DRAW_FRAMEBUFFER, n.COLOR_ATTACHMENT0 + U, n.TEXTURE_2D, null, 0);
      t.bindFramebuffer(n.READ_FRAMEBUFFER, Se.__webglMultisampledFramebuffer), t.bindFramebuffer(n.DRAW_FRAMEBUFFER, Se.__webglFramebuffer);
      for (let U = 0; U < M.length; U++) {
        ye.push(n.COLOR_ATTACHMENT0 + U), E.depthBuffer && ye.push(Le);
        const Me = Se.__ignoreDepthValues !== void 0 ? Se.__ignoreDepthValues : !1;
        if (Me === !1 && (E.depthBuffer && (fe |= n.DEPTH_BUFFER_BIT), E.stencilBuffer && (fe |= n.STENCIL_BUFFER_BIT)), J && n.framebufferRenderbuffer(n.READ_FRAMEBUFFER, n.COLOR_ATTACHMENT0, n.RENDERBUFFER, Se.__webglColorRenderbuffer[U]), Me === !0 && (n.invalidateFramebuffer(n.READ_FRAMEBUFFER, [Le]), n.invalidateFramebuffer(n.DRAW_FRAMEBUFFER, [Le])), J) {
          const De = i.get(M[U]).__webglTexture;
          n.framebufferTexture2D(n.DRAW_FRAMEBUFFER, n.COLOR_ATTACHMENT0, n.TEXTURE_2D, De, 0);
        }
        n.blitFramebuffer(0, 0, k, pe, 0, 0, k, pe, fe, n.NEAREST), m && n.invalidateFramebuffer(n.READ_FRAMEBUFFER, ye);
      }
      if (t.bindFramebuffer(n.READ_FRAMEBUFFER, null), t.bindFramebuffer(n.DRAW_FRAMEBUFFER, null), J)
        for (let U = 0; U < M.length; U++) {
          t.bindFramebuffer(n.FRAMEBUFFER, Se.__webglMultisampledFramebuffer), n.framebufferRenderbuffer(n.FRAMEBUFFER, n.COLOR_ATTACHMENT0 + U, n.RENDERBUFFER, Se.__webglColorRenderbuffer[U]);
          const Me = i.get(M[U]).__webglTexture;
          t.bindFramebuffer(n.FRAMEBUFFER, Se.__webglFramebuffer), n.framebufferTexture2D(n.DRAW_FRAMEBUFFER, n.COLOR_ATTACHMENT0 + U, n.TEXTURE_2D, Me, 0);
        }
      t.bindFramebuffer(n.DRAW_FRAMEBUFFER, Se.__webglMultisampledFramebuffer);
    }
  }
  function ce(E) {
    return Math.min(f, E.samples);
  }
  function ge(E) {
    const M = i.get(E);
    return a && E.samples > 0 && e.has("WEBGL_multisampled_render_to_texture") === !0 && M.__useRenderToTexture !== !1;
  }
  function ue(E) {
    const M = o.render.frame;
    x.get(E) !== M && (x.set(E, M), E.update());
  }
  function Oe(E, M) {
    const k = E.colorSpace, pe = E.format, fe = E.type;
    return E.isCompressedTexture === !0 || E.isVideoTexture === !0 || E.format === Wl || k !== Wn && k !== ls && (k === _t || k === uo ? a === !1 ? e.has("EXT_sRGB") === !0 && pe === Rn ? (E.format = Wl, E.minFilter = vn, E.generateMipmaps = !1) : M = Vd.sRGBToLinear(M) : (pe !== Rn || fe !== Ni) && console.warn("THREE.WebGLTextures: sRGB encoded textures have to use RGBAFormat and UnsignedByteType.") : console.error("THREE.WebGLTextures: Unsupported texture color space:", k)), M;
  }
  this.allocateTextureUnit = Z, this.resetTextureUnits = W, this.setTexture2D = be, this.setTexture2DArray = $, this.setTexture3D = N, this.setTextureCube = te, this.rebindTextures = q, this.setupRenderTarget = Y, this.updateRenderTargetMipmap = ie, this.updateMultisampleRenderTarget = xe, this.setupDepthRenderbuffer = O, this.setupFrameBufferTexture = Pe, this.useMultisampledRTT = ge;
}
const aw = 0, Pt = 1;
function ow(n, e, t) {
  const i = t.isWebGL2;
  function s(r, o = ls) {
    let a;
    const l = o === _t || o === uo ? Pt : aw;
    if (r === Ni) return n.UNSIGNED_BYTE;
    if (r === Od) return n.UNSIGNED_SHORT_4_4_4_4;
    if (r === Nd) return n.UNSIGNED_SHORT_5_5_5_1;
    if (r === kb) return n.BYTE;
    if (r === Bb) return n.SHORT;
    if (r === _c) return n.UNSIGNED_SHORT;
    if (r === Ud) return n.INT;
    if (r === Li) return n.UNSIGNED_INT;
    if (r === li) return n.FLOAT;
    if (r === Zs)
      return i ? n.HALF_FLOAT : (a = e.get("OES_texture_half_float"), a !== null ? a.HALF_FLOAT_OES : null);
    if (r === zb) return n.ALPHA;
    if (r === Rn) return n.RGBA;
    if (r === Hb) return n.LUMINANCE;
    if (r === Gb) return n.LUMINANCE_ALPHA;
    if (r === as) return n.DEPTH_COMPONENT;
    if (r === Js) return n.DEPTH_STENCIL;
    if (r === Wl)
      return a = e.get("EXT_sRGB"), a !== null ? a.SRGB_ALPHA_EXT : null;
    if (r === Vb) return n.RED;
    if (r === Fd) return n.RED_INTEGER;
    if (r === Wb) return n.RG;
    if (r === kd) return n.RG_INTEGER;
    if (r === Bd) return n.RGBA_INTEGER;
    if (r === Go || r === Vo || r === Wo || r === jo)
      if (l === Pt)
        if (a = e.get("WEBGL_compressed_texture_s3tc_srgb"), a !== null) {
          if (r === Go) return a.COMPRESSED_SRGB_S3TC_DXT1_EXT;
          if (r === Vo) return a.COMPRESSED_SRGB_ALPHA_S3TC_DXT1_EXT;
          if (r === Wo) return a.COMPRESSED_SRGB_ALPHA_S3TC_DXT3_EXT;
          if (r === jo) return a.COMPRESSED_SRGB_ALPHA_S3TC_DXT5_EXT;
        } else
          return null;
      else if (a = e.get("WEBGL_compressed_texture_s3tc"), a !== null) {
        if (r === Go) return a.COMPRESSED_RGB_S3TC_DXT1_EXT;
        if (r === Vo) return a.COMPRESSED_RGBA_S3TC_DXT1_EXT;
        if (r === Wo) return a.COMPRESSED_RGBA_S3TC_DXT3_EXT;
        if (r === jo) return a.COMPRESSED_RGBA_S3TC_DXT5_EXT;
      } else
        return null;
    if (r === Pu || r === Lu || r === Du || r === Iu)
      if (a = e.get("WEBGL_compressed_texture_pvrtc"), a !== null) {
        if (r === Pu) return a.COMPRESSED_RGB_PVRTC_4BPPV1_IMG;
        if (r === Lu) return a.COMPRESSED_RGB_PVRTC_2BPPV1_IMG;
        if (r === Du) return a.COMPRESSED_RGBA_PVRTC_4BPPV1_IMG;
        if (r === Iu) return a.COMPRESSED_RGBA_PVRTC_2BPPV1_IMG;
      } else
        return null;
    if (r === jb)
      return a = e.get("WEBGL_compressed_texture_etc1"), a !== null ? a.COMPRESSED_RGB_ETC1_WEBGL : null;
    if (r === Uu || r === Ou)
      if (a = e.get("WEBGL_compressed_texture_etc"), a !== null) {
        if (r === Uu) return l === Pt ? a.COMPRESSED_SRGB8_ETC2 : a.COMPRESSED_RGB8_ETC2;
        if (r === Ou) return l === Pt ? a.COMPRESSED_SRGB8_ALPHA8_ETC2_EAC : a.COMPRESSED_RGBA8_ETC2_EAC;
      } else
        return null;
    if (r === Nu || r === Fu || r === ku || r === Bu || r === zu || r === Hu || r === Gu || r === Vu || r === Wu || r === ju || r === Xu || r === $u || r === qu || r === Yu)
      if (a = e.get("WEBGL_compressed_texture_astc"), a !== null) {
        if (r === Nu) return l === Pt ? a.COMPRESSED_SRGB8_ALPHA8_ASTC_4x4_KHR : a.COMPRESSED_RGBA_ASTC_4x4_KHR;
        if (r === Fu) return l === Pt ? a.COMPRESSED_SRGB8_ALPHA8_ASTC_5x4_KHR : a.COMPRESSED_RGBA_ASTC_5x4_KHR;
        if (r === ku) return l === Pt ? a.COMPRESSED_SRGB8_ALPHA8_ASTC_5x5_KHR : a.COMPRESSED_RGBA_ASTC_5x5_KHR;
        if (r === Bu) return l === Pt ? a.COMPRESSED_SRGB8_ALPHA8_ASTC_6x5_KHR : a.COMPRESSED_RGBA_ASTC_6x5_KHR;
        if (r === zu) return l === Pt ? a.COMPRESSED_SRGB8_ALPHA8_ASTC_6x6_KHR : a.COMPRESSED_RGBA_ASTC_6x6_KHR;
        if (r === Hu) return l === Pt ? a.COMPRESSED_SRGB8_ALPHA8_ASTC_8x5_KHR : a.COMPRESSED_RGBA_ASTC_8x5_KHR;
        if (r === Gu) return l === Pt ? a.COMPRESSED_SRGB8_ALPHA8_ASTC_8x6_KHR : a.COMPRESSED_RGBA_ASTC_8x6_KHR;
        if (r === Vu) return l === Pt ? a.COMPRESSED_SRGB8_ALPHA8_ASTC_8x8_KHR : a.COMPRESSED_RGBA_ASTC_8x8_KHR;
        if (r === Wu) return l === Pt ? a.COMPRESSED_SRGB8_ALPHA8_ASTC_10x5_KHR : a.COMPRESSED_RGBA_ASTC_10x5_KHR;
        if (r === ju) return l === Pt ? a.COMPRESSED_SRGB8_ALPHA8_ASTC_10x6_KHR : a.COMPRESSED_RGBA_ASTC_10x6_KHR;
        if (r === Xu) return l === Pt ? a.COMPRESSED_SRGB8_ALPHA8_ASTC_10x8_KHR : a.COMPRESSED_RGBA_ASTC_10x8_KHR;
        if (r === $u) return l === Pt ? a.COMPRESSED_SRGB8_ALPHA8_ASTC_10x10_KHR : a.COMPRESSED_RGBA_ASTC_10x10_KHR;
        if (r === qu) return l === Pt ? a.COMPRESSED_SRGB8_ALPHA8_ASTC_12x10_KHR : a.COMPRESSED_RGBA_ASTC_12x10_KHR;
        if (r === Yu) return l === Pt ? a.COMPRESSED_SRGB8_ALPHA8_ASTC_12x12_KHR : a.COMPRESSED_RGBA_ASTC_12x12_KHR;
      } else
        return null;
    if (r === Xo || r === Ku || r === Zu)
      if (a = e.get("EXT_texture_compression_bptc"), a !== null) {
        if (r === Xo) return l === Pt ? a.COMPRESSED_SRGB_ALPHA_BPTC_UNORM_EXT : a.COMPRESSED_RGBA_BPTC_UNORM_EXT;
        if (r === Ku) return a.COMPRESSED_RGB_BPTC_SIGNED_FLOAT_EXT;
        if (r === Zu) return a.COMPRESSED_RGB_BPTC_UNSIGNED_FLOAT_EXT;
      } else
        return null;
    if (r === Xb || r === Ju || r === Qu || r === ef)
      if (a = e.get("EXT_texture_compression_rgtc"), a !== null) {
        if (r === Xo) return a.COMPRESSED_RED_RGTC1_EXT;
        if (r === Ju) return a.COMPRESSED_SIGNED_RED_RGTC1_EXT;
        if (r === Qu) return a.COMPRESSED_RED_GREEN_RGTC2_EXT;
        if (r === ef) return a.COMPRESSED_SIGNED_RED_GREEN_RGTC2_EXT;
      } else
        return null;
    return r === rs ? i ? n.UNSIGNED_INT_24_8 : (a = e.get("WEBGL_depth_texture"), a !== null ? a.UNSIGNED_INT_24_8_WEBGL : null) : n[r] !== void 0 ? n[r] : null;
  }
  return { convert: s };
}
class lw extends un {
  constructor(e = []) {
    super(), this.isArrayCamera = !0, this.cameras = e;
  }
}
class Ft extends qt {
  constructor() {
    super(), this.isGroup = !0, this.type = "Group";
  }
}
const cw = { type: "move" };
class ml {
  constructor() {
    this._targetRay = null, this._grip = null, this._hand = null;
  }
  getHandSpace() {
    return this._hand === null && (this._hand = new Ft(), this._hand.matrixAutoUpdate = !1, this._hand.visible = !1, this._hand.joints = {}, this._hand.inputState = { pinching: !1 }), this._hand;
  }
  getTargetRaySpace() {
    return this._targetRay === null && (this._targetRay = new Ft(), this._targetRay.matrixAutoUpdate = !1, this._targetRay.visible = !1, this._targetRay.hasLinearVelocity = !1, this._targetRay.linearVelocity = new H(), this._targetRay.hasAngularVelocity = !1, this._targetRay.angularVelocity = new H()), this._targetRay;
  }
  getGripSpace() {
    return this._grip === null && (this._grip = new Ft(), this._grip.matrixAutoUpdate = !1, this._grip.visible = !1, this._grip.hasLinearVelocity = !1, this._grip.linearVelocity = new H(), this._grip.hasAngularVelocity = !1, this._grip.angularVelocity = new H()), this._grip;
  }
  dispatchEvent(e) {
    return this._targetRay !== null && this._targetRay.dispatchEvent(e), this._grip !== null && this._grip.dispatchEvent(e), this._hand !== null && this._hand.dispatchEvent(e), this;
  }
  connect(e) {
    if (e && e.hand) {
      const t = this._hand;
      if (t)
        for (const i of e.hand.values())
          this._getHandJoint(t, i);
    }
    return this.dispatchEvent({ type: "connected", data: e }), this;
  }
  disconnect(e) {
    return this.dispatchEvent({ type: "disconnected", data: e }), this._targetRay !== null && (this._targetRay.visible = !1), this._grip !== null && (this._grip.visible = !1), this._hand !== null && (this._hand.visible = !1), this;
  }
  update(e, t, i) {
    let s = null, r = null, o = null;
    const a = this._targetRay, l = this._grip, c = this._hand;
    if (e && t.session.visibilityState !== "visible-blurred") {
      if (c && e.hand) {
        o = !0;
        for (const _ of e.hand.values()) {
          const d = t.getJointPose(_, i), p = this._getHandJoint(c, _);
          d !== null && (p.matrix.fromArray(d.transform.matrix), p.matrix.decompose(p.position, p.rotation, p.scale), p.matrixWorldNeedsUpdate = !0, p.jointRadius = d.radius), p.visible = d !== null;
        }
        const u = c.joints["index-finger-tip"], f = c.joints["thumb-tip"], h = u.position.distanceTo(f.position), m = 0.02, x = 5e-3;
        c.inputState.pinching && h > m + x ? (c.inputState.pinching = !1, this.dispatchEvent({
          type: "pinchend",
          handedness: e.handedness,
          target: this
        })) : !c.inputState.pinching && h <= m - x && (c.inputState.pinching = !0, this.dispatchEvent({
          type: "pinchstart",
          handedness: e.handedness,
          target: this
        }));
      } else
        l !== null && e.gripSpace && (r = t.getPose(e.gripSpace, i), r !== null && (l.matrix.fromArray(r.transform.matrix), l.matrix.decompose(l.position, l.rotation, l.scale), l.matrixWorldNeedsUpdate = !0, r.linearVelocity ? (l.hasLinearVelocity = !0, l.linearVelocity.copy(r.linearVelocity)) : l.hasLinearVelocity = !1, r.angularVelocity ? (l.hasAngularVelocity = !0, l.angularVelocity.copy(r.angularVelocity)) : l.hasAngularVelocity = !1));
      a !== null && (s = t.getPose(e.targetRaySpace, i), s === null && r !== null && (s = r), s !== null && (a.matrix.fromArray(s.transform.matrix), a.matrix.decompose(a.position, a.rotation, a.scale), a.matrixWorldNeedsUpdate = !0, s.linearVelocity ? (a.hasLinearVelocity = !0, a.linearVelocity.copy(s.linearVelocity)) : a.hasLinearVelocity = !1, s.angularVelocity ? (a.hasAngularVelocity = !0, a.angularVelocity.copy(s.angularVelocity)) : a.hasAngularVelocity = !1, this.dispatchEvent(cw)));
    }
    return a !== null && (a.visible = s !== null), l !== null && (l.visible = r !== null), c !== null && (c.visible = o !== null), this;
  }
  // private method
  _getHandJoint(e, t) {
    if (e.joints[t.jointName] === void 0) {
      const i = new Ft();
      i.matrixAutoUpdate = !1, i.visible = !1, e.joints[t.jointName] = i, e.add(i);
    }
    return e.joints[t.jointName];
  }
}
class lp extends $t {
  constructor(e, t, i, s, r, o, a, l, c, u) {
    if (u = u !== void 0 ? u : as, u !== as && u !== Js)
      throw new Error("DepthTexture format must be either THREE.DepthFormat or THREE.DepthStencilFormat");
    i === void 0 && u === as && (i = Li), i === void 0 && u === Js && (i = rs), super(null, s, r, o, a, l, u, i, c), this.isDepthTexture = !0, this.image = { width: e, height: t }, this.magFilter = a !== void 0 ? a : xt, this.minFilter = l !== void 0 ? l : xt, this.flipY = !1, this.generateMipmaps = !1, this.compareFunction = null;
  }
  copy(e) {
    return super.copy(e), this.compareFunction = e.compareFunction, this;
  }
  toJSON(e) {
    const t = super.toJSON(e);
    return this.compareFunction !== null && (t.compareFunction = this.compareFunction), t;
  }
}
class uw extends cs {
  constructor(e, t) {
    super();
    const i = this;
    let s = null, r = 1, o = null, a = "local-floor", l = 1, c = null, u = null, f = null, h = null, m = null, x = null;
    const _ = t.getContextAttributes();
    let d = null, p = null;
    const y = [], g = [], T = new un();
    T.layers.enable(1), T.viewport = new vt();
    const P = new un();
    P.layers.enable(2), P.viewport = new vt();
    const D = [T, P], A = new lw();
    A.layers.enable(1), A.layers.enable(2);
    let G = null, S = null;
    this.cameraAutoUpdate = !0, this.enabled = !1, this.isPresenting = !1, this.getController = function($) {
      let N = y[$];
      return N === void 0 && (N = new ml(), y[$] = N), N.getTargetRaySpace();
    }, this.getControllerGrip = function($) {
      let N = y[$];
      return N === void 0 && (N = new ml(), y[$] = N), N.getGripSpace();
    }, this.getHand = function($) {
      let N = y[$];
      return N === void 0 && (N = new ml(), y[$] = N), N.getHandSpace();
    };
    function w($) {
      const N = g.indexOf($.inputSource);
      if (N === -1)
        return;
      const te = y[N];
      te !== void 0 && (te.update($.inputSource, $.frame, c || o), te.dispatchEvent({ type: $.type, data: $.inputSource }));
    }
    function j() {
      s.removeEventListener("select", w), s.removeEventListener("selectstart", w), s.removeEventListener("selectend", w), s.removeEventListener("squeeze", w), s.removeEventListener("squeezestart", w), s.removeEventListener("squeezeend", w), s.removeEventListener("end", j), s.removeEventListener("inputsourceschange", K);
      for (let $ = 0; $ < y.length; $++) {
        const N = g[$];
        N !== null && (g[$] = null, y[$].disconnect(N));
      }
      G = null, S = null, e.setRenderTarget(d), m = null, h = null, f = null, s = null, p = null, be.stop(), i.isPresenting = !1, i.dispatchEvent({ type: "sessionend" });
    }
    this.setFramebufferScaleFactor = function($) {
      r = $, i.isPresenting === !0 && console.warn("THREE.WebXRManager: Cannot change framebuffer scale while presenting.");
    }, this.setReferenceSpaceType = function($) {
      a = $, i.isPresenting === !0 && console.warn("THREE.WebXRManager: Cannot change reference space type while presenting.");
    }, this.getReferenceSpace = function() {
      return c || o;
    }, this.setReferenceSpace = function($) {
      c = $;
    }, this.getBaseLayer = function() {
      return h !== null ? h : m;
    }, this.getBinding = function() {
      return f;
    }, this.getFrame = function() {
      return x;
    }, this.getSession = function() {
      return s;
    }, this.setSession = async function($) {
      if (s = $, s !== null) {
        if (d = e.getRenderTarget(), s.addEventListener("select", w), s.addEventListener("selectstart", w), s.addEventListener("selectend", w), s.addEventListener("squeeze", w), s.addEventListener("squeezestart", w), s.addEventListener("squeezeend", w), s.addEventListener("end", j), s.addEventListener("inputsourceschange", K), _.xrCompatible !== !0 && await t.makeXRCompatible(), s.renderState.layers === void 0 || e.capabilities.isWebGL2 === !1) {
          const N = {
            antialias: s.renderState.layers === void 0 ? _.antialias : !0,
            alpha: !0,
            depth: _.depth,
            stencil: _.stencil,
            framebufferScaleFactor: r
          };
          m = new XRWebGLLayer(s, t, N), s.updateRenderState({ baseLayer: m }), p = new _i(
            m.framebufferWidth,
            m.framebufferHeight,
            {
              format: Rn,
              type: Ni,
              colorSpace: e.outputColorSpace,
              stencilBuffer: _.stencil
            }
          );
        } else {
          let N = null, te = null, _e = null;
          _.depth && (_e = _.stencil ? t.DEPTH24_STENCIL8 : t.DEPTH_COMPONENT24, N = _.stencil ? Js : as, te = _.stencil ? rs : Li);
          const we = {
            colorFormat: t.RGBA8,
            depthFormat: _e,
            scaleFactor: r
          };
          f = new XRWebGLBinding(s, t), h = f.createProjectionLayer(we), s.updateRenderState({ layers: [h] }), p = new _i(
            h.textureWidth,
            h.textureHeight,
            {
              format: Rn,
              type: Ni,
              depthTexture: new lp(h.textureWidth, h.textureHeight, te, void 0, void 0, void 0, void 0, void 0, void 0, N),
              stencilBuffer: _.stencil,
              colorSpace: e.outputColorSpace,
              samples: _.antialias ? 4 : 0
            }
          );
          const Ue = e.properties.get(p);
          Ue.__ignoreDepthValues = h.ignoreDepthValues;
        }
        p.isXRRenderTarget = !0, this.setFoveation(l), c = null, o = await s.requestReferenceSpace(a), be.setContext(s), be.start(), i.isPresenting = !0, i.dispatchEvent({ type: "sessionstart" });
      }
    }, this.getEnvironmentBlendMode = function() {
      if (s !== null)
        return s.environmentBlendMode;
    };
    function K($) {
      for (let N = 0; N < $.removed.length; N++) {
        const te = $.removed[N], _e = g.indexOf(te);
        _e >= 0 && (g[_e] = null, y[_e].disconnect(te));
      }
      for (let N = 0; N < $.added.length; N++) {
        const te = $.added[N];
        let _e = g.indexOf(te);
        if (_e === -1) {
          for (let Ue = 0; Ue < y.length; Ue++)
            if (Ue >= g.length) {
              g.push(te), _e = Ue;
              break;
            } else if (g[Ue] === null) {
              g[Ue] = te, _e = Ue;
              break;
            }
          if (_e === -1) break;
        }
        const we = y[_e];
        we && we.connect(te);
      }
    }
    const F = new H(), V = new H();
    function X($, N, te) {
      F.setFromMatrixPosition(N.matrixWorld), V.setFromMatrixPosition(te.matrixWorld);
      const _e = F.distanceTo(V), we = N.projectionMatrix.elements, Ue = te.projectionMatrix.elements, z = we[14] / (we[10] - 1), ae = we[14] / (we[10] + 1), le = (we[9] + 1) / we[5], Re = (we[9] - 1) / we[5], Pe = (we[8] - 1) / we[0], v = (Ue[8] + 1) / Ue[0], I = z * Pe, O = z * v, q = _e / (-Pe + v), Y = q * -Pe;
      N.matrixWorld.decompose($.position, $.quaternion, $.scale), $.translateX(Y), $.translateZ(q), $.matrixWorld.compose($.position, $.quaternion, $.scale), $.matrixWorldInverse.copy($.matrixWorld).invert();
      const ie = z + q, xe = ae + q, ce = I - Y, ge = O + (_e - Y), ue = le * ae / xe * ie, Oe = Re * ae / xe * ie;
      $.projectionMatrix.makePerspective(ce, ge, ue, Oe, ie, xe), $.projectionMatrixInverse.copy($.projectionMatrix).invert();
    }
    function oe($, N) {
      N === null ? $.matrixWorld.copy($.matrix) : $.matrixWorld.multiplyMatrices(N.matrixWorld, $.matrix), $.matrixWorldInverse.copy($.matrixWorld).invert();
    }
    this.updateCamera = function($) {
      if (s === null) return;
      A.near = P.near = T.near = $.near, A.far = P.far = T.far = $.far, (G !== A.near || S !== A.far) && (s.updateRenderState({
        depthNear: A.near,
        depthFar: A.far
      }), G = A.near, S = A.far);
      const N = $.parent, te = A.cameras;
      oe(A, N);
      for (let _e = 0; _e < te.length; _e++)
        oe(te[_e], N);
      te.length === 2 ? X(A, T, P) : A.projectionMatrix.copy(T.projectionMatrix), W($, A, N);
    };
    function W($, N, te) {
      te === null ? $.matrix.copy(N.matrixWorld) : ($.matrix.copy(te.matrixWorld), $.matrix.invert(), $.matrix.multiply(N.matrixWorld)), $.matrix.decompose($.position, $.quaternion, $.scale), $.updateMatrixWorld(!0), $.projectionMatrix.copy(N.projectionMatrix), $.projectionMatrixInverse.copy(N.projectionMatrixInverse), $.isPerspectiveCamera && ($.fov = jl * 2 * Math.atan(1 / $.projectionMatrix.elements[5]), $.zoom = 1);
    }
    this.getCamera = function() {
      return A;
    }, this.getFoveation = function() {
      if (!(h === null && m === null))
        return l;
    }, this.setFoveation = function($) {
      l = $, h !== null && (h.fixedFoveation = $), m !== null && m.fixedFoveation !== void 0 && (m.fixedFoveation = $);
    };
    let Z = null;
    function me($, N) {
      if (u = N.getViewerPose(c || o), x = N, u !== null) {
        const te = u.views;
        m !== null && (e.setRenderTargetFramebuffer(p, m.framebuffer), e.setRenderTarget(p));
        let _e = !1;
        te.length !== A.cameras.length && (A.cameras.length = 0, _e = !0);
        for (let we = 0; we < te.length; we++) {
          const Ue = te[we];
          let z = null;
          if (m !== null)
            z = m.getViewport(Ue);
          else {
            const le = f.getViewSubImage(h, Ue);
            z = le.viewport, we === 0 && (e.setRenderTargetTextures(
              p,
              le.colorTexture,
              h.ignoreDepthValues ? void 0 : le.depthStencilTexture
            ), e.setRenderTarget(p));
          }
          let ae = D[we];
          ae === void 0 && (ae = new un(), ae.layers.enable(we), ae.viewport = new vt(), D[we] = ae), ae.matrix.fromArray(Ue.transform.matrix), ae.matrix.decompose(ae.position, ae.quaternion, ae.scale), ae.projectionMatrix.fromArray(Ue.projectionMatrix), ae.projectionMatrixInverse.copy(ae.projectionMatrix).invert(), ae.viewport.set(z.x, z.y, z.width, z.height), we === 0 && (A.matrix.copy(ae.matrix), A.matrix.decompose(A.position, A.quaternion, A.scale)), _e === !0 && A.cameras.push(ae);
        }
      }
      for (let te = 0; te < y.length; te++) {
        const _e = g[te], we = y[te];
        _e !== null && we !== void 0 && we.update(_e, N, c || o);
      }
      Z && Z($, N), N.detectedPlanes && i.dispatchEvent({ type: "planesdetected", data: N }), x = null;
    }
    const be = new np();
    be.setAnimationLoop(me), this.setAnimationLoop = function($) {
      Z = $;
    }, this.dispose = function() {
    };
  }
}
function fw(n, e) {
  function t(d, p) {
    d.matrixAutoUpdate === !0 && d.updateMatrix(), p.value.copy(d.matrix);
  }
  function i(d, p) {
    p.color.getRGB(d.fogColor.value, Jd(n)), p.isFog ? (d.fogNear.value = p.near, d.fogFar.value = p.far) : p.isFogExp2 && (d.fogDensity.value = p.density);
  }
  function s(d, p, y, g, T) {
    p.isMeshBasicMaterial || p.isMeshLambertMaterial ? r(d, p) : p.isMeshToonMaterial ? (r(d, p), f(d, p)) : p.isMeshPhongMaterial ? (r(d, p), u(d, p)) : p.isMeshStandardMaterial ? (r(d, p), h(d, p), p.isMeshPhysicalMaterial && m(d, p, T)) : p.isMeshMatcapMaterial ? (r(d, p), x(d, p)) : p.isMeshDepthMaterial ? r(d, p) : p.isMeshDistanceMaterial ? (r(d, p), _(d, p)) : p.isMeshNormalMaterial ? r(d, p) : p.isLineBasicMaterial ? (o(d, p), p.isLineDashedMaterial && a(d, p)) : p.isPointsMaterial ? l(d, p, y, g) : p.isSpriteMaterial ? c(d, p) : p.isShadowMaterial ? (d.color.value.copy(p.color), d.opacity.value = p.opacity) : p.isShaderMaterial && (p.uniformsNeedUpdate = !1);
  }
  function r(d, p) {
    d.opacity.value = p.opacity, p.color && d.diffuse.value.copy(p.color), p.emissive && d.emissive.value.copy(p.emissive).multiplyScalar(p.emissiveIntensity), p.map && (d.map.value = p.map, t(p.map, d.mapTransform)), p.alphaMap && (d.alphaMap.value = p.alphaMap, t(p.alphaMap, d.alphaMapTransform)), p.bumpMap && (d.bumpMap.value = p.bumpMap, t(p.bumpMap, d.bumpMapTransform), d.bumpScale.value = p.bumpScale, p.side === rn && (d.bumpScale.value *= -1)), p.normalMap && (d.normalMap.value = p.normalMap, t(p.normalMap, d.normalMapTransform), d.normalScale.value.copy(p.normalScale), p.side === rn && d.normalScale.value.negate()), p.displacementMap && (d.displacementMap.value = p.displacementMap, t(p.displacementMap, d.displacementMapTransform), d.displacementScale.value = p.displacementScale, d.displacementBias.value = p.displacementBias), p.emissiveMap && (d.emissiveMap.value = p.emissiveMap, t(p.emissiveMap, d.emissiveMapTransform)), p.specularMap && (d.specularMap.value = p.specularMap, t(p.specularMap, d.specularMapTransform)), p.alphaTest > 0 && (d.alphaTest.value = p.alphaTest);
    const y = e.get(p).envMap;
    if (y && (d.envMap.value = y, d.flipEnvMap.value = y.isCubeTexture && y.isRenderTargetTexture === !1 ? -1 : 1, d.reflectivity.value = p.reflectivity, d.ior.value = p.ior, d.refractionRatio.value = p.refractionRatio), p.lightMap) {
      d.lightMap.value = p.lightMap;
      const g = n._useLegacyLights === !0 ? Math.PI : 1;
      d.lightMapIntensity.value = p.lightMapIntensity * g, t(p.lightMap, d.lightMapTransform);
    }
    p.aoMap && (d.aoMap.value = p.aoMap, d.aoMapIntensity.value = p.aoMapIntensity, t(p.aoMap, d.aoMapTransform));
  }
  function o(d, p) {
    d.diffuse.value.copy(p.color), d.opacity.value = p.opacity, p.map && (d.map.value = p.map, t(p.map, d.mapTransform));
  }
  function a(d, p) {
    d.dashSize.value = p.dashSize, d.totalSize.value = p.dashSize + p.gapSize, d.scale.value = p.scale;
  }
  function l(d, p, y, g) {
    d.diffuse.value.copy(p.color), d.opacity.value = p.opacity, d.size.value = p.size * y, d.scale.value = g * 0.5, p.map && (d.map.value = p.map, t(p.map, d.uvTransform)), p.alphaMap && (d.alphaMap.value = p.alphaMap, t(p.alphaMap, d.alphaMapTransform)), p.alphaTest > 0 && (d.alphaTest.value = p.alphaTest);
  }
  function c(d, p) {
    d.diffuse.value.copy(p.color), d.opacity.value = p.opacity, d.rotation.value = p.rotation, p.map && (d.map.value = p.map, t(p.map, d.mapTransform)), p.alphaMap && (d.alphaMap.value = p.alphaMap, t(p.alphaMap, d.alphaMapTransform)), p.alphaTest > 0 && (d.alphaTest.value = p.alphaTest);
  }
  function u(d, p) {
    d.specular.value.copy(p.specular), d.shininess.value = Math.max(p.shininess, 1e-4);
  }
  function f(d, p) {
    p.gradientMap && (d.gradientMap.value = p.gradientMap);
  }
  function h(d, p) {
    d.metalness.value = p.metalness, p.metalnessMap && (d.metalnessMap.value = p.metalnessMap, t(p.metalnessMap, d.metalnessMapTransform)), d.roughness.value = p.roughness, p.roughnessMap && (d.roughnessMap.value = p.roughnessMap, t(p.roughnessMap, d.roughnessMapTransform)), e.get(p).envMap && (d.envMapIntensity.value = p.envMapIntensity);
  }
  function m(d, p, y) {
    d.ior.value = p.ior, p.sheen > 0 && (d.sheenColor.value.copy(p.sheenColor).multiplyScalar(p.sheen), d.sheenRoughness.value = p.sheenRoughness, p.sheenColorMap && (d.sheenColorMap.value = p.sheenColorMap, t(p.sheenColorMap, d.sheenColorMapTransform)), p.sheenRoughnessMap && (d.sheenRoughnessMap.value = p.sheenRoughnessMap, t(p.sheenRoughnessMap, d.sheenRoughnessMapTransform))), p.clearcoat > 0 && (d.clearcoat.value = p.clearcoat, d.clearcoatRoughness.value = p.clearcoatRoughness, p.clearcoatMap && (d.clearcoatMap.value = p.clearcoatMap, t(p.clearcoatMap, d.clearcoatMapTransform)), p.clearcoatRoughnessMap && (d.clearcoatRoughnessMap.value = p.clearcoatRoughnessMap, t(p.clearcoatRoughnessMap, d.clearcoatRoughnessMapTransform)), p.clearcoatNormalMap && (d.clearcoatNormalMap.value = p.clearcoatNormalMap, t(p.clearcoatNormalMap, d.clearcoatNormalMapTransform), d.clearcoatNormalScale.value.copy(p.clearcoatNormalScale), p.side === rn && d.clearcoatNormalScale.value.negate())), p.iridescence > 0 && (d.iridescence.value = p.iridescence, d.iridescenceIOR.value = p.iridescenceIOR, d.iridescenceThicknessMinimum.value = p.iridescenceThicknessRange[0], d.iridescenceThicknessMaximum.value = p.iridescenceThicknessRange[1], p.iridescenceMap && (d.iridescenceMap.value = p.iridescenceMap, t(p.iridescenceMap, d.iridescenceMapTransform)), p.iridescenceThicknessMap && (d.iridescenceThicknessMap.value = p.iridescenceThicknessMap, t(p.iridescenceThicknessMap, d.iridescenceThicknessMapTransform))), p.transmission > 0 && (d.transmission.value = p.transmission, d.transmissionSamplerMap.value = y.texture, d.transmissionSamplerSize.value.set(y.width, y.height), p.transmissionMap && (d.transmissionMap.value = p.transmissionMap, t(p.transmissionMap, d.transmissionMapTransform)), d.thickness.value = p.thickness, p.thicknessMap && (d.thicknessMap.value = p.thicknessMap, t(p.thicknessMap, d.thicknessMapTransform)), d.attenuationDistance.value = p.attenuationDistance, d.attenuationColor.value.copy(p.attenuationColor)), p.anisotropy > 0 && (d.anisotropyVector.value.set(p.anisotropy * Math.cos(p.anisotropyRotation), p.anisotropy * Math.sin(p.anisotropyRotation)), p.anisotropyMap && (d.anisotropyMap.value = p.anisotropyMap, t(p.anisotropyMap, d.anisotropyMapTransform))), d.specularIntensity.value = p.specularIntensity, d.specularColor.value.copy(p.specularColor), p.specularColorMap && (d.specularColorMap.value = p.specularColorMap, t(p.specularColorMap, d.specularColorMapTransform)), p.specularIntensityMap && (d.specularIntensityMap.value = p.specularIntensityMap, t(p.specularIntensityMap, d.specularIntensityMapTransform));
  }
  function x(d, p) {
    p.matcap && (d.matcap.value = p.matcap);
  }
  function _(d, p) {
    const y = e.get(p).light;
    d.referencePosition.value.setFromMatrixPosition(y.matrixWorld), d.nearDistance.value = y.shadow.camera.near, d.farDistance.value = y.shadow.camera.far;
  }
  return {
    refreshFogUniforms: i,
    refreshMaterialUniforms: s
  };
}
function hw(n, e, t, i) {
  let s = {}, r = {}, o = [];
  const a = t.isWebGL2 ? n.getParameter(n.MAX_UNIFORM_BUFFER_BINDINGS) : 0;
  function l(y, g) {
    const T = g.program;
    i.uniformBlockBinding(y, T);
  }
  function c(y, g) {
    let T = s[y.id];
    T === void 0 && (x(y), T = u(y), s[y.id] = T, y.addEventListener("dispose", d));
    const P = g.program;
    i.updateUBOMapping(y, P);
    const D = e.render.frame;
    r[y.id] !== D && (h(y), r[y.id] = D);
  }
  function u(y) {
    const g = f();
    y.__bindingPointIndex = g;
    const T = n.createBuffer(), P = y.__size, D = y.usage;
    return n.bindBuffer(n.UNIFORM_BUFFER, T), n.bufferData(n.UNIFORM_BUFFER, P, D), n.bindBuffer(n.UNIFORM_BUFFER, null), n.bindBufferBase(n.UNIFORM_BUFFER, g, T), T;
  }
  function f() {
    for (let y = 0; y < a; y++)
      if (o.indexOf(y) === -1)
        return o.push(y), y;
    return console.error("THREE.WebGLRenderer: Maximum number of simultaneously usable uniforms groups reached."), 0;
  }
  function h(y) {
    const g = s[y.id], T = y.uniforms, P = y.__cache;
    n.bindBuffer(n.UNIFORM_BUFFER, g);
    for (let D = 0, A = T.length; D < A; D++) {
      const G = T[D];
      if (m(G, D, P) === !0) {
        const S = G.__offset, w = Array.isArray(G.value) ? G.value : [G.value];
        let j = 0;
        for (let K = 0; K < w.length; K++) {
          const F = w[K], V = _(F);
          typeof F == "number" ? (G.__data[0] = F, n.bufferSubData(n.UNIFORM_BUFFER, S + j, G.__data)) : F.isMatrix3 ? (G.__data[0] = F.elements[0], G.__data[1] = F.elements[1], G.__data[2] = F.elements[2], G.__data[3] = F.elements[0], G.__data[4] = F.elements[3], G.__data[5] = F.elements[4], G.__data[6] = F.elements[5], G.__data[7] = F.elements[0], G.__data[8] = F.elements[6], G.__data[9] = F.elements[7], G.__data[10] = F.elements[8], G.__data[11] = F.elements[0]) : (F.toArray(G.__data, j), j += V.storage / Float32Array.BYTES_PER_ELEMENT);
        }
        n.bufferSubData(n.UNIFORM_BUFFER, S, G.__data);
      }
    }
    n.bindBuffer(n.UNIFORM_BUFFER, null);
  }
  function m(y, g, T) {
    const P = y.value;
    if (T[g] === void 0) {
      if (typeof P == "number")
        T[g] = P;
      else {
        const D = Array.isArray(P) ? P : [P], A = [];
        for (let G = 0; G < D.length; G++)
          A.push(D[G].clone());
        T[g] = A;
      }
      return !0;
    } else if (typeof P == "number") {
      if (T[g] !== P)
        return T[g] = P, !0;
    } else {
      const D = Array.isArray(T[g]) ? T[g] : [T[g]], A = Array.isArray(P) ? P : [P];
      for (let G = 0; G < D.length; G++) {
        const S = D[G];
        if (S.equals(A[G]) === !1)
          return S.copy(A[G]), !0;
      }
    }
    return !1;
  }
  function x(y) {
    const g = y.uniforms;
    let T = 0;
    const P = 16;
    let D = 0;
    for (let A = 0, G = g.length; A < G; A++) {
      const S = g[A], w = {
        boundary: 0,
        // bytes
        storage: 0
        // bytes
      }, j = Array.isArray(S.value) ? S.value : [S.value];
      for (let K = 0, F = j.length; K < F; K++) {
        const V = j[K], X = _(V);
        w.boundary += X.boundary, w.storage += X.storage;
      }
      if (S.__data = new Float32Array(w.storage / Float32Array.BYTES_PER_ELEMENT), S.__offset = T, A > 0) {
        D = T % P;
        const K = P - D;
        D !== 0 && K - w.boundary < 0 && (T += P - D, S.__offset = T);
      }
      T += w.storage;
    }
    return D = T % P, D > 0 && (T += P - D), y.__size = T, y.__cache = {}, this;
  }
  function _(y) {
    const g = {
      boundary: 0,
      // bytes
      storage: 0
      // bytes
    };
    return typeof y == "number" ? (g.boundary = 4, g.storage = 4) : y.isVector2 ? (g.boundary = 8, g.storage = 8) : y.isVector3 || y.isColor ? (g.boundary = 16, g.storage = 12) : y.isVector4 ? (g.boundary = 16, g.storage = 16) : y.isMatrix3 ? (g.boundary = 48, g.storage = 48) : y.isMatrix4 ? (g.boundary = 64, g.storage = 64) : y.isTexture ? console.warn("THREE.WebGLRenderer: Texture samplers can not be part of an uniforms group.") : console.warn("THREE.WebGLRenderer: Unsupported uniform value type.", y), g;
  }
  function d(y) {
    const g = y.target;
    g.removeEventListener("dispose", d);
    const T = o.indexOf(g.__bindingPointIndex);
    o.splice(T, 1), n.deleteBuffer(s[g.id]), delete s[g.id], delete r[g.id];
  }
  function p() {
    for (const y in s)
      n.deleteBuffer(s[y]);
    o = [], s = {}, r = {};
  }
  return {
    bind: l,
    update: c,
    dispose: p
  };
}
class cp {
  constructor(e = {}) {
    const {
      canvas: t = oS(),
      context: i = null,
      depth: s = !0,
      stencil: r = !0,
      alpha: o = !1,
      antialias: a = !1,
      premultipliedAlpha: l = !0,
      preserveDrawingBuffer: c = !1,
      powerPreference: u = "default",
      failIfMajorPerformanceCaveat: f = !1
    } = e;
    this.isWebGLRenderer = !0;
    let h;
    i !== null ? h = i.getContextAttributes().alpha : h = o;
    const m = new Uint32Array(4), x = new Int32Array(4);
    let _ = null, d = null;
    const p = [], y = [];
    this.domElement = t, this.debug = {
      /**
       * Enables error checking and reporting when shader programs are being compiled
       * @type {boolean}
       */
      checkShaderErrors: !0,
      /**
       * Callback for custom error reporting.
       * @type {?Function}
       */
      onShaderError: null
    }, this.autoClear = !0, this.autoClearColor = !0, this.autoClearDepth = !0, this.autoClearStencil = !0, this.sortObjects = !0, this.clippingPlanes = [], this.localClippingEnabled = !1, this.outputColorSpace = _t, this._useLegacyLights = !1, this.toneMapping = Oi, this.toneMappingExposure = 1;
    const g = this;
    let T = !1, P = 0, D = 0, A = null, G = -1, S = null;
    const w = new vt(), j = new vt();
    let K = null;
    const F = new rt(0);
    let V = 0, X = t.width, oe = t.height, W = 1, Z = null, me = null;
    const be = new vt(0, 0, X, oe), $ = new vt(0, 0, X, oe);
    let N = !1;
    const te = new xc();
    let _e = !1, we = !1, Ue = null;
    const z = new Tt(), ae = new He(), le = new H(), Re = { background: null, fog: null, environment: null, overrideMaterial: null, isScene: !0 };
    function Pe() {
      return A === null ? W : 1;
    }
    let v = i;
    function I(L, Q) {
      for (let he = 0; he < L.length; he++) {
        const se = L[he], de = t.getContext(se, Q);
        if (de !== null) return de;
      }
      return null;
    }
    try {
      const L = {
        alpha: !0,
        depth: s,
        stencil: r,
        antialias: a,
        premultipliedAlpha: l,
        preserveDrawingBuffer: c,
        powerPreference: u,
        failIfMajorPerformanceCaveat: f
      };
      if ("setAttribute" in t && t.setAttribute("data-engine", `three.js r${gc}`), t.addEventListener("webglcontextlost", R, !1), t.addEventListener("webglcontextrestored", B, !1), t.addEventListener("webglcontextcreationerror", ve, !1), v === null) {
        const Q = ["webgl2", "webgl", "experimental-webgl"];
        if (g.isWebGL1Renderer === !0 && Q.shift(), v = I(Q, L), v === null)
          throw I(Q) ? new Error("Error creating WebGL context with your selected attributes.") : new Error("Error creating WebGL context.");
      }
      typeof WebGLRenderingContext < "u" && v instanceof WebGLRenderingContext && console.warn("THREE.WebGLRenderer: WebGL 1 support was deprecated in r153 and will be removed in r163."), v.getShaderPrecisionFormat === void 0 && (v.getShaderPrecisionFormat = function() {
        return { rangeMin: 1, rangeMax: 1, precision: 1 };
      });
    } catch (L) {
      throw console.error("THREE.WebGLRenderer: " + L.message), L;
    }
    let O, q, Y, ie, xe, ce, ge, ue, Oe, E, M, k, pe, fe, ye, Le, Se, J, U, Me, De, Ae, Ce, Ge;
    function Ze() {
      O = new S1(v), q = new _1(v, O, e), O.init(q), Ae = new ow(v, O, q), Y = new sw(v, O, q), ie = new A1(v), xe = new WA(), ce = new rw(v, O, Y, xe, q, Ae, ie), ge = new x1(g), ue = new b1(g), Oe = new NS(v, q), Ce = new m1(v, O, Oe, q), E = new E1(v, Oe, ie, Ce), M = new P1(v, E, Oe, ie), U = new C1(v, q, ce), Le = new v1(xe), k = new VA(g, ge, ue, O, q, Ce, Le), pe = new fw(g, xe), fe = new XA(), ye = new JA(O, q), J = new p1(g, ge, ue, Y, M, h, l), Se = new iw(g, M, q), Ge = new hw(v, ie, q, Y), Me = new g1(v, O, ie, q), De = new T1(v, O, ie, q), ie.programs = k.programs, g.capabilities = q, g.extensions = O, g.properties = xe, g.renderLists = fe, g.shadowMap = Se, g.state = Y, g.info = ie;
    }
    Ze();
    const C = new uw(g, v);
    this.xr = C, this.getContext = function() {
      return v;
    }, this.getContextAttributes = function() {
      return v.getContextAttributes();
    }, this.forceContextLoss = function() {
      const L = O.get("WEBGL_lose_context");
      L && L.loseContext();
    }, this.forceContextRestore = function() {
      const L = O.get("WEBGL_lose_context");
      L && L.restoreContext();
    }, this.getPixelRatio = function() {
      return W;
    }, this.setPixelRatio = function(L) {
      L !== void 0 && (W = L, this.setSize(X, oe, !1));
    }, this.getSize = function(L) {
      return L.set(X, oe);
    }, this.setSize = function(L, Q, he = !0) {
      if (C.isPresenting) {
        console.warn("THREE.WebGLRenderer: Can't change size while VR device is presenting.");
        return;
      }
      X = L, oe = Q, t.width = Math.floor(L * W), t.height = Math.floor(Q * W), he === !0 && (t.style.width = L + "px", t.style.height = Q + "px"), this.setViewport(0, 0, L, Q);
    }, this.getDrawingBufferSize = function(L) {
      return L.set(X * W, oe * W).floor();
    }, this.setDrawingBufferSize = function(L, Q, he) {
      X = L, oe = Q, W = he, t.width = Math.floor(L * he), t.height = Math.floor(Q * he), this.setViewport(0, 0, L, Q);
    }, this.getCurrentViewport = function(L) {
      return L.copy(w);
    }, this.getViewport = function(L) {
      return L.copy(be);
    }, this.setViewport = function(L, Q, he, se) {
      L.isVector4 ? be.set(L.x, L.y, L.z, L.w) : be.set(L, Q, he, se), Y.viewport(w.copy(be).multiplyScalar(W).floor());
    }, this.getScissor = function(L) {
      return L.copy($);
    }, this.setScissor = function(L, Q, he, se) {
      L.isVector4 ? $.set(L.x, L.y, L.z, L.w) : $.set(L, Q, he, se), Y.scissor(j.copy($).multiplyScalar(W).floor());
    }, this.getScissorTest = function() {
      return N;
    }, this.setScissorTest = function(L) {
      Y.setScissorTest(N = L);
    }, this.setOpaqueSort = function(L) {
      Z = L;
    }, this.setTransparentSort = function(L) {
      me = L;
    }, this.getClearColor = function(L) {
      return L.copy(J.getClearColor());
    }, this.setClearColor = function() {
      J.setClearColor.apply(J, arguments);
    }, this.getClearAlpha = function() {
      return J.getClearAlpha();
    }, this.setClearAlpha = function() {
      J.setClearAlpha.apply(J, arguments);
    }, this.clear = function(L = !0, Q = !0, he = !0) {
      let se = 0;
      if (L) {
        let de = !1;
        if (A !== null) {
          const Fe = A.texture.format;
          de = Fe === Bd || Fe === kd || Fe === Fd;
        }
        if (de) {
          const Fe = A.texture.type, Ve = Fe === Ni || Fe === Li || Fe === _c || Fe === rs || Fe === Od || Fe === Nd, $e = J.getClearColor(), qe = J.getClearAlpha(), tt = $e.r, Xe = $e.g, Je = $e.b;
          Ve ? (m[0] = tt, m[1] = Xe, m[2] = Je, m[3] = qe, v.clearBufferuiv(v.COLOR, 0, m)) : (x[0] = tt, x[1] = Xe, x[2] = Je, x[3] = qe, v.clearBufferiv(v.COLOR, 0, x));
        } else
          se |= v.COLOR_BUFFER_BIT;
      }
      Q && (se |= v.DEPTH_BUFFER_BIT), he && (se |= v.STENCIL_BUFFER_BIT), v.clear(se);
    }, this.clearColor = function() {
      this.clear(!0, !1, !1);
    }, this.clearDepth = function() {
      this.clear(!1, !0, !1);
    }, this.clearStencil = function() {
      this.clear(!1, !1, !0);
    }, this.dispose = function() {
      t.removeEventListener("webglcontextlost", R, !1), t.removeEventListener("webglcontextrestored", B, !1), t.removeEventListener("webglcontextcreationerror", ve, !1), fe.dispose(), ye.dispose(), xe.dispose(), ge.dispose(), ue.dispose(), M.dispose(), Ce.dispose(), Ge.dispose(), k.dispose(), C.dispose(), C.removeEventListener("sessionstart", Ee), C.removeEventListener("sessionend", At), Ue && (Ue.dispose(), Ue = null), Ot.stop();
    };
    function R(L) {
      L.preventDefault(), console.log("THREE.WebGLRenderer: Context Lost."), T = !0;
    }
    function B() {
      console.log("THREE.WebGLRenderer: Context Restored."), T = !1;
      const L = ie.autoReset, Q = Se.enabled, he = Se.autoUpdate, se = Se.needsUpdate, de = Se.type;
      Ze(), ie.autoReset = L, Se.enabled = Q, Se.autoUpdate = he, Se.needsUpdate = se, Se.type = de;
    }
    function ve(L) {
      console.error("THREE.WebGLRenderer: A WebGL context could not be created. Reason: ", L.statusMessage);
    }
    function Te(L) {
      const Q = L.target;
      Q.removeEventListener("dispose", Te), je(Q);
    }
    function je(L) {
      it(L), xe.remove(L);
    }
    function it(L) {
      const Q = xe.get(L).programs;
      Q !== void 0 && (Q.forEach(function(he) {
        k.releaseProgram(he);
      }), L.isShaderMaterial && k.releaseShaderCache(L));
    }
    this.renderBufferDirect = function(L, Q, he, se, de, Fe) {
      Q === null && (Q = Re);
      const Ve = de.isMesh && de.matrixWorld.determinant() < 0, $e = Rp(L, Q, he, se, de);
      Y.setMaterial(se, Ve);
      let qe = he.index, tt = 1;
      if (se.wireframe === !0) {
        if (qe = E.getWireframeAttribute(he), qe === void 0) return;
        tt = 2;
      }
      const Xe = he.drawRange, Je = he.attributes.position;
      let yt = Xe.start * tt, St = (Xe.start + Xe.count) * tt;
      Fe !== null && (yt = Math.max(yt, Fe.start * tt), St = Math.min(St, (Fe.start + Fe.count) * tt)), qe !== null ? (yt = Math.max(yt, 0), St = Math.min(St, qe.count)) : Je != null && (yt = Math.max(yt, 0), St = Math.min(St, Je.count));
      const dn = St - yt;
      if (dn < 0 || dn === 1 / 0) return;
      Ce.setup(de, se, $e, he, qe);
      let $n, wt = Me;
      if (qe !== null && ($n = Oe.get(qe), wt = De, wt.setIndex($n)), de.isMesh)
        se.wireframe === !0 ? (Y.setLineWidth(se.wireframeLinewidth * Pe()), wt.setMode(v.LINES)) : wt.setMode(v.TRIANGLES);
      else if (de.isLine) {
        let nt = se.linewidth;
        nt === void 0 && (nt = 1), Y.setLineWidth(nt * Pe()), de.isLineSegments ? wt.setMode(v.LINES) : de.isLineLoop ? wt.setMode(v.LINE_LOOP) : wt.setMode(v.LINE_STRIP);
      } else de.isPoints ? wt.setMode(v.POINTS) : de.isSprite && wt.setMode(v.TRIANGLES);
      if (de.isInstancedMesh)
        wt.renderInstances(yt, dn, de.count);
      else if (he.isInstancedBufferGeometry) {
        const nt = he._maxInstanceCount !== void 0 ? he._maxInstanceCount : 1 / 0, go = Math.min(he.instanceCount, nt);
        wt.renderInstances(yt, dn, go);
      } else
        wt.render(yt, dn);
    }, this.compile = function(L, Q) {
      function he(se, de, Fe) {
        se.transparent === !0 && se.side === yn && se.forceSinglePass === !1 ? (se.side = rn, se.needsUpdate = !0, Xr(se, de, Fe), se.side = Vn, se.needsUpdate = !0, Xr(se, de, Fe), se.side = yn) : Xr(se, de, Fe);
      }
      d = ye.get(L), d.init(), y.push(d), L.traverseVisible(function(se) {
        se.isLight && se.layers.test(Q.layers) && (d.pushLight(se), se.castShadow && d.pushShadow(se));
      }), d.setupLights(g._useLegacyLights), L.traverse(function(se) {
        const de = se.material;
        if (de)
          if (Array.isArray(de))
            for (let Fe = 0; Fe < de.length; Fe++) {
              const Ve = de[Fe];
              he(Ve, L, se);
            }
          else
            he(de, L, se);
      }), y.pop(), d = null;
    };
    let ct = null;
    function Bt(L) {
      ct && ct(L);
    }
    function Ee() {
      Ot.stop();
    }
    function At() {
      Ot.start();
    }
    const Ot = new np();
    Ot.setAnimationLoop(Bt), typeof self < "u" && Ot.setContext(self), this.setAnimationLoop = function(L) {
      ct = L, C.setAnimationLoop(L), L === null ? Ot.stop() : Ot.start();
    }, C.addEventListener("sessionstart", Ee), C.addEventListener("sessionend", At), this.render = function(L, Q) {
      if (Q !== void 0 && Q.isCamera !== !0) {
        console.error("THREE.WebGLRenderer.render: camera is not an instance of THREE.Camera.");
        return;
      }
      if (T === !0) return;
      L.matrixWorldAutoUpdate === !0 && L.updateMatrixWorld(), Q.parent === null && Q.matrixWorldAutoUpdate === !0 && Q.updateMatrixWorld(), C.enabled === !0 && C.isPresenting === !0 && (C.cameraAutoUpdate === !0 && C.updateCamera(Q), Q = C.getCamera()), L.isScene === !0 && L.onBeforeRender(g, L, Q, A), d = ye.get(L, y.length), d.init(), y.push(d), z.multiplyMatrices(Q.projectionMatrix, Q.matrixWorldInverse), te.setFromProjectionMatrix(z), we = this.localClippingEnabled, _e = Le.init(this.clippingPlanes, we), _ = fe.get(L, p.length), _.init(), p.push(_), Tc(L, Q, 0, g.sortObjects), _.finish(), g.sortObjects === !0 && _.sort(Z, me), this.info.render.frame++, _e === !0 && Le.beginShadows();
      const he = d.state.shadowsArray;
      if (Se.render(he, L, Q), _e === !0 && Le.endShadows(), this.info.autoReset === !0 && this.info.reset(), J.render(_, L), d.setupLights(g._useLegacyLights), Q.isArrayCamera) {
        const se = Q.cameras;
        for (let de = 0, Fe = se.length; de < Fe; de++) {
          const Ve = se[de];
          Ac(_, L, Ve, Ve.viewport);
        }
      } else
        Ac(_, L, Q);
      A !== null && (ce.updateMultisampleRenderTarget(A), ce.updateRenderTargetMipmap(A)), L.isScene === !0 && L.onAfterRender(g, L, Q), Ce.resetDefaultState(), G = -1, S = null, y.pop(), y.length > 0 ? d = y[y.length - 1] : d = null, p.pop(), p.length > 0 ? _ = p[p.length - 1] : _ = null;
    };
    function Tc(L, Q, he, se) {
      if (L.visible === !1) return;
      if (L.layers.test(Q.layers)) {
        if (L.isGroup)
          he = L.renderOrder;
        else if (L.isLOD)
          L.autoUpdate === !0 && L.update(Q);
        else if (L.isLight)
          d.pushLight(L), L.castShadow && d.pushShadow(L);
        else if (L.isSprite) {
          if (!L.frustumCulled || te.intersectsSprite(L)) {
            se && le.setFromMatrixPosition(L.matrixWorld).applyMatrix4(z);
            const Ve = M.update(L), $e = L.material;
            $e.visible && _.push(L, Ve, $e, he, le.z, null);
          }
        } else if ((L.isMesh || L.isLine || L.isPoints) && (!L.frustumCulled || te.intersectsObject(L))) {
          const Ve = M.update(L), $e = L.material;
          if (se && (L.boundingSphere !== void 0 ? (L.boundingSphere === null && L.computeBoundingSphere(), le.copy(L.boundingSphere.center)) : (Ve.boundingSphere === null && Ve.computeBoundingSphere(), le.copy(Ve.boundingSphere.center)), le.applyMatrix4(L.matrixWorld).applyMatrix4(z)), Array.isArray($e)) {
            const qe = Ve.groups;
            for (let tt = 0, Xe = qe.length; tt < Xe; tt++) {
              const Je = qe[tt], yt = $e[Je.materialIndex];
              yt && yt.visible && _.push(L, Ve, yt, he, le.z, Je);
            }
          } else $e.visible && _.push(L, Ve, $e, he, le.z, null);
        }
      }
      const Fe = L.children;
      for (let Ve = 0, $e = Fe.length; Ve < $e; Ve++)
        Tc(Fe[Ve], Q, he, se);
    }
    function Ac(L, Q, he, se) {
      const de = L.opaque, Fe = L.transmissive, Ve = L.transparent;
      d.setupLightsView(he), _e === !0 && Le.setGlobalState(g.clippingPlanes, he), Fe.length > 0 && wp(de, Fe, Q, he), se && Y.viewport(w.copy(se)), de.length > 0 && jr(de, Q, he), Fe.length > 0 && jr(Fe, Q, he), Ve.length > 0 && jr(Ve, Q, he), Y.buffers.depth.setTest(!0), Y.buffers.depth.setMask(!0), Y.buffers.color.setMask(!0), Y.setPolygonOffset(!1);
    }
    function wp(L, Q, he, se) {
      const de = q.isWebGL2;
      Ue === null && (Ue = new _i(1, 1, {
        generateMipmaps: !0,
        type: O.has("EXT_color_buffer_half_float") ? Zs : Ni,
        minFilter: kr,
        samples: de ? 4 : 0
      })), g.getDrawingBufferSize(ae), de ? Ue.setSize(ae.x, ae.y) : Ue.setSize(Xl(ae.x), Xl(ae.y));
      const Fe = g.getRenderTarget();
      g.setRenderTarget(Ue), g.getClearColor(F), V = g.getClearAlpha(), V < 1 && g.setClearColor(16777215, 0.5), g.clear();
      const Ve = g.toneMapping;
      g.toneMapping = Oi, jr(L, he, se), ce.updateMultisampleRenderTarget(Ue), ce.updateRenderTargetMipmap(Ue);
      let $e = !1;
      for (let qe = 0, tt = Q.length; qe < tt; qe++) {
        const Xe = Q[qe], Je = Xe.object, yt = Xe.geometry, St = Xe.material, dn = Xe.group;
        if (St.side === yn && Je.layers.test(se.layers)) {
          const $n = St.side;
          St.side = rn, St.needsUpdate = !0, wc(Je, he, se, yt, St, dn), St.side = $n, St.needsUpdate = !0, $e = !0;
        }
      }
      $e === !0 && (ce.updateMultisampleRenderTarget(Ue), ce.updateRenderTargetMipmap(Ue)), g.setRenderTarget(Fe), g.setClearColor(F, V), g.toneMapping = Ve;
    }
    function jr(L, Q, he) {
      const se = Q.isScene === !0 ? Q.overrideMaterial : null;
      for (let de = 0, Fe = L.length; de < Fe; de++) {
        const Ve = L[de], $e = Ve.object, qe = Ve.geometry, tt = se === null ? Ve.material : se, Xe = Ve.group;
        $e.layers.test(he.layers) && wc($e, Q, he, qe, tt, Xe);
      }
    }
    function wc(L, Q, he, se, de, Fe) {
      L.onBeforeRender(g, Q, he, se, de, Fe), L.modelViewMatrix.multiplyMatrices(he.matrixWorldInverse, L.matrixWorld), L.normalMatrix.getNormalMatrix(L.modelViewMatrix), de.onBeforeRender(g, Q, he, se, L, Fe), de.transparent === !0 && de.side === yn && de.forceSinglePass === !1 ? (de.side = rn, de.needsUpdate = !0, g.renderBufferDirect(he, Q, se, de, L, Fe), de.side = Vn, de.needsUpdate = !0, g.renderBufferDirect(he, Q, se, de, L, Fe), de.side = yn) : g.renderBufferDirect(he, Q, se, de, L, Fe), L.onAfterRender(g, Q, he, se, de, Fe);
    }
    function Xr(L, Q, he) {
      Q.isScene !== !0 && (Q = Re);
      const se = xe.get(L), de = d.state.lights, Fe = d.state.shadowsArray, Ve = de.state.version, $e = k.getParameters(L, de.state, Fe, Q, he), qe = k.getProgramCacheKey($e);
      let tt = se.programs;
      se.environment = L.isMeshStandardMaterial ? Q.environment : null, se.fog = Q.fog, se.envMap = (L.isMeshStandardMaterial ? ue : ge).get(L.envMap || se.environment), tt === void 0 && (L.addEventListener("dispose", Te), tt = /* @__PURE__ */ new Map(), se.programs = tt);
      let Xe = tt.get(qe);
      if (Xe !== void 0) {
        if (se.currentProgram === Xe && se.lightsStateVersion === Ve)
          return Rc(L, $e), Xe;
      } else
        $e.uniforms = k.getUniforms(L), L.onBuild(he, $e, g), L.onBeforeCompile($e, g), Xe = k.acquireProgram($e, qe), tt.set(qe, Xe), se.uniforms = $e.uniforms;
      const Je = se.uniforms;
      (!L.isShaderMaterial && !L.isRawShaderMaterial || L.clipping === !0) && (Je.clippingPlanes = Le.uniform), Rc(L, $e), se.needsLights = Pp(L), se.lightsStateVersion = Ve, se.needsLights && (Je.ambientLightColor.value = de.state.ambient, Je.lightProbe.value = de.state.probe, Je.directionalLights.value = de.state.directional, Je.directionalLightShadows.value = de.state.directionalShadow, Je.spotLights.value = de.state.spot, Je.spotLightShadows.value = de.state.spotShadow, Je.rectAreaLights.value = de.state.rectArea, Je.ltc_1.value = de.state.rectAreaLTC1, Je.ltc_2.value = de.state.rectAreaLTC2, Je.pointLights.value = de.state.point, Je.pointLightShadows.value = de.state.pointShadow, Je.hemisphereLights.value = de.state.hemi, Je.directionalShadowMap.value = de.state.directionalShadowMap, Je.directionalShadowMatrix.value = de.state.directionalShadowMatrix, Je.spotShadowMap.value = de.state.spotShadowMap, Je.spotLightMatrix.value = de.state.spotLightMatrix, Je.spotLightMap.value = de.state.spotLightMap, Je.pointShadowMap.value = de.state.pointShadowMap, Je.pointShadowMatrix.value = de.state.pointShadowMatrix);
      const yt = Xe.getUniforms(), St = La.seqWithValue(yt.seq, Je);
      return se.currentProgram = Xe, se.uniformsList = St, Xe;
    }
    function Rc(L, Q) {
      const he = xe.get(L);
      he.outputColorSpace = Q.outputColorSpace, he.instancing = Q.instancing, he.instancingColor = Q.instancingColor, he.skinning = Q.skinning, he.morphTargets = Q.morphTargets, he.morphNormals = Q.morphNormals, he.morphColors = Q.morphColors, he.morphTargetsCount = Q.morphTargetsCount, he.numClippingPlanes = Q.numClippingPlanes, he.numIntersection = Q.numClipIntersection, he.vertexAlphas = Q.vertexAlphas, he.vertexTangents = Q.vertexTangents, he.toneMapping = Q.toneMapping;
    }
    function Rp(L, Q, he, se, de) {
      Q.isScene !== !0 && (Q = Re), ce.resetTextureUnits();
      const Fe = Q.fog, Ve = se.isMeshStandardMaterial ? Q.environment : null, $e = A === null ? g.outputColorSpace : A.isXRRenderTarget === !0 ? A.texture.colorSpace : Wn, qe = (se.isMeshStandardMaterial ? ue : ge).get(se.envMap || Ve), tt = se.vertexColors === !0 && !!he.attributes.color && he.attributes.color.itemSize === 4, Xe = !!he.attributes.tangent && (!!se.normalMap || se.anisotropy > 0), Je = !!he.morphAttributes.position, yt = !!he.morphAttributes.normal, St = !!he.morphAttributes.color;
      let dn = Oi;
      se.toneMapped && (A === null || A.isXRRenderTarget === !0) && (dn = g.toneMapping);
      const $n = he.morphAttributes.position || he.morphAttributes.normal || he.morphAttributes.color, wt = $n !== void 0 ? $n.length : 0, nt = xe.get(se), go = d.state.lights;
      if (_e === !0 && (we === !0 || L !== S)) {
        const an = L === S && se.id === G;
        Le.setState(se, L, an);
      }
      let Rt = !1;
      se.version === nt.__version ? (nt.needsLights && nt.lightsStateVersion !== go.state.version || nt.outputColorSpace !== $e || de.isInstancedMesh && nt.instancing === !1 || !de.isInstancedMesh && nt.instancing === !0 || de.isSkinnedMesh && nt.skinning === !1 || !de.isSkinnedMesh && nt.skinning === !0 || de.isInstancedMesh && nt.instancingColor === !0 && de.instanceColor === null || de.isInstancedMesh && nt.instancingColor === !1 && de.instanceColor !== null || nt.envMap !== qe || se.fog === !0 && nt.fog !== Fe || nt.numClippingPlanes !== void 0 && (nt.numClippingPlanes !== Le.numPlanes || nt.numIntersection !== Le.numIntersection) || nt.vertexAlphas !== tt || nt.vertexTangents !== Xe || nt.morphTargets !== Je || nt.morphNormals !== yt || nt.morphColors !== St || nt.toneMapping !== dn || q.isWebGL2 === !0 && nt.morphTargetsCount !== wt) && (Rt = !0) : (Rt = !0, nt.__version = se.version);
      let zi = nt.currentProgram;
      Rt === !0 && (zi = Xr(se, Q, de));
      let Cc = !1, rr = !1, _o = !1;
      const Yt = zi.getUniforms(), Hi = nt.uniforms;
      if (Y.useProgram(zi.program) && (Cc = !0, rr = !0, _o = !0), se.id !== G && (G = se.id, rr = !0), Cc || S !== L) {
        Yt.setValue(v, "projectionMatrix", L.projectionMatrix), Yt.setValue(v, "viewMatrix", L.matrixWorldInverse);
        const an = Yt.map.cameraPosition;
        an !== void 0 && an.setValue(v, le.setFromMatrixPosition(L.matrixWorld)), q.logarithmicDepthBuffer && Yt.setValue(
          v,
          "logDepthBufFC",
          2 / (Math.log(L.far + 1) / Math.LN2)
        ), (se.isMeshPhongMaterial || se.isMeshToonMaterial || se.isMeshLambertMaterial || se.isMeshBasicMaterial || se.isMeshStandardMaterial || se.isShaderMaterial) && Yt.setValue(v, "isOrthographic", L.isOrthographicCamera === !0), S !== L && (S = L, rr = !0, _o = !0);
      }
      if (de.isSkinnedMesh) {
        Yt.setOptional(v, de, "bindMatrix"), Yt.setOptional(v, de, "bindMatrixInverse");
        const an = de.skeleton;
        an && (q.floatVertexTextures ? (an.boneTexture === null && an.computeBoneTexture(), Yt.setValue(v, "boneTexture", an.boneTexture, ce), Yt.setValue(v, "boneTextureSize", an.boneTextureSize)) : console.warn("THREE.WebGLRenderer: SkinnedMesh can only be used with WebGL 2. With WebGL 1 OES_texture_float and vertex textures support is required."));
      }
      const vo = he.morphAttributes;
      if ((vo.position !== void 0 || vo.normal !== void 0 || vo.color !== void 0 && q.isWebGL2 === !0) && U.update(de, he, zi), (rr || nt.receiveShadow !== de.receiveShadow) && (nt.receiveShadow = de.receiveShadow, Yt.setValue(v, "receiveShadow", de.receiveShadow)), se.isMeshGouraudMaterial && se.envMap !== null && (Hi.envMap.value = qe, Hi.flipEnvMap.value = qe.isCubeTexture && qe.isRenderTargetTexture === !1 ? -1 : 1), rr && (Yt.setValue(v, "toneMappingExposure", g.toneMappingExposure), nt.needsLights && Cp(Hi, _o), Fe && se.fog === !0 && pe.refreshFogUniforms(Hi, Fe), pe.refreshMaterialUniforms(Hi, se, W, oe, Ue), La.upload(v, nt.uniformsList, Hi, ce)), se.isShaderMaterial && se.uniformsNeedUpdate === !0 && (La.upload(v, nt.uniformsList, Hi, ce), se.uniformsNeedUpdate = !1), se.isSpriteMaterial && Yt.setValue(v, "center", de.center), Yt.setValue(v, "modelViewMatrix", de.modelViewMatrix), Yt.setValue(v, "normalMatrix", de.normalMatrix), Yt.setValue(v, "modelMatrix", de.matrixWorld), se.isShaderMaterial || se.isRawShaderMaterial) {
        const an = se.uniformsGroups;
        for (let xo = 0, Lp = an.length; xo < Lp; xo++)
          if (q.isWebGL2) {
            const Pc = an[xo];
            Ge.update(Pc, zi), Ge.bind(Pc, zi);
          } else
            console.warn("THREE.WebGLRenderer: Uniform Buffer Objects can only be used with WebGL 2.");
      }
      return zi;
    }
    function Cp(L, Q) {
      L.ambientLightColor.needsUpdate = Q, L.lightProbe.needsUpdate = Q, L.directionalLights.needsUpdate = Q, L.directionalLightShadows.needsUpdate = Q, L.pointLights.needsUpdate = Q, L.pointLightShadows.needsUpdate = Q, L.spotLights.needsUpdate = Q, L.spotLightShadows.needsUpdate = Q, L.rectAreaLights.needsUpdate = Q, L.hemisphereLights.needsUpdate = Q;
    }
    function Pp(L) {
      return L.isMeshLambertMaterial || L.isMeshToonMaterial || L.isMeshPhongMaterial || L.isMeshStandardMaterial || L.isShadowMaterial || L.isShaderMaterial && L.lights === !0;
    }
    this.getActiveCubeFace = function() {
      return P;
    }, this.getActiveMipmapLevel = function() {
      return D;
    }, this.getRenderTarget = function() {
      return A;
    }, this.setRenderTargetTextures = function(L, Q, he) {
      xe.get(L.texture).__webglTexture = Q, xe.get(L.depthTexture).__webglTexture = he;
      const se = xe.get(L);
      se.__hasExternalTextures = !0, se.__hasExternalTextures && (se.__autoAllocateDepthBuffer = he === void 0, se.__autoAllocateDepthBuffer || O.has("WEBGL_multisampled_render_to_texture") === !0 && (console.warn("THREE.WebGLRenderer: Render-to-texture extension was disabled because an external texture was provided"), se.__useRenderToTexture = !1));
    }, this.setRenderTargetFramebuffer = function(L, Q) {
      const he = xe.get(L);
      he.__webglFramebuffer = Q, he.__useDefaultFramebuffer = Q === void 0;
    }, this.setRenderTarget = function(L, Q = 0, he = 0) {
      A = L, P = Q, D = he;
      let se = !0, de = null, Fe = !1, Ve = !1;
      if (L) {
        const qe = xe.get(L);
        qe.__useDefaultFramebuffer !== void 0 ? (Y.bindFramebuffer(v.FRAMEBUFFER, null), se = !1) : qe.__webglFramebuffer === void 0 ? ce.setupRenderTarget(L) : qe.__hasExternalTextures && ce.rebindTextures(L, xe.get(L.texture).__webglTexture, xe.get(L.depthTexture).__webglTexture);
        const tt = L.texture;
        (tt.isData3DTexture || tt.isDataArrayTexture || tt.isCompressedArrayTexture) && (Ve = !0);
        const Xe = xe.get(L).__webglFramebuffer;
        L.isWebGLCubeRenderTarget ? (Array.isArray(Xe[Q]) ? de = Xe[Q][he] : de = Xe[Q], Fe = !0) : q.isWebGL2 && L.samples > 0 && ce.useMultisampledRTT(L) === !1 ? de = xe.get(L).__webglMultisampledFramebuffer : Array.isArray(Xe) ? de = Xe[he] : de = Xe, w.copy(L.viewport), j.copy(L.scissor), K = L.scissorTest;
      } else
        w.copy(be).multiplyScalar(W).floor(), j.copy($).multiplyScalar(W).floor(), K = N;
      if (Y.bindFramebuffer(v.FRAMEBUFFER, de) && q.drawBuffers && se && Y.drawBuffers(L, de), Y.viewport(w), Y.scissor(j), Y.setScissorTest(K), Fe) {
        const qe = xe.get(L.texture);
        v.framebufferTexture2D(v.FRAMEBUFFER, v.COLOR_ATTACHMENT0, v.TEXTURE_CUBE_MAP_POSITIVE_X + Q, qe.__webglTexture, he);
      } else if (Ve) {
        const qe = xe.get(L.texture), tt = Q || 0;
        v.framebufferTextureLayer(v.FRAMEBUFFER, v.COLOR_ATTACHMENT0, qe.__webglTexture, he || 0, tt);
      }
      G = -1;
    }, this.readRenderTargetPixels = function(L, Q, he, se, de, Fe, Ve) {
      if (!(L && L.isWebGLRenderTarget)) {
        console.error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.");
        return;
      }
      let $e = xe.get(L).__webglFramebuffer;
      if (L.isWebGLCubeRenderTarget && Ve !== void 0 && ($e = $e[Ve]), $e) {
        Y.bindFramebuffer(v.FRAMEBUFFER, $e);
        try {
          const qe = L.texture, tt = qe.format, Xe = qe.type;
          if (tt !== Rn && Ae.convert(tt) !== v.getParameter(v.IMPLEMENTATION_COLOR_READ_FORMAT)) {
            console.error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not in RGBA or implementation defined format.");
            return;
          }
          const Je = Xe === Zs && (O.has("EXT_color_buffer_half_float") || q.isWebGL2 && O.has("EXT_color_buffer_float"));
          if (Xe !== Ni && Ae.convert(Xe) !== v.getParameter(v.IMPLEMENTATION_COLOR_READ_TYPE) && // Edge and Chrome Mac < 52 (#9513)
          !(Xe === li && (q.isWebGL2 || O.has("OES_texture_float") || O.has("WEBGL_color_buffer_float"))) && // Chrome Mac >= 52 and Firefox
          !Je) {
            console.error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not in UnsignedByteType or implementation defined type.");
            return;
          }
          Q >= 0 && Q <= L.width - se && he >= 0 && he <= L.height - de && v.readPixels(Q, he, se, de, Ae.convert(tt), Ae.convert(Xe), Fe);
        } finally {
          const qe = A !== null ? xe.get(A).__webglFramebuffer : null;
          Y.bindFramebuffer(v.FRAMEBUFFER, qe);
        }
      }
    }, this.copyFramebufferToTexture = function(L, Q, he = 0) {
      const se = Math.pow(2, -he), de = Math.floor(Q.image.width * se), Fe = Math.floor(Q.image.height * se);
      ce.setTexture2D(Q, 0), v.copyTexSubImage2D(v.TEXTURE_2D, he, 0, 0, L.x, L.y, de, Fe), Y.unbindTexture();
    }, this.copyTextureToTexture = function(L, Q, he, se = 0) {
      const de = Q.image.width, Fe = Q.image.height, Ve = Ae.convert(he.format), $e = Ae.convert(he.type);
      ce.setTexture2D(he, 0), v.pixelStorei(v.UNPACK_FLIP_Y_WEBGL, he.flipY), v.pixelStorei(v.UNPACK_PREMULTIPLY_ALPHA_WEBGL, he.premultiplyAlpha), v.pixelStorei(v.UNPACK_ALIGNMENT, he.unpackAlignment), Q.isDataTexture ? v.texSubImage2D(v.TEXTURE_2D, se, L.x, L.y, de, Fe, Ve, $e, Q.image.data) : Q.isCompressedTexture ? v.compressedTexSubImage2D(v.TEXTURE_2D, se, L.x, L.y, Q.mipmaps[0].width, Q.mipmaps[0].height, Ve, Q.mipmaps[0].data) : v.texSubImage2D(v.TEXTURE_2D, se, L.x, L.y, Ve, $e, Q.image), se === 0 && he.generateMipmaps && v.generateMipmap(v.TEXTURE_2D), Y.unbindTexture();
    }, this.copyTextureToTexture3D = function(L, Q, he, se, de = 0) {
      if (g.isWebGL1Renderer) {
        console.warn("THREE.WebGLRenderer.copyTextureToTexture3D: can only be used with WebGL2.");
        return;
      }
      const Fe = L.max.x - L.min.x + 1, Ve = L.max.y - L.min.y + 1, $e = L.max.z - L.min.z + 1, qe = Ae.convert(se.format), tt = Ae.convert(se.type);
      let Xe;
      if (se.isData3DTexture)
        ce.setTexture3D(se, 0), Xe = v.TEXTURE_3D;
      else if (se.isDataArrayTexture)
        ce.setTexture2DArray(se, 0), Xe = v.TEXTURE_2D_ARRAY;
      else {
        console.warn("THREE.WebGLRenderer.copyTextureToTexture3D: only supports THREE.DataTexture3D and THREE.DataTexture2DArray.");
        return;
      }
      v.pixelStorei(v.UNPACK_FLIP_Y_WEBGL, se.flipY), v.pixelStorei(v.UNPACK_PREMULTIPLY_ALPHA_WEBGL, se.premultiplyAlpha), v.pixelStorei(v.UNPACK_ALIGNMENT, se.unpackAlignment);
      const Je = v.getParameter(v.UNPACK_ROW_LENGTH), yt = v.getParameter(v.UNPACK_IMAGE_HEIGHT), St = v.getParameter(v.UNPACK_SKIP_PIXELS), dn = v.getParameter(v.UNPACK_SKIP_ROWS), $n = v.getParameter(v.UNPACK_SKIP_IMAGES), wt = he.isCompressedTexture ? he.mipmaps[0] : he.image;
      v.pixelStorei(v.UNPACK_ROW_LENGTH, wt.width), v.pixelStorei(v.UNPACK_IMAGE_HEIGHT, wt.height), v.pixelStorei(v.UNPACK_SKIP_PIXELS, L.min.x), v.pixelStorei(v.UNPACK_SKIP_ROWS, L.min.y), v.pixelStorei(v.UNPACK_SKIP_IMAGES, L.min.z), he.isDataTexture || he.isData3DTexture ? v.texSubImage3D(Xe, de, Q.x, Q.y, Q.z, Fe, Ve, $e, qe, tt, wt.data) : he.isCompressedArrayTexture ? (console.warn("THREE.WebGLRenderer.copyTextureToTexture3D: untested support for compressed srcTexture."), v.compressedTexSubImage3D(Xe, de, Q.x, Q.y, Q.z, Fe, Ve, $e, qe, wt.data)) : v.texSubImage3D(Xe, de, Q.x, Q.y, Q.z, Fe, Ve, $e, qe, tt, wt), v.pixelStorei(v.UNPACK_ROW_LENGTH, Je), v.pixelStorei(v.UNPACK_IMAGE_HEIGHT, yt), v.pixelStorei(v.UNPACK_SKIP_PIXELS, St), v.pixelStorei(v.UNPACK_SKIP_ROWS, dn), v.pixelStorei(v.UNPACK_SKIP_IMAGES, $n), de === 0 && se.generateMipmaps && v.generateMipmap(Xe), Y.unbindTexture();
    }, this.initTexture = function(L) {
      L.isCubeTexture ? ce.setTextureCube(L, 0) : L.isData3DTexture ? ce.setTexture3D(L, 0) : L.isDataArrayTexture || L.isCompressedArrayTexture ? ce.setTexture2DArray(L, 0) : ce.setTexture2D(L, 0), Y.unbindTexture();
    }, this.resetState = function() {
      P = 0, D = 0, A = null, Y.reset(), Ce.reset();
    }, typeof __THREE_DEVTOOLS__ < "u" && __THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe", { detail: this }));
  }
  get coordinateSystem() {
    return ci;
  }
  get physicallyCorrectLights() {
    return console.warn("THREE.WebGLRenderer: The property .physicallyCorrectLights has been removed. Set renderer.useLegacyLights instead."), !this.useLegacyLights;
  }
  set physicallyCorrectLights(e) {
    console.warn("THREE.WebGLRenderer: The property .physicallyCorrectLights has been removed. Set renderer.useLegacyLights instead."), this.useLegacyLights = !e;
  }
  get outputEncoding() {
    return console.warn("THREE.WebGLRenderer: Property .outputEncoding has been removed. Use .outputColorSpace instead."), this.outputColorSpace === _t ? os : zd;
  }
  set outputEncoding(e) {
    console.warn("THREE.WebGLRenderer: Property .outputEncoding has been removed. Use .outputColorSpace instead."), this.outputColorSpace = e === os ? _t : Wn;
  }
  get useLegacyLights() {
    return console.warn("THREE.WebGLRenderer: The property .useLegacyLights has been deprecated. Migrate your lighting according to the following guide: https://discourse.threejs.org/t/updates-to-lighting-in-three-js-r155/53733."), this._useLegacyLights;
  }
  set useLegacyLights(e) {
    console.warn("THREE.WebGLRenderer: The property .useLegacyLights has been deprecated. Migrate your lighting according to the following guide: https://discourse.threejs.org/t/updates-to-lighting-in-three-js-r155/53733."), this._useLegacyLights = e;
  }
}
class dw extends cp {
}
dw.prototype.isWebGL1Renderer = !0;
class pw extends qt {
  constructor() {
    super(), this.isScene = !0, this.type = "Scene", this.background = null, this.environment = null, this.fog = null, this.backgroundBlurriness = 0, this.backgroundIntensity = 1, this.overrideMaterial = null, typeof __THREE_DEVTOOLS__ < "u" && __THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe", { detail: this }));
  }
  copy(e, t) {
    return super.copy(e, t), e.background !== null && (this.background = e.background.clone()), e.environment !== null && (this.environment = e.environment.clone()), e.fog !== null && (this.fog = e.fog.clone()), this.backgroundBlurriness = e.backgroundBlurriness, this.backgroundIntensity = e.backgroundIntensity, e.overrideMaterial !== null && (this.overrideMaterial = e.overrideMaterial.clone()), this.matrixAutoUpdate = e.matrixAutoUpdate, this;
  }
  toJSON(e) {
    const t = super.toJSON(e);
    return this.fog !== null && (t.object.fog = this.fog.toJSON()), this.backgroundBlurriness > 0 && (t.object.backgroundBlurriness = this.backgroundBlurriness), this.backgroundIntensity !== 1 && (t.object.backgroundIntensity = this.backgroundIntensity), t;
  }
}
class mw {
  constructor(e, t) {
    this.isInterleavedBuffer = !0, this.array = e, this.stride = t, this.count = e !== void 0 ? e.length / t : 0, this.usage = Vl, this.updateRange = { offset: 0, count: -1 }, this.version = 0, this.uuid = Fi();
  }
  onUploadCallback() {
  }
  set needsUpdate(e) {
    e === !0 && this.version++;
  }
  setUsage(e) {
    return this.usage = e, this;
  }
  copy(e) {
    return this.array = new e.array.constructor(e.array), this.count = e.count, this.stride = e.stride, this.usage = e.usage, this;
  }
  copyAt(e, t, i) {
    e *= this.stride, i *= t.stride;
    for (let s = 0, r = this.stride; s < r; s++)
      this.array[e + s] = t.array[i + s];
    return this;
  }
  set(e, t = 0) {
    return this.array.set(e, t), this;
  }
  clone(e) {
    e.arrayBuffers === void 0 && (e.arrayBuffers = {}), this.array.buffer._uuid === void 0 && (this.array.buffer._uuid = Fi()), e.arrayBuffers[this.array.buffer._uuid] === void 0 && (e.arrayBuffers[this.array.buffer._uuid] = this.array.slice(0).buffer);
    const t = new this.array.constructor(e.arrayBuffers[this.array.buffer._uuid]), i = new this.constructor(t, this.stride);
    return i.setUsage(this.usage), i;
  }
  onUpload(e) {
    return this.onUploadCallback = e, this;
  }
  toJSON(e) {
    return e.arrayBuffers === void 0 && (e.arrayBuffers = {}), this.array.buffer._uuid === void 0 && (this.array.buffer._uuid = Fi()), e.arrayBuffers[this.array.buffer._uuid] === void 0 && (e.arrayBuffers[this.array.buffer._uuid] = Array.from(new Uint32Array(this.array.buffer))), {
      uuid: this.uuid,
      buffer: this.array.buffer._uuid,
      type: this.array.constructor.name,
      stride: this.stride
    };
  }
}
const Kt = /* @__PURE__ */ new H();
class qa {
  constructor(e, t, i, s = !1) {
    this.isInterleavedBufferAttribute = !0, this.name = "", this.data = e, this.itemSize = t, this.offset = i, this.normalized = s;
  }
  get count() {
    return this.data.count;
  }
  get array() {
    return this.data.array;
  }
  set needsUpdate(e) {
    this.data.needsUpdate = e;
  }
  applyMatrix4(e) {
    for (let t = 0, i = this.data.count; t < i; t++)
      Kt.fromBufferAttribute(this, t), Kt.applyMatrix4(e), this.setXYZ(t, Kt.x, Kt.y, Kt.z);
    return this;
  }
  applyNormalMatrix(e) {
    for (let t = 0, i = this.count; t < i; t++)
      Kt.fromBufferAttribute(this, t), Kt.applyNormalMatrix(e), this.setXYZ(t, Kt.x, Kt.y, Kt.z);
    return this;
  }
  transformDirection(e) {
    for (let t = 0, i = this.count; t < i; t++)
      Kt.fromBufferAttribute(this, t), Kt.transformDirection(e), this.setXYZ(t, Kt.x, Kt.y, Kt.z);
    return this;
  }
  setX(e, t) {
    return this.normalized && (t = ht(t, this.array)), this.data.array[e * this.data.stride + this.offset] = t, this;
  }
  setY(e, t) {
    return this.normalized && (t = ht(t, this.array)), this.data.array[e * this.data.stride + this.offset + 1] = t, this;
  }
  setZ(e, t) {
    return this.normalized && (t = ht(t, this.array)), this.data.array[e * this.data.stride + this.offset + 2] = t, this;
  }
  setW(e, t) {
    return this.normalized && (t = ht(t, this.array)), this.data.array[e * this.data.stride + this.offset + 3] = t, this;
  }
  getX(e) {
    let t = this.data.array[e * this.data.stride + this.offset];
    return this.normalized && (t = oi(t, this.array)), t;
  }
  getY(e) {
    let t = this.data.array[e * this.data.stride + this.offset + 1];
    return this.normalized && (t = oi(t, this.array)), t;
  }
  getZ(e) {
    let t = this.data.array[e * this.data.stride + this.offset + 2];
    return this.normalized && (t = oi(t, this.array)), t;
  }
  getW(e) {
    let t = this.data.array[e * this.data.stride + this.offset + 3];
    return this.normalized && (t = oi(t, this.array)), t;
  }
  setXY(e, t, i) {
    return e = e * this.data.stride + this.offset, this.normalized && (t = ht(t, this.array), i = ht(i, this.array)), this.data.array[e + 0] = t, this.data.array[e + 1] = i, this;
  }
  setXYZ(e, t, i, s) {
    return e = e * this.data.stride + this.offset, this.normalized && (t = ht(t, this.array), i = ht(i, this.array), s = ht(s, this.array)), this.data.array[e + 0] = t, this.data.array[e + 1] = i, this.data.array[e + 2] = s, this;
  }
  setXYZW(e, t, i, s, r) {
    return e = e * this.data.stride + this.offset, this.normalized && (t = ht(t, this.array), i = ht(i, this.array), s = ht(s, this.array), r = ht(r, this.array)), this.data.array[e + 0] = t, this.data.array[e + 1] = i, this.data.array[e + 2] = s, this.data.array[e + 3] = r, this;
  }
  clone(e) {
    if (e === void 0) {
      console.log("THREE.InterleavedBufferAttribute.clone(): Cloning an interleaved buffer attribute will de-interleave buffer data.");
      const t = [];
      for (let i = 0; i < this.count; i++) {
        const s = i * this.data.stride + this.offset;
        for (let r = 0; r < this.itemSize; r++)
          t.push(this.data.array[s + r]);
      }
      return new Ln(new this.array.constructor(t), this.itemSize, this.normalized);
    } else
      return e.interleavedBuffers === void 0 && (e.interleavedBuffers = {}), e.interleavedBuffers[this.data.uuid] === void 0 && (e.interleavedBuffers[this.data.uuid] = this.data.clone(e)), new qa(e.interleavedBuffers[this.data.uuid], this.itemSize, this.offset, this.normalized);
  }
  toJSON(e) {
    if (e === void 0) {
      console.log("THREE.InterleavedBufferAttribute.toJSON(): Serializing an interleaved buffer attribute will de-interleave buffer data.");
      const t = [];
      for (let i = 0; i < this.count; i++) {
        const s = i * this.data.stride + this.offset;
        for (let r = 0; r < this.itemSize; r++)
          t.push(this.data.array[s + r]);
      }
      return {
        itemSize: this.itemSize,
        type: this.array.constructor.name,
        array: t,
        normalized: this.normalized
      };
    } else
      return e.interleavedBuffers === void 0 && (e.interleavedBuffers = {}), e.interleavedBuffers[this.data.uuid] === void 0 && (e.interleavedBuffers[this.data.uuid] = this.data.toJSON(e)), {
        isInterleavedBufferAttribute: !0,
        itemSize: this.itemSize,
        data: this.data.uuid,
        offset: this.offset,
        normalized: this.normalized
      };
  }
}
class up extends ir {
  constructor(e) {
    super(), this.isSpriteMaterial = !0, this.type = "SpriteMaterial", this.color = new rt(16777215), this.map = null, this.alphaMap = null, this.rotation = 0, this.sizeAttenuation = !0, this.transparent = !0, this.fog = !0, this.setValues(e);
  }
  copy(e) {
    return super.copy(e), this.color.copy(e.color), this.map = e.map, this.alphaMap = e.alphaMap, this.rotation = e.rotation, this.sizeAttenuation = e.sizeAttenuation, this.fog = e.fog, this;
  }
}
let Ps;
const mr = /* @__PURE__ */ new H(), Ls = /* @__PURE__ */ new H(), Ds = /* @__PURE__ */ new H(), Is = /* @__PURE__ */ new He(), gr = /* @__PURE__ */ new He(), fp = /* @__PURE__ */ new Tt(), xa = /* @__PURE__ */ new H(), _r = /* @__PURE__ */ new H(), ya = /* @__PURE__ */ new H(), zf = /* @__PURE__ */ new He(), gl = /* @__PURE__ */ new He(), Hf = /* @__PURE__ */ new He();
class gw extends qt {
  constructor(e) {
    if (super(), this.isSprite = !0, this.type = "Sprite", Ps === void 0) {
      Ps = new Mi();
      const t = new Float32Array([
        -0.5,
        -0.5,
        0,
        0,
        0,
        0.5,
        -0.5,
        0,
        1,
        0,
        0.5,
        0.5,
        0,
        1,
        1,
        -0.5,
        0.5,
        0,
        0,
        1
      ]), i = new mw(t, 5);
      Ps.setIndex([0, 1, 2, 0, 2, 3]), Ps.setAttribute("position", new qa(i, 3, 0, !1)), Ps.setAttribute("uv", new qa(i, 2, 3, !1));
    }
    this.geometry = Ps, this.material = e !== void 0 ? e : new up(), this.center = new He(0.5, 0.5);
  }
  raycast(e, t) {
    e.camera === null && console.error('THREE.Sprite: "Raycaster.camera" needs to be set in order to raycast against sprites.'), Ls.setFromMatrixScale(this.matrixWorld), fp.copy(e.camera.matrixWorld), this.modelViewMatrix.multiplyMatrices(e.camera.matrixWorldInverse, this.matrixWorld), Ds.setFromMatrixPosition(this.modelViewMatrix), e.camera.isPerspectiveCamera && this.material.sizeAttenuation === !1 && Ls.multiplyScalar(-Ds.z);
    const i = this.material.rotation;
    let s, r;
    i !== 0 && (r = Math.cos(i), s = Math.sin(i));
    const o = this.center;
    Ma(xa.set(-0.5, -0.5, 0), Ds, o, Ls, s, r), Ma(_r.set(0.5, -0.5, 0), Ds, o, Ls, s, r), Ma(ya.set(0.5, 0.5, 0), Ds, o, Ls, s, r), zf.set(0, 0), gl.set(1, 0), Hf.set(1, 1);
    let a = e.ray.intersectTriangle(xa, _r, ya, !1, mr);
    if (a === null && (Ma(_r.set(-0.5, 0.5, 0), Ds, o, Ls, s, r), gl.set(0, 1), a = e.ray.intersectTriangle(xa, ya, _r, !1, mr), a === null))
      return;
    const l = e.ray.origin.distanceTo(mr);
    l < e.near || l > e.far || t.push({
      distance: l,
      point: mr.clone(),
      uv: xn.getInterpolation(mr, xa, _r, ya, zf, gl, Hf, new He()),
      face: null,
      object: this
    });
  }
  copy(e, t) {
    return super.copy(e, t), e.center !== void 0 && this.center.copy(e.center), this.material = e.material, this;
  }
}
function Ma(n, e, t, i, s, r) {
  Is.subVectors(n, t).addScalar(0.5).multiply(i), s !== void 0 ? (gr.x = r * Is.x - s * Is.y, gr.y = s * Is.x + r * Is.y) : gr.copy(Is), n.copy(e), n.x += gr.x, n.y += gr.y, n.applyMatrix4(fp);
}
class Da extends $t {
  constructor(e, t, i, s, r, o, a, l, c) {
    super(e, t, i, s, r, o, a, l, c), this.isCanvasTexture = !0, this.needsUpdate = !0;
  }
}
class Br extends ir {
  constructor(e) {
    super(), this.isMeshStandardMaterial = !0, this.defines = { STANDARD: "" }, this.type = "MeshStandardMaterial", this.color = new rt(16777215), this.roughness = 1, this.metalness = 0, this.map = null, this.lightMap = null, this.lightMapIntensity = 1, this.aoMap = null, this.aoMapIntensity = 1, this.emissive = new rt(0), this.emissiveIntensity = 1, this.emissiveMap = null, this.bumpMap = null, this.bumpScale = 1, this.normalMap = null, this.normalMapType = Hd, this.normalScale = new He(1, 1), this.displacementMap = null, this.displacementScale = 1, this.displacementBias = 0, this.roughnessMap = null, this.metalnessMap = null, this.alphaMap = null, this.envMap = null, this.envMapIntensity = 1, this.wireframe = !1, this.wireframeLinewidth = 1, this.wireframeLinecap = "round", this.wireframeLinejoin = "round", this.flatShading = !1, this.fog = !0, this.setValues(e);
  }
  copy(e) {
    return super.copy(e), this.defines = { STANDARD: "" }, this.color.copy(e.color), this.roughness = e.roughness, this.metalness = e.metalness, this.map = e.map, this.lightMap = e.lightMap, this.lightMapIntensity = e.lightMapIntensity, this.aoMap = e.aoMap, this.aoMapIntensity = e.aoMapIntensity, this.emissive.copy(e.emissive), this.emissiveMap = e.emissiveMap, this.emissiveIntensity = e.emissiveIntensity, this.bumpMap = e.bumpMap, this.bumpScale = e.bumpScale, this.normalMap = e.normalMap, this.normalMapType = e.normalMapType, this.normalScale.copy(e.normalScale), this.displacementMap = e.displacementMap, this.displacementScale = e.displacementScale, this.displacementBias = e.displacementBias, this.roughnessMap = e.roughnessMap, this.metalnessMap = e.metalnessMap, this.alphaMap = e.alphaMap, this.envMap = e.envMap, this.envMapIntensity = e.envMapIntensity, this.wireframe = e.wireframe, this.wireframeLinewidth = e.wireframeLinewidth, this.wireframeLinecap = e.wireframeLinecap, this.wireframeLinejoin = e.wireframeLinejoin, this.flatShading = e.flatShading, this.fog = e.fog, this;
  }
}
class hp extends qt {
  constructor(e, t = 1) {
    super(), this.isLight = !0, this.type = "Light", this.color = new rt(e), this.intensity = t;
  }
  dispose() {
  }
  copy(e, t) {
    return super.copy(e, t), this.color.copy(e.color), this.intensity = e.intensity, this;
  }
  toJSON(e) {
    const t = super.toJSON(e);
    return t.object.color = this.color.getHex(), t.object.intensity = this.intensity, this.groundColor !== void 0 && (t.object.groundColor = this.groundColor.getHex()), this.distance !== void 0 && (t.object.distance = this.distance), this.angle !== void 0 && (t.object.angle = this.angle), this.decay !== void 0 && (t.object.decay = this.decay), this.penumbra !== void 0 && (t.object.penumbra = this.penumbra), this.shadow !== void 0 && (t.object.shadow = this.shadow.toJSON()), t;
  }
}
const _l = /* @__PURE__ */ new Tt(), Gf = /* @__PURE__ */ new H(), Vf = /* @__PURE__ */ new H();
class _w {
  constructor(e) {
    this.camera = e, this.bias = 0, this.normalBias = 0, this.radius = 1, this.blurSamples = 8, this.mapSize = new He(512, 512), this.map = null, this.mapPass = null, this.matrix = new Tt(), this.autoUpdate = !0, this.needsUpdate = !1, this._frustum = new xc(), this._frameExtents = new He(1, 1), this._viewportCount = 1, this._viewports = [
      new vt(0, 0, 1, 1)
    ];
  }
  getViewportCount() {
    return this._viewportCount;
  }
  getFrustum() {
    return this._frustum;
  }
  updateMatrices(e) {
    const t = this.camera, i = this.matrix;
    Gf.setFromMatrixPosition(e.matrixWorld), t.position.copy(Gf), Vf.setFromMatrixPosition(e.target.matrixWorld), t.lookAt(Vf), t.updateMatrixWorld(), _l.multiplyMatrices(t.projectionMatrix, t.matrixWorldInverse), this._frustum.setFromProjectionMatrix(_l), i.set(
      0.5,
      0,
      0,
      0.5,
      0,
      0.5,
      0,
      0.5,
      0,
      0,
      0.5,
      0.5,
      0,
      0,
      0,
      1
    ), i.multiply(_l);
  }
  getViewport(e) {
    return this._viewports[e];
  }
  getFrameExtents() {
    return this._frameExtents;
  }
  dispose() {
    this.map && this.map.dispose(), this.mapPass && this.mapPass.dispose();
  }
  copy(e) {
    return this.camera = e.camera.clone(), this.bias = e.bias, this.radius = e.radius, this.mapSize.copy(e.mapSize), this;
  }
  clone() {
    return new this.constructor().copy(this);
  }
  toJSON() {
    const e = {};
    return this.bias !== 0 && (e.bias = this.bias), this.normalBias !== 0 && (e.normalBias = this.normalBias), this.radius !== 1 && (e.radius = this.radius), (this.mapSize.x !== 512 || this.mapSize.y !== 512) && (e.mapSize = this.mapSize.toArray()), e.camera = this.camera.toJSON(!1).object, delete e.camera.matrix, e;
  }
}
const Wf = /* @__PURE__ */ new Tt(), vr = /* @__PURE__ */ new H(), vl = /* @__PURE__ */ new H();
class vw extends _w {
  constructor() {
    super(new un(90, 1, 0.5, 500)), this.isPointLightShadow = !0, this._frameExtents = new He(4, 2), this._viewportCount = 6, this._viewports = [
      // These viewports map a cube-map onto a 2D texture with the
      // following orientation:
      //
      //  xzXZ
      //   y Y
      //
      // X - Positive x direction
      // x - Negative x direction
      // Y - Positive y direction
      // y - Negative y direction
      // Z - Positive z direction
      // z - Negative z direction
      // positive X
      new vt(2, 1, 1, 1),
      // negative X
      new vt(0, 1, 1, 1),
      // positive Z
      new vt(3, 1, 1, 1),
      // negative Z
      new vt(1, 1, 1, 1),
      // positive Y
      new vt(3, 0, 1, 1),
      // negative Y
      new vt(1, 0, 1, 1)
    ], this._cubeDirections = [
      new H(1, 0, 0),
      new H(-1, 0, 0),
      new H(0, 0, 1),
      new H(0, 0, -1),
      new H(0, 1, 0),
      new H(0, -1, 0)
    ], this._cubeUps = [
      new H(0, 1, 0),
      new H(0, 1, 0),
      new H(0, 1, 0),
      new H(0, 1, 0),
      new H(0, 0, 1),
      new H(0, 0, -1)
    ];
  }
  updateMatrices(e, t = 0) {
    const i = this.camera, s = this.matrix, r = e.distance || i.far;
    r !== i.far && (i.far = r, i.updateProjectionMatrix()), vr.setFromMatrixPosition(e.matrixWorld), i.position.copy(vr), vl.copy(i.position), vl.add(this._cubeDirections[t]), i.up.copy(this._cubeUps[t]), i.lookAt(vl), i.updateMatrixWorld(), s.makeTranslation(-vr.x, -vr.y, -vr.z), Wf.multiplyMatrices(i.projectionMatrix, i.matrixWorldInverse), this._frustum.setFromProjectionMatrix(Wf);
  }
}
class xw extends hp {
  constructor(e, t, i = 0, s = 2) {
    super(e, t), this.isPointLight = !0, this.type = "PointLight", this.distance = i, this.decay = s, this.shadow = new vw();
  }
  get power() {
    return this.intensity * 4 * Math.PI;
  }
  set power(e) {
    this.intensity = e / (4 * Math.PI);
  }
  dispose() {
    this.shadow.dispose();
  }
  copy(e, t) {
    return super.copy(e, t), this.distance = e.distance, this.decay = e.decay, this.shadow = e.shadow.clone(), this;
  }
}
class yw extends hp {
  constructor(e, t) {
    super(e, t), this.isAmbientLight = !0, this.type = "AmbientLight";
  }
}
class dp {
  constructor(e = !0) {
    this.autoStart = e, this.startTime = 0, this.oldTime = 0, this.elapsedTime = 0, this.running = !1;
  }
  start() {
    this.startTime = jf(), this.oldTime = this.startTime, this.elapsedTime = 0, this.running = !0;
  }
  stop() {
    this.getElapsedTime(), this.running = !1, this.autoStart = !1;
  }
  getElapsedTime() {
    return this.getDelta(), this.elapsedTime;
  }
  getDelta() {
    let e = 0;
    if (this.autoStart && !this.running)
      return this.start(), 0;
    if (this.running) {
      const t = jf();
      e = (t - this.oldTime) / 1e3, this.oldTime = t, this.elapsedTime += e;
    }
    return e;
  }
}
function jf() {
  return (typeof performance > "u" ? Date : performance).now();
}
class Xf {
  constructor(e = 1, t = 0, i = 0) {
    return this.radius = e, this.phi = t, this.theta = i, this;
  }
  set(e, t, i) {
    return this.radius = e, this.phi = t, this.theta = i, this;
  }
  copy(e) {
    return this.radius = e.radius, this.phi = e.phi, this.theta = e.theta, this;
  }
  // restrict phi to be between EPS and PI-EPS
  makeSafe() {
    return this.phi = Math.max(1e-6, Math.min(Math.PI - 1e-6, this.phi)), this;
  }
  setFromVector3(e) {
    return this.setFromCartesianCoords(e.x, e.y, e.z);
  }
  setFromCartesianCoords(e, t, i) {
    return this.radius = Math.sqrt(e * e + t * t + i * i), this.radius === 0 ? (this.theta = 0, this.phi = 0) : (this.theta = Math.atan2(e, i), this.phi = Math.acos(tn(t / this.radius, -1, 1))), this;
  }
  clone() {
    return new this.constructor().copy(this);
  }
}
typeof __THREE_DEVTOOLS__ < "u" && __THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("register", { detail: {
  revision: gc
} }));
typeof window < "u" && (window.__THREE__ ? console.warn("WARNING: Multiple instances of Three.js being imported.") : window.__THREE__ = gc);
function bc(n, e, t, i, s, r, o, a) {
  const l = (A, G, S, w) => [
    new He(A / o, 1 - w / a),
    new He(S / o, 1 - w / a),
    new He(S / o, 1 - G / a),
    new He(A / o, 1 - G / a)
  ], c = l(e + r, t, e + i + r, t + r), u = l(e + i + r, t, e + i * 2 + r, t + r), f = l(e, t + r, e + r, t + r + s), h = l(e + r, t + r, e + i + r, t + r + s), m = l(e + i + r, t + r, e + i + r * 2, t + s + r), x = l(e + i + r * 2, t + r, e + i * 2 + r * 2, t + s + r), _ = n.attributes.uv, d = [m[3], m[2], m[0], m[1]], p = [f[3], f[2], f[0], f[1]], y = [c[3], c[2], c[0], c[1]], g = [u[0], u[1], u[3], u[2]], T = [h[3], h[2], h[0], h[1]], P = [x[3], x[2], x[0], x[1]], D = [];
  for (const A of [d, p, y, g, T, P])
    for (const G of A)
      D.push(G.x, G.y);
  _.set(new Float32Array(D)), _.needsUpdate = !0;
}
function gn(n, e, t, i, s, r) {
  bc(n, e, t, i, s, r, 64, 64);
}
function ql(n, e, t, i, s, r) {
  bc(n, e, t, i, s, r, 64, 32);
}
class wi extends Ft {
  constructor(e, t) {
    super(), Object.defineProperty(this, "innerLayer", {
      enumerable: !0,
      configurable: !0,
      writable: !0,
      value: e
    }), Object.defineProperty(this, "outerLayer", {
      enumerable: !0,
      configurable: !0,
      writable: !0,
      value: t
    }), e.name = "inner", t.name = "outer";
  }
}
class pp extends Ft {
  constructor() {
    super(), Object.defineProperty(this, "head", {
      enumerable: !0,
      configurable: !0,
      writable: !0,
      value: void 0
    }), Object.defineProperty(this, "body", {
      enumerable: !0,
      configurable: !0,
      writable: !0,
      value: void 0
    }), Object.defineProperty(this, "rightArm", {
      enumerable: !0,
      configurable: !0,
      writable: !0,
      value: void 0
    }), Object.defineProperty(this, "leftArm", {
      enumerable: !0,
      configurable: !0,
      writable: !0,
      value: void 0
    }), Object.defineProperty(this, "rightLeg", {
      enumerable: !0,
      configurable: !0,
      writable: !0,
      value: void 0
    }), Object.defineProperty(this, "leftLeg", {
      enumerable: !0,
      configurable: !0,
      writable: !0,
      value: void 0
    }), Object.defineProperty(this, "modelListeners", {
      enumerable: !0,
      configurable: !0,
      writable: !0,
      value: []
    }), Object.defineProperty(this, "slim", {
      enumerable: !0,
      configurable: !0,
      writable: !0,
      value: !1
    }), Object.defineProperty(this, "_map", {
      enumerable: !0,
      configurable: !0,
      writable: !0,
      value: null
    }), Object.defineProperty(this, "layer1Material", {
      enumerable: !0,
      configurable: !0,
      writable: !0,
      value: void 0
    }), Object.defineProperty(this, "layer1MaterialBiased", {
      enumerable: !0,
      configurable: !0,
      writable: !0,
      value: void 0
    }), Object.defineProperty(this, "layer2Material", {
      enumerable: !0,
      configurable: !0,
      writable: !0,
      value: void 0
    }), Object.defineProperty(this, "layer2MaterialBiased", {
      enumerable: !0,
      configurable: !0,
      writable: !0,
      value: void 0
    }), this.layer1Material = new Br({
      side: Vn
    }), this.layer2Material = new Br({
      side: yn,
      transparent: !0,
      alphaTest: 1e-5
    }), this.layer1MaterialBiased = this.layer1Material.clone(), this.layer1MaterialBiased.polygonOffset = !0, this.layer1MaterialBiased.polygonOffsetFactor = 1, this.layer1MaterialBiased.polygonOffsetUnits = 1, this.layer2MaterialBiased = this.layer2Material.clone(), this.layer2MaterialBiased.polygonOffset = !0, this.layer2MaterialBiased.polygonOffsetFactor = 1, this.layer2MaterialBiased.polygonOffsetUnits = 1;
    const e = new Et(8, 8, 8);
    gn(e, 0, 0, 8, 8, 8);
    const t = new mt(e, this.layer1Material), i = new Et(9, 9, 9);
    gn(i, 32, 0, 8, 8, 8);
    const s = new mt(i, this.layer2Material);
    this.head = new wi(t, s), this.head.name = "head", this.head.add(t, s), t.position.y = 4, s.position.y = 4, this.add(this.head);
    const r = new Et(8, 12, 4);
    gn(r, 16, 16, 8, 12, 4);
    const o = new mt(r, this.layer1Material), a = new Et(8.5, 12.5, 4.5);
    gn(a, 16, 32, 8, 12, 4);
    const l = new mt(a, this.layer2Material);
    this.body = new wi(o, l), this.body.name = "body", this.body.add(o, l), this.body.position.y = -6, this.add(this.body);
    const c = new Et(), u = new mt(c, this.layer1MaterialBiased);
    this.modelListeners.push(() => {
      u.scale.x = this.slim ? 3 : 4, u.scale.y = 12, u.scale.z = 4, gn(c, 40, 16, this.slim ? 3 : 4, 12, 4);
    });
    const f = new Et(), h = new mt(f, this.layer2MaterialBiased);
    this.modelListeners.push(() => {
      h.scale.x = this.slim ? 3.5 : 4.5, h.scale.y = 12.5, h.scale.z = 4.5, gn(f, 40, 32, this.slim ? 3 : 4, 12, 4);
    });
    const m = new Ft();
    m.add(u, h), this.modelListeners.push(() => {
      m.position.x = this.slim ? -0.5 : -1;
    }), m.position.y = -4, this.rightArm = new wi(u, h), this.rightArm.name = "rightArm", this.rightArm.add(m), this.rightArm.position.x = -5, this.rightArm.position.y = -2, this.add(this.rightArm);
    const x = new Et(), _ = new mt(x, this.layer1MaterialBiased);
    this.modelListeners.push(() => {
      _.scale.x = this.slim ? 3 : 4, _.scale.y = 12, _.scale.z = 4, gn(x, 32, 48, this.slim ? 3 : 4, 12, 4);
    });
    const d = new Et(), p = new mt(d, this.layer2MaterialBiased);
    this.modelListeners.push(() => {
      p.scale.x = this.slim ? 3.5 : 4.5, p.scale.y = 12.5, p.scale.z = 4.5, gn(d, 48, 48, this.slim ? 3 : 4, 12, 4);
    });
    const y = new Ft();
    y.add(_, p), this.modelListeners.push(() => {
      y.position.x = this.slim ? 0.5 : 1;
    }), y.position.y = -4, this.leftArm = new wi(_, p), this.leftArm.name = "leftArm", this.leftArm.add(y), this.leftArm.position.x = 5, this.leftArm.position.y = -2, this.add(this.leftArm);
    const g = new Et(4, 12, 4);
    gn(g, 0, 16, 4, 12, 4);
    const T = new mt(g, this.layer1MaterialBiased), P = new Et(4.5, 12.5, 4.5);
    gn(P, 0, 32, 4, 12, 4);
    const D = new mt(P, this.layer2MaterialBiased), A = new Ft();
    A.add(T, D), A.position.y = -6, this.rightLeg = new wi(T, D), this.rightLeg.name = "rightLeg", this.rightLeg.add(A), this.rightLeg.position.x = -1.9, this.rightLeg.position.y = -12, this.rightLeg.position.z = -0.1, this.add(this.rightLeg);
    const G = new Et(4, 12, 4);
    gn(G, 16, 48, 4, 12, 4);
    const S = new mt(G, this.layer1MaterialBiased), w = new Et(4.5, 12.5, 4.5);
    gn(w, 0, 48, 4, 12, 4);
    const j = new mt(w, this.layer2MaterialBiased), K = new Ft();
    K.add(S, j), K.position.y = -6, this.leftLeg = new wi(S, j), this.leftLeg.name = "leftLeg", this.leftLeg.add(K), this.leftLeg.position.x = 1.9, this.leftLeg.position.y = -12, this.leftLeg.position.z = -0.1, this.add(this.leftLeg), this.modelType = "default";
  }
  get map() {
    return this._map;
  }
  set map(e) {
    this._map = e, this.layer1Material.map = e, this.layer1Material.needsUpdate = !0, this.layer1MaterialBiased.map = e, this.layer1MaterialBiased.needsUpdate = !0, this.layer2Material.map = e, this.layer2Material.needsUpdate = !0, this.layer2MaterialBiased.map = e, this.layer2MaterialBiased.needsUpdate = !0;
  }
  get modelType() {
    return this.slim ? "slim" : "default";
  }
  set modelType(e) {
    this.slim = e === "slim", this.modelListeners.forEach((t) => t());
  }
  getBodyParts() {
    return this.children.filter((e) => e instanceof wi);
  }
  setInnerLayerVisible(e) {
    this.getBodyParts().forEach((t) => t.innerLayer.visible = e);
  }
  setOuterLayerVisible(e) {
    this.getBodyParts().forEach((t) => t.outerLayer.visible = e);
  }
  resetJoints() {
    this.head.rotation.set(0, 0, 0), this.leftArm.rotation.set(0, 0, 0), this.rightArm.rotation.set(0, 0, 0), this.leftLeg.rotation.set(0, 0, 0), this.rightLeg.rotation.set(0, 0, 0), this.body.rotation.set(0, 0, 0), this.head.position.y = 0, this.body.position.y = -6, this.body.position.z = 0, this.rightArm.position.x = -5, this.rightArm.position.y = -2, this.rightArm.position.z = 0, this.leftArm.position.x = 5, this.leftArm.position.y = -2, this.leftArm.position.z = 0, this.rightLeg.position.x = -1.9, this.rightLeg.position.y = -12, this.rightLeg.position.z = -0.1, this.leftLeg.position.x = 1.9, this.leftLeg.position.y = -12, this.leftLeg.position.z = -0.1;
  }
}
class mp extends Ft {
  constructor() {
    super(), Object.defineProperty(this, "cape", {
      enumerable: !0,
      configurable: !0,
      writable: !0,
      value: void 0
    }), Object.defineProperty(this, "material", {
      enumerable: !0,
      configurable: !0,
      writable: !0,
      value: void 0
    }), this.material = new Br({
      side: yn,
      transparent: !0,
      alphaTest: 1e-5
    });
    const e = new Et(10, 16, 1);
    ql(e, 0, 0, 10, 16, 1), this.cape = new mt(e, this.material), this.cape.position.y = -8, this.cape.position.z = 0.5, this.add(this.cape);
  }
  get map() {
    return this.material.map;
  }
  set map(e) {
    this.material.map = e, this.material.needsUpdate = !0;
  }
}
class gp extends Ft {
  constructor() {
    super(), Object.defineProperty(this, "leftWing", {
      enumerable: !0,
      configurable: !0,
      writable: !0,
      value: void 0
    }), Object.defineProperty(this, "rightWing", {
      enumerable: !0,
      configurable: !0,
      writable: !0,
      value: void 0
    }), Object.defineProperty(this, "material", {
      enumerable: !0,
      configurable: !0,
      writable: !0,
      value: void 0
    }), this.material = new Br({
      side: yn,
      transparent: !0,
      alphaTest: 1e-5
    });
    const e = new Et(12, 22, 4);
    ql(e, 22, 0, 10, 20, 2);
    const t = new mt(e, this.material);
    t.position.x = -5, t.position.y = -10, t.position.z = -1, this.leftWing = new Ft(), this.leftWing.add(t), this.add(this.leftWing);
    const i = new Et(12, 22, 4);
    ql(i, 22, 0, 10, 20, 2);
    const s = new mt(i, this.material);
    s.scale.x = -1, s.position.x = 5, s.position.y = -10, s.position.z = -1, this.rightWing = new Ft(), this.rightWing.add(s), this.add(this.rightWing), this.leftWing.position.x = 5, this.leftWing.rotation.x = 0.2617994, this.resetJoints();
  }
  resetJoints() {
    this.leftWing.rotation.y = 0.01, this.leftWing.rotation.z = 0.2617994, this.updateRightWing();
  }
  /**
   * Mirrors the position & rotation of left wing,
   * and apply them to the right wing.
   */
  updateRightWing() {
    this.rightWing.position.x = -this.leftWing.position.x, this.rightWing.position.y = this.leftWing.position.y, this.rightWing.rotation.x = this.leftWing.rotation.x, this.rightWing.rotation.y = -this.leftWing.rotation.y, this.rightWing.rotation.z = -this.leftWing.rotation.z;
  }
  get map() {
    return this.material.map;
  }
  set map(e) {
    this.material.map = e, this.material.needsUpdate = !0;
  }
}
class _p extends Ft {
  constructor() {
    super(), Object.defineProperty(this, "rightEar", {
      enumerable: !0,
      configurable: !0,
      writable: !0,
      value: void 0
    }), Object.defineProperty(this, "leftEar", {
      enumerable: !0,
      configurable: !0,
      writable: !0,
      value: void 0
    }), Object.defineProperty(this, "material", {
      enumerable: !0,
      configurable: !0,
      writable: !0,
      value: void 0
    }), this.material = new Br({
      side: Vn
    });
    const e = new Et(8, 8, 4 / 3);
    bc(e, 0, 0, 6, 6, 1, 14, 7), this.rightEar = new mt(e, this.material), this.rightEar.name = "rightEar", this.rightEar.position.x = -6, this.add(this.rightEar), this.leftEar = new mt(e, this.material), this.leftEar.name = "leftEar", this.leftEar.position.x = 6, this.add(this.leftEar);
  }
  get map() {
    return this.material.map;
  }
  set map(e) {
    this.material.map = e, this.material.needsUpdate = !0;
  }
}
const $f = 10.8 * Math.PI / 180;
class vp extends Ft {
  constructor() {
    super(), Object.defineProperty(this, "skin", {
      enumerable: !0,
      configurable: !0,
      writable: !0,
      value: void 0
    }), Object.defineProperty(this, "cape", {
      enumerable: !0,
      configurable: !0,
      writable: !0,
      value: void 0
    }), Object.defineProperty(this, "elytra", {
      enumerable: !0,
      configurable: !0,
      writable: !0,
      value: void 0
    }), Object.defineProperty(this, "ears", {
      enumerable: !0,
      configurable: !0,
      writable: !0,
      value: void 0
    }), this.skin = new pp(), this.skin.name = "skin", this.skin.position.y = 8, this.add(this.skin), this.cape = new mp(), this.cape.name = "cape", this.cape.position.y = 8, this.cape.position.z = -2, this.cape.rotation.x = $f, this.cape.rotation.y = Math.PI, this.add(this.cape), this.elytra = new gp(), this.elytra.name = "elytra", this.elytra.position.y = 8, this.elytra.position.z = -2, this.elytra.visible = !1, this.add(this.elytra), this.ears = new _p(), this.ears.name = "ears", this.ears.position.y = 10, this.ears.position.z = 2 / 3, this.ears.visible = !1, this.skin.head.add(this.ears);
  }
  get backEquipment() {
    return this.cape.visible ? "cape" : this.elytra.visible ? "elytra" : null;
  }
  set backEquipment(e) {
    this.cape.visible = e === "cape", this.elytra.visible = e === "elytra";
  }
  resetJoints() {
    this.skin.resetJoints(), this.cape.rotation.x = $f, this.cape.position.y = 8, this.cape.position.z = -2, this.elytra.position.y = 8, this.elytra.position.z = -2, this.elytra.rotation.x = 0, this.elytra.resetJoints();
  }
}
function ba(n) {
  return n instanceof HTMLImageElement || n instanceof HTMLVideoElement || n instanceof HTMLCanvasElement || typeof ImageBitmap < "u" && n instanceof ImageBitmap || typeof OffscreenCanvas < "u" && n instanceof OffscreenCanvas;
}
function Yl(n, e, t, i, s) {
  const r = n.getImageData(e, t, i, s);
  for (let o = 0; o < i; o++)
    for (let a = 0; a < s; a++) {
      const l = (o + a * i) * 4;
      if (r.data[l + 3] !== 255)
        return !0;
    }
  return !1;
}
function po(n) {
  return n / 64;
}
function qf(n, e, t) {
  if (t) {
    if (Yl(n, 0, 0, e, e))
      return;
  } else if (Yl(n, 0, 0, e, e / 2))
    return;
  const i = po(e), s = (r, o, a, l) => n.clearRect(r * i, o * i, a * i, l * i);
  s(40, 0, 8, 8), s(48, 0, 8, 8), s(32, 8, 8, 8), s(40, 8, 8, 8), s(48, 8, 8, 8), s(56, 8, 8, 8), t && (s(4, 32, 4, 4), s(8, 32, 4, 4), s(0, 36, 4, 12), s(4, 36, 4, 12), s(8, 36, 4, 12), s(12, 36, 4, 12), s(20, 32, 8, 4), s(28, 32, 8, 4), s(16, 36, 4, 12), s(20, 36, 8, 12), s(28, 36, 4, 12), s(32, 36, 8, 12), s(44, 32, 4, 4), s(48, 32, 4, 4), s(40, 36, 4, 12), s(44, 36, 4, 12), s(48, 36, 4, 12), s(52, 36, 12, 12), s(4, 48, 4, 4), s(8, 48, 4, 4), s(0, 52, 4, 12), s(4, 52, 4, 12), s(8, 52, 4, 12), s(12, 52, 4, 12), s(52, 48, 4, 4), s(56, 48, 4, 4), s(48, 52, 4, 12), s(52, 52, 4, 12), s(56, 52, 4, 12), s(60, 52, 4, 12));
}
function Mw(n, e) {
  n.save(), n.scale(-1, 1);
  const t = po(e), i = (s, r, o, a, l, c) => n.drawImage(n.canvas, s * t, r * t, o * t, a * t, -l * t, c * t, -o * t, a * t);
  i(4, 16, 4, 4, 20, 48), i(8, 16, 4, 4, 24, 48), i(0, 20, 4, 12, 24, 52), i(4, 20, 4, 12, 20, 52), i(8, 20, 4, 12, 16, 52), i(12, 20, 4, 12, 28, 52), i(44, 16, 4, 4, 36, 48), i(48, 16, 4, 4, 40, 48), i(40, 20, 4, 12, 40, 52), i(44, 20, 4, 12, 36, 52), i(48, 20, 4, 12, 32, 52), i(52, 20, 4, 12, 44, 52), n.restore();
}
function bw(n, e) {
  let t = !1;
  if (e.width !== e.height)
    if (e.width === 2 * e.height)
      t = !0;
    else
      throw new Error(`Bad skin size: ${e.width}x${e.height}`);
  const i = n.getContext("2d", { willReadFrequently: !0 });
  if (t) {
    const s = e.width;
    n.width = s, n.height = s, i.clearRect(0, 0, s, s), i.drawImage(e, 0, 0, s, s / 2), Mw(i, s), qf(i, n.width, !1);
  } else
    n.width = e.width, n.height = e.height, i.clearRect(0, 0, e.width, e.height), i.drawImage(e, 0, 0, n.width, n.height), qf(i, n.width, !0);
}
function Sw(n) {
  if (n.width === 2 * n.height)
    return n.width / 64;
  if (n.width * 17 === n.height * 22)
    return n.width / 22;
  if (n.width * 11 === n.height * 23)
    return n.width / 46;
  throw new Error(`Bad cape size: ${n.width}x${n.height}`);
}
function Ew(n, e) {
  const t = Sw(e);
  n.width = 64 * t, n.height = 32 * t;
  const i = n.getContext("2d", { willReadFrequently: !0 });
  i.clearRect(0, 0, n.width, n.height), i.drawImage(e, 0, 0, e.width, e.height);
}
function Tw(n, e, t, i, s) {
  const r = n.getImageData(e, t, i, s);
  for (let o = 0; o < i; o++)
    for (let a = 0; a < s; a++) {
      const l = (o + a * i) * 4;
      if (!(r.data[l + 0] === 0 && r.data[l + 1] === 0 && r.data[l + 2] === 0 && r.data[l + 3] === 255))
        return !1;
    }
  return !0;
}
function Aw(n, e, t, i, s) {
  const r = n.getImageData(e, t, i, s);
  for (let o = 0; o < i; o++)
    for (let a = 0; a < s; a++) {
      const l = (o + a * i) * 4;
      if (!(r.data[l + 0] === 255 && r.data[l + 1] === 255 && r.data[l + 2] === 255 && r.data[l + 3] === 255))
        return !1;
    }
  return !0;
}
function ww(n) {
  const e = po(n.width), t = n.getContext("2d", { willReadFrequently: !0 }), i = (a, l, c, u) => Yl(t, a * e, l * e, c * e, u * e), s = (a, l, c, u) => Tw(t, a * e, l * e, c * e, u * e), r = (a, l, c, u) => Aw(t, a * e, l * e, c * e, u * e);
  return i(50, 16, 2, 4) || i(54, 20, 2, 12) || i(42, 48, 2, 4) || i(46, 52, 2, 12) || s(50, 16, 2, 4) && s(54, 20, 2, 12) && s(42, 48, 2, 4) && s(46, 52, 2, 12) || r(50, 16, 2, 4) && r(54, 20, 2, 12) && r(42, 48, 2, 4) && r(46, 52, 2, 12) ? "slim" : "default";
}
function Rw(n) {
  if (n.width === n.height * 2 && n.height % 7 === 0)
    return n.height / 7;
  throw new Error(`Bad ears size: ${n.width}x${n.height}`);
}
function Cw(n, e) {
  const t = Rw(e);
  n.width = 14 * t, n.height = 7 * t;
  const i = n.getContext("2d", { willReadFrequently: !0 });
  i.clearRect(0, 0, n.width, n.height), i.drawImage(e, 0, 0, e.width, e.height);
}
function Yf(n, e) {
  if (e.width !== e.height && e.width !== 2 * e.height)
    throw new Error(`Bad skin size: ${e.width}x${e.height}`);
  const t = po(e.width), i = 14 * t, s = 7 * t;
  n.width = i, n.height = s;
  const r = n.getContext("2d", { willReadFrequently: !0 });
  r.clearRect(0, 0, i, s), r.drawImage(e, 24 * t, 0, i, s, 0, 0, i, s);
}
async function Sa(n) {
  const e = document.createElement("img");
  return new Promise((t, i) => {
    e.onload = () => t(e), e.onerror = i, e.crossOrigin = "anonymous", typeof n == "string" ? e.src = n : (n.crossOrigin !== void 0 && (e.crossOrigin = n.crossOrigin), n.referrerPolicy !== void 0 && (e.referrerPolicy = n.referrerPolicy), e.src = n.src);
  });
}
const Kf = { type: "change" }, xl = { type: "start" }, Zf = { type: "end" }, Ea = new Xd(), Jf = new Pi(), Pw = Math.cos(70 * aS.DEG2RAD);
class Lw extends cs {
  constructor(e, t) {
    super(), this.object = e, this.domElement = t, this.domElement.style.touchAction = "none", this.enabled = !0, this.target = new H(), this.minDistance = 0, this.maxDistance = 1 / 0, this.minZoom = 0, this.maxZoom = 1 / 0, this.minPolarAngle = 0, this.maxPolarAngle = Math.PI, this.minAzimuthAngle = -1 / 0, this.maxAzimuthAngle = 1 / 0, this.enableDamping = !1, this.dampingFactor = 0.05, this.enableZoom = !0, this.zoomSpeed = 1, this.enableRotate = !0, this.rotateSpeed = 1, this.enablePan = !0, this.panSpeed = 1, this.screenSpacePanning = !0, this.keyPanSpeed = 7, this.zoomToCursor = !1, this.autoRotate = !1, this.autoRotateSpeed = 2, this.keys = { LEFT: "ArrowLeft", UP: "ArrowUp", RIGHT: "ArrowRight", BOTTOM: "ArrowDown" }, this.mouseButtons = { LEFT: hs.ROTATE, MIDDLE: hs.DOLLY, RIGHT: hs.PAN }, this.touches = { ONE: ds.ROTATE, TWO: ds.DOLLY_PAN }, this.target0 = this.target.clone(), this.position0 = this.object.position.clone(), this.zoom0 = this.object.zoom, this._domElementKeyEvents = null, this.getPolarAngle = function() {
      return a.phi;
    }, this.getAzimuthalAngle = function() {
      return a.theta;
    }, this.getDistance = function() {
      return this.object.position.distanceTo(this.target);
    }, this.listenToKeyEvents = function(U) {
      U.addEventListener("keydown", M), this._domElementKeyEvents = U;
    }, this.stopListenToKeyEvents = function() {
      this._domElementKeyEvents.removeEventListener("keydown", M), this._domElementKeyEvents = null;
    }, this.saveState = function() {
      i.target0.copy(i.target), i.position0.copy(i.object.position), i.zoom0 = i.object.zoom;
    }, this.reset = function() {
      i.target.copy(i.target0), i.object.position.copy(i.position0), i.object.zoom = i.zoom0, i.object.updateProjectionMatrix(), i.dispatchEvent(Kf), i.update(), r = s.NONE;
    }, this.update = (function() {
      const U = new H(), Me = new Mn().setFromUnitVectors(e.up, new H(0, 1, 0)), De = Me.clone().invert(), Ae = new H(), Ce = new Mn(), Ge = new H(), Ze = 2 * Math.PI;
      return function(R = null) {
        const B = i.object.position;
        U.copy(B).sub(i.target), U.applyQuaternion(Me), a.setFromVector3(U), i.autoRotate && r === s.NONE && j(S(R)), i.enableDamping ? (a.theta += l.theta * i.dampingFactor, a.phi += l.phi * i.dampingFactor) : (a.theta += l.theta, a.phi += l.phi);
        let ve = i.minAzimuthAngle, Te = i.maxAzimuthAngle;
        isFinite(ve) && isFinite(Te) && (ve < -Math.PI ? ve += Ze : ve > Math.PI && (ve -= Ze), Te < -Math.PI ? Te += Ze : Te > Math.PI && (Te -= Ze), ve <= Te ? a.theta = Math.max(ve, Math.min(Te, a.theta)) : a.theta = a.theta > (ve + Te) / 2 ? Math.max(ve, a.theta) : Math.min(Te, a.theta)), a.phi = Math.max(i.minPolarAngle, Math.min(i.maxPolarAngle, a.phi)), a.makeSafe(), i.enableDamping === !0 ? i.target.addScaledVector(u, i.dampingFactor) : i.target.add(u), i.zoomToCursor && D || i.object.isOrthographicCamera ? a.radius = me(a.radius) : a.radius = me(a.radius * c), U.setFromSpherical(a), U.applyQuaternion(De), B.copy(i.target).add(U), i.object.lookAt(i.target), i.enableDamping === !0 ? (l.theta *= 1 - i.dampingFactor, l.phi *= 1 - i.dampingFactor, u.multiplyScalar(1 - i.dampingFactor)) : (l.set(0, 0, 0), u.set(0, 0, 0));
        let je = !1;
        if (i.zoomToCursor && D) {
          let it = null;
          if (i.object.isPerspectiveCamera) {
            const ct = U.length();
            it = me(ct * c);
            const Bt = ct - it;
            i.object.position.addScaledVector(T, Bt), i.object.updateMatrixWorld();
          } else if (i.object.isOrthographicCamera) {
            const ct = new H(P.x, P.y, 0);
            ct.unproject(i.object), i.object.zoom = Math.max(i.minZoom, Math.min(i.maxZoom, i.object.zoom / c)), i.object.updateProjectionMatrix(), je = !0;
            const Bt = new H(P.x, P.y, 0);
            Bt.unproject(i.object), i.object.position.sub(Bt).add(ct), i.object.updateMatrixWorld(), it = U.length();
          } else
            console.warn("WARNING: OrbitControls.js encountered an unknown camera type - zoom to cursor disabled."), i.zoomToCursor = !1;
          it !== null && (this.screenSpacePanning ? i.target.set(0, 0, -1).transformDirection(i.object.matrix).multiplyScalar(it).add(i.object.position) : (Ea.origin.copy(i.object.position), Ea.direction.set(0, 0, -1).transformDirection(i.object.matrix), Math.abs(i.object.up.dot(Ea.direction)) < Pw ? e.lookAt(i.target) : (Jf.setFromNormalAndCoplanarPoint(i.object.up, i.target), Ea.intersectPlane(Jf, i.target))));
        } else i.object.isOrthographicCamera && (i.object.zoom = Math.max(i.minZoom, Math.min(i.maxZoom, i.object.zoom / c)), i.object.updateProjectionMatrix(), je = !0);
        return c = 1, D = !1, je || Ae.distanceToSquared(i.object.position) > o || 8 * (1 - Ce.dot(i.object.quaternion)) > o || Ge.distanceToSquared(i.target) > 0 ? (i.dispatchEvent(Kf), Ae.copy(i.object.position), Ce.copy(i.object.quaternion), Ge.copy(i.target), je = !1, !0) : !1;
      };
    })(), this.dispose = function() {
      i.domElement.removeEventListener("contextmenu", fe), i.domElement.removeEventListener("pointerdown", xe), i.domElement.removeEventListener("pointercancel", ge), i.domElement.removeEventListener("wheel", E), i.domElement.removeEventListener("pointermove", ce), i.domElement.removeEventListener("pointerup", ge), i._domElementKeyEvents !== null && (i._domElementKeyEvents.removeEventListener("keydown", M), i._domElementKeyEvents = null);
    };
    const i = this, s = {
      NONE: -1,
      ROTATE: 0,
      DOLLY: 1,
      PAN: 2,
      TOUCH_ROTATE: 3,
      TOUCH_PAN: 4,
      TOUCH_DOLLY_PAN: 5,
      TOUCH_DOLLY_ROTATE: 6
    };
    let r = s.NONE;
    const o = 1e-6, a = new Xf(), l = new Xf();
    let c = 1;
    const u = new H(), f = new He(), h = new He(), m = new He(), x = new He(), _ = new He(), d = new He(), p = new He(), y = new He(), g = new He(), T = new H(), P = new He();
    let D = !1;
    const A = [], G = {};
    function S(U) {
      return U !== null ? 2 * Math.PI / 60 * i.autoRotateSpeed * U : 2 * Math.PI / 60 / 60 * i.autoRotateSpeed;
    }
    function w() {
      return Math.pow(0.95, i.zoomSpeed);
    }
    function j(U) {
      l.theta -= U;
    }
    function K(U) {
      l.phi -= U;
    }
    const F = (function() {
      const U = new H();
      return function(De, Ae) {
        U.setFromMatrixColumn(Ae, 0), U.multiplyScalar(-De), u.add(U);
      };
    })(), V = (function() {
      const U = new H();
      return function(De, Ae) {
        i.screenSpacePanning === !0 ? U.setFromMatrixColumn(Ae, 1) : (U.setFromMatrixColumn(Ae, 0), U.crossVectors(i.object.up, U)), U.multiplyScalar(De), u.add(U);
      };
    })(), X = (function() {
      const U = new H();
      return function(De, Ae) {
        const Ce = i.domElement;
        if (i.object.isPerspectiveCamera) {
          const Ge = i.object.position;
          U.copy(Ge).sub(i.target);
          let Ze = U.length();
          Ze *= Math.tan(i.object.fov / 2 * Math.PI / 180), F(2 * De * Ze / Ce.clientHeight, i.object.matrix), V(2 * Ae * Ze / Ce.clientHeight, i.object.matrix);
        } else i.object.isOrthographicCamera ? (F(De * (i.object.right - i.object.left) / i.object.zoom / Ce.clientWidth, i.object.matrix), V(Ae * (i.object.top - i.object.bottom) / i.object.zoom / Ce.clientHeight, i.object.matrix)) : (console.warn("WARNING: OrbitControls.js encountered an unknown camera type - pan disabled."), i.enablePan = !1);
      };
    })();
    function oe(U) {
      i.object.isPerspectiveCamera || i.object.isOrthographicCamera ? c /= U : (console.warn("WARNING: OrbitControls.js encountered an unknown camera type - dolly/zoom disabled."), i.enableZoom = !1);
    }
    function W(U) {
      i.object.isPerspectiveCamera || i.object.isOrthographicCamera ? c *= U : (console.warn("WARNING: OrbitControls.js encountered an unknown camera type - dolly/zoom disabled."), i.enableZoom = !1);
    }
    function Z(U) {
      if (!i.zoomToCursor)
        return;
      D = !0;
      const Me = i.domElement.getBoundingClientRect(), De = U.clientX - Me.left, Ae = U.clientY - Me.top, Ce = Me.width, Ge = Me.height;
      P.x = De / Ce * 2 - 1, P.y = -(Ae / Ge) * 2 + 1, T.set(P.x, P.y, 1).unproject(i.object).sub(i.object.position).normalize();
    }
    function me(U) {
      return Math.max(i.minDistance, Math.min(i.maxDistance, U));
    }
    function be(U) {
      f.set(U.clientX, U.clientY);
    }
    function $(U) {
      Z(U), p.set(U.clientX, U.clientY);
    }
    function N(U) {
      x.set(U.clientX, U.clientY);
    }
    function te(U) {
      h.set(U.clientX, U.clientY), m.subVectors(h, f).multiplyScalar(i.rotateSpeed);
      const Me = i.domElement;
      j(2 * Math.PI * m.x / Me.clientHeight), K(2 * Math.PI * m.y / Me.clientHeight), f.copy(h), i.update();
    }
    function _e(U) {
      y.set(U.clientX, U.clientY), g.subVectors(y, p), g.y > 0 ? oe(w()) : g.y < 0 && W(w()), p.copy(y), i.update();
    }
    function we(U) {
      _.set(U.clientX, U.clientY), d.subVectors(_, x).multiplyScalar(i.panSpeed), X(d.x, d.y), x.copy(_), i.update();
    }
    function Ue(U) {
      Z(U), U.deltaY < 0 ? W(w()) : U.deltaY > 0 && oe(w()), i.update();
    }
    function z(U) {
      let Me = !1;
      switch (U.code) {
        case i.keys.UP:
          U.ctrlKey || U.metaKey || U.shiftKey ? K(2 * Math.PI * i.rotateSpeed / i.domElement.clientHeight) : X(0, i.keyPanSpeed), Me = !0;
          break;
        case i.keys.BOTTOM:
          U.ctrlKey || U.metaKey || U.shiftKey ? K(-2 * Math.PI * i.rotateSpeed / i.domElement.clientHeight) : X(0, -i.keyPanSpeed), Me = !0;
          break;
        case i.keys.LEFT:
          U.ctrlKey || U.metaKey || U.shiftKey ? j(2 * Math.PI * i.rotateSpeed / i.domElement.clientHeight) : X(i.keyPanSpeed, 0), Me = !0;
          break;
        case i.keys.RIGHT:
          U.ctrlKey || U.metaKey || U.shiftKey ? j(-2 * Math.PI * i.rotateSpeed / i.domElement.clientHeight) : X(-i.keyPanSpeed, 0), Me = !0;
          break;
      }
      Me && (U.preventDefault(), i.update());
    }
    function ae() {
      if (A.length === 1)
        f.set(A[0].pageX, A[0].pageY);
      else {
        const U = 0.5 * (A[0].pageX + A[1].pageX), Me = 0.5 * (A[0].pageY + A[1].pageY);
        f.set(U, Me);
      }
    }
    function le() {
      if (A.length === 1)
        x.set(A[0].pageX, A[0].pageY);
      else {
        const U = 0.5 * (A[0].pageX + A[1].pageX), Me = 0.5 * (A[0].pageY + A[1].pageY);
        x.set(U, Me);
      }
    }
    function Re() {
      const U = A[0].pageX - A[1].pageX, Me = A[0].pageY - A[1].pageY, De = Math.sqrt(U * U + Me * Me);
      p.set(0, De);
    }
    function Pe() {
      i.enableZoom && Re(), i.enablePan && le();
    }
    function v() {
      i.enableZoom && Re(), i.enableRotate && ae();
    }
    function I(U) {
      if (A.length == 1)
        h.set(U.pageX, U.pageY);
      else {
        const De = J(U), Ae = 0.5 * (U.pageX + De.x), Ce = 0.5 * (U.pageY + De.y);
        h.set(Ae, Ce);
      }
      m.subVectors(h, f).multiplyScalar(i.rotateSpeed);
      const Me = i.domElement;
      j(2 * Math.PI * m.x / Me.clientHeight), K(2 * Math.PI * m.y / Me.clientHeight), f.copy(h);
    }
    function O(U) {
      if (A.length === 1)
        _.set(U.pageX, U.pageY);
      else {
        const Me = J(U), De = 0.5 * (U.pageX + Me.x), Ae = 0.5 * (U.pageY + Me.y);
        _.set(De, Ae);
      }
      d.subVectors(_, x).multiplyScalar(i.panSpeed), X(d.x, d.y), x.copy(_);
    }
    function q(U) {
      const Me = J(U), De = U.pageX - Me.x, Ae = U.pageY - Me.y, Ce = Math.sqrt(De * De + Ae * Ae);
      y.set(0, Ce), g.set(0, Math.pow(y.y / p.y, i.zoomSpeed)), oe(g.y), p.copy(y);
    }
    function Y(U) {
      i.enableZoom && q(U), i.enablePan && O(U);
    }
    function ie(U) {
      i.enableZoom && q(U), i.enableRotate && I(U);
    }
    function xe(U) {
      i.enabled !== !1 && (A.length === 0 && (i.domElement.setPointerCapture(U.pointerId), i.domElement.addEventListener("pointermove", ce), i.domElement.addEventListener("pointerup", ge)), ye(U), U.pointerType === "touch" ? k(U) : ue(U));
    }
    function ce(U) {
      i.enabled !== !1 && (U.pointerType === "touch" ? pe(U) : Oe(U));
    }
    function ge(U) {
      Le(U), A.length === 0 && (i.domElement.releasePointerCapture(U.pointerId), i.domElement.removeEventListener("pointermove", ce), i.domElement.removeEventListener("pointerup", ge)), i.dispatchEvent(Zf), r = s.NONE;
    }
    function ue(U) {
      let Me;
      switch (U.button) {
        case 0:
          Me = i.mouseButtons.LEFT;
          break;
        case 1:
          Me = i.mouseButtons.MIDDLE;
          break;
        case 2:
          Me = i.mouseButtons.RIGHT;
          break;
        default:
          Me = -1;
      }
      switch (Me) {
        case hs.DOLLY:
          if (i.enableZoom === !1) return;
          $(U), r = s.DOLLY;
          break;
        case hs.ROTATE:
          if (U.ctrlKey || U.metaKey || U.shiftKey) {
            if (i.enablePan === !1) return;
            N(U), r = s.PAN;
          } else {
            if (i.enableRotate === !1) return;
            be(U), r = s.ROTATE;
          }
          break;
        case hs.PAN:
          if (U.ctrlKey || U.metaKey || U.shiftKey) {
            if (i.enableRotate === !1) return;
            be(U), r = s.ROTATE;
          } else {
            if (i.enablePan === !1) return;
            N(U), r = s.PAN;
          }
          break;
        default:
          r = s.NONE;
      }
      r !== s.NONE && i.dispatchEvent(xl);
    }
    function Oe(U) {
      switch (r) {
        case s.ROTATE:
          if (i.enableRotate === !1) return;
          te(U);
          break;
        case s.DOLLY:
          if (i.enableZoom === !1) return;
          _e(U);
          break;
        case s.PAN:
          if (i.enablePan === !1) return;
          we(U);
          break;
      }
    }
    function E(U) {
      i.enabled === !1 || i.enableZoom === !1 || r !== s.NONE || (U.preventDefault(), i.dispatchEvent(xl), Ue(U), i.dispatchEvent(Zf));
    }
    function M(U) {
      i.enabled === !1 || i.enablePan === !1 || z(U);
    }
    function k(U) {
      switch (Se(U), A.length) {
        case 1:
          switch (i.touches.ONE) {
            case ds.ROTATE:
              if (i.enableRotate === !1) return;
              ae(), r = s.TOUCH_ROTATE;
              break;
            case ds.PAN:
              if (i.enablePan === !1) return;
              le(), r = s.TOUCH_PAN;
              break;
            default:
              r = s.NONE;
          }
          break;
        case 2:
          switch (i.touches.TWO) {
            case ds.DOLLY_PAN:
              if (i.enableZoom === !1 && i.enablePan === !1) return;
              Pe(), r = s.TOUCH_DOLLY_PAN;
              break;
            case ds.DOLLY_ROTATE:
              if (i.enableZoom === !1 && i.enableRotate === !1) return;
              v(), r = s.TOUCH_DOLLY_ROTATE;
              break;
            default:
              r = s.NONE;
          }
          break;
        default:
          r = s.NONE;
      }
      r !== s.NONE && i.dispatchEvent(xl);
    }
    function pe(U) {
      switch (Se(U), r) {
        case s.TOUCH_ROTATE:
          if (i.enableRotate === !1) return;
          I(U), i.update();
          break;
        case s.TOUCH_PAN:
          if (i.enablePan === !1) return;
          O(U), i.update();
          break;
        case s.TOUCH_DOLLY_PAN:
          if (i.enableZoom === !1 && i.enablePan === !1) return;
          Y(U), i.update();
          break;
        case s.TOUCH_DOLLY_ROTATE:
          if (i.enableZoom === !1 && i.enableRotate === !1) return;
          ie(U), i.update();
          break;
        default:
          r = s.NONE;
      }
    }
    function fe(U) {
      i.enabled !== !1 && U.preventDefault();
    }
    function ye(U) {
      A.push(U);
    }
    function Le(U) {
      delete G[U.pointerId];
      for (let Me = 0; Me < A.length; Me++)
        if (A[Me].pointerId == U.pointerId) {
          A.splice(Me, 1);
          return;
        }
    }
    function Se(U) {
      let Me = G[U.pointerId];
      Me === void 0 && (Me = new He(), G[U.pointerId] = Me), Me.set(U.pageX, U.pageY);
    }
    function J(U) {
      const Me = U.pointerId === A[0].pointerId ? A[1] : A[0];
      return G[Me.pointerId];
    }
    i.domElement.addEventListener("contextmenu", fe), i.domElement.addEventListener("pointerdown", xe), i.domElement.addEventListener("pointercancel", ge), i.domElement.addEventListener("wheel", E, { passive: !1 }), this.update();
  }
}
const Dw = {
  name: "CopyShader",
  uniforms: {
    tDiffuse: { value: null },
    opacity: { value: 1 }
  },
  vertexShader: (
    /* glsl */
    `

		varying vec2 vUv;

		void main() {

			vUv = uv;
			gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

		}`
  ),
  fragmentShader: (
    /* glsl */
    `

		uniform float opacity;

		uniform sampler2D tDiffuse;

		varying vec2 vUv;

		void main() {

			vec4 texel = texture2D( tDiffuse, vUv );
			gl_FragColor = opacity * texel;


		}`
  )
};
class mo {
  constructor() {
    this.isPass = !0, this.enabled = !0, this.needsSwap = !0, this.clear = !1, this.renderToScreen = !1;
  }
  setSize() {
  }
  render() {
    console.error("THREE.Pass: .render() must be implemented in derived pass.");
  }
  dispose() {
  }
}
const Iw = new ip(-1, 1, 1, -1, 0, 1), Sc = new Mi();
Sc.setAttribute("position", new di([-1, 3, 0, -1, -1, 0, 3, -1, 0], 3));
Sc.setAttribute("uv", new di([0, 2, 0, 0, 2, 0], 2));
class Uw {
  constructor(e) {
    this._mesh = new mt(Sc, e);
  }
  dispose() {
    this._mesh.geometry.dispose();
  }
  render(e) {
    e.render(this._mesh, Iw);
  }
  get material() {
    return this._mesh.material;
  }
  set material(e) {
    this._mesh.material = e;
  }
}
class xp extends mo {
  constructor(e, t) {
    super(), this.textureID = t !== void 0 ? t : "tDiffuse", e instanceof vi ? (this.uniforms = e.uniforms, this.material = e) : e && (this.uniforms = Qd.clone(e.uniforms), this.material = new vi({
      name: e.name !== void 0 ? e.name : "unspecified",
      defines: Object.assign({}, e.defines),
      uniforms: this.uniforms,
      vertexShader: e.vertexShader,
      fragmentShader: e.fragmentShader
    })), this.fsQuad = new Uw(this.material);
  }
  render(e, t, i) {
    this.uniforms[this.textureID] && (this.uniforms[this.textureID].value = i.texture), this.fsQuad.material = this.material, this.renderToScreen ? (e.setRenderTarget(null), this.fsQuad.render(e)) : (e.setRenderTarget(t), this.clear && e.clear(e.autoClearColor, e.autoClearDepth, e.autoClearStencil), this.fsQuad.render(e));
  }
  dispose() {
    this.material.dispose(), this.fsQuad.dispose();
  }
}
class Qf extends mo {
  constructor(e, t) {
    super(), this.scene = e, this.camera = t, this.clear = !0, this.needsSwap = !1, this.inverse = !1;
  }
  render(e, t, i) {
    const s = e.getContext(), r = e.state;
    r.buffers.color.setMask(!1), r.buffers.depth.setMask(!1), r.buffers.color.setLocked(!0), r.buffers.depth.setLocked(!0);
    let o, a;
    this.inverse ? (o = 0, a = 1) : (o = 1, a = 0), r.buffers.stencil.setTest(!0), r.buffers.stencil.setOp(s.REPLACE, s.REPLACE, s.REPLACE), r.buffers.stencil.setFunc(s.ALWAYS, o, 4294967295), r.buffers.stencil.setClear(a), r.buffers.stencil.setLocked(!0), e.setRenderTarget(i), this.clear && e.clear(), e.render(this.scene, this.camera), e.setRenderTarget(t), this.clear && e.clear(), e.render(this.scene, this.camera), r.buffers.color.setLocked(!1), r.buffers.depth.setLocked(!1), r.buffers.color.setMask(!0), r.buffers.depth.setMask(!0), r.buffers.stencil.setLocked(!1), r.buffers.stencil.setFunc(s.EQUAL, 1, 4294967295), r.buffers.stencil.setOp(s.KEEP, s.KEEP, s.KEEP), r.buffers.stencil.setLocked(!0);
  }
}
class Ow extends mo {
  constructor() {
    super(), this.needsSwap = !1;
  }
  render(e) {
    e.state.buffers.stencil.setLocked(!1), e.state.buffers.stencil.setTest(!1);
  }
}
class Nw {
  constructor(e, t) {
    if (this.renderer = e, this._pixelRatio = e.getPixelRatio(), t === void 0) {
      const i = e.getSize(new He());
      this._width = i.width, this._height = i.height, t = new _i(this._width * this._pixelRatio, this._height * this._pixelRatio, { type: Zs }), t.texture.name = "EffectComposer.rt1";
    } else
      this._width = t.width, this._height = t.height;
    this.renderTarget1 = t, this.renderTarget2 = t.clone(), this.renderTarget2.texture.name = "EffectComposer.rt2", this.writeBuffer = this.renderTarget1, this.readBuffer = this.renderTarget2, this.renderToScreen = !0, this.passes = [], this.copyPass = new xp(Dw), this.copyPass.material.blending = hi, this.clock = new dp();
  }
  swapBuffers() {
    const e = this.readBuffer;
    this.readBuffer = this.writeBuffer, this.writeBuffer = e;
  }
  addPass(e) {
    this.passes.push(e), e.setSize(this._width * this._pixelRatio, this._height * this._pixelRatio);
  }
  insertPass(e, t) {
    this.passes.splice(t, 0, e), e.setSize(this._width * this._pixelRatio, this._height * this._pixelRatio);
  }
  removePass(e) {
    const t = this.passes.indexOf(e);
    t !== -1 && this.passes.splice(t, 1);
  }
  isLastEnabledPass(e) {
    for (let t = e + 1; t < this.passes.length; t++)
      if (this.passes[t].enabled)
        return !1;
    return !0;
  }
  render(e) {
    e === void 0 && (e = this.clock.getDelta());
    const t = this.renderer.getRenderTarget();
    let i = !1;
    for (let s = 0, r = this.passes.length; s < r; s++) {
      const o = this.passes[s];
      if (o.enabled !== !1) {
        if (o.renderToScreen = this.renderToScreen && this.isLastEnabledPass(s), o.render(this.renderer, this.writeBuffer, this.readBuffer, e, i), o.needsSwap) {
          if (i) {
            const a = this.renderer.getContext(), l = this.renderer.state.buffers.stencil;
            l.setFunc(a.NOTEQUAL, 1, 4294967295), this.copyPass.render(this.renderer, this.writeBuffer, this.readBuffer, e), l.setFunc(a.EQUAL, 1, 4294967295);
          }
          this.swapBuffers();
        }
        Qf !== void 0 && (o instanceof Qf ? i = !0 : o instanceof Ow && (i = !1));
      }
    }
    this.renderer.setRenderTarget(t);
  }
  reset(e) {
    if (e === void 0) {
      const t = this.renderer.getSize(new He());
      this._pixelRatio = this.renderer.getPixelRatio(), this._width = t.width, this._height = t.height, e = this.renderTarget1.clone(), e.setSize(this._width * this._pixelRatio, this._height * this._pixelRatio);
    }
    this.renderTarget1.dispose(), this.renderTarget2.dispose(), this.renderTarget1 = e, this.renderTarget2 = e.clone(), this.writeBuffer = this.renderTarget1, this.readBuffer = this.renderTarget2;
  }
  setSize(e, t) {
    this._width = e, this._height = t;
    const i = this._width * this._pixelRatio, s = this._height * this._pixelRatio;
    this.renderTarget1.setSize(i, s), this.renderTarget2.setSize(i, s);
    for (let r = 0; r < this.passes.length; r++)
      this.passes[r].setSize(i, s);
  }
  setPixelRatio(e) {
    this._pixelRatio = e, this.setSize(this._width, this._height);
  }
  dispose() {
    this.renderTarget1.dispose(), this.renderTarget2.dispose(), this.copyPass.dispose();
  }
}
class Fw extends mo {
  constructor(e, t, i = null, s = null, r = null) {
    super(), this.scene = e, this.camera = t, this.overrideMaterial = i, this.clearColor = s, this.clearAlpha = r, this.clear = !0, this.clearDepth = !1, this.needsSwap = !1, this._oldClearColor = new rt();
  }
  render(e, t, i) {
    const s = e.autoClear;
    e.autoClear = !1;
    let r, o;
    this.overrideMaterial !== null && (o = this.scene.overrideMaterial, this.scene.overrideMaterial = this.overrideMaterial), this.clearColor !== null && (e.getClearColor(this._oldClearColor), e.setClearColor(this.clearColor)), this.clearAlpha !== null && (r = e.getClearAlpha(), e.setClearAlpha(this.clearAlpha)), this.clearDepth == !0 && e.clearDepth(), e.setRenderTarget(this.renderToScreen ? null : i), this.clear === !0 && e.clear(e.autoClearColor, e.autoClearDepth, e.autoClearStencil), e.render(this.scene, this.camera), this.clearColor !== null && e.setClearColor(this._oldClearColor), this.clearAlpha !== null && e.setClearAlpha(r), this.overrideMaterial !== null && (this.scene.overrideMaterial = o), e.autoClear = s;
  }
}
const kw = {
  uniforms: {
    tDiffuse: { value: null },
    resolution: { value: new He(1 / 1024, 1 / 512) }
  },
  vertexShader: (
    /* glsl */
    `

		varying vec2 vUv;

		void main() {

			vUv = uv;
			gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

		}`
  ),
  fragmentShader: `
	precision highp float;

	uniform sampler2D tDiffuse;

	uniform vec2 resolution;

	varying vec2 vUv;

	// FXAA 3.11 implementation by NVIDIA, ported to WebGL by Agost Biro (biro@archilogic.com)

	//----------------------------------------------------------------------------------
	// File:        es3-keplerFXAAassetsshaders/FXAA_DefaultES.frag
	// SDK Version: v3.00
	// Email:       gameworks@nvidia.com
	// Site:        http://developer.nvidia.com/
	//
	// Copyright (c) 2014-2015, NVIDIA CORPORATION. All rights reserved.
	//
	// Redistribution and use in source and binary forms, with or without
	// modification, are permitted provided that the following conditions
	// are met:
	//  * Redistributions of source code must retain the above copyright
	//    notice, this list of conditions and the following disclaimer.
	//  * Redistributions in binary form must reproduce the above copyright
	//    notice, this list of conditions and the following disclaimer in the
	//    documentation and/or other materials provided with the distribution.
	//  * Neither the name of NVIDIA CORPORATION nor the names of its
	//    contributors may be used to endorse or promote products derived
	//    from this software without specific prior written permission.
	//
	// THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS ''AS IS'' AND ANY
	// EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE
	// IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR
	// PURPOSE ARE DISCLAIMED.  IN NO EVENT SHALL THE COPYRIGHT OWNER OR
	// CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL,
	// EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO,
	// PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR
	// PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY
	// OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT
	// (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
	// OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
	//
	//----------------------------------------------------------------------------------

	#ifndef FXAA_DISCARD
			//
			// Only valid for PC OpenGL currently.
			// Probably will not work when FXAA_GREEN_AS_LUMA = 1.
			//
			// 1 = Use discard on pixels which don't need AA.
			//     For APIs which enable concurrent TEX+ROP from same surface.
			// 0 = Return unchanged color on pixels which don't need AA.
			//
			#define FXAA_DISCARD 0
	#endif

	/*--------------------------------------------------------------------------*/
	#define FxaaTexTop(t, p) texture2D(t, p, -100.0)
	#define FxaaTexOff(t, p, o, r) texture2D(t, p + (o * r), -100.0)
	/*--------------------------------------------------------------------------*/

	#define NUM_SAMPLES 5

	// assumes colors have premultipliedAlpha, so that the calculated color contrast is scaled by alpha
	float contrast( vec4 a, vec4 b ) {
			vec4 diff = abs( a - b );
			return max( max( max( diff.r, diff.g ), diff.b ), diff.a );
	}

	/*============================================================================

									FXAA3 QUALITY - PC

	============================================================================*/

	/*--------------------------------------------------------------------------*/
	vec4 FxaaPixelShader(
			vec2 posM,
			sampler2D tex,
			vec2 fxaaQualityRcpFrame,
			float fxaaQualityEdgeThreshold,
			float fxaaQualityinvEdgeThreshold
	) {
			vec4 rgbaM = FxaaTexTop(tex, posM);
			vec4 rgbaS = FxaaTexOff(tex, posM, vec2( 0.0, 1.0), fxaaQualityRcpFrame.xy);
			vec4 rgbaE = FxaaTexOff(tex, posM, vec2( 1.0, 0.0), fxaaQualityRcpFrame.xy);
			vec4 rgbaN = FxaaTexOff(tex, posM, vec2( 0.0,-1.0), fxaaQualityRcpFrame.xy);
			vec4 rgbaW = FxaaTexOff(tex, posM, vec2(-1.0, 0.0), fxaaQualityRcpFrame.xy);
			// . S .
			// W M E
			// . N .

			bool earlyExit = max( max( max(
					contrast( rgbaM, rgbaN ),
					contrast( rgbaM, rgbaS ) ),
					contrast( rgbaM, rgbaE ) ),
					contrast( rgbaM, rgbaW ) )
					< fxaaQualityEdgeThreshold;
			// . 0 .
			// 0 0 0
			// . 0 .

			#if (FXAA_DISCARD == 1)
					if(earlyExit) FxaaDiscard;
			#else
					if(earlyExit) return rgbaM;
			#endif

			float contrastN = contrast( rgbaM, rgbaN );
			float contrastS = contrast( rgbaM, rgbaS );
			float contrastE = contrast( rgbaM, rgbaE );
			float contrastW = contrast( rgbaM, rgbaW );

			float relativeVContrast = ( contrastN + contrastS ) - ( contrastE + contrastW );
			relativeVContrast *= fxaaQualityinvEdgeThreshold;

			bool horzSpan = relativeVContrast > 0.;
			// . 1 .
			// 0 0 0
			// . 1 .

			// 45 deg edge detection and corners of objects, aka V/H contrast is too similar
			if( abs( relativeVContrast ) < .3 ) {
					// locate the edge
					vec2 dirToEdge;
					dirToEdge.x = contrastE > contrastW ? 1. : -1.;
					dirToEdge.y = contrastS > contrastN ? 1. : -1.;
					// . 2 .      . 1 .
					// 1 0 2  ~=  0 0 1
					// . 1 .      . 0 .

					// tap 2 pixels and see which ones are "outside" the edge, to
					// determine if the edge is vertical or horizontal

					vec4 rgbaAlongH = FxaaTexOff(tex, posM, vec2( dirToEdge.x, -dirToEdge.y ), fxaaQualityRcpFrame.xy);
					float matchAlongH = contrast( rgbaM, rgbaAlongH );
					// . 1 .
					// 0 0 1
					// . 0 H

					vec4 rgbaAlongV = FxaaTexOff(tex, posM, vec2( -dirToEdge.x, dirToEdge.y ), fxaaQualityRcpFrame.xy);
					float matchAlongV = contrast( rgbaM, rgbaAlongV );
					// V 1 .
					// 0 0 1
					// . 0 .

					relativeVContrast = matchAlongV - matchAlongH;
					relativeVContrast *= fxaaQualityinvEdgeThreshold;

					if( abs( relativeVContrast ) < .3 ) { // 45 deg edge
							// 1 1 .
							// 0 0 1
							// . 0 1

							// do a simple blur
							return mix(
									rgbaM,
									(rgbaN + rgbaS + rgbaE + rgbaW) * .25,
									.4
							);
					}

					horzSpan = relativeVContrast > 0.;
			}

			if(!horzSpan) rgbaN = rgbaW;
			if(!horzSpan) rgbaS = rgbaE;
			// . 0 .      1
			// 1 0 1  ->  0
			// . 0 .      1

			bool pairN = contrast( rgbaM, rgbaN ) > contrast( rgbaM, rgbaS );
			if(!pairN) rgbaN = rgbaS;

			vec2 offNP;
			offNP.x = (!horzSpan) ? 0.0 : fxaaQualityRcpFrame.x;
			offNP.y = ( horzSpan) ? 0.0 : fxaaQualityRcpFrame.y;

			bool doneN = false;
			bool doneP = false;

			float nDist = 0.;
			float pDist = 0.;

			vec2 posN = posM;
			vec2 posP = posM;

			int iterationsUsed = 0;
			int iterationsUsedN = 0;
			int iterationsUsedP = 0;
			for( int i = 0; i < NUM_SAMPLES; i++ ) {
					iterationsUsed = i;

					float increment = float(i + 1);

					if(!doneN) {
							nDist += increment;
							posN = posM + offNP * nDist;
							vec4 rgbaEndN = FxaaTexTop(tex, posN.xy);
							doneN = contrast( rgbaEndN, rgbaM ) > contrast( rgbaEndN, rgbaN );
							iterationsUsedN = i;
					}

					if(!doneP) {
							pDist += increment;
							posP = posM - offNP * pDist;
							vec4 rgbaEndP = FxaaTexTop(tex, posP.xy);
							doneP = contrast( rgbaEndP, rgbaM ) > contrast( rgbaEndP, rgbaN );
							iterationsUsedP = i;
					}

					if(doneN || doneP) break;
			}


			if ( !doneP && !doneN ) return rgbaM; // failed to find end of edge

			float dist = min(
					doneN ? float( iterationsUsedN ) / float( NUM_SAMPLES - 1 ) : 1.,
					doneP ? float( iterationsUsedP ) / float( NUM_SAMPLES - 1 ) : 1.
			);

			// hacky way of reduces blurriness of mostly diagonal edges
			// but reduces AA quality
			dist = pow(dist, .5);

			dist = 1. - dist;

			return mix(
					rgbaM,
					rgbaN,
					dist * .5
			);
	}

	void main() {
			const float edgeDetectionQuality = .2;
			const float invEdgeDetectionQuality = 1. / edgeDetectionQuality;

			gl_FragColor = FxaaPixelShader(
					vUv,
					tDiffuse,
					resolution,
					edgeDetectionQuality, // [0,1] contrast needed, otherwise early discard
					invEdgeDetectionQuality
			);

	}
	`
};
class Xn {
  constructor() {
    Object.defineProperty(this, "speed", {
      enumerable: !0,
      configurable: !0,
      writable: !0,
      value: 1
    }), Object.defineProperty(this, "paused", {
      enumerable: !0,
      configurable: !0,
      writable: !0,
      value: !1
    }), Object.defineProperty(this, "progress", {
      enumerable: !0,
      configurable: !0,
      writable: !0,
      value: 0
    }), Object.defineProperty(this, "currentId", {
      enumerable: !0,
      configurable: !0,
      writable: !0,
      value: 0
    }), Object.defineProperty(this, "progress0", {
      enumerable: !0,
      configurable: !0,
      writable: !0,
      value: /* @__PURE__ */ new Map()
    }), Object.defineProperty(this, "animationObjects", {
      enumerable: !0,
      configurable: !0,
      writable: !0,
      value: /* @__PURE__ */ new Map()
    });
  }
  /**
   * Plays the animation, and update the progress.
   *
   * The elapsed time `deltaTime` will be scaled by {@link speed}.
   * If {@link paused} is `true`, this method will do nothing.
   *
   * @param player - the player object
   * @param deltaTime - time elapsed since last call
   */
  update(e, t) {
    if (this.paused)
      return;
    const i = t * this.speed;
    this.animate(e, i), this.animationObjects.forEach((s, r) => {
      const o = this.progress0.get(r);
      s(e, this.progress - o, r);
    }), this.progress += i;
  }
  /**
   * Adds a new animation based on the original animation and returns its id.
   *
   * @param fn - The animation function to be added, which takes a player object and progress value.When calling addAnimation. progress is 0.
   * @returns The id of the newly added animation.
   *
   * @example
   * Rotate the player while playing the idle animation.
   * ```
   * skinViewer.animation = new skinview3d.IdleAnimation();
   * skinViewer.animation.addAnimation((player, progress)=>player.rotation.y = progress);
   * ```
   */
  addAnimation(e) {
    const t = this.currentId++;
    return this.progress0.set(t, this.progress), this.animationObjects.set(t, e), t;
  }
  /**
   * Removes an animation created by the addAnimation method by its id.
   *
   * If the id is undefined, this method will do nothing.
   *
   * @param id - The id of the animation to remove.
   *
   * @example
   * Rotate the player then stop and reset the rotation after 1s.
   * ```
   * var r;
   * r=skinViewer.animation.addAnimation((pl, pr) => {
   * 	pl.rotation.x = pr;
   * });
   * setTimeout(()=>{
   * 	skinViewer.animation.addAnimation((pl, pr,id) => {
   * 		pl.rotation.x=0;
   * 		skinViewer.animation.removeAnimation(id);
   * 	})
   * 	skinViewer.animation.removeAnimation(r);
   * },1000)
   * ```
   */
  removeAnimation(e) {
    e != null && (this.animationObjects.delete(e), this.progress0.delete(e));
  }
}
class Bw extends Xn {
  constructor(e) {
    super(), Object.defineProperty(this, "fn", {
      enumerable: !0,
      configurable: !0,
      writable: !0,
      value: void 0
    }), this.fn = e;
  }
  animate(e, t) {
    this.fn(e, this.progress, t);
  }
}
class zw extends Xn {
  animate(e) {
    const t = this.progress * 2, i = Math.PI * 0.02;
    e.skin.leftArm.rotation.z = Math.cos(t) * 0.03 + i, e.skin.rightArm.rotation.z = Math.cos(t + Math.PI) * 0.03 - i;
    const s = Math.PI * 0.06;
    e.cape.rotation.x = Math.sin(t) * 0.01 + s;
  }
}
class Hw extends Xn {
  constructor() {
    super(...arguments), Object.defineProperty(this, "headBobbing", {
      enumerable: !0,
      configurable: !0,
      writable: !0,
      value: !0
    });
  }
  animate(e) {
    const t = this.progress * 8;
    e.skin.leftLeg.rotation.x = Math.sin(t) * 0.5, e.skin.rightLeg.rotation.x = Math.sin(t + Math.PI) * 0.5, e.skin.leftArm.rotation.x = Math.sin(t + Math.PI) * 0.5, e.skin.rightArm.rotation.x = Math.sin(t) * 0.5;
    const i = Math.PI * 0.02;
    e.skin.leftArm.rotation.z = Math.cos(t) * 0.03 + i, e.skin.rightArm.rotation.z = Math.cos(t + Math.PI) * 0.03 - i, this.headBobbing ? (e.skin.head.rotation.y = Math.sin(t / 4) * 0.2, e.skin.head.rotation.x = Math.sin(t / 5) * 0.1) : (e.skin.head.rotation.y = 0, e.skin.head.rotation.x = 0);
    const s = Math.PI * 0.06;
    e.cape.rotation.x = Math.sin(t / 1.5) * 0.06 + s;
  }
}
class Gw extends Xn {
  animate(e) {
    const t = this.progress * 15 + Math.PI * 0.5;
    e.skin.leftLeg.rotation.x = Math.cos(t + Math.PI) * 1.3, e.skin.rightLeg.rotation.x = Math.cos(t) * 1.3, e.skin.leftArm.rotation.x = Math.cos(t) * 1.5, e.skin.rightArm.rotation.x = Math.cos(t + Math.PI) * 1.5;
    const i = Math.PI * 0.1;
    e.skin.leftArm.rotation.z = Math.cos(t) * 0.1 + i, e.skin.rightArm.rotation.z = Math.cos(t + Math.PI) * 0.1 - i, e.position.y = Math.cos(t * 2), e.position.x = Math.cos(t) * 0.15, e.rotation.z = Math.cos(t + Math.PI) * 0.01;
    const s = Math.PI * 0.3;
    e.cape.rotation.x = Math.sin(t * 2) * 0.1 + s;
  }
}
function yp(n, e, t) {
  return n <= e ? e : n >= t ? t : n;
}
class Vw extends Xn {
  animate(e) {
    const t = this.progress > 0 ? this.progress * 20 : 0, i = yp(t * t / 100, 0, 1);
    e.rotation.x = i * Math.PI / 2, e.skin.head.rotation.x = i > 0.5 ? Math.PI / 4 - e.rotation.x : 0;
    const s = Math.PI * 0.25 * i;
    e.skin.leftArm.rotation.z = s, e.skin.rightArm.rotation.z = -s;
    const r = 0.34906584, o = Math.PI / 2, a = Math.pow(0.9, t);
    e.elytra.leftWing.rotation.x = r + a * (0.2617994 - r), e.elytra.leftWing.rotation.z = o + a * (0.2617994 - o), e.elytra.updateRightWing();
  }
}
class Ww extends Xn {
  constructor(e = "left") {
    super(), Object.defineProperty(this, "whichArm", {
      enumerable: !0,
      configurable: !0,
      writable: !0,
      value: void 0
    }), this.whichArm = e;
  }
  animate(e) {
    const t = this.progress * 2 * Math.PI * 0.5, i = this.whichArm === "left" ? e.skin.leftArm : e.skin.rightArm;
    i.rotation.x = 180, i.rotation.z = Math.sin(t) * 0.5;
  }
}
class jw extends Xn {
  constructor() {
    super(...arguments), Object.defineProperty(this, "showProgress", {
      enumerable: !0,
      configurable: !0,
      writable: !0,
      value: !1
    }), Object.defineProperty(this, "runOnce", {
      enumerable: !0,
      configurable: !0,
      writable: !0,
      value: !1
    }), Object.defineProperty(this, "isRunningHitAnimation", {
      enumerable: !0,
      configurable: !0,
      writable: !0,
      value: !1
    }), Object.defineProperty(this, "hitAnimationSpeed", {
      enumerable: !0,
      configurable: !0,
      writable: !0,
      value: 1
    }), Object.defineProperty(this, "erp", {
      enumerable: !0,
      configurable: !0,
      writable: !0,
      value: 0
    }), Object.defineProperty(this, "isCrouched", {
      enumerable: !0,
      configurable: !0,
      writable: !0,
      value: void 0
    });
  }
  /**
   * Add the hit animation.
   *
   * @param speed - The speed of hit animation and the default is follow the speed of CrouchAnimation.But if the speed of CrouchAnimation is 0,this animation will not run.
   */
  addHitAnimation(e = this.speed) {
    this.isRunningHitAnimation = !0, this.hitAnimationSpeed = e;
  }
  animate(e) {
    let t = this.progress * 8;
    t === 0 && (this.isCrouched = void 0), this.runOnce && (t = yp(t, -1, 1)), this.showProgress || (t = Math.floor(t)), e.skin.body.rotation.x = 0.4537860552 * Math.abs(Math.sin(t * Math.PI / 2)), e.skin.body.position.z = 1.3256181 * Math.abs(Math.sin(t * Math.PI / 2)) - 3.4500310377 * Math.abs(Math.sin(t * Math.PI / 2)), e.skin.body.position.y = -6 - 2.103677462 * Math.abs(Math.sin(t * Math.PI / 2)), e.cape.position.y = 8 - 1.851236166577372 * Math.abs(Math.sin(t * Math.PI / 2)), e.cape.rotation.x = 10.8 * Math.PI / 180 + 0.294220265771 * Math.abs(Math.sin(t * Math.PI / 2)), e.cape.position.z = -2 + 3.786619432 * Math.abs(Math.sin(t * Math.PI / 2)) - 3.4500310377 * Math.abs(Math.sin(t * Math.PI / 2)), e.elytra.position.x = e.cape.position.x, e.elytra.position.y = e.cape.position.y, e.elytra.position.z = e.cape.position.z, e.elytra.rotation.x = e.cape.rotation.x - 10.8 * Math.PI / 180;
    const i = this.progress / this.speed;
    if (Math.abs(Math.sin(t * Math.PI / 2)) === 1 || this.showProgress && Math.floor(Math.abs(t)) % 2 === 0 ? (this.erp = this.isCrouched ? this.erp : i, this.isCrouched = !0, e.elytra.leftWing.rotation.z = 0.26179944 + 0.4582006 * Math.abs(Math.sin(Math.min(i - this.erp, 1) * Math.PI / 2)), e.elytra.leftWing.rotation.y = 0.3 * Math.abs(Math.sin(Math.min(i - this.erp, 1) * Math.PI / 2)), e.elytra.updateRightWing()) : this.isCrouched !== void 0 && (this.erp = this.isCrouched ? i : this.erp, e.elytra.leftWing.rotation.z = 0.72 - 0.4582006 * Math.abs(Math.sin(Math.min(i - this.erp, 1) * Math.PI / 2)), e.elytra.leftWing.rotation.y = 0.3 - 0.3 * Math.abs(Math.sin(Math.min(i - this.erp, 1) * Math.PI / 2)), e.elytra.updateRightWing(), this.isCrouched = !1), e.skin.head.position.y = -3.618325234674 * Math.abs(Math.sin(t * Math.PI / 2)), e.skin.leftArm.position.z = 3.618325234674 * Math.abs(Math.sin(t * Math.PI / 2)) - 3.4500310377 * Math.abs(Math.sin(t * Math.PI / 2)), e.skin.rightArm.position.z = e.skin.leftArm.position.z, e.skin.leftArm.rotation.x = 0.410367746202 * Math.abs(Math.sin(t * Math.PI / 2)), e.skin.rightArm.rotation.x = e.skin.leftArm.rotation.x, e.skin.leftArm.rotation.z = 0.1, e.skin.rightArm.rotation.z = -e.skin.leftArm.rotation.z, e.skin.leftArm.position.y = -2 - 2.53943318 * Math.abs(Math.sin(t * Math.PI / 2)), e.skin.rightArm.position.y = e.skin.leftArm.position.y, e.skin.rightLeg.position.z = -3.4500310377 * Math.abs(Math.sin(t * Math.PI / 2)), e.skin.leftLeg.position.z = e.skin.rightLeg.position.z, this.isRunningHitAnimation) {
      const s = this.progress;
      let r = this.progress * 18 * this.hitAnimationSpeed / this.speed;
      this.speed == 0 && (r = 0);
      const o = Math.abs(Math.sin(s * Math.PI / 2)) === 1;
      e.skin.rightArm.rotation.x = -0.4537860552 + 2 * Math.sin(r + Math.PI) * 0.3 - (o ? 0.4537860552 : 0);
      const a = 0.01 * Math.PI + 0.06;
      e.skin.rightArm.rotation.z = -Math.cos(r) * 0.403 + a, e.skin.body.rotation.y = -Math.cos(r) * 0.06, e.skin.leftArm.rotation.x = Math.sin(r + Math.PI) * 0.077 + (o ? 0.47 : 0), e.skin.leftArm.rotation.z = -Math.cos(r) * 0.015 + 0.13 - (o ? 0 : 0.05), o || (e.skin.leftArm.position.z = Math.cos(r) * 0.3, e.skin.leftArm.position.x = 5 - Math.cos(r) * 0.05);
    }
  }
}
class Xw extends Xn {
  animate(e) {
    const t = this.progress * 18;
    e.skin.rightArm.rotation.x = -0.4537860552 * 2 + 2 * Math.sin(t + Math.PI) * 0.3;
    const i = 0.01 * Math.PI + 0.06;
    e.skin.rightArm.rotation.z = -Math.cos(t) * 0.403 + i, e.skin.body.rotation.y = -Math.cos(t) * 0.06, e.skin.leftArm.rotation.x = Math.sin(t + Math.PI) * 0.077, e.skin.leftArm.rotation.z = -Math.cos(t) * 0.015 + 0.13 - 0.05, e.skin.leftArm.position.z = Math.cos(t) * 0.3, e.skin.leftArm.position.x = 5 - Math.cos(t) * 0.05;
  }
}
class $w extends Xn {
  constructor() {
    super(...arguments), Object.defineProperty(this, "lock", {
      enumerable: !0,
      configurable: !0,
      writable: !0,
      value: !1
    });
  }
  animate(e) {
    this.progress === 0 && (this.lock = !1);
    const t = 1.3, s = this.progress % t / t, r = [0, 0.7 / t, 1.1 / t, 1], o = [
      { z: 180, y: 180, x: 0 },
      { z: 287.2, y: 180, x: 0 },
      { z: 180, y: 180, x: 90 },
      { z: 180, y: 180, x: 0 }
    ], a = [
      { z: -180, y: 180, x: 0 },
      { z: -287.2, y: 180, x: 0 },
      { z: -180, y: 180, x: 90 },
      { z: -180, y: 180, x: 0 }
    ], l = Math.PI / 180;
    function c(D, A, G) {
      const S = new Mn().setFromAxisAngle(new H(0, 0, 1), D), w = new Mn().setFromAxisAngle(new H(0, 1, 0), A);
      return new Mn().setFromAxisAngle(new H(1, 0, 0), G).multiply(w).multiply(S);
    }
    const u = o.map((D) => c(D.z * l, D.y * l, D.x * l)), f = a.map((D) => c(D.z * l, D.y * l, D.x * l));
    function h(D) {
      for (let A = 0; A < r.length - 1; A++)
        if (D >= r[A] && D <= r[A + 1])
          return { i: A, t0: r[A], t1: r[A + 1] };
      return { i: r.length - 2, t0: r[r.length - 2], t1: r[r.length - 1] };
    }
    const m = h(s), x = (s - m.t0) / (m.t1 - m.t0), _ = m.i;
    if (!this.lock) {
      let D = 1.3;
      _ == 0 && x * D < 1 ? (e.position.y = -5 * x * D, e.rotation.x = 1.3 * x * Math.PI / 2, e.skin.head.rotation.x = -Math.PI / 4 * x * D, e.cape.rotation.x = Math.PI / 4 * x * D) : this.lock = !0;
    }
    const d = new Mn().copy(u[_]).slerp(u[_ + 1], x), p = new Mn().copy(f[_]).slerp(f[_ + 1], x);
    e.skin.leftArm.quaternion.copy(d), e.skin.rightArm.quaternion.copy(p);
    const y = 390 * l, g = 17.2 * l, T = g * Math.cos(this.progress * y + Math.PI), P = g * Math.cos(this.progress * y);
    e.skin.leftLeg.rotation.x = T, e.skin.leftLeg.rotation.y = -0.1 * l, e.skin.leftLeg.rotation.z = -0.1 * l, e.skin.rightLeg.rotation.x = P, e.skin.rightLeg.rotation.y = 0.1 * l, e.skin.rightLeg.rotation.z = 0.1 * l;
  }
}
class Mp extends gw {
  constructor(e = "", t = {}) {
    const i = new up({
      transparent: !0,
      alphaTest: 1e-5
    });
    super(i), Object.defineProperty(this, "painted", {
      enumerable: !0,
      configurable: !0,
      writable: !0,
      value: void 0
    }), Object.defineProperty(this, "text", {
      enumerable: !0,
      configurable: !0,
      writable: !0,
      value: void 0
    }), Object.defineProperty(this, "font", {
      enumerable: !0,
      configurable: !0,
      writable: !0,
      value: void 0
    }), Object.defineProperty(this, "margin", {
      enumerable: !0,
      configurable: !0,
      writable: !0,
      value: void 0
    }), Object.defineProperty(this, "textStyle", {
      enumerable: !0,
      configurable: !0,
      writable: !0,
      value: void 0
    }), Object.defineProperty(this, "backgroundStyle", {
      enumerable: !0,
      configurable: !0,
      writable: !0,
      value: void 0
    }), Object.defineProperty(this, "height", {
      enumerable: !0,
      configurable: !0,
      writable: !0,
      value: void 0
    }), Object.defineProperty(this, "textMaterial", {
      enumerable: !0,
      configurable: !0,
      writable: !0,
      value: void 0
    }), this.textMaterial = i, this.text = e, this.font = t.font === void 0 ? "48px Minecraft" : t.font, this.margin = t.margin === void 0 ? [5, 10, 5, 10] : t.margin, this.textStyle = t.textStyle === void 0 ? "white" : t.textStyle, this.backgroundStyle = t.backgroundStyle === void 0 ? "rgba(0,0,0,.25)" : t.backgroundStyle, this.height = t.height === void 0 ? 4 : t.height, (t.repaintAfterLoaded === void 0 ? !0 : t.repaintAfterLoaded) && !document.fonts.check(this.font, this.text) ? (this.paint(), this.painted = this.loadAndPaint()) : (this.paint(), this.painted = Promise.resolve());
  }
  async loadAndPaint() {
    await document.fonts.load(this.font, this.text), this.paint();
  }
  paint() {
    const e = document.createElement("canvas");
    let t = e.getContext("2d");
    t.font = this.font;
    const i = t.measureText(this.text);
    e.width = this.margin[3] + i.actualBoundingBoxLeft + i.actualBoundingBoxRight + this.margin[1], e.height = this.margin[0] + i.actualBoundingBoxAscent + i.actualBoundingBoxDescent + this.margin[2], t = e.getContext("2d"), t.font = this.font, t.fillStyle = this.backgroundStyle, t.fillRect(0, 0, e.width, e.height), t.fillStyle = this.textStyle, t.fillText(this.text, this.margin[3] + i.actualBoundingBoxLeft, this.margin[0] + i.actualBoundingBoxAscent);
    const s = new Da(e);
    s.magFilter = xt, s.minFilter = xt, this.textMaterial.map = s, this.textMaterial.needsUpdate = !0, this.scale.x = e.width / e.height * this.height, this.scale.y = this.height;
  }
}
class qw {
  constructor(e = {}) {
    Object.defineProperty(this, "canvas", {
      enumerable: !0,
      configurable: !0,
      writable: !0,
      value: void 0
    }), Object.defineProperty(this, "scene", {
      enumerable: !0,
      configurable: !0,
      writable: !0,
      value: void 0
    }), Object.defineProperty(this, "camera", {
      enumerable: !0,
      configurable: !0,
      writable: !0,
      value: void 0
    }), Object.defineProperty(this, "renderer", {
      enumerable: !0,
      configurable: !0,
      writable: !0,
      value: void 0
    }), Object.defineProperty(this, "controls", {
      enumerable: !0,
      configurable: !0,
      writable: !0,
      value: void 0
    }), Object.defineProperty(this, "playerObject", {
      enumerable: !0,
      configurable: !0,
      writable: !0,
      value: void 0
    }), Object.defineProperty(this, "playerWrapper", {
      enumerable: !0,
      configurable: !0,
      writable: !0,
      value: void 0
    }), Object.defineProperty(this, "globalLight", {
      enumerable: !0,
      configurable: !0,
      writable: !0,
      value: new yw(16777215, 3)
    }), Object.defineProperty(this, "cameraLight", {
      enumerable: !0,
      configurable: !0,
      writable: !0,
      value: new xw(16777215, 0.6)
    }), Object.defineProperty(this, "composer", {
      enumerable: !0,
      configurable: !0,
      writable: !0,
      value: void 0
    }), Object.defineProperty(this, "renderPass", {
      enumerable: !0,
      configurable: !0,
      writable: !0,
      value: void 0
    }), Object.defineProperty(this, "fxaaPass", {
      enumerable: !0,
      configurable: !0,
      writable: !0,
      value: void 0
    }), Object.defineProperty(this, "skinCanvas", {
      enumerable: !0,
      configurable: !0,
      writable: !0,
      value: void 0
    }), Object.defineProperty(this, "capeCanvas", {
      enumerable: !0,
      configurable: !0,
      writable: !0,
      value: void 0
    }), Object.defineProperty(this, "earsCanvas", {
      enumerable: !0,
      configurable: !0,
      writable: !0,
      value: void 0
    }), Object.defineProperty(this, "skinTexture", {
      enumerable: !0,
      configurable: !0,
      writable: !0,
      value: null
    }), Object.defineProperty(this, "capeTexture", {
      enumerable: !0,
      configurable: !0,
      writable: !0,
      value: null
    }), Object.defineProperty(this, "earsTexture", {
      enumerable: !0,
      configurable: !0,
      writable: !0,
      value: null
    }), Object.defineProperty(this, "backgroundTexture", {
      enumerable: !0,
      configurable: !0,
      writable: !0,
      value: null
    }), Object.defineProperty(this, "_disposed", {
      enumerable: !0,
      configurable: !0,
      writable: !0,
      value: !1
    }), Object.defineProperty(this, "_renderPaused", {
      enumerable: !0,
      configurable: !0,
      writable: !0,
      value: !1
    }), Object.defineProperty(this, "_zoom", {
      enumerable: !0,
      configurable: !0,
      writable: !0,
      value: void 0
    }), Object.defineProperty(this, "isUserRotating", {
      enumerable: !0,
      configurable: !0,
      writable: !0,
      value: !1
    }), Object.defineProperty(this, "autoRotate", {
      enumerable: !0,
      configurable: !0,
      writable: !0,
      value: !1
    }), Object.defineProperty(this, "autoRotateSpeed", {
      enumerable: !0,
      configurable: !0,
      writable: !0,
      value: 1
    }), Object.defineProperty(this, "_animation", {
      enumerable: !0,
      configurable: !0,
      writable: !0,
      value: void 0
    }), Object.defineProperty(this, "clock", {
      enumerable: !0,
      configurable: !0,
      writable: !0,
      value: void 0
    }), Object.defineProperty(this, "animationID", {
      enumerable: !0,
      configurable: !0,
      writable: !0,
      value: void 0
    }), Object.defineProperty(this, "onContextLost", {
      enumerable: !0,
      configurable: !0,
      writable: !0,
      value: void 0
    }), Object.defineProperty(this, "onContextRestored", {
      enumerable: !0,
      configurable: !0,
      writable: !0,
      value: void 0
    }), Object.defineProperty(this, "_pixelRatio", {
      enumerable: !0,
      configurable: !0,
      writable: !0,
      value: void 0
    }), Object.defineProperty(this, "devicePixelRatioQuery", {
      enumerable: !0,
      configurable: !0,
      writable: !0,
      value: void 0
    }), Object.defineProperty(this, "onDevicePixelRatioChange", {
      enumerable: !0,
      configurable: !0,
      writable: !0,
      value: void 0
    }), Object.defineProperty(this, "_nameTag", {
      enumerable: !0,
      configurable: !0,
      writable: !0,
      value: null
    }), Object.defineProperty(this, "nameTagYOffset", {
      enumerable: !0,
      configurable: !0,
      writable: !0,
      value: 20
    }), this.canvas = e.canvas === void 0 ? document.createElement("canvas") : e.canvas, this.skinCanvas = document.createElement("canvas"), this.capeCanvas = document.createElement("canvas"), this.earsCanvas = document.createElement("canvas"), this.scene = new pw(), this.camera = new un(), this.camera.add(this.cameraLight), this.scene.add(this.camera), this.scene.add(this.globalLight), _n.enabled = !1, this.renderer = new cp({
      canvas: this.canvas,
      preserveDrawingBuffer: e.preserveDrawingBuffer === !0
      // default: false
    }), this.onDevicePixelRatioChange = () => {
      this.renderer.setPixelRatio(window.devicePixelRatio), this.updateComposerSize(), this._pixelRatio === "match-device" && (this.devicePixelRatioQuery = matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`), this.devicePixelRatioQuery.addEventListener("change", this.onDevicePixelRatioChange, { once: !0 }));
    }, e.pixelRatio === void 0 || e.pixelRatio === "match-device" ? (this._pixelRatio = "match-device", this.devicePixelRatioQuery = matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`), this.devicePixelRatioQuery.addEventListener("change", this.onDevicePixelRatioChange, { once: !0 }), this.renderer.setPixelRatio(window.devicePixelRatio)) : (this._pixelRatio = e.pixelRatio, this.devicePixelRatioQuery = null, this.renderer.setPixelRatio(e.pixelRatio)), this.renderer.setClearColor(0, 0);
    let t;
    this.renderer.capabilities.isWebGL2 && (t = new _i(0, 0, {
      depthTexture: new lp(0, 0, li)
    })), this.composer = new Nw(this.renderer, t), this.renderPass = new Fw(this.scene, this.camera), this.fxaaPass = new xp(kw), this.composer.addPass(this.renderPass), this.composer.addPass(this.fxaaPass), this.playerObject = new vp(), this.playerObject.name = "player", this.playerObject.skin.visible = !1, this.playerObject.cape.visible = !1, this.playerWrapper = new Ft(), this.playerWrapper.add(this.playerObject), this.scene.add(this.playerWrapper), this.controls = new Lw(this.camera, this.canvas), this.controls.enablePan = !1, this.controls.minDistance = 10, this.controls.maxDistance = 256, e.enableControls === !1 && (this.controls.enabled = !1), e.skin !== void 0 && this.loadSkin(e.skin, {
      model: e.model,
      ears: e.ears === "current-skin"
    }), e.cape !== void 0 && this.loadCape(e.cape), e.ears !== void 0 && e.ears !== "current-skin" && this.loadEars(e.ears.source, {
      textureType: e.ears.textureType
    }), e.width !== void 0 && (this.width = e.width), e.height !== void 0 && (this.height = e.height), e.background !== void 0 && (this.background = e.background), e.panorama !== void 0 && this.loadPanorama(e.panorama), e.nameTag !== void 0 && (this.nameTag = e.nameTag), this.camera.position.z = 1, this._zoom = e.zoom === void 0 ? 0.9 : e.zoom, this.fov = e.fov === void 0 ? 50 : e.fov, this._animation = e.animation === void 0 ? null : e.animation, this.clock = new dp(), e.renderPaused === !0 ? (this._renderPaused = !0, this.animationID = null) : this.animationID = window.requestAnimationFrame(() => this.draw()), this.onContextLost = (i) => {
      i.preventDefault(), this.animationID !== null && (window.cancelAnimationFrame(this.animationID), this.animationID = null);
    }, this.onContextRestored = () => {
      this.renderer.setClearColor(0, 0), !this._renderPaused && !this._disposed && this.animationID === null && (this.animationID = window.requestAnimationFrame(() => this.draw()));
    }, this.canvas.addEventListener("webglcontextlost", this.onContextLost, !1), this.canvas.addEventListener("webglcontextrestored", this.onContextRestored, !1), this.canvas.addEventListener("mousedown", () => {
      this.isUserRotating = !0;
    }, !1), this.canvas.addEventListener("mouseup", () => {
      this.isUserRotating = !1;
    }, !1), this.canvas.addEventListener("touchmove", (i) => {
      i.touches.length === 1 ? this.isUserRotating = !0 : this.isUserRotating = !1;
    }, !1), this.canvas.addEventListener("touchend", () => {
      this.isUserRotating = !1;
    }, !1);
  }
  updateComposerSize() {
    this.composer.setSize(this.width, this.height);
    const e = this.renderer.getPixelRatio();
    this.composer.setPixelRatio(e), this.fxaaPass.material.uniforms.resolution.value.x = 1 / (this.width * e), this.fxaaPass.material.uniforms.resolution.value.y = 1 / (this.height * e);
  }
  recreateSkinTexture() {
    this.skinTexture !== null && this.skinTexture.dispose(), this.skinTexture = new Da(this.skinCanvas), this.skinTexture.magFilter = xt, this.skinTexture.minFilter = xt, this.playerObject.skin.map = this.skinTexture;
  }
  recreateCapeTexture() {
    this.capeTexture !== null && this.capeTexture.dispose(), this.capeTexture = new Da(this.capeCanvas), this.capeTexture.magFilter = xt, this.capeTexture.minFilter = xt, this.playerObject.cape.map = this.capeTexture, this.playerObject.elytra.map = this.capeTexture;
  }
  recreateEarsTexture() {
    this.earsTexture !== null && this.earsTexture.dispose(), this.earsTexture = new Da(this.earsCanvas), this.earsTexture.magFilter = xt, this.earsTexture.minFilter = xt, this.playerObject.ears.map = this.earsTexture;
  }
  loadSkin(e, t = {}) {
    if (e === null)
      this.resetSkin();
    else if (ba(e))
      bw(this.skinCanvas, e), this.recreateSkinTexture(), t.model === void 0 || t.model === "auto-detect" ? this.playerObject.skin.modelType = ww(this.skinCanvas) : this.playerObject.skin.modelType = t.model, t.makeVisible !== !1 && (this.playerObject.skin.visible = !0), (t.ears === !0 || t.ears == "load-only") && (Yf(this.earsCanvas, e), this.recreateEarsTexture(), t.ears === !0 && (this.playerObject.ears.visible = !0, this._nameTag && (this.nameTagYOffset = 25, this._nameTag.position.y = this.nameTagYOffset)));
    else
      return Sa(e).then((i) => this.loadSkin(i, t));
  }
  resetSkin() {
    this.playerObject.skin.visible = !1, this.playerObject.skin.map = null, this.skinTexture !== null && (this.skinTexture.dispose(), this.skinTexture = null);
  }
  loadCape(e, t = {}) {
    if (e === null)
      this.resetCape();
    else if (ba(e))
      Ew(this.capeCanvas, e), this.recreateCapeTexture(), t.makeVisible !== !1 && (this.playerObject.backEquipment = t.backEquipment === void 0 ? "cape" : t.backEquipment);
    else
      return Sa(e).then((i) => this.loadCape(i, t));
  }
  resetCape() {
    this.playerObject.backEquipment = null, this.playerObject.cape.map = null, this.playerObject.elytra.map = null, this.capeTexture !== null && (this.capeTexture.dispose(), this.capeTexture = null);
  }
  loadEars(e, t = {}) {
    if (e === null)
      this.resetEars();
    else if (ba(e))
      t.textureType === "skin" ? Yf(this.earsCanvas, e) : Cw(this.earsCanvas, e), this.recreateEarsTexture(), t.makeVisible !== !1 && (this.playerObject.ears.visible = !0, this._nameTag && (this.nameTagYOffset = 25, this._nameTag.position.y = this.nameTagYOffset));
    else
      return Sa(e).then((i) => this.loadEars(i, t));
  }
  resetEars() {
    this.playerObject.ears.visible = !1, this._nameTag && (this.nameTagYOffset = 20, this._nameTag.position.y = this.nameTagYOffset), this.playerObject.ears.map = null, this.earsTexture !== null && (this.earsTexture.dispose(), this.earsTexture = null);
  }
  loadPanorama(e) {
    return this.loadBackground(e, ja);
  }
  loadBackground(e, t) {
    if (ba(e))
      this.backgroundTexture !== null && this.backgroundTexture.dispose(), this.backgroundTexture = new $t(), this.backgroundTexture.image = e, t !== void 0 && (this.backgroundTexture.mapping = t), this.backgroundTexture.needsUpdate = !0, this.scene.background = this.backgroundTexture;
    else
      return Sa(e).then((i) => this.loadBackground(i, t));
  }
  draw() {
    const e = this.clock.getDelta();
    this._animation !== null && (this._animation.update(this.playerObject, e), this._nameTag && (this._nameTag.position.y = this.playerObject.skin.head.getWorldPosition(new H()).y + this.nameTagYOffset - 8)), this.autoRotate && (this.controls.enableRotate && this.isUserRotating || (this.playerWrapper.rotation.y += e * this.autoRotateSpeed)), this.controls.update(), this.render(), this.animationID = window.requestAnimationFrame(() => this.draw());
  }
  /**
   * Renders the scene to the canvas.
   * This method does not change the animation progress.
   */
  render() {
    this.composer.render();
  }
  setSize(e, t) {
    this.camera.aspect = e / t, this.camera.updateProjectionMatrix(), this.renderer.setSize(e, t), this.updateComposerSize();
  }
  dispose() {
    this._disposed = !0, this.canvas.removeEventListener("webglcontextlost", this.onContextLost, !1), this.canvas.removeEventListener("webglcontextrestored", this.onContextRestored, !1), this.devicePixelRatioQuery !== null && (this.devicePixelRatioQuery.removeEventListener("change", this.onDevicePixelRatioChange), this.devicePixelRatioQuery = null), this.animationID !== null && (window.cancelAnimationFrame(this.animationID), this.animationID = null), this.controls.dispose(), this.renderer.dispose(), this.resetSkin(), this.resetCape(), this.resetEars(), this.background = null, this.fxaaPass.fsQuad.dispose();
  }
  get disposed() {
    return this._disposed;
  }
  /**
   * Whether rendering and animations are paused.
   * Setting this property to true will stop both rendering and animation loops.
   * Setting it back to false will resume them.
   */
  get renderPaused() {
    return this._renderPaused;
  }
  set renderPaused(e) {
    this._renderPaused = e, this._renderPaused && this.animationID !== null ? (window.cancelAnimationFrame(this.animationID), this.animationID = null, this.clock.stop(), this.clock.autoStart = !0) : !this._renderPaused && !this._disposed && !this.renderer.getContext().isContextLost() && this.animationID == null && (this.animationID = window.requestAnimationFrame(() => this.draw()));
  }
  get width() {
    return this.renderer.getSize(new He()).width;
  }
  set width(e) {
    this.setSize(e, this.height);
  }
  get height() {
    return this.renderer.getSize(new He()).height;
  }
  set height(e) {
    this.setSize(this.width, e);
  }
  get background() {
    return this.scene.background;
  }
  set background(e) {
    e === null || e instanceof rt || e instanceof $t ? this.scene.background = e : this.scene.background = new rt(e), this.backgroundTexture !== null && e !== this.backgroundTexture && (this.backgroundTexture.dispose(), this.backgroundTexture = null);
  }
  adjustCameraDistance() {
    let e = 4.5 + 16.5 / Math.tan(this.fov / 180 * Math.PI / 2) / this.zoom;
    e < 10 ? e = 10 : e > 256 && (e = 256), this.camera.position.multiplyScalar(e / this.camera.position.length()), this.camera.updateProjectionMatrix();
  }
  resetCameraPose() {
    this.camera.position.set(0, 0, 1), this.camera.rotation.set(0, 0, 0), this.adjustCameraDistance();
  }
  get fov() {
    return this.camera.fov;
  }
  set fov(e) {
    this.camera.fov = e, this.adjustCameraDistance();
  }
  get zoom() {
    return this._zoom;
  }
  set zoom(e) {
    this._zoom = e, this.adjustCameraDistance();
  }
  get pixelRatio() {
    return this._pixelRatio;
  }
  set pixelRatio(e) {
    e === "match-device" ? this._pixelRatio !== "match-device" && (this._pixelRatio = e, this.onDevicePixelRatioChange()) : (this._pixelRatio === "match-device" && this.devicePixelRatioQuery !== null && (this.devicePixelRatioQuery.removeEventListener("change", this.onDevicePixelRatioChange), this.devicePixelRatioQuery = null), this._pixelRatio = e, this.renderer.setPixelRatio(e), this.updateComposerSize());
  }
  /**
   * The animation that is current playing, or `null` if no animation is playing.
   *
   * Setting this property to a different value will change the current animation.
   * The player's pose and the progress of the new animation will be reset before playing.
   *
   * Setting this property to `null` will stop the current animation and reset the player's pose.
   */
  get animation() {
    return this._animation;
  }
  set animation(e) {
    this._animation !== e && (this.playerObject.resetJoints(), this.playerObject.position.set(0, 0, 0), this.playerObject.rotation.set(0, 0, 0), this._nameTag && (this._nameTag.position.y = this.nameTagYOffset), this.clock.stop(), this.clock.autoStart = !0), e !== null && (e.progress = 0), this._animation = e;
  }
  /**
   * The name tag to display above the player, or `null` if there is none.
   *
   * When setting this property to a `string` value, a {@link NameTagObject}
   * will be automatically created with default options.
   *
   * @example
   * ```
   * skinViewer.nameTag = "hello";
   * skinViewer.nameTag = new NameTagObject("hello", { textStyle: "yellow" });
   * skinViewer.nameTag = null;
   * ```
   */
  get nameTag() {
    return this._nameTag;
  }
  set nameTag(e) {
    this._nameTag !== null && this.playerWrapper.remove(this._nameTag), e !== null && (e instanceof qt || (e = new Mp(e)), this.playerWrapper.add(e), this.nameTagYOffset = this.playerObject.ears.visible ? 25 : 20, e.position.y = this.nameTagYOffset), this._nameTag = e;
  }
}
const yl = /* @__PURE__ */ Object.freeze(/* @__PURE__ */ Object.defineProperty({
  __proto__: null,
  BodyPart: wi,
  CapeObject: mp,
  CrouchAnimation: jw,
  EarsObject: _p,
  ElytraObject: gp,
  FlyingAnimation: Vw,
  FunctionAnimation: Bw,
  HitAnimation: Xw,
  IdleAnimation: zw,
  NameTagObject: Mp,
  PlayerAnimation: Xn,
  PlayerObject: vp,
  RunningAnimation: Gw,
  SkinObject: pp,
  SkinViewer: qw,
  SwimAnimation: $w,
  WalkingAnimation: Hw,
  WaveAnimation: Ww
}, Symbol.toStringTag, { value: "Module" }));
var Yw = { trailer: 59 };
function bp(n = 256) {
  let e = 0, t = new Uint8Array(n);
  return { get buffer() {
    return t.buffer;
  }, reset() {
    e = 0;
  }, bytesView() {
    return t.subarray(0, e);
  }, bytes() {
    return t.slice(0, e);
  }, writeByte(s) {
    i(e + 1), t[e] = s, e++;
  }, writeBytes(s, r = 0, o = s.length) {
    i(e + o);
    for (let a = 0; a < o; a++) t[e++] = s[a + r];
  }, writeBytesView(s, r = 0, o = s.byteLength) {
    i(e + o), t.set(s.subarray(r, r + o), e), e += o;
  } };
  function i(s) {
    var r = t.length;
    if (r >= s) return;
    var o = 1024 * 1024;
    s = Math.max(s, r * (r < o ? 2 : 1.125) >>> 0), r != 0 && (s = Math.max(s, 256));
    let a = t;
    t = new Uint8Array(s), e > 0 && t.set(a.subarray(0, e), 0);
  }
}
var Ml = 12, eh = 5003, Kw = [0, 1, 3, 7, 15, 31, 63, 127, 255, 511, 1023, 2047, 4095, 8191, 16383, 32767, 65535];
function Zw(n, e, t, i, s = bp(512), r = new Uint8Array(256), o = new Int32Array(eh), a = new Int32Array(eh)) {
  let l = o.length, c = Math.max(2, i);
  r.fill(0), a.fill(0), o.fill(-1);
  let u = 0, f = 0, h = c + 1, m = h, x = !1, _ = m, d = (1 << _) - 1, p = 1 << h - 1, y = p + 1, g = p + 2, T = 0, P = t[0], D = 0;
  for (let S = l; S < 65536; S *= 2) ++D;
  D = 8 - D, s.writeByte(c), G(p);
  let A = t.length;
  for (let S = 1; S < A; S++)
    e: {
      let w = t[S], j = (w << Ml) + P, K = w << D ^ P;
      if (o[K] === j) {
        P = a[K];
        break e;
      }
      let F = K === 0 ? 1 : l - K;
      for (; o[K] >= 0; ) if (K -= F, K < 0 && (K += l), o[K] === j) {
        P = a[K];
        break e;
      }
      G(P), P = w, g < 1 << Ml ? (a[K] = g++, o[K] = j) : (o.fill(-1), g = p + 2, x = !0, G(p));
    }
  return G(P), G(y), s.writeByte(0), s.bytesView();
  function G(S) {
    for (u &= Kw[f], f > 0 ? u |= S << f : u = S, f += _; f >= 8; ) r[T++] = u & 255, T >= 254 && (s.writeByte(T), s.writeBytesView(r, 0, T), T = 0), u >>= 8, f -= 8;
    if ((g > d || x) && (x ? (_ = m, d = (1 << _) - 1, x = !1) : (++_, d = _ === Ml ? 1 << _ : (1 << _) - 1)), S == y) {
      for (; f > 0; ) r[T++] = u & 255, T >= 254 && (s.writeByte(T), s.writeBytesView(r, 0, T), T = 0), u >>= 8, f -= 8;
      T > 0 && (s.writeByte(T), s.writeBytesView(r, 0, T), T = 0);
    }
  }
}
var Jw = Zw;
function Sp(n, e, t) {
  return n << 8 & 63488 | e << 2 & 992 | t >> 3;
}
function Ep(n, e, t, i) {
  return n >> 4 | e & 240 | (t & 240) << 4 | (i & 240) << 8;
}
function Tp(n, e, t) {
  return n >> 4 << 8 | e & 240 | t >> 4;
}
function Ta(n, e, t) {
  return n < e ? e : n > t ? t : n;
}
function Ia(n) {
  return n * n;
}
function th(n, e, t) {
  var i = 0, s = 1e100;
  let r = n[e], o = r.cnt;
  r.ac;
  let a = r.rc, l = r.gc, c = r.bc;
  for (var u = r.fw; u != 0; u = n[u].fw) {
    let h = n[u], m = h.cnt, x = o * m / (o + m);
    if (!(x >= s)) {
      var f = 0;
      f += x * Ia(h.rc - a), !(f >= s) && (f += x * Ia(h.gc - l), !(f >= s) && (f += x * Ia(h.bc - c), !(f >= s) && (s = f, i = u)));
    }
  }
  r.err = s, r.nn = i;
}
function bl() {
  return { ac: 0, rc: 0, gc: 0, bc: 0, cnt: 0, nn: 0, fw: 0, bk: 0, tm: 0, mtm: 0, err: 0 };
}
function Qw(n, e) {
  let t = e === "rgb444" ? 4096 : 65536, i = new Array(t), s = n.length;
  if (e === "rgba4444") for (let r = 0; r < s; ++r) {
    let o = n[r], a = o >> 24 & 255, l = o >> 16 & 255, c = o >> 8 & 255, u = o & 255, f = Ep(u, c, l, a), h = f in i ? i[f] : i[f] = bl();
    h.rc += u, h.gc += c, h.bc += l, h.ac += a, h.cnt++;
  }
  else if (e === "rgb444") for (let r = 0; r < s; ++r) {
    let o = n[r], a = o >> 16 & 255, l = o >> 8 & 255, c = o & 255, u = Tp(c, l, a), f = u in i ? i[u] : i[u] = bl();
    f.rc += c, f.gc += l, f.bc += a, f.cnt++;
  }
  else for (let r = 0; r < s; ++r) {
    let o = n[r], a = o >> 16 & 255, l = o >> 8 & 255, c = o & 255, u = Sp(c, l, a), f = u in i ? i[u] : i[u] = bl();
    f.rc += c, f.gc += l, f.bc += a, f.cnt++;
  }
  return i;
}
function eR(n, e, t = {}) {
  let { format: i = "rgb565", clearAlpha: s = !0, clearAlphaColor: r = 0, clearAlphaThreshold: o = 0, oneBitAlpha: a = !1 } = t;
  if (!n || !n.buffer) throw new Error("quantize() expected RGBA Uint8Array data");
  if (!(n instanceof Uint8Array) && !(n instanceof Uint8ClampedArray)) throw new Error("quantize() expected RGBA Uint8Array data");
  let l = new Uint32Array(n.buffer), c = t.useSqrt !== !1, u = i === "rgba4444", f = Qw(l, i), h = f.length, m = h - 1, x = new Uint32Array(h + 1);
  for (var _ = 0, d = 0; d < h; ++d) {
    let V = f[d];
    if (V != null) {
      var p = 1 / V.cnt;
      u && (V.ac *= p), V.rc *= p, V.gc *= p, V.bc *= p, f[_++] = V;
    }
  }
  Ia(e) / _ < 0.022 && (c = !1);
  for (var d = 0; d < _ - 1; ++d) f[d].fw = d + 1, f[d + 1].bk = d, c && (f[d].cnt = Math.sqrt(f[d].cnt));
  c && (f[d].cnt = Math.sqrt(f[d].cnt));
  var y, g, T;
  for (d = 0; d < _; ++d) {
    th(f, d);
    var P = f[d].err;
    for (g = ++x[0]; g > 1 && (T = g >> 1, !(f[y = x[T]].err <= P)); g = T) x[g] = y;
    x[g] = d;
  }
  var D = _ - e;
  for (d = 0; d < D; ) {
    for (var A; ; ) {
      var G = x[1];
      if (A = f[G], A.tm >= A.mtm && f[A.nn].mtm <= A.tm) break;
      A.mtm == m ? G = x[1] = x[x[0]--] : (th(f, G), A.tm = d);
      var P = f[G].err;
      for (g = 1; (T = g + g) <= x[0] && (T < x[0] && f[x[T]].err > f[x[T + 1]].err && T++, !(P <= f[y = x[T]].err)); g = T) x[g] = y;
      x[g] = G;
    }
    var S = f[A.nn], w = A.cnt, j = S.cnt, p = 1 / (w + j);
    u && (A.ac = p * (w * A.ac + j * S.ac)), A.rc = p * (w * A.rc + j * S.rc), A.gc = p * (w * A.gc + j * S.gc), A.bc = p * (w * A.bc + j * S.bc), A.cnt += S.cnt, A.mtm = ++d, f[S.bk].fw = S.fw, f[S.fw].bk = S.bk, S.mtm = m;
  }
  let K = [];
  var F = 0;
  for (d = 0; ; ++F) {
    let V = Ta(Math.round(f[d].rc), 0, 255), X = Ta(Math.round(f[d].gc), 0, 255), oe = Ta(Math.round(f[d].bc), 0, 255), W = 255;
    u && (W = Ta(Math.round(f[d].ac), 0, 255), a && (W = W <= (typeof a == "number" ? a : 127) ? 0 : 255), s && W <= o && (V = X = oe = r, W = 0));
    let Z = u ? [V, X, oe, W] : [V, X, oe];
    if (tR(K, Z) || K.push(Z), (d = f[d].fw) == 0) break;
  }
  return K;
}
function tR(n, e) {
  for (let t = 0; t < n.length; t++) {
    let i = n[t], s = i[0] === e[0] && i[1] === e[1] && i[2] === e[2], r = i.length >= 4 && e.length >= 4 ? i[3] === e[3] : !0;
    if (s && r) return !0;
  }
  return !1;
}
function nR(n, e, t = "rgb565") {
  if (!n || !n.buffer) throw new Error("quantize() expected RGBA Uint8Array data");
  if (!(n instanceof Uint8Array) && !(n instanceof Uint8ClampedArray)) throw new Error("quantize() expected RGBA Uint8Array data");
  if (e.length > 256) throw new Error("applyPalette() only works with 256 colors or less");
  let i = new Uint32Array(n.buffer), s = i.length, r = t === "rgb444" ? 4096 : 65536, o = new Uint8Array(s), a = new Array(r);
  if (t === "rgba4444") for (let l = 0; l < s; l++) {
    let c = i[l], u = c >> 24 & 255, f = c >> 16 & 255, h = c >> 8 & 255, m = c & 255, x = Ep(m, h, f, u), _ = x in a ? a[x] : a[x] = iR(m, h, f, u, e);
    o[l] = _;
  }
  else {
    let l = t === "rgb444" ? Tp : Sp;
    for (let c = 0; c < s; c++) {
      let u = i[c], f = u >> 16 & 255, h = u >> 8 & 255, m = u & 255, x = l(m, h, f), _ = x in a ? a[x] : a[x] = sR(m, h, f, e);
      o[c] = _;
    }
  }
  return o;
}
function iR(n, e, t, i, s) {
  let r = 0, o = 1e100;
  for (let a = 0; a < s.length; a++) {
    let l = s[a], c = l[3], u = ts(c - i);
    if (u > o) continue;
    let f = l[0];
    if (u += ts(f - n), u > o) continue;
    let h = l[1];
    if (u += ts(h - e), u > o) continue;
    let m = l[2];
    u += ts(m - t), !(u > o) && (o = u, r = a);
  }
  return r;
}
function sR(n, e, t, i) {
  let s = 0, r = 1e100;
  for (let o = 0; o < i.length; o++) {
    let a = i[o], l = a[0], c = ts(l - n);
    if (c > r) continue;
    let u = a[1];
    if (c += ts(u - e), c > r) continue;
    let f = a[2];
    c += ts(f - t), !(c > r) && (r = c, s = o);
  }
  return s;
}
function ts(n) {
  return n * n;
}
function rR(n = {}) {
  let { initialCapacity: e = 4096, auto: t = !0 } = n, i = bp(e), s = 5003, r = new Uint8Array(256), o = new Int32Array(s), a = new Int32Array(s), l = !1;
  return { reset() {
    i.reset(), l = !1;
  }, finish() {
    i.writeByte(Yw.trailer);
  }, bytes() {
    return i.bytes();
  }, bytesView() {
    return i.bytesView();
  }, get buffer() {
    return i.buffer;
  }, get stream() {
    return i;
  }, writeHeader: c, writeFrame(u, f, h, m = {}) {
    let { transparent: x = !1, transparentIndex: _ = 0, delay: d = 0, palette: p = null, repeat: y = 0, colorDepth: g = 8, dispose: T = -1 } = m, P = !1;
    if (t ? l || (P = !0, c(), l = !0) : P = !!m.first, f = Math.max(0, Math.floor(f)), h = Math.max(0, Math.floor(h)), P) {
      if (!p) throw new Error("First frame must include a { palette } option");
      oR(i, f, h, p, g), nh(i, p), y >= 0 && lR(i, y);
    }
    let D = Math.round(d / 10);
    aR(i, T, D, x, _);
    let A = !!p && !P;
    cR(i, f, h, A ? p : null), A && nh(i, p), uR(i, u, f, h, g, r, o, a);
  } };
  function c() {
    Ap(i, "GIF89a");
  }
}
function aR(n, e, t, i, s) {
  n.writeByte(33), n.writeByte(249), n.writeByte(4), s < 0 && (s = 0, i = !1);
  var r, o;
  i ? (r = 1, o = 2) : (r = 0, o = 0), e >= 0 && (o = e & 7), o <<= 2, n.writeByte(0 | o | 0 | r), Di(n, t), n.writeByte(s || 0), n.writeByte(0);
}
function oR(n, e, t, i, s = 8) {
  let r = 1, o = 0, a = Ec(i.length) - 1, l = r << 7 | s - 1 << 4 | o << 3 | a;
  Di(n, e), Di(n, t), n.writeBytes([l, 0, 0]);
}
function lR(n, e) {
  n.writeByte(33), n.writeByte(255), n.writeByte(11), Ap(n, "NETSCAPE2.0"), n.writeByte(3), n.writeByte(1), Di(n, e), n.writeByte(0);
}
function nh(n, e) {
  let t = 1 << Ec(e.length);
  for (let i = 0; i < t; i++) {
    let s = [0, 0, 0];
    i < e.length && (s = e[i]), n.writeByte(s[0]), n.writeByte(s[1]), n.writeByte(s[2]);
  }
}
function cR(n, e, t, i) {
  if (n.writeByte(44), Di(n, 0), Di(n, 0), Di(n, e), Di(n, t), i) {
    let s = 0, r = 0, o = Ec(i.length) - 1;
    n.writeByte(128 | s | r | 0 | o);
  } else n.writeByte(0);
}
function uR(n, e, t, i, s = 8, r, o, a) {
  Jw(t, i, e, s, n, r, o, a);
}
function Di(n, e) {
  n.writeByte(e & 255), n.writeByte(e >> 8 & 255);
}
function Ap(n, e) {
  for (var t = 0; t < e.length; t++) n.writeByte(e.charCodeAt(t));
}
function Ec(n) {
  return Math.max(Math.ceil(Math.log2(n)), 1);
}
const fR = /* @__PURE__ */ Object.freeze(/* @__PURE__ */ Object.defineProperty({
  __proto__: null,
  GIFEncoder: rR,
  applyPalette: nR,
  quantize: eR
}, Symbol.toStringTag, { value: "Module" }));
export {
  hR as mountBjPortal
};
