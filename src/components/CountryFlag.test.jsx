import { describe, it, expect } from 'vitest';
import { renderToString } from 'react-dom/server';

import { CountryFlag } from './CountryFlag';

const PLACEHOLDER = '\u{1F37D}'; // plate with cutlery, the neutral glyph

describe('CountryFlag', () => {
  it('renders the flag-icons class for a mapped area', () => {
    const html = renderToString(<CountryFlag area="Italian" />);
    expect(html).toContain('class="fi fi-it country-flag');
    expect(html).toContain('aria-hidden="true"');
  });

  it('is case-insensitive and accepts demonym forms', () => {
    expect(renderToString(<CountryFlag area="italian" />)).toContain('fi fi-it');
    expect(renderToString(<CountryFlag area="Mexican" />)).toContain('fi fi-mx');
  });

  it('renders the neutral placeholder for an unmapped area instead of inventing a country', () => {
    const html = renderToString(<CountryFlag area="Channel Islander" />);
    expect(html).not.toContain('fi ');
    expect(html).toContain(PLACEHOLDER);
    expect(html).toContain('country-placeholder');
  });

  it('renders the placeholder when no area is supplied', () => {
    const html = renderToString(<CountryFlag />);
    expect(html).not.toContain('fi ');
    expect(html).toContain(PLACEHOLDER);
  });
});
