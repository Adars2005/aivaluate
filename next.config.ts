import type { NextConfig } from "next";

// Uploads go directly to Supabase Storage via signed URLs, so no large body
// ever passes through a Route Handler. The old 20mb serverActions limit was
// removed because the app uses Route Handlers, not Server Actions.
const nextConfig: NextConfig = {};

export default nextConfig;
