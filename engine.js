// Decision engine: scores, routes, and drafts a response for each incoming request.
// This is a transparent rule-based stand-in for "AI triage" — every number below
// is a business policy choice, not a black box. See PROTOTYPE.md for the rationale
// and for how this would be swapped for a real Claude API call later.

const SCORE_WEIGHTS = {
  publicReviewRisk: 40, // reputational damage is the costliest outcome for the business
  angrySentiment: 25, // unresolved anger compounds the longer it waits
  isVip: 20, // relationship value / repeat revenue at stake
  urgencyStated: 15, // customer explicitly said it's time-sensitive
  isNewCustomer: 10, // first impression matters, but nothing is broken yet
};

// Which request types need staff to personally handle them (phone/meeting/investigation)
// vs. which can be fully closed out by a canned/AI-drafted reply.
const NEEDS_APPOINTMENT_SLOT_BY_TYPE = {
  vip: true, // their usual booked time
  new_customer: false, // pre-sale question, no booking yet
  angry_customer: false, // resolvable by call/refund, not a physical slot
  simple_pricing: false,
  urgent_review_risk: true, // usually needs an on-site fix/dedicated time today
};

function scoreRequest(req) {
  let score = 0;
  const reasons = [];

  if (req.publicReviewRisk) {
    score += SCORE_WEIGHTS.publicReviewRisk;
    reasons.push(`+${SCORE_WEIGHTS.publicReviewRisk} public review / reputational risk`);
  }
  if (req.sentiment === "angry") {
    score += SCORE_WEIGHTS.angrySentiment;
    reasons.push(`+${SCORE_WEIGHTS.angrySentiment} angry sentiment detected`);
  }
  if (req.isVip) {
    score += SCORE_WEIGHTS.isVip;
    reasons.push(`+${SCORE_WEIGHTS.isVip} VIP customer`);
  }
  if (req.urgencyStated) {
    score += SCORE_WEIGHTS.urgencyStated;
    reasons.push(`+${SCORE_WEIGHTS.urgencyStated} urgency explicitly stated`);
  }
  if (req.isNewCustomer) {
    score += SCORE_WEIGHTS.isNewCustomer;
    reasons.push(`+${SCORE_WEIGHTS.isNewCustomer} new customer (first impression)`);
  }
  if (reasons.length === 0) {
    reasons.push("no risk signals detected — routine request");
  }

  return { score, reasons };
}

function decideRouting(req) {
  const { score, reasons } = scoreRequest(req);

  const isAutomatable =
    req.complexity === "simple" &&
    req.sentiment !== "angry" &&
    !req.publicReviewRisk &&
    !req.isVip; // VIPs always get a human touch, even for simple requests — relationship over speed

  let decision; // "ai_resolve" | "escalate_senior" | "assign_staff"
  let action;
  let response;

  if (isAutomatable) {
    decision = "ai_resolve";
    action = "Auto-send AI-drafted reply now. No staff time needed.";
    response = draftResponse(req, decision);
    reasons.push("simple, neutral, no reputational risk → safe for full automation");
  } else if (req.publicReviewRisk || (req.sentiment === "angry" && req.urgencyStated)) {
    decision = "escalate_senior";
    action = "Escalate to senior staff immediately — do not queue.";
    response = draftResponse(req, decision);
    reasons.push("high-severity combination → bypass normal queue, escalate directly");
  } else {
    decision = "assign_staff";
    action = "Assign to next available staff member.";
    response = draftResponse(req, decision);
  }

  const needsAppointmentSlot = NEEDS_APPOINTMENT_SLOT_BY_TYPE[req.type] ?? false;

  return {
    ...req,
    score,
    reasons,
    decision,
    action,
    response,
    needsAppointmentSlot,
  };
}

function draftResponse(req, decision) {
  // Tone is driven by the decision (how bad is this situation) first, then
  // personalized by customer type — an angry VIP needs an apology, not a
  // routine "thanks for reaching out" template.
  if (decision === "escalate_senior") {
    const vipNote = req.isVip ? " As one of our most valued clients, this has our immediate attention." : "";
    return `Hi ${req.customerName}, we're very sorry about this and understand the urgency.${vipNote} A senior team member is being assigned right now to resolve this as top priority.`;
  }

  switch (req.type) {
    case "vip":
      return `Hi ${req.customerName}, thank you for reaching out — as one of our valued clients, we're confirming your appointment now and a team member will personally follow up within minutes.`;
    case "new_customer":
      return `Hi ${req.customerName}, thanks for your interest! Here's a quick overview of our services — a team member will follow up shortly to answer anything else and help you book.`;
    case "angry_customer":
      return `Hi ${req.customerName}, we're very sorry about this experience — this is not the standard we hold ourselves to. A staff member is reviewing your order now and will resolve this (including your refund) as a priority.`;
    case "simple_pricing":
      return `Hi ${req.customerName}, thanks for asking! Our basic package is priced at [PRICE] — let us know if you'd like to book or have any other questions.`;
    case "urgent_review_risk":
      return `Hi ${req.customerName}, we hear you and we're treating this as top priority — a senior team member is being assigned right now to get this fixed within the hour.`;
    default:
      return `Hi ${req.customerName}, thanks for reaching out — we're looking into this now.`;
  }
}

// Applies today's real-world constraints: only N staff can actively handle
// non-automated requests in parallel, and only M appointment slots exist.
// Anything beyond capacity is queued/deferred rather than silently dropped.
function applyCapacity(routedRequests, capacity) {
  const sorted = [...routedRequests].sort((a, b) => b.score - a.score);

  let staffSlotsLeft = capacity.staffAvailable;
  let appointmentSlotsLeft = capacity.appointmentSlotsLeft;

  return sorted.map((req, index) => {
    const result = { ...req, rank: index + 1 };

    if (req.decision === "ai_resolve") {
      // Doesn't consume staff or appointment capacity — resolved in parallel.
      result.capacityStatus = "Resolved automatically (no capacity used)";
      return result;
    }

    // Needs a human (assign_staff or escalate_senior)
    if (staffSlotsLeft > 0) {
      staffSlotsLeft -= 1;
      result.capacityStatus = "Staff assigned now";
    } else {
      result.capacityStatus = "QUEUED — no staff free; next available team member";
      result.action += " [DEFERRED: at capacity, will be handled as soon as a staff member is free]";
    }

    if (req.needsAppointmentSlot) {
      if (appointmentSlotsLeft > 0) {
        appointmentSlotsLeft -= 1;
        result.appointmentStatus = "Appointment slot reserved";
      } else {
        result.appointmentStatus = "NO SLOT TODAY — offer tomorrow's first slot or manager callback";
        result.action += " [No appointment slots left today — must offer alternative.]";
      }
    }

    return result;
  });
}

function runTriage(requests, capacity) {
  const routed = requests.map(decideRouting);
  return applyCapacity(routed, capacity);
}

if (typeof module !== "undefined") {
  module.exports = { runTriage, scoreRequest, decideRouting, applyCapacity };
}
