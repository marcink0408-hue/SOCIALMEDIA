export interface AppData {
  version: string;
  updatedAt: string;
  started: boolean;
  user: UserProfile;
  project: ProjectState;
  settings: Settings;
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
  aiService: 'gemini' | 'chatgpt' | 'claude' | 'copy';
  wordCount: number;
  status: 'too_short' | 'good' | 'too_long';
  model: string;
  title: string;
  description: string;
  hashtags: string[];
}

export interface ImageData {
  id: string;
  url: string;
  thumbUrl: string;
  title: string;
  author: string;
  license: string;
  licenseUrl: string;
  sourceUrl?: string;
  source: 'wikimedia' | 'upload' | 'polona' | 'archiwach' | 'nac';
  downloaded: boolean;
  matchedSentence?: string;
}

export interface VoiceData {
  id: string;
  method: 'gemini' | 'elevenlabs' | 'record';
  audioUrl: string | null;
  duration: number;
  text: string;
  file: File | null;
  model: string;
}

export interface VideoData {
  id: string;
  canvasUrl: string | null;
  videoUrl: string | null;
  duration: number;
  musicFile: File | null;
  musicLicense: string;
  kenBurns: boolean;
  captions: boolean;
  titleCard: boolean;
  sourcesSlide: boolean;
  exported: boolean;
  format: 'mp4' | 'webm';
  approved: boolean;
}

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
  geminiApiKey: string;
  firebaseUrl: string;
  useFirebase: boolean;
  showRegulamin: boolean;
  geminiModels: GeminiModel[];
  selectedModel: string;
}

export interface GeminiModel {
  name: string;
  displayName: string;
  isFlash: boolean;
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