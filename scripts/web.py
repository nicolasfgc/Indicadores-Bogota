"""
Arma los JSON livianos que lee la página (carpeta web/), uno por pestaña, a partir de los CSV de datos/.
Si una fuente todavía no tiene datos, esa parte se omite y la página lo dice.
"""
import json
import math

import pandas as pd

from comun import DATOS, RAIZ, llave

WEB = RAIZ / "web"
NOMBRES_CIUDAD = {"11001": "Bogotá", "05001": "Medellín", "76001": "Cali", "08001": "Barranquilla", "13001": "Cartagena",
                  "68001": "Bucaramanga", "54001": "Cúcuta", "73001": "Ibagué", "17001": "Manizales", "66001": "Pereira",
                  "50001": "Villavicencio", "52001": "Pasto", "41001": "Neiva", "23001": "Montería", "47001": "Santa Marta",
                  "20001": "Valledupar", "63001": "Armenia", "19001": "Popayán", "15001": "Tunja"}
LOCALIDADES = ["Usaquén", "Chapinero", "Santa Fe", "San Cristóbal", "Usme", "Tunjuelito", "Bosa", "Kennedy", "Fontibón", "Engativá",
               "Suba", "Barrios Unidos", "Teusaquillo", "Los Mártires", "Antonio Nariño", "Puente Aranda", "La Candelaria",
               "Rafael Uribe Uribe", "Ciudad Bolívar", "Sumapaz"]
LOC_LLAVE = {llave(n): n for n in LOCALIDADES} | {"CANDELARIA": "La Candelaria", "MARTIRES": "Los Mártires"}


def limpio(v, d=4):
    if v is None or (isinstance(v, float) and (math.isnan(v) or math.isinf(v))):
        return None
    return round(float(v), d)


def lista(s, d=4):
    return [limpio(v, d) for v in s]


def guardar(nombre, obj):
    WEB.mkdir(exist_ok=True)
    (WEB / nombre).write_text(json.dumps(obj, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"  web/{nombre}: {(WEB / nombre).stat().st_size / 1024:,.0f} KB")


def leer(ruta, **kw):
    p = DATOS / ruta
    return pd.read_csv(p, **kw) if p.exists() else None


def pivote(x, periodos=None):
    """De formato largo (periodo, serie, valor) a {periodos: [...], series: {serie: [...]}}."""
    x = x.copy()
    x["periodo"] = x.periodo.astype(str)
    ps = periodos or sorted(x.periodo.unique())
    t = x.pivot_table(index="periodo", columns="serie", values="valor", aggfunc="first").reindex(ps)
    return {"periodos": ps, "series": {c: lista(t[c]) for c in t.columns}}


def poblacion_loc():
    p = leer("contexto/poblacion_localidades.csv")
    if p is None:
        return {}
    p["loc"] = p.localidad.map(lambda n: "Bogotá" if llave(n) == "BOGOTA" else LOC_LLAVE.get(llave(n)))
    return {(int(a), l): v for a, l, v in zip(p.anio, p["loc"], p.poblacion) if l}


# ---------------------------------------------------------------- seguridad
def seguridad():
    out = {}
    d = leer("otros/delitos_mes.csv")
    t = d.pivot(index="mes", columns="delito", values="valor").sort_index()
    meses = list(t.index)
    # el último mes publicado llega incompleto: se marca como preliminar y no se muestra
    out["preliminar"], meses = meses[-1], meses[:-1]
    t = t.loc[meses]
    out["meses"] = [m[:7] + "-01" for m in meses]
    out["delitos"] = {k: lista(t[k].fillna(0), 0) for k in ["homicidio", "homicidio_transito", "hurto_personas", "hurto_residencias", "hurto_comercio",
                                                             "hurto_vehiculos", "lesiones", "violencia_intrafamiliar", "delitos_sexuales", "extorsion", "secuestro"] if k in t}
    pob = leer("otros/delitos_ciudades.csv", dtype={"cod_muni": str})
    pb = pob[pob.cod_muni == "11001"].groupby("anio").poblacion.first()
    out["poblacion"] = {str(a): int(v) for a, v in pb.items() if not pd.isna(v)}
    c = pob
    anios = sorted(c.anio.unique())
    ciud = {}
    for cod, g in c.groupby("cod_muni"):
        g = g.set_index(["anio", "delito"])
        pobl = g.groupby(level="anio").poblacion.first()
        ciud[cod] = {"n": NOMBRES_CIUDAD.get(cod, cod), "pob": [limpio(pobl.get(a), 0) for a in anios],
                     "delitos": {dl: [limpio(g.valor.get((a, dl)), 0) for a in anios] for dl in sorted(c.delito.unique())}}
    out["ciudades"] = {"anios": [int(a) for a in anios], "datos": ciud}
    p = leer("otros/percepcion.csv")
    p = p[p.anio >= 2019]
    pa = sorted(p.anio.unique())
    out["percepcion"] = {"anios": [int(a) for a in pa], "series": {ind: {lug: [limpio(g.set_index("anio").valor.get(a), 1) for a in pa] for lug, g in gi.groupby("lugar")}
                                                                   for ind, gi in p.groupby("indicador")}}
    loc = leer("seguridad/localidades.csv")
    if loc is not None:
        pl = poblacion_loc()
        loc["loc"] = loc.localidad.map(lambda n: LOC_LLAVE.get(llave(n), "Sin localización"))
        anios = sorted(loc.anio.unique())
        cortes = sorted(loc.hasta_mes.unique())
        datos = {}
        for (hm, lc), g in loc.groupby(["hasta_mes", "loc"]):
            datos.setdefault(str(hm), {})[lc] = {dl: [limpio(gg.set_index("anio").valor.get(a), 0) for a in anios] for dl, gg in g.groupby("delito")}
        out["localidades"] = {"anios": [int(a) for a in anios], "cortes": [int(x) for x in cortes], "datos": datos,
                              "poblacion": {lc: [limpio(pl.get((int(a), lc)), 0) for a in anios] for lc in LOCALIDADES + ["Bogotá"]}}
    guardar("seguridad.json", out)


# ---------------------------------------------------------------- economía
def economia():
    out = {}
    e = leer("otros/empleo.csv")
    meses = sorted(e.fecha.unique())
    out["empleo"] = {"meses": meses, "series": {lug: {m: lista(g[g.medida == m].set_index("fecha").valor.reindex(meses), 2) for m in g.medida.unique()}
                                               for lug, g in e.groupby("lugar")}}
    i = leer("ipc/ciudades.csv")
    if i is not None:
        mi = sorted(i.fecha.unique())
        tot = i[i.division == "Total"]
        bog = i[i.ciudad == "Bogotá"]
        out["ipc"] = {"meses": [m + "-01" for m in mi],
                      "ciudades": {c: {med: lista(g[g.medida == med].set_index("fecha").valor.reindex(mi), 2) for med in ["mensual", "anual"]} for c, g in tot.groupby("ciudad")},
                      "divisiones": {dv: {med: lista(g[g.medida == med].set_index("fecha").valor.reindex(mi), 2) for med in ["mensual", "anual"]}
                                     for dv, g in bog.groupby("division") if dv != "Total"}}
    p = leer("economia/pib.csv")
    if p is not None:
        out["pib"] = pivote(p)
    x = leer("economia/pobreza.csv")
    if x is not None:
        out["pobreza"] = pivote(x)
    guardar("economia.json", out)


# ---------------------------------------------------------------- plata de la ciudad
SECTORES = [("Educación", ["EDUCACION", "ATENEA", "UNIVERSIDADDISTRITAL", "IDEP"]), ("Salud", ["SALUD", "FFDS"]),
            ("Movilidad", ["MOVILIDAD", "DESARROLLOURBANO", "MALLAVIAL", "REHABILITACIONYMANTENIMIENTOVIAL", "TRANSMILENIO", "METRO"]),
            ("Integración social", ["INTEGRACIONSOCIAL", "IDIPRON", "PROTECCIONDELANINEZ"]), ("Seguridad y justicia", ["SEGURIDAD", "BOMBEROS"]),
            ("Vivienda y servicios públicos", ["HABITAT", "VIVIENDA", "SERVICIOSPUBLICOS"]),
            ("Cultura, recreación y deporte", ["CULTURA", "RECREACION", "IDRD", "ARTES", "IDARTES", "FILARMONICA", "PATRIMONIO", "GILBERTOALZATE", "CANALCAPITAL"]),
            ("Ambiente", ["AMBIENTE", "JARDINBOTANICO", "PROTECCIONYBIENESTARANIMAL", "GESTIONDERIESGOS", "IDIGER"]),
            ("Hacienda y deuda", ["HACIENDA", "FONCEP", "PRESTACIONESECONOMICAS"]),
            ("Desarrollo económico", ["DESARROLLOECONOMICO", "IPES", "ECONOMIAPOPULAR", "TURISMO"]),
            ("Mujer", ["MUJER"]), ("Organismos de control", ["CONTRALORIA", "PERSONERIA", "VEEDURIA", "CONCEJO"]),
            ("Gobierno y administración", ["GOBIERNO", "ACCIONCOMUNAL", "PARTICIPACION", "LOCAL", "SECRETARIAGENERAL", "PLANEACION", "CATASTRO", "JURIDICA", "SERVICIOCIVIL", "ESPACIOPUBLICO"])]


def sector(entidad):
    k = llave(entidad)
    for s, claves in SECTORES:
        if any(c in k for c in claves):
            return s
    return "Otros"


def finanzas():
    out = {}
    d = leer("finanzas/deuda.csv")
    if d is not None:
        out["deuda"] = pivote(d)
    i = leer("finanzas/ingresos.csv")
    if i is not None:
        out["ingresos"] = pivote(i)
    g = leer("finanzas/gastos.csv")
    if g is not None:
        tipos = g[~g.serie.str.contains(r"\|")]
        out["gastos"] = pivote(tipos)
        inv = g[g.serie.str.startswith("inversion|")].copy()
        inv["sector"] = inv.serie.str.split("|").str[1].map(sector)
        s = inv.groupby(["periodo", "sector"], as_index=False).valor.sum().rename(columns={"sector": "serie"})
        out["inversion_sector"] = pivote(s)
        ult = str(inv.periodo.max())
        e = inv[inv.periodo.astype(str) == ult].sort_values("valor", ascending=False)
        out["inversion_entidad"] = {"anio": ult, "entidades": [{"n": x.split("|")[1], "s": sector(x.split("|")[1]), "v": limpio(v, 0)} for x, v in zip(e.serie, e.valor) if v > 0]}
    if out:
        guardar("finanzas.json", out)


# ---------------------------------------------------------------- educación
def educacion():
    out = {}
    x = leer("otros/educacion.csv", dtype={"depto": str})
    anios = sorted(x.anio.unique())
    out["indicadores"] = {"anios": [int(a) for a in anios], "bogota": {m: lista(g.set_index("anio").valor.reindex(anios), 2) for m, g in x[x.depto == "11"].groupby("medida")},
                          "pais": {m: lista(g.set_index("anio").valor.reindex(anios), 2) for m, g in x[x.depto == "00"].groupby("medida")}}
    m = leer("otros/matricula.csv")
    am = sorted(m.anio.unique())
    out["matricula"] = {"anios": [int(a) for a in am], "sector": {s: lista(g.groupby("anio").matricula.sum().reindex(am), 0) for s, g in m.groupby("sector")},
                        "nivel": {n: lista(g.groupby("anio").matricula.sum().reindex(am), 0) for n, g in m.groupby("nivel")}}
    s = leer("otros/saber11.csv")
    asb = sorted(s.anio.unique())
    out["saber11"] = {"anios": [int(a) for a in asb], "datos": {f"{l}|{sc}": {md: lista(g2.set_index("anio").valor.reindex(asb), 1) for md, g2 in g.groupby("medida")}
                                                              for (l, sc), g in s.groupby(["lugar", "sector"])}}
    guardar("educacion.json", out)


# ---------------------------------------------------------------- salud
def salud():
    out = {}
    a = leer("otros/afiliados.csv")
    f = a.fecha.max()
    a = a[a.fecha == f]
    p = a.pivot_table(index="eps", columns="regimen", values="afiliados", aggfunc="sum").fillna(0)
    p["total"] = p.sum(axis=1)
    p = p[p.total >= 1000].sort_values("total", ascending=False)
    out["afiliados"] = {"fecha": f, "eps": [{"n": k, "c": int(r.get("contributivo", 0)), "s": int(r.get("subsidiado", 0))} for k, r in p.iterrows()]}
    q = leer("otros/quejas.csv")
    q["fecha"] = q.anio.astype(str) + "-" + q.mes.astype(int).map("{:02d}".format) + "-01"
    mq = sorted(q.fecha.unique())
    out["quejas"] = {"meses": mq, "series": {l: {"quejas": lista(g.set_index("fecha").valor.reindex(mq), 0), "afiliados": lista(g.set_index("fecha").afiliados.reindex(mq), 0)}
                                             for l, g in q.groupby("lugar")}}
    o = leer("salud/ocupacion.csv")
    if o is not None:
        out["ocupacion"] = pivote(o)
    for nombre in ["ninos", "suicidio"]:
        x = leer(f"salud/{nombre}.csv")
        if x is not None:
            out[nombre] = pivote(x)
    fc = leer("salud/fecundidad.csv")
    if fc is not None:
        fc["periodo"] = fc.periodo.astype(str).str[:4]
        out["fecundidad"] = pivote(fc[fc.serie.str.startswith("Bogotá|")])
        ult = fc.periodo.max()
        z = fc[(fc.periodo == ult) & fc.serie.str.endswith("|15a19") & ~fc.serie.str.startswith("Bogotá")]
        out["fecundidad_loc"] = {"anio": ult, "datos": {s.split("|")[0]: limpio(v, 2) for s, v in zip(z.serie, z.valor)}}
    md = leer("salud/medicamentos.csv", dtype=str)
    if md is not None:
        ult = md.fecha.max()
        u = md[md.fecha == ult]
        out["medicamentos"] = {"fecha": ult, "estados": u.estado.value_counts().to_dict(),
                               "problema_por_prioridad": u[u.estado.isin(["Desabastecido", "En riesgo"])].prioridad.str.capitalize().value_counts().to_dict(),
                               "causas": u[u.estado.isin(["Desabastecido", "En riesgo", "En monitoreo"])].causa.str.strip().str.rstrip(".").value_counts().to_dict(),
                               "desabastecidos": sorted(u[u.estado == "Desabastecido"].medicamento.tolist()),
                               "historia": md.groupby(["fecha", "estado"]).size().unstack(fill_value=0).to_dict(orient="index")}
    guardar("salud.json", out)


# ---------------------------------------------------------------- vivienda
def vivienda():
    out = {}
    m = leer("vivienda/mercado.csv")
    if m is not None:
        out["mercado"] = pivote(m)
    h = leer("vivienda/habitabilidad.csv")
    if h is not None:
        a = h[h.serie.isin(["arriendo_ingreso|Arrendatarios|Total"])].copy()
        # la fuente cambió de unidad en 2023 (proporción en vez de porcentaje) y en el último año viene en cero
        a["valor"] = a.valor.map(lambda v: v * 100 if 0 < v < 1 else v)
        a = a[a.valor > 0]
        out["arriendo"] = pivote(a)
    if out:
        guardar("vivienda.json", out)


if __name__ == "__main__":
    print("Datos para la página")
    for fn in (seguridad, economia, finanzas, educacion, salud, vivienda):
        fn()
