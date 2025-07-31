import { NextResponse } from 'next/server';
import { FilterWithValues } from './types';

export function buildEmbedUrl(currentDashboardId: string, queryParams: string): string {
  return `${process.env.LOOKER_EMBED_BASE_URL}/embed/dashboards/${currentDashboardId}${queryParams}`;
}

export function buildDateFilterCounts(filtersWithValues: FilterWithValues[]): Record<string, Record<string, number>> {
  return filtersWithValues.reduce((acc, filter) => {
    if (filter.counts) acc[filter.dimension!] = filter.counts;
    return acc;
  }, {} as Record<string, Record<string, number>>);
}

export function buildSuccessResponse(
  embedUrl: string,
  filtersWithValues: FilterWithValues[],
  currentDashboardId: string,
  dashboardListForUI: Array<{ id: string; title: string }>,
  default_columns: string[],
  nameToDimensionMap: Record<string, string>
) {
  return NextResponse.json({
    embedUrl,
    filters: filtersWithValues || {},
    dashboardId: currentDashboardId,
    dashboardList: dashboardListForUI,
    default_columns: default_columns || [],
    date_filter_counts: buildDateFilterCounts(filtersWithValues),
    filterNameMap: nameToDimensionMap,
  }, { status: 200 });
}

export function buildErrorResponse(error: any) {
  console.error("Error:", error);
  return NextResponse.json({ error: error.message }, { status: 500 });
}
