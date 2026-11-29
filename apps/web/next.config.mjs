/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Transpile the shared workspace package (ships as TS source).
  transpilePackages: ["@union/shared"],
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
    ];
  },
};

export default nextConfig;
