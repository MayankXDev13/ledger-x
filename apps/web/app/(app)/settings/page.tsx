"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  AlertTriangle,
  Database,
  Download,
  FileJson,
  FileSpreadsheet,
  Loader2,
  LogOut,
  Palette,
  Save,
  Shield,
  Trash2,
  User,
  Wallet,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { AppearanceSettings } from "@/components/settings/AppearanceSettings";

import { useCustomers } from "@/hooks/useCustomers";
import { useAuth } from "@/hooks/useAuth";
import { useSettings, useUpdateSettings } from "@/hooks/useSettings";
import { useFeatureFlags } from "@/hooks/useFeatureFlags";
import { isFeatureEnabled } from "@/lib/feature-flags";
import {
  useDeleteAccount,
  useDownloadArchive,
  useExportCustomers,
  useExportTransactions,
  useSeedSampleData,
  useRemoveSampleData,
} from "@/hooks/useDataPortability";
import { isValidUpiId } from "@/lib/upi";
import { avatarInitials, deriveFirstName } from "@/lib/name";
import { toast } from "sonner";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";

function Section({
  icon: Icon,
  title,
  description,
  children,
}: {
  icon: React.ElementType;
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <Card className="border-border/60 bg-card">
      <CardHeader className="pb-3 pt-5 px-5">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <Icon className="w-4 h-4" />
          </div>
          <div>
            <CardTitle className="text-sm font-semibold text-foreground">
              {title}
            </CardTitle>
            <p className="text-xs text-muted-foreground mt-0.5">
              {description}
            </p>
          </div>
        </div>
      </CardHeader>
      <CardContent className="px-5 pb-5">{children}</CardContent>
    </Card>
  );
}

export default function SettingsPage() {
  const router = useRouter();
  const { user, signOut } = useAuth();
  const { data: settings, isLoading } = useSettings();
  const updateSettings = useUpdateSettings();
  const { flags } = useFeatureFlags();

  const upiEnabled = isFeatureEnabled(flags, "upi_collection");
  const collectionEnabled = isFeatureEnabled(flags, "collection");
  const hasSamples = useCustomers().data?.some(customer => customer.isSample);
  const sampleDataEnabled = isFeatureEnabled(flags, "sample_data");
  const accountDeletionEnabled = isFeatureEnabled(flags, "account_deletion");

  const exportCustomers = useExportCustomers();
  const exportTransactions = useExportTransactions();
  const downloadArchive = useDownloadArchive();
  const deleteAccount = useDeleteAccount();
  const seedSampleData = useSeedSampleData();
  const removeSampleData = useRemoveSampleData();

  const [upiDraft, setUpiId] = useState<string>();
  const [payeeDraft, setPayeeName] = useState<string>();
  const [confirmText, setConfirmText] = useState("");
  const upiId = upiDraft ?? settings?.upiId ?? "";
  const payeeName = payeeDraft ?? settings?.payeeName ?? "";

  const upiError =
    upiId.trim() && !isValidUpiId(upiId.trim())
      ? "Use a UPI ID like name@bank"
      : null;

  const saveUpi = () => {
    if (upiError) return;
    updateSettings.mutate(
      {
        upiId: upiId.trim() || null,
        payeeName: payeeName.trim() || null,
      },
      {
        onSuccess: () => {
          setUpiId(undefined);
          setPayeeName(undefined);
          toast.success("UPI settings saved");
        },
      },
    );
  };

  const handleSignOut = async () => {
    await signOut();
    toast.success("Signed out successfully");
    router.push("/login");
  };

  const handleDelete = async () => {
    if (confirmText !== "DELETE") return;
    try {
      await deleteAccount.mutateAsync();
      setConfirmText("");
      await signOut();
      router.push("/login");
    } catch {
      // Handled via toast
    }
  };

  const firstName = deriveFirstName(user?.name, user?.email);
  const displayName = user?.name?.trim() || firstName;
  const initials = avatarInitials(user?.email);

  return (
    <div className="flex flex-col gap-5 p-4 sm:p-6 lg:p-8 max-w-4xl mx-auto w-full pb-24 lg:pb-8 fade-up">
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink asChild>
              <Link href="/dashboard" className="text-xs">
                Dashboard
              </Link>
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage className="text-xs font-medium">
              Settings
            </BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      <div>
        <h1 className="text-2xl font-bold text-foreground tracking-tight">
          Settings &amp; Preferences
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Manage your account profile, theme &amp; logo, UPI collections, data exports, and security.
        </p>
      </div>

      <Tabs defaultValue="account" className="w-full space-y-6">
        <TabsList className="grid w-full grid-cols-2 gap-1 rounded-xl border bg-card p-1 group-data-horizontal/tabs:h-auto md:grid-cols-4">
          <TabsTrigger
            value="account"
            className="min-h-11 h-auto gap-1 whitespace-normal px-1 py-2 text-xs text-foreground font-semibold rounded-lg data-[state=active]:bg-primary/10 data-[state=active]:text-foreground"
          >
            <User className="w-3.5 h-3.5" />
            Account &amp; Profile
          </TabsTrigger>
          <TabsTrigger
            value="appearance"
            className="min-h-11 h-auto gap-1 whitespace-normal px-1 py-2 text-xs text-foreground font-semibold rounded-lg data-[state=active]:bg-primary/10 data-[state=active]:text-foreground"
          >
            <Palette className="w-3.5 h-3.5" />
            Appearance
          </TabsTrigger>
          <TabsTrigger
            value="data"
            className="min-h-11 h-auto gap-1 whitespace-normal px-1 py-2 text-xs text-foreground font-semibold rounded-lg data-[state=active]:bg-primary/10 data-[state=active]:text-foreground"
          >
            <Download className="w-3.5 h-3.5" />
            Data &amp; Export
          </TabsTrigger>
          <TabsTrigger
            value="security"
            className="min-h-11 h-auto gap-1 whitespace-normal px-1 py-2 text-xs text-foreground font-semibold rounded-lg data-[state=active]:bg-primary/10 data-[state=active]:text-foreground"
          >
            <Shield className="w-3.5 h-3.5" />
            Security &amp; Danger
          </TabsTrigger>
        </TabsList>

        {/* ─── TAB 1: ACCOUNT ─── */}
        <TabsContent value="account" className="space-y-5">
          {/* Profile Card */}
          <Card className="border-border/60 bg-card">
            <CardHeader className="pb-3 pt-5 px-5">
              <div className="flex items-center gap-4">
                <Avatar className="w-14 h-14 border border-border">
                  <AvatarImage src={user?.image ?? undefined} alt={displayName} />
                  <AvatarFallback className="bg-primary/10 text-foreground font-bold text-base">
                    {initials}
                  </AvatarFallback>
                </Avatar>
                <div>
                  <CardTitle className="text-base font-semibold text-foreground">
                    {displayName}
                  </CardTitle>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {user?.email}
                  </p>
                  <div className="flex items-center gap-2 mt-2">
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-positive bg-positive/10 px-2 py-0.5 rounded-full border border-positive/20">
                      Connected with Google
                    </span>
                  </div>
                </div>
              </div>
            </CardHeader>
          </Card>

          {/* UPI Collections Configuration */}
          {upiEnabled && (
            <Section
              icon={Wallet}
              title="UPI collections"
              description="Customers scan your QR or open a UPI intent pre-filled with this ID. Payments are still recorded manually."
            >
              {isLoading ? (
                <div className="space-y-3">
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-2/3" />
                </div>
              ) : (
                <form
                  className="space-y-4"
                  onSubmit={(event) => {
                    event.preventDefault();
                    saveUpi();
                  }}
                >
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="upi-id" className="text-xs font-semibold">
                        UPI ID (VPA)
                      </Label>
                      <Input
                        id="upi-id"
                        name="upiId"
                        autoComplete="off"
                        placeholder="yourname@okhdfcbank"
                        value={upiId}
                        disabled={updateSettings.isPending}
                        onChange={(event) => setUpiId(event.target.value)}
                        aria-invalid={upiError ? true : undefined}
                        aria-describedby={upiError ? "upi-error" : undefined}
                        className="h-10 bg-muted/20 border-border/50"
                      />
                      {upiError && (
                        <p
                          id="upi-error"
                          role="alert"
                          className="text-xs text-destructive"
                        >
                          {upiError}
                        </p>
                      )}
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="payee-name" className="text-xs font-semibold">
                        Payee name
                      </Label>
                      <Input
                        id="payee-name"
                        name="payeeName"
                        autoComplete="organization"
                        placeholder="Ramesh Kirana"
                        value={payeeName}
                        disabled={updateSettings.isPending}
                        onChange={(event) => setPayeeName(event.target.value)}
                        className="h-10 bg-muted/20 border-border/50"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="submit"
                      disabled={updateSettings.isPending || !!upiError}
                      className="gap-2 bg-gradient-brand text-primary-foreground font-semibold h-9"
                    >
                      {updateSettings.isPending ? (
                        <Loader2
                          className="w-4 h-4 animate-spin"
                          aria-hidden="true"
                        />
                      ) : (
                        <Save className="w-4 h-4" aria-hidden="true" />
                      )}
                      Save UPI settings
                    </Button>
                    {collectionEnabled && (
                      <Button
                        asChild
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-9 text-xs"
                      >
                        <Link href="/collection">Open collection view</Link>
                      </Button>
                    )}
                  </div>
                </form>
              )}
            </Section>
          )}
        </TabsContent>

        {/* ─── TAB 2: APPEARANCE (THEME & LOGO) ─── */}
        <TabsContent value="appearance" className="space-y-5">
          <AppearanceSettings />
        </TabsContent>

        {/* ─── TAB 3: DATA & EXPORT ─── */}
        <TabsContent value="data" className="space-y-5">
          <Section
            icon={Download}
            title="Export &amp; archive"
            description="Downloads include every active record and exclude sample data. Amounts are in rupees with two decimals."
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <Button
                variant="outline"
                className="justify-start gap-2 h-11 border-border/60 hover:bg-muted/40"
                onClick={() => exportCustomers.mutate()}
                disabled={exportCustomers.isPending}
              >
                <FileSpreadsheet className="w-4 h-4 text-positive" />
                Customers CSV
              </Button>
              <Button
                variant="outline"
                className="justify-start gap-2 h-11 border-border/60 hover:bg-muted/40"
                onClick={() => exportTransactions.mutate()}
                disabled={exportTransactions.isPending}
              >
                <FileSpreadsheet className="w-4 h-4 text-positive" />
                Transactions CSV
              </Button>
              <Button
                variant="outline"
                className="justify-start text-left whitespace-normal gap-2 h-auto min-h-11 py-2 border-border/60 sm:col-span-2 hover:bg-muted/40"
                onClick={() => downloadArchive.mutate()}
                disabled={downloadArchive.isPending}
              >
                <FileJson className="w-4 h-4 text-primary" />
                Full account archive (JSON, includes deleted records)
              </Button>
            </div>
          </Section>

          {/* Keep cleanup available after sample creation is disabled. */}
          {(sampleDataEnabled || hasSamples) && (
            <Section
              icon={Database}
              title="Sample Data"
              description="Examples count toward your totals and collection list until removed. Exports exclude them."
            >
              <div className="flex flex-wrap gap-3">
                {sampleDataEnabled && hasSamples === false && <Button
                  variant="outline"
                  onClick={() => seedSampleData.mutate()}
                  disabled={seedSampleData.isPending}
                  className="min-h-11 text-xs border-border/60"
                >
                  {seedSampleData.isPending && (
                    <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />
                  )}
                  Load sample data
                </Button>}
                {hasSamples && <Button
                  variant="outline"
                  onClick={() => removeSampleData.mutate()}
                  disabled={removeSampleData.isPending}
                  className="min-h-11 text-xs border-border/60 text-destructive hover:bg-destructive/10"
                >
                  {removeSampleData.isPending && (
                    <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />
                  )}
                  Remove sample data
                </Button>}
              </div>
            </Section>
          )}
        </TabsContent>

        {/* ─── TAB 3: SECURITY & DANGER ─── */}
        <TabsContent value="security" className="space-y-5">
          {/* Active Session & Logout */}
          <Section
            icon={Shield}
            title="Session Management"
            description="Manage your active login session on this browser."
          >
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 rounded-xl border border-border/50 bg-muted/20">
              <div>
                <p className="text-xs font-semibold text-foreground">Current Session</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Signed in as <span className="font-medium text-foreground">{user?.email}</span>
                </p>
              </div>
              <Button
                variant="outline"
                onClick={handleSignOut}
                className="gap-2 h-9 text-xs border-border/60 text-destructive hover:bg-destructive/10"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign out
              </Button>
            </div>
          </Section>

          {/* Danger Zone: Account Deletion (gated behind feature flag) */}
          {accountDeletionEnabled && (
            <Section
              icon={AlertTriangle}
              title="Delete account"
              description="This permanently removes your identity, customers, transactions, and settings. Audit markers are retained pseudonymously."
            >
              <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 space-y-3">
                <p className="text-xs text-muted-foreground">
                  Type{" "}
                  <span className="font-mono font-bold text-destructive">DELETE</span>{" "}
                  to confirm. This cannot be undone.
                </p>
                <div className="flex flex-col sm:flex-row gap-2">
                  <Input
                    value={confirmText}
                    onChange={(event) => setConfirmText(event.target.value)}
                    placeholder="DELETE"
                    aria-label="Type DELETE to confirm account deletion"
                    className="h-9 bg-background border-destructive/30 font-mono text-xs"
                  />
                  <Button
                    variant="destructive"
                    className="gap-2 h-9 text-xs shrink-0"
                    disabled={confirmText !== "DELETE" || deleteAccount.isPending}
                    onClick={handleDelete}
                  >
                    {deleteAccount.isPending ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Trash2 className="w-4 h-4" />
                    )}
                    Delete my account
                  </Button>
                </div>
              </div>
            </Section>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
