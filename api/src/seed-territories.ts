/**
 * Mete os países na tabela `territory`.
 * Os países vêm do `world-atlas` (os 177 que o mapa desenha).
 * O código ISO2, o nome em português e as coordenadas vêm do `world-countries`.
 * Correr com: npm run seed:territories
 * Pode correr várias vezes: atualiza os países que já existem.
 */
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { db } from './db';

const require = createRequire(import.meta.url);

interface AtlasFeature {
  id: string | number;
  properties: { name: string };
}

interface WorldCountry {
  cca2: string;
  ccn3: string;
  name: { common: string };
  translations?: Record<string, { common?: string }>;
  latlng?: [number, number];
  region?: string;
  subregion?: string;
  independent?: boolean;
}

/** Região do mundo-countries para a região que o sitio usa no filtro. */
function regiaoDoPais(info: WorldCountry): string | null {
  if (info.region === 'Americas') {
    return info.subregion === 'South America' ? 'América do Sul' : 'América do Norte';
  }
  const mapa: Record<string, string> = {
    Europe: 'Europa',
    Africa: 'África',
    Asia: 'Ásia',
    Oceania: 'Oceania',
    Antarctica: 'Antártida',
  };
  return info.region ? mapa[info.region] ?? null : null;
}

function loadJson<T>(spec: string): T {
  return JSON.parse(fs.readFileSync(require.resolve(spec), 'utf8')) as T;
}

export function seedTerritories(): number {
  const atlas = loadJson<{ objects: { countries: { geometries: AtlasFeature[] } } }>(
    'world-atlas/countries-110m.json'
  );
  const mundo = db.prepare("select id from territory where kind = 'mundo'").get() as
    | { id: string }
    | undefined;

  const world = loadJson<WorldCountry[]>('world-countries/countries.json');
  const byNumeric = new Map<string, WorldCountry>();
  for (const country of world) byNumeric.set(country.ccn3, country);

  const upsert = db.prepare(
    `insert into territory (kind, parent_id, nome, slug, iso2, bandeira_url, lat, lng, regiao)
     values ('pais', ?, ?, ?, ?, ?, ?, ?, ?)
     on conflict(slug) do update set
       nome = excluded.nome,
       iso2 = excluded.iso2,
       bandeira_url = excluded.bandeira_url,
       lat = excluded.lat,
       lng = excluded.lng,
       regiao = excluded.regiao,
       atualizado_em = datetime('now')`
  );

  const gravar = (info: WorldCountry) => {
    const iso2 = info.cca2.toUpperCase();
    const nome = info.translations?.por?.common ?? info.name.common;
    const [lat, lng] = info.latlng ?? [null, null];

    upsert.run(
      mundo?.id ?? null,
      nome,
      iso2.toLowerCase(),
      iso2,
      `https://flagcdn.com/w320/${iso2.toLowerCase()}.png`,
      lat,
      lng,
      regiaoDoPais(info)
    );
  };

  let total = 0;
  const run = db.transaction(() => {
    const inseridos = new Set<string>();

    for (const feature of atlas.objects.countries.geometries) {
      const numeric = String(feature.id).padStart(3, '0');
      const info = byNumeric.get(numeric);
      if (!info || !info.cca2) continue;

      gravar(info);
      inseridos.add(info.cca2.toUpperCase());
      total += 1;
    }

    // Países independentes que o mapa de 110m não desenha (ilhas pequenas,
    // como Cabo Verde e São Tomé e Príncipe). Sem eles a lista da API ficava
    // sem países reais.
    for (const info of world) {
      if (!info.independent || !info.cca2) continue;
      const iso2 = info.cca2.toUpperCase();
      if (inseridos.has(iso2)) continue;

      gravar(info);
      inseridos.add(iso2);
      total += 1;
    }
  });

  run();
  return total;
}

// Só corre quando o ficheiro é chamado diretamente (npm run seed:territories)
const invokedDirectly = process.argv[1]?.replace(/\\/g, '/').endsWith('seed-territories.ts');
if (invokedDirectly) {
  const total = seedTerritories();
  console.log(`[seed] ${total} países na tabela territory`);
}
