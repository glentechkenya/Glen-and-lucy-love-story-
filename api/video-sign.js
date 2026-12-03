import { verifyToken } from '../lib/vault-auth.js';

const SB_URL = process.env.SUPABASE_URL;
const SB_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const H = { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}` };

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();
  if (req.headers['x-admin-key'] !== process.env.ADMIN_PASSWORD) return res.status(401).json({ error: 'Unauthorized' });
  if (!SB_URL || !SB_KEY) return res.status(500).json({ error: 'Server not configured' });

  const { fileType, scope } = req.body || {};
  const allowed = ['video/mp4', 'video/webm', 'video/quicktime', 'video/x-m4v'];
  if (!allowed.includes(fileType)) {
    return res.status(400).json({ error: 'Unsupported video type. Use MP4 or WebM.' });
  }

  const isPrivate = scope === 'private';
  if (isPrivate && !verifyToken(req.headers['x-vault-token'])) {
    return res.status(401).json({ error: 'Vault locked' });
  }

  const bucket = isPrivate ? 'private-videos' : 'videos';
  const ext = fileType.includes('webm') ? 'webm' : (fileType.includes('quicktime') ? 'mov' : 'mp4');
  const path = `videos/${Date.now()}-${Math.random().toString(36).slice(2, 10)}.${ext}`;

  const r = await fetch(`${SB_URL}/storage/v1/object/upload/sign/${bucket}/${path}`, {
    method: 'POST',
    headers: { ...H, 'Content-Type': 'application/json' },
    body: JSON.stringify({})
  });

  if (!r.ok) {
    const detail = await r.text();
    return res.status(500).json({ error: 'Sign failed', detail });
  }

  const data = await r.json();

  // Supabase upload-sign returns { url, token }. Download-sign returns { signedURL }.
  // Accept both shapes for safety.
  const rawPath = data.url || data.signedURL || data.signedUrl || '';
  if (!rawPath) {
    return res.status(500).json({ error: 'No signed URL returned', detail: JSON.stringify(data) });
  }

  const uploadUrl = rawPath.startsWith('http')
    ? rawPath
    : `${SB_URL}/storage/v1${rawPath.startsWith('/') ? '' : '/'}${rawPath}`;

  return res.status(200).json({
    uploadUrl,
    path,
    bucket
  });
                                       }
