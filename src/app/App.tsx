import { QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider } from "react-router-dom";
import { queryClient } from "../services/query/query-client";
import { AuthProvider } from "../features/auth/AuthProvider";
import { TooltipProvider } from "../components/ui/Tooltip";
import { router } from "./router";
import { ToastProvider } from "../components/ui/Toast";

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <TooltipProvider>
          <ToastProvider>
            <RouterProvider router={router} />
          </ToastProvider>
        </TooltipProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}
