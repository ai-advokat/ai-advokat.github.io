#!/usr/bin/env node
// Synthetic-only operator CLI. The local process owner controls both roles.
// Never pass real client data, external tokens, or a production database.
import {ConnectedVesselsRuntime} from './connected-vessels-runtime.mjs';
import {readFileSync,lstatSync,existsSync} from 'node:fs';
import {basename,resolve} from 'node:path';
const [mode,db,arg]=process.argv.slice(2);
const read=path=>{const s=lstatSync(path);if(!s.isFile()||s.isSymbolicLink()||s.size>2*1024*1024)throw Error('bounded ordinary JSON fixture required');return JSON.parse(readFileSync(path,'utf8'));};
const editor=process.env.CV2_EDITOR_TOKEN,operator=process.env.CV2_OPERATOR_TOKEN;
const output=x=>console.log(JSON.stringify(x,null,2));
let rt;
try{
  if(!db||!/^cv2-[a-zA-Z0-9_-]+\.sqlite$/.test(basename(db)))throw Error('use a dedicated cv2-NAME.sqlite local database');
  if(existsSync(db)&&!lstatSync(db).isFile())throw Error('ordinary local database required');
  process.umask(0o077);
  rt=new ConnectedVesselsRuntime({path:resolve(db),actors:{editor,operator}});
  const commands={status:()=>rt.status(operator),inspect:()=>rt.inspect(operator),submit:()=>rt.submit(editor,read(arg)),approve:()=>rt.approve(editor,read(arg)),revoke:()=>rt.revoke(editor,arg),consent:()=>rt.setConsent(operator,read(arg)),transport:()=>{const a=read(arg);return rt.setTransport(operator,a.channel,a.state);},watch:()=>{const a=read(arg);return rt.ingestWatch(operator,a.packet,{snapshot:a.snapshot});},enable:()=>rt.setEnabled(operator,true),disable:()=>rt.setEnabled(operator,false),tick:()=>rt.tick(operator),reconcile:()=>rt.reconcile(operator,read(arg))};
  if(mode==='run'){
    // A fixture directory can receive local JSON files from a separately
    // authorised collector. No outbound network calls are performed here.
    if(!arg||!lstatSync(arg).isDirectory())throw Error('local synthetic fixture directory required');
    const pollWatch=()=>{const p=resolve(arg,'watch.json');return existsSync(p)?read(p):null;};
    const pollChannels=()=>{const p=resolve(arg,'channels.json');return existsSync(p)?read(p):[];};
    output({mode:'SIMULATION_ONLY',startup:rt.scheduledCycle(operator,{pollWatch,pollChannels}),scheduler:rt.start(operator,{pollWatch,pollChannels,onError:()=>console.error('LOCAL_SCHEDULER_HELD')})});
    const close=()=>{rt.close();process.exit(0);};process.once('SIGINT',close);process.once('SIGTERM',close);
  }else{if(!Object.hasOwn(commands,mode))throw Error('commands: status inspect submit approve revoke consent transport watch enable disable tick reconcile run');output(commands[mode]()??{ok:true,mode:'SIMULATION_ONLY',externalDelivery:false});rt.close();}
}catch(e){rt?.close();console.error('CV2_LOCAL_ERROR: '+e.message);process.exitCode=2;}
