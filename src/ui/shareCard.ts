/**
 * Draws the 1200×630 "my week in hours" card on a canvas, entirely on the device.
 * It shows work time only: no prices, no pay, no sites.
 */
export interface CardText {
  hours: string;
  equivalent: string | null;
  prices: string;
  topWork: string | null;
}

export const CARD_WIDTH = 1200;
export const CARD_HEIGHT = 630;

const FONT = 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const PAD = 72;

/** The sentences on the card, also used as the image's text alternative. */
export function cardLines(t: CardText): string[] {
  const lines = [
    t.equivalent
      ? `That's ${t.equivalent.replace('≈ ', 'about ')}, across ${t.prices}.`
      : `Across ${t.prices}.`,
  ];
  if (t.topWork) lines.push(`The priciest thing: ${t.topWork} of my life.`);
  return lines;
}

function fitFont(
  ctx: CanvasRenderingContext2D,
  text: string,
  weight: number,
  size: number,
  max: number,
) {
  let s = size;
  do {
    ctx.font = `${weight} ${s}px ${FONT}`;
    s -= 4;
  } while (ctx.measureText(text).width > max && s > 24);
}

function wrap(ctx: CanvasRenderingContext2D, text: string, max: number): string[] {
  const out: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > max && line) {
      out.push(line);
      line = word;
    } else line = next;
  }
  if (line) out.push(line);
  return out;
}

export function drawShareCard(
  ctx: CanvasRenderingContext2D,
  t: CardText,
  logo?: CanvasImageSource,
): void {
  const W = CARD_WIDTH;
  const H = CARD_HEIGHT;
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#0a3532');
  bg.addColorStop(1, '#0f766e');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // A big, faint clock face on the right, with an amber arc of "time spent".
  const cx = W - 170;
  const cy = H / 2 - 20;
  ctx.lineCap = 'round';
  ctx.lineWidth = 38;
  ctx.strokeStyle = 'rgb(255 255 255 / 7%)';
  ctx.beginPath();
  ctx.arc(cx, cy, 215, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgb(251 191 36 / 80%)';
  ctx.beginPath();
  ctx.arc(cx, cy, 215, -Math.PI / 2, Math.PI * 0.95);
  ctx.stroke();
  ctx.lineWidth = 26;
  ctx.strokeStyle = 'rgb(255 255 255 / 10%)';
  ctx.beginPath();
  ctx.moveTo(cx, cy - 130);
  ctx.lineTo(cx, cy);
  ctx.lineTo(cx + 85, cy + 60);
  ctx.stroke();

  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';

  // Brand.
  if (logo) ctx.drawImage(logo, PAD, 52, 52, 52);
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 30px ${FONT}`;
  ctx.fillText('HourTag', PAD + (logo ? 66 : 0), 89);

  // Headline.
  ctx.fillStyle = '#fbbf24';
  ctx.font = `700 22px ${FONT}`;
  if ('letterSpacing' in ctx) ctx.letterSpacing = '3px';
  ctx.fillText('MY LAST 7 DAYS OF SHOPPING', PAD, 196);
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';

  ctx.fillStyle = '#ffffff';
  fitFont(ctx, t.hours, 800, 128, 760);
  ctx.fillText(t.hours, PAD - 4, 318);

  ctx.fillStyle = '#ccfbf1';
  ctx.font = `600 38px ${FONT}`;
  ctx.fillText('of stuff I looked at.', PAD, 374);

  ctx.fillStyle = 'rgb(255 255 255 / 88%)';
  ctx.font = `400 29px ${FONT}`;
  let y = 446;
  for (const sentence of cardLines(t)) {
    for (const line of wrap(ctx, sentence, 860)) {
      ctx.fillText(line, PAD, y);
      y += 42;
    }
  }

  // Footer.
  ctx.fillStyle = 'rgb(255 255 255 / 14%)';
  ctx.fillRect(PAD, H - 82, W - PAD * 2, 1);
  ctx.fillStyle = '#99f6e4';
  ctx.font = `500 23px ${FONT}`;
  ctx.fillText('See every price in hours of your life', PAD, H - 40);
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgb(255 255 255 / 60%)';
  ctx.fillText('HourTag · free browser extension', W - PAD, H - 40);
}
