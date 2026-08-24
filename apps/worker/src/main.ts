import { loadConfig } from '../../../packages/config/src/index.js';

const config = loadConfig(process.env);
console.log(`Worker scaffold ready (${config.nodeEnv})`);
