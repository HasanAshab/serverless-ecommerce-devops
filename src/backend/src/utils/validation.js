/**
 * Create a standardized API error response
 */
function createApiError(code, message, details = null, requestId = null) {
  return {
    error: {
      code,
      message,
      details
    },
    timestamp: new Date().toISOString(),
    requestId: requestId || generateRequestId()
  };
}

/**
 * Generate a unique request ID
 */
function generateRequestId() {
  return `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * Create success API response
 */
function createApiResponse(data, requestId = null) {
  return {
    data,
    success: true,
    timestamp: new Date().toISOString(),
    requestId: requestId || generateRequestId()
  };
}

/**
 * Create error API response
 */
function createErrorResponse(code, message, details = null, requestId = null) {
  return {
    error: createApiError(code, message, details, requestId),
    success: false,
    timestamp: new Date().toISOString(),
    requestId: requestId || generateRequestId()
  };
}

/**
 * Validate request body against a validation function
 */
function validateRequestBody(validationFn, body, requestId = null) {
  try {
    const validation = validationFn(body);
    
    if (!validation.isValid) {
      return {
        error: createErrorResponse(
          'VALIDATION_ERROR',
          validation.errors.join(', '),
          validation.errors,
          requestId
        )
      };
    }
    
    return { data: body };
  } catch (error) {
    return {
      error: createErrorResponse(
        'VALIDATION_ERROR',
        'Invalid request body format',
        error.message,
        requestId
      )
    };
  }
}

/**
 * Validate path parameters
 */
function validatePathParams(params, requiredParams = [], requestId = null) {
  const missing = requiredParams.filter(param => !params[param]);
  
  if (missing.length > 0) {
    return {
      error: createErrorResponse(
        'INVALID_PATH_PARAMS',
        `Missing required path parameters: ${missing.join(', ')}`,
        missing,
        requestId
      )
    };
  }
  
  return { data: params };
}

/**
 * Validate query parameters
 */
function validateQueryParams(params, validParams = {}, requestId = null) {
  const errors = [];
  const validatedParams = {};
  
  Object.keys(params).forEach(key => {
    if (validParams[key]) {
      const validator = validParams[key];
      try {
        validatedParams[key] = validator(params[key]);
      } catch (error) {
        errors.push(`${key}: ${error.message}`);
      }
    }
  });
  
  if (errors.length > 0) {
    return {
      error: createErrorResponse(
        'INVALID_QUERY_PARAMS',
        errors.join(', '),
        errors,
        requestId
      )
    };
  }
  
  return { data: validatedParams };
}

/**
 * Parse and validate JSON body
 */
function parseJsonBody(body, requestId = null) {
  try {
    if (typeof body === 'string') {
      return { data: JSON.parse(body) };
    }
    return { data: body };
  } catch (error) {
    return {
      error: createErrorResponse(
        'INVALID_JSON',
        'Invalid JSON format in request body',
        error.message,
        requestId
      )
    };
  }
}

module.exports = {
  createApiError,
  generateRequestId,
  createApiResponse,
  createErrorResponse,
  validateRequestBody,
  validatePathParams,
  validateQueryParams,
  parseJsonBody
};