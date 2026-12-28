// Основной JavaScript файл
document.addEventListener('DOMContentLoaded', function() {
    console.log('Сайт загружен');
    
    // Функция для обновления одиночного статического прогресс-бара
    window.updateStaticProgress = function(current, total) {
        const progressText = document.querySelector('.progress-text');
        const progressIndicator = document.querySelector('.progress-indicator');
        if (!progressText || !progressIndicator) return;

        const progressBarWidth = 260; // Ширина прогресс-бара
        const indicatorWidth = 20; // Ширина индикатора
        
        // Обновляем текст
        progressText.textContent = `прогресс: ${current}/${total}`;
        
        // Вычисляем позицию индикатора (0% = начало, 100% = конец минус ширина индикатора)
        const percentage = total > 0 ? current / total : 0;
        const maxPosition = progressBarWidth - indicatorWidth;
        const position = percentage * maxPosition;
        
        // Устанавливаем позицию индикатора
        progressIndicator.style.left = `${position}px`;
    };
    
    // Пример: можно обновить прогресс при клике на кнопку
    const courseButton = document.querySelector('.course-button');
    if (courseButton) {
        courseButton.addEventListener('click', function() {
            // Здесь можно добавить логику для увеличения прогресса
            console.log('Запись на курс');
        });
    }
});
