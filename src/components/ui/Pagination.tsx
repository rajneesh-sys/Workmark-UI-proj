import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "./Button";

interface PaginationProps {
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}

export function Pagination({
  page,
  totalPages,
  onPageChange,
}: PaginationProps) {
  const safeTotal = Math.max(totalPages, 1);
  return (
    <nav className="pagination" aria-label="Pagination">
      <span className="pagination__summary">
        Page {page + 1} of {safeTotal}
      </span>
      <div className="pagination__actions">
        <Button
          type="button"
          size="sm"
          variant="secondary"
          aria-label="Previous page"
          disabled={page <= 0}
          onClick={() => onPageChange(Math.max(0, page - 1))}
        >
          <ChevronLeft size={16} aria-hidden="true" />
          Previous
        </Button>
        <Button
          type="button"
          size="sm"
          variant="secondary"
          aria-label="Next page"
          disabled={page >= safeTotal - 1}
          onClick={() => onPageChange(Math.min(safeTotal - 1, page + 1))}
        >
          Next
          <ChevronRight size={16} aria-hidden="true" />
        </Button>
      </div>
    </nav>
  );
}
