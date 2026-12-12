import { useEffect, useRef, useState } from 'react';
import { Flashlight } from 'lucide-react';
import { AIM, createDecoder, frameRegion, PASSES } from '../lib/barcodeReader.js';
import Modal from './Modal.jsx';

export function useHidBarcodeScanner({ onScan, enabled = true, minLength = 4, duplicateWindow = 300 }) {
  const onScanRef = useRef(onScan);
  const bufferRef = useRef([]);
  const inFlightRef = useRef(false);
  const lastCodeRef = useRef({ code: '', time: 0 });
  onScanRef.current = onScan;

  useEffect(() => {
    if (!enabled) return undefined;

    const onKeyDown = (event) => {
      if (event.ctrlKey || event.altKey || event.metaKey) return;

      if (event.key === 'Enter') {
        const samples = bufferRef.current;
        const code = samples.map((item) => item.key).join('').trim();
        const isFastScan = samples.length >= minLength
          && samples.every((item, index) => index === 0 || item.time - samples[index - 1].time <= 120);
        bufferRef.current = [];
        if (!isFastScan) return;

        event.preventDefault();
        event.stopPropagation();
        if (!code || inFlightRef.current) return;
        const now = Date.now();
        if (lastCodeRef.current.code === code && now - lastCodeRef.current.time < duplicateWindow) return;
        lastCodeRef.current = { code, time: now };
        inFlightRef.current = true;
        Promise.resolve(onScanRef.current(code))
          .finally(() => { inFlightRef.current = false; })
          .catch(() => {});
        return;
      }

      if (event.key.length !== 1) return;
      const now = Date.now();
      const samples = bufferRef.current;
      const previous = samples[samples.length - 1];
      if (!previous || now - previous.time > 120) {
        bufferRef.current = [{ key: event.key, time: now }];
        return;
      }
      bufferRef.current = [...samples, { key: event.key, time: now }];
      if (bufferRef.current.length >= 2) event.preventDefault();
    };

    document.addEventListener('keydown', onKeyDown, true);
    return () => document.removeEventListener('keydown', onKeyDown, true);
  }, [enabled, minLength, duplicateWindow]);
}

const NOT_SECURE = 'The camera only works when the website address starts with https://. Open the website that way, or type the barcode.';
const NOT_SUPPORTED = 'This browser cannot use the camera. Open TindaFlow in Chrome or Safari, or type the barcode.';

const cameraError = (error) => {
  if (error?.name === 'NotAllowedError' || error?.name === 'PermissionDeniedError') {
    return 'TindaFlow is not allowed to use the camera. Open your browser settings, allow the camera for this website, then try again.';
  }
  if (error?.name === 'NotFoundError' || error?.name === 'DevicesNotFoundError') {
    return 'No camera was found on this device.';
  }
  if (error?.name === 'NotReadableError' || error?.name === 'TrackStartError') {
    return 'Another app is using the camera. Close that app, then try again.';
  }
  return 'The camera did not open. Close this window and try again, or type the barcode.';
};

const ZOOMS = [1, 2, 3];
// Small barcodes blur when the phone is held close, so start zoomed in where the camera itself can zoom.
const START_ZOOM = 2;

export default function BarcodeScanner({ onClose, onScan }) {
  const videoRef = useRef(null);
  const trackRef = useRef(null);
  const onScanRef = useRef(onScan);
  const digitalZoomRef = useRef(1);
  const [error, setError] = useState(null);
  const [starting, setStarting] = useState(true);
  const [zoom, setZoom] = useState(1);
  const [cameraZooms, setCameraZooms] = useState(false);
  const [light, setLight] = useState(null);   // null: this camera has no light

  onScanRef.current = onScan;
  // Cameras without their own zoom get an enlarged picture instead, and the reader uses the same part of it.
  digitalZoomRef.current = cameraZooms ? 1 : zoom;

  useEffect(() => {
    let active = true;
    let stream = null;
    let timer = null;
    const stop = () => { stream?.getTracks().forEach((track) => track.stop()); };

    const start = async () => {
      try {
        if (!window.isSecureContext) {
          throw new Error(NOT_SECURE);
        }
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error(NOT_SUPPORTED);
        }
        // The default camera size is too coarse for the thin bars on sachets.
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } },
        });
        if (!active) { stop(); return; }
        const video = videoRef.current;
        video.srcObject = stream;
        await video.play();
        const decode = await createDecoder();
        if (!active) return;

        const [track] = stream.getVideoTracks();
        trackRef.current = track;
        const can = track.getCapabilities?.() ?? {};
        if (can.focusMode?.includes('continuous')) await track.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }).catch(() => {});
        if (can.zoom?.max >= START_ZOOM) {
          const zoomed = await track.applyConstraints({ advanced: [{ zoom: START_ZOOM }] }).then(() => true, () => false);
          if (active && zoomed) { setCameraZooms(true); setZoom(START_ZOOM); }
        }
        if (!active) return;
        if (can.torch) setLight(false);
        setStarting(false);

        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d', { willReadFrequently: true });
        const reads = new Map();
        let turn = 0;
        const scan = async () => {
          if (video.videoWidth && video.clientWidth) {
            const region = frameRegion({ width: video.videoWidth, height: video.videoHeight }, { width: video.clientWidth, height: video.clientHeight },
              digitalZoomRef.current, PASSES[turn++ % PASSES.length]);
            canvas.width = region.outWidth; canvas.height = region.outHeight;
            context.imageSmoothingQuality = 'high';
            context.drawImage(video, region.x, region.y, region.width, region.height, 0, 0, region.outWidth, region.outHeight);
            const code = await decode(canvas);
            if (!active) return;
            if (code) {
              // A blurry barcode can be misread once; the same wrong answer twice is very unlikely.
              reads.set(code, (reads.get(code) ?? 0) + 1);
              if (reads.get(code) === 2) {
                stop();
                navigator.vibrate?.(60);
                onScanRef.current(code);
                return;
              }
            }
          }
          timer = window.setTimeout(scan, 40);
        };
        scan();
      } catch (e) {
        stop();
        if (active) {
          const reason = typeof e?.message === 'string' ? e.message : '';
          setError(reason === NOT_SECURE || reason === NOT_SUPPORTED
            ? reason
            : cameraError(e));
          setStarting(false);
        }
      }
    };

    start();
    return () => {
      active = false;
      window.clearTimeout(timer);
      stop();
      trackRef.current = null;
    };
  }, []);

  const changeZoom = async (value) => {
    if (cameraZooms) {
      const { max } = trackRef.current.getCapabilities().zoom;
      try { await trackRef.current.applyConstraints({ advanced: [{ zoom: Math.min(value, max) }] }); } catch { return; }
    }
    setZoom(value);
  };
  const toggleLight = async () => {
    try { await trackRef.current.applyConstraints({ advanced: [{ torch: !light }] }); setLight(!light); } catch { setLight(null); }
  };

  return (
    <Modal title="Scan product barcode" onClose={onClose}
      footer={<button className="btn btn-primary" onClick={onClose}>Close</button>}>
      <p className="mb-3">Place the barcode inside the box, about one hand away. If it is small, zoom in instead of moving closer.</p>
      {error ? <div className="alert alert-error" role="alert">{error}</div> : <>
        <div className="scan-view">
          <video ref={videoRef} muted playsInline style={{ scale: digitalZoomRef.current }} aria-label="Barcode camera preview" />
          {starting
            ? <div className="scan-starting" role="status"><span className="loading loading-spinner" aria-hidden="true" />Opening camera…</div>
            : <div className="scan-box" style={{ width: `${AIM.width * 100}%`, height: `${AIM.height * 100}%` }} aria-hidden="true" />}
        </div>
        <div className="mt-3 flex items-center justify-between gap-3">
          <div className="join" role="group" aria-label="Zoom">
            {ZOOMS.map((value) => <button key={value} type="button" className={`btn join-item ${zoom === value ? 'btn-primary' : 'btn-outline'}`}
              aria-label={`Zoom ${value} times`} aria-pressed={zoom === value} disabled={starting} onClick={() => changeZoom(value)}>{value}×</button>)}
          </div>
          {light !== null && <button type="button" className={`btn ${light ? 'btn-primary' : 'btn-outline'}`} aria-pressed={light} onClick={toggleLight}><Flashlight className="size-4" aria-hidden="true" />Light</button>}
        </div>
      </>}
    </Modal>
  );
}
