/**
 * Press-proof duel share card, drawn entirely on an offscreen <canvas>.
 *
 * No external images, no CORS, no server round-trip: text + rules + pips only,
 * so it renders identically offline and can be shared as a PNG file through
 * `navigator.share({ files })` with an instant download fallback.
 */

export type DuelShareCardInput = {
  seed: string;
  world: string;
  yourName: string;
  yourScore: number;
  yourMs: number;
  rounds: Array<{ ok: boolean }>;
  opponent?: { name: string; score: number; ms: number } | null;
  verdict: string;
  link: string;
};

const PAPER = '#f4f4f2';
const INK = '#101010';
const GOLD = '#b98a1f';
const MUTED = '#6e6e66';
const LINE = 'rgba(10,10,9,0.18)';

export function formatDuelClock(ms: number): string {
  const total = Math.max(0, Math.round(Number(ms) / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

/** Round ms → "1:48" style label. */
export function renderDuelShareCard(input: DuelShareCardInput): Promise<Blob | null> {
  if (typeof document === 'undefined') return Promise.resolve(null);
  const scale = 2;
  const W = 1080;
  const H = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = W * scale;
  canvas.height = H * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) return Promise.resolve(null);
  ctx.scale(scale, scale);

  const serif = '"Instrument Serif", Georgia, "Times New Roman", serif';
  const mono = '"JetBrains Mono Variable", ui-monospace, Menlo, monospace';
  const sans = '"Instrument Sans Variable", system-ui, sans-serif';

  // Paper + double rule frame.
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.strokeRect(40, 40, W - 80, H - 80);
  ctx.lineWidth = 1;
  ctx.strokeRect(54, 54, W - 108, H - 108);

  // Perforation notches (side circles in paper color).
  ctx.fillStyle = PAPER;
  for (const y of [470, 960]) {
    for (const x of [40, W - 40]) {
      ctx.beginPath();
      ctx.arc(x, y, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = LINE;
      ctx.stroke();
    }
  }

  // Header.
  ctx.fillStyle = GOLD;
  ctx.font = `700 25px ${mono}`;
  ctx.fillText('EDUSWARM · FRIENDLY DUEL', 100, 150);
  ctx.fillStyle = MUTED;
  ctx.font = `500 22px ${mono}`;
  ctx.textAlign = 'right';
  ctx.fillText(`SEED #${input.seed}`, W - 100, 150);
  ctx.textAlign = 'left';

  // Verdict headline.
  ctx.fillStyle = INK;
  ctx.font = `400 104px ${serif}`;
  const verdict = input.verdict.length > 24 ? `${input.verdict.slice(0, 24)}…` : input.verdict;
  ctx.fillText(verdict, 100, 300);

  ctx.fillStyle = MUTED;
  ctx.font = `500 26px ${sans}`;
  ctx.fillText(input.world, 100, 350);

  // Big score.
  ctx.fillStyle = INK;
  ctx.font = `700 210px ${mono}`;
  ctx.fillText(`${input.yourScore}/5`, 100, 610);
  ctx.fillStyle = GOLD;
  ctx.font = `600 30px ${mono}`;
  ctx.fillText(formatDuelClock(input.yourMs), 104, 665);

  // Versus column.
  if (input.opponent) {
    ctx.fillStyle = MUTED;
    ctx.font = `500 24px ${mono}`;
    ctx.fillText('TARGET', 640, 500);
    ctx.fillStyle = INK;
    ctx.font = `600 64px ${mono}`;
    ctx.fillText(`${input.opponent.score}/5`, 640, 570);
    ctx.fillStyle = MUTED;
    ctx.font = `500 26px ${mono}`;
    ctx.fillText(`${input.opponent.name} · ${formatDuelClock(input.opponent.ms)}`, 640, 620);
  }

  // Round strip.
  const pips = input.rounds.length ? input.rounds : Array.from({ length: 5 }, () => ({ ok: false }));
  pips.slice(0, 5).forEach((round, i) => {
    const x = 100 + i * 84;
    const y = 760;
    ctx.beginPath();
    ctx.arc(x + 24, y, 30, 0, Math.PI * 2);
    ctx.fillStyle = round.ok ? INK : PAPER;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = round.ok ? PAPER : INK;
    ctx.font = `700 26px ${mono}`;
    ctx.textAlign = 'center';
    ctx.fillText(round.ok ? '✓' : '✗', x + 24, y + 10);
    ctx.textAlign = 'left';
  });

  // Dashed divider + footer.
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 2;
  ctx.setLineDash([10, 8]);
  ctx.beginPath();
  ctx.moveTo(100, 900);
  ctx.lineTo(W - 100, 900);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = INK;
  ctx.font = `600 34px ${sans}`;
  ctx.fillText(`${input.yourName}`, 100, 980);
  ctx.fillStyle = MUTED;
  ctx.font = `500 22px ${mono}`;
  ctx.fillText('challenged you to beat this run', 100, 1016);

  ctx.fillStyle = MUTED;
  ctx.font = `500 22px ${mono}`;
  const link = input.link.replace(/^https?:\/\//, '');
  ctx.fillText(link.length > 58 ? `${link.slice(0, 58)}…` : link, 100, 1130);

  ctx.fillStyle = GOLD;
  ctx.font = `700 24px ${mono}`;
  ctx.fillText('5 QUICK ROUNDS · NO SIGNUP NEEDED · EDUSWARM', 100, 1220);

  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/png');
  });
}

/** Trigger a browser download for a generated card. */
export function downloadDuelCard(blob: Blob, seed: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `eduswarm-duel-${seed}.png`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
