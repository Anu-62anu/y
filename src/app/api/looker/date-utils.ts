// Helper function to convert slider index to relative date string
export function getRelativeDateFromIndex(index: string | number): string {
  const relativeDateOptions = [
    'Last 1 month',
    'Last 4 months',
    'Last 1 year',
    'Last 2 years',
    'Last 5 years'
  ];

  const numIndex = typeof index === 'string' ? parseInt(index) : index;
  return relativeDateOptions[numIndex] || relativeDateOptions[2]; // default to "Last 1 year"
}

// Enhanced helper function to convert relative date ranges to actual date filters
export function convertRelativeDateToFilter(relativeDate: string): string {
  const now = new Date();
  let startDate: Date;

  // Handle both direct values and slider index values
  const normalizedValue = relativeDate.toLowerCase().trim();

  switch (normalizedValue) {
    case 'last 1 month':
    case '0': // slider index 0
      startDate = new Date(now.getFullYear(), now.getMonth() - 1, now.getDate());
      break;
    case 'last 4 months':
    case '1': // slider index 1
      startDate = new Date(now.getFullYear(), now.getMonth() - 4, now.getDate());
      break;
    case 'last 1 year':
    case '2': // slider index 2
      startDate = new Date(now.getFullYear() - 1, now.getMonth(), now.getDate());
      break;
    case 'last 2 years':
    case '3': // slider index 3
      startDate = new Date(now.getFullYear() - 2, now.getMonth(), now.getDate());
      break;
    case 'last 5 years':
    case '4': // slider index 4
      startDate = new Date(now.getFullYear() - 5, now.getMonth(), now.getDate());
      break;
    default:
      return relativeDate; // Return as-is if not a relative date
  }

  // Format dates as YYYY-MM-DD
  const formatDate = (date: Date) => date.toISOString().split('T')[0];
  return `${formatDate(startDate)} to ${formatDate(now)}`;
}
// Enhanced helper function to normalize any date filter input into a valid relative option
export function normalizeRelativeDateInput(value: string | number): string {
  const input = String(value).trim().toLowerCase();

  const mapping: Record<string, string> = {
    // Handle numeric index
    '0': 'Last 1 month',
    '1': 'Last 4 months',
    '2': 'Last 1 year',
    '3': 'Last 2 years',
    '4': 'Last 5 years',

    // Handle common malformed inputs
    'last 1 month': 'Last 1 month',
    'last 4 months': 'Last 4 months',
    'last 1 year': 'Last 1 year',
    'last 2 years': 'Last 2 years',
    'last 5 years': 'Last 5 years',

    '1 month': 'Last 1 month',
    '4 months': 'Last 4 months',
    '1 year': 'Last 1 year',
    '2 years': 'Last 2 years',
    '5 years': 'Last 5 years',

    'month': 'Last 1 month',
    '4 month': 'Last 4 months',
    'year': 'Last 1 year',
  };

  return mapping[input] || 'Last 1 year'; // fallback
}

export function processDateFilters(
  selectedFilterDimensions: string[],
  filtersFromRequest: Record<string, string>,
  filterNameMap: Record<string, string>
): Record<string, string> {
  const processedFilters: Record<string, string> = {};
  const validOptions = [
    'Last 1 month',
    'Last 4 months',
    'Last 1 year',
    'Last 2 years',
    'Last 5 years'
  ];

  for (const dimension of selectedFilterDimensions) {
    const title = filterNameMap[dimension] || dimension;
    let value = filtersFromRequest[title] || '';

    const isDateField = 
      dimension.toLowerCase().includes('date') ||
      dimension.toLowerCase().includes('time') ||
      dimension ===   'base_explore.po_dt_date'; // use  config.dateField

    if (isDateField && value) {
      // Normalize the value
      const normalizedValue = normalizeRelativeDateInput(value);

      // Only allow valid options
      if (validOptions.includes(normalizedValue)) {
        processedFilters[dimension] = normalizedValue;
      } else {
        console.warn(`Invalid date filter value for ${dimension}: ${value}`);
        processedFilters[dimension] = 'Last 1 year'; // fallback
      }
    }
  }

  return processedFilters;
}
export function extractDateFilterCounts(filtersWithValues: any[]): Record<string, Record<string, number>> {
  const dateFilterCounts: Record<string, Record<string, number>> = {};
  
  for (const filter of filtersWithValues) {
    const isDateLike = filter.dimension?.toLowerCase().includes('date');
    if (isDateLike && filter.values?.length > 0) {
      const counts: Record<string, number> = {};
      for (const val of filter.values) {
        const match = val.match(/\(([\d,]+)\)$/); // match count in parentheses
        if (match) {
          const cleanLabel = val.replace(/\s*\([\d,]+\)$/, '').trim();
          counts[cleanLabel] = parseInt(match[1].replace(/,/g, ''));
        }
      }
      dateFilterCounts[filter.name] = counts;
    }
  }

  return dateFilterCounts;
}
