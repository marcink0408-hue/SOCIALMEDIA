import { describe, it, expect } from 'vitest';
import { validateScenario } from '../src/openrouter/validator';

const known = new Set([
  'kwota_1lat', 'kwota_5lat', 'kwota_10lat',
  'okres_1lat', 'okres_5lat', 'okres_10lat',
  'dni_1lat', 'dni_5lat', 'dni_10lat',
  'koszt_roczny_zl'
]);

const baseScenario = {
  hook: 'Czy wiesz, ile możesz odłożyć?',
  scenes: [{ text: 'Testowe zdanie {kwota_1lat}.', valueKeys: ['kwota_1lat'] }],
  cta: 'Sprawdź to już dziś.'
};

describe('walidator scenariusza', () => {
  it('przypuszcza poprawny scenariusz z placeholderami', () => {
    const r = validateScenario(baseScenario, known);
    expect(r.ok).toBe(true);
  });

  it('odrzuca cyfrę poza placeholderem', () => {
    const s = { ...baseScenario, scenes: [{ text: 'Masz 36500 zł.', valueKeys: [] }] };
    const r = validateScenario(s, known);
    expect(r.ok).toBe(false);
    expect(r.reason).toContain('cyfrę');
  });

  it('odrzuca nieznany placeholder', () => {
    const s = { ...baseScenario, scenes: [{ text: 'Kwota {nieznany}.', valueKeys: ['nieznany'] }] };
    const r = validateScenario(s, known);
    expect(r.ok).toBe(false);
    expect(r.reason).toContain('nieznany placeholder');
  });

  it('odrzuca liczbę słowną "dwa"', () => {
    const s = { ...baseScenario, scenes: [{ text: 'Dwa lata oszczędzania.', valueKeys: [] }] };
    const r = validateScenario(s, known);
    expect(r.ok).toBe(false);
  });

  it('odrzuca "tysiące"', () => {
    const s = { ...baseScenario, scenes: [{ text: 'Tysiące złotych.', valueKeys: [] }] };
    const r = validateScenario(s, known);
    expect(r.ok).toBe(false);
  });

  it('odrzuca "połowa"', () => {
    const s = { ...baseScenario, scenes: [{ text: 'Połowa kwoty.', valueKeys: [] }] };
    const r = validateScenario(s, known);
    expect(r.ok).toBe(false);
  });

  it('przepuszcza "po drugie" (idiom)', () => {
    const s = { ...baseScenario, scenes: [{ text: 'Po drugie, warto oszczędzać.', valueKeys: [] }] };
    const r = validateScenario(s, known);
    expect(r.ok).toBe(true);
  });

  it('przepuszcza "z drugiej strony" (idiom)', () => {
    const s = { ...baseScenario, scenes: [{ text: 'Z drugiej strony, to bezpieczne.', valueKeys: [] }] };
    const r = validateScenario(s, known);
    expect(r.ok).toBe(true);
  });

  it('przepuszcza liczbę porządkową przed jednostką czasu', () => {
    const s = { ...baseScenario, scenes: [{ text: 'W pierwszym roku.', valueKeys: [] }] };
    const r = validateScenario(s, known);
    expect(r.ok).toBe(true);
  });

  it('przepuszcza "jeden" przed jednostką pieniądza', () => {
    const s = { ...baseScenario, scenes: [{ text: 'Jeden złoty.', valueKeys: [] }] };
    const r = validateScenario(s, known);
    expect(r.ok).toBe(true);
  });

  it('odrzuca "jeden" bez jednostki', () => {
    const s = { ...baseScenario, scenes: [{ text: 'Jeden test.', valueKeys: [] }] };
    const r = validateScenario(s, known);
    expect(r.ok).toBe(false);
  });

  it('odrzuca puste pole text', () => {
    const s = { ...baseScenario, scenes: [{ text: '', valueKeys: [] }] };
    const r = validateScenario(s, known);
    expect(r.ok).toBe(false);
  });
});
