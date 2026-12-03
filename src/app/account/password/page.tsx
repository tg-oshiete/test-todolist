import { AuthScreen } from "@/components/auth-screen";
import { Protected } from "@/components/protected";
export const dynamic = "force-dynamic";
export default function Page() {
  return <Protected>{({ userId }) => <AuthScreen mode="password" userId={userId} />}</Protected>;
}
