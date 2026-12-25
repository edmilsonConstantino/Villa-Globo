/** Dados dos territórios vindos da API (números reais do banco). */
import { useEffect, useState } from 'react';

export interface TerritoryRow {
  id: string;
  kind: string;
  nome: string;
  slug: string;
  iso2: string | null;
  bandeira_url: string | null;
  lat: number | null;
  lng: number | null;
  regiao: string | null;
  comunidades: number;
  projetos: number;
  cidadaos: number;
}

let cache: Promise<TerritoryRow[]> | null = null;

/** Lê os países uma vez e guarda o resultado. */
export function loadTerritories(): Promise<TerritoryRow[]> {
  if (!cache) {
    cache = fetch('/api/territories?kind=pais', { credentials: 'include' })
      .then((response) => {
        if (!response.ok) throw new Error('Sem países na API.');
        return response.json() as Promise<{ data: TerritoryRow[] }>;
      })
      .then((body) => body.data)
      .catch((error) => {
        cache = null;
        throw error;
      });
  }
  return cache;
}

/** Todos os países da API. Null enquanto não chega. */
export function useTerritories(): TerritoryRow[] | null {
  const [rows, setRows] = useState<TerritoryRow[] | null>(null);

  useEffect(() => {
    let active = true;
    loadTerritories()
      .then((data) => {
        if (active) setRows(data);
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

/** Procura o país pelo código ISO2 (ex.: "PT") numa lista já lida. */
export function territoryStats(rows: TerritoryRow[] | null, iso2?: string | null): TerritoryRow | null {
  if (!rows || !iso2) return null;
  const code = iso2.toUpperCase();
  return rows.find((item) => item.iso2 === code) ?? null;
}

/** Devolve o país pelo código ISO2 (ex.: "PT"). Null enquanto não chega. */
export function useTerritoryStats(iso2?: string | null): TerritoryRow | null {
  const [row, setRow] = useState<TerritoryRow | null>(null);

  useEffect(() => {
    if (!iso2) {
      setRow(null);
      return;
    }
    let active = true;
    loadTerritories()
      .then((rows) => {
        if (active) setRow(rows.find((item) => item.iso2 === iso2.toUpperCase()) ?? null);
      })
      .catch(() => {
        if (active) setRow(null);
      });
    return () => {
      active = false;
    };
  }, [iso2]);

  return row;
}
