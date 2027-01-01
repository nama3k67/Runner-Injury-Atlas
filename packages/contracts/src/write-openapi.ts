/** pnpm openapi: writes the committed copy of the OpenAPI document. */
import { writeFileSync } from 'node:fs';
import { openApiDocument } from './openapi';

writeFileSync(
  new URL('../openapi.json', import.meta.url),
  `${JSON.stringify(openApiDocument(), null, 2)}\n`,
);
