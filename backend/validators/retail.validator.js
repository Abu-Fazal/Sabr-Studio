import { body, validationResult } from 'express-validator';

const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors: errors.array().map((err) => ({
        field: err.path || err.param,
        message: err.msg,
      })),
    });
  }
  next();
};

const RETAIL_DETAIL_KEYS = [
  'setContent',
  'material',
  'features',
  'fit',
  'threadCount',
  'dimensions',
  'care',
  'shippingWeight',
];

const validateRetailDetails = (val) => {
  if (val === null || val === undefined) return true;
  if (typeof val !== 'object' || Array.isArray(val)) {
    throw new Error('Product detail rows must be an object');
  }
  for (const key of RETAIL_DETAIL_KEYS) {
    if (val[key] === undefined || val[key] === null) continue;
    if (typeof val[key] !== 'string') {
      throw new Error(`Product detail "${key}" must be a string`);
    }
    if (val[key].length > 500) {
      throw new Error(`Product detail "${key}" must be 500 characters or fewer`);
    }
  }
  return true;
};

export const createRetailValidator = [
  body('title')
    .trim()
    .notEmpty()
    .withMessage('Retail product title is required')
    .isLength({ max: 200 }),
  body('price')
    .notEmpty()
    .withMessage('Price is required')
    .isFloat({ min: 0 })
    .withMessage('Price must be a non-negative number'),
  body('compareAtPrice')
    .optional({ values: 'falsy' })
    .isFloat({ min: 0 })
    .withMessage('Compare at price must be a non-negative number'),
  body('cardOfferLabel')
    .optional()
    .isString()
    .isLength({ max: 40 })
    .withMessage('Card offer label must be 40 characters or fewer'),
  body('retailDetails').optional({ nullable: true }).custom(validateRetailDetails),
  body('description')
    .trim()
    .notEmpty()
    .withMessage('Product description is required'),
  body('category')
    .optional()
    .trim()
    .isString(),
  body('availability')
    .optional()
    .isBoolean()
    .withMessage('Availability must be a boolean'),
  body('inStock')
    .optional()
    .isBoolean()
    .withMessage('InStock must be a boolean'),
  body('published')
    .optional()
    .isBoolean()
    .withMessage('Published must be a boolean'),
  body('dimensions')
    .optional()
    .isString(),
  body('materials')
    .optional()
    .isString(),
  body('image')
    .optional()
    .isString(),
  body('images')
    .optional()
    .isArray(),
  handleValidationErrors,
];

export const updateRetailValidator = [
  body('title')
    .optional()
    .trim()
    .notEmpty()
    .isLength({ max: 200 }),
  body('price')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Price must be a non-negative number'),
  body('compareAtPrice')
    .optional({ values: 'falsy' })
    .isFloat({ min: 0 })
    .withMessage('Compare at price must be a non-negative number'),
  body('cardOfferLabel')
    .optional()
    .isString()
    .isLength({ max: 40 })
    .withMessage('Card offer label must be 40 characters or fewer'),
  body('retailDetails').optional({ nullable: true }).custom(validateRetailDetails),
  body('description')
    .optional()
    .trim()
    .notEmpty(),
  body('category')
    .optional()
    .trim()
    .isString(),
  body('availability')
    .optional()
    .isBoolean(),
  body('inStock')
    .optional()
    .isBoolean(),
  body('published')
    .optional()
    .isBoolean(),
  body('dimensions')
    .optional()
    .isString(),
  body('materials')
    .optional()
    .isString(),
  body('image')
    .optional()
    .isString(),
  body('images')
    .optional()
    .isArray(),
  handleValidationErrors,
];
