// Vercel serverless function: receives diagnostic leads and forwards them.
// Set LEAD_WEBHOOK_URL in Vercel (Zapier, Make, GoHighLevel, n8n, etc.) to receive every lead.
module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ ok: false });
  }
  let body = req.body;
  if (typeof body === "string") {
    try { body = JSON.parse(body); } catch (e) { return res.status(400).json({ ok: false }); }
  }
  const lead = body && body.lead;
  if (!lead || !lead.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(lead.email)) {
    return res.status(400).json({ ok: false, error: "email required" });
  }

  const record = {
    name: String(lead.name || "").slice(0, 120),
    email: String(lead.email).slice(0, 200),
    phone: String(lead.phone || "").slice(0, 40),
    business: String(lead.business || "").slice(0, 200),
    revenue: String(lead.revenue || "").slice(0, 40),
    score: body.result && body.result.score,
    constraint: body.result && body.result.constraint,
    estimate_low: body.result && body.result.estimateLow,
    estimate_high: body.result && body.result.estimateHigh,
    blind_spots: body.result && (body.result.blindSpots || []).join(", "),
    levers: body.result && body.result.levers,
    answers: body.labels || {},
    source: body.source || {},
    page: body.page,
    received_at: new Date().toISOString()
  };

  const url = process.env.LEAD_WEBHOOK_URL;
  if (url) {
    try {
      await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(record) });
    } catch (e) {
      console.error("lead webhook failed", e && e.message);
    }
  } else {
    console.log("diagnostic lead (no LEAD_WEBHOOK_URL set)", JSON.stringify({ score: record.score, constraint: record.constraint }));
  }
  return res.status(200).json({ ok: true });
};
