
import { GoogleGenAI, Type, Schema } from "@google/genai";
import { AIPatternResponse } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

const patternSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    bpm: {
      type: Type.INTEGER,
      description: "The Tempo of the track.",
    },
    description: {
        type: Type.STRING,
        description: "A short, cool musical description of what you generated."
    },
    tracks: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          type: {
            type: Type.STRING,
            description: "Must be one of: KICK, SNARE, HIHAT, BASS, LEAD",
          },
          variantId: {
            type: Type.INTEGER,
            description: "Sound type ID from 0 to 11. Crucial for genre character.",
          },
          steps: {
            type: Type.ARRAY,
            items: { type: Type.INTEGER },
            description: "Exactly 16 integers. 1 for active step, 0 for silence.",
          },
          params: {
            type: Type.OBJECT,
            properties: {
              volume: { type: Type.NUMBER },
              decay: { type: Type.NUMBER },
              tone: { type: Type.NUMBER },
              pitch: { type: Type.NUMBER },
              reverb: { type: Type.NUMBER },
              pan: { type: Type.NUMBER },
              delay: { type: Type.NUMBER },
            },
            required: ["volume", "decay", "tone", "pitch", "reverb", "pan", "delay"],
          },
        },
        required: ["type", "steps", "params"],
      },
    },
  },
  required: ["bpm", "tracks", "description"],
};

export const generatePattern = async (prompt: string): Promise<AIPatternResponse | null> => {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: `Generate a 16-step electronic music pattern.
      User Request: "${prompt}".
      
      GENRE RULES (STRICTLY FOLLOW):
      
      1. TECHNO:
         - BPM: 128 - 135.
         - Kick: Variant 1 (Punch) or 2 (Distorted). 4/4 pattern (steps 0, 4, 8, 12).
         - Bass: Variant 2 (Acid) or 9 (Distorted). Off-beat rumble.
         - HiHats: Closed (0) on 16ths, Open (1) on off-beats.
      
      2. DRUM AND BASS (DnB):
         - BPM: 170 - 176.
         - Kick: Variant 0 (Deep) or 3 (Click). Steps 0 and 10 (approx).
         - Snare: Variant 1 (Clap) or 4 (Trap/Tight). Steps 4 and 12.
         - Bass: Variant 1 (Reese) or 6 (Wobble). Sustained notes.
      
      3. TRANCE:
         - BPM: 138 - 142.
         - Kick: Variant 9 (Trance). 4/4.
         - Lead: Variant 1 (Supersaw) or 5 (Bell). Melodic arpeggios.
         - Reverb: High on leads (0.6+).

      4. HOUSE:
         - BPM: 120 - 126.
         - Kick: Variant 0 (808) or 10 (Wood).
         - HiHat: Open hat on off-beats (2, 6, 10, 14).
         - Swing: Implicit in note selection.

      General:
      - Pitch: 50 is base.
      - Panning: Keep Kick/Bass center (0). Pan hats/leads slightly (-0.3 to 0.3).
      - VariantId must be between 0 and 11.
      `,
      config: {
        responseMimeType: "application/json",
        responseSchema: patternSchema,
        temperature: 0.7,
      },
    });

    const text = response.text;
    if (!text) return null;
    
    return JSON.parse(text) as AIPatternResponse;
  } catch (error) {
    console.error("Gemini generation error:", error);
    return null;
  }
};
