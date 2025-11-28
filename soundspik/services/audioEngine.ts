
import { TrackType, TrackData } from '../types';

class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private masterCompressor: DynamicsCompressorNode | null = null;
  private masterFilterNode: BiquadFilterNode | null = null;
  private analyser: AnalyserNode | null = null;
  
  // Effects
  private reverbNode: ConvolverNode | null = null;
  private reverbGain: GainNode | null = null;
  
  private delayNode: DelayNode | null = null;
  private delayFeedback: GainNode | null = null;
  private delayOutput: GainNode | null = null;
  
  // Recording (Master Output)
  private dest: MediaStreamAudioDestinationNode | null = null;
  private mediaRecorder: MediaRecorder | null = null;
  private recordedChunks: Blob[] = [];

  // Microphone / Voice Sampling
  private voiceBuffers: Map<number, AudioBuffer> = new Map(); // TrackIndex -> Buffer
  private micStream: MediaStream | null = null;
  private micRecorder: MediaRecorder | null = null;
  private micChunks: Blob[] = [];

  private lookahead = 25.0; // ms
  private scheduleAheadTime = 0.1; // s
  private nextNoteTime = 0.0;
  private currentStep = 0;
  private isPlaying = false;
  private timerID: number | undefined;
  
  // State getters
  private onStepChange: ((step: number) => void) | null = null;
  private getTracks: (() => TrackData[]) | null = null;
  private getBpm: (() => number) | null = null;
  private getResonance: (() => number) | null = null;
  private getMasterFilter: (() => number) | null = null;

  // Constants
  public readonly VARIANTS_PER_TRACK = 12;

  constructor() {
    // Context is initialized on user interaction
  }

  public init() {
    if (!this.ctx) {
      this.ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      
      // Master Chain: Tracks -> [Bus] -> Compressor -> MasterGain -> MasterFilter -> Analyser -> Destination
      
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.8;

      // Master Compressor (The "Glue" for professional sound)
      this.masterCompressor = this.ctx.createDynamicsCompressor();
      this.masterCompressor.threshold.value = -12;
      this.masterCompressor.knee.value = 30;
      this.masterCompressor.ratio.value = 12;
      this.masterCompressor.attack.value = 0.003;
      this.masterCompressor.release.value = 0.25;

      this.masterFilterNode = this.ctx.createBiquadFilter();
      this.masterFilterNode.type = 'lowpass';
      this.masterFilterNode.frequency.value = 22000; // Open
      this.masterFilterNode.Q.value = 1;

      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 2048; 
      
      // --- FX SENDS ---

      // Reverb
      this.reverbNode = this.ctx.createConvolver();
      this.reverbNode.buffer = this.createImpulseResponse(2.0, 2.0); 
      this.reverbGain = this.ctx.createGain();
      this.reverbGain.gain.value = 1.0; 
      this.reverbNode.connect(this.reverbGain);
      this.reverbGain.connect(this.masterCompressor);

      // Delay (Echo)
      this.delayNode = this.ctx.createDelay(2.0);
      this.delayNode.delayTime.value = 0.375; // Dotted 8th approx default
      this.delayFeedback = this.ctx.createGain();
      this.delayFeedback.gain.value = 0.4;
      this.delayOutput = this.ctx.createGain();
      this.delayOutput.gain.value = 0.8;
      
      // Delay Loop
      this.delayNode.connect(this.delayFeedback);
      this.delayFeedback.connect(this.delayNode);
      this.delayNode.connect(this.delayOutput);
      this.delayOutput.connect(this.masterCompressor);

      // Final Connections
      this.masterCompressor.connect(this.masterGain);
      this.masterGain.connect(this.masterFilterNode);
      this.masterFilterNode.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);

      // Recording Output (Record after filter)
      this.dest = this.ctx.createMediaStreamDestination();
      this.masterFilterNode.connect(this.dest);
    }
    
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  public getVariantCount(): number {
      return this.VARIANTS_PER_TRACK;
  }

  public getAverageEnergy(): number {
    if (!this.analyser) return 0;
    const bufferLength = this.analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);
    this.analyser.getByteFrequencyData(dataArray);
    
    let sum = 0;
    const range = Math.floor(bufferLength * 0.1); 
    for(let i = 0; i < range; i++) {
        sum += dataArray[i];
    }
    return (sum / range) / 255;
  }

  public getFrequencyData(): Uint8Array | null {
      if (!this.analyser) return null;
      const bufferLength = this.analyser.frequencyBinCount;
      const dataArray = new Uint8Array(bufferLength);
      this.analyser.getByteFrequencyData(dataArray);
      return dataArray;
  }

  public getSupportedMimeTypes(): string[] {
    const types = [
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/mp4',
        'audio/ogg',
    ];
    return types.filter(t => MediaRecorder.isTypeSupported(t));
  }

  // Allow manual triggering of sounds (Finger Drumming)
  public triggerTrack(track: TrackData) {
      if (!this.ctx) this.init();
      if (!this.ctx) return;
      // We need index for voice tracks, finding it from getTracks or passing it would be ideal
      // For now, if it's voice, we might miss the buffer if we don't know the index.
      // This is a limitation of the current quick implementation.
      // We will fallback to searching the tracks array.
      const tracks = this.getTracks ? this.getTracks() : [];
      const index = tracks.findIndex(t => t.id === track.id && t.name === track.name);
      
      this.playTrackSound(track, this.ctx.currentTime, index);
  }

  private createImpulseResponse(duration: number, decay: number): AudioBuffer {
    const rate = this.ctx!.sampleRate;
    const length = rate * duration;
    const impulse = this.ctx!.createBuffer(2, length, rate);
    const left = impulse.getChannelData(0);
    const right = impulse.getChannelData(1);

    for (let i = 0; i < length; i++) {
        const n = i / length;
        const vol = Math.pow(1 - n, decay);
        left[i] = (Math.random() * 2 - 1) * vol;
        right[i] = (Math.random() * 2 - 1) * vol;
    }
    return impulse;
  }

  public setCallbacks(
    onStepChange: (step: number) => void,
    getTracks: () => TrackData[],
    getBpm: () => number,
    getResonance: () => number,
    getMasterFilter: () => number
  ) {
    this.onStepChange = onStepChange;
    this.getTracks = getTracks;
    this.getBpm = getBpm;
    this.getResonance = getResonance;
    this.getMasterFilter = getMasterFilter;
  }

  public getAnalyser(): AnalyserNode | null {
    return this.analyser;
  }

  public togglePlay() {
    if (this.isPlaying) {
      this.stop();
    } else {
      this.start();
    }
    return this.isPlaying;
  }

  public start() {
    this.init();
    this.isPlaying = true;
    this.currentStep = 0;
    this.nextNoteTime = this.ctx!.currentTime;
    this.scheduler();
  }

  public stop() {
    this.isPlaying = false;
    window.clearTimeout(this.timerID);
  }

  // --- Mic Recording Methods ---

  public async startMicRecording(trackIndex: number): Promise<boolean> {
      this.init();
      try {
          this.micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
          this.micRecorder = new MediaRecorder(this.micStream);
          this.micChunks = [];

          this.micRecorder.ondataavailable = (e) => {
              if (e.data.size > 0) this.micChunks.push(e.data);
          };

          this.micRecorder.start();
          return true;
      } catch (err) {
          console.error("Microphone access denied or error:", err);
          return false;
      }
  }

  public async stopMicRecording(trackIndex: number): Promise<void> {
      return new Promise((resolve) => {
          if (!this.micRecorder) { resolve(); return; }

          this.micRecorder.onstop = async () => {
              const blob = new Blob(this.micChunks, { type: 'audio/webm' }); // or ogg
              const arrayBuffer = await blob.arrayBuffer();
              try {
                  const audioBuffer = await this.ctx!.decodeAudioData(arrayBuffer);
                  this.voiceBuffers.set(trackIndex, audioBuffer);
                  console.log(`Voice Sample Recorded for Track ${trackIndex}: ${audioBuffer.duration}s`);
              } catch (e) {
                  console.error("Error decoding mic audio", e);
              }
              
              // Cleanup
              if (this.micStream) {
                  this.micStream.getTracks().forEach(track => track.stop());
              }
              resolve();
          };

          this.micRecorder.stop();
      });
  }

  // --- Recording Methods (Master) ---

  public startRecording(mimeType: string = 'audio/webm'): boolean {
      this.init();
      if (!this.dest) return false;
      try {
        this.mediaRecorder = new MediaRecorder(this.dest.stream, { mimeType });
        this.mediaRecorder.ondataavailable = (evt) => {
          if (evt.data.size > 0) this.recordedChunks.push(evt.data);
        };
        this.recordedChunks = [];
        this.mediaRecorder.start();
        return true;
      } catch (e) {
        console.error("Recording failed", e);
        return false;
      }
  }

  public async stopRecording(): Promise<{ blob: Blob, mimeType: string } | null> {
      return new Promise((resolve) => {
          if (!this.mediaRecorder || this.mediaRecorder.state === 'inactive') {
              resolve(null);
              return;
          }
          this.mediaRecorder.onstop = () => {
              const type = this.mediaRecorder?.mimeType || 'audio/webm';
              const blob = new Blob(this.recordedChunks, { type });
              this.recordedChunks = [];
              resolve({ blob, mimeType: type });
          };
          this.mediaRecorder.stop();
      });
  }

  // --- Scheduler ---

  private scheduler() {
    if (!this.ctx || !this.getBpm || !this.getResonance) return;

    // Update Master Filter Logic
    if (this.masterFilterNode && this.getMasterFilter) {
        const val = this.getMasterFilter(); // 0 - 100
        const resonance = this.getResonance(); // 0 - 1
        const now = this.ctx.currentTime;
        
        // Dynamic Resonance (Q) based on slider
        const targetQ = 1 + (resonance * 19);
        this.masterFilterNode.Q.setTargetAtTime(targetQ, now, 0.1);

        if (val < 48) {
             this.masterFilterNode.type = 'lowpass';
             const freq = Math.max(20, 20000 * Math.pow(val / 48, 2));
             this.masterFilterNode.frequency.setTargetAtTime(freq, now, 0.1);
        } else if (val > 52) {
             this.masterFilterNode.type = 'highpass';
             const freq = 20 + 15000 * Math.pow((val - 52) / 48, 2);
             this.masterFilterNode.frequency.setTargetAtTime(freq, now, 0.1);
        } else {
             this.masterFilterNode.type = 'lowpass';
             this.masterFilterNode.frequency.setTargetAtTime(22000, now, 0.1);
        }
    }

    // Sync Delay Time to BPM (3/16 note = Dotted 8th feel)
    if (this.delayNode && this.getBpm) {
        const bpm = this.getBpm();
        const beatTime = 60 / bpm;
        const delayTime = beatTime * 0.75; // Dotted 8th
        this.delayNode.delayTime.setTargetAtTime(delayTime, this.ctx.currentTime, 0.1);
    }

    while (this.nextNoteTime < this.ctx.currentTime + this.scheduleAheadTime) {
      this.scheduleNote(this.currentStep, this.nextNoteTime);
      this.nextNote();
    }
    this.timerID = window.setTimeout(() => this.scheduler(), this.lookahead);
  }

  private nextNote() {
    if (!this.getBpm) return;
    const bpm = this.getBpm();
    const secondsPerBeat = 60.0 / bpm;
    
    // Straight timing (swing removed)
    this.nextNoteTime += 0.25 * secondsPerBeat;

    this.currentStep = (this.currentStep + 1) % 16;
  }

  private scheduleNote(stepNumber: number, time: number) {
    if (!this.onStepChange || !this.getTracks) return;

    requestAnimationFrame(() => {
        this.onStepChange!(stepNumber);
    });

    const tracks = this.getTracks();
    const hasSolo = tracks.some(t => t.solo);

    tracks.forEach((track, index) => {
      const shouldPlay = hasSolo ? track.solo : !track.muted;
      if (shouldPlay && track.steps[stepNumber]) {
        this.playTrackSound(track, time, index);
      }
    });
  }

  private playTrackSound(track: TrackData, time: number, trackIndex: number) {
    if (!this.ctx || !this.masterGain) return;

    switch (track.id) {
      case TrackType.KICK:
        this.playKick(time, track.params, track.variantId);
        break;
      case TrackType.SNARE:
        this.playSnare(time, track.params, track.variantId);
        break;
      case TrackType.HIHAT:
        this.playHiHat(time, track.params, track.variantId);
        break;
      case TrackType.BASS:
        this.playBass(time, track.params, track.variantId);
        break;
      case TrackType.LEAD:
        this.playLead(time, track.params, track.variantId);
        break;
      case TrackType.VOICE:
        this.playVoice(time, track.params, trackIndex);
        break;
    }
  }

  private getPitchMultiplier(pitch: number): number {
    return Math.pow(2, (pitch - 50) / 25);
  }

  private createWhiteNoise(): AudioBuffer {
     const bufferSize = this.ctx!.sampleRate * 2; 
     const buffer = this.ctx!.createBuffer(1, bufferSize, this.ctx!.sampleRate);
     const data = buffer.getChannelData(0);
     for (let i = 0; i < bufferSize; i++) {
       data[i] = Math.random() * 2 - 1;
     }
     return buffer;
  }

  private connectOutput(
      source: AudioNode, 
      time: number, 
      volume: number, 
      pan: number,
      reverbAmount: number = 0, 
      envelopeGain?: GainNode,
      delayAmount: number = 0
  ) {
     if (!this.masterCompressor || !this.reverbNode || !this.masterFilterNode) return;

     const outputGain = envelopeGain || this.ctx!.createGain();
     if (!envelopeGain) {
        outputGain.gain.setValueAtTime(volume, time);
     }
     
     source.connect(outputGain);
     const nextNode = outputGain;

     const panner = this.ctx!.createStereoPanner();
     panner.pan.setValueAtTime(pan, time);
     
     nextNode.connect(panner);
     panner.connect(this.masterCompressor); // To Master Bus

     // Send FX (Post-Fader, Post-Pan roughly)
     if (reverbAmount > 0) {
         const sendGain = this.ctx!.createGain();
         sendGain.gain.value = reverbAmount; 
         panner.connect(sendGain);
         sendGain.connect(this.reverbNode);
     }
     
     if (delayAmount > 0 && this.delayNode) {
         const sendGain = this.ctx!.createGain();
         sendGain.gain.value = delayAmount;
         panner.connect(sendGain);
         sendGain.connect(this.delayNode);
     }

     return outputGain;
  }

  // --- Synthesis Methods ---

  private playKick(time: number, params: TrackData['params'], variant: number = 0) {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const mult = this.getPitchMultiplier(params.pitch);
    const filter = ctx.createBiquadFilter();
    const v = variant % 12;

    switch(v) {
        case 0: // 808 Deep
            osc.frequency.setValueAtTime((150 + params.tone) * mult, time);
            osc.frequency.exponentialRampToValueAtTime(0.01, time + 0.5);
            gain.gain.setValueAtTime(params.volume, time);
            gain.gain.exponentialRampToValueAtTime(0.001, time + 0.5 * params.decay);
            this.connectOutput(osc, time, params.volume, params.pan, params.reverb * 0.2, gain, params.delay);
            break;
        case 1: // Techno Punch
            osc.type = 'triangle';
            osc.frequency.setValueAtTime((200 + params.tone) * mult, time);
            osc.frequency.exponentialRampToValueAtTime(50 * mult, time + 0.1);
            filter.type = 'lowpass'; filter.frequency.value = 3000; osc.connect(filter);
            gain.gain.setValueAtTime(params.volume, time);
            gain.gain.exponentialRampToValueAtTime(0.001, time + 0.3 * params.decay);
            this.connectOutput(filter, time, params.volume, params.pan, params.reverb * 0.2, gain, params.delay);
            break;
        case 2: // Gabber-ish (No distortion unit, but square wave)
            osc.type = 'square';
            osc.frequency.setValueAtTime((100 + params.tone) * mult, time);
            osc.frequency.exponentialRampToValueAtTime(10, time + 0.4);
            filter.type = 'lowpass'; filter.frequency.value = 800; filter.Q.value = 5; osc.connect(filter);
            gain.gain.setValueAtTime(params.volume, time);
            gain.gain.exponentialRampToValueAtTime(0.001, time + 0.4 * params.decay);
            this.connectOutput(filter, time, params.volume, params.pan, params.reverb * 0.1, gain, params.delay);
            break;
        case 3: // Click Kick
            osc.frequency.setValueAtTime(1000 * mult, time);
            osc.frequency.exponentialRampToValueAtTime(40 * mult, time + 0.05);
            gain.gain.setValueAtTime(params.volume, time);
            gain.gain.exponentialRampToValueAtTime(0.001, time + 0.2 * params.decay);
            this.connectOutput(osc, time, params.volume, params.pan, params.reverb * 0.1, gain, params.delay);
            break;
        default: 
            osc.frequency.setValueAtTime(150 * mult, time);
            osc.frequency.exponentialRampToValueAtTime(0.01, time + 0.5);
            gain.gain.setValueAtTime(params.volume, time);
            gain.gain.exponentialRampToValueAtTime(0.001, time + 0.5 * params.decay);
            this.connectOutput(osc, time, params.volume, params.pan, params.reverb * 0.2, gain, params.delay);
            break;
    }
    osc.start(time); osc.stop(time + 1.0);
  }

  private playSnare(time: number, params: TrackData['params'], variant: number = 0) {
      const ctx = this.ctx!;
      const mult = this.getPitchMultiplier(params.pitch);
      const noise = ctx.createBufferSource(); noise.buffer = this.createWhiteNoise();
      const filter = ctx.createBiquadFilter(); const gain = ctx.createGain();
      const v = variant % 12;

      if (v === 1) { // Clap
        filter.type = 'bandpass'; filter.frequency.value = 1500 * mult;
        noise.connect(filter);
        gain.gain.setValueAtTime(0, time);
        gain.gain.linearRampToValueAtTime(params.volume, time+0.01);
        gain.gain.exponentialRampToValueAtTime(params.volume*0.5, time+0.03);
        gain.gain.setValueAtTime(params.volume, time+0.04);
        gain.gain.exponentialRampToValueAtTime(0.01, time+0.2*params.decay);
        this.connectOutput(filter, time, params.volume, params.pan, params.reverb, gain, params.delay);
      } else {
        if (v===0 || v===2) {
             const osc = ctx.createOscillator();
             osc.frequency.setValueAtTime(200*mult, time);
             const og = ctx.createGain(); og.gain.setValueAtTime(params.volume, time); og.gain.exponentialRampToValueAtTime(0.01, time+0.1);
             osc.connect(og); this.connectOutput(og, time, params.volume, params.pan, params.reverb, undefined, params.delay);
             osc.start(time); osc.stop(time+0.2);
        }
        filter.type = 'highpass'; filter.frequency.value = 1000 + (v*200);
        noise.connect(filter);
        gain.gain.setValueAtTime(params.volume, time);
        gain.gain.exponentialRampToValueAtTime(0.01, time + 0.2 * params.decay);
        this.connectOutput(filter, time, params.volume, params.pan, params.reverb, gain, params.delay);
      }
      noise.start(time); noise.stop(time+0.5);
  }

  private playHiHat(time: number, params: TrackData['params'], variant: number = 0) {
      const ctx = this.ctx!;
      const noise = ctx.createBufferSource(); noise.buffer = this.createWhiteNoise();
      const filter = ctx.createBiquadFilter(); const gain = ctx.createGain();
      const mult = this.getPitchMultiplier(params.pitch);
      
      filter.type = 'highpass'; filter.frequency.value = 5000 * mult;
      noise.connect(filter);
      gain.gain.setValueAtTime(params.volume, time);
      gain.gain.exponentialRampToValueAtTime(0.01, time + (variant === 1 ? 0.3 : 0.05) * params.decay);
      
      this.connectOutput(filter, time, params.volume, params.pan, params.reverb, gain, params.delay);
      noise.start(time); noise.stop(time + 0.5);
  }

  private playBass(time: number, params: TrackData['params'], variant: number = 0) {
      const ctx = this.ctx!;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      const mult = this.getPitchMultiplier(params.pitch);

      osc.type = (variant % 2 === 0) ? 'sawtooth' : 'square';
      osc.frequency.setValueAtTime(55 * mult, time);
      filter.type = 'lowpass'; filter.frequency.value = 200 + params.tone * 10;
      
      if (variant === 2) { // Acid
          filter.Q.value = 15;
          filter.frequency.setValueAtTime(100, time);
          filter.frequency.linearRampToValueAtTime(1000, time + 0.1);
          filter.frequency.linearRampToValueAtTime(100, time + 0.3);
      }

      osc.connect(filter);
      gain.gain.setValueAtTime(params.volume, time);
      gain.gain.exponentialRampToValueAtTime(0.01, time + 0.5 * params.decay);
      
      this.connectOutput(filter, time, params.volume, params.pan, params.reverb, gain, params.delay);
      osc.start(time); osc.stop(time + 1.0);
  }

  private playLead(time: number, params: TrackData['params'], variant: number = 0) {
      const ctx = this.ctx!;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const mult = this.getPitchMultiplier(params.pitch);
      
      osc.type = (variant < 4) ? 'square' : (variant < 8 ? 'sawtooth' : 'sine');
      osc.frequency.setValueAtTime(440 * mult, time);
      
      gain.gain.setValueAtTime(params.volume, time);
      gain.gain.exponentialRampToValueAtTime(0.01, time + 0.3 * params.decay);

      this.connectOutput(osc, time, params.volume, params.pan, params.reverb * 1.5, gain, params.delay);
      osc.start(time); osc.stop(time + 1.0);
  }

  private playVoice(time: number, params: TrackData['params'], trackIndex: number) {
      const ctx = this.ctx!;
      const buffer = this.voiceBuffers.get(trackIndex);
      if (!buffer) return;

      const source = ctx.createBufferSource();
      source.buffer = buffer;
      const gain = ctx.createGain();
      const mult = this.getPitchMultiplier(params.pitch);

      source.playbackRate.value = mult;
      
      gain.gain.setValueAtTime(params.volume, time);
      // Simple decay envelope for the sample
      const duration = buffer.duration / mult;
      if (params.decay < 1.0) {
         gain.gain.exponentialRampToValueAtTime(0.01, time + duration * params.decay);
      }

      this.connectOutput(source, time, params.volume, params.pan, params.reverb, gain, params.delay);
      source.start(time);
  }
}

export const audioEngine = new AudioEngine();
