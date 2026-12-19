import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { markdownToHtml } from '../../site/markdown';

describe('markdownToHtml (privacy page)', () => {
  it('handles headings, lists, emphasis and links', () => {
    expect(
      markdownToHtml(
        '# Title\n\n_Updated_\n\n## Part\n\n- one **bold**\n- two\n  continued\n\nSee [docs](https://x.test/a) or https://y.test/b.',
      ),
    ).toBe(
      [
        '<h1>Title</h1>',
        '<p><em>Updated</em></p>',
        '<h2>Part</h2>',
        '<ul><li>one <strong>bold</strong></li><li>two continued</li></ul>',
        '<p>See <a href="https://x.test/a">docs</a> or <a href="https://y.test/b">https://y.test/b</a>.</p>',
      ].join('\n'),
    );
  });

  it('escapes HTML and ignores non-http links', () => {
    expect(markdownToHtml('<script>x</script> [a](javascript:alert(1))')).toBe(
      '<p>&lt;script&gt;x&lt;/script&gt; [a](javascript:alert(1))</p>',
    );
  });

  it('renders the real policy', () => {
    const html = markdownToHtml(
      readFileSync(resolve(import.meta.dirname, '../../docs/privacy.md'), 'utf8'),
    );
    expect(html).toContain('<h1>HourTag privacy policy</h1>');
    expect(html).not.toContain('**');
  });
});
