/** @type {import('next').NextConfig} */
const PARKING_WORKER = "https://parking-petition.rafeejenkins.workers.dev";

const nextConfig = {
  async rewrites() {
    return [
      // Resident parking petition, served by a Cloudflare Worker.
      { source: "/parking", destination: `${PARKING_WORKER}/parking` },
      { source: "/parking/:path*", destination: `${PARKING_WORKER}/parking/:path*` },
    ];
  },
};

export default nextConfig;
