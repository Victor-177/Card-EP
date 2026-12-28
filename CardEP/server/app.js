const path = require('path');
const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const db = require('./db');
const fallbackStore = require('./services/fallback-store');
const {
    authRequired,
    optionalAuth,
    publicUser,
    requireRole,
    signUser
} = require('./middleware/auth');
const {
    createCourse,
    deleteCourse,
    getCourseBySlug,
    getCourses,
    getProgressForUser,
    getTeacherCourse,
    getTeacherStudentStats,
    markCardViewed,
    replaceCourse,
    saveTestResult,
    startTest,
    updateCourseMetadata
} = require('./services/courses');

const { studentCsv } = require('./services/student-csv');
const app = express();
const port = Number(process.env.PORT) || 3000;
const publicDir = path.join(__dirname, '..');

app.use(cors({
    origin: process.env.CORS_ORIGIN
        ? process.env.CORS_ORIGIN.split(',').map((origin) => origin.trim())
        : process.env.NODE_ENV !== 'production',
    credentials: true
}));
app.use(express.json({ limit: '5mb' }));

function asyncRoute(handler) {
    return (req, res, next) => {
        Promise.resolve(handler(req, res, next)).catch(next);
    };
}

app.get('/api/health', asyncRoute(async (req, res) => {
    try {
        await db.query('SELECT 1');
        res.json({
            status: 'ok',
            service: 'Card EP API',
            database: 'connected',
            date: new Date().toISOString()
        });
    } catch (error) {
        res.status(503).json({
            status: 'error',
            service: 'Card EP API',
            database: 'unavailable',
            date: new Date().toISOString()
        });
    }
}));

app.get('/favicon.ico', (req, res) => {
    res.status(204).end();
});

app.post('/api/auth/register', asyncRoute(async (req, res) => {
    const username = String(req.body.username || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    if (!username || !email || !password) {
        return res.status(400).json({ error: 'Name, email and password are required' });
    }

    if (password.length < 6) {
        return res.status(400).json({ error: 'Password must contain at least 6 characters' });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    try {
        const { rows } = await db.query(
            `INSERT INTO users (username, email, password_hash, role)
             VALUES ($1, $2, $3, 'student')
             RETURNING id, username, email, role, created_at`,
            [username, email, passwordHash]
        );

        const user = rows[0];
        res.status(201).json({
            user: publicUser(user),
            token: signUser(user)
        });
    } catch (error) {
        if (error.code === '23505') {
            return res.status(409).json({ error: 'User with this username or email already exists' });
        }

        if (fallbackStore.isDatabaseUnavailable(error)) {
            try {
                const user = fallbackStore.createUser({ username, email, password });
                return res.status(201).json({
                    user: publicUser(user),
                    token: signUser(user),
                    fallback: true
                });
            } catch (fallbackError) {
                return res.status(fallbackError.status || 500).json({ error: fallbackError.message });
            }
        }

        throw error;
    }
}));

app.post('/api/auth/login', asyncRoute(async (req, res) => {
    const entered = String(req.body.login || req.body.username || '').trim();
    const login = entered.toLowerCase();
    const password = String(req.body.password || '');

    if (!login || !password) {
        return res.status(400).json({ error: 'Login and password are required' });
    }

    let rows;
    try {
        ({ rows } = await db.query(
            `SELECT id, username, email, password_hash, role, created_at
             FROM users
             WHERE username = $2 OR LOWER(email) = $1
                OR LOWER(translate(username, 'АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ',
                                             'абвгдеёжзийклмнопрстуфхцчшщъыьэюя')) = $1
             ORDER BY (username = $2) DESC, (email = $1) DESC, created_at
             LIMIT 1`,
            [login, entered]
        ));
    } catch (error) {
        if (fallbackStore.isDatabaseUnavailable(error)) {
            const user = fallbackStore.authenticateUser(login, password);
            if (!user) {
                return res.status(401).json({ error: 'Invalid login or password' });
            }

            return res.json({
                user: publicUser(user),
                token: signUser(user),
                fallback: true
            });
        }

        throw error;
    }

    const user = rows[0];
    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
        return res.status(401).json({ error: 'Invalid login or password' });
    }

    res.json({
        user: publicUser(user),
        token: signUser(user)
    });
}));

app.get('/api/auth/me', authRequired, (req, res) => {
    res.json({ user: publicUser(req.user) });
});

app.get('/api/courses', optionalAuth, asyncRoute(async (req, res) => {
    try {
        const courses = await getCourses({ includeDrafts: req.user?.role === 'admin' });
        res.json({ courses });
    } catch (error) {
        if (fallbackStore.isDatabaseUnavailable(error)) {
            return res.json({ courses: fallbackStore.getPublicCourses(), fallback: true });
        }

        throw error;
    }
}));

app.get('/api/courses/:courseSlug', optionalAuth, asyncRoute(async (req, res) => {
    let course;
    try {
        course = await getCourseBySlug(req.params.courseSlug, {
            includeDrafts: req.user?.role === 'admin'
        });
    } catch (error) {
        if (fallbackStore.isDatabaseUnavailable(error)) {
            course = fallbackStore.getPublicCourseBySlug(req.params.courseSlug);
        } else {
            throw error;
        }
    }

    if (!course) {
        return res.status(404).json({ error: 'Course not found' });
    }

    res.json({ course });
}));

app.post(
    '/api/courses',
    authRequired,
    requireRole('teacher', 'admin'),
    asyncRoute(async (req, res) => {
        try {
            const course = await createCourse(req.user.id, req.body);
            res.status(201).json({ course });
        } catch (error) {
            if (error.code === '23505') {
                return res.status(409).json({ error: 'Course with this slug already exists' });
            }

            if (fallbackStore.isDatabaseUnavailable(error)) {
                return res.status(201).json({
                    course: fallbackStore.createCourse(req.user.id, req.body),
                    fallback: true
                });
            }

            throw error;
        }
    })
);

app.get('/api/progress', authRequired, asyncRoute(async (req, res) => {
    try {
        const progress = await getProgressForUser(req.user.id);
        res.json({ progress });
    } catch (error) {
        if (fallbackStore.isDatabaseUnavailable(error)) {
            return res.json({ progress: fallbackStore.getUserProgress(req.user.id), fallback: true });
        }

        throw error;
    }
}));

app.post('/api/progress/view', authRequired, asyncRoute(async (req, res) => {
    let refs;
    try {
        refs = await markCardViewed(
            req.user.id,
            req.body.courseId,
            req.body.sectionId,
            req.body.cardId
        );
    } catch (error) {
        if (fallbackStore.isDatabaseUnavailable(error)) {
            refs = fallbackStore.markCardViewed(req.user.id, req.body.courseId, req.body.sectionId, req.body.cardId);
            if (!refs) {
                return res.status(404).json({ error: 'Card not found' });
            }

            return res.json({ progress: fallbackStore.getUserProgress(req.user.id), fallback: true });
        }

        throw error;
    }

    if (!refs) {
        return res.status(404).json({ error: 'Card not found' });
    }

    res.json({ progress: await getProgressForUser(req.user.id) });
}));

app.post('/api/tests/start', authRequired, asyncRoute(async (req, res) => {
    let attempt;
    try {
        attempt = await startTest(
            req.user.id,
            req.body.courseId,
            req.body.sectionId,
            req.body.cardId
        );
    } catch (error) {
        if (fallbackStore.isDatabaseUnavailable(error)) {
            attempt = fallbackStore.startTest(
                req.user.id,
                req.body.courseId,
                req.body.sectionId,
                req.body.cardId
            );
            if (attempt) return res.json({ attempt, fallback: true });
        } else {
            throw error;
        }
    }

    if (!attempt) return res.status(404).json({ error: 'Карточка не найдена' });
    res.json({ attempt });
}));

app.post('/api/progress/test', authRequired, asyncRoute(async (req, res) => {
    let cardProgress;
    try {
        cardProgress = await saveTestResult(
            req.user.id,
            req.body.attemptId,
            req.body.answers
        );
    } catch (error) {
        if (fallbackStore.isDatabaseUnavailable(error)) {
            cardProgress = fallbackStore.saveTestResult(
                req.user.id,
                req.body.attemptId,
                req.body.answers
            );

            if (!cardProgress) {
                return res.status(404).json({ error: 'Card not found' });
            }

            return res.json({
                cardProgress,
                progress: fallbackStore.getUserProgress(req.user.id),
                fallback: true
            });
        }

        throw error;
    }

    if (!cardProgress) {
        return res.status(404).json({ error: 'Card not found' });
    }

    res.json({
        cardProgress,
        progress: await getProgressForUser(req.user.id)
    });
}));

app.get(
    '/api/teacher/courses',
    authRequired,
    requireRole('teacher', 'admin'),
    asyncRoute(async (req, res) => {
        let rows;
        try {
            ({ rows } = await db.query(
                `SELECT courses.slug, courses.name, courses.description, courses.category, courses.published,
                        courses.max_attempts,
                        COUNT(cards.id)::int AS cards_count
                 FROM courses
                 LEFT JOIN sections ON sections.course_id = courses.id
                 LEFT JOIN cards ON cards.section_id = sections.id
                 WHERE ($1::varchar = 'admin') OR courses.created_by = $2
                 GROUP BY courses.id
                 ORDER BY courses.created_at DESC`,
                [req.user.role, req.user.id]
            ));
        } catch (error) {
            if (fallbackStore.isDatabaseUnavailable(error)) {
                rows = fallbackStore.getCourses()
                    .filter((course) => req.user.role === 'admin' || course.createdBy === req.user.id)
                    .map((course) => ({
                        slug: course.id,
                        name: course.name,
                        description: course.description,
                        category: course.category,
                        max_attempts: course.maxAttempts,
                        published: true,
                        cards_count: course.sections.reduce((sum, section) => sum + section.cards.length, 0)
                    }));
            } else {
                throw error;
            }
        }

        res.json({ courses: rows });
    })
);

app.get(
    '/api/teacher/students.csv',
    authRequired,
    requireRole('teacher', 'admin'),
    asyncRoute(async (req, res) => {
        const slug = req.query.course;
        if (slug !== undefined && (typeof slug !== 'string' || !slug.trim() || slug.length > 120)) {
            return res.status(400).json({ error: 'Укажите один курс' });
        }
        // Start from the authorised set, even if a particular course was requested.
        const rows = await getTeacherStudentStats(req.user.id, req.user.role);
        const selected = slug === undefined ? rows : rows.filter(row => row.courseSlug === slug);
        res.set('Cache-Control', 'private, no-store');
        res.set('Content-Type', 'text/csv; charset=utf-8');
        res.set('Content-Disposition', 'attachment; filename="CardEP-students.csv"');
        res.send(studentCsv(selected));
    })
);

app.get(
    '/api/teacher/students',
    authRequired,
    requireRole('teacher', 'admin'),
    asyncRoute(async (req, res) => {
        try {
            const students = await getTeacherStudentStats(req.user.id, req.user.role);
            res.json({ students });
        } catch (error) {
            if (fallbackStore.isDatabaseUnavailable(error)) {
                return res.json({
                    students: fallbackStore.getTeacherStudentStats(req.user.id, req.user.role),
                    fallback: true
                });
            }

            throw error;
        }
    })
);

app.get(
    '/api/teacher/courses/:courseSlug',
    authRequired,
    requireRole('teacher', 'admin'),
    asyncRoute(async (req, res) => {
        let course;
        try {
            course = await getTeacherCourse(req.user.id, req.user.role, req.params.courseSlug);
        } catch (error) {
            if (fallbackStore.isDatabaseUnavailable(error)) {
                course = fallbackStore.getTeacherCourse(
                    req.user.id,
                    req.user.role,
                    req.params.courseSlug
                );
                if (course) return res.json({ course, fallback: true });
            } else {
                throw error;
            }
        }

        if (!course) {
            return res.status(404).json({ error: 'Курс не найден или недоступен для изменения' });
        }
        res.json({ course });
    })
);

app.put(
    '/api/teacher/courses/:courseSlug',
    authRequired,
    requireRole('teacher', 'admin'),
    asyncRoute(async (req, res) => {
        let course;
        try {
            course = await replaceCourse(
                req.user.id,
                req.user.role,
                req.params.courseSlug,
                req.body
            );
        } catch (error) {
            if (fallbackStore.isDatabaseUnavailable(error)) {
                course = fallbackStore.replaceCourse(
                    req.user.id,
                    req.user.role,
                    req.params.courseSlug,
                    req.body
                );
                if (course) return res.json({ course, fallback: true });
            } else {
                throw error;
            }
        }

        if (!course) {
            return res.status(404).json({ error: 'Курс не найден или недоступен для изменения' });
        }
        res.json({ course });
    })
);

app.patch(
    '/api/teacher/courses/:courseSlug',
    authRequired,
    requireRole('teacher', 'admin'),
    asyncRoute(async (req, res) => {
        let course;
        try {
            course = await updateCourseMetadata(
                req.user.id,
                req.user.role,
                req.params.courseSlug,
                req.body
            );
        } catch (error) {
            if (fallbackStore.isDatabaseUnavailable(error)) {
                course = fallbackStore.updateCourseMetadata(
                    req.user.id,
                    req.user.role,
                    req.params.courseSlug,
                    req.body
                );
                if (course) return res.json({ course, fallback: true });
            } else {
                throw error;
            }
        }

        if (!course) {
            return res.status(404).json({ error: 'Курс не найден или недоступен для изменения' });
        }

        res.json({ course });
    })
);

app.delete(
    '/api/teacher/courses/:courseSlug',
    authRequired,
    requireRole('teacher', 'admin'),
    asyncRoute(async (req, res) => {
        let deleted;
        try {
            deleted = await deleteCourse(req.user.id, req.user.role, req.params.courseSlug);
        } catch (error) {
            if (fallbackStore.isDatabaseUnavailable(error)) {
                deleted = fallbackStore.deleteCourse(
                    req.user.id,
                    req.user.role,
                    req.params.courseSlug
                );
                if (deleted) return res.json({ deleted: true, fallback: true });
            } else {
                throw error;
            }
        }

        if (!deleted) {
            return res.status(404).json({ error: 'Курс не найден или недоступен для удаления' });
        }

        res.json({ deleted: true });
    })
);

app.get(
    '/api/admin/users',
    authRequired,
    requireRole('admin'),
    asyncRoute(async (req, res) => {
        let rows;
        try {
            ({ rows } = await db.query(
                `SELECT id, username, email, role, created_at
                 FROM users
                 ORDER BY created_at DESC`
            ));
        } catch (error) {
            if (fallbackStore.isDatabaseUnavailable(error)) {
                rows = fallbackStore.getAllUsers();
            } else {
                throw error;
            }
        }

        res.json({ users: rows.map(publicUser) });
    })
);

app.patch(
    '/api/admin/users/:id/role',
    authRequired,
    requireRole('admin'),
    asyncRoute(async (req, res) => {
        const role = String(req.body.role || '').trim();
        if (!['student', 'teacher', 'admin'].includes(role)) {
            return res.status(400).json({ error: 'Invalid role' });
        }

        let rows;
        try {
            ({ rows } = await db.query(
                `UPDATE users
                 SET role = $1, updated_at = NOW()
                 WHERE id = $2
                 RETURNING id, username, email, role, created_at`,
                [role, req.params.id]
            ));
        } catch (error) {
            if (fallbackStore.isDatabaseUnavailable(error)) {
                const user = fallbackStore.updateUserRole(req.params.id, role);
                if (!user) {
                    return res.status(404).json({ error: 'User not found' });
                }

                return res.json({ user: publicUser(user), fallback: true });
            }

            throw error;
        }

        if (!rows[0]) {
            return res.status(404).json({ error: 'User not found' });
        }

        res.json({ user: publicUser(rows[0]) });
    })
);

app.get(
    '/api/admin/stats',
    authRequired,
    requireRole('admin'),
    asyncRoute(async (req, res) => {
        let rows;
        try {
            ({ rows } = await db.query(
                `SELECT
                    (SELECT COUNT(*)::int FROM users) AS users_count,
                    (SELECT COUNT(*)::int FROM users WHERE role = 'student') AS students_count,
                    (SELECT COUNT(*)::int FROM users WHERE role = 'teacher') AS teachers_count,
                    (SELECT COUNT(*)::int FROM courses) AS courses_count,
                    (SELECT COUNT(*)::int FROM test_attempts) AS attempts_count,
                    (SELECT COUNT(*)::int FROM card_progress WHERE completed = TRUE) AS completed_cards_count`
            ));
        } catch (error) {
            if (fallbackStore.isDatabaseUnavailable(error)) {
                const users = fallbackStore.getAllUsers();
                rows = [{
                    users_count: users.length,
                    students_count: users.filter((user) => user.role === 'student').length,
                    teachers_count: users.filter((user) => user.role === 'teacher').length,
                    courses_count: fallbackStore.getCourses().length,
                    attempts_count: 0,
                    completed_cards_count: 0
                }];
            } else {
                throw error;
            }
        }

        res.json({ stats: rows[0] });
    })
);

app.use((req, res, next) => {
    if (req.path.startsWith('/api/')) {
        return res.status(404).json({ error: 'API endpoint not found' });
    }
    next();
});

for (const directory of ['pages', 'styles', 'scripts', 'images', 'data', 'components']) {
    app.use(
        `/${directory}`,
        express.static(path.join(publicDir, directory), { dotfiles: 'deny' })
    );
}

app.get(['/', '/index.html'], (req, res) => {
    res.sendFile(path.join(publicDir, 'index.html'));
});

app.use((error, req, res, next) => {
    const status = error.status || 500;
    if (status >= 500) console.error(error);
    res.status(status).json({
        error: status === 500 ? 'Внутренняя ошибка сервера' : error.message
    });
});

if (require.main === module) {
    app.listen(port, '127.0.0.1', () => {
        console.log(`Card EP is running at http://127.0.0.1:${port}`);
    });
}

module.exports = app;
