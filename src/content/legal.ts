/**
 * Working drafts for the beta. Have a lawyer review both documents before
 * charging customers or launching widely, and update them whenever a phase
 * changes what is collected.
 */
export type LegalDocument = {
  title: string;
  intro: string;
  updated: string;
  sections: { title: string; body: string[]; list?: string[] }[];
};

export const privacyPolicy: LegalDocument = {
  title: "Privacy policy",
  intro: "What Fixfolio collects, why, and what you can do about it. This version covers the beta.",
  updated: "2026-12-31",
  sections: [
    {
      title: "What we collect",
      body: ["We collect only what you give us and what is needed to keep your account working."],
      list: [
        "Account details: your name, your email address and a protected form of your password. We can't read your password.",
        "Profile details: your mobile number, city, state and, if you give one, a name for your household. We don't call or text the number.",
        "Household records: the assets, photos, bills, warranties and service notes you choose to add. A photo is saved without its hidden details, such as where it was taken. A bill is kept exactly as you upload it.",
        "If you turn on alerts on a device: the address and keys that its browser gives us for sending them. We delete them when you turn alerts off, or at the next morning's alerts after you log out there.",
        "Messages you send us through the contact form, with your name and email address.",
        "Technical records, such as IP address and time of login, that our service providers keep for security.",
      ],
    },
    {
      title: "Why we use it",
      body: ["We use this information to run your account, show you your own records, send emails you need such as confirmation and password links, send the reminders you ask for, answer your messages and protect the service. We don't sell it, and we don't use it for advertising."],
    },
    {
      title: "Consent",
      body: ["We ask for your agreement when you create an account. You can withdraw it at any time by deleting your account in Settings. We can't provide the service without the account details above."],
    },
    {
      title: "Who can see your records",
      body: ["Your household records are visible to you and to members of your household. A technician sees something only if you invite them, and only for one asset and for the time you choose: your name, the asset's name, category, brand, model and serial number, and its past service without costs if you allow it. You can end that at any time. They keep the records they wrote, without your name. Customers who have invited a technician see that technician's business name, phone number, email address and city, and keep them with the records. A buyer sees something only if you create a resale passport for one asset. It is a copy, made when you agree to it, of the asset's name, category, brand, model, condition, purchase date, warranty dates and service history, plus the serial number, prices and kinds of papers if you add them. It leaves out your name, your contact details, who did each service and your files. Anyone with the link can open it until the date you choose or until you stop it. We look at your records only if you ask for help that needs it, or if the law requires it."],
    },
    {
      title: "Companies that process data for us",
      body: ["Supabase stores accounts, records and files. The bill scanner reads bills on your own device. If this website offers AI reading and you press its button, the text of that bill goes to OpenAI. The company that hosts this website also handles your requests to it. If you keep reminder emails on, Brevo delivers them, and receives your name, your email address and what the reminder says. If you turn on alerts on a device, the maker of its browser, such as Google, Mozilla, Apple or Microsoft, delivers them. They are encrypted, so it can't read what they say. The others act on our instructions, and may process data outside India."],
    },
    {
      title: "Cookies",
      body: ["We use cookies only to keep you logged in. There are no advertising or tracking cookies."],
    },
    {
      title: "How long we keep it",
      body: ["We keep your records while your account is open. The copy inside a resale passport is wiped when you stop sharing it. If its time runs out first, nobody can open it any more, and it is deleted with the asset or your account. When you delete your account, it goes at once with its household records and files, except anything the law requires us to keep. Copies in our database provider's backups, if any, are replaced over time. If you are a technician, customers keep the records you sent them, with your business name and phone number on them. We delete contact messages once they are no longer needed."],
    },
    {
      title: "Your rights",
      body: ["Under India's Digital Personal Data Protection Act, 2023, you can ask to see your personal data, correct it, delete it, nominate someone to act for you, and complain about how we handled it. You can correct your details in Profile, and download or delete everything in Settings. For anything else, use the contact page. If you aren't satisfied with our answer, you may approach the Data Protection Board of India."],
    },
    {
      title: "Children",
      body: ["Fixfolio is for people aged 18 and over. We don't knowingly collect children's data."],
    },
    {
      title: "Changes",
      body: ["If we change this policy in a way that matters to you, we will tell you by email before the change takes effect."],
    },
  ],
};

export const termsAndConditions: LegalDocument = {
  title: "Terms and conditions",
  intro: "The rules for using Fixfolio during the beta.",
  updated: "2026-12-25",
  sections: [
    {
      title: "Using Fixfolio",
      body: ["You must be 18 or older and give accurate account details. Keep your password private. You are responsible for what is done through your account, so tell us quickly if you think someone else has used it."],
    },
    {
      title: "Your records",
      body: ["The records and files you add stay yours. You allow us to store and process them only to provide the service to you. Add only documents that you have the right to use."],
    },
    {
      title: "What Fixfolio does not do",
      body: ["Fixfolio stores information that you and others enter. It is not a warranty provider, an insurer or a repair service."],
      list: [
        "We don't check that a warranty is valid or that a brand will honour it.",
        "We are not connected with the brands you add unless we clearly say so.",
        "A resale passport shows what its owner entered. We don't inspect the item, check who owns it or take part in the sale.",
        "An entry marked as confirmed by a technician means that they submitted it and you approved it. It doesn't mean a manufacturer authorised them.",
      ],
    },
    {
      title: "Beta service",
      body: ["The beta is free. Features may change, stop working or be unavailable at times. Keep your original bills and warranty cards, and don't rely on Fixfolio as your only copy."],
    },
    {
      title: "Fair use",
      body: ["Please don't try to reach other people's records, overload the service, upload harmful files or use Fixfolio for anything unlawful. We may suspend an account that does."],
    },
    {
      title: "Prices",
      body: ["The prices shown are plans for the future. We won't charge you without telling you first and getting your agreement."],
    },
    {
      title: "Responsibility",
      body: ["We provide the beta as it is. As far as the law allows, we are not responsible for losses caused by missed reminders, wrong entries or the service being unavailable. Nothing here removes rights you have as a consumer under Indian law."],
    },
    {
      title: "Ending your account",
      body: ["You can download your records and delete your account at any time in Settings. If we need to close the service, we will give you notice and time to save your records."],
    },
    {
      title: "Law",
      body: ["These terms are governed by the laws of India."],
    },
  ],
};
