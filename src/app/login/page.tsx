import { Suspense } from "react";
import { LoginForm } from "@/features/auth/login-form";

export default function LoginPage() {
  return (
    <div className="mx-auto flex w-full max-w-md flex-col px-4 py-12 sm:px-6 sm:py-16">
      <Suspense fallback={<div className="h-80 animate-pulse rounded-[1.75rem] bg-white/70" />}>
        <LoginForm />
      </Suspense>
    </div>
  );
}
