/**
 * Service Catalog Pagination & Row Clamping Domain Calculator
 *
 * Enforces:
 * 1. 2 rows display limit by default (6 items in standard 3-column layout)
 * 2. Expansion toggle to reveal remaining items on the current page
 * 3. Pagination whenever total filtered services exceed 12 items
 */

export const SERVICES_PER_PAGE = 12;
export const COLLAPSED_ROWS_LIMIT = 6; // 3 columns * 2 rows = 6 cards

export interface PaginateServicesOptions<T> {
  items: T[];
  currentPage: number;
  pageSize?: number;
  collapsedLimit?: number;
  isExpanded?: boolean;
}

export interface PaginatedServicesResult<T> {
  totalPages: number;
  currentPage: number;
  totalItems: number;
  pageItems: T[];
  displayedItems: T[];
  hasMoreThanTwoRows: boolean;
  remainingOnPage: number;
  hasPagination: boolean;
}

export function paginateCatalogServices<T>(
  options: PaginateServicesOptions<T>
): PaginatedServicesResult<T> {
  const pageSize = options.pageSize && options.pageSize > 0 ? options.pageSize : SERVICES_PER_PAGE;
  const collapsedLimit =
    options.collapsedLimit && options.collapsedLimit > 0
      ? options.collapsedLimit
      : COLLAPSED_ROWS_LIMIT;
  const totalItems = options.items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const currentPage = Math.min(Math.max(1, options.currentPage), totalPages);

  const startIndex = (currentPage - 1) * pageSize;
  const pageItems = options.items.slice(startIndex, startIndex + pageSize);

  const hasMoreThanTwoRows = pageItems.length > collapsedLimit;
  const displayedItems =
    !options.isExpanded && hasMoreThanTwoRows
      ? pageItems.slice(0, collapsedLimit)
      : pageItems;

  const remainingOnPage = Math.max(0, pageItems.length - displayedItems.length);
  const hasPagination = totalItems > pageSize;

  return {
    totalPages,
    currentPage,
    totalItems,
    pageItems,
    displayedItems,
    hasMoreThanTwoRows,
    remainingOnPage,
    hasPagination,
  };
}
