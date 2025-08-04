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
}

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
        // In range mode, allow only one selection (radio or slider)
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
            [filterName]: index * 20, // each step is 20
          }));
        }
      } else {
        // For most frequent dates or non-date fields, toggle selection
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
    const selectedIndex = Math.floor(value / 20); // Nearest previous value based on slider position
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

  // Date Range Options (matching backend counts keys)
  const dateRangeOptions = [
    "last 1 month",
    "last 4 months",
    "last 1 year",
    "last 2 years",
    "last 5 years",
  ];

  return (
    <>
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

      {/* Filter Inputs and Buttons */}
      <div className="mt-4">
        <div className="flex space-x-2 mb-4">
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

        {/* Filter Inputs and Multi-select Checkboxes */}
        {defaultFilters &&
          defaultFilters
            .filter((filter) => selectedFilterColumns.includes(filter.dimension))
            .map((filter) => {
              const isDateField = filter.title.toLowerCase().includes("date");
              const isRangeMode = dateRangeStatus[filter.dimension] || false;
              const selectedValues = selectedFilterValues[filter.name] || [];
              const filterCounts = filter.counts || {};
              const filterValues = filter.values || [];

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
                        <button
                          onClick={() =>
                            setChartViewStatus((prev) => ({
                              ...prev,
                              [filter.dimension]: !prev[filter.dimension],
                            }))
                          }
                          className="text-blue-500 hover-underline ml-12"
                        >
                          {chartViewStatus[filter.dimension] ? "Show List" : "Show Chart"}
                        </button>
                      </>
                    )}
                  </label>

                  <div className="flex items-center space-x-2">
                    {!isRangeMode && isDateField && (
                      <input
                        type="text"
                        placeholder={`Enter ${filter.title}`}
                        value={searchInputs[filter.name] || ""}
                        onChange={(e) => handleSearchInputChange(filter.name, e.target.value)}
                        className="filter-input"
                      />
                    )}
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
                        {/* Date Text View (Unclicked) */}
                        {!isRangeMode && !chartViewStatus[filter.dimension!] && filterValues.length > 0 && (
                          <div>
                            {filterValues
                              .filter((value: string) =>
                                value.toLowerCase().includes(searchInputs[filter.name]?.toLowerCase() || "")
                              )
                              .map((value: string, index: number) => {
                                const [trimmedValue] = value.split(" (");
                                return (
                                  <label key={index} className="filter-value-item">
                                    <input
                                      type="checkbox"
                                      checked={selectedValues.includes(trimmedValue)}
                                      onChange={(e) =>
                                        handleFilterValueChange(filter.name, trimmedValue, e.target.checked)
                                      }
                                      className="w-4 h-4"
                                      disabled={isRangeMode}
                                    />
                                    <span>{value}</span>
                                  </label>
                                );
                              })}
                          </div>
                        )}

                        {/* Date Bar Chart (Unclicked + Chart View) */}
                        {!isRangeMode && chartViewStatus[filter.dimension] && (
                          <ResponsiveContainer width="90%" height={160}>
                            <BarChart
                              data={filterValues.map((value: string) => {
                                const [label, countStr] = value.split(" (");
                                const count = countStr ? parseInt(countStr.replace(")", "")) : 0;
                                return { name: label, count };
                              })}
                            >
                              <XAxis dataKey="name" angle={-30} textAnchor="end" height={60} />
                              <YAxis />
                              <Tooltip />
                              <Bar dataKey="count" fill="#82ca9d">
                                {filterValues.map((value: string, index: number) => {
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

                        {/* Range List View */}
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
                            {dateRangeOptions.map((rangeOption) => {
                              const count = filterCounts[rangeOption] || 0;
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
                                    {rangeOption} ({count})
                                  </span>
                                </label>
                              );
                            })}
                          </div>
                        )}

                        {/* Range Bar Chart View */}
                        {isRangeMode && chartViewStatus[filter.dimension] && (
                          <ResponsiveContainer width="90%" height={220}>
                            <BarChart
                              data={dateRangeOptions.map((rangeOption) => {
                                const count = filterCounts[rangeOption] || 0;
                                return { name: rangeOption, count };
                              })}
                              margin={{ top: 10, right: 10, bottom: 60, left: 40 }}
                            >
                              <XAxis dataKey="name" angle={-30} textAnchor="end" height={60}/>
                              <YAxis />
                              <Tooltip />
                              <Bar dataKey="count" fill="#82ca9d" minPointSize={7}>
                                {dateRangeOptions.map((rangeOption, index) => {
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
                    
                    {!isDateField && filterValues.length > 0 && (
                      filterValues
                        .filter((value: string) =>
                          value.toLowerCase().includes(searchInputs[filter.name]?.toLowerCase() || "")
                        )
                        .map((value: string, index: number) => {
                          const [trimmedValue, countStr] = value.split(" (");
                          const count = countStr ? parseInt(countStr.replace(")", "")) : 0;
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
                              <span>{value}</span>
                            </label>
                          );
                        })
                    )}
                    {(filterValues.length === 0 || (!isDateField && filterValues.length === 0)) && (
                      <p className="text-sm text-gray-500">No values available</p>
                    )}
                  </div>
                </div>
              );
            })}
      </div>
    </>
  );
}
