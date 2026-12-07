"""
Utilidades compartidas por los programas que descargan los datos de Bogotá.

- bajar(): descarga con reintentos; si el servidor pide esperar (error 429), espera lo que indique.
- portal(): metadatos de un conjunto del portal de Datos Abiertos Bogotá (CKAN).
- otro_repo(): lee un CSV de los otros tableros (seguridad, economía, educación, salud), que ya se actualizan solos.
- guardar(): escribe un CSV en formato largo, ordenado y sin duplicados.
"""
import io
import json
import re
import time
import unicodedata
import urllib.error
import urllib.request
from pathlib import Path

import pandas as pd

RAIZ = Path(__file__).resolve().parents[1]
DATOS = RAIZ / "datos"
UA = {"User-Agent": "Mozilla/5.0 (X11; Linux x86_64) Chrome/124 (indicadores-bogota)"}
PORTAL = "https://datosabiertos.bogota.gov.co/api/3/action/package_show?id="
REPOS = {"seguridad": "Indicadores-seguridad", "economia": "Indicadores-economia-colombiana",
         "educacion": "Indicadores-educativos", "salud": "Indicadores-de-salud"}


def bajar(url, intentos=5, timeout=180):
    for i in range(intentos):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=timeout) as r:
                return r.read()
        except Exception as e:  # noqa: BLE001
            if isinstance(e, urllib.error.HTTPError) and e.code == 404:
                raise
            if i == intentos - 1:
                raise RuntimeError(f"No se pudo descargar {url}: {e}") from e
            espera = 10 * (i + 1)
            if isinstance(e, urllib.error.HTTPError) and e.code == 429:
                try:
                    espera = max(int(e.headers.get("Retry-After", 0)), 30 * (i + 1))
                except ValueError:
                    espera = 30 * (i + 1)
            print(f"  reintento {i + 1} en {espera}s ({e})")
            time.sleep(espera)


def portal(conjunto):
    """Metadatos de un conjunto del portal de Bogotá: título, recursos (archivos) con fecha y enlace."""
    return json.loads(bajar(PORTAL + conjunto))["result"]


def recursos(meta, formatos=("CSV", "XLSX", "XLS")):
    """Archivos descargables de un conjunto, del más reciente al más antiguo."""
    rs = [r for r in meta["resources"] if (r.get("format") or "").upper() in formatos and "/download/" in (r.get("url") or "")]
    return sorted(rs, key=lambda r: r.get("created") or "", reverse=True)


def otro_repo(repo, ruta, **kw):
    """CSV de otro de los tableros (rama main en GitHub). Así no se descarga dos veces lo mismo."""
    local = RAIZ.parent / REPOS[repo].lower() / ruta
    if local.exists():  # al trabajar en el computador con los repos clonados al lado
        return pd.read_csv(local, **kw)
    url = f"https://raw.githubusercontent.com/nicolasfgc/{REPOS[repo]}/main/{ruta}"
    return pd.read_csv(io.BytesIO(bajar(url)), **kw)


def guardar(df, carpeta, nombre, claves):
    carpeta = DATOS / carpeta
    carpeta.mkdir(parents=True, exist_ok=True)
    if df.duplicated(claves).any():
        raise RuntimeError(f"{carpeta.name}/{nombre}: filas repetidas en {claves}")
    df.sort_values(claves).to_csv(carpeta / nombre, index=False, encoding="utf-8", float_format="%.12g")
    print(f"  {carpeta.name}/{nombre}: {len(df):,} filas")


def llave(x):
    """Texto en mayúsculas sin tildes ni signos, para comparar nombres escritos de formas distintas."""
    return re.sub(r"[^A-Z0-9]", "", unicodedata.normalize("NFKD", str(x).upper()).encode("ascii", "ignore").decode())


def num(v):
    """Número desde texto con coma o punto decimal ("12,5", "1.234,5", "12.5")."""
    if v is None:
        return None
    if isinstance(v, (int, float)):
        return None if pd.isna(v) else float(v)
    s = str(v).strip().replace("%", "").replace(" ", "")
    if not s or s in ("-", "ND", "N.D.", "nan"):
        return None
    if "," in s and "." in s:
        s = s.replace(".", "").replace(",", ".") if s.rfind(",") > s.rfind(".") else s.replace(",", "")
    elif "," in s:
        s = s.replace(",", ".") if s.count(",") == 1 else s.replace(",", "")
    elif s.count(".") > 1:   # 1.234.567 (puntos de miles)
        s = s.replace(".", "")
    try:
        return float(s)
    except ValueError:
        return None


MESES = {"ene": 1, "feb": 2, "mar": 3, "abr": 4, "may": 5, "jun": 6, "jul": 7, "ago": 8, "sep": 9, "oct": 10, "nov": 11, "dic": 12}
MESES_LARGOS = {"enero": 1, "febrero": 2, "marzo": 3, "abril": 4, "mayo": 5, "junio": 6, "julio": 7, "agosto": 8,
                "septiembre": 9, "setiembre": 9, "octubre": 10, "noviembre": 11, "diciembre": 12}
