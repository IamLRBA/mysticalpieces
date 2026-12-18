import type { Metadata } from 'next'
import '../styles/globals.css'
import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'
import Providers from '@/components/layout/Providers'
import { ErrorBoundary } from '@/components/common/ErrorBoundary'
import StructuredData from '@/components/common/StructuredData'
import SkipToContent from '@/components/ui/SkipToContent'
import AccountPromptPopup from '@/components/ui/AccountPromptPopup'
import BackToTop from '@/components/ui/BackToTop'
import XavyrGuide from '@/components/xavyr/XavyrGuide'
import KeyboardShortcuts from '@/components/ui/KeyboardShortcuts'
import BackgroundOverlayPortal from '@/components/common/BackgroundOverlayPortal'
import ScrollToTopOnRouteChange from '@/components/common/ScrollToTopOnRouteChange'
import { LinkClickTracker } from '@/components/analytics/LinkClickTracker'

export const metadata: Metadata = {
  title: 'MysticalPIECES - Future-Facing Thrift Store & Boutique',
  description: 'Futuristic thrift fashion curated to awaken individuality, celebrate conscious style, and build modern connections through every garment.',
  keywords: 'futuristic thrift fashion, modern vintage clothing, conscious style, sustainable fashion, intuitive wardrobe, future-forward thrift, curated fashion pieces',
  authors: [{ name: 'LRBA', url: 'https://www.mysticalpieces.com' }],
  creator: 'MysticalPIECES',
  publisher: 'MysticalPIECES',
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  metadataBase: new URL('https://www.mysticalpieces.com'),
  alternates: {
    canonical: '/',
  },
  openGraph: {
    title: 'MysticalPIECES - Future-Facing Thrift Store & Boutique',
    description: 'Futuristic thrift fashion curated to awaken individuality, celebrate conscious style, and build modern connections through every garment.',
    url: 'https://www.mysticalpieces.com',
    siteName: 'MysticalPIECES',
    images: [
      {
        url: '/social-brand.jpg',
        width: 1200,
        height: 630,
        alt: 'MysticalPIECES social brand image',
      },
    ],
    locale: 'en_US',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'MysticalPIECES - Future-Facing Thrift Store & Boutique',
    description: 'Futuristic thrift fashion curated to awaken individuality, celebrate conscious style, and build modern connections through every garment.',
    images: ['/social-brand.jpg'],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  verification: {
    google: 'your-google-verification-code',
  },
  icons: {
    icon: [
      { url: '/assets/images/branding/logo-dark-32.png', sizes: '32x32', type: 'image/png' },
      { url: '/assets/images/branding/logo-dark-192.png', sizes: '192x192', type: 'image/png' },
    ],
    shortcut: '/assets/images/branding/logo-dark-32.png',
    apple: '/assets/images/branding/logo-dark-180.png',
  },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" className="scroll-smooth" suppressHydrationWarning>
      <head>
        <meta property="og:image" content="https://www.mysticalpieces.com/social-brand.jpg" />
        <meta property="og:image:secure_url" content="https://www.mysticalpieces.com/social-brand.jpg" />
        <meta property="og:image:type" content="image/jpeg" />
        <meta property="og:image:width" content="1200" />
        <meta property="og:image:height" content="630" />
        <meta property="og:image:alt" content="MysticalPIECES social brand image" />
        <meta name="twitter:image" content="https://www.mysticalpieces.com/social-brand.jpg" />
        <meta name="twitter:image:alt" content="MysticalPIECES social brand image" />
        <link rel="manifest" href="/manifest.json" />
        <meta name="theme-color" content="#27272A" />
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, maximum-scale=5" />
        <StructuredData />
        {/* Queues custom events sent before om.js has loaded (lib/analytics.ts); om.js sends them once it has. */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              'window.openmetrics=window.openmetrics||{q:[],track:function(){this.q.push([].slice.call(arguments));return true}};',
          }}
        />
        <script
          defer
          src="/om.js"
          data-key="om_pk_j9k6m7pkmZiwHkEWpVSa7vHFfzwOsU4z"
          data-api="https://api.staging.open-metrics.com"
        />
      </head>
      <body className="antialiased" suppressHydrationWarning>
        <Providers>
          <ErrorBoundary>
            <BackgroundOverlayPortal />
            <ScrollToTopOnRouteChange />
            <LinkClickTracker />
            <div className="relative z-10 min-h-screen flex flex-col">
              <SkipToContent />
              <Navbar />
              <main id="main-content" className="flex-1">
                {children}
              </main>
              <Footer />
            </div>
            <AccountPromptPopup />
            <XavyrGuide />
            <BackToTop />
            <KeyboardShortcuts />
          </ErrorBoundary>
        </Providers>
      </body>
    </html>
  )
} 