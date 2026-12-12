import './demo/mode.js';   // must stay first, see the note inside
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/signika/index.css';
import './styles.css';
import './app.css';
import './landing.css';
import App from './App.jsx';
import { readAuthLink } from './lib/authLink.js';

readAuthLink();
createRoot(document.getElementById('root')).render(<StrictMode><App /></StrictMode>);
