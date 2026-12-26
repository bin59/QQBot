/**
* @vue/shared v3.5.43
* (c) 2018-present Yuxi (Evan) You and Vue contributors
* @license MIT
**/
// @__NO_SIDE_EFFECTS__
function sc(n) {
  const e = /* @__PURE__ */ Object.create(null);
  for (const t of n.split(",")) e[t] = 1;
  return (t) => t in e;
}
const _t = {}, os = [], Xn = () => {
}, uh = () => !1, to = (n) => n.charCodeAt(0) === 111 && n.charCodeAt(1) === 110 && // uppercase letter
(n.charCodeAt(2) > 122 || n.charCodeAt(2) < 97), no = (n) => n.startsWith("onUpdate:"), Gt = Object.assign, rc = (n, e) => {
  const t = n.indexOf(e);
  t > -1 && n.splice(t, 1);
}, Op = Object.prototype.hasOwnProperty, dt = (n, e) => Op.call(n, e), je = Array.isArray, Hi = (n) => Yr(n) === "[object Map]", xi = (n) => Yr(n) === "[object Set]", Nc = (n) => Yr(n) === "[object Date]", Je = (n) => typeof n == "function", At = (n) => typeof n == "string", $n = (n) => typeof n == "symbol", mt = (n) => n !== null && typeof n == "object", fh = (n) => (mt(n) || Je(n)) && Je(n.then) && Je(n.catch), hh = Object.prototype.toString, Yr = (n) => hh.call(n), Np = (n) => Yr(n).slice(8, -1), dh = (n) => Yr(n) === "[object Object]", ac = (n) => At(n) && n !== "NaN" && n[0] !== "-" && "" + parseInt(n, 10) === n, Pr = /* @__PURE__ */ sc(
  // the leading comma is intentional so empty string "" is also included
  ",key,ref,ref_for,ref_key,onVnodeBeforeMount,onVnodeMounted,onVnodeBeforeUpdate,onVnodeUpdated,onVnodeBeforeUnmount,onVnodeUnmounted"
), io = (n) => {
  const e = /* @__PURE__ */ Object.create(null);
  return ((t) => e[t] || (e[t] = n(t)));
}, Fp = /-\w/g, rn = io(
  (n) => n.replace(Fp, (e) => e.slice(1).toUpperCase())
), kp = /\B([A-Z])/g, $i = io(
  (n) => n.replace(kp, "-$1").toLowerCase()
), so = io((n) => n.charAt(0).toUpperCase() + n.slice(1)), Ro = io(
  (n) => n ? `on${so(n)}` : ""
), Wn = (n, e) => !Object.is(n, e), Ia = (n, ...e) => {
  for (let t = 0; t < n.length; t++)
    n[t](...e);
}, ph = (n, e, t, i = !1) => {
  Object.defineProperty(n, e, {
    configurable: !0,
    enumerable: !1,
    writable: i,
    value: t
  });
}, ro = (n) => {
  const e = parseFloat(n);
  return isNaN(e) ? n : e;
};
let Fc;
const ao = () => Fc || (Fc = typeof globalThis < "u" ? globalThis : typeof self < "u" ? self : typeof window < "u" ? window : typeof global < "u" ? global : {});
function $t(n) {
  if (je(n)) {
    const e = {};
    for (let t = 0; t < n.length; t++) {
      const i = n[t], s = At(i) ? Gp(i) : $t(i);
      if (s)
        for (const r in s)
          e[r] = s[r];
    }
    return e;
  } else if (At(n) || mt(n))
    return n;
}
const Bp = /;(?![^(]*\))/g, zp = /:([^]+)/, Hp = /"(?:[^"\\]|\\[^])*"|'(?:[^'\\]|\\[^])*'|\\[^]|\/\*[^]*?\*\//g;
function Gp(n) {
  const e = {};
  return n.replace(Hp, (t) => t.startsWith("/*") ? "" : t).split(Bp).forEach((t) => {
    if (t) {
      const i = t.split(zp);
      i.length > 1 && (e[i[0].trim()] = i[1].trim());
    }
  }), e;
}
function ut(n) {
  let e = "";
  if (At(n))
    e = n;
  else if (je(n))
    for (let t = 0; t < n.length; t++) {
      const i = ut(n[t]);
      i && (e += i + " ");
    }
  else if (mt(n))
    for (const t in n)
      n[t] && (e += t + " ");
  return e.trim();
}
const Vp = "itemscope,allowfullscreen,formnovalidate,ismap,nomodule,novalidate,readonly", Wp = /* @__PURE__ */ sc(Vp);
function mh(n) {
  return !!n || n === "";
}
function jp(n, e, t) {
  if (n.length !== e.length) return !1;
  let i = !0;
  for (let s = 0; i && s < n.length; s++)
    i = yi(n[s], e[s], t);
  return i;
}
function kc(n, e, t) {
  if (n.size !== e.size) return !1;
  const i = Array.from(e), s = new Uint8Array(i.length);
  for (const r of n) {
    let o = -1;
    for (let a = 0; a < i.length; a++)
      if (!s[a] && yi(r, i[a], t)) {
        o = a;
        break;
      }
    if (o < 0) return !1;
    s[o] = 1;
  }
  return !0;
}
function Xp(n, e, t) {
  let i = Hi(n), s = Hi(e);
  if (i || s || (i = xi(n), s = xi(e), i || s))
    return i && s ? kc(n, e, t) : !1;
  const r = Object.keys(n).length, o = Object.keys(e).length;
  if (r !== o)
    return !1;
  for (const a in n) {
    const l = n.hasOwnProperty(a), c = e.hasOwnProperty(a);
    if (l && !c || !l && c || !yi(n[a], e[a], t))
      return !1;
  }
  return String(n) === String(e);
}
function Bc(n, e, t, i) {
  t || (t = [/* @__PURE__ */ new Map(), /* @__PURE__ */ new Map()]);
  const [s, r] = t;
  if (s.has(n) || r.has(e))
    return s.get(n) === e && r.get(e) === n;
  s.set(n, e), r.set(e, n);
  const o = i(n, e, t);
  return s.delete(n), r.delete(e), o;
}
function yi(n, e, t) {
  if (n === e) return !0;
  let i = Nc(n), s = Nc(e);
  return i || s ? i && s ? n.getTime() === e.getTime() : !1 : (i = $n(n), s = $n(e), i || s ? n === e : (i = je(n), s = je(e), i || s ? i && s ? Bc(n, e, t, jp) : !1 : (i = mt(n), s = mt(e), i || s ? !i || !s ? !1 : Bc(n, e, t, Xp) : String(n) === String(e))));
}
function oc(n, e) {
  return n.findIndex((t) => yi(t, e));
}
const gh = (n) => !!(n && n.__v_isRef === !0), Z = (n) => At(n) ? n : n == null ? "" : je(n) || mt(n) && (n.toString === hh || !Je(n.toString)) ? gh(n) ? Z(n.value) : JSON.stringify(n, _h, 2) : String(n), _h = (n, e) => gh(e) ? _h(n, e.value) : Hi(e) ? {
  [`Map(${e.size})`]: [...e.entries()].reduce(
    (t, [i, s], r) => (t[Co(i, r) + " =>"] = s, t),
    {}
  )
} : xi(e) ? {
  [`Set(${e.size})`]: [...e.values()].map((t) => Co(t))
} : $n(e) ? Co(e) : mt(e) && !je(e) && !dh(e) ? String(e) : e, Co = (n, e = "") => {
  var t;
  return (
    // Symbol.description in es2019+ so we need to cast here to pass
    // the lib: es2016 check
    $n(n) ? `Symbol(${(t = n.description) != null ? t : e})` : n
  );
};
/**
* @vue/reactivity v3.5.43
* (c) 2018-present Yuxi (Evan) You and Vue contributors
* @license MIT
**/
let Bt;
class $p {
  // TODO isolatedDeclarations "__v_skip"
  constructor(e = !1) {
    this.detached = e, this._active = !0, this._on = 0, this.effects = [], this.cleanups = [], this._isPaused = !1, this._warnOnRun = !0, this.__v_skip = !0, !e && Bt && (Bt.active ? (this.parent = Bt, this.index = (Bt.scopes || (Bt.scopes = [])).push(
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
      const t = Bt;
      try {
        return Bt = this, e();
      } finally {
        Bt = t;
      }
    }
  }
  /**
   * This should only be called on non-detached scopes
   * @internal
   */
  on() {
    ++this._on === 1 && (this.prevScope = Bt, Bt = this);
  }
  /**
   * This should only be called on non-detached scopes
   * @internal
   */
  off() {
    if (this._on > 0 && --this._on === 0) {
      if (Bt === this)
        Bt = this.prevScope;
      else {
        let e = Bt;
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
function qp() {
  return Bt;
}
let vt;
const Po = /* @__PURE__ */ new WeakSet();
class vh {
  constructor(e) {
    this.fn = e, this.deps = void 0, this.depsTail = void 0, this.flags = 5, this.next = void 0, this.cleanup = void 0, this.scheduler = void 0, Bt && (Bt.active ? Bt.effects.push(this) : this.flags &= -2);
  }
  pause() {
    this.flags |= 64;
  }
  resume() {
    this.flags & 64 && (this.flags &= -65, Po.has(this) && (Po.delete(this), this.trigger()));
  }
  /**
   * @internal
   */
  notify() {
    this.flags & 2 && !(this.flags & 32) || this.flags & 8 || yh(this);
  }
  run() {
    if (!(this.flags & 1))
      return this.fn();
    this.flags |= 2, zc(this), Mh(this);
    const e = vt, t = Un;
    vt = this, Un = !0;
    try {
      return this.fn();
    } finally {
      bh(this), vt = e, Un = t, this.flags &= -3;
    }
  }
  stop() {
    if (this.flags & 1) {
      for (let e = this.deps; e; e = e.nextDep)
        uc(e);
      this.deps = this.depsTail = void 0, zc(this), this.onStop && this.onStop(), this.flags &= -2;
    }
  }
  trigger() {
    this.flags & 64 ? Po.add(this) : this.scheduler ? this.scheduler() : this.runIfDirty();
  }
  /**
   * @internal
   */
  runIfDirty() {
    Ll(this) && this.run();
  }
  get dirty() {
    return Ll(this);
  }
}
let xh = 0, Lr, Dr;
function yh(n, e = !1) {
  if (n.flags |= 8, e) {
    n.next = Dr, Dr = n;
    return;
  }
  n.next = Lr, Lr = n;
}
function lc() {
  xh++;
}
function cc() {
  if (--xh > 0)
    return;
  if (Dr) {
    let e = Dr;
    for (Dr = void 0; e; ) {
      const t = e.next;
      e.next = void 0, e.flags &= -9, e = t;
    }
  }
  let n;
  for (; Lr; ) {
    let e = Lr;
    for (Lr = void 0; e; ) {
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
function Mh(n) {
  for (let e = n.deps; e; e = e.nextDep)
    e.version = -1, e.prevActiveLink = e.dep.activeLink, e.dep.activeLink = e;
}
function bh(n) {
  let e, t = n.depsTail, i = t;
  for (; i; ) {
    const s = i.prevDep;
    i.version === -1 ? (i === t && (t = s), uc(i), Yp(i)) : e = i, i.dep.activeLink = i.prevActiveLink, i.prevActiveLink = void 0, i = s;
  }
  n.deps = e, n.depsTail = t;
}
function Ll(n) {
  for (let e = n.deps; e; e = e.nextDep)
    if (e.dep.version !== e.version || e.dep.computed && (Sh(e.dep.computed) || e.dep.version !== e.version))
      return !0;
  return !!n._dirty;
}
function Sh(n) {
  if (n.flags & 4 && !(n.flags & 16) || (n.flags &= -17, n.globalVersion === kr) || (n.globalVersion = kr, !n.isSSR && n.flags & 128 && (!n.deps && !n._dirty || !Ll(n))))
    return;
  n.flags |= 2;
  const e = n.dep, t = vt, i = Un;
  vt = n, Un = !0;
  try {
    Mh(n);
    const s = n.fn(n._value);
    (e.version === 0 || Wn(s, n._value)) && (n.flags |= 128, n._value = s, e.version++);
  } catch (s) {
    throw e.version++, s;
  } finally {
    vt = t, Un = i, bh(n), n.flags &= -3;
  }
}
function uc(n, e = !1) {
  const { dep: t, prevSub: i, nextSub: s } = n;
  if (i && (i.nextSub = s, n.prevSub = void 0), s && (s.prevSub = i, n.nextSub = void 0), t.subs === n && (t.subs = i, !i && t.computed)) {
    t.computed.flags &= -5;
    for (let r = t.computed.deps; r; r = r.nextDep)
      uc(r, !0);
  }
  !e && !--t.sc && t.map && t.map.delete(t.key);
}
function Yp(n) {
  const { prevDep: e, nextDep: t } = n;
  e && (e.nextDep = t, n.prevDep = void 0), t && (t.prevDep = e, n.nextDep = void 0);
}
let Un = !0;
const Eh = [];
function Mi() {
  Eh.push(Un), Un = !1;
}
function bi() {
  const n = Eh.pop();
  Un = n === void 0 ? !0 : n;
}
function zc(n) {
  const { cleanup: e } = n;
  if (n.cleanup = void 0, e) {
    const t = vt;
    vt = void 0;
    try {
      e();
    } finally {
      vt = t;
    }
  }
}
let kr = 0;
class Kp {
  constructor(e, t) {
    this.sub = e, this.dep = t, this.version = t.version, this.nextDep = this.prevDep = this.nextSub = this.prevSub = this.prevActiveLink = void 0;
  }
}
class fc {
  // TODO isolatedDeclarations "__v_skip"
  constructor(e) {
    this.computed = e, this.version = 0, this.activeLink = void 0, this.subs = void 0, this.map = void 0, this.key = void 0, this.sc = 0, this.__v_skip = !0;
  }
  track(e) {
    if (!vt || !Un || vt === this.computed)
      return;
    let t = this.activeLink;
    if (t === void 0 || t.sub !== vt)
      t = this.activeLink = new Kp(vt, this), vt.deps ? (t.prevDep = vt.depsTail, vt.depsTail.nextDep = t, vt.depsTail = t) : vt.deps = vt.depsTail = t, Th(t);
    else if (t.version === -1 && (t.version = this.version, t.nextDep)) {
      const i = t.nextDep;
      i.prevDep = t.prevDep, t.prevDep && (t.prevDep.nextDep = i), t.prevDep = vt.depsTail, t.nextDep = void 0, vt.depsTail.nextDep = t, vt.depsTail = t, vt.deps === t && (vt.deps = i);
    }
    return t;
  }
  trigger(e) {
    this.version++, kr++, this.notify(e);
  }
  notify(e) {
    lc();
    try {
      for (let t = this.subs; t; t = t.prevSub)
        t.sub.notify() && t.sub.dep.notify();
    } finally {
      cc();
    }
  }
}
function Th(n) {
  if (n.dep.sc++, n.sub.flags & 4) {
    const e = n.dep.computed;
    if (e && !n.dep.subs) {
      e.flags |= 20;
      for (let i = e.deps; i; i = i.nextDep)
        Th(i);
    }
    const t = n.dep.subs;
    t !== n && (n.prevSub = t, t && (t.nextSub = n)), n.dep.subs = n;
  }
}
const Dl = /* @__PURE__ */ new WeakMap(), us = /* @__PURE__ */ Symbol(
  ""
), Il = /* @__PURE__ */ Symbol(
  ""
), Br = /* @__PURE__ */ Symbol(
  ""
);
function jt(n, e, t) {
  if (Un && vt) {
    let i = Dl.get(n);
    i || Dl.set(n, i = /* @__PURE__ */ new Map());
    let s = i.get(t);
    s || (i.set(t, s = new fc()), s.map = i, s.key = t), s.track();
  }
}
function fi(n, e, t, i, s, r) {
  const o = Dl.get(n);
  if (!o) {
    kr++;
    return;
  }
  const a = (l) => {
    l && l.trigger();
  };
  if (lc(), e === "clear")
    o.forEach(a);
  else {
    const l = je(n), c = l && ac(t);
    if (l && t === "length") {
      const u = Number(i);
      o.forEach((f, h) => {
        (h === "length" || h === Br || !$n(h) && h >= u) && a(f);
      });
    } else
      switch ((t !== void 0 || o.has(void 0)) && a(o.get(t)), c && a(o.get(Br)), e) {
        case "add":
          l ? c && a(o.get("length")) : (a(o.get(us)), Hi(n) && a(o.get(Il)));
          break;
        case "delete":
          l || (a(o.get(us)), Hi(n) && a(o.get(Il)));
          break;
        case "set":
          Hi(n) && a(o.get(us));
          break;
      }
  }
  cc();
}
function xs(n) {
  const e = /* @__PURE__ */ ht(n);
  return e === n || (jt(e, "iterate", Br), /* @__PURE__ */ wn(n)) ? e : /* @__PURE__ */ qn(n) ? /* @__PURE__ */ Gi(n) ? e.map((t) => Xi(Rn(t))) : e.map(Xi) : e.map(Rn);
}
function oo(n) {
  return jt(n = /* @__PURE__ */ ht(n), "iterate", Br), n;
}
function Hn(n, e) {
  return /* @__PURE__ */ qn(n) ? Xi(/* @__PURE__ */ Gi(n) ? Rn(e) : e) : Rn(e);
}
const Zp = {
  __proto__: null,
  [Symbol.iterator]() {
    return Lo(this, Symbol.iterator, (n) => Hn(this, n));
  },
  concat(...n) {
    return xs(this).concat(
      ...n.map((e) => je(e) ? xs(e) : e)
    );
  },
  entries() {
    return Lo(this, "entries", (n) => (n[1] = Hn(this, n[1]), n));
  },
  every(n, e) {
    return ei(this, "every", n, e, void 0, arguments);
  },
  filter(n, e) {
    return ei(
      this,
      "filter",
      n,
      e,
      (t) => t.map((i) => Hn(this, i)),
      arguments
    );
  },
  find(n, e) {
    return ei(
      this,
      "find",
      n,
      e,
      (t) => Hn(this, t),
      arguments
    );
  },
  findIndex(n, e) {
    return ei(this, "findIndex", n, e, void 0, arguments);
  },
  findLast(n, e) {
    return ei(
      this,
      "findLast",
      n,
      e,
      (t) => Hn(this, t),
      arguments
    );
  },
  findLastIndex(n, e) {
    return ei(this, "findLastIndex", n, e, void 0, arguments);
  },
  // flat, flatMap could benefit from ARRAY_ITERATE but are not straight-forward to implement
  forEach(n, e) {
    return ei(this, "forEach", n, e, void 0, arguments);
  },
  includes(...n) {
    return Do(this, "includes", n);
  },
  indexOf(...n) {
    return Do(this, "indexOf", n);
  },
  join(n) {
    return xs(this).join(n);
  },
  // keys() iterator only reads `length`, no optimization required
  lastIndexOf(...n) {
    return Do(this, "lastIndexOf", n);
  },
  map(n, e) {
    return ei(this, "map", n, e, void 0, arguments);
  },
  pop() {
    return pr(this, "pop");
  },
  push(...n) {
    return pr(this, "push", n);
  },
  reduce(n, ...e) {
    return Hc(this, "reduce", n, e);
  },
  reduceRight(n, ...e) {
    return Hc(this, "reduceRight", n, e);
  },
  shift() {
    return pr(this, "shift");
  },
  // slice could use ARRAY_ITERATE but also seems to beg for range tracking
  some(n, e) {
    return ei(this, "some", n, e, void 0, arguments);
  },
  splice(...n) {
    return pr(this, "splice", n);
  },
  toReversed() {
    return xs(this).toReversed();
  },
  toSorted(n) {
    return xs(this).toSorted(n);
  },
  toSpliced(...n) {
    return xs(this).toSpliced(...n);
  },
  unshift(...n) {
    return pr(this, "unshift", n);
  },
  values() {
    return Lo(this, "values", (n) => Hn(this, n));
  }
};
function Lo(n, e, t) {
  const i = oo(n), s = i[e]();
  return i !== n && !/* @__PURE__ */ wn(n) && (s._next = s.next, s.next = () => {
    const r = s._next();
    return r.done || (r.value = t(r.value)), r;
  }), s;
}
const Jp = Array.prototype;
function ei(n, e, t, i, s, r) {
  const o = oo(n), a = o !== n && !/* @__PURE__ */ wn(n), l = o[e];
  if (l !== Jp[e]) {
    const f = l.apply(n, r);
    return a ? Rn(f) : f;
  }
  let c = t;
  o !== n && (a ? c = function(f, h) {
    return t.call(this, Hn(n, f), h, n);
  } : t.length > 2 && (c = function(f, h) {
    return t.call(this, f, h, n);
  }));
  const u = l.call(o, c, i);
  return a && s ? s(u) : u;
}
function Hc(n, e, t, i) {
  const s = oo(n), r = s !== n && !/* @__PURE__ */ wn(n);
  let o = t, a = !1;
  s !== n && (r ? (a = i.length === 0, o = function(c, u, f) {
    return a && (a = !1, c = Hn(n, c)), t.call(this, c, Hn(n, u), f, n);
  }) : t.length > 3 && (o = function(c, u, f) {
    return t.call(this, c, u, f, n);
  }));
  const l = s[e](o, ...i);
  return a ? Hn(n, l) : l;
}
function Do(n, e, t) {
  const i = /* @__PURE__ */ ht(n);
  jt(i, "iterate", Br);
  const s = i[e](...t);
  return (s === -1 || s === !1) && /* @__PURE__ */ pc(t[0]) ? (t[0] = /* @__PURE__ */ ht(t[0]), i[e](...t)) : s;
}
function pr(n, e, t = []) {
  Mi(), lc();
  const i = (/* @__PURE__ */ ht(n))[e].apply(n, t);
  return cc(), bi(), i;
}
const Qp = /* @__PURE__ */ sc("__proto__,__v_isRef,__isVue"), Ah = new Set(
  /* @__PURE__ */ Object.getOwnPropertyNames(Symbol).filter((n) => n !== "arguments" && n !== "caller").map((n) => Symbol[n]).filter($n)
);
function em(n) {
  $n(n) || (n = String(n));
  const e = /* @__PURE__ */ ht(this);
  return jt(e, "has", n), e.hasOwnProperty(n);
}
class wh {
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
      return i === (s ? r ? um : Lh : r ? Ph : Ch).get(e) || // receiver is not the reactive proxy, but has the same prototype
      // this means the receiver is a user proxy of the reactive proxy
      Object.getPrototypeOf(e) === Object.getPrototypeOf(i) ? e : void 0;
    const o = je(e);
    if (!s) {
      let l;
      if (o && (l = Zp[t]))
        return l;
      if (t === "hasOwnProperty")
        return em;
    }
    const a = Reflect.get(
      e,
      t,
      // if this is a proxy wrapping a ref, return methods using the raw ref
      // as receiver so that we don't have to call `toRaw` on the ref in all
      // its class methods
      /* @__PURE__ */ qt(e) ? e : i
    );
    if (($n(t) ? Ah.has(t) : Qp(t)) || (s || jt(e, "get", t), r))
      return a;
    if (/* @__PURE__ */ qt(a)) {
      const l = o && ac(t) ? a : a.value;
      return s && mt(l) ? /* @__PURE__ */ Ol(l) : l;
    }
    return mt(a) ? s ? /* @__PURE__ */ Ol(a) : /* @__PURE__ */ lr(a) : a;
  }
}
class Rh extends wh {
  constructor(e = !1) {
    super(!1, e);
  }
  set(e, t, i, s) {
    let r = e[t];
    const o = je(e) && ac(t);
    if (!this._isShallow) {
      const c = /* @__PURE__ */ qn(r);
      if (!/* @__PURE__ */ wn(i) && !/* @__PURE__ */ qn(i) && (r = /* @__PURE__ */ ht(r), i = /* @__PURE__ */ ht(i)), !o && /* @__PURE__ */ qt(r) && !/* @__PURE__ */ qt(i))
        return c || (r.value = i), !0;
    }
    const a = o ? Number(t) < e.length : dt(e, t), l = Reflect.set(
      e,
      t,
      i,
      /* @__PURE__ */ qt(e) ? e : s
    );
    return e === /* @__PURE__ */ ht(s) && l && (a ? Wn(i, r) && fi(e, "set", t, i) : fi(e, "add", t, i)), l;
  }
  deleteProperty(e, t) {
    const i = dt(e, t);
    e[t];
    const s = Reflect.deleteProperty(e, t);
    return s && i && fi(e, "delete", t, void 0), s;
  }
  has(e, t) {
    const i = Reflect.has(e, t);
    return (!$n(t) || !Ah.has(t)) && jt(e, "has", t), i;
  }
  ownKeys(e) {
    return jt(
      e,
      "iterate",
      je(e) ? "length" : us
    ), Reflect.ownKeys(e);
  }
}
class tm extends wh {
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
const nm = /* @__PURE__ */ new Rh(), im = /* @__PURE__ */ new tm(), sm = /* @__PURE__ */ new Rh(!0);
const Ul = (n) => n, ea = (n) => Reflect.getPrototypeOf(n);
function rm(n, e, t) {
  return function(...i) {
    const s = this.__v_raw, r = /* @__PURE__ */ ht(s), o = Hi(r), a = n === "entries" || n === Symbol.iterator && o, l = n === "keys" && o, c = s[n](...i), u = t ? Ul : e ? Xi : Rn;
    return !e && jt(
      r,
      "iterate",
      l ? Il : us
    ), Gt(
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
function ta(n) {
  return function(...e) {
    return n === "delete" ? !1 : n === "clear" ? void 0 : this;
  };
}
function am(n, e) {
  const t = {
    get(s) {
      const r = this.__v_raw, o = /* @__PURE__ */ ht(r), a = /* @__PURE__ */ ht(s);
      n || (Wn(s, a) && jt(o, "get", s), jt(o, "get", a));
      const { has: l } = ea(o), c = e ? Ul : n ? Xi : Rn;
      if (l.call(o, s))
        return c(r.get(s));
      if (l.call(o, a))
        return c(r.get(a));
      r !== o && r.get(s);
    },
    get size() {
      const s = this.__v_raw;
      return !n && jt(/* @__PURE__ */ ht(s), "iterate", us), s.size;
    },
    has(s) {
      const r = this.__v_raw, o = /* @__PURE__ */ ht(r), a = /* @__PURE__ */ ht(s);
      return n || (Wn(s, a) && jt(o, "has", s), jt(o, "has", a)), s === a ? r.has(s) : r.has(s) || r.has(a);
    },
    forEach(s, r) {
      const o = this, a = o.__v_raw, l = /* @__PURE__ */ ht(a), c = e ? Ul : n ? Xi : Rn;
      return !n && jt(l, "iterate", us), a.forEach((u, f) => s.call(r, c(u), c(f), o));
    }
  };
  return Gt(
    t,
    n ? {
      add: ta("add"),
      set: ta("set"),
      delete: ta("delete"),
      clear: ta("clear")
    } : {
      add(s) {
        const r = /* @__PURE__ */ ht(this), o = ea(r), a = /* @__PURE__ */ ht(s), l = !e && !/* @__PURE__ */ wn(s) && !/* @__PURE__ */ qn(s) ? a : s;
        return o.has.call(r, l) || Wn(s, l) && o.has.call(r, s) || Wn(a, l) && o.has.call(r, a) || (r.add(l), fi(r, "add", l, l)), this;
      },
      set(s, r) {
        !e && !/* @__PURE__ */ wn(r) && !/* @__PURE__ */ qn(r) && (r = /* @__PURE__ */ ht(r));
        const o = /* @__PURE__ */ ht(this), { has: a, get: l } = ea(o);
        let c = a.call(o, s);
        c || (s = /* @__PURE__ */ ht(s), c = a.call(o, s));
        const u = l.call(o, s);
        return o.set(s, r), c ? Wn(r, u) && fi(o, "set", s, r) : fi(o, "add", s, r), this;
      },
      delete(s) {
        const r = /* @__PURE__ */ ht(this), { has: o, get: a } = ea(r);
        let l = o.call(r, s);
        l || (s = /* @__PURE__ */ ht(s), l = o.call(r, s)), a && a.call(r, s);
        const c = r.delete(s);
        return l && fi(r, "delete", s, void 0), c;
      },
      clear() {
        const s = /* @__PURE__ */ ht(this), r = s.size !== 0, o = s.clear();
        return r && fi(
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
    t[s] = rm(s, n, e);
  }), t;
}
function hc(n, e) {
  const t = am(n, e);
  return (i, s, r) => s === "__v_isReactive" ? !n : s === "__v_isReadonly" ? n : s === "__v_raw" ? i : Reflect.get(
    dt(t, s) && s in i ? t : i,
    s,
    r
  );
}
const om = {
  get: /* @__PURE__ */ hc(!1, !1)
}, lm = {
  get: /* @__PURE__ */ hc(!1, !0)
}, cm = {
  get: /* @__PURE__ */ hc(!0, !1)
};
const Ch = /* @__PURE__ */ new WeakMap(), Ph = /* @__PURE__ */ new WeakMap(), Lh = /* @__PURE__ */ new WeakMap(), um = /* @__PURE__ */ new WeakMap();
function fm(n) {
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
function lr(n) {
  return /* @__PURE__ */ qn(n) ? n : dc(
    n,
    !1,
    nm,
    om,
    Ch
  );
}
// @__NO_SIDE_EFFECTS__
function Dh(n) {
  return dc(
    n,
    !1,
    sm,
    lm,
    Ph
  );
}
// @__NO_SIDE_EFFECTS__
function Ol(n) {
  return dc(
    n,
    !0,
    im,
    cm,
    Lh
  );
}
function dc(n, e, t, i, s) {
  if (!mt(n) || n.__v_raw && !(e && n.__v_isReactive) || n.__v_skip || !Object.isExtensible(n))
    return n;
  const r = s.get(n);
  if (r)
    return r;
  const o = fm(Np(n));
  if (o === 0)
    return n;
  const a = new Proxy(
    n,
    o === 2 ? i : t
  );
  return s.set(n, a), a;
}
// @__NO_SIDE_EFFECTS__
function Gi(n) {
  return /* @__PURE__ */ qn(n) ? /* @__PURE__ */ Gi(n.__v_raw) : !!(n && n.__v_isReactive);
}
// @__NO_SIDE_EFFECTS__
function qn(n) {
  return !!(n && n.__v_isReadonly);
}
// @__NO_SIDE_EFFECTS__
function wn(n) {
  return !!(n && n.__v_isShallow);
}
// @__NO_SIDE_EFFECTS__
function pc(n) {
  return n ? !!n.__v_raw : !1;
}
// @__NO_SIDE_EFFECTS__
function ht(n) {
  const e = n && n.__v_raw;
  return e ? /* @__PURE__ */ ht(e) : n;
}
function hm(n) {
  return !dt(n, "__v_skip") && Object.isExtensible(n) && ph(n, "__v_skip", !0), n;
}
const Rn = (n) => mt(n) ? /* @__PURE__ */ lr(n) : n, Xi = (n) => mt(n) ? /* @__PURE__ */ Ol(n) : n;
// @__NO_SIDE_EFFECTS__
function qt(n) {
  return n ? n.__v_isRef === !0 : !1;
}
// @__NO_SIDE_EFFECTS__
function He(n) {
  return Ih(n, !1);
}
// @__NO_SIDE_EFFECTS__
function dm(n) {
  return Ih(n, !0);
}
function Ih(n, e) {
  return /* @__PURE__ */ qt(n) ? n : new pm(n, e);
}
class pm {
  constructor(e, t) {
    this.dep = new fc(), this.__v_isRef = !0, this.__v_isShallow = !1, this._rawValue = t ? e : /* @__PURE__ */ ht(e), this._value = t ? e : Rn(e), this.__v_isShallow = t;
  }
  get value() {
    return this.dep.track(), this._value;
  }
  set value(e) {
    const t = this._rawValue, i = this.__v_isShallow || /* @__PURE__ */ wn(e) || /* @__PURE__ */ qn(e);
    e = i ? e : /* @__PURE__ */ ht(e), Wn(e, t) && (this._rawValue = e, this._value = i ? e : Rn(e), this.dep.trigger());
  }
}
function gi(n) {
  return /* @__PURE__ */ qt(n) ? n.value : n;
}
const mm = {
  get: (n, e, t) => e === "__v_raw" ? n : gi(Reflect.get(n, e, t)),
  set: (n, e, t, i) => {
    const s = n[e];
    return /* @__PURE__ */ qt(s) && !/* @__PURE__ */ qt(t) ? (s.value = t, !0) : Reflect.set(n, e, t, i);
  }
};
function Uh(n) {
  return /* @__PURE__ */ Gi(n) ? n : new Proxy(n, mm);
}
class gm {
  constructor(e, t, i) {
    this.fn = e, this.setter = t, this._value = void 0, this.dep = new fc(this), this.__v_isRef = !0, this.deps = void 0, this.depsTail = void 0, this.flags = 16, this.globalVersion = kr - 1, this.next = void 0, this.effect = this, this.__v_isReadonly = !t, this.isSSR = i;
  }
  /**
   * @internal
   */
  notify() {
    if (this.flags |= 16, !(this.flags & 8) && // avoid infinite self recursion
    vt !== this)
      return yh(this, !0), !0;
  }
  get value() {
    const e = this.dep.track();
    return Sh(this), e && (e.version = this.dep.version), this._value;
  }
  set value(e) {
    this.setter && this.setter(e);
  }
}
// @__NO_SIDE_EFFECTS__
function _m(n, e, t = !1) {
  let i, s;
  return Je(n) ? i = n : (i = n.get, s = n.set), new gm(i, s, t);
}
const na = {}, Ha = /* @__PURE__ */ new WeakMap();
let ss;
function vm(n, e = !1, t = ss) {
  if (t) {
    let i = Ha.get(t);
    i || Ha.set(t, i = []), i.push(n);
  }
}
function xm(n, e, t = _t) {
  const { immediate: i, deep: s, once: r, scheduler: o, augmentJob: a, call: l } = t, c = (T) => s ? T : /* @__PURE__ */ wn(T) || s === !1 || s === 0 ? hi(T, 1) : hi(T);
  let u, f, h, m, v = !1, _ = !1;
  if (/* @__PURE__ */ qt(n) ? (f = () => n.value, v = /* @__PURE__ */ wn(n)) : /* @__PURE__ */ Gi(n) ? (f = () => c(n), v = !0) : je(n) ? (_ = !0, v = n.some((T) => /* @__PURE__ */ Gi(T) || /* @__PURE__ */ wn(T)), f = () => n.map((T) => {
    if (/* @__PURE__ */ qt(T))
      return T.value;
    if (/* @__PURE__ */ Gi(T))
      return c(T);
    if (Je(T))
      return l ? l(T, 2) : T();
  })) : Je(n) ? e ? f = l ? () => l(n, 2) : n : f = () => {
    if (h) {
      Mi();
      try {
        h();
      } finally {
        bi();
      }
    }
    const T = ss;
    ss = u;
    try {
      return l ? l(n, 3, [m]) : n(m);
    } finally {
      ss = T;
    }
  } : f = Xn, e && s) {
    const T = f, R = s === !0 ? 1 / 0 : s;
    f = () => hi(T(), R);
  }
  const d = qp(), p = () => {
    u.stop(), d && d.active && rc(d.effects, u);
  };
  if (r && e) {
    const T = e;
    e = (...R) => {
      const P = T(...R);
      return p(), P;
    };
  }
  let y = _ ? new Array(n.length).fill(na) : na;
  const g = (T) => {
    if (!(!(u.flags & 1) || !u.dirty && !T))
      if (e) {
        const R = u.run();
        if (T || s || v || (_ ? R.some((P, A) => Wn(P, y[A])) : Wn(R, y))) {
          h && h();
          const P = ss;
          ss = u;
          try {
            const A = [
              R,
              // pass undefined as the old value when it's changed for the first time
              y === na ? void 0 : _ && y[0] === na ? [] : y,
              m
            ];
            y = R, l ? l(e, 3, A) : (
              // @ts-expect-error
              e(...A)
            );
          } finally {
            ss = P;
          }
        }
      } else
        u.run();
  };
  return a && a(g), u = new vh(f), u.scheduler = o ? () => o(g, !1) : g, m = (T) => vm(T, !1, u), h = u.onStop = () => {
    const T = Ha.get(u);
    if (T) {
      if (l)
        l(T, 4);
      else
        for (const R of T) R();
      Ha.delete(u);
    }
  }, e ? i ? g(!0) : y = u.run() : o ? o(g.bind(null, !0), !0) : u.run(), p.pause = u.pause.bind(u), p.resume = u.resume.bind(u), p.stop = p, p;
}
function hi(n, e = 1 / 0, t) {
  if (e <= 0 || !mt(n) || n.__v_skip || (t = t || /* @__PURE__ */ new Map(), (t.get(n) || 0) >= e))
    return n;
  if (t.set(n, e), e--, /* @__PURE__ */ qt(n))
    hi(n.value, e, t);
  else if (je(n))
    for (let i = 0; i < n.length; i++)
      hi(n[i], e, t);
  else if (xi(n) || Hi(n))
    n.forEach((i) => {
      hi(i, e, t);
    });
  else if (dh(n)) {
    for (const i in n)
      hi(n[i], e, t);
    for (const i of Object.getOwnPropertySymbols(n))
      Object.prototype.propertyIsEnumerable.call(n, i) && hi(n[i], e, t);
  }
  return n;
}
/**
* @vue/runtime-core v3.5.43
* (c) 2018-present Yuxi (Evan) You and Vue contributors
* @license MIT
**/
function Kr(n, e, t, i) {
  try {
    return i ? n(...i) : n();
  } catch (s) {
    lo(s, e, t);
  }
}
function Fn(n, e, t, i) {
  if (Je(n)) {
    const s = Kr(n, e, t, i);
    return s && fh(s) && s.catch((r) => {
      lo(r, e, t);
    }), s;
  }
  if (je(n)) {
    const s = [];
    for (let r = 0; r < n.length; r++)
      s.push(Fn(n[r], e, t, i));
    return s;
  }
}
function lo(n, e, t, i = !0) {
  const s = e ? e.vnode : null, { errorHandler: r, throwUnhandledErrorInProduction: o } = e && e.appContext.config || _t;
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
      Mi(), Kr(r, null, 10, [
        n,
        l,
        c
      ]), bi();
      return;
    }
  }
  ym(n, t, s, i, o);
}
function ym(n, e, t, i = !0, s = !1) {
  if (s)
    throw n;
  console.error(n);
}
const nn = [];
let zn = -1;
const qs = [];
let Oi = null, Vs = 0;
const Oh = /* @__PURE__ */ Promise.resolve();
let Ga = null;
function mc(n) {
  const e = Ga || Oh;
  return n ? e.then(this ? n.bind(this) : n) : e;
}
function Mm(n) {
  let e = zn + 1, t = nn.length;
  for (; e < t; ) {
    const i = e + t >>> 1, s = nn[i], r = zr(s);
    r < n || r === n && s.flags & 2 ? e = i + 1 : t = i;
  }
  return e;
}
function gc(n) {
  if (!(n.flags & 1)) {
    const e = zr(n), t = nn[nn.length - 1];
    !t || // fast path when the job id is larger than the tail
    !(n.flags & 2) && e >= zr(t) ? nn.push(n) : nn.splice(Mm(e), 0, n), n.flags |= 1, Nh();
  }
}
function Nh() {
  Ga || (Ga = Oh.then(kh));
}
function bm(n) {
  if (!je(n))
    Oi && n.id === -1 ? Oi.splice(Vs + 1, 0, n) : n.flags & 1 || (qs.push(n), n.flags |= 1);
  else
    for (let e = 0; e < n.length; e++)
      qs.push(n[e]);
  Nh();
}
function Gc(n, e, t = zn + 1) {
  for (; t < nn.length; t++) {
    const i = nn[t];
    if (i && i.flags & 2) {
      if (n && i.id !== n.uid)
        continue;
      nn.splice(t, 1), t--, i.flags & 4 && (i.flags &= -2), i(), i.flags & 4 || (i.flags &= -2);
    }
  }
}
function Fh(n) {
  if (qs.length) {
    const e = [...new Set(qs)].sort(
      (t, i) => zr(t) - zr(i)
    );
    if (qs.length = 0, Oi) {
      for (let t = 0; t < e.length; t++)
        Oi.push(e[t]);
      return;
    }
    for (Oi = e, Vs = 0; Vs < Oi.length; Vs++) {
      const t = Oi[Vs];
      t.flags & 4 && (t.flags &= -2), t.flags & 8 || t(), t.flags &= -2;
    }
    Oi = null, Vs = 0;
  }
}
const zr = (n) => n.id == null ? n.flags & 2 ? -1 : 1 / 0 : n.id;
function kh(n) {
  try {
    for (zn = 0; zn < nn.length; zn++) {
      const e = nn[zn];
      e && !(e.flags & 8) && (e.flags & 4 && (e.flags &= -2), Kr(
        e,
        e.i,
        e.i ? 15 : 14
      ), e.flags & 4 || (e.flags &= -2));
    }
  } finally {
    for (; zn < nn.length; zn++) {
      const e = nn[zn];
      e && (e.flags &= -2);
    }
    zn = -1, nn.length = 0, Fh(), Ga = null, (nn.length || qs.length) && kh();
  }
}
let dn = null, Bh = null;
function Va(n) {
  const e = dn;
  return dn = n, Bh = n && n.type.__scopeId || null, e;
}
function fs(n, e = dn, t) {
  if (!e || n._n)
    return n;
  const i = (...s) => {
    i._d && Xa(-1);
    const r = Va(e), o = ds.length;
    let a;
    try {
      a = n(...s);
    } finally {
      for (let l = ds.length; l > o; l--) cd();
      Va(r), i._d && Xa(1);
    }
    return a;
  };
  return i._n = !0, i._c = !0, i._d = !0, i;
}
function hs(n, e) {
  if (dn === null)
    return n;
  const t = po(dn), i = n.dirs || (n.dirs = []);
  for (let s = 0; s < e.length; s++) {
    let [r, o, a, l = _t] = e[s];
    r && (Je(r) && (r = {
      mounted: r,
      updated: r
    }), r.deep && hi(o), i.push({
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
function Ji(n, e, t, i) {
  const s = n.dirs, r = e && e.dirs;
  for (let o = 0; o < s.length; o++) {
    const a = s[o];
    r && (a.oldValue = r[o].value);
    let l = a.dir[i];
    l && (Mi(), Fn(l, t, 8, [
      n.el,
      a,
      n,
      e
    ]), bi());
  }
}
function Ua(n, e) {
  if (Xt) {
    let t = Xt.provides;
    const i = Xt.parent && Xt.parent.provides;
    i === t && (t = Xt.provides = Object.create(i)), t[n] = e;
  }
}
function On(n, e, t = !1) {
  const i = yg();
  if (i || Ys) {
    let s = Ys ? Ys._context.provides : i ? i.parent == null || i.ce ? i.vnode.appContext && i.vnode.appContext.provides : i.parent.provides : void 0;
    if (s && n in s)
      return s[n];
    if (arguments.length > 1)
      return t && Je(e) ? e.call(i && i.proxy) : e;
  }
}
const Sm = /* @__PURE__ */ Symbol.for("v-scx"), Em = () => On(Sm);
function An(n, e, t) {
  return zh(n, e, t);
}
function zh(n, e, t = _t) {
  const { immediate: i, deep: s, flush: r, once: o } = t, a = Gt({}, t), l = e && i || !e && r !== "post";
  let c;
  if (Wr) {
    if (r === "sync") {
      const m = Em();
      c = m.__watcherHandles || (m.__watcherHandles = []);
    } else if (!l) {
      const m = () => {
      };
      return m.stop = Xn, m.resume = Xn, m.pause = Xn, m;
    }
  }
  const u = Xt;
  a.call = (m, v, _) => Fn(m, u, v, _);
  let f = !1;
  r === "post" ? a.scheduler = (m) => {
    an(m, u && u.suspense);
  } : r !== "sync" && (f = !0, a.scheduler = (m, v) => {
    v ? m() : gc(m);
  }), a.augmentJob = (m) => {
    e && (m.flags |= 4), f && (m.flags |= 2, u && (m.id = u.uid, m.i = u));
  };
  const h = xm(n, e, a);
  return Wr && (c ? c.push(h) : l && h()), h;
}
function Tm(n, e, t) {
  const i = this.proxy, s = At(n) ? n.includes(".") ? Hh(i, n) : () => i[n] : n.bind(i, i);
  let r;
  Je(e) ? r = e : (r = e.handler, t = e);
  const o = Jr(this), a = zh(s, r.bind(i), t);
  return o(), a;
}
function Hh(n, e) {
  const t = e.split(".");
  return () => {
    let i = n;
    for (let s = 0; s < t.length && i; s++)
      i = i[t[s]];
    return i;
  };
}
const Am = /* @__PURE__ */ Symbol("_vte"), co = (n) => n.__isTeleport, Io = /* @__PURE__ */ Symbol("_leaveCb");
function wm(n) {
  let e = n[0];
  if (n.length > 1) {
    for (const t of n)
      if (t.type !== Si) {
        e = t;
        break;
      }
  }
  return e;
}
function Gh(n) {
  if (!vc(n))
    return co(n.type) && n.children ? wm(n.children) : n;
  if (n.component)
    return n.component.subTree;
  const { shapeFlag: e, children: t } = n;
  if (t) {
    if (e & 16)
      return t[0];
    if (e & 32 && Je(t.default))
      return t.default();
  }
}
function _c(n, e) {
  if (n.shapeFlag & 6 && n.component) {
    n.transition = e;
    const t = n.component.subTree;
    _c(
      co(t.type) && Gh(t) || t,
      e
    );
  } else n.shapeFlag & 128 ? (n.ssContent.transition = e.clone(n.ssContent), n.ssFallback.transition = e.clone(n.ssFallback)) : n.transition = e;
}
// @__NO_SIDE_EFFECTS__
function Zn(n, e) {
  return Je(n) ? (
    // #8236: extend call and options.name access are considered side-effects
    // by Rollup, so we have to wrap it in a pure-annotated IIFE.
    Gt({ name: n.name }, e, { setup: n })
  ) : n;
}
function Vh(n) {
  n.ids = [n.ids[0] + n.ids[2]++ + "-", 0, 0];
}
function Vc(n, e) {
  let t;
  return !!((t = Object.getOwnPropertyDescriptor(n, e)) && !t.configurable);
}
const Wa = /* @__PURE__ */ new WeakMap();
function Ir(n, e, t, i, s = !1) {
  if (je(n)) {
    n.forEach(
      (_, d) => Ir(
        _,
        e && (je(e) ? e[d] : e),
        t,
        i,
        s
      )
    );
    return;
  }
  if (Ur(i) && !s) {
    i.shapeFlag & 512 && i.type.__asyncResolved && i.component.subTree.component && Ir(n, e, t, i.component.subTree);
    return;
  }
  const r = i.shapeFlag & 4 ? po(i.component) : i.el, o = s ? null : r, { i: a, r: l } = n, c = e && e.r, u = a.refs === _t ? a.refs = {} : a.refs, f = a.setupState, h = /* @__PURE__ */ ht(f), m = f === _t ? uh : (_) => Vc(u, _) ? !1 : dt(h, _), v = (_, d) => !(d && Vc(u, d));
  if (c != null && c !== l) {
    if (Wc(e), At(c))
      u[c] = null, m(c) && (f[c] = null);
    else if (/* @__PURE__ */ qt(c)) {
      const _ = e;
      v(c, _.k) && (c.value = null), _.k && (u[_.k] = null);
    }
  }
  if (Je(l))
    Kr(l, a, 12, [o, u]);
  else {
    const _ = At(l), d = /* @__PURE__ */ qt(l);
    if (_ || d) {
      const p = () => {
        if (n.f) {
          const y = _ ? m(l) ? f[l] : u[l] : v() || !n.k ? l.value : u[n.k];
          if (s)
            je(y) && rc(y, r);
          else if (je(y))
            y.includes(r) || y.push(r);
          else if (_)
            u[l] = [r], m(l) && (f[l] = u[l]);
          else {
            const g = [r];
            v(l, n.k) && (l.value = g), n.k && (u[n.k] = g);
          }
        } else _ ? (u[l] = o, m(l) && (f[l] = o)) : d && (v(l, n.k) && (l.value = o), n.k && (u[n.k] = o));
      };
      if (o) {
        const y = () => {
          p(), Wa.delete(n);
        };
        y.id = -1, Wa.set(n, y), an(y, t);
      } else
        Wc(n), p();
    }
  }
}
function Wc(n) {
  const e = Wa.get(n);
  e && (e.flags |= 8, Wa.delete(n));
}
ao().requestIdleCallback;
ao().cancelIdleCallback;
const Ur = (n) => !!n.type.__asyncLoader, vc = (n) => n.type.__isKeepAlive;
function Rm(n, e) {
  Wh(n, "a", e);
}
function Cm(n, e) {
  Wh(n, "da", e);
}
function Wh(n, e, t = Xt) {
  const i = n.__wdc || (n.__wdc = () => {
    let s = t;
    for (; s; ) {
      if (s.isDeactivated)
        return;
      s = s.parent;
    }
    return n();
  });
  if (uo(e, i, t), t) {
    let s = t.parent;
    for (; s && s.parent; )
      vc(s.parent.vnode) && Pm(i, e, t, s), s = s.parent;
  }
}
function Pm(n, e, t, i) {
  const s = uo(
    e,
    n,
    i,
    !0
    /* prepend */
  );
  jh(() => {
    rc(i[e], s);
  }, t);
}
function uo(n, e, t = Xt, i = !1) {
  if (t) {
    const s = t[n] || (t[n] = []), r = e.__weh || (e.__weh = (...o) => {
      Mi();
      const a = Jr(t), l = Fn(e, t, n, o);
      return a(), bi(), l;
    });
    return i ? s.unshift(r) : s.push(r), r;
  }
}
const Ai = (n) => (e, t = Xt) => {
  (!Wr || n === "sp") && uo(n, (...i) => e(...i), t);
}, Lm = Ai("bm"), cr = Ai("m"), Dm = Ai(
  "bu"
), Im = Ai("u"), xc = Ai(
  "bum"
), jh = Ai("um"), Um = Ai(
  "sp"
), Om = Ai("rtg"), Nm = Ai("rtc");
function Fm(n, e = Xt) {
  uo("ec", n, e);
}
const km = "components";
function Zr(n, e) {
  return zm(km, n, !0, e) || n;
}
const Bm = /* @__PURE__ */ Symbol.for("v-ndc");
function zm(n, e, t = !0, i = !1) {
  const s = dn || Xt;
  if (s) {
    const r = s.type;
    {
      const a = Tg(
        r,
        !1
      );
      if (a && (a === e || a === rn(e) || a === so(rn(e))))
        return r;
    }
    const o = (
      // local registration
      // check instance[type] first which is resolved for options API
      jc(s[n] || r[n], e) || // global registration
      jc(s.appContext[n], e)
    );
    return !o && i ? r : o;
  }
}
function jc(n, e) {
  return n && (n[e] || n[rn(e)] || n[so(rn(e))]);
}
function zt(n, e, t, i) {
  let s;
  const r = t, o = je(n);
  if (o || At(n)) {
    const a = o && /* @__PURE__ */ Gi(n);
    let l = !1, c = !1;
    a && (l = !/* @__PURE__ */ wn(n), c = /* @__PURE__ */ qn(n), n = oo(n)), s = new Array(n.length);
    for (let u = 0, f = n.length; u < f; u++)
      s[u] = e(
        l ? c ? Xi(Rn(n[u])) : Rn(n[u]) : n[u],
        u,
        void 0,
        r
      );
  } else if (typeof n == "number") {
    s = new Array(n);
    for (let a = 0; a < n; a++)
      s[a] = e(a + 1, a, void 0, r);
  } else if (mt(n))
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
const Nl = (n) => n ? hd(n) ? po(n) : Nl(n.parent) : null, Or = (
  // Move PURE marker to new line to workaround compiler discarding it
  // due to type annotation
  /* @__PURE__ */ Gt(/* @__PURE__ */ Object.create(null), {
    $: (n) => n,
    $el: (n) => n.vnode.el,
    $data: (n) => n.data,
    $props: (n) => n.props,
    $attrs: (n) => n.attrs,
    $slots: (n) => n.slots,
    $refs: (n) => n.refs,
    $parent: (n) => Nl(n.parent),
    $root: (n) => Nl(n.root),
    $host: (n) => n.ce,
    $emit: (n) => n.emit,
    $options: (n) => $h(n),
    $forceUpdate: (n) => n.f || (n.f = () => {
      gc(n.update);
    }),
    $nextTick: (n) => n.n || (n.n = mc.bind(n.proxy)),
    $watch: (n) => Tm.bind(n)
  })
), Uo = (n, e) => n !== _t && !n.__isScriptSetup && dt(n, e), Hm = {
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
        if (Uo(i, e))
          return o[e] = 1, i[e];
        if (s !== _t && dt(s, e))
          return o[e] = 2, s[e];
        if (dt(r, e))
          return o[e] = 3, r[e];
        if (t !== _t && dt(t, e))
          return o[e] = 4, t[e];
        Fl && (o[e] = 0);
      }
    }
    const c = Or[e];
    let u, f;
    if (c)
      return e === "$attrs" && jt(n.attrs, "get", ""), c(n);
    if (
      // css module (injected by vue-loader)
      (u = a.__cssModules) && (u = u[e])
    )
      return u;
    if (t !== _t && dt(t, e))
      return o[e] = 4, t[e];
    if (
      // global properties
      f = l.config.globalProperties, dt(f, e)
    )
      return f[e];
  },
  set({ _: n }, e, t) {
    const { data: i, setupState: s, ctx: r } = n;
    return Uo(s, e) ? (s[e] = t, !0) : i !== _t && dt(i, e) ? (i[e] = t, !0) : dt(n.props, e) || e[0] === "$" && e.slice(1) in n ? !1 : (r[e] = t, !0);
  },
  has({
    _: { data: n, setupState: e, accessCache: t, ctx: i, appContext: s, props: r, type: o }
  }, a) {
    let l;
    return !!(t[a] || n !== _t && a[0] !== "$" && dt(n, a) || Uo(e, a) || dt(r, a) || dt(i, a) || dt(Or, a) || dt(s.config.globalProperties, a) || (l = o.__cssModules) && l[a]);
  },
  defineProperty(n, e, t) {
    return t.get != null ? n._.accessCache[e] = 0 : dt(t, "value") && this.set(n, e, t.value, null), Reflect.defineProperty(n, e, t);
  }
};
function Xc(n) {
  return je(n) ? n.reduce(
    (e, t) => (e[t] = null, e),
    {}
  ) : n;
}
let Fl = !0;
function Gm(n) {
  const e = $h(n), t = n.proxy, i = n.ctx;
  Fl = !1, e.beforeCreate && $c(e.beforeCreate, n, "bc");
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
    updated: v,
    activated: _,
    deactivated: d,
    beforeDestroy: p,
    beforeUnmount: y,
    destroyed: g,
    unmounted: T,
    render: R,
    renderTracked: P,
    renderTriggered: A,
    errorCaptured: G,
    serverPrefetch: S,
    // public API
    expose: w,
    inheritAttrs: j,
    // assets
    components: Y,
    directives: N,
    filters: V
  } = e;
  if (c && Vm(c, i, null), o)
    for (const W in o) {
      const K = o[W];
      Je(K) && (i[W] = K.bind(t));
    }
  if (s) {
    const W = s.call(t, t);
    mt(W) && (n.data = /* @__PURE__ */ lr(W));
  }
  if (Fl = !0, r)
    for (const W in r) {
      const K = r[W], ge = Je(K) ? K.bind(t, t) : Je(K.get) ? K.get.bind(t, t) : Xn, be = !Je(K) && Je(K.set) ? K.set.bind(t) : Xn, q = Ge({
        get: ge,
        set: be
      });
      Object.defineProperty(i, W, {
        enumerable: !0,
        configurable: !0,
        get: () => q.value,
        set: (O) => q.value = O
      });
    }
  if (a)
    for (const W in a)
      Xh(a[W], i, t, W);
  if (l) {
    const W = Je(l) ? l.call(t) : l;
    Reflect.ownKeys(W).forEach((K) => {
      Ua(K, W[K]);
    });
  }
  u && $c(u, n, "c");
  function le(W, K) {
    je(K) ? K.forEach((ge) => W(ge.bind(t))) : K && W(K.bind(t));
  }
  if (le(Lm, f), le(cr, h), le(Dm, m), le(Im, v), le(Rm, _), le(Cm, d), le(Fm, G), le(Nm, P), le(Om, A), le(xc, y), le(jh, T), le(Um, S), je(w))
    if (w.length) {
      const W = n.exposed || (n.exposed = {});
      w.forEach((K) => {
        Object.defineProperty(W, K, {
          get: () => t[K],
          set: (ge) => t[K] = ge,
          enumerable: !0
        });
      });
    } else n.exposed || (n.exposed = {});
  R && n.render === Xn && (n.render = R), j != null && (n.inheritAttrs = j), Y && (n.components = Y), N && (n.directives = N), S && Vh(n);
}
function Vm(n, e, t = Xn) {
  je(n) && (n = kl(n));
  for (const i in n) {
    const s = n[i];
    let r;
    mt(s) ? "default" in s ? r = On(
      s.from || i,
      s.default,
      !0
    ) : r = On(s.from || i) : r = On(s), /* @__PURE__ */ qt(r) ? Object.defineProperty(e, i, {
      enumerable: !0,
      configurable: !0,
      get: () => r.value,
      set: (o) => r.value = o
    }) : e[i] = r;
  }
}
function $c(n, e, t) {
  Fn(
    je(n) ? n.map((i) => i.bind(e.proxy)) : n.bind(e.proxy),
    e,
    t
  );
}
function Xh(n, e, t, i) {
  let s = i.includes(".") ? Hh(t, i) : () => t[i];
  if (At(n)) {
    const r = e[n];
    Je(r) && An(s, r);
  } else if (Je(n))
    An(s, n.bind(t));
  else if (mt(n))
    if (je(n))
      n.forEach((r) => Xh(r, e, t, i));
    else {
      const r = Je(n.handler) ? n.handler.bind(t) : e[n.handler];
      Je(r) && An(s, r, n);
    }
}
function $h(n) {
  const e = n.type, { mixins: t, extends: i } = e, {
    mixins: s,
    optionsCache: r,
    config: { optionMergeStrategies: o }
  } = n.appContext, a = r.get(e);
  let l;
  return a ? l = a : !s.length && !t && !i ? l = e : (l = {}, s.length && s.forEach(
    (c) => ja(l, c, o, !0)
  ), ja(l, e, o)), mt(e) && r.set(e, l), l;
}
function ja(n, e, t, i = !1) {
  const { mixins: s, extends: r } = e;
  r && ja(n, r, t, !0), s && s.forEach(
    (o) => ja(n, o, t, !0)
  );
  for (const o in e)
    if (!(i && o === "expose")) {
      const a = Wm[o] || t && t[o];
      n[o] = a ? a(n[o], e[o]) : e[o];
    }
  return n;
}
const Wm = {
  data: qc,
  props: Yc,
  emits: Yc,
  // objects
  methods: wr,
  computed: wr,
  // lifecycle
  beforeCreate: Qt,
  created: Qt,
  beforeMount: Qt,
  mounted: Qt,
  beforeUpdate: Qt,
  updated: Qt,
  beforeDestroy: Qt,
  beforeUnmount: Qt,
  destroyed: Qt,
  unmounted: Qt,
  activated: Qt,
  deactivated: Qt,
  errorCaptured: Qt,
  serverPrefetch: Qt,
  // assets
  components: wr,
  directives: wr,
  // watch
  watch: Xm,
  // provide / inject
  provide: qc,
  inject: jm
};
function qc(n, e) {
  return e ? n ? function() {
    return Gt(
      Je(n) ? n.call(this, this) : n,
      Je(e) ? e.call(this, this) : e
    );
  } : e : n;
}
function jm(n, e) {
  return wr(kl(n), kl(e));
}
function kl(n) {
  if (je(n)) {
    const e = {};
    for (let t = 0; t < n.length; t++)
      e[n[t]] = n[t];
    return e;
  }
  return n;
}
function Qt(n, e) {
  return n ? [...new Set([].concat(n, e))] : e;
}
function wr(n, e) {
  return n ? Gt(/* @__PURE__ */ Object.create(null), n, e) : e;
}
function Yc(n, e) {
  return n ? je(n) && je(e) ? [.../* @__PURE__ */ new Set([...n, ...e])] : Gt(
    /* @__PURE__ */ Object.create(null),
    Xc(n),
    Xc(e ?? {})
  ) : e;
}
function Xm(n, e) {
  if (!n) return e;
  if (!e) return n;
  const t = Gt(/* @__PURE__ */ Object.create(null), n);
  for (const i in e)
    t[i] = Qt(n[i], e[i]);
  return t;
}
function qh() {
  return {
    app: null,
    config: {
      isNativeTag: uh,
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
let $m = 0;
function qm(n, e) {
  return function(i, s = null) {
    Je(i) || (i = Gt({}, i)), s != null && !mt(s) && (s = null);
    const r = qh(), o = /* @__PURE__ */ new WeakSet(), a = [];
    let l = !1;
    const c = r.app = {
      _uid: $m++,
      _component: i,
      _props: s,
      _container: null,
      _context: r,
      _instance: null,
      version: wg,
      get config() {
        return r.config;
      },
      set config(u) {
      },
      use(u, ...f) {
        return o.has(u) || (u && Je(u.install) ? (o.add(u), u.install(c, ...f)) : Je(u) && (o.add(u), u(c, ...f))), c;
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
          const m = c._ceVNode || pt(i, s);
          return m.appContext = r, h === !0 ? h = "svg" : h === !1 && (h = void 0), n(m, u, h), l = !0, c._container = u, u.__vue_app__ = c, po(m.component);
        }
      },
      onUnmount(u) {
        a.push(u);
      },
      unmount() {
        l && (Fn(
          a,
          c._instance,
          16
        ), n(null, c._container), delete c._container.__vue_app__);
      },
      provide(u, f) {
        return r.provides[u] = f, c;
      },
      runWithContext(u) {
        const f = Ys;
        Ys = c;
        try {
          return u();
        } finally {
          Ys = f;
        }
      }
    };
    return c;
  };
}
let Ys = null;
const Ym = (n, e) => e === "modelValue" || e === "model-value" ? n.modelModifiers : n[`${e}Modifiers`] || n[`${rn(e)}Modifiers`] || n[`${$i(e)}Modifiers`];
function Km(n, e, ...t) {
  if (n.isUnmounted) return;
  const i = n.vnode.props || _t;
  let s = t;
  const r = e.startsWith("update:"), o = r && Ym(i, e.slice(7));
  o && (o.trim && (s = t.map((u) => At(u) ? u.trim() : u)), o.number && (s = s.map(ro)));
  let a, l = i[a = Ro(e)] || // also try camelCase event handler (#2249)
  i[a = Ro(rn(e))];
  !l && r && (l = i[a = Ro($i(e))]), l && Fn(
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
    n.emitted[a] = !0, Fn(
      c,
      n,
      6,
      s
    );
  }
}
const Zm = /* @__PURE__ */ new WeakMap();
function Yh(n, e, t = !1) {
  const i = t ? Zm : e.emitsCache, s = i.get(n);
  if (s !== void 0)
    return s;
  const r = n.emits;
  let o = {}, a = !1;
  if (!Je(n)) {
    const l = (c) => {
      const u = Yh(c, e, !0);
      u && (a = !0, Gt(o, u));
    };
    !t && e.mixins.length && e.mixins.forEach(l), n.extends && l(n.extends), n.mixins && n.mixins.forEach(l);
  }
  return !r && !a ? (mt(n) && i.set(n, null), null) : (je(r) ? r.forEach((l) => o[l] = null) : Gt(o, r), mt(n) && i.set(n, o), o);
}
function fo(n, e) {
  return !n || !to(e) ? !1 : (e = e.slice(2), e = e === "Once" ? e : e.replace(/Once$/, ""), dt(n, e[0].toLowerCase() + e.slice(1)) || dt(n, $i(e)) || dt(n, e));
}
function Kc(n) {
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
    ctx: v,
    inheritAttrs: _
  } = n, d = Va(n);
  let p, y;
  try {
    if (t.shapeFlag & 4) {
      const T = s || i, R = T;
      p = Gn(
        c.call(
          R,
          T,
          u,
          f,
          m,
          h,
          v
        )
      ), y = a;
    } else {
      const T = e;
      p = Gn(
        T.length > 1 ? T(
          f,
          { attrs: a, slots: o, emit: l }
        ) : T(
          f,
          null
        )
      ), y = e.props ? a : Jm(a);
    }
  } catch (T) {
    ds.length = 0, lo(T, n, 1), p = pt(Si);
  }
  let g = p;
  if (y && _ !== !1) {
    const T = Object.keys(y), { shapeFlag: R } = g;
    T.length && R & 7 && (r && T.some(no) && (y = Qm(
      y,
      r
    )), g = Js(g, y, !1, !0));
  }
  if (t.dirs && (g = Js(g, null, !1, !0), g.dirs = g.dirs ? g.dirs.concat(t.dirs) : t.dirs), t.transition) {
    const T = co(g.type) && Gh(g) || g;
    _c(T, t.transition);
  }
  return p = g, Va(d), p;
}
const Jm = (n) => {
  let e;
  for (const t in n)
    (t === "class" || t === "style" || to(t)) && ((e || (e = {}))[t] = n[t]);
  return e;
}, Qm = (n, e) => {
  const t = {};
  for (const i in n)
    (!no(i) || !(i.slice(9) in e)) && (t[i] = n[i]);
  return t;
};
function eg(n, e, t) {
  const { props: i, children: s, component: r } = n, { props: o, children: a, patchFlag: l } = e, c = r.emitsOptions;
  if (e.dirs || e.transition)
    return !0;
  if (t && l >= 0) {
    if (l & 1024)
      return !0;
    if (l & 16)
      return i ? Zc(i, o, c) : !!o;
    if (l & 8) {
      const u = e.dynamicProps;
      for (let f = 0; f < u.length; f++) {
        const h = u[f];
        if (Kh(o, i, h) && !fo(c, h))
          return !0;
      }
    }
  } else
    return (s || a) && (!a || !a.$stable) ? !0 : i === o ? !1 : i ? o ? Zc(i, o, c) : !0 : !!o;
  return !1;
}
function Zc(n, e, t) {
  const i = Object.keys(e);
  if (i.length !== Object.keys(n).length)
    return !0;
  for (let s = 0; s < i.length; s++) {
    const r = i[s];
    if (Kh(e, n, r) && !fo(t, r))
      return !0;
  }
  return !1;
}
function Kh(n, e, t) {
  const i = n[t], s = e[t];
  return t === "style" && mt(i) && mt(s) ? !yi(i, s) : i !== s;
}
function tg({ vnode: n, parent: e, suspense: t }, i) {
  for (; e; ) {
    const s = e.subTree;
    if (s.suspense && s.suspense.activeBranch === n && (s.suspense.vnode.el = s.el = i, n = s), s === n)
      (n = e.vnode).el = i, e = e.parent;
    else
      break;
  }
  t && t.activeBranch === n && (t.vnode.el = i);
}
const Zh = {}, Jh = () => Object.create(Zh), Qh = (n) => Object.getPrototypeOf(n) === Zh;
function ng(n, e, t, i = !1) {
  const s = {}, r = Jh();
  n.propsDefaults = /* @__PURE__ */ Object.create(null), ed(n, e, s, r);
  for (const o in n.propsOptions[0])
    o in s || (s[o] = void 0);
  t ? n.props = i ? s : /* @__PURE__ */ Dh(s) : n.type.props ? n.props = s : n.props = r, n.attrs = r;
}
function ig(n, e, t, i) {
  const {
    props: s,
    attrs: r,
    vnode: { patchFlag: o }
  } = n, a = /* @__PURE__ */ ht(s), [l] = n.propsOptions;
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
        if (fo(n.emitsOptions, h))
          continue;
        const m = e[h];
        if (l)
          if (dt(r, h))
            m !== r[h] && (r[h] = m, c = !0);
          else {
            const v = rn(h);
            s[v] = Bl(
              l,
              a,
              v,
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
    ed(n, e, s, r) && (c = !0);
    let u;
    for (const f in a)
      (!e || // for camelCase
      !dt(e, f) && // it's possible the original props was passed in as kebab-case
      // and converted to camelCase (#955)
      ((u = $i(f)) === f || !dt(e, u))) && (l ? t && // for camelCase
      (t[f] !== void 0 || // for kebab-case
      t[u] !== void 0) && (s[f] = Bl(
        l,
        a,
        f,
        void 0,
        n,
        !0
      )) : delete s[f]);
    if (r !== a)
      for (const f in r)
        (!e || !dt(e, f)) && (delete r[f], c = !0);
  }
  c && fi(n.attrs, "set", "");
}
function ed(n, e, t, i) {
  const [s, r] = n.propsOptions;
  let o = !1, a;
  if (e)
    for (let l in e) {
      if (Pr(l))
        continue;
      const c = e[l];
      let u;
      s && dt(s, u = rn(l)) ? !r || !r.includes(u) ? t[u] = c : (a || (a = {}))[u] = c : fo(n.emitsOptions, l) || (!(l in i) || c !== i[l]) && (i[l] = c, o = !0);
    }
  if (r) {
    const l = /* @__PURE__ */ ht(t), c = a || _t;
    for (let u = 0; u < r.length; u++) {
      const f = r[u];
      t[f] = Bl(
        s,
        l,
        f,
        c[f],
        n,
        !dt(c, f)
      );
    }
  }
  return o;
}
function Bl(n, e, t, i, s, r) {
  const o = n[t];
  if (o != null) {
    const a = dt(o, "default");
    if (a && i === void 0) {
      const l = o.default;
      if (o.type !== Function && !o.skipFactory && Je(l)) {
        const { propsDefaults: c } = s;
        if (t in c)
          i = c[t];
        else {
          const u = Jr(s);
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
    ] && (i === "" || i === $i(t)) && (i = !0));
  }
  return i;
}
const sg = /* @__PURE__ */ new WeakMap();
function td(n, e, t = !1) {
  const i = t ? sg : e.propsCache, s = i.get(n);
  if (s)
    return s;
  const r = n.props, o = {}, a = [];
  let l = !1;
  if (!Je(n)) {
    const u = (f) => {
      l = !0;
      const [h, m] = td(f, e, !0);
      Gt(o, h), m && a.push(...m);
    };
    !t && e.mixins.length && e.mixins.forEach(u), n.extends && u(n.extends), n.mixins && n.mixins.forEach(u);
  }
  if (!r && !l)
    return mt(n) && i.set(n, os), os;
  if (je(r))
    for (let u = 0; u < r.length; u++) {
      const f = rn(r[u]);
      Jc(f) && (o[f] = _t);
    }
  else if (r)
    for (const u in r) {
      const f = rn(u);
      if (Jc(f)) {
        const h = r[u], m = o[f] = je(h) || Je(h) ? { type: h } : Gt({}, h), v = m.type;
        let _ = !1, d = !0;
        if (je(v))
          for (let p = 0; p < v.length; ++p) {
            const y = v[p], g = Je(y) && y.name;
            if (g === "Boolean") {
              _ = !0;
              break;
            } else g === "String" && (d = !1);
          }
        else
          _ = Je(v) && v.name === "Boolean";
        m[
          0
          /* shouldCast */
        ] = _, m[
          1
          /* shouldCastTrue */
        ] = d, (_ || dt(m, "default")) && a.push(f);
      }
    }
  const c = [o, a];
  return mt(n) && i.set(n, c), c;
}
function Jc(n) {
  return n[0] !== "$" && !Pr(n);
}
const yc = (n) => n === "_" || n === "_ctx" || n === "$stable", Mc = (n) => je(n) ? n.map(Gn) : [Gn(n)], rg = (n, e, t) => {
  if (e._n)
    return e;
  const i = fs((...s) => Mc(e(...s)), t);
  return i._c = !1, i;
}, nd = (n, e, t) => {
  const i = n._ctx;
  for (const s in n) {
    if (yc(s)) continue;
    const r = n[s];
    if (Je(r))
      e[s] = rg(s, r, i);
    else if (r != null) {
      const o = Mc(r);
      e[s] = () => o;
    }
  }
}, id = (n, e) => {
  const t = Mc(e);
  n.slots.default = () => t;
}, sd = (n, e, t) => {
  for (const i in e)
    (t || !yc(i)) && (n[i] = e[i]);
}, ag = (n, e, t) => {
  const i = n.slots = Jh();
  if (n.vnode.shapeFlag & 32) {
    const s = e._;
    s ? (sd(i, e, t), t && ph(i, "_", s, !0)) : nd(e, i);
  } else e && id(n, e);
}, og = (n, e, t) => {
  const { vnode: i, slots: s } = n;
  let r = !0, o = _t;
  if (i.shapeFlag & 32) {
    const a = e._;
    a ? t && a === 1 ? r = !1 : sd(s, e, t) : (r = !e.$stable, nd(e, s)), o = e;
  } else e && (id(n, e), o = { default: 1 });
  if (r)
    for (const a in s)
      !yc(a) && o[a] == null && delete s[a];
}, an = hg;
function lg(n) {
  return cg(n);
}
function cg(n, e) {
  const t = ao();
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
    setScopeId: m = Xn,
    insertStaticContent: v
  } = n, _ = (x, D, U, z = null, $ = null, ne = null, Me = void 0, me = null, re = !!D.dynamicChildren) => {
    if (x === D)
      return;
    x && !mr(x, D) && (z = B(x), O(x, $, ne, !0), x = null), D.patchFlag === -2 && (re = !1, D.dynamicChildren = null), D.dynamicChildren && x && x.dynamicChildren && x.dynamicChildren.hasOnce && (D.dynamicChildren === os && (D.dynamicChildren = []), D.dynamicChildren.hasOnce = !0);
    const { type: he, ref: Fe, shapeFlag: E } = D;
    switch (he) {
      case ho:
        d(x, D, U, z);
        break;
      case Si:
        p(x, D, U, z);
        break;
      case Oa:
        x == null && y(D, U, z, Me);
        break;
      case ot:
        Y(
          x,
          D,
          U,
          z,
          $,
          ne,
          Me,
          me,
          re
        );
        break;
      default:
        E & 1 ? R(
          x,
          D,
          U,
          z,
          $,
          ne,
          Me,
          me,
          re
        ) : E & 6 ? N(
          x,
          D,
          U,
          z,
          $,
          ne,
          Me,
          me,
          re
        ) : (E & 64 || E & 128) && he.process(
          x,
          D,
          U,
          z,
          $,
          ne,
          Me,
          me,
          re,
          we
        );
    }
    Fe != null && $ ? Ir(Fe, x && x.ref, ne, D || x, !D) : Fe == null && x && x.ref != null && Ir(x.ref, null, ne, x, !0);
  }, d = (x, D, U, z) => {
    if (x == null)
      i(
        D.el = a(D.children),
        U,
        z
      );
    else {
      const $ = D.el = x.el;
      D.children !== x.children && c($, D.children);
    }
  }, p = (x, D, U, z) => {
    x == null ? i(
      D.el = l(D.children || ""),
      U,
      z
    ) : D.el = x.el;
  }, y = (x, D, U, z) => {
    [x.el, x.anchor] = v(
      x.children,
      D,
      U,
      z,
      x.el,
      x.anchor
    );
  }, g = ({ el: x, anchor: D }, U, z) => {
    let $;
    for (; x && x !== D; )
      $ = h(x), i(x, U, z), x = $;
    i(D, U, z);
  }, T = ({ el: x, anchor: D }) => {
    let U;
    for (; x && x !== D; )
      U = h(x), s(x), x = U;
    s(D);
  }, R = (x, D, U, z, $, ne, Me, me, re) => {
    if (D.type === "svg" ? Me = "svg" : D.type === "math" && (Me = "mathml"), x == null)
      P(
        D,
        U,
        z,
        $,
        ne,
        Me,
        me,
        re
      );
    else {
      const he = x.el && x.el._isVueCE ? x.el : null;
      try {
        he && he._beginPatch(), S(
          x,
          D,
          $,
          ne,
          Me,
          me,
          re
        );
      } finally {
        he && he._endPatch();
      }
    }
  }, P = (x, D, U, z, $, ne, Me, me) => {
    let re, he;
    const { props: Fe, shapeFlag: E, transition: M, dirs: k } = x;
    if (re = x.el = o(
      x.type,
      ne,
      Fe && Fe.is,
      Fe
    ), E & 8 ? u(re, x.children) : E & 16 && G(
      x.children,
      re,
      null,
      z,
      $,
      Oo(x, ne),
      Me,
      me
    ), k && Ji(x, null, z, "created"), A(re, x, x.scopeId, Me, z), Fe) {
      for (const ue in Fe)
        ue !== "value" && !Pr(ue) && r(re, ue, null, Fe[ue], ne, z);
      "value" in Fe && r(re, "value", null, Fe.value, ne), (he = Fe.onVnodeBeforeMount) && Bn(he, z, x);
    }
    k && Ji(x, null, z, "beforeMount");
    const _e = ug($, M);
    _e && M.beforeEnter(re), i(re, D, U), ((he = Fe && Fe.onVnodeMounted) || _e || k) && an(() => {
      try {
        he && Bn(he, z, x), _e && M.enter(re), k && Ji(x, null, z, "mounted");
      } finally {
      }
    }, $);
  }, A = (x, D, U, z, $) => {
    if (U && m(x, U), z)
      for (let ne = 0; ne < z.length; ne++)
        m(x, z[ne]);
    if ($) {
      let ne = $.subTree;
      if (D === ne || ld(ne.type) && (ne.ssContent === D || ne.ssFallback === D)) {
        const Me = $.vnode;
        A(
          x,
          Me,
          Me.scopeId,
          Me.slotScopeIds,
          $.parent
        );
      }
    }
  }, G = (x, D, U, z, $, ne, Me, me, re = 0) => {
    for (let he = re; he < x.length; he++) {
      const Fe = x[he] = me ? ui(x[he]) : Gn(x[he]);
      _(
        null,
        Fe,
        D,
        U,
        z,
        $,
        ne,
        Me,
        me
      );
    }
  }, S = (x, D, U, z, $, ne, Me) => {
    const me = D.el = x.el;
    let { patchFlag: re, dynamicChildren: he, dirs: Fe } = D;
    re |= x.patchFlag & 16;
    const E = x.props || _t, M = D.props || _t;
    let k;
    if (U && Qi(U, !1), (k = M.onVnodeBeforeUpdate) && Bn(k, U, D, x), Fe && Ji(D, x, U, "beforeUpdate"), U && Qi(U, !0), // #6385 the old vnode may be a user-wrapped non-isomorphic block
    // Force full diff when block metadata is unstable.
    he && (!x.dynamicChildren || x.dynamicChildren.length !== he.length) && (re = 0, Me = !1, he = null), (E.innerHTML && M.innerHTML == null || E.textContent && M.textContent == null) && u(me, ""), he ? w(
      x.dynamicChildren,
      he,
      me,
      U,
      z,
      Oo(D, $),
      ne
    ) : Me || K(
      x,
      D,
      me,
      null,
      U,
      z,
      Oo(D, $),
      ne,
      !1
    ), re > 0) {
      if (re & 16)
        j(me, E, M, U, $);
      else if (re & 2 && E.class !== M.class && r(me, "class", null, M.class, $), re & 4 && r(me, "style", E.style, M.style, $), re & 8) {
        const _e = D.dynamicProps;
        for (let ue = 0; ue < _e.length; ue++) {
          const ve = _e[ue], Ie = E[ve], Se = M[ve];
          (Se !== Ie || ve === "value") && r(me, ve, Ie, Se, $, U);
        }
      }
      re & 1 && x.children !== D.children && u(me, D.children);
    } else !Me && he == null && j(me, E, M, U, $);
    ((k = M.onVnodeUpdated) || Fe) && an(() => {
      k && Bn(k, U, D, x), Fe && Ji(D, x, U, "updated");
    }, z);
  }, w = (x, D, U, z, $, ne, Me) => {
    for (let me = 0; me < D.length; me++) {
      const re = x[me], he = D[me], Fe = (
        // oldVNode may be an errored async setup() component inside Suspense
        // which will not have a mounted element
        re.el && // - In the case of a Fragment, we need to provide the actual parent
        // of the Fragment itself so it can move its children.
        (re.type === ot || // - In the case of different nodes, there is going to be a replacement
        // which also requires the correct parent container
        !mr(re, he) || // - In the case of a component, it could contain anything.
        re.shapeFlag & 198) ? f(re.el) : (
          // In other cases, the parent container is not actually used so we
          // just pass the block element here to avoid a DOM parentNode call.
          U
        )
      );
      _(
        re,
        he,
        Fe,
        null,
        z,
        $,
        ne,
        Me,
        !0
      );
    }
  }, j = (x, D, U, z, $) => {
    if (D !== U) {
      if (D !== _t)
        for (const ne in D)
          !Pr(ne) && !(ne in U) && r(
            x,
            ne,
            D[ne],
            null,
            $,
            z
          );
      for (const ne in U) {
        if (Pr(ne)) continue;
        const Me = U[ne], me = D[ne];
        Me !== me && ne !== "value" && r(x, ne, me, Me, $, z);
      }
      "value" in U && r(x, "value", D.value, U.value, $);
    }
  }, Y = (x, D, U, z, $, ne, Me, me, re) => {
    const he = D.el = x ? x.el : a(""), Fe = D.anchor = x ? x.anchor : a("");
    let { patchFlag: E, dynamicChildren: M, slotScopeIds: k } = D;
    k && (me = me ? me.concat(k) : k), x == null ? (i(he, U, z), i(Fe, U, z), G(
      // #10007
      // such fragment like `<></>` will be compiled into
      // a fragment which doesn't have a children.
      // In this case fallback to an empty array
      D.children || [],
      U,
      Fe,
      $,
      ne,
      Me,
      me,
      re
    )) : E > 0 && E & 64 && M && // #2715 the previous fragment could've been a BAILed one as a result
    // of renderSlot() with no valid children
    x.dynamicChildren && x.dynamicChildren.length === M.length ? (w(
      x.dynamicChildren,
      M,
      U,
      $,
      ne,
      Me,
      me
    ), // #2080 if the stable fragment has a key, it's a <template v-for> that may
    //  get moved around. Make sure all root level vnodes inherit el.
    // #2134 or if it's a component root, it may also get moved around
    // as the component is being moved.
    (D.key != null || $ && D === $.subTree) && rd(
      x,
      D,
      !0
      /* shallow */
    )) : K(
      x,
      D,
      U,
      Fe,
      $,
      ne,
      Me,
      me,
      re
    );
  }, N = (x, D, U, z, $, ne, Me, me, re) => {
    D.slotScopeIds = me, x == null ? D.shapeFlag & 512 ? $.ctx.activate(
      D,
      U,
      z,
      Me,
      re
    ) : V(
      D,
      U,
      z,
      $,
      ne,
      Me,
      re
    ) : X(x, D, re);
  }, V = (x, D, U, z, $, ne, Me) => {
    const me = x.component = xg(
      x,
      z,
      $
    );
    if (vc(x) && (me.ctx.renderer = we), Mg(me, !1, Me), me.asyncDep) {
      if ($ && $.registerDep(me, le, Me), !x.el) {
        const re = me.subTree = pt(Si);
        p(null, re, D, U), x.placeholder = re.el;
      }
    } else
      le(
        me,
        x,
        D,
        U,
        $,
        ne,
        Me
      );
  }, X = (x, D, U) => {
    const z = D.component = x.component;
    if (eg(x, D, U))
      if (z.asyncDep && !z.asyncResolved) {
        D.el = x.el, W(z, D, U);
        return;
      } else
        z.next = D, z.update();
    else
      D.el = x.el, z.vnode = D;
  }, le = (x, D, U, z, $, ne, Me) => {
    const me = () => {
      if (x.isMounted) {
        let { next: E, bu: M, u: k, parent: _e, vnode: ue } = x;
        {
          const I = ad(x);
          if (I) {
            E && (E.el = ue.el, W(x, E, Me)), I.asyncDep.then(() => {
              an(() => {
                x.isUnmounted || he();
              }, $);
            });
            return;
          }
        }
        let ve = E, Ie;
        Qi(x, !1), E ? (E.el = ue.el, W(x, E, Me)) : E = ue, M && Ia(M), (Ie = E.props && E.props.onVnodeBeforeUpdate) && Bn(Ie, _e, E, ue), Qi(x, !0);
        const Se = Kc(x), J = x.subTree;
        x.subTree = Se, _(
          J,
          Se,
          // parent may have changed if it's in a teleport
          f(J.el),
          // anchor may have changed if it's in a fragment
          B(J),
          x,
          $,
          ne
        ), E.el = Se.el, ve === null && tg(x, Se.el), k && an(k, $), (Ie = E.props && E.props.onVnodeUpdated) && an(
          () => Bn(Ie, _e, E, ue),
          $
        );
      } else {
        let E;
        const { el: M, props: k } = D, { bm: _e, m: ue, parent: ve, root: Ie, type: Se } = x, J = Ur(D);
        Qi(x, !1), _e && Ia(_e), !J && (E = k && k.onVnodeBeforeMount) && Bn(E, ve, D), Qi(x, !0);
        {
          Ie.ce && Ie.ce._hasShadowRoot() && Ie.ce._injectChildStyle(
            Se,
            x.parent ? x.parent.type : void 0
          );
          const I = x.subTree = Kc(x);
          _(
            null,
            I,
            U,
            z,
            x,
            $,
            ne
          ), D.el = I.el;
        }
        if (ue && an(ue, $), !J && (E = k && k.onVnodeMounted)) {
          const I = D;
          an(
            () => Bn(E, ve, I),
            $
          );
        }
        (D.shapeFlag & 256 || ve && Ur(ve.vnode) && ve.vnode.shapeFlag & 256) && x.a && an(x.a, $), x.isMounted = !0, D = U = z = null;
      }
    };
    x.scope.on();
    const re = x.effect = new vh(me);
    x.scope.off();
    const he = x.update = re.run.bind(re), Fe = x.job = re.runIfDirty.bind(re);
    Fe.i = x, Fe.id = x.uid, re.scheduler = () => gc(Fe), Qi(x, !0), he();
  }, W = (x, D, U) => {
    D.component = x;
    const z = x.vnode.props;
    x.vnode = D, x.next = null, ig(x, D.props, z, U), og(x, D.children, U), Mi(), Gc(x), bi();
  }, K = (x, D, U, z, $, ne, Me, me, re = !1) => {
    const he = x && x.children, Fe = x ? x.shapeFlag : 0, E = D.children, { patchFlag: M, shapeFlag: k } = D;
    if (M > 0) {
      if (M & 128) {
        be(
          he,
          E,
          U,
          z,
          $,
          ne,
          Me,
          me,
          re
        );
        return;
      } else if (M & 256) {
        ge(
          he,
          E,
          U,
          z,
          $,
          ne,
          Me,
          me,
          re
        );
        return;
      }
    }
    k & 8 ? (Fe & 16 && Ue(he, $, ne), E !== he && u(U, E)) : Fe & 16 ? k & 16 ? be(
      he,
      E,
      U,
      z,
      $,
      ne,
      Me,
      me,
      re
    ) : Ue(he, $, ne, !0) : (Fe & 8 && u(U, ""), k & 16 && G(
      E,
      U,
      z,
      $,
      ne,
      Me,
      me,
      re
    ));
  }, ge = (x, D, U, z, $, ne, Me, me, re) => {
    x = x || os, D = D || os;
    const he = x.length, Fe = D.length, E = Math.min(he, Fe);
    let M;
    for (M = 0; M < E; M++) {
      const k = D[M] = re ? ui(D[M]) : Gn(D[M]);
      _(
        x[M],
        k,
        U,
        null,
        $,
        ne,
        Me,
        me,
        re
      );
    }
    he > Fe ? Ue(
      x,
      $,
      ne,
      !0,
      !1,
      E
    ) : G(
      D,
      U,
      z,
      $,
      ne,
      Me,
      me,
      re,
      E
    );
  }, be = (x, D, U, z, $, ne, Me, me, re) => {
    let he = 0;
    const Fe = D.length;
    let E = x.length - 1, M = Fe - 1;
    for (; he <= E && he <= M; ) {
      const k = x[he], _e = D[he] = re ? ui(D[he]) : Gn(D[he]);
      if (mr(k, _e))
        _(
          k,
          _e,
          U,
          null,
          $,
          ne,
          Me,
          me,
          re
        );
      else
        break;
      he++;
    }
    for (; he <= E && he <= M; ) {
      const k = x[E], _e = D[M] = re ? ui(D[M]) : Gn(D[M]);
      if (mr(k, _e))
        _(
          k,
          _e,
          U,
          null,
          $,
          ne,
          Me,
          me,
          re
        );
      else
        break;
      E--, M--;
    }
    if (he > E) {
      if (he <= M) {
        const k = M + 1, _e = k < Fe ? D[k].el : z;
        for (; he <= M; )
          _(
            null,
            D[he] = re ? ui(D[he]) : Gn(D[he]),
            U,
            _e,
            $,
            ne,
            Me,
            me,
            re
          ), he++;
      }
    } else if (he > M)
      for (; he <= E; )
        O(x[he], $, ne, !0), he++;
    else {
      const k = he, _e = he, ue = /* @__PURE__ */ new Map();
      for (he = _e; he <= M; he++) {
        const Ee = D[he] = re ? ui(D[he]) : Gn(D[he]);
        Ee.key != null && ue.set(Ee.key, he);
      }
      let ve, Ie = 0;
      const Se = M - _e + 1;
      let J = !1, I = 0;
      const xe = new Array(Se);
      for (he = 0; he < Se; he++) xe[he] = 0;
      for (he = k; he <= E; he++) {
        const Ee = x[he];
        if (Ie >= Se) {
          O(Ee, $, ne, !0);
          continue;
        }
        let Ce;
        if (Ee.key != null)
          Ce = ue.get(Ee.key);
        else
          for (ve = _e; ve <= M; ve++)
            if (xe[ve - _e] === 0 && mr(Ee, D[ve])) {
              Ce = ve;
              break;
            }
        Ce === void 0 ? O(Ee, $, ne, !0) : (xe[Ce - _e] = he + 1, Ce >= I ? I = Ce : J = !0, _(
          Ee,
          D[Ce],
          U,
          null,
          $,
          ne,
          Me,
          me,
          re
        ), Ie++);
      }
      const De = J ? fg(xe) : os;
      for (ve = De.length - 1, he = Se - 1; he >= 0; he--) {
        const Ee = _e + he, Ce = D[Ee], Xe = D[Ee + 1], et = Ee + 1 < Fe ? (
          // #13559, #14173 fallback to el placeholder for unresolved async component
          Xe.el || od(Xe)
        ) : z;
        xe[he] === 0 ? _(
          null,
          Ce,
          U,
          et,
          $,
          ne,
          Me,
          me,
          re
        ) : J && (ve < 0 || he !== De[ve] ? q(Ce, U, et, 2) : ve--);
      }
    }
  }, q = (x, D, U, z, $ = null) => {
    const { el: ne, type: Me, transition: me, children: re, shapeFlag: he } = x;
    if (he & 6) {
      q(x.component.subTree, D, U, z);
      return;
    }
    if (he & 128) {
      x.suspense.move(D, U, z);
      return;
    }
    if (he & 64) {
      Me.move(x, D, U, we);
      return;
    }
    if (Me === ot) {
      i(ne, D, U);
      for (let E = 0; E < re.length; E++)
        q(re[E], D, U, z);
      i(x.anchor, D, U);
      return;
    }
    if (Me === Oa) {
      g(x, D, U);
      return;
    }
    if (z !== 2 && he & 1 && me)
      if (z === 0)
        me.persisted && !ne[Io] ? i(ne, D, U) : (me.beforeEnter(ne), i(ne, D, U), an(() => me.enter(ne), $));
      else {
        const { leave: E, delayLeave: M, afterLeave: k } = me, _e = () => {
          x.ctx.isUnmounted ? s(ne) : i(ne, D, U);
        }, ue = () => {
          const ve = ne._isLeaving || !!ne[Io];
          ne._isLeaving && ne[Io](
            !0
            /* cancelled */
          ), me.persisted && !ve ? _e() : E(ne, () => {
            _e(), k && k();
          });
        };
        M ? M(ne, _e, ue) : ue();
      }
    else
      i(ne, D, U);
  }, O = (x, D, U, z = !1, $ = !1) => {
    const {
      type: ne,
      props: Me,
      ref: me,
      children: re,
      dynamicChildren: he,
      shapeFlag: Fe,
      patchFlag: E,
      dirs: M,
      cacheIndex: k,
      memo: _e
    } = x;
    if ((E === -2 || he && he.hasOnce) && ($ = !1), me != null && (Mi(), Ir(me, null, U, x, !0), bi()), k != null && (!x.ctx || x.ctx === D) && (D.renderCache[k] = void 0), Fe & 256) {
      D.ctx.deactivate(x);
      return;
    }
    const ue = Fe & 1 && M, ve = !Ur(x);
    let Ie;
    if (ve && (Ie = Me && Me.onVnodeBeforeUnmount) && Bn(Ie, D, x), Fe & 6)
      Ae(x.component, U, z);
    else {
      if (Fe & 128) {
        x.suspense.unmount(U, z);
        return;
      }
      ue && Ji(x, null, D, "beforeUnmount"), Fe & 64 ? x.type.remove(
        x,
        D,
        U,
        we,
        z
      ) : he && // #5154
      // when v-once is used inside a block, setBlockTracking(-1) marks the
      // parent block with hasOnce: true
      // so that it doesn't take the fast path during unmount - otherwise
      // components nested in v-once are never unmounted.
      !he.hasOnce && // #1153: fast path should not be taken for non-stable (v-for) fragments
      (ne !== ot || E > 0 && E & 64) ? Ue(
        he,
        D,
        U,
        !1,
        !0
      ) : (ne === ot && E & 384 || !$ && Fe & 16) && Ue(re, D, U), z && te(x);
    }
    const Se = _e != null && k == null;
    (ve && (Ie = Me && Me.onVnodeUnmounted) || ue || Se) && an(() => {
      Ie && Bn(Ie, D, x), ue && Ji(x, null, D, "unmounted"), Se && (x.el = null);
    }, U);
  }, te = (x) => {
    const { type: D, el: U, anchor: z, transition: $ } = x;
    if (D === ot) {
      ye(U, z);
      return;
    }
    if (D === Oa) {
      T(x), $ && !$.persisted && $.afterLeave && $.afterLeave();
      return;
    }
    const ne = () => {
      s(U), $ && !$.persisted && $.afterLeave && $.afterLeave();
    };
    if (x.shapeFlag & 1 && $ && !$.persisted) {
      const { leave: Me, delayLeave: me } = $, re = () => Me(U, ne);
      me ? me(x.el, ne, re) : re();
    } else
      ne();
  }, ye = (x, D) => {
    let U;
    for (; x !== D; )
      U = h(x), s(x), x = U;
    s(D);
  }, Ae = (x, D, U) => {
    const { bum: z, scope: $, job: ne, subTree: Me, um: me, m: re, a: he } = x;
    Qc(re), Qc(he), z && Ia(z), $.stop(), ne ? (ne.flags |= 8, O(Me, x, D, U)) : x.vnode.el && Me && (Me.transition = x.vnode.transition, O(Me, x, D, U)), me && an(me, D), an(() => {
      x.isUnmounted = !0;
    }, D);
  }, Ue = (x, D, U, z = !1, $ = !1, ne = 0) => {
    for (let Me = ne; Me < x.length; Me++)
      O(x[Me], D, U, z, $);
  }, B = (x) => {
    if (x.shapeFlag & 6)
      return B(x.component.subTree);
    if (x.shapeFlag & 128)
      return x.suspense.next();
    const D = h(x.anchor || x.el), U = D && D[Am];
    return U ? h(U) : D;
  };
  let oe = !1;
  const ce = (x, D, U) => {
    let z;
    x == null ? D._vnode && (O(D._vnode, null, null, !0), z = D._vnode.component) : _(
      D._vnode || null,
      x,
      D,
      null,
      null,
      null,
      U
    ), D._vnode = x, oe || (oe = !0, Gc(z), Fh(), oe = !1);
  }, we = {
    p: _,
    um: O,
    m: q,
    r: te,
    mt: V,
    mc: G,
    pc: K,
    pbc: w,
    n: B,
    o: n
  };
  return {
    render: ce,
    hydrate: void 0,
    createApp: qm(ce)
  };
}
function Oo({ type: n, props: e }, t) {
  return t === "svg" && n === "foreignObject" || t === "mathml" && n === "annotation-xml" && e && e.encoding && e.encoding.includes("html") ? void 0 : t;
}
function Qi({ effect: n, job: e }, t) {
  t ? (n.flags |= 32, e.flags |= 4) : (n.flags &= -33, e.flags &= -5);
}
function ug(n, e) {
  return (!n || n && !n.pendingBranch) && e && !e.persisted;
}
function rd(n, e, t = !1) {
  const i = n.children, s = e.children;
  if (je(i) && je(s))
    for (let r = 0; r < i.length; r++) {
      const o = i[r];
      let a = s[r];
      a.shapeFlag & 1 && !a.dynamicChildren && ((a.patchFlag <= 0 || a.patchFlag === 32) && (a = s[r] = ui(s[r]), a.el = o.el), !t && a.patchFlag !== -2 && rd(o, a)), a.type === ho && (a.patchFlag === -1 && (a = s[r] = ui(a)), a.el = o.el), a.type === Si && !a.el && (a.el = o.el);
    }
}
function fg(n) {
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
function ad(n) {
  const e = n.subTree.component;
  if (e)
    return e.asyncDep && !e.asyncResolved ? e : ad(e);
}
function Qc(n) {
  if (n)
    for (let e = 0; e < n.length; e++)
      n[e].flags |= 8;
}
function od(n) {
  if (n.placeholder)
    return n.placeholder;
  const e = n.component;
  return e ? od(e.subTree) : null;
}
const ld = (n) => n.__isSuspense;
function hg(n, e) {
  e && e.pendingBranch ? je(n) ? e.effects.push(...n) : e.effects.push(n) : bm(n);
}
const ot = /* @__PURE__ */ Symbol.for("v-fgt"), ho = /* @__PURE__ */ Symbol.for("v-txt"), Si = /* @__PURE__ */ Symbol.for("v-cmt"), Oa = /* @__PURE__ */ Symbol.for("v-stc"), ds = [];
let pn = null;
function ee(n = !1) {
  ds.push(pn = n ? null : []);
}
function cd() {
  ds.pop(), pn = ds[ds.length - 1] || null;
}
let Hr = 1;
function Xa(n, e = !1) {
  Hr += n, n < 0 && pn && e && (pn.hasOnce = !0);
}
function ud(n) {
  return n.dynamicChildren = Hr > 0 ? pn || os : null, cd(), Hr > 0 && pn && pn.push(n), n;
}
function se(n, e, t, i, s, r) {
  return ud(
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
function Gr(n, e, t, i, s) {
  return ud(
    pt(
      n,
      e,
      t,
      i,
      s,
      !0
    )
  );
}
function $a(n) {
  return n ? n.__v_isVNode === !0 : !1;
}
function mr(n, e) {
  return n.type === e.type && n.key === e.key;
}
const fd = ({ key: n }) => n ?? null, Na = ({
  ref: n,
  ref_key: e,
  ref_for: t
}) => (typeof n == "number" && (n = "" + n), n != null ? At(n) || /* @__PURE__ */ qt(n) || Je(n) ? { i: dn, r: n, k: e, f: !!t } : n : null);
function b(n, e = null, t = null, i = 0, s = null, r = n === ot ? 0 : 1, o = !1, a = !1) {
  const l = {
    __v_isVNode: !0,
    __v_skip: !0,
    type: n,
    props: e,
    key: e && fd(e),
    ref: e && Na(e),
    scopeId: Bh,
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
    ctx: dn
  };
  return a ? (qa(l, t), r & 128 && n.normalize(l)) : t && (l.shapeFlag |= At(t) ? 8 : 16), Hr > 0 && // avoid a block node from tracking itself
  !o && // has current parent block
  pn && // presence of a patch flag indicates this node needs patching on updates.
  // component nodes also should always be patched, because even if the
  // component doesn't need to update, it needs to persist the instance on to
  // the next vnode so that it can be properly unmounted later.
  (l.patchFlag > 0 || r & 6) && // the EVENTS flag is only for hydration and if it is the only flag, the
  // vnode should not be considered dynamic due to handler caching.
  l.patchFlag !== 32 && pn.push(l), l;
}
const pt = dg;
function dg(n, e = null, t = null, i = 0, s = null, r = !1) {
  if ((!n || n === Bm) && (n = Si), $a(n)) {
    const a = Js(
      n,
      e,
      !0
      /* mergeRef: true */
    );
    return t && qa(a, t), Hr > 0 && !r && pn && (a.shapeFlag & 6 ? pn[pn.indexOf(n)] = a : pn.push(a)), a.patchFlag = -2, a;
  }
  if (Ag(n) && (n = n.__vccOpts), e) {
    e = pg(e);
    let { class: a, style: l } = e;
    a && !At(a) && (e.class = ut(a)), mt(l) && (/* @__PURE__ */ pc(l) && !je(l) && (l = Gt({}, l)), e.style = $t(l));
  }
  const o = At(n) ? 1 : ld(n) ? 128 : co(n) ? 64 : mt(n) ? 4 : Je(n) ? 2 : 0;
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
function pg(n) {
  return n ? /* @__PURE__ */ pc(n) || Qh(n) ? Gt({}, n) : n : null;
}
function Js(n, e, t = !1, i = !1) {
  const { props: s, ref: r, patchFlag: o, children: a, transition: l } = n, c = e ? gg(s || {}, e) : s, u = {
    __v_isVNode: !0,
    __v_skip: !0,
    type: n.type,
    props: c,
    key: c && fd(c),
    ref: e && e.ref ? (
      // #2078 in the case of <component :is="vnode" ref="extra"/>
      // if the vnode itself already has a ref, cloneVNode will need to merge
      // the refs so the single vnode can be set on multiple refs
      t && r ? je(r) ? r.concat(Na(e)) : [r, Na(e)] : Na(e)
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
    patchFlag: e && n.type !== ot ? o === -1 ? 16 : o | 16 : o,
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
    ssContent: n.ssContent && Js(n.ssContent),
    ssFallback: n.ssFallback && Js(n.ssFallback),
    placeholder: n.placeholder,
    el: n.el,
    anchor: n.anchor,
    ctx: n.ctx,
    ce: n.ce,
    cacheIndex: n.cacheIndex
  };
  return l && i && _c(
    u,
    l.clone(u)
  ), u;
}
function Ze(n = " ", e = 0) {
  return pt(ho, null, n, e);
}
function mg(n, e) {
  const t = pt(Oa, null, n);
  return t.staticCount = e, t;
}
function Ve(n = "", e = !1) {
  return e ? (ee(), Gr(Si, null, n)) : pt(Si, null, n);
}
function Gn(n) {
  return n == null || typeof n == "boolean" ? pt(Si) : je(n) ? pt(
    ot,
    null,
    // #3666, avoid reference pollution when reusing vnode
    n.slice()
  ) : $a(n) ? ui(n) : pt(ho, null, String(n));
}
function ui(n) {
  return n.el === null && n.patchFlag !== -1 || n.memo ? n : Js(n);
}
function qa(n, e) {
  let t = 0;
  const { shapeFlag: i } = n;
  if (e == null)
    e = null;
  else if (je(e))
    t = 16;
  else if (typeof e == "object")
    if (i & 65) {
      const s = e.default;
      s && (s._c && (s._d = !1), qa(n, s()), s._c && (s._d = !0));
      return;
    } else {
      t = 32;
      const s = e._;
      !s && !Qh(e) ? e._ctx = dn : s === 3 && dn && (dn.slots._ === 1 ? e._ = 1 : (e._ = 2, n.patchFlag |= 1024));
    }
  else if (Je(e)) {
    if (i & 65) {
      qa(n, { default: e });
      return;
    }
    e = { default: e, _ctx: dn }, t = 32;
  } else
    e = String(e), i & 64 ? (t = 16, e = [Ze(e)]) : t = 8;
  n.children = e, n.shapeFlag |= t;
}
function gg(...n) {
  const e = {};
  for (let t = 0; t < n.length; t++) {
    const i = n[t];
    for (const s in i)
      if (s === "class")
        e.class !== i.class && (e.class = ut([e.class, i.class]));
      else if (s === "style")
        e.style = $t([e.style, i.style]);
      else if (to(s)) {
        const r = e[s], o = i[s];
        o && r !== o && !(je(r) && r.includes(o)) ? e[s] = r ? [].concat(r, o) : o : o == null && r == null && // mergeProps({ 'onUpdate:modelValue': undefined }) should not retain
        // the model listener.
        !no(s) && (e[s] = o);
      } else s !== "" && (e[s] = i[s]);
  }
  return e;
}
function Bn(n, e, t, i = null) {
  Fn(n, e, 7, [
    t,
    i
  ]);
}
const _g = qh();
let vg = 0;
function xg(n, e, t) {
  const i = n.type, s = (e ? e.appContext : n.appContext) || _g, r = {
    uid: vg++,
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
    scope: new $p(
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
    propsOptions: td(i, s),
    emitsOptions: Yh(i, s),
    // emit
    emit: null,
    // to be set immediately
    emitted: null,
    // props default value
    propsDefaults: _t,
    // inheritAttrs
    inheritAttrs: i.inheritAttrs,
    // state
    ctx: _t,
    data: _t,
    props: _t,
    attrs: _t,
    slots: _t,
    refs: _t,
    setupState: _t,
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
  return r.ctx = { _: r }, r.root = e ? e.root : r, r.emit = Km.bind(null, r), n.ce && n.ce(r), r;
}
let Xt = null;
const yg = () => Xt || dn;
let Ya, Vr;
{
  const n = ao(), e = (t, i) => {
    let s;
    return (s = n[t]) || (s = n[t] = []), s.push(i), (r) => {
      s.length > 1 ? s.forEach((o) => o(r)) : s[0](r);
    };
  };
  Ya = e(
    "__VUE_INSTANCE_SETTERS__",
    (t) => Xt = t
  ), Vr = e(
    "__VUE_SSR_SETTERS__",
    (t) => Wr = t
  );
}
const Jr = (n) => {
  const e = Xt;
  return Ya(n), n.scope.on(), () => {
    n.scope.off(), Ya(e);
  };
}, eu = () => {
  Xt && Xt.scope.off(), Ya(null);
};
function hd(n) {
  return n.vnode.shapeFlag & 4;
}
let Wr = !1;
function Mg(n, e = !1, t = !1) {
  e && Vr(e);
  const { props: i, children: s } = n.vnode, r = hd(n);
  ng(n, i, r, e), ag(n, s, t || e);
  const o = r ? bg(n, e) : void 0;
  return e && Vr(!1), o;
}
function bg(n, e) {
  const t = n.type;
  n.accessCache = /* @__PURE__ */ Object.create(null), n.proxy = new Proxy(n.ctx, Hm);
  const { setup: i } = t;
  if (i) {
    Mi();
    const s = n.setupContext = i.length > 1 ? Eg(n) : null, r = Jr(n), o = Kr(
      i,
      n,
      0,
      [
        n.props,
        s
      ]
    ), a = fh(o);
    if (bi(), r(), (a || n.sp) && !Ur(n) && Vh(n), a) {
      if (o.then(eu, eu), e)
        return o.then((l) => {
          Vr(!0);
          try {
            tu(n, l, e);
          } finally {
            Vr(!1);
          }
        }).catch((l) => {
          lo(l, n, 0);
        });
      n.asyncDep = o;
    } else
      tu(n, o);
  } else
    dd(n);
}
function tu(n, e, t) {
  Je(e) ? n.type.__ssrInlineRender ? n.ssrRender = e : n.render = e : mt(e) && (n.setupState = Uh(e)), dd(n);
}
function dd(n, e, t) {
  const i = n.type;
  n.render || (n.render = i.render || Xn);
  {
    const s = Jr(n);
    Mi();
    try {
      Gm(n);
    } finally {
      bi(), s();
    }
  }
}
const Sg = {
  get(n, e) {
    return jt(n, "get", ""), n[e];
  }
};
function Eg(n) {
  const e = (t) => {
    n.exposed = t || {};
  };
  return {
    attrs: new Proxy(n.attrs, Sg),
    slots: n.slots,
    emit: n.emit,
    expose: e
  };
}
function po(n) {
  return n.exposed ? n.exposeProxy || (n.exposeProxy = new Proxy(Uh(hm(n.exposed)), {
    get(e, t) {
      if (t in e)
        return e[t];
      if (t in Or)
        return Or[t](n);
    },
    has(e, t) {
      return t in e || t in Or;
    }
  })) : n.proxy;
}
function Tg(n, e = !0) {
  return Je(n) ? n.displayName || n.name : n.name || e && n.__name;
}
function Ag(n) {
  return Je(n) && "__vccOpts" in n;
}
const Ge = (n, e) => /* @__PURE__ */ _m(n, e, Wr);
function pd(n, e, t) {
  try {
    Xa(-1);
    const i = arguments.length;
    return i === 2 ? mt(e) && !je(e) ? $a(e) ? pt(n, null, [e]) : pt(n, e) : pt(n, null, e) : (i > 3 ? t = Array.prototype.slice.call(arguments, 2) : i === 3 && $a(t) && (t = [t]), pt(n, e, t));
  } finally {
    Xa(1);
  }
}
const wg = "3.5.43";
/**
* @vue/runtime-dom v3.5.43
* (c) 2018-present Yuxi (Evan) You and Vue contributors
* @license MIT
**/
let zl;
const nu = typeof window < "u" && window.trustedTypes;
if (nu)
  try {
    zl = /* @__PURE__ */ nu.createPolicy("vue", {
      createHTML: (n) => n
    });
  } catch {
  }
const md = zl ? (n) => zl.createHTML(n) : (n) => n, Rg = "http://www.w3.org/2000/svg", Cg = "http://www.w3.org/1998/Math/MathML", ci = typeof document < "u" ? document : null, iu = ci && /* @__PURE__ */ ci.createElement("template"), Pg = {
  insert: (n, e, t) => {
    e.insertBefore(n, t || null);
  },
  remove: (n) => {
    const e = n.parentNode;
    e && e.removeChild(n);
  },
  createElement: (n, e, t, i) => {
    const s = e === "svg" ? ci.createElementNS(Rg, n) : e === "mathml" ? ci.createElementNS(Cg, n) : t ? ci.createElement(n, { is: t }) : ci.createElement(n);
    return n === "select" && i && i.multiple != null && s.setAttribute("multiple", i.multiple), s;
  },
  createText: (n) => ci.createTextNode(n),
  createComment: (n) => ci.createComment(n),
  setText: (n, e) => {
    n.nodeValue = e;
  },
  setElementText: (n, e) => {
    n.textContent = e;
  },
  parentNode: (n) => n.parentNode,
  nextSibling: (n) => n.nextSibling,
  querySelector: (n) => ci.querySelector(n),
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
      iu.innerHTML = md(
        i === "svg" ? `<svg>${n}</svg>` : i === "mathml" ? `<math>${n}</math>` : n
      );
      const a = iu.content;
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
}, Lg = /* @__PURE__ */ Symbol("_vtc");
function Dg(n, e, t) {
  const i = n[Lg];
  i && (e = (e ? [e, ...i] : [...i]).join(" ")), e == null ? n.removeAttribute("class") : t ? n.setAttribute("class", e) : n.className = e;
}
const Ka = /* @__PURE__ */ Symbol("_vod"), gd = /* @__PURE__ */ Symbol("_vsh"), _d = {
  // used for prop mismatch check during hydration
  name: "show",
  beforeMount(n, { value: e }, { transition: t }) {
    n[Ka] = n.style.display === "none" ? "" : n.style.display, t && e ? t.beforeEnter(n) : gr(n, e);
  },
  mounted(n, { value: e }, { transition: t }) {
    t && e && t.enter(n);
  },
  updated(n, { value: e, oldValue: t }, { transition: i }) {
    !e != !t && (i ? e ? (i.beforeEnter(n), gr(n, !0), i.enter(n)) : i.leave(n, () => {
      gr(n, !1);
    }) : gr(n, e));
  },
  beforeUnmount(n, { value: e }) {
    gr(n, e);
  }
};
function gr(n, e) {
  n.style.display = e ? n[Ka] : "none", n[gd] = !e;
}
const Ig = /* @__PURE__ */ Symbol(""), Ug = /(?:^|;)\s*display\s*:/;
function Og(n, e, t) {
  const i = n.style, s = At(t);
  let r = !1;
  if (t && !s) {
    if (e)
      if (At(e))
        for (const o of e.split(";")) {
          const a = o.slice(0, o.indexOf(":")).trim();
          t[a] == null && Rr(i, a, "");
        }
      else
        for (const o in e)
          t[o] == null && Rr(i, o, "");
    for (const o in t) {
      o === "display" && (r = !0);
      const a = t[o];
      a != null ? Fg(
        n,
        o,
        !At(e) && e ? e[o] : void 0,
        a
      ) || Rr(i, o, a) : Rr(i, o, "");
    }
  } else if (s) {
    if (e !== t) {
      const o = i[Ig];
      o && (t += ";" + o), i.cssText = t, r = Ug.test(t);
    }
  } else e && n.removeAttribute("style");
  Ka in n && (n[Ka] = r ? i.display : "", n[gd] && (i.display = "none"));
}
const ia = /\s*!important$/;
function Rr(n, e, t) {
  if (je(t))
    t.forEach((i) => Rr(n, e, i));
  else if (t == null && (t = ""), e.startsWith("--"))
    ia.test(t) ? n.setProperty(e, t.replace(ia, ""), "important") : n.setProperty(e, t);
  else {
    const i = Ng(n, e);
    ia.test(t) ? n.setProperty(
      $i(i),
      t.replace(ia, ""),
      "important"
    ) : n[i] = t;
  }
}
const su = ["Webkit", "Moz", "ms"], No = {};
function Ng(n, e) {
  const t = No[e];
  if (t)
    return t;
  let i = rn(e);
  if (i !== "filter" && i in n)
    return No[e] = i;
  i = so(i);
  for (let s = 0; s < su.length; s++) {
    const r = su[s] + i;
    if (r in n)
      return No[e] = r;
  }
  return e;
}
function Fg(n, e, t, i) {
  return n.tagName === "TEXTAREA" && (e === "width" || e === "height") && At(i) && t === i;
}
const ru = "http://www.w3.org/1999/xlink";
function au(n, e, t, i, s, r = Wp(e)) {
  i && e.startsWith("xlink:") ? t == null ? n.removeAttributeNS(ru, e.slice(6, e.length)) : n.setAttributeNS(ru, e, t) : t == null || r && !mh(t) ? n.removeAttribute(e) : n.setAttribute(
    e,
    r ? "" : $n(t) ? String(t) : t
  );
}
function ou(n, e, t, i, s) {
  if (e === "innerHTML" || e === "textContent") {
    t != null && (n[e] = e === "innerHTML" ? md(t) : t);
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
    a === "boolean" ? t = mh(t) : t == null && a === "string" ? (t = "", o = !0) : a === "number" && (t = 0, o = !0);
  }
  try {
    n[e] = t;
  } catch {
  }
  o && n.removeAttribute(s || e);
}
function ki(n, e, t, i) {
  n.addEventListener(e, t, i);
}
function kg(n, e, t, i) {
  n.removeEventListener(e, t, i);
}
const lu = /* @__PURE__ */ Symbol("_vei");
function Bg(n, e, t, i, s = null) {
  const r = n[lu] || (n[lu] = {}), o = r[e];
  if (i && o)
    o.value = i;
  else {
    const [a, l] = Gg(e);
    if (i) {
      const c = r[e] = jg(
        i,
        s
      );
      ki(n, a, c, l);
    } else o && (kg(n, a, o, l), r[e] = void 0);
  }
}
const zg = /(Once|Passive|Capture)$/, Hg = /^on:?(?:Once|Passive|Capture)$/;
function Gg(n) {
  let e, t;
  for (; (t = n.match(zg)) && !Hg.test(n); )
    e || (e = {}), n = n.slice(0, n.length - t[1].length), e[t[1].toLowerCase()] = !0;
  return [n[2] === ":" ? n.slice(3) : $i(n.slice(2)), e];
}
let Fo = 0;
const Vg = /* @__PURE__ */ Promise.resolve(), Wg = () => Fo || (Vg.then(() => Fo = 0), Fo = Date.now());
function jg(n, e) {
  const t = (i) => {
    if (!i._vts)
      i._vts = Date.now();
    else if (i._vts <= t.attached)
      return;
    const s = t.value;
    if (je(s)) {
      const r = i.stopImmediatePropagation;
      i.stopImmediatePropagation = () => {
        r.call(i), i._stopped = !0;
      };
      const o = s.slice(), a = [i];
      for (let l = 0; l < o.length && !i._stopped; l++) {
        const c = o[l];
        c && Fn(
          c,
          e,
          5,
          a
        );
      }
    } else
      Fn(
        s,
        e,
        5,
        [i]
      );
  };
  return t.value = n, t.attached = Wg(), t;
}
const cu = (n) => n.charCodeAt(0) === 111 && n.charCodeAt(1) === 110 && // lowercase letter
n.charCodeAt(2) > 96 && n.charCodeAt(2) < 123, Xg = (n, e, t, i, s, r) => {
  const o = s === "svg";
  e === "class" ? Dg(n, i, o) : e === "style" ? Og(n, t, i) : to(e) ? no(e) || Bg(n, e, t, i, r) : (e[0] === "." ? (e = e.slice(1), !0) : e[0] === "^" ? (e = e.slice(1), !1) : $g(n, e, i, o)) ? (ou(n, e, i), !n.tagName.includes("-") && (e === "value" || e === "checked" || e === "selected") && au(n, e, i, o, r, e !== "value")) : /* #11081 force set props for possible async custom element */ n._isVueCE && // #12408 check if it's declared prop or it's async custom element
  (qg(n, e) || // @ts-expect-error _def is private
  n._def.__asyncLoader && (/[A-Z]/.test(e) || !At(i))) ? ou(n, rn(e), i, r, e) : (e === "true-value" ? n._trueValue = i : e === "false-value" && (n._falseValue = i), au(n, e, i, o));
};
function $g(n, e, t, i) {
  if (i)
    return !!(e === "innerHTML" || e === "textContent" || e in n && cu(e) && Je(t));
  if (e === "spellcheck" || e === "draggable" || e === "translate" || e === "autocorrect" || e === "sandbox" && n.tagName === "IFRAME" || e === "form" || e === "list" && n.tagName === "INPUT" || e === "type" && n.tagName === "TEXTAREA")
    return !1;
  if (e === "width" || e === "height") {
    const s = n.tagName;
    if (s === "IMG" || s === "VIDEO" || s === "CANVAS" || s === "SOURCE")
      return !1;
  }
  return cu(e) && At(t) ? !1 : e in n;
}
function qg(n, e) {
  const t = (
    // @ts-expect-error _def is private
    n._def.props
  );
  if (!t)
    return !1;
  const i = rn(e);
  return Array.isArray(t) ? t.some((s) => rn(s) === i) : Object.keys(t).some((s) => rn(s) === i);
}
const Qs = (n) => {
  const e = n.props["onUpdate:modelValue"] || !1;
  return je(e) ? (t) => Ia(e, t) : e;
};
function Yg(n) {
  n.target.composing = !0;
}
function uu(n) {
  const e = n.target;
  e.composing && (e.composing = !1, e.dispatchEvent(new Event("input")));
}
const jn = /* @__PURE__ */ Symbol("_assign"), sa = /* @__PURE__ */ Symbol("_initialValue");
function ko(n, e, t) {
  return e && (n = n.trim()), t && (n = ro(n)), n;
}
const Hl = {
  created(n, { modifiers: { lazy: e, trim: t, number: i } }, s) {
    n.parentNode && (n.type === "text" ? n[sa] = n.defaultValue.replace(/[\r\n]/g, "") : n.type === "textarea" && (n[sa] = n.defaultValue.replace(/\r\n?/g, `
`))), n[jn] = Qs(s);
    const r = i || s.props && s.props.type === "number";
    ki(n, e ? "change" : "input", (o) => {
      o.target.composing || n[jn](ko(n.value, t, r));
    }), (t || r) && ki(n, "change", () => {
      n.value = ko(n.value, t, r);
    }), e || (ki(n, "compositionstart", Yg), ki(n, "compositionend", uu), ki(n, "change", uu));
  },
  // set value on mounted so it's after min/max for type="range"
  mounted(n, { value: e, modifiers: { trim: t, number: i } }) {
    const s = e ?? "", r = n[sa];
    delete n[sa], r !== void 0 && (n.type === "text" || n.type === "textarea") && n.value !== r ? n[jn](ko(n.value, t, i)) : n.value = s;
  },
  beforeUpdate(n, { value: e, oldValue: t, modifiers: { lazy: i, trim: s, number: r } }, o) {
    if (n[jn] = Qs(o), n.composing) return;
    const a = (r || n.type === "number") && !/^0\d/.test(n.value) ? ro(n.value) : n.value, l = e ?? "";
    if (a === l)
      return;
    const c = n.getRootNode();
    (c instanceof Document || c instanceof ShadowRoot) && c.activeElement === n && n.type !== "range" && (i && e === t || s && n.value.trim() === l) || (n.value = l);
  }
}, Kg = {
  // #4096 array checkboxes need to be deep traversed
  deep: !0,
  created(n, e, t) {
    n[jn] = Qs(t), ki(n, "change", () => {
      const i = n._modelValue, s = jr(n), r = n.checked, o = n[jn];
      if (je(i)) {
        const a = oc(i, s), l = a !== -1;
        if (r && !l)
          o(i.concat(s));
        else if (!r && l) {
          const c = [...i];
          c.splice(a, 1), o(c);
        }
      } else if (xi(i)) {
        const a = new Set(i);
        r ? a.add(s) : a.delete(s), o(a);
      } else
        o(vd(n, r));
    });
  },
  // set initial checked on mount to wait for true-value/false-value
  mounted: fu,
  beforeUpdate(n, e, t) {
    n[jn] = Qs(t), fu(n, e, t);
  }
};
function fu(n, { value: e, oldValue: t }, i) {
  n._modelValue = e;
  let s;
  if (je(e))
    s = oc(e, i.props.value) > -1;
  else if (xi(e))
    s = e.has(i.props.value);
  else {
    if (e === t) return;
    s = yi(e, vd(n, !0));
  }
  n.checked !== s && (n.checked = s);
}
const Zg = {
  // <select multiple> value need to be deep traversed
  deep: !0,
  created(n, { value: e, modifiers: { number: t } }, i) {
    n._modelValue = e, ki(n, "change", () => {
      const s = Array.prototype.filter.call(n.options, (l) => l.selected).map(
        (l) => t ? ro(jr(l)) : jr(l)
      ), r = n.multiple, o = r ? xi(n._modelValue) ? new Set(s) : s : s[0], a = n._pendingValue = [
        r,
        r ? je(o) ? s.slice() : s : o
      ];
      try {
        n[jn](o);
      } finally {
        mc(() => {
          n._pendingValue === a && (n._pendingValue = void 0);
        });
      }
    }), n[jn] = Qs(i);
  },
  // set value in mounted & updated because <select> relies on its children
  // <option>s.
  mounted(n, { value: e }) {
    hu(n, e);
  },
  beforeUpdate(n, { value: e }, t) {
    n._modelValue = e, n[jn] = Qs(t);
  },
  updated(n, { value: e }) {
    const t = n._pendingValue;
    n._pendingValue = void 0, (!t || t[0] !== n.multiple || !Jg(e, t[1], t[0])) && hu(n, e);
  }
};
function Jg(n, e, t) {
  if (!t || je(n)) return yi(n, e);
  if (xi(n)) {
    if (n.size !== e.length) return !1;
    for (const i of e)
      if (!n.has(i)) return !1;
    return !0;
  }
  return !1;
}
function hu(n, e) {
  const t = n.multiple, i = je(e);
  if (!(t && !i && !xi(e))) {
    for (let s = 0, r = n.options.length; s < r; s++) {
      const o = n.options[s], a = jr(o);
      if (t)
        if (i) {
          const l = typeof a;
          l === "string" || l === "number" ? o.selected = e.some((c) => String(c) === String(a)) : o.selected = oc(e, a) > -1;
        } else
          o.selected = e.has(a);
      else if (yi(jr(o), e)) {
        n.selectedIndex !== s && (n.selectedIndex = s);
        return;
      }
    }
    !t && n.selectedIndex !== -1 && (n.selectedIndex = -1);
  }
}
function jr(n) {
  return "_value" in n ? n._value : n.value;
}
function vd(n, e) {
  const t = e ? "_trueValue" : "_falseValue";
  return t in n ? n[t] : e;
}
const Qg = ["ctrl", "shift", "alt", "meta"], e_ = {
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
  exact: (n, e) => Qg.some((t) => n[`${t}Key`] && !e.includes(t))
}, Xs = (n, e) => {
  if (!n) return n;
  const t = n._withMods || (n._withMods = {}), i = e.join(".");
  return t[i] || (t[i] = ((s, ...r) => {
    for (let o = 0; o < e.length; o++) {
      const a = e_[e[o]];
      if (a && a(s, e)) return;
    }
    return n(s, ...r);
  }));
}, t_ = {
  esc: "escape",
  space: " ",
  up: "arrow-up",
  left: "arrow-left",
  right: "arrow-right",
  down: "arrow-down",
  delete: "backspace"
}, xd = (n, e) => {
  const t = n._withKeys || (n._withKeys = {}), i = e.join(".");
  return t[i] || (t[i] = ((s) => {
    if (!("key" in s))
      return;
    const r = $i(s.key);
    if (e.some(
      (o) => o === r || t_[o] === r
    ))
      return n(s);
  }));
}, n_ = /* @__PURE__ */ Gt({ patchProp: Xg }, Pg);
let du;
function i_() {
  return du || (du = lg(n_));
}
const s_ = ((...n) => {
  const e = i_().createApp(...n), { mount: t } = e;
  return e.mount = (i) => {
    const s = a_(i);
    if (!s) return;
    const r = e._component;
    !Je(r) && !r.render && !r.template && (r.template = s.innerHTML), s.nodeType === 1 && (s.textContent = "");
    const o = t(s, !1, r_(s));
    return s instanceof Element && (s.removeAttribute("v-cloak"), s.setAttribute("data-v-app", "")), o;
  }, e;
});
function r_(n) {
  if (n instanceof SVGElement)
    return "svg";
  if (typeof MathMLElement == "function" && n instanceof MathMLElement)
    return "mathml";
}
function a_(n) {
  return At(n) ? document.querySelector(n) : n;
}
/*!
 * vue-router v4.6.4
 * (c) 2025 Eduardo San Martin Morote
 * @license MIT
 */
const Ws = typeof document < "u";
function yd(n) {
  return typeof n == "object" || "displayName" in n || "props" in n || "__vccOpts" in n;
}
function o_(n) {
  return n.__esModule || n[Symbol.toStringTag] === "Module" || n.default && yd(n.default);
}
const yt = Object.assign;
function Bo(n, e) {
  const t = {};
  for (const i in e) {
    const s = e[i];
    t[i] = kn(s) ? s.map(n) : n(s);
  }
  return t;
}
const Nr = () => {
}, kn = Array.isArray;
function pu(n, e) {
  const t = {};
  for (const i in n) t[i] = i in e ? e[i] : n[i];
  return t;
}
const Md = /#/g, l_ = /&/g, c_ = /\//g, u_ = /=/g, f_ = /\?/g, bd = /\+/g, h_ = /%5B/g, d_ = /%5D/g, Sd = /%5E/g, p_ = /%60/g, Ed = /%7B/g, m_ = /%7C/g, Td = /%7D/g, g_ = /%20/g;
function bc(n) {
  return n == null ? "" : encodeURI("" + n).replace(m_, "|").replace(h_, "[").replace(d_, "]");
}
function __(n) {
  return bc(n).replace(Ed, "{").replace(Td, "}").replace(Sd, "^");
}
function Gl(n) {
  return bc(n).replace(bd, "%2B").replace(g_, "+").replace(Md, "%23").replace(l_, "%26").replace(p_, "`").replace(Ed, "{").replace(Td, "}").replace(Sd, "^");
}
function v_(n) {
  return Gl(n).replace(u_, "%3D");
}
function x_(n) {
  return bc(n).replace(Md, "%23").replace(f_, "%3F");
}
function y_(n) {
  return x_(n).replace(c_, "%2F");
}
function Xr(n) {
  if (n == null) return null;
  try {
    return decodeURIComponent("" + n);
  } catch {
  }
  return "" + n;
}
const M_ = /\/$/, b_ = (n) => n.replace(M_, "");
function zo(n, e, t = "/") {
  let i, s = {}, r = "", o = "";
  const a = e.indexOf("#");
  let l = e.indexOf("?");
  return l = a >= 0 && l > a ? -1 : l, l >= 0 && (i = e.slice(0, l), r = e.slice(l, a > 0 ? a : e.length), s = n(r.slice(1))), a >= 0 && (i = i || e.slice(0, a), o = e.slice(a, e.length)), i = A_(i ?? e, t), {
    fullPath: i + r + o,
    path: i,
    query: s,
    hash: Xr(o)
  };
}
function S_(n, e) {
  const t = e.query ? n(e.query) : "";
  return e.path + (t && "?") + t + (e.hash || "");
}
function E_(n, e, t) {
  const i = e.matched.length - 1, s = t.matched.length - 1;
  return i > -1 && i === s && er(e.matched[i], t.matched[s]) && Ad(e.params, t.params) && n(e.query) === n(t.query) && e.hash === t.hash;
}
function er(n, e) {
  return (n.aliasOf || n) === (e.aliasOf || e);
}
function Ad(n, e) {
  if (Object.keys(n).length !== Object.keys(e).length) return !1;
  for (var t in n) if (!T_(n[t], e[t])) return !1;
  return !0;
}
function T_(n, e) {
  return kn(n) ? mu(n, e) : kn(e) ? mu(e, n) : (n == null ? void 0 : n.valueOf()) === (e == null ? void 0 : e.valueOf());
}
function mu(n, e) {
  return kn(e) ? n.length === e.length && n.every((t, i) => t === e[i]) : n.length === 1 && n[0] === e;
}
function A_(n, e) {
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
const Ci = {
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
let Vl = /* @__PURE__ */ (function(n) {
  return n.pop = "pop", n.push = "push", n;
})({}), gu = /* @__PURE__ */ (function(n) {
  return n.back = "back", n.forward = "forward", n.unknown = "", n;
})({});
const Ho = "";
function w_(n) {
  if (!n) if (Ws) {
    const e = document.querySelector("base");
    n = e && e.getAttribute("href") || "/", n = n.replace(/^\w+:\/\/[^\/]+/, "");
  } else n = "/";
  return n[0] !== "/" && n[0] !== "#" && (n = "/" + n), b_(n);
}
const R_ = /^[^#]+#/;
function C_(n, e) {
  return n.replace(R_, "#") + e;
}
function P_(n, e) {
  const t = document.documentElement.getBoundingClientRect(), i = n.getBoundingClientRect();
  return {
    behavior: e.behavior,
    left: i.left - t.left - (e.left || 0),
    top: i.top - t.top - (e.top || 0)
  };
}
const L_ = () => ({
  left: window.scrollX,
  top: window.scrollY
});
function D_(n) {
  let e;
  if ("el" in n) {
    const t = n.el, i = typeof t == "string" && t.startsWith("#"), s = typeof t == "string" ? i ? document.getElementById(t.slice(1)) : document.querySelector(t) : t;
    if (!s)
      return;
    e = P_(s, n);
  } else e = n;
  "scrollBehavior" in document.documentElement.style ? window.scrollTo(e) : window.scrollTo(e.left != null ? e.left : window.scrollX, e.top != null ? e.top : window.scrollY);
}
function _u(n, e) {
  return (history.state ? history.state.position - e : -1) + n;
}
const Wl = /* @__PURE__ */ new Map();
function I_(n, e) {
  Wl.set(n, e);
}
function U_(n) {
  const e = Wl.get(n);
  return Wl.delete(n), e;
}
function O_(n) {
  return typeof n == "string" || n && typeof n == "object";
}
function wd(n) {
  return typeof n == "string" || typeof n == "symbol";
}
let Tt = /* @__PURE__ */ (function(n) {
  return n[n.MATCHER_NOT_FOUND = 1] = "MATCHER_NOT_FOUND", n[n.NAVIGATION_GUARD_REDIRECT = 2] = "NAVIGATION_GUARD_REDIRECT", n[n.NAVIGATION_ABORTED = 4] = "NAVIGATION_ABORTED", n[n.NAVIGATION_CANCELLED = 8] = "NAVIGATION_CANCELLED", n[n.NAVIGATION_DUPLICATED = 16] = "NAVIGATION_DUPLICATED", n;
})({});
const Rd = Symbol("");
Tt.MATCHER_NOT_FOUND + "", Tt.NAVIGATION_GUARD_REDIRECT + "", Tt.NAVIGATION_ABORTED + "", Tt.NAVIGATION_CANCELLED + "", Tt.NAVIGATION_DUPLICATED + "";
function tr(n, e) {
  return yt(/* @__PURE__ */ new Error(), {
    type: n,
    [Rd]: !0
  }, e);
}
function ti(n, e) {
  return n instanceof Error && Rd in n && (e == null || !!(n.type & e));
}
const N_ = [
  "params",
  "query",
  "hash"
];
function F_(n) {
  if (typeof n == "string") return n;
  if (n.path != null) return n.path;
  const e = {};
  for (const t of N_) t in n && (e[t] = n[t]);
  return JSON.stringify(e, null, 2);
}
function k_(n) {
  const e = {};
  if (n === "" || n === "?") return e;
  const t = (n[0] === "?" ? n.slice(1) : n).split("&");
  for (let i = 0; i < t.length; ++i) {
    const s = t[i].replace(bd, " "), r = s.indexOf("="), o = Xr(r < 0 ? s : s.slice(0, r)), a = r < 0 ? null : Xr(s.slice(r + 1));
    if (o in e) {
      let l = e[o];
      kn(l) || (l = e[o] = [l]), l.push(a);
    } else e[o] = a;
  }
  return e;
}
function vu(n) {
  let e = "";
  for (let t in n) {
    const i = n[t];
    if (t = v_(t), i == null) {
      i !== void 0 && (e += (e.length ? "&" : "") + t);
      continue;
    }
    (kn(i) ? i.map((s) => s && Gl(s)) : [i && Gl(i)]).forEach((s) => {
      s !== void 0 && (e += (e.length ? "&" : "") + t, s != null && (e += "=" + s));
    });
  }
  return e;
}
function B_(n) {
  const e = {};
  for (const t in n) {
    const i = n[t];
    i !== void 0 && (e[t] = kn(i) ? i.map((s) => s == null ? null : "" + s) : i == null ? i : "" + i);
  }
  return e;
}
const z_ = Symbol(""), xu = Symbol(""), mo = Symbol(""), Sc = Symbol(""), jl = Symbol("");
function _r() {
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
function Ni(n, e, t, i, s, r = (o) => o()) {
  const o = i && (i.enterCallbacks[s] = i.enterCallbacks[s] || []);
  return () => new Promise((a, l) => {
    const c = (h) => {
      h === !1 ? l(tr(Tt.NAVIGATION_ABORTED, {
        from: t,
        to: e
      })) : h instanceof Error ? l(h) : O_(h) ? l(tr(Tt.NAVIGATION_GUARD_REDIRECT, {
        from: e,
        to: h
      })) : (o && i.enterCallbacks[s] === o && typeof h == "function" && o.push(h), a());
    }, u = r(() => n.call(i && i.instances[s], e, t, c));
    let f = Promise.resolve(u);
    n.length < 3 && (f = f.then(c)), f.catch((h) => l(h));
  });
}
function Go(n, e, t, i, s = (r) => r()) {
  const r = [];
  for (const o of n)
    for (const a in o.components) {
      let l = o.components[a];
      if (!(e !== "beforeRouteEnter" && !o.instances[a]))
        if (yd(l)) {
          const c = (l.__vccOpts || l)[e];
          c && r.push(Ni(c, t, i, o, a, s));
        } else {
          let c = l();
          r.push(() => c.then((u) => {
            if (!u) throw new Error(`Couldn't resolve component "${a}" at "${o.path}"`);
            const f = o_(u) ? u.default : u;
            o.mods[a] = u, o.components[a] = f;
            const h = (f.__vccOpts || f)[e];
            return h && Ni(h, t, i, o, a, s)();
          }));
        }
    }
  return r;
}
function H_(n, e) {
  const t = [], i = [], s = [], r = Math.max(e.matched.length, n.matched.length);
  for (let o = 0; o < r; o++) {
    const a = e.matched[o];
    a && (n.matched.find((c) => er(c, a)) ? i.push(a) : t.push(a));
    const l = n.matched[o];
    l && (e.matched.find((c) => er(c, l)) || s.push(l));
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
function G_(n = "") {
  let e = [], t = [[Ho, {}]], i = 0;
  n = w_(n);
  function s(a, l = {}) {
    i++, i !== t.length && t.splice(i), t.push([a, l]);
  }
  function r(a, l, { direction: c, delta: u }) {
    const f = {
      direction: c,
      delta: u,
      type: Vl.pop
    };
    for (const h of e) h(a, l, f);
  }
  const o = {
    location: Ho,
    state: {},
    base: n,
    createHref: C_.bind(null, n),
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
      e = [], t = [[Ho, {}]], i = 0;
    },
    go(a, l = !0) {
      const c = this.location, u = a < 0 ? gu.back : gu.forward;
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
let ls = /* @__PURE__ */ (function(n) {
  return n[n.Static = 0] = "Static", n[n.Param = 1] = "Param", n[n.Group = 2] = "Group", n;
})({});
var Ot = /* @__PURE__ */ (function(n) {
  return n[n.Static = 0] = "Static", n[n.Param = 1] = "Param", n[n.ParamRegExp = 2] = "ParamRegExp", n[n.ParamRegExpEnd = 3] = "ParamRegExpEnd", n[n.EscapeNext = 4] = "EscapeNext", n;
})(Ot || {});
const V_ = {
  type: ls.Static,
  value: ""
}, W_ = /[a-zA-Z0-9_]/;
function j_(n) {
  if (!n) return [[]];
  if (n === "/") return [[V_]];
  if (!n.startsWith("/")) throw new Error(`Invalid path "${n}"`);
  function e(m) {
    throw new Error(`ERR (${t})/"${c}": ${m}`);
  }
  let t = Ot.Static, i = t;
  const s = [];
  let r;
  function o() {
    r && s.push(r), r = [];
  }
  let a = 0, l, c = "", u = "";
  function f() {
    c && (t === Ot.Static ? r.push({
      type: ls.Static,
      value: c
    }) : t === Ot.Param || t === Ot.ParamRegExp || t === Ot.ParamRegExpEnd ? (r.length > 1 && (l === "*" || l === "+") && e(`A repeatable param (${c}) must be alone in its segment. eg: '/:ids+.`), r.push({
      type: ls.Param,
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
    if (l = n[a++], l === "\\" && t !== Ot.ParamRegExp) {
      i = t, t = Ot.EscapeNext;
      continue;
    }
    switch (t) {
      case Ot.Static:
        l === "/" ? (c && f(), o()) : l === ":" ? (f(), t = Ot.Param) : h();
        break;
      case Ot.EscapeNext:
        h(), t = i;
        break;
      case Ot.Param:
        l === "(" ? t = Ot.ParamRegExp : W_.test(l) ? h() : (f(), t = Ot.Static, l !== "*" && l !== "?" && l !== "+" && a--);
        break;
      case Ot.ParamRegExp:
        l === ")" ? u[u.length - 1] == "\\" ? u = u.slice(0, -1) + l : t = Ot.ParamRegExpEnd : u += l;
        break;
      case Ot.ParamRegExpEnd:
        f(), t = Ot.Static, l !== "*" && l !== "?" && l !== "+" && a--, u = "";
        break;
      default:
        e("Unknown state");
        break;
    }
  }
  return t === Ot.ParamRegExp && e(`Unfinished custom RegExp for param "${c}"`), f(), o(), s;
}
const yu = "[^/]+?", X_ = {
  sensitive: !1,
  strict: !1,
  start: !0,
  end: !0
};
var tn = /* @__PURE__ */ (function(n) {
  return n[n._multiplier = 10] = "_multiplier", n[n.Root = 90] = "Root", n[n.Segment = 40] = "Segment", n[n.SubSegment = 30] = "SubSegment", n[n.Static = 40] = "Static", n[n.Dynamic = 20] = "Dynamic", n[n.BonusCustomRegExp = 10] = "BonusCustomRegExp", n[n.BonusWildcard = -50] = "BonusWildcard", n[n.BonusRepeatable = -20] = "BonusRepeatable", n[n.BonusOptional = -8] = "BonusOptional", n[n.BonusStrict = 0.7000000000000001] = "BonusStrict", n[n.BonusCaseSensitive = 0.25] = "BonusCaseSensitive", n;
})(tn || {});
const $_ = /[.+*?^${}()[\]/\\]/g;
function q_(n, e) {
  const t = yt({}, X_, e), i = [];
  let s = t.start ? "^" : "";
  const r = [];
  for (const c of n) {
    const u = c.length ? [] : [tn.Root];
    t.strict && !c.length && (s += "/");
    for (let f = 0; f < c.length; f++) {
      const h = c[f];
      let m = tn.Segment + (t.sensitive ? tn.BonusCaseSensitive : 0);
      if (h.type === ls.Static)
        f || (s += "/"), s += h.value.replace($_, "\\$&"), m += tn.Static;
      else if (h.type === ls.Param) {
        const { value: v, repeatable: _, optional: d, regexp: p } = h;
        r.push({
          name: v,
          repeatable: _,
          optional: d
        });
        const y = p || yu;
        if (y !== yu) {
          m += tn.BonusCustomRegExp;
          try {
            `${y}`;
          } catch (T) {
            throw new Error(`Invalid custom RegExp for param "${v}" (${y}): ` + T.message);
          }
        }
        let g = _ ? `((?:${y})(?:/(?:${y}))*)` : `(${y})`;
        f || (g = d && c.length < 2 ? `(?:/${g})` : "/" + g), d && (g += "?"), s += g, m += tn.Dynamic, d && (m += tn.BonusOptional), _ && (m += tn.BonusRepeatable), y === ".*" && (m += tn.BonusWildcard);
      }
      u.push(m);
    }
    i.push(u);
  }
  if (t.strict && t.end) {
    const c = i.length - 1;
    i[c][i[c].length - 1] += tn.BonusStrict;
  }
  t.strict || (s += "/?"), t.end ? s += "$" : t.strict && !s.endsWith("/") && (s += "(?:/|$)");
  const o = new RegExp(s, t.sensitive ? "" : "i");
  function a(c) {
    const u = c.match(o), f = {};
    if (!u) return null;
    for (let h = 1; h < u.length; h++) {
      const m = u[h] || "", v = r[h - 1];
      f[v.name] = m && v.repeatable ? m.split("/") : m;
    }
    return f;
  }
  function l(c) {
    let u = "", f = !1;
    for (const h of n) {
      (!f || !u.endsWith("/")) && (u += "/"), f = !1;
      for (const m of h) if (m.type === ls.Static) u += m.value;
      else if (m.type === ls.Param) {
        const { value: v, repeatable: _, optional: d } = m, p = v in c ? c[v] : "";
        if (kn(p) && !_) throw new Error(`Provided param "${v}" is an array but it is not repeatable (* or + modifiers)`);
        const y = kn(p) ? p.join("/") : p;
        if (!y) if (d)
          h.length < 2 && (u.endsWith("/") ? u = u.slice(0, -1) : f = !0);
        else throw new Error(`Missing required param "${v}"`);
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
function Y_(n, e) {
  let t = 0;
  for (; t < n.length && t < e.length; ) {
    const i = e[t] - n[t];
    if (i) return i;
    t++;
  }
  return n.length < e.length ? n.length === 1 && n[0] === tn.Static + tn.Segment ? -1 : 1 : n.length > e.length ? e.length === 1 && e[0] === tn.Static + tn.Segment ? 1 : -1 : 0;
}
function Cd(n, e) {
  let t = 0;
  const i = n.score, s = e.score;
  for (; t < i.length && t < s.length; ) {
    const r = Y_(i[t], s[t]);
    if (r) return r;
    t++;
  }
  if (Math.abs(s.length - i.length) === 1) {
    if (Mu(i)) return 1;
    if (Mu(s)) return -1;
  }
  return s.length - i.length;
}
function Mu(n) {
  const e = n[n.length - 1];
  return n.length > 0 && e[e.length - 1] < 0;
}
const K_ = {
  strict: !1,
  end: !0,
  sensitive: !1
};
function Z_(n, e, t) {
  const i = q_(j_(n.path), t), s = yt(i, {
    record: n,
    parent: e,
    children: [],
    alias: []
  });
  return e && !s.record.aliasOf == !e.record.aliasOf && e.children.push(s), s;
}
function J_(n, e) {
  const t = [], i = /* @__PURE__ */ new Map();
  e = pu(K_, e);
  function s(f) {
    return i.get(f);
  }
  function r(f, h, m) {
    const v = !m, _ = Su(f);
    _.aliasOf = m && m.record;
    const d = pu(e, f), p = [_];
    if ("alias" in f) {
      const T = typeof f.alias == "string" ? [f.alias] : f.alias;
      for (const R of T) p.push(Su(yt({}, _, {
        components: m ? m.record.components : _.components,
        path: R,
        aliasOf: m ? m.record : _
      })));
    }
    let y, g;
    for (const T of p) {
      const { path: R } = T;
      if (h && R[0] !== "/") {
        const P = h.record.path, A = P[P.length - 1] === "/" ? "" : "/";
        T.path = h.record.path + (R && A + R);
      }
      if (y = Z_(T, h, d), m ? m.alias.push(y) : (g = g || y, g !== y && g.alias.push(y), v && f.name && !Eu(y) && o(f.name)), Pd(y) && l(y), _.children) {
        const P = _.children;
        for (let A = 0; A < P.length; A++) r(P[A], y, m && m.children[A]);
      }
      m = m || y;
    }
    return g ? () => {
      o(g);
    } : Nr;
  }
  function o(f) {
    if (wd(f)) {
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
    const h = tv(f, t);
    t.splice(h, 0, f), f.record.name && !Eu(f) && i.set(f.record.name, f);
  }
  function c(f, h) {
    let m, v = {}, _, d;
    if ("name" in f && f.name) {
      if (m = i.get(f.name), !m) throw tr(Tt.MATCHER_NOT_FOUND, { location: f });
      d = m.record.name, v = yt(bu(h.params, m.keys.filter((g) => !g.optional).concat(m.parent ? m.parent.keys.filter((g) => g.optional) : []).map((g) => g.name)), f.params && bu(f.params, m.keys.map((g) => g.name))), _ = m.stringify(v);
    } else if (f.path != null)
      _ = f.path, m = t.find((g) => g.re.test(_)), m && (v = m.parse(_), d = m.record.name);
    else {
      if (m = h.name ? i.get(h.name) : t.find((g) => g.re.test(h.path)), !m) throw tr(Tt.MATCHER_NOT_FOUND, {
        location: f,
        currentLocation: h
      });
      d = m.record.name, v = yt({}, h.params, f.params), _ = m.stringify(v);
    }
    const p = [];
    let y = m;
    for (; y; )
      p.unshift(y.record), y = y.parent;
    return {
      name: d,
      path: _,
      params: v,
      matched: p,
      meta: ev(p)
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
function bu(n, e) {
  const t = {};
  for (const i of e) i in n && (t[i] = n[i]);
  return t;
}
function Su(n) {
  const e = {
    path: n.path,
    redirect: n.redirect,
    name: n.name,
    meta: n.meta || {},
    aliasOf: n.aliasOf,
    beforeEnter: n.beforeEnter,
    props: Q_(n),
    children: n.children || [],
    instances: {},
    leaveGuards: /* @__PURE__ */ new Set(),
    updateGuards: /* @__PURE__ */ new Set(),
    enterCallbacks: {},
    components: "components" in n ? n.components || null : n.component && { default: n.component }
  };
  return Object.defineProperty(e, "mods", { value: {} }), e;
}
function Q_(n) {
  const e = {}, t = n.props || !1;
  if ("component" in n) e.default = t;
  else for (const i in n.components) e[i] = typeof t == "object" ? t[i] : t;
  return e;
}
function Eu(n) {
  for (; n; ) {
    if (n.record.aliasOf) return !0;
    n = n.parent;
  }
  return !1;
}
function ev(n) {
  return n.reduce((e, t) => yt(e, t.meta), {});
}
function tv(n, e) {
  let t = 0, i = e.length;
  for (; t !== i; ) {
    const r = t + i >> 1;
    Cd(n, e[r]) < 0 ? i = r : t = r + 1;
  }
  const s = nv(n);
  return s && (i = e.lastIndexOf(s, i - 1)), i;
}
function nv(n) {
  let e = n;
  for (; e = e.parent; ) if (Pd(e) && Cd(n, e) === 0) return e;
}
function Pd({ record: n }) {
  return !!(n.name || n.components && Object.keys(n.components).length || n.redirect);
}
function Tu(n) {
  const e = On(mo), t = On(Sc), i = Ge(() => {
    const l = gi(n.to);
    return e.resolve(l);
  }), s = Ge(() => {
    const { matched: l } = i.value, { length: c } = l, u = l[c - 1], f = t.matched;
    if (!u || !f.length) return -1;
    const h = f.findIndex(er.bind(null, u));
    if (h > -1) return h;
    const m = Au(l[c - 2]);
    return c > 1 && Au(u) === m && f[f.length - 1].path !== m ? f.findIndex(er.bind(null, l[c - 2])) : h;
  }), r = Ge(() => s.value > -1 && ov(t.params, i.value.params)), o = Ge(() => s.value > -1 && s.value === t.matched.length - 1 && Ad(t.params, i.value.params));
  function a(l = {}) {
    if (av(l)) {
      const c = e[gi(n.replace) ? "replace" : "push"](gi(n.to)).catch(Nr);
      return n.viewTransition && typeof document < "u" && "startViewTransition" in document && document.startViewTransition(() => c), c;
    }
    return Promise.resolve();
  }
  return {
    route: i,
    href: Ge(() => i.value.href),
    isActive: r,
    isExactActive: o,
    navigate: a
  };
}
function iv(n) {
  return n.length === 1 ? n[0] : n;
}
const sv = /* @__PURE__ */ Zn({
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
  useLink: Tu,
  setup(n, { slots: e }) {
    const t = /* @__PURE__ */ lr(Tu(n)), { options: i } = On(mo), s = Ge(() => ({
      [wu(n.activeClass, i.linkActiveClass, "router-link-active")]: t.isActive,
      [wu(n.exactActiveClass, i.linkExactActiveClass, "router-link-exact-active")]: t.isExactActive
    }));
    return () => {
      const r = e.default && iv(e.default(t));
      return n.custom ? r : pd("a", {
        "aria-current": t.isExactActive ? n.ariaCurrentValue : null,
        href: t.href,
        onClick: t.navigate,
        class: s.value
      }, r);
    };
  }
}), rv = sv;
function av(n) {
  if (!(n.metaKey || n.altKey || n.ctrlKey || n.shiftKey) && !n.defaultPrevented && !(n.button !== void 0 && n.button !== 0)) {
    if (n.currentTarget && n.currentTarget.getAttribute) {
      const e = n.currentTarget.getAttribute("target");
      if (/\b_blank\b/i.test(e)) return;
    }
    return n.preventDefault && n.preventDefault(), !0;
  }
}
function ov(n, e) {
  for (const t in e) {
    const i = e[t], s = n[t];
    if (typeof i == "string") {
      if (i !== s) return !1;
    } else if (!kn(s) || s.length !== i.length || i.some((r, o) => r.valueOf() !== s[o].valueOf())) return !1;
  }
  return !0;
}
function Au(n) {
  return n ? n.aliasOf ? n.aliasOf.path : n.path : "";
}
const wu = (n, e, t) => n ?? e ?? t, lv = /* @__PURE__ */ Zn({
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
    const i = On(jl), s = Ge(() => n.route || i.value), r = On(xu, 0), o = Ge(() => {
      let c = gi(r);
      const { matched: u } = s.value;
      let f;
      for (; (f = u[c]) && !f.components; ) c++;
      return c;
    }), a = Ge(() => s.value.matched[o.value]);
    Ua(xu, Ge(() => o.value + 1)), Ua(z_, a), Ua(jl, s);
    const l = /* @__PURE__ */ He();
    return An(() => [
      l.value,
      a.value,
      n.name
    ], ([c, u, f], [h, m, v]) => {
      u && (u.instances[f] = c, m && m !== u && c && c === h && (u.leaveGuards.size || (u.leaveGuards = m.leaveGuards), u.updateGuards.size || (u.updateGuards = m.updateGuards))), c && u && (!m || !er(u, m) || !h) && (u.enterCallbacks[f] || []).forEach((_) => _(c));
    }, { flush: "post" }), () => {
      const c = s.value, u = n.name, f = a.value, h = f && f.components[u];
      if (!h) return Ru(t.default, {
        Component: h,
        route: c
      });
      const m = f.props[u], v = m ? m === !0 ? c.params : typeof m == "function" ? m(c) : m : null, d = pd(h, yt({}, v, e, {
        onVnodeUnmounted: (p) => {
          p.component.isUnmounted && (f.instances[u] = null);
        },
        ref: l
      }));
      return Ru(t.default, {
        Component: d,
        route: c
      }) || d;
    };
  }
});
function Ru(n, e) {
  if (!n) return null;
  const t = n(e);
  return t.length === 1 ? t[0] : t;
}
const cv = lv;
function uv(n) {
  const e = J_(n.routes, n), t = n.parseQuery || k_, i = n.stringifyQuery || vu, s = n.history, r = _r(), o = _r(), a = _r(), l = /* @__PURE__ */ dm(Ci);
  let c = Ci;
  Ws && n.scrollBehavior && "scrollRestoration" in history && (history.scrollRestoration = "manual");
  const u = Bo.bind(null, (B) => "" + B), f = Bo.bind(null, y_), h = Bo.bind(null, Xr);
  function m(B, oe) {
    let ce, we;
    return wd(B) ? (ce = e.getRecordMatcher(B), we = oe) : we = B, e.addRoute(we, ce);
  }
  function v(B) {
    const oe = e.getRecordMatcher(B);
    oe && e.removeRoute(oe);
  }
  function _() {
    return e.getRoutes().map((B) => B.record);
  }
  function d(B) {
    return !!e.getRecordMatcher(B);
  }
  function p(B, oe) {
    if (oe = yt({}, oe || l.value), typeof B == "string") {
      const U = zo(t, B, oe.path), z = e.resolve({ path: U.path }, oe), $ = s.createHref(U.fullPath);
      return yt(U, z, {
        params: h(z.params),
        hash: Xr(U.hash),
        redirectedFrom: void 0,
        href: $
      });
    }
    let ce;
    if (B.path != null)
      ce = yt({}, B, { path: zo(t, B.path, oe.path).path });
    else {
      const U = yt({}, B.params);
      for (const z in U) U[z] == null && delete U[z];
      ce = yt({}, B, { params: f(U) }), oe.params = f(oe.params);
    }
    const we = e.resolve(ce, oe), Pe = B.hash || "";
    we.params = u(h(we.params));
    const x = S_(i, yt({}, B, {
      hash: __(Pe),
      path: we.path
    })), D = s.createHref(x);
    return yt({
      fullPath: x,
      hash: Pe,
      query: i === vu ? B_(B.query) : B.query || {}
    }, we, {
      redirectedFrom: void 0,
      href: D
    });
  }
  function y(B) {
    return typeof B == "string" ? zo(t, B, l.value.path) : yt({}, B);
  }
  function g(B, oe) {
    if (c !== B) return tr(Tt.NAVIGATION_CANCELLED, {
      from: oe,
      to: B
    });
  }
  function T(B) {
    return A(B);
  }
  function R(B) {
    return T(yt(y(B), { replace: !0 }));
  }
  function P(B, oe) {
    const ce = B.matched[B.matched.length - 1];
    if (ce && ce.redirect) {
      const { redirect: we } = ce;
      let Pe = typeof we == "function" ? we(B, oe) : we;
      return typeof Pe == "string" && (Pe = Pe.includes("?") || Pe.includes("#") ? Pe = y(Pe) : { path: Pe }, Pe.params = {}), yt({
        query: B.query,
        hash: B.hash,
        params: Pe.path != null ? {} : B.params
      }, Pe);
    }
  }
  function A(B, oe) {
    const ce = c = p(B), we = l.value, Pe = B.state, x = B.force, D = B.replace === !0, U = P(ce, we);
    if (U) return A(yt(y(U), {
      state: typeof U == "object" ? yt({}, Pe, U.state) : Pe,
      force: x,
      replace: D
    }), oe || ce);
    const z = ce;
    z.redirectedFrom = oe;
    let $;
    return !x && E_(i, we, ce) && ($ = tr(Tt.NAVIGATION_DUPLICATED, {
      to: z,
      from: we
    }), q(we, we, !0, !1)), ($ ? Promise.resolve($) : w(z, we)).catch((ne) => ti(ne) ? ti(ne, Tt.NAVIGATION_GUARD_REDIRECT) ? ne : be(ne) : K(ne, z, we)).then((ne) => {
      if (ne) {
        if (ti(ne, Tt.NAVIGATION_GUARD_REDIRECT))
          return A(yt({ replace: D }, y(ne.to), {
            state: typeof ne.to == "object" ? yt({}, Pe, ne.to.state) : Pe,
            force: x
          }), oe || z);
      } else ne = Y(z, we, !0, D, Pe);
      return j(z, we, ne), ne;
    });
  }
  function G(B, oe) {
    const ce = g(B, oe);
    return ce ? Promise.reject(ce) : Promise.resolve();
  }
  function S(B) {
    const oe = ye.values().next().value;
    return oe && typeof oe.runWithContext == "function" ? oe.runWithContext(B) : B();
  }
  function w(B, oe) {
    let ce;
    const [we, Pe, x] = H_(B, oe);
    ce = Go(we.reverse(), "beforeRouteLeave", B, oe);
    for (const U of we) U.leaveGuards.forEach((z) => {
      ce.push(Ni(z, B, oe));
    });
    const D = G.bind(null, B, oe);
    return ce.push(D), Ue(ce).then(() => {
      ce = [];
      for (const U of r.list()) ce.push(Ni(U, B, oe));
      return ce.push(D), Ue(ce);
    }).then(() => {
      ce = Go(Pe, "beforeRouteUpdate", B, oe);
      for (const U of Pe) U.updateGuards.forEach((z) => {
        ce.push(Ni(z, B, oe));
      });
      return ce.push(D), Ue(ce);
    }).then(() => {
      ce = [];
      for (const U of x) if (U.beforeEnter) if (kn(U.beforeEnter)) for (const z of U.beforeEnter) ce.push(Ni(z, B, oe));
      else ce.push(Ni(U.beforeEnter, B, oe));
      return ce.push(D), Ue(ce);
    }).then(() => (B.matched.forEach((U) => U.enterCallbacks = {}), ce = Go(x, "beforeRouteEnter", B, oe, S), ce.push(D), Ue(ce))).then(() => {
      ce = [];
      for (const U of o.list()) ce.push(Ni(U, B, oe));
      return ce.push(D), Ue(ce);
    }).catch((U) => ti(U, Tt.NAVIGATION_CANCELLED) ? U : Promise.reject(U));
  }
  function j(B, oe, ce) {
    a.list().forEach((we) => S(() => we(B, oe, ce)));
  }
  function Y(B, oe, ce, we, Pe) {
    const x = g(B, oe);
    if (x) return x;
    const D = oe === Ci, U = Ws ? history.state : {};
    ce && (we || D ? s.replace(B.fullPath, yt({ scroll: D && U && U.scroll }, Pe)) : s.push(B.fullPath, Pe)), l.value = B, q(B, oe, ce, D), be();
  }
  let N;
  function V() {
    N || (N = s.listen((B, oe, ce) => {
      if (!Ae.listening) return;
      const we = p(B), Pe = P(we, Ae.currentRoute.value);
      if (Pe) {
        A(yt(Pe, {
          replace: !0,
          force: !0
        }), we).catch(Nr);
        return;
      }
      c = we;
      const x = l.value;
      Ws && I_(_u(x.fullPath, ce.delta), L_()), w(we, x).catch((D) => ti(D, Tt.NAVIGATION_ABORTED | Tt.NAVIGATION_CANCELLED) ? D : ti(D, Tt.NAVIGATION_GUARD_REDIRECT) ? (A(yt(y(D.to), { force: !0 }), we).then((U) => {
        ti(U, Tt.NAVIGATION_ABORTED | Tt.NAVIGATION_DUPLICATED) && !ce.delta && ce.type === Vl.pop && s.go(-1, !1);
      }).catch(Nr), Promise.reject()) : (ce.delta && s.go(-ce.delta, !1), K(D, we, x))).then((D) => {
        D = D || Y(we, x, !1), D && (ce.delta && !ti(D, Tt.NAVIGATION_CANCELLED) ? s.go(-ce.delta, !1) : ce.type === Vl.pop && ti(D, Tt.NAVIGATION_ABORTED | Tt.NAVIGATION_DUPLICATED) && s.go(-1, !1)), j(we, x, D);
      }).catch(Nr);
    }));
  }
  let X = _r(), le = _r(), W;
  function K(B, oe, ce) {
    be(B);
    const we = le.list();
    return we.length ? we.forEach((Pe) => Pe(B, oe, ce)) : console.error(B), Promise.reject(B);
  }
  function ge() {
    return W && l.value !== Ci ? Promise.resolve() : new Promise((B, oe) => {
      X.add([B, oe]);
    });
  }
  function be(B) {
    return W || (W = !B, V(), X.list().forEach(([oe, ce]) => B ? ce(B) : oe()), X.reset()), B;
  }
  function q(B, oe, ce, we) {
    const { scrollBehavior: Pe } = n;
    if (!Ws || !Pe) return Promise.resolve();
    const x = !ce && U_(_u(B.fullPath, 0)) || (we || !ce) && history.state && history.state.scroll || null;
    return mc().then(() => Pe(B, oe, x)).then((D) => D && D_(D)).catch((D) => K(D, B, oe));
  }
  const O = (B) => s.go(B);
  let te;
  const ye = /* @__PURE__ */ new Set(), Ae = {
    currentRoute: l,
    listening: !0,
    addRoute: m,
    removeRoute: v,
    clearRoutes: e.clearRoutes,
    hasRoute: d,
    getRoutes: _,
    resolve: p,
    options: n,
    push: T,
    replace: R,
    go: O,
    back: () => O(-1),
    forward: () => O(1),
    beforeEach: r.add,
    beforeResolve: o.add,
    afterEach: a.add,
    onError: le.add,
    isReady: ge,
    install(B) {
      B.component("RouterLink", rv), B.component("RouterView", cv), B.config.globalProperties.$router = Ae, Object.defineProperty(B.config.globalProperties, "$route", {
        enumerable: !0,
        get: () => gi(l)
      }), Ws && !te && l.value === Ci && (te = !0, T(s.location).catch((we) => {
      }));
      const oe = {};
      for (const we in Ci) Object.defineProperty(oe, we, {
        get: () => l.value[we],
        enumerable: !0
      });
      B.provide(mo, Ae), B.provide(Sc, /* @__PURE__ */ Dh(oe)), B.provide(jl, l);
      const ce = B.unmount;
      ye.add(B), B.unmount = function() {
        ye.delete(B), ye.size < 1 && (c = Ci, N && N(), N = null, l.value = Ci, te = !1, W = !1), ce();
      };
    }
  };
  function Ue(B) {
    return B.reduce((oe, ce) => oe.then(() => S(ce)), Promise.resolve());
  }
  return Ae;
}
function fv() {
  return On(mo);
}
function hv(n) {
  return On(Sc);
}
const wi = (n, e) => {
  const t = n.__vccOpts || n;
  for (const [i, s] of e)
    t[i] = s;
  return t;
}, dv = {}, pv = { class: "bj-portal-shell" }, mv = { class: "bj-portal-main" };
function gv(n, e) {
  const t = Zr("router-view");
  return ee(), se("div", pv, [
    b("main", mv, [
      pt(t)
    ])
  ]);
}
const _v = /* @__PURE__ */ wi(dv, [["render", gv], ["__scopeId", "data-v-4f2d9857"]]), Ld = "/api/bj";
function vv() {
  const n = { "Content-Type": "application/json" };
  try {
    const e = localStorage.getItem("qqbot-http-token");
    e && (n["X-Local-Token"] = e);
  } catch {
  }
  return n;
}
async function ke(n, e = {}) {
  const t = await fetch(Ld + n, {
    credentials: "include",
    headers: { ...vv(), ...e.headers },
    ...e
  }), i = await t.json().catch(() => null);
  if (!t.ok || i == null || typeof i != "object")
    throw new Error((i == null ? void 0 : i.error) || "请求失败");
  return i;
}
const fn = {
  getPosts: (n = {}) => {
    const e = new URLSearchParams();
    return Object.entries(n).forEach(([t, i]) => {
      i !== void 0 && i !== "" && e.set(t, String(i));
    }), ke("/posts?" + e.toString());
  },
  getPost: (n) => ke("/posts/" + encodeURIComponent(n)),
  getTags: () => ke("/posts/tags"),
  getBuilds: (n = {}) => {
    const e = new URLSearchParams();
    return Object.entries(n).forEach(([t, i]) => {
      i !== void 0 && i !== "" && e.set(t, String(i));
    }), ke("/builds?" + e.toString());
  },
  getBuildCategories: () => ke("/builds/categories"),
  likeBuild: (n) => ke(`/builds/${n}/like`, { method: "POST" }),
  unlikeBuild: (n) => ke(`/builds/${n}/like`, { method: "DELETE" }),
  myBuildLikes: () => ke("/builds/me/likes"),
  // 玩家自助上传 / 管理自己的建筑（UUID 身份）
  getMyBuilds: (n) => ke(`/builds/mine?me=${encodeURIComponent(n)}`),
  createMyBuild: (n, e) => ke("/builds", { method: "POST", body: JSON.stringify({ me: n, ...e }) }),
  updateMyBuild: (n, e, t) => ke(`/builds/${n}`, { method: "PUT", body: JSON.stringify({ me: e, ...t }) }),
  deleteMyBuild: (n, e) => ke(`/builds/${n}?me=${encodeURIComponent(e)}`, { method: "DELETE" }),
  // 玩家随笔（UUID 身份，与建筑展馆同一套自助模式）
  getEssays: (n = {}) => {
    const e = new URLSearchParams();
    return Object.entries(n).forEach(([t, i]) => {
      i != null && e.set(t, String(i));
    }), ke("/essays?" + e.toString());
  },
  getMyEssays: (n) => ke(`/essays/mine?me=${encodeURIComponent(n)}`),
  createMyEssay: (n, e) => ke("/essays", { method: "POST", body: JSON.stringify({ me: n, ...e }) }),
  updateMyEssay: (n, e, t) => ke(`/essays/${n}`, { method: "PUT", body: JSON.stringify({ me: e, ...t }) }),
  deleteMyEssay: (n, e) => ke(`/essays/${n}?me=${encodeURIComponent(e)}`, { method: "DELETE" }),
  // 随笔后台管理（仅管理员）
  adminEssays: (n = {}) => {
    const e = new URLSearchParams();
    return Object.entries(n).forEach(([t, i]) => {
      i != null && i !== "" && e.set(t, String(i));
    }), ke("/admin/essays?" + e.toString());
  },
  getAdminEssay: (n) => ke("/admin/essays/" + n),
  getAdminEssayStats: () => ke("/admin/essays/stats"),
  createAdminEssay: (n) => ke("/admin/essays", { method: "POST", body: JSON.stringify(n) }),
  updateAdminEssay: (n, e) => ke(`/admin/essays/${n}`, { method: "PUT", body: JSON.stringify(e) }),
  deleteAdminEssay: (n) => ke(`/admin/essays/${n}`, { method: "DELETE" }),
  // 服务器更新日志
  getChangelogs: (n = {}) => {
    const e = new URLSearchParams();
    return Object.entries(n).forEach(([t, i]) => {
      i != null && e.set(t, String(i));
    }), ke("/changelogs?" + e.toString());
  },
  adminChangelogs: () => ke("/admin/changelogs"),
  createChangelog: (n) => ke("/admin/changelogs", { method: "POST", body: JSON.stringify(n) }),
  updateChangelog: (n, e) => ke(`/admin/changelogs/${n}`, { method: "PUT", body: JSON.stringify(e) }),
  deleteChangelog: (n) => ke(`/admin/changelogs/${n}`, { method: "DELETE" }),
  getVisitorMe: () => ke("/visitor/me"),
  getVisitorStats: () => ke("/visitor/stats"),
  // 上报页面路径（SPA 路由切换用）：后端据此记一条访问记录
  trackVisit: (n) => ke("/visitor/track?p=" + encodeURIComponent(n)),
  // 玩家档案（数据源：Plan 插件的 MySQL 库，只读）
  getPlayer: (n, e) => ke(`/players?uuid=${encodeURIComponent(n)}&me=${encodeURIComponent(e)}`),
  // 玩家南瓜币余额历史（曲线用）：余额变动时的采样点，按时间正序
  getBalanceHistory: (n, e) => ke(`/players/balance-history?uuid=${encodeURIComponent(n)}&me=${encodeURIComponent(e)}`),
  // 玩家南瓜币变化明细（按类型区分）：带类型的余额变动记录，最新在前
  getBalanceLedger: (n, e, t = 200) => ke(`/players/balance-ledger?uuid=${encodeURIComponent(n)}&me=${encodeURIComponent(e)}&limit=${t}`),
  // 全服南瓜币总量走势（首页卡片用）：每位玩家最新余额累计求和，公开只读
  getServerBalanceHistory: () => ke("/players/server-balance-history"),
  // 玩家皮肤：汇总列表公开只读，但不含 UUID —— UUID 就是本站身份凭证，公开泄露等于账号失窃
  getSkins: () => ke("/skins"),
  // 历史皮肤：按列表下发的 key（uuid 哈希）查，公开但不含 UUID
  getSkinHistory: (n) => ke(`/skins/history?key=${encodeURIComponent(n)}`),
  // 自己的历史皮肤：带 UUID 鉴权
  getSkinHistoryByUuid: (n, e) => ke(`/skins/${encodeURIComponent(n)}/history?me=${encodeURIComponent(e)}`),
  // 单个玩家的皮肤：必须带上自己的 UUID 做身份校验，否则拿任意 UUID 就能反复打 Mojang 上游
  getSkin: (n, e) => ke(`/skins/${encodeURIComponent(n)}?me=${encodeURIComponent(e)}`),
  // 自助上传皮肤：把自己上传好的图记到账号上，覆盖自动抓取的结果
  saveMySkin: (n, e, t = "classic") => ke("/skins/mine", { method: "POST", body: JSON.stringify({ me: n, skinUrl: e, model: t }) }),
  clearMySkin: (n) => ke(`/skins/mine?me=${encodeURIComponent(n)}`, { method: "DELETE" }),
  // 全部玩家概览（仅管理员）
  getPlayerList: (n) => ke(`/players/list?me=${encodeURIComponent(n)}`),
  // 首页 3D 玩家星球（公开只读）：只含名字与活跃度
  getPlayerNames: (n = 80) => ke(`/players/names?limit=${n}`),
  // 首页排行榜（公开只读）：南瓜币 / 在线时长，只返回名字与数值
  getPlayerRanking: (n = 8) => ke(`/players/ranking?limit=${n}`),
  // 玩家加入时间：历史数据取 playerdata 的 firstPlayed 快照，之后的新玩家由 Plan 自动补齐
  getJoinStats: () => ke("/join/stats"),
  getJoinOverview: () => ke("/join/overview"),
  getMe: () => ke("/admin/me"),
  // 上传图片（multipart）：me 填玩家 UUID（已登录时可省略），返回 { url }
  uploadImage: async (n, e) => {
    const t = new FormData();
    e && t.append("me", e), t.append("file", n);
    const i = await fetch(Ld + "/upload", { method: "POST", credentials: "include", body: t }), s = await i.json().catch(() => null);
    if (!i.ok || s == null || typeof s != "object")
      throw new Error((s == null ? void 0 : s.error) || "上传失败");
    return s;
  },
  // UUID 即管理员：白名单内的 UUID 直接换发后台会话
  uuidLogin: (n) => ke("/admin/login", { method: "POST", body: JSON.stringify({ uuid: n }) }),
  // 只读判定某个 UUID 是否为管理员（导航栏据此决定是否显示「后台」入口）
  checkAdminUuid: (n) => ke(`/admin/check-uuid?uuid=${encodeURIComponent(n)}`),
  login: (n, e) => ke("/admin/login", { method: "POST", body: JSON.stringify({ username: n, password: e }) }),
  logout: () => ke("/admin/logout", { method: "POST" }),
  adminPosts: () => ke("/admin/posts"),
  adminPost: (n) => ke("/admin/posts/" + n),
  createPost: (n) => ke("/admin/posts", { method: "POST", body: JSON.stringify(n) }),
  updatePost: (n, e) => ke("/admin/posts/" + n, { method: "PUT", body: JSON.stringify(e) }),
  deletePost: (n) => ke("/admin/posts/" + n, { method: "DELETE" }),
  adminBuildings: (n = {}) => {
    const e = new URLSearchParams();
    return Object.entries(n).forEach(([t, i]) => {
      i != null && i !== "" && e.set(t, String(i));
    }), ke("/admin/buildings?" + e.toString());
  },
  toggleBuildingPublished: (n, e) => ke(`/admin/buildings/${n}/published`, { method: "PATCH", body: JSON.stringify({ published: e }) }),
  adminBuilding: (n) => ke("/admin/buildings/" + n),
  createBuilding: (n) => ke("/admin/buildings", { method: "POST", body: JSON.stringify(n) }),
  updateBuilding: (n, e) => ke(`/admin/buildings/${n}`, { method: "PUT", body: JSON.stringify(e) }),
  deleteBuilding: (n) => ke("/admin/buildings/" + n, { method: "DELETE" }),
  // 玩家查询（仅管理员）：按玩家名 / 曾用名 / UUID 反查 UUID，数据源 Plan 库
  adminSearchPlayers: (n) => ke("/admin/players/search?name=" + encodeURIComponent(n)),
  // 数据库本地 / 云端一键切换（仅管理员）
  getDbMode: () => ke("/admin/db-mode"),
  setDbMode: (n) => ke("/admin/db-mode", { method: "POST", body: JSON.stringify({ mode: n }) }),
  // 访问记录（仅管理员）：匿名身份 / IP / 地区 / 设备
  adminVisits: (n = {}) => {
    const e = new URLSearchParams();
    return Object.entries(n).forEach(([t, i]) => {
      i != null && i !== "" && e.set(t, String(i));
    }), ke("/admin/visits?" + e.toString());
  },
  // 清理 N 天以前的访问明细
  pruneVisits: (n) => ke(`/admin/visits?days=${n}`, { method: "DELETE" }),
  // 后台手动触发全量皮肤同步（含正版 Mojang / LittleSkin / 基岩 BedrockSkinRecorder），后端异步执行
  adminSkinRefresh: () => ke("/admin/skins/refresh", { method: "POST" }),
  // 查询全量皮肤同步状态（进行中 / 上次结果 / 错误）
  adminSkinRefreshStatus: () => ke("/admin/skins/refresh"),
  // 单玩家皮肤刷新（管理员 / 本人）：只重拉这一个玩家并立即返回最新皮肤
  adminSkinRefreshPlayer: (n) => ke(`/admin/skins/refresh/${encodeURIComponent(n)}`, { method: "POST" }),
  // 主页自定义布局：公开读 / 管理员保存（拖拽排序后提交）
  getHomeLayout: () => ke("/home/layout"),
  saveHomeLayout: (n) => ke("/home/layout", { method: "PUT", body: JSON.stringify(n) })
}, nr = /* @__PURE__ */ lr({
  loggedIn: !1,
  username: null,
  async refresh() {
    try {
      const n = await fn.getMe();
      this.loggedIn = n.loggedIn, this.username = n.username;
    } catch {
      this.loggedIn = !1, this.username = null;
    }
  }
}), Vo = "bj_trace_uuid", Xl = /* @__PURE__ */ lr({
  uuid: "",
  load() {
    try {
      this.uuid = localStorage.getItem(Vo) || "";
    } catch {
      this.uuid = "";
    }
    return this.uuid;
  },
  set(n) {
    this.uuid = n;
    try {
      n ? localStorage.setItem(Vo, n) : localStorage.removeItem(Vo);
    } catch {
    }
  },
  clear() {
    this.set("");
  }
}), xv = uv({
  history: G_(),
  routes: [
    { path: "/", redirect: "/players" },
    { path: "/players", component: () => Promise.resolve().then(() => xM) },
    { path: "/skins", component: () => Promise.resolve().then(() => $M) },
    { path: "/join-analysis", component: () => Promise.resolve().then(() => Mb) }
  ]
});
async function AR(n) {
  try {
    const e = localStorage.getItem("qqbot-http-token") || "", i = await (await fetch("/api/bj/admin/me", {
      headers: e ? { "X-Local-Token": e } : {}
    })).json().catch(() => null);
    i && i.adminUuid && Xl.set(i.adminUuid);
  } catch {
  }
  nr.loggedIn = !0, nr.username = "admin", s_(_v).use(xv).mount(n);
}
const yv = { class: "bc-wrap" }, Mv = {
  key: 0,
  class: "bc-empty"
}, bv = { class: "bc-head" }, Sv = { class: "bc-asset" }, Ev = { class: "bc-val" }, Tv = { class: "bc-chg" }, Av = { class: "bc-pct" }, wv = { class: "bc-legend" }, Rv = ["viewBox", "aria-label"], Cv = ["stop-color"], Pv = ["stop-color"], Lv = ["y1", "y2"], Dv = ["y1", "y2"], Iv = ["d", "fill"], Uv = ["d"], Ov = ["d", "stroke"], Nv = ["x1", "y1", "y2", "stroke"], Fv = ["cx", "cy", "fill"], kv = ["x", "y"], Bv = ["x", "y"], zv = ["x", "y"], Hv = ["y", "fill"], Gv = ["x", "y"], Vv = ["x", "y", "text-anchor"], Wv = {
  key: 3,
  class: "bc-hover"
}, jv = ["x1", "x2"], Xv = ["cx", "cy", "fill"], $v = ["transform"], qv = {
  x: "9",
  y: "15",
  class: "bc-tip-time"
}, Yv = {
  x: "9",
  y: "32",
  class: "bc-tip-val"
}, Kv = ["fill"], Wo = "#ef4d4d", jo = "#16a34a", ra = "#9aa0a6", Xo = 680, vr = 8, $o = 64, vn = 14, Zv = 24, qo = 108, ys = 42, Jv = /* @__PURE__ */ Zn({
  __name: "BalanceChart",
  props: {
    points: {},
    height: { default: 232 },
    emptyText: { default: "暂无历史记录" },
    assetName: { default: "南瓜币" }
  },
  setup(n) {
    const e = n, t = e.height, i = vr, s = Xo - $o, r = t - Zv, o = s - i, a = r - vn, l = "bc-" + Math.random().toString(36).slice(2, 9), c = (O) => Number(O).toLocaleString("zh-CN", { minimumFractionDigits: 2, maximumFractionDigits: 2 }), u = (O, te, ye) => Math.max(te, Math.min(ye, O)), f = Ge(() => {
      const O = e.points || [];
      if (!O.length) return null;
      const te = O.map((ne) => ne.balance), ye = te[0], Ae = te[te.length - 1], Ue = Math.max(...te), B = Math.min(...te), oe = Math.max(Math.abs(Ue - ye), Math.abs(ye - B)), ce = Math.max(oe, 1e-6), we = ye - ce, Pe = ye + ce, x = O[0].t, D = O[O.length - 1].t, U = Ae - ye, z = ye !== 0 ? U / ye * 100 : 0, $ = U > 0 ? Wo : U < 0 ? jo : ra;
      return { baseline: ye, last: Ae, min: B, max: Ue, lo: we, hi: Pe, t0: x, t1: D, diff: U, pct: z, trend: $ };
    }), h = (O, te) => te.t1 === te.t0 ? i + o / 2 : i + (O - te.t0) / (te.t1 - te.t0) * o, m = (O, te) => vn + (1 - (O - te.lo) / (te.hi - te.lo)) * a, v = Ge(() => {
      const O = f.value;
      return O ? e.points.map((te, ye) => ({ x: h(te.t, O), y: m(te.balance, O), ...te, i: ye })) : [];
    }), _ = Ge(() => {
      const O = f.value;
      if (!O || e.points.length < 2) return [];
      let te = 0;
      return e.points.map((ye, Ae) => {
        te += ye.balance;
        const Ue = te / (Ae + 1);
        return { x: h(ye.t, O), y: m(Ue, O) };
      });
    }), d = Ge(() => v.value.length < 2 ? "" : v.value.map((O, te) => `${te ? "L" : "M"}${O.x.toFixed(1)} ${O.y.toFixed(1)}`).join(" ")), p = Ge(() => {
      if (v.value.length < 2) return "";
      const O = v.value[0], te = v.value[v.value.length - 1];
      return `${d.value} L${te.x.toFixed(1)} ${r} L${O.x.toFixed(1)} ${r} Z`;
    }), y = Ge(() => _.value.length < 2 ? "" : _.value.map((O, te) => `${te ? "L" : "M"}${O.x.toFixed(1)} ${O.y.toFixed(1)}`).join(" ")), g = Ge(() => [0.2, 0.4, 0.6, 0.8].map((O) => ({ y: vn + O * a }))), T = Ge(() => f.value ? m(f.value.baseline, f.value) : vn + a / 2), R = Ge(() => v.value.length ? v.value[v.value.length - 1] : { x: i + o / 2, y: T.value }), P = Ge(() => {
      var O;
      return ((O = f.value) == null ? void 0 : O.trend) || ra;
    }), A = Ge(() => f.value ? c(f.value.last) : "—"), G = Ge(() => {
      const O = f.value;
      if (!O) return "";
      const te = c(Math.abs(O.diff));
      return (O.diff > 0 ? "+" : O.diff < 0 ? "-" : "") + te;
    }), S = Ge(() => {
      const O = f.value;
      return O ? (O.pct >= 0 ? "+" : "") + O.pct.toFixed(2) + "%" : "";
    }), w = Ge(() => {
      const O = f.value;
      return O ? "+" + (O.baseline !== 0 ? (O.hi - O.baseline) / O.baseline * 100 : 0).toFixed(2) + "%" : "";
    }), j = Ge(() => {
      const O = f.value;
      return O ? (O.baseline !== 0 ? (O.lo - O.baseline) / O.baseline * 100 : 0).toFixed(2) + "%" : "";
    }), Y = Ge(() => {
      const O = f.value, te = e.points;
      if (!O || te.length === 0) return [];
      const ye = (oe) => {
        const ce = new Date(oe), we = (Pe) => String(Pe).padStart(2, "0");
        return `${we(ce.getMonth() + 1)}-${we(ce.getDate())} ${we(ce.getHours())}:${we(ce.getMinutes())}`;
      };
      if (te.length === 1) return [{ x: i + 2, text: ye(te[0].t), anchor: "start" }];
      const Ae = 4, Ue = /* @__PURE__ */ new Set(), B = [];
      for (let oe = 0; oe <= Ae; oe++) {
        const ce = Math.round(oe * (te.length - 1) / Ae);
        if (Ue.has(ce)) continue;
        Ue.add(ce);
        const we = te[ce], Pe = oe === 0 ? "start" : oe === Ae ? "end" : "middle";
        B.push({ x: h(we.t, O), text: ye(we.t), anchor: Pe });
      }
      return B;
    }), N = /* @__PURE__ */ He(null), V = /* @__PURE__ */ He(-1);
    function X(O) {
      const te = N.value;
      if (!te || v.value.length === 0) {
        V.value = -1;
        return;
      }
      const ye = te.getBoundingClientRect(), Ae = (O.clientX - ye.left) / ye.width * Xo;
      let Ue = 0, B = 1 / 0;
      for (let oe = 0; oe < v.value.length; oe++) {
        const ce = Math.abs(v.value[oe].x - Ae);
        ce < B && (B = ce, Ue = oe);
      }
      V.value = Ue;
    }
    function le() {
      V.value = -1;
    }
    const W = Ge(() => V.value >= 0 ? v.value[V.value] : null), K = Ge(() => {
      const O = W.value;
      if (!O) return "";
      const te = new Date(O.t), ye = (Ae) => String(Ae).padStart(2, "0");
      return `${ye(te.getMonth() + 1)}-${ye(te.getDate())} ${ye(te.getHours())}:${ye(te.getMinutes())}`;
    }), ge = Ge(() => {
      const O = f.value, te = W.value;
      return !O || !te ? null : O.baseline !== 0 ? (te.balance - O.baseline) / O.baseline * 100 : 0;
    }), be = Ge(() => {
      const O = ge.value;
      return O === null ? ra : O > 0 ? Wo : O < 0 ? jo : ra;
    }), q = Ge(() => {
      const O = W.value;
      if (!O) return null;
      const te = u(O.x - qo / 2, vr, s - qo);
      let ye;
      return O.y - ys - 10 >= vn ? ye = O.y - ys - 10 : O.y + ys + 10 <= r ? ye = O.y + 10 : ye = u(O.y - ys / 2, vn, r - ys), { x: te, y: ye };
    });
    return (O, te) => (ee(), se("div", yv, [
      !n.points || n.points.length === 0 ? (ee(), se("div", Mv, Z(n.emptyText), 1)) : (ee(), se(ot, { key: 1 }, [
        b("div", bv, [
          b("span", Sv, Z(n.assetName), 1),
          b("span", {
            class: "bc-price",
            style: $t({ color: P.value })
          }, [
            b("b", Ev, Z(A.value), 1),
            b("i", Tv, Z(G.value), 1),
            b("i", Av, Z(S.value), 1)
          ], 4),
          b("span", wv, [
            b("i", {
              class: "lg line",
              style: $t({ background: P.value })
            }, null, 4),
            te[0] || (te[0] = Ze("分时 ", -1)),
            te[1] || (te[1] = b("i", { class: "lg avg" }, null, -1)),
            te[2] || (te[2] = Ze("均价 ", -1))
          ])
        ]),
        (ee(), se("svg", {
          ref_key: "svgRef",
          ref: N,
          class: "bc-svg",
          viewBox: `0 0 ${Xo} ${gi(t)}`,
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
                "stop-color": P.value,
                "stop-opacity": "0.30"
              }, null, 8, Cv),
              b("stop", {
                offset: "100%",
                "stop-color": P.value,
                "stop-opacity": "0"
              }, null, 8, Pv)
            ])
          ]),
          (ee(!0), se(ot, null, zt(g.value, (ye, Ae) => (ee(), se("line", {
            key: "g" + Ae,
            x1: vr,
            y1: ye.y,
            x2: s,
            y2: ye.y,
            class: "bc-grid"
          }, null, 8, Lv))), 128)),
          b("line", {
            x1: vr,
            y1: T.value,
            x2: s,
            y2: T.value,
            class: "bc-base"
          }, null, 8, Dv),
          p.value ? (ee(), se("path", {
            key: 0,
            d: p.value,
            fill: `url(#${l})`,
            stroke: "none"
          }, null, 8, Iv)) : Ve("", !0),
          y.value ? (ee(), se("path", {
            key: 1,
            d: y.value,
            fill: "none",
            class: "bc-avg"
          }, null, 8, Uv)) : Ve("", !0),
          d.value ? (ee(), se("path", {
            key: 2,
            d: d.value,
            fill: "none",
            stroke: P.value,
            "stroke-width": "1.8",
            "stroke-linejoin": "round",
            "stroke-linecap": "round"
          }, null, 8, Ov)) : Ve("", !0),
          b("line", {
            x1: R.value.x,
            y1: R.value.y,
            x2: s,
            y2: R.value.y,
            stroke: P.value,
            "stroke-width": "1",
            "stroke-dasharray": "2 3",
            opacity: "0.7"
          }, null, 8, Nv),
          b("circle", {
            cx: R.value.x,
            cy: R.value.y,
            r: "2.6",
            fill: P.value
          }, null, 8, Fv),
          b("line", {
            x1: s,
            y1: vn,
            x2: s,
            y2: r,
            class: "bc-axis-sep"
          }),
          b("text", {
            x: s + 6,
            y: vn + 11,
            fill: Wo,
            class: "bc-axis r"
          }, Z(w.value), 9, kv),
          b("text", {
            x: s + 6,
            y: T.value + 4,
            class: "bc-axis r muted"
          }, Z("0.00%"), 8, Bv),
          b("text", {
            x: s + 6,
            y: r - 3,
            fill: jo,
            class: "bc-axis r"
          }, Z(j.value), 9, zv),
          b("rect", {
            x: s,
            y: u(R.value.y - 9, vn, r - 18),
            width: $o,
            height: "18",
            fill: P.value,
            rx: "2"
          }, null, 8, Hv),
          b("text", {
            x: s + $o / 2,
            y: u(R.value.y - 9, vn, r - 18) + 13,
            class: "bc-axis r tag"
          }, Z(A.value), 9, Gv),
          (ee(!0), se(ot, null, zt(Y.value, (ye, Ae) => (ee(), se("text", {
            key: "x" + Ae,
            x: ye.x,
            y: gi(t) - 6,
            class: "bc-axis",
            "text-anchor": ye.anchor
          }, Z(ye.text), 9, Vv))), 128)),
          W.value && q.value ? (ee(), se("g", Wv, [
            b("line", {
              x1: W.value.x,
              y1: vn,
              x2: W.value.x,
              y2: r,
              class: "bc-cross"
            }, null, 8, jv),
            b("circle", {
              cx: W.value.x,
              cy: W.value.y,
              r: "3.6",
              fill: be.value,
              stroke: "#fff",
              "stroke-width": "1.3"
            }, null, 8, Xv),
            b("g", {
              transform: `translate(${q.value.x}, ${q.value.y})`
            }, [
              b("rect", {
                width: qo,
                height: ys,
                rx: "5",
                class: "bc-tip-bg"
              }),
              b("text", qv, Z(K.value), 1),
              b("text", Yv, [
                Ze(Z(c(W.value.balance)) + " ", 1),
                b("tspan", {
                  fill: be.value,
                  dx: "7"
                }, Z((ge.value ?? 0) >= 0 ? "+" : "") + Z((ge.value ?? 0).toFixed(2)) + "% ", 9, Kv)
              ])
            ], 8, $v)
          ])) : Ve("", !0),
          v.value.length ? (ee(), se("rect", {
            key: 4,
            x: vr,
            y: vn,
            width: o,
            height: a,
            fill: "transparent",
            class: "bc-overlay",
            onMousemove: X,
            onMouseleave: le
          }, null, 32)) : Ve("", !0)
        ], 8, Rv))
      ], 64))
    ]));
  }
}), Qv = /* @__PURE__ */ wi(Jv, [["__scopeId", "data-v-3d6739b6"]]), e0 = ["title"], t0 = ["aria-label"], n0 = {
  key: 0,
  class: "sr-ph"
}, i0 = /* @__PURE__ */ Zn({
  __name: "SkinRender",
  props: {
    skinUrl: { default: "" },
    model: { default: "classic" },
    mode: { default: "body" },
    size: { default: 96 },
    alt: { default: "" }
  },
  setup(n) {
    const e = n, t = /* @__PURE__ */ He(null), i = /* @__PURE__ */ He(!1);
    let s = null;
    const r = Ge(() => e.mode === "head" ? 8 : 16), o = Ge(() => e.mode === "head" ? 8 : 32), a = Ge(() => e.size), l = Ge(() => Math.round(e.size * o.value / r.value));
    function c() {
      const f = t.value, h = s;
      if (!f || !h || i.value) return;
      const m = f.getContext("2d");
      if (!m) return;
      const v = e.mode === "head", _ = e.model === "slim", d = h.naturalHeight > 0 && h.naturalHeight < 48, p = Math.min(2, window.devicePixelRatio || 1), y = Math.max(1, Math.round(e.size / r.value * p));
      f.width = r.value * y, f.height = o.value * y, m.imageSmoothingEnabled = !1, m.clearRect(0, 0, f.width, f.height);
      const g = (T, R, P, A, G, S, w, j) => {
        m.drawImage(h, T, R, P, A, G * y, S * y, w * y, j * y);
      };
      if (v) {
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
    return cr(u), An(() => [e.skinUrl, e.model, e.mode, e.size], u), (f, h) => (ee(), se("div", {
      class: "skin-render",
      style: $t({ width: a.value + "px", height: l.value + "px" }),
      title: n.alt
    }, [
      hs(b("canvas", {
        ref_key: "cv",
        ref: t,
        "aria-label": n.alt
      }, null, 8, t0), [
        [_d, !i.value]
      ]),
      i.value ? (ee(), se("div", n0, "🧍")) : Ve("", !0)
    ], 12, e0));
  }
}), go = /* @__PURE__ */ wi(i0, [["__scopeId", "data-v-809db812"]]), s0 = {
  key: 0,
  class: "sv3d-fallback"
}, r0 = {
  key: 1,
  class: "sv3d-loading"
}, a0 = /* @__PURE__ */ Zn({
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
    const t = n, i = /* @__PURE__ */ He(null), s = /* @__PURE__ */ He(!1), r = /* @__PURE__ */ He(!1);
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
        const y = await Promise.resolve().then(() => Rl);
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
    cr(c), An(
      () => [t.skinUrl, t.model, t.width, t.height, t.autoRotate],
      () => {
        a || c();
      }
    );
    async function f(d) {
      var X;
      const p = String(t.skinUrl || "").trim();
      if (!p) throw new Error("当前玩家没有可导出的皮肤");
      const y = await Promise.resolve().then(() => Rl), { GIFEncoder: g, quantize: T, applyPalette: R } = await Promise.resolve().then(() => TR), P = Math.max(32, Math.min(512, Math.round((d == null ? void 0 : d.size) ?? 160))), A = Math.max(8, Math.min(120, Math.round((d == null ? void 0 : d.frames) ?? 40))), G = Math.max(400, Math.min(6e3, Math.round((d == null ? void 0 : d.durationMs) ?? 1400))), S = ((d == null ? void 0 : d.name) || "skin").replace(/[^\w一-龥-]/g, "_").slice(0, 40), w = Math.max(20, Math.round(G / A)), j = document.createElement("canvas"), Y = document.createElement("canvas");
      Y.width = P, Y.height = P;
      const N = Y.getContext("2d");
      if (!N) throw new Error("浏览器无法创建 2D 画布（请更换或升级浏览器）");
      const V = new y.SkinViewer({
        canvas: j,
        width: P,
        height: P,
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
        const le = g();
        for (let be = 0; be < A; be++) {
          V.playerObject.rotation.y = be / A * Math.PI * 2, V.render(), N.clearRect(0, 0, P, P), N.drawImage(j, 0, 0, P, P);
          let q;
          try {
            q = N.getImageData(0, 0, P, P).data;
          } catch {
            throw new Error("皮肤图片跨域受限，无法导出 GIF（请使用已下载到本站的皮肤）");
          }
          const O = T(q, 256, { format: "rgba4444" }), te = R(q, O, "rgba4444");
          le.writeFrame(te, P, P, { palette: O, delay: w, transparent: !0 }), (X = d == null ? void 0 : d.onProgress) == null || X.call(d, (be + 1) / A);
        }
        le.finish();
        const W = le.bytes(), K = new Blob([W], { type: "image/gif" }), ge = document.createElement("a");
        ge.href = URL.createObjectURL(K), ge.download = `${S}.gif`, document.body.appendChild(ge), ge.click(), ge.remove(), setTimeout(() => URL.revokeObjectURL(ge.href), 1e3);
      } finally {
        V.dispose();
      }
    }
    async function h(d) {
      const p = String(t.skinUrl || "").trim();
      if (!p) throw new Error("当前玩家没有可导出的皮肤");
      const y = await Promise.resolve().then(() => Rl), g = Math.max(32, Math.min(1024, Math.round((d == null ? void 0 : d.size) ?? 360))), T = (d == null ? void 0 : d.rotationY) ?? Math.PI / 9, R = ((d == null ? void 0 : d.name) || "skin").replace(/[^\w一-龥-]/g, "_").slice(0, 40), P = document.createElement("canvas"), A = document.createElement("canvas");
      A.width = g, A.height = g;
      const G = A.getContext("2d");
      if (!G) throw new Error("浏览器无法创建 2D 画布（请更换或升级浏览器）");
      const S = new y.SkinViewer({
        canvas: P,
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
        await S.loadSkin(p, { model: l() }), S.playerObject.rotation.y = T, S.render(), G.clearRect(0, 0, g, g), G.drawImage(P, 0, 0, g, g);
        const w = await new Promise((j) => A.toBlob(j, "image/png"));
        if (!w) throw new Error("导出图片失败");
        _(w, `${R}.png`);
      } finally {
        S.dispose();
      }
    }
    async function m(d) {
      const p = String(t.skinUrl || "").trim();
      if (!p) throw new Error("当前玩家没有可导出的皮肤");
      const y = Math.max(8, Math.min(256, Math.round((d == null ? void 0 : d.size) ?? 64))), g = ((d == null ? void 0 : d.name) || "skin").replace(/[^\w一-龥-]/g, "_").slice(0, 40), T = await v(p), R = document.createElement("canvas");
      R.width = 8, R.height = 8;
      const P = R.getContext("2d");
      if (!P) throw new Error("浏览器无法创建 2D 画布（请更换或升级浏览器）");
      P.drawImage(T, 8, 8, 8, 8, 0, 0, 8, 8), P.drawImage(T, 40, 8, 8, 8, 0, 0, 8, 8);
      const A = document.createElement("canvas");
      A.width = y, A.height = y;
      const G = A.getContext("2d");
      if (!G) throw new Error("浏览器无法创建 2D 画布（请更换或升级浏览器）");
      G.imageSmoothingEnabled = !1, G.drawImage(R, 0, 0, 8, 8, 0, 0, y, y);
      const S = await new Promise((w) => A.toBlob(w, "image/png"));
      if (!S) throw new Error("导出头像失败");
      _(S, `${g}-head.png`);
    }
    function v(d) {
      return new Promise((p, y) => {
        const g = new Image();
        g.crossOrigin = "anonymous", g.onload = () => p(g), g.onerror = () => y(new Error("皮肤图片加载失败")), g.src = d;
      });
    }
    function _(d, p) {
      const y = document.createElement("a");
      y.href = URL.createObjectURL(d), y.download = p, document.body.appendChild(y), y.click(), y.remove(), setTimeout(() => URL.revokeObjectURL(y.href), 1e3);
    }
    return e({ exportGif: f, exportImage: h, exportHead: m }), xc(u), (d, p) => (ee(), se("div", {
      class: "sv3d",
      style: $t({ width: n.width + "px", height: n.height + "px" })
    }, [
      b("canvas", {
        ref_key: "cv",
        ref: i,
        class: "sv3d-canvas",
        style: $t({ width: n.width + "px", height: n.height + "px" })
      }, null, 4),
      s.value ? (ee(), se("div", s0, [
        pt(go, {
          "skin-url": n.skinUrl,
          model: n.model,
          size: Math.min(n.width, 96),
          alt: n.name || "skin"
        }, null, 8, ["skin-url", "model", "size", "alt"])
      ])) : r.value ? (ee(), se("div", r0, [...p[0] || (p[0] = [
        b("span", { class: "sv3d-spin" }, null, -1),
        Ze(" 加载中… ", -1)
      ])])) : Ve("", !0)
    ], 4));
  }
}), Dd = /* @__PURE__ */ wi(a0, [["__scopeId", "data-v-a36a7d19"]]), o0 = {
  class: "modal",
  role: "dialog",
  "aria-modal": "true"
}, l0 = { class: "modal-body" }, c0 = { class: "hero-wrap" }, u0 = {
  key: 0,
  class: "hero-version-note"
}, f0 = { class: "modal-desc" }, h0 = ["disabled"], d0 = { key: 0 }, p0 = { key: 1 }, m0 = { key: 2 }, g0 = { key: 0 }, _0 = { class: "hist-wrap" }, v0 = {
  key: 1,
  class: "hist-empty"
}, x0 = {
  key: 2,
  class: "hist-grid"
}, y0 = ["title", "onClick"], M0 = { class: "hist-time" }, b0 = { class: "hist-actions" }, S0 = ["onClick"], E0 = ["href", "download"], T0 = ["href", "download"], A0 = ["disabled"], w0 = { key: 0 }, R0 = { key: 1 }, C0 = ["disabled"], P0 = { key: 0 }, L0 = { key: 1 }, D0 = ["disabled"], I0 = { key: 0 }, U0 = { key: 1 }, O0 = {
  key: 1,
  class: "gif-prog"
}, N0 = /* @__PURE__ */ Zn({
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
    const t = n, i = e, s = /* @__PURE__ */ He(null), r = /* @__PURE__ */ He(null), o = /* @__PURE__ */ He([]), a = /* @__PURE__ */ He(!1), l = /* @__PURE__ */ He(!1), c = /* @__PURE__ */ He(0), u = /* @__PURE__ */ He(!1), f = /* @__PURE__ */ He(0), h = /* @__PURE__ */ He(!1), m = /* @__PURE__ */ He(!1), v = Ge(
      () => r.value ? {
        skinUrl: r.value.skinUrl,
        model: r.value.model,
        name: t.name
      } : { skinUrl: t.skinUrl, model: t.model, name: t.name }
    ), _ = Ge(
      () => (t.name || "skin").replace(/[^\w一-龥-]/g, "_").slice(0, 40)
    );
    function d(Y) {
      return Y === "upload" ? "自定义" : Y === "bedrock" ? "基岩" : Y === "auto" ? "正版" : "默认";
    }
    function p(Y) {
      return Y === "upload" ? "玩家自己在网页上传的皮肤" : Y === "bedrock" ? "基岩客户端的真实皮肤（由服务端采集器抓取，非玩家 /skin 选的推荐皮）" : Y === "auto" ? "从 Mojang / LittleSkin 同步的皮肤" : "官方默认皮肤（Steve / Alex）—— 该玩家的真实皮肤存在服务器本地，网页取不到";
    }
    function y(Y) {
      if (!Y) return "未知时间";
      const N = new Date(Y), V = (X) => String(X).padStart(2, "0");
      return `${N.getFullYear()}-${V(N.getMonth() + 1)}-${V(N.getDate())} ${V(N.getHours())}:${V(N.getMinutes())}`;
    }
    function g(Y) {
      if (!Y) return "unknown";
      const N = new Date(Y), V = (X) => String(X).padStart(2, "0");
      return `${N.getFullYear()}${V(N.getMonth() + 1)}${V(N.getDate())}-${V(N.getHours())}${V(N.getMinutes())}`;
    }
    function T() {
      return _.value + (r.value ? "-" + g(r.value.capturedAt) : "") + ".png";
    }
    function R(Y) {
      return _.value + "-" + g(Y) + ".png";
    }
    function P() {
      i("close");
    }
    async function A() {
      if (!(a.value || o.value.length)) {
        a.value = !0;
        try {
          if (t.historyKey) {
            const Y = await fn.getSkinHistory(t.historyKey);
            o.value = (Y == null ? void 0 : Y.versions) || [];
          } else if (t.uuid && t.me) {
            const Y = await fn.getSkinHistoryByUuid(t.uuid, t.me);
            o.value = (Y == null ? void 0 : Y.versions) || [];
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
      const Y = s.value;
      if (!(!Y || !v.value.skinUrl || u.value)) {
        u.value = !0, f.value = 0;
        try {
          await Y.exportGif({
            name: _.value + (r.value ? "-" + g(r.value.capturedAt) : ""),
            onProgress: (N) => {
              f.value = N;
            }
          });
        } catch (N) {
          window.alert((N == null ? void 0 : N.message) || "GIF 生成失败");
        } finally {
          u.value = !1, f.value = 0;
        }
      }
    }
    async function w() {
      const Y = s.value;
      if (!(!Y || !v.value.skinUrl || h.value)) {
        h.value = !0;
        try {
          await Y.exportImage({
            name: _.value + (r.value ? "-" + g(r.value.capturedAt) : "")
          });
        } catch (N) {
          window.alert((N == null ? void 0 : N.message) || "展示图生成失败");
        } finally {
          h.value = !1;
        }
      }
    }
    async function j() {
      const Y = s.value;
      if (!(!Y || !v.value.skinUrl || m.value)) {
        m.value = !0;
        try {
          await Y.exportHead({
            name: _.value + (r.value ? "-" + g(r.value.capturedAt) : "")
          });
        } catch (N) {
          window.alert((N == null ? void 0 : N.message) || "头像生成失败");
        } finally {
          m.value = !1;
        }
      }
    }
    return An(
      () => t.visible,
      (Y) => {
        document.body.style.overflow = Y ? "hidden" : "", r.value = null, l.value = !1, o.value = [], c.value = 0, Y && A();
      }
    ), An(
      () => [t.historyKey, t.uuid, t.skinUrl],
      () => {
        t.visible && (r.value = null, o.value = [], c.value = 0, A());
      }
    ), xc(() => {
      document.body.style.overflow = "";
    }), (Y, N) => {
      const V = Zr("router-link");
      return n.visible ? (ee(), se("div", {
        key: 0,
        class: "mask",
        onClick: Xs(P, ["self"])
      }, [
        b("div", o0, [
          b("button", {
            class: "close",
            onClick: P,
            "aria-label": "关闭"
          }, "×"),
          b("div", l0, [
            b("h2", null, Z(n.name), 1),
            n.showPlayerLink ? (ee(), Gr(V, {
              key: 0,
              class: "player-home-link",
              to: { path: "/players", query: { name: n.name } },
              onClick: N[0] || (N[0] = Xs(() => {
              }, ["stop"]))
            }, {
              default: fs(() => [...N[3] || (N[3] = [
                Ze("查看 TA 的玩家主页 →", -1)
              ])]),
              _: 1
            }, 8, ["to"])) : Ve("", !0),
            b("div", c0, [
              pt(Dd, {
                ref_key: "viewer",
                ref: s,
                "skin-url": v.value.skinUrl,
                model: v.value.model,
                name: n.name,
                width: 240,
                height: 300
              }, null, 8, ["skin-url", "model", "name"]),
              N[4] || (N[4] = b("p", { class: "hero-hint" }, "拖拽旋转 · 滚轮缩放 · 自动旋转", -1)),
              r.value ? (ee(), se("p", u0, " 🕘 正在预览历史版本 · " + Z(y(r.value.capturedAt)) + "（" + Z(d(r.value.source)) + "） ", 1)) : Ve("", !0)
            ]),
            b("p", f0, [
              r.value ? (ee(), se(ot, { key: 0 }, [
                Ze("历史版本来源：" + Z(p(r.value.source)), 1)
              ], 64)) : (ee(), se(ot, { key: 1 }, [
                Ze("皮肤来源：" + Z(p(n.source)), 1)
              ], 64))
            ]),
            b("button", {
              class: "btn ghost hist-btn",
              disabled: a.value,
              onClick: G
            }, [
              a.value ? (ee(), se("span", d0, "读取中…")) : l.value ? (ee(), se("span", p0, "收起历史皮肤")) : (ee(), se("span", m0, [
                N[5] || (N[5] = Ze("🕘 查看历史皮肤", -1)),
                c.value ? (ee(), se("span", g0, "（" + Z(c.value) + " 版）", 1)) : Ve("", !0)
              ]))
            ], 8, h0),
            hs(b("div", _0, [
              r.value ? (ee(), se("button", {
                key: 0,
                class: "btn ghost back-btn",
                onClick: N[1] || (N[1] = (X) => r.value = null)
              }, " ← 回到当前皮肤 ")) : Ve("", !0),
              !a.value && !o.value.length ? (ee(), se("p", v0, [...N[6] || (N[6] = [
                Ze(" 暂无历史版本 —— 这位玩家的皮肤入本地库后还没换过。", -1),
                b("br", null, null, -1),
                Ze(" 每天会自动检查一次，换过皮肤才会留下新版本。 ", -1)
              ])])) : (ee(), se("div", x0, [
                (ee(!0), se(ot, null, zt(o.value, (X) => {
                  var le, W;
                  return ee(), se("figure", {
                    key: X.file,
                    class: ut(["hist-item", { sel: ((le = r.value) == null ? void 0 : le.file) === X.file }]),
                    title: `预览 ${y(X.capturedAt)} 的皮肤`,
                    onClick: (K) => r.value = X
                  }, [
                    pt(go, {
                      "skin-url": X.skinUrl,
                      model: X.model,
                      mode: "head",
                      size: 54
                    }, null, 8, ["skin-url", "model"]),
                    b("figcaption", null, [
                      b("span", M0, Z(y(X.capturedAt)), 1),
                      b("span", b0, [
                        b("button", {
                          class: "hist-view",
                          onClick: Xs((K) => r.value = X, ["stop"])
                        }, Z(((W = r.value) == null ? void 0 : W.file) === X.file ? "预览中" : "预览"), 9, S0),
                        b("a", {
                          class: "hist-dl",
                          href: X.skinUrl,
                          download: R(X.capturedAt),
                          target: "_blank",
                          rel: "noopener",
                          onClick: N[2] || (N[2] = Xs(() => {
                          }, ["stop"]))
                        }, "下载", 8, E0)
                      ])
                    ])
                  ], 10, y0);
                }), 128))
              ]))
            ], 512), [
              [_d, l.value]
            ]),
            b("a", {
              class: "btn",
              href: v.value.skinUrl,
              download: T(),
              target: "_blank",
              rel: "noopener"
            }, "⬇ 下载皮肤原图", 8, T0),
            b("button", {
              class: "btn",
              disabled: h.value,
              onClick: w
            }, [
              h.value ? (ee(), se("span", w0, "🖼 生成中…")) : (ee(), se("span", R0, "🖼 下载展示图"))
            ], 8, A0),
            b("button", {
              class: "btn",
              disabled: m.value,
              onClick: j
            }, [
              m.value ? (ee(), se("span", P0, "👤 生成中…")) : (ee(), se("span", L0, "👤 下载头像"))
            ], 8, C0),
            b("button", {
              class: "btn accent",
              disabled: u.value,
              onClick: S
            }, [
              u.value ? (ee(), se("span", I0, "🎬 生成中 " + Z(Math.round(f.value * 100)) + "%", 1)) : (ee(), se("span", U0, "🎬 下载 GIF 表情包"))
            ], 8, D0),
            u.value ? (ee(), se("div", O0, [
              b("span", {
                style: $t({ width: f.value * 100 + "%" })
              }, null, 4)
            ])) : Ve("", !0)
          ])
        ])
      ])) : Ve("", !0);
    };
  }
}), Id = /* @__PURE__ */ wi(N0, [["__scopeId", "data-v-66d3a2b2"]]), F0 = {
  over: "主世界",
  world: "主世界",
  world_nether: "下界",
  nether: "下界",
  world_the_end: "末地",
  the_end: "末地",
  end: "末地"
};
function k0(n) {
  const e = (n || "").replace(/^minecraft:/, "");
  return F0[e] || e;
}
const B0 = { class: "pside" }, z0 = /* @__PURE__ */ Zn({
  __name: "PlayersSidebar",
  props: {
    active: {},
    admin: { type: Boolean }
  },
  setup(n) {
    return (e, t) => {
      const i = Zr("router-link");
      return ee(), se("aside", B0, [
        t[3] || (t[3] = b("p", { class: "pside-label" }, "玩家", -1)),
        pt(i, {
          class: ut(["pside-item", { active: n.active === "list" }]),
          to: "/players"
        }, {
          default: fs(() => [
            t[0] || (t[0] = b("span", {
              class: "pside-ico",
              "aria-hidden": "true"
            }, "🧑", -1)),
            b("span", null, Z(n.admin ? "玩家列表" : "我的信息"), 1)
          ]),
          _: 1
        }, 8, ["class"]),
        pt(i, {
          class: ut(["pside-item", { active: n.active === "skins" }]),
          to: "/skins"
        }, {
          default: fs(() => [...t[1] || (t[1] = [
            b("span", {
              class: "pside-ico",
              "aria-hidden": "true"
            }, "🖼", -1),
            b("span", null, "皮肤墙", -1)
          ])]),
          _: 1
        }, 8, ["class"]),
        pt(i, {
          class: ut(["pside-item", { active: n.active === "join" }]),
          to: "/join-analysis"
        }, {
          default: fs(() => [...t[2] || (t[2] = [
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
}), Ec = /* @__PURE__ */ wi(z0, [["__scopeId", "data-v-1eec15a3"]]), H0 = { class: "container" }, G0 = {
  key: 0,
  class: "gate-card"
}, V0 = { class: "gate-row" }, W0 = ["disabled"], j0 = {
  key: 0,
  class: "gate-err"
}, X0 = {
  key: 1,
  class: "players-hero"
}, $0 = { class: "hero-main" }, q0 = {
  key: 2,
  class: "me-bar"
}, Y0 = {
  key: 0,
  class: "me-badge"
}, K0 = {
  key: 1,
  class: "me-badge plain"
}, Z0 = {
  key: 3,
  class: "state-card"
}, J0 = {
  key: 4,
  class: "state-card"
}, Q0 = {
  key: 5,
  class: "state-card err-card"
}, ex = { class: "state-err" }, tx = { class: "state-row" }, nx = ["disabled"], ix = { class: "skin-card" }, sx = ["title"], rx = {
  key: 1,
  class: "sc-art-ph"
}, ax = {
  key: 2,
  class: "sc-art-zoom"
}, ox = { class: "sc-info" }, lx = {
  key: 0,
  class: "sc-src"
}, cx = {
  key: 1,
  class: "sc-src muted"
}, ux = { class: "sc-actions" }, fx = ["disabled", "title"], hx = {
  key: 2,
  class: "sc-err"
}, dx = {
  key: 3,
  class: "sc-ok"
}, px = { class: "profile-card" }, mx = { class: "pf-head" }, gx = ["title"], _x = { class: "pf-id" }, vx = {
  key: 0,
  class: "tag op"
}, xx = {
  key: 1,
  class: "tag ban"
}, yx = {
  key: 2,
  class: "tag admin"
}, Mx = {
  key: 3,
  class: "tag bedrock"
}, bx = { class: "pf-sub" }, Sx = {
  key: 0,
  class: "pf-join-rank"
}, Ex = {
  key: 0,
  class: "pf-uuid-row"
}, Tx = ["title"], Ax = ["title", "aria-label"], wx = {
  key: 0,
  viewBox: "0 0 24 24",
  width: "15",
  height: "15",
  fill: "none",
  stroke: "currentColor",
  "stroke-width": "2",
  "stroke-linecap": "round",
  "stroke-linejoin": "round"
}, Rx = {
  key: 1,
  viewBox: "0 0 24 24",
  width: "15",
  height: "15",
  fill: "none",
  stroke: "currentColor",
  "stroke-width": "2",
  "stroke-linecap": "round",
  "stroke-linejoin": "round"
}, Cx = { class: "stat-grid" }, Px = { class: "stat" }, Lx = { class: "c-green" }, Dx = { class: "stat" }, Ix = { class: "c-green" }, Ux = { class: "stat" }, Ox = { class: "c-blue" }, Nx = { class: "stat" }, Fx = { class: "stat" }, kx = { class: "c-muted" }, Bx = { class: "stat" }, zx = { class: "c-orange" }, Hx = { class: "stat" }, Gx = { class: "c-red" }, Vx = { class: "stat" }, Wx = { class: "stat" }, jx = {
  key: 0,
  class: "card"
}, Xx = { class: "bar-list" }, $x = { class: "bar-name" }, qx = { class: "bar-track" }, Yx = { class: "bar-val" }, Kx = { class: "card" }, Zx = { class: "kv-grid" }, Jx = {
  key: 0,
  class: "kv"
}, Qx = {
  key: 1,
  class: "kv"
}, ey = {
  key: 2,
  class: "kv"
}, ty = {
  key: 3,
  class: "kv"
}, ny = {
  key: 4,
  class: "kv"
}, iy = {
  key: 5,
  class: "kv"
}, sy = {
  key: 6,
  class: "kv"
}, ry = {
  key: 7,
  class: "kv"
}, ay = {
  key: 8,
  class: "kv"
}, oy = { class: "kv" }, ly = {
  key: 0,
  class: "chip-row"
}, cy = { class: "card" }, uy = { class: "card" }, fy = { class: "ledger-summary" }, hy = { class: "ls-item" }, dy = { class: "ls-val up" }, py = { class: "ls-item" }, my = { class: "ls-val down" }, gy = { class: "ls-item" }, _y = { class: "ls-item" }, vy = { class: "ls-val" }, xy = {
  key: 0,
  class: "ledger-state"
}, yy = {
  key: 1,
  class: "ledger-state"
}, My = { class: "state-msg" }, by = {
  key: 2,
  class: "ledger-list"
}, Sy = { class: "ledger-bal" }, Ey = { class: "ledger-time" }, Ty = {
  key: 0,
  class: "ledger-counter"
}, Ay = {
  key: 1,
  class: "ledger-note"
}, wy = {
  key: 1,
  class: "card"
}, Ry = { class: "sess-list" }, Cy = { class: "sess-date" }, Py = { class: "sess-time" }, Ly = { class: "sess-dur" }, Dy = { class: "sess-meta" }, Iy = {
  key: 2,
  class: "card"
}, Uy = { class: "kill-list" }, Oy = { class: "kill-time" }, Ny = {
  key: 0,
  class: "kill-text"
}, Fy = {
  key: 1,
  class: "kill-text"
}, ky = {
  key: 3,
  class: "card"
}, By = { class: "chip-row" }, zy = {
  key: 7,
  class: "card plist pshell"
}, Hy = { class: "plist-head" }, Gy = {
  key: 0,
  class: "plist-count"
}, Vy = { class: "plist-head-actions" }, Wy = ["value"], jy = {
  key: 0,
  class: "plist-state"
}, Xy = {
  key: 1,
  class: "plist-state"
}, $y = { class: "state-err" }, qy = {
  key: 2,
  class: "plist-state"
}, Yy = {
  key: 3,
  class: "plist-rows"
}, Ky = {
  class: "plist-head-row",
  "aria-hidden": "true"
}, Zy = ["onClick"], Jy = { class: "pr-no" }, Qy = { class: "pr-name" }, eM = {
  key: 0,
  class: "tag op"
}, tM = {
  key: 1,
  class: "tag ban"
}, nM = ["title", "onClick"], iM = { class: "pr-stat" }, sM = { class: "pr-stat" }, rM = { class: "pr-stat muted" }, aM = ["title"], oM = {
  key: 0,
  class: "pr-join-rank"
}, lM = { class: "pr-stat pr-balance ph-hide-mobile" }, cM = {
  key: 4,
  class: "plist-pager"
}, uM = { class: "plist-pager-info" }, fM = { class: "plist-pager-btns" }, hM = ["disabled"], dM = ["disabled"], pM = { class: "plist-pager-now" }, mM = ["disabled"], gM = ["disabled"], Cu = "bj.players.pageSize", _M = /* @__PURE__ */ Zn({
  __name: "Players",
  setup(n) {
    fv();
    const e = hv(), t = Ge(() => Xl.uuid), i = /* @__PURE__ */ He(!1), s = /* @__PURE__ */ He(""), r = /* @__PURE__ */ He(""), o = /* @__PURE__ */ He(!1), a = /* @__PURE__ */ He(""), l = Ge(
      () => i.value && !a.value ? "list" : "profile"
    ), c = Ge(() => i.value && l.value === "profile"), u = Ge(() => l.value === "list" ? "全部玩家" : i.value && a.value !== t.value ? "玩家信息" : "我的信息"), f = Ge(() => l.value === "list" ? "服务器里每一位玩家的档案" : i.value && a.value !== t.value ? "这是 TA 在服务器里的那份档案" : "这是你在服务器里的那份档案"), h = /* @__PURE__ */ He(null), m = /* @__PURE__ */ He(null), v = /* @__PURE__ */ He(!1), _ = /* @__PURE__ */ He(""), d = /* @__PURE__ */ He([]), p = /* @__PURE__ */ He(!1), y = /* @__PURE__ */ He([]), g = /* @__PURE__ */ He({
      income: 0,
      expense: 0,
      net: 0,
      trades: 0
    }), T = /* @__PURE__ */ He(!1), R = /* @__PURE__ */ He(!1), P = {
      add: { label: "收入", cls: "lt-add" },
      subtract: { label: "支出", cls: "lt-subtract" },
      set: { label: "校正", cls: "lt-set" },
      pay: { label: "转账", cls: "lt-pay" },
      system: { label: "其他", cls: "lt-system" }
    };
    function A(fe) {
      return P[fe] || P.system;
    }
    function G(fe) {
      return Number(fe).toLocaleString("zh-CN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      });
    }
    function S(fe) {
      return fe > 0 ? "up" : fe < 0 ? "down" : "zero";
    }
    const w = /* @__PURE__ */ He("loading"), j = /* @__PURE__ */ He(null), Y = Ge(
      () => !!h.value && !!t.value && h.value.uuid === t.value
    ), N = Ge(() => j.value ? j.value.source === "upload" ? "你自己上传的皮肤" : j.value.source === "bedrock" ? "基岩客户端的真实皮肤（由服务端采集器抓取）" : j.value.source === "auto" ? "从 Mojang 官方同步的正版皮肤（已存本站本地，每天 8:00 检查更新）" : "官方默认皮肤（Steve / Alex）——你的真实皮肤存在服务器本地，网页取不到，可以自己上传一张" : ""), V = /* @__PURE__ */ He(""), X = /* @__PURE__ */ He(!1), le = /* @__PURE__ */ He(""), W = /* @__PURE__ */ He(!1);
    function K() {
      j.value && (W.value = !0);
    }
    function ge() {
      W.value = !1;
    }
    async function be(fe) {
      j.value = null, V.value = "", W.value = !1;
      try {
        const L = await fn.getSkin(fe, t.value);
        j.value = (L == null ? void 0 : L.skin) || null;
      } catch {
        j.value = null;
      }
    }
    async function q() {
      var L;
      const fe = (L = h.value) == null ? void 0 : L.uuid;
      if (!(!fe || X.value)) {
        X.value = !0, le.value = "";
        try {
          const Be = await fn.adminSkinRefreshPlayer(fe);
          Be != null && Be.skin && (j.value = Be.skin);
          const Qe = Be == null ? void 0 : Be.outcome;
          le.value = Qe === "updated" || Qe === "new" ? "已更新到最新皮肤" : Qe === "unchanged" ? "当前已是最新" : Qe === "skipped" ? "该玩家皮肤为上传/基岩来源，无需刷新" : Qe === "missing" ? "来源无该玩家皮肤，已保持现状" : "已重新拉取";
        } catch (Be) {
          le.value = "", V.value = (Be == null ? void 0 : Be.message) || "刷新失败";
        } finally {
          X.value = !1, setTimeout(() => {
            le.value && (le.value = "");
          }, 3e3);
        }
      }
    }
    const O = /* @__PURE__ */ He(null), te = /* @__PURE__ */ He("loading"), ye = /* @__PURE__ */ He(""), Ae = /* @__PURE__ */ He(""), Ue = Ge(() => {
      const fe = Ae.value.trim().toLowerCase(), L = O.value || [];
      return fe ? L.filter(
        (Be) => {
          var Qe, It;
          return ((Qe = Be.name) == null ? void 0 : Qe.toLowerCase().includes(fe)) || ((It = Be.uuid) == null ? void 0 : It.toLowerCase().includes(fe));
        }
      ) : L;
    }), B = /* @__PURE__ */ He("lastSeen"), oe = /* @__PURE__ */ He("desc");
    function ce(fe) {
      B.value === fe ? oe.value = oe.value === "asc" ? "desc" : "asc" : (B.value = fe, oe.value = fe === "name" ? "asc" : "desc");
    }
    function we(fe) {
      return B.value !== fe ? "↕" : oe.value === "asc" ? "▲" : "▼";
    }
    const Pe = Ge(() => {
      const fe = Ue.value.slice(), L = B.value, Be = oe.value === "asc" ? 1 : -1;
      return fe.sort((Qe, It) => {
        if (L === "name" || L === "uuid") {
          const mn = String(Qe[L] || "").toLowerCase(), qi = String(It[L] || "").toLowerCase();
          return mn < qi ? -Be : mn > qi ? Be : 0;
        }
        return (Number(Qe[L] || 0) - Number(It[L] || 0)) * Be;
      }), fe;
    }), x = [10, 20, 50, 100, 200, 500, 1e3];
    function D() {
      try {
        const fe = Number(localStorage.getItem(Cu));
        if (x.includes(fe)) return fe;
      } catch {
      }
      return 20;
    }
    const U = /* @__PURE__ */ He(D()), z = /* @__PURE__ */ He(1), $ = Ge(
      () => Math.max(1, Math.ceil(Pe.value.length / U.value))
    ), ne = Ge(() => {
      const fe = (z.value - 1) * U.value;
      return Pe.value.slice(fe, fe + U.value);
    }), Me = Ge(
      () => Pe.value.length ? (z.value - 1) * U.value + 1 : 0
    ), me = Ge(
      () => Math.min(Pe.value.length, z.value * U.value)
    );
    An([Ae, B, oe, U], () => {
      z.value = 1;
    }), An(U, (fe) => {
      try {
        localStorage.setItem(Cu, String(fe));
      } catch {
      }
    }), An($, (fe) => {
      z.value > fe && (z.value = fe);
    });
    const re = Ge(() => {
      var fe;
      return ((fe = h.value) == null ? void 0 : fe.extension) || {};
    }), he = Ge(
      () => !!re.value.bedrock || !!re.value.bedrockUsername
    ), Fe = Ge(() => {
      const fe = re.value.playerHomes;
      return fe != null && /^-?\d+$/.test(String(fe)) ? String(fe) : "";
    }), E = Ge(
      () => {
        var fe;
        return (((fe = h.value) == null ? void 0 : fe.nicknames) || []).map((L) => J(L.nickname)).filter(Boolean);
      }
    ), M = Ge(() => {
      const fe = h.value;
      return !fe || !fe.totalPlayMs ? 0 : Math.max(
        0,
        Math.min(
          100,
          Math.round((fe.totalPlayMs - fe.afkMs) / fe.totalPlayMs * 100)
        )
      );
    }), k = Ge(() => {
      var L;
      const fe = Number(((L = h.value) == null ? void 0 : L.totalPlayMs) || 0);
      return Math.max(0, Math.round(fe / 6e4));
    }), _e = Ge(
      () => k.value.toLocaleString("zh-CN")
    ), ue = /* @__PURE__ */ He(""), ve = /* @__PURE__ */ He(!0);
    function Ie(fe) {
      return (fe || "").replace(/[0-9a-fA-F]/g, "*");
    }
    async function Se(fe) {
      if (fe)
        try {
          await navigator.clipboard.writeText(fe), ue.value = fe, setTimeout(() => {
            ue.value === fe && (ue.value = "");
          }, 1500);
        } catch {
        }
    }
    function J(fe) {
      return String(fe ?? "").replace(/§./g, "");
    }
    function I(fe) {
      if (!fe || fe <= 0) return "0 分钟";
      const L = Math.round(fe / 6e4);
      if (L < 60) return `${L} 分钟`;
      const Be = Math.floor(L / 60), Qe = Math.floor(Be / 24);
      return Qe > 0 ? `${Qe} 天 ${Be % 24} 小时` : `${Be} 小时 ${L % 60} 分`.trim();
    }
    function xe(fe) {
      if (!fe) return "—";
      const L = new Date(fe), Be = (Qe) => String(Qe).padStart(2, "0");
      return `${L.getFullYear()}-${Be(L.getMonth() + 1)}-${Be(L.getDate())}`;
    }
    function De(fe) {
      if (!fe) return "";
      const L = new Date(fe), Be = (Qe) => String(Qe).padStart(2, "0");
      return `${Be(L.getHours())}:${Be(L.getMinutes())}`;
    }
    function Ee(fe) {
      if (!fe) return "—";
      const L = Date.now() - fe;
      if (L < 6e4) return "刚刚";
      const Be = Math.floor(L / 6e4);
      if (Be < 60) return `${Be} 分钟前`;
      const Qe = Math.floor(Be / 60);
      if (Qe < 24) return `${Qe} 小时前`;
      const It = Math.floor(Qe / 24);
      return It < 30 ? `${It} 天前` : xe(fe);
    }
    function Ce(fe, L) {
      return L ? Math.max(2, Math.round(fe / L * 100)) : 0;
    }
    function Xe(fe) {
      let L = 0;
      for (let Be = 0; Be < fe.length; Be++) L = (L * 31 + fe.charCodeAt(Be)) % 360;
      return `hsl(${L} 45% 62%)`;
    }
    function et(fe) {
      return fe.includes("nether") ? "hsl(18 55% 55%)" : fe.includes("end") ? "hsl(275 40% 62%)" : "hsl(135 32% 52%)";
    }
    async function F(fe) {
      r.value = "", o.value = !0;
      try {
        const L = await fn.checkAdminUuid(fe);
        i.value = !!(L != null && L.admin);
      } catch {
        i.value = !1;
      }
      if (o.value = !1, Xl.set(fe), i.value) {
        a.value = "", Te();
        const L = String(e.query.name || "").trim();
        L && Oe(L);
      } else
        a.value = fe, ae();
    }
    async function Oe(fe) {
      try {
        const L = await fn.adminSearchPlayers(fe), Be = (L == null ? void 0 : L.players) || [], Qe = fe.toLowerCase(), It = Be.find((mn) => String((mn == null ? void 0 : mn.name) || "").toLowerCase() === Qe) || Be[0];
        if (!(It != null && It.uuid)) return;
        Le(String(It.uuid));
      } catch {
      }
    }
    async function ae() {
      const fe = a.value || t.value;
      if (fe) {
        v.value = !0, _.value = "", w.value = "loading";
        try {
          const L = await fn.getPlayer(fe, t.value);
          h.value = L.profile, m.value = L.join || null, w.value = "ok", p.value = !1, be(fe);
          try {
            const Be = await fn.getBalanceHistory(fe, t.value);
            d.value = Array.isArray(Be == null ? void 0 : Be.history) ? Be.history : [];
          } catch {
            d.value = [], p.value = !0;
          }
          T.value = !1, R.value = !1;
          try {
            const Be = await fn.getBalanceLedger(fe, t.value, 200);
            y.value = Array.isArray(Be == null ? void 0 : Be.entries) ? Be.entries : [], g.value = (Be == null ? void 0 : Be.summary) || {
              income: 0,
              expense: 0,
              net: 0,
              trades: 0
            }, R.value = !!(Be != null && Be.hasData);
          } catch {
            y.value = [], T.value = !0;
          }
        } catch (L) {
          _.value = (L == null ? void 0 : L.message) || "读取失败", h.value = null, w.value = /没有记录/.test(_.value) ? "empty" : "error";
        } finally {
          v.value = !1;
        }
      }
    }
    async function Te() {
      if (t.value) {
        te.value = "loading", ye.value = "";
        try {
          const fe = await fn.getPlayerList(t.value);
          O.value = fe.players || [], te.value = "ok";
        } catch (fe) {
          ye.value = (fe == null ? void 0 : fe.message) || "读取失败", O.value = null, te.value = "error";
        }
      }
    }
    function Le(fe) {
      a.value = fe.toLowerCase(), h.value = null, ae();
    }
    function it() {
      a.value = "", h.value = null, w.value = "ok", Te();
    }
    function lt() {
      ae();
    }
    async function ft() {
      const fe = s.value.trim().toLowerCase();
      !fe || o.value || await F(fe);
    }
    return cr(() => {
      t.value ? F(t.value) : w.value = "loading";
    }), An(t, (fe) => {
      fe && F(fe);
    }), (fe, L) => {
      var Qe, It, mn, qi, Yi, hr;
      const Be = Zr("router-link");
      return ee(), se("div", H0, [
        t.value ? Ve("", !0) : (ee(), se("section", G0, [
          L[18] || (L[18] = b("span", { class: "tape tape-gate" }, null, -1)),
          L[19] || (L[19] = b("h2", null, "查看我的玩家信息", -1)),
          L[20] || (L[20] = b("p", null, " 输入你的游戏 UUID，即可查看个人档案：游玩时长、世界分布、权限组、上线记录 ", -1)),
          b("div", V0, [
            hs(b("input", {
              "onUpdate:modelValue": L[0] || (L[0] = (Re) => s.value = Re),
              class: "gate-input",
              placeholder: "粘贴你的游戏 UUID",
              onKeyup: xd(ft, ["enter"])
            }, null, 544), [
              [Hl, s.value]
            ]),
            b("button", {
              class: "gate-btn",
              disabled: o.value || !s.value.trim(),
              onClick: ft
            }, Z(o.value ? "验证中…" : "查看信息"), 9, W0)
          ]),
          r.value ? (ee(), se("p", j0, Z(r.value), 1)) : Ve("", !0),
          r.value ? (ee(), se("button", {
            key: 1,
            class: "chip small gate-retry",
            onClick: ft
          }, " 重试 ")) : Ve("", !0)
        ])),
        t.value ? (ee(), se("section", X0, [
          b("div", $0, [
            L[21] || (L[21] = b("span", { class: "tape tape-hero" }, null, -1)),
            b("h1", null, Z(u.value), 1),
            b("p", null, Z(f.value), 1)
          ])
        ])) : Ve("", !0),
        t.value ? (ee(), se("section", q0, [
          i.value ? (ee(), se("span", Y0, "管理员 · 可查看全部")) : (ee(), se("span", K0, "个人视角")),
          L[22] || (L[22] = b("span", { class: "toolbar-gap" }, null, -1)),
          c.value ? (ee(), se("button", {
            key: 2,
            class: "chip small",
            onClick: it
          }, " ← 全部玩家 ")) : Ve("", !0),
          w.value === "error" ? (ee(), se("button", {
            key: 3,
            class: "chip small",
            onClick: lt
          }, " 重试 ")) : Ve("", !0)
        ])) : Ve("", !0),
        t.value && l.value === "profile" && w.value === "loading" ? (ee(), se("section", Z0, [...L[23] || (L[23] = [
          b("div", {
            class: "spinner",
            "aria-hidden": "true"
          }, null, -1),
          b("p", { class: "state-msg" }, "正在读取玩家信息…", -1)
        ])])) : t.value && l.value === "profile" && w.value === "empty" ? (ee(), se("section", J0, [...L[24] || (L[24] = [
          b("span", { class: "tape tape-gate" }, null, -1),
          b("h2", null, "Plan 里没有这位玩家", -1),
          b("p", { class: "state-tip" }, [
            Ze(" 玩家信息来自服务器上的 "),
            b("b", null, "Plan"),
            Ze(" 插件。可能的原因：UUID 填错了，或者这个号"),
            b("b", null, "从没上过线"),
            Ze(" （Plan 只会为真正进过服务器的玩家建档）。换个 UUID 试试。 ")
          ], -1)
        ])])) : t.value && l.value === "profile" && w.value === "error" ? (ee(), se("section", Q0, [
          L[25] || (L[25] = b("span", { class: "tape tape-gate" }, null, -1)),
          L[26] || (L[26] = b("h2", null, "玩家信息读取失败", -1)),
          b("p", ex, Z(_.value), 1),
          L[27] || (L[27] = b("p", { class: "state-tip" }, [
            Ze(" 若一直失败， 请联系服主： "),
            b("code", null, "PumpkinVegetable")
          ], -1)),
          b("div", tx, [
            b("button", {
              class: "gate-btn",
              disabled: v.value,
              onClick: lt
            }, Z(v.value ? "重新加载…" : "重新加载"), 9, nx)
          ])
        ])) : t.value && l.value === "profile" && h.value ? (ee(), se(ot, { key: 6 }, [
          b("section", ix, [
            L[29] || (L[29] = b("span", { class: "tape tape-skin" }, null, -1)),
            b("div", {
              class: ut(["sc-art", { "sc-art-click": !!j.value }]),
              title: j.value ? "点击弹窗大图预览 / 下载" : "",
              onClick: L[1] || (L[1] = (Re) => j.value && K())
            }, [
              j.value ? (ee(), Gr(Dd, {
                key: 0,
                "skin-url": j.value.skinUrl,
                model: j.value.model,
                name: h.value.name,
                width: 128,
                height: 168
              }, null, 8, ["skin-url", "model", "name"])) : (ee(), se("div", rx, "🧍")),
              j.value ? (ee(), se("span", ax, "🔍 大图")) : Ve("", !0)
            ], 10, sx),
            b("div", ox, [
              b("h3", null, Z(h.value.name) + " 的皮肤", 1),
              j.value ? (ee(), se("p", lx, Z(N.value), 1)) : (ee(), se("p", cx, "正在读取皮肤…")),
              b("div", ux, [
                j.value ? (ee(), se("button", {
                  key: 0,
                  class: "btn",
                  onClick: K
                }, " 🔍 查看 / 下载皮肤 ")) : Ve("", !0),
                i.value || Y.value ? (ee(), se("button", {
                  key: 1,
                  class: "btn",
                  disabled: X.value,
                  title: Y.value && ((Qe = j.value) == null ? void 0 : Qe.source) === "upload" ? "你已上传自定义皮肤，刷新不会覆盖它" : "重新从来源拉取该玩家的皮肤",
                  onClick: q
                }, Z(X.value ? "更新中…" : "🔄 更新此玩家皮肤"), 9, fx)) : Ve("", !0),
                pt(Be, {
                  class: "btn",
                  to: "/skins"
                }, {
                  default: fs(() => [...L[28] || (L[28] = [
                    Ze("🖼 全服皮肤墙", -1)
                  ])]),
                  _: 1
                })
              ]),
              V.value ? (ee(), se("p", hx, Z(V.value), 1)) : le.value ? (ee(), se("p", dx, Z(le.value), 1)) : Ve("", !0)
            ])
          ]),
          pt(Id, {
            visible: W.value,
            name: h.value.name || "",
            "skin-url": ((It = j.value) == null ? void 0 : It.skinUrl) || "",
            model: ((mn = j.value) == null ? void 0 : mn.model) || "classic",
            source: ((qi = j.value) == null ? void 0 : qi.source) || "none",
            uuid: h.value.uuid,
            me: t.value,
            onClose: ge
          }, null, 8, ["visible", "name", "skin-url", "model", "source", "uuid", "me"]),
          b("section", px, [
            b("div", mx, [
              b("span", {
                class: ut(["avatar skin-avatar", { "skin-avatar-click": !!j.value }]),
                style: $t({ background: Xe(h.value.uuid) }),
                title: j.value ? "点击弹窗查看皮肤" : "",
                onClick: L[2] || (L[2] = (Re) => j.value && K())
              }, [
                j.value ? (ee(), Gr(go, {
                  key: 0,
                  "skin-url": j.value.skinUrl,
                  model: j.value.model,
                  mode: "head",
                  size: 52,
                  alt: h.value.name
                }, null, 8, ["skin-url", "model", "alt"])) : (ee(), se(ot, { key: 1 }, [
                  Ze(Z((h.value.name || "").slice(0, 1).toUpperCase()), 1)
                ], 64))
              ], 14, gx),
              b("div", _x, [
                b("h2", null, [
                  Ze(Z(h.value.name || "") + " ", 1),
                  h.value.opped ? (ee(), se("span", vx, "OP")) : Ve("", !0),
                  h.value.banned ? (ee(), se("span", xx, "已封禁")) : Ve("", !0),
                  i.value && a.value === t.value ? (ee(), se("span", yx, "管理员")) : Ve("", !0),
                  he.value ? (ee(), se("span", Mx, "基岩版")) : Ve("", !0)
                ]),
                b("p", bx, [
                  Ze(" 加入于 " + Z(xe(((Yi = m.value) == null ? void 0 : Yi.first) || h.value.firstJoin || h.value.registered)) + " ", 1),
                  (hr = m.value) != null && hr.rank ? (ee(), se("span", Sx, "第 " + Z(m.value.rank) + " 位", 1)) : Ve("", !0),
                  Ze(" · 最近上线 " + Z(Ee(h.value.lastSeen)) + " ", 1),
                  h.value.avgPing != null ? (ee(), se(ot, { key: 1 }, [
                    Ze(" · 平均延迟 " + Z(h.value.avgPing) + " ms", 1)
                  ], 64)) : Ve("", !0)
                ]),
                i.value ? (ee(), se("p", Ex, [
                  b("code", {
                    class: "pf-uuid",
                    title: h.value.uuid
                  }, Z(ve.value ? Ie(h.value.uuid) : h.value.uuid), 9, Tx),
                  b("button", {
                    class: "pf-eye",
                    type: "button",
                    title: ve.value ? "显示 UUID" : "隐藏 UUID",
                    "aria-label": ve.value ? "显示 UUID" : "隐藏 UUID",
                    onClick: L[3] || (L[3] = (Re) => ve.value = !ve.value)
                  }, [
                    ve.value ? (ee(), se("svg", Rx, [...L[31] || (L[31] = [
                      b("path", { d: "M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" }, null, -1),
                      b("line", {
                        x1: "1",
                        y1: "1",
                        x2: "23",
                        y2: "23"
                      }, null, -1)
                    ])])) : (ee(), se("svg", wx, [...L[30] || (L[30] = [
                      b("path", { d: "M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" }, null, -1),
                      b("circle", {
                        cx: "12",
                        cy: "12",
                        r: "3"
                      }, null, -1)
                    ])]))
                  ], 8, Ax),
                  b("button", {
                    class: "pf-copy",
                    type: "button",
                    onClick: L[4] || (L[4] = (Re) => Se(h.value.uuid))
                  }, Z(ue.value === h.value.uuid ? "已复制" : "复制"), 1)
                ])) : Ve("", !0)
              ])
            ]),
            b("dl", Cx, [
              b("div", Px, [
                L[32] || (L[32] = b("dt", null, "游玩时长", -1)),
                b("dd", Lx, Z(I(h.value.totalPlayMs)), 1)
              ]),
              b("div", Dx, [
                L[33] || (L[33] = b("dt", null, "总时长（分钟）", -1)),
                b("dd", Ix, Z(_e.value), 1)
              ]),
              b("div", Ux, [
                L[34] || (L[34] = b("dt", null, "上线次数", -1)),
                b("dd", Ox, Z(h.value.sessionCount), 1)
              ]),
              b("div", Nx, [
                L[35] || (L[35] = b("dt", null, "平均每次", -1)),
                b("dd", null, Z(I(h.value.avgSessionMs)), 1)
              ]),
              b("div", Fx, [
                L[36] || (L[36] = b("dt", null, "AFK", -1)),
                b("dd", kx, Z(I(h.value.afkMs)), 1)
              ]),
              b("div", Bx, [
                L[37] || (L[37] = b("dt", null, "击杀怪物", -1)),
                b("dd", zx, Z(h.value.mobKills), 1)
              ]),
              b("div", Hx, [
                L[38] || (L[38] = b("dt", null, "死亡", -1)),
                b("dd", Gx, Z(h.value.deaths), 1)
              ]),
              b("div", Vx, [
                L[39] || (L[39] = b("dt", null, "被踢", -1)),
                b("dd", null, Z(h.value.timesKicked), 1)
              ]),
              b("div", Wx, [
                L[40] || (L[40] = b("dt", null, "活跃度", -1)),
                b("dd", null, Z(M.value) + "%", 1)
              ])
            ])
          ]),
          h.value.worlds.length ? (ee(), se("section", jx, [
            L[41] || (L[41] = b("h3", null, "世界时长分布", -1)),
            b("div", Xx, [
              (ee(!0), se(ot, null, zt(h.value.worlds, (Re) => (ee(), se("div", {
                key: Re.key,
                class: "bar-row"
              }, [
                b("span", $x, Z(gi(k0)(Re.key)), 1),
                b("span", qx, [
                  b("span", {
                    class: "bar-fill",
                    style: $t({
                      width: Ce(Re.totalMs, h.value.worldTotalMs) + "%",
                      background: et(Re.key)
                    })
                  }, null, 4)
                ]),
                b("span", Yx, Z(I(Re.totalMs)), 1)
              ]))), 128))
            ])
          ])) : Ve("", !0),
          b("section", Kx, [
            L[54] || (L[54] = b("h3", null, "客户端与身份", -1)),
            b("div", Zx, [
              re.value.version ? (ee(), se("div", Jx, [
                L[42] || (L[42] = b("dt", null, "客户端版本", -1)),
                b("dd", null, Z(re.value.version), 1)
              ])) : Ve("", !0),
              re.value.protocolVersion ? (ee(), se("div", Qx, [
                L[43] || (L[43] = b("dt", null, "协议版本", -1)),
                b("dd", null, Z(re.value.protocolVersion), 1)
              ])) : Ve("", !0),
              re.value.device ? (ee(), se("div", ey, [
                L[44] || (L[44] = b("dt", null, "设备", -1)),
                b("dd", null, Z(re.value.device), 1)
              ])) : Ve("", !0),
              re.value.languageCode ? (ee(), se("div", ty, [
                L[45] || (L[45] = b("dt", null, "语言", -1)),
                b("dd", null, Z(re.value.languageCode), 1)
              ])) : Ve("", !0),
              re.value.bedrockUsername ? (ee(), se("div", ny, [
                L[46] || (L[46] = b("dt", null, "基岩 ID", -1)),
                b("dd", null, Z(re.value.bedrockUsername), 1)
              ])) : Ve("", !0),
              re.value.javaUsername ? (ee(), se("div", iy, [
                L[47] || (L[47] = b("dt", null, "Java 名", -1)),
                b("dd", null, Z(re.value.javaUsername), 1)
              ])) : Ve("", !0),
              Fe.value ? (ee(), se("div", sy, [
                L[48] || (L[48] = b("dt", null, "家园", -1)),
                b("dd", null, Z(Fe.value) + " 个", 1)
              ])) : Ve("", !0),
              re.value.balance ? (ee(), se("div", ry, [
                L[49] || (L[49] = b("dt", null, "南瓜币", -1)),
                b("dd", null, Z(re.value.balance), 1)
              ])) : Ve("", !0),
              re.value.prefix || re.value.suffix ? (ee(), se("div", ay, [
                L[50] || (L[50] = b("dt", null, "前缀/后缀", -1)),
                b("dd", null, Z(J(re.value.prefix || "")) + Z(J(re.value.suffix || "")), 1)
              ])) : Ve("", !0),
              b("div", oy, [
                L[52] || (L[52] = b("dt", null, "状态", -1)),
                b("dd", null, [
                  b("span", {
                    class: ut(re.value.isMuted ? "c-red" : "c-green")
                  }, Z(re.value.isMuted ? "禁言中" : "正常"), 3),
                  L[51] || (L[51] = b("span", { class: "sep" }, "·", -1)),
                  b("span", {
                    class: ut(re.value.isJailed ? "c-red" : "c-green")
                  }, Z(re.value.isJailed ? "关押中" : "自由"), 3)
                ])
              ])
            ]),
            h.value.groups.length ? (ee(), se("div", ly, [
              L[53] || (L[53] = b("span", { class: "group-label" }, "权限组", -1)),
              (ee(!0), se(ot, null, zt(h.value.groups, (Re) => (ee(), se("span", {
                key: Re,
                class: "chip small static"
              }, Z(Re), 1))), 128))
            ])) : Ve("", !0)
          ]),
          b("section", cy, [
            L[55] || (L[55] = b("h3", null, "南瓜币曲线", -1)),
            pt(Qv, {
              points: d.value,
              "asset-name": "南瓜币",
              "empty-text": p.value ? "南瓜币历史接口暂不可用（后端未部署新代码？）" : "暂无历史记录"
            }, null, 8, ["points", "empty-text"]),
            L[56] || (L[56] = b("p", { class: "bc-tip" }, " 分时曲线：橙黄虚线为累计均价，基准线（0%）取首次记录值。余额每次变动时记录一个采样点（每 15 秒检测一次），历史从今日起积累，越往后曲线越完整。 ", -1))
          ]),
          b("section", uy, [
            L[62] || (L[62] = mg('<h3 data-v-4244926c>南瓜币变化明细</h3><p class="ledger-tip" data-v-4244926c> 每笔余额变动按交易类型区分： <span class="ledger-type lt-add" data-v-4244926c>收入</span><span class="ledger-type lt-subtract" data-v-4244926c>支出</span><span class="ledger-type lt-set" data-v-4244926c>校正</span><span class="ledger-type lt-pay" data-v-4244926c>转账</span><span class="ledger-type lt-system" data-v-4244926c>其他</span> 。来源：Essentials 经济日志回填（精确类型）+ 15 秒一次的余额采样（涨记为收入、跌记为支出）。 </p>', 2)),
            b("div", fy, [
              b("div", hy, [
                L[57] || (L[57] = b("span", { class: "ls-label" }, "总收入", -1)),
                b("span", dy, "+" + Z(G(g.value.income)), 1)
              ]),
              b("div", py, [
                L[58] || (L[58] = b("span", { class: "ls-label" }, "总支出", -1)),
                b("span", my, "-" + Z(G(g.value.expense)), 1)
              ]),
              b("div", gy, [
                L[59] || (L[59] = b("span", { class: "ls-label" }, "净变化", -1)),
                b("span", {
                  class: ut([
                    "ls-val",
                    g.value.net > 0 ? "up" : g.value.net < 0 ? "down" : ""
                  ])
                }, Z(g.value.net > 0 ? "+" : "") + Z(G(g.value.net)), 3)
              ]),
              b("div", _y, [
                L[60] || (L[60] = b("span", { class: "ls-label" }, "收支笔数", -1)),
                b("span", vy, Z(g.value.trades), 1)
              ])
            ]),
            T.value ? (ee(), se("div", xy, [...L[61] || (L[61] = [
              b("p", { class: "state-err" }, "南瓜币明细接口暂不可用（后端未部署新代码？）", -1)
            ])])) : y.value.length ? (ee(), se("div", by, [
              (ee(!0), se(ot, null, zt(y.value, (Re, gn) => (ee(), se("div", {
                key: gn,
                class: "ledger-row"
              }, [
                b("span", {
                  class: ut(["ledger-type", A(Re.type).cls])
                }, Z(A(Re.type).label), 3),
                b("span", {
                  class: ut(["ledger-amount", S(Re.amount)])
                }, Z(Re.amount > 0 ? "+" : "") + Z(G(Re.amount)), 3),
                b("span", Sy, "余 " + Z(G(Re.balance)), 1),
                b("span", Ey, Z(xe(Re.t)) + " " + Z(De(Re.t)), 1),
                Re.counterpart ? (ee(), se("span", Ty, "↔ " + Z(Re.counterpart), 1)) : Ve("", !0),
                Re.note ? (ee(), se("span", Ay, "备注：" + Z(Re.note), 1)) : Ve("", !0)
              ]))), 128))
            ])) : (ee(), se("div", yy, [
              b("p", My, Z(R.value ? "暂无变化记录" : "南瓜币还没有发生过变动，明细从第一次收支开始积累"), 1)
            ]))
          ]),
          h.value.sessions.length ? (ee(), se("section", wy, [
            L[63] || (L[63] = b("h3", null, "最近上线", -1)),
            b("div", Ry, [
              (ee(!0), se(ot, null, zt(h.value.sessions, (Re, gn) => (ee(), se("div", {
                key: gn,
                class: "sess-row"
              }, [
                b("span", Cy, Z(xe(Re.start)), 1),
                b("span", Py, Z(De(Re.start)), 1),
                b("span", Ly, Z(I(Re.durationMs)), 1),
                b("span", Dy, [
                  Ze("击杀 " + Z(Re.mobKills) + " · 死亡 " + Z(Re.deaths), 1),
                  Re.afkMs > 0 ? (ee(), se(ot, { key: 0 }, [
                    Ze(" · AFK " + Z(I(Re.afkMs)), 1)
                  ], 64)) : Ve("", !0)
                ])
              ]))), 128))
            ])
          ])) : Ve("", !0),
          h.value.kills.length ? (ee(), se("section", Iy, [
            L[68] || (L[68] = b("h3", null, "最近击杀", -1)),
            b("div", Uy, [
              (ee(!0), se(ot, null, zt(h.value.kills, (Re, gn) => (ee(), se("div", {
                key: gn,
                class: "kill-row"
              }, [
                b("span", Oy, Z(xe(Re.date)) + " " + Z(De(Re.date)), 1),
                Re.victimName ? (ee(), se("span", Ny, [
                  L[64] || (L[64] = Ze("用 ", -1)),
                  b("b", null, Z(Re.weapon), 1),
                  L[65] || (L[65] = Ze(" 击败了 ", -1)),
                  b("b", null, Z(Re.victimName), 1)
                ])) : (ee(), se("span", Fy, [
                  L[66] || (L[66] = Ze("用 ", -1)),
                  b("b", null, Z(Re.weapon), 1),
                  L[67] || (L[67] = Ze(" 完成了一次击败", -1))
                ]))
              ]))), 128))
            ])
          ])) : Ve("", !0),
          h.value.nicknames.length ? (ee(), se("section", ky, [
            L[69] || (L[69] = b("h3", null, "用过的名字", -1)),
            b("div", By, [
              (ee(!0), se(ot, null, zt(E.value, (Re, gn) => (ee(), se("span", {
                key: gn,
                class: "chip small static"
              }, Z(Re), 1))), 128))
            ])
          ])) : Ve("", !0)
        ], 64)) : Ve("", !0),
        t.value && l.value === "list" ? (ee(), se("section", zy, [
          pt(Ec, {
            active: "list",
            admin: i.value
          }, null, 8, ["admin"]),
          b("div", Hy, [
            b("h3", null, [
              L[70] || (L[70] = Ze(" 全部玩家 ", -1)),
              O.value ? (ee(), se("span", Gy, Z(O.value.length), 1)) : Ve("", !0)
            ]),
            b("div", Vy, [
              hs(b("select", {
                "onUpdate:modelValue": L[5] || (L[5] = (Re) => U.value = Re),
                class: "plist-size",
                title: "每页显示人数",
                "aria-label": "每页显示人数"
              }, [
                (ee(), se(ot, null, zt(x, (Re) => b("option", {
                  key: Re,
                  value: Re
                }, Z(Re) + " 人/页 ", 9, Wy)), 64))
              ], 512), [
                [
                  Zg,
                  U.value,
                  void 0,
                  { number: !0 }
                ]
              ]),
              hs(b("input", {
                "onUpdate:modelValue": L[6] || (L[6] = (Re) => Ae.value = Re),
                class: "plist-filter",
                placeholder: "搜索玩家名字"
              }, null, 512), [
                [Hl, Ae.value]
              ])
            ])
          ]),
          b("div", null, [
            te.value === "loading" ? (ee(), se("div", jy, [...L[71] || (L[71] = [
              b("div", {
                class: "spinner",
                "aria-hidden": "true"
              }, null, -1),
              b("p", { class: "state-msg" }, "正在读取玩家列表…", -1)
            ])])) : te.value === "error" ? (ee(), se("div", Xy, [
              b("p", $y, Z(ye.value), 1),
              b("button", {
                class: "chip small",
                onClick: Te
              }, "重试")
            ])) : Ue.value.length ? (ee(), se("div", Yy, [
              b("div", Ky, [
                L[80] || (L[80] = b("span", { class: "ph-no" }, "#", -1)),
                L[81] || (L[81] = b("span", { class: "ph-spacer" }, null, -1)),
                b("button", {
                  class: ut(["ph-cell", { active: B.value === "name" }]),
                  onClick: L[7] || (L[7] = (Re) => ce("name"))
                }, [
                  L[73] || (L[73] = Ze(" 玩家", -1)),
                  b("span", {
                    class: ut(["ph-arrow", { active: B.value === "name" }])
                  }, Z(we("name")), 3)
                ], 2),
                b("button", {
                  class: ut(["ph-cell ph-hide-mobile", { active: B.value === "uuid" }]),
                  onClick: L[8] || (L[8] = (Re) => ce("uuid"))
                }, [
                  L[74] || (L[74] = Ze(" UUID", -1)),
                  b("span", {
                    class: ut(["ph-arrow", { active: B.value === "uuid" }])
                  }, Z(we("uuid")), 3)
                ], 2),
                b("button", {
                  class: ut(["ph-cell ph-hide-mobile", { active: B.value === "totalPlayMs" }]),
                  onClick: L[9] || (L[9] = (Re) => ce("totalPlayMs"))
                }, [
                  L[75] || (L[75] = Ze(" 游玩时长", -1)),
                  b("span", {
                    class: ut(["ph-arrow", { active: B.value === "totalPlayMs" }])
                  }, Z(we("totalPlayMs")), 3)
                ], 2),
                b("button", {
                  class: ut(["ph-cell ph-hide-mobile", { active: B.value === "sessionCount" }]),
                  onClick: L[10] || (L[10] = (Re) => ce("sessionCount"))
                }, [
                  L[76] || (L[76] = Ze(" 上线次数", -1)),
                  b("span", {
                    class: ut(["ph-arrow", { active: B.value === "sessionCount" }])
                  }, Z(we("sessionCount")), 3)
                ], 2),
                b("button", {
                  class: ut(["ph-cell ph-hide-mobile", { active: B.value === "lastSeen" }]),
                  onClick: L[11] || (L[11] = (Re) => ce("lastSeen"))
                }, [
                  L[77] || (L[77] = Ze(" 最近上线", -1)),
                  b("span", {
                    class: ut(["ph-arrow", { active: B.value === "lastSeen" }])
                  }, Z(we("lastSeen")), 3)
                ], 2),
                b("button", {
                  class: ut(["ph-cell ph-hide-mobile", { active: B.value === "joinFirst" }]),
                  onClick: L[12] || (L[12] = (Re) => ce("joinFirst"))
                }, [
                  L[78] || (L[78] = Ze(" 加入时间", -1)),
                  b("span", {
                    class: ut(["ph-arrow", { active: B.value === "joinFirst" }])
                  }, Z(we("joinFirst")), 3)
                ], 2),
                b("button", {
                  class: ut(["ph-cell ph-hide-mobile", { active: B.value === "balance" }]),
                  onClick: L[13] || (L[13] = (Re) => ce("balance"))
                }, [
                  L[79] || (L[79] = Ze(" 南瓜币", -1)),
                  b("span", {
                    class: ut(["ph-arrow", { active: B.value === "balance" }])
                  }, Z(we("balance")), 3)
                ], 2),
                L[82] || (L[82] = b("span", { class: "ph-spacer" }, null, -1))
              ]),
              (ee(!0), se(ot, null, zt(ne.value, (Re, gn) => (ee(), se("button", {
                key: Re.uuid,
                class: "plist-row",
                onClick: (So) => Le(Re.uuid)
              }, [
                b("span", Jy, Z((z.value - 1) * U.value + gn + 1), 1),
                b("span", {
                  class: "avatar sm",
                  style: $t({ background: Xe(Re.uuid) })
                }, Z((Re.name || "").slice(0, 1).toUpperCase()), 5),
                b("span", Qy, [
                  Ze(Z(Re.name) + " ", 1),
                  Re.opped ? (ee(), se("span", eM, "OP")) : Ve("", !0),
                  Re.banned ? (ee(), se("span", tM, "已封禁")) : Ve("", !0)
                ]),
                b("span", {
                  class: "pr-stat pr-uuid ph-hide-mobile",
                  title: Re.uuid,
                  onClick: Xs((So) => Se(Re.uuid), ["stop"])
                }, Z(Re.uuid), 9, nM),
                b("span", iM, Z(I(Re.totalPlayMs)), 1),
                b("span", sM, Z(Re.sessionCount) + " 次", 1),
                b("span", rM, Z(Ee(Re.lastSeen)), 1),
                b("span", {
                  class: "pr-stat ph-hide-mobile",
                  title: Re.joinSource === "snapshot" ? "取自服务端首次进服记录" : "取自 Plan 注册时间"
                }, [
                  Ze(Z(xe(Re.joinFirst || 0)) + " ", 1),
                  Re.joinRank ? (ee(), se("span", oM, "#" + Z(Re.joinRank), 1)) : Ve("", !0)
                ], 8, aM),
                b("span", lM, Z(Re.balance != null ? Number(Re.balance).toLocaleString("zh-CN") : "—"), 1),
                L[83] || (L[83] = b("span", { class: "pr-arrow" }, "→", -1))
              ], 8, Zy))), 128))
            ])) : (ee(), se("div", qy, [...L[72] || (L[72] = [
              b("p", { class: "state-msg" }, "没有匹配的玩家", -1)
            ])])),
            Ue.value.length ? (ee(), se("div", cM, [
              b("span", uM, " 第 " + Z(Me.value) + "–" + Z(me.value) + " 名 · 共 " + Z(Ue.value.length) + " 人 ", 1),
              b("div", fM, [
                b("button", {
                  class: "chip small",
                  disabled: z.value <= 1,
                  title: "首页",
                  onClick: L[14] || (L[14] = (Re) => z.value = 1)
                }, " « ", 8, hM),
                b("button", {
                  class: "chip small",
                  disabled: z.value <= 1,
                  onClick: L[15] || (L[15] = (Re) => z.value -= 1)
                }, " ‹ 上一页 ", 8, dM),
                b("span", pM, Z(z.value) + " / " + Z($.value), 1),
                b("button", {
                  class: "chip small",
                  disabled: z.value >= $.value,
                  onClick: L[16] || (L[16] = (Re) => z.value += 1)
                }, " 下一页 › ", 8, mM),
                b("button", {
                  class: "chip small",
                  disabled: z.value >= $.value,
                  title: "末页",
                  onClick: L[17] || (L[17] = (Re) => z.value = $.value)
                }, " » ", 8, gM)
              ])
            ])) : Ve("", !0)
          ])
        ])) : Ve("", !0)
      ]);
    };
  }
}), vM = /* @__PURE__ */ wi(_M, [["__scopeId", "data-v-4244926c"]]), xM = /* @__PURE__ */ Object.freeze(/* @__PURE__ */ Object.defineProperty({
  __proto__: null,
  default: vM
}, Symbol.toStringTag, { value: "Module" })), yM = { class: "container" }, MM = { class: "sk-panel" }, bM = { class: "stats" }, SM = { class: "stat" }, EM = { class: "c-yellow" }, TM = { class: "stat" }, AM = { class: "c-green" }, wM = { class: "stat" }, RM = { class: "c-pink" }, CM = { class: "stat" }, PM = { class: "c-blue" }, LM = { class: "stat" }, DM = { class: "c-purple" }, IM = { class: "toolbar" }, UM = { class: "chk" }, OM = ["disabled"], NM = {
  key: 0,
  class: "sync-tip"
}, FM = {
  key: 1,
  class: "muted"
}, kM = {
  key: 2,
  class: "empty"
}, BM = {
  key: 3,
  class: "skin-grid"
}, zM = ["onClick"], HM = { class: "scard-art" }, GM = ["title"], VM = { class: "scard-foot" }, WM = ["title"], jM = /* @__PURE__ */ Zn({
  __name: "Skins",
  setup(n) {
    const e = /* @__PURE__ */ He([]), t = /* @__PURE__ */ He(0), i = /* @__PURE__ */ He(0), s = /* @__PURE__ */ He(0), r = /* @__PURE__ */ He(0), o = /* @__PURE__ */ He(!1), a = /* @__PURE__ */ He(""), l = /* @__PURE__ */ He(!1), c = /* @__PURE__ */ He(null), u = /* @__PURE__ */ He(!1), f = Ge(
      () => e.value.filter((y) => y.source === "upload").length
    ), h = Ge(() => {
      const y = a.value.trim().toLowerCase();
      return e.value.filter((g) => l.value && g.source === "none" ? !1 : !y || g.name.toLowerCase().includes(y));
    });
    function m(y) {
      return y === "upload" ? "自定义" : y === "bedrock" ? "基岩" : y === "auto" ? "正版" : "默认";
    }
    function v(y) {
      return { path: "/players", query: { name: y } };
    }
    async function _() {
      o.value = !0;
      try {
        const y = await fn.getSkins();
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
    return cr(async () => {
      try {
        await nr.refresh();
      } catch {
      }
      u.value = nr.loggedIn, _();
    }), (y, g) => {
      var R, P, A, G, S;
      const T = Zr("router-link");
      return ee(), se("div", yM, [
        pt(Ec, {
          active: "skins",
          admin: u.value
        }, null, 8, ["admin"]),
        b("section", MM, [
          g[8] || (g[8] = b("span", {
            class: "tape tape--yellow",
            "aria-hidden": "true"
          }, null, -1)),
          g[9] || (g[9] = b("div", { class: "sk-panel-main" }, [
            b("h1", { class: "sk-title" }, "玩家皮肤墙"),
            b("p", { class: "sk-sub" }, "服里每个人的方块脸，一张墙贴完")
          ], -1)),
          b("dl", bM, [
            b("div", SM, [
              g[3] || (g[3] = b("dt", null, "玩家", -1)),
              b("dd", EM, Z(t.value), 1)
            ]),
            b("div", TM, [
              g[4] || (g[4] = b("dt", null, "真皮肤", -1)),
              b("dd", AM, Z(i.value), 1)
            ]),
            b("div", wM, [
              g[5] || (g[5] = b("dt", null, "自定义", -1)),
              b("dd", RM, Z(f.value), 1)
            ]),
            b("div", CM, [
              g[6] || (g[6] = b("dt", null, "默认", -1)),
              b("dd", PM, Z(Math.max(0, t.value - i.value)), 1)
            ]),
            b("div", LM, [
              g[7] || (g[7] = b("dt", null, "皮肤总数", -1)),
              b("dd", DM, Z(r.value), 1)
            ])
          ])
        ]),
        b("div", IM, [
          hs(b("input", {
            "onUpdate:modelValue": g[0] || (g[0] = (w) => a.value = w),
            class: "input",
            placeholder: "搜索玩家名…",
            onKeyup: xd((w) => {
            }, ["enter"])
          }, null, 544), [
            [Hl, a.value]
          ]),
          b("label", UM, [
            hs(b("input", {
              type: "checkbox",
              "onUpdate:modelValue": g[1] || (g[1] = (w) => l.value = w)
            }, null, 512), [
              [Kg, l.value]
            ]),
            g[10] || (g[10] = Ze(" 只看有真皮肤的 ", -1))
          ]),
          g[11] || (g[11] = b("span", { class: "toolbar-gap" }, null, -1)),
          b("button", {
            class: "btn",
            disabled: o.value,
            onClick: _
          }, Z(o.value ? "读取中…" : "刷新"), 9, OM)
        ]),
        !o.value && s.value ? (ee(), se("p", NM, " 💾 还有 " + Z(s.value) + " 位玩家没进本地皮肤库，冷启动后会分批补上；已入库的皮肤由每天 8:00 统一检查更新 ", 1)) : Ve("", !0),
        o.value ? (ee(), se("p", FM, "加载中…")) : h.value.length ? (ee(), se("div", BM, [
          (ee(!0), se(ot, null, zt(h.value, (w) => (ee(), se("article", {
            key: w.name,
            class: "scard",
            onClick: (j) => d(w)
          }, [
            b("div", HM, [
              pt(go, {
                "skin-url": w.skinUrl,
                model: w.model,
                size: 64,
                alt: w.name
              }, null, 8, ["skin-url", "model", "alt"]),
              (w.count || 0) > 1 ? (ee(), se("span", {
                key: 0,
                class: ut(["scard-count", w.source]),
                title: `累计 ${w.count} 张皮肤（含历史版本）`
              }, Z(w.count), 11, GM)) : Ve("", !0)
            ]),
            b("div", VM, [
              u.value ? (ee(), Gr(T, {
                key: 0,
                class: "scard-name link",
                to: v(w.name),
                title: `前往 ${w.name} 的玩家主页`,
                onClick: g[2] || (g[2] = Xs(() => {
                }, ["stop"]))
              }, {
                default: fs(() => [
                  Ze(Z(w.name), 1)
                ]),
                _: 2
              }, 1032, ["to", "title"])) : (ee(), se("b", {
                key: 1,
                class: "scard-name",
                title: w.name
              }, Z(w.name), 9, WM)),
              b("span", {
                class: ut(["tag", w.source])
              }, Z(m(w.source)), 3)
            ])
          ], 8, zM))), 128))
        ])) : (ee(), se("div", kM, "没有匹配的玩家皮肤。")),
        pt(Id, {
          visible: !!c.value,
          name: ((R = c.value) == null ? void 0 : R.name) || "",
          "skin-url": ((P = c.value) == null ? void 0 : P.skinUrl) || "",
          model: ((A = c.value) == null ? void 0 : A.model) || "classic",
          source: ((G = c.value) == null ? void 0 : G.source) || "none",
          "history-key": ((S = c.value) == null ? void 0 : S.key) || "",
          "show-player-link": u.value,
          onClose: p
        }, null, 8, ["visible", "name", "skin-url", "model", "source", "history-key", "show-player-link"])
      ]);
    };
  }
}), XM = /* @__PURE__ */ wi(jM, [["__scopeId", "data-v-5dfa90df"]]), $M = /* @__PURE__ */ Object.freeze(/* @__PURE__ */ Object.defineProperty({
  __proto__: null,
  default: XM
}, Symbol.toStringTag, { value: "Module" })), qM = { class: "container" }, YM = { class: "card ja-hero" }, KM = {
  key: 0,
  class: "ja-stats"
}, ZM = {
  key: 1,
  class: "ja-note"
}, JM = {
  key: 0,
  class: "card ja-state"
}, QM = {
  key: 1,
  class: "card ja-state ja-err"
}, eb = { class: "card ja-card" }, tb = { class: "bars" }, nb = { class: "bar-val" }, ib = { class: "bar-stack" }, sb = { class: "bar-lab" }, rb = { class: "ja-foot" }, ab = { class: "card ja-card" }, ob = { class: "hours" }, lb = ["title"], cb = {
  key: 0,
  class: "hour-lab"
}, ub = { class: "card ja-card" }, fb = { class: "ja-hint" }, hb = { class: "rlab" }, db = { class: "rtrack" }, pb = { class: "rval" }, mb = { class: "card ja-card" }, gb = { class: "ja-table" }, _b = { class: "card ja-card" }, vb = { class: "ja-table" }, xb = /* @__PURE__ */ Zn({
  __name: "JoinAnalysis",
  setup(n) {
    const e = /* @__PURE__ */ He(!1), t = /* @__PURE__ */ He(!0), i = /* @__PURE__ */ He(""), s = /* @__PURE__ */ He(null);
    cr(async () => {
      try {
        await nr.refresh();
      } catch {
      }
      e.value = nr.loggedIn;
      try {
        s.value = await fn.getJoinOverview();
      } catch (_) {
        i.value = (_ == null ? void 0 : _.message) || "加入时间数据读取失败";
      } finally {
        t.value = !1;
      }
    });
    const r = Ge(() => {
      var _;
      return Math.max(1, ...(((_ = s.value) == null ? void 0 : _.monthly) || []).map((d) => d.real + d.bots));
    }), o = Ge(() => {
      var _;
      return Math.max(1, ...((_ = s.value) == null ? void 0 : _.hourly) || [1]);
    }), a = Ge(() => {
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
    function v(_) {
      if (!_) return "—";
      const d = new Date(_), p = (y) => String(y).padStart(2, "0");
      return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
    }
    return (_, d) => {
      var p;
      return ee(), se("div", qM, [
        pt(Ec, {
          active: "join",
          admin: e.value
        }, null, 8, ["admin"]),
        b("section", YM, [
          d[5] || (d[5] = b("h1", null, "玩家加入时间", -1)),
          d[6] || (d[6] = b("p", { class: "ja-sub" }, " 从服务端首次进服记录算起，看看谁来过、什么时候来、留下了多久 ", -1)),
          s.value ? (ee(), se("dl", KM, [
            b("div", null, [
              d[0] || (d[0] = b("dt", null, "开服天数", -1)),
              b("dd", null, Z(s.value.serverDays) + " 天", 1)
            ]),
            b("div", null, [
              d[1] || (d[1] = b("dt", null, "累计玩家", -1)),
              b("dd", null, Z(h(s.value.totalPlayers)) + " 人", 1)
            ]),
            b("div", null, [
              d[2] || (d[2] = b("dt", null, "本月新增", -1)),
              b("dd", null, Z(h(s.value.thisMonth)) + " 人", 1)
            ]),
            b("div", null, [
              d[3] || (d[3] = b("dt", null, "累计时长", -1)),
              b("dd", null, Z(h(Math.round(s.value.stats.totalHours))) + " h", 1)
            ])
          ])) : Ve("", !0),
          s.value ? (ee(), se("p", ZM, [
            Ze(" 开服于 " + Z(v(s.value.openedAt)) + "　·　历史玩家取 playerdata 的 firstPlayed， 之后有 ", 1),
            b("strong", null, Z(s.value.liveNew), 1),
            d[4] || (d[4] = Ze(" 位新玩家由 Plan 自动补齐 ", -1))
          ])) : Ve("", !0)
        ]),
        t.value ? (ee(), se("div", JM, "正在读取加入时间数据…")) : i.value ? (ee(), se("div", QM, Z(i.value), 1)) : s.value ? (ee(), se(ot, { key: 2 }, [
          b("section", eb, [
            d[7] || (d[7] = b("h2", null, "每月新增玩家", -1)),
            d[8] || (d[8] = b("p", { class: "ja-hint" }, "绿色为真人，橙色是同期识别出的压测号 / 测试小号；柱顶数字为真人新增。", -1)),
            b("div", tb, [
              (ee(!0), se(ot, null, zt(s.value.monthly, (y) => (ee(), se("div", {
                key: y.month,
                class: "bar-col"
              }, [
                b("span", nb, Z(y.real), 1),
                b("div", ib, [
                  b("i", {
                    class: "bar bots",
                    style: $t({ height: l(y.bots) })
                  }, null, 4),
                  b("i", {
                    class: "bar real",
                    style: $t({ height: l(y.real) })
                  }, null, 4)
                ]),
                b("span", sb, Z(y.month.slice(5)) + "月", 1)
              ]))), 128))
            ]),
            b("p", rb, "累计 " + Z((p = s.value.monthly[s.value.monthly.length - 1]) == null ? void 0 : p.cumulative) + " 人", 1)
          ]),
          b("section", ab, [
            d[9] || (d[9] = b("h2", null, "大家第一次进来是几点", -1)),
            d[10] || (d[10] = b("p", { class: "ja-hint" }, "19 点和 23 点是双高峰，放学下班后与睡前是拉新的黄金时段。", -1)),
            b("div", ob, [
              (ee(!0), se(ot, null, zt(s.value.hourly, (y, g) => (ee(), se("div", {
                key: g,
                class: "hour-col",
                title: `${g} 点 · ${y} 人`
              }, [
                b("i", {
                  class: ut(["hour-bar", { peak: y >= o.value * 0.7 }]),
                  style: $t({ height: c(y) })
                }, null, 6),
                g % 3 === 0 ? (ee(), se("span", cb, Z(g), 1)) : Ve("", !0)
              ], 8, lb))), 128))
            ])
          ]),
          b("section", ub, [
            d[11] || (d[11] = b("h2", null, "留存结构", -1)),
            b("p", fb, " 按累计游玩时长分层。" + Z(s.value.stats.core) + " 位核心玩家（≥50 h）撑起了绝大部分在线时长。 ", 1),
            (ee(!0), se(ot, null, zt(s.value.retention, (y) => (ee(), se("div", {
              key: y.label,
              class: "rrow"
            }, [
              b("span", hb, Z(y.label), 1),
              b("span", db, [
                b("i", {
                  style: $t({ width: u(y.count) })
                }, null, 4)
              ]),
              b("span", pb, Z(y.count) + " 人", 1)
            ]))), 128))
          ]),
          b("section", mb, [
            d[13] || (d[13] = b("h2", null, "各月来的人现在还在吗", -1)),
            d[14] || (d[14] = b("p", { class: "ja-hint" }, "「30 天存活」= 最近 30 天内登录过；「玩够 5h」= 真正上过手。", -1)),
            b("table", gb, [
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
                (ee(!0), se(ot, null, zt(s.value.cohort, (y) => (ee(), se("tr", {
                  key: y.month
                }, [
                  b("td", null, Z(y.month), 1),
                  b("td", null, Z(y.total), 1),
                  b("td", null, Z(y.alive30), 1),
                  b("td", null, Z(f(y.alive30, y.total)) + "%", 1),
                  b("td", null, Z(y.engaged), 1),
                  b("td", null, Z(f(y.engaged, y.total)) + "%", 1)
                ]))), 128))
              ])
            ])
          ]),
          b("section", _b, [
            d[16] || (d[16] = b("h2", null, "最早加入的 20 位", -1)),
            b("table", vb, [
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
                (ee(!0), se(ot, null, zt(s.value.elders, (y, g) => (ee(), se("tr", {
                  key: y.name + g
                }, [
                  b("td", null, Z(g + 1), 1),
                  b("td", null, Z(y.name), 1),
                  b("td", null, Z(v(y.first)), 1),
                  b("td", null, Z(m(y.geo)), 1),
                  b("td", null, Z(h(Math.round(y.playHours))) + " h", 1)
                ]))), 128))
              ])
            ]),
            d[17] || (d[17] = b("p", { class: "ja-foot ja-source" }, [
              Ze(" 数据来源：服务端 "),
              b("code", null, "world/players/data/*.dat"),
              Ze(" 的 "),
              b("code", null, "bukkit.firstPlayed"),
              Ze("； 同一人的多个 UUID 已归并，压测号与测试小号不计入元老编号。 ")
            ], -1))
          ])
        ], 64)) : Ve("", !0)
      ]);
    };
  }
}), yb = /* @__PURE__ */ wi(xb, [["__scopeId", "data-v-802ccb87"]]), Mb = /* @__PURE__ */ Object.freeze(/* @__PURE__ */ Object.defineProperty({
  __proto__: null,
  default: yb
}, Symbol.toStringTag, { value: "Module" }));
/**
 * @license
 * Copyright 2010-2023 Three.js Authors
 * SPDX-License-Identifier: MIT
 */
const Tc = "156", Ms = { ROTATE: 0, DOLLY: 1, PAN: 2 }, bs = { ROTATE: 0, PAN: 1, DOLLY_PAN: 2, DOLLY_ROTATE: 3 }, bb = 0, Pu = 1, Sb = 2, Ud = 1, Eb = 2, li = 3, Yn = 0, on = 1, En = 2, _i = 0, Ks = 1, Lu = 2, Du = 3, Iu = 4, Tb = 5, js = 100, Ab = 101, wb = 102, Uu = 103, Ou = 104, Rb = 200, Cb = 201, Pb = 202, Lb = 203, Od = 204, Nd = 205, Db = 206, Ib = 207, Ub = 208, Ob = 209, Nb = 210, Fb = 0, kb = 1, Bb = 2, $l = 3, zb = 4, Hb = 5, Gb = 6, Vb = 7, Fd = 0, Wb = 1, jb = 2, Vi = 0, Xb = 1, $b = 2, qb = 3, Yb = 4, Kb = 5, kd = 300, ir = 301, sr = 302, Za = 303, ql = 304, _o = 306, Yl = 1e3, Dn = 1001, Kl = 1002, St = 1003, Nu = 1004, Yo = 1005, bn = 1006, Zb = 1007, $r = 1008, Wi = 1009, Jb = 1010, Qb = 1011, Ac = 1012, Bd = 1013, Bi = 1014, pi = 1015, rr = 1016, zd = 1017, Hd = 1018, ps = 1020, eS = 1021, In = 1023, tS = 1024, nS = 1025, ms = 1026, ar = 1027, iS = 1028, Gd = 1029, sS = 1030, Vd = 1031, Wd = 1033, Ko = 33776, Zo = 33777, Jo = 33778, Qo = 33779, Fu = 35840, ku = 35841, Bu = 35842, zu = 35843, rS = 36196, Hu = 37492, Gu = 37496, Vu = 37808, Wu = 37809, ju = 37810, Xu = 37811, $u = 37812, qu = 37813, Yu = 37814, Ku = 37815, Zu = 37816, Ju = 37817, Qu = 37818, ef = 37819, tf = 37820, nf = 37821, el = 36492, sf = 36494, rf = 36495, aS = 36283, af = 36284, of = 36285, lf = 36286, jd = 3e3, gs = 3001, oS = 3200, lS = 3201, Xd = 0, cS = 1, _s = "", Mt = "srgb", Kn = "srgb-linear", vo = "display-p3", tl = 7680, uS = 519, fS = 512, hS = 513, dS = 514, pS = 515, mS = 516, gS = 517, _S = 518, vS = 519, Zl = 35044, cf = "300 es", Jl = 1035, mi = 2e3, Ja = 2001;
class vs {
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
const Vt = ["00", "01", "02", "03", "04", "05", "06", "07", "08", "09", "0a", "0b", "0c", "0d", "0e", "0f", "10", "11", "12", "13", "14", "15", "16", "17", "18", "19", "1a", "1b", "1c", "1d", "1e", "1f", "20", "21", "22", "23", "24", "25", "26", "27", "28", "29", "2a", "2b", "2c", "2d", "2e", "2f", "30", "31", "32", "33", "34", "35", "36", "37", "38", "39", "3a", "3b", "3c", "3d", "3e", "3f", "40", "41", "42", "43", "44", "45", "46", "47", "48", "49", "4a", "4b", "4c", "4d", "4e", "4f", "50", "51", "52", "53", "54", "55", "56", "57", "58", "59", "5a", "5b", "5c", "5d", "5e", "5f", "60", "61", "62", "63", "64", "65", "66", "67", "68", "69", "6a", "6b", "6c", "6d", "6e", "6f", "70", "71", "72", "73", "74", "75", "76", "77", "78", "79", "7a", "7b", "7c", "7d", "7e", "7f", "80", "81", "82", "83", "84", "85", "86", "87", "88", "89", "8a", "8b", "8c", "8d", "8e", "8f", "90", "91", "92", "93", "94", "95", "96", "97", "98", "99", "9a", "9b", "9c", "9d", "9e", "9f", "a0", "a1", "a2", "a3", "a4", "a5", "a6", "a7", "a8", "a9", "aa", "ab", "ac", "ad", "ae", "af", "b0", "b1", "b2", "b3", "b4", "b5", "b6", "b7", "b8", "b9", "ba", "bb", "bc", "bd", "be", "bf", "c0", "c1", "c2", "c3", "c4", "c5", "c6", "c7", "c8", "c9", "ca", "cb", "cc", "cd", "ce", "cf", "d0", "d1", "d2", "d3", "d4", "d5", "d6", "d7", "d8", "d9", "da", "db", "dc", "dd", "de", "df", "e0", "e1", "e2", "e3", "e4", "e5", "e6", "e7", "e8", "e9", "ea", "eb", "ec", "ed", "ee", "ef", "f0", "f1", "f2", "f3", "f4", "f5", "f6", "f7", "f8", "f9", "fa", "fb", "fc", "fd", "fe", "ff"], Fa = Math.PI / 180, Ql = 180 / Math.PI;
function ji() {
  const n = Math.random() * 4294967295 | 0, e = Math.random() * 4294967295 | 0, t = Math.random() * 4294967295 | 0, i = Math.random() * 4294967295 | 0;
  return (Vt[n & 255] + Vt[n >> 8 & 255] + Vt[n >> 16 & 255] + Vt[n >> 24 & 255] + "-" + Vt[e & 255] + Vt[e >> 8 & 255] + "-" + Vt[e >> 16 & 15 | 64] + Vt[e >> 24 & 255] + "-" + Vt[t & 63 | 128] + Vt[t >> 8 & 255] + "-" + Vt[t >> 16 & 255] + Vt[t >> 24 & 255] + Vt[i & 255] + Vt[i >> 8 & 255] + Vt[i >> 16 & 255] + Vt[i >> 24 & 255]).toLowerCase();
}
function sn(n, e, t) {
  return Math.max(e, Math.min(t, n));
}
function xS(n, e) {
  return (n % e + e) % e;
}
function nl(n, e, t) {
  return (1 - t) * n + t * e;
}
function uf(n) {
  return (n & n - 1) === 0 && n !== 0;
}
function ec(n) {
  return Math.pow(2, Math.floor(Math.log(n) / Math.LN2));
}
function di(n, e) {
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
function gt(n, e) {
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
const yS = {
  DEG2RAD: Fa
};
class We {
  constructor(e = 0, t = 0) {
    We.prototype.isVector2 = !0, this.x = e, this.y = t;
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
    return Math.acos(sn(i, -1, 1));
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
class st {
  constructor(e, t, i, s, r, o, a, l, c) {
    st.prototype.isMatrix3 = !0, this.elements = [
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
    const i = e.elements, s = t.elements, r = this.elements, o = i[0], a = i[3], l = i[6], c = i[1], u = i[4], f = i[7], h = i[2], m = i[5], v = i[8], _ = s[0], d = s[3], p = s[6], y = s[1], g = s[4], T = s[7], R = s[2], P = s[5], A = s[8];
    return r[0] = o * _ + a * y + l * R, r[3] = o * d + a * g + l * P, r[6] = o * p + a * T + l * A, r[1] = c * _ + u * y + f * R, r[4] = c * d + u * g + f * P, r[7] = c * p + u * T + f * A, r[2] = h * _ + m * y + v * R, r[5] = h * d + m * g + v * P, r[8] = h * p + m * T + v * A, this;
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
    const e = this.elements, t = e[0], i = e[1], s = e[2], r = e[3], o = e[4], a = e[5], l = e[6], c = e[7], u = e[8], f = u * o - a * c, h = a * l - u * r, m = c * r - o * l, v = t * f + i * h + s * m;
    if (v === 0) return this.set(0, 0, 0, 0, 0, 0, 0, 0, 0);
    const _ = 1 / v;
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
    return this.premultiply(il.makeScale(e, t)), this;
  }
  rotate(e) {
    return this.premultiply(il.makeRotation(-e)), this;
  }
  translate(e, t) {
    return this.premultiply(il.makeTranslation(e, t)), this;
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
const il = /* @__PURE__ */ new st();
function $d(n) {
  for (let e = n.length - 1; e >= 0; --e)
    if (n[e] >= 65535) return !0;
  return !1;
}
function Qa(n) {
  return document.createElementNS("http://www.w3.org/1999/xhtml", n);
}
function MS() {
  const n = Qa("canvas");
  return n.style.display = "block", n;
}
const ff = {};
function Fr(n) {
  n in ff || (ff[n] = !0, console.warn(n));
}
function Zs(n) {
  return n < 0.04045 ? n * 0.0773993808 : Math.pow(n * 0.9478672986 + 0.0521327014, 2.4);
}
function sl(n) {
  return n < 31308e-7 ? n * 12.92 : 1.055 * Math.pow(n, 0.41666) - 0.055;
}
const bS = /* @__PURE__ */ new st().fromArray([
  0.8224621,
  0.0331941,
  0.0170827,
  0.177538,
  0.9668058,
  0.0723974,
  -1e-7,
  1e-7,
  0.9105199
]), SS = /* @__PURE__ */ new st().fromArray([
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
function ES(n) {
  return n.convertSRGBToLinear().applyMatrix3(SS);
}
function TS(n) {
  return n.applyMatrix3(bS).convertLinearToSRGB();
}
const AS = {
  [Kn]: (n) => n,
  [Mt]: (n) => n.convertSRGBToLinear(),
  [vo]: ES
}, wS = {
  [Kn]: (n) => n,
  [Mt]: (n) => n.convertLinearToSRGB(),
  [vo]: TS
}, Mn = {
  enabled: !0,
  get legacyMode() {
    return console.warn("THREE.ColorManagement: .legacyMode=false renamed to .enabled=true in r150."), !this.enabled;
  },
  set legacyMode(n) {
    console.warn("THREE.ColorManagement: .legacyMode=false renamed to .enabled=true in r150."), this.enabled = !n;
  },
  get workingColorSpace() {
    return Kn;
  },
  set workingColorSpace(n) {
    console.warn("THREE.ColorManagement: .workingColorSpace is readonly.");
  },
  convert: function(n, e, t) {
    if (this.enabled === !1 || e === t || !e || !t)
      return n;
    const i = AS[e], s = wS[t];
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
let Ss;
class qd {
  static getDataURL(e) {
    if (/^data:/i.test(e.src) || typeof HTMLCanvasElement > "u")
      return e.src;
    let t;
    if (e instanceof HTMLCanvasElement)
      t = e;
    else {
      Ss === void 0 && (Ss = Qa("canvas")), Ss.width = e.width, Ss.height = e.height;
      const i = Ss.getContext("2d");
      e instanceof ImageData ? i.putImageData(e, 0, 0) : i.drawImage(e, 0, 0, e.width, e.height), t = Ss;
    }
    return t.width > 2048 || t.height > 2048 ? (console.warn("THREE.ImageUtils.getDataURL: Image converted to jpg for performance reasons", e), t.toDataURL("image/jpeg", 0.6)) : t.toDataURL("image/png");
  }
  static sRGBToLinear(e) {
    if (typeof HTMLImageElement < "u" && e instanceof HTMLImageElement || typeof HTMLCanvasElement < "u" && e instanceof HTMLCanvasElement || typeof ImageBitmap < "u" && e instanceof ImageBitmap) {
      const t = Qa("canvas");
      t.width = e.width, t.height = e.height;
      const i = t.getContext("2d");
      i.drawImage(e, 0, 0, e.width, e.height);
      const s = i.getImageData(0, 0, e.width, e.height), r = s.data;
      for (let o = 0; o < r.length; o++)
        r[o] = Zs(r[o] / 255) * 255;
      return i.putImageData(s, 0, 0), t;
    } else if (e.data) {
      const t = e.data.slice(0);
      for (let i = 0; i < t.length; i++)
        t instanceof Uint8Array || t instanceof Uint8ClampedArray ? t[i] = Math.floor(Zs(t[i] / 255) * 255) : t[i] = Zs(t[i]);
      return {
        data: t,
        width: e.width,
        height: e.height
      };
    } else
      return console.warn("THREE.ImageUtils.sRGBToLinear(): Unsupported image type. No color space conversion applied."), e;
  }
}
let RS = 0;
class Yd {
  constructor(e = null) {
    this.isSource = !0, Object.defineProperty(this, "id", { value: RS++ }), this.uuid = ji(), this.data = e, this.version = 0;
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
          s[o].isDataTexture ? r.push(rl(s[o].image)) : r.push(rl(s[o]));
      } else
        r = rl(s);
      i.url = r;
    }
    return t || (e.images[this.uuid] = i), i;
  }
}
function rl(n) {
  return typeof HTMLImageElement < "u" && n instanceof HTMLImageElement || typeof HTMLCanvasElement < "u" && n instanceof HTMLCanvasElement || typeof ImageBitmap < "u" && n instanceof ImageBitmap ? qd.getDataURL(n) : n.data ? {
    data: Array.from(n.data),
    width: n.width,
    height: n.height,
    type: n.data.constructor.name
  } : (console.warn("THREE.Texture: Unable to serialize Texture."), {});
}
let CS = 0;
class Yt extends vs {
  constructor(e = Yt.DEFAULT_IMAGE, t = Yt.DEFAULT_MAPPING, i = Dn, s = Dn, r = bn, o = $r, a = In, l = Wi, c = Yt.DEFAULT_ANISOTROPY, u = _s) {
    super(), this.isTexture = !0, Object.defineProperty(this, "id", { value: CS++ }), this.uuid = ji(), this.name = "", this.source = new Yd(e), this.mipmaps = [], this.mapping = t, this.channel = 0, this.wrapS = i, this.wrapT = s, this.magFilter = r, this.minFilter = o, this.anisotropy = c, this.format = a, this.internalFormat = null, this.type = l, this.offset = new We(0, 0), this.repeat = new We(1, 1), this.center = new We(0, 0), this.rotation = 0, this.matrixAutoUpdate = !0, this.matrix = new st(), this.generateMipmaps = !0, this.premultiplyAlpha = !1, this.flipY = !0, this.unpackAlignment = 4, typeof u == "string" ? this.colorSpace = u : (Fr("THREE.Texture: Property .encoding has been replaced by .colorSpace."), this.colorSpace = u === gs ? Mt : _s), this.userData = {}, this.version = 0, this.onUpdate = null, this.isRenderTargetTexture = !1, this.needsPMREMUpdate = !1;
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
    if (this.mapping !== kd) return e;
    if (e.applyMatrix3(this.matrix), e.x < 0 || e.x > 1)
      switch (this.wrapS) {
        case Yl:
          e.x = e.x - Math.floor(e.x);
          break;
        case Dn:
          e.x = e.x < 0 ? 0 : 1;
          break;
        case Kl:
          Math.abs(Math.floor(e.x) % 2) === 1 ? e.x = Math.ceil(e.x) - e.x : e.x = e.x - Math.floor(e.x);
          break;
      }
    if (e.y < 0 || e.y > 1)
      switch (this.wrapT) {
        case Yl:
          e.y = e.y - Math.floor(e.y);
          break;
        case Dn:
          e.y = e.y < 0 ? 0 : 1;
          break;
        case Kl:
          Math.abs(Math.floor(e.y) % 2) === 1 ? e.y = Math.ceil(e.y) - e.y : e.y = e.y - Math.floor(e.y);
          break;
      }
    return this.flipY && (e.y = 1 - e.y), e;
  }
  set needsUpdate(e) {
    e === !0 && (this.version++, this.source.needsUpdate = !0);
  }
  get encoding() {
    return Fr("THREE.Texture: Property .encoding has been replaced by .colorSpace."), this.colorSpace === Mt ? gs : jd;
  }
  set encoding(e) {
    Fr("THREE.Texture: Property .encoding has been replaced by .colorSpace."), this.colorSpace = e === gs ? Mt : _s;
  }
}
Yt.DEFAULT_IMAGE = null;
Yt.DEFAULT_MAPPING = kd;
Yt.DEFAULT_ANISOTROPY = 1;
class bt {
  constructor(e = 0, t = 0, i = 0, s = 1) {
    bt.prototype.isVector4 = !0, this.x = e, this.y = t, this.z = i, this.w = s;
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
    const l = e.elements, c = l[0], u = l[4], f = l[8], h = l[1], m = l[5], v = l[9], _ = l[2], d = l[6], p = l[10];
    if (Math.abs(u - h) < 0.01 && Math.abs(f - _) < 0.01 && Math.abs(v - d) < 0.01) {
      if (Math.abs(u + h) < 0.1 && Math.abs(f + _) < 0.1 && Math.abs(v + d) < 0.1 && Math.abs(c + m + p - 3) < 0.1)
        return this.set(1, 0, 0, 0), this;
      t = Math.PI;
      const g = (c + 1) / 2, T = (m + 1) / 2, R = (p + 1) / 2, P = (u + h) / 4, A = (f + _) / 4, G = (v + d) / 4;
      return g > T && g > R ? g < 0.01 ? (i = 0, s = 0.707106781, r = 0.707106781) : (i = Math.sqrt(g), s = P / i, r = A / i) : T > R ? T < 0.01 ? (i = 0.707106781, s = 0, r = 0.707106781) : (s = Math.sqrt(T), i = P / s, r = G / s) : R < 0.01 ? (i = 0.707106781, s = 0.707106781, r = 0) : (r = Math.sqrt(R), i = A / r, s = G / r), this.set(i, s, r, t), this;
    }
    let y = Math.sqrt((d - v) * (d - v) + (f - _) * (f - _) + (h - u) * (h - u));
    return Math.abs(y) < 1e-3 && (y = 1), this.x = (d - v) / y, this.y = (f - _) / y, this.z = (h - u) / y, this.w = Math.acos((c + m + p - 1) / 2), this;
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
class PS extends vs {
  constructor(e = 1, t = 1, i = {}) {
    super(), this.isRenderTarget = !0, this.width = e, this.height = t, this.depth = 1, this.scissor = new bt(0, 0, e, t), this.scissorTest = !1, this.viewport = new bt(0, 0, e, t);
    const s = { width: e, height: t, depth: 1 };
    i.encoding !== void 0 && (Fr("THREE.WebGLRenderTarget: option.encoding has been replaced by option.colorSpace."), i.colorSpace = i.encoding === gs ? Mt : _s), this.texture = new Yt(s, i.mapping, i.wrapS, i.wrapT, i.magFilter, i.minFilter, i.format, i.type, i.anisotropy, i.colorSpace), this.texture.isRenderTargetTexture = !0, this.texture.flipY = !1, this.texture.generateMipmaps = i.generateMipmaps !== void 0 ? i.generateMipmaps : !1, this.texture.internalFormat = i.internalFormat !== void 0 ? i.internalFormat : null, this.texture.minFilter = i.minFilter !== void 0 ? i.minFilter : bn, this.depthBuffer = i.depthBuffer !== void 0 ? i.depthBuffer : !0, this.stencilBuffer = i.stencilBuffer !== void 0 ? i.stencilBuffer : !1, this.depthTexture = i.depthTexture !== void 0 ? i.depthTexture : null, this.samples = i.samples !== void 0 ? i.samples : 0;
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
    return this.texture.source = new Yd(t), this.depthBuffer = e.depthBuffer, this.stencilBuffer = e.stencilBuffer, e.depthTexture !== null && (this.depthTexture = e.depthTexture.clone()), this.samples = e.samples, this;
  }
  dispose() {
    this.dispatchEvent({ type: "dispose" });
  }
}
class Ei extends PS {
  constructor(e = 1, t = 1, i = {}) {
    super(e, t, i), this.isWebGLRenderTarget = !0;
  }
}
class Kd extends Yt {
  constructor(e = null, t = 1, i = 1, s = 1) {
    super(null), this.isDataArrayTexture = !0, this.image = { data: e, width: t, height: i, depth: s }, this.magFilter = St, this.minFilter = St, this.wrapR = Dn, this.generateMipmaps = !1, this.flipY = !1, this.unpackAlignment = 1;
  }
}
class LS extends Yt {
  constructor(e = null, t = 1, i = 1, s = 1) {
    super(null), this.isData3DTexture = !0, this.image = { data: e, width: t, height: i, depth: s }, this.magFilter = St, this.minFilter = St, this.wrapR = Dn, this.generateMipmaps = !1, this.flipY = !1, this.unpackAlignment = 1;
  }
}
class Tn {
  constructor(e = 0, t = 0, i = 0, s = 1) {
    this.isQuaternion = !0, this._x = e, this._y = t, this._z = i, this._w = s;
  }
  static slerpFlat(e, t, i, s, r, o, a) {
    let l = i[s + 0], c = i[s + 1], u = i[s + 2], f = i[s + 3];
    const h = r[o + 0], m = r[o + 1], v = r[o + 2], _ = r[o + 3];
    if (a === 0) {
      e[t + 0] = l, e[t + 1] = c, e[t + 2] = u, e[t + 3] = f;
      return;
    }
    if (a === 1) {
      e[t + 0] = h, e[t + 1] = m, e[t + 2] = v, e[t + 3] = _;
      return;
    }
    if (f !== _ || l !== h || c !== m || u !== v) {
      let d = 1 - a;
      const p = l * h + c * m + u * v + f * _, y = p >= 0 ? 1 : -1, g = 1 - p * p;
      if (g > Number.EPSILON) {
        const R = Math.sqrt(g), P = Math.atan2(R, p * y);
        d = Math.sin(d * P) / R, a = Math.sin(a * P) / R;
      }
      const T = a * y;
      if (l = l * d + h * T, c = c * d + m * T, u = u * d + v * T, f = f * d + _ * T, d === 1 - a) {
        const R = 1 / Math.sqrt(l * l + c * c + u * u + f * f);
        l *= R, c *= R, u *= R, f *= R;
      }
    }
    e[t] = l, e[t + 1] = c, e[t + 2] = u, e[t + 3] = f;
  }
  static multiplyQuaternionsFlat(e, t, i, s, r, o) {
    const a = i[s], l = i[s + 1], c = i[s + 2], u = i[s + 3], f = r[o], h = r[o + 1], m = r[o + 2], v = r[o + 3];
    return e[t] = a * v + u * f + l * m - c * h, e[t + 1] = l * v + u * h + c * f - a * m, e[t + 2] = c * v + u * m + a * h - l * f, e[t + 3] = u * v - a * f - l * h - c * m, e;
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
    const i = e._x, s = e._y, r = e._z, o = e._order, a = Math.cos, l = Math.sin, c = a(i / 2), u = a(s / 2), f = a(r / 2), h = l(i / 2), m = l(s / 2), v = l(r / 2);
    switch (o) {
      case "XYZ":
        this._x = h * u * f + c * m * v, this._y = c * m * f - h * u * v, this._z = c * u * v + h * m * f, this._w = c * u * f - h * m * v;
        break;
      case "YXZ":
        this._x = h * u * f + c * m * v, this._y = c * m * f - h * u * v, this._z = c * u * v - h * m * f, this._w = c * u * f + h * m * v;
        break;
      case "ZXY":
        this._x = h * u * f - c * m * v, this._y = c * m * f + h * u * v, this._z = c * u * v + h * m * f, this._w = c * u * f - h * m * v;
        break;
      case "ZYX":
        this._x = h * u * f - c * m * v, this._y = c * m * f + h * u * v, this._z = c * u * v - h * m * f, this._w = c * u * f + h * m * v;
        break;
      case "YZX":
        this._x = h * u * f + c * m * v, this._y = c * m * f + h * u * v, this._z = c * u * v - h * m * f, this._w = c * u * f - h * m * v;
        break;
      case "XZY":
        this._x = h * u * f - c * m * v, this._y = c * m * f - h * u * v, this._z = c * u * v + h * m * f, this._w = c * u * f + h * m * v;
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
    return 2 * Math.acos(Math.abs(sn(this.dot(e), -1, 1)));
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
    return this.applyQuaternion(hf.setFromEuler(e));
  }
  applyAxisAngle(e, t) {
    return this.applyQuaternion(hf.setFromAxisAngle(e, t));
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
    return al.copy(this).projectOnVector(e), this.sub(al);
  }
  reflect(e) {
    return this.sub(al.copy(e).multiplyScalar(2 * this.dot(e)));
  }
  angleTo(e) {
    const t = Math.sqrt(this.lengthSq() * e.lengthSq());
    if (t === 0) return Math.PI / 2;
    const i = this.dot(e) / t;
    return Math.acos(sn(i, -1, 1));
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
const al = /* @__PURE__ */ new H(), hf = /* @__PURE__ */ new Tn();
class Qr {
  constructor(e = new H(1 / 0, 1 / 0, 1 / 0), t = new H(-1 / 0, -1 / 0, -1 / 0)) {
    this.isBox3 = !0, this.min = e, this.max = t;
  }
  set(e, t) {
    return this.min.copy(e), this.max.copy(t), this;
  }
  setFromArray(e) {
    this.makeEmpty();
    for (let t = 0, i = e.length; t < i; t += 3)
      this.expandByPoint(ii.fromArray(e, t));
    return this;
  }
  setFromBufferAttribute(e) {
    this.makeEmpty();
    for (let t = 0, i = e.count; t < i; t++)
      this.expandByPoint(ii.fromBufferAttribute(e, t));
    return this;
  }
  setFromPoints(e) {
    this.makeEmpty();
    for (let t = 0, i = e.length; t < i; t++)
      this.expandByPoint(e[t]);
    return this;
  }
  setFromCenterAndSize(e, t) {
    const i = ii.copy(t).multiplyScalar(0.5);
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
      e.boundingBox === null && e.computeBoundingBox(), Es.copy(e.boundingBox), Es.applyMatrix4(e.matrixWorld), this.union(Es);
    else {
      const s = e.geometry;
      if (s !== void 0)
        if (t && s.attributes !== void 0 && s.attributes.position !== void 0) {
          const r = s.attributes.position;
          for (let o = 0, a = r.count; o < a; o++)
            ii.fromBufferAttribute(r, o).applyMatrix4(e.matrixWorld), this.expandByPoint(ii);
        } else
          s.boundingBox === null && s.computeBoundingBox(), Es.copy(s.boundingBox), Es.applyMatrix4(e.matrixWorld), this.union(Es);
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
    return this.clampPoint(e.center, ii), ii.distanceToSquared(e.center) <= e.radius * e.radius;
  }
  intersectsPlane(e) {
    let t, i;
    return e.normal.x > 0 ? (t = e.normal.x * this.min.x, i = e.normal.x * this.max.x) : (t = e.normal.x * this.max.x, i = e.normal.x * this.min.x), e.normal.y > 0 ? (t += e.normal.y * this.min.y, i += e.normal.y * this.max.y) : (t += e.normal.y * this.max.y, i += e.normal.y * this.min.y), e.normal.z > 0 ? (t += e.normal.z * this.min.z, i += e.normal.z * this.max.z) : (t += e.normal.z * this.max.z, i += e.normal.z * this.min.z), t <= -e.constant && i >= -e.constant;
  }
  intersectsTriangle(e) {
    if (this.isEmpty())
      return !1;
    this.getCenter(xr), aa.subVectors(this.max, xr), Ts.subVectors(e.a, xr), As.subVectors(e.b, xr), ws.subVectors(e.c, xr), Pi.subVectors(As, Ts), Li.subVectors(ws, As), es.subVectors(Ts, ws);
    let t = [
      0,
      -Pi.z,
      Pi.y,
      0,
      -Li.z,
      Li.y,
      0,
      -es.z,
      es.y,
      Pi.z,
      0,
      -Pi.x,
      Li.z,
      0,
      -Li.x,
      es.z,
      0,
      -es.x,
      -Pi.y,
      Pi.x,
      0,
      -Li.y,
      Li.x,
      0,
      -es.y,
      es.x,
      0
    ];
    return !ol(t, Ts, As, ws, aa) || (t = [1, 0, 0, 0, 1, 0, 0, 0, 1], !ol(t, Ts, As, ws, aa)) ? !1 : (oa.crossVectors(Pi, Li), t = [oa.x, oa.y, oa.z], ol(t, Ts, As, ws, aa));
  }
  clampPoint(e, t) {
    return t.copy(e).clamp(this.min, this.max);
  }
  distanceToPoint(e) {
    return this.clampPoint(e, ii).distanceTo(e);
  }
  getBoundingSphere(e) {
    return this.isEmpty() ? e.makeEmpty() : (this.getCenter(e.center), e.radius = this.getSize(ii).length() * 0.5), e;
  }
  intersect(e) {
    return this.min.max(e.min), this.max.min(e.max), this.isEmpty() && this.makeEmpty(), this;
  }
  union(e) {
    return this.min.min(e.min), this.max.max(e.max), this;
  }
  applyMatrix4(e) {
    return this.isEmpty() ? this : (ni[0].set(this.min.x, this.min.y, this.min.z).applyMatrix4(e), ni[1].set(this.min.x, this.min.y, this.max.z).applyMatrix4(e), ni[2].set(this.min.x, this.max.y, this.min.z).applyMatrix4(e), ni[3].set(this.min.x, this.max.y, this.max.z).applyMatrix4(e), ni[4].set(this.max.x, this.min.y, this.min.z).applyMatrix4(e), ni[5].set(this.max.x, this.min.y, this.max.z).applyMatrix4(e), ni[6].set(this.max.x, this.max.y, this.min.z).applyMatrix4(e), ni[7].set(this.max.x, this.max.y, this.max.z).applyMatrix4(e), this.setFromPoints(ni), this);
  }
  translate(e) {
    return this.min.add(e), this.max.add(e), this;
  }
  equals(e) {
    return e.min.equals(this.min) && e.max.equals(this.max);
  }
}
const ni = [
  /* @__PURE__ */ new H(),
  /* @__PURE__ */ new H(),
  /* @__PURE__ */ new H(),
  /* @__PURE__ */ new H(),
  /* @__PURE__ */ new H(),
  /* @__PURE__ */ new H(),
  /* @__PURE__ */ new H(),
  /* @__PURE__ */ new H()
], ii = /* @__PURE__ */ new H(), Es = /* @__PURE__ */ new Qr(), Ts = /* @__PURE__ */ new H(), As = /* @__PURE__ */ new H(), ws = /* @__PURE__ */ new H(), Pi = /* @__PURE__ */ new H(), Li = /* @__PURE__ */ new H(), es = /* @__PURE__ */ new H(), xr = /* @__PURE__ */ new H(), aa = /* @__PURE__ */ new H(), oa = /* @__PURE__ */ new H(), ts = /* @__PURE__ */ new H();
function ol(n, e, t, i, s) {
  for (let r = 0, o = n.length - 3; r <= o; r += 3) {
    ts.fromArray(n, r);
    const a = s.x * Math.abs(ts.x) + s.y * Math.abs(ts.y) + s.z * Math.abs(ts.z), l = e.dot(ts), c = t.dot(ts), u = i.dot(ts);
    if (Math.max(-Math.max(l, c, u), Math.min(l, c, u)) > a)
      return !1;
  }
  return !0;
}
const DS = /* @__PURE__ */ new Qr(), yr = /* @__PURE__ */ new H(), ll = /* @__PURE__ */ new H();
class wc {
  constructor(e = new H(), t = -1) {
    this.center = e, this.radius = t;
  }
  set(e, t) {
    return this.center.copy(e), this.radius = t, this;
  }
  setFromPoints(e, t) {
    const i = this.center;
    t !== void 0 ? i.copy(t) : DS.setFromPoints(e).getCenter(i);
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
    yr.subVectors(e, this.center);
    const t = yr.lengthSq();
    if (t > this.radius * this.radius) {
      const i = Math.sqrt(t), s = (i - this.radius) * 0.5;
      this.center.addScaledVector(yr, s / i), this.radius += s;
    }
    return this;
  }
  union(e) {
    return e.isEmpty() ? this : this.isEmpty() ? (this.copy(e), this) : (this.center.equals(e.center) === !0 ? this.radius = Math.max(this.radius, e.radius) : (ll.subVectors(e.center, this.center).setLength(e.radius), this.expandByPoint(yr.copy(e.center).add(ll)), this.expandByPoint(yr.copy(e.center).sub(ll))), this);
  }
  equals(e) {
    return e.center.equals(this.center) && e.radius === this.radius;
  }
  clone() {
    return new this.constructor().copy(this);
  }
}
const si = /* @__PURE__ */ new H(), cl = /* @__PURE__ */ new H(), la = /* @__PURE__ */ new H(), Di = /* @__PURE__ */ new H(), ul = /* @__PURE__ */ new H(), ca = /* @__PURE__ */ new H(), fl = /* @__PURE__ */ new H();
class Zd {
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
    return this.origin.copy(this.at(e, si)), this;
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
    const t = si.subVectors(e, this.origin).dot(this.direction);
    return t < 0 ? this.origin.distanceToSquared(e) : (si.copy(this.origin).addScaledVector(this.direction, t), si.distanceToSquared(e));
  }
  distanceSqToSegment(e, t, i, s) {
    cl.copy(e).add(t).multiplyScalar(0.5), la.copy(t).sub(e).normalize(), Di.copy(this.origin).sub(cl);
    const r = e.distanceTo(t) * 0.5, o = -this.direction.dot(la), a = Di.dot(this.direction), l = -Di.dot(la), c = Di.lengthSq(), u = Math.abs(1 - o * o);
    let f, h, m, v;
    if (u > 0)
      if (f = o * l - a, h = o * a - l, v = r * u, f >= 0)
        if (h >= -v)
          if (h <= v) {
            const _ = 1 / u;
            f *= _, h *= _, m = f * (f + o * h + 2 * a) + h * (o * f + h + 2 * l) + c;
          } else
            h = r, f = Math.max(0, -(o * h + a)), m = -f * f + h * (h + 2 * l) + c;
        else
          h = -r, f = Math.max(0, -(o * h + a)), m = -f * f + h * (h + 2 * l) + c;
      else
        h <= -v ? (f = Math.max(0, -(-o * r + a)), h = f > 0 ? -r : Math.min(Math.max(-r, -l), r), m = -f * f + h * (h + 2 * l) + c) : h <= v ? (f = 0, h = Math.min(Math.max(-r, -l), r), m = h * (h + 2 * l) + c) : (f = Math.max(0, -(o * r + a)), h = f > 0 ? r : Math.min(Math.max(-r, -l), r), m = -f * f + h * (h + 2 * l) + c);
    else
      h = o > 0 ? -r : r, f = Math.max(0, -(o * h + a)), m = -f * f + h * (h + 2 * l) + c;
    return i && i.copy(this.origin).addScaledVector(this.direction, f), s && s.copy(cl).addScaledVector(la, h), m;
  }
  intersectSphere(e, t) {
    si.subVectors(e.center, this.origin);
    const i = si.dot(this.direction), s = si.dot(si) - i * i, r = e.radius * e.radius;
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
    return this.intersectBox(e, si) !== null;
  }
  intersectTriangle(e, t, i, s, r) {
    ul.subVectors(t, e), ca.subVectors(i, e), fl.crossVectors(ul, ca);
    let o = this.direction.dot(fl), a;
    if (o > 0) {
      if (s) return null;
      a = 1;
    } else if (o < 0)
      a = -1, o = -o;
    else
      return null;
    Di.subVectors(this.origin, e);
    const l = a * this.direction.dot(ca.crossVectors(Di, ca));
    if (l < 0)
      return null;
    const c = a * this.direction.dot(ul.cross(Di));
    if (c < 0 || l + c > o)
      return null;
    const u = -a * Di.dot(fl);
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
class Ct {
  constructor(e, t, i, s, r, o, a, l, c, u, f, h, m, v, _, d) {
    Ct.prototype.isMatrix4 = !0, this.elements = [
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
    ], e !== void 0 && this.set(e, t, i, s, r, o, a, l, c, u, f, h, m, v, _, d);
  }
  set(e, t, i, s, r, o, a, l, c, u, f, h, m, v, _, d) {
    const p = this.elements;
    return p[0] = e, p[4] = t, p[8] = i, p[12] = s, p[1] = r, p[5] = o, p[9] = a, p[13] = l, p[2] = c, p[6] = u, p[10] = f, p[14] = h, p[3] = m, p[7] = v, p[11] = _, p[15] = d, this;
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
    return new Ct().fromArray(this.elements);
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
    const t = this.elements, i = e.elements, s = 1 / Rs.setFromMatrixColumn(e, 0).length(), r = 1 / Rs.setFromMatrixColumn(e, 1).length(), o = 1 / Rs.setFromMatrixColumn(e, 2).length();
    return t[0] = i[0] * s, t[1] = i[1] * s, t[2] = i[2] * s, t[3] = 0, t[4] = i[4] * r, t[5] = i[5] * r, t[6] = i[6] * r, t[7] = 0, t[8] = i[8] * o, t[9] = i[9] * o, t[10] = i[10] * o, t[11] = 0, t[12] = 0, t[13] = 0, t[14] = 0, t[15] = 1, this;
  }
  makeRotationFromEuler(e) {
    const t = this.elements, i = e.x, s = e.y, r = e.z, o = Math.cos(i), a = Math.sin(i), l = Math.cos(s), c = Math.sin(s), u = Math.cos(r), f = Math.sin(r);
    if (e.order === "XYZ") {
      const h = o * u, m = o * f, v = a * u, _ = a * f;
      t[0] = l * u, t[4] = -l * f, t[8] = c, t[1] = m + v * c, t[5] = h - _ * c, t[9] = -a * l, t[2] = _ - h * c, t[6] = v + m * c, t[10] = o * l;
    } else if (e.order === "YXZ") {
      const h = l * u, m = l * f, v = c * u, _ = c * f;
      t[0] = h + _ * a, t[4] = v * a - m, t[8] = o * c, t[1] = o * f, t[5] = o * u, t[9] = -a, t[2] = m * a - v, t[6] = _ + h * a, t[10] = o * l;
    } else if (e.order === "ZXY") {
      const h = l * u, m = l * f, v = c * u, _ = c * f;
      t[0] = h - _ * a, t[4] = -o * f, t[8] = v + m * a, t[1] = m + v * a, t[5] = o * u, t[9] = _ - h * a, t[2] = -o * c, t[6] = a, t[10] = o * l;
    } else if (e.order === "ZYX") {
      const h = o * u, m = o * f, v = a * u, _ = a * f;
      t[0] = l * u, t[4] = v * c - m, t[8] = h * c + _, t[1] = l * f, t[5] = _ * c + h, t[9] = m * c - v, t[2] = -c, t[6] = a * l, t[10] = o * l;
    } else if (e.order === "YZX") {
      const h = o * l, m = o * c, v = a * l, _ = a * c;
      t[0] = l * u, t[4] = _ - h * f, t[8] = v * f + m, t[1] = f, t[5] = o * u, t[9] = -a * u, t[2] = -c * u, t[6] = m * f + v, t[10] = h - _ * f;
    } else if (e.order === "XZY") {
      const h = o * l, m = o * c, v = a * l, _ = a * c;
      t[0] = l * u, t[4] = -f, t[8] = c * u, t[1] = h * f + _, t[5] = o * u, t[9] = m * f - v, t[2] = v * f - m, t[6] = a * u, t[10] = _ * f + h;
    }
    return t[3] = 0, t[7] = 0, t[11] = 0, t[12] = 0, t[13] = 0, t[14] = 0, t[15] = 1, this;
  }
  makeRotationFromQuaternion(e) {
    return this.compose(IS, e, US);
  }
  lookAt(e, t, i) {
    const s = this.elements;
    return cn.subVectors(e, t), cn.lengthSq() === 0 && (cn.z = 1), cn.normalize(), Ii.crossVectors(i, cn), Ii.lengthSq() === 0 && (Math.abs(i.z) === 1 ? cn.x += 1e-4 : cn.z += 1e-4, cn.normalize(), Ii.crossVectors(i, cn)), Ii.normalize(), ua.crossVectors(cn, Ii), s[0] = Ii.x, s[4] = ua.x, s[8] = cn.x, s[1] = Ii.y, s[5] = ua.y, s[9] = cn.y, s[2] = Ii.z, s[6] = ua.z, s[10] = cn.z, this;
  }
  multiply(e) {
    return this.multiplyMatrices(this, e);
  }
  premultiply(e) {
    return this.multiplyMatrices(e, this);
  }
  multiplyMatrices(e, t) {
    const i = e.elements, s = t.elements, r = this.elements, o = i[0], a = i[4], l = i[8], c = i[12], u = i[1], f = i[5], h = i[9], m = i[13], v = i[2], _ = i[6], d = i[10], p = i[14], y = i[3], g = i[7], T = i[11], R = i[15], P = s[0], A = s[4], G = s[8], S = s[12], w = s[1], j = s[5], Y = s[9], N = s[13], V = s[2], X = s[6], le = s[10], W = s[14], K = s[3], ge = s[7], be = s[11], q = s[15];
    return r[0] = o * P + a * w + l * V + c * K, r[4] = o * A + a * j + l * X + c * ge, r[8] = o * G + a * Y + l * le + c * be, r[12] = o * S + a * N + l * W + c * q, r[1] = u * P + f * w + h * V + m * K, r[5] = u * A + f * j + h * X + m * ge, r[9] = u * G + f * Y + h * le + m * be, r[13] = u * S + f * N + h * W + m * q, r[2] = v * P + _ * w + d * V + p * K, r[6] = v * A + _ * j + d * X + p * ge, r[10] = v * G + _ * Y + d * le + p * be, r[14] = v * S + _ * N + d * W + p * q, r[3] = y * P + g * w + T * V + R * K, r[7] = y * A + g * j + T * X + R * ge, r[11] = y * G + g * Y + T * le + R * be, r[15] = y * S + g * N + T * W + R * q, this;
  }
  multiplyScalar(e) {
    const t = this.elements;
    return t[0] *= e, t[4] *= e, t[8] *= e, t[12] *= e, t[1] *= e, t[5] *= e, t[9] *= e, t[13] *= e, t[2] *= e, t[6] *= e, t[10] *= e, t[14] *= e, t[3] *= e, t[7] *= e, t[11] *= e, t[15] *= e, this;
  }
  determinant() {
    const e = this.elements, t = e[0], i = e[4], s = e[8], r = e[12], o = e[1], a = e[5], l = e[9], c = e[13], u = e[2], f = e[6], h = e[10], m = e[14], v = e[3], _ = e[7], d = e[11], p = e[15];
    return v * (+r * l * f - s * c * f - r * a * h + i * c * h + s * a * m - i * l * m) + _ * (+t * l * m - t * c * h + r * o * h - s * o * m + s * c * u - r * l * u) + d * (+t * c * f - t * a * m - r * o * f + i * o * m + r * a * u - i * c * u) + p * (-s * a * u - t * l * f + t * a * h + s * o * f - i * o * h + i * l * u);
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
    const e = this.elements, t = e[0], i = e[1], s = e[2], r = e[3], o = e[4], a = e[5], l = e[6], c = e[7], u = e[8], f = e[9], h = e[10], m = e[11], v = e[12], _ = e[13], d = e[14], p = e[15], y = f * d * c - _ * h * c + _ * l * m - a * d * m - f * l * p + a * h * p, g = v * h * c - u * d * c - v * l * m + o * d * m + u * l * p - o * h * p, T = u * _ * c - v * f * c + v * a * m - o * _ * m - u * a * p + o * f * p, R = v * f * l - u * _ * l - v * a * h + o * _ * h + u * a * d - o * f * d, P = t * y + i * g + s * T + r * R;
    if (P === 0) return this.set(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0);
    const A = 1 / P;
    return e[0] = y * A, e[1] = (_ * h * r - f * d * r - _ * s * m + i * d * m + f * s * p - i * h * p) * A, e[2] = (a * d * r - _ * l * r + _ * s * c - i * d * c - a * s * p + i * l * p) * A, e[3] = (f * l * r - a * h * r - f * s * c + i * h * c + a * s * m - i * l * m) * A, e[4] = g * A, e[5] = (u * d * r - v * h * r + v * s * m - t * d * m - u * s * p + t * h * p) * A, e[6] = (v * l * r - o * d * r - v * s * c + t * d * c + o * s * p - t * l * p) * A, e[7] = (o * h * r - u * l * r + u * s * c - t * h * c - o * s * m + t * l * m) * A, e[8] = T * A, e[9] = (v * f * r - u * _ * r - v * i * m + t * _ * m + u * i * p - t * f * p) * A, e[10] = (o * _ * r - v * a * r + v * i * c - t * _ * c - o * i * p + t * a * p) * A, e[11] = (u * a * r - o * f * r - u * i * c + t * f * c + o * i * m - t * a * m) * A, e[12] = R * A, e[13] = (u * _ * s - v * f * s + v * i * h - t * _ * h - u * i * d + t * f * d) * A, e[14] = (v * a * s - o * _ * s - v * i * l + t * _ * l + o * i * d - t * a * d) * A, e[15] = (o * f * s - u * a * s + u * i * l - t * f * l - o * i * h + t * a * h) * A, this;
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
    const s = this.elements, r = t._x, o = t._y, a = t._z, l = t._w, c = r + r, u = o + o, f = a + a, h = r * c, m = r * u, v = r * f, _ = o * u, d = o * f, p = a * f, y = l * c, g = l * u, T = l * f, R = i.x, P = i.y, A = i.z;
    return s[0] = (1 - (_ + p)) * R, s[1] = (m + T) * R, s[2] = (v - g) * R, s[3] = 0, s[4] = (m - T) * P, s[5] = (1 - (h + p)) * P, s[6] = (d + y) * P, s[7] = 0, s[8] = (v + g) * A, s[9] = (d - y) * A, s[10] = (1 - (h + _)) * A, s[11] = 0, s[12] = e.x, s[13] = e.y, s[14] = e.z, s[15] = 1, this;
  }
  decompose(e, t, i) {
    const s = this.elements;
    let r = Rs.set(s[0], s[1], s[2]).length();
    const o = Rs.set(s[4], s[5], s[6]).length(), a = Rs.set(s[8], s[9], s[10]).length();
    this.determinant() < 0 && (r = -r), e.x = s[12], e.y = s[13], e.z = s[14], Cn.copy(this);
    const c = 1 / r, u = 1 / o, f = 1 / a;
    return Cn.elements[0] *= c, Cn.elements[1] *= c, Cn.elements[2] *= c, Cn.elements[4] *= u, Cn.elements[5] *= u, Cn.elements[6] *= u, Cn.elements[8] *= f, Cn.elements[9] *= f, Cn.elements[10] *= f, t.setFromRotationMatrix(Cn), i.x = r, i.y = o, i.z = a, this;
  }
  makePerspective(e, t, i, s, r, o, a = mi) {
    const l = this.elements, c = 2 * r / (t - e), u = 2 * r / (i - s), f = (t + e) / (t - e), h = (i + s) / (i - s);
    let m, v;
    if (a === mi)
      m = -(o + r) / (o - r), v = -2 * o * r / (o - r);
    else if (a === Ja)
      m = -o / (o - r), v = -o * r / (o - r);
    else
      throw new Error("THREE.Matrix4.makePerspective(): Invalid coordinate system: " + a);
    return l[0] = c, l[4] = 0, l[8] = f, l[12] = 0, l[1] = 0, l[5] = u, l[9] = h, l[13] = 0, l[2] = 0, l[6] = 0, l[10] = m, l[14] = v, l[3] = 0, l[7] = 0, l[11] = -1, l[15] = 0, this;
  }
  makeOrthographic(e, t, i, s, r, o, a = mi) {
    const l = this.elements, c = 1 / (t - e), u = 1 / (i - s), f = 1 / (o - r), h = (t + e) * c, m = (i + s) * u;
    let v, _;
    if (a === mi)
      v = (o + r) * f, _ = -2 * f;
    else if (a === Ja)
      v = r * f, _ = -1 * f;
    else
      throw new Error("THREE.Matrix4.makeOrthographic(): Invalid coordinate system: " + a);
    return l[0] = 2 * c, l[4] = 0, l[8] = 0, l[12] = -h, l[1] = 0, l[5] = 2 * u, l[9] = 0, l[13] = -m, l[2] = 0, l[6] = 0, l[10] = _, l[14] = -v, l[3] = 0, l[7] = 0, l[11] = 0, l[15] = 1, this;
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
const Rs = /* @__PURE__ */ new H(), Cn = /* @__PURE__ */ new Ct(), IS = /* @__PURE__ */ new H(0, 0, 0), US = /* @__PURE__ */ new H(1, 1, 1), Ii = /* @__PURE__ */ new H(), ua = /* @__PURE__ */ new H(), cn = /* @__PURE__ */ new H(), df = /* @__PURE__ */ new Ct(), pf = /* @__PURE__ */ new Tn();
class xo {
  constructor(e = 0, t = 0, i = 0, s = xo.DEFAULT_ORDER) {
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
        this._y = Math.asin(sn(a, -1, 1)), Math.abs(a) < 0.9999999 ? (this._x = Math.atan2(-u, m), this._z = Math.atan2(-o, r)) : (this._x = Math.atan2(h, c), this._z = 0);
        break;
      case "YXZ":
        this._x = Math.asin(-sn(u, -1, 1)), Math.abs(u) < 0.9999999 ? (this._y = Math.atan2(a, m), this._z = Math.atan2(l, c)) : (this._y = Math.atan2(-f, r), this._z = 0);
        break;
      case "ZXY":
        this._x = Math.asin(sn(h, -1, 1)), Math.abs(h) < 0.9999999 ? (this._y = Math.atan2(-f, m), this._z = Math.atan2(-o, c)) : (this._y = 0, this._z = Math.atan2(l, r));
        break;
      case "ZYX":
        this._y = Math.asin(-sn(f, -1, 1)), Math.abs(f) < 0.9999999 ? (this._x = Math.atan2(h, m), this._z = Math.atan2(l, r)) : (this._x = 0, this._z = Math.atan2(-o, c));
        break;
      case "YZX":
        this._z = Math.asin(sn(l, -1, 1)), Math.abs(l) < 0.9999999 ? (this._x = Math.atan2(-u, c), this._y = Math.atan2(-f, r)) : (this._x = 0, this._y = Math.atan2(a, m));
        break;
      case "XZY":
        this._z = Math.asin(-sn(o, -1, 1)), Math.abs(o) < 0.9999999 ? (this._x = Math.atan2(h, c), this._y = Math.atan2(a, r)) : (this._x = Math.atan2(-u, m), this._y = 0);
        break;
      default:
        console.warn("THREE.Euler: .setFromRotationMatrix() encountered an unknown order: " + t);
    }
    return this._order = t, i === !0 && this._onChangeCallback(), this;
  }
  setFromQuaternion(e, t, i) {
    return df.makeRotationFromQuaternion(e), this.setFromRotationMatrix(df, t, i);
  }
  setFromVector3(e, t = this._order) {
    return this.set(e.x, e.y, e.z, t);
  }
  reorder(e) {
    return pf.setFromEuler(this), this.setFromQuaternion(pf, e);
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
xo.DEFAULT_ORDER = "XYZ";
class Jd {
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
let OS = 0;
const mf = /* @__PURE__ */ new H(), Cs = /* @__PURE__ */ new Tn(), ri = /* @__PURE__ */ new Ct(), fa = /* @__PURE__ */ new H(), Mr = /* @__PURE__ */ new H(), NS = /* @__PURE__ */ new H(), FS = /* @__PURE__ */ new Tn(), gf = /* @__PURE__ */ new H(1, 0, 0), _f = /* @__PURE__ */ new H(0, 1, 0), vf = /* @__PURE__ */ new H(0, 0, 1), kS = { type: "added" }, BS = { type: "removed" };
class Kt extends vs {
  constructor() {
    super(), this.isObject3D = !0, Object.defineProperty(this, "id", { value: OS++ }), this.uuid = ji(), this.name = "", this.type = "Object3D", this.parent = null, this.children = [], this.up = Kt.DEFAULT_UP.clone();
    const e = new H(), t = new xo(), i = new Tn(), s = new H(1, 1, 1);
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
        value: new Ct()
      },
      normalMatrix: {
        value: new st()
      }
    }), this.matrix = new Ct(), this.matrixWorld = new Ct(), this.matrixAutoUpdate = Kt.DEFAULT_MATRIX_AUTO_UPDATE, this.matrixWorldNeedsUpdate = !1, this.matrixWorldAutoUpdate = Kt.DEFAULT_MATRIX_WORLD_AUTO_UPDATE, this.layers = new Jd(), this.visible = !0, this.castShadow = !1, this.receiveShadow = !1, this.frustumCulled = !0, this.renderOrder = 0, this.animations = [], this.userData = {};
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
    return Cs.setFromAxisAngle(e, t), this.quaternion.multiply(Cs), this;
  }
  rotateOnWorldAxis(e, t) {
    return Cs.setFromAxisAngle(e, t), this.quaternion.premultiply(Cs), this;
  }
  rotateX(e) {
    return this.rotateOnAxis(gf, e);
  }
  rotateY(e) {
    return this.rotateOnAxis(_f, e);
  }
  rotateZ(e) {
    return this.rotateOnAxis(vf, e);
  }
  translateOnAxis(e, t) {
    return mf.copy(e).applyQuaternion(this.quaternion), this.position.add(mf.multiplyScalar(t)), this;
  }
  translateX(e) {
    return this.translateOnAxis(gf, e);
  }
  translateY(e) {
    return this.translateOnAxis(_f, e);
  }
  translateZ(e) {
    return this.translateOnAxis(vf, e);
  }
  localToWorld(e) {
    return this.updateWorldMatrix(!0, !1), e.applyMatrix4(this.matrixWorld);
  }
  worldToLocal(e) {
    return this.updateWorldMatrix(!0, !1), e.applyMatrix4(ri.copy(this.matrixWorld).invert());
  }
  lookAt(e, t, i) {
    e.isVector3 ? fa.copy(e) : fa.set(e, t, i);
    const s = this.parent;
    this.updateWorldMatrix(!0, !1), Mr.setFromMatrixPosition(this.matrixWorld), this.isCamera || this.isLight ? ri.lookAt(Mr, fa, this.up) : ri.lookAt(fa, Mr, this.up), this.quaternion.setFromRotationMatrix(ri), s && (ri.extractRotation(s.matrixWorld), Cs.setFromRotationMatrix(ri), this.quaternion.premultiply(Cs.invert()));
  }
  add(e) {
    if (arguments.length > 1) {
      for (let t = 0; t < arguments.length; t++)
        this.add(arguments[t]);
      return this;
    }
    return e === this ? (console.error("THREE.Object3D.add: object can't be added as a child of itself.", e), this) : (e && e.isObject3D ? (e.parent !== null && e.parent.remove(e), e.parent = this, this.children.push(e), e.dispatchEvent(kS)) : console.error("THREE.Object3D.add: object not an instance of THREE.Object3D.", e), this);
  }
  remove(e) {
    if (arguments.length > 1) {
      for (let i = 0; i < arguments.length; i++)
        this.remove(arguments[i]);
      return this;
    }
    const t = this.children.indexOf(e);
    return t !== -1 && (e.parent = null, this.children.splice(t, 1), e.dispatchEvent(BS)), this;
  }
  removeFromParent() {
    const e = this.parent;
    return e !== null && e.remove(this), this;
  }
  clear() {
    return this.remove(...this.children);
  }
  attach(e) {
    return this.updateWorldMatrix(!0, !1), ri.copy(this.matrixWorld).invert(), e.parent !== null && (e.parent.updateWorldMatrix(!0, !1), ri.multiply(e.parent.matrixWorld)), e.applyMatrix4(ri), this.add(e), e.updateWorldMatrix(!1, !0), this;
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
    return this.updateWorldMatrix(!0, !1), this.matrixWorld.decompose(Mr, e, NS), e;
  }
  getWorldScale(e) {
    return this.updateWorldMatrix(!0, !1), this.matrixWorld.decompose(Mr, FS, e), e;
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
      const a = o(e.geometries), l = o(e.materials), c = o(e.textures), u = o(e.images), f = o(e.shapes), h = o(e.skeletons), m = o(e.animations), v = o(e.nodes);
      a.length > 0 && (i.geometries = a), l.length > 0 && (i.materials = l), c.length > 0 && (i.textures = c), u.length > 0 && (i.images = u), f.length > 0 && (i.shapes = f), h.length > 0 && (i.skeletons = h), m.length > 0 && (i.animations = m), v.length > 0 && (i.nodes = v);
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
Kt.DEFAULT_UP = /* @__PURE__ */ new H(0, 1, 0);
Kt.DEFAULT_MATRIX_AUTO_UPDATE = !0;
Kt.DEFAULT_MATRIX_WORLD_AUTO_UPDATE = !0;
const Pn = /* @__PURE__ */ new H(), ai = /* @__PURE__ */ new H(), hl = /* @__PURE__ */ new H(), oi = /* @__PURE__ */ new H(), Ps = /* @__PURE__ */ new H(), Ls = /* @__PURE__ */ new H(), xf = /* @__PURE__ */ new H(), dl = /* @__PURE__ */ new H(), pl = /* @__PURE__ */ new H(), ml = /* @__PURE__ */ new H();
let ha = !1;
class Sn {
  constructor(e = new H(), t = new H(), i = new H()) {
    this.a = e, this.b = t, this.c = i;
  }
  static getNormal(e, t, i, s) {
    s.subVectors(i, t), Pn.subVectors(e, t), s.cross(Pn);
    const r = s.lengthSq();
    return r > 0 ? s.multiplyScalar(1 / Math.sqrt(r)) : s.set(0, 0, 0);
  }
  // static/instance method to calculate barycentric coordinates
  // based on: http://www.blackpawn.com/texts/pointinpoly/default.html
  static getBarycoord(e, t, i, s, r) {
    Pn.subVectors(s, t), ai.subVectors(i, t), hl.subVectors(e, t);
    const o = Pn.dot(Pn), a = Pn.dot(ai), l = Pn.dot(hl), c = ai.dot(ai), u = ai.dot(hl), f = o * c - a * a;
    if (f === 0)
      return r.set(-2, -1, -1);
    const h = 1 / f, m = (c * l - a * u) * h, v = (o * u - a * l) * h;
    return r.set(1 - m - v, v, m);
  }
  static containsPoint(e, t, i, s) {
    return this.getBarycoord(e, t, i, s, oi), oi.x >= 0 && oi.y >= 0 && oi.x + oi.y <= 1;
  }
  static getUV(e, t, i, s, r, o, a, l) {
    return ha === !1 && (console.warn("THREE.Triangle.getUV() has been renamed to THREE.Triangle.getInterpolation()."), ha = !0), this.getInterpolation(e, t, i, s, r, o, a, l);
  }
  static getInterpolation(e, t, i, s, r, o, a, l) {
    return this.getBarycoord(e, t, i, s, oi), l.setScalar(0), l.addScaledVector(r, oi.x), l.addScaledVector(o, oi.y), l.addScaledVector(a, oi.z), l;
  }
  static isFrontFacing(e, t, i, s) {
    return Pn.subVectors(i, t), ai.subVectors(e, t), Pn.cross(ai).dot(s) < 0;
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
    return Pn.subVectors(this.c, this.b), ai.subVectors(this.a, this.b), Pn.cross(ai).length() * 0.5;
  }
  getMidpoint(e) {
    return e.addVectors(this.a, this.b).add(this.c).multiplyScalar(1 / 3);
  }
  getNormal(e) {
    return Sn.getNormal(this.a, this.b, this.c, e);
  }
  getPlane(e) {
    return e.setFromCoplanarPoints(this.a, this.b, this.c);
  }
  getBarycoord(e, t) {
    return Sn.getBarycoord(e, this.a, this.b, this.c, t);
  }
  getUV(e, t, i, s, r) {
    return ha === !1 && (console.warn("THREE.Triangle.getUV() has been renamed to THREE.Triangle.getInterpolation()."), ha = !0), Sn.getInterpolation(e, this.a, this.b, this.c, t, i, s, r);
  }
  getInterpolation(e, t, i, s, r) {
    return Sn.getInterpolation(e, this.a, this.b, this.c, t, i, s, r);
  }
  containsPoint(e) {
    return Sn.containsPoint(e, this.a, this.b, this.c);
  }
  isFrontFacing(e) {
    return Sn.isFrontFacing(this.a, this.b, this.c, e);
  }
  intersectsBox(e) {
    return e.intersectsTriangle(this);
  }
  closestPointToPoint(e, t) {
    const i = this.a, s = this.b, r = this.c;
    let o, a;
    Ps.subVectors(s, i), Ls.subVectors(r, i), dl.subVectors(e, i);
    const l = Ps.dot(dl), c = Ls.dot(dl);
    if (l <= 0 && c <= 0)
      return t.copy(i);
    pl.subVectors(e, s);
    const u = Ps.dot(pl), f = Ls.dot(pl);
    if (u >= 0 && f <= u)
      return t.copy(s);
    const h = l * f - u * c;
    if (h <= 0 && l >= 0 && u <= 0)
      return o = l / (l - u), t.copy(i).addScaledVector(Ps, o);
    ml.subVectors(e, r);
    const m = Ps.dot(ml), v = Ls.dot(ml);
    if (v >= 0 && m <= v)
      return t.copy(r);
    const _ = m * c - l * v;
    if (_ <= 0 && c >= 0 && v <= 0)
      return a = c / (c - v), t.copy(i).addScaledVector(Ls, a);
    const d = u * v - m * f;
    if (d <= 0 && f - u >= 0 && m - v >= 0)
      return xf.subVectors(r, s), a = (f - u) / (f - u + (m - v)), t.copy(s).addScaledVector(xf, a);
    const p = 1 / (d + _ + h);
    return o = _ * p, a = h * p, t.copy(i).addScaledVector(Ps, o).addScaledVector(Ls, a);
  }
  equals(e) {
    return e.a.equals(this.a) && e.b.equals(this.b) && e.c.equals(this.c);
  }
}
let zS = 0;
class ur extends vs {
  constructor() {
    super(), this.isMaterial = !0, Object.defineProperty(this, "id", { value: zS++ }), this.uuid = ji(), this.name = "", this.type = "Material", this.blending = Ks, this.side = Yn, this.vertexColors = !1, this.opacity = 1, this.transparent = !1, this.alphaHash = !1, this.blendSrc = Od, this.blendDst = Nd, this.blendEquation = js, this.blendSrcAlpha = null, this.blendDstAlpha = null, this.blendEquationAlpha = null, this.depthFunc = $l, this.depthTest = !0, this.depthWrite = !0, this.stencilWriteMask = 255, this.stencilFunc = uS, this.stencilRef = 0, this.stencilFuncMask = 255, this.stencilFail = tl, this.stencilZFail = tl, this.stencilZPass = tl, this.stencilWrite = !1, this.clippingPlanes = null, this.clipIntersection = !1, this.clipShadows = !1, this.shadowSide = null, this.colorWrite = !0, this.precision = null, this.polygonOffset = !1, this.polygonOffsetFactor = 0, this.polygonOffsetUnits = 0, this.dithering = !1, this.alphaToCoverage = !1, this.premultipliedAlpha = !1, this.forceSinglePass = !1, this.visible = !0, this.toneMapped = !0, this.userData = {}, this.version = 0, this._alphaTest = 0;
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
    i.uuid = this.uuid, i.type = this.type, this.name !== "" && (i.name = this.name), this.color && this.color.isColor && (i.color = this.color.getHex()), this.roughness !== void 0 && (i.roughness = this.roughness), this.metalness !== void 0 && (i.metalness = this.metalness), this.sheen !== void 0 && (i.sheen = this.sheen), this.sheenColor && this.sheenColor.isColor && (i.sheenColor = this.sheenColor.getHex()), this.sheenRoughness !== void 0 && (i.sheenRoughness = this.sheenRoughness), this.emissive && this.emissive.isColor && (i.emissive = this.emissive.getHex()), this.emissiveIntensity && this.emissiveIntensity !== 1 && (i.emissiveIntensity = this.emissiveIntensity), this.specular && this.specular.isColor && (i.specular = this.specular.getHex()), this.specularIntensity !== void 0 && (i.specularIntensity = this.specularIntensity), this.specularColor && this.specularColor.isColor && (i.specularColor = this.specularColor.getHex()), this.shininess !== void 0 && (i.shininess = this.shininess), this.clearcoat !== void 0 && (i.clearcoat = this.clearcoat), this.clearcoatRoughness !== void 0 && (i.clearcoatRoughness = this.clearcoatRoughness), this.clearcoatMap && this.clearcoatMap.isTexture && (i.clearcoatMap = this.clearcoatMap.toJSON(e).uuid), this.clearcoatRoughnessMap && this.clearcoatRoughnessMap.isTexture && (i.clearcoatRoughnessMap = this.clearcoatRoughnessMap.toJSON(e).uuid), this.clearcoatNormalMap && this.clearcoatNormalMap.isTexture && (i.clearcoatNormalMap = this.clearcoatNormalMap.toJSON(e).uuid, i.clearcoatNormalScale = this.clearcoatNormalScale.toArray()), this.iridescence !== void 0 && (i.iridescence = this.iridescence), this.iridescenceIOR !== void 0 && (i.iridescenceIOR = this.iridescenceIOR), this.iridescenceThicknessRange !== void 0 && (i.iridescenceThicknessRange = this.iridescenceThicknessRange), this.iridescenceMap && this.iridescenceMap.isTexture && (i.iridescenceMap = this.iridescenceMap.toJSON(e).uuid), this.iridescenceThicknessMap && this.iridescenceThicknessMap.isTexture && (i.iridescenceThicknessMap = this.iridescenceThicknessMap.toJSON(e).uuid), this.anisotropy !== void 0 && (i.anisotropy = this.anisotropy), this.anisotropyRotation !== void 0 && (i.anisotropyRotation = this.anisotropyRotation), this.anisotropyMap && this.anisotropyMap.isTexture && (i.anisotropyMap = this.anisotropyMap.toJSON(e).uuid), this.map && this.map.isTexture && (i.map = this.map.toJSON(e).uuid), this.matcap && this.matcap.isTexture && (i.matcap = this.matcap.toJSON(e).uuid), this.alphaMap && this.alphaMap.isTexture && (i.alphaMap = this.alphaMap.toJSON(e).uuid), this.lightMap && this.lightMap.isTexture && (i.lightMap = this.lightMap.toJSON(e).uuid, i.lightMapIntensity = this.lightMapIntensity), this.aoMap && this.aoMap.isTexture && (i.aoMap = this.aoMap.toJSON(e).uuid, i.aoMapIntensity = this.aoMapIntensity), this.bumpMap && this.bumpMap.isTexture && (i.bumpMap = this.bumpMap.toJSON(e).uuid, i.bumpScale = this.bumpScale), this.normalMap && this.normalMap.isTexture && (i.normalMap = this.normalMap.toJSON(e).uuid, i.normalMapType = this.normalMapType, i.normalScale = this.normalScale.toArray()), this.displacementMap && this.displacementMap.isTexture && (i.displacementMap = this.displacementMap.toJSON(e).uuid, i.displacementScale = this.displacementScale, i.displacementBias = this.displacementBias), this.roughnessMap && this.roughnessMap.isTexture && (i.roughnessMap = this.roughnessMap.toJSON(e).uuid), this.metalnessMap && this.metalnessMap.isTexture && (i.metalnessMap = this.metalnessMap.toJSON(e).uuid), this.emissiveMap && this.emissiveMap.isTexture && (i.emissiveMap = this.emissiveMap.toJSON(e).uuid), this.specularMap && this.specularMap.isTexture && (i.specularMap = this.specularMap.toJSON(e).uuid), this.specularIntensityMap && this.specularIntensityMap.isTexture && (i.specularIntensityMap = this.specularIntensityMap.toJSON(e).uuid), this.specularColorMap && this.specularColorMap.isTexture && (i.specularColorMap = this.specularColorMap.toJSON(e).uuid), this.envMap && this.envMap.isTexture && (i.envMap = this.envMap.toJSON(e).uuid, this.combine !== void 0 && (i.combine = this.combine)), this.envMapIntensity !== void 0 && (i.envMapIntensity = this.envMapIntensity), this.reflectivity !== void 0 && (i.reflectivity = this.reflectivity), this.refractionRatio !== void 0 && (i.refractionRatio = this.refractionRatio), this.gradientMap && this.gradientMap.isTexture && (i.gradientMap = this.gradientMap.toJSON(e).uuid), this.transmission !== void 0 && (i.transmission = this.transmission), this.transmissionMap && this.transmissionMap.isTexture && (i.transmissionMap = this.transmissionMap.toJSON(e).uuid), this.thickness !== void 0 && (i.thickness = this.thickness), this.thicknessMap && this.thicknessMap.isTexture && (i.thicknessMap = this.thicknessMap.toJSON(e).uuid), this.attenuationDistance !== void 0 && this.attenuationDistance !== 1 / 0 && (i.attenuationDistance = this.attenuationDistance), this.attenuationColor !== void 0 && (i.attenuationColor = this.attenuationColor.getHex()), this.size !== void 0 && (i.size = this.size), this.shadowSide !== null && (i.shadowSide = this.shadowSide), this.sizeAttenuation !== void 0 && (i.sizeAttenuation = this.sizeAttenuation), this.blending !== Ks && (i.blending = this.blending), this.side !== Yn && (i.side = this.side), this.vertexColors && (i.vertexColors = !0), this.opacity < 1 && (i.opacity = this.opacity), this.transparent === !0 && (i.transparent = this.transparent), i.depthFunc = this.depthFunc, i.depthTest = this.depthTest, i.depthWrite = this.depthWrite, i.colorWrite = this.colorWrite, i.stencilWrite = this.stencilWrite, i.stencilWriteMask = this.stencilWriteMask, i.stencilFunc = this.stencilFunc, i.stencilRef = this.stencilRef, i.stencilFuncMask = this.stencilFuncMask, i.stencilFail = this.stencilFail, i.stencilZFail = this.stencilZFail, i.stencilZPass = this.stencilZPass, this.rotation !== void 0 && this.rotation !== 0 && (i.rotation = this.rotation), this.polygonOffset === !0 && (i.polygonOffset = !0), this.polygonOffsetFactor !== 0 && (i.polygonOffsetFactor = this.polygonOffsetFactor), this.polygonOffsetUnits !== 0 && (i.polygonOffsetUnits = this.polygonOffsetUnits), this.linewidth !== void 0 && this.linewidth !== 1 && (i.linewidth = this.linewidth), this.dashSize !== void 0 && (i.dashSize = this.dashSize), this.gapSize !== void 0 && (i.gapSize = this.gapSize), this.scale !== void 0 && (i.scale = this.scale), this.dithering === !0 && (i.dithering = !0), this.alphaTest > 0 && (i.alphaTest = this.alphaTest), this.alphaHash === !0 && (i.alphaHash = this.alphaHash), this.alphaToCoverage === !0 && (i.alphaToCoverage = this.alphaToCoverage), this.premultipliedAlpha === !0 && (i.premultipliedAlpha = this.premultipliedAlpha), this.forceSinglePass === !0 && (i.forceSinglePass = this.forceSinglePass), this.wireframe === !0 && (i.wireframe = this.wireframe), this.wireframeLinewidth > 1 && (i.wireframeLinewidth = this.wireframeLinewidth), this.wireframeLinecap !== "round" && (i.wireframeLinecap = this.wireframeLinecap), this.wireframeLinejoin !== "round" && (i.wireframeLinejoin = this.wireframeLinejoin), this.flatShading === !0 && (i.flatShading = this.flatShading), this.visible === !1 && (i.visible = !1), this.toneMapped === !1 && (i.toneMapped = !1), this.fog === !1 && (i.fog = !1), Object.keys(this.userData).length > 0 && (i.userData = this.userData);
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
const Qd = {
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
}, Ln = { h: 0, s: 0, l: 0 }, da = { h: 0, s: 0, l: 0 };
function gl(n, e, t) {
  return t < 0 && (t += 1), t > 1 && (t -= 1), t < 1 / 6 ? n + (e - n) * 6 * t : t < 1 / 2 ? e : t < 2 / 3 ? n + (e - n) * 6 * (2 / 3 - t) : n;
}
class ct {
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
  setHex(e, t = Mt) {
    return e = Math.floor(e), this.r = (e >> 16 & 255) / 255, this.g = (e >> 8 & 255) / 255, this.b = (e & 255) / 255, Mn.toWorkingColorSpace(this, t), this;
  }
  setRGB(e, t, i, s = Mn.workingColorSpace) {
    return this.r = e, this.g = t, this.b = i, Mn.toWorkingColorSpace(this, s), this;
  }
  setHSL(e, t, i, s = Mn.workingColorSpace) {
    if (e = xS(e, 1), t = sn(t, 0, 1), i = sn(i, 0, 1), t === 0)
      this.r = this.g = this.b = i;
    else {
      const r = i <= 0.5 ? i * (1 + t) : i + t - i * t, o = 2 * i - r;
      this.r = gl(o, r, e + 1 / 3), this.g = gl(o, r, e), this.b = gl(o, r, e - 1 / 3);
    }
    return Mn.toWorkingColorSpace(this, s), this;
  }
  setStyle(e, t = Mt) {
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
  setColorName(e, t = Mt) {
    const i = Qd[e.toLowerCase()];
    return i !== void 0 ? this.setHex(i, t) : console.warn("THREE.Color: Unknown color " + e), this;
  }
  clone() {
    return new this.constructor(this.r, this.g, this.b);
  }
  copy(e) {
    return this.r = e.r, this.g = e.g, this.b = e.b, this;
  }
  copySRGBToLinear(e) {
    return this.r = Zs(e.r), this.g = Zs(e.g), this.b = Zs(e.b), this;
  }
  copyLinearToSRGB(e) {
    return this.r = sl(e.r), this.g = sl(e.g), this.b = sl(e.b), this;
  }
  convertSRGBToLinear() {
    return this.copySRGBToLinear(this), this;
  }
  convertLinearToSRGB() {
    return this.copyLinearToSRGB(this), this;
  }
  getHex(e = Mt) {
    return Mn.fromWorkingColorSpace(Wt.copy(this), e), Math.round(sn(Wt.r * 255, 0, 255)) * 65536 + Math.round(sn(Wt.g * 255, 0, 255)) * 256 + Math.round(sn(Wt.b * 255, 0, 255));
  }
  getHexString(e = Mt) {
    return ("000000" + this.getHex(e).toString(16)).slice(-6);
  }
  getHSL(e, t = Mn.workingColorSpace) {
    Mn.fromWorkingColorSpace(Wt.copy(this), t);
    const i = Wt.r, s = Wt.g, r = Wt.b, o = Math.max(i, s, r), a = Math.min(i, s, r);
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
  getRGB(e, t = Mn.workingColorSpace) {
    return Mn.fromWorkingColorSpace(Wt.copy(this), t), e.r = Wt.r, e.g = Wt.g, e.b = Wt.b, e;
  }
  getStyle(e = Mt) {
    Mn.fromWorkingColorSpace(Wt.copy(this), e);
    const t = Wt.r, i = Wt.g, s = Wt.b;
    return e !== Mt ? `color(${e} ${t.toFixed(3)} ${i.toFixed(3)} ${s.toFixed(3)})` : `rgb(${Math.round(t * 255)},${Math.round(i * 255)},${Math.round(s * 255)})`;
  }
  offsetHSL(e, t, i) {
    return this.getHSL(Ln), Ln.h += e, Ln.s += t, Ln.l += i, this.setHSL(Ln.h, Ln.s, Ln.l), this;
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
    this.getHSL(Ln), e.getHSL(da);
    const i = nl(Ln.h, da.h, t), s = nl(Ln.s, da.s, t), r = nl(Ln.l, da.l, t);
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
const Wt = /* @__PURE__ */ new ct();
ct.NAMES = Qd;
class ep extends ur {
  constructor(e) {
    super(), this.isMeshBasicMaterial = !0, this.type = "MeshBasicMaterial", this.color = new ct(16777215), this.map = null, this.lightMap = null, this.lightMapIntensity = 1, this.aoMap = null, this.aoMapIntensity = 1, this.specularMap = null, this.alphaMap = null, this.envMap = null, this.combine = Fd, this.reflectivity = 1, this.refractionRatio = 0.98, this.wireframe = !1, this.wireframeLinewidth = 1, this.wireframeLinecap = "round", this.wireframeLinejoin = "round", this.fog = !0, this.setValues(e);
  }
  copy(e) {
    return super.copy(e), this.color.copy(e.color), this.map = e.map, this.lightMap = e.lightMap, this.lightMapIntensity = e.lightMapIntensity, this.aoMap = e.aoMap, this.aoMapIntensity = e.aoMapIntensity, this.specularMap = e.specularMap, this.alphaMap = e.alphaMap, this.envMap = e.envMap, this.combine = e.combine, this.reflectivity = e.reflectivity, this.refractionRatio = e.refractionRatio, this.wireframe = e.wireframe, this.wireframeLinewidth = e.wireframeLinewidth, this.wireframeLinecap = e.wireframeLinecap, this.wireframeLinejoin = e.wireframeLinejoin, this.fog = e.fog, this;
  }
}
const Dt = /* @__PURE__ */ new H(), pa = /* @__PURE__ */ new We();
class Nn {
  constructor(e, t, i = !1) {
    if (Array.isArray(e))
      throw new TypeError("THREE.BufferAttribute: array should be a Typed Array.");
    this.isBufferAttribute = !0, this.name = "", this.array = e, this.itemSize = t, this.count = e !== void 0 ? e.length / t : 0, this.normalized = i, this.usage = Zl, this.updateRange = { offset: 0, count: -1 }, this.gpuType = pi, this.version = 0;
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
        pa.fromBufferAttribute(this, t), pa.applyMatrix3(e), this.setXY(t, pa.x, pa.y);
    else if (this.itemSize === 3)
      for (let t = 0, i = this.count; t < i; t++)
        Dt.fromBufferAttribute(this, t), Dt.applyMatrix3(e), this.setXYZ(t, Dt.x, Dt.y, Dt.z);
    return this;
  }
  applyMatrix4(e) {
    for (let t = 0, i = this.count; t < i; t++)
      Dt.fromBufferAttribute(this, t), Dt.applyMatrix4(e), this.setXYZ(t, Dt.x, Dt.y, Dt.z);
    return this;
  }
  applyNormalMatrix(e) {
    for (let t = 0, i = this.count; t < i; t++)
      Dt.fromBufferAttribute(this, t), Dt.applyNormalMatrix(e), this.setXYZ(t, Dt.x, Dt.y, Dt.z);
    return this;
  }
  transformDirection(e) {
    for (let t = 0, i = this.count; t < i; t++)
      Dt.fromBufferAttribute(this, t), Dt.transformDirection(e), this.setXYZ(t, Dt.x, Dt.y, Dt.z);
    return this;
  }
  set(e, t = 0) {
    return this.array.set(e, t), this;
  }
  getComponent(e, t) {
    let i = this.array[e * this.itemSize + t];
    return this.normalized && (i = di(i, this.array)), i;
  }
  setComponent(e, t, i) {
    return this.normalized && (i = gt(i, this.array)), this.array[e * this.itemSize + t] = i, this;
  }
  getX(e) {
    let t = this.array[e * this.itemSize];
    return this.normalized && (t = di(t, this.array)), t;
  }
  setX(e, t) {
    return this.normalized && (t = gt(t, this.array)), this.array[e * this.itemSize] = t, this;
  }
  getY(e) {
    let t = this.array[e * this.itemSize + 1];
    return this.normalized && (t = di(t, this.array)), t;
  }
  setY(e, t) {
    return this.normalized && (t = gt(t, this.array)), this.array[e * this.itemSize + 1] = t, this;
  }
  getZ(e) {
    let t = this.array[e * this.itemSize + 2];
    return this.normalized && (t = di(t, this.array)), t;
  }
  setZ(e, t) {
    return this.normalized && (t = gt(t, this.array)), this.array[e * this.itemSize + 2] = t, this;
  }
  getW(e) {
    let t = this.array[e * this.itemSize + 3];
    return this.normalized && (t = di(t, this.array)), t;
  }
  setW(e, t) {
    return this.normalized && (t = gt(t, this.array)), this.array[e * this.itemSize + 3] = t, this;
  }
  setXY(e, t, i) {
    return e *= this.itemSize, this.normalized && (t = gt(t, this.array), i = gt(i, this.array)), this.array[e + 0] = t, this.array[e + 1] = i, this;
  }
  setXYZ(e, t, i, s) {
    return e *= this.itemSize, this.normalized && (t = gt(t, this.array), i = gt(i, this.array), s = gt(s, this.array)), this.array[e + 0] = t, this.array[e + 1] = i, this.array[e + 2] = s, this;
  }
  setXYZW(e, t, i, s, r) {
    return e *= this.itemSize, this.normalized && (t = gt(t, this.array), i = gt(i, this.array), s = gt(s, this.array), r = gt(r, this.array)), this.array[e + 0] = t, this.array[e + 1] = i, this.array[e + 2] = s, this.array[e + 3] = r, this;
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
    return this.name !== "" && (e.name = this.name), this.usage !== Zl && (e.usage = this.usage), (this.updateRange.offset !== 0 || this.updateRange.count !== -1) && (e.updateRange = this.updateRange), e;
  }
}
class tp extends Nn {
  constructor(e, t, i) {
    super(new Uint16Array(e), t, i);
  }
}
class np extends Nn {
  constructor(e, t, i) {
    super(new Uint32Array(e), t, i);
  }
}
class vi extends Nn {
  constructor(e, t, i) {
    super(new Float32Array(e), t, i);
  }
}
let HS = 0;
const xn = /* @__PURE__ */ new Ct(), _l = /* @__PURE__ */ new Kt(), Ds = /* @__PURE__ */ new H(), un = /* @__PURE__ */ new Qr(), br = /* @__PURE__ */ new Qr(), kt = /* @__PURE__ */ new H();
class Ri extends vs {
  constructor() {
    super(), this.isBufferGeometry = !0, Object.defineProperty(this, "id", { value: HS++ }), this.uuid = ji(), this.name = "", this.type = "BufferGeometry", this.index = null, this.attributes = {}, this.morphAttributes = {}, this.morphTargetsRelative = !1, this.groups = [], this.boundingBox = null, this.boundingSphere = null, this.drawRange = { start: 0, count: 1 / 0 }, this.userData = {};
  }
  getIndex() {
    return this.index;
  }
  setIndex(e) {
    return Array.isArray(e) ? this.index = new ($d(e) ? np : tp)(e, 1) : this.index = e, this;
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
      const r = new st().getNormalMatrix(e);
      i.applyNormalMatrix(r), i.needsUpdate = !0;
    }
    const s = this.attributes.tangent;
    return s !== void 0 && (s.transformDirection(e), s.needsUpdate = !0), this.boundingBox !== null && this.computeBoundingBox(), this.boundingSphere !== null && this.computeBoundingSphere(), this;
  }
  applyQuaternion(e) {
    return xn.makeRotationFromQuaternion(e), this.applyMatrix4(xn), this;
  }
  rotateX(e) {
    return xn.makeRotationX(e), this.applyMatrix4(xn), this;
  }
  rotateY(e) {
    return xn.makeRotationY(e), this.applyMatrix4(xn), this;
  }
  rotateZ(e) {
    return xn.makeRotationZ(e), this.applyMatrix4(xn), this;
  }
  translate(e, t, i) {
    return xn.makeTranslation(e, t, i), this.applyMatrix4(xn), this;
  }
  scale(e, t, i) {
    return xn.makeScale(e, t, i), this.applyMatrix4(xn), this;
  }
  lookAt(e) {
    return _l.lookAt(e), _l.updateMatrix(), this.applyMatrix4(_l.matrix), this;
  }
  center() {
    return this.computeBoundingBox(), this.boundingBox.getCenter(Ds).negate(), this.translate(Ds.x, Ds.y, Ds.z), this;
  }
  setFromPoints(e) {
    const t = [];
    for (let i = 0, s = e.length; i < s; i++) {
      const r = e[i];
      t.push(r.x, r.y, r.z || 0);
    }
    return this.setAttribute("position", new vi(t, 3)), this;
  }
  computeBoundingBox() {
    this.boundingBox === null && (this.boundingBox = new Qr());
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
          un.setFromBufferAttribute(r), this.morphTargetsRelative ? (kt.addVectors(this.boundingBox.min, un.min), this.boundingBox.expandByPoint(kt), kt.addVectors(this.boundingBox.max, un.max), this.boundingBox.expandByPoint(kt)) : (this.boundingBox.expandByPoint(un.min), this.boundingBox.expandByPoint(un.max));
        }
    } else
      this.boundingBox.makeEmpty();
    (isNaN(this.boundingBox.min.x) || isNaN(this.boundingBox.min.y) || isNaN(this.boundingBox.min.z)) && console.error('THREE.BufferGeometry.computeBoundingBox(): Computed min/max have NaN values. The "position" attribute is likely to have NaN values.', this);
  }
  computeBoundingSphere() {
    this.boundingSphere === null && (this.boundingSphere = new wc());
    const e = this.attributes.position, t = this.morphAttributes.position;
    if (e && e.isGLBufferAttribute) {
      console.error('THREE.BufferGeometry.computeBoundingSphere(): GLBufferAttribute requires a manual bounding sphere. Alternatively set "mesh.frustumCulled" to "false".', this), this.boundingSphere.set(new H(), 1 / 0);
      return;
    }
    if (e) {
      const i = this.boundingSphere.center;
      if (un.setFromBufferAttribute(e), t)
        for (let r = 0, o = t.length; r < o; r++) {
          const a = t[r];
          br.setFromBufferAttribute(a), this.morphTargetsRelative ? (kt.addVectors(un.min, br.min), un.expandByPoint(kt), kt.addVectors(un.max, br.max), un.expandByPoint(kt)) : (un.expandByPoint(br.min), un.expandByPoint(br.max));
        }
      un.getCenter(i);
      let s = 0;
      for (let r = 0, o = e.count; r < o; r++)
        kt.fromBufferAttribute(e, r), s = Math.max(s, i.distanceToSquared(kt));
      if (t)
        for (let r = 0, o = t.length; r < o; r++) {
          const a = t[r], l = this.morphTargetsRelative;
          for (let c = 0, u = a.count; c < u; c++)
            kt.fromBufferAttribute(a, c), l && (Ds.fromBufferAttribute(e, c), kt.add(Ds)), s = Math.max(s, i.distanceToSquared(kt));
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
    this.hasAttribute("tangent") === !1 && this.setAttribute("tangent", new Nn(new Float32Array(4 * a), 4));
    const l = this.getAttribute("tangent").array, c = [], u = [];
    for (let w = 0; w < a; w++)
      c[w] = new H(), u[w] = new H();
    const f = new H(), h = new H(), m = new H(), v = new We(), _ = new We(), d = new We(), p = new H(), y = new H();
    function g(w, j, Y) {
      f.fromArray(s, w * 3), h.fromArray(s, j * 3), m.fromArray(s, Y * 3), v.fromArray(o, w * 2), _.fromArray(o, j * 2), d.fromArray(o, Y * 2), h.sub(f), m.sub(f), _.sub(v), d.sub(v);
      const N = 1 / (_.x * d.y - d.x * _.y);
      isFinite(N) && (p.copy(h).multiplyScalar(d.y).addScaledVector(m, -_.y).multiplyScalar(N), y.copy(m).multiplyScalar(_.x).addScaledVector(h, -d.x).multiplyScalar(N), c[w].add(p), c[j].add(p), c[Y].add(p), u[w].add(y), u[j].add(y), u[Y].add(y));
    }
    let T = this.groups;
    T.length === 0 && (T = [{
      start: 0,
      count: i.length
    }]);
    for (let w = 0, j = T.length; w < j; ++w) {
      const Y = T[w], N = Y.start, V = Y.count;
      for (let X = N, le = N + V; X < le; X += 3)
        g(
          i[X + 0],
          i[X + 1],
          i[X + 2]
        );
    }
    const R = new H(), P = new H(), A = new H(), G = new H();
    function S(w) {
      A.fromArray(r, w * 3), G.copy(A);
      const j = c[w];
      R.copy(j), R.sub(A.multiplyScalar(A.dot(j))).normalize(), P.crossVectors(G, j);
      const N = P.dot(u[w]) < 0 ? -1 : 1;
      l[w * 4] = R.x, l[w * 4 + 1] = R.y, l[w * 4 + 2] = R.z, l[w * 4 + 3] = N;
    }
    for (let w = 0, j = T.length; w < j; ++w) {
      const Y = T[w], N = Y.start, V = Y.count;
      for (let X = N, le = N + V; X < le; X += 3)
        S(i[X + 0]), S(i[X + 1]), S(i[X + 2]);
    }
  }
  computeVertexNormals() {
    const e = this.index, t = this.getAttribute("position");
    if (t !== void 0) {
      let i = this.getAttribute("normal");
      if (i === void 0)
        i = new Nn(new Float32Array(t.count * 3), 3), this.setAttribute("normal", i);
      else
        for (let h = 0, m = i.count; h < m; h++)
          i.setXYZ(h, 0, 0, 0);
      const s = new H(), r = new H(), o = new H(), a = new H(), l = new H(), c = new H(), u = new H(), f = new H();
      if (e)
        for (let h = 0, m = e.count; h < m; h += 3) {
          const v = e.getX(h + 0), _ = e.getX(h + 1), d = e.getX(h + 2);
          s.fromBufferAttribute(t, v), r.fromBufferAttribute(t, _), o.fromBufferAttribute(t, d), u.subVectors(o, r), f.subVectors(s, r), u.cross(f), a.fromBufferAttribute(i, v), l.fromBufferAttribute(i, _), c.fromBufferAttribute(i, d), a.add(u), l.add(u), c.add(u), i.setXYZ(v, a.x, a.y, a.z), i.setXYZ(_, l.x, l.y, l.z), i.setXYZ(d, c.x, c.y, c.z);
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
      kt.fromBufferAttribute(e, t), kt.normalize(), e.setXYZ(t, kt.x, kt.y, kt.z);
  }
  toNonIndexed() {
    function e(a, l) {
      const c = a.array, u = a.itemSize, f = a.normalized, h = new c.constructor(l.length * u);
      let m = 0, v = 0;
      for (let _ = 0, d = l.length; _ < d; _++) {
        a.isInterleavedBufferAttribute ? m = l[_] * a.data.stride + a.offset : m = l[_] * u;
        for (let p = 0; p < u; p++)
          h[v++] = c[m++];
      }
      return new Nn(h, u, f);
    }
    if (this.index === null)
      return console.warn("THREE.BufferGeometry.toNonIndexed(): BufferGeometry is already non-indexed."), this;
    const t = new Ri(), i = this.index.array, s = this.attributes;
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
const yf = /* @__PURE__ */ new Ct(), ns = /* @__PURE__ */ new Zd(), ma = /* @__PURE__ */ new wc(), Mf = /* @__PURE__ */ new H(), Is = /* @__PURE__ */ new H(), Us = /* @__PURE__ */ new H(), Os = /* @__PURE__ */ new H(), vl = /* @__PURE__ */ new H(), ga = /* @__PURE__ */ new H(), _a = /* @__PURE__ */ new We(), va = /* @__PURE__ */ new We(), xa = /* @__PURE__ */ new We(), bf = /* @__PURE__ */ new H(), Sf = /* @__PURE__ */ new H(), Ef = /* @__PURE__ */ new H(), ya = /* @__PURE__ */ new H(), Ma = /* @__PURE__ */ new H();
class xt extends Kt {
  constructor(e = new Ri(), t = new ep()) {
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
      ga.set(0, 0, 0);
      for (let l = 0, c = r.length; l < c; l++) {
        const u = a[l], f = r[l];
        u !== 0 && (vl.fromBufferAttribute(f, e), o ? ga.addScaledVector(vl, u) : ga.addScaledVector(vl.sub(t), u));
      }
      t.add(ga);
    }
    return t;
  }
  raycast(e, t) {
    const i = this.geometry, s = this.material, r = this.matrixWorld;
    s !== void 0 && (i.boundingSphere === null && i.computeBoundingSphere(), ma.copy(i.boundingSphere), ma.applyMatrix4(r), ns.copy(e.ray).recast(e.near), !(ma.containsPoint(ns.origin) === !1 && (ns.intersectSphere(ma, Mf) === null || ns.origin.distanceToSquared(Mf) > (e.far - e.near) ** 2)) && (yf.copy(r).invert(), ns.copy(e.ray).applyMatrix4(yf), !(i.boundingBox !== null && ns.intersectsBox(i.boundingBox) === !1) && this._computeIntersections(e, t, ns)));
  }
  _computeIntersections(e, t, i) {
    let s;
    const r = this.geometry, o = this.material, a = r.index, l = r.attributes.position, c = r.attributes.uv, u = r.attributes.uv1, f = r.attributes.normal, h = r.groups, m = r.drawRange;
    if (a !== null)
      if (Array.isArray(o))
        for (let v = 0, _ = h.length; v < _; v++) {
          const d = h[v], p = o[d.materialIndex], y = Math.max(d.start, m.start), g = Math.min(a.count, Math.min(d.start + d.count, m.start + m.count));
          for (let T = y, R = g; T < R; T += 3) {
            const P = a.getX(T), A = a.getX(T + 1), G = a.getX(T + 2);
            s = ba(this, p, e, i, c, u, f, P, A, G), s && (s.faceIndex = Math.floor(T / 3), s.face.materialIndex = d.materialIndex, t.push(s));
          }
        }
      else {
        const v = Math.max(0, m.start), _ = Math.min(a.count, m.start + m.count);
        for (let d = v, p = _; d < p; d += 3) {
          const y = a.getX(d), g = a.getX(d + 1), T = a.getX(d + 2);
          s = ba(this, o, e, i, c, u, f, y, g, T), s && (s.faceIndex = Math.floor(d / 3), t.push(s));
        }
      }
    else if (l !== void 0)
      if (Array.isArray(o))
        for (let v = 0, _ = h.length; v < _; v++) {
          const d = h[v], p = o[d.materialIndex], y = Math.max(d.start, m.start), g = Math.min(l.count, Math.min(d.start + d.count, m.start + m.count));
          for (let T = y, R = g; T < R; T += 3) {
            const P = T, A = T + 1, G = T + 2;
            s = ba(this, p, e, i, c, u, f, P, A, G), s && (s.faceIndex = Math.floor(T / 3), s.face.materialIndex = d.materialIndex, t.push(s));
          }
        }
      else {
        const v = Math.max(0, m.start), _ = Math.min(l.count, m.start + m.count);
        for (let d = v, p = _; d < p; d += 3) {
          const y = d, g = d + 1, T = d + 2;
          s = ba(this, o, e, i, c, u, f, y, g, T), s && (s.faceIndex = Math.floor(d / 3), t.push(s));
        }
      }
  }
}
function GS(n, e, t, i, s, r, o, a) {
  let l;
  if (e.side === on ? l = i.intersectTriangle(o, r, s, !0, a) : l = i.intersectTriangle(s, r, o, e.side === Yn, a), l === null) return null;
  Ma.copy(a), Ma.applyMatrix4(n.matrixWorld);
  const c = t.ray.origin.distanceTo(Ma);
  return c < t.near || c > t.far ? null : {
    distance: c,
    point: Ma.clone(),
    object: n
  };
}
function ba(n, e, t, i, s, r, o, a, l, c) {
  n.getVertexPosition(a, Is), n.getVertexPosition(l, Us), n.getVertexPosition(c, Os);
  const u = GS(n, e, t, i, Is, Us, Os, ya);
  if (u) {
    s && (_a.fromBufferAttribute(s, a), va.fromBufferAttribute(s, l), xa.fromBufferAttribute(s, c), u.uv = Sn.getInterpolation(ya, Is, Us, Os, _a, va, xa, new We())), r && (_a.fromBufferAttribute(r, a), va.fromBufferAttribute(r, l), xa.fromBufferAttribute(r, c), u.uv1 = Sn.getInterpolation(ya, Is, Us, Os, _a, va, xa, new We()), u.uv2 = u.uv1), o && (bf.fromBufferAttribute(o, a), Sf.fromBufferAttribute(o, l), Ef.fromBufferAttribute(o, c), u.normal = Sn.getInterpolation(ya, Is, Us, Os, bf, Sf, Ef, new H()), u.normal.dot(i.direction) > 0 && u.normal.multiplyScalar(-1));
    const f = {
      a,
      b: l,
      c,
      normal: new H(),
      materialIndex: 0
    };
    Sn.getNormal(Is, Us, Os, f.normal), u.face = f;
  }
  return u;
}
class Rt extends Ri {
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
    v("z", "y", "x", -1, -1, i, t, e, o, r, 0), v("z", "y", "x", 1, -1, i, t, -e, o, r, 1), v("x", "z", "y", 1, 1, e, i, t, s, o, 2), v("x", "z", "y", 1, -1, e, i, -t, s, o, 3), v("x", "y", "z", 1, -1, e, t, i, s, r, 4), v("x", "y", "z", -1, -1, e, t, -i, s, r, 5), this.setIndex(l), this.setAttribute("position", new vi(c, 3)), this.setAttribute("normal", new vi(u, 3)), this.setAttribute("uv", new vi(f, 2));
    function v(_, d, p, y, g, T, R, P, A, G, S) {
      const w = T / A, j = R / G, Y = T / 2, N = R / 2, V = P / 2, X = A + 1, le = G + 1;
      let W = 0, K = 0;
      const ge = new H();
      for (let be = 0; be < le; be++) {
        const q = be * j - N;
        for (let O = 0; O < X; O++) {
          const te = O * w - Y;
          ge[_] = te * y, ge[d] = q * g, ge[p] = V, c.push(ge.x, ge.y, ge.z), ge[_] = 0, ge[d] = 0, ge[p] = P > 0 ? 1 : -1, u.push(ge.x, ge.y, ge.z), f.push(O / A), f.push(1 - be / G), W += 1;
        }
      }
      for (let be = 0; be < G; be++)
        for (let q = 0; q < A; q++) {
          const O = h + q + X * be, te = h + q + X * (be + 1), ye = h + (q + 1) + X * (be + 1), Ae = h + (q + 1) + X * be;
          l.push(O, te, Ae), l.push(te, ye, Ae), K += 6;
        }
      a.addGroup(m, K, S), m += K, h += W;
    }
  }
  copy(e) {
    return super.copy(e), this.parameters = Object.assign({}, e.parameters), this;
  }
  static fromJSON(e) {
    return new Rt(e.width, e.height, e.depth, e.widthSegments, e.heightSegments, e.depthSegments);
  }
}
function or(n) {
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
function en(n) {
  const e = {};
  for (let t = 0; t < n.length; t++) {
    const i = or(n[t]);
    for (const s in i)
      e[s] = i[s];
  }
  return e;
}
function VS(n) {
  const e = [];
  for (let t = 0; t < n.length; t++)
    e.push(n[t].clone());
  return e;
}
function ip(n) {
  return n.getRenderTarget() === null ? n.outputColorSpace : Kn;
}
const sp = { clone: or, merge: en };
var WS = `void main() {
	gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
}`, jS = `void main() {
	gl_FragColor = vec4( 1.0, 0.0, 0.0, 1.0 );
}`;
class Ti extends ur {
  constructor(e) {
    super(), this.isShaderMaterial = !0, this.type = "ShaderMaterial", this.defines = {}, this.uniforms = {}, this.uniformsGroups = [], this.vertexShader = WS, this.fragmentShader = jS, this.linewidth = 1, this.wireframe = !1, this.wireframeLinewidth = 1, this.fog = !1, this.lights = !1, this.clipping = !1, this.forceSinglePass = !0, this.extensions = {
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
    return super.copy(e), this.fragmentShader = e.fragmentShader, this.vertexShader = e.vertexShader, this.uniforms = or(e.uniforms), this.uniformsGroups = VS(e.uniformsGroups), this.defines = Object.assign({}, e.defines), this.wireframe = e.wireframe, this.wireframeLinewidth = e.wireframeLinewidth, this.fog = e.fog, this.lights = e.lights, this.clipping = e.clipping, this.extensions = Object.assign({}, e.extensions), this.glslVersion = e.glslVersion, this;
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
class rp extends Kt {
  constructor() {
    super(), this.isCamera = !0, this.type = "Camera", this.matrixWorldInverse = new Ct(), this.projectionMatrix = new Ct(), this.projectionMatrixInverse = new Ct(), this.coordinateSystem = mi;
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
class hn extends rp {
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
    this.fov = Ql * 2 * Math.atan(t), this.updateProjectionMatrix();
  }
  /**
   * Calculates the focal length from the current .fov and .filmGauge.
   */
  getFocalLength() {
    const e = Math.tan(Fa * 0.5 * this.fov);
    return 0.5 * this.getFilmHeight() / e;
  }
  getEffectiveFOV() {
    return Ql * 2 * Math.atan(
      Math.tan(Fa * 0.5 * this.fov) / this.zoom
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
    let t = e * Math.tan(Fa * 0.5 * this.fov) / this.zoom, i = 2 * t, s = this.aspect * i, r = -0.5 * s;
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
const Ns = -90, Fs = 1;
class XS extends Kt {
  constructor(e, t, i) {
    super(), this.type = "CubeCamera", this.renderTarget = i, this.coordinateSystem = null;
    const s = new hn(Ns, Fs, e, t);
    s.layers = this.layers, this.add(s);
    const r = new hn(Ns, Fs, e, t);
    r.layers = this.layers, this.add(r);
    const o = new hn(Ns, Fs, e, t);
    o.layers = this.layers, this.add(o);
    const a = new hn(Ns, Fs, e, t);
    a.layers = this.layers, this.add(a);
    const l = new hn(Ns, Fs, e, t);
    l.layers = this.layers, this.add(l);
    const c = new hn(Ns, Fs, e, t);
    c.layers = this.layers, this.add(c);
  }
  updateCoordinateSystem() {
    const e = this.coordinateSystem, t = this.children.concat(), [i, s, r, o, a, l] = t;
    for (const c of t) this.remove(c);
    if (e === mi)
      i.up.set(0, 1, 0), i.lookAt(1, 0, 0), s.up.set(0, 1, 0), s.lookAt(-1, 0, 0), r.up.set(0, 0, -1), r.lookAt(0, 1, 0), o.up.set(0, 0, 1), o.lookAt(0, -1, 0), a.up.set(0, 1, 0), a.lookAt(0, 0, 1), l.up.set(0, 1, 0), l.lookAt(0, 0, -1);
    else if (e === Ja)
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
class ap extends Yt {
  constructor(e, t, i, s, r, o, a, l, c, u) {
    e = e !== void 0 ? e : [], t = t !== void 0 ? t : ir, super(e, t, i, s, r, o, a, l, c, u), this.isCubeTexture = !0, this.flipY = !1;
  }
  get images() {
    return this.image;
  }
  set images(e) {
    this.image = e;
  }
}
class $S extends Ei {
  constructor(e = 1, t = {}) {
    super(e, e, t), this.isWebGLCubeRenderTarget = !0;
    const i = { width: e, height: e, depth: 1 }, s = [i, i, i, i, i, i];
    t.encoding !== void 0 && (Fr("THREE.WebGLCubeRenderTarget: option.encoding has been replaced by option.colorSpace."), t.colorSpace = t.encoding === gs ? Mt : _s), this.texture = new ap(s, t.mapping, t.wrapS, t.wrapT, t.magFilter, t.minFilter, t.format, t.type, t.anisotropy, t.colorSpace), this.texture.isRenderTargetTexture = !0, this.texture.generateMipmaps = t.generateMipmaps !== void 0 ? t.generateMipmaps : !1, this.texture.minFilter = t.minFilter !== void 0 ? t.minFilter : bn;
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
    }, s = new Rt(5, 5, 5), r = new Ti({
      name: "CubemapFromEquirect",
      uniforms: or(i.uniforms),
      vertexShader: i.vertexShader,
      fragmentShader: i.fragmentShader,
      side: on,
      blending: _i
    });
    r.uniforms.tEquirect.value = t;
    const o = new xt(s, r), a = t.minFilter;
    return t.minFilter === $r && (t.minFilter = bn), new XS(1, 10, this).update(e, o), t.minFilter = a, o.geometry.dispose(), o.material.dispose(), this;
  }
  clear(e, t, i, s) {
    const r = e.getRenderTarget();
    for (let o = 0; o < 6; o++)
      e.setRenderTarget(this, o), e.clear(t, i, s);
    e.setRenderTarget(r);
  }
}
const xl = /* @__PURE__ */ new H(), qS = /* @__PURE__ */ new H(), YS = /* @__PURE__ */ new st();
class Fi {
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
    const s = xl.subVectors(i, t).cross(qS.subVectors(e, t)).normalize();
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
    const i = e.delta(xl), s = this.normal.dot(i);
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
    const i = t || YS.getNormalMatrix(e), s = this.coplanarPoint(xl).applyMatrix4(e), r = this.normal.applyMatrix3(i).normalize();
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
const is = /* @__PURE__ */ new wc(), Sa = /* @__PURE__ */ new H();
class Rc {
  constructor(e = new Fi(), t = new Fi(), i = new Fi(), s = new Fi(), r = new Fi(), o = new Fi()) {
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
  setFromProjectionMatrix(e, t = mi) {
    const i = this.planes, s = e.elements, r = s[0], o = s[1], a = s[2], l = s[3], c = s[4], u = s[5], f = s[6], h = s[7], m = s[8], v = s[9], _ = s[10], d = s[11], p = s[12], y = s[13], g = s[14], T = s[15];
    if (i[0].setComponents(l - r, h - c, d - m, T - p).normalize(), i[1].setComponents(l + r, h + c, d + m, T + p).normalize(), i[2].setComponents(l + o, h + u, d + v, T + y).normalize(), i[3].setComponents(l - o, h - u, d - v, T - y).normalize(), i[4].setComponents(l - a, h - f, d - _, T - g).normalize(), t === mi)
      i[5].setComponents(l + a, h + f, d + _, T + g).normalize();
    else if (t === Ja)
      i[5].setComponents(a, f, _, g).normalize();
    else
      throw new Error("THREE.Frustum.setFromProjectionMatrix(): Invalid coordinate system: " + t);
    return this;
  }
  intersectsObject(e) {
    if (e.boundingSphere !== void 0)
      e.boundingSphere === null && e.computeBoundingSphere(), is.copy(e.boundingSphere).applyMatrix4(e.matrixWorld);
    else {
      const t = e.geometry;
      t.boundingSphere === null && t.computeBoundingSphere(), is.copy(t.boundingSphere).applyMatrix4(e.matrixWorld);
    }
    return this.intersectsSphere(is);
  }
  intersectsSprite(e) {
    return is.center.set(0, 0, 0), is.radius = 0.7071067811865476, is.applyMatrix4(e.matrixWorld), this.intersectsSphere(is);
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
      if (Sa.x = s.normal.x > 0 ? e.max.x : e.min.x, Sa.y = s.normal.y > 0 ? e.max.y : e.min.y, Sa.z = s.normal.z > 0 ? e.max.z : e.min.z, s.distanceToPoint(Sa) < 0)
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
function op() {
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
function KS(n, e) {
  const t = e.isWebGL2, i = /* @__PURE__ */ new WeakMap();
  function s(c, u) {
    const f = c.array, h = c.usage, m = n.createBuffer();
    n.bindBuffer(u, m), n.bufferData(u, f, h), c.onUploadCallback();
    let v;
    if (f instanceof Float32Array)
      v = n.FLOAT;
    else if (f instanceof Uint16Array)
      if (c.isFloat16BufferAttribute)
        if (t)
          v = n.HALF_FLOAT;
        else
          throw new Error("THREE.WebGLAttributes: Usage of Float16BufferAttribute requires WebGL2.");
      else
        v = n.UNSIGNED_SHORT;
    else if (f instanceof Int16Array)
      v = n.SHORT;
    else if (f instanceof Uint32Array)
      v = n.UNSIGNED_INT;
    else if (f instanceof Int32Array)
      v = n.INT;
    else if (f instanceof Int8Array)
      v = n.BYTE;
    else if (f instanceof Uint8Array)
      v = n.UNSIGNED_BYTE;
    else if (f instanceof Uint8ClampedArray)
      v = n.UNSIGNED_BYTE;
    else
      throw new Error("THREE.WebGLAttributes: Unsupported buffer data format: " + f);
    return {
      buffer: m,
      type: v,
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
class Cc extends Ri {
  constructor(e = 1, t = 1, i = 1, s = 1) {
    super(), this.type = "PlaneGeometry", this.parameters = {
      width: e,
      height: t,
      widthSegments: i,
      heightSegments: s
    };
    const r = e / 2, o = t / 2, a = Math.floor(i), l = Math.floor(s), c = a + 1, u = l + 1, f = e / a, h = t / l, m = [], v = [], _ = [], d = [];
    for (let p = 0; p < u; p++) {
      const y = p * h - o;
      for (let g = 0; g < c; g++) {
        const T = g * f - r;
        v.push(T, -y, 0), _.push(0, 0, 1), d.push(g / a), d.push(1 - p / l);
      }
    }
    for (let p = 0; p < l; p++)
      for (let y = 0; y < a; y++) {
        const g = y + c * p, T = y + c * (p + 1), R = y + 1 + c * (p + 1), P = y + 1 + c * p;
        m.push(g, T, P), m.push(T, R, P);
      }
    this.setIndex(m), this.setAttribute("position", new vi(v, 3)), this.setAttribute("normal", new vi(_, 3)), this.setAttribute("uv", new vi(d, 2));
  }
  copy(e) {
    return super.copy(e), this.parameters = Object.assign({}, e.parameters), this;
  }
  static fromJSON(e) {
    return new Cc(e.width, e.height, e.widthSegments, e.heightSegments);
  }
}
var ZS = `#ifdef USE_ALPHAHASH
	if ( diffuseColor.a < getAlphaHashThreshold( vPosition ) ) discard;
#endif`, JS = `#ifdef USE_ALPHAHASH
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
#endif`, QS = `#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, vAlphaMapUv ).g;
#endif`, eE = `#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`, tE = `#ifdef USE_ALPHATEST
	if ( diffuseColor.a < alphaTest ) discard;
#endif`, nE = `#ifdef USE_ALPHATEST
	uniform float alphaTest;
#endif`, iE = `#ifdef USE_AOMAP
	float ambientOcclusion = ( texture2D( aoMap, vAoMapUv ).r - 1.0 ) * aoMapIntensity + 1.0;
	reflectedLight.indirectDiffuse *= ambientOcclusion;
	#if defined( USE_ENVMAP ) && defined( STANDARD )
		float dotNV = saturate( dot( geometry.normal, geometry.viewDir ) );
		reflectedLight.indirectSpecular *= computeSpecularOcclusion( dotNV, ambientOcclusion, material.roughness );
	#endif
#endif`, sE = `#ifdef USE_AOMAP
	uniform sampler2D aoMap;
	uniform float aoMapIntensity;
#endif`, rE = `vec3 transformed = vec3( position );
#ifdef USE_ALPHAHASH
	vPosition = vec3( position );
#endif`, aE = `vec3 objectNormal = vec3( normal );
#ifdef USE_TANGENT
	vec3 objectTangent = vec3( tangent.xyz );
#endif`, oE = `float G_BlinnPhong_Implicit( ) {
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
} // validated`, lE = `#ifdef USE_IRIDESCENCE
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
#endif`, cE = `#ifdef USE_BUMPMAP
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
#endif`, uE = `#if NUM_CLIPPING_PLANES > 0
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
#endif`, fE = `#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
	uniform vec4 clippingPlanes[ NUM_CLIPPING_PLANES ];
#endif`, hE = `#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
#endif`, dE = `#if NUM_CLIPPING_PLANES > 0
	vClipPosition = - mvPosition.xyz;
#endif`, pE = `#if defined( USE_COLOR_ALPHA )
	diffuseColor *= vColor;
#elif defined( USE_COLOR )
	diffuseColor.rgb *= vColor;
#endif`, mE = `#if defined( USE_COLOR_ALPHA )
	varying vec4 vColor;
#elif defined( USE_COLOR )
	varying vec3 vColor;
#endif`, gE = `#if defined( USE_COLOR_ALPHA )
	varying vec4 vColor;
#elif defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR )
	varying vec3 vColor;
#endif`, _E = `#if defined( USE_COLOR_ALPHA )
	vColor = vec4( 1.0 );
#elif defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR )
	vColor = vec3( 1.0 );
#endif
#ifdef USE_COLOR
	vColor *= color;
#endif
#ifdef USE_INSTANCING_COLOR
	vColor.xyz *= instanceColor.xyz;
#endif`, vE = `#define PI 3.141592653589793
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
} // validated`, xE = `#ifdef ENVMAP_TYPE_CUBE_UV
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
#endif`, yE = `vec3 transformedNormal = objectNormal;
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
#endif`, ME = `#ifdef USE_DISPLACEMENTMAP
	uniform sampler2D displacementMap;
	uniform float displacementScale;
	uniform float displacementBias;
#endif`, bE = `#ifdef USE_DISPLACEMENTMAP
	transformed += normalize( objectNormal ) * ( texture2D( displacementMap, vDisplacementMapUv ).x * displacementScale + displacementBias );
#endif`, SE = `#ifdef USE_EMISSIVEMAP
	vec4 emissiveColor = texture2D( emissiveMap, vEmissiveMapUv );
	totalEmissiveRadiance *= emissiveColor.rgb;
#endif`, EE = `#ifdef USE_EMISSIVEMAP
	uniform sampler2D emissiveMap;
#endif`, TE = "gl_FragColor = linearToOutputTexel( gl_FragColor );", AE = `vec4 LinearToLinear( in vec4 value ) {
	return value;
}
vec4 LinearTosRGB( in vec4 value ) {
	return vec4( mix( pow( value.rgb, vec3( 0.41666 ) ) * 1.055 - vec3( 0.055 ), value.rgb * 12.92, vec3( lessThanEqual( value.rgb, vec3( 0.0031308 ) ) ) ), value.a );
}`, wE = `#ifdef USE_ENVMAP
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
#endif`, RE = `#ifdef USE_ENVMAP
	uniform float envMapIntensity;
	uniform float flipEnvMap;
	#ifdef ENVMAP_TYPE_CUBE
		uniform samplerCube envMap;
	#else
		uniform sampler2D envMap;
	#endif
	
#endif`, CE = `#ifdef USE_ENVMAP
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
#endif`, PE = `#ifdef USE_ENVMAP
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		
		varying vec3 vWorldPosition;
	#else
		varying vec3 vReflect;
		uniform float refractionRatio;
	#endif
#endif`, LE = `#ifdef USE_ENVMAP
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
#endif`, DE = `#ifdef USE_FOG
	vFogDepth = - mvPosition.z;
#endif`, IE = `#ifdef USE_FOG
	varying float vFogDepth;
#endif`, UE = `#ifdef USE_FOG
	#ifdef FOG_EXP2
		float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
	#else
		float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
	#endif
	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif`, OE = `#ifdef USE_FOG
	uniform vec3 fogColor;
	varying float vFogDepth;
	#ifdef FOG_EXP2
		uniform float fogDensity;
	#else
		uniform float fogNear;
		uniform float fogFar;
	#endif
#endif`, NE = `#ifdef USE_GRADIENTMAP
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
}`, FE = `#ifdef USE_LIGHTMAP
	vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
	vec3 lightMapIrradiance = lightMapTexel.rgb * lightMapIntensity;
	reflectedLight.indirectDiffuse += lightMapIrradiance;
#endif`, kE = `#ifdef USE_LIGHTMAP
	uniform sampler2D lightMap;
	uniform float lightMapIntensity;
#endif`, BE = `LambertMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularStrength = specularStrength;`, zE = `varying vec3 vViewPosition;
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
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Lambert`, HE = `uniform bool receiveShadow;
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
#endif`, GE = `#ifdef USE_ENVMAP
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
#endif`, VE = `ToonMaterial material;
material.diffuseColor = diffuseColor.rgb;`, WE = `varying vec3 vViewPosition;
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
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Toon`, jE = `BlinnPhongMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularColor = specular;
material.specularShininess = shininess;
material.specularStrength = specularStrength;`, XE = `varying vec3 vViewPosition;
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
#define RE_IndirectDiffuse		RE_IndirectDiffuse_BlinnPhong`, $E = `PhysicalMaterial material;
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
#endif`, qE = `struct PhysicalMaterial {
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
}`, YE = `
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
#endif`, KE = `#if defined( RE_IndirectDiffuse )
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
#endif`, ZE = `#if defined( RE_IndirectDiffuse )
	RE_IndirectDiffuse( irradiance, geometry, material, reflectedLight );
#endif
#if defined( RE_IndirectSpecular )
	RE_IndirectSpecular( radiance, iblIrradiance, clearcoatRadiance, geometry, material, reflectedLight );
#endif`, JE = `#if defined( USE_LOGDEPTHBUF ) && defined( USE_LOGDEPTHBUF_EXT )
	gl_FragDepthEXT = vIsPerspective == 0.0 ? gl_FragCoord.z : log2( vFragDepth ) * logDepthBufFC * 0.5;
#endif`, QE = `#if defined( USE_LOGDEPTHBUF ) && defined( USE_LOGDEPTHBUF_EXT )
	uniform float logDepthBufFC;
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`, eT = `#ifdef USE_LOGDEPTHBUF
	#ifdef USE_LOGDEPTHBUF_EXT
		varying float vFragDepth;
		varying float vIsPerspective;
	#else
		uniform float logDepthBufFC;
	#endif
#endif`, tT = `#ifdef USE_LOGDEPTHBUF
	#ifdef USE_LOGDEPTHBUF_EXT
		vFragDepth = 1.0 + gl_Position.w;
		vIsPerspective = float( isPerspectiveMatrix( projectionMatrix ) );
	#else
		if ( isPerspectiveMatrix( projectionMatrix ) ) {
			gl_Position.z = log2( max( EPSILON, gl_Position.w + 1.0 ) ) * logDepthBufFC - 1.0;
			gl_Position.z *= gl_Position.w;
		}
	#endif
#endif`, nT = `#ifdef USE_MAP
	vec4 sampledDiffuseColor = texture2D( map, vMapUv );
	#ifdef DECODE_VIDEO_TEXTURE
		sampledDiffuseColor = vec4( mix( pow( sampledDiffuseColor.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), sampledDiffuseColor.rgb * 0.0773993808, vec3( lessThanEqual( sampledDiffuseColor.rgb, vec3( 0.04045 ) ) ) ), sampledDiffuseColor.w );
	
	#endif
	diffuseColor *= sampledDiffuseColor;
#endif`, iT = `#ifdef USE_MAP
	uniform sampler2D map;
#endif`, sT = `#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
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
#endif`, rT = `#if defined( USE_POINTS_UV )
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
#endif`, aT = `float metalnessFactor = metalness;
#ifdef USE_METALNESSMAP
	vec4 texelMetalness = texture2D( metalnessMap, vMetalnessMapUv );
	metalnessFactor *= texelMetalness.b;
#endif`, oT = `#ifdef USE_METALNESSMAP
	uniform sampler2D metalnessMap;
#endif`, lT = `#if defined( USE_MORPHCOLORS ) && defined( MORPHTARGETS_TEXTURE )
	vColor *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		#if defined( USE_COLOR_ALPHA )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor += getMorph( gl_VertexID, i, 2 ) * morphTargetInfluences[ i ];
		#elif defined( USE_COLOR )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor += getMorph( gl_VertexID, i, 2 ).rgb * morphTargetInfluences[ i ];
		#endif
	}
#endif`, cT = `#ifdef USE_MORPHNORMALS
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
#endif`, uT = `#ifdef USE_MORPHTARGETS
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
#endif`, fT = `#ifdef USE_MORPHTARGETS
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
#endif`, hT = `float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;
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
vec3 geometryNormal = normal;`, dT = `#ifdef USE_NORMALMAP_OBJECTSPACE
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
#endif`, pT = `#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`, mT = `#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`, gT = `#ifndef FLAT_SHADED
	vNormal = normalize( transformedNormal );
	#ifdef USE_TANGENT
		vTangent = normalize( transformedTangent );
		vBitangent = normalize( cross( vNormal, vTangent ) * tangent.w );
	#endif
#endif`, _T = `#ifdef USE_NORMALMAP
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
#endif`, vT = `#ifdef USE_CLEARCOAT
	vec3 clearcoatNormal = geometryNormal;
#endif`, xT = `#ifdef USE_CLEARCOAT_NORMALMAP
	vec3 clearcoatMapN = texture2D( clearcoatNormalMap, vClearcoatNormalMapUv ).xyz * 2.0 - 1.0;
	clearcoatMapN.xy *= clearcoatNormalScale;
	clearcoatNormal = normalize( tbn2 * clearcoatMapN );
#endif`, yT = `#ifdef USE_CLEARCOATMAP
	uniform sampler2D clearcoatMap;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform sampler2D clearcoatNormalMap;
	uniform vec2 clearcoatNormalScale;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform sampler2D clearcoatRoughnessMap;
#endif`, MT = `#ifdef USE_IRIDESCENCEMAP
	uniform sampler2D iridescenceMap;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform sampler2D iridescenceThicknessMap;
#endif`, bT = `#ifdef OPAQUE
diffuseColor.a = 1.0;
#endif
#ifdef USE_TRANSMISSION
diffuseColor.a *= material.transmissionAlpha;
#endif
gl_FragColor = vec4( outgoingLight, diffuseColor.a );`, ST = `vec3 packNormalToRGB( const in vec3 normal ) {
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
}`, ET = `#ifdef PREMULTIPLIED_ALPHA
	gl_FragColor.rgb *= gl_FragColor.a;
#endif`, TT = `vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_INSTANCING
	mvPosition = instanceMatrix * mvPosition;
#endif
mvPosition = modelViewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;`, AT = `#ifdef DITHERING
	gl_FragColor.rgb = dithering( gl_FragColor.rgb );
#endif`, wT = `#ifdef DITHERING
	vec3 dithering( vec3 color ) {
		float grid_position = rand( gl_FragCoord.xy );
		vec3 dither_shift_RGB = vec3( 0.25 / 255.0, -0.25 / 255.0, 0.25 / 255.0 );
		dither_shift_RGB = mix( 2.0 * dither_shift_RGB, -2.0 * dither_shift_RGB, grid_position );
		return color + dither_shift_RGB;
	}
#endif`, RT = `float roughnessFactor = roughness;
#ifdef USE_ROUGHNESSMAP
	vec4 texelRoughness = texture2D( roughnessMap, vRoughnessMapUv );
	roughnessFactor *= texelRoughness.g;
#endif`, CT = `#ifdef USE_ROUGHNESSMAP
	uniform sampler2D roughnessMap;
#endif`, PT = `#if NUM_SPOT_LIGHT_COORDS > 0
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
#endif`, LT = `#if NUM_SPOT_LIGHT_COORDS > 0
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
#endif`, DT = `#if ( defined( USE_SHADOWMAP ) && ( NUM_DIR_LIGHT_SHADOWS > 0 || NUM_POINT_LIGHT_SHADOWS > 0 ) ) || ( NUM_SPOT_LIGHT_COORDS > 0 )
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
#endif`, IT = `float getShadowMask() {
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
}`, UT = `#ifdef USE_SKINNING
	mat4 boneMatX = getBoneMatrix( skinIndex.x );
	mat4 boneMatY = getBoneMatrix( skinIndex.y );
	mat4 boneMatZ = getBoneMatrix( skinIndex.z );
	mat4 boneMatW = getBoneMatrix( skinIndex.w );
#endif`, OT = `#ifdef USE_SKINNING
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
#endif`, NT = `#ifdef USE_SKINNING
	vec4 skinVertex = bindMatrix * vec4( transformed, 1.0 );
	vec4 skinned = vec4( 0.0 );
	skinned += boneMatX * skinVertex * skinWeight.x;
	skinned += boneMatY * skinVertex * skinWeight.y;
	skinned += boneMatZ * skinVertex * skinWeight.z;
	skinned += boneMatW * skinVertex * skinWeight.w;
	transformed = ( bindMatrixInverse * skinned ).xyz;
#endif`, FT = `#ifdef USE_SKINNING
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
#endif`, kT = `float specularStrength;
#ifdef USE_SPECULARMAP
	vec4 texelSpecular = texture2D( specularMap, vSpecularMapUv );
	specularStrength = texelSpecular.r;
#else
	specularStrength = 1.0;
#endif`, BT = `#ifdef USE_SPECULARMAP
	uniform sampler2D specularMap;
#endif`, zT = `#if defined( TONE_MAPPING )
	gl_FragColor.rgb = toneMapping( gl_FragColor.rgb );
#endif`, HT = `#ifndef saturate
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
vec3 CustomToneMapping( vec3 color ) { return color; }`, GT = `#ifdef USE_TRANSMISSION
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
#endif`, VT = `#ifdef USE_TRANSMISSION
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
#endif`, WT = `#if defined( USE_UV ) || defined( USE_ANISOTROPY )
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
#endif`, jT = `#if defined( USE_UV ) || defined( USE_ANISOTROPY )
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
#endif`, XT = `#if defined( USE_UV ) || defined( USE_ANISOTROPY )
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
#endif`, $T = `#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0
	vec4 worldPosition = vec4( transformed, 1.0 );
	#ifdef USE_INSTANCING
		worldPosition = instanceMatrix * worldPosition;
	#endif
	worldPosition = modelMatrix * worldPosition;
#endif`;
const qT = `varying vec2 vUv;
uniform mat3 uvTransform;
void main() {
	vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	gl_Position = vec4( position.xy, 1.0, 1.0 );
}`, YT = `uniform sampler2D t2D;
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
}`, KT = `varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`, ZT = `#ifdef ENVMAP_TYPE_CUBE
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
}`, JT = `varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`, QT = `uniform samplerCube tCube;
uniform float tFlip;
uniform float opacity;
varying vec3 vWorldDirection;
void main() {
	vec4 texColor = textureCube( tCube, vec3( tFlip * vWorldDirection.x, vWorldDirection.yz ) );
	gl_FragColor = texColor;
	gl_FragColor.a *= opacity;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`, e1 = `#include <common>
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
}`, t1 = `#if DEPTH_PACKING == 3200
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
}`, n1 = `#define DISTANCE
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
}`, i1 = `#define DISTANCE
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
}`, s1 = `varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
}`, r1 = `uniform sampler2D tEquirect;
varying vec3 vWorldDirection;
#include <common>
void main() {
	vec3 direction = normalize( vWorldDirection );
	vec2 sampleUV = equirectUv( direction );
	gl_FragColor = texture2D( tEquirect, sampleUV );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`, a1 = `uniform float scale;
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
}`, o1 = `uniform vec3 diffuse;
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
}`, l1 = `#include <common>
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
}`, c1 = `uniform vec3 diffuse;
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
}`, u1 = `#define LAMBERT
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
}`, f1 = `#define LAMBERT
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
}`, h1 = `#define MATCAP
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
}`, d1 = `#define MATCAP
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
}`, p1 = `#define NORMAL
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
}`, m1 = `#define NORMAL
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
}`, g1 = `#define PHONG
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
}`, _1 = `#define PHONG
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
}`, v1 = `#define STANDARD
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
}`, x1 = `#define STANDARD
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
}`, y1 = `#define TOON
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
}`, M1 = `#define TOON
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
}`, b1 = `uniform float size;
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
}`, S1 = `uniform vec3 diffuse;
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
}`, E1 = `#include <common>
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
}`, T1 = `uniform vec3 color;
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
}`, A1 = `uniform float rotation;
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
}`, w1 = `uniform vec3 diffuse;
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
}`, nt = {
  alphahash_fragment: ZS,
  alphahash_pars_fragment: JS,
  alphamap_fragment: QS,
  alphamap_pars_fragment: eE,
  alphatest_fragment: tE,
  alphatest_pars_fragment: nE,
  aomap_fragment: iE,
  aomap_pars_fragment: sE,
  begin_vertex: rE,
  beginnormal_vertex: aE,
  bsdfs: oE,
  iridescence_fragment: lE,
  bumpmap_pars_fragment: cE,
  clipping_planes_fragment: uE,
  clipping_planes_pars_fragment: fE,
  clipping_planes_pars_vertex: hE,
  clipping_planes_vertex: dE,
  color_fragment: pE,
  color_pars_fragment: mE,
  color_pars_vertex: gE,
  color_vertex: _E,
  common: vE,
  cube_uv_reflection_fragment: xE,
  defaultnormal_vertex: yE,
  displacementmap_pars_vertex: ME,
  displacementmap_vertex: bE,
  emissivemap_fragment: SE,
  emissivemap_pars_fragment: EE,
  colorspace_fragment: TE,
  colorspace_pars_fragment: AE,
  envmap_fragment: wE,
  envmap_common_pars_fragment: RE,
  envmap_pars_fragment: CE,
  envmap_pars_vertex: PE,
  envmap_physical_pars_fragment: GE,
  envmap_vertex: LE,
  fog_vertex: DE,
  fog_pars_vertex: IE,
  fog_fragment: UE,
  fog_pars_fragment: OE,
  gradientmap_pars_fragment: NE,
  lightmap_fragment: FE,
  lightmap_pars_fragment: kE,
  lights_lambert_fragment: BE,
  lights_lambert_pars_fragment: zE,
  lights_pars_begin: HE,
  lights_toon_fragment: VE,
  lights_toon_pars_fragment: WE,
  lights_phong_fragment: jE,
  lights_phong_pars_fragment: XE,
  lights_physical_fragment: $E,
  lights_physical_pars_fragment: qE,
  lights_fragment_begin: YE,
  lights_fragment_maps: KE,
  lights_fragment_end: ZE,
  logdepthbuf_fragment: JE,
  logdepthbuf_pars_fragment: QE,
  logdepthbuf_pars_vertex: eT,
  logdepthbuf_vertex: tT,
  map_fragment: nT,
  map_pars_fragment: iT,
  map_particle_fragment: sT,
  map_particle_pars_fragment: rT,
  metalnessmap_fragment: aT,
  metalnessmap_pars_fragment: oT,
  morphcolor_vertex: lT,
  morphnormal_vertex: cT,
  morphtarget_pars_vertex: uT,
  morphtarget_vertex: fT,
  normal_fragment_begin: hT,
  normal_fragment_maps: dT,
  normal_pars_fragment: pT,
  normal_pars_vertex: mT,
  normal_vertex: gT,
  normalmap_pars_fragment: _T,
  clearcoat_normal_fragment_begin: vT,
  clearcoat_normal_fragment_maps: xT,
  clearcoat_pars_fragment: yT,
  iridescence_pars_fragment: MT,
  opaque_fragment: bT,
  packing: ST,
  premultiplied_alpha_fragment: ET,
  project_vertex: TT,
  dithering_fragment: AT,
  dithering_pars_fragment: wT,
  roughnessmap_fragment: RT,
  roughnessmap_pars_fragment: CT,
  shadowmap_pars_fragment: PT,
  shadowmap_pars_vertex: LT,
  shadowmap_vertex: DT,
  shadowmask_pars_fragment: IT,
  skinbase_vertex: UT,
  skinning_pars_vertex: OT,
  skinning_vertex: NT,
  skinnormal_vertex: FT,
  specularmap_fragment: kT,
  specularmap_pars_fragment: BT,
  tonemapping_fragment: zT,
  tonemapping_pars_fragment: HT,
  transmission_fragment: GT,
  transmission_pars_fragment: VT,
  uv_pars_fragment: WT,
  uv_pars_vertex: jT,
  uv_vertex: XT,
  worldpos_vertex: $T,
  background_vert: qT,
  background_frag: YT,
  backgroundCube_vert: KT,
  backgroundCube_frag: ZT,
  cube_vert: JT,
  cube_frag: QT,
  depth_vert: e1,
  depth_frag: t1,
  distanceRGBA_vert: n1,
  distanceRGBA_frag: i1,
  equirect_vert: s1,
  equirect_frag: r1,
  linedashed_vert: a1,
  linedashed_frag: o1,
  meshbasic_vert: l1,
  meshbasic_frag: c1,
  meshlambert_vert: u1,
  meshlambert_frag: f1,
  meshmatcap_vert: h1,
  meshmatcap_frag: d1,
  meshnormal_vert: p1,
  meshnormal_frag: m1,
  meshphong_vert: g1,
  meshphong_frag: _1,
  meshphysical_vert: v1,
  meshphysical_frag: x1,
  meshtoon_vert: y1,
  meshtoon_frag: M1,
  points_vert: b1,
  points_frag: S1,
  shadow_vert: E1,
  shadow_frag: T1,
  sprite_vert: A1,
  sprite_frag: w1
}, Ne = {
  common: {
    diffuse: { value: /* @__PURE__ */ new ct(16777215) },
    opacity: { value: 1 },
    map: { value: null },
    mapTransform: { value: /* @__PURE__ */ new st() },
    alphaMap: { value: null },
    alphaMapTransform: { value: /* @__PURE__ */ new st() },
    alphaTest: { value: 0 }
  },
  specularmap: {
    specularMap: { value: null },
    specularMapTransform: { value: /* @__PURE__ */ new st() }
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
    aoMapTransform: { value: /* @__PURE__ */ new st() }
  },
  lightmap: {
    lightMap: { value: null },
    lightMapIntensity: { value: 1 },
    lightMapTransform: { value: /* @__PURE__ */ new st() }
  },
  bumpmap: {
    bumpMap: { value: null },
    bumpMapTransform: { value: /* @__PURE__ */ new st() },
    bumpScale: { value: 1 }
  },
  normalmap: {
    normalMap: { value: null },
    normalMapTransform: { value: /* @__PURE__ */ new st() },
    normalScale: { value: /* @__PURE__ */ new We(1, 1) }
  },
  displacementmap: {
    displacementMap: { value: null },
    displacementMapTransform: { value: /* @__PURE__ */ new st() },
    displacementScale: { value: 1 },
    displacementBias: { value: 0 }
  },
  emissivemap: {
    emissiveMap: { value: null },
    emissiveMapTransform: { value: /* @__PURE__ */ new st() }
  },
  metalnessmap: {
    metalnessMap: { value: null },
    metalnessMapTransform: { value: /* @__PURE__ */ new st() }
  },
  roughnessmap: {
    roughnessMap: { value: null },
    roughnessMapTransform: { value: /* @__PURE__ */ new st() }
  },
  gradientmap: {
    gradientMap: { value: null }
  },
  fog: {
    fogDensity: { value: 25e-5 },
    fogNear: { value: 1 },
    fogFar: { value: 2e3 },
    fogColor: { value: /* @__PURE__ */ new ct(16777215) }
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
    diffuse: { value: /* @__PURE__ */ new ct(16777215) },
    opacity: { value: 1 },
    size: { value: 1 },
    scale: { value: 1 },
    map: { value: null },
    alphaMap: { value: null },
    alphaMapTransform: { value: /* @__PURE__ */ new st() },
    alphaTest: { value: 0 },
    uvTransform: { value: /* @__PURE__ */ new st() }
  },
  sprite: {
    diffuse: { value: /* @__PURE__ */ new ct(16777215) },
    opacity: { value: 1 },
    center: { value: /* @__PURE__ */ new We(0.5, 0.5) },
    rotation: { value: 0 },
    map: { value: null },
    mapTransform: { value: /* @__PURE__ */ new st() },
    alphaMap: { value: null },
    alphaMapTransform: { value: /* @__PURE__ */ new st() },
    alphaTest: { value: 0 }
  }
}, Vn = {
  basic: {
    uniforms: /* @__PURE__ */ en([
      Ne.common,
      Ne.specularmap,
      Ne.envmap,
      Ne.aomap,
      Ne.lightmap,
      Ne.fog
    ]),
    vertexShader: nt.meshbasic_vert,
    fragmentShader: nt.meshbasic_frag
  },
  lambert: {
    uniforms: /* @__PURE__ */ en([
      Ne.common,
      Ne.specularmap,
      Ne.envmap,
      Ne.aomap,
      Ne.lightmap,
      Ne.emissivemap,
      Ne.bumpmap,
      Ne.normalmap,
      Ne.displacementmap,
      Ne.fog,
      Ne.lights,
      {
        emissive: { value: /* @__PURE__ */ new ct(0) }
      }
    ]),
    vertexShader: nt.meshlambert_vert,
    fragmentShader: nt.meshlambert_frag
  },
  phong: {
    uniforms: /* @__PURE__ */ en([
      Ne.common,
      Ne.specularmap,
      Ne.envmap,
      Ne.aomap,
      Ne.lightmap,
      Ne.emissivemap,
      Ne.bumpmap,
      Ne.normalmap,
      Ne.displacementmap,
      Ne.fog,
      Ne.lights,
      {
        emissive: { value: /* @__PURE__ */ new ct(0) },
        specular: { value: /* @__PURE__ */ new ct(1118481) },
        shininess: { value: 30 }
      }
    ]),
    vertexShader: nt.meshphong_vert,
    fragmentShader: nt.meshphong_frag
  },
  standard: {
    uniforms: /* @__PURE__ */ en([
      Ne.common,
      Ne.envmap,
      Ne.aomap,
      Ne.lightmap,
      Ne.emissivemap,
      Ne.bumpmap,
      Ne.normalmap,
      Ne.displacementmap,
      Ne.roughnessmap,
      Ne.metalnessmap,
      Ne.fog,
      Ne.lights,
      {
        emissive: { value: /* @__PURE__ */ new ct(0) },
        roughness: { value: 1 },
        metalness: { value: 0 },
        envMapIntensity: { value: 1 }
        // temporary
      }
    ]),
    vertexShader: nt.meshphysical_vert,
    fragmentShader: nt.meshphysical_frag
  },
  toon: {
    uniforms: /* @__PURE__ */ en([
      Ne.common,
      Ne.aomap,
      Ne.lightmap,
      Ne.emissivemap,
      Ne.bumpmap,
      Ne.normalmap,
      Ne.displacementmap,
      Ne.gradientmap,
      Ne.fog,
      Ne.lights,
      {
        emissive: { value: /* @__PURE__ */ new ct(0) }
      }
    ]),
    vertexShader: nt.meshtoon_vert,
    fragmentShader: nt.meshtoon_frag
  },
  matcap: {
    uniforms: /* @__PURE__ */ en([
      Ne.common,
      Ne.bumpmap,
      Ne.normalmap,
      Ne.displacementmap,
      Ne.fog,
      {
        matcap: { value: null }
      }
    ]),
    vertexShader: nt.meshmatcap_vert,
    fragmentShader: nt.meshmatcap_frag
  },
  points: {
    uniforms: /* @__PURE__ */ en([
      Ne.points,
      Ne.fog
    ]),
    vertexShader: nt.points_vert,
    fragmentShader: nt.points_frag
  },
  dashed: {
    uniforms: /* @__PURE__ */ en([
      Ne.common,
      Ne.fog,
      {
        scale: { value: 1 },
        dashSize: { value: 1 },
        totalSize: { value: 2 }
      }
    ]),
    vertexShader: nt.linedashed_vert,
    fragmentShader: nt.linedashed_frag
  },
  depth: {
    uniforms: /* @__PURE__ */ en([
      Ne.common,
      Ne.displacementmap
    ]),
    vertexShader: nt.depth_vert,
    fragmentShader: nt.depth_frag
  },
  normal: {
    uniforms: /* @__PURE__ */ en([
      Ne.common,
      Ne.bumpmap,
      Ne.normalmap,
      Ne.displacementmap,
      {
        opacity: { value: 1 }
      }
    ]),
    vertexShader: nt.meshnormal_vert,
    fragmentShader: nt.meshnormal_frag
  },
  sprite: {
    uniforms: /* @__PURE__ */ en([
      Ne.sprite,
      Ne.fog
    ]),
    vertexShader: nt.sprite_vert,
    fragmentShader: nt.sprite_frag
  },
  background: {
    uniforms: {
      uvTransform: { value: /* @__PURE__ */ new st() },
      t2D: { value: null },
      backgroundIntensity: { value: 1 }
    },
    vertexShader: nt.background_vert,
    fragmentShader: nt.background_frag
  },
  backgroundCube: {
    uniforms: {
      envMap: { value: null },
      flipEnvMap: { value: -1 },
      backgroundBlurriness: { value: 0 },
      backgroundIntensity: { value: 1 }
    },
    vertexShader: nt.backgroundCube_vert,
    fragmentShader: nt.backgroundCube_frag
  },
  cube: {
    uniforms: {
      tCube: { value: null },
      tFlip: { value: -1 },
      opacity: { value: 1 }
    },
    vertexShader: nt.cube_vert,
    fragmentShader: nt.cube_frag
  },
  equirect: {
    uniforms: {
      tEquirect: { value: null }
    },
    vertexShader: nt.equirect_vert,
    fragmentShader: nt.equirect_frag
  },
  distanceRGBA: {
    uniforms: /* @__PURE__ */ en([
      Ne.common,
      Ne.displacementmap,
      {
        referencePosition: { value: /* @__PURE__ */ new H() },
        nearDistance: { value: 1 },
        farDistance: { value: 1e3 }
      }
    ]),
    vertexShader: nt.distanceRGBA_vert,
    fragmentShader: nt.distanceRGBA_frag
  },
  shadow: {
    uniforms: /* @__PURE__ */ en([
      Ne.lights,
      Ne.fog,
      {
        color: { value: /* @__PURE__ */ new ct(0) },
        opacity: { value: 1 }
      }
    ]),
    vertexShader: nt.shadow_vert,
    fragmentShader: nt.shadow_frag
  }
};
Vn.physical = {
  uniforms: /* @__PURE__ */ en([
    Vn.standard.uniforms,
    {
      clearcoat: { value: 0 },
      clearcoatMap: { value: null },
      clearcoatMapTransform: { value: /* @__PURE__ */ new st() },
      clearcoatNormalMap: { value: null },
      clearcoatNormalMapTransform: { value: /* @__PURE__ */ new st() },
      clearcoatNormalScale: { value: /* @__PURE__ */ new We(1, 1) },
      clearcoatRoughness: { value: 0 },
      clearcoatRoughnessMap: { value: null },
      clearcoatRoughnessMapTransform: { value: /* @__PURE__ */ new st() },
      iridescence: { value: 0 },
      iridescenceMap: { value: null },
      iridescenceMapTransform: { value: /* @__PURE__ */ new st() },
      iridescenceIOR: { value: 1.3 },
      iridescenceThicknessMinimum: { value: 100 },
      iridescenceThicknessMaximum: { value: 400 },
      iridescenceThicknessMap: { value: null },
      iridescenceThicknessMapTransform: { value: /* @__PURE__ */ new st() },
      sheen: { value: 0 },
      sheenColor: { value: /* @__PURE__ */ new ct(0) },
      sheenColorMap: { value: null },
      sheenColorMapTransform: { value: /* @__PURE__ */ new st() },
      sheenRoughness: { value: 1 },
      sheenRoughnessMap: { value: null },
      sheenRoughnessMapTransform: { value: /* @__PURE__ */ new st() },
      transmission: { value: 0 },
      transmissionMap: { value: null },
      transmissionMapTransform: { value: /* @__PURE__ */ new st() },
      transmissionSamplerSize: { value: /* @__PURE__ */ new We() },
      transmissionSamplerMap: { value: null },
      thickness: { value: 0 },
      thicknessMap: { value: null },
      thicknessMapTransform: { value: /* @__PURE__ */ new st() },
      attenuationDistance: { value: 0 },
      attenuationColor: { value: /* @__PURE__ */ new ct(0) },
      specularColor: { value: /* @__PURE__ */ new ct(1, 1, 1) },
      specularColorMap: { value: null },
      specularColorMapTransform: { value: /* @__PURE__ */ new st() },
      specularIntensity: { value: 1 },
      specularIntensityMap: { value: null },
      specularIntensityMapTransform: { value: /* @__PURE__ */ new st() },
      anisotropyVector: { value: /* @__PURE__ */ new We() },
      anisotropyMap: { value: null },
      anisotropyMapTransform: { value: /* @__PURE__ */ new st() }
    }
  ]),
  vertexShader: nt.meshphysical_vert,
  fragmentShader: nt.meshphysical_frag
};
const Ea = { r: 0, b: 0, g: 0 };
function R1(n, e, t, i, s, r, o) {
  const a = new ct(0);
  let l = r === !0 ? 0 : 1, c, u, f = null, h = 0, m = null;
  function v(d, p) {
    let y = !1, g = p.isScene === !0 ? p.background : null;
    g && g.isTexture && (g = (p.backgroundBlurriness > 0 ? t : e).get(g)), g === null ? _(a, l) : g && g.isColor && (_(g, 1), y = !0);
    const T = n.xr.getEnvironmentBlendMode();
    T === "additive" ? i.buffers.color.setClear(0, 0, 0, 1, o) : T === "alpha-blend" && i.buffers.color.setClear(0, 0, 0, 0, o), (n.autoClear || y) && n.clear(n.autoClearColor, n.autoClearDepth, n.autoClearStencil), g && (g.isCubeTexture || g.mapping === _o) ? (u === void 0 && (u = new xt(
      new Rt(1, 1, 1),
      new Ti({
        name: "BackgroundCubeMaterial",
        uniforms: or(Vn.backgroundCube.uniforms),
        vertexShader: Vn.backgroundCube.vertexShader,
        fragmentShader: Vn.backgroundCube.fragmentShader,
        side: on,
        depthTest: !1,
        depthWrite: !1,
        fog: !1
      })
    ), u.geometry.deleteAttribute("normal"), u.geometry.deleteAttribute("uv"), u.onBeforeRender = function(R, P, A) {
      this.matrixWorld.copyPosition(A.matrixWorld);
    }, Object.defineProperty(u.material, "envMap", {
      get: function() {
        return this.uniforms.envMap.value;
      }
    }), s.update(u)), u.material.uniforms.envMap.value = g, u.material.uniforms.flipEnvMap.value = g.isCubeTexture && g.isRenderTargetTexture === !1 ? -1 : 1, u.material.uniforms.backgroundBlurriness.value = p.backgroundBlurriness, u.material.uniforms.backgroundIntensity.value = p.backgroundIntensity, u.material.toneMapped = g.colorSpace !== Mt, (f !== g || h !== g.version || m !== n.toneMapping) && (u.material.needsUpdate = !0, f = g, h = g.version, m = n.toneMapping), u.layers.enableAll(), d.unshift(u, u.geometry, u.material, 0, 0, null)) : g && g.isTexture && (c === void 0 && (c = new xt(
      new Cc(2, 2),
      new Ti({
        name: "BackgroundMaterial",
        uniforms: or(Vn.background.uniforms),
        vertexShader: Vn.background.vertexShader,
        fragmentShader: Vn.background.fragmentShader,
        side: Yn,
        depthTest: !1,
        depthWrite: !1,
        fog: !1
      })
    ), c.geometry.deleteAttribute("normal"), Object.defineProperty(c.material, "map", {
      get: function() {
        return this.uniforms.t2D.value;
      }
    }), s.update(c)), c.material.uniforms.t2D.value = g, c.material.uniforms.backgroundIntensity.value = p.backgroundIntensity, c.material.toneMapped = g.colorSpace !== Mt, g.matrixAutoUpdate === !0 && g.updateMatrix(), c.material.uniforms.uvTransform.value.copy(g.matrix), (f !== g || h !== g.version || m !== n.toneMapping) && (c.material.needsUpdate = !0, f = g, h = g.version, m = n.toneMapping), c.layers.enableAll(), d.unshift(c, c.geometry, c.material, 0, 0, null));
  }
  function _(d, p) {
    d.getRGB(Ea, ip(n)), i.buffers.color.setClear(Ea.r, Ea.g, Ea.b, p, o);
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
    render: v
  };
}
function C1(n, e, t, i) {
  const s = n.getParameter(n.MAX_VERTEX_ATTRIBS), r = i.isWebGL2 ? null : e.get("OES_vertex_array_object"), o = i.isWebGL2 || r !== null, a = {}, l = d(null);
  let c = l, u = !1;
  function f(V, X, le, W, K) {
    let ge = !1;
    if (o) {
      const be = _(W, le, X);
      c !== be && (c = be, m(c.object)), ge = p(V, W, le, K), ge && y(V, W, le, K);
    } else {
      const be = X.wireframe === !0;
      (c.geometry !== W.id || c.program !== le.id || c.wireframe !== be) && (c.geometry = W.id, c.program = le.id, c.wireframe = be, ge = !0);
    }
    K !== null && t.update(K, n.ELEMENT_ARRAY_BUFFER), (ge || u) && (u = !1, G(V, X, le, W), K !== null && n.bindBuffer(n.ELEMENT_ARRAY_BUFFER, t.get(K).buffer));
  }
  function h() {
    return i.isWebGL2 ? n.createVertexArray() : r.createVertexArrayOES();
  }
  function m(V) {
    return i.isWebGL2 ? n.bindVertexArray(V) : r.bindVertexArrayOES(V);
  }
  function v(V) {
    return i.isWebGL2 ? n.deleteVertexArray(V) : r.deleteVertexArrayOES(V);
  }
  function _(V, X, le) {
    const W = le.wireframe === !0;
    let K = a[V.id];
    K === void 0 && (K = {}, a[V.id] = K);
    let ge = K[X.id];
    ge === void 0 && (ge = {}, K[X.id] = ge);
    let be = ge[W];
    return be === void 0 && (be = d(h()), ge[W] = be), be;
  }
  function d(V) {
    const X = [], le = [], W = [];
    for (let K = 0; K < s; K++)
      X[K] = 0, le[K] = 0, W[K] = 0;
    return {
      // for backward compatibility on non-VAO support browser
      geometry: null,
      program: null,
      wireframe: !1,
      newAttributes: X,
      enabledAttributes: le,
      attributeDivisors: W,
      object: V,
      attributes: {},
      index: null
    };
  }
  function p(V, X, le, W) {
    const K = c.attributes, ge = X.attributes;
    let be = 0;
    const q = le.getAttributes();
    for (const O in q)
      if (q[O].location >= 0) {
        const ye = K[O];
        let Ae = ge[O];
        if (Ae === void 0 && (O === "instanceMatrix" && V.instanceMatrix && (Ae = V.instanceMatrix), O === "instanceColor" && V.instanceColor && (Ae = V.instanceColor)), ye === void 0 || ye.attribute !== Ae || Ae && ye.data !== Ae.data) return !0;
        be++;
      }
    return c.attributesNum !== be || c.index !== W;
  }
  function y(V, X, le, W) {
    const K = {}, ge = X.attributes;
    let be = 0;
    const q = le.getAttributes();
    for (const O in q)
      if (q[O].location >= 0) {
        let ye = ge[O];
        ye === void 0 && (O === "instanceMatrix" && V.instanceMatrix && (ye = V.instanceMatrix), O === "instanceColor" && V.instanceColor && (ye = V.instanceColor));
        const Ae = {};
        Ae.attribute = ye, ye && ye.data && (Ae.data = ye.data), K[O] = Ae, be++;
      }
    c.attributes = K, c.attributesNum = be, c.index = W;
  }
  function g() {
    const V = c.newAttributes;
    for (let X = 0, le = V.length; X < le; X++)
      V[X] = 0;
  }
  function T(V) {
    R(V, 0);
  }
  function R(V, X) {
    const le = c.newAttributes, W = c.enabledAttributes, K = c.attributeDivisors;
    le[V] = 1, W[V] === 0 && (n.enableVertexAttribArray(V), W[V] = 1), K[V] !== X && ((i.isWebGL2 ? n : e.get("ANGLE_instanced_arrays"))[i.isWebGL2 ? "vertexAttribDivisor" : "vertexAttribDivisorANGLE"](V, X), K[V] = X);
  }
  function P() {
    const V = c.newAttributes, X = c.enabledAttributes;
    for (let le = 0, W = X.length; le < W; le++)
      X[le] !== V[le] && (n.disableVertexAttribArray(le), X[le] = 0);
  }
  function A(V, X, le, W, K, ge, be) {
    be === !0 ? n.vertexAttribIPointer(V, X, le, K, ge) : n.vertexAttribPointer(V, X, le, W, K, ge);
  }
  function G(V, X, le, W) {
    if (i.isWebGL2 === !1 && (V.isInstancedMesh || W.isInstancedBufferGeometry) && e.get("ANGLE_instanced_arrays") === null)
      return;
    g();
    const K = W.attributes, ge = le.getAttributes(), be = X.defaultAttributeValues;
    for (const q in ge) {
      const O = ge[q];
      if (O.location >= 0) {
        let te = K[q];
        if (te === void 0 && (q === "instanceMatrix" && V.instanceMatrix && (te = V.instanceMatrix), q === "instanceColor" && V.instanceColor && (te = V.instanceColor)), te !== void 0) {
          const ye = te.normalized, Ae = te.itemSize, Ue = t.get(te);
          if (Ue === void 0) continue;
          const B = Ue.buffer, oe = Ue.type, ce = Ue.bytesPerElement, we = i.isWebGL2 === !0 && (oe === n.INT || oe === n.UNSIGNED_INT || te.gpuType === Bd);
          if (te.isInterleavedBufferAttribute) {
            const Pe = te.data, x = Pe.stride, D = te.offset;
            if (Pe.isInstancedInterleavedBuffer) {
              for (let U = 0; U < O.locationSize; U++)
                R(O.location + U, Pe.meshPerAttribute);
              V.isInstancedMesh !== !0 && W._maxInstanceCount === void 0 && (W._maxInstanceCount = Pe.meshPerAttribute * Pe.count);
            } else
              for (let U = 0; U < O.locationSize; U++)
                T(O.location + U);
            n.bindBuffer(n.ARRAY_BUFFER, B);
            for (let U = 0; U < O.locationSize; U++)
              A(
                O.location + U,
                Ae / O.locationSize,
                oe,
                ye,
                x * ce,
                (D + Ae / O.locationSize * U) * ce,
                we
              );
          } else {
            if (te.isInstancedBufferAttribute) {
              for (let Pe = 0; Pe < O.locationSize; Pe++)
                R(O.location + Pe, te.meshPerAttribute);
              V.isInstancedMesh !== !0 && W._maxInstanceCount === void 0 && (W._maxInstanceCount = te.meshPerAttribute * te.count);
            } else
              for (let Pe = 0; Pe < O.locationSize; Pe++)
                T(O.location + Pe);
            n.bindBuffer(n.ARRAY_BUFFER, B);
            for (let Pe = 0; Pe < O.locationSize; Pe++)
              A(
                O.location + Pe,
                Ae / O.locationSize,
                oe,
                ye,
                Ae * ce,
                Ae / O.locationSize * Pe * ce,
                we
              );
          }
        } else if (be !== void 0) {
          const ye = be[q];
          if (ye !== void 0)
            switch (ye.length) {
              case 2:
                n.vertexAttrib2fv(O.location, ye);
                break;
              case 3:
                n.vertexAttrib3fv(O.location, ye);
                break;
              case 4:
                n.vertexAttrib4fv(O.location, ye);
                break;
              default:
                n.vertexAttrib1fv(O.location, ye);
            }
        }
      }
    }
    P();
  }
  function S() {
    Y();
    for (const V in a) {
      const X = a[V];
      for (const le in X) {
        const W = X[le];
        for (const K in W)
          v(W[K].object), delete W[K];
        delete X[le];
      }
      delete a[V];
    }
  }
  function w(V) {
    if (a[V.id] === void 0) return;
    const X = a[V.id];
    for (const le in X) {
      const W = X[le];
      for (const K in W)
        v(W[K].object), delete W[K];
      delete X[le];
    }
    delete a[V.id];
  }
  function j(V) {
    for (const X in a) {
      const le = a[X];
      if (le[V.id] === void 0) continue;
      const W = le[V.id];
      for (const K in W)
        v(W[K].object), delete W[K];
      delete le[V.id];
    }
  }
  function Y() {
    N(), u = !0, c !== l && (c = l, m(c.object));
  }
  function N() {
    l.geometry = null, l.program = null, l.wireframe = !1;
  }
  return {
    setup: f,
    reset: Y,
    resetDefaultState: N,
    dispose: S,
    releaseStatesOfGeometry: w,
    releaseStatesOfProgram: j,
    initAttributes: g,
    enableAttribute: T,
    disableUnusedAttributes: P
  };
}
function P1(n, e, t, i) {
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
function L1(n, e, t) {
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
  const c = o || e.has("WEBGL_draw_buffers"), u = t.logarithmicDepthBuffer === !0, f = n.getParameter(n.MAX_TEXTURE_IMAGE_UNITS), h = n.getParameter(n.MAX_VERTEX_TEXTURE_IMAGE_UNITS), m = n.getParameter(n.MAX_TEXTURE_SIZE), v = n.getParameter(n.MAX_CUBE_MAP_TEXTURE_SIZE), _ = n.getParameter(n.MAX_VERTEX_ATTRIBS), d = n.getParameter(n.MAX_VERTEX_UNIFORM_VECTORS), p = n.getParameter(n.MAX_VARYING_VECTORS), y = n.getParameter(n.MAX_FRAGMENT_UNIFORM_VECTORS), g = h > 0, T = o || e.has("OES_texture_float"), R = g && T, P = o ? n.getParameter(n.MAX_SAMPLES) : 0;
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
    maxCubemapSize: v,
    maxAttributes: _,
    maxVertexUniforms: d,
    maxVaryings: p,
    maxFragmentUniforms: y,
    vertexTextures: g,
    floatFragmentTextures: T,
    floatVertexTextures: R,
    maxSamples: P
  };
}
function D1(n) {
  const e = this;
  let t = null, i = 0, s = !1, r = !1;
  const o = new Fi(), a = new st(), l = { value: null, needsUpdate: !1 };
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
    const v = f.clippingPlanes, _ = f.clipIntersection, d = f.clipShadows, p = n.get(f);
    if (!s || v === null || v.length === 0 || r && !d)
      r ? u(null) : c();
    else {
      const y = r ? 0 : i, g = y * 4;
      let T = p.clippingState || null;
      l.value = T, T = u(v, h, g, m);
      for (let R = 0; R !== g; ++R)
        T[R] = t[R];
      p.clippingState = T, this.numIntersection = _ ? this.numPlanes : 0, this.numPlanes += y;
    }
  };
  function c() {
    l.value !== t && (l.value = t, l.needsUpdate = i > 0), e.numPlanes = i, e.numIntersection = 0;
  }
  function u(f, h, m, v) {
    const _ = f !== null ? f.length : 0;
    let d = null;
    if (_ !== 0) {
      if (d = l.value, v !== !0 || d === null) {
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
function I1(n) {
  let e = /* @__PURE__ */ new WeakMap();
  function t(o, a) {
    return a === Za ? o.mapping = ir : a === ql && (o.mapping = sr), o;
  }
  function i(o) {
    if (o && o.isTexture && o.isRenderTargetTexture === !1) {
      const a = o.mapping;
      if (a === Za || a === ql)
        if (e.has(o)) {
          const l = e.get(o).texture;
          return t(l, o.mapping);
        } else {
          const l = o.image;
          if (l && l.height > 0) {
            const c = new $S(l.height / 2);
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
class lp extends rp {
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
const $s = 4, Tf = [0.125, 0.215, 0.35, 0.446, 0.526, 0.582], as = 20, yl = /* @__PURE__ */ new lp(), Af = /* @__PURE__ */ new ct();
let Ml = null;
const rs = (1 + Math.sqrt(5)) / 2, ks = 1 / rs, wf = [
  /* @__PURE__ */ new H(1, 1, 1),
  /* @__PURE__ */ new H(-1, 1, 1),
  /* @__PURE__ */ new H(1, 1, -1),
  /* @__PURE__ */ new H(-1, 1, -1),
  /* @__PURE__ */ new H(0, rs, ks),
  /* @__PURE__ */ new H(0, rs, -ks),
  /* @__PURE__ */ new H(ks, 0, rs),
  /* @__PURE__ */ new H(-ks, 0, rs),
  /* @__PURE__ */ new H(rs, ks, 0),
  /* @__PURE__ */ new H(-rs, ks, 0)
];
class Rf {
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
    Ml = this._renderer.getRenderTarget(), this._setSize(256);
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
    this._cubemapMaterial === null && (this._cubemapMaterial = Lf(), this._compileMaterial(this._cubemapMaterial));
  }
  /**
   * Pre-compiles the equirectangular shader. You can get faster start-up by invoking this method during
   * your texture's network fetch for increased concurrency.
   */
  compileEquirectangularShader() {
    this._equirectMaterial === null && (this._equirectMaterial = Pf(), this._compileMaterial(this._equirectMaterial));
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
    this._renderer.setRenderTarget(Ml), e.scissorTest = !1, Ta(e, 0, 0, e.width, e.height);
  }
  _fromTexture(e, t) {
    e.mapping === ir || e.mapping === sr ? this._setSize(e.image.length === 0 ? 16 : e.image[0].width || e.image[0].image.width) : this._setSize(e.image.width / 4), Ml = this._renderer.getRenderTarget();
    const i = t || this._allocateTargets();
    return this._textureToCubeUV(e, i), this._applyPMREM(i), this._cleanup(i), i;
  }
  _allocateTargets() {
    const e = 3 * Math.max(this._cubeSize, 112), t = 4 * this._cubeSize, i = {
      magFilter: bn,
      minFilter: bn,
      generateMipmaps: !1,
      type: rr,
      format: In,
      colorSpace: Kn,
      depthBuffer: !1
    }, s = Cf(e, t, i);
    if (this._pingPongRenderTarget === null || this._pingPongRenderTarget.width !== e || this._pingPongRenderTarget.height !== t) {
      this._pingPongRenderTarget !== null && this._dispose(), this._pingPongRenderTarget = Cf(e, t, i);
      const { _lodMax: r } = this;
      ({ sizeLods: this._sizeLods, lodPlanes: this._lodPlanes, sigmas: this._sigmas } = U1(r)), this._blurMaterial = O1(r, e, t);
    }
    return s;
  }
  _compileMaterial(e) {
    const t = new xt(this._lodPlanes[0], e);
    this._renderer.compile(t, yl);
  }
  _sceneToCubeUV(e, t, i, s) {
    const a = new hn(90, 1, t, i), l = [1, -1, 1, 1, 1, 1], c = [1, 1, 1, -1, -1, -1], u = this._renderer, f = u.autoClear, h = u.toneMapping;
    u.getClearColor(Af), u.toneMapping = Vi, u.autoClear = !1;
    const m = new ep({
      name: "PMREM.Background",
      side: on,
      depthWrite: !1,
      depthTest: !1
    }), v = new xt(new Rt(), m);
    let _ = !1;
    const d = e.background;
    d ? d.isColor && (m.color.copy(d), e.background = null, _ = !0) : (m.color.copy(Af), _ = !0);
    for (let p = 0; p < 6; p++) {
      const y = p % 3;
      y === 0 ? (a.up.set(0, l[p], 0), a.lookAt(c[p], 0, 0)) : y === 1 ? (a.up.set(0, 0, l[p]), a.lookAt(0, c[p], 0)) : (a.up.set(0, l[p], 0), a.lookAt(0, 0, c[p]));
      const g = this._cubeSize;
      Ta(s, y * g, p > 2 ? g : 0, g, g), u.setRenderTarget(s), _ && u.render(v, a), u.render(e, a);
    }
    v.geometry.dispose(), v.material.dispose(), u.toneMapping = h, u.autoClear = f, e.background = d;
  }
  _textureToCubeUV(e, t) {
    const i = this._renderer, s = e.mapping === ir || e.mapping === sr;
    s ? (this._cubemapMaterial === null && (this._cubemapMaterial = Lf()), this._cubemapMaterial.uniforms.flipEnvMap.value = e.isRenderTargetTexture === !1 ? -1 : 1) : this._equirectMaterial === null && (this._equirectMaterial = Pf());
    const r = s ? this._cubemapMaterial : this._equirectMaterial, o = new xt(this._lodPlanes[0], r), a = r.uniforms;
    a.envMap.value = e;
    const l = this._cubeSize;
    Ta(t, 0, 0, 3 * l, 2 * l), i.setRenderTarget(t), i.render(o, yl);
  }
  _applyPMREM(e) {
    const t = this._renderer, i = t.autoClear;
    t.autoClear = !1;
    for (let s = 1; s < this._lodPlanes.length; s++) {
      const r = Math.sqrt(this._sigmas[s] * this._sigmas[s] - this._sigmas[s - 1] * this._sigmas[s - 1]), o = wf[(s - 1) % wf.length];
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
    const u = 3, f = new xt(this._lodPlanes[s], c), h = c.uniforms, m = this._sizeLods[i] - 1, v = isFinite(r) ? Math.PI / (2 * m) : 2 * Math.PI / (2 * as - 1), _ = r / v, d = isFinite(r) ? 1 + Math.floor(u * _) : as;
    d > as && console.warn(`sigmaRadians, ${r}, is too large and will clip, as it requested ${d} samples when the maximum is set to ${as}`);
    const p = [];
    let y = 0;
    for (let A = 0; A < as; ++A) {
      const G = A / _, S = Math.exp(-G * G / 2);
      p.push(S), A === 0 ? y += S : A < d && (y += 2 * S);
    }
    for (let A = 0; A < p.length; A++)
      p[A] = p[A] / y;
    h.envMap.value = e.texture, h.samples.value = d, h.weights.value = p, h.latitudinal.value = o === "latitudinal", a && (h.poleAxis.value = a);
    const { _lodMax: g } = this;
    h.dTheta.value = v, h.mipInt.value = g - i;
    const T = this._sizeLods[s], R = 3 * T * (s > g - $s ? s - g + $s : 0), P = 4 * (this._cubeSize - T);
    Ta(t, R, P, 3 * T, 2 * T), l.setRenderTarget(t), l.render(f, yl);
  }
}
function U1(n) {
  const e = [], t = [], i = [];
  let s = n;
  const r = n - $s + 1 + Tf.length;
  for (let o = 0; o < r; o++) {
    const a = Math.pow(2, s);
    t.push(a);
    let l = 1 / a;
    o > n - $s ? l = Tf[o - n + $s - 1] : o === 0 && (l = 0), i.push(l);
    const c = 1 / (a - 2), u = -c, f = 1 + c, h = [u, u, f, u, f, f, u, u, f, f, u, f], m = 6, v = 6, _ = 3, d = 2, p = 1, y = new Float32Array(_ * v * m), g = new Float32Array(d * v * m), T = new Float32Array(p * v * m);
    for (let P = 0; P < m; P++) {
      const A = P % 3 * 2 / 3 - 1, G = P > 2 ? 0 : -1, S = [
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
      y.set(S, _ * v * P), g.set(h, d * v * P);
      const w = [P, P, P, P, P, P];
      T.set(w, p * v * P);
    }
    const R = new Ri();
    R.setAttribute("position", new Nn(y, _)), R.setAttribute("uv", new Nn(g, d)), R.setAttribute("faceIndex", new Nn(T, p)), e.push(R), s > $s && s--;
  }
  return { lodPlanes: e, sizeLods: t, sigmas: i };
}
function Cf(n, e, t) {
  const i = new Ei(n, e, t);
  return i.texture.mapping = _o, i.texture.name = "PMREM.cubeUv", i.scissorTest = !0, i;
}
function Ta(n, e, t, i, s) {
  n.viewport.set(e, t, i, s), n.scissor.set(e, t, i, s);
}
function O1(n, e, t) {
  const i = new Float32Array(as), s = new H(0, 1, 0);
  return new Ti({
    name: "SphericalGaussianBlur",
    defines: {
      n: as,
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
    vertexShader: Pc(),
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
    blending: _i,
    depthTest: !1,
    depthWrite: !1
  });
}
function Pf() {
  return new Ti({
    name: "EquirectangularToCubeUV",
    uniforms: {
      envMap: { value: null }
    },
    vertexShader: Pc(),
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
    blending: _i,
    depthTest: !1,
    depthWrite: !1
  });
}
function Lf() {
  return new Ti({
    name: "CubemapToCubeUV",
    uniforms: {
      envMap: { value: null },
      flipEnvMap: { value: -1 }
    },
    vertexShader: Pc(),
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
    blending: _i,
    depthTest: !1,
    depthWrite: !1
  });
}
function Pc() {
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
function N1(n) {
  let e = /* @__PURE__ */ new WeakMap(), t = null;
  function i(a) {
    if (a && a.isTexture) {
      const l = a.mapping, c = l === Za || l === ql, u = l === ir || l === sr;
      if (c || u)
        if (a.isRenderTargetTexture && a.needsPMREMUpdate === !0) {
          a.needsPMREMUpdate = !1;
          let f = e.get(a);
          return t === null && (t = new Rf(n)), f = c ? t.fromEquirectangular(a, f) : t.fromCubemap(a, f), e.set(a, f), f.texture;
        } else {
          if (e.has(a))
            return e.get(a).texture;
          {
            const f = a.image;
            if (c && f && f.height > 0 || u && f && s(f)) {
              t === null && (t = new Rf(n));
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
function F1(n) {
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
function k1(n, e, t, i) {
  const s = {}, r = /* @__PURE__ */ new WeakMap();
  function o(f) {
    const h = f.target;
    h.index !== null && e.remove(h.index);
    for (const v in h.attributes)
      e.remove(h.attributes[v]);
    for (const v in h.morphAttributes) {
      const _ = h.morphAttributes[v];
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
    for (const v in h)
      e.update(h[v], n.ARRAY_BUFFER);
    const m = f.morphAttributes;
    for (const v in m) {
      const _ = m[v];
      for (let d = 0, p = _.length; d < p; d++)
        e.update(_[d], n.ARRAY_BUFFER);
    }
  }
  function c(f) {
    const h = [], m = f.index, v = f.attributes.position;
    let _ = 0;
    if (m !== null) {
      const y = m.array;
      _ = m.version;
      for (let g = 0, T = y.length; g < T; g += 3) {
        const R = y[g + 0], P = y[g + 1], A = y[g + 2];
        h.push(R, P, P, A, A, R);
      }
    } else if (v !== void 0) {
      const y = v.array;
      _ = v.version;
      for (let g = 0, T = y.length / 3 - 1; g < T; g += 3) {
        const R = g + 0, P = g + 1, A = g + 2;
        h.push(R, P, P, A, A, R);
      }
    } else
      return;
    const d = new ($d(h) ? np : tp)(h, 1);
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
function B1(n, e, t, i) {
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
  function f(h, m, v) {
    if (v === 0) return;
    let _, d;
    if (s)
      _ = n, d = "drawElementsInstanced";
    else if (_ = e.get("ANGLE_instanced_arrays"), d = "drawElementsInstancedANGLE", _ === null) {
      console.error("THREE.WebGLIndexedBufferRenderer: using THREE.InstancedBufferGeometry but hardware does not support extension ANGLE_instanced_arrays.");
      return;
    }
    _[d](r, m, a, h * l, v), t.update(m, r, v);
  }
  this.setMode = o, this.setIndex = c, this.render = u, this.renderInstances = f;
}
function z1(n) {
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
function H1(n, e) {
  return n[0] - e[0];
}
function G1(n, e) {
  return Math.abs(e[1]) - Math.abs(n[1]);
}
function V1(n, e, t) {
  const i = {}, s = new Float32Array(8), r = /* @__PURE__ */ new WeakMap(), o = new bt(), a = [];
  for (let c = 0; c < 8; c++)
    a[c] = [c, 0];
  function l(c, u, f) {
    const h = c.morphTargetInfluences;
    if (e.isWebGL2 === !0) {
      const m = u.morphAttributes.position || u.morphAttributes.normal || u.morphAttributes.color, v = m !== void 0 ? m.length : 0;
      let _ = r.get(u);
      if (_ === void 0 || _.count !== v) {
        let V = function() {
          Y.dispose(), r.delete(u), u.removeEventListener("dispose", V);
        };
        _ !== void 0 && _.texture.dispose();
        const y = u.morphAttributes.position !== void 0, g = u.morphAttributes.normal !== void 0, T = u.morphAttributes.color !== void 0, R = u.morphAttributes.position || [], P = u.morphAttributes.normal || [], A = u.morphAttributes.color || [];
        let G = 0;
        y === !0 && (G = 1), g === !0 && (G = 2), T === !0 && (G = 3);
        let S = u.attributes.position.count * G, w = 1;
        S > e.maxTextureSize && (w = Math.ceil(S / e.maxTextureSize), S = e.maxTextureSize);
        const j = new Float32Array(S * w * 4 * v), Y = new Kd(j, S, w, v);
        Y.type = pi, Y.needsUpdate = !0;
        const N = G * 4;
        for (let X = 0; X < v; X++) {
          const le = R[X], W = P[X], K = A[X], ge = S * w * 4 * X;
          for (let be = 0; be < le.count; be++) {
            const q = be * N;
            y === !0 && (o.fromBufferAttribute(le, be), j[ge + q + 0] = o.x, j[ge + q + 1] = o.y, j[ge + q + 2] = o.z, j[ge + q + 3] = 0), g === !0 && (o.fromBufferAttribute(W, be), j[ge + q + 4] = o.x, j[ge + q + 5] = o.y, j[ge + q + 6] = o.z, j[ge + q + 7] = 0), T === !0 && (o.fromBufferAttribute(K, be), j[ge + q + 8] = o.x, j[ge + q + 9] = o.y, j[ge + q + 10] = o.z, j[ge + q + 11] = K.itemSize === 4 ? o.w : 1);
          }
        }
        _ = {
          count: v,
          texture: Y,
          size: new We(S, w)
        }, r.set(u, _), u.addEventListener("dispose", V);
      }
      let d = 0;
      for (let y = 0; y < h.length; y++)
        d += h[y];
      const p = u.morphTargetsRelative ? 1 : 1 - d;
      f.getUniforms().setValue(n, "morphTargetBaseInfluence", p), f.getUniforms().setValue(n, "morphTargetInfluences", h), f.getUniforms().setValue(n, "morphTargetsTexture", _.texture, t), f.getUniforms().setValue(n, "morphTargetsTextureSize", _.size);
    } else {
      const m = h === void 0 ? 0 : h.length;
      let v = i[u.id];
      if (v === void 0 || v.length !== m) {
        v = [];
        for (let g = 0; g < m; g++)
          v[g] = [g, 0];
        i[u.id] = v;
      }
      for (let g = 0; g < m; g++) {
        const T = v[g];
        T[0] = g, T[1] = h[g];
      }
      v.sort(G1);
      for (let g = 0; g < 8; g++)
        g < m && v[g][1] ? (a[g][0] = v[g][0], a[g][1] = v[g][1]) : (a[g][0] = Number.MAX_SAFE_INTEGER, a[g][1] = 0);
      a.sort(H1);
      const _ = u.morphAttributes.position, d = u.morphAttributes.normal;
      let p = 0;
      for (let g = 0; g < 8; g++) {
        const T = a[g], R = T[0], P = T[1];
        R !== Number.MAX_SAFE_INTEGER && P ? (_ && u.getAttribute("morphTarget" + g) !== _[R] && u.setAttribute("morphTarget" + g, _[R]), d && u.getAttribute("morphNormal" + g) !== d[R] && u.setAttribute("morphNormal" + g, d[R]), s[g] = P, p += P) : (_ && u.hasAttribute("morphTarget" + g) === !0 && u.deleteAttribute("morphTarget" + g), d && u.hasAttribute("morphNormal" + g) === !0 && u.deleteAttribute("morphNormal" + g), s[g] = 0);
      }
      const y = u.morphTargetsRelative ? 1 : 1 - p;
      f.getUniforms().setValue(n, "morphTargetBaseInfluence", y), f.getUniforms().setValue(n, "morphTargetInfluences", s);
    }
  }
  return {
    update: l
  };
}
function W1(n, e, t, i) {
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
const cp = /* @__PURE__ */ new Yt(), up = /* @__PURE__ */ new Kd(), fp = /* @__PURE__ */ new LS(), hp = /* @__PURE__ */ new ap(), Df = [], If = [], Uf = new Float32Array(16), Of = new Float32Array(9), Nf = new Float32Array(4);
function fr(n, e, t) {
  const i = n[0];
  if (i <= 0 || i > 0) return n;
  const s = e * t;
  let r = Df[s];
  if (r === void 0 && (r = new Float32Array(s), Df[s] = r), e !== 0) {
    i.toArray(r, 0);
    for (let o = 1, a = 0; o !== e; ++o)
      a += t, n[o].toArray(r, a);
  }
  return r;
}
function Nt(n, e) {
  if (n.length !== e.length) return !1;
  for (let t = 0, i = n.length; t < i; t++)
    if (n[t] !== e[t]) return !1;
  return !0;
}
function Ft(n, e) {
  for (let t = 0, i = e.length; t < i; t++)
    n[t] = e[t];
}
function yo(n, e) {
  let t = If[e];
  t === void 0 && (t = new Int32Array(e), If[e] = t);
  for (let i = 0; i !== e; ++i)
    t[i] = n.allocateTextureUnit();
  return t;
}
function j1(n, e) {
  const t = this.cache;
  t[0] !== e && (n.uniform1f(this.addr, e), t[0] = e);
}
function X1(n, e) {
  const t = this.cache;
  if (e.x !== void 0)
    (t[0] !== e.x || t[1] !== e.y) && (n.uniform2f(this.addr, e.x, e.y), t[0] = e.x, t[1] = e.y);
  else {
    if (Nt(t, e)) return;
    n.uniform2fv(this.addr, e), Ft(t, e);
  }
}
function $1(n, e) {
  const t = this.cache;
  if (e.x !== void 0)
    (t[0] !== e.x || t[1] !== e.y || t[2] !== e.z) && (n.uniform3f(this.addr, e.x, e.y, e.z), t[0] = e.x, t[1] = e.y, t[2] = e.z);
  else if (e.r !== void 0)
    (t[0] !== e.r || t[1] !== e.g || t[2] !== e.b) && (n.uniform3f(this.addr, e.r, e.g, e.b), t[0] = e.r, t[1] = e.g, t[2] = e.b);
  else {
    if (Nt(t, e)) return;
    n.uniform3fv(this.addr, e), Ft(t, e);
  }
}
function q1(n, e) {
  const t = this.cache;
  if (e.x !== void 0)
    (t[0] !== e.x || t[1] !== e.y || t[2] !== e.z || t[3] !== e.w) && (n.uniform4f(this.addr, e.x, e.y, e.z, e.w), t[0] = e.x, t[1] = e.y, t[2] = e.z, t[3] = e.w);
  else {
    if (Nt(t, e)) return;
    n.uniform4fv(this.addr, e), Ft(t, e);
  }
}
function Y1(n, e) {
  const t = this.cache, i = e.elements;
  if (i === void 0) {
    if (Nt(t, e)) return;
    n.uniformMatrix2fv(this.addr, !1, e), Ft(t, e);
  } else {
    if (Nt(t, i)) return;
    Nf.set(i), n.uniformMatrix2fv(this.addr, !1, Nf), Ft(t, i);
  }
}
function K1(n, e) {
  const t = this.cache, i = e.elements;
  if (i === void 0) {
    if (Nt(t, e)) return;
    n.uniformMatrix3fv(this.addr, !1, e), Ft(t, e);
  } else {
    if (Nt(t, i)) return;
    Of.set(i), n.uniformMatrix3fv(this.addr, !1, Of), Ft(t, i);
  }
}
function Z1(n, e) {
  const t = this.cache, i = e.elements;
  if (i === void 0) {
    if (Nt(t, e)) return;
    n.uniformMatrix4fv(this.addr, !1, e), Ft(t, e);
  } else {
    if (Nt(t, i)) return;
    Uf.set(i), n.uniformMatrix4fv(this.addr, !1, Uf), Ft(t, i);
  }
}
function J1(n, e) {
  const t = this.cache;
  t[0] !== e && (n.uniform1i(this.addr, e), t[0] = e);
}
function Q1(n, e) {
  const t = this.cache;
  if (e.x !== void 0)
    (t[0] !== e.x || t[1] !== e.y) && (n.uniform2i(this.addr, e.x, e.y), t[0] = e.x, t[1] = e.y);
  else {
    if (Nt(t, e)) return;
    n.uniform2iv(this.addr, e), Ft(t, e);
  }
}
function eA(n, e) {
  const t = this.cache;
  if (e.x !== void 0)
    (t[0] !== e.x || t[1] !== e.y || t[2] !== e.z) && (n.uniform3i(this.addr, e.x, e.y, e.z), t[0] = e.x, t[1] = e.y, t[2] = e.z);
  else {
    if (Nt(t, e)) return;
    n.uniform3iv(this.addr, e), Ft(t, e);
  }
}
function tA(n, e) {
  const t = this.cache;
  if (e.x !== void 0)
    (t[0] !== e.x || t[1] !== e.y || t[2] !== e.z || t[3] !== e.w) && (n.uniform4i(this.addr, e.x, e.y, e.z, e.w), t[0] = e.x, t[1] = e.y, t[2] = e.z, t[3] = e.w);
  else {
    if (Nt(t, e)) return;
    n.uniform4iv(this.addr, e), Ft(t, e);
  }
}
function nA(n, e) {
  const t = this.cache;
  t[0] !== e && (n.uniform1ui(this.addr, e), t[0] = e);
}
function iA(n, e) {
  const t = this.cache;
  if (e.x !== void 0)
    (t[0] !== e.x || t[1] !== e.y) && (n.uniform2ui(this.addr, e.x, e.y), t[0] = e.x, t[1] = e.y);
  else {
    if (Nt(t, e)) return;
    n.uniform2uiv(this.addr, e), Ft(t, e);
  }
}
function sA(n, e) {
  const t = this.cache;
  if (e.x !== void 0)
    (t[0] !== e.x || t[1] !== e.y || t[2] !== e.z) && (n.uniform3ui(this.addr, e.x, e.y, e.z), t[0] = e.x, t[1] = e.y, t[2] = e.z);
  else {
    if (Nt(t, e)) return;
    n.uniform3uiv(this.addr, e), Ft(t, e);
  }
}
function rA(n, e) {
  const t = this.cache;
  if (e.x !== void 0)
    (t[0] !== e.x || t[1] !== e.y || t[2] !== e.z || t[3] !== e.w) && (n.uniform4ui(this.addr, e.x, e.y, e.z, e.w), t[0] = e.x, t[1] = e.y, t[2] = e.z, t[3] = e.w);
  else {
    if (Nt(t, e)) return;
    n.uniform4uiv(this.addr, e), Ft(t, e);
  }
}
function aA(n, e, t) {
  const i = this.cache, s = t.allocateTextureUnit();
  i[0] !== s && (n.uniform1i(this.addr, s), i[0] = s), t.setTexture2D(e || cp, s);
}
function oA(n, e, t) {
  const i = this.cache, s = t.allocateTextureUnit();
  i[0] !== s && (n.uniform1i(this.addr, s), i[0] = s), t.setTexture3D(e || fp, s);
}
function lA(n, e, t) {
  const i = this.cache, s = t.allocateTextureUnit();
  i[0] !== s && (n.uniform1i(this.addr, s), i[0] = s), t.setTextureCube(e || hp, s);
}
function cA(n, e, t) {
  const i = this.cache, s = t.allocateTextureUnit();
  i[0] !== s && (n.uniform1i(this.addr, s), i[0] = s), t.setTexture2DArray(e || up, s);
}
function uA(n) {
  switch (n) {
    case 5126:
      return j1;
    // FLOAT
    case 35664:
      return X1;
    // _VEC2
    case 35665:
      return $1;
    // _VEC3
    case 35666:
      return q1;
    // _VEC4
    case 35674:
      return Y1;
    // _MAT2
    case 35675:
      return K1;
    // _MAT3
    case 35676:
      return Z1;
    // _MAT4
    case 5124:
    case 35670:
      return J1;
    // INT, BOOL
    case 35667:
    case 35671:
      return Q1;
    // _VEC2
    case 35668:
    case 35672:
      return eA;
    // _VEC3
    case 35669:
    case 35673:
      return tA;
    // _VEC4
    case 5125:
      return nA;
    // UINT
    case 36294:
      return iA;
    // _VEC2
    case 36295:
      return sA;
    // _VEC3
    case 36296:
      return rA;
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
      return aA;
    case 35679:
    // SAMPLER_3D
    case 36299:
    // INT_SAMPLER_3D
    case 36307:
      return oA;
    case 35680:
    // SAMPLER_CUBE
    case 36300:
    // INT_SAMPLER_CUBE
    case 36308:
    // UNSIGNED_INT_SAMPLER_CUBE
    case 36293:
      return lA;
    case 36289:
    // SAMPLER_2D_ARRAY
    case 36303:
    // INT_SAMPLER_2D_ARRAY
    case 36311:
    // UNSIGNED_INT_SAMPLER_2D_ARRAY
    case 36292:
      return cA;
  }
}
function fA(n, e) {
  n.uniform1fv(this.addr, e);
}
function hA(n, e) {
  const t = fr(e, this.size, 2);
  n.uniform2fv(this.addr, t);
}
function dA(n, e) {
  const t = fr(e, this.size, 3);
  n.uniform3fv(this.addr, t);
}
function pA(n, e) {
  const t = fr(e, this.size, 4);
  n.uniform4fv(this.addr, t);
}
function mA(n, e) {
  const t = fr(e, this.size, 4);
  n.uniformMatrix2fv(this.addr, !1, t);
}
function gA(n, e) {
  const t = fr(e, this.size, 9);
  n.uniformMatrix3fv(this.addr, !1, t);
}
function _A(n, e) {
  const t = fr(e, this.size, 16);
  n.uniformMatrix4fv(this.addr, !1, t);
}
function vA(n, e) {
  n.uniform1iv(this.addr, e);
}
function xA(n, e) {
  n.uniform2iv(this.addr, e);
}
function yA(n, e) {
  n.uniform3iv(this.addr, e);
}
function MA(n, e) {
  n.uniform4iv(this.addr, e);
}
function bA(n, e) {
  n.uniform1uiv(this.addr, e);
}
function SA(n, e) {
  n.uniform2uiv(this.addr, e);
}
function EA(n, e) {
  n.uniform3uiv(this.addr, e);
}
function TA(n, e) {
  n.uniform4uiv(this.addr, e);
}
function AA(n, e, t) {
  const i = this.cache, s = e.length, r = yo(t, s);
  Nt(i, r) || (n.uniform1iv(this.addr, r), Ft(i, r));
  for (let o = 0; o !== s; ++o)
    t.setTexture2D(e[o] || cp, r[o]);
}
function wA(n, e, t) {
  const i = this.cache, s = e.length, r = yo(t, s);
  Nt(i, r) || (n.uniform1iv(this.addr, r), Ft(i, r));
  for (let o = 0; o !== s; ++o)
    t.setTexture3D(e[o] || fp, r[o]);
}
function RA(n, e, t) {
  const i = this.cache, s = e.length, r = yo(t, s);
  Nt(i, r) || (n.uniform1iv(this.addr, r), Ft(i, r));
  for (let o = 0; o !== s; ++o)
    t.setTextureCube(e[o] || hp, r[o]);
}
function CA(n, e, t) {
  const i = this.cache, s = e.length, r = yo(t, s);
  Nt(i, r) || (n.uniform1iv(this.addr, r), Ft(i, r));
  for (let o = 0; o !== s; ++o)
    t.setTexture2DArray(e[o] || up, r[o]);
}
function PA(n) {
  switch (n) {
    case 5126:
      return fA;
    // FLOAT
    case 35664:
      return hA;
    // _VEC2
    case 35665:
      return dA;
    // _VEC3
    case 35666:
      return pA;
    // _VEC4
    case 35674:
      return mA;
    // _MAT2
    case 35675:
      return gA;
    // _MAT3
    case 35676:
      return _A;
    // _MAT4
    case 5124:
    case 35670:
      return vA;
    // INT, BOOL
    case 35667:
    case 35671:
      return xA;
    // _VEC2
    case 35668:
    case 35672:
      return yA;
    // _VEC3
    case 35669:
    case 35673:
      return MA;
    // _VEC4
    case 5125:
      return bA;
    // UINT
    case 36294:
      return SA;
    // _VEC2
    case 36295:
      return EA;
    // _VEC3
    case 36296:
      return TA;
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
      return AA;
    case 35679:
    // SAMPLER_3D
    case 36299:
    // INT_SAMPLER_3D
    case 36307:
      return wA;
    case 35680:
    // SAMPLER_CUBE
    case 36300:
    // INT_SAMPLER_CUBE
    case 36308:
    // UNSIGNED_INT_SAMPLER_CUBE
    case 36293:
      return RA;
    case 36289:
    // SAMPLER_2D_ARRAY
    case 36303:
    // INT_SAMPLER_2D_ARRAY
    case 36311:
    // UNSIGNED_INT_SAMPLER_2D_ARRAY
    case 36292:
      return CA;
  }
}
class LA {
  constructor(e, t, i) {
    this.id = e, this.addr = i, this.cache = [], this.setValue = uA(t.type);
  }
}
class DA {
  constructor(e, t, i) {
    this.id = e, this.addr = i, this.cache = [], this.size = t.size, this.setValue = PA(t.type);
  }
}
class IA {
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
const bl = /(\w+)(\])?(\[|\.)?/g;
function Ff(n, e) {
  n.seq.push(e), n.map[e.id] = e;
}
function UA(n, e, t) {
  const i = n.name, s = i.length;
  for (bl.lastIndex = 0; ; ) {
    const r = bl.exec(i), o = bl.lastIndex;
    let a = r[1];
    const l = r[2] === "]", c = r[3];
    if (l && (a = a | 0), c === void 0 || c === "[" && o + 2 === s) {
      Ff(t, c === void 0 ? new LA(a, n, e) : new DA(a, n, e));
      break;
    } else {
      let f = t.map[a];
      f === void 0 && (f = new IA(a), Ff(t, f)), t = f;
    }
  }
}
class ka {
  constructor(e, t) {
    this.seq = [], this.map = {};
    const i = e.getProgramParameter(t, e.ACTIVE_UNIFORMS);
    for (let s = 0; s < i; ++s) {
      const r = e.getActiveUniform(t, s), o = e.getUniformLocation(t, r.name);
      UA(r, o, this);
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
function kf(n, e, t) {
  const i = n.createShader(e);
  return n.shaderSource(i, t), n.compileShader(i), i;
}
let OA = 0;
function NA(n, e) {
  const t = n.split(`
`), i = [], s = Math.max(e - 6, 0), r = Math.min(e + 6, t.length);
  for (let o = s; o < r; o++) {
    const a = o + 1;
    i.push(`${a === e ? ">" : " "} ${a}: ${t[o]}`);
  }
  return i.join(`
`);
}
function FA(n) {
  switch (n) {
    case Kn:
      return ["Linear", "( value )"];
    case Mt:
      return ["sRGB", "( value )"];
    default:
      return console.warn("THREE.WebGLProgram: Unsupported color space:", n), ["Linear", "( value )"];
  }
}
function Bf(n, e, t) {
  const i = n.getShaderParameter(e, n.COMPILE_STATUS), s = n.getShaderInfoLog(e).trim();
  if (i && s === "") return "";
  const r = /ERROR: 0:(\d+)/.exec(s);
  if (r) {
    const o = parseInt(r[1]);
    return t.toUpperCase() + `

` + s + `

` + NA(n.getShaderSource(e), o);
  } else
    return s;
}
function kA(n, e) {
  const t = FA(e);
  return "vec4 " + n + "( vec4 value ) { return LinearTo" + t[0] + t[1] + "; }";
}
function BA(n, e) {
  let t;
  switch (e) {
    case Xb:
      t = "Linear";
      break;
    case $b:
      t = "Reinhard";
      break;
    case qb:
      t = "OptimizedCineon";
      break;
    case Yb:
      t = "ACESFilmic";
      break;
    case Kb:
      t = "Custom";
      break;
    default:
      console.warn("THREE.WebGLProgram: Unsupported toneMapping:", e), t = "Linear";
  }
  return "vec3 " + n + "( vec3 color ) { return " + t + "ToneMapping( color ); }";
}
function zA(n) {
  return [
    n.extensionDerivatives || n.envMapCubeUVHeight || n.bumpMap || n.normalMapTangentSpace || n.clearcoatNormalMap || n.flatShading || n.shaderID === "physical" ? "#extension GL_OES_standard_derivatives : enable" : "",
    (n.extensionFragDepth || n.logarithmicDepthBuffer) && n.rendererExtensionFragDepth ? "#extension GL_EXT_frag_depth : enable" : "",
    n.extensionDrawBuffers && n.rendererExtensionDrawBuffers ? "#extension GL_EXT_draw_buffers : require" : "",
    (n.extensionShaderTextureLOD || n.envMap || n.transmission) && n.rendererExtensionShaderTextureLod ? "#extension GL_EXT_shader_texture_lod : enable" : ""
  ].filter(Cr).join(`
`);
}
function HA(n) {
  const e = [];
  for (const t in n) {
    const i = n[t];
    i !== !1 && e.push("#define " + t + " " + i);
  }
  return e.join(`
`);
}
function GA(n, e) {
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
function Cr(n) {
  return n !== "";
}
function zf(n, e) {
  const t = e.numSpotLightShadows + e.numSpotLightMaps - e.numSpotLightShadowsWithMaps;
  return n.replace(/NUM_DIR_LIGHTS/g, e.numDirLights).replace(/NUM_SPOT_LIGHTS/g, e.numSpotLights).replace(/NUM_SPOT_LIGHT_MAPS/g, e.numSpotLightMaps).replace(/NUM_SPOT_LIGHT_COORDS/g, t).replace(/NUM_RECT_AREA_LIGHTS/g, e.numRectAreaLights).replace(/NUM_POINT_LIGHTS/g, e.numPointLights).replace(/NUM_HEMI_LIGHTS/g, e.numHemiLights).replace(/NUM_DIR_LIGHT_SHADOWS/g, e.numDirLightShadows).replace(/NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS/g, e.numSpotLightShadowsWithMaps).replace(/NUM_SPOT_LIGHT_SHADOWS/g, e.numSpotLightShadows).replace(/NUM_POINT_LIGHT_SHADOWS/g, e.numPointLightShadows);
}
function Hf(n, e) {
  return n.replace(/NUM_CLIPPING_PLANES/g, e.numClippingPlanes).replace(/UNION_CLIPPING_PLANES/g, e.numClippingPlanes - e.numClipIntersection);
}
const VA = /^[ \t]*#include +<([\w\d./]+)>/gm;
function tc(n) {
  return n.replace(VA, jA);
}
const WA = /* @__PURE__ */ new Map([
  ["encodings_fragment", "colorspace_fragment"],
  // @deprecated, r154
  ["encodings_pars_fragment", "colorspace_pars_fragment"],
  // @deprecated, r154
  ["output_fragment", "opaque_fragment"]
  // @deprecated, r154
]);
function jA(n, e) {
  let t = nt[e];
  if (t === void 0) {
    const i = WA.get(e);
    if (i !== void 0)
      t = nt[i], console.warn('THREE.WebGLRenderer: Shader chunk "%s" has been deprecated. Use "%s" instead.', e, i);
    else
      throw new Error("Can not resolve #include <" + e + ">");
  }
  return tc(t);
}
const XA = /#pragma unroll_loop_start\s+for\s*\(\s*int\s+i\s*=\s*(\d+)\s*;\s*i\s*<\s*(\d+)\s*;\s*i\s*\+\+\s*\)\s*{([\s\S]+?)}\s+#pragma unroll_loop_end/g;
function Gf(n) {
  return n.replace(XA, $A);
}
function $A(n, e, t, i) {
  let s = "";
  for (let r = parseInt(e); r < parseInt(t); r++)
    s += i.replace(/\[\s*i\s*\]/g, "[ " + r + " ]").replace(/UNROLLED_LOOP_INDEX/g, r);
  return s;
}
function Vf(n) {
  let e = "precision " + n.precision + ` float;
precision ` + n.precision + " int;";
  return n.precision === "highp" ? e += `
#define HIGH_PRECISION` : n.precision === "mediump" ? e += `
#define MEDIUM_PRECISION` : n.precision === "lowp" && (e += `
#define LOW_PRECISION`), e;
}
function qA(n) {
  let e = "SHADOWMAP_TYPE_BASIC";
  return n.shadowMapType === Ud ? e = "SHADOWMAP_TYPE_PCF" : n.shadowMapType === Eb ? e = "SHADOWMAP_TYPE_PCF_SOFT" : n.shadowMapType === li && (e = "SHADOWMAP_TYPE_VSM"), e;
}
function YA(n) {
  let e = "ENVMAP_TYPE_CUBE";
  if (n.envMap)
    switch (n.envMapMode) {
      case ir:
      case sr:
        e = "ENVMAP_TYPE_CUBE";
        break;
      case _o:
        e = "ENVMAP_TYPE_CUBE_UV";
        break;
    }
  return e;
}
function KA(n) {
  let e = "ENVMAP_MODE_REFLECTION";
  if (n.envMap)
    switch (n.envMapMode) {
      case sr:
        e = "ENVMAP_MODE_REFRACTION";
        break;
    }
  return e;
}
function ZA(n) {
  let e = "ENVMAP_BLENDING_NONE";
  if (n.envMap)
    switch (n.combine) {
      case Fd:
        e = "ENVMAP_BLENDING_MULTIPLY";
        break;
      case Wb:
        e = "ENVMAP_BLENDING_MIX";
        break;
      case jb:
        e = "ENVMAP_BLENDING_ADD";
        break;
    }
  return e;
}
function JA(n) {
  const e = n.envMapCubeUVHeight;
  if (e === null) return null;
  const t = Math.log2(e) - 2, i = 1 / e;
  return { texelWidth: 1 / (3 * Math.max(Math.pow(2, t), 112)), texelHeight: i, maxMip: t };
}
function QA(n, e, t, i) {
  const s = n.getContext(), r = t.defines;
  let o = t.vertexShader, a = t.fragmentShader;
  const l = qA(t), c = YA(t), u = KA(t), f = ZA(t), h = JA(t), m = t.isWebGL2 ? "" : zA(t), v = HA(r), _ = s.createProgram();
  let d, p, y = t.glslVersion ? "#version " + t.glslVersion + `
` : "";
  t.isRawShaderMaterial ? (d = [
    "#define SHADER_TYPE " + t.shaderType,
    "#define SHADER_NAME " + t.shaderName,
    v
  ].filter(Cr).join(`
`), d.length > 0 && (d += `
`), p = [
    m,
    "#define SHADER_TYPE " + t.shaderType,
    "#define SHADER_NAME " + t.shaderName,
    v
  ].filter(Cr).join(`
`), p.length > 0 && (p += `
`)) : (d = [
    Vf(t),
    "#define SHADER_TYPE " + t.shaderType,
    "#define SHADER_NAME " + t.shaderName,
    v,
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
  ].filter(Cr).join(`
`), p = [
    m,
    Vf(t),
    "#define SHADER_TYPE " + t.shaderType,
    "#define SHADER_NAME " + t.shaderName,
    v,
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
    t.toneMapping !== Vi ? "#define TONE_MAPPING" : "",
    t.toneMapping !== Vi ? nt.tonemapping_pars_fragment : "",
    // this code is required here because it is used by the toneMapping() function defined below
    t.toneMapping !== Vi ? BA("toneMapping", t.toneMapping) : "",
    t.dithering ? "#define DITHERING" : "",
    t.opaque ? "#define OPAQUE" : "",
    nt.colorspace_pars_fragment,
    // this code is required here because it is used by the various encoding/decoding function defined below
    kA("linearToOutputTexel", t.outputColorSpace),
    t.useDepthPacking ? "#define DEPTH_PACKING " + t.depthPacking : "",
    `
`
  ].filter(Cr).join(`
`)), o = tc(o), o = zf(o, t), o = Hf(o, t), a = tc(a), a = zf(a, t), a = Hf(a, t), o = Gf(o), a = Gf(a), t.isWebGL2 && t.isRawShaderMaterial !== !0 && (y = `#version 300 es
`, d = [
    "precision mediump sampler2DArray;",
    "#define attribute in",
    "#define varying out",
    "#define texture2D texture"
  ].join(`
`) + `
` + d, p = [
    "#define varying in",
    t.glslVersion === cf ? "" : "layout(location = 0) out highp vec4 pc_fragColor;",
    t.glslVersion === cf ? "" : "#define gl_FragColor pc_fragColor",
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
  const g = y + d + o, T = y + p + a, R = kf(s, s.VERTEX_SHADER, g), P = kf(s, s.FRAGMENT_SHADER, T);
  if (s.attachShader(_, R), s.attachShader(_, P), t.index0AttributeName !== void 0 ? s.bindAttribLocation(_, 0, t.index0AttributeName) : t.morphTargets === !0 && s.bindAttribLocation(_, 0, "position"), s.linkProgram(_), n.debug.checkShaderErrors) {
    const S = s.getProgramInfoLog(_).trim(), w = s.getShaderInfoLog(R).trim(), j = s.getShaderInfoLog(P).trim();
    let Y = !0, N = !0;
    if (s.getProgramParameter(_, s.LINK_STATUS) === !1)
      if (Y = !1, typeof n.debug.onShaderError == "function")
        n.debug.onShaderError(s, _, R, P);
      else {
        const V = Bf(s, R, "vertex"), X = Bf(s, P, "fragment");
        console.error(
          "THREE.WebGLProgram: Shader Error " + s.getError() + " - VALIDATE_STATUS " + s.getProgramParameter(_, s.VALIDATE_STATUS) + `

Program Info Log: ` + S + `
` + V + `
` + X
        );
      }
    else S !== "" ? console.warn("THREE.WebGLProgram: Program Info Log:", S) : (w === "" || j === "") && (N = !1);
    N && (this.diagnostics = {
      runnable: Y,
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
  s.deleteShader(R), s.deleteShader(P);
  let A;
  this.getUniforms = function() {
    return A === void 0 && (A = new ka(s, _)), A;
  };
  let G;
  return this.getAttributes = function() {
    return G === void 0 && (G = GA(s, _)), G;
  }, this.destroy = function() {
    i.releaseStatesOfProgram(this), s.deleteProgram(_), this.program = void 0;
  }, this.type = t.shaderType, this.name = t.shaderName, this.id = OA++, this.cacheKey = e, this.usedTimes = 1, this.program = _, this.vertexShader = R, this.fragmentShader = P, this;
}
let ew = 0;
class tw {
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
    return i === void 0 && (i = new nw(e), t.set(e, i)), i;
  }
}
class nw {
  constructor(e) {
    this.id = ew++, this.code = e, this.usedTimes = 0;
  }
}
function iw(n, e, t, i, s, r, o) {
  const a = new Jd(), l = new tw(), c = [], u = s.isWebGL2, f = s.logarithmicDepthBuffer, h = s.vertexTextures;
  let m = s.precision;
  const v = {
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
  function d(S, w, j, Y, N) {
    const V = Y.fog, X = N.geometry, le = S.isMeshStandardMaterial ? Y.environment : null, W = (S.isMeshStandardMaterial ? t : e).get(S.envMap || le), K = W && W.mapping === _o ? W.image.height : null, ge = v[S.type];
    S.precision !== null && (m = s.getMaxPrecision(S.precision), m !== S.precision && console.warn("THREE.WebGLProgram.getParameters:", S.precision, "not supported, using", m, "instead."));
    const be = X.morphAttributes.position || X.morphAttributes.normal || X.morphAttributes.color, q = be !== void 0 ? be.length : 0;
    let O = 0;
    X.morphAttributes.position !== void 0 && (O = 1), X.morphAttributes.normal !== void 0 && (O = 2), X.morphAttributes.color !== void 0 && (O = 3);
    let te, ye, Ae, Ue;
    if (ge) {
      const L = Vn[ge];
      te = L.vertexShader, ye = L.fragmentShader;
    } else
      te = S.vertexShader, ye = S.fragmentShader, l.update(S), Ae = l.getVertexShaderID(S), Ue = l.getFragmentShaderID(S);
    const B = n.getRenderTarget(), oe = N.isInstancedMesh === !0, ce = !!S.map, we = !!S.matcap, Pe = !!W, x = !!S.aoMap, D = !!S.lightMap, U = !!S.bumpMap, z = !!S.normalMap, $ = !!S.displacementMap, ne = !!S.emissiveMap, Me = !!S.metalnessMap, me = !!S.roughnessMap, re = S.anisotropy > 0, he = S.clearcoat > 0, Fe = S.iridescence > 0, E = S.sheen > 0, M = S.transmission > 0, k = re && !!S.anisotropyMap, _e = he && !!S.clearcoatMap, ue = he && !!S.clearcoatNormalMap, ve = he && !!S.clearcoatRoughnessMap, Ie = Fe && !!S.iridescenceMap, Se = Fe && !!S.iridescenceThicknessMap, J = E && !!S.sheenColorMap, I = E && !!S.sheenRoughnessMap, xe = !!S.specularMap, De = !!S.specularColorMap, Ee = !!S.specularIntensityMap, Ce = M && !!S.transmissionMap, Xe = M && !!S.thicknessMap, et = !!S.gradientMap, F = !!S.alphaMap, Oe = S.alphaTest > 0, ae = !!S.alphaHash, Te = !!S.extensions, Le = !!X.attributes.uv1, it = !!X.attributes.uv2, lt = !!X.attributes.uv3;
    let ft = Vi;
    return S.toneMapped && (B === null || B.isXRRenderTarget === !0) && (ft = n.toneMapping), {
      isWebGL2: u,
      shaderID: ge,
      shaderType: S.type,
      shaderName: S.name,
      vertexShader: te,
      fragmentShader: ye,
      defines: S.defines,
      customVertexShaderID: Ae,
      customFragmentShaderID: Ue,
      isRawShaderMaterial: S.isRawShaderMaterial === !0,
      glslVersion: S.glslVersion,
      precision: m,
      instancing: oe,
      instancingColor: oe && N.instanceColor !== null,
      supportsVertexTextures: h,
      outputColorSpace: B === null ? n.outputColorSpace : B.isXRRenderTarget === !0 ? B.texture.colorSpace : Kn,
      map: ce,
      matcap: we,
      envMap: Pe,
      envMapMode: Pe && W.mapping,
      envMapCubeUVHeight: K,
      aoMap: x,
      lightMap: D,
      bumpMap: U,
      normalMap: z,
      displacementMap: h && $,
      emissiveMap: ne,
      normalMapObjectSpace: z && S.normalMapType === cS,
      normalMapTangentSpace: z && S.normalMapType === Xd,
      metalnessMap: Me,
      roughnessMap: me,
      anisotropy: re,
      anisotropyMap: k,
      clearcoat: he,
      clearcoatMap: _e,
      clearcoatNormalMap: ue,
      clearcoatRoughnessMap: ve,
      iridescence: Fe,
      iridescenceMap: Ie,
      iridescenceThicknessMap: Se,
      sheen: E,
      sheenColorMap: J,
      sheenRoughnessMap: I,
      specularMap: xe,
      specularColorMap: De,
      specularIntensityMap: Ee,
      transmission: M,
      transmissionMap: Ce,
      thicknessMap: Xe,
      gradientMap: et,
      opaque: S.transparent === !1 && S.blending === Ks,
      alphaMap: F,
      alphaTest: Oe,
      alphaHash: ae,
      combine: S.combine,
      //
      mapUv: ce && _(S.map.channel),
      aoMapUv: x && _(S.aoMap.channel),
      lightMapUv: D && _(S.lightMap.channel),
      bumpMapUv: U && _(S.bumpMap.channel),
      normalMapUv: z && _(S.normalMap.channel),
      displacementMapUv: $ && _(S.displacementMap.channel),
      emissiveMapUv: ne && _(S.emissiveMap.channel),
      metalnessMapUv: Me && _(S.metalnessMap.channel),
      roughnessMapUv: me && _(S.roughnessMap.channel),
      anisotropyMapUv: k && _(S.anisotropyMap.channel),
      clearcoatMapUv: _e && _(S.clearcoatMap.channel),
      clearcoatNormalMapUv: ue && _(S.clearcoatNormalMap.channel),
      clearcoatRoughnessMapUv: ve && _(S.clearcoatRoughnessMap.channel),
      iridescenceMapUv: Ie && _(S.iridescenceMap.channel),
      iridescenceThicknessMapUv: Se && _(S.iridescenceThicknessMap.channel),
      sheenColorMapUv: J && _(S.sheenColorMap.channel),
      sheenRoughnessMapUv: I && _(S.sheenRoughnessMap.channel),
      specularMapUv: xe && _(S.specularMap.channel),
      specularColorMapUv: De && _(S.specularColorMap.channel),
      specularIntensityMapUv: Ee && _(S.specularIntensityMap.channel),
      transmissionMapUv: Ce && _(S.transmissionMap.channel),
      thicknessMapUv: Xe && _(S.thicknessMap.channel),
      alphaMapUv: F && _(S.alphaMap.channel),
      //
      vertexTangents: !!X.attributes.tangent && (z || re),
      vertexColors: S.vertexColors,
      vertexAlphas: S.vertexColors === !0 && !!X.attributes.color && X.attributes.color.itemSize === 4,
      vertexUv1s: Le,
      vertexUv2s: it,
      vertexUv3s: lt,
      pointsUvs: N.isPoints === !0 && !!X.attributes.uv && (ce || F),
      fog: !!V,
      useFog: S.fog === !0,
      fogExp2: V && V.isFogExp2,
      flatShading: S.flatShading === !0,
      sizeAttenuation: S.sizeAttenuation === !0,
      logarithmicDepthBuffer: f,
      skinning: N.isSkinnedMesh === !0,
      morphTargets: X.morphAttributes.position !== void 0,
      morphNormals: X.morphAttributes.normal !== void 0,
      morphColors: X.morphAttributes.color !== void 0,
      morphTargetsCount: q,
      morphTextureStride: O,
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
      toneMapping: ft,
      useLegacyLights: n._useLegacyLights,
      decodeVideoTexture: ce && S.map.isVideoTexture === !0 && S.map.colorSpace === Mt,
      premultipliedAlpha: S.premultipliedAlpha,
      doubleSided: S.side === En,
      flipSided: S.side === on,
      useDepthPacking: S.depthPacking >= 0,
      depthPacking: S.depthPacking || 0,
      index0AttributeName: S.index0AttributeName,
      extensionDerivatives: Te && S.extensions.derivatives === !0,
      extensionFragDepth: Te && S.extensions.fragDepth === !0,
      extensionDrawBuffers: Te && S.extensions.drawBuffers === !0,
      extensionShaderTextureLOD: Te && S.extensions.shaderTextureLOD === !0,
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
    const w = v[S.type];
    let j;
    if (w) {
      const Y = Vn[w];
      j = sp.clone(Y.uniforms);
    } else
      j = S.uniforms;
    return j;
  }
  function R(S, w) {
    let j;
    for (let Y = 0, N = c.length; Y < N; Y++) {
      const V = c[Y];
      if (V.cacheKey === w) {
        j = V, ++j.usedTimes;
        break;
      }
    }
    return j === void 0 && (j = new QA(n, w, S, r), c.push(j)), j;
  }
  function P(S) {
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
    acquireProgram: R,
    releaseProgram: P,
    releaseShaderCache: A,
    // Exposed for resource monitoring & error feedback via renderer.info:
    programs: c,
    dispose: G
  };
}
function sw() {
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
function rw(n, e) {
  return n.groupOrder !== e.groupOrder ? n.groupOrder - e.groupOrder : n.renderOrder !== e.renderOrder ? n.renderOrder - e.renderOrder : n.material.id !== e.material.id ? n.material.id - e.material.id : n.z !== e.z ? n.z - e.z : n.id - e.id;
}
function Wf(n, e) {
  return n.groupOrder !== e.groupOrder ? n.groupOrder - e.groupOrder : n.renderOrder !== e.renderOrder ? n.renderOrder - e.renderOrder : n.z !== e.z ? e.z - n.z : n.id - e.id;
}
function jf() {
  const n = [];
  let e = 0;
  const t = [], i = [], s = [];
  function r() {
    e = 0, t.length = 0, i.length = 0, s.length = 0;
  }
  function o(f, h, m, v, _, d) {
    let p = n[e];
    return p === void 0 ? (p = {
      id: f.id,
      object: f,
      geometry: h,
      material: m,
      groupOrder: v,
      renderOrder: f.renderOrder,
      z: _,
      group: d
    }, n[e] = p) : (p.id = f.id, p.object = f, p.geometry = h, p.material = m, p.groupOrder = v, p.renderOrder = f.renderOrder, p.z = _, p.group = d), e++, p;
  }
  function a(f, h, m, v, _, d) {
    const p = o(f, h, m, v, _, d);
    m.transmission > 0 ? i.push(p) : m.transparent === !0 ? s.push(p) : t.push(p);
  }
  function l(f, h, m, v, _, d) {
    const p = o(f, h, m, v, _, d);
    m.transmission > 0 ? i.unshift(p) : m.transparent === !0 ? s.unshift(p) : t.unshift(p);
  }
  function c(f, h) {
    t.length > 1 && t.sort(f || rw), i.length > 1 && i.sort(h || Wf), s.length > 1 && s.sort(h || Wf);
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
function aw() {
  let n = /* @__PURE__ */ new WeakMap();
  function e(i, s) {
    const r = n.get(i);
    let o;
    return r === void 0 ? (o = new jf(), n.set(i, [o])) : s >= r.length ? (o = new jf(), r.push(o)) : o = r[s], o;
  }
  function t() {
    n = /* @__PURE__ */ new WeakMap();
  }
  return {
    get: e,
    dispose: t
  };
}
function ow() {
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
            color: new ct()
          };
          break;
        case "SpotLight":
          t = {
            position: new H(),
            direction: new H(),
            color: new ct(),
            distance: 0,
            coneCos: 0,
            penumbraCos: 0,
            decay: 0
          };
          break;
        case "PointLight":
          t = {
            position: new H(),
            color: new ct(),
            distance: 0,
            decay: 0
          };
          break;
        case "HemisphereLight":
          t = {
            direction: new H(),
            skyColor: new ct(),
            groundColor: new ct()
          };
          break;
        case "RectAreaLight":
          t = {
            color: new ct(),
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
function lw() {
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
            shadowMapSize: new We()
          };
          break;
        case "SpotLight":
          t = {
            shadowBias: 0,
            shadowNormalBias: 0,
            shadowRadius: 1,
            shadowMapSize: new We()
          };
          break;
        case "PointLight":
          t = {
            shadowBias: 0,
            shadowNormalBias: 0,
            shadowRadius: 1,
            shadowMapSize: new We(),
            shadowCameraNear: 1,
            shadowCameraFar: 1e3
          };
          break;
      }
      return n[e.id] = t, t;
    }
  };
}
let cw = 0;
function uw(n, e) {
  return (e.castShadow ? 2 : 0) - (n.castShadow ? 2 : 0) + (e.map ? 1 : 0) - (n.map ? 1 : 0);
}
function fw(n, e) {
  const t = new ow(), i = lw(), s = {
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
  const r = new H(), o = new Ct(), a = new Ct();
  function l(u, f) {
    let h = 0, m = 0, v = 0;
    for (let j = 0; j < 9; j++) s.probe[j].set(0, 0, 0);
    let _ = 0, d = 0, p = 0, y = 0, g = 0, T = 0, R = 0, P = 0, A = 0, G = 0;
    u.sort(uw);
    const S = f === !0 ? Math.PI : 1;
    for (let j = 0, Y = u.length; j < Y; j++) {
      const N = u[j], V = N.color, X = N.intensity, le = N.distance, W = N.shadow && N.shadow.map ? N.shadow.map.texture : null;
      if (N.isAmbientLight)
        h += V.r * X * S, m += V.g * X * S, v += V.b * X * S;
      else if (N.isLightProbe)
        for (let K = 0; K < 9; K++)
          s.probe[K].addScaledVector(N.sh.coefficients[K], X);
      else if (N.isDirectionalLight) {
        const K = t.get(N);
        if (K.color.copy(N.color).multiplyScalar(N.intensity * S), N.castShadow) {
          const ge = N.shadow, be = i.get(N);
          be.shadowBias = ge.bias, be.shadowNormalBias = ge.normalBias, be.shadowRadius = ge.radius, be.shadowMapSize = ge.mapSize, s.directionalShadow[_] = be, s.directionalShadowMap[_] = W, s.directionalShadowMatrix[_] = N.shadow.matrix, T++;
        }
        s.directional[_] = K, _++;
      } else if (N.isSpotLight) {
        const K = t.get(N);
        K.position.setFromMatrixPosition(N.matrixWorld), K.color.copy(V).multiplyScalar(X * S), K.distance = le, K.coneCos = Math.cos(N.angle), K.penumbraCos = Math.cos(N.angle * (1 - N.penumbra)), K.decay = N.decay, s.spot[p] = K;
        const ge = N.shadow;
        if (N.map && (s.spotLightMap[A] = N.map, A++, ge.updateMatrices(N), N.castShadow && G++), s.spotLightMatrix[p] = ge.matrix, N.castShadow) {
          const be = i.get(N);
          be.shadowBias = ge.bias, be.shadowNormalBias = ge.normalBias, be.shadowRadius = ge.radius, be.shadowMapSize = ge.mapSize, s.spotShadow[p] = be, s.spotShadowMap[p] = W, P++;
        }
        p++;
      } else if (N.isRectAreaLight) {
        const K = t.get(N);
        K.color.copy(V).multiplyScalar(X), K.halfWidth.set(N.width * 0.5, 0, 0), K.halfHeight.set(0, N.height * 0.5, 0), s.rectArea[y] = K, y++;
      } else if (N.isPointLight) {
        const K = t.get(N);
        if (K.color.copy(N.color).multiplyScalar(N.intensity * S), K.distance = N.distance, K.decay = N.decay, N.castShadow) {
          const ge = N.shadow, be = i.get(N);
          be.shadowBias = ge.bias, be.shadowNormalBias = ge.normalBias, be.shadowRadius = ge.radius, be.shadowMapSize = ge.mapSize, be.shadowCameraNear = ge.camera.near, be.shadowCameraFar = ge.camera.far, s.pointShadow[d] = be, s.pointShadowMap[d] = W, s.pointShadowMatrix[d] = N.shadow.matrix, R++;
        }
        s.point[d] = K, d++;
      } else if (N.isHemisphereLight) {
        const K = t.get(N);
        K.skyColor.copy(N.color).multiplyScalar(X * S), K.groundColor.copy(N.groundColor).multiplyScalar(X * S), s.hemi[g] = K, g++;
      }
    }
    y > 0 && (e.isWebGL2 || n.has("OES_texture_float_linear") === !0 ? (s.rectAreaLTC1 = Ne.LTC_FLOAT_1, s.rectAreaLTC2 = Ne.LTC_FLOAT_2) : n.has("OES_texture_half_float_linear") === !0 ? (s.rectAreaLTC1 = Ne.LTC_HALF_1, s.rectAreaLTC2 = Ne.LTC_HALF_2) : console.error("THREE.WebGLRenderer: Unable to use RectAreaLight. Missing WebGL extensions.")), s.ambient[0] = h, s.ambient[1] = m, s.ambient[2] = v;
    const w = s.hash;
    (w.directionalLength !== _ || w.pointLength !== d || w.spotLength !== p || w.rectAreaLength !== y || w.hemiLength !== g || w.numDirectionalShadows !== T || w.numPointShadows !== R || w.numSpotShadows !== P || w.numSpotMaps !== A) && (s.directional.length = _, s.spot.length = p, s.rectArea.length = y, s.point.length = d, s.hemi.length = g, s.directionalShadow.length = T, s.directionalShadowMap.length = T, s.pointShadow.length = R, s.pointShadowMap.length = R, s.spotShadow.length = P, s.spotShadowMap.length = P, s.directionalShadowMatrix.length = T, s.pointShadowMatrix.length = R, s.spotLightMatrix.length = P + A - G, s.spotLightMap.length = A, s.numSpotLightShadowsWithMaps = G, w.directionalLength = _, w.pointLength = d, w.spotLength = p, w.rectAreaLength = y, w.hemiLength = g, w.numDirectionalShadows = T, w.numPointShadows = R, w.numSpotShadows = P, w.numSpotMaps = A, s.version = cw++);
  }
  function c(u, f) {
    let h = 0, m = 0, v = 0, _ = 0, d = 0;
    const p = f.matrixWorldInverse;
    for (let y = 0, g = u.length; y < g; y++) {
      const T = u[y];
      if (T.isDirectionalLight) {
        const R = s.directional[h];
        R.direction.setFromMatrixPosition(T.matrixWorld), r.setFromMatrixPosition(T.target.matrixWorld), R.direction.sub(r), R.direction.transformDirection(p), h++;
      } else if (T.isSpotLight) {
        const R = s.spot[v];
        R.position.setFromMatrixPosition(T.matrixWorld), R.position.applyMatrix4(p), R.direction.setFromMatrixPosition(T.matrixWorld), r.setFromMatrixPosition(T.target.matrixWorld), R.direction.sub(r), R.direction.transformDirection(p), v++;
      } else if (T.isRectAreaLight) {
        const R = s.rectArea[_];
        R.position.setFromMatrixPosition(T.matrixWorld), R.position.applyMatrix4(p), a.identity(), o.copy(T.matrixWorld), o.premultiply(p), a.extractRotation(o), R.halfWidth.set(T.width * 0.5, 0, 0), R.halfHeight.set(0, T.height * 0.5, 0), R.halfWidth.applyMatrix4(a), R.halfHeight.applyMatrix4(a), _++;
      } else if (T.isPointLight) {
        const R = s.point[m];
        R.position.setFromMatrixPosition(T.matrixWorld), R.position.applyMatrix4(p), m++;
      } else if (T.isHemisphereLight) {
        const R = s.hemi[d];
        R.direction.setFromMatrixPosition(T.matrixWorld), R.direction.transformDirection(p), d++;
      }
    }
  }
  return {
    setup: l,
    setupView: c,
    state: s
  };
}
function Xf(n, e) {
  const t = new fw(n, e), i = [], s = [];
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
function hw(n, e) {
  let t = /* @__PURE__ */ new WeakMap();
  function i(r, o = 0) {
    const a = t.get(r);
    let l;
    return a === void 0 ? (l = new Xf(n, e), t.set(r, [l])) : o >= a.length ? (l = new Xf(n, e), a.push(l)) : l = a[o], l;
  }
  function s() {
    t = /* @__PURE__ */ new WeakMap();
  }
  return {
    get: i,
    dispose: s
  };
}
class dw extends ur {
  constructor(e) {
    super(), this.isMeshDepthMaterial = !0, this.type = "MeshDepthMaterial", this.depthPacking = oS, this.map = null, this.alphaMap = null, this.displacementMap = null, this.displacementScale = 1, this.displacementBias = 0, this.wireframe = !1, this.wireframeLinewidth = 1, this.setValues(e);
  }
  copy(e) {
    return super.copy(e), this.depthPacking = e.depthPacking, this.map = e.map, this.alphaMap = e.alphaMap, this.displacementMap = e.displacementMap, this.displacementScale = e.displacementScale, this.displacementBias = e.displacementBias, this.wireframe = e.wireframe, this.wireframeLinewidth = e.wireframeLinewidth, this;
  }
}
class pw extends ur {
  constructor(e) {
    super(), this.isMeshDistanceMaterial = !0, this.type = "MeshDistanceMaterial", this.map = null, this.alphaMap = null, this.displacementMap = null, this.displacementScale = 1, this.displacementBias = 0, this.setValues(e);
  }
  copy(e) {
    return super.copy(e), this.map = e.map, this.alphaMap = e.alphaMap, this.displacementMap = e.displacementMap, this.displacementScale = e.displacementScale, this.displacementBias = e.displacementBias, this;
  }
}
const mw = `void main() {
	gl_Position = vec4( position, 1.0 );
}`, gw = `uniform sampler2D shadow_pass;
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
function _w(n, e, t) {
  let i = new Rc();
  const s = new We(), r = new We(), o = new bt(), a = new dw({ depthPacking: lS }), l = new pw(), c = {}, u = t.maxTextureSize, f = { [Yn]: on, [on]: Yn, [En]: En }, h = new Ti({
    defines: {
      VSM_SAMPLES: 8
    },
    uniforms: {
      shadow_pass: { value: null },
      resolution: { value: new We() },
      radius: { value: 4 }
    },
    vertexShader: mw,
    fragmentShader: gw
  }), m = h.clone();
  m.defines.HORIZONTAL_PASS = 1;
  const v = new Ri();
  v.setAttribute(
    "position",
    new Nn(
      new Float32Array([-1, -1, 0.5, 3, -1, 0.5, -1, 3, 0.5]),
      3
    )
  );
  const _ = new xt(v, h), d = this;
  this.enabled = !1, this.autoUpdate = !0, this.needsUpdate = !1, this.type = Ud;
  let p = this.type;
  this.render = function(R, P, A) {
    if (d.enabled === !1 || d.autoUpdate === !1 && d.needsUpdate === !1 || R.length === 0) return;
    const G = n.getRenderTarget(), S = n.getActiveCubeFace(), w = n.getActiveMipmapLevel(), j = n.state;
    j.setBlending(_i), j.buffers.color.setClear(1, 1, 1, 1), j.buffers.depth.setTest(!0), j.setScissorTest(!1);
    const Y = p !== li && this.type === li, N = p === li && this.type !== li;
    for (let V = 0, X = R.length; V < X; V++) {
      const le = R[V], W = le.shadow;
      if (W === void 0) {
        console.warn("THREE.WebGLShadowMap:", le, "has no shadow.");
        continue;
      }
      if (W.autoUpdate === !1 && W.needsUpdate === !1) continue;
      s.copy(W.mapSize);
      const K = W.getFrameExtents();
      if (s.multiply(K), r.copy(W.mapSize), (s.x > u || s.y > u) && (s.x > u && (r.x = Math.floor(u / K.x), s.x = r.x * K.x, W.mapSize.x = r.x), s.y > u && (r.y = Math.floor(u / K.y), s.y = r.y * K.y, W.mapSize.y = r.y)), W.map === null || Y === !0 || N === !0) {
        const be = this.type !== li ? { minFilter: St, magFilter: St } : {};
        W.map !== null && W.map.dispose(), W.map = new Ei(s.x, s.y, be), W.map.texture.name = le.name + ".shadowMap", W.camera.updateProjectionMatrix();
      }
      n.setRenderTarget(W.map), n.clear();
      const ge = W.getViewportCount();
      for (let be = 0; be < ge; be++) {
        const q = W.getViewport(be);
        o.set(
          r.x * q.x,
          r.y * q.y,
          r.x * q.z,
          r.y * q.w
        ), j.viewport(o), W.updateMatrices(le, be), i = W.getFrustum(), T(P, A, W.camera, le, this.type);
      }
      W.isPointLightShadow !== !0 && this.type === li && y(W, A), W.needsUpdate = !1;
    }
    p = this.type, d.needsUpdate = !1, n.setRenderTarget(G, S, w);
  };
  function y(R, P) {
    const A = e.update(_);
    h.defines.VSM_SAMPLES !== R.blurSamples && (h.defines.VSM_SAMPLES = R.blurSamples, m.defines.VSM_SAMPLES = R.blurSamples, h.needsUpdate = !0, m.needsUpdate = !0), R.mapPass === null && (R.mapPass = new Ei(s.x, s.y)), h.uniforms.shadow_pass.value = R.map.texture, h.uniforms.resolution.value = R.mapSize, h.uniforms.radius.value = R.radius, n.setRenderTarget(R.mapPass), n.clear(), n.renderBufferDirect(P, null, A, h, _, null), m.uniforms.shadow_pass.value = R.mapPass.texture, m.uniforms.resolution.value = R.mapSize, m.uniforms.radius.value = R.radius, n.setRenderTarget(R.map), n.clear(), n.renderBufferDirect(P, null, A, m, _, null);
  }
  function g(R, P, A, G) {
    let S = null;
    const w = A.isPointLight === !0 ? R.customDistanceMaterial : R.customDepthMaterial;
    if (w !== void 0)
      S = w;
    else if (S = A.isPointLight === !0 ? l : a, n.localClippingEnabled && P.clipShadows === !0 && Array.isArray(P.clippingPlanes) && P.clippingPlanes.length !== 0 || P.displacementMap && P.displacementScale !== 0 || P.alphaMap && P.alphaTest > 0 || P.map && P.alphaTest > 0) {
      const j = S.uuid, Y = P.uuid;
      let N = c[j];
      N === void 0 && (N = {}, c[j] = N);
      let V = N[Y];
      V === void 0 && (V = S.clone(), N[Y] = V), S = V;
    }
    if (S.visible = P.visible, S.wireframe = P.wireframe, G === li ? S.side = P.shadowSide !== null ? P.shadowSide : P.side : S.side = P.shadowSide !== null ? P.shadowSide : f[P.side], S.alphaMap = P.alphaMap, S.alphaTest = P.alphaTest, S.map = P.map, S.clipShadows = P.clipShadows, S.clippingPlanes = P.clippingPlanes, S.clipIntersection = P.clipIntersection, S.displacementMap = P.displacementMap, S.displacementScale = P.displacementScale, S.displacementBias = P.displacementBias, S.wireframeLinewidth = P.wireframeLinewidth, S.linewidth = P.linewidth, A.isPointLight === !0 && S.isMeshDistanceMaterial === !0) {
      const j = n.properties.get(S);
      j.light = A;
    }
    return S;
  }
  function T(R, P, A, G, S) {
    if (R.visible === !1) return;
    if (R.layers.test(P.layers) && (R.isMesh || R.isLine || R.isPoints) && (R.castShadow || R.receiveShadow && S === li) && (!R.frustumCulled || i.intersectsObject(R))) {
      R.modelViewMatrix.multiplyMatrices(A.matrixWorldInverse, R.matrixWorld);
      const Y = e.update(R), N = R.material;
      if (Array.isArray(N)) {
        const V = Y.groups;
        for (let X = 0, le = V.length; X < le; X++) {
          const W = V[X], K = N[W.materialIndex];
          if (K && K.visible) {
            const ge = g(R, K, G, S);
            n.renderBufferDirect(A, null, Y, ge, R, W);
          }
        }
      } else if (N.visible) {
        const V = g(R, N, G, S);
        n.renderBufferDirect(A, null, Y, V, R, null);
      }
    }
    const j = R.children;
    for (let Y = 0, N = j.length; Y < N; Y++)
      T(j[Y], P, A, G, S);
  }
}
function vw(n, e, t) {
  const i = t.isWebGL2;
  function s() {
    let F = !1;
    const Oe = new bt();
    let ae = null;
    const Te = new bt(0, 0, 0, 0);
    return {
      setMask: function(Le) {
        ae !== Le && !F && (n.colorMask(Le, Le, Le, Le), ae = Le);
      },
      setLocked: function(Le) {
        F = Le;
      },
      setClear: function(Le, it, lt, ft, fe) {
        fe === !0 && (Le *= ft, it *= ft, lt *= ft), Oe.set(Le, it, lt, ft), Te.equals(Oe) === !1 && (n.clearColor(Le, it, lt, ft), Te.copy(Oe));
      },
      reset: function() {
        F = !1, ae = null, Te.set(-1, 0, 0, 0);
      }
    };
  }
  function r() {
    let F = !1, Oe = null, ae = null, Te = null;
    return {
      setTest: function(Le) {
        Le ? B(n.DEPTH_TEST) : oe(n.DEPTH_TEST);
      },
      setMask: function(Le) {
        Oe !== Le && !F && (n.depthMask(Le), Oe = Le);
      },
      setFunc: function(Le) {
        if (ae !== Le) {
          switch (Le) {
            case Fb:
              n.depthFunc(n.NEVER);
              break;
            case kb:
              n.depthFunc(n.ALWAYS);
              break;
            case Bb:
              n.depthFunc(n.LESS);
              break;
            case $l:
              n.depthFunc(n.LEQUAL);
              break;
            case zb:
              n.depthFunc(n.EQUAL);
              break;
            case Hb:
              n.depthFunc(n.GEQUAL);
              break;
            case Gb:
              n.depthFunc(n.GREATER);
              break;
            case Vb:
              n.depthFunc(n.NOTEQUAL);
              break;
            default:
              n.depthFunc(n.LEQUAL);
          }
          ae = Le;
        }
      },
      setLocked: function(Le) {
        F = Le;
      },
      setClear: function(Le) {
        Te !== Le && (n.clearDepth(Le), Te = Le);
      },
      reset: function() {
        F = !1, Oe = null, ae = null, Te = null;
      }
    };
  }
  function o() {
    let F = !1, Oe = null, ae = null, Te = null, Le = null, it = null, lt = null, ft = null, fe = null;
    return {
      setTest: function(L) {
        F || (L ? B(n.STENCIL_TEST) : oe(n.STENCIL_TEST));
      },
      setMask: function(L) {
        Oe !== L && !F && (n.stencilMask(L), Oe = L);
      },
      setFunc: function(L, Be, Qe) {
        (ae !== L || Te !== Be || Le !== Qe) && (n.stencilFunc(L, Be, Qe), ae = L, Te = Be, Le = Qe);
      },
      setOp: function(L, Be, Qe) {
        (it !== L || lt !== Be || ft !== Qe) && (n.stencilOp(L, Be, Qe), it = L, lt = Be, ft = Qe);
      },
      setLocked: function(L) {
        F = L;
      },
      setClear: function(L) {
        fe !== L && (n.clearStencil(L), fe = L);
      },
      reset: function() {
        F = !1, Oe = null, ae = null, Te = null, Le = null, it = null, lt = null, ft = null, fe = null;
      }
    };
  }
  const a = new s(), l = new r(), c = new o(), u = /* @__PURE__ */ new WeakMap(), f = /* @__PURE__ */ new WeakMap();
  let h = {}, m = {}, v = /* @__PURE__ */ new WeakMap(), _ = [], d = null, p = !1, y = null, g = null, T = null, R = null, P = null, A = null, G = null, S = !1, w = null, j = null, Y = null, N = null, V = null;
  const X = n.getParameter(n.MAX_COMBINED_TEXTURE_IMAGE_UNITS);
  let le = !1, W = 0;
  const K = n.getParameter(n.VERSION);
  K.indexOf("WebGL") !== -1 ? (W = parseFloat(/^WebGL (\d)/.exec(K)[1]), le = W >= 1) : K.indexOf("OpenGL ES") !== -1 && (W = parseFloat(/^OpenGL ES (\d)/.exec(K)[1]), le = W >= 2);
  let ge = null, be = {};
  const q = n.getParameter(n.SCISSOR_BOX), O = n.getParameter(n.VIEWPORT), te = new bt().fromArray(q), ye = new bt().fromArray(O);
  function Ae(F, Oe, ae, Te) {
    const Le = new Uint8Array(4), it = n.createTexture();
    n.bindTexture(F, it), n.texParameteri(F, n.TEXTURE_MIN_FILTER, n.NEAREST), n.texParameteri(F, n.TEXTURE_MAG_FILTER, n.NEAREST);
    for (let lt = 0; lt < ae; lt++)
      i && (F === n.TEXTURE_3D || F === n.TEXTURE_2D_ARRAY) ? n.texImage3D(Oe, 0, n.RGBA, 1, 1, Te, 0, n.RGBA, n.UNSIGNED_BYTE, Le) : n.texImage2D(Oe + lt, 0, n.RGBA, 1, 1, 0, n.RGBA, n.UNSIGNED_BYTE, Le);
    return it;
  }
  const Ue = {};
  Ue[n.TEXTURE_2D] = Ae(n.TEXTURE_2D, n.TEXTURE_2D, 1), Ue[n.TEXTURE_CUBE_MAP] = Ae(n.TEXTURE_CUBE_MAP, n.TEXTURE_CUBE_MAP_POSITIVE_X, 6), i && (Ue[n.TEXTURE_2D_ARRAY] = Ae(n.TEXTURE_2D_ARRAY, n.TEXTURE_2D_ARRAY, 1, 1), Ue[n.TEXTURE_3D] = Ae(n.TEXTURE_3D, n.TEXTURE_3D, 1, 1)), a.setClear(0, 0, 0, 1), l.setClear(1), c.setClear(0), B(n.DEPTH_TEST), l.setFunc($l), $(!1), ne(Pu), B(n.CULL_FACE), U(_i);
  function B(F) {
    h[F] !== !0 && (n.enable(F), h[F] = !0);
  }
  function oe(F) {
    h[F] !== !1 && (n.disable(F), h[F] = !1);
  }
  function ce(F, Oe) {
    return m[F] !== Oe ? (n.bindFramebuffer(F, Oe), m[F] = Oe, i && (F === n.DRAW_FRAMEBUFFER && (m[n.FRAMEBUFFER] = Oe), F === n.FRAMEBUFFER && (m[n.DRAW_FRAMEBUFFER] = Oe)), !0) : !1;
  }
  function we(F, Oe) {
    let ae = _, Te = !1;
    if (F)
      if (ae = v.get(Oe), ae === void 0 && (ae = [], v.set(Oe, ae)), F.isWebGLMultipleRenderTargets) {
        const Le = F.texture;
        if (ae.length !== Le.length || ae[0] !== n.COLOR_ATTACHMENT0) {
          for (let it = 0, lt = Le.length; it < lt; it++)
            ae[it] = n.COLOR_ATTACHMENT0 + it;
          ae.length = Le.length, Te = !0;
        }
      } else
        ae[0] !== n.COLOR_ATTACHMENT0 && (ae[0] = n.COLOR_ATTACHMENT0, Te = !0);
    else
      ae[0] !== n.BACK && (ae[0] = n.BACK, Te = !0);
    Te && (t.isWebGL2 ? n.drawBuffers(ae) : e.get("WEBGL_draw_buffers").drawBuffersWEBGL(ae));
  }
  function Pe(F) {
    return d !== F ? (n.useProgram(F), d = F, !0) : !1;
  }
  const x = {
    [js]: n.FUNC_ADD,
    [Ab]: n.FUNC_SUBTRACT,
    [wb]: n.FUNC_REVERSE_SUBTRACT
  };
  if (i)
    x[Uu] = n.MIN, x[Ou] = n.MAX;
  else {
    const F = e.get("EXT_blend_minmax");
    F !== null && (x[Uu] = F.MIN_EXT, x[Ou] = F.MAX_EXT);
  }
  const D = {
    [Rb]: n.ZERO,
    [Cb]: n.ONE,
    [Pb]: n.SRC_COLOR,
    [Od]: n.SRC_ALPHA,
    [Nb]: n.SRC_ALPHA_SATURATE,
    [Ub]: n.DST_COLOR,
    [Db]: n.DST_ALPHA,
    [Lb]: n.ONE_MINUS_SRC_COLOR,
    [Nd]: n.ONE_MINUS_SRC_ALPHA,
    [Ob]: n.ONE_MINUS_DST_COLOR,
    [Ib]: n.ONE_MINUS_DST_ALPHA
  };
  function U(F, Oe, ae, Te, Le, it, lt, ft) {
    if (F === _i) {
      p === !0 && (oe(n.BLEND), p = !1);
      return;
    }
    if (p === !1 && (B(n.BLEND), p = !0), F !== Tb) {
      if (F !== y || ft !== S) {
        if ((g !== js || P !== js) && (n.blendEquation(n.FUNC_ADD), g = js, P = js), ft)
          switch (F) {
            case Ks:
              n.blendFuncSeparate(n.ONE, n.ONE_MINUS_SRC_ALPHA, n.ONE, n.ONE_MINUS_SRC_ALPHA);
              break;
            case Lu:
              n.blendFunc(n.ONE, n.ONE);
              break;
            case Du:
              n.blendFuncSeparate(n.ZERO, n.ONE_MINUS_SRC_COLOR, n.ZERO, n.ONE);
              break;
            case Iu:
              n.blendFuncSeparate(n.ZERO, n.SRC_COLOR, n.ZERO, n.SRC_ALPHA);
              break;
            default:
              console.error("THREE.WebGLState: Invalid blending: ", F);
              break;
          }
        else
          switch (F) {
            case Ks:
              n.blendFuncSeparate(n.SRC_ALPHA, n.ONE_MINUS_SRC_ALPHA, n.ONE, n.ONE_MINUS_SRC_ALPHA);
              break;
            case Lu:
              n.blendFunc(n.SRC_ALPHA, n.ONE);
              break;
            case Du:
              n.blendFuncSeparate(n.ZERO, n.ONE_MINUS_SRC_COLOR, n.ZERO, n.ONE);
              break;
            case Iu:
              n.blendFunc(n.ZERO, n.SRC_COLOR);
              break;
            default:
              console.error("THREE.WebGLState: Invalid blending: ", F);
              break;
          }
        T = null, R = null, A = null, G = null, y = F, S = ft;
      }
      return;
    }
    Le = Le || Oe, it = it || ae, lt = lt || Te, (Oe !== g || Le !== P) && (n.blendEquationSeparate(x[Oe], x[Le]), g = Oe, P = Le), (ae !== T || Te !== R || it !== A || lt !== G) && (n.blendFuncSeparate(D[ae], D[Te], D[it], D[lt]), T = ae, R = Te, A = it, G = lt), y = F, S = !1;
  }
  function z(F, Oe) {
    F.side === En ? oe(n.CULL_FACE) : B(n.CULL_FACE);
    let ae = F.side === on;
    Oe && (ae = !ae), $(ae), F.blending === Ks && F.transparent === !1 ? U(_i) : U(F.blending, F.blendEquation, F.blendSrc, F.blendDst, F.blendEquationAlpha, F.blendSrcAlpha, F.blendDstAlpha, F.premultipliedAlpha), l.setFunc(F.depthFunc), l.setTest(F.depthTest), l.setMask(F.depthWrite), a.setMask(F.colorWrite);
    const Te = F.stencilWrite;
    c.setTest(Te), Te && (c.setMask(F.stencilWriteMask), c.setFunc(F.stencilFunc, F.stencilRef, F.stencilFuncMask), c.setOp(F.stencilFail, F.stencilZFail, F.stencilZPass)), me(F.polygonOffset, F.polygonOffsetFactor, F.polygonOffsetUnits), F.alphaToCoverage === !0 ? B(n.SAMPLE_ALPHA_TO_COVERAGE) : oe(n.SAMPLE_ALPHA_TO_COVERAGE);
  }
  function $(F) {
    w !== F && (F ? n.frontFace(n.CW) : n.frontFace(n.CCW), w = F);
  }
  function ne(F) {
    F !== bb ? (B(n.CULL_FACE), F !== j && (F === Pu ? n.cullFace(n.BACK) : F === Sb ? n.cullFace(n.FRONT) : n.cullFace(n.FRONT_AND_BACK))) : oe(n.CULL_FACE), j = F;
  }
  function Me(F) {
    F !== Y && (le && n.lineWidth(F), Y = F);
  }
  function me(F, Oe, ae) {
    F ? (B(n.POLYGON_OFFSET_FILL), (N !== Oe || V !== ae) && (n.polygonOffset(Oe, ae), N = Oe, V = ae)) : oe(n.POLYGON_OFFSET_FILL);
  }
  function re(F) {
    F ? B(n.SCISSOR_TEST) : oe(n.SCISSOR_TEST);
  }
  function he(F) {
    F === void 0 && (F = n.TEXTURE0 + X - 1), ge !== F && (n.activeTexture(F), ge = F);
  }
  function Fe(F, Oe, ae) {
    ae === void 0 && (ge === null ? ae = n.TEXTURE0 + X - 1 : ae = ge);
    let Te = be[ae];
    Te === void 0 && (Te = { type: void 0, texture: void 0 }, be[ae] = Te), (Te.type !== F || Te.texture !== Oe) && (ge !== ae && (n.activeTexture(ae), ge = ae), n.bindTexture(F, Oe || Ue[F]), Te.type = F, Te.texture = Oe);
  }
  function E() {
    const F = be[ge];
    F !== void 0 && F.type !== void 0 && (n.bindTexture(F.type, null), F.type = void 0, F.texture = void 0);
  }
  function M() {
    try {
      n.compressedTexImage2D.apply(n, arguments);
    } catch (F) {
      console.error("THREE.WebGLState:", F);
    }
  }
  function k() {
    try {
      n.compressedTexImage3D.apply(n, arguments);
    } catch (F) {
      console.error("THREE.WebGLState:", F);
    }
  }
  function _e() {
    try {
      n.texSubImage2D.apply(n, arguments);
    } catch (F) {
      console.error("THREE.WebGLState:", F);
    }
  }
  function ue() {
    try {
      n.texSubImage3D.apply(n, arguments);
    } catch (F) {
      console.error("THREE.WebGLState:", F);
    }
  }
  function ve() {
    try {
      n.compressedTexSubImage2D.apply(n, arguments);
    } catch (F) {
      console.error("THREE.WebGLState:", F);
    }
  }
  function Ie() {
    try {
      n.compressedTexSubImage3D.apply(n, arguments);
    } catch (F) {
      console.error("THREE.WebGLState:", F);
    }
  }
  function Se() {
    try {
      n.texStorage2D.apply(n, arguments);
    } catch (F) {
      console.error("THREE.WebGLState:", F);
    }
  }
  function J() {
    try {
      n.texStorage3D.apply(n, arguments);
    } catch (F) {
      console.error("THREE.WebGLState:", F);
    }
  }
  function I() {
    try {
      n.texImage2D.apply(n, arguments);
    } catch (F) {
      console.error("THREE.WebGLState:", F);
    }
  }
  function xe() {
    try {
      n.texImage3D.apply(n, arguments);
    } catch (F) {
      console.error("THREE.WebGLState:", F);
    }
  }
  function De(F) {
    te.equals(F) === !1 && (n.scissor(F.x, F.y, F.z, F.w), te.copy(F));
  }
  function Ee(F) {
    ye.equals(F) === !1 && (n.viewport(F.x, F.y, F.z, F.w), ye.copy(F));
  }
  function Ce(F, Oe) {
    let ae = f.get(Oe);
    ae === void 0 && (ae = /* @__PURE__ */ new WeakMap(), f.set(Oe, ae));
    let Te = ae.get(F);
    Te === void 0 && (Te = n.getUniformBlockIndex(Oe, F.name), ae.set(F, Te));
  }
  function Xe(F, Oe) {
    const Te = f.get(Oe).get(F);
    u.get(Oe) !== Te && (n.uniformBlockBinding(Oe, Te, F.__bindingPointIndex), u.set(Oe, Te));
  }
  function et() {
    n.disable(n.BLEND), n.disable(n.CULL_FACE), n.disable(n.DEPTH_TEST), n.disable(n.POLYGON_OFFSET_FILL), n.disable(n.SCISSOR_TEST), n.disable(n.STENCIL_TEST), n.disable(n.SAMPLE_ALPHA_TO_COVERAGE), n.blendEquation(n.FUNC_ADD), n.blendFunc(n.ONE, n.ZERO), n.blendFuncSeparate(n.ONE, n.ZERO, n.ONE, n.ZERO), n.colorMask(!0, !0, !0, !0), n.clearColor(0, 0, 0, 0), n.depthMask(!0), n.depthFunc(n.LESS), n.clearDepth(1), n.stencilMask(4294967295), n.stencilFunc(n.ALWAYS, 0, 4294967295), n.stencilOp(n.KEEP, n.KEEP, n.KEEP), n.clearStencil(0), n.cullFace(n.BACK), n.frontFace(n.CCW), n.polygonOffset(0, 0), n.activeTexture(n.TEXTURE0), n.bindFramebuffer(n.FRAMEBUFFER, null), i === !0 && (n.bindFramebuffer(n.DRAW_FRAMEBUFFER, null), n.bindFramebuffer(n.READ_FRAMEBUFFER, null)), n.useProgram(null), n.lineWidth(1), n.scissor(0, 0, n.canvas.width, n.canvas.height), n.viewport(0, 0, n.canvas.width, n.canvas.height), h = {}, ge = null, be = {}, m = {}, v = /* @__PURE__ */ new WeakMap(), _ = [], d = null, p = !1, y = null, g = null, T = null, R = null, P = null, A = null, G = null, S = !1, w = null, j = null, Y = null, N = null, V = null, te.set(0, 0, n.canvas.width, n.canvas.height), ye.set(0, 0, n.canvas.width, n.canvas.height), a.reset(), l.reset(), c.reset();
  }
  return {
    buffers: {
      color: a,
      depth: l,
      stencil: c
    },
    enable: B,
    disable: oe,
    bindFramebuffer: ce,
    drawBuffers: we,
    useProgram: Pe,
    setBlending: U,
    setMaterial: z,
    setFlipSided: $,
    setCullFace: ne,
    setLineWidth: Me,
    setPolygonOffset: me,
    setScissorTest: re,
    activeTexture: he,
    bindTexture: Fe,
    unbindTexture: E,
    compressedTexImage2D: M,
    compressedTexImage3D: k,
    texImage2D: I,
    texImage3D: xe,
    updateUBOMapping: Ce,
    uniformBlockBinding: Xe,
    texStorage2D: Se,
    texStorage3D: J,
    texSubImage2D: _e,
    texSubImage3D: ue,
    compressedTexSubImage2D: ve,
    compressedTexSubImage3D: Ie,
    scissor: De,
    viewport: Ee,
    reset: et
  };
}
function xw(n, e, t, i, s, r, o) {
  const a = s.isWebGL2, l = s.maxTextures, c = s.maxCubemapSize, u = s.maxTextureSize, f = s.maxSamples, h = e.has("WEBGL_multisampled_render_to_texture") ? e.get("WEBGL_multisampled_render_to_texture") : null, m = typeof navigator > "u" ? !1 : /OculusBrowser/g.test(navigator.userAgent), v = /* @__PURE__ */ new WeakMap();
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
    ) : Qa("canvas");
  }
  function g(E, M, k, _e) {
    let ue = 1;
    if ((E.width > _e || E.height > _e) && (ue = _e / Math.max(E.width, E.height)), ue < 1 || M === !0)
      if (typeof HTMLImageElement < "u" && E instanceof HTMLImageElement || typeof HTMLCanvasElement < "u" && E instanceof HTMLCanvasElement || typeof ImageBitmap < "u" && E instanceof ImageBitmap) {
        const ve = M ? ec : Math.floor, Ie = ve(ue * E.width), Se = ve(ue * E.height);
        _ === void 0 && (_ = y(Ie, Se));
        const J = k ? y(Ie, Se) : _;
        return J.width = Ie, J.height = Se, J.getContext("2d").drawImage(E, 0, 0, Ie, Se), console.warn("THREE.WebGLRenderer: Texture has been resized from (" + E.width + "x" + E.height + ") to (" + Ie + "x" + Se + ")."), J;
      } else
        return "data" in E && console.warn("THREE.WebGLRenderer: Image in DataTexture is too big (" + E.width + "x" + E.height + ")."), E;
    return E;
  }
  function T(E) {
    return uf(E.width) && uf(E.height);
  }
  function R(E) {
    return a ? !1 : E.wrapS !== Dn || E.wrapT !== Dn || E.minFilter !== St && E.minFilter !== bn;
  }
  function P(E, M) {
    return E.generateMipmaps && M && E.minFilter !== St && E.minFilter !== bn;
  }
  function A(E) {
    n.generateMipmap(E);
  }
  function G(E, M, k, _e, ue = !1) {
    if (a === !1) return M;
    if (E !== null) {
      if (n[E] !== void 0) return n[E];
      console.warn("THREE.WebGLRenderer: Attempt to use non-existing WebGL internal format '" + E + "'");
    }
    let ve = M;
    return M === n.RED && (k === n.FLOAT && (ve = n.R32F), k === n.HALF_FLOAT && (ve = n.R16F), k === n.UNSIGNED_BYTE && (ve = n.R8)), M === n.RED_INTEGER && (k === n.UNSIGNED_BYTE && (ve = n.R8UI), k === n.UNSIGNED_SHORT && (ve = n.R16UI), k === n.UNSIGNED_INT && (ve = n.R32UI), k === n.BYTE && (ve = n.R8I), k === n.SHORT && (ve = n.R16I), k === n.INT && (ve = n.R32I)), M === n.RG && (k === n.FLOAT && (ve = n.RG32F), k === n.HALF_FLOAT && (ve = n.RG16F), k === n.UNSIGNED_BYTE && (ve = n.RG8)), M === n.RGBA && (k === n.FLOAT && (ve = n.RGBA32F), k === n.HALF_FLOAT && (ve = n.RGBA16F), k === n.UNSIGNED_BYTE && (ve = _e === Mt && ue === !1 ? n.SRGB8_ALPHA8 : n.RGBA8), k === n.UNSIGNED_SHORT_4_4_4_4 && (ve = n.RGBA4), k === n.UNSIGNED_SHORT_5_5_5_1 && (ve = n.RGB5_A1)), (ve === n.R16F || ve === n.R32F || ve === n.RG16F || ve === n.RG32F || ve === n.RGBA16F || ve === n.RGBA32F) && e.get("EXT_color_buffer_float"), ve;
  }
  function S(E, M, k) {
    return P(E, k) === !0 || E.isFramebufferTexture && E.minFilter !== St && E.minFilter !== bn ? Math.log2(Math.max(M.width, M.height)) + 1 : E.mipmaps !== void 0 && E.mipmaps.length > 0 ? E.mipmaps.length : E.isCompressedTexture && Array.isArray(E.image) ? M.mipmaps.length : 1;
  }
  function w(E) {
    return E === St || E === Nu || E === Yo ? n.NEAREST : n.LINEAR;
  }
  function j(E) {
    const M = E.target;
    M.removeEventListener("dispose", j), N(M), M.isVideoTexture && v.delete(M);
  }
  function Y(E) {
    const M = E.target;
    M.removeEventListener("dispose", Y), X(M);
  }
  function N(E) {
    const M = i.get(E);
    if (M.__webglInit === void 0) return;
    const k = E.source, _e = d.get(k);
    if (_e) {
      const ue = _e[M.__cacheKey];
      ue.usedTimes--, ue.usedTimes === 0 && V(E), Object.keys(_e).length === 0 && d.delete(k);
    }
    i.remove(E);
  }
  function V(E) {
    const M = i.get(E);
    n.deleteTexture(M.__webglTexture);
    const k = E.source, _e = d.get(k);
    delete _e[M.__cacheKey], o.memory.textures--;
  }
  function X(E) {
    const M = E.texture, k = i.get(E), _e = i.get(M);
    if (_e.__webglTexture !== void 0 && (n.deleteTexture(_e.__webglTexture), o.memory.textures--), E.depthTexture && E.depthTexture.dispose(), E.isWebGLCubeRenderTarget)
      for (let ue = 0; ue < 6; ue++) {
        if (Array.isArray(k.__webglFramebuffer[ue]))
          for (let ve = 0; ve < k.__webglFramebuffer[ue].length; ve++) n.deleteFramebuffer(k.__webglFramebuffer[ue][ve]);
        else
          n.deleteFramebuffer(k.__webglFramebuffer[ue]);
        k.__webglDepthbuffer && n.deleteRenderbuffer(k.__webglDepthbuffer[ue]);
      }
    else {
      if (Array.isArray(k.__webglFramebuffer))
        for (let ue = 0; ue < k.__webglFramebuffer.length; ue++) n.deleteFramebuffer(k.__webglFramebuffer[ue]);
      else
        n.deleteFramebuffer(k.__webglFramebuffer);
      if (k.__webglDepthbuffer && n.deleteRenderbuffer(k.__webglDepthbuffer), k.__webglMultisampledFramebuffer && n.deleteFramebuffer(k.__webglMultisampledFramebuffer), k.__webglColorRenderbuffer)
        for (let ue = 0; ue < k.__webglColorRenderbuffer.length; ue++)
          k.__webglColorRenderbuffer[ue] && n.deleteRenderbuffer(k.__webglColorRenderbuffer[ue]);
      k.__webglDepthRenderbuffer && n.deleteRenderbuffer(k.__webglDepthRenderbuffer);
    }
    if (E.isWebGLMultipleRenderTargets)
      for (let ue = 0, ve = M.length; ue < ve; ue++) {
        const Ie = i.get(M[ue]);
        Ie.__webglTexture && (n.deleteTexture(Ie.__webglTexture), o.memory.textures--), i.remove(M[ue]);
      }
    i.remove(M), i.remove(E);
  }
  let le = 0;
  function W() {
    le = 0;
  }
  function K() {
    const E = le;
    return E >= l && console.warn("THREE.WebGLTextures: Trying to use " + E + " texture units while this GPU supports only " + l), le += 1, E;
  }
  function ge(E) {
    const M = [];
    return M.push(E.wrapS), M.push(E.wrapT), M.push(E.wrapR || 0), M.push(E.magFilter), M.push(E.minFilter), M.push(E.anisotropy), M.push(E.internalFormat), M.push(E.format), M.push(E.type), M.push(E.generateMipmaps), M.push(E.premultiplyAlpha), M.push(E.flipY), M.push(E.unpackAlignment), M.push(E.colorSpace), M.join();
  }
  function be(E, M) {
    const k = i.get(E);
    if (E.isVideoTexture && he(E), E.isRenderTargetTexture === !1 && E.version > 0 && k.__version !== E.version) {
      const _e = E.image;
      if (_e === null)
        console.warn("THREE.WebGLRenderer: Texture marked for update but no image data found.");
      else if (_e.complete === !1)
        console.warn("THREE.WebGLRenderer: Texture marked for update but image is incomplete");
      else {
        ce(k, E, M);
        return;
      }
    }
    t.bindTexture(n.TEXTURE_2D, k.__webglTexture, n.TEXTURE0 + M);
  }
  function q(E, M) {
    const k = i.get(E);
    if (E.version > 0 && k.__version !== E.version) {
      ce(k, E, M);
      return;
    }
    t.bindTexture(n.TEXTURE_2D_ARRAY, k.__webglTexture, n.TEXTURE0 + M);
  }
  function O(E, M) {
    const k = i.get(E);
    if (E.version > 0 && k.__version !== E.version) {
      ce(k, E, M);
      return;
    }
    t.bindTexture(n.TEXTURE_3D, k.__webglTexture, n.TEXTURE0 + M);
  }
  function te(E, M) {
    const k = i.get(E);
    if (E.version > 0 && k.__version !== E.version) {
      we(k, E, M);
      return;
    }
    t.bindTexture(n.TEXTURE_CUBE_MAP, k.__webglTexture, n.TEXTURE0 + M);
  }
  const ye = {
    [Yl]: n.REPEAT,
    [Dn]: n.CLAMP_TO_EDGE,
    [Kl]: n.MIRRORED_REPEAT
  }, Ae = {
    [St]: n.NEAREST,
    [Nu]: n.NEAREST_MIPMAP_NEAREST,
    [Yo]: n.NEAREST_MIPMAP_LINEAR,
    [bn]: n.LINEAR,
    [Zb]: n.LINEAR_MIPMAP_NEAREST,
    [$r]: n.LINEAR_MIPMAP_LINEAR
  }, Ue = {
    [fS]: n.NEVER,
    [vS]: n.ALWAYS,
    [hS]: n.LESS,
    [pS]: n.LEQUAL,
    [dS]: n.EQUAL,
    [_S]: n.GEQUAL,
    [mS]: n.GREATER,
    [gS]: n.NOTEQUAL
  };
  function B(E, M, k) {
    if (k ? (n.texParameteri(E, n.TEXTURE_WRAP_S, ye[M.wrapS]), n.texParameteri(E, n.TEXTURE_WRAP_T, ye[M.wrapT]), (E === n.TEXTURE_3D || E === n.TEXTURE_2D_ARRAY) && n.texParameteri(E, n.TEXTURE_WRAP_R, ye[M.wrapR]), n.texParameteri(E, n.TEXTURE_MAG_FILTER, Ae[M.magFilter]), n.texParameteri(E, n.TEXTURE_MIN_FILTER, Ae[M.minFilter])) : (n.texParameteri(E, n.TEXTURE_WRAP_S, n.CLAMP_TO_EDGE), n.texParameteri(E, n.TEXTURE_WRAP_T, n.CLAMP_TO_EDGE), (E === n.TEXTURE_3D || E === n.TEXTURE_2D_ARRAY) && n.texParameteri(E, n.TEXTURE_WRAP_R, n.CLAMP_TO_EDGE), (M.wrapS !== Dn || M.wrapT !== Dn) && console.warn("THREE.WebGLRenderer: Texture is not power of two. Texture.wrapS and Texture.wrapT should be set to THREE.ClampToEdgeWrapping."), n.texParameteri(E, n.TEXTURE_MAG_FILTER, w(M.magFilter)), n.texParameteri(E, n.TEXTURE_MIN_FILTER, w(M.minFilter)), M.minFilter !== St && M.minFilter !== bn && console.warn("THREE.WebGLRenderer: Texture is not power of two. Texture.minFilter should be set to THREE.NearestFilter or THREE.LinearFilter.")), M.compareFunction && (n.texParameteri(E, n.TEXTURE_COMPARE_MODE, n.COMPARE_REF_TO_TEXTURE), n.texParameteri(E, n.TEXTURE_COMPARE_FUNC, Ue[M.compareFunction])), e.has("EXT_texture_filter_anisotropic") === !0) {
      const _e = e.get("EXT_texture_filter_anisotropic");
      if (M.magFilter === St || M.minFilter !== Yo && M.minFilter !== $r || M.type === pi && e.has("OES_texture_float_linear") === !1 || a === !1 && M.type === rr && e.has("OES_texture_half_float_linear") === !1) return;
      (M.anisotropy > 1 || i.get(M).__currentAnisotropy) && (n.texParameterf(E, _e.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(M.anisotropy, s.getMaxAnisotropy())), i.get(M).__currentAnisotropy = M.anisotropy);
    }
  }
  function oe(E, M) {
    let k = !1;
    E.__webglInit === void 0 && (E.__webglInit = !0, M.addEventListener("dispose", j));
    const _e = M.source;
    let ue = d.get(_e);
    ue === void 0 && (ue = {}, d.set(_e, ue));
    const ve = ge(M);
    if (ve !== E.__cacheKey) {
      ue[ve] === void 0 && (ue[ve] = {
        texture: n.createTexture(),
        usedTimes: 0
      }, o.memory.textures++, k = !0), ue[ve].usedTimes++;
      const Ie = ue[E.__cacheKey];
      Ie !== void 0 && (ue[E.__cacheKey].usedTimes--, Ie.usedTimes === 0 && V(M)), E.__cacheKey = ve, E.__webglTexture = ue[ve].texture;
    }
    return k;
  }
  function ce(E, M, k) {
    let _e = n.TEXTURE_2D;
    (M.isDataArrayTexture || M.isCompressedArrayTexture) && (_e = n.TEXTURE_2D_ARRAY), M.isData3DTexture && (_e = n.TEXTURE_3D);
    const ue = oe(E, M), ve = M.source;
    t.bindTexture(_e, E.__webglTexture, n.TEXTURE0 + k);
    const Ie = i.get(ve);
    if (ve.version !== Ie.__version || ue === !0) {
      t.activeTexture(n.TEXTURE0 + k), n.pixelStorei(n.UNPACK_FLIP_Y_WEBGL, M.flipY), n.pixelStorei(n.UNPACK_PREMULTIPLY_ALPHA_WEBGL, M.premultiplyAlpha), n.pixelStorei(n.UNPACK_ALIGNMENT, M.unpackAlignment), n.pixelStorei(n.UNPACK_COLORSPACE_CONVERSION_WEBGL, n.NONE);
      const Se = R(M) && T(M.image) === !1;
      let J = g(M.image, Se, !1, u);
      J = Fe(M, J);
      const I = T(J) || a, xe = r.convert(M.format, M.colorSpace);
      let De = r.convert(M.type), Ee = G(M.internalFormat, xe, De, M.colorSpace, M.isVideoTexture);
      B(_e, M, I);
      let Ce;
      const Xe = M.mipmaps, et = a && M.isVideoTexture !== !0, F = Ie.__version === void 0 || ue === !0, Oe = S(M, J, I);
      if (M.isDepthTexture)
        Ee = n.DEPTH_COMPONENT, a ? M.type === pi ? Ee = n.DEPTH_COMPONENT32F : M.type === Bi ? Ee = n.DEPTH_COMPONENT24 : M.type === ps ? Ee = n.DEPTH24_STENCIL8 : Ee = n.DEPTH_COMPONENT16 : M.type === pi && console.error("WebGLRenderer: Floating point depth texture requires WebGL2."), M.format === ms && Ee === n.DEPTH_COMPONENT && M.type !== Ac && M.type !== Bi && (console.warn("THREE.WebGLRenderer: Use UnsignedShortType or UnsignedIntType for DepthFormat DepthTexture."), M.type = Bi, De = r.convert(M.type)), M.format === ar && Ee === n.DEPTH_COMPONENT && (Ee = n.DEPTH_STENCIL, M.type !== ps && (console.warn("THREE.WebGLRenderer: Use UnsignedInt248Type for DepthStencilFormat DepthTexture."), M.type = ps, De = r.convert(M.type))), F && (et ? t.texStorage2D(n.TEXTURE_2D, 1, Ee, J.width, J.height) : t.texImage2D(n.TEXTURE_2D, 0, Ee, J.width, J.height, 0, xe, De, null));
      else if (M.isDataTexture)
        if (Xe.length > 0 && I) {
          et && F && t.texStorage2D(n.TEXTURE_2D, Oe, Ee, Xe[0].width, Xe[0].height);
          for (let ae = 0, Te = Xe.length; ae < Te; ae++)
            Ce = Xe[ae], et ? t.texSubImage2D(n.TEXTURE_2D, ae, 0, 0, Ce.width, Ce.height, xe, De, Ce.data) : t.texImage2D(n.TEXTURE_2D, ae, Ee, Ce.width, Ce.height, 0, xe, De, Ce.data);
          M.generateMipmaps = !1;
        } else
          et ? (F && t.texStorage2D(n.TEXTURE_2D, Oe, Ee, J.width, J.height), t.texSubImage2D(n.TEXTURE_2D, 0, 0, 0, J.width, J.height, xe, De, J.data)) : t.texImage2D(n.TEXTURE_2D, 0, Ee, J.width, J.height, 0, xe, De, J.data);
      else if (M.isCompressedTexture)
        if (M.isCompressedArrayTexture) {
          et && F && t.texStorage3D(n.TEXTURE_2D_ARRAY, Oe, Ee, Xe[0].width, Xe[0].height, J.depth);
          for (let ae = 0, Te = Xe.length; ae < Te; ae++)
            Ce = Xe[ae], M.format !== In ? xe !== null ? et ? t.compressedTexSubImage3D(n.TEXTURE_2D_ARRAY, ae, 0, 0, 0, Ce.width, Ce.height, J.depth, xe, Ce.data, 0, 0) : t.compressedTexImage3D(n.TEXTURE_2D_ARRAY, ae, Ee, Ce.width, Ce.height, J.depth, 0, Ce.data, 0, 0) : console.warn("THREE.WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()") : et ? t.texSubImage3D(n.TEXTURE_2D_ARRAY, ae, 0, 0, 0, Ce.width, Ce.height, J.depth, xe, De, Ce.data) : t.texImage3D(n.TEXTURE_2D_ARRAY, ae, Ee, Ce.width, Ce.height, J.depth, 0, xe, De, Ce.data);
        } else {
          et && F && t.texStorage2D(n.TEXTURE_2D, Oe, Ee, Xe[0].width, Xe[0].height);
          for (let ae = 0, Te = Xe.length; ae < Te; ae++)
            Ce = Xe[ae], M.format !== In ? xe !== null ? et ? t.compressedTexSubImage2D(n.TEXTURE_2D, ae, 0, 0, Ce.width, Ce.height, xe, Ce.data) : t.compressedTexImage2D(n.TEXTURE_2D, ae, Ee, Ce.width, Ce.height, 0, Ce.data) : console.warn("THREE.WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()") : et ? t.texSubImage2D(n.TEXTURE_2D, ae, 0, 0, Ce.width, Ce.height, xe, De, Ce.data) : t.texImage2D(n.TEXTURE_2D, ae, Ee, Ce.width, Ce.height, 0, xe, De, Ce.data);
        }
      else if (M.isDataArrayTexture)
        et ? (F && t.texStorage3D(n.TEXTURE_2D_ARRAY, Oe, Ee, J.width, J.height, J.depth), t.texSubImage3D(n.TEXTURE_2D_ARRAY, 0, 0, 0, 0, J.width, J.height, J.depth, xe, De, J.data)) : t.texImage3D(n.TEXTURE_2D_ARRAY, 0, Ee, J.width, J.height, J.depth, 0, xe, De, J.data);
      else if (M.isData3DTexture)
        et ? (F && t.texStorage3D(n.TEXTURE_3D, Oe, Ee, J.width, J.height, J.depth), t.texSubImage3D(n.TEXTURE_3D, 0, 0, 0, 0, J.width, J.height, J.depth, xe, De, J.data)) : t.texImage3D(n.TEXTURE_3D, 0, Ee, J.width, J.height, J.depth, 0, xe, De, J.data);
      else if (M.isFramebufferTexture) {
        if (F)
          if (et)
            t.texStorage2D(n.TEXTURE_2D, Oe, Ee, J.width, J.height);
          else {
            let ae = J.width, Te = J.height;
            for (let Le = 0; Le < Oe; Le++)
              t.texImage2D(n.TEXTURE_2D, Le, Ee, ae, Te, 0, xe, De, null), ae >>= 1, Te >>= 1;
          }
      } else if (Xe.length > 0 && I) {
        et && F && t.texStorage2D(n.TEXTURE_2D, Oe, Ee, Xe[0].width, Xe[0].height);
        for (let ae = 0, Te = Xe.length; ae < Te; ae++)
          Ce = Xe[ae], et ? t.texSubImage2D(n.TEXTURE_2D, ae, 0, 0, xe, De, Ce) : t.texImage2D(n.TEXTURE_2D, ae, Ee, xe, De, Ce);
        M.generateMipmaps = !1;
      } else
        et ? (F && t.texStorage2D(n.TEXTURE_2D, Oe, Ee, J.width, J.height), t.texSubImage2D(n.TEXTURE_2D, 0, 0, 0, xe, De, J)) : t.texImage2D(n.TEXTURE_2D, 0, Ee, xe, De, J);
      P(M, I) && A(_e), Ie.__version = ve.version, M.onUpdate && M.onUpdate(M);
    }
    E.__version = M.version;
  }
  function we(E, M, k) {
    if (M.image.length !== 6) return;
    const _e = oe(E, M), ue = M.source;
    t.bindTexture(n.TEXTURE_CUBE_MAP, E.__webglTexture, n.TEXTURE0 + k);
    const ve = i.get(ue);
    if (ue.version !== ve.__version || _e === !0) {
      t.activeTexture(n.TEXTURE0 + k), n.pixelStorei(n.UNPACK_FLIP_Y_WEBGL, M.flipY), n.pixelStorei(n.UNPACK_PREMULTIPLY_ALPHA_WEBGL, M.premultiplyAlpha), n.pixelStorei(n.UNPACK_ALIGNMENT, M.unpackAlignment), n.pixelStorei(n.UNPACK_COLORSPACE_CONVERSION_WEBGL, n.NONE);
      const Ie = M.isCompressedTexture || M.image[0].isCompressedTexture, Se = M.image[0] && M.image[0].isDataTexture, J = [];
      for (let ae = 0; ae < 6; ae++)
        !Ie && !Se ? J[ae] = g(M.image[ae], !1, !0, c) : J[ae] = Se ? M.image[ae].image : M.image[ae], J[ae] = Fe(M, J[ae]);
      const I = J[0], xe = T(I) || a, De = r.convert(M.format, M.colorSpace), Ee = r.convert(M.type), Ce = G(M.internalFormat, De, Ee, M.colorSpace), Xe = a && M.isVideoTexture !== !0, et = ve.__version === void 0 || _e === !0;
      let F = S(M, I, xe);
      B(n.TEXTURE_CUBE_MAP, M, xe);
      let Oe;
      if (Ie) {
        Xe && et && t.texStorage2D(n.TEXTURE_CUBE_MAP, F, Ce, I.width, I.height);
        for (let ae = 0; ae < 6; ae++) {
          Oe = J[ae].mipmaps;
          for (let Te = 0; Te < Oe.length; Te++) {
            const Le = Oe[Te];
            M.format !== In ? De !== null ? Xe ? t.compressedTexSubImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X + ae, Te, 0, 0, Le.width, Le.height, De, Le.data) : t.compressedTexImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X + ae, Te, Ce, Le.width, Le.height, 0, Le.data) : console.warn("THREE.WebGLRenderer: Attempt to load unsupported compressed texture format in .setTextureCube()") : Xe ? t.texSubImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X + ae, Te, 0, 0, Le.width, Le.height, De, Ee, Le.data) : t.texImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X + ae, Te, Ce, Le.width, Le.height, 0, De, Ee, Le.data);
          }
        }
      } else {
        Oe = M.mipmaps, Xe && et && (Oe.length > 0 && F++, t.texStorage2D(n.TEXTURE_CUBE_MAP, F, Ce, J[0].width, J[0].height));
        for (let ae = 0; ae < 6; ae++)
          if (Se) {
            Xe ? t.texSubImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X + ae, 0, 0, 0, J[ae].width, J[ae].height, De, Ee, J[ae].data) : t.texImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X + ae, 0, Ce, J[ae].width, J[ae].height, 0, De, Ee, J[ae].data);
            for (let Te = 0; Te < Oe.length; Te++) {
              const it = Oe[Te].image[ae].image;
              Xe ? t.texSubImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X + ae, Te + 1, 0, 0, it.width, it.height, De, Ee, it.data) : t.texImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X + ae, Te + 1, Ce, it.width, it.height, 0, De, Ee, it.data);
            }
          } else {
            Xe ? t.texSubImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X + ae, 0, 0, 0, De, Ee, J[ae]) : t.texImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X + ae, 0, Ce, De, Ee, J[ae]);
            for (let Te = 0; Te < Oe.length; Te++) {
              const Le = Oe[Te];
              Xe ? t.texSubImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X + ae, Te + 1, 0, 0, De, Ee, Le.image[ae]) : t.texImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X + ae, Te + 1, Ce, De, Ee, Le.image[ae]);
            }
          }
      }
      P(M, xe) && A(n.TEXTURE_CUBE_MAP), ve.__version = ue.version, M.onUpdate && M.onUpdate(M);
    }
    E.__version = M.version;
  }
  function Pe(E, M, k, _e, ue, ve) {
    const Ie = r.convert(k.format, k.colorSpace), Se = r.convert(k.type), J = G(k.internalFormat, Ie, Se, k.colorSpace);
    if (!i.get(M).__hasExternalTextures) {
      const xe = Math.max(1, M.width >> ve), De = Math.max(1, M.height >> ve);
      ue === n.TEXTURE_3D || ue === n.TEXTURE_2D_ARRAY ? t.texImage3D(ue, ve, J, xe, De, M.depth, 0, Ie, Se, null) : t.texImage2D(ue, ve, J, xe, De, 0, Ie, Se, null);
    }
    t.bindFramebuffer(n.FRAMEBUFFER, E), re(M) ? h.framebufferTexture2DMultisampleEXT(n.FRAMEBUFFER, _e, ue, i.get(k).__webglTexture, 0, me(M)) : (ue === n.TEXTURE_2D || ue >= n.TEXTURE_CUBE_MAP_POSITIVE_X && ue <= n.TEXTURE_CUBE_MAP_NEGATIVE_Z) && n.framebufferTexture2D(n.FRAMEBUFFER, _e, ue, i.get(k).__webglTexture, ve), t.bindFramebuffer(n.FRAMEBUFFER, null);
  }
  function x(E, M, k) {
    if (n.bindRenderbuffer(n.RENDERBUFFER, E), M.depthBuffer && !M.stencilBuffer) {
      let _e = n.DEPTH_COMPONENT16;
      if (k || re(M)) {
        const ue = M.depthTexture;
        ue && ue.isDepthTexture && (ue.type === pi ? _e = n.DEPTH_COMPONENT32F : ue.type === Bi && (_e = n.DEPTH_COMPONENT24));
        const ve = me(M);
        re(M) ? h.renderbufferStorageMultisampleEXT(n.RENDERBUFFER, ve, _e, M.width, M.height) : n.renderbufferStorageMultisample(n.RENDERBUFFER, ve, _e, M.width, M.height);
      } else
        n.renderbufferStorage(n.RENDERBUFFER, _e, M.width, M.height);
      n.framebufferRenderbuffer(n.FRAMEBUFFER, n.DEPTH_ATTACHMENT, n.RENDERBUFFER, E);
    } else if (M.depthBuffer && M.stencilBuffer) {
      const _e = me(M);
      k && re(M) === !1 ? n.renderbufferStorageMultisample(n.RENDERBUFFER, _e, n.DEPTH24_STENCIL8, M.width, M.height) : re(M) ? h.renderbufferStorageMultisampleEXT(n.RENDERBUFFER, _e, n.DEPTH24_STENCIL8, M.width, M.height) : n.renderbufferStorage(n.RENDERBUFFER, n.DEPTH_STENCIL, M.width, M.height), n.framebufferRenderbuffer(n.FRAMEBUFFER, n.DEPTH_STENCIL_ATTACHMENT, n.RENDERBUFFER, E);
    } else {
      const _e = M.isWebGLMultipleRenderTargets === !0 ? M.texture : [M.texture];
      for (let ue = 0; ue < _e.length; ue++) {
        const ve = _e[ue], Ie = r.convert(ve.format, ve.colorSpace), Se = r.convert(ve.type), J = G(ve.internalFormat, Ie, Se, ve.colorSpace), I = me(M);
        k && re(M) === !1 ? n.renderbufferStorageMultisample(n.RENDERBUFFER, I, J, M.width, M.height) : re(M) ? h.renderbufferStorageMultisampleEXT(n.RENDERBUFFER, I, J, M.width, M.height) : n.renderbufferStorage(n.RENDERBUFFER, J, M.width, M.height);
      }
    }
    n.bindRenderbuffer(n.RENDERBUFFER, null);
  }
  function D(E, M) {
    if (M && M.isWebGLCubeRenderTarget) throw new Error("Depth Texture with cube render targets is not supported");
    if (t.bindFramebuffer(n.FRAMEBUFFER, E), !(M.depthTexture && M.depthTexture.isDepthTexture))
      throw new Error("renderTarget.depthTexture must be an instance of THREE.DepthTexture");
    (!i.get(M.depthTexture).__webglTexture || M.depthTexture.image.width !== M.width || M.depthTexture.image.height !== M.height) && (M.depthTexture.image.width = M.width, M.depthTexture.image.height = M.height, M.depthTexture.needsUpdate = !0), be(M.depthTexture, 0);
    const _e = i.get(M.depthTexture).__webglTexture, ue = me(M);
    if (M.depthTexture.format === ms)
      re(M) ? h.framebufferTexture2DMultisampleEXT(n.FRAMEBUFFER, n.DEPTH_ATTACHMENT, n.TEXTURE_2D, _e, 0, ue) : n.framebufferTexture2D(n.FRAMEBUFFER, n.DEPTH_ATTACHMENT, n.TEXTURE_2D, _e, 0);
    else if (M.depthTexture.format === ar)
      re(M) ? h.framebufferTexture2DMultisampleEXT(n.FRAMEBUFFER, n.DEPTH_STENCIL_ATTACHMENT, n.TEXTURE_2D, _e, 0, ue) : n.framebufferTexture2D(n.FRAMEBUFFER, n.DEPTH_STENCIL_ATTACHMENT, n.TEXTURE_2D, _e, 0);
    else
      throw new Error("Unknown depthTexture format");
  }
  function U(E) {
    const M = i.get(E), k = E.isWebGLCubeRenderTarget === !0;
    if (E.depthTexture && !M.__autoAllocateDepthBuffer) {
      if (k) throw new Error("target.depthTexture not supported in Cube render targets");
      D(M.__webglFramebuffer, E);
    } else if (k) {
      M.__webglDepthbuffer = [];
      for (let _e = 0; _e < 6; _e++)
        t.bindFramebuffer(n.FRAMEBUFFER, M.__webglFramebuffer[_e]), M.__webglDepthbuffer[_e] = n.createRenderbuffer(), x(M.__webglDepthbuffer[_e], E, !1);
    } else
      t.bindFramebuffer(n.FRAMEBUFFER, M.__webglFramebuffer), M.__webglDepthbuffer = n.createRenderbuffer(), x(M.__webglDepthbuffer, E, !1);
    t.bindFramebuffer(n.FRAMEBUFFER, null);
  }
  function z(E, M, k) {
    const _e = i.get(E);
    M !== void 0 && Pe(_e.__webglFramebuffer, E, E.texture, n.COLOR_ATTACHMENT0, n.TEXTURE_2D, 0), k !== void 0 && U(E);
  }
  function $(E) {
    const M = E.texture, k = i.get(E), _e = i.get(M);
    E.addEventListener("dispose", Y), E.isWebGLMultipleRenderTargets !== !0 && (_e.__webglTexture === void 0 && (_e.__webglTexture = n.createTexture()), _e.__version = M.version, o.memory.textures++);
    const ue = E.isWebGLCubeRenderTarget === !0, ve = E.isWebGLMultipleRenderTargets === !0, Ie = T(E) || a;
    if (ue) {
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
      if (ve)
        if (s.drawBuffers) {
          const Se = E.texture;
          for (let J = 0, I = Se.length; J < I; J++) {
            const xe = i.get(Se[J]);
            xe.__webglTexture === void 0 && (xe.__webglTexture = n.createTexture(), o.memory.textures++);
          }
        } else
          console.warn("THREE.WebGLRenderer: WebGLMultipleRenderTargets can only be used with WebGL2 or WEBGL_draw_buffers extension.");
      if (a && E.samples > 0 && re(E) === !1) {
        const Se = ve ? M : [M];
        k.__webglMultisampledFramebuffer = n.createFramebuffer(), k.__webglColorRenderbuffer = [], t.bindFramebuffer(n.FRAMEBUFFER, k.__webglMultisampledFramebuffer);
        for (let J = 0; J < Se.length; J++) {
          const I = Se[J];
          k.__webglColorRenderbuffer[J] = n.createRenderbuffer(), n.bindRenderbuffer(n.RENDERBUFFER, k.__webglColorRenderbuffer[J]);
          const xe = r.convert(I.format, I.colorSpace), De = r.convert(I.type), Ee = G(I.internalFormat, xe, De, I.colorSpace, E.isXRRenderTarget === !0), Ce = me(E);
          n.renderbufferStorageMultisample(n.RENDERBUFFER, Ce, Ee, E.width, E.height), n.framebufferRenderbuffer(n.FRAMEBUFFER, n.COLOR_ATTACHMENT0 + J, n.RENDERBUFFER, k.__webglColorRenderbuffer[J]);
        }
        n.bindRenderbuffer(n.RENDERBUFFER, null), E.depthBuffer && (k.__webglDepthRenderbuffer = n.createRenderbuffer(), x(k.__webglDepthRenderbuffer, E, !0)), t.bindFramebuffer(n.FRAMEBUFFER, null);
      }
    }
    if (ue) {
      t.bindTexture(n.TEXTURE_CUBE_MAP, _e.__webglTexture), B(n.TEXTURE_CUBE_MAP, M, Ie);
      for (let Se = 0; Se < 6; Se++)
        if (a && M.mipmaps && M.mipmaps.length > 0)
          for (let J = 0; J < M.mipmaps.length; J++)
            Pe(k.__webglFramebuffer[Se][J], E, M, n.COLOR_ATTACHMENT0, n.TEXTURE_CUBE_MAP_POSITIVE_X + Se, J);
        else
          Pe(k.__webglFramebuffer[Se], E, M, n.COLOR_ATTACHMENT0, n.TEXTURE_CUBE_MAP_POSITIVE_X + Se, 0);
      P(M, Ie) && A(n.TEXTURE_CUBE_MAP), t.unbindTexture();
    } else if (ve) {
      const Se = E.texture;
      for (let J = 0, I = Se.length; J < I; J++) {
        const xe = Se[J], De = i.get(xe);
        t.bindTexture(n.TEXTURE_2D, De.__webglTexture), B(n.TEXTURE_2D, xe, Ie), Pe(k.__webglFramebuffer, E, xe, n.COLOR_ATTACHMENT0 + J, n.TEXTURE_2D, 0), P(xe, Ie) && A(n.TEXTURE_2D);
      }
      t.unbindTexture();
    } else {
      let Se = n.TEXTURE_2D;
      if ((E.isWebGL3DRenderTarget || E.isWebGLArrayRenderTarget) && (a ? Se = E.isWebGL3DRenderTarget ? n.TEXTURE_3D : n.TEXTURE_2D_ARRAY : console.error("THREE.WebGLTextures: THREE.Data3DTexture and THREE.DataArrayTexture only supported with WebGL2.")), t.bindTexture(Se, _e.__webglTexture), B(Se, M, Ie), a && M.mipmaps && M.mipmaps.length > 0)
        for (let J = 0; J < M.mipmaps.length; J++)
          Pe(k.__webglFramebuffer[J], E, M, n.COLOR_ATTACHMENT0, Se, J);
      else
        Pe(k.__webglFramebuffer, E, M, n.COLOR_ATTACHMENT0, Se, 0);
      P(M, Ie) && A(Se), t.unbindTexture();
    }
    E.depthBuffer && U(E);
  }
  function ne(E) {
    const M = T(E) || a, k = E.isWebGLMultipleRenderTargets === !0 ? E.texture : [E.texture];
    for (let _e = 0, ue = k.length; _e < ue; _e++) {
      const ve = k[_e];
      if (P(ve, M)) {
        const Ie = E.isWebGLCubeRenderTarget ? n.TEXTURE_CUBE_MAP : n.TEXTURE_2D, Se = i.get(ve).__webglTexture;
        t.bindTexture(Ie, Se), A(Ie), t.unbindTexture();
      }
    }
  }
  function Me(E) {
    if (a && E.samples > 0 && re(E) === !1) {
      const M = E.isWebGLMultipleRenderTargets ? E.texture : [E.texture], k = E.width, _e = E.height;
      let ue = n.COLOR_BUFFER_BIT;
      const ve = [], Ie = E.stencilBuffer ? n.DEPTH_STENCIL_ATTACHMENT : n.DEPTH_ATTACHMENT, Se = i.get(E), J = E.isWebGLMultipleRenderTargets === !0;
      if (J)
        for (let I = 0; I < M.length; I++)
          t.bindFramebuffer(n.FRAMEBUFFER, Se.__webglMultisampledFramebuffer), n.framebufferRenderbuffer(n.FRAMEBUFFER, n.COLOR_ATTACHMENT0 + I, n.RENDERBUFFER, null), t.bindFramebuffer(n.FRAMEBUFFER, Se.__webglFramebuffer), n.framebufferTexture2D(n.DRAW_FRAMEBUFFER, n.COLOR_ATTACHMENT0 + I, n.TEXTURE_2D, null, 0);
      t.bindFramebuffer(n.READ_FRAMEBUFFER, Se.__webglMultisampledFramebuffer), t.bindFramebuffer(n.DRAW_FRAMEBUFFER, Se.__webglFramebuffer);
      for (let I = 0; I < M.length; I++) {
        ve.push(n.COLOR_ATTACHMENT0 + I), E.depthBuffer && ve.push(Ie);
        const xe = Se.__ignoreDepthValues !== void 0 ? Se.__ignoreDepthValues : !1;
        if (xe === !1 && (E.depthBuffer && (ue |= n.DEPTH_BUFFER_BIT), E.stencilBuffer && (ue |= n.STENCIL_BUFFER_BIT)), J && n.framebufferRenderbuffer(n.READ_FRAMEBUFFER, n.COLOR_ATTACHMENT0, n.RENDERBUFFER, Se.__webglColorRenderbuffer[I]), xe === !0 && (n.invalidateFramebuffer(n.READ_FRAMEBUFFER, [Ie]), n.invalidateFramebuffer(n.DRAW_FRAMEBUFFER, [Ie])), J) {
          const De = i.get(M[I]).__webglTexture;
          n.framebufferTexture2D(n.DRAW_FRAMEBUFFER, n.COLOR_ATTACHMENT0, n.TEXTURE_2D, De, 0);
        }
        n.blitFramebuffer(0, 0, k, _e, 0, 0, k, _e, ue, n.NEAREST), m && n.invalidateFramebuffer(n.READ_FRAMEBUFFER, ve);
      }
      if (t.bindFramebuffer(n.READ_FRAMEBUFFER, null), t.bindFramebuffer(n.DRAW_FRAMEBUFFER, null), J)
        for (let I = 0; I < M.length; I++) {
          t.bindFramebuffer(n.FRAMEBUFFER, Se.__webglMultisampledFramebuffer), n.framebufferRenderbuffer(n.FRAMEBUFFER, n.COLOR_ATTACHMENT0 + I, n.RENDERBUFFER, Se.__webglColorRenderbuffer[I]);
          const xe = i.get(M[I]).__webglTexture;
          t.bindFramebuffer(n.FRAMEBUFFER, Se.__webglFramebuffer), n.framebufferTexture2D(n.DRAW_FRAMEBUFFER, n.COLOR_ATTACHMENT0 + I, n.TEXTURE_2D, xe, 0);
        }
      t.bindFramebuffer(n.DRAW_FRAMEBUFFER, Se.__webglMultisampledFramebuffer);
    }
  }
  function me(E) {
    return Math.min(f, E.samples);
  }
  function re(E) {
    const M = i.get(E);
    return a && E.samples > 0 && e.has("WEBGL_multisampled_render_to_texture") === !0 && M.__useRenderToTexture !== !1;
  }
  function he(E) {
    const M = o.render.frame;
    v.get(E) !== M && (v.set(E, M), E.update());
  }
  function Fe(E, M) {
    const k = E.colorSpace, _e = E.format, ue = E.type;
    return E.isCompressedTexture === !0 || E.isVideoTexture === !0 || E.format === Jl || k !== Kn && k !== _s && (k === Mt || k === vo ? a === !1 ? e.has("EXT_sRGB") === !0 && _e === In ? (E.format = Jl, E.minFilter = bn, E.generateMipmaps = !1) : M = qd.sRGBToLinear(M) : (_e !== In || ue !== Wi) && console.warn("THREE.WebGLTextures: sRGB encoded textures have to use RGBAFormat and UnsignedByteType.") : console.error("THREE.WebGLTextures: Unsupported texture color space:", k)), M;
  }
  this.allocateTextureUnit = K, this.resetTextureUnits = W, this.setTexture2D = be, this.setTexture2DArray = q, this.setTexture3D = O, this.setTextureCube = te, this.rebindTextures = z, this.setupRenderTarget = $, this.updateRenderTargetMipmap = ne, this.updateMultisampleRenderTarget = Me, this.setupDepthRenderbuffer = U, this.setupFrameBufferTexture = Pe, this.useMultisampledRTT = re;
}
const yw = 0, Ut = 1;
function Mw(n, e, t) {
  const i = t.isWebGL2;
  function s(r, o = _s) {
    let a;
    const l = o === Mt || o === vo ? Ut : yw;
    if (r === Wi) return n.UNSIGNED_BYTE;
    if (r === zd) return n.UNSIGNED_SHORT_4_4_4_4;
    if (r === Hd) return n.UNSIGNED_SHORT_5_5_5_1;
    if (r === Jb) return n.BYTE;
    if (r === Qb) return n.SHORT;
    if (r === Ac) return n.UNSIGNED_SHORT;
    if (r === Bd) return n.INT;
    if (r === Bi) return n.UNSIGNED_INT;
    if (r === pi) return n.FLOAT;
    if (r === rr)
      return i ? n.HALF_FLOAT : (a = e.get("OES_texture_half_float"), a !== null ? a.HALF_FLOAT_OES : null);
    if (r === eS) return n.ALPHA;
    if (r === In) return n.RGBA;
    if (r === tS) return n.LUMINANCE;
    if (r === nS) return n.LUMINANCE_ALPHA;
    if (r === ms) return n.DEPTH_COMPONENT;
    if (r === ar) return n.DEPTH_STENCIL;
    if (r === Jl)
      return a = e.get("EXT_sRGB"), a !== null ? a.SRGB_ALPHA_EXT : null;
    if (r === iS) return n.RED;
    if (r === Gd) return n.RED_INTEGER;
    if (r === sS) return n.RG;
    if (r === Vd) return n.RG_INTEGER;
    if (r === Wd) return n.RGBA_INTEGER;
    if (r === Ko || r === Zo || r === Jo || r === Qo)
      if (l === Ut)
        if (a = e.get("WEBGL_compressed_texture_s3tc_srgb"), a !== null) {
          if (r === Ko) return a.COMPRESSED_SRGB_S3TC_DXT1_EXT;
          if (r === Zo) return a.COMPRESSED_SRGB_ALPHA_S3TC_DXT1_EXT;
          if (r === Jo) return a.COMPRESSED_SRGB_ALPHA_S3TC_DXT3_EXT;
          if (r === Qo) return a.COMPRESSED_SRGB_ALPHA_S3TC_DXT5_EXT;
        } else
          return null;
      else if (a = e.get("WEBGL_compressed_texture_s3tc"), a !== null) {
        if (r === Ko) return a.COMPRESSED_RGB_S3TC_DXT1_EXT;
        if (r === Zo) return a.COMPRESSED_RGBA_S3TC_DXT1_EXT;
        if (r === Jo) return a.COMPRESSED_RGBA_S3TC_DXT3_EXT;
        if (r === Qo) return a.COMPRESSED_RGBA_S3TC_DXT5_EXT;
      } else
        return null;
    if (r === Fu || r === ku || r === Bu || r === zu)
      if (a = e.get("WEBGL_compressed_texture_pvrtc"), a !== null) {
        if (r === Fu) return a.COMPRESSED_RGB_PVRTC_4BPPV1_IMG;
        if (r === ku) return a.COMPRESSED_RGB_PVRTC_2BPPV1_IMG;
        if (r === Bu) return a.COMPRESSED_RGBA_PVRTC_4BPPV1_IMG;
        if (r === zu) return a.COMPRESSED_RGBA_PVRTC_2BPPV1_IMG;
      } else
        return null;
    if (r === rS)
      return a = e.get("WEBGL_compressed_texture_etc1"), a !== null ? a.COMPRESSED_RGB_ETC1_WEBGL : null;
    if (r === Hu || r === Gu)
      if (a = e.get("WEBGL_compressed_texture_etc"), a !== null) {
        if (r === Hu) return l === Ut ? a.COMPRESSED_SRGB8_ETC2 : a.COMPRESSED_RGB8_ETC2;
        if (r === Gu) return l === Ut ? a.COMPRESSED_SRGB8_ALPHA8_ETC2_EAC : a.COMPRESSED_RGBA8_ETC2_EAC;
      } else
        return null;
    if (r === Vu || r === Wu || r === ju || r === Xu || r === $u || r === qu || r === Yu || r === Ku || r === Zu || r === Ju || r === Qu || r === ef || r === tf || r === nf)
      if (a = e.get("WEBGL_compressed_texture_astc"), a !== null) {
        if (r === Vu) return l === Ut ? a.COMPRESSED_SRGB8_ALPHA8_ASTC_4x4_KHR : a.COMPRESSED_RGBA_ASTC_4x4_KHR;
        if (r === Wu) return l === Ut ? a.COMPRESSED_SRGB8_ALPHA8_ASTC_5x4_KHR : a.COMPRESSED_RGBA_ASTC_5x4_KHR;
        if (r === ju) return l === Ut ? a.COMPRESSED_SRGB8_ALPHA8_ASTC_5x5_KHR : a.COMPRESSED_RGBA_ASTC_5x5_KHR;
        if (r === Xu) return l === Ut ? a.COMPRESSED_SRGB8_ALPHA8_ASTC_6x5_KHR : a.COMPRESSED_RGBA_ASTC_6x5_KHR;
        if (r === $u) return l === Ut ? a.COMPRESSED_SRGB8_ALPHA8_ASTC_6x6_KHR : a.COMPRESSED_RGBA_ASTC_6x6_KHR;
        if (r === qu) return l === Ut ? a.COMPRESSED_SRGB8_ALPHA8_ASTC_8x5_KHR : a.COMPRESSED_RGBA_ASTC_8x5_KHR;
        if (r === Yu) return l === Ut ? a.COMPRESSED_SRGB8_ALPHA8_ASTC_8x6_KHR : a.COMPRESSED_RGBA_ASTC_8x6_KHR;
        if (r === Ku) return l === Ut ? a.COMPRESSED_SRGB8_ALPHA8_ASTC_8x8_KHR : a.COMPRESSED_RGBA_ASTC_8x8_KHR;
        if (r === Zu) return l === Ut ? a.COMPRESSED_SRGB8_ALPHA8_ASTC_10x5_KHR : a.COMPRESSED_RGBA_ASTC_10x5_KHR;
        if (r === Ju) return l === Ut ? a.COMPRESSED_SRGB8_ALPHA8_ASTC_10x6_KHR : a.COMPRESSED_RGBA_ASTC_10x6_KHR;
        if (r === Qu) return l === Ut ? a.COMPRESSED_SRGB8_ALPHA8_ASTC_10x8_KHR : a.COMPRESSED_RGBA_ASTC_10x8_KHR;
        if (r === ef) return l === Ut ? a.COMPRESSED_SRGB8_ALPHA8_ASTC_10x10_KHR : a.COMPRESSED_RGBA_ASTC_10x10_KHR;
        if (r === tf) return l === Ut ? a.COMPRESSED_SRGB8_ALPHA8_ASTC_12x10_KHR : a.COMPRESSED_RGBA_ASTC_12x10_KHR;
        if (r === nf) return l === Ut ? a.COMPRESSED_SRGB8_ALPHA8_ASTC_12x12_KHR : a.COMPRESSED_RGBA_ASTC_12x12_KHR;
      } else
        return null;
    if (r === el || r === sf || r === rf)
      if (a = e.get("EXT_texture_compression_bptc"), a !== null) {
        if (r === el) return l === Ut ? a.COMPRESSED_SRGB_ALPHA_BPTC_UNORM_EXT : a.COMPRESSED_RGBA_BPTC_UNORM_EXT;
        if (r === sf) return a.COMPRESSED_RGB_BPTC_SIGNED_FLOAT_EXT;
        if (r === rf) return a.COMPRESSED_RGB_BPTC_UNSIGNED_FLOAT_EXT;
      } else
        return null;
    if (r === aS || r === af || r === of || r === lf)
      if (a = e.get("EXT_texture_compression_rgtc"), a !== null) {
        if (r === el) return a.COMPRESSED_RED_RGTC1_EXT;
        if (r === af) return a.COMPRESSED_SIGNED_RED_RGTC1_EXT;
        if (r === of) return a.COMPRESSED_RED_GREEN_RGTC2_EXT;
        if (r === lf) return a.COMPRESSED_SIGNED_RED_GREEN_RGTC2_EXT;
      } else
        return null;
    return r === ps ? i ? n.UNSIGNED_INT_24_8 : (a = e.get("WEBGL_depth_texture"), a !== null ? a.UNSIGNED_INT_24_8_WEBGL : null) : n[r] !== void 0 ? n[r] : null;
  }
  return { convert: s };
}
class bw extends hn {
  constructor(e = []) {
    super(), this.isArrayCamera = !0, this.cameras = e;
  }
}
class Ht extends Kt {
  constructor() {
    super(), this.isGroup = !0, this.type = "Group";
  }
}
const Sw = { type: "move" };
class Sl {
  constructor() {
    this._targetRay = null, this._grip = null, this._hand = null;
  }
  getHandSpace() {
    return this._hand === null && (this._hand = new Ht(), this._hand.matrixAutoUpdate = !1, this._hand.visible = !1, this._hand.joints = {}, this._hand.inputState = { pinching: !1 }), this._hand;
  }
  getTargetRaySpace() {
    return this._targetRay === null && (this._targetRay = new Ht(), this._targetRay.matrixAutoUpdate = !1, this._targetRay.visible = !1, this._targetRay.hasLinearVelocity = !1, this._targetRay.linearVelocity = new H(), this._targetRay.hasAngularVelocity = !1, this._targetRay.angularVelocity = new H()), this._targetRay;
  }
  getGripSpace() {
    return this._grip === null && (this._grip = new Ht(), this._grip.matrixAutoUpdate = !1, this._grip.visible = !1, this._grip.hasLinearVelocity = !1, this._grip.linearVelocity = new H(), this._grip.hasAngularVelocity = !1, this._grip.angularVelocity = new H()), this._grip;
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
        const u = c.joints["index-finger-tip"], f = c.joints["thumb-tip"], h = u.position.distanceTo(f.position), m = 0.02, v = 5e-3;
        c.inputState.pinching && h > m + v ? (c.inputState.pinching = !1, this.dispatchEvent({
          type: "pinchend",
          handedness: e.handedness,
          target: this
        })) : !c.inputState.pinching && h <= m - v && (c.inputState.pinching = !0, this.dispatchEvent({
          type: "pinchstart",
          handedness: e.handedness,
          target: this
        }));
      } else
        l !== null && e.gripSpace && (r = t.getPose(e.gripSpace, i), r !== null && (l.matrix.fromArray(r.transform.matrix), l.matrix.decompose(l.position, l.rotation, l.scale), l.matrixWorldNeedsUpdate = !0, r.linearVelocity ? (l.hasLinearVelocity = !0, l.linearVelocity.copy(r.linearVelocity)) : l.hasLinearVelocity = !1, r.angularVelocity ? (l.hasAngularVelocity = !0, l.angularVelocity.copy(r.angularVelocity)) : l.hasAngularVelocity = !1));
      a !== null && (s = t.getPose(e.targetRaySpace, i), s === null && r !== null && (s = r), s !== null && (a.matrix.fromArray(s.transform.matrix), a.matrix.decompose(a.position, a.rotation, a.scale), a.matrixWorldNeedsUpdate = !0, s.linearVelocity ? (a.hasLinearVelocity = !0, a.linearVelocity.copy(s.linearVelocity)) : a.hasLinearVelocity = !1, s.angularVelocity ? (a.hasAngularVelocity = !0, a.angularVelocity.copy(s.angularVelocity)) : a.hasAngularVelocity = !1, this.dispatchEvent(Sw)));
    }
    return a !== null && (a.visible = s !== null), l !== null && (l.visible = r !== null), c !== null && (c.visible = o !== null), this;
  }
  // private method
  _getHandJoint(e, t) {
    if (e.joints[t.jointName] === void 0) {
      const i = new Ht();
      i.matrixAutoUpdate = !1, i.visible = !1, e.joints[t.jointName] = i, e.add(i);
    }
    return e.joints[t.jointName];
  }
}
class dp extends Yt {
  constructor(e, t, i, s, r, o, a, l, c, u) {
    if (u = u !== void 0 ? u : ms, u !== ms && u !== ar)
      throw new Error("DepthTexture format must be either THREE.DepthFormat or THREE.DepthStencilFormat");
    i === void 0 && u === ms && (i = Bi), i === void 0 && u === ar && (i = ps), super(null, s, r, o, a, l, u, i, c), this.isDepthTexture = !0, this.image = { width: e, height: t }, this.magFilter = a !== void 0 ? a : St, this.minFilter = l !== void 0 ? l : St, this.flipY = !1, this.generateMipmaps = !1, this.compareFunction = null;
  }
  copy(e) {
    return super.copy(e), this.compareFunction = e.compareFunction, this;
  }
  toJSON(e) {
    const t = super.toJSON(e);
    return this.compareFunction !== null && (t.compareFunction = this.compareFunction), t;
  }
}
class Ew extends vs {
  constructor(e, t) {
    super();
    const i = this;
    let s = null, r = 1, o = null, a = "local-floor", l = 1, c = null, u = null, f = null, h = null, m = null, v = null;
    const _ = t.getContextAttributes();
    let d = null, p = null;
    const y = [], g = [], T = new hn();
    T.layers.enable(1), T.viewport = new bt();
    const R = new hn();
    R.layers.enable(2), R.viewport = new bt();
    const P = [T, R], A = new bw();
    A.layers.enable(1), A.layers.enable(2);
    let G = null, S = null;
    this.cameraAutoUpdate = !0, this.enabled = !1, this.isPresenting = !1, this.getController = function(q) {
      let O = y[q];
      return O === void 0 && (O = new Sl(), y[q] = O), O.getTargetRaySpace();
    }, this.getControllerGrip = function(q) {
      let O = y[q];
      return O === void 0 && (O = new Sl(), y[q] = O), O.getGripSpace();
    }, this.getHand = function(q) {
      let O = y[q];
      return O === void 0 && (O = new Sl(), y[q] = O), O.getHandSpace();
    };
    function w(q) {
      const O = g.indexOf(q.inputSource);
      if (O === -1)
        return;
      const te = y[O];
      te !== void 0 && (te.update(q.inputSource, q.frame, c || o), te.dispatchEvent({ type: q.type, data: q.inputSource }));
    }
    function j() {
      s.removeEventListener("select", w), s.removeEventListener("selectstart", w), s.removeEventListener("selectend", w), s.removeEventListener("squeeze", w), s.removeEventListener("squeezestart", w), s.removeEventListener("squeezeend", w), s.removeEventListener("end", j), s.removeEventListener("inputsourceschange", Y);
      for (let q = 0; q < y.length; q++) {
        const O = g[q];
        O !== null && (g[q] = null, y[q].disconnect(O));
      }
      G = null, S = null, e.setRenderTarget(d), m = null, h = null, f = null, s = null, p = null, be.stop(), i.isPresenting = !1, i.dispatchEvent({ type: "sessionend" });
    }
    this.setFramebufferScaleFactor = function(q) {
      r = q, i.isPresenting === !0 && console.warn("THREE.WebXRManager: Cannot change framebuffer scale while presenting.");
    }, this.setReferenceSpaceType = function(q) {
      a = q, i.isPresenting === !0 && console.warn("THREE.WebXRManager: Cannot change reference space type while presenting.");
    }, this.getReferenceSpace = function() {
      return c || o;
    }, this.setReferenceSpace = function(q) {
      c = q;
    }, this.getBaseLayer = function() {
      return h !== null ? h : m;
    }, this.getBinding = function() {
      return f;
    }, this.getFrame = function() {
      return v;
    }, this.getSession = function() {
      return s;
    }, this.setSession = async function(q) {
      if (s = q, s !== null) {
        if (d = e.getRenderTarget(), s.addEventListener("select", w), s.addEventListener("selectstart", w), s.addEventListener("selectend", w), s.addEventListener("squeeze", w), s.addEventListener("squeezestart", w), s.addEventListener("squeezeend", w), s.addEventListener("end", j), s.addEventListener("inputsourceschange", Y), _.xrCompatible !== !0 && await t.makeXRCompatible(), s.renderState.layers === void 0 || e.capabilities.isWebGL2 === !1) {
          const O = {
            antialias: s.renderState.layers === void 0 ? _.antialias : !0,
            alpha: !0,
            depth: _.depth,
            stencil: _.stencil,
            framebufferScaleFactor: r
          };
          m = new XRWebGLLayer(s, t, O), s.updateRenderState({ baseLayer: m }), p = new Ei(
            m.framebufferWidth,
            m.framebufferHeight,
            {
              format: In,
              type: Wi,
              colorSpace: e.outputColorSpace,
              stencilBuffer: _.stencil
            }
          );
        } else {
          let O = null, te = null, ye = null;
          _.depth && (ye = _.stencil ? t.DEPTH24_STENCIL8 : t.DEPTH_COMPONENT24, O = _.stencil ? ar : ms, te = _.stencil ? ps : Bi);
          const Ae = {
            colorFormat: t.RGBA8,
            depthFormat: ye,
            scaleFactor: r
          };
          f = new XRWebGLBinding(s, t), h = f.createProjectionLayer(Ae), s.updateRenderState({ layers: [h] }), p = new Ei(
            h.textureWidth,
            h.textureHeight,
            {
              format: In,
              type: Wi,
              depthTexture: new dp(h.textureWidth, h.textureHeight, te, void 0, void 0, void 0, void 0, void 0, void 0, O),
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
    function Y(q) {
      for (let O = 0; O < q.removed.length; O++) {
        const te = q.removed[O], ye = g.indexOf(te);
        ye >= 0 && (g[ye] = null, y[ye].disconnect(te));
      }
      for (let O = 0; O < q.added.length; O++) {
        const te = q.added[O];
        let ye = g.indexOf(te);
        if (ye === -1) {
          for (let Ue = 0; Ue < y.length; Ue++)
            if (Ue >= g.length) {
              g.push(te), ye = Ue;
              break;
            } else if (g[Ue] === null) {
              g[Ue] = te, ye = Ue;
              break;
            }
          if (ye === -1) break;
        }
        const Ae = y[ye];
        Ae && Ae.connect(te);
      }
    }
    const N = new H(), V = new H();
    function X(q, O, te) {
      N.setFromMatrixPosition(O.matrixWorld), V.setFromMatrixPosition(te.matrixWorld);
      const ye = N.distanceTo(V), Ae = O.projectionMatrix.elements, Ue = te.projectionMatrix.elements, B = Ae[14] / (Ae[10] - 1), oe = Ae[14] / (Ae[10] + 1), ce = (Ae[9] + 1) / Ae[5], we = (Ae[9] - 1) / Ae[5], Pe = (Ae[8] - 1) / Ae[0], x = (Ue[8] + 1) / Ue[0], D = B * Pe, U = B * x, z = ye / (-Pe + x), $ = z * -Pe;
      O.matrixWorld.decompose(q.position, q.quaternion, q.scale), q.translateX($), q.translateZ(z), q.matrixWorld.compose(q.position, q.quaternion, q.scale), q.matrixWorldInverse.copy(q.matrixWorld).invert();
      const ne = B + z, Me = oe + z, me = D - $, re = U + (ye - $), he = ce * oe / Me * ne, Fe = we * oe / Me * ne;
      q.projectionMatrix.makePerspective(me, re, he, Fe, ne, Me), q.projectionMatrixInverse.copy(q.projectionMatrix).invert();
    }
    function le(q, O) {
      O === null ? q.matrixWorld.copy(q.matrix) : q.matrixWorld.multiplyMatrices(O.matrixWorld, q.matrix), q.matrixWorldInverse.copy(q.matrixWorld).invert();
    }
    this.updateCamera = function(q) {
      if (s === null) return;
      A.near = R.near = T.near = q.near, A.far = R.far = T.far = q.far, (G !== A.near || S !== A.far) && (s.updateRenderState({
        depthNear: A.near,
        depthFar: A.far
      }), G = A.near, S = A.far);
      const O = q.parent, te = A.cameras;
      le(A, O);
      for (let ye = 0; ye < te.length; ye++)
        le(te[ye], O);
      te.length === 2 ? X(A, T, R) : A.projectionMatrix.copy(T.projectionMatrix), W(q, A, O);
    };
    function W(q, O, te) {
      te === null ? q.matrix.copy(O.matrixWorld) : (q.matrix.copy(te.matrixWorld), q.matrix.invert(), q.matrix.multiply(O.matrixWorld)), q.matrix.decompose(q.position, q.quaternion, q.scale), q.updateMatrixWorld(!0), q.projectionMatrix.copy(O.projectionMatrix), q.projectionMatrixInverse.copy(O.projectionMatrixInverse), q.isPerspectiveCamera && (q.fov = Ql * 2 * Math.atan(1 / q.projectionMatrix.elements[5]), q.zoom = 1);
    }
    this.getCamera = function() {
      return A;
    }, this.getFoveation = function() {
      if (!(h === null && m === null))
        return l;
    }, this.setFoveation = function(q) {
      l = q, h !== null && (h.fixedFoveation = q), m !== null && m.fixedFoveation !== void 0 && (m.fixedFoveation = q);
    };
    let K = null;
    function ge(q, O) {
      if (u = O.getViewerPose(c || o), v = O, u !== null) {
        const te = u.views;
        m !== null && (e.setRenderTargetFramebuffer(p, m.framebuffer), e.setRenderTarget(p));
        let ye = !1;
        te.length !== A.cameras.length && (A.cameras.length = 0, ye = !0);
        for (let Ae = 0; Ae < te.length; Ae++) {
          const Ue = te[Ae];
          let B = null;
          if (m !== null)
            B = m.getViewport(Ue);
          else {
            const ce = f.getViewSubImage(h, Ue);
            B = ce.viewport, Ae === 0 && (e.setRenderTargetTextures(
              p,
              ce.colorTexture,
              h.ignoreDepthValues ? void 0 : ce.depthStencilTexture
            ), e.setRenderTarget(p));
          }
          let oe = P[Ae];
          oe === void 0 && (oe = new hn(), oe.layers.enable(Ae), oe.viewport = new bt(), P[Ae] = oe), oe.matrix.fromArray(Ue.transform.matrix), oe.matrix.decompose(oe.position, oe.quaternion, oe.scale), oe.projectionMatrix.fromArray(Ue.projectionMatrix), oe.projectionMatrixInverse.copy(oe.projectionMatrix).invert(), oe.viewport.set(B.x, B.y, B.width, B.height), Ae === 0 && (A.matrix.copy(oe.matrix), A.matrix.decompose(A.position, A.quaternion, A.scale)), ye === !0 && A.cameras.push(oe);
        }
      }
      for (let te = 0; te < y.length; te++) {
        const ye = g[te], Ae = y[te];
        ye !== null && Ae !== void 0 && Ae.update(ye, O, c || o);
      }
      K && K(q, O), O.detectedPlanes && i.dispatchEvent({ type: "planesdetected", data: O }), v = null;
    }
    const be = new op();
    be.setAnimationLoop(ge), this.setAnimationLoop = function(q) {
      K = q;
    }, this.dispose = function() {
    };
  }
}
function Tw(n, e) {
  function t(d, p) {
    d.matrixAutoUpdate === !0 && d.updateMatrix(), p.value.copy(d.matrix);
  }
  function i(d, p) {
    p.color.getRGB(d.fogColor.value, ip(n)), p.isFog ? (d.fogNear.value = p.near, d.fogFar.value = p.far) : p.isFogExp2 && (d.fogDensity.value = p.density);
  }
  function s(d, p, y, g, T) {
    p.isMeshBasicMaterial || p.isMeshLambertMaterial ? r(d, p) : p.isMeshToonMaterial ? (r(d, p), f(d, p)) : p.isMeshPhongMaterial ? (r(d, p), u(d, p)) : p.isMeshStandardMaterial ? (r(d, p), h(d, p), p.isMeshPhysicalMaterial && m(d, p, T)) : p.isMeshMatcapMaterial ? (r(d, p), v(d, p)) : p.isMeshDepthMaterial ? r(d, p) : p.isMeshDistanceMaterial ? (r(d, p), _(d, p)) : p.isMeshNormalMaterial ? r(d, p) : p.isLineBasicMaterial ? (o(d, p), p.isLineDashedMaterial && a(d, p)) : p.isPointsMaterial ? l(d, p, y, g) : p.isSpriteMaterial ? c(d, p) : p.isShadowMaterial ? (d.color.value.copy(p.color), d.opacity.value = p.opacity) : p.isShaderMaterial && (p.uniformsNeedUpdate = !1);
  }
  function r(d, p) {
    d.opacity.value = p.opacity, p.color && d.diffuse.value.copy(p.color), p.emissive && d.emissive.value.copy(p.emissive).multiplyScalar(p.emissiveIntensity), p.map && (d.map.value = p.map, t(p.map, d.mapTransform)), p.alphaMap && (d.alphaMap.value = p.alphaMap, t(p.alphaMap, d.alphaMapTransform)), p.bumpMap && (d.bumpMap.value = p.bumpMap, t(p.bumpMap, d.bumpMapTransform), d.bumpScale.value = p.bumpScale, p.side === on && (d.bumpScale.value *= -1)), p.normalMap && (d.normalMap.value = p.normalMap, t(p.normalMap, d.normalMapTransform), d.normalScale.value.copy(p.normalScale), p.side === on && d.normalScale.value.negate()), p.displacementMap && (d.displacementMap.value = p.displacementMap, t(p.displacementMap, d.displacementMapTransform), d.displacementScale.value = p.displacementScale, d.displacementBias.value = p.displacementBias), p.emissiveMap && (d.emissiveMap.value = p.emissiveMap, t(p.emissiveMap, d.emissiveMapTransform)), p.specularMap && (d.specularMap.value = p.specularMap, t(p.specularMap, d.specularMapTransform)), p.alphaTest > 0 && (d.alphaTest.value = p.alphaTest);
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
    d.ior.value = p.ior, p.sheen > 0 && (d.sheenColor.value.copy(p.sheenColor).multiplyScalar(p.sheen), d.sheenRoughness.value = p.sheenRoughness, p.sheenColorMap && (d.sheenColorMap.value = p.sheenColorMap, t(p.sheenColorMap, d.sheenColorMapTransform)), p.sheenRoughnessMap && (d.sheenRoughnessMap.value = p.sheenRoughnessMap, t(p.sheenRoughnessMap, d.sheenRoughnessMapTransform))), p.clearcoat > 0 && (d.clearcoat.value = p.clearcoat, d.clearcoatRoughness.value = p.clearcoatRoughness, p.clearcoatMap && (d.clearcoatMap.value = p.clearcoatMap, t(p.clearcoatMap, d.clearcoatMapTransform)), p.clearcoatRoughnessMap && (d.clearcoatRoughnessMap.value = p.clearcoatRoughnessMap, t(p.clearcoatRoughnessMap, d.clearcoatRoughnessMapTransform)), p.clearcoatNormalMap && (d.clearcoatNormalMap.value = p.clearcoatNormalMap, t(p.clearcoatNormalMap, d.clearcoatNormalMapTransform), d.clearcoatNormalScale.value.copy(p.clearcoatNormalScale), p.side === on && d.clearcoatNormalScale.value.negate())), p.iridescence > 0 && (d.iridescence.value = p.iridescence, d.iridescenceIOR.value = p.iridescenceIOR, d.iridescenceThicknessMinimum.value = p.iridescenceThicknessRange[0], d.iridescenceThicknessMaximum.value = p.iridescenceThicknessRange[1], p.iridescenceMap && (d.iridescenceMap.value = p.iridescenceMap, t(p.iridescenceMap, d.iridescenceMapTransform)), p.iridescenceThicknessMap && (d.iridescenceThicknessMap.value = p.iridescenceThicknessMap, t(p.iridescenceThicknessMap, d.iridescenceThicknessMapTransform))), p.transmission > 0 && (d.transmission.value = p.transmission, d.transmissionSamplerMap.value = y.texture, d.transmissionSamplerSize.value.set(y.width, y.height), p.transmissionMap && (d.transmissionMap.value = p.transmissionMap, t(p.transmissionMap, d.transmissionMapTransform)), d.thickness.value = p.thickness, p.thicknessMap && (d.thicknessMap.value = p.thicknessMap, t(p.thicknessMap, d.thicknessMapTransform)), d.attenuationDistance.value = p.attenuationDistance, d.attenuationColor.value.copy(p.attenuationColor)), p.anisotropy > 0 && (d.anisotropyVector.value.set(p.anisotropy * Math.cos(p.anisotropyRotation), p.anisotropy * Math.sin(p.anisotropyRotation)), p.anisotropyMap && (d.anisotropyMap.value = p.anisotropyMap, t(p.anisotropyMap, d.anisotropyMapTransform))), d.specularIntensity.value = p.specularIntensity, d.specularColor.value.copy(p.specularColor), p.specularColorMap && (d.specularColorMap.value = p.specularColorMap, t(p.specularColorMap, d.specularColorMapTransform)), p.specularIntensityMap && (d.specularIntensityMap.value = p.specularIntensityMap, t(p.specularIntensityMap, d.specularIntensityMapTransform));
  }
  function v(d, p) {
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
function Aw(n, e, t, i) {
  let s = {}, r = {}, o = [];
  const a = t.isWebGL2 ? n.getParameter(n.MAX_UNIFORM_BUFFER_BINDINGS) : 0;
  function l(y, g) {
    const T = g.program;
    i.uniformBlockBinding(y, T);
  }
  function c(y, g) {
    let T = s[y.id];
    T === void 0 && (v(y), T = u(y), s[y.id] = T, y.addEventListener("dispose", d));
    const R = g.program;
    i.updateUBOMapping(y, R);
    const P = e.render.frame;
    r[y.id] !== P && (h(y), r[y.id] = P);
  }
  function u(y) {
    const g = f();
    y.__bindingPointIndex = g;
    const T = n.createBuffer(), R = y.__size, P = y.usage;
    return n.bindBuffer(n.UNIFORM_BUFFER, T), n.bufferData(n.UNIFORM_BUFFER, R, P), n.bindBuffer(n.UNIFORM_BUFFER, null), n.bindBufferBase(n.UNIFORM_BUFFER, g, T), T;
  }
  function f() {
    for (let y = 0; y < a; y++)
      if (o.indexOf(y) === -1)
        return o.push(y), y;
    return console.error("THREE.WebGLRenderer: Maximum number of simultaneously usable uniforms groups reached."), 0;
  }
  function h(y) {
    const g = s[y.id], T = y.uniforms, R = y.__cache;
    n.bindBuffer(n.UNIFORM_BUFFER, g);
    for (let P = 0, A = T.length; P < A; P++) {
      const G = T[P];
      if (m(G, P, R) === !0) {
        const S = G.__offset, w = Array.isArray(G.value) ? G.value : [G.value];
        let j = 0;
        for (let Y = 0; Y < w.length; Y++) {
          const N = w[Y], V = _(N);
          typeof N == "number" ? (G.__data[0] = N, n.bufferSubData(n.UNIFORM_BUFFER, S + j, G.__data)) : N.isMatrix3 ? (G.__data[0] = N.elements[0], G.__data[1] = N.elements[1], G.__data[2] = N.elements[2], G.__data[3] = N.elements[0], G.__data[4] = N.elements[3], G.__data[5] = N.elements[4], G.__data[6] = N.elements[5], G.__data[7] = N.elements[0], G.__data[8] = N.elements[6], G.__data[9] = N.elements[7], G.__data[10] = N.elements[8], G.__data[11] = N.elements[0]) : (N.toArray(G.__data, j), j += V.storage / Float32Array.BYTES_PER_ELEMENT);
        }
        n.bufferSubData(n.UNIFORM_BUFFER, S, G.__data);
      }
    }
    n.bindBuffer(n.UNIFORM_BUFFER, null);
  }
  function m(y, g, T) {
    const R = y.value;
    if (T[g] === void 0) {
      if (typeof R == "number")
        T[g] = R;
      else {
        const P = Array.isArray(R) ? R : [R], A = [];
        for (let G = 0; G < P.length; G++)
          A.push(P[G].clone());
        T[g] = A;
      }
      return !0;
    } else if (typeof R == "number") {
      if (T[g] !== R)
        return T[g] = R, !0;
    } else {
      const P = Array.isArray(T[g]) ? T[g] : [T[g]], A = Array.isArray(R) ? R : [R];
      for (let G = 0; G < P.length; G++) {
        const S = P[G];
        if (S.equals(A[G]) === !1)
          return S.copy(A[G]), !0;
      }
    }
    return !1;
  }
  function v(y) {
    const g = y.uniforms;
    let T = 0;
    const R = 16;
    let P = 0;
    for (let A = 0, G = g.length; A < G; A++) {
      const S = g[A], w = {
        boundary: 0,
        // bytes
        storage: 0
        // bytes
      }, j = Array.isArray(S.value) ? S.value : [S.value];
      for (let Y = 0, N = j.length; Y < N; Y++) {
        const V = j[Y], X = _(V);
        w.boundary += X.boundary, w.storage += X.storage;
      }
      if (S.__data = new Float32Array(w.storage / Float32Array.BYTES_PER_ELEMENT), S.__offset = T, A > 0) {
        P = T % R;
        const Y = R - P;
        P !== 0 && Y - w.boundary < 0 && (T += R - P, S.__offset = T);
      }
      T += w.storage;
    }
    return P = T % R, P > 0 && (T += R - P), y.__size = T, y.__cache = {}, this;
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
class pp {
  constructor(e = {}) {
    const {
      canvas: t = MS(),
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
    const m = new Uint32Array(4), v = new Int32Array(4);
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
    }, this.autoClear = !0, this.autoClearColor = !0, this.autoClearDepth = !0, this.autoClearStencil = !0, this.sortObjects = !0, this.clippingPlanes = [], this.localClippingEnabled = !1, this.outputColorSpace = Mt, this._useLegacyLights = !1, this.toneMapping = Vi, this.toneMappingExposure = 1;
    const g = this;
    let T = !1, R = 0, P = 0, A = null, G = -1, S = null;
    const w = new bt(), j = new bt();
    let Y = null;
    const N = new ct(0);
    let V = 0, X = t.width, le = t.height, W = 1, K = null, ge = null;
    const be = new bt(0, 0, X, le), q = new bt(0, 0, X, le);
    let O = !1;
    const te = new Rc();
    let ye = !1, Ae = !1, Ue = null;
    const B = new Ct(), oe = new We(), ce = new H(), we = { background: null, fog: null, environment: null, overrideMaterial: null, isScene: !0 };
    function Pe() {
      return A === null ? W : 1;
    }
    let x = i;
    function D(C, Q) {
      for (let de = 0; de < C.length; de++) {
        const ie = C[de], pe = t.getContext(ie, Q);
        if (pe !== null) return pe;
      }
      return null;
    }
    try {
      const C = {
        alpha: !0,
        depth: s,
        stencil: r,
        antialias: a,
        premultipliedAlpha: l,
        preserveDrawingBuffer: c,
        powerPreference: u,
        failIfMajorPerformanceCaveat: f
      };
      if ("setAttribute" in t && t.setAttribute("data-engine", `three.js r${Tc}`), t.addEventListener("webglcontextlost", Oe, !1), t.addEventListener("webglcontextrestored", ae, !1), t.addEventListener("webglcontextcreationerror", Te, !1), x === null) {
        const Q = ["webgl2", "webgl", "experimental-webgl"];
        if (g.isWebGL1Renderer === !0 && Q.shift(), x = D(Q, C), x === null)
          throw D(Q) ? new Error("Error creating WebGL context with your selected attributes.") : new Error("Error creating WebGL context.");
      }
      typeof WebGLRenderingContext < "u" && x instanceof WebGLRenderingContext && console.warn("THREE.WebGLRenderer: WebGL 1 support was deprecated in r153 and will be removed in r163."), x.getShaderPrecisionFormat === void 0 && (x.getShaderPrecisionFormat = function() {
        return { rangeMin: 1, rangeMax: 1, precision: 1 };
      });
    } catch (C) {
      throw console.error("THREE.WebGLRenderer: " + C.message), C;
    }
    let U, z, $, ne, Me, me, re, he, Fe, E, M, k, _e, ue, ve, Ie, Se, J, I, xe, De, Ee, Ce, Xe;
    function et() {
      U = new F1(x), z = new L1(x, U, e), U.init(z), Ee = new Mw(x, U, z), $ = new vw(x, U, z), ne = new z1(x), Me = new sw(), me = new xw(x, U, $, Me, z, Ee, ne), re = new I1(g), he = new N1(g), Fe = new KS(x, z), Ce = new C1(x, U, Fe, z), E = new k1(x, Fe, ne, Ce), M = new W1(x, E, Fe, ne), I = new V1(x, z, me), Ie = new D1(Me), k = new iw(g, re, he, U, z, Ce, Ie), _e = new Tw(g, Me), ue = new aw(), ve = new hw(U, z), J = new R1(g, re, he, $, M, h, l), Se = new _w(g, M, z), Xe = new Aw(x, ne, z, $), xe = new P1(x, U, ne, z), De = new B1(x, U, ne, z), ne.programs = k.programs, g.capabilities = z, g.extensions = U, g.properties = Me, g.renderLists = ue, g.shadowMap = Se, g.state = $, g.info = ne;
    }
    et();
    const F = new Ew(g, x);
    this.xr = F, this.getContext = function() {
      return x;
    }, this.getContextAttributes = function() {
      return x.getContextAttributes();
    }, this.forceContextLoss = function() {
      const C = U.get("WEBGL_lose_context");
      C && C.loseContext();
    }, this.forceContextRestore = function() {
      const C = U.get("WEBGL_lose_context");
      C && C.restoreContext();
    }, this.getPixelRatio = function() {
      return W;
    }, this.setPixelRatio = function(C) {
      C !== void 0 && (W = C, this.setSize(X, le, !1));
    }, this.getSize = function(C) {
      return C.set(X, le);
    }, this.setSize = function(C, Q, de = !0) {
      if (F.isPresenting) {
        console.warn("THREE.WebGLRenderer: Can't change size while VR device is presenting.");
        return;
      }
      X = C, le = Q, t.width = Math.floor(C * W), t.height = Math.floor(Q * W), de === !0 && (t.style.width = C + "px", t.style.height = Q + "px"), this.setViewport(0, 0, C, Q);
    }, this.getDrawingBufferSize = function(C) {
      return C.set(X * W, le * W).floor();
    }, this.setDrawingBufferSize = function(C, Q, de) {
      X = C, le = Q, W = de, t.width = Math.floor(C * de), t.height = Math.floor(Q * de), this.setViewport(0, 0, C, Q);
    }, this.getCurrentViewport = function(C) {
      return C.copy(w);
    }, this.getViewport = function(C) {
      return C.copy(be);
    }, this.setViewport = function(C, Q, de, ie) {
      C.isVector4 ? be.set(C.x, C.y, C.z, C.w) : be.set(C, Q, de, ie), $.viewport(w.copy(be).multiplyScalar(W).floor());
    }, this.getScissor = function(C) {
      return C.copy(q);
    }, this.setScissor = function(C, Q, de, ie) {
      C.isVector4 ? q.set(C.x, C.y, C.z, C.w) : q.set(C, Q, de, ie), $.scissor(j.copy(q).multiplyScalar(W).floor());
    }, this.getScissorTest = function() {
      return O;
    }, this.setScissorTest = function(C) {
      $.setScissorTest(O = C);
    }, this.setOpaqueSort = function(C) {
      K = C;
    }, this.setTransparentSort = function(C) {
      ge = C;
    }, this.getClearColor = function(C) {
      return C.copy(J.getClearColor());
    }, this.setClearColor = function() {
      J.setClearColor.apply(J, arguments);
    }, this.getClearAlpha = function() {
      return J.getClearAlpha();
    }, this.setClearAlpha = function() {
      J.setClearAlpha.apply(J, arguments);
    }, this.clear = function(C = !0, Q = !0, de = !0) {
      let ie = 0;
      if (C) {
        let pe = !1;
        if (A !== null) {
          const ze = A.texture.format;
          pe = ze === Wd || ze === Vd || ze === Gd;
        }
        if (pe) {
          const ze = A.texture.type, $e = ze === Wi || ze === Bi || ze === Ac || ze === ps || ze === zd || ze === Hd, Ye = J.getClearColor(), Ke = J.getClearAlpha(), rt = Ye.r, qe = Ye.g, tt = Ye.b;
          $e ? (m[0] = rt, m[1] = qe, m[2] = tt, m[3] = Ke, x.clearBufferuiv(x.COLOR, 0, m)) : (v[0] = rt, v[1] = qe, v[2] = tt, v[3] = Ke, x.clearBufferiv(x.COLOR, 0, v));
        } else
          ie |= x.COLOR_BUFFER_BIT;
      }
      Q && (ie |= x.DEPTH_BUFFER_BIT), de && (ie |= x.STENCIL_BUFFER_BIT), x.clear(ie);
    }, this.clearColor = function() {
      this.clear(!0, !1, !1);
    }, this.clearDepth = function() {
      this.clear(!1, !0, !1);
    }, this.clearStencil = function() {
      this.clear(!1, !1, !0);
    }, this.dispose = function() {
      t.removeEventListener("webglcontextlost", Oe, !1), t.removeEventListener("webglcontextrestored", ae, !1), t.removeEventListener("webglcontextcreationerror", Te, !1), ue.dispose(), ve.dispose(), Me.dispose(), re.dispose(), he.dispose(), M.dispose(), Ce.dispose(), Xe.dispose(), k.dispose(), F.dispose(), F.removeEventListener("sessionstart", L), F.removeEventListener("sessionend", Be), Ue && (Ue.dispose(), Ue = null), Qe.stop();
    };
    function Oe(C) {
      C.preventDefault(), console.log("THREE.WebGLRenderer: Context Lost."), T = !0;
    }
    function ae() {
      console.log("THREE.WebGLRenderer: Context Restored."), T = !1;
      const C = ne.autoReset, Q = Se.enabled, de = Se.autoUpdate, ie = Se.needsUpdate, pe = Se.type;
      et(), ne.autoReset = C, Se.enabled = Q, Se.autoUpdate = de, Se.needsUpdate = ie, Se.type = pe;
    }
    function Te(C) {
      console.error("THREE.WebGLRenderer: A WebGL context could not be created. Reason: ", C.statusMessage);
    }
    function Le(C) {
      const Q = C.target;
      Q.removeEventListener("dispose", Le), it(Q);
    }
    function it(C) {
      lt(C), Me.remove(C);
    }
    function lt(C) {
      const Q = Me.get(C).programs;
      Q !== void 0 && (Q.forEach(function(de) {
        k.releaseProgram(de);
      }), C.isShaderMaterial && k.releaseShaderCache(C));
    }
    this.renderBufferDirect = function(C, Q, de, ie, pe, ze) {
      Q === null && (Q = we);
      const $e = pe.isMesh && pe.matrixWorld.determinant() < 0, Ye = So(C, Q, de, ie, pe);
      $.setMaterial(ie, $e);
      let Ke = de.index, rt = 1;
      if (ie.wireframe === !0) {
        if (Ke = E.getWireframeAttribute(de), Ke === void 0) return;
        rt = 2;
      }
      const qe = de.drawRange, tt = de.attributes.position;
      let Et = qe.start * rt, wt = (qe.start + qe.count) * rt;
      ze !== null && (Et = Math.max(Et, ze.start * rt), wt = Math.min(wt, (ze.start + ze.count) * rt)), Ke !== null ? (Et = Math.max(Et, 0), wt = Math.min(wt, Ke.count)) : tt != null && (Et = Math.max(Et, 0), wt = Math.min(wt, tt.count));
      const _n = wt - Et;
      if (_n < 0 || _n === 1 / 0) return;
      Ce.setup(pe, ie, Ye, de, Ke);
      let Qn, Pt = xe;
      if (Ke !== null && (Qn = Fe.get(Ke), Pt = De, Pt.setIndex(Qn)), pe.isMesh)
        ie.wireframe === !0 ? ($.setLineWidth(ie.wireframeLinewidth * Pe()), Pt.setMode(x.LINES)) : Pt.setMode(x.TRIANGLES);
      else if (pe.isLine) {
        let at = ie.linewidth;
        at === void 0 && (at = 1), $.setLineWidth(at * Pe()), pe.isLineSegments ? Pt.setMode(x.LINES) : pe.isLineLoop ? Pt.setMode(x.LINE_LOOP) : Pt.setMode(x.LINE_STRIP);
      } else pe.isPoints ? Pt.setMode(x.POINTS) : pe.isSprite && Pt.setMode(x.TRIANGLES);
      if (pe.isInstancedMesh)
        Pt.renderInstances(Et, _n, pe.count);
      else if (de.isInstancedBufferGeometry) {
        const at = de._maxInstanceCount !== void 0 ? de._maxInstanceCount : 1 / 0, Eo = Math.min(de.instanceCount, at);
        Pt.renderInstances(Et, _n, Eo);
      } else
        Pt.render(Et, _n);
    }, this.compile = function(C, Q) {
      function de(ie, pe, ze) {
        ie.transparent === !0 && ie.side === En && ie.forceSinglePass === !1 ? (ie.side = on, ie.needsUpdate = !0, Re(ie, pe, ze), ie.side = Yn, ie.needsUpdate = !0, Re(ie, pe, ze), ie.side = En) : Re(ie, pe, ze);
      }
      d = ve.get(C), d.init(), y.push(d), C.traverseVisible(function(ie) {
        ie.isLight && ie.layers.test(Q.layers) && (d.pushLight(ie), ie.castShadow && d.pushShadow(ie));
      }), d.setupLights(g._useLegacyLights), C.traverse(function(ie) {
        const pe = ie.material;
        if (pe)
          if (Array.isArray(pe))
            for (let ze = 0; ze < pe.length; ze++) {
              const $e = pe[ze];
              de($e, C, ie);
            }
          else
            de(pe, C, ie);
      }), y.pop(), d = null;
    };
    let ft = null;
    function fe(C) {
      ft && ft(C);
    }
    function L() {
      Qe.stop();
    }
    function Be() {
      Qe.start();
    }
    const Qe = new op();
    Qe.setAnimationLoop(fe), typeof self < "u" && Qe.setContext(self), this.setAnimationLoop = function(C) {
      ft = C, F.setAnimationLoop(C), C === null ? Qe.stop() : Qe.start();
    }, F.addEventListener("sessionstart", L), F.addEventListener("sessionend", Be), this.render = function(C, Q) {
      if (Q !== void 0 && Q.isCamera !== !0) {
        console.error("THREE.WebGLRenderer.render: camera is not an instance of THREE.Camera.");
        return;
      }
      if (T === !0) return;
      C.matrixWorldAutoUpdate === !0 && C.updateMatrixWorld(), Q.parent === null && Q.matrixWorldAutoUpdate === !0 && Q.updateMatrixWorld(), F.enabled === !0 && F.isPresenting === !0 && (F.cameraAutoUpdate === !0 && F.updateCamera(Q), Q = F.getCamera()), C.isScene === !0 && C.onBeforeRender(g, C, Q, A), d = ve.get(C, y.length), d.init(), y.push(d), B.multiplyMatrices(Q.projectionMatrix, Q.matrixWorldInverse), te.setFromProjectionMatrix(B), Ae = this.localClippingEnabled, ye = Ie.init(this.clippingPlanes, Ae), _ = ue.get(C, p.length), _.init(), p.push(_), It(C, Q, 0, g.sortObjects), _.finish(), g.sortObjects === !0 && _.sort(K, ge), this.info.render.frame++, ye === !0 && Ie.beginShadows();
      const de = d.state.shadowsArray;
      if (Se.render(de, C, Q), ye === !0 && Ie.endShadows(), this.info.autoReset === !0 && this.info.reset(), J.render(_, C), d.setupLights(g._useLegacyLights), Q.isArrayCamera) {
        const ie = Q.cameras;
        for (let pe = 0, ze = ie.length; pe < ze; pe++) {
          const $e = ie[pe];
          mn(_, C, $e, $e.viewport);
        }
      } else
        mn(_, C, Q);
      A !== null && (me.updateMultisampleRenderTarget(A), me.updateRenderTargetMipmap(A)), C.isScene === !0 && C.onAfterRender(g, C, Q), Ce.resetDefaultState(), G = -1, S = null, y.pop(), y.length > 0 ? d = y[y.length - 1] : d = null, p.pop(), p.length > 0 ? _ = p[p.length - 1] : _ = null;
    };
    function It(C, Q, de, ie) {
      if (C.visible === !1) return;
      if (C.layers.test(Q.layers)) {
        if (C.isGroup)
          de = C.renderOrder;
        else if (C.isLOD)
          C.autoUpdate === !0 && C.update(Q);
        else if (C.isLight)
          d.pushLight(C), C.castShadow && d.pushShadow(C);
        else if (C.isSprite) {
          if (!C.frustumCulled || te.intersectsSprite(C)) {
            ie && ce.setFromMatrixPosition(C.matrixWorld).applyMatrix4(B);
            const $e = M.update(C), Ye = C.material;
            Ye.visible && _.push(C, $e, Ye, de, ce.z, null);
          }
        } else if ((C.isMesh || C.isLine || C.isPoints) && (!C.frustumCulled || te.intersectsObject(C))) {
          const $e = M.update(C), Ye = C.material;
          if (ie && (C.boundingSphere !== void 0 ? (C.boundingSphere === null && C.computeBoundingSphere(), ce.copy(C.boundingSphere.center)) : ($e.boundingSphere === null && $e.computeBoundingSphere(), ce.copy($e.boundingSphere.center)), ce.applyMatrix4(C.matrixWorld).applyMatrix4(B)), Array.isArray(Ye)) {
            const Ke = $e.groups;
            for (let rt = 0, qe = Ke.length; rt < qe; rt++) {
              const tt = Ke[rt], Et = Ye[tt.materialIndex];
              Et && Et.visible && _.push(C, $e, Et, de, ce.z, tt);
            }
          } else Ye.visible && _.push(C, $e, Ye, de, ce.z, null);
        }
      }
      const ze = C.children;
      for (let $e = 0, Ye = ze.length; $e < Ye; $e++)
        It(ze[$e], Q, de, ie);
    }
    function mn(C, Q, de, ie) {
      const pe = C.opaque, ze = C.transmissive, $e = C.transparent;
      d.setupLightsView(de), ye === !0 && Ie.setGlobalState(g.clippingPlanes, de), ze.length > 0 && qi(pe, ze, Q, de), ie && $.viewport(w.copy(ie)), pe.length > 0 && Yi(pe, Q, de), ze.length > 0 && Yi(ze, Q, de), $e.length > 0 && Yi($e, Q, de), $.buffers.depth.setTest(!0), $.buffers.depth.setMask(!0), $.buffers.color.setMask(!0), $.setPolygonOffset(!1);
    }
    function qi(C, Q, de, ie) {
      const pe = z.isWebGL2;
      Ue === null && (Ue = new Ei(1, 1, {
        generateMipmaps: !0,
        type: U.has("EXT_color_buffer_half_float") ? rr : Wi,
        minFilter: $r,
        samples: pe ? 4 : 0
      })), g.getDrawingBufferSize(oe), pe ? Ue.setSize(oe.x, oe.y) : Ue.setSize(ec(oe.x), ec(oe.y));
      const ze = g.getRenderTarget();
      g.setRenderTarget(Ue), g.getClearColor(N), V = g.getClearAlpha(), V < 1 && g.setClearColor(16777215, 0.5), g.clear();
      const $e = g.toneMapping;
      g.toneMapping = Vi, Yi(C, de, ie), me.updateMultisampleRenderTarget(Ue), me.updateRenderTargetMipmap(Ue);
      let Ye = !1;
      for (let Ke = 0, rt = Q.length; Ke < rt; Ke++) {
        const qe = Q[Ke], tt = qe.object, Et = qe.geometry, wt = qe.material, _n = qe.group;
        if (wt.side === En && tt.layers.test(ie.layers)) {
          const Qn = wt.side;
          wt.side = on, wt.needsUpdate = !0, hr(tt, de, ie, Et, wt, _n), wt.side = Qn, wt.needsUpdate = !0, Ye = !0;
        }
      }
      Ye === !0 && (me.updateMultisampleRenderTarget(Ue), me.updateRenderTargetMipmap(Ue)), g.setRenderTarget(ze), g.setClearColor(N, V), g.toneMapping = $e;
    }
    function Yi(C, Q, de) {
      const ie = Q.isScene === !0 ? Q.overrideMaterial : null;
      for (let pe = 0, ze = C.length; pe < ze; pe++) {
        const $e = C[pe], Ye = $e.object, Ke = $e.geometry, rt = ie === null ? $e.material : ie, qe = $e.group;
        Ye.layers.test(de.layers) && hr(Ye, Q, de, Ke, rt, qe);
      }
    }
    function hr(C, Q, de, ie, pe, ze) {
      C.onBeforeRender(g, Q, de, ie, pe, ze), C.modelViewMatrix.multiplyMatrices(de.matrixWorldInverse, C.matrixWorld), C.normalMatrix.getNormalMatrix(C.modelViewMatrix), pe.onBeforeRender(g, Q, de, ie, C, ze), pe.transparent === !0 && pe.side === En && pe.forceSinglePass === !1 ? (pe.side = on, pe.needsUpdate = !0, g.renderBufferDirect(de, Q, ie, pe, C, ze), pe.side = Yn, pe.needsUpdate = !0, g.renderBufferDirect(de, Q, ie, pe, C, ze), pe.side = En) : g.renderBufferDirect(de, Q, ie, pe, C, ze), C.onAfterRender(g, Q, de, ie, pe, ze);
    }
    function Re(C, Q, de) {
      Q.isScene !== !0 && (Q = we);
      const ie = Me.get(C), pe = d.state.lights, ze = d.state.shadowsArray, $e = pe.state.version, Ye = k.getParameters(C, pe.state, ze, Q, de), Ke = k.getProgramCacheKey(Ye);
      let rt = ie.programs;
      ie.environment = C.isMeshStandardMaterial ? Q.environment : null, ie.fog = Q.fog, ie.envMap = (C.isMeshStandardMaterial ? he : re).get(C.envMap || ie.environment), rt === void 0 && (C.addEventListener("dispose", Le), rt = /* @__PURE__ */ new Map(), ie.programs = rt);
      let qe = rt.get(Ke);
      if (qe !== void 0) {
        if (ie.currentProgram === qe && ie.lightsStateVersion === $e)
          return gn(C, Ye), qe;
      } else
        Ye.uniforms = k.getUniforms(C), C.onBuild(de, Ye, g), C.onBeforeCompile(Ye, g), qe = k.acquireProgram(Ye, Ke), rt.set(Ke, qe), ie.uniforms = Ye.uniforms;
      const tt = ie.uniforms;
      (!C.isShaderMaterial && !C.isRawShaderMaterial || C.clipping === !0) && (tt.clippingPlanes = Ie.uniform), gn(C, Ye), ie.needsLights = Ip(C), ie.lightsStateVersion = $e, ie.needsLights && (tt.ambientLightColor.value = pe.state.ambient, tt.lightProbe.value = pe.state.probe, tt.directionalLights.value = pe.state.directional, tt.directionalLightShadows.value = pe.state.directionalShadow, tt.spotLights.value = pe.state.spot, tt.spotLightShadows.value = pe.state.spotShadow, tt.rectAreaLights.value = pe.state.rectArea, tt.ltc_1.value = pe.state.rectAreaLTC1, tt.ltc_2.value = pe.state.rectAreaLTC2, tt.pointLights.value = pe.state.point, tt.pointLightShadows.value = pe.state.pointShadow, tt.hemisphereLights.value = pe.state.hemi, tt.directionalShadowMap.value = pe.state.directionalShadowMap, tt.directionalShadowMatrix.value = pe.state.directionalShadowMatrix, tt.spotShadowMap.value = pe.state.spotShadowMap, tt.spotLightMatrix.value = pe.state.spotLightMatrix, tt.spotLightMap.value = pe.state.spotLightMap, tt.pointShadowMap.value = pe.state.pointShadowMap, tt.pointShadowMatrix.value = pe.state.pointShadowMatrix);
      const Et = qe.getUniforms(), wt = ka.seqWithValue(Et.seq, tt);
      return ie.currentProgram = qe, ie.uniformsList = wt, qe;
    }
    function gn(C, Q) {
      const de = Me.get(C);
      de.outputColorSpace = Q.outputColorSpace, de.instancing = Q.instancing, de.instancingColor = Q.instancingColor, de.skinning = Q.skinning, de.morphTargets = Q.morphTargets, de.morphNormals = Q.morphNormals, de.morphColors = Q.morphColors, de.morphTargetsCount = Q.morphTargetsCount, de.numClippingPlanes = Q.numClippingPlanes, de.numIntersection = Q.numClipIntersection, de.vertexAlphas = Q.vertexAlphas, de.vertexTangents = Q.vertexTangents, de.toneMapping = Q.toneMapping;
    }
    function So(C, Q, de, ie, pe) {
      Q.isScene !== !0 && (Q = we), me.resetTextureUnits();
      const ze = Q.fog, $e = ie.isMeshStandardMaterial ? Q.environment : null, Ye = A === null ? g.outputColorSpace : A.isXRRenderTarget === !0 ? A.texture.colorSpace : Kn, Ke = (ie.isMeshStandardMaterial ? he : re).get(ie.envMap || $e), rt = ie.vertexColors === !0 && !!de.attributes.color && de.attributes.color.itemSize === 4, qe = !!de.attributes.tangent && (!!ie.normalMap || ie.anisotropy > 0), tt = !!de.morphAttributes.position, Et = !!de.morphAttributes.normal, wt = !!de.morphAttributes.color;
      let _n = Vi;
      ie.toneMapped && (A === null || A.isXRRenderTarget === !0) && (_n = g.toneMapping);
      const Qn = de.morphAttributes.position || de.morphAttributes.normal || de.morphAttributes.color, Pt = Qn !== void 0 ? Qn.length : 0, at = Me.get(ie), Eo = d.state.lights;
      if (ye === !0 && (Ae === !0 || C !== S)) {
        const ln = C === S && ie.id === G;
        Ie.setState(ie, C, ln);
      }
      let Lt = !1;
      ie.version === at.__version ? (at.needsLights && at.lightsStateVersion !== Eo.state.version || at.outputColorSpace !== Ye || pe.isInstancedMesh && at.instancing === !1 || !pe.isInstancedMesh && at.instancing === !0 || pe.isSkinnedMesh && at.skinning === !1 || !pe.isSkinnedMesh && at.skinning === !0 || pe.isInstancedMesh && at.instancingColor === !0 && pe.instanceColor === null || pe.isInstancedMesh && at.instancingColor === !1 && pe.instanceColor !== null || at.envMap !== Ke || ie.fog === !0 && at.fog !== ze || at.numClippingPlanes !== void 0 && (at.numClippingPlanes !== Ie.numPlanes || at.numIntersection !== Ie.numIntersection) || at.vertexAlphas !== rt || at.vertexTangents !== qe || at.morphTargets !== tt || at.morphNormals !== Et || at.morphColors !== wt || at.toneMapping !== _n || z.isWebGL2 === !0 && at.morphTargetsCount !== Pt) && (Lt = !0) : (Lt = !0, at.__version = ie.version);
      let Ki = at.currentProgram;
      Lt === !0 && (Ki = Re(ie, Q, pe));
      let Uc = !1, dr = !1, To = !1;
      const Zt = Ki.getUniforms(), Zi = at.uniforms;
      if ($.useProgram(Ki.program) && (Uc = !0, dr = !0, To = !0), ie.id !== G && (G = ie.id, dr = !0), Uc || S !== C) {
        Zt.setValue(x, "projectionMatrix", C.projectionMatrix), Zt.setValue(x, "viewMatrix", C.matrixWorldInverse);
        const ln = Zt.map.cameraPosition;
        ln !== void 0 && ln.setValue(x, ce.setFromMatrixPosition(C.matrixWorld)), z.logarithmicDepthBuffer && Zt.setValue(
          x,
          "logDepthBufFC",
          2 / (Math.log(C.far + 1) / Math.LN2)
        ), (ie.isMeshPhongMaterial || ie.isMeshToonMaterial || ie.isMeshLambertMaterial || ie.isMeshBasicMaterial || ie.isMeshStandardMaterial || ie.isShaderMaterial) && Zt.setValue(x, "isOrthographic", C.isOrthographicCamera === !0), S !== C && (S = C, dr = !0, To = !0);
      }
      if (pe.isSkinnedMesh) {
        Zt.setOptional(x, pe, "bindMatrix"), Zt.setOptional(x, pe, "bindMatrixInverse");
        const ln = pe.skeleton;
        ln && (z.floatVertexTextures ? (ln.boneTexture === null && ln.computeBoneTexture(), Zt.setValue(x, "boneTexture", ln.boneTexture, me), Zt.setValue(x, "boneTextureSize", ln.boneTextureSize)) : console.warn("THREE.WebGLRenderer: SkinnedMesh can only be used with WebGL 2. With WebGL 1 OES_texture_float and vertex textures support is required."));
      }
      const Ao = de.morphAttributes;
      if ((Ao.position !== void 0 || Ao.normal !== void 0 || Ao.color !== void 0 && z.isWebGL2 === !0) && I.update(pe, de, Ki), (dr || at.receiveShadow !== pe.receiveShadow) && (at.receiveShadow = pe.receiveShadow, Zt.setValue(x, "receiveShadow", pe.receiveShadow)), ie.isMeshGouraudMaterial && ie.envMap !== null && (Zi.envMap.value = Ke, Zi.flipEnvMap.value = Ke.isCubeTexture && Ke.isRenderTargetTexture === !1 ? -1 : 1), dr && (Zt.setValue(x, "toneMappingExposure", g.toneMappingExposure), at.needsLights && Dp(Zi, To), ze && ie.fog === !0 && _e.refreshFogUniforms(Zi, ze), _e.refreshMaterialUniforms(Zi, ie, W, le, Ue), ka.upload(x, at.uniformsList, Zi, me)), ie.isShaderMaterial && ie.uniformsNeedUpdate === !0 && (ka.upload(x, at.uniformsList, Zi, me), ie.uniformsNeedUpdate = !1), ie.isSpriteMaterial && Zt.setValue(x, "center", pe.center), Zt.setValue(x, "modelViewMatrix", pe.modelViewMatrix), Zt.setValue(x, "normalMatrix", pe.normalMatrix), Zt.setValue(x, "modelMatrix", pe.matrixWorld), ie.isShaderMaterial || ie.isRawShaderMaterial) {
        const ln = ie.uniformsGroups;
        for (let wo = 0, Up = ln.length; wo < Up; wo++)
          if (z.isWebGL2) {
            const Oc = ln[wo];
            Xe.update(Oc, Ki), Xe.bind(Oc, Ki);
          } else
            console.warn("THREE.WebGLRenderer: Uniform Buffer Objects can only be used with WebGL 2.");
      }
      return Ki;
    }
    function Dp(C, Q) {
      C.ambientLightColor.needsUpdate = Q, C.lightProbe.needsUpdate = Q, C.directionalLights.needsUpdate = Q, C.directionalLightShadows.needsUpdate = Q, C.pointLights.needsUpdate = Q, C.pointLightShadows.needsUpdate = Q, C.spotLights.needsUpdate = Q, C.spotLightShadows.needsUpdate = Q, C.rectAreaLights.needsUpdate = Q, C.hemisphereLights.needsUpdate = Q;
    }
    function Ip(C) {
      return C.isMeshLambertMaterial || C.isMeshToonMaterial || C.isMeshPhongMaterial || C.isMeshStandardMaterial || C.isShadowMaterial || C.isShaderMaterial && C.lights === !0;
    }
    this.getActiveCubeFace = function() {
      return R;
    }, this.getActiveMipmapLevel = function() {
      return P;
    }, this.getRenderTarget = function() {
      return A;
    }, this.setRenderTargetTextures = function(C, Q, de) {
      Me.get(C.texture).__webglTexture = Q, Me.get(C.depthTexture).__webglTexture = de;
      const ie = Me.get(C);
      ie.__hasExternalTextures = !0, ie.__hasExternalTextures && (ie.__autoAllocateDepthBuffer = de === void 0, ie.__autoAllocateDepthBuffer || U.has("WEBGL_multisampled_render_to_texture") === !0 && (console.warn("THREE.WebGLRenderer: Render-to-texture extension was disabled because an external texture was provided"), ie.__useRenderToTexture = !1));
    }, this.setRenderTargetFramebuffer = function(C, Q) {
      const de = Me.get(C);
      de.__webglFramebuffer = Q, de.__useDefaultFramebuffer = Q === void 0;
    }, this.setRenderTarget = function(C, Q = 0, de = 0) {
      A = C, R = Q, P = de;
      let ie = !0, pe = null, ze = !1, $e = !1;
      if (C) {
        const Ke = Me.get(C);
        Ke.__useDefaultFramebuffer !== void 0 ? ($.bindFramebuffer(x.FRAMEBUFFER, null), ie = !1) : Ke.__webglFramebuffer === void 0 ? me.setupRenderTarget(C) : Ke.__hasExternalTextures && me.rebindTextures(C, Me.get(C.texture).__webglTexture, Me.get(C.depthTexture).__webglTexture);
        const rt = C.texture;
        (rt.isData3DTexture || rt.isDataArrayTexture || rt.isCompressedArrayTexture) && ($e = !0);
        const qe = Me.get(C).__webglFramebuffer;
        C.isWebGLCubeRenderTarget ? (Array.isArray(qe[Q]) ? pe = qe[Q][de] : pe = qe[Q], ze = !0) : z.isWebGL2 && C.samples > 0 && me.useMultisampledRTT(C) === !1 ? pe = Me.get(C).__webglMultisampledFramebuffer : Array.isArray(qe) ? pe = qe[de] : pe = qe, w.copy(C.viewport), j.copy(C.scissor), Y = C.scissorTest;
      } else
        w.copy(be).multiplyScalar(W).floor(), j.copy(q).multiplyScalar(W).floor(), Y = O;
      if ($.bindFramebuffer(x.FRAMEBUFFER, pe) && z.drawBuffers && ie && $.drawBuffers(C, pe), $.viewport(w), $.scissor(j), $.setScissorTest(Y), ze) {
        const Ke = Me.get(C.texture);
        x.framebufferTexture2D(x.FRAMEBUFFER, x.COLOR_ATTACHMENT0, x.TEXTURE_CUBE_MAP_POSITIVE_X + Q, Ke.__webglTexture, de);
      } else if ($e) {
        const Ke = Me.get(C.texture), rt = Q || 0;
        x.framebufferTextureLayer(x.FRAMEBUFFER, x.COLOR_ATTACHMENT0, Ke.__webglTexture, de || 0, rt);
      }
      G = -1;
    }, this.readRenderTargetPixels = function(C, Q, de, ie, pe, ze, $e) {
      if (!(C && C.isWebGLRenderTarget)) {
        console.error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.");
        return;
      }
      let Ye = Me.get(C).__webglFramebuffer;
      if (C.isWebGLCubeRenderTarget && $e !== void 0 && (Ye = Ye[$e]), Ye) {
        $.bindFramebuffer(x.FRAMEBUFFER, Ye);
        try {
          const Ke = C.texture, rt = Ke.format, qe = Ke.type;
          if (rt !== In && Ee.convert(rt) !== x.getParameter(x.IMPLEMENTATION_COLOR_READ_FORMAT)) {
            console.error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not in RGBA or implementation defined format.");
            return;
          }
          const tt = qe === rr && (U.has("EXT_color_buffer_half_float") || z.isWebGL2 && U.has("EXT_color_buffer_float"));
          if (qe !== Wi && Ee.convert(qe) !== x.getParameter(x.IMPLEMENTATION_COLOR_READ_TYPE) && // Edge and Chrome Mac < 52 (#9513)
          !(qe === pi && (z.isWebGL2 || U.has("OES_texture_float") || U.has("WEBGL_color_buffer_float"))) && // Chrome Mac >= 52 and Firefox
          !tt) {
            console.error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not in UnsignedByteType or implementation defined type.");
            return;
          }
          Q >= 0 && Q <= C.width - ie && de >= 0 && de <= C.height - pe && x.readPixels(Q, de, ie, pe, Ee.convert(rt), Ee.convert(qe), ze);
        } finally {
          const Ke = A !== null ? Me.get(A).__webglFramebuffer : null;
          $.bindFramebuffer(x.FRAMEBUFFER, Ke);
        }
      }
    }, this.copyFramebufferToTexture = function(C, Q, de = 0) {
      const ie = Math.pow(2, -de), pe = Math.floor(Q.image.width * ie), ze = Math.floor(Q.image.height * ie);
      me.setTexture2D(Q, 0), x.copyTexSubImage2D(x.TEXTURE_2D, de, 0, 0, C.x, C.y, pe, ze), $.unbindTexture();
    }, this.copyTextureToTexture = function(C, Q, de, ie = 0) {
      const pe = Q.image.width, ze = Q.image.height, $e = Ee.convert(de.format), Ye = Ee.convert(de.type);
      me.setTexture2D(de, 0), x.pixelStorei(x.UNPACK_FLIP_Y_WEBGL, de.flipY), x.pixelStorei(x.UNPACK_PREMULTIPLY_ALPHA_WEBGL, de.premultiplyAlpha), x.pixelStorei(x.UNPACK_ALIGNMENT, de.unpackAlignment), Q.isDataTexture ? x.texSubImage2D(x.TEXTURE_2D, ie, C.x, C.y, pe, ze, $e, Ye, Q.image.data) : Q.isCompressedTexture ? x.compressedTexSubImage2D(x.TEXTURE_2D, ie, C.x, C.y, Q.mipmaps[0].width, Q.mipmaps[0].height, $e, Q.mipmaps[0].data) : x.texSubImage2D(x.TEXTURE_2D, ie, C.x, C.y, $e, Ye, Q.image), ie === 0 && de.generateMipmaps && x.generateMipmap(x.TEXTURE_2D), $.unbindTexture();
    }, this.copyTextureToTexture3D = function(C, Q, de, ie, pe = 0) {
      if (g.isWebGL1Renderer) {
        console.warn("THREE.WebGLRenderer.copyTextureToTexture3D: can only be used with WebGL2.");
        return;
      }
      const ze = C.max.x - C.min.x + 1, $e = C.max.y - C.min.y + 1, Ye = C.max.z - C.min.z + 1, Ke = Ee.convert(ie.format), rt = Ee.convert(ie.type);
      let qe;
      if (ie.isData3DTexture)
        me.setTexture3D(ie, 0), qe = x.TEXTURE_3D;
      else if (ie.isDataArrayTexture)
        me.setTexture2DArray(ie, 0), qe = x.TEXTURE_2D_ARRAY;
      else {
        console.warn("THREE.WebGLRenderer.copyTextureToTexture3D: only supports THREE.DataTexture3D and THREE.DataTexture2DArray.");
        return;
      }
      x.pixelStorei(x.UNPACK_FLIP_Y_WEBGL, ie.flipY), x.pixelStorei(x.UNPACK_PREMULTIPLY_ALPHA_WEBGL, ie.premultiplyAlpha), x.pixelStorei(x.UNPACK_ALIGNMENT, ie.unpackAlignment);
      const tt = x.getParameter(x.UNPACK_ROW_LENGTH), Et = x.getParameter(x.UNPACK_IMAGE_HEIGHT), wt = x.getParameter(x.UNPACK_SKIP_PIXELS), _n = x.getParameter(x.UNPACK_SKIP_ROWS), Qn = x.getParameter(x.UNPACK_SKIP_IMAGES), Pt = de.isCompressedTexture ? de.mipmaps[0] : de.image;
      x.pixelStorei(x.UNPACK_ROW_LENGTH, Pt.width), x.pixelStorei(x.UNPACK_IMAGE_HEIGHT, Pt.height), x.pixelStorei(x.UNPACK_SKIP_PIXELS, C.min.x), x.pixelStorei(x.UNPACK_SKIP_ROWS, C.min.y), x.pixelStorei(x.UNPACK_SKIP_IMAGES, C.min.z), de.isDataTexture || de.isData3DTexture ? x.texSubImage3D(qe, pe, Q.x, Q.y, Q.z, ze, $e, Ye, Ke, rt, Pt.data) : de.isCompressedArrayTexture ? (console.warn("THREE.WebGLRenderer.copyTextureToTexture3D: untested support for compressed srcTexture."), x.compressedTexSubImage3D(qe, pe, Q.x, Q.y, Q.z, ze, $e, Ye, Ke, Pt.data)) : x.texSubImage3D(qe, pe, Q.x, Q.y, Q.z, ze, $e, Ye, Ke, rt, Pt), x.pixelStorei(x.UNPACK_ROW_LENGTH, tt), x.pixelStorei(x.UNPACK_IMAGE_HEIGHT, Et), x.pixelStorei(x.UNPACK_SKIP_PIXELS, wt), x.pixelStorei(x.UNPACK_SKIP_ROWS, _n), x.pixelStorei(x.UNPACK_SKIP_IMAGES, Qn), pe === 0 && ie.generateMipmaps && x.generateMipmap(qe), $.unbindTexture();
    }, this.initTexture = function(C) {
      C.isCubeTexture ? me.setTextureCube(C, 0) : C.isData3DTexture ? me.setTexture3D(C, 0) : C.isDataArrayTexture || C.isCompressedArrayTexture ? me.setTexture2DArray(C, 0) : me.setTexture2D(C, 0), $.unbindTexture();
    }, this.resetState = function() {
      R = 0, P = 0, A = null, $.reset(), Ce.reset();
    }, typeof __THREE_DEVTOOLS__ < "u" && __THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe", { detail: this }));
  }
  get coordinateSystem() {
    return mi;
  }
  get physicallyCorrectLights() {
    return console.warn("THREE.WebGLRenderer: The property .physicallyCorrectLights has been removed. Set renderer.useLegacyLights instead."), !this.useLegacyLights;
  }
  set physicallyCorrectLights(e) {
    console.warn("THREE.WebGLRenderer: The property .physicallyCorrectLights has been removed. Set renderer.useLegacyLights instead."), this.useLegacyLights = !e;
  }
  get outputEncoding() {
    return console.warn("THREE.WebGLRenderer: Property .outputEncoding has been removed. Use .outputColorSpace instead."), this.outputColorSpace === Mt ? gs : jd;
  }
  set outputEncoding(e) {
    console.warn("THREE.WebGLRenderer: Property .outputEncoding has been removed. Use .outputColorSpace instead."), this.outputColorSpace = e === gs ? Mt : Kn;
  }
  get useLegacyLights() {
    return console.warn("THREE.WebGLRenderer: The property .useLegacyLights has been deprecated. Migrate your lighting according to the following guide: https://discourse.threejs.org/t/updates-to-lighting-in-three-js-r155/53733."), this._useLegacyLights;
  }
  set useLegacyLights(e) {
    console.warn("THREE.WebGLRenderer: The property .useLegacyLights has been deprecated. Migrate your lighting according to the following guide: https://discourse.threejs.org/t/updates-to-lighting-in-three-js-r155/53733."), this._useLegacyLights = e;
  }
}
class ww extends pp {
}
ww.prototype.isWebGL1Renderer = !0;
class Rw extends Kt {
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
class Cw {
  constructor(e, t) {
    this.isInterleavedBuffer = !0, this.array = e, this.stride = t, this.count = e !== void 0 ? e.length / t : 0, this.usage = Zl, this.updateRange = { offset: 0, count: -1 }, this.version = 0, this.uuid = ji();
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
    e.arrayBuffers === void 0 && (e.arrayBuffers = {}), this.array.buffer._uuid === void 0 && (this.array.buffer._uuid = ji()), e.arrayBuffers[this.array.buffer._uuid] === void 0 && (e.arrayBuffers[this.array.buffer._uuid] = this.array.slice(0).buffer);
    const t = new this.array.constructor(e.arrayBuffers[this.array.buffer._uuid]), i = new this.constructor(t, this.stride);
    return i.setUsage(this.usage), i;
  }
  onUpload(e) {
    return this.onUploadCallback = e, this;
  }
  toJSON(e) {
    return e.arrayBuffers === void 0 && (e.arrayBuffers = {}), this.array.buffer._uuid === void 0 && (this.array.buffer._uuid = ji()), e.arrayBuffers[this.array.buffer._uuid] === void 0 && (e.arrayBuffers[this.array.buffer._uuid] = Array.from(new Uint32Array(this.array.buffer))), {
      uuid: this.uuid,
      buffer: this.array.buffer._uuid,
      type: this.array.constructor.name,
      stride: this.stride
    };
  }
}
const Jt = /* @__PURE__ */ new H();
class eo {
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
      Jt.fromBufferAttribute(this, t), Jt.applyMatrix4(e), this.setXYZ(t, Jt.x, Jt.y, Jt.z);
    return this;
  }
  applyNormalMatrix(e) {
    for (let t = 0, i = this.count; t < i; t++)
      Jt.fromBufferAttribute(this, t), Jt.applyNormalMatrix(e), this.setXYZ(t, Jt.x, Jt.y, Jt.z);
    return this;
  }
  transformDirection(e) {
    for (let t = 0, i = this.count; t < i; t++)
      Jt.fromBufferAttribute(this, t), Jt.transformDirection(e), this.setXYZ(t, Jt.x, Jt.y, Jt.z);
    return this;
  }
  setX(e, t) {
    return this.normalized && (t = gt(t, this.array)), this.data.array[e * this.data.stride + this.offset] = t, this;
  }
  setY(e, t) {
    return this.normalized && (t = gt(t, this.array)), this.data.array[e * this.data.stride + this.offset + 1] = t, this;
  }
  setZ(e, t) {
    return this.normalized && (t = gt(t, this.array)), this.data.array[e * this.data.stride + this.offset + 2] = t, this;
  }
  setW(e, t) {
    return this.normalized && (t = gt(t, this.array)), this.data.array[e * this.data.stride + this.offset + 3] = t, this;
  }
  getX(e) {
    let t = this.data.array[e * this.data.stride + this.offset];
    return this.normalized && (t = di(t, this.array)), t;
  }
  getY(e) {
    let t = this.data.array[e * this.data.stride + this.offset + 1];
    return this.normalized && (t = di(t, this.array)), t;
  }
  getZ(e) {
    let t = this.data.array[e * this.data.stride + this.offset + 2];
    return this.normalized && (t = di(t, this.array)), t;
  }
  getW(e) {
    let t = this.data.array[e * this.data.stride + this.offset + 3];
    return this.normalized && (t = di(t, this.array)), t;
  }
  setXY(e, t, i) {
    return e = e * this.data.stride + this.offset, this.normalized && (t = gt(t, this.array), i = gt(i, this.array)), this.data.array[e + 0] = t, this.data.array[e + 1] = i, this;
  }
  setXYZ(e, t, i, s) {
    return e = e * this.data.stride + this.offset, this.normalized && (t = gt(t, this.array), i = gt(i, this.array), s = gt(s, this.array)), this.data.array[e + 0] = t, this.data.array[e + 1] = i, this.data.array[e + 2] = s, this;
  }
  setXYZW(e, t, i, s, r) {
    return e = e * this.data.stride + this.offset, this.normalized && (t = gt(t, this.array), i = gt(i, this.array), s = gt(s, this.array), r = gt(r, this.array)), this.data.array[e + 0] = t, this.data.array[e + 1] = i, this.data.array[e + 2] = s, this.data.array[e + 3] = r, this;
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
      return new Nn(new this.array.constructor(t), this.itemSize, this.normalized);
    } else
      return e.interleavedBuffers === void 0 && (e.interleavedBuffers = {}), e.interleavedBuffers[this.data.uuid] === void 0 && (e.interleavedBuffers[this.data.uuid] = this.data.clone(e)), new eo(e.interleavedBuffers[this.data.uuid], this.itemSize, this.offset, this.normalized);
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
class mp extends ur {
  constructor(e) {
    super(), this.isSpriteMaterial = !0, this.type = "SpriteMaterial", this.color = new ct(16777215), this.map = null, this.alphaMap = null, this.rotation = 0, this.sizeAttenuation = !0, this.transparent = !0, this.fog = !0, this.setValues(e);
  }
  copy(e) {
    return super.copy(e), this.color.copy(e.color), this.map = e.map, this.alphaMap = e.alphaMap, this.rotation = e.rotation, this.sizeAttenuation = e.sizeAttenuation, this.fog = e.fog, this;
  }
}
let Bs;
const Sr = /* @__PURE__ */ new H(), zs = /* @__PURE__ */ new H(), Hs = /* @__PURE__ */ new H(), Gs = /* @__PURE__ */ new We(), Er = /* @__PURE__ */ new We(), gp = /* @__PURE__ */ new Ct(), Aa = /* @__PURE__ */ new H(), Tr = /* @__PURE__ */ new H(), wa = /* @__PURE__ */ new H(), $f = /* @__PURE__ */ new We(), El = /* @__PURE__ */ new We(), qf = /* @__PURE__ */ new We();
class Pw extends Kt {
  constructor(e) {
    if (super(), this.isSprite = !0, this.type = "Sprite", Bs === void 0) {
      Bs = new Ri();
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
      ]), i = new Cw(t, 5);
      Bs.setIndex([0, 1, 2, 0, 2, 3]), Bs.setAttribute("position", new eo(i, 3, 0, !1)), Bs.setAttribute("uv", new eo(i, 2, 3, !1));
    }
    this.geometry = Bs, this.material = e !== void 0 ? e : new mp(), this.center = new We(0.5, 0.5);
  }
  raycast(e, t) {
    e.camera === null && console.error('THREE.Sprite: "Raycaster.camera" needs to be set in order to raycast against sprites.'), zs.setFromMatrixScale(this.matrixWorld), gp.copy(e.camera.matrixWorld), this.modelViewMatrix.multiplyMatrices(e.camera.matrixWorldInverse, this.matrixWorld), Hs.setFromMatrixPosition(this.modelViewMatrix), e.camera.isPerspectiveCamera && this.material.sizeAttenuation === !1 && zs.multiplyScalar(-Hs.z);
    const i = this.material.rotation;
    let s, r;
    i !== 0 && (r = Math.cos(i), s = Math.sin(i));
    const o = this.center;
    Ra(Aa.set(-0.5, -0.5, 0), Hs, o, zs, s, r), Ra(Tr.set(0.5, -0.5, 0), Hs, o, zs, s, r), Ra(wa.set(0.5, 0.5, 0), Hs, o, zs, s, r), $f.set(0, 0), El.set(1, 0), qf.set(1, 1);
    let a = e.ray.intersectTriangle(Aa, Tr, wa, !1, Sr);
    if (a === null && (Ra(Tr.set(-0.5, 0.5, 0), Hs, o, zs, s, r), El.set(0, 1), a = e.ray.intersectTriangle(Aa, wa, Tr, !1, Sr), a === null))
      return;
    const l = e.ray.origin.distanceTo(Sr);
    l < e.near || l > e.far || t.push({
      distance: l,
      point: Sr.clone(),
      uv: Sn.getInterpolation(Sr, Aa, Tr, wa, $f, El, qf, new We()),
      face: null,
      object: this
    });
  }
  copy(e, t) {
    return super.copy(e, t), e.center !== void 0 && this.center.copy(e.center), this.material = e.material, this;
  }
}
function Ra(n, e, t, i, s, r) {
  Gs.subVectors(n, t).addScalar(0.5).multiply(i), s !== void 0 ? (Er.x = r * Gs.x - s * Gs.y, Er.y = s * Gs.x + r * Gs.y) : Er.copy(Gs), n.copy(e), n.x += Er.x, n.y += Er.y, n.applyMatrix4(gp);
}
class Ba extends Yt {
  constructor(e, t, i, s, r, o, a, l, c) {
    super(e, t, i, s, r, o, a, l, c), this.isCanvasTexture = !0, this.needsUpdate = !0;
  }
}
class qr extends ur {
  constructor(e) {
    super(), this.isMeshStandardMaterial = !0, this.defines = { STANDARD: "" }, this.type = "MeshStandardMaterial", this.color = new ct(16777215), this.roughness = 1, this.metalness = 0, this.map = null, this.lightMap = null, this.lightMapIntensity = 1, this.aoMap = null, this.aoMapIntensity = 1, this.emissive = new ct(0), this.emissiveIntensity = 1, this.emissiveMap = null, this.bumpMap = null, this.bumpScale = 1, this.normalMap = null, this.normalMapType = Xd, this.normalScale = new We(1, 1), this.displacementMap = null, this.displacementScale = 1, this.displacementBias = 0, this.roughnessMap = null, this.metalnessMap = null, this.alphaMap = null, this.envMap = null, this.envMapIntensity = 1, this.wireframe = !1, this.wireframeLinewidth = 1, this.wireframeLinecap = "round", this.wireframeLinejoin = "round", this.flatShading = !1, this.fog = !0, this.setValues(e);
  }
  copy(e) {
    return super.copy(e), this.defines = { STANDARD: "" }, this.color.copy(e.color), this.roughness = e.roughness, this.metalness = e.metalness, this.map = e.map, this.lightMap = e.lightMap, this.lightMapIntensity = e.lightMapIntensity, this.aoMap = e.aoMap, this.aoMapIntensity = e.aoMapIntensity, this.emissive.copy(e.emissive), this.emissiveMap = e.emissiveMap, this.emissiveIntensity = e.emissiveIntensity, this.bumpMap = e.bumpMap, this.bumpScale = e.bumpScale, this.normalMap = e.normalMap, this.normalMapType = e.normalMapType, this.normalScale.copy(e.normalScale), this.displacementMap = e.displacementMap, this.displacementScale = e.displacementScale, this.displacementBias = e.displacementBias, this.roughnessMap = e.roughnessMap, this.metalnessMap = e.metalnessMap, this.alphaMap = e.alphaMap, this.envMap = e.envMap, this.envMapIntensity = e.envMapIntensity, this.wireframe = e.wireframe, this.wireframeLinewidth = e.wireframeLinewidth, this.wireframeLinecap = e.wireframeLinecap, this.wireframeLinejoin = e.wireframeLinejoin, this.flatShading = e.flatShading, this.fog = e.fog, this;
  }
}
class _p extends Kt {
  constructor(e, t = 1) {
    super(), this.isLight = !0, this.type = "Light", this.color = new ct(e), this.intensity = t;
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
const Tl = /* @__PURE__ */ new Ct(), Yf = /* @__PURE__ */ new H(), Kf = /* @__PURE__ */ new H();
class Lw {
  constructor(e) {
    this.camera = e, this.bias = 0, this.normalBias = 0, this.radius = 1, this.blurSamples = 8, this.mapSize = new We(512, 512), this.map = null, this.mapPass = null, this.matrix = new Ct(), this.autoUpdate = !0, this.needsUpdate = !1, this._frustum = new Rc(), this._frameExtents = new We(1, 1), this._viewportCount = 1, this._viewports = [
      new bt(0, 0, 1, 1)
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
    Yf.setFromMatrixPosition(e.matrixWorld), t.position.copy(Yf), Kf.setFromMatrixPosition(e.target.matrixWorld), t.lookAt(Kf), t.updateMatrixWorld(), Tl.multiplyMatrices(t.projectionMatrix, t.matrixWorldInverse), this._frustum.setFromProjectionMatrix(Tl), i.set(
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
    ), i.multiply(Tl);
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
const Zf = /* @__PURE__ */ new Ct(), Ar = /* @__PURE__ */ new H(), Al = /* @__PURE__ */ new H();
class Dw extends Lw {
  constructor() {
    super(new hn(90, 1, 0.5, 500)), this.isPointLightShadow = !0, this._frameExtents = new We(4, 2), this._viewportCount = 6, this._viewports = [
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
      new bt(2, 1, 1, 1),
      // negative X
      new bt(0, 1, 1, 1),
      // positive Z
      new bt(3, 1, 1, 1),
      // negative Z
      new bt(1, 1, 1, 1),
      // positive Y
      new bt(3, 0, 1, 1),
      // negative Y
      new bt(1, 0, 1, 1)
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
    r !== i.far && (i.far = r, i.updateProjectionMatrix()), Ar.setFromMatrixPosition(e.matrixWorld), i.position.copy(Ar), Al.copy(i.position), Al.add(this._cubeDirections[t]), i.up.copy(this._cubeUps[t]), i.lookAt(Al), i.updateMatrixWorld(), s.makeTranslation(-Ar.x, -Ar.y, -Ar.z), Zf.multiplyMatrices(i.projectionMatrix, i.matrixWorldInverse), this._frustum.setFromProjectionMatrix(Zf);
  }
}
class Iw extends _p {
  constructor(e, t, i = 0, s = 2) {
    super(e, t), this.isPointLight = !0, this.type = "PointLight", this.distance = i, this.decay = s, this.shadow = new Dw();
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
class Uw extends _p {
  constructor(e, t) {
    super(e, t), this.isAmbientLight = !0, this.type = "AmbientLight";
  }
}
class vp {
  constructor(e = !0) {
    this.autoStart = e, this.startTime = 0, this.oldTime = 0, this.elapsedTime = 0, this.running = !1;
  }
  start() {
    this.startTime = Jf(), this.oldTime = this.startTime, this.elapsedTime = 0, this.running = !0;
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
      const t = Jf();
      e = (t - this.oldTime) / 1e3, this.oldTime = t, this.elapsedTime += e;
    }
    return e;
  }
}
function Jf() {
  return (typeof performance > "u" ? Date : performance).now();
}
class Qf {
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
    return this.radius = Math.sqrt(e * e + t * t + i * i), this.radius === 0 ? (this.theta = 0, this.phi = 0) : (this.theta = Math.atan2(e, i), this.phi = Math.acos(sn(t / this.radius, -1, 1))), this;
  }
  clone() {
    return new this.constructor().copy(this);
  }
}
typeof __THREE_DEVTOOLS__ < "u" && __THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("register", { detail: {
  revision: Tc
} }));
typeof window < "u" && (window.__THREE__ ? console.warn("WARNING: Multiple instances of Three.js being imported.") : window.__THREE__ = Tc);
function Lc(n, e, t, i, s, r, o, a) {
  const l = (A, G, S, w) => [
    new We(A / o, 1 - w / a),
    new We(S / o, 1 - w / a),
    new We(S / o, 1 - G / a),
    new We(A / o, 1 - G / a)
  ], c = l(e + r, t, e + i + r, t + r), u = l(e + i + r, t, e + i * 2 + r, t + r), f = l(e, t + r, e + r, t + r + s), h = l(e + r, t + r, e + i + r, t + r + s), m = l(e + i + r, t + r, e + i + r * 2, t + s + r), v = l(e + i + r * 2, t + r, e + i * 2 + r * 2, t + s + r), _ = n.attributes.uv, d = [m[3], m[2], m[0], m[1]], p = [f[3], f[2], f[0], f[1]], y = [c[3], c[2], c[0], c[1]], g = [u[0], u[1], u[3], u[2]], T = [h[3], h[2], h[0], h[1]], R = [v[3], v[2], v[0], v[1]], P = [];
  for (const A of [d, p, y, g, T, R])
    for (const G of A)
      P.push(G.x, G.y);
  _.set(new Float32Array(P)), _.needsUpdate = !0;
}
function yn(n, e, t, i, s, r) {
  Lc(n, e, t, i, s, r, 64, 64);
}
function nc(n, e, t, i, s, r) {
  Lc(n, e, t, i, s, r, 64, 32);
}
class Ui extends Ht {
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
class xp extends Ht {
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
    }), this.layer1Material = new qr({
      side: Yn
    }), this.layer2Material = new qr({
      side: En,
      transparent: !0,
      alphaTest: 1e-5
    }), this.layer1MaterialBiased = this.layer1Material.clone(), this.layer1MaterialBiased.polygonOffset = !0, this.layer1MaterialBiased.polygonOffsetFactor = 1, this.layer1MaterialBiased.polygonOffsetUnits = 1, this.layer2MaterialBiased = this.layer2Material.clone(), this.layer2MaterialBiased.polygonOffset = !0, this.layer2MaterialBiased.polygonOffsetFactor = 1, this.layer2MaterialBiased.polygonOffsetUnits = 1;
    const e = new Rt(8, 8, 8);
    yn(e, 0, 0, 8, 8, 8);
    const t = new xt(e, this.layer1Material), i = new Rt(9, 9, 9);
    yn(i, 32, 0, 8, 8, 8);
    const s = new xt(i, this.layer2Material);
    this.head = new Ui(t, s), this.head.name = "head", this.head.add(t, s), t.position.y = 4, s.position.y = 4, this.add(this.head);
    const r = new Rt(8, 12, 4);
    yn(r, 16, 16, 8, 12, 4);
    const o = new xt(r, this.layer1Material), a = new Rt(8.5, 12.5, 4.5);
    yn(a, 16, 32, 8, 12, 4);
    const l = new xt(a, this.layer2Material);
    this.body = new Ui(o, l), this.body.name = "body", this.body.add(o, l), this.body.position.y = -6, this.add(this.body);
    const c = new Rt(), u = new xt(c, this.layer1MaterialBiased);
    this.modelListeners.push(() => {
      u.scale.x = this.slim ? 3 : 4, u.scale.y = 12, u.scale.z = 4, yn(c, 40, 16, this.slim ? 3 : 4, 12, 4);
    });
    const f = new Rt(), h = new xt(f, this.layer2MaterialBiased);
    this.modelListeners.push(() => {
      h.scale.x = this.slim ? 3.5 : 4.5, h.scale.y = 12.5, h.scale.z = 4.5, yn(f, 40, 32, this.slim ? 3 : 4, 12, 4);
    });
    const m = new Ht();
    m.add(u, h), this.modelListeners.push(() => {
      m.position.x = this.slim ? -0.5 : -1;
    }), m.position.y = -4, this.rightArm = new Ui(u, h), this.rightArm.name = "rightArm", this.rightArm.add(m), this.rightArm.position.x = -5, this.rightArm.position.y = -2, this.add(this.rightArm);
    const v = new Rt(), _ = new xt(v, this.layer1MaterialBiased);
    this.modelListeners.push(() => {
      _.scale.x = this.slim ? 3 : 4, _.scale.y = 12, _.scale.z = 4, yn(v, 32, 48, this.slim ? 3 : 4, 12, 4);
    });
    const d = new Rt(), p = new xt(d, this.layer2MaterialBiased);
    this.modelListeners.push(() => {
      p.scale.x = this.slim ? 3.5 : 4.5, p.scale.y = 12.5, p.scale.z = 4.5, yn(d, 48, 48, this.slim ? 3 : 4, 12, 4);
    });
    const y = new Ht();
    y.add(_, p), this.modelListeners.push(() => {
      y.position.x = this.slim ? 0.5 : 1;
    }), y.position.y = -4, this.leftArm = new Ui(_, p), this.leftArm.name = "leftArm", this.leftArm.add(y), this.leftArm.position.x = 5, this.leftArm.position.y = -2, this.add(this.leftArm);
    const g = new Rt(4, 12, 4);
    yn(g, 0, 16, 4, 12, 4);
    const T = new xt(g, this.layer1MaterialBiased), R = new Rt(4.5, 12.5, 4.5);
    yn(R, 0, 32, 4, 12, 4);
    const P = new xt(R, this.layer2MaterialBiased), A = new Ht();
    A.add(T, P), A.position.y = -6, this.rightLeg = new Ui(T, P), this.rightLeg.name = "rightLeg", this.rightLeg.add(A), this.rightLeg.position.x = -1.9, this.rightLeg.position.y = -12, this.rightLeg.position.z = -0.1, this.add(this.rightLeg);
    const G = new Rt(4, 12, 4);
    yn(G, 16, 48, 4, 12, 4);
    const S = new xt(G, this.layer1MaterialBiased), w = new Rt(4.5, 12.5, 4.5);
    yn(w, 0, 48, 4, 12, 4);
    const j = new xt(w, this.layer2MaterialBiased), Y = new Ht();
    Y.add(S, j), Y.position.y = -6, this.leftLeg = new Ui(S, j), this.leftLeg.name = "leftLeg", this.leftLeg.add(Y), this.leftLeg.position.x = 1.9, this.leftLeg.position.y = -12, this.leftLeg.position.z = -0.1, this.add(this.leftLeg), this.modelType = "default";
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
    return this.children.filter((e) => e instanceof Ui);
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
class yp extends Ht {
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
    }), this.material = new qr({
      side: En,
      transparent: !0,
      alphaTest: 1e-5
    });
    const e = new Rt(10, 16, 1);
    nc(e, 0, 0, 10, 16, 1), this.cape = new xt(e, this.material), this.cape.position.y = -8, this.cape.position.z = 0.5, this.add(this.cape);
  }
  get map() {
    return this.material.map;
  }
  set map(e) {
    this.material.map = e, this.material.needsUpdate = !0;
  }
}
class Mp extends Ht {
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
    }), this.material = new qr({
      side: En,
      transparent: !0,
      alphaTest: 1e-5
    });
    const e = new Rt(12, 22, 4);
    nc(e, 22, 0, 10, 20, 2);
    const t = new xt(e, this.material);
    t.position.x = -5, t.position.y = -10, t.position.z = -1, this.leftWing = new Ht(), this.leftWing.add(t), this.add(this.leftWing);
    const i = new Rt(12, 22, 4);
    nc(i, 22, 0, 10, 20, 2);
    const s = new xt(i, this.material);
    s.scale.x = -1, s.position.x = 5, s.position.y = -10, s.position.z = -1, this.rightWing = new Ht(), this.rightWing.add(s), this.add(this.rightWing), this.leftWing.position.x = 5, this.leftWing.rotation.x = 0.2617994, this.resetJoints();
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
class bp extends Ht {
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
    }), this.material = new qr({
      side: Yn
    });
    const e = new Rt(8, 8, 4 / 3);
    Lc(e, 0, 0, 6, 6, 1, 14, 7), this.rightEar = new xt(e, this.material), this.rightEar.name = "rightEar", this.rightEar.position.x = -6, this.add(this.rightEar), this.leftEar = new xt(e, this.material), this.leftEar.name = "leftEar", this.leftEar.position.x = 6, this.add(this.leftEar);
  }
  get map() {
    return this.material.map;
  }
  set map(e) {
    this.material.map = e, this.material.needsUpdate = !0;
  }
}
const eh = 10.8 * Math.PI / 180;
class Sp extends Ht {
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
    }), this.skin = new xp(), this.skin.name = "skin", this.skin.position.y = 8, this.add(this.skin), this.cape = new yp(), this.cape.name = "cape", this.cape.position.y = 8, this.cape.position.z = -2, this.cape.rotation.x = eh, this.cape.rotation.y = Math.PI, this.add(this.cape), this.elytra = new Mp(), this.elytra.name = "elytra", this.elytra.position.y = 8, this.elytra.position.z = -2, this.elytra.visible = !1, this.add(this.elytra), this.ears = new bp(), this.ears.name = "ears", this.ears.position.y = 10, this.ears.position.z = 2 / 3, this.ears.visible = !1, this.skin.head.add(this.ears);
  }
  get backEquipment() {
    return this.cape.visible ? "cape" : this.elytra.visible ? "elytra" : null;
  }
  set backEquipment(e) {
    this.cape.visible = e === "cape", this.elytra.visible = e === "elytra";
  }
  resetJoints() {
    this.skin.resetJoints(), this.cape.rotation.x = eh, this.cape.position.y = 8, this.cape.position.z = -2, this.elytra.position.y = 8, this.elytra.position.z = -2, this.elytra.rotation.x = 0, this.elytra.resetJoints();
  }
}
function Ca(n) {
  return n instanceof HTMLImageElement || n instanceof HTMLVideoElement || n instanceof HTMLCanvasElement || typeof ImageBitmap < "u" && n instanceof ImageBitmap || typeof OffscreenCanvas < "u" && n instanceof OffscreenCanvas;
}
function ic(n, e, t, i, s) {
  const r = n.getImageData(e, t, i, s);
  for (let o = 0; o < i; o++)
    for (let a = 0; a < s; a++) {
      const l = (o + a * i) * 4;
      if (r.data[l + 3] !== 255)
        return !0;
    }
  return !1;
}
function Mo(n) {
  return n / 64;
}
function th(n, e, t) {
  if (t) {
    if (ic(n, 0, 0, e, e))
      return;
  } else if (ic(n, 0, 0, e, e / 2))
    return;
  const i = Mo(e), s = (r, o, a, l) => n.clearRect(r * i, o * i, a * i, l * i);
  s(40, 0, 8, 8), s(48, 0, 8, 8), s(32, 8, 8, 8), s(40, 8, 8, 8), s(48, 8, 8, 8), s(56, 8, 8, 8), t && (s(4, 32, 4, 4), s(8, 32, 4, 4), s(0, 36, 4, 12), s(4, 36, 4, 12), s(8, 36, 4, 12), s(12, 36, 4, 12), s(20, 32, 8, 4), s(28, 32, 8, 4), s(16, 36, 4, 12), s(20, 36, 8, 12), s(28, 36, 4, 12), s(32, 36, 8, 12), s(44, 32, 4, 4), s(48, 32, 4, 4), s(40, 36, 4, 12), s(44, 36, 4, 12), s(48, 36, 4, 12), s(52, 36, 12, 12), s(4, 48, 4, 4), s(8, 48, 4, 4), s(0, 52, 4, 12), s(4, 52, 4, 12), s(8, 52, 4, 12), s(12, 52, 4, 12), s(52, 48, 4, 4), s(56, 48, 4, 4), s(48, 52, 4, 12), s(52, 52, 4, 12), s(56, 52, 4, 12), s(60, 52, 4, 12));
}
function Ow(n, e) {
  n.save(), n.scale(-1, 1);
  const t = Mo(e), i = (s, r, o, a, l, c) => n.drawImage(n.canvas, s * t, r * t, o * t, a * t, -l * t, c * t, -o * t, a * t);
  i(4, 16, 4, 4, 20, 48), i(8, 16, 4, 4, 24, 48), i(0, 20, 4, 12, 24, 52), i(4, 20, 4, 12, 20, 52), i(8, 20, 4, 12, 16, 52), i(12, 20, 4, 12, 28, 52), i(44, 16, 4, 4, 36, 48), i(48, 16, 4, 4, 40, 48), i(40, 20, 4, 12, 40, 52), i(44, 20, 4, 12, 36, 52), i(48, 20, 4, 12, 32, 52), i(52, 20, 4, 12, 44, 52), n.restore();
}
function Nw(n, e) {
  let t = !1;
  if (e.width !== e.height)
    if (e.width === 2 * e.height)
      t = !0;
    else
      throw new Error(`Bad skin size: ${e.width}x${e.height}`);
  const i = n.getContext("2d", { willReadFrequently: !0 });
  if (t) {
    const s = e.width;
    n.width = s, n.height = s, i.clearRect(0, 0, s, s), i.drawImage(e, 0, 0, s, s / 2), Ow(i, s), th(i, n.width, !1);
  } else
    n.width = e.width, n.height = e.height, i.clearRect(0, 0, e.width, e.height), i.drawImage(e, 0, 0, n.width, n.height), th(i, n.width, !0);
}
function Fw(n) {
  if (n.width === 2 * n.height)
    return n.width / 64;
  if (n.width * 17 === n.height * 22)
    return n.width / 22;
  if (n.width * 11 === n.height * 23)
    return n.width / 46;
  throw new Error(`Bad cape size: ${n.width}x${n.height}`);
}
function kw(n, e) {
  const t = Fw(e);
  n.width = 64 * t, n.height = 32 * t;
  const i = n.getContext("2d", { willReadFrequently: !0 });
  i.clearRect(0, 0, n.width, n.height), i.drawImage(e, 0, 0, e.width, e.height);
}
function Bw(n, e, t, i, s) {
  const r = n.getImageData(e, t, i, s);
  for (let o = 0; o < i; o++)
    for (let a = 0; a < s; a++) {
      const l = (o + a * i) * 4;
      if (!(r.data[l + 0] === 0 && r.data[l + 1] === 0 && r.data[l + 2] === 0 && r.data[l + 3] === 255))
        return !1;
    }
  return !0;
}
function zw(n, e, t, i, s) {
  const r = n.getImageData(e, t, i, s);
  for (let o = 0; o < i; o++)
    for (let a = 0; a < s; a++) {
      const l = (o + a * i) * 4;
      if (!(r.data[l + 0] === 255 && r.data[l + 1] === 255 && r.data[l + 2] === 255 && r.data[l + 3] === 255))
        return !1;
    }
  return !0;
}
function Hw(n) {
  const e = Mo(n.width), t = n.getContext("2d", { willReadFrequently: !0 }), i = (a, l, c, u) => ic(t, a * e, l * e, c * e, u * e), s = (a, l, c, u) => Bw(t, a * e, l * e, c * e, u * e), r = (a, l, c, u) => zw(t, a * e, l * e, c * e, u * e);
  return i(50, 16, 2, 4) || i(54, 20, 2, 12) || i(42, 48, 2, 4) || i(46, 52, 2, 12) || s(50, 16, 2, 4) && s(54, 20, 2, 12) && s(42, 48, 2, 4) && s(46, 52, 2, 12) || r(50, 16, 2, 4) && r(54, 20, 2, 12) && r(42, 48, 2, 4) && r(46, 52, 2, 12) ? "slim" : "default";
}
function Gw(n) {
  if (n.width === n.height * 2 && n.height % 7 === 0)
    return n.height / 7;
  throw new Error(`Bad ears size: ${n.width}x${n.height}`);
}
function Vw(n, e) {
  const t = Gw(e);
  n.width = 14 * t, n.height = 7 * t;
  const i = n.getContext("2d", { willReadFrequently: !0 });
  i.clearRect(0, 0, n.width, n.height), i.drawImage(e, 0, 0, e.width, e.height);
}
function nh(n, e) {
  if (e.width !== e.height && e.width !== 2 * e.height)
    throw new Error(`Bad skin size: ${e.width}x${e.height}`);
  const t = Mo(e.width), i = 14 * t, s = 7 * t;
  n.width = i, n.height = s;
  const r = n.getContext("2d", { willReadFrequently: !0 });
  r.clearRect(0, 0, i, s), r.drawImage(e, 24 * t, 0, i, s, 0, 0, i, s);
}
async function Pa(n) {
  const e = document.createElement("img");
  return new Promise((t, i) => {
    e.onload = () => t(e), e.onerror = i, e.crossOrigin = "anonymous", typeof n == "string" ? e.src = n : (n.crossOrigin !== void 0 && (e.crossOrigin = n.crossOrigin), n.referrerPolicy !== void 0 && (e.referrerPolicy = n.referrerPolicy), e.src = n.src);
  });
}
const ih = { type: "change" }, wl = { type: "start" }, sh = { type: "end" }, La = new Zd(), rh = new Fi(), Ww = Math.cos(70 * yS.DEG2RAD);
class jw extends vs {
  constructor(e, t) {
    super(), this.object = e, this.domElement = t, this.domElement.style.touchAction = "none", this.enabled = !0, this.target = new H(), this.minDistance = 0, this.maxDistance = 1 / 0, this.minZoom = 0, this.maxZoom = 1 / 0, this.minPolarAngle = 0, this.maxPolarAngle = Math.PI, this.minAzimuthAngle = -1 / 0, this.maxAzimuthAngle = 1 / 0, this.enableDamping = !1, this.dampingFactor = 0.05, this.enableZoom = !0, this.zoomSpeed = 1, this.enableRotate = !0, this.rotateSpeed = 1, this.enablePan = !0, this.panSpeed = 1, this.screenSpacePanning = !0, this.keyPanSpeed = 7, this.zoomToCursor = !1, this.autoRotate = !1, this.autoRotateSpeed = 2, this.keys = { LEFT: "ArrowLeft", UP: "ArrowUp", RIGHT: "ArrowRight", BOTTOM: "ArrowDown" }, this.mouseButtons = { LEFT: Ms.ROTATE, MIDDLE: Ms.DOLLY, RIGHT: Ms.PAN }, this.touches = { ONE: bs.ROTATE, TWO: bs.DOLLY_PAN }, this.target0 = this.target.clone(), this.position0 = this.object.position.clone(), this.zoom0 = this.object.zoom, this._domElementKeyEvents = null, this.getPolarAngle = function() {
      return a.phi;
    }, this.getAzimuthalAngle = function() {
      return a.theta;
    }, this.getDistance = function() {
      return this.object.position.distanceTo(this.target);
    }, this.listenToKeyEvents = function(I) {
      I.addEventListener("keydown", M), this._domElementKeyEvents = I;
    }, this.stopListenToKeyEvents = function() {
      this._domElementKeyEvents.removeEventListener("keydown", M), this._domElementKeyEvents = null;
    }, this.saveState = function() {
      i.target0.copy(i.target), i.position0.copy(i.object.position), i.zoom0 = i.object.zoom;
    }, this.reset = function() {
      i.target.copy(i.target0), i.object.position.copy(i.position0), i.object.zoom = i.zoom0, i.object.updateProjectionMatrix(), i.dispatchEvent(ih), i.update(), r = s.NONE;
    }, this.update = (function() {
      const I = new H(), xe = new Tn().setFromUnitVectors(e.up, new H(0, 1, 0)), De = xe.clone().invert(), Ee = new H(), Ce = new Tn(), Xe = new H(), et = 2 * Math.PI;
      return function(Oe = null) {
        const ae = i.object.position;
        I.copy(ae).sub(i.target), I.applyQuaternion(xe), a.setFromVector3(I), i.autoRotate && r === s.NONE && j(S(Oe)), i.enableDamping ? (a.theta += l.theta * i.dampingFactor, a.phi += l.phi * i.dampingFactor) : (a.theta += l.theta, a.phi += l.phi);
        let Te = i.minAzimuthAngle, Le = i.maxAzimuthAngle;
        isFinite(Te) && isFinite(Le) && (Te < -Math.PI ? Te += et : Te > Math.PI && (Te -= et), Le < -Math.PI ? Le += et : Le > Math.PI && (Le -= et), Te <= Le ? a.theta = Math.max(Te, Math.min(Le, a.theta)) : a.theta = a.theta > (Te + Le) / 2 ? Math.max(Te, a.theta) : Math.min(Le, a.theta)), a.phi = Math.max(i.minPolarAngle, Math.min(i.maxPolarAngle, a.phi)), a.makeSafe(), i.enableDamping === !0 ? i.target.addScaledVector(u, i.dampingFactor) : i.target.add(u), i.zoomToCursor && P || i.object.isOrthographicCamera ? a.radius = ge(a.radius) : a.radius = ge(a.radius * c), I.setFromSpherical(a), I.applyQuaternion(De), ae.copy(i.target).add(I), i.object.lookAt(i.target), i.enableDamping === !0 ? (l.theta *= 1 - i.dampingFactor, l.phi *= 1 - i.dampingFactor, u.multiplyScalar(1 - i.dampingFactor)) : (l.set(0, 0, 0), u.set(0, 0, 0));
        let it = !1;
        if (i.zoomToCursor && P) {
          let lt = null;
          if (i.object.isPerspectiveCamera) {
            const ft = I.length();
            lt = ge(ft * c);
            const fe = ft - lt;
            i.object.position.addScaledVector(T, fe), i.object.updateMatrixWorld();
          } else if (i.object.isOrthographicCamera) {
            const ft = new H(R.x, R.y, 0);
            ft.unproject(i.object), i.object.zoom = Math.max(i.minZoom, Math.min(i.maxZoom, i.object.zoom / c)), i.object.updateProjectionMatrix(), it = !0;
            const fe = new H(R.x, R.y, 0);
            fe.unproject(i.object), i.object.position.sub(fe).add(ft), i.object.updateMatrixWorld(), lt = I.length();
          } else
            console.warn("WARNING: OrbitControls.js encountered an unknown camera type - zoom to cursor disabled."), i.zoomToCursor = !1;
          lt !== null && (this.screenSpacePanning ? i.target.set(0, 0, -1).transformDirection(i.object.matrix).multiplyScalar(lt).add(i.object.position) : (La.origin.copy(i.object.position), La.direction.set(0, 0, -1).transformDirection(i.object.matrix), Math.abs(i.object.up.dot(La.direction)) < Ww ? e.lookAt(i.target) : (rh.setFromNormalAndCoplanarPoint(i.object.up, i.target), La.intersectPlane(rh, i.target))));
        } else i.object.isOrthographicCamera && (i.object.zoom = Math.max(i.minZoom, Math.min(i.maxZoom, i.object.zoom / c)), i.object.updateProjectionMatrix(), it = !0);
        return c = 1, P = !1, it || Ee.distanceToSquared(i.object.position) > o || 8 * (1 - Ce.dot(i.object.quaternion)) > o || Xe.distanceToSquared(i.target) > 0 ? (i.dispatchEvent(ih), Ee.copy(i.object.position), Ce.copy(i.object.quaternion), Xe.copy(i.target), it = !1, !0) : !1;
      };
    })(), this.dispose = function() {
      i.domElement.removeEventListener("contextmenu", ue), i.domElement.removeEventListener("pointerdown", Me), i.domElement.removeEventListener("pointercancel", re), i.domElement.removeEventListener("wheel", E), i.domElement.removeEventListener("pointermove", me), i.domElement.removeEventListener("pointerup", re), i._domElementKeyEvents !== null && (i._domElementKeyEvents.removeEventListener("keydown", M), i._domElementKeyEvents = null);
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
    const o = 1e-6, a = new Qf(), l = new Qf();
    let c = 1;
    const u = new H(), f = new We(), h = new We(), m = new We(), v = new We(), _ = new We(), d = new We(), p = new We(), y = new We(), g = new We(), T = new H(), R = new We();
    let P = !1;
    const A = [], G = {};
    function S(I) {
      return I !== null ? 2 * Math.PI / 60 * i.autoRotateSpeed * I : 2 * Math.PI / 60 / 60 * i.autoRotateSpeed;
    }
    function w() {
      return Math.pow(0.95, i.zoomSpeed);
    }
    function j(I) {
      l.theta -= I;
    }
    function Y(I) {
      l.phi -= I;
    }
    const N = (function() {
      const I = new H();
      return function(De, Ee) {
        I.setFromMatrixColumn(Ee, 0), I.multiplyScalar(-De), u.add(I);
      };
    })(), V = (function() {
      const I = new H();
      return function(De, Ee) {
        i.screenSpacePanning === !0 ? I.setFromMatrixColumn(Ee, 1) : (I.setFromMatrixColumn(Ee, 0), I.crossVectors(i.object.up, I)), I.multiplyScalar(De), u.add(I);
      };
    })(), X = (function() {
      const I = new H();
      return function(De, Ee) {
        const Ce = i.domElement;
        if (i.object.isPerspectiveCamera) {
          const Xe = i.object.position;
          I.copy(Xe).sub(i.target);
          let et = I.length();
          et *= Math.tan(i.object.fov / 2 * Math.PI / 180), N(2 * De * et / Ce.clientHeight, i.object.matrix), V(2 * Ee * et / Ce.clientHeight, i.object.matrix);
        } else i.object.isOrthographicCamera ? (N(De * (i.object.right - i.object.left) / i.object.zoom / Ce.clientWidth, i.object.matrix), V(Ee * (i.object.top - i.object.bottom) / i.object.zoom / Ce.clientHeight, i.object.matrix)) : (console.warn("WARNING: OrbitControls.js encountered an unknown camera type - pan disabled."), i.enablePan = !1);
      };
    })();
    function le(I) {
      i.object.isPerspectiveCamera || i.object.isOrthographicCamera ? c /= I : (console.warn("WARNING: OrbitControls.js encountered an unknown camera type - dolly/zoom disabled."), i.enableZoom = !1);
    }
    function W(I) {
      i.object.isPerspectiveCamera || i.object.isOrthographicCamera ? c *= I : (console.warn("WARNING: OrbitControls.js encountered an unknown camera type - dolly/zoom disabled."), i.enableZoom = !1);
    }
    function K(I) {
      if (!i.zoomToCursor)
        return;
      P = !0;
      const xe = i.domElement.getBoundingClientRect(), De = I.clientX - xe.left, Ee = I.clientY - xe.top, Ce = xe.width, Xe = xe.height;
      R.x = De / Ce * 2 - 1, R.y = -(Ee / Xe) * 2 + 1, T.set(R.x, R.y, 1).unproject(i.object).sub(i.object.position).normalize();
    }
    function ge(I) {
      return Math.max(i.minDistance, Math.min(i.maxDistance, I));
    }
    function be(I) {
      f.set(I.clientX, I.clientY);
    }
    function q(I) {
      K(I), p.set(I.clientX, I.clientY);
    }
    function O(I) {
      v.set(I.clientX, I.clientY);
    }
    function te(I) {
      h.set(I.clientX, I.clientY), m.subVectors(h, f).multiplyScalar(i.rotateSpeed);
      const xe = i.domElement;
      j(2 * Math.PI * m.x / xe.clientHeight), Y(2 * Math.PI * m.y / xe.clientHeight), f.copy(h), i.update();
    }
    function ye(I) {
      y.set(I.clientX, I.clientY), g.subVectors(y, p), g.y > 0 ? le(w()) : g.y < 0 && W(w()), p.copy(y), i.update();
    }
    function Ae(I) {
      _.set(I.clientX, I.clientY), d.subVectors(_, v).multiplyScalar(i.panSpeed), X(d.x, d.y), v.copy(_), i.update();
    }
    function Ue(I) {
      K(I), I.deltaY < 0 ? W(w()) : I.deltaY > 0 && le(w()), i.update();
    }
    function B(I) {
      let xe = !1;
      switch (I.code) {
        case i.keys.UP:
          I.ctrlKey || I.metaKey || I.shiftKey ? Y(2 * Math.PI * i.rotateSpeed / i.domElement.clientHeight) : X(0, i.keyPanSpeed), xe = !0;
          break;
        case i.keys.BOTTOM:
          I.ctrlKey || I.metaKey || I.shiftKey ? Y(-2 * Math.PI * i.rotateSpeed / i.domElement.clientHeight) : X(0, -i.keyPanSpeed), xe = !0;
          break;
        case i.keys.LEFT:
          I.ctrlKey || I.metaKey || I.shiftKey ? j(2 * Math.PI * i.rotateSpeed / i.domElement.clientHeight) : X(i.keyPanSpeed, 0), xe = !0;
          break;
        case i.keys.RIGHT:
          I.ctrlKey || I.metaKey || I.shiftKey ? j(-2 * Math.PI * i.rotateSpeed / i.domElement.clientHeight) : X(-i.keyPanSpeed, 0), xe = !0;
          break;
      }
      xe && (I.preventDefault(), i.update());
    }
    function oe() {
      if (A.length === 1)
        f.set(A[0].pageX, A[0].pageY);
      else {
        const I = 0.5 * (A[0].pageX + A[1].pageX), xe = 0.5 * (A[0].pageY + A[1].pageY);
        f.set(I, xe);
      }
    }
    function ce() {
      if (A.length === 1)
        v.set(A[0].pageX, A[0].pageY);
      else {
        const I = 0.5 * (A[0].pageX + A[1].pageX), xe = 0.5 * (A[0].pageY + A[1].pageY);
        v.set(I, xe);
      }
    }
    function we() {
      const I = A[0].pageX - A[1].pageX, xe = A[0].pageY - A[1].pageY, De = Math.sqrt(I * I + xe * xe);
      p.set(0, De);
    }
    function Pe() {
      i.enableZoom && we(), i.enablePan && ce();
    }
    function x() {
      i.enableZoom && we(), i.enableRotate && oe();
    }
    function D(I) {
      if (A.length == 1)
        h.set(I.pageX, I.pageY);
      else {
        const De = J(I), Ee = 0.5 * (I.pageX + De.x), Ce = 0.5 * (I.pageY + De.y);
        h.set(Ee, Ce);
      }
      m.subVectors(h, f).multiplyScalar(i.rotateSpeed);
      const xe = i.domElement;
      j(2 * Math.PI * m.x / xe.clientHeight), Y(2 * Math.PI * m.y / xe.clientHeight), f.copy(h);
    }
    function U(I) {
      if (A.length === 1)
        _.set(I.pageX, I.pageY);
      else {
        const xe = J(I), De = 0.5 * (I.pageX + xe.x), Ee = 0.5 * (I.pageY + xe.y);
        _.set(De, Ee);
      }
      d.subVectors(_, v).multiplyScalar(i.panSpeed), X(d.x, d.y), v.copy(_);
    }
    function z(I) {
      const xe = J(I), De = I.pageX - xe.x, Ee = I.pageY - xe.y, Ce = Math.sqrt(De * De + Ee * Ee);
      y.set(0, Ce), g.set(0, Math.pow(y.y / p.y, i.zoomSpeed)), le(g.y), p.copy(y);
    }
    function $(I) {
      i.enableZoom && z(I), i.enablePan && U(I);
    }
    function ne(I) {
      i.enableZoom && z(I), i.enableRotate && D(I);
    }
    function Me(I) {
      i.enabled !== !1 && (A.length === 0 && (i.domElement.setPointerCapture(I.pointerId), i.domElement.addEventListener("pointermove", me), i.domElement.addEventListener("pointerup", re)), ve(I), I.pointerType === "touch" ? k(I) : he(I));
    }
    function me(I) {
      i.enabled !== !1 && (I.pointerType === "touch" ? _e(I) : Fe(I));
    }
    function re(I) {
      Ie(I), A.length === 0 && (i.domElement.releasePointerCapture(I.pointerId), i.domElement.removeEventListener("pointermove", me), i.domElement.removeEventListener("pointerup", re)), i.dispatchEvent(sh), r = s.NONE;
    }
    function he(I) {
      let xe;
      switch (I.button) {
        case 0:
          xe = i.mouseButtons.LEFT;
          break;
        case 1:
          xe = i.mouseButtons.MIDDLE;
          break;
        case 2:
          xe = i.mouseButtons.RIGHT;
          break;
        default:
          xe = -1;
      }
      switch (xe) {
        case Ms.DOLLY:
          if (i.enableZoom === !1) return;
          q(I), r = s.DOLLY;
          break;
        case Ms.ROTATE:
          if (I.ctrlKey || I.metaKey || I.shiftKey) {
            if (i.enablePan === !1) return;
            O(I), r = s.PAN;
          } else {
            if (i.enableRotate === !1) return;
            be(I), r = s.ROTATE;
          }
          break;
        case Ms.PAN:
          if (I.ctrlKey || I.metaKey || I.shiftKey) {
            if (i.enableRotate === !1) return;
            be(I), r = s.ROTATE;
          } else {
            if (i.enablePan === !1) return;
            O(I), r = s.PAN;
          }
          break;
        default:
          r = s.NONE;
      }
      r !== s.NONE && i.dispatchEvent(wl);
    }
    function Fe(I) {
      switch (r) {
        case s.ROTATE:
          if (i.enableRotate === !1) return;
          te(I);
          break;
        case s.DOLLY:
          if (i.enableZoom === !1) return;
          ye(I);
          break;
        case s.PAN:
          if (i.enablePan === !1) return;
          Ae(I);
          break;
      }
    }
    function E(I) {
      i.enabled === !1 || i.enableZoom === !1 || r !== s.NONE || (I.preventDefault(), i.dispatchEvent(wl), Ue(I), i.dispatchEvent(sh));
    }
    function M(I) {
      i.enabled === !1 || i.enablePan === !1 || B(I);
    }
    function k(I) {
      switch (Se(I), A.length) {
        case 1:
          switch (i.touches.ONE) {
            case bs.ROTATE:
              if (i.enableRotate === !1) return;
              oe(), r = s.TOUCH_ROTATE;
              break;
            case bs.PAN:
              if (i.enablePan === !1) return;
              ce(), r = s.TOUCH_PAN;
              break;
            default:
              r = s.NONE;
          }
          break;
        case 2:
          switch (i.touches.TWO) {
            case bs.DOLLY_PAN:
              if (i.enableZoom === !1 && i.enablePan === !1) return;
              Pe(), r = s.TOUCH_DOLLY_PAN;
              break;
            case bs.DOLLY_ROTATE:
              if (i.enableZoom === !1 && i.enableRotate === !1) return;
              x(), r = s.TOUCH_DOLLY_ROTATE;
              break;
            default:
              r = s.NONE;
          }
          break;
        default:
          r = s.NONE;
      }
      r !== s.NONE && i.dispatchEvent(wl);
    }
    function _e(I) {
      switch (Se(I), r) {
        case s.TOUCH_ROTATE:
          if (i.enableRotate === !1) return;
          D(I), i.update();
          break;
        case s.TOUCH_PAN:
          if (i.enablePan === !1) return;
          U(I), i.update();
          break;
        case s.TOUCH_DOLLY_PAN:
          if (i.enableZoom === !1 && i.enablePan === !1) return;
          $(I), i.update();
          break;
        case s.TOUCH_DOLLY_ROTATE:
          if (i.enableZoom === !1 && i.enableRotate === !1) return;
          ne(I), i.update();
          break;
        default:
          r = s.NONE;
      }
    }
    function ue(I) {
      i.enabled !== !1 && I.preventDefault();
    }
    function ve(I) {
      A.push(I);
    }
    function Ie(I) {
      delete G[I.pointerId];
      for (let xe = 0; xe < A.length; xe++)
        if (A[xe].pointerId == I.pointerId) {
          A.splice(xe, 1);
          return;
        }
    }
    function Se(I) {
      let xe = G[I.pointerId];
      xe === void 0 && (xe = new We(), G[I.pointerId] = xe), xe.set(I.pageX, I.pageY);
    }
    function J(I) {
      const xe = I.pointerId === A[0].pointerId ? A[1] : A[0];
      return G[xe.pointerId];
    }
    i.domElement.addEventListener("contextmenu", ue), i.domElement.addEventListener("pointerdown", Me), i.domElement.addEventListener("pointercancel", re), i.domElement.addEventListener("wheel", E, { passive: !1 }), this.update();
  }
}
const Xw = {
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
class bo {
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
const $w = new lp(-1, 1, 1, -1, 0, 1), Dc = new Ri();
Dc.setAttribute("position", new vi([-1, 3, 0, -1, -1, 0, 3, -1, 0], 3));
Dc.setAttribute("uv", new vi([0, 2, 0, 0, 2, 0], 2));
class qw {
  constructor(e) {
    this._mesh = new xt(Dc, e);
  }
  dispose() {
    this._mesh.geometry.dispose();
  }
  render(e) {
    e.render(this._mesh, $w);
  }
  get material() {
    return this._mesh.material;
  }
  set material(e) {
    this._mesh.material = e;
  }
}
class Ep extends bo {
  constructor(e, t) {
    super(), this.textureID = t !== void 0 ? t : "tDiffuse", e instanceof Ti ? (this.uniforms = e.uniforms, this.material = e) : e && (this.uniforms = sp.clone(e.uniforms), this.material = new Ti({
      name: e.name !== void 0 ? e.name : "unspecified",
      defines: Object.assign({}, e.defines),
      uniforms: this.uniforms,
      vertexShader: e.vertexShader,
      fragmentShader: e.fragmentShader
    })), this.fsQuad = new qw(this.material);
  }
  render(e, t, i) {
    this.uniforms[this.textureID] && (this.uniforms[this.textureID].value = i.texture), this.fsQuad.material = this.material, this.renderToScreen ? (e.setRenderTarget(null), this.fsQuad.render(e)) : (e.setRenderTarget(t), this.clear && e.clear(e.autoClearColor, e.autoClearDepth, e.autoClearStencil), this.fsQuad.render(e));
  }
  dispose() {
    this.material.dispose(), this.fsQuad.dispose();
  }
}
class ah extends bo {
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
class Yw extends bo {
  constructor() {
    super(), this.needsSwap = !1;
  }
  render(e) {
    e.state.buffers.stencil.setLocked(!1), e.state.buffers.stencil.setTest(!1);
  }
}
class Kw {
  constructor(e, t) {
    if (this.renderer = e, this._pixelRatio = e.getPixelRatio(), t === void 0) {
      const i = e.getSize(new We());
      this._width = i.width, this._height = i.height, t = new Ei(this._width * this._pixelRatio, this._height * this._pixelRatio, { type: rr }), t.texture.name = "EffectComposer.rt1";
    } else
      this._width = t.width, this._height = t.height;
    this.renderTarget1 = t, this.renderTarget2 = t.clone(), this.renderTarget2.texture.name = "EffectComposer.rt2", this.writeBuffer = this.renderTarget1, this.readBuffer = this.renderTarget2, this.renderToScreen = !0, this.passes = [], this.copyPass = new Ep(Xw), this.copyPass.material.blending = _i, this.clock = new vp();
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
        ah !== void 0 && (o instanceof ah ? i = !0 : o instanceof Yw && (i = !1));
      }
    }
    this.renderer.setRenderTarget(t);
  }
  reset(e) {
    if (e === void 0) {
      const t = this.renderer.getSize(new We());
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
class Zw extends bo {
  constructor(e, t, i = null, s = null, r = null) {
    super(), this.scene = e, this.camera = t, this.overrideMaterial = i, this.clearColor = s, this.clearAlpha = r, this.clear = !0, this.clearDepth = !1, this.needsSwap = !1, this._oldClearColor = new ct();
  }
  render(e, t, i) {
    const s = e.autoClear;
    e.autoClear = !1;
    let r, o;
    this.overrideMaterial !== null && (o = this.scene.overrideMaterial, this.scene.overrideMaterial = this.overrideMaterial), this.clearColor !== null && (e.getClearColor(this._oldClearColor), e.setClearColor(this.clearColor)), this.clearAlpha !== null && (r = e.getClearAlpha(), e.setClearAlpha(this.clearAlpha)), this.clearDepth == !0 && e.clearDepth(), e.setRenderTarget(this.renderToScreen ? null : i), this.clear === !0 && e.clear(e.autoClearColor, e.autoClearDepth, e.autoClearStencil), e.render(this.scene, this.camera), this.clearColor !== null && e.setClearColor(this._oldClearColor), this.clearAlpha !== null && e.setClearAlpha(r), this.overrideMaterial !== null && (this.scene.overrideMaterial = o), e.autoClear = s;
  }
}
const Jw = {
  uniforms: {
    tDiffuse: { value: null },
    resolution: { value: new We(1 / 1024, 1 / 512) }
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
class Jn {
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
class Qw extends Jn {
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
class eR extends Jn {
  animate(e) {
    const t = this.progress * 2, i = Math.PI * 0.02;
    e.skin.leftArm.rotation.z = Math.cos(t) * 0.03 + i, e.skin.rightArm.rotation.z = Math.cos(t + Math.PI) * 0.03 - i;
    const s = Math.PI * 0.06;
    e.cape.rotation.x = Math.sin(t) * 0.01 + s;
  }
}
class tR extends Jn {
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
class nR extends Jn {
  animate(e) {
    const t = this.progress * 15 + Math.PI * 0.5;
    e.skin.leftLeg.rotation.x = Math.cos(t + Math.PI) * 1.3, e.skin.rightLeg.rotation.x = Math.cos(t) * 1.3, e.skin.leftArm.rotation.x = Math.cos(t) * 1.5, e.skin.rightArm.rotation.x = Math.cos(t + Math.PI) * 1.5;
    const i = Math.PI * 0.1;
    e.skin.leftArm.rotation.z = Math.cos(t) * 0.1 + i, e.skin.rightArm.rotation.z = Math.cos(t + Math.PI) * 0.1 - i, e.position.y = Math.cos(t * 2), e.position.x = Math.cos(t) * 0.15, e.rotation.z = Math.cos(t + Math.PI) * 0.01;
    const s = Math.PI * 0.3;
    e.cape.rotation.x = Math.sin(t * 2) * 0.1 + s;
  }
}
function Tp(n, e, t) {
  return n <= e ? e : n >= t ? t : n;
}
class iR extends Jn {
  animate(e) {
    const t = this.progress > 0 ? this.progress * 20 : 0, i = Tp(t * t / 100, 0, 1);
    e.rotation.x = i * Math.PI / 2, e.skin.head.rotation.x = i > 0.5 ? Math.PI / 4 - e.rotation.x : 0;
    const s = Math.PI * 0.25 * i;
    e.skin.leftArm.rotation.z = s, e.skin.rightArm.rotation.z = -s;
    const r = 0.34906584, o = Math.PI / 2, a = Math.pow(0.9, t);
    e.elytra.leftWing.rotation.x = r + a * (0.2617994 - r), e.elytra.leftWing.rotation.z = o + a * (0.2617994 - o), e.elytra.updateRightWing();
  }
}
class sR extends Jn {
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
class rR extends Jn {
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
    t === 0 && (this.isCrouched = void 0), this.runOnce && (t = Tp(t, -1, 1)), this.showProgress || (t = Math.floor(t)), e.skin.body.rotation.x = 0.4537860552 * Math.abs(Math.sin(t * Math.PI / 2)), e.skin.body.position.z = 1.3256181 * Math.abs(Math.sin(t * Math.PI / 2)) - 3.4500310377 * Math.abs(Math.sin(t * Math.PI / 2)), e.skin.body.position.y = -6 - 2.103677462 * Math.abs(Math.sin(t * Math.PI / 2)), e.cape.position.y = 8 - 1.851236166577372 * Math.abs(Math.sin(t * Math.PI / 2)), e.cape.rotation.x = 10.8 * Math.PI / 180 + 0.294220265771 * Math.abs(Math.sin(t * Math.PI / 2)), e.cape.position.z = -2 + 3.786619432 * Math.abs(Math.sin(t * Math.PI / 2)) - 3.4500310377 * Math.abs(Math.sin(t * Math.PI / 2)), e.elytra.position.x = e.cape.position.x, e.elytra.position.y = e.cape.position.y, e.elytra.position.z = e.cape.position.z, e.elytra.rotation.x = e.cape.rotation.x - 10.8 * Math.PI / 180;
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
class aR extends Jn {
  animate(e) {
    const t = this.progress * 18;
    e.skin.rightArm.rotation.x = -0.4537860552 * 2 + 2 * Math.sin(t + Math.PI) * 0.3;
    const i = 0.01 * Math.PI + 0.06;
    e.skin.rightArm.rotation.z = -Math.cos(t) * 0.403 + i, e.skin.body.rotation.y = -Math.cos(t) * 0.06, e.skin.leftArm.rotation.x = Math.sin(t + Math.PI) * 0.077, e.skin.leftArm.rotation.z = -Math.cos(t) * 0.015 + 0.13 - 0.05, e.skin.leftArm.position.z = Math.cos(t) * 0.3, e.skin.leftArm.position.x = 5 - Math.cos(t) * 0.05;
  }
}
class oR extends Jn {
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
    function c(P, A, G) {
      const S = new Tn().setFromAxisAngle(new H(0, 0, 1), P), w = new Tn().setFromAxisAngle(new H(0, 1, 0), A);
      return new Tn().setFromAxisAngle(new H(1, 0, 0), G).multiply(w).multiply(S);
    }
    const u = o.map((P) => c(P.z * l, P.y * l, P.x * l)), f = a.map((P) => c(P.z * l, P.y * l, P.x * l));
    function h(P) {
      for (let A = 0; A < r.length - 1; A++)
        if (P >= r[A] && P <= r[A + 1])
          return { i: A, t0: r[A], t1: r[A + 1] };
      return { i: r.length - 2, t0: r[r.length - 2], t1: r[r.length - 1] };
    }
    const m = h(s), v = (s - m.t0) / (m.t1 - m.t0), _ = m.i;
    if (!this.lock) {
      let P = 1.3;
      _ == 0 && v * P < 1 ? (e.position.y = -5 * v * P, e.rotation.x = 1.3 * v * Math.PI / 2, e.skin.head.rotation.x = -Math.PI / 4 * v * P, e.cape.rotation.x = Math.PI / 4 * v * P) : this.lock = !0;
    }
    const d = new Tn().copy(u[_]).slerp(u[_ + 1], v), p = new Tn().copy(f[_]).slerp(f[_ + 1], v);
    e.skin.leftArm.quaternion.copy(d), e.skin.rightArm.quaternion.copy(p);
    const y = 390 * l, g = 17.2 * l, T = g * Math.cos(this.progress * y + Math.PI), R = g * Math.cos(this.progress * y);
    e.skin.leftLeg.rotation.x = T, e.skin.leftLeg.rotation.y = -0.1 * l, e.skin.leftLeg.rotation.z = -0.1 * l, e.skin.rightLeg.rotation.x = R, e.skin.rightLeg.rotation.y = 0.1 * l, e.skin.rightLeg.rotation.z = 0.1 * l;
  }
}
class Ap extends Pw {
  constructor(e = "", t = {}) {
    const i = new mp({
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
    const s = new Ba(e);
    s.magFilter = St, s.minFilter = St, this.textMaterial.map = s, this.textMaterial.needsUpdate = !0, this.scale.x = e.width / e.height * this.height, this.scale.y = this.height;
  }
}
class lR {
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
      value: new Uw(16777215, 3)
    }), Object.defineProperty(this, "cameraLight", {
      enumerable: !0,
      configurable: !0,
      writable: !0,
      value: new Iw(16777215, 0.6)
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
    }), this.canvas = e.canvas === void 0 ? document.createElement("canvas") : e.canvas, this.skinCanvas = document.createElement("canvas"), this.capeCanvas = document.createElement("canvas"), this.earsCanvas = document.createElement("canvas"), this.scene = new Rw(), this.camera = new hn(), this.camera.add(this.cameraLight), this.scene.add(this.camera), this.scene.add(this.globalLight), Mn.enabled = !1, this.renderer = new pp({
      canvas: this.canvas,
      preserveDrawingBuffer: e.preserveDrawingBuffer === !0
      // default: false
    }), this.onDevicePixelRatioChange = () => {
      this.renderer.setPixelRatio(window.devicePixelRatio), this.updateComposerSize(), this._pixelRatio === "match-device" && (this.devicePixelRatioQuery = matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`), this.devicePixelRatioQuery.addEventListener("change", this.onDevicePixelRatioChange, { once: !0 }));
    }, e.pixelRatio === void 0 || e.pixelRatio === "match-device" ? (this._pixelRatio = "match-device", this.devicePixelRatioQuery = matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`), this.devicePixelRatioQuery.addEventListener("change", this.onDevicePixelRatioChange, { once: !0 }), this.renderer.setPixelRatio(window.devicePixelRatio)) : (this._pixelRatio = e.pixelRatio, this.devicePixelRatioQuery = null, this.renderer.setPixelRatio(e.pixelRatio)), this.renderer.setClearColor(0, 0);
    let t;
    this.renderer.capabilities.isWebGL2 && (t = new Ei(0, 0, {
      depthTexture: new dp(0, 0, pi)
    })), this.composer = new Kw(this.renderer, t), this.renderPass = new Zw(this.scene, this.camera), this.fxaaPass = new Ep(Jw), this.composer.addPass(this.renderPass), this.composer.addPass(this.fxaaPass), this.playerObject = new Sp(), this.playerObject.name = "player", this.playerObject.skin.visible = !1, this.playerObject.cape.visible = !1, this.playerWrapper = new Ht(), this.playerWrapper.add(this.playerObject), this.scene.add(this.playerWrapper), this.controls = new jw(this.camera, this.canvas), this.controls.enablePan = !1, this.controls.minDistance = 10, this.controls.maxDistance = 256, e.enableControls === !1 && (this.controls.enabled = !1), e.skin !== void 0 && this.loadSkin(e.skin, {
      model: e.model,
      ears: e.ears === "current-skin"
    }), e.cape !== void 0 && this.loadCape(e.cape), e.ears !== void 0 && e.ears !== "current-skin" && this.loadEars(e.ears.source, {
      textureType: e.ears.textureType
    }), e.width !== void 0 && (this.width = e.width), e.height !== void 0 && (this.height = e.height), e.background !== void 0 && (this.background = e.background), e.panorama !== void 0 && this.loadPanorama(e.panorama), e.nameTag !== void 0 && (this.nameTag = e.nameTag), this.camera.position.z = 1, this._zoom = e.zoom === void 0 ? 0.9 : e.zoom, this.fov = e.fov === void 0 ? 50 : e.fov, this._animation = e.animation === void 0 ? null : e.animation, this.clock = new vp(), e.renderPaused === !0 ? (this._renderPaused = !0, this.animationID = null) : this.animationID = window.requestAnimationFrame(() => this.draw()), this.onContextLost = (i) => {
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
    this.skinTexture !== null && this.skinTexture.dispose(), this.skinTexture = new Ba(this.skinCanvas), this.skinTexture.magFilter = St, this.skinTexture.minFilter = St, this.playerObject.skin.map = this.skinTexture;
  }
  recreateCapeTexture() {
    this.capeTexture !== null && this.capeTexture.dispose(), this.capeTexture = new Ba(this.capeCanvas), this.capeTexture.magFilter = St, this.capeTexture.minFilter = St, this.playerObject.cape.map = this.capeTexture, this.playerObject.elytra.map = this.capeTexture;
  }
  recreateEarsTexture() {
    this.earsTexture !== null && this.earsTexture.dispose(), this.earsTexture = new Ba(this.earsCanvas), this.earsTexture.magFilter = St, this.earsTexture.minFilter = St, this.playerObject.ears.map = this.earsTexture;
  }
  loadSkin(e, t = {}) {
    if (e === null)
      this.resetSkin();
    else if (Ca(e))
      Nw(this.skinCanvas, e), this.recreateSkinTexture(), t.model === void 0 || t.model === "auto-detect" ? this.playerObject.skin.modelType = Hw(this.skinCanvas) : this.playerObject.skin.modelType = t.model, t.makeVisible !== !1 && (this.playerObject.skin.visible = !0), (t.ears === !0 || t.ears == "load-only") && (nh(this.earsCanvas, e), this.recreateEarsTexture(), t.ears === !0 && (this.playerObject.ears.visible = !0, this._nameTag && (this.nameTagYOffset = 25, this._nameTag.position.y = this.nameTagYOffset)));
    else
      return Pa(e).then((i) => this.loadSkin(i, t));
  }
  resetSkin() {
    this.playerObject.skin.visible = !1, this.playerObject.skin.map = null, this.skinTexture !== null && (this.skinTexture.dispose(), this.skinTexture = null);
  }
  loadCape(e, t = {}) {
    if (e === null)
      this.resetCape();
    else if (Ca(e))
      kw(this.capeCanvas, e), this.recreateCapeTexture(), t.makeVisible !== !1 && (this.playerObject.backEquipment = t.backEquipment === void 0 ? "cape" : t.backEquipment);
    else
      return Pa(e).then((i) => this.loadCape(i, t));
  }
  resetCape() {
    this.playerObject.backEquipment = null, this.playerObject.cape.map = null, this.playerObject.elytra.map = null, this.capeTexture !== null && (this.capeTexture.dispose(), this.capeTexture = null);
  }
  loadEars(e, t = {}) {
    if (e === null)
      this.resetEars();
    else if (Ca(e))
      t.textureType === "skin" ? nh(this.earsCanvas, e) : Vw(this.earsCanvas, e), this.recreateEarsTexture(), t.makeVisible !== !1 && (this.playerObject.ears.visible = !0, this._nameTag && (this.nameTagYOffset = 25, this._nameTag.position.y = this.nameTagYOffset));
    else
      return Pa(e).then((i) => this.loadEars(i, t));
  }
  resetEars() {
    this.playerObject.ears.visible = !1, this._nameTag && (this.nameTagYOffset = 20, this._nameTag.position.y = this.nameTagYOffset), this.playerObject.ears.map = null, this.earsTexture !== null && (this.earsTexture.dispose(), this.earsTexture = null);
  }
  loadPanorama(e) {
    return this.loadBackground(e, Za);
  }
  loadBackground(e, t) {
    if (Ca(e))
      this.backgroundTexture !== null && this.backgroundTexture.dispose(), this.backgroundTexture = new Yt(), this.backgroundTexture.image = e, t !== void 0 && (this.backgroundTexture.mapping = t), this.backgroundTexture.needsUpdate = !0, this.scene.background = this.backgroundTexture;
    else
      return Pa(e).then((i) => this.loadBackground(i, t));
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
    return this.renderer.getSize(new We()).width;
  }
  set width(e) {
    this.setSize(e, this.height);
  }
  get height() {
    return this.renderer.getSize(new We()).height;
  }
  set height(e) {
    this.setSize(this.width, e);
  }
  get background() {
    return this.scene.background;
  }
  set background(e) {
    e === null || e instanceof ct || e instanceof Yt ? this.scene.background = e : this.scene.background = new ct(e), this.backgroundTexture !== null && e !== this.backgroundTexture && (this.backgroundTexture.dispose(), this.backgroundTexture = null);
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
    this._nameTag !== null && this.playerWrapper.remove(this._nameTag), e !== null && (e instanceof Kt || (e = new Ap(e)), this.playerWrapper.add(e), this.nameTagYOffset = this.playerObject.ears.visible ? 25 : 20, e.position.y = this.nameTagYOffset), this._nameTag = e;
  }
}
const Rl = /* @__PURE__ */ Object.freeze(/* @__PURE__ */ Object.defineProperty({
  __proto__: null,
  BodyPart: Ui,
  CapeObject: yp,
  CrouchAnimation: rR,
  EarsObject: bp,
  ElytraObject: Mp,
  FlyingAnimation: iR,
  FunctionAnimation: Qw,
  HitAnimation: aR,
  IdleAnimation: eR,
  NameTagObject: Ap,
  PlayerAnimation: Jn,
  PlayerObject: Sp,
  RunningAnimation: nR,
  SkinObject: xp,
  SkinViewer: lR,
  SwimAnimation: oR,
  WalkingAnimation: tR,
  WaveAnimation: sR
}, Symbol.toStringTag, { value: "Module" }));
var cR = { trailer: 59 };
function wp(n = 256) {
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
var Cl = 12, oh = 5003, uR = [0, 1, 3, 7, 15, 31, 63, 127, 255, 511, 1023, 2047, 4095, 8191, 16383, 32767, 65535];
function fR(n, e, t, i, s = wp(512), r = new Uint8Array(256), o = new Int32Array(oh), a = new Int32Array(oh)) {
  let l = o.length, c = Math.max(2, i);
  r.fill(0), a.fill(0), o.fill(-1);
  let u = 0, f = 0, h = c + 1, m = h, v = !1, _ = m, d = (1 << _) - 1, p = 1 << h - 1, y = p + 1, g = p + 2, T = 0, R = t[0], P = 0;
  for (let S = l; S < 65536; S *= 2) ++P;
  P = 8 - P, s.writeByte(c), G(p);
  let A = t.length;
  for (let S = 1; S < A; S++)
    e: {
      let w = t[S], j = (w << Cl) + R, Y = w << P ^ R;
      if (o[Y] === j) {
        R = a[Y];
        break e;
      }
      let N = Y === 0 ? 1 : l - Y;
      for (; o[Y] >= 0; ) if (Y -= N, Y < 0 && (Y += l), o[Y] === j) {
        R = a[Y];
        break e;
      }
      G(R), R = w, g < 1 << Cl ? (a[Y] = g++, o[Y] = j) : (o.fill(-1), g = p + 2, v = !0, G(p));
    }
  return G(R), G(y), s.writeByte(0), s.bytesView();
  function G(S) {
    for (u &= uR[f], f > 0 ? u |= S << f : u = S, f += _; f >= 8; ) r[T++] = u & 255, T >= 254 && (s.writeByte(T), s.writeBytesView(r, 0, T), T = 0), u >>= 8, f -= 8;
    if ((g > d || v) && (v ? (_ = m, d = (1 << _) - 1, v = !1) : (++_, d = _ === Cl ? 1 << _ : (1 << _) - 1)), S == y) {
      for (; f > 0; ) r[T++] = u & 255, T >= 254 && (s.writeByte(T), s.writeBytesView(r, 0, T), T = 0), u >>= 8, f -= 8;
      T > 0 && (s.writeByte(T), s.writeBytesView(r, 0, T), T = 0);
    }
  }
}
var hR = fR;
function Rp(n, e, t) {
  return n << 8 & 63488 | e << 2 & 992 | t >> 3;
}
function Cp(n, e, t, i) {
  return n >> 4 | e & 240 | (t & 240) << 4 | (i & 240) << 8;
}
function Pp(n, e, t) {
  return n >> 4 << 8 | e & 240 | t >> 4;
}
function Da(n, e, t) {
  return n < e ? e : n > t ? t : n;
}
function za(n) {
  return n * n;
}
function lh(n, e, t) {
  var i = 0, s = 1e100;
  let r = n[e], o = r.cnt;
  r.ac;
  let a = r.rc, l = r.gc, c = r.bc;
  for (var u = r.fw; u != 0; u = n[u].fw) {
    let h = n[u], m = h.cnt, v = o * m / (o + m);
    if (!(v >= s)) {
      var f = 0;
      f += v * za(h.rc - a), !(f >= s) && (f += v * za(h.gc - l), !(f >= s) && (f += v * za(h.bc - c), !(f >= s) && (s = f, i = u)));
    }
  }
  r.err = s, r.nn = i;
}
function Pl() {
  return { ac: 0, rc: 0, gc: 0, bc: 0, cnt: 0, nn: 0, fw: 0, bk: 0, tm: 0, mtm: 0, err: 0 };
}
function dR(n, e) {
  let t = e === "rgb444" ? 4096 : 65536, i = new Array(t), s = n.length;
  if (e === "rgba4444") for (let r = 0; r < s; ++r) {
    let o = n[r], a = o >> 24 & 255, l = o >> 16 & 255, c = o >> 8 & 255, u = o & 255, f = Cp(u, c, l, a), h = f in i ? i[f] : i[f] = Pl();
    h.rc += u, h.gc += c, h.bc += l, h.ac += a, h.cnt++;
  }
  else if (e === "rgb444") for (let r = 0; r < s; ++r) {
    let o = n[r], a = o >> 16 & 255, l = o >> 8 & 255, c = o & 255, u = Pp(c, l, a), f = u in i ? i[u] : i[u] = Pl();
    f.rc += c, f.gc += l, f.bc += a, f.cnt++;
  }
  else for (let r = 0; r < s; ++r) {
    let o = n[r], a = o >> 16 & 255, l = o >> 8 & 255, c = o & 255, u = Rp(c, l, a), f = u in i ? i[u] : i[u] = Pl();
    f.rc += c, f.gc += l, f.bc += a, f.cnt++;
  }
  return i;
}
function pR(n, e, t = {}) {
  let { format: i = "rgb565", clearAlpha: s = !0, clearAlphaColor: r = 0, clearAlphaThreshold: o = 0, oneBitAlpha: a = !1 } = t;
  if (!n || !n.buffer) throw new Error("quantize() expected RGBA Uint8Array data");
  if (!(n instanceof Uint8Array) && !(n instanceof Uint8ClampedArray)) throw new Error("quantize() expected RGBA Uint8Array data");
  let l = new Uint32Array(n.buffer), c = t.useSqrt !== !1, u = i === "rgba4444", f = dR(l, i), h = f.length, m = h - 1, v = new Uint32Array(h + 1);
  for (var _ = 0, d = 0; d < h; ++d) {
    let V = f[d];
    if (V != null) {
      var p = 1 / V.cnt;
      u && (V.ac *= p), V.rc *= p, V.gc *= p, V.bc *= p, f[_++] = V;
    }
  }
  za(e) / _ < 0.022 && (c = !1);
  for (var d = 0; d < _ - 1; ++d) f[d].fw = d + 1, f[d + 1].bk = d, c && (f[d].cnt = Math.sqrt(f[d].cnt));
  c && (f[d].cnt = Math.sqrt(f[d].cnt));
  var y, g, T;
  for (d = 0; d < _; ++d) {
    lh(f, d);
    var R = f[d].err;
    for (g = ++v[0]; g > 1 && (T = g >> 1, !(f[y = v[T]].err <= R)); g = T) v[g] = y;
    v[g] = d;
  }
  var P = _ - e;
  for (d = 0; d < P; ) {
    for (var A; ; ) {
      var G = v[1];
      if (A = f[G], A.tm >= A.mtm && f[A.nn].mtm <= A.tm) break;
      A.mtm == m ? G = v[1] = v[v[0]--] : (lh(f, G), A.tm = d);
      var R = f[G].err;
      for (g = 1; (T = g + g) <= v[0] && (T < v[0] && f[v[T]].err > f[v[T + 1]].err && T++, !(R <= f[y = v[T]].err)); g = T) v[g] = y;
      v[g] = G;
    }
    var S = f[A.nn], w = A.cnt, j = S.cnt, p = 1 / (w + j);
    u && (A.ac = p * (w * A.ac + j * S.ac)), A.rc = p * (w * A.rc + j * S.rc), A.gc = p * (w * A.gc + j * S.gc), A.bc = p * (w * A.bc + j * S.bc), A.cnt += S.cnt, A.mtm = ++d, f[S.bk].fw = S.fw, f[S.fw].bk = S.bk, S.mtm = m;
  }
  let Y = [];
  var N = 0;
  for (d = 0; ; ++N) {
    let V = Da(Math.round(f[d].rc), 0, 255), X = Da(Math.round(f[d].gc), 0, 255), le = Da(Math.round(f[d].bc), 0, 255), W = 255;
    u && (W = Da(Math.round(f[d].ac), 0, 255), a && (W = W <= (typeof a == "number" ? a : 127) ? 0 : 255), s && W <= o && (V = X = le = r, W = 0));
    let K = u ? [V, X, le, W] : [V, X, le];
    if (mR(Y, K) || Y.push(K), (d = f[d].fw) == 0) break;
  }
  return Y;
}
function mR(n, e) {
  for (let t = 0; t < n.length; t++) {
    let i = n[t], s = i[0] === e[0] && i[1] === e[1] && i[2] === e[2], r = i.length >= 4 && e.length >= 4 ? i[3] === e[3] : !0;
    if (s && r) return !0;
  }
  return !1;
}
function gR(n, e, t = "rgb565") {
  if (!n || !n.buffer) throw new Error("quantize() expected RGBA Uint8Array data");
  if (!(n instanceof Uint8Array) && !(n instanceof Uint8ClampedArray)) throw new Error("quantize() expected RGBA Uint8Array data");
  if (e.length > 256) throw new Error("applyPalette() only works with 256 colors or less");
  let i = new Uint32Array(n.buffer), s = i.length, r = t === "rgb444" ? 4096 : 65536, o = new Uint8Array(s), a = new Array(r);
  if (t === "rgba4444") for (let l = 0; l < s; l++) {
    let c = i[l], u = c >> 24 & 255, f = c >> 16 & 255, h = c >> 8 & 255, m = c & 255, v = Cp(m, h, f, u), _ = v in a ? a[v] : a[v] = _R(m, h, f, u, e);
    o[l] = _;
  }
  else {
    let l = t === "rgb444" ? Pp : Rp;
    for (let c = 0; c < s; c++) {
      let u = i[c], f = u >> 16 & 255, h = u >> 8 & 255, m = u & 255, v = l(m, h, f), _ = v in a ? a[v] : a[v] = vR(m, h, f, e);
      o[c] = _;
    }
  }
  return o;
}
function _R(n, e, t, i, s) {
  let r = 0, o = 1e100;
  for (let a = 0; a < s.length; a++) {
    let l = s[a], c = l[3], u = cs(c - i);
    if (u > o) continue;
    let f = l[0];
    if (u += cs(f - n), u > o) continue;
    let h = l[1];
    if (u += cs(h - e), u > o) continue;
    let m = l[2];
    u += cs(m - t), !(u > o) && (o = u, r = a);
  }
  return r;
}
function vR(n, e, t, i) {
  let s = 0, r = 1e100;
  for (let o = 0; o < i.length; o++) {
    let a = i[o], l = a[0], c = cs(l - n);
    if (c > r) continue;
    let u = a[1];
    if (c += cs(u - e), c > r) continue;
    let f = a[2];
    c += cs(f - t), !(c > r) && (r = c, s = o);
  }
  return s;
}
function cs(n) {
  return n * n;
}
function xR(n = {}) {
  let { initialCapacity: e = 4096, auto: t = !0 } = n, i = wp(e), s = 5003, r = new Uint8Array(256), o = new Int32Array(s), a = new Int32Array(s), l = !1;
  return { reset() {
    i.reset(), l = !1;
  }, finish() {
    i.writeByte(cR.trailer);
  }, bytes() {
    return i.bytes();
  }, bytesView() {
    return i.bytesView();
  }, get buffer() {
    return i.buffer;
  }, get stream() {
    return i;
  }, writeHeader: c, writeFrame(u, f, h, m = {}) {
    let { transparent: v = !1, transparentIndex: _ = 0, delay: d = 0, palette: p = null, repeat: y = 0, colorDepth: g = 8, dispose: T = -1 } = m, R = !1;
    if (t ? l || (R = !0, c(), l = !0) : R = !!m.first, f = Math.max(0, Math.floor(f)), h = Math.max(0, Math.floor(h)), R) {
      if (!p) throw new Error("First frame must include a { palette } option");
      MR(i, f, h, p, g), ch(i, p), y >= 0 && bR(i, y);
    }
    let P = Math.round(d / 10);
    yR(i, T, P, v, _);
    let A = !!p && !R;
    SR(i, f, h, A ? p : null), A && ch(i, p), ER(i, u, f, h, g, r, o, a);
  } };
  function c() {
    Lp(i, "GIF89a");
  }
}
function yR(n, e, t, i, s) {
  n.writeByte(33), n.writeByte(249), n.writeByte(4), s < 0 && (s = 0, i = !1);
  var r, o;
  i ? (r = 1, o = 2) : (r = 0, o = 0), e >= 0 && (o = e & 7), o <<= 2, n.writeByte(0 | o | 0 | r), zi(n, t), n.writeByte(s || 0), n.writeByte(0);
}
function MR(n, e, t, i, s = 8) {
  let r = 1, o = 0, a = Ic(i.length) - 1, l = r << 7 | s - 1 << 4 | o << 3 | a;
  zi(n, e), zi(n, t), n.writeBytes([l, 0, 0]);
}
function bR(n, e) {
  n.writeByte(33), n.writeByte(255), n.writeByte(11), Lp(n, "NETSCAPE2.0"), n.writeByte(3), n.writeByte(1), zi(n, e), n.writeByte(0);
}
function ch(n, e) {
  let t = 1 << Ic(e.length);
  for (let i = 0; i < t; i++) {
    let s = [0, 0, 0];
    i < e.length && (s = e[i]), n.writeByte(s[0]), n.writeByte(s[1]), n.writeByte(s[2]);
  }
}
function SR(n, e, t, i) {
  if (n.writeByte(44), zi(n, 0), zi(n, 0), zi(n, e), zi(n, t), i) {
    let s = 0, r = 0, o = Ic(i.length) - 1;
    n.writeByte(128 | s | r | 0 | o);
  } else n.writeByte(0);
}
function ER(n, e, t, i, s = 8, r, o, a) {
  hR(t, i, e, s, n, r, o, a);
}
function zi(n, e) {
  n.writeByte(e & 255), n.writeByte(e >> 8 & 255);
}
function Lp(n, e) {
  for (var t = 0; t < e.length; t++) n.writeByte(e.charCodeAt(t));
}
function Ic(n) {
  return Math.max(Math.ceil(Math.log2(n)), 1);
}
const TR = /* @__PURE__ */ Object.freeze(/* @__PURE__ */ Object.defineProperty({
  __proto__: null,
  GIFEncoder: xR,
  applyPalette: gR,
  quantize: pR
}, Symbol.toStringTag, { value: "Module" }));
export {
  AR as mountBjPortal
};
