/*
 * IVANA Revenue Diagnostic: editable settings.
 *
 * Everything a marketer may want to change without touching the quiz logic
 * lives here: claims, links, benchmarks and the dollar-estimate assumptions.
 */
window.IVANA_CONFIG = {
  /* ------------------------------------------------------------------
   * CLAIMS THAT NEED SIGN-OFF
   * These two lines were requested for the draft. The IVANA brand book and
   * messaging doc say "no made-up numbers, every stat needs a real source"
   * and "no invented testimonials or results". Confirm both with Ivana
   * (or swap in the safe alternatives) before running paid traffic.
   * Set `enabled: false` to hide a claim everywhere it appears.
   * ------------------------------------------------------------------ */
  claims: {
    aiLine: {
      enabled: true,
      text: "This AI agent trained on $40 million in med spa revenue will tell you exactly what\u2019s broken in your business and the hidden levers that will scale your practice while you work less.",
      safeAlternative: "Built on the same treatment-cycle and bottleneck math IVANA runs inside your practice every day."
    },
    socialProof: {
      enabled: true,
      text: "120 med spa owners already found their edge",
      safeAlternative: "Built by a team that has worked inside 100+ beauty businesses"
    }
  },

  /* Avatar images for the social-proof stack. Leave empty to show initials.
   * Use only real, approved photos. */
  avatars: [
    { initials: "AM", image: "" },
    { initials: "JR", image: "" },
    { initials: "KL", image: "" },
    { initials: "SN", image: "" },
    { initials: "DV", image: "" }
  ],

  /* Where "Book my walkthrough" goes. Paste a Calendly / Cal.com / GHL link.
   * If `bookingEmbed` is true and the URL allows framing, it is embedded on
   * the results page; otherwise it opens in a new tab. */
  bookingUrl: "https://ivanaos.com",
  bookingEmbed: false,
  callLength: "20-minute",

  /* Leads are POSTed here (a Vercel function that forwards to LEAD_WEBHOOK_URL). */
  leadEndpoint: "/api/lead",

  /* ------------------------------------------------------------------
   * BENCHMARKS (used for scoring and the copy on the results page)
   * ------------------------------------------------------------------ */
  benchmarks: {
    rebookAvg: 0.40,
    rebookTop: 0.69,
    utilizationAvg: 0.38,
    utilizationTop: 0.80,
    noShowRate: 0.05,
    cancelRate: 0.16,
    ticketMedian: 216,
    ticketGood: 346,
    ticketTop: 484,
    consultCloseTop: 0.70
  },

  /* Treatment-cycle return dates (days), shown on the results page. */
  cycles: {
    tox: 105, filler: 270, facial: 35, laser: 42, lash: 21, nails: 21, color: 42, brows: 28, massage: 30, body: 30
  },

  /* Assumptions behind the dollar estimate. Kept conservative on purpose:
   * the range is labelled as an estimate built from the prospect's answers. */
  estimate: {
    visitsPerProviderPerMonthAtFull: 90,
    recoverableShare: { fill: 0.30, show: 0.55, ret: 0.50, convert: 0.40 },
    consultsPerProviderPerMonth: 14,
    lowFactor: 0.7,
    highFactor: 1.3,
    maxShareOfRevenue: 0.6,
    roundTo: 500
  }
};
