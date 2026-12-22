const ALLOWED_ORIGINS = new Set([
  'https://whhyy7335.github.io',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
]);

const MAX_BODY_BYTES = 32 * 1024;
const PBKDF2_ITERATIONS = 50000;
const VISITOR_TOKEN_TTL_SEC = 60 * 60 * 24 * 7; // 7 days
const ADMIN_TOKEN_TTL_SEC = 60 * 60 * 24; // 1 day
const VALID_COMMENT_STATUSES = new Set(['pending', 'approved', 'rejected', 'spam']);

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function nowIso() {
  return new Date().toISOString();
}

function getCorsHeaders(request) {
  const origin = request.headers.get('Origin') || '';
  const headers = {
    'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
  if (ALLOWED_ORIGINS.has(origin)) {
    headers['Access-Control-Allow-Origin'] = origin;
  }
  return headers;
}

function jsonResponse(request, data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...getCorsHeaders(request),
    },
  });
}

function ok(request, data, message = 'ok', status = 200) {
  return jsonResponse(request, { code: 0, message, data }, status);
}

function fail(request, message, status = 400, code = status) {
  return jsonResponse(request, { code, message, data: null }, status);
}

function logEvent(level, event, details = {}) {
  const entry = JSON.stringify({ level, event, ts: nowIso(), ...details });
  if (level === 'error') {
    console.error(entry);
  } else {
    console.log(entry);
  }
}

function bytesToHex(bytes) {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function hexToBytes(hex) {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i += 1) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function base64UrlEncode(inputBytes) {
  let binary = '';
  for (let i = 0; i < inputBytes.length; i += 1) {
    binary += String.fromCharCode(inputBytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlDecode(str) {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  const binary = atob(padded);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

async function hashPassword(password, iterations = PBKDF2_ITERATIONS) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      hash: 'SHA-256',
      salt,
      iterations,
    },
    keyMaterial,
    256
  );
  return `pbkdf2$${iterations}$${bytesToHex(salt)}$${bytesToHex(new Uint8Array(bits))}`;
}

async function verifyPassword(password, storedHash) {
  if (!storedHash || typeof storedHash !== 'string') return false;
  const parts = storedHash.split('$');
  if (parts.length !== 4 || parts[0] !== 'pbkdf2') return false;
  const iterations = Number(parts[1]);
  const saltHex = parts[2];
  const expectedHex = parts[3];
  if (!Number.isInteger(iterations) || iterations < 1000 || iterations > 200000) return false;
  if (!/^[0-9a-f]+$/i.test(saltHex) || !/^[0-9a-f]+$/i.test(expectedHex)) return false;

  const salt = hexToBytes(saltHex);
  const expected = hexToBytes(expectedHex);

  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const derived = new Uint8Array(
    await crypto.subtle.deriveBits(
      {
        name: 'PBKDF2',
        hash: 'SHA-256',
        salt,
        iterations,
      },
      keyMaterial,
      expected.length * 8
    )
  );

  // Constant-time comparison via Web Crypto HMAC verification
  const cmpKey = await crypto.subtle.importKey(
    'raw',
    crypto.getRandomValues(new Uint8Array(32)),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify']
  );
  const sig = await crypto.subtle.sign('HMAC', cmpKey, derived);
  return crypto.subtle.verify('HMAC', cmpKey, sig, expected);
}

async function importJwtKey(secret) {
  return crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify']
  );
}

async function signJwt(payload, secret, ttlSec) {
  const now = Math.floor(Date.now() / 1000);
  const headerB64 = base64UrlEncode(encoder.encode(JSON.stringify({ alg: 'HS256', typ: 'JWT' })));
  const bodyB64 = base64UrlEncode(
    encoder.encode(JSON.stringify({ ...payload, iat: now, exp: now + ttlSec }))
  );
  const signingInput = `${headerB64}.${bodyB64}`;
  const key = await importJwtKey(secret);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(signingInput)));
  return `${signingInput}.${base64UrlEncode(sig)}`;
}

async function verifyJwt(token, secret) {
  if (!token || !secret) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  try {
    const signingInput = `${parts[0]}.${parts[1]}`;
    const sig = base64UrlDecode(parts[2]);
    const key = await importJwtKey(secret);
    const valid = await crypto.subtle.verify('HMAC', key, sig, encoder.encode(signingInput));
    if (!valid) return null;
    const payload = JSON.parse(decoder.decode(base64UrlDecode(parts[1])));
    const now = Math.floor(Date.now() / 1000);
    if (!payload.exp || payload.exp < now) return null;
    return payload;
  } catch {
    return null;
  }
}

async function readJsonBody(request) {
  const contentLength = Number(request.headers.get('Content-Length') || 0);
  if (contentLength > MAX_BODY_BYTES) {
    throw { status: 413, message: '请求体过大（上限 32KB）' };
  }
  const reader = request.body?.getReader();
  if (!reader) return {};
  const chunks = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_BODY_BYTES) {
      throw { status: 413, message: '请求体过大（上限 32KB）' };
    }
    chunks.push(value);
  }
  if (total === 0) return {};
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    merged.set(c, offset);
    offset += c.byteLength;
  }
  try {
    return JSON.parse(decoder.decode(merged));
  } catch {
    throw { status: 400, message: '请求 JSON 格式不正确' };
  }
}

function getBearerToken(request) {
  const auth = request.headers.get('Authorization') || '';
  if (!auth.toLowerCase().startsWith('bearer ')) return null;
  return auth.slice(7).trim() || null;
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) && email.length <= 120;
}

function sanitizeWebsite(raw) {
  const val = String(raw || '').trim();
  if (!val) return '';
  if (val.length > 255) return '';
  if (/^https?:\/\//i.test(val)) return val;
  if (/^[a-z0-9.-]+\.[a-z]{2,}/i.test(val)) return `https://${val}`;
  return '';
}

function getClientIp(request) {
  return request.headers.get('CF-Connecting-IP') || '';
}

async function getAuthenticatedUser(request, env) {
  const token = getBearerToken(request);
  if (!token) return null;
  const payload = await verifyJwt(token, env.JWT_SECRET);
  if (!payload) return null;

  if (payload.role === 'admin' && payload.sub === 'admin') {
    const dbAdmin = await env.DB.prepare(
      'SELECT id, username, email, website, role, created_at FROM users WHERE role = ? LIMIT 1'
    )
      .bind('admin')
      .first();
    if (dbAdmin) {
      return { ...dbAdmin, is_admin: true };
    }
    return {
      id: 0,
      username: env.ADMIN_USERNAME,
      email: 'admin@personal-blog.local',
      website: 'https://github.com/whhyy7335',
      role: 'admin',
      created_at: nowIso(),
      is_admin: true,
    };
  }

  const userId = Number(payload.sub);
  if (!Number.isInteger(userId) || userId <= 0) return null;
  const user = await env.DB.prepare(
    'SELECT id, username, email, website, role, created_at FROM users WHERE id = ?'
  )
    .bind(userId)
    .first();
  if (!user) return null;
  return { ...user, is_admin: user.role === 'admin' };
}

function buildCommentTree(rows) {
  const map = new Map();
  const roots = [];
  for (const r of rows) {
    map.set(r.id, {
      id: r.id,
      parent_id: r.parent_id ?? null,
      author_name: r.author_name,
      author_url: r.author_url || '',
      content: r.content,
      is_admin: Boolean(r.is_admin),
      created_at: r.created_at,
      replies: [],
    });
  }
  for (const r of rows) {
    const node = map.get(r.id);
    if (r.parent_id && map.has(r.parent_id)) {
      map.get(r.parent_id).replies.push(node);
    } else {
      roots.push(node);
    }
  }
  return roots;
}

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: getCorsHeaders(request) });
    }

    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, '') || '/';
    const method = request.method;

    try {
      // ---------- Health ----------
      if (method === 'GET' && path === '/api/health') {
        await env.DB.prepare('SELECT 1').first();
        return ok(request, { status: 'ok', database: 'd1' });
      }

      // ---------- Visitor Auth ----------
      if (method === 'POST' && path === '/api/auth/register') {
        const body = await readJsonBody(request);
        const username = String(body.username || '').trim();
        const email = String(body.email || '').trim().toLowerCase();
        const password = String(body.password || '');
        const website = sanitizeWebsite(body.website);

        if (username.length < 2 || username.length > 30) {
          return fail(request, '用户名长度需在 2 到 30 个字符之间', 422);
        }
        if (!isValidEmail(email)) {
          return fail(request, '请输入有效的邮箱地址', 422);
        }
        if (password.length < 6 || password.length > 128) {
          return fail(request, '密码长度至少 6 位', 422);
        }

        const usernameLower = username.toLowerCase();
        if (usernameLower === String(env.ADMIN_USERNAME || '').toLowerCase()) {
          return fail(request, '该用户名为系统保留昵称，请换一个', 409);
        }

        const existing = await env.DB.prepare(
          'SELECT id, username_lower, email FROM users WHERE username_lower = ? OR email = ? LIMIT 1'
        )
          .bind(usernameLower, email)
          .first();
        if (existing) {
          const dupMsg =
            existing.username_lower === usernameLower ? '该用户名已被注册' : '该邮箱已被注册';
          return fail(request, dupMsg, 409);
        }

        const passwordHash = await hashPassword(password);
        const createdAt = nowIso();
        const insertRes = await env.DB.prepare(
          `INSERT INTO users (username, username_lower, email, password_hash, website, role, created_at)
           VALUES (?, ?, ?, ?, ?, 'user', ?)`
        )
          .bind(username, usernameLower, email, passwordHash, website, createdAt)
          .run();

        const user = {
          id: Number(insertRes.meta.last_row_id),
          username,
          email,
          website,
          role: 'user',
          created_at: createdAt,
        };
        const token = await signJwt(
          { sub: String(user.id), username: user.username, role: 'user' },
          env.JWT_SECRET,
          VISITOR_TOKEN_TTL_SEC
        );
        logEvent('info', 'visitor_registered', { user_id: user.id });
        return ok(
          request,
          { access_token: token, token_type: 'bearer', expires_in: VISITOR_TOKEN_TTL_SEC, user },
          '注册成功，已自动登录',
          201
        );
      }

      if (method === 'POST' && path === '/api/auth/login') {
        const body = await readJsonBody(request);
        const identifier = String(body.identifier || body.username || '').trim().toLowerCase();
        const password = String(body.password || '');
        if (!identifier || !password) {
          return fail(request, '请输入用户名/邮箱和密码', 422);
        }

        const row = await env.DB.prepare(
          `SELECT id, username, email, password_hash, website, role, created_at
           FROM users WHERE (username_lower = ? OR email = ?) AND role = 'user' LIMIT 1`
        )
          .bind(identifier, identifier)
          .first();
        if (!row || !(await verifyPassword(password, row.password_hash))) {
          return fail(request, '用户名/邮箱或密码错误', 401);
        }

        const user = {
          id: row.id,
          username: row.username,
          email: row.email,
          website: row.website || '',
          role: row.role,
          created_at: row.created_at,
        };
        const token = await signJwt(
          { sub: String(user.id), username: user.username, role: 'user' },
          env.JWT_SECRET,
          VISITOR_TOKEN_TTL_SEC
        );
        return ok(
          request,
          { access_token: token, token_type: 'bearer', expires_in: VISITOR_TOKEN_TTL_SEC, user },
          '登录成功'
        );
      }

      if (method === 'GET' && path === '/api/auth/me') {
        const user = await getAuthenticatedUser(request, env);
        if (!user) return fail(request, '请先登录', 401);
        return ok(request, {
          id: user.id,
          username: user.username,
          email: user.email,
          website: user.website || '',
          role: user.role,
          created_at: user.created_at,
        });
      }

      // ---------- Public Comments (NEVER exposes email or IP) ----------
      const publicCommentsMatch = path.match(/^\/api\/articles\/([^/]+)\/comments$/);
      if (publicCommentsMatch) {
        const slug = decodeURIComponent(publicCommentsMatch[1]);
        if (method === 'GET') {
          const { results } = await env.DB.prepare(
            `SELECT id, parent_id, author_name, author_url, content, is_admin, created_at
             FROM comments
             WHERE article_slug = ? AND status = 'approved'
             ORDER BY created_at ASC, id ASC`
          )
            .bind(slug)
            .all();
          return ok(request, buildCommentTree(results || []));
        }

        if (method === 'POST') {
          const user = await getAuthenticatedUser(request, env);
          if (!user) {
            return fail(request, '请先注册或登录后再发表评论', 401);
          }

          const body = await readJsonBody(request);
          const content = String(body.content || '').trim();
          const articleTitle = String(body.article_title || slug).trim().slice(0, 200);
          const parentId = body.parent_id ? Number(body.parent_id) : null;

          if (!content) {
            return fail(request, '评论内容不能为空', 422);
          }
          if (content.length > 2000) {
            return fail(request, '评论内容不能超过 2000 字', 422);
          }
          if (parentId !== null) {
            if (!Number.isInteger(parentId) || parentId <= 0) {
              return fail(request, '无效的回复目标', 422);
            }
            const parentRow = await env.DB.prepare(
              'SELECT id FROM comments WHERE id = ? AND article_slug = ? LIMIT 1'
            )
              .bind(parentId, slug)
              .first();
            if (!parentRow) {
              return fail(request, '回复的评论不存在', 404);
            }
          }

          const createdAt = nowIso();
          const insertRes = await env.DB.prepare(
            `INSERT INTO comments (
               article_slug, article_title, parent_id, user_id,
               author_name, author_email, author_url,
               content, status, is_admin, ip_address, created_at
             ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'approved', ?, ?, ?)`
          )
            .bind(
              slug,
              articleTitle,
              parentId,
              user.id || null,
              user.username,
              user.email,
              user.website || '',
              content,
              user.is_admin ? 1 : 0,
              getClientIp(request),
              createdAt
            )
            .run();

          logEvent('info', 'comment_created', {
            id: insertRes.meta.last_row_id,
            slug,
            user_id: user.id,
          });
          return ok(
            request,
            { id: Number(insertRes.meta.last_row_id), status: 'approved' },
            '评论发表成功',
            201
          );
        }
      }

      // ---------- Admin Auth ----------
      if (method === 'POST' && path === '/api/admin/auth/login') {
        const body = await readJsonBody(request);
        const username = String(body.username || '').trim();
        const password = String(body.password || '');
        if (!username || !password) {
          return fail(request, '请输入管理员用户名和密码', 422);
        }

        const expectedUser = String(env.ADMIN_USERNAME || '');
        const dbAdmin = await env.DB.prepare(
          'SELECT id, username, email, password_hash, website, role, created_at FROM users WHERE role = ? LIMIT 1'
        )
          .bind('admin')
          .first();

        const validName =
          username === expectedUser || (dbAdmin && username === dbAdmin.username);
        const hashToVerify = dbAdmin?.password_hash || env.ADMIN_PASSWORD_HASH;
        if (!validName || !(await verifyPassword(password, hashToVerify))) {
          return fail(request, '用户名或密码错误', 401);
        }

        const adminUser = {
          id: dbAdmin?.id ?? 1,
          username: dbAdmin?.username ?? expectedUser,
          email: dbAdmin?.email ?? 'admin@example.com',
          nickname: dbAdmin?.username ?? expectedUser,
          avatar: null,
          bio: null,
          role: 'admin',
          is_active: 1,
          last_login_at: nowIso(),
          created_at: dbAdmin?.created_at ?? nowIso(),
        };
        const token = await signJwt(
          { sub: 'admin', username: adminUser.username, role: 'admin' },
          env.JWT_SECRET,
          ADMIN_TOKEN_TTL_SEC
        );
        return ok(
          request,
          {
            access_token: token,
            token_type: 'bearer',
            expires_in: ADMIN_TOKEN_TTL_SEC,
            user: adminUser,
          },
          '登录成功'
        );
      }

      // ---------- Admin Protected Routes ----------
      if (path.startsWith('/api/admin/')) {
        const admin = await getAuthenticatedUser(request, env);
        if (!admin || !admin.is_admin) {
          return fail(request, '需要管理员权限，请重新登录', 401);
        }

        if (method === 'PUT' && path === '/api/admin/auth/password') {
          const body = await readJsonBody(request);
          const oldPass = String(body.old_password || '');
          const newPass = String(body.new_password || '');
          if (newPass.length < 6 || newPass.length > 128) {
            return fail(request, '新密码至少 6 位', 422);
          }

          const dbAdmin = await env.DB.prepare(
            'SELECT id, password_hash FROM users WHERE role = ? LIMIT 1'
          )
            .bind('admin')
            .first();
          const hashToVerify = dbAdmin?.password_hash || env.ADMIN_PASSWORD_HASH;
          if (!(await verifyPassword(oldPass, hashToVerify))) {
            return fail(request, '原密码不正确', 422);
          }

          const newHash = await hashPassword(newPass);
          if (dbAdmin) {
            await env.DB.prepare('UPDATE users SET password_hash = ? WHERE id = ?')
              .bind(newHash, dbAdmin.id)
              .run();
          } else {
            const adminName = String(env.ADMIN_USERNAME);
            await env.DB.prepare(
              `INSERT INTO users (username, username_lower, email, password_hash, website, role, created_at)
               VALUES (?, ?, 'admin@example.com', ?, 'https://github.com/whhyy7335', 'admin', ?)`
            )
              .bind(adminName, adminName.toLowerCase(), newHash, nowIso())
              .run();
          }
          return ok(request, null, '密码修改成功');
        }

        if (method === 'GET' && path === '/api/admin/comments') {
          const page = Math.max(1, Number(url.searchParams.get('page') || 1));
          const pageSize = Math.min(100, Math.max(1, Number(url.searchParams.get('page_size') || 10)));
          const status = (url.searchParams.get('status') || '').trim();
          const keyword = (url.searchParams.get('keyword') || '').trim();
          const offset = (page - 1) * pageSize;

          const where = [];
          const params = [];
          if (status && VALID_COMMENT_STATUSES.has(status)) {
            where.push('status = ?');
            params.push(status);
          }
          if (keyword) {
            const like = `%${keyword}%`;
            where.push('(content LIKE ? OR author_name LIKE ? OR author_email LIKE ? OR article_title LIKE ?)');
            params.push(like, like, like, like);
          }
          const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

          const countRow = await env.DB.prepare(`SELECT COUNT(*) AS cnt FROM comments ${whereSql}`)
            .bind(...params)
            .first();
          const { results } = await env.DB.prepare(
            `SELECT id, article_slug, article_title, parent_id, author_name, author_email,
                    author_url, content, ip_address, status, is_admin, created_at
             FROM comments
             ${whereSql}
             ORDER BY created_at DESC, id DESC
             LIMIT ? OFFSET ?`
          )
            .bind(...params, pageSize, offset)
            .all();

          const items = (results || []).map((r) => ({
            id: r.id,
            article_id: 0,
            article_title: r.article_title || r.article_slug,
            article_slug: r.article_slug,
            parent_id: r.parent_id ?? null,
            author_name: r.author_name,
            author_email: r.author_email,
            author_url: r.author_url || null,
            content: r.content,
            ip_address: r.ip_address || null,
            status: r.status,
            is_admin: Boolean(r.is_admin),
            created_at: r.created_at,
          }));

          return ok(request, { items, total: Number(countRow?.cnt || 0), page, page_size: pageSize });
        }

        if (method === 'POST' && path === '/api/admin/comments/batch-status') {
          const body = await readJsonBody(request);
          const ids = Array.isArray(body.ids)
            ? body.ids.map(Number).filter((n) => Number.isInteger(n) && n > 0)
            : [];
          const status = String(body.status || '');
          if (!ids.length || !VALID_COMMENT_STATUSES.has(status)) {
            return fail(request, '参数无效', 422);
          }
          const placeholders = ids.map(() => '?').join(',');
          const res = await env.DB.prepare(
            `UPDATE comments SET status = ? WHERE id IN (${placeholders})`
          )
            .bind(status, ...ids)
            .run();
          return ok(request, { affected: Number(res.meta.changes || 0) }, '批量审核成功');
        }

        const cmtStatusMatch = path.match(/^\/api\/admin\/comments\/(\d+)\/status$/);
        if (method === 'PATCH' && cmtStatusMatch) {
          const id = Number(cmtStatusMatch[1]);
          const body = await readJsonBody(request);
          const status = String(body.status || '');
          if (!VALID_COMMENT_STATUSES.has(status)) {
            return fail(request, '无效的评论状态', 422);
          }
          const res = await env.DB.prepare('UPDATE comments SET status = ? WHERE id = ?')
            .bind(status, id)
            .run();
          if (!res.meta.changes) return fail(request, '评论不存在', 404);
          return ok(request, { id, status }, '评论状态已更新');
        }

        const cmtReplyMatch = path.match(/^\/api\/admin\/comments\/(\d+)\/reply$/);
        if (method === 'POST' && cmtReplyMatch) {
          const parentId = Number(cmtReplyMatch[1]);
          const body = await readJsonBody(request);
          const content = String(body.content || '').trim();
          if (!content) return fail(request, '回复内容不能为空', 422);

          const parent = await env.DB.prepare(
            'SELECT id, article_slug, article_title FROM comments WHERE id = ? LIMIT 1'
          )
            .bind(parentId)
            .first();
          if (!parent) return fail(request, '目标评论不存在', 404);

          const createdAt = nowIso();
          const res = await env.DB.prepare(
            `INSERT INTO comments (
               article_slug, article_title, parent_id, user_id,
               author_name, author_email, author_url,
               content, status, is_admin, ip_address, created_at
             ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'approved', 1, 'admin', ?)`
          )
            .bind(
              parent.article_slug,
              parent.article_title || parent.article_slug,
              parent.id,
              admin.id || null,
              admin.username,
              admin.email,
              admin.website || 'https://github.com/whhyy7335',
              content,
              createdAt
            )
            .run();

          return ok(
            request,
            {
              id: Number(res.meta.last_row_id),
              article_id: 0,
              article_title: parent.article_title || parent.article_slug,
              article_slug: parent.article_slug,
              parent_id: parent.id,
              author_name: admin.username,
              author_email: admin.email,
              author_url: admin.website || null,
              content,
              ip_address: 'admin',
              status: 'approved',
              is_admin: true,
              created_at: createdAt,
            },
            '回复成功',
            201
          );
        }

        const cmtDelMatch = path.match(/^\/api\/admin\/comments\/(\d+)$/);
        if (method === 'DELETE' && cmtDelMatch) {
          const id = Number(cmtDelMatch[1]);
          await env.DB.prepare('DELETE FROM comments WHERE id = ? OR parent_id = ?')
            .bind(id, id)
            .run();
          return ok(request, null, '评论已删除');
        }

        if (method === 'GET' && path === '/api/admin/users') {
          const page = Math.max(1, Number(url.searchParams.get('page') || 1));
          const pageSize = Math.min(100, Math.max(1, Number(url.searchParams.get('page_size') || 20)));
          const keyword = (url.searchParams.get('keyword') || '').trim();
          const offset = (page - 1) * pageSize;

          const where = ["u.role = 'user'"];
          const params = [];
          if (keyword) {
            const like = `%${keyword}%`;
            where.push('(u.username LIKE ? OR u.email LIKE ?)');
            params.push(like, like);
          }
          const whereSql = `WHERE ${where.join(' AND ')}`;

          const countRow = await env.DB.prepare(
            `SELECT COUNT(*) AS cnt FROM users u ${whereSql}`
          )
            .bind(...params)
            .first();
          const { results } = await env.DB.prepare(
            `SELECT u.id, u.username, u.email, u.website, u.created_at,
                    COUNT(c.id) AS comment_count
             FROM users u
             LEFT JOIN comments c ON c.user_id = u.id
             ${whereSql}
             GROUP BY u.id
             ORDER BY u.created_at DESC, u.id DESC
             LIMIT ? OFFSET ?`
          )
            .bind(...params, pageSize, offset)
            .all();

          return ok(request, {
            items: (results || []).map((r) => ({
              id: r.id,
              username: r.username,
              email: r.email,
              website: r.website || '',
              comment_count: Number(r.comment_count || 0),
              created_at: r.created_at,
            })),
            total: Number(countRow?.cnt || 0),
            page,
            page_size: pageSize,
          });
        }
      }

      return fail(request, '接口不存在', 404);
    } catch (err) {
      if (err && typeof err === 'object' && 'status' in err && 'message' in err) {
        return fail(request, String(err.message), Number(err.status));
      }
      logEvent('error', 'worker_unhandled_error', {
        path,
        method,
        message: err instanceof Error ? err.message : String(err),
      });
      return fail(request, '服务器内部错误', 500);
    }
  },
};
