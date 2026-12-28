'use strict';
const { test, before, after }=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs/promises');
const {chromium}=require('playwright');
const {listen,cleanup,addUser,addCourse,db,request}=require('./fixture');
let browser,origin,teacher,course,other;
const shots=process.env.EP_SHOTS;
before(async()=>{
    origin=await listen();
    browser=await chromium.launch({channel:process.env.EP_BROWSER || 'chrome',headless:true,
        args:['--disable-background-networking','--no-first-run','--disable-sync','--disable-component-update','--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']});
    console.log('Chrome',browser.version());
    teacher=await addUser('Педагог','teacher');
    course=await addCourse(teacher,'primary','Числа и цифры');
    other=await addCourse(teacher,'empty','Самостоятельная работа');
});
after(async()=>{try{await browser?.close()}finally{await cleanup()}});
async function pageFor(size,user,errors) {
    const ctx=await browser.newContext({viewport:size,acceptDownloads:true,locale:'ru-RU',timezoneId:'Europe/Moscow',serviceWorkers:'block'});
    await ctx.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
    const page=await ctx.newPage();
    page.setDefaultTimeout(20000);
    page.on('pageerror',err=>errors.push(err.message));
    page.on('console',m=>{if (m.type()==='error') errors.push(m.text())});
    page.on('dialog',d=>d.accept());
    await page.goto(origin+'/pages/login.html');
    await page.fill('#login',user.username);await page.fill('#password',user.password);
    await page.click('.btn-login');await page.waitForURL('**/dashboard.html');
    return page;
}
async function checkPage(page,name,size,selector){
    assert.match(await page.title(),/Card EP/);
    const width=await page.evaluate(()=>document.documentElement.scrollWidth);
    if(shots)await (selector?page.locator(selector):page).screenshot({path:path.join(shots,name+size.width+'.png'),animations:'disabled'});
    assert.ok(width<=size.width,name+' '+width+' > '+size.width);
}
for (const size of [{width:1366,height:900},{width:390,height:844}]) {
    test('B'+size.width+' • Вход, прохождение, фильтр и файл CSV', {timeout:105000}, async t=>{
        const errors=[];
        const student=await addUser(size.width===390?'Ольга':'Илья');
        const p=await pageFor(size,student,errors);
        t.after(()=>p.context().close());
        for(let i=0;i<2;i++){
            await p.goto(origin+'/pages/card-view.html?course='+course.slug+'&section=intro&card=unit'+i);
            await p.waitForFunction(()=>document.getElementById('course-link').textContent.includes('Числа и цифры'));
            await p.click('.btn-test');
            await p.waitForSelector('.question-item');
            assert.equal(await p.locator('.question-item').count(),2);
            assert.ok(await p.isDisabled('#btn-submit'));
            await p.locator('.question-item').nth(0).locator('.option-label').first().click();
            assert.ok(await p.isDisabled('#btn-submit'));
            await p.locator('.question-item').nth(1).locator('.option-label').nth(i).click();
            if(!i) await checkPage(p,'questions',size);
            await p.click('#btn-submit');
            await p.waitForSelector('#test-results');
            await checkPage(p,'result',size,'#test-results');
        }
        const q=await pageFor(size,teacher,errors);
        t.after(()=>q.context().close());
        await q.goto(origin+'/pages/teacher.html');
        await q.waitForSelector('#export-stats:enabled');
        await q.selectOption('#course-filter',other.slug);
        assert.ok(await q.isDisabled('#export-stats'));
        assert.match(await q.innerText('#export-state'),/0$/);
        await q.selectOption('#course-filter',course.slug);
        const card=q.locator('#teacher-students .entity-row').filter({hasText:student.username});
        const summary=await card.innerText();
        assert.match(summary,/50% курса/);assert.match(summary,/75%/);assert.match(summary,/попыток: 2/);
        await checkPage(q,'report',size,'.dashboard-section');
        if(shots)await q.screenshot({path:path.join(shots,'teacher'+size.width+'.png'),fullPage:true});
        const [download]=await Promise.all([q.waitForEvent('download'),q.click('#export-stats')]);
        assert.equal(download.suggestedFilename(),'CardEP-students.csv');
        const buf=await fs.readFile(await download.path());
        assert.deepEqual([...buf.slice(0,3)],[239,187,191]);
        const text=buf.toString('utf8');
        assert.ok(text.includes('"'+student.username+'";"Числа и цифры";"50";"75";"2";"В процессе"'));
        assert.ok(!text.includes(other.name));
        const stats=(await request('teacher/students',teacher.token)).students;
        const stat=stats.find(a=>a.studentId===student.id&&a.courseSlug===course.slug);
        const r=await db.query('SELECT COUNT(*) FILTER(WHERE completed)::int AS done,SUM(correct_answers)::int AS right_count,SUM(total_questions)::int AS total FROM card_progress WHERE user_id=$1',[student.id]);
        assert.deepEqual(r.rows[0],{done:1,right_count:3,total:4});
        assert.deepEqual([stat.progressPercent,stat.successPercent,stat.attemptsCount],[50,75,2]);
        assert.ok(text.includes(new Date(stat.lastActivity).toISOString()));
        assert.equal(text.trim().split('\r\n').length,stats.length+1);
        if(shots) await fs.writeFile(path.join(shots,'report'+size.width+'.csv'),buf);
        console.log('CSV',size.width,stats.length,buf.length,'bytes',summary.includes('75%'),'errors',errors.length);
        assert.deepEqual(errors,[]);
    });
}
