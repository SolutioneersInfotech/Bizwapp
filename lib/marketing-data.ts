export const MARKETING_TOKENS = {
  primary: "#00875A",
  primaryDark: "#064E3B",
  accent: "#10B981",
  mintSurface: "#D1FAE5",
  background: "#F8FAFC",
  surface: "#FFFFFF",
  textPrimary: "#0F172A",
  textSecondary: "#475569",
  border: "#E2E8F0",
} as const;

export const PRODUCT_MENU_ITEMS = [
  {
    title: "Shared Team Inbox",
    description: "Manage customer conversations in real time with shared workspace context.",
    href: "/#capabilities",
    badge: "Core",
  },
  {
    title: "WhatsApp Campaigns",
    description: "Send targeted bulk broadcasts and approved template messages at scale.",
    href: "/#walkthrough",
  },
  {
    title: "Contacts & CRM",
    description: "Import Excel/CSV lists, organize tags, and segment customer audiences.",
    href: "/#walkthrough",
  },
  {
    title: "Message Templates",
    description: "Create, preview, and dispatch Meta-approved template messages.",
    href: "/#capabilities",
  },
  {
    title: "Workflow Automation",
    description: "Connect Google Sheets and schedule automated WhatsApp follow-ups.",
    href: "/#walkthrough",
  },
  {
    title: "Analytics & Reporting",
    description: "Track delivery rates, read status, and daily messaging volume.",
    href: "/#walkthrough",
  },
];

export const SOLUTIONS_MENU_ITEMS = [
  {
    id: "ecommerce",
    title: "E-commerce",
    summary: "Automate order updates, delivery alerts, and catalog support.",
    href: "/#solutions",
  },
  {
    id: "real-estate",
    title: "Real Estate",
    summary: "Respond to property inquiries faster and schedule site visits.",
    href: "/#solutions",
  },
  {
    id: "education",
    title: "Education",
    summary: "Send admission reminders, fee notices, and student updates.",
    href: "/#solutions",
  },
  {
    id: "healthcare",
    title: "Healthcare",
    summary: "Share appointment confirmations and clinic check-in updates.",
    href: "/#solutions",
  },
  {
    id: "travel",
    title: "Travel & Hospitality",
    summary: "Deliver booking confirmations, itineraries, and concierge help.",
    href: "/#solutions",
  },
  {
    id: "agencies",
    title: "Agencies",
    summary: "Run structured WhatsApp outreach and client lead follow-ups.",
    href: "/#solutions",
  },
];

export const RESOURCES_MENU_ITEMS = [
  {
    title: "WhatsApp Link Generator",
    description: "Create instant wa.me click-to-chat links with pre-filled messages.",
    href: "/tools/whatsapp-link-generator",
  },
  {
    title: "Help & Documentation",
    description: "Setup guides for WhatsApp Cloud API, templates, and webhooks.",
    href: "/help-support",
  },
  {
    title: "Onboarding Checklist",
    description: "Three-step guide to launching your WhatsApp Business workspace.",
    href: "/#onboarding",
  },
  {
    title: "Frequently Asked Questions",
    description: "Answers on Meta Cloud API, security, and team access.",
    href: "/#faq",
  },
];

export interface WalkthroughTab {
  id: "inbox" | "campaigns" | "automation" | "analytics" | "contacts";
  label: string;
  headline: string;
  description: string;
  benefits: string[];
  metricLabel: string;
  metricValue: string;
}

export const WALKTHROUGH_TABS: WalkthroughTab[] = [
  {
    id: "inbox",
    label: "Inbox",
    headline: "Deliver faster, more personal support.",
    description:
      "Manage every inbound and outbound WhatsApp thread in one real-time workspace with instant message search and unread tracking.",
    benefits: [
      "Real-time Socket.IO message updates",
      "Unread filtering and conversation search",
      "One-click approved template insertion",
      "Complete per-contact conversation history",
    ],
    metricLabel: "Active Threads",
    metricValue: "12 open",
  },
  {
    id: "campaigns",
    label: "Campaigns",
    headline: "Reach segmented audiences with approved templates.",
    description:
      "Select contacts from your CRM, pick a Meta-approved template or custom message, and dispatch in parallel batches with delivery tracking.",
    benefits: [
      "Batch dispatch with per-recipient status",
      "Support for Meta & Twilio templates",
      "Rich media & header image templates",
      "Audience filtering by tags and status",
    ],
    metricLabel: "Batch Delivery",
    metricValue: "98.4% sent",
  },
  {
    id: "automation",
    label: "Automation",
    headline: "Sync Google Sheets and automate follow-ups.",
    description:
      "Connect spreadsheet workflows to trigger scheduled WhatsApp template messages automatically without manual exports.",
    benefits: [
      "Google Sheet sync & interval scheduling",
      "Pause, resume, or remove automations anytime",
      "Template variable mapping from sheet columns",
      "Zero manual CSV copy-pasting",
    ],
    metricLabel: "Active Flows",
    metricValue: "4 scheduled",
  },
  {
    id: "analytics",
    label: "Analytics",
    headline: "Monitor delivery, reads, and campaign volume.",
    description:
      "Track outbound vs. inbound volume, verified delivery rates, and daily engagement trends directly from your messaging database.",
    benefits: [
      "Real-time webhook delivery & read status",
      "7-day outbound & inbound volume breakdown",
      "Active contact counts & CSV report export",
      "Tenant-isolated reporting per workspace",
    ],
    metricLabel: "Delivery Rate",
    metricValue: "96.8%",
  },
  {
    id: "contacts",
    label: "Contacts",
    headline: "Organize every customer in a structured CRM.",
    description:
      "Import contacts from Excel spreadsheets, tag leads and VIP customers, and launch direct WhatsApp conversations in one click.",
    benefits: [
      "Bulk Excel/CSV import with phone normalization",
      "Custom tags, status badges, and search",
      "Per-tenant duplicate protection",
      "Bulk selection for targeted campaigns",
    ],
    metricLabel: "Synced Contacts",
    metricValue: "1,420",
  },
];

export const ONBOARDING_STEPS = [
  {
    step: "1",
    title: "Connect WhatsApp",
    description:
      "Create your BizWapp account and link your WhatsApp Business Phone Number ID, WABA ID, and webhook verify token.",
  },
  {
    step: "2",
    title: "Set up your workspace",
    description:
      "Import your customer contacts from Excel, sync Meta-approved message templates, and configure Google Sheet automations.",
  },
  {
    step: "3",
    title: "Start engaging",
    description:
      "Respond to customers in the real-time Team Inbox, launch template campaigns, and monitor delivery analytics.",
  },
];

export const FAQ_ITEMS = [
  {
    question: "How does BizWapp connect to WhatsApp?",
    answer:
      "BizWapp integrates with the official Meta WhatsApp Cloud API (and supports Twilio WhatsApp templates) using your Phone Number ID, WhatsApp Business Account ID, and webhook signature verification.",
  },
  {
    question: "How does Meta WhatsApp Business Platform pricing work?",
    answer:
      "Effective July 1, 2025, Meta bills WhatsApp Business API usage on a per-message delivered basis for template messages (Marketing, Utility, and Authentication), with rates varying by recipient country code and category, plus volume tiers on Utility and Authentication. User-initiated inbound messages and non-template service replies inside an open 24-hour customer service window are free under Meta's standard rules.",
  },
  {
    question: "Can we import existing contacts and run bulk campaigns?",
    answer:
      "Yes. You can upload Excel spreadsheets to import contacts with normalized phone numbers, tag segments, and send bulk text or approved template messages with per-recipient delivery status.",
  },
  {
    question: "How does BizWapp protect multi-tenant customer data?",
    answer:
      "Each workspace enforces JWT authentication, tenant-scoped database queries, HMAC-SHA256 Meta webhook signature verification, and user-isolated Socket.IO rooms.",
  },
  {
    question: "Can multiple team members collaborate on conversations?",
    answer:
      "Yes. Teams can access the shared conversation inbox, review complete inbound and outbound history, insert approved templates, and manage contact details in one place.",
  },
];

export const FOOTER_COLUMNS = [
  {
    title: "Product",
    links: [
      { label: "Team Inbox", href: "/#capabilities" },
      { label: "Campaigns", href: "/#walkthrough" },
      { label: "Automation", href: "/#walkthrough" },
      { label: "Analytics", href: "/#walkthrough" },
      { label: "Templates", href: "/#capabilities" },
    ],
  },
  {
    title: "Solutions",
    links: [
      { label: "E-commerce", href: "/#solutions" },
      { label: "Real Estate", href: "/#solutions" },
      { label: "Education", href: "/#solutions" },
      { label: "Healthcare", href: "/#solutions" },
      { label: "Agencies", href: "/#solutions" },
    ],
  },
  {
    title: "Resources",
    links: [
      { label: "WhatsApp Link Generator", href: "/tools/whatsapp-link-generator" },
      { label: "Help Center", href: "/help-support" },
      { label: "Onboarding Guide", href: "/#onboarding" },
      { label: "FAQ", href: "/#faq" },
    ],
  },
  {
    title: "Company & Legal",
    links: [
      { label: "Enterprise Demo", href: "/#pricing" },
      { label: "Privacy Policy", href: "/privacy-policy" },
      { label: "Terms of Service", href: "/terms-of-service" },
      { label: "Data Deletion", href: "/data-deletion" },
    ],
  },
];
