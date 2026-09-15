import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'HUNTSCAPE — Campus Treasure Hunt Platform',
  description: 'A high-stakes campus treasure hunt app powered by real-time challenges and smart checkpoints.',
  icons: {
    icon: '/branding/logo_icon.png',
    shortcut: '/branding/logo_icon.png',
    apple: '/branding/logo_icon.png',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="bg-[#050811] text-gray-100 antialiased min-h-screen selection:bg-cyan-500 selection:text-black">
        {children}
      </body>
    </html>
  );
}
