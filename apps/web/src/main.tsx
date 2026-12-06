import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import './design/fonts.css';
import './design/tokens.css';
import './design/base.css';
import './design/components.css';
import './design/kit.css';
import './design/shell.css';
import './design/pages.css';
import './design/chat.css';
import './design/landing.css';

createRoot(document.getElementById('root')!).render(<App />);
