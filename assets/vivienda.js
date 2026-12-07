// Pestaña: Vivienda — mercado de vivienda nueva (ventas, lanzamientos, obras, oferta) y peso del arriendo
registrar("vivienda", (() => {
  let V = null;
  const st = {mer: "ventas"};
  const TIPOS = [["VIP", "Prioritaria (VIP)", "--s4"], ["VIS", "Interés social (VIS)", "--s3"], ["No VIS", "No VIS", "--grafica"]];
  async function iniciar() { V = await json("web/vivienda.json"); seg("viv-mer-ind", v => { st.mer = v; mercado(); }); }

  function mercado() {
    const M = V.mercado, et = M.periodos, S = M.series, def = {ventas: ["¿Cuántas viviendas nuevas se venden en Bogotá?", "Unidades vendidas en el año, por tipo de vivienda."],
      lanzamientos: ["¿Cuántos proyectos nuevos salen a la venta?", "Viviendas que los constructores lanzaron al mercado en el año."],
      iniciaciones: ["¿Cuántas viviendas empezaron a construirse?", "Viviendas cuya obra arrancó en el año."], oferta: ["¿Cuántas viviendas nuevas hay disponibles?", "Viviendas en venta al final del año."]}[st.mer];
    $("viv-mer-t").textContent = def[0]; $("viv-mer-h").textContent = def[1] + " La vivienda VIP y VIS tiene precio tope y puede recibir subsidio.";
    barrasAnuales("viv-mer", et, TIPOS.map(([k, n, c]) => ({label: n, data: S[`${st.mer}|${k}`], color: css(c)})), {apilado: true, fmtValor: v => fmt(v, 0)});
    const n = et.length - 1, tot = i => sumaArr(TIPOS.map(([k]) => S[`${st.mer}|${k}`][i])), social = i => (S[`${st.mer}|VIP`][i] || 0) + (S[`${st.mer}|VIS`][i] || 0);
    const mx = et.reduce((b, a, i) => tot(i) > tot(b) ? i : b, 0);
    $("viv-mer-txt").innerHTML = `En <strong>${et[n]}</strong>: <strong>${fmt(tot(n), 0)} viviendas</strong> (${cambioPct(tot(n), tot(n - 1))} frente a ${et[n - 1]}); ${fmt(social(n) / tot(n) * 100, 0)} de cada 100 son de interés social o prioritario. ` +
      `El año más alto de la serie fue ${et[mx]} (${fmt(tot(mx), 0)}). ` + (st.mer === "ventas" ? "Las ventas de vivienda social dependen mucho de los subsidios del Gobierno (Mi Casa Ya) y de las tasas de interés: cuando se recortan los subsidios o suben las tasas, las ventas caen." :
      st.mer === "iniciaciones" ? "Las obras que arrancan hoy son las viviendas que se entregarán en dos o tres años." : "");
  }

  function arriendo() {
    const A = V.arriendo, et = A.periodos, x = A.series["arriendo_ingreso|Arrendatarios|Total"];
    serie("viv-arr", et, [{label: "Arriendo como % del ingreso", data: x, color: css("--grafica"), ancho: 3, puntos: true}], {inicio: 0, gobiernos: false, fmtValor: v => fmt(v, 1) + "%", eje0: true, despues: () => {
      const k = ultimoValido(x);
      $("viv-arr-txt").innerHTML = `En <strong>${et[k]}</strong> los hogares que viven en arriendo destinaban en promedio <strong>${fmt(x[k], 0)}% de su ingreso</strong> a pagarlo (en ${et[0]}, ${fmt(x[0], 0)}%). ` +
        "Se suele considerar que pagar más del 30% del ingreso en vivienda deja muy poco para lo demás. Ojo: la Secretaría del Hábitat cambió la forma de publicar este dato en 2023, no hay dato de 2022 y el de 2025 vino vacío, así que los últimos años no se comparan del todo con los anteriores.";
    }});
  }

  function render() {
    const S = V.mercado.series, et = V.mercado.periodos, n = et.length - 1, t = k => sumaArr(TIPOS.map(([x]) => S[`${k}|${x}`][n]));
    $("viv-ultima").textContent = `Datos de ${et[n]}`;
    $("viv-k1").textContent = fmt(t("ventas"), 0); $("viv-k1d").textContent = `en ${et[n]} · ${cambioPct(t("ventas"), sumaArr(TIPOS.map(([x]) => S[`ventas|${x}`][n - 1])))} vs. ${et[n - 1]}`;
    const soc = (S["ventas|VIP"][n] || 0) + (S["ventas|VIS"][n] || 0);
    $("viv-k2").textContent = fmt(soc / t("ventas") * 100, 0) + "%"; $("viv-k2d").textContent = `${fmt(soc, 0)} viviendas`;
    $("viv-k3").textContent = fmt(t("iniciaciones"), 0); $("viv-k3d").textContent = `viviendas en ${et[n]}`;
    const a = V.arriendo.series["arriendo_ingreso|Arrendatarios|Total"], ka = ultimoValido(a);
    $("viv-k4").textContent = fmt(a[ka], 0) + "%"; $("viv-k4d").textContent = `hogares arrendatarios, ${V.arriendo.periodos[ka]}`;
    mercado(); arriendo();
  }
  return {iniciar, render};
})());
