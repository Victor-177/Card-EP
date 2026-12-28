// Единый клиент для работы с серверным API Card EP
(function () {
    const TOKEN_KEY = 'cardep_token';
    const SESSION_KEY = 'cardep_session';
    const defaultBaseUrl = window.location.protocol === 'file:'
        ? 'http://localhost:3000/api'
        : `${window.location.origin}/api`;

    const apiBaseUrl = window.CARDEP_API_URL || window.CARDED_API_URL || defaultBaseUrl;

    // Preserve a saved session when upgrading this installation.
    if (!localStorage.getItem(TOKEN_KEY) && localStorage.getItem('carded_token') && localStorage.getItem('carded_session')) {
        localStorage.setItem(TOKEN_KEY, localStorage.getItem('carded_token'));
        localStorage.setItem(SESSION_KEY, localStorage.getItem('carded_session'));
    }
    localStorage.removeItem('carded_token');
    localStorage.removeItem('carded_session');

    function getToken() {
        return localStorage.getItem(TOKEN_KEY);
    }

    function saveSession(data) {
        localStorage.setItem(TOKEN_KEY, data.token);
        localStorage.setItem(SESSION_KEY, JSON.stringify({
            ...data.user,
            loginTime: new Date().toISOString()
        }));
    }

    function clearSession() {
        localStorage.removeItem(TOKEN_KEY);
        localStorage.removeItem(SESSION_KEY);
    }

    async function request(path, options = {}) {
        const headers = {
            'Content-Type': 'application/json',
            ...(options.headers || {})
        };

        const token = getToken();
        if (token) {
            headers.Authorization = `Bearer ${token}`;
        }

        const response = await fetch(`${apiBaseUrl}${path}`, {
            method: options.method || 'GET',
            headers,
            body: options.body ? JSON.stringify(options.body) : undefined
        });

        if (options.csv && response.ok) {
            if (!response.headers.get('content-type')?.startsWith('text/csv')) throw new Error('Ожидался файл CSV');
            return response.blob();
        }
        const text = await response.text();
        const data = text ? JSON.parse(text) : {};

        if (!response.ok) {
            throw new Error(data.error || 'Ошибка запроса к серверу');
        }

        return data;
    }

    window.CardEpApi = {
        apiBaseUrl,
        clearSession,
        getToken,
        saveSession,
        request,
        register: (payload) => request('/auth/register', { method: 'POST', body: payload }),
        login: (payload) => request('/auth/login', { method: 'POST', body: payload }),
        getMe: () => request('/auth/me'),
        getCourses: () => request('/courses'),
        getCourse: (courseSlug) => request(`/courses/${encodeURIComponent(courseSlug)}`),
        getProgress: () => request('/progress'),
        markCardViewed: (payload) => request('/progress/view', { method: 'POST', body: payload }),
        startTest: (payload) => request('/tests/start', { method: 'POST', body: payload }),
        saveTestResult: (payload) => request('/progress/test', { method: 'POST', body: payload }),
        getTeacherCourses: () => request('/teacher/courses'),
        getTeacherCourse: (courseSlug) => request(`/teacher/courses/${encodeURIComponent(courseSlug)}`),
        downloadStats: (slug) => request('/teacher/students.csv' +
            (slug ? '?course=' + encodeURIComponent(slug) : ''), { csv: true }),
        getTeacherStudents: () => request('/teacher/students'),
        createCourse: (payload) => request('/courses', { method: 'POST', body: payload }),
        updateTeacherCourse: (courseSlug, payload) => request(`/teacher/courses/${encodeURIComponent(courseSlug)}`, {
            method: 'PUT',
            body: payload
        }),
        deleteTeacherCourse: (courseSlug) => request(`/teacher/courses/${encodeURIComponent(courseSlug)}`, {
            method: 'DELETE'
        }),
        getAdminStats: () => request('/admin/stats'),
        getAdminUsers: () => request('/admin/users'),
        updateUserRole: (userId, role) => request(`/admin/users/${userId}/role`, {
            method: 'PATCH',
            body: { role }
        })
    };
})();
