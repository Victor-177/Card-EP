// Скрипт для обновления шапки с информацией об авторизации
function updateHeaderAuth() {
    const user = AuthManager.getCurrentUser();
    const headerIcon = document.querySelector('.header-icon');
    const loginButton = Array.from(document.querySelectorAll('.header-button')).find(btn => 
        btn.textContent.includes('Войти')
    );
    
    const isInsidePages = window.location.pathname.includes('/pages/');
    const pagePath = (fileName) => isInsidePages ? fileName : `pages/${fileName}`;
    const roleLabels = {
        student: 'ученик',
        teacher: 'учитель',
        admin: 'администратор'
    };
    const roleCabinets = {
        student: 'dashboard.html',
        teacher: 'teacher.html',
        admin: 'admin.html'
    };
    
    if (user) {
        // Обновляем иконку пользователя
        if (headerIcon) {
            const userInfo = headerIcon.querySelector('.user-info');
            if (!userInfo) {
                const userInfoDiv = document.createElement('div');
                userInfoDiv.className = 'user-info';
                userInfoDiv.innerHTML = `
                    <div class="user-name"></div>
                    <div class="user-role">${roleLabels[user.role] || user.role || 'ученик'}</div>
                    <button class="logout-btn" onclick="handleLogout()">Выйти</button>
                `;
                headerIcon.innerHTML = '';
                userInfoDiv.querySelector('.user-name').textContent = user.username;
                headerIcon.appendChild(userInfoDiv);
            }
        }
        
        // Обновляем кнопку "Войти"
        if (loginButton) {
            loginButton.textContent = 'Кабинет';
            loginButton.onclick = function() {
                window.location.href = pagePath(roleCabinets[user.role] || 'dashboard.html');
            };
        }
    } else {
        // Восстанавливаем иконку по умолчанию
        if (headerIcon && !headerIcon.querySelector('.header-icon-circle')) {
            headerIcon.innerHTML = `
                <div class="header-icon-circle"></div>
                <div class="header-icon-rectangle"></div>
                <svg viewBox="0 0 65 74" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M32.5 0C14.55 0 0 14.55 0 32.5C0 50.45 14.55 65 32.5 65C50.45 65 65 50.45 65 32.5C65 14.55 50.45 0 32.5 0ZM32.5 20C38.35 20 43 24.65 43 30.5C43 36.35 38.35 41 32.5 41C26.65 41 22 36.35 22 30.5C22 24.65 26.65 20 32.5 20ZM32.5 55C25.5 55 19.5 51.5 16.5 46C17.5 40.5 23.5 36 32.5 36C41.5 36 47.5 40.5 48.5 46C45.5 51.5 39.5 55 32.5 55Z" fill="#585858"/>
                </svg>
            `;
        }
        
        // Восстанавливаем кнопку "Войти"
        if (loginButton) {
            loginButton.textContent = 'Войти';
            loginButton.onclick = function() {
                window.location.href = pagePath('login.html');
            };
        }
    }
}

function handleLogout() {
    AuthManager.logout();
    window.location.reload();
}

// Обновляем шапку при загрузке страницы
document.addEventListener('DOMContentLoaded', function() {
    if (typeof AuthManager !== 'undefined') {
        updateHeaderAuth();
    }
});
