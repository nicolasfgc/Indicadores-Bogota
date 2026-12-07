# Bogotá en datos

Explorador abierto de cómo va Bogotá: seguridad, empleo e inflación, la plata del Distrito, salud, educación y vivienda.
Las cifras son oficiales, se explican en lenguaje sencillo y se actualizan solas todos los días.

**Página:** https://nicolasfgc.github.io/Indicadores-Bogota/

Por **Nicolás González** · nicolasfgcht@gmail.com · [LinkedIn](https://www.linkedin.com/in/nicolas-gonzalezc/)

## Qué hay en cada pestaña

| Pestaña | Indicadores | Fuente | Frecuencia |
|---|---|---|---|
| Seguridad | Delitos mes a mes, por localidad, frente a otras ciudades y percepción | Policía (MinDefensa), Secretaría de Seguridad, DANE | Mensual / anual |
| Empleo y bolsillo | Desempleo, inflación por ciudad y tipo de gasto, PIB, pobreza | DANE, Secretaría de Desarrollo Económico, Secretaría de Salud | Mensual / trimestral / anual |
| Plata de la ciudad | Deuda, ingresos por fuente, gastos e inversión por sector | Secretaría de Hacienda | Mensual / anual |
| Salud | Ocupación de UCI, afiliados por EPS, quejas, mortalidad infantil, nacimientos, suicidio, medicamentos | Secretaría de Salud, ADRES, Supersalud | Diaria / mensual / anual |
| Educación | Cobertura, deserción, matrícula, Saber 11 | Ministerio de Educación, ICFES | Anual |
| Vivienda | Ventas, lanzamientos y obras de vivienda nueva; peso del arriendo | Secretaría del Hábitat | Anual |

## Cómo funciona

- `scripts/otros.py` toma la parte de Bogotá de los otros tableros del proyecto ([seguridad](https://github.com/nicolasfgc/Indicadores-seguridad), [economía](https://github.com/nicolasfgc/Indicadores-economia-colombiana), [educación](https://github.com/nicolasfgc/Indicadores-educativos), [salud](https://github.com/nicolasfgc/Indicadores-de-salud)), que ya se actualizan solos. Así nada se descarga dos veces.
- `scripts/ipc.py` lee los anexos mensuales del IPC del DANE (23 ciudades).
- `scripts/portal.py` consulta el portal de Datos Abiertos Bogotá y solo baja un conjunto cuando tiene un archivo más nuevo (guarda la fecha en `datos/portal_estado.json`).
- `scripts/localidades.py` lee las capas de delitos de alto impacto por localidad y arma el mapa.
- `scripts/web.py` arma los JSON livianos que lee la página (`web/`).
- El robot (`.github/workflows/actualizar-datos.yml`) corre todos los días a las 10 a. m. y guarda solo si hay datos nuevos.

Todos los datos quedan en `datos/` en formato largo (CSV), listos para usarlos en Excel, R o Python.

## Advertencias sobre los datos

- **Hurtos por localidad antes de 2023:** la serie de la Secretaría de Seguridad muestra cifras mucho más altas que las de la Policía para 2018–2022; desde 2023 coinciden. Por localidad solo se comparan los años desde 2023.
- **El último mes de delitos llega incompleto** y no se muestra hasta el mes siguiente.
- **Pobreza por ingresos:** la fuente de Bogotá solo trae los años de la Encuesta Multipropósito.
- **Arriendo / ingreso:** la Secretaría del Hábitat cambió la forma de publicarlo en 2023 y no hay dato de 2022.
- **Ocupación hospitalaria:** se publica desde febrero de 2026; la historia se va acumulando.
