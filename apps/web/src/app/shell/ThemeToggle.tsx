/** Theme switch: one tap flips light/dark with a circular reveal from the button. */
import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../../lib/theme';
import { IconButton } from '../../components/primitives';

export function ThemeToggle() {
  const { theme, setMode } = useTheme();
  const next = theme === 'dark' ? 'light' : 'dark';
  return (
    <IconButton
      label={`Switch to ${next} theme`}
      onClick={(event) => {
        const rect = event.currentTarget.getBoundingClientRect();
        setMode(next, { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 });
      }}
    >
      {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
    </IconButton>
  );
}
