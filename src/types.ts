export interface AppData {
  version: string;
  updatedAt: string;
  started: boolean;
  user: UserProfile;
  project: ProjectState;
  settings: Settings;
  research: ResearchState | null;
  results: ResultEntry[];
  plan: PlanEntry[];
  cinematic: CinematicState | null;
  automation: { step: AutomationStep; progress: number; currentStepLabel: string; loading: boolean; error: string | null };
}

export interface UserProfile {
  name: string;
  email: string;
  city: string;
  fbPageId: string;
  fbPageName: string;
  hasMetaBusinessSuite: boolean;
  googleAccount: boolean;
  elevenlabsAccount: boolean;
}

export interface ProjectState {
  currentStep: number;
  topic: TopicData | null;
  facts: FactData[];
  scenario: ScenarioData | null;
  images: ImageData[];
  voice: VoiceData | null;
  video: VideoData | null;
  control: ControlData | null;
  publish: PublishData | null;
  monetization: { version: string; updatedAt: string; risk: string; checks: any[]; notes: string[]; readyForExport: boolean; musicRecommendation?: any } | null;
}

export interface TopicProposal {
  id: string;
  title: string;
  description: string;
  city: string;
  region?: string;
  institution: string;
  institutionUrl: string;
  sourceUrl: string;
  materialType: 'fotografia' | 'dokument' | 'mapa' | 'publikacja' | 'artykuł' | 'pocztówka';
  verificationNeeded: boolean;
  category: string;
}

export interface TopicData {
  city: string;
  region?: string;
  proposals: TopicProposal[];
  selectedProposal: TopicProposal | null;
  chosenTopic: string;
  topicDescription: string;
  sourceInstitutions: string[];
  sourceLinks: string[];
  backupTopics: string[];
}

export interface FactData {
  id: string;
  text: string;
  sourceName?: string;
  sourceUrl: string;
  verified: boolean;
}

export interface ScenarioData {
  prompt: string;
  aiResponse: string;
  aiService: 'openrouter' | 'chatgpt' | 'claude' | 'copy';
  wordCount: number;
  status: 'too_short' | 'good' | 'too_long';
  model: string;
  title: string;
  description: string;
  hashtags: string[];
}

export type ImageSource =
  | 'wikimedia'
  | 'upload'
  | 'polona'
  | 'archiwach'
  | 'nac'
  | 'fotopolska'
  | 'europeana'
  | 'fbc'
  | 'sbc'
  | 'external';

export type RelevanceTier = 'very' | 'related' | 'supplementary';
export type AssetType = 'local' | 'external';
export type AssetStatus = 'available' | 'unavailable' | 'pending';

export interface ImageData {
  id: string;
  url: string;
  thumbUrl: string;
  title: string;
  description?: string;
  author: string;
  license: string;
  licenseUrl: string;
  sourceUrl?: string;
  source: ImageSource;
  downloaded: boolean;
  matchedSentence?: string;
  // Identyfikator pliku w IndexedDB (przesłane zdjęcia, wygenerowane materiały).
  fileId?: string;
  // Data powstania materiału, jeśli znana (np. "1934", "ok. 1920–1930").
  date?: string;
  // Okres materiału wyznaczany na podstawie metadanych lub opisu – nie nazwy pliku.
  period: 'archival' | 'modern' | 'unknown';
  // Ocena związku materiału z tematem rolki.
  relevance: RelevanceTier;
  relevanceScore: number;
  relevanceReasons: string[];
  // Bezpośredni odnośnik do zewnętrznego wyszukiwania (źródła bez API).
  externalSearchUrl?: string;
  // Typ zasobu: lokalny (IndexedDB) lub zewnętrzny (HTTPS).
  assetType: AssetType;
  // Dostępność zasobu.
  status: AssetStatus;
  // Komunikat błędu, jeśli zasób jest niedostępny.
  errorMessage?: string;
  // Oryginalny adres HTTPS dla zasobów zewnętrznych.
  originalUrl?: string;
}

export interface VoiceData {
  id: string;
  method: 'openrouter' | 'elevenlabs' | 'record';
  audioUrl: string | null;
  audioFileId: string | null;
  duration: number;
  text: string;
  file: File | null;
  model: string;
}

export interface VideoData {
  id: string;
  canvasFileId: string | null;
  videoFileId: string | null;
  canvasUrl: string | null;
  videoUrl: string | null;
  duration: number;
  musicFileId: string | null;
  musicLicense: string;
  musicRecommendation?: any;
  kenBurns: boolean;
  captions: boolean;
  titleCard: boolean;
  sourcesSlide: boolean;
  exported: boolean;
  format: 'mp4' | 'webm';
  approved: boolean;
}

export interface SearchQuery {
  label: string;
  query: string;
  source: 'wikimedia' | 'external';
  url?: string;
}

export interface ScoredImage {
  image: ImageData;
  tier: RelevanceTier;
  score: number;
  reasons: string[];
}

export interface MigrationReport {
  migrated: number;
  errors: string[];
  details: string[];
}

export type SaveResult = { ok: true } | { ok: false; error: string };

export interface ControlData {
  checks: {
    length: boolean;
    images: boolean;
    licenses: boolean;
    sources: boolean;
    captions: boolean;
    factsVerified: boolean;
    videoWatched: boolean;
    aiContentMarked: boolean;
  };
  issues: string[];
}

export interface PublishData {
  description: string;
  hashtags: string[];
  scheduledTime: string;
  metaBusinessSuiteOpened: boolean;
  postLink: string;
  published: boolean;
}

export interface Settings {
  openrouterApiKey: string;
  firebaseUrl: string;
  useFirebase: boolean;
  showRegulamin: boolean;
  europeanaApiKey: string;
}

// ---------- Research & fact proposal types ----------

export interface FactProposal {
  id: string;
  text: string;
  date?: string;
  sourceName: string;
  sourceUrl: string;
  description: string;
  confidence: 'high' | 'medium' | 'low';
  verifiedBySource: boolean;
  selected: boolean;
}

export interface ResearchSourceResult {
  source: string;
  sourceName: string;
  url: string;
  items: ResearchItem[];
  error?: string;
  status?: 'searched' | 'skipped' | 'error';
}

export interface ResearchItem {
  title: string;
  description: string;
  date?: string;
  url: string;
  sourceName: string;
}

export interface ResearchState {
  status: 'idle' | 'searching' | 'results' | 'error';
  query: string;
  city: string;
  topic: string;
  facts: FactProposal[];
  sources: ResearchSourceResult[];
  error?: string;
  selectedCount: number;
}

export interface ResultEntry {
  id: string;
  postLink: string;
  views: number;
  shares: number;
  comments: number;
  watchTime: number;
  date: string;
}

export interface PlanEntry {
  id: string;
  day: string;
  task: string;
  completed: boolean;
  date: string;
}

export interface ToolLink {
  name: string;
  url: string;
  description: string;
  type: 'free' | 'paid' | 'freemium';
  category: string;
}

// ---------- Cinematic mode types ----------

export interface ShotTableEntry {
  id: string;
  number: number;
  startTime: number;
  endTime: number;
  description: string;
  cameraMove: string;
  focalLength: number;
  shotType: 'wide' | 'narrow';
  cut: boolean;
}

export interface ShotsFile {
  content: string;
  shots: ShotTableEntry[];
  totalSeconds: number;
  validated: boolean;
  errors: string[];
}

export interface CinematicState {
  shotTable: ShotTableEntry[];
  shotsFile: ShotsFile | null;
  guideVideoUrl: string | null;
  guideVideoFile: File | null;
  reviewNotes: string[];
  correctionField: string;
  versions: ShotsFile[];
  currentVersion: number;
  musicFile: File | null;
  beats: number[];
  approved: boolean;
  higgsfieldPrompt: string;
  finalVideoUrl: string | null;
}

// ---------- Automation step types ----------

export type AutomationStep =
  | 'city'
  | 'topic'
  | 'facts'
  | 'scenario'
  | 'images'
  | 'voice'
  | 'montage'
  | 'approve'
  | 'publish';

export interface AutomationState {
  step: AutomationStep;
  progress: number; // 0-100
  currentStepLabel: string;
  loading: boolean;
  error: string | null;
}