import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Mic, MicOff } from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';

interface SpeechRecognitionEventLike {
  results: {
    [index: number]: {
      isFinal?: boolean;
      [index: number]: { transcript: string };
    };
  };
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
}

const COMMANDS: Array<{ keywords: string[]; path: string }> = [
  { keywords: ['புதிய வேலை', 'new job', 'quick job', 'job', 'வேலை', 'bike', 'பைக்'], path: '/jobs/quick' },
  { keywords: ['புதிய ஆர்டர்', 'new order', 'create order'], path: '/orders/new' },
  { keywords: ['நிலுவை', 'pending', 'பாக்கி', 'balance'], path: '/orders/pending' },
  { keywords: ['பணம்', 'payment', 'receive', 'pay', 'money'], path: '/payments/receive' },
  { keywords: ['செலவு', 'expense', 'spend'], path: '/expenses/add' },
  { keywords: ['கணக்கு', 'closing', 'accounts', 'account'], path: '/closing' },
  { keywords: ['ஆர்டர்', 'orders', 'order'], path: '/orders' },
  { keywords: ['பதிவு', 'history'], path: '/history/income' },
  { keywords: ['அமைப்பு', 'settings', 'setting'], path: '/settings/profile' },
  { keywords: ['முகப்பு', 'home', 'dashboard'], path: '/' },
];

export const GlobalVoiceAssistant: React.FC = () => {
  const { lang } = useLanguage();
  const navigate = useNavigate();
  const [listening, setListening] = useState(false);
  const [lastHeard, setLastHeard] = useState<string | null>(null);
  const latestTranscriptRef = useRef<string>('');
  const handledRef = useRef<boolean>(false);

  const SpeechRecognitionCtor =
    (window as unknown as { SpeechRecognition?: new () => SpeechRecognitionLike; webkitSpeechRecognition?: new () => SpeechRecognitionLike })
      .SpeechRecognition ||
    (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecognitionLike })
      .webkitSpeechRecognition;

  if (!SpeechRecognitionCtor) return null;

  const handleVoiceCommand = () => {
    if (listening) return;
    const recognition = new SpeechRecognitionCtor();
    recognition.lang = lang === 'ta' ? 'ta-IN' : 'en-IN';
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    const executeTranscript = (transcript: string) => {
      if (handledRef.current || !transcript) return;
      handledRef.current = true;
      const lower = transcript.toLowerCase().replace(/[.,!?]/g, '').trim();
      const matched = COMMANDS.find((c) => c.keywords.some((k) => lower.includes(k)));
      if (matched) {
        navigate(matched.path);
        return;
      }

      const active = document.activeElement as HTMLInputElement | HTMLTextAreaElement | null;
      if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA')) {
        const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set;
        setter?.call(active, transcript);
        active.dispatchEvent(new Event('input', { bubbles: true }));
      }
    };

    setListening(true);
    setLastHeard(null);
    latestTranscriptRef.current = '';
    handledRef.current = false;

    recognition.onresult = (event) => {
      const result = event.results[0];
      const transcript = result?.[0]?.transcript?.trim() || '';
      if (!transcript) return;
      latestTranscriptRef.current = transcript;
      setLastHeard(transcript);

      if (result.isFinal) {
        setTimeout(() => setLastHeard(null), 3000);
        executeTranscript(transcript);
      }
    };
    recognition.onerror = (event) => {
      setListening(false);
      const err = event?.error || 'error';
      setLastHeard(`Mic error: ${err}`);
      setTimeout(() => setLastHeard(null), 4000);
    };
    recognition.onend = () => {
      setListening(false);
      if (latestTranscriptRef.current && !handledRef.current) {
        setTimeout(() => setLastHeard(null), 3000);
        executeTranscript(latestTranscriptRef.current);
      }
    };
    recognition.start();
  };

  return (
    <div className="fixed bottom-20 right-4 z-40 flex flex-col items-end gap-2">
      {listening && (
        <div className="bg-red-600 text-white text-xs px-3 py-1.5 rounded-lg shadow max-w-[220px] text-right">
          {lastHeard ? lastHeard : lang === 'ta' ? 'கேட்கிறது...' : 'Listening...'}
        </div>
      )}
      {!listening && lastHeard && (
        <div className="bg-gray-900 text-white text-xs px-3 py-1.5 rounded-lg shadow">
          {lastHeard}
        </div>
      )}
      <button
        type="button"
        onClick={handleVoiceCommand}
        className={`w-14 h-14 rounded-full shadow-lg flex items-center justify-center border-2 transition-colors ${
          listening
            ? 'bg-red-600 border-red-200 text-white animate-pulse'
            : 'bg-blue-600 hover:bg-blue-700 border-white text-white'
        }`}
        aria-label="Voice Command"
        title={lang === 'ta' ? 'குரல் கட்டளை' : 'Voice Command'}
      >
        {listening ? <MicOff className="w-6 h-6" /> : <Mic className="w-6 h-6" />}
      </button>
    </div>
  );
};
