export const brand = "Arven Ridge Digital";
export const publicContacts = {
  address: "Arvenhöhe-Promenade 18, 8001 Zürich, CH",
  phone: "+41 00 482 16 30",
  supportPhone: "+41 00 482 16 31",
  email: "hello@arvenridge.example",
  support: "support@arvenridge.example",
  telegramChat: "https://t.me/ArvenRidge",
};

// Fictional portfolio office. The pin identifies central Zürich, not a registered office.
export const map = {
  city: "Zürich",
  embed:
    "https://www.openstreetmap.org/export/embed.html?bbox=8.527%2C47.367%2C8.556%2C47.382&layer=mapnik&marker=47.3769%2C8.5417",
  url: "https://www.openstreetmap.org/?mlat=47.3769&mlon=8.5417#map=15/47.3769/8.5417",
};
export const navigation = [
  { to: "/", label: "home" },
  { to: "/about", label: "about" },
  { to: "/services-membership", label: "services" },
  { to: "/working-groups", label: "groups" },
  { to: "/team", label: "team" },
  { to: "/journal", label: "journal" },
  { to: "/contact", label: "contact" },
] as const;
