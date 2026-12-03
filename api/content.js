export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store, max-age=0, must-revalidate');

  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return res.status(500).json({ error: 'Supabase env vars missing on Vercel' });
  }

  try {
    const url = `${process.env.SUPABASE_URL}/rest/v1/site_content?id=eq.1&select=data`;
    const r = await fetch(url, {
      headers: {
        apikey: process.env.SUPABASE_SERVICE_ROLE_KEY,
        Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`
      },
      cache: 'no-store'
    });
    if (!r.ok) {
      const text = await r.text();
      return res.status(500).json({ error: 'Supabase read failed', detail: text });
    }
    const rows = await r.json();
    return res.status(200).json(rows[0]?.data ?? null);
  } catch (e) {
    return res.status(500).json({ error: 'content fetch error', detail: e.message });
  }
}
