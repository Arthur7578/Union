/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Transpile the shared workspace package (ships as TS source).
  transpilePackages: ["@union/shared"],
  // Allowing an assistant is one click: no other site may draw that page
  // inside its own and have it clicked unseen.
  async headers() {
    return [
      {
        source: "/oauth/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
        ],
      },
    ];
  },
  // Pages that moved when the organiser navigation was restructured
  // (docs/product/organiser-ia.md): old links and bookmarks keep working.
  // Temporary (307), since the structure is still settling.
  async redirects() {
    return [
      { source: "/account/settings", destination: "/account/union", permanent: false },
      {
        source: "/account/settings/notifications",
        destination: "/account/union/notifications",
        permanent: false,
      },
      // The Union tab became the request hub (step 5); the photographer
      // search is its first request type.
      { source: "/vendors/search", destination: "/union/photographer", permanent: false },
      {
        source: "/vendors/search/active",
        destination: "/union/photographer/active",
        permanent: false,
      },
      // The sample form became the "Add a vendor" sheet of the real list.
      { source: "/vendors/new", destination: "/vendors", permanent: false },
      // /vendors/[id] was the sample conversation; it is now the vendor's own
      // page. The invented vendors, and links from an offer, still lead to it.
      ...["wildflower-barn", "ember-and-oak", "the-wild-stem", "lark-and-lens", "astoria-quartet", "mille-feuille"].map((id) => ({
        source: `/vendors/${id}`,
        destination: `/vendors/${id}/conversation`,
        permanent: false,
      })),
      {
        source: "/vendors/:id",
        has: [{ type: "query", key: "offer" }],
        destination: "/vendors/:id/conversation",
        permanent: false,
      },
    ];
  },
};

export default nextConfig;
