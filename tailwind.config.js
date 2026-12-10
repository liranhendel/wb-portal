/** Tailwind 3 (אותה גרסה כמו ה-CDN שהיה קודם, בלי הגדרות מיוחדות). סורק את הדף ואת הסקריפט, כולל מחלקות שנבנות במחרוזות JS. */
/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./public/portal.html", "./public/js/portal.js"],
  theme: { extend: {} },
  plugins: []
};
