"use client";

import { useState } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  FileText,
  LinkIcon,
  Network,
  ChevronUp,
  Loader2,
  Check,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

export function ExternalKnowledge() {
  const [isAccordionOpen, setIsAccordionOpen] = useState(true);
  const [isTraining, setIsTraining] = useState(false);
  const [isRetrainCompleted, setIsRetrainCompleted] = useState(false);
  const [isEnabled, setIsEnabled] = useState(false);

  // Mock data
  const [stats, setStats] = useState({
    files: 0,
    websites: 0,
    sitemaps: 0,
    totalSize: 0,
  });

  const toggleAccordion = () => {
    setIsAccordionOpen((prev) => !prev);
  };

  const handleToggleKnowledge = () => {
    setIsEnabled((prev) => !prev);
  };

  const handleTraining = async () => {
    setIsTraining(true);

    // Simulate training
    await new Promise((resolve) => setTimeout(resolve, 3000));

    setIsRetrainCompleted(true);
    await new Promise((resolve) => setTimeout(resolve, 1000));

    setIsTraining(false);
    setIsRetrainCompleted(false);
  };

  const formatBytes = (bytes: number) => {
    if (bytes === 0) return "0 B";
    const k = 1024;
    const sizes = ["B", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + " " + sizes[i];
  };

  const getPluralText = (count: number, singular: string, plural: string) => {
    return count === 1 ? singular : plural;
  };

  return (
    <TooltipProvider>
      <div className="mt-8">
        <div className="mb-6">
          <div onClick={toggleAccordion} className="cursor-pointer">
            <div className="flex items-center gap-2 mb-2">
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
                  <TooltipContent side="top" sideOffset={4}>
                    {isAccordionOpen ? "Collapse" : "Expand"}
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
              <h2 className="text-lg font-medium">Knowledge</h2>
            </div>
            <p className="text-sm text-muted-foreground pl-7">
              Enhance Search's knowledge by adding files, media, links, videos, for better results.
            </p>
          </div>
        </div>

        {isAccordionOpen && (
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_280px] gap-6 items-start">
            <div className="space-y-4">
              <Card className="rounded-lg shadow-sm hover:shadow-md transition-shadow">
                <CardHeader className="flex flex-row items-center justify-between py-4 px-6">
                  <CardTitle className="text-base font-semibold">
                    Enable Knowledge
                  </CardTitle>
                  <div
                    className={cn(
                      "relative h-6 w-11 cursor-pointer rounded-full transition-all duration-300 ease-in-out",
                      isEnabled ? "bg-green-500 shadow-sm" : "bg-gray-300"
                    )}
                    onClick={handleToggleKnowledge}
                  >
                    <div
                      className={cn(
                        "absolute top-0.5 h-5 w-5 rounded-full bg-white shadow-md transition-transform duration-300 ease-in-out",
                        isEnabled ? "translate-x-5 left-0.5" : "translate-x-0 left-0.5"
                      )}
                    />
                  </div>
                </CardHeader>
              </Card>

              <Card className="rounded-lg shadow-sm hover:shadow-md transition-shadow">
                <CardHeader className="py-4 px-6">
                  <CardTitle className="text-base font-semibold flex items-center">
                    <div className="p-2 bg-blue-50 dark:bg-blue-950 rounded-lg mr-3">
                      <FileText className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                    </div>
                    Files Upload
                  </CardTitle>
                </CardHeader>
                <CardContent className="px-6 pb-6">
                  <div className="border-2 border-dashed rounded-xl p-10 text-center hover:border-primary/50 transition-colors bg-muted/20">
                    <div className="p-4 bg-muted/50 rounded-full w-fit mx-auto mb-4">
                      <FileText className="w-10 h-10 text-muted-foreground" />
                    </div>
                    <p className="text-sm text-muted-foreground mb-4 font-medium">
                      Drag and drop files here, or click to select files
                    </p>
                    <Button
                      variant="outline"
                      size="default"
                      disabled={!isEnabled}
                      className="shadow-sm"
                      onClick={() => {
                        // File upload logic would go here
                        alert("File upload not implemented - this is a UI demo");
                      }}
                    >
                      Choose Files
                    </Button>
                  </div>
                </CardContent>
              </Card>

              <Card className="rounded-lg shadow-sm hover:shadow-md transition-shadow">
                <CardHeader className="py-4 px-6">
                  <CardTitle className="text-base font-semibold flex items-center">
                    <div className="p-2 bg-purple-50 dark:bg-purple-950 rounded-lg mr-3">
                      <LinkIcon className="w-5 h-5 text-purple-600 dark:text-purple-400" />
                    </div>
                    Website Links
                  </CardTitle>
                </CardHeader>
                <CardContent className="px-6 pb-6">
                  <div className="border-2 border-dashed rounded-xl p-10 text-center hover:border-primary/50 transition-colors bg-muted/20">
                    <div className="p-4 bg-muted/50 rounded-full w-fit mx-auto mb-4">
                      <LinkIcon className="w-10 h-10 text-muted-foreground" />
                    </div>
                    <p className="text-sm text-muted-foreground mb-4 font-medium">
                      Add website URLs to crawl and index
                    </p>
                    <Button
                      variant="outline"
                      size="default"
                      disabled={!isEnabled}
                      className="shadow-sm"
                      onClick={() => {
                        alert("Website upload not implemented - this is a UI demo");
                      }}
                    >
                      Add Website
                    </Button>
                  </div>
                </CardContent>
              </Card>

              <Card className="rounded-lg shadow-sm hover:shadow-md transition-shadow">
                <CardHeader className="py-4 px-6">
                  <CardTitle className="text-base font-semibold flex items-center">
                    <div className="p-2 bg-green-50 dark:bg-green-950 rounded-lg mr-3">
                      <Network className="w-5 h-5 text-green-600 dark:text-green-400" />
                    </div>
                    Sitemap URLs
                  </CardTitle>
                </CardHeader>
                <CardContent className="px-6 pb-6">
                  <div className="border-2 border-dashed rounded-xl p-10 text-center hover:border-primary/50 transition-colors bg-muted/20">
                    <div className="p-4 bg-muted/50 rounded-full w-fit mx-auto mb-4">
                      <Network className="w-10 h-10 text-muted-foreground" />
                    </div>
                    <p className="text-sm text-muted-foreground mb-4 font-medium">
                      Add sitemap XML URLs to crawl entire websites
                    </p>
                    <Button
                      variant="outline"
                      size="default"
                      disabled={!isEnabled}
                      className="shadow-sm"
                      onClick={() => {
                        alert("Sitemap upload not implemented - this is a UI demo");
                      }}
                    >
                      Add Sitemap
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </div>

            <div className="space-y-4">
              <Card className={cn(
                "rounded-lg shadow-sm hover:shadow-md transition-all sticky top-6",
                !isEnabled && "opacity-60"
              )}>
                <CardHeader className="px-6 py-4 border-b">
                  <CardTitle className="text-sm font-semibold flex items-center justify-between uppercase tracking-wide">
                    <span className="text-muted-foreground">SOURCES</span>
                    <Badge variant="secondary" className="ml-2">
                      {stats.files + stats.websites + stats.sitemaps}
                    </Badge>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4 px-6 py-4">
                  <div className="flex justify-between items-center py-2">
                    <div className="flex items-center gap-3">
                      <div className="p-1.5 bg-blue-50 dark:bg-blue-950 rounded">
                        <FileText className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                      </div>
                      <span className="text-sm font-medium">
                        {stats.files} {getPluralText(stats.files, "File", "Files")}
                      </span>
                    </div>
                    <span className="text-sm font-semibold text-muted-foreground">
                      {formatBytes(stats.totalSize)}
                    </span>
                  </div>
                  <div className="flex justify-between items-center py-2">
                    <div className="flex items-center gap-3">
                      <div className="p-1.5 bg-purple-50 dark:bg-purple-950 rounded">
                        <LinkIcon className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                      </div>
                      <span className="text-sm font-medium">
                        {stats.websites}{" "}
                        {getPluralText(stats.websites, "Link", "Links")}
                      </span>
                    </div>
                  </div>
                  <div className="flex justify-between items-center py-2">
                    <div className="flex items-center gap-3">
                      <div className="p-1.5 bg-green-50 dark:bg-green-950 rounded">
                        <Network className="w-4 h-4 text-green-600 dark:text-green-400" />
                      </div>
                      <span className="text-sm font-medium">
                        {stats.sitemaps}{" "}
                        {getPluralText(stats.sitemaps, "Sitemap", "Sitemaps")}
                      </span>
                    </div>
                  </div>
                  <div className="border-t pt-4 mt-2">
                    <div className="flex justify-between items-center">
                      <span className="text-sm font-semibold">Total size:</span>
                      <span className="text-sm font-bold">
                        {formatBytes(stats.totalSize)}
                      </span>
                    </div>
                  </div>
                </CardContent>
                <div className="px-6 pb-6">
                  <Button
                    className={cn(
                      "w-full text-sm font-semibold h-10 rounded-lg shadow-sm",
                      !isEnabled && "cursor-not-allowed opacity-50"
                    )}
                    onClick={handleTraining}
                    disabled={isTraining || !isEnabled}
                  >
                    {isTraining ? (
                      <div className="flex items-center gap-2">
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Training...
                      </div>
                    ) : isRetrainCompleted ? (
                      <div className="flex items-center gap-2">
                        <Check className="w-4 h-4" />
                        Completed
                      </div>
                    ) : (
                      "Train"
                    )}
                  </Button>
                </div>
              </Card>
            </div>
          </div>
        )}
      </div>
    </TooltipProvider>
  );
}
