import {readFileSync,statSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {runFourProcesses} from '../src/r77-four-processes.js';
try{
  const [file,...extra]=process.argv.slice(2);
  if(!file||extra.length||!statSync(file).isFile()||statSync(file).size>3*1024*1024)throw Error('input');
  const raw=readFileSync(file);
  if(raw.length>3*1024*1024)throw Error('size');
  const report=runFourProcesses(JSON.parse(raw.toString('utf8')));
  console.log(JSON.stringify({...report,inputSha256:createHash('sha256').update(raw).digest('hex')},null,2));
  // Successful preparation does not approve legal use.
}catch{console.error('R77 rejected input; no legal work product released.');process.exitCode=2;}
