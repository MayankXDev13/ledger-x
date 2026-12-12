import { useRef } from "react";
import { Input } from "@/components/ui/input";
import { Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";

interface CustomerSearchProps {
  value: string;
  onChange: (value: string) => void;
}

export function CustomerSearch({ value, onChange }: CustomerSearchProps) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="relative">
      <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
      <Input
        ref={input}
        id="customer-search"
        placeholder="Search by name or phone…"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="pl-10 pr-11 h-11 bg-card border-border focus:border-primary"
        aria-label="Search customers"
      />
      {value && (
        <Button
          variant="ghost"
          size="icon"
          className="absolute right-0 top-1/2 -translate-y-1/2 size-11 text-muted-foreground hover:text-foreground"
          onClick={() => {
            onChange("");
            input.current?.focus();
          }}
          aria-label="Clear search"
        >
          <X className="w-3.5 h-3.5" />
        </Button>
      )}
    </div>
  );
}
