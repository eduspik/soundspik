
import React, { useState, useRef, useEffect, memo } from 'react';
import { TrackData, Language, TrackType } from '../types';
import { ChevronLeftIcon, ChevronRightIcon, TrashIcon, CubeIcon, SpeakerXMarkIcon, SpeakerWaveIcon, SparklesIcon, MicrophoneIcon, StopIcon } from '@heroicons/react/24/solid';
import { audioEngine } from '../services/audioEngine';

interface TrackRowProps {
  track: TrackData;
  currentStep: number;
  onToggleStep: (trackIndex: number, stepIndex: number) => void;
  onParamChange: (trackIndex: number, param: 'volume' | 'decay' | 'tone' | 'pitch' | 'reverb' | 'pan' | 'delay', value: number) => void;
  onColorChange: (trackIndex: number, color: string) => void;
  onVariantChange: (trackIndex: number, direction: 'next' | 'prev') => void;
  onClearTrack: (trackIndex: number) => void;
  onRandomizeTrack: (trackIndex: number) => void;
  onEuclideanTrack: (trackIndex: number) => void;
  onToggleMute: (trackIndex: number) => void;
  onToggleSolo: (trackIndex: number) => void;
  trackIndex: number;
  lang: Language;
}

const AVAILABLE_COLORS = [
  'bg-rose-500', 'bg-orange-500', 'bg-amber-500', 'bg-yellow-500', 
  'bg-lime-500', 'bg-emerald-500', 'bg-teal-500', 'bg-cyan-500', 
  'bg-sky-500', 'bg-blue-500', 'bg-indigo-500', 'bg-violet-500', 
  'bg-purple-600', 'bg-fuchsia-500', 'bg-pink-500'
];

const LABELS = {
    en: { vol: 'Vol', decay: 'Dec', tone: 'Tone', pitch: 'Ptch', verb: 'Verb', pan: 'Pan', delay: 'Dly', clear: 'Clear', rand: 'Rand', euc: 'Magic' },
    es: { vol: 'Vol', decay: 'Dec', tone: 'Tono', pitch: 'Ptch', verb: 'Rev', pan: 'Pan', delay: 'Eco', clear: 'Borrar', rand: 'Aleat', euc: 'Magia' }
};

// --- Sub-components ---

const ParamSlider = ({ label, param, min, max, step, color, value, onChange }: any) => (
    <div className="flex flex-col items-center flex-1 min-w-[30px]">
        <input 
            type="range" 
            min={min} max={max} step={step} 
            value={value} 
            onChange={(e) => onChange(param, parseFloat(e.target.value))}
            className={`w-full h-1 bg-white/10 rounded-lg appearance-none cursor-pointer ${color}`}
            title={label}
        />
        <span className="text-[7px] text-zinc-500 font-mono mt-0.5">{label}</span>
    </div>
);

const TrackControls = memo(({ 
    track, trackIndex, lang, onParamChange, onColorChange, onVariantChange, 
    onClearTrack, onRandomizeTrack, onEuclideanTrack, onToggleMute, onToggleSolo 
}: Omit<TrackRowProps, 'currentStep' | 'onToggleStep'>) => {
    
    const [showColorPicker, setShowColorPicker] = useState(false);
    const [isRecordingMic, setIsRecordingMic] = useState(false);
    const pickerRef = useRef<HTMLDivElement>(null);
    const t = LABELS[lang];

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
        if (pickerRef.current && !pickerRef.current.contains(event.target as Node)) {
            setShowColorPicker(false);
        }
        };
        if (showColorPicker) {
        document.addEventListener('mousedown', handleClickOutside);
        }
        return () => {
        document.removeEventListener('mousedown', handleClickOutside);
        };
    }, [showColorPicker]);

    const toggleMicRecording = async () => {
        if (isRecordingMic) {
            await audioEngine.stopMicRecording(trackIndex);
            setIsRecordingMic(false);
        } else {
            const started = await audioEngine.startMicRecording(trackIndex);
            if (started) setIsRecordingMic(true);
        }
    };

    const handleParamChange = (param: any, value: number) => {
        onParamChange(trackIndex, param, value);
    };

    return (
      <div className="w-full md:w-[450px] flex flex-row md:flex-col justify-between md:justify-center items-center md:items-start mb-3 md:mb-0 md:mr-4 border-b md:border-b-0 md:border-r border-white/5 pb-2 md:pb-0 md:pr-4">
        {/* Name Color and Variant Selector */}
        <div className="flex justify-between items-center w-full mb-2">
            <div className="flex items-center gap-3 relative" ref={pickerRef}>
                <div 
                    onClick={() => setShowColorPicker(!showColorPicker)}
                    className={`w-3 h-8 rounded-full ${track.color} shadow-[0_0_12px_currentColor] cursor-pointer hover:scale-110 transition-all hover:brightness-125 border border-white/20`}
                ></div>
                
                {showColorPicker && (
                    <div className="absolute top-0 left-6 z-50 bg-zinc-900/95 backdrop-blur-xl border border-white/20 p-3 rounded-xl shadow-2xl grid grid-cols-5 gap-2 w-48 animate-in fade-in zoom-in duration-200">
                    {AVAILABLE_COLORS.map((c) => (
                        <button
                        key={c}
                        className={`w-6 h-6 rounded-full ${c} hover:scale-125 transition-transform border border-transparent hover:border-white shadow-sm`}
                        onClick={(e) => {
                            e.stopPropagation();
                            onColorChange(trackIndex, c);
                            setShowColorPicker(false);
                        }}
                        />
                    ))}
                    </div>
                )}

                <span className="font-bold text-sm tracking-widest text-zinc-300 uppercase group-hover:text-white transition-colors select-none w-14 truncate">{track.name}</span>
            </div>
            
            {/* Variant Selector & Actions */}
            <div className="flex items-center gap-2">
                 {/* Mute / Solo */}
                <div className="flex gap-1 mr-2">
                    <button onClick={() => onToggleMute(trackIndex)} className={`w-5 h-5 flex items-center justify-center rounded text-[8px] font-bold transition-all ${track.muted ? 'bg-red-500 text-white' : 'bg-white/5 text-zinc-500 hover:text-white'}`}>M</button>
                    <button onClick={() => onToggleSolo(trackIndex)} className={`w-5 h-5 flex items-center justify-center rounded text-[8px] font-bold transition-all ${track.solo ? 'bg-yellow-400 text-black' : 'bg-white/5 text-zinc-500 hover:text-white'}`}>S</button>
                </div>

                {track.id === TrackType.VOICE ? (
                    <button 
                        onClick={toggleMicRecording} 
                        className={`flex items-center gap-1 px-2 py-0.5 rounded-full border transition-all ${isRecordingMic ? 'bg-red-500 text-white border-red-400 animate-pulse' : 'bg-white/5 text-zinc-400 border-white/10 hover:bg-white/10'}`}
                        title="Record Microphone"
                    >
                         {isRecordingMic ? <StopIcon className="w-3 h-3" /> : <MicrophoneIcon className="w-3 h-3" />}
                         <span className="text-[8px] font-bold uppercase">{isRecordingMic ? 'REC' : 'MIC'}</span>
                    </button>
                ) : (
                    <div className="flex items-center bg-white/5 rounded-full px-1 border border-white/5">
                        <button onClick={() => onVariantChange(trackIndex, 'prev')} className="p-1 hover:text-white text-zinc-500 transition-colors"><ChevronLeftIcon className="w-3 h-3" /></button>
                        <span className="text-[8px] font-mono font-bold text-zinc-300 w-8 text-center">{track.variantId + 1}</span>
                        <button onClick={() => onVariantChange(trackIndex, 'next')} className="p-1 hover:text-white text-zinc-500 transition-colors"><ChevronRightIcon className="w-3 h-3" /></button>
                    </div>
                )}
                
                <button onClick={() => onEuclideanTrack(trackIndex)} className="p-1.5 rounded-full bg-white/5 hover:bg-purple-500/20 text-zinc-600 hover:text-purple-400 transition-colors" title={t.euc}>
                    <SparklesIcon className="w-3 h-3" />
                </button>

                <button onClick={() => onRandomizeTrack(trackIndex)} className="p-1.5 rounded-full bg-white/5 hover:bg-emerald-500/20 text-zinc-600 hover:text-emerald-400 transition-colors" title={t.rand}>
                    <CubeIcon className="w-3 h-3" />
                </button>

                <button onClick={() => onClearTrack(trackIndex)} className="p-1.5 rounded-full bg-white/5 hover:bg-red-500/20 text-zinc-600 hover:text-red-400 transition-colors" title={t.clear}>
                    <TrashIcon className="w-3 h-3" />
                </button>
            </div>
        </div>
        
        {/* Compact Params */}
        <div className="flex gap-2 w-full justify-between px-1">
            <ParamSlider label={t.vol} param="volume" min={0} max={1} step={0.01} color="text-emerald-400" value={track.params.volume} onChange={handleParamChange} />
            <ParamSlider label={t.decay} param="decay" min={0.1} max={1} step={0.01} color="text-blue-400" value={track.params.decay} onChange={handleParamChange} />
            {track.id !== TrackType.VOICE && <ParamSlider label={t.tone} param="tone" min={0} max={100} step={1} color="text-purple-400" value={track.params.tone} onChange={handleParamChange} />}
            <ParamSlider label={t.pitch} param="pitch" min={0} max={100} step={1} color="text-pink-400" value={track.params.pitch} onChange={handleParamChange} />
            <ParamSlider label={t.verb} param="reverb" min={0} max={1} step={0.01} color="text-orange-400" value={track.params.reverb} onChange={handleParamChange} />
            <ParamSlider label={t.delay} param="delay" min={0} max={1} step={0.01} color="text-indigo-400" value={track.params.delay} onChange={handleParamChange} />
            <ParamSlider label={t.pan} param="pan" min={-1} max={1} step={0.1} color="text-yellow-400" value={track.params.pan} onChange={handleParamChange} />
        </div>
      </div>
    );
}, (prev, next) => {
    return prev.track === next.track && prev.lang === next.lang;
});

const TrackSteps = memo(({ track, trackIndex, currentStep, onToggleStep }: { track: TrackData, trackIndex: number, currentStep: number, onToggleStep: any }) => {
    const isMuted = track.muted;
    return (
      <div className={`flex-1 w-full grid grid-cols-8 md:grid-cols-16 gap-1 md:gap-1 p-1 bg-black/20 rounded-lg transition-opacity duration-300 ${isMuted ? 'opacity-50 pointer-events-none' : ''}`}>
        {track.steps.map((isActive, stepIdx) => {
          const isCurrent = currentStep === stepIdx;
          const isBeat = stepIdx % 4 === 0;
          
          let bgClass = "bg-white/5 border border-white/5";
          
          if (isActive) {
             bgClass = `${track.color} border-white/20 shadow-[0_0_10px_currentColor]`;
          } else if (isBeat) {
             bgClass = "bg-white/10 border-white/10";
          }
          
          if (isCurrent) {
             if (isActive) {
                bgClass += " brightness-150 scale-110 z-10 ring-1 ring-white";
             } else {
                bgClass += " bg-white/20 scale-105 z-10";
             }
          }

          return (
            <button
              key={stepIdx}
              onMouseDown={() => onToggleStep(trackIndex, stepIdx)}
              className={`
                h-10 md:h-14 w-full rounded-[2px] transition-all duration-75 relative
                ${bgClass}
                hover:opacity-100 hover:scale-[1.05] active:scale-95
              `}
            >
                {!isActive && isBeat && <div className="absolute inset-0 m-auto w-0.5 h-0.5 bg-white/20 rounded-full"></div>}
            </button>
          );
        })}
      </div>
    );
});

// --- Main Component ---

const TrackRow: React.FC<TrackRowProps> = (props) => {
  const isMuted = props.track.muted;
  
  return (
    <div className={`flex flex-col md:flex-row items-start md:items-center bg-black/40 hover:bg-white/5 border ${props.track.solo ? 'border-yellow-400' : 'border-white/5'} rounded-xl p-2 mb-2 transition-all duration-300 group glass-panel hover:shadow-lg backdrop-blur-sm ${isMuted ? 'opacity-60' : 'opacity-100'}`}>
        <TrackControls 
            track={props.track}
            trackIndex={props.trackIndex}
            lang={props.lang}
            onParamChange={props.onParamChange}
            onColorChange={props.onColorChange}
            onVariantChange={props.onVariantChange}
            onClearTrack={props.onClearTrack}
            onRandomizeTrack={props.onRandomizeTrack}
            onEuclideanTrack={props.onEuclideanTrack}
            onToggleMute={props.onToggleMute}
            onToggleSolo={props.onToggleSolo}
        />
        <TrackSteps 
            track={props.track}
            trackIndex={props.trackIndex}
            currentStep={props.currentStep}
            onToggleStep={props.onToggleStep}
        />
    </div>
  );
};

export default TrackRow;
