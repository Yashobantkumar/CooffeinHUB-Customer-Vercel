import { mkdir, copyFile } from 'node:fs/promises';

// Firebase deploys only functions/. Package the portable contract with it.
const destination = new URL('../functions/shared/', import.meta.url);
await mkdir(destination, { recursive: true });
await copyFile(new URL('../shared/cake-options.js', import.meta.url), new URL('cake-options.js', destination));
