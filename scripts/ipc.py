"""
Inflación por ciudades (DANE, IPC). Lee los anexos mensuales del IPC desde enero de 2019 (base dic 2018 = 100)
y guarda, para las 23 ciudades, la variación mensual y anual del total y de cada división de gasto.

Solo descarga los meses que faltan. Resultado: datos/ipc/ciudades.csv (fecha, ciudad, division, medida, valor).
"""
import io
import re

import openpyxl
import pandas as pd

from comun import DATOS, MESES, bajar, guardar, llave, num

DANE = "https://www.dane.gov.co"
PAGINAS = ["/index.php/estadisticas-por-tema/precios-y-costos/indice-de-precios-al-consumidor-ipc/ipc-historico",
           "/index.php/estadisticas-por-tema/precios-y-costos/indice-de-precios-al-consumidor-ipc/ipc-informacion-tecnica",
           "/index.php/estadisticas-por-tema/precios-y-costos/indice-de-precios-al-consumidor-ipc"]
HOJAS = {"variación mensual": "mensual", "variación anual": "anual"}
CIUDADES = {"BOGOTADC": "Bogotá", "MEDELLIN": "Medellín", "CALI": "Cali", "BARRANQUILLA": "Barranquilla",
            "CARTAGENADEINDIAS": "Cartagena", "CARTAGENA": "Cartagena", "BUCARAMANGA": "Bucaramanga", "CUCUTA": "Cúcuta",
            "PEREIRA": "Pereira", "MANIZALES": "Manizales", "IBAGUE": "Ibagué", "PASTO": "Pasto", "NEIVA": "Neiva",
            "VILLAVICENCIO": "Villavicencio", "MONTERIA": "Montería", "SANTAMARTA": "Santa Marta", "VALLEDUPAR": "Valledupar",
            "TUNJA": "Tunja", "POPAYAN": "Popayán", "ARMENIA": "Armenia", "SINCELEJO": "Sincelejo", "RIOHACHA": "Riohacha",
            "FLORENCIA": "Florencia", "QUIBDO": "Quibdó", "SANANDRES": "San Andrés", "TOTALIPC": "Total nacional", "NACIONAL": "Total nacional", "TOTALNACIONAL": "Total nacional", "OTRASAREASURBANAS": None}


def listar():
    anexos = {}
    for p in PAGINAS:
        html = bajar(DANE + p).decode("utf-8", "ignore")
        for href in re.findall(r'href="([^"]+\.xlsx)"', html):
            nombre = href.rsplit("/", 1)[-1]
            m = re.fullmatch(r"anexo_ipc_([a-z]{3})(\d{2})\.xlsx", nombre) or re.fullmatch(r"anex-IPC-([a-z]{3})20(\d{2})\.xlsx", nombre)
            if m and m.group(1) in MESES:
                anio = 2000 + int(m.group(2))
                if anio >= 2019:
                    anexos[f"{anio}-{MESES[m.group(1)]:02d}"] = href if href.startswith("http") else DANE + href
    return dict(sorted(anexos.items()))


def leer(contenido, fecha):
    filas = []
    wb = openpyxl.load_workbook(io.BytesIO(contenido), read_only=True, data_only=True)
    for ws in wb.worksheets:
        rows = list(ws.iter_rows(max_row=60, values_only=True))
        titulo = " ".join(str(c) for r in rows[:4] for c in r if c).lower()
        if "según ciudades" not in titulo or "divisiones" not in titulo:
            continue
        medida = next((v for k, v in HOJAS.items() if k in titulo), None)
        if not medida:
            continue
        cab = None
        for r in rows:
            if r and r[0] and str(r[0]).strip().lower() == "ciudades":
                cab = [str(c).strip() if c else None for c in r]
                continue
            if cab and r and r[0]:
                k = llave(r[0])
                ciudad = CIUDADES.get(k, "?" + str(r[0]))
                if ciudad is None:
                    continue
                if ciudad.startswith("?"):
                    if k.startswith("FUENTE") or k.startswith("NOTA"):
                        break
                    raise RuntimeError(f"{fecha}: ciudad desconocida {r[0]!r}")
                for j, c in enumerate(cab[1:], 1):
                    v = num(r[j]) if j < len(r) else None
                    if c and v is not None:
                        filas.append((fecha, ciudad, c.capitalize() if c != "Total" else "Total", medida, v))
    if not filas:
        raise RuntimeError(f"{fecha}: no se encontraron las hojas por ciudades")
    return filas


def main():
    destino = DATOS / "ipc" / "ciudades.csv"
    viejo = pd.read_csv(destino, dtype={"fecha": str}) if destino.exists() else pd.DataFrame(columns=["fecha", "ciudad", "division", "medida", "valor"])
    tiene = set(viejo["fecha"])
    anexos = listar()
    print(f"IPC: {len(anexos)} anexos publicados ({min(anexos)} a {max(anexos)})")
    nuevos = [f for f in anexos if f not in tiene]
    if not nuevos:
        print("  sin meses nuevos")
        return
    filas = []
    for f in nuevos:
        filas += leer(bajar(anexos[f]), f)
        print("  leído", f)
    df = pd.concat([viejo, pd.DataFrame(filas, columns=viejo.columns)], ignore_index=True)
    guardar(df, "ipc", "ciudades.csv", ["fecha", "ciudad", "division", "medida"])


if __name__ == "__main__":
    main()
