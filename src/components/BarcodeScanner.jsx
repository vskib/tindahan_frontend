import { useEffect, useRef, useState } from 'react';
import { BrowserMultiFormatReader } from '@zxing/browser';
import Modal from './Modal.jsx';
import { Loading } from './Ui.jsx';

const cameraError = (error) => {
  if (error?.name === 'NotAllowedError' || error?.name === 'PermissionDeniedError') {
    return 'Hindi pinayagan ang camera. Payagan ang camera sa settings ng browser, saka subukang muli.';
  }
  if (error?.name === 'NotFoundError' || error?.name === 'DevicesNotFoundError') {
    return 'Walang nakitang camera sa device na ito.';
  }
  if (error?.name === 'NotReadableError' || error?.name === 'TrackStartError') {
    return 'Ginagamit na ng ibang app ang camera. Isara ang ibang app at subukang muli.';
  }
  return 'Hindi mabuksan ang camera. Tingnan ang pahintulot nito at subukang muli.';
};

export default function BarcodeScanner({ onClose, onScan }) {
  const videoRef = useRef(null);
  const controlsRef = useRef(null);
  const onScanRef = useRef(onScan);
  const [error, setError] = useState(null);
  const [starting, setStarting] = useState(true);

  onScanRef.current = onScan;

  useEffect(() => {
    let active = true;
    let scanned = false;
    const reader = new BrowserMultiFormatReader();

    const start = async () => {
      try {
        if (!window.isSecureContext) {
          throw new Error('Kailangan ng ligtas na koneksyon (HTTPS) para magamit ang camera.');
        }
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error('Hindi suportado ng browser na ito ang pag-scan gamit ang camera.');
        }
        const controls = await reader.decodeFromVideoDevice(undefined, videoRef.current, (result) => {
          if (!active || !result || scanned) return;
          scanned = true;
          controlsRef.current?.stop();
          onScanRef.current(result.getText());
        });
        if (!active) controls.stop();
        else {
          controlsRef.current = controls;
          setStarting(false);
        }
      } catch (e) {
        if (active) {
          const reason = typeof e?.message === 'string' ? e.message : '';
          setError(reason === 'Kailangan ng ligtas na koneksyon (HTTPS) para magamit ang camera.'
            || reason === 'Hindi suportado ng browser na ito ang pag-scan gamit ang camera.'
            ? reason
            : cameraError(e));
          setStarting(false);
        }
      }
    };

    start();
    return () => {
      active = false;
      controlsRef.current?.stop();
      controlsRef.current = null;
    };
  }, []);

  return (
    <Modal title="I-scan ang barcode ng produkto" onClose={onClose}
      footer={<button className="btn btn-primary" onClick={onClose}>Isara</button>}>
      <p className="text-base-content/60">Itapat ang camera sa likod ng device sa barcode ng produkto.</p>
      {starting && !error && <Loading text="Binubuksan ang camera…" />}
      <video ref={videoRef} className="w-full rounded-md bg-neutral" style={{ maxHeight: '60vh', objectFit: 'cover' }} aria-label="Preview ng camera para sa barcode" />
      {error && <div className="alert alert-error mt-3 mb-0" role="alert">{error}</div>}
    </Modal>
  );
}
