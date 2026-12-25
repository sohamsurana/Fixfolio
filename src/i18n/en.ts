import { PASSWORD_MIN_LENGTH } from "@/lib/auth/validation";
import { enApp } from "./en-app";

/** All interface text, in one place. To add Hindi, write hi.ts with the same shape. */
export const en = {
  meta: {
    title: "Fixfolio: bills, warranties and repairs for everything at home",
    description:
      "Keep the bill, warranty and repair history of every appliance in your home together. Built for households in India.",
  },
  tagline: "Your Home. Your Assets. Their Entire History.",
  common: {
    getStarted: "Get Started Free",
    login: "Log in",
    signOut: "Log out",
    menu: "Menu",
    closeMenu: "Close menu",
    skipToContent: "Skip to content",
    comingSoon: "Coming soon",
    exampleData: "Example data",
    buildNote: "Fixfolio is still being built. You can keep your assets, repairs and reminders here today, and more features arrive in stages.",
  },
  theme: { label: "Theme", light: "Light", dark: "Dark", system: "Same as device" },
  nav: {
    features: "Features",
    howItWorks: "How it works",
    pricing: "Pricing",
    about: "About",
    contact: "Contact",
    privacy: "Privacy policy",
    terms: "Terms and conditions",
    product: "Product",
    company: "Company",
    legal: "Legal",
  },
  home: {
    headline: "Everything you own.\nOne place to manage it.",
    subheadline:
      "Keep track of your appliances, warranties, invoices, servicing and repairs — all in one digital home.",
    secondaryCta: "See How It Works",
    ledger: {
      label: "Try it: choose an appliance to see its history",
      bought: "Bought",
      date: "Date",
      particulars: "Particulars",
      amount: "Amount",
      total: "Total so far",
      totalSpent: "Spent since you bought it",
      verified: "Confirmed by technician",
      warrantyUntil: "Warranty until",
      warrantyEnded: "Warranty ended",
      warrantyUnknown: "No warranty card saved",
    },
    problem: {
      title: "Where is the bill for your fridge right now?",
      body: "Most homes have the paperwork somewhere. It turns up a week after it was needed.",
      now: "Today",
      withFixfolio: "In Fixfolio",
      rows: [
        {
          item: "The bill",
          now: "In a drawer, with the print fading",
          then: "A photo or PDF, saved with the appliance it belongs to",
        },
        {
          item: "The warranty",
          now: "On a card you last saw on delivery day",
          then: "An end date, with a reminder before it passes",
        },
        {
          item: "The repairs",
          now: "In a phone call and an old chat with the technician",
          then: "A dated list of what was done, who did it and what it cost",
        },
      ],
    },
    how: {
      title: "Set up one appliance in a few minutes",
      more: "Read the full guide",
    },
    features: { title: "What Fixfolio keeps for each appliance", more: "See all features" },
    categories: {
      title: "From the geyser to the sofa",
      body: "Any brand, new or old. If you can own it, you can add it.",
    },
    history: {
      title: "Know who wrote every entry",
      body: "You can add your own service notes, and a technician can send you theirs. Fixfolio always shows which is which, and nothing from a technician is added until you approve it.",
      ownLabel: "Added by you",
      verifiedLabel: "Confirmed by technician",
      pendingLabel: "Waiting for your approval",
      entries: [
        {
          date: "2026-04-18",
          title: "Gas pressure checked and filters cleaned",
          by: "Neighbourhood AC Service",
          amount: 649,
          status: "pending",
        },
        {
          date: "2025-06-09",
          title: "Capacitor replaced",
          by: "Neighbourhood AC Service",
          amount: 1250,
          status: "verified",
        },
        {
          date: "2024-04-22",
          title: "Routine service before summer",
          by: "Technician from the local market",
          amount: 599,
          status: "own",
        },
      ],
    },
    scan: {
      title: "Photograph the bill and check the details",
      body: "Fixfolio reads the text on a bill and fills in the form. Anything it isn't sure about is marked, anything it can't find stays blank, and nothing is saved until you confirm.",
      billTitle: "Tax invoice",
      billShop: "Sample Electronics, Jaipur",
      billNumber: "Invoice no. SE/1042",
      billDate: "Date 14/03/2023",
      billLines: [
        { label: "Split AC 1.5T", value: "₹30,070" },
        { label: "GST 28%", value: "₹8,420" },
        { label: "Total", value: "₹38,490" },
      ],
      formTitle: "Check these details",
      fields: [
        { label: "Product", value: "Split AC 1.5T", state: "ok" },
        { label: "Seller", value: "Sample Electronics", state: "ok" },
        { label: "Purchase date", value: "14/03/2023", state: "ok" },
        { label: "Price paid", value: "₹38,490", state: "ok" },
        { label: "Model number", value: "SB-I5T", state: "check" },
        { label: "Warranty", value: "Not found on this bill", state: "missing" },
      ],
      check: "Please check",
      missing: "Left blank",
    },
    benefits: {
      title: "When it helps",
      items: [
        {
          when: "The AC stops in May",
          then: "Open its page and read out the model, the last service and the part that was changed, before the technician asks.",
        },
        {
          when: "A warranty is about to end",
          then: "Get a reminder while there is still time to raise that small complaint you have been putting off.",
        },
        {
          when: "You sell the old washing machine",
          then: "Share a read-only history with the buyer, for as long as you choose, without your personal details.",
        },
        {
          when: "You move house or change your technician",
          then: "The history stays with you. It belongs to your household, whichever brand or service centre you use.",
        },
      ],
    },
    pricing: { title: "Free to start" },
    faq: {
      title: "Common questions",
      items: [
        {
          q: "Does Fixfolio work with every brand?",
          a: "Yes. You type in or scan the details yourself, so it doesn't depend on any manufacturer. Fixfolio is not connected with or endorsed by the brands you add.",
        },
        {
          q: "Who can see my appliances and bills?",
          a: "You and the people in your household. A technician sees an appliance only if you invite them to that one appliance, and you can end their access at any time.",
        },
        {
          q: "What if I no longer have the bill?",
          a: "Add the appliance anyway. Only its name, category and brand are needed, and you can fill in the rest later.",
        },
        {
          q: "Will Fixfolio guess my warranty period?",
          a: "No. It uses only the dates you enter or the dates printed on your documents. If the date isn't known, it says so.",
        },
        {
          q: "Do I have to pay?",
          a: "No. Nothing is charged during the beta. The planned prices are listed on the pricing page.",
        },
      ],
    },
    final: {
      title: "Start with the appliance you worry about most",
      body: "Create your account now, and add the rest of the house when you have time.",
    },
  },
  features: {
    title: "Features",
    intro: "One page for each thing you own, with its paperwork and its history.",
    items: {
      assets: {
        title: "A page for every appliance",
        body: "Brand, model, serial number, purchase date and price, with a photo and the original bill.",
      },
      warranties: {
        title: "Warranty dates",
        body: "See what is covered, what ends soon and what has ended. Extended warranties are tracked separately.",
      },
      serviceHistory: {
        title: "Service and repair history",
        body: "Record the work, parts and charges. Totals add up on their own, and you can export the list.",
      },
      billScanner: {
        title: "Bill scanner",
        body: "Fill in the form from a photo or PDF of the bill, then check each detail before you save it.",
      },
      reminders: {
        title: "Reminders you set",
        body: "Choose what to be reminded about and how often, such as an AC service every six months.",
      },
      technicianAccess: {
        title: "Technician access, on your terms",
        body: "Invite a technician to one appliance for a limited time. You approve each record they send.",
      },
      resalePassport: {
        title: "Resale passport",
        body: "Give a buyer a read-only link to an appliance's history. It expires, and you can switch it off.",
      },
    },
    privacyTitle: "Private from the first day",
    privacyBody:
      "The database itself checks who is asking before it returns anything, so one household can't read another's records. Bills are kept in private storage.",
  },
  how: {
    title: "How it works",
    intro: "You add an appliance once. After that, each repair or renewal takes a minute.",
    steps: [
      {
        title: "Add an appliance",
        body: "Enter the name, category and brand, or fill in the form from a photo of the bill. The rest can wait.",
      },
      {
        title: "Save its paperwork",
        body: "Attach the bill and the warranty card. Enter the warranty end date if you know it.",
      },
      {
        title: "Record each service",
        body: "Note what was done and what it cost, or invite the technician to send you the record.",
      },
      {
        title: "Get reminded",
        body: "Fixfolio tells you before a warranty ends or a service is due, on the dates you chose.",
      },
    ],
    ownershipTitle: "Your history belongs to you",
    ownershipBody:
      "Brands, shops and technicians each keep their own part of the story. Fixfolio keeps the whole of it with the person who paid for the appliance.",
  },
  pricing: {
    title: "Pricing",
    intro: "Nothing is charged during the beta. These are the prices we plan to start with, and they may change before then.",
    free: {
      name: "Free",
      price: "₹0",
      period: "",
      description: "For the main appliances at home.",
      items: ["Up to {assets} appliances", "Service history and basic reminders", "{storage} MB for bills and cards", "{scans} bill scans to try"],
      cta: "Create a free account",
    },
    premium: {
      name: "Premium",
      period: "a year",
      description: "For the whole house and everything in it.",
      items: ["More appliances, within fair use", "{scans} bill scans a year", "Spending charts and warranty tracking", "Resale passports and document backup"],
      note: "Planned. Not on sale yet.",
    },
    technician: {
      name: "Technician",
      period: "a month",
      description: "For people who repair and service appliances.",
      items: ["Business profile", "Customer invitations", "Service records customers can approve", "History of the work you have done"],
      note: "Planned. Not on sale yet.",
    },
    paymentsTitle: "Before we charge anyone",
    paymentsBody:
      "We will email account holders before paid plans begin. Nobody is moved to a paid plan automatically, and we don't ask for card or UPI details today.",
    more: "Compare plans",
  },
  about: {
    title: "About Fixfolio",
    paragraphs: [
      "An ordinary home in India owns a fridge, a geyser, a washing machine, a few phones and a dozen other things that were expensive to buy and are annoying to repair. Their history is scattered across drawers, shops and phone calls.",
      "Fixfolio puts that history in one place and gives it to the person who paid for the things. It works across brands and service centres because it isn't run by any of them.",
      "We are building it in stages, and starting with the basics: accounts that are secure and records that stay private.",
    ],
    principlesTitle: "What we hold ourselves to",
    principles: [
      { title: "You own your records", body: "You will be able to export them or delete them along with your account." },
      { title: "We don't guess", body: "If a date or a price isn't known, Fixfolio says so." },
      { title: "Sharing is your decision", body: "Each share covers one appliance, has an end date and can be stopped." },
    ],
  },
  contact: {
    title: "Contact us",
    intro: "Ask a question, report a problem or make a request about your personal data. We reply by email.",
    name: "Your name",
    email: "Email address",
    message: "Message",
    messageHint: "Please leave out passwords, card numbers and full serial numbers.",
    submit: "Send message",
    submitting: "Sending message",
    sent: "Message sent. We will reply to the email address you gave.",
    errors: {
      name: "Enter your name, up to 120 characters.",
      email: "Enter an email address like name@example.com.",
      message: "Write a message of 10 to 4,000 characters.",
      rateLimited: "Too many messages have come in during the last hour. Please try again later.",
      failed: "Your message was not sent. Check your connection and try again.",
      notConfigured: "The contact form is not connected yet, so messages can't be sent.",
    },
  },
  auth: {
    notConfigured:
      "Accounts are not connected yet. Whoever runs this site needs to add the two Supabase values described in the README.",
    fullName: "Full name",
    email: "Email address",
    password: "Password",
    newPassword: "New password",
    showPassword: "Show password",
    hidePassword: "Hide password",
    passwordHint: `At least ${PASSWORD_MIN_LENGTH} characters, with a letter and a number.`,
    login: {
      title: "Log in",
      submit: "Log in",
      submitting: "Logging in",
      forgot: "Forgot password?",
      noAccount: "New to Fixfolio?",
      register: "Create an account",
    },
    register: {
      title: "Create your account",
      submit: "Create account",
      submitting: "Creating account",
      haveAccount: "Already have an account?",
      consentBefore: "I agree to the",
      consentBetween: "and the",
      consentAfter: ".",
      consentRequired: "Agree to the terms and the privacy policy to create an account.",
      checkTitle: "Check your email",
      checkBody: "We sent a link to {email}. Open it to confirm your address and finish creating your account.",
      checkHelp: "Nothing there? Look in spam. If you already have an account with this address, log in instead.",
      resend: "Send the link again",
      resendIn: "Send again in {seconds}s",
      resent: "We sent the link again.",
      useAnother: "Use a different email",
    },
    forgot: {
      title: "Reset your password",
      body: "Enter the email address you signed up with, and we will send you a link.",
      submit: "Send reset link",
      submitting: "Sending reset link",
      sent: "If {email} has an account, a reset link is on its way. It works for one hour.",
      back: "Back to log in",
    },
    reset: {
      title: "Choose a new password",
      submit: "Save new password",
      submitting: "Saving new password",
      expiredTitle: "This reset link no longer works",
      expiredBody: "Links work once and last an hour. Ask for a new one to continue.",
      expiredCta: "Get a new link",
    },
    notices: {
      "link-expired": "That link has expired or was already used. If you have confirmed your email, log in below.",
      "other-device": "Your email is confirmed. Log in to continue on this device.",
      "signed-out": "You are logged out.",
      "password-changed": "Your new password is saved.",
    },
    errors: {
      emailRequired: "Enter your email address.",
      emailInvalid: "Enter an email address like name@example.com.",
      nameRequired: "Enter your full name.",
      nameTooLong: "Use 120 characters or fewer.",
      passwordRequired: "Enter your password.",
      passwordTooShort: `Use at least ${PASSWORD_MIN_LENGTH} characters.`,
      passwordNeedsBoth: "Include at least one letter and one number.",
      invalidCredentials: "That email and password don't match. Check both, or reset your password.",
      emailNotConfirmed: "Confirm your email first. Use the link we sent when you signed up.",
      rateLimited: "Too many attempts. Wait a few minutes and try again.",
      samePassword: "Choose a password you haven't used here before.",
      weakPassword: "That password is too easy to guess. Try a longer one.",
      emailNotSent: "We couldn't send the email. Check the address, or try again later.",
      network: "We couldn't reach Fixfolio. Check your connection and try again.",
      unknown: "Something went wrong and nothing was changed. Please try again.",
    },
  },
  app: enApp,
  errors: {
    notFoundTitle: "We can't find that page",
    notFoundBody: "The link may be old, or the page may not be built yet.",
    goHome: "Go to the home page",
    title: "This page didn't load",
    body: "Your saved information is safe. Try again, and contact us if it keeps happening.",
    retry: "Try again",
  },
  footer: { rights: "Fixfolio" },
};

export type Messages = typeof en;
