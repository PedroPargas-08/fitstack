import { describe, expect, it } from 'vitest';
import { parseOffProduct, validBarcode } from './off';

describe('código de barras e Open Food Facts', () => {
  it('valida dígito verificador', () => {
    expect(validBarcode('7891000100103')).toBe(true);
    expect(validBarcode('7891000100104')).toBe(false);
    expect(validBarcode('96385074')).toBe(true);
    expect(validBarcode('abc')).toBe(false);
  });
  it('produto encontrado vira candidato; ausentes ficam null e listados', () => {
    const c = parseOffProduct(
      { status: 1, product: { product_name: 'Aveia em flocos', brands: 'Marca X, Y', nutriments: { 'energy-kcal_100g': 394, proteins_100g: '13,9', fat_100g: 8.5 }, product_quantity: '500', product_quantity_unit: 'g' } },
      '7891000100103',
    )!;
    expect(c.food.nome).toBe('Aveia em flocos');
    expect(c.food.proteina).toBe(13.9);
    expect(c.food.carboidrato).toBeNull();
    expect(c.faltantes).toEqual(['carboidrato']);
    expect(c.quantidade).toEqual({ valor: 500, unidade: 'g' });
    expect(c.marca).toBe('Marca X');
    expect(c.food.fonte).toContain('Open Food Facts');
  });
  it('não encontrado, sem nome ou valores absurdos', () => {
    expect(parseOffProduct({ status: 0 }, '7891000100103')).toBeNull();
    expect(parseOffProduct({ status: 1, product: { product_name: '' } }, '7891000100103')).toBeNull();
    const c = parseOffProduct({ status: 1, product: { product_name: 'X', nutriments: { proteins_100g: 250, 'energy-kcal_100g': -5 } } }, '7891000100103')!;
    expect([c.food.proteina, c.food.kcal]).toEqual([null, null]);
  });
});
