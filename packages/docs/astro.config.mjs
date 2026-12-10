// @ts-check
import { defineConfig } from 'astro/config'
import mdx from '@astrojs/mdx'
import starlight from '@astrojs/starlight'

// https://astro.build/config
export default defineConfig({
  redirects: {
    '/all-frameworks': '/',
    '/all-results': '/',
    '/framework/solid-start/': '/framework/solid/',
  },
  site: 'https://frameworks.e18e.dev',
  integrations: [
    starlight({
      title: 'Framework Performance',
      logo: {
        light: './src/assets/e18e-white.svg',
        dark: './src/assets/e18e-black.svg',
        alt: 'e18e',
        replacesTitle: true,
      },
      description:
        'Track and compare framework performance metrics across popular meta-frameworks.',
      favicon: '/favicon.svg',
      customCss: ['./src/styles/starlight.css'],
      head: [
        {
          tag: 'link',
          attrs: { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        },
        {
          tag: 'link',
          attrs: {
            rel: 'preconnect',
            href: 'https://fonts.gstatic.com',
            crossorigin: true,
          },
        },
        {
          tag: 'link',
          attrs: {
            rel: 'stylesheet',
            href: 'https://fonts.googleapis.com/css2?family=DM+Mono:wght@400;500&display=swap',
          },
        },
      ],
      components: {
        Header: './src/components/Header.astro',
        Sidebar: './src/components/Sidebar.astro',
        PageSidebar: './src/components/PageSidebar.astro',
        TwoColumnContent: './src/components/TwoColumnContent.astro',
        ThemeSelect: './src/components/ThemeToggle.astro',
        Pagination: './src/components/Pagination.astro',
      },
      routeMiddleware: './src/route-data.ts',
      pagefind: false,
      disable404Route: true,
      sidebar: [
        { label: 'Home', link: '/' },
        { label: 'Dev Time', link: '/dev-time/' },
        { label: 'Run Time', link: '/run-time/' },
        { label: 'Core Web Vitals', link: '/core-web-vitals/' },
        { label: 'Baseline', link: '/baseline/' },
        {
          label: 'Frameworks',
          collapsed: true,
          items: [{ autogenerate: { directory: 'framework' } }],
        },
        {
          label: 'About',
          items: [
            { label: 'Methodology', link: '/methodology/' },
            { label: 'Glossary', link: '/glossary/' },
            { label: 'Impact', link: '/impact/' },
          ],
        },
      ],
      social: [
        {
          icon: 'github',
          label: 'GitHub',
          href: 'https://github.com/e18e/framework-performance',
        },
      ],
    }),
    mdx(),
  ],
})
