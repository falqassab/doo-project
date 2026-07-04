// Mock incoming requests for today. Edit/add entries here to test new scenarios.
const REQUESTS = [
  {
    id: 1,
    customerName: "Layla (VIP, 4yrs)",
    type: "vip",
    message: "Can someone confirm my usual appointment time today? I have a flight tonight.",
    sentiment: "neutral",
    isVip: true,
    isNewCustomer: false,
    urgencyStated: false,
    publicReviewRisk: false,
    complexity: "simple", // simple | moderate | complex
  },
  {
    id: 2,
    customerName: "Omar (first-time inquiry)",
    type: "new_customer",
    message: "Hi, I saw your page online and wanted to ask about your services before booking.",
    sentiment: "neutral",
    isVip: false,
    isNewCustomer: true,
    urgencyStated: false,
    publicReviewRisk: false,
    complexity: "moderate",
  },
  {
    id: 3,
    customerName: "Fatima R.",
    type: "angry_customer",
    message: "This is the second time my order was wrong. I'm extremely frustrated and want a refund NOW.",
    sentiment: "angry",
    isVip: false,
    isNewCustomer: false,
    urgencyStated: true,
    publicReviewRisk: false,
    complexity: "moderate",
  },
  {
    id: 4,
    customerName: "Ahmed S.",
    type: "simple_pricing",
    message: "What's the price for the basic package?",
    sentiment: "neutral",
    isVip: false,
    isNewCustomer: false,
    urgencyStated: false,
    publicReviewRisk: false,
    complexity: "simple",
  },
  {
    id: 5,
    customerName: "Noura K.",
    type: "urgent_review_risk",
    message: "If this isn't fixed in the next hour I'm posting about this everywhere. Been waiting 3 days.",
    sentiment: "angry",
    isVip: false,
    isNewCustomer: false,
    urgencyStated: true,
    publicReviewRisk: true,
    complexity: "complex",
  },
];

// Edge case, injected on top of the 5 baseline requests to stress-test the engine:
// a VIP customer who is ALSO furious and threatening a public review — two high-priority
// signals collide on one ticket, and capacity (2 staff / 3 slots) is already tight.
const EDGE_CASE_REQUEST = {
  id: 6,
  customerName: "Khalid M. (VIP, 6yrs)",
  type: "vip",
  message: "I've spent thousands here and my appointment was cancelled with no notice. Fix this today or I'm leaving a 1-star review and telling everyone.",
  sentiment: "angry",
  isVip: true,
  isNewCustomer: false,
  urgencyStated: true,
  publicReviewRisk: true,
  complexity: "complex",
};

const CAPACITY = {
  staffAvailable: 2,
  appointmentSlotsLeft: 3,
};

if (typeof module !== "undefined") {
  module.exports = { REQUESTS, EDGE_CASE_REQUEST, CAPACITY };
}
