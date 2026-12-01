// Node-only local wrapper. Dedicated synthetic SQLite database; no network.
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {ConnectedVesselsCore} from './connected-vessels-core.mjs';
export {channelEnvelope} from './connected-vessels-core.mjs';
const APP_ID=1129722418;
const watchConfig=JSON.parse(readFileSync(new URL('../data/mk-current-law-watch-config.json',import.meta.url),'utf8'));
function openStore(path){
  if(typeof path!=='string'||!path)throw Error('invalid local runtime configuration');
  const db=new DatabaseSync(path);
  try{
    db.exec('PRAGMA busy_timeout=5000;');
    const appId=db.prepare('PRAGMA application_id').get().application_id;
    const tables=db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").all();
    if((appId!==0&&appId!==APP_ID)||(appId===0&&tables.length)||tables.some(x=>!x.name.startsWith('cv_')))throw Error('not a dedicated CV2 database');
    db.exec('PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL;');
  }catch(e){db.close();throw e;}
  return {exec:s=>db.exec(s),all:(s,...p)=>db.prepare(s).all(...p),one:(s,...p)=>db.prepare(s).get(...p),run:(s,...p)=>db.prepare(s).run(...p),transaction(fn){db.exec('BEGIN IMMEDIATE');try{const r=fn();db.exec(`PRAGMA application_id=${APP_ID}`);db.exec('COMMIT');return r;}catch(e){db.exec('ROLLBACK');throw e;}},close:()=>db.close()};
}
export class ConnectedVesselsRuntime extends ConnectedVesselsCore{
  constructor({path,...args}={}){const store=openStore(path);try{super({...args,watchConfig,store});}catch(e){store.close();throw e;}}
}
