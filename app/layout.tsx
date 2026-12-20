import type { Metadata, Viewport } from "next";
import "./globals.css";
import LayoutFrame from "./components/LayoutFrame";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
};

export const metadata: Metadata = {
  title: "The Wedding of Monica & Yosua",
  description: "Undangan Pernikahan Online Monica Dwi Budi Ratnaningtyas & Yosua Adri Julianto",
  openGraph: {
    title: "The Wedding of Monica & Yosua",
    description: "Undangan Pernikahan Online Monica Dwi Budi Ratnaningtyas & Yosua Adri Julianto",
    images: [{ url: "https://cdn.serastory.com/projects/monicayosua/og-cover.jpg", width: 1200, height: 630 }],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <body className="antialiased selection:bg-[#c2a676]/30">
        {/* Suppress and remove Vercel Toolbar if injected */}
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  var killToolbar = function() {
                    var selectors = ['vercel-toolbar', 'v-toolbar', '#vercel-toolbar', 'vercel-live-feedback', 'iframe[src*="vercel.live"]', 'iframe[title*="Vercel Toolbar"]'];
                    for (var i = 0; i < selectors.length; i++) {
                      var els = document.querySelectorAll(selectors[i]);
                      for (var j = 0; j < els.length; j++) {
                        els[j].remove();
                      }
                    }
                  };
                  killToolbar();
                  if (typeof MutationObserver !== 'undefined') {
                    var observer = new MutationObserver(killToolbar);
                    if (document.body) {
                      observer.observe(document.body, { childList: true, subtree: true });
                    } else {
                      document.addEventListener('DOMContentLoaded', function() {
                        if (document.body) observer.observe(document.body, { childList: true, subtree: true });
                      });
                    }
                    setTimeout(function() { observer.disconnect(); }, 8000);
                  }
                } catch(e) {}
              })();
            `,
          }}
        />
        <LayoutFrame>{children}</LayoutFrame>
      </body>
    </html>
  );
}
