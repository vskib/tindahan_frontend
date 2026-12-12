import { Eye } from 'lucide-react';
import { DEMO, demoLink } from './mode.js';

// Plain links on purpose: each one reloads the page, so nothing from the demo stays behind.
export default function DemoBar() {
  const other = DEMO === 'owner' ? 'cashier' : 'owner';
  return (
    <div className="demo-bar" role="note" aria-label="Demo">
      <Eye className="size-5" aria-hidden="true" />
      <span><strong>Demo, {DEMO} view.</strong> This is a made-up store. You can look around, but nothing is saved.</span>
      <a href={demoLink(other)}>View as {other}</a>
      <a href="/">Exit demo</a>
    </div>
  );
}
