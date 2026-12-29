const crypto = require('crypto');
const { validationError } = require('./course-input');

function sampleItems(items, count) {
    const shuffled = [...items];
    for (let index = shuffled.length - 1; index > 0; index -= 1) {
        const randomIndex = crypto.randomInt(index + 1);
        [shuffled[index], shuffled[randomIndex]] = [shuffled[randomIndex], shuffled[index]];
    }
    return shuffled.slice(0, Math.min(count, shuffled.length));
}

function normalizeTextAnswer(value) {
    return String(value || '')
        .trim()
        .toLowerCase()
        .replace(/ё/g, 'е')
        .replace(/\s+/g, ' ');
}

function scoreAnswers(questions, submittedAnswers) {
    if (!Array.isArray(submittedAnswers) || submittedAnswers.length !== questions.length) {
        throw validationError('Ответьте на все вопросы теста');
    }

    const questionsById = new Map(questions.map((question) => [String(question.id), question]));
    const seen = new Set();
    const answers = submittedAnswers.map((submitted) => {
        const questionId = String(submitted && submitted.questionId || '');
        const question = questionsById.get(questionId);

        if (!question || seen.has(questionId)) {
            throw validationError('Набор вопросов попытки изменён или содержит повторы');
        }

        if (question.questionType === 'open_text') {
            const answerText = typeof submitted?.answerText === 'string' ? submitted.answerText.trim() : '';
            if (!answerText) {
                throw validationError('Введите текстовый ответ на открытый вопрос');
            }
            seen.add(questionId);
            const isCorrect = normalizeTextAnswer(answerText) === normalizeTextAnswer(question.correctText);
            return {
                questionId,
                answerText,
                correctText: question.correctText,
                isCorrect
            };
        }

        const answerIndex = submitted?.answerIndex;
        if (!Number.isInteger(answerIndex) || answerIndex < 0 || answerIndex >= question.options.length) {
            throw validationError('Один из вариантов ответа недопустим');
        }

        seen.add(questionId);
        const correctIndex = question.options.findIndex((option) => option.isCorrect);
        if (correctIndex < 0) throw validationError('Для вопроса не задан правильный ответ');

        return {
            questionId,
            answerIndex,
            correctIndex,
            isCorrect: answerIndex === correctIndex
        };
    });

    if (seen.size !== questionsById.size) {
        throw validationError('Набор ответов не соответствует выданной попытке');
    }

    return {
        answers,
        correctAnswers: answers.filter((answer) => answer.isCorrect).length,
        totalQuestions: questions.length
    };
}

module.exports = {
    sampleItems,
    scoreAnswers
};
