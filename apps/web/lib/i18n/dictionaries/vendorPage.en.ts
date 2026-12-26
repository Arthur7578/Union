/** One vendor's page (/vendors/[id]) and the people to call there. */
export const vendorPage = {
  back: "Back to the vendors",
  gone: "This vendor is no longer in your list.",
  quote: "Quote",
  offers: "Offers",
  note: "Your note",
  place: "Where they are based",
  placePlaceholder: "E.g. Lyon",
  website: "Website",
  websitePlaceholder: "E.g. lilac-studio.com",
  websiteOpen: (name: string) => `Open the website ${name}`,
  noteLabel: "Your note (optional)",
  notePlaceholder: "E.g. Why you like them, who told you about them",
  more: "Place, website, note, delivery",
  badWebsite: "This is not a website. Example: lilac-studio.com",
  paidFirst: "You have paid this vendor. To delete them, delete what was paid first.",
  removeAsk: (name: string, offers: number, payments: number) => {
    const parts = [offers && `${offers} offer${offers === 1 ? "" : "s"}`, payments && `${payments} planned payment${payments === 1 ? "" : "s"}`].filter(Boolean);
    return parts.length ? `Delete ${name}, with ${parts.join(" and ")}?` : `Delete ${name}?`;
  },

  contacts: "Contacts",
  contactsEmpty: "Who to call, who to write to, who will be there on the day. Guests never see it.",
  addContact: "Add a contact",
  contactNew: "New contact",
  contactEdit: "Edit the contact",
  editContact: (name: string) => `Edit the contact ${name}`,
  contactName: "Name",
  contactNamePlaceholder: "E.g. Robin Martin",
  role: "Role (optional)",
  rolePlaceholder: "E.g. On site on the day",
  phone: "Phone",
  email: "Email",
  call: "Call",
  callWho: (name: string) => `Call ${name}`,
  write: "Email",
  writeWho: (name: string) => `Email ${name}`,
  needContact: "Give a name, a phone number or an email.",
  badPhone: "This is not a phone number.",
  badEmail: "This is not an email address.",
  removeContact: "Delete this contact",
  contactRemoved: (name: string) => `Deleted: ${name}`,
  openVendor: (name: string) => `See ${name}’s page`,
  noContact: "No phone or email for this vendor yet.",
};

export type VendorPageDictionary = typeof vendorPage;
