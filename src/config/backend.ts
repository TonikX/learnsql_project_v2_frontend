import { getRuntimeConfig } from '@/config/runtime'

const browserOrigin = typeof window === 'undefined' ? 'http://localhost:8000' : window.location.origin

// nginx (production) or Vite (development) forwards requests on this origin.
export const backendUrl = (getRuntimeConfig().backendApiUrl.trim() || browserOrigin).replace(/\/+$/, '')
