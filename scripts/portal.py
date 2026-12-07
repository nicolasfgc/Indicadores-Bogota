"""
Datos del portal de Datos Abiertos Bogotá (datosabiertos.bogota.gov.co).

Cada conjunto se baja solo si el portal tiene un archivo más nuevo que el último que se leyó (se guarda la fecha
en datos/portal_estado.json). Resultados en formato largo (periodo, serie, valor) en datos/<tema>/<nombre>.csv.

  economia/pib.csv            PIB de Bogotá y de Colombia por trimestre (SDDE, con base en el DANE)
  economia/pobreza.csv        pobreza monetaria, extrema, multidimensional y Gini, Bogotá y localidades (SDS)
  salud/ocupacion.csv         ocupación de camas de hospitalización, cuidado intermedio e intensivo (SDS)
  salud/ninos.csv             mortalidad infantil, en menores de 5 años, por desnutrición y por diarrea; nacimientos (SDS)
  salud/suicidio.csv          suicidios por año y tasa (SDS)
  salud/fecundidad.csv        fecundidad en niñas de 10 a 14 y adolescentes de 15 a 19 (SDS)
  salud/medicamentos.csv      lista de medicamentos con problemas de abastecimiento según el INVIMA (SDS)
  finanzas/deuda.csv          deuda de la administración central por mes (Secretaría de Hacienda)
  finanzas/ingresos.csv       de dónde salen los ingresos de la administración central, por año (Hacienda)
  finanzas/gastos.csv         en qué se gasta: funcionamiento, deuda e inversión, y gasto por entidad (Hacienda)
  vivienda/mercado.csv        ventas, lanzamientos, iniciaciones y oferta de vivienda nueva (Secretaría del Hábitat)
  vivienda/habitabilidad.csv  años de ingreso para comprar vivienda y peso del arriendo en el ingreso (Hábitat)
"""
import io
import json
import os
import re
import sys
import traceback
from pathlib import Path

import pandas as pd

from comun import DATOS, MESES_LARGOS, bajar, guardar, llave, num, otro_repo, portal, recursos

ESTADO = DATOS / "portal_estado.json"
# Para probar sin internet: PORTAL_LOCAL=carpeta con los archivos ya bajados (se buscan por nombre)
LOCAL = os.environ.get("PORTAL_LOCAL")


def leer_bytes(url):
    if LOCAL:
        nombre = url.rsplit("/", 1)[-1]
        for p in Path(LOCAL).rglob("*"):
            if re.fullmatch(r"\d+_" + re.escape(nombre), p.name):
                return p.read_bytes()
        raise FileNotFoundError(nombre)
    return bajar(url)


def tabla(b, nombre, **kw):
    """CSV (con ; o , y en utf-8 o latin-1) o Excel a DataFrame de texto."""
    if nombre.lower().endswith((".xlsx", ".xls")):
        return pd.read_excel(io.BytesIO(b), dtype=str, engine="calamine", **kw)
    for enc in ("utf-8-sig", "latin-1"):
        try:
            t = b.decode(enc)
            break
        except UnicodeDecodeError:
            continue
    sep = ";" if t[:2000].count(";") > t[:2000].count(",") else ","
    d = pd.read_csv(io.StringIO(t), sep=sep, dtype=str, **kw)
    d.columns = [str(c).strip() for c in d.columns]
    return d.dropna(axis=1, how="all")


def largo(filas, carpeta, nombre):
    d = pd.DataFrame(filas, columns=["periodo", "serie", "valor"]).dropna(subset=["valor"])
    guardar(d, carpeta, nombre, ["periodo", "serie"])


def archivo_principal(meta, patron=None, excluir=r"metadat|diccionario|ficha"):
    rs = [r for r in recursos(meta) if not re.search(excluir, (r.get("name", "") + r["url"]).lower())]
    if patron:
        rs = [r for r in rs if re.search(patron, (r.get("name", "") + r["url"]).lower())]
    return rs[0] if rs else None


# ---------------------------------------------------------------- economía
RAMAS = ["Agricultura, ganaderia, caza, silvicultura y pesca", "Explotacion de minas y canteras", "Industrias manufactureras",
         "Construccion", "Comercio al por mayor", "Informacion y comunicaciones", "Actividades financieras y de seguros",
         "Actividades inmobiliarias", "Actividades profesionales", "Administracion publica y defensa",
         "Actividades artisticas", "Transporte y almacenamiento", "Alojamiento y servicios de comida", "Educacion",
         "Actividades de atencion de la salud", "Suministro de electricidad, gas, vapor y aire acondicionado;", "Producto interno bruto"]
NOMBRE_RAMA = {"Agricultura": "Agro", "Explotacion": "Minería", "Industrias": "Industria", "Construccion": "Construcción",
               "Comercio": "Comercio, transporte y restaurantes", "Informacion": "Información y comunicaciones",
               "Actividades financieras": "Finanzas y seguros", "Actividades inmobiliarias": "Inmobiliarias",
               "Actividades profesionales": "Servicios profesionales", "Administracion": "Gobierno, educación y salud",
               "Actividades artisticas": "Entretenimiento y otros", "Suministro": "Electricidad, gas y agua", "Producto": "PIB total"}


def pib(meta):
    r = archivo_principal(meta, r"bd-pib|bd_pib|pib")
    b = leer_bytes(r["url"])
    filas = []
    for hoja, lugar in [("BD CE Bogotá B2015", "bogota"), ("BD CE Colombia B2015", "colombia")]:
        p = pd.read_excel(io.BytesIO(b), sheet_name=hoja, header=None, engine="calamine")
        h = p.index[p[0].astype(str).str.strip() == "Periodo"][0]
        d = p.iloc[h + 1:].dropna(subset=[2]).copy()
        d[0] = d[0].ffill()
        for _, x in d.iterrows():
            act = str(x[2]).strip()
            # solo las grandes ramas (en el DANE, comercio, transporte y restaurantes van juntos; también gobierno, educación y salud)
            clave = next((k for k in NOMBRE_RAMA if act.startswith(k)), None)
            if not clave or (clave in ("Suministro",) and not act.endswith(";")) and lugar == "bogota" and False:
                continue
            if act.startswith("Transporte") or act.startswith("Alojamiento") or act.startswith("Educacion") or act.startswith("Actividades de atencion") \
                    or act.startswith("Actividades de los hogares") or (clave == "Suministro" and "Distribucion" in act):
                continue
            anio = re.match(r"\d{4}", str(x[0]).strip())
            if not anio or pd.isna(x[1]):
                continue
            per = f"{anio.group(0)}-T{int(float(x[1]))}"
            n = NOMBRE_RAMA[clave]
            for col, med in [(3, "corrientes"), (4, "constantes"), (5, "var_anual")]:
                v = num(x[col])
                if v is not None:
                    filas.append((per, f"{lugar}|{n}|{med}", v))
    # en Bogotá "Suministro de electricidad" aparece dos veces (la rama y una subrama); se queda la primera
    d = pd.DataFrame(filas, columns=["periodo", "serie", "valor"]).drop_duplicates(["periodo", "serie"])
    guardar(d, "economia", "pib.csv", ["periodo", "serie"])


def pobreza(meta):
    r = archivo_principal(meta, r"pobreza")
    d = tabla(leer_bytes(r["url"]), r["url"])
    d = d[d["Sexo"].str.contains("Ambos", na=False)]
    nombres = {"Pobreza monetaria": "pobreza", "Pobreza monetaria extrema": "pobreza_extrema", "Coeficiente de Gini": "gini", "IPM": "ipm"}
    filas = []
    for _, x in d.iterrows():
        ind = nombres.get(str(x["Indicador"]).strip())
        if not ind:
            continue
        loc = str(x["Localidad"]).strip()
        lugar = "Bogotá" if llave(loc).startswith("BOGOTA") else loc
        filas.append((str(x["Año"]).strip(), f"{lugar}|{ind}", num(x["Valor"])))
    largo(filas, "economia", "pobreza.csv")


# ---------------------------------------------------------------- salud
def ocupacion(meta):
    r = archivo_principal(meta, r"ocupacion")
    d = tabla(leer_bytes(r["url"]), r["url"])
    d.columns = [llave(c) for c in d.columns]
    grupos = {"general": ["HOSPITALIZACIONCUIDADOBASICONEONATAL", "HOSPITALIZACIONPEDIATRICA", "HOSPITALIZACIONADULTO"],
              "intermedio": ["NEONATALUCIN", "PEDIATRICOUCIN", "ADULTOUCIN"], "intensivo": ["NEONATALUCI", "PEDIATRICOUCI", "ADULTOUCI"],
              "uci_adulto": ["ADULTOUCI"]}
    filas = []
    # por cada fecha y tipo de IPS vienen tres filas: camas ocupadas, camas disponibles y el porcentaje
    for (f, tipo), g in d.groupby(["FECHA", "TIPOIPS"], sort=False):
        g = g[~g.apply(lambda x: x.astype(str).str.contains("%").any(), axis=1)]
        if len(g) < 2:
            continue
        oc, cap = g.iloc[0], g.iloc[1]
        fecha = pd.to_datetime(f, dayfirst=True).strftime("%Y-%m-%d")
        for k, cols in grupos.items():
            filas.append((fecha, f"{k}|ocupadas", sum(num(oc[c]) or 0 for c in cols)))
            filas.append((fecha, f"{k}|camas", sum(num(cap[c]) or 0 for c in cols)))
    x = pd.DataFrame(filas, columns=["periodo", "serie", "valor"]).groupby(["periodo", "serie"], as_index=False).valor.sum()
    # se conserva la historia: el portal publica cada mes un archivo con los meses recientes
    viejo = DATOS / "salud" / "ocupacion.csv"
    if viejo.exists():
        v = pd.read_csv(viejo, dtype={"periodo": str})
        x = pd.concat([v[~v.periodo.isin(x.periodo)], x], ignore_index=True)
    guardar(x, "salud", "ocupacion.csv", ["periodo", "serie"])


def ninos(metas):
    filas = []
    r = archivo_principal(metas["infantil"], r"tm_infantil|infantil")
    d = tabla(leer_bytes(r["url"]), r["url"])
    d = d[d.LOCALIDAD_NOMBRE == "Distrito"]
    d["ANIO"] = d.ANIO.map(num)
    g = d.assign(m=d.CASOS_MENORES1.map(num), nv=d.CASOS_NV.map(num)).groupby("ANIO")[["m", "nv"]].sum()
    meses = d.assign(MES=d.MES.map(num)).groupby("ANIO").MES.max()
    for a, x in g.iterrows():
        if x.nv > 0:
            filas += [(str(int(a)), "infantil", x.m / x.nv * 1000), (str(int(a)), "muertes_infantiles", x.m), (str(int(a)), "nacimientos", x.nv),
                      (str(int(a)), "meses_con_dato", meses[a])]
    r = archivo_principal(metas["menores5"], r"menores5|menores_5|mortalidad")
    d = tabla(leer_bytes(r["url"]), r["url"])
    d = d[d.LOCALIDAD == "Distrito"]
    g = d.assign(m=d.MUERTES.map(num), nv=d.NACIDOS_VIVOS.map(num)).groupby("ANO")[["m", "nv"]].sum()
    for a, x in g.iterrows():
        if x.nv > 0:
            a = re.match(r"\d{4}", str(a)).group(0)
            filas += [(a, "menores5", x.m / x.nv * 1000), (a, "muertes_menores5", x.m)]
    r = archivo_principal(metas["desnutricion"], r"dnt|desnutricion")
    d = tabla(leer_bytes(r["url"]), r["url"])
    d.columns = [llave(c) for c in d.columns]
    d = d[d.LOCALIDAD.map(llave).str.startswith("BOGOTA")]
    pob5 = {}
    for _, x in d.iterrows():
        a = str(int(float(x.ANO)))
        filas += [(a, "desnutricion", num(x.TASA)), (a, "muertes_desnutricion", num(x.MUERTES))]
        pob5[a] = num(x.PROYECCIONPOBLACIONAL)
    r = archivo_principal(metas["eda"], r"eda")
    d = tabla(leer_bytes(r["url"]), r["url"])
    d = d[d.LOCALIDAD.map(llave).str.contains("BOGOTA")]
    for a, n in d.assign(t=d.TOTAL.map(num)).groupby("ANO").t.sum().items():
        a = str(int(float(a)))
        filas.append((a, "muertes_eda", n))
        if pob5.get(a):
            filas.append((a, "eda", n / pob5[a] * 100000))
    largo(filas, "salud", "ninos.csv")


def suicidio(meta):
    r = archivo_principal(meta, r"suicidio_consumado|suicidio")
    d = tabla(leer_bytes(r["url"]), r["url"])
    pob = otro_repo("seguridad", "datos/poblacion/deptos.csv", dtype={"depto": str})
    pob = pob[pob.depto == "11"].set_index("anio").poblacion
    filas = []
    for (a, sexo), n in d.groupby(["ANO_DEL_HECHO", "SEXO_DE_LA_VICTIMA"]).size().items():
        filas.append((str(a), f"casos|{sexo.lower()}", n))
    meses = {}
    for a, g in d.groupby("ANO_DEL_HECHO"):
        n = len(g)
        filas.append((str(a), "casos", n))
        ms = g.MES_DEL_HECHO.map(lambda m: MESES_LARGOS.get(str(m).strip().lower()))
        meses[a] = ms.max()
        filas.append((str(a), "meses_con_dato", meses[a]))
        p = pob.get(int(a))
        if p and meses[a] == 12:
            filas.append((str(a), "tasa", n / p * 100000))
    largo(filas, "salud", "suicidio.csv")


def fecundidad(meta):
    r = archivo_principal(meta, r"fecundidad")
    d = tabla(leer_bytes(r["url"]), r["url"])
    d.columns = [llave(c) for c in d.columns]
    filas = []
    for _, x in d.iterrows():
        lug = str(x.LOCALIDADNOMBRE).strip()
        lug = "Bogotá" if llave(lug).startswith("BOGOTA") else lug
        a = str(x.ANO if "ANO" in d.columns else x.AO)
        filas += [(a, f"{lug}|10a14", num(x.TASA1014)), (a, f"{lug}|15a19", num(x.TASA1519)),
                  (a, f"{lug}|nac10a14", num(x.CONTEO1014)), (a, f"{lug}|nac15a19", num(x.CONTEO1519))]
    largo(filas, "salud", "fecundidad.csv")


def medicamentos(meta):
    r = archivo_principal(meta, r"desabas")
    d = tabla(leer_bytes(r["url"]), r["url"])
    d.columns = [llave(c) for c in d.columns]
    d = d.rename(columns={"MES": "fecha", "NOMBREDELMEDICAMENTO": "medicamento", "ESTADO": "estado", "CAUSA": "causa",
                          "GRUPOFARMACOLOGICO": "grupo", "PRIORIDADENSALUD": "prioridad"})
    d["fecha"] = pd.to_datetime(d.fecha).dt.strftime("%Y-%m-%d")
    d = d[["fecha", "medicamento", "estado", "causa", "grupo", "prioridad"]].dropna(subset=["medicamento"])
    for c in d.columns:
        d[c] = d[c].str.strip()
    e = d.estado.map(llave)
    d["estado"] = e.map(lambda s: "Desabastecido" if s.startswith("DESABA") else "En riesgo" if "RIESGO" in s
                        else "En monitoreo" if "MONITORI" in s else "No desabastecido" if s.startswith("NODESABAST") else "Otro")
    d = d.drop_duplicates(["fecha", "medicamento"])
    viejo = DATOS / "salud" / "medicamentos.csv"
    if viejo.exists():
        v = pd.read_csv(viejo, dtype=str)
        d = pd.concat([v[~v.fecha.isin(d.fecha)], d], ignore_index=True)
    guardar(d, "salud", "medicamentos.csv", ["fecha", "medicamento"])


# ---------------------------------------------------------------- finanzas
def deuda(meta, estado):
    """Un archivo por mes con el saldo de cada crédito o bono. Se leen solo los meses que faltan."""
    destino = DATOS / "finanzas" / "deuda.csv"
    v = pd.read_csv(destino, dtype={"periodo": str}) if destino.exists() else pd.DataFrame(columns=["periodo", "serie", "valor"])
    tiene = set(v.periodo)
    filas = []
    for r in recursos(meta, ("CSV",)):
        if re.search(r"metadat", (r.get("name", "") + r["url"]).lower()):
            continue
        if r["id"] in estado.get("deuda_leidos", []):
            continue
        try:
            d = tabla(leer_bytes(r["url"]), r["url"])
        except Exception as e:  # noqa: BLE001
            print("  no se pudo leer", r["name"], e)
            continue
        cols = [c for c in d.columns if re.search(r"saldo.*\d{1,2}/\d{1,2}/\d{4}", c.lower())]
        if len(cols) < 1:
            print("  sin columna de saldo:", r["name"])
            estado.setdefault("deuda_leidos", []).append(r["id"])
            continue
        col = max(cols, key=lambda c: pd.to_datetime(re.search(r"\d{1,2}/\d{1,2}/\d{4}", c).group(0), dayfirst=True))
        fecha = pd.to_datetime(re.search(r"\d{1,2}/\d{1,2}/\d{4}", col).group(0), dayfirst=True).strftime("%Y-%m")
        estado.setdefault("deuda_leidos", []).append(r["id"])
        if fecha in tiene:
            continue
        cod = d.iloc[:, 0].astype(str).str.strip()
        ok = cod.str.fullmatch(r"\d{6,}")
        x = d[ok].copy()
        x["saldo"] = x[col].map(num).fillna(0)
        x["tipo"] = cod[ok].str[0].map({"6": "interna", "5": "externa"}).fillna("otra")
        tot = x.groupby("tipo").saldo.sum()
        filas += [(fecha, "total", x.saldo.sum())] + [(fecha, t, s) for t, s in tot.items()]
        tiene.add(fecha)
        print("  deuda", fecha, f"{x.saldo.sum() / 1e12:,.2f} billones")
    if filas:
        v = pd.concat([v, pd.DataFrame(filas, columns=v.columns)], ignore_index=True)
        guardar(v, "finanzas", "deuda.csv", ["periodo", "serie"])


MESES_COL = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"]


def presupuesto_archivo(r):
    d = tabla(leer_bytes(r["url"]), r["url"])
    d.columns = [str(c).strip() for c in d.columns]
    if "Código Rubro" not in d.columns:
        cand = [c for c in d.columns if llave(c) in ("CODIGORUBRO", "RUBRO")]
        if not cand:
            return None, None
        d = d.rename(columns={cand[0]: "Código Rubro"})
    meses = [c for c in MESES_COL if c in d.columns]
    con = [m for m in meses if d[m].map(num).fillna(0).abs().sum() > 0]
    if not con:
        return None, None
    ult = con[-1]
    vig = str(d["Vigencia"].dropna().iloc[0]).strip()[:4] if "Vigencia" in d.columns else None
    d["codigo"] = d["Código Rubro"].astype(str).str.strip()
    t = d[[c for c in d.columns if llave(c) == "TIPODEENTIDAD"][0]].astype(str).map(llave)
    d["tipo"] = t.map(lambda x: "AC" if x in ("AC", "ADMINISTRACIONCENTRAL") else "EP" if x.startswith("EP") or x.startswith("ESTABLECIMIENTO") else x)
    d["entidad"] = d[[c for c in d.columns if llave(c) == "NOMBREDELAENTIDAD"][0]].astype(str).str.strip()
    d["valor"] = d[ult].map(num).fillna(0)
    return d, (vig, MESES_COL.index(ult) + 1)


def ingresos_gastos(meta_i, meta_g, estado):
    """Un archivo por año (y a veces uno de mitad de año) con el recaudo y el gasto acumulado mes a mes, por rubro."""
    for meta, nombre in [(meta_i, "ingresos"), (meta_g, "gastos")]:
        destino = DATOS / "finanzas" / f"{nombre}.csv"
        v = pd.read_csv(destino, dtype={"periodo": str}) if destino.exists() else pd.DataFrame(columns=["periodo", "serie", "valor"])
        leidos = estado.setdefault(f"{nombre}_leidos", {})
        filas, cortes = [], {}
        for r in recursos(meta, ("CSV", "XLSX")):
            if re.search(r"metadat", (r.get("name", "") + r["url"]).lower()) or leidos.get(r["id"]) == r.get("last_modified"):
                continue
            try:
                d, (anio, mes) = presupuesto_archivo(r)
            except Exception as e:  # noqa: BLE001
                print("  no se pudo leer", r["name"], e)
                continue
            leidos[r["id"]] = r.get("last_modified")
            if d is None or not anio:
                continue
            es_gasto = d.codigo.str.match(r"O?2").mean() > 0.5
            if es_gasto != (nombre == "gastos") or not d.codigo.str.startswith("O").mean() > 0.5:
                continue   # el portal tiene archivos mal clasificados, o con la codificación vieja (antes de 2021)
            # para cada año queda el archivo con más meses
            if anio in cortes and cortes[anio][0] >= mes:
                continue
            cortes[anio] = (mes, d)
        for anio, (mes, d) in cortes.items():
            per = anio
            filas = [f for f in filas if f[0] != per]
            filas.append((per, "meses", mes))
            if nombre == "ingresos":
                ac = d[d.tipo == "AC"]
                c, desc = ac.codigo, ac["Descripción Rubro"].astype(str).map(llave) if "Descripción Rubro" in ac else ac.iloc[:, 5].astype(str).map(llave)
                grupos = {
                    "Predial": c.str.startswith("O1101") & desc.str.contains("PREDIAL"),
                    "Industria y comercio (ICA)": c.str.startswith("O1101") & desc.str.contains("INDUSTRIAYCOMERCIO"),
                    "Vehículos": c.str.startswith("O1101") & desc.str.contains("VEHICULOS"),
                    "Transferencias de la Nación": c.str.startswith("O110206"),
                    "Préstamos y bonos": c.str.startswith("O1206") | c.str.startswith("O1207"),
                    "Utilidades de empresas del Distrito": c.str.startswith("O1203"),
                }
                usado = pd.Series(False, index=ac.index)
                for g, m in grupos.items():
                    filas.append((per, g, ac.valor[m & ~usado].sum()))
                    usado |= m
                filas.append((per, "Otros impuestos", ac.valor[c.str.startswith("O1101") & ~usado].sum()))
                usado |= c.str.startswith("O1101")
                filas.append((per, "Multas, tasas y otros", ac.valor[c.str.startswith("O1102") & ~usado].sum()))
                usado |= c.str.startswith("O1102")
                filas.append((per, "Otros recursos de capital", ac.valor[~usado].sum()))
                filas.append((per, "total", ac.valor.sum()))
            else:
                ac = d[d.tipo == "AC"]
                for g, p in [("Funcionamiento", "O21"), ("Deuda", "O22"), ("Inversión", "O23")]:
                    filas.append((per, g, ac.valor[ac.codigo.str.startswith(p)].sum()))
                filas.append((per, "total", ac.valor.sum()))
                ent = d.groupby("entidad").valor.sum()
                for e, x in ent.items():
                    filas.append((per, f"entidad|{e}", x))
                for e, x in d[d.codigo.str.startswith("O23")].groupby("entidad").valor.sum().items():
                    filas.append((per, f"inversion|{e}", x))
            print(f"  {nombre} {anio}: hasta el mes {mes}")
        if filas:
            n = pd.DataFrame(filas, columns=v.columns)
            v = pd.concat([v[~v.periodo.isin(n.periodo)], n], ignore_index=True)
            guardar(v, "finanzas", f"{nombre}.csv", ["periodo", "serie"])


# ---------------------------------------------------------------- vivienda
def arreglar(s):
    if not isinstance(s, str):
        return s
    try:
        return s.encode("cp437").decode("utf-8")
    except (UnicodeEncodeError, UnicodeDecodeError):
        return s


def bateria(meta, nombre, elegir):
    r = archivo_principal(meta)
    d = tabla(leer_bytes(r["url"]), r["url"])
    for c in ["Tipo_Indicador_Descripcion", "Categoria_Indicador_Descripcion", "Categoria_Secundaria_Descripcion"]:
        d[c] = d[c].map(arreglar)
    d = d[d.nivel_indicador.astype(str).str.strip() == "0"].drop_duplicates(["año_indicador", "tipo_indicador", "categoria_indicador", "categoria_secundaria_indicador"])
    filas = []
    for _, x in d.iterrows():
        s = elegir(x.Tipo_Indicador_Descripcion, x.Categoria_Indicador_Descripcion, x.Categoria_Secundaria_Descripcion)
        if s:
            filas.append((str(x["año_indicador"]).strip(), s, num(x.valor_indicador)))
    largo(filas, "vivienda", nombre)


def mercado(meta):
    def elegir(t, c, s):
        if t in ("Ventas", "Lanzamientos", "Iniciaciones de vivienda", "Oferta"):
            return f"{t.split()[0].lower()}|{c}"
    bateria(meta, "mercado.csv", elegir)


def habitabilidad(meta):
    def elegir(t, c, s):
        if t == "Relación precio vivienda e ingreso":
            return f"precio_ingreso|{c}|{s}"
        if t == "Relación entre arrendamiento e Ingreso":
            return f"arriendo_ingreso|{c}|{s}"
        if t == "Rezago habitacional" and s == "Sin categoría":
            return f"rezago|{c}"
    bateria(meta, "habitabilidad.csv", elegir)


# ---------------------------------------------------------------- población por localidad (para calcular tasas)
def poblacion(meta):
    r = archivo_principal(meta, r"poblacion-localidad")
    d = tabla(leer_bytes(r["url"]), r["url"])
    d["POBLACION"] = d.POBLACION.map(num)
    g = d.groupby(["ANO", "NOMBRE_LOCALIDAD"], as_index=False).POBLACION.sum()
    g.columns = ["anio", "localidad", "poblacion"]
    g["localidad"] = g.localidad.str.strip()
    guardar(g, "contexto", "poblacion_localidades.csv", ["anio", "localidad"])


# ---------------------------------------------------------------- todo junto
CONJUNTOS = {
    "pib": "pib-bogota", "pobreza": "pobreza-y-desigualdad-en-bogota-d-c",
    "ocupacion": "porcentaje-de-ocupacion-de-los-servicios-de-hospitalizacion-general-ucim-y-uci-en-bogota-d-c",
    "infantil": "tasa-de-mortalidad-infantil-en-bogota-d-c", "menores5": "tasa-de-mortalidad-en-menores-de-5-anos-en-bogota-d-c",
    "desnutricion": "tasa-de-mortalidad-por-desnutricion-en-ninos-menores-de-5-anos-en-bogota-d-c",
    "eda": "tasa-de-mortalidad-por-enfermedad-diarreica-aguda-en-menores-de-5-anos-en-bogota-d-c",
    "suicidio": "tasa-de-suicidio-en-bogota-d-c", "fecundidad": "tasa-de-fecundidad-en-mujeres-de-15-a-19-anos-de-edad-en-bogota-d-c",
    "medicamentos": "desabastecimiento-de-medicamentos",
    "deuda": "informe-acumulado-de-la-deuda-publica-administracion-central-sdh-marzo-2024-bogota-d-c",
    "ingresos": "informe-de-rentas-e-ingresos-bogota", "gastos": "informe-de-gastos-e-inversiones-bogota",
    "mercado": "vivienda-y-mercado-inmobiliario-bateria-de-indicadores",
    "habitabilidad": "condiciones-de-habitabilidad-y-accesibilidad-bateria-de-indicadores",
    "poblacion": "piramide-poblacional-bogota-d-c",
}
TAREAS = [
    (["pib"], lambda m, e: pib(m["pib"])),
    (["pobreza"], lambda m, e: pobreza(m["pobreza"])),
    (["ocupacion"], lambda m, e: ocupacion(m["ocupacion"])),
    (["infantil", "menores5", "desnutricion", "eda"], lambda m, e: ninos(m)),
    (["suicidio"], lambda m, e: suicidio(m["suicidio"])),
    (["fecundidad"], lambda m, e: fecundidad(m["fecundidad"])),
    (["medicamentos"], lambda m, e: medicamentos(m["medicamentos"])),
    (["deuda"], lambda m, e: deuda(m["deuda"], e)),
    (["ingresos", "gastos"], lambda m, e: ingresos_gastos(m["ingresos"], m["gastos"], e)),
    (["mercado"], lambda m, e: mercado(m["mercado"])),
    (["habitabilidad"], lambda m, e: habitabilidad(m["habitabilidad"])),
    (["poblacion"], lambda m, e: poblacion(m["poblacion"])),
]


def huella(meta):
    """Fecha del archivo más reciente del conjunto: si no cambió, no hay nada nuevo que leer."""
    return max((r.get("last_modified") or r.get("created") or "") for r in meta["resources"])


def main(forzar=False):
    estado = json.loads(ESTADO.read_text()) if ESTADO.exists() else {}
    metas, fallos = {}, []
    for k, c in CONJUNTOS.items():
        try:
            metas[k] = portal(c) if not LOCAL else json.loads(next(Path(LOCAL).glob(f"{c}/meta.json")).read_text())
        except Exception as e:  # noqa: BLE001
            print(f"  {k}: no se pudo consultar el portal ({e})")
    for claves, fn in TAREAS:
        if not all(k in metas for k in claves):
            fallos.append(claves[0])
            continue
        h = "|".join(huella(metas[k]) for k in claves)
        if not forzar and estado.get("huellas", {}).get(claves[0]) == h:
            print(f"  {claves[0]}: sin cambios en el portal")
            continue
        print(f"{claves[0]}:")
        try:
            fn(metas, estado)
            estado.setdefault("huellas", {})[claves[0]] = h
        except Exception:  # noqa: BLE001
            traceback.print_exc()
            fallos.append(claves[0])
    ESTADO.write_text(json.dumps(estado, ensure_ascii=False, indent=1, sort_keys=True))
    if fallos:
        print("Fallaron:", ", ".join(fallos))
        sys.exit(1)


if __name__ == "__main__":
    main(forzar="--forzar" in sys.argv)
