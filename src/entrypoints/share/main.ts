import { hoursPerWeekOf } from '@/core/hours';
import { weekSummary } from '@/core/stats';
import { loadPay, loadStats } from '@/lib/storage';
import { cardLines, drawShareCard } from '@/ui/shareCard';
import { applyTheme } from '@/ui/theme';
import { weekText } from '@/ui/week';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

function loadLogo(): Promise<HTMLImageElement | undefined> {
  const img = new Image();
  img.src = '/logo.svg';
  return img.decode().then(
    () => img,
    () => undefined,
  );
}

function toPng(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('No image'))), 'image/png'),
  );
}

async function init() {
  const [pay, stats, logo] = await Promise.all([loadPay(), loadStats(), loadLogo()]);
  const week = weekSummary(stats, new Date());
  const canvas = $<HTMLCanvasElement>('card');
  if (!pay || week.count === 0) {
    canvas.parentElement!.hidden = true;
    $('actions').hidden = true;
    $('empty').hidden = false;
    return;
  }
  const text = weekText(week, hoursPerWeekOf(pay));
  await document.fonts.ready;
  drawShareCard(canvas.getContext('2d')!, text, logo);
  $('card-text').textContent =
    `I looked at ${text.hours} of stuff in the last 7 days. ${cardLines(text).join(' ')}`;

  const status = $('status');
  $('download').addEventListener('click', async () => {
    const url = URL.createObjectURL(await toPng(canvas));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'hourtag-my-week.png';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    status.textContent = 'Saved to your downloads.';
  });
  $('copy').addEventListener('click', async () => {
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': toPng(canvas) })]);
      status.textContent = 'Copied. Paste it anywhere.';
    } catch {
      status.textContent = "This browser can't copy images; use Download instead.";
    }
  });
}

void applyTheme();
void init();
