import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "loglig.com" },
      { protocol: "https", hostname: "www.loglig.com" }
    ]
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
