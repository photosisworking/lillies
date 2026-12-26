import "@fontsource/parisienne/400.css";
import "@fontsource/cormorant-garamond/500.css";
import "./style.css";
export const metadata = {
  title: "Just Lillies",
  robots: { index: false, follow: false },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
