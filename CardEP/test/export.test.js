'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { studentCsv } = require('../server/services/student-csv');
const { scoreAnswers, sampleItems } = require('../server/services/test-engine');
const { normalizeCoursePayload } = require('../server/services/course-input');
const row = {username:'Ирина',courseName:'Алгебра',progressPercent:50,successPercent:75,attemptsCount:3,completed:false,lastActivity:'2026-12-27T16:00:00+03:00'};
const csv = x => studentCsv([{...row,...x}]).split('\r\n')[1];
test('U01 • Пустая выборка даёт только заголовок',()=>{
    const data=studentCsv([]);
    assert.deepEqual([...Buffer.from(data).slice(0,3)],[239,187,191]);
    assert.equal(data.split('\r\n').length,2);
    assert.equal(data.trim().split(';').length,7);
});
test('U02 • Кириллица, порядок чисел и UTC',()=>{
    assert.equal(csv({}),'"Ирина";"Алгебра";"50";"75";"3";"В процессе";"2026-12-27T13:00:00.000Z"');
});
test('U03 • Вложенные кавычки, разделитель и перевод строки',()=>{
    const text=studentCsv([{...row,courseName:'А; "Б"\r\nВ'}]);
    assert.ok(text.includes('"А; ""Б""\r\nВ"'));
});
test('U04 • Имена с признаками формул остаются текстом',()=>{
    for(const s of ['=1+1','   +2','-1','@имя','\tимя','\rимя','\nимя'])
        assert.ok(studentCsv([{...row,username:s}]).includes('"\''+s+'"'));
});
test('U05 • Нулевые счётчики и отсутствие даты',()=>{
    assert.ok(csv({attemptsCount:0,lastActivity:null,completed:true}).endsWith('"0";"Завершён";""'));
});
test('U06 • Границы строк и отсутствие лишних персональных полей',()=>{
    const text=studentCsv([{...row,email:'hidden@example.test',studentId:'internal'},row]);
    assert.equal(text.split('\r\n').length,4);
    assert.doesNotMatch(text,/hidden|internal/);
});
test('U07 • Отбор не изменяет исходный банк',()=>{
    const a=Object.freeze([1,2,3]);
    assert.deepEqual(sampleItems(a,0),[]);
    assert.deepEqual(sampleItems(a,4).sort(),[1,2,3]);
});
test('U08 • Пропуск, логическое значение и строка не являются номером варианта',()=>{
    const questions=[{id:'x',options:[{isCorrect:true},{isCorrect:false}]}];
    for (const answerIndex of [null,false,'','0',1.5,-1,undefined])
        assert.throws(()=>scoreAnswers(questions,[{questionId:'x',answerIndex}]),/недопустим/);
    assert.equal(scoreAnswers(questions,[{questionId:'x',answerIndex:0}]).correctAnswers,1);
});
test('U09 • Порядок ответов не меняет оценку',()=>{
    const qs=['a','b'].map((id,i)=>({id,options:[{isCorrect:i===0},{isCorrect:i===1}]}));
    assert.equal(scoreAnswers(qs,[{questionId:'b',answerIndex:1},{questionId:'a',answerIndex:0}]).correctAnswers,2);
});
test('U10 • Правильный вариант в редакторе должен быть целым числом',()=>{
    for (const correct of [null,false,'',-1,4,1.5]) {
        const q={question:'Вопрос',options:['а','б','в','г'],correct};
        const card={title:'Тема',theory:'Текст',questions:[q,q]};
        assert.throws(()=>normalizeCoursePayload({name:'Предмет',sections:[{name:'Вводная',cards:[card]}]}),/правильный ответ/);
    }
});
