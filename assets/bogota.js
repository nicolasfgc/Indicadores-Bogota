// Utilidades propias del tablero de Bogotá: formatos, mapa de localidades y minigráficas.
const pesos = (v, d = 1) => plata(v == null ? null : v / 1e6, d);           // pesos -> "$1,2 billones"
const personas = (v, d = 1) => { if (v == null || isNaN(v)) return "–"; const a = Math.abs(v);
  return a >= 1e6 ? `${fmt(v / 1e6, d)} millones` : a >= 1e4 ? `${fmt(v / 1e3, 0)} mil` : fmt(v, 0); };
const pct = (v, d = 1) => v == null || isNaN(v) ? "–" : fmt(v, d) + "%";
const cambioPct = (a, b) => b ? `${a >= b ? "+" : "−"}${fmt(Math.abs(a / b - 1) * 100, 1)}%` : "";
const ultimoValido = arr => { for (let i = arr.length - 1; i >= 0; i--) if (arr[i] != null) return i; return -1; };
const sumaArr = a => a.reduce((s, x) => s + (x || 0), 0);
const etqTrimestre = p => { const [y, t] = String(p).split("-T"); return t ? `${["ene–mar", "abr–jun", "jul–sep", "oct–dic"][+t - 1]} ${y}` : p; };
const sin = t => String(t).normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().replace(/[^A-Z]/g, "");
const LOC_NOMBRE = {CANDELARIA: "La Candelaria", MARTIRES: "Los Mártires"};
const normLoc = n => LOC_NOMBRE[sin(n)] || n;
const listaY2 = t => t.length < 2 ? t.join("") : t.slice(0, -1).join(", ") + " y " + t.at(-1);

// Minigráfica de las tarjetas del resumen
function mini(id, etiquetas, valores, color, tipo = "line") {
  dibujar(id, {type: tipo, data: {labels: etiquetas, datasets: [{data: valores, borderColor: color, backgroundColor: color, borderWidth: 2, pointRadius: 0, tension: .3, fill: false, spanGaps: true, borderRadius: 3}]},
    options: {responsive: true, maintainAspectRatio: false, animation: false, plugins: {legend: {display: false}, tooltip: {enabled: false}, gobiernos: {activo: false}},
      scales: {x: {display: false}, y: {grid: {color: css("--line")}, ticks: {color: css("--muted"), maxTicksLimit: 3, font: {size: 10},
        callback: v => Math.abs(v) >= 1e12 ? fmt(v / 1e12, 0) + " bill." : Math.abs(v) >= 1e6 ? fmt(v / 1e6, 1) + " M" : Math.abs(v) >= 1e3 ? fmt(v / 1e3, 0) + " mil" : fmt(v, v < 10 ? 1 : 0)}}}}});
}

// Barras verticales agrupadas o apiladas por año (para series anuales con pocas categorías)
function barrasAnuales(canvasId, etiquetas, series, {apilado = false, fmtValor = v => fmt(v, 0), fmtX = x => x} = {}) {
  return dibujar(canvasId, {type: "bar",
    data: {labels: etiquetas.map(fmtX), datasets: series.map(s => ({label: s.label, data: s.data, backgroundColor: s.color, borderRadius: 4, hidden: !!ocultas[canvasId]?.has(s.label)}))},
    options: {responsive: true, maintainAspectRatio: false, interaction: {mode: "index", intersect: false},
      plugins: {legend: {display: series.length > 1, ...leyendaRecordada(canvasId)}, gobiernos: {activo: false},
        tooltip: {callbacks: {label: c => `${c.dataset.label}: ${fmtValor(c.raw)}`, footer: c => apilado ? `Total: ${fmtValor(c.reduce((s, x) => s + (x.raw || 0), 0))}` : ""}}},
      scales: {x: {stacked: apilado, grid: {display: false}, ticks: {color: css("--muted")}}, y: {stacked: apilado, beginAtZero: true, grid: {color: css("--line")}, ticks: {color: css("--muted"), callback: v => fmtValor(v)}}}}}, {nueva: true});
}

// ------------------------------------------------------------ mapa de Bogotá por localidad
// valores = {localidad: número}. Sumapaz (rural) no se dibuja pero sí aparece en las listas.
async function mapaLoc(contId, valores, opts = {}) {
  const M = await json("web/mapa_localidades.json"), c = $(contId);
  const f = opts.fmtValor || (v => fmt(v, 1));
  const claro = css("--accent-soft"), fuerte = css("--grafica"), gris = css("--chip");
  const divergente = !!opts.divergente;
  if (!c.dataset.listo) {
    c.innerHTML = `<div class="mapa-wrap"><div><div class="mapa-box"><svg viewBox="0 0 ${M.ancho} ${M.alto}" role="img" aria-label="Mapa de Bogotá por localidad">
      ${Object.entries(M.localidades).map(([k, d]) => `<path data-k="${normLoc(k)}" d="${d}"></path>`).join("")}</svg><div class="mapa-tip" hidden></div></div>
      <div class="mapa-ley"><div class="grad"></div><div class="ext"><span class="mn"></span><span class="mx"></span></div></div><p class="hint" style="margin-top:4px">Sin Sumapaz, que es rural y ocupa casi la mitad del mapa.</p></div>
      <div class="mapa-lado"></div></div>`;
    c.dataset.listo = 1;
  }
  const svg = c.querySelector("svg"), tip = c.querySelector(".mapa-tip"), caja = c.querySelector(".mapa-box");
  const vals = Object.entries(valores).filter(([, v]) => v != null && isFinite(v));
  const mn = Math.min(...vals.map(x => x[1])), mx = Math.max(...vals.map(x => x[1]));
  const lim = Math.max(Math.abs(mn), Math.abs(mx)) || 1;
  const color = v => divergente ? (v >= 0 ? mezcla(css("--panel"), css("--rojo"), .15 + .85 * Math.min(1, v / lim)) : mezcla(css("--panel"), css("--verde"), .15 + .85 * Math.min(1, -v / lim)))
                                : mezcla(claro, fuerte, mx > mn ? .08 + .92 * (v - mn) / (mx - mn) : 1);
  const orden = vals.slice().sort((a, b) => b[1] - a[1]);
  const puesto = k => orden.findIndex(x => x[0] === k) + 1;
  const marcar = k => { svg.querySelectorAll("path").forEach(p => p.classList.toggle("sel", p.dataset.k === k)); c.querySelectorAll(".mapa-lado li").forEach(li => li.classList.toggle("sel", li.dataset.k === k)); };
  const mostrar = (k, x, y) => {
    const v = valores[k];
    tip.innerHTML = `<b>${k}</b>${v == null ? `<span class="x">Sin dato</span>` : `<span class="v">${f(v)}</span><div class="x">Puesto ${puesto(k)} de ${orden.length} (1 = el más alto)</div>`}` + (opts.extra ? `<div class="x">${opts.extra(k) || ""}</div>` : "");
    tip.style.left = x + "px"; tip.style.top = y + "px"; tip.hidden = false;
  };
  svg.querySelectorAll("path").forEach(p => {
    const k = p.dataset.k, v = valores[k];
    p.style.fill = v == null ? gris : color(v);
    const pos = e => { const r = caja.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    p.onmousemove = e => mostrar(k, ...pos(e));
    p.onmouseleave = () => { tip.hidden = true; };
    p.onclick = e => { mostrar(k, ...pos(e)); marcar(k); if (opts.alClic && v != null) opts.alClic(k); };
  });
  c.querySelector(".grad").style.background = divergente ? `linear-gradient(90deg, ${color(-lim)}, ${css("--panel")}, ${color(lim)})` : `linear-gradient(90deg, ${color(mn)}, ${color(mx)})`;
  c.querySelector(".mn").textContent = f(divergente ? -lim : mn); c.querySelector(".mx").textContent = f(divergente ? lim : mx);
  const fila = ([k, v]) => `<li data-k="${k}"><span>${k}</span><span>${f(v)}</span></li>`;
  c.querySelector(".mapa-lado").innerHTML = `<h4>${opts.altos || "Las más altas"}</h4><ol>${orden.slice(0, 5).map(fila).join("")}</ol>` +
    (opts.ciudad ? `<ol><li class="nac" data-k=""><span>${opts.ciudad.n}</span><span>${f(opts.ciudad.v)}</span></li></ol>` : "") +
    `<h4>${opts.bajos || "Las más bajas"}</h4><ol>${orden.slice(-5).reverse().map(fila).join("")}</ol><p class="hint">Pasa el mouse sobre el mapa para ver cada localidad${opts.alClic ? "; tócala para verla en el tiempo" : ""}.</p>`;
  c.querySelectorAll(".mapa-lado li[data-k]").forEach(li => { if (!li.dataset.k) return; li.onclick = () => { marcar(li.dataset.k); if (opts.alClic) opts.alClic(li.dataset.k); }; });
}
