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
import Image from "next/image";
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

// Mock integration data - replace with real API call
const MOCK_INTEGRATIONS = [
  {
    _id: "1",
    platformDetails: {
      _id: "platform-1",
      name: "Google Drive",
      description: "Connect your Google Drive files for AI-powered search",
      imageUrl: "/integrations/google-drive.svg",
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
      imageUrl: "/integrations/slack.svg",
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
      imageUrl: "/integrations/confluence.svg",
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
      imageUrl: "/integrations/jira.svg",
    },
    isConnected: false,
    status: "INACTIVE",
  },
];

function KnowledgePageContent() {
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

  const connectAccount = async (appName: string, platformId: string) => {
    toastError("", "Pipedream integration not configured yet");
  };

  const disconnect = async () => {
    if (!disconnectingIntegration || !disconnectingIntegrationName) return;

    setDisconnectingSpinners((prev) => ({
      ...prev,
      [disconnectingIntegrationName]: true,
    }));

    try {
      // Simulate disconnection
      await new Promise((resolve) => setTimeout(resolve, 1000));
      
      setIntegrations((prevIntegrations) =>
        prevIntegrations.map((integration) => {
          if (
            integration.platformDetails?._id === disconnectingIntegration ||
            integration.accountId === disconnectingAccountId
          ) {
            return {
              ...integration,
              isConnected: false,
              status: "INACTIVE",
            };
          }
          return integration;
        })
      );

      toastSuccess("", `${disconnectingIntegrationName} has been disconnected.`);
    } catch (error) {
      console.error("Error during disconnect:", error);
      toastError(
        "",
        "An unexpected error occurred while disconnecting the integration."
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
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-semibold">Knowledge</h1>
            <p className="text-sm text-muted-foreground mt-1">
              Connect external sources to enable faster, smarter responses.
            </p>
          </div>
        </div>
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
                            <div className="w-12 h-12 rounded-lg bg-muted flex items-center justify-center">
                              <div className="w-8 h-8 bg-primary/10 rounded" />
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
                                    href={`/dashboard/knowledge/${
                                      integrationNameToSlug[
                                        integration.platformDetails
                                          ?.name as IntegrationName
                                      ]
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
    </div>
  );
}

export default KnowledgePageContent;
