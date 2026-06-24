import { useEffect, useRef } from "react";
import { Switch, Route, Router as WouterRouter, useLocation } from "wouter";
import { QueryClient, QueryClientProvider, useQueryClient } from "@tanstack/react-query";
import { ClerkProvider, SignIn, SignUp, Show, useClerk } from "@clerk/react";
import { publishableKeyFromHost } from "@clerk/react/internal";
import { shadcn } from "@clerk/themes";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import { Home } from "@/pages/home";
import { CheckResult } from "@/pages/check";
import { History } from "@/pages/history";
import { About } from "@/pages/about";
import { Dashboard } from "@/pages/dashboard";
import { AdminPanel } from "@/pages/admin";
import { Explore } from "@/pages/explore";
import { AppLayout } from "@/components/layout/AppLayout";

const queryClient = new QueryClient();

const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

const clerkPubKey = publishableKeyFromHost(
  window.location.hostname,
  import.meta.env.VITE_CLERK_PUBLISHABLE_KEY,
);

const clerkProxyUrl = import.meta.env.VITE_CLERK_PROXY_URL;

if (!clerkPubKey) {
  throw new Error("Missing VITE_CLERK_PUBLISHABLE_KEY");
}

function stripBase(path: string): string {
  return basePath && path.startsWith(basePath)
    ? path.slice(basePath.length) || "/"
    : path;
}

const clerkAppearance = {
  theme: shadcn,
  cssLayerName: "clerk",
  options: {
    logoPlacement: "inside" as const,
    logoLinkUrl: basePath || "/",
    logoImageUrl: `${window.location.origin}${basePath}/logo.jpg`,
  },
  variables: {
    colorPrimary: "hsl(224, 100%, 45%)",
    colorForeground: "hsl(220, 20%, 12%)",
    colorMutedForeground: "hsl(220, 10%, 40%)",
    colorDanger: "hsl(350, 80%, 50%)",
    colorBackground: "hsl(0, 0%, 100%)",
    colorInput: "hsl(220, 15%, 94%)",
    colorInputForeground: "hsl(220, 20%, 12%)",
    colorNeutral: "hsl(220, 15%, 85%)",
    fontFamily: "Inter, -apple-system, BlinkMacSystemFont, sans-serif",
    borderRadius: "0.25rem",
  },
  elements: {
    rootBox: "w-full flex justify-center",
    cardBox: "bg-white rounded-lg shadow-xl w-[440px] max-w-full overflow-hidden border border-[hsl(220,15%,90%)]",
    card: "!shadow-none !border-0 !bg-transparent !rounded-none",
    footer: "!shadow-none !border-0 !bg-transparent !rounded-none",
    headerTitle: "text-[hsl(220,20%,12%)] font-bold",
    headerSubtitle: "text-[hsl(220,10%,40%)]",
    socialButtonsBlockButtonText: "text-[hsl(220,20%,12%)] font-medium",
    formFieldLabel: "text-[hsl(220,20%,12%)] font-medium text-sm",
    footerActionLink: "text-[hsl(224,100%,45%)] font-semibold",
    footerActionText: "text-[hsl(220,10%,40%)]",
    dividerText: "text-[hsl(220,10%,40%)]",
    identityPreviewEditButton: "text-[hsl(224,100%,45%)]",
    formFieldSuccessText: "text-green-600",
    alertText: "text-[hsl(220,20%,12%)]",
    logoBox: "flex justify-center py-2",
    logoImage: "h-12 w-12",
    socialButtonsBlockButton: "border border-[hsl(220,15%,85%)] hover:bg-[hsl(220,15%,96%)] transition-colors",
    formButtonPrimary: "bg-[hsl(224,100%,45%)] hover:bg-[hsl(224,100%,38%)] text-white font-semibold transition-colors",
    formFieldInput: "border border-[hsl(220,15%,85%)] bg-[hsl(220,15%,94%)] text-[hsl(220,20%,12%)]",
    footerAction: "bg-[hsl(220,15%,97%)]",
    dividerLine: "bg-[hsl(220,15%,85%)]",
    alert: "border border-[hsl(220,15%,85%)]",
    otpCodeFieldInput: "border border-[hsl(220,15%,85%)] bg-[hsl(220,15%,94%)]",
    formFieldRow: "",
    main: "",
  },
};

function SignInPage() {
  return (
    <div className="flex min-h-[calc(100dvh-3.5rem)] items-center justify-center bg-background px-4 py-12">
      <SignIn routing="path" path={`${basePath}/sign-in`} signUpUrl={`${basePath}/sign-up`} />
    </div>
  );
}

function SignUpPage() {
  return (
    <div className="flex min-h-[calc(100dvh-3.5rem)] items-center justify-center bg-background px-4 py-12">
      <SignUp routing="path" path={`${basePath}/sign-up`} signInUrl={`${basePath}/sign-in`} />
    </div>
  );
}

function ClerkQueryClientCacheInvalidator() {
  const { addListener } = useClerk();
  const qc = useQueryClient();
  const prevUserIdRef = useRef<string | null | undefined>(undefined);

  useEffect(() => {
    const unsubscribe = addListener(({ user }) => {
      const userId = user?.id ?? null;
      if (prevUserIdRef.current !== undefined && prevUserIdRef.current !== userId) {
        qc.clear();
      }
      prevUserIdRef.current = userId;
    });
    return unsubscribe;
  }, [addListener, qc]);

  return null;
}

function ClerkProviderWithRoutes() {
  const [, setLocation] = useLocation();

  return (
    <ClerkProvider
      publishableKey={clerkPubKey}
      proxyUrl={clerkProxyUrl}
      appearance={clerkAppearance}
      signInUrl={`${basePath}/sign-in`}
      signUpUrl={`${basePath}/sign-up`}
      localization={{
        signIn: {
          start: {
            title: "Welcome back to ArthCheck",
            subtitle: "Sign in to access your fact-checking dashboard",
          },
        },
        signUp: {
          start: {
            title: "Join ArthCheck",
            subtitle: "Free · No login required for basic fact-checking",
          },
        },
      }}
      routerPush={(to) => setLocation(stripBase(to))}
      routerReplace={(to) => setLocation(stripBase(to), { replace: true })}
    >
      <QueryClientProvider client={queryClient}>
        <ClerkQueryClientCacheInvalidator />
        <TooltipProvider>
          <AppLayout>
            <Switch>
              <Route path="/" component={Home} />
              <Route path="/check/:id" component={CheckResult} />
              <Route path="/history" component={History} />
              <Route path="/about" component={About} />
              <Route path="/explore" component={Explore} />
              <Route path="/dashboard" component={Dashboard} />
              <Route path="/admin" component={AdminPanel} />
              <Route path="/sign-in/*?" component={SignInPage} />
              <Route path="/sign-up/*?" component={SignUpPage} />
              <Route component={NotFound} />
            </Switch>
          </AppLayout>
          <Toaster />
        </TooltipProvider>
      </QueryClientProvider>
    </ClerkProvider>
  );
}

function App() {
  return (
    <WouterRouter base={basePath}>
      <ClerkProviderWithRoutes />
    </WouterRouter>
  );
}

export default App;
