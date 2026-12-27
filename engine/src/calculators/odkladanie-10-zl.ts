import type { Topic } from '../schema';
import { formatPlnWhole, formatYears } from '../formatters';

export interface OdkladanieInputs {
  kwotaDziennie: number;
  dniWRoku: number;
  okresyLata: number[];
}

export interface OdkladanieResult {
  okresLata: number;
  dni: number;
  kwotaZl: number;
  kwotaSformatowana: string;
  okresSformatowany: string;
}

export function validateOdkladanieInputs(topic: Topic): OdkladanieInputs {
  const kwota = topic.inputs.kwotaDziennie;
  const dni = topic.inputs.dniWRoku;
  const okresy = topic.inputs.okresyLata;
  if (typeof kwota !== 'number' || !Number.isFinite(kwota) || kwota <= 0) {
    throw new Error(`Temat "${topic.id}": brak prawidłowej kwoty dziennej (kwotaDziennie).`);
  }
  if (typeof dni !== 'number' || !Number.isFinite(dni) || dni <= 0) {
    throw new Error(`Temat "${topic.id}": brak prawidłowej liczby dni w roku (dniWRoku).`);
  }
  if (!Array.isArray(okresy) || okresy.length === 0 || !okresy.every(o => typeof o === 'number' && Number.isFinite(o) && o > 0)) {
    throw new Error(`Temat "${topic.id}": brak prawidłowych okresów (okresyLata).`);
  }
  return { kwotaDziennie: kwota, dniWRoku: dni, okresyLata: okresy };
}

export function calculateOdkladanie(inputs: OdkladanieInputs): OdkladanieResult[] {
  return inputs.okresyLata.map((lata) => {
    const dni = Math.round(lata * inputs.dniWRoku);
    const kwotaZl = Math.round(dni * inputs.kwotaDziennie);
    return {
      okresLata: lata,
      dni,
      kwotaZl,
      kwotaSformatowana: formatPlnWhole(kwotaZl),
      okresSformatowany: formatYears(lata)
    };
  });
}

export function buildOdkladanieValueMap(results: OdkladanieResult[]): Record<string, string> {
  const map: Record<string, string> = {};
  for (const r of results) {
    map[`kwota_${r.okresLata}lat`] = r.kwotaSformatowana;
    map[`okres_${r.okresLata}lat`] = r.okresSformatowany;
    map[`dni_${r.okresLata}lat`] = String(r.dni);
  }
  return map;
}
