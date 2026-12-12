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
import { useCustomers } from "@/hooks/useCustomers";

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
  const customerId = customer?.id;
  const { data: customers, isError, refetch } = useCustomers(!customerId);
  const requestId = useRef<string | undefined>(undefined);
  const submitting = useRef(false);
  const [uncertain, setUncertain] = useState(false);
  const [selectedCustomerId, setSelectedCustomerId] = useState("");
  const [submitError, setSubmitError] = useState<string | null>(null);
  const selected = customer ?? customers?.find((row) => row.id === selectedCustomerId);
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
          amount: 0,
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

  return (
    <FormProvider {...form}>
      <Dialog
        open={open}
        onOpenChange={(value) => {
          if (!value && !submitting.current) onClose();
        }}
      >
        <DialogContent className="sm:max-w-md gap-4 border-border/60 bg-card p-4 sm:p-6">
          {/* Accent top bar based on type */}
          <div
            className={cn(
              "absolute top-0 left-0 right-0 h-px rounded-t-lg",
              isCredit
                ? "bg-gradient-to-r from-transparent via-primary/50 to-transparent"
                : "bg-gradient-to-r from-transparent via-positive/50 to-transparent",
            )}
          />

          <DialogHeader className="pb-2">
            <DialogTitle className="text-base font-bold">
              {isEditing ? "Edit Transaction" : "New Transaction"}
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              {isEditing
                ? "Update the transaction details below"
                : customerId
                  ? "Record a payment or receipt for this customer"
                  : "Choose a customer, then record what happened"}
            </DialogDescription>
          </DialogHeader>

          {/* The schema owns the messaging, so the browser must not block the
              submit with its own step/min tooltips. */}
          <form noValidate onSubmit={(event) => form.handleSubmit(handleSubmit)(event)} className="space-y-5 pt-1">
            <fieldset disabled={loading || uncertain} className="min-w-0 space-y-4">
              {/* Quick entry from the dashboard has no customer in context. */}
              {!customerId ? (
                <div className="space-y-2">
                  <Label
                    htmlFor="quick-customer"
                    className="text-xs font-semibold text-muted-foreground uppercase tracking-wider"
                  >
                    Customer
                  </Label>
                  <select
                    id="quick-customer"
                    value={selectedCustomerId}
                    onChange={(event) => {
                      setSelectedCustomerId(event.target.value);
                      setSubmitError(null);
                    }}
                    className="h-11 w-full rounded-lg border border-border/60 bg-muted/20 px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <option value="">Select a customer</option>
                    {(customers ?? []).map((customer) => (
                      <option key={customer.id} value={customer.id}>
                        {customer.phone} · {customer.name}
                      </option>
                    ))}
                  </select>
                  {isError && (
                    <Button type="button" variant="outline" onClick={() => refetch()}>
                      Customers unavailable · Retry
                    </Button>
                  )}
                </div>
              ) : null}

              {selected && (
                <p aria-live="polite" className="text-sm font-semibold break-all">
                  {selected.name} · {selected.phone}
                </p>
              )}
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
                        <Icon className="size-4 shrink-0" aria-hidden="true" />
                        {credit ? "You Gave (Udhar)" : "You Got (Payment)"}
                      </label>
                    );
                  })}
                </div>
              </fieldset>

              {/* Amount */}
              <div className="space-y-2">
                <Label
                  htmlFor="amount"
                  className="text-xs font-semibold text-muted-foreground uppercase tracking-wider"
                >
                  Amount
                </Label>
                <div className="relative">
                  <div className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 rounded-md bg-muted flex items-center justify-center">
                    <IndianRupee className="w-3 h-3 text-muted-foreground" aria-hidden="true" />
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
                      "pl-10 h-11 text-base font-semibold bg-muted/20 border-border/50 focus:border-primary/50 focus:bg-background transition-all tabular-nums",
                      !isCredit && amount > 0 ? "text-positive" : "",
                      amountError && "border-destructive",
                    )}
                  />
                </div>
                <FormError name="amount" />
              </div>

              {/* Payment method */}
              <fieldset className="space-y-2">
                <legend className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  Payment method{" "}
                  <span className="normal-case font-normal text-muted-foreground">(optional)</span>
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
                  <span className="normal-case font-normal text-muted-foreground">(optional)</span>
                </Label>
                <Input
                  id="tx-note"
                  placeholder="e.g. Monthly rent, Product sale…"
                  {...form.register("note")}
                  className="h-10 bg-muted/20 border-border/50 focus:border-primary/50 focus:bg-background transition-all text-sm"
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
            <DialogFooter className="gap-2 pt-2">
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
                  "sm:flex-1 min-h-11 font-bold transition-all",
                  isCredit
                    ? "bg-gradient-to-r from-brand-fill to-brand-deep text-primary-foreground hover:opacity-90"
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
        </DialogContent>
      </Dialog>
    </FormProvider>
  );
}
