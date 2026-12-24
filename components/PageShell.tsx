import type { ReactNode } from "react";
import Footer from "./Footer";
import Nav from "./Nav";
import Wallpaper from "./Wallpaper";

/** Masthead, moving wallpaper and footer around every public page. */
export default function PageShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-1 flex-col">
      <Wallpaper />
      <Nav />
      {children}
      <Footer />
    </div>
  );
}
