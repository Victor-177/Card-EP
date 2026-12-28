(function () {
    let teacherCourses = [];
    let teacherStudents = [];

    function element(tag, className, text) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined) node.textContent = text;
        return node;
    }

    function showNotice(message, isError = false) {
        const container = document.getElementById('teacher-notice');
        container.replaceChildren(element('div', `notice${isError ? ' error' : ''}`, message));
    }

    function actionButton(label, className, handler) {
        const button = element('button', `dashboard-button small ${className || ''}`.trim(), label);
        button.type = 'button';
        button.addEventListener('click', handler);
        return button;
    }

    function renderCourses() {
        const container = document.getElementById('teacher-courses');
        container.replaceChildren();
        if (teacherCourses.length === 0) {
            container.appendChild(element('div', 'entity-row', 'Курсов пока нет'));
            return;
        }

        teacherCourses.forEach((course) => {
            const row = element('div', 'entity-row');
            const header = element('div', 'entity-row-header');
            const summary = element('div');
            summary.appendChild(element('div', 'entity-row-title', course.name));
            summary.appendChild(element(
                'div',
                'entity-row-meta',
                `${course.category}, карточек: ${course.cards_count}, лимит попыток: ${course.max_attempts || 3}`
            ));

            const actions = element('div', 'dashboard-actions');
            actions.appendChild(actionButton('Открыть', '', () => {
                window.location.href = `course-geometry.html?course=${encodeURIComponent(course.slug)}`;
            }));
            actions.appendChild(actionButton('Изменить', 'secondary', () => {
                window.location.href = `course-editor.html?course=${encodeURIComponent(course.slug)}`;
            }));
            actions.appendChild(actionButton('Удалить', 'danger', () => removeCourse(course)));
            header.append(summary, actions);
            row.appendChild(header);
            container.appendChild(row);
        });
    }

    function formatDate(value) {
        if (!value) return 'нет данных';
        const date = new Date(value);
        if (Number.isNaN(date.getTime())) return 'нет данных';
        return date.toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' });
    }

    function renderStudents() {
        const container = document.getElementById('teacher-students');
        container.replaceChildren();
        const slug = document.getElementById('course-filter').value;
        const visible = teacherStudents.filter(row => !slug || row.courseSlug === slug);
        document.getElementById('export-stats').disabled = visible.length === 0;
        document.getElementById('export-state').textContent = 'Строк в отчёте: ' + visible.length;
        if (visible.length === 0) {
            container.appendChild(element('div', 'entity-row', 'В выбранных курсах пока нет результатов'));
            return;
        }

        visible.forEach((student) => {
            const row = element('div', 'entity-row');
            const header = element('div', 'entity-row-header');
            const summary = element('div');
            summary.appendChild(element('div', 'entity-row-title', `${student.username}: ${student.courseName}`));
            summary.appendChild(element(
                'div',
                'entity-row-meta',
                `${student.email} · ${student.completed ? 'курс завершён' : 'в процессе'} · попыток: ${student.attemptsCount}`
            ));
            header.appendChild(summary);

            const result = element('div', 'student-result');
            result.appendChild(element('strong', '', `${student.progressPercent}% курса`));
            result.appendChild(element('span', '', `Успешность: ${student.successPercent}%`));
            header.appendChild(result);
            row.appendChild(header);

            const progress = element('div', 'compact-progress');
            const fill = element('div', 'compact-progress-fill');
            fill.style.width = `${Math.min(100, Math.max(0, student.progressPercent))}%`;
            progress.appendChild(fill);
            row.appendChild(progress);
            row.appendChild(element('div', 'entity-row-meta', `Последняя активность: ${formatDate(student.lastActivity)}`));
            container.appendChild(row);
        });
    }

    function renderMetrics() {
        document.getElementById('teacher-course-count').textContent = teacherCourses.length;
        document.getElementById('teacher-student-count').textContent =
            new Set(teacherStudents.map((student) => student.studentId)).size;
        document.getElementById('teacher-completed-count').textContent =
            teacherStudents.filter((student) => student.completed).length;
    }

    async function loadTeacherDashboard() {
        const [coursesResponse, studentsResponse] = await Promise.all([
            window.CardEpApi.getTeacherCourses(),
            window.CardEpApi.getTeacherStudents()
        ]);
        teacherCourses = coursesResponse.courses || [];
        teacherStudents = studentsResponse.students || [];
        const filter = document.getElementById('course-filter');
        const selected = filter.value;
        filter.replaceChildren(new Option('Все курсы', ''));
        for (const course of teacherCourses) filter.add(new Option(course.name, course.slug));
        if (teacherCourses.some(c => c.slug === selected)) filter.value = selected;
        filter.disabled = false;
        renderCourses();
        renderStudents();
        renderMetrics();
    }

    async function removeCourse(course) {
        if (!window.confirm(`Удалить курс «${course.name}» вместе с прогрессом учеников?`)) return;
        try {
            await window.CardEpApi.deleteTeacherCourse(course.slug);
            showNotice('Курс удалён.');
            await loadTeacherDashboard();
        } catch (error) {
            showNotice(error.message, true);
        }
    }

    document.addEventListener('DOMContentLoaded', async () => {
        const user = AuthManager.getCurrentUser();
        if (!user) return void (window.location.href = 'login.html');
        if (!['teacher', 'admin'].includes(user.role)) return void (window.location.href = 'dashboard.html');

        document.getElementById('create-course').addEventListener('click', () => {
            window.location.href = 'course-editor.html';
        });

        const filter = document.getElementById('course-filter');
        const download = document.getElementById('export-stats');
        const state = document.getElementById('export-state');
        filter.addEventListener('change', renderStudents);
        download.addEventListener('click', async () => {
            filter.disabled = download.disabled = true;
            state.textContent = 'Подготовка файла…';
            try {
                const file = await window.CardEpApi.downloadStats(filter.value);
                const url = URL.createObjectURL(file);
                const link = document.createElement('a');
                link.download = 'CardEP-students.csv';
                link.href = url;
                document.body.append(link);
                link.click();
                link.remove();
                setTimeout(() => URL.revokeObjectURL(url), 60000);
                state.textContent = 'Файл CSV подготовлен';
            } catch (error) {
                state.textContent = 'Не удалось получить отчёт. ' + error.message;
            } finally {
                filter.disabled = download.disabled = false;
            }
        });

        const status = new URLSearchParams(window.location.search).get('status');
        if (status === 'created') showNotice('Курс создан и сохранён в базе данных.');
        if (status === 'updated') showNotice('Изменения курса сохранены.');

        try {
            await loadTeacherDashboard();
        } catch (error) {
            showNotice(error.message, true);
        }
    });
})();
