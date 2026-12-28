const fs = require('fs');
const path = require('path');

const rootDir = path.join(__dirname, '..', '..');
const requiredFiles = [
    'package.json',
    '.env.example',
    'database/schema.sql',
    'LOCAL_SETUP.md',
    'START_CardEP.cmd',
    'server/app.js',
    'server/services/student-csv.js',
    'test/export.test.js',
    'test/api.test.js',
    'test/browser.test.js',
    'test/fixture.js',
    'README.md',
    'package-lock.json',
    'server/db.js',
    'server/scripts/create-local-db.js',
    'server/services/course-input.js',
    'server/services/courses.js',
    'server/services/test-engine.js',
    'server/data/courses-data.js',
    'scripts/api.js',
    'scripts/auth.js',
    'scripts/progress.js',
    'pages/dashboard.html',
    'pages/teacher.html',
    'pages/course-editor.html',
    'pages/admin.html',
    'tools/local-start.ps1'
];

const missing = requiredFiles.filter((filePath) => {
    return !fs.existsSync(path.join(rootDir, filePath));
});

if (missing.length > 0) {
    console.error(`Missing required files:\n${missing.join('\n')}`);
    process.exit(1);
}

const schema = fs.readFileSync(path.join(rootDir, 'database', 'schema.sql'), 'utf8');
const tables = [
    'users',
    'courses',
    'sections',
    'cards',
    'questions',
    'card_progress',
    'test_sessions',
    'test_attempts'
];
const missingTables = tables.filter((table) => !schema.includes(`CREATE TABLE IF NOT EXISTS ${table}`));

if (missingTables.length > 0) {
    console.error(`Schema does not define tables: ${missingTables.join(', ')}`);
    process.exit(1);
}

console.log('Project structure check passed.');
