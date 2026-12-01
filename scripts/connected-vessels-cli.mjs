#!/usr/bin/env node
// Explicit local input; never sends or schedules a message.
import {readFileSync} from 'node:fs';
import {queueWatchPacket,planDistribution,healthReport} from './connected-vessels.mjs';
const [mode,path]=process.argv.slice(2);
try {
  if(!['watch','plan','health'].includes(mode)||!path)throw new Error('Usage: node scripts/connected-vessels-cli.mjs watch|plan|health INPUT.json');
  const input=readFileSync(path);
  if(input.length>2*1024*1024)throw new Error('Input exceeds 2 MiB');
  const data=JSON.parse(input.toString('utf8'));
  const result=mode==='watch'?queueWatchPacket(data.packet,data.nowIso):mode==='plan'?planDistribution(data):healthReport(data);
  console.log(JSON.stringify(result,null,2));
} catch(e) {
  console.error('DRY_RUN_INPUT_ERROR: '+String(e.message));
  process.exitCode=2;
}
