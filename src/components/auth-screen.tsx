import { Brand } from "./brand";
import { ThemeToggle } from "./theme";
import { AuthForm, type FormMode } from "./auth-form";
import { settings, configMessage } from "@/lib/config";
export function AuthScreen(props: {
  mode: FormMode;
  token?: string;
  type?: "signup" | "recovery";
  notice?: string;
  userId?: string;
}) {
  return (
    <div className="access-page">
      <header className="site-header">
        <div className="header-inner">
          <Brand />
          <ThemeToggle />
        </div>
      </header>
      <main className="access-main">
        <AuthForm {...props} configError={settings() ? undefined : configMessage} />
      </main>
    </div>
  );
}
