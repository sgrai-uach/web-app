import type { NextConfig } from "next";
import os from "node:os";

function getLocalDevOrigins(): string[] {
  const origins = new Set<string>(["localhost", "127.0.0.1"]);
  try {
    const interfaces = os.networkInterfaces();
    for (const name of Object.keys(interfaces)) {
      const netList = interfaces[name];
      if (netList) {
        for (const net of netList) {
          if (net.family === "IPv4" && !net.internal) {
            origins.add(net.address);
          }
        }
      }
    }
    const hostname = os.hostname();
    if (hostname) {
      origins.add(hostname);
      origins.add(`${hostname}.local`);
    }
  } catch {
    // Ignorar errores al enumerar interfaces de red
  }

  if (process.env.ALLOWED_DEV_ORIGINS) {
    for (const o of process.env.ALLOWED_DEV_ORIGINS.split(",")) {
      const trimmed = o.trim();
      if (trimmed) origins.add(trimmed);
    }
  }

  return Array.from(origins);
}

const apiBackendUrl =
  process.env.INTERNAL_API_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  (process.env.NODE_ENV === "development"
    ? "http://localhost:3001"
    : "http://localhost:4001");

const isProd = process.env.NODE_ENV === "production";
const apiOriginCsp = (() => {
  const raw = process.env.NEXT_PUBLIC_API_URL?.trim();
  if (!raw) return "";
  try {
    return new URL(raw).origin;
  } catch {
    return "";
  }
})();
const socketOriginCsp = (() => {
  const raw = process.env.NEXT_PUBLIC_SOCKET_URL?.trim();
  if (!raw) return "";
  try {
    const u = new URL(raw);
    const wsProto = u.protocol === "https:" ? "wss:" : "ws:";
    return `${u.origin} ${wsProto}//${u.host}`;
  } catch {
    return "";
  }
})();

const SECURITY_HEADERS = [
  {
    key: "X-Frame-Options",
    value: "DENY",
  },
  {
    key: "X-Content-Type-Options",
    value: "nosniff",
  },
  {
    key: "Referrer-Policy",
    value: "strict-origin-when-cross-origin",
  },
  {
    key: "Permissions-Policy",
    value: "camera=(self), microphone=(), geolocation=(self)",
  },
  {
    key: "Strict-Transport-Security",
    value: "max-age=31536000; includeSubDomains",
  },
  {
    key: "Content-Security-Policy",
    value: [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline'",
      "style-src 'self' 'unsafe-inline'",
      isProd
        ? "img-src 'self' data: blob: https://*.tile.openstreetmap.org https://*.basemaps.cartocdn.com"
        : "img-src 'self' data: blob: https: http:",
      "font-src 'self' data:",
      isProd
        ? `connect-src 'self' ws: wss: https://*.tile.openstreetmap.org ${apiOriginCsp} ${socketOriginCsp}`.trim()
        : "connect-src 'self' https: http: ws: wss:",
      "media-src 'self' blob:",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "object-src 'none'",
    ].join("; "),
  },
];

const nextConfig: NextConfig = {
  output: "standalone",
  basePath: "/terreno",
  poweredByHeader: false,
  agentRules: false,
  devIndicators: false,
  allowedDevOrigins: getLocalDevOrigins(),
  async redirects() {
    return [
      {
        source: "/",
        destination: "/terreno",
        basePath: false,
        permanent: false,
      },
      {
        source: "/login",
        destination: "/terreno/login",
        basePath: false,
        permanent: false,
      },
    ];
  },
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: `${apiBackendUrl}/api/:path*`,
        basePath: false,
      },
      {
        source: "/uploads/:path*",
        destination: `${apiBackendUrl}/uploads/:path*`,
        basePath: false,
      },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: SECURITY_HEADERS,
      },
      {
        source: "/sw.js",
        headers: [
          {
            key: "Content-Type",
            value: "application/javascript; charset=utf-8",
          },
          {
            key: "Service-Worker-Allowed",
            value: "/terreno",
          },
          {
            key: "Cache-Control",
            value: "no-cache, no-store, must-revalidate",
          },
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
