const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizeCoursePayload } = require('../server/services/course-input');

function validPayload() {
    return {
        name: 'Курс',
        slug: 'course',
        category: 'Тест',
        maxAttempts: 3,
        sections: [{
            name: 'Раздел',
            cards: [{
                title: 'Карточка',
                theory: 'Теория',
                questionsPerAttempt: 2,
                questions: [0, 1, 2].map((index) => ({
                    question: `Вопрос ${index + 1}`,
                    options: ['A', 'B', 'C', 'D'],
                    correct: index
                }))
            }]
        }]
    };
}

test('Нормализация полной вложенной структуры курса', () => {
    const course = normalizeCoursePayload(validPayload(), { requireSlug: true });
    assert.equal(course.slug, 'course');
    assert.equal(course.sections.length, 1);
    assert.equal(course.sections[0].cards[0].questions.length, 3);
    assert.equal(course.sections[0].cards[0].questionsPerAttempt, 2);
});

test('Требуется строгое подмножество банка вопросов на попытку', () => {
    const payload = validPayload();
    payload.sections[0].cards[0].questionsPerAttempt = 3;
    assert.throws(() => normalizeCoursePayload(payload), /должно быть меньше/);
});

test('Требуются четыре заполненных варианта и корректный ответ', () => {
    const payload = validPayload();
    payload.sections[0].cards[0].questions[0].options = ['A', 'B'];
    assert.throws(() => normalizeCoursePayload(payload), /четыре варианта/);

    const secondPayload = validPayload();
    secondPayload.sections[0].cards[0].questions[0].correct = 9;
    assert.throws(() => normalizeCoursePayload(secondPayload), /правильный ответ/);
});
