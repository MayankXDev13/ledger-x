import { Button } from "@/components/ui/button";
import { Plus, Users } from "lucide-react";

interface CustomersHeaderProps {
  total?: number;
  shown: number;
  onAdd: () => void;
}

export function CustomersHeader({ total, shown, onAdd }: CustomersHeaderProps) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div className="flex items-center gap-3">
        <div className="w-9 h-9 rounded-lg bg-primary flex items-center justify-center">
          <Users className="w-4 h-4 text-primary-foreground" aria-hidden="true" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-foreground tracking-tight">Customers</h1>
          <p role="status" className="text-sm text-muted-foreground tabular-nums">
            {total !== undefined && (
              <>
                {shown !== total && `${shown} of `}
                {total} {total === 1 ? "customer" : "customers"}
              </>
            )}
          </p>
        </div>
      </div>

      {!!total && (
        <Button
          onClick={onAdd}
          id="add-customer-btn"
          className="hidden lg:inline-flex gap-2 font-semibold h-11"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          Add Customer
        </Button>
      )}
    </div>
  );
}
