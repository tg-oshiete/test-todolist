import { AccessShell } from "@/components/access-shell";
import { ConfirmLink } from "@/components/confirm-link";
import { settings, configMessage } from "@/lib/config";
export const dynamic = "force-dynamic";
export default function Page() {
  return (
    <AccessShell>
      <ConfirmLink configError={settings() ? undefined : configMessage} />
    </AccessShell>
  );
}
