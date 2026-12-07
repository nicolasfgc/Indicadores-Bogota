// Pestaña: Educación — cobertura, deserción, matrícula y Saber 11 de Bogotá frente al país
registrar("educacion", (() => {
  let X = null;
  const st = {ind: "cobertura_neta", mat: "sector", saber: "global"};
  const IND = {cobertura_neta: ["Cobertura neta", "De cada 100 niños y jóvenes de 5 a 16 años, cuántos están en el curso que les corresponde por su edad.", true],
    cobertura_neta_transicion: ["Cobertura neta en transición (preescolar)", "Niños de 5 años en transición, por cada 100.", true],
    cobertura_neta_media: ["Cobertura neta en media (10° y 11°)", "Jóvenes de 15 y 16 años en décimo u once, por cada 100. Es donde más se quedan por fuera.", true],
    desercion: ["Deserción escolar", "De cada 100 estudiantes, cuántos dejaron el colegio durante el año.", false],
    reprobacion: ["Reprobación", "De cada 100 estudiantes, cuántos perdieron el año.", false],
    tamano_promedio_grupo: ["Estudiantes por salón", "Promedio de estudiantes por grupo en colegios oficiales.", false]};

  async function iniciar() {
    X = await json("web/educacion.json");
    opciones($("edu-ind"), Object.keys(IND).filter(k => X.indicadores.bogota[k]).map(k => [k, IND[k][0]]), st.ind);
    $("edu-ind").onchange = () => { st.ind = $("edu-ind").value; indicador(); };
    seg("edu-mat-ver", v => { st.mat = v; matricula(); });
    const meds = ["global", "Matemáticas", "Lectura crítica", "Ciencias naturales", "Sociales y ciudadanas", "Inglés"];
    opciones($("edu-saber-m"), meds.map(m => [m, m === "global" ? "Puntaje global" : m]), st.saber);
    $("edu-saber-m").onchange = () => { st.saber = $("edu-saber-m").value; saber(); };
  }

  function indicador() {
    const I = X.indicadores, et = I.anios.map(String), b = I.bogota[st.ind], p = I.pais[st.ind], [nom, ayuda, bueno] = IND[st.ind];
    const unidad = st.ind === "tamano_promedio_grupo" ? (v => fmt(v, 1)) : (v => fmt(v, 1) + "%");
    $("edu-ind-t").textContent = `${nom}: Bogotá frente al país`;
    $("edu-ind-h").textContent = ayuda;
    serie("edu-ind-g", et, [{label: "Bogotá", data: b, color: css("--grafica"), ancho: 3, puntos: true}, ...(p ? [{label: "Colombia", data: p, color: css("--s2"), ancho: 2, puntos: true, dash: [5, 4]}] : [])],
      {inicio: 0, fmtValor: unidad, despues: () => {
        const k = ultimoValido(b), j = Math.max(0, k - 5);
        let t = `En <strong>${et[k]}</strong>, Bogotá: <strong>${unidad(b[k])}</strong>` + (p?.[k] != null ? ` (país: ${unidad(p[k])})` : "") + `. En ${et[j]} era ${unidad(b[j])}. `;
        if (st.ind.startsWith("cobertura")) t += "La cobertura depende de cuántos niños calcula el DANE que viven en la ciudad (las proyecciones de población, que se han ajustado por la llegada de migrantes); por eso conviene mirarla junto con la matrícula de abajo.";
        if (st.ind === "desercion") { const M = X.matricula, im = M.anios.indexOf(+et[k]), mt = im >= 0 ? Object.values(M.sector).reduce((s, x) => s + (x[im] || 0), 0) : null; if (mt) t += `Son unos ${personas(b[k] / 100 * mt, 0)} estudiantes que dejaron el colegio en el año.`; }
        $("edu-ind-txt").innerHTML = t;
      }});
  }

  function matricula() {
    const M = X.matricula, et = M.anios.map(String), grupos = st.mat === "sector" ? M.sector : M.nivel;
    const orden = st.mat === "sector" ? ["Oficial", "Privado", "Público"].filter(k => grupos[k]).concat(Object.keys(grupos).filter(k => !["Oficial", "Privado", "Público"].includes(k)))
      : ["Preescolar", "Primaria", "Secundaria", "Media", "Adultos y otros programas"].filter(k => grupos[k]);
    const cols = [css("--grafica"), css("--s2"), css("--s3"), css("--s4"), css("--s6")];
    barrasAnuales("edu-mat", et, orden.map((k, i) => ({label: k, data: grupos[k], color: cols[i]})), {apilado: true, fmtValor: v => personas(v, 2)});
    const n = et.length - 1, tot = orden.reduce((s, k) => s + (grupos[k][n] || 0), 0), tot0 = orden.reduce((s, k) => s + (grupos[k][0] || 0), 0);
    const pub = grupos["Oficial"] || grupos["Público"];
    $("edu-mat-txt").innerHTML = `En <strong>${et[n]}</strong> estudiaban <strong>${personas(tot, 2)}</strong> en los colegios de Bogotá; en ${et[0]} eran ${personas(tot0, 2)} (${cambioPct(tot, tot0)}). ` +
      (pub && st.mat === "sector" ? `${fmt(pub[n] / tot * 100, 0)} de cada 100 están en colegios oficiales (públicos y en concesión). ` : "") + "La matrícula baja en buena parte porque nacen menos niños.";
  }

  function saber() {
    const S = X.saber11, et = S.anios.map(String), D = S.datos, g = k => D[k]?.[st.saber] || [];
    const series = [{label: "Bogotá, colegios oficiales", data: g("Bogotá|Público"), color: css("--grafica"), ancho: 2.5, puntos: true},
      {label: "Bogotá, colegios privados", data: g("Bogotá|Privado"), color: css("--s3"), ancho: 2.5, puntos: true},
      {label: "Colombia, oficiales", data: g("Colombia|Público"), color: css("--s2"), ancho: 2, dash: [5, 4]}, {label: "Colombia, privados", data: g("Colombia|Privado"), color: css("--s4"), ancho: 2, dash: [5, 4]}];
    serie("edu-saber", et, series, {inicio: 0, fmtValor: v => fmt(v, st.saber === "global" ? 0 : 1), despues: () => {
      const b = g("Bogotá|Total"), c = g("Colombia|Total"), bo = g("Bogotá|Público"), bp = g("Bogotá|Privado"), co = g("Colombia|Público"), k = ultimoValido(b.length ? b : bo);
      const f = v => fmt(v, st.saber === "global" ? 0 : 1);
      $("edu-saber-txt").innerHTML = `En <strong>${et[k]}</strong> el puntaje de Bogotá fue <strong>${f(b[k])}</strong> frente a ${f(c[k])} del país. ` +
        `Los colegios oficiales de Bogotá (${f(bo[k])}) ${bo[k] > co[k] ? "le ganan" : "están por debajo de"} los oficiales del resto del país (${f(co[k])}), pero la brecha con los privados de la ciudad (${f(bp[k])}) sigue siendo de ${f(bp[k] - bo[k])} puntos.`;
    }});
  }

  function render() {
    const I = X.indicadores, b = I.bogota, k = ultimoValido(b.cobertura_neta), M = X.matricula, n = M.anios.length - 1;
    const tot = Object.values(M.sector).reduce((s, x) => s + (x[n] || 0), 0);
    $("edu-ultima").textContent = `Último año con dato: ${M.anios[n]}`;
    $("edu-k1").textContent = personas(tot, 2); $("edu-k1d").textContent = `matriculados en ${M.anios[n]}`;
    $("edu-k2").textContent = fmt(b.cobertura_neta[k], 1) + "%"; $("edu-k2d").textContent = `${I.anios[k]} · país ${fmt(I.pais.cobertura_neta[k], 1)}%`;
    const kd = ultimoValido(b.desercion);
    $("edu-k3").textContent = fmt(b.desercion[kd], 1) + "%"; $("edu-k3d").textContent = `${I.anios[kd]} · país ${fmt(I.pais.desercion[kd], 1)}%`;
    const S = X.saber11, sg = S.datos["Bogotá|Total"]?.global || [], ks = ultimoValido(sg);
    $("edu-k4").textContent = fmt(sg[ks], 0); $("edu-k4d").textContent = `promedio de ${S.anios[ks]} (país ${fmt(S.datos["Colombia|Total"]?.global[ks], 0)})`;
    indicador(); matricula(); saber();
  }
  return {iniciar, render};
})());
