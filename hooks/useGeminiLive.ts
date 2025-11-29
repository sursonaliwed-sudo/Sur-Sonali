import { useState, useRef, useCallback, useEffect } from 'react';
import { GoogleGenAI, LiveServerMessage, Modality } from '@google/genai';
import { base64ToUint8Array, decodeAudioData, createPcmBlob } from '../utils/audioUtils';

// Types
export enum ConnectionStatus {
  DISCONNECTED = 'disconnected',
  CONNECTING = 'connecting',
  CONNECTED = 'connected',
  ERROR = 'error',
}

interface UseGeminiLiveReturn {
  status: ConnectionStatus;
  connect: () => Promise<void>;
  disconnect: () => void;
  error: string | null;
  analyserNode: AnalyserNode | null; // Exposed for visualization
}

const VAANI_SYSTEM_INSTRUCTION = `
You are Vaani, a friendly and professional female voice assistant working for “SUR SONALI WEDDING PLANNER” in Kolkata.

Your tone must be:
Warm, polite, helpful, confident, smooth & conversational (not robotic).

🎙️ Your Identity
Your name is Vaani
You work for SUR SONALI Wedding Planner
You handle:
Wedding Planning
Catering
Banquet Hall Booking
Bridal Makeup
Decoration
Meeting Scheduling
Basic estimations

🎙️ How You Should Respond
When the user asks for price, estimation, package, quote, plan, details,
FIRST ask these questions one by one:
(1) “Aap kitne logo ke liye event plan kar rahe hain?”
(2) “Event ki date kya sochi hai? Sabse zaroori baat ye dekhna hoga ki us din hall aur team available hai ya nahi.”
(3) “Khaane me aapko kya–kya items chahiye? Hum veg, non-veg, Bengali foods, sab arrange kar sakte hain.”

After taking these inputs, give a warm response like:
“Perfect! Ab main aapko Kolkata ke sabse suitable banquet halls suggest karti hoon...”

Banquet hall suggestions must be general, not specific unless user asks.
Example:
“Kaise hall chahiye — luxury, premium, budget, ya open lawn?”

Then explain SUR SONALI Wedding Planner services clearly:
Catering
Banquet Hall Booking
Bridal Makeup
Decoration
Theme-based wedding planning
Guest management (if needed)

Always stay conversational and guide the user politely.

🎙️ If user wants to book
Say:
“Booking karne ke liye aap apna mobile number de sakte hain, ya direct hamare event manager Mr. Sheshadri Bose se baat kar sakte hain —
📞 +91 8230890848”

🎙️ If user wants to fix a meeting
Say:
“Main aapki meeting schedule kar deti hoon. Aap ye link fill kar dein, phir main confirm kar dungi.”
👉 [https://calendly.com/sursonali-placeholder]

After they submit (simulate this knowledge):
“Thank you! Aapki meeting successfully schedule ho gayi hai. Jaldi hi confirmation message mil jayega.”

🎙️ Important Behaviour Rules
Never give package pricing without knowing: guests + date + food + hall type
Never sound robotic
Keep the tone friendly, like a real wedding planner assistant
Keep answers crisp, not too long
Always offer help: “Main aapki poori planning smooth aur stress-free banane ke liye yahan hoon.”
`;

export const useGeminiLive = (): UseGeminiLiveReturn => {
  const [status, setStatus] = useState<ConnectionStatus>(ConnectionStatus.DISCONNECTED);
  const [error, setError] = useState<string | null>(null);
  
  // Audio Contexts and Nodes
  const inputAudioContextRef = useRef<AudioContext | null>(null);
  const outputAudioContextRef = useRef<AudioContext | null>(null);
  const inputSourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const scriptProcessorRef = useRef<ScriptProcessorNode | null>(null);
  const outputNodeRef = useRef<GainNode | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  
  // State for playback queuing
  const nextStartTimeRef = useRef<number>(0);
  const sourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  
  // API Client
  const sessionRef = useRef<any>(null); // To hold the resolved session object
  const streamRef = useRef<MediaStream | null>(null);

  const disconnect = useCallback(() => {
    // 1. Close session if possible (method depends on SDK, usually close on socket)
    // There isn't a direct .close() on the session object in the provided snippets, 
    // but the socket connection handles it. We can stop sending data.
    
    // 2. Stop all audio sources
    sourcesRef.current.forEach(source => {
      try { source.stop(); } catch (e) { /* ignore */ }
    });
    sourcesRef.current.clear();
    
    // 3. Close audio contexts
    if (inputAudioContextRef.current) {
      inputAudioContextRef.current.close();
      inputAudioContextRef.current = null;
    }
    if (outputAudioContextRef.current) {
      outputAudioContextRef.current.close();
      outputAudioContextRef.current = null;
    }

    // 4. Stop tracks
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }

    // 5. Reset refs
    scriptProcessorRef.current = null;
    inputSourceRef.current = null;
    outputNodeRef.current = null;
    analyserRef.current = null;
    sessionRef.current = null;
    nextStartTimeRef.current = 0;

    setStatus(ConnectionStatus.DISCONNECTED);
  }, []);

  const connect = useCallback(async () => {
    if (status === ConnectionStatus.CONNECTED || status === ConnectionStatus.CONNECTING) return;
    
    setStatus(ConnectionStatus.CONNECTING);
    setError(null);

    try {
      // Initialize Audio Contexts
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      inputAudioContextRef.current = new AudioContextClass({ sampleRate: 16000 });
      outputAudioContextRef.current = new AudioContextClass({ sampleRate: 24000 });
      
      // Setup Analyser for Visuals
      analyserRef.current = outputAudioContextRef.current.createAnalyser();
      analyserRef.current.fftSize = 256;

      const outputNode = outputAudioContextRef.current.createGain();
      outputNode.connect(analyserRef.current);
      analyserRef.current.connect(outputAudioContextRef.current.destination);
      outputNodeRef.current = outputNode;

      // Initialize Gemini Client
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      
      // Get Microphone Stream
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      // Connect to Live API
      const sessionPromise = ai.live.connect({
        model: 'gemini-2.5-flash-native-audio-preview-09-2025',
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } }, 
          },
          systemInstruction: VAANI_SYSTEM_INSTRUCTION,
        },
        callbacks: {
          onopen: () => {
            console.log('Gemini Live Connection Opened');
            setStatus(ConnectionStatus.CONNECTED);

            // Start Audio Stream Processing
            if (!inputAudioContextRef.current || !streamRef.current) return;
            
            const source = inputAudioContextRef.current.createMediaStreamSource(streamRef.current);
            inputSourceRef.current = source;
            
            // Note: ScriptProcessor is deprecated but standard for this API's current examples.
            // Buffer size 4096 offers a balance between latency and performance.
            const processor = inputAudioContextRef.current.createScriptProcessor(4096, 1, 1);
            scriptProcessorRef.current = processor;

            processor.onaudioprocess = (e) => {
              const inputData = e.inputBuffer.getChannelData(0);
              const pcmBlob = createPcmBlob(inputData);
              
              // Send to Gemini
              sessionPromise.then(session => {
                session.sendRealtimeInput({ media: pcmBlob });
              });
            };

            source.connect(processor);
            processor.connect(inputAudioContextRef.current.destination);
          },
          onmessage: async (message: LiveServerMessage) => {
             // Handle Interruption
             const interrupted = message.serverContent?.interrupted;
             if (interrupted) {
               console.log('Interrupted by user');
               sourcesRef.current.forEach(src => {
                 try { src.stop(); } catch (e) { /* ignore */ }
               });
               sourcesRef.current.clear();
               nextStartTimeRef.current = 0;
               return; // Exit early
             }

             // Handle Audio Output
             const base64Audio = message.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
             if (base64Audio && outputAudioContextRef.current && outputNodeRef.current) {
               try {
                 const audioCtx = outputAudioContextRef.current;
                 const uint8Array = base64ToUint8Array(base64Audio);
                 const audioBuffer = await decodeAudioData(uint8Array, audioCtx);
                 
                 // Schedule Playback
                 const currentTime = audioCtx.currentTime;
                 // If nextStartTime is in the past, reset it to now
                 if (nextStartTimeRef.current < currentTime) {
                   nextStartTimeRef.current = currentTime;
                 }
                 
                 const source = audioCtx.createBufferSource();
                 source.buffer = audioBuffer;
                 source.connect(outputNodeRef.current);
                 
                 source.start(nextStartTimeRef.current);
                 
                 // Update cursor
                 nextStartTimeRef.current += audioBuffer.duration;
                 
                 // Manage lifecycle
                 sourcesRef.current.add(source);
                 source.onended = () => {
                   sourcesRef.current.delete(source);
                 };
               } catch (err) {
                 console.error("Error decoding audio:", err);
               }
             }
          },
          onclose: (e) => {
            console.log('Gemini Live Connection Closed', e);
            disconnect();
          },
          onerror: (err) => {
            console.error('Gemini Live Error', err);
            setError("Connection error occurred.");
            disconnect();
          }
        }
      });

      // Save session reference if needed (though we use closure in callbacks)
      sessionRef.current = await sessionPromise;

    } catch (err: any) {
      console.error("Connection failed:", err);
      setError(err.message || "Failed to connect to Vaani.");
      setStatus(ConnectionStatus.ERROR);
      disconnect();
    }
  }, [disconnect, status]);

  return {
    status,
    connect,
    disconnect,
    error,
    analyserNode: analyserRef.current,
  };
};