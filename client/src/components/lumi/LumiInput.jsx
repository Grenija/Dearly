import { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Send } from 'lucide-react';
import LumiAttachmentPicker from './LumiAttachmentPicker';

export default function LumiInput({
  inputRef,
  value,
  onChange,
  onSubmit,
  onFilesSelected,
  onListeningChange,
  uploading = false,
  sending = false,
  hasAttachments = false,
}) {
  const [dictating, setDictating] = useState(false);
  const recognitionRef = useRef(null);

  const SpeechRecognition =
    typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);

  useEffect(() => {
    if (!inputRef?.current) return;
    inputRef.current.style.height = 'auto';
    inputRef.current.style.height = `${Math.min(inputRef.current.scrollHeight, 108)}px`;
  }, [value, inputRef]);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
      }
    };
  }, []);

  const toggleVoiceInput = () => {
    if (!SpeechRecognition) return;
    if (dictating && recognitionRef.current) {
      recognitionRef.current.stop();
      setDictating(false);
      onListeningChange?.(false);
      return;
    }
    try {
      const rec = new SpeechRecognition();
      rec.lang = 'en-US';
      rec.interimResults = false;
      rec.onresult = (evt) => {
        const transcript = evt.results?.[0]?.[0]?.transcript || '';
        if (transcript) {
          onChange((prev) => (prev ? `${prev} ${transcript}` : transcript));
        }
      };
      rec.onend = () => {
        setDictating(false);
        onListeningChange?.(false);
      };
      rec.onerror = () => {
        setDictating(false);
        onListeningChange?.(false);
      };
      recognitionRef.current = rec;
      rec.start();
      setDictating(true);
      onListeningChange?.(true);
    } catch {
      setDictating(false);
      onListeningChange?.(false);
    }
  };

  const canSend = Boolean(value.trim() || hasAttachments);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (canSend && !sending && !uploading) onSubmit();
      }}
      className="p-2.5 border-t border-roseSoft/35 bg-ivory/80 flex items-end gap-1.5"
    >
      <LumiAttachmentPicker uploading={uploading} onFilesSelected={onFilesSelected} />

      <textarea
        ref={inputRef}
        rows={1}
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          onListeningChange?.(Boolean(e.target.value.trim()));
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            if (canSend && !sending && !uploading) onSubmit();
          }
        }}
        placeholder="Ask Lumi or share photos/memories..."
        maxLength={600}
        className="flex-1 resize-none rounded-2xl border border-roseSoft/60 bg-cream px-3 py-2 text-xs text-cocoa placeholder:text-muted focus:outline-none focus:border-dusty leading-relaxed"
      />

      {SpeechRecognition && (
        <button
          type="button"
          onClick={toggleVoiceInput}
          className={`w-9 h-9 rounded-full border flex items-center justify-center transition shrink-0 ${
            dictating
              ? 'bg-rose-100 border-rose-300 text-rose-700 animate-pulse'
              : 'bg-cream border-roseSoft/60 text-muted hover:text-cocoa'
          }`}
          title={dictating ? 'Stop voice dictation' : 'Speak to Lumi'}
          aria-label="Voice input"
        >
          {dictating ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
        </button>
      )}

      <button
        type="submit"
        disabled={sending || uploading || !canSend}
        className="w-9 h-9 rounded-full bg-btnBg text-btnText flex items-center justify-center disabled:opacity-45 hover:opacity-90 transition shrink-0 min-h-[36px] min-w-[36px]"
        aria-label="Send message to Lumi"
      >
        <Send className="w-4 h-4" />
      </button>
    </form>
  );
}
