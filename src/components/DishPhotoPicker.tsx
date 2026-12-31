import React, { useRef, useState } from 'react';
import { Camera, ImagePlus, Link2, RotateCcw, Upload } from 'lucide-react';
import { compressFoodPhoto } from '../utils/imageUpload';

interface DishPhotoPickerProps {
  value?: string;
  fallbackPreview?: string;
  onChange: (imageUrl: string | undefined) => void;
  compact?: boolean;
}

export const DishPhotoPicker: React.FC<DishPhotoPickerProps> = ({
  value,
  fallbackPreview,
  onChange,
  compact = false,
}) => {
  const cameraRef = useRef<HTMLInputElement>(null);
  const uploadRef = useRef<HTMLInputElement>(null);
  const [urlMode, setUrlMode] = useState(false);
  const [urlInput, setUrlInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setBusy(true);
    try {
      const compressed = await compressFoodPhoto(file, 720, 0.78);
      onChange(compressed);
    } catch {
      setError('Could not process photo. Try another image.');
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  };

  const applyUrl = () => {
    const trimmed = urlInput.trim();
    if (!trimmed) return;
    if (!/^https?:\/\//i.test(trimmed) && !trimmed.startsWith('/') && !trimmed.startsWith('data:image/')) {
      setError('Enter a valid http(s):// image URL.');
      return;
    }
    setError('');
    onChange(trimmed);
    setUrlMode(false);
    setUrlInput('');
  };

  const preview = value || fallbackPreview;

  return (
    <div className={compact ? 'space-y-2' : 'space-y-3'}>
      {/* Hidden native Camera & File inputs */}
      <input
        ref={cameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={handleFile}
      />
      <input
        ref={uploadRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleFile}
      />

      <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3.5">
        {preview && (
          <div
            className={`relative rounded-xl overflow-hidden border border-[#D4AF5A]/45 bg-black/40 shrink-0 ${
              compact ? 'w-16 h-12' : 'w-28 h-20'
            }`}
          >
            <img
              src={preview}
              alt="Dish preview"
              className="w-full h-full object-cover"
            />
            {value && (
              <span className="absolute bottom-0.5 right-0.5 px-1.5 py-0.5 rounded bg-emerald-600/90 text-[8px] font-bold uppercase text-white">
                Custom
              </span>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2 flex-1">
          <button
            type="button"
            disabled={busy}
            onClick={() => cameraRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#D4AF5A] text-[#031E19] hover:brightness-110 text-[11px] font-bold cursor-pointer disabled:opacity-50"
          >
            <Camera className="w-3.5 h-3.5" />
            <span>{busy ? 'Saving…' : 'Take Real Photo'}</span>
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={() => uploadRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 text-white text-[11px] font-semibold cursor-pointer disabled:opacity-50"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Upload Photo</span>
          </button>

          <button
            type="button"
            onClick={() => setUrlMode((p) => !p)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-black/30 hover:bg-white/10 border border-white/15 text-white/80 text-[11px] font-medium cursor-pointer"
          >
            <Link2 className="w-3.5 h-3.5" />
            <span>URL</span>
          </button>

          {value && (
            <button
              type="button"
              onClick={() => onChange(undefined)}
              className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl border border-rose-400/35 text-rose-200 hover:bg-rose-500/15 text-[11px] cursor-pointer"
              title="Reset to default dish photo"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>

      {urlMode && (
        <div className="flex gap-2">
          <input
            type="text"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder="https://example.com/my-real-dish.jpg"
            className="flex-1 px-3 py-1.5 rounded-lg bg-black/45 border border-white/20 text-xs text-white placeholder:text-white/40"
          />
          <button
            type="button"
            onClick={applyUrl}
            className="px-3.5 py-1.5 rounded-lg bg-[#D4AF5A] text-[#031E19] text-xs font-bold cursor-pointer inline-flex items-center gap-1"
          >
            <ImagePlus className="w-3 h-3" /> Set
          </button>
        </div>
      )}

      {error && <p className="text-[11px] text-rose-300">{error}</p>}
    </div>
  );
};
