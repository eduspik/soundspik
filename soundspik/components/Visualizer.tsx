import React, { useEffect, useRef, useState } from 'react';
import { audioEngine } from '../services/audioEngine';
import { VisualizerMode } from '../types';

interface VisualizerProps {
  rgbColor: string; // format "255, 255, 255"
}

export const Visualizer: React.FC<VisualizerProps> = ({ rgbColor }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [mode, setMode] = useState<VisualizerMode>('SPECTRUM');
  const [energy, setEnergy] = useState(0); // 0 to 1, used for UI scaling if needed elsewhere

  const toggleMode = () => {
    if (mode === 'SPECTRUM') setMode('WAVEFORM');
    else if (mode === 'WAVEFORM') setMode('CIRCULAR');
    else setMode('SPECTRUM');
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationId: number;
    const analyser = audioEngine.getAnalyser();

    const draw = () => {
      if (!analyser) {
         animationId = requestAnimationFrame(draw);
         return;
      }

      const bufferLength = analyser.frequencyBinCount; // 1024 (fftSize/2)
      
      // Calculate layout
      const w = canvas.width;
      const h = canvas.height;
      const centerX = w / 2;
      const centerY = h / 2;

      ctx.clearRect(0, 0, w, h);

      // Parse base color
      const [rStr, gStr, bStr] = rgbColor.split(',');
      const baseR = parseInt(rStr);
      const baseG = parseInt(gStr);
      const baseB = parseInt(bStr);

      if (mode === 'SPECTRUM' || mode === 'CIRCULAR') {
        const dataArray = new Uint8Array(bufferLength);
        analyser.getByteFrequencyData(dataArray);

        // Calculate Average Energy for Color Intensity
        let sum = 0;
        const bassRange = Math.floor(bufferLength * 0.1); // Focus on bass for kick impact
        for (let i = 0; i < bassRange; i++) {
            sum += dataArray[i];
        }
        const avg = sum / bassRange; 
        const intensity = avg / 255;
        setEnergy(intensity);

        const dynR = Math.min(255, baseR + (intensity * 100));
        const dynG = Math.min(255, baseG + (intensity * 100));
        const dynB = Math.min(255, baseB + (intensity * 100));

        if (mode === 'SPECTRUM') {
          // Downsample 1024 bins to ~40 bars for aesthetics
          const barCount = 40;
          const step = Math.floor(bufferLength / barCount);
          const barWidth = (w / barCount) * 0.8;
          
          for (let i = 0; i < barCount; i++) {
            let barHeight = 0;
            // Average the bin
            for (let j = 0; j < step; j++) {
                barHeight += dataArray[(i * step) + j];
            }
            barHeight = (barHeight / step) / 255 * h * 0.9; // Scale to height

            // Draw Bar
            const alpha = 0.5 + (barHeight / h) * 0.5;
            ctx.fillStyle = `rgba(${dynR},${dynG},${dynB},${alpha})`;
            
            // Rounded top bars
            const x = i * (w / barCount) + (w / barCount) * 0.1;
            const y = h - barHeight;
            
            ctx.beginPath();
            ctx.roundRect(x, y, barWidth, barHeight + 5, [3, 3, 0, 0]);
            ctx.fill();

            // Reflection (optional visual flair)
            ctx.fillStyle = `rgba(${dynR},${dynG},${dynB},0.1)`;
            ctx.fillRect(x, h, barWidth, barHeight * 0.3);
          }
        } 
        
        else if (mode === 'CIRCULAR') {
            const radius = Math.min(w, h) / 3;
            // Draw Center pulse
            ctx.beginPath();
            ctx.arc(centerX, centerY, radius * 0.5 + (intensity * 20), 0, 2 * Math.PI);
            ctx.fillStyle = `rgba(${dynR},${dynG},${dynB},${0.2 + intensity * 0.5})`;
            ctx.fill();

            // Draw radial bars
            const bars = 60;
            const step = Math.floor(bufferLength / bars);
            const angleStep = (Math.PI * 2) / bars;

            ctx.strokeStyle = `rgba(${dynR},${dynG},${dynB},0.8)`;
            ctx.lineWidth = 3;
            ctx.lineCap = 'round';

            for(let i=0; i<bars; i++) {
                let val = 0;
                for(let j=0; j<step; j++) val += dataArray[(i * step) + j];
                val = val / step;
                
                const barLen = (val / 255) * (Math.min(w,h)/3);
                const angle = i * angleStep;
                
                const x1 = centerX + Math.cos(angle) * radius;
                const y1 = centerY + Math.sin(angle) * radius;
                const x2 = centerX + Math.cos(angle) * (radius + barLen);
                const y2 = centerY + Math.sin(angle) * (radius + barLen);

                ctx.beginPath();
                ctx.moveTo(x1, y1);
                ctx.lineTo(x2, y2);
                ctx.stroke();
            }
        }

      } else if (mode === 'WAVEFORM') {
        const dataArray = new Uint8Array(bufferLength);
        analyser.getByteTimeDomainData(dataArray);
        
        // Dynamic Line Color
        let sum = 0;
        for(let i=0; i<bufferLength; i++) sum += Math.abs(dataArray[i] - 128);
        const avg = sum / bufferLength;
        const intensity = Math.min(1, avg / 30); // Normalize generic amplitude

        const dynR = Math.min(255, baseR + (intensity * 150));
        const dynG = Math.min(255, baseG + (intensity * 150));
        const dynB = Math.min(255, baseB + (intensity * 150));

        ctx.lineWidth = 2 + (intensity * 3);
        ctx.strokeStyle = `rgba(${dynR},${dynG},${dynB},0.9)`;
        ctx.shadowBlur = 10;
        ctx.shadowColor = `rgba(${dynR},${dynG},${dynB},0.5)`;
        
        ctx.beginPath();
        const sliceWidth = w * 1.0 / bufferLength;
        let x = 0;

        for (let i = 0; i < bufferLength; i++) {
          const v = dataArray[i] / 128.0;
          const y = v * h / 2;

          if (i === 0) {
            ctx.moveTo(x, y);
          } else {
            ctx.lineTo(x, y);
          }
          x += sliceWidth;
        }
        
        ctx.lineTo(w, h / 2);
        ctx.stroke();
        ctx.shadowBlur = 0; // Reset
      }

      animationId = requestAnimationFrame(draw);
    };

    draw();

    return () => cancelAnimationFrame(animationId);
  }, [rgbColor, mode]);

  return (
    <div className="relative w-full h-full group cursor-pointer" onClick={toggleMode} title="Click to switch Visualizer Mode">
        <canvas 
            ref={canvasRef} 
            width={600} 
            height={160} 
            className="w-full h-full rounded-md"
        />
        <div className="absolute top-2 right-2 text-[8px] font-bold tracking-widest text-white/50 group-hover:text-white transition-colors bg-black/50 px-2 py-0.5 rounded backdrop-blur-md">
            MODE: {mode}
        </div>
    </div>
  );
};
