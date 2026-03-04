import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AI 数据分析工具",
  description: "拖入数据，自然语言提问，Agent 自动分析并生成图表",
};

const RootLayout = ({ children }: { children: React.ReactNode }) => {
  return (
    <html lang="zh-CN" suppressHydrationWarning>
      <head>
        {/* 暗色主题闪烁防止脚本 */}
        <script
          dangerouslySetInnerHTML={{
            __html: `
              try {
                const theme = localStorage.getItem('theme');
                if (theme === 'dark' || (!theme && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
                  document.documentElement.classList.add('dark');
                }
              } catch(e) {}
            `,
          }}
        />
      </head>
      <body className="antialiased">{children}</body>
    </html>
  );
};

export default RootLayout;
