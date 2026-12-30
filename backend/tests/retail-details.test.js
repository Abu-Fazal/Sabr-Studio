/**
 * Regression test: dynamic per-product retail detail rows persistence.
 *
 * Ensures every retail product stores and updates its own independent
 * `retailDetails` (Set content, Material, Features, Fit, Thread count,
 * Dimensions, Care, Shipping weight) without shared hardcoded defaults or
 * cross-product leakage, and preserves multiline dimensions.
 *
 * Run with: node backend/tests/retail-details.test.js
 */

import assert from 'node:assert/strict';
import { Retail } from '../models/retail.model.js';
import { retailService } from '../services/retail.service.js';

let passed = 0;
let failed = 0;

const test = async (name, fn) => {
  try {
    await fn();
    passed += 1;
    process.stdout.write(`  PASS  ${name}\n`);
  } catch (err) {
    failed += 1;
    process.stderr.write(`  FAIL  ${name}\n`);
    process.stderr.write(`        ${err.message}\n`);
  }
};

process.stdout.write('\nretail product detail rows persistence\n');

await test('mongoose schema keeps all 8 retailDetails fields including multiline dimensions', () => {
  const doc = new Retail({
    title: 'Magenta Pink Hand Block Print Cotton Bedsheet Set',
    slug: 'magenta-pink-hand-block-print-cotton-bedsheet-set',
    description: 'Hand block printed cotton bedsheet set.',
    price: 2499,
    retailDetails: {
      setContent: '1 Bedsheet & 2 Pillow Covers',
      material: '100% Cotton',
      features: 'Shrink resistant, Color-fade resistant',
      fit: 'King Fitted',
      threadCount: '186 TC, Twill weave',
      dimensions:
        'Bedsheet: 1.83m x 1.99m (72” x 78”)\nPillow Cover: 69cm x 46cm (27” x 17”)',
      care: 'Machine washable',
      shippingWeight: '1.2kg',
    },
  });

  const details = doc.toObject().retailDetails;
  assert.equal(details.setContent, '1 Bedsheet & 2 Pillow Covers');
  assert.equal(details.material, '100% Cotton');
  assert.equal(details.features, 'Shrink resistant, Color-fade resistant');
  assert.equal(details.fit, 'King Fitted');
  assert.equal(details.threadCount, '186 TC, Twill weave');
  assert.equal(
    details.dimensions,
    'Bedsheet: 1.83m x 1.99m (72” x 78”)\nPillow Cover: 69cm x 46cm (27” x 17”)'
  );
  assert.equal(details.care, 'Machine washable');
  assert.equal(details.shippingWeight, '1.2kg');
});

await test('two products keep completely separate retailDetails values by slug', async () => {
  const first = await retailService.createRetailItem({
    title: 'Magenta Pink Hand Block Print Cotton Bedsheet Set',
    category: 'Bedsheets',
    price: 2499,
    description: 'Hand block printed cotton bedsheet set.',
    published: true,
    retailDetails: {
      setContent: '1 Bedsheet & 2 Pillow Covers',
      material: '100% Cotton',
      features: 'Shrink resistant, Color-fade resistant',
      fit: 'King Fitted',
      threadCount: '186 TC, Twill weave',
      dimensions: 'Bedsheet: 1.83m x 1.99m\r\nPillow Cover: 69cm x 46cm',
      care: 'Machine washable',
      shippingWeight: '1.2kg',
    },
  });

  const second = await retailService.createRetailItem({
    title: 'Indigo Block Print Cushion Cover Pair',
    category: 'Cushions',
    price: 1199,
    description: 'Set of two handloom cotton cushion covers.',
    published: true,
    retailDetails: {
      setContent: '2 Cushion Covers',
      material: 'Handloom Slub Cotton',
      features: 'Concealed zip closure',
      fit: '',
      threadCount: '',
      dimensions: '40cm x 40cm (16” x 16”)',
      care: 'Cold gentle wash',
      shippingWeight: '0.4kg',
    },
  });

  const fetchedFirst = await retailService.getPublicRetailBySlug(first.slug);
  const fetchedSecond = await retailService.getPublicRetailBySlug(second.slug);

  assert.equal(fetchedFirst.retailDetails.setContent, '1 Bedsheet & 2 Pillow Covers');
  assert.equal(
    fetchedFirst.retailDetails.dimensions,
    'Bedsheet: 1.83m x 1.99m\nPillow Cover: 69cm x 46cm'
  );
  assert.equal(fetchedSecond.retailDetails.setContent, '2 Cushion Covers');
  assert.equal(fetchedSecond.retailDetails.material, 'Handloom Slub Cotton');
  assert.equal(fetchedSecond.retailDetails.fit, '');
  assert.equal(fetchedSecond.retailDetails.threadCount, '');
  assert.equal(fetchedSecond.retailDetails.shippingWeight, '0.4kg');

  await retailService.deleteRetailItem(first.id);
  await retailService.deleteRetailItem(second.id);
});

await test('editing one product updates its retailDetails and stock toggles do not wipe it', async () => {
  const created = await retailService.createRetailItem({
    title: 'Saffron Cotton Quilt',
    category: 'Quilts',
    price: 4999,
    description: 'Reversible hand-quilted cotton dohars.',
    published: true,
    retailDetails: {
      setContent: '1 King Quilt',
      material: '100% Cotton Voile',
      care: 'Dry clean recommended',
      shippingWeight: '1.8kg',
    },
  });

  const updated = await retailService.updateRetailItem(created.id, {
    retailDetails: {
      setContent: '1 King Quilt & Storage Bag',
      material: 'Organic Cotton Mulmul',
      features: 'Breathable, Hand-stitched',
      fit: 'King (228cm x 274cm)',
      threadCount: '220 TC',
      dimensions: 'Quilt: 2.28m x 2.74m',
      care: 'Gentle machine wash',
      shippingWeight: '2.0kg',
    },
  });

  assert.equal(updated.retailDetails.setContent, '1 King Quilt & Storage Bag');
  assert.equal(updated.retailDetails.threadCount, '220 TC');
  assert.equal(updated.retailDetails.shippingWeight, '2.0kg');

  const toggled = await retailService.updateRetailItem(created.id, {
    inStock: false,
    availability: false,
  });
  assert.equal(toggled.inStock, false);
  assert.equal(toggled.retailDetails.setContent, '1 King Quilt & Storage Bag');
  assert.equal(toggled.retailDetails.material, 'Organic Cotton Mulmul');

  await retailService.deleteRetailItem(created.id);
});

process.stdout.write(`\n${passed} passed, ${failed} failed\n`);
if (failed > 0) process.exit(1);
