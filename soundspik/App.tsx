
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { TrackType, TrackData, SequencerState, Theme, BackgroundMode, Language } from './types';
import { audioEngine } from './services/audioEngine';
import TrackRow from './components/TrackRow';
import { Visualizer } from './components/Visualizer';
import { InteractiveBackground } from './components/InteractiveBackground';
import { generatePattern } from './services/geminiService';
import { 
    PlayIcon, 
    PauseIcon, 
    SparklesIcon, 
    ArrowPathIcon,
    ArrowDownTrayIcon,
    PaintBrushIcon,
    XMarkIcon,
    MusicalNoteIcon,
    CubeIcon,
    GlobeAltIcon,
    PuzzlePieceIcon,
    TrashIcon,
    Square2StackIcon,
    BoltIcon,
    HandRaisedIcon
} from '@heroicons/react/24/solid';

// --- Theme Configuration ---
const THEMES: Record<string, Theme> = {
  nebula: {
    id: 'nebula',
    name: 'Nebula',
    colors: {
      bgGradient: 'bg-gradient-to-br from-[#1a0b2e] via-[#2d1b4e] to-[#0f0518]',
      panelBg: 'bg-[#2d1b4e]/30',
      borderColor: 'border-purple-500/20',
      accentText: 'text-purple-300',
      accentButton: 'bg-purple-600 hover:bg-purple-500 shadow-purple-500/50',
      vizRgb: '168, 85, 247' // Purple
    }
  },
  cyberpunk: {
    id: 'cyberpunk',
    name: 'Cyberpunk',
    colors: {
      bgGradient: 'bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-zinc-900 via-black to-zinc-950',
      panelBg: 'bg-zinc-900/60',
      borderColor: 'border-yellow-400/30',
      accentText: 'text-yellow-400',
      accentButton: 'bg-yellow-500 hover:bg-yellow-400 text-black shadow-yellow-500/50',
      vizRgb: '250, 204, 21' // Yellow
    }
  },
  ocean: {
    id: 'ocean',
    name: 'Abyss',
    colors: {
      bgGradient: 'bg-gradient-to-t from-teal-950 via-cyan-950 to-slate-950',
      panelBg: 'bg-cyan-950/30',
      borderColor: 'border-cyan-400/20',
      accentText: 'text-cyan-300',
      accentButton: 'bg-cyan-600 hover:bg-cyan-500 shadow-cyan-500/50',
      vizRgb: '34, 211, 238' // Cyan
    }
  },
  crimson: {
    id: 'crimson',
    name: 'Crimson',
    colors: {
      bgGradient: 'bg-gradient-to-br from-red-950 via-rose-950 to-black',
      panelBg: 'bg-rose-950/30',
      borderColor: 'border-rose-500/20',
      accentText: 'text-rose-300',
      accentButton: 'bg-rose-600 hover:bg-rose-500 shadow-rose-500/50',
      vizRgb: '244, 63, 94' // Rose
    }
  },
  forest: {
    id: 'forest',
    name: 'Forest',
    colors: {
      bgGradient: 'bg-gradient-to-br from-emerald-950 via-green-950 to-black',
      panelBg: 'bg-emerald-950/30',
      borderColor: 'border-emerald-500/20',
      accentText: 'text-emerald-300',
      accentButton: 'bg-emerald-600 hover:bg-emerald-500 shadow-emerald-500/50',
      vizRgb: '16, 185, 129' // Emerald
    }
  },
  sunset: {
    id: 'sunset',
    name: 'Sunset',
    colors: {
      bgGradient: 'bg-gradient-to-br from-orange-900 via-red-900 to-purple-900',
      panelBg: 'bg-orange-950/30',
      borderColor: 'border-orange-500/20',
      accentText: 'text-orange-300',
      accentButton: 'bg-orange-600 hover:bg-orange-500 shadow-orange-500/50',
      vizRgb: '249, 115, 22' // Orange
    }
  },
  rainbow: {
    id: 'rainbow',
    name: 'Rainbow RGB',
    colors: {
        bgGradient: 'bg-gradient-to-r from-red-900 via-green-900 to-blue-900 animate-pulse',
        panelBg: 'bg-white/5',
        borderColor: 'border-white/20',
        accentText: 'text-white',
        accentButton: 'bg-gradient-to-r from-red-500 via-green-500 to-blue-500 hover:brightness-110 shadow-white/20',
        vizRgb: '255, 255, 255'
    }
  }
};

// --- Preset Configuration ---
const GENRE_PRESETS = {
  techno: {
    bpm: 132,
    tracks: [
      { id: TrackType.KICK, variantId: 1, steps: [1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0] },
      { id: TrackType.BASS, variantId: 2, steps: [0,0,1,0, 0,0,1,0, 0,0,1,0, 0,0,1,0] },
      { id: TrackType.HIHAT, variantId: 1, steps: [0,0,1,0, 0,0,1,0, 0,0,1,0, 0,0,1,0] },
      { id: TrackType.SNARE, variantId: 0, steps: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0] }, 
    ]
  },
  dnb: {
    bpm: 174,
    tracks: [
      { id: TrackType.KICK, variantId: 3, steps: [1,0,0,0, 0,0,0,0, 0,0,1,0, 0,0,0,0] },
      { id: TrackType.SNARE, variantId: 4, steps: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0] },
      { id: TrackType.HIHAT, variantId: 2, steps: [1,1,1,1, 1,1,1,1, 1,1,1,1, 1,1,1,1] },
      { id: TrackType.BASS, variantId: 1, steps: [1,0,0,0, 0,0,0,0, 0,0,0,0, 0,1,0,0] }
    ]
  },
  house: {
    bpm: 124,
    tracks: [
      { id: TrackType.KICK, variantId: 0, steps: [1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0] },
      { id: TrackType.HIHAT, variantId: 1, steps: [0,0,1,0, 0,0,1,0, 0,0,1,0, 0,0,1,0] },
      { id: TrackType.SNARE, variantId: 1, steps: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0] },
      { id: TrackType.BASS, variantId: 10, steps: [0,0,1,0, 0,0,0,0, 0,0,1,0, 0,1,0,0] }
    ]
  }
}

// --- Translations ---
const TEXTS = {
  en: {
    subtitle: "GENERATE GROOVE MUSIC",
    studioStyle: "STUDIO STYLE",
    colorScheme: "COLOR SCHEME",
    dynamicBg: "DYNAMIC BACKGROUND",
    masterControl: "MASTER CONTROL",
    tempo: "TEMPO",
    live: "LIVE",
    ready: "READY",
    export: "EXPORT",
    save: "SAVE",
    rec: "REC",
    aiComposer: "AI COMPOSER",
    gen: "GEN",
    placeholder: "Describe sound (e.g. Acid Techno)",
    sequencer: "STEP SEQUENCER",
    bgDesc: "Backgrounds react to audio intensity.",
    randomize: "RANDOMIZE ALL",
    clearAll: "CLEAR ALL",
    customColor: "Custom Color",
    resonance: "RESONANCE (Q)",
    filter: "DJ FILTER",
    preset: "QUICK LOAD",
    aiPrompts: ["Deep House Groove", "Aggressive DnB", "Hypnotic Techno", "Ambient Pad"],
    performance: "LIVE PERFORMANCE",
    snapshots: "PATTERN SNAPSHOTS",
    xyPad: "XY FX PAD",
    triggers: "MANUAL TRIGGERS",
    bgModes: {
      PARTICLES: "PARTICLES",
      ORBS: "BUBBLES",
      WAVES: "WAVES",
      RGB: "RGB MODE",
      GLITCH: "GLITCH",
      RETROWAVE: "RETROWAVE",
      TUNNEL: "TUNNEL 3D",
      KALEIDO: "KALEIDOSCOPE",
      LIQUID: "FLUID FLOW",
      STARFIELD: "WARP SPEED",
      MATRIX: "MATRIX",
      SPIRAL: "VORTEX",
      GAME: "VIDEO GAME",
      OFF: "OFF"
    }
  },
  es: {
    subtitle: "GENERAR MÚSICA GROOVE",
    studioStyle: "ESTILO DEL ESTUDIO",
    colorScheme: "ESQUEMA DE COLOR",
    dynamicBg: "FONDO DINÁMICO",
    masterControl: "CONTROL MAESTRO",
    tempo: "TIEMPO",
    live: "EN VIVO",
    ready: "LISTO",
    export: "EXPORTAR",
    save: "GUARDAR",
    rec: "GRABAR",
    aiComposer: "COMPOSITOR IA",
    gen: "CREAR",
    placeholder: "Describe tu sonido...",
    sequencer: "SECUENCIADOR",
    bgDesc: "El fondo reacciona a la intensidad del audio.",
    randomize: "ALEATORIZAR TODO",
    clearAll: "BORRAR TODO",
    customColor: "Color Personalizado",
    resonance: "RESONANCIA (Q)",
    filter: "FILTRO DJ",
    preset: "CARGA RÁPIDA",
    aiPrompts: ["Ritmo Deep House", "DnB Agresivo", "Techno Hipnótico", "Pad Ambiental"],
    performance: "ACTUACIÓN EN VIVO",
    snapshots: "SNAPSHOTS DE PATRÓN",
    xyPad: "PAD XY FX",
    triggers: "DISPARADORES MANUALES",
    bgModes: {
      PARTICLES: "PARTÍCULAS",
      ORBS: "BURBUJAS",
      WAVES: "ONDAS",
      RGB: "MODO RGB",
      GLITCH: "GLITCH",
      RETROWAVE: "RETROWAVE",
      TUNNEL: "TÚNEL 3D",
      KALEIDO: "CALEIDOSCOPIO",
      LIQUID: "FLUJO",
      STARFIELD: "VELOCIDAD LUZ",
      MATRIX: "MATRIX",
      SPIRAL: "VÓRTICE",
      GAME: "VIDEOJUEGO",
      OFF: "APAGADO"
    }
  }
};

// Initial State
const initialTracks: TrackData[] = [
  { 
    id: TrackType.KICK, 
    name: 'Kick', 
    variantId: 0,
    steps: Array(16).fill(false).map((_, i) => i % 4 === 0), 
    params: { volume: 0.8, decay: 0.5, tone: 50, pitch: 50, reverb: 0, delay: 0, pan: 0 },
    color: 'bg-rose-500',
    muted: false, solo: false
  },
  { 
    id: TrackType.SNARE, 
    name: 'Snare', 
    variantId: 0,
    steps: Array(16).fill(false).map((_, i) => i % 8 === 4), 
    params: { volume: 0.7, decay: 0.4, tone: 30, pitch: 50, reverb: 0.3, delay: 0.1, pan: 0 },
    color: 'bg-amber-500',
    muted: false, solo: false
  },
  { 
    id: TrackType.HIHAT, 
    name: 'HiHat', 
    variantId: 0,
    steps: Array(16).fill(false).map((_, i) => i % 2 !== 0), 
    params: { volume: 0.5, decay: 0.2, tone: 80, pitch: 55, reverb: 0.1, delay: 0, pan: 0 },
    color: 'bg-cyan-500',
    muted: false, solo: false
  },
  { 
    id: TrackType.BASS, 
    name: 'Bass', 
    variantId: 0,
    steps: Array(16).fill(false), 
    params: { volume: 0.6, decay: 0.6, tone: 20, pitch: 50, reverb: 0.1, delay: 0.2, pan: 0 },
    color: 'bg-purple-600',
    muted: false, solo: false
  },
  { 
    id: TrackType.LEAD, 
    name: 'Lead', 
    variantId: 0,
    steps: Array(16).fill(false), 
    params: { volume: 0.4, decay: 0.7, tone: 60, pitch: 50, reverb: 0.5, delay: 0.5, pan: 0 },
    color: 'bg-emerald-500',
    muted: false, solo: false
  },
  { 
    id: TrackType.VOICE, 
    name: 'Voice', 
    variantId: 0,
    steps: Array(16).fill(false), 
    params: { volume: 0.8, decay: 1.0, tone: 50, pitch: 50, reverb: 0.2, delay: 0.2, pan: 0 },
    color: 'bg-orange-500',
    muted: false, solo: false
  },
];

const App: React.FC = () => {
  const [state, setState] = useState<SequencerState>({
    bpm: 128,
    tracks: initialTracks,
    isPlaying: false,
    currentStep: 0,
    swing: 0, // Used as Resonance now
    masterFilter: 50
  });

  const [currentTheme, setCurrentTheme] = useState<Theme>(THEMES.nebula);
  const [isThemePanelOpen, setIsThemePanelOpen] = useState(false);
  const [bgMode, setBgMode] = useState<BackgroundMode>('PARTICLES');
  const [lang, setLang] = useState<Language>('es');
  const [customColor, setCustomColor] = useState("#ffffff");

  const [prompt, setPrompt] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [aiMessage, setAiMessage] = useState<string | null>(null);
  
  // Recording State
  const [isRecording, setIsRecording] = useState(false);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const [exportFormat, setExportFormat] = useState<string>('audio/webm');
  const [supportedFormats, setSupportedFormats] = useState<string[]>([]);

  // Performance State
  const [snapshots, setSnapshots] = useState<Record<string, TrackData[]>>({});
  const xyPadRef = useRef<HTMLDivElement>(null);
  const [xyActive, setXyActive] = useState(false);

  // Refs
  const tracksRef = useRef(state.tracks);
  const bpmRef = useRef(state.bpm);
  const swingRef = useRef(state.swing);
  const filterRef = useRef(state.masterFilter);
  
  const t = TEXTS[lang];

  useEffect(() => { tracksRef.current = state.tracks; }, [state.tracks]);
  useEffect(() => { bpmRef.current = state.bpm; }, [state.bpm]);
  useEffect(() => { swingRef.current = state.swing; }, [state.swing]);
  useEffect(() => { filterRef.current = state.masterFilter; }, [state.masterFilter]);

  useEffect(() => {
    // Initial Setup
    audioEngine.setCallbacks(
      (step) => setState(prev => ({ ...prev, currentStep: step })),
      () => tracksRef.current,
      () => bpmRef.current,
      () => swingRef.current,
      () => filterRef.current
    );
    
    setSupportedFormats(audioEngine.getSupportedMimeTypes());

    return () => audioEngine.stop();
  }, []);

  const ensureAudioInit = useCallback(() => {
     audioEngine.init();
  }, []);

  const toggleLanguage = () => {
      setLang(prev => prev === 'en' ? 'es' : 'en');
  };

  // --- Handlers ---

  const handleCustomColorChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const color = e.target.value;
      setCustomColor(color);
      const r = parseInt(color.slice(1, 3), 16);
      const g = parseInt(color.slice(3, 5), 16);
      const b = parseInt(color.slice(5, 7), 16);
      const newTheme: Theme = {
          id: 'custom',
          name: t.customColor,
          colors: {
              bgGradient: `bg-black`, 
              panelBg: `bg-[${color}]/20`,
              borderColor: `border-[${color}]/30`,
              accentText: `text-[${color}]`,
              accentButton: `bg-[${color}] hover:brightness-110 shadow-[${color}]/50`,
              vizRgb: `${r},${g},${b}`
          }
      };
      setCurrentTheme(newTheme);
  };

  const handleTogglePlay = () => {
    ensureAudioInit();
    const playing = audioEngine.togglePlay();
    setState(prev => ({ ...prev, isPlaying: playing }));
    if (!playing && isRecording) stopRecording();
  };

  const startRecording = () => {
      ensureAudioInit();
      if (!state.isPlaying) {
        audioEngine.start();
        setState(prev => ({ ...prev, isPlaying: true }));
      }
      const success = audioEngine.startRecording(exportFormat);
      if (success) {
          setIsRecording(true);
          setRecordedUrl(null);
      }
  };

  const stopRecording = async () => {
      const result = await audioEngine.stopRecording();
      setIsRecording(false);
      if (result) {
          const url = URL.createObjectURL(result.blob);
          setRecordedUrl(url);
      }
  };

  const handleStepToggle = useCallback((trackIndex: number, stepIndex: number) => {
    ensureAudioInit();
    setState(prev => {
        const newTracks = [...prev.tracks];
        const updatedTrack = { ...newTracks[trackIndex], steps: [...newTracks[trackIndex].steps] };
        updatedTrack.steps[stepIndex] = !updatedTrack.steps[stepIndex];
        newTracks[trackIndex] = updatedTrack;
        return { ...prev, tracks: newTracks };
    });
  }, [ensureAudioInit]);

  const handleParamChange = useCallback((trackIndex: number, param: keyof TrackData['params'], value: number) => {
    ensureAudioInit();
    setState(prev => {
        const newTracks = [...prev.tracks];
        const updatedTrack = { ...newTracks[trackIndex], params: { ...newTracks[trackIndex].params, [param]: value } };
        newTracks[trackIndex] = updatedTrack;
        return { ...prev, tracks: newTracks };
    });
  }, [ensureAudioInit]);

  const handleVariantChange = useCallback((trackIndex: number, direction: 'next' | 'prev') => {
      ensureAudioInit();
      setState(prev => {
          const newTracks = [...prev.tracks];
          const total = audioEngine.getVariantCount();
          let nextId = newTracks[trackIndex].variantId;
          
          if (direction === 'next') {
            nextId = (nextId + 1) % total;
          } else {
            nextId = (nextId - 1 + total) % total;
          }
          
          newTracks[trackIndex] = { ...newTracks[trackIndex], variantId: nextId };
          return { ...prev, tracks: newTracks };
      });
  }, [ensureAudioInit]);

  const handleColorChange = useCallback((trackIndex: number, color: string) => {
    setState(prev => {
        const newTracks = [...prev.tracks];
        newTracks[trackIndex] = { ...newTracks[trackIndex], color };
        return { ...prev, tracks: newTracks };
    });
  }, []);

  const handleBpmChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setState(prev => ({ ...prev, bpm: parseInt(e.target.value) }));
  };

  const handleClearTrack = useCallback((trackIndex: number) => {
      ensureAudioInit();
      setState(prev => {
          const newTracks = [...prev.tracks];
          newTracks[trackIndex] = { ...newTracks[trackIndex], steps: new Array(16).fill(false) };
          return { ...prev, tracks: newTracks };
      });
  }, [ensureAudioInit]);

  // --- Algorithmic Generators ---

  const generateMusicalPattern = useCallback((type: TrackType): boolean[] => {
      const steps = new Array(16).fill(false);
      let stepCount = 0;
      const MAX_STEPS = 6; 
      const addStep = (idx: number, prob: number) => {
          if (stepCount >= MAX_STEPS) return;
          if (Math.random() < prob) { steps[idx] = true; stepCount++; }
      };
      if (type === TrackType.KICK) {
          addStep(0, 0.95); addStep(4, 0.8); addStep(8, 0.95); addStep(12, 0.8);
          addStep(2, 0.1); addStep(7, 0.1); addStep(10, 0.1); addStep(14, 0.2);
      } else if (type === TrackType.SNARE) {
          addStep(4, 0.9); addStep(12, 0.9);
          addStep(2, 0.05); addStep(7, 0.1); addStep(9, 0.05); addStep(15, 0.2);
      } else if (type === TrackType.HIHAT) {
          for(let i=0; i<16; i+=2) addStep(i, 0.8);
          for(let i=1; i<16; i+=2) addStep(i, 0.3);
      } else if (type === TrackType.BASS) {
          addStep(0, 0.6); addStep(2, 0.4); addStep(5, 0.3); addStep(7, 0.3); addStep(10, 0.3); addStep(14, 0.3);
      } else if (type === TrackType.LEAD) {
          addStep(0, 0.2); addStep(3, 0.3); addStep(6, 0.3); addStep(9, 0.2); addStep(11, 0.3); addStep(14, 0.2);
      }
      return steps;
  }, []);

  const handleRandomizeTrack = useCallback((trackIndex: number) => {
      ensureAudioInit();
      setState(prev => {
          const newTracks = [...prev.tracks];
          const track = newTracks[trackIndex];
          const steps = generateMusicalPattern(track.id);
          const variantId = Math.floor(Math.random() * audioEngine.getVariantCount());
          const params = { ...track.params };
          params.decay = 0.2 + Math.random() * 0.6;
          params.tone = Math.random() * 80 + 10;
          params.pitch = 40 + Math.random() * 20;
          
          newTracks[trackIndex] = { ...track, steps, variantId, params };
          return { ...prev, tracks: newTracks };
      });
  }, [ensureAudioInit, generateMusicalPattern]);

  // Euclidean Rhythm Algorithm (Bjorklund)
  const calculateEuclideanSteps = (steps: number, pulses: number): boolean[] => {
      const pattern = new Array(steps).fill(false);
      if (pulses > steps || pulses === 0) return pattern;
      
      let bucket = 0;
      for (let i = 0; i < steps; i++) {
          bucket += pulses;
          if (bucket >= steps) {
              bucket -= steps;
              pattern[i] = true;
          }
      }
      return pattern;
  };

  const handleEuclideanTrack = useCallback((trackIndex: number) => {
      ensureAudioInit();
      setState(prev => {
          const newTracks = [...prev.tracks];
          // Cycle through density: 3, 5, 7, 11 hits
          const currentHits = newTracks[trackIndex].steps.filter(s => s).length;
          let nextHits = 3;
          if (currentHits === 3) nextHits = 5;
          else if (currentHits === 5) nextHits = 7;
          else if (currentHits === 7) nextHits = 11;
          else if (currentHits === 11) nextHits = 3;
          
          // Shift start for variation
          const shift = Math.floor(Math.random() * 4);
          let pattern = calculateEuclideanSteps(16, nextHits);
          
          // Rotate array
          for(let i=0; i<shift; i++) pattern.unshift(pattern.pop()!);
          
          newTracks[trackIndex] = { ...newTracks[trackIndex], steps: pattern };
          return { ...prev, tracks: newTracks };
      });
  }, [ensureAudioInit]);

  const handleToggleMute = useCallback((trackIndex: number) => {
      setState(prev => {
        const newTracks = [...prev.tracks];
        newTracks[trackIndex] = { ...newTracks[trackIndex], muted: !newTracks[trackIndex].muted };
        return { ...prev, tracks: newTracks };
      });
  }, []);

  const handleToggleSolo = useCallback((trackIndex: number) => {
      setState(prev => {
        const newTracks = [...prev.tracks];
        newTracks[trackIndex] = { ...newTracks[trackIndex], solo: !newTracks[trackIndex].solo };
        return { ...prev, tracks: newTracks };
      });
  }, []);

  const handleClearAll = () => {
      ensureAudioInit();
      const newTracks = state.tracks.map(track => ({ ...track, steps: new Array(16).fill(false) }));
      setState(prev => ({ ...prev, tracks: newTracks }));
  };

  const handleRandomizeAll = () => {
    ensureAudioInit();
    const newTracks = state.tracks.map(track => {
      const steps = generateMusicalPattern(track.id);
      const totalVariants = audioEngine.getVariantCount();
      const variantId = Math.floor(Math.random() * totalVariants);
      const params = { ...track.params };
      params.decay = Math.max(0.2, Math.min(1.0, params.decay + (Math.random() - 0.5) * 0.2));
      params.tone = Math.random() * 100;
      return { ...track, steps, variantId, params };
    });
    setState(prev => ({ ...prev, tracks: newTracks }));
  };

  const loadPreset = (genre: 'techno' | 'dnb' | 'house') => {
      ensureAudioInit();
      const preset = GENRE_PRESETS[genre];
      const newTracks = [...state.tracks];
      
      preset.tracks.forEach(p => {
          const tIdx = newTracks.findIndex(t => t.id === p.id);
          if (tIdx !== -1) {
              newTracks[tIdx] = { ...newTracks[tIdx], variantId: p.variantId!, steps: p.steps.map(s => s === 1) };
          }
      });
      setState(prev => ({ ...prev, tracks: newTracks, bpm: preset.bpm }));
  };

  const handleGenerate = async () => {
    if (!prompt.trim() || isGenerating) return;
    ensureAudioInit();
    
    setIsGenerating(true);
    setAiMessage(lang === 'en' ? "Consulting the maestro..." : "Consultando al maestro...");
    if (state.isPlaying) handleTogglePlay();

    const response = await generatePattern(prompt);

    if (response) {
      const newTracks = [...state.tracks];
      response.tracks.forEach(aiTrack => {
        const trackIdx = newTracks.findIndex(t => t.id === aiTrack.type);
        if (trackIdx !== -1) {
           newTracks[trackIdx] = {
               ...newTracks[trackIdx],
               steps: aiTrack.steps.map(s => s === 1),
               params: aiTrack.params,
               variantId: aiTrack.variantId ?? newTracks[trackIdx].variantId
           };
        }
      });
      setState(prev => ({ ...prev, bpm: response.bpm, tracks: newTracks }));
      setAiMessage(response.description);
    } else {
        setAiMessage(lang === 'en' ? "AI failed. Try again." : "IA falló. Intenta de nuevo.");
    }
    setIsGenerating(false);
  };

  // --- Snapshots ---
  const saveSnapshot = (slot: string) => {
      setSnapshots(prev => ({
          ...prev,
          [slot]: JSON.parse(JSON.stringify(state.tracks))
      }));
  };

  const loadSnapshot = (slot: string) => {
      if (snapshots[slot]) {
          setState(prev => ({ ...prev, tracks: JSON.parse(JSON.stringify(snapshots[slot])) }));
      }
  };

  // --- XY Pad Logic ---
  const handleXYMove = (e: React.MouseEvent | React.TouchEvent) => {
      if (!xyActive || !xyPadRef.current) return;
      const rect = xyPadRef.current.getBoundingClientRect();
      const clientX = 'touches' in e ? e.touches[0].clientX : (e as React.MouseEvent).clientX;
      const clientY = 'touches' in e ? e.touches[0].clientY : (e as React.MouseEvent).clientY;
      
      const x = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      const y = Math.max(0, Math.min(1, 1 - (clientY - rect.top) / rect.height)); // 1 at top
      
      // X = Filter (0-100), Y = Resonance (0-1)
      setState(prev => ({
          ...prev,
          masterFilter: x * 100,
          swing: y // Reused as Resonance
      }));
  };

  // --- Theme Panel Render ---
  const ThemePanel = () => (
    <div className={`fixed inset-y-0 right-0 w-80 bg-black/95 backdrop-blur-xl z-50 transform transition-transform duration-300 border-l border-white/10 p-6 ${isThemePanelOpen ? 'translate-x-0' : 'translate-x-full'} shadow-2xl overflow-y-auto`}>
       <div className="flex justify-between items-center mb-8">
         <h3 className="text-xl font-bold text-white tracking-widest uppercase">{t.studioStyle}</h3>
         <button onClick={() => setIsThemePanelOpen(false)} className="text-zinc-400 hover:text-white"><XMarkIcon className="w-6 h-6"/></button>
       </div>
       <div className="space-y-8">
         <div>
            <p className="text-xs text-zinc-500 uppercase tracking-widest font-bold mb-3">{t.colorScheme}</p>
            <div className="space-y-2">
                {Object.values(THEMES).map(theme => (
                <button 
                    key={theme.id}
                    onClick={() => setCurrentTheme(theme)}
                    className={`w-full flex items-center p-3 rounded-lg border transition-all duration-200 group ${currentTheme.id === theme.id ? 'border-white bg-white/10' : 'border-white/5 hover:border-white/20 hover:bg-white/5'}`}
                >
                    <div className={`w-8 h-8 rounded-full ${theme.colors.bgGradient} mr-4 border border-white/20 shadow-lg group-hover:scale-110 transition-transform`}></div>
                    <span className="text-sm font-medium text-zinc-300 group-hover:text-white">{theme.name}</span>
                </button>
                ))}
                 <div className="flex items-center p-3 rounded-lg border border-white/5 bg-white/5 hover:bg-white/10">
                     <div className="relative w-8 h-8 rounded-full overflow-hidden mr-4 border border-white/20 cursor-pointer">
                        <input type="color" value={customColor} onChange={handleCustomColorChange} className="absolute -top-2 -left-2 w-16 h-16 p-0 border-0 cursor-pointer" />
                     </div>
                     <span className="text-sm font-medium text-zinc-300">{t.customColor}</span>
                 </div>
            </div>
         </div>
         <div className="pt-4 border-t border-white/10">
            <p className="text-xs text-zinc-500 uppercase tracking-widest font-bold mb-3">{t.dynamicBg}</p>
            <div className="grid grid-cols-2 gap-2">
                {Object.keys(t.bgModes).map((mode) => (
                    <button 
                        key={mode}
                        onClick={() => setBgMode(mode as BackgroundMode)} 
                        className={`p-3 rounded-lg border flex flex-col items-center gap-2 transition-all ${bgMode === mode ? 'bg-white/20 border-white text-white' : 'bg-white/5 border-white/5 text-zinc-400 hover:bg-white/10'}`}
                    >
                         <span className="text-[9px] font-bold">{t.bgModes[mode as keyof typeof t.bgModes]}</span>
                    </button>
                ))}
            </div>
         </div>
       </div>
    </div>
  );

  return (
    <div className={`min-h-screen flex flex-col items-center p-4 md:p-8 font-sans transition-all duration-700 relative overflow-hidden selection:bg-white/30`} style={currentTheme.id === 'custom' ? {
        '--tw-gradient-stops': `${customColor}, #000`
    } as React.CSSProperties : {}}>
      
      <InteractiveBackground mode={bgMode} rgbColor={currentTheme.colors.vizRgb} />
      <div className={`absolute inset-0 bg-animate ${currentTheme.colors.bgGradient} transition-opacity duration-500 ease-out`} style={{ zIndex: -2, opacity: (bgMode === 'OFF' || bgMode === 'GLITCH' || bgMode === 'RETROWAVE' || bgMode === 'GAME') ? 1 : 0.3 }}></div>

      <ThemePanel />

      {/* Header */}
      <header className="w-full max-w-6xl flex flex-col md:flex-row justify-between items-center mb-10 relative z-10">
        <div className="flex items-center gap-4 mb-6 md:mb-0">
          <div className="bg-white/10 p-2 rounded-lg backdrop-blur-md border border-white/10 shadow-lg animate-float">
             <MusicalNoteIcon className={`w-8 h-8 ${currentTheme.colors.accentText}`} />
          </div>
          <div>
            <h1 className="text-4xl font-black italic tracking-tighter text-white drop-shadow-xl">soundspik</h1>
            <p className={`text-xs tracking-[0.3em] font-bold uppercase opacity-90 ${currentTheme.colors.accentText}`}>{t.subtitle}</p>
          </div>
        </div>
        
        <div className="flex items-center gap-6">
           {/* Presets Menu */}
           <div className="hidden md:flex gap-2">
               <button onClick={() => loadPreset('techno')} className="px-3 py-1 bg-white/5 hover:bg-white/10 rounded-full border border-white/5 text-[10px] font-bold text-zinc-400 hover:text-white transition-colors">TECHNO</button>
               <button onClick={() => loadPreset('dnb')} className="px-3 py-1 bg-white/5 hover:bg-white/10 rounded-full border border-white/5 text-[10px] font-bold text-zinc-400 hover:text-white transition-colors">DNB</button>
               <button onClick={() => loadPreset('house')} className="px-3 py-1 bg-white/5 hover:bg-white/10 rounded-full border border-white/5 text-[10px] font-bold text-zinc-400 hover:text-white transition-colors">HOUSE</button>
           </div>

           <button onClick={toggleLanguage} className="flex items-center gap-2 px-3 py-1.5 bg-black/20 hover:bg-white/10 rounded-full border border-white/5 transition-colors group">
              <GlobeAltIcon className="w-4 h-4 text-zinc-400 group-hover:text-white" />
              <span className="text-xs font-bold text-zinc-400 group-hover:text-white">{lang === 'en' ? 'EN' : 'ES'}</span>
           </button>
           <button onClick={() => setIsThemePanelOpen(true)} className={`p-3 rounded-full bg-black/20 hover:bg-white/10 border border-white/5 transition-all hover:scale-110 active:scale-95 group relative`}>
              <PaintBrushIcon className="w-5 h-5 text-zinc-400 group-hover:text-white" />
           </button>
           <div className={`w-64 h-16 rounded-xl overflow-hidden border ${currentTheme.colors.borderColor} ${currentTheme.colors.panelBg} shadow-2xl backdrop-blur-md hidden sm:block`}>
              <Visualizer rgbColor={currentTheme.colors.vizRgb} />
           </div>
        </div>
      </header>

      {/* Main Grid */}
      <div className="w-full max-w-6xl grid grid-cols-1 lg:grid-cols-12 gap-6 mb-6 relative z-10">
        
        {/* Playback & Mixer */}
        <div className={`lg:col-span-5 ${currentTheme.colors.panelBg} ${currentTheme.colors.borderColor} glass-panel border rounded-2xl p-6 flex flex-col justify-between shadow-xl transition-colors duration-500`}>
            <div className="flex items-center justify-between mb-4">
                <span className="text-zinc-400 font-mono text-xs uppercase tracking-widest font-bold">{t.masterControl}</span>
                <div className={`flex items-center gap-2 px-3 py-1 rounded-full text-[10px] font-bold border transition-colors ${state.isPlaying ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' : 'bg-black/20 text-zinc-500 border-white/5'}`}>
                    {state.isPlaying ? t.live : t.ready}
                </div>
            </div>
            
            <div className="flex items-center gap-4 mb-4">
                <button onClick={handleTogglePlay} className={`w-16 h-16 flex items-center justify-center rounded-2xl transition-all duration-300 shadow-xl ${state.isPlaying ? 'bg-black/40 text-red-400 scale-95' : `${currentTheme.colors.accentButton} text-white hover:scale-105`}`}>
                    {state.isPlaying ? <PauseIcon className="w-8 h-8" /> : <PlayIcon className="w-10 h-10 ml-1" />}
                </button>
                <div className="flex-1 space-y-2">
                    <div className="flex justify-between items-end">
                        <label className="text-[10px] font-bold text-zinc-500 tracking-wider">{t.tempo}</label>
                        <span className="text-2xl font-mono text-white tracking-tighter">{state.bpm}</span>
                    </div>
                    <input type="range" min="60" max="200" value={state.bpm} onChange={handleBpmChange} className={`w-full h-1 rounded-lg appearance-none cursor-pointer hover:opacity-100 opacity-80 ${currentTheme.colors.accentText}`} />
                </div>
            </div>
            
            {/* Mixer FX */}
            <div className="grid grid-cols-2 gap-4">
                <div className="bg-black/20 rounded-lg p-3">
                    <div className="flex justify-between mb-2"><span className="text-[9px] font-bold text-zinc-500">{t.resonance}</span><span className="text-[9px] text-white">{(state.swing * 100).toFixed(0)}%</span></div>
                    <input type="range" min="0" max="1" step="0.01" value={state.swing} onChange={(e) => setState(p => ({...p, swing: parseFloat(e.target.value)}))} className="w-full h-1 bg-white/10 rounded-lg appearance-none cursor-pointer text-yellow-400" />
                </div>
                <div className="bg-black/20 rounded-lg p-3">
                    <div className="flex justify-between mb-2"><span className="text-[9px] font-bold text-zinc-500">{t.filter}</span><span className="text-[9px] text-white">{state.masterFilter < 50 ? 'LPF' : state.masterFilter > 50 ? 'HPF' : 'OFF'}</span></div>
                    <input type="range" min="0" max="100" step="1" value={state.masterFilter} onChange={(e) => setState(p => ({...p, masterFilter: parseFloat(e.target.value)}))} className="w-full h-1 bg-white/10 rounded-lg appearance-none cursor-pointer text-cyan-400" />
                </div>
            </div>
        </div>

        {/* Recording */}
        <div className={`lg:col-span-2 ${currentTheme.colors.panelBg} ${currentTheme.colors.borderColor} glass-panel border rounded-2xl p-6 flex flex-col justify-between shadow-xl transition-colors duration-500`}>
            <div className="flex items-center justify-between mb-2">
                <span className="text-zinc-400 font-mono text-xs uppercase tracking-widest font-bold">{t.export}</span>
            </div>
            <div className="flex flex-col gap-3 justify-center items-center h-full">
                {!isRecording ? (
                     <div className="flex flex-col items-center gap-2">
                        <button onClick={startRecording} className="w-12 h-12 rounded-full border-2 border-red-500/30 flex items-center justify-center hover:bg-red-500/10 hover:border-red-500/80 active:scale-95 transition-all shadow-[0_0_20px_rgba(239,68,68,0.1)] group">
                             <div className="w-4 h-4 rounded-full bg-red-500 shadow-[0_0_15px_red] group-hover:scale-110 transition-transform"></div>
                        </button>
                        <select value={exportFormat} onChange={(e) => setExportFormat(e.target.value)} className="bg-black/20 text-[9px] text-zinc-400 border border-white/5 rounded px-1 py-1 w-full text-center focus:outline-none">
                            {supportedFormats.map(fmt => <option key={fmt} value={fmt}>{fmt.split(';')[0].replace('audio/', '').toUpperCase()}</option>)}
                        </select>
                     </div>
                ) : (
                    <button onClick={stopRecording} className="flex flex-col items-center justify-center gap-2 group">
                        <div className="w-14 h-14 rounded-full bg-red-500/20 border-2 border-red-500 flex items-center justify-center animate-pulse">
                             <div className="w-5 h-5 rounded-sm bg-red-500 shadow-[0_0_10px_white]"></div>
                        </div>
                        <span className="text-[10px] text-red-400 font-bold animate-pulse">{t.rec}</span>
                     </button>
                )}
                {recordedUrl && !isRecording && (
                    <a href={recordedUrl} download={`soundspik.${exportFormat.includes('mp4')?'mp4':'webm'}`} className="flex items-center gap-1 px-3 py-1 bg-white text-black text-[10px] font-bold rounded-full hover:scale-105 active:scale-95 transition-transform"><ArrowDownTrayIcon className="w-3 h-3" /> {t.save}</a>
                )}
            </div>
        </div>

        {/* AI Panel */}
        <div className={`lg:col-span-5 relative overflow-hidden ${currentTheme.colors.panelBg} ${currentTheme.colors.borderColor} glass-panel border rounded-2xl p-6 shadow-2xl transition-colors duration-500`}>
            <div className={`absolute -top-20 -right-20 w-60 h-60 ${currentTheme.colors.accentButton} opacity-20 rounded-full blur-[80px] pointer-events-none animate-pulse`}></div>
            <div className="relative z-10 flex flex-col h-full justify-between">
                <div className="flex justify-between items-center mb-4">
                     <label className={`font-bold text-sm flex items-center gap-2 tracking-wider ${currentTheme.colors.accentText}`}>
                        <SparklesIcon className="w-4 h-4" /> {t.aiComposer}
                     </label>
                     {aiMessage && <span className="text-[10px] text-white/70 italic animate-pulse truncate max-w-[200px] bg-black/20 px-2 py-1 rounded-full">{aiMessage}</span>}
                </div>
                <div className="flex gap-2 mb-4">
                    <input type="text" value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder={t.placeholder} className="flex-1 bg-black/30 border border-white/10 rounded-xl px-4 py-3 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-white/30 focus:bg-black/50 transition-all shadow-inner" onKeyDown={(e) => e.key === 'Enter' && handleGenerate()} />
                    <button onClick={handleGenerate} disabled={isGenerating} className={`${currentTheme.colors.accentButton} text-white px-5 rounded-xl font-bold disabled:opacity-50 disabled:grayscale transition-all active:scale-95 shadow-lg flex items-center justify-center`}>
                        {isGenerating ? <ArrowPathIcon className="w-5 h-5 animate-spin" /> : t.gen}
                    </button>
                </div>
                <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide mask-fade">
                    {t.aiPrompts.map((p, i) => (
                        <button key={i} onClick={() => setPrompt(p)} className="whitespace-nowrap px-3 py-1.5 bg-white/5 hover:bg-white/10 rounded-lg text-[10px] font-medium text-zinc-400 hover:text-white transition-colors border border-white/5 hover:border-white/20">{p}</button>
                    ))}
                </div>
            </div>
        </div>
      </div>

      {/* Sequencer Matrix */}
      <div className={`w-full max-w-6xl backdrop-blur-xl border ${currentTheme.colors.borderColor} rounded-3xl p-4 md:p-8 shadow-2xl relative z-10 transition-colors duration-500 bg-black/40`}>
         <div className="flex justify-between items-center mb-8 px-2">
            <h2 className="text-zinc-400 font-bold tracking-[0.2em] text-xs uppercase flex items-center gap-3">
                <span className={`w-2 h-2 rounded-full animate-pulse ${state.isPlaying ? 'bg-emerald-500 shadow-[0_0_10px_#10b981]' : 'bg-zinc-600'}`}></span>
                {t.sequencer}
            </h2>

            <div className="flex items-center gap-4">
              <button onClick={handleClearAll} className="flex items-center gap-2 px-3 py-1.5 bg-red-500/10 hover:bg-red-500/20 rounded-lg text-[10px] text-red-300 hover:text-red-200 transition-all border border-red-500/20 hover:border-red-500/40" title={t.clearAll}>
                  <TrashIcon className="w-4 h-4" /> <span className="font-bold tracking-wider hidden sm:inline">{t.clearAll}</span>
              </button>
              <button onClick={handleRandomizeAll} className="flex items-center gap-2 px-3 py-1.5 bg-white/5 hover:bg-white/10 rounded-lg text-[10px] text-zinc-300 hover:text-white transition-all border border-white/5 hover:border-white/20" title="Randomize Patterns">
                  <PuzzlePieceIcon className="w-4 h-4" /> <span className="font-bold tracking-wider hidden sm:inline">{t.randomize}</span>
              </button>
              <div className="hidden md:flex gap-1">
                  {[...Array(4)].map((_, i) => (
                    <div key={i} className={`w-16 h-1 rounded-full ${i === Math.floor(state.currentStep / 4) ? 'bg-white' : 'bg-white/10'}`}></div>
                  ))}
              </div>
            </div>
         </div>
         
         <div className="space-y-2">
            {state.tracks.map((track, idx) => (
                <TrackRow 
                    key={track.id}
                    track={track}
                    trackIndex={idx}
                    currentStep={state.currentStep}
                    onToggleStep={handleStepToggle}
                    onParamChange={handleParamChange}
                    onVariantChange={handleVariantChange}
                    onColorChange={handleColorChange}
                    onClearTrack={handleClearTrack}
                    onRandomizeTrack={handleRandomizeTrack}
                    onEuclideanTrack={handleEuclideanTrack}
                    onToggleMute={handleToggleMute}
                    onToggleSolo={handleToggleSolo}
                    lang={lang}
                />
            ))}
         </div>
      </div>

      {/* --- NEW PERFORMANCE DECK --- */}
      <div className={`w-full max-w-6xl mt-6 grid grid-cols-1 md:grid-cols-3 gap-6 relative z-10`}>
         
         {/* Snapshots */}
         <div className={`${currentTheme.colors.panelBg} ${currentTheme.colors.borderColor} glass-panel border rounded-2xl p-6 shadow-xl`}>
             <h3 className="text-zinc-400 font-bold tracking-[0.2em] text-xs uppercase mb-4 flex items-center gap-2"><Square2StackIcon className="w-4 h-4"/> {t.snapshots}</h3>
             <div className="grid grid-cols-2 gap-3">
                 {['A', 'B', 'C', 'D'].map(slot => (
                     <div key={slot} className="flex gap-1">
                        <button 
                            onClick={() => loadSnapshot(slot)}
                            className={`flex-1 py-4 rounded-xl font-bold text-xl border transition-all active:scale-95 ${snapshots[slot] ? 'bg-white/10 hover:bg-white/20 border-white/20 text-white' : 'bg-black/20 border-white/5 text-zinc-600'}`}
                        >
                            {slot}
                        </button>
                        <button 
                            onClick={() => saveSnapshot(slot)}
                            className="w-8 flex items-center justify-center bg-black/20 hover:bg-white/10 rounded-xl border border-white/5 text-[10px] text-zinc-500 hover:text-white"
                            title="Save Snapshot"
                        >
                            ●
                        </button>
                     </div>
                 ))}
             </div>
         </div>

         {/* XY Pad */}
         <div className={`${currentTheme.colors.panelBg} ${currentTheme.colors.borderColor} glass-panel border rounded-2xl p-6 shadow-xl flex flex-col`}>
             <h3 className="text-zinc-400 font-bold tracking-[0.2em] text-xs uppercase mb-4 flex items-center gap-2"><BoltIcon className="w-4 h-4"/> {t.xyPad}</h3>
             <div 
                ref={xyPadRef}
                onMouseDown={() => setXyActive(true)}
                onMouseUp={() => setXyActive(false)}
                onMouseLeave={() => setXyActive(false)}
                onMouseMove={handleXYMove}
                onTouchStart={() => setXyActive(true)}
                onTouchEnd={() => setXyActive(false)}
                onTouchMove={handleXYMove}
                className="flex-1 bg-black/40 rounded-xl border border-white/10 relative cursor-crosshair overflow-hidden group touch-none h-40"
             >
                 {/* Grid Lines */}
                 <div className="absolute inset-0 grid grid-cols-4 grid-rows-4 pointer-events-none opacity-20">
                     {[...Array(16)].map((_, i) => <div key={i} className="border border-white/20"></div>)}
                 </div>
                 
                 {/* Cursor */}
                 <div 
                    className="absolute w-6 h-6 rounded-full border-2 border-white shadow-[0_0_15px_white] transform -translate-x-1/2 -translate-y-1/2 pointer-events-none transition-transform duration-75"
                    style={{ 
                        left: `${state.masterFilter}%`, 
                        top: `${(1 - state.swing) * 100}%`,
                        backgroundColor: `rgb(${currentTheme.colors.vizRgb})`
                    }}
                 ></div>
                 <div className="absolute bottom-2 left-2 text-[8px] font-mono text-zinc-500">FREQ</div>
                 <div className="absolute top-2 right-2 text-[8px] font-mono text-zinc-500">RES</div>
             </div>
         </div>

         {/* Manual Triggers */}
         <div className={`${currentTheme.colors.panelBg} ${currentTheme.colors.borderColor} glass-panel border rounded-2xl p-6 shadow-xl`}>
             <h3 className="text-zinc-400 font-bold tracking-[0.2em] text-xs uppercase mb-4 flex items-center gap-2"><HandRaisedIcon className="w-4 h-4"/> {t.triggers}</h3>
             <div className="grid grid-cols-3 gap-2 h-full">
                 {state.tracks.slice(0, 5).map(track => (
                     <button
                        key={track.id}
                        onMouseDown={() => audioEngine.triggerTrack(track)}
                        onTouchStart={() => audioEngine.triggerTrack(track)}
                        className={`rounded-xl border border-white/10 flex items-center justify-center transition-all active:scale-95 active:bg-white active:text-black hover:bg-white/5 ${track.color.replace('bg-', 'text-')}`}
                     >
                         <span className="font-bold text-xs">{track.name.substring(0,3).toUpperCase()}</span>
                     </button>
                 ))}
                 <button className="rounded-xl border border-white/5 bg-black/20 text-zinc-700 font-bold text-xs cursor-default">
                     ...
                 </button>
             </div>
         </div>

      </div>

      <footer className="mt-16 mb-8 text-zinc-600 text-[10px] text-center uppercase tracking-widest relative z-10">
        <p className="hover:text-zinc-400 transition-colors cursor-default">Soundspik Audio Engine v3.1 // Powered by Gemini</p>
      </footer>
    </div>
  );
};

export default App;
