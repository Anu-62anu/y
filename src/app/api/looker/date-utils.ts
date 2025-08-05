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

export function processDateFilters(
  selectedFilterDimensions: string[],
  filtersFromRequest: Record<string, string>,
  filterNameMap: Record<string, string>
): Record<string, string> {
  const processedFilters: Record<string, string> = {};

  for (const dimension of selectedFilterDimensions) {
    const title = filterNameMap[dimension] || dimension;
    let value = filtersFromRequest[title] || '';
    
    // Check if this is a date field
    const isDateField = dimension.toLowerCase().includes('date') ||
                       dimension.toLowerCase().includes('time') ||
                       dimension === 'base_explore.po_date';
    
    if (isDateField && value) {
      // Handle slider index values (0, 1, 2, 3, 4)
      if (/^\d+$/.test(value) && parseInt(value) >= 0 && parseInt(value) <= 4) {
        value = getRelativeDateFromIndex(value);
      }
      
      // Convert relative date to actual date range if it's not already in date format
      if (!value.includes('to') && !value.match(/\d{4}-\d{2}-\d{2}/)) {
        value = convertRelativeDateToFilter(value);
      }
    }
    
    if (value !== '') {
      processedFilters[dimension] = value;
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
