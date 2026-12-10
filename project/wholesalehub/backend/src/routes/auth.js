const express = require('express');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const { query, queryOne, transaction } = require('../db');
const { authenticate, generateToken } = require('../middleware/auth');
const { validate, registerSchema, loginSchema, forgotPasswordSchema, resetPasswordSchema } = require('../middleware/validate');
const { avatarUpload, getFileUrl } = require('../middleware/upload');

const router = express.Router();

let resetTableReady = false;
async function ensurePasswordResetsTable() {
  if (resetTableReady) return;
  await query(`
    CREATE TABLE IF NOT EXISTS password_resets (
      id INT AUTO_INCREMENT PRIMARY KEY,
      user_id INT NOT NULL,
      token_hash VARCHAR(64) NOT NULL,
      expires_at TIMESTAMP NOT NULL,
      used_at TIMESTAMP NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      INDEX idx_token_hash (token_hash),
      INDEX idx_user_id (user_id)
    )
  `);
  resetTableReady = true;
}

function hashResetCode(code) {
  return crypto.createHash('sha256').update(String(code)).digest('hex');
}

// POST /api/auth/register
router.post('/register', validate(registerSchema), async (req, res) => {
  const { name, email, password, role, phone, business_name, city, state, pincode } = req.body;
  try {
    const existing = await queryOne('SELECT id FROM users WHERE email = ?', [email]);
    if (existing) return res.status(409).json({ error: 'Email already registered' });

    const hash = await bcrypt.hash(password, 10);
    const { v4: uuidv4 } = require('uuid');
    const [result] = await require('../db').pool.execute(
      `INSERT INTO users (uuid, name, email, password_hash, role, phone, business_name, city, state, pincode) VALUES (?,?,?,?,?,?,?,?,?,?)`,
      [uuidv4(), name, email, hash, role, phone || null, business_name || null, city || null, state || null, pincode || null]
    );

    const user = await queryOne(
      'SELECT id, uuid, name, email, role, business_name, city, state FROM users WHERE id = ?',
      [result.insertId]
    );
    const token = generateToken(user);
    return res.status(201).json({ user, token });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Registration failed' });
  }
});

// POST /api/auth/login
router.post('/login', validate(loginSchema), async (req, res) => {
  const { email, password } = req.body;
  try {
    const user = await queryOne(
      'SELECT id, uuid, name, email, password_hash, role, phone, business_name, avatar_url, city, state, is_active FROM users WHERE email = ?',
      [email]
    );
    if (!user || !user.is_active) return res.status(401).json({ error: 'Invalid credentials' });

    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) return res.status(401).json({ error: 'Invalid credentials' });

    const { password_hash, ...safeUser } = user;
    const token = generateToken(safeUser);
    return res.json({ user: safeUser, token });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Login failed' });
  }
});

// POST /api/auth/forgot-password
router.post('/forgot-password', validate(forgotPasswordSchema), async (req, res) => {
  const email = req.body.email.trim().toLowerCase();
  const genericMessage = 'If an account exists for this email, a 6-digit reset code has been generated.';
  try {
    await ensurePasswordResetsTable();
    const user = await queryOne(
      'SELECT id, email, is_active FROM users WHERE LOWER(email) = ?',
      [email]
    );

    if (!user || !user.is_active) {
      return res.json({ message: genericMessage });
    }

    const code = crypto.randomInt(100000, 1000000).toString();
    const tokenHash = hashResetCode(code);

    await transaction(async (conn) => {
      await conn.execute(
        'UPDATE password_resets SET used_at = NOW() WHERE user_id = ? AND used_at IS NULL',
        [user.id]
      );
      await conn.execute(
        'INSERT INTO password_resets (user_id, token_hash, expires_at) VALUES (?, ?, DATE_ADD(NOW(), INTERVAL 15 MINUTE))',
        [user.id, tokenHash]
      );
    });

    const payload = { message: genericMessage };
    if (process.env.NODE_ENV !== 'production') {
      console.log(`[Auth] Password reset code for ${user.email}: ${code}`);
      payload.dev_code = code;
    }

    return res.json(payload);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to process password reset request' });
  }
});

// POST /api/auth/reset-password
router.post('/reset-password', validate(resetPasswordSchema), async (req, res) => {
  const email = req.body.email.trim().toLowerCase();
  const { code, new_password } = req.body;
  try {
    await ensurePasswordResetsTable();
    const user = await queryOne(
      'SELECT id, is_active FROM users WHERE LOWER(email) = ?',
      [email]
    );
    if (!user || !user.is_active) {
      return res.status(400).json({ error: 'Invalid or expired reset code' });
    }

    const tokenHash = hashResetCode(code);
    const resetRecord = await queryOne(
      `SELECT id FROM password_resets
       WHERE user_id = ? AND token_hash = ? AND used_at IS NULL AND expires_at > NOW()
       ORDER BY id DESC LIMIT 1`,
      [user.id, tokenHash]
    );

    if (!resetRecord) {
      return res.status(400).json({ error: 'Invalid or expired reset code' });
    }

    const hash = await bcrypt.hash(new_password, 10);
    await transaction(async (conn) => {
      await conn.execute('UPDATE users SET password_hash = ? WHERE id = ?', [hash, user.id]);
      await conn.execute('UPDATE password_resets SET used_at = NOW() WHERE user_id = ? AND used_at IS NULL', [user.id]);
    });

    return res.json({ message: 'Password reset successful. You can now sign in.' });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to reset password' });
  }
});

// GET /api/auth/me
router.get('/me', authenticate, async (req, res) => {
  try {
    const user = await queryOne(
      `SELECT id, uuid, name, email, role, phone, business_name, gstin, address, city, state, pincode, avatar_url, is_verified, created_at
       FROM users WHERE id = ?`,
      [req.user.id]
    );
    return res.json({ user });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to fetch profile' });
  }
});

// PATCH /api/auth/profile
router.patch('/profile', authenticate, async (req, res) => {
  const { name, phone, business_name, gstin, address, city, state, pincode } = req.body;
  try {
    await query(
      `UPDATE users SET name=?, phone=?, business_name=?, gstin=?, address=?, city=?, state=?, pincode=? WHERE id=?`,
      [name, phone, business_name, gstin, address, city, state, pincode, req.user.id]
    );
    const user = await queryOne('SELECT id, uuid, name, email, role, phone, business_name, city, state, pincode, avatar_url FROM users WHERE id=?', [req.user.id]);
    return res.json({ user });
  } catch (err) {
    return res.status(500).json({ error: 'Profile update failed' });
  }
});

// POST /api/auth/avatar
router.post('/avatar', authenticate, avatarUpload.single('avatar'), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
  try {
    const url = getFileUrl(req.file.filename, 'avatars');
    await query('UPDATE users SET avatar_url=? WHERE id=?', [url, req.user.id]);
    return res.json({ avatar_url: url });
  } catch (err) {
    return res.status(500).json({ error: 'Avatar upload failed' });
  }
});

module.exports = router;
