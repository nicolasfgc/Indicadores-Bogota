// Pestaña: Plata de la ciudad — deuda, ingresos y gastos de la administración central (Secretaría de Hacienda)
registrar("plata", (() => {
  let F = null;
  const COL_ING = {"Industria y comercio (ICA)": "--s1", "Predial": "--s3", "Vehículos": "--s4", "Otros impuestos": "--s5", "Transferencias de la Nación": "--s2",
    "Multas, tasas y otros": "--s6", "Utilidades de empresas del Distrito": "--s7", "Préstamos y bonos": "--s8", "Otros recursos de capital": "--s9"};

  async function iniciar() { F = await json("web/finanzas.json"); }
  const anioEt = (P, i) => { const m = P.series.meses?.[i]; return m && m < 12 ? `${P.periodos[i]} (hasta ${MESES[m - 1]})` : P.periodos[i]; };

  function deuda() {
    const D = F.deuda, M = D.periodos.map(p => p + "-01"), T = D.series.total;
    serie("pla-deuda", M, [{label: "Total", data: T, color: css("--grafica"), ancho: 3}, {label: "Deuda interna", data: D.series.interna, color: css("--s3"), ancho: 2},
      {label: "Deuda externa", data: D.series.externa, color: css("--s2"), ancho: 2}], {agregar: "fin", fmtValor: v => pesos(v), eje0: true, inicio: 0, despues: (i0, i1) => {
        let k = i1; while (k > i0 && T[k] == null) k--;
        const j = M.indexOf(`${+M[k].slice(0, 4) - 1}${M[k].slice(4)}`), dic = M.indexOf(`${+M[k].slice(0, 4) - 1}-12-01`);
        let t = `A ${etqMesLargo(M[k])} la administración central de Bogotá debía <strong>${pesos(T[k])}</strong>: ${pesos(D.series.interna[k])} a bancos y tenedores de bonos en Colombia y ${pesos(D.series.externa[k])} afuera (${fmt(D.series.externa[k] / T[k] * 100, 0)}%). `;
        if (j >= 0 && T[j]) t += `Un año antes eran ${pesos(T[j])} (${cambioPct(T[k], T[j])}). `;
        else if (dic >= 0 && T[dic]) t += `Al cierre del año anterior eran ${pesos(T[dic])}. `;
        t += "Endeudarse no es malo en sí mismo si la plata va a obras que duran décadas (como el metro); la clave es que los ingresos alcancen para pagarla. La deuda externa además sube o baja con el dólar.";
        $("pla-deuda-txt").innerHTML = t;
      }});
  }

  function ingresos() {
    const I = F.ingresos, cats = Object.keys(COL_ING).filter(c => I.series[c]);
    barrasAnuales("pla-ing", I.periodos, cats.map(c => ({label: c, data: I.series[c], color: css(COL_ING[c])})), {apilado: true, fmtValor: v => pesos(v), fmtX: (x) => anioEt(I, I.periodos.indexOf(x))});
    const k = I.periodos.length - 1, tot = I.series.total[k], S = c => I.series[c]?.[k] || 0;
    const imp = S("Industria y comercio (ICA)") + S("Predial") + S("Vehículos") + S("Otros impuestos");
    $("pla-ing-txt").innerHTML = `En <strong>${anioEt(I, k)}</strong> le entraron a la administración central <strong>${pesos(tot)}</strong>` + (k > 0 ? ` (${cambioPct(tot, I.series.total[k - 1])} frente a ${I.periodos[k - 1]})` : "") + `. ` +
      `De cada $100, <strong>$${fmt(imp / tot * 100, 0)} salieron de impuestos que pagan los bogotanos</strong>: industria y comercio (ICA, lo pagan los negocios) ${pesos(S("Industria y comercio (ICA)"))}, predial ${pesos(S("Predial"))} y vehículos ${pesos(S("Vehículos"))}. ` +
      `$${fmt(S("Transferencias de la Nación") / tot * 100, 0)} llegaron de la Nación, sobre todo para pagar profesores y la salud del régimen subsidiado, y $${fmt(S("Préstamos y bonos") / tot * 100, 0)} fueron préstamos y bonos nuevos.`;
  }

  function gastos() {
    const G = F.gastos, et = G.periodos;
    barrasAnuales("pla-gas", et, [{label: "Inversión", data: G.series["Inversión"], color: css("--grafica")}, {label: "Funcionamiento", data: G.series["Funcionamiento"], color: css("--s2")},
      {label: "Deuda", data: G.series["Deuda"], color: css("--s6")}], {apilado: true, fmtValor: v => pesos(v), fmtX: x => anioEt(G, et.indexOf(x))});
    const k = et.length - 1, tot = G.series.total[k], inv = G.series["Inversión"][k], fun = G.series["Funcionamiento"][k], deu = G.series["Deuda"][k];
    $("pla-gas-txt").innerHTML = `En <strong>${anioEt(G, k)}</strong> la administración central comprometió <strong>${pesos(tot)}</strong>: <strong>$${fmt(inv / tot * 100, 0)} de cada $100 en inversión</strong>, $${fmt(fun / tot * 100, 0)} en funcionamiento y $${fmt(deu / tot * 100, 0)} en pagar deuda. ` +
      `Ojo: en Bogotá buena parte de la “inversión” son los sueldos de profesores, médicos y funcionarios que trabajan en programas, así que no todo es cemento.`;
    // por sector
    const S = F.inversion_sector, ks = S.periodos.length - 1, anio = S.periodos[ks];
    const items = Object.entries(S.series).map(([s, v]) => ({id: s, n: s, v: v[ks]})).filter(x => x.v > 0).sort((a, b) => b.v - a.v);
    const totS = sumaArr(items.map(x => x.v));
    $("pla-sec-t").textContent = `¿En qué se invierte? (${anio})`;
    barras("pla-sec", items, {fmtValor: v => pesos(v), alto: 26, alClic: x => {
      const ents = F.inversion_entidad.entidades.filter(e => e.s === x.id);
      $("pla-sec-tiempo").hidden = false;
      $("pla-sec-tiempo").classList.add("tiempo-box");
      $("pla-sec-tiempo").innerHTML = `<div class="row spread"><h3>${x.n}: entidades (${F.inversion_entidad.anio})</h3><button class="cerrar">Cerrar ✕</button></div>` +
        `<ol class="lista-ent">${ents.map(e => `<li><span>${e.n}</span><span>${pesos(e.v)}</span></li>`).join("")}</ol>`;
      $("pla-sec-tiempo").querySelector(".cerrar").onclick = () => { $("pla-sec-tiempo").hidden = true; };
      irA("pla-sec-tiempo", "center");
    }});
    $("pla-sec-txt").innerHTML = `Educación (${fmt(items.find(x => x.id === "Educación")?.v / totS * 100, 0)}%), movilidad (${fmt(items.find(x => x.id === "Movilidad")?.v / totS * 100, 0)}%) y salud (${fmt(items.find(x => x.id === "Salud")?.v / totS * 100, 0)}%) se llevan la mayor parte. ` +
      `Aquí se suma lo que invierte cada entidad, incluidos los institutos y fondos (como el IDU o el Fondo Financiero de Salud); parte de esa plata se la gira la administración central, así que este total no se puede sumar con el de arriba. “Hacienda y deuda” es la inversión registrada a nombre de la Secretaría de Hacienda y del fondo de pensiones del Distrito (FONCEP).`;
  }

  function render() {
    const D = F.deuda, k = ultimoValido(D.series.total);
    $("pla-ultima").textContent = `Deuda a ${etqMesLargo(D.periodos[k] + "-01")}`;
    $("pla-k1").textContent = pesos(D.series.total[k]); $("pla-k1d").textContent = `a ${etqMesLargo(D.periodos[k] + "-01")}`;
    const I = F.ingresos, ki = I.periodos.length - 1, G = F.gastos, kg = G.periodos.length - 1;
    $("pla-k2").textContent = pesos(I.series.total[ki]); $("pla-k2d").textContent = `recaudo de ${anioEt(I, ki)}`;
    $("pla-k3").textContent = pesos(G.series.total[kg]); $("pla-k3d").textContent = `comprometido en ${anioEt(G, kg)}`;
    $("pla-k4").textContent = `$${fmt(G.series["Inversión"][kg] / G.series.total[kg] * 100, 0)}`; $("pla-k4d").textContent = "van a inversión (programas y obras)";
    deuda(); ingresos(); gastos();
  }
  return {iniciar, render};
})());
