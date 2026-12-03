import { AccessShell } from "./access-shell";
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
    <AccessShell>
      <AuthForm {...props} configError={settings() ? undefined : configMessage} />
    </AccessShell>
  );
}
