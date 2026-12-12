import { useRef } from 'react';
import { Loader2, Paperclip } from 'lucide-react';
import { ACCEPTED_UPLOAD_EXTENSIONS } from './lumiConstants';

export default function LumiAttachmentPicker({ uploading = false, onFilesSelected }) {
  const inputRef = useRef(null);

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        multiple
        accept={ACCEPTED_UPLOAD_EXTENSIONS.join(',')}
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length) {
            onFilesSelected(Array.from(e.target.files));
          }
          e.target.value = '';
        }}
      />
      <button
        type="button"
        disabled={uploading}
        onClick={() => inputRef.current?.click()}
        className="w-9 h-9 rounded-full border border-roseSoft/60 bg-cream text-cocoa flex items-center justify-center hover:bg-blush/50 transition shrink-0 min-h-[36px] min-w-[36px]"
        title="Attach photos, videos, audio, or documents (JPG, PNG, WEBP, MP4, MOV, MP3, WAV, M4A, PDF, DOC, DOCX, TXT)"
        aria-label="Attach files for Lumi"
      >
        {uploading ? (
          <Loader2 className="w-4 h-4 animate-spin text-dusty" />
        ) : (
          <Paperclip className="w-4 h-4 text-dusty" />
        )}
      </button>
    </>
  );
}
