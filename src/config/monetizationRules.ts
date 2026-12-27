// ============================================================
// CENTRALNY REGULAMIN MONETYZACJI META – SOCIAL STUDIO
// Źródła:
//   https://www.facebook.com/help/publisher/content-guidelines
//   https://www.facebook.com/help/publisher/169845596919485
//   https://transparency.meta.com/policies/community-standards/
//   https://www.facebook.com/sound/collection/
//   https://www.facebook.com/business/help/880459498798521
//   https://about.fb.com/news/2026/03/rewarding-original-creators-on-facebook/
//
// Data ostatniej aktualizacji: 2026-12-27
// ============================================================

export const MONETIZATION_VERSION = '1.0.0';
export const MONETIZATION_UPDATED_AT = '2026-12-27';

export type MonetizationRisk = 'low' | 'moderate' | 'high' | 'not_recommended';
export type MonetizationStatus = 'OK' | 'WARNING' | 'PROBLEM' | 'UNVERIFIED';

export interface MonetizationCheck {
  id: string;
  label: string;
  status: MonetizationStatus;
  message?: string;
  suggestion?: string;
}

export interface MonetizationReport {
  version: string;
  updatedAt: string;
  risk: MonetizationRisk;
  checks: MonetizationCheck[];
  notes: string[];
  readyForExport: boolean;
  musicRecommendation?: MusicRecommendation;
}

export interface MusicRecommendation {
  title?: string;
  author?: string;
  genre: string;
  mood: string;
  tempo: string;
  suggestedDuration: number;
  keywords: string[];
  justification: string;
  license: 'sound_collection_royalty_free' | 'licensed' | 'external' | 'own_recording' | 'none';
  soundCollectionUrl: string;
  imported: boolean;
  fileId?: string;
}

// ---------- A. NIEDOZWOLONE FORMATY ----------

export const FORBIDDEN_FORMATS = [
  { id: 'static_video', label: 'Statyczny film – jeden nieruchomy obraz bez istotnego ruchu' },
  { id: 'static_polls', label: 'Statyczne ankiety obrazkowe' },
  { id: 'slideshow', label: 'Pokaz slajdów – kolejne nieruchome zdjęcia bez wartościowego montażu' },
  { id: 'looped_clips', label: 'Zapętlone fragmenty filmu' },
  { id: 'text_compositions', label: 'Kompozycje tekstowe – obrazy/filmy jako tło dla dużej ilości tekstu' },
  { id: 'embedded_ads', label: 'Osadzone reklamy ręcznie umieszczone w filmie' },
] as const;

// ---------- B. NIEDOZWOLONE ZACHOWANIA ----------

export const FORBIDDEN_BEHAVIORS = [
  'Prośby o polubienia w zamian za ujawnienie informacji',
  'Prośby o udostępnienia w zamian za dalszą część historii',
  'Wymuszanie komentarzy',
  'Sztuczne zwiększanie aktywności',
  'Manipulacyjne wezwania do kliknięcia',
  'Nagabywanie odbiorcy',
  'Treści promujące ekstremalne zachowania dla uzyskania reakcji',
] as const;

// ---------- C. KATEGORIE OBEJMOWANE OGRANICZENIAMI ----------

export const SENSITIVE_CATEGORIES = [
  'spory społeczne',
  'narodowość i pochodzenie etniczne',
  'religia',
  'polityka',
  'imigracja',
  'rasa',
  'płeć',
  'orientacja seksualna',
  'niepełnosprawność',
  'konflikty społeczne',
  'tragedie',
  'śmierć',
  'obrażenia',
  'choroby',
  'przemoc',
  'wykorzystywanie',
  'zniszczenia',
  'katastrofy',
] as const;

export const TOPIC_RISK_LEVELS: Record<string, { level: MonetizationRisk; label: string }> = {
  'historia miast': { level: 'low', label: 'Niskie ryzyko' },
  'rozwój architektury': { level: 'low', label: 'Niskie ryzyko' },
  'dawne zakłady przemysłowe': { level: 'low', label: 'Niskie ryzyko' },
  'transport i koleje': { level: 'low', label: 'Niskie ryzyko' },
  'życie codzienne mieszkańców': { level: 'low', label: 'Niskie ryzyko' },
  'historia ulic i placów': { level: 'low', label: 'Niskie ryzyko' },
  'dawne szkoły': { level: 'low', label: 'Niskie ryzyko' },
  'rozwój handlu': { level: 'low', label: 'Niskie ryzyko' },
  'dawne fotografie': { level: 'low', label: 'Niskie ryzyko' },
  'historia lokalnych instytucji': { level: 'low', label: 'Niskie ryzyko' },
  'przemiany urbanistyczne': { level: 'low', label: 'Niskie ryzyko' },
  'historia rzemiosła': { level: 'low', label: 'Niskie ryzyko' },
  'technika i wynalazki': { level: 'low', label: 'Niskie ryzyko' },
  'historia lokalnych przedsiębiorstw': { level: 'low', label: 'Niskie ryzyko' },
  'wojna i okupacja': { level: 'high', label: 'Wysokie ryzyko' },
  'katastrofy naturalne': { level: 'high', label: 'Wysokie ryzyko' },
  'prześladowania': { level: 'high', label: 'Wysokie ryzyko' },
  'konflikty etniczne': { level: 'not_recommended', label: 'Temat niezalecany' },
} as const;

// ---------- D. TREŚCI SEKSUALNE I MOCNY JĘZYK ----------

export const FORBIDDEN_SEXUAL_AND_LANGUAGE = [
  'nagość o charakterze nieuzasadnionym',
  'erotyka',
  'pozycje seksualne',
  'seksualizacja postaci',
  'wulgarne gesty',
  'obsceniczny język',
  'wulgaryzmy',
  'obraźliwe określenia',
  'insynuacje seksualne',
] as const;

// ---------- E. DRASZTYCZA ZAWARTOŚĆ ----------

export const FORBIDDEN_DRAMATIC_CONTENT = [
  'krew',
  'otwarte rany',
  'zwłoki',
  'rozkład',
  'drastyczne obrażenia',
  'brutalne sceny',
  'makabryczne rekonstrukcje',
  'szczegółowe obrazy zabiegów medycznych',
  'szokujące obrazy fizjologiczne',
] as const;

// ---------- F. NIEDOZWOLONE KATEGORIE (dezinformacja) ----------

export const FORBIDDEN_MISINFORMATION = [
  'wymyślone daty',
  'wymyślone cytaty',
  'przypisywanie wypowiedzi historycznym osobom bez źródła',
  'przedstawianie hipotez jako faktów',
  'sensacyjne tytuły sugerujące niepotwierdzone wydarzenia',
  'informacje podważone przez wiarygodne źródła',
  'fałszywe informacje medyczne',
] as const;

// ---------- POMOCNICZE FUNKCJE REGULAMINU ----------

export function assessTopicRisk(topicTitle: string, topicDescription: string): MonetizationRisk {
  const text = `${topicTitle} ${topicDescription}`.toLowerCase();

  for (const [key, info] of Object.entries(TOPIC_RISK_LEVELS)) {
    if (text.includes(key.toLowerCase())) {
      return info.level;
    }
  }

  const highRiskKeywords = ['wojna', 'okupacja', 'katastrofa', 'prześladowania', 'tragedia', 'śmierć', 'przemoc'];
  for (const kw of highRiskKeywords) {
    if (text.includes(kw)) {
      return 'moderate';
    }
  }

  return 'low';
}

export function getDefaultMusicRecommendation(topicTitle: string, topicDescription: string, estimatedSeconds: number): MusicRecommendation {
  const text = `${topicTitle} ${topicDescription}`.toLowerCase();

  let genre = 'nostalgic documentary';
  let mood = 'reflective';
  let tempo = 'moderate';
  let keywords = ['nostalgic', 'vintage documentary', 'historical piano', 'cinematic ambient', 'old city', 'reflective instrumental'];
  let justification = 'Muzyka nostalgiczna, instrumentalna, subtelna – pasuje do opowieści historycznej o mieście.';

  if (/przemysł|kopalnia|huta|fabryka|przemysłowy/.test(text)) {
    genre = 'industrial documentary';
    mood = 'dynamic';
    tempo = 'moderate';
    keywords = ['industrial', 'documentary', 'factory', 'industrial ambient', 'rhythmic instrumental', 'mechanical'];
    justification = 'Muzyka industrialna, rytmiczna – pasuje do tematu rozwoju przemysłu.';
  } else if (/kolej|kolejowa|dworzec|lokomotywa|wagony/.test(text)) {
    genre = 'cinematic documentary';
    mood = 'dynamic';
    tempo = 'moderate';
    keywords = ['cinematic', 'documentary', 'train', 'railway', 'locomotive', 'journey'];
    justification = 'Muzyka filmowa, dynamiczna – pasuje do historii kolei i transportu.';
  } else if (/średniowiecze|zamek|rycerz|feudal/.test(text)) {
    genre = 'historical orchestral';
    mood = 'solemn';
    tempo = 'slow';
    keywords = ['orchestral', 'historical', 'medieval', 'cinematic', 'solemn', 'epic instrumental'];
    justification = 'Muzyka orkiestrowa, historyczna – pasuje do tematu średniowiecznego.';
  } else if (/technika|wynalazek|nowoczesność|postęp/.test(text)) {
    genre = 'electronic documentary';
    mood = 'curious';
    tempo = 'moderate';
    keywords = ['electronic', 'documentary', 'technology', 'innovation', 'synth', 'modern instrumental'];
    justification = 'Muzyka elektroniczna, dokumentalna – pasuje do tematu techniki i wynalazków.';
  } else if (/katastrofa|wojna|tragedia|śmierć|okupacja/.test(text)) {
    genre = 'somber documentary';
    mood = 'serious';
    tempo = 'slow';
    keywords = ['somber', 'serious', 'documentary', 'historical', 'respectful', 'minimal ambient'];
    justification = 'Muzyka stonowana, poważna, bez dramatyzowania – pasuje do trudnych tematów historycznych.';
  }

  return {
    genre,
    mood,
    tempo,
    suggestedDuration: estimatedSeconds,
    keywords,
    justification,
    license: 'none',
    soundCollectionUrl: 'https://www.facebook.com/sound/collection/',
    imported: false,
  };
}

export function getDefaultMonetizationReport(): MonetizationReport {
  return {
    version: MONETIZATION_VERSION,
    updatedAt: MONETIZATION_UPDATED_AT,
    risk: 'low',
    checks: [
      { id: 'format', label: 'Zgodność formatu filmu', status: 'UNVERIFIED', message: 'Czeka na ocenę montażu.' },
      { id: 'originality', label: 'Oryginalność materiału', status: 'UNVERIFIED', message: 'Czeka na ocenę scenariusza i montażu.' },
      { id: 'narration', label: 'Wartość dodana i autorska narracja', status: 'UNVERIFIED', message: 'Czeka na scenariusz.' },
      { id: 'facts', label: 'Wiarygodność faktów', status: 'UNVERIFIED', message: 'Czeka na fakty z researchu.' },
      { id: 'rights', label: 'Prawa do zdjęć i materiałów', status: 'UNVERIFIED', message: 'Czeka na materiały z kroku 4.' },
      { id: 'forbidden_content', label: 'Brak niedozwolonych treści', status: 'UNVERIFIED', message: 'Czeka na analizę scenariusza.' },
      { id: 'sensitive_categories', label: 'Ryzyko kategorii wrażliwych', status: 'UNVERIFIED', message: 'Czeka na ocenę tematu.' },
      { id: 'engagement', label: 'Brak sztucznego angażowania', status: 'UNVERIFIED', message: 'Czeka na ocenę scenariusza.' },
      { id: 'language', label: 'Zgodność języka', status: 'UNVERIFIED', message: 'Czeka na scenariusz.' },
      { id: 'music', label: 'Status muzyki i licencji', status: 'UNVERIFIED', message: 'Czeka na wybór muzyki z Sound Collection.' },
      { id: 'sources_slide', label: 'Obecność planszy źródeł', status: 'UNVERIFIED', message: 'Czeka na konfigurację kroku 6.' },
      { id: 'export_ready', label: 'Gotowość do eksportu', status: 'UNVERIFIED', message: 'Czeka na zakończenie produkcji.' },
    ],
    notes: [],
    readyForExport: false,
    musicRecommendation: undefined,
  };
}