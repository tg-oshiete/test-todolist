import type { ReactNode } from "react";
import { ManagerBrand } from "./taskmanager/brand";
import { ThemeToggle } from "./theme";
export function AccessShell({ children }: { children: ReactNode }) {
  return (
    <div className="tm-app tm-access">
      <header className="tm-access-header">
        <ManagerBrand href="/" />
        <ThemeToggle />
      </header>
      <main className="tm-access-main">{children}</main>
    </div>
  );
}
