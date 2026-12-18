/* IVANA Revenue Diagnostic: landing interactions, quiz engine, gate and results. */
(function () {
  const C = window.IVANA_CONFIG;
  const Q = window.IVANA_QUESTIONS;
  const S = window.IVANA_SCORING;
  const $ = (sel, el = document) => el.querySelector(sel);
  const $$ = (sel, el = document) => Array.from(el.querySelectorAll(sel));
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const money = (n) => "$" + Math.round(n).toLocaleString("en-US");

  /* ================= Landing ================= */
  $("#yr").textContent = new Date().getFullYear();

  // Claims (editable in config.js)
  $$("[data-claim]").forEach((el) => {
    const claim = C.claims[el.dataset.claim];
    if (!claim || !claim.enabled) { el.remove(); return; }
    if (el.dataset.claim === "aiLine") el.textContent = claim.text;
  });
  const proofText = $("#proofText");
  if (proofText) {
    const txt = C.claims.socialProof.text;
    const m = txt.match(/^(\d[\d,+]*\s*)(.*)$/);
    proofText.innerHTML = m ? `<strong>${esc(m[1])}</strong>${esc(m[2])}` : esc(txt);
    $("#avatars").innerHTML = C.avatars.map((a) =>
      `<span class="avatar">${a.image ? `<img src="${esc(a.image)}" alt="">` : esc(a.initials)}</span>`).join("");
  }

  // Scroll reveal
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("visible"); io.unobserve(e.target); } });
  }, { threshold: 0.1 });
  $$(".fade-up").forEach((el) => io.observe(el));

  // FAQ
  $$(".faq-item").forEach((item) => {
    $(".faq-q", item).addEventListener("click", () => {
      const open = item.classList.toggle("active");
      const a = $(".faq-a", item);
      a.style.maxHeight = open ? a.scrollHeight + "px" : 0;
    });
  });

  // UTM / source capture
  const params = new URLSearchParams(location.search);
  const source = {};
  ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "fbclid", "gclid"].forEach((k) => {
    if (params.get(k)) source[k] = params.get(k);
  });

  /* ================= Quiz engine ================= */
  const app = $("#app"), stage = $("#stage"), bar = $("#progressBar"), backBtn = $("#backBtn");
  const state = { answers: {}, labels: {}, i: 0, phase: "quiz", lead: null, result: null };

  const ACTS = { 1: "About your business", 2: "How the week runs", 3: "The honest part" };

  function visible() { return Q.filter((q) => !q.showIf || q.showIf(state.answers)); }
  function terms() { return S.terms(state.answers.type || "medspa"); }

  function openApp() {
    app.classList.add("open");
    requestAnimationFrame(() => app.classList.add("show"));
    document.body.style.overflow = "hidden";
    if (state.phase === "quiz") renderQuestion();
    track("diagnostic_start");
  }
  function closeApp() {
    app.classList.remove("show");
    setTimeout(() => app.classList.remove("open"), 300);
    document.body.style.overflow = "";
  }
  $$("[data-start]").forEach((b) => b.addEventListener("click", openApp));
  $("#closeBtn").addEventListener("click", closeApp);
  backBtn.addEventListener("click", back);

  function back() {
    if (state.phase === "gate") { state.phase = "quiz"; state.i = visible().length - 1; renderQuestion(); return; }
    if (state.phase !== "quiz") return;
    if (state.i === 0) { closeApp(); return; }
    state.i -= 1; renderQuestion();
  }

  function setProgress(frac) { bar.style.width = Math.round(frac * 100) + "%"; }

  function renderQuestion() {
    const list = visible();
    const q = list[state.i];
    const t = terms();
    const mains = [...new Set(list.map((x) => x.n))];
    const num = mains.indexOf(q.n) + 1;
    setProgress((state.i) / (list.length + 1));
    backBtn.disabled = false;

    const opts = q.options(t, state.answers);
    const chips = opts.length >= 5 && opts.every((o) => o.label.length < 20) && !opts.some((o) => o.blind);
    const current = q.id in state.answers ? state.answers[q.id] : undefined;

    stage.innerHTML = `
      <div class="q-card enter">
        <div class="q-meta"><span class="label">${ACTS[q.act]}</span><span class="label">${q.sub ? "Quick follow-up" : `Question ${num} of ${mains.length}`}</span></div>
        <h2 class="q-title">${esc(q.prompt(t, state.answers))}</h2>
        ${q.quote ? `<p class="q-quote">${esc(q.quote(t))}</p>` : ""}
        ${q.help ? `<p class="q-help">${esc(q.help(t))}</p>` : ""}
        <div class="opts ${chips ? "chips" : ""}">
          ${opts.map((o, k) => `
            <button class="opt-btn ${o.blind ? "unsure" : ""} ${current !== undefined && current === (o.blind ? null : o.value) && state.labels[q.id] === o.label ? "sel" : ""}" data-k="${k}">
              <span class="k">${k + 1}</span><span>${esc(o.label)}</span>
            </button>`).join("")}
        </div>
        ${q.act === 3 && !q.sub && q.n === 13 ? `<p class="act-note">Almost there. Two honest answers left.</p>` : ""}
        ${q.n === 5 && !q.sub ? `<p class="act-note">Not sure is a real answer here. It tells us what you can\u2019t see yet.</p>` : ""}
      </div>`;

    $$(".opt-btn", stage).forEach((btn) => btn.addEventListener("click", () => choose(q, opts[+btn.dataset.k], btn)));
  }

  let busy = false;
  function choose(q, opt, btn) {
    if (busy) return;
    busy = true;
    $$(".opt-btn", stage).forEach((b) => b.classList.remove("sel"));
    btn.classList.add("sel");
    state.answers[q.id] = opt.blind ? null : opt.value;
    state.labels[q.id] = opt.label;
    if (q.id === "type") delete state.answers.service; // service list depends on type
    track("diagnostic_answer", { q: q.id });
    setTimeout(() => {
      busy = false;
      const list = visible();
      const idx = list.indexOf(q);
      if (idx < list.length - 1) { state.i = idx + 1; renderQuestion(); }
      else renderGate();
    }, 260);
  }

  document.addEventListener("keydown", (e) => {
    if (!app.classList.contains("open")) return;
    if (e.key === "Escape") closeApp();
    if (state.phase === "quiz" && /^[1-9]$/.test(e.key)) {
      const btn = $$(".opt-btn", stage)[+e.key - 1];
      if (btn) btn.click();
    }
  });

  function cleanAnswers() {
    const keep = new Set(visible().map((q) => q.id));
    const out = {};
    Object.keys(state.answers).forEach((k) => { if (keep.has(k)) out[k] = state.answers[k]; });
    return out;
  }

  /* ================= Gate ================= */
  function renderGate() {
    state.phase = "gate";
    setProgress(0.94);
    const t = terms();
    const r = S.score(cleanAnswers());
    stage.innerHTML = `
      <div class="q-card gate enter">
        <span class="label">Your diagnostic is ready</span>
        <h2 class="q-title" style="margin-top:14px">We found your #1 constraint.<span class="turn">Tell us where to reach you, and your results unlock.</span></h2>
        <div class="preview-lock">
          <span>Revenue score</span><span>#1 constraint</span>${r.blind.length ? `<span>${r.blind.length} blind spot${r.blind.length === 1 ? "" : "s"}</span>` : ""}<span>Estimated range</span><span>12-month cost</span>
        </div>
        <form class="form" id="gateForm" novalidate>
          <div class="row2">
            <div class="field"><label for="f-name">First name</label><input id="f-name" name="name" autocomplete="given-name" required></div>
            <div class="field"><label for="f-biz">${t.business === "practice" ? "Practice" : "Business"} name</label><input id="f-biz" name="business" autocomplete="organization"></div>
          </div>
          <div class="field"><label for="f-email">Email</label><input id="f-email" name="email" type="email" autocomplete="email" required></div>
          <div class="field"><label for="f-phone">Mobile (optional)</label><input id="f-phone" name="phone" type="tel" autocomplete="tel"></div>
          <div class="field"><label for="f-rev">Monthly revenue (optional)</label>
            <select id="f-rev" name="revenue">
              <option value="">Prefer not to say</option>
              <option>Under $30k</option><option>$30k to $60k</option><option>$60k to $100k</option><option>$100k to $200k</option><option>$200k+</option>
            </select>
          </div>
          <button class="btn btn-primary btn-lg" type="submit" style="margin-top:8px">Show my results <span class="arrow">&rarr;</span></button>
          <p class="fine">No spam. We only use this to follow up about your results.</p>
        </form>
      </div>`;
    $("#f-name").focus();
    $("#gateForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const f = e.target;
      const name = f.name.value.trim(), email = f.email.value.trim();
      let ok = true;
      [["name", name.length > 0], ["email", /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)]].forEach(([k, valid]) => {
        f[k].closest(".field").classList.toggle("err", !valid);
        if (!valid) ok = false;
      });
      if (!ok) return;
      state.lead = { name, email, phone: f.phone.value.trim(), business: f.business.value.trim(), revenue: f.revenue.value };
      const answers = cleanAnswers();
      state.result = S.score(answers);
      sendLead(answers, state.result);
      renderCalc();
    });
  }

  function sendLead(answers, r) {
    const payload = {
      lead: state.lead,
      answers, labels: state.labels,
      result: {
        score: r.overall, constraint: r.constraint, levers: r.levers, blindSpots: r.blind,
        estimateLow: r.estimate.low, estimateHigh: r.estimate.high
      },
      source, page: location.href, at: new Date().toISOString()
    };
    try {
      fetch(C.leadEndpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload), keepalive: true }).catch(() => {});
    } catch (e) { /* never block the results */ }
    track("diagnostic_lead", { score: r.overall, constraint: r.constraint });
  }

  /* ================= Calculating ================= */
  function renderCalc() {
    state.phase = "calc";
    backBtn.disabled = true;
    const t = terms();
    const steps = [
      "Scoring your book against utilization benchmarks",
      `Checking rebooking and lapsed ${t.clients}`,
      "Measuring no-show exposure",
      "Ranking your five levers",
      "Estimating what the gap is worth"
    ];
    stage.innerHTML = `<div class="calc q-card enter"><div class="ring"></div><h2 class="q-title">Reading your answers&hellip;</h2>
      <ul>${steps.map((s) => `<li><span class="c"></span>${esc(s)}</li>`).join("")}</ul></div>`;
    const lis = $$(".calc li", stage);
    lis.forEach((li, k) => setTimeout(() => li.classList.add("done"), 450 + k * 480));
    setTimeout(renderResults, 450 + steps.length * 480 + 300);
  }

  /* ================= Results ================= */
  function renderResults() {
    state.phase = "results";
    setProgress(1);
    backBtn.disabled = true;
    const r = state.result;
    const t = r.t;
    const name = state.lead && state.lead.name ? state.lead.name.split(" ")[0] : "";
    const L = S.LEVERS;
    const scoreWord = r.overall >= 75 ? "Strong, with room to grow" : r.overall >= 55 ? "Solid, but something is capping you" : r.overall >= 35 ? "Revenue is leaking" : "Revenue is leaking in several places";
    const yearLow = r.estimate.low * 12, yearHigh = r.estimate.high * 12;
    const unlock = r.unlock;
    const blindItems = r.blind.map((k) => S.BLIND_INFO[k]).filter(Boolean);
    const levelClass = (v) => (v < 40 ? "weak" : v < 60 ? "mid" : "");
    const blindLever = { fill: "fill", noshows: "show", ticket: "convert", consults: "convert", rebook: "ret", lapsed: "ret", tools: "vis", goalPace: "vis" };
    const leverHasBlind = (k) => r.blind.some((b) => blindLever[b] === k);
    const swapTerms = (s) => s.replace(/\bclients\b/g, t.clients).replace(/\bclient\b/g, t.client);

    const bookingHref = (() => {
      let u = C.bookingUrl;
      if (/calendly\.com/.test(u) && state.lead) {
        const sep = u.includes("?") ? "&" : "?";
        u += `${sep}name=${encodeURIComponent(state.lead.name)}&email=${encodeURIComponent(state.lead.email)}`;
      }
      return u;
    })();

    stage.innerHTML = `
      <div class="results q-card enter">
        <div class="r-head">
          <div>
            <span class="label">${name ? esc(name) + ", here\u2019s" : "Here\u2019s"} your revenue diagnostic</span>
            <h1 style="margin-top:14px">${esc(scoreWord)}.<span class="turn">Your #1 constraint is ${esc(L[r.constraint].long.toLowerCase())}.</span></h1>
          </div>
          <div class="score-dial" aria-label="Score ${r.overall} out of 100">
            <svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="44" fill="none" stroke="rgba(255,255,255,0.06)" stroke-width="5"/>
              <circle id="dialArc" cx="50" cy="50" r="44" fill="none" stroke="#B8A99A" stroke-width="5" stroke-linecap="round" stroke-dasharray="276.5" stroke-dashoffset="276.5" style="transition:stroke-dashoffset 1.6s cubic-bezier(.16,1,.3,1)"/></svg>
            <div class="num"><b id="scoreNum">0</b><span>out of 100</span></div>
          </div>
        </div>

        <div class="r-grid">
          <div class="r-stack">
            <div class="r-card constraint">
              <span class="tag">#1 constraint &middot; ${esc(L[r.constraint].name)}</span>
              <h2>${esc(L[r.constraint].long)}</h2>
              <p class="insight">${esc(r.insight)}</p>
              ${r.selfCheck ? `<div class="selfcheck">${esc(r.selfCheck.text)}</div>` : ""}
              <div class="unlock">
                <span class="label" style="margin-bottom:8px">Your quickest revenue unlock</span>
                <h3>${esc(unlock.title)}</h3>
                <p>${esc(unlock.body)}</p>
              </div>
            </div>

            <div class="r-card">
              <span class="label">What happens in 12 months if nothing changes</span>
              <div class="r-chart" id="lossChart"></div>
              <div class="r-legend">
                <span><i style="background:var(--danger)"></i>Revenue left on the table if nothing changes</span>
                <span><i style="background:var(--taupe)"></i>If you fix your #1 lever first</span>
              </div>
            </div>
          </div>

          <div class="r-stack">
            <div class="r-card money">
              <span class="label">Estimated revenue left on the table</span>
              <div class="range">${money(r.estimate.low)}&ndash;${money(r.estimate.high)}<small> /month</small></div>
              <p>That&rsquo;s roughly ${money(yearLow)} to ${money(yearHigh)} a year, mostly from ${esc(t.clients)} and hours you already have.</p>
              <p class="est-note">Estimate only, built from your answers and industry benchmarks${r.assumed.length ? `. Where you weren\u2019t sure (${esc(r.assumed.join(", "))}), we used a typical value` : ""}. It is not a promise or a guarantee of results.</p>
            </div>

            <div class="r-card">
              <span class="label">Your five levers</span>
              <div class="levers">
                ${["fill", "show", "convert", "ret", "vis"].map((k) => `
                  <div class="lever-row ${levelClass(r.levers[k])}">
                    <div class="top"><span>${esc(L[k].name)}${leverHasBlind(k) ? `<span class="blindtag">blind spot</span>` : ""}</span><span>${r.levers[k]}/100</span></div>
                    <div class="track"><div class="fill" data-w="${r.levers[k]}"></div></div>
                  </div>`).join("")}
              </div>
            </div>

            <div class="r-card blindbox">
              <span class="label">Your blind spots</span>
              ${blindItems.length ? `<ul>${blindItems.map((b) => `
                <li><span class="q">?</span><div><b>${esc(swapTerms(b.what))}</b><span>${esc(swapTerms(b.fix))}</span></div></li>`).join("")}</ul>`
                : `<p class="none">You answered every question with a real number. That puts you ahead of most owners. The next step is checking those numbers against your actual data.</p>`}
            </div>
          </div>
        </div>

        <div class="r-card book">
          <span class="label">The 3 numbers we can&rsquo;t see from a quiz</span>
          <h2 style="margin-top:14px">Your answers are a starting point.<span class="turn">Your data has the real answer.</span></h2>
          <ol>
            <li>Your real rebooking and return rate, by ${esc(t.providers.replace(/s$/, ""))}</li>
            <li>Exactly which ${esc(t.clients)} are due back this month, and what they&rsquo;re worth</li>
            <li>The true cost of your no-shows and empty hours</li>
          </ol>
          <p class="lead" style="max-width:560px;margin:0 auto 26px">On a ${esc(C.callLength)} call, we&rsquo;ll walk through your results and show you how IVANA finds these numbers for your ${esc(t.business)}.</p>
          <a class="btn btn-primary btn-lg" href="${esc(bookingHref)}" target="_blank" rel="noopener" id="bookBtn">Book my ${esc(C.callLength)} walkthrough <span class="arrow">&rarr;</span></a>
          ${C.bookingEmbed ? `<iframe src="${esc(bookingHref)}" title="Book a walkthrough" loading="lazy"></iframe>` : ""}
        </div>
      </div>`;

    $("#bookBtn").addEventListener("click", () => track("diagnostic_book_click", { score: r.overall }));

    // Animate dial, number and lever bars
    requestAnimationFrame(() => {
      $("#dialArc").style.strokeDashoffset = 276.5 * (1 - r.overall / 100);
      $$(".lever-row .fill", stage).forEach((el) => (el.style.width = el.dataset.w + "%"));
      const el = $("#scoreNum"), start = performance.now();
      (function tick(now) {
        const p = Math.min(1, (now - start) / 1400);
        el.textContent = Math.round(r.overall * (1 - Math.pow(1 - p, 3)));
        if (p < 1) requestAnimationFrame(tick);
      })(start);
    });
    drawLossChart($("#lossChart"), r);
    app.scrollTop = 0;
  }

  function drawLossChart(el, r) {
    const W = 520, H = 170, padL = 4, padR = 70, padT = 10, padB = 24;
    const mid = (r.estimate.low + r.estimate.high) / 2;
    const g = r.estimate.gaps;
    const total = (g.fill + g.show + g.ret + g.convert) || 1;
    const share = r.constraint === "vis" ? 0.35 : Math.min(0.85, Math.max(0.25, (g[r.constraint] || 0) / total));
    const doNothing = [], fixFirst = [];
    let a = 0, b = 0;
    for (let m = 0; m <= 12; m++) {
      if (m > 0) {
        a += mid * Math.pow(1.02, m - 1);           // the leak compounds as lapsed clients stay lapsed
        const ramp = Math.min(1, m / 3);            // fixes take a couple of months to land
        b += mid * Math.pow(1.02, m - 1) * (1 - share * ramp);
      }
      doNothing.push(a); fixFirst.push(b);
    }
    const max = a || 1;
    const x = (m) => padL + (m / 12) * (W - padL - padR);
    const y = (v) => padT + (v / max) * (H - padT - padB);
    const path = (arr) => arr.map((v, m) => `${m ? "L" : "M"}${x(m).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
    const k = (v) => "$" + (v >= 1000 ? Math.round(v / 1000) + "k" : Math.round(v));
    el.innerHTML = `
      <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">
        <defs><linearGradient id="rl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FCA5A5" stop-opacity="0"/><stop offset="1" stop-color="#FCA5A5" stop-opacity=".14"/></linearGradient></defs>
        ${[0, 0.5, 1].map((f) => `<line x1="${padL}" x2="${W - padR}" y1="${padT + f * (H - padT - padB)}" y2="${padT + f * (H - padT - padB)}" stroke="rgba(255,255,255,0.05)"/>`).join("")}
        <path d="${path(doNothing)} L${x(12)},${padT} L${x(0)},${padT} Z" fill="url(#rl)" opacity=".9"/>
        <path d="${path(fixFirst)}" fill="none" stroke="#B8A99A" stroke-width="2" stroke-dasharray="5 5" stroke-linecap="round"/>
        <path class="draw" d="${path(doNothing)}" fill="none" stroke="#FCA5A5" stroke-width="2.4" stroke-linecap="round" style="stroke-dasharray:900;stroke-dashoffset:900;animation:draw 2.4s cubic-bezier(.16,1,.3,1) .3s forwards"/>
        <circle cx="${x(12)}" cy="${y(a)}" r="4" fill="#FCA5A5"/>
        <text x="${x(12) + 8}" y="${y(a) + 4}" fill="#FCA5A5" font-size="13" font-family="Inter">&minus;${k(a)}</text>
        <text x="${x(12) + 8}" y="${y(b) + 4}" fill="#B8A99A" font-size="12" font-family="Inter">&minus;${k(b)}</text>
        <text x="${x(0)}" y="${H - 4}" fill="#8A8A8A" font-size="11" font-family="Inter">Today</text>
        <text x="${x(6)}" y="${H - 4}" fill="#8A8A8A" font-size="11" font-family="Inter" text-anchor="middle">6 months</text>
        <text x="${x(12)}" y="${H - 4}" fill="#8A8A8A" font-size="11" font-family="Inter" text-anchor="end">12 months</text>
      </svg>`;
  }

  /* ================= Tracking hooks ================= */
  function track(event, data) {
    try {
      if (window.fbq) window.fbq("trackCustom", event, data || {});
      if (window.gtag) window.gtag("event", event, data || {});
      if (window.dataLayer) window.dataLayer.push(Object.assign({ event }, data || {}));
    } catch (e) { /* ignore */ }
  }

  // Deep link: /?start=1 opens the diagnostic directly (useful for ads)
  if (params.get("start") === "1") openApp();
})();
