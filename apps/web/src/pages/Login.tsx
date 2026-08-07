import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { motion } from "framer-motion";
import { Zap, Mail, Lock, User, Loader2 } from "lucide-react";
import { useAuthStore } from "../stores/authStore";
import { useToast } from "../hooks/useToast";

const loginSchema = z.object({
  email: z.string().email("Enter a valid email"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  displayName: z.string().min(2, "Name is required").max(64).optional(),
});

type LoginForm = z.infer<typeof loginSchema>;

export function Login() {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [googleLoading, setGoogleLoading] = useState(false);
  const user = useAuthStore((s) => s.user);
  const signIn = useAuthStore((s) => s.signIn);
  const signUp = useAuthStore((s) => s.signUp);
  const signInWithGoogle = useAuthStore((s) => s.signInWithGoogle);
  const toast = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    if (user) navigate("/", { replace: true });
  }, [user, navigate]);

  const form = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "", displayName: "" },
  });

  const onSubmit = async (values: LoginForm) => {
    try {
      if (mode === "signin") {
        await signIn(values.email, values.password);
        toast.success("Welcome back");
      } else {
        await signUp(values.email, values.password, values.displayName ?? "User");
        toast.success("Account created");
      }
    } catch (err) {
      toast.error(mode === "signin" ? "Sign in failed" : "Sign up failed", (err as Error).message);
    }
  };

  const onGoogle = async () => {
    setGoogleLoading(true);
    try {
      await signInWithGoogle();
      toast.success("Signed in with Google");
    } catch (err) {
      toast.error("Google sign in failed", (err as Error).message);
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center px-4">
      <div className="nexus-bg" aria-hidden />

      <motion.div
        initial={{ opacity: 0, y: 24, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: "spring", stiffness: 200, damping: 24 }}
        className="glass-strong w-full max-w-md rounded-3xl p-8 shadow-card"
      >
        <div className="mb-8 flex flex-col items-center text-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-primary to-secondary shadow-glow-lg">
            <Zap size={26} className="text-black" />
          </div>
          <h1 className="font-display text-2xl font-bold tracking-wide text-white">
            NEXUS <span className="text-gradient">CONTROL</span>
          </h1>
          <p className="mt-2 text-sm text-zinc-400">
            Secure remote control for your Windows devices, anywhere.
          </p>
        </div>

        {/* Mode toggle */}
        <div className="mb-6 grid grid-cols-2 gap-1 rounded-xl border border-white/10 bg-white/4 p-1">
          {(["signin", "signup"] as const).map((m) => (
            <button
              key={m}
              onClick={() => setMode(m)}
              className={`rounded-lg py-2 text-sm font-semibold transition-all ${
                mode === m ? "bg-primary/15 text-primary" : "text-zinc-400 hover:text-white"
              }`}
            >
              {m === "signin" ? "Sign In" : "Create Account"}
            </button>
          ))}
        </div>

        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              {mode === "signup" && (
                <div>
                  <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-zinc-400">
                    Display name
                  </label>
                  <div className="relative">
                    <User size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-500" />
                    <input
                      type="text"
                      className="input-nexus !pl-10"
                      placeholder="Ada Lovelace"
                      {...form.register("displayName")}
                    />
                  </div>
                  {form.formState.errors.displayName && (
                    <p className="mt-1 text-xs text-danger">{form.formState.errors.displayName.message}</p>
                  )}
                </div>
              )}

          <div>
            <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-zinc-400">
              Email
            </label>
            <div className="relative">
              <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-500" />
              <input
                type="email"
                className="input-nexus !pl-10"
                placeholder="you@example.com"
                {...form.register("email")}
              />
            </div>
            {form.formState.errors.email && (
              <p className="mt-1 text-xs text-danger">{form.formState.errors.email.message}</p>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-zinc-400">
              Password
            </label>
            <div className="relative">
              <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-500" />
              <input
                type="password"
                className="input-nexus !pl-10"
                placeholder="••••••••"
                {...form.register("password")}
              />
            </div>
            {form.formState.errors.password && (
              <p className="mt-1 text-xs text-danger">{form.formState.errors.password.message}</p>
            )}
          </div>

          <button type="submit" className="btn-primary w-full" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting && <Loader2 size={16} className="animate-spin" />}
            {mode === "signin" ? "Sign in" : "Create account"}
          </button>
        </form>

        <div className="my-6 flex items-center gap-3">
          <div className="rule-neon flex-1" />
          <span className="text-xs text-zinc-500">or continue with</span>
          <div className="rule-neon flex-1" />
        </div>

        <button
          type="button"
          onClick={onGoogle}
          disabled={googleLoading}
          className="btn-ghost w-full"
        >
          {googleLoading ? (
            <Loader2 size={16} className="animate-spin" />
          ) : (
            <svg width="16" height="16" viewBox="0 0 24 24">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
            </svg>
          )}
          Sign in with Google
        </button>
      </motion.div>

      <p className="absolute bottom-6 text-center text-xs text-zinc-600">
        Nexus Control · Secure remote desktop platform
      </p>
    </div>
  );
}
