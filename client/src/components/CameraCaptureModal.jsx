import { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, Check, RefreshCw, RotateCcw, Upload, X } from 'lucide-react';
import { Modal } from './UI';

const MAX_CAMERA_FILE_BYTES = 50 * 1024 * 1024;

/**
 * Live camera capture modal for Dearly photos.
 * Produces a standard JPEG File via canvas.toBlob with cleanup and native camera fallback.
 */
export default function CameraCaptureModal({ open, onClose, onCapture }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const nativeCameraInputRef = useRef(null);

  const [facingMode, setFacingMode] = useState('environment');
  const [starting, setStarting] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [capturedFile, setCapturedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');

  const stopCameraStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const clearPreview = useCallback(() => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setPreviewUrl('');
    setCapturedFile(null);
  }, [previewUrl]);

  const startCamera = useCallback(async (requestedFacing = facingMode) => {
    stopCameraStream();
    setCameraError('');
    setStarting(true);

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError('Live camera preview is not supported in this browser. You can still use your device camera below.');
      setStarting(false);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: requestedFacing } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
    } catch (err) {
      if (err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError') {
        setCameraError('Camera permission was declined. Allow camera access in your browser, or use your device camera picker below.');
      } else if (err?.name === 'NotFoundError' || err?.name === 'DevicesNotFoundError') {
        setCameraError('No camera device was found on this device. You can choose or capture a photo using your device picker below.');
      } else {
        setCameraError('Unable to open live camera right now. Try again or use your device camera picker below.');
      }
    } finally {
      setStarting(false);
    }
  }, [facingMode, stopCameraStream]);

  useEffect(() => {
    if (!open) {
      stopCameraStream();
      clearPreview();
      setCameraError('');
      return;
    }

    if (!capturedFile) {
      startCamera(facingMode);
    }

    return () => {
      stopCameraStream();
    };
  }, [open, facingMode, capturedFile, startCamera, stopCameraStream, clearPreview]);

  const handleCaptureFrame = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) {
      setCameraError('Camera stream is still warming up. Wait a moment and try again.');
      return;
    }

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      setCameraError('Could not prepare photo capture.');
      return;
    }

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (!blob || blob.size === 0) {
          setCameraError('Captured photo was empty. Please try taking it again.');
          return;
        }
        if (blob.size > MAX_CAMERA_FILE_BYTES) {
          setCameraError('Captured photo exceeds the 50MB limit.');
          return;
        }
        const fileName = `dearly-camera-${Date.now()}.jpg`;
        const file = new File([blob], fileName, { type: 'image/jpeg', lastModified: Date.now() });
        const objectUrl = URL.createObjectURL(file);
        stopCameraStream();
        setCapturedFile(file);
        setPreviewUrl(objectUrl);
      },
      'image/jpeg',
      0.92
    );
  };

  const handleRetake = () => {
    clearPreview();
    setCameraError('');
    startCamera(facingMode);
  };

  const handleConfirm = () => {
    if (!capturedFile || capturedFile.size === 0) {
      setCameraError('Please capture a valid photo before confirming.');
      return;
    }
    const fileToSend = capturedFile;
    stopCameraStream();
    clearPreview();
    onCapture?.(fileToSend);
    onClose?.();
  };

  const handleNativeCameraSelect = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size === 0) {
      setCameraError('Selected photo is empty. Please capture another one.');
      return;
    }
    if (file.size > MAX_CAMERA_FILE_BYTES) {
      setCameraError('Photo exceeds the 50MB size limit.');
      return;
    }
    const normalizedFile = file.type
      ? file
      : new File([file], file.name || `dearly-camera-${Date.now()}.jpg`, {
          type: 'image/jpeg',
          lastModified: file.lastModified || Date.now(),
        });
    stopCameraStream();
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setCapturedFile(normalizedFile);
    setPreviewUrl(URL.createObjectURL(normalizedFile));
    setCameraError('');
  };

  const handleCloseModal = () => {
    stopCameraStream();
    clearPreview();
    setCameraError('');
    onClose?.();
  };

  return (
    <Modal
      open={open}
      onClose={handleCloseModal}
      title="Take a Photo ♡"
      subtitle="Capture a moment with your camera, preview it, and add it straight to your memory."
    >
      <div className="space-y-4">
        <div className="relative rounded-2xl overflow-hidden bg-cocoa/90 aspect-[4/3] flex items-center justify-center border border-roseSoft/50">
          {previewUrl ? (
            <img src={previewUrl} alt="Captured memory preview" className="w-full h-full object-contain" />
          ) : (
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-full object-cover"
            />
          )}

          {starting && !previewUrl && !cameraError && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-cocoa/70 text-cream text-xs gap-2">
              <Camera className="w-6 h-6 animate-pulse" />
              <span>Opening your camera...</span>
            </div>
          )}
        </div>

        {cameraError && (
          <div className="rounded-xl bg-blush/40 border border-roseSoft/70 px-3 py-2.5 text-xs text-cocoa">
            {cameraError}
          </div>
        )}

        <input
          ref={nativeCameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={handleNativeCameraSelect}
          className="hidden"
        />

        {previewUrl ? (
          <div className="flex flex-wrap items-center justify-end gap-2">
            <button type="button" onClick={handleRetake} className="dearly-btn-secondary text-xs">
              <RotateCcw className="w-3.5 h-3.5" /> Retake
            </button>
            <button type="button" onClick={handleCloseModal} className="dearly-btn-secondary text-xs">
              <X className="w-3.5 h-3.5" /> Cancel
            </button>
            <button type="button" onClick={handleConfirm} className="dearly-btn-primary text-xs">
              <Check className="w-3.5 h-3.5" /> Use Photo ♡
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'))}
                className="dearly-btn-secondary text-xs"
                title="Switch front or rear camera"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Flip
              </button>
              <button
                type="button"
                onClick={() => nativeCameraInputRef.current?.click()}
                className="dearly-btn-secondary text-xs"
              >
                <Upload className="w-3.5 h-3.5" /> Device Camera
              </button>
            </div>
            <div className="flex items-center gap-2">
              <button type="button" onClick={handleCloseModal} className="dearly-btn-secondary text-xs">
                Cancel
              </button>
              <button
                type="button"
                onClick={handleCaptureFrame}
                disabled={starting || Boolean(cameraError)}
                className="dearly-btn-primary text-xs disabled:opacity-50"
              >
                <Camera className="w-3.5 h-3.5" /> Capture Photo
              </button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
