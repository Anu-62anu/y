// common/filter-utils.ts

export interface DashboardFilter {
  name: string;
  title: string;
  type: string;
  dimension: string | undefined;
  allow_multiple_values: boolean;
  required: boolean;
}

export interface FilterValueMap {
  dimension: string;
  values: string[];
}

export interface ParsedParams {
  apply_filters_status: boolean;
  filters: Record<string, string>;
}

export function buildNameToDimensionMap(defaultFilters: any[], defaultColumns: string[]) {
  const nameToDimensionMap: Record<string, string> = {};

  // Map filter titles to their Looker dimensions
  defaultFilters.forEach((filter) => {
    if (filter.title && filter.dimension) {
      nameToDimensionMap[filter.title] = filter.dimension;
    }
  });

  // Add columns that are not yet in the map as col → col
  defaultColumns.forEach((col) => {
    if (!Object.values(nameToDimensionMap).includes(col)) {
      nameToDimensionMap[col] = col;
    }
  });

  return nameToDimensionMap;
}

export function createDimensionToNameMap(nameToDimensionMap: Record<string, string>): Record<string, string> {
  return Object.entries(nameToDimensionMap).reduce((acc, [name, dimension]) => {
    acc[dimension] = name;
    return acc;
  }, {} as Record<string, string>);
}

export function getDefaultFilterValues(dashboardFilters: any[]) {
  const defaults: Record<string, string> = {};
  dashboardFilters.forEach((filter) => {
    if (filter.default_value && filter.dimension) {
      defaults[filter.dimension] = filter.default_value;
    }
  });
  return defaults;
}

export function processCleanedFilters(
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

  // Process name to dimension mapping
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

export function buildFinalFilters(
  defaultFilterValues: Record<string, string>,
  cleanedFilters: Record<string, string>,
  parsedParams?: ParsedParams
): Record<string, string> {
  let finalFilters = {
    ...defaultFilterValues,
    ...cleanedFilters
  };

  if (
    parsedParams &&
    parsedParams.apply_filters_status &&
    parsedParams.filters &&
    Object.keys(parsedParams.filters).length > 0
  ) {
    finalFilters = {
      ...defaultFilterValues,
      ...cleanedFilters,
      ...parsedParams.filters,
    };
  }

  return finalFilters;
}

export function buildFilterParamsMap(
  finalFilters: Record<string, string>,
  dimensionToNameMap: Record<string, string>,
  chatStatus: boolean = false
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

export function buildEmbedUrl(
  baseUrl: string,
  dashboardId: string,
  filterParamsMap: Record<string, string>
): string {
  const filterParams = Object.keys(filterParamsMap).length > 0
    ? `${new URLSearchParams(filterParamsMap).toString().replace(/%2B/g, '+')}`
    : '';
  
  const queryParams = filterParams ? `?${filterParams}` : '';
  return `${baseUrl}/embed/dashboards/${dashboardId}${queryParams}`;
}
