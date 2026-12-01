import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

const API_BASE = 'https://www.themealdb.com/api/json/v1/1/';
const originalFetch = globalThis.fetch;

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });

/**
 * Installs a fetch mock that answers each TheMealDB endpoint from `routes`,
 * keyed by the endpoint file name (`search.php`, `lookup.php`, …).
 */
function installFetch(routes) {
  const fetchMock = vi.fn(async (url) => {
    const u = new URL(url);
    const endpoint = u.pathname.split('/').pop();
    const route = routes[endpoint];
    if (!route) {
      throw new Error(`Unexpected request to ${url}`);
    }
    return route(Object.fromEntries(u.searchParams));
  });
  globalThis.fetch = fetchMock;
  return fetchMock;
}

let mealApi;

beforeEach(async () => {
  // `mealApi` holds module-level cache, mealsById and detailRequests that are
  // not exported. Resetting the module registry gives every test a fresh copy
  // so cached responses from one test cannot leak into another.
  vi.resetModules();
  mealApi = await import('./mealApi');
  installFetch({});
});

afterEach(() => {
  globalThis.fetch = originalFetch;
  vi.restoreAllMocks();
});

describe('mealApi request URLs', () => {
  it('searches with the term encoded and trimmed', async () => {
    const fetchMock = installFetch({
      'search.php': () => json({ meals: [] }),
    });
    await mealApi.searchMeals('  chicken biryani  ');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe(
      `${API_BASE}search.php?s=chicken%20biryani`,
    );
  });

  it('drops empty parameters', async () => {
    const fetchMock = installFetch({
      'filter.php': () => json({ meals: [] }),
    });
    await mealApi.getMealsByCategory('Beef');
    expect(fetchMock.mock.calls[0][0]).toBe(`${API_BASE}filter.php?c=Beef`);
  });
});

describe('searchMeals', () => {
  it('returns an empty array for an empty or whitespace-only term without fetching', async () => {
    const fetchMock = installFetch({
      'search.php': () => json({ meals: [] }),
    });
    expect(await mealApi.searchMeals('')).toEqual([]);
    expect(await mealApi.searchMeals('   ')).toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('returns the meals from a successful search', async () => {
    const fetchMock = installFetch({
      'search.php': () =>
        json({
          meals: [{ idMeal: '1', strMeal: 'Chicken', strArea: 'Italian' }],
        }),
    });
    const meals = await mealApi.searchMeals('chicken');
    expect(meals).toEqual([{ idMeal: '1', strMeal: 'Chicken', strArea: 'Italian' }]);
    expect(fetchMock.mock.calls[0][0]).toBe(`${API_BASE}search.php?s=chicken`);
  });

  it('propagates upstream errors', async () => {
    installFetch({
      'search.php': () => {
        throw new Error('network down');
      },
    });
    await expect(mealApi.searchMeals('chicken')).rejects.toThrow('network down');
  });
});

describe('getMealsByCategory', () => {
  it('returns an empty array for an empty category', async () => {
    const fetchMock = installFetch({
      'filter.php': () => json({ meals: [] }),
    });
    expect(await mealApi.getMealsByCategory('')).toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('returns the category summary records', async () => {
    const fetchMock = installFetch({
      'filter.php': () =>
        json({
          meals: [{ idMeal: '2', strMeal: 'Beef Stew', strCountry: 'Italy' }],
        }),
    });
    const meals = await mealApi.getMealsByCategory('Beef');
    expect(meals).toEqual([{ idMeal: '2', strMeal: 'Beef Stew', strCountry: 'Italy' }]);
    expect(fetchMock.mock.calls[0][0]).toBe(`${API_BASE}filter.php?c=Beef`);
  });
});

describe('getMealsByIngredient', () => {
  it('returns an empty array for an empty ingredient', async () => {
    const fetchMock = installFetch({
      'filter.php': () => json({ meals: [] }),
    });
    expect(await mealApi.getMealsByIngredient('')).toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('returns the ingredient summary records', async () => {
    const fetchMock = installFetch({
      'filter.php': () =>
        json({
          meals: [{ idMeal: '3', strMeal: 'Chicken Soup', strCountry: 'Mexico' }],
        }),
    });
    const meals = await mealApi.getMealsByIngredient('chicken_breast');
    expect(meals).toEqual([{ idMeal: '3', strMeal: 'Chicken Soup', strCountry: 'Mexico' }]);
    expect(fetchMock.mock.calls[0][0]).toBe(
      `${API_BASE}filter.php?i=chicken_breast`,
    );
  });
});

describe('getMealDetails', () => {
  it('resolves null for an empty id without fetching', async () => {
    const fetchMock = installFetch({
      'lookup.php': () => json({ meals: [] }),
    });
    expect(await mealApi.getMealDetails('')).toBeNull();
    expect(await mealApi.getMealDetails('   ')).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('fetches lookup.php for a meal that has no detail data yet', async () => {
    const fetchMock = installFetch({
      'lookup.php': () =>
        json({
          meals: [
            {
              idMeal: '52771',
              strMeal: 'Chicken',
              strInstructions: 'Cook it.',
              strIngredient1: 'Salt',
              strMeasure1: 'to taste',
            },
          ],
        }),
    });
    const meal = await mealApi.getMealDetails('52771');
    expect(meal).toMatchObject({
      idMeal: '52771',
      strMeal: 'Chicken',
      strInstructions: 'Cook it.',
    });
    expect(fetchMock.mock.calls[0][0]).toBe(`${API_BASE}lookup.php?i=52771`);
  });

  it('returns null when the meal does not exist', async () => {
    installFetch({
      'lookup.php': () => json({ meals: [] }),
    });
    expect(await mealApi.getMealDetails('no-such-id')).toBeNull();
  });

  it('returns a null meal record without throwing', async () => {
    installFetch({
      'lookup.php': () => json({ meals: [null] }),
    });
    expect(await mealApi.getMealDetails('52771')).toBeNull();
  });
});

describe('getFeaturedMeals', () => {
  it('returns the latest meals sliced to the limit when they have thumbnails', async () => {
    const latest = Array.from({ length: 30 }, (_, i) => ({
      idMeal: String(i),
      strMeal: `Meal ${i}`,
      strMealThumb: `https://cdn.example.com/${i}.jpg`,
    }));
    installFetch({
      'latest.php': () => json({ meals: latest }),
    });
    const meals = await mealApi.getFeaturedMeals(10);
    expect(meals.length).toBe(10);
    expect(meals[0].strMeal).toBe('Meal 0');
  });

  it('falls back to an alphabetical search when latest returns no thumbnails', async () => {
    const batches = {
      a: [{ idMeal: 'a1', strMeal: 'A Meal', strMealThumb: 'a.jpg' }],
      b: [{ idMeal: 'b1', strMeal: 'B Meal', strMealThumb: 'b.jpg' }],
      c: [],
      d: [],
    };
    installFetch({
      'latest.php': () =>
        json({ meals: [{ idMeal: 'p', strMeal: 'Placeholder' }] }),
      'search.php': (params) => json({ meals: batches[params.f] ?? [] }),
    });
    const meals = await mealApi.getFeaturedMeals(5);
    expect(meals.length).toBeGreaterThan(0);
    expect(meals.every((m) => m.strMealThumb)).toBe(true);
  });

  it('throws when every source returns no meals', async () => {
    installFetch({
      'latest.php': () => json({ meals: [] }),
      'search.php': () => json({ meals: [] }),
    });
    await expect(mealApi.getFeaturedMeals()).rejects.toThrow(
      'No featured meals could be loaded from TheMealDB.',
    );
  });
});

describe('listIngredients and listCategories', () => {
  it('maps entries to names and drops missing ones', async () => {
    installFetch({
      'list.php': (params) => {
        const nameKey = params.i === 'list' ? 'strIngredient' : 'strCategory';
        return json({
          meals: [
            { [nameKey]: 'Salt' },
            {},
            { [nameKey]: 'Pepper' },
            { [nameKey]: null },
          ],
        });
      },
    });
    expect(await mealApi.listIngredients()).toEqual(['Salt', 'Pepper']);
    expect(await mealApi.listCategories()).toEqual(['Salt', 'Pepper']);
  });
});
