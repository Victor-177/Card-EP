'use strict';
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { once } = require('node:events');
const url = new URL(process.env.CARD_EP_TEST_URL || 'about:blank');
if (!['postgres:', 'postgresql:'].includes(url.protocol) || url.hostname !== '127.0.0.1'
    || !/^\/ep_test[a-z0-9_]*$/.test(url.pathname) || url.search || url.hash) {
    throw new Error('Укажите CARD_EP_TEST_URL для отдельной базы ep_test… на 127.0.0.1. См. README.md');
}
Object.assign(process.env,{DATABASE_URL:url.href, NODE_ENV:'test', PGSSLMODE:'disable',
    JWT_SECRET:randomUUID(), ALLOW_IN_MEMORY_FALLBACK:'0'});
const app = require('../server/app');
const db = require('../server/db');
const key = randomUUID().slice(0,8);
const users=[], courses=[];
let server, origin;
async function listen() {
    server = app.listen(0,'127.0.0.1');
    await once(server,'listening');
    origin = 'http://127.0.0.1:'+server.address().port;
    return origin;
}
async function stop() {
    if (!server?.listening) return;
    await new Promise(resolve=>server.close(resolve));
}
async function cleanup() {
    try {
        await stop();
        await db.query('DELETE FROM courses WHERE slug = ANY($1::text[]) AND created_by = ANY($2::uuid[])',[courses,users]);
        await db.query('DELETE FROM users WHERE id = ANY($1::uuid[])',[users]);
    } finally { await db.pool.end(); }
}
async function request(path, token, body, status=200, method=body?'POST':'GET') {
    const res=await fetch(origin+'/api/'+path,{
        method,headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},
        body:body?JSON.stringify(body):undefined
    });
    const text=await res.text();
    assert.equal(res.status,status,method+' '+path+' HTTP '+res.status);
    if(res.headers.get('content-type')?.includes('text/csv')) {
        assert.match(res.headers.get('cache-control'),/no-store/);
        assert.match(res.headers.get('content-disposition'),/attachment/);
        return text;
    }
    const data=JSON.parse(text);
    assert.ok(!data.fallback);
    return data;
}
async function addUser(name,role='student') {
    const username=name+'-'+key;
    const password=randomUUID();
    const r=await request('auth/register',null,{username,password,email:username+'@example.test'},201);
    users.push(r.user.id);
    if(role!=='student') await db.query('UPDATE users SET role=$1 WHERE id=$2',[role,r.user.id]);
    const u=await request('auth/login',null,{login:username,password});
    assert.equal(u.user.role,role);
    return {username,password,token:u.token,id:u.user.id};
}
async function addCourse(teacher, code, title) {
    const slug=code+'-'+key;
    const questions=['два','три','четыре'].map((name,i)=>({
        question:'Как записать число «'+name+'» цифрой?',options:[String(i+2),'7','9','1'],correct:0
    }));
    const cards=['Числа','Повторение'].map((title,i)=>({title,slug:'unit'+i,
        theory:'Два записывают цифрой 2, три — цифрой 3, четыре — цифрой 4.',questionsPerAttempt:2,questions}));
    const body={name:title,slug,category:'Математика',maxAttempts:2,sections:[{name:'Введение',slug:'intro',cards}]};
    courses.push(slug);
    const {course}=await request('courses',teacher.token,body,201);
    assert.equal(course.slug,slug);
    return course;
}
function card(course,i=0) {return {courseId:course.slug,sectionId:'intro',cardId:'unit'+i};}
module.exports={listen,stop,cleanup,request,addUser,addCourse,card,db};
