const test = require('node:test');
const assert = require('node:assert/strict');
const { sampleItems, scoreAnswers } = require('../server/services/test-engine');

const questions = [
    {
        id: 'q1',
        options: [
            { text: 'A', isCorrect: true },
            { text: 'B', isCorrect: false }
        ]
    },
    {
        id: 'q2',
        options: [
            { text: 'A', isCorrect: false },
            { text: 'B', isCorrect: true }
        ]
    }
];

test('server calculates the result from submitted answer indexes', () => {
    const result = scoreAnswers(questions, [
        { questionId: 'q1', answerIndex: 1 },
        { questionId: 'q2', answerIndex: 1 }
    ]);

    assert.equal(result.correctAnswers, 1);
    assert.equal(result.totalQuestions, 2);
    assert.deepEqual(result.answers.map((answer) => answer.isCorrect), [false, true]);
});

test('duplicate or foreign questions are rejected', () => {
    assert.throws(() => scoreAnswers(questions, [
        { questionId: 'q1', answerIndex: 0 },
        { questionId: 'q1', answerIndex: 0 }
    ]), /повторы/);

    assert.throws(() => scoreAnswers(questions, [
        { questionId: 'q1', answerIndex: 0 },
        { questionId: 'foreign', answerIndex: 0 }
    ]), /изменён/);
});

test('missing answers and invalid option indexes are rejected', () => {
    assert.throws(() => scoreAnswers(questions, [
        { questionId: 'q1', answerIndex: 0 }
    ]), /все вопросы/);

    assert.throws(() => scoreAnswers(questions, [
        { questionId: 'q1', answerIndex: 9 },
        { questionId: 'q2', answerIndex: 1 }
    ]), /недопустим/);
});

test('random sampler returns a unique subset of the requested size', () => {
    const source = ['a', 'b', 'c', 'd'];
    for (let index = 0; index < 20; index += 1) {
        const sampled = sampleItems(source, 2);
        assert.equal(sampled.length, 2);
        assert.equal(new Set(sampled).size, 2);
        assert.ok(sampled.every((item) => source.includes(item)));
    }
});
