// Pestaña: Seguridad — delitos en Bogotá mes a mes, por localidad, frente a otras ciudades y percepción
const DELITOS = {homicidio: ["Homicidios", "homicidios"], hurto_personas: ["Hurto a personas", "robos a personas"], hurto_residencias: ["Hurto a residencias", "robos a casas y apartamentos"],
  hurto_comercio: ["Hurto a comercio", "robos a negocios"], hurto_vehiculos: ["Hurto de carros y motos", "robos de carros y motos"], hurto_automotores: ["Hurto de carros", "robos de carros"],
  hurto_motos: ["Hurto de motos", "robos de motos"], lesiones: ["Lesiones personales", "casos de lesiones personales"], violencia_intrafamiliar: ["Violencia intrafamiliar", "casos de violencia intrafamiliar"],
  delitos_sexuales: ["Delitos sexuales", "delitos sexuales"], extorsion: ["Extorsión", "extorsiones"], secuestro: ["Secuestro", "secuestros"], homicidio_transito: ["Muertes en accidentes de tránsito", "muertes en las vías"]};
const POCO_DENUNCIADOS = ["hurto_personas", "hurto_residencias", "hurto_comercio", "extorsion", "violencia_intrafamiliar", "delitos_sexuales", "lesiones"];
registrar("seguridad", (() => {
  let S = null;
  const st = {d: "homicidio", ld: "homicidio", lm: "tasa", lp: null, cd: "homicidio", ca: null, pi: "inseguridad_ciudad"};
  // índices del último mes completo y del año corrido
  const corte = () => { const M = S.meses, iu = M.length - 1, y = +M[iu].slice(0, 4), m = +M[iu].slice(5, 7); return {M, iu, y, m}; };
  const anioCorrido = (d, y, m) => { const X = S.delitos[d]; let s = 0; S.meses.forEach((f, i) => { if (+f.slice(0, 4) === y && +f.slice(5, 7) <= m) s += X[i] || 0; }); return s; };
  const doce = (X, i) => i < 11 ? null : sumaArr(X.slice(i - 11, i + 1));

  async function iniciar() {
    S = await json("web/seguridad.json");
    opciones($("seg-delito"), Object.keys(S.delitos).map(k => [k, DELITOS[k][0]]), st.d);
    $("seg-delito").onchange = () => { st.d = $("seg-delito").value; mes(); };
    if (S.localidades) {
      const L = S.localidades, ds = Object.keys(L.datos["12"]["Kennedy"]);
      opciones($("seg-loc-delito"), ds.map(k => [k, DELITOS[k]?.[0] || k]), st.ld);
      $("seg-loc-delito").onchange = () => { st.ld = $("seg-loc-delito").value; loc(); };
      const ya = L.anios.at(-1), cm = Math.min(...L.cortes);
      const per = [...(cm < 12 ? [[`${cm}|${ya}`, `Enero a ${MESES_L[cm - 1]} de ${ya}`]] : []), ...L.anios.filter(a => a >= 2023 && (a < ya || cm === 12)).reverse().map(a => [`12|${a}`, `Todo ${a}`])];
      st.lp = per[0][0];
      opciones($("seg-loc-per"), per, st.lp);
      $("seg-loc-per").onchange = () => { st.lp = $("seg-loc-per").value; loc(); };
      seg("seg-loc-med", v => { st.lm = v; loc(); });
    } else $("seg-loc-mapa").closest("section").hidden = true;
    const C = S.ciudades, dsC = Object.keys(Object.values(C.datos)[0].delitos);
    opciones($("seg-ciu-delito"), dsC.map(k => [k, DELITOS[k][0]]), st.cd);
    $("seg-ciu-delito").onchange = () => { st.cd = $("seg-ciu-delito").value; ciudades(); };
    const completos = C.anios.filter(a => a < corte().y || corte().m === 12);
    st.ca = String(completos.at(-1));
    opciones($("seg-ciu-anio"), completos.slice().reverse().map(a => [a, a]), st.ca);
    $("seg-ciu-anio").onchange = () => { st.ca = $("seg-ciu-anio").value; ciudades(); };
    seg("seg-per-ind", v => { st.pi = v; percepcion(); });
  }

  function mes() {
    const k = corte(), X = S.delitos[st.d], [nom, plural] = DELITOS[st.d];
    $("seg-mes-t").textContent = `${nom} en Bogotá, mes a mes`;
    $("seg-mes-h").textContent = (POCO_DENUNCIADOS.includes(st.d) ? "Ojo: es un delito que se denuncia poco, así que un aumento puede ser más casos o más denuncias. " : "") + "Usa “Por año” para comparar años completos.";
    serie("seg-mes", S.meses, [{label: nom, data: X, color: css("--grafica"), tipo: "bar"}], {agregar: "suma", fmtValor: v => fmt(v, 0), eje0: true, despues: (i0, i1) => {
      const a = anioCorrido(st.d, k.y, k.m), b = anioCorrido(st.d, k.y - 1, k.m), ult = X[k.iu], ant = X[k.iu - 12];
      const rango = sumaArr(X.slice(i0, i1 + 1)), n = i1 - i0 + 1;
      let t = `En <strong>${etqMesLargo(S.meses[k.iu])}</strong> hubo <strong>${fmt(ult, 0)} ${plural}</strong>` + (ant != null ? ` (${fmt(ant, 0)} en el mismo mes de ${k.y - 1}). ` : ". ");
      t += `De enero a ${MESES_L[k.m - 1]} de ${k.y} van <strong>${fmt(a, 0)}</strong>, ${b ? `${a >= b ? "más" : "menos"} que los ${fmt(b, 0)} del mismo periodo de ${k.y - 1} (${cambioPct(a, b)}). ` : ""}`;
      if (n > 13) t += `En los ${n} meses que estás viendo el promedio es de ${fmt(rango / n, 0)} al mes. `;
      if (st.d === "homicidio") { const p = S.poblacion[String(k.y)] || S.poblacion[String(k.y - 1)]; t += `En los últimos 12 meses la tasa fue de ${fmt(doce(X, k.iu) / p * 1e5, 1)} homicidios por cada 100.000 habitantes.`; }
      $("seg-mes-txt").innerHTML = t;
    }});
  }

  // ---------------------------------------------------------- localidades
  function locValores() {
    const L = S.localidades, [hm, a] = st.lp.split("|"), D = L.datos[hm], ia = L.anios.indexOf(+a);
    const v = {}, base = {}, casos = {};
    for (const [lc, X] of Object.entries(D)) {
      if (lc === "Sin localización" || !X[st.ld]) continue;
      const c = X[st.ld][ia], c0 = X[st.ld][ia - 1], p = L.poblacion[lc]?.[ia];
      casos[lc] = c; base[lc] = c0;
      v[lc] = st.lm === "casos" ? c : st.lm === "tasa" ? (p ? c / p * 1e5 : null) : (c0 ? (c / c0 - 1) * 100 : null);
    }
    return {v, casos, base, hm: +hm, a: +a, ia};
  }
  function loc() {
    const L = S.localidades, {v, casos, base, hm, a, ia} = locValores(), [nom, plural] = DELITOS[st.ld] || [st.ld, st.ld];
    const periodo = hm === 12 ? `en ${a}` : `de enero a ${MESES_L[hm - 1]} de ${a}`;
    const quiebre = st.ld.startsWith("hurto") && st.lm === "cambio" && a === 2023;
    $("seg-loc-t").textContent = `${nom} por localidad, ${periodo}`;
    $("seg-loc-h").textContent = st.lm === "tasa" ? `Casos por cada 100.000 habitantes de la localidad${hm < 12 ? " en lo que va del año" : ""}. Así se pueden comparar localidades grandes y pequeñas.`
      : st.lm === "casos" ? "Número de casos registrados en cada localidad." : `Cuánto subieron (rojo) o bajaron (verde) los casos frente al mismo periodo de ${a - 1}.`;
    const totC = sumaArr(Object.values(casos)), totB = sumaArr(Object.values(base)), pb = L.poblacion["Bogotá"]?.[ia];
    const ciudad = st.lm === "tasa" ? {n: "Bogotá", v: pb ? totC / pb * 1e5 : null} : st.lm === "casos" ? null : {n: "Bogotá", v: totB ? (totC / totB - 1) * 100 : null};
    const fv = st.lm === "cambio" ? (x => (x > 0 ? "+" : "") + fmt(x, 1) + "%") : st.lm === "tasa" ? (x => fmt(x, x < 10 ? 1 : 0)) : (x => fmt(x, 0));
    if (quiebre) { $("seg-loc-txt").innerHTML = "Para los hurtos no se puede comparar 2023 con 2022: ese año cambió la forma de contar (ver la nota de abajo). Escoge otro año."; }
    mapaLoc("seg-loc-mapa", quiebre ? {} : v, {fmtValor: fv, divergente: st.lm === "cambio", ciudad: ciudad?.v != null ? ciudad : null,
      altos: st.lm === "cambio" ? "Donde más subió" : "Las más altas", bajos: st.lm === "cambio" ? "Donde más bajó" : "Las más bajas",
      extra: k => `${fmt(casos[k], 0)} casos${base[k] != null ? ` (${fmt(base[k], 0)} un año antes)` : ""}`, alClic: k => locTiempo(k)});
    if (!quiebre) {
      const orden = Object.entries(v).filter(x => x[1] != null).sort((x, y) => y[1] - x[1]);
      const top = orden.slice(0, 3).map(x => x[0]), conc = sumaArr(Object.entries(casos).sort((x, y) => y[1] - x[1]).slice(0, 5).map(x => x[1])) / totC * 100;
      let t = `${periodo[0].toUpperCase() + periodo.slice(1)} se registraron <strong>${fmt(totC, 0)} ${plural}</strong> en Bogotá` + (totB ? ` (${cambioPct(totC, totB)} frente al mismo periodo del año anterior). ` : ". ");
      if (st.lm === "tasa") t += `Por habitante, el problema es mayor en <strong>${listaY2(top)}</strong>. ` + (orden.some(x => x[0] === "La Candelaria" || x[0] === "Santa Fe" || x[0] === "Los Mártires") && st.ld !== "violencia_intrafamiliar" ? "Las localidades del centro salen altas porque reciben mucha más gente de la que vive allí. " : "");
      else if (st.lm === "casos") t += `Cinco localidades concentran el ${fmt(conc, 0)}% de los casos; las que más tienen son ${listaY2(top)}, que también son de las más pobladas. `;
      else { const sub = orden.filter(x => x[1] > 0).length; t += `Subió en ${sub} de ${orden.length} localidades. ${orden[0][1] > 0 ? `El mayor aumento fue en ${orden[0][0]} (${fv(orden[0][1])})` : ""}${orden.at(-1)[1] < 0 ? `; la mayor baja, en ${orden.at(-1)[0]} (${fv(orden.at(-1)[1])}).` : "."} En localidades pequeñas, pocos casos mueven mucho el porcentaje.`; }
      $("seg-loc-txt").innerHTML = t;
    }
    $("seg-loc-aviso").innerHTML = st.ld.startsWith("hurto") ? "<strong>Ojo con los hurtos antes de 2023.</strong> En la serie de la Secretaría de Seguridad, los robos de 2018 a 2022 son mucho más altos que los que registró la Policía en esos mismos años (por ejemplo, el doble en hurto a personas), y desde 2023 las dos fuentes coinciden. Es un cambio en la forma de contar, no una baja real del delito, así que por localidad solo se comparan los años desde 2023. Para ver la tendencia de largo plazo usa la gráfica de arriba, que siempre usa la misma fuente."
      : "Las cifras por localidad son de la Secretaría de Seguridad con datos de la Policía y pueden diferir un poco del total de arriba por casos sin localidad.";
  }
  function locTiempo(k) {
    const L = S.localidades, X = L.datos["12"][k]?.[st.ld];
    if (!X) return;
    const desde = st.ld.startsWith("hurto") ? L.anios.indexOf(2023) : 0;
    const et = L.anios.slice(desde).filter((a, i) => X[desde + i] != null).map(String);
    const tasa = L.anios.slice(desde).map((a, i) => { const c = X[desde + i], p = L.poblacion[k]?.[desde + i]; return c != null && p ? c / p * 1e5 : null; }).filter((x, i) => X[desde + i] != null);
    const casos = X.slice(desde).filter(x => x != null);
    enElTiempo("seg-loc-tiempo", `${k}: ${(DELITOS[st.ld]?.[0] || st.ld).toLowerCase()} por año`, et, [{label: "Casos", data: casos, color: css("--grafica"), tipo: "bar"}, {label: "Por 100.000 habitantes", data: tasa, color: css("--s2"), ancho: 2.5, puntos: true, eje: "y2"}],
      {gobiernos: false, eje0: true, fmtValor: v => fmt(v, 0), fmtValor2: v => fmt(v, 1), nota: (st.ld.startsWith("hurto") ? "Desde 2023, cuando la fuente empezó a contar igual que la Policía. " : "") + "Años completos. Toca otra localidad para cambiarla."});
  }

  // ---------------------------------------------------------- ciudades
  function ciudades() {
    const C = S.ciudades, ia = C.anios.indexOf(+st.ca), [nom, plural] = DELITOS[st.cd];
    const items = Object.entries(C.datos).map(([cod, x]) => ({id: cod, n: x.n, v: x.delitos[st.cd]?.[ia] != null && x.pob[ia] ? x.delitos[st.cd][ia] / x.pob[ia] * 1e5 : null, resaltar: cod === "11001"}))
      .filter(x => x.v != null).sort((a, b) => b.v - a.v);
    $("seg-ciu-t").textContent = `${nom} por cada 100.000 habitantes, ${st.ca}`;
    barras("seg-ciu", items, {fmtValor: v => fmt(v, 1), alto: 24, alClic: x => {
      const X = C.datos[x.id], et = C.anios.filter(a => a < corte().y || corte().m === 12);
      const tasa = id => et.map(a => { const i = C.anios.indexOf(a), Y = C.datos[id]; return Y.delitos[st.cd][i] != null && Y.pob[i] ? Y.delitos[st.cd][i] / Y.pob[i] * 1e5 : null; });
      enElTiempo("seg-ciu-tiempo", `${nom} por 100.000 habitantes: ${x.n}${x.id !== "11001" ? " y Bogotá" : ""}`, et.map(String),
        [{label: x.n, data: tasa(x.id), color: css("--grafica"), ancho: 3, puntos: true}, ...(x.id !== "11001" ? [{label: "Bogotá", data: tasa("11001"), color: css("--s2"), ancho: 2, puntos: true}] : [])],
        {gobiernos: false, eje0: true, fmtValor: v => fmt(v, 1)});
    }});
    const pos = items.findIndex(x => x.id === "11001") + 1, b = items[pos - 1];
    const prom = sumaArr(items.map(x => x.v)) / items.length;
    $("seg-ciu-txt").innerHTML = `En ${st.ca} Bogotá tuvo <strong>${fmt(b.v, 1)} ${plural} por cada 100.000 habitantes</strong>: puesto ${pos} de ${items.length} ciudades (1 = la más alta). ` +
      `La más alta fue ${items[0].n} (${fmt(items[0].v, 1)}) y la más baja ${items.at(-1).n} (${fmt(items.at(-1).v, 1)}). ` +
      (b.v > prom ? "Bogotá está por encima del promedio de estas ciudades." : "Bogotá está por debajo del promedio de estas ciudades.") +
      (POCO_DENUNCIADOS.includes(st.cd) ? " En delitos que se denuncian poco, una ciudad puede salir alta porque allí la gente denuncia más." : "");
  }

  // ---------------------------------------------------------- percepción
  function percepcion() {
    const P = S.percepcion, X = P.series[st.pi], et = P.anios.map(String);
    const comp = X["28 ciudades"] ? "28 ciudades" : "13 ciudades";
    const txt = {inseguridad_ciudad: ["Personas que se sienten inseguras en su ciudad", "se sienten inseguras en la ciudad"], inseguridad_barrio: ["Personas que se sienten inseguras en su barrio", "se sienten inseguras en su barrio"],
      victimizacion: ["Personas que fueron víctimas de algún delito en el año", "fueron víctimas de algún delito"], denuncia: ["Víctimas que denunciaron el delito", "de las víctimas denunciaron"]}[st.pi];
    $("seg-per-h").textContent = `${txt[0]}, en porcentaje. Encuesta del DANE a personas de 15 años o más. Los años sin punto son años sin dato publicado.`;
    serie("seg-per", et, [{label: "Bogotá", data: X["Bogotá"], color: css("--grafica"), ancho: 3, puntos: true}, {label: `Promedio de ${comp}`, data: X[comp] || [], color: css("--s2"), ancho: 2, puntos: true, dash: [5, 4]}],
      {gobiernos: false, inicio: 0, fmtValor: v => fmt(v, 1) + "%", atajos: [["Todo", 0]], despues: () => {
        const b = X["Bogotá"], i = ultimoValido(b), j = (() => { for (let k = i - 1; k >= 0; k--) if (b[k] != null) return k; return -1; })(), c = X[comp]?.[i];
        $("seg-per-txt").innerHTML = `En ${et[i]}, <strong>${fmt(b[i], 0)} de cada 100 bogotanos ${txt[1]}</strong>` + (c != null ? ` (en el promedio de ${comp}: ${fmt(c, 0)})` : "") + ". " +
          (j >= 0 ? `En ${et[j]} eran ${fmt(b[j], 0)}. ` : "") +
          (st.pi === "denuncia" ? "Que la mayoría no denuncie es la razón por la que las cifras de la Policía se quedan cortas." : st.pi.startsWith("inseguridad") ? "La sensación de inseguridad no siempre sigue a los delitos: también pesa lo que la gente ve en noticias y redes." : "");
      }});
  }

  function render() {
    const k = corte(), H = S.delitos.homicidio, P = S.percepcion;
    $("seg-ultima").textContent = `Último mes completo: ${etqMesLargo(S.meses[k.iu])}`;
    const a = anioCorrido("homicidio", k.y, k.m), b = anioCorrido("homicidio", k.y - 1, k.m);
    $("seg-k1").textContent = fmt(a, 0); $("seg-k1d").textContent = `enero a ${MESES[k.m - 1]} ${k.y} · ${cambioPct(a, b)} vs. ${k.y - 1}`;
    const p = S.poblacion[String(k.y)] || S.poblacion[String(k.y - 1)];
    $("seg-k2").textContent = fmt(doce(H, k.iu) / p * 1e5, 1); $("seg-k2d").textContent = `últimos 12 meses (hace un año: ${fmt(doce(H, k.iu - 12) / p * 1e5, 1)})`;
    const c = anioCorrido("hurto_personas", k.y, k.m), d = anioCorrido("hurto_personas", k.y - 1, k.m);
    $("seg-k3").textContent = fmt(c, 0); $("seg-k3d").textContent = `${cambioPct(c, d)} frente a ${k.y - 1} · ${fmt(c / (k.m * 30.4), 0)} al día`;
    const ic = P.series.inseguridad_ciudad["Bogotá"], i = ultimoValido(ic);
    $("seg-k4").textContent = fmt(ic[i], 0) + "%"; $("seg-k4d").textContent = `encuesta del DANE, ${P.anios[i]}`;
    mes(); if (S.localidades) loc(); ciudades(); percepcion();
  }
  return {iniciar, render};
})());
