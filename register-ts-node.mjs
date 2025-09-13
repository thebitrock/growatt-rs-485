import { register } from 'node:module';
import { pathToFileURL } from 'node:url';

// Register ts-node's ESM loader for the current project root
register('ts-node/esm', pathToFileURL('./'));
