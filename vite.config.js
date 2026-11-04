import { existsSync, readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const cnamePath = new URL('./CNAME', import.meta.url)
const customDomain = existsSync(cnamePath)
  ? readFileSync(cnamePath, 'utf8').trim()
  : ''
const hasCustomDomain =
  /^(?=.{1,253}$)(?:[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?\.)+[a-z]{2,63}$/i.test(
    customDomain,
  )

export default defineConfig({
  plugins: [react()],
  // Custom domains serve from /; the default Pages project URL includes the repository.
  base: hasCustomDomain ? '/' : '/Recipe-Discovery-App/'
})