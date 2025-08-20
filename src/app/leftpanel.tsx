"use client";
import ChatPanel, { ChatMessage } from "./ChatPanel";
import FilterSection from "./FilterSection";
import "./styling.css";

interface LeftPanelProps {
  showChat: boolean;
  toggleView: (view: "filters" | "chat") => void;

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
}

export default function LeftPanel({
  showChat,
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
  selectedMeasure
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

  return (
    <div className="left-panel">
      {/* Toggle Buttons */}
      <div className="filter-section">
        <div className="filter-header">
          <h3 className="filter-title">
            {showChat ? "Chat" : "Applied Filters Summary"}
          </h3>
          <div className="flex space-x-2">
            <button
              onClick={() => toggleView("filters")}
              className={`button button-small ${
                !showChat ? "button-primary" : "button-secondary"
              }`}
            >
              Filters
            </button>
            <button
              onClick={() => toggleView("chat")}
              className={`button button-small ${
                showChat ? "button-primary" : "button-secondary"
              }`}
            >
              Chat
            </button>
          </div>
        </div>

        {showChat ? (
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
          />
        )}
      </div>
    </div>
  );
}
