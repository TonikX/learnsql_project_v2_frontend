const browserOrigin = typeof window === 'undefined' ? 'http://localhost:8000' : window.location.origin

// nginx (production) or Vite (development) forwards requests on this origin.
export const backendUrl = (import.meta.env.VITE_BACKEND_API_URL?.trim() || browserOrigin).replace(/\/+$/, '')
