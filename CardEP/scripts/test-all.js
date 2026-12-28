// Быстрая проверка клиентской части из консоли браузера: CardEpSmokeTest.runAll()
const CardEpSmokeTest = {
    async runAll() {
        const results = [];

        if (!window.CardEpApi) {
            results.push('API-клиент не подключен');
        } else {
            results.push(`API base: ${window.CardEpApi.apiBaseUrl}`);
        }

        if (window.CoursesRepository) {
            const courses = await CoursesRepository.loadCourses();
            results.push(`Курсы загружены: ${courses.length}`);
        }

        if (window.ProgressManager && AuthManager.isAuthenticated()) {
            const progress = await ProgressManager.loadProgress();
            results.push(`Прогресс загружен: ${Object.keys(progress).length} курс(ов)`);
        } else {
            results.push('Прогресс проверяется после входа в аккаунт');
        }

        console.log(results.join('\n'));
        return results;
    }
};

window.CardEpSmokeTest = CardEpSmokeTest;
