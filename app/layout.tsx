import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'HUNTSCAPE — Campus Treasure Hunt Platform',
  description: 'A high-stakes campus treasure hunt app powered by real-time challenges and smart checkpoints.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="bg-[#090d16] text-gray-100 antialiased min-h-screen selection:bg-emerald-500 selection:text-gray-950">
        {children}
      </body>
    </html>
  );
}
