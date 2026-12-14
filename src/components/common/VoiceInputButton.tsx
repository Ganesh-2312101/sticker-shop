import React, { useState } from 'react';
import { Mic, MicOff } from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';

interface VoiceInputButtonProps {
  onResult: (text: string) => void;
  className?: string;
}

interface SpeechRecognitionEventLike {
  results: {
    [index: number]: {
      [index: number]: { transcript: string };
    };
  };
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}

export const VoiceInputButton: React.FC<VoiceInputButtonProps> = ({ onResult, className = '' }) => {
  const { lang } = useLanguage();
  const [listening, setListening] = useState(false);

  const SpeechRecognitionCtor =
    (window as unknown as { SpeechRecognition?: new () => SpeechRecognitionLike; webkitSpeechRecognition?: new () => SpeechRecognitionLike })
      .SpeechRecognition ||
    (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecognitionLike })
      .webkitSpeechRecognition;

  if (!SpeechRecognitionCtor) return null;

  const handleListen = () => {
    if (listening) return;
    const recognition = new SpeechRecognitionCtor();
    recognition.lang = lang === 'ta' ? 'ta-IN' : 'en-IN';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    setListening(true);
    recognition.onresult = (event) => {
      const transcript = event.results[0]?.[0]?.transcript;
      if (transcript) onResult(transcript);
    };
    recognition.onerror = () => setListening(false);
    recognition.onend = () => setListening(false);
    recognition.start();
  };

  return (
    <button
      type="button"
      onClick={handleListen}
      className={`p-2.5 rounded-lg border transition-colors ${
        listening
          ? 'bg-red-50 border-red-400 text-red-600 animate-pulse'
          : 'bg-gray-50 border-gray-300 text-gray-700 hover:bg-gray-100'
      } ${className}`}
      title={lang === 'ta' ? 'தமிழில் பேசவும்' : 'Speak in English'}
      aria-label="Voice input"
    >
      {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
    </button>
  );
};
