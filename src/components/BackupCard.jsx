import { useState } from 'react';
import { Download } from 'lucide-react';
import { downloadBackup, lastBackup } from '../lib/backup.js';
import { formatDateTime } from '../lib/format.js';
import { useOffline } from '../lib/hooks.js';
import { Spin } from './Ui.jsx';

export default function BackupCard() {
  const offline = useOffline();
  const [last, setLast] = useState(lastBackup);
  const [progress, setProgress] = useState(null);   // a number while the file is being made
  const [msg, setMsg] = useState(null);
  const run = async () => {
    setProgress(0); setMsg(null);
    try {
      await downloadBackup(setProgress);
      setLast(lastBackup());
      setMsg({ kind: 'success', text: 'Backup downloaded. Copy the file to a USB or your Google Drive.' });
    } catch (error) {
      console.error(error);
      setMsg({ kind: 'error', text: 'The backup was not finished. Check your internet, then try again.' });
    }
    setProgress(null);
  };
  return (
    <section className="card mb-3 border border-base-300 bg-base-100 shadow-sm" aria-labelledby="backup-title">
      <div className="border-b border-base-300 px-4 py-3"><strong id="backup-title">Backup</strong></div>
      <div className="card-body">
        <p>Download a copy of your products, sales, Utang and expenses as one Excel file. Do this once a week and keep the file somewhere safe.</p>
        <p className="text-sm text-base-content/70">The file has customer names and what they owe, so keep it private. It is a copy to read and keep. To put records back into the app, ask the person who set up your app.</p>
        {msg && <div role={msg.kind === 'error' ? 'alert' : 'status'} className={`alert alert-${msg.kind}`}>{msg.text}</div>}
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" className="btn btn-primary" onClick={run} disabled={offline || progress !== null}>
            {progress !== null ? <><Spin />Preparing… {progress}%</> : <><Download className="size-4" aria-hidden="true" />Download backup</>}</button>
          <span className="text-sm text-base-content/70">{offline ? 'Needs internet.' : last ? `Last backup on this device: ${formatDateTime(last)}` : 'No backup from this device yet.'}</span>
        </div>
      </div>
    </section>
  );
}
