
export enum ScriptType {
  DEVANAGARI = 'DEVANAGARI',
  TIRHUTA = 'TIRHUTA',
  VATTEZHUTHU = 'VATTEZHUTHU'
}

export enum AppMode {
  TRANSLITERATE = 'TRANSLITERATE',
  VISION = 'VISION',
  UNIVERSAL = 'UNIVERSAL'
}

export interface TransliterationState {
  inputText: string;
  outputText: string;
  sourceScript: ScriptType;
  isLoading: boolean;
  progress: number;
  error: string | null;
}

export interface VisionState {
  image: string | null;
  vattezhuthuText: string;
  tamilText: string;
  englishTranslation: string;
  isLoading: boolean;
  error: string | null;
}

export interface UniversalState {
  image: string | null;
  identifiedLanguage: string;
  transcription: string;
  translation: string;
  isLoading: boolean;
  error: string | null;
}

export interface FileData {
  name: string;
  content: string;
  type: string;
}
