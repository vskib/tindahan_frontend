import { useState } from 'react';
import { Copy, MessageSquareText, Share2 } from 'lucide-react';

/** Hands a ready message to the person's own apps (Messenger, Viber, texts). Nothing is sent by TindaFlow itself. */
export default function SendButtons({ text, hint = '' }) {
  const [note, setNote] = useState({ text: '', about: '' });
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); setNote({ text: 'Copied. Paste it in Messenger, Viber or a text.', about: text }); }
    catch { setNote({ text: 'It was not copied. Press and hold the message to copy it.', about: text }); }
  };
  const share = async () => { try { await navigator.share({ text }); } catch { /* closed without sharing */ } };
  return (
    <div>
      <p className="mb-3 text-sm text-base-content/70" role="status">{note.about === text && note.text ? note.text : hint}</p>
      <div className="flex flex-wrap gap-2">
        {navigator.share && <button type="button" className="btn btn-primary" onClick={share}><Share2 className="size-4" aria-hidden="true" />Share</button>}
        <button type="button" className={`btn ${navigator.share ? 'btn-outline' : 'btn-primary'}`} onClick={copy}><Copy className="size-4" aria-hidden="true" />Copy</button>
        <a className="btn btn-outline" href={`sms:?&body=${encodeURIComponent(text)}`}><MessageSquareText className="size-4" aria-hidden="true" />Text</a>
      </div>
    </div>
  );
}
