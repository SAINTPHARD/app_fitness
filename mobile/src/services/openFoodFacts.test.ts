import { parseOpenFoodFactsResponse } from './openFoodFacts';

describe('Open Food Facts food parser', () => {
  it('normalizes names, brands, and nutrients per 100 g', () => {
    expect(parseOpenFoodFactsResponse({ products: [{
      code: '7890001',
      product_name: 'Leite integral',
      brands: 'Marca A, Marca B',
      nutriments: {
        'energy-kcal_100g': 61,
        proteins_100g: 3.2,
        carbohydrates_100g: 4.7,
        fat_100g: 3.3,
      },
    }] })).toEqual([{
      id: '7890001',
      nome: 'Leite integral (Marca A)',
      caloriasPor100g: 61,
      proteinasPor100g: 3.2,
      carboidratosPor100g: 4.7,
      gordurasPor100g: 3.3,
    }]);
  });

  it('uses the Portuguese product name and accepts numeric strings', () => {
    const [food] = parseOpenFoodFactsResponse({ products: [{
      product_name: 'Whole milk',
      product_name_pt: 'Leite integral',
      nutriments: { 'energy-kcal_100g': '61', proteins_100g: '3.2' },
    }] });

    expect(food).toMatchObject({ nome: 'Leite integral', caloriasPor100g: 61, proteinasPor100g: 3.2 });
  });

  it('ignores empty and non-caloric product entries', () => {
    expect(parseOpenFoodFactsResponse({ products: [
      { product_name: '', nutriments: { 'energy-kcal_100g': 15 } },
      { product_name: 'Água', nutriments: { 'energy-kcal_100g': 0 } },
    ] })).toEqual([]);
  });

  it('returns an empty list for an unexpected response shape', () => {
    expect(parseOpenFoodFactsResponse({ products: 'not-an-array' })).toEqual([]);
  });
});
