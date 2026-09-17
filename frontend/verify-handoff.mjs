import { chromium } from 'playwright';
const TOKEN = process.env.TOKEN;
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ viewport:{width:390,height:844}, deviceScaleFactor:3, isMobile:true, hasTouch:true,
  userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.0 Mobile/15E148 Safari/604.1' });
await context.route('https://chatcrmtest.hokoriam.com/api/**', async (route) => {
  const req = route.request();
  const url = req.url().replace('https://chatcrmtest.hokoriam.com/api','http://127.0.0.1:8000');
  const headers={...req.headers()}; delete headers.host; delete headers['content-length'];
  try { const resp=await context.request.fetch(url,{method:req.method(),headers,data:req.postData()??undefined});
    await route.fulfill({status:resp.status(),headers:resp.headers(),body:await resp.body()});
  } catch(e){ await route.abort(); }
});
const page = await context.newPage();
await page.addInitScript(([t])=>{localStorage.setItem('chatcrm_token',t);localStorage.setItem('chatcrm_role','business');},[TOKEN]);
await page.goto('http://localhost:3000/quotations',{waitUntil:'networkidle',timeout:90000});
await page.waitForTimeout(3000);
await page.locator('div.md\\:hidden.flex.flex-col.gap-3 > div').first().click();
await page.waitForTimeout(700);
console.log('before: sheets=',await page.locator('[data-slot="sheet-content"]').count(),'bodyHasClass=',await page.evaluate(()=>document.body.classList.contains('sheet-handoff')));
await page.getByRole('button',{name:'View quotation'}).click();
await page.waitForTimeout(90);
const mid = await page.evaluate(()=>{
  const ov=document.querySelector('[data-slot="sheet-overlay"]');
  const ct=document.querySelector('[data-slot="sheet-content"]');
  if(!ct) return {missing:true};
  return {
    bodyHasClass: document.body.classList.contains('sheet-handoff'),
    overlayAnim: ov?getComputedStyle(ov).animationName:null,
    contentAnim: getComputedStyle(ct).animationName,
    contentOpacity: getComputedStyle(ct).opacity,
    contentPE: getComputedStyle(ct).pointerEvents,
    dialogs: document.querySelectorAll('[data-slot="dialog-content"]').length,
    diaAnim: (document.querySelector('[data-slot="dialog-content"]')?getComputedStyle(document.querySelector('[data-slot="dialog-content"]')).animationName:null),
  };
});
console.log('mid @90ms:', JSON.stringify(mid));
await page.waitForTimeout(800);
console.log('after: sheets=',await page.locator('[data-slot="sheet-content"]').count(),'dialogs=',await page.locator('[data-slot="dialog-content"]').count(),'bodyHasClass=',await page.evaluate(()=>document.body.classList.contains('sheet-handoff')));
await browser.close();
