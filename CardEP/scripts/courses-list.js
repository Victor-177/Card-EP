// Система управления списком курсов
const CoursesList = {
    // Получить все курсы
    getAllCourses() {
        return getAllCourseData().map(course => {
            const progress = ProgressManager.getCourseProgress(course.id);
            const progressPercent = ProgressManager.calculateCourseProgress(course.id);
            const completedCards = progress ? (progress.completedCards || 0) : 0;
            
            // Подсчитываем общее количество карточек
            const courseData = getCourseData(course.id);
            let totalCards = 0;
            if (courseData) {
                courseData.sections.forEach(section => {
                    totalCards += section.cards.length;
                });
            }

            return {
                id: course.id,
                name: course.name,
                tag: course.tag || course.category || course.name,
                description: Array.isArray(course.description)
                    ? course.description
                    : String(course.description || '').split('\n').filter(Boolean),
                image: this.getCourseImage(course.image),
                progress: completedCards,
                totalCards: totalCards,
                progressPercent: progressPercent
            };
        });
    },

    getCourseImage(image) {
        const fallback = window.location.pathname.includes('/pages/')
            ? '../images/course-background.svg'
            : 'images/course-background.svg';

        if (!image) return fallback;
        if (!window.location.pathname.includes('/pages/') && image.startsWith('../')) {
            return image.replace('../', '');
        }
        return image;
    },

    // Фильтрация курсов
    filterCourses(courses, searchText, filterTag) {
        let filtered = courses;

        // Поиск по тексту
        if (searchText && searchText.trim()) {
            const searchLower = searchText.toLowerCase();
            filtered = filtered.filter(course => 
                course.name.toLowerCase().includes(searchLower) ||
                course.tag.toLowerCase().includes(searchLower) ||
                course.description.some(desc => desc.toLowerCase().includes(searchLower))
            );
        }

        // Фильтр по тегу
        if (filterTag && filterTag !== 'all') {
            filtered = filtered.filter(course => 
                course.tag.toLowerCase() === filterTag.toLowerCase()
            );
        }

        return filtered;
    },

    // Сортировка курсов
    sortCourses(courses, sortBy) {
        const sorted = [...courses];

        switch(sortBy) {
            case 'name':
                sorted.sort((a, b) => a.name.localeCompare(b.name));
                break;
            case 'progress':
                sorted.sort((a, b) => b.progressPercent - a.progressPercent);
                break;
            case 'newest':
                // Можно добавить дату создания курса
                break;
            default:
                break;
        }

        return sorted;
    },

    // Отобразить курсы
    renderCourses(container, courses) {
        container.innerHTML = '';

        if (courses.length === 0) {
            container.innerHTML = '<div style="text-align: center; padding: 40px; color: #666;">Курсы не найдены</div>';
            return;
        }

        // Группируем курсы по рядам (по 3 в ряд)
        const rows = [];
        for (let i = 0; i < courses.length; i += 3) {
            rows.push(courses.slice(i, i + 3));
        }

        rows.forEach(row => {
            const rowDiv = document.createElement('div');
            rowDiv.className = 'courses-row';

            row.forEach(course => {
                const card = this.createCourseCard(course);
                rowDiv.appendChild(card);
            });

            container.appendChild(rowDiv);
        });
    },

    // Создать карточку курса
    createCourseCard(course) {
        const card = document.createElement('div');
        card.className = 'course-card';
        card.onclick = () => this.openCourse(course.id);

        const progressPercent = course.progressPercent || 0;
        const progressText = `прогресс: ${course.progress}/${course.totalCards}`;

        card.innerHTML = `
            <div class="course-background">
                <img src="${course.image}" alt="Фон курса">
            </div>
            <div class="course-tag">
                <span>${course.tag}</span>
            </div>
            <div class="course-description">
                ${course.description.map(desc => `<p>${desc}</p>`).join('')}
            </div>
            <button class="course-button" onclick="event.stopPropagation(); CoursesList.openCourse('${course.id}')">записаться на курс</button>
            <div class="progress-section">
                <div class="progress-text">${progressText}</div>
                <div class="progress-bar-container">
                    <div class="progress-bar-background"></div>
                    <div class="progress-bar-fill" style="width: ${progressPercent}%"></div>
                    <div class="progress-indicator" style="left: ${progressPercent}%"></div>
                </div>
            </div>
        `;

        return card;
    },

    // Открыть курс
    openCourse(courseId) {
        let coursePage = 'course-geometry.html';
        if (courseId === 'information_theory') {
            coursePage = 'course-information-theory.html';
        } else if (courseId !== 'geometry') {
            coursePage = 'course-geometry.html';
        }

        const prefix = window.location.pathname.includes('/pages/') ? '' : 'pages/';
        window.location.href = `${prefix}${coursePage}?course=${courseId}`;
    }
};
