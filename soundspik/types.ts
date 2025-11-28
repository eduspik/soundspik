
export enum TrackType {
  KICK = 'KICK',
  SNARE = 'SNARE',
  HIHAT = 'HIHAT',
  BASS = 'BASS',
  LEAD = 'LEAD',
  VOICE = 'VOICE',
}

export interface TrackData {
  id: TrackType;
  name: string;
  variantId: number; // 0-11
  steps: boolean[]; // 16 steps
  muted: boolean;
  solo: boolean;
  params: {
    volume: number; // 0-1
    decay: number; // 0.1 - 1.0
    tone: number; // 0-100 (Frequency modulation or filter)
    pitch: number; // 0-100 (Frequency offset/multiplier, center at 50)
    reverb: number; // 0-1 (Send level)
    delay: number; // 0-1 (Send level)
    pan: number; // -1 (Left) to 1 (Right)
  };
  color: string;
}

export interface SequencerState {
  bpm: number;
  tracks: TrackData[];
  isPlaying: boolean;
  currentStep: number;
  swing: number; // 0 to 1
  masterFilter: number; // 0 (Lowpass) to 50 (Open) to 100 (Highpass)
}

export interface Theme {
  id: string;
  name: string;
  colors: {
    bgGradient: string;
    panelBg: string;
    borderColor: string;
    accentText: string;
    accentButton: string;
    vizRgb: string; // "r,g,b"
  };
}

export type VisualizerMode = 'SPECTRUM' | 'WAVEFORM' | 'CIRCULAR';
export type BackgroundMode = 
  'PARTICLES' | 'ORBS' | 'WAVES' | 'RGB' | 'GLITCH' | 'RETROWAVE' | 
  'TUNNEL' | 'KALEIDO' | 'LIQUID' | 'STARFIELD' | 'MATRIX' | 'SPIRAL' | 'GAME' | 'OFF';

export type Language = 'en' | 'es';

export interface AIPatternResponse {
  bpm: number;
  description: string;
  tracks: {
    type: string; // Should match TrackType keys
    variantId?: number;
    steps: number[]; // Array of 0 or 1
    params: {
      volume: number;
      decay: number;
      tone: number;
      pitch: number;
      reverb: number;
      delay: number;
      pan: number;
    };
  }[];
}
