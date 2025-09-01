export interface DashboardConfig {
  folderName: string;
  model: string;
  explore: string;
  tileTitle: string;
  tileTitles?: string[]; // For multiple tiles (purchase_order case)
  baseFilters?: Record<string, string>; // For open_po case
  dateField?: string; // For date handling
  limitResults?: string;// Default limit for queries
  distinctcount?: string;
}
 
// Predefined configurations for each route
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
 
  constructor(private sdk: any, config: DashboardConfig) {
  this.config = config;
}

  async getPersonalFolderId(): Promise<string> {
    const me = await this.sdk.ok(this.sdk.me());
    const personalId = (me as any).personal_folder_id
      ? String((me as any).personal_folder_id)
      : '';
    if (personalId) return personalId;
    if (me.home_folder_id) return String(me.home_folder_id);
    throw new Error('Could not determine personal_folder_id or home_folder_id for the current user.');
  }

   /**
 * Finds a dashboard by traversing a nested folder path.
 * @param path Array of folder names OR "/"-separated string (e.g., ['Shared','Supply Chain','Master'])
 * @param dashboardTitle Title of the dashboard to find (e.g., "Item")
 * @returns Dashboard ID (string)
 */
async findDashboardInNestedPath(
  path: string[] | string,
  dashboardTitle: string
): Promise<string> {
  try {
    const parts: string[] = (Array.isArray(path) ? path : path.split('/')).map(p => p.trim().toLowerCase());
    if (parts.length === 0) throw new Error('Path is empty');

    let currentFolderId: string | null = null;

    for (let i = 0; i < parts.length; i++) {
      const folderNameNorm = parts[i];

      // First level: "shared" → use user's home_folder_id
      if (i === 0 && folderNameNorm === 'shared') {
        const me = await this.sdk.ok(this.sdk.me());
        if (!me.home_folder_id) {
          throw new Error('home_folder_id not found for current user');
        }
        currentFolderId = String(me.home_folder_id);
        continue;
      }

      // Search for child folder under currentFolderId
      const parentFolderId: string = currentFolderId!;

      // Use `any` for response — safe because we're calling .ok()
      const folders: any[] = await this.sdk.ok(
        this.sdk.search_folders({
          parent_id: parentFolderId,
          name: folderNameNorm, // partial match on server
          fields: 'id,name,parent_id',
          per_page: 200,
        })
      );

      const matchedFolder = folders.find(
        (f: any) => f.name?.trim().toLowerCase() === folderNameNorm
      );

      if (!matchedFolder) {
        const siblings: any[] = await this.sdk.ok(
          this.sdk.search_folders({
            parent_id: parentFolderId,
            fields: 'id,name,parent_id',
            per_page: 200,
          })
        );
        const available = siblings.map((f: any) => f.name).join(', ') || 'None';
        throw new Error(`Folder "${parts[i]}" not found. Available: ${available}`);
      }

      currentFolderId = matchedFolder.id!;
    }
    if (!currentFolderId) {
      throw new Error('Failed to resolve folder path: currentFolderId is null');
    }

    // Search for dashboards in final folder
    const dashboards: any[] = await this.sdk.ok(
      this.sdk.search_dashboards({
        folder_id: currentFolderId,
        title: dashboardTitle.trim(),
        fields: 'id,title,folder_id,deleted',
        per_page: 200,
      })
    );

    // Filter to active dashboards in this folder
    const inFolder = dashboards.filter(
      (d: any) => String(d.folder_id) === String(currentFolderId) && !d.deleted
    );

    if (inFolder.length === 0) {
      const allInFolder: any[] = await this.sdk.ok(
        this.sdk.search_dashboards({
          folder_id: currentFolderId,
          fields: 'id,title,folder_id,deleted',
          per_page: 200,
        })
      );
      const availableTitles = allInFolder
        .filter((d: any) => !d.deleted)
        .map((d: any) => d.title)
        .filter(Boolean)
        .join(', ') || 'None';

      throw new Error(
        `Dashboard titled "${dashboardTitle}" not found in folder ID "${currentFolderId}". Available: ${availableTitles}`
      );
    }

    // Prefer exact (case-insensitive) match
    const exactMatch = inFolder.find(
      (d: any) => d.title?.trim().toLowerCase() === dashboardTitle.trim().toLowerCase()
    );

    const dashboard = exactMatch || inFolder[0];

    if (!dashboard.id) {
      throw new Error('Found dashboard has no ID');
    }

    return String(dashboard.id);
  } catch (error: any) {
    throw new Error(`Failed to locate dashboard "${dashboardTitle}": ${error.message || error}`);
  }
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
 
  async ensureTileListeners(
  dashboardId: string,
  selectedFilterDimensions: string[],
  filterNameMap: Record<string, string>
) {
  const elements = await this.sdk.ok(this.sdk.dashboard_dashboard_elements(dashboardId));

  for (const element of elements) {
    const filterable = element.result_maker?.filterables?.[0];
    console.log('filterable is ', filterable);
    if (!filterable) continue;

    const currentListens = Array.isArray(filterable.listen) ? filterable.listen : [];
    console.log('current listens are ', currentListens);

    // build the complete, deduped listens array ONCE per element
    const byKey = new Map<string, { dashboard_filter_name: string; field: string }>();
    for (const l of currentListens) {
      byKey.set(`${l.dashboard_filter_name}::${l.field}`, l);
    }

    for (const dimension of selectedFilterDimensions) {
      const dashFilterName = filterNameMap[dimension] || dimension;
      const key = `${dashFilterName}::${dimension}`;
      if (!byKey.has(key)) {
        byKey.set(key, { dashboard_filter_name: dashFilterName, field: dimension });
      }
    }

    const updatedListens = Array.from(byKey.values());

    // skip API call if nothing actually changed
    const changed =
      updatedListens.length !== currentListens.length ||
      updatedListens.some(
        (u, i) =>
          !currentListens[i] ||
          u.dashboard_filter_name !== currentListens[i].dashboard_filter_name ||
          u.field !== currentListens[i].field
      );
    if (!changed) continue;

    await this.sdk.ok(
      this.sdk.update_dashboard_element(element.id!, {
        result_maker: {
          ...(element.result_maker || {}),
          filterables: [{ ...filterable, listen: updatedListens }],
        },
      })
    );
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
    // console.log('config is ', this.config, ' dashboard is ',dashboard);
   
    if (!tile || !tile.id) {
  throw new Error("Tile not found or missing ID");
}

    // Use tile.query_id OR fall back to result_maker's query_id
    const queryId = tile.query_id || tile.result_maker?.query_id;

    if (!queryId) {
      throw new Error("No query_id found — tile has neither query_id nor result_maker.query_id");
    }

    const originalQuery = await this.sdk.ok(this.sdk.query(queryId));
    const { id, client_id, slug, ...rest } = originalQuery;
 
    // Create query configuration based on dashboard type
    const queryConfig: any = {
      ...rest,
      fields: selectedColumns,
      client_id: `custom_client_id_${Date.now()}`
    };
 
    // Add vis_config for specific dashboard types
    if (this.config.tileTitle ) {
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

    console.log('currentdashboard is ',currentDashboardId, ' selected fitler dimensions are ',selectedFilterDimensions, ' filterName Map is ',filterNameMap);
    await this.ensureTileListeners(currentDashboardId, selectedFilterDimensions, filterNameMap);
  }
 
  async getDefaultColumnsAndFilterNameMap(dashboardId: string, tileTitle?: string): Promise<{
    default_columns: string[];
    filterNameMap: Record<string, string>;
  }> {
    const dashboard = await this.sdk.ok(this.sdk.dashboard(dashboardId));
    const targetTitle = tileTitle || this.config.tileTitle;
    const tile = dashboard.dashboard_elements.find((el: any) => el.title === targetTitle);
    // console.log('tile is ', tile);
    // console.log('dashboard is ',dashboard);
   
    const queryId = tile?.query_id ?? tile?.result_maker?.query_id;
 
    if (!queryId) {
      throw new Error(`No query_id found for tile titled "${tileTitle}"`);
    }
 
    const originalQuery = await this.sdk.ok(this.sdk.query(queryId));
   
    const listens = tile.result_maker?.filterables?.[0]?.listen || [];

 
    const filterNameMap: Record<string, string> = {};
    listens.forEach(({ field, dashboard_filter_name }: any) => {
      if (field && dashboard_filter_name) {
        filterNameMap[field] = dashboard_filter_name;
      }
    });
 
    // Handle different column extraction methods
    let defaultColumns = originalQuery.fields || [];
    if (this.config.tileTitle) {
      defaultColumns = [...new Set(originalQuery.fields || [])];
    }
    // console.log('defaultColumns are ',defaultColumns,' filternamemap is ',filterNameMap);
 
    return {
      default_columns: defaultColumns,
      filterNameMap,
    };
  }
 
  async getFilterValues(dimensions: string[], selectedMeasure: string | null) {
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

                // 
                const query = await this.sdk.ok(
                  this.sdk.create_query({
                    model: this.config.model,
                    view: this.config.explore,
                    fields: [`count_distinct(${this.config.distinctcount})`, selectedMeasure],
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
                console.log('in dashboard service get filter values, base filters are ',this.config.baseFilters, ' date range ',dateRange);
                console.log('inside dashboard service, get filter values query result ',queryResult);
 
                const parsedResult = Array.isArray(queryResult) ? queryResult : [];
                const count = parsedResult.length > 0 && selectedMeasure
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
          // Handle regular fields
 
          const measureToUse = selectedMeasure || "count";
         
          const queryConfig: any = {
            model: this.config.model,
            view: this.config.explore,
            fields: [dimension, measureToUse],
            sorts: [`${measureToUse} desc`],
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
              count: Number(row[selectedMeasure || "count"]) || 0,
            }))
            .filter(({ value }) => value !== null && value !== undefined && value !== 'null');
 
          // Filter out 'null (0)' for vouchers case
          const formattedValues = allValues
            .map(({ value, count }) => `${value} (${count})`)
            // .filter(val => this.config.tileTitle === "Voucher" ? val !== 'null (0)' : true)
            .filter(val => val !== 'null (0)')
            .slice(0, Number(this.config.limitResults) || 5); // Get top 5 non-null
           
          return { dimension, values: formattedValues };
        } catch (error) {
          console.error(`Error fetching values for ${dimension}:`, error);
          return { dimension, values: [] };
        }
      })
    );
  }
 
  async getDateRangeCounts(dimensions: string[], selectedMeasure: string | null) {
  if (!this.config.dateField) {
    console.warn('No dateField configured; skipping date range counts.');
    return dimensions.map(dimension => ({ dimension, counts: {} }));
  }

  // Fetch the latest date from the dataset
  const latestDateQuery = await this.sdk.ok(
    this.sdk.create_query({
      model: this.config.model,
      view: this.config.explore,
      fields: [this.config.dateField],
      sorts: [`${this.config.dateField} desc`],
      limit: "1",
    })
  );
  const latestDateResult = await this.sdk.ok(
    this.sdk.run_query({ query_id: latestDateQuery.id, result_format: "json" })
  );
  const latestDate = latestDateResult[0]?.[this.config.dateField] || new Date().toISOString().split('T')[0];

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
              fields: [selectedMeasure || "count"],
              filters: {
                [dimension]: range,
              },
              limit: "1",
            })
          );
          const queryResult = await this.sdk.ok(
            this.sdk.run_query({ query_id: query.id, result_format: "json" })
          );
          const count = queryResult[0]?.[selectedMeasure || "count"] || 0;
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
 
