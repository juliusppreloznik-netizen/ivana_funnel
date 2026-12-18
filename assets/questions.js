/*
 * IVANA Revenue Diagnostic: the question set.
 *
 * Every question is answerable from memory in about five seconds.
 * "Not sure" answers are scored as blind spots (blind: true) and feed the
 * Visibility lever and the blind-spots box on the results page.
 *
 * Arc: Act 1 (proud, segment) -> Act 2 (operations) -> Act 3 (admissions).
 * `t` is the terminology helper (patients vs clients, etc.).
 */
(function () {
  const SERVICES = {
    medspa: [
      { label: "Tox", value: "tox", cycle: "tox" },
      { label: "Filler", value: "filler", cycle: "filler" },
      { label: "Facials & peels", value: "facial", cycle: "facial" },
      { label: "Laser", value: "laser", cycle: "laser" },
      { label: "Body contouring", value: "body", cycle: "body" }
    ],
    salon: [
      { label: "Color", value: "color", cycle: "color" },
      { label: "Cuts & styling", value: "cut", cycle: "color" },
      { label: "Extensions", value: "ext", cycle: "color" },
      { label: "Treatments", value: "treat", cycle: "color" }
    ],
    nails: [
      { label: "Manicure", value: "mani", cycle: "nails" },
      { label: "Pedicure", value: "pedi", cycle: "nails" },
      { label: "Gel & extensions", value: "gel", cycle: "nails" }
    ],
    lash: [
      { label: "Lash fills", value: "fills", cycle: "lash" },
      { label: "Full sets", value: "sets", cycle: "lash" },
      { label: "Brows", value: "brows", cycle: "brows" },
      { label: "Lash lift", value: "lift", cycle: "brows" }
    ],
    dayspa: [
      { label: "Massage", value: "massage", cycle: "massage" },
      { label: "Facials", value: "facial", cycle: "facial" },
      { label: "Body treatments", value: "body", cycle: "body" }
    ]
  };

  const QUESTIONS = [
    /* ---------------- ACT 1: what she's proud of ---------------- */
    {
      id: "type", n: 1, act: 1,
      prompt: () => "What kind of business do you run?",
      help: () => "We\u2019ll tailor the read to how your business actually makes money.",
      options: () => [
        { label: "Med spa or aesthetic practice", value: "medspa" },
        { label: "Hair salon", value: "salon" },
        { label: "Nail or Russian manicure studio", value: "nails" },
        { label: "Lash or brow studio", value: "lash" },
        { label: "Day spa or wellness studio", value: "dayspa" }
      ]
    },
    {
      id: "years", n: 2, act: 1,
      prompt: () => "How long have you been open?",
      options: () => [
        { label: "Under 1 year", value: "0" },
        { label: "1 to 3 years", value: "1-3" },
        { label: "3 to 7 years", value: "3-7" },
        { label: "7+ years", value: "7+" }
      ]
    },
    {
      id: "providers", n: 3, act: 1,
      prompt: (t) => `How many ${t.providers} do you have, including you?`,
      options: () => [
        { label: "Just me", value: 1 },
        { label: "2 to 3", value: 2.5 },
        { label: "4 to 7", value: 5.5 },
        { label: "8 or more", value: 9 }
      ]
    },
    {
      id: "selfTreat", n: 3, sub: true, act: 1,
      showIf: (a) => a.providers && a.providers > 1,
      prompt: (t) => `Do you still treat ${t.clients} yourself?`,
      options: () => [
        { label: "Yes, most days", value: "yes" },
        { label: "A few days a week", value: "some" },
        { label: "No, I run the business", value: "no" }
      ]
    },
    {
      id: "service", n: 4, act: 1,
      prompt: () => "What\u2019s your most popular service?",
      help: () => "This sets the return-date math. Every service wears off on a schedule.",
      options: (t, a) => SERVICES[a.type] || SERVICES.medspa
    },
    {
      id: "ticket", n: 5, act: 1, lever: "convert",
      prompt: () => "Roughly, what\u2019s a typical visit worth?",
      help: () => "Your best guess is fine.",
      options: () => [
        { label: "Under $150", value: 110 },
        { label: "$150 to $250", value: 200 },
        { label: "$250 to $400", value: 325 },
        { label: "$400+", value: 480 },
        { label: "I\u2019m not sure", value: null, blind: true }
      ]
    },

    /* ---------------- ACT 2: operations ---------------- */
    {
      id: "fill", n: 6, act: 2, lever: "fill",
      prompt: () => "How full is your book most weeks?",
      options: () => [
        { label: "We\u2019re turning people away", value: 0.88 },
        { label: "Mostly full", value: 0.72 },
        { label: "Gaps on weekdays", value: 0.52 },
        { label: "A lot of open time", value: 0.35 },
        { label: "I\u2019m not sure", value: null, blind: true }
      ]
    },
    {
      id: "noshows", n: 7, act: 2, lever: "show",
      prompt: (t) => `In a typical week, how many ${t.clients} no-show or cancel last minute?`,
      options: () => [
        { label: "0 to 1", value: 0.5 },
        { label: "2 to 4", value: 3 },
        { label: "5 or more", value: 6 },
        { label: "I\u2019m not sure", value: null, blind: true }
      ]
    },
    {
      id: "deposits", n: 7, sub: true, act: 2, lever: "show",
      prompt: () => "Do you take deposits or a card on file to book?",
      options: () => [
        { label: "Yes, always", value: "yes" },
        { label: "Sometimes", value: "some" },
        { label: "No", value: "no" }
      ]
    },
    {
      id: "rebook", n: 8, act: 2, lever: "ret",
      prompt: (t) => `When a ${t.client} leaves, how often is their next visit already booked?`,
      options: () => [
        { label: "Most of the time", value: 0.72 },
        { label: "About half", value: 0.5 },
        { label: "A few", value: 0.28 },
        { label: "Rarely", value: 0.12 },
        { label: "I don\u2019t track that", value: null, blind: true }
      ]
    },
    {
      id: "lapsed", n: 9, act: 2, lever: "ret",
      prompt: (t) => `Think of ${t.clients} you saw 6 months ago. How many have come back since?`,
      options: () => [
        { label: "Most", value: 0.72 },
        { label: "About half", value: 0.5 },
        { label: "Under half", value: 0.3 },
        { label: "No idea", value: null, blind: true }
      ]
    },
    {
      id: "consults", n: 10, act: 2, lever: "convert",
      showIf: (a) => a.type === "medspa",
      prompt: () => "Out of 10 consults, how many book a treatment?",
      options: () => [
        { label: "8 or more", value: 0.82 },
        { label: "5 to 7", value: 0.6 },
        { label: "Under 5", value: 0.38 },
        { label: "We don\u2019t track it", value: null, blind: true }
      ]
    },

    /* ---------------- ACT 3: admissions ---------------- */
    {
      id: "tools", n: 11, act: 3, lever: "vis",
      prompt: () => "How many separate tools do you pay for to run the business?",
      help: () => "Booking, payments, texting, forms, reviews, email, ads reporting.",
      options: () => [
        { label: "1 to 2", value: 1.5 },
        { label: "3 to 5", value: 4 },
        { label: "6 or more", value: 7 },
        { label: "Honestly, not sure", value: null, blind: true }
      ]
    },
    {
      id: "goal", n: 12, act: 3, lever: "vis",
      prompt: () => "Do you have a monthly revenue goal?",
      options: () => [
        { label: "Yes, with a number", value: "number" },
        { label: "A rough idea", value: "rough" },
        { label: "Not really", value: "none" }
      ]
    },
    {
      id: "goalPace", n: 12, sub: true, act: 3, lever: "vis",
      showIf: (a) => a.goal === "number" || a.goal === "rough",
      prompt: () => "How far from it are you this month?",
      options: () => [
        { label: "On track", value: "on" },
        { label: "A little behind", value: "behind" },
        { label: "Way behind", value: "way" },
        { label: "I won\u2019t know until the month is over", value: "unknown", blind: true }
      ]
    },
    {
      id: "tried", n: 13, act: 3,
      prompt: () => "Which is closest to true?",
      quote: () => "\u201CI\u2019ve tried new software, marketing or an agency, and the number didn\u2019t really move.\u201D",
      options: () => [
        { label: "Yes, that\u2019s happened", value: "yes" },
        { label: "Partly", value: "partly" },
        { label: "No", value: "no" }
      ]
    },
    {
      id: "knowLever", n: 14, act: 3, lever: "vis",
      prompt: () => "Which is closest to true?",
      quote: () => "\u201CIf I\u2019m honest, I couldn\u2019t tell you which one thing is holding my revenue back.\u201D",
      options: () => [
        { label: "That\u2019s me", value: "me" },
        { label: "Sometimes", value: "sometimes" },
        { label: "No, I know exactly what it is", value: "know" }
      ]
    },
    {
      id: "selfLever", n: 14, sub: true, act: 3,
      showIf: (a) => a.knowLever === "know",
      prompt: () => "What is it?",
      options: (t) => [
        { label: "Not enough bookings", value: "fill" },
        { label: "No-shows and cancellations", value: "show" },
        { label: "Consults or visits that don\u2019t convert", value: "convert" },
        { label: `${t.Clients} who don\u2019t come back`, value: "ret" },
        { label: "I can\u2019t see my numbers clearly", value: "vis" }
      ]
    }
  ];

  window.IVANA_QUESTIONS = QUESTIONS;
  window.IVANA_SERVICES = SERVICES;
})();
