"use client";

import { useState, useRef } from "react";
import { useForm, useWatch, FormProvider } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FormError } from "@/components/ui/form-error";
import {
  ArrowDown,
  ArrowUp,
  Banknote,
  CircleEllipsis,
  Loader2,
  Smartphone,
  X,
  IndianRupee,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { formatApiError, toApiError } from "@/lib/api-error";

import { useCreateTransaction, useUpdateTransaction } from "@/hooks/useTransactions";
import { useCustomerBalances } from "@/hooks/useCustomers";
import { balanceAfterEntry, balanceStatus } from "@ledger-x/ledger-cache/customers";
import { formatCurrency } from "@/lib/format";
import { CustomerPicker } from "./CustomerPicker";

import { transactionSchema, type TransactionFormData } from "@/lib/validation";

import type { Customer, Transaction } from "@/lib/api";

interface TransactionDialogProps {
  open: boolean;
  onClose: () => void;
  /** Omit for quick entry from the dashboard; a customer picker is shown instead. */
  customer?: Customer;
  transaction?: Transaction | null;
  /** Preselected entry type for quick-entry entry points. */
  initialType?: "credit" | "debit";
}

export function TransactionDialog(props: TransactionDialogProps) {
  // A fresh form owns each entry and its retry ID for the life of the dialog.
  return props.open ? <TransactionForm {...props} /> : null;
}

function TransactionForm({
  open,
  onClose,
  customer,
  transaction,
  initialType = "credit",
}: TransactionDialogProps) {
  const createTransaction = useCreateTransaction();
  const updateTransaction = useUpdateTransaction();
  const balances = useCustomerBalances();
  const requestId = useRef<string | undefined>(undefined);
  const submitting = useRef(false);
  const [uncertain, setUncertain] = useState(false);
  const [picked, setPicked] = useState<Customer>();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const selected = customer ?? picked;
  const effectiveCustomerId = selected?.id;

  const isEditing = !!transaction;

  const paymentOptions = [
    { value: "cash", label: "Cash", icon: Banknote },
    { value: "upi", label: "UPI", icon: Smartphone },
    { value: "other", label: "Other", icon: CircleEllipsis },
    { value: null, label: "None", icon: X },
  ] as const;

  const form = useForm({
    resolver: zodResolver(transactionSchema),
    mode: "onBlur",
    defaultValues: transaction
      ? {
          amount: transaction.amount,
          transactionType: transaction.type,
          paymentMethod: transaction.paymentMethod ?? null,
          note: transaction.note || "",
        }
      : {
          amount: undefined,
          transactionType: initialType,
          paymentMethod: null,
          note: "",
        },
  });

  const handleSubmit = async (data: TransactionFormData) => {
    if (submitting.current) return;
    if (!navigator.onLine) {
      setSubmitError(
        uncertain
          ? "Offline. Reconnect to confirm the previous save."
          : "Offline. This entry has not been sent. Reconnect and try again.",
      );
      return;
    }
    setSubmitError(null);
    if (!effectiveCustomerId) {
      setSubmitError("Select a customer before recording this entry.");
      return;
    }
    submitting.current = true;
    try {
      const paymentMethod = data.paymentMethod ?? null;

      if (isEditing) {
        // The API's update contract names the field `type`; the form calls it
        // `transactionType`, so the payload is mapped field by field.
        await updateTransaction.mutateAsync({
          id: transaction!.id,
          data: {
            amount: data.amount,
            type: data.transactionType,
            paymentMethod,
            note: data.note,
          },
        });
      } else {
        // The API replays an accepted id. A lost response must not create a second payment.
        requestId.current ??= crypto.randomUUID();
        await createTransaction.mutateAsync({
          id: requestId.current,
          customerId: effectiveCustomerId,
          amount: data.amount,
          type: data.transactionType,
          paymentMethod,
          note: data.note,
        });
      }

      onClose();
    } catch (error) {
      const status = toApiError(error).status;
      if (!status || status >= 500 || status === 408) {
        setUncertain(true);
        setSubmitError(
          "Save unconfirmed. Retry this same entry or check the customer ledger before entering it again.",
        );
      } else {
        setUncertain(false);
        setSubmitError(formatApiError(error));
      }
    } finally {
      submitting.current = false;
    }
  };

  const loading = createTransaction.isPending || updateTransaction.isPending;

  const [type, method, amount] = useWatch({
    control: form.control,
    name: ["transactionType", "paymentMethod", "amount"],
  });
  const isCredit = type === "credit";
  const amountError = form.formState.errors.amount?.message;

  const available = balances.isError ? undefined : balances.data;
  const current =
    effectiveCustomerId && !isEditing ? available?.[effectiveCustomerId]?.outstanding : undefined;
  const next = balanceAfterEntry(current, type, amount);

  return (
    <FormProvider {...form}>
      <Dialog
        open={open}
        onOpenChange={(value) => {
          if (!value && !submitting.current) onClose();
        }}
      >
        <DialogContent className="grid-cols-1 sm:max-w-md gap-3 [&>button[data-slot=button]]:size-11 [&>button[data-slot=button]]:top-2 [&>button[data-slot=button]]:right-2 border-border/60 bg-card p-4 sm:p-6">
          <DialogHeader className="pr-10">
            <DialogTitle className="text-xl font-bold">
              {!selected ? "Choose a customer" : isEditing ? "Edit transaction" : "New transaction"}
            </DialogTitle>
            <DialogDescription className={selected ? "sr-only" : "text-sm text-muted-foreground"}>
              {selected
                ? "Check the customer and amount before saving."
                : isCredit
                  ? "Who did you give credit to?"
                  : "Who paid you?"}
            </DialogDescription>
          </DialogHeader>

          {!selected ? (
            <CustomerPicker
              balances={available}
              onSelect={(row) => {
                setPicked(row);
                requestAnimationFrame(() => form.setFocus("amount"));
              }}
            />
          ) : (
            <form
              noValidate
              onSubmit={(event) => form.handleSubmit(handleSubmit)(event)}
              className="min-w-0 space-y-3"
            >
              <fieldset disabled={loading || uncertain} className="min-w-0 space-y-3">
                <div className="flex items-center justify-between gap-2 border-b pb-3">
                  <div className="min-w-0">
                    <p className="text-base font-semibold [overflow-wrap:anywhere]">
                      {selected.name}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {selected.phone}
                      {selected.isSample && " · Sample"}
                    </p>
                  </div>
                  {!customer && (
                    <Button
                      type="button"
                      variant="ghost"
                      className="min-h-11 text-brand-text"
                      onClick={() => {
                        requestId.current = undefined;
                        setPicked(undefined);
                        setSubmitError(null);
                        form.reset({ transactionType: type, note: "", paymentMethod: null });
                      }}
                    >
                      Change
                    </Button>
                  )}
                </div>
                {/* Type selector — radiogroup */}
                <fieldset className="space-y-2">
                  <legend className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    Type
                  </legend>
                  <div className="grid grid-cols-2 gap-2">
                    {(["credit", "debit"] as const).map((type) => {
                      const credit = type === "credit";
                      const Icon = credit ? ArrowUp : ArrowDown;
                      return (
                        <label
                          key={type}
                          className={cn(
                            "flex items-center justify-center text-center gap-1 min-h-11 rounded-lg border text-sm font-semibold cursor-pointer",
                            "has-focus-visible:ring-2 has-focus-visible:ring-ring",
                            credit === isCredit
                              ? credit
                                ? "bg-primary/10 border-primary text-foreground"
                                : "bg-positive/10 border-positive text-foreground"
                              : "border-border text-muted-foreground hover:bg-muted",
                          )}
                        >
                          <input
                            type="radio"
                            className="sr-only"
                            value={type}
                            {...form.register("transactionType")}
                          />
                          <Icon
                            className="hidden min-[350px]:block size-4 shrink-0"
                            aria-hidden="true"
                          />
                          {credit ? "Credit given" : "Payment received"}
                        </label>
                      );
                    })}
                  </div>
                </fieldset>

                {/* Amount */}
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-x-2">
                    <Label
                      htmlFor="amount"
                      className="text-xs font-semibold text-muted-foreground uppercase tracking-wider"
                    >
                      Amount
                    </Label>
                    {current !== undefined && Number.isSafeInteger(current) && (
                      <span className="text-sm tabular-nums">
                        {balanceStatus(current)} {current !== 0 && formatCurrency(current)}
                      </span>
                    )}
                  </div>
                  <div className="relative">
                    <div className="absolute left-3 top-1/2 -translate-y-1/2">
                      <IndianRupee className="size-5 text-muted-foreground" aria-hidden="true" />
                    </div>
                    <Input
                      id="amount"
                      type="number"
                      inputMode="numeric"
                      min="1"
                      step="1"
                      placeholder="0"
                      aria-invalid={amountError ? true : undefined}
                      aria-describedby={amountError ? "amount-error" : undefined}
                      {...form.register("amount", {
                        // react-hook-form also runs this on reset, where the value
                        // is the number from the form defaults — so it has to
                        // accept anything, not just a string.
                        setValueAs: (value: unknown) => {
                          if (typeof value === "string" && value.trim() === "") {
                            return undefined;
                          }
                          return Number(value);
                        },
                      })}
                      className={cn(
                        "pl-10 h-14 text-2xl md:text-2xl font-semibold bg-background border-border focus:border-primary tabular-nums",
                        !isCredit && amount > 0 ? "text-positive" : "",
                        amountError && "border-destructive",
                      )}
                    />
                  </div>
                  <FormError name="amount" />
                  <div className="flex flex-wrap items-center justify-between gap-x-2 text-sm empty:hidden">
                    <span role="status" className="tabular-nums empty:hidden">
                      {next !== undefined && (
                        <>
                          After saving ·{" "}
                          <strong>
                            {balanceStatus(next)} {next !== 0 && formatCurrency(next)}
                          </strong>
                        </>
                      )}
                    </span>
                    {!isCredit &&
                      current !== undefined &&
                      Number.isSafeInteger(current) &&
                      current > 0 && (
                        <Button
                          type="button"
                          variant="ghost"
                          className="ml-auto min-h-11 px-2 text-brand-text"
                          onClick={() =>
                            form.setValue("amount", current, {
                              shouldDirty: true,
                              shouldValidate: true,
                            })
                          }
                        >
                          Use full amount
                        </Button>
                      )}
                  </div>
                </div>

                {/* Payment method */}
                <fieldset className="space-y-2">
                  <legend className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    Payment method{" "}
                    <span className="normal-case font-normal text-muted-foreground">
                      (optional)
                    </span>
                  </legend>
                  <div className="grid grid-cols-4 gap-1.5">
                    {paymentOptions.map(({ value, label, icon: Icon }) => {
                      const selected = (method ?? null) === value;

                      return (
                        <button
                          key={label}
                          type="button"
                          onClick={() =>
                            form.setValue("paymentMethod", value, {
                              shouldDirty: true,
                            })
                          }
                          aria-pressed={selected}
                          className={cn(
                            "flex flex-col items-center justify-center gap-1 h-14 rounded-lg border text-xs font-semibold transition-all",
                            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                            selected
                              ? "bg-primary/10 border-primary text-foreground"
                              : "border-border/60 text-muted-foreground hover:border-primary/25 hover:bg-primary/5",
                          )}
                        >
                          <Icon className="w-4 h-4" />
                          {label}
                        </button>
                      );
                    })}
                  </div>
                  <FormError name="paymentMethod" />
                </fieldset>

                {/* Note */}
                <div className="space-y-2">
                  <Label
                    htmlFor="tx-note"
                    className="text-xs font-semibold text-muted-foreground uppercase tracking-wider"
                  >
                    Note{" "}
                    <span className="normal-case font-normal text-muted-foreground">
                      (optional)
                    </span>
                  </Label>
                  <Input
                    id="tx-note"
                    placeholder="Add a note"
                    {...form.register("note")}
                    className="h-11 bg-muted/20 border-border/50 focus:border-primary/50 focus:bg-background transition-all text-sm"
                  />
                  <FormError name="note" />
                </div>
              </fieldset>
              {loading && (
                <p role="status" className="text-sm">
                  Saving entry… Wait for confirmation.
                </p>
              )}
              {submitError ? (
                <p role="alert" className="text-xs font-medium text-destructive">
                  {submitError}
                </p>
              ) : null}

              {/* Footer */}
              <DialogFooter className="flex-row gap-2 pt-1">
                <Button
                  type="button"
                  variant="outline"
                  disabled={loading}
                  onClick={onClose}
                  className="sm:flex-1 border-border/60 min-h-11"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={loading}
                  className={cn(
                    "flex-1 min-h-11 font-bold",
                    isCredit
                      ? "bg-primary text-primary-foreground hover:bg-brand-deep"
                      : "bg-positive text-primary-foreground dark:text-background hover:opacity-90",
                  )}
                >
                  {loading && <Loader2 className="w-4 h-4 mr-2 animate-spin" aria-hidden="true" />}
                  {uncertain
                    ? "Retry save"
                    : isEditing
                      ? "Update"
                      : isCredit
                        ? "Record Credit"
                        : "Record Payment"}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </FormProvider>
  );
}
