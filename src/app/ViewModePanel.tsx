"use client";
import { DragDropContext, Droppable, Draggable } from "@hello-pangea/dnd";
import "./styling.css";

const DragHandleIcon = () => (
  <span className="drag-handle-icon">☰</span>
);

interface ViewModePanelProps {
  selectedMeasure: string;
  setSelectedMeasure: (val: string) => void;
  defaultColumns: string[];
  selectedColumns: string[];
  setSelectedColumns: (cols: string[]) => void;
  columnOrder: string[];
  setColumnOrder: (cols: string[]) => void;
  selectedFilterColumns: string[];
  setSelectedFilterColumns: (cols: string[]) => void;
  filterColumnOrder: string[];
  setFilterColumnOrder: (cols: string[]) => void;
}

export default function ViewModePanel({
  selectedMeasure,
  setSelectedMeasure,
  defaultColumns,
  selectedColumns,
  setSelectedColumns,
  columnOrder,
  setColumnOrder,
  selectedFilterColumns,
  setSelectedFilterColumns,
  filterColumnOrder,
  setFilterColumnOrder,
}: ViewModePanelProps) {
  const toggleFilterColumn = (column: string, isChecked: boolean) => {
    if (isChecked) {
      setSelectedFilterColumns([...selectedFilterColumns, column]);
    } else {
      setSelectedFilterColumns(selectedFilterColumns.filter((c) => c !== column));
    }
  };

  const onColumnDragEnd = (result: any) => {
    if (!result.destination) return;
    const reordered = Array.from(columnOrder);
    const [moved] = reordered.splice(result.source.index, 1);
    reordered.splice(result.destination.index, 0, moved);
    setColumnOrder(reordered);
  };

  const onFilterColumnDragEnd = (result: any) => {
    if (!result.destination) return;
    const reordered = Array.from(filterColumnOrder);
    const [moved] = reordered.splice(result.source.index, 1);
    reordered.splice(result.destination.index, 0, moved);
    setFilterColumnOrder(reordered);
  };

  return (
    <div className="w-full">
      {/* Measure Selector */}
      <div className="filter-section">
        <label className="filter-title">
          <span>Select Measure:</span>
          <select
            value={selectedMeasure}
            onChange={(e) => setSelectedMeasure(e.target.value)}
            className="filter-input"
          >
            <option value="base_explore.count">Count</option>
            <option value="base_explore.total_amount">Total Amount</option>
            <option value="base_explore.total_quantity">Total Quantity</option>
            <option value="base_explore.total_voucher_line_amount_exclude_freight">
              Total Voucher Line Amount Exclude Freight
            </option>
          </select>
        </label>
      </div>

      {/* Side-by-side Column Selectors */}
      <div className="flex gap-6">
        {/* Column Selector */}
        <div className="filter-section flex-1">
          <h2 className="filter-title mb-2">Select Columns for Dashboard</h2>
          <DragDropContext onDragEnd={onColumnDragEnd}>
            <Droppable droppableId="columns">
              {(provided) => (
                <div
                  {...provided.droppableProps}
                  ref={provided.innerRef}
                  className="drag-drop-container"
                >
                  {columnOrder.map((column, index) => (
                    <Draggable key={column} draggableId={column} index={index}>
                      {(provided, snapshot) => (
                        <div
                          ref={provided.innerRef}
                          {...provided.draggableProps}
                          className={`draggable-item ${
                            snapshot.isDragging ? "draggable-item-dragging" : ""
                          }`}
                        >
                          <div
                            {...provided.dragHandleProps}
                            className="drag-handle"
                          >
                            <DragHandleIcon />
                          </div>
                          <label className="flex items-center w-full">
                            <input
                              type="checkbox"
                              checked={selectedColumns.includes(column)}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setSelectedColumns([...selectedColumns, column]);
                                } else {
                                  setSelectedColumns(
                                    selectedColumns.filter((c) => c !== column)
                                  );
                                }
                              }}
                              className="w-4 h-4"
                            />
                            <span className="ml-4">{column}</span>
                          </label>
                        </div>
                      )}
                    </Draggable>
                  ))}
                  {provided.placeholder}
                </div>
              )}
            </Droppable>
          </DragDropContext>
        </div>

        {/* Filter Column Selector */}
        <div className="filter-section flex-1">
          <h2 className="filter-title mb-2">Select Columns for Filters</h2>
          <DragDropContext onDragEnd={onFilterColumnDragEnd}>
            <Droppable droppableId="filter-columns">
              {(provided) => (
                <div
                  {...provided.droppableProps}
                  ref={provided.innerRef}
                  className="drag-drop-container"
                >
                  {filterColumnOrder.map((column, index) => (
                    <Draggable key={column} draggableId={column} index={index}>
                      {(provided, snapshot) => (
                        <div
                          ref={provided.innerRef}
                          {...provided.draggableProps}
                          className={`draggable-item ${
                            snapshot.isDragging ? "draggable-item-dragging" : ""
                          }`}
                        >
                          <div
                            {...provided.dragHandleProps}
                            className="drag-handle"
                          >
                            <DragHandleIcon />
                          </div>
                          <label className="flex items-center w-full">
                            <input
                              type="checkbox"
                              checked={selectedFilterColumns.includes(column)}
                              onChange={(e) =>
                                toggleFilterColumn(column, e.target.checked)
                              }
                              className="w-4 h-4"
                            />
                            <span className="ml-4">{column}</span>
                          </label>
                        </div>
                      )}
                    </Draggable>
                  ))}
                  {provided.placeholder}
                </div>
              )}
            </Droppable>
          </DragDropContext>
        </div>
      </div>
    </div>
  );
}
