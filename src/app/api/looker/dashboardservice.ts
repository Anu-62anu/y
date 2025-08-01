// dashboard.service.ts
export interface DashboardConfig {
  folderName: string;
  model: string;
  explore: string;
  tileTitle: string;
  tileTitles?: string[]; // For multiple tiles (purchase_order case)
  baseFilters?: Record<string, string>; // For open_po case
  dateField?: string; // For date handling
  limitResults?: string; // Default limit for queries
}

// Predefined configurations for each route
export const DASHBOARD_CONFIGS = {
  vouchers: {
    folderName: "voucher",
    model: "supply_chain",
    explore: "all_vouchers_v1",
    tileTitle: "Voucher",
    limitResults: "5"
  } as DashboardConfig,
  
  open_po: {
    folderName: "open_po",
    model: "supply_chain",
    explore: "all_pos_v1",
    tileTitle: "Open PO Details",
    baseFilters: {
      "base_explore.open_po": "Yes",
      "base_explore.po_status": "DISPATCHED",
      "base_explore.cancel_status": "A"
    },
    dateField: "base_explore.po_date",
    limitResults: "7"
  } as DashboardConfig,
  
  purchase_order: {
    folderName: "purchase order",
    model: "supply_chain",
    explore: "all_pos_v1",
    tileTitle: "Purchase Orders",
    tileTitles: ["Purchase Orders", "PO Count", "Total Spend"],
    limitResults: "5"
  } as DashboardConfig
};

function getDateRangeForQuery(relativeDate: string): string {
  const now = new Date();
  let startDate: Date;
 
  switch (relativeDate.toLowerCase()) {
    case 'last 1 month':
      startDate = new Date(now.getFullYear(), now.getMonth() - 1, now.getDate());
      break;
    case 'last 4 months':
      startDate = new Date(now.getFullYear(), now.getMonth() - 4, now.getDate());
      break;
    case 'last 1 year':
      startDate = new Date(now.getFullYear() - 1, now.getMonth(), now.getDate());
      break;
    case 'last 2 years':
      startDate = new Date(now.getFullYear() - 2, now.getMonth(), now.getDate());
      break;
    case 'last 5 years':
      startDate = new Date(now.getFullYear() - 5, now.getMonth(), now.getDate());
      break;
    default:
      startDate = new Date(now.getFullYear() - 1, now.getMonth(), now.getDate());
  }
 
  const formatDate = (date: Date) => date.toISOString().split('T')[0];
  return `${formatDate(startDate)} to ${formatDate(now)}`;
}

export class DashboardService {
  private config: DashboardConfig;

  constructor(private sdk: any, configKey: keyof typeof DASHBOARD_CONFIGS) {
    this.config = DASHBOARD_CONFIGS[configKey];
  }

  async getOrCreatePurchaseOrderFolder(parentFolderId: string): Promise<string> {
    const existingFolders = await this.sdk.ok(
      this.sdk.search_folders({ name: this.config.folderName, parent_id: parentFolderId })
    );
    if (existingFolders.length > 0) return existingFolders[0].id!;
    
    const newFolder = await this.sdk.ok(
      this.sdk.create_folder({ name: this.config.folderName, parent_id: parentFolderId })
    );
    return newFolder.id!;
  }

  async ensureTileListeners(dashboardId: string, selectedFilterDimensions: string[], filterNameMap: Record<string, string>) {
    const elements = await this.sdk.ok(this.sdk.dashboard_dashboard_elements(dashboardId));
    
    for (const element of elements) {
      // Check if this element should be updated based on configuration
      const shouldUpdate = this.config.tileTitles 
        ? this.config.tileTitles.includes(element.title)
        : element.title === this.config.tileTitle;
        
      if (!shouldUpdate) continue;

      const filterable = element.result_maker?.filterables?.[0];
      if (!filterable) continue;

      const currentListens = filterable.listen || [];
      for (const dimension of selectedFilterDimensions) {
        const alreadyListening = currentListens.some((l: any) => l.field === dimension);
        if (alreadyListening) continue;
        
        const updatedListens = [
          ...currentListens,
          {
            dashboard_filter_name: filterNameMap[dimension] || dimension,
            field: dimension,
          },
        ];
        
        await this.sdk.ok(
          this.sdk.update_dashboard_element(element.id!, {
            result_maker: {
              filterables: [{ ...filterable, listen: updatedListens }],
            },
          })
        );
      }
    }
  }

  async updateDashboard(
    currentDashboardId: string,
    originalDashboardId: string,
    selectedColumns: string[],
    selectedFilterDimensions: string[],
    filtersFromRequest: Record<string, string>,
    filterNameMap: Record<string, string>
  ) {
    if (currentDashboardId === originalDashboardId ) {
      throw new Error("Original dashboard cannot be updated");
    }

    const dashboard = await this.sdk.ok(this.sdk.dashboard(currentDashboardId));
    const tile = dashboard.dashboard_elements.find((e: any) => e.title === this.config.tileTitle);
    
    if (!tile || !tile.id || !tile.query_id) {
      throw new Error("Tile or query not found");
    }

    const originalQuery = await this.sdk.ok(this.sdk.query(tile.query_id));

    // if (!tile || !tile.id) {
    //   throw new Error("Tile not found");
    // }
  
    // // Step 1: Get or Create the Original Query
    // let originalQuery;
  
    // if (tile.query_id) {
    //   originalQuery = await this.sdk.ok(this.sdk.query(tile.query_id));
    // } else {
    //   // Create a new default query if tile.query_id is missing
    //   const defaultQuery = await this.sdk.ok(
    //     this.sdk.create_query({
    //       model: this.config.model,
    //       view: this.config.explore,
    //       fields: selectedColumns,
    //       filters: {},
    //       sorts: [],
    //       limit: "500",
    //     })
    //   );
  
    //   // Persist this query in the tile so future calls don't recreate it
    //   await this.sdk.ok(this.sdk.update_dashboard_element(tile.id, { query_id: defaultQuery.id }));
  
    //   originalQuery = defaultQuery;
    // }
    const { id, client_id, slug, ...rest } = originalQuery;

    // Create query configuration based on dashboard type
    const queryConfig: any = {
      ...rest,
      fields: selectedColumns,
      client_id: `custom_client_id_${Date.now()}`
    };

    // Add vis_config for specific dashboard types
    if (this.config.tileTitle === "Voucher" || this.config.tileTitle === "Open PO Details") {
      queryConfig.vis_config = {
        ...(rest.vis_config || {}),
        type: 'table',
        column_order: selectedColumns,
        show_row_numbers: true,
        table_theme: 'editable'
      };
    }

    const newQuery = await this.sdk.ok(this.sdk.create_query(queryConfig));
    await this.sdk.ok(this.sdk.update_dashboard_element(tile.id, { query_id: newQuery.id }));

    // Handle dashboard filters
    const existingFilters = dashboard.dashboard_filters || [];
    
    // Remove filters not in selected dimensions
    for (const filter of existingFilters) {
      if (filter.dimension && !selectedFilterDimensions.includes(filter.dimension)) {
        await this.sdk.ok(this.sdk.delete_dashboard_filter(filter.id!));
      }
    }

    // Add/update selected filters
    for (const dimension of selectedFilterDimensions) {
      const title = filterNameMap[dimension] || dimension;
      const defaultValue = title ? (filtersFromRequest[title] || "") : "";
      


      // let defaultValue = "";
      // if (dimension === "base_explore.invoice_dt_date") {
      //   defaultValue = "7 days";
      // } else {
      //   defaultValue = filtersFromRequest[title] || "";
      // }
      
      const filterData = {
        dashboard_id: currentDashboardId,
        title,
        type: "field_filter",
        model: this.config.model,
        explore: this.config.explore,
        dimension,
        row: 0,
        allow_multiple_values: true,
        required: false,
        name: title,
        default_value: defaultValue,
        ui_config: { display: "popover", type: "advanced" },
        listens_to_filters: [],
      };

      const match = existingFilters.find((f: any) => f.dimension === dimension);
      if (match) {
        await this.sdk.ok(this.sdk.update_dashboard_filter(match.id!, filterData));
      } else {
        await this.sdk.ok(this.sdk.create_dashboard_filter(filterData));
      }
    }

    await this.ensureTileListeners(currentDashboardId, selectedFilterDimensions, filterNameMap);
  }

  async getDefaultColumnsAndFilterNameMap(dashboardId: string, tileTitle?: string): Promise<{
    default_columns: string[];
    filterNameMap: Record<string, string>;
  }> {
    const dashboard = await this.sdk.ok(this.sdk.dashboard(dashboardId));
    const targetTitle = tileTitle || this.config.tileTitle;
    const tile = dashboard.dashboard_elements.find((el: any) => el.title === targetTitle);
    
    const queryId = tile.query_id ?? tile.result_maker?.query_id;

    if (!queryId) {
      throw new Error(`No query_id found for tile titled "${tileTitle}"`);
    }

    const originalQuery = await this.sdk.ok(this.sdk.query(queryId));

//     let queryId = tile.query_id ?? tile.result_maker?.query_id;

// let originalQuery;

// if (queryId) {
//   originalQuery = await this.sdk.ok(this.sdk.query(queryId));
// } else {
//   const newQuery = await this.sdk.ok(
//     this.sdk.create_query({
//       model: 'supply_chain',
//       view: 'all_vouchers_v1',
//       fields: [
//         'base_explore.business_unit_gl',
//         'base_explore.voucher_id',
//         'department_info.dept_description',
//         'base_explore.voucher_line_num',
//         'base_explore.distrib_line_num',
//         'base_explore.invoice_id',
//         'base_explore.invoice_dt_date',
//         'base_explore.entered_dt_date',
//         'base_explore.journal_date',
//         'base_explore.account',
//         'base_explore.deptid',
//         'base_explore.product',
//         'base_explore.project_id',
//         'vendor_info.vendor_id',
//         'vendor_info.vendor_name',
//         'base_explore.unit_price',
//         'base_explore.monetary_amount',
//         'base_explore.pymnt_dt_date',
//         'base_explore.po_id',
//         'base_explore.item_id',
//         'base_explore.non_po_cntrct',
//         'base_explore.is_matchx'
//       ],
//       filters: {
//         'base_explore.po_id': '',
//         'department_info.dept_description': ''
//       },
//       sorts: ['base_explore.item_id desc'],
//       limit: '500',
//       column_limit: '50',
//     })
//   );

//   originalQuery = newQuery;
//   queryId = newQuery.id;
// }

    
    // Add console.log for open_po case
    if (this.config.tileTitle === "Open PO Details") {
      console.log('original query is ', originalQuery);
    }

    const listens = tile.result_maker?.filterables?.[0]?.listen || [];
    
    // Add console.log for open_po case  
    if (this.config.tileTitle === "Open PO Details") {
      console.log('listens are ', listens);
    }

    const filterNameMap: Record<string, string> = {};
    listens.forEach(({ field, dashboard_filter_name }: any) => {
      if (field && dashboard_filter_name) {
        filterNameMap[field] = dashboard_filter_name;
      }
    });

    // Handle different column extraction methods
    let defaultColumns = originalQuery.fields || [];
    if (this.config.tileTitle === "Voucher") {
      defaultColumns = [...new Set(originalQuery.fields || [])];
    }

    return {
      default_columns: defaultColumns,
      filterNameMap,
    };
  }

  async getFilterValues(dimensions: string[], selectedMeasure: string) {
    return await Promise.all(
      dimensions.map(async (dimension) => {
        if (!dimension) return { dimension, values: [] };

        // Check if it's a date field
        const isDateField = dimension.toLowerCase().includes("date") ||
                           dimension.toLowerCase().includes("time") ||
                           dimension === this.config.dateField;

        // Handle date fields for open_po case
        if (isDateField && this.config.baseFilters) {
          const relativeDateOptions = [
            "Last 1 month",
            "Last 4 months", 
            "Last 1 year",
            "Last 2 years",
            "Last 5 years"
          ];

          const valuesWithCounts = await Promise.all(
            relativeDateOptions.map(async (relativeDate) => {
              try {
                const dateRange = getDateRangeForQuery(relativeDate);
                const query = await this.sdk.ok(
                  this.sdk.create_query({
                    model: this.config.model,
                    view: this.config.explore,
                    fields: ["count_distinct(base_explore.po_id)", selectedMeasure],
                    filters: {
                      ...this.config.baseFilters,
                      [dimension]: dateRange
                    },
                    limit: "1"
                  })
                );

                const queryResult = await this.sdk.ok(
                  this.sdk.run_query({
                    query_id: query.id,
                    result_format: "json"
                  })
                );

                const parsedResult = Array.isArray(queryResult) ? queryResult : [];
                const count = parsedResult.length > 0 
                  ? Number(parsedResult[0][selectedMeasure]) || 0 
                  : 0;
                
                return `${relativeDate} (${count})`;
              } catch (error) {
                console.error(`Error fetching count for ${relativeDate}:`, error);
                return `${relativeDate} (0)`;
              }
            })
          );

          return { dimension, values: valuesWithCounts };
        }

        // Handle regular fields
        try {
          const queryConfig: any = {
            model: this.config.model,
            view: this.config.explore,
            fields: [dimension, selectedMeasure],
            sorts: [`${selectedMeasure} desc`],
            limit: 15,
          };

          // Add base filters if configured (for open_po)
          if (this.config.baseFilters) {
            queryConfig.filters = this.config.baseFilters;
          }

          const query = await this.sdk.ok(this.sdk.create_query(queryConfig));
          const queryResult = await this.sdk.ok(
            this.sdk.run_query({ query_id: query.id, result_format: "json" })
          );

          const parsedValues = Array.isArray(queryResult) ? queryResult : [];
          const allValues = parsedValues
            .map((row: Record<string, any>) => ({
              value: String(row[dimension]),
              count: Number(row[selectedMeasure]) || 0,
            }))
            .filter(({ value }) => value !== null && value !== undefined && value !== 'null');

          // Filter out 'null (0)' for vouchers case
          const formattedValues = allValues
            .map(({ value, count }) => `${value} (${count})`)
            .filter(val => this.config.tileTitle === "Voucher" ? val !== 'null (0)' : true)
            .slice(0, Number(this.config.limitResults) || 5); // Get top 5 non-null
            
          return { dimension, values: formattedValues };
        } catch (error) {
          console.error(`Error fetching values for ${dimension}:`, error);
          return { dimension, values: [] };
        }
      })
    );
  }

  async getDateRangeCounts(dimensions: string[], selectedMeasure: string) {
    // Fetch the latest date from the dataset
    const latestDateQuery = await this.sdk.ok(
      this.sdk.create_query({
        model: this.config.model,
        view: this.config.explore,
        fields: ["base_explore.invoice_dt_date"],
        sorts: ["base_explore.invoice_dt_date desc"],
        limit: "1",
      })
    );
    const latestDateResult = await this.sdk.ok(
      this.sdk.run_query({ query_id: latestDateQuery.id, result_format: "json" })
    );
    const latestDate = latestDateResult[0]?.["base_explore.invoice_dt_date"] || new Date().toISOString().split('T')[0];

    return await Promise.all(
      dimensions.map(async (dimension) => {
        if (!dimension) return { dimension, counts: {} };

        const isDateField = dimension.toLowerCase().includes("date");
        if (!isDateField) return { dimension, counts: {} };

        const counts: Record<string, number> = {};
        const rangeOptions = [
          "last 1 month",
          "last 4 months",
          "last 1 year",
          "last 2 years",
          "last 5 years",
        ];

        for (const range of rangeOptions) {
          try {
            const query = await this.sdk.ok(
              this.sdk.create_query({
                model: this.config.model,
                view: this.config.explore,
                fields: [selectedMeasure],
                filters: {
                  [dimension]: range,
                },
                limit: "1",
              })
            );
            const queryResult = await this.sdk.ok(
              this.sdk.run_query({ query_id: query.id, result_format: "json" })
            );
            const count = queryResult[0]?.[selectedMeasure] || 0;
            counts[range] = Number(count);
          } catch (error) {
            console.error(`Error fetching count for ${dimension} with range ${range}:`, error);
            counts[range] = 0;
          }
        }

        return { dimension, counts };
      })
    );
  }

  async saveDashboardCopy(currentDashboardId: string, folderId: string, customName: string): Promise<string> {
    const existingDashboards = await this.sdk.ok(
      this.sdk.search_dashboards({ title: customName, folder_id: folderId })
    );
    
    if (existingDashboards.length > 0) {
      throw new Error(`A dashboard named "${customName}" already exists in the folder.`);
    }

    const copiedDashboard = await this.sdk.ok(this.sdk.copy_dashboard(currentDashboardId, folderId));
    await this.sdk.ok(this.sdk.update_dashboard(copiedDashboard.id!, { title: customName }));
    return copiedDashboard.id!;
  }

  // Method specific to purchase_order route
  async fetchingDefaultFilters() {
    const lookml = await this.sdk.ok(
      this.sdk.lookml_model_explore({ 
        lookml_model_name: this.config.model, 
        explore_name: this.config.explore 
      })
    );
    
    const default_columns = lookml.fields?.dimensions?.map((d: any) => d.name) || [];
    const measures_list = lookml.fields?.measures?.map((m: any) => m.name) || [];
    
    return { default_columns1: default_columns, measures_list };
  }

  // Method specific to purchase_order route
  async copyAndUpdateDashboardElement(
    qid: string,
    originalDashboardId: string,
    folderId: string,
    elementTitle: string
  ): Promise<string> {
    try {
      const dashboardTitle = 'new dashboard created using explore url';
      const existingDashboards = await this.sdk.ok(
        this.sdk.search_dashboards({ title: dashboardTitle, folder_id: folderId })
      );
      
      let newDashboardId;
      if (existingDashboards.length === 0) {
        console.log(`A dashboard named "${dashboardTitle}" do not exist in the folder.`);
        const copiedDashboard = await this.sdk.ok(this.sdk.copy_dashboard(originalDashboardId, folderId));
        await this.sdk.ok(this.sdk.update_dashboard(copiedDashboard.id, { title: dashboardTitle }));
        newDashboardId = copiedDashboard.id;
      } else {
        newDashboardId = existingDashboards[0].id;
      }

      console.log('Dashboard copied with ID:', newDashboardId);

      const exploreQuery = await this.sdk.ok(this.sdk.query(qid));
      const visType = exploreQuery.vis_config?.type || 'table';
      let effectiveElementTitle = elementTitle;

      if (visType === 'single_value') {
        effectiveElementTitle = 'PO Count';
        console.log(`Overriding element title to '${effectiveElementTitle}' due to single_value visualization`);
      }

      const dashboardElements = await this.sdk.ok(this.sdk.dashboard_dashboard_elements(newDashboardId));
      const tile = dashboardElements.find((el: any) => el.title === effectiveElementTitle);

      if (!tile || !tile.id || !tile.query_id) {
        throw new Error(`Dashboard element "${elementTitle}" not found or missing query_id`);
      }
      console.log('Found dashboard element of title ', tile.title);

      const updatedQuery = await this.sdk.ok(
        this.sdk.create_query({
          model: exploreQuery.model,
          view: exploreQuery.view,
          fields: exploreQuery.fields,
          filters: exploreQuery.filters,
          sorts: exploreQuery.sorts,
          limit: exploreQuery.limit,
          column_limit: exploreQuery.column_limit,
          pivots: exploreQuery.pivots,
          total: exploreQuery.total,
          row_total: exploreQuery.row_total,
          dynamic_fields: exploreQuery.dynamic_fields,
          filter_expression: exploreQuery.filter_expression,
          vis_config: exploreQuery.vis_config
        })
      );
      console.log('New query created with id:', updatedQuery.id);

      await this.sdk.ok(
        this.sdk.update_dashboard_element(tile.id, {
          query_id: updatedQuery.id,
        })
      );

      console.log('Dashboard element updated successfully with id ', newDashboardId);
      return newDashboardId;
    } catch (error: any) {
      console.error('Error copying/updating dashboard:', error.message);
      throw error;
    }
  }
}
