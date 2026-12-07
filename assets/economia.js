// Pestaña: Empleo y bolsillo — desempleo, inflación, PIB y pobreza de Bogotá
registrar("economia", (() => {
  let E = null;
  const st = {emp: "td", pob: "ipm"};
  const NOM_DIV = {"Alimentos y bebidas no alcohólicas": "Comida y bebidas", "Alojamiento, agua, electricidad, gas y otros combustibles": "Arriendo y servicios públicos",
    "Bebidas alcohólicas y tabaco": "Trago y cigarrillo", "Bienes y servicios diversos": "Otros bienes y servicios", "Educación": "Educación", "Información y comunicación": "Celular e internet",
    "Muebles, artículos para el hogar y para la conservación ordinaria del hogar": "Muebles y aseo del hogar", "Prendas de vestir y calzado": "Ropa y zapatos",
    "Recreación y cultura": "Recreación y cultura", "Restaurantes y hoteles": "Restaurantes y hoteles", "Salud": "Salud", "Transporte": "Transporte"};

  async function iniciar() {
    E = await json("web/economia.json");
    seg("eco-emp-ind", v => { st.emp = v; empleo(); });
    seg("eco-pob-ind", v => { st.pob = v; pobreza(); });
  }

  function empleo() {
    const M = E.empleo.meses, B = E.empleo.series["Bogotá"], C = E.empleo.series["13 ciudades"];
    const nom = {td: ["Tasa de desempleo", "de las personas que buscan trabajo no lo consiguen"], to: ["Tasa de ocupación", "de las personas en edad de trabajar tienen trabajo"],
      tgp: ["Tasa de participación", "de las personas en edad de trabajar trabajan o buscan trabajo"], ocupados: ["Personas con trabajo", ""]}[st.emp];
    const miles = st.emp === "ocupados";
    $("eco-emp-t").textContent = miles ? "¿Cuántas personas trabajan en Bogotá?" : `${nom[0]}: Bogotá frente a las 13 ciudades principales`;
    $("eco-emp-h").textContent = miles ? "Personas con algún trabajo (formal o informal), promedio de tres meses." : "Porcentaje, promedio de tres meses que termina en el mes que se muestra.";
    const f = miles ? (v => personas(v * 1000, 2)) : (v => fmt(v, 1) + "%");
    serie("eco-emp", M, [{label: "Bogotá", data: B[st.emp], color: css("--grafica"), ancho: 3}, ...(miles ? [] : [{label: "13 ciudades", data: C[st.emp], color: css("--s2"), ancho: 2, dash: [5, 4]}])],
      {agregar: miles ? "promedio" : "promedio", fmtValor: f, fmtX: etqTrim, despues: (i0, i1) => {
        const X = B[st.emp]; let k = i1; while (k > i0 && X[k] == null) k--;
        const j = M.indexOf(`${+M[k].slice(0, 4) - 1}${M[k].slice(4)}`), c = C[st.emp][k];
        let t = `En <strong>${etqTrim(M[k])}</strong>: <strong>${f(X[k])}</strong>` + (miles ? " en Bogotá" : ` ${nom[1]} en Bogotá`) + (j >= 0 && X[j] != null ? ` (un año antes: ${f(X[j])}). ` : ". ");
        if (!miles && c != null) t += `En las 13 ciudades principales: ${f(c)}. `;
        if (st.emp === "td") { const des = B.desocupados[k]; if (des != null) t += `Son unas <strong>${personas(des * 1000, 0)} personas</strong> buscando trabajo sin conseguirlo. `; }
        if (miles && j >= 0) t += `Hay ${personas(Math.abs(X[k] - X[j]) * 1000, 0)} personas ${X[k] >= X[j] ? "más" : "menos"} trabajando que un año antes.`;
        $("eco-emp-txt").innerHTML = t;
      }});
  }

  function ipc() {
    const I = E.ipc, M = I.meses, B = I.ciudades["Bogotá"], N = I.ciudades["Total nacional"];
    serie("eco-ipc", M, [{label: "Bogotá", data: B.anual, color: css("--grafica"), ancho: 3}, {label: "Promedio del país", data: N.anual, color: css("--s2"), ancho: 2, dash: [5, 4]}],
      {agregar: "fin", finEsAnual: true, fmtValor: v => fmt(v, 2) + "%", referencias: [{y: 3, t: "Meta del Banco de la República (3%)"}], despues: (i0, i1) => {
        let k = i1; while (k > i0 && B.anual[k] == null) k--;
        const j = k - 12;
        $("eco-ipc-txt").innerHTML = `En <strong>${etqMesLargo(M[k])}</strong> los precios en Bogotá estaban <strong>${fmt(B.anual[k], 2)}% más altos</strong> que un año antes` +
          ` (en todo el país, ${fmt(N.anual[k], 2)}%). ` + (j >= 0 && B.anual[j] != null ? `Hace un año la inflación de Bogotá era ${fmt(B.anual[j], 2)}%: ${B.anual[k] < B.anual[j] ? "los precios siguen subiendo, pero más despacio" : "los precios están subiendo más rápido"}. ` : "") +
          `Solo en ${MESES_L[+M[k].slice(5, 7) - 1]} subieron ${fmt(B.mensual[k], 2)}%. La meta del Banco de la República es 3%.`;
      }});
    // por tipo de gasto
    const k = ultimoValido(B.anual), D = I.divisiones;
    const items = Object.entries(D).map(([dv, x]) => ({id: dv, n: NOM_DIV[dv] || dv, v: x.anual[k]})).filter(x => x.v != null).sort((a, b) => b.v - a.v);
    $("eco-div-t").textContent = `¿Qué subió más en Bogotá? (${etqMesLargo(M[k])})`;
    barras("eco-div", items, {fmtValor: v => fmt(v, 2) + "%", alto: 24, colores: x => x.v > B.anual[k] ? css("--s2") : css("--grafica"),
      alClic: x => enElTiempo("eco-div-tiempo", `${x.n}: inflación de 12 meses en Bogotá`, M, [{label: x.n, data: D[x.id].anual, color: css("--s2"), ancho: 2.5}, {label: "Total Bogotá", data: B.anual, color: css("--grafica"), ancho: 2, dash: [5, 4]}],
        {agregar: "fin", finEsAnual: true, inicio: 36, fmtValor: v => fmt(v, 2) + "%"})});
    const arriba = items.filter(x => x.v > B.anual[k]);
    $("eco-div-txt").innerHTML = `Las barras naranjas son los gastos que suben más rápido que el promedio (${fmt(B.anual[k], 2)}%): <strong>${listaY2(arriba.slice(0, 4).map(x => `${x.n.toLowerCase()} (${fmt(x.v, 1)}%)`))}</strong>. ` +
      `Lo que menos subió fue ${items.at(-1).n.toLowerCase()} (${fmt(items.at(-1).v, 1)}%). Arriendo y servicios públicos es lo que más pesa en el gasto de un hogar bogotano, así que lo que pase ahí se siente mucho en el bolsillo.`;
    // ciudades
    const C = Object.entries(I.ciudades).filter(([c]) => c !== "Total nacional").map(([c, x]) => ({id: c, n: c, v: x.anual[k], resaltar: c === "Bogotá"})).filter(x => x.v != null).sort((a, b) => b.v - a.v);
    $("eco-ciu-t").textContent = `Inflación de 12 meses en las ciudades que mide el DANE (${etqMesLargo(M[k])})`;
    barras("eco-ciu", C, {fmtValor: v => fmt(v, 2) + "%", alto: 22});
    const p = C.findIndex(x => x.id === "Bogotá") + 1;
    $("eco-ciu-txt").innerHTML = `Bogotá está en el puesto <strong>${p} de ${C.length}</strong> (1 = la de mayor inflación). La más alta es ${C[0].n} (${fmt(C[0].v, 2)}%) y la más baja ${C.at(-1).n} (${fmt(C.at(-1).v, 2)}%).`;
  }

  function pib() {
    const P = E.pib, per = P.periodos, S = P.series, b = S["bogota|PIB total|var_anual"], c = S["colombia|PIB total|var_anual"];
    serie("eco-pib", per, [{label: "Bogotá", data: b, color: css("--grafica"), tipo: "bar"}, {label: "Colombia", data: c, color: css("--s2"), ancho: 2.5}],
      {fmtValor: v => fmt(v, 1) + "%", fmtX: etqTrimestre, inicio: 12, atajos: [["3 años", 12], ["10 años", 40], ["Todo", 0]], despues: (i0, i1) => {
        let k = i1; while (k > i0 && b[k] == null) k--;
        const corr = S["bogota|PIB total|corrientes"][k], cc = S["colombia|PIB total|corrientes"][k];
        const anio = per[k].slice(0, 4), ks = per.map((p, i) => p.startsWith(anio) ? i : -1).filter(i => i >= 0 && b[i] != null);
        $("eco-pib-txt").innerHTML = `En <strong>${etqTrimestre(per[k])}</strong> la economía de Bogotá creció <strong>${fmt(b[k], 1)}%</strong> frente al mismo trimestre del año anterior` +
          (c[k] != null ? ` (el país, ${fmt(c[k], 1)}%)` : "") + `. ` + (cc ? `Bogotá produjo ${fmt(corr / cc * 100, 1)}% de todo el PIB del país en ese trimestre. ` : "") +
          (c[k] != null ? (b[k] > c[k] ? "La ciudad está creciendo más rápido que el promedio nacional." : "La ciudad está creciendo más despacio que el promedio nacional.") : "") +
          ` Los datos de los últimos trimestres son preliminares y el DANE los corrige.`;
      }});
    // ramas
    const k = ultimoValido(b), tot = S["bogota|PIB total|corrientes"][k];
    const ramas = Object.keys(S).filter(s => s.startsWith("bogota|") && s.endsWith("|var_anual") && !s.includes("PIB total")).map(s => s.split("|")[1]);
    const items = ramas.map(r => ({id: r, n: `${r} (${fmt(S[`bogota|${r}|corrientes`][k] / tot * 100, 0)}%)`, v: S[`bogota|${r}|var_anual`][k], peso: S[`bogota|${r}|corrientes`][k] / tot})).filter(x => x.v != null).sort((a, b) => b.v - a.v);
    $("eco-ramas-t").textContent = `¿Qué sectores jalaron la economía? (${etqTrimestre(per[k])})`;
    barras("eco-ramas", items, {fmtValor: v => fmt(v, 1) + "%", alto: 26});
    const aporte = items.map(x => ({...x, a: x.v * x.peso})).sort((a, b) => b.a - a.a);
    $("eco-ramas-txt").innerHTML = `Lo que más aportó al crecimiento fue <strong>${aporte[0].id.toLowerCase()}</strong>, porque creció ${fmt(aporte[0].v, 1)}% y pesa ${fmt(aporte[0].peso * 100, 0)}% de la economía` +
      (aporte[1] ? `, seguido de ${aporte[1].id.toLowerCase()}` : "") + `. ` + (aporte.at(-1).v < 0 ? `El que más restó fue ${aporte.at(-1).id.toLowerCase()} (${fmt(aporte.at(-1).v, 1)}%).` : "");
  }

  function pobreza() {
    const P = E.pobreza, per = P.periodos, S = P.series;
    const def = {ipm: ["Pobreza multidimensional", "Porcentaje de personas en hogares con privaciones en educación, salud, trabajo, niñez o vivienda (DANE). Se mide cada año.", v => fmt(v, 1) + "%"],
      pobreza: ["Pobreza por ingresos", "Porcentaje de personas cuyos ingresos no alcanzan para la canasta básica. La fuente de Bogotá solo trae los años de la Encuesta Multipropósito; la línea punteada es la pobreza extrema (no alcanza ni para la comida).", v => fmt(v, 1) + "%"],
      gini: ["Desigualdad (coeficiente de Gini)", "De 0 a 1: entre más alto, más desigual es la repartición del ingreso. Solo años con dato.", v => fmt(v, 3)]}[st.pob];
    $("eco-pob-h").textContent = def[1];
    const x = S[`Bogotá|${st.pob}`], idx = per.map((p, i) => x[i] != null || (st.pob === "pobreza" && S["Bogotá|pobreza_extrema"][i] != null) ? i : -1).filter(i => i >= 0);
    const et = idx.map(i => per[i]);
    const series = [{label: def[0], data: idx.map(i => x[i]), color: css("--grafica"), ancho: 3, puntos: true}];
    if (st.pob === "pobreza") series.push({label: "Pobreza extrema", data: idx.map(i => S["Bogotá|pobreza_extrema"][i]), color: css("--s2"), ancho: 2, puntos: true, dash: [5, 4]});
    serie("eco-pob", et, series, {gobiernos: false, inicio: 0, atajos: [["Todo", 0]], fmtValor: def[2], eje0: st.pob !== "gini", despues: () => {
      const v = idx.map(i => x[i]), k = ultimoValido(v), j = (() => { for (let q = k - 1; q >= 0; q--) if (v[q] != null) return q; return -1; })();
      let t = `En <strong>${et[k]}</strong>: <strong>${def[2](v[k])}</strong>` + (j >= 0 ? ` (en ${et[j]}: ${def[2](v[j])}). ` : ". ");
      if (st.pob === "ipm") { const pob = 7.9e6; t += `Son unas ${personas(v[k] / 100 * pob, 0)} personas. La pobreza multidimensional mide carencias concretas (no tener agua potable, niños por fuera del colegio, empleo informal), no solo plata.`; }
      if (st.pob === "pobreza") t += `Son ${personas(v[k] / 100 * 7.9e6, 1)} de personas, aproximadamente. Cuando la Secretaría de Salud cargue los resultados de la Encuesta Multipropósito 2025, el dato se actualizará solo.`;
      if (st.pob === "gini") t += v[k] > 0.5 ? "Un Gini por encima de 0,5 es alto incluso para América Latina, una de las regiones más desiguales del mundo." : "";
      $("eco-pob-txt").innerHTML = t;
    }});
  }

  function render() {
    const M = E.empleo.meses, B = E.empleo.series["Bogotá"], k = ultimoValido(B.td), j = k - 12;
    $("eco-ultima").textContent = `Desempleo hasta ${etqTrim(M[k])}`;
    $("eco-k1").textContent = fmt(B.td[k], 1) + "%"; $("eco-k1d").textContent = `${etqTrim(M[k])} · hace un año ${fmt(B.td[j], 1)}%`;
    const I = E.ipc, ki = ultimoValido(I.ciudades["Bogotá"].anual);
    $("eco-k2").textContent = fmt(I.ciudades["Bogotá"].anual[ki], 2) + "%"; $("eco-k2d").textContent = `${etqMesLargo(I.meses[ki])} · país ${fmt(I.ciudades["Total nacional"].anual[ki], 2)}%`;
    const b = E.pib.series["bogota|PIB total|var_anual"], kp = ultimoValido(b);
    $("eco-k3").textContent = fmt(b[kp], 1) + "%"; $("eco-k3d").textContent = `${etqTrimestre(E.pib.periodos[kp])}, frente a un año antes`;
    const ip = E.pobreza.series["Bogotá|ipm"], kq = ultimoValido(ip);
    $("eco-k4").textContent = fmt(ip[kq], 1) + "%"; $("eco-k4d").textContent = `de los bogotanos, ${E.pobreza.periodos[kq]}`;
    empleo(); ipc(); pib(); pobreza();
  }
  return {iniciar, render};
})());
