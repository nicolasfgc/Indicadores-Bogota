"""
Datos de Bogotá que ya bajan solos los otros tableros (seguridad, economía, educación y salud).
Se leen de esos repositorios y se guarda solo la parte de Bogotá (y las referencias para comparar).

Resultados en datos/otros/:
- delitos_mes.csv       delitos en Bogotá por mes (Policía)
- delitos_ciudades.csv  delitos al año en las ciudades grandes, con su población (para tasas)
- percepcion.csv        victimización e inseguridad, Bogotá y promedio de ciudades (DANE, ECSC)
- empleo.csv            mercado laboral de Bogotá y de las 13 ciudades (DANE, GEIH)
- educacion.csv         cobertura, deserción, aprobación en colegios de Bogotá y del país (MEN)
- matricula.csv         matrícula en Bogotá por sector y nivel (MEN)
- saber11.csv           puntaje Saber 11 de Bogotá y del país por sector (ICFES)
- afiliados.csv         afiliados a salud en Bogotá por EPS y régimen (ADRES, BDUA)
- quejas.csv            quejas de salud de Bogotá y del país por mes, y afiliados por año (Supersalud)
"""
import pandas as pd

from comun import guardar, llave, otro_repo

GRANDES = ["11001", "05001", "76001", "08001", "13001", "68001", "54001", "73001", "17001", "66001", "50001", "52001", "41001", "23001", "47001", "20001", "63001", "19001", "15001"]


def seguridad():
    d = otro_repo("seguridad", "datos/delitos/deptos.csv", dtype={"depto": str})
    d = d[d.depto == "11"].drop(columns="depto")
    guardar(d, "otros", "delitos_mes.csv", ["mes", "delito"])
    m = otro_repo("seguridad", "datos/delitos/municipios.csv", dtype={"cod_muni": str})
    p = otro_repo("seguridad", "datos/poblacion/municipios.csv", dtype={"cod_muni": str})
    n = otro_repo("seguridad", "datos/delitos/nombres_muni.csv", dtype={"cod_muni": str})
    m = m[m.cod_muni.isin(GRANDES)].merge(p, on=["anio", "cod_muni"], how="left").merge(n[["cod_muni", "municipio"]], on="cod_muni", how="left")
    m["municipio"] = m.municipio.str.title().str.replace(r"\s*\(.*\)|,? D\.?C\.?", "", regex=True).str.strip()
    guardar(m, "otros", "delitos_ciudades.csv", ["anio", "delito", "cod_muni"])
    e = otro_repo("seguridad", "datos/percepcion/series.csv", dtype={"anio": str})
    e = e[e.lugar.isin(["Bogotá", "28 ciudades", "13 ciudades", "Total nacional"])][["anio", "indicador", "lugar", "valor"]]
    guardar(e, "otros", "percepcion.csv", ["anio", "indicador", "lugar"])


def economia():
    e = otro_repo("economia", "datos/empleo/datos.csv")
    e = e[e.id_serie.isin(["EMP_BOGOTA_D_C_TM", "EMP_TOTAL_13_CIUDADES_Y_AREAS_METROPOLITANAS_TM"])
          & e.medida.isin(["td", "to", "tgp", "ocupados", "desocupados", "fuerza_trabajo", "pet"])].copy()
    e["lugar"] = e.id_serie.map({"EMP_BOGOTA_D_C_TM": "Bogotá", "EMP_TOTAL_13_CIUDADES_Y_AREAS_METROPOLITANAS_TM": "13 ciudades"})
    guardar(e.drop(columns="id_serie"), "otros", "empleo.csv", ["fecha", "lugar", "medida"])


def educacion():
    x = otro_repo("educacion", "datos/indicadores/datos.csv", dtype={"depto": str, "anio": str})
    x = x[x.depto.isin(["11", "00"])].drop(columns="nombre")
    guardar(x, "otros", "educacion.csv", ["anio", "depto", "medida"])
    m = otro_repo("educacion", "datos/matricula/datos.csv", dtype={"depto": str})
    m = m[m.depto == "11"].groupby(["anio", "sector", "nivel"], as_index=False).matricula.sum()
    guardar(m, "otros", "matricula.csv", ["anio", "sector", "nivel"])
    s = otro_repo("educacion", "datos/icfes/saber11.csv", dtype={"categoria": str})
    s = s[((s.grupo == "depto") & (s.categoria == "11")) | (s.grupo == "nacional")]
    s = s[~s.medida.str.contains(r"\|")]
    s["lugar"] = s.grupo.map({"depto": "Bogotá", "nacional": "Colombia"})
    guardar(s[["anio", "lugar", "sector", "medida", "valor"]], "otros", "saber11.csv", ["anio", "lugar", "sector", "medida"])


def salud():
    b = otro_repo("salud", "datos/afiliados/bdua.csv", dtype={"cod_depto": str})
    b = b[b.cod_depto == "11"].drop(columns="cod_depto")
    guardar(b, "otros", "afiliados.csv", ["fecha", "regimen", "eps"])
    q = otro_repo("salud", "datos/quejas/mensual.csv")
    q = q[q.tabla == "depto"].copy()
    q["lugar"] = q.categoria.map(lambda c: "Bogotá" if llave(c).startswith("BOGOTA") else "Resto del país")
    q = q.groupby(["anio", "mes", "lugar"], as_index=False).valor.sum()
    a = otro_repo("salud", "datos/quejas/afiliados_anio.csv")
    a = a[a.tabla == "depto"].copy()
    a["lugar"] = a.categoria.map(lambda c: "Bogotá" if llave(c).startswith("BOGOTA") else "Resto del país")
    a = a.groupby(["anio", "lugar"], as_index=False).afiliados.sum()
    q = q.merge(a, on=["anio", "lugar"], how="left")
    guardar(q, "otros", "quejas.csv", ["anio", "mes", "lugar"])


if __name__ == "__main__":
    print("Datos de los otros tableros")
    for f in (seguridad, economia, educacion, salud):
        f()
