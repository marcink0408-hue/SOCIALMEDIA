export interface ValidationResult {
  ok: boolean;
  reason?: string;
  field?: string;
}

const MONEY_UNITS = new Set([
  'zł', 'złoty', 'złote', 'złotych', 'złotą', 'złotemu', 'złotych',
  'grosz', 'grosza', 'grosze', 'groszy', 'groszem', 'groszu'
]);

const TIME_UNITS = new Set([
  'rok', 'roku', 'lata', 'lat', 'rokiem',
  'miesiąc', 'miesiąca', 'miesiące', 'miesięcy', 'miesiącem', 'miesiącom',
  'dzień', 'dnia', 'dni', 'dniem', 'dniom',
  'godzina', 'godziny', 'godzin', 'godziną', 'godzinom',
  'tydzień', 'tygodnia', 'tygodnie', 'tygodni', 'tygodniem', 'tygodniom'
]);

const BANNED_QUANTITATIVE = new Set([
  'dwa', 'dwie', 'dwaj', 'dwoje', 'dwóch', 'dwoma', 'dwiema', 'dwóm', 'dwu',
  'trzy', 'trzech', 'trzem', 'trzema', 'troje',
  'cztery', 'czterech', 'czterem', 'czterema', 'czworo',
  'pięć', 'pięciu', 'pięcioma', 'pięciom', 'pięcioro',
  'sześć', 'sześciu', 'sześcio', 'sześcioma', 'sześciom', 'sześcioro',
  'siedem', 'siedmiu', 'siedmioma', 'siedmiom', 'siedemset', 'siedmioro',
  'osiem', 'ośmiu', 'osmioma', 'ośmiom', 'osiemset', 'ośmioro',
  'dziewięć', 'dziewięciu', 'dziewięcioma', 'dziewięciom', 'dziewięćset', 'dziewięcioro',
  'dziesięć', 'dziesięciu', 'dziesięcioma', 'dziesięciom', 'dziesięcioro',
  'dwadzieścia', 'dwudziestu', 'dwudziestoma',
  'trzydzieści', 'trzydziestu', 'czterdzieści', 'pięćdziesiąt', 'sześćdziesiąt',
  'siedemdziesiąt', 'osiemdziesiąt', 'dziewięćdziesiąt',
  'sto', 'setki', 'set', 'tysiąc', 'tysiące', 'tysięcy', 'tysiąca',
  'milion', 'miliony', 'milionów', 'miliard', 'miliardy',
  'kilkaset', 'kilkadziesiąt', 'kilka', 'parę',
  'połowa', 'pół', 'ćwierć',
  'dwukrotnie', 'trzykrotnie', 'wielokrotnie', 'kilkakrotnie',
  'obojga', 'troje', 'czworo', 'piątroje'
]);

const ORDINAL_NUMERALS = new Set([
  'pierwszy', 'pierwsza', 'pierwsze', 'pierwszego', 'pierwszej', 'pierwszemu', 'pierwszymi', 'pierwszych', 'pierwszym', 'pierwszą',
  'drugi', 'druga', 'drugie', 'drugiego', 'drugiej', 'drugiemu', 'drugimi', 'drugich', 'drugim', 'drugą',
  'trzeci', 'trzecia', 'trzecie', 'trzeciego', 'trzeciej', 'trzeciemu', 'trzecimi', 'trzecich', 'trzecim', 'trzecią',
  'czwarty', 'czwarta', 'czwarte', 'czwartego', 'czwartej', 'czwartemu', 'czwartymi', 'czwartych', 'czwartym', 'czwartą',
  'piąty', 'piąta', 'piąte', 'piątego', 'piątej', 'piątemu', 'piątymi', 'piątych', 'piątym', 'piątką',
  'szósty', 'szósta', 'szóste', 'szóstego', 'szóstej', 'szóstemu', 'szóstymi', 'szóstych', 'szóstym', 'szóstą',
  'siódmy', 'siódma', 'siódme', 'siódmego', 'siódmej', 'siódmemu', 'siódmymi', 'siódmych', 'siódmym', 'siódmą',
  'ósmy', 'ósma', 'ósme', 'ósmego', 'ósmej', 'ósmemu', 'ósmymi', 'ósmych', 'ósmym', 'ósmą',
  'dziewiąty', 'dziewiąta', 'dziewiąte', 'dziewiątego', 'dziewiątej', 'dziewiątemu', 'dziewiątymi', 'dziewiątych', 'dziewiątym', 'dziewiątą',
  'dziesiąty', 'dziesiąta', 'dziesiąte', 'dziesiątego', 'dziesiątej', 'dziesiątemu', 'dziesiątymi', 'dziesiątych', 'dziesiątym', 'dziesiątą'
]);

const JEDEN_FORMS = new Set([
  'jeden', 'jedna', 'jedno', 'jedne', 'jedną', 'jednego', 'jednemu', 'jednych', 'jednem', 'jednym'
]);

const FORBIDDEN_PHRASES = [
  'gwarantowany zysk', 'pewny zysk', 'szybki zysk', 'nie ryzykuj', 'inwestuj ',
  'portfel inwestycyjny', 'rekomendacja inwestycyjna', 'porada inwestycyjna',
  'ekspert ds.', 'jesteśmy ekspertami', 'specjalista ds. inwestycji'
];

export function isKnownPlaceholder(token: string, known: Set<string>): boolean {
  const m = token.match(/^\{([^}]+)\}$/);
  if (!m) return false;
  return known.has(m[1]);
}

export function validateText(
  text: string,
  knownPlaceholders: Set<string>,
  fieldName: string
): ValidationResult {
  if (typeof text !== 'string' || text.trim().length === 0) {
    return { ok: false, reason: `Pole "${fieldName}" jest puste.`, field: fieldName };
  }

  const tokens: Array<{ type: 'placeholder' | 'word'; value: string; raw: string }> = [];
  const re = /\{[^}]*\}|[A-Za-zĄĆĘŁŃÓŚŹŻąćęłńóśźż0-9]+/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(text)) !== null) {
    const raw = match[0];
    if (raw.startsWith('{') && raw.endsWith('}')) {
      tokens.push({ type: 'placeholder', value: raw, raw });
    } else {
      tokens.push({ type: 'word', value: raw.toLowerCase(), raw });
    }
  }

  const lower = text.toLowerCase();
  for (const phrase of FORBIDDEN_PHRASES) {
    if (lower.includes(phrase)) {
      return { ok: false, reason: `Pole "${fieldName}" zawiera zabronione wyrażenie "${phrase}".`, field: fieldName };
    }
  }

  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    const next = tokens[i + 1];
    const prev = tokens[i - 1];

    if (tok.type === 'placeholder') {
      if (!isKnownPlaceholder(tok.value, knownPlaceholders)) {
        return { ok: false, reason: `Pole "${fieldName}" zawiera nieznany placeholder "${tok.raw}".`, field: fieldName };
      }
      continue;
    }

    const word = tok.value;
    if (/\d/.test(word)) {
      return { ok: false, reason: `Pole "${fieldName}" zawiera cyfrę poza placeholderem ("${tok.raw}").`, field: fieldName };
    }

    if (BANNED_QUANTITATIVE.has(word)) {
      return { ok: false, reason: `Pole "${fieldName}" zawiera zabronioną liczbę/ilość ("${tok.raw}").`, field: fieldName };
    }

    if (ORDINAL_NUMERALS.has(word)) {
      const isPoDrugie = prev && prev.value === 'po';
      const jestZDrugejStrony = prev && prev.value === 'z' && next && next.value === 'strony';
      const przedJednostka = next && (MONEY_UNITS.has(next.value) || TIME_UNITS.has(next.value));
      if (!(przedJednostka || isPoDrugie || jestZDrugejStrony)) {
        return { ok: false, reason: `Pole "${fieldName}" zawiera liczbę porządkową poza jednostką pieniądza/czasu ("${tok.raw}").`, field: fieldName };
      }
      continue;
    }

    if (JEDEN_FORMS.has(word)) {
      const przedJednostka = next && (MONEY_UNITS.has(next.value) || TIME_UNITS.has(next.value));
      if (!przedJednostka) {
        return { ok: false, reason: `Pole "${fieldName}" zawiera "jeden" poza jednostką pieniądza/czasu ("${tok.raw}").`, field: fieldName };
      }
      continue;
    }
  }

  return { ok: true };
}

export function validateScenario(
  scenario: { hook: string; scenes: Array<{ text: string; valueKeys: string[] }>; cta: string },
  knownPlaceholders: Set<string>
): ValidationResult {
  const fields: Array<{ name: string; text: string }> = [];
  fields.push({ name: 'hook', text: scenario.hook });
  fields.push({ name: 'cta', text: scenario.cta });
  scenario.scenes.forEach((s, idx) => {
    fields.push({ name: `scenes[${idx}].text`, text: s.text });
  });
  for (const f of fields) {
    const res = validateText(f.text, knownPlaceholders, f.name);
    if (!res.ok) return res;
  }
  return { ok: true };
}

