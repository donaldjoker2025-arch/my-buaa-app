/* global document, innerWidth, window */
import { chromium } from 'playwright-core';
import { preview } from 'vite';
import process from 'node:process';
import directory from '../src/officialDirectory.json' with { type: 'json' };
import assert from 'node:assert/strict';
const errors = [];
const server = await preview({ preview: { host: '127.0.0.1', port: 0, open: false } });
let browser;
try {
 browser = await chromium.launch({ channel: process.env.BUAA_BROWSER_CHANNEL || undefined, headless: true });
 for(const width of [390,1366,320,768]) {
  const page = await browser.newPage({viewport:{width,height:860},reducedMotion:'reduce'});
  page.setDefaultTimeout(3500);
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',r=>r.request().url().startsWith('http://127.0.0.1')?r.continue():r.fulfill({status:403,contentType:'application/json',body:'{}'}));
  const q=s=>page.locator(s);
  const click=async s=>page.getByRole('button',{name:s,exact:true}).first().click();
  const check=async name=>{
   await page.waitForTimeout(120);
   const over=await page.evaluate(()=>[document.documentElement.scrollWidth,...[...document.querySelectorAll('button, input, select,textarea,h1,h2,h3,p,.chip')].filter(e=> !e.closest('nav') && (e.getBoundingClientRect().right>innerWidth+1 || e.scrollWidth >e.clientWidth+3 && e.clientWidth && e.tagName!=='TEXTAREA')).slice(0,6).map(e=>e.className+':'+e.textContent.slice(0,12)+':'+e.getBoundingClientRect().right)]);
   assert.deepEqual(over, [width], width + ' px overflow in ' + name);
  };
  await page.goto(server.resolvedUrls.local[0]); await q('h1').waitFor();
   const count=await q('.supervisor-card').count(); assert.equal(count,Object.keys(directory.teachers).length);
  assert.equal(await q('nav button').count(),7);
  await page.getByLabel('同时显示历史记录').check();assert.ok(await q('.supervisor-card').count()>count);
  await page.getByLabel('同时显示历史记录').uncheck();assert.equal(await q('.supervisor-card').count(),count);
  await q('.index-overview summary').click(); await page.getByText(/访问量暂不可用/).waitFor(); await q('.index-overview summary').click();
  await click('赞助'); await q('dialog').waitFor(); await q('dialog img').evaluateAll(els=>Promise.all(els.map(e=>e.decode())));await page.keyboard.press('Escape');await q('dialog').waitFor({state:'hidden'});
  const input=q('.field--search input');await input.fill('zzzzzzzz'); await click('查看全部导师');await input.fill('陈建安 生物力学');assert.equal(await q('.supervisor-card').count(),1);
  await q('.supervisor-card__summary').click();await click('补充信息'); await q('.community-form textarea').fill('仅用于本地回归测试的补充内容，请勿上传');await click('加入待审核'); await check('detail');await click('查看学术成果');await q('.academic-list li').first().waitFor();await check('academic');
  assert.match(await q('.academic-mentor-filter').innerText(),/陈建安/);
  await page.getByRole('button',{name:/^陈建安 生物与医学工程学院$/}).first().click();await q('.supervisor-card__detail').waitFor();
  await page.route('**/academic-works.json',r=>r.fulfill({status:503,body:''}),{times:1});
  await click('学术成果');await page.getByText('成果索引暂时无法加载。').waitFor();await click('重新加载');await q('.academic-list li').first().waitFor();
  await page.getByLabel('成果类型').selectOption('patent');assert.match(await q('.academic-list li').first().innerText(),/专利/);
  await page.getByLabel('学院').selectOption('生物与医学工程学院');await page.getByLabel('年份').selectOption('2026');
  await page.getByPlaceholder('姓名、研究主题、DOI 或专利号').fill('无效检索zzz');await page.getByText('没有符合条件的线索').waitFor();await click('清除筛选');
  assert.equal(await q('.academic-list li').count(),24);await page.getByRole('button',{name:/再显示/}).click();assert.equal(await q('.academic-list li').count(),48);
  await click('星云图谱');await q('.galaxy-key').waitFor();await check('galaxy');await q('.galaxy-search input').fill('生物力学');await q('.galaxy-topics button').first().click();await q('.galaxy-mentors button').first().click();await q('.supervisor-card__detail').waitFor();
  await click('匹配测试');await q('.rmti-option-card').first().waitFor();await check('quiz');await q('.rmti-option-card').first().click();await click('上一题');
  for(let i=0;i<6;i++)await q('.rmti-option-card').first().click();await check('result');const result=await q('.quiz-mentor-list strong').allInnerTexts();assert.equal(result.length,6);
  await click('查看导师资料');await q('.supervisor-card__detail').waitFor();
  await click('择导实验室');await click('只看有公开邮箱');await q('.topic-heatmap button').first().click();await click('加入对比台');await click('加入待联系');await check('lab');
  await click('培养方向');await check('directions');await q('.mentor-pill').first().click();await q('.supervisor-card__detail').waitFor();
  await page.reload();await click('来源与反馈');await check('sources');assert.match(await q('.review-export').inputValue(),/仅用于本地/);
  await page.getByRole('link',{name:/GitHub 提意见/}).waitFor();await check('feedback');await click('匹配测试');await q('.quiz-mentor-list').waitFor();assert.deepEqual(await q('.quiz-mentor-list strong').allInnerTexts(),result);await click('重新作答');
  await click('择导实验室');await page.getByText('移出对比台',{exact:true}).first().waitFor();await page.getByText('移出待联系',{exact:true}).first().waitFor();
  const values=await page.evaluate(()=>Object.fromEntries(Object.keys(localStorage).map(k=>[k,JSON.parse(localStorage[k])])));
  assert.equal(values['buaa-mentor-lab-profile'].requireEmail,true);assert.equal(values['buaa-mentor-lab-compare'].length,1);assert.equal(values['buaa-mentor-lab-shortlist'].length,1);assert.deepEqual(values.bmeti_answers,{});
  await page.addInitScript(()=>{Object.defineProperty(window,'localStorage',{get(){throw new Error('blocked')}})});await page.reload();await click('匹配测试');await q('.rmti-option-card').first().click();await page.getByText(/进度无法保存/).waitFor();
  await click('择导实验室');await q('.topic-heatmap button').first().click();await q('[role=alert]').waitFor();
  await page.close();console.log(width,'OK');
 }
assert.deepEqual(errors,[]);
} finally { console.log('page errors',errors); await browser?.close(); await server.close(); }
