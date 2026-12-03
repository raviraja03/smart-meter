// Production builds call same-origin "/api/..." and Netlify proxies it to the
// backend (see netlify.toml), which avoids CORS. In development, call the
// backend directly.
export const API_BASE_URL = import.meta.env.PROD
  ? ""
  : (import.meta.env.VITE_API_URL || "http://localhost:5000").replace(
      /\/+$/,
      ""
    );
