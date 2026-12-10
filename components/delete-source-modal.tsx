"use client";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Unlink } from "lucide-react";
import Image from "next/image";

interface DeleteSourceModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  integrationType?: string;
  integrationName?: string;
  integrationImageUrl?: string;
  isDisconnecting?: boolean;
}

export function DeleteSourceModal({
  isOpen,
  onClose,
  onConfirm,
  integrationType = "Google Drive",
  integrationName = "",
  integrationImageUrl,
  isDisconnecting = false,
}: DeleteSourceModalProps) {
  const displayName = integrationName || integrationType;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="flex flex-row items-center gap-2 mb-2">
            <div className="flex items-center justify-center h-9 w-9 rounded-lg bg-gray-100 dark:bg-gray-800 border border-gray-200 dark:border-gray-700">
              {integrationImageUrl ? (
                <Image
                  src={integrationImageUrl}
                  alt={displayName}
                  width={24}
                  height={24}
                  className="object-contain"
                />
              ) : (
                <Unlink className="w-4 h-4 text-gray-500" />
              )}
            </div>
            <DialogTitle className="text-base font-semibold">
              Disconnect {displayName}?
            </DialogTitle>
          </div>
        </DialogHeader>

        <DialogDescription className="text-sm">
          You are about to disconnect {displayName} from your knowledge base.
          Are you sure you want to continue?
        </DialogDescription>

        <DialogFooter className="flex flex-row gap-2 sm:gap-2">
          <Button
            variant="outline"
            onClick={onClose}
            className="flex-1"
            disabled={isDisconnecting}
          >
            Cancel
          </Button>
          <Button
            onClick={onConfirm}
            disabled={isDisconnecting}
            variant="destructive"
            className="flex-1"
          >
            {isDisconnecting ? "Disconnecting..." : "Disconnect"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
