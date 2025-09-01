// common/response-builder.ts
import { NextResponse } from 'next/server';

export interface DashboardResponseData {
  embedUrl: string;
  filters: any[];
  dashboardId: string;
  dashboardList: Array<{ id: string; title: string }>;
  default_columns: string[];
  ai_summary?: string;
  date_filter_counts?: Record<string, Record<string, number>>;
  nameToDimensionMap?: Record<string, string>;
}

export function buildSuccessResponse(data: DashboardResponseData) {
  return NextResponse.json(data, { status: 200 });
}

export function buildErrorResponse(error: any) {
  console.error("Error:", error);
  return NextResponse.json({ error: error.message }, { status: 500 });
}

export function buildDashboardExperimentResponse(
  embedUrl: string,
  filters: any[],
  dashboardId: string,
  dashboardList: Array<{ id: string; title: string }>,
  default_columns: string[],
  ai_summary: string,
  date_filter_counts: Record<string, Record<string, number>>,
  nameToDimensionMap: Record<string, string>
): DashboardResponseData {
  return {
    embedUrl,
    filters,
    dashboardId,
    dashboardList,
    default_columns,
    ai_summary,
    date_filter_counts,
    nameToDimensionMap
  };
}

export function buildVouchersResponse(
  embedUrl: string,
  filters: any[],
  dashboardId: string,
  dashboardList: Array<{ id: string; title: string }>,
  default_columns: string[],
  date_filter_counts: Record<string, Record<string, number>>,
  nameToDimensionMap: Record<string, string>,
  ai_summary?: string  
): DashboardResponseData {
  return {
    embedUrl,
    filters,
    dashboardId,
    dashboardList,
    default_columns,
    date_filter_counts,
    nameToDimensionMap,
    ai_summary
  };
}
