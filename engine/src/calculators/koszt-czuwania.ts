import type { Topic } from '../schema';
import { formatPln } from '../formatters';

export interface CzuwaniaInputs {
  mocW: number;
  godzinyCzuwaniaDobowo: number;
  cenaKwhPln: number;
}

export interface CzuwaniaResult {
  rocznyKosztZl: number;
  rocznyKosztSformatowany: string;
}

export function validateCzuwaniaInputs(topic: Topic): CzuwaniaInputs {
  const moc = topic.inputs.mocW;
  const godziny = topic.inputs.godzinyCzuwaniaDobowo;
  const cena = topic.inputs.cenaKwhPln;
  const missing: string[] = [];
  if (moc === null || moc === undefined || typeof moc !== 'number' || !Number.isFinite(moc) || moc <= 0) {
    missing.push('mocW (moc urządzenia w W)');
  }
  if (godziny === null || godziny === undefined || typeof godziny !== 'number' || !Number.isFinite(godziny) || godziny <= 0) {
    missing.push('godzinyCzuwaniaDobowo (godziny czuwania na dobę)');
  }
  if (cena === null || cena === undefined || typeof cena !== 'number' || !Number.isFinite(cena) || cena <= 0) {
    missing.push('cenaKwhPln (cena kWh w zł)');
  }
  if (missing.length > 0) {
    throw new Error(
      `Temat "${topic.id}": brakujące lub nieprawidłowe dane wejściowe, uzupełnij: ${missing.join(', ')}.`
    );
  }
  return { mocW: moc as number, godzinyCzuwaniaDobowo: godziny as number, cenaKwhPln: cena as number };
}

export function calculateCzuwania(inputs: CzuwaniaInputs): CzuwaniaResult {
  const rocznyKosztZl = (inputs.mocW * inputs.godzinyCzuwaniaDobowo * 365 * inputs.cenaKwhPln) / 1000;
  return {
    rocznyKosztZl,
    rocznyKosztSformatowany: formatPln(rocznyKosztZl)
  };
}

export function buildCzuwaniaValueMap(result: CzuwaniaResult): Record<string, string> {
  return { koszt_roczny_zl: result.rocznyKosztSformatowany };
}
