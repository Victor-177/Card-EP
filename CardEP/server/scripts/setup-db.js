const fs = require('fs');
const path = require('path');
const vm = require('vm');
const bcrypt = require('bcryptjs');
const db = require('../db');
const { slugify } = require('../services/courses');

const rootDir = path.join(__dirname, '..', '..');

function loadSourceCourses() {
    const dataPath = path.join(rootDir, 'server', 'data', 'courses-data.js');
    const source = fs.readFileSync(dataPath, 'utf8');
    return vm.runInNewContext(`${source}\n;coursesData;`, { window: {}, console });
}

async function upsertDemoUsers(client) {
    const users = [
        ['student', 'student@cardep.local', 'student123', 'student'],
        ['teacher', 'teacher@cardep.local', 'teacher123', 'teacher'],
        ['admin', 'admin@cardep.local', 'admin123', 'admin']
    ];

    const result = {};
    for (const [username, email, password, role] of users) {
        const passwordHash = await bcrypt.hash(password, 10);
        const { rows } = await client.query(
            `INSERT INTO users (username, email, password_hash, role)
             VALUES ($1, $2, $3, $4)
             ON CONFLICT (username)
             DO UPDATE SET username = EXCLUDED.username
             RETURNING id`,
            [username, email, passwordHash, role]
        );
        result[role] = rows[0].id;
    }

    return result;
}

async function seedCourses(client, coursesData, teacherId) {
    for (const sourceCourse of Object.values(coursesData)) {
        const courseSlug = sourceCourse.id;
        const { rows: courseRows } = await client.query(
            `INSERT INTO courses
                (slug, name, description, category, image_url, max_attempts, created_by, published)
             VALUES ($1, $2, $3, $4, $5, $6, $7, TRUE)
             ON CONFLICT (slug)
             DO UPDATE SET
                name = EXCLUDED.name,
                description = EXCLUDED.description,
                category = EXCLUDED.category,
                image_url = EXCLUDED.image_url,
                max_attempts = EXCLUDED.max_attempts,
                created_by = COALESCE(courses.created_by, EXCLUDED.created_by),
                updated_at = NOW()
             RETURNING id`,
            [
                courseSlug,
                sourceCourse.name,
                sourceCourse.description || '',
                courseSlug === 'information_theory' ? 'информатика' : 'геометрия',
                '../images/course-background.svg',
                Number(sourceCourse.maxAttempts) || 3,
                teacherId
            ]
        );

        const courseId = courseRows[0].id;
        await client.query('DELETE FROM sections WHERE course_id = $1', [courseId]);

        for (let sectionIndex = 0; sectionIndex < sourceCourse.sections.length; sectionIndex += 1) {
            const sourceSection = sourceCourse.sections[sectionIndex];
            const { rows: sectionRows } = await client.query(
                `INSERT INTO sections (course_id, slug, name, position)
                 VALUES ($1, $2, $3, $4)
                 RETURNING id`,
                [courseId, sourceSection.id, sourceSection.name, sectionIndex]
            );

            for (let cardIndex = 0; cardIndex < sourceSection.cards.length; cardIndex += 1) {
                const sourceCard = sourceSection.cards[cardIndex];
                const { rows: cardRows } = await client.query(
                    `INSERT INTO cards
                        (section_id, slug, title, theory, questions_per_attempt, position)
                     VALUES ($1, $2, $3, $4, $5, $6)
                     RETURNING id`,
                    [
                        sectionRows[0].id,
                        sourceCard.id,
                        sourceCard.title,
                        sourceCard.theory,
                        Number(sourceCard.questionsPerAttempt)
                            || Math.min(3, Math.max(1, (sourceCard.questions || []).length)),
                        cardIndex
                    ]
                );

                const questions = Array.isArray(sourceCard.questions) ? sourceCard.questions : [];
                for (let questionIndex = 0; questionIndex < questions.length; questionIndex += 1) {
                    const sourceQuestion = questions[questionIndex];
                    const { rows: questionRows } = await client.query(
                        `INSERT INTO questions (card_id, slug, question, position)
                         VALUES ($1, $2, $3, $4)
                         RETURNING id`,
                        [
                            cardRows[0].id,
                            sourceQuestion.id || slugify(`question-${questionIndex + 1}`),
                            sourceQuestion.question,
                            questionIndex
                        ]
                    );

                    for (let optionIndex = 0; optionIndex < sourceQuestion.options.length; optionIndex += 1) {
                        await client.query(
                            `INSERT INTO question_options (question_id, text, is_correct, position)
                             VALUES ($1, $2, $3, $4)`,
                            [
                                questionRows[0].id,
                                sourceQuestion.options[optionIndex],
                                optionIndex === sourceQuestion.correct,
                                optionIndex
                            ]
                        );
                    }
                }
            }
        }
    }
}

async function main() {
    const schemaPath = path.join(rootDir, 'database', 'schema.sql');
    const schema = fs.readFileSync(schemaPath, 'utf8');
    const coursesData = loadSourceCourses();

    await db.transaction(async (client) => {
        await client.query(schema);
        const demoUsers = await upsertDemoUsers(client);
        const shouldSkipExistingCourses = process.env.SKIP_RESEED_IF_COURSES === '1';
        const { rows } = await client.query('SELECT COUNT(*)::int AS count FROM courses');
        const coursesExist = rows[0].count > 0;

        if (!shouldSkipExistingCourses || !coursesExist) {
            await seedCourses(client, coursesData, demoUsers.teacher);
        } else {
            console.log('Courses already exist; skipping seed.');
        }
    });

    console.log('Database is ready.');
    console.log('Demo accounts: student/student123, teacher/teacher123, admin/admin123');
}

main()
    .catch((error) => {
        console.error(error);
        process.exitCode = 1;
    })
    .finally(async () => {
        await db.pool.end();
    });
