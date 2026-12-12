import { load } from 'cheerio';

const SOURCE_URL = 'https://climatologia.meteochile.gob.cl/application/diarioc/reportaNacionalAgua';

function clean(value = '') {
  return String(value)
    .replace(/\u00a0/g, ' ')
    .replace(/Hay estaciones con precipitación/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseMillimeters(raw) {
  const value = clean(raw).toLowerCase();
  if (!value || value === '.' || value === '-' || value === '—') return null;
  if (value.includes('s/p')) return 0;
  const match = value.replace(/,/g, '').match(/[-+]?\d+(?:\.\d+)?/);
  return match ? Number(match[0]) : null;
}

function parseAge(raw) {
  const value = clean(raw).toLowerCase();
  if (!value) return null;
  const hours = Number(value.match(/(\d+)\s*(?:hrs?|horas?)/)?.[1] || 0);
  const minutes = Number(value.match(/(\d+)\s*(?:min|mins|minutos?)/)?.[1] || 0);
  const seconds = Number(value.match(/(\d+)\s*(?:seg|segs|segundos?)/)?.[1] || 0);
  if (!/(hrs?|horas?|min|mins|minutos?|seg|segs|segundos?)/i.test(value)) return null;
  return hours * 60 + minutes + seconds / 60;
}

function freshnessFor(ageMinutes, freshnessText) {
  if (/desactualizada/i.test(freshnessText)) return 'Desactualizada';
  if (ageMinutes == null) return 'Sin dato de antigüedad';
  if (ageMinutes <= 60) return 'En línea';
  if (ageMinutes <= 180) return 'Con retraso';
  return 'Atrasada';
}

function parseReport(html) {
  const $ = load(html);
  const stations = [];
  let currentRegion = 'Región no identificada';

  // The report places a regional heading before each station table.
  $('h1, h2, h3, h4, h5, table').each((_, element) => {
    const tag = String(element.tagName || '').toLowerCase();
    if (tag !== 'table') {
      const heading = clean($(element).text());
      if (/^Región\s+/i.test(heading)) {
        currentRegion = heading.replace(/^Región\s+/i, '').trim();
      }
      return;
    }

    $(element).find('tr').each((__, row) => {
      const cells = $(row).children('th, td');
      if (cells.length < 11) return;

      const codeText = clean(cells.eq(1).text()) || clean(cells.eq(1).find('a').text());
      const code = codeText.match(/\b\d{6}\b/)?.[0];
      if (!code) return; // skips multi-row table headers

      const freshnessText = clean(cells.eq(0).text());
      const organization = clean(cells.eq(2).text());
      const name = clean(cells.eq(3).text());
      if (!name) return;

      const ageMinutes = parseAge(freshnessText);
      stations.push({
        code,
        region: currentRegion,
        organization: organization || 'No indicada',
        name,
        freshnessText,
        ageMinutes,
        freshness: freshnessFor(ageMinutes, freshnessText),
        h3: parseMillimeters(cells.eq(4).text()),
        h6: parseMillimeters(cells.eq(5).text()),
        h24: parseMillimeters(cells.eq(6).text()),
        h48: parseMillimeters(cells.eq(7).text()),
        h72: parseMillimeters(cells.eq(8).text()),
        y2025: parseMillimeters(cells.eq(9).text()),
        y2026: parseMillimeters(cells.eq(10).text())
      });
    });
  });

  const bodyText = clean($('body').text());
  const generatedAt = bodyText.match(/Información\s+Generada\s+el\s+(\d{2}-\d{2}-\d{4}\s+\d{2}:\d{2})/i)?.[1]
    || bodyText.match(/Informe\s+generado\s+el\s+(\d{2}-\d{2}-\d{4}\s+\d{2}:\d{2})/i)?.[1]
    || null;

  const unique = new Map();
  for (const station of stations) unique.set(station.code, station);
  const result = [...unique.values()];

  if (result.length < 50) {
    throw new Error(`No se pudo interpretar la tabla nacional (se encontraron ${result.length} estaciones). El formato del reporte podría haber cambiado.`);
  }

  return { generatedAt, stations: result, reportStationCount: result.length };
}

export default async (request) => {
  if (request.method !== 'GET') {
    return new Response(JSON.stringify({ error: 'Método no permitido' }), {
      status: 405,
      headers: { 'content-type': 'application/json; charset=utf-8', allow: 'GET' }
    });
  }

  try {
    const response = await fetch(SOURCE_URL, {
      method: 'GET',
      headers: {
        'user-agent': 'RedGeo-Monitor/1.0 (consulta de información pública DMC)',
        'accept': 'text/html,application/xhtml+xml'
      },
      signal: AbortSignal.timeout(25000)
    });
    if (!response.ok) throw new Error(`MeteoChile respondió HTTP ${response.status}.`);

    const html = await response.text();
    const report = parseReport(html);
    const payload = {
      ...report,
      checkedAt: new Date().toISOString(),
      sourceUrl: SOURCE_URL,
      source: 'Dirección Meteorológica de Chile (DMC)'
    };

    return new Response(JSON.stringify(payload), {
      status: 200,
      headers: {
        'content-type': 'application/json; charset=utf-8',
        'cache-control': 'no-store, max-age=0',
        'access-control-allow-origin': '*'
      }
    });
  } catch (error) {
    return new Response(JSON.stringify({ error: error?.message || 'No fue posible consultar el reporte oficial.' }), {
      status: 502,
      headers: {
        'content-type': 'application/json; charset=utf-8',
        'cache-control': 'no-store, max-age=0',
        'access-control-allow-origin': '*'
      }
    });
  }
};
