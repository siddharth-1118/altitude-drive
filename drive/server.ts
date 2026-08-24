import express from 'express';
import http from 'http';
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';

dotenv.config();
dotenv.config({ path: path.join(process.cwd(), '.env.local'), override: false });

export const app = express();
app.use(express.json());

app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
  if (req.method === 'OPTIONS') {
    return res.sendStatus(200);
  }
  next();
});

// --- Identity (Supabase auth) ---
const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || '';

let _supabaseServer: ReturnType<typeof createClient> | null = null;
function getSupabaseServer() {
  if (!_supabaseServer && SUPABASE_URL && SUPABASE_ANON_KEY) {
    _supabaseServer = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  }
  return _supabaseServer;
}

interface AuthUser { id: string; email: string; }

async function getAuthUser(req: express.Request): Promise<AuthUser | null> {
  const header = String(req.headers.authorization || '');
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) return null;
  const supabaseServer = getSupabaseServer();
  if (supabaseServer) {
    const { data, error } = await supabaseServer.auth.getUser(token);
    if (!error && data.user) return { id: data.user.id, email: data.user.email || '' };
    return null;
  }
  try {
    const payload = JSON.parse(Buffer.from(token.split('.')[1] || '', 'base64url').toString('utf-8'));
    if (payload && payload.email) return { id: payload.sub || payload.email, email: String(payload.email) };
  } catch {}
  return null;
}

async function requireUser(req: express.Request, res: express.Response): Promise<AuthUser | null> {
  const user = await getAuthUser(req);
  if (!user || !user.email) {
    res.status(401).json({ error: 'Unauthorized — sign in to access Drive.' });
    return null;
  }
  // Only @altitude.com emails can access Drive
  if (!isAltitudeEmail(user.email)) {
    res.status(403).json({ error: 'Only @altitude.com emails can access altitude Drive.' });
    return null;
  }
  return user;
}

function normalizeEmail(email: string): string {
  return String(email || '').trim().toLowerCase();
}

// Only @altitude.com emails are accepted
const ALTITUDE_EMAIL_REGEX = /^[\w.-]+@altitude\.com$/i;
function isAltitudeEmail(email: string): boolean {
  return ALTITUDE_EMAIL_REGEX.test(normalizeEmail(email));
}

// ===========================================================================
// Google Drive API — OAuth2 + file management
// Altitude Drive uses Google Drive as the storage backend.
// ===========================================================================

const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID || '';
const GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET || '';
const GOOGLE_REDIRECT_URI = process.env.GOOGLE_REDIRECT_URI || 'http://localhost:3002/api/drive/callback';
const DRIVE_SCOPES = [
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/drive.readonly',
  'https://www.googleapis.com/auth/drive.metadata.readonly',
];

// --- Per-user Google token store ---
const DRIVE_TOKEN_FILE = path.join(process.cwd(), 'drive-tokens.json');

interface DriveTokens {
  [userEmail: string]: {
    access_token: string;
    refresh_token: string;
    scope: string;
    token_type: string;
    expiry_date: number;
  };
}

function loadDriveTokens(): DriveTokens {
  try {
    const raw = JSON.parse(fs.readFileSync(DRIVE_TOKEN_FILE, 'utf-8'));
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) return raw as DriveTokens;
  } catch {}
  return {};
}

function saveDriveTokens(store: DriveTokens) {
  fs.writeFileSync(DRIVE_TOKEN_FILE, JSON.stringify(store, null, 2));
}

function getDriveTokensForUser(email: string) {
  const store = loadDriveTokens();
  return store[normalizeEmail(email)] || null;
}

function saveDriveTokensForUser(email: string, tokens: any) {
  const store = loadDriveTokens();
  store[normalizeEmail(email)] = tokens;
  saveDriveTokens(store);
}

function removeDriveTokensForUser(email: string) {
  const store = loadDriveTokens();
  const key = normalizeEmail(email);
  if (store[key]) {
    delete store[key];
    saveDriveTokens(store);
  }
}

function generateAuthUrl(redirectUri?: string, userEmail?: string): string {
  const params = new URLSearchParams({
    client_id: GOOGLE_CLIENT_ID,
    redirect_uri: redirectUri || GOOGLE_REDIRECT_URI,
    response_type: 'code',
    scope: DRIVE_SCOPES.join(' '),
    access_type: 'offline',
    prompt: 'consent',
  });
  if (userEmail) params.set('state', normalizeEmail(userEmail));
  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}

async function exchangeCodeForTokens(code: string, redirectUri?: string): Promise<any> {
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: GOOGLE_CLIENT_ID,
      client_secret: GOOGLE_CLIENT_SECRET,
      redirect_uri: redirectUri || GOOGLE_REDIRECT_URI,
      grant_type: 'authorization_code',
    }),
  });
  if (!res.ok) throw new Error(`Token exchange failed: ${res.status}`);
  return res.json();
}

async function refreshAccessToken(refreshToken: string): Promise<any> {
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      refresh_token: refreshToken,
      client_id: GOOGLE_CLIENT_ID,
      client_secret: GOOGLE_CLIENT_SECRET,
      grant_type: 'refresh_token',
    }),
  });
  if (!res.ok) throw new Error(`Token refresh failed: ${res.status}`);
  return res.json();
}

async function getAccessToken(email: string): Promise<string | null> {
  const tokens = getDriveTokensForUser(email);
  if (!tokens) return null;
  // Compute expiry_date from expires_in if missing (older tokens may lack it)
  const expiryDate = tokens.expiry_date || ((tokens as any).expires_in ? Date.now() + (tokens as any).expires_in * 1000 : 0);
  const needsRefresh = expiryDate ? Date.now() > expiryDate - 60000 : true;
  if (needsRefresh && tokens.refresh_token) {
    try {
      const refreshed = await refreshAccessToken(tokens.refresh_token);
      const updated = { ...tokens, ...refreshed, expiry_date: Date.now() + (refreshed.expires_in || 3600) * 1000, refresh_token: tokens.refresh_token };
      saveDriveTokensForUser(email, updated);
      return refreshed.access_token;
    } catch (err: any) {
      console.error('[drive] Token refresh failed:', err.message);
      return null;
    }
  }
  return tokens.access_token;
}

async function driveApiFetch(email: string, url: string, options: RequestInit = {}): Promise<any> {
  const accessToken = await getAccessToken(email);
  if (!accessToken) throw new Error('Google Drive not connected');
  const res = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...(options.headers || {}),
    },
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Drive API error ${res.status}: ${body}`);
  }
  return res.json();
}

// --- Altitude Drive folder structure ---
const ALTITUDE_FOLDER_NAME = 'altitude Drive';

async function ensureAltitudeFolder(userEmail: string): Promise<string> {
  const store = loadDriveTokens();
  const key = normalizeEmail(userEmail);
  if (store[key]?._rootFolderId) return store[key]._rootFolderId;

  const q = encodeURIComponent(`name='${ALTITUDE_FOLDER_NAME}' and mimeType='application/vnd.google-apps.folder' and trashed=false`);
  const res = await driveApiFetch(userEmail, `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name)&spaces=drive`);

  if (res.files && res.files.length > 0) {
    const folderId = res.files[0].id;
    store[key] = { ...store[key], _rootFolderId: folderId };
    saveDriveTokens(store);
    return folderId;
  }

  const createRes = await driveApiFetch(userEmail, 'https://www.googleapis.com/drive/v3/files', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: ALTITUDE_FOLDER_NAME, mimeType: 'application/vnd.google-apps.folder' }),
  });
  const folderId = createRes.id;
  store[key] = { ...store[key], _rootFolderId: folderId };
  saveDriveTokens(store);
  return folderId;
}

// --- OAuth endpoints ---

app.get('/api/drive/auth-url', async (req, res) => {
  const user = await requireUser(req, res);
  if (!user) return;
  const redirectUri = String(req.query.redirect_uri || GOOGLE_REDIRECT_URI);
  const url = generateAuthUrl(redirectUri, user.email);
  res.json({ url });
});

app.get('/api/drive/callback', async (req, res) => {
  const code = String(req.query.code || '');
  const state = String(req.query.state || '');
  console.log('[drive] OAuth callback - code:', code ? 'present' : 'missing', 'state:', state);
  if (!code) return res.status(400).send('Missing authorization code');

  // Only altitude emails allowed
  if (state && !isAltitudeEmail(state)) {
    res.status(403).send('Only @altitude.com emails can connect Google Drive.');
    return;
  }

  try {
    const tokens = await exchangeCodeForTokens(code);
    console.log('[drive] Token exchange success, saving for:', state);

    // Fetch the Google account email to check for conflicts
    const googleUserRes = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
    });
    const googleUser = googleUserRes.ok ? await googleUserRes.json() : null;
    const googleEmail = googleUser?.email || '';
    console.log('[drive] Google account email:', googleEmail);

    // Check if this Google account is already connected to a DIFFERENT altitude email
    if (googleEmail && state) {
      const store = loadDriveTokens();
      for (const [altEmail, existingTokens] of Object.entries(store)) {
        if (altEmail === normalizeEmail(state)) continue;
        // If the Google email is the same and different altitude user, check if tokens match
        // We detect by checking if the existing tokens have the same refresh token pattern
        // Actually simpler: fetch the Google email from existing tokens too
        try {
          const existingAccess = existingTokens.access_token;
          const existingGoogleRes = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
            headers: { Authorization: `Bearer ${existingAccess}` },
          });
          if (existingGoogleRes.ok) {
            const existingGoogle = await existingGoogleRes.json();
            if (existingGoogle.email === googleEmail) {
              res.status(409).send(
                `<html><body style="font-family:sans-serif;text-align:center;margin-top:60px">
                  <h2>⚠️ Drive Already Connected</h2>
                  <p>This Google Drive (${googleEmail}) is already connected to <strong>${altEmail}</strong>.</p>
                  <p>Each altitude email can only connect one Google Drive.</p>
                </body></html>`
              );
              return;
            }
          }
        } catch {
          // token expired — skip check
        }
      }
    }

    if (state) {
      saveDriveTokensForUser(state, { ...tokens, expiry_date: Date.now() + (tokens.expires_in || 3600) * 1000, refresh_token: tokens.refresh_token || getDriveTokensForUser(state)?.refresh_token });
    } else {
      // Fallback: find all connected users and save for the most recent one
      const store = loadDriveTokens();
      const lastUser = Object.keys(store).pop();
      if (lastUser) {
        console.log('[drive] No state, falling back to last user:', lastUser);
        saveDriveTokensForUser(lastUser, { ...tokens, refresh_token: tokens.refresh_token || store[lastUser]?.refresh_token });
      }
    }

    res.send(`
      <!DOCTYPE html>
      <html><body>
      <script>
        window.opener?.postMessage({ type: 'drive-auth-success', email: '${state}' }, '*');
        document.body.innerHTML = '<h2 style="font-family:sans-serif;text-align:center;margin-top:40px">✅ Google Drive connected!</h2><p style="text-align:center;font-family:sans-serif">You can close this window.</p>';
        setTimeout(() => window.close(), 2000);
      </script>
      </body></html>
    `);
  } catch (err: any) {
    console.error('[drive] OAuth callback error:', err.message);
    res.status(500).send('Authentication failed: ' + err.message);
  }
});

app.get('/api/drive/status', async (req, res) => {
  const user = await requireUser(req, res);
  if (!user) return;
  const tokens = getDriveTokensForUser(user.email);
  res.json({ connected: !!tokens, hasRefreshToken: !!tokens?.refresh_token });
});

app.post('/api/drive/disconnect', async (req, res) => {
  const user = await requireUser(req, res);
  if (!user) return;
  removeDriveTokensForUser(user.email);
  res.json({ ok: true });
});

// --- Drive file operations ---

app.get('/api/drive/files', async (req, res) => {
  const user = await requireUser(req, res);
  if (!user) return;
  const tokens = getDriveTokensForUser(user.email);
  if (!tokens) return res.status(400).json({ error: 'Google Drive not connected' });

  try {
    const rootFolderId = await ensureAltitudeFolder(user.email);
    const folderId = String(req.query.folderId || rootFolderId);
    const pageToken = String(req.query.pageToken || '');

    const q = encodeURIComponent(`'${folderId}' in parents and trashed=false`);
    let url = `https://www.googleapis.com/drive/v3/files?q=${q}&fields=nextPageToken,files(id,name,mimeType,size,modifiedTime,createdTime,iconLink,webViewLink,thumbnailLink,parents)&orderBy=folder,name&pageSize=100&corpora=user`;
    if (pageToken) url += `&pageToken=${pageToken}`;
    const response = await driveApiFetch(user.email, url);
    res.json({
      files: response.files || [],
      nextPageToken: response.nextPageToken || null,
      currentFolderId: folderId,
      rootFolderId,
    });
  } catch (err: any) {
    console.error('[drive] List files error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/drive/upload', async (req, res) => {
  const user = await requireUser(req, res);
  if (!user) return;
  const tokens = getDriveTokensForUser(user.email);
  if (!tokens) return res.status(400).json({ error: 'Google Drive not connected' });

  try {
    const rootFolderId = await ensureAltitudeFolder(user.email);
    const { fileName, mimeType, fileContent, folderId } = req.body;
    if (!fileName) return res.status(400).json({ error: 'fileName is required' });

    const accessToken = await getAccessToken(user.email);
    const metadata = { name: fileName, parents: [folderId || rootFolderId] };

    const boundary = '----altitude' + Math.random().toString(36).slice(2);
    const bodyParts = [
      `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadata)}`,
      `--${boundary}\r\nContent-Type: ${mimeType || 'application/octet-stream'}\r\nContent-Transfer-Encoding: base64\r\n\r\n${fileContent || ''}`,
      `--${boundary}--`,
    ];
    const body = bodyParts.join('\r\n');

    const response = await fetch(
      `https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,size,modifiedTime,webViewLink`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': `multipart/related; boundary=${boundary}`,
        },
        body,
      }
    );
    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`Upload failed: ${response.status} ${errText}`);
    }
    const file = await response.json();
    res.json({ file });
  } catch (err: any) {
    console.error('[drive] Upload error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/drive/folders', async (req, res) => {
  const user = await requireUser(req, res);
  if (!user) return;
  const tokens = getDriveTokensForUser(user.email);
  if (!tokens) return res.status(400).json({ error: 'Google Drive not connected' });

  try {
    const rootFolderId = await ensureAltitudeFolder(user.email);
    const { folderName, parentFolderId } = req.body;
    if (!folderName) return res.status(400).json({ error: 'folderName is required' });

    const response = await driveApiFetch(user.email, 'https://www.googleapis.com/drive/v3/files?fields=id,name,mimeType,createdTime', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: folderName,
        mimeType: 'application/vnd.google-apps.folder',
        parents: [parentFolderId || rootFolderId],
      }),
    });
    res.json({ folder: response });
  } catch (err: any) {
    console.error('[drive] Create folder error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/drive/download/:fileId', async (req, res) => {
  const user = await requireUser(req, res);
  if (!user) return;
  const tokens = getDriveTokensForUser(user.email);
  if (!tokens) return res.status(400).json({ error: 'Google Drive not connected' });

  try {
    const { fileId } = req.params;
    const accessToken = await getAccessToken(user.email);

    const metaRes = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}?fields=name,mimeType`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    const meta = await metaRes.json();

    const dlRes = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    res.setHeader('Content-Type', dlRes.headers.get('content-type') || 'application/octet-stream');
    res.setHeader('Content-Disposition', `attachment; filename="${meta.name}"`);

    const reader = dlRes.body?.getReader();
    if (reader) {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        res.write(value);
      }
      res.end();
    } else {
      const buf = Buffer.from(await dlRes.arrayBuffer());
      res.end(buf);
    }
  } catch (err: any) {
    console.error('[drive] Download error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/drive/files/:fileId', async (req, res) => {
  const user = await requireUser(req, res);
  if (!user) return;
  const tokens = getDriveTokensForUser(user.email);
  if (!tokens) return res.status(400).json({ error: 'Google Drive not connected' });

  try {
    const accessToken = await getAccessToken(user.email);
    await fetch(`https://www.googleapis.com/drive/v3/files/${req.params.fileId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    res.json({ ok: true });
  } catch (err: any) {
    console.error('[drive] Delete error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

app.patch('/api/drive/files/:fileId', async (req, res) => {
  const user = await requireUser(req, res);
  if (!user) return;
  const tokens = getDriveTokensForUser(user.email);
  if (!tokens) return res.status(400).json({ error: 'Google Drive not connected' });

  try {
    const { name } = req.body;
    if (!name) return res.status(400).json({ error: 'name is required' });
    const response = await driveApiFetch(user.email, `https://www.googleapis.com/drive/v3/files/${req.params.fileId}?fields=id,name,modifiedTime`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name }),
    });
    res.json({ file: response });
  } catch (err: any) {
    console.error('[drive] Rename error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/drive/storage', async (req, res) => {
  const user = await requireUser(req, res);
  if (!user) return;
  const tokens = getDriveTokensForUser(user.email);
  if (!tokens) return res.status(400).json({ error: 'Google Drive not connected' });

  try {
    const response = await driveApiFetch(user.email, 'https://www.googleapis.com/drive/v3/about?fields=storageQuota(user,limit,usage,usageInDrive)');
    res.json({ storage: response.storageQuota });
  } catch (err: any) {
    console.error('[drive] Storage error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// Serve built static files
const distPath = path.join(process.cwd(), 'dist');
app.use(express.static(distPath, { index: false }));

app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api/')) return next();
  const indexPath = path.join(distPath, 'drive.html');
  res.sendFile(indexPath, (err) => { if (err) next(); });
});

// Listen
if (process.env.RUN_SERVER === 'true') {
  const PORT = Number(process.env.PORT) || 3002;
  const server = http.createServer(app);
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`📁 altitude Drive Server running on port ${PORT}`);
  });
}
