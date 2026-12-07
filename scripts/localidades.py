"""
Delitos de alto impacto por localidad (Secretaría de Seguridad, Convivencia y Justicia, con datos de la Policía).

El portal publica dos capas GeoJSON: una con los años completos (enero a diciembre, desde 2018) y otra con lo que va
del año en curso comparado con el mismo periodo de los años anteriores (por ejemplo, enero a octubre de 2018 a 2026).
Se guardan las dos en datos/seguridad/localidades.csv (anio, hasta_mes, localidad, delito, valor) y, con la forma de
las localidades, se arma el mapa (web/mapa_localidades.json).
"""
import io
import json
import re
import zipfile

import pandas as pd

from comun import MESES, RAIZ, guardar, llave, portal, recursos  # noqa: F401
from portal import leer_bytes

CODIGOS = {"H": "homicidio", "LP": "lesiones", "HP": "hurto_personas", "HR": "hurto_residencias", "HA": "hurto_automotores",
           "HM": "hurto_motos", "HC": "hurto_comercio", "HF": "hurto_financieras", "DS": "delitos_sexuales",
           "VI": "violencia_intrafamiliar", "E": "extorsion", "S": "secuestro"}
MESES_N = {"ENE": 1, "FEB": 2, "MAR": 3, "ABR": 4, "MAY": 5, "JUN": 6, "JUL": 7, "AGO": 8, "SEP": 9, "OCT": 10, "NOV": 11, "DIC": 12}


def capas(meta):
    rs = [r for r in meta["resources"] if (r.get("format") or "").upper() == "GEOJSON" and "/download/" in r["url"]]
    out = []
    for r in rs:
        m = re.search(r"(ene\w*)\s*-\s*(\w+)\s*\((\d{4})\s*-\s*(\d{4})\)", r["name"], re.I)
        if m:
            out.append((MESES_N[llave(m.group(2))[:3]], int(m.group(4)), r))
    return out


def leer(r):
    z = zipfile.ZipFile(io.BytesIO(leer_bytes(r["url"])))
    nombre = next(n for n in z.namelist() if n.lower().endswith("json"))
    return json.loads(z.read(nombre))


def main():
    meta = portal("delito-de-alto-impacto-bogota-d-c")
    filas, geo = [], None
    for hasta, ultimo, r in capas(meta):
        g = leer(r)
        for f in g["features"]:
            p = f["properties"]
            loc = p["CMNOMLOCAL"].strip()
            if llave(loc) == "SINLOCALIZACION":
                loc = "Sin localización"
            for k, v in p.items():
                m = re.fullmatch(r"CM([A-Z]+?)(\d{2})CONT", k)
                if m and m.group(1) in CODIGOS and v is not None:
                    anio = 2000 + int(m.group(2))
                    if anio <= ultimo:
                        filas.append((anio, hasta, loc, CODIGOS[m.group(1)], float(v)))
        if geo is None or hasta == 12:
            geo = g
    d = pd.DataFrame(filas, columns=["anio", "hasta_mes", "localidad", "delito", "valor"]).drop_duplicates(["anio", "hasta_mes", "localidad", "delito"])
    guardar(d, "seguridad", "localidades.csv", ["anio", "hasta_mes", "localidad", "delito"])
    mapa(geo)


def mapa(g, ancho=520):
    """Convierte los polígonos de las localidades (sin Sumapaz, que es rural y taparía la ciudad) en caminos SVG."""
    feats = [f for f in g["features"] if f.get("geometry") and llave(f["properties"]["CMNOMLOCAL"]) not in ("SUMAPAZ", "SINLOCALIZACION")]

    def anillos(geom):
        if geom["type"] == "Polygon":
            return geom["coordinates"]
        return [a for pol in geom["coordinates"] for a in pol]
    pts = [pt for f in feats for a in anillos(f["geometry"]) for pt in a]
    x0, x1 = min(p[0] for p in pts), max(p[0] for p in pts)
    y0, y1 = min(p[1] for p in pts), max(p[1] for p in pts)
    # se recorta al área urbana (al sur de la latitud 4,46 solo hay zona rural de Usme y Ciudad Bolívar)
    x0, x1 = max(x0, -74.23), min(x1, -73.99)
    esc = ancho / (x1 - x0)
    alto = (y1 - max(y0, 4.455)) * esc
    out = {}
    for f in feats:
        partes = []
        for a in anillos(f["geometry"]):
            xy, ult = [], None
            for lon, lat in a:
                q = (round((lon - x0) * esc, 1), round((y1 - lat) * esc, 1))
                if q != ult:
                    xy.append(q)
                    ult = q
            # se simplifica: un punto de cada tres en anillos largos
            if len(xy) > 300:
                xy = xy[::3] + [xy[-1]]
            if len(xy) >= 3:
                partes.append("M" + "L".join(f"{x},{y}" for x, y in xy) + "Z")
        out[f["properties"]["CMNOMLOCAL"].strip()] = "".join(partes)
    (RAIZ / "web").mkdir(exist_ok=True)
    (RAIZ / "web" / "mapa_localidades.json").write_text(json.dumps({"ancho": ancho, "alto": round(alto, 1), "localidades": out}, ensure_ascii=False, separators=(",", ":")))
    print(f"  web/mapa_localidades.json: {len(out)} localidades")


if __name__ == "__main__":
    print("Delitos por localidad")
    main()
