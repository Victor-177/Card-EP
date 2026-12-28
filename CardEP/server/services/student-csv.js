'use strict';

const headings = ['Ученик', 'Курс', 'Прогресс, %', 'Успешность, %', 'Попытки', 'Статус', 'Последняя активность (UTC)'];

function cell(value) {
    let text = String(value ?? '');
    // Spreadsheet programs may treat a user-entered name as a formula.
    if (/^[\s\uFEFF]*[=+\-@]|^[\t\r\n]/u.test(text)) text = "'" + text;
    return '"' + text.replace(/"/g, '""') + '"';
}

function studentCsv(students) {
    const rows = [headings, ...students.map(s => [
        s.username, s.courseName, s.progressPercent, s.successPercent,
        s.attemptsCount, s.completed ? 'Завершён' : 'В процессе',
        s.lastActivity ? new Date(s.lastActivity).toISOString() : ''
    ])];
    return '\uFEFF' + rows.map(row => row.map(cell).join(';')).join('\r\n') + '\r\n';
}
module.exports = { studentCsv };
