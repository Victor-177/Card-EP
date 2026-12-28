// Система управления прогрессом
const ProgressManager = {
    progressCache: {},
    loaded: false,

    async loadProgress() {
        if (!AuthManager.isAuthenticated()) {
            this.progressCache = {};
            this.loaded = true;
            return this.progressCache;
        }

        try {
            const response = await window.CardEpApi.getProgress();
            this.progressCache = response.progress || {};
        } catch (error) {
            console.warn('Не удалось загрузить прогресс:', error.message);
            this.progressCache = {};
        }

        this.loaded = true;
        return this.progressCache;
    },

    // Получить прогресс пользователя
    getProgress() {
        return this.progressCache || {};
    },

    // Сохранить прогресс
    saveProgress(progress) {
        this.progressCache = progress;
    },

    // Инициализировать прогресс для курса
    initCourseProgress(courseId) {
        const progress = this.getProgress();
        if (!progress[courseId]) {
            progress[courseId] = {
                sections: {},
                totalCards: 0,
                completedCards: 0,
                totalQuestions: 0,
                correctAnswers: 0
            };
            this.saveProgress(progress);
        }
        return progress[courseId];
    },

    // Инициализировать прогресс для раздела
    initSectionProgress(courseId, sectionId) {
        const courseProgress = this.initCourseProgress(courseId);
        if (!courseProgress.sections[sectionId]) {
            courseProgress.sections[sectionId] = {
                cards: {},
                totalCards: 0,
                completedCards: 0,
                viewedCards: 0
            };
            this.saveProgress(this.getProgress());
        }
        return courseProgress.sections[sectionId];
    },

    // Отметить карточку как просмотренную (теория)
    async markCardViewed(courseId, sectionId, cardId) {
        const progress = this.getProgress();
        const courseProgress = this.initCourseProgress(courseId);
        const sectionProgress = this.initSectionProgress(courseId, sectionId);

        if (!sectionProgress.cards[cardId]) {
            sectionProgress.cards[cardId] = {
                viewed: false,
                tested: false,
                correctAnswers: 0,
                totalQuestions: 0
            };
        }

        // Если карточка еще не просмотрена, добавляем небольшой прогресс
        if (!sectionProgress.cards[cardId].viewed) {
            sectionProgress.cards[cardId].viewed = true;
            sectionProgress.viewedCards = (sectionProgress.viewedCards || 0) + 1;
            this.saveProgress(progress);
        }

        if (AuthManager.isAuthenticated() && window.CardEpApi) {
            try {
                const response = await window.CardEpApi.markCardViewed({ courseId, sectionId, cardId });
                this.progressCache = response.progress || this.progressCache;
            } catch (error) {
                console.warn('Не удалось сохранить просмотр карточки:', error.message);
            }
        }

        return sectionProgress.cards[cardId];
    },

    // Сервер проверяет ответы и возвращает авторитетный результат.
    async saveTestResult(attemptId, answers) {
        if (!AuthManager.isAuthenticated() || !window.CardEpApi) {
            throw new Error('Для прохождения теста необходимо войти в аккаунт');
        }

        const response = await window.CardEpApi.saveTestResult({ attemptId, answers });
        this.progressCache = response.progress || this.progressCache;
        return response.cardProgress;
    },

    // Получить прогресс карточки
    getCardProgress(courseId, sectionId, cardId) {
        const progress = this.getProgress();
        const courseProgress = progress[courseId];
        if (!courseProgress) return null;
        const sectionProgress = courseProgress.sections[sectionId];
        if (!sectionProgress) return null;
        return sectionProgress.cards[cardId] || null;
    },

    // Получить прогресс раздела
    getSectionProgress(courseId, sectionId) {
        const progress = this.getProgress();
        const courseProgress = progress[courseId];
        if (!courseProgress) return null;
        return courseProgress.sections[sectionId] || null;
    },

    // Получить общий прогресс курса
    getCourseProgress(courseId) {
        const progress = this.getProgress();
        return progress[courseId] || null;
    },

    // Вычислить процент прогресса раздела
    calculateSectionProgress(courseId, sectionId) {
        const course = getCourseData(courseId);
        if (!course) return 0;
        
        const section = course.sections.find(s => s.id === sectionId);
        if (!section) return 0;
        
        const sectionProgress = this.getSectionProgress(courseId, sectionId);
        if (!sectionProgress) return 0;
        
        const totalCards = section.cards.length;
        let completedCards = 0;
        
        // Пересчитываем завершенные карточки
        section.cards.forEach(card => {
            const cardProgress = this.getCardProgress(courseId, sectionId, card.id);
            if (cardProgress && 
                cardProgress.tested && 
                cardProgress.correctAnswers === cardProgress.totalQuestions && 
                cardProgress.totalQuestions > 0) {
                completedCards++;
            }
        });
        
        // Обновляем счетчик
        sectionProgress.completedCards = completedCards;
        this.saveProgress(this.getProgress());
        
        if (totalCards === 0) return 0;
        return Math.round((completedCards / totalCards) * 100);
    },

    // Вычислить процент прогресса курса
    calculateCourseProgress(courseId) {
        const courseProgress = this.getCourseProgress(courseId);
        if (!courseProgress) return 0;
        
        const course = getCourseData(courseId);
        if (!course) return 0;

        let totalCards = 0;
        let completedCards = 0;

        course.sections.forEach(section => {
            const sectionProgress = this.getSectionProgress(courseId, section.id);
            if (sectionProgress) {
                totalCards += section.cards.length;
                completedCards += sectionProgress.completedCards || 0;
            } else {
                totalCards += section.cards.length;
            }
        });

        if (totalCards === 0) return 0;
        return Math.round((completedCards / totalCards) * 100);
    },

    // Инициализировать общее количество карточек
    initializeTotalCards(courseId) {
        const course = getCourseData(courseId);
        if (!course) return;

        const progress = this.getProgress();
        const courseProgress = this.initCourseProgress(courseId);

        let totalCards = 0;
        course.sections.forEach(section => {
            const sectionProgress = this.initSectionProgress(courseId, section.id);
            if (!sectionProgress.totalCards || sectionProgress.totalCards !== section.cards.length) {
                sectionProgress.totalCards = section.cards.length;
            }
            totalCards += section.cards.length;
        });

        courseProgress.totalCards = totalCards;
        this.saveProgress(progress);
    },

    // Обновить прогресс-бар раздела
    updateSectionProgressBar(courseId, sectionId) {
        const sectionProgress = this.getSectionProgress(courseId, sectionId);
        if (!sectionProgress) return 0;
        
        const course = getCourseData(courseId);
        if (!course) return 0;
        
        const section = course.sections.find(s => s.id === sectionId);
        if (!section) return 0;

        let completedCards = 0;
        section.cards.forEach(card => {
            const cardProgress = this.getCardProgress(courseId, sectionId, card.id);
            if (cardProgress && cardProgress.tested && 
                cardProgress.correctAnswers === cardProgress.totalQuestions && 
                cardProgress.totalQuestions > 0) {
                completedCards++;
            }
        });

        sectionProgress.completedCards = completedCards;
        this.saveProgress(this.getProgress());
        
        return Math.round((completedCards / section.cards.length) * 100);
    }
};
