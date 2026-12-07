import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "loglig.com" },
      { protocol: "https", hostname: "www.loglig.com" }
    ]
  },
  async headers() {
    // ה-service worker חייב להתעדכן מיד בכל פריסה: בלי מטמון בדפדפן ובקצה
    return [
      {
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Service-Worker-Allowed", value: "/" }
        ]
      },
      {
        source: "/manifest.webmanifest",
        headers: [{ key: "Cache-Control", value: "public, max-age=3600" }]
      }
    ];
  },
  async rewrites() {
    // הדף הראשי הוא public/portal.html. beforeFiles מגיש אותו תחת "/" ישירות (200, בלי הפניה),
    // כך שקישורי שיתוף ותצוגות מקדימות של וואטסאפ ופייסבוק קוראים את תגיות ה-OG של הדף עצמו.
    return {
      beforeFiles: [{ source: "/", destination: "/portal.html" }]
    };
  }
};

export default nextConfig;
