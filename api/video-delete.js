const SB_URL = process.env.SUPABASE_URL;
const SB_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const H = { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}` };

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();
  if (req.headers['x-admin-key'] !== process.env.ADMIN_PASSWORD) return res.status(401).json({ error: 'Unauthorized' });
  if (!SB_URL || !SB_KEY) return res.status(500).json({ error: 'Server not configured' });

  const { url } = req.body || {};
  if (!url) return res.status(400).json({ error: 'Missing url' });
  const match = url.match(/\/storage\/v1\/object\/public\/([^/]+)\/(.+)$/);
  if (!match || match[1] !== 'videos') return res.status(400).json({ error: 'Invalid URL' });

  const r = await fetch(`${SB_URL}/storage/v1/object/${match[1]}/${match[2]}`, { method: 'DELETE', headers: H });
  if (!r.ok) return res.status(500).json({ error: 'Delete failed' });
  return res.status(200).json({ ok: true });
}
