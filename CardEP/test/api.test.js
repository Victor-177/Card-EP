'use strict';
const { test,before,after } = require('node:test');
const assert=require('node:assert/strict');
const {listen,stop,cleanup,request:r,addUser,addCourse,card,db}=require('./fixture');
let a,b,s,admin,x,y;
const csv='teacher/students.csv';
const start=(course,i)=>r('tests/start',s.token,card(course,i)).then(d=>d.attempt);
const body=(attempt,index)=>({attemptId:attempt.attemptId,answers:attempt.questions.map((q,i)=>({
    questionId:q.id,answerIndex:Array.isArray(index)?index[i]:index
}))});
const submit=(q,index,status=200)=>r('progress/test',s.token,body(q,index),status).then(d=>d.cardProgress);
const stats=async user=>(await r('teacher/students',user.token)).students.filter(row=>row.studentId===s.id);
before(async()=>{
    await listen();
    a=await addUser('teacherA','teacher');
    b=await addUser('teacherB','teacher');
    admin=await addUser('examiner','admin');
    s=await addUser('Алёна');
    x=await addCourse(a,'numbers','Числа; "практика"');
    y=await addCourse(b,'other','Второй курс');
});
after(cleanup);
test('A01 • Соединение с PostgreSQL и название службы',async()=>{
    const health=await r('health');
    assert.equal(health.database,'connected');
    assert.equal(health.service,'Card EP API');
});
test('A02 • Вход с ошибкой и идентификация ученика',async()=>{
    await r('auth/login',null,{login:s.username,password:'wrong'},401);
    assert.equal((await r('auth/me',s.token)).user.id,s.id);
});
test('A03 • Для гостя 401, для ученика 403',async()=>{
    for (const endpoint of [csv,'teacher/students']) {
        await r(endpoint,null,null,401);
        await r(endpoint,s.token,null,403);
    }
});
test('A04 • Пустой CSV и повтор параметра',async()=>{
    const text=await r(csv,a.token);
    assert.equal(text.trim().split('\r\n').length,1);
    await r(csv+'?course=a&course=b',a.token,null,400);
});
test('A05 • Редактор своего курса и закрытая чужая запись',async()=>{
    await r('teacher/courses/'+x.slug,b.token,null,404);
    const {course}=await r('teacher/courses/'+x.slug,a.token);
    assert.equal(course.sections[0].cards.length,2);
    assert.equal(course.sections[0].cards[0].questions[0].correct,0);
    const publicCourse=(await r('courses/'+x.slug)).course;
    assert.ok(!('correct' in publicCourse.sections[0].cards[0].questions[0]));
});
test('A06 • Два вопроса из трёх и продолжение активной попытки',async()=>{
    const q=await start(x), same=await start(x);
    assert.equal(q.attemptId,same.attemptId);
    assert.deepEqual(q.questions,same.questions);
    assert.equal(q.questions.length,2);
    assert.equal(new Set(q.questions.map(item=>item.id)).size,2);
    assert.doesNotMatch(JSON.stringify(q.questions),/"(correct|isCorrect|correctIndex)":/);
    await submit(q,null,400);
    const good=await submit(q,0);
    assert.equal(good.correctAnswers,2);
    assert.ok(good.completed);
    await submit(q,0,409);
});
test('A07 • Один успех и один частичный результат дают 50% и 75%',async()=>{
    const q=await start(x,1);
    const attempt=await r('progress/test',s.token,{...body(q,[0,1]),correctAnswers:2});
    assert.equal(attempt.cardProgress.correctAnswers,1);
    const [row]=await stats(a);
    assert.deepEqual([row.progressPercent,row.successPercent,row.attemptsCount,row.completed],[50,75,2,false]);
    const file=await r(csv+'?course='+x.slug,a.token);
    assert.ok(file.includes('"Числа; ""практика""";"50";"75";"2";"В процессе"'));
    assert.ok(!file.includes('@example.test'));
    const {rows}=await db.query('SELECT SUM(correct_answers)::int AS n, SUM(total_questions)::int AS d FROM card_progress WHERE user_id=$1',[s.id]);
    assert.deepEqual(rows[0],{n:3,d:4});
});
test('A08 • Ограничение преподавателя и общая выборка администратора',async()=>{
    await submit(await start(y),0);
    assert.deepEqual((await stats(a)).map(v=>v.courseSlug),[x.slug]);
    assert.deepEqual((await stats(b)).map(v=>v.courseSlug),[y.slug]);
    assert.equal((await stats(admin)).length,2);
    assert.equal((await r(csv+'?course='+y.slug,a.token)).trim().split('\n').length,1);
    assert.equal((await r(csv,admin.token)).split(s.username).length-1,2);
});
test('A09 • Правка описания сохраняет прогресс',async()=>{
    await r('teacher/courses/'+x.slug,a.token,{...x,description:'Новая редакция'},200,'PUT');
    assert.equal((await stats(a))[0].progressPercent,50);
});
test('A10 • Повторный запуск HTTP и новый вход сохраняют результат',async()=>{
    await stop(); await listen();
    const u=await r('auth/login',null,{login:s.username,password:s.password});
    const progress=(await r('progress',u.token)).progress;
    assert.equal(progress[x.slug].completedCards,1);
    assert.equal((await stats(a))[0].successPercent,75);
});
test('A11 • Повторная отправка одновременно даёт 200 и 409',async()=>{
    const q=await start(y,1);
    const both=await Promise.allSettled([submit(q,0),submit(q,0)]);
    assert.equal(both.filter(v=>v.status==='fulfilled').length,1);
    assert.match(both.find(v=>v.status==='rejected').reason.message,/HTTP 409/);
    const [row]=await stats(b);
    assert.ok(row.completed);
    assert.equal(row.attemptsCount,2);
});
test('A12 • Вторая неудача сбрасывает только выбранный курс',async()=>{
    const bad=await submit(await start(x,1),1);
    assert.ok(bad.courseReset);
    const [row]=await stats(a);
    assert.deepEqual([row.progressPercent,row.successPercent,row.attemptsCount],[0,0,3]);
    assert.equal((await stats(b))[0].progressPercent,100);
});
test('A13 • Изменение вопроса снимает результат только одной карточки',async()=>{
    const edit=(await r('teacher/courses/'+y.slug,b.token)).course;
    edit.sections[0].cards[1].questions[0].question='Как записать два?';
    await r('teacher/courses/'+y.slug,b.token,edit,200,'PUT');
    assert.equal((await stats(b))[0].progressPercent,50);
});
test('A14 • Удаление и отзыв роли действуют сразу',async()=>{
    await r('teacher/courses/'+x.slug,a.token,null,200,'DELETE');
    assert.equal((await stats(a)).length,0);
    await r('admin/users/'+a.id+'/role',admin.token,{role:'student'},200,'PATCH');
    await r(csv,a.token,null,403);
});

test('A15 • Вход с кириллицей, буквой ё и разным регистром',async()=>{
    for (const login of [s.username,s.username.toLowerCase(),s.username.toUpperCase()]) {
        const auth=await r('auth/login',null,{login,password:s.password});
        assert.equal(auth.user.id,s.id);
    }
});

test('A16 • Просроченная попытка не даёт результата', async () => {
    const q = await start(y, 1);
    await db.query("UPDATE test_sessions SET expires_at = NOW() - INTERVAL '1 minute' WHERE id = $1", [q.attemptId]);
    await submit(q, 0, 410);
    const { rows } = await db.query('SELECT COUNT(*)::int AS n FROM test_attempts WHERE test_session_id = $1', [q.attemptId]);
    assert.equal(rows[0].n, 0);
    assert.notEqual((await start(y, 1)).attemptId, q.attemptId);
});

test('A17 • Просмотр и разное число вопросов в карточках', async () => {
    const z = await addCourse(b, 'weights', 'Разные веса');
    const edit = (await r('teacher/courses/' + z.slug, b.token)).course;
    edit.sections[0].cards[0].questionsPerAttempt = 1;
    await r('teacher/courses/' + z.slug, b.token, edit, 200, 'PUT');
    const totals = async () => {
        const row = (await stats(b)).find(v => v.courseSlug === z.slug);
        return [row.progressPercent, row.successPercent, row.attemptsCount];
    };
    await r('progress/view', s.token, card(z));
    assert.deepEqual(await totals(), [0, 0, 0]);
    await submit(await start(z), 0);
    await submit(await start(z, 1), [0, 1]);
    assert.deepEqual(await totals(), [50, 67, 2]);
    assert.ok((await r(csv+'?course='+z.slug, b.token)).includes('"Разные веса";"50";"67";"2"'));
});
