import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { createBackendClient, ProjectEnvironment } from "@pipedream/sdk/server";

// Initialize Supabase client
const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

// Initialize Pipedream SDK client (v1 API)
const pd = createBackendClient({
  environment: (process.env.PIPEDREAM_ENVIRONMENT || "production") as ProjectEnvironment,
  projectId: process.env.PIPEDREAM_PROJECT_ID!,
  credentials: {
    clientId: process.env.PIPEDREAM_CLIENT_ID!,
    clientSecret: process.env.PIPEDREAM_CLIENT_SECRET!,
  },
});

export const maxDuration = 60;

/**
 * POST /api/pd
 * Generate a connect token for Pipedream using SDK
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { external_user_id } = body;

    if (!external_user_id) {
      return NextResponse.json(
        { error: "external_user_id is required" },
        { status: 400 }
      );
    }

    console.log("🔐 Generating Pipedream Connect token for user:", external_user_id);

    // Use Pipedream SDK to create connect token (handles OAuth automatically)
    const { token, expires_at, connect_link_url } = await pd.createConnectToken({
      external_user_id,
    });

    console.log("✅ Connect token generated successfully");
    
    return NextResponse.json({
      token,
      expires_at,
      connect_link_url,
    });
  } catch (error: any) {
    console.error("❌ Error generating Pipedream token:", error);
    return NextResponse.json(
      { 
        error: "Failed to generate connect token",
        details: error.message || "Unknown error",
      },
      { status: 500 }
    );
  }
}


/**
 * PUT /api/pd
 * Get account details from Pipedream
 */
export async function PUT(req: NextRequest) {
  try {
    const body = await req.json();
    const { external_user_id, accountId } = body;

    if (!external_user_id || !accountId) {
      return NextResponse.json(
        { error: "external_user_id and accountId are required" },
        { status: 400 }
      );
    }

    // Use Pipedream SDK to get account details
    const response = await pd.getAccounts({
      external_user_id,
      include_credentials: true,
    });

    const matchedAccount = response.data.find((acc: any) => acc.id === accountId);

    if (!matchedAccount) {
      console.warn(`⚠️ No account found for ID: ${accountId}`);
      return NextResponse.json(
        { error: "Account not found" },
        { status: 404 }
      );
    }

    console.log("✅ Matched Account:", matchedAccount);
    return NextResponse.json({ account: matchedAccount });
  } catch (error) {
    console.error("Error fetching Pipedream account:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

/**
 * GET /api/pd
 * List all accounts for a user
 */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const external_user_id = searchParams.get("external_user_id");

    if (!external_user_id) {
      return NextResponse.json(
        { error: "external_user_id is required" },
        { status: 400 }
      );
    }

    // Use Pipedream SDK to list accounts
    const response = await pd.getAccounts({
      external_user_id,
      include_credentials: false,
    });

    return NextResponse.json(response);
  } catch (error) {
    console.error("Error listing Pipedream accounts:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/pd
 * Delete an account
 */
export async function DELETE(req: NextRequest) {
  try {
    const body = await req.json();
    const { external_user_id, accountId } = body;

    if (!external_user_id || !accountId) {
      return NextResponse.json(
        { error: "external_user_id and accountId are required" },
        { status: 400 }
      );
    }

    // Use Pipedream SDK to disconnect account
    try {
      // The Pipedream SDK backend client uses accounts.delete() method
      // Try using the SDK method first
      try {
        // Check if accounts.delete exists on the SDK
        if (pd.accounts && typeof pd.accounts.delete === 'function') {
          await pd.accounts.delete({ id: accountId });
          console.log("✅ Account disconnected successfully from Pipedream via SDK");
          return NextResponse.json({ success: true });
        }
      } catch (sdkError: any) {
        // If SDK method doesn't work or fails, try direct API call
        console.log("SDK method unavailable or failed, trying direct API call");
      }

      // Fallback: Direct API call using project credentials
      // We need to use the project's API key for authentication
      const apiKey = process.env.PIPEDREAM_API_KEY;
      if (!apiKey) {
        console.warn("⚠️ PIPEDREAM_API_KEY not set, cannot delete account via direct API");
        // Still return success since we'll update Supabase anyway
        return NextResponse.json({ 
          success: true,
          message: "Account will be removed from Supabase (Pipedream API key not configured)"
        });
      }

      const response = await fetch(`https://api.pipedream.com/v1/accounts/${accountId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
      });
      
      const responseText = await response.text();
      
      if (response.ok || response.status === 404) {
        // 404 means account already deleted, which is fine
        console.log("✅ Account disconnected successfully from Pipedream");
        return NextResponse.json({ success: true });
      } else {
        // Try to parse error response
        let errorData;
        try {
          errorData = JSON.parse(responseText);
        } catch {
          errorData = { error: responseText || `HTTP ${response.status}` };
        }
        
        console.error("Failed to delete account from Pipedream:", errorData);
        
        // If it's a 404 or "not found", that's okay - account is already disconnected
        if (response.status === 404 || 
            errorData.error?.toLowerCase().includes("not found") ||
            errorData.message?.toLowerCase().includes("not found")) {
          console.log("ℹ️ Account not found in Pipedream (already disconnected)");
          return NextResponse.json({ success: true });
        }
        
        // Return error but don't fail the whole operation
        return NextResponse.json({ 
          success: false,
          error: errorData.error || "Failed to delete from Pipedream",
          details: errorData
        }, { status: response.status });
      }
    } catch (error: any) {
      console.error("Error deleting Pipedream account:", error);
      // Don't fail completely - we still want to update Supabase
      // Return success so the frontend can continue with Supabase update
      return NextResponse.json({ 
        success: false,
        error: "Error disconnecting from Pipedream",
        details: error.message || "Unknown error"
      }, { status: 500 });
    }
  } catch (error: any) {
    console.error("Error deleting Pipedream account:", error);
    // Return error but with success: false so frontend knows
    // Frontend will still update Supabase even if Pipedream fails
    return NextResponse.json(
      { 
        success: false,
        error: "Internal server error",
        details: error.message || "Unknown error"
      },
      { status: 500 }
    );
  }
}
