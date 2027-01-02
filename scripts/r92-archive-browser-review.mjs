import assert from 'node:assert/strict';import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');
const origin=process.env.R92_LOCAL_ORIGIN||'http://127.0.0.1:18792';assert.match(origin,/^http:\/\/127\.0\.0\.1:\d+$/);
const browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_EXECUTABLE||'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
try{const result=[];for(const width of [1200,390]){const page=await browser.newPage({viewport:{width,height:900}});let posts=0;
 await page.route('**/*',r=>{if(r.request().method()!=='GET'){posts++;return r.abort()}return r.request().url().startsWith(origin+'/')?r.continue():r.abort()});
 await page.goto(origin+'/sluzben-vesnik/',{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>document.querySelectorAll('#r92ArchiveRows li').length===317);
 await page.fill('#r92ArchiveFilter','317');await page.waitForFunction(()=>document.querySelectorAll('#r92ArchiveRows li').length===1);assert.match(await page.locator('#r92ArchiveRows').textContent(),/317\/2026.*Декември.*не се потврдени/);
 await page.fill('#r92ArchiveFilter','');await page.selectOption('#r92ArchiveMonth','1');await page.waitForFunction(()=>document.querySelectorAll('#r92ArchiveRows li').length===19);
 await page.selectOption('#r92ArchiveMonth','7');await page.fill('#r92ArchiveFilter','151');await page.waitForFunction(()=>document.querySelectorAll('#r92ArchiveRows li').length===1);assert.match(await page.locator('#r92ArchiveRows').textContent(),/доставен PDF кандидат/);
 await page.fill('#r92ArchiveFilter','318');await page.waitForFunction(()=>document.querySelectorAll('#r92ArchiveRows li').length===0);assert.equal(posts,0);
 result.push({width,all317:true,exact317:true,january19:true,source151:true,missing318:true,postRequests:posts});await page.close();}
 console.log(JSON.stringify(result,null,2));
}finally{await browser.close()}
