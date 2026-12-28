import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Send Message LINE OA | เตรียมข้อความก่อนส่ง',
  description: 'เครื่องมือจัดชุดข้อความและรูปภาพเพื่อส่งต่อด้วยตนเองผ่าน LINE OA Manager',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="th"><body>{children}</body></html>;
}
