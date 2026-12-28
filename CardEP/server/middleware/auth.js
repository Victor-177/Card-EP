const jwt = require('jsonwebtoken');
const db = require('../db');
const fallbackStore = require('../services/fallback-store');

if (process.env.NODE_ENV === 'production' && !process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET is required in production');
}

const JWT_SECRET = process.env.JWT_SECRET || 'cardep-development-secret';

function publicUser(user) {
    if (!user) return null;
    return {
        id: user.id,
        username: user.username,
        email: user.email,
        role: user.role,
        createdAt: user.created_at
    };
}

function signUser(user) {
    return jwt.sign(
        { userId: user.id, role: user.role },
        JWT_SECRET,
        { expiresIn: '7d' }
    );
}

function getToken(req) {
    const header = req.headers.authorization || '';
    if (!header.startsWith('Bearer ')) return null;
    return header.slice(7);
}

async function loadUserFromToken(req) {
    const token = getToken(req);
    if (!token) return null;

    const payload = jwt.verify(token, JWT_SECRET);
    let rows;
    try {
        ({ rows } = await db.query(
            'SELECT id, username, email, role, created_at FROM users WHERE id = $1',
            [payload.userId]
        ));
    } catch (error) {
        if (fallbackStore.isDatabaseUnavailable(error)) {
            return fallbackStore.getUserById(payload.userId);
        }

        throw error;
    }

    return rows[0] || null;
}

async function optionalAuth(req, res, next) {
    try {
        req.user = await loadUserFromToken(req);
        next();
    } catch (error) {
        req.user = null;
        next();
    }
}

async function authRequired(req, res, next) {
    try {
        const user = await loadUserFromToken(req);
        if (!user) {
            return res.status(401).json({ error: 'Нужно войти в аккаунт' });
        }

        req.user = user;
        next();
    } catch (error) {
        return res.status(401).json({ error: 'Сессия недействительна' });
    }
}

function requireRole(...roles) {
    return (req, res, next) => {
        if (!req.user || !roles.includes(req.user.role)) {
            return res.status(403).json({ error: 'Недостаточно прав' });
        }

        next();
    };
}

module.exports = {
    authRequired,
    optionalAuth,
    publicUser,
    requireRole,
    signUser
};
