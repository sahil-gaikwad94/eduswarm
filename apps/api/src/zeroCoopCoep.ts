/**
 * Zero-COOP/COEP guard (Craft Part 3).
 *
 * Browser Web Workers, CDN-loaded Pyodide/sql.js/esbuild-wasm and OAuth
 * popups keep working only while the API does NOT send cross-origin isolation
 * headers. This middleware strips them from every response and advertises
 * cross-origin readability for the API's own responses.
 */
import type { NextFunction, Request, Response } from 'express';

export function zeroCoopCoep(_req: Request, res: Response, next: NextFunction): void {
  res.removeHeader('Cross-Origin-Opener-Policy');
  res.removeHeader('Cross-Origin-Embedder-Policy');
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  next();
}

/** True when a response carries no COOP/COEP headers. */
export function hasZeroCoopCoep(res: Response): boolean {
  return !res.getHeader('Cross-Origin-Opener-Policy') && !res.getHeader('Cross-Origin-Embedder-Policy');
}
