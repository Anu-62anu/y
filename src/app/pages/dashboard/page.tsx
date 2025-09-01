"use client";
import { getEmbedSDK } from "@looker/embed-sdk";
import { useEffect, useState, useRef } from "react";
import { useSearchParams } from "next/navigation";
import "../../components/styling.css";

// Component imports
import Header from "../../components/Header";
import SaveAsModal from "../../components/SaveAsModal";
import LeftPanel from "../../components/leftpanel";
import RightPanel from "../../components/RightPanel";
import ViewModePanel from "../../components/ViewModePanel";
import { ChatMessage } from "../../components/ChatPanel";
import { useResizer } from "../../components/Resizing"; 

const apiBasePath = process.env.NEXT_PUBLIC_API_BASE_PATH;
const IS_EMBED = process.env.NEXT_PUBLIC_EMBED === "true";
console.log('is_embed, ', IS_EMBED, ' embed is ', process.env.NEXT_PUBLIC_EMBED);

function getMeasureOptions(dashboard: string) {
  try {
    const map: Record<string, string | undefined> = {
      vouchers: process.env.NEXT_PUBLIC_VOUCHER_OPTIONS,
      purchase_order: process.env.NEXT_PUBLIC_PURCHASE_ORDER_OPTIONS,
      match_exceptions: process.env.NEXT_PUBLIC_MATCH_EXCEPTIONS_OPTIONS,
      item: process.env.NEXT_PUBLIC_ITEM_OPTIONS,
      dashboard_experiment: process.env.NEXT_PUBLIC_DASHBOARD_EXPERIMENT_OPTIONS,
    };
    const envOptions = map[dashboard];
     if (!envOptions) {
      console.warn(`No env config found for dashboard: ${dashboard}`);
      return null;
    }
    if (envOptions) {
      return JSON.parse(envOptions);
    }
  } catch (error) {
    console.error('Error parsing measure options from environment:', error);
  }
};

export default function DashboardPage() {
  const params = useSearchParams();
  const dashboardType = params.get("dashboard") || "vouchers";
  const MEASURE_OPTIONS = getMeasureOptions(dashboardType);


  // Use the resizer hook
  const { leftPanelWidth, setLeftPanelWidth, handleMouseDown } = useResizer({
    initialWidth: 25,
    minWidth: 20,
    maxWidth: 30
  });

  // Dashboard state
  const [lookerDashboardUrl, setLookerDashboardUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [rightPanelLoading, setRightPanelLoading] = useState<boolean>(false);
  const [loadingMessage, setLoadingMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [currentDashboardId, setSelectedId] = useState<string | null>(null);
  const [selectedDashboardId, setSelectedDashboardId] = useState<string | null>(null);
  const [dashboardOptions, setDashboardOptions] = useState<{ id: string; title: string }[]>([]);
  const [editMode, setEditMode] = useState<boolean>(false);
  const [dashboardConnection, setDashboardConnection] = useState<any>(null);
  const dashboardRef = useRef<HTMLDivElement>(null);

  // Filter state
  const [filters, setFilters] = useState<{ [key: string]: string }>({});
  const [searchInputs, setSearchInputs] = useState<{ [key: string]: string }>({});
  const [defaultFilters, setDefaultFilters] = useState<any[]>([]);
  const [selectedFilterValues, setSelectedFilterValues] = useState<{ [key: string]: string[] }>({});
  const [selectedFilterColumns, setSelectedFilterColumns] = useState<string[]>([]);
  const [filterColumnOrder, setFilterColumnOrder] = useState<string[]>([]);
  const [dateRangeStatus, setDateRangeStatus] = useState<{ [col: string]: boolean }>({});
  const [chartViewStatus, setChartViewStatus] = useState<{ [col: string]: boolean }>({});
  const [sliderValues, setSliderValues] = useState<{ [filterName: string]: number }>({});
  const [filterNameMap, setFilterNameMap] = useState<Record<string, string>>({});

  // Column and measure state
  const [selectedMeasure, setSelectedMeasure] = useState<string>(MEASURE_OPTIONS.defaultMeasure);
  const [selectedColumns, setSelectedColumns] = useState<string[]>([]);
  const [defaultColumns, setDefaultColumns] = useState<string[]>([]);
  const [columnOrder, setColumnOrder] = useState<string[]>([]);

  // Chat state
  const [showChat, setShowChat] = useState<boolean>(false);
  const [chatInput, setChatInput] = useState<string>("");
  const [chatHistory, setChatHistory] = useState<ChatMessage[]>([]);
  const [chatMode, setChatMode] = useState<"fresh" | "cumulative">("fresh");
  const [editIndex, setEditIndex] = useState<number | null>(null);
  const chatInputRef = useRef<HTMLInputElement | null>(null);

  // AI Summary state 
  const [showAiSummary, setShowAiSummary] = useState<boolean>(false);
  const [aiSummary, setAiSummary] = useState<string>("");
  const [aiSummaryKey, setAiSummaryKey] = useState<number>(0);
  const [dateFilterCounts, setDateFilterCounts] = useState<{ [key: string]: { [key: string]: number } }>({});

  // Modal state
  const [showSaveAsModal, setShowSaveAsModal] = useState<boolean>(false);
  const [newDashboardTitle, setNewDashboardTitle] = useState<string>("");

  // Initialize columnOrder when defaultColumns changes
  useEffect(() => {
    if (defaultColumns.length > 0 && columnOrder.length === 0) {
      const uniqueColumns = [...new Set(defaultColumns)];
      setColumnOrder(uniqueColumns);
    }
  }, [defaultColumns]);

  // Initialize filterColumnOrder when defaultColumns changes
  useEffect(() => {
    if (defaultColumns && defaultColumns.length > 0) {
      setFilterColumnOrder(defaultColumns);
    }
  }, [defaultColumns]);

  // Initialize and preserve dateRangeStatus from defaultFilters
  useEffect(() => {
    if (defaultFilters.length > 0) {
      const dateCols = defaultFilters
        .filter((f: any) => f.title.toLowerCase().includes("date"))
        .map((f: any) => f.dimension);
      const initialStatus = dateCols.reduce((acc, col) => {
        acc[col] = dateRangeStatus[col] || false;
        return acc;
      }, {} as { [col: string]: boolean });
      setDateRangeStatus(initialStatus);
    }
  }, [defaultFilters]);

  // Initial fetch of the dashboard URL and default filters
  useEffect(() => {
    fetchDashboard();
  }, []);

  // Trigger fetch when selectedDashboardId changes
  useEffect(() => {
    if (selectedDashboardId) {
      setLoadingMessage("Dashboard is changing");
      fetchDashboard(false, false, true, false);
    }
  }, [selectedDashboardId]);

  // Fetch dashboard data from backend
  // Fetch dashboard data from backend
  const fetchDashboard = async (
    isUpdate: boolean = false,
    isSave: boolean = false,
    switchDashboard: boolean = false,
    saveWorkStatus: boolean = false,
    chatStatus: boolean = false,
    chatInput: string = "",
  ) => {
    try {
      if (saveWorkStatus || (isUpdate && !isSave) || chatStatus) {
        setRightPanelLoading(true);
      } else {
        setLoading(true);
      }
      setError(null);

      const queryString = new URLSearchParams({
        measure: selectedMeasure,
        ...(currentDashboardId ? { dashboard_id: currentDashboardId } : {}),
        ...Object.entries(filters).reduce((acc, [key, value]) => {
          if (value.trim()) acc[key] = value;
          return acc;
        }, {} as Record<string, string>),
      });

      columnOrder
        .filter((col) => selectedColumns.includes(col))
        .forEach((col) => {
          queryString.append("columns", col);
        });
      selectedFilterColumns.forEach((dim) => {
        queryString.append("filterDimensions", dim);
      });

      if (isUpdate && !isSave) {
        queryString.set("dashboard_update", "true");
      }
      if (isSave) {
        queryString.set("dashboard_save", "true");
        queryString.set("dashboard_title", newDashboardTitle);
      }
      if (switchDashboard) {
        queryString.set("switch_dashboard", "true");
        queryString.set("selected_dashboard_id", selectedDashboardId!);
      }
      if (saveWorkStatus) {
        queryString.set("save_work_status", "true");
      }
      if (chatStatus) {
        queryString.set("chat_status", "true");
        queryString.set("chat_input", chatInput);
      }

      const url = `/business/dashboard?dashboard=${dashboardType}&${queryString.toString()}`;
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      const data = await response.json();

      if (response.ok) {
        // Handle AI Summary data - MOVED AFTER data is fetched
        if (data.aiSummary) {
          setAiSummary(data.aiSummary);
        }
        if (data.aiSummaryKey) {
          setAiSummaryKey(data.aiSummaryKey);
        }
        if (data.dateFilterCounts) {
          setDateFilterCounts(data.dateFilterCounts);
        }

        if (chatStatus && data.parsedParams) {
          const parsed = data.parsedParams;
          if (parsed.columns) setSelectedColumns(parsed.columns);
          if (parsed.filters) {
            setFilters(parsed.filters);
            const initialFilterValues = Object.entries(parsed.filters).reduce((acc: any, [key, value]) => {
              acc[key] = [value as string];
              return acc;
            }, {});
            setSelectedFilterValues(initialFilterValues);
            setSearchInputs((prev: any) =>
              Object.keys(prev).reduce((acc: any, key) => {
                acc[key] = "";
                return acc;
              }, {})
            );
          }
          if (parsed.filterColumns) setSelectedFilterColumns(parsed.filterColumns);
          if (parsed.measure) setSelectedMeasure(parsed.measure);
        }

        setLookerDashboardUrl(data.embedUrl);
        setDefaultFilters(data.filters || []);
        setAiSummary(data.ai_summary || "No AI summary available.");
        if (data.dashboardId) {
          setSelectedId(data.dashboardId);
        }
        if (data.default_columns?.length > 0 && defaultColumns.length === 0) {
          setDefaultColumns(data.default_columns);
          setSelectedColumns(data.default_columns);
        }
        if (switchDashboard) {
          setSelectedDashboardId(null);
          const initialFilters = data.filters.reduce((acc: any, f: any) => {
            acc[f.name] = "";
            return acc;
          }, {});
          setFilters(initialFilters);
          const initialSearchInputs = data.filters.reduce((acc: any, f: any) => {
            acc[f.name] = "";
            return acc;
          }, {});
          setSearchInputs(initialSearchInputs);
          setSelectedFilterValues({});
        }
        if (data.dashboardList && Array.isArray(data.dashboardList)) {
          setDashboardOptions(data.dashboardList);
        }
        if (data.filters.length > 0 && selectedFilterColumns.length === 0) {
          const initialSelected = data.filters.map((f: any) => f.dimension);
          setSelectedFilterColumns(initialSelected);
        }
        if (data.filterNameMap) {
          setFilterNameMap(data.filterNameMap);
        }
        const dateCols = data.filters
          .filter((f: any) => f.title.toLowerCase().includes("date"))
          .map((f: any) => f.dimension) as string[];
        const newDateRangeStatus = dateCols.reduce((acc, col) => {
          acc[col] = false;
          return acc;
        }, {} as Record<string, boolean>);
        setDateRangeStatus(newDateRangeStatus);
      } else {
        throw new Error(data.error || "Failed to load dashboard.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setLoading(false);
      setRightPanelLoading(false);
      setLoadingMessage(null);
      if (isSave) {
        setShowSaveAsModal(false);
        setNewDashboardTitle("");
      }
    }
  };

  // Apply filters function
  const applyFilters = async () => {
    try {
      setRightPanelLoading(true);
      setLoadingMessage("Applying filters...");

      if (!dashboardConnection) {
        console.error("Dashboard connection not established yet!");
        setError("Dashboard is not ready.");
        return;
      }

      // Build filter update using actual filter names (not titles)
      const finalFilters: Record<string, string> = {};

      // Use defaultFilters to get the correct filter names that Looker expects
      defaultFilters
        .filter((filter) => selectedFilterColumns.includes(filter.dimension))
        .forEach((filter) => {
          const values = selectedFilterValues[filter.name] || [];
          const filterValue = values.length > 0 ? values.join(", ") : "";

          // Use the actual filter name that Looker expects
          finalFilters[filter.name] = filterValue;

          console.log(`Setting filter ${filter.name} (${filter.title}) to: ${filterValue}`);
        });

      console.log("Final filters being applied to dashboard:", finalFilters);

      // Update the dashboard filters
      await dashboardConnection.updateFilters(finalFilters);
      await dashboardConnection.run(); // force re-run with new filters

      console.log("Filters applied successfully to dashboard!");

      // Update local state to match what was applied
      setFilters(finalFilters);
    } catch (err) {
      console.error("Error applying filters:", err);
      setError("Failed to apply filters.");
    } finally {
      setRightPanelLoading(false);
      setLoadingMessage(null);
    }
  };

  // Sync filters from dashboard
  const syncFiltersFromDashboard = (dashboardFilters: Record<string, string>) => {
    const updatedFilters: Record<string, string> = {};
    const updatedSelectedFilterValues: Record<string, string[]> = {};
    Object.entries(dashboardFilters).forEach(([filterName, value]) => {
      updatedFilters[filterName] = value;
      updatedSelectedFilterValues[filterName] = value
        ? value.split(",").map((v: string) => v.trim())
        : [];
    });

    setFilters(updatedFilters);
    setSelectedFilterValues(updatedSelectedFilterValues);
    console.log("Synced filters from dashboard:", updatedFilters);
  };

  // Handle chat submission
  const handleChatSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;

    let updatedChatHistory = [...chatHistory];
    if (editIndex !== null) {
      updatedChatHistory[editIndex] = { role: "user", content: chatInput, editable: true, index: editIndex };
      setEditIndex(null);
    } else if (chatHistory.length > 0 && chatHistory[chatHistory.length - 1].content === chatInput) {
      updatedChatHistory[chatHistory.length - 1] = { role: "user", content: chatInput, editable: true, index: chatHistory.length - 1 };
    } else {
      updatedChatHistory.push({ role: "user", content: chatInput, editable: true, index: chatHistory.length });
    }
    setChatHistory(updatedChatHistory);
    setLoadingMessage("Processing...");

    try {
      let finalInput = "";

      if (IS_EMBED) {
        finalInput =
          chatMode === "cumulative"
            ? updatedChatHistory
                .filter((msg) => msg.role === "user")
                .map((msg) => msg.content)
                .join(" ")
            : chatInput;
      } else {
        if (chatMode === "cumulative") {
          const userQueries = updatedChatHistory.filter((msg) => msg.role === "user");
          const latestQueries = new Map<number, string>();
          userQueries.forEach((msg) => {
            latestQueries.set(msg.index!, msg.content);
          });
          finalInput = Array.from(latestQueries.values()).join(" ");
        } else {
          finalInput = chatInput;
        }
      }

      setChatInput("");
      await fetchDashboard(false, false, false, false, true, finalInput);
    } catch (err) {
      console.error("Error:", err);
      setChatHistory((prev) => [
        ...prev,
        { role: "assistant", content: "Sorry, something went wrong." },
      ]);
    } finally {
      setLoadingMessage(null);
      if (chatInputRef.current) chatInputRef.current.focus();
    }
  };

  // Handle editing previous chat input
  const handleEditChat = (index: number) => {
    const editedMessage = chatHistory[index].content;
    setChatInput(editedMessage);
    setEditIndex(index);
    setTimeout(() => {
      if (chatInputRef.current) {
        chatInputRef.current.focus();
        chatInputRef.current.setSelectionRange(editedMessage.length, editedMessage.length);
      }
    }, 0);

    setChatHistory((prev) => {
      const newHistory = [...prev];
      newHistory[index] = { role: "user", content: editedMessage, editable: true, index: index };
      return newHistory;
    });
  };

  // Handle deleting a chat message
  const handleDeleteChat = (index: number) => {
    setChatHistory((prev) => {
      const newHistory = prev.filter((_, i) => i !== index);
      return newHistory.map((msg, i) => ({ ...msg, index: i }));
    });
  };

  // Handle clearing chat history
  const handleEraseAll = () => {
    setChatHistory([]);
    setChatInput("");
    setEditIndex(null);
  };

  // Toggle between Edit and View modes
  const toggleEditMode = async () => {
    setLoadingMessage("Mode is changing");
    setEditMode(!editMode);
    setLoadingMessage(null);
  };

  // Toggle between Filter view and Chat
  const toggleView = (view: "filters" | "chat" | "aiSummary") => {
    setShowChat(view === "chat");
    setShowAiSummary(view === "aiSummary");
    
    if (view === "chat" && chatInputRef.current) {
      chatInputRef.current.focus();
    }
  };

  // Handle save functionality
  const handleSave = () => {
    setLoading(true);
    setLoadingMessage("Applying changes...");
    fetchDashboard(true, false, false, false);
  };

  // Handle save as functionality
  const handleSaveAs = () => {
    if (newDashboardTitle.trim()) {
      setLoading(true);
      setLoadingMessage("Saving new dashboard...");
      fetchDashboard(false, true, false, false);
    }
  };

  // Handle save as modal cancel
  const handleSaveAsCancel = () => {
    setShowSaveAsModal(false);
    setNewDashboardTitle("");
  };

  // Initialize Embed SDK with SSO
  useEffect(() => {
    if (editMode || !lookerDashboardUrl || !currentDashboardId || !dashboardRef.current) return;

    const initEmbedDashboard = async () => {
      try {
        const embedSDK = getEmbedSDK();
        try {
          // Initialize with the Looker host (no authentication needed for SSO URL)
          embedSDK.init(process.env.NEXT_PUBLIC_LOOKER_EMBED_HOST!);
        } catch (err) {
          console.error("Error initializing Embed SDK:", err);
        }

        const connection = await embedSDK
          .createDashboardWithUrl(lookerDashboardUrl)
          .appendTo('#dashboard')
          .withDynamicIFrameHeight()
          .withDynamicIFrameHeight()
          .on("dashboard:run:start", () => setRightPanelLoading(true))
          .on("dashboard:run:complete", () => setRightPanelLoading(false))
          .on("dashboard:filters:changed", (filters) => {
            syncFiltersFromDashboard(filters?.dashboard?.dashboard_filters || {});
          })
          .on("page:properties:changed", ({ height }) => {
            const iframe = dashboardRef.current?.querySelector("iframe") as HTMLIFrameElement | null;
            if (height && height > 100 && iframe) {
              iframe.style.height = `${height}px`;
            }
          })
          .on("dashboard:render:fail", (error: Error) => {
            console.error("Dashboard render failed:", error);
            setError("Failed to render dashboard.");
          })
          .build()
          .connect();

        setDashboardConnection(connection);

        if (connection.getPageType() === 'dashboards') {
          await connection.asDashboardConnection().run();
        }

        setTimeout(() => {
          const iframe = dashboardRef.current?.querySelector("iframe") as HTMLIFrameElement | null;
          if (iframe) {
            iframe.style.setProperty("width", "100%", "important");
            iframe.style.setProperty("min-height", "800px", "important");
            iframe.style.setProperty("height", "800px", "important");
            iframe.style.setProperty("display", "block", "important");
            iframe.style.setProperty("overflow", "hidden", "important");
            iframe.style.setProperty("border", "none", "important");
          }
        }, 1500);
      } catch (err) {
        console.error("Error connecting to dashboard:", err);
        setError("Failed to connect to dashboard.");
      }
    };

    if (dashboardRef.current) dashboardRef.current.innerHTML = "";

    initEmbedDashboard();

    return () => {
      if (dashboardConnection && dashboardConnection._connection) {
        console.log("Disconnecting previous dashboard connection.");
        dashboardConnection._connection.disconnect();
      }
      setDashboardConnection(null);
    };
  }, [lookerDashboardUrl, currentDashboardId, editMode]);

  return (
    <div className="min-h-screen">
      {/* Header */}
      <Header
        IS_EMBED={IS_EMBED}
        editMode={editMode}
        toggleEditMode={toggleEditMode}
        dashboardOptions={dashboardOptions}
        currentDashboardId={currentDashboardId}
        selectedDashboardId={selectedDashboardId}
        setSelectedDashboardId={setSelectedDashboardId}
        setShowSaveAsModal={setShowSaveAsModal}
        onSave={handleSave}
      />

      {/* Save As Modal */}
      <SaveAsModal
        show={showSaveAsModal}
        newDashboardTitle={newDashboardTitle}
        setNewDashboardTitle={setNewDashboardTitle}
        onCancel={handleSaveAsCancel}
        onSave={handleSaveAs}
      />

      {/* Main Content */}
      <div className="main-content">
        {/* Full Screen Loading Overlay */}
        {loading && (
          <div className="loading-overlay">
            <div className="loading-content">
              <p className="loading-message">{loadingMessage || "Loading dashboard..."}</p>
            </div>
          </div>
        )}

        {editMode ? (
          // Edit Mode - Full Width Panel
          <ViewModePanel
            selectedMeasure={selectedMeasure}
            setSelectedMeasure={setSelectedMeasure}
            measureOptions={MEASURE_OPTIONS.measures}
            defaultColumns={defaultColumns}
            selectedColumns={selectedColumns}
            setSelectedColumns={setSelectedColumns}
            columnOrder={columnOrder}
            setColumnOrder={setColumnOrder}
            selectedFilterColumns={selectedFilterColumns}
            setSelectedFilterColumns={setSelectedFilterColumns}
            filterColumnOrder={filterColumnOrder}
            setFilterColumnOrder={setFilterColumnOrder}
          />
        ) : (
          // View Mode - Two Panels
          <div className="panel-container">
            {/* Left Panel (Filters or Chat) */}
            <div className="left-panel" style={{ width: `${leftPanelWidth}%` }}>
              <LeftPanel
                showChat={showChat}
                showAiSummary={showAiSummary}
                toggleView={toggleView}
                // Chat Props
                chatInput={chatInput}
                setChatInput={setChatInput}
                chatHistory={chatHistory}
                setChatHistory={setChatHistory}
                chatMode={chatMode}
                setChatMode={setChatMode}
                onChatSubmit={handleChatSubmit}
                onEditChat={handleEditChat}
                onDeleteChat={handleDeleteChat}
                onEraseAll={handleEraseAll}
                chatInputRef={chatInputRef}
                editIndex={editIndex}

                // AI Summary Props (add these)
                aiSummary={aiSummary}
                aiSummaryKey={aiSummaryKey}
                dashboardOptions={dashboardOptions}
                currentDashboardId={currentDashboardId}
                dateFilterCounts={dateFilterCounts}

                // Filter Props
                IS_EMBED={IS_EMBED}
                filters={filters}
                setFilters={setFilters}
                defaultFilters={defaultFilters}
                selectedFilterColumns={selectedFilterColumns}
                searchInputs={searchInputs}
                setSearchInputs={setSearchInputs}
                selectedFilterValues={selectedFilterValues}
                setSelectedFilterValues={setSelectedFilterValues}
                applyFilters={IS_EMBED ? applyFilters : () => {
                  setRightPanelLoading(true);
                  setLoadingMessage("Applying filters");
                  fetchDashboard(false, false, false, true);
                }}
                saveDefaultFilters={() => {
                  setRightPanelLoading(true);
                  setLoadingMessage("Saving default filters");
                  fetchDashboard(true, false, false, false);
                }}
                dateRangeStatus={dateRangeStatus}
                setDateRangeStatus={setDateRangeStatus}
                chartViewStatus={chartViewStatus}
                setChartViewStatus={setChartViewStatus}
                sliderValues={sliderValues}
                setSliderValues={setSliderValues}
                selectedMeasure={selectedMeasure}
                filterColumnOrder={filterColumnOrder}
              />
            </div>

            <div
              className="panel-divider"
              onMouseDown={handleMouseDown}
              title="Drag to resize panels"
            >
              <div className="panel-divider-handle"></div>
            </div>
            
            <div className="right-panel" style={{ width: `${100 - leftPanelWidth}%` }}>
              {/* Right Panel (Dashboard) */}
              <RightPanel
                IS_EMBED={IS_EMBED}
                rightPanelLoading={rightPanelLoading}
                loadingMessage={loadingMessage}
                error={error}
                lookerDashboardUrl={lookerDashboardUrl}
                dashboardRef={dashboardRef}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}