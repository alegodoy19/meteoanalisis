# Monitor Nacional de Precipitaciones — RedGeo

Monitor web de precipitación observada a partir del **Informe Nacional de Precipitación Reciente** de la Dirección Meteorológica de Chile (MeteoChile).

## Funciones

- Consulta del reporte oficial cada 5 minutos por defecto (configurable a 1, 3, 5, 10, 15 minutos o desactivada).
- Acumulados recientes de 3, 6, 24, 48 y 72 horas, más totales anuales 2025 y 2026.
- Resumen nacional, máximos registrados, desglose por región y ranking de estaciones.
- Búsqueda por estación o código, filtros por región, organismo y estado del dato.
- Exportación CSV de los resultados filtrados.
- Indicador de antigüedad de cada estación y conservación de los últimos datos válidos si una consulta falla.

## Publicación en Netlify

La actualización automática requiere la función de servidor incluida en `netlify/functions`. Por eso, no basta con abrir `index.html` como archivo local ni con publicar únicamente el HTML.

**Opción recomendada: GitHub + Netlify**

1. Sube el contenido de esta carpeta a un repositorio de GitHub.
2. En Netlify, selecciona **Add new site → Import an existing project** y conecta ese repositorio.
3. Netlify leerá `netlify.toml`, instalará la dependencia `cheerio` y publicará la función `precipitacion` junto con el sitio.
4. Abre el dominio asignado por Netlify. El botón de actualización consulta la fuente y el refresco automático queda activo cada 5 minutos.

**Prueba local (requiere Node.js)**

```bash
npm install
npx netlify-cli dev
```

La función de servidor descarga la página pública oficial, interpreta las tablas regionales y entrega los datos al navegador mediante `/api/precipitacion`. Esto evita depender de permisos CORS del dominio de MeteoChile.

## Fuente y limitaciones

Fuente primaria: https://climatologia.meteochile.gob.cl/application/diarioc/reportaNacionalAgua

La DMC señala que los registros corresponden a información enviada directamente desde los sensores remotos y que no cuentan con control de calidad. “s/p” se interpreta como sin precipitación; “.” corresponde a información no disponible. El monitor presenta la antigüedad comunicada por cada estación para diferenciar falta de lluvia de retrasos de transmisión.

Esta herramienta monitorea **precipitación observada**. No es un pronóstico ni un sistema oficial de alertas.
