export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();
  if (req.headers['x-admin-key'] !== process.env.ADMIN_PASSWORD) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const { dataUrl } = req.body || {};
  const match = dataUrl && dataUrl.match(/^data:(image\/[a-zA-Z+]+);base64,(.+)$/);
  if (!match) return res.status(400).json({ error: 'Invalid image data' });

  const [, contentType, b64] = match;
  const buf = Buffer.from(b64, 'base64');
  const ext = contentType.split('/')[1].replace('jpeg', 'jpg');
  const path = `${Date.now()}-${Math.random().toString(36).slice(2, 9)}.${ext}`;

  const r = await fetch(
    `${process.env.SUPABASE_URL}/storage/v1/object/photos/${path}`,
    {
      method: 'POST',
      headers: {
        apikey: process.env.SUPABASE_SERVICE_ROLE_KEY,
        Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`,
        'Content-Type': contentType,
        'x-upsert': 'false'
      },
      body: buf
    }
  );
  if (!r.ok) {
    const text = await r.text();
    return res.status(500).json({ error: text });
  }
  res.status(200).json({
    url: `${process.env.SUPABASE_URL}/storage/v1/object/public/photos/${path}`
  });
    }
