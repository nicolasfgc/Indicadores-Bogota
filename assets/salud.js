// Pestaña: Salud — ocupación hospitalaria, EPS y quejas, niños y nacimientos, suicidio y medicamentos
registrar("salud", (() => {
  let H = null;
  const st = {oc: "intensivo", nac: "nac"};
  const etqDia = f => { const [y, m, d] = f.split("-"); return `${+d} ${MESES[+m - 1]} ${y}`; };

  async function iniciar() {
    H = await json("web/salud.json");
    seg("sal-oc-ind", v => { st.oc = v; ocupacion(); });
    seg("sal-nac-ind", v => { st.nac = v; nacimientos(); });
  }
  const tasaOc = k => H.ocupacion.series[`${k}|ocupadas`].map((v, i) => { const c = H.ocupacion.series[`${k}|camas`][i]; return v != null && c ? v / c * 100 : null; });

  function ocupacion() {
    const O = H.ocupacion, F = O.periodos, t = tasaOc(st.oc), nom = {intensivo: "cuidado intensivo (UCI)", intermedio: "cuidado intermedio", general: "hospitalización general"}[st.oc];
    serie("sal-oc", F, [{label: `Ocupación de ${nom}`, data: t, color: css("--grafica"), ancho: 2.5}, ...(st.oc === "intensivo" ? [{label: "UCI de adultos", data: tasaOc("uci_adulto"), color: css("--s2"), ancho: 2, dash: [5, 4]}] : [])],
      {gobiernos: false, inicio: 0, fmtX: etqDia, atajos: [["Último mes", 30], ["Todo", 0]], fmtValor: v => fmt(v, 1) + "%", referencias: [{y: 90, t: "90%: casi sin camas libres"}], despues: (i0, i1) => {
        const v = t.slice(i0, i1 + 1), k = i1, mx = Math.max(...v.filter(x => x != null)), imx = i0 + v.indexOf(mx);
        const camas = O.series[`${st.oc}|camas`][k], ocup = O.series[`${st.oc}|ocupadas`][k];
        $("sal-oc-txt").innerHTML = `El <strong>${etqDia(F[k])}</strong> estaban ocupadas <strong>${fmt(ocup, 0)} de ${fmt(camas, 0)} camas</strong> de ${nom} en Bogotá (${fmt(t[k], 1)}%). ` +
          `En el periodo que ves, el punto más alto fue ${fmt(mx, 1)}% el ${etqDia(F[imx])}. ` +
          (t[k] >= 90 ? "Con una ocupación así, conseguir cama puede tomar horas o días y los pacientes esperan en urgencias." : t[k] >= 85 ? "Es una ocupación alta: el margen para una temporada de enfermedades respiratorias es poco." : "Hay margen de camas disponibles.") +
          " La Secretaría publica este dato desde febrero de 2026; la historia se va guardando aquí mes a mes.";
      }});
  }

  function eps() {
    const A = H.afiliados, items = A.eps.map(e => ({n: e.n, c: e.c, s: e.s, v: e.c + e.s})), tot = sumaArr(items.map(x => x.v));
    $("sal-eps-t").textContent = `¿En qué EPS están los bogotanos? (${etqMesLargo(A.fecha)})`;
    const top = items.slice(0, 12);
    $("sal-eps").parentElement.style.height = Math.max(200, top.length * 28 + 60) + "px";
    dibujar("sal-eps", {type: "bar", data: {labels: top.map(x => x.n), datasets: [{label: "Contributivo", data: top.map(x => x.c), backgroundColor: css("--s3"), borderRadius: 4}, {label: "Subsidiado", data: top.map(x => x.s), backgroundColor: css("--s2"), borderRadius: 4}]},
      options: {indexAxis: "y", responsive: true, maintainAspectRatio: false, plugins: {legend: {display: true, ...leyendaRecordada("sal-eps")}, gobiernos: {activo: false},
        tooltip: {callbacks: {label: c => `${c.dataset.label}: ${personas(c.raw, 2)}`, footer: c => `Total: ${personas(c.reduce((s, x) => s + x.raw, 0), 2)}`}}},
        scales: {x: {stacked: true, grid: {color: css("--line")}, ticks: {color: css("--muted"), callback: v => personas(v, 1)}}, y: {stacked: true, grid: {display: false}, ticks: {color: css("--ink")}}}}}, {nueva: true});
    const sub = sumaArr(items.map(x => x.s)), t3 = items.slice(0, 3);
    $("sal-eps-txt").innerHTML = `En Bogotá hay <strong>${personas(tot, 2)} de afiliados</strong>; ${fmt(sub / tot * 100, 0)}% en el régimen subsidiado (en el país es cerca de la mitad, porque aquí hay más empleo formal). ` +
      `Las tres más grandes son ${listaY2(t3.map(x => `${x.n} (${personas(x.v, 1)})`))}: juntas tienen ${fmt(sumaArr(t3.map(x => x.v)) / tot * 100, 0)} de cada 100 afiliados. ` +
      `Varias EPS grandes están intervenidas por el Gobierno; lo que les pase se siente directamente en las citas y entregas de medicamentos de la ciudad.`;
  }

  function quejas() {
    const Q = H.quejas, M = Q.meses, tasa = l => Q.series[l].quejas.map((v, i) => v != null && Q.series[l].afiliados[i] ? v / Q.series[l].afiliados[i] * 1e4 : null);
    const b = tasa("Bogotá"), r = tasa("Resto del país");
    serie("sal-quejas", M, [{label: "Bogotá", data: b, color: css("--grafica"), ancho: 3}, {label: "Resto del país", data: r, color: css("--s2"), ancho: 2, dash: [5, 4]}],
      {agregar: "promedio", fmtValor: v => fmt(v, 1), inicio: 36, despues: (i0, i1) => {
        let k = i1; while (k > i0 && b[k] == null) k--;
        const j = k - 12;
        $("sal-quejas-txt").innerHTML = `En <strong>${etqMesLargo(M[k])}</strong> hubo <strong>${fmt(b[k], 1)} quejas por cada 10.000 afiliados</strong> en Bogotá (${fmt(Q.series["Bogotá"].quejas[k], 0)} quejas), frente a ${fmt(r[k], 1)} en el resto del país. ` +
          (j >= 0 && b[j] != null ? `Un año antes eran ${fmt(b[j], 1)}. ` : "") + `${b[k] > r[k] ? "Los bogotanos se quejan bastante más que el resto del país: puede ser peor servicio, pero también que aquí la gente conoce más los canales para quejarse." : ""} En el país, la mayoría de las quejas son por demoras para acceder a citas, autorizaciones y medicamentos.`;
      }});
  }

  function ninos() {
    const N = H.ninos, et = N.periodos, S = N.series, n = et.length - 1, parcial = S.meses_con_dato[n] < 12;
    serie("sal-ninos", et, [{label: "Antes del primer año (mortalidad infantil)", data: S.infantil, color: css("--grafica"), ancho: 3, puntos: true, parcial: parcial ? [n] : []},
      {label: "Antes de los cinco años", data: S.menores5, color: css("--s2"), ancho: 2, puntos: true, parcial: parcial ? [n] : []}],
      {inicio: 0, fmtValor: v => fmt(v, 1), eje0: true, despues: () => {
        const k = parcial ? n - 1 : n, i0 = et.indexOf("2005");
        const des = sumaArr(et.map((a, i) => +a >= +et[k] - 4 && i <= k ? S.muertes_desnutricion[i] : 0)), eda = sumaArr(et.map((a, i) => +a >= +et[k] - 4 && i <= k ? S.muertes_eda[i] : 0));
        $("sal-ninos-txt").innerHTML = `En <strong>${et[k]}</strong> murieron <strong>${fmt(S.infantil[k], 1)} de cada 1.000 bebés</strong> antes de cumplir un año (${fmt(S.muertes_infantiles[k], 0)} bebés)` +
          (i0 >= 0 ? `; en 2005 eran ${fmt(S.infantil[i0], 1)}` : "") + `. Antes de los cinco años, ${fmt(S.menores5[k], 1)} por cada 1.000. ` +
          `En los últimos cinco años murieron ${fmt(des, 0)} niños por desnutrición y ${fmt(eda, 0)} por diarrea en Bogotá: son muertes evitables y cada una cuenta. ` +
          (parcial ? `${et[n]} va hasta ${MESES_L[S.meses_con_dato[n] - 1]} y es preliminar (línea punteada).` : "");
      }});
  }

  function nacimientos() {
    const N = H.ninos, Fc = H.fecundidad;
    if (st.nac === "nac") {
      const et = N.periodos.filter((a, i) => N.series.nacimientos[i] != null && +a >= 2005), idx = et.map(a => N.periodos.indexOf(a)), n = idx.length - 1, parcial = N.series.meses_con_dato[idx[n]] < 12;
      $("sal-nac-h").textContent = "Bebés nacidos vivos de mamás que viven en Bogotá, por año.";
      serie("sal-nac", et, [{label: "Nacimientos", data: idx.map(i => N.series.nacimientos[i]), color: css("--grafica"), tipo: "bar", colores: idx.map((i, k) => k === n && parcial ? aclarar(css("--grafica")) : css("--grafica"))}],
        {inicio: 0, eje0: true, fmtValor: v => fmt(v, 0), despues: () => {
          const k = parcial ? n - 1 : n, a = N.series.nacimientos[idx[k]], b = N.series.nacimientos[idx[0]];
          $("sal-nac-txt").innerHTML = `En <strong>${et[k]}</strong> nacieron <strong>${fmt(a, 0)} bebés</strong> en Bogotá; en ${et[0]} fueron ${fmt(b, 0)}: <strong>${fmt((1 - a / b) * 100, 0)}% menos</strong>. ` +
            "Cada vez nacen menos niños: las familias son más pequeñas y las mujeres tienen hijos más tarde. Eso cambia lo que la ciudad necesitará en el futuro: menos cupos en jardines y colegios y más atención para personas mayores." + (parcial ? ` ${et[n]} todavía no termina (barra clara).` : "");
        }});
    } else {
      const S = Fc.series, et = Fc.periodos, x = S[`Bogotá|${st.nac}`], nac = S[`Bogotá|nac${st.nac}`], chicas = st.nac === "10a14";
      $("sal-nac-h").textContent = chicas ? "Nacimientos por cada 1.000 niñas de 10 a 14 años. En Colombia, todo embarazo antes de los 14 años se considera producto de violencia sexual." : "Nacimientos por cada 1.000 mujeres de 15 a 19 años.";
      serie("sal-nac", et, [{label: chicas ? "Niñas de 10 a 14 años" : "Adolescentes de 15 a 19 años", data: x, color: css("--grafica"), ancho: 3, puntos: true}],
        {inicio: 0, eje0: true, fmtValor: v => fmt(v, chicas ? 2 : 1), despues: () => {
          const k = ultimoValido(x), L = H.fecundidad_loc, top = Object.entries(L.datos).sort((a, b) => b[1] - a[1]).slice(0, 3);
          $("sal-nac-txt").innerHTML = `En <strong>${et[k]}</strong> la tasa fue <strong>${fmt(x[k], chicas ? 2 : 1)} por cada 1.000</strong> (${fmt(nac[k], 0)} ${chicas ? "niñas fueron mamás" : "bebés de mamás adolescentes"}); en ${et[0]} era ${fmt(x[0], chicas ? 2 : 1)} (${fmt(nac[0], 0)}). ` +
            (chicas ? "Aunque ha bajado, cada caso es un delito que debe investigarse." : `Bajó ${fmt((1 - x[k] / x[0]) * 100, 0)}% desde ${et[0]}. Donde más se concentra (15 a 19 años, ${L.anio}): ${listaY2(top.map(([l, v]) => `${l} (${fmt(v, 1)})`))}.`);
        }});
    }
  }

  function suicidio() {
    const U = H.suicidio, et = U.periodos, S = U.series, n = et.length - 1, parcial = S.meses_con_dato[n] < 12;
    serie("sal-sui", et, [{label: "Suicidios", data: S.casos, color: css("--grafica"), tipo: "bar", colores: et.map((a, i) => i === n && parcial ? aclarar(css("--grafica")) : css("--grafica"))},
      {label: "Tasa por 100.000 habitantes", data: S.tasa, color: css("--s2"), ancho: 2.5, puntos: true, eje: "y2"}],
      {inicio: 0, eje0: true, fmtValor: v => fmt(v, 0), fmtValor2: v => fmt(v, 1), despues: () => {
        const k = parcial ? n - 1 : n, h = S["casos|hombre"][k], m = S["casos|mujer"][k];
        const mx = et.reduce((b, a, i) => i <= k && S.tasa[i] > (S.tasa[b] || 0) ? i : b, 0);
        $("sal-sui-txt").innerHTML = `En <strong>${et[k]}</strong> se quitaron la vida <strong>${fmt(S.casos[k], 0)} personas</strong> en Bogotá, ${fmt(S.tasa[k], 1)} por cada 100.000 habitantes. ` +
          `De cada 10, ${fmt(h / (h + m) * 10, 0)} fueron hombres (${fmt(h, 0)} hombres y ${fmt(m, 0)} mujeres). La tasa más alta de la serie fue en ${et[mx]} (${fmt(S.tasa[mx], 1)}). ` +
          (parcial ? `${et[n]} va hasta ${MESES_L[S.meses_con_dato[n] - 1]} (${fmt(S.casos[n], 0)} casos) y es preliminar.` : "");
      }});
  }

  function medicamentos() {
    const D = H.medicamentos, E = D.estados, tot = sumaArr(Object.values(E));
    $("sal-med-t").textContent = `Medicamentos con problemas de abastecimiento (corte del ${etqDia(D.fecha)})`;
    const orden = ["Desabastecido", "En riesgo", "En monitoreo", "No desabastecido"], col = {"Desabastecido": css("--rojo"), "En riesgo": css("--s2"), "En monitoreo": css("--s5"), "No desabastecido": css("--verde")};
    barras("sal-med", orden.filter(k => E[k]).map(k => ({id: k, n: k, v: E[k]})), {fmtValor: v => `${fmt(v, 0)} medicamentos`, alto: 30, colores: x => col[x.id]});
    const C = Object.entries(D.causas).filter(([c]) => !/^ninguna/i.test(c)).slice(0, 8);
    barras("sal-med-causa", C.map(([c, v]) => ({n: c, v})), {fmtValor: v => `${fmt(v, 0)} medicamentos`, alto: 26});
    const P = Object.entries(D.problema_por_prioridad).slice(0, 3);
    $("sal-med-txt").innerHTML = `De ${fmt(tot, 0)} medicamentos vigilados, <strong>${fmt(E["Desabastecido"] || 0, 0)} están desabastecidos</strong> y ${fmt(E["En riesgo"] || 0, 0)} en riesgo de estarlo. ` +
      `Los que tienen problemas son sobre todo para ${listaY2(P.map(([p, v]) => `${p.toLowerCase()} (${v})`))}. ` +
      `Desabastecidos: <span class="chips-med">${D.desabastecidos.slice(0, 40).map(m => `<span>${m}</span>`).join("")}</span>`;
  }

  function render() {
    const t = tasaOc("intensivo"), k = ultimoValido(t), O = H.ocupacion;
    $("sal-ultima").textContent = `Ocupación al ${etqDia(O.periodos[k])}`;
    $("sal-k1").textContent = fmt(t[k], 0) + "%"; $("sal-k1d").textContent = `${fmt(O.series["intensivo|ocupadas"][k], 0)} de ${fmt(O.series["intensivo|camas"][k], 0)} camas, ${etqDia(O.periodos[k])}`;
    const Q = H.quejas, kq = ultimoValido(Q.series["Bogotá"].quejas), q = Q.series["Bogotá"].quejas[kq] / Q.series["Bogotá"].afiliados[kq] * 1e4;
    $("sal-k2").textContent = fmt(q, 1); $("sal-k2d").textContent = `${etqMesLargo(Q.meses[kq])}`;
    const N = H.ninos, n = N.periodos.length - 1, kn = N.series.meses_con_dato[n] < 12 ? n - 1 : n;
    $("sal-k3").textContent = fmt(N.series.infantil[kn], 1); $("sal-k3d").textContent = `muertes de bebés por cada 1.000 nacidos, ${N.periodos[kn]}`;
    $("sal-k4").textContent = fmt(H.medicamentos.estados["Desabastecido"] || 0, 0); $("sal-k4d").textContent = `y ${fmt(H.medicamentos.estados["En riesgo"] || 0, 0)} en riesgo (lista del INVIMA)`;
    ocupacion(); eps(); quejas(); ninos(); nacimientos(); suicidio(); medicamentos();
  }
  return {iniciar, render};
})());
