const { validationResult } = require('express-validator');
const { AppError } = require('../utils/errors');

function validate(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const first = errors.array()[0];
    return next(new AppError(first.msg || 'Validation failed', 400));
  }
  return next();
}

module.exports = validate;
