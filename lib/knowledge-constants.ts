import React from "react";
import {
  FileText,
  Users,
  Wrench,
  Server,
  Table,
  Handshake,
} from "lucide-react";

// 1. Centralized Integration Names
export const INTEGRATIONS = {
  GOOGLE_DRIVE: "Google Drive",
  SHAREPOINT: "Microsoft SharePoint",
  CONFLUENCE: "Confluence",
  DROPBOX: "Dropbox",
  SLACK: "Slack",
  TEAMS: "Microsoft Teams",
  JIRA: "Jira",
  DOCUMENT_360: "Document 360",
  ZENDESK: "Zendesk",
  SITEMAP: "sitemap",
  BITBUCKET: "Bitbucket",
  GITHUB: "Github",
  GOOGLE_CALENDAR: "Google Calendar",
  OUTLOOK: "Outlook",
  CLICKUP: "Clickup",
  SALESFORCE: "Salesforce",
  HUBSPOT: "Hubspot",
} as const;

// Type based on INTEGRATIONS
export type IntegrationName = (typeof INTEGRATIONS)[keyof typeof INTEGRATIONS];

export interface FilterCategory {
  id: string;
  label: string;
  integrations: IntegrationName[];
  icon?: React.ReactNode;
  count?: number;
}

// Filter categories configuration
export const filterCategories: FilterCategory[] = [
  {
    id: "all",
    label: "All",
    integrations: [],
    icon: React.createElement(Table, { size: 14 }),
    count: 8,
  },
  {
    id: "docs",
    label: "Docs & Files",
    integrations: [
      INTEGRATIONS.GOOGLE_DRIVE,
      INTEGRATIONS.SHAREPOINT,
      INTEGRATIONS.CONFLUENCE,
      INTEGRATIONS.DROPBOX,
      INTEGRATIONS.DOCUMENT_360,
    ],
    icon: React.createElement(FileText, { size: 14 }),
    count: 2,
  },
  {
    id: "collaboration",
    label: "Collaboration",
    integrations: [INTEGRATIONS.SLACK, INTEGRATIONS.TEAMS],
    icon: React.createElement(Users, { size: 14 }),
    count: 2,
  },
  {
    id: "engineering",
    label: "Engineering",
    integrations: [
      INTEGRATIONS.JIRA,
      INTEGRATIONS.BITBUCKET,
      INTEGRATIONS.GITHUB,
    ],
    icon: React.createElement(Wrench, { size: 14 }),
    count: 1,
  },
  {
    id: "itops",
    label: "IT Ops",
    integrations: [INTEGRATIONS.ZENDESK],
    icon: React.createElement(Server, { size: 14 }),
    count: 1,
  },
  {
    id: "crm",
    label: "CRM",
    integrations: [INTEGRATIONS.SALESFORCE, INTEGRATIONS.HUBSPOT],
    icon: React.createElement(Handshake, { size: 14 }),
    count: 2,
  },
];

export const integrationNameToSlug: Record<string, string> = {
  [INTEGRATIONS.JIRA]: "jira",
  [INTEGRATIONS.SLACK]: "slack",
  [INTEGRATIONS.GOOGLE_DRIVE]: "google_drive",
  [INTEGRATIONS.DROPBOX]: "dropbox",
  [INTEGRATIONS.CONFLUENCE]: "confluence",
  [INTEGRATIONS.SHAREPOINT]: "sharepoint",
  [INTEGRATIONS.TEAMS]: "microsoft_teams",
  [INTEGRATIONS.DOCUMENT_360]: "document360",
  [INTEGRATIONS.ZENDESK]: "zendesk",
  [INTEGRATIONS.SITEMAP]: "sitemap",
  [INTEGRATIONS.BITBUCKET]: "bitbucket",
  [INTEGRATIONS.GITHUB]: "github",
  [INTEGRATIONS.GOOGLE_CALENDAR]: "google_calendar",
  [INTEGRATIONS.OUTLOOK]: "outlook",
  [INTEGRATIONS.CLICKUP]: "clickup",
  [INTEGRATIONS.SALESFORCE]: "salesforce_rest_api",
  [INTEGRATIONS.HUBSPOT]: "hubspot",
};

export const INTEGRATIONS_REVERSE = Object.fromEntries(
  Object.entries(INTEGRATIONS).map(([key, value]) => [value, key])
) as Record<string, keyof typeof INTEGRATIONS>;
