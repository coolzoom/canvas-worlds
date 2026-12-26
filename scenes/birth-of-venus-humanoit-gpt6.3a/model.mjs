import {fileURLToPath} from 'node:url';
export const original=fileURLToPath(new URL('../birth-of-venus-gpt6.3a/',import.meta.url));
const cwd=process.cwd();
process.chdir(original);
export const {model}=await import('../birth-of-venus-gpt6.3a/ensemble/pack.mjs');
process.chdir(cwd);
