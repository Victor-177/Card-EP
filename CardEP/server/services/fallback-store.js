const fs = require('fs');
const path = require('path');
const vm = require('vm');
const crypto = require('crypto');
const { normalizeCoursePayload, positiveInteger, slugify, validationError } = require('./course-input');
const { sampleItems, scoreAnswers } = require('./test-engine');

const rootDir = path.join(__dirname, '..', '..');

const demoUsers = [
    {
        id: 'fallback-student',
        username: 'student',
        email: 'student@cardep.local',
        password: 'student123',
        role: 'student',
        created_at: '2026-05-26T00:00:00.000Z'
    },
    {
        id: 'fallback-teacher',
        username: 'teacher',
        email: 'teacher@cardep.local',
        password: 'teacher123',
        role: 'teacher',
        created_at: '2026-05-26T00:00:00.000Z'
    },
    {
        id: 'fallback-admin',
        username: 'admin',
        email: 'admin@cardep.local',
        password: 'admin123',
        role: 'admin',
        created_at: '2026-05-26T00:00:00.000Z'
    }
];

const runtimeUsers = [];
const runtimeCourses = [];
const progressByUser = new Map();
const enrollments = new Set();
const attemptHistory = [];
const deletedCourseSlugs = new Set();
const testSessions = new Map();
let cachedCourses = null;

function uniqueSlug(value, fallback, usedSlugs) {
    const base = slugify(value) || slugify(fallback) || 'item';
    let candidate = base;
    let counter = 2;

    while (usedSlugs.has(candidate)) {
        const suffix = `-${counter}`;
        candidate = `${base.slice(0, 100 - suffix.length)}${suffix}`;
        counter += 1;
    }

    usedSlugs.add(candidate);
    return candidate;
}

function cleanText(value, fallback = '') {
    const text = String(value || '').trim();
    return text || fallback;
}

function loadSourceCourses() {
    if (cachedCourses) return cachedCourses;

    const dataPath = path.join(rootDir, 'server', 'data', 'courses-data.js');
    const source = fs.readFileSync(dataPath, 'utf8');
    const coursesData = vm.runInNewContext(`${source}\n;coursesData;`, { window: {}, console });

    cachedCourses = Object.values(coursesData).map((course) => ({
        id: course.id,
        name: course.name,
        description: course.description || '',
        tag: course.category || course.name,
        category: course.category || course.name,
        image: '../images/course-background.svg',
        maxAttempts: positiveInteger(course.maxAttempts, 3, 20),
        createdBy: 'fallback-teacher',
        sections: course.sections.map((section) => ({
            id: section.id,
            name: section.name,
            cards: section.cards.map((card) => ({
                id: card.id,
                title: card.title,
                theory: card.theory,
                questionsPerAttempt: positiveInteger(
                    card.questionsPerAttempt,
                    Math.min(3, Math.max(1, Array.isArray(card.questions) ? card.questions.length : 1))
                ),
                questions: Array.isArray(card.questions) ? card.questions : []
            }))
        }))
    }));

    return cachedCourses;
}

function isDatabaseUnavailable(error) {
    const message = String(error && error.message || '').toLowerCase();
    const unavailable = [
        'timeout',
        'terminated',
        'connection',
        'connect',
        'econn',
        'enotfound',
        'etimedout',
        'database',
        'password authentication failed'
    ].some((part) => message.includes(part)) || [
        'ECONNREFUSED',
        'ENOTFOUND',
        'ETIMEDOUT',
        'ECONNRESET',
        '57P01',
        '08006',
        '08001'
    ].includes(error && error.code);

    const fallbackAllowed = process.env.ALLOW_IN_MEMORY_FALLBACK === '1';
    return unavailable && fallbackAllowed;
}

function publicUser(user) {
    if (!user) return null;
    return {
        id: user.id,
        username: user.username,
        email: user.email,
        role: user.role,
        created_at: user.created_at
    };
}

function getAllUsers() {
    return [...demoUsers, ...runtimeUsers].map(publicUser);
}

function getUserById(id) {
    return publicUser([...demoUsers, ...runtimeUsers].find((user) => user.id === id));
}

function updateUserRole(id, role) {
    const user = [...demoUsers, ...runtimeUsers].find((item) => item.id === id);
    if (!user) return null;

    user.role = role;
    return publicUser(user);
}

function findUserByLogin(login) {
    const normalized = String(login || '').trim().toLowerCase();
    return [...demoUsers, ...runtimeUsers].find((user) => (
        user.username.toLowerCase() === normalized ||
        user.email.toLowerCase() === normalized
    ));
}

function authenticateUser(login, password) {
    const user = findUserByLogin(login);
    if (!user || user.password !== password) return null;
    return publicUser(user);
}

function userExists(loginOrEmail) {
    return Boolean(findUserByLogin(loginOrEmail));
}

function createUser({ username, email, password }) {
    const normalizedUsername = String(username || '').trim();
    const normalizedEmail = String(email || '').trim().toLowerCase();
    if (findUserByLogin(normalizedUsername) || findUserByLogin(normalizedEmail)) {
        const error = new Error('User already exists');
        error.status = 409;
        throw error;
    }

    const user = {
        id: `fallback-user-${Date.now()}`,
        username: normalizedUsername,
        email: normalizedEmail,
        password,
        role: 'student',
        created_at: new Date().toISOString()
    };
    runtimeUsers.push(user);
    return publicUser(user);
}

function getCourses() {
    return [...loadSourceCourses(), ...runtimeCourses]
        .filter((course) => !deletedCourseSlugs.has(course.id));
}

function getCourseBySlug(slug) {
    return getCourses().find((course) => course.id === slug) || null;
}

function serializeCourse(course, { includeCorrectAnswers = false, includeInternalIds = false } = {}) {
    if (!course) return null;
    const result = {
        id: course.id,
        slug: course.id,
        name: course.name,
        description: course.description,
        tag: course.tag,
        category: course.category,
        image: course.image,
        maxAttempts: course.maxAttempts,
        sections: course.sections.map((section) => ({
            id: section.id,
            slug: section.id,
            name: section.name,
            ...(includeInternalIds ? { dbId: section.id } : {}),
            cards: section.cards.map((card) => ({
                id: card.id,
                slug: card.id,
                title: card.title,
                theory: card.theory,
                questionsPerAttempt: card.questionsPerAttempt,
                ...(includeInternalIds ? { dbId: card.id } : {}),
                questions: card.questions.map((question) => ({
                    id: question.id,
                    slug: question.id,
                    question: question.question,
                    options: [...question.options],
                    ...(includeInternalIds ? { dbId: question.id } : {}),
                    ...(includeCorrectAnswers ? { correct: question.correct } : {})
                }))
            }))
        }))
    };
    if (includeInternalIds) result.dbId = course.id;
    return result;
}

function getPublicCourses() {
    return getCourses().map((course) => serializeCourse(course));
}

function getPublicCourseBySlug(slug) {
    return serializeCourse(getCourseBySlug(slug));
}

function getTeacherCourse(authorId, role, slug) {
    const course = getCourseBySlug(slug);
    if (!course || (role !== 'admin' && course.createdBy !== authorId)) return null;
    return serializeCourse(course, { includeCorrectAnswers: true, includeInternalIds: true });
}

function getUserProgress(userId) {
    if (!progressByUser.has(userId)) {
        progressByUser.set(userId, {});
    }
    return progressByUser.get(userId);
}

function ensureCardProgress(userId, courseSlug, sectionSlug, cardSlug) {
    const course = getCourseBySlug(courseSlug);
    const section = course && course.sections.find((item) => item.id === sectionSlug);
    const card = section && section.cards.find((item) => item.id === cardSlug);
    if (!course || !section || !card) return null;
    enrollments.add(`${userId}:${courseSlug}`);

    const progress = getUserProgress(userId);
    if (!progress[courseSlug]) {
        progress[courseSlug] = {
            sections: {},
            totalCards: course.sections.reduce((sum, item) => sum + item.cards.length, 0),
            completedCards: 0,
            totalQuestions: 0,
            correctAnswers: 0
        };
    }

    if (!progress[courseSlug].sections[sectionSlug]) {
        progress[courseSlug].sections[sectionSlug] = {
            cards: {},
            totalCards: section.cards.length,
            completedCards: 0,
            viewedCards: 0
        };
    }

    const sectionProgress = progress[courseSlug].sections[sectionSlug];
    if (!sectionProgress.cards[cardSlug]) {
        sectionProgress.cards[cardSlug] = {
            viewed: false,
            tested: false,
            correctAnswers: 0,
            totalQuestions: 0,
            attemptsUsed: 0,
            updatedAt: null,
            completed: false
        };
    }

    return {
        progress,
        courseProgress: progress[courseSlug],
        sectionProgress,
        cardProgress: sectionProgress.cards[cardSlug]
    };
}

function markCardViewed(userId, courseSlug, sectionSlug, cardSlug) {
    const refs = ensureCardProgress(userId, courseSlug, sectionSlug, cardSlug);
    if (!refs) return null;

    if (!refs.cardProgress.viewed) {
        refs.cardProgress.viewed = true;
        refs.sectionProgress.viewedCards += 1;
    }
    refs.cardProgress.updatedAt = new Date().toISOString();

    return refs;
}

function startTest(userId, courseSlug, sectionSlug, cardSlug) {
    const course = getCourseBySlug(courseSlug);
    const section = course && course.sections.find((item) => item.id === sectionSlug);
    const card = section && section.cards.find((item) => item.id === cardSlug);
    if (!course || !section || !card) return null;

    const now = Date.now();
    const active = [...testSessions.values()].find((session) => (
        session.userId === userId
        && session.cardSlug === cardSlug
        && session.courseSlug === courseSlug
        && !session.submittedAt
        && session.expiresAt > now
    ));
    const session = active || {
        id: `fallback-${crypto.randomUUID()}`,
        userId,
        courseSlug,
        sectionSlug,
        cardSlug,
        questions: sampleItems(
            card.questions,
            Math.min(positiveInteger(card.questionsPerAttempt, 1), card.questions.length)
        ),
        expiresAt: now + (30 * 60 * 1000),
        submittedAt: null
    };
    testSessions.set(session.id, session);

    const progress = getUserProgress(userId);
    const attemptsUsed = Number(
        progress[courseSlug]?.sections?.[sectionSlug]?.cards?.[cardSlug]?.attemptsUsed
    ) || 0;
    const maxAttempts = positiveInteger(course.maxAttempts, 3, 20);
    return {
        attemptId: session.id,
        expiresAt: new Date(session.expiresAt).toISOString(),
        questions: session.questions.map((question) => ({
            id: question.id,
            question: question.question,
            options: [...question.options]
        })),
        attemptsUsed,
        attemptsRemaining: Math.max(0, maxAttempts - attemptsUsed),
        maxAttempts
    };
}

function saveTestResult(userId, attemptId, submittedAnswers) {
    const session = testSessions.get(attemptId);
    if (!session || session.userId !== userId) return null;
    if (session.submittedAt) {
        const error = new Error('Эта попытка уже отправлена');
        error.status = 409;
        throw error;
    }
    if (session.expiresAt <= Date.now()) {
        const error = new Error('Время попытки истекло. Начните тест заново');
        error.status = 410;
        throw error;
    }

    const scoringQuestions = session.questions.map((question) => ({
        id: question.id,
        options: question.options.map((text, index) => ({
            text,
            isCorrect: index === question.correct
        }))
    }));
    const score = scoreAnswers(scoringQuestions, submittedAnswers);
    session.submittedAt = Date.now();

    const refs = ensureCardProgress(
        userId,
        session.courseSlug,
        session.sectionSlug,
        session.cardSlug
    );
    if (!refs) return null;

    const wasCompleted = Boolean(refs.cardProgress.completed);
    const correctAnswers = score.correctAnswers;
    const totalQuestions = score.totalQuestions;
    const completed = correctAnswers === totalQuestions;
    const course = getCourseBySlug(session.courseSlug);
    const maxAttempts = positiveInteger(course && course.maxAttempts, 3, 20);

    refs.cardProgress.viewed = true;
    refs.cardProgress.tested = true;
    refs.cardProgress.correctAnswers = correctAnswers;
    refs.cardProgress.totalQuestions = totalQuestions;
    refs.cardProgress.completed = completed;
    refs.cardProgress.updatedAt = new Date().toISOString();
    if (!completed) {
        refs.cardProgress.attemptsUsed = (refs.cardProgress.attemptsUsed || 0) + 1;
    }

    if (completed && !wasCompleted) {
        refs.sectionProgress.completedCards += 1;
        refs.courseProgress.completedCards += 1;
    } else if (!completed && wasCompleted) {
        refs.sectionProgress.completedCards = Math.max(0, refs.sectionProgress.completedCards - 1);
        refs.courseProgress.completedCards = Math.max(0, refs.courseProgress.completedCards - 1);
    }

    refs.courseProgress.totalQuestions += totalQuestions;
    refs.courseProgress.correctAnswers += correctAnswers;

    attemptHistory.push({
        userId,
        courseSlug: session.courseSlug,
        cardSlug: session.cardSlug,
        correctAnswers,
        totalQuestions,
        createdAt: new Date().toISOString()
    });

    const attemptsUsed = refs.cardProgress.attemptsUsed || 0;
    const courseReset = !completed && attemptsUsed >= maxAttempts;
    if (courseReset) {
        delete refs.progress[session.courseSlug];
        for (const [id, pending] of testSessions) {
            if (pending.userId === userId && pending.courseSlug === session.courseSlug && !pending.submittedAt) {
                testSessions.delete(id);
            }
        }
    }

    return {
        viewed: !courseReset,
        tested: !courseReset,
        correctAnswers,
        totalQuestions,
        completed: completed && !courseReset,
        attemptsUsed,
        attemptsRemaining: courseReset ? 0 : Math.max(0, maxAttempts - attemptsUsed),
        maxAttempts,
        courseReset,
        answers: score.answers
    };
}

function createCourse(authorId, payload) {
    const input = normalizeCoursePayload(payload, { requireSlug: true });
    if (getCourseBySlug(input.slug)) throw validationError('Курс с таким коротким адресом уже существует');
    const course = {
        id: input.slug,
        name: input.name,
        description: input.description,
        tag: input.category,
        category: input.category,
        image: input.imageUrl,
        maxAttempts: input.maxAttempts,
        createdBy: authorId,
        sections: input.sections.map((section) => ({
            id: section.slug,
            name: section.name,
            cards: section.cards.map((card) => ({
                id: card.slug,
                title: card.title,
                theory: card.theory,
                questionsPerAttempt: card.questionsPerAttempt,
                questions: card.questions.map((question) => ({
                    id: question.slug,
                    question: question.question,
                    options: [...question.options],
                    correct: question.correct
                }))
            }))
        }))
    };
    runtimeCourses.push(course);
    return serializeCourse(course, { includeCorrectAnswers: true, includeInternalIds: true });
}

function testContentSignature(sections) {
    return JSON.stringify(sections.map((section) => ({
        id: section.id,
        cards: section.cards.map((card) => ({
            id: card.id,
            questionsPerAttempt: card.questionsPerAttempt,
            questions: card.questions.map((question) => ({
                id: question.id,
                question: question.question,
                options: question.options,
                correct: question.correct
            }))
        }))
    })));
}

function replaceCourse(authorId, role, slug, payload) {
    const course = getCourseBySlug(slug);
    if (!course || (role !== 'admin' && course.createdBy !== authorId)) return null;
    const input = normalizeCoursePayload(payload);
    const oldSignature = testContentSignature(course.sections);

    course.name = input.name;
    course.description = input.description;
    course.category = input.category;
    course.tag = input.category;
    course.maxAttempts = input.maxAttempts;
    course.sections = input.sections.map((section) => ({
        id: section.dbId || section.slug,
        name: section.name,
        cards: section.cards.map((card) => ({
            id: card.dbId || card.slug,
            title: card.title,
            theory: card.theory,
            questionsPerAttempt: card.questionsPerAttempt,
            questions: card.questions.map((question) => ({
                id: question.dbId || question.slug,
                question: question.question,
                options: [...question.options],
                correct: question.correct
            }))
        }))
    }));

    if (oldSignature !== testContentSignature(course.sections)) {
        for (const progress of progressByUser.values()) delete progress[slug];
        for (const [id, session] of testSessions) {
            if (session.courseSlug === slug && !session.submittedAt) testSessions.delete(id);
        }
    }

    return serializeCourse(course, { includeCorrectAnswers: true, includeInternalIds: true });
}

function updateCourseMetadata(authorId, role, slug, payload) {
    const course = getCourseBySlug(slug);
    if (!course || (role !== 'admin' && course.createdBy !== authorId)) return null;

    const name = cleanText(payload.name);
    if (!name) {
        const error = new Error('Укажите название курса');
        error.status = 400;
        throw error;
    }

    course.name = name;
    course.description = cleanText(payload.description);
    course.category = cleanText(payload.category, 'общее');
    course.tag = course.category;
    course.maxAttempts = positiveInteger(payload.maxAttempts, 3, 20);
    return serializeCourse(course, { includeCorrectAnswers: true, includeInternalIds: true });
}

function deleteCourse(authorId, role, slug) {
    const course = getCourseBySlug(slug);
    if (!course || (role !== 'admin' && course.createdBy !== authorId)) return false;

    deletedCourseSlugs.add(slug);
    for (const progress of progressByUser.values()) {
        delete progress[slug];
    }
    for (const key of [...enrollments]) {
        if (key.endsWith(`:${slug}`)) enrollments.delete(key);
    }
    for (const [id, session] of testSessions) {
        if (session.courseSlug === slug) testSessions.delete(id);
    }
    return true;
}

function getTeacherStudentStats(authorId, role) {
    const users = [...demoUsers, ...runtimeUsers];
    const result = [];

    for (const enrollment of enrollments) {
        const separator = enrollment.indexOf(':');
        const userId = enrollment.slice(0, separator);
        const courseSlug = enrollment.slice(separator + 1);
        const user = users.find((item) => item.id === userId);
        const course = getCourseBySlug(courseSlug);
        if (!user || user.role !== 'student' || !course) continue;
        if (role !== 'admin' && course.createdBy !== authorId) continue;

        const courseProgress = (progressByUser.get(userId) || {})[courseSlug];
        const totalCards = course.sections.reduce((sum, section) => sum + section.cards.length, 0);
        let completedCards = 0;
        let correctAnswers = 0;
        let totalQuestions = 0;
        let lastActivity = null;

        for (const section of course.sections) {
            const sectionProgress = courseProgress && courseProgress.sections[section.id];
            for (const card of section.cards) {
                const cardProgress = sectionProgress && sectionProgress.cards[card.id];
                if (!cardProgress) continue;
                if (cardProgress.completed) completedCards += 1;
                if (cardProgress.tested) {
                    correctAnswers += Number(cardProgress.correctAnswers) || 0;
                    totalQuestions += Number(cardProgress.totalQuestions) || 0;
                }
                if (cardProgress.updatedAt && (!lastActivity || cardProgress.updatedAt > lastActivity)) {
                    lastActivity = cardProgress.updatedAt;
                }
            }
        }

        const attemptsCount = attemptHistory.filter((attempt) => (
            attempt.userId === userId && attempt.courseSlug === courseSlug
        )).length;
        const lastAttempt = attemptHistory
            .filter((attempt) => attempt.userId === userId && attempt.courseSlug === courseSlug)
            .at(-1);
        if (lastAttempt && (!lastActivity || lastAttempt.createdAt > lastActivity)) {
            lastActivity = lastAttempt.createdAt;
        }

        result.push({
            studentId: user.id,
            username: user.username,
            email: user.email,
            courseSlug,
            courseName: course.name,
            totalCards,
            completedCards,
            progressPercent: totalCards > 0 ? Math.round((completedCards / totalCards) * 100) : 0,
            correctAnswers,
            totalQuestions,
            successPercent: totalQuestions > 0 ? Math.round((correctAnswers / totalQuestions) * 100) : 0,
            attemptsCount,
            completed: totalCards > 0 && completedCards === totalCards,
            lastActivity
        });
    }

    return result.sort((left, right) => (
        String(right.lastActivity || '').localeCompare(String(left.lastActivity || ''))
        || left.username.localeCompare(right.username)
    ));
}

module.exports = {
    authenticateUser,
    createCourse,
    createUser,
    deleteCourse,
    getAllUsers,
    getCourseBySlug,
    getCourses,
    getPublicCourseBySlug,
    getPublicCourses,
    getTeacherCourse,
    getTeacherStudentStats,
    getUserById,
    getUserProgress,
    isDatabaseUnavailable,
    markCardViewed,
    replaceCourse,
    saveTestResult,
    startTest,
    updateCourseMetadata,
    updateUserRole,
    userExists
};
