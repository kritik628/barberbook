import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// While developing, the React app runs on port 5173 and the backend on 4000.
// The proxy sends every /api request to the backend.
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': 'http://localhost:4000',
      '/socket.io': { target: 'http://localhost:4000', ws: true },
    },
  },
})
