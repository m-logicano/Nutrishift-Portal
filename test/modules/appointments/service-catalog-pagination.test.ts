import { describe, it, expect } from 'vitest';
import {
  paginateCatalogServices,
  SERVICES_PER_PAGE,
  COLLAPSED_ROWS_LIMIT,
} from '@/modules/appointments/domain/service-catalog-pagination';

describe('paginateCatalogServices', () => {
  const createMockServices = (count: number) =>
    Array.from({ length: count }, (_, i) => ({
      id: `service-${i + 1}`,
      item_name: `Service ${i + 1}`,
    }));

  it('handles empty services array gracefully', () => {
    const result = paginateCatalogServices({
      items: [],
      currentPage: 1,
    });

    expect(result.totalItems).toBe(0);
    expect(result.totalPages).toBe(1);
    expect(result.currentPage).toBe(1);
    expect(result.displayedItems).toHaveLength(0);
    expect(result.hasMoreThanTwoRows).toBe(false);
    expect(result.remainingOnPage).toBe(0);
    expect(result.hasPagination).toBe(false);
  });

  it('does not clamp or show expand button when services count is 6 or fewer (fits in 2 rows)', () => {
    const items = createMockServices(5);
    const result = paginateCatalogServices({
      items,
      currentPage: 1,
      isExpanded: false,
    });

    expect(result.totalItems).toBe(5);
    expect(result.totalPages).toBe(1);
    expect(result.displayedItems).toHaveLength(5);
    expect(result.hasMoreThanTwoRows).toBe(false);
    expect(result.remainingOnPage).toBe(0);
    expect(result.hasPagination).toBe(false);
  });

  it('clamps to 2 rows (6 items) when services count is between 7 and 12 and not expanded', () => {
    const items = createMockServices(9);
    const result = paginateCatalogServices({
      items,
      currentPage: 1,
      isExpanded: false,
    });

    expect(result.totalItems).toBe(9);
    expect(result.totalPages).toBe(1);
    expect(result.displayedItems).toHaveLength(COLLAPSED_ROWS_LIMIT);
    expect(result.hasMoreThanTwoRows).toBe(true);
    expect(result.remainingOnPage).toBe(3);
    expect(result.hasPagination).toBe(false);
  });

  it('shows all 12 items on current page when expanded is true', () => {
    const items = createMockServices(12);
    const result = paginateCatalogServices({
      items,
      currentPage: 1,
      isExpanded: true,
    });

    expect(result.totalItems).toBe(12);
    expect(result.displayedItems).toHaveLength(12);
    expect(result.hasMoreThanTwoRows).toBe(true);
    expect(result.remainingOnPage).toBe(0);
    expect(result.hasPagination).toBe(false);
  });

  it('activates pagination when total services count exceeds 12', () => {
    const items = createMockServices(25);
    const page1 = paginateCatalogServices({
      items,
      currentPage: 1,
      isExpanded: false,
    });

    expect(page1.totalItems).toBe(25);
    expect(page1.totalPages).toBe(3); // 12 + 12 + 1 = 25 -> 3 pages
    expect(page1.hasPagination).toBe(true);
    expect(page1.pageItems).toHaveLength(SERVICES_PER_PAGE);
    expect(page1.displayedItems).toHaveLength(COLLAPSED_ROWS_LIMIT);
    expect(page1.remainingOnPage).toBe(6);

    // Page 2 expanded
    const page2 = paginateCatalogServices({
      items,
      currentPage: 2,
      isExpanded: true,
    });
    expect(page2.currentPage).toBe(2);
    expect(page2.pageItems).toHaveLength(SERVICES_PER_PAGE);
    expect(page2.displayedItems).toHaveLength(SERVICES_PER_PAGE);
    expect(page2.displayedItems[0].id).toBe('service-13');

    // Page 3 (last page with remaining 1 item)
    const page3 = paginateCatalogServices({
      items,
      currentPage: 3,
      isExpanded: false,
    });
    expect(page3.currentPage).toBe(3);
    expect(page3.pageItems).toHaveLength(1);
    expect(page3.displayedItems).toHaveLength(1);
    expect(page3.hasMoreThanTwoRows).toBe(false);
    expect(page3.remainingOnPage).toBe(0);
  });

  it('clamps invalid current page boundaries safely', () => {
    const items = createMockServices(15);
    const resultUnderflow = paginateCatalogServices({
      items,
      currentPage: -5,
    });
    expect(resultUnderflow.currentPage).toBe(1);

    const resultOverflow = paginateCatalogServices({
      items,
      currentPage: 999,
    });
    expect(resultOverflow.currentPage).toBe(2);
  });
});
