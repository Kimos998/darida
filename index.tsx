import React, { useState, useEffect, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { GoogleGenAI, Modality } from "@google/genai";

// Audio Utilities
function decode(base64: string) {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

async function decodeAudioData(
  data: Uint8Array,
  ctx: AudioContext,
  sampleRate: number,
  numChannels: number,
): Promise<AudioBuffer> {
  const dataInt16 = new Int16Array(data.buffer);
  const frameCount = dataInt16.length / numChannels;
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);

  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) {
      channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
    }
  }
  return buffer;
}

const App = () => {
  const [time, setTime] = useState(new Date());
  const [isSpeaking, setIsSpeaking] = useState(false);
  const audioContextRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    const timer = setInterval(() => {
      setTime(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const getTimePeriod = (hours: number) => {
    if (hours === 0) return "د نص الليل";
    if (hours >= 1 && hours < 5) return "د الليل";
    if (hours >= 5 && hours < 12) return "د الصباح";
    if (hours >= 12 && hours < 17) return "د النهار";
    if (hours >= 17 && hours < 21) return "د العشية";
    return "د الليل";
  };

  const getTheme = (hours: number) => {
    if (hours >= 5 && hours < 12) {
      return {
        gradient: "from-sky-400 to-blue-600",
        text: "text-white",
        subtext: "text-blue-100",
        accent: "bg-yellow-400 hover:bg-yellow-300 shadow-yellow-400/50",
        iconColor: "text-yellow-300",
        label: "صباح الخير"
      };
    } else if (hours >= 12 && hours < 17) {
      return {
        gradient: "from-blue-500 to-cyan-400",
        text: "text-white",
        subtext: "text-cyan-100",
        accent: "bg-orange-500 hover:bg-orange-400 shadow-orange-500/50",
        iconColor: "text-orange-200",
        label: "نهار مبارك"
      };
    } else if (hours >= 17 && hours < 21) {
      return {
        gradient: "from-indigo-600 to-purple-700",
        text: "text-indigo-50",
        subtext: "text-indigo-200",
        accent: "bg-pink-500 hover:bg-pink-400 shadow-pink-500/50",
        iconColor: "text-pink-300",
        label: "مساء الخير"
      };
    } else {
      return {
        gradient: "from-slate-900 to-slate-800",
        text: "text-slate-100",
        subtext: "text-slate-400",
        accent: "bg-blue-600 hover:bg-blue-500 shadow-blue-600/50",
        iconColor: "text-blue-400",
        label: "تصبح على خير"
      };
    }
  };

  const getDarijaTime = (hours: number, minutes: number) => {
    const hours12 = hours % 12 || 12;
    const period = getTimePeriod(hours);
    
    let hText = "";
    switch(hours12) {
      case 1: hText = "الوحدة"; break;
      case 2: hText = "الجوج"; break;
      case 3: hText = "التلاتة"; break;
      case 4: hText = "الربعة"; break;
      case 5: hText = "الخمسة"; break;
      case 6: hText = "الستة"; break;
      case 7: hText = "السبعة"; break;
      case 8: hText = "التمنية"; break;
      case 9: hText = "التسعود"; break;
      case 10: hText = "العشرة"; break;
      case 11: hText = "الحداش"; break;
      case 12: hText = "الطناش"; break;
    }

    let mText = "";
    if (minutes === 0) {
      mText = "نيشان";
    } else if (minutes === 1) {
      mText = "و دقيقة";
    } else if (minutes === 2) {
      mText = "و جوج دقايق";
    } else if (minutes >= 3 && minutes <= 10) {
      const nums = ["", "", "", "تلاتة", "ربعة", "خمسة", "ستة", "سبعة", "تمنية", "تسعود", "عشرة"];
      mText = `و ${nums[minutes]} د الدقايق`;
    } else if (minutes === 15) {
      mText = "و ربع";
    } else if (minutes === 20) {
      mText = "و تولوت";
    } else if (minutes === 30) {
      mText = "و نص";
    } else {
      mText = `و ${minutes} دقيقة`;
    }

    return `الساعة دابة ${hText} ${mText} ${period}`;
  };

  const speakTime = async () => {
    if (isSpeaking) return;
    setIsSpeaking(true);

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      const h = time.getHours();
      const m = time.getMinutes();
      
      const exactText = getDarijaTime(h, m);

      const prompt = `قراءة النص التالي باللهجة المغربية (الدارجة) كما هو مكتوب تماماً، مع الحفاظ على مخارج الحروف الصحيحة:
"${exactText}"

تعليمات:
- اقرأ النص كما هو حرفياً.
- "د الدقايق" تنطق "دْ-دْقَايَقْ".
- "دقيقة" تنطق "دْقِيقَة".
- "الحداش" تنطق "لْحْدَاشْ".
- "الطناش" تنطق "طْنَاشْ".
- الصوت: Kore (ثابت).
- السرعة: طبيعية.`;

      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash-preview-tts",
        contents: [{ parts: [{ text: prompt }] }],
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } },
          },
        },
      });

      const base64Audio = response.candidates?.[0]?.content?.parts?.find(p => p.inlineData)?.inlineData?.data;
      if (base64Audio) {
        if (!audioContextRef.current) {
          audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
        }
        const ctx = audioContextRef.current;
        if (ctx.state === 'suspended') await ctx.resume();
        const audioBuffer = await decodeAudioData(decode(base64Audio), ctx, 24000, 1);
        const source = ctx.createBufferSource();
        source.buffer = audioBuffer;
        source.connect(ctx.destination);
        source.onended = () => setIsSpeaking(false);
        source.start();
      } else {
        setIsSpeaking(false);
      }
    } catch (error) {
      console.error(error);
      setIsSpeaking(false);
    }
  };

  const hours = time.getHours();
  const minutes = time.getMinutes();
  const seconds = time.getSeconds();
  const theme = getTheme(hours);
  
  // Rotation for analog elements
  const hDeg = (hours % 12) * 30 + (minutes / 60) * 30;
  const mDeg = minutes * 6;
  const sDeg = seconds * 6;

  return (
    <div className={`relative w-full flex flex-col items-center justify-center p-6 min-h-screen transition-colors duration-1000 bg-gradient-to-b ${theme.gradient}`}>
      
      {/* Background Elements */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-0 left-0 w-full h-full bg-[url('https://www.transparenttextures.com/patterns/moroccan-flower.png')] opacity-10"></div>
        {/* Analog Clock Background */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[80vh] h-[80vh] max-w-[600px] max-h-[600px] opacity-5 transition-all duration-1000">
          <div className="w-full h-full border-8 border-white rounded-full relative">
             <div className="absolute top-1/2 left-1/2 w-2 h-[30%] bg-white origin-bottom -translate-x-1/2 -translate-y-full rounded-full" style={{ transform: `translateX(-50%) translateY(-100%) rotate(${hDeg}deg)` }}></div>
             <div className="absolute top-1/2 left-1/2 w-1.5 h-[40%] bg-white origin-bottom -translate-x-1/2 -translate-y-full rounded-full" style={{ transform: `translateX(-50%) translateY(-100%) rotate(${mDeg}deg)` }}></div>
             <div className="absolute top-1/2 left-1/2 w-1 h-[45%] bg-white origin-bottom -translate-x-1/2 -translate-y-full rounded-full" style={{ transform: `translateX(-50%) translateY(-100%) rotate(${sDeg}deg)` }}></div>
          </div>
        </div>
      </div>

      <div className="relative z-10 w-full max-w-md">
        <div className="backdrop-blur-xl bg-white/10 border border-white/20 rounded-[3rem] p-8 md:p-12 shadow-2xl flex flex-col items-center text-center transition-all duration-500 hover:shadow-3xl hover:bg-white/15">
          
          <div className={`mb-6 px-4 py-1.5 rounded-full bg-white/10 backdrop-blur-md border border-white/20 text-sm font-bold tracking-wider uppercase ${theme.text}`}>
            {theme.label}
          </div>

          <div className={`text-7xl md:text-8xl font-black tracking-tighter mb-2 ${theme.text} drop-shadow-lg`}>
            {time.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
          </div>
          
          <div className={`text-2xl font-light opacity-80 mb-8 ${theme.text}`}>
            {time.toLocaleTimeString('en-GB', { second: '2-digit' })}
          </div>

          <div className="w-full h-px bg-gradient-to-r from-transparent via-white/30 to-transparent mb-8"></div>

          <div className={`text-xl md:text-2xl font-bold mb-10 ${theme.subtext}`}>
            {getTimePeriod(hours).replace('د ', '')}
          </div>

          <div className="relative group">
            {isSpeaking && (
              <>
                <div className="absolute inset-0 rounded-full border-2 border-white/30 animate-ping opacity-20"></div>
                <div className="absolute inset-0 rounded-full border-2 border-white/20 animate-ping delay-150 opacity-10"></div>
              </>
            )}
            
            <button
              onClick={speakTime}
              disabled={isSpeaking}
              className={`relative w-24 h-24 md:w-28 md:h-28 rounded-full flex items-center justify-center transition-all duration-300 transform ${theme.accent} ${isSpeaking ? 'scale-95 opacity-90' : 'hover:scale-110 hover:-translate-y-1'}`}
              aria-label="نطق الوقت"
            >
              <svg 
                className={`w-10 h-10 md:w-12 md:h-12 text-white fill-current drop-shadow-md ${isSpeaking ? 'animate-pulse' : ''}`}
                viewBox="0 0 24 24"
              >
                <path d="M14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77zM16.5 12c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM3 9v6h4l5 5V4L7 9H3z"/>
              </svg>
            </button>
          </div>

          <p className={`mt-8 text-lg font-medium transition-colors duration-300 ${isSpeaking ? 'text-white' : 'text-white/60'}`}>
            {isSpeaking ? '...كانهضر' : 'سمع الوقت'}
          </p>
        </div>
      </div>
    </div>
  );
};

const root = createRoot(document.getElementById('root')!);
root.render(<App />);