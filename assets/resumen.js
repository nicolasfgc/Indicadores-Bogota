// Pestaña: Resumen — el dato clave de cada tema, cómo se compara con un año atrás y qué significa
registrar("resumen", (() => {
  let J = {};
  const TARJ = [["hom", "Homicidios", "seguridad", "--s1"], ["hur", "Robos a personas", "seguridad", "--s2"], ["des", "Desempleo", "economia", "--s3"], ["ipc", "Inflación", "economia", "--s4"],
    ["pib", "Crecimiento de la economía", "economia", "--s5"], ["deu", "Deuda del Distrito", "plata", "--s6"], ["uci", "Ocupación de UCI", "salud", "--s7"], ["inf", "Mortalidad infantil", "salud", "--s8"],
    ["edu", "Deserción escolar", "educacion", "--s1"], ["viv", "Venta de vivienda nueva", "vivienda", "--s3"]];
  async function iniciar() {
    const n = ["seguridad", "economia", "finanzas", "salud", "educacion", "vivienda"];
    const r = await Promise.allSettled(n.map(x => json(`web/${x}.json`)));
    n.forEach((x, i) => { if (r[i].status === "fulfilled") J[x] = r[i].value; });
    $("res-tarjetas").innerHTML = TARJ.map(([id, t, tab]) => `<div class="tarjeta" id="r-${id}"><div class="tt"><h3>${t}</h3></div><div class="num" id="r-${id}-num"></div>
      <div class="cambio" id="r-${id}-cam"></div><div class="mini"><canvas id="r-${id}-g"></canvas></div><p id="r-${id}-txt"></p><a class="mas" href="#${tab}">Ver más ›</a></div>`).join("");
  }
  const poner = (id, num, cam, txt) => { $(`r-${id}-num`).textContent = num; $(`r-${id}-cam`).textContent = cam; $(`r-${id}-txt`).innerHTML = txt; };
  const col = id => css(TARJ.find(x => x[0] === id)[3]);
  const quitar = id => { const el = $(`r-${id}`); if (el) el.hidden = true; };
  function intentar(id, fn) { try { fn(); } catch (e) { console.error(id, e); quitar(id); } }

  function render() {
    const S = J.seguridad;
    intentar("hom", () => {
      const M = S.meses, iu = M.length - 1, y = +M[iu].slice(0, 4), m = +M[iu].slice(5, 7), X = S.delitos.homicidio;
      const yc = (yy, d = "homicidio") => sumaArr(M.map((f, i) => +f.slice(0, 4) === yy && +f.slice(5, 7) <= m ? S.delitos[d][i] : 0));
      const a = yc(y), b = yc(y - 1), doce = X.map((v, i) => i < 11 ? null : sumaArr(X.slice(i - 11, i + 1)));
      poner("hom", fmt(a, 0), `enero a ${MESES[m - 1]} de ${y}`, `En el mismo periodo de ${y - 1} fueron ${fmt(b, 0)}: <strong>${a > b ? "subieron" : "bajaron"} ${fmt(Math.abs(a / b - 1) * 100, 1)}%</strong>. Es el delito que mejor se mide, porque casi todos quedan registrados.`);
      mini("r-hom-g", M.slice(-121), doce.slice(-121), col("hom"));
      const c = yc(y, "hurto_personas"), d = yc(y - 1, "hurto_personas"), H = S.delitos.hurto_personas, doceH = H.map((v, i) => i < 11 ? null : sumaArr(H.slice(i - 11, i + 1)));
      poner("hur", fmt(c, 0), `enero a ${MESES[m - 1]} de ${y}`, `${c > d ? "Más" : "Menos"} que los ${fmt(d, 0)} del mismo periodo de ${y - 1} (${cambioPct(c, d)}). Son unos ${fmt(c / (m * 30.4), 0)} al día, y muchos más no se denuncian.`);
      mini("r-hur-g", M.slice(-121), doceH.slice(-121), col("hur"));
    });
    const E = J.economia;
    intentar("des", () => {
      const M = E.empleo.meses, B = E.empleo.series["Bogotá"].td, k = ultimoValido(B);
      poner("des", fmt(B[k], 1) + "%", etqTrim(M[k]), `Hace un año: ${fmt(B[k - 12], 1)}%. ${B[k] < B[k - 12] ? "El desempleo bajó" : "El desempleo subió"}: de cada 100 personas que buscan trabajo en Bogotá, ${fmt(B[k], 0)} no lo consiguen.`);
      mini("r-des-g", M.slice(-61), B.slice(-61), col("des"));
    });
    intentar("ipc", () => {
      const I = E.ipc, B = I.ciudades["Bogotá"].anual, k = ultimoValido(B);
      poner("ipc", fmt(B[k], 2) + "%", `12 meses a ${etqMesLargo(I.meses[k])}`, `Los precios en Bogotá subieron ${fmt(B[k], 2)}% en un año (en el país, ${fmt(I.ciudades["Total nacional"].anual[k], 2)}%). Hace un año: ${fmt(B[k - 12], 2)}%.`);
      mini("r-ipc-g", I.meses.slice(-61), B.slice(-61), col("ipc"));
    });
    intentar("pib", () => {
      const P = E.pib, b = P.series["bogota|PIB total|var_anual"], k = ultimoValido(b), c = P.series["colombia|PIB total|var_anual"][k];
      poner("pib", fmt(b[k], 1) + "%", etqTrimestre(P.periodos[k]), `Frente al mismo trimestre del año anterior. El país creció ${fmt(c, 1)}% en el mismo periodo: Bogotá va ${b[k] > c ? "más rápido" : "más despacio"} que el promedio.`);
      mini("r-pib-g", P.periodos.slice(-24), b.slice(-24), col("pib"), "bar");
    });
    const F = J.finanzas;
    intentar("deu", () => {
      const D = F.deuda, T = D.series.total, k = ultimoValido(T), j = D.periodos.indexOf(`${+D.periodos[k].slice(0, 4) - 1}${D.periodos[k].slice(4)}`);
      poner("deu", pesos(T[k]), `a ${etqMesLargo(D.periodos[k] + "-01")}`, (j >= 0 ? `Un año antes: ${pesos(T[j])} (${cambioPct(T[k], T[j])}). ` : "") + `Es la deuda de la administración central; ${fmt(D.series.externa[k] / T[k] * 100, 0)}% es con bancos y organismos de fuera del país.`);
      mini("r-deu-g", D.periodos, T, col("deu"));
    });
    const H = J.salud;
    intentar("uci", () => {
      const O = H.ocupacion, oc = O.series["intensivo|ocupadas"], cm = O.series["intensivo|camas"], t = oc.map((v, i) => v != null && cm[i] ? v / cm[i] * 100 : null), k = ultimoValido(t);
      const [y, m, d] = O.periodos[k].split("-");
      poner("uci", fmt(t[k], 0) + "%", `${+d} de ${MESES_L[+m - 1]} de ${y}`, `${fmt(oc[k], 0)} de ${fmt(cm[k], 0)} camas de cuidado intensivo ocupadas en clínicas y hospitales de Bogotá. ${t[k] >= 85 ? "Por encima de 85% hay poco margen para emergencias." : "Hay margen de camas."}`);
      mini("r-uci-g", O.periodos, t, col("uci"));
    });
    intentar("inf", () => {
      const N = H.ninos, n = N.periodos.length - 1, k = N.series.meses_con_dato[n] < 12 ? n - 1 : n, X = N.series.infantil, i0 = N.periodos.indexOf("2005");
      poner("inf", fmt(X[k], 1), `por cada 1.000 nacidos vivos, ${N.periodos[k]}`, `Bebés que mueren antes de cumplir un año. En 2005 eran ${fmt(X[i0], 1)}. En ${N.periodos[k]} nacieron ${fmt(N.series.nacimientos[k], 0)} bebés, ${fmt((1 - N.series.nacimientos[k] / N.series.nacimientos[i0]) * 100, 0)}% menos que en 2005.`);
      mini("r-inf-g", N.periodos.slice(i0, k + 1), X.slice(i0, k + 1), col("inf"));
    });
    const X = J.educacion;
    intentar("edu", () => {
      const I = X.indicadores, b = I.bogota.desercion, k = ultimoValido(b);
      poner("edu", fmt(b[k], 1) + "%", `de los estudiantes dejaron el colegio en ${I.anios[k]}`, `En el país fue ${fmt(I.pais.desercion[k], 1)}%. La cobertura neta en Bogotá es ${fmt(I.bogota.cobertura_neta[k], 1)}%: casi todos los niños de 5 a 16 años están en el colegio.`);
      mini("r-edu-g", I.anios.map(String), b, col("edu"));
    });
    const V = J.vivienda;
    intentar("viv", () => {
      const S = V.mercado.series, et = V.mercado.periodos, n = et.length - 1, t = i => ["VIP", "VIS", "No VIS"].reduce((s, x) => s + (S[`ventas|${x}`][i] || 0), 0);
      poner("viv", fmt(t(n), 0), `viviendas nuevas vendidas en ${et[n]}`, `${cambioPct(t(n), t(n - 1))} frente a ${et[n - 1]}. ${fmt(((S["ventas|VIP"][n] || 0) + (S["ventas|VIS"][n] || 0)) / t(n) * 100, 0)} de cada 100 son vivienda de interés social o prioritario.`);
      mini("r-viv-g", et, et.map((a, i) => t(i)), col("viv"), "bar");
    });
  }
  return {iniciar, render};
})());
