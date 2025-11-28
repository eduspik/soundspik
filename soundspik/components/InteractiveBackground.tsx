
import React, { useRef, useEffect } from 'react';
import { audioEngine } from '../services/audioEngine';
import { BackgroundMode } from '../types';

interface InteractiveBackgroundProps {
  mode: BackgroundMode;
  rgbColor: string; // "255, 100, 50"
}

// --- Helper Classes ---

class Particle {
  x: number;
  y: number;
  size: number;
  speedX: number;
  speedY: number;
  baseSize: number;
  
  constructor(w: number, h: number) {
    this.x = Math.random() * w;
    this.y = Math.random() * h;
    this.baseSize = Math.random() * 3 + 1; 
    this.size = this.baseSize;
    this.speedX = Math.random() * 0.5 - 0.25;
    this.speedY = Math.random() * 0.5 - 0.25;
  }

  update(energy: number, w: number, h: number) {
    const speedMultiplier = 1 + (energy * 30); 
    this.x += this.speedX * speedMultiplier;
    this.y += this.speedY * speedMultiplier;
    this.size = this.baseSize + (energy * 8); 
    if (this.x > w) this.x = 0;
    if (this.x < 0) this.x = w;
    if (this.y > h) this.y = 0;
    if (this.y < 0) this.y = h;
  }

  draw(ctx: CanvasRenderingContext2D, r: number, g: number, b: number, energy: number) {
    ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${0.4 + energy * 0.6})`; 
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
    ctx.fill();
  }
}

class Star {
    x: number;
    y: number;
    z: number;
    
    constructor(w: number, h: number) {
        this.x = Math.random() * w - w/2;
        this.y = Math.random() * h - h/2;
        this.z = Math.random() * w;
    }
    
    update(speed: number, w: number, h: number) {
        this.z -= speed;
        if (this.z <= 0) {
            this.z = w;
            this.x = Math.random() * w - w/2;
            this.y = Math.random() * h - h/2;
        }
    }
}

class MatrixChar {
    x: number;
    y: number;
    value: string;
    speed: number;
    
    constructor(x: number, h: number) {
        this.x = x;
        this.y = Math.random() * h;
        this.value = String.fromCharCode(0x30A0 + Math.random() * 96); // Katakana
        this.speed = Math.random() * 5 + 2;
    }
    
    update(h: number, energy: number) {
        this.y += this.speed * (1 + energy * 2);
        if (this.y > h) {
            this.y = 0;
            this.value = String.fromCharCode(0x30A0 + Math.random() * 96);
        }
        if (Math.random() > 0.95) {
             this.value = String.fromCharCode(0x30A0 + Math.random() * 96);
        }
    }
}

class GameSprite {
    x: number;
    y: number;
    type: number; // 0=Invader, 1=Coin, 2=Explosion
    life: number;
    color: string;
    scale: number;

    constructor(w: number, h: number, energy: number) {
        this.x = Math.random() * (w - 50);
        this.y = Math.random() * (h - 50);
        this.type = Math.floor(Math.random() * 3);
        this.life = 1.0;
        this.scale = 2 + energy * 4;
        const colors = ['#f00', '#0f0', '#ff0', '#0ff', '#f0f'];
        this.color = colors[Math.floor(Math.random() * colors.length)];
    }

    draw(ctx: CanvasRenderingContext2D) {
        this.life -= 0.02;
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.scale(this.scale, this.scale);
        ctx.fillStyle = this.color;
        ctx.globalAlpha = this.life;

        if (this.type === 0) { // Invader
            ctx.fillRect(2,0,1,1); ctx.fillRect(8,0,1,1);
            ctx.fillRect(3,1,1,1); ctx.fillRect(7,1,1,1);
            ctx.fillRect(2,2,7,1);
            ctx.fillRect(1,3,2,1); ctx.fillRect(4,3,3,1); ctx.fillRect(8,3,2,1);
            ctx.fillRect(0,4,11,1);
            ctx.fillRect(0,5,1,1); ctx.fillRect(2,5,7,1); ctx.fillRect(10,5,1,1);
            ctx.fillRect(0,6,1,1); ctx.fillRect(2,6,1,1); ctx.fillRect(8,6,1,1); ctx.fillRect(10,6,1,1);
        } else if (this.type === 1) { // Coin
            ctx.fillStyle = '#FFD700';
            ctx.beginPath();
            ctx.arc(5, 5, 4, 0, Math.PI*2);
            ctx.fill();
            ctx.fillStyle = '#FFA500';
            ctx.fillText('$', 3, 7);
        } else { // Explosion
            for(let i=0; i<8; i++) {
                ctx.fillRect(Math.random()*10 - 5, Math.random()*10 - 5, 2, 2);
            }
        }
        ctx.restore();
    }
}

// Optimized Flow Particle for 'LIQUID' mode
class FlowParticle {
    x: number;
    y: number;
    history: {x: number, y: number}[];
    maxLength: number;
    speed: number;
    angle: number;
    age: number;

    constructor(w: number, h: number) {
        this.x = Math.random() * w;
        this.y = Math.random() * h;
        this.history = [];
        this.maxLength = Math.random() * 10 + 5;
        this.speed = Math.random() * 2 + 1;
        this.angle = 0;
        this.age = Math.random() * 100;
    }

    update(w: number, h: number, time: number, energy: number) {
        const zoom = 0.003; // Scale of the flow field
        // Calculate flow angle based on position and time
        this.angle = Math.sin(this.x * zoom + time * 0.5) * 2 + Math.cos(this.y * zoom + time * 0.5) * 2;
        
        this.x += Math.cos(this.angle) * this.speed * (1 + energy * 2);
        this.y += Math.sin(this.angle) * this.speed * (1 + energy * 2);

        // Wrap around
        if (this.x < 0) this.x = w;
        if (this.x > w) this.x = 0;
        if (this.y < 0) this.y = h;
        if (this.y > h) this.y = 0;

        // Trail logic
        this.history.push({x: this.x, y: this.y});
        if (this.history.length > this.maxLength) {
            this.history.shift();
        }
        this.age++;
    }

    draw(ctx: CanvasRenderingContext2D, r: number, g: number, b: number) {
        ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, 0.5)`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        if (this.history.length > 0) {
            ctx.moveTo(this.history[0].x, this.history[0].y);
            for (let i = 1; i < this.history.length; i++) {
                ctx.lineTo(this.history[i].x, this.history[i].y);
            }
        }
        ctx.stroke();
    }
}

export const InteractiveBackground: React.FC<InteractiveBackgroundProps> = ({ mode, rgbColor }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = canvas.width = window.innerWidth;
    let height = canvas.height = window.innerHeight;
    let time = 0;

    // --- Init Objects ---
    const particles: Particle[] = [];
    if (mode === 'PARTICLES') {
        for (let i = 0; i < 120; i++) particles.push(new Particle(width, height));
    }

    const stars: Star[] = [];
    if (mode === 'STARFIELD') {
        for (let i = 0; i < 400; i++) stars.push(new Star(width, height));
    }
    
    const matrixChars: MatrixChar[] = [];
    if (mode === 'MATRIX') {
        const columns = Math.floor(width / 20);
        for(let i=0; i<columns; i++) matrixChars.push(new MatrixChar(i*20, height));
    }

    let gameSprites: GameSprite[] = [];
    
    const flowParticles: FlowParticle[] = [];
    if (mode === 'LIQUID') {
        for(let i=0; i<300; i++) flowParticles.push(new FlowParticle(width, height));
    }

    const [rStr, gStr, bStr] = rgbColor.split(',');
    const baseR = parseInt(rStr);
    const baseG = parseInt(gStr);
    const baseB = parseInt(bStr);

    let animId: number;

    const render = () => {
      const energy = audioEngine.getAverageEnergy(); // 0.0 to 1.0
      const freqData = audioEngine.getFrequencyData(); // 1024 bins

      time += 0.01 + (energy * 0.05);

      // --- Clear Screen Handling ---
      // Reset filters
      ctx.filter = 'none';
      ctx.globalCompositeOperation = 'source-over';
      
      if (mode === 'GLITCH' || mode === 'MATRIX') {
           ctx.fillStyle = 'rgba(0,0,0,0.1)';
           ctx.fillRect(0,0,width,height);
      } else if (mode === 'RETROWAVE') {
          const grad = ctx.createLinearGradient(0, 0, 0, height);
          grad.addColorStop(0, '#0f0c29');
          grad.addColorStop(0.5, '#302b63');
          grad.addColorStop(1, '#24243e');
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, width, height);
      } else if (mode === 'TUNNEL' || mode === 'KALEIDO' || mode === 'SPIRAL') {
          // Trails
          ctx.fillStyle = 'rgba(0,0,0,0.1)';
          ctx.fillRect(0,0,width,height);
      } else if (mode === 'GAME') {
          ctx.fillStyle = '#000';
          ctx.fillRect(0,0,width,height);
      } else if (mode === 'LIQUID') {
          // Fading trails for flow
          ctx.fillStyle = 'rgba(0,0,0,0.1)';
          ctx.fillRect(0, 0, width, height);
      } else {
          ctx.clearRect(0, 0, width, height);
      }

      const centerX = width / 2;
      const centerY = height / 2;

      // ==========================================
      // GAME MODE
      // ==========================================
      if (mode === 'GAME') {
          // Draw grid
          ctx.strokeStyle = '#222';
          ctx.lineWidth = 1;
          for(let x=0; x<width; x+=50) { ctx.beginPath(); ctx.moveTo(x,0); ctx.lineTo(x,height); ctx.stroke(); }
          for(let y=0; y<height; y+=50) { ctx.beginPath(); ctx.moveTo(0,y); ctx.lineTo(width,y); ctx.stroke(); }

          // Spawn logic
          if (energy > 0.4 && Math.random() < 0.3) {
              gameSprites.push(new GameSprite(width, height, energy));
          }

          gameSprites = gameSprites.filter(s => s.life > 0);
          gameSprites.forEach(s => s.draw(ctx));

          // Beat bar
          const barH = height * energy;
          ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
          ctx.fillRect(0, height - barH, 20, barH);
          ctx.fillRect(width - 20, height - barH, 20, barH);
      }

      // ==========================================
      // PARTICLES
      // ==========================================
      else if (mode === 'PARTICLES') {
        particles.forEach(p => {
            p.update(energy, width, height);
            p.draw(ctx, baseR, baseG, baseB, energy);
        });
        ctx.strokeStyle = `rgba(${baseR},${baseG},${baseB},${0.1 + energy * 0.3})`;
        ctx.lineWidth = 1 + energy * 2;
        for (let i = 0; i < particles.length; i+=2) {
             const p1 = particles[i];
             const p2 = particles[(i+1)%particles.length];
             const dx = p1.x - p2.x;
             const dy = p1.y - p2.y;
             if (Math.sqrt(dx*dx+dy*dy) < 150) {
                 ctx.beginPath();
                 ctx.moveTo(p1.x, p1.y);
                 ctx.lineTo(p2.x, p2.y);
                 ctx.stroke();
             }
        }
      } 
      
      // ==========================================
      // ORBS (Improved)
      // ==========================================
      else if (mode === 'ORBS') {
          // 3D Spheres with movement
          for(let i=0; i<8; i++) {
              const speed = 0.2 + i * 0.05;
              const angle = time * speed + i;
              const radius = 80 + (Math.sin(time + i) * 30) + (energy * 100);
              const x = centerX + Math.cos(angle) * (300 * Math.sin(time * 0.5));
              const y = centerY + Math.sin(angle * 1.3) * (200 * Math.cos(time * 0.3));
              
              const grad = ctx.createRadialGradient(x-radius*0.3, y-radius*0.3, radius*0.1, x, y, radius);
              grad.addColorStop(0, `rgba(255,255,255, 0.9)`);
              grad.addColorStop(0.2, `rgba(${baseR},${baseG},${baseB}, 0.8)`);
              grad.addColorStop(1, `rgba(${baseR},${baseG},${baseB}, 0)`);
              
              ctx.fillStyle = grad;
              ctx.beginPath();
              ctx.arc(x, y, radius, 0, Math.PI*2);
              ctx.fill();
          }
      }

      // ==========================================
      // WAVES
      // ==========================================
      else if (mode === 'WAVES' && freqData) {
          ctx.lineWidth = 2 + energy * 4;
          for(let line = 0; line < 6; line++) {
              ctx.strokeStyle = `rgba(${baseR},${baseG},${baseB},${0.3 + (line/10) + energy * 0.2})`;
              ctx.beginPath();
              let x = 0;
              const sliceWidth = width / 50;
              for(let i = 0; i <= 50; i++) {
                  const val = freqData[(i * 5 + (line * 20)) % freqData.length];
                  const y = (height / 2) + (line * 60) - 150 + (Math.sin(i*0.2 + time)*30) + (val * (0.8 + energy));
                  if(i===0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
                  x += sliceWidth;
              }
              ctx.stroke();
          }
      }

      // ==========================================
      // RGB
      // ==========================================
      else if (mode === 'RGB' && freqData) {
          const hueBase = (time * 50) % 360;
          const maxRadius = Math.sqrt(centerX*centerX + centerY*centerY);
          ctx.lineWidth = 10 + energy * 20;
          const rings = 20;
          for(let i = 0; i < rings; i++) {
              const val = freqData[Math.floor((i/rings) * 100)]; 
              const radius = (i / rings) * maxRadius * (1 + energy * 0.1);
              const hue = (hueBase + (i * 15)) % 360;
              ctx.beginPath();
              ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
              ctx.strokeStyle = `hsla(${hue}, 80%, 50%, ${val/255})`;
              ctx.stroke();
          }
      }

      // ==========================================
      // GLITCH
      // ==========================================
      else if (mode === 'GLITCH' && freqData) {
           const count = Math.floor(energy * 20);
           for(let i=0; i<count; i++) {
               ctx.fillStyle = Math.random()>0.5 ? '#0ff' : '#f0f';
               ctx.fillRect(Math.random()*width, Math.random()*height, Math.random()*200, Math.random()*10);
           }
           if (energy > 0.4) {
               const hSlice = Math.random() * 100;
               const ySlice = Math.random() * height;
               try {
                  const slice = ctx.getImageData(0, ySlice, width, hSlice);
                  ctx.putImageData(slice, (Math.random()-0.5)*50, ySlice);
               } catch(e) {}
           }
      }

      // ==========================================
      // RETROWAVE
      // ==========================================
      else if (mode === 'RETROWAVE') {
           const horizonY = height * 0.6;
           const sunGrad = ctx.createLinearGradient(centerX, horizonY - 200, centerX, horizonY);
           sunGrad.addColorStop(0, '#ffff00'); sunGrad.addColorStop(1, '#ff00ff');
           ctx.fillStyle = sunGrad;
           ctx.beginPath(); ctx.arc(centerX, horizonY - 50, 150 + energy * 30, 0, Math.PI, true); ctx.fill();
           
           ctx.fillStyle = '#1a0b2e';
           for(let i=0; i<10; i++) {
               const y = (horizonY - 50) + (i * 15) - 80 + (time * 10 % 20);
               if (y < horizonY + 50 && y > horizonY - 200) ctx.fillRect(centerX - 200, y, 400, 5 + i * 2);
           }
           
           ctx.strokeStyle = `rgba(255, 0, 255, ${0.5 + energy * 0.5})`;
           ctx.beginPath();
           for(let x = -width; x < width * 2; x += 100) { ctx.moveTo(x, height); ctx.lineTo(centerX + (x-centerX)*0.1, horizonY); }
           const gridSpeed = (time * 200) % 100;
           for(let z = 0; z < height - horizonY; z+= 20) {
               const y = horizonY + z + (gridSpeed * (z/300));
               if(y > height) continue;
               ctx.moveTo(0, y); ctx.lineTo(width, y);
           }
           ctx.stroke();
      }

      // ==========================================
      // TUNNEL
      // ==========================================
      else if (mode === 'TUNNEL' && freqData) {
          ctx.strokeStyle = `rgb(${baseR}, ${baseG}, ${baseB})`;
          ctx.lineWidth = 2 + energy * 3;
          
          const speed = (time * 500) % 1000;
          const rings = 15;
          
          for(let i=0; i<rings; i++) {
              let z = (i * 100 + speed) % 1500;
              if (z < 10) z = 10;
              const perspective = 300 / z;
              
              const size = width * perspective;
              const alpha = z / 1500;
              
              ctx.strokeStyle = `hsla(${(time * 100 + i * 20) % 360}, 70%, 50%, ${1 - alpha})`;
              
              ctx.save();
              ctx.translate(centerX, centerY);
              ctx.rotate(time * 0.5 + (i * 0.1 * energy));
              
              ctx.beginPath();
              ctx.rect(-size/2, -size/2, size, size);
              ctx.stroke();
              
              ctx.restore();
          }
      }

      // ==========================================
      // KALEIDOSCOPE
      // ==========================================
      else if (mode === 'KALEIDO' && freqData) {
          const slices = 12;
          const angleStep = (Math.PI * 2) / slices;
          const radius = Math.min(width, height) / 2;
          
          ctx.save();
          ctx.translate(centerX, centerY);
          ctx.globalCompositeOperation = 'lighter'; // Additive blending
          
          for(let i=0; i<slices; i++) {
              ctx.save();
              ctx.rotate(i * angleStep + time * 0.2);
              
              ctx.beginPath();
              ctx.moveTo(0,0);
              for(let j=0; j<50; j++) {
                  const val = freqData[j * 2];
                  const r = (j / 50) * radius;
                  const w = (val / 255) * 50 * (1 + energy);
                  ctx.lineTo(r, w);
              }
              ctx.strokeStyle = `hsla(${(time * 50 + i * 30) % 360}, 80%, 50%, 0.5)`;
              ctx.lineWidth = 2;
              ctx.stroke();
              
              ctx.restore();
          }
          ctx.restore();
      }

      // ==========================================
      // LIQUID (NEW FLOW FIELD)
      // ==========================================
      else if (mode === 'LIQUID') {
          // Flow Field rendering
          flowParticles.forEach(p => {
              p.update(width, height, time, energy);
              p.draw(ctx, baseR, baseG, baseB);
          });
      }

      // ==========================================
      // STARFIELD
      // ==========================================
      else if (mode === 'STARFIELD') {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
          const speed = 10 + (energy * 50);
          
          stars.forEach(star => {
              star.update(speed, width, height);
              
              const x = (star.x / star.z) * width/2 + centerX;
              const y = (star.y / star.z) * height/2 + centerY;
              const size = (1 - star.z / width) * 4;
              
              if (x > 0 && x < width && y > 0 && y < height) {
                  const alpha = 1 - (star.z / width);
                  ctx.fillStyle = `rgba(200, 230, 255, ${alpha})`;
                  ctx.beginPath();
                  ctx.arc(x, y, size, 0, Math.PI*2);
                  ctx.fill();
                  
                  if (energy > 0.3) {
                      ctx.strokeStyle = `rgba(200, 230, 255, ${alpha * 0.5})`;
                      ctx.beginPath();
                      ctx.moveTo(x, y);
                      const prevZ = star.z + speed * 2;
                      const prevX = (star.x / prevZ) * width/2 + centerX;
                      const prevY = (star.y / prevZ) * height/2 + centerY;
                      ctx.lineTo(prevX, prevY);
                      ctx.stroke();
                  }
              }
          });
      }

      // ==========================================
      // MATRIX
      // ==========================================
      else if (mode === 'MATRIX') {
          ctx.font = '16px monospace';
          matrixChars.forEach(char => {
              char.update(height, energy);
              const alpha = 1 - (char.y / height) * 0.1;
              if (energy > 0.5) ctx.fillStyle = `rgba(200, 255, 200, ${alpha})`; 
              else ctx.fillStyle = `rgba(0, 255, 70, ${alpha})`; 
              ctx.fillText(char.value, char.x, char.y);
              ctx.fillStyle = '#fff';
              ctx.fillText(String.fromCharCode(0x30A0 + Math.random()*96), char.x, char.y + 20);
          });
      }

      // ==========================================
      // SPIRAL (Improved - Vortex)
      // ==========================================
      else if (mode === 'SPIRAL' && freqData) {
          ctx.fillStyle = 'rgba(0,0,0,0.1)'; // Trails
          ctx.fillRect(0,0,width,height);
          
          ctx.save();
          ctx.translate(centerX, centerY);
          
          const maxRadius = Math.max(width, height);
          const rings = 30;
          
          for(let i=0; i<rings; i++) {
              const val = freqData[i * 2];
              const r = (i / rings) * maxRadius;
              const rotation = time * (i % 2 === 0 ? 1 : -1) + (val / 100);
              
              ctx.beginPath();
              ctx.lineWidth = 5 + (val / 255) * 10;
              ctx.strokeStyle = `hsla(${(time * 20 + i * 10) % 360}, 70%, 50%, 0.8)`;
              
              // Draw polygon ring
              const sides = 6;
              for(let j=0; j<=sides; j++) {
                  const ang = (j / sides) * Math.PI * 2 + rotation;
                  const x = Math.cos(ang) * r;
                  const y = Math.sin(ang) * r;
                  if (j===0) ctx.moveTo(x,y); else ctx.lineTo(x,y);
              }
              ctx.stroke();
          }
          ctx.restore();
      }

      animId = requestAnimationFrame(render);
    };

    render();

    const handleResize = () => {
        width = canvas.width = window.innerWidth;
        height = canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', handleResize);

    return () => {
        cancelAnimationFrame(animId);
        window.removeEventListener('resize', handleResize);
    };
  }, [mode, rgbColor]);

  if (mode === 'OFF') return null;

  return (
    <canvas 
        ref={canvasRef}
        className="fixed inset-0 pointer-events-auto transition-opacity duration-1000"
        style={{ zIndex: 0 }} 
    />
  );
};
