"use client";

import { useState, useEffect, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import {
  Search,
  View,
  X,
  Loader2,
  Unlink,
  MoreHorizontal,
  ChevronUp,
} from "lucide-react";
import Link from "next/link";
import {
  filterCategories,
  type IntegrationName,
  integrationNameToSlug,
} from "@/lib/knowledge-constants";
import { DeleteSourceModal } from "@/components/delete-source-modal";
import { toastError, toastSuccess } from "@/lib/toast";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { ExternalKnowledge } from "@/components/dashboard/external-knowledge";
import { useAuth } from "@/lib/auth/context";

// Mock integration data
const MOCK_INTEGRATIONS = [
  {
    _id: "1",
    platformDetails: {
      _id: "platform-1",
      name: "Google Drive",
      description: "Connect your Google Drive files for AI-powered search",
      imageUrl: "https://logo.clearbit.com/google.com",
    },
    isConnected: false,
    status: "INACTIVE",
  },
  {
    _id: "2",
    platformDetails: {
      _id: "platform-2",
      name: "Slack",
      description: "Search through your Slack conversations",
      imageUrl: "https://logo.clearbit.com/slack.com",
    },
    isConnected: false,
    status: "INACTIVE",
  },
  {
    _id: "3",
    platformDetails: {
      _id: "platform-3",
      name: "Confluence",
      description: "Access Confluence documentation",
      imageUrl: "https://logo.clearbit.com/atlassian.com",
    },
    isConnected: false,
    status: "INACTIVE",
  },
  {
    _id: "4",
    platformDetails: {
      _id: "platform-4",
      name: "Jira",
      description: "Search through Jira issues and projects",
      imageUrl: "https://logo.clearbit.com/atlassian.com",
    },
    isConnected: false,
    status: "INACTIVE",
  },
  {
    _id: "5",
    platformDetails: {
      _id: "platform-5",
      name: "Microsoft Teams",
      description: "Chat, meetings, and collaboration in Microsoft 365",
      imageUrl: "https://logo.clearbit.com/microsoft.com",
    },
    isConnected: false,
    status: "INACTIVE",
  },
  {
    _id: "6",
    platformDetails: {
      _id: "platform-6",
      name: "Airtable",
      description: "Connect your Airtable bases",
      imageUrl: "https://logo.clearbit.com/airtable.com",
    },
    isConnected: false,
    status: "INACTIVE",
  },
];

export function IntegrationsContent() {
  const { user } = useAuth();
  const [isMounted, setIsMounted] = useState(false);
  const [isAccordionOpen, setIsAccordionOpen] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState("all");
  const [integrations, setIntegrations] = useState<any[]>(MOCK_INTEGRATIONS);
  const [loading, setLoading] = useState(false);

  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [disconnectingIntegration, setDisconnectingIntegration] = useState<
    string | null
  >(null);
  const [disconnectingIntegrationName, setDisconnectingIntegrationName] =
    useState<string | null>(null);
  const [
    disconnectingIntegrationImageUrl,
    setDisconnectingIntegrationImageUrl,
  ] = useState<string | null>(null);
  const [disconnectingAccountId, setDisconnectingAccountId] = useState<
    string | null
  >(null);

  const [dropdownOpenStates, setDropdownOpenStates] = useState<{
    [key: string]: boolean;
  }>({});

  const [connectedSpinners, setConnectedSpinners] = useState<{
    [key: string]: boolean;
  }>({});
  const [disconnectingSpinners, setDisconnectingSpinners] = useState<{
    [key: string]: boolean;
  }>({});
  const [token, setToken] = useState<string | null>(null);

  // Initialize Pipedream frontend client with dynamic loading
  const [pd, setPd] = useState<any>(null);

  useEffect(() => {
    if (isMounted && user?.id && !pd) {
      // Dynamically import Pipedream SDK to avoid chunk loading issues
      import("@pipedream/sdk/browser")
        .then((sdk) => {
          try {
            const client = sdk.createFrontendClient({
              externalUserId: user.id,
            });
            setPd(client);
          } catch (error) {
            console.error("Failed to create Pipedream client:", error);
          }
        })
        .catch((error) => {
          console.error("Failed to load Pipedream SDK:", error);
        });
    }
  }, [isMounted, user?.id, pd]);

  const filteredIntegrations = useMemo(() => {
    if (!isMounted) return [];

    let filtered = integrations;
    if (activeFilter !== "all") {
      const activeFilterObj = filterCategories.find(
        (f) => f.id === activeFilter
      );
      if (activeFilterObj && activeFilterObj.integrations) {
        filtered = filtered.filter((integration) =>
          activeFilterObj.integrations.includes(
            integration.platformDetails?.name as IntegrationName
          )
        );
      } else {
        filtered = [];
      }
    }
    if (searchQuery) {
      filtered = filtered.filter((integration) =>
        (integration.platformDetails?.name || "")
          .toLowerCase()
          .includes(searchQuery.toLowerCase())
      );
    }

    return filtered.sort((a, b) => {
      const aIsComingSoon = [
        "Hubspot",
        "Microsoft SharePoint",
        "Microsoft Teams",
      ].includes(a.platformDetails?.name);
      const bIsComingSoon = [
        "Hubspot",
        "Microsoft SharePoint",
        "Microsoft Teams",
      ].includes(b.platformDetails?.name);

      if (aIsComingSoon && !bIsComingSoon) return 1;
      if (!aIsComingSoon && bIsComingSoon) return -1;
      return 0;
    });
  }, [searchQuery, activeFilter, integrations, isMounted]);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  // Load integrations from Supabase and sync with Pipedream on mount
  useEffect(() => {
    if (isMounted && user?.id) {
      loadIntegrations();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isMounted, user?.id]);

  // Fetch and check token when component mounts
  useEffect(() => {
    if (isMounted && user?.id) {
      // Clear any expired tokens on mount
      const userId = user.id;
      const storedTokenData = localStorage.getItem(`pipedream_token_${userId}`);
      if (storedTokenData) {
        try {
          const { expires_at } = JSON.parse(storedTokenData);
          const now = Date.now();
          const expirationTime = new Date(expires_at).getTime();
          
          // Remove if already expired
          if (expirationTime - now < 0) {
            console.log("🗑️ Clearing expired token on mount");
            localStorage.removeItem(`pipedream_token_${userId}`);
          }
        } catch (error) {
          // Invalid token data, remove it
          localStorage.removeItem(`pipedream_token_${userId}`);
        }
      }
      
      // Fetch fresh token
      checkAndRefreshToken();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isMounted, user?.id]);

  // Auto-refresh token every 60 seconds if expiring soon
  useEffect(() => {
    if (!isMounted || !token || !user?.id) return;

    const interval = setInterval(async () => {
      const userId = user.id;
      const storedTokenData = localStorage.getItem(`pipedream_token_${userId}`);
      
      if (storedTokenData) {
        try {
          const { expires_at } = JSON.parse(storedTokenData);
          const now = Date.now();
          const expirationTime = new Date(expires_at).getTime();
          
          // Refresh if expires in less than 3 minutes
          if (expirationTime - now < 180000) {
            console.log("🔄 Proactive token refresh...");
            await fetchToken();
          }
        } catch (error) {
          console.error("Error in proactive token refresh:", error);
        }
      }
    }, 60000); // Check every 60 seconds

    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isMounted, token, user?.id]);

  // Load integrations from Supabase and sync with Pipedream
  const loadIntegrations = async () => {
    if (!user?.id) return;

    setLoading(true);
    try {
      // 1. Load from Supabase (with cache-busting to ensure fresh data)
      const supabaseResponse = await fetch(`/api/integrations?t=${Date.now()}`, {
        cache: 'no-store', // Don't cache this request
      });
      const { integrations: supabaseIntegrations } = await supabaseResponse.json();

      // 2. Fetch accounts from Pipedream SDK
      let pipedreamAccounts: any[] = [];
      try {
        const pdResponse = await fetch(`/api/pd?external_user_id=${user.id}`);
        if (pdResponse.ok) {
          const pdData = await pdResponse.json();
          pipedreamAccounts = pdData.data || [];
        }
      } catch (error) {
        console.error("Error fetching Pipedream accounts:", error);
      }

      // 3. Map Supabase integrations to UI format and merge with Pipedream data
      const connectedApps = new Set<string>();
      const connectedMap = new Map<string, { accountId: string; accountData: any }>();

      // Create a map of disconnected integrations to prevent re-syncing
      const disconnectedApps = new Set<string>();
      const disconnectedAccountIds = new Set<string>();
      (supabaseIntegrations || []).forEach((int: any) => {
        if (int.status === "disconnected") {
          disconnectedApps.add(int.app_name);
          // Also track the account_id if it exists (for accounts that were disconnected)
          if (int.account_id) {
            disconnectedAccountIds.add(int.account_id);
            console.log(`🔴 Tracking disconnected account: ${int.account_id} (${int.app_name})`);
          } else {
            console.log(`⚠️ Disconnected integration ${int.app_name} has no account_id`);
          }
        }
      });
      
      console.log(`📊 Disconnected tracking: ${disconnectedAccountIds.size} account IDs, ${disconnectedApps.size} apps`);

      // Process Supabase integrations
      // IMPORTANT: Only add to connectedApps if status is "active"
      // Disconnected integrations should NOT be added to connectedApps
      (supabaseIntegrations || []).forEach((int: any) => {
        if (int.status === "active" && int.account_id) {
          // Double-check: don't add if it's in disconnectedApps or disconnectedAccountIds
          if (!disconnectedApps.has(int.app_name) && !disconnectedAccountIds.has(int.account_id)) {
            connectedApps.add(int.app_name);
            connectedMap.set(int.app_name, {
              accountId: int.account_id,
              accountData: int.account_data || {},
            });
          }
        }
      });

      // Process Pipedream accounts and sync to Supabase
      // BUT: Skip if the integration is marked as disconnected in Supabase
      for (const account of pipedreamAccounts) {
        if (!account.id) {
          console.log("⏭️ Skipping account - missing account ID", account);
          continue;
        }

        // First check: Skip if this account_id was explicitly disconnected
        if (disconnectedAccountIds.has(account.id)) {
          console.log(`🔴 Skipping account ${account.id} - marked as disconnected in Supabase`);
          continue;
        }

        // Try to find app information from multiple sources
        let appName = account.app?.name || account.app_name || "";
        let appSlug = account.app?.slug || account.app_slug || account.app_id || "";

        // If we don't have app info, try to match with existing Supabase integration
        if (!appName || !appSlug) {
          // FIRST: Check if this account_id is in the disconnected list BEFORE matching
          if (disconnectedAccountIds.has(account.id)) {
            console.log(`🔴 Skipping account ${account.id} - account_id is in disconnected list (before matching)`);
            continue;
          }
          
          // Find ALL integrations with this account_id (in case there are multiple)
          const matchingIntegrations = (supabaseIntegrations || []).filter(
            (int: any) => int.account_id === account.id
          );
          
          // Check if ANY of them are disconnected
          const disconnectedMatch = matchingIntegrations.find((int: any) => int.status === "disconnected");
          if (disconnectedMatch) {
            console.log(`🔴 Skipping account ${account.id} - found disconnected integration: ${disconnectedMatch.app_name}`);
            continue;
          }
          
          // If account_id is in disconnected list, skip it (even if status seems active)
          if (disconnectedAccountIds.has(account.id)) {
            console.log(`🔴 Skipping account ${account.id} - account_id is in disconnected list (after matching)`);
            continue;
          }
          
          // Use the first matching integration (prefer active ones)
          const existingIntegration = matchingIntegrations.find((int: any) => int.status === "active") || matchingIntegrations[0];
          
          if (existingIntegration) {
            // Final check: if status is not active, skip it
            if (existingIntegration.status !== "active") {
              console.log(`🔴 Skipping account ${account.id} - integration status is ${existingIntegration.status}, not active`);
              continue;
            }
            
            appName = existingIntegration.app_name;
            appSlug = existingIntegration.app_id;
            console.log(`✅ Matched account ${account.id} to existing integration: ${appName} (status: ${existingIntegration.status})`);
          } else {
            // Still no app info and not in Supabase - skip this account
            // This might be an orphaned account or a new connection we haven't seen
            console.log(`⏭️ Skipping account ${account.id} - cannot determine app`, account);
            continue;
          }
        }

        // Don't re-sync if this app was explicitly disconnected
        if (disconnectedApps.has(appName)) {
          console.log(`🔴 Skipping ${appName} - marked as disconnected (app level)`);
          continue;
        }
        
        // Also check if this specific account_id matches a disconnected integration
        // (in case the account_id wasn't in the disconnectedAccountIds set but should be)
        const matchingDisconnectedIntegration = (supabaseIntegrations || []).find(
          (int: any) => int.account_id === account.id && int.status === "disconnected"
        );
        if (matchingDisconnectedIntegration) {
          console.log(`🔴 Skipping account ${account.id} (${appName}) - found matching disconnected integration`);
          continue;
        }
        
        // Additional check: if appName is in disconnectedApps, skip this account
        // This prevents any account from a disconnected app from being re-activated
        if (disconnectedApps.has(appName)) {
          console.log(`🔴 Skipping account ${account.id} (${appName}) - app is marked as disconnected`);
          continue;
        }
        
        connectedApps.add(appName);
        
        // Store in Supabase if not already there
        if (!connectedMap.has(appName)) {
          try {
            const storeResponse = await fetch("/api/integrations/pipedream/store", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                app_id: appSlug,
                app_name: appName,
                account_id: account.id,
                account_data: account,
                status: "active",
              }),
            });

            if (!storeResponse.ok) {
              const errorData = await storeResponse.json().catch(() => ({}));
              console.error(`Error syncing ${appName} to Supabase:`, errorData);
            } else {
              console.log(`✅ Synced ${appName} to Supabase`);
            }
          } catch (error) {
            console.error(`Error syncing ${appName} to Supabase:`, error);
          }
        } else {
          // Update existing integration with latest account data
          try {
            const storeResponse = await fetch("/api/integrations/pipedream/store", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                app_id: appSlug,
                app_name: appName,
                account_id: account.id,
                account_data: account,
                status: "active",
              }),
            });

            if (!storeResponse.ok) {
              const errorData = await storeResponse.json().catch(() => ({}));
              console.error(`Error updating ${appName} in Supabase:`, errorData);
            }
          } catch (error) {
            console.error(`Error updating ${appName} in Supabase:`, error);
          }
        }
      }

      // 4. Update UI integrations with connection status
      // IMPORTANT: Don't override integrations that were just disconnected (optimistic update)
      setIntegrations((prevIntegrations) =>
        prevIntegrations.map((integration) => {
          const appName = integration.platformDetails?.name;
          
          // If this integration was just disconnected (has isConnected: false and INACTIVE status),
          // and it's not in connectedApps, preserve the disconnected state
          const wasJustDisconnected = 
            integration.isConnected === false && 
            integration.status === "INACTIVE" &&
            !connectedApps.has(appName);
          
          if (wasJustDisconnected) {
            console.log(`🔒 Preserving disconnected state for ${appName}`);
            return integration; // Keep the disconnected state
          }
          
          const isConnected = connectedApps.has(appName);
          const connectionInfo = connectedMap.get(appName);

          return {
            ...integration,
            isConnected,
            status: isConnected ? "ACTIVE" : "INACTIVE",
            accountId: connectionInfo?.accountId,
            accountData: connectionInfo?.accountData,
          };
        })
      );
    } catch (error) {
      console.error("Error loading integrations:", error);
    } finally {
      setLoading(false);
    }
  };

  const fetchToken = async () => {
    if (!user?.id) return null;
    const userId = user.id;
    
    try {
      const response = await fetch("/api/pd", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ external_user_id: userId }),
      });

      if (response.ok) {
        const { token, expires_at } = await response.json();
        setToken(token);
        
        // Store token with expiry in localStorage
        if (expires_at) {
          localStorage.setItem(
            `pipedream_token_${userId}`,
            JSON.stringify({
              token,
              expires_at,
              timestamp: Date.now(),
            })
          );
        }
        
        return { token, expires_at };
      }
    } catch (error) {
      console.error("Error fetching connect token:", error);
    }
    return null;
  };

  const checkAndRefreshToken = async (forceRefresh = false) => {
    if (!user?.id) return null;
    const userId = user.id;
    
    const storedTokenData = localStorage.getItem(`pipedream_token_${userId}`);
    if (storedTokenData && !forceRefresh) {
      try {
        const { token: storedToken, expires_at } = JSON.parse(storedTokenData);
        const now = Date.now();
        const expirationTime = new Date(expires_at).getTime();

        // Check if token is already expired (with 30 second buffer)
        if (expirationTime - now < 30000) {
          console.log("🔄 Token expired, fetching new token...");
          localStorage.removeItem(`pipedream_token_${userId}`);
          return await fetchToken();
        }

        // Refresh if expires in less than 2 minutes
        if (expirationTime - now < 120000) {
          console.log("🔄 Token expires soon, refreshing...");
          return await fetchToken();
        }

        setToken(storedToken);
        return { token: storedToken, expires_at };
      } catch (error) {
        console.error("Error parsing stored token:", error);
        localStorage.removeItem(`pipedream_token_${userId}`);
      }
    }

    // Always fetch fresh token if no stored token or forced refresh
    return await fetchToken();
  };

  const connectAccount = async (appName: string, platformId: string) => {
    if (!pd) {
      toastError("", "Pipedream client not initialized. Please refresh the page.");
      return;
    }

    setConnectedSpinners((prev) => ({ ...prev, [appName]: true }));

    try {
      // Always fetch a fresh token before connecting (force refresh to avoid expired tokens)
      const tokenData = await checkAndRefreshToken(true);
      
      if (!tokenData || !tokenData.token) {
        toastError("", "Failed to get connection token. Please try again.");
        setConnectedSpinners((prev) => ({ ...prev, [appName]: false }));
        return;
      }
      
      const freshToken = tokenData.token;
      
      // Verify token is not expired before using it
      if (tokenData.expires_at) {
        const now = Date.now();
        const expirationTime = new Date(tokenData.expires_at).getTime();
        if (expirationTime - now < 0) {
          console.error("Token is already expired");
          toastError("", "Token expired. Please refresh the page and try again.");
          setConnectedSpinners((prev) => ({ ...prev, [appName]: false }));
          return;
        }
      }
      
      // Use proper Pipedream app slug mapping
      const appSlug = integrationNameToSlug[appName] || appName.toLowerCase().replace(/\s+/g, "-");
      console.log(`🔗 Connecting to app: ${appName} -> slug: ${appSlug}`, { token: freshToken.substring(0, 20) + "..." });
      
      await pd.connectAccount({
        app: appSlug,
        token: freshToken,
        onSuccess: async (data: any) => {
          console.log("✅ Connection successful:", data);
          
          // Store in Supabase using Pipedream SDK data
          try {
            const storeResponse = await fetch("/api/integrations/pipedream/store", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                app_id: appSlug,
                app_name: appName,
                account_id: data.id,
                account_data: data,
                status: "active",
              }),
            });

            if (!storeResponse.ok) {
              const errorData = await storeResponse.json().catch(() => ({}));
              console.error("Failed to store connection in Supabase:", errorData);
              // Still show success to user since Pipedream connection worked
              // but log the error for debugging
            } else {
              const result = await storeResponse.json();
              console.log("✅ Connection stored in Supabase:", result);
            }
          } catch (error) {
            console.error("Error storing connection in Supabase:", error);
            // Connection still succeeded in Pipedream, so we don't fail the whole operation
          }
          
          // Update integration status in UI
          setIntegrations((prevIntegrations) =>
            prevIntegrations.map((integration) => {
              if (integration.platformDetails?.name === appName) {
                return {
                  ...integration,
                  isConnected: true,
                  status: "ACTIVE",
                  accountId: data.id,
                  accountData: data,
                };
              }
              return integration;
            })
          );
          
          toastSuccess("", `${appName} connected successfully!`);
        },
        onError: (error: any) => {
          console.error("❌ Connection failed:", error);
          
          // Handle session expiration specifically
          const errorMessage = error?.message || error?.toString() || "";
          if (errorMessage.includes("expired") || errorMessage.includes("session")) {
            // Clear expired token and prompt user to refresh
            if (user?.id) {
              localStorage.removeItem(`pipedream_token_${user.id}`);
            }
            toastError(
              "", 
              "Session expired. Please refresh the page and try again."
            );
          } else {
            toastError("", `Failed to connect ${appName}: ${errorMessage}`);
          }
        },
      });
    } catch (error: any) {
      console.error("Error connecting account:", error);
      toastError("", error.message || "Failed to connect account");
    } finally {
      setConnectedSpinners((prev) => ({ ...prev, [appName]: false }));
    }
  };

  const disconnect = async () => {
    if (!disconnectingIntegration || !disconnectingIntegrationName || !user?.id) return;

    setDisconnectingSpinners((prev) => ({
      ...prev,
      [disconnectingIntegrationName]: true,
    }));

    // Update UI immediately (optimistic update) - do this first!
    console.log(`🔄 Optimistically updating UI for: ${disconnectingIntegrationName}`);
    setIntegrations((prevIntegrations) => {
      const updated = prevIntegrations.map((integration) => {
        const appName = integration.platformDetails?.name;
        if (appName === disconnectingIntegrationName || 
            integration.accountId === disconnectingAccountId ||
            integration.platformDetails?._id === disconnectingIntegration) {
          console.log(`✅ Updating integration ${appName} to disconnected state`);
            return {
              ...integration,
              isConnected: false,
              status: "INACTIVE",
            accountId: undefined,
            accountData: undefined,
            };
          }
          return integration;
      });
      console.log(`📊 Updated integrations state, found match:`, 
        updated.some(int => int.platformDetails?.name === disconnectingIntegrationName));
      return updated;
    });

    try {
      const appSlug = integrationNameToSlug[disconnectingIntegrationName as IntegrationName] || 
                      disconnectingIntegrationName.toLowerCase().replace(/\s+/g, "-");
      
      // Step 1: Delete from Pipedream first (this is the source of truth)
      let pipedreamDisconnected = false;
      if (disconnectingAccountId) {
        try {
          const pdResponse = await fetch("/api/pd", {
            method: "DELETE",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              external_user_id: user.id,
              accountId: disconnectingAccountId,
            }),
          });
          
          const pdResponseData = await pdResponse.json().catch(() => ({}));
          
          if (pdResponse.ok || pdResponseData.success !== false) {
            pipedreamDisconnected = true;
            console.log("✅ Disconnected from Pipedream");
          } else {
            // Check if it's a "not found" error (already disconnected)
            if (pdResponse.status === 404 || 
                pdResponseData.error?.toLowerCase().includes("not found")) {
              console.log("ℹ️ Account not found in Pipedream (already disconnected)");
              pipedreamDisconnected = true;
            } else {
              console.error("Failed to disconnect from Pipedream:", pdResponseData);
              // Continue anyway to update Supabase - account might still be deleted
            }
          }
        } catch (error) {
          console.error("Error disconnecting from Pipedream:", error);
          // Continue anyway to update Supabase
        }
      }

      // Step 2: Delete/Disconnect the integration record from Supabase
      try {
        // First, try to get the account_id from the current integration state if not set
        let accountIdToDisconnect = disconnectingAccountId;
        if (!accountIdToDisconnect) {
          // Try to find the account_id from the integrations state
          const currentIntegration = integrations.find(
            (int) => int.platformDetails?.name === disconnectingIntegrationName ||
                     int.accountId
          );
          if (currentIntegration?.accountId) {
            accountIdToDisconnect = currentIntegration.accountId;
            console.log(`🔍 Found account_id from integration state: ${accountIdToDisconnect}`);
          }
        }
        
        console.log(`🔌 Disconnecting with account_id: ${accountIdToDisconnect || 'null/undefined'}`);
        
        // Use the store endpoint to set status to disconnected
        // Keep account_id so we can filter it out on reload (but clear account_data)
        // Only send account_id if we have it, otherwise let the endpoint preserve existing value
        const storeBody: any = {
          app_id: appSlug,
          app_name: disconnectingIntegrationName,
          account_data: null, // Clear account_data
          status: "disconnected",
        };
        
        // Only include account_id if we have it (don't send null/undefined to avoid clearing it)
        if (accountIdToDisconnect) {
          storeBody.account_id = accountIdToDisconnect;
        }
        
        const storeResponse = await fetch("/api/integrations/pipedream/store", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(storeBody),
        });

        if (!storeResponse.ok) {
          const errorData = await storeResponse.json().catch(() => ({}));
          console.error("Failed to update Supabase:", errorData);
          throw new Error("Failed to update Supabase");
        }
        
        const storeResponseData = await storeResponse.json().catch(() => ({}));
        console.log("✅ Removed from Supabase", storeResponseData);
        
        // Verify the update was successful by checking the response
        if (storeResponseData.integration?.status === "disconnected") {
          console.log(`✅ Verified: ${disconnectingIntegrationName} is now disconnected in Supabase`);
        } else {
          console.warn(`⚠️ Supabase update may not have completed correctly for ${disconnectingIntegrationName}`);
        }
      } catch (error) {
        console.error("Error updating Supabase:", error);
        throw error; // Re-throw to show error to user
      }
      
      // Step 3: Don't reload immediately - UI is already updated optimistically
      // Only reload after a longer delay to ensure backend sync completes
      // This prevents the reload from overwriting the optimistic disconnect state
      setTimeout(() => {
        console.log(`🔄 Reloading integrations after disconnect (${disconnectingIntegrationName})`);
        loadIntegrations().catch((error) => {
          console.error("Error reloading integrations:", error);
          // Don't show error to user - UI is already updated
        });
      }, 2000); // Increased delay to 2 seconds to ensure Supabase update completes

      toastSuccess("", `${disconnectingIntegrationName} has been disconnected.`);
    } catch (error) {
      console.error("Error during disconnect:", error);
      toastError(
        "",
        "An unexpected error occurred while disconnecting the integration. Please try again."
      );
    } finally {
      setShowDeleteConfirm(false);
      setDisconnectingIntegration(null);
      setDisconnectingAccountId(null);
      const currentDisconnectingName = disconnectingIntegrationName;
      setDisconnectingIntegrationName(null);
      setDisconnectingIntegrationImageUrl(null);

      if (currentDisconnectingName) {
        setDisconnectingSpinners((prev) => ({
          ...prev,
          [currentDisconnectingName]: false,
        }));
      }
      setDropdownOpenStates({});
    }
  };

  const toggleAccordion = () => {
    setIsAccordionOpen((prev) => !prev);
  };

  if (!isMounted) {
    return (
      <div className="p-6">
        <div className="mb-6">
          <h1 className="text-2xl font-semibold">Knowledge</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Connect external sources to enable faster, smarter responses.
          </p>
        </div>
        <div className="animate-pulse space-y-4">
          {[...Array(4)].map((_, idx) => (
            <Card key={idx} className="h-32" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="p-6">
      <div className="mb-6">
        <h1 className="text-2xl font-semibold">Knowledge</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Connect external sources to enable faster, smarter responses.
        </p>
      </div>

      <div className="space-y-6">
        <div>
          <div
            className="flex flex-row justify-between cursor-pointer mb-4"
            onClick={toggleAccordion}
          >
            <div className="flex items-center gap-2">
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <ChevronUp
                      className={cn(
                        "w-5 h-5 text-muted-foreground transition-transform duration-300",
                        isAccordionOpen ? "rotate-180" : "rotate-90"
                      )}
                    />
                  </TooltipTrigger>
                  <TooltipContent>
                    {isAccordionOpen ? "Collapse" : "Expand"}
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>

              <h2 className="text-lg font-medium">Available Apps</h2>

              <Badge variant="secondary">
                {filteredIntegrations.length}
              </Badge>
            </div>
          </div>

          {isAccordionOpen && (
            <>
              <div className="mb-4 flex items-center gap-4">
                <div className="relative flex-1 max-w-xs">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
                  <Input
                    placeholder="Search app"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-9 pr-8"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      className="absolute right-2 top-1/2 transform -translate-y-1/2 text-muted-foreground hover:text-foreground"
                      onClick={() => setSearchQuery("")}
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap gap-2 mb-6">
                {filterCategories.map((filter) => (
                  <button
                    key={filter.id}
                    onClick={() => setActiveFilter(filter.id)}
                    className={cn(
                      "flex items-center gap-1.5 px-3 py-1.5 rounded-md border text-sm font-medium transition-colors",
                      activeFilter === filter.id
                        ? "bg-primary text-primary-foreground border-primary"
                        : "bg-background hover:bg-accent border-border"
                    )}
                  >
                    {filter.icon}
                    <span>{filter.label}</span>
                    {filter.count && filter.count > 0 && (
                      <Badge variant="secondary" className="text-xs ml-1">
                        {filter.count}
                      </Badge>
                    )}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {loading ? (
                  <>
                    {[...Array(4)].map((_, idx) => (
                      <Card key={idx} className="p-6 animate-pulse">
                        <CardContent className="p-0">
                          <div className="h-32 bg-muted rounded" />
                        </CardContent>
                      </Card>
                    ))}
                  </>
                ) : filteredIntegrations.length === 0 ? (
                  <div className="col-span-full flex flex-col items-center justify-center py-12">
                    <p className="text-muted-foreground text-center text-sm">
                      No apps found
                    </p>
                  </div>
                ) : (
                  filteredIntegrations.map((integration) => {
                    const isConnected =
                      integration.isConnected === true ||
                      integration.status === "ACTIVE";

                    const isComingSoon = [
                      "Hubspot",
                      "Microsoft SharePoint",
                      "Microsoft Teams",
                    ].includes(integration.platformDetails?.name);

                    return (
                      <Card
                        key={integration._id}
                        className="p-4 hover:shadow-md transition-shadow"
                      >
                        <CardContent className="p-0 flex flex-col justify-between h-full">
                          <div className="flex items-start justify-between mb-4">
                            <div className="w-12 h-12 rounded-lg bg-muted flex items-center justify-center overflow-hidden">
                              <img
                                src={integration.platformDetails?.imageUrl}
                                alt={integration.platformDetails?.name}
                                className="w-8 h-8 object-contain"
                                onError={(e) => {
                                  const target = e.currentTarget;
                                  target.style.display = 'none';
                                  if (target.parentElement) {
                                    target.parentElement.innerHTML = `<div class="w-8 h-8 bg-primary/10 rounded"></div>`;
                                  }
                                }}
                              />
                            </div>
                            {isConnected && !isComingSoon && (
                              <DropdownMenu
                                open={
                                  dropdownOpenStates[
                                    integration._id ||
                                      integration.platformDetails?._id ||
                                      ""
                                  ] || false
                                }
                                onOpenChange={(open) => {
                                  const key =
                                    integration._id ||
                                    integration.platformDetails?._id ||
                                    "";
                                  setDropdownOpenStates((prev) => ({
                                    ...prev,
                                    [key]: open,
                                  }));
                                }}
                              >
                                <DropdownMenuTrigger asChild>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    className="h-8 w-8 p-0"
                                  >
                                    <MoreHorizontal className="w-4 h-4" />
                                  </Button>
                                </DropdownMenuTrigger>

                                <DropdownMenuContent align="end">
                                  <Link
                                    href={`/dashboard/integrations/${
                                      integrationNameToSlug[
                                        integration.platformDetails
                                          ?.name as IntegrationName
                                      ] || integration.platformDetails?.name?.toLowerCase().replace(/\s+/g, '-')
                                    }/${integration.accountId}`}
                                  >
                                    <DropdownMenuItem>
                                      <View className="h-4 w-4 mr-2" />
                                      <span>Configure</span>
                                    </DropdownMenuItem>
                                  </Link>
                                  <DropdownMenuItem
                                    onClick={() => {
                                      setShowDeleteConfirm(true);
                                      setDisconnectingIntegration(
                                        integration.platformDetails?._id
                                      );
                                      setDisconnectingAccountId(
                                        integration.accountId
                                      );
                                      setDisconnectingIntegrationName(
                                        integration.platformDetails?.name
                                      );
                                      setDisconnectingIntegrationImageUrl(
                                        integration.platformDetails?.imageUrl
                                      );
                                    }}
                                    className="text-destructive focus:text-destructive"
                                  >
                                    <Unlink className="h-4 w-4 mr-2" />
                                    <span>Disconnect</span>
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            )}
                          </div>

                          <h3 className="font-medium mb-2">
                            {integration.platformDetails?.name}
                          </h3>
                          <p className="text-xs text-muted-foreground mb-4">
                            {integration.platformDetails?.description}
                          </p>

                          <div className="mt-auto">
                            {isComingSoon ? (
                              <Badge variant="secondary">Coming soon</Badge>
                            ) : isConnected ? (
                              <div className="flex items-center gap-2">
                                {disconnectingSpinners[
                                  integration.platformDetails?.name
                                ] ? (
                                  <>
                                    <Loader2 className="w-3 h-3 animate-spin text-destructive" />
                                    <span className="text-sm text-destructive font-medium">
                                      Disconnecting...
                                    </span>
                                  </>
                                ) : connectedSpinners[
                                    integration.platformDetails?.name
                                  ] ? (
                                  <>
                                    <Loader2 className="w-3 h-3 animate-spin text-blue-500" />
                                    <span className="text-sm text-blue-700 dark:text-blue-400 font-medium">
                                      Ingesting...
                                    </span>
                                  </>
                                ) : (
                                  <>
                                    <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                                    <span className="text-sm text-green-700 dark:text-green-400 font-medium">
                                      Connected
                                    </span>
                                  </>
                                )}
                              </div>
                            ) : (
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() =>
                                  connectAccount(
                                    integration.platformDetails?.name,
                                    integration.platformDetails?._id
                                  )
                                }
                              >
                                Connect
                              </Button>
                            )}
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })
                )}
              </div>
            </>
          )}
        </div>
      </div>

      <DeleteSourceModal
        isOpen={showDeleteConfirm}
        onClose={() => {
          setShowDeleteConfirm(false);
          setDisconnectingIntegration(null);
          setDisconnectingAccountId(null);
          setDisconnectingIntegrationName(null);
          setDisconnectingIntegrationImageUrl(null);
          setDropdownOpenStates({});
        }}
        onConfirm={disconnect}
        integrationName={disconnectingIntegrationName || ""}
        integrationImageUrl={disconnectingIntegrationImageUrl || ""}
        isDisconnecting={
          disconnectingSpinners[disconnectingIntegrationName || ""] || false
        }
      />

      <ExternalKnowledge />
    </div>
  );
}
