import { toast } from "sonner";

export const toastSuccess = (title: string, description?: string) => {
  toast.success(title, {
    description,
    duration: 4000,
  });
};

export const toastError = (title: string, description?: string) => {
  toast.error(title, {
    description,
    duration: 4000,
  });
};

export const toastWarning = (title: string, description?: string) => {
  toast.warning(title, {
    description,
    duration: 4000,
  });
};

export const toastInfo = (title: string, description?: string) => {
  toast.info(title, {
    description,
    duration: 4000,
  });
};
