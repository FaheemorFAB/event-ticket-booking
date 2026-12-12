import type { NextFunction, Request, Response } from 'express';
import type { ZodTypeAny } from 'zod';

/**
 * Validates and sanitizes request bodies against a Zod schema before reaching route handlers.
 */
export function validateBody(schema: ZodTypeAny) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    req.body = schema.parse(req.body);
    next();
  };
}

/**
 * Validates URL route parameters and stores parsed output on req.validatedParams.
 */
export function validateParams(schema: ZodTypeAny) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    req.validatedParams = schema.parse(req.params);
    next();
  };
}

/**
 * Validates URL query strings and stores parsed output on req.validatedQuery
 * (avoiding Express 5 read-only req.query getter reassignment).
 */
export function validateQuery(schema: ZodTypeAny) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    req.validatedQuery = schema.parse(req.query);
    next();
  };
}
