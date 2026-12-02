import { Brand } from "@/components/brand";
import { ThemeToggle } from "@/components/theme";
import { ConfirmLink } from "@/components/confirm-link";
import { settings, configMessage } from "@/lib/config";
export const dynamic = "force-dynamic";
export default function Page() {
  return (
    <div className="access-page">
      <header className="site-header">
        <div className="header-inner">
          <Brand />
          <ThemeToggle />
        </div>
      </header>
      <main className="access-main">
        <ConfirmLink configError={settings() ? undefined : configMessage} />
      </main>
    </div>
  );
}
