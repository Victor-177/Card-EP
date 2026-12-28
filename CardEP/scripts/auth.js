// Система аутентификации через серверный API
const AuthManager = {
    lastError: '',

    // Регистрация пользователя
    async register(username, email, password) {
        this.lastError = '';

        try {
            const response = await window.CardEpApi.register({ username, email, password });
            window.CardEpApi.saveSession(response);
            return true;
        } catch (error) {
            this.lastError = error.message;
            return false;
        }
    },
    
    // Вход пользователя
    async login(username, password) {
        this.lastError = '';

        try {
            const response = await window.CardEpApi.login({ login: username, password });
            window.CardEpApi.saveSession(response);
            return true;
        } catch (error) {
            this.lastError = error.message;
            return false;
        }
    },
    
    // Выход
    logout() {
        window.CardEpApi.clearSession();
    },
    
    // Получить текущего пользователя
    getCurrentUser() {
        const session = localStorage.getItem('cardep_session');
        return session ? JSON.parse(session) : null;
    },
    
    // Проверить, авторизован ли пользователь
    isAuthenticated() {
        return this.getCurrentUser() !== null;
    },
    
    // Получить всех пользователей
    getUsers() {
        return [];
    }
};
