// Vercel serverless entry: every /api/* request is rewritten here (see vercel.json).
import { handle } from '../lib/handler.js';

export default function handler(req, res) {
  const url = new URL(req.url, 'http://localhost');
  // After the rewrite the original sub-path arrives as ?path=...; fall back to the URL itself just in case.
  const sub = url.searchParams.get('path');
  const pathname = sub != null ? '/api/' + sub : url.pathname;
  url.searchParams.delete('path');
  return handle(req, res, pathname, url.searchParams);
}
