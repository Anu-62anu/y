interface AISummaryPanelProps {
  aiSummary: string;
  aiSummaryKey: number;
  dashboardOptions: { id: string; title: string }[];
  currentDashboardId: string | null;
  defaultFilters: any[];
  selectedFilterColumns: string[];
  filters: { [key: string]: string };
  dateFilterCounts: { [key: string]: { [key: string]: number } };
}

// Helper functions for AI Summary
const extractCountFromValue = (value: string) => {
  const match = value.match(/\((\d{1,3}(?:,\d{3})*)\)$/);
  return match ? match[1] : null;
};

const getCleanValue = (value: string) => {
  return value.replace(/\s*\(\d{1,3}(?:,\d{3})*\)$/, '').trim();
};

const formatCountForDisplay = (count: number | string) => {
  if (typeof count === 'string') {
    return count;
  }
  return count.toLocaleString();
};

const isDateFilter = (filterName: string, dimension: string) => {
  return filterName.toLowerCase().includes('date') || 
         filterName.toLowerCase().includes('time') ||
         dimension?.toLowerCase().includes('date') ||
         dimension?.toLowerCase().includes('time');
};

const isRelativeDateOption = (value: string) => {
  const relativeDateOptions = ['Last 1 month', 'Last 4 months', 'Last 1 year', 'Last 2 years', 'Last 5 years'];
  return relativeDateOptions.includes(value);
};

const isPODateFilter = (filterName: string, dimension: string) => {
  return filterName.toLowerCase().includes('po') && 
         (filterName.toLowerCase().includes('date') || dimension?.toLowerCase().includes('date'));
};

export default function AISummaryPanel({
  aiSummary,
  aiSummaryKey,
  dashboardOptions,
  currentDashboardId,
  defaultFilters,
  selectedFilterColumns,
  filters,
  dateFilterCounts
}: AISummaryPanelProps) {
  
  // Helper function to get display value with count for date filters
  const getDisplayValueForDateFilter = (filterName: string, originalValue: string) => {
    const cleanValue = getCleanValue(originalValue);
    const isDateField = isDateFilter(filterName, defaultFilters.find(f => f.name === filterName)?.dimension);
    const isPODate = isPODateFilter(filterName, defaultFilters.find(f => f.name === filterName)?.dimension);
    
    if (isDateField && isRelativeDateOption(cleanValue)) {
      // Check if we have count data for this filter and value
      const filterCounts = dateFilterCounts[filterName];
      if (filterCounts && filterCounts[cleanValue] !== undefined) {
        const count = formatCountForDisplay(filterCounts[cleanValue]);
        return `${cleanValue} (${count})`;
      }
      
      // Fallback: try to extract count from original value
      const existingCount = extractCountFromValue(originalValue);
      if (existingCount) {
        return `${cleanValue} (${existingCount})`;
      }
    }
    
    return originalValue;
  };

  const filterSummary = defaultFilters
    .filter((filter) => selectedFilterColumns.includes(filter.dimension) && filters[filter.name])
    .map((filter) => ({
      title: filter.title,
      value: filters[filter.name] || "None",
    }));

  // Format AI summary to preserve line breaks and list formatting
  const formatAiSummary = (summary: string) => {
    const boldPatterns = [
      /\b(\d{1,3}(?:,\d{3})*)\b/g, // Numbers with commas
      /\b([A-Z][a-z]+(?:\s+[A-Z][a-z\.]+)+)(?=\s*\d)/g, // Proper noun phrases before numbers
    ];
    
    return summary.split('\n').map((line, index) => {
      let formattedLine = line;
      
      // Apply bold formatting to matched patterns
      boldPatterns.forEach(pattern => {
        formattedLine = formattedLine.replace(pattern, '<strong>$1</strong>');
      });
      
      // Handle bullet points and indentation
      const trimmedLine = line.trim();
      if (trimmedLine.startsWith('•') || trimmedLine.startsWith('-') || trimmedLine.startsWith('*')) {
        return (
          <li key={index} className="ml-4 mb-1" dangerouslySetInnerHTML={{ __html: formattedLine.substring(1).trim() }} />
        );
      } else if (trimmedLine.match(/^\d+\./)) {
        return (
          <li key={index} className="ml-4 mb-1 list-decimal" dangerouslySetInnerHTML={{ __html: formattedLine }} />
        );
      } else if (trimmedLine === '') {
        return <br key={index} />;
      } else {
        return (
          <p key={index} className="mb-2" dangerouslySetInnerHTML={{ __html: formattedLine }} />
        );
      }
    });
  };

  // Generate filter summary for display
  

  
  const currentDashboard = dashboardOptions.find(d => d.id === currentDashboardId);

  return (
    <div className="ai-summary-panel">
      {/* AI Summary Content - Removed duplicate toggle buttons */}
      <div className="ai-summary-content">
        {/* Dashboard Context */}
        {currentDashboard && (
          <div className="dashboard-context mb-4 p-3 bg-blue-50 rounded-lg">
            <h4 className="font-semibold text-blue-800 mb-2">Dashboard Context</h4>
            <p className="text-blue-700 text-sm">{currentDashboard.title}</p>
          </div>
        )}

        {/* Applied Filters Summary */}
        {filterSummary.length > 0 && (
          <div className="applied-filters-summary mb-4 p-3 bg-gray-50 rounded-lg">
            <h4 className="font-semibold text-gray-800 mb-2">Applied Filters</h4>
            <div className="space-y-1">
              {filterSummary.map((item, index) => (
                <div key={index} className="text-sm">
                  <span className="font-medium text-gray-700">{item.title}:</span>{' '}
                  <span className="text-gray-600">{item.value}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* AI Generated Summary */}
        <div className="ai-summary-text">
          {aiSummary ? (
            <div key={aiSummaryKey} className="prose prose-sm max-w-none">
              <h4 className="font-semibold text-gray-800 mb-3">Analysis Summary</h4>
              <div className="text-gray-700 space-y-2">
                {formatAiSummary(aiSummary)}
              </div>
            </div>
          ) : (
            <div className="text-center py-8">
              <div className="text-gray-400 mb-2">
                <svg className="w-12 h-12 mx-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
                </svg>
              </div>
              <p className="text-gray-500 text-sm">
                Apply filters and run analysis to generate AI summary
              </p>
            </div>
          )}
        </div>

        {/* Refresh Summary Button */}
        {aiSummary && (
          <div className="mt-4 pt-4 border-t border-gray-200">
            <button
              onClick={() => {
                // This would typically trigger a refresh of the AI summary
                // You might want to call a refresh function passed as prop
                console.log('Refreshing AI summary...');
              }}
              className="button button-secondary button-small w-full"
            >
              Refresh Summary
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
