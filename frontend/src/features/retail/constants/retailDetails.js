export const RETAIL_DETAIL_FIELDS = [
  {
    key: 'setContent',
    label: 'Set content',
    placeholder: 'e.g. 1 Bedsheet & 2 Pillow Covers',
  },
  {
    key: 'material',
    label: 'Material',
    placeholder: 'e.g. 100% Cotton',
  },
  {
    key: 'features',
    label: 'Features',
    placeholder: 'e.g. Shrink resistant, Color-fade resistant',
    fullWidth: true,
  },
  {
    key: 'fit',
    label: 'Fit',
    placeholder: 'e.g. King Fitted',
  },
  {
    key: 'threadCount',
    label: 'Thread count',
    placeholder: 'e.g. 186 TC, Twill weave',
  },
  {
    key: 'dimensions',
    label: 'Dimensions',
    placeholder:
      'e.g. Bedsheet: 1.83m x 1.99m (72” x 78”)\nPillow Cover: 69cm x 46cm (27” x 17”)',
    multiline: true,
    fullWidth: true,
  },
  {
    key: 'care',
    label: 'Care',
    placeholder: 'e.g. Machine washable',
  },
  {
    key: 'shippingWeight',
    label: 'Shipping weight',
    placeholder: 'e.g. 1.2kg',
  },
];

export const createEmptyRetailDetails = () =>
  Object.fromEntries(RETAIL_DETAIL_FIELDS.map(({ key }) => [key, '']));

export const sanitizeRetailDetailsPayload = (details) => {
  const source = details && typeof details === 'object' ? details : {};
  return Object.fromEntries(
    RETAIL_DETAIL_FIELDS.map(({ key }) => [
      key,
      String(source[key] ?? '')
        .replace(/\r\n/g, '\n')
        .trim(),
    ])
  );
};

export const getRetailDetailsForForm = (product) => {
  const hasSavedDetails = Boolean(
    product?.retailDetails && typeof product.retailDetails === 'object'
  );
  const saved = hasSavedDetails ? product.retailDetails : {};
  const hasAnySavedDetail =
    hasSavedDetails &&
    RETAIL_DETAIL_FIELDS.some(({ key }) => String(saved[key] ?? '').trim().length > 0);

  return Object.fromEntries(
    RETAIL_DETAIL_FIELDS.map(({ key }) => {
      let value = String(saved[key] ?? '');
      // Legacy fallback only for older products that have no saved `retailDetails` yet
      if (!hasAnySavedDetail) {
        if (key === 'material' && product?.materials) {
          value = String(product.materials);
        } else if (key === 'dimensions' && product?.dimensions) {
          value = String(product.dimensions);
        }
      }
      return [key, value];
    })
  );
};

export const getVisibleRetailDetailRows = (product) => {
  const hasSavedDetails = Boolean(
    product?.retailDetails && typeof product.retailDetails === 'object'
  );
  const saved = hasSavedDetails ? product.retailDetails : {};
  const hasAnySavedDetail =
    hasSavedDetails &&
    RETAIL_DETAIL_FIELDS.some(({ key }) => String(saved[key] ?? '').trim().length > 0);

  return RETAIL_DETAIL_FIELDS.map(({ key, label }) => {
    let value = String(saved[key] ?? '').trim();
    if (!hasAnySavedDetail) {
      if (key === 'material' && product?.materials) {
        value = String(product.materials).trim();
      } else if (key === 'dimensions' && product?.dimensions) {
        value = String(product.dimensions).trim();
      }
    }
    return { key, label, value };
  }).filter((row) => Boolean(row.value));
};
