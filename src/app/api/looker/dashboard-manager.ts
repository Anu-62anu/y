import { DashboardService } from './dashboardservice';
import { sdk } from './sdk-config';
import { DashboardFilter } from './types';

export class DashboardManager {
  private dashboardService: DashboardService;

  constructor() {
    this.dashboardService = new DashboardService(sdk, 'vouchers');
  }

  async setupDashboard(targetFolderId: string, originalDashboardId: string) {
    const purchaseOrderFolderId = await this.dashboardService.getOrCreatePurchaseOrderFolder(targetFolderId);
    const { default_columns, filterNameMap } = await this.dashboardService.getDefaultColumnsAndFilterNameMap(originalDashboardId, "Voucher");
    
    return { purchaseOrderFolderId, default_columns, filterNameMap };
  }

  async getDashboardFilters(dashboardId: string): Promise<DashboardFilter[]> {
    const dashboard = await sdk.ok(sdk.dashboard(dashboardId));
    
    return dashboard.dashboard_filters?.map((filter: any) => ({
      name: filter.name,
      title: filter.title,
      type: filter.type,
      dimension: filter.dimension,
      allow_multiple_values: filter.allow_multiple_values,
      required: filter.required,
      default_value: filter.default_value,
    })) || [];
  }

  async updateDashboard(
    currentDashboardId: string,
    originalDashboardId: string,
    selectedColumns: string[],
    selectedFilterDimensions: string[],
    filtersFromRequest: Record<string, string>,
    dimensionToNameMap: Record<string, string>
  ) {
    await this.dashboardService.updateDashboard(
      currentDashboardId,
      originalDashboardId,
      selectedColumns,
      selectedFilterDimensions,
      filtersFromRequest,
      dimensionToNameMap
    );
  }

  async saveDashboardCopy(
    currentDashboardId: string,
    purchaseOrderFolderId: string,
    customName: string
  ): Promise<string> {
    return await this.dashboardService.saveDashboardCopy(
      currentDashboardId,
      purchaseOrderFolderId,
      customName
    );
  }

  async getFilterValues(filterDimensions: string[], selectedMeasure: string) {
    return await this.dashboardService.getFilterValues(filterDimensions, selectedMeasure);
  }

  async getDateRangeCounts(filterDimensions: string[], selectedMeasure: string) {
    return await this.dashboardService.getDateRangeCounts(filterDimensions, selectedMeasure);
  }

  async getDashboardsInFolder(purchaseOrderFolderId: string) {
    const dashboardsInFolder = await sdk.ok(sdk.search_dashboards({ folder_id: purchaseOrderFolderId }));
    return dashboardsInFolder.map((d: any) => ({ id: d.id!, title: d.title! }));
  }

  async logDashboardElements(currentDashboardId: string) {
    const dashboard = await sdk.ok(sdk.dashboard(currentDashboardId));
    
    if (dashboard && dashboard.dashboard_elements) {
      const voucherElement = dashboard.dashboard_elements.find(
        (element) => element.title === 'Voucher'
      );

      if (voucherElement) {
        console.log(`\nFound element: '${voucherElement.title}' (ID: ${voucherElement.id || 'N/A'})`);
        if (voucherElement.result_maker) {
          // Optional: log additional details
        } else {
          console.log("The 'Voucher' element has no result_maker.");
        }
      } else {
        console.log("No dashboard element with title 'Voucher' found.");
      }
    } else {
      console.log("Dashboard object or dashboard_elements array not found.");
    }
  }
}
