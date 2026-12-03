export default async function handler(req, res) {
  const url = `${process.env.SUPABASE_URL}/rest/v1/site_content?id=eq.1&select=data`;
  const r = await fetch(url, {
    headers: {
      apikey: process.env.SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`
    }
  });
  if (!r.ok) return res.status(500).json({ error: 'read failed' });
  const rows = await r.json();
  res.setHeader('Cache-Control', 's-maxage=30, stale-while-revalidate=300');
  res.status(200).json(rows[0]?.data ?? null);
}
