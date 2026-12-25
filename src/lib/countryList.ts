/**
 * Lista de países para os cartões do /explorar.
 * Vem toda da API (203 países). Os dados fixos de `countriesData.ts` só
 * completam o que a API não tem: foto, descrição, capital e iniciativas.
 */
import { useEffect, useState } from 'react';
import { COUNTRIES_DATA } from '../data/countriesData';
import type { CountryData } from '../types';
import { loadTerritories, type TerritoryRow } from './territories';

/** Bandeira em emoji a partir do código ISO2 (ex.: "PT" -> 🇵🇹). */
function bandeiraEmoji(iso2: string): string {
  if (!iso2) return '🏳️';
  return String.fromCodePoint(...[...iso2.toUpperCase()].map((letra) => 127397 + letra.charCodeAt(0)));
}

function toCountryData(row: TerritoryRow): CountryData {
  const iso2 = (row.iso2 ?? '').toUpperCase();
  const base = COUNTRIES_DATA.find((country) => country.code === iso2);
  const temAtividade = row.projetos + row.comunidades + row.cidadaos > 0;

  return {
    id: base?.id ?? row.slug,
    name: base?.name ?? row.nome,
    code: iso2,
    flag: base?.flag ?? bandeiraEmoji(iso2),
    // O estado vem só da API: os dados fixos tinham países "com atividade"
    // sem projetos, comunidades nem cidadãos.
    status: temAtividade ? 'with-activity' : 'inactive',
    statusLabel: temAtividade ? 'COM ATIVIDADE' : 'INATIVO',
    projectsCount: row.projetos,
    communitiesCount: row.comunidades,
    citizensCount: row.cidadaos,
    // Sem foto no banco, o cartão mostra a bandeira do país.
    imageUrl: base?.imageUrl ?? row.bandeira_url ?? '',
    imageFit: base?.imageUrl ? 'cover' : 'contain',
    description:
      base?.description ??
      (temAtividade
        ? 'País da VILA com atividade registada.'
        : 'País da VILA. Ainda sem atividade registada.'),
    capital: base?.capital ?? '',
    region: base?.region ?? row.regiao ?? 'Outros',
    mapPos: base?.mapPos ?? {
      x: ((row.lng ?? 0) + 180) / 3.6,
      y: (90 - (row.lat ?? 0)) / 1.8,
    },
    initiatives: base?.initiatives ?? [],
  };
}

/** Países da API prontos para os cartões. Null enquanto não chegam. */
export function useCountryList(): CountryData[] | null {
  const [rows, setRows] = useState<CountryData[] | null>(null);

  useEffect(() => {
    let active = true;
    loadTerritories()
      .then((territories) => {
        if (active) setRows(territories.map(toCountryData));
      })
      .catch(() => {
        if (active) setRows(null);
      });
    return () => {
      active = false;
    };
  }, []);

  return rows;
}
