function validationError(message) {
    const error = new Error(message);
    error.status = 400;
    return error;
}

function slugify(value) {
    return String(value || '')
        .trim()
        .toLowerCase()
        .replace(/ё/g, 'e')
        .replace(/[^a-z0-9а-я]+/gi, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 100);
}

function positiveInteger(value, fallback, maximum = 100) {
    const parsed = Number(value);
    if (!Number.isInteger(parsed) || parsed < 1) return fallback;
    return Math.min(parsed, maximum);
}

function uniqueSlug(value, fallback, used) {
    const base = slugify(value) || slugify(fallback) || 'item';
    let candidate = base;
    let suffix = 2;

    while (used.has(candidate)) {
        const ending = `-${suffix}`;
        candidate = `${base.slice(0, 100 - ending.length)}${ending}`;
        suffix += 1;
    }

    used.add(candidate);
    return candidate;
}

function requiredText(value, label) {
    const text = String(value || '').trim();
    if (!text) throw validationError(`Заполните поле «${label}»`);
    return text;
}

function normalizeCoursePayload(payload, { requireSlug = false } = {}) {
    const source = payload && typeof payload === 'object' ? payload : {};
    const name = requiredText(source.name, 'Название курса');
    const courseSlug = slugify(source.slug || name);
    if (requireSlug && !courseSlug) throw validationError('Укажите короткий адрес курса');

    const sectionsInput = Array.isArray(source.sections) ? source.sections : [];
    if (sectionsInput.length === 0) throw validationError('Добавьте хотя бы один раздел');

    const sectionSlugs = new Set();
    const sections = sectionsInput.map((sectionInput, sectionIndex) => {
        const section = sectionInput && typeof sectionInput === 'object' ? sectionInput : {};
        const sectionName = requiredText(section.name, `Раздел ${sectionIndex + 1}`);
        const cardsInput = Array.isArray(section.cards) ? section.cards : [];
        if (cardsInput.length === 0) {
            throw validationError(`Добавьте хотя бы одну карточку в раздел «${sectionName}»`);
        }

        const cardSlugs = new Set();
        return {
            dbId: section.dbId || null,
            slug: uniqueSlug(section.slug || sectionName, `section-${sectionIndex + 1}`, sectionSlugs),
            name: sectionName,
            position: sectionIndex,
            cards: cardsInput.map((cardInput, cardIndex) => {
                const card = cardInput && typeof cardInput === 'object' ? cardInput : {};
                const title = requiredText(card.title, `Карточка ${cardIndex + 1}`);
                const questionsInput = Array.isArray(card.questions) ? card.questions : [];
                if (questionsInput.length < 2) {
                    throw validationError(`В карточке «${title}» должно быть минимум два вопроса`);
                }

                const questionsPerAttempt = positiveInteger(card.questionsPerAttempt, 1);
                if (questionsPerAttempt >= questionsInput.length) {
                    throw validationError(
                        `В карточке «${title}» вопросов в попытке должно быть меньше, чем вопросов в банке`
                    );
                }

                const questionSlugs = new Set();
                const questions = questionsInput.map((questionInput, questionIndex) => {
                    const question = questionInput && typeof questionInput === 'object' ? questionInput : {};
                    const text = requiredText(question.question, `Вопрос ${questionIndex + 1}`);
                    const questionType = question.questionType === 'open_text' ? 'open_text' : 'single_choice';

                    if (questionType === 'open_text') {
                        const correctText = requiredText(question.correctText, `Эталонный ответ для вопроса «${text}»`);
                        return {
                            dbId: question.dbId || null,
                            slug: uniqueSlug(
                                question.slug || `question-${questionIndex + 1}`,
                                `question-${questionIndex + 1}`,
                                questionSlugs
                            ),
                            question: text,
                            questionType: 'open_text',
                            correctText,
                            options: [],
                            correct: null,
                            position: questionIndex
                        };
                    }

                    const options = Array.isArray(question.options)
                        ? question.options.map((option) => String(option || '').trim())
                        : [];

                    if (options.length !== 4 || options.some((option) => !option)) {
                        throw validationError(`У вопроса «${text}» должны быть заполнены четыре варианта ответа`);
                    }

                    const correct = question.correct;
                    if (!Number.isInteger(correct) || correct < 0 || correct >= options.length) {
                        throw validationError(`Выберите правильный ответ для вопроса «${text}»`);
                    }

                    return {
                        dbId: question.dbId || null,
                        slug: uniqueSlug(
                            question.slug || `question-${questionIndex + 1}`,
                            `question-${questionIndex + 1}`,
                            questionSlugs
                        ),
                        question: text,
                        questionType: 'single_choice',
                        correctText: null,
                        options,
                        correct,
                        position: questionIndex
                    };
                });

                return {
                    dbId: card.dbId || null,
                    slug: uniqueSlug(card.slug || title, `card-${cardIndex + 1}`, cardSlugs),
                    title,
                    theory: requiredText(card.theory, `Теория карточки «${title}»`),
                    questionsPerAttempt,
                    position: cardIndex,
                    questions
                };
            })
        };
    });

    return {
        slug: courseSlug,
        name,
        description: String(source.description || '').trim(),
        category: String(source.category || 'общее').trim() || 'общее',
        imageUrl: String(source.imageUrl || '../images/course-background.svg').trim(),
        maxAttempts: positiveInteger(source.maxAttempts, 3, 20),
        sections
    };
}

module.exports = {
    normalizeCoursePayload,
    positiveInteger,
    slugify,
    validationError
};
