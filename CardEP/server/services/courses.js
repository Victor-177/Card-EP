const db = require('../db');
const {
    normalizeCoursePayload,
    positiveInteger,
    slugify,
    validationError
} = require('./course-input');
const { sampleItems, scoreAnswers } = require('./test-engine');

const TEST_SESSION_TTL_MS = 30 * 60 * 1000;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function statusError(message, status) {
    const error = new Error(message);
    error.status = status;
    return error;
}

function assertUuid(value, label) {
    if (!UUID_PATTERN.test(String(value || ''))) {
        throw validationError(`Некорректный идентификатор: ${label}`);
    }
    return value;
}

function courseToClient(row, includeInternalIds) {
    const course = {
        id: row.slug,
        slug: row.slug,
        name: row.name,
        description: row.description,
        tag: row.category,
        category: row.category,
        image: row.image_url || '../images/course-background.svg',
        maxAttempts: positiveInteger(row.max_attempts, 3, 20),
        sections: []
    };
    if (includeInternalIds) course.dbId = row.id;
    return course;
}

async function getCourses({
    includeDrafts = false,
    includeCorrectAnswers = false,
    includeInternalIds = false,
    slug = null
} = {}) {
    const conditions = [];
    const params = [];
    if (!includeDrafts) conditions.push('published = TRUE');
    if (slug) {
        params.push(slug);
        conditions.push(`slug = $${params.length}`);
    }

    const courseResult = await db.query(
        `SELECT id, slug, name, description, category, image_url, published, max_attempts, created_by, created_at
         FROM courses
         ${conditions.length ? `WHERE ${conditions.join(' AND ')}` : ''}
         ORDER BY created_at ASC, name ASC`,
        params
    );

    if (courseResult.rows.length === 0) return [];

    const courseIds = courseResult.rows.map((course) => course.id);
    const coursesByDbId = new Map();
    const courses = courseResult.rows.map((row) => {
        const course = courseToClient(row, includeInternalIds);
        coursesByDbId.set(row.id, course);
        return course;
    });

    const sectionResult = await db.query(
        `SELECT id, course_id, slug, name, position
         FROM sections
         WHERE course_id = ANY($1::uuid[])
         ORDER BY course_id, position ASC, created_at ASC`,
        [courseIds]
    );

    const sectionsByDbId = new Map();
    for (const row of sectionResult.rows) {
        const section = { id: row.slug, slug: row.slug, name: row.name, cards: [] };
        if (includeInternalIds) section.dbId = row.id;
        sectionsByDbId.set(row.id, section);
        coursesByDbId.get(row.course_id).sections.push(section);
    }
    if (sectionResult.rows.length === 0) return courses;

    const sectionIds = sectionResult.rows.map((section) => section.id);
    const cardResult = await db.query(
        `SELECT id, section_id, slug, title, theory, questions_per_attempt, position
         FROM cards
         WHERE section_id = ANY($1::uuid[])
         ORDER BY section_id, position ASC, created_at ASC`,
        [sectionIds]
    );

    const cardsByDbId = new Map();
    for (const row of cardResult.rows) {
        const card = {
            id: row.slug,
            slug: row.slug,
            title: row.title,
            theory: row.theory,
            questionsPerAttempt: positiveInteger(row.questions_per_attempt, 1),
            questions: []
        };
        if (includeInternalIds) card.dbId = row.id;
        cardsByDbId.set(row.id, card);
        sectionsByDbId.get(row.section_id).cards.push(card);
    }
    if (cardResult.rows.length === 0) return courses;

    const cardIds = cardResult.rows.map((card) => card.id);
    const questionResult = await db.query(
        `SELECT id, card_id, slug, question, question_type, correct_text, position
         FROM questions
         WHERE card_id = ANY($1::uuid[])
         ORDER BY card_id, position ASC, created_at ASC`,
        [cardIds]
    );

    const questionsByDbId = new Map();
    for (const row of questionResult.rows) {
        const question = {
            id: row.slug,
            slug: row.slug,
            question: row.question,
            questionType: row.question_type || 'single_choice',
            options: []
        };
        if (includeCorrectAnswers && question.questionType === 'open_text') {
            question.correctText = row.correct_text || '';
        }
        if (includeInternalIds) question.dbId = row.id;
        questionsByDbId.set(row.id, question);
        cardsByDbId.get(row.card_id).questions.push(question);
    }

    if (questionResult.rows.length === 0) return courses;

    const questionIds = questionResult.rows.map((question) => question.id);
    const optionResult = await db.query(
        `SELECT question_id, text, is_correct, position
         FROM question_options
         WHERE question_id = ANY($1::uuid[])
         ORDER BY question_id, position ASC, created_at ASC`,
        [questionIds]
    );

    for (const row of optionResult.rows) {
        const question = questionsByDbId.get(row.question_id);
        const optionIndex = question.options.length;
        question.options.push(row.text);
        if (includeCorrectAnswers && row.is_correct) question.correct = optionIndex;
    }

    return courses;
}

async function getCourseBySlug(slug, options = {}) {
    const courses = await getCourses({ ...options, slug });
    return courses[0] || null;
}

async function getTeacherCourse(authorId, role, slug) {
    const { rows } = await db.query(
        `SELECT id
         FROM courses
         WHERE slug = $1 AND ($2::boolean OR created_by = $3)`,
        [slug, role === 'admin', authorId]
    );
    if (!rows[0]) return null;

    return getCourseBySlug(slug, {
        includeDrafts: true,
        includeCorrectAnswers: true,
        includeInternalIds: true
    });
}

async function findCardRefs(courseSlug, sectionSlug, cardSlug, queryable = db) {
    const { rows } = await queryable.query(
        `SELECT courses.id AS course_id, sections.id AS section_id, cards.id AS card_id,
                courses.max_attempts, cards.questions_per_attempt
         FROM courses
         JOIN sections ON sections.course_id = courses.id
         JOIN cards ON cards.section_id = sections.id
         WHERE courses.slug = $1 AND sections.slug = $2 AND cards.slug = $3`,
        [courseSlug, sectionSlug, cardSlug]
    );
    return rows[0] || null;
}

async function getProgressForUser(userId) {
    const { rows } = await db.query(
        `SELECT courses.slug AS course_slug, sections.slug AS section_slug, cards.slug AS card_slug,
                card_progress.viewed, card_progress.tested, card_progress.correct_answers,
                card_progress.total_questions, card_progress.attempts_used, card_progress.completed
         FROM card_progress
         JOIN courses ON courses.id = card_progress.course_id
         JOIN sections ON sections.id = card_progress.section_id
         JOIN cards ON cards.id = card_progress.card_id
         WHERE card_progress.user_id = $1`,
        [userId]
    );

    const progress = {};
    for (const row of rows) {
        if (!progress[row.course_slug]) {
            progress[row.course_slug] = {
                sections: {}, totalCards: 0, completedCards: 0, totalQuestions: 0, correctAnswers: 0
            };
        }
        const courseProgress = progress[row.course_slug];
        if (!courseProgress.sections[row.section_slug]) {
            courseProgress.sections[row.section_slug] = {
                cards: {}, totalCards: 0, completedCards: 0, viewedCards: 0
            };
        }

        const sectionProgress = courseProgress.sections[row.section_slug];
        const cardProgress = {
            viewed: row.viewed,
            tested: row.tested,
            correctAnswers: Number(row.correct_answers) || 0,
            totalQuestions: Number(row.total_questions) || 0,
            attemptsUsed: Number(row.attempts_used) || 0,
            completed: row.completed
        };
        sectionProgress.cards[row.card_slug] = cardProgress;
        if (cardProgress.viewed) sectionProgress.viewedCards += 1;
        if (cardProgress.completed) {
            sectionProgress.completedCards += 1;
            courseProgress.completedCards += 1;
        }
        if (cardProgress.tested) {
            courseProgress.totalQuestions += cardProgress.totalQuestions;
            courseProgress.correctAnswers += cardProgress.correctAnswers;
        }
    }
    return progress;
}

async function markCardViewed(userId, courseSlug, sectionSlug, cardSlug) {
    const refs = await findCardRefs(courseSlug, sectionSlug, cardSlug);
    if (!refs) return null;

    await db.transaction(async (client) => {
        await client.query(
            `INSERT INTO enrollments (user_id, course_id)
             VALUES ($1, $2) ON CONFLICT (user_id, course_id) DO NOTHING`,
            [userId, refs.course_id]
        );
        await client.query(
            `INSERT INTO card_progress (user_id, course_id, section_id, card_id, viewed, updated_at)
             VALUES ($1, $2, $3, $4, TRUE, NOW())
             ON CONFLICT (user_id, card_id)
             DO UPDATE SET viewed = TRUE, updated_at = NOW()`,
            [userId, refs.course_id, refs.section_id, refs.card_id]
        );
    });
    return refs;
}

async function loadSessionQuestions(queryable, questionIds) {
    const { rows: questionRows } = await queryable.query(
        `SELECT id, slug, question, question_type, correct_text
         FROM questions
         WHERE id = ANY($1::uuid[])
         ORDER BY array_position($1::uuid[], id)`,
        [questionIds]
    );
    if (questionRows.length === 0) return [];

    const questions = questionRows.map((row) => ({
        id: row.id,
        slug: row.slug,
        question: row.question,
        questionType: row.question_type || 'single_choice',
        correctText: row.correct_text || null,
        options: []
    }));
    const byId = new Map(questions.map((question) => [question.id, question]));
    const { rows: optionRows } = await queryable.query(
        `SELECT question_id, text, is_correct, position
         FROM question_options
         WHERE question_id = ANY($1::uuid[])
         ORDER BY question_id, position ASC, created_at ASC`,
        [questionIds]
    );
    for (const row of optionRows) {
        byId.get(row.question_id)?.options.push({ text: row.text, isCorrect: row.is_correct });
    }
    return questions;
}

function attemptToClient(session, questions, attemptsUsed, maxAttempts) {
    return {
        attemptId: session.id,
        expiresAt: session.expires_at,
        questions: questions.map((question) => ({
            id: question.id,
            question: question.question,
            questionType: question.questionType || 'single_choice',
            options: question.options.map((option) => option.text)
        })),
        attemptsUsed,
        attemptsRemaining: Math.max(0, maxAttempts - attemptsUsed),
        maxAttempts
    };
}

async function startTest(userId, courseSlug, sectionSlug, cardSlug) {
    return db.transaction(async (client) => {
        const refs = await findCardRefs(courseSlug, sectionSlug, cardSlug, client);
        if (!refs) return null;

        await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`${userId}:${refs.card_id}`]);
        await client.query(
            `DELETE FROM test_sessions
             WHERE user_id = $1 AND card_id = $2 AND submitted_at IS NULL AND expires_at <= NOW()`,
            [userId, refs.card_id]
        );

        const activeResult = await client.query(
            `SELECT id, question_ids, expires_at
             FROM test_sessions
             WHERE user_id = $1 AND card_id = $2 AND submitted_at IS NULL AND expires_at > NOW()
             ORDER BY created_at DESC
             LIMIT 1
             FOR UPDATE`,
            [userId, refs.card_id]
        );

        let session = activeResult.rows[0];
        let questions;
        if (session) {
            questions = await loadSessionQuestions(client, session.question_ids);
        } else {
            const questionResult = await client.query(
                'SELECT id FROM questions WHERE card_id = $1 ORDER BY position ASC, created_at ASC',
                [refs.card_id]
            );
            if (questionResult.rows.length === 0) {
                throw statusError('В карточке пока нет вопросов', 409);
            }

            const count = Math.min(
                positiveInteger(refs.questions_per_attempt, 1),
                questionResult.rows.length
            );
            const questionIds = sampleItems(questionResult.rows.map((row) => row.id), count);
            const sessionResult = await client.query(
                `INSERT INTO test_sessions
                    (user_id, course_id, section_id, card_id, question_ids, expires_at)
                 VALUES ($1, $2, $3, $4, $5::uuid[], $6)
                 RETURNING id, question_ids, expires_at`,
                [
                    userId,
                    refs.course_id,
                    refs.section_id,
                    refs.card_id,
                    questionIds,
                    new Date(Date.now() + TEST_SESSION_TTL_MS)
                ]
            );
            session = sessionResult.rows[0];
            questions = await loadSessionQuestions(client, questionIds);
        }

        if (questions.length !== session.question_ids.length) {
            throw statusError('Состав теста изменился. Начните попытку заново', 409);
        }

        const progressResult = await client.query(
            'SELECT attempts_used FROM card_progress WHERE user_id = $1 AND card_id = $2',
            [userId, refs.card_id]
        );
        const attemptsUsed = Number(progressResult.rows[0]?.attempts_used) || 0;
        const maxAttempts = positiveInteger(refs.max_attempts, 3, 20);
        return attemptToClient(session, questions, attemptsUsed, maxAttempts);
    });
}

async function saveTestResult(userId, attemptId, submittedAnswers) {
    assertUuid(attemptId, 'попытка теста');

    return db.transaction(async (client) => {
        const sessionResult = await client.query(
            `SELECT test_sessions.id, test_sessions.user_id, test_sessions.course_id,
                    test_sessions.section_id, test_sessions.card_id, test_sessions.question_ids,
                    test_sessions.expires_at, test_sessions.submitted_at, courses.max_attempts
             FROM test_sessions
             JOIN courses ON courses.id = test_sessions.course_id
             WHERE test_sessions.id = $1 AND test_sessions.user_id = $2
             FOR UPDATE OF test_sessions`,
            [attemptId, userId]
        );
        const session = sessionResult.rows[0];
        if (!session) return null;
        if (session.submitted_at) throw statusError('Эта попытка уже отправлена', 409);
        if (new Date(session.expires_at).getTime() <= Date.now()) {
            throw statusError('Время попытки истекло. Начните тест заново', 410);
        }

        await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`${userId}:${session.card_id}`]);
        const questions = await loadSessionQuestions(client, session.question_ids);
        if (questions.length !== session.question_ids.length) {
            throw statusError('Состав теста изменился. Начните попытку заново', 409);
        }

        const score = scoreAnswers(questions, submittedAnswers);
        const completed = score.correctAnswers === score.totalQuestions;
        const scorePercent = Math.round((score.correctAnswers / score.totalQuestions) * 100);
        const maxAttempts = positiveInteger(session.max_attempts, 3, 20);
        let attemptsUsed = 0;
        let courseReset = false;

        await client.query('UPDATE test_sessions SET submitted_at = NOW() WHERE id = $1', [session.id]);
        await client.query(
            `INSERT INTO enrollments (user_id, course_id)
             VALUES ($1, $2) ON CONFLICT (user_id, course_id) DO NOTHING`,
            [userId, session.course_id]
        );

        const progressResult = await client.query(
            `INSERT INTO card_progress
                (user_id, course_id, section_id, card_id, viewed, tested, correct_answers,
                 total_questions, attempts_used, completed, last_result_at, updated_at)
             VALUES ($1, $2, $3, $4, TRUE, TRUE, $5, $6, $7, $8, NOW(), NOW())
             ON CONFLICT (user_id, card_id)
             DO UPDATE SET
                viewed = TRUE,
                tested = TRUE,
                correct_answers = EXCLUDED.correct_answers,
                total_questions = EXCLUDED.total_questions,
                attempts_used = CASE
                    WHEN EXCLUDED.completed THEN card_progress.attempts_used
                    ELSE card_progress.attempts_used + 1
                END,
                completed = EXCLUDED.completed,
                last_result_at = NOW(),
                updated_at = NOW()
             RETURNING attempts_used`,
            [
                userId,
                session.course_id,
                session.section_id,
                session.card_id,
                score.correctAnswers,
                score.totalQuestions,
                completed ? 0 : 1,
                completed
            ]
        );
        attemptsUsed = Number(progressResult.rows[0].attempts_used) || 0;

        await client.query(
            `INSERT INTO test_attempts
                (user_id, card_id, test_session_id, correct_answers, total_questions, score_percent, answers)
             VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb)`,
            [
                userId,
                session.card_id,
                session.id,
                score.correctAnswers,
                score.totalQuestions,
                scorePercent,
                JSON.stringify(score.answers)
            ]
        );

        if (!completed && attemptsUsed >= maxAttempts) {
            await client.query(
                'DELETE FROM card_progress WHERE user_id = $1 AND course_id = $2',
                [userId, session.course_id]
            );
            await client.query(
                `DELETE FROM test_sessions
                 WHERE user_id = $1 AND course_id = $2 AND submitted_at IS NULL`,
                [userId, session.course_id]
            );
            courseReset = true;
        }

        return {
            viewed: !courseReset,
            tested: !courseReset,
            correctAnswers: score.correctAnswers,
            totalQuestions: score.totalQuestions,
            completed: completed && !courseReset,
            attemptsUsed,
            attemptsRemaining: courseReset ? 0 : Math.max(0, maxAttempts - attemptsUsed),
            maxAttempts,
            courseReset,
            answers: score.answers
        };
    });
}

async function insertQuestions(client, cardId, questions) {
    for (const question of questions) {
        const questionType = question.questionType === 'open_text' ? 'open_text' : 'single_choice';
        const correctText = questionType === 'open_text' ? question.correctText : null;
        const questionResult = await client.query(
            `INSERT INTO questions (card_id, slug, question, question_type, correct_text, position)
             VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
            [cardId, question.slug, question.question, questionType, correctText, question.position]
        );
        if (questionType === 'single_choice') {
            for (let optionIndex = 0; optionIndex < question.options.length; optionIndex += 1) {
                await client.query(
                    `INSERT INTO question_options (question_id, text, is_correct, position)
                     VALUES ($1, $2, $3, $4)`,
                    [questionResult.rows[0].id, question.options[optionIndex], optionIndex === question.correct, optionIndex]
                );
            }
        }
    }
}

async function insertCards(client, sectionId, cards) {
    for (const card of cards) {
        const cardResult = await client.query(
            `INSERT INTO cards (section_id, slug, title, theory, questions_per_attempt, position)
             VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
            [sectionId, card.slug, card.title, card.theory, card.questionsPerAttempt, card.position]
        );
        await insertQuestions(client, cardResult.rows[0].id, card.questions);
    }
}

async function insertSections(client, courseId, sections) {
    for (const section of sections) {
        const sectionResult = await client.query(
            `INSERT INTO sections (course_id, slug, name, position)
             VALUES ($1, $2, $3, $4) RETURNING id`,
            [courseId, section.slug, section.name, section.position]
        );
        await insertCards(client, sectionResult.rows[0].id, section.cards);
    }
}

async function createCourse(authorId, payload) {
    const courseInput = normalizeCoursePayload(payload, { requireSlug: true });
    await db.transaction(async (client) => {
        const courseResult = await client.query(
            `INSERT INTO courses
                (slug, name, description, category, image_url, max_attempts, created_by, published)
             VALUES ($1, $2, $3, $4, $5, $6, $7, TRUE)
             RETURNING id`,
            [
                courseInput.slug,
                courseInput.name,
                courseInput.description,
                courseInput.category,
                courseInput.imageUrl,
                courseInput.maxAttempts,
                authorId
            ]
        );
        await insertSections(client, courseResult.rows[0].id, courseInput.sections);
    });

    return getCourseBySlug(courseInput.slug, {
        includeDrafts: true,
        includeCorrectAnswers: true,
        includeInternalIds: true
    });
}

function optionsMatch(existing, question) {
    if (existing.length !== question.options.length) return false;
    return existing.every((option, index) => (
        option.text === question.options[index] && option.is_correct === (index === question.correct)
    ));
}

async function syncQuestions(client, cardId, questions, cardIsNew) {
    const existingResult = await client.query(
        'SELECT id, slug, question, question_type, correct_text, position FROM questions WHERE card_id = $1',
        [cardId]
    );
    const existingById = new Map(existingResult.rows.map((row) => [row.id, row]));
    const existingIds = existingResult.rows.map((row) => row.id);
    const optionsByQuestion = new Map(existingIds.map((id) => [id, []]));
    if (existingIds.length > 0) {
        const optionResult = await client.query(
            `SELECT question_id, text, is_correct, position
             FROM question_options
             WHERE question_id = ANY($1::uuid[])
             ORDER BY question_id, position ASC, created_at ASC`,
            [existingIds]
        );
        for (const option of optionResult.rows) optionsByQuestion.get(option.question_id).push(option);
    }

    const requestedExistingIds = questions.filter((question) => question.dbId).map((question) => {
        assertUuid(question.dbId, 'вопрос');
        if (!existingById.has(question.dbId)) {
            throw validationError('Один из вопросов не принадлежит редактируемой карточке');
        }
        return question.dbId;
    });
    const removed = existingIds.filter((id) => !requestedExistingIds.includes(id));
    if (removed.length > 0) {
        await client.query('DELETE FROM questions WHERE id = ANY($1::uuid[])', [removed]);
    }

    let contentChanged = removed.length > 0;
    for (const question of questions) {
        let questionId;
        const questionType = question.questionType === 'open_text' ? 'open_text' : 'single_choice';
        const correctText = questionType === 'open_text' ? question.correctText : null;
        if (question.dbId) {
            const existing = existingById.get(question.dbId);
            questionId = existing.id;
            const existingType = existing.question_type || 'single_choice';
            const changed = existing.question !== question.question
                || existingType !== questionType
                || (questionType === 'open_text'
                    ? (existing.correct_text || '') !== (correctText || '')
                    : !optionsMatch(optionsByQuestion.get(existing.id) || [], question));
            contentChanged = contentChanged || changed;
            await client.query(
                `UPDATE questions SET slug = $1, question = $2, question_type = $3, correct_text = $4, position = $5 WHERE id = $6`,
                [question.slug, question.question, questionType, correctText, question.position, questionId]
            );
            if (changed) {
                await client.query('DELETE FROM question_options WHERE question_id = $1', [questionId]);
                if (questionType === 'single_choice') {
                    for (let optionIndex = 0; optionIndex < question.options.length; optionIndex += 1) {
                        await client.query(
                            `INSERT INTO question_options (question_id, text, is_correct, position)
                             VALUES ($1, $2, $3, $4)`,
                            [questionId, question.options[optionIndex], optionIndex === question.correct, optionIndex]
                        );
                    }
                }
            }
        } else {
            const inserted = await client.query(
                `INSERT INTO questions (card_id, slug, question, question_type, correct_text, position)
                 VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
                [cardId, question.slug, question.question, questionType, correctText, question.position]
            );
            questionId = inserted.rows[0].id;
            if (questionType === 'single_choice') {
                for (let optionIndex = 0; optionIndex < question.options.length; optionIndex += 1) {
                    await client.query(
                        `INSERT INTO question_options (question_id, text, is_correct, position)
                         VALUES ($1, $2, $3, $4)`,
                        [questionId, question.options[optionIndex], optionIndex === question.correct, optionIndex]
                    );
                }
            }
            contentChanged = !cardIsNew;
        }
    }
    return contentChanged;
}

async function syncCards(client, sectionId, cards, changedCardIds) {
    const existingResult = await client.query(
        `SELECT id, slug, title, theory, questions_per_attempt, position
         FROM cards WHERE section_id = $1`,
        [sectionId]
    );
    const existingById = new Map(existingResult.rows.map((row) => [row.id, row]));
    const requestedExistingIds = cards.filter((card) => card.dbId).map((card) => {
        assertUuid(card.dbId, 'карточка');
        if (!existingById.has(card.dbId)) {
            throw validationError('Одна из карточек не принадлежит редактируемому разделу');
        }
        return card.dbId;
    });
    const removed = existingResult.rows.map((row) => row.id).filter((id) => !requestedExistingIds.includes(id));
    if (removed.length > 0) await client.query('DELETE FROM cards WHERE id = ANY($1::uuid[])', [removed]);
    for (const card of cards) {
        let cardId;
        let cardIsNew = false;
        let testSettingsChanged = false;
        if (card.dbId) {
            const existing = existingById.get(card.dbId);
            cardId = existing.id;
            testSettingsChanged = Number(existing.questions_per_attempt) !== card.questionsPerAttempt;
            await client.query(
                `UPDATE cards
                 SET slug = $1, title = $2, theory = $3, questions_per_attempt = $4, position = $5
                 WHERE id = $6`,
                [card.slug, card.title, card.theory, card.questionsPerAttempt, card.position, cardId]
            );
        } else {
            cardIsNew = true;
            const inserted = await client.query(
                `INSERT INTO cards (section_id, slug, title, theory, questions_per_attempt, position)
                 VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
                [sectionId, card.slug, card.title, card.theory, card.questionsPerAttempt, card.position]
            );
            cardId = inserted.rows[0].id;
        }

        const questionsChanged = await syncQuestions(client, cardId, card.questions, cardIsNew);
        if (!cardIsNew && (testSettingsChanged || questionsChanged)) changedCardIds.add(cardId);
    }
}

async function syncSections(client, courseId, sections, changedCardIds) {
    const existingResult = await client.query(
        'SELECT id, slug, name, position FROM sections WHERE course_id = $1',
        [courseId]
    );
    const existingById = new Map(existingResult.rows.map((row) => [row.id, row]));
    const requestedExistingIds = sections.filter((section) => section.dbId).map((section) => {
        assertUuid(section.dbId, 'раздел');
        if (!existingById.has(section.dbId)) {
            throw validationError('Один из разделов не принадлежит редактируемому курсу');
        }
        return section.dbId;
    });
    const removed = existingResult.rows.map((row) => row.id).filter((id) => !requestedExistingIds.includes(id));
    if (removed.length > 0) await client.query('DELETE FROM sections WHERE id = ANY($1::uuid[])', [removed]);
    for (const section of sections) {
        let sectionId;
        if (section.dbId) {
            const existing = existingById.get(section.dbId);
            sectionId = existing.id;
            await client.query(
                'UPDATE sections SET slug = $1, name = $2, position = $3 WHERE id = $4',
                [section.slug, section.name, section.position, sectionId]
            );
        } else {
            const inserted = await client.query(
                `INSERT INTO sections (course_id, slug, name, position)
                 VALUES ($1, $2, $3, $4) RETURNING id`,
                [courseId, section.slug, section.name, section.position]
            );
            sectionId = inserted.rows[0].id;
        }
        await syncCards(client, sectionId, section.cards, changedCardIds);
    }
}

async function replaceCourse(authorId, role, slug, payload) {
    const courseInput = normalizeCoursePayload(payload);
    let found = false;
    await db.transaction(async (client) => {
        const courseResult = await client.query(
            `SELECT id FROM courses
             WHERE slug = $1 AND ($2::boolean OR created_by = $3)
             FOR UPDATE`,
            [slug, role === 'admin', authorId]
        );
        if (!courseResult.rows[0]) return;
        found = true;
        const courseId = courseResult.rows[0].id;

        await client.query(
            `UPDATE courses
             SET name = $1, description = $2, category = $3, max_attempts = $4, updated_at = NOW()
             WHERE id = $5`,
            [courseInput.name, courseInput.description, courseInput.category, courseInput.maxAttempts, courseId]
        );

        const changedCardIds = new Set();
        await syncSections(client, courseId, courseInput.sections, changedCardIds);
        if (changedCardIds.size > 0) {
            const ids = [...changedCardIds];
            await client.query('DELETE FROM card_progress WHERE card_id = ANY($1::uuid[])', [ids]);
            await client.query(
                'DELETE FROM test_sessions WHERE card_id = ANY($1::uuid[]) AND submitted_at IS NULL',
                [ids]
            );
        }
    });

    if (!found) return null;
    return getTeacherCourse(authorId, role, slug);
}

async function updateCourseMetadata(authorId, role, slug, payload) {
    const name = String(payload.name || '').trim();
    if (!name) throw validationError('Укажите название курса');
    const { rows } = await db.query(
        `UPDATE courses
         SET name = $1, description = $2, category = $3, max_attempts = $4, updated_at = NOW()
         WHERE slug = $5 AND ($6::boolean OR created_by = $7)
         RETURNING slug`,
        [
            name,
            String(payload.description || '').trim(),
            String(payload.category || 'общее').trim() || 'общее',
            positiveInteger(payload.maxAttempts, 3, 20),
            slug,
            role === 'admin',
            authorId
        ]
    );
    return rows[0] ? getTeacherCourse(authorId, role, rows[0].slug) : null;
}

async function deleteCourse(authorId, role, slug) {
    const { rows } = await db.query(
        `DELETE FROM courses
         WHERE slug = $1 AND ($2::boolean OR created_by = $3)
         RETURNING slug`,
        [slug, role === 'admin', authorId]
    );
    return Boolean(rows[0]);
}

async function getTeacherStudentStats(authorId, role) {
    const { rows } = await db.query(
        `SELECT users.id AS student_id, users.username, users.email,
                courses.slug AS course_slug, courses.name AS course_name,
                COUNT(cards.id)::int AS total_cards,
                (COUNT(card_progress.card_id) FILTER (WHERE card_progress.completed = TRUE))::int AS completed_cards,
                COALESCE(SUM(card_progress.correct_answers), 0)::int AS correct_answers,
                COALESCE(SUM(card_progress.total_questions), 0)::int AS total_questions,
                COALESCE((
                    SELECT COUNT(*)::int FROM test_attempts
                    JOIN cards AS attempt_cards ON attempt_cards.id = test_attempts.card_id
                    JOIN sections AS attempt_sections ON attempt_sections.id = attempt_cards.section_id
                    WHERE test_attempts.user_id = users.id AND attempt_sections.course_id = courses.id
                ), 0)::int AS attempts_count,
                GREATEST(
                    MAX(card_progress.updated_at),
                    (
                        SELECT MAX(test_attempts.created_at) FROM test_attempts
                        JOIN cards AS activity_cards ON activity_cards.id = test_attempts.card_id
                        JOIN sections AS activity_sections ON activity_sections.id = activity_cards.section_id
                        WHERE test_attempts.user_id = users.id AND activity_sections.course_id = courses.id
                    )
                ) AS last_activity
         FROM enrollments
         JOIN users ON users.id = enrollments.user_id
         JOIN courses ON courses.id = enrollments.course_id
         LEFT JOIN sections ON sections.course_id = courses.id
         LEFT JOIN cards ON cards.section_id = sections.id
         LEFT JOIN card_progress
            ON card_progress.user_id = users.id
           AND card_progress.course_id = courses.id
           AND card_progress.card_id = cards.id
         WHERE users.role = 'student' AND ($1::boolean OR courses.created_by = $2)
         GROUP BY users.id, users.username, users.email, courses.id, courses.slug, courses.name
         ORDER BY last_activity DESC NULLS LAST, users.username ASC, courses.name ASC`,
        [role === 'admin', authorId]
    );

    return rows.map((row) => {
        const totalCards = Number(row.total_cards) || 0;
        const completedCards = Number(row.completed_cards) || 0;
        const totalQuestions = Number(row.total_questions) || 0;
        const correctAnswers = Number(row.correct_answers) || 0;
        return {
            studentId: row.student_id,
            username: row.username,
            email: row.email,
            courseSlug: row.course_slug,
            courseName: row.course_name,
            totalCards,
            completedCards,
            progressPercent: totalCards > 0 ? Math.round((completedCards / totalCards) * 100) : 0,
            correctAnswers,
            totalQuestions,
            successPercent: totalQuestions > 0 ? Math.round((correctAnswers / totalQuestions) * 100) : 0,
            attemptsCount: Number(row.attempts_count) || 0,
            completed: totalCards > 0 && completedCards === totalCards,
            lastActivity: row.last_activity
        };
    });
}

module.exports = {
    createCourse,
    deleteCourse,
    findCardRefs,
    getCourseBySlug,
    getCourses,
    getProgressForUser,
    getTeacherCourse,
    getTeacherStudentStats,
    markCardViewed,
    replaceCourse,
    saveTestResult,
    slugify,
    startTest,
    updateCourseMetadata
};
