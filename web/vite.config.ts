import tailwindcss from "@tailwindcss/vite";
export default {
  plugins: [tailwindcss()],
  server: { port: 5175, proxy: { "/api": "http://127.0.0.1:3103" } },
};
