import { defineConfig } from "vocs/config";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";

export default defineConfig({
  // Vocs 2 reads pages from `{srcDir}/pages` and defaults srcDir to `src`.
  // Pointing it at `docs` keeps this project's existing `docs/pages` layout.
  srcDir: "docs",
  // Vocs 2 would otherwise build to `./dist`; keep the published output path
  // that the deploy already expects.
  outDir: "docs/dist",
  // Vocs 2 defaults to `dynamic` (a Node server). Vocs 1 emitted a static site,
  // so stay static — nothing here needs a server at request time.
  renderStrategy: "full-static",
  title: "Astroblock Documentation",
  description: "The onchain galaxy",
  logoUrl: "https://app.astroblock.xyz/logo.png",
  ogImageUrl:
    "https://vocs.dev/api/og?logo=https://docs.astroblock.xyz/logo.png&title=%title&description=%description",
  markdown: {
    remarkPlugins: [remarkMath],
    rehypePlugins: [rehypeKatex],
  },
  sidebar: [
    {
      text: "What is Astroblock?",
      link: "/what-is-astroblock",
    },
    {
      text: "Explore now !",
      link: "/explore-now",
    },
    {
      text: "How It Works",
      collapsed: false,
      link: "/how-it-works",
      items: [
        {
          text: "🌌 Map",
          link: "/concepts/the-map",
        },
        {
          text: "🛸 Players",
          link: "/concepts/player-movement",
        },
        {
          text: "☀️ Entities",
          link: "/concepts/entities",
        },
        {
          text: "⛽ Fuel",
          link: "/concepts/speed-tokens",
        },
      ],
    },
    {
      text: "Applications",
      collapsed: false,
      items: [
        {
          text: "Astroblock:Stories",
          link: "/use-cases/stories",
        },
      ],
    },
    {
      text: "Integration",
      collapsed: false,
      items: [
        {
          text: "Getting Started",
          link: "/integrations/getting-started",
        },
      ],
    },
    {
      text: "Reference",
      collapsed: false,
      items: [
        {
          text: "AstroblockMap",
          link: "/reference/astroblockmap",
        },
      ],
    },
  ],
  socials: [
    {
      icon: "github",
      link: "https://github.com/AstroblockStudio",
    },
    {
      icon: "x",
      link: "https://x.com/astroblockxyz",
    },
    {
      // Vocs 2 renamed this icon from `warpcast`; the old name resolves to an
      // undefined component and takes down every page that renders socials.
      icon: "farcaster",
      link: "https://farcaster.xyz/~/channel/astroblock",
    },
    {
      icon: "telegram",
      link: "https://t.me/astroblockbase",
    },
  ],
});
