/*
 * IVANA Revenue Diagnostic: scoring and the dollar estimate.
 *
 * Five levers: Fill, Show, Convert, Return, Visibility.
 * A real answer is scored against benchmarks. A "not sure" answer flags the
 * lever as a blind spot and takes points off Visibility.
 * Pure functions: score(answers) -> result object used by the results page.
 */
(function () {
  const C = window.IVANA_CONFIG;
  const B = C.benchmarks;

  const LEVERS = {
    fill: { name: "Fill", long: "Booked hours" },
    show: { name: "Show", long: "No-shows and cancellations" },
    convert: { name: "Convert", long: "Consults and visit value" },
    ret: { name: "Return", long: "Rebooking and lapsed clients" },
    vis: { name: "Visibility", long: "Seeing your own numbers" }
  };

  const TYPE_LABEL = {
    medspa: "med spas", salon: "salons", nails: "nail studios", lash: "lash and brow studios", dayspa: "day spas"
  };

  /* Typical visit value when the owner isn't sure (by business type). */
  const DEFAULT_TICKET = { medspa: 346, salon: 130, nails: 70, lash: 120, dayspa: 150 };

  function terms(type) {
    const med = type === "medspa";
    const russian = type === "nails";
    return {
      client: med ? "patient" : "client",
      clients: med ? "patients" : "clients",
      Client: med ? "Patient" : "Client",
      Clients: med ? "Patients" : "Clients",
      providers: med ? "providers" : russian ? "nail masters" : "providers",
      business: med ? "practice" : russian ? "studio" : "business",
      peers: TYPE_LABEL[type] || "beauty businesses"
    };
  }

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const pick = (map, v, dflt) => (v in map ? map[v] : dflt);
  const roundTo = (v, step) => Math.round(v / step) * step;

  function lerpScore(v, lo, hi) {
    return clamp(Math.round(((v - lo) / (hi - lo)) * 100), 5, 96);
  }

  function score(a) {
    const t = terms(a.type);
    const blind = [];
    const isBlind = (k) => a[k] === null && k in a;

    /* ---------- Fill ---------- */
    let fill = isBlind("fill") ? 40 : lerpScore(a.fill, 0.2, 0.85);
    if (isBlind("fill")) blind.push("fill");

    /* ---------- Show ---------- */
    let show = isBlind("noshows") ? 42 : pick({ 0.5: 90, 3: 58, 6: 28 }, a.noshows, 50);
    if (isBlind("noshows")) blind.push("noshows");
    show += pick({ yes: 8, some: 0, no: -12 }, a.deposits, 0);
    show = clamp(show, 5, 96);

    /* ---------- Convert ---------- */
    let ticketScore;
    if (isBlind("ticket")) ticketScore = 42;
    else if (a.type === "medspa") ticketScore = pick({ 110: 30, 200: 48, 325: 70, 480: 88 }, a.ticket, 55);
    else ticketScore = clamp(Math.round(35 + ((a.ticket / (DEFAULT_TICKET[a.type] || 200)) - 0.6) * 62), 25, 92);
    if (isBlind("ticket")) blind.push("ticket");
    let convert = ticketScore;
    if (a.type === "medspa" && "consults" in a) {
      const cs = isBlind("consults") ? 40 : pick({ 0.82: 92, 0.6: 62, 0.38: 30 }, a.consults, 55);
      if (isBlind("consults")) blind.push("consults");
      convert = Math.round(ticketScore * 0.4 + cs * 0.6);
    }

    /* ---------- Return ---------- */
    const rb = isBlind("rebook") ? 30 : pick({ 0.72: 92, 0.5: 58, 0.28: 30, 0.12: 14 }, a.rebook, 50);
    if (isBlind("rebook")) blind.push("rebook");
    const lp = isBlind("lapsed") ? 30 : pick({ 0.72: 88, 0.5: 58, 0.3: 30 }, a.lapsed, 50);
    if (isBlind("lapsed")) blind.push("lapsed");
    const ret = Math.round(rb * 0.6 + lp * 0.4);

    /* ---------- Visibility ---------- */
    if (isBlind("tools")) blind.push("tools");
    if (isBlind("goalPace")) blind.push("goalPace");
    let vis = 100;
    vis -= blind.length * 11;
    vis -= isBlind("tools") ? 6 : pick({ 1.5: 0, 4: 8, 7: 18 }, a.tools, 0);
    vis -= pick({ number: 0, rough: 10, none: 22 }, a.goal, 0);
    vis -= pick({ me: 20, sometimes: 10, know: 0 }, a.knowLever, 0);
    vis = clamp(vis, 8, 95);

    const levers = { fill, show, convert, ret, vis };

    const overall = clamp(
      Math.round(fill * 0.22 + show * 0.18 + convert * 0.18 + ret * 0.24 + vis * 0.18),
      12, 92
    );

    /* ---------- #1 constraint ---------- */
    const order = ["ret", "show", "fill", "convert", "vis"];
    let constraint = order.slice().sort((x, y) => levers[x] - levers[y] || order.indexOf(x) - order.indexOf(y))[0];
    if (blind.length >= 4 && levers.vis <= levers[constraint] + 10) constraint = "vis";

    /* ---------- Dollar estimate ---------- */
    const E = C.estimate;
    const P = a.providers || 1;
    const assumed = [];
    const u = a.fill != null ? a.fill : (assumed.push("how full your book is"), 0.5);
    const T = a.ticket != null ? a.ticket : (assumed.push("your typical visit value"), DEFAULT_TICKET[a.type] || 200);
    const cap = P * E.visitsPerProviderPerMonthAtFull;
    const visits = cap * u;
    const current = visits * T;

    const ns = a.noshows != null ? a.noshows : 4;
    const depositFactor = pick({ yes: 0.35, some: 0.75, no: 1 }, a.deposits, 1);
    const r = a.rebook != null ? a.rebook : 0.35;

    const gaps = {
      fill: Math.max(0, B.utilizationTop - u) * cap * T * E.recoverableShare.fill,
      show: ns * 4.3 * T * E.recoverableShare.show * depositFactor,
      ret: Math.max(0, B.rebookTop - r) * visits * T * E.recoverableShare.ret,
      convert: 0
    };
    if (a.type === "medspa") {
      const c = a.consults != null ? a.consults : 0.5;
      gaps.convert = Math.max(0, B.consultCloseTop - c) * P * E.consultsPerProviderPerMonth * T * E.recoverableShare.convert;
    } else if (ticketScore < 60) {
      gaps.convert = visits * T * 0.06;
    }
    let mid = gaps.fill + gaps.show + gaps.ret + gaps.convert;
    mid = Math.min(mid, current * E.maxShareOfRevenue);
    const low = Math.max(E.roundTo, roundTo(mid * E.lowFactor, E.roundTo));
    const high = Math.max(low + E.roundTo, roundTo(mid * E.highFactor, E.roundTo));

    a._blindCount = blind.length;
    const svc = (window.IVANA_SERVICES[a.type] || []).find((s) => s.value === a.service);
    const cycleDays = svc ? C.cycles[svc.cycle] : null;

    return {
      t, levers, overall, constraint, blind, assumed,
      estimate: { low, high, mid: (low + high) / 2, current: roundTo(current, 1000), gaps },
      service: svc, cycleDays,
      insight: insightLine(constraint, a, t, svc, cycleDays),
      unlock: unlockText(constraint, a, t, svc, cycleDays),
      selfCheck: selfCheck(a, constraint)
    };
  }

  const RB_WORDS = { 0.72: "most", 0.5: "about half", 0.28: "only a few", 0.12: "rarely any" };
  const FILL_WORDS = { 0.88: "you\u2019re turning people away", 0.72: "your book is mostly full", 0.52: "you have gaps on weekdays", 0.35: "you have a lot of open time" };
  const NS_WORDS = { 0.5: "0 to 1", 3: "2 to 4", 6: "5 or more" };

  function insightLine(k, a, t, svc, days) {
    const pct = (v) => Math.round(v * 100) + "%";
    if (k === "ret") {
      const first = a.rebook == null
        ? `You said you don\u2019t track how many ${t.clients} rebook before they leave`
        : `You said ${RB_WORDS[a.rebook]} of your ${t.clients} rebook before they leave`;
      const second = a.lapsed == null
        ? `, and you\u2019re not sure how many came back from 6 months ago.`
        : a.lapsed <= 0.3 ? `, and under half came back from 6 months ago.` : `.`;
      return `${first}${second} Top med spas pre-book ${pct(B.rebookTop)}. The average is ${pct(B.rebookAvg)}.`;
    }
    if (k === "show") {
      const first = a.noshows == null
        ? `You\u2019re not sure how many ${t.clients} no-show or cancel late each week`
        : `You said ${NS_WORDS[a.noshows]} ${t.clients} no-show or cancel late in a typical week`;
      const dep = a.deposits === "no" ? ", and you don\u2019t take deposits." : a.deposits === "some" ? ", and deposits are only sometimes required." : ".";
      return `${first}${dep} Across the industry, late cancellations run about ${pct(B.cancelRate)} and no-shows about ${pct(B.noShowRate)}. Every one is a chair you already paid for.`;
    }
    if (k === "fill") {
      const first = a.fill == null ? `You\u2019re not sure how full your book is most weeks` : `You said ${FILL_WORDS[a.fill]}`;
      return `${first}. The average service business books about ${pct(B.utilizationAvg)} of its available hours. The best run at ${pct(B.utilizationTop)}. The gap is usually ${t.clients} you already have, not new leads.`;
    }
    if (k === "convert") {
      if (a.type === "medspa" && a.consults !== undefined) {
        const c = a.consults == null ? `You don\u2019t track how many consults turn into treatment` : `You said about ${Math.round(a.consults * 10)} in 10 consults book a treatment`;
        return `${c}. Each consult that walks out is the most expensive lead you\u2019ll ever pay for: they already came in.`;
      }
      const tk = a.ticket == null ? `You\u2019re not sure what a typical visit is worth` : `Your typical visit is around $${a.ticket}`;
      if (a.type === "medspa") return `${tk}. The median med spa ticket is $${B.ticketMedian}, and top performers sit around $${B.ticketGood} to $${B.ticketTop}. That gap comes from treatment plans and add-ons, not price hikes.`;
      return `${tk}. The ${t.peers} that grow fastest lift the value of each visit with add-ons and plans tied to each ${t.client}\u2019s history, not with price hikes or discounts.`;
    }
    const n = a._blindCount || 0;
    return `You answered \u201Cnot sure\u201D on ${n} question${n === 1 ? "" : "s"} about your own numbers. That\u2019s common, and it isn\u2019t a lack of effort. It means your tools record activity but don\u2019t tell you what it means.`;
  }

  function unlockText(k, a, t, svc, days) {
    const svcLine = svc && days ? ` ${t.Clients} usually need ${svc.label.toLowerCase()} again about every ${days} days, so every ${t.client} has a return date you can calculate.` : "";
    return {
      ret: {
        title: "Bring back the revenue already in your " + t.client + " list",
        body: `Pre-book the next visit before they leave, and reach every ${t.client} on their return date.${svcLine} IVANA calculates each return date from the last treatment and puts who\u2019s due back on your list each week.`
      },
      show: {
        title: "Stop paying for empty chairs",
        body: `Require a deposit or card on file for every booking with IVANA Payments, and let confirmations go out automatically. The ${t.clients} who would have no-showed either confirm or free the slot early enough to refill it.`
      },
      fill: {
        title: "Fill the gaps from your own list first",
        body: `Before paying for new leads, fill weekday gaps with ${t.clients} who are already due back.${svcLine} IVANA ranks who to contact by the dollars at stake.`
      },
      convert: {
        title: a.type === "medspa" ? "Close more of the consults you already get" : "Raise the value of each visit",
        body: a.type === "medspa"
          ? `IVANA Whisper records and coaches consults, so you can see why a consult didn\u2019t close and fix it with the team, without sitting in on every one.`
          : `Use each ${t.client}\u2019s history to offer the right add-on or plan at checkout. Small, consistent lifts in ticket compound across every visit.`
      },
      vis: {
        title: "Get one morning answer: what to fix first",
        body: `IVANA measures every lever against your revenue goal and ranks this week\u2019s fixes by the dollars at stake. No more reading reports to work out what\u2019s wrong.`
      }
    }[k];
  }

  function selfCheck(a, constraint) {
    if (!a.selfLever) return null;
    const mine = LEVERS[a.selfLever].long.toLowerCase();
    if (a.selfLever === constraint) {
      return { agree: true, text: `You said the problem is ${mine}. Your answers agree. The question is how much it\u2019s costing you, and what to fix first inside it.` };
    }
    return { agree: false, text: `You said the problem is ${mine}. Your answers point somewhere else first: ${LEVERS[constraint].long.toLowerCase()}. Fixing the wrong lever is how good owners spend money and see nothing move.` };
  }

  const BLIND_INFO = {
    fill: { what: "How full your book really is", fix: "IVANA shows booked vs. available hours per provider from day one." },
    noshows: { what: "Your no-show and late-cancel rate", fix: "IVANA tracks no-shows and late cancels per provider, with the dollars lost." },
    ticket: { what: "What a typical visit is worth", fix: "IVANA calculates average ticket by service and by provider." },
    consults: { what: "How many consults turn into treatment", fix: "IVANA tracks every consult to the treatment it became (or didn\u2019t)." },
    rebook: { what: "How many clients rebook before they leave", fix: "IVANA measures rebooking at checkout, every day." },
    lapsed: { what: "How many clients from 6 months ago came back", fix: "IVANA lists every lapsed client with their return date and value." },
    tools: { what: "How many tools you\u2019re paying for", fix: "IVANA replaces most of them with one system." },
    goalPace: { what: "Whether you\u2019re on pace for this month", fix: "IVANA shows your pace against goal every morning." }
  };

  window.IVANA_SCORING = { score, terms, LEVERS, BLIND_INFO };
})();
