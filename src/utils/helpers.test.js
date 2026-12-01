import { describe, it, expect } from 'vitest';

import {
  buildIngredients,
  splitInstructions,
  humanize,
  truncate,
  toYoutubeEmbedUrl,
  imageUrl,
  buildSourceUrl,
  normalizeMeal,
  clean,
  hasStepMarkers,
} from './helpers';

describe('clean', () => {
  it('maps null and undefined to an empty string', () => {
    expect(clean(null)).toBe('');
    expect(clean(undefined)).toBe('');
  });

  it('trims and collapses internal whitespace', () => {
    expect(clean('  chicken   breast  ')).toBe('chicken breast');
    expect(clean('a\tb\nc')).toBe('a b c');
  });
});

describe('buildIngredients', () => {
  it('returns an empty array for a missing meal', () => {
    expect(buildIngredients(null)).toEqual([]);
    expect(buildIngredients({})).toEqual([]);
  });

  it('pairs indexed ingredients with their measures', () => {
    const meal = {
      strIngredient1: 'Salt',
      strMeasure1: 'to taste',
      strIngredient2: 'Pepper',
      strMeasure2: '',
      strIngredient3: null,
    };
    expect(buildIngredients(meal)).toEqual([
      { index: 1, name: 'Salt', measure: 'to taste' },
      { index: 2, name: 'Pepper', measure: '' },
    ]);
  });

  it('skips empty ingredient slots', () => {
    const meal = {
      strIngredient1: 'Salt',
      strMeasure1: 'to taste',
      strIngredient2: '',
      strMeasure2: 'pinch',
      strIngredient3: 'Olive oil',
      strMeasure3: 'drizzle',
    };
    expect(buildIngredients(meal)).toEqual([
      { index: 1, name: 'Salt', measure: 'to taste' },
      { index: 3, name: 'Olive oil', measure: 'drizzle' },
    ]);
  });
});

describe('splitInstructions', () => {
  it('returns an empty array for empty input', () => {
    expect(splitInstructions('')).toEqual([]);
    expect(splitInstructions(null)).toEqual([]);
    expect(splitInstructions(undefined)).toEqual([]);
  });

  it('returns plain prose as one block per line', () => {
    expect(splitInstructions('Heat the oil.\nAdd the onions.')).toEqual([
      'Heat the oil.',
      'Add the onions.',
    ]);
  });

  it('strips numbered step markers at line starts', () => {
    expect(
      splitInstructions('1. Chop the onions.\n2. Fry them.'),
    ).toEqual(['Chop the onions.', 'Fry them.']);
  });

  it('treats a mid-line number as continuation text, not a new step', () => {
    expect(splitInstructions('1. Chop the onions. 2. Fry them.')).toEqual([
      'Chop the onions. 2. Fry them.',
    ]);
  });

  it('strips STEP markers and appends continuation lines', () => {
    expect(
      splitInstructions('STEP 1: Heat oil.\nAdd onions and cook until soft.'),
    ).toEqual(['Heat oil. Add onions and cook until soft.']);
  });

  it('normalises embedded <br> and </p> markup', () => {
    expect(splitInstructions('First step.<br>Second step.</p>Third step.')).toEqual(
      ['First step.', 'Second step.', 'Third step.'],
    );
  });

  it('keeps a preamble before the first marker as its own block', () => {
    expect(
      splitInstructions('Prep everything first.\n1. Then start cooking.'),
    ).toEqual(['Prep everything first.', 'Then start cooking.']);
  });

  it('drops glyph-only lines such as bullets and boxes', () => {
    expect(splitInstructions('▢\n1. Preheat the oven.')).toEqual([
      'Preheat the oven.',
    ]);
  });

  it('does not split measurements that look like step markers mid-sentence', () => {
    expect(splitInstructions('Bake for 20. minutes.')).toEqual([
      'Bake for 20. minutes.',
    ]);
  });
});

describe('hasStepMarkers', () => {
  it('returns true for an explicit numbered or STEP list', () => {
    expect(hasStepMarkers('1. Chop onions.')).toBe(true);
    expect(hasStepMarkers('STEP 3 - Add flour.')).toBe(true);
  });

  it('returns false for plain prose and empty input', () => {
    expect(hasStepMarkers('Heat the oil until shimmering.')).toBe(false);
    expect(hasStepMarkers('')).toBe(false);
    expect(hasStepMarkers('▢')).toBe(false);
  });
});

describe('humanize', () => {
  it('converts snake_case and kebab-case to Title Case', () => {
    expect(humanize('chicken_breast')).toBe('Chicken Breast');
    expect(humanize('chicken-breast')).toBe('Chicken Breast');
  });

  it('returns an empty string for empty input', () => {
    expect(humanize('')).toBe('');
    expect(humanize(null)).toBe('');
    expect(humanize(undefined)).toBe('');
  });
});

describe('truncate', () => {
  it('leaves short text unchanged', () => {
    expect(truncate('hello', 10)).toBe('hello');
  });

  it('cuts long text and appends an ellipsis', () => {
    expect(truncate('hello world', 5)).toBe('hello...');
  });

  it('defaults to 140 characters', () => {
    const long = 'a'.repeat(200);
    expect(truncate(long).length).toBe(143);
    expect(truncate(long).endsWith('...')).toBe(true);
  });
});

describe('toYoutubeEmbedUrl', () => {
  const embed = 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ';

  it('converts watch URLs', () => {
    expect(
      toYoutubeEmbedUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ'),
    ).toBe(embed);
  });

  it('converts youtu.be, embed and shorts URLs', () => {
    expect(toYoutubeEmbedUrl('https://youtu.be/dQw4w9WgXcQ')).toBe(embed);
    expect(toYoutubeEmbedUrl('https://www.youtube.com/embed/dQw4w9WgXcQ')).toBe(
      embed,
    );
    expect(toYoutubeEmbedUrl('https://www.youtube.com/shorts/dQw4w9WgXcQ')).toBe(
      embed,
    );
  });

  it('returns an empty string for non-YouTube and empty input', () => {
    expect(toYoutubeEmbedUrl('https://example.com/video')).toBe('');
    expect(toYoutubeEmbedUrl('')).toBe('');
    expect(toYoutubeEmbedUrl(null)).toBe('');
  });
});

describe('imageUrl', () => {
  it('passes through absolute URLs', () => {
    expect(imageUrl('https://cdn.example.com/thumb.jpg')).toBe(
      'https://cdn.example.com/thumb.jpg',
    );
  });

  it('upgrades protocol-relative URLs to https', () => {
    expect(imageUrl('//cdn.example.com/thumb.jpg')).toBe(
      'https://cdn.example.com/thumb.jpg',
    );
  });

  it('falls back when the thumbnail is missing', () => {
    expect(imageUrl('', 'fallback.jpg')).toBe('fallback.jpg');
    expect(imageUrl(undefined, 'fallback.jpg')).toBe('fallback.jpg');
    expect(imageUrl('', undefined)).toBe('');
  });
});

describe('buildSourceUrl', () => {
  it('builds a TheMealDB meal URL', () => {
    expect(buildSourceUrl('52771', 'Chicken')).toBe(
      'https://www.themealdb.com/meal/52771-Chicken',
    );
  });

  it('omits the name slug when no name is given', () => {
    expect(buildSourceUrl('52771')).toBe('https://www.themealdb.com/meal/52771');
  });

  it('returns an empty string without an id', () => {
    expect(buildSourceUrl('')).toBe('');
    expect(buildSourceUrl(null)).toBe('');
  });
});

describe('normalizeMeal', () => {
  it('returns null for a missing meal', () => {
    expect(normalizeMeal(null)).toBeNull();
  });

  it('normalises a raw TheMealDB record for rendering', () => {
    const meal = {
      idMeal: '52771',
      strMeal: '  Chicken  ',
      strMealThumb: '//cdn.example.com/chicken.jpg',
      strCategory: 'chicken',
      strArea: 'Italian',
      strCountry: 'Italy',
      strInstructions: 'Step one.\r\nStep two.',
      strYoutube: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      strSource: 'https://source.example.com',
      strTags: 'salad, chicken',
      strIngredient1: 'Salt',
      strMeasure1: 'to taste',
    };

    const normalised = normalizeMeal(meal);

    expect(normalised.id).toBe('52771');
    expect(normalised.name).toBe('Chicken');
    // `normalizeMeal` only cleans the URL; protocol-relative upgrades live in
    // `imageUrl`, which is tested separately.
    expect(normalised.thumbnail).toBe('//cdn.example.com/chicken.jpg');
    expect(normalised.category).toBe('Chicken');
    expect(normalised.area).toBe('Italian');
    expect(normalised.instructions).toBe('Step one.\nStep two.');
    // `normalizeMeal` only cleans the URL; conversion to an embed URL lives in
    // `toYoutubeEmbedUrl`, which is tested separately.
    expect(normalised.youtube).toBe(
      'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    );
    expect(normalised.source).toBe('https://source.example.com');
    expect(normalised.tags).toEqual(['Salad', 'Chicken']);
  });

  it('falls back to strCountry when strArea is missing', () => {
    const normalised = normalizeMeal({
      idMeal: '1',
      strMeal: 'Soup',
      strCategory: '',
      strArea: '',
      strCountry: 'Mexico',
      strInstructions: '',
    });
    expect(normalised.area).toBe('Mexico');
  });

  it('leaves the area empty when neither strArea nor strCountry is given', () => {
    const normalised = normalizeMeal({
      idMeal: '1',
      strMeal: 'Soup',
      strCategory: '',
      strArea: '',
      strCountry: '',
      strInstructions: '',
    });
    expect(normalised.area).toBe('');
  });

  it('parses tags into a trimmed array and omits missing tags', () => {
    expect(normalizeMeal({ idMeal: '1', strMeal: 'S', strTags: '' }).tags).toEqual(
      [],
    );
    expect(
      normalizeMeal({ idMeal: '1', strMeal: 'S' }).tags,
    ).toEqual([]);
  });
});
