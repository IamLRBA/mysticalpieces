import { defineCloudflareConfig } from '@opennextjs/cloudflare'
import staticAssetsIncrementalCache from '@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache'

export default defineCloudflareConfig({
  // Pages built ahead of time are served straight from Cloudflare's static assets.
  incrementalCache: staticAssetsIncrementalCache,
  enableCacheInterception: true,
})
