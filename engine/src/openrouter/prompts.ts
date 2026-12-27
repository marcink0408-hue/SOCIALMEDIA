export interface PromptContext {
  topicTitle: string;
  calculator: string;
  summary: string;
  valueKeys: string[];
  assumptions: string[];
  durationSeconds: number;
}

export function buildScenarioPrompt(ctx: PromptContext): string {
  const valueKeysList = ctx.valueKeys.map((k) => `{${k}}`).join(', ');
  return `Jesteś scenarzystą krótkich filmów pionowych (Reels/TikTok/Shorts) dla marki "Nie Przepłacaj" (domowe koszty i oszczędzanie). Piszesz po polsku.

TEMAT: ${ctx.topicTitle}
KALKULATOR: ${ctx.calculator}
PODSUMAWANIE WYNIKÓW (liczy kod, nie podawaj własnych liczb): ${ctx.summary}
ZAŁOŻENIA: ${ctx.assumptions.join(' ')}
DOSTĘPNE PLACEHOLDERZY (używaj wyłącznie tych): ${valueKeysList}
DŁUGOŚĆ FILMU: ${ctx.durationSeconds} sekund.

ZASADY BEZWZGLĘDNE:
1. Zwróć wyłącznie poprawny JSON (brak tekstu przed/poza JSON). Pola: hook, scenes[{text, visual, valueKeys}], cta, title, description, hashtags.
2. W każdym polu tekstowym (hook, scenes[].text, cta, title, description) liczby podawaj WYŁĄCZNIE jako placeholdery {nazwaWartosci} z powyższej listy. Nigdy nie wpisuj cyfr ani słownych liczb (np. "dwa", "trzy", "sto", "tysiące", "połowa") poza jednostką pieniądza lub czasu.
3. Nie podawaj żadnych własnych kwot, stawek, procentów ani okresów. Liczby liczy wyłącznie kod.
4. Lektor czyta hook, wszystkie scenes[].text i cta. Każde zdanie z tych pól musi trafić do audio.
5. valueKeys w każdej scenie to lista placeholderów użytych w tej scenie.
6. Napisz mocny hook w pierwszych 2 sekundy. Zmień obraz/plan co najwyżej co 4 sekundy (pole visual).
7. Zakończ mocnym CTA. title, description i hashtagi osobno.
8. Bez porad inwestycyjnych, obietnic zysku i udawania eksperta. To symulacja, nie rekomendacja.

Przykład poprawnego użycia placeholdera: "Uzbierzesz {kwota_10lat} w ciągu 10 lat."
Przykład BŁĘDNEGO (odrzucone): "Uzbierzesz 36 500 zł w ciągu 10 lat." (cyfra poza placeholderem)
Przykład BŁĘDNEGO (odrzucone): "Dwieście złotych miesięcznie." (zabroniona liczba słowna)

Zwróć tylko JSON.`;
}
