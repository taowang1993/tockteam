import { registerHooks } from 'node:module';import {execFileSync} from 'node:child_process';
const baseline=execFileSync('git',['show','7194fe428cca20784f5ed1f8f443341cfe57d628:src/main.ts'],{encoding:'utf8',maxBuffer:10*1024*1024});
const anchor="readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8')";
registerHooks({load(url,context,next){const result=next(url,context);if(!url.endsWith('/tests/launcher-integration.test.ts'))return result;const source=String(result.source);if(source.split(anchor).length!==2)throw Error('Baseline anchor changed');return {...result,source:source.replace(anchor,JSON.stringify(baseline))};}});
