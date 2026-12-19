/**
 * The inline badge and the shared tooltip. Both live in closed shadow roots so page CSS
 * can't restyle them and page scripts can't read them. No innerHTML with page data: text only.
 */
import { BADGE_TAG } from '@/detect';

export interface BadgeView {
  /** e.g. "11h 14m" or "112h · 2.8 work weeks". */
  label: string;
  /** Visible reality line, only for the page's main price. */
  reality?: string;
  /** Tooltip lines: first is the headline, the rest are the maths. */
  tip: string[];
  ariaLabel: string;
}

const BADGE_CSS = `
:host { all: initial; display: inline-flex; flex-wrap: wrap; align-items: center; gap: 4px 6px; vertical-align: middle; max-width: 100%;
  margin-inline-start: 6px; font: 600 12px/1.2 ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
.b { display: inline-flex; align-items: center; gap: 4px; padding: 3px 8px 3px 6px; border-radius: 999px;
  background: #e7f7f4; color: #0b5d57; border: 1px solid #a7e3d9; white-space: nowrap; cursor: help;
  letter-spacing: 0; text-transform: none; font-style: normal; }
.b svg { width: 11px; height: 11px; flex: none; }
.r { color: #4b5563; font-weight: 500; font-style: italic; }
:host([data-theme="dark"]) .b { background: #12423e; color: #ccfbf1; border-color: #2a7d73; }
:host([data-theme="dark"]) .r { color: #c7ccd4; }
:host(:focus-visible) { outline: none; }
:host(:focus-visible) .b { outline: 2px solid #0f766e; outline-offset: 2px; }
`;

const TIP_CSS = `
:host { all: initial; position: fixed; z-index: 2147483647; pointer-events: none; top: 0; left: 0; }
.t { max-width: 300px; padding: 10px 12px; border-radius: 10px; background: #111827; color: #f3f4f6;
  font: 12px/1.45 ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
  box-shadow: 0 8px 24px rgb(0 0 0 / 25%); }
.t p { margin: 0; }
.t .h { font-weight: 700; font-size: 13px; margin-bottom: 4px; }
.t .m { color: #c3c9d3; }
.t .f { margin-top: 6px; color: #8b93a1; font-size: 11px; }
`;

// Hourglass icon, drawn here so no remote or page asset is needed.
const ICON_PATH =
  'M3 1h10v2c0 2-2 3.5-3.5 5C11 9.5 13 11 13 13v2H3v-2c0-2 2-3.5 3.5-5C5 6.5 3 5 3 3V1z';

function svgIcon(doc: Document): SVGSVGElement {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = doc.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 16 16');
  svg.setAttribute('aria-hidden', 'true');
  const path = doc.createElementNS(ns, 'path');
  path.setAttribute('d', ICON_PATH);
  path.setAttribute('fill', 'none');
  path.setAttribute('stroke', 'currentColor');
  path.setAttribute('stroke-width', '1.6');
  path.setAttribute('stroke-linejoin', 'round');
  svg.append(path);
  return svg;
}

const shadows = new WeakMap<Element, ShadowRoot>();
const views = new WeakMap<Element, BadgeView>();

/** Background luminance behind an element (0 dark .. 1 light). */
function backgroundLuminance(el: Element): number {
  const win = el.ownerDocument.defaultView;
  for (let node: Element | null = el, i = 0; node && i < 12; node = node.parentElement, i++) {
    const bg = win?.getComputedStyle(node).backgroundColor ?? '';
    const m = /rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,/\s]+([\d.]+%?))?/.exec(bg);
    if (!m) continue;
    const alpha = m[4] === undefined ? 1 : parseFloat(m[4]) / (m[4].endsWith('%') ? 100 : 1);
    if (alpha < 0.5) continue;
    const [r, g, b] = [m[1], m[2], m[3]].map((v) => Number(v) / 255) as [number, number, number];
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
  return 1; // assume a light page
}

/** Read phase: pick the badge theme from the background behind the price. */
export function themeFor(anchor: Element): 'dark' | 'light' {
  return backgroundLuminance(anchor) < 0.45 ? 'dark' : 'light';
}

/** Write phase: create the badge host (no layout reads here, to avoid layout thrashing). */
export function createBadge(doc: Document, theme: 'dark' | 'light'): HTMLElement {
  const host = doc.createElement(BADGE_TAG);
  const shadow = host.attachShadow({ mode: 'closed' });
  shadows.set(host, shadow);
  host.tabIndex = 0;
  host.setAttribute('role', 'img');
  host.dataset.theme = theme;
  host.addEventListener('mouseenter', () => tooltip.show(host));
  host.addEventListener('focus', () => tooltip.show(host));
  host.addEventListener('mouseleave', () => tooltip.hide());
  host.addEventListener('blur', () => tooltip.hide());
  // Hover content must be dismissible without moving the pointer (WCAG 1.4.13).
  host.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') tooltip.hide();
  });
  return host;
}

export function renderBadge(host: HTMLElement, view: BadgeView): void {
  const shadow = shadows.get(host);
  if (!shadow) return;
  views.set(host, view);
  const doc = host.ownerDocument;
  const style = doc.createElement('style');
  style.textContent = BADGE_CSS;
  const pill = doc.createElement('span');
  pill.className = 'b';
  pill.append(svgIcon(doc), doc.createTextNode(view.label));
  const parts: Node[] = [style, pill];
  if (view.reality) {
    const r = doc.createElement('span');
    r.className = 'r';
    r.textContent = view.reality;
    parts.push(r);
  }
  shadow.replaceChildren(...parts);
  host.setAttribute('aria-label', view.ariaLabel);
  host.title = ''; // keep native tooltips out of the way
}

/** One shared tooltip per page. */
const tooltip = (() => {
  let host: HTMLElement | null = null;
  let shadow: ShadowRoot | null = null;
  let onScroll: (() => void) | null = null;

  function ensure(doc: Document) {
    if (host?.isConnected) return;
    host = doc.createElement(BADGE_TAG);
    host.dataset.tooltip = '';
    shadow = host.attachShadow({ mode: 'closed' });
    host.hidden = true;
    doc.documentElement.append(host);
  }

  function show(badge: HTMLElement) {
    const view = views.get(badge);
    if (!view) return;
    const doc = badge.ownerDocument;
    ensure(doc);
    if (!host || !shadow) return;
    const style = doc.createElement('style');
    style.textContent = TIP_CSS;
    const box = doc.createElement('div');
    box.className = 't';
    box.setAttribute('role', 'tooltip');
    view.tip.forEach((line, i) => {
      const p = doc.createElement('p');
      p.className = i === 0 ? 'h' : 'm';
      p.textContent = line;
      box.append(p);
    });
    const foot = doc.createElement('p');
    foot.className = 'f';
    foot.textContent = 'HourTag · worked out on your device';
    box.append(foot);
    shadow.replaceChildren(style, box);
    host.hidden = false;
    host.style.setProperty('display', 'block', 'important');

    const r = badge.getBoundingClientRect();
    const tip = box.getBoundingClientRect();
    const vw = doc.documentElement.clientWidth;
    const vh = doc.documentElement.clientHeight;
    const left = Math.max(8, Math.min(r.left, vw - tip.width - 8));
    const below = r.bottom + 8;
    const top = below + tip.height > vh - 8 ? Math.max(8, r.top - tip.height - 8) : below;
    host.style.setProperty(
      'transform',
      `translate(${Math.round(left)}px, ${Math.round(top)}px)`,
      'important',
    );

    onScroll ??= () => hide();
    doc.addEventListener('scroll', onScroll, { passive: true, capture: true, once: true });
  }

  function hide() {
    if (!host) return;
    host.hidden = true;
    host.style.setProperty('display', 'none', 'important');
  }

  function remove() {
    host?.remove();
    host = null;
    shadow = null;
  }

  return { show, hide, remove };
})();

export function removeTooltip(): void {
  tooltip.remove();
}
