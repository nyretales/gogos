const $ = id => document.getElementById(id);
const rp = n => "Rp" + n.toLocaleString("id-ID");
const src = m => `assets/${m.id}.webp`;
const ALL = Object.values(MENU).flat();
const full = m => m.porsi ? `${m.nama} (${m.porsi})` : m.nama;

let cat = "makanan", pos = 0, target = 0, sel = -1, raf = 0;
const mid = c => Math.floor((MENU[c].length - 1) / 2);
const last = { makanan: mid("makanan"), minuman: mid("minuman") };
let cart = {};
try { cart = JSON.parse(localStorage.getItem("gm-cart")) || {}; } catch {}
for (const k in cart) if (!ALL.some(m => m.id === k) || !(cart[k] > 0)) delete cart[k];

const wheel = $("wheel"), hero = $("hero");
const list = () => MENU[cat];
const clamp = v => Math.max(0, Math.min(list().length - 1, v));

/* ---------- roda menu melengkung ---------- */
function build() {
  wheel.innerHTML = "";
  list().forEach((m, i) => {
    const el = document.createElement("div");
    el.className = "item";
    el.dataset.i = i;
    el.setAttribute("role", "option");
    el.setAttribute("aria-label", `${full(m)} ${rp(m.harga)}`);
    el.innerHTML = `<img src="${src(m)}" alt=""><i></i>`;
    wheel.append(el);
  });
}

function layout() {
  const h = wheel.clientHeight, cy = h * .5;
  const gap = Math.min(84, h / 5.2);
  [...wheel.children].forEach((el, i) => {
    const d = i - pos, a = Math.abs(d);
    const scale = a < 1 ? 1 - .34 * a : Math.max(.42, .66 - (a - 1) * .1);
    const x = 24 + Math.min(70, a * a * 9);            // lengkungan
    const y = cy + d * gap + Math.sign(d) * Math.min(a, 1) * 12;
    el.style.transform = `translate(${x}px,${y - 44}px) scale(${scale})`;
    el.style.opacity = Math.max(0, Math.min(1, 3.3 - a));
    el.style.pointerEvents = a > 3 ? "none" : "auto";
    el.style.zIndex = 20 - Math.round(a);
  });
  const now = clamp(Math.round(pos));
  if (now !== sel) select(now);
}

function animate() {
  cancelAnimationFrame(raf);
  const step = () => {
    pos += (target - pos) * .18;
    if (Math.abs(target - pos) < .003) pos = target;
    layout();
    if (pos !== target) raf = requestAnimationFrame(step);
  };
  raf = requestAnimationFrame(step);
}
const go = i => { target = clamp(Math.round(i)); animate(); };

function select(i) {
  const dir = i > sel ? 1 : -1;
  sel = i; last[cat] = i;
  const m = list()[i];
  [...wheel.children].forEach((el, n) => {
    el.classList.toggle("on", n === i);
    el.setAttribute("aria-selected", n === i);
  });
  hero.style.setProperty("--dir", dir);
  [...hero.children].forEach(o => {
    if (o.classList.contains("out")) return o.remove();
    o.classList.add("out");
    setTimeout(() => o.remove(), 260);
  });
  const img = new Image();
  img.src = src(m); img.alt = full(m);
  hero.append(img);
  $("app").style.setProperty("--tint", m.warna);
  $("count").textContent = `${cat} · ${i + 1}/${list().length}`;
  $("name").textContent = m.nama;
  $("price").textContent = (m.porsi ? m.porsi + " · " : "") + rp(m.harga);
  const t = $("text"); t.classList.remove("swap"); void t.offsetWidth; t.classList.add("swap");
  render();
}

/* geser, klik, scroll, keyboard */
let drag = null;
wheel.addEventListener("pointerdown", e => {
  cancelAnimationFrame(raf);
  drag = { y: e.clientY, from: pos, moved: false, item: e.target.closest(".item"), t: performance.now(), v: 0, py: e.clientY };
  wheel.setPointerCapture(e.pointerId);
});
wheel.addEventListener("pointermove", e => {
  if (!drag) return;
  const dy = e.clientY - drag.y, t = performance.now();
  if (Math.abs(dy) > 6) drag.moved = true;
  drag.v = (e.clientY - drag.py) / Math.max(1, t - drag.t);
  drag.py = e.clientY; drag.t = t;
  if (drag.moved) { pos = Math.max(-.4, Math.min(list().length - .6, drag.from - dy / 74)); layout(); }
});
const release = () => {
  if (!drag) return;
  if (!drag.moved && drag.item) go(+drag.item.dataset.i);
  else go(pos - (performance.now() - drag.t < 80 ? drag.v * 1.6 : 0));
  drag = null;
};
wheel.addEventListener("pointerup", release);
wheel.addEventListener("pointercancel", release);
let wheelLock = 0;
wheel.addEventListener("wheel", e => {
  e.preventDefault();
  if (Date.now() < wheelLock || !e.deltaY) return;
  wheelLock = Date.now() + 160;
  go(target + Math.sign(e.deltaY));
}, { passive: false });
wheel.addEventListener("keydown", e => {
  const s = { ArrowDown: 1, ArrowUp: -1 }[e.key];
  if (s) { e.preventDefault(); go(target + s); }
});

/* ---------- tab Makanan / Minuman ---------- */
function setCat(c) {
  cat = c; sel = -1;
  pos = target = last[c];
  document.querySelector(".tabs").dataset.tab = c;
  document.querySelectorAll("[data-cat]").forEach(b => b.setAttribute("aria-selected", b.dataset.cat === c));
  $("catWord").textContent = c + "mu";
  build();
  pos = target - 2; layout(); animate();
}
document.querySelectorAll("[data-cat]").forEach(b => b.onclick = () => b.dataset.cat !== cat && setCat(b.dataset.cat));

/* ---------- keranjang ---------- */
const chosen = () => ALL.filter(m => cart[m.id]);
const count = () => chosen().reduce((s, m) => s + cart[m.id], 0);
const total = () => chosen().reduce((s, m) => s + cart[m.id] * m.harga, 0);

function change(id, n) {
  cart[id] = Math.max(0, Math.min(99, (cart[id] || 0) + n));
  if (!cart[id]) delete cart[id];
  render();
}

function render() {
  try { localStorage.setItem("gm-cart", JSON.stringify(cart)); } catch {}
  const c = count(), q = cart[list()[sel]?.id] || 0;
  $("badge").textContent = c; $("badge").hidden = !c;
  $("items").textContent = c ? `${c} item · lihat rincian` : "Keranjang kosong";
  $("total").textContent = $("total2").textContent = rp(total());
  $("order").disabled = $("order2").disabled = !c;
  $("minus").hidden = !q;
  $("inCart").textContent = q ? ` · ${q} di keranjang` : "";
  [...wheel.children].forEach((el, i) => el.querySelector("i").textContent = cart[list()[i].id] || "");
  $("list").innerHTML = chosen().map(m => `
    <li><img src="${src(m)}" alt="">
      <div>${full(m)}<span>${rp(m.harga * cart[m.id])}</span></div>
      <button class="round minus" data-id="${m.id}" data-n="-1" aria-label="Kurangi ${full(m)}">−</button>
      <b>${cart[m.id]}</b>
      <button class="round plus" data-id="${m.id}" data-n="1" aria-label="Tambah ${full(m)}">+</button>
    </li>`).join("") || `<li class="empty">Belum ada pesanan</li>`;
}

function fly() {
  const img = hero.lastElementChild;
  if (!img?.animate || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const a = img.getBoundingClientRect(), b = $("total").getBoundingClientRect();
  const f = img.cloneNode();
  f.className = "fly";
  Object.assign(f.style, { left: a.left + "px", top: a.top + "px", width: a.width + "px", height: a.height + "px", animation: "none" });
  document.body.append(f);
  f.animate([
    { transform: "none", opacity: 1 },
    { transform: `translate(${b.left + b.width / 2 - a.left - a.width / 2}px,${b.top - a.top - a.height / 2}px) scale(.08)`, opacity: .4 }
  ], { duration: 600, easing: "cubic-bezier(.5,-.2,.7,1)" }).onfinish = () => {
    f.remove();
    const t = $("total"); t.classList.remove("bump"); void t.offsetWidth; t.classList.add("bump");
  };
}

$("plus").onclick = () => { fly(); change(list()[sel].id, 1); };
$("minus").onclick = () => change(list()[sel].id, -1);
$("list").onclick = e => { const b = e.target.closest("[data-id]"); if (b) change(b.dataset.id, +b.dataset.n); };
$("reset").onclick = () => { if (count() && confirm("Kosongkan semua pesanan?")) { cart = {}; render(); } };

function sheet(open) {
  $("sheet").classList.toggle("open", open);
  $("sheet").inert = !open;
  $("shade").hidden = !open;
}
$("bag").onclick = $("summary").onclick = () => sheet(true);
$("close").onclick = $("shade").onclick = () => sheet(false);
addEventListener("keydown", e => e.key === "Escape" && sheet(false));

/* ---------- kirim ke WhatsApp ---------- */
function order() {
  if (!count()) return;
  const buyer = $("buyer").value.trim(), note = $("note").value.trim();
  const lines = chosen().map((m, i) => `${i + 1}. ${full(m)} x${cart[m.id]} = ${rp(m.harga * cart[m.id])}`);
  const msg = [`Halo ${STORE_NAME}, saya mau pesan:`, "", ...lines, "", `*Total: ${rp(total())}*`,
    buyer && `Nama: ${buyer}`, note && `Catatan: ${note}`].filter(x => x === "" || x).join("\n");
  location.href = `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(msg)}`;
}
$("order").onclick = $("order2").onclick = order;

new ResizeObserver(layout).observe(wheel);
ALL.forEach(m => new Image().src = src(m));
setCat("makanan");
