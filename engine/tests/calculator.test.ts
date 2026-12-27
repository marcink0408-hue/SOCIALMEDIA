import { describe, it, expect } from 'vitest';
import { calculateOdkladanie, validateOdkladanieInputs } from '../src/calculators/odkladanie-10-zl';
import { validateTopic } from '../src/schema';

const topic = validateTopic({
  id: 'odkladanie-10-zl',
  title: 'test',
  calculator: 'odkladanie-10-zl',
  inputs: { kwotaDziennie: 10, dniWRoku: 365, okresyLata: [1, 5, 10] },
  assumptions: [],
  sources: [],
  validFrom: null,
  validTo: null
});

describe('kalkulator odkladanie-10-zl', () => {
  it('liczy poprawne wyniki: 3650, 18250, 36500', () => {
    const inputs = validateOdkladanieInputs(topic);
    const res = calculateOdkladanie(inputs);
    expect(res.map((r) => r.kwotaZl)).toEqual([3650, 18250, 36500]);
    expect(res.map((r) => r.dni)).toEqual([365, 1825, 3650]);
  });

  it('formatuje po polsku', () => {
    const inputs = validateOdkladanieInputs(topic);
    const res = calculateOdkladanie(inputs);
    expect(res[0].kwotaSformatowana).toBe('3 650 zł');
    expect(res[0].okresSformatowany).toBe('rok');
    expect(res[1].okresSformatowany).toBe('lat');
    expect(res[2].okresSformatowany).toBe('lat');
  });

  it('odrzuca nieprawidłowe dane', () => {
    const bad = validateTopic({ ...topic, inputs: { kwotaDziennie: null, dniWRoku: 365, okresyLata: [1] } });
    expect(() => validateOdkladanieInputs(bad)).toThrow();
  });
});
