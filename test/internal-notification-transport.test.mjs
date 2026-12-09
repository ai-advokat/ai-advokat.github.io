import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { dispatchApprovedInternalNotification as dispatch, internalNotificationReadiness } from "../src/internal-notification-transport.js";
const ddl = readFileSync(new URL("../architecture/internal-notification-approval-schema.sql",import.meta.url),"utf8");
function fixture() {
  const db=new DatabaseSync(":memory:"); db.exec(ddl);
  const calls=[];
  const env={INTERNAL_NOTIFICATION_ENABLED:"true",NOTIFICATION_DB:{
    prepare(sql){return {bind(...args){return {
      async first(){return db.prepare(sql).get(...args);},
      async run(){return {meta:{changes:db.prepare(sql).run(...args).changes}};}
    };}};}
  },NOTIFICATION_EMAIL:{async send(message){calls.push(message);return {messageId:"mock-id"};}}};
  function approve(sender="system",now=Date.now(),id=crypto.randomUUID()){
    db.prepare("INSERT INTO internal_notification_approvals(approval_id,sender_id,template_version,approved_by,approved_ms,expires_ms) VALUES(?,?,'1.0.0','operator',?,?)").run(id,sender,now,now+60000);
    return id;
  }
  return {db,env,calls,approve};
}
test("fail closed when disabled, binding absent or approval absent",async()=>{
  const f=fixture(), id=f.approve();
  assert.equal((await dispatch({...f.env,INTERNAL_NOTIFICATION_ENABLED:"false"},id)).state,"disabled");
  assert.equal((await dispatch({...f.env,NOTIFICATION_EMAIL:null},id)).state,"configuration_missing");
  assert.equal((await dispatch(f.env,"invalid")).state,"invalid_approval");
  assert.equal((await dispatch(f.env,crypto.randomUUID())).state,"not_claimed");
  assert.equal(f.calls.length,0);
  assert.equal(internalNotificationReadiness(f.env).dispatch,"locked_no_runtime_entrypoint");
});
test("atomic claim prevents concurrent replay, fixed sender and recipient",async()=>{
  const f=fixture(), id=f.approve("advokat");
  const results=await Promise.all(Array.from({length:10},()=>dispatch(f.env,id)));
  assert.equal(results.filter(x=>x.state==="provider_accepted_not_delivery_verified").length,1);
  assert.equal(f.calls.length,1);
  assert.deepEqual(Object.keys(f.calls[0]).sort(),["from","subject","text","to"]);
  assert.equal(f.calls[0].from,"advokat@notify.aiadvokat16.mk");
  assert.equal(f.calls[0].to,"aiadvokat16@gmail.com");
  assert.equal(f.db.prepare("SELECT state FROM internal_notification_approvals WHERE approval_id=?").get(id).state,"accepted");
});
test("expired and unknown sender fail closed; uncertain provider result never retries",async()=>{
  const f=fixture();
  assert.equal((await dispatch(f.env,f.approve("system",Date.now()-120000))).state,"not_claimed");
  assert.equal((await dispatch(f.env,f.approve("zoran"))).state,"invalid_identity_no_send");
  const id=f.approve();
  f.env.NOTIFICATION_EMAIL.send=async()=>{f.calls.push("attempt");throw Error("network uncertainty");};
  assert.equal((await dispatch(f.env,id)).state,"delivery_uncertain_no_retry");
  assert.equal((await dispatch(f.env,id)).state,"not_claimed");
  assert.equal(f.calls.length,1);
});
test("global UTC daily attempt budget of three across different approved IDs",async()=>{
  const f=fixture();
  const ids=Array.from({length:7},()=>f.approve());
  await Promise.all(ids.map(id=>dispatch(f.env,id)));
  assert.equal(f.calls.length,3);
});
test("missing schema prevents transmission, malformed provider acceptance is uncertain",async()=>{
  const f=fixture(),id=f.approve();
  f.env.NOTIFICATION_EMAIL.send=async()=>{f.calls.push("attempt");return {};};
  assert.equal((await dispatch(f.env,id)).state,"delivery_uncertain_no_retry");
  assert.equal((await dispatch(f.env,id)).state,"not_claimed");
  f.db.exec("DROP TABLE internal_notification_approvals");
  assert.equal((await dispatch(f.env,crypto.randomUUID())).state,"ledger_unavailable_no_send");
  assert.equal(f.calls.length,1);
});
