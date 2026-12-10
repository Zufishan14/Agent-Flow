export interface ProcessingStatusFile {
  file_id: string;
  file_name: string;
  chunks_created?: number;
  processing_method?: string;
  error_category?: string;
  error_message?: string;
  webview_link?: string;
}

export interface EnterpriseIntegrationDetails {
  _id: string;
  platformId: string;
  userId: string;
  accountId: string;
  processing_id?: string;
  status: "ACTIVE" | "DELETED" | "INACTIVE";
  permission?: boolean;
  requestPermission?: boolean;
  companyId: string;
  last_synced?: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * Gets the enterprise integration details
 * @param companyId - The company ID
 * @param accountId - The account ID
 * @returns Promise with the integration details
 */
export async function getEnterpriseIntegrationDetails(
  companyId: string,
  accountId: string
): Promise<{
  success: boolean;
  data?: EnterpriseIntegrationDetails;
  error?: string;
}> {
  try {
    const params = new URLSearchParams({
      companyId,
      accountId,
    });

    const response = await fetch(
      `/api/enterprise-integration/get-details?${params}`,
      {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
        },
      }
    );

    const result = await response.json();

    if (response.ok) {
      return {
        success: true,
        data: result.data,
      };
    } else {
      return {
        success: false,
        error: result.message || "Failed to get integration details",
      };
    }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error occurred",
    };
  }
}

/**
 * Updates the processing_id for an enterprise integration
 * @param companyId - The company ID
 * @param accountId - The account ID
 * @param processing_id - The processing ID to update
 * @returns Promise with the update result
 */
export async function updateProcessingId(
  companyId: string,
  accountId: string,
  processing_id: string
): Promise<{ success: boolean; data?: any; error?: string }> {
  try {
    const response = await fetch(
      "/api/enterprise-integration/update-processing-id",
      {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          companyId,
          accountId,
          processing_id,
        }),
      }
    );

    const data = await response.json();

    if (response.ok) {
      return {
        success: true,
        data,
      };
    } else {
      return {
        success: false,
        error: data.message || "Failed to update processing ID",
      };
    }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error occurred",
    };
  }
}
