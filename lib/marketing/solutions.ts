/**
 * Public "solution" pages: one page per thing people search for (real estate
 * CRM, sales CRM, lead management, WhatsApp follow-ups). Listed here once so
 * the pages, the sitemap, the footer and llm.txt stay in step.
 *
 * Positioning: BigLead is a CRM for real estate sales teams that takes leads
 * from any platform. It is not WhatsApp-first and not a WhatsApp API provider;
 * WhatsApp is one feature, run on the customer's own number through Meta.
 * Claims here must match what the product does today. No prices (the listing
 * prices and the app price differ until that is settled), no client names.
 */

export interface Solution {
  slug: string;
  /** Short label for links and the footer. */
  label: string;
  /** Browser/search title. */
  title: string;
  /** Search description, under ~160 characters. */
  description: string;
  eyebrow: string;
  h1: string;
  intro: string;
  sections: { heading: string; body?: string[]; points?: { title: string; text: string }[] }[];
  faqs: { q: string; a: string }[];
}

export const LEAD_SOURCES = [
  "Facebook and Instagram Lead Ads (connected natively, no Zapier needed)",
  "Google Ads lead forms",
  "Property portals such as 99acres, MagicBricks and Housing.com",
  "Your website forms: WordPress, Elementor, Contact Form 7, Gravity Forms or any custom form",
  "Any other tool through a webhook, Zapier or Pabbly",
  "CSV and Excel imports of older lead lists",
  "Walk-ins, referrals and calls, added by hand in a few seconds",
];

export const SOLUTIONS: Solution[] = [
  {
    slug: "real-estate-crm",
    label: "Real estate CRM",
    title: "Real Estate CRM for Builders, Channel Partners & Brokers | BigLead",
    description:
      "BigLead is a real estate CRM that collects leads from every platform, assigns them to your sales team instantly and tracks every follow-up until the site visit and booking.",
    eyebrow: "Real estate CRM",
    h1: "A real estate CRM that catches every lead, from every platform",
    intro:
      "BigLead is a cloud CRM built for Indian real estate sales teams: developers, channel partners, brokers and the agencies that run property ads for them. Leads from your ads, portals, website and any other tool land in one list, reach the right salesperson within seconds, and every call, status and site visit is recorded so nothing slips.",
    sections: [
      {
        heading: "One place for leads from every source",
        body: [
          "Real estate leads arrive from many places at once. BigLead pulls them all into one pipeline, catches duplicates and tags each lead with its source and project, so you can see which campaign or portal is actually bringing buyers.",
        ],
        points: LEAD_SOURCES.map((s) => ({ title: s, text: "" })),
      },
      {
        heading: "Built around how property sales really work",
        points: [
          { title: "Projects", text: "Keep each project's leads, pipeline and reports separate, or see everything together." },
          { title: "Instant assignment", text: "Routing rules hand every new lead to a salesperson the moment it arrives: in turn (round-robin) or to a chosen person, per source and project." },
          { title: "Status after every call", text: "Salespeople record up to six follow-up statuses with remarks. Statuses can be renamed to match your own process." },
          { title: "Pipeline that moves itself", text: "Saving a status like Site Visit Scheduled moves the lead forward in the pipeline. Agents can also change the stage from their phone in one tap." },
          { title: "Tasks and reminders", text: "Follow-up calls and site visits become tasks, so overdue work is visible to the salesperson and the manager." },
          { title: "Instant first reply", text: "Every new lead can get an email and a WhatsApp message from your own business number within seconds of enquiring." },
        ],
      },
      {
        heading: "Managers see who is doing the work",
        body: [
          "The team report shows, for every salesperson and every day: leads assigned, first contacts, follow-ups, calls, how fast they first responded, and how many of their leads are still untouched. Open any person to see every lead they were given and every update they made.",
        ],
      },
      {
        heading: "Who uses BigLead",
        points: [
          { title: "Developers and builders", text: "Running Facebook, Instagram and Google campaigns for one or more projects, with an in-house sales team." },
          { title: "Channel partners and brokers", text: "Handling portal and ad leads for several developers, with agents who work from their phones." },
          { title: "Marketing agencies", text: "Delivering leads to builder clients and proving lead quality with Meta Conversions API signals." },
        ],
      },
    ],
    faqs: [
      {
        q: "What is a real estate CRM?",
        a: "A real estate CRM is software that collects property enquiries from ads, portals and websites, assigns them to salespeople, and tracks every call, follow-up, site visit and booking, so no lead is forgotten and managers can see the whole pipeline.",
      },
      {
        q: "Which lead sources does BigLead support?",
        a: "Facebook and Instagram Lead Ads natively, Google Ads lead forms, property portals such as 99acres, MagicBricks and Housing.com, website forms, any tool through a webhook, Zapier or Pabbly, CSV imports, and leads added by hand.",
      },
      {
        q: "Is BigLead made for the Indian market?",
        a: "Yes. It is built for Indian real estate teams: Indian phone numbers, INR billing through Razorpay, India time in every report, and the lead sources Indian builders and brokers use.",
      },
      {
        q: "Can my salespeople use it on their phones?",
        a: "Yes. BigLead works in the phone browser. Agents see only their own leads, can call with one tap, save a status and move the pipeline stage without opening the board.",
      },
      {
        q: "Is there a free trial?",
        a: "Yes, every new account starts with a free trial. Sign up at biglead.site.",
      },
    ],
  },
  {
    slug: "sales-crm",
    label: "Sales CRM",
    title: "Sales CRM for Property Sales Teams | BigLead",
    description:
      "A sales CRM for teams that live on calls and follow-ups: instant lead assignment, follow-up statuses, pipeline stages, tasks and a daily report on every salesperson.",
    eyebrow: "Sales CRM",
    h1: "A sales CRM your team will actually update",
    intro:
      "Most CRMs fail because salespeople stop filling them in. BigLead keeps the daily work to a few taps: the lead arrives already assigned, the agent calls, saves what happened, and the pipeline, tasks and reports update themselves. Built for property sales, and simple enough for any team that sells on the phone.",
    sections: [
      {
        heading: "What a salesperson does in BigLead",
        points: [
          { title: "Gets the lead instantly", text: "New leads are assigned automatically and the agent is notified, so the first call happens in minutes, not hours." },
          { title: "Calls in one tap", text: "Phone numbers are clickable on mobile. Calls can be logged against the lead." },
          { title: "Saves the outcome", text: "Pick a status such as Contacted, Follow Up or Site Visit Scheduled, add a remark. Each save is kept as history." },
          { title: "Moves the deal", text: "The pipeline stage follows the status automatically, or the agent changes it in one tap, even on a phone." },
          { title: "Never misses a follow-up", text: "Tasks and reminders show what is due today and what is overdue." },
        ],
      },
      {
        heading: "What a sales manager gets",
        points: [
          { title: "A daily view of every salesperson", text: "Leads assigned, first contacts, follow-ups, calls, tasks done, first-response time and untouched leads, for today or any period." },
          { title: "Full history per person", text: "Every lead given to each salesperson by day, and every status update they made, with the exact remarks." },
          { title: "Filters that stack", text: "Find leads by project, salesperson, latest status, date, stage and source together, and export exactly that list." },
          { title: "Your own process", text: "Rename the follow-up statuses, choose colours, and decide which status moves a lead to which stage." },
          { title: "Roles and privacy", text: "Admins, team leads, agents and read-only users. Agents see only the leads assigned to them." },
        ],
      },
      {
        heading: "Leads from anywhere, into one pipeline",
        points: LEAD_SOURCES.map((s) => ({ title: s, text: "" })),
      },
    ],
    faqs: [
      {
        q: "What is a sales CRM?",
        a: "A sales CRM is software that stores every lead and customer, tracks each conversation and follow-up, and shows the pipeline from first enquiry to closed deal, so a sales team can follow up on time and managers can measure performance.",
      },
      {
        q: "How is BigLead different from a general sales CRM?",
        a: "It is built for teams that receive a high volume of inbound leads and work them by phone: leads are captured from ad platforms and portals automatically, assigned instantly, and the daily report measures response time and follow-ups per salesperson.",
      },
      {
        q: "Can I see what each salesperson did today?",
        a: "Yes. The team report shows each person's numbers for today or any period, and you can open anyone to see every lead assigned to them and every update they made, by day.",
      },
      {
        q: "Can I change the default statuses?",
        a: "Yes. Admins can rename, add, reorder and recolour the follow-up statuses, and choose which pipeline stage each status moves a lead to.",
      },
    ],
  },
  {
    slug: "lead-management",
    label: "Lead management",
    title: "Lead Management Software: Leads from Every Platform in One CRM | BigLead",
    description:
      "Capture leads from Facebook, Instagram, Google, property portals, website forms and any tool in one CRM. Instant assignment, duplicate checks and source tracking.",
    eyebrow: "Lead management",
    h1: "Leads from every platform, in one list, assigned in seconds",
    intro:
      "When leads sit in Facebook, a portal inbox, a website email and a spreadsheet, the slowest one goes cold. BigLead receives leads from any platform the moment they are created, checks for duplicates, tags the source and project, and hands each one to a salesperson straight away.",
    sections: [
      {
        heading: "Every source BigLead can receive",
        points: LEAD_SOURCES.map((s) => ({ title: s, text: "" })),
        body: [
          "If a platform can send a webhook or connect through Zapier or Pabbly, BigLead can receive its leads. Common field names (name, phone, mobile, email, budget, city) are recognised automatically, whatever the form calls them.",
        ],
      },
      {
        heading: "What happens to a new lead",
        points: [
          { title: "1. Captured", text: "The lead arrives in real time, not in a daily export." },
          { title: "2. Checked", text: "A repeat enquiry with the same phone or email in the same project is caught: skip it, or keep it flagged as a duplicate." },
          { title: "3. Tagged", text: "Source and project are recorded, so reports show which campaign or portal brings buyers." },
          { title: "4. Assigned", text: "Routing rules give it to the right salesperson immediately, who is notified." },
          { title: "5. Answered", text: "An automatic email and WhatsApp message from your own number can go out within seconds." },
          { title: "6. Tracked", text: "Every status, call, task and stage change is kept on the lead until it is won or closed." },
        ],
      },
      {
        heading: "Already have a CRM?",
        body: [
          "BigLead can push every lead into your existing CRM in real time, so you can use it as the capture-and-assign layer in front of the system you already have.",
        ],
      },
    ],
    faqs: [
      {
        q: "What is lead management software?",
        a: "Lead management software collects enquiries from all your marketing channels into one place, assigns them to salespeople, and tracks follow-ups until each lead becomes a customer or is closed.",
      },
      {
        q: "Can BigLead receive leads from any platform?",
        a: "Yes. Facebook and Instagram Lead Ads connect natively. Google Ads lead forms, property portals, website forms and other tools connect through a webhook, Zapier or Pabbly. Older lists can be imported from CSV or Excel.",
      },
      {
        q: "Does BigLead remove duplicate leads?",
        a: "Yes. A lead with the same phone or email in the same project is caught. You choose whether to skip it or keep it flagged as a duplicate.",
      },
      {
        q: "How fast are leads assigned?",
        a: "Within seconds of arriving. Routing rules decide who gets each lead, and the salesperson is notified right away.",
      },
    ],
  },
  {
    slug: "whatsapp-automation",
    label: "WhatsApp follow-up automation",
    title: "WhatsApp Follow-up Automation for Real Estate Leads | BigLead CRM",
    description:
      "Reply to every new lead on WhatsApp within seconds from your own business number, and keep every WhatsApp conversation inside your CRM next to the lead.",
    eyebrow: "WhatsApp follow-ups",
    h1: "Reply to every lead on WhatsApp in seconds, from your own number",
    intro:
      "Buyers enquire with several builders at once, and the first one to respond usually gets the site visit. BigLead is a CRM, and one of the things it does is send an approved WhatsApp message to every new lead the moment it arrives, from your own WhatsApp Business number, then keep the whole conversation on the lead for your salesperson.",
    sections: [
      {
        heading: "What it does",
        points: [
          { title: "Instant welcome message", text: "Every new lead, from any source, gets your approved WhatsApp template within seconds, with their name and project filled in." },
          { title: "Your own number", text: "Messages go from your business's WhatsApp number, connected through Meta's official sign-up. Buyers see your name, not ours." },
          { title: "Conversations on the lead", text: "Replies come into a Live Chat inbox inside BigLead. Each agent sees only the chats for their own leads." },
          { title: "Template builder", text: "Write templates in BigLead, submit them to Meta and see their approval status." },
          { title: "Delivery you can check", text: "Sent, delivered and read ticks for every message, and failed messages are not charged." },
        ],
      },
      {
        heading: "What it is not",
        body: [
          "BigLead is not a WhatsApp API provider or a bulk-messaging tool. It uses Meta's WhatsApp Business Platform with your own number, under Meta's rules, to follow up on leads who enquired with you. Message costs are prepaid as credits inside BigLead.",
        ],
      },
    ],
    faqs: [
      {
        q: "Can BigLead send WhatsApp messages automatically to new leads?",
        a: "Yes. When a lead arrives from any source, BigLead can send your approved WhatsApp template to them within seconds, from your own WhatsApp Business number.",
      },
      {
        q: "Do I need a separate WhatsApp API provider?",
        a: "No. You connect your own number to Meta's WhatsApp Business Platform through Meta's sign-up inside BigLead. BigLead itself is a CRM, not an API reseller.",
      },
      {
        q: "Can my team reply to WhatsApp messages from the CRM?",
        a: "Yes. Replies arrive in the Live Chat inbox in BigLead, next to the lead's details, and each agent sees only their own leads' chats.",
      },
      {
        q: "Can I send bulk WhatsApp campaigns?",
        a: "BigLead is built for following up with people who enquired, not for cold bulk messaging. Messages go only to your leads, using templates Meta has approved.",
      },
    ],
  },
];

export function getSolution(slug: string): Solution | undefined {
  return SOLUTIONS.find((s) => s.slug === slug);
}
