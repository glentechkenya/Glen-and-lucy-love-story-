import { makeToken, verifyToken } from '../lib/vault-auth.js';

const SB_URL = process.env.SUPABASE_URL;
const SB_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const H = () => ({ apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}` });

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();
  if (!SB_URL || !SB_KEY) return res.status(500).json({ error: 'Server not configured' });

  const { action } = req.body || {};
  const token = req.headers['x-vault-token'];

  if (action === 'unlock') {
    const { password } = req.body;
    if (!process.env.VAULT_PASSWORD) return res.status(500).json({ error: 'VAULT_PASSWORD not set' });
    if (!password || password !== process.env.VAULT_PASSWORD) {
      return res.status(401).json({ error: 'Incorrect vault password' });
    }
    return res.status(200).json({ token: makeToken(), expiresAt: Date.now() + 2 * 60 * 60 * 1000 });
  }

  if (!verifyToken(token)) return res.status(401).json({ error: 'Vault locked' });

  if (action === 'list') {
    const r = await fetch(`${SB_URL}/rest/v1/vault_items?select=*&order=created_at.desc`, { headers: H() });
    if (!r.ok) return res.status(500).json({ error: 'List failed' });
    return res.status(200).json({ items: await r.json() });
  }

  if (action === 'add') {
    const { item } = req.body;
    if (!item || !item.storage_path) return res.status(400).json({ error: 'Invalid item' });
    const r = await fetch(`${SB_URL}/rest/v1/vault_items`, {
      method: 'POST',
      headers: { ...H(), 'Content-Type': 'application/json', Prefer: 'return=representation' },
      body: JSON.stringify([{
        title: item.title || '',
        description: item.description || '',
        media_date: item.date || '',
        storage_path: item.storage_path,
        bucket: item.bucket || 'private-videos',
        media_type: item.type || 'video'
      }])
    });
    if (!r.ok) return res.status(500).json({ error: 'Add failed', detail: await r.text() });
    const rows = await r.json();
    return res.status(200).json({ item: rows[0] });
  }

  if (action === 'delete') {
    const { id } = req.body;
    if (!id) return res.status(400).json({ error: 'Missing id' });
    const g = await fetch(`${SB_URL}/rest/v1/vault_items?id=eq.${encodeURIComponent(id)}&select=*`, { headers: H() });
    if (!g.ok) return res.status(500).json({ error: 'Lookup failed' });
    const rows = await g.json();
    if (!rows.length) return res.status(404).json({ error: 'Not found' });
    const item = rows[0];
    await fetch(`${SB_URL}/storage/v1/object/${item.bucket}/${item.storage_path}`, { method: 'DELETE', headers: H() });
    const d = await fetch(`${SB_URL}/rest/v1/vault_items?id=eq.${encodeURIComponent(id)}`, { method: 'DELETE', headers: H() });
    if (!d.ok) return res.status(500).json({ error: 'Delete failed' });
    return res.status(200).json({ ok: true });
  }

  if (action === 'signed-url') {
    const { id } = req.body;
    if (!id) return res.status(400).json({ error: 'Missing id' });
    const g = await fetch(`${SB_URL}/rest/v1/vault_items?id=eq.${encodeURIComponent(id)}&select=*`, { headers: H() });
    if (!g.ok) return res.status(500).json({ error: 'Lookup failed' });
    const rows = await g.json();
    if (!rows.length) return res.status(404).json({ error: 'Not found' });
    const item = rows[0];
    const s = await fetch(`${SB_URL}/storage/v1/object/sign/${item.bucket}/${item.storage_path}`, {
      method: 'POST',
      headers: { ...H(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ expiresIn: 3600 })
    });
    if (!s.ok) return res.status(500).json({ error: 'Sign failed' });
    const sData = await s.json();
    const u = sData.signedURL || sData.signedUrl || '';
    const fullUrl = u.startsWith('http') ? u : `${SB_URL}/storage/v1${u}`;
    return res.status(200).json({ url: fullUrl, media_type: item.media_type });
  }

  return res.status(400).json({ error: 'Unknown action' });
}
