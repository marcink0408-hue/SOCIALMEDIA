export interface AppData {
  version: string;
  updatedAt: string;
  started: boolean;
  user: UserProfile;
  project: ProjectState;
  settings: Settings;
  results: ResultEntry[];
  plan: PlanEntry[];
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

export interface TopicData {
  city: string;
  articles: WikipediaArticle[];
  selectedArticle: WikipediaArticle | null;
}

export interface WikipediaArticle {
  title: string;
  extract: string;
  url: string;
  pageid: number;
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
  source: 'wikimedia' | 'upload' | 'polona' | 'archiwach';
  downloaded: boolean;
}

export interface VoiceData {
  id: string;
  method: 'record' | 'elevenlabs';
  audioUrl: string | null;
  duration: number;
  text: string;
  file: File | null;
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