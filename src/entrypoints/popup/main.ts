import { formatHours } from '@/core/duration';

const example = document.querySelector<HTMLParagraphElement>('#example');
if (example) example.textContent = `AED 899 → ${formatHours(11 + 14 / 60)} of work`;
