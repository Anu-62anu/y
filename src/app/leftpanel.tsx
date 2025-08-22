"use client";
import ChatPanel, { ChatMessage } from "./ChatPanel";
import FilterSection from "./FilterSection";
import AISummaryPanel from "./AISummaryPanel"; // Import your existing AISummaryPanel
import "./styling.css";

interface LeftPanelProps {
  showChat: boolean;
  showAiSummary: boolean; // Add this new prop
  toggleView: (view: "filters" | "chat" | "aiSummary") => void; // Update to include aiSummary

  // Chat Props
  chatInput: string;
  setChatInput: React.Dispatch<React.SetStateAction<string>>;
  chatHistory: ChatMessage[];
  setChatHistory: React.Dispatch<React.SetStateAction<ChatMessage[]>>;
  chatMode: "fresh" | "cumulative";
  setChatMode: React.Dispatch<React.SetStateAction<"fresh" | "cumulative">>;
  onChatSubmit: (e: React.FormEvent) => void;
  onEditChat: (index: number) => void;
  onDeleteChat: (index: number) => void;
  onEraseAll: () => void;
  chatInputRef: React.RefObject<HTMLInputElement | null>;
  editIndex: number | null;

  // AI Summary Props
  aiSummary: string;
  aiSummaryKey: number;
  dashboardOptions: { id: string; title: string }[];
  currentDashboardId: string | null;
  dateFilterCounts: { [key: string]: { [key: string]: number } };

  // Filter Props
  IS_EMBED: boolean;
  filters: Record<string, string>;
  setFilters: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  defaultFilters: any[];
  selectedFilterColumns: string[];
  searchInputs: Record<string, string>;
  setSearchInputs: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  selectedFilterValues: Record<string, string[]>;
  setSelectedFilterValues: React.Dispatch<
    React.SetStateAction<Record<string, string[]>>
  >;
  applyFilters: () => void;
  saveDefaultFilters: () => void;
  dateRangeStatus: Record<string, boolean>;
  setDateRangeStatus: React.Dispatch<React.SetStateAction<Record<string, boolean>>>;
  chartViewStatus: Record<string, boolean>;
  setChartViewStatus: React.Dispatch<React.SetStateAction<Record<string, boolean>>>;
  sliderValues: Record<string, number>;
  setSliderValues: React.Dispatch<React.SetStateAction<Record<string, number>>>;
  selectedMeasure: string;
  filterColumnOrder: string[];
}

export default function LeftPanel({
  showChat,
  showAiSummary, // Add this
  toggleView,

  // Chat
  chatInput,
  setChatInput,
  chatHistory,
  setChatHistory,
  chatMode,
  setChatMode,
  onChatSubmit,
  onEditChat,
  onDeleteChat,
  onEraseAll,
  chatInputRef,
  editIndex,

  // AI Summary
  aiSummary,
  aiSummaryKey,
  dashboardOptions,
  currentDashboardId,
  dateFilterCounts,

  // Filters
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
  selectedMeasure,
  filterColumnOrder,
}: LeftPanelProps) {
  const filterSummary = defaultFilters
    .filter(
      (filter) =>
        selectedFilterColumns.includes(filter.dimension) && filters[filter.name]
    )
    .map((filter) => ({
      title: filter.title,
      value: filters[filter.name] || "None",
    }));

  // Determine which view is currently active
  const currentView = showAiSummary ? "aiSummary" : showChat ? "chat" : "filters";

  // Determine the title based on current view
  const getTitle = () => {
    switch (currentView) {
      case "aiSummary":
        return "AI Summary";
      case "chat":
        return "Chat";
      default:
        return "Applied Filters Summary";
    }
  };

  return (
    <div className="left-panel">
      {/* Three Toggle Buttons */}
      <div className="filter-section">
        <div className="filter-header">
          <h3 className="filter-title">{getTitle()}</h3>
          <div className="flex space-x-1"> {/* Reduced spacing for three buttons */}
            <button
              onClick={() => toggleView("filters")}
              className={`button button-small ${
                currentView === "filters" ? "button-primary" : "button-secondary"
              }`}
            >
              Filters
            </button>
            <button
              onClick={() => toggleView("chat")}
              className={`button button-small ${
                currentView === "chat" ? "button-primary" : "button-secondary"
              }`}
            >
              Chat
            </button>
            <button
              onClick={() => toggleView("aiSummary")}
              className={`button button-small ${
                currentView === "aiSummary" ? "button-primary" : "button-secondary"
              }`}
            >
              AI Summary
            </button>
          </div>
        </div>

        {/* Conditional Rendering Based on Current View */}
        {showAiSummary ? (
          <AISummaryPanel
            aiSummary={aiSummary}
            aiSummaryKey={aiSummaryKey}
            dashboardOptions={dashboardOptions}
            currentDashboardId={currentDashboardId}
            defaultFilters={defaultFilters}
            selectedFilterColumns={selectedFilterColumns}
            filters={filters}
            dateFilterCounts={dateFilterCounts}
          />
        ) : showChat ? (
          <ChatPanel
            chatInput={chatInput}
            setChatInput={setChatInput}
            chatHistory={chatHistory}
            setChatHistory={setChatHistory}
            chatMode={chatMode}
            setChatMode={setChatMode}
            onChatSubmit={onChatSubmit}
            onEditChat={onEditChat}
            onDeleteChat={onDeleteChat}
            onEraseAll={onEraseAll}
            chatInputRef={chatInputRef}
            editIndex={editIndex}
          />
        ) : (
          <FilterSection
            IS_EMBED={IS_EMBED}
            filters={filters}
            setFilters={setFilters}
            defaultFilters={defaultFilters}
            selectedFilterColumns={selectedFilterColumns}
            searchInputs={searchInputs}
            setSearchInputs={setSearchInputs}
            selectedFilterValues={selectedFilterValues}
            setSelectedFilterValues={setSelectedFilterValues}
            applyFilters={applyFilters}
            saveDefaultFilters={saveDefaultFilters}
            dateRangeStatus={dateRangeStatus}
            setDateRangeStatus={setDateRangeStatus}
            chartViewStatus={chartViewStatus}
            setChartViewStatus={setChartViewStatus}
            sliderValues={sliderValues}
            setSliderValues={setSliderValues}
            filterSummary={filterSummary}
            selectedMeasure={selectedMeasure}
            filterColumnOrder={filterColumnOrder}
          />
        )}
      </div>
    </div>
  );
}
