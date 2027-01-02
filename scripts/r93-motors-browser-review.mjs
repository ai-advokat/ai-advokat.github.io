import assert from 'node:assert/strict';import {createRequire} from 'node:module';import fs from 'node:fs';
const {chromium}=createRequire(import.meta.url)('playwright');const origin=process.env.R93_LOCAL_ORIGIN||'http://127.0.0.1:18793';
assert.match(origin,/^http:\/\/127\.0\.0\.1:\d+$/);const proof=JSON.parse(fs.readFileSync('data/gazette-synthetic-motors-r93.json','utf8'));
const browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_EXECUTABLE||'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
try {const res=[];for(const width of [1200,390]){const page=await browser.newPage({viewport:{width,height:900},acceptDownloads:true});let posts=0,errors=[];
 await page.route('**/*',r=>{if(r.request().method()!=='GET'){posts++;return r.abort()}return r.request().url().startsWith(origin+'/')?r.continue():r.abort()});page.on('pageerror',e=>errors.push(e.message));
 await page.goto(origin+'/sluzben-vesnik/motors/',{waitUntil:'domcontentloaded'});
 assert.equal(await page.locator('article.motor').count(),4);assert.equal(await page.locator('.badge.ok').count(),2);assert.equal(await page.locator('.badge.hold').count(),2);
 assert.match(await page.locator('body').textContent(),/453 локации привремено HOLD/);assert.match(await page.locator('body').textContent(),/972 локации обновени/);
 let horizontal=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2);assert.equal(horizontal,false);
 const [download]=await Promise.all([page.waitForEvent('download'),page.getByRole('link',{name:'Преземи ја доказната JSON снимка'}).click()]);const j=JSON.parse(fs.readFileSync(await download.path(),'utf8'));assert.equal(j.cycle_history.event_sha256,proof.cycle_history.event_sha256);
 assert.equal(posts,0);assert.equal(errors.length,0);res.push({width,four_motors:true,hold_visibility:true,proof_download:true,horizontal_overflow:false,post_requests:0,page_errors:0});await page.close();}
 console.log(JSON.stringify(res,null,2));
}finally{await browser.close()}
