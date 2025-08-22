"use client";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import "./styling.css";

interface FilterSectionProps {
  IS_EMBED: boolean;
  filters: Record<string, string>;
  setFilters: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  defaultFilters: any[];
  selectedFilterColumns: string[];
  searchInputs: Record<string, string>;
  setSearchInputs: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  selectedFilterValues: Record<string, string[]>;
  setSelectedFilterValues: React.Dispatch<React.SetStateAction<Record<string, string[]>>>;
  applyFilters: () => void;
  saveDefaultFilters: () => void;
  dateRangeStatus: Record<string, boolean>;
  setDateRangeStatus: React.Dispatch<React.SetStateAction<Record<string, boolean>>>;
  chartViewStatus: Record<string, boolean>;
  setChartViewStatus: React.Dispatch<React.SetStateAction<Record<string, boolean>>>;
  sliderValues: Record<string, number>;
  setSliderValues: React.Dispatch<React.SetStateAction<Record<string, number>>>;
  filterSummary: { title: string; value: string }[];
  filterColumnOrder: string[];
  selectedMeasure: string;
}

// Environment variable for total amount measure
const SPEND_MEASURE = process.env.NEXT_PUBLIC_SPEND_MEASURE?.split(',') || [];

// Helper function to format filter values based on selected measure
const formatFilterValue = (value: string, count: number, selectedMeasure: string): string => {
  console.log("selectedMeasure is", selectedMeasure);
  const trimmedValue = value.split(" (")[0];
 
  if (SPEND_MEASURE.includes(selectedMeasure)) {
    const formattedCount = count.toLocaleString('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
    return `${trimmedValue} (${formattedCount})`;
  }
 
  return `${trimmedValue} (${count.toLocaleString()})`;
};

// Custom tooltip component for charts
const CustomTooltip = ({ active, payload, label, selectedMeasure }: any) => {
  if (active && payload && payload.length) {
    const value = payload[0].value;
    const formattedValue = SPEND_MEASURE.includes(selectedMeasure)
      ? `$${value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
      : value.toLocaleString();
    
    return (
      <div className="bg-white p-2 border border-gray-300 rounded shadow">
        <p className="font-medium">{label}</p>
        <p className="text-blue-600">{`Count: ${formattedValue}`}</p>
      </div>
    );
  }
  return null;
};

export default function FilterSection({
  IS_EMBED,
  filters,
  setFilters,
  defaultFilters,
  selectedFilterColumns,
  searchInputs,
  setSearchInputs,
  selectedFilterValues,
  setSelectedFilterValues,
  applyFilters,
  saveDefaultFilters,
  dateRangeStatus,
  setDateRangeStatus,
  chartViewStatus,
  setChartViewStatus,
  sliderValues,
  setSliderValues,
  filterSummary,
  selectedMeasure,
  filterColumnOrder,
}: FilterSectionProps) {

  // Handle filter value change
  const handleFilterValueChange = (filterName: string, value: string, isChecked: boolean) => {
    setSelectedFilterValues((prev) => {
      const currentValues = prev[filterName] || [];
      const filter = defaultFilters.find((f) => f.name === filterName);
      const isDateField = filter?.title.toLowerCase().includes("date");
      const isRangeMode = dateRangeStatus[filter?.dimension || ""];

      let updatedValues: string[];
      if (isDateField && isRangeMode) {
        updatedValues = isChecked ? [value] : [];
        const rangeOptions = [
          "last 1 month",
          "last 4 months",
          "last 1 year",
          "last 2 years",
          "last 5 years",
        ];
        const index = rangeOptions.indexOf(value);
        if (index !== -1) {
          setSliderValues((prev) => ({
            ...prev,
            [filterName]: index * 20,
          }));
        }
      } else {
        updatedValues = isChecked
          ? [...currentValues, value]
          : currentValues.filter((v) => v !== value);
      }

      const updatedFilterValues = { ...prev, [filterName]: updatedValues };
      setFilters((prevFilters) => ({
        ...prevFilters,
        [filterName]: updatedValues.length > 0 ? updatedValues.join(", ") : "",
      }));
      return updatedFilterValues;
    });
  };

  // Handle slider change for date range mode
  const handleSliderChange = (filterName: string, value: number) => {
    const filter = defaultFilters.find((f) => f.name === filterName);
    if (!filter || !dateRangeStatus[filter.dimension]) return;

    const rangeOptions = [
      "last 1 month",
      "last 4 months",
      "last 1 year",
      "last 2 years",
      "last 5 years",
    ];
    const selectedIndex = Math.floor(value / 20);
    const selectedRange = rangeOptions[Math.min(selectedIndex, rangeOptions.length - 1)];

    handleFilterValueChange(filterName, selectedRange, true);
  };

  // Handle search input changes
  const handleSearchInputChange = (filterName: string, value: string) => {
    setSearchInputs((prev) => ({
      ...prev,
      [filterName]: value,
    }));
  };

  // Toggle date range mode per column
  const toggleDateRangeMode = (col: string) => {
    setDateRangeStatus((prev) => ({
      ...prev,
      [col]: !prev[col],
    }));
  };


  // Date Range Options
  const dateRangeOptions = [
    "last 1 month",
    "last 4 months",
    "last 1 year",
    "last 2 years",
    "last 5 years",
  ];

  return (
    <div className="filter-container">
      {/* Sticky Summary Bar */}
      <div className="filter-summary-sticky">
        {filterSummary.length > 0 ? (
          <div className="summary-container">
            {filterSummary.map((item, index) => (
              <div key={index} className="summary-item">
                <span className="summary-label">{item.title}:</span> {item.value}
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-gray-500">No filters applied.</p>
        )}
      </div>

      {/* Fixed Action Buttons */}
      <div className="filter-actions-sticky">
        <div className="flex space-x-2">
          <button
            onClick={applyFilters}
            className="button button-primary button-wide"
          >
            Apply Filters
          </button>
          <button
            onClick={saveDefaultFilters}
            className="button button-primary button-wide"
          >
            Save Default
          </button>
        </div>
      </div>

      {/* Scrollable Filter Content */}
      <div className="filter-scroll-container">
        {defaultFilters &&
          filterColumnOrder  // Use the ordered array instead
            .filter((dimension: any) => selectedFilterColumns.includes(dimension))
            .map((dimension: any) => {
              const filter = defaultFilters.find(f => f.dimension === dimension);
              if (!filter) return null;
              const isDateField = filter.title.toLowerCase().includes("date");
              const isRangeMode = dateRangeStatus[filter.dimension] || false;
              const selectedValues = selectedFilterValues[filter.name] || [];
              const filterCounts = filter.counts || {};
              const filterValues = filter.values || [];
              
              // Get search term for this specific filter
              const searchTerm = searchInputs[filter.name] || "";

              return (
                <div key={filter.name} className="filter-section">
                  <label className="flex items-center mb-2">
                    <span>{filter.title}</span>
                    {isDateField && (
                      <>
                        <input
                          type="checkbox"
                          checked={isRangeMode}
                          onChange={() => toggleDateRangeMode(filter.dimension)}
                          className="w-4 h-4 ml-2"
                        />
                        <span className="text-xs ml-1">Range</span>
                        <button
                          onClick={() =>
                            setChartViewStatus((prev) => ({
                              ...prev,
                              [filter.dimension]: !prev[filter.dimension],
                            }))
                          }
                          className="text-blue-500 hover-underline ml-4"
                        >
                          {chartViewStatus[filter.dimension] ? "List" : "Chart"}
                        </button>
                      </>
                    )}
                  </label>

                  {/* ENHANCED: Universal search bar for ALL filters */}
                  <div className="flex items-center space-x-2 mb-2">
                    <input
                      type="text"
                      placeholder={`Search ${filter.title.toLowerCase()}...`}
                      value={searchTerm}
                      onChange={(e) => handleSearchInputChange(filter.name, e.target.value)}
                      className="filter-input flex-1"
                    />
                    {selectedValues.length > 0 && (
                      <button
                        onClick={() => {
                          setSelectedFilterValues((prev) => ({
                            ...prev,
                            [filter.name]: [],
                          }));
                          setFilters((prevFilters) => ({
                            ...prevFilters,
                            [filter.name]: "",
                          }));
                        }}
                        className="button button-danger button-small"
                      >
                        Clear
                      </button>
                    )}
                  </div>

                  <div className="mt-2 text-sm text-gray-600">
                    Selected: {filters[filter.name] || "None"}
                  </div>

                  <div className="filter-values">
                    {isDateField && (
                      <>
                        {/* Date Text View with Search */}
                        {!isRangeMode && !chartViewStatus[filter.dimension!] && filterValues.length > 0 && (
                          <div>
                            {filterValues
                              .filter((value: string) => {
                                const [label] = value.split(" (");
                                return label.toLowerCase().includes(searchTerm.toLowerCase());
                              })
                              .map((value: string, index: number) => {
                                const [trimmedValue, countStr] = value.split(" (");
                                const count = countStr ? parseFloat(countStr.replace(")", "").replace(/,/g, "")) : 0;
                                const formattedValue = formatFilterValue(value, count, selectedMeasure);
                                
                                return (
                                  <label key={index} className="filter-value-item">
                                    <input
                                      type="checkbox"
                                      checked={selectedValues.includes(trimmedValue)}
                                      onChange={(e) =>
                                        handleFilterValueChange(filter.name, trimmedValue, e.target.checked)
                                      }
                                      className="w-4 h-4"
                                    />
                                    <span>{formattedValue}</span>
                                  </label>
                                );
                              })}
                            {/* No results message for date text view */}
                            {filterValues.length > 0 && 
                             filterValues.filter((value: string) => {
                               const [label] = value.split(" (");
                               return label.toLowerCase().includes(searchTerm.toLowerCase());
                             }).length === 0 && searchTerm && (
                              <p className="text-sm text-gray-500 p-2">No results found for "{searchTerm}"</p>
                            )}
                          </div>
                        )}

                        {/* Date Chart View with Search */}
                        {!isRangeMode && chartViewStatus[filter.dimension] && (
                          <ResponsiveContainer width="90%" height={160}>
                            <BarChart
                              data={filterValues
                                .filter((value: string) => {
                                  const [label] = value.split(" (");
                                  return label.toLowerCase().includes(searchTerm.toLowerCase());
                                })
                                .map((value: string) => {
                                  const [label, countStr] = value.split(" (");
                                  const count = countStr ? parseFloat(countStr.replace(")", "").replace(/,/g, "")) : 0;
                                  return { name: label, count };
                                })}
                            >
                              <XAxis dataKey="name" angle={-30} textAnchor="end" height={60} />
                              <YAxis />
                              <Tooltip content={<CustomTooltip selectedMeasure={selectedMeasure} />} />
                              <Bar dataKey="count" fill="#82ca9d">
                                {filterValues
                                  .filter((value: string) => {
                                    const [label] = value.split(" (");
                                    return label.toLowerCase().includes(searchTerm.toLowerCase());
                                  })
                                  .map((value: string, index: number) => {
                                    const [label] = value.split(" (");
                                    const isSelected = selectedValues.includes(label);
                                    return (
                                      <Cell
                                        key={`cell-${index}`}
                                        cursor="pointer"
                                        fill={isSelected ? "#2b6cb0" : "#82ca9d"}
                                        onClick={() => handleFilterValueChange(filter.name, label, !isSelected)}
                                      />
                                    );
                                  })}
                              </Bar>
                            </BarChart>
                          </ResponsiveContainer>
                        )}

                        {/* Range List View with Search */}
                        {isRangeMode && !chartViewStatus[filter.dimension] && (
                          <div className="slider-container">
                            <input
                              type="range"
                              min="0"
                              max="100"
                              step="20"
                              value={sliderValues[filter.name] || 0}
                              onChange={(e) => handleSliderChange(filter.name, parseInt(e.target.value))}
                              className="slider"
                            />
                            <div className="slider-labels">
                              <span>1M</span>
                              <span>4M</span>
                              <span>1Y</span>
                              <span>2Y</span>
                              <span>5Y</span>
                            </div>
                            {dateRangeOptions
                              .filter((rangeOption) => 
                                rangeOption.toLowerCase().includes(searchTerm.toLowerCase())
                              )
                              .map((rangeOption) => {
                                const count = filterCounts[rangeOption] || 0;
                                const formattedCount = SPEND_MEASURE.includes(selectedMeasure) 
                                  ? count.toLocaleString('en-US', {style: 'currency',currency: 'USD',minimumFractionDigits: 2,maximumFractionDigits: 2})
                                  : count.toLocaleString();
                                
                                return (
                                  <label key={rangeOption} className="filter-value-item">
                                    <input
                                      type="radio"
                                      name={`date-range-${filter.name}`}
                                      checked={selectedValues.includes(rangeOption)}
                                      onChange={(e) =>
                                        handleFilterValueChange(filter.name, rangeOption, e.target.checked)
                                      }
                                      className="w-4 h-4"
                                    />
                                    <span>
                                      {rangeOption} ({formattedCount})
                                    </span>
                                  </label>
                                );
                              })}
                            {/* No results message for date range */}
                            {dateRangeOptions.filter((rangeOption) => 
                              rangeOption.toLowerCase().includes(searchTerm.toLowerCase())
                            ).length === 0 && searchTerm && (
                              <p className="text-sm text-gray-500 p-2">No results found for "{searchTerm}"</p>
                            )}
                          </div>
                        )}

                        {/* Range Chart View with Search */}
                        {isRangeMode && chartViewStatus[filter.dimension] && (
                          <ResponsiveContainer width="90%" height={220}>
                            <BarChart
                              data={dateRangeOptions
                                .filter((rangeOption) => 
                                  rangeOption.toLowerCase().includes(searchTerm.toLowerCase())
                                )
                                .map((rangeOption) => {
                                  const count = filterCounts[rangeOption] || 0;
                                  return { name: rangeOption, count };
                                })}
                              margin={{ top: 10, right: 10, bottom: 60, left: 40 }}
                            >
                              <XAxis dataKey="name" angle={-30} textAnchor="end" height={60} />
                              <YAxis />
                              <Tooltip content={<CustomTooltip selectedMeasure={selectedMeasure} />} />
                              <Bar dataKey="count" fill="#82ca9d" minPointSize={7}>
                                {dateRangeOptions
                                  .filter((rangeOption) => 
                                    rangeOption.toLowerCase().includes(searchTerm.toLowerCase())
                                  )
                                  .map((rangeOption, index) => {
                                    const isSelected = selectedValues.includes(rangeOption);
                                    return (
                                      <Cell
                                        key={`cell-${index}`}
                                        cursor="pointer"
                                        fill={isSelected ? "#2b6cb0" : "#82ca9d"}
                                        onClick={() => handleFilterValueChange(filter.name, rangeOption, !isSelected)}
                                      />
                                    );
                                  })}
                              </Bar>
                            </BarChart>
                          </ResponsiveContainer>
                        )}
                      </>
                    )}

                    {/* Non-date fields with Search */}
                    {!isDateField && (
                      <>
                        {filterValues.length > 0 && (
                          filterValues
                            .filter((value: string) => {
                              const [label] = value.split(" (");
                              return label.toLowerCase().includes(searchTerm.toLowerCase());
                            })
                            .map((value: string, index: number) => {
                              const [trimmedValue, countStr] = value.split(" (");
                              const count = countStr ? parseFloat(countStr.replace(")", "").replace(/,/g, "")) : 0;
                              const formattedValue = formatFilterValue(value, count, selectedMeasure);
                              
                              return (
                                <label key={index} className="filter-value-item">
                                  <input
                                    type="checkbox"
                                    checked={selectedValues.includes(trimmedValue)}
                                    onChange={(e) =>
                                      handleFilterValueChange(filter.name, trimmedValue, e.target.checked)
                                    }
                                    className="w-4 h-4"
                                  />
                                  <span>{formattedValue}</span>
                                </label>
                              );
                            })
                        )}
                        
                        {/* No results message for non-date fields */}
                        {filterValues.length > 0 && 
                         filterValues.filter((value: string) => {
                           const [label] = value.split(" (");
                           return label.toLowerCase().includes(searchTerm.toLowerCase());
                         }).length === 0 && searchTerm && (
                          <p className="text-sm text-gray-500 p-2">No results found for "{searchTerm}"</p>
                        )}
                        
                        {filterValues.length === 0 && (
                          <p className="text-sm text-gray-500">No values available</p>
                        )}
                      </>
                    )}
                  </div>
                </div>
              );
            })}
      </div>
    </div>
  );
}
