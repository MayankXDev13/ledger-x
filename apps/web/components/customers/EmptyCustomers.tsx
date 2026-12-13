import { SearchX, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";

interface EmptyCustomersProps {
  filtered: boolean;
  onReset: () => void;
  onAdd: () => void;
}

export function EmptyCustomers({ filtered, onReset, onAdd }: EmptyCustomersProps) {
  const Icon = filtered ? SearchX : UserPlus;
  return (
    <div className="flex flex-col items-center py-12 text-center">
      <Icon className="mb-4 size-8 text-muted-foreground" aria-hidden="true" />
      <h2 className="text-lg font-bold">
        {filtered ? "No matching customers" : "No customers yet"}
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        {filtered
          ? "Try another name, phone number or balance filter."
          : "Add a customer to start recording credits and payments."}
      </p>
      <Button
        className="mt-5 min-h-11"
        id={filtered ? undefined : "add-first-customer"}
        variant={filtered ? "outline" : "default"}
        onClick={filtered ? onReset : onAdd}
      >
        {filtered ? "Show all customers" : "Add your first customer"}
      </Button>
    </div>
  );
}
