import type { Topic } from '../schema';
import { validateOdkladanieInputs, calculateOdkladanie, buildOdkladanieValueMap, type OdkladanieResult } from './odkladanie-10-zl';
import { validateCzuwaniaInputs, calculateCzuwania, buildCzuwaniaValueMap, type CzuwaniaResult } from './koszt-czuwania';

export interface CalculatorResult {
  calculator: string;
  results: unknown[];
  valueMap: Record<string, string>;
  summary: string;
}

const REGISTRY: Record<string, {
  validate: (t: Topic) => unknown;
  calculate: (v: unknown) => unknown;
  buildMap: (v: unknown) => Record<string, string>;
}> = {
  'odkladanie-10-zl': {
    validate: validateOdkladanieInputs as (t: Topic) => unknown,
    calculate: calculateOdkladanie as (v: unknown) => unknown,
    buildMap: buildOdkladanieValueMap as (v: unknown) => Record<string, string>
  },
  'koszt-czuwania': {
    validate: validateCzuwaniaInputs as (t: Topic) => unknown,
    calculate: calculateCzuwania as (v: unknown) => unknown,
    buildMap: buildCzuwaniaValueMap as (v: unknown) => Record<string, string>
  }
};

export function runCalculator(topic: Topic): CalculatorResult {
  const def = REGISTRY[topic.calculator];
  if (!def) {
    throw new Error(`Temat "${topic.id}": nieznany kalkulator "${topic.calculator}".`);
  }
  const inputs = def.validate(topic);
  const results = def.calculate(inputs);
  const valueMap = def.buildMap(results);
  const summary = buildSummary(topic.calculator, results);
  return { calculator: topic.calculator, results: [results], valueMap, summary };
}

function buildSummary(calculator: string, results: unknown): string {
  if (calculator === 'odkladanie-10-zl') {
    const arr = results as OdkladanieResult[];
    return arr.map(r => `${r.okresLata} ${r.okresSformatowany} = ${r.kwotaSformatowana}`).join('; ');
  }
  if (calculator === 'koszt-czuwania') {
    const r = results as CzuwaniaResult;
    return `Roczny koszt czuwania: ${r.rocznyKosztSformatowany}.`;
  }
  return '';
}
