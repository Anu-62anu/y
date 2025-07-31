import { DashboardFilter, FilterWithValues, FilterValueMap, DateRangeCount } from './types';

export function buildNameToDimensionMap(defaultFilters: any[], defaultColumns: string[]) {
  const nameToDimensionMap: Record<string, string> = {};
  
  defaultFilters.forEach((filter) => {
    if (filter.title && filter.dimension) {
      nameToDimensionMap[filter.title] = filter.dimension;
    }
  });
  
  defaultColumns.forEach((col) => {
    if (!Object.values(nameToDimensionMap).includes(col)) {
      nameToDimensionMap[col] = col;
    }
  });
  
  return nameToDimensionMap;
}

export function buildDimensionToNameMap(nameToDimensionMap: Record<string, string>): Record<string, string> {
  return Object.entries(nameToDimensionMap).reduce((acc, [name, dimension]) => {
    acc[dimension] = name;
    return acc;
  }, {} as Record<string, string>);
}

export function getDefaultFilterValues(dashboardFilters: DashboardFilter[]): Record<string, string> {
  const defaults: Record<string, string> = {};
  dashboardFilters.forEach((filter) => {
    if (filter.default_value && filter.dimension) {
      defaults[filter.dimension] = filter.default_value;
    }
  });
  return defaults;
}

export function buildFiltersWithValues(
  defaultFilters: DashboardFilter[],
  dimensionValuesMap: FilterValueMap[],
  dateRangeCountsMap: DateRangeCount[]
): FilterWithValues[] {
  return defaultFilters.map((filter) => {
    const valueMatch = dimensionValuesMap.find((d) => d.dimension === filter.dimension);
    const countMatch = dateRangeCountsMap.find((d) => d.dimension === filter.dimension);
    return {
      ...filter,
      values: valueMatch?.values || [],
      ...(countMatch?.counts && { counts: countMatch.counts }),
    };
  });
}

export function processFilters(
  selectedFilterDimensions: string[],
  filtersFromRequest: Record<string, string>,
  filterNameMap: Record<string, string>,
  nameToDimensionMap: Record<string, string>
): Record<string, string> {
  const cleanedFilters: Record<string, string> = {};

  // Process selected filter dimensions
  for (const dimension of selectedFilterDimensions) {
    const title = filterNameMap[dimension] || dimension;
    let value = filtersFromRequest[title] || '';

    if (value !== '') {
      cleanedFilters[dimension] = value;
    }
  }

  // Process remaining filters from request
  for (const [key, value] of Object.entries(filtersFromRequest)) {
    if (nameToDimensionMap[key]) {
      const dimension = nameToDimensionMap[key];
      if (!cleanedFilters[dimension]) {
        cleanedFilters[dimension] = value;
      }
    } else {
      console.log(`No mapping found for filter: ${key}`);
    }
  }

  return cleanedFilters;
}

export function buildFilterParamsMap(
  finalFilters: Record<string, string>,
  dimensionToNameMap: Record<string, string>,
  chatStatus: boolean
): Record<string, string> {
  const filterParamsMap: Record<string, string> = {};
  
  for (const [dimension, value] of Object.entries(finalFilters)) {
    const filterName = dimensionToNameMap[dimension] || dimension;
    if (value) {
      if (chatStatus && dimension === 'base_explore.dept_id_descr') {
        filterParamsMap[filterName] = `%${value}%`;
      } else {
        filterParamsMap[filterName] = value;
      }
    } else {
      filterParamsMap[filterName] = "";
    }
  }
  
  return filterParamsMap;
}

export function buildQueryParams(filterParamsMap: Record<string, string>): string {
  const filterParams = Object.keys(filterParamsMap).length > 0
    ? `${new URLSearchParams(filterParamsMap).toString().replace(/%2B/g, '+')}`
    : '';
  return filterParams ? `?${filterParams}` : '';
}
