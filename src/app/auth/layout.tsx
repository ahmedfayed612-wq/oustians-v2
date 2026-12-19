import { AuthStage } from "@/components/auth/auth-stage";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return <AuthStage>{children}</AuthStage>;
}
